import type { RenderElement } from 'claude-code'

// The detailed view: the plan's windows and the context as two columns of one make: a sign and a name with how full at
// its right, the bar, then rows of a word and its value. Side by side from 84 cells, one above the other below that.
import { fmtPct } from '../dil'
import { proc } from '../durum'
import { isScoped, scopeName } from '../plan'
import { detailNoteOf, leftOf, markerOf, shortClock, usedOf, type Forecast, type Level } from '../tahmin'
import { colsOf, contextBar, icon, iconCells, pctText, rowsOf, usedBar } from './ortak'
import { MUTED, TEXT_STATUS, tokens } from './parcalar'
import type { Canvas, ShownCategory } from './tuval'

const SPLIT_GAP = 4
const MIN_COLUMN = 40

type Layout = { isSplit: boolean; column: number }
function layoutOf(c: Canvas): Layout {
  const isSplit = hasPlan(c) && c.innerWidth >= MIN_COLUMN * 2 + SPLIT_GAP
  return { isSplit, column: isSplit ? Math.floor((c.innerWidth - SPLIT_GAP) / 2) : c.innerWidth }
}
// the "context only" band has no plan to speak of
const hasPlan = (c: Canvas): boolean => c.limits.length > 0 || proc.bandView !== 'baglam'

/** A row: a word at the left, its value at the right. The first of `values` that fits is drawn. */
type Row = { key: string; name: string; dot?: string; values: string[]; level?: Level; isStrong?: boolean }

const nameCols = (c: Canvas, r: Row): number => (r.dot ? 2 : 0) + colsOf(c, r.name)
const valueOf = (c: Canvas, r: Row, column: number): string => r.values.find(v => nameCols(c, r) + 2 + colsOf(c, v) + (r.level ? 2 : 0) <= column) ?? r.values[r.values.length - 1]!
// a value no wording of which fits beside its word goes under it
const isUnder = (c: Canvas, r: Row, column: number): boolean => nameCols(c, r) + 2 + colsOf(c, valueOf(c, r, column)) + (r.level ? 2 : 0) > column
const heightOf = (c: Canvas, r: Row, column: number): number => (isUnder(c, r, column) ? 1 + rowsOf(c, valueOf(c, r, column), column - 2) : 1)

function rowBox(c: Canvas, r: Row, column: number): RenderElement {
  const { Box, Text } = c
  const color = r.level ? TEXT_STATUS[r.level] : r.isStrong ? 'text' : MUTED
  return (
    <Box key={r.key} flexDirection={isUnder(c, r, column) ? 'column' : 'row'} justifyContent="space-between">
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        {r.dot ? <Text color={r.dot}>●</Text> : null}
        <Text size="footnote">{r.name}</Text>
      </Box>
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
        {r.level ? <Text size="footnote" color={color}>▲</Text> : null}
        <Text size="footnote" weight={r.isStrong ? 'medium' : 'regular'} color={color} tabular wrap="wrap">{valueOf(c, r, column)}</Text>
      </Box>
    </Box>
  )
}

// A model's counter by its whole name, or by the model's alone; cut only when even that is too long
function nameOf(c: Canvas, f: Forecast, column: number): string {
  const full = c.t.windowLabel(f.kind)
  const cap = Math.floor((column - iconCells(c) - 8) / c.glyph)
  if (!isScoped(f.kind) || full.length <= cap) return full
  const short = scopeName(f.kind)
  return short.length <= cap ? short : `${short.slice(0, Math.max(1, cap - 1))}…`
}

/** Where several windows share the column, what is left stands beside the name and saves each a row. */
const isDense = (c: Canvas): boolean => c.limits.length > 1

function planRows(c: Canvas, f: Forecast): Row[] {
  const { t } = c
  const { left, reset, pace } = detailNoteOf(f, c.now, c.lang)
  // a run-out far off, with little used, is no alarm: its colour is still green
  const isAlert = f.status === 'hit' || (f.status === 'out' && f.level > 0)
  return [
    ...(left && !isDense(c) ? [{ key: 'left', name: t.rowLeft, values: [left], isStrong: true }] : []),
    { key: 'reset', name: t.rowReset, values: [reset] },
    ...(pace ? [{ key: 'pace', name: t.rowPace, values: [pace], ...(isAlert ? { level: f.level } : {}) }] : []),
  ]
}

