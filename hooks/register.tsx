import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { AutoCompact, Category, Ewma, Hold, Limit, Mode, Opening, Original, PaceOf, Snapshot, UiLang, View } from '../types'
import {
  claudeOf as cetvelClaude,
  ewmaNow as cetvelEwma,
  fitOthers,
  lease as cetvelLease,
  looked as cetvelLooked,
  otherFull,
  otherText,
  poolModels,
  poolResetWindow,
  poolSlots,
  reset as cetvelReset,
  send as cetvelSend,
  tick as cetvelLook,
  viewOf as cetvelView,
  windowCellLabel,
  windowLabelOf,
  within,
  type Other,
  type OtherWindow,
} from './cetvel'
import {
  fmtPct,
  fmtUsed,
  formatLimitError,
  parseLangSetting,
  resolveLang,
  stringsOf,
  type Lang,
  type LangSetting,
} from './dil'
import { AT_DEFAULT, BY_DEFAULT, BY_HAND, pruneStore, raiseDefaults, sameBasis, sharedSource, storedOf, storedSource, type Source } from './esik'
import { configDir, dataDir, get as keepGet, healthOf as storeHealth, probe as probeStore, set as keepSet, whenBroken } from './kalici'
import { isScoped, isShown, parseView, readPlan, scopeName, type PlanReading, type BandView } from './plan'

// what the band shows of the plan (userConfig `gorunum`): the weekly window by default
let configView: BandView = 'hafta'
import { decide as decideOwner } from './sahip'
import { DAY, capMap, capSet, makeGate, sweepIfDue, type SweepRule } from './kaynak'
import { beat, FORECAST_FILE, readShared, sweepShared, writeShared, writeSharedFile } from './shared'
import {
  WINDOWS,
  binding,
  detailNoteOf,
  duration,
  earlyText,
  forecast,
  headline,
  isEarly,
  markerOf,
  shortClock,
  shortHeadline,
  shownPercent,
  spaceDuration,
  specOf,
  usedOf,
  type Forecast,
  type Level,
} from './tahmin'

const snapshot = atom({ plugin: 'kota-bandi', key: 'snapshot' } as const, null)
const isOn = atom({ plugin: 'kota-bandi', key: 'isOn' } as const, true)
const view = atom({ plugin: 'kota-bandi', key: 'view' } as const, { mode: 'detayli', last: 'detayli' } as View)
const uiLang = atom({ plugin: 'kota-bandi', key: 'lang' } as const, 'tr' as UiLang)
const compacting = atom({ plugin: 'kota-bandi', key: 'isCompacting' } as const, false)
const autoCompact = atom({ plugin: 'kota-bandi', key: 'autoCompact' } as const, { isOn: false, at: null } as AutoCompact)
const autoAsk = atom({ plugin: 'kota-bandi', key: 'autoAsk' } as const, null as { at: number; percent: number } | null)
// what holds auto compact back, and in which chat: kept in state so a reload (an
// update, /reload-plugins) keeps it, where a module variable would start over
const hold = atom({ plugin: 'kota-bandi', key: 'hold' } as const, { chat: '', waits: false, stuck: false } as Hold)
const original = atom({ plugin: 'kota-bandi', key: 'original' } as const, { state: 'none', id: '' } as Original)
const others = atom({ plugin: 'kota-bandi', key: 'others' } as const, null as { others: Other[]; isStale: boolean } | null)
// whether this chat's first turn here has started: kept in state, so a reload (an
// update, /reload-plugins) does not take a warm chat for one just reopened
const opening = atom({ plugin: 'kota-bandi', key: 'opening' } as const, { chat: '', done: false } as Opening)

// One palette for light and dark alike, so the band never has to know the app's theme
// (that was read from the desktop app's config file, which also holds its sign-in
// cache: not a file to open). Normal copy uses the surface's own `text` colour; status
// text and bullets use Claude Code's semantic ThemeKeys (`success`, `warning`, `error`),
// which adapt to light and dark themes at >= 4.5:1 text contrast with no background highlight.
// Bars and swatches sit near L ≈ 0.20 (~3.6-4.0:1 against #262624 and #faf9f5),
// and the empty track is a see-through grey with a subtle border on either ground.
const FILL = ['#149245', '#c26606', '#e14348'] as const
const TEXT_STATUS = ['success', 'warning', 'error'] as const
const MUTED = 'inactive'
const TRACK_FILL_SVG = '#8a8f9c26'
const TRACK_STROKE_SVG = '#8a8f9c54'
// the terminal's cells take no see-through colour: its theme's own muted grey
const TRACK_CELL = 'inactive'
const TICK = '#767d8d'
const SWATCH: Record<string, string> = { Messages: '#0987a8', Tools: '#7968eb', Other: '#767d8d' }
const BUFFER = '#767d8d99'
const BUFFER_CELL = '#767d8d'
const SWITCH_OFF = '#767d8d'
const SWITCH_ON = '#149245'
// the light under the pointer, see-through so it reads on either ground
const LIT = '#8a8f9c2e'
const LIT_BORDER = '#8a8f9c5c'
// fully see-through: the unlit border, and the press's own hover tint, which drew a
// square frame round the light (the word "transparent" draws white or nothing)
const CLEAR = '#00000000'

// 5 hour first, then Weekly, then a model's own weekly counter
const order = (kind: string) => (kind === 'five_hour' ? 0 : kind === 'seven_day' ? 1 : 2)

// Context by what it holds, as shown (rounded): amber from 50% (a long context costs
// more on every reply: compacting pays), red from 80%
const CONTEXT_AMBER_AT = 50
const CONTEXT_RED_AT = 80
function fillLevel(percent: number): Level {
  if (!Number.isFinite(percent)) return 0
  const shown = Math.round(percent)
  return shown >= CONTEXT_RED_AT ? 2 : shown >= CONTEXT_AMBER_AT ? 1 : 0
}

function tokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  // 1M, not 1.0M or 1000k; 1.5M keeps its decimal
  if (n >= 999_500) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return `${Math.round(n)}`
}

type Segment = { color: string; share: number; kind?: 'used' | 'buffer' | 'free' }

const BAR_PX = 6
const SVG_BAR_H = 10
const SVG_BAR_Y = (SVG_BAR_H - BAR_PX) / 2
const BAR_R = BAR_PX / 2

// an iOS-style switch: a slim pill, the knob right and green when on, left and grey when off
const SWITCH_W = 30
const SWITCH_H = 18
const SWITCH_PAD = 2
// the cells the switch's box takes: the press under it is clipped to this, so the
// app's own button tint can't spill onto the text beside it
const SWITCH_CELLS = 4
// the box behind the switch measures a pixel off the drawing: nudge half a pixel
// so the pill sits in the hover light's centre
const SWITCH_NUDGE = 0.5

function switchSvg(on: boolean): string {
  const w = SWITCH_W - 2 * SWITCH_PAD
  const tall = SWITCH_H - 2 * SWITCH_PAD
  const p = SWITCH_PAD
  const knob = p + (on ? w - tall / 2 : tall / 2)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SWITCH_W}" height="${SWITCH_H}" viewBox="${-SWITCH_NUDGE} ${-SWITCH_NUDGE} ${SWITCH_W} ${SWITCH_H}">` +
    `<rect x="${p}" y="${p}" width="${w}" height="${tall}" rx="${tall / 2}" fill="${on ? SWITCH_ON : SWITCH_OFF}"/>` +
    `<circle cx="${knob}" cy="${p + tall / 2}" r="${tall / 2 - 2}" fill="#ffffff"/></svg>`
  )
}

// a thin rounded bar drawn in 1:1 pixel units so pill corners never squash, with a
// translucent bordered track and an optional 2px pace tick extending above and below
function barSvg(segments: Segment[], width: number, marker?: number): string {
  const px = Math.max(24, Number.isFinite(width) ? Math.round(width) : 24)
  const clean = segments.map(s => ({ ...s, share: Number.isFinite(s.share) && s.share > 0 ? s.share : 0 }))
  const total = clean.reduce((sum, s) => sum + s.share, 0) || 1
  const filled = clean.filter(s => s.kind !== 'free' && s.share > 0)
  const isSingleFill = filled.length === 1 && clean.some(s => s.kind === 'free')
  let x = 0
  const rects = filled
    .map(s => {
      const rawW = (s.share / total) * px
      const w = Math.min(px - x, Math.max(2, rawW))
      const rx = isSingleFill ? Math.min(BAR_R, w / 2) : 0
      const rect = `<rect x="${x.toFixed(2)}" y="${SVG_BAR_Y}" width="${w.toFixed(2)}" height="${BAR_PX}" rx="${rx.toFixed(2)}" fill="${s.color}"/>`
      x += w
      return rect
    })
    .join('')
  const track = `<rect x="0.5" y="${(SVG_BAR_Y + 0.5).toFixed(2)}" width="${px - 1}" height="${BAR_PX - 1}" rx="${(BAR_R - 0.5).toFixed(2)}" fill="${TRACK_FILL_SVG}" stroke="${TRACK_STROKE_SVG}" stroke-width="1"/>`
  const TICK_PX = 2
  let tick = ''
  if (marker !== undefined && Number.isFinite(marker)) {
    const clamped = Math.max(0, Math.min(100, marker))
    const tickX = Math.min(px - TICK_PX, Math.max(0, Math.round((clamped / 100) * px - TICK_PX / 2)))
    const filledRatio = x / px
    const insideFill = filled.length > 0 && clamped / 100 <= filledRatio
    tick =
      `<rect x="${tickX.toFixed(1)}" y="0" width="${TICK_PX}" height="${SVG_BAR_H}" rx="1" fill="${TICK}"/>` +
      (insideFill ? `<rect x="${(tickX + 0.5).toFixed(1)}" y="${SVG_BAR_Y}" width="1" height="${BAR_PX}" fill="#ffffff" opacity="0.88"/>` : '')
  }
  const clipId = `r-${px}`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${SVG_BAR_H}" viewBox="0 0 ${px} ${SVG_BAR_H}">` +
    `<clipPath id="${clipId}"><rect x="0" y="${SVG_BAR_Y}" width="${px}" height="${BAR_PX}" rx="${BAR_R}" ry="${BAR_R}"/></clipPath>` +
    `${track}<g clip-path="url(#${clipId})">${rects}</g>${tick}</svg>`
  )
}

type CellRun = { color: string; text: string }

// used bar on terminal: filled = the share used, tick = where the pace ends the window
function usedCellRuns(usedPct: number, level: Level, cells: number, marker?: number): CellRun[] {
  const n = Math.max(1, Number.isFinite(cells) ? Math.floor(cells) : 1)
  const pct = Number.isFinite(usedPct) ? usedPct : 0
  const filled = Math.max(0, Math.min(n, Math.round((pct / 100) * n)))
  // the tick sits on the track, past the fill: never in the middle of it
  const tick =
    marker === undefined || !Number.isFinite(marker) || filled >= n
      ? -1
      : Math.max(filled, Math.min(n - 1, Math.round((marker / 100) * n)))
  const runs: CellRun[] = []
  const push = (color: string, text: string) => {
    if (!text) return
    const prev = runs[runs.length - 1]
    if (prev && prev.color === color) prev.text += text
    else runs.push({ color, text })
  }
  for (let i = 0; i < n; i++) {
    if (i === tick) push('text', '┃')
    else if (i < filled) push(FILL[level], '━')
    else push(TRACK_CELL, '─')
  }
  return runs
}

function contextCellRuns(segments: Segment[], cells: number): CellRun[] {
  const n = Math.max(1, Number.isFinite(cells) ? Math.floor(cells) : 1)
  const clean = segments.map(s => ({ ...s, share: Number.isFinite(s.share) && s.share > 0 ? s.share : 0 }))
  const total = clean.reduce((sum, s) => sum + s.share, 0) || 1
  const parts = clean.map((s, i) => {
    const exact = (s.share / total) * n
    const count = Math.floor(exact)
    return { s, i, count, rem: exact - count }
  })
  let left = n - parts.reduce((sum, p) => sum + p.count, 0)
  for (const p of [...parts].sort((a, b) => b.rem - a.rem)) {
    if (left <= 0) break
    p.count += 1
    left -= 1
  }
  return parts
    .filter(p => p.count > 0)
    .map(p => ({
      color: p.s.kind === 'free' ? TRACK_CELL : p.s.color,
      text: (p.s.kind === 'free' ? '─' : p.s.kind === 'buffer' ? '┄' : '━').repeat(p.count),
    }))
}

// Language preference: driven by userConfig (`dil`: 'tr' | 'en' | 'otomatik'),
// with optional live override via `/kota dil ...`, synced across chats by timestamp.
type LangPrefRecord = { setting: LangSetting; base: LangSetting; t: number }
let activeLang: Lang = 'tr'
let configLangSetting: LangSetting = 'tr'
let langSeen = 0

function langPrefOf(v: unknown): LangPrefRecord | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const r = v as Partial<LangPrefRecord>
  const setting = parseLangSetting(r.setting)
  const base = parseLangSetting(r.base)
  if (!setting || !base || typeof r.t !== 'number' || !Number.isFinite(r.t)) return undefined
  return { setting, base, t: r.t }
}

async function applyLang($: EngineInterface, setting: LangSetting): Promise<Lang> {
  const next = await resolveLang($, setting)
  activeLang = next
  const cur = await read($, uiLang)
  if (cur !== next) await update($, uiLang, () => next)
  return next
}

async function syncLang($: EngineInterface): Promise<void> {
  const rec = langPrefOf(await keepGet($, 'langPref'))
  if (!rec || rec.base !== configLangSetting || rec.t <= langSeen) return
  langSeen = rec.t
  await applyLang($, rec.setting)
}

async function setLangPref($: EngineInterface, setting: LangSetting): Promise<Lang> {
  const t = Math.max(await $.clock.now(), langSeen + 1)
  langSeen = t
  await keepSet($, 'langPref', { setting, base: configLangSetting, t })
  return applyLang($, setting)
}

// The usage service rate-limits per login, and the app's own Usage panel asks it on
// the same allowance, so ask it seldom: when a chat opens, then every 2 minutes with the
// exact context count, one ask for the whole app (Cetvel's lease when it runs, else when
// it was last asked, kept for every chat). Between asks the figures every reply from
// Claude carries keep the band current.
const PLAN_EVERY_MS = 2 * 60_000
// how often the loop looks whether the next ask is due
const PLAN_CHECK_MS = 30_000
// a reading this old, with the asks meant to renew it every 2 minutes, is marked old
const STALE_AFTER_MS = 6 * 60_000
// timers drift: a 2-minute tick a moment early still counts as due
const PLAN_SLACK_MS = 10_000
// after a failed ask wait 2, then 5, then 15 minutes, or what the service says
const PLAN_BACKOFF_MS = [120_000, 300_000, 900_000]
// a hook may run 10 s: the ask gives up before that
const PLAN_TIMEOUT_MS = 8_000
const LOCAL_EVERY_MS = 3_000

type Backoff = { until: number; failures: number; error: string }
/**
 * 'no': the 3s tick, never asks; 'due': asks if 2 minutes have passed app-wide; 'open': a chat
 * opening or reloading, asks if the last ask is over 20 s old; 'now': a press, asks unless backed off
 */
type Ask = 'no' | 'due' | 'open' | 'now'

class AskError extends Error {
  constructor(
    readonly code: string,
    readonly retryAfterMs?: number,
  ) {
    super(code)
  }
}

