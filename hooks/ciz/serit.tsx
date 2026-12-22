import type { EngineInterface, RenderElement } from 'claude-code'

// The strip (`serit`): one row, freeing the space above the prompt. It says the window that binds first (what is
// used, what is left, when it resets, whether the pace lasts), then the other window and the context, as far as they
// fit; one press opens the last view again.
import { setMode } from '../ayarlar'
import { fmtPct, fmtUsed } from '../dil'
import { isScoped } from '../plan'
import { duration, leftOf, runOutShown, shortClock, usedOf, type Forecast, type Level } from '../tahmin'
import { askView, colsOf } from './ortak'
import { LIT, MUTED, TEXT_STATUS } from './parcalar'
import type { Canvas } from './tuval'

type Piece = { text: string; level: Level; isMuted?: boolean }
type Tier = { lead: Piece; rest: Piece[]; cue: string; isWhole?: true }

const SEP = ' · '

/** What is left, when it resets, and whether the pace lasts: the short words for one window. */
function answers(c: Canvas, f: Forecast): string[] {
  const { t, lang, now } = c
  if (f.status !== 'ok' && f.status !== 'out') return []
  return [
    t.answerLeft(leftOf(f)),
    t.answerReset(duration(f.resetsAt - now, lang)),
    f.status === 'out' ? t.answerRunsOut(shortClock(runOutShown(f, now), now, lang)) : t.answerLasts,
  ]
}

/** From the richest wording to the tiniest: the first that fits is drawn, so the strip never wraps onto a second row. */
function tiers(c: Canvas): Tier[] {
  const { t, lang, now, bind, limits, stale, context } = c
  const full = t.btnStripOpen
  const tiny = t.btnStripOpenShort
  const ctx: Piece = { text: `${t.contextTitle} ${context.used}`, level: context.level, isMuted: context.level === 0 }
  const ctxShort: Piece = { ...ctx, text: `${t.contextTitle} ${context.usedShort}` }
  if (!bind) {
    const ctxLead: Tier[] = [
      { lead: ctx, rest: [], cue: full },
      { lead: ctxShort, rest: [], cue: tiny },
      { lead: { text: context.usedShort, level: context.level }, rest: [], cue: tiny },
    ]
    return stale ? [{ lead: { text: t.quotaUnavailable, level: 1 }, rest: [ctx], cue: full }, ...ctxLead] : ctxLead
  }
  const name = t.windowTinyLabel(bind.kind)
  const lead: Piece = { text: `${name} ${fmtUsed(usedOf(bind), lang)}`, level: bind.level }
  const said = answers(c, bind).map((text, i): Piece => ({ text, level: i === 2 && bind.status === 'out' ? 1 : 0, isMuted: !(i === 2 && bind.status === 'out') }))
  const other = limits.find(x => x.kind !== bind.kind && x.status !== 'idle' && !isScoped(x.kind))
  const otherPiece = (isFull: boolean): Piece[] =>
    other ? [{ text: `${t.windowTinyLabel(other.kind)} ${isFull ? fmtUsed(usedOf(other), lang) : fmtPct(usedOf(other), lang)}`, level: other.level }] : []
  const list: Tier[] = []
  if (said.length > 0) list.push({ lead, rest: [...said, ...otherPiece(true), ctx], cue: full, isWhole: true }, { lead, rest: [...said, ctx], cue: full, isWhole: true })
  if (other) {
    const until = bind.status !== 'idle' && Number.isFinite(bind.resetsAt) ? ` (${duration(bind.resetsAt - now, lang)})` : ''
    list.push({ lead: { ...lead, text: `${lead.text}${until}` }, rest: [...otherPiece(true), ctx], cue: full }, { lead, rest: [...otherPiece(false), ctx], cue: full })
  }
  // no room for all three: whichever presses (the run-out, else the reset) before the short context
  if (said.length > 0 && !other) {
    const [left, reset, pace] = said as [Piece, Piece, Piece]
    const key = bind.status === 'out' ? pace : reset
    for (const rest of [[left, key, ctxShort], [key, ctxShort]]) list.push({ lead, rest, cue: full }, { lead, rest, cue: tiny })
    if (bind.status === 'ok') list.push({ lead: { ...lead, text: `${lead.text} (${duration(bind.resetsAt - now, lang)})` }, rest: [ctxShort], cue: tiny })
  }
  list.push(
    { lead, rest: [ctx], cue: full },
    { lead, rest: [ctxShort], cue: tiny },
    { lead, rest: [], cue: tiny },
    { lead: { ...lead, text: `${name} ${fmtPct(usedOf(bind), lang)}` }, rest: [], cue: tiny },
  )
  return list
}

