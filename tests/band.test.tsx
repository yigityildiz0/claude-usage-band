import { expect, mock, test as baseTest, type Engine } from 'claude-code/testing'
import type { On, SessionRateLimit, SessionUsage } from 'claude-code'

import { enabledCopies, selfIdOf, winnerOf } from '../hooks/sahip'
import { sameBasis } from '../hooks/baglam'
import { isShown, parseView, readPlan } from '../hooks/plan'
import { ewmaOf, fitOthers, leftShown, OTHER_LEAD, poolResetWindow, poolSlots, readSnapshot, reset as cetvelReset, usedShown, viewOf, type Other } from '../hooks/cetvel'
import { formatLimitError, langFromLocale, parseLangSetting, trAt } from '../hooks/dil'
import { dayTime, duration, forecast, headline, isEarly, markerOf, shortClock } from '../hooks/tahmin'

// The band's default view is the weekly window only; the older tests are about every window, so they run in
// the 'hepsi' view unless a test names its own `gorunum`. A test may take up to 45 s unless it names its own limit:
// the 5 s default fails on a loaded machine (a render or two behind other work), whatever the code does.
const test = ((name: string, a: unknown, b?: unknown) => {
  const run = baseTest as unknown as (n: string, o: unknown, f: unknown) => void
  return typeof a === 'function'
    ? run(name, { timeoutMs: 45_000, options: { gorunum: 'hepsi' } }, a)
    : run(name, { timeoutMs: 45_000, ...(a as object), options: { gorunum: 'hepsi', ...((a as { options?: object }).options ?? {}) } }, b)
}) as unknown as typeof baseTest

const NOW = Date.parse('2026-10-04T06:00:00Z')
const SEC = 1_000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const SURFACES = ['terminal', 'desktop'] as const
const NB = '\u00a0'
const CONFIG = 'C:/ev/.claude'
const LINK = 'C:/yerel/Cetvel/baglanti.json'
const TOKEN = 'a1'.repeat(32)

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 40,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 40 },
  view: {},
}

const CATEGORIES = [
  { name: 'System prompt', tokens: 4_000, kind: 'used' },
  { name: 'System tools', tokens: 34_000, kind: 'used' },
  { name: 'MCP tools', tokens: 17_000, kind: 'used' },
  { name: 'Skills', tokens: 6_000, kind: 'used' },
  { name: 'Messages', tokens: 97_000, kind: 'used' },
  { name: 'Autocompact buffer', tokens: 33_000, kind: 'buffer' },
  { name: 'Free space', tokens: 808_000, kind: 'free' },
].map(c => ({ color: 'text', isDeferred: false, ...c }))

function usage(rateLimits: SessionRateLimit[]): SessionUsage {
  return {
    startedAt: NOW - HOUR,
    context: {
      window: 1_000_000,
      tokens: 158_000,
      percent: 16,
      breakdown: { categories: CATEGORIES, totalTokens: 159_000, maxTokens: 1_000_000, rawMaxTokens: 1_000_000, percentage: 16 } as never,
    },
    rateLimits,
  }
}

const iso = (ms: number) => new Date(NOW + ms).toISOString()

type World = {
  clock: ReturnType<typeof mock.clock>
  store: Map<string, unknown>
  files: Record<string, string>
  times: Record<string, number>
  toasts: string[]
  /** how many exact (breakdown 'full') counts of the session's usage were asked */
  fullCalls: number
  fetches: { url: string; method: string; body?: string; auth?: string }[]
  asks: number
  logs: string[]
}

type Options = {
  /** 'broken': reads come back empty and writes fail, as the NUL-filled store did */
  store?: 'sound' | 'broken'
  isStoreBroken?: () => boolean
  entries?: Record<string, unknown>
  files?: Record<string, string>
  times?: Record<string, number>
  /** no file system at all: every read and write refused */
  noDisk?: boolean
  plugins?: Record<string, boolean>
  /** Cetvel's answers by path; absent, no service runs */
  cetvel?: (path: string, method: string, body?: string) => { status: number; text?: string; headers?: Record<string, string> }
  /** true: this read of the session's usage fails */
  failUsage?: () => boolean
  /** another chat probing the store at the same moment: the shared key holds its mark, and the first write clashes */
  probeClash?: boolean
  /** optional Claude Code `language` setting */
  language?: string
  /** optional extra env vars (e.g. LANG) */
  env?: Record<string, string>
  /** custom session.usage provider (it may throw: that read fails) */
  usageFn?: (e?: { breakdown?: string }) => SessionUsage
  /** custom session.authorize answer */
  auth?: { kind: 'bearer'; handle: string } | null
  /** session.authorize answer that can change over time */
  authFn?: () => { kind: 'bearer'; handle: string } | null
  /** true: this read of the session's usage never answers */
  usageHang?: () => boolean
  /** true: the engine refuses the /kota command's registration (another copy holds the name) */
  failCommand?: boolean
  /** the session.start chain beneath the plugins answers only once this resolves (a slow provider) */
  startGate?: Promise<void>
  /** custom http.fetch answer for non-Cetvel URLs (e.g. api.anthropic.com) */
  planFetch?: (url: string) => { status: number; text?: string; headers?: Record<string, string> }
}

// what the engine answers beneath the plugin: no first-party login, its own empty band
function world(on: On, rateLimits: SessionRateLimit[], o: Options = {}): World {
  const w: World = { clock: mock.clock(on, { now: NOW }), store: new Map(Object.entries(o.entries ?? {})), files: { ...(o.files ?? {}) }, times: { ...(o.times ?? {}) }, toasts: [], fullCalls: 0, fetches: [], asks: 0, logs: [] }
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel', ...(o.env ?? {}) })
  const isBroken = () => o.store === 'broken' || Boolean(o.isStoreBroken?.())
  let isClashed = false
  on('store.get', (_, e) => ({ value: isBroken() ? undefined : o.probeClash && e.key === '__sonda' ? 'baska-sohbet' : w.store.get(e.key) }))
  on('store.set', (_, e) => {
    if (isBroken()) return { deny: 'depo yazılamadı' }
    if (o.probeClash && !isClashed) {
      isClashed = true
      return { deny: 'EBUSY' }
    }
    w.store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('store.keys', () => (isBroken() ? { deny: 'depo okunamadı' } : { value: [...w.store.keys()] }))
  on('store.delete', (_, e) => {
    if (isBroken()) return { deny: 'depo yazılamadı' }
    w.store.delete(e.key)
    return { value: undefined }
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  // the engine hands the hooks a path in the system's own spelling (C:\...): kept here with /
  const slash = (path: string) => path.replace(/\\/g, '/')
  on('fs.read', (_, e) => (!o.noDisk && slash(e.path) in w.files ? { value: w.files[slash(e.path)]! } : { deny: 'ENOENT' }))
  on('fs.write', (_, e) => {
    if (o.noDisk) return { deny: 'EACCES' }
    w.files[slash(e.path)] = e.text
    return { value: undefined }
  })
  on('fs.list', (_, e) => {
    if (o.noDisk) return { deny: 'ENOENT' }
    const dir = `${slash(e.path).replace(/\/$/, '')}/`
    const names = Object.keys(w.files).filter(p => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
    return { value: names.map(p => ({ name: p.slice(dir.length), kind: 'file' as const, size: w.files[p]!.length, mtimeMs: w.times[p] ?? NOW - HOUR, isLink: false })) }
  })
  on('settings.read', () => ({ value: { enabledPlugins: { 'kota-bandi@yerel-modlar': true, ...(o.plugins ?? {}) }, ...(o.language ? { language: o.language } : {}) } as never }))
  on('http.fetch', (_, e) => {
    const auth = e.init?.headers?.authorization
    w.fetches.push({ url: e.url, method: e.init?.method ?? 'GET', ...(e.init?.body !== undefined ? { body: String(e.init.body) } : {}), ...(auth ? { auth } : {}) })
    const m = /^http:\/\/127\.0\.0\.1:43117(\/[^?]*)/.exec(e.url)
    if (m && o.cetvel) {
      const r = o.cetvel(m[1]!, e.init?.method ?? 'GET', e.init?.body !== undefined ? String(e.init.body) : undefined)
      return { value: { status: r.status, ok: r.status >= 200 && r.status < 300, headers: r.headers ?? {}, text: r.text ?? '' } }
    }
    if (o.planFetch) {
      const r = o.planFetch(e.url)
      return { value: { status: r.status, ok: r.status >= 200 && r.status < 300, headers: r.headers ?? {}, text: r.text ?? '' } }
    }
    return { deny: 'ECONNREFUSED' }
  })
  on('session.usage', (_, e) => {
    if ((e as { breakdown?: string } | undefined)?.breakdown === 'full') w.fullCalls += 1
    if (o.usageHang?.()) return new Promise<never>(() => {})
    return o.failUsage?.() ? { deny: 'okunamadı' } : { value: o.usageFn ? o.usageFn(e as { breakdown?: string } | undefined) : usage(rateLimits) }
  })
  on('session.id', () => ({ value: 'sohbet-1' }))
  on('session.authorize', () => {
    w.asks += 1
    return { value: (o.authFn ? o.authFn() : o.auth ?? null) as never }
  })
  on('session.measure', () => ({ changed: [] }))
  on('command.register', () => (o.failCommand ? { deny: 'kota adı başka bir kopyada' } : { value: { command: 'kota' } }))
  on('session.start', async (_, e) => {
    await o.startGate
    return { cwd: e.cwd }
  })
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', (_, e) => {
    w.logs.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    w.toasts.push(e.text)
    return { value: undefined }
  })
  return w
}

const MEASURE = { context: { window: 1_000_000, tokens: 158_000, percent: 16 }, rateLimits: [], changed: [] }
// the detailed view's last row of a window, its word and its value joined: "Bu hızla" + "yeter · dönem sonu ~%81"
const OWN_5H = /^Bu hızlayeter · dönem sonu ~%\d+ \(tahmini\)$/
const EWMA_5H = /^Bu hızla▲?\d\d:\d\d'[dt][ae] biter$/
const OWN_WEEK = /^Bu hızlayeter · dönem sonu ~%81$/
const EWMA_WEEK = /^Bu hızla▲?.+'[dt][ae] biter$/
const ON_TRACK: SessionRateLimit[] = [
  { kind: 'five_hour', percentUsed: 8, resetsAt: iso(3 * HOUR + 24 * MIN) },
  { kind: 'seven_day', percentUsed: 46, resetsAt: iso(3 * 24 * HOUR + 7 * HOUR) },
]
const RUNS_OUT: SessionRateLimit[] = [
  { kind: 'five_hour', percentUsed: 70, resetsAt: iso(4 * HOUR) },
  { kind: 'seven_day', percentUsed: 46, resetsAt: iso(3 * 24 * HOUR) },
]

test('the band speaks Turkish on every surface', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.measure(MEASURE)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ text: 'Kota bu hızla yeter' })).toBeDefined()
    expect(await ui.find({ text: /^%16$/ })).toBeDefined()
    expect(await ui.find({ text: 'Boş yer809k' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Mesajlar' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Araçlar' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Diğer' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '5 Saat' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
    expect(await ui.find({ text: /^%8$/ })).toBeDefined()
    expect(await ui.find({ text: /^%46$/ })).toBeDefined()
    // the weekly window is past half way: a firm forecast; the 5 hour one is early: "tahmini"
    expect(await ui.find({ text: OWN_WEEK })).toBeDefined()
    expect(await ui.find({ text: OWN_5H })).toBeDefined()
    expect(await ui.find({ text: new RegExp(`^Yenilenme\\d\\d:\\d\\d · 3sa${NB}2\\ddk$`) })).toBeDefined()
    expect(await ui.find({ text: new RegExp(`^Yenilenme.+ · 3g${NB}7sa$`) })).toBeDefined()
    // no repetitive "Etkin doluluk" summary line in the detailed view
    expect(await ui.find({ text: /^Etkin doluluk/ })).toBeUndefined()
    expect(await ui.find({ text: /used|free of|On track|Weekly|resets in|Max|Plus|Pro\b/ })).toBeUndefined()
    expect(await ui.find({ type: 'Button', key: 'hide' })).toBeDefined()
    if (surface === 'desktop') {
      const alts = (await ui.findAll({ type: 'Svg' })).map(svg => String(svg.props.alt))
      expect(alts.some(a => /^5 Saat %8 doldu/.test(a))).toBe(true)
      expect(alts.some(a => /^Bağlam %16 doldu/.test(a))).toBe(true)
    }
    await ui.unmount()
  }
})

test('a pace that runs out says when, in Turkish, short view too', async ($, on) => {
  world(on, RUNS_OUT)
  await $.session.measure(MEASURE)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  // an hour into the window: the headline gives the estimated run-out time as an estimate ("gibi")
  expect(await ui.find({ type: 'Text', text: /^5 saatlik kota \d\d:\d\d gibi biter$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '▲' })).toBeDefined()
  // the hour it runs out, and the reset time with how long until then
  expect(await ui.find({ text: /^Bu hızla▲\d\d:\d\d gibi biter$/ })).toBeDefined()
  expect(await ui.find({ text: /^Yenilenme\d\d:\d\d · 4sa$/ })).toBeDefined()
  expect(await ui.find({ text: /^%70$/ })).toBeDefined()
  await ui.press({ key: 'collapse' })
  expect(await ui.find({ type: 'Text', text: '5 Saat' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
  // the short view says the same shares as the detailed one
  expect(await ui.find({ type: 'Text', text: /^%70$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%16$/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'compact' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Ayrıntıları aç' } })
  await ui.unmount()
})

test('three modes: detailed, compact, strip, and back to the last open one', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
    // strip from detailed: collapses to a single-line status chip and restores detailed on 1 click
    await ui.press({ key: 'hide' })
    expect(await ui.find({ key: 'stripRow' })).toBeDefined()
    expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeUndefined()
    expect(await ui.find({ type: 'Button', key: 'compact' })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /^%46$/ })).toBeDefined()
    expect(w.store.get('view')).toMatchObject({ mode: 'serit', last: 'detayli' })
    await ui.press({ key: 'show' })
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
    // strip from compact: back to compact
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
    await ui.press({ key: 'hide' })
    expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
    await ui.press({ key: 'show' })
    expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeUndefined()
    expect(w.store.get('view')).toMatchObject({ mode: 'kisa', last: 'kisa' })
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
    await ui.unmount()
  }
})

test('the strip chip shows the tightest remaining limit and accessible summary', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'hide' })
  const show = await ui.find({ type: 'Button', key: 'show' })
  expect(show).toBeDefined()
  expect(show!.props.autoFocus).toBe(true)
  expect(String(show!.props.label)).toBe('Kota bandını aç. 5 Saat %8 doldu · Haftalık %46 doldu · Bağlam %16 doldu')
  expect(await ui.find({ type: 'Text', text: /^%46$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%16$/ })).toBeDefined()
  await ui.unmount()
})

test('a mode set in another chat is taken over, a press is never undone', async ($, on) => {
  const w = world(on, ON_TRACK)
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  // another chat folds the band
  w.store.set('view', { mode: 'kisa', last: 'kisa', t: NOW + 1 })
  // (looked at with every tick of the one timer: 5 s)
  await clock.advance(6 * SEC)
  expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
  // a press here is newer than what the store holds: it stays, look after look
  await ui.press({ key: 'collapse' })
  await clock.advance(6 * SEC)
  expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
  // an older record turning up later changes nothing
  w.store.set('view', { mode: 'gizli', last: 'kisa', t: NOW + 1 })
  await clock.advance(6 * SEC)
  expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
  await ui.unmount()
})

test('▼ stays folded when the store is broken (regression)', async ($, on) => {
  const w = world(on, ON_TRACK, { store: 'broken' })
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  // the band says once that the store is broken, in Turkish
  expect(w.toasts.filter(t => /ayar deposu bozuk/.test(t))).toHaveLength(1)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Ayrıntıları aç' } })
    // 0.4 opened it again within half a second; now it holds through every look
    await clock.advance(1_200)
    await clock.advance(10 * SEC)
    expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Ayrıntıları aç' } })
    expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
    await ui.press({ key: 'collapse' })
    await clock.advance(3 * SEC)
    expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Kısa görünüme dön' } })
    await ui.unmount()
  }
  // what the store could not keep went to the band's own file
  expect(JSON.parse(w.files[`${CONFIG}/plugins/data/kota-bandi/depo/view.json`]!)).toMatchObject({ v: { mode: 'detayli' } })
})

test('▼ stays folded with no store and no disk either', async ($, on) => {
  const { clock } = world(on, ON_TRACK, { store: 'broken', noDisk: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'hide' })
  await clock.advance(6 * SEC)
  expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
  await ui.unmount()
})

