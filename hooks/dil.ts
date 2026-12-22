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

/** Formats remaining share: TR `%16 kalan`, EN `16% left`. */
export function fmtLeft(n: number, lang: Lang): string {
  return lang === 'tr' ? `${fmtPct(n, lang)} kalan` : `${fmtPct(n, lang)} left`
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

export type Strings = {
  // Command registration & replies
  cmdDescription: string
  cmdHint: string
  cmdUsage: string
  cmdModeSet: (mode: Mode) => string
  cmdLangSet: (setting: LangSetting, active: Lang) => string
  cmdBandOn: string
  cmdBandOff: string
  modeName: Record<Mode, string>
  langName: Record<LangSetting, string>

  // Controls & view buttons
  autoCompactLabel: string
  autoCompactAlt: (isOn: boolean) => string
  autoCompactShort: (at: number) => string
  /** the engine's own threshold where it comes first: beside the stepper, and in the strip */
  engineAtShort: (at: number) => string
  /** the context % read against Claude's own (smaller) compaction window, as its own bar shows it */
  autoEngineShort: (at: number) => string
  compactBtn: string
  compactingBtn: string
  btnToCompact: string
  btnToDetailed: string
  btnToStrip: string
  btnStripOpen: string
  btnStripOpenShort: string
  stripAlt: (summary: string) => string
  stepDownLabel: string
  stepUpLabel: string

  // Ask prompt
  askLine: (at: number, percent: number) => string
  askNow: string
  askNext: string

  // Sections & labels
  claudeTitle: string
  claudeHint: string
  contextTitle: string
  contextFree: (tokensText: string) => string
  contextGroups: Record<string, string>
  noLimitsYet: string
  loading: string
  quotaUnavailable: string
  shortLegend: string
  staleWithAge: (err: string, ageText: string) => string
  staleNoData: (err: string) => string
  staleCompact: (ageText: string) => string
  staleOld: (ageText: string) => string

  // Windows
  windowLabel: (kind: string) => string
  windowRowLabel: (kind: string) => string
  windowShortLabel: (kind: string) => string
  windowTinyLabel: (kind: string) => string
  windowAdj: (kind: string) => string
  cetvelWindowLabel: (key: string) => string
  cetvelCellTag: (key: string) => string | undefined

  // Forecast & headlines
  headlineHit: (when: string) => string
  headlineOut: (adj: string, runOut: string, reset: string, isRough: boolean) => string
  headlineNear: (label: string, usedPct: number, reset: string) => string
  headlineWatch: (label: string, usedPct: number, reset: string) => string
  headlineOk: (reset: string) => string

  shortHeadlineHit: (clock: string) => string
  shortHeadlineOut: (adj: string, runOutClock: string, isRough: boolean) => string
  shortHeadlineNear: (label: string, usedPct: number) => string
  shortHeadlineWatch: (label: string, usedPct: number, clock: string) => string
  shortHeadlineOk: string

  bindingHit: (label: string, when: string) => string
  bindingOut: (usedPct: number, label: string, when: string, isRough: boolean) => string
  bindingOk: (usedPct: number, label: string) => string

  noteIdle: string
  noteHit: (leftDur: string) => string
  noteOut: (when: string, inDur: string, isRough: boolean, leftDur: string) => string
  noteOk: (projPct: number, isRough: boolean, leftDur: string) => string

  // the three answers of a window, in the fewest words: what is left, when it resets, whether the pace lasts
  answerLeft: (leftPct: number) => string
  answerReset: (dur: string) => string
  answerRunsOut: (clock: string) => string
  answerLasts: string

  modelWindow: (tokens: string) => string
  compactedAt: (clock: string, by: string) => string
  compactedBy: Record<CompactedBy, string>
  compactedSizes: (before: string, after: string) => string
  compactedAgents: (n: number) => string

  detailNoteIdle: string
  detailNoteHit: (reset: string) => string
  // where the pace ends, said after what is left and the reset
  detailNoteOut: (runOutClock: string, isRough: boolean) => string
  detailNoteProjected: (endUsedPct: number, isRough: boolean) => string
  detailNoteReset: (reset: string) => string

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
  otherModels: (models: string) => string
  otherHintExhaustedReset: (winLabel: string, clock: string, dur: string) => string
  otherHintExhausted: (winLabel: string) => string
  otherHintReset: (winLabel: string, clock: string, dur: string) => string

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
  autoFailedToast: (tries: number) => string
  autoSkippedToast: string
  autoStillAboveToast: (percent: number, at: number) => string
  autoTriggeredToast: (percent: number, at: number) => string
  // the engine's backup: Claude's own threshold passed by ENGINE_GRACE points with no compaction
  engineLateToast: (percent: number, engineAt: number) => string
  autoArmedToast: (at: number) => string
  statusReadError: string
  barAltContext: (pct: number) => string
  barAltLimit: (label: string, usedPct: number) => string
}

const TR: Strings = {
  cmdDescription: 'Kota bandını açar/kapatır; görünüm (ayrıntılı, kısa, şerit) veya dil (tr, en, otomatik) seçer',
  cmdHint: '[ayrıntılı|kısa|şerit|aç|kapat|dil tr|en|otomatik]',
  cmdUsage: 'Kullanım: /kota (aç/kapat), /kota ayrıntılı, /kota kısa, /kota şerit veya /kota dil tr|en|otomatik',
  cmdModeSet: m => `Kota bandı: ${TR.modeName[m]} görünüm.`,
  cmdLangSet: (setting, active) =>
    setting === 'otomatik'
      ? `Kota bandı dili: otomatik (${active === 'tr' ? 'Türkçe' : 'İngilizce'}).`
      : `Kota bandı dili: ${TR.langName[setting]}.`,
  cmdBandOn: 'Kota bandı açık.',
  cmdBandOff: 'Kota bandı kapalı. Otomatik sıkıştırma çalışmaya devam eder; geri getirmek için /kota yazın.',
  modeName: { detayli: 'ayrıntılı', kisa: 'kısa', serit: 'şerit' },
  langName: { tr: 'Türkçe', en: 'İngilizce', otomatik: 'otomatik' },

  autoCompactLabel: 'Oto. sıkıştır',
  autoCompactAlt: on => `Otomatik sıkıştırma ${on ? 'açık' : 'kapalı'}`,
  autoCompactShort: at => `Oto %${at}`,
  engineAtShort: at => `Claude %${at}`,
  autoEngineShort: at => `Oto Claude %${at}`,
  compactBtn: 'Sıkıştır',
  compactingBtn: 'Sıkıştırılıyor…',
  btnToCompact: '▾ Kısa',
  btnToDetailed: '▴ Ayrıntılı',
  btnToStrip: '─ Şerit',
  btnStripOpen: '▴ Aç',
  btnStripOpenShort: '▴',
  stripAlt: summary => `Kota bandını aç. ${summary}`,
  stepDownLabel: '−',
  stepUpLabel: '+',

  askLine: (at, percent) => `Bağlam zaten %${percent}, eşik olan %${at} aşıldı. Otomatik sıkıştırma:`,
  askNow: 'Şimdi',
  askNext: 'Sonraki sıkıştırma',

  claudeTitle: 'Claude',
  claudeHint: '· dolan',
  contextTitle: 'Bağlam',
  contextFree: tok => `· ${tok} boş`,
  contextGroups: { Messages: 'Mesajlar', Tools: 'Araçlar', Other: 'Diğer' },
  noLimitsYet: 'Kullanım limitleri henüz gelmedi; gelince burada görünür.',
  loading: 'Kota okunuyor…',
  quotaUnavailable: 'Kota okunamadı',
  shortLegend: '% = dolan kısım',
  staleWithAge: (err, age) => `kota okunamadı (${err}) · veriler ${age} önceki`,
  staleNoData: err => `kota okunamadı (${err})`,
  staleCompact: age => `bayat (${age})`,
  staleOld: age => `veriler yenilenemedi · son okuma ${age} önce`,

  windowLabel: k => (k === 'five_hour' ? '5 Saat' : k === 'seven_day' ? 'Haftalık' : scopedName(k) ? `Haftalık · ${scopedName(k)}` : k),
  windowRowLabel: k => (k === 'five_hour' ? '5 saat' : k === 'seven_day' ? 'Haftalık' : scopedName(k) ? `Haftalık · ${scopedName(k)}` : k),
  windowShortLabel: k => (k === 'five_hour' ? '5 Saat' : k === 'seven_day' ? 'Hafta' : scopedName(k) ? `Hafta · ${scopedName(k)}` : k),
  windowTinyLabel: k => (k === 'five_hour' ? '5s' : k === 'seven_day' ? 'Hf' : scopedName(k) ? `Hf·${scopedName(k)}` : k),
  windowAdj: k => (k === 'five_hour' ? '5 saatlik' : k === 'seven_day' ? 'haftalık' : scopedName(k) ? `haftalık ${scopedName(k)}` : k),
  cetvelWindowLabel: k =>
    ({ '5dk': '5 dk', '5s': '5 sa', gun: 'gün', hafta: 'hafta', ay: 'ay' } as Record<string, string>)[k] ?? k,
  cetvelCellTag: k => (k === '5s' || k === 'hafta' ? undefined : ({ '5dk': '5 dk', gun: 'günlük', ay: 'aylık' } as Record<string, string>)[k]),

  headlineHit: when => `Limite ulaşıldı · açılış ${when}`,
  headlineOut: (adj, runOut, reset, rough) =>
    `Bu hızla ${adj} limit ~${runOut} civarı dolar${rough ? ' (tahmini)' : ''} · sıfırlama ${reset}`,
  headlineNear: (label, usedPct, reset) => `${label} dolmak üzere · %${usedPct} doldu (sıfırlama ${reset})`,
  headlineWatch: (label, usedPct, reset) => `${label} %${usedPct} doldu · sıfırlama ${reset}`,
  headlineOk: reset => `Kotan sıfırlanmaya (${reset}) kadar rahatça yeter`,

  shortHeadlineHit: clock => `Limite ulaşıldı · açılış ${clock}`,
  shortHeadlineOut: (adj, clock, rough) => `Bu hızla ${adj} limit ~${clock} civarı dolar${rough ? ' (tahmini)' : ''}`,
  shortHeadlineNear: (label, usedPct) => `${label} dolmak üzere · %${usedPct} doldu`,
  shortHeadlineWatch: (label, usedPct, clock) => `${label} %${usedPct} doldu · sıfırlama ${clock}`,
  shortHeadlineOk: 'Kotan sıfırlanmaya kadar rahatça yeter',

  bindingHit: (label, when) => `Etkin doluluk %100: ${label} dolu, açılış ${when}`,
  bindingOut: (usedPct, label, when, rough) =>
    `Etkin doluluk %${usedPct}: ${label} önce dolar, ${when}${rough ? ' (tahmini)' : ''}`,
  bindingOk: (usedPct, label) => `Etkin doluluk %${usedPct}: önce ${label} bağlar`,

  noteIdle: 'bir sonraki mesajınla başlar',
  noteHit: leftDur => `Limite ulaşıldı – ${whole(`${leftDur} sonra sıfırlanır`)}`,
  noteOut: (when, inDur, rough, leftDur) =>
    `Bu hızla sıfırlanmadan önce dolar: ${whole(when)} ${whole(`(${inDur} sonra)`)}${rough ? `${NB}(tahmini)` : ''} – ${whole(`${leftDur} sonra sıfırlanır`)}`,
  noteOk: (projPct, rough, leftDur) =>
    `Bu hızla sıfırlanmaya kadar en çok %${projPct}${rough ? `${NB}(tahmini)` : ''} – ${whole(`${leftDur} sonra sıfırlanır`)}`,

  answerLeft: left => `%${left} kaldı`,
  answerReset: dur => `${dur} sonra sıfırlanır`,
  answerRunsOut: clock => `bu hızla ~${clock} biter`,
  answerLasts: 'bu hızla yeter',

  modelWindow: tok => `model ${tok}`,
  compactedAt: (clock, by) => `Son sıkıştırma ${whole(clock)} (${by})`,
  compactedBy: { claude: 'Claude', bant: 'bant', elle: 'elle', mod: 'başka mod' },
  compactedSizes: (before, after) => `${before} → ${after}`,
  compactedAgents: n => `alt ajanlarda ${n} sıkıştırma`,

  detailNoteIdle: 'Sonraki mesajla başlar',
  detailNoteHit: reset => `Tükendi · açılış ${reset}`,
  detailNoteOut: (clock, rough) => `Bitiş ~${whole(clock)}${rough ? `${NB}(tahmini)` : ''}`,
  detailNoteProjected: (endUsed, rough) =>
    `Dönem sonu ~%${endUsed} dolu${rough ? `${NB}(tahmini)` : ''}`,
  detailNoteReset: reset => `sıfırlama ${reset}`,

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
  otherModels: m => `Modeller: ${m}`,
  otherHintExhaustedReset: (w, c, d) => `${w} tükendi · açılış ${c} (${d})`,
  otherHintExhausted: w => `${w} tükendi`,
  otherHintReset: (w, c, d) => `${w} sıfırlama ${c} (${d})`,

  twoBandsShort: '2 bant açık',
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
  autoFailedToast: n =>
    `Otomatik sıkıştırma ${n} denemede başlatılamadı; en az 5 dakika sonra, bir yanıt bitince yeniden denenir. Beklemeden Sıkıştır düğmesine basabilirsiniz.`,
  autoSkippedToast: 'Otomatik sıkıştırma atlandı',
  autoStillAboveToast: (pct, at) =>
    `Sıkıştırmadan sonra bağlam hâlâ %${pct}, eşik %${at}: bağlam eşiğin altına inene kadar otomatik sıkıştırma bekler`,
  autoTriggeredToast: (pct, at) => `Bağlam %${pct}: otomatik sıkıştırılıyor (eşik %${at})`,
  engineLateToast: (pct, engineAt) => `Claude gecikti (eşiği %${engineAt}, bağlam %${pct}): bant sıkıştırıyor`,
  autoArmedToast: at => `Otomatik sıkıştırma: bağlam %${at} olunca`,
  statusReadError: 'kota-bandi: kullanım okunamadı, birkaç saniye içinde yeniden denenecek',
  barAltContext: pct => `Bağlam %${pct} doldu`,
  barAltLimit: (label, usedPct) => `${label} %${usedPct} doldu`,
}

const EN: Strings = {
  cmdDescription: 'Toggle the usage band, pick a view (detailed, short, strip), or set language (tr, en, auto)',
  cmdHint: '[detailed|short|strip|on|off|lang tr|en|auto]',
  cmdUsage: 'Usage: /kota (toggle), /kota detailed, /kota short, /kota strip, or /kota lang tr|en|auto',
  cmdModeSet: m => `Usage band: ${EN.modeName[m]} view.`,
  cmdLangSet: (setting, active) =>
    setting === 'otomatik'
      ? `Usage band language: auto (${active === 'tr' ? 'Turkish' : 'English'}).`
      : `Usage band language: ${EN.langName[setting]}.`,
  cmdBandOn: 'Usage band shown.',
  cmdBandOff: 'Usage band hidden. Auto-compact keeps running; run /kota to show it again.',
  modeName: { detayli: 'detailed', kisa: 'short', serit: 'strip' },
  langName: { tr: 'Turkish', en: 'English', otomatik: 'auto' },

  autoCompactLabel: 'Auto-compact',
  autoCompactAlt: on => `Auto-compact ${on ? 'on' : 'off'}`,
  autoCompactShort: at => `Auto ${at}%`,
  engineAtShort: at => `Claude ${at}%`,
  autoEngineShort: at => `Auto Claude ${at}%`,
  compactBtn: 'Compact',
  compactingBtn: 'Compacting…',
  btnToCompact: '▾ Short',
  btnToDetailed: '▴ Details',
  btnToStrip: '─ Strip',
  btnStripOpen: '▴ Open',
  btnStripOpenShort: '▴',
  stripAlt: summary => `Open usage band. ${summary}`,
  stepDownLabel: '−',
  stepUpLabel: '+',

  askLine: (at, percent) => `Context is already at ${percent}% (above ${at}% threshold). Auto-compact:`,
  askNow: 'Now',
  askNext: 'After next compact',

  claudeTitle: 'Claude',
  claudeHint: '· used',
  contextTitle: 'Context',
  contextFree: tok => `· ${tok} free`,
  contextGroups: { Messages: 'Messages', Tools: 'Tools', Other: 'Other' },
  noLimitsYet: 'No usage limits yet; they show here as soon as they arrive.',
  loading: 'Reading usage…',
  quotaUnavailable: 'Quota unavailable',
  shortLegend: '% = share used',
  staleWithAge: (err, age) => `quota unavailable (${err}) · data ${age} old`,
  staleNoData: err => `quota unavailable (${err})`,
  staleCompact: age => `stale (${age})`,
  staleOld: age => `data not refreshed · last read ${age} ago`,

  windowLabel: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'Weekly' : scopedName(k) ? `Weekly · ${scopedName(k)}` : k),
  windowRowLabel: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'Weekly' : scopedName(k) ? `Weekly · ${scopedName(k)}` : k),
  windowShortLabel: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'Week' : scopedName(k) ? `Week · ${scopedName(k)}` : k),
  windowTinyLabel: k => (k === 'five_hour' ? '5h' : k === 'seven_day' ? 'Wk' : scopedName(k) ? `Wk·${scopedName(k)}` : k),
  windowAdj: k => (k === 'five_hour' ? '5-hour' : k === 'seven_day' ? 'weekly' : scopedName(k) ? `weekly ${scopedName(k)}` : k),
  cetvelWindowLabel: k =>
    ({ '5dk': '5m', '5s': '5h', gun: 'day', hafta: 'wk', ay: 'mo' } as Record<string, string>)[k] ?? k,
  cetvelCellTag: k => (k === '5s' || k === 'hafta' ? undefined : ({ '5dk': '5m', gun: 'daily', ay: 'monthly' } as Record<string, string>)[k]),

  headlineHit: when => `Limit reached · resets ${when}`,
  headlineOut: (adj, runOut, reset, rough) =>
    `At this pace, ${adj} limit runs out ~${runOut}${rough ? ' (est.)' : ''} · resets ${reset}`,
  headlineNear: (label, usedPct, reset) => `${label} nearly out · ${usedPct}% used (resets ${reset})`,
  headlineWatch: (label, usedPct, reset) => `${label} ${usedPct}% used · resets ${reset}`,
  headlineOk: reset => `On track: quota lasts comfortably until reset (${reset})`,

  shortHeadlineHit: clock => `Limit reached · resets ${clock}`,
  shortHeadlineOut: (adj, clock, rough) => `At this pace, ${adj} limit runs out ~${clock}${rough ? ' (est.)' : ''}`,
  shortHeadlineNear: (label, usedPct) => `${label} nearly out · ${usedPct}% used`,
  shortHeadlineWatch: (label, usedPct, clock) => `${label} ${usedPct}% used · resets ${clock}`,
  shortHeadlineOk: 'Quota on track until reset',

  bindingHit: (label, when) => `Effective use 100%: ${label} exhausted, resets ${when}`,
  bindingOut: (usedPct, label, when, rough) =>
    `Effective use ${usedPct}%: ${label} runs out first, ${when}${rough ? ' (est.)' : ''}`,
  bindingOk: (usedPct, label) => `Effective use ${usedPct}%: ${label} binds first`,

  noteIdle: 'starts on your next message',
  noteHit: leftDur => `Limit reached – ${whole(`resets in ${leftDur}`)}`,
  noteOut: (when, inDur, rough, leftDur) =>
    `Runs out before reset at this pace: ${whole(when)} ${whole(`(in ${inDur})`)}${rough ? `${NB}(est.)` : ''} – ${whole(`resets in ${leftDur}`)}`,
  noteOk: (projPct, rough, leftDur) =>
    `At most ${projPct}% used by reset${rough ? `${NB}(est.)` : ''} – ${whole(`resets in ${leftDur}`)}`,

  answerLeft: left => `${left}% left`,
  answerReset: dur => `resets in ${dur}`,
  answerRunsOut: clock => `at this pace out ~${clock}`,
  answerLasts: 'on track',

  modelWindow: tok => `model ${tok}`,
  compactedAt: (clock, by) => `Last compaction ${whole(clock)} (${by})`,
  compactedBy: { claude: 'Claude', bant: 'band', elle: 'by hand', mod: 'another mod' },
  compactedSizes: (before, after) => `${before} → ${after}`,
  compactedAgents: n => `${n} in subagents`,

  detailNoteIdle: 'Starts on next message',
  detailNoteHit: reset => `Limit reached · opens ${reset}`,
  detailNoteOut: (clock, rough) => `Runs out ~${whole(clock)}${rough ? `${NB}(est.)` : ''}`,
  detailNoteProjected: (endUsed, rough) =>
    `~${endUsed}% used at reset${rough ? `${NB}(est.)` : ''}`,
  detailNoteReset: reset => `resets ${reset}`,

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
  otherModels: m => `Models: ${m}`,
  otherHintExhaustedReset: (w, c, d) => `${w} exhausted · opens ${c} (${d})`,
  otherHintExhausted: w => `${w} exhausted`,
  otherHintReset: (w, c, d) => `${w} resets ${c} (${d})`,

  twoBandsShort: '2 bands on',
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
  autoFailedToast: n =>
    `Auto-compact could not start in ${n} attempts; it tries again when a reply ends, at least 5 minutes from now. To compact without waiting, press Compact.`,
  autoSkippedToast: 'Auto-compact skipped',
  autoStillAboveToast: (pct, at) =>
    `Context is still at ${pct}% after compacting (threshold ${at}%): auto-compact will wait until context drops below the threshold`,
  autoTriggeredToast: (pct, at) => `Context at ${pct}%: auto-compacting (threshold ${at}%)`,
  engineLateToast: (pct, engineAt) => `Claude is late (its threshold ${engineAt}%, context ${pct}%): the band compacts`,
  autoArmedToast: at => `Auto-compact armed: at ${at}% context`,
  statusReadError: 'kota-bandi: could not read usage, retrying in a few seconds',
  barAltContext: pct => `Context ${pct}% used`,
  barAltLimit: (label, usedPct) => `${label} ${usedPct}% used`,
}

export const STRINGS: Record<Lang, Strings> = { tr: TR, en: EN }

export const stringsOf = (lang: Lang): Strings => STRINGS[lang] ?? TR
