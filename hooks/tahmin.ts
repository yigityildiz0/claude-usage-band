// The forecast, kept apart from the drawing: pure functions of a reading, the time and
// the learned pace, so the band, the toasts and the strip all read one answer.
import type { Ewma, Limit, PaceOf } from '../types'
import { NB, localeTag, stringsOf, whole, type Lang } from './dil'
import { isScoped } from './plan'

export { NB }

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR
// `maxPerHour`: the fastest pace (% of the window an hour) a Cetvel forecast may give
// before it is taken for a glitch. The 5 hour window can fill in an hour; the weekly one
// cannot fill inside one 5 hour window (that one holds you back first), so 100% in 5h.
export const WINDOWS: Record<string, { label: string; adj: string; ms: number; maxPerHour: number }> = {
  five_hour: { label: '5 Saat', adj: '5 saatlik', ms: 5 * HOUR, maxPerHour: 100 },
  seven_day: { label: 'Haftalık', adj: 'haftalık', ms: 7 * DAY, maxPerHour: 100 / 5 },
}

type WindowSpec = { label: string; adj: string; ms: number; maxPerHour: number }
/** A window's spec: a model's weekly counter runs on the weekly clock. */
export const specOf = (kind: string): WindowSpec | undefined => WINDOWS[kind] ?? (isScoped(kind) ? WINDOWS.seven_day : undefined)

/** 0 fine, 1 watch it, 2 near or at the end: the band picks its colours from this */
export type Level = 0 | 1 | 2

export type Forecast = {
  kind: string
  label: string
  percent: number
  resetsAt: number
  /** 'idle': no window running (unused, or reset): 0% until the next message starts one */
  status: 'hit' | 'ok' | 'out' | 'idle'
  projected: number
  runOutAt: number
  level: Level
  /** too little of the window seen (or no past window learned) to trust: shown as "tahmini"/"est." */
  isRough: boolean
  /** whose pace: Cetvel's EWMA of its samples, or the band's own blend */
  basis: 'cetvel' | 'yerel'
  /** the lowest use at reset the service's own range allows (% of the window), when it gives one */
  lowEnd?: number
}

// The pace a window is forecast at: your usual one (the median of how far your past
// windows got) blended with this window's own, which takes over as the window runs: it
// counts for half a quarter of the way in. Early jumps barely move it. `skip`: the %
// the first reply of a reopened chat took re-reading its old context, a one-off left
// out of the pace (still in the % used).
// With Cetvel running and holding a forecast for this very window (its reset within a
// few minutes of this one's), its EWMA pace is taken instead: it reads every sample of
// every chat, where the band sees only its own readings. Not a 'deneysel' (unchecked)
// one for a window of a day or more: Cetvel itself keeps those out of its own warnings,
// since half its pace is the last half hour's, and a short busy spell spread over the
// rest of a week reads as a week run out. There the band's damped blend stays.
export const TYPICAL_DEFAULT = 50
const TRUST = 0.25
// a forecast is rough before a quarter of the window, or before half of it while no
// past window has been learned yet
const ROUGH_BEFORE = 0.25
const ROUGH_UNLEARNED_BEFORE = 0.5

// A limit's level by what is used, as the band shows it: amber from 75%, red from 90%
export const LIMIT_AMBER_AT = 75
export const LIMIT_RED_AT = 90
// The pace raises the level only once something is really used: a window opens green. A
// firm run-out forecast turns it amber from 30% used and red from 85%; a rough one amber from 60%.
export const PACE_AMBER_AT = 30
export const PACE_RED_AT = 85
export const PACE_ROUGH_AMBER_AT = 60
// Fewer whole-percent steps than this since the window opened (or since the opening jump) is
// one or two readings, not a pace: the forecast stays "tahmini" and warns nothing.
export const MIN_STEPS = 3
// a pace read from the service may not be above this many times what the window's own
// readings allow (used plus one whole step, over the time gone) in a window of a day or more
const SERVICE_PACE_CAP = 4

/** The % as the band writes it: 99.6 is not full, so it reads 99 until it is 100. */
export function shownPercent(p: number): number {
  if (!Number.isFinite(p)) return 0
  return p >= 100 ? 100 : Math.max(0, Math.min(99, Math.round(p)))
}

export function usedLevel(p: number): Level {
  const shown = shownPercent(p)
  return shown >= LIMIT_RED_AT ? 2 : shown >= LIMIT_AMBER_AT ? 1 : 0
}

