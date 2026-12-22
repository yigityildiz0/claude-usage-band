import type { RenderElement } from 'claude-code'

// The other platforms Kadran reports, under the detailed view: a table from 64 cells, cards below that, or one line
// where the height does not hold them.
import type { OtherPlatform } from '../../types'
import { fitOthers, otherFull, otherText, poolModels, poolResetWindow, poolSlots, windowCellLabel, windowLabelOf, type Other, type OtherWindow } from '../cetvel'
import { fmtPct } from '../dil'
import { duration, shortClock, spaceDuration } from '../tahmin'
import { usedBar } from './ortak'
import { MUTED, TEXT_STATUS } from './parcalar'
import type { Canvas } from './tuval'

// "Diğer platformlar" section width thresholds:
//   >= 81 : 4-column table (Platform 24 | 5s 18 | Haftalık 18 | Sıfırlama 15, gap 2)
//   64..80: 3-column table (Platform 24 | 5s 18 | Haftalık 18, reset in hover hint)
//   42..63: 2-row cards with mini bars
//   < 42  : 2-row text cards without bars (never wraps out of bounds)
const OTHER_NAME_W = 24
const OTHER_WIN_W = 18
const OTHER_RESET_W = 15
const OTHER_GAP = 2
const OTHER_MINI_BAR = 6
const OTHER_CARD_BAR = 5

type Widths = { isOtherTable4: boolean; isOtherTable: boolean; isOtherCardBars: boolean }
function widthsOf(innerWidth: number): Widths {
  const isOtherTable4 = innerWidth >= OTHER_NAME_W + OTHER_WIN_W * 2 + OTHER_RESET_W + OTHER_GAP * 3
  const isOtherTable3 = !isOtherTable4 && innerWidth >= OTHER_NAME_W + OTHER_WIN_W * 2 + OTHER_GAP * 2
  const isOtherTable = isOtherTable4 || isOtherTable3
  const isOtherCardBars = !isOtherTable && innerWidth >= 42
  return { isOtherTable4, isOtherTable, isOtherCardBars }
}

const listOf = (c: Canvas): OtherPlatform[] => (c.others && Array.isArray(c.others.others) ? c.others.others : [])

/** The whole section, its one-line summary, or nothing: whichever the rows left under the detailed view hold. */
export function othersMode(c: Canvas, rowsLeft: number): 'full' | 'line' | 'none' {
  const count = listOf(c).length
  if (count === 0) return 'none'
  const { isOtherTable, isOtherCardBars } = widthsOf(c.innerWidth)
  const rows = 2 + (isOtherTable ? 1 + count : count * (isOtherCardBars ? 2 : 3))
  return rows <= rowsLeft ? 'full' : rowsLeft >= 2 ? 'line' : 'none'
}

export function othersBlock(c: Canvas, mode: 'full' | 'line' | 'none'): RenderElement | null {
  if (mode === 'none') return null
  return mode === 'full' ? othersFull(c) : othersLine(c)
}

function othersLine(c: Canvas): RenderElement {
  const { Box, Text, t, lang, innerWidth, glyph, gap, others: other } = c
  const otherList = listOf(c)
  const fit = fitOthers(otherList, innerWidth, glyph, Boolean(other?.isStale), lang)
  const full = otherFull(otherList, Boolean(other?.isStale), lang)
  return (
    <Box key="otherSummary" flexDirection="column" marginTop={gap}>
      <Box flexDirection="row" alignItems="center" columnGap={1}>
        <Text size="footnote" color={MUTED}>{t.otherLead}</Text>
        {fit.shown.map((o, idx) => (
          <Text size="footnote" tabular color={o.isStale || other?.isStale ? MUTED : TEXT_STATUS[o.level]}>
            {`${otherText(o, lang)}${idx < fit.shown.length - 1 || fit.hidden > 0 ? ' ·' : ''}`}
          </Text>
        ))}
        {fit.hidden > 0 ? <Text size="footnote" color={MUTED}>{`+${fit.hidden}`}</Text> : null}
        {fit.hasNote ? <Text size="footnote" color={MUTED}>{t.otherStaleNote}</Text> : null}
      </Box>
      {fit.hidden > 0 || (other?.isStale && !fit.hasNote) ? (
        <Box display="none" hover={{ display: 'flex' }}>
          <Text size="footnote" color={MUTED} wrap="wrap">{full}</Text>
        </Box>
      ) : null}
    </Box>
  )
}

