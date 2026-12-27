// What the gauges say, worked out once for the short view, the strip and the box: a gauge for each window shown and one
// for the context, all of the same parts (a sign, a name, how full, one small number), and the alerts.
import { fmtPct, fmtUsed } from '../dil'
import { duration, headline, usedOf, type Forecast, type Level } from '../tahmin'
import type { IconName } from './ikon'
import type { Canvas } from './tuval'

export type Note = { icon?: IconName; text: string; level: Level }
export type Gauge = {
  key: string
  icon: 'quota' | 'context'
  name: string
  /** the shortest name, where several windows have to be told apart in a strip */
  tiny?: string | undefined
  percent: number
  pct: string
  level: Level
  /** the time to the reset, or the room until Claude compacts */
  note?: Note
  /** the whole gauge in words */
  said: string
  /** the window; none: the context */
  f?: Forecast
}

export function gaugesOf(c: Canvas): Gauge[] {
  const { t, lang, now, limits, context } = c
  const windows = limits.map((f): Gauge => {
    const isIdle = f.status === 'idle'
    const percent = isIdle ? 0 : usedOf(f)
    const reset = duration(f.resetsAt - now, lang)
    return {
      key: f.kind,
      icon: 'quota',
      name: t.windowShortLabel(f.kind),
      ...(limits.length > 1 ? { tiny: t.windowTinyLabel(f.kind) } : {}),
      percent,
      pct: fmtPct(percent, lang),
      level: f.level,
      ...(isIdle ? {} : { note: { icon: 'reset', text: reset, level: 0 } }),
      said: `${t.windowLabel(f.kind)} ${fmtUsed(percent, lang)}`,
      f,
    }
  })
  const { room } = context
  const note: Note | undefined =
    room?.state === 'off' ? { icon: 'compact', text: t.roomOff, level: 0 }
    : room?.state === 'past' ? { icon: 'compact', text: t.roomNext, level: 1 }
    : room ? { icon: 'compact', text: room.left, level: room.state === 'near' ? 1 : 0 }
    : context.isKnown ? { text: t.roomFree(context.free), level: 0 }
    : { text: t.contextMissing, level: 0 }
  return [
    ...windows,
    { key: 'context', icon: 'context', name: t.contextTitle, percent: context.percent, pct: context.used, level: context.level, ...(note ? { note } : {}), said: context.alt },
  ]
}

export type Alert = { text: string; level: Level; about: 'plan' | 'context' | 'data' | 'run' }

/** What needs a person's eye, the most pressing first; nothing while all is well. */
export function alertsOf(c: Canvas): Alert[] {
  const { t, lang, now, list, context, stale, warn } = c
  const plan = headline(list, now, lang)
  const { room } = context
  return [
    ...(c.isCompactingNow ? [{ text: t.btnWord.compacting, level: 0, about: 'run' } as const] : []),
    ...(plan?.isAlert ? [{ text: plan.text, level: plan.level, about: 'plan' } as const] : []),
    ...(room?.state === 'near' ? [{ text: t.alertNear(room.left), level: 1, about: 'context' } as const] : []),
    ...(room?.state === 'past' ? [{ text: t.tipNext, level: 1, about: 'context' } as const] : []),
    ...(stale ? [{ text: stale.short ?? t.quotaUnavailable, level: 1, about: 'data' } as const] : []),
    ...(warn ? [{ text: t.twoBandsShort, level: 1, about: 'data' } as const] : []),
  ]
}

/** The status dot's colour: the worst of all that is shown. */
export const statusOf = (c: Canvas, alerts: Alert[]): Level => Math.max(c.bind?.level ?? 0, c.context.level, ...alerts.map(a => a.level)) as Level
