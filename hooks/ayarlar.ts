// The band's settings: the language, the view, what an older mod kept, and whether that mod is
// still here. Every one is kept for all chats with the time it was set, so a newer choice always wins.
import type { EngineInterface } from 'claude-code'

import type { Mode, Original, View } from '../types'
import { within } from './cetvel'
import { parseLangSetting, resolveLang, stringsOf, type Lang, type LangSetting } from './dil'
import { debug, messageOf, proc, readOriginal, readUiLang, readView, updateOriginal, updateUiLang, updateView } from './durum'
import { configDir, get as keepGet, set as keepSet } from './kalici'

// Language preference: driven by userConfig (`dil`: 'tr' | 'en' | 'otomatik'),
// with optional live override via `/kota dil ...`, synced across chats by timestamp.
type LangPrefRecord = { setting: LangSetting; base: LangSetting; t: number }
let langSeen = 0

function langPrefOf(v: unknown): LangPrefRecord | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const r = v as Partial<LangPrefRecord>
  const setting = parseLangSetting(r.setting)
  const base = parseLangSetting(r.base)
  if (!setting || !base || typeof r.t !== 'number' || !Number.isFinite(r.t)) return undefined
  return { setting, base, t: r.t }
}

let isLangSet = false
async function applyLang($: EngineInterface, setting: LangSetting): Promise<Lang> {
  isLangSet = true
  const next = await resolveLang($, setting)
  proc.lang = next
  const cur = await readUiLang($)
  if (cur !== next) await updateUiLang($, () => next)
  return next
}

/** The option's language, where nothing has set one yet. */
export async function ensureLang($: EngineInterface): Promise<void> {
  if (!isLangSet) await applyLang($, proc.langSetting)
}

async function syncLang($: EngineInterface): Promise<void> {
  const rec = langPrefOf(await keepGet($, 'langPref'))
  if (!rec || rec.base !== proc.langSetting || rec.t <= langSeen) return
  langSeen = rec.t
  await applyLang($, rec.setting)
}

export async function setLangPref($: EngineInterface, setting: LangSetting): Promise<Lang> {
  const t = Math.max(await $.clock.now(), langSeen + 1)
  langSeen = t
  await keepSet($, 'langPref', { setting, base: proc.langSetting, t })
  return applyLang($, setting)
}

/** The language this chat opens in: the live choice while it still answers the same option, else the option. */
export async function loadLang($: EngineInterface): Promise<void> {
  const stored = langPrefOf(await keepGet($, 'langPref'))
  const isLive = stored !== undefined && stored.base === proc.langSetting
  langSeen = isLive ? stored.t : 0
  await applyLang($, isLive ? stored.setting : proc.langSetting)
}


// The band's settings kept by the older usage-quota mod are copied once, where this one has no value yet. Read only:
// nothing here turns that mod on or off, or touches its files.
const OLD_STORE = 'usage-quota_claude-code-usage-quota-mod-'
const MIGRATED_KEYS = /^(pace|limits|planLimits|calib)$/
export async function migrateStore($: EngineInterface): Promise<void> {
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
    debug($, `eski ayarlar kopyalanamadı: ${messageOf(error)}`)
  }
  await keepSet($, 'migrated', true)
}

// The band's mode (detayli, kisa, serit, kutu) is one setting for every chat, kept with
// the time it was set. Each chat looks every few seconds and takes a setting only when it is
// newer than any it has seen or made: a press is never undone by an older (or failed)
// read, which is what reopened the band by itself when the store could not be written.
type ViewRecord = View & { t: number }
let viewSeen = 0
let isViewMigrated = false
let viewQueue: Promise<void> = Promise.resolve()

function parseStoredMode(raw: unknown): Mode | undefined {
  if (raw === 'detayli' || raw === 'kisa' || raw === 'serit' || raw === 'kutu') return raw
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

export async function syncView($: EngineInterface): Promise<void> {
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
    const cur = await readView($)
    if (cur.mode !== record.mode || cur.last !== record.last) {
      await updateView($, () => ({ mode: record!.mode, last: record!.last }))
    }
  }
  await syncLang($)
}

/**
 * Changes the view at once. No press waits for the store's write of the one before: it takes about 90 ms (the engine locks the file all
 * the chats share, and longer with several at it), while the app shows a button as busy after 100 ms.
 */
export function setMode($: EngineInterface, mode: Mode): Promise<void> {
  viewQueue = viewQueue.catch(() => undefined).then(async () => {
    const was = await readView($)
    const last: 'detayli' | 'kisa' = mode === 'serit' || mode === 'kutu' ? (was.last === 'kisa' ? 'kisa' : 'detayli') : mode
    const t = Math.max(await $.clock.now(), viewSeen + 1)
    // seen first: a look already under way finds it older and leaves it
    viewSeen = t
    await updateView($, () => ({ mode, last }))
    viewToKeep = { mode, last, t }
  })
  // (who awaits this waits for the write too; the next press waits for the view alone)
  return viewQueue.then(() => keepView($))
}

// One write at a time, and only the newest choice: presses in a row never line up behind the disk
const KEEP_MAX_MS = 10_000
let viewToKeep: ViewRecord | undefined
let isKeepingView = false
async function keepView($: EngineInterface): Promise<void> {
  if (isKeepingView) return
  isKeepingView = true
  try {
    while (viewToKeep) {
      const record = viewToKeep
      viewToKeep = undefined
      // one that never answers is given up, and the next choice is written
      await within($, keepSet($, 'view', record), KEEP_MAX_MS).catch(error => debug($, `görünüm kaydı: ${messageOf(error)}`))
    }
  } finally {
    isKeepingView = false
  }
}

/** A fresh start of the mod in this chat: what the store holds is taken again. */
export function resetView(): void {
  viewSeen = 0
  isViewMigrated = false
}

// The original usage-quota mod beside this one draws a second band and runs its own
// auto compact and plan questions. Looked for once a
// minute: on in the settings, or (off there, but still loaded in a chat opened before)
// its store written in the last 10 minutes. Only read: the band never turns it off itself.
const ORIGINAL_LIVE_MS = 10 * 60_000
const ORIGINAL_ID = 'usage-quota@claude-code-usage-quota-mod'
export async function checkOriginal($: EngineInterface): Promise<void> {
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
  const was = await readOriginal($)
  if (was.state !== next.state || was.id !== next.id) await updateOriginal($, () => next)
}

/** The one line that says so, with how to remove it. */
export function originalLine(o: Original, lang: Lang): string | undefined {
  if (o.state === 'none') return undefined
  const id = o.id || ORIGINAL_ID
  const t = stringsOf(lang)
  return o.state === 'enabled' ? t.originalEnabled(id) : t.originalLive(id)
}
