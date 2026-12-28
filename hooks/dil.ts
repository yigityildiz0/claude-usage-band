// All user-visible strings (Turkish and English) and language resolution in one place.
// The local default is Turkish ('tr'); plugin userConfig (`dil`: 'tr' | 'en' | 'otomatik')
// picks the language, and 'otomatik' follows Claude Code's language setting or the system locale.
import type { EngineInterface } from 'claude-code'

import type { CompactedBy, Mode } from '../types'

export type Lang = 'tr' | 'en'
export type LangSetting = 'tr' | 'en' | 'otomatik'

// a space a wrap never breaks at
export const NB = '\u00a0'
export const whole = (s: string) => s.replace(/ /g, NB)

/** Normalizes a userConfig value or /kota dil argument into a LangSetting, or undefined if invalid. */
export function parseLangSetting(raw: unknown): LangSetting | undefined {
  if (typeof raw !== 'string') return undefined
  const v = raw.trim().toLocaleLowerCase('en-US')
  if (v === 'tr' || v === 'turkish' || v === 'türkçe' || v === 'turkce') return 'tr'
  if (v === 'en' || v === 'english' || v === 'ingilizce') return 'en'
  if (v === 'otomatik' || v === 'auto' || v === 'system' || v === 'sistem') return 'otomatik'
  return undefined
}

/** Detects 'tr' vs 'en' from a locale or language name string (e.g. "tr-TR", "Turkish", "en_US.UTF-8"). */
export function langFromLocale(raw: unknown): Lang | undefined {
  if (typeof raw !== 'string') return undefined
  const v = raw.trim().toLocaleLowerCase('en-US')
  if (!v || v === 'c' || v === 'posix') return undefined
  if (v === 'tr' || v.startsWith('tr-') || v.startsWith('tr_') || v.includes('turkish') || v.includes('türkçe') || v.includes('turkce')) {
    return 'tr'
  }
  if (v === 'en' || v.startsWith('en-') || v.startsWith('en_') || v.includes('english')) {
    return 'en'
  }
  // another explicit non-Turkish locale falls back to English
  if (/^[a-z]{2}([-_][a-z0-9]+)*(\..*)?$/i.test(v)) return 'en'
  return undefined
}

/**
 * Resolves the active UI language from the configured setting:
 * - 'tr' / 'en': used directly.
 * - 'otomatik': checks Claude Code's `language` setting, then LC_ALL / LC_MESSAGES / LANG,
 *   then the JS runtime Intl locale, falling back to 'en' on non-Turkish systems.
 */
export async function resolveLang($: EngineInterface, setting: LangSetting): Promise<Lang> {
  if (setting === 'tr' || setting === 'en') return setting
  try {
    const rawLang = await $.settings.read({ key: 'language' })
    const claudeLang =
      rawLang && typeof rawLang === 'object' && 'language' in (rawLang as Record<string, unknown>)
        ? (rawLang as Record<string, unknown>).language
        : rawLang
    const fromSettings = langFromLocale(claudeLang)
    if (fromSettings) return fromSettings
  } catch {
    // settings unavailable: continue to env/runtime
  }
  try {
    const fromLcAll = langFromLocale(await $.env.get('LC_ALL'))
    if (fromLcAll) return fromLcAll
    const fromLcMsg = langFromLocale(await $.env.get('LC_MESSAGES'))
    if (fromLcMsg) return fromLcMsg
    const fromLang = langFromLocale(await $.env.get('LANG'))
    if (fromLang) return fromLang
  } catch {
    // env unavailable
  }
  try {
    const intl = Intl.DateTimeFormat().resolvedOptions().locale
    const fromIntl = langFromLocale(intl)
    if (fromIntl) return fromIntl
  } catch {
    // Intl unavailable
  }
  return 'en'
}

export function localeTag(lang: Lang): string {
  return lang === 'tr' ? 'tr-TR' : 'en-US'
}

