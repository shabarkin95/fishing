import { biteActivity, clock, periodNames, periods, skies, skyNames, weather } from '../core/conditions'
import { pearls, pearlStatus } from '../data/pearls'
import { version } from '../../package.json'
import {
  createElement,
  Circle,
  Diamond,
  Crown,
  Trophy,
  ListChecks,
  Compass,
  Waves,
  Wrench,
  Package,
  AudioLines,
  SlidersHorizontal,
  Store,
  Landmark,
  MapPin,
  Sun,
  Maximize,
  Pause,
  Backpack,
  ShoppingBasket,
  UserRound,
  Settings,
  BookOpen,
  FishingRod,
  EyeOff,
  Cigarette,
  RefreshCcw,
  RotateCw,
  Radio as RadioIcon,
  X,
  Play,
  ArrowLeft,
  Download,
  Upload,
  Fish,
  TriangleAlert,
  Clock3,
  HelpCircle,
  Check,
  Star,
  Moon,
  type IconNode,
} from 'lucide'
import { type Game, type Catch } from '../core/model'
import {
  labels,
  kinds,
  item,
  items,
  species,
  fish,
  rarities,
  canSell,
  rankedBaits,
} from '../data/catalog'
import { left, wheelAngle } from '../core/progress'
import { guide } from '../data/guide'
import { lakes, lakeName, eco, lengths } from '../data/catalog'
import {
  priceFor,
  value,
  repairCost,
  canSmoke,
  packPrice,
  packSize,
  drawsPerStick,
} from '../core/economy'
import { range } from '../core/fishing'
import { questSpots } from '../core/bites'
import {
  botNames,
  canEnter,
  levels,
  recommendedClass,
  standings,
  tournamentTime,
  type Level,
} from '../core/tournament'

import { netCount, netCapacity, netHealth, netRepairCost, flyPosition } from '../core/shore'
import dragonfly from './dragonfly.svg?raw'
import type { Snap } from '../storage/profile'
import { updateReady, standalone } from '../pwa/install'
export const ic = (i: IconNode) =>
  createElement(i, {
    'aria-hidden': 'true',
    class: i === Star ? 'lucide-star' : '',
    'stroke-width': 2.35,
  }).outerHTML
const money = (n: number) => n.toLocaleString('ru-RU')
export const coins = (n: number) => '<i class="coin"></i>' + money(n)
const stars = (n: number) => ic(Star) + (n / 100).toFixed(2).replace('.', ',')
const activeHours = (id: string) =>
  periods
    .filter((_, i) => biteActivity(id, i) >= 1.15)
    .map((p) => periodNames[p].toLowerCase())
    .join(', ')
export const wheelLabel = (s: Game, now = Date.now()) =>
  'Вращать · ' + left(s, now) + ' из ' + eco.wheel.spinsPerWindow
export function wheelNotice(s: Game, now = Date.now()) {
  const minutes = Math.ceil((s.journal.wheelResetAt - now) / 60000)
  if (minutes <= 0) return 'Три бесплатные попытки каждые три часа'
  const hours = Math.floor(minutes / 60)
  return 'Новый набор попыток через ' + (hours ? hours + ' ч ' : '') + (minutes % 60) + ' мин'
}
const gram = (g: number) => (g >= 1000 ? (g / 1000).toFixed(3).replace('.', ',') + ' кг' : g + ' г')
export const btn = (id: string, label: string, icon?: IconNode, css = '', disabled = false) =>
  `<button data-id="${id}" class="${css}" ${disabled ? 'disabled' : ''}>${icon ? ic(icon) : ''}${label}</button>`
const circle = (id: string, label: string, icon: IconNode) =>
  `<button aria-label="${label}" title="${label}" data-id="${id}" class="round">${ic(icon)}</button>`
const art = (id: string, collection?: string) =>
  `<img class="specimen" src="./assets/${collection ? 'pearls/' + collection : 'fish/' + id}.webp" alt="${species(id).name}">`
const balanceContent = (s: Game) => `<span>${coins(s.coins)}</span><span>${stars(s.starCents)}</span>`
const balances = (s: Game) => `<div class="balances">${balanceContent(s)}</div>`
export function syncFieldBalance(root: HTMLElement, s: Game) {
  root.querySelector('header .balances')!.innerHTML = balanceContent(s)
}
const netIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-3 13-6 3-6-3L3 5zM4 10h16M6 15h12M9 5l1 14m5-14-1 14M3 3v4m9-4v4m9-4v4"/></svg>'
const thumbnail = (id: string) =>
  '<img class="thumb ' +
  id +
  '" alt="" src="./assets/equipment/' +
  (id === 'free' ? 'bait_01' : id) +
  '.webp">'

