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
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(cache).then(async c=>await c.match(r)|| (r.mode==='navigate'&&new URL(r.url).pathname===new URL(self.registration.scope).pathname?c.match('./index.html'):fetch(r))))
}
`,
)
