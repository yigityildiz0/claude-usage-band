// The plan's limits: the usage service (asked seldom, one chat for all), the figures every reply carries and
// Kadran's, and which of the three stands. Nothing here draws or compacts.
import type { EngineInterface, SessionRateLimit } from 'claude-code'

import type { Limit } from '../types'
import { claudeOf as cetvelClaude, lease as cetvelLease, looked as cetvelLooked, send as cetvelSend, tick as cetvelLook, within } from './cetvel'
import { client, debug, messageOf, type Ask } from './durum'
import { dataDir, get as keepGet, recent, set as keepSet } from './kalici'
import { isScoped, readPlan, type PlanReading } from './plan'
import { WINDOWS, sameWindow } from './tahmin'

// the same allowance, so ask it seldom: when a chat opens, then every 2 minutes,
// one ask for the whole app (Cetvel's lease when it runs, else when
// it was last asked, kept for every chat). Between asks the figures every reply from
// Claude carries keep the band current.
const PLAN_EVERY_MS = 2 * 60_000
// timers drift: a 2-minute tick a moment early still counts as due
const PLAN_SLACK_MS = 10_000
// after a failed ask wait 2, then 5, then 15 minutes, or what the service says
const PLAN_BACKOFF_MS = [120_000, 300_000, 900_000]
// a hook may run 10 s: the ask gives up before that
const PLAN_TIMEOUT_MS = 8_000

type Backoff = { until: number; failures: number; error: string }
class AskError extends Error {
  constructor(
    readonly code: string,
    readonly retryAfterMs?: number,
  ) {
    super(code)
  }
}

// The plan's limits, as the app's "Plan usage limits" panel reads them: the account's
// usage endpoint, through the session's own credential (the plugin never sees it).
async function fetchPlan($: EngineInterface): Promise<PlanReading | null> {
  let auth: Awaited<ReturnType<EngineInterface['session']['authorize']>>
  try {
    auth = await within($, $.session.authorize(), PLAN_TIMEOUT_MS)
  } catch (error) {
    if (error instanceof Error && error.message === 'zaman aşımı') throw new AskError('timeout')
    throw error
  }
  // no Claude login (an API key, a gateway): there is no plan to ask about
  if (!auth || auth.kind !== 'bearer') return null
  let res: Awaited<ReturnType<EngineInterface['http']['fetch']>>
  try {
    res = await within(
      $,
      $.http.fetch('https://api.anthropic.com/api/oauth/usage', {
        auth: auth.handle,
        headers: { 'anthropic-beta': 'oauth-2025-04-20', 'content-type': 'application/json' },
      }),
      PLAN_TIMEOUT_MS,
    )
  } catch (error) {
    throw new AskError(error instanceof Error && error.message === 'zaman aşımı' ? 'timeout' : 'offline')
  }
  if (!res.ok) {
    const header = Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === 'retry-after')?.[1]
    const seconds = Number(Array.isArray(header) ? header[0] : header)
    const retry = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined
    throw new AskError(res.status === 429 ? 'rate_limited' : `http:${res.status}`, retry)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(res.text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad')
  } catch {
    throw new AskError('bad_response')
  }
  // limits[] first (the plan's shape and the model counters), the older keys the way back
  const plan = readPlan(parsed)
  if (!plan) throw new AskError('no_limits')
  return plan
}

type Saved = { at: number; limits: Limit[]; known?: boolean }
/** Whether 2 minutes have passed since any chat asked the service: one read, so the loop may look often. */
export async function isAskDue($: EngineInterface, now: number): Promise<boolean> {
  const asked = await keepGet($, 'planAskedAt')
  return !(typeof asked === 'number' && Number.isFinite(asked)) || now - asked >= PLAN_EVERY_MS - PLAN_SLACK_MS
}

const isSaved = (v: unknown): v is Saved =>
  !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as Saved).at === 'number' && Number.isFinite((v as Saved).at) && Array.isArray((v as Saved).limits)