test("0.3's folded band opens folded", async ($, on) => {
  world(on, ON_TRACK, { entries: { collapsed: true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeUndefined()
  await ui.unmount()
})

test('/kota picks a mode by name', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // legacy 'gizli' alias and new 'şerit' both enter strip mode
  expect(await $.command.run({ command: 'kota', args: 'gizli' } as never)).toMatchObject({ text: 'Kota bandı: şerit görünüm.' })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
  await ui.unmount()
  expect(await $.command.run({ command: 'kota', args: 'şerit' } as never)).toMatchObject({ text: 'Kota bandı: şerit görünüm.' })
  expect(await $.command.run({ command: 'kota', args: 'Detaylı' } as never)).toMatchObject({ text: 'Kota bandı: ayrıntılı görünüm.' })
  expect(await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)).toMatchObject({ text: 'Kota bandı: ayrıntılı görünüm.' })
  expect(await $.command.run({ command: 'kota', args: 'kısa' } as never)).toMatchObject({ text: 'Kota bandı: kısa görünüm.' })
  expect((await $.command.run({ command: 'kota', args: 'yok' } as never))?.text).toMatch(/^Kullanım: \/kota/)
})

test('the original usage-quota turned on: one line saying how to turn it off', async ($, on) => {
  world(on, ON_TRACK, { plugins: { 'usage-quota@claude-code-usage-quota-mod': true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    const line = await ui.find({ text: /^İki kota bandı açık: özgün usage-quota modunu kapatın\./ })
    expect(line?.text).toContain('claude plugin uninstall usage-quota@claude-code-usage-quota-mod')
    expect(line?.text).toContain('/reload-plugins')
    await ui.unmount()
  }
})

test('the original off in the settings but still loaded: the same warning, with a reload', async ($, on) => {
  const store = `${CONFIG}/plugins/store/usage-quota_claude-code-usage-quota-mod-265bf7c6c647.json`
  world(on, ON_TRACK, { plugins: { 'usage-quota@claude-code-usage-quota-mod': false }, files: { [store]: '{}' }, times: { [store]: NOW - 2 * MIN } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /^İki kota bandı açık: özgün usage-quota ayarda kapalı ama açık bir sohbette hâlâ yüklü\. Açık sohbetlerde \/reload-plugins/ })).toBeDefined()
  await ui.unmount()
})

test('the original off and long quiet: no warning, and the band never turns it on', async ($, on) => {
  const store = `${CONFIG}/plugins/store/usage-quota_claude-code-usage-quota-mod-265bf7c6c647.json`
  const w = world(on, ON_TRACK, { plugins: { 'usage-quota@claude-code-usage-quota-mod': false }, files: { [store]: '{"pace":{"finals":{},"windows":{}}}' }, times: { [store]: NOW - 3 * HOUR } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /İki kota bandı/ })).toBeUndefined()
  await ui.unmount()
  // its old store is only read, and no settings file is ever written
  expect(w.files[store]).toBe('{"pace":{"finals":{},"windows":{}}}')
  expect(Object.keys(w.files).some(p => /settings|installed_plugins|marketplaces/.test(p))).toBe(false)
})

const SNAPSHOT = {
  sema: 2,
  yazan: 'cetvel',
  zaman: iso(0),
  sira: 7,
  havuzlar: {
    claude_max: {
      platform: 'claude', etiket: 'Claude Max', durum: 'ok',
      kaynak: { tur: 'mod_koprusu', okuma: iso(-30 * SEC), yas_sn: 30 },
      pencereler: { '5s': { uzunluk_dk: 300, kullanilan: 0.08, kalan: 0.92, sifirlama: iso(3 * HOUR + 24 * MIN) } },
    },
    codex_plus: {
      platform: 'codex', etiket: 'Codex Plus', durum: 'ok', kaynak: { yas_sn: 40 },
      pencereler: { '5s': { uzunluk_dk: 300, kullanilan: 0.1, kalan: 0.9 }, hafta: { uzunluk_dk: 10080, kullanilan: 0.16, kalan: 0.84 } },
    },
    agy_gemini: { platform: 'agy', etiket: 'Antigravity Pro', durum: 'ok', kaynak: { yas_sn: 50 }, pencereler: { '5s': { uzunluk_dk: 300, kullanilan: 0.77, kalan: 0.23 } } },
    agy_claude_gpt: { platform: 'agy', etiket: 'Antigravity Ultra', durum: 'ok', kaynak: { yas_sn: 50 }, pencereler: { '5s': { uzunluk_dk: 300, kullanilan: 0.53, kalan: 0.47 } } },
    agy_argon: { platform: 'agy', etiket: 'Argon Max', durum: 'ok', kaynak: { yas_sn: 50 }, pencereler: { hafta: { uzunluk_dk: 10080, kullanilan: 0.03, kalan: 0.97 } } },
    deepseek: { platform: 'deepseek', durum: 'baglanmadi' },
  },
}

function service(lease: number) {
  const seen: { path: string; method: string; body?: string }[] = []
  const answer = (path: string, method: string, body?: string) => {
    seen.push({ path, method, ...(body !== undefined ? { body } : {}) })
    if (path === '/v1/anlik') return { status: 200, text: JSON.stringify(SNAPSHOT), headers: { etag: '"7"' } }
    if (path === '/v1/claude/kira') return { status: lease, text: '{}' }
    if (path === '/v1/claude') return { status: 200, text: '{}' }
    return { status: 404 }
  }
  return { seen, answer }
}

test('with Cetvel: the other platforms as separate rows, no plan names, the token only to loopback', async ($, on) => {
  const cetvel = service(200)
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN, pipe: 'x', surum: '0.1.0', adresler: ['http://kotu.example'] }) }, cetvel: cetvel.answer })
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(6 * SEC)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ type: 'Text', text: 'Diğer platformlar' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '· dolu' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Codex' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%10' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%16' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Antigravity · Gemini' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%77' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Antigravity · Claude/GPT' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%53' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Antigravity · Argon' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%3' })).toBeDefined()
    // what is left (90, 84, 23, 47, 97) is never the figure shown
    expect(await ui.find({ type: 'Text', text: /^%(90|84|23|47|97)$/ })).toBeUndefined()
    expect(await ui.find({ text: /Claude Max|Codex Plus|Gemini Pro|DeepSeek|Plus|Max|Ultra|\bPro\b/ })).toBeUndefined()
    await ui.unmount()
  }
  // the figures this chat read went to the service, as the reply reported them
  const sent = cetvel.seen.filter(s => s.path === '/v1/claude').map(s => JSON.parse(s.body!) as Record<string, unknown>)
  expect(sent.length).toBeGreaterThan(0)
  expect(sent[0]).toMatchObject({ kaynak: 'yanit_ratelimits', five_hour: { utilization: 8 }, seven_day: { utilization: 46 } })
  expect(String(sent[0]!.istemci)).toMatch(/^kota-bandi-[0-9a-z]+$/)
  // the token went only to 127.0.0.1, and nowhere on screen or in a toast
  for (const f of w.fetches.filter(f => f.auth)) expect(f.url.startsWith('http://127.0.0.1:43117/')).toBe(true)
  expect(w.fetches.some(f => f.url.includes('kotu.example'))).toBe(false)
  expect(w.toasts.some(t => t.includes(TOKEN))).toBe(false)
})

test('with Cetvel: a chat without the lease does not ask the usage service', async ($, on) => {
  const cetvel = service(409)
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: cetvel.answer })
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(6 * SEC)
  const before = w.asks
  // the 2-minute ask comes due: the lease is another chat's
  await clock.advance(2 * MIN + 5 * SEC)
  expect(cetvel.seen.some(s => s.path === '/v1/claude/kira')).toBe(true)
  expect(w.asks).toBe(before)
})

test('with Cetvel: the chat holding the lease asks', async ($, on) => {
  const cetvel = service(200)
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: cetvel.answer })
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(6 * SEC)
  const before = w.asks
  await clock.advance(2 * MIN + 5 * SEC)
  expect(w.asks).toBeGreaterThan(before)
})

test('without Cetvel the band works alone, quietly', async ($, on) => {
  const w = world(on, ON_TRACK)
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(40 * SEC)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeDefined()
  expect(await ui.find({ text: /Diğer platformlar|Cetvel/ })).toBeUndefined()
  await ui.unmount()
  expect(w.fetches.some(f => f.url.startsWith('http://127.0.0.1'))).toBe(false)
  expect(w.toasts.some(t => /Cetvel/.test(t))).toBe(false)
})

test('a broken Cetvel link file is left alone', async ($, on) => {
  const w = world(on, ON_TRACK, { files: { [LINK]: '\u0000'.repeat(64) }, cetvel: service(200).answer })
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(20 * SEC)
  expect(w.fetches.some(f => f.url.startsWith('http://127.0.0.1'))).toBe(false)
})

test('Cetvel going quiet greys the line, then it goes', async ($, on) => {
  let isUp = true
  const cetvel = service(200)
  const { clock } = world(on, ON_TRACK, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: (path, method, body) => (isUp ? cetvel.answer(path, method, body) : { status: 503 }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(6 * SEC)
  isUp = false
  await clock.advance(30 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: '(Kadran yanıt vermiyor)' })).toBeDefined()
  await ui.unmount()
  await clock.advance(11 * MIN)
  const later = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await later.find({ text: /Diğer platformlar/ })).toBeUndefined()
  await later.unmount()
})

test('every width draws, in every mode, numbers whole', async ($, on) => {
  world(on, RUNS_OUT)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of SURFACES) {
    for (const bodyColumns of [20, 34, 46, 48, 60, 72, 77, 78, 84, 100, 160]) {
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
      expect(await ui.find({ type: 'Text', text: /^%70( doldu)?$/ })).toBeDefined()
        await ui.press({ key: 'collapse' })
      expect(await ui.find({ type: 'Text', text: /^%70( doldu)?$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^%16( doldu)?$/ })).toBeDefined()
      await ui.press({ key: 'hide' })
      expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
      await ui.press({ key: 'show' })
      await ui.press({ key: 'collapse' })
      await ui.unmount()
    }
  }
})

test('a short room shows the short band, the setting kept', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, maxRows: 5 } })
  expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
  expect(await ui.find({ key: 'detailed' })).toBeUndefined()
  expect(w.store.get('view')).toBeUndefined()
  await ui.unmount()
})

test('both windows full: the headline waits for the later reset', async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 100, resetsAt: iso(2 * HOUR) },
    { kind: 'seven_day', percentUsed: 100, resetsAt: iso(2 * 24 * HOUR) },
  ])
  await $.session.measure(MEASURE)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  // 06:00Z is 09:00 in Istanbul: the weekly opens two days on, not in two hours
  expect(await ui.find({ text: /^Haftalık kota doldu · \S+ \d\d:\d\d'[dt][ae] yenilenir$/ })).toBeDefined()
  expect(await ui.find({ text: /^%100$/ })).toBeDefined()
  // the notes keep "gün saat" together with a no-break space (NB) so a wrap never splits them:
  // the 5h one opens today (time alone), the weekly one two days on (weekday + time)
  expect(await ui.find({ text: /^\d\d:\d\d · 2sa$/ })).toBeDefined()
  expect(await ui.find({ text: /^\S+\u00a0\d\d:\d\d · 2g$/ })).toBeDefined()
  await ui.unmount()
})

test('99.6% is not shown as full', async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 99.6, resetsAt: iso(10 * MIN) },
    { kind: 'seven_day', percentUsed: 46, resetsAt: iso(3 * 24 * HOUR) },
  ])
  await $.session.measure(MEASURE)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%99$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%100$/ })).toBeUndefined()
  await ui.press({ key: 'collapse' })
  expect(await ui.find({ type: 'Text', text: /^%99$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^tükendi$/ })).toBeUndefined()
  await ui.unmount()
})

test('an early run-out toasts once, on enough data', async ($, on) => {
  const w = world(on, [
    { kind: 'five_hour', percentUsed: 10, resetsAt: iso(4 * HOUR) },
    // four days into the week and at 80%: runs out well before the reset
    { kind: 'seven_day', percentUsed: 80, resetsAt: iso(3 * 24 * HOUR) },
  ])
  const clock = w.clock
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(10 * SEC)
  // a run-out has to hold for a minute and a half before it warns: a reading or two never does
  expect(w.toasts.some(t => t.startsWith('Erken bitiş uyarısı'))).toBe(false)
  await clock.advance(100 * SEC)
  const early = w.toasts.filter(t => t.startsWith('Erken bitiş uyarısı: bu hızla haftalık limit '))
  expect(early).toHaveLength(1)
  expect(w.toasts.some(t => t.startsWith('Erken bitiş uyarısı: bu hızla 5 saatlik'))).toBe(false)
})

test("Cetvel's reading with one window never blanks the other", async ($, on) => {
  const cetvel = service(200)
  const w = world(on, [], {
    entries: { limits: { at: NOW - 10 * MIN, limits: ON_TRACK } },
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: cetvel.answer,
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  // the 5 hour figure is Cetvel's (newer); the weekly one still the stored one, not 0
  expect(await ui.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%46$/ })).toBeDefined()
  await ui.unmount()
})

const turnEnd = (turnId: string, agentId?: string) =>
  ({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer', ...(agentId ? { agentId } : {}) }) as never

// --- where Claude compacts by itself: the band only says it ---

const SHARED_DIR = `${CONFIG}/plugins/data/claude-auto-compact`
const summary = () => ({ messages: [{ role: 'user', text: 'özet', toolUses: [] }] }) as never

// the context at a % (undefined: no reply since a compaction), the breakdown with `extra` over it
function usageAt(percent: number | undefined, extra: Record<string, unknown> = {}): SessionUsage {
  const u = usage(ON_TRACK)
  return {
    ...u,
    context: {
      ...u.context,
      tokens: percent === undefined ? undefined : percent * 10_000,
      percent,
      breakdown: { ...(u.context.breakdown as object), ...extra } as never,
    },
  }
}

test('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE lowers the threshold the band says', async ($, on) => {
  // 50% of (367k + 33k − 20k) = 190k; the context at 300k is past it
  world(on, ON_TRACK, {
    env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '50' },
    usageFn: () => usageAt(30, { autoCompactThreshold: 367_000, isAutoCompactEnabled: true }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: '190k aşıldı · sıradaki yanıtta' })).toBeDefined()
  await ui.unmount()
})

for (const bad of ['0', '150', 'abc', '']) {
  test(`an unusable CLAUDE_AUTOCOMPACT_PCT_OVERRIDE ("${bad}") leaves the engine threshold as it is`, async ($, on) => {
    world(on, ON_TRACK, {
      env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: bad },
      usageFn: () => usageAt(30, { autoCompactThreshold: 367_000, isAutoCompactEnabled: true }),
    })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    const label = await ui.find({ type: 'Text', text: '367k · 67k yer var' })
    expect(label).toBeDefined()
    // the context (300k) is well under 367k: muted, not the warning colour
    expect(label!.props.color).toBe('inactive')
    await ui.unmount()
  })
}

test("the old per-chat records of the shared folder are neither read nor written", async ($, on) => {
  // what 0.10 and the office kept for this chat: a switched-off setting, newer than anything, and the office's beat
  const old = { [`${SHARED_DIR}/sohbet-1.json`]: JSON.stringify({ isOn: false, at: 20, t: NOW + HOUR }), [`${SHARED_DIR}/piksel-ofis.sohbet-1.alive`]: String(NOW) }
  const w = world(on, ON_TRACK, { files: { ...old } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(20 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Button', key: 'compact' })).toBeDefined()
  await ui.unmount()
  // past the daily sweep too (30 to 60 s after the opening): it leaves its own mark, and what is not old
  await w.clock.advance(70 * SEC)
  for (const [path, text] of Object.entries(old)) expect(w.files[path]).toBe(text)
  // the forecast and that mark are all the band leaves in the folder
  expect(Object.keys(w.files).filter(p => p.includes('/claude-auto-compact/') && !(p in old)).map(p => p.split('/').pop()).sort()).toEqual(['.temizlik.json', 'kota-tahmin.json'])
  expect(w.store.has('autoCompact:sohbet-1')).toBe(false)
})

test("with a compaction window smaller than the model's, every % is a share of that one, as Claude's own bar reads", async ($, on) => {
  const w = world(on, ON_TRACK, {
    usageFn: e => {
      if (e?.breakdown === 'full') throw new Error('sayılamadı')
      // 160k used: 16% of the 1M window, 40% of the 400k one Claude compacts in
      return usageAt(undefined, { totalTokens: 160_000, rawMaxTokens: 400_000, maxTokens: 400_000, percentage: 40 })
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(5 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%40$/ })).toBeDefined()
  expect(await ui.find({ text: /^%16$/ })).toBeUndefined()
  await ui.unmount()
})

test("a smaller compaction window: named with the model's own beside it, Claude's threshold on the same scale", async ($, on) => {
  // the real case: 433k set in a 1M model, Claude compacting at 400k; the last reply's total is 317k
  world(on, ON_TRACK, {
    usageFn: () => {
      const u = usageAt(undefined, { totalTokens: 317_000, rawMaxTokens: 433_000, maxTokens: 433_000, percentage: 73, autoCompactThreshold: 400_000, isAutoCompactEnabled: true })
      return { ...u, context: { ...u.context, tokens: 317_000, percent: 32 } }
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%73$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '433k · model 1M' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '400k · 83k yer var' })).toBeDefined()
  await ui.press({ key: 'collapse' })
  expect(await ui.find({ type: 'Text', text: /^83k$/ })).toBeDefined()
  await ui.unmount()
})

test("the model's own window as the compaction window: no second figure", async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /model 1M/ })).toBeUndefined()
  await ui.unmount()
})

test('chats probing the store together never take it for broken', async ($, on) => {
  const w = world(on, ON_TRACK, { probeClash: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(w.toasts.some(t => /ayar deposu bozuk/.test(t))).toBe(false)
  // the probe's own mark is cleared after it
  expect([...w.store.keys()].some(k => k.startsWith('__sonda'))).toBe(false)
})

test("a weekly reset on today's weekday reads as next week", async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 2, resetsAt: iso(4 * HOUR + 50 * MIN) },
    { kind: 'seven_day', percentUsed: 1, resetsAt: iso(7 * 24 * HOUR - 5 * MIN) },
  ])
  await $.session.measure(MEASURE)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: 'Kota bu hızla yeter' })).toBeDefined()
  // same weekday 7 days ahead shows date + time, never bare time as if today
  // (the note holds date and time together with no-break spaces)
  expect(await ui.find({ text: /^Yenilenme11\u00a0Eki\u00a0\d\d:\d\d/ })).toBeDefined()
  await ui.unmount()
})

test('with Cetvel: one slow answer does not grey the line', async ($, on) => {
  let isSlow = false
  const cetvel = service(200)
  const w = world(on, ON_TRACK, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: (path, method, body) => {
      if (isSlow) {
        isSlow = false
        return { status: 503 }
      }
      return cetvel.answer(path, method, body)
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  isSlow = true
  for (let i = 0; i < 30 && isSlow; i++) await w.clock.advance(SEC)
  expect(isSlow).toBe(false)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Codex' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '(Kadran yanıt vermiyor)' })).toBeUndefined()
  await ui.unmount()
})

test('with Cetvel: a chat opening asks the lease before the usage service', async ($, on) => {
  const cetvel = service(409)
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: cetvel.answer })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await w.clock.advance(6 * SEC)
  // another chat holds the lease: this one, just opened, did not ask
  expect(cetvel.seen.some(s => s.path === '/v1/claude/kira')).toBe(true)
  expect(w.asks).toBe(0)
})

