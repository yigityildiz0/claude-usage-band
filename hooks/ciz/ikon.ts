// The band's few signs, one per idea and the same one wherever that idea stands: a compaction is always the two arrows
// pressing on a line, a reset always the round arrow. Drawn as thin lines on the app, as one glyph on the terminal.
import { FILL, TRACK_FILL_SVG } from './parcalar'
import type { Level } from '../tahmin'

export type IconName = 'quota' | 'context' | 'reset' | 'compact' | 'open' | 'fold' | 'strip' | 'box'

export const GLYPH: Record<IconName, string> = { quota: '◷', context: '◧', reset: '↻', compact: '⤓', open: '▾', fold: '▴', strip: '─', box: '▫' }

// one middle grey, at least 3:1 on either ground (an image cannot read the app's theme)
const INK = '#858b99'
const PATHS: Record<IconName, string> = {
  quota: '<circle cx="8" cy="8" r="5.75"/><path d="M8 4.75V8l2.25 1.5"/>',
  context: `<rect x="2.25" y="2.75" width="11.5" height="10.5" rx="2.25"/><path d="M8 3v10"/><path d="M4.5 3.5h3v9h-3z" fill="${INK}" stroke="none" opacity=".45"/>`,
  reset: '<path d="M13.1 6.3A5.4 5.4 0 1 0 13.4 9"/><path d="M13.5 3.2v3.3h-3.3"/>',
  compact: '<path d="M3 8h10"/><path d="M8 1.5v3.75M6.1 3.7 8 5.5l1.9-1.8"/><path d="M8 14.5v-3.75M6.1 12.3 8 10.5l1.9 1.8"/>',
  open: '<path d="M4 6.25 8 10l4-3.75"/>',
  fold: '<path d="M4 9.75 8 6l4 3.75"/>',
  strip: '<path d="M2.5 8h11" stroke-width="2.25"/>',
  box: '<rect x="4" y="4.75" width="8" height="6.5" rx="1.75"/>',
}

export const iconSvg = (name: IconName, px: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 16 16" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`

/**
 * A gauge as small as a sign (the box): the clock's rim fills round for a window, the page fills up for the context, in
 * the level's colour.
 */
export function fillSvg(name: 'quota' | 'context', percent: number, level: Level, px: number): string {
  const share = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0)) / 100
  const track = `${TRACK_FILL_SVG.slice(0, 7)}66`
  const round = 2 * Math.PI * 6
  const body =
    name === 'quota'
      ? `<circle cx="8" cy="8" r="6" stroke="${track}" stroke-width="2.5"/>` +
        (share > 0 ? `<circle cx="8" cy="8" r="6" stroke="${FILL[level]}" stroke-width="2.5" stroke-dasharray="${(share * round).toFixed(2)} ${round.toFixed(2)}" transform="rotate(-90 8 8)"/>` : '') +
        `<path d="M8 5.25V8l1.75 1.1" stroke="${INK}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<rect x="2.25" y="2" width="11.5" height="12" rx="2.5" stroke="${INK}" stroke-width="1.25"/>` +
        `<rect x="3.75" y="${(3.5 + 9 * (1 - share)).toFixed(2)}" width="8.5" height="${(9 * share).toFixed(2)}" rx="1" fill="${FILL[level]}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 16 16" fill="none">${body}</svg>`
}
