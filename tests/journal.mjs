import { chromium, devices } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import fs from 'node:fs'
fs.mkdirSync('reports', { recursive: true })
const host = await preview({ preview: { host: '127.0.0.1', port: 4280 } })
const b = await chromium.launch({
  executablePath: fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
  args: ['--disable-webgl', '--no-sandbox'],
})
try {
  const context = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const p = await context.newPage()
  const failures = []
  p.on('pageerror', (e) => failures.push(e.message))
  p.setDefaultTimeout(11000)
  await p.goto(host.resolvedUrls.local[0])
  const btn = (id) => p.locator('[data-id="' + id + '"]:visible').last(),
    click = (id) => btn(id).click()
  const shot = async (n) => {
    await p.waitForTimeout(300)
    await p.screenshot({ path: 'reports/' + n + '.png' })
  }
  await p.waitForSelector('.loaded canvas')
  await btn('shop').waitFor()
  const close = p.locator('#modal[open] .heading [data-id="close"]')
  await close.waitFor()
  const closeRing = await close.evaluate((button) => {
    button.focus()
    const style = getComputedStyle(button)
    return { width: button.getBoundingClientRect().width, offset: parseFloat(style.outlineOffset) }
  })
  assert.deepEqual(closeRing, { width: 44, offset: -4 })
  await shot('lodge')
  for (const id of ['catalog', 'tasks', 'museum', 'wheel']) {
    await click(id)
    if (id === 'catalog') {
      await p.fill('#query', 'Gobio gobio')
      assert.equal(await p.locator('.entry:visible').count(), 0)
      await p.fill('#query', 'ерш')
      assert.equal(await p.locator('.entry:visible').count(), 1)
      await p.locator('summary:visible').click()
      assert.equal(await p.locator('.bait-ranking:visible li').first().innerText(), 'Мотыль')
    }
    if (id === 'tasks') {
      assert.match(await p.locator('.task-spots').first().innerText(), /Деревенский пруд · Опарыш/)
      assert.match(await p.locator('#modal').innerText(), /Шанс 4%/)
    }
    await shot(id)
    if (id === 'wheel') {
      await click('spin')
      await p.locator('.rolling').waitFor()
      await p.locator('.rolling').waitFor({ state: 'hidden' })
      assert.match(await btn('spin').innerText(), /2 из/)
      assert.match(await p.locator('.wheel-notice').innerText(), /через/)
    }
    await click('menu')
  }
  // Every top-level panel and equipment tab must fit a small phone in both orientations.
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    if (width > height) {
      const visible = await p
        .locator('#modal .menu-grid button, #modal .menu-start .gold')
        .evaluateAll((buttons) =>
          buttons.every((button) => {
            const r = button.getBoundingClientRect()
            return (
              r.bottom <= innerHeight &&
              button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            )
          }),
        )
      assert.ok(visible, 'Main menu actions fit ' + width + '×' + height)
    }
    const checkPanel = async () => {
      const dialog = p.locator('dialog[open]')
      assert.ok(await dialog.getByRole('heading', { level: 2 }).isVisible())
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        await dialog.getAttribute('data-section'),
      )
    }
    for (const id of [
      'shop',
      'inventory',
      'profile',
      'pond',
      'catalog',
      'museum',
      'tasks',
      'wheel',
      'conditions',
      'settings',
      'help',
    ]) {
      await click(id)
      await checkPanel()
      if (id === 'museum') {
        assert.equal(await p.locator('.pearl-card').count(), 5)
        await p.waitForFunction(() =>
          [...document.querySelectorAll('.pearl-card img')].every((img) => img.naturalWidth >= 500),
        )
        assert.equal(await p.locator('.pearl-card[data-collected]').count(), 0)
      }
      if (id === 'shop' || id === 'inventory') {
        for (const tab of ['rod', 'reel', 'line', 'float', 'bait', 'repair', 'extras']) {
          await click('tab/' + tab)
          await checkPanel()
          if (width > height) {
            const overflow = await p.locator('.goods-card').evaluateAll((cards) =>
              cards.flatMap((card) => {
                const outer = card.getBoundingClientRect()
                const escaped = [...card.children].some((el) => {
                  const r = el.getBoundingClientRect()
                  return (
                    r.width > 0 &&
                    (r.left < outer.left ||
                      r.right > outer.right ||
                      r.top < outer.top ||
                      r.bottom > outer.bottom)
                  )
                })
                const copy = card.querySelector('section')
                const narrow = copy.getBoundingClientRect().width < 125
                const words = [...copy.querySelectorAll('strong, small')].some((line) => {
                  const text = line.firstChild
                  if (!text || text.nodeType !== Node.TEXT_NODE) return false
                  return [...text.textContent.matchAll(/\p{L}{4,}/gu)].some((word) => {
                    const range = document.createRange()
                    range.setStart(text, word.index)
                    range.setEnd(text, word.index + word[0].length)
                    return range.getClientRects().length > 1
                  })
                })
                return escaped || narrow || words ? [copy.textContent] : []
              }),
            )
            assert.deepEqual(overflow, [], id + '/' + tab + ' ' + width)
          }
        }
      }
      if (id === 'shop' || id === 'settings') await shot(id + '-' + width)
      await click('menu')
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await click('pond')
  assert.ok(await btn('travel/loc_02').isDisabled())
  await shot('lakes')
  await click('close')
  await click('menu')
  await click('profile')
  const dl = p.waitForEvent('download')
  await click('export')
  const snap = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'))
  assert.equal(snap.payload.journal.spins, 1)
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('pond:' + location.pathname)
      r.onsuccess = () => resolve(r.result)
    })
    await new Promise((resolve) => {
      const tx = db.transaction('snap', 'readwrite'),
        st = tx.objectStore('snap'),
        q = st.get('main')
      q.onsuccess = () => {
        const v = q.result
        v.payload.starCents = 15000
        st.put(v, 'main')
      }
      tx.oncomplete = resolve
    })
    db.close()
  })
  await p.reload()
  await click('close')
  await click('pond')
  await click('travel/loc_02')
  await p.waitForSelector('#modal:not([open])', { state: 'attached' })
  assert.match(await btn('pond').innerText(), /Лесной/)
  await shot('woods')
  for (const n of [3, 4, 5]) {
    await click('pond')
    await click('travel/loc_0' + n)
    await p.waitForSelector('#modal:not([open])', { state: 'attached' })
    await shot('water' + n)
  }
  await click('cast')
  await p.waitForSelector('[data-phase=WAIT]')
  assert.deepEqual(failures, [])
  const sandbox = await context.newPage()
  await sandbox.addInitScript(() => {
    window.netSounds = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ([0.89, 1.15, 1.06, 1.24].some((rate) => Math.abs(this.playbackRate.value - rate) < 0.0001))
        window.netSounds.push(this.playbackRate.value.toFixed(2))
      return start.apply(this, args)
    }
  })
  await sandbox.goto(host.resolvedUrls.local[0] + '?test=1')
  await sandbox.locator('dialog[open] .test-profile').waitFor()
  await sandbox.locator('dialog [data-id="profile"]').click()
  const sandboxDownload = sandbox.waitForEvent('download')
  await sandbox.locator('dialog [data-id="export"]').click()
  const test = JSON.parse(fs.readFileSync(await (await sandboxDownload).path(), 'utf8')).payload
  assert.ok(test.coins >= 50000 && test.starCents >= 100000)
  assert.equal(test.journal.open.length, 5)
  assert.equal(test.stock.rod_04, 1)
  assert.equal(test.stock.line_04, 10)
  assert.ok(test.stock.bait_23 >= 50)
  await sandbox.locator('#modal [data-id="menu"]').click()
  await sandbox.locator('#modal [data-id="conditions"]').click()
  await sandbox.locator('[data-id="clock/night"]').click()
  await sandbox.locator('[data-id="sky/rain"]').click()
  assert.ok(await sandbox.locator('[data-id="clock/night"].active').count())
  assert.equal(await sandbox.locator('[data-id="clock/night"] svg').count(), 0)
  const nightCentered = await sandbox.locator('[data-id="clock/night"]').evaluate((button) => {
    const text = document.createRange()
    text.selectNodeContents(button)
    const center = (rect) => rect.x + rect.width / 2
    return Math.abs(center(text.getBoundingClientRect()) - center(button.getBoundingClientRect())) < 1
  })
  assert.equal(nightCentered, true)
  await sandbox.locator('#modal [data-id="menu"]').click()
  await sandbox.locator('#modal [data-id="profile"]').click()
  const changedDownload = sandbox.waitForEvent('download')
  await sandbox.locator('#modal [data-id="export"]').click()
  const changed = JSON.parse(fs.readFileSync(await (await changedDownload).path(), 'utf8')).payload
  assert.equal(changed.conditions.clock, 'night')
  assert.equal(changed.conditions.sky, 'rain')
  assert.notEqual(test.coins, snap.payload.coins)
  await sandbox.locator('dialog [data-id="close"]').click()
  assert.match(await sandbox.locator('#clock').innerText(), /01:00 · Ночь/)
  await sandbox.locator('header [data-id="pond"]').click()
  assert.equal(await sandbox.locator('dialog [data-id^="travel/"]:enabled').count(), 5)
  assert.match(await btn('pond').innerText(), /Дон/)
  await sandbox.locator('dialog [data-id="close"]').click()
  await sandbox.setViewportSize({ width: 568, height: 320 })
  const field = (id) => sandbox.locator('#hud [data-id="' + id + '"]')
  const panel = (id) => sandbox.locator('#modal [data-id="' + id + '"]')
  await field('shop').click()
  await panel('tab/bait').click()
  await panel('buy/bait_23').scrollIntoViewIfNeeded()
  const scroll = sandbox.locator('#modal .partition-list')
  const offset = await scroll.evaluate((el) => el.scrollTop)
  assert.ok(offset > 0)
  const liveBait = sandbox
    .locator('.goods-card')
    .filter({ has: sandbox.locator('[data-id="buy/bait_23"]') })
  for (const stock of [51, 52]) {
    await panel('buy/bait_23').click()
    await liveBait.getByText('В наличии ' + stock).waitFor()
    assert.ok(Math.abs((await scroll.evaluate((el) => el.scrollTop)) - offset) <= 1)
  }
  await panel('inventory').click()
  await panel('equip/bait_23').click()
  await panel('equip/bait_23').getByText('Выбрано').waitFor()
  assert.equal(await sandbox.locator('#toast.show').count(), 0)
  await panel('close').click()
  await field('net').click()
  await sandbox.waitForFunction(
    () => window.netSounds.includes('0.89') && window.netSounds.includes('1.15'),
  )
  assert.equal(await field('net').getAttribute('aria-pressed'), 'true')
  assert.equal(await sandbox.locator('.net-floats').count(), 0)
  await sandbox.screenshot({ path: 'reports/shore-net-deployed.png' })
  const netButton = await field('net').boundingBox()
  assert.equal(netButton.width, 44)
  assert.equal(netButton.y, (await field('bait').boundingBox()).y)
  await sandbox.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('pond:' + location.pathname + ':test')
      request.onsuccess = () => resolve(request.result)
      request.onerror = reject
    })
    await new Promise((resolve, reject) => {
      const tx = db.transaction('snap', 'readwrite')
      const store = tx.objectStore('snap')
      const request = store.get('main')
      request.onsuccess = () => {
        const snap = request.result
        snap.payload.time = snap.payload.shore.net.setAt + 180
        snap.payload.shore.fly.next = snap.payload.time - 1
        store.put(snap, 'main')
      }
      tx.oncomplete = resolve
      tx.onabort = reject
    })
    db.close()
  })
  await sandbox.reload()
  await sandbox.getByRole('button', { name: 'На рыбалку' }).click()
  await sandbox.locator('#hud .net-tool.full').waitFor()
  assert.equal(await field('net').getAttribute('aria-description'), '9 из 9 рыб в сети')
  await sandbox.screenshot({ path: 'reports/shore-net.png' })
  const fly = await field('fly').boundingBox()
  await sandbox.touchscreen.tap(fly.x + fly.width / 2, fly.y + fly.height / 2)
  await sandbox.getByText('Стрекоза · +0,20 ★').waitFor()
  await field('net').click()
  await sandbox.waitForFunction(
    () => window.netSounds.includes('1.06') && window.netSounds.includes('1.24'),
  )
  await sandbox.waitForFunction(() =>
    document.querySelector('#toast.show')?.textContent.includes('Сеть · 9 шт.'),
  )
  await field('shop').click()
  await panel('tab/repair').click()
  const netArt = sandbox.locator('.product-net img')
  await netArt.waitFor()
  await sandbox.waitForFunction(() => document.querySelector('.product-net img')?.naturalWidth >= 200)
  assert.equal(await panel('fixnet').innerText(), '1')
  await panel('fixnet').click()
  await panel('fixnet').getByText('Исправно').waitFor()
  console.log('Shop scroll, net wear and haul, dragonfly and three floats passed')
  await sandbox.close()
  const mobile = await b.newContext(devices['iPhone 13'])
  const phone = await mobile.newPage()
  await phone.goto(host.resolvedUrls.local[0] + '?test=1')
  const rotate = phone.locator('#turn-phone[open]')
  await rotate.waitFor()
  await phone.keyboard.press('Escape')
  assert.ok(await rotate.isVisible())
  assert.equal(await phone.locator('#lake canvas').count(), 0)
  const manifest = await (
    await mobile.request.get(host.resolvedUrls.local[0] + 'manifest.webmanifest')
  ).json()
  assert.equal(manifest.orientation, 'landscape')
  await phone.setViewportSize({ width: 844, height: 390 })
  await rotate.waitFor({ state: 'hidden' })
  await phone.getByRole('button', { name: 'На рыбалку' }).tap()
  await phone.locator('#hud [data-id=cast]').tap()
  await phone.locator('#hud[data-phase=WAIT]').waitFor()
  await phone.setViewportSize({ width: 390, height: 844 })
  await rotate.waitFor()
  await phone.waitForTimeout(1400)
  assert.equal(await phone.locator('#hud').getAttribute('data-phase'), 'WAIT')
  await phone.setViewportSize({ width: 844, height: 390 })
  await rotate.waitFor({ state: 'hidden' })
  await phone.locator('#hud[data-phase=BITE]').waitFor({ timeout: 17000 })
  await mobile.close()
  console.log('Mobile rotation gate, landscape manifest and paused cast passed')
  console.log('Journal, all waters and isolated test profile passed')
} finally {
  await b.close()
  await host.close()
}