test('a program that is not Cetvel on the port gets the token no more', async ($, on) => {
  const w = world(on, ON_TRACK, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: () => ({ status: 200, text: '<html>başka bir sunucu</html>' }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const sent = w.fetches.filter(f => f.auth).length
  expect(sent).toBeGreaterThan(0)
  await w.clock.advance(3 * MIN)
  expect(w.fetches.filter(f => f.auth).length).toBe(sent)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /Diğer platformlar/ })).toBeUndefined()
  await ui.unmount()
})

test('other platforms: 99.6% is not full, and no plan name slips through', async ($, on) => {
  const snapshot = {
    ...SNAPSHOT,
    havuzlar: {
      codex_plus: { platform: 'codex', durum: 'ok', kaynak: { yas_sn: 40 }, pencereler: { '5s': { kullanilan: 0.996, kalan: 0.004 } } },
      chatgpt_pro: { platform: 'chatgpt_pro', durum: 'ok', kaynak: { yas_sn: 40 }, pencereler: { hafta: { kullanilan: 0.3, kalan: 0.7 } } },
      pro: { platform: 'pro', durum: 'ok', kaynak: { yas_sn: 40 }, pencereler: { hafta: { kullanilan: 0.5, kalan: 0.5 } } },
    },
  }
  const w = world(on, ON_TRACK, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: path => (path === '/v1/anlik' ? { status: 200, text: JSON.stringify(snapshot) } : { status: 200, text: '{}' }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  // 99.6% used reads 99 (shown as the band writes Claude's: never full until it is)
  expect(await ui.find({ type: 'Text', text: '%99' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'tükendi' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: '%30' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Chatgpt' })).toBeDefined()
  expect(await ui.find({ text: /_|\bpro\b|Pro\b|Plus/ })).toBeUndefined()
  await ui.unmount()
})

test('/kota takes no inherited word for a mode', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const word of ['constructor', '__proto__']) {
    expect((await $.command.run({ command: 'kota', args: word } as never))?.text).toMatch(/^Kullanım: \/kota/)
  }
})

test('the Compact button says so in Turkish when /compact is refused', async ($, on) => {
  const w = world(on, ON_TRACK)
  on('command.run', () => { throw new Error('engine: busy') })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'compact' })
  await w.clock.advance(SEC)
  await ui.unmount()
  expect(w.toasts.filter(t => /^Sıkıştırma başlatılamadı/.test(t))).toHaveLength(1)
  expect(w.toasts.some(t => /busy/.test(t))).toBe(false)
})

/** The gauges' bars in cells: an Svg's own width, or a terminal run's length. */
async function barsOf(ui: { findAll: (q: unknown) => Promise<{ text: string; props: Record<string, unknown>; children?: unknown[] }[]> }, surface: string): Promise<number[]> {
  if (surface !== 'terminal') return (await ui.findAll({ type: 'Svg' })).map(x => /width="(\d+)" height="10"/.exec(String(x.props.source))).filter(m => m !== null).map(m => Number(m![1]) / 8)
  return (await ui.findAll({ type: 'Box' })).filter(b => typeof b.props.width === 'number' && /^[━─┄┃]+$/.test(b.text)).map(b => b.text.length)
}

for (const [gorunum, count] of [['hafta', 2], ['hepsi', 3]] as const) {
  test(`short view, ${count} gauges: every bar of one length at every width, on one row where it fits, else stacked; the controls always there`, { options: { gorunum } }, async ($, on) => {
    world(on, [], {
      usageFn: () => ({
        ...usageAt(20, { autoCompactThreshold: 967_000, isAutoCompactEnabled: true }),
        rateLimits: [{ kind: 'five_hour', percentUsed: 70, resetsAt: iso(4 * HOUR + 59 * MIN) }, { kind: 'seven_day', percentUsed: 46, resetsAt: iso(6 * 24 * HOUR + 23 * HOUR) }],
      }),
    })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.command.run({ command: 'kota', args: 'kısa' } as never)
    for (const surface of [...SURFACES, 'mobile'] as const) {
      for (const bodyColumns of [20, 34, 44, 60, 70, 84, 100, 130, 150, 175]) {
        const at = `${surface} ${bodyColumns}`
        const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
        const bars = await barsOf(ui as never, surface)
        expect(bars.length, at).toBe(count)
        expect(new Set(bars).size, at).toBe(1)
        expect(bars[0]!, at).toBeGreaterThanOrEqual(4)
        for (const key of ['compact', 'collapse', 'hide', 'box']) expect(await ui.find({ type: 'Button', key }), at).toBeDefined()
        // (between the two the longest of the numbers decides)
        if (bodyColumns >= (count === 2 ? 100 : 150)) expect(await ui.find({ key: 'shortRow' }), at).toBeDefined()
        if (bodyColumns <= (count === 2 ? 60 : 84)) expect(await ui.find({ key: 'shortStack' }), at).toBeDefined()
        await ui.unmount()
      }
    }
  })
}

test('detailed layout splits from 84 inner columns and compacts below it', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const termNarrow = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 83 } })
  expect(await termNarrow.find({ key: 'detailStack' })).toBeDefined()
  await termNarrow.unmount()

  const termSplit = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 84 } })
  expect(await termSplit.find({ key: 'detailSplit' })).toBeDefined()
  await termSplit.unmount()

  const deskCompact = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 83 } })
  expect(await deskCompact.find({ key: 'detailStack' })).toBeDefined()
  await deskCompact.unmount()

  const deskSplit = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 84 } })
  expect(await deskSplit.find({ key: 'detailSplit' })).toBeDefined()
  await deskSplit.unmount()
})

test('mobile surface draws Svg bars and single-line strip cleanly across widths', async ($, on) => {
  world(on, RUNS_OUT)
  await $.session.start({ cwd: '/', surface: 'mobile', isInteractive: true })

  for (const bodyColumns of [20, 34, 60, 100]) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'mobile', component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
    expect((await ui.findAll({ type: 'Svg' })).length).toBeGreaterThan(0)
    expect(await ui.find({ type: 'Text', text: /^%70( doldu)?$/ })).toBeDefined()
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ type: 'Text', text: /^%16( doldu)?$/ })).toBeDefined()
    await ui.press({ key: 'hide' })
    expect(await ui.find({ key: 'stripRow' })).toBeDefined()
    expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
    expect(await ui.drawn()).toBeDefined()
    await ui.press({ key: 'show' })
    await ui.press({ key: 'collapse' })
    await ui.unmount()
  }
})

test('near-full terminal bar with pace tick stays within its cell budget', async ($, on) => {
  // 99% used: the used bar is all but full, and the tick past it has no cell left
  world(on, [{ kind: 'five_hour', percentUsed: 99, resetsAt: iso(3 * HOUR) }])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  // bodyColumns = 100 -> split on terminal: column = 48 -> the bar is the column
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: '━'.repeat(48) })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '┃' })).toBeUndefined()
  await ui.unmount()
})

const TALK = [{ role: 'user', text: 'iş', toolUses: [] }]
const CLAUDE_AT_92 = { rawMaxTokens: 433_000, autoCompactThreshold: 400_000, isAutoCompactEnabled: true }

test("Claude's own compaction: shown while it runs, noted after it, and the band adds none of its own", async ($, on) => {
  let compactions = 0
  let percent = 40
  const w = world(on, ON_TRACK, { usageFn: () => usageAt(percent, CLAUDE_AT_92) })
  let during: boolean | undefined
  const ui: { find: (q: unknown) => Promise<unknown> }[] = []
  on('session.compact', async () => {
    compactions += 1
    during = (await ui[0]!.find({ type: 'Button', key: 'compact' }) as { props: { label: string } }).props.label === 'Sıkıştırılıyor…'
    percent = 6
    return { ...(summary() as object), tokensBefore: 400_000, tokensAfter: 62_000 } as never
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const band = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  ui.push(band as never)
  await $.session.compact({ trigger: 'auto', messages: TALK } as never)
  expect(during).toBe(true)
  expect(await band.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Sohbeti şimdi sıkıştır' } })
  expect(await band.find({ type: 'Text', text: /^\d\d:\d\d · Claude · 400k → 62k$/ })).toBeDefined()
  await w.clock.advance(60 * SEC)
  expect(compactions).toBe(1)
  await band.unmount()
})

test("a subagent's compaction is only counted; a precomputed summary is not one", async ($, on) => {
  world(on, ON_TRACK, { usageFn: () => usageAt(20, CLAUDE_AT_92) })
  on('session.compact', () => summary())
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.compact({ trigger: 'auto', agentId: 'a1', messages: TALK } as never)
  await $.session.compact({ trigger: 'precompute', messages: TALK } as never)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Sohbeti şimdi sıkıştır' } })
  expect(await ui.find({ type: 'Text', text: '1 sıkıştırma' })).toBeDefined()
  await ui.unmount()
})

// --- Cetvel's EWMA forecast preferred over the band's own pace ---

function withForecast(tahmin: Record<string, unknown>) {
  const snap = JSON.parse(JSON.stringify(SNAPSHOT)) as typeof SNAPSHOT
  ;(snap.havuzlar.claude_max as Record<string, unknown>).tahmin = tahmin
  return snap
}
function serviceWith(snap: unknown, isUp: () => boolean = () => true) {
  return (path: string) => {
    if (!isUp()) return { status: 503 }
    if (path === '/v1/anlik') return { status: 200, text: JSON.stringify(snap) }
    if (path === '/v1/claude/kira') return { status: 409, text: '{}' }
    if (path === '/v1/claude') return { status: 200, text: '{}' }
    return { status: 404 }
  }
}
// the reset is 3h 24m off at the first look, a minute less later on
const EWMA_BINDING = /^5 saatlik kota \d\d:\d\d'[dt][ae] biter$/

test("with Cetvel's EWMA forecast the band takes its pace, and its own again when Cetvel stops", async ($, on) => {
  let isUp = true
  // 30% of the window an hour: from 8%, full in 3h 4m, 20 minutes before the reset
  const snap = withForecast({ '5s': { durum: 'deneysel', etiket: 'deneysel', saatlik_hiz: 0.3, sifirlanmadan_biter: true } })
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(snap, () => isUp) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  // a third of the window seen: Cetvel's 'deneysel' forecast is firm enough (no "tahmini")
  expect(await ui.find({ text: EWMA_5H })).toBeDefined()
  expect(await ui.find({ text: EWMA_BINDING })).toBeDefined()
  // the weekly one has no Cetvel forecast: the band's own, as before
  expect(await ui.find({ text: OWN_WEEK })).toBeDefined()
  await ui.unmount()
  // 8% is nothing used yet: a fast pace colours nothing and warns of nothing
  expect(w.toasts.filter(t => t.startsWith('Erken bitiş uyarısı'))).toHaveLength(0)

  // the service stops answering: the band's own pace again, never a stale one
  isUp = false
  await w.clock.advance(40 * SEC)
  const later = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await later.find({ text: OWN_5H })).toBeDefined()
  expect(await later.find({ text: EWMA_5H })).toBeUndefined()
  await later.unmount()
})

test("Cetvel's end time alone gives the pace too", async ($, on) => {
  // no hourly pace, only when it runs out: from 8% at the snapshot, 3h 4m later
  const snap = withForecast({ '5s': { durum: 'hazir', bitis_tahmini: iso(3 * HOUR + 4 * MIN) } })
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(snap) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: EWMA_BINDING })).toBeDefined()
  await ui.unmount()
})

for (const [name, tahmin] of [
  ['too few samples', { '5s': { durum: 'tahmin_yok', neden: "3'ten az ayrık örnek" } }],
  // a pace past the whole window an hour is a glitch, not a forecast
  ['a glitch', { '5s': { durum: 'deneysel', saatlik_hiz: 4 } }],
  // a weekly forecast while Cetvel holds no weekly window: nothing to match it to
  ['another window', { hafta: { durum: 'hazir', saatlik_hiz: 0.5 } }],
] as const) {
  test(`no usable Cetvel forecast (${name}): the band keeps its own`, async ($, on) => {
    const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(withForecast(tahmin)) })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await w.clock.advance(6 * SEC)
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ text: OWN_5H })).toBeDefined()
    expect(await ui.find({ text: OWN_WEEK })).toBeDefined()
    await ui.unmount()
    expect(w.toasts.some(t => t.startsWith('Erken bitiş uyarısı'))).toBe(false)
  })
}

// --- the weekly window: an unchecked Cetvel forecast never stands for it ---

// Cetvel holding the weekly window too: 46% used, the reset 3d 7h off (half the week gone)
function withWeekly(tahmin: Record<string, unknown>) {
  const snap = withForecast(tahmin)
  const pool = snap.havuzlar.claude_max as { pencereler: Record<string, unknown> }
  pool.pencereler.hafta = { uzunluk_dk: 10080, kullanilan: 0.46, kalan: 0.54, sifirlama: iso(3 * 24 * HOUR + 7 * HOUR) }
  return snap
}
const WEEK_EARLY = 'Erken bitiş uyarısı: bu hızla haftalık limit '

for (const [name, tahmin] of [
  // a 30 minute busy spell in Cetvel's short EWMA: 1.74% an hour, %183 by the reset.
  // Cetvel keeps a 'deneysel' weekly forecast out of its own warnings: so does the band
  ['deneysel', { hafta: { durum: 'deneysel', etiket: 'deneysel', saatlik_hiz: 0.0174, sifirlanmadan_biter: true } }],
  // a weekly pace past 100% in 5 hours: a glitch, whoever says it
  ['too fast for a week', { hafta: { durum: 'hazir', saatlik_hiz: 0.3, sifirlanmadan_biter: true } }],
] as const) {
  test(`a weekly Cetvel forecast that is not to be trusted (${name}): the band's own damped pace, no early warning`, async ($, on) => {
    const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(withWeekly(tahmin)) })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await w.clock.advance(6 * SEC)
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ text: OWN_WEEK })).toBeDefined()
    expect(await ui.find({ text: EWMA_WEEK })).toBeUndefined()
    await ui.unmount()
    expect(w.toasts.some(t => t.startsWith(WEEK_EARLY))).toBe(false)
  })
}

test("a checked ('hazir') weekly Cetvel forecast is taken, and warns", async ($, on) => {
  const snap = withWeekly({ hafta: { durum: 'hazir', etiket: 'hazir', saatlik_hiz: 0.0174, sifirlanmadan_biter: true } })
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(snap) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(100 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: EWMA_WEEK })).toBeDefined()
  expect(await ui.find({ text: OWN_WEEK })).toBeUndefined()
  await ui.unmount()
  expect(w.toasts.filter(t => t.startsWith(WEEK_EARLY))).toHaveLength(1)
})

// --- "Diğer (dolu):" one line per pool, the share used, cut to fit ---

const pool = (platform: string, window: string, used: number, extra: Record<string, unknown> = {}) => ({
  platform, durum: 'ok', kaynak: { yas_sn: 40 }, pencereler: { [window]: { kullanilan: used, kalan: 1 - used } }, ...extra,
})
const AGY_SNAPSHOT = {
  sema: 2, yazan: 'cetvel', zaman: iso(0), sira: 1,
  havuzlar: {
    // the Claude/GPT pool is the most used: it must not stand in "Gemini"'s place
    agy_gemini: pool('agy', '5s', 0.77, { etiket: 'Antigravity Pro' }),
    agy_claude_gpt: pool('agy', '5s', 0.9, { etiket: 'Antigravity Ultra' }),
    agy_argon: pool('agy', 'hafta', 0.03, { etiket: 'Argon Max' }),
    codex_plus: pool('codex', 'hafta', 0.16, { etiket: 'Codex Plus' }),
    evren: pool('evren', '5s', 0.5),
  },
}

test('the three Antigravity pools stay three lines, the Claude/GPT figure never under "Gemini"', () => {
  cetvelReset()
  const { others } = readSnapshot(AGY_SNAPSHOT, NOW)!
  expect(others.map(o => [o.id, o.name, o.left])).toEqual([
    ['codex_plus', 'Codex', 84],
    ['agy_gemini', 'Antigravity · Gemini', 23],
    ['agy_claude_gpt', 'Antigravity · Claude/GPT', 10],
    ['agy_argon', 'Antigravity · Argon', 97],
    ['evren', 'EVREN', 50],
  ])
  // what is used is the colour's measure and the figure shown; what is left stays in the data
  expect(others.find(o => o.id === 'agy_gemini')).toMatchObject({ percent: 77, left: 23, level: 1 })
  expect(others.find(o => o.id === 'agy_claude_gpt')).toMatchObject({ percent: 90, left: 10, level: 2 })
  expect(others.filter(o => o.name === 'Antigravity · Gemini').length).toBe(1)
})

test('pool names: by id, never a plan; an unknown pool by a readable name', () => {
  cetvelReset()
  const snap = {
    sema: 2, yazan: 'cetvel', zaman: iso(0), sira: 1,
    havuzlar: {
      codex_pro: pool('codex', 'hafta', 0.1),
      agy_yeni_havuz: pool('agy', 'hafta', 0.2),
      chatgpt_plus: pool('chatgpt_plus', 'hafta', 0.3),
      constructor: pool('constructor', 'hafta', 0.4),
      plus: pool('plus', 'hafta', 0.5),
    },
  }
  const { others } = readSnapshot(snap, NOW)!
  expect(others.map(o => o.name).sort()).toEqual(['Agy Yeni Havuz', 'Chatgpt', 'Codex', 'Constructor'].sort())
  expect(others.some(o => /Plus|Pro|Max|Ultra|_/.test(o.name))).toBe(false)
})

test('a pool kept from before "left" existed still reads what is left', () => {
  const old = { id: 'x', name: 'Codex', percent: 72, window: 'hafta', isStale: false, level: 0 } as unknown as Other
  expect(leftShown(old)).toBe(28)
})