const worse = (a: Level, b: Level): Level => (a > b ? a : b)

/** One window's reset time as two readings give it: a few minutes apart at most. */
export const SAME_WINDOW_MS = 10 * MINUTE
export const sameWindow = (a: string | undefined, b: string | undefined): boolean => {
  if (a === undefined || b === undefined) return false
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  return Number.isFinite(ta) && Number.isFinite(tb) && Math.abs(ta - tb) <= SAME_WINDOW_MS
}

// a Cetvel forecast is for this window when its reset is this one's, give or take
const SAME_RESET_MS = 10 * MINUTE

/** The level a window's use and pace give: green while little is used, whatever the pace. */
export function levelFor(used: number, status: 'ok' | 'out', isRough: boolean): Level {
  const base = usedLevel(used)
  const shown = shownPercent(used)
  let pace: Level = 0
  if (status === 'out') {
    if (!isRough) pace = shown >= PACE_RED_AT ? 2 : shown >= PACE_AMBER_AT ? 1 : 0
    else pace = shown >= PACE_ROUGH_AMBER_AT ? 1 : 0
  }
  return worse(base, pace)
}

export function forecast(limit: Limit, now: number, pace?: PaceOf, ewma?: Ewma): Forecast | null {
  if (!Number.isFinite(now)) return null
  const win = specOf(limit.kind)
  if (!win) return null
  const label = isScoped(limit.kind) ? `${win.label} · ${limit.label ?? ''}` : win.label
  const resetsAt = limit.resetsAt ? Date.parse(limit.resetsAt) : NaN
  const p = Number.isFinite(limit.percentUsed) ? Math.max(0, limit.percentUsed) : 0
  // no reset time, or one already passed: the window is not running, so it is at 0
  if (!Number.isFinite(resetsAt) || resetsAt <= now) {
    return { kind: limit.kind, label, percent: 0, resetsAt: NaN, status: 'idle', projected: 0, runOutAt: Infinity, level: 0, isRough: false, basis: 'yerel' }
  }
  const remaining = Math.max(0, resetsAt - now)
  const elapsed = Math.max(1, win.ms - remaining)
  const skip = pace && Number.isFinite(pace.skip) ? Math.max(0, pace.skip) : 0
  const ewmaReset = ewma?.resetsAt ? Date.parse(ewma.resetsAt) : NaN
  const cetvel =
    ewma &&
    Number.isFinite(ewmaReset) &&
    Number.isFinite(ewma.ratePerHour) &&
    ewma.ratePerHour >= 0 &&
    ewma.ratePerHour <= win.maxPerHour &&
    (ewma.isReady || win.ms < DAY) &&
    Math.abs(ewmaReset - resetsAt) <= SAME_RESET_MS
      ? ewma
      : undefined
  // too few steps since the window opened to be a pace at all
  const isThin = p - skip < MIN_STEPS
  // Cetvel's own trial ('hazir') stands for its forecast; a 'deneysel' one is rough as
  // early in the window as the band's own (no "unlearned" clause: it rests on samples)
  const isRough =
    isThin ||
    (cetvel
      ? !cetvel.isReady && elapsed < win.ms * ROUGH_BEFORE
      : elapsed < win.ms * ROUGH_BEFORE || ((pace?.n ?? 0) === 0 && elapsed < win.ms * ROUGH_UNLEARNED_BEFORE))
  const basis: Forecast['basis'] = cetvel ? 'cetvel' : 'yerel'
  const base = { kind: limit.kind, label, percent: p, resetsAt, isRough, basis }
  if (p >= 100) return { ...base, status: 'hit', projected: p, runOutAt: now, level: 2, isRough: false }
  let rate: number
  if (cetvel) {
    rate = cetvel.ratePerHour / HOUR
    if (win.ms >= DAY) {
      // readings come whole: a window with a step or two in it cannot give a pace of its own
      // that is far above what its readings allow (the use so far plus one more step, over the
      // time gone). The service's pace is held to that, so a lone +1% after a long idle spell
      // is never read as the pace of the days to come
      rate = Math.min(rate, (SERVICE_PACE_CAP * (p + 1)) / elapsed)
    }
  } else {
    const typical = pace && Number.isFinite(pace.typical) ? Math.max(0, pace.typical) : TYPICAL_DEFAULT
    const own = Math.max(0, p - skip) / elapsed
    const weight = elapsed / (elapsed + win.ms * TRUST)
    rate = weight * own + (1 - weight) * (typical / win.ms)
  }
  const projected = p + rate * remaining
  const runOutAt = rate > 0 ? now + (100 - p) / rate : Infinity
  const lowEnd = cetvel?.range?.p10 !== undefined && Number.isFinite(cetvel.range.p10) ? cetvel.range.p10 : undefined
  // require running out at least 1 minute before reset so clock times never show "runs out ~23:49 · resets 23:49"
  if (!Number.isFinite(projected) || projected < 100 || rate <= 0 || !Number.isFinite(runOutAt) || resetsAt - runOutAt < MINUTE) {
    return { ...base, status: 'ok', projected: Number.isFinite(projected) ? projected : p, runOutAt: Infinity, level: levelFor(p, 'ok', isRough), ...(lowEnd !== undefined ? { lowEnd } : {}) }
  }
  return {
    ...base,
    status: 'out',
    projected,
    runOutAt,
    level: levelFor(p, 'out', isRough),
    ...(lowEnd !== undefined ? { lowEnd } : {}),
  }
}

