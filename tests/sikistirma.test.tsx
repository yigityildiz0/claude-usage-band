// The band never starts a compaction: it says where Claude compacts by itself (a notch on the context bar and a line of
// words), runs /compact only on a press, and clears away what its own auto compact of 0.12 and before had kept.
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
const CONFIG = 'C:/ev/.claude'
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 100, scroll: { offset: 0, bodyRows: 40 }, view: {} }

// the window Claude compacts in is 600k, its threshold 567k (the model's own window is 1M)
type Ctx = { used: number; isOff?: boolean; isUnsaid?: boolean }
function usageOf({ used, isOff, isUnsaid }: Ctx): SessionUsage {
  const categories = [
    { name: 'Messages', tokens: used, kind: 'used' },
    ...(isOff ? [] : [{ name: 'Autocompact buffer', tokens: 33_000, kind: 'buffer' }]),
  ].map(c => ({ color: 'text', isDeferred: false, ...c }))
  const auto = isUnsaid ? {} : isOff ? { isAutoCompactEnabled: false } : { autoCompactThreshold: 567_000, isAutoCompactEnabled: true }
  return {
    startedAt: NOW,
    context: { window: 1_000_000, tokens: used, percent: used / 10_000, breakdown: { categories, totalTokens: used, maxTokens: 600_000, rawMaxTokens: 600_000, percentage: used / 6_000, ...auto } as never },
    rateLimits: [],
  }
}

