// userConfig `otoEsik`: the auto compact % of a chat where no person chose one. It fires only as a turn ends, a
// person's switch or % press always stands over it, and at 0 the band behaves as without it.
import { expect, mock, test as baseTest, type Engine } from 'claude-code/testing'
import type { On, SessionUsage } from 'claude-code'

const test = ((name: string, options: object, fn: unknown) =>
  (baseTest as unknown as (n: string, o: unknown, f: unknown) => void)(name, { timeoutMs: 45_000, options }, fn)) as (
  name: string,
  options: object,
  fn: ($: Engine, on: On) => Promise<void>,
) => void

const NOW = Date.parse('2026-10-04T06:00:00Z')
const SEC = 1_000
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 100, scroll: { offset: 0, bodyRows: 40 }, view: {} }
const KEY = 'autoCompact:sohbet-1'

// `window`: the one Claude compacts in; the model's stays 1M
type Ctx = { percent: number; compactAt?: number; window?: number; isBlank?: boolean }

function usageOf({ percent, compactAt, window = 1_000_000, isBlank }: Ctx): SessionUsage {
  const categories = [{ name: 'Messages', tokens: percent * 10_000, kind: 'used', color: 'text', isDeferred: false }]
  const auto = compactAt ? { autoCompactThreshold: compactAt, isAutoCompactEnabled: true } : { isAutoCompactEnabled: false }
  return {
    startedAt: NOW,
    context: { window: 1_000_000, ...(isBlank ? {} : { tokens: percent * 10_000, percent }), breakdown: { categories, totalTokens: percent * 10_000, maxTokens: window, rawMaxTokens: window, percentage: percent, ...auto } as never },
    rateLimits: [],
  }
}

function world(on: On, ctx: Ctx, entries: Record<string, unknown> = {}) {
  const w = { clock: mock.clock(on, { now: NOW }), store: new Map(Object.entries(entries)), files: {} as Record<string, string>, toasts: [] as string[], compactions: 0, ctx }
  const slash = (path: string) => path.replace(/\\/g, '/')
  const summary = () => {
    w.compactions += 1
    return { messages: [{ role: 'user', text: 'özet', toolUses: [] }] } as never
  }
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel' })
  on('store.get', (_, e) => ({ value: w.store.get(e.key) as never }))
  on('store.set', (_, e) => {
    w.store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined as never }
  })
  on('store.keys', () => ({ value: [...w.store.keys()] }))
  on('store.delete', (_, e) => {
    w.store.delete(e.key)
    return { value: undefined as never }
  })
  on('fs.read', (_, e) => (slash(e.path) in w.files ? { value: w.files[slash(e.path)]! } : { deny: 'ENOENT' }))
  on('fs.write', (_, e) => {
    w.files[slash(e.path)] = e.text
    return { value: undefined as never }
  })
  on('fs.list', () => ({ value: [] }))
  on('settings.read', () => ({ value: { enabledPlugins: {} } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', () => ({ value: usageOf(w.ctx) }))
  on('session.id', () => ({ value: 'sohbet-1' }))
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.compact', () => summary())
  on('command.run', () => {
    w.compactions += 1
    return { text: '' } as never
  })
  on('command.register', () => ({ value: { command: 'kota' } }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', (_, e) => {
    w.toasts.push(e.text)
    return { value: undefined }
  })
  return w
}
type World = ReturnType<typeof world>

const open = async ($: Engine, w: World) => {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  await w.clock.advance(5 * SEC)
}
const band = ($: Engine) => $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
const endOf = (turnId: string, agentId?: string) => ({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer', ...(agentId ? { agentId } : {}) }) as never
const turn = async ($: Engine, w: World, turnId: string) => {
  await $.turn.start({ text: 'iş', turnId })
  await $.turn.complete(endOf(turnId))
  await w.clock.advance(30 * SEC)
}

// Claude's own threshold at 92% of the window
const AT_92 = 920_000

test('otoEsik: a new chat compacts at the default % once a turn ends, shows it, and writes no record', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 80, compactAt: AT_92 })
  await open($, w)
  const ui = await band($)
  expect(await ui.find({ type: 'Text', text: '%75' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Claude %92' })).toBeUndefined()
  // idle past the % : nothing until a turn has ended
  await w.clock.advance(10 * 60 * SEC)
  expect(w.compactions).toBe(0)
  await turn($, w, 't1')
  expect(w.compactions).toBe(1)
  expect(w.toasts.some(t => /otomatik sıkıştırılıyor/.test(t))).toBe(true)
  expect(w.store.get(KEY)).toBeUndefined()
  await ui.unmount()
})

test('otoEsik: under the default % nothing is compacted', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 74, compactAt: AT_92 })
  await open($, w)
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
})

test('otoEsik: never mid-turn, and never at the end of a subagent’s turn', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 40, compactAt: AT_92 })
  await open($, w)
  const ui = await band($)
  await $.turn.start({ text: 'iş', turnId: 't1' })
  w.ctx = { percent: 80, compactAt: AT_92 }
  await $.session.measure({ context: { window: 1_000_000, tokens: 800_000, percent: 80 }, rateLimits: [], changed: [] } as never)
  await w.clock.advance(5 * 60 * SEC)
  await $.turn.complete(endOf('alt', 'ajan-1'))
  await w.clock.advance(30 * SEC)
  expect(w.compactions).toBe(0)
  await $.turn.complete(endOf('t1'))
  await w.clock.advance(30 * SEC)
  expect(w.compactions).toBe(1)
  await ui.unmount()
})

