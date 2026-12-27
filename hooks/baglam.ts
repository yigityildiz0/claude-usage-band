// The context: what fills it, against which window, and where Claude itself compacts it.
//
// One scale for all of it. Claude compacts in a window that may be smaller than the model's (the `autoCompactWindow`
// setting, or `auto`), and its own context bar reads against that one. So does the band: the % shown and Claude's
// threshold are shares of the same window, never of two.
import type { EngineInterface, SessionUsage } from 'claude-code'

import type { Category } from '../types'
import { within } from './cetvel'
import { client, debug, messageOf } from './durum'
import { get as keepGet, set as keepSet } from './kalici'

// The window is shown as three groups: Messages, Tools (System + MCP tools) and Other
// (the system prompt, skills, memory files, agents, MCP server instructions).
const TOOL_NAMES = new Set(['System tools', 'MCP tools'])
export type Group = 'Messages' | 'Tools' | 'Other'
export type Sums = Record<Group, number>
const groupOf = (name: string): Group => (name === 'Messages' ? 'Messages' : TOOL_NAMES.has(name) ? 'Tools' : 'Other')

const positive = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)

export function sumGroups(categories: readonly { name: string; tokens: number; kind: string }[]): Sums {
  const sums: Sums = { Messages: 0, Tools: 0, Other: 0 }
  for (const c of categories) if (c.kind === 'used') sums[groupOf(c.name)] += positive(c.tokens)
  return sums
}

// The free local breakdown ('summary') estimates each category from its text, which reads tools ~1.3-1.6x heavy.
// The exact count ('full', what /context shows) costs no tokens but sends one token-count request per tool and
// memory file (~320 here). So it runs in one chat of all, and only its exact/estimate ratio is kept for the rest.
// The ratio moves only when the tools or memory files do: a count stands while the free estimate of Tools and Other
// is within 2% of what it was at the count (a new MCP server, skill or CLAUDE.md moves it at once), at most 12 hours.
export const CALIBRATE_EVERY_MS = 2 * 60_000
const CALIBRATE_MAX_MS = 12 * 3_600_000
const FULL_USAGE_TIMEOUT_MS = 40_000
// another chat's count in progress is respected this long (its own time limit and a little more)
const CALIB_CLAIM_MS = FULL_USAGE_TIMEOUT_MS + 10_000
type Ratios = Partial<Record<Group, number>>
type Calib = Ratios & { t?: number; g?: Partial<Record<Group, number>> }

let ratios: Ratios = {}
let isCounting = false

function ratiosOf(v: unknown): Ratios {
  const c = v && typeof v === 'object' && !Array.isArray(v) ? (v as Calib) : ({} as Calib)
  const out: Ratios = {}
  for (const g of ['Tools', 'Other'] as const) {
    const r = c[g]
    if (typeof r === 'number' && Number.isFinite(r) && r > 0 && r < 100) out[g] = r
  }
  return out
}

/** The ratios the last count left, from any chat. */
export async function loadRatios($: EngineInterface): Promise<void> {
  ratios = ratiosOf(await keepGet($, 'calib'))
}
export const hasRatios = (): boolean => ratios.Tools !== undefined || ratios.Other !== undefined

// the exact count's basis (`calibrate`): a free estimate this close to the one at the count keeps it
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

/**
 * Looks whether the ratios still stand for this estimate (`rough`), and counts once for every chat when they do
 * not. Resolves whether they changed (the figures are then worth reading again).
 */
export async function calibrate($: EngineInterface, rough: Sums): Promise<boolean> {
  if (isCounting || rough.Tools + rough.Other <= 0) return false
  const now = await $.clock.now()
  const shared = (await keepGet($, 'calib')) as Calib | undefined
  const age = typeof shared?.t === 'number' && Number.isFinite(shared.t) ? now - shared.t : Infinity
  const was = JSON.stringify(ratios)
  if (age < CALIBRATE_MAX_MS && sameBasis(shared?.g, rough)) {
    ratios = ratiosOf(shared)
    return JSON.stringify(ratios) !== was
  }
  // The count takes up to 40 s and its time is written when it ends: a chat that looks meanwhile would start a
  // second one. The one counting says so first; the others take the last ratios.
  const mine = await client($)
  const held = (await keepGet($, 'calibClaim')) as { by?: unknown; at?: unknown } | undefined
  let isMine = !(held && typeof held.by === 'string' && held.by !== mine && typeof held.at === 'number' && now - held.at >= 0 && now - held.at < CALIB_CLAIM_MS)
  if (isMine) {
    await keepSet($, 'calibClaim', { by: mine, at: now })
    const back = (await keepGet($, 'calibClaim')) as { by?: unknown } | undefined
    isMine = !(back && typeof back.by === 'string' && back.by !== mine)
  }
  if (!isMine) {
    ratios = ratiosOf(shared)
    return JSON.stringify(ratios) !== was
  }
  isCounting = true
  try {
    const full = await within($, $.session.usage({ breakdown: 'full' }), FULL_USAGE_TIMEOUT_MS)
    const real = sumGroups(full.context.breakdown?.categories ?? [])
    const next = { ...ratios }
    for (const g of ['Tools', 'Other'] as const) if (rough[g] > 0 && real[g] > 0) next[g] = real[g] / rough[g]
    ratios = next
    await keepSet($, 'calib', { ...next, t: now, g: { Tools: rough.Tools, Other: rough.Other } })
  } catch (error) {
    debug($, `kesin sayım başarısız: ${messageOf(error)}`)
  } finally {
    isCounting = false
  }
  return JSON.stringify(ratios) !== was
}

