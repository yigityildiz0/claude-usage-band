// The canvas: everything the views draw from, read and worked out once per draw, so a view is only its layout.
import type { ElementTable, EngineInterface, ResolveInput } from 'claude-code'

import type { Category, Compactions, OtherPlatform, Snapshot, View } from '../../types'
import { originalLine } from '../ayarlar'
import { fmtPct, stringsOf, type Lang } from '../dil'
import {
  readCompacting,
  readCompactions,
  readOriginal,
  readOthers,
  readSnapshot,
  readUiLang,
  readView,
} from '../durum'
import { binding, type Forecast, type Level } from '../tahmin'
import { forecastsOf } from '../tempo'
import { BUFFER, BUFFER_CELL, SWATCH, TRACK_CELL, TRACK_FILL_SVG, fillLevel, order, staleLine, tokens, type Segment } from './parcalar'

export type ShownCategory = Category & { color: string }

/**
 * The band on the app's new-chat screen, before there is a chat. The app draws it from a copy of the tree with every
 * drawing inside a Button taken out, so a button's icon is gone and its screen-reader name stands in its place; a
 * drawing outside a Button is kept. There the band is its gauges alone.
 */
export const DRAFT_BAND = 'above-prompt-draft'

/** Where Claude compacts by itself: under it, in the last tenth before it, past it; or that it does not. */
export type Room = { state: 'ok' | 'near' | 'past' | 'off'; at: string; left: string }

// the last tenth before Claude's threshold is said in the warning colour
const NEAR = 0.9

function roomOf(snap: Snapshot, engine: number | undefined): Room | undefined {
  if (snap.isContextMissing) return undefined
  if (engine === undefined) return snap.isAutoOff ? { state: 'off', at: '', left: '' } : undefined
  const at = (engine / 100) * amount(snap.window)
  if (at <= 0) return undefined
  const used = amount(snap.tokens)
  const left = Math.round(at - used)
  return { state: left <= 0 ? 'past' : used >= at * NEAR ? 'near' : 'ok', at: tokens(at), left: tokens(Math.max(0, left)) }
}

export type Canvas = {
  Box: ElementTable['Box']
  Text: ElementTable['Text']
  Button: ElementTable['Button']
  /** the app's surfaces draw the bars as Svg; the terminal has none and draws them in line glyphs */
  Svg: ElementTable<'desktop'>['Svg'] | undefined
  /**
   * What a Button may hold: 'card' (the desktop: drawings and all, and a hint under the pointer), 'cells' (the terminal:
   * boxes of text), 'text' (the phone and the editor draw a card's name alone, so there it holds text)
   */
  button: 'card' | 'cells' | 'text'
  /** the new-chat screen's copy of the band: no Button anywhere in it */
  isDraft: boolean
  t: ReturnType<typeof stringsOf>
  lang: Lang
  now: number
  /** the band's width in cells, and how much of one a letter takes (the app's are narrower: about 0.8) */
  innerWidth: number
  glyph: number
  /** the terminal draws its own hide control ([-]) over the band's top-right corner */
  HOST_HIDE: number
  gap: number
  maxRows: number
  mode: View
  snap: Snapshot
  /** the forecasts in the order they came, and as drawn: 5 hour, weekly, then a model's own */
  list: Forecast[]
  limits: Forecast[]
  bind: Forecast | undefined
  isCompactingNow: boolean
  compacted: Compactions
  others: { others: OtherPlatform[]; isStale: boolean } | null
  /** two usage bands are on */
  warn: string | undefined
  stale: { text: string; short: string | undefined } | undefined
  context: {
    percent: number
    /** how full it is, as text; "?" where it is not known */
    used: string
    alt: string
    level: Level
    /** the window the % is of, as text, and with the model's own where that is larger */
    tag: string
    tagLong: string
    free: string
    isKnown: boolean
    shown: ShownCategory[]
    segments: Segment[]
    /** where Claude compacts by itself, a notch on the bar */
    marker: number | undefined
    room: Room | undefined
  }
}

const amount = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)

// the context bar in three colours: Messages, Tools, and one grey run for Other and
// the autocompact buffer together; then free. Always in that order
const BAR_ORDER = ['Messages', 'Tools', 'Other']
const barRank = (c: Category) => (c.kind === 'used' ? Math.max(0, BAR_ORDER.indexOf(c.name)) : c.kind === 'buffer' ? 3 : 4)