export function hud(s: Game) {
  const p = s.phase,
    aim = p === 'AIM',
    fight = ['BITE', 'FIGHT', 'SNAGGED'].includes(p),
    bite = p === 'BITE',
    b = s.gear.bait
  return `<header><output class="field-clock" aria-live="off"></output><button class="place" data-id="pond">${ic(MapPin)}<span>${lakeName(s.journal.place)}<small id="clock"></small></span></button>${balances(s)}${circle('radio', 'Радио', RadioIcon)}${circle('full', 'Полный экран', Maximize)}${circle('menu', 'Пауза', Pause)}${circle('hide', 'Скрыть интерфейс · Коснитесь неба, чтобы вернуть', EyeOff)}<button class="tournament-clock" data-id="tournament" aria-label="Таблица турнира" hidden>${ic(Clock3)}<span>Турнир <b role="timer"></b></span></button></header>
 ${fight ? `<aside class="fight"><div class="meter-label">Катушка</div><div class="meter-line"><div class="track"><i></i></div><b id="load"></b></div><div class="meter-label">Вываживание</div><div class="meter-line"><progress max="1" aria-label="Вываживание"></progress><b id="tired"></b></div></aside>` : ''}
 <div class="gear">${canSmoke(s) ? `<button data-id="smoke" aria-label="Сигареты" title="Сигареты · Удерживайте для затяжки" style="--left:${(s.puffs / drawsPerStick) * 100}%">${ic(Cigarette)}<small>${s.cigarettes || s.puffs ? s.cigarettes : '+'}</small></button>` : ''}${circle('inventory', 'Рюкзак', Backpack)}${circle('shop', 'Магазин', ShoppingBasket)}</div>
 <button class="bait" data-id="bait" aria-label="Наживка · ${item(b).name}"><i>${thumbnail(b)}</i><span>${b === 'free' ? '∞' : s.stock[b]}</span></button>
 <button class="round net-tool" data-id="net">${netIcon}</button>
 <button class="dragonfly" data-id="fly" aria-label="Прихлопнуть стрекозу" hidden>${dragonfly}</button>
 <nav>${btn('cast', 'Заброс', FishingRod, aim ? 'gold' : '', !['AIM', 'WAIT', 'NIBBLE'].includes(p))}${btn('pull', 'Тянуть', RotateCw, bite || fight ? 'gold' : '', !bite && p !== 'FIGHT')}</nav>`
}
export function liveShore(root: HTMLElement, s: Game) {
  const tool = root.querySelector<HTMLButtonElement>('.net-tool')!
  const set = s.shore.net.setAt !== null
  const count = set ? netCount(s) : 0
  const intact = netHealth(s) > 0
  const label = set
    ? intact
      ? 'Достать сеть'
      : 'Достать изношенную сеть'
    : intact
      ? 'Забросить сеть у берега'
      : 'Починить сеть'
  if (tool.title !== label) {
    tool.title = label
    tool.setAttribute('aria-label', label)
    tool.setAttribute('aria-pressed', String(set))
  }
  tool.disabled = s.phase === 'CAUGHT' || (!set && !['AIM', 'WAIT'].includes(s.phase))
  const progress = set ? count + ' из ' + netCapacity + ' рыб в сети' : ''
  if (tool.getAttribute('aria-description') !== progress) {
    tool.setAttribute('aria-description', progress)
    tool.classList.toggle('full', count === netCapacity)
  }
  const fly = root.querySelector<HTMLButtonElement>('.dragonfly')!
  const pos = flyPosition(s)
  fly.hidden = !pos || s.phase === 'CAUGHT'
  if (pos && !fly.hidden) {
    fly.style.setProperty('--fly-x', pos.x * 100 + '%')
    fly.style.setProperty('--fly-y', pos.y * 100 + '%')
    fly.style.setProperty('--fly-tilt', pos.direction * 32 + 'deg')
    fly.classList.toggle('still', s.settings.reduce)
  }
}
export function live(s: Game) {
  const { hour, period } = clock(s)
  const { sky } = weather(s)
  const now = Math.floor(hour * 60) + '/' + sky
  const stamp = [Math.floor(hour), Math.floor(hour * 60) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
  for (const display of document.querySelectorAll<HTMLElement>('#clock, .field-clock')) {
    if (display.dataset.minute === now) continue
    display.dataset.minute = now
    display.innerHTML =
      ic(period === 'night' ? Moon : Sun) + '<span>' + stamp + ' · ' + periodNames[period] + '</span>'
    display.title = skyNames[sky]
  }
  const timer = document.querySelector<HTMLElement>('.tournament-clock')!
  const round = s.tournament.round
  timer.hidden = !round
  if (round) {
    const label = tournamentTime(round.end - s.time)
    const time = timer.querySelector('b')!
    if (time.textContent !== label) time.textContent = label
  }
  if (!['BITE', 'FIGHT', 'SNAGGED'].includes(s.phase)) return
  const r = s.rig,
    pct = (v: number) => Math.floor(v * 100) + '%'
  const reel = document.querySelector<HTMLElement>('[data-id="pull"]')!
  reel.classList.toggle('strain', r.tension >= 0.78)
  reel.classList.toggle('critical', r.tension >= 0.9)
  document.querySelector('#load')!.textContent = pct(r.tension)
  const fill = document.querySelector<HTMLElement>('.track i')!
  const t = Math.min(1, r.tension)
  const hue = t < 0.7 ? 129 - 90 * (t / 0.7) ** 10 : Math.max(2, 39 - 185 * (t - 0.7))
  fill.style.width = pct(t)
  fill.style.setProperty('--load-color', `hsl(${hue} 90% 56%)`)
  document.querySelector('#tired')!.textContent = pct(r.fatigue)
  document.querySelector<HTMLProgressElement>('#hud .fight progress')!.value = r.fatigue
}
export const tabs = [...kinds, 'repair', 'extras'] as const
export type Tab = (typeof tabs)[number]
const tabIcons: Record<Tab, IconNode> = {
  rod: FishingRod,
  reel: RotateCw,
  line: Circle,
  float: MapPin,
  bait: Fish,
  repair: Wrench,
  extras: Package,
}
const sectionIcons: Record<string, IconNode> = {
  menu: FishingRod,
  resume: Pause,
  giveup: Fish,
  pond: Waves,
  catalog: BookOpen,
  tasks: ListChecks,
  museum: Landmark,
  wheel: Compass,
  shop: Store,
  inventory: Backpack,
  catch: Fish,
  awards: Trophy,
  profile: UserRound,
  confirm: Upload,
  conditions: Sun,
  tournament: Trophy,
  'tournament-results': Trophy,
  'tournament-leave': Trophy,
  settings: Settings,
  install: Download,
  help: HelpCircle,
}
function goods(s: Game, tab: Tab, shop: boolean) {
  const sale = tab === 'repair'
  const limits = (['rod', 'reel', 'line'] as const)
    .map((k) => {
      const id = s.gear[k]
      return { name: item(id).name, kg: item(id).nominalKg! * (0.65 + 0.35 * (s.health[id] ?? 1)) }
    })
    .sort((a, b) => a.kg - b.kg)
  const weak = limits[0]
  return `<div class="partition goods-shell"><aside class="partition-side"><div role="group" class="tabs goods-tabs" aria-label="Категории снастей">${tabs.map((t) => btn('tab/' + t, t === 'extras' ? 'Прочее' : labels[t], tabIcons[t], t === tab ? 'active' : '')).join('')}${btn(shop ? 'inventory' : 'shop', shop ? 'Рюкзак' : 'Магазин', shop ? Backpack : ShoppingBasket, 'tab-link')}</div>${balances(s)}<small>Оснастка · ${+weak.kg.toFixed(2)} кг · заброс до ${range(s)} м${weak.kg < limits[2].kg ? ' · ограничивает «' + weak.name + '»' : ''}</small>${s.journal.kits || s.journal.coupons ? '<small>Ремнаборы · ' + s.journal.kits + ' · Купоны · ' + s.journal.coupons + '<br>Ремнабор применяется от 10 монет или при нехватке средств. Купон даёт скидку 10%, до 100 монет.</small>' : ''}</aside><section class="partition-list" aria-label="Список снастей">
 ${tab === 'extras' ? `<article class="goods-card"><i class="product pack"><b>20</b></i><section><strong>Сигареты</strong><small>Пачка × ${packSize} · В запасе ${s.cigarettes}</small><small>Осталось затяжек в начатой сигарете — ${s.puffs}</small></section>${shop ? btn('pack', coins(packPrice), undefined, 'gold goods-action', s.coins < packPrice || !canSmoke(s)) : ''}</article><p class="goods-note">Удерживайте кнопку с сигаретой на берегу или во время ожидания. Отпустите для выдоха. В одной сигарете ${drawsPerStick} затяжек.</p>` : ''}
 ${sale ? '<p class="goods-note">Чем больше износ, тем дороже восстановление. Цена указана за полный ремонт.</p>' : ''}
 ${sale ? `<article class="goods-card"><i class="product product-net">${thumbnail('net')}</i><section><strong>Береговая сеть</strong><small>Состояние ${Math.floor(netHealth(s) * 100)}%</small>${s.shore.net.setAt !== null ? '<small>Сначала достаньте сеть</small>' : ''}</section>${btn('fixnet', netRepairCost(s) ? coins(netRepairCost(s)) : 'Исправно', undefined, 'gold goods-action', s.phase !== 'AIM' || s.shore.net.setAt !== null || !netRepairCost(s) || s.coins < netRepairCost(s))}</article>` : ''}
 ${s.phase !== 'AIM' && tab !== 'extras' ? '<p class="goods-note">Смена снастей и покупки доступны между забросами.</p>' : ''}
 ${items
   .filter((i) =>
     sale
       ? ['rod', 'reel'].includes(i.type) && s.stock[i.id]
       : i.type === tab && (shop ? i.priceCoins > 0 : s.stock[i.id]),
   )
   .map((i) => {
     const id = i.id,
       on = s.gear[i.type] === id,
       owned = s.stock[id],
       hp = s.health[id],
       price = sale ? repairCost(s, id) : priceFor(s, id)

     const status = on ? 'Выбрано' : owned ? 'В рюкзаке' : ''
     const disabled =
       s.phase !== 'AIM' ||
       (sale
         ? hp === 1 || price > s.coins
         : shop
           ? price > s.coins || (!!owned && !['bait', 'line'].includes(i.type))
           : on || hp === 0)
     const stat = (j: typeof i) =>
       j.castM
         ? j.nominalKg +
           ' кг · ' +
           j.castM +
           ' м' +
           (j.reelSpeedMps ? ' · ' + j.reelSpeedMps + ' м/с' : '')
         : j.sensitivity
           ? 'Чувствительность ' + j.sensitivity
           : j.nominalKg
             ? j.nominalKg + ' кг'
             : j.id === 'free'
               ? 'Без ограничений'
               : 'Упаковка × ' + j.qty
     return `<article class="goods-card"><i class="product product-${i.type}">${thumbnail(id)}</i><section><strong>${i.name}</strong><small>${stat(i)}</small>${!sale && !on && tab !== 'bait' ? '<small>Сейчас ' + stat(item(s.gear[i.type])) + '</small>' : ''}<small>${hp != null ? 'Состояние ' + Math.floor(hp * 100) + '%' : id === 'free' ? '' : i.type === 'line' ? 'Запасных ' + (owned - Number(on)) : 'В наличии ' + owned}</small></section>
 ${btn((sale ? 'fix' : shop ? 'buy' : 'equip') + '/' + id, sale ? (hp === 1 ? 'Исправно' : price ? coins(price) : 'Ремнабор') : shop ? (owned && !['line', 'bait'].includes(i.type) ? status : coins(price)) : on ? 'Выбрано' : 'Выбрать', undefined, 'gold goods-action', disabled)}</article>`
   })
   .join('')}
 </section></div>`
}
const date = (v: string) => new Date(v).toLocaleString('ru')
const short = (e: Snap) =>
  `<small>${e.profileId.slice(0, 8)} · ${date(e.savedAt)}</small>${e.payload.stats.caught} рыб · ${e.payload.coins} мон. · ${(e.payload.starCents / 100).toFixed(2)} ★`
const volumes = {
  master: 'Общая громкость',
  water: 'Вода',
  nature: 'Птицы и лягушки',
  insects: 'Насекомые',
  gear: 'Снасти',
  ui: 'Интерфейс',
  radio: 'Радио',
}
const toggles = {
  mute: 'Без звука',
  assist: 'Время на реакцию +50%',
  vibration: 'Вибрация',
  reduce: 'Меньше движения',
  eco: 'Экономичный режим · 30 FPS',
  immersive: 'Скрыть интерфейс · Возврат касанием неба',
}
export function panel(id: string, s: Game, tab: Tab, current: Snap, pending?: Snap, testMode = false) {
  const j = s.journal
  const [section, detail] = id.split('/')
  const preferred = (id: string) =>
    rankedBaits(id)
      .slice(0, 2)
      .map((i) => i.name)
      .join(', ')
  const banner = (id: string) => '<div class="cover ' + id + '">' + lakeName(id) + '</div>'
  const st = s.stats,
    best = Object.values(s.records).sort((a, b) => b.g - a.g)[0]
  const card = (c: Catch, collection?: string) =>
    `${art(c.fish, collection)}<h3>${species(c.fish).name}</h3><div class="metrics">${gram(c.g)} · ${c.cm} см</div>`
  const materials = document.querySelector('meta[name="review"]')
    ? '<a class="review" target="_blank" rel="noopener" href="./review/">Скачать проект и скриншоты</a>'
    : ''
  const page = (name: string, html: string, locked = false) =>
    `<div class="heading">${['menu', 'resume', 'catch'].includes(id) ? '' : circle('menu', 'Меню', ArrowLeft)}<h2 id="panel-title">${ic(sectionIcons[section] ?? HelpCircle)}<span>${name}</span></h2>${locked ? '' : circle('close', 'Закрыть', X)}</div><section class="body">${html}</section>`
  const tournamentTable = (rows: ReturnType<typeof standings>, final: boolean) =>
    `<table class="tournament-table"><thead><tr><th scope="col">Место</th><th scope="col">Участник</th><th scope="col">Рыб</th><th scope="col">Вес</th>${final ? '<th scope="col">Приз</th>' : ''}</tr></thead><tbody>${rows.map((entry, index) => `<tr ${entry.id === -1 ? 'class="your-score"' : ''}><td>${entry.rank || index + 1}</td><th scope="row">${entry.id === -1 ? 'Вы' : botNames[entry.id]}${entry.rank ? '' : '<small>Вне зачёта</small>'}</th><td>${entry.count}</td><td>${entry.grams ? gram(entry.grams) : '0 г'}</td>${final ? `<td>${entry.prize ? coins(entry.prize) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table>`
  switch (section) {
    case 'menu':
      return page(
        'Русская <em>рыбалка</em>',
        `<div class="menu-start">${banner(j.place)}${testMode ? '<p class="test-profile">Тестовый профиль · Все доступные водоёмы и снасти открыты</p>' : ''}${balances(s)}${btn('close', s.phase === 'AIM' ? 'На рыбалку' : 'Продолжить', Play, 'gold wide')}${['FIGHT', 'SNAGGED'].includes(s.phase) ? btn('giveup', 'Отпустить рыбу', Fish, 'wide') : ''}</div><div class="menu-options"><div class="grid menu-grid">${btn('shop', 'Магазин', Store)}${btn('inventory', 'Рюкзак', Backpack)}${btn('profile', 'Профиль', UserRound)}${btn('pond', 'Водоёмы', Waves)}${btn('catalog', 'Рыбы', BookOpen)}${btn('museum', 'Музей', Landmark)}${btn('tasks', 'Задания', ListChecks)}${btn('tournament', 'Турнир', Trophy, s.tournament.round ? 'tournament-active' : '')}${btn('wheel', 'Колесо', Compass)}${btn('conditions', 'Время и погода', Sun)}${btn('settings', 'Настройки', Settings)}${btn('help', 'Как играть', HelpCircle)}</div><small>Версия ${version} · Тестовая сборка</small>${materials}</div>`,
      )
    case 'resume':
      return page(
        'На паузе',
        btn('close', 'Продолжить', Play, 'wide gold') + btn('menu', 'Меню', Settings, 'wide'),
        true,
      )
    case 'giveup':
      return page(
        'Отпустить рыбу?',
        `<p>Рыба уйдёт, наживка будет потрачена.</p>${btn('lose', 'Отпустить', undefined, 'wide')}${btn('close', 'Вернуться', undefined, 'gold wide')}`,
      )
    case 'pond':
      return page(
        'Водоёмы',
        balances(s) +
          '<div class="water-gallery">' +
          lakes
            .map((l) => {
              const owned = j.open.includes(l.id),
                here = j.place === l.id
              return (
                '<div class="water-card">' +
                banner(l.id) +
                '<small class="lake-meta">' +
                l.speciesIds.length +
                ' видов · снасть от ' +
                l.recommendedKg +
                ' кг</small>' +
                btn(
                  'travel/' + l.id,
                  here ? 'На рыбалку' : owned ? 'Перейти' : 'Открыть за ' + l.unlockStars + ' ★',
                  MapPin,
                  'wide gold',
                  !here &&
                    (s.shore.net.setAt !== null ||
                      s.phase !== 'AIM' ||
                      (!owned && s.starCents < l.unlockStars * 100)),
                ) +
                btn('catalog/' + l.id, 'Рыбы водоёма', BookOpen, 'wide') +
                '</div>'
              )
            })
            .join('') +
          '</div>' +
          (s.shore.net.setAt !== null
            ? '<small>Перед переездом достаньте сеть.</small>'
            : s.phase !== 'AIM'
              ? '<small>Переезд доступен между забросами.</small>'
              : ''),
      )
    case 'tournament': {
      const round = s.tournament.round
      if (round)
        return page(
          'Турнир',
          `<div class="tournament-summary"><b>${levels[round.level].title} · ${lakeName(round.place)}</b><b>Осталось ${tournamentTime(round.end - s.time)}</b></div>${tournamentTable(standings(s), false)}<div class="tournament-actions">${btn('close', 'Продолжить', Play, 'gold')}${btn('tournament-leave', 'Покинуть турнир', X)}</div>`,
        )
      const place = j.open.includes(detail) ? detail : j.place
      const wait = (s.tournament.nextEntryAt - Date.now()) / 1000
      const lock =
        s.phase !== 'AIM'
          ? 'Старт возможен между забросами.'
          : s.shore.net.setAt !== null
            ? 'Перед стартом поднимите сеть.'
            : s.health[s.gear.reel] === 0
              ? 'Перед стартом почините или замените катушку.'
              : ''
      return page(
        'Турнир',
        `<div class="tournament-summary"><label>Водоём <select id="tournament-water" aria-label="Водоём турнира">${j.open.map((id) => `<option value="${id}" ${place === id ? 'selected' : ''}>${lakeName(id)}</option>`).join('')}</select></label>${balances(s)}</div>
        <p>Вы и девять соперников · 5 минут активной рыбалки</p>${lock ? '<p>' + lock + '</p>' : ''}<p class="tournament-cooldown" ${wait <= 0 ? 'hidden' : ''}>До следующего старта <b>${tournamentTime(wait)}</b></p>
        <div class="tournament-levels">${levels
          .map((tier, i) => {
            const grade = recommendedClass(tier, place)
            return `<article><strong>${tier.title}</strong><small>Снасти от ${[0, '0,5', 2, 5, 10][grade]} кг</small><small>Зачёт от ${tier.fish} рыб · ${gram(tier.grams)}</small><small>Призы ${tier.split.map((pct) => (tier.fee * pct) / 10).join(' / ')} мон.</small>${btn('join-tournament/' + i + '/' + place, '<span>Вступить</span><span class="entry-price">' + coins(tier.fee) + '</span>', undefined, 'gold tournament-join', !canEnter(s, i as Level, place))}</article>`
          })
          .join('')}</div>
        <small>При выходе из игры, перезагрузке или переезде взнос сгорает.</small>
        ${s.tournament.result ? btn('tournament-results', 'Последний результат', Trophy, 'wide') : ''}`,
      )
    }
    case 'tournament-leave':
      return page(
        'Покинуть турнир?',
        '<p>Взнос сгорит. Участие завершится.</p>' +
          btn('forfeit-tournament', 'Покинуть', X, 'wide') +
          btn('tournament', 'Вернуться', undefined, 'wide gold'),
      )
    case 'tournament-results': {
      const r = s.tournament.result
      if (!r) return page('Турнир', btn('tournament', 'К турниру', Trophy, 'wide'))
      const player = r.rows.find(({ id }) => id === -1)
      return page(
        r.status === 'forfeit' ? 'Участие завершено' : 'Итоги турнира',
        `<div class="tournament-summary"><b>${levels[r.level].title} · ${lakeName(r.place)}</b>${player?.prize ? '<b>Ваш приз · ' + coins(player.prize) + '</b>' : ''}</div>
        ${r.status === 'forfeit' ? '<p>Взнос сгорел · ' + coins(r.fee) + '</p>' : tournamentTable(r.rows, true)}
        <div class="tournament-actions">${btn('close', 'На рыбалку', Play, 'gold')}${btn('tournament', 'К турниру', Trophy)}</div>`,
      )
    }
    case 'catalog': {
      return page(
        'Энциклопедия',
        `<div class="partition catalog-shell"><aside class="partition-side"><input id="query" type="search" placeholder="Поиск по названию" aria-label="Поиск рыб"><div class="filters"><select aria-label="Водоём" id="waters"><option value="">Все водоёмы</option>${lakes.map((l) => '<option value="' + l.id + '" ' + (detail === l.id ? 'selected' : '') + '>' + l.name + '</option>').join('')}</select><select id="known" aria-label="Улов"><option value="">Все виды</option><option value="yes">Пойманы</option><option value="no">Не пойманы</option></select><select id="grade" aria-label="Редкость рекорда"><option value="">Все рекорды</option>${rarities.map((r, i) => '<option value="' + i + '">' + r + '</option>').join('')}</select></div><small>Редкость личного рекорда · размеры и наживки в игре</small></aside><section class="partition-list entry-grid" aria-label="Виды рыб">${fish
          .map((f) => {
            const r = s.records[f.id],
              places = lakes.filter((l) => l.speciesIds.includes(f.id)),
              [, info] = guide[f.id]
            return `<details class="entry" data-name="${f.name}" data-water="${places.map((l) => l.id).join(' ')}" data-known="${r ? 'yes' : 'no'}" data-grade="${r?.rarity ?? ''}" ${detail && !places.some((l) => l.id === detail) ? 'hidden' : ''}><summary>${art(f.id)}<span>${f.name}</span></summary><p>${info}</p><b>${gram(f.minWeightKg * 1000)} – ${gram(f.maxWeightKg * 1000)} · ${lengths[f.id].join('–')} см</b><p>${places.map((l) => l.name).join(' · ')}</p><small>Наживки по убыванию привлекательности</small><ol class="bait-ranking">${rankedBaits(
              f.id,
            )
              .map((bait) => '<li>' + bait.name + '</li>')
              .join(
                '',
              )}</ol><small>Активный клёв · ${activeHours(f.id)}</small><small>${r ? 'Поймано ' + r.count + ' · ' + gram(r.g) + ' · ' + rarities[r.rarity] : 'Пока без улова'}</small></details>`
          })
          .join('')}<p id="none" hidden>Нет совпадений</p></section></div>`,
      )
    }
    case 'tasks':
      return page(
        'Задания',
        `<b>Выполнено · ${j.completed}</b><p>За каждые пять рыб нужного вида начисляются монеты или звёзды. Для каждого задания первыми идут самые подходящие открытые водоёмы и доступные в упаковках наживки.</p><div class="task-grid">${j.tasks
          .map((t) => {
            const spots = questSpots(s, t.fish)
            return `<article>${art(t.fish)}<section><b>${species(t.fish).name} · ${t.count}/${eco.quest.target}</b><progress value="${t.count}" max="${eco.quest.target}"></progress><small>Активный клёв · ${activeHours(t.fish)}</small><ul class="task-spots">${spots.map(({ lake, bait }) => '<li>' + lake.name + ' · ' + bait.name + '</li>').join('')}</ul></section></article>`
          })
          .join(
            '',
          )}</div><small>Награды · 45–110 монет или 0,70–1,70 ★</small><small>Шанс 4% · 180–260 монет или 3–4 ★</small>`,
      )
    case 'museum':
      return page(
        'Кабинет трофеев',
        `<div class="trophy-heading"><h3>Жемчужины · ${Object.keys(j.pearls).length} / ${lakes.length}</h3></div>
        <section class="pearl-grid" aria-label="Справочник жемчужин">${lakes
          .map((lake) => {
            const info = pearls[lake.id]
            const result = j.pearls[lake.id]
            return `<article class="pearl-card" ${result ? 'data-collected' : ''}>
            <div class="pearl-image">${art(info.fish, lake.id)}</div>
            <div class="pearl-copy">
              <strong>${species(info.fish).name}</strong>
              <small>${lake.name}</small>
              <p>${info.habitat}</p>
              <small>Наживки · ${preferred(info.fish)}</small>
              <span class="pearl-state">${result ? 'В коллекции · ' + gram(result.g) + ' · ' + new Date(result.date).toLocaleDateString('ru') : 'Ещё не поймана'}</span>
            </div>
          </article>`
          })
          .join('')}</section>`,
      )
    case 'conditions':
      return page(
        'Время и погода',
        `<div class="conditions-grid">
          <fieldset class="settings-group" ${s.tournament.round ? 'disabled' : ''}><legend>${ic(Clock3)}Время суток</legend><div class="choice-grid">${(['auto', ...periods] as const).map((mode) => btn('clock/' + mode, periodNames[mode], undefined, s.conditions.clock === mode ? 'active' : '')).join('')}</div></fieldset>
          <fieldset class="settings-group" ${s.tournament.round ? 'disabled' : ''}><legend>${ic(Sun)}Погода</legend><div class="choice-grid">${(['auto', ...skies] as const).map((mode) => btn('sky/' + mode, skyNames[mode], undefined, s.conditions.sky === mode ? 'active' : '')).join('')}</div></fieldset>
        </div><small>${s.tournament.round ? 'Время и погода заблокированы до конца турнира.' : 'Меняется независимо. Особенности клёва каждого вида есть в энциклопедии.'}</small>`,
      )
    case 'wheel': {
      const remaining = left(s),
        rewards = eco.wheel.rewards
      const prize = (r: (typeof rewards)[number]) =>
        r.type === 'coins'
          ? r.amount + ' монет'
          : r.type === 'starCents'
            ? (r.amount / 100).toFixed(2) + ' ★'
            : r.type === 'repairKit'
              ? 'Ремнабор'
              : r.type === 'baitPack'
                ? 'Набор наживок × ' + Object.values(eco.wheel.baitPack).reduce((a, n) => a + n, 0)
                : 'Скидка 10% на снасти'
      return page(
        'Колесо удачи',
        `<div class="wheel-columns"><div><div class="wheel-stage"><div class="spinner" style="--target:${4 * 360 - wheelAngle(j.prize)}deg;--step:${360 / rewards.length}deg">${rewards.map((r, i) => `<b style="--i:${i}">${i + 1}</b>`).join('')}</div></div><div class="win">${j.prize < 0 ? 'Испытайте удачу' : 'Выпало · ' + prize(rewards[j.prize])}</div>${btn('spin', '<span>' + wheelLabel(s) + '</span>', RotateCw, 'wide gold', !remaining || s.phase !== 'AIM')}${s.phase !== 'AIM' ? '<small>Между забросами</small>' : ''}<small class="wheel-notice">${wheelNotice(s)}</small></div><div><dl>${rewards.map((r, i) => '<dt>' + (i + 1) + ' · ' + prize(r) + '</dt><dd>' + r.p + '%</dd>').join('')}</dl><small>Сектора одинакового размера. Шансы указаны в таблице.</small></div></div>`,
      )
    }
    case 'shop':
    case 'inventory':
      return page(id === 'shop' ? 'Магазин' : 'Рюкзак', goods(s, tab, id === 'shop'))
    case 'catch': {
      const c = s.plan!.catch,
        v = value(c)
      const sales = canSell(c.fish)
        ? '<div class="grid catch-rewards">' +
          btn('coins/' + c.id, coins(v), undefined, 'gold') +
          btn('starCents/' + c.id, stars(v)) +
          '</div>'
        : ''
      return page(
        'Ваш улов',
        `<div class="catch r${c.rarity} ${c.pearl ? 'pearl' : ''}"><div class="rank"><span>${ic(c.pearl ? Trophy : [Circle, Diamond, Star, Crown][c.rarity])}</span><b>${c.pearl ? pearlStatus : rarities[c.rarity]}</b></div>${s.record ? '<small>Личный рекорд!</small>' : ''}${card(c, c.pearl ? j.place : undefined)}${j.reward ? '<b>Задание · ' + j.reward + '</b>' : ''}</div>
        <div class="catch-actions">${sales}${btn('release/' + c.id, 'Отпустить', Fish, 'wide return-fish')}<button data-id="export">Экспорт улова и профиля</button><small>Тестовая экономика · Размеры условные</small></div>`,
        true,
      )
    }
    case 'awards': {
      const awards: [string, number, number, string][] = [
        ['Первый улов', st.caught, 1, 'пойманных рыб'],
        ['Опытная рука', st.caught, 100, 'пойманных рыб'],
        ['Знаток', Object.keys(s.records).length, 10, 'разных видов'],
        ['Коллекционер', Object.keys(j.pearls).length, 3, 'трофеев'],
        ['Путешественник', j.open.length, 5, 'водоёмов'],
        ['Верный заказчик', j.completed, 10, 'заданий'],
        ['Тяжеловес', Math.floor((best?.g ?? 0) / 1000), 5, 'кг в одной рыбе'],
      ]
      return page(
        'Достижения',
        awards
          .map(
            ([name, total, goal, unit]) =>
              `<article class="award ${total >= goal ? 'earned' : ''}">${ic(Trophy)}<section>${name}<small>${Math.min(total, goal)} / ${goal} · ${unit}</small><progress max="${goal}" value="${total}"></progress></section></article>`,
          )
          .join(''),
      )
    }
    case 'profile':
      return page(
        'Профиль',
        `<div class="profile-grid"><div>${balances(s)}${btn('awards', 'Достижения', Trophy, 'wide')}${best ? '<small>Самая крупная рыба · ' + lakeName(best.place ?? 'loc_01') + '</small>' + card(best) : ''}</div><dl>${Object.entries(
          {
            'Поймано рыб': st.caught,
            'Общий вес': gram(st.g),
            Видов: Object.keys(s.records).length + ' / ' + fish.length,
            'Монеты от продажи': st.coins,
            'Звёзды от продажи': (st.starCents / 100).toFixed(2),
            'Выполнено заданий': j.completed,
            Жемчужины: Object.keys(j.pearls).length,
            'Прежние трофеи': Object.keys(j.trophies).length,
            'Открыто водоёмов': j.open.length,
            Забросы: st.casts,
            'Рыб на крючке': st.hooks,
            'Сходы и промахи': st.lost,
            'Поломки и обрывы': st.breaks,
            'Минут на воде': Math.floor(s.time / 60),
          },
        )
          .map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>')
          .join('')}</dl></div>${
          Object.keys(j.trophies).length
            ? `<details class="entry"><summary>Прежние трофеи</summary><ul class="pearl-list">${Object.values(
                j.trophies,
              )
                .map((c) => `<li>${species(c.fish).name} · ${gram(c.g)} · ${lakeName(c.place)}</li>`)
                .join('')}</ul></details>`
            : ''
        }<small>На устройстве · ${date(current.savedAt)}</small><div class="grid">${btn('export', 'Экспорт', Download)}${btn('import', 'Импорт', Upload, '', !!s.tournament.round)}</div>${btn('backup', 'Резервная копия', Clock3, 'wide', !!s.tournament.round)}`,
      )
    case 'confirm':
      return page(
        'Замена профиля',
        `<p>Сейчас</p>${short(current)}<p>После замены</p>${short(pending!)}<p>Сохраним резервную копию текущего профиля.</p>${btn('replace', 'Заменить профиль', TriangleAlert, 'wide gold')}${btn('profile', 'Отмена', undefined, 'wide')}`,
      )
    case 'settings':
      return page(
        'Настройки',
        `<div class="settings-columns"><fieldset class="settings-group"><legend>${ic(SlidersHorizontal)}Игра и экран</legend>${Object.entries(
          toggles,
        )
          .map(
            ([k, v]) =>
              `<label>${v}<input data-opt="${k}" type="checkbox" ${s.settings[k as keyof typeof toggles] ? 'checked' : ''}></label>`,
          )
          .join(
            '',
          )}</fieldset><fieldset class="settings-group"><legend>${ic(AudioLines)}Громкость</legend>${Object.entries(
          volumes,
        )
          .map(
            ([k, v]) =>
              `<label>${v}<input type="range" min="0" max="100" data-opt="${k}" value="${s.settings[k as keyof typeof volumes]}"></label>`,
          )
          .join(
            '',
          )}</fieldset></div>${btn('full', 'Полный экран', Maximize, 'wide')}${btn('install', standalone() ? 'Открыто как приложение' : 'Установить', Download, 'wide', !!standalone())}${updateReady() ? btn('update', 'Обновление готово', RefreshCcw, 'gold wide', s.phase !== 'AIM') : ''}<small>Плеск воды — Michel Baradari, CC BY 3.0 · Кашель — SoundDesignForYou, CC0 · Реплика автора игры · Синтез Web Audio</small>`,
      )
    case 'install':
      return page(
        'На домашний экран',
        '<p>В Safari откройте «Поделиться» → «На экран Домой». В Chrome или Яндекс Браузере выберите установку приложения в меню, если она доступна.</p><p>Можно продолжить в обычном окне. Перед переносом экспортируйте профиль.</p>',
      )
    default:
      return page(
        'Как играть',
        '<ol><li>Выберите воду и нажмите «Заброс» или Enter. Во время ожидания можно выбрать новую точку или повторить заброс.</li><li>Когда поплавок нырнёт, зажмите «Тянуть», пробел или R. Рыба зацепится сразу.</li><li>Тяните в зелёной зоне. При оранжевой или красной подсветке отпустите кнопку и дождитесь снижения натяжения. При 100% рыба срывается и может порвать леску. Катушка редко ломается при серии перегрузок. Короткая пауза безопасна. Если не подматывать 8–14 секунд, рыба может сойти.</li><li>При зацепе ослабьте леску. Дотяните поплавок до самой кромки берега, чтобы забрать улов.</li></ol><p>Забросьте сеть кнопкой рядом с наживкой. Достать её можно той же кнопкой. Каждый утонувший поплавок означает ещё три рыбы. Коснитесь стрекозы, пока она летит над водой, чтобы получить 0,20 ★.</p><p>Кнопка с перечёркнутым глазом скрывает интерфейс. Коснитесь неба, чтобы вернуть его. Клавиша H переключает режим.</p><p>Стрелки — прицел, I — рюкзак, Esc — пауза. В настройках можно увеличить время на реакцию.</p>' +
          btn('close', 'На рыбалку', Check, 'wide gold'),
      )
  }
}
