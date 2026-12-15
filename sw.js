
const prefix='pond:'+self.registration.scope+':', cache=prefix+'5a2fd9f19c475f'
const paths=["./index.html","./manifest.webmanifest","./assets/angler.webp","./assets/index-CGWu7cc0.js","./assets/index-CRt0wF5X.css","./assets/nunito-cyrillic-ext-wght-normal-D4X5GqEv.woff2","./assets/nunito-cyrillic-wght-normal-CY6AOgYE.woff2","./assets/nunito-latin-ext-wght-normal-CXYtwYOx.woff2","./assets/nunito-latin-wght-normal-BzFMHfZw.woff2","./assets/nunito-vietnamese-wght-normal-U01xdrZh.woff2","./assets/phaser-DFK5Ua9d.js","./licenses/Lucide.txt","./licenses/Nunito.txt","./licenses/Phaser.txt","./licenses/Zod.txt","./licenses/cough.txt","./licenses/water.txt","./assets/audio/cough.wav","./assets/audio/joy.mp3","./assets/environments/bank.webp","./assets/environments/shore.webp","./assets/environments/water.webp","./assets/equipment/bait_01.webp","./assets/equipment/bait_03.webp","./assets/equipment/bait_06.webp","./assets/equipment/bait_23.webp","./assets/equipment/crank.webp","./assets/equipment/float_01.webp","./assets/equipment/grip.webp","./assets/equipment/line_01.webp","./assets/equipment/reel_01.webp","./assets/equipment/rod_01.webp","./assets/equipment/rod_02.webp","./assets/fish/fish_001.webp","./assets/fish/fish_002.webp","./assets/fish/fish_004.webp","./assets/fish/fish_006.webp","./assets/fish/fish_010.webp","./assets/fish/fish_012.webp","./assets/fish/fish_013.webp","./assets/fish/fish_021.webp","./assets/icons/180.png","./assets/icons/192.png","./assets/icons/512.png"]
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(paths)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onmessage=e=>{if(e.data==='apply')self.skipWaiting()}
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(cache).then(async c=>await c.match(r)|| (r.mode==='navigate'&&new URL(r.url).pathname===new URL(self.registration.scope).pathname?c.match('./index.html'):fetch(r))))
}
