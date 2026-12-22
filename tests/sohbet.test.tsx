// What a conversation swapped beneath the mod, a broken store and missing figures come to: the band never stays on
// "reading", keeps what a person set, and says what it does not know.
import { expect, mock, test as baseTest, type Engine } from 'claude-code/testing'
import type { On, SessionUsage } from 'claude-code'

const test = ((name: string, options: object, fn: unknown) =>
  (baseTest as unknown as (n: string, o: unknown, f: unknown) => void)(name, { timeoutMs: 45_000, options: { gorunum: 'hepsi', ...options } }, fn)) as (
  name: string,
  options: object,
  fn: ($: Engine, on: On) => Promise<void>,
) => void

const NOW = Date.parse('2026-10-04T06:00:00Z')
const CONFIG = 'C:/ev/.claude'
const STORE = `${CONFIG}/plugins/store/kota-bandi_yerel-0a1b2c.json`
const DATA = `${CONFIG}/plugins/data/kota-bandi`
const HANGS = 'cevap yok'
const NUL = '\0'.repeat(5_361)
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 100, scroll: { offset: 0, bodyRows: 40 }, view: {} }

type Ctx = { window?: number; tokens?: number; percent?: number; messages?: number; compactAt?: number }
function usageOf({ window = 1_000_000, tokens, percent, messages = 400, compactAt }: Ctx): SessionUsage {
  const categories = [
    { name: 'System tools', tokens: 13_000, kind: 'used' },
    { name: 'System prompt', tokens: 4_000, kind: 'used' },
    { name: 'Messages', tokens: messages, kind: 'used' },
  ].map(c => ({ color: 'text', isDeferred: false, ...c }))
  return {
    startedAt: NOW,
    context: { window, ...(tokens !== undefined ? { tokens } : {}), ...(percent !== undefined ? { percent } : {}), breakdown: { categories, totalTokens: 17_000 + messages, maxTokens: window, rawMaxTokens: window, percentage: 2, ...(compactAt ? { autoCompactThreshold: compactAt, isAutoCompactEnabled: true } : {}) } as never },
    rateLimits: [],
  } as SessionUsage
}

