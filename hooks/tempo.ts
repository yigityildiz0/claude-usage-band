// The pace: what past windows teach, the early warning, and the forecasts a draw shows (and piksel-ofis reads).
import type { EngineInterface } from 'claude-code'

import type { Ewma, Limit, PaceOf, Snapshot } from '../types'
import { proc, readOpening, readSnapshot, thisChat, updateOpening } from './durum'
import { capMap, capSet } from './kaynak'
import { get as keepGet, recent, set as keepSet } from './kalici'
import { SHARED_READ_MS, liveReading } from './limitler'
import { isScoped, isShown } from './plan'
import { FORECAST_FILE, writeSharedFile } from './shared'
import { SAME_WINDOW_MS, TYPICAL_DEFAULT, WINDOWS, earlyText, forecast, isEarly, sameWindow, specOf, type Forecast } from './tahmin'

// What the forecast learns, shared by every chat: how far each past window got (its
// peak, the last few kept), and the running one's peak and skipped %.
type PaceWindow = { resetsAt: number; peak: number; skip: number }
type PaceStore = { finals: Record<string, number[]>; windows: Record<string, PaceWindow> }
const FINALS_KEPT = 8

// A chat reopened with a long history re-reads it all on its first reply: one big jump
// in usage. Its first turn notes the limits it started from; the first new reading
// that moved is that jump, and is left out of the pace. Only for a chat that opened
// with this much already in it (a new chat's first reply is real work).
const RESUME_MIN_TOKENS = 20_000
let openMessages = 0
/** What the chat opened with, before its first turn here. */
export const noteOpened = (tokens: number): void => {
  openMessages = tokens
}
// opening until this chat's first main turn starts (the `opening` state, which a reload keeps)
export async function isOpeningNow($: EngineInterface): Promise<boolean> {
  const op = await readOpening($)
  return !op.done || op.chat !== (await thisChat($))
}
let spikeFrom: { at: number; limits: Limit[] } | undefined
/** A main turn starts: a long chat just reopened notes the limits its first reply jumps from. */
export async function noteTurnStart($: EngineInterface): Promise<void> {
  if (!(await isOpeningNow($))) return
  const chat = await thisChat($)
  await updateOpening($, () => ({ chat, done: true }))
  const snap = await readSnapshot($)
  if (snap && snap.limits.length > 0 && openMessages >= RESUME_MIN_TOKENS) spikeFrom = { at: await $.clock.now(), limits: snap.limits }
}
/** The first reply is done: whatever it used, the jump is behind it. */
export const noteTurnEnd = (): void => {
  spikeFrom = undefined
}

