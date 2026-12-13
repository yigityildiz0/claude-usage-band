// Resource guard shared by the mods (kota-bandi and piksel-ofis keep an identical copy of this file): what a mod
// writes to disk is rotated and capped, what it keeps in memory is bounded, and what it does in the background
// stretches when nobody is looking. Pure functions where possible; the disk work goes through `$.fs` (list, read,
// write) and one short `node` child for the removal itself (the engine's `$.fs` cannot remove a file), and it never
// touches a file no rule names, so a mod can sweep its own folder and never somebody else's file.
import type { EngineInterface } from 'claude-code'

export const SEC = 1_000
export const MIN = 60 * SEC
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

export type Lang = 'tr' | 'en'

// ------------------------------------------------------------------ memory: nothing grows without a bound

/** Drops the oldest entries (insertion order) until the map holds at most `max`. */
export function capMap<K, V>(map: Map<K, V>, max: number): void {
  const limit = Math.max(0, Math.floor(max))
  while (map.size > limit) {
    const first = map.keys().next()
    if (first.done) break
    map.delete(first.value)
  }
}

/** Same for a set. */
export function capSet<T>(set: Set<T>, max: number): void {
  const limit = Math.max(0, Math.floor(max))
  while (set.size > limit) {
    const first = set.values().next()
    if (first.done) break
    set.delete(first.value)
  }
}

/** Keeps the newest `max` items of a list in place (the end of the list is the newest). */
export function capList<T>(list: T[], max: number): T[] {
  const limit = Math.max(0, Math.floor(max))
  if (list.length > limit) list.splice(0, list.length - limit)

  return list
}

/** Keeps the `max` greatest values of a plain record (a time stamp per key): the oldest keys go. */
export function capRecord(record: Record<string, number>, max: number): void {
  const keys = Object.keys(record)
  if (keys.length <= max) return
  keys.sort((a, b) => (record[b] ?? 0) - (record[a] ?? 0))
  for (const k of keys.slice(Math.max(0, max))) delete record[k]
}

// ------------------------------------------------------------------ cpu: stretch the background when idle

/**
 * How many times longer a background period runs when nothing happens: 1 while the chat is in use, then 2, 4, 8.
 * `isHidden` (the panel is closed or the window is gone) never runs faster than 4.
 */
export function stretch(idleMs: number, isHidden = false): number {
  const idle = Number.isNaN(idleMs) ? 0 : Math.max(0, idleMs)
  const f = idle < 2 * MIN ? 1 : idle < 10 * MIN ? 2 : idle < HOUR ? 4 : 8

  return isHidden ? Math.max(4, f) : f
}

/**
 * A due-check for a timer that ticks at its base rate: `due` says whether the work of `key` may run now (the base
 * period stretched by how long nobody did anything, never past the key's own ceiling) and, when it may, books the
 * run. One place for every background period of a mod, so the stretch is the same everywhere and nothing runs
 * faster than it asks. A period is `base` or `[base, ceiling]` (the most it may stretch: 1, 2, 4 or 8).
 */
export function makeGate(periods: Record<string, number | readonly [number, number]>) {
  const last = new Map<string, number>()

  return {
    due(key: string, now: number, idleMs: number, isHidden = false): boolean {
      const p = periods[key]
      const base = Array.isArray(p) ? (p[0] as number) : ((p as number | undefined) ?? 0)
      const ceiling = Array.isArray(p) ? (p[1] as number) : 8
      const times = Math.min(ceiling, stretch(idleMs, isHidden))
      const at = last.get(key)
      // (a tick lands a hair early now and then: nine tenths of the period is on time)
      if (at !== undefined && now >= at && now - at < base * times * 0.9) return false
      last.set(key, now)

      return true
    },
    reset(): void {
      last.clear()
    },
  }
}

/** A sliding-window allowance for background work (process spawns, scans): `take` says whether this one may run. */
export function makeBudget(maxCost: number, windowMs: number) {
  const spent: { at: number; cost: number }[] = []
  const prune = (now: number) => {
    while (spent.length > 0 && now - (spent[0] as { at: number }).at >= windowMs) spent.shift()
  }

  return {
    take(cost: number, now: number): boolean {
      prune(now)
      const used = spent.reduce((s, x) => s + x.cost, 0)
      if (used + cost > maxCost) return false
      spent.push({ at: now, cost })
      if (spent.length > 512) spent.splice(0, spent.length - 512)

      return true
    },
    used(now: number): number {
      prune(now)

      return spent.reduce((s, x) => s + x.cost, 0)
    },
  }
}

// ------------------------------------------------------------------ disk: rotation and caps

/** What a rule owns (a file name pattern) and the limits on it. A limit left out is no limit. */
export type SweepRule = {
  match: RegExp
  /** older than this (last write) goes */
  maxAgeMs?: number
  /** only this many newest files stay */
  keep?: number
  /** the newest files stay while their total is within this many bytes */
  maxBytes?: number
}