// The engine beneath the mod: the store is a file read afresh at every call, the state belongs to the conversation
function engine(on: On, o: { files?: Record<string, string>; age?: number; usage?: () => unknown; onStat?: (path: string) => void } = {}) {
  const w = {
    clock: mock.clock(on, { now: NOW }),
    files: { [STORE]: '{}', ...(o.files ?? {}) } as Record<string, string>,
    times: {} as Record<string, number>,
    versions: {} as Record<string, number>,
    state: new Map<string, { value: unknown; version: number }>(),
    toasts: [] as string[],
    chat: 'sohbet-1',
    model: 'model-a',
    storeWrites: 0,
    isStateDown: false,
    passed: 0,
    ctx: {} as Ctx,
    swap(chat: string, ctx: Ctx) {
      w.state.clear()
      w.chat = chat
      w.ctx = ctx
    },
    store(): Record<string, unknown> {
      return JSON.parse(w.files[STORE]!) as Record<string, unknown>
    },
  }
  const now = () => NOW + w.passed
  const slash = (path: string) => path.replace(/\\/g, '/')
  const held = (): Record<string, unknown> | undefined => {
    try {
      return JSON.parse(w.files[STORE]!) as Record<string, unknown>
    } catch {
      return undefined
    }
  }
  const put = (path: string, text: string) => {
    w.files[path] = text
    w.times[path] = now()
    w.versions[path] = (w.versions[path] ?? 1) + 1
  }
  mock.env(on, { USERPROFILE: 'C:/ev', LOCALAPPDATA: 'C:/yerel' })
  on('state.get', (_, e) => (w.isStateDown ? { deny: 'okunamadı' } : { value: (w.state.get(e.key) ?? { value: undefined, version: 0 }) as never }))
  on('state.set', (_, e) => {
    const version = (w.state.get(e.key)?.version ?? 0) + 1
    w.state.set(e.key, { value: e.value, version })
    return { value: { isSet: true, version } as never }
  })
  on('store.get', (_, e) => ({ value: held()?.[e.key] as never }))
  on('store.set', (_, e) => {
    const all = held()
    if (!all) return { deny: 'depo okunamadı' }
    put(STORE, JSON.stringify({ ...all, [e.key]: e.value }))
    return { value: undefined as never }
  })
  on('store.delete', (_, e) => {
    const all = held()
    if (!all) return { deny: 'depo okunamadı' }
    delete all[e.key]
    put(STORE, JSON.stringify(all))
    return { value: undefined as never }
  })
  on('store.keys', () => ({ value: Object.keys(held() ?? {}) }))
  on('fs.read', (_, e) => (slash(e.path) in w.files ? { value: w.files[slash(e.path)]! } : { deny: 'ENOENT' }))
  on('fs.stat', (_, e) => {
    const p = slash(e.path)
    const answer = p in w.files ? { value: { kind: 'file' as const, size: w.files[p]!.length, mtimeMs: w.times[p] ?? NOW - (o.age ?? 3_600_000), isLink: false, version: w.versions[p] ?? 1 } } : { deny: 'ENOENT' }
    o.onStat?.(p)
    return answer
  })
  on('fs.write', (_, e) => {
    const p = slash(e.path)
    const want = (e as { ifVersion?: number }).ifVersion
    if (want !== undefined && want !== (p in w.files ? (w.versions[p] ?? 1) : 0)) return { value: { isSet: false, version: w.versions[p] ?? 1 } as never }
    if (p === STORE) w.storeWrites += 1
    put(p, e.text)
    return { value: (want !== undefined ? { isSet: true, version: w.versions[p] } : undefined) as never }
  })
  on('fs.list', (_, e) => {
    const dir = `${slash(e.path).replace(/\/$/, '')}/`
    const names = Object.keys(w.files).filter(p => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
    return { value: names.map(p => ({ name: p.slice(dir.length), kind: 'file' as const, size: w.files[p]!.length, mtimeMs: w.times[p] ?? NOW - (o.age ?? 3_600_000), isLink: false })) }
  })
  on('settings.read', () => ({ value: { enabledPlugins: {} } as never }))
  on('http.fetch', () => ({ deny: 'ECONNREFUSED' }))
  on('session.usage', () => {
    if (!o.usage) return { value: usageOf(w.ctx) }
    const u = o.usage()
    if (u === HANGS) return new Promise<never>(() => {})
    return u === undefined ? { deny: 'okunamadı' } : { value: u as never }
  })
  on('session.id', () => ({ value: w.chat }))
  on('session.model', () => ({ value: w.model }))
  on('session.compact', () => ({ messages: [{ role: 'user', text: 'özet', toolUses: [] }] }) as never)
  on('session.authorize', () => ({ value: null as never }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'kota' } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [{ type: 'Text', props: {}, children: ['MOTOR'] }] }) as never)
  on('ui.status', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }) as never)
  on('ui.toast', (_, e) => {
    w.toasts.push(e.text)
    return { value: undefined }
  })
  return w
}
type World = ReturnType<typeof engine>
const pass = async (w: World, ms: number) => {
  w.passed += ms
  await w.clock.advance(ms)
}
const open = ($: Engine) => $.session.start({ cwd: 'C:/ev', source: 'startup' } as never)

/** All the band's texts, as one line. */
async function texts($: Engine): Promise<string> {
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const all = (await ui.findAll({ type: 'Text' })).map(t => t.text)
  await ui.unmount()
  return all.join(' | ')
}

test('/clear: the same figures as before are written again, never left on "reading" (the lock)', {}, async ($, on) => {
  const w = engine(on)
  await open($)
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%2 doldu/)

  // the new conversation reads just as the old one did: nothing "seen" changed, and the state is empty
  w.swap('sohbet-2', {})
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%2 doldu/)
})

test('/clear in a chat idle for an hour: the new context is on the band within 5 seconds', {}, async ($, on) => {
  const w = engine(on)
  w.ctx = { tokens: 420_000, percent: 42 }
  await open($)
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%42 doldu/)
  for (let i = 0; i < 12; i++) await pass(w, 5 * 60_000)

  w.swap('sohbet-2', {})
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%2 doldu/)
})

