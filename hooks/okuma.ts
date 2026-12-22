// One reading of everything the band shows: the context, the plan's limits, the pace. The loop (dongu.ts) and the
// hooks (register.tsx) ask for one; the state is written only when something a person can see has changed.
//
// The plain usage read is free (what the engine already holds). The breakdown is worked out from the whole
// conversation, so it is asked for only when the total has moved, or once a minute while nothing does.
import type { EngineInterface, SessionUsage } from 'claude-code'

import type { Snapshot } from '../types'
import { contextOf, sumGroups, type Sums } from './baglam'
import { staleLine, tokens } from './ciz/parcalar'
import { ewmaNow, tick as kadranLook, viewOf, within } from './cetvel'
import { stringsOf } from './dil'
import { type Ask, debug, isUnseated, messageOf, proc, readSnapshot, reseat, updateOthers, updateSnapshot } from './durum'
import { limitsOf } from './limitler'
import { loadAuto, noteTotal, rescaleAuto, watchAuto } from './sikistirma'
import { detailNoteOf, headline, markerOf, shownPercent } from './tahmin'
import { forecastsOf, isOpeningNow, noteOpened, shareForecast, trackPace, warnEarly } from './tempo'

/** Work that has not answered for this long is taken for lost, and a new run may start. */
const WORK_STUCK_MS = 45_000

type Breakdown = NonNullable<SessionUsage['context']['breakdown']>
const BREAKDOWN_MAX_MS = 60_000
const BREAKDOWN_IDLE_MAX_MS = 5 * 60_000
const LONG_IDLE_MS = 10 * 60_000
let breakdown: { value: Breakdown | undefined; key: string; at: number } | undefined

// a read that never answers is given up after this, and the next tick reads again
const USAGE_MAX_MS = 10_000

/** The usage with every part in place: one the engine leaves out, or answers as null, reads as "not known". */
function whole(u: SessionUsage): SessionUsage {
  const limits = Array.isArray(u?.rateLimits) ? u.rateLimits.filter(r => r && typeof r.kind === 'string' && Number.isFinite(r.percentUsed)) : []
  return { ...u, context: u?.context ?? ({ window: 0 } as SessionUsage['context']), rateLimits: limits }
}
const keyOf = ({ context: c }: SessionUsage): string => `${c.window}|${c.tokens}|${c.percent}`

let modelSeen: string | undefined
/**
 * Whether the figures are of another conversation or another model than the last look's. No figure is read for it: two
 * names the engine holds, so an idle chat may ask at every tick. (A compaction says so itself: sikistirma.ts.)
 */
export async function hasMoved($: EngineInterface): Promise<boolean> {
  if (await isUnseated($)) return true
  const was = modelSeen
  modelSeen = await $.session.model()
  if (was === undefined || was === modelSeen) return false
  forgetBreakdown()
  return true
}

/** The next reading works the breakdown out again, whatever the total says (a compaction, another conversation). */
export function forgetBreakdown(): void {
  breakdown = undefined
}

/** The usage as the engine holds it, with a breakdown that still matches it. */
async function readUsage($: EngineInterface, now: number): Promise<{ usage: SessionUsage; breakdown: Breakdown | undefined }> {
  const plain = whole(await within($, $.session.usage(), USAGE_MAX_MS))
  const key = keyOf(plain)
  const maxAge = now - proc.lastActiveAt > LONG_IDLE_MS ? BREAKDOWN_IDLE_MAX_MS : BREAKDOWN_MAX_MS
  if (breakdown && breakdown.key === key && now >= breakdown.at && now - breakdown.at < maxAge) return { usage: plain, breakdown: breakdown.value }
  // the estimate is an extra: without it (late, refused) the plain figures still say how full the context is
  const usage = await within($, $.session.usage({ breakdown: 'summary' }), USAGE_MAX_MS).then(whole, () => plain)
  breakdown = { value: usage.context.breakdown, key, at: now }
  return { usage, breakdown: breakdown.value }
}

/** The free estimate of the three groups, as last read. */
export const roughSums = (): Sums => sumGroups(breakdown?.value?.categories ?? [])

let othersJson = 'null'
export async function lookKadran($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  await kadranLook($, now)
  await syncOthers($, now)
}
async function syncOthers($: EngineInterface, now: number): Promise<void> {
  const next = viewOf(now)
  const json = JSON.stringify(next)
  if (json === othersJson) return
  othersJson = json
  await updateOthers($, () => next)
}

// What a person can see of a snapshot, as text: the same text is the same draw. (The reading itself goes on in
// between: the ticks of a pace, a few tokens, a second of the clock are no reason to draw.)
function seenOf(next: Snapshot, now: number): string {
  const list = forecastsOf(next, now)
  return JSON.stringify([
    next.window,
    next.modelWindow,
    tokens(next.tokens),
    Math.round(next.percent),
    next.categories.map(c => [c.name, tokens(c.tokens)]),
    next.engineAt === undefined ? null : Math.round(next.engineAt),
    list.map(f => [f.kind, f.status, f.level, shownPercent(f.percent), Math.round(markerOf(f) ?? -1), detailNoteOf(f, now, proc.lang)]),
    headline(list, now, proc.lang)?.text,
    staleLine(next, now, proc.lang, list.length > 0)?.text,
    next.absent,
    next.isContextMissing,
  ])
}

