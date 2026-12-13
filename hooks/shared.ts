// Auto compact, shared by two mods that both offer it (kota-bandi and piksel-ofis):
// one setting per chat in a folder both read and write, and one runner. With both
// installed the chat compacts once, set from either; with either alone it still works.
// The folder holds small files only: `<chat>.json` (the setting) and `<mod>.alive`
// (when that mod last looked in), so two writers never edit the same file at once.
import type { EngineInterface } from 'claude-code'

import { DAY, healthOf, sweepIfDue, type Health, type SweepResult, type SweepRule } from './kaynak'

export type SharedAuto = { isOn: boolean; at: number; t: number }

/** A runner that has not looked in for this long is gone (uninstalled, disabled). */
const ALIVE_MS = 20_000
const FOLDER = 'claude-auto-compact'

let base: string | undefined

async function folder($: EngineInterface): Promise<string | undefined> {
  if (base) return base
  try {
    base = await locate($)
  } catch {
    base = undefined
  }

  return base
}

async function locate($: EngineInterface): Promise<string | undefined> {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))
  const config = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home ? `${home}/.claude` : undefined)
  base = config ? `${config.replace(/\\/g, '/')}/plugins/data/${FOLDER}` : undefined

  return base
}

const safe = (chat: string) => chat.replace(/[^\w.-]/g, '_').slice(0, 80)

export async function readShared($: EngineInterface, chat: string): Promise<SharedAuto | undefined> {
  const dir = await folder($)
  if (!dir) return undefined
  try {
    const v = JSON.parse(String(await $.fs.read(`${dir}/${safe(chat)}.json`))) as Partial<SharedAuto>
    if (typeof v.isOn !== 'boolean' || typeof v.at !== 'number') return undefined

    return { isOn: v.isOn, at: v.at, t: typeof v.t === 'number' ? v.t : 0 }
  } catch {
    return undefined
  }
}

export async function writeShared($: EngineInterface, chat: string, value: SharedAuto): Promise<void> {
  const dir = await folder($)
  if (!dir) return
  try {
    await $.fs.write(`${dir}/${safe(chat)}.json`, JSON.stringify(value))
  } catch {
    // this chat still has it
  }
}

// The limits' forecast, account wide (`kota-tahmin.json`): kota-bandi writes what it forecast, piksel-ofis reads it,
// so the two mods never tell two stories for one window. One small file, last writer wins (every chat sees one account).
export const FORECAST_FILE = 'kota-tahmin.json'

/** A file of the shared folder by name (`FORECAST_FILE`), or undefined. */
export async function readSharedFile($: EngineInterface, name: string): Promise<string | undefined> {
  const dir = await folder($)
  if (!dir) return undefined
  const text = await $.fs.read(`${dir}/${name}`).catch(() => undefined)

  return typeof text === 'string' ? text : undefined
}

export async function writeSharedFile($: EngineInterface, name: string, text: string): Promise<void> {
  const dir = await folder($)
  if (!dir) return
  await $.fs.write(`${dir}/${name}`, text).catch(() => undefined)
}

// The beat is per chat: another chat's band running says nothing of this one (a chat where the band is off,
// not the owner copy or not loaded would otherwise be left with nobody to run its auto compact).
const aliveFile = (dir: string, mod: string, chat?: string) => (chat ? `${dir}/${mod}.${safe(chat)}.alive` : `${dir}/${mod}.alive`)

/** Says this mod is here and running auto compact in this chat. */
export async function beat($: EngineInterface, mod: string, now: number, chat?: string): Promise<void> {
  const dir = await folder($)
  if (!dir) return
  try {
    await $.fs.write(aliveFile(dir, mod, chat), String(now))
  } catch {
    // the next beat tries again
  }
}

/** Whether another mod has looked in lately in this chat: that one runs auto compact here. */
export async function isAlive($: EngineInterface, mod: string, now: number, chat?: string): Promise<boolean> {
  const dir = await folder($)
  if (!dir) return false
  try {
    return now - Number(await $.fs.read(aliveFile(dir, mod, chat))) < ALIVE_MS
  } catch {
    return false
  }
}

// What the folder may keep. A chat's setting is a few bytes, but chats come and go: a setting not written for
// 30 days, or past the newest 100, goes; a beat file older than a day belongs to a chat or mod long gone (a live
// one is rewritten every few seconds). The folder's own mark (`.temizlik.json`) is no rule's: it stays.
export const SHARED_RULES: readonly SweepRule[] = [
  { match: /^[^.][\w.-]*\.alive$/, maxAgeMs: DAY, keep: 60 },
  { match: /^[^.][\w.-]*\.json$/, maxAgeMs: 30 * DAY, keep: 100 },
]

/**
 * The daily rotation of the shared folder, the same mark for both mods: whichever looks first sweeps. The calling
 * chat's own setting file is never swept (a chat open for weeks keeps what it set).
 */
export async function sweepShared($: EngineInterface, now: number, chat?: string): Promise<SweepResult | undefined> {
  const dir = await folder($)
  if (!dir) return undefined
  try {
    return await sweepIfDue($, dir, SHARED_RULES, now, DAY, new Set(chat ? [`${safe(chat)}.json`] : []))
  } catch {
    return undefined
  }
}

export async function sharedHealth($: EngineInterface): Promise<Health | undefined> {
  const dir = await folder($)

  return dir ? healthOf($, [dir]) : undefined
}
