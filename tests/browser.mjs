import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
const server = createServer((req, res) => {
  const file = path.resolve('dist', req.url.slice('/fishing/'.length) || 'index.html')
  if (
    !req.url.startsWith('/fishing/') ||
    !file.startsWith(path.resolve('dist') + path.sep) ||
    !fs.existsSync(file)
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'content-type',
    {
      '.webmanifest': 'application/manifest+json',
      '.webp': 'image/webp',
      '.mp3': 'audio/mpeg',
      '.js': 'application/javascript',
      '.html': 'text/html',
      '.css': 'text/css',
      '.png': 'image/png',
      '.woff2': 'font/woff2',
    }[path.extname(file)] || 'application/octet-stream',
  )
  const length = fs.statSync(file).size
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
  if (range) {
    const start = Number(range[1]),
      end = range[2] ? Math.min(Number(range[2]), length - 1) : length - 1
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + length }).end()
      return
    }
    res.writeHead(206, {
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Range': 'bytes ' + start + '-' + end + '/' + length,
    })
    fs.createReadStream(file, { start, end }).pipe(res)
    return
  }
  res.setHeader('content-length', length)
  fs.createReadStream(file).pipe(res)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/fishing/'
fs.mkdirSync('reports', { recursive: true })
const name = process.env.BROWSER || 'chromium'
const browser = await { chromium, firefox, webkit }[name]
  .launch(
    name === 'chromium' && fs.existsSync('/usr/bin/chromium')
      ? { executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-webgl'] }
      : name === 'firefox' && !fs.existsSync('/dev/snd') && process.platform === 'linux'
        ? { firefoxUserPrefs: { 'media.cubeb.force_mock_context': true } }
        : {},
  )
  .catch((err) => {
    server.close()
    throw err
  })
const errors = []
try {
  const ctx = await browser.newContext({ hasTouch: true })
  const p = await ctx.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err)
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.addInitScript(() => {
    const BrowserAudio = window.Audio
    window.Audio = class extends BrowserAudio {
      constructor(...args) {
        super(...args)
        window.radioPlayer = this
      }
    }
    const mediaSource = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (...args) {
      window.radioContext = this
      return mediaSource.apply(this, args)
    }
    const startBuffer = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (window.reelProbe && this.buffer?.duration === 5 && this.context !== window.radioContext)
        window.reelProbe.push({ scheduled: args[0], contextTime: this.context.currentTime })
      if (this.context === window.radioContext && this.buffer?.duration > 60) {
        window.radioBuffer = this
        this.addEventListener('ended', () => {
          if (window.radioBuffer === this) window.radioBuffer = null
        })
      }
      return startBuffer.apply(this, args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof DynamicsCompressorNode && args[0] === this.context.destination) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        window.probe = meter
        return connect.apply(meter, args)
      }
      return connect.apply(this, args)
    }
    const orig = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (a) => {
      if (a instanceof Uint32Array && a.length === 1) {
        a[0] = 17
        return a
      }
      return orig(a)
    }
  })
  const btn = (id) => p.locator('[data-id="' + id + '"]:visible').last(),
    click = (id) => btn(id).click()
  const phase = (id) => p.waitForSelector('[data-phase="' + id + '"]')
  const shot = async (n) =>
    p.screenshot({ path: 'reports/' + (name === 'chromium' ? '' : name) + n + '.png' })
  const size = async (width, height) => {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(380)
  }
  await p.goto(base)
  await p.waitForSelector('.loaded canvas')
  await p.locator('#intro').waitFor({ state: 'hidden' })
  assert.equal(await p.title(), 'Русская рыбалка')
  assert.equal(await p.locator('#panel-title').textContent(), 'Русская рыбалка')
  const manifest = await (await ctx.request.get(base + 'manifest.webmanifest')).json()
  assert.equal(manifest.name, 'Русская рыбалка')
  assert.equal(manifest.short_name, 'Русская рыбалка')
  const zoom = await p.evaluate(() => {
    const lake = document.querySelector('#lake')
    const touch = (count) => {
      const event = new Event('touchmove', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'touches', { value: Array(count) })
      return lake.dispatchEvent(event)
    }
    const gesture = new Event('gesturestart', { bubbles: true, cancelable: true })
    return {
      oneFinger: touch(1),
      twoFingers: touch(2),
      safariGesture: lake.dispatchEvent(gesture),
      viewport: document.querySelector('meta[name=viewport]').content,
    }
  })
  assert.equal(zoom.oneFinger, true)
  assert.equal(zoom.twoFingers, false)
  assert.equal(zoom.safariGesture, false)
  assert.match(zoom.viewport, /user-scalable=no/)
  await click('close')
  await phase('AIM')
  for (const [w, h] of [
    [320, 568],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await size(w, h)
    const bad = await p.locator('#hud button:visible').evaluateAll((bs) =>
      bs
        .filter((b) => {
          const r = b.getBoundingClientRect()
          return (
            r.width < 43.9 ||
            r.height < 43.9 ||
            r.left < 0 ||
            r.right > innerWidth + 0.01 ||
            r.top < 0 ||
            r.bottom > innerHeight + 0.01 ||
            (b.dataset.id !== 'smoke' && b.scrollWidth > b.clientWidth + 1)
          )
        })
        .map((x) => x.outerHTML.slice(0, 100)),
    )
    assert.deepEqual(bad, [], w + 'x' + h + ' ' + bad.join(' '))
    await p.waitForFunction(
      ([w, h]) => {
        const c = document.querySelector('canvas')
        return Math.abs(c.width / w - c.height / h) < 0.01 && c.width >= w - 1 && c.height >= h - 1
      },
      [w, h],
    )
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await shot('view' + w)
    const png = 'reports/' + (name === 'chromium' ? '' : name) + 'view' + w + '.png'
    assert.ok(fs.statSync(png).size > w * h * 0.35, 'Scene missing at ' + w)
  }
  await size(844, 390)
  const controls = await p.locator('#hud nav').boundingBox()
  const bait = await btn('bait').boundingBox()
  const smoke = await btn('smoke').boundingBox()
  assert.ok(controls.x > 422 && controls.x + controls.width > 800)
  assert.ok(bait && smoke && bait.x + bait.width <= smoke.x && smoke.y < controls.y)
  assert.deepEqual([bait.width, bait.height, smoke.width, smoke.height], [44, 44, 44, 44])
  assert.equal(bait.y, smoke.y)
  const clockBox = await p.locator('.field-clock').boundingBox()
  for (const id of ['radio', 'full', 'menu', 'hide', 'inventory', 'shop']) {
    const box = await btn(id).boundingBox()
    assert.deepEqual([box.width, box.height], [44, 44], id)
    assert.equal(box.y, clockBox.y, id)
    assert.ok(id === 'inventory' || id === 'shop' ? box.x < 260 : box.x > 600, id)
  }
  await click('bait')
  const baitPictures = p.locator('dialog[open] article .product-bait img')
  await baitPictures.first().waitFor()
  await p.waitForFunction(() =>
    [...document.querySelectorAll('dialog[open] article .product-bait img')].every(
      (img) => img.naturalWidth > 0,
    ),
  )
  assert.ok(
    await baitPictures.evaluateAll(
      (images) =>
        images.length > 0 &&
        images.every((img) => img.naturalWidth && img.getBoundingClientRect().width > 0),
    ),
  )
  await click('shop')
  await p.locator('dialog[data-section=shop] article .product-bait img').first().waitFor()
  await click('close')

  const radioButton = btn('radio')
  assert.equal(await radioButton.getAttribute('aria-pressed'), 'false')
  await radioButton.tap()
  const played = new Set()
  for (let i = 0; i < 5; i++) {
    await p.waitForFunction(
      () =>
        window.radioBuffer ||
        (window.radioPlayer?.duration >= 60 && window.radioPlayer.currentTime > 0),
    )
    const track = await radioButton.getAttribute('title')
    const duration = await p.evaluate(
      () => window.radioBuffer?.buffer.duration ?? window.radioPlayer.duration,
    )
    assert.ok(duration >= 60 && duration < 120)
    assert.ok(!played.has(track))
    played.add(track)
    if (i < 4) {
      await p.evaluate(() => {
        if (window.radioBuffer) window.radioBuffer.stop()
        else window.radioPlayer.currentTime = window.radioPlayer.duration - 0.06
      })
      await p.waitForFunction(
        (title) => document.querySelector('[data-id=radio]').title !== title,
        track,
      )
    }
  }
  await radioButton.tap()
  assert.equal(await radioButton.getAttribute('aria-pressed'), 'false')
  assert.ok(await p.evaluate(() => window.radioPlayer.paused))
  console.log(name, 'landscape bait images and shuffled radio passed')
  console.log(name, '9 viewport sizes passed')
  await size(390, 844)
  assert.equal(await p.locator('#target,.status').count(), 0)
  const sound = async () =>
    p.waitForFunction(
      () => {
        const meter = window.probe
        if (!meter || meter.context.state !== 'running') return false
        const waveform = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(waveform)
        return waveform.some((v) => Math.abs(v) > 0.00001)
      },
      undefined,
      { timeout: 5500 },
    )
  await p.touchscreen.tap(239, 510)
  await sound()
  await size(1024, 768)
  await click('menu')
  await click('profile')
  const downloadAim = p.waitForEvent('download')
  await click('export')
  const chosen = JSON.parse(fs.readFileSync(await (await downloadAim).path(), 'utf8')).payload.rig
  assert.ok(Math.abs(chosen.x - (44 * 40) / 356) < 0.2)
  const nearBank = 844 - 844 * 0.042
  assert.ok(Math.abs(chosen.y - ((nearBank - 510) * 34) / (nearBank - 222 - 16.88)) < 0.2)
  await click('close')
  await sound()
  await size(390, 844)
  await btn('hide').tap()
  assert.deepEqual(
    await p.locator('#hud button:visible').evaluateAll((bs) => bs.map((b) => b.dataset.id).sort()),
    ['bait', 'cast', 'net', 'pull', 'smoke'],
  )
  await shot('quiet')
  await p.touchscreen.tap(304, 85)
  await btn('menu').waitFor()
  console.log(name, 'touch audio, resume, saved cast and quiet mode passed')
  await click('shop')
  await shot('shop')
  await click('buy/bait_03')
  await p.waitForFunction(() => document.querySelector('dialog .balances').textContent.includes('40'))
  assert.equal(await p.locator('#toast.show').count(), 0)
  await click('close')
  await btn('cast').tap()
  await phase('WAIT')
  await shot('waiting')
  await phase('BITE')
  await click('menu')
  await p.waitForTimeout(3400)
  await click('close')
  await phase('BITE')
  assert.equal(await p.locator('#hud nav button').count(), 2)
  assert.equal(await p.locator('[data-id=hook]').count(), 0)
  const box = await btn('pull').boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await p.evaluate(() => {
    window.addEventListener('pointerdown', () => { window.reelProbe = [] }, { capture: true, once: true })
  })
  await p.mouse.down()
  await phase('FIGHT')
  await p.waitForSelector('[data-id=pull].pressed')
  assert.deepEqual(await p.locator('.meter-label').allTextContents(), ['Катушка', 'Вываживание'])
  for (const id of ['#load', '#tired']) assert.match(await p.locator(id).innerText(), /^\d+%$/)
  const firstRatchet = await p.evaluate(() => window.reelProbe?.[0])
  assert.ok(firstRatchet && Math.abs(firstRatchet.scheduled - firstRatchet.contextTime) < 0.02)
  await p.waitForTimeout(900)
  const heldBox = await btn('pull').boundingBox()
  assert.ok(Math.abs(heldBox.width - box.width) < 0.1 && Math.abs(heldBox.height - box.height) < 0.1)
  assert.equal(
    await btn('pull').evaluate((el) =>
      el.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true })),
    ),
    false,
  )
  await shot('fight')
  await p.mouse.up()
  assert.equal(await p.locator('[data-id=pull].pressed').count(), 0)
  let pressed = false
  const stop = Date.now() + 65000
  while (Date.now() < stop) {
    const step = await p.evaluate(() => {
      const phase = document.querySelector('#hud').dataset.phase
      const value = parseInt(document.querySelector('#load')?.textContent)
      return { phase, value }
    })
    if (step.phase === 'CAUGHT' || step.phase === 'AIM') break
    if (pressed && (step.value >= 78 || step.phase === 'SNAGGED')) {
      await p.mouse.up()
      pressed = false
    } else if (!pressed && step.value < 41 && step.phase === 'FIGHT') {
      await p.mouse.down()
      pressed = true
    }
    await p.waitForTimeout(80)
  }
  await p.waitForSelector('[data-id^="coins/"]')
  assert.ok(pressed, 'the catch card opened while the reel was still held')
  await p.mouse.up()
  await phase('CAUGHT')
  const heading = p.locator('#modal .heading')
  const selection = await heading.evaluate((el) => ({
    style: getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect,
    blocked: !el.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true })),
    text: getSelection().toString(),
  }))
  assert.deepEqual(selection, { style: 'none', blocked: true, text: '' })
  assert.equal(await p.getByText('Продать за одну валюту').count(), 0)
  await p.locator('.return-fish').waitFor()
  await shot('catch')
  for (const [width, height] of [
    [568, 320],
    [844, 390],
  ]) {
    await size(width, height)
    const result = await p.locator('dialog[open]').evaluate((dialog) => {
      const buttons = [...dialog.querySelectorAll('.catch-rewards button')]
      const clip = dialog.getBoundingClientRect()
      return {
        scroll: dialog.scrollTop,
        reachable: buttons.filter((button) => {
          const r = button.getBoundingClientRect()
          return (
            r.top >= clip.top &&
            r.bottom <= Math.min(clip.bottom, innerHeight) &&
            button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        }).length,
      }
    })
    assert.deepEqual(result, { scroll: 0, reachable: 2 }, width + '×' + height)
    if (width === 844) await shot('catch-landscape')
  }
  await size(390, 844)
  const download = p.waitForEvent('download')
  await click('export')
  const file = await (await download).path()
  const save = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.equal(save.payload.phase, 'CAUGHT')
  assert.equal(save.payload.stock.bait_03, 29)
  assert.ok(save.payload.health.rod_01 < 1 && save.payload.health.reel_01 < 1)
  await p.reload()
  await p.waitForSelector('.loaded canvas')
  await p.locator('#intro').waitFor({ state: 'hidden' })
  await click('coins/1')
  await phase('AIM')
  await click('menu')
  await click('profile')
  await shot('profile')
  const choose = p.waitForEvent('filechooser')
  await click('import')
  await (await choose).setFiles(file)
  await click('replace')
  await click('starCents/1')
  await phase('AIM')
  assert.match(await p.locator('header .balances').innerText(), /40\s*0,[1-9]/)
  await click('menu')
  await click('profile')
  await click('backup')
  await click('replace')
  await click('close')
  assert.match(await p.locator('header .balances').innerText(), /0,00/)
  await p.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
  await click('full')
  assert.match(await p.locator('#modal').innerText(), /Safari/)
  await click('close')
  if (name === 'chromium') {
    const scope = await p.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    assert.equal(scope, base)
    await ctx.setOffline(true)
    await p.reload()
    await p.waitForSelector('.loaded canvas')
    await p.locator('#intro').waitFor({ state: 'hidden' })
    await click('close')
    await phase('AIM')
    await click('shop')
    await click('buy/bait_01')
    await click('close')
    await ctx.setOffline(false)
    console.log('offline reload + purchase passed')
  }
  await click('smoke')
  await click('pack')
  await p.waitForFunction(() =>
    document.querySelector('dialog .pack')?.nextElementSibling?.textContent.includes('20'),
  )
  await click('close')
  const pack = await btn('smoke').boundingBox()
  await p.mouse.move(pack.x + 18, pack.y + 18)
  await p.mouse.down()
  await p.waitForSelector('[data-id=smoke].pressed')
  await p.waitForTimeout(500)
  await p.mouse.up()
  assert.equal(await btn('smoke').locator('small').innerText(), '19')
  assert.equal(await p.locator('[data-id=smoke].pressed').count(), 0)
  await sound()
  console.log(name, 'pack and breath passed')
  const stats = await p.evaluate(async () => {
    let t = performance.now(),
      a = []
    for (let i = 0; i < 90; i++) {
      await new Promise((r) => requestAnimationFrame(r))
      const n = performance.now()
      a.push(n - t)
      t = n
    }
    a.sort((x, y) => x - y)
    return [a[45], a[85]]
  })
  console.log(name, 'rAF p50/p95 ms', stats)
  assert.deepEqual(errors, [])
  console.log(name, 'cast → pause → pull → catch → export → reload → sell → import → restore passed')
} finally {
  await browser.close()
  server.close()
}
