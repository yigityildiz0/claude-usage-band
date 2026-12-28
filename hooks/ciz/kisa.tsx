import type { EngineInterface, RenderElement } from 'claude-code'

// The short view (`kisa`), the band as it is most of the time: equal gauges on one row, the controls after them. Each
// gauge is a sign, a name, a bar, how full, and one small number. The bars are all of one length and the room between
// things is of one scale (ortak.tsx `space`); what a row has over goes evenly between its groups, never into a gauge.
// Narrow, the gauges stand one under another in shared columns, with the controls two over two beside them.
import { setMode } from '../ayarlar'
import { markerOf } from '../tahmin'
import { controls, controlsSize, type Shape } from './denetim'
import { alertsOf, gaugesOf, type Alert, type Gauge } from './gosterge'
import { colsOf, contextBar, icon, iconCells, pctText, space, usedBar } from './ortak'
import { MUTED, TEXT_STATUS } from './parcalar'
import type { Canvas } from './tuval'

const MIN_BAR = 8
// an alert stands in the gauges' own row only where it leaves them this much
const MIN_BAR_BESIDE_ALERT = 14

// a gauge's parts beside the bar, in cells; where room is short the small number goes first, then the name (all but the
// shortest one, where two windows would else look the same)
type Naming = 'name' | 'tiny'
type Parts = { naming: Naming; name: number; note: number; pct: number; fixed: number }
const nameOf = (g: Gauge, naming: Naming): string => (naming === 'name' ? g.name : (g.tiny ?? ''))
/** Of one gauge, or of several in shared columns: each part as wide as the widest. */
function partsOf(c: Canvas, gauges: Gauge[], naming: Naming, hasNote: boolean): Parts {
  const sign = iconCells(c)
  const xs = space(c, 'xs')
  const m = space(c, 'm')
  // (a name is bold on the app: a little wider than its letters are counted)
  const longest = Math.max(...gauges.map(g => colsOf(c, nameOf(g, naming))))
  const name = longest > 0 ? longest + (c.Svg ? 1 : 0) : 0
  const pct = Math.max(...gauges.map(g => colsOf(c, g.pct)))
  const noteWide = hasNote ? Math.max(...gauges.map(g => (g.note ? (g.note.icon ? sign + (c.Svg ? 0.25 : 1) : 0) + colsOf(c, g.note.text) : 0))) : 0
  // (one cell over on the app: "2h 12m" is wider than its letters are counted and was cut off in the stacked view)
  const note = noteWide + (noteWide && c.Svg ? 1 : 0)
  // (the terminal keeps a cell at a card's left)
  return { naming, name, note, pct, fixed: (c.button === 'cells' ? 1 : 0) + sign + (name ? xs + name : 0) + m + space(c, 's') + pct + (note ? m + note : 0) }
}

/** `isColumn`: the parts take their columns' widths; else each is as wide as it is, and the row has no holes. */
function gauge($: EngineInterface, c: Canvas, g: Gauge, p: Parts, bar: number, isColumn: boolean): RenderElement {
  const { Box, Text, Button, t } = c
  const open = () => void setMode($, 'detayli')
  const as = (cells: number) => (isColumn || !c.Svg ? { width: cells } : {})
  const body = (
    <Box {...as(p.fixed + bar - (c.button === 'cells' ? 1 : 0))} height={1} flexDirection="row" alignItems="center" flexShrink={0}>
      {icon(c, g.icon)}
      {p.name ? (
        <Box {...as(p.name)} marginLeft={space(c, 'xs')} flexShrink={0}>
          <Text weight="semibold" size="footnote" wrap="truncate-end">{nameOf(g, p.naming)}</Text>
        </Box>
      ) : null}
      <Box marginLeft={space(c, 'm')} flexShrink={0}>
        {g.f ? usedBar(c, g.said, g.percent, g.level, bar, markerOf(g.f)) : contextBar(c, bar)}
      </Box>
      <Box marginLeft={space(c, 's')} flexShrink={0}>{pctText(c, g.pct, g.level, 'footnote', isColumn || !c.Svg ? p.pct : undefined)}</Box>
      {p.note && g.note ? (
        <Box marginLeft={space(c, 'm')} {...as(p.note)} flexDirection="row" alignItems="center" columnGap={c.Svg ? 0.25 : 1} flexShrink={0}>
          {g.note.icon ? icon(c, g.note.icon, 12) : null}
          <Text size="footnote" tabular color={g.note.level > 0 ? TEXT_STATUS[g.note.level] : MUTED} wrap="truncate-end">{g.note.text}</Text>
        </Box>
      ) : null}
    </Box>
  )
  // the phone's and the editor's buttons hold no drawing: there the details open from their own button. So does the
  // new-chat screen (tuval.ts DRAFT_BAND)
  if (c.button === 'text' || c.isDraft) return body
  return (
    <Box key={`gauge-${g.key}`} flexShrink={0}>
      <Button key={`open-${g.key}`} plain label={t.openDetails([g.said, g.note?.text].filter(Boolean).join(', '))} onPress={open}>{body}</Button>
    </Box>
  )
}

