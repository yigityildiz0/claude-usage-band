// What the band holds: the values a draw reads (kept in state, so a reload finds them again) and the few facts of
// this process the modules share. The state is written by the module that owns it; a draw only reads.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { AutoCompact, Compactions, Hold, Opening, OtherPlatform, Original, Snapshot, UiLang, View } from '../types'
import type { Lang, LangSetting } from './dil'
import type { BandView } from './plan'

export type AutoAsk = { at: number; percent: number }
export type Others = { others: OtherPlatform[]; isStale: boolean }

const snapshot = atom({ plugin: 'kota-bandi', key: 'snapshot' } as const, null as Snapshot | null)
const seat = atom({ plugin: 'kota-bandi', key: 'seat' } as const, '')
const isOn = atom({ plugin: 'kota-bandi', key: 'isOn' } as const, true)
const view = atom({ plugin: 'kota-bandi', key: 'view' } as const, { mode: 'detayli', last: 'detayli' } as View)
const uiLang = atom({ plugin: 'kota-bandi', key: 'lang' } as const, 'tr' as UiLang)
const compacting = atom({ plugin: 'kota-bandi', key: 'isCompacting' } as const, false)
const compactions = atom({ plugin: 'kota-bandi', key: 'compactions' } as const, { agents: 0 } as Compactions)
const autoCompact = atom({ plugin: 'kota-bandi', key: 'autoCompact' } as const, { isOn: false, at: null } as AutoCompact)
const autoAsk = atom({ plugin: 'kota-bandi', key: 'autoAsk' } as const, null as AutoAsk | null)
// what holds auto compact back, and in which chat: kept in state so a reload (an
// update, /reload-plugins) keeps it, where a module variable would start over
const hold = atom({ plugin: 'kota-bandi', key: 'hold' } as const, { chat: '', waits: false, stuck: false } as Hold)
const original = atom({ plugin: 'kota-bandi', key: 'original' } as const, { state: 'none', id: '' } as Original)
const others = atom({ plugin: 'kota-bandi', key: 'others' } as const, null as Others | null)
// whether this chat's first turn here has started: kept in state, so a reload (an
// update, /reload-plugins) does not take a warm chat for one just reopened
const opening = atom({ plugin: 'kota-bandi', key: 'opening' } as const, { chat: '', done: false } as Opening)

// The state belongs to the conversation, not to the process: a /clear, a /resume or a chat reopened starts it over
// while this module goes on, unannounced. What a person set is held here too, so it can be put back (`reseat`).
type Kept = { isOn?: boolean; view?: View; lang?: UiLang; auto?: AutoCompact; original?: Original }
let kept: Kept = {}
const SEATED = 'dolu'

/** Whether the engine started the state over since the mod last wrote it. */
export async function isUnseated($: EngineInterface): Promise<boolean> {
  return (await read($, seat)) !== SEATED
}
/** The band's own switch, right even in the moment between a swap and `reseat`. */
export async function isShownNow($: EngineInterface): Promise<boolean> {
  return (await isUnseated($)) ? (kept.isOn ?? (await readIsOn($))) : readIsOn($)
}
/** A set-up: after a reload the state still holds what a person set, and this module knows nothing yet. */
export async function takeSeat($: EngineInterface): Promise<void> {
  if (await isUnseated($)) return reseat($)
  kept = { isOn: await readIsOn($), view: await readView($), lang: await readUiLang($), auto: await readAutoCompact($), original: await readOriginal($) }
}
/** Puts back what a person set into a state the engine started over. The figures are the reading's to write. */
export async function reseat($: EngineInterface): Promise<void> {
  const was = { ...kept }
  await update($, seat, () => SEATED)
  if (was.isOn !== undefined) await updateIsOn($, () => was.isOn!)
  if (was.view) await updateView($, () => was.view!)
  if (was.lang) await updateUiLang($, () => was.lang!)
  if (was.auto) await updateAutoCompact($, () => was.auto!)
  if (was.original) await updateOriginal($, () => was.original!)
}

