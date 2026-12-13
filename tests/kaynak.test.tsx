// The resource guard (hooks/kaynak.ts, hooks/shared.ts): a mod's files are rotated and capped, what it keeps in
// memory is bounded, its background stretches when nobody is there. The same file runs in kota-bandi and piksel-ofis.
import type { EngineInterface } from 'claude-code'
import { expect } from 'claude-code/testing'

import {
  DAY,
  HOUR,
  MIN,
  SEC,
  capList,
  capMap,
  capRecord,
  capSet,
  healthLine,
  isSweepable,
  makeBudget,
  makeGate,
  planSweep,
  readCapped,
  removeFiles,
  resetRemoval,
  sizeText,
  stretch,
  sweep,
  sweepIfDue,
  type Entry,
  type SweepRule,
} from '../hooks/kaynak'
import { SHARED_RULES, sweepShared } from '../hooks/shared'
import { test } from './zaman'

const NOW = Date.UTC(2026, 11, 6, 12, 0, 0)
const entry = (name: string, ageMs: number, size = 40): Entry => ({ name, size, mtimeMs: NOW - ageMs })

test('memory: a map, a set, a list and a record never grow past their ceiling, whatever is put in (10 000 entries)', () => {
  const map = new Map<string, number>()
  const set = new Set<number>()
  const list: number[] = []
  const record: Record<string, number> = {}
  for (let i = 0; i < 10_000; i++) {
    map.set(`k${i}`, i)
    capMap(map, 600)
    set.add(i)
    capSet(set, 200)
    list.push(i)
    capList(list, 90)
    record[`c${i}`] = i
    capRecord(record, 100)
  }
  expect(map.size).toBe(600)
  expect(set.size).toBe(200)
  expect(list.length).toBe(90)
  expect(Object.keys(record).length).toBe(100)
  // the newest stay, the oldest go
  expect(map.has('k9999')).toBe(true)
  expect(map.has('k0')).toBe(false)
  expect(list[list.length - 1]).toBe(9_999)
  expect(record.c9999).toBe(9_999)
  expect(record.c0).toBeUndefined()
  // a ceiling of 0 empties, a wild one changes nothing
  capMap(map, 0)
  expect(map.size).toBe(0)
  const few = new Map([['a', 1]])
  capMap(few, 5)
  expect(few.size).toBe(1)
})

test('cpu: the background runs at its own pace while the chat is used, then 2, 4 and 8 times slower; hidden is never faster than 4', () => {
  expect(stretch(0)).toBe(1)
  expect(stretch(119 * SEC)).toBe(1)
  expect(stretch(2 * MIN)).toBe(2)
  expect(stretch(10 * MIN)).toBe(4)
  expect(stretch(HOUR)).toBe(8)
  expect(stretch(5 * DAY)).toBe(8)
  expect(stretch(0, true)).toBe(4)
  expect(stretch(HOUR, true)).toBe(8)
  // a nonsense idle time (NaN, negative, infinite) is no reason to run slowly or to fail
  expect(stretch(Number.NaN)).toBe(1)
  expect(stretch(-5)).toBe(1)
  expect(stretch(Number.POSITIVE_INFINITY)).toBe(8)
})

test('cpu: the gate lets a job run once per period (x the stretch, up to its own ceiling) and books each run', () => {
  const gate = makeGate({ fast: 1000, capped: [3000, 2] })
  // active: every tick on the period (a tick a hair early is still on time)
  let ran = 0
  for (let t = 0; t < 60_000; t += 1000) if (gate.due('fast', t + ((t / 1000) % 2 === 0 ? 0 : -50), 0)) ran++
  expect(ran).toBe(60)
  // idle for an hour: one run in 8 ticks
  gate.reset()
  ran = 0
  for (let t = 0; t < 64_000; t += 1000) if (gate.due('fast', t, HOUR)) ran++
  expect(ran).toBe(8)
  // the ceiling of a job is its own: x2 at most, however long the idle
  gate.reset()
  ran = 0
  for (let t = 0; t < 60_000; t += 3000) if (gate.due('capped', t, 5 * DAY)) ran++
  expect(ran).toBe(10)
  // a job the gate does not know always runs; a clock set back never locks a job out
  expect(gate.due('unknown', 1, 0)).toBe(true)
  expect(gate.due('unknown', 2, 0)).toBe(true)
  gate.due('fast', 100_000, 0)
  expect(gate.due('fast', 1_000, 0)).toBe(true)
})

