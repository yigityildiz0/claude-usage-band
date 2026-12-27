export type Category = { name: string; tokens: number; kind: 'used' | 'free' | 'buffer' }
/**
 * One window of the plan: `five_hour`, `seven_day`, or `scoped:<model>` (a weekly counter of
 * one model, `label` its display name). `percentUsed` is 0-100.
 */
export type Limit = { kind: string; percentUsed: number; resetsAt?: string; label?: string }
/** the usual final %, the one-off % left out of the pace, and how many past windows the usual one rests on */
export type PaceOf = { typical: number; skip: number; n?: number }
/**
 * Cetvel's forecast of a window (EWMA of its samples): the pace in % of the window an
 * hour, the reset it was worked out for, and whether past its trial ('hazir') or still
 * 'deneysel'. Preferred over the band's own pace while the service answers.
 */
export type Ewma = {
  ratePerHour: number
  resetsAt: string
  isReady: boolean
  /** Kadran's own range of the use at reset (% of the window), when it gives one */
  range?: { p10?: number; p50?: number; p90?: number }
}
export type Snapshot = {
  /** the window the % is read against: the one Claude compacts in, as its own context bar reads it */
  window: number
  tokens: number
  percent: number
  total: number
  categories: Category[]
  limits: Limit[]
  /** when the limit figures were read */
  limitsAt?: number
  /** why the usage service last refused (structured error code), while it is backed off */
  limitsError?: string
  /** per window kind: the usual final % and the one-off % left out of the pace */
  pace?: Record<string, PaceOf>
  /** per window kind: Cetvel's EWMA pace, when it runs and has one for this window */
  ewma?: Record<string, Ewma>
  /** window kinds the plan does not have (Ultra: no 5 hour one): never drawn, never forecast */
  absent?: string[]
  /** a plan answer has been read (so a reading that is long old is worth saying is old) */
  hasPlan?: boolean
  /** the reading's age is not known (read from the session at load, unchanged since) */
  isAgeUnknown?: boolean
  /** the engine's own auto-compact threshold as a % of `window`, when it says one */
  engineAt?: number
  /** Claude's auto compact is off, as the breakdown said */
  isAutoOff?: boolean
  /** the model's own window, where Claude compacts in a smaller one (`window` is then that smaller one) */
  modelWindow?: number
  /** the context could not be read yet: said so, never drawn as an empty one */
  isContextMissing?: boolean
}

/** who started a compaction: Claude at its threshold, a person (the button, /compact), or another mod */
export type CompactedBy = 'claude' | 'elle' | 'mod'
/** the compactions heard since the chat opened: this conversation's last one, and how many subagents had their own */
export type Compactions = { last?: { at: number; by: CompactedBy; before?: number; after?: number }; agents: number }

/** how the band shows: the details, one row of gauges, a thin strip, or a small box in the corner */
export type Mode = 'detayli' | 'kisa' | 'serit' | 'kutu'
/** the mode, and the last open one the strip and the box return to */
export type View = { mode: Mode; last: 'detayli' | 'kisa' }

/** UI language resolved from userConfig / runtime override */
export type UiLang = 'tr' | 'en'

/** the original usage-quota mod: not there, turned on in the settings, or still loaded in an open chat */
export type Original = { state: 'none' | 'enabled' | 'live'; id: string }

/** whether a chat's first turn here has started (the reopened chat's one-off jump is measured from it) */
export type Opening = { chat: string; done: boolean }

/** one window of another platform from Cetvel */
export type OtherWindow = {
  key: string
  label: string
  percent: number
  left: number
  level: 0 | 1 | 2
  resetsAt?: number
}

/** one other platform from Cetvel: all active windows and its tightest summary */
export type OtherPlatform = {
  id: string
  name: string
  percent: number
  left: number
  window: string
  resetsAt?: number
  windows: OtherWindow[]
  isStale: boolean
  level: 0 | 1 | 2
}

declare module 'claude-code' {
  interface PluginState {
    'kota-bandi': {
      snapshot: Snapshot | null
      /** set once the mod has written its values for this conversation: missing, the engine started the state over */
      seat: string
      isOn: boolean
      view: View
      lang: UiLang
      isCompacting: boolean
      compactions: Compactions
      original: Original
      /** the other platforms Cetvel reads, while it runs */
      others: { others: OtherPlatform[]; isStale: boolean } | null
      opening: Opening
    }
  }
}