const GROUPS = ['Messages', 'Tools', 'Other'] as const
function contextRows(c: Canvas): Row[] {
  const { t, lang, now, context, compacted } = c
  const { room } = context
  const groups = GROUPS.map(name => context.shown.find(x => x.name === name && x.kind === 'used')).filter((x): x is ShownCategory => x !== undefined)
  const { last, agents } = compacted
  const at = last ? shortClock(last.at, now, lang) : ''
  const by = last ? t.compactedBy[last.by] : ''
  const sizes = last?.before && last.after ? `${tokens(last.before)} → ${tokens(last.after)}` : undefined
  return [
    ...groups.map(x => ({ key: x.name, name: t.contextGroups[x.name] ?? x.name, dot: x.color, values: [tokens(x.tokens)], isStrong: true })),
    // the room until Claude compacts, or (it does not say) what is free: one of the two
    ...(room
      ? [{
          key: 'room',
          name: t.rowCompacts,
          values: room.state === 'off' ? [t.roomOff] : room.state === 'past' ? [t.compactsPast(room.at), t.compactsNext] : [t.compactsAt(room.at, room.left), t.compactsLeft(room.left)],
          ...(room.state === 'near' || room.state === 'past' ? { level: 1 as const } : {}),
        }]
      : []),
    ...(context.isKnown && (!room || room.state === 'off') ? [{ key: 'free', name: t.rowFree, values: [context.free] }] : []),
    ...(last ? [{ key: 'last', name: t.rowLast, values: [[at, by, sizes].filter(Boolean).join(' · '), [at, sizes ?? by].filter(Boolean).join(' · ')] }] : []),
    ...(agents > 0 ? [{ key: 'agents', name: t.rowAgents, values: [t.compactedAgents(agents)] }] : []),
  ]
}

/** The rows the detailed view takes under the header, to know whether it fits the height it is given. */
export function detailRows(c: Canvas): number {
  const { isSplit, column } = layoutOf(c)
  const sum = (rows: Row[]) => rows.reduce((n, r) => n + heightOf(c, r, column), 0)
  const plan = hasPlan(c) ? c.limits.reduce((n, f) => n + 2 + sum(planRows(c, f)), 0) + (c.limits.length === 0 ? 2 : c.limits.length - 1) : 0
  const context = 2 + sum(contextRows(c))
  return isSplit ? Math.max(plan, context) : plan + (plan > 0 ? 1 : 0) + context
}

type Block = { key: string; icon: 'quota' | 'context'; name: string; tag?: string; pct: string; level: Level; bar: RenderElement; rows: Row[] }
function block(c: Canvas, b: Block, column: number): RenderElement {
  const { Box, Text, Svg } = c
  return (
    <Box key={b.key} flexDirection="column" width={column} flexShrink={0}>
      <Box flexDirection="row" justifyContent="space-between" alignItems="center">
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          {icon(c, b.icon)}
          <Text weight="semibold" size="body">{b.name}</Text>
          {b.tag ? <Text size="footnote" color={MUTED} tabular>{b.tag}</Text> : null}
        </Box>
        {pctText(c, b.pct, b.level, 'body')}
      </Box>
      {b.bar}
      <Box flexDirection="column" marginTop={Svg ? 0.25 : 0} rowGap={Svg ? 0.1 : 0}>
        {b.rows.map(r => rowBox(c, r, column))}
      </Box>
    </Box>
  )
}

export function detailed(c: Canvas): RenderElement {
  const { Box, Text, t, lang, limits, context } = c
  const { isSplit, column } = layoutOf(c)
  // the first text that fits beside a block's name
  const beside = (name: string, tags: string[]) => tags.find(x => x && iconCells(c) + 9 + colsOf(c, `${name} ${x}`) <= column)
  const plan = limits.map(f => {
    const used = f.status === 'idle' ? 0 : usedOf(f)
    const name = nameOf(c, f, column)
    const tag = isDense(c) && (f.status === 'ok' || f.status === 'out') ? beside(name, [t.tipLeft(leftOf(f))]) : undefined
    return block(c, { key: f.kind, icon: 'quota', name, ...(tag ? { tag } : {}), pct: fmtPct(used, lang), level: f.level, bar: usedBar(c, t.barAltLimit(t.windowLabel(f.kind), used), used, f.level, column, markerOf(f)), rows: planRows(c, f) }, column)
  })
  // the model's own window beside the one Claude compacts in, where the row has room for both
  // (not read yet: said there)
  const tag = beside(t.contextTitle, context.used === '?' ? [t.contextMissing] : [context.tagLong, context.tag])
  const right = block(c, { key: 'context', icon: 'context', name: t.contextTitle, ...(tag ? { tag } : {}), pct: context.used, level: context.level, bar: contextBar(c, column), rows: contextRows(c) }, column)
  return (
    <Box key={isSplit ? 'detailSplit' : 'detailStack'} flexDirection={isSplit ? 'row' : 'column'} columnGap={SPLIT_GAP} rowGap={1}>
      {hasPlan(c) ? (
        <Box flexDirection="column" rowGap={1} width={column} flexShrink={0}>
          {plan.length > 0 ? plan : <Text size="footnote" color={MUTED} wrap="wrap">{t.noLimitsYet}</Text>}
        </Box>
      ) : null}
      {right}
    </Box>
  )
}