/**
 * The window that holds you back first, the one the band underlines: a full one (the
 * one that opens last, since nothing goes until it does), else the one that runs out
 * first at this pace, else the one with the least left (the weekly on a tie).
 */
export function binding(all: readonly Forecast[]): Forecast | undefined {
  // a model's own weekly counter never holds the whole plan back: it is drawn in its own row
  const list = all.filter(f => !isScoped(f.kind))
  const hit = list.filter(f => f.status === 'hit').sort((a, b) => b.resetsAt - a.resetsAt)[0]
  if (hit) return hit
  const out = list.filter(f => f.status === 'out').sort((a, b) => a.runOutAt - b.runOutAt)[0]
  if (out) return out
  const weekly = (f: Forecast) => (f.kind === 'seven_day' ? 1 : 0)
  return list
    .filter(f => f.status !== 'idle')
    .sort((a, b) => shownPercent(b.percent) - shownPercent(a.percent) || weekly(b) - weekly(a))[0]
}

/** What is left of a window, as the band counts it. */
export const leftOf = (f: Forecast) => 100 - shownPercent(f.percent)
/** What is used of a window, as the band writes it: 99.6 is not full, so it reads 99 until it is 100. */
export const usedOf = (f: Forecast) => shownPercent(f.percent)

export function duration(ms: number, lang: Lang = 'tr'): string {
  if (!Number.isFinite(ms)) return '—'
  const t = stringsOf(lang)
  if (ms < 30_000) return t.lessThanMin
  const m = Math.max(0, Math.round(ms / MINUTE))
  const d = Math.floor(m / 1440)
  const hours = Math.floor((m % 1440) / 60)
  const min = m % 60
  if (d > 0) return hours > 0 ? `${d}${t.unitDay} ${hours}${t.unitHour}` : `${d}${t.unitDay}`
  if (hours > 0) return min > 0 ? `${hours}${t.unitHour} ${min}${t.unitMin}` : `${hours}${t.unitHour}`
  return `${min}${t.unitMin}`
}

export function spaceDuration(ms: number, lang: Lang = 'tr'): string {
  if (!Number.isFinite(ms)) return '—'
  if (lang === 'en') return duration(ms, 'en')
  const t = stringsOf(lang)
  if (ms < 30_000) return t.lessThanMinSpaced
  const m = Math.max(0, Math.round(ms / MINUTE))
  const d = Math.floor(m / 1440)
  const hours = Math.floor((m % 1440) / 60)
  const min = m % 60
  if (d > 0) return hours > 0 ? `${d} ${t.unitDay} ${hours} ${t.unitHour}` : `${d} ${t.unitDay}`
  if (hours > 0) return min > 0 ? `${hours} ${t.unitHour} ${min} ${t.unitMin}` : `${hours} ${t.unitHour}`
  return `${min} ${t.unitMin}`
}

// 24-hour clock (00:00–23:59, never 24:00 or variable AM/PM widths) and DST-safe calendar day checks
const time = (t: number, lang: Lang) => new Date(t).toLocaleTimeString(localeTag(lang), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const weekday = (t: number, lang: Lang) => new Date(t).toLocaleDateString(localeTag(lang), { weekday: 'long' })
const shortDay = (t: number, lang: Lang) => new Date(t).toLocaleDateString(localeTag(lang), { weekday: 'short' })
const dayMonth = (t: number, lang: Lang) => new Date(t).toLocaleDateString(localeTag(lang), { day: 'numeric', month: 'short' })

function isSameCalendarDay(a: number, b: number): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate()
}

