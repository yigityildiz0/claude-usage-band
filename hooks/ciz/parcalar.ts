// What every view is drawn from: the palette, the two bars (an Svg pill, or line glyphs on the terminal) and the
// small number formats. Pure functions: nothing here reads the session.
import type { Snapshot } from '../../types'
import { formatLimitError, stringsOf, type Lang } from '../dil'
import { duration, type Level } from '../tahmin'

// One palette for light and dark alike, so the band never has to know the app's theme
// (that was read from the desktop app's config file, which also holds its sign-in
// cache: not a file to open). Normal copy uses the surface's own `text` colour; status
// text and bullets use Claude Code's semantic ThemeKeys (`success`, `warning`, `error`),
// which adapt to light and dark themes at >= 4.5:1 text contrast with no background highlight.
// Bars and swatches sit near L ≈ 0.20 (~3.6-4.0:1 against #262624 and #faf9f5),
// and the empty track is a see-through grey with a subtle border on either ground.
export const FILL = ['#149245', '#c26606', '#e14348'] as const
export const TEXT_STATUS = ['success', 'warning', 'error'] as const
export const MUTED = 'inactive'
export const TRACK_FILL_SVG = '#8a8f9c26'
const TRACK_STROKE_SVG = '#8a8f9c54'
// the terminal's cells take no see-through colour: its theme's own muted grey
export const TRACK_CELL = 'inactive'
const TICK = '#767d8d'
export const SWATCH: Record<string, string> = { Messages: '#0987a8', Tools: '#7968eb', Other: '#767d8d' }
export const BUFFER = '#767d8d99'
export const BUFFER_CELL = '#767d8d'
const SWITCH_OFF = '#767d8d'
const SWITCH_ON = '#149245'
// the light under the pointer, see-through so it reads on either ground
export const LIT = '#8a8f9c2e'
export const LIT_BORDER = '#8a8f9c5c'
// fully see-through: the unlit border, and the press's own hover tint, which drew a
// square frame round the light (the word "transparent" draws white or nothing)
export const CLEAR = '#00000000'

// 5 hour first, then Weekly, then a model's own weekly counter
export const order = (kind: string) => (kind === 'five_hour' ? 0 : kind === 'seven_day' ? 1 : 2)

// Context by what it holds, as shown (rounded): amber from 50% (a long context costs
// more on every reply: compacting pays), red from 80%
const CONTEXT_AMBER_AT = 50
const CONTEXT_RED_AT = 80
export function fillLevel(percent: number): Level {
  if (!Number.isFinite(percent)) return 0
  const shown = Math.round(percent)
  return shown >= CONTEXT_RED_AT ? 2 : shown >= CONTEXT_AMBER_AT ? 1 : 0
}

export function tokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  // 1M, not 1.0M or 1000k; 1.5M keeps its decimal
  if (n >= 999_500) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return `${Math.round(n)}`
}

export type Segment = { color: string; share: number; kind?: 'used' | 'buffer' | 'free' }

const BAR_PX = 6
export const SVG_BAR_H = 10
const SVG_BAR_Y = (SVG_BAR_H - BAR_PX) / 2
const BAR_R = BAR_PX / 2

// an iOS-style switch: a slim pill, the knob right and green when on, left and grey when off
export const SWITCH_W = 30
export const SWITCH_H = 18
const SWITCH_PAD = 2
// the cells the switch's box takes: the press under it is clipped to this, so the
// app's own button tint can't spill onto the text beside it
export const SWITCH_CELLS = 4
// the box behind the switch measures a pixel off the drawing: nudge half a pixel
// so the pill sits in the hover light's centre
const SWITCH_NUDGE = 0.5

export function switchSvg(on: boolean): string {
  const w = SWITCH_W - 2 * SWITCH_PAD
  const tall = SWITCH_H - 2 * SWITCH_PAD
  const p = SWITCH_PAD
  const knob = p + (on ? w - tall / 2 : tall / 2)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SWITCH_W}" height="${SWITCH_H}" viewBox="${-SWITCH_NUDGE} ${-SWITCH_NUDGE} ${SWITCH_W} ${SWITCH_H}">` +
    `<rect x="${p}" y="${p}" width="${w}" height="${tall}" rx="${tall / 2}" fill="${on ? SWITCH_ON : SWITCH_OFF}"/>` +
    `<circle cx="${knob}" cy="${p + tall / 2}" r="${tall / 2 - 2}" fill="#ffffff"/></svg>`
  )
}

