import { chromium, devices, webkit } from 'playwright'
import { preview } from 'vite'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const engine = process.env.BROWSER || 'chromium'
const server = process.env.GAME_URL
  ? undefined
  : await preview({ preview: { host: '127.0.0.1', port: 4324 } })
const browser = await (engine === 'webkit'
  ? webkit.launch()
  : chromium.launch(
      existsSync('/usr/bin/chromium')
        ? { executablePath: '/usr/bin/chromium', args: ['--disable-webgl', '--no-sandbox'] }
        : {},
    ))
const base = process.env.GAME_URL || server.resolvedUrls.local[0]
mkdirSync('reports', { recursive: true })
try {
  const page = await browser.newPage({
    ...devices['iPhone 13 landscape'],
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: !!process.env.GAME_URL,
  })
  page.setDefaultTimeout(22000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const clone = window.structuredClone.bind(window)
    window.structuredClone = (data, options) => {
      if (data?.tournament?.round && data?.shore && data?.gear) window.testRoundState = data
      return clone(data, options)
    }
  })

  const modal = page.locator('#modal')
  const button = (id) => modal.locator('[data-id="' + id + '"]')
  const menu = page.locator('#hud [data-id=menu]')
  const clock = page.locator('#hud .tournament-clock')
  const timer = clock.getByRole('timer')
  await page.goto(base)
  await page.getByText('Версия 0.2.0-beta.14', { exact: false }).waitFor()
  await button('tournament').tap()
  assert.equal(await modal.locator('#tournament-water option').count(), 1)
  await modal.getByText('При выходе из игры, перезагрузке или переезде взнос сгорает.').waitFor()
  await button('join-tournament/0/loc_01').tap()
  await clock.waitFor()
  const actual = await timer.innerText()
  assert.match(actual, /^[45]:[0-5]\d$/)
  const clockBox = await clock.boundingBox()
  const hoursBox = await page.locator('#hud .field-clock').boundingBox()
  assert.ok(clockBox.y > hoursBox.y + hoursBox.height)
  assert.equal(clockBox.x, hoursBox.x)
  await page.screenshot({ path: 'reports/tournament-clock-' + engine + '.png' })
  await page.waitForFunction(
    (initial) => document.querySelector('.tournament-clock [role=timer]').textContent !== initial,
    actual,
  )
  await clock.tap()
  assert.equal(await modal.locator('tbody tr').count(), 10)
  const paused = await timer.innerText()
  await page.waitForTimeout(1200)
  assert.equal(await timer.innerText(), paused)
  await page.screenshot({ path: 'reports/tournament-table-' + engine + '.png' })
  await button('close').last().tap()

  const active = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('pond:' + location.pathname.replace(/index.html$/, ''))
      r.onsuccess = () => resolve(r.result)
      r.onerror = reject
    })
    const snap = await new Promise((resolve, reject) => {
      const r = db.transaction('snap').objectStore('snap').get('main')
      r.onsuccess = () => resolve(r.result)
      r.onerror = reject
    })
    db.close()
    return snap
  })
  assert.equal(active.payload.coins, 5)
  assert.ok(active.payload.tournament.round)
  await page.reload()
  await modal.locator('#panel-title').waitFor()
  await clock.waitFor({ state: 'hidden' })
  if ((await modal.locator('#panel-title').innerText()) === 'Участие завершено')
    await button('menu').tap()
  if ((await button('tournament').count()) === 0) await menu.tap()
  await button('tournament').tap()
  assert.match(await modal.locator('.balances').innerText(), /^5\b/)
  assert.equal(await button('join-tournament/0/loc_01').isDisabled(), true)
  await button('tournament-results').tap()
  await modal.getByText(/Взнос сгорел/).waitFor()

  // Simulate a process kill where the exit handler never got to save.
  await page.evaluate(async (snap) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('pond:' + location.pathname.replace(/index.html$/, ''))
      r.onsuccess = () => resolve(r.result)
      r.onerror = reject
    })
    await new Promise((resolve, reject) => {
      const tx = db.transaction('snap', 'readwrite')
      tx.objectStore('snap').put(snap, 'main')
      tx.oncomplete = resolve
      tx.onabort = reject
    })
    db.close()
  }, active)
  await page.reload()
  await modal.getByText(/Взнос сгорел/).waitFor()
  await clock.waitFor({ state: 'hidden' })
  await button('menu').tap()
  await button('tournament').tap()
  assert.match(await modal.locator('.balances').innerText(), /^5\b/)
  await page.goto(base + '?test=1')
  await page.getByText('Версия 0.2.0-beta.14', { exact: false }).waitFor()
  await button('tournament').tap()
  assert.equal(await modal.locator('#tournament-water option').count(), 5)
  await button('join-tournament/0/loc_01').tap()
  await timer.waitFor()
  await page.evaluate(() => {
    const s = window.testRoundState
    s.tournament.round.player = { grams: 125000, count: 5, biggest: 25000 }
    s.time = s.tournament.round.end - 0.2
  })
  await modal.getByRole('heading', { name: 'Итоги турнира' }).waitFor()
  assert.match(await modal.locator('.your-score').innerText(), /225/)
  assert.equal(await modal.locator('tbody tr').count(), 10)
  await clock.waitFor({ state: 'hidden' })
  await page.reload()
  await button('tournament').tap()
  assert.equal((await modal.locator('.balances span').first().innerText()).replace(/\D/g, ''), '50180')
  await button('tournament-results').tap()
  await modal.getByRole('heading', { name: 'Итоги турнира' }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    engine,
    'tournament entry, countdown, pause, forfeits, final leaderboard and single payout passed',
  )
} finally {
  await browser.close()
  await server?.close()
}