// this chat's own reading from its replies, and when it last changed. The first sight
// of it (after a load or a reload) has no known age: the session says only what its last
// reply carried, not when. It then ranks below any reading with a known, recent time.
let live: Saved | undefined
/** This chat's own reading, for the pace (a reopened chat's first jump is read from it). */
export const liveReading = (): Saved | undefined => live
let isFirstSight = false

// The plan answer's key names and types, kept once (and again when they change) in this
// mod's own data folder: no value, no token. What shape an Ultra answer has (is
// five_hour missing or null?) can be read from it.
async function noteShape($: EngineInterface, shape: Record<string, unknown>, now: number): Promise<void> {
  try {
    const sig = JSON.stringify(shape)
    if ((await keepGet($, 'shapeSig')) === sig) return
    const dir = await dataDir($)
    if (!dir) return
    await $.fs.write(`${dir}/usage-alanlari.json`, JSON.stringify({ surum: 1, tarih: new Date(now).toISOString(), ...shape }, null, 2))
    await keepSet($, 'shapeSig', sig)
  } catch {
    // a note that could not be written is tried again with the next answer
  }
}

// what other chats keep in the store (their figures, the plan's shape) is looked at this often between asks
export const SHARED_READ_MS = 15_000

// a second ask this soon after the last is never made, a press's included
const PLAN_MIN_GAP_MS = 5_000
// an ask at opening (and at a reload) is made when the last one is older than this
const OPEN_MIN_GAP_MS = 20_000
// another chat's claim to ask this recent is respected
const CLAIM_MS = 10_000
// readings from the service or Cetvel at most this old rank above the session's first sight
const FRESH_MS = 10 * 60_000