test('with Cetvel: Diğer platformlar lists every Antigravity pool in a table, on every surface', async ($, on) => {
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(AGY_SNAPSHOT) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 130 } })
    expect(await ui.find({ type: 'Text', text: 'Diğer platformlar' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '5 saat dolu' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Haftalık dolu' })).toBeDefined()
    for (const name of ['Codex', 'Antigravity · Gemini', 'Antigravity · Claude/GPT', 'Antigravity · Argon', 'EVREN']) {
      expect(await ui.find({ type: 'Text', text: name })).toBeDefined()
    }
    for (const used of [16, 77, 90, 3, 50]) expect(await ui.find({ type: 'Text', text: `%${used}` })).toBeDefined()
    expect(await ui.find({ text: /Plus|Pro\b|Max|Ultra/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('with Cetvel: a narrow band switches the table to 2-row cards without dropping pools', async ($, on) => {
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(AGY_SNAPSHOT) })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 60 } })
  // table headers disappear in card mode; all 5 pools remain visible in 2-row cards
  expect(await ui.find({ type: 'Text', text: 'Platform' })).toBeUndefined()
  for (const name of ['Codex', 'Antigravity · Gemini', 'Antigravity · Claude/GPT', 'Antigravity · Argon', 'EVREN']) {
    expect(await ui.find({ type: 'Text', text: name })).toBeDefined()
  }
  expect(await ui.find({ text: /Plus|Pro\b|Max|Ultra/ })).toBeUndefined()
  await ui.unmount()
})

test('fitOthers: whole when it fits, else the narrowest first and "+N", never past the width', () => {
  const mk = (id: string, name: string, left: number, window: string): Other => ({ id, name, percent: 100 - left, left, window, windows: [], isStale: false, level: 0 })
  const list = [mk('c', 'Codex', 84, 'hafta'), mk('g', 'Gemini', 23, '5 sa'), mk('p', 'Claude/GPT (agy)', 47, '5 sa'), mk('a', 'Argon', 97, 'hafta')]
  const all = fitOthers(list, 120, 1)
  expect(all.hidden).toBe(0)
  expect(all.shown.length).toBe(4)
  const mid = fitOthers(list, 60, 1)
  expect(mid.hidden).toBe(2)
  expect(mid.shown.map(o => o.id)).toEqual(['c', 'a'])
  // the narrowest are kept, in their own order, whatever the order they came in
  const tight = fitOthers(list, 50, 1)
  expect(tight.shown.every(o => o.id !== 'p')).toBe(true)
  // at the smallest width of all only "+N" is left, and it still fits
  expect(fitOthers(list, 20, 1)).toMatchObject({ shown: [], hidden: 4 })
  expect(OTHER_LEAD.length + 1 + '+4'.length).toBeLessThanOrEqual(20)
  // the row's own width model never passes the room it was given, from 20 to 120 columns
  const widthOf = (r: ReturnType<typeof fitOthers>, glyph: number) => {
    let chars = OTHER_LEAD.length
    let items = 1
    r.shown.forEach((o, i) => {
      chars += `${o.name} %${usedShown(o)} ${o.window}`.length + (i < r.shown.length - 1 || r.hidden > 0 ? 2 : 0)
      items += 1
    })
    if (r.hidden > 0) {
      chars += `+${r.hidden}`.length
      items += 1
    }
    return Math.ceil(chars * glyph) + items - 1
  }
  for (let cols = 20; cols <= 120; cols++) for (const glyph of [1, 0.8]) expect(widthOf(fitOthers(list, cols, glyph), glyph)).toBeLessThanOrEqual(cols)
})

test('fitOthers: the stale note goes before a platform does', () => {
  const mk = (id: string, name: string, left: number): Other => ({ id, name, percent: 100 - left, left, window: 'hafta', windows: [], isStale: true, level: 0 })
  const list = [mk('c', 'Codex', 84), mk('g', 'Gemini', 23)]
  expect(fitOthers(list, 90, 1, true)).toMatchObject({ hidden: 0, hasNote: true })
  const r = fitOthers(list, 40, 1, true)
  expect(r.hasNote).toBe(false)
  expect(r.shown.length).toBeGreaterThan(0)
})

// --- New detailed view scenarios (ornek-anlik shape, no badge background, responsive table/cards) ---

test('live Cetvel snapshot: 3 agy pools, Argon dash in 5h, EVREN labels, exhausted cells, no disconnected pool', async ($, on) => {
  const liveSnap = {
    sema: 2,
    yazan: 'cetvel',
    zaman: iso(0),
    sira: 454,
    havuzlar: {
      agy_argon: {
        platform: 'agy', etiket: 'Antigravity Argon', durum: 'ok', kaynak: { yas_sn: 1619 },
        pencereler: { hafta: { kullanilan: 0.0271, kalan: 0.9729, sifirlama: iso(5 * 24 * HOUR) } },
      },
      agy_claude_gpt: {
        platform: 'agy', etiket: 'Antigravity Claude-GPT', durum: 'ok', kaynak: { yas_sn: 1619 },
        pencereler: {
          '5s': { kullanilan: 0.9847, kalan: 0.0153 },
          hafta: { kullanilan: 1.0, kalan: 0.0, sifirlama: iso(5 * 24 * HOUR + HOUR) },
        },
      },
      agy_gemini: {
        platform: 'agy', etiket: 'Antigravity Gemini', durum: 'ok', kaynak: { yas_sn: 1619 },
        pencereler: {
          '5s': { kullanilan: 0.3149, kalan: 0.6851, sifirlama: iso(2 * HOUR) },
          hafta: { kullanilan: 0.8588, kalan: 0.1412, sifirlama: iso(4 * 24 * HOUR) },
        },
      },
      codex_plus: {
        platform: 'codex', etiket: 'Codex', durum: 'ok', kaynak: { yas_sn: 92 },
        pencereler: {
          '5s': { kullanilan: 1.0, kalan: 0.0, sifirlama: iso(2 * HOUR + 9 * MIN) },
          hafta: { kullanilan: 0.32, kalan: 0.68, sifirlama: iso(6 * 24 * HOUR) },
        },
      },
      evren: {
        platform: 'evren', etiket: 'EVREN', durum: 'ok', kaynak: { yas_sn: 0 },
        pencereler: {
          '5dk': { kullanilan: 0.0, kalan: 1.0 },
          gun: { kullanilan: 0.0, kalan: 1.0 },
        },
      },
      deepseek: { platform: 'deepseek', etiket: 'DeepSeek', durum: 'baglanmadi', kullanilabilir: false },
    },
  }
  const w = world(on, [
    { kind: 'five_hour', percentUsed: 86, resetsAt: iso(50 * MIN) },
    { kind: 'seven_day', percentUsed: 79, resetsAt: iso(5 * 24 * HOUR) },
  ], {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(liveSnap),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 100 } })
    // Claude rows show the used %
    expect(await ui.find({ type: 'Text', text: /^%86$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^%79$/ })).toBeDefined()
    // Table headers and all 5 connected pools
    expect(await ui.find({ type: 'Text', text: 'Platform' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '5 saat dolu' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Haftalık dolu' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Sıfırlama' })).toBeDefined()
    for (const name of ['Codex', 'Antigravity · Gemini', 'Antigravity · Claude/GPT', 'Antigravity · Argon', 'EVREN']) {
      expect(await ui.find({ type: 'Text', text: name })).toBeDefined()
    }
    // Disconnected DeepSeek is hidden
    expect(await ui.find({ text: /DeepSeek/ })).toBeUndefined()
    // Used percentages (never the remaining values 69, 14, 2, 68)
    for (const pct of ['%31', '%86', '%98', '%32', '%3']) {
      expect(await ui.find({ type: 'Text', text: pct })).toBeDefined()
    }
    expect(await ui.find({ type: 'Text', text: /^%(69|14|2|68)$/ })).toBeUndefined()
    // Argon has "—" in the 5h column
    expect(await ui.find({ type: 'Text', text: '—' })).toBeDefined()
    // EVREN custom window labels in cells
    expect(await ui.find({ type: 'Text', text: '5 dk' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'günlük' })).toBeDefined()
    // Exhausted cells read red "tükendi"
    const exhausted = await ui.findAll({ type: 'Text', text: /^tükendi$/ })
    expect(exhausted.length).toBe(2)
    expect(exhausted.every(el => el.props.color === 'error')).toBe(true)
    await ui.unmount()
  }
})

test('no highlighter badge or outer frame backgroundColor in any mode', async ($, on) => {
  const highUsage: SessionRateLimit[] = [
    { kind: 'five_hour', percentUsed: 92, resetsAt: iso(40 * MIN) },
    { kind: 'seven_day', percentUsed: 80, resetsAt: iso(4 * 24 * HOUR) },
  ]
  const w = world(on, highUsage, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(AGY_SNAPSHOT),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  for (const surface of [...SURFACES, 'mobile'] as const) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    const texts = await ui.findAll({ type: 'Text' })
    expect(texts.every(t => t.props.backgroundColor === undefined)).toBe(true)
    const boxes = await ui.findAll({ type: 'Box' })
    // single frame: neither the root container nor any badge carries backgroundColor or visible border
    const painted = (list: typeof boxes) => list.some(b => b.props.backgroundColor !== undefined)
    expect(painted(boxes)).toBe(false)
    expect(boxes.some(b => b.props.borderColor !== undefined && b.props.borderColor !== '#00000000')).toBe(false)
    expect(boxes[0]!.props.borderStyle).toBeUndefined()
    expect(boxes[0]!.props.paddingX).toBeUndefined()

    // short mode keeps the exact same single frame
    await ui.press({ key: 'collapse' })
    const shortTexts = await ui.findAll({ type: 'Text' })
    expect(shortTexts.every(t => t.props.backgroundColor === undefined)).toBe(true)
    const shortBoxes = await ui.findAll({ type: 'Box' })
    expect(painted(shortBoxes)).toBe(false)
    expect(shortBoxes.some(b => b.props.borderColor !== undefined && b.props.borderColor !== '#00000000')).toBe(false)
    expect(shortBoxes[0]!.props.borderStyle).toBeUndefined()

    // hidden mode keeps the exact same single frame
    await ui.press({ key: 'hide' })
    const hiddenBoxes = await ui.findAll({ type: 'Box' })
    expect(painted(hiddenBoxes)).toBe(false)
    expect(hiddenBoxes.some(b => b.props.borderColor !== undefined && b.props.borderColor !== '#00000000')).toBe(false)
    expect(hiddenBoxes[0]!.props.borderStyle).toBeUndefined()

    await ui.press({ key: 'show' })
    await ui.press({ key: 'collapse' })
    await ui.unmount()
  }
})

test('responsive thresholds: 4-col table, 3-col table, 2-row cards, and ultra-narrow without overflow', async ($, on) => {
  const w = world(on, RUNS_OUT, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(AGY_SNAPSHOT),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  for (const surface of SURFACES) {
    // 100 cols -> 2-col Claude+Context + 4-col table
    const wide = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 100 } })
    expect(await wide.find({ key: 'detailSplit' })).toBeDefined()
    expect(await wide.find({ type: 'Text', text: 'Sıfırlama' })).toBeDefined()
    const rightAligned = (await wide.findAll({ type: 'Box' })).filter(b => b.props.justifyContent === 'flex-end')
    expect(rightAligned.length).toBeGreaterThan(0)
    expect(rightAligned.every(b => b.props.flexDirection === 'row')).toBe(true)
    await wide.unmount()

    // 82 cols (single frame: innerWidth 82 on both surfaces) -> 1-col stack + 4-col table
    const midWide = await $.ui.mount({
      plugin: 'kota-bandi',
      surface,
      component: 'AbovePrompt',
      props: { ...PROPS, bodyColumns: 82 },
    })
    expect(await midWide.find({ key: 'detailStack' })).toBeDefined()
    expect(await midWide.find({ type: 'Text', text: 'Sıfırlama' })).toBeDefined()
    await midWide.unmount()

    // 74 cols -> 1-col + 3-col table (no Sıfırlama column)
    const mid = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 74 } })
    expect(await mid.find({ key: 'detailStack' })).toBeDefined()
    expect(await mid.find({ type: 'Text', text: '5 saat dolu' })).toBeDefined()
    expect(await mid.find({ type: 'Text', text: 'Sıfırlama' })).toBeUndefined()
    await mid.unmount()

    // 52 cols -> 2-row mini-bar cards
    const card = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 52 } })
    expect(await card.find({ type: 'Text', text: 'Platform' })).toBeUndefined()
    expect(await card.find({ type: 'Text', text: 'Antigravity · Gemini' })).toBeDefined()
    expect(await card.find({ type: 'Text', text: '%77' })).toBeDefined()
    await card.unmount()

    // 20 cols -> ultra-narrow text cards, no crash/overflow, values preserved
    const tiny = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 20, maxRows: 60 } })
    expect(await tiny.find({ type: 'Text', text: '%70' })).toBeDefined()
    expect(await tiny.find({ type: 'Text', text: 'Antigravity · Gemini' })).toBeDefined()
    expect(await tiny.find({ type: 'Text', text: '%77' })).toBeDefined()
    await tiny.unmount()
  }
})

// --- Bug-hunt regressions ---

test('the headline reports the binding high-usage window instead of falsely praising the weekly window', () => {
  // 5-hour window at 85% (ok: resets soon before hitting 100%), weekly comfortably at 20%
  const fiveAmber = forecast({ kind: 'five_hour', percentUsed: 85, resetsAt: iso(15 * MIN) }, NOW)!
  const sevenLow = forecast({ kind: 'seven_day', percentUsed: 20, resetsAt: iso(5 * 24 * HOUR) }, NOW)!
  expect(fiveAmber.status).toBe('ok')
  expect(fiveAmber.level).toBe(1)
  const h1 = headline([fiveAmber, sevenLow], NOW)!
  expect(h1.level).toBe(1)
  // it lasts, with little left: amber, and no alert
  expect(h1).toEqual({ text: 'Az kaldı ama bu hızla yeter', level: 1, isAlert: false })

  // 5-hour window at 92% (ok, red level 2) -> red warning
  const fiveRed = forecast({ kind: 'five_hour', percentUsed: 92, resetsAt: iso(5 * MIN) }, NOW)!
  expect(fiveRed.status).toBe('ok')
  expect(fiveRed.level).toBe(2)
  expect(headline([fiveRed, sevenLow], NOW)!.level).toBe(2)
  expect(headline([fiveRed, sevenLow], NOW)).toEqual({ text: '5 saatlik kota dolmak üzere', level: 2, isAlert: true })
})

test('expired Cetvel window resets stale exhausted status to %100 left and drops past reset times', async ($, on) => {
  cetvelReset()
  const expiredSnap = {
    sema: 2, yazan: 'cetvel', zaman: iso(0), sira: 1,
    havuzlar: {
      codex_plus: {
        platform: 'codex', etiket: 'Codex', durum: 'ok', kaynak: { yas_sn: 10 },
        pencereler: { '5s': { kullanilan: 1.0, kalan: 0.0, sifirlama: iso(5 * MIN) } },
      },
    },
  }
  const w = world(on, ON_TRACK, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    // after initial fetch, answer 304 so cached view passes its 5m reset
    cetvel: (() => {
      let sent = false
      return (path: string) => {
        if (path.startsWith('/v1/anlik')) {
          if (!sent) {
            sent = true
            return { status: 200, text: JSON.stringify(expiredSnap), headers: { etag: '"1"' } }
          }
          return { status: 304, text: '' }
        }
        return { status: 200, text: '{}' }
      }
    })(),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const metin = async () => {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    const s = (await ui.findAll({ type: 'Text' })).map(x => x.text).join(' ')
    await ui.unmount()
    return s
  }
  expect(await metin()).toContain('tükendi')

  // 5 dakikalık sıfırlama geçince, yalnız 304 gelse bile hücre "tükendi" kalmaz
  await w.clock.advance(6 * MIN)
  const sonra = await metin()
  expect(sonra).toContain('Codex')
  expect(sonra).not.toContain('tükendi')
})

test('NaN, Infinity, past timestamps, missing Cetvel fields, and zero context window do not crash or render NaN', async ($, on) => {
  expect(duration(NaN)).toBe('—')
  expect(duration(Infinity)).toBe('—')
  expect(shortClock(NaN, NOW)).toBe('—')
  expect(dayTime(Infinity, NOW)).toBe('—')
  expect(shortClock(NOW - 30 * 24 * HOUR, NOW)).not.toContain('NaN')
  expect(dayTime(NOW - 30 * 24 * HOUR, NOW)).not.toContain('haftaya')

  const badForecast = forecast({ kind: 'five_hour', percentUsed: NaN, resetsAt: iso(2 * HOUR) }, NOW)!
  expect(Number.isFinite(badForecast.percent)).toBe(true)
  expect(markerOf({ ...badForecast, projected: NaN })).toBeUndefined()
  expect(markerOf({ ...badForecast, projected: Infinity })).toBeUndefined()

  const partialOther = { id: 'custom_pool', name: 'Özel', percent: NaN, window: '5 sa', isStale: false, level: 0 } as unknown as Other
  expect(leftShown(partialOther)).toBe(0)
  expect(() => poolSlots(partialOther)).not.toThrow()
  expect(() => poolResetWindow(partialOther, NOW)).not.toThrow()
  expect(fitOthers([partialOther], 0, 1)).toEqual({ shown: [], hidden: 1, hasNote: false })

  const w = world(on, [{ kind: 'five_hour', percentUsed: NaN as never, resetsAt: iso(2 * HOUR) }])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join(' ')
  expect(texts).not.toMatch(/NaN|Infinity/)
  await ui.unmount()
  expect(w.logs.every(l => !l.includes('NaN'))).toBe(true)
})

test('narrow 20-column width renders short mode and concise strip chip', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 20, maxRows: 60 } })
    await ui.press({ key: 'hide' })
    const show = await ui.find({ type: 'Button', key: 'show' })
    expect(show).toBeDefined()
    // drawn chip text strictly fits inside the 20-column band (<= 16 cols with terminal HOST_HIDE = 4)
    if (surface === 'terminal') expect(show!.text.length).toBeLessThanOrEqual(16)
    await ui.press({ key: 'show' })
    await ui.unmount()
  }
})

