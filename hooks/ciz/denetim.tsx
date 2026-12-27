import type { EngineInterface, RenderElement } from 'claude-code'

// The controls at the right edge: four buttons of one size (compact now, the details, the strip, the box). Icons in the
// short view; icon and word in the detailed one, which so says what each icon means.
import type { Mode } from '../../types'
import { setMode } from '../ayarlar'
import type { Control } from '../dil'
import { compactNow } from '../sikistirma'
import { colsOf, icon, iconCells, space, underline } from './ortak'
import { GLYPH, type IconName } from './ikon'
import { LIT, MUTED } from './parcalar'
import type { Canvas } from './tuval'

/** `row`: the icons in one row; `grid`: two over two, beside stacked gauges; `words`: each with its word. */
export type Shape = 'row' | 'grid' | 'words'

type Item = { key: string; icon: IconName; control: Control }
const itemsOf = (c: Canvas, isDetailed: boolean): Item[] => [
  { key: 'compact', icon: 'compact', control: c.isCompactingNow ? 'compacting' : 'compact' },
  isDetailed ? { key: 'collapse', icon: 'fold', control: 'fold' } : { key: 'collapse', icon: 'open', control: 'open' },
  { key: 'hide', icon: 'strip', control: 'strip' },
  { key: 'box', icon: 'box', control: 'box' },
]
const MODE_OF: Partial<Record<Control, Mode>> = { open: 'detayli', fold: 'kisa', strip: 'serit', box: 'kutu' }
function pressed($: EngineInterface, control: Control): void {
  const mode = MODE_OF[control]
  if (mode) void setMode($, mode)
  else compactNow($)
}

// a card is as wide as it is drawn; the phone's and the editor's own buttons add their padding; a terminal glyph is a cell
const cellOf = (c: Canvas): number => (c.button === 'card' ? 3 : c.button === 'cells' ? 1 : 4)
const gapOf = (c: Canvas): number => (c.button === 'cells' ? 2 : 0.25)
const apartOf = (c: Canvas, shape: Shape): number => (c.Svg && shape !== 'grid' ? space(c, 'xs') : 0)
const wordCells = (c: Canvas, item: Item): number => (c.button === 'text' ? 3 : 0) + iconCells(c) + 1 + colsOf(c, c.t.btnWord[item.control]) + (c.button === 'card' ? 1 : 0)

export function controlsSize(c: Canvas, shape: Shape, isDetailed: boolean): number {
  const items = itemsOf(c, isDetailed)
  if (shape === 'words') return items.reduce((sum, x) => sum + wordCells(c, x), 0) + gapOf(c) * (items.length - 1) + apartOf(c, shape)
  const across = shape === 'row' ? items.length : 2
  return across * cellOf(c) + gapOf(c) * (across - 1) + apartOf(c, shape)
}

function button($: EngineInterface, c: Canvas, item: Item, shape: Shape): RenderElement {
  const { Box, Text, Button, t } = c
  const word = shape === 'words' ? t.btnWord[item.control] : undefined
  const isBusy = item.control === 'compacting'
  const press = () => pressed($, item.control)
  // (its name for a screen reader; drawn is the icon)
  const label = t.btnTip[item.control]
  if (c.button !== 'card') {
    return (
      <Button key={item.key} plain label={label} dimColor={isBusy} hover={{ color: LIT }} onPress={press}>
        <Text>{word ? `${GLYPH[item.icon]} ${word}` : GLYPH[item.icon]}</Text>
      </Button>
    )
  }
  return (
    <Button key={item.key} plain label={label} onPress={press}>
      <Box {...(word ? { paddingLeft: 0.5, paddingRight: 0.5 } : { width: cellOf(c) })} height={1} flexDirection="row" alignItems="center" justifyContent="center" columnGap={0.5}>
        {icon(c, item.icon, 16)}
        {word ? <Text size="footnote" color={MUTED} hover={{ color: LIT }} wrap="truncate-end">{word}</Text> : null}
      </Box>
    </Button>
  )
}

export function controls($: EngineInterface, c: Canvas, shape: Shape, isDetailed: boolean): RenderElement {
  const { Box } = c
  const items = itemsOf(c, isDetailed)
  // what acts on the chat stands apart from the three that only change the view
  const row = (part: Item[]) => (
    <Box flexDirection="row" alignItems="center" columnGap={gapOf(c)} flexShrink={0}>
      {/* a key of its own each: the pointer warms the one it is on, never its neighbours */}
      {part.map(item => <Box key={`${item.key}Spot`} marginRight={item === items[0] ? apartOf(c, shape) : 0} flexShrink={0}>
        {button($, c, item, shape)}
        {c.button === 'card' ? underline(c, shape === 'words' ? 0.5 : (cellOf(c) - iconCells(c)) / 2, iconCells(c)) : null}
      </Box>)}
    </Box>
  )
  return shape === 'grid' ? (
    <Box key="viewActions" flexDirection="column" flexShrink={0} rowGap={c.Svg ? 0.25 : 0}>
      {row(items.slice(0, 2))}
      {row(items.slice(2))}
    </Box>
  ) : (
    <Box key="viewActions" flexShrink={0}>{row(items)}</Box>
  )
}
