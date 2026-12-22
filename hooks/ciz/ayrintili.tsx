import type { RenderElement } from 'claude-code'

// The detailed view: Claude's limits (a bar each, and under it what is left, when it resets and
// where the pace ends, in that order) and
// the context by what fills it. Side by side from 84 cells, one above the other below that.
import { fmtPct, fmtUsed } from '../dil'
import { isScoped, scopeName } from '../plan'
import { detailNoteOf, leftOf, markerOf, shortClock, usedOf, type Forecast } from '../tahmin'
import { colsOf, contextBar, dotLine, pctText, rowsOf, usedBar } from './ortak'
import { MUTED, TEXT_STATUS, tokens } from './parcalar'
import type { Canvas, ShownCategory } from './tuval'

// two columns need 40 cells each (the context's % and free text on one row) and 4 between
const SPLIT_GAP = 4
const MIN_COLUMN = 40

type Layout = { isSplit: boolean; column: number; isWide: boolean; isContextLine: boolean }
function layoutOf(c: Canvas): Layout {
  const isSplit = c.innerWidth >= MIN_COLUMN * 2 + SPLIT_GAP
  const column = isSplit ? Math.floor((c.innerWidth - SPLIT_GAP) / 2) : c.innerWidth
  return { isSplit, column, isWide: column >= 32, isContextLine: column >= 36 }
}

// The label column: wide enough for the longest row label within 4/10 of the column (a model's "Haftalık · Fable"),
// never under 8. A label too long for it is that model's name alone, cut only when even that is too long
function rowLabel(c: Canvas, f: Forecast, column: number): string {
  const cap = Math.max(8, Math.floor(column * 0.4))
  const full = c.t.windowRowLabel(f.kind)
  if (!isScoped(f.kind) || full.length <= cap) return full
  const short = scopeName(f.kind)
  return short.length <= cap ? short : `${short.slice(0, Math.max(1, cap - 1))}…`
}

type Note = {
  /** Nothing where the note says it all (full, or not begun). */
  left: string | undefined
  reset: string
  pace: string | undefined
  isAlert: boolean
  /** How the three share the rows: all on one, the pace on a second, or one each. */
  fit: 'one' | 'two' | 'stack'
  rows: number
}
const DOT = 3
function noteLayout(c: Canvas, f: Forecast, column: number, canJoin: boolean): Note {
  const { reset, pace } = detailNoteOf(f, c.now, c.lang)
  const left = f.status === 'ok' || f.status === 'out' ? c.t.answerLeft(leftOf(f)) : undefined
  // a run-out far off, with little used, is no alarm: its colour is still green
  const isAlert = f.status === 'hit' || (f.status === 'out' && f.level > 0)
  const mark = isAlert ? 2 : 0
  const first = (left ? colsOf(c, left) + DOT : 0) + colsOf(c, reset)
  const second = pace ? mark + colsOf(c, pace) : 0
  const base = { left, reset, pace, isAlert }
  if (!pace) return first + mark <= column ? { ...base, fit: 'one', rows: 1 } : { ...base, fit: 'stack', rows: (left ? 1 : 0) + rowsOf(c, reset, column - mark) }
  if (canJoin && first + DOT + second <= column) return { ...base, fit: 'one', rows: 1 }
  const paceRows = rowsOf(c, pace, column - mark)
  return first <= column ? { ...base, fit: 'two', rows: 1 + paceRows } : { ...base, fit: 'stack', rows: 1 + rowsOf(c, reset, column) + paceRows }
}

/** One layout for every window: where one of them needs a second row for its pace, they all take it. */
function notesOf(c: Canvas, column: number): Note[] {
  const notes = c.limits.map(f => noteLayout(c, f, column, true))
  return notes.every(n => n.fit === 'one') ? notes : c.limits.map(f => noteLayout(c, f, column, false))
}

