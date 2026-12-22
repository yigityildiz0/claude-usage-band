// Compaction: when this conversation is compacted, by whom, and what the band says of it.
//
// One owner, one threshold, one scale. Claude compacts a conversation by itself at its own threshold (mid-turn too);
// the band only adds an earlier one. So the % in force is the smaller of the two, both of the window Claude compacts
// in (baglam.ts). Until a person chooses a % the band follows Claude's and starts nothing, unless userConfig
// `otoEsik` names a default: that one fires only as a turn ends. Where Claude names no threshold (its auto compact
// is off), the band's own % stands: the chosen one, else `otoEsik`, else 75.
//
// What holds the band back: an unanswered ask (at most a minute), a compaction that already ran, or could not start,
// with the context still past the % (it would only repeat; dropping below clears it, and a turn ending 5 minutes on
// tries again), and a compaction just done, by whoever (3 minutes, and until the next reply's %: a stale % never
// fires a second one). The % is compared as the band shows it, rounded.
//
// A subagent's context is its own: Claude compacts it at the same window, and a mod can hear that (`session.compact`
// with an `agentId`) but not start it. The band counts those and leaves them alone.
import type { EngineInterface, SessionCompactInput, SessionCompactResult } from 'claude-code'

import type { AutoCompact, CompactedBy, Hold } from '../types'
import { contextOf } from './baglam'
import {
  chatId,
  debug,
  isReplying,
  messageOf,
  proc,
  readAutoAsk,
  readAutoCompact,
  readCompacting,
  readHold,
  thisChat,
  touch,
  updateAutoAsk,
  updateAutoCompact,
  updateCompacting,
  updateCompactions,
  updateHold,
} from './durum'
import { stringsOf } from './dil'
import { AT_DEFAULT, SCALE, isClaudesRecord, isOwnRecord, keyOf, onWindow, storedOf } from './esik'
import { get as keepGet, set as keepSet } from './kalici'
import { forgetBreakdown, refresh } from './okuma'

const ASK_MAX_MS = 60_000
const STUCK_MAX_MS = 5 * 60_000
const SETTLE_MS = 3 * 60_000

// the % is set with two buttons, 5 points a press, 15 to 95: no text field, whose
// chrome the band had to clip and which then showed one digit of two on the desktop
export const AT_MIN = 15
export const AT_MAX = 95
const AT_STEP = 5

/** userConfig `otoEsik`: the % for a chat where no person chose one; 0 or anything outside AT_MIN..AT_MAX is none. */
export function parseAutoDefault(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && n >= AT_MIN && n <= AT_MAX ? Math.round(n) : undefined
}

export const clampAt = (v: number | null | undefined): number =>
  typeof v !== 'number' || !Number.isFinite(v) ? AT_DEFAULT : Math.min(AT_MAX, Math.max(AT_MIN, Math.round(v)))

// Claude's own threshold in % of the window it compacts in, undefined when it compacts nothing by itself
let engineAt: number | undefined

/**
 * Who compacts first, and at what %: Claude at its own threshold, or the band at the one a person chose or, where
 * nobody did, at the userConfig default (`isDefault`).
 */
export type Leader = { by: 'claude' | 'bant'; at: number; isDefault?: boolean }
export function leaderOf(auto: AutoCompact, engine: number | undefined): Leader {
  // a person's % press, to Claude's own too, always stands over the default
  const preset = auto.isOwn === true || auto.isClaudes === true ? undefined : proc.autoDefault
  const own = preset ?? clampAt(auto.at)
  const band: Leader = { by: 'bant', at: own, ...(preset !== undefined ? { isDefault: true } : {}) }
  if (engine === undefined || !Number.isFinite(engine)) return band
  const claude = Math.round(engine)
  return (auto.isOwn === true || preset !== undefined) && own < claude ? band : { by: 'claude', at: claude }
}

// The backup: where Claude comes first the band waits, but once the context is this many points past Claude's
// threshold and still nothing compacted (an engine process started on an older setting, its refill breaker...), the
// band compacts at a turn's end. Nothing is asked of a backup.
const ENGINE_GRACE = 10
/** The % the band itself fires at, and whether only a turn's end may fire it. */
function triggerOf(auto: AutoCompact): { at: number; isBackup: boolean; atTurnEndOnly: boolean } {
  const lead = leaderOf(auto, engineAt)
  return lead.by === 'claude'
    ? { at: lead.at + ENGINE_GRACE, isBackup: true, atTurnEndOnly: true }
    : { at: lead.at, isBackup: false, atTurnEndOnly: lead.isDefault === true }
}

