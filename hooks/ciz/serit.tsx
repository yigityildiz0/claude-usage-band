import type { EngineInterface, RenderElement } from 'claude-code'

// The two folded views: the strip (`serit`), one thin line of signs and numbers in the middle of the row, and the box (`kutu`), a small chip at the
// right edge. Either is one button from end to end: a press opens the last open view again.
import { setMode } from '../ayarlar'
import { isScoped } from '../plan'
import type { Level } from '../tahmin'
import { alertsOf, gaugesOf, statusOf, type Alert, type Gauge, type Note } from './gosterge'
import { GLYPH, fillSvg, type IconName } from './ikon'
import { colsOf, icon, iconCells, space, underline } from './ortak'
import { LIT, MUTED, TEXT_STATUS } from './parcalar'
import type { Canvas } from './tuval'

type Tone = Level | 'muted' | 'text'
/** One part of the line: a word, a sign, a gauge bent round, or room. */
type Part = { text: string; tone: Tone; isStrong?: boolean } | { icon: IconName } | { ring: Gauge } | { room: number }

// room between parts: as wide as asked on a card, whole spaces in a run of text
const spaces = (c: Canvas, room: number): number => Math.max(1, Math.round(room / c.glyph))
const colsOfPart = (c: Canvas, p: Part): number =>
  'text' in p ? colsOf(c, p.text) : 'room' in p ? (c.button === 'card' ? p.room : spaces(c, p.room) * c.glyph) : c.button === 'card' ? iconCells(c) : 1
const widthOf = (c: Canvas, parts: Part[]): number => parts.reduce((sum, p) => sum + colsOfPart(c, p), 0)
const toneOf = (tone: Tone): string => (tone === 'muted' ? MUTED : tone === 'text' ? 'text' : TEXT_STATUS[tone])

/** The parts as a Button holds them: a card of drawings on the desktop, else a run of text. */
function drawn(c: Canvas, parts: Part[]): RenderElement[] {
  const { Box, Text, Svg } = c
  const isCard = c.button === 'card' && Svg !== undefined
  return parts.map(p => {
    if ('text' in p) return <Text size="footnote" tabular color={toneOf(p.tone)} {...(p.isStrong ? { weight: 'semibold' as const } : {})} wrap="truncate-end">{p.text}</Text>
    if ('room' in p) return isCard ? <Box width={p.room} flexShrink={0} /> : <Text>{' '.repeat(spaces(c, p.room))}</Text>
    if ('icon' in p) return isCard ? icon(c, p.icon, 12) : <Text color={MUTED}>{GLYPH[p.icon]}</Text>
    return isCard ? (
      <Box width={2} height={1} alignItems="center" justifyContent="center" flexShrink={0}>
        <Svg alt="" source={fillSvg(p.ring.icon, p.ring.percent, p.ring.level, 16)} width={16} height={16} />
      </Box>
    ) : (
      <Text color={TEXT_STATUS[p.ring.level]}>{GLYPH[p.ring.icon]}</Text>
    )
  })
}

/** The plan's running windows and the context; a model's own counter stays in the open views. */
function folded(c: Canvas): Gauge[] {
  const all = gaugesOf(c).filter(g => !g.f || !isScoped(g.f.kind))
  const running = all.filter(g => g.f?.status !== 'idle')
  const shown = running.length > 1 ? running : all
  // alone, a window needs no name
  return shown.length > 2 ? shown : shown.map(g => ({ ...g, tiny: undefined }))
}

/** All of it in words, for a screen reader. */
const summaryOf = (gauges: Gauge[], alerts: Alert[]): string => [...gauges.map(g => g.said), ...alerts.map(a => a.text)].join(' · ')

// a sign of its own only where something needs an eye: else the numbers' colours say it
const sign = (c: Canvas, level: Level, alerts: Alert[]): Part[] => (alerts.some(a => a.level > 0) ? [{ text: '▲', tone: level }, { room: space(c, 's') }] : [])

