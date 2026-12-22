// The folder two mods meet in: the band leaves its limits forecast there for piksel-ofis, and keeps the folder small.
//
// Up to 0.10 the two also shared one auto compact setting per chat here (`<chat>.json`) and beats (`<mod>.alive`).
// The office no longer compacts anything, so the band is the only owner: it neither reads nor writes those files.
// What is left of them is swept by age like the rest.
import type { EngineInterface } from 'claude-code'

import { DAY, sweepIfDue, type SweepResult, type SweepRule } from './kaynak'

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

// The limits' forecast, account wide (`kota-tahmin.json`): kota-bandi writes what it forecast, piksel-ofis reads it,
// so the two mods never tell two stories for one window. One small file, last writer wins (every chat sees one account).
export const FORECAST_FILE = 'kota-tahmin.json'

export async function writeSharedFile($: EngineInterface, name: string, text: string): Promise<void> {
  const dir = await folder($)
  if (!dir) return
  await $.fs.write(`${dir}/${name}`, text).catch(() => undefined)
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
