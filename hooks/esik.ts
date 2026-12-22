// What is kept of a chat's auto compact, and the % that stands where a person chose none.
import type { EngineInterface } from 'claude-code'

/** The band's own % where Claude names no threshold and a person chose none. */
export const AT_DEFAULT = 75

/** Who set a chat's %: a press, or nobody (the band then follows Claude, or stands at `AT_DEFAULT`). */
export type Source = 'elle' | 'varsayılan'
/** The scale a kept % is on: 2 is a share of the window Claude compacts in; absent (before 0.11), of the model's. */
export const SCALE = 2
export type StoredAuto = { isOn: boolean; at: number | null; kaynak?: Source; olcek?: number }

const KEY_PREFIX = 'autoCompact:'
export const keyOf = (chat: string): string => `${KEY_PREFIX}${chat}`

export function storedOf(v: unknown): StoredAuto | undefined {
  const a = v as Partial<StoredAuto> | undefined
  if (!a || typeof a !== 'object' || typeof a.isOn !== 'boolean') return undefined
  const at = typeof a.at === 'number' && Number.isFinite(a.at) ? a.at : null
  return {
    isOn: a.isOn,
    at,
    ...(a.kaynak === 'elle' || a.kaynak === 'varsayılan' ? { kaynak: a.kaynak } : {}),
    ...(typeof a.olcek === 'number' ? { olcek: a.olcek } : {}),
  }
}

/**
 * Whether a person chose this record's %. One kept before `kaynak` was written came from a press, of the switch too:
 * the default % was then written along with it, so there the default says nothing.
 */
export const isOwnRecord = (stored: StoredAuto): boolean =>
  stored.at !== null && (stored.kaynak === 'elle' || (stored.kaynak === undefined && stored.at !== AT_DEFAULT))

/** Whether a press chose Claude's own threshold here (a person's choice with no % of its own). */
export const isClaudesRecord = (stored: StoredAuto): boolean => stored.at === null && stored.kaynak === 'elle'

/** A % of the model's window as a % of the smaller one Claude compacts in (it may come out past 100). */
export const onWindow = (at: number, modelWindow: number, window: number): number => Math.round((at * modelWindow) / window)

/** How many chats' settings the store may keep before the oldest are let go. */
export const STORE_KEEP = 120

/**
 * The store keeps a record for good; chats come and go. Past `STORE_KEEP` records the ones set longest ago go (one
 * from before the time was kept counts as the oldest), only as many as needed, and never this chat's. A small store
 * is never touched. Returns how many went.
 */
export async function pruneStore($: EngineInterface, ownChat?: string): Promise<number> {
  try {
    const keys = (await $.store.keys()).filter(k => k.startsWith(KEY_PREFIX))
    if (keys.length <= STORE_KEEP) return 0
    const aged: { key: string; t: number }[] = []
    for (const key of keys) {
      if (key === `${KEY_PREFIX}${ownChat}`) continue
      const t = ((await $.store.get(key)) as { t?: unknown } | undefined)?.t
      aged.push({ key, t: typeof t === 'number' && Number.isFinite(t) ? t : 0 })
    }
    const doomed = aged.sort((a, b) => a.t - b.t).slice(0, keys.length - STORE_KEEP)
    for (const { key } of doomed) await $.store.delete(key)
    return doomed.length
  } catch {
    // a broken store: the next look tries again
    return 0
  }
}

// the exact count's basis (baglam.ts `calibrate`): a free estimate this close to the one at the count keeps it
const CALIB_DRIFT = 0.02

/** Whether a stored count's estimate still matches this one: Tools and Other each within CALIB_DRIFT. */
export function sameBasis(was: Partial<Record<'Tools' | 'Other', number>> | undefined, now: Record<'Tools' | 'Other', number>): boolean {
  if (!was) return false
  return (['Tools', 'Other'] as const).every(g => {
    const a = was[g]
    const b = now[g]
    return typeof a === 'number' && Number.isFinite(a) && (a === b || Math.abs(a - b) <= CALIB_DRIFT * Math.max(a, b))
  })
}