function world(on: On, ctx: Ctx, o: { entries?: Record<string, unknown>; files?: Record<string, string> } = {}) {
  const w = {
    clock: mock.clock(on, { now: NOW }),
    store: new Map(Object.entries(o.entries ?? {})),
    files: { ...(o.files ?? {}) } as Record<string, string>,
    toasts: [] as string[],
    /** every compaction and every command the mod asked for */
    compactions: 0,
    commands: [] as string[],
    ctx,
  }
  const slash = (path: string) => path.replace(/\\/g, '/')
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
  on('fs.list', (_, e) => {
    const dir = `${slash(e.path).replace(/\/$/, '')}/`
    const names = Object.keys(w.files).filter(p => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
    return { value: names.map(p => ({ name: p.slice(dir.length), kind: 'file' as const, size: w.files[p]!.length, mtimeMs: NOW, isLink: false })) }
  })
  on('settings.read', () => ({ value: { enabledPlugins: {} } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', () => ({ value: usageOf(w.ctx) }))
  on('session.id', () => ({ value: 'sohbet-1' }))
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.compact', () => {
    w.compactions += 1
    return { messages: [{ role: 'user', text: 'özet', toolUses: [] }] } as never
  })
  on('command.run', (_, e) => {
    w.commands.push(e.command)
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
const band = ($: Engine, surface: 'desktop' | 'terminal' = 'desktop', bodyColumns = 100) =>
  $.ui.mount({ plugin: 'kota-bandi', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
const turn = async ($: Engine, w: World, turnId: string) => {
  await $.turn.start({ text: 'iş', turnId })
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer' } as never)
  await w.clock.advance(30 * SEC)
}
// the notch on the desktop's bar
const notches = async (ui: Awaited<ReturnType<typeof band>>) => (await ui.findAll({ type: 'Svg' })).filter(x => /rx="1" fill="#767d8d"/.test(String(x.props.source))).length
// what /kota itself runs is not the mod asking for anything
const asked = (w: World) => w.commands.filter(c => c !== 'kota')

test('never compacts by itself: an old record switched on at 40%, the context at 95%, turns and hours pass', {}, async ($, on) => {
  const w = world(on, { used: 570_000 }, { entries: { 'autoCompact:sohbet-1': { isOn: true, at: 40, kaynak: 'elle', olcek: 2 } } })
  await open($, w)
  const ui = await band($)
  await turn($, w, 't1')
  await turn($, w, 't2')
  await w.clock.advance(30 * 60 * SEC)
  w.ctx = { used: 950_000, isUnsaid: true }
  await $.session.measure({ context: { window: 1_000_000, tokens: 950_000, percent: 95 }, rateLimits: [], changed: [] } as never)
  await w.clock.advance(30 * 60 * SEC)
  await turn($, w, 't3')
  expect(w.compactions).toBe(0)
  expect(asked(w)).toEqual([])
  expect(w.toasts).toEqual([])
  for (const key of ['auto', 'autoUp', 'autoDown', 'askNow', 'askNext']) expect(await ui.find({ key })).toBeUndefined()
  await ui.unmount()
})

test('old records and probe marks are cleared from the store at a start, a fresh probe mark and other keys stay', {}, async ($, on) => {
  const w = world(on, { used: 100_000 }, {
    entries: {
      'autoCompact:sohbet-1': { isOn: true, at: 40 },
      'autoCompact:baska': { isOn: false, at: 75 },
      [`__sonda:${NOW - 3_600_000}-abc`]: 'x',
      [`__sonda:${NOW}-baska`]: 'y',
      pace: { a: 1 },
    },
    // a fallback file of an old record: never read back into the store
    files: { [`${CONFIG}/plugins/data/kota-bandi/depo/autoCompact%3Asohbet-1.json`]: JSON.stringify({ v: { isOn: true, at: 40 } }) },
  })
  await open($, w)
  await w.clock.advance(10 * 60 * SEC)
  expect([...w.store.keys()].filter(k => k.startsWith('autoCompact:'))).toEqual([])
  expect([...w.store.keys()].filter(k => k.startsWith('__sonda:'))).toEqual([`__sonda:${NOW}-baska`])
  expect(w.store.get('pace')).toBeDefined()
})

// [the details' row, the small number of the short view and the strip], in each language
type Said = [string, string]
const STATES: [string, Ctx, Said, Said, string][] = [
  ['normal', { used: 269_000 }, ['567k · 298k yer var', '298k'], ['567k · 298k left', '298k'], 'inactive'],
  ['near', { used: 520_000 }, ['567k · 47k yer var', '47k'], ['567k · 47k left', '47k'], 'warning'],
  ['past', { used: 580_000 }, ['567k aşıldı · sıradaki yanıtta', 'sırada'], ['past 567k · next reply', 'next'], 'warning'],
  ['off', { used: 269_000, isOff: true }, ['kapalı', 'kapalı'], ['off', 'off'], 'inactive'],
  // Claude does not say: what is free is said instead
  ['not said', { used: 269_000, isUnsaid: true }, ['298k', '298k boş'], ['298k', '298k free'], 'inactive'],
]
const ALERT: Record<string, Said> = { near: ['Sıkıştırmaya 47k kaldı', '47k until compaction'], past: ['Sıradaki yanıtta sıkıştırılır', 'Compacts on the next reply'] }

for (const [name, ctx, tr, en, color] of STATES) {
  test(`where Claude compacts (${name}): said in Turkish and English, the notch on the bar`, {}, async ($, on) => {
    const w = world(on, ctx)
    await open($, w)
    const hasNotch = name !== 'off' && name !== 'not said'
    for (const [i, [lang, words]] of ([['tr', tr], ['en', en]] as const).entries()) {
      await $.command.run({ command: 'kota', args: `dil ${lang}` } as never)
      for (const mode of ['ayrıntılı', 'kısa', 'şerit', 'kutu']) {
        await $.command.run({ command: 'kota', args: mode } as never)
        const ui = await band($, 'desktop', 130)
        const at = `${lang} ${mode}`
        if (mode !== 'kutu') {
          const want = words[mode === 'ayrıntılı' ? 0 : 1]
          const line = (await ui.findAll({ type: 'Text' })).find(x => x.text === want)
          expect(line, at).toBeDefined()
          expect(line!.props.color, at).toBe(color)
        }
        // the phrase stands in the short view, only while it is needed
        if (mode === 'kısa') for (const [state, said] of Object.entries(ALERT)) expect((await ui.find({ type: 'Text', text: said[i]! })) !== undefined && state === name, `${at} ${state}`).toBe(state === name)
        // full is what Claude calls full: amber near its threshold, whatever the share
        if (hasNotch) expect((await ui.find({ type: 'Text', text: /^%?\d+%?$/, }))!.props.color, at).not.toBe('error')
        // the strip and the box have no bar
        if (mode === 'ayrıntılı' || mode === 'kısa') {
          expect(await notches(ui), at).toBe(hasNotch ? 1 : 0)
          const term = await band($, 'terminal', 130)
          expect((await term.find({ type: 'Text', text: '┃' })) !== undefined, `${at} terminal`).toBe(hasNotch)
          await term.unmount()
        }
        await ui.unmount()
      }
    }
    expect(asked(w)).toEqual([])
    expect(w.compactions).toBe(0)
  })
}

test('where Claude compacts: the small number goes before the bar gets too short', {}, async ($, on) => {
  const w = world(on, { used: 269_000 })
  await open($, w)
  await $.command.run({ command: 'kota', args: 'kısa' } as never)
  const seen = async (cols: number) => {
    const ui = await band($, 'terminal', cols)
    const found = (await ui.findAll({ type: 'Text', text: /298k/ })).map(x => x.text)
    await ui.unmount()
    return found
  }
  expect(await seen(100)).toEqual(['298k'])
  expect(await seen(50)).toEqual(['298k'])
  expect(await seen(24)).toEqual([])
})

test('the room is said once: no free figure beside it, near the threshold and past it too', {}, async ($, on) => {
  const w = world(on, { used: 530_000 })
  await open($, w)
  await $.command.run({ command: 'kota', args: 'ayrıntılı' } as never)
  for (const used of [530_000, 575_000]) {
    w.ctx = { used }
    await $.session.measure({ context: { window: 1_000_000, tokens: used, percent: used / 10_000 }, rateLimits: [], changed: [] } as never)
    await w.clock.advance(10 * SEC)
    const ui = await band($)
    expect(await ui.find({ type: 'Text', text: used === 530_000 ? /37k yer var/ : /567k aşıldı/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /boş/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('the Compact button still compacts, and the compaction is noted', {}, async ($, on) => {
  const w = world(on, { used: 400_000 })
  await open($, w)
  const ui = await band($)
  await ui.press({ key: 'compact' })
  await w.clock.advance(SEC)
  expect(asked(w)).toEqual(['compact'])
  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'iş', toolUses: [] }] } as never)
  await w.clock.advance(5 * SEC)
  expect(await ui.find({ type: 'Text', text: /^\d\d:\d\d · elle/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'compact' })).toMatchObject({ props: { label: 'Sohbeti şimdi sıkıştır' } })
  await ui.unmount()
})
