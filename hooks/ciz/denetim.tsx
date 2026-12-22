import type { EngineInterface, RenderElement } from 'claude-code'

// The controls beside (or under) the headline: auto compact's switch and its one %, the Compact button, the views.
import { setMode } from '../ayarlar'
import { fmtPct } from '../dil'
import { AT_MAX, AT_MIN, compactNow, stepAt, toggleAuto } from '../sikistirma'
import { colsOf } from './ortak'
import { CLEAR, LIT, LIT_BORDER, MUTED, SWITCH_CELLS, SWITCH_H, SWITCH_W, TEXT_STATUS, switchSvg } from './parcalar'
import type { Canvas } from './tuval'

const PCT_CELLS = 4

/** What the controls take, worked out from their words, so the headline sits beside them only where both fit. */
export function controlsSize(c: Canvas): { auto: number; actions: number; all: number } {
  const { Svg, t, auto, lead, isCompactingNow, mode } = c
  const at = lead?.by === 'claude' ? colsOf(c, t.engineAtShort(lead.at)) : PCT_CELLS
  const autoCols = (Svg ? SWITCH_CELLS : 1) + 1 + colsOf(c, t.autoCompactLabel) + (auto.isOn ? 1 + 1 + 1 + at + 1 + 1 : lead ? 1 + at : 0)
  const actions =
    colsOf(c, isCompactingNow ? t.compactingBtn : t.compactBtn) + (Svg ? 3 : 4) + 1 +
    colsOf(c, mode.mode === 'kisa' ? t.btnToDetailed : t.btnToCompact) + (Svg ? 2 : 0) + 1 +
    colsOf(c, t.btnToStrip) + (Svg ? 2 : 0)
  return { auto: autoCols, actions, all: autoCols + 2 + actions }
}

export function controls($: EngineInterface, c: Canvas, isBeside: boolean): RenderElement {
  const { Box, Text, Button, Svg, t, lang, auto, lead, context, mode, isCompactingNow } = c
  const isShort = mode.mode === 'kisa'
  const isClaudes = lead?.by === 'claude'
  // one number: the % that compacts first. Claude's own is shown faded (nothing to set there), and amber once past
  const atText = lead ? (
    <Box key="autoAt" {...(isClaudes ? {} : { width: PCT_CELLS })} flexDirection="row" flexShrink={0} justifyContent="center" alignItems="center">
      <Text weight={isClaudes ? 'regular' : 'semibold'} size="footnote" tabular {...(isClaudes ? { color: context.percent >= lead.at ? TEXT_STATUS[1] : MUTED } : {})}>
        {isClaudes ? t.engineAtShort(lead.at) : fmtPct(lead.at, lang)}
      </Text>
    </Box>
  ) : null
  return (
    <Box key="controlsRow" flexDirection="row" alignItems="center" columnGap={1} rowGap={0} flexShrink={isBeside ? 0 : 1} flexWrap="wrap" minWidth={0}>
      <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={1} minWidth={0}>
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          {Svg ? (
            <Box key="autoSwitch" width={SWITCH_CELLS} height={1} overflow="hidden" flexShrink={0}>
              <Box position="absolute" top={0} left={0} width={SWITCH_CELLS} height={1} borderStyle="round" borderColor={CLEAR} hover={{ backgroundColor: LIT, borderColor: LIT_BORDER }} />
              <Box position="absolute" top={0} left={0} width={SWITCH_CELLS} height={1} alignItems="center" justifyContent="center">
                <Svg alt={t.autoCompactAlt(auto.isOn)} source={switchSvg(auto.isOn)} width={SWITCH_W} height={SWITCH_H} />
              </Box>
              <Box position="absolute" top={0} left={0}>
                <Button key="auto" label={'   '} plain hover={{ backgroundColor: CLEAR }} onPress={() => void toggleAuto($)} />
              </Box>
            </Box>
          ) : (
            <Button key="auto" label={auto.isOn ? '●' : '○'} plain onPress={() => void toggleAuto($)} />
          )}
          <Text size="footnote" weight={auto.isOn ? 'medium' : 'regular'}>{t.autoCompactLabel}</Text>
        </Box>
        {auto.isOn && lead ? (
          <Box key="autoStepper" flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
            <Button key="autoDown" label={t.stepDownLabel} plain dimColor={lead.at <= AT_MIN} hover={{ backgroundColor: LIT }} onPress={() => void stepAt($, -1)} />
            {atText}
            <Button key="autoUp" label={t.stepUpLabel} plain dimColor={isClaudes || lead.at >= AT_MAX} hover={{ backgroundColor: LIT }} onPress={() => void stepAt($, 1)} />
          </Box>
        ) : (
          atText
        )}
      </Box>
      <Box key="viewActions" flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={isBeside ? 0 : 1} minWidth={0}>
        <Box key="compactBox" marginLeft={isBeside ? 1 : 0} flexShrink={0}>
          <Button key="compact" label={isCompactingNow ? t.compactingBtn : t.compactBtn} dimColor={isCompactingNow} hover={{ backgroundColor: LIT }} onPress={() => compactNow($)} />
        </Box>
        {/* detailed <-> short, and down to the one-line strip */}
        <Button key="collapse" label={isShort ? t.btnToDetailed : t.btnToCompact} plain dimColor hover={{ backgroundColor: LIT }} onPress={() => void setMode($, isShort ? 'detayli' : 'kisa')} />
        <Button key="hide" label={t.btnToStrip} plain dimColor hover={{ backgroundColor: LIT }} onPress={() => void setMode($, 'serit')} />
      </Box>
    </Box>
  )
}
