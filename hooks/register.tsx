// kota-bandi: the usage band above the prompt. This module only names the hooks; the work is in:
//   durum.ts       the state a draw reads, and this process's own facts
//   okuma.ts       one reading of everything, and whether it changed what is seen
//   dongu.ts       the one timer, its jobs, the set-up of a session
//   baglam.ts      the context, on the scale Claude compacts in
//   sikistirma.ts  the Compact button and every compaction heard
//   limitler.ts, tempo.ts, tahmin.ts   the plan's limits, the pace, the forecast
//   ayarlar.ts     the language, the view, the older mod beside this one
//   ciz/           the drawing: canvas, gauges, strip and box, detailed, other platforms
import type { EngineInterface, Register, SessionCompactResult } from 'claude-code'

import { ensureLang, setLangPref, setMode } from './ayarlar'
import { within } from './cetvel'
import { band } from './ciz/bant'
import { MUTED } from './ciz/parcalar'
import { canvasOf, DRAFT_BAND } from './ciz/tuval'
import { CHIP, besideSeen, chip, chipPressed } from './ciz/yan'
import { parseLangSetting, stringsOf } from './dil'
import { debug, isShownNow, messageOf, proc, readIsOn, readUiLang, readView, touch, updateIsOn } from './durum'
import { heal, readSwapped, start } from './dongu'
import { set as keepSet } from './kalici'
import { refresh } from './okuma'
import { parseView, type BandView } from './plan'
import { compactionBegins, compactionEnds } from './sikistirma'
import { forgetForecasts, noteTurnEnd, noteTurnStart } from './tempo'
import type { Mode } from '../types'

const MODE_WORDS: Record<string, Mode> = {
  ayrintili: 'detayli',
  'ayrıntılı': 'detayli',
  detayli: 'detayli',
  'detaylı': 'detayli',
  detailed: 'detayli',
  full: 'detayli',
  kisa: 'kisa',
  'kısa': 'kisa',
  compact: 'kisa',
  short: 'kisa',
  serit: 'serit',
  'şerit': 'serit',
  strip: 'serit',
  mini: 'serit',
  kutu: 'kutu',
  box: 'kutu',
  gizli: 'serit',
  gizle: 'serit',
  hide: 'serit',
  hidden: 'serit',
}
// `/kota 5h` and `/kota ultra`: which windows of the plan the band shows. Written as the mod's own `gorunum` option, the
// same value the `/plugin` menu holds, so it stays after a restart and the band reloads with it
const WINDOW_WORDS: Record<string, BandView> = { '5h': 'hepsi', '5s': 'hepsi', '5saat': 'hepsi', ultra: 'hafta', hafta: 'hafta', week: 'hafta', weekly: 'hafta' }
const ON_WORDS = new Set(['ac', 'aç', 'on', 'show'])
const OFF_WORDS = new Set(['kapat', 'kapali', 'kapalı', 'off'])

async function showBand($: EngineInterface, isShown: boolean): Promise<void> {
  await updateIsOn($, () => isShown)
  await keepSet($, 'bandOn', isShown)
  if (isShown) await refresh($, 'now')
}