test('cpu: the budget allows a cost per window and gives it back as the window passes', () => {
  const b = makeBudget(3, 10 * SEC)
  expect(b.take(1, 0)).toBe(true)
  expect(b.take(2, 1000)).toBe(true)
  expect(b.take(1, 2000)).toBe(false)
  expect(b.used(2000)).toBe(3)
  expect(b.take(1, 10_500)).toBe(true)
  expect(b.used(10_500)).toBe(3)
})

test('disk: the plan removes by age, by count and by bytes, and never what no rule names, a hidden mark or a folder part', () => {
  const rules: SweepRule[] = [
    { match: /\.alive$/, maxAgeMs: DAY, keep: 3 },
    { match: /\.log$/, maxBytes: 100 },
  ]
  const entries: Entry[] = [
    entry('a.alive', 10 * SEC),
    entry('b.alive', 2 * HOUR),
    entry('c.alive', 3 * HOUR),
    entry('d.alive', 4 * HOUR), // fourth newest: beyond keep
    entry('old.alive', 2 * DAY), // older than a day
    entry('x.log', 1 * SEC, 60),
    entry('y.log', 2 * SEC, 60), // 120 bytes with x: beyond the bytes
    entry('settings.json', 400 * DAY), // no rule names it
    entry('.temizlik.json', 400 * DAY),
    entry('.hidden.alive', 400 * DAY),
    entry('a/b.alive', 400 * DAY),
    entry('c\\d.alive', 400 * DAY),
  ]
  const gone = planSweep(entries, rules, NOW).map(e => e.name).sort()
  expect(gone).toEqual(['d.alive', 'old.alive', 'y.log'])
  // a protected name is not listed even when old
  const guarded = planSweep(entries, rules, NOW, new Set(['old.alive'])).map(e => e.name).sort()
  expect(guarded).toEqual(['d.alive', 'y.log'])
  expect(isSweepable('plain.json')).toBe(true)
  expect(isSweepable('.temizlik.json')).toBe(false)
  expect(isSweepable('a/b')).toBe(false)
  expect(isSweepable('')).toBe(false)
})

test('disk: 10 000 files in a folder are planned in a few milliseconds and the plan is the same whatever the order', () => {
  const rules: SweepRule[] = [{ match: /^[^.][\w.-]*\.json$/, maxAgeMs: 30 * DAY, keep: 100 }]
  const entries: Entry[] = Array.from({ length: 10_000 }, (_, i) => entry(`chat-${i}.json`, i * HOUR))
  const t0 = performance.now()
  const gone = planSweep(entries, rules, NOW)
  const took = performance.now() - t0
  // the newest 100 stay (and they are all younger than 30 days: 100 h)
  expect(gone.length).toBe(9_900)
  expect(took).toBeLessThan(1_500)
  const shuffled = [...entries].sort((a, b) => (a.name < b.name ? 1 : -1))
  expect(planSweep(shuffled, rules, NOW).map(e => e.name).sort()).toEqual(gone.map(e => e.name).sort())
})

