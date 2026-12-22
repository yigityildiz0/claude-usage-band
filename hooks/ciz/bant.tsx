import type { EngineInterface, RenderElement } from 'claude-code'

// The band, put together: the headline and the controls, what needs saying (two bands, a question, old figures), then
// the detailed view or the short one. The strip draws itself.
import { headline, leftOf, shortHeadline } from '../tahmin'
import { detailRows, detailed } from './ayrintili'
import { controls, controlsSize } from './denetim'
import { othersBlock, othersMode } from './diger'
import { short } from './kisa'
import { askView, colsOf, dotLine, rowsOf } from './ortak'
import { MUTED, TEXT_STATUS } from './parcalar'
import { strip } from './serit'
import type { Canvas } from './tuval'

export function band($: EngineInterface, c: Canvas): RenderElement {
  if (c.mode.mode === 'serit') return strip($, c)
  const { Box, Text, t, lang, now, list, bind, warn, stale, innerWidth, HOST_HIDE, gap, maxRows } = c
  const isUserShort = c.mode.mode === 'kisa'

  // the detailed view uses the concise headline beside the controls and the whole one above them; the short view
  // always the concise one, so it stays short
  const concise = shortHeadline(list, now, lang)
  const size = controlsSize(c)
  const conciseCols = concise ? 2 + colsOf(c, concise.text) : 0
  const isBeside = innerWidth >= conciseCols + 2 + size.all + HOST_HIDE
  const wanted = isUserShort || isBeside ? concise : headline(list, now, lang)

  const ask = askView($, c)
  const controlRows = isBeside ? 1 : innerWidth < Math.max(size.auto, size.actions) ? 3 : innerWidth < size.all ? 2 : 1
  const headRows = isBeside ? 1 : rowsOf(c, wanted?.text ?? ' ', innerWidth - HOST_HIDE) + controlRows
  const rows = headRows + 1 + (warn ? rowsOf(c, warn, innerWidth) : 0) + (ask?.rows ?? 0) + detailRows(c)
  // too low for the detailed view: the short one, whatever was chosen
  const isDetailed = !isUserShort && rows <= maxRows
  const head = isDetailed ? wanted : concise

  // the short view's bars say what is used and when it resets; what is left goes with the headline: with the window's
  // name where that fits, on its own where only the number does
  const room = innerWidth - conciseCols - HOST_HIDE - (isBeside ? 2 + size.all : 0)
  const isAnswer = !isDetailed && bind !== undefined && (bind.status === 'ok' || bind.status === 'out')
  const left = isAnswer ? [` · ${t.windowLabel(bind.kind)} ${t.answerLeft(leftOf(bind))}`, ` · ${t.answerLeft(leftOf(bind))}`].find(x => colsOf(c, x) <= room) : undefined

  const headText = head ? (
    <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
      <Text color={TEXT_STATUS[head.level]}>●</Text>
      <Box flexDirection="row" flexShrink={1} minWidth={0}>
        <Text weight="semibold" size={isDetailed ? 'body' : 'footnote'} wrap={isBeside ? 'truncate-end' : 'wrap'}>{head.text}</Text>
        {left ? <Text size="footnote" color={MUTED} tabular>{left}</Text> : null}
      </Box>
    </Box>
  ) : stale && !isDetailed ? (
    dotLine(c, stale.text, 1)
  ) : (
    <Text size="footnote"> </Text>
  )
  const margin = isDetailed ? 1 : gap
  const header = isBeside ? (
    <Box flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={margin} paddingRight={HOST_HIDE}>
      <Box flexShrink={1} minWidth={0}>{headText}</Box>
      {controls($, c, true)}
    </Box>
  ) : (
    <Box flexDirection="column" marginBottom={margin}>
      <Box paddingRight={HOST_HIDE}>{headText}</Box>
      <Box marginTop={gap}>{controls($, c, false)}</Box>
    </Box>
  )
  return (
    <Box flexDirection="column">
      {header}
      {warn ? <Box marginBottom={gap}>{dotLine(c, warn, 1, false)}</Box> : null}
      {ask?.row}
      {!isDetailed && stale && head ? <Box marginBottom={gap}>{dotLine(c, stale.text, 1)}</Box> : null}
      {isDetailed ? detailed(c) : short(c)}
      {isDetailed ? othersBlock(c, othersMode(c, maxRows - rows)) : null}
    </Box>
  )
}
