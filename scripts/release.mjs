import { readFileSync } from 'node:fs'
const data = (name) => JSON.parse(readFileSync('data/' + name + '.json'))
const locations = data('locations')
const pool = data('fish')
const assets = JSON.parse(readFileSync('ASSETS.json')).map((a) => a.file)
const pending = pool.filter(
  (x) =>
    x.verificationStatus !== 'verified' ||
    !x.sourceUrls.length ||
    !['allowed', 'release_only'].includes(x.restrictedPolicy) ||
    !assets.includes('fish/' + x.id + '.webp'),
)
const places = locations.filter((l) => l.verificationStatus !== 'verified' || !l.sourceUrls.length)
const missing = [...data('equipment'), ...data('baits')].filter(
  (i) => !assets.includes('equipment/' + i.id + '.webp'),
)
if (places.length || pending.length || missing.length || pool.length < 100 || locations.length < 30)
  throw Error(
    `Проверка 1.0 не пройдена. Водоёмов на проверке — ${places.length}, видов — ${pending.length}, предметов без графики — ${missing.length}.`,
  )