// The one way in: the engine follows a value only through a reference written in the file that reads or writes it.
export async function readSnapshot($: EngineInterface): Promise<Snapshot | null> {
  return read($, snapshot)
}
export async function updateSnapshot($: EngineInterface, next: (was: Snapshot | null) => Snapshot | null): Promise<void> {
  await update($, snapshot, next)
}
export async function readIsOn($: EngineInterface): Promise<boolean> {
  return read($, isOn)
}
export async function updateIsOn($: EngineInterface, next: (was: boolean) => boolean): Promise<void> {
  await update($, isOn, was => (kept.isOn = next(was)))
}
export async function readView($: EngineInterface): Promise<View> {
  return read($, view)
}
export async function updateView($: EngineInterface, next: (was: View) => View): Promise<void> {
  await update($, view, was => (kept.view = next(was)))
}
export async function readUiLang($: EngineInterface): Promise<UiLang> {
  return read($, uiLang)
}
export async function updateUiLang($: EngineInterface, next: (was: UiLang) => UiLang): Promise<void> {
  await update($, uiLang, was => (kept.lang = next(was)))
}
export async function readCompacting($: EngineInterface): Promise<boolean> {
  return read($, compacting)
}
export async function updateCompacting($: EngineInterface, next: (was: boolean) => boolean): Promise<void> {
  await update($, compacting, next)
}
export async function readCompactions($: EngineInterface): Promise<Compactions> {
  return read($, compactions)
}
export async function updateCompactions($: EngineInterface, next: (was: Compactions) => Compactions): Promise<void> {
  await update($, compactions, next)
}
export async function readAutoCompact($: EngineInterface): Promise<AutoCompact> {
  return read($, autoCompact)
}
export async function updateAutoCompact($: EngineInterface, next: (was: AutoCompact) => AutoCompact): Promise<void> {
  await update($, autoCompact, was => (kept.auto = next(was)))
}
export async function readAutoAsk($: EngineInterface): Promise<AutoAsk | null> {
  return read($, autoAsk)
}
export async function updateAutoAsk($: EngineInterface, next: (was: AutoAsk | null) => AutoAsk | null): Promise<void> {
  await update($, autoAsk, next)
}
export async function readHold($: EngineInterface): Promise<Hold> {
  return read($, hold)
}
export async function updateHold($: EngineInterface, next: (was: Hold) => Hold): Promise<void> {
  await update($, hold, next)
}
export async function readOriginal($: EngineInterface): Promise<Original> {
  return read($, original)
}
export async function updateOriginal($: EngineInterface, next: (was: Original) => Original): Promise<void> {
  await update($, original, was => (kept.original = next(was)))
}
export async function readOthers($: EngineInterface): Promise<Others | null> {
  return read($, others)
}
export async function updateOthers($: EngineInterface, next: (was: Others | null) => Others | null): Promise<void> {
  await update($, others, next)
}
export async function readOpening($: EngineInterface): Promise<Opening> {
  return read($, opening)
}
export async function updateOpening($: EngineInterface, next: (was: Opening) => Opening): Promise<void> {
  await update($, opening, next)
}

/**
 * How a read of the figures may ask the usage service. 'no': never; 'due': if 2 minutes have passed app-wide;
 * 'open': a chat opening or reloading, if the last ask is over 20 s old; 'now': a press, unless backed off
 */
export type Ask = 'no' | 'due' | 'open' | 'now'

/** This process's own facts, one place for all the modules (a module's `let` cannot be written from another). */
export const proc = {
  lang: 'tr' as Lang,
  langSetting: 'tr' as LangSetting,
  /** what the band shows of the plan (userConfig `gorunum`): the weekly window by default */
  bandView: 'hafta' as BandView,
  /** userConfig `otoEsik`: the auto compact % where no person chose one; none by default */
  autoDefault: undefined as number | undefined,
  /** the copy that owns the band (sahip.ts); a second copy of the mod does nothing */
  isOwner: true,
  /** a main turn runs (from its events), and what the last draw said of it (a reload in the middle of a turn) */
  isBusy: false,
  isWorking: false,
  /** when something last happened in this chat: the background stretches from here */
  lastActiveAt: 0,
  /** the last draw had no figures to show (it said it was reading) */
  isDrawnBlank: false,
  /** the conversation was last swapped for a saved one (/resume), not for a new one (/clear) */
  isResumed: false,
  /** the chat whose settings are loaded */
  chat: undefined as string | undefined,
}

/** Says something happened in this chat: the background goes back to its own pace. */
export const touch = (now: number): void => {
  proc.lastActiveAt = now
}

export const isReplying = (): boolean => proc.isBusy || proc.isWorking

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
export function debug($: EngineInterface, text: string): void {
  $.ui.log(`kota-bandi: ${text}`, { to: 'debug' })
}

// when the session will not say its id: one of this process's own, never one shared by every chat
let ownId: string | undefined
export async function chatId($: EngineInterface): Promise<string> {
  try {
    return await $.session.id()
  } catch {
    ownId ??= `sohbet-${Math.random().toString(36).slice(2, 10)}`
    return ownId
  }
}
/** The chat as loaded, or as the session names it now. */
export async function thisChat($: EngineInterface): Promise<string> {
  return proc.chat ?? (await chatId($))
}

// the chat as other chats and Kadran know it: a hash of its id, never the id
let clientOf: { chat: string; name: string } | undefined
export async function client($: EngineInterface): Promise<string> {
  const chat = await thisChat($)
  if (clientOf?.chat === chat) return clientOf.name
  let h = 0x811c9dc5
  for (let i = 0; i < chat.length; i++) h = Math.imul(h ^ chat.charCodeAt(i), 0x01000193)
  clientOf = { chat, name: `kota-bandi-${(h >>> 0).toString(36)}` }
  return clientOf.name
}