test('/clear keeps what a person set: the view, the language, auto compact and its %', {}, async ($, on) => {
  const w = engine(on)
  w.ctx = { tokens: 100_000, percent: 10, compactAt: 967_000 }
  await open($)
  await $.command.run({ command: 'kota', args: 'lang en' } as never)
  await $.command.run({ command: 'kota', args: 'short' } as never)
  const ui = await $.ui.mount({ plugin: 'kota-bandi', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  await ui.press({ key: 'autoDown' })
  await ui.unmount()
  const was = w.state.get('autoCompact')?.value
  expect(was).toMatchObject({ isOn: true, at: 95, isOwn: true })

  w.swap('sohbet-2', { compactAt: 967_000 })
  await pass(w, 5_000)
  expect(w.state.get('autoCompact')?.value).toMatchObject({ isOn: true, at: 95, isOwn: true })
  expect(w.state.get('view')?.value).toMatchObject({ mode: 'kisa' })
  expect(w.state.get('lang')?.value).toBe('en')
  expect(w.store()['autoCompact:sohbet-2']).toMatchObject({ isOn: true, at: 95, kaynak: 'elle' })
})

test('/clear with auto compact on and untouched never keeps it as switched off', {}, async ($, on) => {
  const w = engine(on)
  await open($)
  w.swap('sohbet-2', {})
  await pass(w, 5_000)
  expect(w.state.get('autoCompact')?.value).toMatchObject({ isOn: true })
  expect(w.store()['autoCompact:sohbet-2']).toBeUndefined()
})

test('/clear with the band hidden: it stays hidden', {}, async ($, on) => {
  const w = engine(on)
  await open($)
  await $.command.run({ command: 'kota', args: 'kapat' } as never)
  w.swap('sohbet-2', {})
  // the draw that comes with the swap, before anything is put back
  expect(await texts($)).toBe('MOTOR')
  await pass(w, 5_000)
  expect(await texts($)).toBe('MOTOR')
})

test('a reopened chat whose state the engine started over after the set-up is read again', {}, async ($, on) => {
  const w = engine(on)
  w.ctx = { tokens: 420_000, percent: 42 }
  await open($)
  // the same chat, the same figures: only the state is gone
  w.swap('sohbet-1', { tokens: 420_000, percent: 42 })
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%42 doldu/)
})

test('another model in an idle chat: the % is of the new window within 5 seconds', {}, async ($, on) => {
  const w = engine(on)
  w.ctx = { tokens: 100_000, percent: 10 }
  await open($)
  for (let i = 0; i < 4; i++) await pass(w, 5 * 60_000)
  w.model = 'model-b'
  w.ctx = { window: 200_000, tokens: 100_000, percent: 50 }
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/200k.*%50 doldu/)
})

test('a compaction in a long idle chat: the context after it within 5 seconds', {}, async ($, on) => {
  const w = engine(on)
  w.ctx = { tokens: 900_000, percent: 90 }
  await open($)
  for (let i = 0; i < 4; i++) await pass(w, 5 * 60_000)
  // Claude's own, or a typed /compact: heard as an event, whoever starts it
  await $.session.compact({ trigger: 'manual' } as never)
  w.ctx = { messages: 33_000 }
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%5 doldu/)
})

for (const [name, broken] of [['full of NUL bytes', NUL], ['cut half way', '{"view":{"mode":"ki'], ['empty', '']] as const) {
  test(`store: a file ${name} is set aside and written anew from the fallback files`, {}, async ($, on) => {
    const w = engine(on, {
      files: {
        [STORE]: broken,
        [`${DATA}/depo/view.json`]: JSON.stringify({ v: { mode: 'kisa', last: 'kisa', t: NOW - 60_000 } }),
        [`${STORE}.tmp.0837c598`]: JSON.stringify({ 'autoCompact:eski': { isOn: false, at: 60 }, view: { mode: 'serit', last: 'kisa', t: 1 } }),
      },
    })
    await open($)
    // the fallback files over the older draft, and the store works again
    expect(w.store()).toMatchObject({ view: { mode: 'kisa' }, 'autoCompact:eski': { isOn: false, at: 60 } })
    expect(w.state.get('view')?.value).toMatchObject({ mode: 'kisa' })
    // the broken file is kept as it was
    const aside = Object.keys(w.files).filter(p => p.startsWith(`${DATA}/bozuk/`))
    expect(aside.length).toBe(1)
    expect(w.files[aside[0]!]).toBe(broken)
    expect(w.toasts.filter(t => /onarıldı/.test(t)).length).toBe(1)
    expect(w.toasts.some(t => /deposu bozuk;/.test(t))).toBe(false)
    await $.command.run({ command: 'kota', args: 'serit' } as never)
    expect(w.store()).toMatchObject({ view: { mode: 'serit' } })
  })
}

test('store: one broken in the middle of a chat is mended without a restart, a file just written is left a moment', {}, async ($, on) => {
  const w = engine(on)
  await open($)
  await pass(w, 5_000)
  w.files[STORE] = NUL
  w.times[STORE] = NOW + w.passed
  await $.command.run({ command: 'kota', args: 'kisa' } as never)
  await pass(w, 1)
  expect(w.files[STORE]).toBe(NUL)
  await pass(w, 5_000)
  expect(w.store()).toMatchObject({ view: { mode: 'kisa' } })
})

test('store: another chat mending it first is not written over', {}, async ($, on) => {
  // the other chat's write lands between this chat's look and its own write
  const w: World = engine(on, {
    files: { [STORE]: NUL },
    onStat: p => {
      if (p === STORE && w.files[STORE] === NUL) w.versions[STORE] = 7
    },
  })
  await open($)
  expect(w.storeWrites).toBe(0)
  w.files[STORE] = JSON.stringify({ view: { mode: 'serit', last: 'kisa', t: NOW } })
  await pass(w, 5_000)
  await pass(w, 60_000)
  expect(w.storeWrites).toBe(0)
  expect(w.store()).toMatchObject({ view: { mode: 'serit' } })
})