// shortcut: the engine's own formula is not exposed. Measured (13.12): with the override set it
// compacts at pct% of (window − 20k), never above its usual threshold (window − 33k), while the
// breakdown's threshold leaves the override out. The window is taken back as threshold + 33k, so
// another buffer, or a change to the engine's formula, leaves this an approximation.
const ENGINE_BUFFER = 33_000
const ENGINE_PCT_OFF = 20_000
function engineThreshold(threshold: unknown, override: string | undefined): number | undefined {
  if (positive(threshold) === 0) return undefined
  const tokens = threshold as number
  const raw = override?.trim() ?? ''
  if (!/^\d+(\.\d+)?$/.test(raw)) return tokens
  const pct = Number(raw)
  if (!(pct >= 1 && pct <= 100)) return tokens
  return Math.min(tokens, (pct / 100) * (tokens + ENGINE_BUFFER - ENGINE_PCT_OFF))
}

type Breakdown = NonNullable<SessionUsage['context']['breakdown']>
export type Context = {
  /** the window the % is a share of, and the model's own when it is larger */
  window: number
  modelWindow?: number
  tokens: number
  /** past 100 when over the window (Claude did not compact): the draw stops at 100 */
  percent: number
  categories: Category[]
  /** Claude's own threshold in % of `window`; undefined when it compacts nothing by itself */
  engineAt?: number
  /** the breakdown said Claude's auto compact is off */
  isAutoOff?: boolean
  /** neither a total, a % nor an estimate: how full it is is not known */
  isMissing?: boolean
}

// a compaction window this close to the model's is the model's
const SAME_WINDOW = 0.95

/** The context as the band shows it: a plain reading, and the last breakdown (which may be a few replies older). */
export function contextOf(context: SessionUsage['context'], breakdown: Breakdown | undefined, override: string | undefined): Context {
  const model = positive(context.window)
  const claude = positive(breakdown?.rawMaxTokens)
  const isSmaller = model > 0 && claude > 0 && claude < model * SAME_WINDOW
  const window = isSmaller ? claude : model
  const total = typeof context.tokens === 'number' && Number.isFinite(context.tokens) ? Math.max(0, context.tokens) : undefined
  const rough = sumGroups(breakdown?.categories ?? [])
  let tools = Math.round(rough.Tools * (ratios.Tools ?? 1))
  let other = Math.round(rough.Other * (ratios.Other ?? 1))
  let messages = rough.Messages
  if (total !== undefined) {
    // the groups add up to the reply's real total: Tools and Other as estimated, Messages the rest
    if (tools + other > total) {
      tools = Math.round((tools * total) / Math.max(1, tools + other))
      other = total - tools
    }
    messages = total - tools - other
  }
  // no reply since the chat opened or was compacted: the estimate, by the last count's ratios where there are any
  const used = total ?? (hasRatios() ? messages + tools + other : positive(breakdown?.totalTokens) || messages + tools + other)
  const buffer = (breakdown?.categories ?? []).filter(c => c.kind === 'buffer').reduce((sum, c) => sum + positive(c.tokens), 0)
  const free = window > 0 ? Math.max(0, window - Math.max(used, messages + tools + other) - buffer) : (breakdown?.categories ?? []).filter(c => c.kind === 'free').reduce((sum, c) => sum + positive(c.tokens), 0)
  const categories: Category[] = [
    { name: 'Messages', tokens: messages || (tools + other === 0 ? used : 0), kind: 'used' as const },
    { name: 'Tools', tokens: tools, kind: 'used' as const },
    { name: 'Other', tokens: other, kind: 'used' as const },
    { name: 'Autocompact buffer', tokens: buffer, kind: 'buffer' as const },
    { name: 'Free space', tokens: free, kind: 'free' as const },
  ].filter(c => c.tokens > 0)
  const said = typeof context.percent === 'number' && Number.isFinite(context.percent) ? context.percent : undefined
  // Claude's own % stands where it is over the same window; else the total over the window the band reads against
  const percent = !isSmaller && total !== undefined && said !== undefined ? said : window > 0 ? (used / window) * 100 : (said ?? breakdown?.percentage ?? 0)
  const threshold = breakdown?.isAutoCompactEnabled === false ? undefined : engineThreshold(breakdown?.autoCompactThreshold, override)
  return {
    window,
    ...(isSmaller ? { modelWindow: model } : {}),
    tokens: used,
    percent: Number.isFinite(percent) ? Math.max(0, percent) : 0,
    categories,
    ...(total === undefined && said === undefined && used <= 0 ? { isMissing: true } : {}),
    ...(threshold !== undefined && window > 0 ? { engineAt: (threshold / window) * 100 } : {}),
    ...(breakdown?.isAutoCompactEnabled === false ? { isAutoOff: true } : {}),
  }
}