/** Formats a percentage in the language's convention: TR `%63`, EN `63%`. */
export function fmtPct(n: number, lang: Lang): string {
  const v = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
  return lang === 'tr' ? `%${v}` : `${v}%`
}

/** Formats the used share, the one way the band counts: TR `%63 doldu`, EN `63% used`. */
export function fmtUsed(n: number, lang: Lang): string {
  return lang === 'tr' ? `${fmtPct(n, lang)} doldu` : `${fmtPct(n, lang)} used`
}

/** A model counter's name from a scoped window kind (`scoped:Fable`), else undefined. */
export const scopedName = (kind: string): string | undefined => (kind.startsWith('scoped:') ? kind.slice('scoped:'.length) : undefined)

/** Formats a structured usage-service error code in the active language. */
export function formatLimitError(code: string, lang: Lang): string {
  if (code === 'timeout') return lang === 'tr' ? 'zaman aşımı' : 'timed out'
  if (code === 'offline') return lang === 'tr' ? 'bağlantı kurulamadı' : 'offline'
  if (code === 'rate_limited') return lang === 'tr' ? 'reddedildi (429)' : 'rate limited (429)'
  if (code === 'bad_response') return lang === 'tr' ? 'geçersiz yanıt' : 'invalid response'
  if (code === 'no_limits') return lang === 'tr' ? 'yanıtta limit yok' : 'no limits in response'
  if (code === 'unknown') return lang === 'tr' ? 'okunamadı' : 'unavailable'
  if (code.startsWith('http:')) {
    const status = code.slice('http:'.length)
    return lang === 'tr' ? `başarısız (${status})` : `failed (${status})`
  }
  // legacy Turkish strings kept in an older store record
  if (lang === 'en') {
    if (code === 'zaman aşımı') return 'timed out'
    if (code === 'bağlantı kurulamadı') return 'offline'
    if (code === 'reddedildi (429)') return 'rate limited (429)'
    if (code === 'geçersiz yanıt') return 'invalid response'
    if (code === 'yanıtta limit yok') return 'no limits in response'
    if (code === 'okunamadı') return 'unavailable'
    const m = /^başarısız \((\d+)\)$/.exec(code)
    if (m) return `failed (${m[1]})`
  }
  return code
}

/** The four icon buttons; `open` and `fold` are the same one, in the short and the detailed view. */
export type Control = 'compact' | 'compacting' | 'open' | 'fold' | 'strip' | 'box'

// Turkish: a clock's "at" follows how its last word is read (10:15 on beş -> 10:15'te, 16:00 on altı -> 16:00'da)
const AT_UNIT = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da']
const AT_TEN = ['da', 'da', 'de', 'da', 'ta', 'de']
export function trAt(clock: string): string {
  const m = /(\d\d):(\d\d)$/.exec(clock)
  if (!m) return clock
  const n = Number(m[2]) || Number(m[1])
  return `${clock}'${n % 10 === 0 ? AT_TEN[n / 10] : AT_UNIT[n % 10]}`
}
const upper = (s: string, lang: Lang) => s.charAt(0).toLocaleUpperCase(localeTag(lang)) + s.slice(1)