// The plan's limits, as the app's "Plan usage limits" panel reads them: the account's
// usage endpoint, through the session's own credential (the plugin never sees it).
async function fetchPlan($: EngineInterface): Promise<PlanReading | null> {
  let auth: Awaited<ReturnType<EngineInterface['session']['authorize']>>
  try {
    auth = await within($, $.session.authorize(), PLAN_TIMEOUT_MS)
  } catch (error) {
    if (error instanceof Error && error.message === 'zaman aşımı') throw new AskError('timeout')
    throw error
  }
  // no Claude login (an API key, a gateway): there is no plan to ask about
  if (!auth || auth.kind !== 'bearer') return null
  let res: Awaited<ReturnType<EngineInterface['http']['fetch']>>
  try {
    res = await within(
      $,
      $.http.fetch('https://api.anthropic.com/api/oauth/usage', {
        auth: auth.handle,
        headers: { 'anthropic-beta': 'oauth-2025-04-20', 'content-type': 'application/json' },
      }),
      PLAN_TIMEOUT_MS,
    )
  } catch (error) {
    throw new AskError(error instanceof Error && error.message === 'zaman aşımı' ? 'timeout' : 'offline')
  }
  if (!res.ok) {
    const header = Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === 'retry-after')?.[1]
    const seconds = Number(Array.isArray(header) ? header[0] : header)
    const retry = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined
    throw new AskError(res.status === 429 ? 'rate_limited' : `http:${res.status}`, retry)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(res.text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad')
  } catch {
    throw new AskError('bad_response')
  }
  // limits[] first (the plan's shape and the model counters), the older keys the way back
  const plan = readPlan(parsed)
  if (!plan) throw new AskError('no_limits')
  return plan
}

type Saved = { at: number; limits: Limit[]; known?: boolean }
const isSaved = (v: unknown): v is Saved =>
  !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as Saved).at === 'number' && Number.isFinite((v as Saved).at) && Array.isArray((v as Saved).limits)

// this chat's own reading from its replies, and when it last changed. The first sight
// of it (after a load or a reload) has no known age: the session says only what its last
// reply carried, not when. It then ranks below any reading with a known, recent time.
let live: Saved | undefined
let isFirstSight = false

// the chat as Cetvel knows it: a hash of its id, never the id
let clientName: string | undefined
async function client($: EngineInterface): Promise<string> {
  if (clientName) return clientName
  const id = autoChat ?? (await chatId($))
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193)
  clientName = `kota-bandi-${(h >>> 0).toString(36)}`
  return clientName
}

// kota-bandi is a fork of usage-quota: what that one's store held (each chat's auto
// compact, the learned pace, the last limits) is copied over once, never over a newer
// value. Read only: nothing here turns that mod on or off, or touches the settings.
const OLD_STORE = 'usage-quota_claude-code-usage-quota-mod-'
const MIGRATED_KEYS = /^(autoCompact:|pace$|limits$|planLimits$|calib$)/
async function migrateStore($: EngineInterface): Promise<void> {
  if (await keepGet($, 'migrated')) return
  try {
    const config = await configDir($)
    if (config) {
      const dir = `${config}/plugins/store`
      const old = (await $.fs.list(dir))
        .filter(f => f.kind === 'file' && f.name.startsWith(OLD_STORE) && f.name.endsWith('.json'))
        .sort((a, b) => b.mtimeMs - a.mtimeMs)[0]
      if (old) {
        const parsed = JSON.parse(String(await $.fs.read(`${dir}/${old.name}`))) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
            if (!MIGRATED_KEYS.test(key)) continue
            if ((await keepGet($, key)) === undefined) await keepSet($, key, value)
          }
        }
      }
    }
  } catch (error) {
    $.ui.log(`kota-bandi: eski ayarlar kopyalanamadı: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  }
  await keepSet($, 'migrated', true)
}

// The plan answer's key names and types, kept once (and again when they change) in this
// mod's own data folder: no value, no token. What shape an Ultra answer has (is
// five_hour missing or null?) can be read from it.
async function noteShape($: EngineInterface, shape: Record<string, unknown>, now: number): Promise<void> {
  try {
    const sig = JSON.stringify(shape)
    if ((await keepGet($, 'shapeSig')) === sig) return
    const dir = await dataDir($)
    if (!dir) return
    await $.fs.write(`${dir}/usage-alanlari.json`, JSON.stringify({ surum: 1, tarih: new Date(now).toISOString(), ...shape }, null, 2))
    await keepSet($, 'shapeSig', sig)
  } catch {
    // a note that could not be written is tried again with the next answer
  }
}

// a second ask this soon after the last is never made, a press's included
const PLAN_MIN_GAP_MS = 5_000
// an ask at opening (and at a reload) is made when the last one is older than this
const OPEN_MIN_GAP_MS = 20_000
// another chat's claim to ask this recent is respected
const CLAIM_MS = 10_000
// readings from the service or Cetvel at most this old rank above the session's first sight
const FRESH_MS = 10 * 60_000

// Three sources, and the newest wins: the usage service (asked seldom, shared by every
// chat), the figures each reply from Claude carries (this chat's, stamped when they
// last changed) and Cetvel's (any chat's, while it runs). A window that has reset since is dropped.
async function limitsOf(
  $: EngineInterface,
  rateLimits: SessionRateLimit[],
  now: number,
  ask: Ask,
): Promise<{ limits: Limit[]; at?: number; error?: string; absent: string[]; hasPlan: boolean; isAgeUnknown: boolean }> {
  if (rateLimits.length > 0) {
    const limits = rateLimits.map(r => ({
      kind: r.kind,
      percentUsed: Number.isFinite(r.percentUsed) ? Math.max(0, r.percentUsed) : 0,
      resetsAt: r.resetsAt,
    }))
    if (!live) {
      live = { at: now, limits, known: false }
      isFirstSight = true
    } else if (JSON.stringify(live.limits) !== JSON.stringify(limits)) {
      live = { at: now, limits, known: true }
      cetvelSend('yanit_ratelimits', limits, await client($), now)
    }
  }
  const stored = await keepGet($, 'limits')
  let saved = isSaved(stored) ? stored : undefined
  // The first sight goes to the service only when nothing better is known: its age is not,
  // and sent with the time of now it would pass for a fresh reading to every other chat
  if (isFirstSight && live) {
    isFirstSight = false
    const other = cetvelClaude(now)
    const hasBetter = (saved && now - saved.at < FRESH_MS) || (other && now - other.at < FRESH_MS)
    if (!hasBetter) cetvelSend('yanit_ratelimits', live.limits, await client($), now)
  }
  const back = (await keepGet($, 'planBackoff')) as Backoff | undefined
  let backoff = back && typeof back.until === 'number' && Number.isFinite(back.until) ? back : undefined
  const asked = await keepGet($, 'planAskedAt')
  const askedAt = typeof asked === 'number' && Number.isFinite(asked) ? asked : 0
  const isFree = now >= (backoff?.until ?? 0)
  const sinceAsk = now - askedAt
  const isDue =
    ask === 'now'
      ? sinceAsk >= PLAN_MIN_GAP_MS
      : ask === 'open'
        ? sinceAsk >= OPEN_MIN_GAP_MS
        : ask === 'due' && sinceAsk >= PLAN_EVERY_MS - PLAN_SLACK_MS
  // with Cetvel running, one chat holds the 2-minute lease and asks; the rest read its
  // answer. A chat that has not looked at Cetvel yet (just opened: the exact count's
  // ask can come before the opening one) looks first, else its lease reads 'none'
  if (isDue && isFree && !cetvelLooked()) await cetvelLook($, now)
  if (isDue && isFree && (await cetvelLease($, await client($), now)) !== 'refused' && (await claimAsk($, now))) {
    try {
      const plan = await fetchPlan($)
      if (plan) {
        saved = { at: now, limits: plan.limits }
        await keepSet($, 'limits', saved)
        await keepSet($, 'planLimits', saved)
        // the plan's own answer is the shape of the plan: a window it leaves out (Ultra has
        // no 5 hour one) is not running anywhere, whatever an older reading or Cetvel holds.
        // A later answer that has it again (back to Max) brings the window back at once
        await keepSet($, 'planShape', { at: now, absent: plan.absent })
        await noteShape($, plan.shape, now)
        cetvelSend('oauth_usage', plan.limits, await client($), now, plan.raw)
      }
      if (backoff) await keepSet($, 'planBackoff', { until: 0, failures: 0, error: '' })
      backoff = undefined
    } catch (error) {
      const failures = (backoff?.failures ?? 0) + 1
      const wait =
        error instanceof AskError && error.retryAfterMs !== undefined
          ? error.retryAfterMs
          : PLAN_BACKOFF_MS[Math.min(failures - 1, PLAN_BACKOFF_MS.length - 1)]!
      // the band says it in its own words; the engine's own goes to the debug log
      if (!(error instanceof AskError)) $.ui.log(`kota-bandi: kullanım sorusu: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
      backoff = { until: now + wait, failures, error: error instanceof AskError ? error.code : 'unknown' }
      await keepSet($, 'planBackoff', backoff)
    }
  }
  const shared = cetvelClaude(now)
  const absent = await absentKinds($, now, shared)
  const strip = (r: Saved | undefined): Saved | undefined =>
    r && absent.size > 0 ? { ...r, limits: r.limits.filter(l => !absent.has(l.kind)) } : r
  const candidates = [strip(saved), strip(live), strip(shared ? { at: shared.at, limits: shared.limits } : undefined)].filter(
    (r): r is Saved => r !== undefined && r.limits.length > 0,
  )
  // the session's first sight has no known age: below any reading that has a recent one
  const hasRecent = candidates.some(r => r.known !== false && now - r.at < FRESH_MS)
  const rank = (r: Saved) => (r.known === false && hasRecent ? -1 : r.at)
  const sources = [...candidates].sort((x, y) => rank(y) - rank(x))
  const newest = sources[0]
  // a window the newest reading lacks (Cetvel fed by a status line with the 5 hour one
  // alone, a reply carrying no model counter) is taken from the next newest that has it,
  // never shown as not running
  const kinds = new Set<string>([...Object.keys(WINDOWS), ...sources.flatMap(s => s.limits.map(l => l.kind).filter(isScoped))])
  const pick: Saved | undefined = newest && {
    at: newest.at,
    limits: [
      ...newest.limits,
      ...[...kinds]
        .filter(kind => !absent.has(kind) && !newest.limits.some(l => l.kind === kind))
        .map(kind => sources.find(s => s.limits.some(l => l.kind === kind))?.limits.find(l => l.kind === kind))
        .filter((l): l is Limit => l !== undefined),
    ],
  }
  // newer reply figures go to the store too, so other chats get them
  if (live && live.known !== false && newest === live && (!saved || live.at > saved.at)) await keepSet($, 'limits', { at: live.at, limits: live.limits })
  // The reply figures run behind the usage service, which the app's panel reads: whole
  // percents, and seen at 18 for an hour while the service said 19.0. Use only climbs
  // within a window, so a newer reply figure below the service's last answer is stale:
  // the higher of the two is kept. Above it, the reply's is news.
  const planned = await keepGet($, 'planLimits')
  const plan = isSaved(planned) ? planned : undefined
  const finer = (l: Limit): Limit => {
    const pct = Number.isFinite(l.percentUsed) ? Math.max(0, l.percentUsed) : 0
    const p = plan?.limits.find(x => x.kind === l.kind)
    return p && sameWindow(p.resetsAt, l.resetsAt) && Number.isFinite(p.percentUsed) && p.percentUsed > pct
      ? { ...l, percentUsed: p.percentUsed }
      : { ...l, percentUsed: pct }
  }
  // a window that has reset (or holds an unparseable reset) stays, at 0: the forecast reads it as not running
  const limits = (pick?.limits ?? []).map(l => {
    const resetMs = l.resetsAt !== undefined ? Date.parse(l.resetsAt) : NaN
    return l.resetsAt !== undefined && (!Number.isFinite(resetMs) || resetMs <= now) ? { kind: l.kind, percentUsed: 0, ...(l.label ? { label: l.label } : {}) } : finer(l)
  })
  // the reading's age: its own time when it is known; else (the session's first sight)
  // the plan's last answer, the only time there is
  const isAgeUnknown = newest !== undefined && newest.known === false
  const at = isAgeUnknown ? plan?.at : pick?.at
  return { limits, at, error: backoff?.error || undefined, absent: [...absent], hasPlan: plan !== undefined, isAgeUnknown }
}

// One chat asks at a time, with no service to hand out a lease: a chat writes its claim,
// reads it back, and asks only when it is the one that stands (and no other chat's claim
// is a few seconds old). Between chats of the one machine this narrows a race to the
// moment two write in the same instant, which the read-back then settles for most.
async function claimAsk($: EngineInterface, now: number): Promise<boolean> {
  const mine = await client($)
  const held = (await keepGet($, 'planClaim')) as { by?: unknown; at?: unknown } | undefined
  if (held && typeof held.by === 'string' && held.by !== mine && typeof held.at === 'number' && now - held.at >= 0 && now - held.at < CLAIM_MS) return false
  await keepSet($, 'planClaim', { by: mine, at: now })
  const back = (await keepGet($, 'planClaim')) as { by?: unknown } | undefined
  if (back && typeof back.by === 'string' && back.by !== mine) return false
  await keepSet($, 'planAskedAt', now)
  return true
}

// How long the plan's last answer counts as its shape with no newer one (asks fail,
// the service is down): a plan changed back gets its window again on the next answer.
const SHAPE_KEEP_MS = 3 * 24 * 3_600_000
type PlanShape = { at: number; absent: string[] }
const isShape = (v: unknown): v is PlanShape =>
  !!v && typeof v === 'object' && typeof (v as PlanShape).at === 'number' && Array.isArray((v as PlanShape).absent)

/**
 * The window kinds the plan's last answer left out (Ultra: five_hour), while that answer
 * stands. With no answer to go by, Kadran's plan code is a second signal: an Ultra plan has
 * no 5 hour window (the first answer, or the first one after the shape expired, settles it).
 */
async function absentKinds($: EngineInterface, now: number, shared?: { plan?: string }): Promise<Set<string>> {
  const shape = await keepGet($, 'planShape')
  if (!isShape(shape) || now - shape.at > SHAPE_KEEP_MS) return shared?.plan === 'ultra' ? new Set(['five_hour']) : new Set()
  // never every window: an answer that left all out is no shape at all
  const kinds = shape.absent.filter(k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(WINDOWS, k))
  return new Set(kinds.length < Object.keys(WINDOWS).length ? kinds : [])
}

// What the forecast learns, shared by every chat: how far each past window got (its
// peak, the last few kept), and the running one's peak and skipped %.
type PaceWindow = { resetsAt: number; peak: number; skip: number }
type PaceStore = { finals: Record<string, number[]>; windows: Record<string, PaceWindow> }
const TYPICAL_DEFAULT = 50
const FINALS_KEPT = 8
// one window's reset time as two readings give it: a few minutes apart at most
const SAME_WINDOW_MS = 10 * 60_000

// A chat reopened with a long history re-reads it all on its first reply: one big jump
// in usage. Its first turn notes the limits it started from; the first new reading
// that moved is that jump, and is left out of the pace. Only for a chat that opened
// with this much already in it (a new chat's first reply is real work).
const RESUME_MIN_TOKENS = 20_000
let openMessages = 0
// opening until this chat's first main turn starts (the `opening` state, which a reload keeps)
async function isOpeningNow($: EngineInterface): Promise<boolean> {
  const op = await read($, opening)
  return !op.done || op.chat !== (autoChat ?? (await chatId($)))
}
let spikeFrom: { at: number; limits: Limit[] } | undefined