function median(list: number[] | undefined): number | undefined {
  if (!list || list.length === 0) return undefined
  const s = list.filter(n => typeof n === 'number' && Number.isFinite(n)).sort((a, b) => a - b)
  if (s.length === 0) return undefined
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

// the jump the reopened chat's first reply made, once a reading after it has moved
function takeSpike(): Record<string, number> | undefined {
  const live = liveReading()
  if (!spikeFrom || !live || live.at <= spikeFrom.at) return undefined
  const jump: Record<string, number> = {}
  for (const l of live.limits) {
    const before = spikeFrom.limits.find(b => b.kind === l.kind)
    if (before && sameWindow(before.resetsAt, l.resetsAt) && Number.isFinite(l.percentUsed) && Number.isFinite(before.percentUsed) && l.percentUsed > before.percentUsed) {
      jump[l.kind] = l.percentUsed - before.percentUsed
    }
  }
  if (Object.keys(jump).length === 0) return undefined
  spikeFrom = undefined
  return jump
}

function paceStore(v: unknown): PaceStore {
  const p = v as PaceStore | undefined
  return p && typeof p === 'object' && !Array.isArray(p) && p.finals && typeof p.finals === 'object' && p.windows && typeof p.windows === 'object'
    ? p
    : { finals: {}, windows: {} }
}

export async function trackPace($: EngineInterface, limits: Limit[], now: number): Promise<Record<string, PaceOf>> {
  const spike = takeSpike()
  const saved = paceStore(await recent($, 'pace', now, SHARED_READ_MS))
  let isChanged = false
  const pace: Record<string, PaceOf> = {}
  for (const l of limits) {
    const resetsAt = l.resetsAt ? Date.parse(l.resetsAt) : NaN
    if (!specOf(l.kind) || !Number.isFinite(resetsAt) || resetsAt <= now) continue
    const used = Number.isFinite(l.percentUsed) ? Math.max(0, l.percentUsed) : 0
    let w = saved.windows[l.kind]
    if (!w || !Number.isFinite(w.resetsAt) || Math.abs(w.resetsAt - resetsAt) > SAME_WINDOW_MS) {
      // a new window: the last one's peak is how far it got
      if (w && Number.isFinite(w.peak) && w.peak > 0) saved.finals[l.kind] = [...(saved.finals[l.kind] ?? []), w.peak].slice(-FINALS_KEPT)
      w = { resetsAt, peak: used, skip: 0 }
      saved.windows[l.kind] = w
      isChanged = true
    } else if (used > w.peak) {
      w.peak = used
      isChanged = true
    }
    const jump = spike?.[l.kind]
    if (jump) {
      w.skip = Math.min(w.peak, (Number.isFinite(w.skip) ? w.skip : 0) + jump)
      isChanged = true
    }
    const finals = saved.finals[l.kind]
    pace[l.kind] = { typical: median(finals) ?? TYPICAL_DEFAULT, skip: Number.isFinite(w.skip) ? w.skip : 0, n: finals?.length ?? 0 }
  }
  if (isChanged) await keepSet($, 'pace', saved)
  return pace
}

// An early warning toasts once a window: in one chat, the rest see it was said
const warned = new Set<string>()
// a warning needs the run-out to hold for this long (a reading or two never warns)
const EARLY_CONFIRM_MS = 90_000
const earlySince = new Map<string, number>()
export async function warnEarly($: EngineInterface, limits: Limit[], pace: Record<string, PaceOf>, ewma: Record<string, Ewma>, now: number): Promise<void> {
  for (const l of limits) {
    // an early warning only for a window the band shows
    if (!isShown(l.kind, proc.bandView)) continue
    const f = forecast(l, now, pace[l.kind], ewma[l.kind])
    const key = f ? `${f.kind}:${Math.round(f.resetsAt / 60_000)}` : l.kind
    if (!f || !isEarly(f)) {
      earlySince.delete(key)
      continue
    }
    const since = earlySince.get(key) ?? now
    earlySince.set(key, since)
    capMap(earlySince, 64)
    if (now - since < EARLY_CONFIRM_MS) continue
    if (warned.has(key)) continue
    warned.add(key)
    capSet(warned, 64)
    const rawSaid = await keepGet($, 'earlyWarned')
    const said = rawSaid && typeof rawSaid === 'object' && !Array.isArray(rawSaid) ? (rawSaid as Record<string, number>) : {}
    if (said[key]) continue
    const fresh = Object.fromEntries(Object.entries(said).filter(([, t]) => typeof t === 'number' && Number.isFinite(t) && now - t < 8 * 24 * 3_600_000))
    await keepSet($, 'earlyWarned', { ...fresh, [key]: now })
    $.ui.toast(earlyText(f, now, proc.lang))
  }
}

// What the band forecast, for piksel-ofis (shared.ts FORECAST_FILE): the office takes this pace, so the two never
// disagree on one window (it takes a pace up to 3 minutes old). Every window the plan reports, shown or not: on a
// change, at most every 30 s, and once in 2 minutes while nothing moves.
const SHARE_MIN_MS = 30_000
const SHARE_KEEP_MS = 2 * 60_000
let sharedAt = 0
let sharedKey = ''
export async function shareForecast($: EngineInterface, limits: Limit[], pace: Record<string, PaceOf>, ewma: Record<string, Ewma>, now: number): Promise<void> {
  const list = limits
    .map(l => forecast(l, now, pace[l.kind], ewma[l.kind]))
    .filter((f): f is Forecast => f !== null && (f.status === 'ok' || f.status === 'out'))
    .map(f => ({ kind: f.kind, percent: f.percent, resetsAt: f.resetsAt, status: f.status, projected: f.projected, runOutAt: Number.isFinite(f.runOutAt) ? f.runOutAt : 0 }))
  const key = JSON.stringify(list.map(f => [f.kind, f.status, Math.round(f.projected), Math.round(f.runOutAt / 60_000)]))
  if (now - sharedAt < (key === sharedKey ? SHARE_KEEP_MS : SHARE_MIN_MS)) return
  sharedKey = key
  sharedAt = now
  await writeSharedFile($, FORECAST_FILE, JSON.stringify({ at: now, list }))
}

// The forecasts a draw shows, worked out once a minute for a reading, not on every draw
let memo: { key: string; list: Forecast[] } | undefined
/** The option that says which windows are shown changed: the forecasts are worked out again. */
export const forgetForecasts = (): void => {
  memo = undefined
}
export function forecastsOf(snap: Snapshot, now: number): Forecast[] {
  const rawLimits = Array.isArray(snap.limits) ? snap.limits : []
  const absent = new Set(Array.isArray(snap.absent) ? snap.absent : [])
  const key = `${proc.bandView}|${Math.floor(now / 60_000)}|${JSON.stringify(rawLimits)}|${JSON.stringify(snap.pace ?? {})}|${JSON.stringify(snap.ewma ?? {})}|${[...absent].join(',')}`
  if (memo?.key === key) return memo.list
  // only synthesize the Claude windows when at least one known Claude window is present
  // (a gateway with only `spend_limit` will not fabricate fake idle 5h/7d windows), and
  // never one the plan does not have (Ultra: no 5 hour window)
  const hasKnown = rawLimits.some(l => Object.prototype.hasOwnProperty.call(WINDOWS, l.kind))
  const known = !hasKnown
    ? []
    : [
        ...Object.keys(WINDOWS)
          .filter(kind => !absent.has(kind))
          .map(kind => rawLimits.find(l => l.kind === kind) ?? { kind, percentUsed: 0 }),
        // a model's own weekly counter: drawn only when the plan reports it, never made up
        ...rawLimits.filter(l => isScoped(l.kind)),
      ]
  const list = known
    .filter(l => isShown(l.kind, proc.bandView))
    .map(l => forecast(l, now, snap.pace?.[l.kind], snap.ewma?.[l.kind]))
    .filter((f): f is Forecast => f !== null)
  memo = { key, list }
  return list
}