// The engine as the guard sees it: only `fs`, `process` and `env` (the test's own `$` carries none of them), with
// the folders' listings, the files' texts and every call kept for the test to look at.
type FakeFile = { name: string; size: number; mtimeMs: number }
function fakeEngine(world: { listing?: FakeFile[]; files?: Record<string, string>; sizes?: Record<string, number>; run?: (argv: readonly string[]) => { exitCode: number; stdout: string } }) {
  const calls = { lists: 0, reads: 0, writes: {} as Record<string, string>, runs: [] as string[][] }
  const files = world.files ?? {}
  const $ = {
    env: { get: async (name: string) => (name === 'USERPROFILE' ? 'C:/kullanici' : undefined) },
    fs: {
      list: async () => {
        calls.lists++

        return (world.listing ?? []).map(f => ({ ...f, kind: 'file' as const, isLink: false }))
      },
      read: async (path: string) => {
        calls.reads++
        const p = path.replace(/\\/g, '/')
        if (p in calls.writes) return calls.writes[p] as string
        if (p in files) return files[p] as string
        throw new Error('missing')
      },
      write: async (path: string, text: string) => {
        calls.writes[path.replace(/\\/g, '/')] = text
      },
      stat: async (path: string) => {
        const p = path.replace(/\\/g, '/')
        const size = world.sizes?.[p]
        if (size === undefined) throw new Error('missing')

        return { kind: 'file' as const, size, mtimeMs: NOW, isLink: false }
      },
    },
    process: {
      run: async (argv: readonly string[]) => {
        calls.runs.push([...argv])
        const r = world.run ? world.run(argv) : { exitCode: 0, stdout: String(argv.length - 3) }

        return { ...r, stderr: '' }
      },
    },
  }

  return { $: $ as unknown as EngineInterface, calls }
}

const DIR = 'C:/kullanici/.claude/plugins/data/claude-auto-compact'

test('disk: a sweep removes through one short node child, in batches, at most 300 files a call, and only what the plan named', async () => {
  resetRemoval()
  const listing: FakeFile[] = Array.from({ length: 1_000 }, (_, i) => ({ name: `${i}.alive`, size: 8, mtimeMs: NOW - 3 * DAY - i }))
  listing.push({ name: '.temizlik.json', size: 40, mtimeMs: NOW - 50 * DAY })
  listing.push({ name: 'notlar.txt', size: 40, mtimeMs: NOW - 50 * DAY })
  const { $, calls } = fakeEngine({ listing })
  const r = await sweep($, DIR, [{ match: /\.alive$/, maxAgeMs: DAY }], NOW)
  expect(r.removed).toBe(300)
  expect(calls.runs.length).toBe(5)
  for (const argv of calls.runs) {
    expect(argv[0]).toBe('node')
    expect(argv[1]).toBe('-e')
    // every path is a plain file of the folder and a rule's own
    for (const p of argv.slice(3)) expect(p).toMatch(new RegExp(`^${DIR}/\\d+\\.alive$`))
  }
  // the folder's mark and an unknown file are in no call
  expect(calls.runs.flat().some(p => p.includes('.temizlik') || p.includes('notlar'))).toBe(false)
  // 1 000 owned files, 300 gone: the report says what is left
  expect(r.files).toBe(700)
  expect(r.freed).toBe(300 * 8)
})

test('disk: the daily rotation sweeps once a day however many chats call it, and a mark from the future is no claim', async () => {
  resetRemoval()
  const { $, calls } = fakeEngine({ listing: [{ name: 'eski.alive', size: 8, mtimeMs: NOW - 5 * DAY }], run: () => ({ exitCode: 0, stdout: '1' }) })
  const rules: SweepRule[] = [{ match: /\.alive$/, maxAgeMs: DAY }]
  const first = await sweepIfDue($, DIR, rules, NOW)
  expect(first?.removed).toBe(1)
  expect(JSON.parse(calls.writes[`${DIR}/.temizlik.json`] as string)).toMatchObject({ at: NOW, removed: 1 })
  // five more looks in the same day (other chats, the other mod): nothing listed, nothing removed
  for (let i = 1; i <= 5; i++) expect(await sweepIfDue($, DIR, rules, NOW + i * HOUR)).toBeUndefined()
  expect(calls.lists).toBe(1)
  expect(calls.runs.length).toBe(1)
  // the next day it sweeps again
  expect((await sweepIfDue($, DIR, rules, NOW + DAY + HOUR))?.removed).toBe(1)
  expect(calls.lists).toBe(2)
  // a mark a day ahead of the clock (the clock was set back) is not trusted: it sweeps
  calls.writes[`${DIR}/.temizlik.json`] = JSON.stringify({ at: NOW + 3 * DAY, removed: 0, freed: 0 })
  expect(await sweepIfDue($, DIR, rules, NOW + DAY + 2 * HOUR)).toBeDefined()
})

