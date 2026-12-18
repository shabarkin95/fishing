import fs from 'node:fs'
import { createHash } from 'node:crypto'
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter((x) => x !== 'sw.js' && fs.statSync('dist/' + x).isFile())
const hash = createHash('sha256')
for (const x of files) hash.update(x).update(fs.readFileSync('dist/' + x))
fs.writeFileSync(
  'dist/sw.js',
  `
const prefix='pond:'+self.registration.scope+':', cache=prefix+'${hash.digest('hex').slice(0, 14)}'
const paths=${JSON.stringify(files.map((x) => './' + x))}
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(paths)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onmessage=e=>{if(e.data==='apply')self.skipWaiting()}
// Safari requests byte ranges for HTML audio. Serve them from the cached MP3
// as well, so switching tracks keeps working when the game is offline.
async function partial(response, range) {
 const match = /^bytes=(\\d*)-(\\d*)$/.exec(range)
 const file = await response.blob()
 const size = file.size
 const from = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]))
 const to = match?.[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
 if (!match || (!match[1] && !match[2]) || !(from <= to)) {
  return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + size}})
 }
 return new Response(file.slice(from, to + 1), {status: 206, headers: {
  'Accept-Ranges': 'bytes',
  'Content-Range': 'bytes ' + from + '-' + to + '/' + size,
  'Content-Length': String(to - from + 1),
  'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
 }})
}
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(cache).then(async c=>{
  const response = await c.match(r)
  if (response) {
   const range = r.headers.get('Range')
   return range && response.ok ? partial(response, range) : response
  }
  return r.mode==='navigate'&&new URL(r.url).pathname===new URL(self.registration.scope).pathname
   ? c.match('./index.html')
   : fetch(r)
 }))
}
`,
)