test('store: a fallback file never overwrites a newer choice in a store another chat mended', {}, async ($, on) => {
  const w = engine(on, { files: { [STORE]: NUL, [`${DATA}/depo/view.json`]: JSON.stringify({ v: { mode: 'kisa', last: 'kisa', t: NOW - 60_000 } }) }, age: 0 })
  await open($)
  w.files[STORE] = JSON.stringify({ view: { mode: 'serit', last: 'kisa', t: NOW + 1 } })
  await pass(w, 60_000)
  await pass(w, 60_000)
  expect(w.store()).toMatchObject({ view: { mode: 'serit' } })
})

test('missing: a usage read that fails still draws the band, says what is missing, and heals by itself', {}, async ($, on) => {
  let isDown = true
  const w = engine(on, { usage: () => (isDown ? undefined : usageOf({ tokens: 420_000, percent: 42 })) })
  await open($)
  await pass(w, 5_000)
  const down = await texts($)
  expect(down).not.toMatch(/okunuyor/)
  expect(down).toMatch(/henüz okunamadı/)
  expect(down).not.toMatch(/%0/)
  isDown = false
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/%42 doldu/)
})

test('missing: a usage read that never answers is given up, and the next one is taken', {}, async ($, on) => {
  let answer: unknown = HANGS
  const w = engine(on, { usage: () => answer })
  const opening = open($)
  for (let i = 0; i < 4; i++) await pass(w, 5_000)
  await opening
  expect(await texts($)).toMatch(/henüz okunamadı/)
  answer = usageOf({ tokens: 420_000, percent: 42 })
  for (let i = 0; i < 3; i++) await pass(w, 5_000)
  expect(await texts($)).toMatch(/%42 doldu/)
})

test('missing: null fields (no 5 hour window, no context, no breakdown) are read as not known', {}, async ($, on) => {
  let answer: unknown = { startedAt: NOW, context: null, rateLimits: null }
  const w = engine(on, { usage: () => answer })
  await open($)
  await pass(w, 5_000)
  expect(await texts($)).toMatch(/henüz okunamadı/)
  answer = { startedAt: NOW, context: { window: 1_000_000, tokens: null, percent: null }, rateLimits: [null, { kind: 'five_hour', percentUsed: null }, { kind: 'seven_day', percentUsed: 30, resetsAt: new Date(NOW + 86_400_000).toISOString() }] }
  await pass(w, 5_000)
  const seen = await texts($)
  expect(seen).toMatch(/henüz okunamadı/)
  expect(seen).toMatch(/%30 doldu/)
})

test("disk: the fallback folder's daily sweep never takes the open chat's own file, however old", {}, async ($, on) => {
  const files: Record<string, string> = {}
  for (const chat of ['sohbet-1', 'eski']) files[`${DATA}/depo/autoCompact%3A${chat}.json`] = JSON.stringify({ v: { isOn: true, at: 60, kaynak: 'elle' } })
  const w = engine(on, { files, age: 200 * 86_400_000 })
  const removed: string[] = []
  on('process.run', (_, e) => {
    removed.push(...e.argv.slice(3))
    return { value: { exitCode: 0, stdout: String(e.argv.length - 3), stderr: '' } } as never
  })
  await open($)
  await pass(w, 100_000)
  expect(removed.some(p => p.endsWith('%3Aeski.json'))).toBe(true)
  expect(removed.some(p => p.endsWith('%3Asohbet-1.json'))).toBe(false)
})

test('words: English says "short" everywhere, a failed command answers in the band\'s language', { dil: 'en' }, async ($, on) => {
  const w = engine(on)
  await open($)
  const usage = await $.command.run({ command: 'kota', args: 'nothing' } as never)
  expect(JSON.stringify(usage)).toMatch(/\/kota short/)
  expect(JSON.stringify(usage)).not.toMatch(/compact/)
  w.isStateDown = true
  expect(JSON.stringify(await $.command.run({ command: 'kota', args: 'short' } as never))).toMatch(/could not answer/)
})

test("auto compact: an older record's default % came with the switch, not from a person; another % did", {}, async ($, on) => {
  const w = engine(on, { files: { [STORE]: JSON.stringify({ migrated: true, 'autoCompact:sohbet-1': { isOn: false, at: 75 }, 'autoCompact:sohbet-2': { isOn: true, at: 60 } }) } })
  await open($)
  expect(w.state.get('autoCompact')?.value).toEqual({ isOn: false, at: 75 })
  w.swap('sohbet-2', {})
  await pass(w, 5_000)
  expect(w.state.get('autoCompact')?.value).toMatchObject({ isOn: true, at: 60, isOwn: true })
})