test('restore skips malformed depo filenames and still recovers valid keys', async ($, on) => {
  let broken = true
  const depo = `${CONFIG}/plugins/data/kota-bandi/depo`
  const w = world(on, ON_TRACK, {
    isStoreBroken: () => broken,
    files: {
      [`${depo}/autoCompact%ZZ.json`]: JSON.stringify({ v: { isOn: true, at: 50 } }),
      [`${depo}/nul-bozuk.json`]: '\u0000\u0000\u0000',
      [`${depo}/view.json`]: JSON.stringify({ v: { mode: 'kisa', last: 'kisa', t: NOW + 100 } }),
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  broken = false
  // 5-minute store retry probe runs restore()
  await w.clock.advance(5 * 60_000 + SEC)
  expect(w.store.get('view')).toEqual({ mode: 'kisa', last: 'kisa', t: NOW + 100 })
})


// --- v0.6 redesign & bug-fix tests: strip mode, i18n, 200k/1M, offline, bounds, maxRows ---

test('legacy stored "gizli" view migrates seamlessly to single-line "serit" strip', async ($, on) => {
  world(on, ON_TRACK, { entries: { view: { mode: 'gizli', last: 'kisa', t: NOW } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ key: 'stripRow' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'show' })).toBeDefined()
  // clicking strip restores the remembered "last" open view ('kisa')
  await ui.press({ key: 'show' })
  expect(await ui.find({ type: 'Text', text: /^Hafta$/ })).toBeDefined()
  await ui.unmount()
})

test('the box: one small chip at the right edge, one press back to the last open view, by command in both languages', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run({ command: 'kota', args: 'kısa' } as never))?.text).toBe('Kota bandı: kısa görünüm.')
  for (const surface of [...SURFACES, 'mobile'] as const) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    await ui.press({ key: 'box' })
    expect(w.store.get('view')).toMatchObject({ mode: 'kutu', last: 'kisa' })
    expect(await ui.find({ key: 'boxRow' })).toMatchObject({ props: { justifyContent: 'flex-end' } })
    // the window that binds first and the context, nothing else to press
    const buttons = await ui.findAll({ type: 'Button' })
    expect(buttons.map(b => b.props.key)).toEqual(['show'])
    expect(String(buttons[0]!.props.label)).toBe('Kota bandını aç. 5 Saat %8 doldu · Haftalık %46 doldu · Bağlam %16 doldu')
    expect((await ui.findAll({ type: 'Text', text: /^%\d+$/ })).map(x => x.text)).toEqual(['%46', '%16'])
    await ui.press({ key: 'show' })
    expect(await ui.find({ key: 'short' })).toBeDefined()
    expect(w.store.get('view')).toMatchObject({ mode: 'kisa', last: 'kisa' })
    await ui.unmount()
  }
  expect((await $.command.run({ command: 'kota', args: 'kutu' } as never))?.text).toBe('Kota bandı: kutu görünüm.')
  await $.command.run({ command: 'kota', args: 'dil en' } as never)
  expect((await $.command.run({ command: 'kota', args: 'box' } as never))?.text).toBe('Usage band: box view.')
})

for (const [mode, key] of [['kutu', 'boxRow'], ['serit', 'stripRow']] as const) {
  test(`a restart comes back in the stored view (${mode}), and one press opens the last open one`, async ($, on) => {
    const w = world(on, ON_TRACK, { entries: { view: { mode, last: 'kisa', t: NOW - HOUR } } })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ key })).toBeDefined()
    await w.clock.advance(30 * SEC)
    expect(await ui.find({ key })).toBeDefined()
    expect(w.store.get('view')).toEqual({ mode, last: 'kisa', t: NOW - HOUR })
    await ui.press({ key: 'show' })
    expect(await ui.find({ key: 'short' })).toBeDefined()
    await ui.unmount()
  })
}

test('the box and the strip still warn: a sign, the colour, and the words of it for a screen reader', { options: { gorunum: 'hafta' } }, async ($, on) => {
  world(on, [{ kind: 'seven_day', percentUsed: 78, resetsAt: iso(3 * 24 * HOUR) }])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const mode of ['kutu', 'şerit']) {
    await $.command.run({ command: 'kota', args: mode } as never)
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
      expect(await ui.find({ type: 'Text', text: '▲' }), `${mode} ${surface}`).toMatchObject({ props: { color: 'warning' } })
      expect(await ui.find({ type: 'Text', text: /^%78$/ }), `${mode} ${surface}`).toMatchObject({ props: { color: 'warning' } })
      expect(String((await ui.find({ type: 'Button', key: 'show' }))!.props.label)).toMatch(/\d\d:\d\d'[dt][ae] biter/)
      await ui.unmount()
    }
  }
})

test('every icon button has a name in both languages, nothing pops up under the pointer, and a gauge opens the details', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const names: Record<string, string[]> = {
    tr: ['Sohbeti şimdi sıkıştır', 'Ayrıntıları aç', 'Şerit yap: tek ince satır', 'Kutu yap: köşede küçük bir özet'],
    en: ['Compact this chat now', 'Show the details', 'Strip: one thin line', 'Box: a small summary in the corner'],
  }
  for (const lang of ['tr', 'en']) {
    await $.command.run({ command: 'kota', args: `dil ${lang}` } as never)
    await $.command.run({ command: 'kota', args: 'kisa' } as never)
    for (const surface of [...SURFACES, 'mobile'] as const) {
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 150 } })
      const labels: unknown[] = []
      for (const key of ['compact', 'collapse', 'hide', 'box']) labels.push((await ui.find({ type: 'Button', key }))!.props.label)
      expect(labels).toEqual(names[lang]!)
      // no view draws anything that only the pointer brings up
      for (const mode of ['detayli', 'serit', 'kutu', 'kisa']) {
        await $.command.run({ command: 'kota', args: mode } as never)
        expect((await ui.findAll({ type: 'Box' })).filter(b => (b.props.position === 'absolute' && b.props.height !== 0.125) || b.props.display === 'none'), `${mode} ${surface}`).toEqual([])
      }
      if (surface !== 'mobile') {
        await ui.press({ key: 'open-context' })
        expect(await ui.find({ key: 'detailed' })).toBeDefined()
        await ui.press({ key: 'collapse' })
      }
      await ui.unmount()
    }
  }
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'open-seven_day' })
  expect(w.store.get('view')).toMatchObject({ mode: 'detayli' })
  // there each icon stands with its word
  for (const word of ['Compact', 'Short', 'Strip', 'Box']) expect(await ui.find({ type: 'Text', text: word })).toBeDefined()
  await ui.unmount()
})

test("Turkish: a clock's suffix follows how it is read", () => {
  const said = ['10:15', '16:00', '09:30', '20:40', '20:00', '00:00', '13:50', '23:01', '11:26'].map(trAt)
  expect(said).toEqual(["10:15'te", "16:00'da", "09:30'da", "20:40'ta", "20:00'de", "00:00'da", "13:50'de", "23:01'de", "11:26'da"])
})

test('/kota supports off/on and English view aliases, the band gone while off', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect((await $.command.run({ command: 'kota', args: 'kapat' } as never))?.text).toContain('/kota')
  expect(w.store.get('bandOn')).toBe(false)
  const hidden = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await hidden.find({ type: 'Button', key: 'compact' })).toBeUndefined()
  expect(await hidden.find({ key: 'stripRow' })).toBeUndefined()
  await hidden.unmount()

  expect((await $.command.run({ command: 'kota', args: 'strip' } as never))?.text).toBe('Kota bandı: şerit görünüm.')
  expect(w.store.get('bandOn')).toBe(true)
  const strip = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await strip.find({ key: 'stripRow' })).toBeDefined()
  await strip.unmount()

  expect((await $.command.run({ command: 'kota', args: 'compact' } as never))?.text).toBe('Kota bandı: kısa görünüm.')
  expect((await $.command.run({ command: 'kota', args: 'detailed' } as never))?.text).toBe('Kota bandı: ayrıntılı görünüm.')
})

test('userConfig dil="en" renders the entire band in English across all three views and Cetvel', { options: { dil: 'en' } }, async ($, on) => {
  const w = world(on, RUNS_OUT, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(AGY_SNAPSHOT),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 110 } })
    expect(await ui.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Compact this chat now' } })
    expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Back to the short view' } })
    expect(await ui.find({ type: 'Button', key: 'hide' })).toMatchObject({ props: { label: 'Strip: one thin line' } })
    expect(await ui.find({ type: 'Button', key: 'box' })).toMatchObject({ props: { label: 'Box: a small summary in the corner' } })
    expect(await ui.find({ type: 'Text', text: /^70%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^16%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Messages' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Other platforms' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '5h used' })).toBeDefined()
    // zero Turkish UI leaks in English mode
    expect(await ui.find({ text: /Bağlam|Haftalık|Sıkıştır|Kalan|yeter|biter|dolu|doldu|Şerit|Kutu|Kısa|Ayrıntı|Diğer platformlar/ })).toBeUndefined()

    // compact mode in English
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ type: 'Button', key: 'collapse' })).toMatchObject({ props: { label: 'Show the details' } })
    expect(await ui.find({ type: 'Text', text: /^70%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^16%$/ })).toBeDefined()
    expect(await ui.find({ text: /Bağlam|Hafta|kaldı|yenilenir|biter|dolu|doldu/ })).toBeUndefined()

    // strip mode in English
    await ui.press({ key: 'hide' })
    const show = await ui.find({ type: 'Button', key: 'show' })
    expect(show).toBeDefined()
    expect(String(show!.props.label)).toContain('Open the usage band.')
    expect(await ui.find({ type: 'Text', text: /^70%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^16%$/ })).toBeDefined()
    await ui.press({ key: 'show' })
    await ui.press({ key: 'collapse' })
    await ui.unmount()
  }
})

test('userConfig dil="otomatik" follows Claude language setting and LANG environment variable', { options: { dil: 'otomatik' } }, async ($, on) => {
  world(on, ON_TRACK, { language: 'English' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Compact this chat now' } })
  expect(await ui.find({ type: 'Text', text: /^8%$/ })).toBeDefined()
  await ui.unmount()

  // Live switch via /kota dil tr updates the band immediately
  expect((await $.command.run({ command: 'kota', args: 'dil tr' } as never))?.text).toBe('Kota bandı dili: Türkçe.')
  const trUi = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await trUi.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Sohbeti şimdi sıkıştır' } })
  expect(await trUi.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  await trUi.unmount()

  // Pure helpers for locale/setting parsing
  expect(parseLangSetting('auto')).toBe('otomatik')
  expect(parseLangSetting('EN')).toBe('en')
  expect(parseLangSetting('Türkçe')).toBe('tr')
  expect(langFromLocale('tr_TR.UTF-8')).toBe('tr')
  expect(langFromLocale('en_US.UTF-8')).toBe('en')
  expect(langFromLocale('de-DE')).toBe('en')
})

test('userConfig dil="otomatik" falls back to LANG env var when Claude language setting is unset', { options: { dil: 'otomatik' } }, async ($, on) => {
  world(on, ON_TRACK, { env: { LANG: 'tr_TR.UTF-8' } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Sohbeti şimdi sıkıştır' } })
  expect(await ui.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  await ui.unmount()
})

test('tight maxRows with 5 Cetvel pools keeps detailed view open by folding other platforms to 1 line', async ($, on) => {
  const w = world(on, RUNS_OUT, {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(AGY_SNAPSHOT),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)

  // maxRows = 13 fits the two columns (9 rows and the header) + 1-line otherSummary, NOT the 8-row full table
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 110, maxRows: 13 } })
  expect(await ui.find({ key: 'detailSplit' })).toBeDefined()
  expect(await ui.find({ key: 'otherSummary' })).toBeDefined()
  expect(await ui.find({ key: 'shortOneRow' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'Diğer (dolu):' })).toBeDefined()
  await ui.unmount()
})

test('context window 200k vs 1M is clearly shown and free space matches real window even without breakdown', async ($, on) => {
  let ctxWindow = 200_000
  let ctxTokens = 100_000
  let ctxPct = 50
  let withBreakdown = false
  world(on, ON_TRACK, {
    usageFn: () => ({
      startedAt: NOW - HOUR,
      context: {
        window: ctxWindow,
        tokens: ctxTokens,
        percent: ctxPct,
        ...(withBreakdown
          ? { breakdown: { categories: CATEGORIES, totalTokens: 159_000, maxTokens: 1_000_000, rawMaxTokens: 1_000_000, percentage: 16 } as never }
          : {}),
      },
      rateLimits: ON_TRACK,
    }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui200 = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui200.find({ type: 'Text', text: '200k' })).toBeDefined()
  expect(await ui200.find({ type: 'Text', text: /^%50$/ })).toBeDefined()
  expect(await ui200.find({ text: 'Boş yer100k' })).toBeDefined()
  await ui200.press({ key: 'collapse' })
  expect(await ui200.find({ type: 'Text', text: '100k boş' })).toBeDefined()
  expect(await ui200.find({ type: 'Text', text: /^%50$/ })).toBeDefined()
  await ui200.press({ key: 'collapse' })
  await ui200.unmount()

  // Switch to 1M window
  ctxWindow = 1_000_000
  ctxTokens = 630_000
  ctxPct = 63
  withBreakdown = true
  await $.session.measure({ context: { window: 1_000_000, tokens: 630_000, percent: 63 }, rateLimits: ON_TRACK, changed: [] })
  const ui1m = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui1m.find({ type: 'Text', text: '1M' })).toBeDefined()
  expect(await ui1m.find({ type: 'Text', text: /^%63$/ })).toBeDefined()
  expect(await ui1m.find({ text: 'Boş yer337k' })).toBeDefined()
  await ui1m.unmount()

  // Zero window never prints "0" as a window size tag
  ctxWindow = 0
  ctxTokens = 0
  ctxPct = 0
  withBreakdown = false
  await $.session.measure({ context: { window: 0, tokens: 0, percent: 0 }, rateLimits: ON_TRACK, changed: [] })
  const uiZero = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await uiZero.press({ key: 'collapse' })
  expect(await uiZero.find({ type: 'Text', text: /^0$/ })).toBeUndefined()
  await uiZero.unmount()
})

test('offline / 429 unreadable quota is surfaced across detailed, compact, and strip views in both languages', async ($, on) => {
  const w = world(on, [], {
    auth: { kind: 'bearer', handle: 'tok' },
    planFetch: () => ({ status: 429, headers: { 'retry-after': '120' }, text: '' }),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(4 * SEC)

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /kota okunamadı \(reddedildi \(429\)\)/ })).toBeDefined()
  // the short view says it in two words; why is in the details
  await ui.press({ key: 'collapse' })
  expect(await ui.find({ type: 'Text', text: /^Kota okunamadı$/ })).toBeDefined()
  await ui.press({ key: 'hide' })
  expect(await ui.find({ text: /Kota okunamadı/ })).toBeDefined()
  await ui.unmount()

  // Switching language re-formats the stored structured error code into English
  await $.command.run({ command: 'kota', args: 'dil en' } as never)
  const enUi = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await enUi.find({ text: /Quota unavailable/ })).toBeDefined()
  await enUi.press({ key: 'show' })
  await enUi.press({ key: 'collapse' })
  expect(await enUi.find({ text: /quota unavailable \(rate limited \(429\)\)/ })).toBeDefined()
  await enUi.unmount()

  // Legacy Turkish error string still translates cleanly when switched to EN
  expect(formatLimitError('reddedildi (429)', 'en')).toBe('rate limited (429)')
  expect(formatLimitError('bağlantı kurulamadı', 'en')).toBe('offline')
})

test('manual Compact button runs /compact and localizes failure in English', { options: { dil: 'en' } }, async ($, on) => {
  let shouldFail = false
  let runs = 0
  const w = world(on, ON_TRACK)
  on('command.run', (_, e) => {
    if (e.command === 'compact') {
      runs += 1
      if (shouldFail) throw new Error('busy')
      return { text: 'compacted' } as never
    }
    return { text: '' } as never
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'compact' })
  await w.clock.advance(SEC)
  expect(runs).toBe(1)
  expect(w.toasts.filter(t => /compaction/.test(t))).toEqual([])

  // refusal shows clean English toast with no raw engine error leak
  shouldFail = true
  await ui.press({ key: 'compact' })
  await w.clock.advance(SEC)
  expect(w.toasts.some(t => /^Could not start compaction\./.test(t))).toBe(true)
  expect(w.toasts.some(t => /\bbusy\b/.test(t))).toBe(false)
  await ui.unmount()
})

test('gateway spend_limit alone does not fabricate idle 5-hour or weekly Claude windows', async ($, on) => {
  world(on, [{ kind: 'spend_limit', percentUsed: 42, resetsAt: iso(2 * HOUR) }])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Kullanım limitleri henüz gelmedi; gelince burada görünür.' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Haftalık$/ })).toBeUndefined()
  await ui.unmount()
})

test('run-out within 1 minute of reset stays ok, and 24-hour clock / English dates format cleanly', () => {
  // 99% used with 50s remaining -> projected >= 100, runOutAt within 1 min of reset -> status 'ok' (no "runs out ~HH:MM · resets HH:MM")
  const edge = forecast({ kind: 'five_hour', percentUsed: 99, resetsAt: iso(50 * SEC) }, NOW)!
  expect(edge.status).toBe('ok')
  // English duration, dayTime, shortClock, headline
  expect(duration(2 * HOUR + 8 * MIN, 'en')).toBe('2h 8m')
  expect(duration(4 * 24 * HOUR + 12 * HOUR, 'en')).toBe('4d 12h')
  expect(dayTime(NOW + 2 * HOUR, NOW, 'en')).toMatch(/^today \d\d:\d\d$/)
  expect(dayTime(NOW + 26 * HOUR, NOW, 'en')).toMatch(/^tomorrow \d\d:\d\d$/)
  expect(shortClock(NOW + 2 * HOUR, NOW, 'en')).toMatch(/^\d\d:\d\d$/)
  const outF = forecast({ kind: 'five_hour', percentUsed: 70, resetsAt: iso(4 * HOUR) }, NOW)!
  // the window is named only beside another; an early estimate is said as one
  expect(headline([outF], NOW, 'en')?.text).toMatch(/^Runs out around \d\d:\d\d$/)
  const week = forecast({ kind: 'seven_day', percentUsed: 5, resetsAt: iso(3 * 24 * HOUR) }, NOW)!
  expect(headline([outF, week], NOW, 'en')?.text).toMatch(/^5-hour quota runs out around \d\d:\d\d$/)
})

test('narrow 46-column (~380px) desktop panel renders cleanly in all 3 modes in TR and EN, and 20-col compact still shows every share', async ($, on) => {
  world(on, RUNS_OUT)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const langCmd of ['dil tr', 'dil en']) {
    await $.command.run({ command: 'kota', args: langCmd } as never)
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 46 } })
    expect(await ui.find({ key: 'detailStack' })).toBeDefined()
    expect(await ui.find({ type: 'Button', key: 'hide' })).toBeDefined()
    await ui.press({ key: 'collapse' })
    expect(await ui.find({ key: 'shortStack' })).toBeDefined()
    await ui.press({ key: 'hide' })
    expect(await ui.find({ key: 'stripRow' })).toBeDefined()
    await ui.press({ key: 'show' })
    await ui.press({ key: 'collapse' })
    await ui.unmount()
  }

  // at 20 columns the names go but the shortest ones, never a share or a control
  await $.command.run({ command: 'kota', args: 'dil tr' } as never)
  const tiny = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 20 } })
  await tiny.press({ key: 'collapse' })
  for (const text of ['5s', 'Hf', /^%70$/, /^%46$/, /^%16$/]) expect(await tiny.find({ type: 'Text', text })).toBeDefined()
  for (const key of ['compact', 'collapse', 'hide', 'box']) expect(await tiny.find({ type: 'Button', key })).toBeDefined()
  await tiny.unmount()
})