function othersFull(c: Canvas): RenderElement {
  const { Box, Text, Svg, t, lang, now, innerWidth, gap, others: other } = c
  const otherList = listOf(c)
  const { isOtherTable4, isOtherTable, isOtherCardBars } = widthsOf(innerWidth)

  const resetCellText = (o: Other): string => {
    const rw = poolResetWindow(o, now)
    if (!rw || rw.resetsAt === undefined || !Number.isFinite(rw.resetsAt) || rw.resetsAt <= now) return '—'
    const clock = shortClock(rw.resetsAt, now, lang)
    const withDur = `${clock} (${duration(rw.resetsAt - now, lang)})`
    return withDur.length <= OTHER_RESET_W ? withDur : clock
  }

  const otherHintText = (o: Other): string | undefined => {
    const parts: string[] = []
    const models = poolModels(o.id)
    if (models) parts.push(t.otherModels(models))
    const wins = Array.isArray(o.windows) ? o.windows : []
    for (const w of wins) {
      const wLabel = windowLabelOf(w, lang)
      const hasFutureReset = typeof w.resetsAt === 'number' && Number.isFinite(w.resetsAt) && w.resetsAt > now
      if (w.left === 0) {
        parts.push(
          hasFutureReset
            ? t.otherHintExhaustedReset(wLabel, shortClock(w.resetsAt!, now, lang), spaceDuration(w.resetsAt! - now, lang))
            : t.otherHintExhausted(wLabel),
        )
      } else if (hasFutureReset && (!isOtherTable4 || wins.length > 1)) {
        parts.push(t.otherHintReset(wLabel, shortClock(w.resetsAt!, now, lang), spaceDuration(w.resetsAt! - now, lang)))
      }
    }
    return parts.length > 0 ? parts.join(' · ') : undefined
  }

  const renderTableCell = (w: OtherWindow | undefined, isMuted: boolean) => {
    if (!w) {
      return (
        <Box width={OTHER_WIN_W} flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          <Box width={OTHER_MINI_BAR} flexShrink={0} />
          <Box width={4} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
            <Text size="footnote" color={MUTED} dimColor={isMuted}>—</Text>
          </Box>
        </Box>
      )
    }
    const isExhausted = w.left === 0
    const cellTag = windowCellLabel(w, lang)
    const wLabel = windowLabelOf(w, lang)
    const valWidth = isExhausted ? Math.max(7, t.otherExhausted.length) : 4
    return (
      <Box width={OTHER_WIN_W} flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        {usedBar(c, t.barAltLimit(wLabel, w.percent), w.percent, w.level, OTHER_MINI_BAR, undefined, isMuted)}
        <Box width={valWidth} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
          {isExhausted ? (
            <Text size="footnote" weight="semibold" color={TEXT_STATUS[2]} dimColor={isMuted}>{t.otherExhausted}</Text>
          ) : (
            <Text size="footnote" weight="semibold" tabular color={TEXT_STATUS[w.level]} dimColor={isMuted}>{fmtPct(w.percent, lang)}</Text>
          )}
        </Box>
        {cellTag ? (
          <Box flexShrink={1} minWidth={0}>
            <Text size="footnote" color={MUTED} dimColor={isMuted} wrap="truncate-end">{cellTag}</Text>
          </Box>
        ) : null}
      </Box>
    )
  }

  const cardLabelOf = (w: OtherWindow | undefined, fallback: string) => {
    if (!w) return fallback
    if (w.key === '5s') return t.windowTinyLabel('five_hour')
    if (w.key === 'hafta') return t.windowTinyLabel('seven_day')
    return windowCellLabel(w, lang) ?? windowLabelOf(w, lang)
  }

  const renderCardBarSlot = (w: OtherWindow | undefined, fallbackLabel: string, isMuted: boolean) => {
    const label = cardLabelOf(w, fallbackLabel)
    if (!w) {
      return (
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          <Text size="footnote" color={MUTED} dimColor={isMuted}>{label}</Text>
          <Text size="footnote" color={MUTED} dimColor={isMuted}>—</Text>
        </Box>
      )
    }
    const isExhausted = w.left === 0
    const wLabel = windowLabelOf(w, lang)
    return (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        <Text size="footnote" color={MUTED} dimColor={isMuted}>{label}</Text>
        {usedBar(c, t.barAltLimit(wLabel, w.percent), w.percent, w.level, OTHER_CARD_BAR, undefined, isMuted)}
        {isExhausted ? (
          <Text size="footnote" weight="semibold" color={TEXT_STATUS[2]} dimColor={isMuted}>{t.otherExhausted}</Text>
        ) : (
          <Text size="footnote" weight="semibold" tabular color={TEXT_STATUS[w.level]} dimColor={isMuted}>{fmtPct(w.percent, lang)}</Text>
        )}
      </Box>
    )
  }

  const renderCardTextSlot = (w: OtherWindow | undefined, fallbackLabel: string, isMuted: boolean) => {
    const label = cardLabelOf(w, fallbackLabel)
    if (!w) {
      return (
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          <Text size="footnote" color={MUTED} dimColor={isMuted}>{`${label} —`}</Text>
        </Box>
      )
    }
    const isExhausted = w.left === 0
    return (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        <Text size="footnote" color={MUTED} dimColor={isMuted}>{label}</Text>
        {isExhausted ? (
          <Text size="footnote" weight="semibold" color={TEXT_STATUS[2]} dimColor={isMuted}>{t.otherExhausted}</Text>
        ) : (
          <Text size="footnote" weight="semibold" tabular color={TEXT_STATUS[w.level]} dimColor={isMuted}>{fmtPct(w.percent, lang)}</Text>
        )}
      </Box>
    )
  }

  return (
    <Box flexDirection="column" marginTop={1}>
      <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap">
        <Text size="body" weight="semibold">{t.otherTitle}</Text>
        <Text size="footnote" color={MUTED}>{t.otherUsedCue}</Text>
        {other?.isStale ? (
          <Box flexShrink={1} minWidth={0}>
            <Text size="footnote" color={MUTED} wrap="wrap">{t.otherStaleNote}</Text>
          </Box>
        ) : null}
      </Box>
      {isOtherTable ? (
        <Box flexDirection="column" marginTop={gap} rowGap={Svg ? 0.5 : 0}>
          <Box flexDirection="row" alignItems="center" columnGap={OTHER_GAP}>
            <Box width={OTHER_NAME_W} flexShrink={0}>
              <Text size="footnote" color={MUTED}>{t.otherColPlatform}</Text>
            </Box>
            <Box width={OTHER_WIN_W} flexShrink={0}>
              <Text size="footnote" color={MUTED}>{t.otherColShort}</Text>
            </Box>
            <Box width={OTHER_WIN_W} flexShrink={0}>
              <Text size="footnote" color={MUTED}>{t.otherColWeekly}</Text>
            </Box>
            {isOtherTable4 ? (
              <Box width={OTHER_RESET_W} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
                <Text size="footnote" color={MUTED}>{t.otherColReset}</Text>
              </Box>
            ) : null}
          </Box>
          {otherList.map(o => {
            const isMuted = Boolean(o.isStale || other?.isStale)
            const { shortWin, longWin } = poolSlots(o)
            const resetCell = resetCellText(o)
            const hint = otherHintText(o)
            return (
              <Box key={`other-${o.id}`} flexDirection="column">
                <Box flexDirection="row" alignItems="center" columnGap={OTHER_GAP}>
                  <Box width={OTHER_NAME_W} flexShrink={0}>
                    <Text size="footnote" weight="medium" dimColor={isMuted} wrap="truncate-end">{o.name}</Text>
                  </Box>
                  {renderTableCell(shortWin, isMuted)}
                  {renderTableCell(longWin, isMuted)}
                  {isOtherTable4 ? (
                    <Box width={OTHER_RESET_W} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
                      <Text size="footnote" color={MUTED} dimColor={isMuted} tabular wrap="truncate-end">{resetCell}</Text>
                    </Box>
                  ) : null}
                </Box>
                {hint ? (
                  <Box display="none" hover={{ display: 'flex' }}>
                    <Text size="footnote" color={MUTED} wrap="wrap">{hint}</Text>
                  </Box>
                ) : null}
              </Box>
            )
          })}
        </Box>
      ) : (
        <Box flexDirection="column" marginTop={gap}>
          {otherList.map((o, i) => {
            const isMuted = Boolean(o.isStale || other?.isStale)
            const { shortWin, longWin } = poolSlots(o)
            const resetCell = resetCellText(o)
            const hint = otherHintText(o)
            return (
              <Box key={`other-${o.id}`} flexDirection="column" marginTop={i > 0 ? gap : 0}>
                <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={1}>
                  <Box flexShrink={1} minWidth={0}>
                    <Text size="footnote" weight="medium" dimColor={isMuted} wrap="truncate-end">{o.name}</Text>
                  </Box>
                  {innerWidth >= 34 && resetCell !== '—' ? (
                    <Box flexDirection="row" justifyContent="flex-end" flexShrink={0}>
                      <Text size="footnote" color={MUTED} dimColor={isMuted} tabular>{resetCell}</Text>
                    </Box>
                  ) : null}
                </Box>
                {isOtherCardBars ? (
                  <Box flexDirection="row" alignItems="center" columnGap={2}>
                    {renderCardBarSlot(shortWin, t.windowTinyLabel('five_hour'), isMuted)}
                    {renderCardBarSlot(longWin, t.windowTinyLabel('seven_day'), isMuted)}
                  </Box>
                ) : (
                  <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap">
                    {renderCardTextSlot(shortWin, t.windowTinyLabel('five_hour'), isMuted)}
                    <Text size="footnote" color={MUTED} dimColor={isMuted}>·</Text>
                    {renderCardTextSlot(longWin, t.windowTinyLabel('seven_day'), isMuted)}
                  </Box>
                )}
                {hint ? (
                  <Box display="none" hover={{ display: 'flex' }}>
                    <Text size="footnote" color={MUTED} wrap="wrap">{hint}</Text>
                  </Box>
                ) : null}
              </Box>
            )
          })}
        </Box>
      )}
    </Box>
  )
}
