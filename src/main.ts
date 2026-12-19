import { periods, skies } from './core/conditions'
import { travel, spin, left, wheelAngle } from './core/progress'
import '@fontsource-variable/nunito'
import '@fontsource-variable/comfortaa'
import './ui/style.css'
import './ui/panels.css'
import { dt, type Game } from './core/model'
import { aim, cancel, cast, hook, tick, valid } from './core/fishing'
import { settle, buy, equip, repair, buyPack, drawsPerStick } from './core/economy'
import { Profile, pack, unpack, validate, type Snap } from './storage/profile'
import { startLake } from './scenes/LakeScene'
import { Breath } from './scenes/smoke'
import { horizonAt, projection } from './scenes/projection'
import {
  hud,
  live,
  liveShore,
  panel,
  syncFieldBalance,
  wheelLabel,
  wheelNotice,
  type Tab,
} from './ui/view'
import { advanceFly, deployNet, liftNet, netHealth, repairNet, strikeFly } from './core/shore'
import {
  canEnter,
  enterTournament,
  finishTournament,
  forfeitTournament,
  isLevel,
  tournamentTime,
} from './core/tournament'
import { prepareBots } from './core/tournament-bots'
import { PondAudio } from './audio/pond'
import { Radio } from './audio/radio'
import * as pwa from './pwa/install'
import { followOrientation, lockLandscape, portraitPhone } from './pwa/orientation'

const get = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
const modal = get<HTMLDialogElement>('#modal'),
  root = get('#hud'),
  lake = get('#lake'),
  testMode = new URLSearchParams(location.search).get('test') === '1',
  save = new Profile(testMode)
let s: Game,
  pending: Snap | undefined,
  current = '',
  tab: Tab = 'bait',
  pull = false,
  owner: number | string | null = null,
  failed = false,
  ready = true,
  elapsed = 0,
  autosave = 0,
  timeout = 0,
  tournamentAfterCatch = false,
  leftTournament = false