export type Strings = {
  // Command registration & replies
  cmdDescription: string
  cmdHint: string
  cmdUsage: string
  cmdModeSet: (mode: Mode) => string
  /** after `/kota 5h` or `/kota ultra` */
  cmdWindowsSet: (windows: string) => string
  cmdWindowsByHand: (windows: string) => string
  cmdLangSet: (setting: LangSetting, active: Lang) => string
  cmdBandOn: string
  cmdBandOff: string
  modeName: Record<Mode, string>
  langName: Record<LangSetting, string>

  // Controls: the word beside the icon (detailed view), and what it does (the hint, and the name a screen reader says)
  btnWord: Record<Control, string>
  btnTip: Record<Control, string>
  openBand: (summary: string) => string
  openDetails: (summary: string) => string

  // Sections & labels
  contextTitle: string
  // where Claude compacts by itself, and the room left until then
  roomNext: string
  roomOff: string
  roomFree: (left: string) => string
  tipNext: string
  alertNear: (left: string) => string
  rowCompacts: string
  rowFree: string
  compactsAt: (at: string, left: string) => string
  compactsLeft: (left: string) => string
  compactsPast: (at: string) => string
  compactsNext: string
  contextGroups: Record<string, string>
  noLimitsYet: string
  loading: string
  quotaUnavailable: string
  staleWithAge: (err: string, ageText: string) => string
  staleNoData: (err: string) => string
  staleCompact: (ageText: string) => string
  staleOld: (ageText: string) => string

  // Windows
  windowLabel: (kind: string) => string
  windowShortLabel: (kind: string) => string
  windowTinyLabel: (kind: string) => string
  windowAdj: (kind: string) => string
  cetvelWindowLabel: (key: string) => string
  cetvelCellTag: (key: string) => string | undefined

  // Forecast: the one phrase of the plan (`kind` where the band shows more than one window), and the detailed rows
  headlineHit: (kind: string | undefined, clock: string) => string
  headlineOut: (kind: string | undefined, clock: string, isRough: boolean) => string
  headlineNear: (kind: string | undefined) => string
  headlineWatch: string
  headlineOk: string
  tipLeft: (leftPct: number) => string
  startsNext: string
  rowLeft: string
  rowReset: string
  rowPace: string
  paceHit: string
  paceOut: (clock: string, isRough: boolean) => string
  paceOk: (endUsedPct: number, isRough: boolean) => string

  modelWindow: (tokens: string) => string
  rowLast: string
  rowAgents: string
  compactedBy: Record<CompactedBy, string>
  compactedAgents: (n: number) => string

  earlyToast: (adj: string, runOut: string, reset: string) => string

  // Time words
  today: string
  tomorrow: string
  nextWeek: (weekday: string, clock: string) => string
  lessThanMin: string
  lessThanMinSpaced: string
  unitDay: string
  unitHour: string
  unitMin: string

  // Other platforms (Cetvel / Burette)
  otherTitle: string
  otherUsedCue: string
  otherLead: string
  otherStaleNote: string
  otherColPlatform: string
  otherColShort: string
  otherColWeekly: string
  otherColReset: string
  otherExhausted: string

  // Strip / summary / warnings / toasts
  twoBandsShort: string
  originalEnabled: (id: string) => string
  originalLive: (id: string) => string
  storeBrokenToast: string
  storeMendedToast: string
  contextMissing: string
  cmdFailed: string
  compactBusyToast: string
  compactFailedToast: string
  statusReadError: string
  barAltContext: (pct: number) => string
  barAltLimit: (label: string, usedPct: number) => string
}

