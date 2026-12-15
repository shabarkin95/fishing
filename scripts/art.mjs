import sharp from 'sharp'
import fs from 'node:fs'
const root = 'public/assets/',
  source = 'art/source/'
const registry = []
async function save(im, path, from, pivot = [0.5, 0.5]) {
  const info = await im.toFile(root + path)
  registry.push({
    id: path.split('.')[0],
    file: path,
    source: from,
    width: info.width,
    height: info.height,
    pivot,
    version: 1,
    license: 'Original project artwork',
    status: 'review',
  })
}
for (const [id, y, h] of [
  ['shore', 0, 371],
  ['water', 371, 570],
])
  await save(
    sharp(source + 'pond.png')
      .extract({ left: 0, top: y, width: 1672, height: h })
      .webp({ quality: 93 }),
    'environments/' + id + '.webp',
    'ImageGen / pond.png',
    [0, 0],
  )
await save(
  sharp(source + 'bank.png')
    .resize(1250)
    .webp({ quality: 90 }),
  'environments/bank.webp',
  'ImageGen / bank.png',
  [1, 1],
)
// Each plate contains disjoint sprites. Follow alpha components to preserve
// overlapping rows of fins, including the antialiased edge around each one.
for (const [name, ids] of [
  ['sample', ['001', '002', '004', '021']],
  ['study', ['010', '006', '012', '013']],
]) {
  const raw = await sharp(source + name + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer()
  const width = 1024,
    height = 1536,
    labels = new Uint8Array(width * height),
    queue = new Int32Array(width * height)
  let index = 0
  for (let pixel = 0; pixel < labels.length; pixel++) {
    if (labels[pixel] || raw[4 * pixel + 3] < 102) continue
    let tail = 1
    queue[0] = pixel
    labels[pixel] = 1
    for (let head = 0; head < tail; head++) {
      const n = queue[head]
      for (const d of [-1, 1, -width, width, -width - 1, width - 1, -width + 1, width + 1]) {
        const q = n + d
        if (!labels[q] && raw[4 * q + 3] >= 102) {
          labels[q] = 1
          queue[tail++] = q
        }
      }
    }
    if (tail < 5000) continue
    const id = ids[index++],
      buf = Buffer.alloc(raw.length)
    for (let j = 0; j < tail; j++)
      for (let v = -2; v <= 2; v++) {
        const start = (queue[j] + v * width - 2) * 4
        raw.copy(buf, start, start, start + 20)
      }
    await save(
      sharp(buf, { raw: { width, height, channels: 4 } })
        .trim({ threshold: 8 })
        .resize(720)
        .webp({ quality: 92 }),
      'fish/fish_' + id + '.webp',
      'ImageGen / ' + name + '.png',
    )
  }
  if (index !== ids.length) throw Error('Check atlas ' + name)
}
for (const [i, id] of [
  'bait_01',
  'bait_03',
  'bait_06',
  'bait_23',
  'rod_01',
  'rod_02',
  'reel_01',
  'line_01',
  'float_01',
].entries()) {
  const boundaries = [0, 390, 818, 1254],
    row = Math.floor(i / 3)
  const atlas = await sharp(source + 'inventory.png')
    .extract({
      left: (i % 3) * 418,
      top: boundaries[row],
      width: 418,
      height: boundaries[row + 1] - boundaries[row],
    })
    .png()
    .toBuffer()
  await save(
    sharp(atlas)
      .trim({ threshold: 8 })
      .resize(180, 180, { fit: 'contain', background: '#0000' })
      .webp({ quality: 90 }),
    'equipment/' + id + '.webp',
    'ImageGen / inventory.png',
  )
}
const icon = source + 'icon.png'
for (const n of [180, 192, 512])
  await save(sharp(icon).resize(n).png(), 'icons/' + n + '.png', 'ImageGen / icon.png')
for (const [i, name] of ['grip', 'crank'].entries()) {
  await save(
    sharp(source + 'arms.png')
      .extract({ left: i * 627, top: 0, width: 627, height: 1254 })
      .resize(502)
      .webp({ quality: 94 }),
    'equipment/' + name + '.webp',
    'ImageGen / arms.png',
    i ? [36 / 627, 359 / 1254] : [361 / 627, 65 / 1254],
  )
}
fs.writeFileSync('art/registry.json', JSON.stringify(registry, null, 2))