// =====================================================================================
// 0.10.0: sync, used display, colours, plan awareness, Kadran, one copy, steadier forecast
// =====================================================================================

const BEARER = { kind: 'bearer', handle: 'kimlik-1' } as const
const DAY_MS = 24 * HOUR
const ULTRA_BODY = (scopedPct = 85) =>
  JSON.stringify({
    five_hour: null,
    seven_day: { utilization: 46, resets_at: iso(3 * DAY_MS) },
    limits: [
      { kind: 'weekly_all', group: 'weekly', percent: 46, resets_at: iso(3 * DAY_MS), severity: 'normal', is_active: true },
      { kind: 'weekly_scoped', group: 'weekly', percent: scopedPct, resets_at: iso(3 * DAY_MS), scope: { model: { display_name: 'Fable' } }, severity: 'warning', is_active: true },
    ],
    extra_usage: { is_enabled: false },
  })
const MAX_BODY = JSON.stringify({
  five_hour: { utilization: 8, resets_at: iso(3 * HOUR + 24 * MIN) },
  seven_day: { utilization: 46, resets_at: iso(3 * DAY_MS) },
  limits: [
    { kind: 'session', group: 'session', percent: 8, resets_at: iso(3 * HOUR + 24 * MIN), severity: 'normal', is_active: true },
    { kind: 'weekly_all', group: 'weekly', percent: 46, resets_at: iso(3 * DAY_MS), severity: 'normal', is_active: true },
  ],
})
// the longest rows a plan can bring: a 5 hour window running out, a full week, a model counter of its own
const WIDE_BODY = JSON.stringify({
  five_hour: { utilization: 70, resets_at: iso(4 * HOUR + 59 * MIN) },
  seven_day: { utilization: 100, resets_at: iso(6 * DAY_MS + 23 * HOUR) },
  limits: [
    { kind: 'session', group: 'session', percent: 70, resets_at: iso(4 * HOUR + 59 * MIN), severity: 'warning', is_active: true },
    { kind: 'weekly_all', group: 'weekly', percent: 100, resets_at: iso(6 * DAY_MS + 23 * HOUR), severity: 'critical', is_active: true },
    { kind: 'weekly_scoped', group: 'weekly', percent: 85, resets_at: iso(3 * DAY_MS), scope: { model: { display_name: 'Fable' } }, severity: 'warning', is_active: true },
  ],
})
const planWorld = (on: On, bodyOf: () => string, extra: Options = {}) =>
  world(on, [], { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: bodyOf() } : { status: 404 }), ...extra })
const planAsks = (w: World) => w.fetches.filter(f => f.url.includes('/oauth/usage')).length
const FIVE_HOUR_WORDS = /5 saat|5 Saat|5s\b|5-hour|5h\b/

test('sync: a slow provider beneath session.start never holds the band back until the first message', async ($, on) => {
  // the chain beneath never answers, as a provider that waits for the first prompt
  let release!: () => void
  const w = planWorld(on, () => MAX_BODY, { startGate: new Promise<void>(r => (release = r)) })
  const starting = $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(8 * SEC)
  // read within seconds, with nobody having typed anything
  expect(planAsks(w)).toBeGreaterThan(0)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%46$/ })).toBeDefined()
  await ui.unmount()
  release()
  await starting
})

test('sync: a command name another copy holds does not stop the loop (no timers lost, band alive)', async ($, on) => {
  const w = planWorld(on, () => MAX_BODY, { failCommand: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(8 * SEC)
  expect(planAsks(w)).toBeGreaterThan(0)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  await ui.unmount()
})

test('sync: before the first reading the band says it is reading, never nothing', async ($, on) => {
  // (a read that failed is no longer "reading": it says the context is not read yet, sohbet.test.tsx)
  const w = world(on, [], { usageHang: () => true })
  const opening = $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Kota okunuyor…' })).toBeDefined()
  await ui.unmount()
  for (let i = 0; i < 6; i++) await w.clock.advance(SEC)
  await opening
})

test('sync: a read that never answers is left behind, the band goes on from the next look (no frozen values)', async ($, on) => {
  let isHung = false
  let used = 8
  const w = world(on, [], {
    usageFn: () => usage([{ kind: 'five_hour', percentUsed: used, resetsAt: iso(3 * HOUR) }, { kind: 'seven_day', percentUsed: 46, resetsAt: iso(3 * DAY_MS) }]),
    usageHang: () => isHung,
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  isHung = true
  await w.clock.advance(10 * SEC)
  isHung = false
  used = 21
  // the stuck look is given up after its time, and the next one reads the new figure
  await w.clock.advance(70 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%21$/ })).toBeDefined()
  await ui.unmount()
})

test('sync: a loop whose timers never started is started by the first hooks that run', async ($, on) => {
  const w = planWorld(on, () => MAX_BODY)
  // no session.start at all (a reload that missed it): a measure and a draw set everything up
  await $.session.measure(MEASURE)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.unmount()
  await w.clock.advance(8 * SEC)
  expect(planAsks(w)).toBeGreaterThan(0)
})

test('sync: opening asks for fresh figures within seconds, then every two minutes', async ($, on) => {
  let body = MAX_BODY
  const w = planWorld(on, () => body)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(5 * SEC)
  expect(planAsks(w)).toBe(1)
  body = MAX_BODY.replace('"utilization":8', '"utilization":19').replace('"percent":8', '"percent":19')
  await w.clock.advance(3 * MIN)
  expect(planAsks(w)).toBeGreaterThanOrEqual(2)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^%19$/ })).toBeDefined()
  await ui.unmount()
})

test('sync: two chats never ask at once (a claim another chat just made is respected)', async ($, on) => {
  const w = planWorld(on, () => MAX_BODY, { entries: { planClaim: { by: 'kota-bandi-baska', at: NOW } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  expect(planAsks(w)).toBe(0)
  await w.clock.advance(40 * SEC)
  expect(planAsks(w)).toBe(1)
})

test('sync: a reading that is not renewed is marked old, in words, with no error to name', async ($, on) => {
  let auth: typeof BEARER | null = BEARER
  const w = planWorld(on, () => MAX_BODY, { authFn: () => auth })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const fresh = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await fresh.find({ text: /^veriler yenilenemedi/ })).toBeUndefined()
  await fresh.unmount()
  // the login goes: no more answers, and no error either
  auth = null
  await w.clock.advance(9 * MIN)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ text: /^veriler yenilenemedi · son okuma \d+/ })).toBeDefined()
    await ui.unmount()
  }
})

test('display: the used share, "%91 doldu" / "91% used", the bar filled to it, on both surfaces', async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 91, resetsAt: iso(2 * HOUR) },
    { kind: 'seven_day', percentUsed: 30, resetsAt: iso(3 * DAY_MS) },
  ])
  await $.session.measure(MEASURE)
  const desktop = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await desktop.find({ type: 'Text', text: /^%91$/ })).toBeDefined()
  const svg = (await desktop.findAll({ type: 'Svg' })).find(x => /^5 Saat %91 doldu/.test(String(x.props.alt)))
  expect(svg).toBeDefined()
  const source = String(svg!.props.source)
  const px = Number(/width="(\d+)" height="10"/.exec(source)![1])
  const fill = /<rect x="0\.00" y="[\d.]+" width="([\d.]+)" height="6" rx="[\d.]+" fill="#(?:149245|c26606|e14348)"\/>/.exec(source)
  expect(fill).not.toBeNull()
  expect(Number(fill![1]) / px).toBeGreaterThan(0.89)
  expect(Number(fill![1]) / px).toBeLessThan(0.93)
  await desktop.unmount()
  const term = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  // 48-column Claude column: the bar is as long, 91% of it filled
  const filled = (await term.findAll({ type: 'Text' })).map(x => x.text).find(t => /^━+$/.test(t) && t.length === Math.round(0.91 * 48))
  expect(filled).toBeDefined()
  await term.unmount()
  await $.command.run({ command: 'kota', args: 'dil en' } as never)
  const en = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await en.find({ type: 'Text', text: /^91%$/ })).toBeDefined()
  // what is left is said once, in words, under the bar; the bar and its % stay the used share
  expect(await en.find({ type: 'Text', text: /^9% left$/ })).toBeDefined()
  expect(await en.find({ text: /9[01]% left|Kalan|kaldı/ })).toBeUndefined()
  await en.unmount()
})

test('display: the forecast counts the used share too ("dönem sonu ~%81"), and each window says what is left', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.measure(MEASURE)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: /^yeter · dönem sonu ~%81$/ })).toBeDefined()
  // one answer each: %8 used leaves %92, %46 leaves %54; never the word that once stood on the bar itself
  expect((await ui.findAll({ type: 'Text', text: /kaldı$/ })).map(x => x.text)).toEqual(['%92 kaldı', '%54 kaldı'])
  await ui.unmount()
})

test('colour: a window opens green whatever the pace says, amber and red as it fills', () => {
  const at = (used: number, ewma?: Parameters<typeof forecast>[3], reset = 3 * HOUR) => forecast({ kind: 'five_hour', percentUsed: used, resetsAt: iso(reset) }, NOW, undefined, ewma)!
  const fast = { ratePerHour: 60, resetsAt: iso(3 * HOUR), isReady: true }
  // the start of a window: a fast pace used to colour it amber or red at 3% used
  expect(at(3, fast).level).toBe(0)
  expect(at(2, fast).isRough).toBe(true)
  expect(at(12, fast).level).toBe(0)
  // a firm run-out with something really used: amber, then red near the end
  expect(at(40, fast).status).toBe('out')
  expect(at(40, fast).level).toBe(1)
  expect(at(88, fast).level).toBe(2)
  // by use alone, near the end of a window (it resets before the pace could fill it)
  expect(at(60, undefined, 30 * MIN).level).toBe(0)
  expect(at(75, undefined, 30 * MIN).level).toBe(1)
  expect(at(92, undefined, 30 * MIN).level).toBe(2)
})

test('colour: a fast service pace at the start of a window draws the bars green on both surfaces', async ($, on) => {
  const snap = withForecast({ '5s': { durum: 'hazir', saatlik_hiz: 0.5, sifirlanmadan_biter: true } })
  const w = world(on, [{ kind: 'five_hour', percentUsed: 4, resetsAt: iso(3 * HOUR + 24 * MIN) }, { kind: 'seven_day', percentUsed: 5, resetsAt: iso(5 * DAY_MS) }], {
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(snap),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  // the Claude rows only (another platform's pool may well be amber)
  const sources = (await ui.findAll({ type: 'Svg' })).filter(x => /^(5 Saat|Haftalık) /.test(String(x.props.alt))).map(x => String(x.props.source))
  expect(sources).toHaveLength(2)
  expect(sources.every(src => src.includes('#149245') && !src.includes('#e14348') && !src.includes('#c26606'))).toBe(true)
  const shownUsed = await ui.findAll({ type: 'Text', text: /^%\d$/ })
  expect(shownUsed.length).toBeGreaterThan(0)
  expect(shownUsed.every(x => x.props.color === 'success')).toBe(true)
  await ui.unmount()
  const term = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  const termUsed = await term.findAll({ type: 'Text', text: /^%\d$/ })
  expect(termUsed.length).toBeGreaterThan(0)
  expect(termUsed.every(x => x.props.color === 'success')).toBe(true)
  await term.unmount()
})

test('plan: Ultra has no 5 hour window anywhere, and its model counter is its own row (Weekly · Fable)', async ($, on) => {
  const w = world(on, ON_TRACK, { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ULTRA_BODY() } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  for (const lang of ['dil tr', 'dil en']) {
    await $.command.run({ command: 'kota', args: lang } as never)
    for (const surface of SURFACES) {
      for (const mode of ['detayli', 'kisa', 'serit', 'kutu']) {
        await $.command.run({ command: 'kota', args: mode } as never)
        const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
        expect(await ui.find({ text: FIVE_HOUR_WORDS })).toBeUndefined()
        await ui.unmount()
      }
    }
  }
  await $.command.run({ command: 'kota', args: 'dil tr' } as never)
  await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Haftalık · Fable' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%85$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^%46$/ })).toBeDefined()
  await ui.unmount()
  // the shape of the answer is kept as key names and types only: no value, no model name
  const file = w.files[`${CONFIG}/plugins/data/kota-bandi/usage-alanlari.json`]
  expect(file).toBeDefined()
  expect(JSON.parse(file!)).toMatchObject({ five_hour: 'null', limits_turleri: ['weekly_all', 'weekly_scoped'] })
  expect(file).not.toContain('Fable')
  expect(file).not.toContain('kimlik-1')
})

test('plan: a model counter that is high never raises a general warning', async ($, on) => {
  const w = world(on, [], { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ULTRA_BODY(97) } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(3 * MIN)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /^Kota bu hızla yeter$/ })).toBeDefined()
  expect(await ui.find({ text: /kota doldu|dolmak üzere|kota .+ biter/ })).toBeUndefined()
  // its own row says so, red
  expect(await ui.find({ type: 'Text', text: /^%97$/ })).toMatchObject({ props: { color: 'error' } })
  await ui.unmount()
  expect(w.toasts.some(t => /Erken bitiş/.test(t))).toBe(false)
  await $.command.run({ command: 'kota', args: 'şerit' } as never)
  const strip = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const chip = await strip.find({ type: 'Button', key: 'show' })
  expect(String(chip!.props.label)).not.toContain('Fable')
  await strip.unmount()
})

test('plan: back to Max, the 5 hour window comes back with the next answer', async ($, on) => {
  let body = ULTRA_BODY()
  const w = planWorld(on, () => body)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  const ultra = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ultra.find({ text: FIVE_HOUR_WORDS })).toBeUndefined()
  await ultra.unmount()
  body = MAX_BODY
  await w.clock.advance(3 * MIN)
  const max = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await max.find({ type: 'Text', text: '5 Saat' })).toBeDefined()
  expect(await max.find({ type: 'Text', text: /^%8$/ })).toBeDefined()
  expect(await max.find({ type: 'Text', text: 'Haftalık · Fable' })).toBeUndefined()
  await max.unmount()
})

test('plan: limits[] first, seven_day_<model> the way back; a counter that is no model is left out', async () => {
  const legacy = readPlan({
    five_hour: null,
    seven_day: { utilization: 12, resets_at: iso(DAY_MS) },
    seven_day_opus: { utilization: 63.4, resets_at: iso(DAY_MS) },
    seven_day_oauth_apps: { utilization: 9, resets_at: iso(DAY_MS) },
  })!
  expect(legacy.absent).toEqual(['five_hour'])
  expect(legacy.limits.map(l => [l.kind, l.percentUsed])).toEqual([['seven_day', 12], ['scoped:Opus', 63.4]])
  // limits[] wins where both say something, and tells the shape
  const listed = readPlan({
    seven_day: { utilization: 99, resets_at: iso(DAY_MS) },
    seven_day_opus: { utilization: 99, resets_at: iso(DAY_MS) },
    limits: [
      { kind: 'session', percent: 5, resets_at: iso(HOUR) },
      { kind: 'weekly_all', percent: 20, resets_at: iso(DAY_MS) },
      { kind: 'weekly_scoped', percent: 30, resets_at: iso(DAY_MS), scope: { model: { display_name: 'Sonnet' } } },
    ],
  })!
  expect(listed.absent).toEqual([])
  expect(listed.limits.map(l => [l.kind, l.percentUsed])).toEqual([['five_hour', 5], ['seven_day', 20], ['scoped:Sonnet', 30]])
  // credentials never travel to the service
  expect(JSON.stringify(readPlan({ limits: [{ kind: 'weekly_all', percent: 1, token: 'gizli-jeton', nested: { api_key: 'x', ok: 1 } }] })!.raw)).not.toMatch(/gizli|api_key/)
})

test('plan: the answer goes to Kadran as it came (limits[], extra_usage), no five_hour for Ultra, never a token', async ($, on) => {
  const cetvel = service(200)
  const w = world(on, [], {
    auth: BEARER,
    planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ULTRA_BODY() } : { status: 404 }),
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: cetvel.answer,
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(20 * SEC)
  const sent = cetvel.seen.filter(s => s.path === '/v1/claude' && s.body).map(s => JSON.parse(s.body!) as Record<string, unknown>)
  const oauth = sent.find(b => b.kaynak === 'oauth_usage')
  expect(oauth).toBeDefined()
  expect(oauth!.five_hour).toBeUndefined()
  expect(oauth!.seven_day).toMatchObject({ utilization: 46 })
  expect(oauth!.limits).toHaveLength(2)
  expect(oauth!.extra_usage).toEqual({ is_enabled: false })
  expect(JSON.stringify(sent)).not.toContain('kimlik-1')
  expect(JSON.stringify(sent)).not.toContain(TOKEN)
})