export type Entry = { name: string; size: number; mtimeMs: number }

/** A name a sweep may act on at all: a plain file name (no folder part), and never a mark or hidden file. */
export const isSweepable = (name: string): boolean => name.length > 0 && !name.startsWith('.') && !/[\\/\0]/.test(name)

/** Which entries the rules remove. An entry no rule matches, and a name in `protect` (a live chat's own file), is never listed. */
export function planSweep(entries: readonly Entry[], rules: readonly SweepRule[], now: number, protect: ReadonlySet<string> = new Set()): Entry[] {
  const groups = rules.map(() => [] as Entry[])
  for (const e of entries) {
    if (!isSweepable(e.name) || protect.has(e.name)) continue
    const i = rules.findIndex(r => r.match.test(e.name))
    if (i >= 0) (groups[i] as Entry[]).push(e)
  }
  const gone: Entry[] = []
  groups.forEach((g, i) => {
    const r = rules[i] as SweepRule
    g.sort((a, b) => b.mtimeMs - a.mtimeMs || (a.name < b.name ? -1 : 1))
    let kept = 0
    let bytes = 0
    for (const e of g) {
      const isOld = r.maxAgeMs !== undefined && now - e.mtimeMs > r.maxAgeMs
      const isBeyond = r.keep !== undefined && kept >= r.keep
      const isHeavy = r.maxBytes !== undefined && bytes + e.size > r.maxBytes
      if (isOld || isBeyond || isHeavy) {
        gone.push(e)
        continue
      }
      kept++
      bytes += e.size
    }
  })

  return gone
}

export type SweepResult = { files: number; bytes: number; removed: number; freed: number; failed: number }

const clean = (dir: string) => dir.replace(/\\/g, '/').replace(/\/+$/, '')

/** Lists one folder (files only) as entries; a folder that is not there is empty. */
export async function entriesOf($: EngineInterface, dir: string): Promise<Entry[]> {
  try {
    return (await $.fs.list(clean(dir)))
      .filter(e => e.kind === 'file')
      .map(e => ({ name: e.name, size: Number(e.size) || 0, mtimeMs: Number(e.mtimeMs) || 0 }))
  } catch {
    return []
  }
}

// `$.fs` has no remove: a short `node` child unlinks the given files (and only files: unlink never takes a folder).
// A machine without node leaves everything in place (the rotation then only reports); one failed start is not tried
// again this session, so the sweep never costs a spawn per look.
const REMOVE_SCRIPT = "let n=0;for(const p of process.argv.slice(1)){try{require('fs').unlinkSync(p);n++}catch(e){}}process.stdout.write(String(n))"
const REMOVE_BATCH = 60
let isNodeGone = false
let isRemoving = false

/** Removes files (absolute paths, forward slashes) in batches; how many went. At most one removal runs at a time. */
export async function removeFiles($: EngineInterface, paths: readonly string[]): Promise<number> {
  if (paths.length === 0 || isNodeGone || isRemoving) return 0
  isRemoving = true
  let removed = 0
  try {
    for (let i = 0; i < paths.length; i += REMOVE_BATCH) {
      const batch = paths.slice(i, i + REMOVE_BATCH)
      const r = await $.process.run(['node', '-e', REMOVE_SCRIPT, ...batch], { timeoutMs: 20 * SEC })
      const n = r.exitCode === 0 ? Number(String(r.stdout).trim()) : 0
      removed += Number.isFinite(n) ? Math.max(0, Math.min(n, batch.length)) : 0
    }
  } catch {
    isNodeGone = true
  } finally {
    isRemoving = false
  }

  return removed
}

/** For tests: forgets that node was missing and that a removal was running. */
export function resetRemoval(): void {
  isNodeGone = false
  isRemoving = false
}

/** Removes what the rules say, at most `maxRemovals` files per call so one sweep stays short. */
export async function sweep($: EngineInterface, dir: string, rules: readonly SweepRule[], now: number, maxRemovals = 300, protect: ReadonlySet<string> = new Set()): Promise<SweepResult> {
  const base = clean(dir)
  const entries = await entriesOf($, base)
  const plan = planSweep(entries, rules, now, protect).slice(0, Math.max(0, maxRemovals))
  const removed = await removeFiles($, plan.map(e => `${base}/${e.name}`))
  // (the first `removed` of the plan are the ones counted: the freed bytes are the plan's, scaled to what went)
  const freed = plan.slice(0, removed).reduce((s, e) => s + e.size, 0)
  const owned = entries.filter(e => isSweepable(e.name) && rules.some(r => r.match.test(e.name)))

  return { files: owned.length - removed, bytes: owned.reduce((s, e) => s + e.size, 0) - freed, removed, freed, failed: plan.length - removed }
}

