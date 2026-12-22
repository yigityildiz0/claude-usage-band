import type { EngineInterface, RenderElement } from 'claude-code'

import { answerAsk } from '../sikistirma'
import type { Level } from '../tahmin'
import { FILL, MUTED, SVG_BAR_H, TEXT_STATUS, TRACK_CELL, TRACK_FILL_SVG, barSvg, contextCellRuns, usedCellRuns, type Segment } from './parcalar'
import type { Canvas } from './tuval'

/** How many rows a text takes in `cols` cells. */
export const rowsOf = (c: Canvas, text: string, cols: number): number => Math.max(1, Math.ceil((text.length * c.glyph) / Math.max(1, cols)))
export const colsOf = (c: Canvas, text: string): number => Math.ceil(text.length * c.glyph)

/** A dot and a line of text beside it, wrapped under itself. */
export function dotLine(c: Canvas, text: string, level: Level, isMuted = true): RenderElement {
  const { Box, Text } = c
  return (
    <Box flexDirection="row" alignItems="center" columnGap={1}>
      <Text color={TEXT_STATUS[level]}>●</Text>
      <Box flexShrink={1} minWidth={0}>
        <Text size="footnote" {...(isMuted ? { color: MUTED } : {})} wrap="wrap">{text}</Text>
      </Box>
    </Box>
  )
}

/** A percentage in its level's colour, right-aligned in its slot. */
export function pctText(c: Canvas, text: string, level: Level, textSize: 'body' | 'footnote' = 'footnote', boxWidth?: number): RenderElement {
  const { Box, Text } = c
  return (
    <Box {...(boxWidth !== undefined ? { width: boxWidth } : {})} flexDirection="row" flexShrink={0} justifyContent="flex-end" alignItems="center">
      <Text weight="semibold" size={textSize} tabular color={TEXT_STATUS[level]}>{text}</Text>
    </Box>
  )
}

/** The context's bar: an Svg pill on graphical surfaces, slim line glyphs on the terminal. */
export function contextBar(c: Canvas, barCells: number): RenderElement {
  const { Box, Text, Svg, t } = c
  const { segments, percent, marker } = c.context
  const alt = t.barAltContext(percent)
  return Svg ? (
    <Box width={barCells} height={1} alignItems="center" flexShrink={0}>
      <Svg alt={alt} source={barSvg(segments, barCells * 8, marker)} height={SVG_BAR_H} />
    </Box>
  ) : (
    <Box flexDirection="row" width={barCells} flexShrink={0}>
      {contextCellRuns(segments, barCells).map(run => (
        <Text color={run.color}>{run.text}</Text>
      ))}
    </Box>
  )
}

/** A limit's bar: the filled part is the used share, the tick where the pace ends the window. */
export function usedBar(c: Canvas, alt: string, usedPct: number, level: Level, barCells: number, marker?: number, dimColor = false): RenderElement {
  const { Box, Text, Svg } = c
  const clampedUsed = Math.max(0, Math.min(100, Number.isFinite(usedPct) ? usedPct : 0))
  const segs: Segment[] = [
    { color: FILL[level], share: clampedUsed, kind: 'used' },
    { color: Svg ? TRACK_FILL_SVG : TRACK_CELL, share: Math.max(0, 100 - clampedUsed), kind: 'free' },
  ]
  return Svg ? (
    <Box width={barCells} height={1} alignItems="center" flexShrink={0}>
      <Svg alt={alt} source={barSvg(segs, barCells * 8, marker)} height={SVG_BAR_H} />
    </Box>
  ) : (
    <Box flexDirection="row" width={barCells} flexShrink={0}>
      {usedCellRuns(clampedUsed, level, barCells, marker).map(run => (
        <Text color={run.color} dimColor={dimColor}>{run.text}</Text>
      ))}
    </Box>
  )
}

/** The question asked before auto compact runs in a context already past its %: on one line when it fits. */
export function askView($: EngineInterface, c: Canvas): { row: RenderElement; rows: number } | undefined {
  const { Box, Text, Button, Svg, t, ask, innerWidth, glyph, gap } = c
  if (!ask) return undefined
  const askPromptText = t.askLine(ask.at, ask.percent)
  const askText = (
    <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
      <Text color={TEXT_STATUS[1]}>●</Text>
      <Box flexShrink={1} minWidth={0}>
        <Text weight="medium" size="footnote" wrap="wrap">{askPromptText}</Text>
      </Box>
    </Box>
  )
  const askButtons = (
    <Box flexDirection="row" columnGap={1} flexWrap="wrap" flexShrink={1} minWidth={0}>
      <Button key="askNow" label={t.askNow} onPress={() => void answerAsk($, 'now')} />
      <Button key="askNext" label={t.askNext} onPress={() => void answerAsk($, 'next')} />
    </Box>
  )
  // the question and its two answers on one line when they fit, else the answers beneath
  const askWords = askPromptText.length + t.askNow.length + t.askNext.length
  const isAskLine = innerWidth >= askWords * glyph + 2 * (Svg ? 3 : 4) + 5
  const row = isAskLine ? (
    <Box flexDirection="row" alignItems="center" columnGap={1} marginBottom={gap}>
      {askText}
      {askButtons}
    </Box>
  ) : (
    <Box flexDirection="column" marginBottom={gap}>
      {askText}
      <Box marginTop={gap}>{askButtons}</Box>
    </Box>
  )
  return { row, rows: isAskLine ? 1 : rowsOf(c, askPromptText, innerWidth - 2) + (innerWidth < 30 ? 2 : 1) }
}