const KADRAN_OZEL = 'D:/kadran-ozel/baglanti.json'
const linkFile = JSON.stringify({ port: 43117, jeton: TOKEN })
const kadranCases: [string, Record<string, string>, Record<string, string>][] = [
  ['its own folder (LOCALAPPDATA/Kadran)', { 'C:/yerel/Kadran/baglanti.json': linkFile }, {}],
  ['the old folder (LOCALAPPDATA/Cetvel)', { [LINK]: linkFile }, {}],
  ['KADRAN_DIZINI', { [KADRAN_OZEL]: linkFile }, { KADRAN_DIZINI: 'D:\\kadran-ozel' }],
  ['CETVEL_DIZINI', { [KADRAN_OZEL]: linkFile }, { CETVEL_DIZINI: 'D:\\kadran-ozel' }],
]
for (const [name, files, env] of kadranCases) {
  test(`Kadran: read from ${name}, yazan "kadran" taken, nothing written into its folder, the token nowhere`, async ($, on) => {
    cetvelReset()
    const before = Object.keys(files)
    const w = world(on, ON_TRACK, { files: { ...files }, env, cetvel: serviceWith({ ...SNAPSHOT, yazan: 'kadran' }) })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await w.clock.advance(6 * SEC)
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ type: 'Text', text: 'Diğer platformlar' })).toBeDefined()
    await ui.unmount()
    // nothing of the band's was written into the service's folders; the token is nowhere else
    const written = Object.keys(w.files).filter(f => !before.includes(f))
    expect(written.filter(f => /\/(Kadran|Cetvel|kadran-ozel)\//.test(f))).toEqual([])
    expect(JSON.stringify(w.files).split(TOKEN).length - 1).toBe(1)
    expect(w.logs.join(' ')).not.toContain(TOKEN)
    expect(w.toasts.join(' ')).not.toContain(TOKEN)
  })
}

test('Kadran: with its own folder and the old one both there, its own is the one read', async ($, on) => {
  cetvelReset()
  const w = world(on, ON_TRACK, {
    files: {
      'C:/yerel/Kadran/baglanti.json': JSON.stringify({ port: 43117, jeton: TOKEN }),
      [LINK]: JSON.stringify({ port: 43999, jeton: 'b2'.repeat(32) }),
    },
    cetvel: serviceWith(SNAPSHOT),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  expect(w.fetches.some(f => f.url.startsWith('http://127.0.0.1:43117/'))).toBe(true)
  expect(w.fetches.some(f => f.url.includes(':43999'))).toBe(false)
})

test('Kadran: a higher schema number, an alt:<model> window and the plan code are read; Ultra by its code alone has no 5 hour', async ($, on) => {
  cetvelReset()
  const snap = {
    sema: 3, yazan: 'kadran', zaman: iso(0), sira: 1, surum: '9.9.9',
    havuzlar: {
      claude_max: {
        platform: 'claude', durum: 'ok', plan: { kod: 'ultra', gorunen: 'Ultra' }, kaynak: { okuma: iso(-10 * SEC) },
        pencereler: {
          hafta: { kullanilan: 0.3, kalan: 0.7, sifirlama: iso(3 * DAY_MS) },
          'alt:Fable': { kullanilan: 0.55, kalan: 0.45, sifirlama: iso(3 * DAY_MS), tasindi: true },
        },
        bilinmeyen_alan: { x: 1 },
      },
    },
  }
  const read = readSnapshot(snap, NOW)!
  expect(read.claude).toMatchObject({ plan: 'ultra' })
  expect(read.claude!.limits.map(l => [l.kind, l.percentUsed])).toEqual([['seven_day', 30], ['scoped:Fable', 55]])
  cetvelReset()
  const w = world(on, ON_TRACK, { files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) }, cetvel: serviceWith(snap) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(8 * SEC)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Haftalık · Fable' })).toBeDefined()
  expect(await ui.find({ text: FIVE_HOUR_WORDS })).toBeUndefined()
  await ui.unmount()
})

test('one band: the same mod from two marketplaces draws once (winner by name, else by a claim)', async ($, on) => {
  const both = { 'kota-bandi@yerel-modlar': true, 'kota-bandi@claude-usage-band': true, 'baska@x': true }
  expect(enabledCopies({ enabledPlugins: both })).toEqual(['kota-bandi@claude-usage-band', 'kota-bandi@yerel-modlar'])
  expect(enabledCopies({ enabledPlugins: { ...both, 'kota-bandi@yerel-modlar': false } })).toEqual(['kota-bandi@claude-usage-band'])
  expect(winnerOf(enabledCopies({ enabledPlugins: both }))).toBe('kota-bandi@yerel-modlar')
  expect(winnerOf(['kota-bandi@b', 'kota-bandi@a'])).toBe('kota-bandi@a')
  const copies = enabledCopies({ enabledPlugins: both })
  expect(selfIdOf('C:\\Users\\x\\.claude\\yerel-modlar\\kota-bandi', copies)).toBe('kota-bandi@yerel-modlar')
  expect(selfIdOf('C:/Users/x/.claude/plugins/cache/claude-usage-band/kota-bandi/0.10.0', copies)).toBe('kota-bandi@claude-usage-band')
  expect(selfIdOf('D:/modlar/kota-bandi', copies)).toBeUndefined()

  // here this copy's folder names neither: the claim file settles it. Another copy's fresh claim wins
  // (two marketplaces no real folder is named after: the test holds wherever the mod's folder lies, yerel-modlar too)
  const dir = `${CONFIG}/plugins/data/kota-bandi`
  const w = world(on, ON_TRACK, {
    plugins: { 'kota-bandi@yerel-modlar': false, 'kota-bandi@pazar-bir': true, 'kota-bandi@pazar-iki': true },
    auth: BEARER,
    planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: MAX_BODY } : { status: 404 }),
    files: { [`${dir}/sahip.json`]: JSON.stringify({ root: 'c:/baska/kopya/kota-bandi', at: NOW }) },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(8 * SEC)
  const second = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await second.find({ type: 'Text', text: 'Bağlam' })).toBeUndefined()
  await second.unmount()
  // it asked nothing and took no command
  expect(planAsks(w)).toBe(0)
  // the other copy goes quiet: this one takes over by itself
  await w.clock.advance(60 * SEC)
  const owner = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await owner.find({ type: 'Text', text: 'Bağlam' })).toBeDefined()
  await owner.unmount()
})

test('one band: alone it owns the band (no claim asked, nothing written)', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(15 * SEC)
  expect(w.files[`${CONFIG}/plugins/data/kota-bandi/sahip.json`]).toBeUndefined()
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ type: 'Text', text: 'Bağlam' })).toBeDefined()
  await ui.unmount()
})

test('forecast: a lone whole-percent step after a long idle spell never reads as a fast pace, never warns', () => {
  const weekMs = 7 * DAY_MS
  // 3.5 days in, 2% used: one or two whole steps in all that time. The service's EWMA saw the step in a short
  // spell and says 5% an hour: held to what the readings allow, so no run-out
  const resets = iso(weekMs / 2)
  const hot = { ratePerHour: 5, resetsAt: resets, isReady: true }
  const f = forecast({ kind: 'seven_day', percentUsed: 2, resetsAt: resets }, NOW, { typical: 40, skip: 0, n: 3 }, hot)!
  expect(f.status).toBe('ok')
  expect(f.isRough).toBe(true)
  expect(f.level).toBe(0)
  expect(isEarly(f)).toBe(false)
  // 1% used a day in: a fast hourly pace is only one step, and "tahmini" at most
  const reset2 = iso(weekMs - DAY_MS)
  const g = forecast({ kind: 'seven_day', percentUsed: 1, resetsAt: reset2 }, NOW, { typical: 40, skip: 0, n: 3 }, { ...hot, resetsAt: reset2 })!
  expect(g.isRough).toBe(true)
  expect(isEarly(g)).toBe(false)
  // the pace a window of real use has is still firm, and still warns
  const real = forecast({ kind: 'seven_day', percentUsed: 80, resetsAt: iso(3 * DAY_MS) }, NOW, { typical: 40, skip: 0, n: 3 })!
  expect(real.status).toBe('out')
  expect(real.isRough).toBe(false)
  expect(isEarly(real)).toBe(true)
})

test("forecast: the service's active pace counts only for the share of time it is active; its own range can veto a warning", async () => {
  const reset = iso(3 * DAY_MS)
  // 20% an hour while active, active a tenth of the time: 2% an hour over the clock, not 20
  expect(Math.abs(ewmaOf({ durum: 'hazir', aktif_saatlik_hiz: 0.2, gorev_orani: 0.1 }, 50, reset, NOW)!.ratePerHour - 2)).toBeLessThan(1e-9)
  // "ends without a break" is never a forecast of the window
  expect(ewmaOf({ durum: 'hazir', bitis_kesintisiz: iso(HOUR) }, 50, reset, NOW)).toBeUndefined()
  const e = ewmaOf({ durum: 'hazir', saatlik_hiz: 0.02, sifirlamada_kullanim: { p10: 0.7, p50: 1.1, p90: 1.6 } }, 50, reset, NOW)!
  expect(Object.values(e.range!).map(v => Math.round(v!))).toEqual([70, 110, 160])
  const f = forecast({ kind: 'seven_day', percentUsed: 50, resetsAt: reset }, NOW, { typical: 40, skip: 0, n: 3 }, e)!
  expect(f.status).toBe('out')
  // even the low end of the service's own range ends before 100: no warning
  expect(isEarly(f)).toBe(false)
})

test('layout: a model counter row fits at every width in every mode, in both languages, never cut', async ($, on) => {
  const w = world(on, [], { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ULTRA_BODY() } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  for (const lang of ['tr', 'en']) {
    await $.command.run({ command: 'kota', args: `dil ${lang}` } as never)
    for (const surface of SURFACES) {
      for (const bodyColumns of [20, 34, 46, 60, 84, 100]) {
        const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns, maxRows: 60 } })
        const label = lang === 'tr' ? /^(Haftalık · )?Fable$/ : /^(Weekly · )?Fable$/
        const texts = (await ui.findAll({ type: 'Text' })).map(x => x.text)
        // the row label is whole or the model's name alone, never an ellipsis
        expect(texts.some(t => label.test(t)), `${lang} ${surface} ${bodyColumns}`).toBe(true)
        expect(texts.some(t => t.includes('…')), `${lang} ${surface} ${bodyColumns}`).toBe(false)
        await ui.press({ key: 'collapse' })
        expect(await ui.find({ type: 'Text', text: /Fable/ })).toBeDefined()
        await ui.unmount()
        await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)
      }
    }
  }
})


// What a drawn tree needs across, in cells: fixed boxes hold their content, a row that does not wrap holds all of its
// children and gaps, text that wraps needs its longest word, text that would be cut needs all of itself.
type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[]; text?: string } | string | number | null | undefined
function needOf(node: Node, glyph: number, clipped: string[]): number {
  if (node === null || node === undefined || typeof node === 'string' || typeof node === 'number') return String(node ?? '').length * glyph
  const p = node.props ?? {}
  const num = (v: unknown) => (typeof v === 'number' ? v : 0)
  const text = node.text ?? ''
  if (p.display === 'none' || p.position === 'absolute') return 0
  if (node.type === 'Text') return String(p.wrap ?? 'wrap') === 'wrap' ? Math.max(0, ...text.split(' ').map(x => x.length)) * glyph : text.length * glyph
  if (node.type === 'Svg') return 0
  const kids = (node.children ?? []).filter(k => !(k && typeof k === 'object' && ((k as { props?: Record<string, unknown> }).props?.display === 'none' || (k as { props?: Record<string, unknown> }).props?.position === 'absolute')))
  // a card (a Button with a Box in it) is as wide as the Box; the terminal keeps a cell at its left
  if (node.type === 'Button' && kids.some(k => typeof k === 'object' && (k as { type?: string }).type === 'Box')) return Math.max(...kids.map(k => needOf(k as Node, glyph, clipped))) + (glyph < 1 ? 0 : 1)
  if (node.type === 'Button') return (kids.length > 0 ? text.length : String(p.label ?? '').length) * glyph + (glyph < 1 ? (p.plain ? 2 : 3) : p.plain ? 0 : 4)
  const needs = kids.map(k => needOf(k as Node, glyph, clipped))
  const isRow = p.flexDirection !== 'column'
  const inner =
    (!isRow || p.flexWrap === 'wrap' ? Math.max(0, ...needs) : needs.reduce((sum, n) => sum + n, 0) + num(p.columnGap) * Math.max(0, needs.length - 1)) + num(p.paddingRight) + num(p.paddingLeft) + (p.borderStyle ? 0.25 : 0)
  if (typeof p.width === 'number') {
    if (inner > p.width + 0.5) clipped.push(`${text} (${inner.toFixed(1)} > ${p.width})`)
    return p.width + num(p.marginLeft) + num(p.marginRight)
  }
  return inner + num(p.marginLeft) + num(p.marginRight)
}

// 320, 480, 800 and 1400 px are about 40, 60, 100 and 175 cells of the app; 34 is narrower than any panel
test('layout: nothing runs over or is cut at 320, 480, 800 and 1400 px, in every view, language and surface', { timeoutMs: 120_000 }, async ($, on) => {
  const w = world(on, [], {
    auth: BEARER,
    planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: WIDE_BODY } : { status: 404 }),
    files: { [LINK]: JSON.stringify({ port: 43117, jeton: TOKEN }) },
    cetvel: serviceWith(SNAPSHOT),
    // a six-figure total in a window smaller than the model's, past the middle of it
    usageFn: () => {
      const u = usageAt(undefined, CLAUDE_AT_92)
      return { ...u, rateLimits: [], context: { ...u.context, tokens: 317_400, percent: 32 } }
    },
  })
  on('session.compact', () => ({ ...(summary() as object), tokensBefore: 400_000, tokensAfter: 62_000 }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.compact({ trigger: 'auto', messages: TALK } as never)
  await $.session.compact({ trigger: 'auto', agentId: 'a1', messages: TALK } as never)
  await w.clock.advance(11 * SEC)
  const wrong: string[] = []
  for (const lang of ['tr', 'en']) {
    await $.command.run({ command: 'kota', args: `dil ${lang}` } as never)
    for (const mode of ['ayrıntılı', 'kısa', 'şerit', 'kutu']) {
      await $.command.run({ command: 'kota', args: mode } as never)
      for (const surface of ['desktop', 'terminal', 'mobile'] as const) {
        for (const bodyColumns of [34, 40, 60, 84, 100, 175]) {
          const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns, maxRows: 60 } })
          const clipped: string[] = []
          const need = needOf((await ui.drawn()) as Node, surface === 'terminal' ? 1 : 0.8, clipped)
          if (need > bodyColumns + 0.5) wrong.push(`${lang} ${mode} ${surface} ${bodyColumns}: ${need.toFixed(1)}`)
          for (const c of clipped) wrong.push(`${lang} ${mode} ${surface} ${bodyColumns}: ${c}`)
          await ui.unmount()
        }
      }
    }
  }
  expect(wrong).toEqual([])
})

// each view answers the questions of the window that binds first, and says the context's room, in its own few signs
test('what each view says when all is well, in both languages', { options: { gorunum: 'hafta' } }, async ($, on) => {
  world(on, [], { usageFn: () => ({ ...usageAt(20, { autoCompactThreshold: 967_000, isAutoCompactEnabled: true }), rateLimits: [{ kind: 'seven_day', percentUsed: 46, resetsAt: iso(3 * DAY_MS + 7 * HOUR) }] }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const said: Record<string, Record<string, string>> = {
    tr: {
      'kısa': '◷ Hafta %46 ↻ 3g 7sa ◧ Bağlam %20 ⤓ 767k ⤓ ▾ ▫',
      'şerit': '◷ %46 ↻ 3g 7sa ◧ %20 ⤓ 767k ▾',
      'kutu': '[ ◷ %46 ◧ %20 ]',
    },
    en: {
      'kısa': '◷ Week 46% ↻ 3d 7h ◧ Context 20% ⤓ 767k ⤓ ▾ ▫',
      'şerit': '◷ 46% ↻ 3d 7h ◧ 20% ⤓ 767k ▾',
      'kutu': '[ ◷ 46% ◧ 20% ]',
    },
  }
  for (const lang of ['tr', 'en']) {
    await $.command.run({ command: 'kota', args: `dil ${lang}` } as never)
    for (const [mode, text] of Object.entries(said[lang]!)) {
      await $.command.run({ command: 'kota', args: mode } as never)
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 130 } })
      const all = (await ui.findAll({ type: 'Text' })).map(x => x.text.trim()).filter(x => x !== '' && !/^[━─┄┃]+$/.test(x)).join(' ')
      expect(all, `${lang} ${mode}`).toBe(text)
      await ui.unmount()
    }
  }
  // the details say the same in words
  await $.command.run({ command: 'kota', args: 'dil tr' } as never)
  await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  for (const row of ['Kalan%54', /^Yenilenme.+ · 3g.7sa$/, OWN_WEEK, 'Sıkıştırma967k · 767k yer var']) expect(await ui.find({ type: 'Box', text: row }), String(row)).toBeDefined()
  await ui.unmount()
})

test('the two columns are of one width, and a row whose value has no room beside its word puts it under', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of SURFACES) {
    for (const bodyColumns of [84, 100, 150]) {
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
      expect(new Set(await barsOf(ui as never, surface)).size, `${surface} ${bodyColumns}`).toBe(1)
      await ui.unmount()
    }
  }
  const tight = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns: 24, maxRows: 60 } })
  expect((await tight.findAll({ type: 'Box' })).filter(x => x.props.key === 'pace').map(x => x.props.flexDirection)).toContain('column')
  await tight.unmount()
})