function isNextCalendarDay(target: number, now: number): boolean {
  const tom = new Date(now)
  tom.setDate(tom.getDate() + 1)
  const dt = new Date(target)
  return dt.getFullYear() === tom.getFullYear() && dt.getMonth() === tom.getMonth() && dt.getDate() === tom.getDate()
}

export function shortClock(t: number, now: number, lang: Lang = 'tr'): string {
  if (!Number.isFinite(t) || !Number.isFinite(now)) return '—'
  const s = stringsOf(lang)
  if (isSameCalendarDay(t, now)) return time(t, lang)
  if (isNextCalendarDay(t, now)) return `${s.tomorrow} ${time(t, lang)}`
  if (t >= now && t - now < 6 * DAY && new Date(t).getDay() !== new Date(now).getDay()) return `${shortDay(t, lang)} ${time(t, lang)}`
  return `${dayMonth(t, lang)} ${time(t, lang)}`
}

// "bugün 20:40", "yarın 01:10", "Pazar 10:00" (EN: "today 20:40", "tomorrow 01:10", "Sunday 10:00"):
// a time written beside its day, so Turkish needs no suffix on a number. A day bearing today's name
// is next week's (a weekly reset falls on the same weekday it started): "haftaya Pazartesi 10:00" / "next Monday 10:00".
export function dayTime(t: number, now: number, lang: Lang = 'tr'): string {
  if (!Number.isFinite(t) || !Number.isFinite(now)) return '—'
  const s = stringsOf(lang)
  if (isSameCalendarDay(t, now)) return `${s.today} ${time(t, lang)}`
  if (isNextCalendarDay(t, now)) return `${s.tomorrow} ${time(t, lang)}`
  if (t < now || t - now >= 8 * DAY) return `${dayMonth(t, lang)} ${time(t, lang)}`
  if (new Date(t).getDay() === new Date(now).getDay()) return s.nextWeek(weekday(t, lang), time(t, lang))
  if (t - now >= 6 * DAY) return `${dayMonth(t, lang)} ${time(t, lang)}`
  return `${weekday(t, lang)} ${time(t, lang)}`
}

/**
 * A run-out is an estimate: its clock is said to 5 minutes within the hour, to 15 within the day, to the hour past
 * that. It is no less true, and it does not flicker at every reading.
 */
export function runOutShown(f: Forecast, now: number): number {
  if (!Number.isFinite(f.runOutAt)) return f.runOutAt
  const away = f.runOutAt - now
  const step = away < HOUR ? 5 * MINUTE : away < DAY ? 15 * MINUTE : HOUR
  return Math.max(now, Math.min(f.resetsAt, Math.round(f.runOutAt / step) * step))
}

export function headline(list: readonly Forecast[], now: number, lang: Lang = 'tr'): { text: string; level: Level } | null {
  const lead = binding(list)
  if (!lead) return null
  const t = stringsOf(lang)
  const label = t.windowLabel(lead.kind)
  if (lead.status === 'hit') {
    return { text: t.headlineHit(dayTime(lead.resetsAt, now, lang)), level: 2 }
  }
  if (lead.status === 'out') {
    return {
      text: t.headlineOut(t.windowAdj(lead.kind), shortClock(runOutShown(lead, now), now, lang), dayTime(lead.resetsAt, now, lang), lead.isRough),
      // a firm run-out is a warning in colour too, a rough one only as strong as what is used
      level: worse(lead.level, lead.isRough ? 0 : 1),
    }
  }
  if (lead.level === 2) {
    return { text: t.headlineNear(label, usedOf(lead), dayTime(lead.resetsAt, now, lang)), level: 2 }
  }
  if (lead.level === 1) {
    return { text: t.headlineWatch(label, usedOf(lead), dayTime(lead.resetsAt, now, lang)), level: 1 }
  }
  return { text: t.headlineOk(dayTime(lead.resetsAt, now, lang)), level: 0 }
}