let isRefreshing = false
let refreshSince = 0
// each run has a number: a run taken for lost (see WORK_STUCK_MS) that comes back late
// finds a newer one running and leaves the flag alone
let refreshRun = 0
// an ask that arrived while a look was running: done right after it, not dropped
let pendingAsk: Ask = 'no'
let lastSeen = ''
let hadError = false

// 'now' outranks 'open' outranks 'due' outranks none
const askRank: Record<Ask, number> = { no: 0, due: 1, open: 2, now: 3 }

export async function refresh($: EngineInterface, ask: Ask = 'no'): Promise<void> {
  const now = await $.clock.now()
  if (isRefreshing) {
    if (now - refreshSince < WORK_STUCK_MS) {
      if (askRank[ask] > askRank[pendingAsk]) pendingAsk = ask
      return
    }
    debug($, 'bir okuma yanıt vermedi, yeniden başlatılıyor')
  }
  isRefreshing = true
  refreshSince = now
  const run = ++refreshRun
  try {
    // the engine started the state over (a /clear, a /resume): what a person set goes back, and every figure is
    // read and written again, though it may read the same as the last one drawn
    if (await isUnseated($)) {
      await reseat($)
      resetReading()
      proc.isBusy = false
      proc.isWorking = false
    }
    const chat = proc.chat
    await loadAuto($)
    if (chat !== undefined && chat !== proc.chat) forgetBreakdown()
    let failure: unknown
    const { usage, breakdown: parts } = await readUsage($, now).catch(async error => {
      // with figures on the band they stand; with none, the rest of the band is still drawn and says what is missing
      if ((await readSnapshot($)) !== null) throw error
      failure = error
      return { usage: whole({} as SessionUsage), breakdown: undefined }
    })
    const total = typeof usage.context.tokens === 'number' && Number.isFinite(usage.context.tokens) ? Math.max(0, usage.context.tokens) : undefined
    // what the chat opened with, before its first turn here (a reopened chat may
    // already carry its last reply's total, so not only while that is blank)
    if (await isOpeningNow($)) noteOpened(Math.max(sumGroups(parts?.categories ?? []).Messages, total ?? 0))
    if (failure === undefined) await noteTotal($, total)
    const context = contextOf(usage.context, parts, await $.env.get('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE'))
    await rescaleAuto($, context.window, context.modelWindow)

    const { limits, at: limitsAt, error: limitsError, absent, hasPlan, isAgeUnknown } = await limitsOf($, usage.rateLimits, now, ask)
    const pace = await trackPace($, limits, now)
    // Kadran's EWMA pace, for the windows it has one for (forecast() checks the reset matches)
    const ewma = Object.fromEntries(Object.entries(ewmaNow(now) ?? {}).filter(([kind]) => limits.some(l => l.kind === kind)))
    await warnEarly($, limits, pace, ewma, now)
    await shareForecast($, limits, pace, ewma, now)
    const next: Snapshot = {
      window: context.window,
      ...(context.modelWindow !== undefined ? { modelWindow: context.modelWindow } : {}),
      tokens: context.tokens,
      percent: Math.min(100, context.percent),
      total: context.categories.reduce((sum, c) => sum + c.tokens, 0) || context.window,
      categories: context.categories,
      limits,
      ...(limitsAt !== undefined ? { limitsAt } : {}),
      ...(limitsError ? { limitsError } : {}),
      ...(Object.keys(pace).length > 0 ? { pace } : {}),
      ...(Object.keys(ewma).length > 0 ? { ewma } : {}),
      ...(absent.length > 0 ? { absent } : {}),
      ...(hasPlan ? { hasPlan: true as const } : {}),
      ...(isAgeUnknown ? { isAgeUnknown: true as const } : {}),
      ...(context.engineAt !== undefined ? { engineAt: context.engineAt } : {}),
      ...(context.isMissing ? { isContextMissing: true as const } : {}),
    }
    await watchAuto($, context.percent, context.engineAt)
    const seen = seenOf(next, now)
    if (seen !== lastSeen) {
      lastSeen = seen
      await updateSnapshot($, () => next)
      // the last draw had nothing to show: should the write not reach it, it is asked for by name
      if (proc.isDrawnBlank) $.ui.invalidate('ui.render')
    }
    await syncOthers($, now)
    if (failure !== undefined) throw failure
    if (hadError) $.ui.status(undefined)
    hadError = false
  } catch (error) {
    debug($, `yenileme: ${messageOf(error)}`)
    $.ui.status(stringsOf(proc.lang).statusReadError)
    hadError = true
  } finally {
    if (run === refreshRun) isRefreshing = false
  }
  if (run !== refreshRun) return
  if (pendingAsk !== 'no') {
    const queued = pendingAsk
    pendingAsk = 'no'
    await refresh($, queued)
  }
}

/** A fresh start of the mod in this chat: the next reading asks for everything, and draws. */
export function resetReading(): void {
  breakdown = undefined
  othersJson = 'null'
  lastSeen = ''
}