let settleUntil = 0
let awaitsReply = false
let hadReply = false
let isCompactingLocal = false
// the band's own auto compact is what runs (a typed /compact is told from a person's by this)
let isBandCompacting = false
let lastPercent = 0

// The default % alone: what the last compaction left (the % at the first reply after it). The fixed load (tools,
// skills, instructions) may sit at or past the % on its own, where compacting again frees nothing and would repeat
// at every turn's end; so the default waits for this much new context on top (never past AT_MAX).
const DEFAULT_ROOM = 15
let floorPercent = 0
let takesFloor = false

async function markCompacted($: EngineInterface): Promise<void> {
  settleUntil = Math.max(settleUntil, (await $.clock.now()) + SETTLE_MS)
}

async function setHold($: EngineInterface, patch: Partial<Hold>): Promise<void> {
  const now = patch.waits || patch.stuck ? await $.clock.now() : 0
  if (!patch.waits && !patch.stuck) {
    // nothing to let go: no write, no redraw
    const held = await readHold($)
    if (!(patch.waits === false && held.waits) && !(patch.stuck === false && held.stuck)) return
  }
  await updateHold($, was => ({
    ...was,
    ...patch,
    ...(patch.waits ? { waitsSince: now } : {}),
    ...(patch.stuck !== undefined ? { stuckSince: patch.stuck ? now : 0 } : {}),
  }))
}

async function setCompacting($: EngineInterface, value: boolean): Promise<void> {
  isCompactingLocal = value
  try {
    if ((await readCompacting($)) !== value) await updateCompacting($, () => value)
  } catch {
    // state update failure never leaks the lock
  }
}

// Every compaction is heard, whoever starts it (the `session.compact` hook in register.tsx): shown while it runs, noted
// with what it came to, and the band's own held back after it. Nothing of the compaction itself is changed.
type Heard = Pick<SessionCompactInput, 'trigger' | 'agentId'>
/** What was seen as one began: whether the band started it, and whether it was already shown as running. */
export type Began = { isOurs: boolean; wasRunning: boolean }

// `precompute` installs nothing: its summary is only kept for the next one
const isHeard = (e: Heard): boolean => proc.isOwner && e.trigger !== 'precompute'

export async function compactionBegins($: EngineInterface, e: Heard): Promise<Began> {
  const began = { isOurs: isBandCompacting, wasRunning: isCompactingLocal }
  if (isHeard(e) && e.agentId === undefined && !began.wasRunning) await setCompacting($, true)
  return began
}

/** `result`: none when it failed. */
export async function compactionEnds($: EngineInterface, e: Heard, began: Began, result: SessionCompactResult | undefined): Promise<void> {
  if (!isHeard(e)) return
  const done = result && result.skip === undefined ? result : undefined
  if (e.agentId !== undefined) {
    if (done) await updateCompactions($, was => ({ ...was, agents: was.agents + 1 }))
    return
  }
  if (done) {
    const by: CompactedBy = began.isOurs ? 'bant' : e.trigger === 'auto' ? 'claude' : e.trigger === 'manual' ? 'elle' : 'mod'
    await noteCompacted($, by, done.tokensBefore, done.tokensAfter)
  }
  // the next tick reads the context afresh, however long the chat was idle
  forgetBreakdown()
  touch(await $.clock.now())
  if (!began.wasRunning) await setCompacting($, false)
}

async function noteCompacted($: EngineInterface, by: CompactedBy, before?: number, after?: number): Promise<void> {
  try {
    const at = await $.clock.now()
    const size = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined)
    await updateCompactions($, was => ({ ...was, last: { at, by, ...(size(before) ? { before: size(before)! } : {}), ...(size(after) ? { after: size(after)! } : {}) } }))
    awaitsReply = true
    await markCompacted($)
  } catch (error) {
    // the compaction stands whatever the note of it comes to
    debug($, `sıkıştırma kaydı: ${messageOf(error)}`)
  }
}

