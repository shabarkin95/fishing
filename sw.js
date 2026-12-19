
const prefix='pond:'+self.registration.scope+':', cache=prefix+'5a18a10ba9d275'
const paths=["./index.html","./manifest.webmanifest","./assets/angler.webp","./assets/comfortaa-cyrillic-ext-wght-normal-Bbyo-ZHz.woff2","./assets/comfortaa-cyrillic-wght-normal-D14l-6cu.woff2","./assets/comfortaa-greek-wght-normal-C_9s1t5x.woff2","./assets/comfortaa-latin-ext-wght-normal-CYL25BRH.woff2","./assets/comfortaa-latin-wght-normal-CLB3k12Y.woff2","./assets/comfortaa-vietnamese-wght-normal-BegpjMof.woff2","./assets/index-9e212ltG.css","./assets/index-DDa4Pwm_.js","./assets/nunito-cyrillic-ext-wght-normal-D4X5GqEv.woff2","./assets/nunito-cyrillic-wght-normal-CY6AOgYE.woff2","./assets/nunito-latin-ext-wght-normal-CXYtwYOx.woff2","./assets/nunito-latin-wght-normal-BzFMHfZw.woff2","./assets/nunito-vietnamese-wght-normal-U01xdrZh.woff2","./assets/phaser-DFK5Ua9d.js","./licenses/Comfortaa.txt","./licenses/Lucide.txt","./licenses/Nunito.txt","./licenses/Phaser.txt","./licenses/Zod.txt","./licenses/cough.txt","./licenses/lake-audio.txt","./licenses/water.txt","./assets/audio/cough.wav","./assets/audio/joy.mp3","./assets/environments/bank.webp","./assets/environments/don-water.webp","./assets/environments/don.webp","./assets/environments/forest-water.webp","./assets/environments/forest.webp","./assets/environments/oka-water.webp","./assets/environments/oka.webp","./assets/environments/seliger-water.webp","./assets/environments/seliger.webp","./assets/environments/shore.webp","./assets/environments/water.webp","./assets/equipment/bait_01.webp","./assets/equipment/bait_02.webp","./assets/equipment/bait_03.webp","./assets/equipment/bait_05.webp","./assets/equipment/bait_06.webp","./assets/equipment/bait_08.webp","./assets/equipment/bait_09.webp","./assets/equipment/bait_10.webp","./assets/equipment/bait_23.webp","./assets/equipment/crank.webp","./assets/equipment/float_01.webp","./assets/equipment/float_02.webp","./assets/equipment/float_03.webp","./assets/equipment/float_04.webp","./assets/equipment/grip.webp","./assets/equipment/line_01.webp","./assets/equipment/line_02.webp","./assets/equipment/line_03.webp","./assets/equipment/line_04.webp","./assets/equipment/net.webp","./assets/equipment/reel_01.webp","./assets/equipment/reel_02.webp","./assets/equipment/reel_03.webp","./assets/equipment/reel_04.webp","./assets/equipment/rod_01.webp","./assets/equipment/rod_02.webp","./assets/equipment/rod_03.webp","./assets/equipment/rod_04.webp","./assets/fish/fish_001.webp","./assets/fish/fish_002.webp","./assets/fish/fish_003.webp","./assets/fish/fish_004.webp","./assets/fish/fish_006.webp","./assets/fish/fish_007.webp","./assets/fish/fish_008.webp","./assets/fish/fish_009.webp","./assets/fish/fish_010.webp","./assets/fish/fish_011.webp","./assets/fish/fish_012.webp","./assets/fish/fish_013.webp","./assets/fish/fish_014.webp","./assets/fish/fish_015.webp","./assets/fish/fish_016.webp","./assets/fish/fish_017.webp","./assets/fish/fish_018.webp","./assets/fish/fish_019.webp","./assets/fish/fish_020.webp","./assets/fish/fish_021.webp","./assets/fish/fish_060.webp","./assets/fish/fish_061.webp","./assets/fish/fish_064.webp","./assets/fish/fish_066.webp","./assets/fish/fish_069.webp","./assets/fish/fish_070.webp","./assets/fish/fish_071.webp","./assets/icons/180.png","./assets/icons/192.png","./assets/icons/512.png","./assets/pearls/loc_01.webp","./assets/pearls/loc_02.webp","./assets/pearls/loc_03.webp","./assets/pearls/loc_04.webp","./assets/pearls/loc_05.webp","./assets/audio/radio/light.mp3","./assets/audio/radio/reeds.mp3","./assets/audio/radio/river.mp3","./assets/audio/radio/wharf.mp3","./assets/audio/radio/window.mp3","./assets/audio/lakes/loc_01/bird.mp3","./assets/audio/lakes/loc_01/frog.mp3","./assets/audio/lakes/loc_01/insect.mp3","./assets/audio/lakes/loc_01/water.mp3","./assets/audio/lakes/loc_02/bird.mp3","./assets/audio/lakes/loc_02/frog.mp3","./assets/audio/lakes/loc_02/insect.mp3","./assets/audio/lakes/loc_02/water.mp3","./assets/audio/lakes/loc_03/bird.mp3","./assets/audio/lakes/loc_03/frog.mp3","./assets/audio/lakes/loc_03/insect.mp3","./assets/audio/lakes/loc_03/water.mp3","./assets/audio/lakes/loc_04/bird.mp3","./assets/audio/lakes/loc_04/frog.mp3","./assets/audio/lakes/loc_04/insect.mp3","./assets/audio/lakes/loc_04/water.mp3","./assets/audio/lakes/loc_05/bird.mp3","./assets/audio/lakes/loc_05/frog.mp3","./assets/audio/lakes/loc_05/insect.mp3","./assets/audio/lakes/loc_05/water.mp3"]
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(paths)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onmessage=e=>{if(e.data==='apply')self.skipWaiting()}
// Safari requests byte ranges for HTML audio. Serve them from the cached MP3
// as well, so switching tracks keeps working when the game is offline.
async function partial(response, range) {
 const match = /^bytes=(\d*)-(\d*)$/.exec(range)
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