const TR: Strings = {
  cmdDescription: 'Kota bandını açar/kapatır; görünüm (ayrıntılı, kısa, şerit, kutu) veya dil (tr, en, otomatik) seçer',
  cmdHint: '[ayrıntılı|kısa|şerit|kutu|aç|kapat|dil tr|en|otomatik]',
  cmdUsage: 'Kullanım: /kota (aç/kapat), /kota ayrıntılı, /kota kısa, /kota şerit, /kota kutu, /kota 5h (5 saatlik planlar), /kota ultra (yalnız haftalık) veya /kota dil tr|en|otomatik',
  cmdModeSet: m => `Kota bandı: ${TR.modeName[m]} görünüm.`,
  cmdWindowsByHand: w => `Ayar buradan yazılamadı. /plugin menüsünde kota-bandi ayarlarında gorunum değerini ${w} yap.`,
  cmdWindowsSet: w => (w === 'hepsi' ? 'Bant artık 5 saatlik ve haftalık kullanımı gösteriyor.' : 'Bant artık yalnız haftalık kullanımı gösteriyor.'),
  cmdLangSet: (setting, active) =>
    setting === 'otomatik'
      ? `Kota bandı dili: otomatik (${active === 'tr' ? 'Türkçe' : 'İngilizce'}).`
      : `Kota bandı dili: ${TR.langName[setting]}.`,
  cmdBandOn: 'Kota bandı açık.',
  cmdBandOff: 'Kota bandı kapalı. Geri getirmek için /kota yazın.',
  modeName: { detayli: 'ayrıntılı', kisa: 'kısa', serit: 'şerit', kutu: 'kutu' },
  langName: { tr: 'Türkçe', en: 'İngilizce', otomatik: 'otomatik' },

  btnWord: { compact: 'Sıkıştır', compacting: 'Sıkıştırılıyor…', open: 'Ayrıntı', fold: 'Kısa', strip: 'Şerit', box: 'Kutu' },
  btnTip: {
    compact: 'Sohbeti şimdi sıkıştır',
    compacting: 'Sıkıştırılıyor…',
    open: 'Ayrıntıları aç',
    fold: 'Kısa görünüme dön',
    strip: 'Şerit yap: tek ince satır',
    box: 'Kutu yap: köşede küçük bir özet',
  },
  openBand: summary => `Kota bandını aç. ${summary}`,
  openDetails: summary => `${summary}. Ayrıntıları aç`,

  contextTitle: 'Bağlam',
  roomNext: 'sırada',
  roomOff: 'kapalı',
  roomFree: left => `${left} boş`,
  tipNext: 'Sıradaki yanıtta sıkıştırılır',
  alertNear: left => `Sıkıştırmaya ${left} kaldı`,
  rowCompacts: 'Sıkıştırma',
  rowFree: 'Boş yer',
  compactsAt: (at, left) => `${at} · ${left} yer var`,
  compactsLeft: left => `${left} yer var`,
  compactsPast: at => `${at} aşıldı · sıradaki yanıtta`,
  compactsNext: 'sıradaki yanıtta',
  contextGroups: { Messages: 'Mesajlar', Tools: 'Araçlar', Other: 'Diğer' },
  noLimitsYet: 'Kullanım limitleri henüz gelmedi; gelince burada görünür.',
  loading: 'Kota okunuyor…',
  quotaUnavailable: 'Kota okunamadı',
  staleWithAge: (err, age) => `kota okunamadı (${err}) · veriler ${age} önceki`,
  staleNoData: err => `kota okunamadı (${err})`,
  staleCompact: age => `${age} önceki veri`,
  staleOld: age => `veriler yenilenemedi · son okuma ${age} önce`,

  windowLabel: k => (k === 'five_hour' ? '5 Saat' : k === 'seven_day' ? 'Haftalık' : scopedName(k) ? `Haftalık · ${scopedName(k)}` : k),
  windowShortLabel: k => (k === 'five_hour' ? '5 Saat' : k === 'seven_day' ? 'Hafta' : scopedName(k) ? `Hafta · ${scopedName(k)}` : k),
  windowTinyLabel: k => (k === 'five_hour' ? '5s' : k === 'seven_day' ? 'Hf' : scopedName(k) ? `Hf·${scopedName(k)}` : k),
  windowAdj: k => (k === 'five_hour' ? '5 saatlik' : k === 'seven_day' ? 'haftalık' : scopedName(k) ? `haftalık ${scopedName(k)}` : k),
  cetvelWindowLabel: k =>
    ({ '5dk': '5 dk', '5s': '5 sa', gun: 'gün', hafta: 'hafta', ay: 'ay' } as Record<string, string>)[k] ?? k,
  cetvelCellTag: k => (k === '5s' || k === 'hafta' ? undefined : ({ '5dk': '5 dk', gun: 'günlük', ay: 'aylık' } as Record<string, string>)[k]),

  headlineHit: (k, clock) => `${k ? `${upper(TR.windowAdj(k), 'tr')} kota` : 'Kota'} doldu · ${trAt(clock)} yenilenir`,
  headlineOut: (k, clock, rough) => `${k ? `${upper(TR.windowAdj(k), 'tr')} kota ${clock}` : upper(clock, 'tr')}`.replace(/\d\d:\d\d$/, c => (rough ? `${c} gibi` : trAt(c))) + ' biter',
  headlineNear: k => `${k ? `${upper(TR.windowAdj(k), 'tr')} kota` : 'Kota'} dolmak üzere`,
  headlineWatch: 'Az kaldı ama bu hızla yeter',
  headlineOk: 'Kota bu hızla yeter',
  tipLeft: left => `%${left} kaldı`,
  startsNext: 'sonraki mesajla başlar',
  rowLeft: 'Kalan',
  rowReset: 'Yenilenme',
  rowPace: 'Bu hızla',
  paceHit: 'doldu',
  paceOut: (clock, rough) => `${rough ? `${whole(clock)} gibi` : trAt(whole(clock))} biter`,
  paceOk: (end, rough) => `yeter · dönem sonu ~%${end}${rough ? ' (tahmini)' : ''}`,

  modelWindow: tok => `model ${tok}`,
  rowLast: 'Son sıkıştırma',
  rowAgents: 'Alt ajanlar',
  compactedBy: { claude: 'Claude', elle: 'elle', mod: 'başka mod' },
  compactedAgents: n => `${n} sıkıştırma`,

  earlyToast: (adj, runOut, reset) =>
    `Erken bitiş uyarısı: bu hızla ${adj} limit ${runOut} civarı dolar; sıfırlanma ${reset}.`,

  today: 'bugün',
  tomorrow: 'yarın',
  nextWeek: (wd, clk) => `haftaya ${wd} ${clk}`,
  lessThanMin: '<1dk',
  lessThanMinSpaced: '<1 dk',
  unitDay: 'g',
  unitHour: 'sa',
  unitMin: 'dk',

  otherTitle: 'Diğer platformlar',
  otherUsedCue: '· dolu',
  otherLead: 'Diğer (dolu):',
  otherStaleNote: '(Kadran yanıt vermiyor)',
  otherColPlatform: 'Platform',
  otherColShort: '5 saat dolu',
  otherColWeekly: 'Haftalık dolu',
  otherColReset: 'Sıfırlama',
  otherExhausted: 'tükendi',

  twoBandsShort: '2 kota bandı açık',
  originalEnabled: id =>
    `İki kota bandı açık: özgün usage-quota modunu kapatın. Kalıcı yol: terminalde "claude plugin uninstall ${id}", sonra açık sohbetlerde /reload-plugins.`,
  originalLive: id =>
    `İki kota bandı açık: özgün usage-quota ayarda kapalı ama açık bir sohbette hâlâ yüklü. Açık sohbetlerde /reload-plugins yapın; kalıcı için terminalde "claude plugin uninstall ${id}".`,
  storeBrokenToast:
    'Kota bandı: ayar deposu bozuk; ayarlar yedek dosyalarda tutuluyor (plugins/data/kota-bandi). Onarım için README\'deki "Ayar deposu bozulursa" adımına bakın.',
  storeMendedToast: 'Kota bandı: ayar deposu bozulmuştu; onarıldı, yedekteki ayarlar geri yüklendi.',
  contextMissing: 'henüz okunamadı',
  cmdFailed: 'Kota bandı bu komutu şu an yanıtlayamadı; birkaç saniye sonra yeniden deneyin.',
  compactBusyToast: 'Sıkıştırma başlatılamadı: yanıt sürüyor. Yanıt bitince yeniden deneyin.',
  compactFailedToast: 'Sıkıştırma başlatılamadı. Birkaç saniye sonra yeniden deneyin.',
  statusReadError: 'kota-bandi: kullanım okunamadı, birkaç saniye içinde yeniden denenecek',
  barAltContext: pct => `Bağlam %${pct} doldu`,
  barAltLimit: (label, usedPct) => `${label} %${usedPct} doldu`,
}

