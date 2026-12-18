import { chromium } from 'playwright'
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
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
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
  await shot('lodge')
  for (const id of ['catalog', 'tasks', 'museum', 'wheel']) {
    await click(id)
    if (id === 'catalog') {
      await p.fill('#query', 'ерш')
      assert.equal(await p.locator('.entry:visible').count(), 1)
      await p.locator('summary:visible').click()
    }
    await shot(id)
    if (id === 'wheel') {
      await click('spin')
      await p.locator('.rolling').waitFor()
      await p.locator('.rolling').waitFor({ state: 'hidden' })
      assert.match(await btn('spin').innerText(), /2 из/)
    }
    await click('menu')
  }
  // Every top-level panel and equipment tab must fit a small phone in both orientations.
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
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
      'settings',
      'help',
    ]) {
      await click(id)
      await checkPanel()
      if (id === 'shop' || id === 'inventory') {
        for (const tab of ['rod', 'reel', 'line', 'float', 'bait', 'repair', 'extras']) {
          await click('tab/' + tab)
          await checkPanel()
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
  await p.waitForSelector('dialog:not([open])', { state: 'attached' })
  assert.match(await btn('pond').innerText(), /Лесной/)
  await shot('woods')
  for (const n of [3, 4, 5]) {
    await click('pond')
    await click('travel/loc_0' + n)
    await p.waitForSelector('dialog:not([open])', { state: 'attached' })
    await shot('water' + n)
  }
  await click('cast')
  await p.waitForSelector('[data-phase=WAIT]')
  assert.deepEqual(failures, [])
  console.log('Journal and forest passed')
} finally {
  await b.close()
  await host.close()
}