export function strip($: EngineInterface, c: Canvas): RenderElement {
  const { Box, Text, Button, Svg, t, lang, mode, bind, limits, warn, stale, lead, context, innerWidth, HOST_HIDE } = c
  const avail = Math.max(16, innerWidth - HOST_HIDE)
  const pad = Svg ? 4 : 2
  const widthOf = (tier: Tier) => colsOf(c, `● ${[tier.lead, ...tier.rest].map(p => p.text).join(SEP)}  ${tier.cue}`) + pad
  // at the right edge: what is wrong with the figures (said at any width that holds it), and where the band compacts
  // (a wide row only: it never takes the room of an answer)
  const alarm = [warn ? t.twoBandsShort : undefined, stale?.short].filter(Boolean).join(SEP)
  const at = lead ? (lead.by === 'claude' ? t.autoEngineShort(lead.at) : t.autoCompactShort(lead.at)) : ''
  const both = [alarm, at].filter(Boolean).join(SEP)
  const all = tiers(c)
  const fits = (x: Tier, beside: string) => widthOf(x) + (beside ? colsOf(c, beside) + 3 : 0) <= avail
  const pick = (beside: string, from: Tier[]) => {
    const tier = from.find(x => fits(x, beside))
    return tier ? { tier, right: beside } : undefined
  }
  const { tier, right } =
    pick(both, all.filter(x => x.isWhole)) ?? (alarm ? pick(alarm, all) : undefined) ?? pick('', all) ?? { tier: all[all.length - 1]!, right: '' }
  // (nothing whole to say: the threshold still stands beside what fits, where there is room)
  const beside = right || (both && fits(tier, both) ? both : '')
  const level = Math.max(bind?.level ?? 0, context.level, warn || stale ? 1 : 0) as Level
  const dot = bind && (bind.status === 'hit' || (bind.status === 'out' && bind.level > 0)) ? '▲' : '●'

  // the whole of it in words, for a screen reader and the pointer
  const others = limits.filter(x => x.kind !== bind?.kind && x.status !== 'idle' && !isScoped(x.kind)).slice(0, 1)
  const summary = [
    ...(bind ? [bind, ...others].map(f => `${t.windowLabel(f.kind)} ${fmtUsed(usedOf(f), lang)}`) : stale ? [t.quotaUnavailable] : []),
    `${t.contextTitle} ${context.used}`,
    ...(warn ? [t.twoBandsShort] : []),
  ].join(SEP)

  return (
    <Box key="stripRoot" flexDirection="column">
      {askView($, c)?.row}
      <Box key="stripRow" flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={1} paddingRight={HOST_HIDE}>
        <Box key="stripChip" flexDirection="row" alignItems="center" flexShrink={1} minWidth={0} hover={{ backgroundColor: LIT }}>
          <Button key="show" plain autoFocus label={t.stripAlt(summary)} hover={{ backgroundColor: LIT }} onPress={() => void setMode($, mode.last)}>
            <Text color={TEXT_STATUS[level]}>{`${dot} `}</Text>
            <Text weight="semibold" size="footnote" tabular color={TEXT_STATUS[tier.lead.level]}>{tier.lead.text}</Text>
            {tier.rest.flatMap(p => [
              <Text size="footnote" color={MUTED}>{SEP}</Text>,
              <Text size="footnote" tabular color={p.level > 0 ? TEXT_STATUS[p.level] : p.isMuted ? MUTED : 'text'}>{p.text}</Text>,
            ])}
            <Text size="footnote" color={MUTED}>{`  ${tier.cue}`}</Text>
          </Button>
        </Box>
        {beside ? (
          <Box flexShrink={0}>
            <Text size="footnote" color={warn || stale ? TEXT_STATUS[1] : MUTED} tabular>{beside}</Text>
          </Box>
        ) : null}
      </Box>
    </Box>
  )
}
