import type { EngineInterface, RenderElement } from 'claude-code'

// The band, put together: which view is drawn, and the detailed one's header (how things stand, the controls) with what
// has to be said in full (two bands, old figures).
import { headline } from '../tahmin'
import { detailRows, detailed } from './ayrintili'
import { controls, controlsSize } from './denetim'
import { othersBlock, othersMode } from './diger'
import { short } from './kisa'
import { colsOf, dotLine, rowsOf } from './ortak'
import { MUTED, TEXT_STATUS } from './parcalar'
import { box, strip } from './serit'
import type { Canvas } from './tuval'

export function band($: EngineInterface, c: Canvas): RenderElement {
  if (c.isDraft) return c.mode.mode === 'serit' || c.mode.mode === 'kutu' ? strip($, c) : short($, c)
  if (c.mode.mode === 'serit') return strip($, c)
  if (c.mode.mode === 'kutu') return box($, c)
  if (c.mode.mode === 'kisa') return short($, c)
  const { Box, Text, t, warn, stale, innerWidth, HOST_HIDE, gap, maxRows } = c

  const plan = headline(c.list, c.now, c.lang)
  const head = c.isCompactingNow ? { text: t.btnWord.compacting, level: 0 as const, isAlert: false } : plan
  const headCols = head ? 2 + colsOf(c, head.text) : 0
  const width = innerWidth - HOST_HIDE
  const shape = controlsSize(c, 'words', true) <= width ? 'words' : 'row'
  const size = controlsSize(c, shape, true)
  const isBeside = headCols + 2 + size <= width
  const headRows = isBeside || !head ? 1 : 1 + rowsOf(c, head.text, width - 2)
  const notes = [warn, stale?.text].filter((x): x is string => x !== undefined)
  const rows = headRows + 1 + notes.reduce((n, x) => n + rowsOf(c, x, innerWidth - 2), 0) + detailRows(c)
  // too low for the detailed view: the short one, whatever was chosen
  if (rows > maxRows) return short($, c)

  return (
    <Box key="detailed" flexDirection="column">
      <Box flexDirection={isBeside ? 'row' : 'column'} justifyContent="space-between" alignItems={isBeside ? 'center' : 'flex-start'} rowGap={gap} width={width} marginBottom={c.Svg ? 0.5 : 1}>
        {head ? (
          <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
            <Text color={TEXT_STATUS[head.level]}>{head.isAlert ? '▲' : '●'}</Text>
            <Text size="footnote" weight="medium" wrap="wrap" {...(head.isAlert ? { color: TEXT_STATUS[head.level] } : { color: MUTED })}>{head.text}</Text>
          </Box>
        ) : isBeside ? <Text> </Text> : null}
        {controls($, c, shape, true)}
      </Box>
      {notes.length > 0 ? <Box flexDirection="column" marginBottom={gap}>{notes.map(x => dotLine(c, x, 1, x !== warn))}</Box> : null}
      {detailed(c)}
      {othersBlock(c, othersMode(c, maxRows - rows))}
    </Box>
  )
}