const EN: Strings = {
  cmdDescription: 'Toggle the usage band, pick a view (detailed, short, strip, box), or set language (tr, en, auto)',
  cmdHint: '[detailed|short|strip|box|on|off|lang tr|en|auto]',
  cmdUsage: 'Usage: /kota (toggle), /kota detailed, /kota short, /kota strip, /kota box, /kota 5h (plans with a 5-hour limit), /kota ultra (weekly only), or /kota lang tr|en|auto',
  cmdModeSet: m => `Usage band: ${EN.modeName[m]} view.`,
  cmdWindowsByHand: w => `The setting could not be written from here. In the /plugin menu, set gorunum of kota-bandi to ${w}.`,
  cmdWindowsSet: w => (w === 'hepsi' ? 'The band now shows the 5-hour and the weekly use.' : 'The band now shows the weekly use only.'),
  cmdLangSet: (setting, active) =>
    setting === 'otomatik'
      ? `Usage band language: auto (${active === 'tr' ? 'Turkish' : 'English'}).`
      : `Usage band language: ${EN.langName[setting]}.`,
  cmdBandOn: 'Usage band shown.',
  cmdBandOff: 'Usage band hidden. Run /kota to show it again.',
  modeName: { detayli: 'detailed', kisa: 'short', serit: 'strip', kutu: 'box' },
  langName: { tr: 'Turkish', en: 'English', otomatik: 'auto' },

  btnWord: { compact: 'Compact', compacting: 'Compacting…', open: 'Details', fold: 'Short', strip: 'Strip', box: 'Box' },
  btnTip: {
    compact: 'Compact this chat now',
    compacting: 'Compacting…',
    open: 'Show the details',
    fold: 'Back to the short view',
    strip: 'Strip: one thin line',
    box: 'Box: a small summary in the corner',
  },
  openBand: summary => `Open the usage band. ${summary}`,
  openDetails: summary => `${summary}. Show the details`,

  contextTitle: 'Context',
  roomNext: 'next',
  roomOff: 'off',
  roomFree: left => `${left} free`,
  tipNext: 'Compacts on the next reply',
  alertNear: left => `${left} until compaction`,
  rowCompacts: 'Compaction',
  rowFree: 'Free',
  compactsAt: (at, left) => `${at} · ${left} left`,
  compactsLeft: left => `${left} left`,
  compactsPast: at => `past ${at} · next reply`,
  compactsNext: 'next reply',
  contextGroups: { Messages: 'Messages', Tools: 'Tools', Other: 'Other' },
  noLimitsYet: 'No usage limits yet; they show here as soon as they arrive.',
  loading: 'Reading usage…',
  quotaUnavailable: 'Quota unavailable',
  staleWithAge: (err, age) => `quota unavailable (${err}) · data ${age} old`,
  staleNoData: err => `quota unavailable (${err})`,
  staleCompact: age => `data from ${age} ago`,
  staleOld: age => `data not refreshed · last read ${age} ago`,

  windowLabel: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'Weekly' : scopedName(k) ? `Weekly · ${scopedName(k)}` : k),
  windowShortLabel: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'Week' : scopedName(k) ? `Week · ${scopedName(k)}` : k),
  windowTinyLabel: k => (k === 'five_hour' ? '5h' : k === 'seven_day' ? 'Wk' : scopedName(k) ? `Wk·${scopedName(k)}` : k),
  windowAdj: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'weekly' : scopedName(k) ? `weekly ${scopedName(k)}` : k),
  cetvelWindowLabel: k =>
    ({ '5dk': '5m', '5s': '5h', gun: 'day', hafta: 'wk', ay: 'mo' } as Record<string, string>)[k] ?? k,
  cetvelCellTag: k => (k === '5s' || k === 'hafta' ? undefined : ({ '5dk': '5m', gun: 'daily', ay: 'monthly' } as Record<string, string>)[k]),

  headlineHit: (k, clock) => `${k ? `${upper(EN.windowAdj(k), 'en')} quota` : 'Quota'} full · resets ${clock}`,
  headlineOut: (k, clock, rough) => `${k ? `${upper(EN.windowAdj(k), 'en')} quota runs` : 'Runs'} out ${rough ? 'around ' : ''}${clock}`,
  headlineNear: k => `${k ? `${upper(EN.windowAdj(k), 'en')} quota` : 'Quota'} almost full`,
  headlineWatch: 'Little left, but it lasts',
  headlineOk: 'Quota lasts at this pace',
  tipLeft: left => `${left}% left`,
  startsNext: 'starts on your next message',
  rowLeft: 'Left',
  rowReset: 'Resets',
  rowPace: 'At this pace',
  paceHit: 'full',
  paceOut: (clock, rough) => `runs out ${rough ? 'around ' : ''}${whole(clock)}`,
  paceOk: (end, rough) => `lasts · ~${end}% at reset${rough ? ' (est.)' : ''}`,

  modelWindow: tok => `model ${tok}`,
  rowLast: 'Last compaction',
  rowAgents: 'Subagents',
  compactedBy: { claude: 'Claude', elle: 'by hand', mod: 'another mod' },
  compactedAgents: n => `${n} compaction${n === 1 ? '' : 's'}`,

  earlyToast: (adj, runOut, reset) =>
    `Early limit warning: at this pace the ${adj} limit runs out around ${runOut}; resets ${reset}.`,

  today: 'today',
  tomorrow: 'tomorrow',
  nextWeek: (wd, clk) => `next ${wd} ${clk}`,
  lessThanMin: '<1m',
  lessThanMinSpaced: '<1m',
  unitDay: 'd',
  unitHour: 'h',
  unitMin: 'm',

  otherTitle: 'Other platforms',
  otherUsedCue: '· used',
  otherLead: 'Other (used):',
  otherStaleNote: '(Kadran not responding)',
  otherColPlatform: 'Platform',
  otherColShort: '5h used',
  otherColWeekly: 'Weekly used',
  otherColReset: 'Reset',
  otherExhausted: '100% used',

  twoBandsShort: '2 usage bands on',
  originalEnabled: id =>
    `Two usage bands are on: remove the original usage-quota mod. Run "claude plugin uninstall ${id}" in terminal, then /reload-plugins in open chats.`,
  originalLive: id =>
    `Two usage bands are on: usage-quota is disabled in settings but still loaded in an open chat. Run /reload-plugins in open chats; to remove permanently, run "claude plugin uninstall ${id}".`,
  storeBrokenToast:
    'Usage band: settings store is corrupted; settings are kept in fallback files (plugins/data/kota-bandi). See "If the settings store is corrupted" in README.',
  storeMendedToast: 'Usage band: the settings store was corrupted; it is repaired and the settings kept in the fallback files are back.',
  contextMissing: 'not read yet',
  cmdFailed: 'The usage band could not answer this command right now; try again in a few seconds.',
  compactBusyToast: 'Could not start compaction: a reply is in progress. Try again once it finishes.',
  compactFailedToast: 'Could not start compaction. Try again in a few seconds.',
  statusReadError: 'kota-bandi: could not read usage, retrying in a few seconds',
  barAltContext: pct => `Context ${pct}% used`,
  barAltLimit: (label, usedPct) => `${label} ${usedPct}% used`,
}

export const STRINGS: Record<Lang, Strings> = { tr: TR, en: EN }

export const stringsOf = (lang: Lang): Strings => STRINGS[lang] ?? TR
