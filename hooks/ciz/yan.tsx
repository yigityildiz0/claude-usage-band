import type { EngineInterface, RenderElement } from 'claude-code'

// The box on the desktop: a small chip in the free room beside the message box, so nothing of the band is left above it.
// Where that room is too narrow the chip floats over the box's right end. The site takes no Button and no drawing: the
// chip is a `Client` (yan-kutu.tsx) of text and boxes, and its press comes back as a message.
import { setMode } from '../ayarlar'
import { proc, readView } from '../durum'
import { alertsOf, statusOf } from './gosterge'
import { GLYPH } from './ikon'
import { FILL, MUTED, TEXT_STATUS } from './parcalar'
import { boxGauges } from './serit'
import type { Canvas } from './tuval'
import type { ChipProps } from './yan-kutu'

export const CHIP = 'yanKutu'
// a sign, a space and the percentage; the border and one cell of padding on either side; the room between two gauges
const FRAME = 4
const APART = 2

/** The chip's figures, and whether its gauges stand side by side or one over the other in `room` columns. */
function chipOf(c: Canvas, room: number): { props: ChipProps; width: number } {
  const alerts = alertsOf(c)
  const level = statusOf(c, alerts)
  const isAlert = alerts.some(a => a.level > 0)
  const gauges = boxGauges(c).map(g => ({
    sign: GLYPH[g.icon],
    text: g.pct,
    share: Math.round(Math.max(0, Math.min(100, Number.isFinite(g.percent) ? g.percent : 0))),
    fill: FILL[g.level] as string,
    color: g.level > 0 ? (TEXT_STATUS[g.level] as string) : 'text',
  }))
  // every gauge as wide as "%100", so the chip never changes its width as the figures move
  const cell = 2 + 4
  const across = gauges.length * cell + (gauges.length - 1) * APART + FRAME
  const isStacked = room > 0 && room < across
  return { props: { gauges, cell, isStacked, edge: isAlert ? TEXT_STATUS[level] : MUTED }, width: isStacked ? cell + FRAME : across }
}

export function chip(c: Canvas, Client: (props: { key: string; module: string; props?: unknown }) => RenderElement, maxColumns: number): RenderElement {
  const { Box } = c
  const beside = chipOf(c, maxColumns)
  if (maxColumns >= beside.width) return <Client key={CHIP} module="./yan-kutu.tsx" props={beside.props} />
  return (
    <Box key="yanUst" width={0}>
      <Box position="absolute" anchor="above" right={0} backgroundColor="userMessageBackground">
        <Client key={CHIP} module="./yan-kutu.tsx" props={chipOf(c, 0).props} />
      </Box>
    </Box>
  )
}

/** First sight of the site: only then may the band leave its own row, for an app without it would show no box at all. */
export function besideSeen($: EngineInterface): void {
  if (proc.hasBeside) return
  proc.hasBeside = true
  $.ui.invalidate('ui.render')
}

export async function chipPressed($: EngineInterface): Promise<void> {
  await setMode($, (await readView($)).last)
}
