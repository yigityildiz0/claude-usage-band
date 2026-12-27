// What the band keeps between chats and restarts. The engine's store is the first
// home; it is a JSON file the engine writes without a safe replace, and once it was
// found full of NUL bytes: every read came back empty and every write failed, unseen.
// So the store is tried once at the start (a write, then a read back). A broken file is set
// aside and written anew from the fallback files (`mend`); while that cannot be done, each key goes to a small file of its own under plugins/data/kota-bandi/depo
// instead (one file a key, so two chats never rewrite each other's keys). A value this
// chat set is also held in memory: even with both gone, the chat keeps what it chose.
import type { EngineInterface } from 'claude-code'

export type Health = 'unknown' | 'sound' | 'broken'

let health: Health = 'unknown'
let base: string | null | undefined = null
const memory = new Map<string, unknown>()
let onBroken: (() => void) | undefined

/** Called once each time the store is found broken (the band says so in one toast). */
export function whenBroken(fn: () => void): void {
  onBroken = fn
}

export function healthOf(): Health {
  return health
}

export async function configDir($: EngineInterface): Promise<string | undefined> {
  try {
    const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))
    const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home ? `${home}/.claude` : undefined)
    return config?.replace(/\\/g, '/').replace(/\/$/, '')
  } catch {
    return undefined
  }
}

/** plugins/data/kota-bandi: this band's own files (the kept keys, a few markers). */
export async function dataDir($: EngineInterface): Promise<string | undefined> {
  if (base !== null) return base
  const config = await configDir($)
  base = config ? `${config}/plugins/data/kota-bandi` : undefined
  return base
}

// Keys no version reads any more (the per-chat auto compact records kept up to 0.12, and the store probe's marks):
// they are deleted from the store at a start (`tidy`), and never come back from a fallback file or a draft
const RETIRED = /^(autoCompact|__sonda):/
const live = (record: Record<string, unknown>) => Object.fromEntries(Object.entries(record).filter(([key]) => !RETIRED.test(key)))
// a probe's mark this young may be another chat's probe half way
const PROBE_MS = 60_000

/** Deletes the retired keys the store still holds. A store that fails is left for the next start. */
export async function tidy($: EngineInterface, now: number): Promise<void> {
  try {
    for (const key of await $.store.keys()) {
      if (!RETIRED.test(key)) continue
      if (key.startsWith('__sonda:') && now - Number.parseInt(key.slice('__sonda:'.length), 10) < PROBE_MS) continue
      await $.store.delete(key)
    }
  } catch {
    // nothing said: the next start tries again
  }
}

// a key as a file name, reversibly: "scope:abc" -> "scope%3Aabc"
export const fileOf = (key: string) => `${encodeURIComponent(key).replace(/\*/g, '%2A')}.json`
const keyOf = (file: string) => decodeURIComponent(file.replace(/\.json$/, ''))

function markBroken(): void {
  if (health === 'broken') return
  health = 'broken'
  onBroken?.()
}

/**
 * A write and a read back: whether the engine's store keeps what it is given. The key
 * is this probe's own (every chat shares the store: chats opening together would read
 * each other's mark under one key), and it is removed after.
 */
async function probeOnce($: EngineInterface, now: number): Promise<boolean> {
  const token = `${now}-${Math.random().toString(36).slice(2)}`
  const key = `__sonda:${token}`
  try {
    await $.store.set(key, token)
    const isSound = (await $.store.get(key)) === token
    try {
      await $.store.delete(key)
    } catch {
      // a leftover mark is harmless
    }
    return isSound
  } catch {
    return false
  }
}

export async function probe($: EngineInterface, now: number): Promise<Health> {
  // one refusal can be a moment's clash with another chat writing: once more first
  // (straight away: a hook's sleep counts against its budget)
  const isSound = (await probeOnce($, now)) || (await probeOnce($, now + 1))
  if (!isSound) markBroken()
  else if (health === 'broken') {
    // working again: what was kept in files goes back into the store
    health = 'sound'
    await restore($)
  } else health = 'sound'
  return health
}

