// What the account's usage answer says about the plan, kept apart from the drawing:
// pure functions of the answer's body.
//
// The answer carries `limits[]` (kind `session` | `weekly_all` | `weekly_scoped`, with
// `percent`, `resets_at`, `scope.model.display_name`, `severity`, `is_active`) and, as
// before, `five_hour` / `seven_day` and a `seven_day_<model>` per model counter. The plan's
// shape and the model counters are read from `limits[]` first; the older keys are the
// way back when it is missing. Ultra has no 5 hour window: its answer has no `session`
// entry (and `five_hour` null or missing), and the band then never draws or forecasts one.
import type { Limit } from '../types'

export const SCOPED = 'scoped:'
export const isScoped = (kind: string): boolean => kind.startsWith(SCOPED)
export const scopedKind = (name: string): string => `${SCOPED}${name}`
export const scopeName = (kind: string): string => (isScoped(kind) ? kind.slice(SCOPED.length) : '')

/**
 * What the band shows of the plan (userConfig `gorunum`):
 * hafta = the weekly window (default); hafta-model = weekly + a model's own weekly counter;
 * hepsi = every window the plan has (5 hour/session when the plan has one); baglam = context only.
 * The context fill is always drawn; the forecasts and early warnings follow what is shown.
 */
export type BandView = 'hafta' | 'hafta-model' | 'hepsi' | 'baglam'
export const VIEWS: readonly BandView[] = ['hafta', 'hafta-model', 'hepsi', 'baglam']
export function parseView(raw: unknown): BandView {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return (VIEWS as readonly string[]).includes(s) ? (s as BandView) : 'hafta'
}
/** Whether a window (`five_hour`, `seven_day`, a `scoped:<model>`) is drawn in this view. */
export function isShown(kind: string, view: BandView): boolean {
  if (view === 'hepsi') return true
  if (view === 'baglam') return false
  if (kind === 'seven_day') return true
  return view === 'hafta-model' && isScoped(kind)
}

/** The two base windows every plan could have. */
export const BASE_KINDS = ['five_hour', 'seven_day'] as const