// Three sources, and the newest wins: the usage service (asked seldom, shared by every
// chat), the figures each reply from Claude carries (this chat's, stamped when they
// last changed) and Cetvel's (any chat's, while it runs). A window that has reset since is dropped.
export async function limitsOf(
  $: EngineInterface,
  rateLimits: SessionRateLimit[],
  now: number,
  ask: Ask,
): Promise<{ limits: Limit[]; at?: number; error?: string; absent: string[]; hasPlan: boolean; isAgeUnknown: boolean }> {
  if (rateLimits.length > 0) {
    const limits = rateLimits.map(r => ({
      kind: r.kind,
      percentUsed: Number.isFinite(r.percentUsed) ? Math.max(0, r.percentUsed) : 0,
      resetsAt: r.resetsAt,
    }))
    if (!live) {
      live = { at: now, limits, known: false }
      isFirstSight = true
    } else if (JSON.stringify(live.limits) !== JSON.stringify(limits)) {
      live = { at: now, limits, known: true }
      cetvelSend('yanit_ratelimits', limits, await client($), now)
    }
  }
  const stored = await recent($, 'limits', now, ask === 'no' ? SHARED_READ_MS : 0)
  let saved = isSaved(stored) ? stored : undefined
  // The first sight goes to the service only when nothing better is known: its age is not,
  // and sent with the time of now it would pass for a fresh reading to every other chat
  if (isFirstSight && live) {
    isFirstSight = false
    const other = cetvelClaude(now)
    const hasBetter = (saved && now - saved.at < FRESH_MS) || (other && now - other.at < FRESH_MS)
    if (!hasBetter) cetvelSend('yanit_ratelimits', live.limits, await client($), now)
  }
  const back = (await recent($, 'planBackoff', now, ask === 'no' ? SHARED_READ_MS : 0)) as Backoff | undefined
  let backoff = back && typeof back.until === 'number' && Number.isFinite(back.until) ? back : undefined
  // when the service was last asked, by any chat: only a look that may ask needs it
  const asked = ask === 'no' ? 0 : await keepGet($, 'planAskedAt')
  const askedAt = typeof asked === 'number' && Number.isFinite(asked) ? asked : 0
  const isFree = now >= (backoff?.until ?? 0)
  const sinceAsk = now - askedAt
  const isDue =
    ask === 'now'
      ? sinceAsk >= PLAN_MIN_GAP_MS
      : ask === 'open'
        ? sinceAsk >= OPEN_MIN_GAP_MS
        : ask === 'due' && sinceAsk >= PLAN_EVERY_MS - PLAN_SLACK_MS
  // with Cetvel running, one chat holds the 2-minute lease and asks; the rest read its
  // answer. A chat that has not looked at Cetvel yet (just opened: the exact count's
  // ask can come before the opening one) looks first, else its lease reads 'none'
  if (isDue && isFree && !cetvelLooked()) await cetvelLook($, now)
  if (isDue && isFree && (await cetvelLease($, await client($), now)) !== 'refused' && (await claimAsk($, now))) {
    try {
      const plan = await fetchPlan($)
      if (plan) {
        saved = { at: now, limits: plan.limits }
        await keepSet($, 'limits', saved)
        await keepSet($, 'planLimits', saved)
        // the plan's own answer is the shape of the plan: a window it leaves out (Ultra has
        // no 5 hour one) is not running anywhere, whatever an older reading or Cetvel holds.
        // A later answer that has it again (back to Max) brings the window back at once
        await keepSet($, 'planShape', { at: now, absent: plan.absent })
        await noteShape($, plan.shape, now)
        cetvelSend('oauth_usage', plan.limits, await client($), now, plan.raw)
      }
      if (backoff) await keepSet($, 'planBackoff', { until: 0, failures: 0, error: '' })
      backoff = undefined
    } catch (error) {
      const failures = (backoff?.failures ?? 0) + 1
      const wait =
        error instanceof AskError && error.retryAfterMs !== undefined
          ? error.retryAfterMs
          : PLAN_BACKOFF_MS[Math.min(failures - 1, PLAN_BACKOFF_MS.length - 1)]!
      // the band says it in its own words; the engine's own goes to the debug log
      if (!(error instanceof AskError)) debug($, `kullanım sorusu: ${messageOf(error)}`)
      backoff = { until: now + wait, failures, error: error instanceof AskError ? error.code : 'unknown' }
      await keepSet($, 'planBackoff', backoff)
    }
  }
  const shared = cetvelClaude(now)
  const absent = await absentKinds($, now, shared)
  const strip = (r: Saved | undefined): Saved | undefined =>
    r && absent.size > 0 ? { ...r, limits: r.limits.filter(l => !absent.has(l.kind)) } : r
  const candidates = [strip(saved), strip(live), strip(shared ? { at: shared.at, limits: shared.limits } : undefined)].filter(
    (r): r is Saved => r !== undefined && r.limits.length > 0,
  )
  // the session's first sight has no known age: below any reading that has a recent one
  const hasRecent = candidates.some(r => r.known !== false && now - r.at < FRESH_MS)
  const rank = (r: Saved) => (r.known === false && hasRecent ? -1 : r.at)
  const sources = [...candidates].sort((x, y) => rank(y) - rank(x))
  const newest = sources[0]
  // a window the newest reading lacks (Cetvel fed by a status line with the 5 hour one
  // alone, a reply carrying no model counter) is taken from the next newest that has it,
  // never shown as not running
  const kinds = new Set<string>([...Object.keys(WINDOWS), ...sources.flatMap(s => s.limits.map(l => l.kind).filter(isScoped))])
  const pick: Saved | undefined = newest && {
    at: newest.at,
    limits: [
      ...newest.limits,
      ...[...kinds]
        .filter(kind => !absent.has(kind) && !newest.limits.some(l => l.kind === kind))
        .map(kind => sources.find(s => s.limits.some(l => l.kind === kind))?.limits.find(l => l.kind === kind))
        .filter((l): l is Limit => l !== undefined),
    ],
  }
  // newer reply figures go to the store too, so other chats get them
  if (live && live.known !== false && newest === live && (!saved || live.at > saved.at)) await keepSet($, 'limits', { at: live.at, limits: live.limits })
  // The reply figures run behind the usage service, which the app's panel reads: whole
  // percents, and seen at 18 for an hour while the service said 19.0. Use only climbs
  // within a window, so a newer reply figure below the service's last answer is stale:
  // the higher of the two is kept. Above it, the reply's is news.
  const planned = await recent($, 'planLimits', now, ask === 'no' ? SHARED_READ_MS : 0)
  const plan = isSaved(planned) ? planned : undefined
  const finer = (l: Limit): Limit => {
    const pct = Number.isFinite(l.percentUsed) ? Math.max(0, l.percentUsed) : 0
    const p = plan?.limits.find(x => x.kind === l.kind)
    return p && sameWindow(p.resetsAt, l.resetsAt) && Number.isFinite(p.percentUsed) && p.percentUsed > pct
      ? { ...l, percentUsed: p.percentUsed }
      : { ...l, percentUsed: pct }
  }
  // a window that has reset (or holds an unparseable reset) stays, at 0: the forecast reads it as not running
  const limits = (pick?.limits ?? []).map(l => {
    const resetMs = l.resetsAt !== undefined ? Date.parse(l.resetsAt) : NaN
    return l.resetsAt !== undefined && (!Number.isFinite(resetMs) || resetMs <= now) ? { kind: l.kind, percentUsed: 0, ...(l.label ? { label: l.label } : {}) } : finer(l)
  })
  // the reading's age: its own time when it is known; else (the session's first sight)
  // the plan's last answer, the only time there is
  const isAgeUnknown = newest !== undefined && newest.known === false
  const at = isAgeUnknown ? plan?.at : pick?.at
  return { limits, at, error: backoff?.error || undefined, absent: [...absent], hasPlan: plan !== undefined, isAgeUnknown }
}

