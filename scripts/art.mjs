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
// Each full panorama has its own waterline. Keep native dimensions on both sides.
for (const [file, land, water, line] of [
  ['pond', 'shore', 'water', 409],
  ['forest', 'forest', 'forest-water', 371],
  ['oka', 'oka', 'oka-water', 380],
  ['seliger', 'seliger', 'seliger-water', 365],
  ['don', 'don', 'don-water', 369],
]) {
  const name = source + file + '.png'
  const { width, height } = await sharp(name).metadata()
  for (const [id, top, rows] of [
    [land, 0, line],
    [water, line, height - line],
  ]) {
    await save(
      sharp(name).extract({ left: 0, top, width, height: rows }).webp({ quality: 96, effort: 5 }),
      'environments/' + id + '.webp',
      'ImageGen / ' + file + '.png',
      [0, 0],
    )
  }
}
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
  ['forestFish', ['003', '007', '011', '064']],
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
      .webp({ quality: 96 }),
    'equipment/' + name + '.webp',
    'ImageGen / arms.png',
    i ? [36 / 627, 359 / 1254] : [361 / 627, 65 / 1254],
  )
}
for (const file of ['angler.webp', 'icons/180.png', 'icons/192.png', 'icons/512.png']) {
  if (registry.some((a) => a.file === file)) continue
  const { width, height } = await sharp(root + file).metadata()
  registry.push({ file, width, height, source: 'Player reference / ImageGen' })
}
for (const [i, num] of [8, 9, 14, 15, 16, 17, 18, 19, 20, 0, 60, 61, 66, 69, 70, 71].entries()) {
  if (!num) continue
  const x = [0, 313, 627, 940, 1254],
    col = i % 4
  await save(
    sharp(
      await sharp(source + 'riverFish.png')
        .extract({
          left: x[col],
          top: Math.floor(i / 4) * 313,
          width: x[col + 1] - x[col],
          height: 313,
        })
        .png()
        .toBuffer(),
    )
      .trim({ threshold: 15 })
      .webp({ quality: 99 }),
    'fish/fish_' + String(num).padStart(3, '0') + '.webp',
    'ImageGen / riverFish.png',
  )
}
for (const [
  i,
  id,
] of 'rod_03 rod_04 bait_10 bait_08 reel_02 reel_03 reel_04 bait_02 line_02 line_03 line_04 bait_05 float_02 float_03 float_04 bait_09'
  .split(' ')
  .entries()) {
  const x = [0, 313, 627, 940, 1254],
    col = i % 4
  await save(
    sharp(
      await sharp(source + 'upgrade.png')
        .extract({
          left: x[col],
          top: Math.floor(i / 4) * 313,
          width: x[col + 1] - x[col],
          height: 313,
        })
        .png()
        .toBuffer(),
    )
      .trim({ threshold: 15 })
      .resize(216, 216, { fit: 'inside' })
      .webp({ quality: 94 }),
    'equipment/' + id + '.webp',
    'ImageGen / upgrade.png',
  )
}
// Two columns, three rows, with the last slot intentionally empty.
fs.mkdirSync(root + 'pearls/', { recursive: true })
const pearlSheet = source + 'pearls.png'
const { width: pearlWidth, height: pearlHeight } = await sharp(pearlSheet).metadata()
for (let index = 0; index < 5; index++) {
  const column = index % 2,
    row = Math.floor(index / 2)
  const left = Math.floor((column * pearlWidth) / 2)
  const top = Math.floor((row * pearlHeight) / 3)
  const width = Math.floor(((column + 1) * pearlWidth) / 2) - left
  const height = Math.floor(((row + 1) * pearlHeight) / 3) - top
  const tile = await sharp(pearlSheet).extract({ left, top, width, height }).png().toBuffer()
  await save(
    sharp(tile).trim({ threshold: 12 }).webp({ quality: 95 }),
    'pearls/loc_0' + (index + 1) + '.webp',
    'ImageGen / pearls.png',
  )
}
await save(
  sharp(source + 'net.png')
    .trim({ threshold: 10 })
    .resize(280, 280, { fit: 'inside' })
    .webp({ quality: 95 }),
  'equipment/net.webp',
  'ImageGen / net.png',
)
fs.writeFileSync('ASSETS.json', JSON.stringify(registry, null, 2))
fs.writeFileSync('art/registry.json', JSON.stringify(registry, null, 2))
