# Changelog

Versions between 0.5.0 and 0.10.4 were not all published; changes whose exact version was not
recorded are grouped under "0.6.0 to 0.10.0".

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
