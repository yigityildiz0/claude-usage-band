import type { RenderElement } from 'claude-code'

// The short view (`kisa`): a bar per limit (with the time to its reset) and one for the context, on one row, two, or
// a stack, whichever the width holds. Whether the pace lasts and what is left is said by the headline above it.
import { fmtPct, fmtUsed } from '../dil'
import { WINDOWS, duration, markerOf, usedOf, type Forecast } from '../tahmin'
import { isBinding } from './ayrintili'
import { contextBar as drawContext, pctText, usedBar } from './ortak'
import { MUTED, SVG_BAR_H, barSvg, type Segment } from './parcalar'
import type { Canvas } from './tuval'

export function short(c: Canvas): RenderElement {
  const { Box, Text, Svg, t, lang, now, innerWidth, limits, list, bind, context } = c
  const compactItems = [
    ...limits.map(f => {
      const usedPct = f.status === 'idle' ? 0 : usedOf(f)
      return {
        label: t.windowLabel(f.kind),
        short: t.windowShortLabel(f.kind),
        tiny: t.windowTinyLabel(f.kind),
        until: f.status === 'idle' || !Number.isFinite(f.resetsAt) ? duration(WINDOWS[f.kind]?.ms ?? 0, lang) : duration(f.resetsAt - now, lang),
        pctFull: fmtUsed(usedPct, lang),
        pctShort: fmtPct(usedPct, lang),
        usedPct,
        level: f.level,
        marker: markerOf(f),
        segments: undefined as Segment[] | undefined,
        f: f as Forecast | undefined,
      }
    }),
    {
      label: t.contextTitle,
      short: t.contextTitle,
      tiny: t.contextTitle,
      until: context.tag,
      pctFull: context.used,
      pctShort: context.usedShort,
      usedPct: 0,
      level: context.level,
      marker: undefined as number | undefined,
      segments: context.segments,
      f: undefined as Forecast | undefined,
    },
  ]
  type Item = (typeof compactItems)[number]
  const contextItem = compactItems[compactItems.length - 1]!
  const nameOf = (item: Item, withUntil = true, useTiny = false) => {
    const displayName = useTiny ? item.tiny : item.short
    return (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        <Text weight="semibold" size="footnote" underline={item.f ? isBinding(item.f, bind, list) : false}>{displayName}</Text>
        {withUntil && item.until ? <Text size="caption" color={MUTED} tabular>{item.until}</Text> : null}
      </Box>
    )
  }
  const nameLength = (item: Item, withUntil = true, useTiny = false) => {
    const displayName = useTiny ? item.tiny : item.short
    return displayName.length + (withUntil && item.until ? item.until.length + 1 : 0)
  }

  // Compact layout thresholds derived dynamically from localized slot widths:
  // Every percentage in 1-row, 2-row, and wide/medium stack shows explicit "kalan"/"dolu" ("left"/"used").
  // Only ultra-narrow (< ~28 cols) drops the suffix and prints a 1-line muted legend instead.
  const TIME_5H_CELLS = lang === 'tr' ? 8 : 6
  const TIME_WK_CELLS = lang === 'tr' ? 7 : 6
  const CTX_TIME_CELLS = contextItem.until ? Math.max(4, contextItem.until.length) : 0
  const PCT_LIMIT_CELLS = Math.max(lang === 'tr' ? 10 : 9, t.otherExhausted.length)
  const PCT_CTX_CELLS = 9
  const PCT_SHORT_CELLS = 4
  const SHORT_GAP = 2
  const MIN_ONE_ROW_BAR = 6
  const MIN_TWO_ROW_BAR = 6
  const limitItems = compactItems.filter(item => item.f)
  const timeCellsFor = (item: Item) =>
    item === contextItem ? CTX_TIME_CELLS : item.f && item.f.kind !== 'five_hour' ? TIME_WK_CELLS : TIME_5H_CELLS
  const pctCellsFor = (item: Item, full: boolean) =>
    !full ? PCT_SHORT_CELLS : item === contextItem ? PCT_CTX_CELLS : PCT_LIMIT_CELLS
  const nameSlotWidth = (item: Item, withUntil = true, useTiny = false) => {
    const baseName = (useTiny ? item.tiny : item.short).length
    if (!withUntil) return baseName
    const uLen = timeCellsFor(item)
    return uLen > 0 ? baseName + 1 + uLen : baseName
  }
  const fixedSlotOf = (item: Item, useTiny = false, fullPct = true) => nameSlotWidth(item, true, useTiny) + 1 + 1 + pctCellsFor(item, fullPct)

  const oneRowFixedFull = compactItems.reduce((sum, item) => sum + fixedSlotOf(item, false, true), 0) + SHORT_GAP * (compactItems.length - 1)
  const oneBarFull = Math.floor((innerWidth - oneRowFixedFull) / compactItems.length)
  const oneRowFixedTiny = compactItems.reduce((sum, item) => sum + fixedSlotOf(item, true, true), 0) + SHORT_GAP * (compactItems.length - 1)
  const oneBarTiny = Math.floor((innerWidth - oneRowFixedTiny) / compactItems.length)

  const isOneRowFull = oneBarFull >= MIN_ONE_ROW_BAR
  const isOneRowTiny = !isOneRowFull && oneBarTiny >= MIN_ONE_ROW_BAR
  const isOneRow = isOneRowFull || isOneRowTiny
  const oneRowUseTiny = isOneRowTiny
  const oneRowFixed = oneRowUseTiny ? oneRowFixedTiny : oneRowFixedFull
  const oneBar = oneRowUseTiny ? oneBarTiny : oneBarFull
  const contextBar = Math.max(MIN_ONE_ROW_BAR, innerWidth - oneRowFixed - oneBar * limitItems.length)

  const twoRowFixed = limitItems.reduce((sum, item) => sum + fixedSlotOf(item, false, true), 0) + SHORT_GAP * Math.max(0, limitItems.length - 1)
  const twoRowBar = limitItems.length > 0 ? Math.floor((innerWidth - twoRowFixed) / limitItems.length) : 0
  const twoRowFixedTiny = limitItems.reduce((sum, item) => sum + fixedSlotOf(item, true, true), 0) + SHORT_GAP * Math.max(0, limitItems.length - 1)
  const twoRowBarTiny = limitItems.length > 0 ? Math.floor((innerWidth - twoRowFixedTiny) / limitItems.length) : 0
  const isTwoRowFull = !isOneRow && limitItems.length > 0 && twoRowBar >= MIN_TWO_ROW_BAR
  const isTwoRowTiny = !isOneRow && !isTwoRowFull && limitItems.length > 0 && twoRowBarTiny >= MIN_TWO_ROW_BAR
  const isTwoRowShort = isTwoRowFull || isTwoRowTiny
  const twoRowUseTiny = isTwoRowTiny
  const activeTwoRowFixed = twoRowUseTiny ? twoRowFixedTiny : twoRowFixed
  const activeTwoRowBar = twoRowUseTiny ? twoRowBarTiny : twoRowBar
  const twoRowExtra = isTwoRowShort ? Math.max(0, innerWidth - activeTwoRowFixed - activeTwoRowBar * limitItems.length) : 0

  const renderShortBar = (item: Item, barWidth: number, isFlexibleContext = false) => {
    if (item === contextItem) {
      if (isFlexibleContext && Svg) {
        return (
          <Box flexGrow={1} flexShrink={1} minWidth={0} height={1} alignItems="center">
            <Svg alt={context.alt} source={barSvg(item.segments ?? [], Math.max(48, barWidth * 8), context.marker)} height={SVG_BAR_H} />
          </Box>
        )
      }
      return drawContext(c, barWidth)
    }
    return usedBar(c, t.barAltLimit(item.label, item.usedPct), item.usedPct, item.level, barWidth, item.marker)
  }

  const renderShortSlot = (item: Item, barWidth: number, isFlexibleContext = false, useTiny = false) => (
    <Box
      flexDirection="row"
      alignItems="center"
      {...(isFlexibleContext
        ? { flexGrow: 1, flexShrink: 1, minWidth: 0 }
        : { width: fixedSlotOf(item, useTiny, true) + barWidth, flexShrink: 0 })}
    >
      <Box width={nameSlotWidth(item, true, useTiny)} marginRight={1} flexShrink={0}>
        {nameOf(item, true, useTiny)}
      </Box>
      {renderShortBar(item, barWidth, isFlexibleContext)}
      <Box marginLeft={1} flexShrink={0}>
        {pctText(c, item.pctFull, item.level, 'footnote', pctCellsFor(item, true))}
      </Box>
    </Box>
  )

  return isOneRow ? (
    <Box key="shortOneRow" flexDirection="row" columnGap={SHORT_GAP}>
      {compactItems.map(item => renderShortSlot(item, item === contextItem ? contextBar : oneBar, item === contextItem, oneRowUseTiny))}
    </Box>
  ) : isTwoRowShort ? (
    <Box key="shortTwoRow" flexDirection="column" rowGap={Svg ? 0.5 : 0}>
      <Box flexDirection="row" columnGap={SHORT_GAP}>
        {limitItems.map((item, idx) => renderShortSlot(item, activeTwoRowBar + (idx === limitItems.length - 1 ? twoRowExtra : 0), false, twoRowUseTiny))}
      </Box>
      {renderShortSlot(contextItem, Math.max(MIN_TWO_ROW_BAR, innerWidth - fixedSlotOf(contextItem, false, true)), true, false)}
    </Box>
  ) : (
    // narrow: each item on a row of its own, names in one fixed column and %s aligned right
    (() => {
      const maxNameWithTime = Math.max(8, ...compactItems.map(item => Math.max(nameLength(item, true) + 1, nameSlotWidth(item, true) + 1)))
      const maxNameNoTime = Math.max(7, ...compactItems.map(item => nameLength(item, false) + 1))
      const withUntil = innerWidth >= maxNameWithTime + 1 + PCT_LIMIT_CELLS + 6
      const withFullPct = withUntil || innerWidth >= maxNameNoTime + 1 + PCT_LIMIT_CELLS + 6
      const pctW = withFullPct ? PCT_LIMIT_CELLS : PCT_SHORT_CELLS
      const nameCells = withUntil ? maxNameWithTime : maxNameNoTime
      const barCells = Math.max(6, innerWidth - nameCells - 1 - pctW)
      return (
        <Box key="shortStack" flexDirection="column" rowGap={Svg ? 0.5 : 0}>
          {!withFullPct ? (
            <Text size="caption" color={MUTED} wrap="truncate-end">{t.shortLegend}</Text>
          ) : null}
          {compactItems.map(item => (
            <Box flexDirection="row" alignItems="center">
              <Box width={nameCells} flexShrink={0}>
                {nameOf(item, withUntil, false)}
              </Box>
              {renderShortBar(item, barCells, false)}
              <Box marginLeft={1} flexShrink={0}>
                {pctText(c, withFullPct ? item.pctFull : item.pctShort, item.level, 'footnote', pctW)}
              </Box>
            </Box>
          ))}
        </Box>
      )
    })()
  )
}