// One chat asks at a time, with no service to hand out a lease: a chat writes its claim,
// reads it back, and asks only when it is the one that stands (and no other chat's claim
// is a few seconds old). Between chats of the one machine this narrows a race to the
// moment two write in the same instant, which the read-back then settles for most.
async function claimAsk($: EngineInterface, now: number): Promise<boolean> {
  const mine = await client($)
  const held = (await keepGet($, 'planClaim')) as { by?: unknown; at?: unknown } | undefined
  if (held && typeof held.by === 'string' && held.by !== mine && typeof held.at === 'number' && now - held.at >= 0 && now - held.at < CLAIM_MS) return false
  await keepSet($, 'planClaim', { by: mine, at: now })
  const back = (await keepGet($, 'planClaim')) as { by?: unknown } | undefined
  if (back && typeof back.by === 'string' && back.by !== mine) return false
  await keepSet($, 'planAskedAt', now)
  return true
}

// How long the plan's last answer counts as its shape with no newer one (asks fail,
// the service is down): a plan changed back gets its window again on the next answer.
const SHAPE_KEEP_MS = 3 * 24 * 3_600_000
type PlanShape = { at: number; absent: string[] }
const isShape = (v: unknown): v is PlanShape =>
  !!v && typeof v === 'object' && typeof (v as PlanShape).at === 'number' && Array.isArray((v as PlanShape).absent)

/**
 * The window kinds the plan's last answer left out (Ultra: five_hour), while that answer
 * stands. With no answer to go by, Kadran's plan code is a second signal: an Ultra plan has
 * no 5 hour window (the first answer, or the first one after the shape expired, settles it).
 */
async function absentKinds($: EngineInterface, now: number, shared?: { plan?: string }): Promise<Set<string>> {
  const shape = await recent($, 'planShape', now, SHARED_READ_MS)
  if (!isShape(shape) || now - shape.at > SHAPE_KEEP_MS) return shared?.plan === 'ultra' ? new Set(['five_hour']) : new Set()
  // never every window: an answer that left all out is no shape at all
  const kinds = shape.absent.filter(k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(WINDOWS, k))
  return new Set(kinds.length < Object.keys(WINDOWS).length ? kinds : [])
}