/** Reads the state (the draw's subscriptions) and works the canvas out; undefined before the first reading. */
export async function canvasOf($: EngineInterface, e: ResolveInput & { props: object }): Promise<Canvas | undefined> {
  const snap = await readSnapshot($)
  if (!snap) return undefined
  const mode = await readView($)
  const lang = await readUiLang($)
  const orig = await readOriginal($)
  const now = await $.clock.now()
  const { Box, Text, Button } = $.ui.resolve(e)
  const svg = e.surface !== 'terminal' ? $.ui.resolve(e).Svg : undefined
  const Svg = typeof svg === 'function' ? svg : undefined
  const site = e.props as { bodyColumns?: number; maxRows?: number }
  const columns = typeof site.bodyColumns === 'number' && Number.isFinite(site.bodyColumns) ? site.bodyColumns : 80
  const maxRows = typeof site.maxRows === 'number' && Number.isFinite(site.maxRows) ? Math.max(1, site.maxRows) : 40

  const list = forecastsOf(snap, now)
  const percent = Math.min(100, amount(snap.percent))
  const window = amount(snap.window)
  const categories = (Array.isArray(snap.categories) ? snap.categories : []).filter(c => amount(c.tokens) > 0)
  // free as /context has it: the window less what is used and the autocompact buffer
  const buffer = categories.filter(c => c.kind === 'buffer').reduce((sum, c) => sum + c.tokens, 0)
  const free = window > 0 ? Math.max(0, window - amount(snap.tokens) - buffer) : 0
  const rank = (c: Category) => (c.kind === 'used' ? 0 : c.kind === 'buffer' ? 1 : 2)
  const shown = categories
    .map(c => ({ ...c, color: c.kind === 'free' ? (Svg ? TRACK_FILL_SVG : TRACK_CELL) : c.kind === 'buffer' ? (Svg ? BUFFER : BUFFER_CELL) : (SWATCH[c.name] ?? BUFFER_CELL) }))
    .sort((a, b) => rank(a) - rank(b) || b.tokens - a.tokens)
  const segments = [...shown]
    .sort((a, b) => barRank(a) - barRank(b))
    .reduce<Segment[]>((runs, c) => {
      const last = runs[runs.length - 1]
      if (last && last.color === c.color && last.kind === c.kind) last.share += c.tokens
      else runs.push({ color: c.color, share: c.tokens, kind: c.kind })
      return runs
    }, [])
  const engine = typeof snap.engineAt === 'number' && Number.isFinite(snap.engineAt) ? snap.engineAt : undefined
  const t = stringsOf(lang)
  const tag = window > 0 ? tokens(window) : ''
  const room = roomOf(snap, engine)
  const isMissing = snap.isContextMissing === true
  return {
    Box, Text, Button, Svg, t, lang, now, maxRows, mode, snap, list,
    innerWidth: Math.max(20, Math.floor(columns)),
    glyph: Svg ? 0.8 : 1,
    button: e.surface === 'terminal' ? 'cells' : e.surface === 'desktop' && Svg ? 'card' : 'text',
    isDraft: (e as { requestId?: string }).requestId === DRAFT_BAND,
    HOST_HIDE: Svg ? 0 : 4,
    gap: Svg ? 0.5 : 1,
    limits: [...list].sort((a, b) => order(a.kind) - order(b.kind)),
    bind: binding(list),
    isCompactingNow: await readCompacting($),
    compacted: await readCompactions($),
    others: await readOthers($),
    warn: originalLine(orig, lang),
    stale: staleLine(snap, now, lang, list.length > 0),
    context: {
      percent: Math.round(percent),
      used: isMissing ? '?' : fmtPct(Math.round(percent), lang),
      alt: isMissing ? `${t.contextTitle}: ${t.contextMissing}` : t.barAltContext(Math.round(percent)),
      // where Claude says when it compacts, that is what "full" means; else by how much is used
      level: room && room.state !== 'off' ? (room.state === 'ok' ? 0 : 1) : fillLevel(percent),
      tag,
      tagLong: tag && amount(snap.modelWindow) > 0 ? `${tag} · ${t.modelWindow(tokens(snap.modelWindow!))}` : tag,
      free: tokens(free),
      isKnown: window > 0 && !isMissing,
      shown,
      segments,
      marker: isMissing ? undefined : engine,
      room,
    },
  }
}
