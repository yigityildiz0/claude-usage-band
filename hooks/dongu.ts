// What keeps the band current: one timer, a table of jobs, and the set-up of a session.
//
// Everything that runs on its own hangs on a timer made in `session.start` (work a hook starts and leaves running ends
// with its dispatch, so a timer is the only way). There is ONE, every 5 seconds: at each tick the jobs that are due
// run, one after another, each wrapped so that one failing never stops the next. A job's period stretches (x1, 2, 4, 8)
// while nobody does anything in the chat, and is back at once with a reply, a measure or a press (kaynak.ts).
//
// The timer is made FIRST, before any set-up that could fail or wait. A beat says when it last ticked; every hook that
// does run (a reply, a measure, a draw) looks at it and starts it again when it has stopped (a start that failed half
// way, a reload that missed its start).
import type { EngineInterface } from 'claude-code'

import { checkOriginal, loadLang, migrateStore, resetView, syncView } from './ayarlar'
import { calibrate, loadRatios } from './baglam'
import { reset as resetKadran } from './cetvel'
import { stringsOf } from './dil'
import { debug, isUnseated, messageOf, proc, readIsOn, readView, takeSeat, thisChat, touch, updateIsOn } from './durum'
import { keyOf, pruneStore } from './esik'
import { dataDir, fileOf, get as keepGet, healthOf as storeHealth, mend as mendStore, whenBroken } from './kalici'
import { DAY, makeGate, sweepIfDue, type SweepRule } from './kaynak'
import { isAskDue } from './limitler'
import { hasMoved, lookKadran, refresh, resetReading, roughSums } from './okuma'
import { decide as decideOwner, type Verdict } from './sahip'
import { sweepShared } from './shared'
import { loadAuto, resetCompacting } from './sikistirma'

const TICK_MS = 5_000
const BEAT_STALE_MS = 4 * TICK_MS

// The jobs, in the order they run at a tick, and how often each may ([period, 1]: never stretched)
const JOBS = {
  // what Claude Code already holds (the context, and the limits each reply carries), mid-turn included
  okuma: TICK_MS,
  // a mode or a language chosen in another chat
  'görünüm': TICK_MS,
  // a slow Kadran never holds the reading back: it comes after it, and answers within its own time limit
  Kadran: TICK_MS,
  // whether the plan's service may be asked again (at most once in 2 minutes for all the chats)
  'kota sorusu': 2 * TICK_MS,
  // the older usage-quota mod beside this one
  'özgün mod': 60_000,
  // whether the ratios behind the context groups still stand; the strip draws no groups
  'kesin sayım': 2 * 60_000,
  // a broken store is mended or tried again (a sound one is not looked at)
  depo: [60_000, 1],
  // the daily rotation: the mark in each folder keeps it to one sweep a day, whoever looks first
  temizlik: [60 * 60_000, 1],
} as const
type JobName = keyof typeof JOBS
const JOB_NAMES = Object.keys(JOBS) as JobName[]
const gate = makeGate(JOBS)

async function runJob($: EngineInterface, name: JobName): Promise<void> {
  switch (name) {
    case 'okuma':
      return refresh($)
    case 'görünüm':
      return syncView($)
    case 'Kadran':
      return lookKadran($)
    case 'kota sorusu':
      if (await isAskDue($, await $.clock.now())) await refresh($, 'due')
      return
    case 'özgün mod':
      return checkOriginal($)
    case 'kesin sayım':
      return countIfDrawn($)
    case 'depo':
      return careForStore($)
    case 'temizlik':
      return housekeeping($)
  }
}

// A broken store: mended at once, or in a moment where its file was only just written; said in one toast, whichever it is
const MEND_AGAIN_MS = 5_000
let isStoreSaid = false
let isStoreLooked = false
async function careForStore($: EngineInterface, isFirst = false, tries = 0): Promise<void> {
  if (!isFirst && storeHealth() !== 'broken') return
  const result = await mendStore($, await $.clock.now())
  if (result === 'sound') return
  if (result === 'later' && tries < 2) {
    $.clock.after(MEND_AGAIN_MS, () => void guarded($, 'depo', () => careForStore($, false, tries + 1)))
    return
  }
  if (result === 'mended') {
    isStoreSaid = false
    $.ui.toast(stringsOf(proc.lang).storeMendedToast)
    debug($, 'bozuk ayar deposu yenisiyle değiştirildi; bozuk dosya plugins/data/kota-bandi/bozuk altında')
    await syncView($)
    return
  }
  if (isStoreSaid) return
  isStoreSaid = true
  $.ui.toast(stringsOf(proc.lang).storeBrokenToast)
  debug($, 'ayar deposu okunup yazılamıyor; yedek dosyalara geçildi')
}