export type PlanReading = {
  limits: Limit[]
  /** base window kinds this plan does not have */
  absent: string[]
  /** the answer's `limits[]` and `extra_usage` as they came (credentials stripped), for Kadran */
  raw: { limits?: unknown[]; extra_usage?: unknown }
  /** key names and types only, never a value */
  shape: Record<string, unknown>
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const isoOf = (v: unknown): string | undefined => {
  const s = text(v)
  return s && Number.isFinite(Date.parse(s)) ? s : undefined
}
const round1 = (n: number) => Math.max(0, Math.round(n * 10) / 10)

/** A model's name for a counter key: "opus" -> "Opus", "sonnet_4_5" -> "Sonnet 4 5". */
function nameFromKey(rest: string): string {
  return rest
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

// a counter the answer carries that is no model's (an app grant, a workspace pool)
const NOT_A_MODEL = /oauth|cowork|app|workspace|total|extra/i

function scopeOf(entry: Obj): string | undefined {
  const scope = isObj(entry.scope) ? entry.scope : undefined
  const model = scope && isObj(scope.model) ? scope.model : undefined
  return text(model?.display_name) ?? text(model?.name) ?? text(scope?.display_name) ?? text(scope?.name) ?? text(entry.display_name) ?? text(entry.group)
}

const shortName = (n: string) => (n.length > 14 ? `${n.slice(0, 13)}…` : n)

/** The plan's windows from an answer's body; undefined when it holds none. */
export function readPlan(body: unknown): PlanReading | undefined {
  if (!isObj(body)) return undefined
  const found = new Map<string, Limit>()
  const add = (kind: string, used: number | undefined, resetsAt: string | undefined, label?: string) => {
    if (used === undefined) return
    const next: Limit = { kind, percentUsed: round1(used), ...(resetsAt ? { resetsAt } : {}), ...(label ? { label } : {}) }
    const was = found.get(kind)
    if (!was || next.percentUsed > was.percentUsed) found.set(kind, next)
  }

  // limits[] first: the plan's shape and the model counters
  const list = Array.isArray(body.limits) ? body.limits.filter(isObj) : []
  let isBaseFromList = false
  for (const entry of list) {
    const used = num(entry.percent) ?? num(entry.utilization)
    const at = isoOf(entry.resets_at)
    const kind = text(entry.kind)
    if (kind === 'session') {
      add('five_hour', used, at)
      if (used !== undefined) isBaseFromList = true
    } else if (kind === 'weekly_all') {
      add('seven_day', used, at)
      if (used !== undefined) isBaseFromList = true
    } else if (kind === 'weekly_scoped') {
      const name = scopeOf(entry)
      if (name && !NOT_A_MODEL.test(name)) add(scopedKind(shortName(name)), used, at, shortName(name))
    }
  }
  // the older keys: the base windows when limits[] gave none, and the model counters when it gave none
  if (!isBaseFromList) {
    for (const [key, kind] of [['five_hour', 'five_hour'], ['seven_day', 'seven_day']] as const) {
      const w = body[key]
      if (isObj(w)) add(kind, num(w.utilization) ?? num(w.percent), isoOf(w.resets_at))
    }
  }
  const hasScopedFromList = [...found.keys()].some(isScoped)
  if (!hasScopedFromList) {
    for (const [key, w] of Object.entries(body)) {
      const m = /^seven_day_(.+)$/.exec(key)
      if (!m || !isObj(w) || NOT_A_MODEL.test(m[1]!)) continue
      const name = shortName(nameFromKey(m[1]!))
      add(scopedKind(name), num(w.utilization) ?? num(w.percent), isoOf(w.resets_at), name)
    }
  }
  if (found.size === 0) return undefined

  const order = (l: Limit) => (l.kind === 'five_hour' ? 0 : l.kind === 'seven_day' ? 1 : 2)
  const limits = [...found.values()].sort((a, b) => order(a) - order(b) || a.kind.localeCompare(b.kind))
  const absent = BASE_KINDS.filter(kind => !found.has(kind))
  // never every base window: an answer with only model counters says nothing of the plan's shape
  const base = BASE_KINDS.filter(kind => found.has(kind))
  return {
    limits,
    absent: base.length === 0 ? [] : [...absent],
    raw: {
      ...(list.length > 0 ? { limits: sanitize(list) as unknown[] } : {}),
      ...(isObj(body.extra_usage) ? { extra_usage: sanitize(body.extra_usage) } : {}),
    },
    shape: shapeOf(body, list),
  }
}

const SECRET = /token|secret|jeton|authorization|password|passwd|cookie|credential|bearer|api[_-]?key/i

/** Plain data only, bounded, credentials left out: what goes to the local service as it came. */
export function sanitize(v: unknown, depth = 0): unknown {
  if (v === null || typeof v === 'boolean') return v
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string') return v.length > 200 ? v.slice(0, 200) : v
  if (depth >= 5) return null
  if (Array.isArray(v)) return v.slice(0, 32).map(x => sanitize(x, depth + 1))
  if (isObj(v)) {
    const out: Obj = {}
    for (const [k, x] of Object.entries(v).slice(0, 48)) {
      if (SECRET.test(k)) continue
      out[k] = sanitize(x, depth + 1)
    }
    return out
  }
  return null
}

const typeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)

/** The answer's key names and the types behind them: no value, no token. */
function shapeOf(body: Obj, list: Obj[]): Record<string, unknown> {
  const top: Record<string, string> = {}
  for (const [k, v] of Object.entries(body)) top[k] = typeOf(v)
  const entry: Record<string, string> = {}
  const scope: Record<string, string> = {}
  const kinds = new Set<string>()
  for (const e of list) {
    for (const [k, v] of Object.entries(e)) {
      if (!(k in entry) || entry[k] === 'null') entry[k] = typeOf(v)
    }
    if (typeof e.kind === 'string' && /^[a-z_]{1,24}$/.test(e.kind)) kinds.add(e.kind)
    if (isObj(e.scope)) for (const [k, v] of Object.entries(e.scope)) scope[k] = typeOf(v)
  }
  return {
    // five_hour "yok" (key missing) or "null": which one an Ultra answer is
    five_hour: !('five_hour' in body) ? 'yok' : body.five_hour === null ? 'null' : typeOf(body.five_hour),
    ust_anahtarlar: top,
    limits_ogesi: entry,
    limits_kapsam: scope,
    limits_turleri: [...kinds].sort(),
  }
}