test('the alert sign stands only by a real alert: a run-out far off in a little used window has none', async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 70, resetsAt: iso(4 * HOUR + 59 * MIN) },
    { kind: 'seven_day', percentUsed: 38, resetsAt: iso(5 * DAY_MS) },
  ])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  // both run out at this pace; the headline's sign and one beside the time of the window it is about
  const signs = await ui.findAll({ type: 'Text', text: '▲' })
  expect(signs.map(x => x.props.color)).toEqual(['warning', 'warning'])
  expect((await ui.findAll({ type: 'Text', text: /biter$/ })).slice(1).map(x => x.props.color)).toEqual(['warning', 'inactive'])
  await ui.unmount()
})

test('a narrow strip drops the context\'s room first, then the reset; a run-out takes the reset\'s place', { options: { gorunum: 'hafta' } }, async ($, on) => {
  const strip = async (bodyColumns: number) => {
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'terminal', component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
    const text = (await ui.find({ key: 'stripRow' }))!.text.replace(/\s+/g, ' ')
    await ui.unmount()
    return text
  }
  let used = 46
  world(on, [], { usageFn: () => ({ ...usageAt(20, { autoCompactThreshold: 967_000, isAutoCompactEnabled: true }), rateLimits: [{ kind: 'seven_day', percentUsed: used, resetsAt: iso(3 * DAY_MS + 7 * HOUR) }] }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'kota', args: 'şerit' } as never)
  expect(await strip(60)).toBe('◷ %46 ↻ 3g 7sa ◧ %20 ⤓ 767k ▾')
  expect(await strip(34)).toBe('◷ %46 ↻ 3g 7sa ◧ %20 ▾')
  expect(await strip(24)).toBe('◷ %46 ◧ %20 ▾')
  expect(await strip(20)).toBe('◷ %46 ▾')
  used = 90
  await $.session.measure(MEASURE)
  expect(await strip(60)).toMatch(/^▲ ◷ %90 .*\d\d:\d\d'[dt][ae] biter ◧ %20 ⤓ 767k ▾$/)
})

// =====================================================================================
// 0.10.1: the band's view (userConfig `gorunum`)
// =====================================================================================

const ALL_BODY = JSON.stringify({
  five_hour: { utilization: 8, resets_at: iso(3 * HOUR + 24 * MIN) },
  seven_day: { utilization: 46, resets_at: iso(3 * DAY_MS) },
  limits: [
    { kind: 'session', group: 'session', percent: 8, resets_at: iso(3 * HOUR + 24 * MIN), severity: 'normal', is_active: true },
    { kind: 'weekly_all', group: 'weekly', percent: 46, resets_at: iso(3 * DAY_MS), severity: 'normal', is_active: true },
    { kind: 'weekly_scoped', group: 'weekly', percent: 85, resets_at: iso(3 * DAY_MS), scope: { model: { display_name: 'Fable' } }, severity: 'warning', is_active: true },
  ],
})

async function viewSeen($: Engine, on: On) {
  const w = world(on, ON_TRACK, { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ALL_BODY } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const seen = {
    fiveHour: (await ui.find({ type: 'Text', text: /^%8$/ })) !== undefined,
    weekly: (await ui.find({ type: 'Text', text: /^%46$/ })) !== undefined,
    model: (await ui.find({ text: /Fable/ })) !== undefined,
    context: (await ui.find({ type: 'Text', text: /^%16$/ })) !== undefined,
    dollar: (await ui.find({ text: /\$/ })) !== undefined,
  }
  await ui.unmount()
  return { seen, w }
}

test('view "hafta" (the default): only the weekly window and the context; no model counter, no 5 hour', { options: { gorunum: 'hafta' } }, async ($, on) => {
  const { seen } = await viewSeen($, on)
  expect(seen).toEqual({ fiveHour: false, weekly: true, model: false, context: true, dollar: false })
})

test('view empty (unset) behaves as "hafta"', { options: { gorunum: '' } }, async ($, on) => {
  const { seen } = await viewSeen($, on)
  expect(seen).toMatchObject({ fiveHour: false, weekly: true, model: false, context: true })
})

test('view "hafta-model": weekly, the model counter and the context; no 5 hour', { options: { gorunum: 'hafta-model' } }, async ($, on) => {
  const { seen } = await viewSeen($, on)
  expect(seen).toEqual({ fiveHour: false, weekly: true, model: true, context: true, dollar: false })
})

test('view "hepsi": 5 hour, weekly, the model counter and the context', { options: { gorunum: 'hepsi' } }, async ($, on) => {
  const { seen } = await viewSeen($, on)
  expect(seen).toEqual({ fiveHour: true, weekly: true, model: true, context: true, dollar: false })
})

test('view "baglam": the context alone', { options: { gorunum: 'baglam' } }, async ($, on) => {
  const { seen } = await viewSeen($, on)
  expect(seen).toEqual({ fiveHour: false, weekly: false, model: false, context: true, dollar: false })
})

test('view "hafta": a hidden window never warns early (the 5 hour run-out stays quiet), a shown one still can', { options: { gorunum: 'hafta' } }, async ($, on) => {
  const hot = JSON.stringify({
    five_hour: { utilization: 70, resets_at: iso(4 * HOUR) },
    seven_day: { utilization: 20, resets_at: iso(3 * DAY_MS) },
    limits: [
      { kind: 'session', group: 'session', percent: 70, resets_at: iso(4 * HOUR), severity: 'warning', is_active: true },
      { kind: 'weekly_all', group: 'weekly', percent: 20, resets_at: iso(3 * DAY_MS), severity: 'normal', is_active: true },
    ],
  })
  const w = world(on, RUNS_OUT, { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: hot } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(5 * MIN)
  expect(w.toasts.some(t => /Erken bitiş/.test(t))).toBe(false)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /5 saat/ })).toBeUndefined()
  await ui.unmount()
})

test('view: the model counter is hidden in the short and strip views too, in every preset but the two that show it', { options: { gorunum: 'hafta' } }, async ($, on) => {
  const w = world(on, ON_TRACK, { auth: BEARER, planFetch: url => (url.includes('/oauth/usage') ? { status: 200, text: ALL_BODY } : { status: 404 }) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(6 * SEC)
  for (const mode of ['kisa', 'şerit', 'kutu']) {
    await $.command.run({ command: 'kota', args: mode } as never)
    const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await ui.find({ text: /Fable|5 saat|\$/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('parseView: known values, anything else is "hafta"', async () => {
  expect(['hafta', 'hafta-model', 'hepsi', 'baglam'].map(parseView)).toEqual(['hafta', 'hafta-model', 'hepsi', 'baglam'])
  expect([undefined, '', 'x', 7].map(parseView)).toEqual(['hafta', 'hafta', 'hafta', 'hafta'])
  expect(isShown('five_hour', 'hafta')).toBe(false)
  expect(isShown('scoped:Fable', 'hafta')).toBe(false)
  expect(isShown('scoped:Fable', 'hafta-model')).toBe(true)
  expect(isShown('five_hour', 'hepsi')).toBe(true)
  expect(isShown('seven_day', 'baglam')).toBe(false)
})

test('0.10.1: chats share the exact count: one counting says so first, the others take its ratios and do not count again', async ($, on) => {
  const alone = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await alone.clock.advance(5 * SEC)
  expect(alone.fullCalls).toBeGreaterThan(0)
  expect(alone.store.get('calibClaim')).toMatchObject({ by: expect.stringMatching(/^kota-bandi-/) })
})

test('0.10.1: another chat is counting just now (its claim is fresh): this chat asks for no exact count of its own', async ($, on) => {
  const w = world(on, ON_TRACK, { entries: { calibClaim: { by: 'kota-bandi-baska', at: NOW }, calib: { Tools: 1.2, Other: 1.1, t: NOW - 3 * MIN } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(5 * SEC)
  expect(w.fullCalls).toBe(0)
  // its claim is over (it died): the next look counts
  await w.clock.advance(3 * MIN)
  expect(w.fullCalls).toBeGreaterThan(0)
})

// --- 0.10.2: resource guard (kaynak.ts, loop pace, rotation) ---

test('0.10.2: an idle chat reads less and less often, a sign of life puts the pace back, and a second start never doubles the timers', async ($, on) => {
  let reads = 0
  const w = world(on, ON_TRACK, {
    usageFn: () => {
      reads++
      return usage(ON_TRACK)
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const count = async (ms: number) => {
    const before = reads
    await w.clock.advance(ms)
    return reads - before
  }
  await w.clock.advance(5_000)
  const active = await count(60_000)
  // a second `session.start` (a /clear) in the same module: the timers are made afresh, never added to
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(5_000)
  const again = await count(60_000)
  expect(active).toBeGreaterThanOrEqual(12)
  expect(again).toBeLessThanOrEqual(Math.ceil(active * 1.5))
  // an hour with no sign of life: every period eight times longer
  await w.clock.advance(61 * MIN)
  const idle = await count(2 * MIN)
  expect(idle).toBeLessThanOrEqual(Math.ceil(active / 3))
  // a reply measured is a sign of life: the pace is back at once
  await $.session.measure(MEASURE)
  await w.clock.advance(5_000)
  const back = await count(60_000)
  expect(back).toBeGreaterThanOrEqual(Math.floor(active / 2))
})

test('0.10.2: a little after the opening the shared folder is rotated once (through node), the chat\'s own file and the mark stay, and the store holds no old auto compact record', async ($, on) => {
  const files: Record<string, string> = {}
  const times: Record<string, number> = {}
  for (let i = 0; i < 150; i++) {
    files[`${SHARED_DIR}/kota-bandi.chat${i}.alive`] = String(NOW)
    times[`${SHARED_DIR}/kota-bandi.chat${i}.alive`] = NOW - i * MIN
  }
  for (let i = 0; i < 50; i++) {
    files[`${SHARED_DIR}/canli${i}.json`] = JSON.stringify({ isOn: true, at: 75, t: NOW - i * HOUR })
    times[`${SHARED_DIR}/canli${i}.json`] = NOW - i * HOUR
  }
  // a month-old setting of other chats, and this chat's own, old as well
  for (let i = 0; i < 60; i++) {
    files[`${SHARED_DIR}/eski${i}.json`] = JSON.stringify({ isOn: true, at: 75, t: 0 })
    times[`${SHARED_DIR}/eski${i}.json`] = NOW - (40 + i) * 24 * HOUR
  }
  files[`${SHARED_DIR}/sohbet-1.json`] = JSON.stringify({ isOn: true, at: 75, t: NOW - 100 * 24 * HOUR })
  times[`${SHARED_DIR}/sohbet-1.json`] = NOW - 100 * 24 * HOUR
  const entries: Record<string, unknown> = { esikGecisi: 2 }
  for (let i = 0; i < 300; i++) entries[`autoCompact:chat-${i}`] = { isOn: true, at: 75, kaynak: 'varsayılan' }
  for (let i = 0; i < 50; i++) entries[`autoCompact:canli${i}`] = { isOn: false, at: 75, kaynak: 'varsayılan', olcek: 2, t: NOW - i * HOUR }
  entries['autoCompact:sohbet-1'] = { isOn: true, at: 75, kaynak: 'varsayılan' }
  const w = world(on, ON_TRACK, { files, times, entries })
  const removed: string[] = []
  let spawns = 0
  on('process.run', (_, e) => {
    spawns++
    for (const p of e.argv.slice(3)) {
      removed.push(p)
      delete w.files[p]
    }

    return { value: { exitCode: 0, stdout: String(e.argv.length - 3), stderr: '' } } as never
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(spawns).toBe(0)
  await w.clock.advance(100_000)
  // the old beats beyond the newest 60 (nobody writes them any more), then the settings (the 60 month-old ones, never this chat's own)
  expect(removed.filter(p => p.endsWith('.alive')).length).toBe(90)
  expect(Object.keys(w.files).filter(p => p.endsWith('.alive')).length).toBe(60)
  expect(removed.some(p => p.endsWith('/sohbet-1.json') || p.endsWith('.temizlik.json'))).toBe(false)
  expect(removed.every(p => p.startsWith(`${SHARED_DIR}/`))).toBe(true)
  expect(w.files[`${SHARED_DIR}/sohbet-1.json`]).toBeDefined()
  expect(JSON.parse(w.files[`${SHARED_DIR}/.temizlik.json`]!)).toMatchObject({ removed: expect.any(Number) })
  // the records kept up to 0.12 went at the start
  expect([...w.store.keys()].filter(k => k.startsWith('autoCompact:'))).toEqual([])
  // a day later (another look), nothing is swept again before the day is out
  const before = spawns
  await w.clock.advance(2 * HOUR)
  expect(spawns).toBe(before)
})

test('0.10.2: without node the rotation leaves everything where it is and the band goes on', async ($, on) => {
  const files: Record<string, string> = {}
  const times: Record<string, number> = {}
  for (let i = 0; i < 100; i++) {
    files[`${SHARED_DIR}/kota-bandi.chat${i}.alive`] = String(NOW)
    times[`${SHARED_DIR}/kota-bandi.chat${i}.alive`] = NOW - 3 * 24 * HOUR
  }
  const w = world(on, ON_TRACK, { files, times })
  let spawns = 0
  on('process.run', () => {
    spawns++
    throw new Error('spawn node ENOENT')
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(100_000)
  expect(Object.keys(w.files).filter(p => /chat\d+\.alive$/.test(p)).length).toBe(100)
  expect(spawns).toBeLessThanOrEqual(1)
  await $.session.measure(MEASURE)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await ui.find({ text: /^%16$/ })).toBeDefined()
  await ui.unmount()
})

test('0.10.3: the exact count holds while the tools and memory stay as they were (within 2%), a change counts again', () => {
  expect(sameBasis({ Tools: 10_000, Other: 5_000 }, { Tools: 10_150, Other: 5_000 })).toBe(true)
  expect(sameBasis({ Tools: 10_000, Other: 5_000 }, { Tools: 12_000, Other: 5_000 })).toBe(false)
  expect(sameBasis({ Tools: 10_000 }, { Tools: 10_000, Other: 5_000 })).toBe(false)
  expect(sameBasis(undefined, { Tools: 0, Other: 0 })).toBe(false)
  expect(sameBasis({ Tools: 0, Other: 0 }, { Tools: 0, Other: 0 })).toBe(true)
})

test('0.10.3: the band shares its forecast for piksel-ofis (kota-tahmin.json): finite numbers only, its windows with a reset', async ($, on) => {
  const w = world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.advance(15 * SEC)
  const text = w.files[`${CONFIG}/plugins/data/claude-auto-compact/kota-tahmin.json`]
  expect(text).toBeDefined()
  const v = JSON.parse(text!) as { at: number; list: Array<Record<string, unknown>> }
  expect(typeof v.at).toBe('number')
  expect(v.list.length).toBeGreaterThan(0)
  for (const f of v.list) {
    expect(['ok', 'out']).toContain(f.status)
    for (const k of ['percent', 'resetsAt', 'projected', 'runOutAt']) expect(Number.isFinite(f[k])).toBe(true)
  }
})

// --- 0.15: the desktop's box beside the message box, and what the pointer does ---
const BESIDE = { maxColumns: 40, floatRows: 10, floatColumns: 120, isWorking: false, view: { agentId: undefined } } as never

test('the box on the desktop leaves the band row whole and stands beside the message box; a press opens the band again', async ($, on) => {
  const w = world(on, ON_TRACK, { entries: { view: { mode: 'kutu', last: 'kisa', t: NOW - HOUR } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const [maxColumns, isFloating] of [[40, false], [12, false], [3, true], [0, true]] as const) {
    await $.command.run({ command: 'kota', args: 'kutu' } as never)
    const cell = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'BesidePrompt', props: { ...(BESIDE as object), maxColumns } as never })
    const row = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
    expect(await row.find({ key: 'boxRow' }), `${maxColumns}`).toBeUndefined()
    expect(await row.find({ type: 'Button' })).toBeUndefined()
    expect((await cell.find({ key: 'yanUst' })) !== undefined, `${maxColumns}`).toBe(isFloating)
    const face = (await cell.find({ type: 'Client' }))!.props.props as { gauges: { text: string; share: number }[]; isStacked: boolean }
    expect(face.gauges.map(g => [g.text, g.share])).toEqual([['%46', 46], ['%16', 16]])
    expect(face.isStacked, `${maxColumns}`).toBe(maxColumns === 12)
    expect((await cell.findAll({ type: 'Text', text: /^%\d+$/, in: 'yanKutu' })).map(x => x.text)).toEqual(['%46', '%16'])
    const edges = async () => (await cell.findAll({ type: 'Box', in: 'yanKutu' })).map(b => b.props.borderColor).filter(Boolean)
    expect(await edges()).toEqual(['inactive'])
    await cell.pointer({ type: 'enter', x: 2, y: 0 })
    expect(await edges()).toEqual(['claude'])
    await cell.pointer({ type: 'down', x: 2, y: 0, button: 'left' })
    expect(w.store.get('view')).toMatchObject({ mode: 'kisa', last: 'kisa' })
    expect(await row.find({ key: 'short' })).toBeDefined()
    expect(await cell.find({ type: 'Client' })).toBeUndefined()
    await cell.unmount()
    await row.unmount()
  }
})

test('under the pointer one thin line shows under the one sign: no ground lights up anywhere, and each button is its own spot', async ($, on) => {
  world(on, ON_TRACK)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const mode of ['detayli', 'kısa', 'şerit', 'kutu']) {
    await $.command.run({ command: 'kota', args: mode } as never)
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: PROPS })
      for (const type of ['Box', 'Text', 'Button'] as const)
        for (const x of await ui.findAll({ type })) {
          const p = x.props as { height?: number; hover?: { backgroundColor?: string } }
          if (p.hover?.backgroundColor) expect(p.height, `${mode} ${surface}`).toBe(0.125)
        }
      if (mode === 'kısa' || mode === 'detayli') for (const key of ['compactSpot', 'collapseSpot', 'hideSpot', 'boxSpot']) expect(await ui.find({ key }), `${mode} ${key}`).toBeDefined()
      await ui.unmount()
    }
  }
})