// ---- the mending of a broken store file ------------------------------------------------
//
// The engine reads the file afresh at every call (measured, 2.1.354), so a sound file put in its place is taken at
// once, by every open chat. Only a file that holds no JSON object is touched; it is copied aside first; and the write
// goes through only while the file is still the one looked at (`ifVersion`: the chats take turns), so of any number of
// chats opening together one mends it and the others find it sound.
const STORE_FILE = /^kota-bandi_.+\.json$/
// a file written this recently may be another chat's write half way
const SETTLED_MS = 2_000
// when the fallback files last went into the store: only one written later has news for it
const TAKEN = '.onarildi'

function recordOf(text: string): Record<string, unknown> | undefined {
  try {
    const held = JSON.parse(text) as unknown
    return held && typeof held === 'object' && !Array.isArray(held) ? (held as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

/** The values kept in the fallback files, those written after `since`. */
async function filed($: EngineInterface, dir: string, since = -Infinity): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {}
  try {
    for (const f of await $.fs.list(`${dir}/depo`)) {
      // (a name with a dot in front is the folder's own mark, no key)
      if (f.kind !== 'file' || f.name.startsWith('.') || !f.name.endsWith('.json') || f.mtimeMs <= since) continue
      try {
        const value = await readFile($, `${dir}/depo/${f.name}`)
        if (value !== undefined) out[keyOf(f.name)] = value
      } catch {
        // one malformed file name leaves the rest
      }
    }
  } catch {
    // no fallback files
  }
  return live(out)
}

const shortHash = (text: string): string => {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

async function mendFile($: EngineInterface, now: number): Promise<'mended' | 'later' | 'failed'> {
  const config = await configDir($)
  const dir = await dataDir($)
  if (!config || !dir) return 'failed'
  const home = `${config}/plugins/store`
  let result: 'mended' | 'later' | 'failed' = 'failed'
  try {
    const files = await $.fs.list(home)
    for (const f of files) {
      if (f.kind !== 'file' || f.isLink || !STORE_FILE.test(f.name)) continue
      const path = `${home}/${f.name}`
      const { version, mtimeMs } = await $.fs.stat(path)
      const text = String(await $.fs.read(path))
      if (recordOf(text) || version === undefined) continue
      if (Math.abs(now - mtimeMs) < SETTLED_MS) {
        result = 'later'
        continue
      }
      // a write of the engine's that never took the file's place may still hold what the file held
      let older: Record<string, unknown> = {}
      const drafts = files.filter(d => d.kind === 'file' && d.name.startsWith(`${f.name}.tmp.`)).sort((a, b) => b.mtimeMs - a.mtimeMs)
      for (const d of drafts) {
        const held = recordOf(String(await $.fs.read(`${home}/${d.name}`)))
        if (held) {
          older = held
          break
        }
      }
      // (named by what it holds: the same broken file is kept once, however often it is tried)
      await $.fs.write(`${dir}/bozuk/${f.name}.${shortHash(text)}`, text)
      const { isSet } = await $.fs.write(path, JSON.stringify({ ...live(older), ...(await filed($, dir)) }, null, 2), { ifVersion: version })
      if (isSet) {
        await markTaken($, dir)
        result = 'mended'
      } else result = 'later'
    }
  } catch {
    // refused, locked or gone: the fallback files go on, and the next look tries again
  }
  return result
}

async function markTaken($: EngineInterface, dir: string): Promise<void> {
  try {
    await $.fs.write(`${dir}/depo/${TAKEN}`, '')
  } catch {
    // without the mark the files are only read once more
  }
}

/** Mends the store's file and tries the store again: 'mended' by this chat, 'sound' by itself or another chat. */
export async function mend($: EngineInterface, now: number): Promise<'sound' | 'mended' | 'later' | 'failed'> {
  if ((await probe($, now)) === 'sound') return 'sound'
  const result = await mendFile($, now)
  if (result !== 'mended') return result
  if (!(await probeOnce($, now + 2))) return 'failed'
  health = 'sound'
  missedAt.clear()
  seen.clear()
  // what this chat chose and no file took
  for (const [key, value] of memory) {
    try {
      if ((await $.store.get(key)) === undefined) await $.store.set(key, value)
    } catch {
      // the next look
    }
  }
  return 'mended'
}

const timeOf = (v: unknown): number => {
  const r = v as { t?: unknown; at?: unknown } | null | undefined
  const t = r && typeof r === 'object' ? (r.t ?? r.at) : undefined
  return typeof t === 'number' && Number.isFinite(t) ? t : 0
}

async function restore($: EngineInterface): Promise<void> {
  const dir = await dataDir($)
  if (!dir) return
  let since = -Infinity
  try {
    since = (await $.fs.list(`${dir}/depo`)).find(f => f.name === TAKEN)?.mtimeMs ?? -Infinity
  } catch {
    return
  }
  for (const [key, value] of Object.entries(await filed($, dir, since))) {
    try {
      // another chat may have set it since the store works again: the newer of the two stands
      const held = await $.store.get(key)
      if (held === undefined || timeOf(value) >= timeOf(held)) await $.store.set(key, value)
    } catch {
      // one write error leaves the rest to recover
    }
  }
  await markTaken($, dir)
}

async function readFile($: EngineInterface, path: string): Promise<unknown> {
  try {
    const raw = await $.fs.read(path)
    const text = typeof raw === 'string' ? raw : raw == null ? '' : String(raw)
    const trimmed = text.trim()
    if (!trimmed || trimmed.includes('\0')) return undefined
    const held = JSON.parse(trimmed) as unknown
    return held && typeof held === 'object' && !Array.isArray(held) ? (held as { v?: unknown }).v : undefined
  } catch {
    return undefined
  }
}

export async function get($: EngineInterface, key: string): Promise<unknown> {
  if (health !== 'broken') {
    try {
      const value = await $.store.get(key)
      if (value !== undefined) return value
      if (memory.has(key)) return memory.get(key)
    } catch {
      markBroken()
    }
  }
  // a sound store has taken the fallback files in: for a key it lacks the file is looked for once a minute at most
  const now = await $.clock.now()
  if (health === 'sound' && now - (missedAt.get(key) ?? -Infinity) < MISSED_MS) return memory.get(key)
  const dir = await dataDir($)
  const value = dir ? await readFile($, `${dir}/depo/${fileOf(key)}`) : undefined
  if (value !== undefined) return value
  missedAt.set(key, now)
  return memory.get(key)
}
const missedAt = new Map<string, number>()
const MISSED_MS = 60_000

// The figures every chat shares are read again and again while nothing changes: a look may take one read a moment ago.
const seen = new Map<string, { at: number; value: unknown }>()
/** `get`, or the value read (or set here) at most `maxAgeMs` ago. */
export async function recent($: EngineInterface, key: string, now: number, maxAgeMs: number): Promise<unknown> {
  const held = seen.get(key)
  if (held && now >= held.at && now - held.at < maxAgeMs) return held.value
  const value = await get($, key)
  seen.set(key, { at: now, value })
  return value
}

/** Keeps `value` under `key`; false when nothing but this chat's memory took it. */
export async function set($: EngineInterface, key: string, value: unknown): Promise<boolean> {
  memory.set(key, value)
  const held = seen.get(key)
  if (held) held.value = value
  if (health !== 'broken') {
    try {
      await $.store.set(key, value)
      return true
    } catch {
      markBroken()
    }
  }
  const dir = await dataDir($)
  if (!dir) return false
  try {
    await $.fs.write(`${dir}/depo/${fileOf(key)}`, JSON.stringify({ v: value }))
    return true
  } catch {
    return false
  }
}