/** What is left, when it resets, where the pace ends. */
function noteBlock(c: Canvas, f: Forecast, n: Note): RenderElement {
  const { Box, Text } = c
  const status = n.isAlert ? TEXT_STATUS[f.level] : MUTED
  const dot = () => <Text size="footnote" color={MUTED}>·</Text>
  const left = n.left ? <Text size="footnote" weight="medium" tabular>{n.left}</Text> : null
  // the sign stands with the answer it is about: the run-out, or the window being full
  const marked = (text: string) => (
    <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
      {n.isAlert ? <Text size="footnote" color={status}>▲</Text> : null}
      <Box flexShrink={1} minWidth={0}>
        <Text size="footnote" color={status} wrap="wrap">{text}</Text>
      </Box>
    </Box>
  )
  const reset = n.pace === undefined ? marked(n.reset) : <Text size="footnote" color={MUTED} wrap="wrap">{n.reset}</Text>
  const pace = n.pace === undefined ? null : marked(n.pace)
  return n.fit === 'stack' ? (
    <Box flexDirection="column">
      {left}
      {reset}
      {pace}
    </Box>
  ) : (
    <Box flexDirection="column">
      <Box flexDirection="row" alignItems="center" columnGap={1}>
        {left}
        {left ? dot() : null}
        {reset}
        {pace && n.fit === 'one' ? dot() : null}
        {n.fit === 'one' ? pace : null}
      </Box>
      {n.fit === 'two' ? pace : null}
    </Box>
  )
}

const GROUPS = ['Messages', 'Tools', 'Other'] as const
const legendOf = (c: Canvas): ShownCategory[] =>
  GROUPS.map(name => c.context.shown.find(x => x.name === name && x.kind === 'used')).filter((x): x is ShownCategory => x !== undefined)

/** The last compaction, by whom and from what to what, and how many the subagents had of their own. */
function compactedText(c: Canvas): string | undefined {
  const { t, lang, now, compacted } = c
  const { last, agents } = compacted
  if (!last && !agents) return undefined
  const sizes = last?.before && last.after ? t.compactedSizes(tokens(last.before), tokens(last.after)) : undefined
  return [last ? t.compactedAt(shortClock(last.at, now, lang), t.compactedBy[last.by]) : undefined, sizes, agents > 0 ? t.compactedAgents(agents) : undefined].filter(Boolean).join(' · ')
}

/** The rows the detailed view takes under the header, to know whether it fits the height it is given. */
export function detailRows(c: Canvas): number {
  const { Svg, limits, stale } = c
  const { isSplit, column, isContextLine } = layoutOf(c)
  const limitRows =
    1 + (limits.length === 0 ? 1 : 0) + (stale ? rowsOf(c, stale.text, column) : 0) +
    notesOf(c, column).reduce((sum, n) => sum + 1 + n.rows, 0) + Math.max(0, limits.length - 1)
  const said = compactedText(c)
  const contextRows = (isContextLine ? 1 : 2) + 1 + (Svg ? 0 : 1) + legendOf(c).length + (said ? rowsOf(c, said, column) : 0)
  return isSplit ? Math.max(limitRows, contextRows) : limitRows + 1 + contextRows
}

function limitsBlock(c: Canvas, { isSplit, column, isWide }: Layout): RenderElement {
  const { Box, Text, Svg, t, lang, limits, list, bind, stale, gap } = c
  const pctCells = isWide ? (lang === 'tr' ? 11 : 10) : 4
  const labels = limits.map(f => rowLabel(c, f, column))
  const notes = notesOf(c, column)
  const labelCells = Math.max(8, ...labels.map(l => l.length))
  const barCells = Math.max(6, column - labelCells - 2 - pctCells)
  return (
    <Box flexDirection="column" {...(isSplit ? { width: column, flexShrink: 0 } : { flexShrink: 1, minWidth: 0 })}>
      <Box flexDirection="row" alignItems="center" columnGap={1}>
        <Text size="body" weight="semibold">{t.claudeTitle}</Text>
        {!isWide ? <Text size="footnote" color={MUTED}>{t.claudeHint}</Text> : null}
      </Box>
      {limits.length === 0 ? <Text size="footnote" color={MUTED} wrap="wrap">{t.noLimitsYet}</Text> : null}
      {stale ? dotLine(c, stale.text, 1) : null}
      {limits.map((f, i) => {
        const usedPct = f.status === 'idle' ? 0 : usedOf(f)
        return (
          <Box flexDirection="column" marginTop={i > 0 ? 1 : Svg ? gap : 0}>
            <Box flexDirection="row" alignItems="center">
              <Box width={labelCells} flexShrink={0}>
                <Text weight="medium" size="footnote" underline={isBinding(f, bind, list)} wrap="truncate-end">{labels[i]}</Text>
              </Box>
              <Box width={1} flexShrink={0} />
              {usedBar(c, t.barAltLimit(t.windowRowLabel(f.kind), usedPct), usedPct, f.level, barCells, markerOf(f))}
              <Box width={1} flexShrink={0} />
              {pctText(c, isWide ? fmtUsed(usedPct, lang) : fmtPct(usedPct, lang), f.level, 'body', pctCells)}
            </Box>
            {noteBlock(c, f, notes[i]!)}
          </Box>
        )
      })}
    </Box>
  )
}