const MARK = '.temizlik.json'

export type Mark = { at: number; removed: number; freed: number }

export async function readMark($: EngineInterface, dir: string): Promise<Mark | undefined> {
  try {
    const v = JSON.parse(String(await $.fs.read(`${clean(dir)}/${MARK}`))) as Partial<Mark>
    if (typeof v.at !== 'number' || !Number.isFinite(v.at)) return undefined

    return { at: v.at, removed: typeof v.removed === 'number' ? v.removed : 0, freed: typeof v.freed === 'number' ? v.freed : 0 }
  } catch {
    return undefined
  }
}

async function writeMark($: EngineInterface, dir: string, mark: Mark): Promise<void> {
  try {
    await $.fs.write(`${clean(dir)}/${MARK}`, JSON.stringify(mark))
  } catch {
    // the next look sweeps again, which is harmless
  }
}

/**
 * The cheap rotation: sweeps at most once per `everyMs` (a day) however many chats and mods call it. The mark is
 * written first (a claim), so a second chat that looks a moment later finds it fresh and does nothing. A mark from
 * the future (a clock set back) is no claim.
 */
export async function sweepIfDue($: EngineInterface, dir: string, rules: readonly SweepRule[], now: number, everyMs = DAY, protect: ReadonlySet<string> = new Set()): Promise<SweepResult | undefined> {
  const mark = await readMark($, dir)
  if (mark && now - mark.at < everyMs && mark.at - now < HOUR) return undefined
  await writeMark($, dir, { at: now, removed: 0, freed: 0 })
  const r = await sweep($, dir, rules, now, 300, protect)
  await writeMark($, dir, { at: now, removed: r.removed, freed: r.freed })

  return r
}

// ------------------------------------------------------------------ the health line

export type Health = { files: number; bytes: number; lastAt?: number; removed: number; freed: number }

/** What the folders hold now (files and bytes, every file, the mark included) and when they were last swept. */
export async function healthOf($: EngineInterface, dirs: readonly string[], markDir?: string): Promise<Health> {
  let files = 0
  let bytes = 0
  for (const d of dirs) {
    for (const e of await entriesOf($, d)) {
      files++
      bytes += e.size
    }
  }
  const mark = await readMark($, markDir ?? (dirs[0] as string))

  return { files, bytes, removed: mark?.removed ?? 0, freed: mark?.freed ?? 0, ...(mark ? { lastAt: mark.at } : {}) }
}

export function sizeText(bytes: number, lang: Lang = 'tr'): string {
  const n = Math.max(0, bytes)
  const f = (v: number) => (lang === 'tr' ? v.toFixed(1).replace('.', ',') : v.toFixed(1))
  if (n < 1024) return `${Math.round(n)} B`
  if (n < 1024 * 1024) return `${f(n / 1024)} KB`

  return `${f(n / 1024 / 1024)} MB`
}

function agoText(ms: number, lang: Lang): string {
  const m = Math.max(0, Math.floor(ms / MIN))
  if (lang === 'tr') return m < 1 ? 'az önce' : m < 60 ? `${m} dk önce` : m < 48 * 60 ? `${Math.floor(m / 60)} sa önce` : `${Math.floor(m / 1440)} gün önce`

  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`
}

/** One line for the settings: `Kaynak kullanımı: 23 dosya · 4,6 KB · son temizlik 2 sa önce`. */
export function healthLine(h: Health, lang: Lang, now: number): string {
  if (lang === 'tr') {
    const last = h.lastAt === undefined ? 'henüz temizlik yok' : `son temizlik ${agoText(now - h.lastAt, lang)}${h.removed > 0 ? ` (${h.removed} dosya, ${sizeText(h.freed, lang)} silindi)` : ''}`

    return `Kaynak kullanımı: ${h.files} dosya · ${sizeText(h.bytes, lang)} · ${last}`
  }
  const last = h.lastAt === undefined ? 'no cleanup yet' : `last cleanup ${agoText(now - h.lastAt, lang)}${h.removed > 0 ? ` (${h.removed} files, ${sizeText(h.freed, lang)} removed)` : ''}`

  return `Resource use: ${h.files} ${h.files === 1 ? 'file' : 'files'} · ${sizeText(h.bytes, lang)} · ${last}`
}

// ------------------------------------------------------------------ big files are never read whole into memory

/**
 * A file's text when it is at most `maxBytes` (one stat first, so a huge file is never read), else undefined. The
 * engine itself refuses a read over 4 MiB; this is the mods' own, tighter ceiling for files that are meant to be small.
 */
export async function readCapped($: EngineInterface, path: string, maxBytes: number): Promise<string | undefined> {
  try {
    const { size } = await $.fs.stat(path)
    if (size > maxBytes) return undefined

    return String(await $.fs.read(path))
  } catch {
    return undefined
  }
}