export const register: Register = (on, options) => {
  proc.langSetting = parseLangSetting(options?.dil) ?? 'tr'
  proc.bandView = parseView(options?.gorunum)
  forgetForecasts()

  on('session.start', async ($, e, next) => {
    // our own set-up starts before the rest of the chain is waited for: a provider beneath
    // that is slow must never hold the band back until the first message
    const work = start($).catch(error => debug($, `açılış: ${messageOf(error)}`))
    const result = await next(e)
    // the set-up is waited for a few seconds at most
    await within($, work, 5_000).catch(() => undefined)
    return result
  })

  // The conversation is swapped in this process (/clear, /resume, a rewind): no `session.start` follows, and the
  // engine starts the mod's state over with it
  on('session.load', async ($, e, next) => {
    const result = await next(e)
    if (proc.isOwner && !('skip' in result)) readSwapped($)
    return result
  }).catch(($, e, next) => next(e))

  // pushed by the engine after each main turn, and when a limit moves a whole point
  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    if (!proc.isOwner) return result
    touch(await $.clock.now())
    await heal($)
    // a chat whose start never reached this copy still answers in the chosen language
    await ensureLang($)
    await refresh($)
    return result
  })

  // Both hear every loop's turns, a subagent's too (`agentId`): only the main loop's
  // say whether a reply is running, start the opening, or end it
  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined || !proc.isOwner) return next(e)
    proc.isBusy = true
    proc.isWorking = true
    touch(await $.clock.now())
    await noteTurnStart($)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined || !proc.isOwner) return next(e)
    const result = await next(e)
    touch(await $.clock.now())
    await heal($)
    await refresh($)
    noteTurnEnd()
    proc.isBusy = false
    proc.isWorking = false
    return result
  })

  // every loop's too: a subagent's own compaction is only counted
  on('session.compact', async ($, e, next) => {
    const began = await compactionBegins($, e)
    let result: SessionCompactResult | undefined
    try {
      result = await next(e)
      return result
    } finally {
      await compactionEnds($, e, began, result)
    }
  })

  on('command.run', { command: 'kota' }, async ($, e, next) => {
    // the other copy of this mod owns the command
    if (!proc.isOwner) return next(e)
    touch(await $.clock.now())
    const t = stringsOf(await readUiLang($))
    const [word, value] = (e.args ?? '').trim().split(/\s+/)
    if (!word) {
      const isShown = !(await readIsOn($))
      await showBand($, isShown)
      return { text: isShown ? t.cmdBandOn : t.cmdBandOff }
    }
    const first = word.toLocaleLowerCase('tr-TR')
    // `/kota dil tr|en|otomatik` or `/kota lang tr|en|auto`
    if (first === 'dil' || first === 'lang' || first === 'language') {
      const setting = parseLangSetting(value)
      if (!setting) return { text: t.cmdUsage }
      const lang = await setLangPref($, setting)
      return { text: stringsOf(lang).cmdLangSet(setting, lang) }
    }
    if (ON_WORDS.has(first) || OFF_WORDS.has(first)) {
      await showBand($, ON_WORDS.has(first))
      return { text: ON_WORDS.has(first) ? t.cmdBandOn : t.cmdBandOff }
    }
    const windows = Object.prototype.hasOwnProperty.call(WINDOW_WORDS, first) ? WINDOW_WORDS[first] : undefined
    if (windows) {
      // refused, or an app without that row: say where the same setting is changed by hand
      const written = await $.config.set({ key: 'kota-bandi.gorunum', value: windows }).catch(error => ({ deny: messageOf(error) }))
      if ((written as { deny?: string }).deny) return { text: t.cmdWindowsByHand(windows) }
      proc.bandView = windows
      forgetForecasts()
      if (!(await readIsOn($))) await showBand($, true)
      return { text: t.cmdWindowsSet(windows) }
    }
    // own keys only: "constructor" or "toString" is no mode
    const mode = Object.prototype.hasOwnProperty.call(MODE_WORDS, first) ? MODE_WORDS[first] : undefined
    if (!mode) return { text: t.cmdUsage }
    await setMode($, mode)
    if (!(await readIsOn($))) await showBand($, true)
    return { text: t.cmdModeSet(mode) }
  }).catch(($, e, next) => (next.called ? next(e) : { text: stringsOf(proc.lang).cmdFailed }))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // the other copy of this mod owns the band: this one draws nothing
    if (!proc.isOwner) return next(e)
    proc.isWorking = Boolean(e.props.isWorking)
    if (proc.isWorking) touch(await $.clock.now())
    // a draw is a sign of life too: the timer is looked at, and set up where it never was
    await heal($)
    if (e.props.hasSurvey || !(await isShownNow($))) return next(e)
    // the box stands beside the message box there (below), and this row is given up whole
    // (the new-chat screen has no place beside its message box: there the folded line stays in the band)
    if (e.surface === 'desktop' && e.requestId !== DRAFT_BAND && proc.hasBeside && (await readView($)).mode === 'kutu') return next(e)
    const canvas = await canvasOf($, e)
    proc.isDrawnBlank = canvas === undefined
    if (canvas) return band($, canvas)
    // nothing read yet: one muted line says so, never an absent band
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" alignItems="center" columnGap={1}>
        <Text color={MUTED} size="footnote" wrap="truncate-end">{stringsOf(await readUiLang($)).loading}</Text>
      </Box>
    )
  })

  // The desktop's box. The terminal keeps its own in the band's row: no frame is drawn round it there
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (!proc.isOwner || e.surface !== 'desktop') return next(e)
    besideSeen($)
    if ((await readView($)).mode !== 'kutu' || !(await isShownNow($))) return next(e)
    const canvas = await canvasOf($, e)
    if (!canvas) return next(e)
    return chip(canvas, $.ui.resolve(e).Client, e.props.maxColumns)
  }).catch(($, e, next) => next(e))

  on('ui.message', async ($, e, next) => {
    if (e.element !== CHIP) return next(e)
    await chipPressed($)
    return {}
  })
}