let timer: { cancel: () => void } | undefined
let beatAt = 0
let isBooted = false
let isBootQueued = false
// a job still at it is not started twice, until it has had this long: then it is taken for lost
const JOB_STUCK_MS = 45_000
const startedAt = new Map<JobName, number>()

/** Runs a job on its own: a failure is said in the debug log and goes no further. */
async function guarded($: EngineInterface, name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run()
  } catch (error) {
    try {
      debug($, `${name}: ${messageOf(error)}`)
    } catch {
      // nothing to log to
    }
  }
}

async function tick($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  beatAt = now
  await guarded($, 'sahip', () => checkOwner($, now))
  if (!proc.isOwner) return
  // an idle chat reads seldom: a conversation swapped or a model changed is seen at the next tick anyway
  await guarded($, 'değişim', async () => {
    if (isBooted && (await hasMoved($))) touch(now)
  })
  for (const name of JOB_NAMES) {
    // one that hangs holds back only itself
    if (now - (startedAt.get(name) ?? -Infinity) < JOB_STUCK_MS || !gate.due(name, now, now - proc.lastActiveAt)) continue
    startedAt.set(name, now)
    void guarded($, name, () => runJob($, name)).finally(() => {
      if (startedAt.get(name) === now) startedAt.delete(name)
    })
  }
}

function startLoop($: EngineInterface): void {
  try {
    timer?.cancel()
  } catch {
    // already stopped
  }
  startedAt.clear()
  timer = undefined
  try {
    timer = $.clock.every(TICK_MS, () => void tick($))
  } catch {
    // a timer the engine refused: the hooks' own look starts it again
  }
}

// Which copy of the mod owns the band (sahip.ts). Alone, a look a minute is enough; where a second copy is on, every
// 10 seconds: the claim one makes is fresh for 25.
const OWNER_ALONE_MS = 60_000
const OWNER_SHARED_MS = 10_000
let verdict: Verdict | undefined
let ownerAt = 0
async function checkOwner($: EngineInterface, now: number): Promise<void> {
  const every = verdict === undefined || verdict.why === 'alone' || verdict.why === 'unreadable' ? OWNER_ALONE_MS : OWNER_SHARED_MS
  if (now - ownerAt < every * 0.9) return
  ownerAt = now
  verdict = await decideOwner($, now)
  if (verdict.isOwner === proc.isOwner) return
  proc.isOwner = verdict.isOwner
  debug($, `${proc.isOwner ? 'bant bu kopyada' : 'bant başka kopyada'} (${verdict.why})`)
  if (proc.isOwner) await boot($)
  else isBooted = false
}

// Housekeeping: the daily rotation of what this mod keeps on disk and in the store (kaynak.ts, shared.ts, esik.ts).
// Each folder has its mark, so any number of chats sweep once a day.
const DEPO_RULES: readonly SweepRule[] = [{ match: /^autoCompact%3A.+\.json$/, maxAgeMs: 90 * DAY, keep: 100 }]
async function housekeeping($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  const chat = await thisChat($)
  await sweepShared($, now, chat)
  const dir = await dataDir($)
  if (dir) await sweepIfDue($, `${dir}/depo`, DEPO_RULES, now, DAY, new Set([fileOf(keyOf(chat))]))
  await pruneStore($, chat)
}

async function countIfDrawn($: EngineInterface): Promise<void> {
  if ((await readView($)).mode === 'serit' || !(await readIsOn($))) return
  if (await calibrate($, roughSums())) await refresh($)
}

/**
 * Called by every hook that runs: starts the timer again when its beat has stopped, or sets
 * the whole thing up when no start ever reached this copy (a reload that missed it).
 */
export async function heal($: EngineInterface): Promise<void> {
  if (!proc.isOwner) return
  if (!isBooted) {
    if (isBootQueued) return
    isBootQueued = true
    try {
      $.clock.after(0, () => void guarded($, 'açılış', () => boot($)))
    } catch {
      isBootQueued = false
    }
    return
  }
  // the engine started the state over: read again at once, from a timer (a draw may not write)
  if (!isSwapQueued && (await isUnseated($))) readSwapped($)
  const now = await $.clock.now()
  if (now - beatAt <= BEAT_STALE_MS) return
  startLoop($)
  beatAt = now
  debug($, 'yenileme döngüsü yeniden başlatıldı')
}

