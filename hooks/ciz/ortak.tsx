import type { RenderElement } from 'claude-code'

import type { Level } from '../tahmin'
import { GLYPH, iconSvg, type IconName } from './ikon'
import { FILL, LIT, MUTED, SVG_BAR_H, TEXT_STATUS, TRACK_CELL, TRACK_FILL_SVG, barSvg, contextCellRuns, usedCellRuns, type Segment } from './parcalar'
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

/**
 * The room between things, one scale for every view: each step is the golden ratio of the one before (5, 8, 13, 21 and
 * 34 px of the app's 8 px cells). What belongs together stands close, what does not stands apart: a sign and its word
 * `xs`, a bar and its percentage `s`, the parts of one gauge `m`, two groups `l`, two gauges `xl`.
 */
const STEPS = { xs: [0.625, 1], s: [1, 1], m: [1.625, 1], l: [2.625, 2], xl: [4.25, 3] } as const
export const space = (c: Canvas, step: keyof typeof STEPS): number => STEPS[step][c.Svg ? 0 : 1]

/** The cells a sign takes: 14 px of the app's 8 px cells, one glyph on the terminal. */
export const iconCells = (c: Canvas): number => (c.Svg ? 2 : 1)

export function icon(c: Canvas, name: IconName, px = 14): RenderElement {
  const { Box, Text, Svg } = c
  return (
    <Box width={iconCells(c)} height={1} flexShrink={0} alignItems="center" justifyContent="center">
      {Svg ? <Svg alt="" source={iconSvg(name, px)} width={px} height={px} /> : <Text color={MUTED}>{GLYPH[name]}</Text>}
    </Box>
  )
}

/**
 * All the pointer does to a button: a short thin line under its sign. It stands beside the Button in a keyed Box of
 * their own (a Button holds nothing placed), takes no room and moves nothing.
 */
export function underline(c: Canvas, left: number, cells: number): RenderElement {
  const { Box } = c
  return <Box position="absolute" bottom={-0.125} left={left} width={cells} height={0.125} hover={{ backgroundColor: LIT }} />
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
  const { Box, Text, Svg } = c
  const { segments, alt, marker } = c.context
  return Svg ? (
    <Box width={barCells} height={1} alignItems="center" flexShrink={0}>
      <Svg alt={alt} source={barSvg(segments, barCells * 8, marker)} height={SVG_BAR_H} />
    </Box>
  ) : (
    <Box flexDirection="row" width={barCells} flexShrink={0}>
      {contextCellRuns(segments, barCells, marker).map(run => (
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
