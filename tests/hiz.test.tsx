// How soon a press shows: the view changes with what the band already holds, whatever the disk or a compaction is at.
import { expect, mock, test as baseTest, type Engine } from 'claude-code/testing'
import type { On, SessionUsage } from 'claude-code'

const test = ((name: string, fn: unknown) =>
  (baseTest as unknown as (n: string, o: unknown, f: unknown) => void)(name, { timeoutMs: 45_000 }, fn)) as (name: string, fn: ($: Engine, on: On) => Promise<void>) => void

const NOW = Date.parse('2026-10-04T06:00:00Z')
const SEC = 1_000
const HOUR = 3_600 * SEC
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 100, scroll: { offset: 0, bodyRows: 40 }, view: {} }
// an app shows a pressed button as busy when no new drawing came by then (Claude desktop, read in its code)
const BUSY_MS = 100

type World = ReturnType<typeof world>
function world(on: On, used = 46) {
  const w = {
    clock: mock.clock(on, { now: NOW }),
    store: new Map<string, unknown>(),
    used,
    /** what the disk's answer to a view waits for */
    disk: Promise.resolve() as Promise<void>,
    viewWrites: [] as string[],
    atOnce: 0,
    mostAtOnce: 0,
    usageAsks: 0,
    commands: [] as string[],
    /** what the test does while the compaction runs */
    during: async () => {},
  }
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel' })
  on('store.get', (_, e) => ({ value: w.store.get(e.key) as never }))
  on('store.set', async (_, e) => {
    if (e.key === 'view') {
      w.viewWrites.push((e.value as unknown as { mode: string }).mode)
      w.mostAtOnce = Math.max(w.mostAtOnce, ++w.atOnce)
      await w.disk
      w.atOnce -= 1
    }
    w.store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined as never }
  })
  on('store.keys', () => ({ value: [...w.store.keys()] }))
  on('store.delete', (_, e) => (w.store.delete(e.key), { value: undefined as never }))
  on('fs.read', () => ({ deny: 'ENOENT' }))
  on('fs.write', () => ({ value: undefined as never }))
  on('fs.list', () => ({ value: [] }))
  on('settings.read', () => ({ value: { enabledPlugins: {} } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', () => {
    w.usageAsks += 1
    const categories = [{ name: 'Messages', tokens: 200_000, kind: 'used', color: 'text', isDeferred: false }]
    const value = {
      startedAt: NOW,
      context: { window: 1_000_000, tokens: 200_000, percent: 20, breakdown: { categories, totalTokens: 200_000, maxTokens: 600_000, rawMaxTokens: 600_000, percentage: 33, autoCompactThreshold: 567_000, isAutoCompactEnabled: true } },
      rateLimits: [{ kind: 'seven_day', percentUsed: w.used, resetsAt: new Date(NOW + 79 * HOUR).toISOString() }],
    }
    return { value: value as unknown as SessionUsage }
  })
  on('session.id', () => ({ value: 'sohbet-1' }))
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.run', async (_, e) => {
    w.commands.push(e.command)
    await w.during()
    return { text: '' } as never
  })
  on('command.register', () => ({ value: { command: 'kota' } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  return w
}

const open = async ($: Engine, w: World) => {
  await $.session.start({ cwd: 'C:/ev', source: 'startup' } as never)
  await w.clock.advance(6 * SEC)
  return $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
}
type Ui = Awaited<ReturnType<typeof open>>
const has = async (ui: Ui, key: string) => (await ui.find({ type: 'Button', key })) !== undefined
/** Presses, and says what is drawn while no time has passed at all. */
const press = async (ui: Ui, key: string) => {
  void ui.press({ key }).catch(() => undefined)
  await Promise.resolve()
}
const until = async (check: () => Promise<boolean>) => {
  for (let i = 0; i < 400; i++) {
    if (await check()) return true
    await Promise.resolve()
  }
  return false
}

test('hız: a view changes with no time passed, one press after another, though the disk never answers', async ($, on) => {
  const w = world(on)
  const ui = await open($, w)
  w.disk = new Promise(() => {})
  const asks = w.usageAsks
  const from = w.clock.now()
  // the strip, back, the strip, back: each on its own, none behind the write of the one before
  const isDetailed = await has(ui, 'collapse')
  expect(isDetailed).toBe(true)
  for (let i = 0; i < 2; i++) {
    await press(ui, 'hide')
    expect(await until(() => has(ui, 'show'))).toBe(true)
    await press(ui, 'open')
    expect(await until(() => has(ui, 'collapse'))).toBe(true)
  }
  expect(w.clock.now() - from).toBeLessThan(BUSY_MS)
  // nothing was read for it either: the figures drawn are the ones held
  expect(w.usageAsks).toBe(asks)
})

test('hız: presses in a row never pile up at the disk, and the last choice is the one kept', async ($, on) => {
  const w = world(on)
  const ui = await open($, w)
  let free = () => {}
  w.disk = new Promise(done => (free = done))
  w.viewWrites = []
  for (const [key, next] of [['hide', 'show'], ['open', 'collapse'], ['hide', 'show'], ['open', 'collapse'], ['hide', 'show']] as const) {
    await press(ui, key)
    expect(await until(() => has(ui, next))).toBe(true)
  }
  free()
  expect(await until(async () => (w.store.get('view') as { mode?: string } | undefined)?.mode === 'serit')).toBe(true)
  expect(w.mostAtOnce).toBe(1)
  // five presses, and the ones between the first and the last were never written
  expect(w.viewWrites.length).toBeLessThanOrEqual(2)
})

test('hız: while a compaction runs the band says so and its other buttons still answer', async ($, on) => {
  const w = world(on)
  const ui = await open($, w)
  const label = async () => (await ui.find({ type: 'Button', key: 'compact' }))?.props.label
  let finish: () => void = () => undefined
  w.during = () => new Promise<void>(done => { finish = done })
  await press(ui, 'compact')
  await w.clock.advance(SEC)
  expect(await until(async () => (await label()) === 'Sıkıştırılıyor…')).toBe(true)
  await press(ui, 'hide')
  expect(await until(() => has(ui, 'show'))).toBe(true)
  await press(ui, 'open')
  expect(await until(() => has(ui, 'collapse'))).toBe(true)
  // pressed again: one compaction at a time
  await press(ui, 'compact')
  await w.clock.advance(SEC)
  finish()
  expect(await until(async () => (await label()) === 'Sohbeti şimdi sıkıştır')).toBe(true)
  expect(w.commands).toEqual(['compact'])
  expect(await label()).toBe('Sohbeti şimdi sıkıştır')
})

test('hız: the buttons that change the view read the same whatever the figures: an app repeats a press on them after it wakes a chat', async ($, on) => {
  const w = world(on)
  const ui = await open($, w)
  const seen = async (key: string) => {
    const b = (await ui.find({ type: 'Button', key }))!
    return JSON.stringify([b.props.label, b.children], (k, v) => (k === 'press' ? undefined : v))
  }
  const before = { compact: await seen('compact'), collapse: await seen('collapse'), hide: await seen('hide'), box: await seen('box') }
  await press(ui, 'hide')
  expect(await until(() => has(ui, 'open'))).toBe(true)
  const [arrow, row] = [await seen('open'), await seen('show')]
  w.used = 71
  await w.clock.advance(10 * SEC)
  await $.session.measure({} as never).catch(() => undefined)
  expect(await until(async () => (await seen('show')) !== row)).toBe(true)
  expect(await seen('open')).toBe(arrow)
  await press(ui, 'open')
  expect(await until(() => has(ui, 'collapse'))).toBe(true)
  expect({ compact: await seen('compact'), collapse: await seen('collapse'), hide: await seen('hide'), box: await seen('box') }).toEqual(before)
})