function median(list: number[] | undefined): number | undefined {
  if (!list || list.length === 0) return undefined
  const s = list.filter(n => typeof n === 'number' && Number.isFinite(n)).sort((a, b) => a - b)
  if (s.length === 0) return undefined
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

const sameWindow = (a: string | undefined, b: string | undefined) => {
  if (a === undefined || b === undefined) return false
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  return Number.isFinite(ta) && Number.isFinite(tb) && Math.abs(ta - tb) <= SAME_WINDOW_MS
}

// the jump the reopened chat's first reply made, once a reading after it has moved
function takeSpike(): Record<string, number> | undefined {
  if (!spikeFrom || !live || live.at <= spikeFrom.at) return undefined
  const jump: Record<string, number> = {}
  for (const l of live.limits) {
    const before = spikeFrom.limits.find(b => b.kind === l.kind)
    if (before && sameWindow(before.resetsAt, l.resetsAt) && Number.isFinite(l.percentUsed) && Number.isFinite(before.percentUsed) && l.percentUsed > before.percentUsed) {
      jump[l.kind] = l.percentUsed - before.percentUsed
    }
  }
  if (Object.keys(jump).length === 0) return undefined
  spikeFrom = undefined
  return jump
}

function paceStore(v: unknown): PaceStore {
  const p = v as PaceStore | undefined
  return p && typeof p === 'object' && !Array.isArray(p) && p.finals && typeof p.finals === 'object' && p.windows && typeof p.windows === 'object'
    ? p
    : { finals: {}, windows: {} }
}

async function trackPace($: EngineInterface, limits: Limit[], now: number): Promise<Record<string, PaceOf>> {
  const spike = takeSpike()
  const saved = paceStore(await keepGet($, 'pace'))
  let isChanged = false
  const pace: Record<string, PaceOf> = {}
  for (const l of limits) {
    const resetsAt = l.resetsAt ? Date.parse(l.resetsAt) : NaN
    if (!specOf(l.kind) || !Number.isFinite(resetsAt) || resetsAt <= now) continue
    const used = Number.isFinite(l.percentUsed) ? Math.max(0, l.percentUsed) : 0
    let w = saved.windows[l.kind]
    if (!w || !Number.isFinite(w.resetsAt) || Math.abs(w.resetsAt - resetsAt) > SAME_WINDOW_MS) {
      // a new window: the last one's peak is how far it got
      if (w && Number.isFinite(w.peak) && w.peak > 0) saved.finals[l.kind] = [...(saved.finals[l.kind] ?? []), w.peak].slice(-FINALS_KEPT)
      w = { resetsAt, peak: used, skip: 0 }
      saved.windows[l.kind] = w
      isChanged = true
    } else if (used > w.peak) {
      w.peak = used
      isChanged = true
    }
    const jump = spike?.[l.kind]
    if (jump) {
      w.skip = Math.min(w.peak, (Number.isFinite(w.skip) ? w.skip : 0) + jump)
      isChanged = true
    }
    const finals = saved.finals[l.kind]
    pace[l.kind] = { typical: median(finals) ?? TYPICAL_DEFAULT, skip: Number.isFinite(w.skip) ? w.skip : 0, n: finals?.length ?? 0 }
  }
  if (isChanged) await keepSet($, 'pace', saved)
  return pace
}

// An early warning toasts once a window: in one chat, the rest see it was said
const warned = new Set<string>()
// a warning needs the run-out to hold for this long (a reading or two never warns)
const EARLY_CONFIRM_MS = 90_000
const earlySince = new Map<string, number>()
async function warnEarly($: EngineInterface, limits: Limit[], pace: Record<string, PaceOf>, ewma: Record<string, Ewma>, now: number): Promise<void> {
  for (const l of limits) {
    // an early warning only for a window the band shows
    if (!isShown(l.kind, configView)) continue
    const f = forecast(l, now, pace[l.kind], ewma[l.kind])
    const key = f ? `${f.kind}:${Math.round(f.resetsAt / 60_000)}` : l.kind
    if (!f || !isEarly(f)) {
      earlySince.delete(key)
      continue
    }
    const since = earlySince.get(key) ?? now
    earlySince.set(key, since)
    capMap(earlySince, 64)
    if (now - since < EARLY_CONFIRM_MS) continue
    if (warned.has(key)) continue
    warned.add(key)
    capSet(warned, 64)
    const rawSaid = await keepGet($, 'earlyWarned')
    const said = rawSaid && typeof rawSaid === 'object' && !Array.isArray(rawSaid) ? (rawSaid as Record<string, number>) : {}
    if (said[key]) continue
    const fresh = Object.fromEntries(Object.entries(said).filter(([, t]) => typeof t === 'number' && Number.isFinite(t) && now - t < 8 * 24 * 3_600_000))
    await keepSet($, 'earlyWarned', { ...fresh, [key]: now })
    $.ui.toast(earlyText(f, now, activeLang))
  }
}

// The window is shown as three groups: Messages, Tools (System + MCP tools) and Other
// (the system prompt, skills, memory files, agents, MCP server instructions).
const TOOL_NAMES = new Set(['System tools', 'MCP tools'])
type Group = 'Messages' | 'Tools' | 'Other'
const groupOf = (name: string): Group => (name === 'Messages' ? 'Messages' : TOOL_NAMES.has(name) ? 'Tools' : 'Other')

// The free local breakdown ('summary') estimates each category from its text, which
// reads tools ~1.3-1.6x heavy. The exact count ('full', what /context and the app's
// Context window panel show) costs no tokens but sends one token-count request per tool
// and memory file (~320 here). So it runs every 2 minutes in one chat of all: the
// exact/estimate ratio of Tools and Other is kept for every chat (with when it was
// counted), and a chat that finds it fresh takes it instead of counting again.
const CALIBRATE_EVERY_MS = 2 * 60_000
// The ratio only moves when the tools or memory files change: a count stays good up to 20 minutes while the free
// estimate of Tools and Other is within 2% of what it was at the count (a new MCP server, skill or CLAUDE.md
// moves it at once, and then it is counted again at the next 2-minute look)
const CALIBRATE_MAX_MS = 20 * 60_000
type Calib = Partial<Record<Group, number>> & { t?: number; g?: Partial<Record<Group, number>> }

let calib: Partial<Record<Group, number>> = {}
let isCalibrating = false
let calibratingSince = 0
// work that has run this long is taken for lost (a call that never answers), so the next
// look starts afresh: one stuck call never freezes the band for good
const WORK_STUCK_MS = 45_000
// one read of the session's usage: it answers at once, or it is not answering
const USAGE_TIMEOUT_MS = 10_000
const FULL_USAGE_TIMEOUT_MS = 40_000
// another chat's count in progress is respected this long (its own time limit and a little more)
const CALIB_CLAIM_MS = FULL_USAGE_TIMEOUT_MS + 10_000
// Right after /compact there is no API reply yet, so the window's real total is unknown
// and the local estimate is all there is. The exact count fills that gap until the next reply.
let exactCount: { at: number; sums: Record<Group, number> } | undefined
let noReplySince: number | undefined

function ratiosOf(v: unknown): Partial<Record<Group, number>> {
  const c = v && typeof v === 'object' && !Array.isArray(v) ? (v as Calib) : ({} as Calib)
  const out: Partial<Record<Group, number>> = {}
  for (const g of ['Tools', 'Other'] as const) {
    const r = c[g]
    if (typeof r === 'number' && Number.isFinite(r) && r > 0 && r < 100) out[g] = r
  }
  return out
}

function sumGroups(categories: readonly { name: string; tokens: number; kind: string }[]): Record<Group, number> {
  const sums: Record<Group, number> = { Messages: 0, Tools: 0, Other: 0 }
  for (const c of categories) {
    if (c.kind === 'used' && Number.isFinite(c.tokens) && c.tokens > 0) sums[groupOf(c.name)] += c.tokens
  }
  return sums
}

/** `exact`: this chat needs its own count (no reply since a compaction), not just the ratio. */
async function calibrate($: EngineInterface, exact = false): Promise<void> {
  const now = await $.clock.now()
  if (isCalibrating && now - calibratingSince < WORK_STUCK_MS) return
  const shared = (await keepGet($, 'calib')) as Calib | undefined
  // the free local estimate first (no tokens, no requests): it says whether the tools or memory changed since the count
  const rough0 = exact ? undefined : await within($, $.session.usage({ breakdown: 'summary' }), USAGE_TIMEOUT_MS).catch(() => undefined)
  const age = typeof shared?.t === 'number' && Number.isFinite(shared.t) ? now - shared.t : Infinity
  const isFresh =
    age < CALIBRATE_EVERY_MS - PLAN_SLACK_MS || (age < CALIBRATE_MAX_MS && rough0 !== undefined && sameBasis(shared?.g, sumGroups(rough0.context.breakdown?.categories ?? [])))
  // The count takes up to 40 s and its time is written when it ends: a chat that looks meanwhile would start a
  // second one (some 320 token-count requests each). The one counting says so first; the others take the last ratios.
  let isOtherCounting = false
  if (!exact && !isFresh) {
    const mine = await client($)
    const held = (await keepGet($, 'calibClaim')) as { by?: unknown; at?: unknown } | undefined
    if (held && typeof held.by === 'string' && held.by !== mine && typeof held.at === 'number' && now - held.at >= 0 && now - held.at < CALIB_CLAIM_MS) isOtherCounting = true
    else {
      await keepSet($, 'calibClaim', { by: mine, at: now })
      const back = (await keepGet($, 'calibClaim')) as { by?: unknown } | undefined
      if (back && typeof back.by === 'string' && back.by !== mine) isOtherCounting = true
    }
  }
  if (!exact && (isFresh || isOtherCounting)) {
    calib = ratiosOf(shared)
  } else {
    isCalibrating = true
    calibratingSince = now
    try {
      const full = await within($, $.session.usage({ breakdown: 'full' }), FULL_USAGE_TIMEOUT_MS)
      const rough = await within($, $.session.usage({ breakdown: 'summary' }), USAGE_TIMEOUT_MS)
      const real = sumGroups(full.context.breakdown?.categories ?? [])
      const guess = sumGroups(rough.context.breakdown?.categories ?? [])
      const next = { ...calib }
      for (const g of ['Tools', 'Other'] as const) if (guess[g] > 0 && real[g] > 0) next[g] = real[g] / guess[g]
      calib = next
      exactCount = { at: await $.clock.now(), sums: real }
      await keepSet($, 'calib', { ...next, t: now, g: { Tools: guess.Tools, Other: guess.Other } })
    } catch (error) {
      $.ui.log(`kota-bandi: kesin sayım başarısız: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    } finally {
      isCalibrating = false
    }
  }
  lastSnapshot = ''
  // the usage service is asked alongside (it has its own timer too, so a count that hangs holds nothing back)
  await refresh($, 'due')
}

// Auto compact fires whenever the chat is idle (no turn running) and the context
// is at or past the %: at the end of a turn, on opening a chat, on any refresh between
// turns. Held back by: `waits` (the band is asking, or the person chose "after my next
// compact": cleared by a real compaction, by the context dropping below the %, by a new
// %, and an ask left unanswered for a minute counts as "now"), `stuck` (a compaction
// already ran, or could not start, and the context is still past the %: it would only
// repeat; dropping below clears it, and a turn ending 5 minutes on tries again), the
// engine (its own threshold at or under the %: it compacts first, mid-turn too, so the
// band stands back, until ENGINE_GRACE points past it at a turn's end) and a compaction just done (3 minutes, and until the next reply's %:
// a stale % never fires a second one). The % is compared as the band shows it, rounded.
const ASK_MAX_MS = 60_000
const STUCK_MAX_MS = 5 * 60_000
const SETTLE_MS = 3 * 60_000
let settleUntil = 0
let awaitsReply = false
// the engine's threshold in % of the window (breakdown.autoCompactThreshold, lowered by
// CLAUDE_AUTOCOMPACT_PCT_OVERRIDE where set: engineThreshold), undefined when it says none
let engineAt: number | undefined
const isEngineFirst = (at: number): boolean => engineAt !== undefined && engineAt <= at
// The engine's backup: where the engine comes first the band waits, but once the context is
// ENGINE_GRACE points past the engine's threshold and still nothing compacted (an engine process
// started on an older setting, its refill breaker...), the band compacts itself at a turn's end.
// The ask (askIfPast) stays out of it: nothing is asked of a backup.
const ENGINE_GRACE = 10
// the % the band fires at: its own, or where the engine comes first, the engine's plus the grace
const triggerOf = (at: number): number => (engineAt !== undefined && engineAt <= at ? Math.round(engineAt) + ENGINE_GRACE : at)
// shortcut: the engine's own formula is not exposed. Measured (13.12): with the override set it
// compacts at pct% of (window − 20k), never above its usual threshold (window − 33k), while the
// breakdown's threshold leaves the override out. The window is taken back as threshold + 33k, so
// another buffer, or a change to the engine's formula, leaves this an approximation.
const ENGINE_BUFFER = 33_000
const ENGINE_PCT_OFF = 20_000
function engineThreshold(threshold: unknown, override: string | undefined): number | undefined {
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold <= 0) return undefined
  const raw = override?.trim() ?? ''
  if (!/^\d+(\.\d+)?$/.test(raw)) return threshold
  const pct = Number(raw)
  if (!(pct >= 1 && pct <= 100)) return threshold
  return Math.min(threshold, (pct / 100) * (threshold + ENGINE_BUFFER - ENGINE_PCT_OFF))
}
async function markCompacted($: EngineInterface): Promise<void> {
  settleUntil = Math.max(settleUntil, (await $.clock.now()) + SETTLE_MS)
}
let hadReply = false
async function setHold($: EngineInterface, patch: Partial<Hold>): Promise<void> {
  const now = patch.waits || patch.stuck ? await $.clock.now() : 0
  await update($, hold, held => ({
    ...held,
    ...patch,
    ...(patch.waits ? { waitsSince: now } : {}),
    ...(patch.stuck !== undefined ? { stuckSince: patch.stuck ? now : 0, failed: patch.stuck && patch.failed === true } : {}),
  }))
}
let isBusy = false
// Observed from AbovePrompt `e.props.isWorking`: protects mid-turn reloads before turn.start fired
let renderWorking = false
let isCompactingLocal = false
let lastPercent = 0

async function setCompacting($: EngineInterface, value: boolean): Promise<void> {
  isCompactingLocal = value
  try {
    await update($, compacting, () => value)
  } catch {
    // state update failure never leaks the lock
  }
}

function compactNow($: EngineInterface): void {
  if (isCompactingLocal) return
  isCompactingLocal = true
  // compacting takes longer than a press or a hook may run, so a timer starts it
  $.clock.after(0, async () => {
    await setCompacting($, true)
    try {
      await $.command.run({ command: 'compact' })
      // manual compact succeeded: clear any stuck/waits hold and refresh figures
      await update($, autoAsk, () => null)
      await setHold($, { waits: false, stuck: false })
      await markCompacted($)
      lastSnapshot = ''
      await refresh($)
    } catch (error) {
      const t = stringsOf(activeLang)
      // said in the band's words; the engine's own goes to the debug log
      $.ui.toast(isBusy || renderWorking ? t.compactBusyToast : t.compactFailedToast)
      $.ui.log(`kota-bandi: sıkıştırma başlatılamadı: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    } finally {
      await setCompacting($, false)
    }
  })
}

// Auto compact compacts through the session itself, not by typing /compact: a
// command run from the end of a turn is refused while the turn winds down. The
// compaction also rejects while a turn runs, so it is tried again a few times, a
// couple of seconds apart; after the last it holds (stuck) instead of starting over.
// The desktop app (an SDK session) has no direct compaction: there /compact runs as a
// turn of its own, so it is typed, as the Compact button does. Which way works is
// learnt from a compaction that started, never from one refusal: a refusal of one way
// tries the other next, and only "direct refused, typed started" settles on typing.
const AUTO_TRIES = 6
let canCompactDirectly = true
const AUTO_RETRY_MS = 2_000
type Way = 'direct' | 'typed'

function autoCompactNow($: EngineInterface, attempt = 1, way: Way = canCompactDirectly ? 'direct' : 'typed', wasDirectRefused = false): void {
  if (attempt === 1) {
    if (isCompactingLocal) return
    isCompactingLocal = true
  }
  $.clock.after(attempt === 1 ? 1_000 : AUTO_RETRY_MS, async () => {
    // a main turn started meanwhile: never mid-reply; its end (watchAuto) starts it again
    if (isBusy || renderWorking) {
      await setCompacting($, false)
      $.ui.log('kota-bandi: otomatik sıkıştırma ertelendi: yanıt sürüyor', { to: 'debug' })
      return
    }
    if (attempt === 1) await setCompacting($, true)
    let result: Awaited<ReturnType<EngineInterface['session']['compact']>> | undefined
    try {
      result = way === 'direct' ? await $.session.compact() : (await $.command.run({ command: 'compact' }), undefined)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      const isDirectRefused = wasDirectRefused || way === 'direct'
      if (attempt < AUTO_TRIES) {
        // where typing is known to be the way, it stays; else the other way next
        const nextWay: Way = !canCompactDirectly ? 'typed' : way === 'direct' ? 'typed' : 'direct'
        return autoCompactNow($, attempt + 1, nextWay, isDirectRefused)
      }
      await setCompacting($, false)
      // nothing learnt from a run of refusals: the next time starts with the direct way
      canCompactDirectly = true
      // held, not tried again every 3 s: until the context drops below the %, the
      // person compacts with the button, or a turn ends 5 minutes on
      await setHold($, { stuck: true, failed: true })
      $.ui.toast(stringsOf(activeLang).autoFailedToast(AUTO_TRIES))
      $.ui.log(`kota-bandi: otomatik sıkıştırma başarısız: ${reason}`, { to: 'debug' })
      return
    }
    // it started: which way works here is known now
    if (way === 'direct') canCompactDirectly = true
    else if (wasDirectRefused) canCompactDirectly = false
    await markCompacted($)
    await setCompacting($, false)
    // From here on the compaction stands: a failed read after it is logged, never taken
    // for a compaction that did not start (that started a second one)
    try {
      // held as stuck while the figures are read again, so no tick fires a second one
      await setHold($, { stuck: true })
      const t = stringsOf(activeLang)
      if (result && 'skip' in result && result.skip) {
        $.ui.toast(t.autoSkippedToast)
        $.ui.log(`kota-bandi: sıkıştırma atlandı: ${result.skip}`, { to: 'debug' })
      }
      lastSnapshot = ''
      const usage = await $.session.usage({ breakdown: 'summary' })
      const rawPct = usage.context.percent
      const percent = typeof rawPct === 'number' && Number.isFinite(rawPct) ? rawPct : 0
      // still past the % after compacting: say so once, and do not loop on it
      const auto = await read($, autoCompact)
      const trigger = auto.at !== null ? triggerOf(auto.at) : null
      if (trigger !== null && Math.round(percent) >= trigger) {
        $.ui.toast(t.autoStillAboveToast(Math.round(percent), trigger))
      } else await setHold($, { stuck: false })
      await refresh($)
    } catch (error) {
      // still held as stuck: the next reading below the % clears it
      $.ui.log(`kota-bandi: sıkıştırma sonrası okuma: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    }
  })
}

// called with the context % whenever it is read (`isTurnEnd`: from a main turn's end)
async function watchAuto($: EngineInterface, percent: number, isTurnEnd = false): Promise<void> {
  const pct = Number.isFinite(percent) ? percent : 0
  lastPercent = pct
  const auto = await read($, autoCompact)
  if (!auto.isOn || auto.at === null || !Number.isFinite(auto.at)) return
  const held = await read($, hold)
  const now = await $.clock.now()
  // the engine compacts first: the band only backs it up, ENGINE_GRACE points past its threshold
  const isBackup = isEngineFirst(auto.at)
  // below the % (or the engine's backup point): nothing to hold, nothing to fire
  if (Math.round(pct) < triggerOf(auto.at)) {
    if (held.stuck || held.waits) {
      await update($, autoAsk, () => null)
      await setHold($, { waits: false, stuck: false })
    }
    return
  }
  if (held.waits) {
    // an ask left unanswered a minute counts as "now"; a chosen "after my next compact" waits on
    if ((await read($, autoAsk)) === null || now - (held.waitsSince ?? 0) < ASK_MAX_MS) return
    await update($, autoAsk, () => null)
    await setHold($, { waits: false })
  }
  if (held.stuck) {
    // tried again only at a turn's end, with a reply since: an idle chat never repeats it every few minutes
    if (!isTurnEnd || now - (held.stuckSince ?? 0) < STUCK_MAX_MS) return
    await setHold($, { stuck: false })
  }
  if (isBusy || renderWorking || isCompactingLocal || awaitsReply || now < settleUntil) return
  // the backup only at a turn's end: the engine had that turn to compact and did not
  if (isBackup && !isTurnEnd) return
  const t = stringsOf(activeLang)
  $.ui.toast(isBackup && engineAt !== undefined ? t.engineLateToast(Math.round(pct), Math.round(engineAt)) : t.autoTriggeredToast(Math.round(pct), auto.at))
  autoCompactNow($)
}

// the % is set with two buttons, 5 points a press, 15 to 95: no text field, whose
// chrome the band had to clip and which then showed one digit of two on the desktop
const AT_MIN = 15
// the % whenever there is none (a first switch-on) is AT_DEFAULT, from esik.ts
const AT_MAX = 95
const AT_STEP = 5

const clampAt = (v: number | null | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return AT_DEFAULT
  return Math.min(AT_MAX, Math.max(AT_MIN, Math.round(v)))
}

// `kaynak`: a press sets it by hand; a /clear carrying the old chat's on keeps who set that.
// Kept with the setting (the store's `kaynak`, the shared file's `t`: 0 for a default),
// so a later default can move one the band set, never one a person chose.
async function saveAuto($: EngineInterface, next: AutoCompact, kaynak: Source = BY_HAND): Promise<void> {
  const clean: AutoCompact = { isOn: next.isOn, at: clampAt(next.at) }
  await update($, autoCompact, () => clean)
  const id = autoChat ?? (await chatId($))
  autoSource = kaynak
  await keepSet($, `autoCompact:${id}`, { isOn: clean.isOn, at: clean.at, kaynak })
  // shared with piksel-ofis, which sets it from its pane too
  const t = kaynak === BY_HAND ? Math.max(await $.clock.now(), sharedSeen + 1) : 0
  sharedSeen = Math.max(sharedSeen, t)
  await writeShared($, id, { isOn: clean.isOn, at: clean.at ?? AT_DEFAULT, t })
}

// a change made from piksel-ofis's pane: taken over, then saved as this band's own
let sharedSeen = 0
let beatAt = 0
async function syncShared($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  // says this band is here: piksel-ofis then leaves running auto compact to it
  const id = autoChat ?? (await chatId($))
  // only while it is armed: asking, or stuck with no compaction that would start, it leaves the chat to
  // piksel-ofis. Stuck after a compaction that left the context past the % still beats: a second one would repeat it
  const held = await read($, hold)
  if (now - beatAt >= 5_000 && !held.waits && !(held.stuck && held.failed)) {
    beatAt = now
    // (per chat: another chat's band running says nothing of this one)
    await beat($, 'kota-bandi', now, id)
  }
  const shared = await readShared($, id)
  if (!shared || shared.t <= sharedSeen) return
  sharedSeen = shared.t
  const nextAt = clampAt(shared.at)
  const auto = await read($, autoCompact)
  if (auto.isOn === shared.isOn && auto.at === nextAt) return
  await update($, autoCompact, () => ({ isOn: shared.isOn, at: nextAt }))
  // a newer shared record is a press in piksel-ofis's pane: set by hand
  autoSource = BY_HAND
  await keepSet($, `autoCompact:${id}`, { isOn: shared.isOn, at: nextAt, kaynak: BY_HAND })
  if (shared.isOn) await askIfPast($, nextAt, false)
  else await update($, autoAsk, () => null)
}

// Auto compact is set per chat: a new chat opens with it on at the default %; a chat
// reopened, or the app restarted, gets back its own (the shared file first, which
// piksel-ofis writes too); after /clear the chat goes on under a new id, unannounced,
// and keeps what the old one had.
let autoChat: string | undefined
// when the session will not say its id: one of this process's own, never one shared by every chat
let ownId: string | undefined
async function chatId($: EngineInterface): Promise<string> {
  try {
    return await $.session.id()
  } catch {
    ownId ??= `sohbet-${Math.random().toString(36).slice(2, 10)}`
    return ownId
  }
}
// who set this chat's setting: what a /clear carries over to the next id
let autoSource: Source = BY_DEFAULT
// the one pass raising old defaults (esik.ts), started by the first load of this module
let defaultsRaised: Promise<number> | undefined
async function loadAuto($: EngineInterface): Promise<void> {
  const id = await chatId($)
  if (id === autoChat) return
  // before any chat's setting is read: what was kept may move to the new default
  defaultsRaised ??= raiseDefaults($).catch(() => 0)
  await defaultsRaised
  if (id === autoChat) return
  const previous = autoChat
  const wasSource = autoSource
  const was = await read($, autoCompact)
  autoChat = id
  clientName = undefined
  const shared = await readShared($, id)
  const saved = storedOf(await keepGet($, `autoCompact:${id}`))
  // a /clear in this process: the new id has nothing yet, so the old chat's setting goes on
  const isCarried = previous !== undefined && !saved && !(shared && shared.t > 0)
  const isShared = !!shared && (shared.t > 0 || !saved)
  const next: AutoCompact =
    isShared
      ? { isOn: shared!.isOn, at: clampAt(shared!.at) }
      : saved
        ? { isOn: saved.isOn, at: clampAt(saved.at) }
        : isCarried
          ? { isOn: was.isOn, at: clampAt(was.at) }
          : { isOn: true, at: AT_DEFAULT }
  // who set it, read as the pass in esik.ts reads it: a store record from before `kaynak`
  // was a press, and a shared `t` 0 is a default only at a default %
  autoSource = isShared
    ? sharedSource(shared!)
    : saved
      ? storedSource(saved)
      : isCarried
        ? wasSource
        : BY_DEFAULT
  await update($, autoCompact, () => next)
  sharedSeen = shared?.t ?? 0
  if (isCarried) await saveAuto($, next, wasSource)
  else if (!shared) await writeShared($, id, { isOn: next.isOn, at: next.at ?? AT_DEFAULT, t: 0 })
  // the same chat after a reload keeps its ask and what holds it back
  if ((await read($, hold)).chat === id) return
  await update($, hold, () => ({ chat: id, waits: false, stuck: false }))
  await update($, autoAsk, () => null)
}

// Serialize interactive mutations so rapid clicks never race or drop steps
let autoQueue: Promise<void> = Promise.resolve()
function enqueueAuto(fn: () => Promise<void>): Promise<void> {
  autoQueue = autoQueue.then(fn, fn)
  return autoQueue
}

function stepAt($: EngineInterface, by: number): Promise<void> {
  return enqueueAuto(async () => {
    const was = clampAt((await read($, autoCompact)).at)
    const at = Math.min(AT_MAX, Math.max(AT_MIN, Math.round((was + by) / AT_STEP) * AT_STEP))
    if (at !== was) await setThreshold($, at)
  })
}

// a new threshold: armed when the context is below it, else the band asks, in its
// own buttons (never the chat's question dialog, which runs through the chat)
async function setThreshold($: EngineInterface, at: number): Promise<void> {
  await saveAuto($, { isOn: true, at })
  // stepping with −/+ updates the visible % immediately: no toast spam unless already past it
  await askIfPast($, at, false)
}

// the switch, from the state at the press (never a closure of an older draw's)
function toggleAuto($: EngineInterface): Promise<void> {
  return enqueueAuto(async () => {
    const auto = await read($, autoCompact)
    const flipped = { isOn: !auto.isOn, at: clampAt(auto.at) }
    await saveAuto($, flipped)
    if (flipped.isOn) await askIfPast($, flipped.at, true)
    else await update($, autoAsk, () => null)
  })
}

// turning it on, or a new %, while the context is already past it: ask first
async function askIfPast($: EngineInterface, at: number | null, notifyWhenArmed = false): Promise<void> {
  const cur = Number.isFinite(lastPercent) ? Math.round(lastPercent) : 0
  // where the engine compacts first, there is nothing to ask
  const isPast = at !== null && Number.isFinite(at) && cur >= at && !isEngineFirst(at)
  await setHold($, { waits: isPast, stuck: false })
  await update($, autoAsk, () => (isPast ? { at: at!, percent: cur } : null))
  if (!isPast && notifyWhenArmed && at !== null && Number.isFinite(at) && !isEngineFirst(at)) {
    $.ui.toast(stringsOf(activeLang).autoArmedToast(at))
  }
}

type AskChoice = 'now' | 'next'

async function answerAsk($: EngineInterface, choice: AskChoice): Promise<void> {
  await update($, autoAsk, () => null)
  // 'next': goes on waiting until a compaction is seen (the reply total goes blank)
  if (choice === 'now') {
    await setHold($, { waits: false })
    autoCompactNow($)
  }
}

// The band's mode (detayli, kisa, serit) is one setting for every chat, kept with
// the time it was set. Each chat looks every 1.5 s and takes a setting only when it is
// newer than any it has seen or made: a press is never undone by an older (or failed)
// read, which is what reopened the band by itself when the store could not be written.
type ViewRecord = View & { t: number }
const VIEW_EVERY_MS = 1_500
let viewSeen = 0
let isViewMigrated = false
let viewQueue: Promise<void> = Promise.resolve()

function parseStoredMode(raw: unknown): Mode | undefined {
  if (raw === 'detayli' || raw === 'kisa' || raw === 'serit') return raw
  // legacy v0.5 'gizli' migrates seamlessly to the new single-line 'serit' strip
  if (raw === 'gizli') return 'serit'
  return undefined
}

function viewRecordOf(v: unknown): ViewRecord | undefined {
  const r = v as { mode?: unknown; last?: unknown; t?: unknown } | undefined
  if (!r || typeof r !== 'object' || Array.isArray(r) || typeof r.t !== 'number' || !Number.isFinite(r.t)) return undefined
  const mode = parseStoredMode(r.mode)
  if (!mode) return undefined
  return { mode, last: r.last === 'kisa' ? 'kisa' : 'detayli', t: r.t }
}

async function syncView($: EngineInterface): Promise<void> {
  let record = viewRecordOf(await keepGet($, 'view'))
  if (!record && !isViewMigrated) {
    // 0.3's ▼: the band was collapsed for every chat
    isViewMigrated = true
    if ((await keepGet($, 'collapsed')) === true) {
      record = { mode: 'kisa', last: 'kisa', t: 1 }
      await keepSet($, 'view', record)
    }
  }
  if (record && record.t > viewSeen) {
    viewSeen = record.t
    const cur = await read($, view)
    if (cur.mode !== record.mode || cur.last !== record.last) {
      await update($, view, () => ({ mode: record!.mode, last: record!.last }))
    }
  }
  await syncLang($)
}

function setMode($: EngineInterface, mode: Mode): Promise<void> {
  viewQueue = viewQueue.then(async () => {
    const was = await read($, view)
    const last: 'detayli' | 'kisa' = mode === 'serit' ? (was.last === 'kisa' ? 'kisa' : 'detayli') : mode
    const t = Math.max(await $.clock.now(), viewSeen + 1)
    // seen first: a look already under way finds it older and leaves it
    viewSeen = t
    await update($, view, () => ({ mode, last }))
    await keepSet($, 'view', { mode, last, t })
  })
  return viewQueue
}

// The original usage-quota mod beside this one draws a second band and runs its own
// auto compact (unaware of the shared file) and plan questions. Looked for once a
// minute: on in the settings, or (off there, but still loaded in a chat opened before)
// its store written in the last 10 minutes. Only read: the band never turns it off itself.
const ORIGINAL_EVERY_MS = 60_000
const ORIGINAL_LIVE_MS = 10 * 60_000
const ORIGINAL_ID = 'usage-quota@claude-code-usage-quota-mod'
async function checkOriginal($: EngineInterface): Promise<void> {
  let next: Original = { state: 'none', id: '' }
  let id = ''
  try {
    const raw = (await $.settings.read({ key: 'enabledPlugins' })) as Record<string, unknown> | undefined
    // the key's value; a whole settings object holds it under its name
    const plugins = raw && typeof raw === 'object' && raw.enabledPlugins && typeof raw.enabledPlugins === 'object' ? raw.enabledPlugins : raw
    if (plugins && typeof plugins === 'object') {
      for (const [key, value] of Object.entries(plugins as Record<string, unknown>)) {
        if (!/^usage-quota@/.test(key)) continue
        id = key
        if (value === true) next = { state: 'enabled', id: key }
      }
    }
  } catch {
    // no settings to read: the store's file says enough
  }
  if (next.state === 'none') {
    try {
      const config = await configDir($)
      const now = await $.clock.now()
      if (config) {
        const files = await $.fs.list(`${config}/plugins/store`)
        const store = files.find(f => f.kind === 'file' && f.name.startsWith('usage-quota_') && now - f.mtimeMs < ORIGINAL_LIVE_MS)
        if (store) next = { state: 'live', id: id || ORIGINAL_ID }
      }
    } catch {
      // nothing to list
    }
  }
  const was = await read($, original)
  if (was.state !== next.state || was.id !== next.id) await update($, original, () => next)
}

function originalLine(o: Original, lang: Lang): string | undefined {
  if (o.state === 'none') return undefined
  const id = o.id || ORIGINAL_ID
  const t = stringsOf(lang)
  return o.state === 'enabled' ? t.originalEnabled(id) : t.originalLive(id)
}

// Cetvel on a timer of its own, never in the band's 3s tick: a slow service never holds the band
const CETVEL_EVERY_MS = 5_000
// a chat's first ask: 1 s after it opens, plus up to 2 s more at random
const OPEN_ASK_MIN_MS = 1_000
const OPEN_ASK_SPREAD_MS = 2_000
let othersJson = 'null'
async function cetvelTick($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  await cetvelLook($, now)
  await syncOthers($, now)
}
async function syncOthers($: EngineInterface, now: number): Promise<void> {
  const next = cetvelView(now)
  const json = JSON.stringify(next)
  if (json === othersJson) return
  othersJson = json
  await update($, others, () => next)
}

let isRefreshing = false
let refreshSince = 0
// each run has a number: a run taken for lost (see WORK_STUCK_MS) that comes back late
// finds a newer one running and leaves the flag alone
let refreshRun = 0
// an ask that arrived while a 3s tick was running: done right after it, not dropped
let pendingAsk: Ask = 'no'
let lastSnapshot = ''
let hadError = false

// 'now' outranks 'open' outranks 'due' outranks none
const askRank: Record<Ask, number> = { no: 0, due: 1, open: 2, now: 3 }

async function refresh($: EngineInterface, ask: Ask = 'no'): Promise<void> {
  const started = await $.clock.now()
  // a look is a beat of the loop: its timers are alive
  loopBeatAt = started
  if (isRefreshing) {
    if (started - refreshSince < WORK_STUCK_MS) {
      if (askRank[ask] > askRank[pendingAsk]) pendingAsk = ask
      return
    }
    $.ui.log('kota-bandi: bir okuma yanıt vermedi, yeniden başlatılıyor', { to: 'debug' })
  }
  isRefreshing = true
  refreshSince = started
  const run = ++refreshRun
  try {
    await loadAuto($)
    await syncShared($)
    const now = started
    // no timer per look (every 3 s): a read that never answers is left behind by the watchdog above
    const usage = await $.session.usage({ breakdown: 'summary' })
    const { context } = usage
    const winSize = typeof context.window === 'number' && Number.isFinite(context.window) && context.window > 0 ? context.window : 0
    const ctxTokens = typeof context.tokens === 'number' && Number.isFinite(context.tokens) ? Math.max(0, context.tokens) : undefined
    const breakdown = context.breakdown
    const all = (breakdown?.categories ?? []).filter(c => c.kind !== 'deferred' && typeof c.tokens === 'number' && Number.isFinite(c.tokens) && c.tokens > 0)
    const rough = sumGroups(all)
    if (ctxTokens === undefined) {
      // no reply since the chat opened or was compacted: get the exact count once
      if (noReplySince === undefined) {
        noReplySince = now
        $.clock.after(0, () => void calibrate($, true))
      }
    } else noReplySince = undefined
    // what the chat opened with, before its first turn here (a reopened chat may
    // already carry its last reply's total, so not only while that is blank)
    if (await isOpeningNow($)) openMessages = Math.max(rough.Messages, ctxTokens ?? 0)
    // the reply total going blank after a reply: the chat was compacted (or cleared)
    if (ctxTokens !== undefined) {
      hadReply = true
      awaitsReply = false
    } else if (hadReply) {
      hadReply = false
      // by whoever (the band, the engine, a person): no auto compact before the next reply's %
      awaitsReply = true
      await markCompacted($)
      // an ask left unanswered meant "after my next compact": done with now
      if ((await read($, hold)).waits) {
        await update($, autoAsk, () => null)
        await setHold($, { waits: false })
      }
    }
    const useExact = ctxTokens === undefined && exactCount !== undefined && noReplySince !== undefined && exactCount.at >= noReplySince
    let tools = Math.round(rough.Tools * (calib.Tools ?? 1))
    let other = Math.round(rough.Other * (calib.Other ?? 1))
    let messages: number
    if (useExact) {
      ;({ Messages: messages, Tools: tools, Other: other } = exactCount!.sums)
    } else if (ctxTokens !== undefined) {
      // keep groups consistent with the real API input total (200k vs 1M windows alike):
      // if scaled tools+other exceed ctxTokens, scale them proportionally so used sums cleanly
      if (tools + other > ctxTokens) {
        const ratio = ctxTokens / Math.max(1, tools + other)
        tools = Math.round(tools * ratio)
        other = Math.max(0, ctxTokens - tools)
        messages = 0
      } else {
        messages = ctxTokens - tools - other
      }
    } else {
      messages = rough.Messages
    }
    const rawTotal = typeof breakdown?.totalTokens === 'number' && Number.isFinite(breakdown.totalTokens) ? Math.max(0, breakdown.totalTokens) : 0
    const used = ctxTokens ?? (useExact ? messages + tools + other : rawTotal)
    const bufferTokens = all.filter(c => c.kind === 'buffer').reduce((s, c) => s + Math.max(0, c.tokens), 0)
    // Derive free space against the real model window (200k / 1M / etc.) so the bar
    // always matches the displayed fill %, even if breakdown used a different window or was absent
    const usedSum = Math.max(0, messages) + Math.max(0, tools) + Math.max(0, other)
    const freeTokens =
      winSize > 0
        ? Math.max(0, winSize - Math.max(used, usedSum) - bufferTokens)
        : all.filter(c => c.kind === 'free').reduce((s, c) => s + Math.max(0, c.tokens), 0)
    const categories: Category[] = [
      { name: 'Messages', tokens: Math.max(0, messages || (usedSum === 0 ? used : 0)), kind: 'used' as const },
      { name: 'Tools', tokens: Math.max(0, tools), kind: 'used' as const },
      { name: 'Other', tokens: Math.max(0, other), kind: 'used' as const },
      ...(bufferTokens > 0 ? [{ name: 'Autocompact buffer', tokens: bufferTokens, kind: 'buffer' as const }] : []),
      ...(freeTokens > 0 ? [{ name: 'Free space', tokens: freeTokens, kind: 'free' as const }] : []),
    ].filter(c => c.tokens > 0)
    const { limits, at: limitsAt, error: limitsError, absent, hasPlan, isAgeUnknown } = await limitsOf($, usage.rateLimits, now, ask)
    const pace = await trackPace($, limits, now)
    // Cetvel's EWMA pace, for the windows it has one for (forecast() checks the reset matches)
    const ewma = Object.fromEntries(Object.entries(cetvelEwma(now) ?? {}).filter(([kind]) => limits.some(l => l.kind === kind)))
    await warnEarly($, limits, pace, ewma, now)
    await shareForecast($, limits, pace, ewma, now)
    const computedPct = winSize > 0 ? Math.round((used / winSize) * 100) : 0
    const rawCtxPct = typeof context.percent === 'number' && Number.isFinite(context.percent) ? context.percent : undefined
    const rawBrkPct = typeof breakdown?.percentage === 'number' && Number.isFinite(breakdown.percentage) ? breakdown.percentage : undefined
    // the breakdown's own % is over the compaction window (smaller than the model's when a smaller one is set):
    // only with no window to divide by. Else its total over the model's window, as context.percent is
    const percent = Math.min(100, Math.max(0, useExact ? computedPct : rawCtxPct ?? (winSize > 0 ? computedPct : rawBrkPct ?? 0)))
    // the engine compacts at its own threshold, mid-turn too: in % of the same window
    // Claude's own context bar reads against its compaction window (597k under 'auto', 400k if set so),
    // not the model's: where the two differ, the band says what Claude's bar says too
    const claudeWin = typeof breakdown?.rawMaxTokens === 'number' && Number.isFinite(breakdown.rawMaxTokens) ? breakdown.rawMaxTokens : 0
    const claudeSame = claudeWin <= 0 || winSize <= 0 || claudeWin >= winSize * 0.95
    const claudePercent = claudeSame ? undefined : Math.min(999, Math.max(0, Math.round((used / claudeWin) * 100)))
    const engineTokens =
      breakdown?.isAutoCompactEnabled === false ? undefined : engineThreshold(breakdown?.autoCompactThreshold, await $.env.get('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE'))
    engineAt = engineTokens !== undefined && winSize > 0 ? (engineTokens / winSize) * 100 : undefined
    const next: Snapshot = {
      window: winSize,
      tokens: used,
      percent,
      total: categories.reduce((sum, c) => sum + c.tokens, 0) || winSize,
      categories,
      limits,
      ...(limitsAt !== undefined ? { limitsAt } : {}),
      ...(limitsError ? { limitsError } : {}),
      ...(Object.keys(pace).length > 0 ? { pace } : {}),
      ...(Object.keys(ewma).length > 0 ? { ewma } : {}),
      ...(absent.length > 0 ? { absent } : {}),
      ...(hasPlan ? { hasPlan: true as const } : {}),
      ...(isAgeUnknown ? { isAgeUnknown: true as const } : {}),
      ...(engineAt !== undefined ? { engineAt } : {}),
      ...(claudePercent !== undefined ? { claudeWindow: claudeWin, claudePercent } : {}),
      // the minute, so countdowns and ages redraw even when nothing else moves
      minute: Math.floor(now / 60_000),
    }
    await watchAuto($, next.percent)
    // redraw only when something moved, not on every tick
    const json = JSON.stringify(next)
    if (json !== lastSnapshot) {
      lastSnapshot = json
      await update($, snapshot, () => next)
    }
    await syncOthers($, now)
    if (hadError) $.ui.status(undefined)
    hadError = false
  } catch (error) {
    $.ui.log(`kota-bandi: yenileme: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    $.ui.status(stringsOf(activeLang).statusReadError)
    hadError = true
  } finally {
    if (run === refreshRun) isRefreshing = false
  }
  if (run !== refreshRun) return
  if (pendingAsk !== 'no') {
    const queued = pendingAsk
    pendingAsk = 'no'
    await refresh($, queued)
  }
}

// What the band forecast, for piksel-ofis (shared.ts FORECAST_FILE): the office takes this pace, so the two never
// disagree on one window. Every window the plan reports, shown or not; at most every 30 s, and on a change.
let sharedAt = 0
let sharedKey = ''
async function shareForecast($: EngineInterface, limits: Limit[], pace: Record<string, PaceOf>, ewma: Record<string, Ewma>, now: number): Promise<void> {
  const list = limits
    .map(l => forecast(l, now, pace[l.kind], ewma[l.kind]))
    .filter((f): f is Forecast => f !== null && (f.status === 'ok' || f.status === 'out'))
    .map(f => ({ kind: f.kind, percent: f.percent, resetsAt: f.resetsAt, status: f.status, projected: f.projected, runOutAt: Number.isFinite(f.runOutAt) ? f.runOutAt : 0 }))
  const key = JSON.stringify(list.map(f => [f.kind, f.status, Math.round(f.projected), Math.round(f.runOutAt / 60_000)]))
  if (key === sharedKey && now - sharedAt < 30_000) return
  sharedKey = key
  sharedAt = now
  await writeSharedFile($, FORECAST_FILE, JSON.stringify({ at: now, list }))
}

// The forecasts a draw shows, worked out once a minute for a reading, not on every draw
let memo: { key: string; list: Forecast[] } | undefined
function forecastsOf(snap: Snapshot, now: number): Forecast[] {
  const rawLimits = Array.isArray(snap.limits) ? snap.limits : []
  const absent = new Set(Array.isArray(snap.absent) ? snap.absent : [])
  const key = `${configView}|${Math.floor(now / 60_000)}|${JSON.stringify(rawLimits)}|${JSON.stringify(snap.pace ?? {})}|${JSON.stringify(snap.ewma ?? {})}|${[...absent].join(',')}`
  if (memo?.key === key) return memo.list
  // only synthesize the Claude windows when at least one known Claude window is present
  // (a gateway with only `spend_limit` will not fabricate fake idle 5h/7d windows), and
  // never one the plan does not have (Ultra: no 5 hour window)
  const hasKnown = rawLimits.some(l => Object.prototype.hasOwnProperty.call(WINDOWS, l.kind))
  const known = !hasKnown
    ? []
    : [
        ...Object.keys(WINDOWS)
          .filter(kind => !absent.has(kind))
          .map(kind => rawLimits.find(l => l.kind === kind) ?? { kind, percentUsed: 0 }),
        // a model's own weekly counter: drawn only when the plan reports it, never made up
        ...rawLimits.filter(l => isScoped(l.kind)),
      ]
  const list = known
    .filter(l => isShown(l.kind, configView))
    .map(l => forecast(l, now, snap.pace?.[l.kind], snap.ewma?.[l.kind]))
    .filter((f): f is Forecast => f !== null)
  memo = { key, list }
  return list
}

const MODE_WORDS: Record<string, Mode> = {
  ayrintili: 'detayli',
  'ayrıntılı': 'detayli',
  detayli: 'detayli',
  'detaylı': 'detayli',
  detailed: 'detayli',
  full: 'detayli',
  kisa: 'kisa',
  'kısa': 'kisa',
  compact: 'kisa',
  short: 'kisa',
  serit: 'serit',
  'şerit': 'serit',
  strip: 'serit',
  mini: 'serit',
  gizli: 'serit',
  gizle: 'serit',
  hide: 'serit',
  hidden: 'serit',
}
const ON_WORDS = new Set(['ac', 'aç', 'on', 'show'])
const OFF_WORDS = new Set(['kapat', 'kapali', 'kapalı', 'off'])

// ---- the loop: what keeps the band current -------------------------------------------
//
// Everything that runs on its own hangs on timers made in `session.start` (work a hook
// starts and leaves running ends with its dispatch, so the timers are the only way). The
// timers are made FIRST, before any set-up that could fail or wait, and each tick is
// wrapped so one failure never stops the next. A beat says when the loop last ticked; every
// hook that does run (a reply, a measure, a draw) looks at it and starts the loop again
// when it has stopped (a start that failed half way, a reload that missed its start).
const BEAT_STALE_MS = 20_000
let loopTimers: { cancel: () => void }[] = []
let loopBeatAt = 0
let isLoopOn = false
// the copy that owns the band (see sahip.ts); a second copy of the mod does nothing
let isOwner = true
let isBooted = false

const guard = (name: string, $: EngineInterface, fn: () => Promise<unknown>) => () => {
  void (async () => {
    try {
      await fn()
    } catch (error) {
      try {
        $.ui.log(`kota-bandi: ${name}: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
      } catch {
        // nothing to log to
      }
    }
  })()
}

function stopLoop(): void {
  for (const t of loopTimers) {
    try {
      t.cancel()
    } catch {
      // already stopped
    }
  }
  loopTimers = []
  isLoopOn = false
}

// Background work stretches when nobody does anything: the timers tick at their own pace (the beat below says the
// loop is alive), but the work of each runs at most every period x 1, 2, 4, 8 as the chat stays idle (kaynak.ts).
// Anything that happens (a reply, a measure, a press) is activity and puts every period back at once.
let lastActiveAt = 0
const gate = makeGate({
  okuma: LOCAL_EVERY_MS,
  'kota sorusu': PLAN_CHECK_MS,
  'kesin sayım': CALIBRATE_EVERY_MS,
  'görünüm': VIEW_EVERY_MS,
  'özgün mod': ORIGINAL_EVERY_MS,
  Kadran: CETVEL_EVERY_MS,
})

/** Says something happened in this chat: the background goes back to its own pace. */
function touch(now: number): void {
  lastActiveAt = now
}

// Housekeeping: the daily rotation of what this mod keeps on disk and in the store (kaynak.ts, shared.ts, esik.ts).
// A chat's own setting file is never swept; each folder has its mark, so any number of chats sweep once a day.
const DEPO_RULES: readonly SweepRule[] = [{ match: /^autoCompact%3A.+\.json$/, maxAgeMs: 90 * DAY, keep: 100 }]
async function housekeeping($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  const chat = autoChat ?? (await chatId($))
  await sweepShared($, now, chat)
  const dir = await dataDir($)
  if (dir) await sweepIfDue($, `${dir}/depo`, DEPO_RULES, now)
  await pruneStore($, chat)
}

function startLoop($: EngineInterface): void {
  stopLoop()
  isLoopOn = true
  const every = (ms: number, name: string, fn: () => Promise<unknown>) => {
    try {
      loopTimers.push(
        $.clock.every(
          ms,
          guard(name, $, async () => {
            const at = await $.clock.now()
            // the tick itself is the beat, whether or not this period's work is due
            loopBeatAt = at
            if (!gate.due(name, at, at - lastActiveAt)) return
            await fn()
          }),
        ),
      )
    } catch {
      // a timer the engine refused: the others, and the hooks' own look, go on
    }
  }
  // keep it live, mid-turn included: what Claude Code already holds (the context and
  // the limits each reply carries), every 3s
  every(LOCAL_EVERY_MS, 'okuma', () => refresh($))
  // the usage service on a timer of its own (the exact count below may hang; this must not)
  every(PLAN_CHECK_MS, 'kota sorusu', () => refresh($, 'due'))
  every(CALIBRATE_EVERY_MS, 'kesin sayım', () => calibrate($))
  every(VIEW_EVERY_MS, 'görünüm', () => syncView($))
  every(ORIGINAL_EVERY_MS, 'özgün mod', async () => {
    await checkOriginal($)
    await checkOwner($)
  })
  every(CETVEL_EVERY_MS, 'Kadran', () => cetvelTick($))
  // a broken store is tried again every 5 minutes: repaired, the band goes back to it
  every(5 * 60_000, 'depo', async () => {
    if (storeHealth() === 'broken') await probeStore($, await $.clock.now())
  })
  // the daily rotation: the mark in each folder keeps it to one sweep a day, whoever looks first
  every(60 * 60_000, 'temizlik', () => housekeeping($))
}

/**
 * Called by every hook that runs: starts the loop again when its beat has stopped, or sets
 * the whole thing up when no start ever reached this copy (a reload that missed it).
 */
let isBootQueued = false
async function heal($: EngineInterface): Promise<void> {
  if (!isOwner) return
  if (!isBooted) {
    if (isBootQueued) return
    isBootQueued = true
    try {
      $.clock.after(0, guard('açılış', $, () => boot($)))
    } catch {
      isBootQueued = false
    }
    return
  }
  const now = await $.clock.now()
  if (!isLoopOn || now - loopBeatAt > BEAT_STALE_MS) {
    // a timer that stopped ticking is stopped for good: a new set
    startLoop($)
    loopBeatAt = now
    $.ui.log('kota-bandi: yenileme döngüsü yeniden başlatıldı', { to: 'debug' })
  }
}

// How often the owner checks it still is, and a second copy checks whether it may take over
const OWNER_EVERY_MS = 10_000
let ownerTimer: { cancel: () => void } | undefined
async function checkOwner($: EngineInterface): Promise<void> {
  const verdict = await decideOwner($, await $.clock.now())
  if (verdict.isOwner === isOwner) return
  isOwner = verdict.isOwner
  $.ui.log(`kota-bandi: ${isOwner ? 'bant bu kopyada' : 'bant başka kopyada'} (${verdict.why})`, { to: 'debug' })
  if (isOwner) await boot($)
  else {
    stopLoop()
    isBooted = false
  }
}

/** The set-up of an owner's session: every step on its own, so one failing never stops the rest. */
async function boot($: EngineInterface): Promise<void> {
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn()
    } catch (error) {
      $.ui.log(`kota-bandi: açılış (${name}): ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    }
  }
  const now = await $.clock.now()
  isBooted = true
  isBootQueued = true
  loopBeatAt = now
  touch(now)
  gate.reset()
  // the loop first: whatever below fails or waits, the band keeps being read
  startLoop($)
  viewSeen = 0
  langSeen = 0
  isViewMigrated = false
  renderWorking = false
  cetvelReset()
  othersJson = 'null'
  whenBroken(() => {
    $.ui.toast(stringsOf(activeLang).storeBrokenToast)
    $.ui.log('kota-bandi: ayar deposu okunup yazılamıyor; yedek dosyalara geçildi', { to: 'debug' })
  })
  await step('depo', () => probeStore($, now))
  await step('eski ayarlar', () => migrateStore($))
  // Resolve UI language before registering command & drawing
  await step('dil', async () => {
    const storedLang = langPrefOf(await keepGet($, 'langPref'))
    const effectiveSetting = storedLang && storedLang.base === configLangSetting ? storedLang.setting : configLangSetting
    if (storedLang && storedLang.base === configLangSetting) langSeen = storedLang.t
    await applyLang($, effectiveSetting)
  })
  // a command another copy of this mod holds is no reason to stop here
  await step('komut', async () => {
    const cmdStrings = stringsOf(activeLang)
    await $.command.register({
      name: 'kota',
      description: cmdStrings.cmdDescription,
      argumentHint: cmdStrings.cmdHint,
    })
  })
  await step('hesaplama', async () => {
    calib = ratiosOf(await keepGet($, 'calib'))
  })
  await step('açık/kapalı', async () => {
    const isShown = await keepGet($, 'bandOn')
    if (typeof isShown === 'boolean') await update($, isOn, () => isShown)
  })
  await step('otomatik sıkıştırma', () => loadAuto($))
  await step('görünüm', () => syncView($))
  await step('özgün mod', () => checkOriginal($))
  // what this chat already holds, at once
  await step('ilk okuma', () => refresh($))
  // A chat just opened (or reloaded) asks for its limits within a few seconds, unless
  // another chat asked a moment ago: after one look at Cetvel (its lease is unknown before
  // it, so every chat opening with the app would ask), and at a spread of 1-3 s, so chats
  // opening together do not all read "not asked yet" at once
  try {
    $.clock.after(OPEN_ASK_MIN_MS + Math.floor(Math.random() * OPEN_ASK_SPREAD_MS), () => {
      guard('açılış sorusu', $, async () => {
        await cetvelTick($)
        await refresh($, 'open')
      })()
    })
    // the exact count, never from the hook itself: work a hook starts and leaves running ends with its dispatch
    $.clock.after(2_000, guard('kesin sayım', $, () => calibrate($)))
    // the rotation a little later, never in the way of the opening; a mark in each folder keeps it to one a day
    $.clock.after(30_000 + Math.floor(Math.random() * 30_000), guard('temizlik', $, () => housekeeping($)))
  } catch {
    // the loop's own timers still ask
  }
}

export const register: Register = (on, options) => {
  configLangSetting = parseLangSetting(options?.dil) ?? 'tr'
  configView = parseView(options?.gorunum)
  memo = undefined

  on('session.start', async ($, e, next) => {
    // our own set-up starts before the rest of the chain is waited for: a provider beneath
    // that is slow must never hold the band back until the first message
    const work = (async () => {
      isOwner = true
      isBooted = false
      isBootQueued = false
      stopLoop()
      // which copy of the mod owns the band (the same mod from two marketplaces): the other does nothing
      try {
        isOwner = (await decideOwner($, await $.clock.now())).isOwner
      } catch {
        isOwner = true
      }
      try {
        ownerTimer?.cancel()
        ownerTimer = $.clock.every(OWNER_EVERY_MS, guard('sahip', $, () => checkOwner($)))
      } catch {
        // the next hook that runs looks again
      }
      if (isOwner) await boot($)
    })().catch(error => {
      $.ui.log(`kota-bandi: açılış: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    })
    const result = await next(e)
    // the set-up is waited for a few seconds at most
    await within($, work, 5_000).catch(() => undefined)
    return result
  })

  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    if (!isOwner) return result
    touch(await $.clock.now())
    await heal($)
    // When tests or sessions call session.measure directly without session.start, still honor configLangSetting
    if (langSeen === 0) await applyLang($, configLangSetting)
    await refresh($)
    return result
  })

  // Both hear every loop's turns, a subagent's too (`agentId`): only the main loop's
  // say whether a reply is running, start the opening, or end it
  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined || !isOwner) return next(e)
    isBusy = true
    renderWorking = true
    touch(await $.clock.now())
    if (await isOpeningNow($)) {
      const id = autoChat ?? (await chatId($))
      await update($, opening, () => ({ chat: id, done: true }))
      const snap = await read($, snapshot)
      if (snap && snap.limits.length > 0 && openMessages >= RESUME_MIN_TOKENS) {
        spikeFrom = { at: await $.clock.now(), limits: snap.limits }
      }
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined || !isOwner) return next(e)
    const result = await next(e)
    touch(await $.clock.now())
    await heal($)
    await refresh($)
    // the first reply is done: whatever it used, the jump is behind it
    spikeFrom = undefined
    // the turn is over: auto compact may fire now, never mid-reply
    isBusy = false
    renderWorking = false
    const snap = await read($, snapshot)
    if (snap) await watchAuto($, snap.percent, true)
    return result
  })

  on('command.run', { command: 'kota' }, async ($, e, next) => {
    // the other copy of this mod owns the command
    if (!isOwner) return next(e)
    touch(await $.clock.now())
    const lang = await read($, uiLang)
    const t = stringsOf(lang)
    const rawArgs = (e.args ?? '').trim()
    if (rawArgs) {
      const parts = rawArgs.split(/\s+/)
      const first = parts[0]!.toLocaleLowerCase('tr-TR')
      // `/kota dil tr|en|otomatik` or `/kota lang tr|en|auto`
      if (first === 'dil' || first === 'lang' || first === 'language') {
        const setting = parseLangSetting(parts[1])
        if (!setting) return { text: t.cmdUsage }
        const nextLang = await setLangPref($, setting)
        return { text: stringsOf(nextLang).cmdLangSet(setting, nextLang) }
      }
      if (ON_WORDS.has(first)) {
        await update($, isOn, () => true)
        await keepSet($, 'bandOn', true)
        await refresh($, 'now')
        return { text: t.cmdBandOn }
      }
      if (OFF_WORDS.has(first)) {
        await update($, isOn, () => false)
        await keepSet($, 'bandOn', false)
        return { text: t.cmdBandOff }
      }
      // own keys only: "constructor" or "toString" is no mode
      const mode = Object.prototype.hasOwnProperty.call(MODE_WORDS, first) ? MODE_WORDS[first] : undefined
      if (!mode) return { text: t.cmdUsage }
      await setMode($, mode)
      if (!(await read($, isOn))) {
        await update($, isOn, () => true)
        await keepSet($, 'bandOn', true)
      }
      return { text: t.cmdModeSet(mode) }
    }
    const nowOn = !(await read($, isOn))
    await update($, isOn, () => nowOn)
    await keepSet($, 'bandOn', nowOn)
    if (nowOn) await refresh($, 'now')
    return { text: nowOn ? t.cmdBandOn : t.cmdBandOff }
  }).catch(($, e, next) => (next.called ? next(e) : { text: 'Kota bandı bu komutu şu an yanıtlayamadı; birkaç saniye sonra yeniden dene.' }))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // the other copy of this mod owns the band: this one draws nothing
    if (!isOwner) return next(e)
    renderWorking = Boolean(e.props.isWorking)
    if (renderWorking) touch(await $.clock.now())
    if (e.props.hasSurvey || !(await read($, isOn))) return next(e)
    // a draw is a sign of life too: the loop is looked at, and set up where it never was
    await heal($)
    const snap = await read($, snapshot)
    if (!snap) {
      // nothing read yet: one muted line says so, never an absent band
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="row" alignItems="center" columnGap={1}>
          <Text color={MUTED} size="footnote" wrap="truncate-end">{stringsOf(await read($, uiLang)).loading}</Text>
        </Box>
      )
    }
    // every read first: from here on the drawing is worked out in one go
    const mode = await read($, view)
    const lang = await read($, uiLang)
    const isCompactingNow = await read($, compacting)
    const auto = await read($, autoCompact)
    const ask = await read($, autoAsk)
    const orig = await read($, original)
    const other = await read($, others)
    const now = await $.clock.now()
    const t = stringsOf(lang)

    const { Box, Text, Button } = $.ui.resolve(e)
    const resolvedSvg = e.surface !== 'terminal' ? $.ui.resolve(e).Svg : undefined
    const Svg = typeof resolvedSvg === 'function' ? resolvedSvg : undefined
    const rawCols = typeof e.props.bodyColumns === 'number' && Number.isFinite(e.props.bodyColumns) ? e.props.bodyColumns : 80
    const width = Math.max(20, Math.floor(rawCols))
    // the desktop's letters are narrower than its cells: about 0.8 of one
    const glyph = Svg ? 0.8 : 1
    // single frame: the host slot provides the outer card, border and padding
    const innerWidth = width
    // the terminal draws its own hide control ([-]) over the band's top-right corner
    const HOST_HIDE = Svg ? 0 : 4
    const list = forecastsOf(snap, now)
    const limits = [...list].sort((a, b) => order(a.kind) - order(b.kind))
    const bind = binding(list)
    const warn = originalLine(orig, lang)
    const rawPercent = typeof snap.percent === 'number' && Number.isFinite(snap.percent) ? Math.min(100, Math.max(0, snap.percent)) : 0
    const rawWindow = typeof snap.window === 'number' && Number.isFinite(snap.window) ? Math.max(0, snap.window) : 0
    const rawUsed = typeof snap.tokens === 'number' && Number.isFinite(snap.tokens) ? Math.max(0, snap.tokens) : 0
    const shownPct = Math.round(rawPercent)
    const contextLevel = fillLevel(rawPercent)
    // the model's window, and (when Claude reads its bar against a smaller one) what Claude's bar says
    const claudeTag = typeof snap.claudePercent === 'number' && Number.isFinite(snap.claudePercent) ? t.claudeViewTag(snap.claudePercent) : ''
    const windowTag = [rawWindow > 0 ? tokens(rawWindow) : '', claudeTag].filter(Boolean).join(' · ')
    const gap = Svg ? 0.5 : 1
    // Claude's own threshold, shown where it comes first (at or under the band's %): that one compacts,
    // and the band backs it up ENGINE_GRACE points past it
    const engineShown =
      auto.isOn && typeof snap.engineAt === 'number' && Number.isFinite(snap.engineAt) && snap.engineAt <= clampAt(auto.at) ? Math.round(snap.engineAt) : undefined

    // say so when the figures are old or unreadable: the service refused and no reply has come since
    const age = snap.limitsAt !== undefined && Number.isFinite(snap.limitsAt) ? Math.max(0, now - snap.limitsAt) : 0
    const errText = snap.limitsError ? formatLimitError(snap.limitsError, lang) : undefined
    // old with no error to name (the asks stopped, a loop that died): still said, once a
    // reading is long past what the 2-minute asks leave. Not said of a plan that is never asked
    const isOld = !errText && snap.hasPlan === true && snap.limitsAt !== undefined && age >= STALE_AFTER_MS && limits.length > 0
    const stale =
      errText && age >= 2 * 60_000 && limits.length > 0
        ? t.staleWithAge(errText, duration(age, lang))
        : errText && limits.length === 0
          ? t.staleNoData(errText)
          : isOld
            ? t.staleOld(duration(age, lang))
            : undefined

    const pctText = (text: string, level: Level, textSize: 'body' | 'footnote' = 'footnote', boxWidth?: number) => (
      <Box
        {...(boxWidth !== undefined ? { width: boxWidth } : {})}
        flexDirection="row"
        flexShrink={0}
        justifyContent="flex-end"
        alignItems="center"
      >
        <Text weight="semibold" size={textSize} tabular color={TEXT_STATUS[level]}>
          {text}
        </Text>
      </Box>
    )

    const askPromptText = ask ? t.askLine(ask.at, ask.percent) : ''
    const askText = ask ? (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
        <Text color={TEXT_STATUS[1]}>●</Text>
        <Box flexShrink={1} minWidth={0}>
          <Text weight="medium" size="footnote" wrap="wrap">{askPromptText}</Text>
        </Box>
      </Box>
    ) : null
    const askButtons = (
      <Box flexDirection="row" columnGap={1} flexWrap="wrap" flexShrink={1} minWidth={0}>
        <Button key="askNow" label={t.askNow} onPress={() => void answerAsk($, 'now')} />
        <Button key="askNext" label={t.askNext} onPress={() => void answerAsk($, 'next')} />
      </Box>
    )
    // the question and its two answers on one line when they fit, else the answers beneath
    const askWords = askPromptText.length + t.askNow.length + t.askNext.length
    const isAskLine = innerWidth >= askWords * glyph + 2 * (Svg ? 3 : 4) + 5
    const askRow = ask ? (
      isAskLine ? (
        <Box flexDirection="row" alignItems="center" columnGap={1} marginBottom={gap}>
          {askText}
          {askButtons}
        </Box>
      ) : (
        <Box flexDirection="column" marginBottom={gap}>
          {askText}
          <Box marginTop={gap}>{askButtons}</Box>
        </Box>
      )
    ) : null

    // --- STRIP MODE (`serit`): ultra-slim single row freeing the space above the prompt ---
    // Displays the most critical metric(s) with explicit remaining/used semantics inside a
    // clean, native focusable/clickable chip. One click (or Enter) restores the last open mode.
    if (mode.mode === 'serit') {
      const level = Math.max(bind?.level ?? 0, contextLevel, warn ? 1 : 0, stale ? 1 : 0) as Level
      const dot = bind && (bind.status === 'hit' || bind.status === 'out') ? '▲' : '●'
      const show = () => void setMode($, mode.last)
      const avail = Math.max(16, innerWidth - HOST_HIDE)
      const btnPad = Svg ? 4 : 2

      const otherLim = bind ? limits.find(x => x.kind !== bind.kind && x.status !== 'idle' && !isScoped(x.kind)) : undefined
      const bindTiny = bind ? t.windowTinyLabel(bind.kind) : ''
      const bindValFull = bind ? fmtUsed(usedOf(bind), lang) : ''
      const bindValShort = bind ? fmtPct(usedOf(bind), lang) : ''
      const bindResetDur = bind && bind.status !== 'idle' && Number.isFinite(bind.resetsAt) ? ` (${duration(bind.resetsAt - now, lang)})` : ''
      const otherTiny = otherLim ? t.windowTinyLabel(otherLim.kind) : ''
      const otherValFull = otherLim ? fmtUsed(usedOf(otherLim), lang) : ''
      const otherValShort = otherLim ? fmtPct(usedOf(otherLim), lang) : ''
      const ctxFull = `${t.contextTitle} ${fmtUsed(shownPct, lang)}`
      const ctxShort = `${t.contextTitle} ${fmtPct(shownPct, lang)}`

      const fullSummary = [
        bind ? `${t.windowLabel(bind.kind)} ${bindValFull}` : stale ? t.quotaUnavailable : undefined,
        otherLim ? `${t.windowLabel(otherLim.kind)} ${otherValFull}` : undefined,
        ctxFull,
        warn ? t.twoBandsShort : undefined,
      ]
        .filter(Boolean)
        .join(' · ')

      const fits = (chars: number) => Math.ceil(chars * glyph) + btnPad <= avail

      // Build progressive tiers from richest to tiniest so the strip NEVER wraps onto row 2
      type StripParts = {
        primary: string
        primaryLevel: Level
        otherSeg?: { label: string; value: string; level: Level }
        ctxSeg?: { text: string; level: Level }
        cue: string
        plainChars: number
      }

      const candidates: StripParts[] = []
      if (bind) {
        if (otherLim) {
          const p4 = `${bindTiny} ${bindValFull}${bindResetDur}`
          const o4 = `${otherTiny} ${otherValFull}`
          candidates.push({
            primary: p4,
            primaryLevel: bind.level,
            otherSeg: { label: otherTiny, value: otherValFull, level: otherLim.level },
            ctxSeg: { text: ctxFull, level: contextLevel },
            cue: t.btnStripOpen,
            plainChars: 2 + p4.length + 3 + o4.length + 3 + ctxFull.length + 2 + t.btnStripOpen.length,
          })
          const p3 = `${bindTiny} ${bindValFull}`
          candidates.push({
            primary: p3,
            primaryLevel: bind.level,
            otherSeg: { label: otherTiny, value: otherValShort, level: otherLim.level },
            ctxSeg: { text: ctxFull, level: contextLevel },
            cue: t.btnStripOpen,
            plainChars: 2 + p3.length + 3 + `${otherTiny} ${otherValShort}`.length + 3 + ctxFull.length + 2 + t.btnStripOpen.length,
          })
        }
        const p2 = `${bindTiny} ${bindValFull}`
        candidates.push({
          primary: p2,
          primaryLevel: bind.level,
          ctxSeg: { text: ctxFull, level: contextLevel },
          cue: t.btnStripOpen,
          plainChars: 2 + p2.length + 3 + ctxFull.length + 2 + t.btnStripOpen.length,
        })
        candidates.push({
          primary: p2,
          primaryLevel: bind.level,
          ctxSeg: { text: ctxShort, level: contextLevel },
          cue: t.btnStripOpenShort,
          plainChars: 2 + p2.length + 3 + ctxShort.length + 2 + t.btnStripOpenShort.length,
        })
        candidates.push({
          primary: p2,
          primaryLevel: bind.level,
          cue: t.btnStripOpenShort,
          plainChars: 2 + p2.length + 2 + t.btnStripOpenShort.length,
        })
        const p0 = `${bindTiny} ${bindValShort}`
        candidates.push({
          primary: p0,
          primaryLevel: bind.level,
          cue: t.btnStripOpenShort,
          plainChars: 2 + p0.length + 2 + t.btnStripOpenShort.length,
        })
      } else {
        if (stale) {
          candidates.push({
            primary: t.quotaUnavailable,
            primaryLevel: 1,
            ctxSeg: { text: ctxFull, level: contextLevel },
            cue: t.btnStripOpen,
            plainChars: 2 + t.quotaUnavailable.length + 3 + ctxFull.length + 2 + t.btnStripOpen.length,
          })
        }
        candidates.push({
          primary: ctxFull,
          primaryLevel: contextLevel,
          cue: t.btnStripOpen,
          plainChars: 2 + ctxFull.length + 2 + t.btnStripOpen.length,
        })
        candidates.push({
          primary: ctxShort,
          primaryLevel: contextLevel,
          cue: t.btnStripOpenShort,
          plainChars: 2 + ctxShort.length + 2 + t.btnStripOpenShort.length,
        })
        const p0 = fmtPct(shownPct, lang)
        candidates.push({
          primary: p0,
          primaryLevel: contextLevel,
          cue: t.btnStripOpenShort,
          plainChars: 2 + p0.length + 2 + t.btnStripOpenShort.length,
        })
      }

      const chosen = candidates.find(c => fits(c.plainChars)) ?? candidates[candidates.length - 1]!
      const usedCols = Math.ceil(chosen.plainChars * glyph) + btnPad
      const spareCols = avail - usedCols

      // Optional right-aligned passive status indicator on wide screens (never crowds narrow panels)
      const rightParts: string[] = []
      if (warn) rightParts.push(t.twoBandsShort)
      if (stale && limits.length > 0 && age >= 2 * 60_000) rightParts.push(t.staleCompact(duration(age, lang)))
      if (auto.isOn) rightParts.push(engineShown !== undefined ? t.autoEngineShort(engineShown) : t.autoCompactShort(clampAt(auto.at)))
      const rightText = rightParts.join(' · ')
      const showRight = rightText.length > 0 && spareCols >= Math.ceil(rightText.length * glyph) + 3

      return (
        <Box key="stripRoot" flexDirection="column">
          {askRow}
          <Box key="stripRow" flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={1} paddingRight={HOST_HIDE}>
            <Box key="stripChip" flexDirection="row" alignItems="center" flexShrink={1} minWidth={0} hover={{ backgroundColor: LIT }}>
              <Button key="show" plain autoFocus label={t.stripAlt(fullSummary)} hover={{ backgroundColor: LIT }} onPress={show}>
                <Text color={TEXT_STATUS[level]}>{`${dot} `}</Text>
                <Text weight="semibold" size="footnote" tabular color={TEXT_STATUS[chosen.primaryLevel]}>{chosen.primary}</Text>
                {chosen.otherSeg ? (
                  <Text size="footnote" color={MUTED}>{' · '}</Text>
                ) : null}
                {chosen.otherSeg ? (
                  <Text size="footnote" tabular color={chosen.otherSeg.level > 0 ? TEXT_STATUS[chosen.otherSeg.level] : 'text'}>
                    {`${chosen.otherSeg.label} ${chosen.otherSeg.value}`}
                  </Text>
                ) : null}
                {chosen.ctxSeg ? (
                  <Text size="footnote" color={MUTED}>{' · '}</Text>
                ) : null}
                {chosen.ctxSeg ? (
                  <Text size="footnote" tabular color={chosen.ctxSeg.level > 0 ? TEXT_STATUS[chosen.ctxSeg.level] : MUTED}>
                    {chosen.ctxSeg.text}
                  </Text>
                ) : null}
                <Text size="footnote" color={MUTED}>{`  ${chosen.cue}`}</Text>
              </Button>
            </Box>
            {showRight ? (
              <Box flexShrink={0}>
                <Text size="footnote" color={warn || stale ? TEXT_STATUS[1] : MUTED} tabular>{rightText}</Text>
              </Box>
            ) : null}
          </Box>
        </Box>
      )
    }

    // free as /context has it: the window less what is used and the autocompact buffer
    const rawCategories = Array.isArray(snap.categories) ? snap.categories : []
    const buffer = rawCategories.find(c => c.kind === 'buffer')?.tokens ?? 0
    const safeBuffer = Number.isFinite(buffer) && buffer > 0 ? buffer : 0
    const free = rawWindow > 0 ? Math.max(0, rawWindow - rawUsed - safeBuffer) : 0
    // highest first, as /context lists them: used categories, then the buffer, then free space
    const rank = (c: Category) => (c.kind === 'used' ? 0 : c.kind === 'buffer' ? 1 : 2)
    const shown = rawCategories
      .filter(c => typeof c.tokens === 'number' && Number.isFinite(c.tokens) && c.tokens > 0)
      .map(c => ({
        ...c,
        color: c.kind === 'free' ? (Svg ? TRACK_FILL_SVG : TRACK_CELL) : c.kind === 'buffer' ? (Svg ? BUFFER : BUFFER_CELL) : SWATCH[c.name] ?? BUFFER_CELL,
      }))
      .sort((a, b) => rank(a) - rank(b) || b.tokens - a.tokens)

    // the context bar in three colours: Messages, Tools, and one grey run for Other and
    // the autocompact buffer together; then free. Always in that order
    const BAR_ORDER = ['Messages', 'Tools', 'Other']
    const barRank = (c: (typeof shown)[number]) => (c.kind === 'used' ? Math.max(0, BAR_ORDER.indexOf(c.name)) : c.kind === 'buffer' ? 3 : 4)
    const contextSegments = [...shown]
      .sort((a, b) => barRank(a) - barRank(b))
      .map(c => ({ color: c.color, share: c.tokens, kind: c.kind }))
      .reduce<Segment[]>((runs, seg) => {
        const last = runs[runs.length - 1]
        if (last && last.color === seg.color && last.kind === seg.kind) last.share += seg.share
        else runs.push({ ...seg })
        return runs
      }, [])

    // Detailed layout thresholds derived from column requirements:
    // two-column requires 2 columns of >= 40 cells (to keep Bağlam % + free text on one row) + 4 gap = 84
    const SPLIT_GAP = 4
    const MIN_COL_SPLIT = 40
    const isSplit = innerWidth >= MIN_COL_SPLIT * 2 + SPLIT_GAP
    const column = isSplit ? Math.floor((innerWidth - SPLIT_GAP) / 2) : innerWidth
    const isClaudeWide = column >= 32
    const CLAUDE_PCT_W = isClaudeWide ? (lang === 'tr' ? 11 : 10) : 4
    // the label column: wide enough for the longest row label that fits within 4/10 of the
    // column (a model's "Haftalık · Fable"), and never under 8. A label too long for it is
    // that model's name alone, cut with an ellipsis only when even that is too long
    const LABEL_CAP = Math.max(8, Math.floor(column * 0.4))
    const fitLabel = (full: string, short: string): string => {
      if (full.length <= LABEL_CAP) return full
      if (short.length <= LABEL_CAP) return short
      return `${short.slice(0, Math.max(1, LABEL_CAP - 1))}…`
    }
    const rowLabelOf = (f: Forecast): string => {
      const full = t.windowRowLabel(f.kind)
      return isScoped(f.kind) ? fitLabel(full, scopeName(f.kind)) : full
    }
    const CLAUDE_LABEL_W = Math.max(8, ...limits.map(f => rowLabelOf(f).length))
    const claudeCells = Math.max(6, column - CLAUDE_LABEL_W - 1 - 1 - CLAUDE_PCT_W)
    const isContextLine = column >= 36

    // Determine whether the viewport height (`maxRows`) fits full detailed, detailed with
    // compressed 1-line other platforms, or must fall back to compact bars.
    const isUserShort = mode.mode === 'kisa'
    const rowsOf = (text: string, cols: number) => Math.max(1, Math.ceil((text.length * glyph) / Math.max(1, cols)))
    const maxRows = typeof e.props.maxRows === 'number' && Number.isFinite(e.props.maxRows) ? Math.max(1, e.props.maxRows) : 40

    const compactBtnText = isCompactingNow ? t.compactingBtn : t.compactBtn
    const collapseBtnLabel = isUserShort ? t.btnToDetailed : t.btnToCompact
    const autoAt = clampAt(auto.at)
    const autoAtText = fmtPct(autoAt, lang)

    // Compute exact dynamic width of controls so `isHeadBeside` works identically in TR and EN
    const autoGroupCols =
      (Svg ? SWITCH_CELLS : 1) +
      1 +
      Math.ceil(t.autoCompactLabel.length * glyph) +
      (auto.isOn ? 1 + 1 + 1 + 4 + 1 + 1 : 0) +
      (engineShown !== undefined ? 1 + Math.ceil(t.engineAtShort(engineShown).length * glyph) : 0)
    const actionsGroupCols =
      Math.ceil(compactBtnText.length * glyph) +
      (Svg ? 3 : 4) +
      1 +
      Math.ceil(collapseBtnLabel.length * glyph) +
      (Svg ? 2 : 0) +
      1 +
      Math.ceil(t.btnToStrip.length * glyph) +
      (Svg ? 2 : 0)
    const CONTROLS = autoGroupCols + 2 + actionsGroupCols

    // Detailed uses concise headline when it fits beside controls, full headline when stacked;
    // Short (`kisa`) ALWAYS uses the concise single-line headline so it stays truly compact.
    const conciseHead = shortHeadline(list, now, lang)
    const fullHead = headline(list, now, lang)
    const conciseHeadWidth = conciseHead ? 2 + Math.ceil(conciseHead.text.length * glyph) : 0
    const isHeadBeside = innerWidth >= conciseHeadWidth + 2 + CONTROLS + HOST_HIDE
    const head = isUserShort || isHeadBeside ? conciseHead : fullHead

    const controlsRows = isHeadBeside ? 1 : innerWidth < Math.max(autoGroupCols, actionsGroupCols) ? 3 : innerWidth < CONTROLS ? 2 : 1
    const headRows = isHeadBeside ? 1 : rowsOf(head?.text ?? ' ', Math.max(1, innerWidth - HOST_HIDE)) + controlsRows
    const askRows = ask
      ? isAskLine
        ? 1
        : rowsOf(askPromptText, Math.max(1, innerWidth - 2)) + (innerWidth < 30 ? 2 : 1)
      : 0
    const extraRows = (warn ? rowsOf(warn, innerWidth) : 0) + askRows
    const legend = (['Messages', 'Tools', 'Other'] as const)
      .map(name => shown.find(c => c.name === name && c.kind === 'used'))
      .filter((c): c is (typeof shown)[number] => c !== undefined)
    const limitRows =
      1 +
      (limits.length === 0 ? 1 : 0) +
      (stale ? rowsOf(stale, column) : 0) +
      limits.reduce((sum, f) => {
        const isAlert = f.status === 'out' || f.status === 'hit'
        return sum + 1 + rowsOf(detailNoteOf(f, now, lang), Math.max(1, column - (isAlert ? 2 : 0)))
      }, 0) +
      Math.max(0, limits.length - 1)
    const contextRows = (isContextLine ? 1 : 2) + 1 + (Svg ? 0 : 1) + legend.length

    // "Diğer platformlar" section width thresholds (innerWidth):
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
    const isOtherTable4 = innerWidth >= OTHER_NAME_W + OTHER_WIN_W * 2 + OTHER_RESET_W + OTHER_GAP * 3
    const isOtherTable3 = !isOtherTable4 && innerWidth >= OTHER_NAME_W + OTHER_WIN_W * 2 + OTHER_GAP * 2
    const isOtherTable = isOtherTable4 || isOtherTable3
    const isOtherCardBars = !isOtherTable && innerWidth >= 42

    const otherList = other && Array.isArray(other.others) ? other.others : []
    const otherRows =
      otherList.length > 0
        ? 1 + 1 + (isOtherTable ? 1 + otherList.length : otherList.length * (isOtherCardBars ? 2 : 3))
        : 0
    const coreDetailRows = headRows + 1 + extraRows + (isSplit ? Math.max(limitRows, contextRows) : limitRows + 1 + contextRows)
    const isDetailed = !isUserShort && coreDetailRows <= maxRows
    // If core detailed fits in maxRows but the full other-platform table does not, fold
    // other platforms to its 1-line summary instead of dropping the whole detailed view to short!
    const otherMode: 'full' | 'line' | 'none' =
      !isDetailed || otherList.length === 0
        ? 'none'
        : coreDetailRows + otherRows <= maxRows
          ? 'full'
          : coreDetailRows + 2 <= maxRows
            ? 'line'
            : 'none'

    // If forced into short fallback due to tiny maxRows, use concise headline cleanly
    const effectiveHead = !isDetailed ? conciseHead : head

    const controls = (
      <Box key="controlsRow" flexDirection="row" alignItems="center" columnGap={1} rowGap={0} flexShrink={isHeadBeside ? 0 : 1} flexWrap="wrap" minWidth={0}>
        <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={1} minWidth={0}>
          {/* auto compact: the switch, its name, and the % stepper */}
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
          {auto.isOn ? (
            <Box key="autoStepper" flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
              {/* where Claude's own threshold comes first the band's % is only its backup: shown faded */}
              <Button key="autoDown" label={t.stepDownLabel} plain dimColor={autoAt <= AT_MIN || engineShown !== undefined} hover={{ backgroundColor: LIT }} onPress={() => void stepAt($, -AT_STEP)} />
              <Box width={4} flexDirection="row" flexShrink={0} justifyContent="center" alignItems="center">
                <Text weight="semibold" size="footnote" tabular {...(engineShown !== undefined ? { color: MUTED } : {})}>{autoAtText}</Text>
              </Box>
              <Button key="autoUp" label={t.stepUpLabel} plain dimColor={autoAt >= AT_MAX || engineShown !== undefined} hover={{ backgroundColor: LIT }} onPress={() => void stepAt($, AT_STEP)} />
              {engineShown !== undefined ? (
                <Text key="engineAt" size="footnote" color={shownPct >= engineShown ? TEXT_STATUS[1] : MUTED} tabular>{t.engineAtShort(engineShown)}</Text>
              ) : null}
            </Box>
          ) : null}
        </Box>
        <Box key="viewActions" flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={isHeadBeside ? 0 : 1} minWidth={0}>
          <Box key="compactBox" marginLeft={isHeadBeside ? 1 : 0} flexShrink={0}>
            <Button key="compact" label={compactBtnText} dimColor={isCompactingNow} hover={{ backgroundColor: LIT }} onPress={() => compactNow($)} />
          </Box>
          {/* unified view progression: detailed <-> compact, and collapse to 1-line strip */}
          <Button key="collapse" label={collapseBtnLabel} plain dimColor hover={{ backgroundColor: LIT }} onPress={() => void setMode($, isUserShort ? 'detayli' : 'kisa')} />
          <Button key="hide" label={t.btnToStrip} plain dimColor hover={{ backgroundColor: LIT }} onPress={() => void setMode($, 'serit')} />
        </Box>
      </Box>
    )

    const headText = effectiveHead ? (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
        <Text color={TEXT_STATUS[effectiveHead.level]}>●</Text>
        <Box flexShrink={1} minWidth={0}>
          <Text weight="semibold" size={isDetailed ? 'body' : 'footnote'} wrap={isHeadBeside ? 'truncate-end' : 'wrap'}>{effectiveHead.text}</Text>
        </Box>
      </Box>
    ) : stale && !isDetailed ? (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={1} minWidth={0}>
        <Text color={TEXT_STATUS[1]}>●</Text>
        <Box flexShrink={1} minWidth={0}>
          <Text size="footnote" color={MUTED} wrap="truncate-end">{stale}</Text>
        </Box>
      </Box>
    ) : (
      <Text size="footnote"> </Text>
    )

    const headerMargin = isDetailed ? 1 : gap
    const header = isHeadBeside ? (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={headerMargin} paddingRight={HOST_HIDE}>
        <Box flexShrink={1} minWidth={0}>{headText}</Box>
        {controls}
      </Box>
    ) : (
      <Box flexDirection="column" marginBottom={headerMargin}>
        <Box paddingRight={HOST_HIDE}>{headText}</Box>
        <Box marginTop={gap}>{controls}</Box>
      </Box>
    )

    const warnRow = warn ? (
      <Box flexDirection="row" alignItems="center" columnGap={1} marginBottom={gap}>
        <Text color={TEXT_STATUS[1]}>●</Text>
        <Box flexShrink={1} minWidth={0}>
          <Text size="footnote" wrap="wrap">{warn}</Text>
        </Box>
      </Box>
    ) : null

    // one bar: a 1:1 Svg pill on graphical surfaces, slim line glyphs on the terminal
    const contextBarView = (alt: string, segments: Segment[], barCells: number) =>
      Svg ? (
        <Box width={barCells} height={1} alignItems="center" flexShrink={0}>
          <Svg alt={alt} source={barSvg(segments, barCells * 8)} height={SVG_BAR_H} />
        </Box>
      ) : (
        <Box flexDirection="row" width={barCells} flexShrink={0}>
          {contextCellRuns(segments, barCells).map(run => (
            <Text color={run.color}>{run.text}</Text>
          ))}
        </Box>
      )

    // the bar shows what is used: the filled part is the used share, the tick where the pace ends the window
    const usedBar = (alt: string, usedPct: number, level: Level, barCells: number, marker?: number, dimColor = false) => {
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

    // the window that binds first is underlined, in the rows and in the short view
    const isBinding = (f: Forecast) => bind !== undefined && f.kind === bind.kind && list.filter(x => x.status !== 'idle' && !isScoped(x.kind)).length > 1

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
          {usedBar(t.barAltLimit(wLabel, w.percent), w.percent, w.level, OTHER_MINI_BAR, undefined, isMuted)}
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
          {usedBar(t.barAltLimit(wLabel, w.percent), w.percent, w.level, OTHER_CARD_BAR, undefined, isMuted)}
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

    const otherBlock =
      otherMode === 'full' ? (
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
      ) : otherMode === 'line' ? (
        (() => {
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
        })()
      ) : null

    const limitsBlock = (
      <Box flexDirection="column" {...(isSplit ? { width: column, flexShrink: 0 } : { flexShrink: 1, minWidth: 0 })}>
        <Box flexDirection="row" alignItems="center" columnGap={1}>
          <Text size="body" weight="semibold">{t.claudeTitle}</Text>
          {!isClaudeWide ? <Text size="footnote" color={MUTED}>{t.claudeHint}</Text> : null}
        </Box>
        {limits.length === 0 ? <Text size="footnote" color={MUTED} wrap="wrap">{t.noLimitsYet}</Text> : null}
        {stale ? (
          <Box flexDirection="row" alignItems="center" columnGap={1}>
            <Text color={TEXT_STATUS[1]}>●</Text>
            <Box flexShrink={1} minWidth={0}>
              <Text size="footnote" color={MUTED} wrap="wrap">{stale}</Text>
            </Box>
          </Box>
        ) : null}
        {limits.map((f, i) => {
          const usedPct = f.status === 'idle' ? 0 : usedOf(f)
          const rowLabel = rowLabelOf(f)
          const marker = markerOf(f)
          const isAlert = f.status === 'out' || f.status === 'hit'
          const rightLabel = isClaudeWide ? fmtUsed(usedPct, lang) : fmtPct(usedPct, lang)
          return (
            <Box flexDirection="column" marginTop={i > 0 ? 1 : Svg ? gap : 0}>
              <Box flexDirection="row" alignItems="center">
                <Box width={CLAUDE_LABEL_W} flexShrink={0}>
                  <Text weight="medium" size="footnote" underline={isBinding(f)} wrap="truncate-end">{rowLabel}</Text>
                </Box>
                <Box width={1} flexShrink={0} />
                {usedBar(t.barAltLimit(t.windowRowLabel(f.kind), usedPct), usedPct, f.level, claudeCells, marker)}
                <Box width={1} flexShrink={0} />
                {pctText(rightLabel, f.level, 'body', CLAUDE_PCT_W)}
              </Box>
              <Box flexDirection="row" alignItems="center" columnGap={1}>
                {isAlert ? <Text size="footnote" color={TEXT_STATUS[f.level]}>▲</Text> : null}
                <Box flexShrink={1} minWidth={0}>
                  <Text size="footnote" color={MUTED} wrap="wrap">{detailNoteOf(f, now, lang)}</Text>
                </Box>
              </Box>
            </Box>
          )
        })}
      </Box>
    )

    const contextTitleRow = (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        <Text weight="semibold" size="body">{t.contextTitle}</Text>
        {windowTag ? <Text size="footnote" color={MUTED} tabular>{windowTag}</Text> : null}
      </Box>
    )
    const contextStats = (
      <Box flexDirection="row" alignItems="center" columnGap={1} flexWrap="wrap" flexShrink={isContextLine ? 0 : 1} minWidth={0}>
        <Text size="body" weight="semibold" tabular color={TEXT_STATUS[contextLevel]}>{fmtUsed(shownPct, lang)}</Text>
        {rawWindow > 0 ? <Text size="footnote" color={MUTED} tabular>{t.contextFree(tokens(free))}</Text> : null}
      </Box>
    )
    const contextSummary = isContextLine ? (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={2}>
        {contextTitleRow}
        {contextStats}
      </Box>
    ) : (
      <Box flexDirection="column">
        {contextTitleRow}
        {contextStats}
      </Box>
    )
    const contextLegend = (
      <Box flexDirection="column" marginTop={gap} rowGap={Svg ? 0.5 : 0}>
        {legend.map(c => (
          <Box flexDirection="row" justifyContent="space-between" alignItems="center">
            <Box flexDirection="row" alignItems="center" columnGap={1}>
              <Text color={c.color}>●</Text>
              <Text size="footnote">{t.contextGroups[c.name] ?? c.name}</Text>
            </Box>
            <Box minWidth={5} flexDirection="row" justifyContent="flex-end" flexShrink={0}>
              <Text size="footnote" weight="medium" tabular>{tokens(c.tokens)}</Text>
            </Box>
          </Box>
        ))}
      </Box>
    )
    const contextBlock = (
      <Box flexDirection="column" {...(isSplit ? { width: column, flexShrink: 0 } : { flexShrink: 1, minWidth: 0 })}>
        {contextSummary}
        <Box marginTop={Svg ? gap : 0}>
          {contextBarView(t.barAltContext(shownPct), contextSegments, column)}
        </Box>
        {contextLegend}
      </Box>
    )

    // --- COMPACT MODE (`kisa`): remaining bars for limits + fill bar for context, explicitly labeled ---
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
        until: windowTag,
        pctFull: fmtUsed(shownPct, lang),
        pctShort: fmtPct(shownPct, lang),
        usedPct: 0,
        level: contextLevel,
        marker: undefined as number | undefined,
        segments: contextSegments,
        f: undefined as Forecast | undefined,
      },
    ]
    type Item = (typeof compactItems)[number]
    const contextItem = compactItems[compactItems.length - 1]!
    const nameOf = (item: Item, withUntil = true, useTiny = false) => {
      const displayName = useTiny ? item.tiny : item.short
      return (
        <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
          <Text weight="semibold" size="footnote" underline={item.f ? isBinding(item.f) : false}>{displayName}</Text>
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
              <Svg alt={t.barAltContext(shownPct)} source={barSvg(item.segments ?? [], Math.max(48, barWidth * 8))} height={SVG_BAR_H} />
            </Box>
          )
        }
        return contextBarView(t.barAltContext(shownPct), item.segments ?? [], barWidth)
      }
      return usedBar(t.barAltLimit(item.label, item.usedPct), item.usedPct, item.level, barWidth, item.marker)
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
          {pctText(item.pctFull, item.level, 'footnote', pctCellsFor(item, true))}
        </Box>
      </Box>
    )

    const shortStaleRow =
      !isDetailed && stale && effectiveHead ? (
        <Box flexDirection="row" alignItems="center" columnGap={1} marginBottom={gap}>
          <Text color={TEXT_STATUS[1]}>●</Text>
          <Box flexShrink={1} minWidth={0}>
            <Text size="footnote" color={MUTED} wrap="wrap">{stale}</Text>
          </Box>
        </Box>
      ) : null

    const shortBlock = isOneRow ? (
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
                  {pctText(withFullPct ? item.pctFull : item.pctShort, item.level, 'footnote', pctW)}
                </Box>
              </Box>
            ))}
          </Box>
        )
      })()
    )

    return (
      <Box flexDirection="column">
        {header}
        {warnRow}
        {askRow}
        {shortStaleRow}
        {!isDetailed ? (
          shortBlock
        ) : isSplit ? (
          <Box key="detailSplit" flexDirection="row" columnGap={SPLIT_GAP}>
            {limitsBlock}
            {contextBlock}
          </Box>
        ) : (
          <Box key="detailStack" flexDirection="column">
            {limitsBlock}
            <Text> </Text>
            {contextBlock}
          </Box>
        )}
        {isDetailed ? otherBlock : null}
      </Box>
    )
  })
}
