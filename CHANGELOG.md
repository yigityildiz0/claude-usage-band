# Changelog

Versions between 0.5.0 and 0.10.4 were not all published; changes whose exact version was not
recorded are grouped under "0.6.0 to 0.10.0".

## 0.16.1

What you will see:

- **The new chat screen is right again.** Before your first message the app strips pictures out of buttons, so
  the band showed long button texts instead of the gauges. It now draws plain gauges there, without buttons.
- **`/kota 5h` and `/kota ultra`** switch between the two editions from the chat.
- **Two downloads in the release:** `kota-bandi-ultra.zip` (weekly) and `kota-bandi-5h.zip` (every window,
  the 5-hour one too). They replace the four zips built per `gorunum` value.
- In English, the time until a reset is no longer cut off in the three-row view ("2h 12m").

The guide was rebuilt around the two editions, with every look of each in its own box. 0.16.0 was not published.

## 0.15.1

What you will see:

- **A new look.** The quota and the context are two gauges of equal length: a sign, a percentage and one small
  number. Words appear only when something needs you.
- **Four views.** The new **Box** clears the band's row and leaves one small box beside the message box. The
  strip is one thin line of signs and numbers. Click a gauge to open the details.
- **The buttons answer at once.** The view changes without waiting for the disk, presses in a row do not pile
  up, and the other buttons go on working while a chat is compacted.
- **Nothing pops up or lights up** under the pointer: one thin line shows under the sign you are on.
- Where Claude Code's compaction point is known, the context turns amber near it instead of at 50%.

Changed on purpose:

- **The band no longer compacts a chat by itself.** The percentage choice and the `otoEsik` option are gone;
  Claude Code compacts at its own threshold, which you choose in Claude Code. The band shows that point, and
  the Compact button stays.

**Türkçe özet:** Yeni görünüm: iki eşit gösterge, simgeler ve gerektiğinde çıkan sözcükler. Yeni **Kutu** görünümü
mesaj kutusunun yanında tek küçük kutu bırakır. Düğmeler beklemeden yanıt verir. Bant artık kendiliğinden
sıkıştırmaz; yüzde seçimi ve `otoEsik` ayarı kalktı, eşik Claude Code'da seçilir.

## 0.12.1

- **A default auto-compact % of your own (`otoEsik`):** off by default. When you set it (15-95), chats where you
  chose no % and did not switch auto-compact off are compacted at that % as a turn ends, never mid-turn.
- After such a compaction the default waits for 15 points of new context on top of what the compaction left, so a
  heavy fixed load cannot make every turn compact again.
- A turn you interrupted is not followed by the default compaction.

**Türkçe özet:** Kendi varsayılan sıkıştırma eşiğiniz (`otoEsik`) eklendi; kapalı gelir. Ayarlanırsa yüzde
seçmediğiniz sohbetler o yüzdede, yalnız tur bitince sıkıştırılır ve sabit yük yüzünden kendini yinelemez.

## 0.11.0

What you will see:

- **Three answers:** what is left, when it resets, and whether it lasts at this pace
  (`54% left · resets Wed 16:00 (3d 7h) · ~81% used at reset`). The Detailed view gives them for every
  window; Short and Strip for the window that stops you first, as far as they fit.
- **The context percentage matches Claude Code's own bar.** It is a share of the window Claude Code
  compacts in; a larger model window is named beside it (`400k · model 1M`). The separate
  `in Claude 62%` tag is gone.
- **The last compaction is noted:** when, by whom, and the size before and after. Compactions inside
  subagents are counted.
- Run-out times are rounded (5 minutes, 15 minutes or an hour, depending on how far off they are).
- `▲` appears only for a real warning, not for a run-out that is far off with little used.
- The Short view's button reads `▾ Short`; it used to share its name with the **Compact** button.

Changed on purpose:

- **The band no longer compacts at 75% by default.** Until you choose a percentage, Claude Code
  compacts at its own threshold and the band starts nothing. Choose a lower one with `−` to have it
  earlier. Where Claude Code's own auto-compact is off, 75% still applies.
- **Percentages chosen earlier are converted once** to the same number of tokens on the new scale
  (30% of a 1M window becomes 69% of a 433k one). One that comes out at or above Claude's threshold
  follows Claude. The old default of 75% does not count as chosen, also in chats where only the
  auto-compact switch was pressed; if you had picked 75% by hand, pick it again.
- **The auto-compact setting is no longer shared with Claude Pixel Office** (`piksel-ofis`). The old
  shared files are not read or written any more; the daily cleanup removes them as they age (beats
  after a day, settings after 30 days). The forecast file is still shared. Office 2.5.3 and older can still start compactions of their own; turn off their auto-compact setting.
- With auto-compact switched off, the band still shows where Claude Code compacts.

Fixed:

- After `/clear`, and when you return to a chat, the band no longer stays on "Reading usage…". The
  view, language, on/off and auto-compact settings are kept; auto-compact could switch itself off before.
- A corrupted settings store is repaired automatically. The broken file is set aside.
- When the context cannot be read the band says so, and recovers by itself. In an idle chat a model
  change shows within 5 seconds.
- The daily cleanup never removes the open chat's settings, also while the store is broken.
- English says "short" for the Short view everywhere, `/kota` errors follow the band's language, and
  the auto-compact failure message says when it tries again.

Performance:

- One 5-second timer replaces nine. In one idle minute, counted by a test on a simulated chat: timer
  wake-ups 81 to 12, context counts 22 to 1, file reads 194 to 10-12, settings-store reads 212 to 51.
