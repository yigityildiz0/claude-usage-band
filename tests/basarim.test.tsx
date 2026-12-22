// How much the band does on its own, counted: a chat left alone for a minute, one left alone for a quarter
// of an hour, and a minute of a running reply. The figures are printed, so two versions can be compared.
import { expect, mock, test } from 'claude-code/testing'
import type { On, SessionUsage } from 'claude-code'

const NOW = Date.parse('2026-10-04T06:00:00Z')
const SEC = 1_000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const iso = (ms: number) => new Date(NOW + ms).toISOString()

const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 100, scroll: { offset: 0, bodyRows: 40 }, view: {} }
const CATEGORIES = [
  { name: 'System prompt', tokens: 4_000, kind: 'used' },
  { name: 'System tools', tokens: 34_000, kind: 'used' },
  { name: 'Messages', tokens: 120_000, kind: 'used' },
  { name: 'Autocompact buffer', tokens: 33_000, kind: 'buffer' },
  { name: 'Free space', tokens: 246_000, kind: 'free' },
].map(c => ({ color: 'text', isDeferred: false, ...c }))

type Counts = { uyanma: number; sayim: number; hafifOkuma: number; depoOkuma: number; depoYazma: number; dosyaOkuma: number; dosyaYazma: number; durumYazma: number; cizim: number; ayarOkuma: number }
const ZERO: Counts = { uyanma: 0, sayim: 0, hafifOkuma: 0, depoOkuma: 0, depoYazma: 0, dosyaOkuma: 0, dosyaYazma: 0, durumYazma: 0, cizim: 0, ayarOkuma: 0 }

function world(on: On) {
  const n: Counts = { ...ZERO }
  // the kit's clock, its periodic timer counted: one dispatch a period, so one count a wake-up
  const counted = ((event: string, ...rest: unknown[]) => {
    const hook = rest.pop() as (...a: unknown[]) => unknown
    const run = event === 'clock.every' ? (...a: unknown[]) => (n.uyanma++, hook(...a)) : hook
    return (on as unknown as (...a: unknown[]) => unknown)(event, ...rest, run)
  }) as unknown as On
  const clock = mock.clock(counted, { now: NOW })
  const store = new Map<string, unknown>()
  const files: Record<string, string> = {}
  const slash = (p: string) => p.replace(/\\/g, '/')
  let tokens = 158_000
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel' })
  on('store.get', (_, e) => (n.depoOkuma++, { value: store.get(e.key) }))
  on('store.set', (_, e) => (n.depoYazma++, store.set(e.key, JSON.parse(JSON.stringify(e.value))), { value: undefined }))
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', (_, e) => (store.delete(e.key), { value: undefined }))
  on('fs.read', (_, e) => (n.dosyaOkuma++, slash(e.path) in files ? { value: files[slash(e.path)]! } : { deny: 'ENOENT' }))
  on('fs.write', (_, e) => (n.dosyaYazma++, (files[slash(e.path)] = e.text), { value: undefined }))
  on('fs.list', () => ({ value: [] }))
  on('settings.read', () => (n.ayarOkuma++, { value: { enabledPlugins: { 'kota-bandi@yerel-modlar': true } } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', (_, e) => {
    if ((e as { breakdown?: string } | undefined)?.breakdown) n.sayim++
    else n.hafifOkuma++
    const value: SessionUsage = {
      startedAt: NOW - HOUR,
      context: {
        window: 1_000_000,
        tokens,
        percent: Math.round(tokens / 10_000),
        breakdown: { categories: CATEGORIES, totalTokens: tokens, maxTokens: 433_000, rawMaxTokens: 433_000, percentage: Math.round(tokens / 4_330), autoCompactThreshold: 400_000, isAutoCompactEnabled: true } as never,
      },
      rateLimits: [{ kind: 'seven_day', percentUsed: 46, resetsAt: iso(79 * HOUR) }],
    }
    return { value }
  })
  on('session.id', () => ({ value: 'sohbet-1' }))
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('command.register', () => ({ value: { command: 'kota' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  return {
    clock,
    grow: (by: number) => (tokens += by),
    /** what a stretch of time costs */
    async over(run: () => Promise<unknown>): Promise<Counts> {
      const before = { ...n }
      await run()
      return Object.fromEntries(Object.keys(ZERO).map(k => [k, n[k as keyof Counts] - before[k as keyof Counts]])) as Counts
    },
    n,
  }
}

const print = (name: string, c: Counts) => (globalThis as { console?: { log(x: string): void } }).console?.log(`BASARIM ${name} ${JSON.stringify(c)}`)

test('cost: what the band does on its own, counted', { timeoutMs: 90_000 }, async ($, on) => {
  const w = world(on)
  on('state.set', { plugin: 'kota-bandi' }, (_, e, next) => (w.n.durumYazma++, next(e)))
  // only a draw reads this one
  on('state.get', { plugin: 'kota-bandi', key: 'others' }, (_, e, next) => (w.n.cizim++, next(e)))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await w.clock.advance(50 * SEC)
  const idle = await w.over(() => w.clock.advance(MIN))
  print('bosta-1dk', idle)
  await w.clock.advance(14 * MIN)
  const long = await w.over(() => w.clock.advance(4 * MIN))
  print('uzun-bosta-4dk', long)
  await $.turn.start({ text: 'iş', turnId: 't1' })
  const busy = await w.over(async () => {
    for (let i = 0; i < 4; i++) {
      w.grow(2_000)
      await w.clock.advance(15 * SEC)
    }
  })
  print('yanit-1dk', busy)
  await ui.unmount()
  // 0.10.6, counted the same way: 81 wakes, 22 counts, 212 store and 194 file reads in the idle minute
  expect(idle.uyanma).toBeLessThanOrEqual(12)
  expect(idle.sayim).toBeLessThanOrEqual(1)
  expect(idle.depoOkuma).toBeLessThanOrEqual(70)
  expect(idle.dosyaOkuma).toBeLessThanOrEqual(25)
  // nothing changed on screen: nothing written, nothing drawn
  expect(idle.durumYazma).toBe(0)
  expect(idle.cizim).toBe(0)
  expect(long.uyanma).toBeLessThanOrEqual(48)
  expect(long.sayim).toBeLessThanOrEqual(1)
  expect(long.cizim).toBe(0)
  // a reply: one count and one draw for each growth of the total
  expect(busy.sayim).toBeLessThanOrEqual(5)
  expect(busy.cizim).toBeLessThanOrEqual(5)
})