// a thin rounded bar drawn in 1:1 pixel units so pill corners never squash, with a
// translucent bordered track and an optional 2px pace tick extending above and below
export function barSvg(segments: Segment[], width: number, marker?: number): string {
  const px = Math.max(24, Number.isFinite(width) ? Math.round(width) : 24)
  const clean = segments.map(s => ({ ...s, share: Number.isFinite(s.share) && s.share > 0 ? s.share : 0 }))
  const total = clean.reduce((sum, s) => sum + s.share, 0) || 1
  const filled = clean.filter(s => s.kind !== 'free' && s.share > 0)
  const isSingleFill = filled.length === 1 && clean.some(s => s.kind === 'free')
  let x = 0
  const rects = filled
    .map(s => {
      const rawW = (s.share / total) * px
      const w = Math.min(px - x, Math.max(2, rawW))
      const rx = isSingleFill ? Math.min(BAR_R, w / 2) : 0
      const rect = `<rect x="${x.toFixed(2)}" y="${SVG_BAR_Y}" width="${w.toFixed(2)}" height="${BAR_PX}" rx="${rx.toFixed(2)}" fill="${s.color}"/>`
      x += w
      return rect
    })
    .join('')
  const track = `<rect x="0.5" y="${(SVG_BAR_Y + 0.5).toFixed(2)}" width="${px - 1}" height="${BAR_PX - 1}" rx="${(BAR_R - 0.5).toFixed(2)}" fill="${TRACK_FILL_SVG}" stroke="${TRACK_STROKE_SVG}" stroke-width="1"/>`
  const TICK_PX = 2
  let tick = ''
  if (marker !== undefined && Number.isFinite(marker)) {
    const clamped = Math.max(0, Math.min(100, marker))
    const tickX = Math.min(px - TICK_PX, Math.max(0, Math.round((clamped / 100) * px - TICK_PX / 2)))
    const filledRatio = x / px
    const insideFill = filled.length > 0 && clamped / 100 <= filledRatio
    tick =
      `<rect x="${tickX.toFixed(1)}" y="0" width="${TICK_PX}" height="${SVG_BAR_H}" rx="1" fill="${TICK}"/>` +
      (insideFill ? `<rect x="${(tickX + 0.5).toFixed(1)}" y="${SVG_BAR_Y}" width="1" height="${BAR_PX}" fill="#ffffff" opacity="0.88"/>` : '')
  }
  const clipId = `r-${px}`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${SVG_BAR_H}" viewBox="0 0 ${px} ${SVG_BAR_H}">` +
    `<clipPath id="${clipId}"><rect x="0" y="${SVG_BAR_Y}" width="${px}" height="${BAR_PX}" rx="${BAR_R}" ry="${BAR_R}"/></clipPath>` +
    `${track}<g clip-path="url(#${clipId})">${rects}</g>${tick}</svg>`
  )
}

type CellRun = { color: string; text: string }

// used bar on terminal: filled = the share used, tick = where the pace ends the window
export function usedCellRuns(usedPct: number, level: Level, cells: number, marker?: number): CellRun[] {
  const n = Math.max(1, Number.isFinite(cells) ? Math.floor(cells) : 1)
  const pct = Number.isFinite(usedPct) ? usedPct : 0
  const filled = Math.max(0, Math.min(n, Math.round((pct / 100) * n)))
  // the tick sits on the track, past the fill: never in the middle of it
  const tick =
    marker === undefined || !Number.isFinite(marker) || filled >= n
      ? -1
      : Math.max(filled, Math.min(n - 1, Math.round((marker / 100) * n)))
  const runs: CellRun[] = []
  const push = (color: string, text: string) => {
    if (!text) return
    const prev = runs[runs.length - 1]
    if (prev && prev.color === color) prev.text += text
    else runs.push({ color, text })
  }
  for (let i = 0; i < n; i++) {
    if (i === tick) push('text', '┃')
    else if (i < filled) push(FILL[level], '━')
    else push(TRACK_CELL, '─')
  }
  return runs
}

export function contextCellRuns(segments: Segment[], cells: number): CellRun[] {
  const n = Math.max(1, Number.isFinite(cells) ? Math.floor(cells) : 1)
  const clean = segments.map(s => ({ ...s, share: Number.isFinite(s.share) && s.share > 0 ? s.share : 0 }))
  const total = clean.reduce((sum, s) => sum + s.share, 0) || 1
  const parts = clean.map((s, i) => {
    const exact = (s.share / total) * n
    const count = Math.floor(exact)
    return { s, i, count, rem: exact - count }
  })
  let left = n - parts.reduce((sum, p) => sum + p.count, 0)
  for (const p of [...parts].sort((a, b) => b.rem - a.rem)) {
    if (left <= 0) break
    p.count += 1
    left -= 1
  }
  return parts
    .filter(p => p.count > 0)
    .map(p => ({
      color: p.s.kind === 'free' ? TRACK_CELL : p.s.color,
      text: (p.s.kind === 'free' ? '─' : p.s.kind === 'buffer' ? '┄' : '━').repeat(p.count),
    }))
}

// a reading this old, with the asks meant to renew it every 2 minutes, is marked old
const STALE_AFTER_MS = 6 * 60_000
const FAILED_AFTER_MS = 2 * 60_000

/** Says so when the figures are old or unreadable: the service refused and no reply has come since. `short`: for the strip. */
export function staleLine(snap: Snapshot, now: number, lang: Lang, hasLimits: boolean): { text: string; short: string | undefined } | undefined {
  const t = stringsOf(lang)
  const age = snap.limitsAt !== undefined && Number.isFinite(snap.limitsAt) ? Math.max(0, now - snap.limitsAt) : 0
  const said = duration(age, lang)
  const short = hasLimits && age >= FAILED_AFTER_MS ? t.staleCompact(said) : undefined
  if (snap.limitsError) {
    const error = formatLimitError(snap.limitsError, lang)
    if (!hasLimits) return { text: t.staleNoData(error), short }
    return age >= FAILED_AFTER_MS ? { text: t.staleWithAge(error, said), short } : undefined
  }
  // old with no error to name (the asks stopped, a loop that died): still said, once a
  // reading is long past what the 2-minute asks leave. Not said of a plan that is never asked
  return hasLimits && snap.hasPlan === true && snap.limitsAt !== undefined && age >= STALE_AFTER_MS ? { text: t.staleOld(said), short } : undefined
}