- The band redraws only when something visible has changed. The exact context count is kept for up to
  12 hours while tools and memory files stay the same, and is skipped in the Strip.

For contributors:

- `hooks/register.tsx` now only registers the hooks; the work is split into modules and `hooks/ciz/`.
- 168 tests pass. A real compaction, the look in the desktop app and the Kadran connection were not
  tried live with this version before these notes were written.

## 0.10.6

- The band and Claude's own context bar could show different % for the same chat (37% against 62%): Claude reads its bar
  against its compaction window (597k under `auto`, 400k if set so), the band against the model's window (1M). Where the
  compaction window is the smaller one, the window tag now also says what Claude's bar shows (`1M · in Claude 62%`).
  The band's own thresholds (Auto %) stay in % of the model's window.
- Two tests added; 155 pass.

## 0.10.5

- Takeover: if the context passes Claude's own threshold by 10 points and Claude still has not
  compacted, the band compacts at the end of the turn and says so in a toast. Below that point it
  keeps waiting for the engine, as before.
- The engine threshold now honours `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` (an approximation measured
  on 2.1.x; a value outside 1-100 is ignored) and is ignored when auto-compact is off.
- The label reads `Claude 37%` / `Auto Claude 37%` (TR `Claude %37`); while Claude comes first the
  stepper is dimmed but still works.
- 153 tests pass; not yet tried live in the desktop app.

## 0.10.4

- Engine first: when Claude Code's own compaction threshold is at or under the band's %, the
  band stands back (no ask, no compaction) and shows the engine's in the stepper and the strip
  (`engine 37%`, `Auto engine 37%`). The engine compacts mid-turn too; the band only waits for
  the turn to end.
- The context % is now taken over the model's window, not the (smaller) compaction window, so
  `autoCompactWindow` no longer inflates it.
- Lock and timeout fixes: an ask left unanswered for a minute counts as "compact now"; a
  "stuck" hold is tried again when a turn ends 5 minutes later instead of holding for good;
  the `kota-bandi.alive` beat is written only while the band is armed (not while it asks, or is
  stuck because no compaction would start), so Piksel Ofis can take over.
- After any compaction (the band's, the engine's or a person's) the band waits 3 minutes and
  for the next reply's %, so a stale % never fires a second compaction.
- README: recommended setup is `autoCompactWindow` in `settings.json` with
  `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` unset; the decision flow gains the engine-first step.
- `scripts/paketle.py`: docstring and messages in English.

## 0.10.3

- Fewer exact context counts: the full count (about 320 token-count requests) is kept for up to
  20 minutes while the free local estimate of Tools and Other stays within 2% of the one taken
  at the count. A new MCP server, skill or CLAUDE.md moves it and the next 2-minute look counts
  again.
- Shared forecast: the band writes its forecast to
  `plugins/data/claude-auto-compact/kota-tahmin.json` (at most every 30 s, or on a change), so
  Piksel Ofis shows the same pace for the same window.
- A failing `/kota` hook answers with a short note instead of falling through.
- `plugin.json` declares `network.hosts`: `api.anthropic.com`, and `127.0.0.1` for Kadran.

## 0.10.2

- Resource guard (`hooks/kaynak.ts`, `tests/kaynak.test.tsx`):
  - Disk: the shared auto-compact folder is swept once a day (beat files older than a day or
    beyond the newest 60; chat settings older than 30 days or beyond the newest 100; never the
    open chat's own file). Fallback `depo` records older than 90 days or beyond 100 go. Removal
    runs through one short `node` child; without node nothing is removed. The settings store
    drops records of chats with no file once it holds more than 120.
  - CPU: background jobs run 2, 4, then 8 times less often while the chat stays idle; any reply,
    measure or command restores the normal pace.
  - Memory: the warning set and the wait map are capped at 64 entries.

## 0.10.1

- Chats share the exact context count: one chat counts and says so first; the others take its
  ratios instead of counting again.

## 0.6.0 to 0.10.0

- English interface next to Turkish, from one string table (`hooks/dil.ts`); `dil` plugin option
  (`tr`, `en`, `otomatik`) and live `/kota dil` switch, synced across chats.
- Limits are shown as the share **used** (`91% used`), with a pace tick past the fill.
- Plan shape read from the usage answer's `limits[]` (`hooks/plan.ts`): plans without a 5-hour
  window never draw one; per-model weekly counters get their own row and never raise the general
  warning.
- `gorunum` plugin option: `hafta` (default), `hafta-model`, `hepsi`, `baglam`; release zips per
  value through `scripts/paketle.py`.
- The hidden view became a one-line, clickable and keyboard-focusable **Strip** (`serit`);
  stored `gizli` views migrate to it.
- Context row shows the window size (`200k`, `1M`).
- When `maxRows` is tight, the other-platform table folds to one line before the detailed view
  falls back to compact.
- Rapid `−` / `+` presses are serialized; offline and rate-limited states are shown in every view.
- One band when the same mod is installed from two marketplaces (`hooks/sahip.ts`).
- The auto-compact heartbeat is per chat (`kota-bandi.<chat>.alive`).
- Burette was renamed Kadran; the connection file is looked up in `KADRAN_DIZINI`,
  `CETVEL_DIZINI`, `%LOCALAPPDATA%\Kadran`, then `%LOCALAPPDATA%\Cetvel`.

## 0.5.0

- Turkish usage-quota band: 5-hour and weekly limits, effective time left and run-out forecast,
  context fill, one-click and automatic compaction, detailed / short / hidden views, optional
  other-platform quotas through Burette.