/** Concise single-line headline for compact/detailed headers. */
export function shortHeadline(list: readonly Forecast[], now: number, lang: Lang = 'tr'): { text: string; level: Level } | null {
  const lead = binding(list)
  if (!lead) return null
  const t = stringsOf(lang)
  const label = t.windowLabel(lead.kind)
  if (lead.status === 'hit') {
    return { text: t.shortHeadlineHit(shortClock(lead.resetsAt, now, lang)), level: 2 }
  }
  if (lead.status === 'out') {
    return {
      text: t.shortHeadlineOut(t.windowAdj(lead.kind), shortClock(runOutShown(lead, now), now, lang), lead.isRough),
      level: worse(lead.level, lead.isRough ? 0 : 1),
    }
  }
  if (lead.level === 2) {
    return { text: t.shortHeadlineNear(label, usedOf(lead)), level: 2 }
  }
  if (lead.level === 1) {
    return { text: t.shortHeadlineWatch(label, usedOf(lead), shortClock(lead.resetsAt, now, lang)), level: 1 }
  }
  return { text: t.shortHeadlineOk, level: 0 }
}

/** The binding window in one line: what is used, and why that one. */
export function bindingLine(f: Forecast, now: number, lang: Lang = 'tr'): string {
  const t = stringsOf(lang)
  const label = t.windowLabel(f.kind)
  if (f.status === 'hit') return t.bindingHit(label, dayTime(f.resetsAt, now, lang))
  if (f.status === 'out') return t.bindingOut(usedOf(f), label, dayTime(f.runOutAt, now, lang), f.isRough)
  return t.bindingOk(usedOf(f), label)
}

/** The line under a window's bar: what it comes to at this pace, and when it resets. */
export function noteOf(f: Forecast, now: number, lang: Lang = 'tr'): string {
  const t = stringsOf(lang)
  if (f.status === 'idle') return t.noteIdle
  const leftDur = duration(f.resetsAt - now, lang)
  if (f.status === 'hit') return t.noteHit(leftDur)
  if (f.status === 'out') {
    return t.noteOut(dayTime(f.runOutAt, now, lang), duration(f.runOutAt - now, lang), f.isRough, leftDur)
  }
  return t.noteOk(shownPercent(Math.min(100, f.projected)), f.isRough, leftDur)
}

/** What a window's row says under its bar: when it resets, then where the pace ends (nothing where it adds nothing). */
export type DetailNote = { reset: string; pace?: string }

export function detailNoteOf(f: Forecast, now: number, lang: Lang = 'tr'): DetailNote {
  const t = stringsOf(lang)
  if (f.status === 'idle') return { reset: t.detailNoteIdle }
  const at = `${whole(shortClock(f.resetsAt, now, lang))} (${whole(spaceDuration(f.resetsAt - now, lang))})`
  if (f.status === 'hit') return { reset: t.detailNoteHit(at) }
  const reset = t.detailNoteReset(at)
  if (f.status === 'out') return { reset, pace: t.detailNoteOut(shortClock(runOutShown(f, now), now, lang), f.isRough) }
  const endUsed = shownPercent(Math.min(100, f.projected))
  return endUsed > usedOf(f) ? { reset, pace: t.detailNoteProjected(endUsed, f.isRough) } : { reset }
}

/** The forecast tick's percent, or none when there is nothing ahead to mark. */
export function markerOf(f: Forecast): number | undefined {
  if (f.status === 'hit' || f.status === 'idle') return undefined
  if (!Number.isFinite(f.projected) || !Number.isFinite(f.percent)) return undefined
  const at = Math.min(100, Math.max(0, f.projected))
  return at - f.percent >= 1 ? at : undefined
}

/**
 * An early warning worth a toast: it runs out well before it resets, on a firm pace (a few
 * steps seen, not just the opening of a window), with something really used, and (when the
 * service gives a range) even its low end runs out. Never a model's own counter: that one
 * is its own row, not a reason to warn about the plan.
 */
export function isEarly(f: Forecast): boolean {
  if (isScoped(f.kind)) return false
  if (f.status !== 'out' || f.isRough || f.runOutAt >= f.resetsAt - 15 * MINUTE) return false
  if (shownPercent(f.percent) < PACE_AMBER_AT) return false
  return f.lowEnd === undefined || f.lowEnd >= 100
}

export function earlyText(f: Forecast, now: number, lang: Lang = 'tr'): string {
  const t = stringsOf(lang)
  return t.earlyToast(t.windowAdj(f.kind), dayTime(runOutShown(f, now), now, lang), dayTime(f.resetsAt, now, lang))
}