/** The window that binds first is underlined, where there is more than one to tell apart. */
export const isBinding = (f: Forecast, bind: Forecast | undefined, list: readonly Forecast[]): boolean =>
  bind !== undefined && f.kind === bind.kind && list.filter(x => x.status !== 'idle' && !isScoped(x.kind)).length > 1

function contextBlock(c: Canvas, { isSplit, column, isContextLine }: Layout): RenderElement {
  const { Box, Text, Svg, t, lang, gap, context } = c
  const used = context.used
  const free = context.isKnown ? t.contextFree(context.free) : ''
  // the model's own window beside the one Claude compacts in, where the row has room for both
  const tag = colsOf(c, `${t.contextTitle} ${context.tagLong}  ${used} ${free}`) + 2 <= column ? context.tagLong : context.tag
  const title = (
    <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
      <Text weight="semibold" size="body">{t.contextTitle}</Text>
      {tag ? <Text size="footnote" color={MUTED} tabular>{tag}</Text> : null}
    </Box>
  )
  const stats = (
    <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={isContextLine ? 0 : 1} minWidth={0}>
      <Text size="body" weight="semibold" tabular color={TEXT_STATUS[context.level]}>{used}</Text>
      {free ? <Text size="footnote" color={MUTED} tabular>{free}</Text> : null}
    </Box>
  )
  const compacted = compactedText(c)
  return (
    <Box flexDirection="column" {...(isSplit ? { width: column, flexShrink: 0 } : { flexShrink: 1, minWidth: 0 })}>
      {isContextLine ? (
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={2}>
          {title}
          {stats}
        </Box>
      ) : (
        <Box flexDirection="column">
          {title}
          {stats}
        </Box>
      )}
      <Box marginTop={Svg ? gap : 0}>{contextBar(c, column)}</Box>
      <Box flexDirection="column" marginTop={gap} rowGap={Svg ? 0.5 : 0}>
        {legendOf(c).map(x => (
          <Box flexDirection="row" justifyContent="space-between" alignItems="center">
            <Box flexDirection="row" alignItems="center" columnGap={1}>
              <Text color={x.color}>●</Text>
              <Text size="footnote">{t.contextGroups[x.name] ?? x.name}</Text>
            </Box>
            <Box minWidth={5} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
              <Text size="footnote" weight="medium" tabular>{tokens(x.tokens)}</Text>
            </Box>
          </Box>
        ))}
        {compacted ? <Text key="compacted" size="footnote" color={MUTED} wrap="wrap">{compacted}</Text> : null}
      </Box>
    </Box>
  )
}

export function detailed(c: Canvas): RenderElement {
  const { Box, Text } = c
  const layout = layoutOf(c)
  return layout.isSplit ? (
    <Box key="detailSplit" flexDirection="row" columnGap={SPLIT_GAP}>
      {limitsBlock(c, layout)}
      {contextBlock(c, layout)}
    </Box>
  ) : (
    <Box key="detailStack" flexDirection="column">
      {limitsBlock(c, layout)}
      <Text> </Text>
      {contextBlock(c, layout)}
    </Box>
  )
}