test('otoEsik: the switch turned off in this chat stands over the default', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 40, compactAt: AT_92 })
  await open($, w)
  const ui = await band($)
  await ui.press({ key: 'auto' })
  w.ctx = { percent: 80, compactAt: AT_92 }
  await w.clock.advance(5 * SEC)
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
  expect(w.store.get(KEY)).toMatchObject({ isOn: false })
  await ui.unmount()
})

test('otoEsik: a chat reopened with the switch off stays off', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 80, compactAt: AT_92 }, { [KEY]: { isOn: false, at: 75, kaynak: 'varsayılan', olcek: 2 } })
  await open($, w)
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
})

test('otoEsik: a chat’s own % stands over the default, a higher one too', { otoEsik: 60 }, async ($, on) => {
  const w = world(on, { percent: 70, compactAt: AT_92 }, { [KEY]: { isOn: true, at: 85, kaynak: 'elle', olcek: 2 } })
  await open($, w)
  const ui = await band($)
  expect(await ui.find({ type: 'Text', text: '%85' })).toBeDefined()
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
  await ui.unmount()
})

test('otoEsik: a − press steps from the default and becomes the chat’s own', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 40, compactAt: AT_92 })
  await open($, w)
  const ui = await band($)
  await ui.press({ key: 'autoDown' })
  expect(await ui.find({ type: 'Text', text: '%70' })).toBeDefined()
  expect(w.store.get(KEY)).toMatchObject({ isOn: true, at: 70, kaynak: 'elle' })
  await ui.unmount()
})

test('otoEsik: + up to Claude’s threshold follows Claude, not the default again', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 40, compactAt: AT_92 })
  await open($, w)
  const ui = await band($)
  for (let i = 0; i < 4; i++) await ui.press({ key: 'autoUp' })
  expect(await ui.find({ type: 'Text', text: 'Claude %92' })).toBeDefined()
  expect(w.store.get(KEY)).toMatchObject({ isOn: true, at: null, kaynak: 'elle' })
  w.ctx = { percent: 80, compactAt: AT_92 }
  await w.clock.advance(5 * SEC)
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
  await ui.unmount()
})

test('otoEsik: a chat reopened after that press still follows Claude', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 80, compactAt: AT_92 }, { [KEY]: { isOn: true, at: null, kaynak: 'elle', olcek: 2 } })
  await open($, w)
  const ui = await band($)
  expect(await ui.find({ type: 'Text', text: 'Claude %92' })).toBeDefined()
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
  await ui.unmount()
})