/** The reply total, at each reading. It goes blank when the chat is compacted or cleared (also where no event says so). */
export async function noteTotal($: EngineInterface, tokens: number | undefined): Promise<void> {
  if (tokens !== undefined) {
    if (awaitsReply) takesFloor = true
    hadReply = true
    awaitsReply = false
    return
  }
  if (!hadReply) return
  hadReply = false
  // by whoever (the band, Claude, a person): no auto compact before the next reply's %
  awaitsReply = true
  await markCompacted($)
  // an ask left unanswered meant "after my next compact": done with now
  if ((await readHold($)).waits) {
    await updateAutoAsk($, () => null)
    await setHold($, { waits: false })
  }
}

/** The Compact button: a person's own press, whatever the auto compact is set to. */
export function compactNow($: EngineInterface): void {
  if (isCompactingLocal) return
  isCompactingLocal = true
  // compacting takes longer than a press or a hook may run, so a timer starts it
  $.clock.after(0, async () => {
    await setCompacting($, true)
    try {
      await $.command.run({ command: 'compact' })
      // manual compact succeeded: clear any stuck/waits hold and refresh figures
      await updateAutoAsk($, () => null)
      await setHold($, { waits: false, stuck: false })
      await markCompacted($)
      await refresh($)
    } catch (error) {
      const t = stringsOf(proc.lang)
      // said in the band's words; the engine's own goes to the debug log
      $.ui.toast(isReplying() ? t.compactBusyToast : t.compactFailedToast)
      debug($, `sıkıştırma başlatılamadı: ${messageOf(error)}`)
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
    if (isReplying()) {
      await setCompacting($, false)
      debug($, 'otomatik sıkıştırma ertelendi: yanıt sürüyor')
      return
    }
    if (attempt === 1) await setCompacting($, true)
    let result: Awaited<ReturnType<EngineInterface['session']['compact']>> | undefined
    isBandCompacting = true
    try {
      result = way === 'direct' ? await $.session.compact() : (await $.command.run({ command: 'compact' }), undefined)
    } catch (error) {
      const reason = messageOf(error)
      const isDirectRefused = wasDirectRefused || way === 'direct'
      if (attempt < AUTO_TRIES) {
        // where typing is known to be the way, it stays; else the other way next
        const nextWay: Way = !canCompactDirectly ? 'typed' : way === 'direct' ? 'typed' : 'direct'
        return autoCompactNow($, attempt + 1, nextWay, isDirectRefused)
      }
      await setCompacting($, false)
      // nothing learnt from a run of refusals: the next time starts with the direct way
      canCompactDirectly = true
      // held, not tried again at every reading: until the context drops below the %, the
      // person compacts with the button, or a turn ends 5 minutes on
      await setHold($, { stuck: true })
      $.ui.toast(stringsOf(proc.lang).autoFailedToast(AUTO_TRIES))
      debug($, `otomatik sıkıştırma başarısız: ${reason}`)
      return
    } finally {
      isBandCompacting = false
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
      const t = stringsOf(proc.lang)
      if (result && 'skip' in result && result.skip) {
        $.ui.toast(t.autoSkippedToast)
        debug($, `sıkıştırma atlandı: ${result.skip}`)
      }
      const { context } = await $.session.usage({ breakdown: 'summary' })
      // (no total before the next reply: the estimate is too rough to call it still past the %)
      const percent = context.tokens === undefined ? 0 : contextOf(context, context.breakdown, await $.env.get('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE')).percent
      // still past the % after compacting: say so once, and do not loop on it
      const trigger = triggerOf(await readAutoCompact($)).at
      if (Math.round(percent) >= trigger) $.ui.toast(t.autoStillAboveToast(Math.round(percent), trigger))
      else await setHold($, { stuck: false })
      await refresh($)
    } catch (error) {
      // still held as stuck: the next reading below the % clears it
      debug($, `sıkıştırma sonrası okuma: ${messageOf(error)}`)
    }
  })
}

/**
 * Called with the context % at every reading (`isTurnEnd`: from a main turn's end, with the last % read). `engine`:
 * Claude's own threshold in the same %.
 */
export async function watchAuto($: EngineInterface, percent: number, engine: number | undefined): Promise<void> {
  lastPercent = Number.isFinite(percent) ? percent : 0
  if (takesFloor) {
    takesFloor = false
    floorPercent = lastPercent
  }
  engineAt = engine
  await fireIfPast($, false)
}
export async function watchTurnEnd($: EngineInterface): Promise<void> {
  await fireIfPast($, true)
}

async function fireIfPast($: EngineInterface, isTurnEnd: boolean): Promise<void> {
  const pct = Math.round(lastPercent)
  const auto = await readAutoCompact($)
  if (!auto.isOn || auto.at === null || !Number.isFinite(auto.at)) return
  const held = await readHold($)
  const now = await $.clock.now()
  const trigger = triggerOf(auto)
  // below the % (or the backup's point): nothing to hold, nothing to fire
  if (pct < trigger.at) {
    if (held.stuck || held.waits) {
      await updateAutoAsk($, () => null)
      await setHold($, { waits: false, stuck: false })
    }
    return
  }
  if (held.waits) {
    // an ask left unanswered a minute counts as "now"; a chosen "after my next compact" waits on
    if ((await readAutoAsk($)) === null || now - (held.waitsSince ?? 0) < ASK_MAX_MS) return
    await updateAutoAsk($, () => null)
    await setHold($, { waits: false })
  }
  if (held.stuck) {
    // tried again only at a turn's end, with a reply since: an idle chat never repeats it every few minutes
    if (!isTurnEnd || now - (held.stuckSince ?? 0) < STUCK_MAX_MS) return
    await setHold($, { stuck: false })
  }
  if (isReplying() || isCompactingLocal || awaitsReply || now < settleUntil) return
  // the backup only at a turn's end (Claude had that turn to compact and did not), and so the default %
  if (trigger.atTurnEndOnly && !isTurnEnd) return
  // the default % only: the last compaction left too little new to be worth another
  if (trigger.atTurnEndOnly && !trigger.isBackup && pct < Math.min(AT_MAX, Math.round(floorPercent) + DEFAULT_ROOM)) return
  const t = stringsOf(proc.lang)
  $.ui.toast(trigger.isBackup ? t.engineLateToast(pct, trigger.at - ENGINE_GRACE) : t.autoTriggeredToast(pct, trigger.at))
  autoCompactNow($)
}

// ---- the setting: one per chat ---------------------------------------------------------
//
// A new chat opens with it on, following Claude (or at the userConfig default); a chat reopened, or the app
// restarted, gets back its own; after /clear the chat goes on under a new id, unannounced, and keeps what the old one
// had. The record says who set the % (`kaynak`; by a press with no % it is Claude's own) and that it is a share of the
// window Claude compacts in (`olcek`): one kept before 0.11 was a share of the model's window, and is brought to the
// new scale once both windows are known. The default is never written into a record.
let isOldScale = false

async function saveAuto($: EngineInterface, next: AutoCompact): Promise<void> {
  const clean: AutoCompact = { isOn: next.isOn, at: next.isOwn ? clampAt(next.at) : AT_DEFAULT, ...(next.isOwn ? { isOwn: true } : next.isClaudes ? { isClaudes: true } : {}) }
  isOldScale = false
  await updateAutoCompact($, () => clean)
  await keepSet($, keyOf(await thisChat($)), { isOn: clean.isOn, at: clean.isClaudes ? null : clean.at, kaynak: clean.isOwn || clean.isClaudes ? 'elle' : 'varsayılan', olcek: SCALE, t: await $.clock.now() })
}

export async function loadAuto($: EngineInterface): Promise<void> {
  const id = await chatId($)
  if (id === proc.chat) return
  const previous = proc.chat
  const was = await readAutoCompact($)
  const saved = storedOf(await keepGet($, keyOf(id)))
  proc.chat = id
  floorPercent = 0
  takesFloor = false
  // a /clear in this process: the new id has nothing yet, so the old chat's setting goes on (a saved chat resumed
  // without a record of its own opens as any chat does)
  if (previous !== undefined && !saved && !proc.isResumed) {
    // (a setting nobody touched needs no record)
    if (!isOldScale && (was.isOwn || was.isClaudes || !was.isOn)) await saveAuto($, was)
  } else {
    const isOwn = saved !== undefined && isOwnRecord(saved)
    isOldScale = isOwn && saved?.olcek !== SCALE
    const isClaudes = saved !== undefined && isClaudesRecord(saved)
    await updateAutoCompact($, () => ({ isOn: saved?.isOn ?? true, at: isOwn ? clampAt(saved!.at) : AT_DEFAULT, ...(isOwn ? { isOwn: true } : isClaudes ? { isClaudes: true } : {}) }))
  }
  // the same chat after a reload keeps its ask and what holds it back
  if ((await readHold($)).chat === id) return
  await updateHold($, () => ({ chat: id, waits: false, stuck: false }))
  await updateAutoAsk($, () => null)
  await updateCompactions($, () => ({ agents: 0 }))
}

/** An older record's % (of the model's window) on the window Claude compacts in, once a reading knows both. */
export async function rescaleAuto($: EngineInterface, window: number, modelWindow: number | undefined): Promise<void> {
  if (!isOldScale || window <= 0) return
  isOldScale = false
  if (modelWindow === undefined) return
  const auto = await readAutoCompact($)
  if (!auto.isOwn) return
  const at = onWindow(clampAt(auto.at), modelWindow, window)
  // past Claude's: it follows Claude, and where a default is set that older choice still stands over it
  await saveAuto($, at > AT_MAX ? { isOn: auto.isOn, at: null, ...(proc.autoDefault !== undefined ? { isClaudes: true } : {}) } : { isOn: auto.isOn, at, isOwn: true })
}

// Serialize interactive mutations so rapid clicks never race or drop steps
let autoQueue: Promise<void> = Promise.resolve()
function enqueueAuto(fn: () => Promise<void>): Promise<void> {
  autoQueue = autoQueue.then(fn, fn)
  return autoQueue
}

/** A press on − or +: the next multiple of 5 from the % in force. Up to Claude's own (or past it) is following Claude. */
export function stepAt($: EngineInterface, direction: -1 | 1): Promise<void> {
  return enqueueAuto(async () => {
    const lead = leaderOf(await readAutoCompact($), engineAt)
    if (direction > 0 && lead.by === 'claude') return
    const next = direction < 0 ? Math.ceil(lead.at / AT_STEP) * AT_STEP - AT_STEP : Math.floor(lead.at / AT_STEP) * AT_STEP + AT_STEP
    const at = Math.min(AT_MAX, Math.max(AT_MIN, next))
    if (at === lead.at) return
    await saveAuto($, engineAt !== undefined && at >= Math.round(engineAt) ? { isOn: true, at: null, isClaudes: true } : { isOn: true, at, isOwn: true })
    // stepping with −/+ updates the visible % immediately: no toast unless already past it
    await askIfPast($, false)
  })
}

/** The switch, from the state at the press (never a closure of an older draw's). */
export function toggleAuto($: EngineInterface): Promise<void> {
  return enqueueAuto(async () => {
    const auto = await readAutoCompact($)
    await saveAuto($, { ...auto, isOn: !auto.isOn })
    if (!auto.isOn) await askIfPast($, true)
    else await updateAutoAsk($, () => null)
  })
}

// turning it on, or a new %, while the context is already past it: ask first, in the band's own buttons (never the
// chat's question dialog, which runs through the chat). Where Claude compacts first there is nothing to ask
async function askIfPast($: EngineInterface, isArmedSaid: boolean): Promise<void> {
  const lead = leaderOf(await readAutoCompact($), engineAt)
  const pct = Math.round(lastPercent)
  const isPast = lead.by === 'bant' && pct >= lead.at
  await setHold($, { waits: isPast, stuck: false })
  await updateAutoAsk($, () => (isPast ? { at: lead.at, percent: pct } : null))
  if (!isPast && isArmedSaid && lead.by === 'bant') $.ui.toast(stringsOf(proc.lang).autoArmedToast(lead.at))
}

export async function answerAsk($: EngineInterface, choice: 'now' | 'next'): Promise<void> {
  await updateAutoAsk($, () => null)
  // 'next': goes on waiting until a compaction is seen (the reply total goes blank)
  if (choice === 'now') {
    await setHold($, { waits: false })
    autoCompactNow($)
  }
}

/** A fresh start of the mod in this chat: nothing runs, whatever the last draw said. */
export async function resetCompacting($: EngineInterface): Promise<void> {
  isBandCompacting = false
  await setCompacting($, false)
}