export function strip($: EngineInterface, c: Canvas): RenderElement {
  const { Box, Button, t, bind } = c
  const gauges = folded(c)
  const alerts = alertsOf(c)
  const level = statusOf(c, alerts)
  const width = c.innerWidth - c.HOST_HIDE
  const lead = bind?.kind ?? 'context'
  const plan = alerts.find(a => a.about === 'plan')
  // the plan's alert stands by the window it is about, in the place of its reset; the context's own number says the rest
  const noteOf = (g: Gauge): Note | undefined => (plan && g.key === lead ? { text: plan.text, level: plan.level } : g.note)
  const one = (g: Gauge, hasNote: boolean): Part[] => {
    const note = hasNote ? noteOf(g) : undefined
    return [
      { icon: g.icon }, { room: space(c, 'xs') },
      ...(g.tiny ? [{ text: g.tiny, tone: 'muted' } as const, { room: space(c, 'xs') }] : []),
      { text: g.pct, tone: g.level, isStrong: true },
      ...(note ? [{ room: space(c, 'm') }, ...(note.icon ? [{ icon: note.icon }, { room: 0.25 }] : []), { text: note.text, tone: note.level > 0 ? note.level : 'muted' } as const] : []),
    ]
  }
  const line = (shown: Gauge[], hasNote: (g: Gauge) => boolean): Part[] => [...sign(c, level, alerts), ...shown.flatMap((g, i) => [...(i > 0 ? [{ room: space(c, 'xl') }] : []), ...one(g, hasNote(g))])]
  // from the whole line to the shortest: the first that fits, so it never takes a second row
  const lines = [line(gauges, () => true), line(gauges, g => g.key === lead), line(gauges, () => false), line(gauges.filter(g => g.key === lead), () => false)]
  const cue: Part[] = [{ room: space(c, 'l') }, { icon: 'open' }]
  const rest: Part[] = alerts.filter(a => a.about === 'data' || a.about === 'run').flatMap(a => [{ room: space(c, 'xl') }, { text: a.text, tone: a.level > 0 ? a.level : 'muted' } as const])
  const fits = (left: Part[], right: Part[]) => widthOf(c, left) + widthOf(c, right) + 1 <= width
  const left = lines.find(x => fits(x, [...rest, ...cue])) ?? lines.find(x => fits(x, cue)) ?? lines[3]!
  const right = [...(fits(left, [...rest, ...cue]) ? rest : []), ...cue]
  const summary = summaryOf(gauges, alerts)
  const open = () => void setMode($, c.mode.last)
  // the new-chat screen's line: no Button, so its drawings are kept (tuval.ts DRAFT_BAND)
  if (c.isDraft) {
    return (
      <Box key="stripRow" width={width} flexDirection="row" alignItems="center" justifyContent="center">
        {drawn(c, [...left, ...right.slice(0, -cue.length)])}
      </Box>
    )
  }
  if (c.button === 'card') {
    // The arrow is a button of its own, with no figure in it: an app that stopped an idle chat's process repeats the
    // press once the chat is back, but only on a button that still reads the same.
    const arrow = widthOf(c, cue)
    const line = [...left, ...right.slice(0, -cue.length)]
    return (
      <Box key="stripRow" width={width} flexDirection="row" alignItems="center">
        <Button key="show" plain autoFocus label={t.openBand(summary)} onPress={open}>
          <Box width={Math.floor((width + widthOf(c, line) - arrow) / 2)} height={1} flexDirection="row" alignItems="center" justifyContent="flex-end">
            {drawn(c, line)}
          </Box>
        </Button>
        <Box key="openSpot" flexShrink={0}>
          <Button key="open" plain label={t.btnTip.open} onPress={open}>
            <Box width={arrow} height={1} flexDirection="row" alignItems="center">{drawn(c, cue)}</Box>
          </Button>
          {underline(c, arrow - iconCells(c), iconCells(c))}
        </Box>
      </Box>
    )
  }
  const free = width - widthOf(c, left) - widthOf(c, right)
  return (
    <Box key="stripRow" width={width}>
      <Button key="show" plain autoFocus label={t.openBand(summary)} onPress={open}>
        {/* (the terminal's line is filled to its end, so a click anywhere on it lands) */}
        {drawn(c, [...left, { room: c.button === 'cells' ? Math.max(1, Math.floor(free)) : 1 }, ...right])}
      </Button>
    </Box>
  )
}

/** What the box shows: the window that binds first and the context, two gauges at most. */
export function boxGauges(c: Canvas): Gauge[] {
  const all = folded(c)
  return all.filter(g => !g.f || g.key === (c.bind?.kind ?? all[0]!.key))
}

export function box($: EngineInterface, c: Canvas): RenderElement {
  const { Box, Button, t } = c
  const all = folded(c)
  const gauges = boxGauges(c)
  const alerts = alertsOf(c)
  const level = statusOf(c, alerts)
  const width = c.innerWidth - c.HOST_HIDE
  const summary = summaryOf(all, alerts)
  const isAlert = alerts.some(a => a.level > 0)
  const isCard = c.button === 'card'
  const parts: Part[] = [
    ...sign(c, level, alerts),
    ...gauges.flatMap((g, i): Part[] => [...(i > 0 ? [{ room: space(c, 'm') }] : []), { ring: g }, { room: space(c, 'xs') }, { text: g.pct, tone: g.level > 0 ? g.level : 'text', isStrong: true }]),
  ]
  const open = () => void setMode($, c.mode.last)
  const cells = widthOf(c, parts) + 2 * space(c, 's')
  return (
    <Box key="boxRow" width={width} flexDirection="row" justifyContent="flex-end">
      <Box key="boxChip" flexShrink={0}>
        <Button key="show" plain autoFocus label={t.openBand(summary)} onPress={open}>
          {isCard ? (
            <Box flexDirection="row" alignItems="center" justifyContent="center" width={cells} borderStyle="round" borderColor={isAlert ? TEXT_STATUS[level] : EDGE} hover={{ borderColor: LIT }}>
              {drawn(c, parts)}
            </Box>
          ) : (
            drawn(c, [{ text: '[ ', tone: 'muted' }, ...parts, { text: ' ]', tone: 'muted' }])
          )}
        </Button>
      </Box>
    </Box>
  )
}
// the chip's edge, seen on either ground without standing out
const EDGE = '#858b9980'
