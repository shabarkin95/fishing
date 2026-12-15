import { readFileSync } from 'node:fs'
const data = (name) => JSON.parse(readFileSync('data/' + name + '.json'))
const pond = data('locations')[0],
  pool = data('fish').filter((x) => pond.speciesIds.includes(x.id))
if (
  pond.verificationStatus !== 'verified' ||
  pool.length !== 8 ||
  pool.some(
    (x) =>
      x.verificationStatus !== 'verified' ||
      !x.sourceUrls.length ||
      !['allowed', 'release_only'].includes(x.restrictedPolicy),
  )
)
  throw Error('Публикация заблокирована. Нужна проверка пруда, видов и правил вылова.')
