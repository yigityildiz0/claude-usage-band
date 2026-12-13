// One band when the same mod is installed from two marketplaces (kota-bandi@yerel-modlar
// and kota-bandi@claude-usage-band): both copies share a name, so both would draw, both
// run auto compact and both ask the usage service. One copy is the owner; the other draws
// nothing and does nothing, and takes over by itself when the owner is gone.
//
// Who wins, deterministically: the enabled `kota-bandi@*` entries of the settings'
// `enabledPlugins` are read; one entry (or none readable) means this copy is the owner.
// With several, `kota-bandi@yerel-modlar` (the one worked on locally) wins, else the first
// in name order. This copy knows which entry it is from its own folder (`$.plugin.root`
// holds the marketplace's name: plugins/cache/<marketplace>/..., or the folder
// marketplace's own). When that does not tell (the folder names no marketplace), a small
// claim file in the data folder decides: the copy whose claim is fresh owns it.
import type { EngineInterface } from 'claude-code'

import { dataDir } from './kalici'

const NAME = 'kota-bandi'
/** The copy worked on locally wins a tie: it is the newer code. */
export const PREFERRED = 'kota-bandi@yerel-modlar'
const CLAIM_FILE = 'sahip.json'
/** A claim not renewed for this long is a copy that is gone. */
export const CLAIM_FRESH_MS = 25_000

const norm = (p: string) => p.replace(/\\/g, '/').toLowerCase()

/** The enabled copies of this mod in an `enabledPlugins` object (or a whole settings object holding one). */
export function enabledCopies(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const holder = raw as Record<string, unknown>
  const plugins =
    holder.enabledPlugins && typeof holder.enabledPlugins === 'object' && !Array.isArray(holder.enabledPlugins) ? (holder.enabledPlugins as Record<string, unknown>) : holder
  return Object.entries(plugins)
    .filter(([key, value]) => value === true && (key === NAME || key.startsWith(`${NAME}@`)))
    .map(([key]) => key)
    .sort()
}

/** The entry that owns the band among the enabled copies. */
export function winnerOf(copies: readonly string[]): string | undefined {
  if (copies.length === 0) return undefined
  return copies.includes(PREFERRED) ? PREFERRED : [...copies].sort()[0]
}

/** Which entry this copy is, from its folder; undefined when the folder names none of them. */
export function selfIdOf(root: string, copies: readonly string[]): string | undefined {
  const path = `${norm(root)}/`
  const hits = copies.filter(key => {
    const market = key.split('@')[1]
    return market ? path.includes(`/${market.toLowerCase()}/`) : false
  })
  if (hits.length === 1) return hits[0]
  // the longest name that fits: "claude-usage-band" before a shorter one inside it
  return hits.length > 1 ? [...hits].sort((a, b) => b.length - a.length)[0] : undefined
}

export type Verdict = { isOwner: boolean; why: 'alone' | 'winner' | 'second' | 'claim' | 'claimed-by-other' | 'unreadable' }

type Claim = { root: string; at: number }
async function readClaim($: EngineInterface, dir: string): Promise<Claim | undefined> {
  try {
    const v = JSON.parse(String(await $.fs.read(`${dir}/${CLAIM_FILE}`))) as Partial<Claim>
    return typeof v.root === 'string' && typeof v.at === 'number' && Number.isFinite(v.at) ? { root: v.root, at: v.at } : undefined
  } catch {
    return undefined
  }
}

/** Decides whether this copy owns the band. Never throws: with nothing to go by, the copy owns it. */
export async function decide($: EngineInterface, now: number): Promise<Verdict> {
  let copies: string[]
  try {
    copies = enabledCopies(await $.settings.read({ key: 'enabledPlugins' }))
  } catch {
    return { isOwner: true, why: 'unreadable' }
  }
  if (copies.length <= 1) return { isOwner: true, why: 'alone' }
  let root = ''
  try {
    root = String($.plugin.root)
  } catch {
    // no folder to go by
  }
  const self = selfIdOf(root, copies)
  if (self) return { isOwner: self === winnerOf(copies), why: self === winnerOf(copies) ? 'winner' : 'second' }
  // no way to tell which copy this is: a claim file, the last fresh claim owning it
  const dir = await dataDir($)
  if (!dir) return { isOwner: true, why: 'unreadable' }
  const mine = norm(root) || 'kota-bandi'
  const held = await readClaim($, dir)
  if (held && held.root !== mine && now - held.at < CLAIM_FRESH_MS) return { isOwner: false, why: 'claimed-by-other' }
  try {
    await $.fs.write(`${dir}/${CLAIM_FILE}`, JSON.stringify({ root: mine, at: now }))
    // the last writer owns it: read it back, so two copies starting together settle on one
    const back = await readClaim($, dir)
    if (back && back.root !== mine) return { isOwner: false, why: 'claimed-by-other' }
  } catch {
    return { isOwner: true, why: 'unreadable' }
  }
  return { isOwner: true, why: 'claim' }
}
