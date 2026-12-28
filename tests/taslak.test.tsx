// The app's new-chat screen draws a copy of the band with every drawing inside a Button taken out, so a button there
// shows its screen-reader name instead of its sign. The band there is its gauges alone.
import { expect, mock, test as baseTest, type Engine } from 'claude-code/testing'
import type { On, SessionUsage } from 'claude-code'

const test = ((name: string, fn: unknown) =>
  (baseTest as unknown as (n: string, o: unknown, f: unknown) => void)(name, { timeoutMs: 45_000 }, fn)) as (name: string, fn: ($: Engine, on: On) => Promise<void>) => void

const NOW = Date.parse('2026-10-04T06:00:00Z')
const HOUR = 3_600_000
// what the app asks that screen with (no `isCollapsed`, twelve rows)
const PROPS = { hasSurvey: false, isWorking: false, maxRows: 12, bodyColumns: 75, scroll: { offset: 0, bodyRows: 1 }, view: {} }

function world(on: On, mode: string) {
  const clock = mock.clock(on, { now: NOW })
  const store = new Map<string, unknown>([['view', { mode, last: 'kisa' }]])
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel' })
  on('store.get', (_, e) => ({ value: store.get(e.key) as never }))
  on('store.set', (_, e) => (store.set(e.key, JSON.parse(JSON.stringify(e.value))), { value: undefined as never }))
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', (_, e) => (store.delete(e.key), { value: undefined as never }))
  on('fs.read', () => ({ deny: 'ENOENT' }))
  on('fs.write', () => ({ value: undefined as never }))
  on('fs.list', () => ({ value: [] }))
  on('settings.read', () => ({ value: { enabledPlugins: {} } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', () => {
    const categories = [{ name: 'Messages', tokens: 110_000, kind: 'used', color: 'text', isDeferred: false }]
    const value = {
      startedAt: NOW,
      context: { window: 1_000_000, tokens: 110_000, percent: 11, breakdown: { categories, totalTokens: 110_000, maxTokens: 1_000_000, rawMaxTokens: 1_000_000, percentage: 11, autoCompactThreshold: 967_000, isAutoCompactEnabled: true } },
      rateLimits: [{ kind: 'seven_day', percentUsed: 41, resetsAt: new Date(NOW + 152 * HOUR).toISOString() }],
    }
    return { value: value as unknown as SessionUsage }
  })
  on('session.id', () => ({ value: 'taslak' }))
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'kota' } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  return clock
}

const draw = async ($: Engine, on: On, mode: string) => {
  const clock = world(on, mode)
  await $.session.start({ cwd: 'C:/ev', source: 'startup' } as never)
  await clock.advance(6_000)
  return $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', requestId: 'above-prompt-draft', props: PROPS } as never) as Promise<Awaited<ReturnType<Engine['ui']['mount']>>>
}

for (const mode of ['kisa', 'detayli', 'serit', 'kutu']) {
  test(`new-chat screen (${mode}): no button, and every sign and bar is drawn`, async ($, on) => {
    const ui = await draw($, on, mode)
    expect(await ui.findAll({ type: 'Button' })).toHaveLength(0)
    // the two signs at least (the short view has a sign and a bar for each gauge, and the two notes' signs)
    expect((await ui.findAll({ type: 'Svg' })).length).toBeGreaterThanOrEqual(mode === 'kisa' || mode === 'detayli' ? 4 : 2)
    expect(await ui.find({ type: 'Text', text: '%41' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '%11' })).toBeDefined()
  })
}

for (const [word, option] of [['5h', 'hepsi'], ['ultra', 'hafta'], ['5saat', 'hepsi']] as const) {
  test(`/kota ${word} writes the mod's own option (${option})`, async ($, on) => {
    const clock = world(on, 'kisa')
    const written: unknown[] = []
    on('config.set', (_, e) => (written.push([e.key, e.value]), { value: e.value } as never))
    await $.session.start({ cwd: 'C:/ev', source: 'startup' } as never)
    await clock.advance(6_000)
    const said = await $.command.run({ command: 'kota', args: word } as never)
    expect(written).toEqual([['kota-bandi.gorunum', option]])
    expect((said as { text: string }).text).toBeDefined()
  })
}

test('/kota 5h refused: it says where to set it by hand', async ($, on) => {
  const clock = world(on, 'kisa')
  on('config.set', () => ({ deny: 'managed' }) as never)
  await $.session.start({ cwd: 'C:/ev', source: 'startup' } as never)
  await clock.advance(6_000)
  const said = await $.command.run({ command: 'kota', args: '5h' } as never)
  expect((said as { text: string }).text).toContain('gorunum')
})