/** The alerts in a row, each with its sign and colour. */
export const alertCols = (c: Canvas, alerts: Alert[]): number => alerts.reduce((sum, a) => sum + 2 + colsOf(c, a.text), 0) + 2 * Math.max(0, alerts.length - 1)
export function alertRow(c: Canvas, alerts: Alert[]): RenderElement {
  const { Box, Text } = c
  return (
    <Box key="alerts" flexDirection="row" alignItems="center" columnGap={2} flexWrap="wrap" flexShrink={1} minWidth={0}>
      {alerts.map(a => (
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
          <Text size="footnote" color={a.level > 0 ? TEXT_STATUS[a.level] : MUTED}>{a.level > 0 ? '▲' : '●'}</Text>
          <Text size="footnote" weight="medium" tabular color={a.level > 0 ? TEXT_STATUS[a.level] : MUTED} wrap="wrap">{a.text}</Text>
        </Box>
      ))}
    </Box>
  )
}

export function short($: EngineInterface, c: Canvas): RenderElement {
  const { Box, gap } = c
  const gauges = gaugesOf(c)
  const n = gauges.length
  const alerts = alertsOf(c)
  const width = c.innerWidth - c.HOST_HIDE
  const apart = space(c, 'xl')

  const each = gauges.map(g => partsOf(c, [g], 'name', true))
  // on the new-chat screen there are no buttons, and no room is kept for them
  const actsSize = (shape: Shape) => (c.isDraft ? 0 : controlsSize(c, shape, false))
  const acts = (shape: Shape) => (c.isDraft ? null : controls($, c, shape, false))
  const rowRoom = width - actsSize('row') - apart * (c.isDraft ? n - 1 : n) - each.reduce((sum, p) => sum + p.fixed, 0)
  const besideAlert = Math.floor((rowRoom - alertCols(c, alerts) - apart) / n)
  const isAlertBeside = alerts.length > 0 && besideAlert >= MIN_BAR_BESIDE_ALERT
  const oneBar = isAlertBeside ? besideAlert : Math.floor(rowRoom / n)

  const above = alerts.length > 0 && !isAlertBeside ? <Box marginBottom={c.Svg ? 0.25 : 0}>{alertRow(c, alerts)}</Box> : null

  if (oneBar >= MIN_BAR) {
    return (
      <Box key="short" flexDirection="column">
        {above}
        <Box key="shortRow" flexDirection="row" alignItems="center" justifyContent="space-between" width={width}>
          {isAlertBeside ? alertRow(c, alerts) : null}
          {gauges.map((g, i) => gauge($, c, g, each[i]!, oneBar, false))}
          {acts('row')}
        </Box>
      </Box>
    )
  }

  const shape: Shape = n > 1 ? 'grid' : 'row'
  const beside = width - actsSize(shape) - (c.isDraft ? 0 : space(c, 'l'))
  const parts = [partsOf(c, gauges, 'name', true), partsOf(c, gauges, 'name', false), partsOf(c, gauges, 'tiny', false)]
  const barOf = (p: Parts, room: number) => Math.floor(room - p.fixed)
  const fit = parts.find(p => barOf(p, beside) >= MIN_BAR)
  const p = fit ?? parts[2]!
  const bar = Math.max(4, barOf(p, fit ? beside : width))
  const stack = (
    <Box flexDirection="column" flexShrink={0} rowGap={c.Svg ? 0.25 : 0}>
      {gauges.map(g => gauge($, c, g, p, bar, true))}
    </Box>
  )
  return (
    <Box key="short" flexDirection="column">
      {above}
      {fit ? (
        <Box key="shortStack" flexDirection="row" alignItems="center" justifyContent="space-between" width={width}>
          {stack}
          {acts(shape)}
        </Box>
      ) : (
        <Box key="shortStack" flexDirection="column" rowGap={gap}>
          {stack}
          {acts('row')}
        </Box>
      )}
    </Box>
  )
}