test('disk: without node nothing is removed, nothing throws, and node is not asked for again this session', async () => {
  resetRemoval()
  let mode: 'missing' | 'fails' = 'missing'
  let spawns = 0
  const { $ } = fakeEngine({
    run: () => {
      spawns++
      if (mode === 'missing') throw new Error('spawn node ENOENT')

      return { exitCode: 1, stdout: 'x' }
    },
  })
  expect(await removeFiles($, ['C:/a/1.alive', 'C:/a/2.alive'])).toBe(0)
  expect(spawns).toBe(1)
  expect(await removeFiles($, ['C:/a/3.alive'])).toBe(0)
  expect(spawns).toBe(1)
  // a child that fails removes nothing either, and says nothing sensible
  resetRemoval()
  mode = 'fails'
  expect(await removeFiles($, ['C:/a/1.alive'])).toBe(0)
  resetRemoval()
})

test('disk: the shared folder keeps at most 60 beat files and 100 settings, a day-old beat and a month-old setting go, the mark and a live chat stay', async () => {
  resetRemoval()
  const listing: FakeFile[] = [
    ...Array.from({ length: 200 }, (_, i) => ({ name: `kota-bandi.chat${i}.alive`, size: 13, mtimeMs: NOW - i * 60_000 })),
    ...Array.from({ length: 300 }, (_, i) => ({ name: `chat${i}.json`, size: 43, mtimeMs: NOW - (i * DAY) / 4 })),
    { name: 'canli-sohbet.json', size: 43, mtimeMs: NOW - 90 * DAY },
    { name: '.temizlik.json', size: 40, mtimeMs: NOW - 90 * DAY },
  ]
  const { $, calls } = fakeEngine({ listing })
  const r = await sweepShared($, NOW, 'canli-sohbet')
  // 300 files a call at most: the 140 beats beyond 60 first, then the settings beyond the newest 100
  expect(r?.removed).toBe(300)
  const names = calls.runs.flatMap(a => a.slice(3)).map(p => p.slice(p.lastIndexOf('/') + 1))
  expect(names.length).toBe(300)
  expect(names.every(n => n !== '.temizlik.json' && n !== 'canli-sohbet.json')).toBe(true)
  expect(names.filter(n => n.endsWith('.alive')).length).toBe(140)
  expect(SHARED_RULES.map(x => x.keep)).toEqual([60, 100])
})
test('disk: the health line says files, size and the last cleanup in Turkish and in English', () => {
  expect(sizeText(0)).toBe('0 B')
  expect(sizeText(1536)).toBe('1,5 KB')
  expect(sizeText(5 * 1024 * 1024 + 104_858)).toBe('5,1 MB')
  expect(sizeText(1536, 'en')).toBe('1.5 KB')
  expect(healthLine({ files: 23, bytes: 4_700, removed: 0, freed: 0 }, 'tr', NOW)).toBe('Kaynak kullanımı: 23 dosya · 4,6 KB · henüz temizlik yok')
  expect(healthLine({ files: 23, bytes: 4_700, lastAt: NOW - 2 * HOUR, removed: 12, freed: 2_048 }, 'tr', NOW)).toBe('Kaynak kullanımı: 23 dosya · 4,6 KB · son temizlik 2 sa önce (12 dosya, 2,0 KB silindi)')
  expect(healthLine({ files: 1, bytes: 10, lastAt: NOW - 3 * DAY, removed: 0, freed: 0 }, 'en', NOW)).toBe('Resource use: 1 file · 10 B · last cleanup 3 d ago')
})

test('memory: a file is read only when it is small enough (one stat first, a big file is never read)', async () => {
  const { $, calls } = fakeEngine({ files: { 'C:/x/kucuk.json': '{"a":1}', 'C:/x/buyuk.json': '{}' }, sizes: { 'C:/x/kucuk.json': 20, 'C:/x/buyuk.json': 3_000_000 } })
  expect(await readCapped($, 'C:/x/kucuk.json', 1_000)).toBe('{"a":1}')
  expect(await readCapped($, 'C:/x/buyuk.json', 1_000)).toBeUndefined()
  expect(await readCapped($, 'C:/x/yok.json', 1_000)).toBeUndefined()
  expect(calls.reads).toBe(1)
})