const audio = new PondAudio(() => s)
const radio = new Radio(
  () => s.settings,
  syncRadio,
  () => toast('Радио недоступно'),
)
function syncRadio() {
  const button = root.querySelector<HTMLButtonElement>('[data-id=radio]')
  if (!button) return
  button.setAttribute('aria-pressed', String(radio.enabled))
  button.title = radio.title
}
const breath = new Breath(audio)
function wakeAudio() {
  if (s && !current && !document.hidden && !failed && !portraitPhone()) audio.unlock()
}
for (const event of ['touchend', 'pointerup', 'click', 'keydown']) {
  document.addEventListener(event, wakeAudio, { capture: true, passive: true })
}
// iOS Safari can ignore the viewport's scaling limits. Keep normal
// single-finger scrolling in the menus, and cancel multi-touch zoom.
const blockZoom = (event: Event) => event.preventDefault()
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, blockZoom, { passive: false, capture: true })
}
const blockMultiTouch = (event: TouchEvent) => {
  if (event.touches.length > 1 && event.cancelable) event.preventDefault()
}
document.addEventListener('touchstart', blockMultiTouch, { passive: false, capture: true })
document.addEventListener('touchmove', blockMultiTouch, { passive: false, capture: true })
window.addEventListener('pageshow', (e) => {
  if (!e.persisted || !s || failed) return
  if (leftTournament) {
    leftTournament = false
    render()
    if (s.phase !== 'CAUGHT') open('tournament-results')
  }
  if (audio.ctx) wakeAudio()
})
function toggleHud() {
  finishSmoke(undefined, false)
  s.settings.immersive = !s.settings.immersive
  root.classList.toggle('quiet', s.settings.immersive)
  if (s.settings.immersive) {
    get('#toast').hidePopover?.()
    get('#toast').classList.remove('show')
  }
  void commit()
}
function toast(msg: string, fieldReward = false) {
  if (!current && s.settings.immersive && !fieldReward) return
  const t = get('#toast')
  t.textContent = msg
  t.showPopover?.()
  t.classList.add('show')
  clearTimeout(timeout)
  timeout = window.setTimeout(() => {
    t.classList.remove('show')
    t.hidePopover?.()
  }, 2500)
}
function fatal(message: string) {
  failed = true
  audio.pause()
  modal.close()
  document.body.classList.remove('loaded')
  get('#boot').textContent = message
}
async function commit(imported?: Snap) {
  if (failed) return
  try {
    await save.save(s, imported)
    autosave = 0
  } catch {
    fatal(
      'Не удалось сохранить игру. Проверьте место на устройстве и закройте другие вкладки игры. Затем перезагрузите страницу.',
    )
  }
}
function release() {
  if (pull) audio.reel(false)
  pull = false
  owner = null
  root.querySelector('[data-id=pull].pressed')?.classList.remove('pressed')
}
function open(id: string, keepScroll = false) {
  finishSmoke(undefined, false)
  if (failed) return
  const positions = [modal, ...modal.querySelectorAll<HTMLElement>('.body, .partition-list')].map(
    (el) => (keepScroll && id === current ? el.scrollTop : 0),
  )
  release()
  current = id
  if (!id) {
    modal.close()
    render()
    if (!document.hidden) audio.unlock()
    return
  }
  modal.dataset.section = id.split('/')[0]
  modal.innerHTML = panel(id, s, tab, save.current, pending, testMode)
  if (!modal.open && !portraitPhone()) {
    const intro = get('#intro')
    if (getComputedStyle(intro).visibility === 'hidden') modal.showModal()
    else
      intro.addEventListener('animationend', function reveal(event) {
        if (event.target !== intro) return
        intro.removeEventListener('animationend', reveal)
        if (current && !modal.open && !failed && !portraitPhone()) modal.showModal()
      })
  }
  for (const [i, el] of [
    modal,
    ...modal.querySelectorAll<HTMLElement>('.body, .partition-list'),
  ].entries())
    el.scrollTop = positions[i] ?? 0
  audio.pause()
}
function render() {
  root.innerHTML = hud(s)
  syncRadio()
  root.classList.toggle('quiet', s.settings.immersive)
  root.dataset.phase = s.phase
  live(s)
  liveShore(root, s)
}
function changed(previous: Game['phase']) {
  breath.finish(s)
  release()
  audio.event(s.phase, previous)
  if (s.phase === 'CASTING') {
    get('#toast').hidePopover?.()
    get('#toast').classList.remove('show')
  }
  if (s.phase === 'BITE' && s.settings.vibration) navigator.vibrate?.([90, 65, 90])
  if (s.phase === 'AIM' && s.message && !s.settings.immersive) toast(s.message)
  if (s.phase === 'CAUGHT') {
    ready = false
    void commit().then(() => {
      ready = true
      if (!failed) {
        render()
        if (s.plan!.catch.pearl || s.plan!.catch.rarity >= 2) void audio.celebrate()
        open('catch')
      }
    })
    return
  }
  render()
  void commit()
}
function step(ms: number) {
  if (failed || current || document.hidden || !ready || portraitPhone()) return false
  elapsed += Math.min(0.16, ms / 1000)
  const prev = s.phase
  while (elapsed + 1e-10 >= dt) {
    tick(s, pull)
    elapsed -= dt
    autosave += dt
    if (s.phase !== prev) break
  }
  advanceFly(s)
  if (finishTournament(s)) {
    if (s.phase === 'CAUGHT') tournamentAfterCatch = true
    else {
      render()
      ready = false
      open('tournament-results')
      void commit().then(() => {
        ready = true
      })
      return false
    }
  }
  if (prev !== s.phase) changed(prev)
  else if (autosave >= 1.35) {
    autosave = 0
    void commit()
  }
  live(s)
  liveShore(root, s)
  audio.step()
  return true
}
function pause() {
  if (!s || failed) return
  release()
  audio.pause()
  if (!current && ready) open('resume')
  void commit()
}
function point(x: number, y: number) {
  aim(s, { x, y })
}
lake.addEventListener('pointerdown', (e) => {
  if (!s || current) return
  if (s.settings.immersive && e.clientY < horizonAt(lake.clientWidth, lake.clientHeight)) {
    toggleHud()
    return
  }
  if (!['AIM', 'WAIT'].includes(s.phase)) return
  audio.unlock()
  const p = projection(lake.clientWidth, lake.clientHeight).invert({ x: e.clientX, y: e.clientY })
  if (s.phase === 'WAIT') {
    if (!valid(s, p)) return
    cancel(s)
    aim(s, p)
    changed('WAIT')
    return
  }
  point(p.x, p.y)
})
function pulling(source: number | string) {
  if (!s || current || !ready || owner !== null || !['BITE', 'FIGHT'].includes(s.phase)) return
  audio.unlock()
  if (s.phase === 'BITE') {
    hook(s)
    changed('BITE')
  }
  owner = source
  pull = true
  root.querySelector('[data-id=pull]')?.classList.add('pressed')
  audio.reel(true)
}
function startSmoke(id: number | string) {
  if (!s || current || !ready || breath.active) return
  audio.unlock()
  if (!breath.begin(s, id)) return
  const b = root.querySelector<HTMLElement>('[data-id=smoke]')!
  b.classList.add('pressed')
  b.style.setProperty('--left', (100 * s.puffs) / drawsPerStick + '%')
  b.querySelector('small')!.textContent = String(s.cigarettes)
  void commit()
}
function finishSmoke(id?: number | string, release = true) {
  if (breath.finish(s, id, release)) {
    const b = root.querySelector<HTMLElement>('[data-id=smoke]')
    b?.classList.remove('pressed')
    if (b && !s.cigarettes && !s.puffs) b.querySelector('small')!.textContent = '+'
  }
}
root.addEventListener('contextmenu', (e) => {
  if ((e.target as Element).closest('[data-id=pull], [data-id=smoke]')) e.preventDefault()
})
// Some hybrid browsers deliver compatibility mouse events alone after touch.
function pressReel(e: PointerEvent | MouseEvent) {
  const button = (e.target as Element).closest('button')
  if (button?.dataset.id === 'smoke' && e.button === 0 && (s.cigarettes || s.puffs) && !breath.active) {
    e.preventDefault()
    if ('pointerId' in e) root.setPointerCapture(e.pointerId)
    startSmoke('pointerId' in e ? e.pointerId : 'mouse')
    return
  }
  if (button?.dataset.id === 'pull' && !button.disabled && e.button === 0 && owner === null) {
    e.preventDefault()
    // The button is redrawn on BITE → FIGHT. Keep capture on the stable HUD.
    if ('pointerId' in e) {
      root.setPointerCapture(e.pointerId)
      pulling(e.pointerId)
    } else pulling('mouse')
  }
}
root.addEventListener('pointerdown', pressReel)
root.addEventListener('mousedown', pressReel)
window.addEventListener('mouseup', () => {
  finishSmoke('mouse')
  if (owner === 'mouse') release()
})
function pointerEnd(e: PointerEvent) {
  finishSmoke(e.pointerId, e.type === 'pointerup')
  if (owner === e.pointerId) release()
}
window.addEventListener('pointerup', pointerEnd)
window.addEventListener('pointercancel', pointerEnd)
root.addEventListener('lostpointercapture', (e) => {
  if (e.target === root) pointerEnd(e)
})
window.addEventListener('blur', () => {
  release()
  finishSmoke(undefined, false)
})
window.addEventListener('pagehide', () => {
  if (s && !failed) leftTournament = forfeitTournament(s)
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
modal.oncancel = (e) => {
  e.preventDefault()
  if (current !== 'catch') open('')
}
for (const type of ['selectstart', 'contextmenu']) {
  modal.addEventListener(type, (e) => {
    if (current === 'catch') e.preventDefault()
  })
}
function syncWheel() {
  if (current !== 'wheel' || !modal.open) return
  const now = Date.now()
  const button = modal.querySelector<HTMLButtonElement>('[data-id=spin]')!
  const label = button.querySelector('span')!
  const notice = modal.querySelector<HTMLElement>('.wheel-notice')!
  const text = wheelLabel(s, now)
  const hint = wheelNotice(s, now)
  if (label.textContent !== text) label.textContent = text
  if (notice.textContent !== hint) notice.textContent = hint
  button.disabled = !left(s, now) || s.phase !== 'AIM' || !!modal.querySelector('.rolling')
}
window.setInterval(() => {
  syncWheel()
  const cooldown = modal.querySelector<HTMLElement>('.tournament-cooldown')
  if (!cooldown || !modal.open) return
  const remaining = (s.tournament.nextEntryAt - Date.now()) / 1000
  cooldown.hidden = remaining <= 0
  cooldown.querySelector('b')!.textContent = tournamentTime(remaining)
  modal.querySelectorAll<HTMLButtonElement>('.tournament-join').forEach((button) => {
    const [, tier, place] = button.dataset.id!.split('/')
    const level = Number(tier)
    button.disabled = !isLevel(level) || !canEnter(s, level, place)
  })
}, 1000)
window.addEventListener('keydown', (e) => {
  if (!s || current || portraitPhone() || e.altKey || e.ctrlKey || e.metaKey || !ready) return
  const focus = (e.target as HTMLElement).closest('button')
  if (e.code === 'KeyH' && !e.repeat) {
    toggleHud()
    return
  }
  if (
    focus?.dataset.id === 'smoke' &&
    (s.cigarettes || s.puffs) &&
    ['Space', 'Enter'].includes(e.code)
  ) {
    e.preventDefault()
    if (!e.repeat) startSmoke(e.code)
    return
  }
  if (
    e.code === 'KeyR' ||
    (['Space', 'Enter'].includes(e.code) && focus?.dataset.id === 'pull') ||
    (e.code === 'Space' && !focus)
  ) {
    e.preventDefault()
    if (!e.repeat) pulling(e.code)
    return
  }
  if (focus && ['Space', 'Enter'].includes(e.code)) return
  if (e.repeat && !e.code.startsWith('Arrow')) return
  if (e.code.startsWith('Arrow') && s.phase === 'AIM') {
    point(
      s.rig.x + (e.code === 'ArrowRight' ? 0.4 : e.code === 'ArrowLeft' ? -0.4 : 0),
      s.rig.y + (e.code === 'ArrowUp' ? 0.4 : e.code === 'ArrowDown' ? -0.4 : 0),
    )
    return
  }
  const id = ({ Enter: 'cast', KeyI: 'inventory', Escape: 'menu' } as Record<string, string>)[e.code]
  if (id) {
    e.preventDefault()
    void action(id)
  }
})
window.addEventListener('keyup', (e) => {
  finishSmoke(e.code)
  if (owner === e.code) release()
})
modal.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement
  if (!input.dataset.opt) return
  Object.assign(s.settings, {
    [input.dataset.opt]: input.type === 'checkbox' ? input.checked : +input.value,
  })
  audio.volume()
  radio.volume()
  void commit()
})
async function inspect(file: Blob) {
  try {
    pending = await unpack(file)
    open('confirm')
  } catch {
    toast('Файл повреждён или версия не поддерживается')
  }
}
async function action(command: string) {
  if (failed || !ready || portraitPhone()) return
  const [id, key] = command.split('/'),
    before = s.phase
  if (!current) audio.unlock()
  if (!['pull', 'cast', 'net'].includes(id)) audio.sound('ui', 730, 400, 0.09, 0.11)
  if (['coins', 'starCents', 'release'].includes(id)) {
    if (settle(s, id as 'coins' | 'starCents' | 'release', +key)) {
      ready = false
      await commit()
      ready = true
      const results = tournamentAfterCatch
      tournamentAfterCatch = false
      open(results ? 'tournament-results' : '')
      if (!results) toast(s.message)
    }
    return
  }
  switch (id) {
    case 'join-tournament': {
      const level = Number(key)
      const place = command.split('/')[2]
      if (!isLevel(level) || !canEnter(s, level, place) || !current.startsWith('tournament')) return
      const seed = (s.seed ^ Math.imul(Math.floor(s.time * 1000), 0x726ab3a5)) >>> 0
      ready = false
      const bots = prepareBots(s, level, place, seed)
      enterTournament(s, level, place, seed, bots)
      await commit()
      ready = true
      open('')
      return
    }
    case 'forfeit-tournament':
      if (current !== 'tournament-leave' || !forfeitTournament(s)) return
      ready = false
      await commit()
      ready = true
      render()
      open('tournament-results')
      return
    case 'hide':
      toggleHud()
      return
    case 'net': {
      if (current) return
      if (s.shore.net.setAt !== null) {
        const result = liftNet(s)
        if (!result) return
        audio.netSplash(true)
        const rare = result.haul.filter((fish) => fish.rarity === 1).length
        toast(
          result.haul.length
            ? 'Сеть · ' +
                result.haul.length +
                ' шт.' +
                (rare ? ' · редких ' + rare : '') +
                ' · +' +
                result.coins +
                ' мон.'
            : 'Сеть пока пуста',
          true,
        )
      } else if (netHealth(s) <= 0) {
        tab = 'repair'
        open('shop')
        return
      } else {
        if (!deployNet(s)) return
        audio.netSplash(false)
      }
      liveShore(root, s)
      syncFieldBalance(root, s)
      void commit()
      return
    }
    case 'fly':
      if (current || !strikeFly(s)) return
      toast('Стрекоза · +0,20 ★', true)
      liveShore(root, s)
      syncFieldBalance(root, s)
      void commit()
      return
    case 'fixnet':
      if (current !== 'shop' && current !== 'inventory') return
      if (repairNet(s)) {
        ready = false
        await commit()
        ready = true
        open(current, true)
      }
      return
    case 'smoke':
      if (!s.cigarettes && !s.puffs) {
        tab = 'extras'
        open('shop')
      }
      return
    case 'pack':
      if (buyPack(s)) {
        ready = false
        await commit()
        ready = true
        open('shop', true)
      }
      return
    case 'cast':
      if (s.health[s.gear.reel] === 0) {
        tab = 'repair'
        open('shop')
        return
      }
      if (['WAIT', 'NIBBLE'].includes(s.phase)) {
        const { x, y } = s.rig
        cancel(s)
        aim(s, { x, y })
      }
      cast(s)
      break
    case 'pull':
      if (s.phase === 'BITE') {
        pulling('assist')
        release()
      }
      return
    case 'lose':
      cancel(s, true)
      open('')
      break
    case 'menu':
      void commit()
      open('menu')
      return
    case 'close':
      open('')
      return
    case 'clock':
    case 'sky': {
      if (current !== 'conditions' || s.tournament.round) return
      if (id === 'clock' && (key === 'auto' || periods.some((mode) => mode === key)))
        s.conditions.clock = key as typeof s.conditions.clock
      if (id === 'sky' && (key === 'auto' || skies.some((mode) => mode === key)))
        s.conditions.sky = key as typeof s.conditions.sky
      live(s)
      void commit()
      open('conditions')
      return
    }
    case 'radio':
      radio.toggle()
      return
    case 'bait':
      tab = 'bait'
      open('inventory')
      return
    case 'tab':
      tab = key as Tab
      open(current)
      return
    case 'buy':
    case 'equip':
    case 'fix': {
      if ({ buy, equip, fix: repair }[id](s, key)) {
        if (!valid(s, s.rig)) aim(s, { x: 2.6, y: 10 })
        ready = false
        await commit()
        ready = true
        open(current, true)
        if (id === 'fix') toast('Снасть отремонтирована')
      }
      return
    }
    case 'export': {
      await commit()
      const a = document.createElement('a')
      a.download = 'fishing-save-' + new Date().toISOString().slice(0, 10).replaceAll('-', '') + '.json'
      a.href = URL.createObjectURL(new Blob([await pack(save.current)], { type: 'application/json' }))
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
      return
    }
    case 'import': {
      if (s.tournament.round) return
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json,application/json'
      input.onchange = () => {
        if (input.files?.[0]) void inspect(input.files[0])
      }
      input.click()
      return
    }
    case 'backup':
      if (s.tournament.round) return
      pending = (await save.read('backup')) ?? (await save.read('previous'))
      if (pending) open('confirm')
      else toast('Копий пока нет')
      return
    case 'replace':
      if (pending && !s.tournament.round) {
        ready = false
        s = validate(pending.payload)
        const left = forfeitTournament(s)
        tournamentAfterCatch = false
        await commit(pending)
        ready = true
        pending = undefined
        elapsed = 0
        render()
        open(s.phase === 'CAUGHT' ? 'catch' : left ? 'tournament-results' : 'resume')
      }
      return
    case 'catalog':
      open(command)
      return
    case 'travel':
      if (s.journal.place !== key) {
        if (!travel(s, key)) return
        const left = forfeitTournament(s)
        ready = false
        await commit()
        ready = true
        if (left) {
          render()
          open('tournament-results')
          return
        }
      }
      open('')
      return
    case 'spin': {
      const previous = s.journal.prize
      if (current !== 'wheel' || modal.querySelector('.rolling') || !spin(s)) return
      ready = false
      await commit()
      ready = true
      if (current !== 'wheel' || failed) return
      open('wheel')
      const body = modal.querySelector<HTMLElement>('.body')!
      if (!s.settings.reduce) {
        body.style.setProperty('--from', -wheelAngle(previous) + 'deg')
        body.classList.add('rolling')
        const button = body.querySelector<HTMLButtonElement>('[data-id=spin]')!
        button.disabled = true
        setTimeout(() => {
          body.classList.remove('rolling')
          syncWheel()
        }, 1800)
      }
      return
    }
    case 'full':
      await pwa.full(() => open('install'))
      if (document.fullscreenElement) await lockLandscape()
      return
    case 'install':
      await pwa.install(() => open('install'))
      return
    case 'update':
      if (s.phase === 'AIM') {
        await commit()
        pwa.apply()
      }
      return
    default:
      open(id)
      return
  }
  if (before !== s.phase) changed(before)
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button')
  if (b?.dataset.id && !b.disabled) {
    if (e.detail) b.blur()
    void action(b.dataset.id)
  }
})
const landscapeReady = followOrientation(
  get<HTMLDialogElement>('#turn-phone'),
  () => {
    if (!s || failed) return
    release()
    finishSmoke(undefined, false)
    audio.pause()
    void commit()
  },
  () => {
    if (!s || failed || document.hidden) return
    if (current && !modal.open) open(current)
    else if (!current) audio.unlock()
  },
)
async function start() {
  try {
    await landscapeReady
    s = await save.open()
    const left = forfeitTournament(s)
    if (left) await commit()
    if (failed) return
    render()
    const entry =
      s.phase === 'CAUGHT'
        ? 'catch'
        : left
          ? 'tournament-results'
          : s.phase === 'AIM'
            ? 'menu'
            : 'resume'
    open(entry)
    pwa.register()
    startLake(
      () => s,
      step,
      () => pull,
      () => audio.splash(0.3),
      breath,
    )
  } catch (err) {
    console.error(err)
    fatal(
      'Игра не запустилась. Разрешите локальное хранилище и откройте игру по HTTPS или через localhost.',
    )
  }
}
if (navigator.locks)
  void navigator.locks.request(
    'pond' + location.pathname + (testMode ? ':test' : ''),
    { ifAvailable: true },
    async (lock) => {
      if (!lock) {
        fatal('Игра уже открыта. Закройте другую вкладку и обновите страницу.')
        return
      }
      await start()
      await new Promise(() => {})
    },
  )
else void start()

modal.addEventListener('input', () => {
  const field = (id: string) => modal.querySelector<HTMLInputElement>('#' + id)?.value ?? ''
  if (!modal.querySelector('#query')) return
  const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е')
  let visible = 0
  modal.querySelectorAll<HTMLElement>('.entry').forEach((el) => {
    const d = el.dataset
    el.hidden =
      !normalize(d.name!).includes(normalize(field('query').trim())) ||
      !d.water!.includes(field('waters')) ||
      (!!field('known') && d.known !== field('known')) ||
      (!!field('grade') && d.grade !== field('grade'))
    if (!el.hidden) visible++
  })
  modal.querySelector<HTMLElement>('#none')!.hidden = visible > 0
})
modal.addEventListener('change', (event) => {
  const field = event.target as HTMLSelectElement
  if (field.id === 'tournament-water' && current.split('/')[0] === 'tournament')
    open('tournament/' + field.value)
})