let isSwapQueued = false
/** The conversation was swapped beneath the mod: the band is read and written for the new one. */
export function readSwapped($: EngineInterface): void {
  isSwapQueued = true
  try {
    $.clock.after(0, async () => {
      isSwapQueued = false
      touch(await $.clock.now())
      await guarded($, 'sohbet değişti', () => refresh($))
    })
  } catch {
    // the next tick sees it
    isSwapQueued = false
  }
}

/** A session starts (or the mod is loaded again in one): who owns the band, then the set-up. */
export async function start($: EngineInterface): Promise<void> {
  isBooted = false
  isBootQueued = false
  startLoop($)
  const now = await $.clock.now()
  beatAt = now
  ownerAt = now
  try {
    verdict = await decideOwner($, now)
  } catch {
    verdict = undefined
  }
  proc.isOwner = verdict?.isOwner ?? true
  if (proc.isOwner) await boot($)
}

// a chat's first ask: 1 s after it opens, plus up to 2 s more at random
const OPEN_ASK_MIN_MS = 1_000
const OPEN_ASK_SPREAD_MS = 2_000

/** The set-up of an owner's session: every step on its own, so one failing never stops the rest. */
async function boot($: EngineInterface): Promise<void> {
  const step = (name: string, run: () => Promise<unknown>) => guarded($, `açılış (${name})`, run)
  const now = await $.clock.now()
  isBooted = true
  isBootQueued = true
  touch(now)
  gate.reset()
  // the timer first: whatever below fails or waits, the band keeps being read
  if (!timer) startLoop($)
  beatAt = now
  // the jobs the set-up does itself start their periods here
  for (const name of JOB_NAMES) gate.due(name, now, 0)
  proc.isWorking = false
  resetView()
  resetReading()
  resetKadran()
  await step('sohbet', () => takeSeat($))
  isSwapQueued = false
  isStoreSaid = false
  // found broken in the middle of a chat: looked after at once, away from the call that met it
  whenBroken(() => {
    if (isStoreLooked) $.clock.after(0, () => void guarded($, 'depo', () => careForStore($)))
  })
  isStoreLooked = false
  await step('depo', () => careForStore($, true))
  isStoreLooked = true
  await step('eski ayarlar', () => migrateStore($))
  // the language before the command is registered, and before anything is drawn
  await step('dil', () => loadLang($))
  // a command another copy of this mod holds is no reason to stop here
  await step('komut', async () => {
    const t = stringsOf(proc.lang)
    await $.command.register({ name: 'kota', description: t.cmdDescription, argumentHint: t.cmdHint })
  })
  await step('hesaplama', () => loadRatios($))
  await step('açık/kapalı', async () => {
    const isShown = await keepGet($, 'bandOn')
    if (typeof isShown === 'boolean' && isShown !== (await readIsOn($))) await updateIsOn($, () => isShown)
  })
  await step('otomatik sıkıştırma', async () => {
    await resetCompacting($)
    await loadAuto($)
  })
  await step('görünüm', () => syncView($))
  await step('özgün mod', () => checkOriginal($))
  // what this chat already holds, at once
  await step('ilk okuma', () => refresh($))
  // A chat just opened (or reloaded) asks for its limits within a few seconds, unless
  // another chat asked a moment ago: after one look at Kadran (its lease is unknown before
  // it, so every chat opening with the app would ask), and at a spread of 1-3 s, so chats
  // opening together do not all read "not asked yet" at once
  const later = (ms: number, name: string, run: () => Promise<unknown>) => $.clock.after(ms, () => void guarded($, name, run))
  try {
    later(OPEN_ASK_MIN_MS + Math.floor(Math.random() * OPEN_ASK_SPREAD_MS), 'açılış sorusu', async () => {
      await lookKadran($)
      await refresh($, 'open')
    })
    // the exact count, never from the hook itself: work a hook starts and leaves running ends with its dispatch
    later(2_000, 'kesin sayım', () => countIfDrawn($))
    // the rotation a little later, never in the way of the opening; a mark in each folder keeps it to one a day
    later(30_000 + Math.floor(Math.random() * 30_000), 'temizlik', () => housekeeping($))
  } catch {
    // the timer's own jobs still ask
  }
}