test('otoEsik: Claude’s own threshold under the default still comes first, with its backup', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 40, compactAt: 367_000 })
  await open($, w)
  const ui = await band($)
  expect(await ui.find({ type: 'Text', text: 'Claude %37' })).toBeDefined()
  await turn($, w, 't1')
  expect(w.compactions).toBe(0)
  w.ctx = { percent: 55, compactAt: 367_000 }
  await w.clock.advance(5 * SEC)
  await turn($, w, 't2')
  expect(w.compactions).toBe(1)
  expect(w.toasts.some(t => /Claude gecikti/.test(t))).toBe(true)
  await ui.unmount()
})

test('otoEsik: where Claude names no threshold the default stands, at a turn’s end only', { otoEsik: 60 }, async ($, on) => {
  const w = world(on, { percent: 65 })
  await open($, w)
  await w.clock.advance(10 * 60 * SEC)
  expect(w.compactions).toBe(0)
  await turn($, w, 't1')
  expect(w.compactions).toBe(1)
})

for (const [name, options] of [['unset', {}], ['0', { otoEsik: 0 }], ['under 15', { otoEsik: 10 }], ['past 95', { otoEsik: 99 }]] as const) {
  test(`otoEsik ${name}: the band follows Claude as before`, options, async ($, on) => {
    const w = world(on, { percent: 80, compactAt: AT_92 })
    await open($, w)
    const ui = await band($)
    expect(await ui.find({ type: 'Text', text: 'Claude %92' })).toBeDefined()
    expect((await ui.find({ type: 'Button', key: 'autoUp' }))!.props.dimColor).toBe(true)
    await turn($, w, 't1')
    expect(w.compactions).toBe(0)
    expect(w.store.get(KEY)).toBeUndefined()
    await ui.unmount()
  })
}

// an older press past Claude's threshold (a % of the model's window) is a choice too
test('otoEsik: an old % that comes out past Claude’s threshold follows Claude, not the default', { otoEsik: 75 }, async ($, on) => {
  // 60% of 1M is 600k: past a 433k window
  const w = world(on, { percent: 40, compactAt: 397_000, window: 433_000 }, { [KEY]: { isOn: true, at: 60, kaynak: 'elle' } })
  await open($, w)
  expect(w.store.get(KEY)).toMatchObject({ isOn: true, at: null, kaynak: 'elle', olcek: 2 })
})

// The fixed load (tools, skills, instructions) may leave a chat at or past the default % right after a compaction:
// compacting again frees nothing, so the default waits for new context on top of what that compaction left
test('otoEsik: a compaction that left the chat past the default % is not repeated at every turn end', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 80, compactAt: AT_92 })
  await open($, w)
  await turn($, w, 't1')
  expect(w.compactions).toBe(1)
  // the engine blanks the total until the next reply, which finds the chat still at 76%
  w.ctx = { percent: 76, compactAt: AT_92, isBlank: true }
  await w.clock.advance(60 * SEC)
  w.ctx = { percent: 76, compactAt: AT_92 }
  for (const id of ['t2', 't3', 't4']) {
    await w.clock.advance(10 * 60 * SEC)
    await turn($, w, id)
  }
  expect(w.compactions).toBe(1)
  // 15 points of new context: worth compacting again
  w.ctx = { percent: 91, compactAt: AT_92 }
  await w.clock.advance(10 * 60 * SEC)
  await turn($, w, 't5')
  expect(w.compactions).toBe(2)
})

test('otoEsik: a turn the person interrupted is not followed by a compaction', { otoEsik: 75 }, async ($, on) => {
  const w = world(on, { percent: 80, compactAt: AT_92 })
  await open($, w)
  await $.turn.start({ text: 'iş', turnId: 't1' })
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: true, turnId: 't1', reason: 'aborted' } as never)
  await w.clock.advance(10 * 60 * SEC)
  expect(w.compactions).toBe(0)
  await turn($, w, 't2')
  expect(w.compactions).toBe(1)
})
