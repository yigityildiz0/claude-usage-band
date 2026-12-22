<a id="english"></a>

<p align="center">
  <img src=".claude-plugin/icon.png" width="96" alt="Kota Bandı icon: two green usage bars with a grey pace tick above a blue context bar, on a dark rounded square">
</p>

<h1 align="center">Kota Bandı <sub>(claude-usage-band)</sub></h1>

<p align="center">
  A Claude Code plugin that shows how much of your plan is left, when it resets, whether it will last, and how full the chat is, right above the prompt box.
</p>

<p align="center">
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest"><img src="https://img.shields.io/github/v/release/yigityildiz0/claude-usage-band?label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/yigityildiz0/claude-usage-band" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-plugin-D97757" alt="Claude Code plugin">
  <img src="https://img.shields.io/badge/runs%20in-terminal%20%7C%20desktop%20%7C%20mobile-555" alt="Runs in the terminal, desktop and mobile apps">
  <img src="https://img.shields.io/badge/interface-EN%20%7C%20TR-2b7bb9" alt="Interface in English and Turkish">
</p>

<p align="center"><b>English</b> | <a href="#turkce">Türkçe</a></p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Install-in%20Claude%20Code-D97757?style=for-the-badge" alt="Install in Claude Code"></a>
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases"><img src="https://img.shields.io/badge/Releases-all%20versions-555?style=for-the-badge" alt="All releases"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Changelog-what's%20new-555?style=for-the-badge" alt="Changelog"></a>
</p>

Kota Bandı is a Claude Code plugin that puts one band just above the box where you type. It answers three questions: how much of your plan is left, when it resets, and whether it will last at this pace.
It also shows how full the chat is. When a chat gets too long, Claude Code condenses it into a summary (this is called compaction); the band shows at what percentage that happens.
If you want it to happen earlier, choose a percentage and the band starts it for you. If you choose nothing, Claude Code's own timing applies.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/band-en-dark.png">
  <img src="docs/band-en-light.png" width="880" alt="The band's three views, one above the other. Detailed: a 5-hour bar at 34% used and a weekly bar at 46% used, each with what is left, the reset time and the forecast at reset; beside them the context at 59% used, split into Messages, Tools and Other, with the last compaction below; under them a table of other platforms. Short: the same bars on one row. Strip: the same answers as one line of text.">
</picture>

<sub>The band's own layout with sample data; not a screenshot of a real account. The 5-hour row needs <code>gorunum: hepsi</code> (the default shows the weekly window only), and the other platforms need <a href="#optional-other-platforms-through-kadran">Kadran</a>. In the terminal the bars are drawn with line characters.</sub>

```mermaid
flowchart LR
    U["Plan usage figures"] --> F["How much you've used<br/>and when you might hit a limit"]
    F --> B["Band above the typing box"]
    C["How much room the chat takes up"] --> B
    C --> A["Condense the chat earlier,<br/>only if you chose a percentage"]
```

<p align="center">
  <a href="#reading-the-band"><img src="https://img.shields.io/badge/Read%20the%20band-2b7bb9?style=for-the-badge" alt="Read the band"></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/How%20it%20works-555?style=for-the-badge" alt="How it works"></a>
  <a href="#troubleshooting-and-faq"><img src="https://img.shields.io/badge/FAQ-555?style=for-the-badge" alt="FAQ"></a>
</p>

---

This is a fork of Anant Raghunath's
[usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) mod (MIT, version
0.1.6). The original license is kept in `LICENSE`.

> [!NOTE]
> **Compatibility:** new models or Claude Code updates can change what the usage service returns
> or how the prompt area is laid out. If something breaks, please open an issue.

## Contents

- [Quick start](#install)
- [Reading the band](#reading-the-band)
- [Features](#features)
- [How it works](#how-it-works)
- [Resource use](#resource-use)
- [Usage: options, `/kota`, views](#usage)
- [Auto-compact](#auto-compact)
- [Updating](#updating)
- [Troubleshooting and FAQ](#troubleshooting-and-faq)
- [Privacy](#privacy)
- [Optional: other platforms through Kadran](#optional-other-platforms-through-kadran)
- [Uninstall](#uninstall) · [Development](#development) · [License](#license)

## Install

In any Claude Code chat:

```
/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
```

This one-step line works on Claude Code 2.1.275 or later. If your version does not recognise it,
add the marketplace first and install from it:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

Afterwards, run `/reload-plugins` in open chats. The band appears above the prompt box; its figures
fill in within a few seconds, or after the first reply if the plan could not be asked.

**The band starts in Turkish.** For English, type this once in a chat; the choice is kept:

```
/kota lang en
```

You do not need to download anything. If you only want an offline copy of the files, here is the
[zip of the latest release](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip).

## Reading the band

Two words first. A **window** is one quota period, such as the 5-hour or the weekly limit. The
**context** is how much of the chat Claude is holding in memory.

The band's texts are in [`hooks/dil.ts`](hooks/dil.ts), the drawing in [`hooks/ciz/`](hooks/ciz) and
the forecast in [`hooks/tahmin.ts`](hooks/tahmin.ts).

| On the band | Meaning |
|---|---|
| `●` before the headline | Status colour of the window that stops you first: green, amber or red. |
| `▲` (strip dot, or before a note under a bar) | A real warning: that window is full, or it runs out before its reset and is already amber or red. |
| `Quota on track until reset` | No window is at risk before its reset. |
| `At this pace, weekly limit runs out ~23:15` | Forecast: this window fills before it resets, around that time. |
| `Weekly 78% used` · `nearly out` | Amber from 75% used, red ("nearly out") from 90%. |
| `Limit reached · resets …` | The window is full; it opens again at the time shown. |
| `(est.)` | A rough forecast: too little of the window has been seen yet. |
| `●` / `○` switch + `Auto-compact` | Auto-compact for this chat, on or off (a toggle switch in the desktop and mobile apps). |
| `Claude 92%` (faded) | No percentage chosen, which is the default: the chat is compacted at Claude Code's **own** threshold and the band starts nothing. Turns amber once the context is past it. |
| `−  75%  +` | The percentage **you** chose for this chat, 15% to 95% in steps of 5. In the desktop and mobile apps a tick on the context bar marks it too. |
| `Compact` (`Compacting…`) | Compacts the chat now. |
| `▾ Short` · `▴ Details` · `─ Strip` | Switch view. The choice is shared by all chats. |
| `Weekly`, `5-hour`, `Weekly · <model>` | One row per shown window. A model's own weekly counter never raises the general warning. |
| Underlined row label | The binding window: the one that stops you first (when more than one general window is active). |
| Bar `━━━━──┃───` | The filled part is what you have used; the `┃` tick is where the current pace ends at the reset (shown when at least 1 point ahead). |
| `46% used` | Used share. 99.6% reads `99%`: never full until 100%. |
| `54% left` | What is left of that window. |
| `resets Wed 16:00 (3d 7h)` | When the window resets, and how long that is from now. |
| `~81% used at reset` | Where this pace ends the window. |
| `Runs out ~23:15` | The run-out time under a window that will fill early. Rounded on purpose, since it is an estimate: to 5 minutes within the hour, 15 minutes within the day, a full hour beyond. |
| `Starts on next message` | The window has not started yet. |
| `Context 400k · model 1M` | The size the percentage is measured against: the one Claude Code compacts in. The model's own size is named beside it when it is larger. |
| `59% used · 131k free` | Context fill, the same scale as Claude Code's own context bar, and the free tokens. Amber from 50%, red from 80%. |
| `● Messages` `● Tools` `● Other` | What fills the context. The space Claude Code keeps free for compacting is drawn in grey after Other. |
| `Last compaction 09:00 (Claude) · 367k → 96k · 1 in subagents` | When this chat was last compacted, who started it (Claude, the band, you by hand, or another mod), its size before and after, and how many compactions subagents had of their own. |
| `Week 3d 7h` (Short view) | Window name with the time left until its reset. |
| `% = share used` | Legend in the narrowest Short layout, where the percentages lose their `used` word. |
| `Wk 46% used · 54% left · resets in 3d 7h · on track · Context 59% used  ▴ Open` | The Strip. `on track` becomes `at this pace out ~23:15` when the window will fill early. If another window is shown, it comes before the context. On narrow panels the less important parts drop out first. One click or `Enter` reopens the last view. |
| `Auto Claude 92%` · `Auto 75%` | Right side of a wide Strip: the percentage at which this chat is compacted. |
| `Context is already at 82% (above 75% threshold). Auto-compact:` `Now` · `After next compact` | Asked when you choose a percentage, or turn auto-compact on, while the context is already past it. |
| `quota unavailable (offline) · data 5m old` · `stale (5m)` | The usage service could not be read; the figures shown are old. |
| `2 bands on` | The original usage-quota mod is loaded too. See [Troubleshooting](#troubleshooting-and-faq). |
| `Other platforms · used` | Quotas of other AI tools, only when [Kadran](#optional-other-platforms-through-kadran) runs. |

## Features

- **Three answers:** what is left, when it resets and whether it lasts at this pace. The Detailed view
  gives them for every window; Short and Strip give them for the window that stops you first, as far
  as they fit.
- **Follows your plan:** a window your plan does not have (the 5-hour one on Ultra) is never drawn; a
  model's own weekly counter gets its own row.
- **Early warning:** one notification per window period, shared by all chats, when a window will run
  out well before its reset.
- **Compaction your way:** one click now, or by itself at an earlier percentage you choose. See
  [Auto-compact](#auto-compact).
- **Offline and rate-limited states** are said in every view, beside the last known figures.
- **One band only:** if the same mod is installed from two marketplaces, one copy draws and the
  other stays silent (`hooks/sahip.ts`).
- **Light when idle:** see [Resource use](#resource-use).

## How it works

```mermaid
flowchart LR
    U["Usage service<br/>api.anthropic.com/api/oauth/usage<br/>(when a chat opens, then every 2 min at most)"] --> P["Plan reading<br/>hooks/plan.ts"]
    R["Figures carried by<br/>each Claude reply"] --> P
    S["Session context usage<br/>$.session.usage"] --> C["Context fill<br/>Messages / Tools / Other"]
    P --> L["Learned pace<br/>median of the last 8 windows"]
    K["Kadran (optional)<br/>127.0.0.1 EWMA pace"] -.-> F
    P --> F["Forecast<br/>hooks/tahmin.ts"]
    L --> F
    F --> B["Band above the prompt box"]
    C --> B
    F --> T["Early-exhaustion toast<br/>once per window"]
    C --> A["Auto-compact<br/>only at a % you chose"]
```

Readings come from the usage service and from what each reply already carries; the forecast
blends this window's pace with your usual one. The context fill drives the band's context row and,
if you chose a percentage, the earlier compaction. Kadran is optional and only refines the pace
(dashed line).

<details>
<summary><b>How the forecast is calculated</b> (step by step)</summary>

All of it lives in `hooks/tahmin.ts` as pure functions of a reading, the time and the pace.

1. **Your usual pace.** At each window change the previous window's peak is kept; the median of
   the last 8 peaks is your typical use per window (50% until something is learned).
2. **This window's pace.** `own = (used − skip) / elapsed`. `skip` is the one-off jump the first
   reply of a reopened chat makes by re-reading its old context; it stays in the used share but is
   left out of the pace.
3. **Blend.** `weight = elapsed / (elapsed + 0.25 × window)`, so this window's own pace counts for
   half once a quarter of the window has passed:
   `rate = weight × own + (1 − weight) × typical / window`.
4. **Kadran's pace (optional).** When Kadran holds a forecast for the same window (reset within 10
   minutes of this one's), its EWMA pace is used instead, if it is not faster than the window allows (100%/h for
   5 hours, 20%/h for weekly). For windows of a day or more only a verified (`hazir`) forecast
   counts, capped at 4 × (used + 1) / elapsed, so one short burst is not read as the pace of the
   whole week.
5. **Run-out time.** `projected = used + rate × remaining` and
   `runOutAt = now + (100 − used) / rate`. The window "runs out" only if `projected` reaches 100% at
   least one minute before the reset. The clock shown is rounded, so it does not change at every
   reading.
6. **Rough or firm.** A forecast is marked `(est.)` while fewer than 3 whole percent have been used
   since the window opened, before a quarter of the window, or before half of it while no past
   window is learned.
7. **Colour.** Used ≥ 75% is amber, ≥ 90% red. A firm run-out raises it to amber from 30% used and
   red from 85%; a rough one to amber from 60%. A window opens green whatever the pace. The dot
   before the headline is stricter: a firm run-out makes it at least amber even below 30%, while the
   bar stays green.
8. **Binding window.** A full window first (the one that reopens last), else the one that runs out
   first, else the one with the most used (weekly on a tie). Per-model counters never bind.
9. **Early warning.** A toast fires when a firm forecast runs out at least 15 minutes before the
   reset with at least 30% used, holds for 90 seconds, and (when Kadran gives a range) even its low
   end runs out. Once per window, for all chats.

</details>

## Resource use

The band runs on one 5-second timer. Most of its jobs run less often once a chat has been idle for
2 minutes: 2 times less often, then 4 times after 10 minutes and 8 times after an hour. A reply, a
measurement or a command brings the normal pace back.

| In one idle minute | 0.10.6 | 0.11.0 |
|---|---|---|
| Timer wake-ups | 81 | 12 |
| Context counts | 22 | 1 |
| File reads | 194 | 10 to 12 |

How it was measured: a test ([`tests/basarim.test.tsx`](tests/basarim.test.tsx)) opens a simulated
chat, leaves it idle for a minute and counts what the band does; 0.10.6 was counted the same way.
These are numbers of calls, not processor or memory figures.

<details>
<summary><b>How often each thing happens</b></summary>

| What | How often |
|---|---|
| Reading what Claude Code already holds (context, limits) | every 5 s |
| Context breakdown | when the total changes, otherwise once a minute (every 5 minutes after 10 idle minutes) |
| Asking the usage service | at most every 2 minutes, all chats together; also when a chat opens or reloads (unless asked in the last 20 s) and when the band is turned back on (unless asked in the last 5 s) |
| Exact count of tools and memory files | when they change by more than 2%, otherwise every 12 hours; one chat counts for all, and never while the view is the Strip or Off |
| Kadran, if it runs | every 10 s |
| Forecast file | at most every 30 s when it changes, otherwise every 2 minutes |
| Cleanup of old files | once a day |

Cleanup removes old chat settings and leftovers of earlier versions. The open chat's own settings are
always kept. In the fallback folder, used only while the settings store is broken, files older than 90
days or beyond the newest 100 go. Deleting files needs `node` on the computer; without it they stay.
The band redraws only when something you can see has changed.

</details>

## Usage

### Plugin options

To change an option, type this in a chat and follow the prompts:

```
/plugin configure kota-bandi@claude-usage-band
```

Or set it in a terminal (not in the chat), for example to see every window, the 5-hour one included:

```
claude plugin install kota-bandi@claude-usage-band --config gorunum=hepsi
```

Then run `/reload-plugins` in open chats.

| Option | Values | Default |
|---|---|---|
| `dil` (language) | `tr`, `en`, `otomatik` (follows Claude Code's `language` setting, then `LC_ALL` / `LC_MESSAGES` / `LANG`, then the system locale) | `tr` |
| `gorunum` (band view) | `hafta` weekly window · `hafta-model` weekly + a model's own weekly counter · `hepsi` every window of the plan · `baglam` context only | `hafta` |
| `otoEsik` (default auto-compact %) | `0` off · `15`-`95`: in chats where you chose nothing, the band compacts past this % as a turn ends | `0` |

The context fill is always shown. Forecasts and warnings follow the windows that are shown.

### `/kota` command

| Command | Effect |
|---|---|
| `/kota` | Turns the band on or off (persistent); a percentage you chose keeps working while it is off |
| `/kota detailed` (`ayrıntılı`, `detaylı`) | Detailed view |
| `/kota short` (`kısa`) | Short view |
| `/kota strip` (`şerit`, `mini`; legacy `gizli`, `hide`) | One-line strip |
| `/kota off` (`kapat`) / `/kota on` (`aç`, `show`) | Hide or show the band |
| `/kota dil en` · `/kota dil tr` · `/kota dil otomatik` | Switch language live (also `/kota lang en\|tr\|auto`); kept and synced across chats |

### Views

| View | What it shows |
|---|---|
| **Detailed** (`detayli`) | Headline, controls, one bar per shown window with the three answers under it, the context breakdown and the last compaction, and the other-platform table when Kadran runs |
| **Short** (`kisa`) | One-line headline, controls and labelled bars: on one row, on two, or each on its own row, depending on width |
| **Strip** (`serit`) | A single clickable, keyboard-focusable row: the three answers for the window that stops you first, then the other window if one is shown, then the context fill, as far as they fit. One click or `Enter` returns to the last open view |
| **Off** | Nothing above the prompt box |

```mermaid
stateDiagram-v2
    [*] --> Detailed
    Detailed --> Short: ▾ Short or /kota short
    Short --> Detailed: ▴ Details or /kota detailed
    Detailed --> Strip: ─ Strip or /kota strip
    Short --> Strip: ─ Strip or /kota strip
    Strip --> Detailed: click or Enter, if Detailed was last
    Strip --> Short: click or Enter, if Short was last
```

Off is a separate switch (`/kota`, `/kota off`, `/kota on`); turning the band back on restores
the last view. Every view lays out from 20 columns up without overlapping or clipped numbers.
When the height (`maxRows`) is tight, the other-platform table folds into one summary line before
the Detailed view gives way to the Short one. Breakpoints:
[docs/tasarim.md](docs/tasarim.md) (Turkish).

## Auto-compact

Compaction replaces the older part of a long chat with a summary, so the chat can go on. Claude Code
does this by itself. The band leaves that alone unless you ask for an earlier point.

| Your choice | What happens | The band shows |
|---|---|---|
| Nothing (default) | Claude Code compacts at its own threshold; the band starts nothing | `Claude 92%`, faded |
| A lower percentage, with `−` | Once the context reaches it and no reply is running, the band says so and compacts | `75%` |
| `+` back up to Claude's threshold | Claude's own threshold applies again | `Claude 92%`, faded |
| Auto-compact switched off | The band never starts one; Claude Code still compacts at its own threshold | `Claude 92%`, without `−` and `+` |

The numbers are examples. The choice belongs to one chat, moves in steps of 5 from 15% to 95%, and
the smaller of the two percentages always wins. If Claude Code's own auto-compact is off, there is no
threshold to follow, so the band compacts at 75% unless you choose another percentage or switch it
off.

**A default of your own.** The table above is with the plugin option `otoEsik` off (`0`, the default). Set it
to 15-95 and every chat where you chose nothing is compacted past that %, **only as a turn ends**. A switch or a
`−`/`+` press in a chat always wins, and Claude Code's own threshold stays as the safety net. After a compaction
the band waits for 15 points of new context before acting on the default again, so a heavy fixed load (tools,
skills, instructions) cannot make every turn compact. A turn you interrupted is not followed by it.

```mermaid
flowchart TD
    A["Context % read"] --> B{"Did you choose a %<br/>below Claude's?"}
    B -- "no" --> C["Claude Code compacts<br/>at its own threshold"]
    B -- "yes" --> D{"Has the context<br/>reached your %?"}
    D -- "no" --> E["Nothing"]
    D -- "yes" --> F["The band compacts<br/>once no reply is running"]
```

If the context is **already** past the percentage at the moment you choose it, or switch auto-compact
on, the band asks first: `Now` or `After next compact`. No answer for a minute counts as `Now`.

**One scale.** Claude Code may compact in a smaller context window than the model offers, for example 400k
on a 1M model. Every context percentage on the band is a share of that smaller window, so it matches
Claude Code's own context bar.

**Subagents** have their own context, and Claude Code compacts it by itself. The band only counts
those compactions; it never starts or changes them.

> [!TIP]
> **To move Claude's own threshold,** set `autoCompactWindow` in `settings.json` (for example
> `400000`). The band picks the new value up by itself. This is usually better than choosing an early
> percentage: Claude Code tends to prepare its summary ahead of time, while a compaction started by
> the band or by you writes it on the spot and the chat waits. In one long session we looked at, the
> 17 automatic ones took a median of 40 ms and the single manual one 69 s.

<details>
<summary><b>Percentages chosen before 0.11.0</b></summary>

Up to 0.10.6 the percentage was a share of the model's window. The first time a chat is read, a
percentage you chose is converted once to the same number of tokens in the new scale: 30% of 1M is
300k, which becomes 69% of a 433k window. If the result is at or above Claude's own threshold, Claude's
applies. The old default of 75% was not a choice, so those chats now follow Claude.

This includes chats where you only pressed the auto-compact switch. If you had picked exactly 75% by
hand in an older version, choose it again with `−` and `+`: the old record does not say who set it.

</details>

<details>
<summary><b>Backup, retries and waiting times</b></summary>

- **Backup:** if the context goes 10 points past Claude's threshold and nothing has compacted it, the
  band compacts at the end of the turn and says "Claude is late". It does not do this when
  auto-compact is switched off.
- **Never during a reply.** Claude Code can compact in the middle of a turn; the band waits for the end.
- **Retries:** a refused compaction is tried up to 6 times, 2 seconds apart, switching between direct
  compaction and typing `/compact` (the desktop app has no direct one). After that the band says so
  and stops. It tries again when a turn ends at least 5 minutes later, or once the context has dropped
  below the percentage and passes it again.
- **After any compaction,** whoever started it, the band waits 3 minutes and for the next reply's
  figures, so an old percentage never starts a second one.
- **`CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`** lowers Claude's threshold. The figure the band shows for it is
  an approximation from measurements.

</details>

## Updating

Tell your AI assistant **“update”**: the copy you downloaded carries [UPDATE.md](UPDATE.md), which gives it the repository, your version and the safe steps.

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Then run `/reload-plugins` in open chats. Settings carry over, and percentages chosen in an earlier
version are [converted once](#auto-compact). See [CHANGELOG.md](CHANGELOG.md).

If you also use [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office)
(`piksel-ofis`) 2.5.3 or older, turn off **Auto-compact** in its Settings tab: that version can still
start a compaction at its own threshold. The next version of the office no longer does.

## Troubleshooting and FAQ

| Symptom | What to check |
|---|---|
| No band after install | Run `/reload-plugins` in the open chat. The one-line install needs Claude Code 2.1.275 or later. |
| The band vanished | It was probably switched off: type `/kota on`. |
| Wrong language | Set the `dil` option or run `/kota dil en` / `/kota dil tr`. |
| No 5-hour row | The default `gorunum` is `hafta` (weekly only); set it to `hepsi` ([how](#plugin-options)). Plans without a 5-hour window never show one. |
| Two bands, or `2 bands on` | The original `usage-quota` mod is also loaded. In a terminal: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, then `/reload-plugins`. The band never changes that mod's settings; on first install it copies its auto-compact settings and learned pace once. |
| The context % went up after updating to 0.11.0 | It is now measured against the window Claude Code compacts in, like Claude Code's own bar, instead of the model's full window. The chat did not grow. |
| Figures marked old | The usage service could not be read (offline, timeout, 429). The band backs off 2, 5, then 15 minutes, or what the service asks. |
| Settings not remembered | See [If the settings store is corrupted](#if-the-settings-store-is-corrupted) below. |
| The band never compacts by itself | That is the default: `Claude 92%` means Claude Code does it. Choose a lower percentage with `−` to have it earlier. If you did and nothing happens, a series of attempts may have been refused: press **Compact** once. |
| No other-platform table, or its rows are greyed | Kadran is optional and must be running. Grey rows mean Kadran has gone quiet or that platform's figures are old. |

<a name="if-the-settings-store-is-corrupted"></a>
<details>
<summary><b>If the settings store is corrupted</b></summary>

If the engine's store (`~/.claude/plugins/store/kota-bandi_*.json`) is filled with NUL bytes or cut half
way, the band repairs it: it sets the broken file aside under `~/.claude/plugins/data/kota-bandi/bozuk/`,
writes a valid store, restores your settings from the fallback files and tells you once. With several
chats open, only one of them repairs it.

If the repair fails, the band keeps working: each setting stays in its own file under
`~/.claude/plugins/data/kota-bandi/depo/`, and it tries again every minute.

To repair by hand:

1. Back up `~/.claude/plugins/store/kota-bandi_*.json`.
2. Delete it.
3. Run `/reload-plugins`.

</details>

<details>
<summary><b>Does it slow Claude Code down or call a model?</b></summary>

It makes no model calls, except that compacting a chat, whoever starts it, has Claude Code write a
summary. The band runs on one 5-second timer and slows down while a chat is idle; the counts are
under [Resource use](#resource-use).

</details>

## Privacy

<details open>
<summary><b>What the band reads, sends and stores</b></summary>

- **No model calls of its own, no telemetry.** Compacting a chat has Claude Code write the summary.
- **Network:** `api.anthropic.com/api/oauth/usage` (the data of the app's own "Plan usage limits"
  panel), through the session's own credential, which the mod never sees. All chats together ask at
  most every 2 minutes, plus once when a chat opens or reloads (unless asked in the last 20 seconds)
  and when the band is turned back on (unless asked in the last 5). `127.0.0.1` only if Kadran runs. Both hosts are declared in
  `plugin.json` (`network.hosts`). The exact context count goes through Claude Code itself, as
  `/context` does: one token-count request per tool and memory file, which uses no tokens.
- **Kadran token:** read from Kadran's `baglanti.json` (`KADRAN_DIZINI`, `CETVEL_DIZINI`, then
  `%LOCALAPPDATA%\Kadran`, then `%LOCALAPPDATA%\Cetvel`), kept in memory only, never logged, drawn
  or stored. The address is always `http://127.0.0.1:<port>`. The band sends Kadran a hash of the
  chat id, never the id.
- **Files written:** the engine store under `~/.claude/plugins/store/`, the fallback folder
  `~/.claude/plugins/data/kota-bandi/` (including the usage answer's key names, their types
  and the kinds of limit it lists, never your figures or tokens), and `~/.claude/plugins/data/claude-auto-compact/kota-tahmin.json`, the forecast,
  so that Claude Pixel Office can show the same one.
- **Plan names are never shown.**

</details>

## Optional: other platforms through Kadran

[Kadran](https://github.com/yigityildiz0/kadran) (formerly Burette / Cetvel) is a local usage
service (a Rust daemon, Windows) that tracks quotas of other AI tools. Without Kadran the band
works on its own.

<details>
<summary><b>What the band does with Kadran</b></summary>

If Kadran is running, the band lists each connected pool with the share used, polls it every 10
seconds (ETag/304), sends it the Claude figures it already reads, and takes a lease before the
2-minute plan query so only one chat asks. If it goes quiet the band backs off (5 to 60 s), greys
the section, and drops it after 10 minutes.

</details>

## Related projects

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): reads
  this band's forecast, so both show the same pace.
- [Kadran](https://github.com/yigityildiz0/kadran): optional local usage service for other
  platforms.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): the original mod.

## Uninstall

In a terminal (not in the chat):

```
claude plugin uninstall kota-bandi@claude-usage-band
```

Then run `/reload-plugins` in open chats.

<details>
<summary><b>Removing leftover files</b></summary>

`~/.claude/plugins/data/kota-bandi/` can be removed by hand, and so can
`~/.claude/plugins/data/claude-auto-compact/` if you do not use Claude Pixel Office.

</details>

## Development

See [AGENTS.md](AGENTS.md). From the repository root:

```
claude plugin validate --strict .
claude plugin test .
```

<details>
<summary><b>Release zips per view</b> (for maintainers)</summary>

`python scripts/paketle.py` builds one zip per `gorunum` value with that value as the default
(`dist/kota-bandi-<gorunum>-<version>.zip`; `dist/` is not committed). `python scripts/paketle.py
hepsi` builds that view only.

</details>

## License

MIT. Copyright (c) 2026 Anant Raghunath and Yiğit Yıldız. See [LICENSE](LICENSE).

---

<a id="turkce"></a>

<h1 align="center">Kota Bandı <sub>(claude-usage-band)</sub></h1>

<p align="center">
  Planınızda ne kadar hak kaldığını, ne zaman yenileneceğini, bu hızla yetip yetmeyeceğini ve sohbetin ne kadar dolduğunu mesaj kutusunun hemen üstünde gösteren bir Claude Code eklentisi.
</p>

<p align="center">
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest"><img src="https://img.shields.io/github/v/release/yigityildiz0/claude-usage-band?label=s%C3%BCr%C3%BCm" alt="Son sürüm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/yigityildiz0/claude-usage-band?label=lisans" alt="Lisans: MIT"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-eklenti-D97757" alt="Claude Code eklentisi">
  <img src="https://img.shields.io/badge/%C3%A7al%C4%B1%C5%9Ft%C4%B1%C4%9F%C4%B1%20yer-terminal%20%7C%20masa%C3%BCst%C3%BC%20%7C%20mobil-555" alt="Terminalde, masaüstü ve mobil uygulamada çalışır">
  <img src="https://img.shields.io/badge/aray%C3%BCz-TR%20%7C%20EN-2b7bb9" alt="Arayüz Türkçe ve İngilizce">
</p>

<p align="center"><a href="#english">English</a> | <b>Türkçe</b></p>

<p align="center">
  <a href="#kurulum"><img src="https://img.shields.io/badge/Kur-Claude%20Code'a-D97757?style=for-the-badge" alt="Claude Code'a kur"></a>
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases"><img src="https://img.shields.io/badge/S%C3%BCr%C3%BCmler-t%C3%BCm%C3%BC-555?style=for-the-badge" alt="Tüm sürümler"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/De%C4%9Fi%C5%9Fiklik%20g%C3%BCnl%C3%BC%C4%9F%C3%BC-yenilikler-555?style=for-the-badge" alt="Değişiklik günlüğü"></a>
</p>

Kota Bandı, mesaj kutusunun (yazı yazdığınız alanın) hemen üstüne tek bir bant yerleştiren bir Claude Code eklentisidir. Üç soruyu yanıtlar: Ne kadar hakkınız kaldı, ne zaman yenileniyor, bu hızla yeter mi?
Sohbetin ne kadar dolduğunu da gösterir. Sohbet çok uzayınca Claude Code eski bölümü özetleyip yer açar (buna sıkıştırma denir); bunun yüzde kaçta olacağı bantta yazar.
Daha erken olsun isterseniz bir yüzde seçersiniz, sıkıştırmayı o noktada bant başlatır. Hiçbir şey seçmezseniz Claude Code'un kendi zamanlaması geçerlidir.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/band-tr-dark.png">
  <img src="docs/band-tr-light.png" width="880" alt="Bandın üç görünümü alt alta. Ayrıntılı: %34 dolu 5 saat çubuğu ile %46 dolu haftalık çubuk; her birinin altında kalan hak, sıfırlama saati ve dönem sonu tahmini. Yanında %59 dolu bağlam; Mesajlar, Araçlar ve Diğer olarak ayrılmış, altında son sıkıştırma. En altta diğer platformlar tablosu. Kısa: aynı çubuklar tek satırda. Şerit: aynı yanıtlar tek satır yazıyla.">
</picture>

<sub>Bandın kendi yerleşimi, örnek verilerle; gerçek bir hesabın ekran görüntüsü değildir. 5 saat satırı <code>gorunum: hepsi</code> ister (varsayılan yalnız haftalık pencereyi gösterir), diğer platformlar için de <a href="#kadran">Kadran</a> gerekir. Terminalde çubuklar çizgi karakterleriyle çizilir.</sub>

```mermaid
flowchart LR
    U["Planın kullanım verileri"] --> F["Kullanılan ve kalan hak,<br/>tahmini dolma saati"]
    F --> B["Mesaj kutusunun üstündeki bant"]
    C["Sohbetin ne kadar yer kapladığı"] --> B
    C --> A["Yalnız siz bir yüzde seçtiyseniz<br/>sohbeti daha erken sıkıştır"]
```

<p align="center">
  <a href="#bandı-okumak"><img src="https://img.shields.io/badge/Band%C4%B1%20okumak-2b7bb9?style=for-the-badge" alt="Bandı okumak"></a>
  <a href="#nasıl-çalışır"><img src="https://img.shields.io/badge/Nas%C4%B1l%20%C3%A7al%C4%B1%C5%9F%C4%B1r-555?style=for-the-badge" alt="Nasıl çalışır"></a>
  <a href="#sorun-giderme-ve-sss"><img src="https://img.shields.io/badge/S%C4%B1k%20sorulanlar-555?style=for-the-badge" alt="Sık sorulanlar"></a>
</p>

---

Anant Raghunath'ın [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod)
modunun (MIT, sürüm 0.1.6) çatalıdır. Özgün lisans `LICENSE` dosyasında korunur.

> [!NOTE]
> **Uyumluluk:** Yeni modeller ya da Claude Code güncellemeleri, kullanım servisinin verdiği yanıtı
> veya mesaj kutusu çevresinin düzenini değiştirebilir. Bir şey bozulursa GitHub'da hata kaydı
> (issue) açın.

## İçindekiler

- [Hızlı başlangıç](#kurulum)
- [Bandı okumak](#bandı-okumak)
- [Özellikler](#özellikler)
- [Nasıl çalışır](#nasıl-çalışır)
- [Kaynak kullanımı](#kaynak-kullanımı)
- [Kullanım: seçenekler, `/kota`, görünümler](#kullanım)
- [Otomatik sıkıştırma](#otomatik-sıkıştırma)
- [Güncelleme](#güncelleme)
- [Sorun giderme ve SSS](#sorun-giderme-ve-sss)
- [Gizlilik](#gizlilik)
- [İsteğe bağlı: Kadran ile diğer platformlar](#kadran)
- [Kaldırma](#kaldırma) · [Geliştirme](#geliştirme) · [Lisans](#lisans)

## Kurulum

Herhangi bir Claude Code sohbetinde:

```
/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
```

Bu tek satır Claude Code 2.1.275 ve sonrasında çalışır. Sürümünüz tanımazsa önce pazarı ekleyip
oradan kurun:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın. Bant mesaj kutusunun üstünde belirir.
Değerler birkaç saniye içinde, plan sorgulanamadıysa ilk yanıttan sonra dolar. Bant Türkçe açılır.

Kurulum için dosya indirmeniz gerekmez. Yalnız dosyaların çevrimdışı bir kopyasını istiyorsanız
[son sürümün zip'i](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip)
burada.

## Bandı okumak

Önce iki sözcük. **Pencere**, bir kota dönemidir: 5 saatlik ya da haftalık limit gibi. **Bağlam**,
Claude'un o sohbette aklında tuttuğu içeriktir.

Bandın metinleri [`hooks/dil.ts`](hooks/dil.ts), çizimi [`hooks/ciz/`](hooks/ciz), tahmini
[`hooks/tahmin.ts`](hooks/tahmin.ts) içindedir.

| Bantta | Anlamı |
|---|---|
| Başlığın önündeki `●` | Sizi ilk durduracak pencerenin durum rengi: yeşil, kehribar ya da kırmızı. |
| `▲` (şerit noktası ya da çubuk altındaki notun önü) | Gerçek uyarı: O pencere dolu ya da sıfırlanmadan önce bitiyor ve rengi kehribara veya kırmızıya dönmüş. |
| `Kotan sıfırlanmaya kadar rahatça yeter` | Hiçbir pencere sıfırlanmadan önce tehlikede değil. |
| `Bu hızla haftalık limit ~23:15 civarı dolar` | Tahmin: Bu pencere sıfırlanmadan, yaklaşık o saatte dolar. |
| `Haftalık %78 doldu` · `dolmak üzere` | %75'ten itibaren kehribar, %90'dan itibaren kırmızı ("dolmak üzere"). |
| `Limite ulaşıldı · açılış …` | Pencere dolu; gösterilen saatte yeniden açılır. |
| `(tahmini)` | Kaba tahmin: Pencerenin henüz azı görüldü. |
| `●` / `○` anahtarı + `Oto. sıkıştır` | Bu sohbetin otomatik sıkıştırması açık ya da kapalı (masaüstü ve mobil uygulamada kaydırmalı anahtar). |
| `Claude %92` (soluk) | Yüzde seçilmemiş; varsayılan budur. Sohbet Claude Code'un **kendi** eşiğinde sıkışır, bant hiçbir şey başlatmaz. Bağlam bu eşiği geçince kehribara döner. |
| `−  %75  +` | Bu sohbet için **sizin** seçtiğiniz yüzde; %15 ile %95 arası, 5'er adımla. Masaüstü ve mobil uygulamada bağlam çubuğunda bir çentikle de görünür. |
| `Sıkıştır` (`Sıkıştırılıyor…`) | Sohbeti hemen sıkıştırır. |
| `▾ Kısa` · `▴ Ayrıntılı` · `─ Şerit` | Görünümü değiştirir. Seçim tüm sohbetlerde ortaktır. |
| `Haftalık`, `5 saat`, `Haftalık · <model>` | Gösterilen her pencere için bir satır. Bir modelin kendi haftalık sayacı genel uyarıyı tetiklemez. |
| Altı çizili satır adı | Bağlayan pencere: sizi ilk durduracak olan (birden çok genel pencere etkinken). |
| Çubuk `━━━━──┃───` | Dolu kısım kullandığınız orandır; `┃` çentiği, bu hızla giderseniz sıfırlanma anında nereye varacağınızı gösterir (en az 1 puan ilerideyse görünür). |
| `%46 doldu` | Kullanılan oran. %99,6 `%99` yazılır; gerçekten dolmadan `%100` görünmez. |
| `%54 kaldı` | O pencereden kalan hak. |
| `sıfırlama Çar 16:00 (3 g 7 sa)` | Pencerenin ne zaman sıfırlanacağı ve buna ne kadar kaldığı. |
| `Dönem sonu ~%81 dolu` | Bu hızla pencerenin nerede biteceği. |
| `Bitiş ~23:15` | Erken dolacak bir pencerenin altında bitiş saati. Tahmin olduğu için bilerek yuvarlanır: bir saatten yakınsa 5 dakikaya, bir günden yakınsa 15 dakikaya, daha uzaksa tam saate. |
| `Sonraki mesajla başlar` | Pencere henüz başlamadı. |
| `Bağlam 400k · model 1M` | Yüzdenin ölçüldüğü boyut, yani Claude Code'un sıkıştırma yaptığı sınır. Modelin kendi sınırı daha büyükse yanında o da yazar. |
| `%59 doldu · 131k boş` | Bağlam doluluğu (Claude Code'un kendi bağlam çubuğuyla aynı ölçekte) ve boş token. %50'den kehribar, %80'den kırmızı. |
| `● Mesajlar` `● Araçlar` `● Diğer` | Bağlamı neyin doldurduğu. Claude Code'un sıkıştırma için boş tuttuğu pay, çubukta Diğer'in ardından gri çizilir. |
| `Son sıkıştırma 09:00 (Claude) · 367k → 96k · alt ajanlarda 1 sıkıştırma` | Bu sohbetin en son ne zaman sıkıştırıldığı, kimin başlattığı (Claude, bant, elle siz ya da başka bir mod), öncesi ve sonrası, bir de alt ajanların kendi sıkıştırmalarının sayısı. |
| `Hafta 3g 7sa` (Kısa görünüm) | Pencere adı ve sıfırlamaya kalan süre. |
| `% = dolan kısım` | En dar Kısa yerleşimde, yüzdeler "doldu" sözcüğünü yitirdiğinde çıkan açıklama satırı. |
| `Hf %46 doldu · %54 kaldı · 3g 7sa sonra sıfırlanır · bu hızla yeter · Bağlam %59 doldu  ▴ Aç` | Şerit. Pencere erken dolacaksa `bu hızla yeter` yerine `bu hızla ~23:15 biter` yazar. Başka bir pencere de gösteriliyorsa bağlamdan önce o gelir. Dar panelde önce daha az önemli bölümler düşer. Tek tık ya da `Enter` son görünümü geri açar. |
| `Oto Claude %92` · `Oto %75` | Geniş Şerit'in sağı: bu sohbetin sıkıştırılacağı yüzde. |
| `Bağlam zaten %82, eşik olan %75 aşıldı. Otomatik sıkıştırma:` `Şimdi` · `Sonraki sıkıştırma` | Bağlam seçtiğiniz yüzdeyi zaten geçmişken yüzdeyi seçtiğinizde ya da otomatik sıkıştırmayı açtığınızda sorulur. |
| `kota okunamadı (bağlantı kurulamadı) · veriler 5dk önceki` · `bayat (5dk)` | Kullanım servisi okunamadı; gösterilen değerler eski. |
| `2 bant açık` | Özgün usage-quota modu da yüklü. Bkz. [Sorun giderme](#sorun-giderme-ve-sss). |
| `Diğer platformlar · dolu` | Başka yapay zekâ araçlarının kotaları; yalnız [Kadran](#kadran) çalışıyorsa. |

## Özellikler

- **Üç yanıt:** ne kadar hakkınız kaldı, ne zaman sıfırlanıyor, bu hızla yeter mi? Ayrıntılı görünüm
  bunları her pencere için, Kısa ve Şerit ise sizi ilk durduracak pencere için, sığdığı kadar verir.
- **Planınıza uyar:** Planınızda olmayan pencere (Ultra'da 5 saatlik olan) hiç çizilmez; bir modelin
  kendi haftalık sayacı ayrı satırdadır.
- **Erken uyarı:** Bir pencere sıfırlanmadan epey önce bitecekse haber verir; pencere dönemi başına
  bir bildirim, tüm sohbetlerde ortak.
- **İstediğiniz gibi sıkıştırma:** tek tıkla hemen ya da seçtiğiniz daha erken bir yüzdede
  kendiliğinden. Bkz. [Otomatik sıkıştırma](#otomatik-sıkıştırma).
- **Çevrimdışı ve hız sınırı durumları** her görünümde, son bilinen değerlerin yanında açıkça yazılır.
- **Tek bant:** Aynı mod iki pazardan kuruluysa bir kopya çizer, öteki sessiz kalır
  (`hooks/sahip.ts`).
- **Boştayken az iş yapar:** Bkz. [Kaynak kullanımı](#kaynak-kullanımı).

## Nasıl çalışır

```mermaid
flowchart LR
    U["Kullanım servisi<br/>api.anthropic.com/api/oauth/usage<br/>(sohbet açılınca, sonra en çok 2 dk'da bir)"] --> P["Plan okuması<br/>hooks/plan.ts"]
    R["Her Claude yanıtının<br/>taşıdığı değerler"] --> P
    S["Oturumun bağlam kullanımı<br/>$.session.usage"] --> C["Bağlam doluluğu<br/>Mesajlar / Araçlar / Diğer"]
    P --> L["Öğrenilen hız<br/>son 8 pencerenin ortancası"]
    K["Kadran (isteğe bağlı)<br/>127.0.0.1 EWMA hızı"] -.-> F
    P --> F["Tahmin<br/>hooks/tahmin.ts"]
    L --> F
    F --> B["Mesaj kutusunun üstündeki bant"]
    C --> B
    F --> T["Erken bitiş bildirimi<br/>pencere başına bir kez"]
    C --> A["Otomatik sıkıştırma<br/>yalnız sizin seçtiğiniz yüzdede"]
```

Okumalar kullanım servisinden ve her yanıtın zaten taşıdığı değerlerden gelir; tahmin bu
pencerenin hızını olağan hızınızla harmanlar. Bağlam doluluğu bandın bağlam satırını, bir
yüzde seçtiyseniz erken sıkıştırmayı da besler. Kadran isteğe bağlıdır, yalnızca hız tahminini
keskinleştirir (kesikli çizgi).

<details>
<summary><b>Tahmin nasıl hesaplanır</b> (adım adım)</summary>

Hesabın tamamı `hooks/tahmin.ts` dosyasındadır; yalnız okunan değere, saate ve hıza bağlıdır.

1. **Olağan hızınız.** Her pencere değişiminde önceki pencerenin tepe değeri saklanır; son 8
   tepenin ortancası pencere başına olağan kullanımınızdır (bir şey öğrenilene dek %50).
2. **Bu pencerenin hızı.** `kendi = (dolan − atla) / geçen`. `atla`, yeniden açılan bir sohbetin
   ilk yanıtının eski bağlamı yeniden okurken yaptığı tek seferlik sıçramadır; kullanılan oranda kalır
   ama hıza katılmaz.
3. **Harman.** `ağırlık = geçen / (geçen + 0,25 × pencere)`; yani pencerenin dörtte biri geçince
   kendi hızı yarı yarıya sayılır:
   `hız = ağırlık × kendi + (1 − ağırlık) × olağan / pencere`.
4. **Kadran'ın hızı (isteğe bağlı).** Kadran aynı pencere için tahmin tutuyorsa (iki
   sıfırlama saati arasında en çok 10 dakika fark varsa) ve bu tahmin pencerenin izin verdiğinden hızlı değilse (5 saatlikte saatte %100, haftalıkta
   saatte %20) onun EWMA hızı kullanılır. Bir gün ve üstü pencerelerde yalnız doğrulanmış
   (`hazir`) tahmin sayılır ve 4 × (dolan + 1) / geçen ile sınırlanır; kısa bir yoğunluk tüm
   haftanın hızı diye okunmaz.
5. **Bitiş saati.** `öngörülen = dolan + hız × kalan` ve `bitiş = şimdi + (100 − dolan) / hız`.
   Pencere ancak `öngörülen` sıfırlamadan en az bir dakika önce %100'e varıyorsa "dolar".
   Gösterilen saat yuvarlanır; böylece her okumada oynamaz.
6. **Kaba ya da sağlam.** Pencere açıldığından beri 3 tam yüzdeden az dolduysa, pencerenin dörtte
   biri geçmeden ya da hiç geçmiş pencere öğrenilmemişken yarısı geçmeden tahmin `(tahmini)` diye
   işaretlenir.
7. **Renk.** Dolan %75 ve üstü kehribar, %90 ve üstü kırmızı. Sağlam bir bitiş tahmini %30'dan
   kehribara, %85'ten kırmızıya çeker; kaba bir tahmin %60'tan kehribara. Yeni başlayan
   pencere, hız ne olursa olsun yeşildir. Başlığın önündeki nokta daha katıdır: Sağlam bir bitiş
   tahmininde %30'un altında da en az kehribar olur, çubuk ise yeşil kalır.
8. **Bağlayan pencere.** Önce dolu pencere (birden çoksa en geç yeniden açılacak olan), yoksa önce dolacak olan, yoksa en çok
   dolan (eşitlikte haftalık). Model sayaçları hiçbir zaman bağlamaz.
9. **Erken uyarı.** Sağlam bir tahmin sıfırlamadan en az 15 dakika önce bitiyor, en az %30
   dolmuş, bu 90 saniye sürmüş ve (Kadran aralık veriyorsa) alt ucu da bitiyorsa bildirim çıkar.
   Pencere başına bir kez, tüm sohbetler için.

</details>

## Kaynak kullanımı

Bant 5 saniyelik tek bir zamanlayıcıyla çalışır. Sohbet 2 dakika boş kalınca işlerin çoğu 2 kat,
10 dakikadan sonra 4 kat, bir saatten sonra 8 kat seyrekleşir. Bir yanıt, ölçüm ya da komut
gelince olağan sıklığa döner.

| Boşta geçen 1 dakikada | 0.10.6 | 0.11.0 |
|---|---|---|
| Zamanlayıcı uyanması | 81 | 12 |
| Bağlam dökümü sayımı | 22 | 1 |
| Dosya okuması | 194 | 10-12 |

Ölçüm yöntemi: Bir test ([`tests/basarim.test.tsx`](tests/basarim.test.tsx)) benzetilmiş bir sohbet
açar, onu bir dakika boş bırakır ve bandın yaptığı işleri sayar; 0.10.6 da aynı yolla sayıldı.
Bunlar çağrı sayılarıdır, işlemci ya da bellek ölçümü değildir.

<details>
<summary><b>Hangi iş ne sıklıkta yapılır</b></summary>

| İş | Sıklık |
|---|---|
| Claude Code'un elindeki değerleri (bağlam, limitler) okumak | 5 saniyede bir |
| Bağlam dökümü | toplam değişince; değişmezse dakikada bir (10 dakika boş kaldıktan sonra 5 dakikada bir) |
| Kullanım servisine sormak | tüm sohbetler için toplam en çok 2 dakikada bir; ayrıca sohbet açılınca ya da yeniden yüklenince (son 20 saniyede sorulmadıysa) ve bant yeniden açılınca (son 5 saniyede sorulmadıysa) |
| Araçların ve bellek dosyalarının kesin sayımı | %2'den çok değişince, yoksa 12 saatte bir; tek sohbet hepsi için sayar, görünüm Şerit ya da Kapalı iken sayılmaz |
| Kadran (çalışıyorsa) | 10 saniyede bir |
| Tahmin dosyası | değişince en çok 30 saniyede bir, yoksa 2 dakikada bir |
| Eski dosyaların temizliği | günde bir |

Temizlik eski sohbet ayarlarını ve önceki sürümlerden kalanları siler. Açık sohbetin kendi ayarı her
zaman korunur. Yalnız ayar deposu bozukken kullanılan yedek klasörde 90 günden eski ya da en yeni 100'ün
dışında kalan dosyalar silinir. Silme için bilgisayarda `node` bulunmalıdır; yoksa dosyalar yerinde kalır.
Bant yalnız görünen bir şey değişince yeniden çizilir.

</details>

## Kullanım

### Eklenti seçenekleri

Bir seçeneği değiştirmek için sohbete şunu yazıp yönergeleri izleyin:

```
/plugin configure kota-bandi@claude-usage-band
```

Ya da terminalde (sohbete değil) ayarlayın. Örneğin 5 saatlik dahil bütün pencereleri görmek için:

```
claude plugin install kota-bandi@claude-usage-band --config gorunum=hepsi
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın.

| Seçenek | Değerler | Varsayılan |
|---|---|---|
| `dil` | `tr`, `en`, `otomatik` (Claude Code'un `language` ayarı, sonra `LC_ALL` / `LC_MESSAGES` / `LANG`, sonra sistem yerel ayarı) | `tr` |
| `gorunum` (bant görünümü) | `hafta` haftalık pencere · `hafta-model` haftalık + bir modelin haftalık sayacı · `hepsi` planın tüm pencereleri · `baglam` yalnız bağlam | `hafta` |
| `otoEsik` (varsayılan sıkıştırma eşiği) | `0` kapalı · `15`-`95`: seçim yapmadığınız sohbetlerde bant bu yüzde geçilince tur sonunda sıkıştırır | `0` |

Bağlam doluluğu her zaman görünür. Tahminler ve uyarılar gösterilen pencereleri izler.

### `/kota` komutu

| Komut | Etkisi |
|---|---|
| `/kota` | Bandı açar ya da kapatır (kalıcı); seçtiğiniz yüzde, bant kapalıyken de çalışır |
| `/kota ayrıntılı` (`detaylı`, `detailed`) | Ayrıntılı görünüm |
| `/kota kısa` (`short`) | Kısa görünüm |
| `/kota şerit` (`strip`, `mini`; eski `gizli`, `gizle`) | Tek satırlık şerit |
| `/kota kapat` (`off`) / `/kota aç` (`on`, `show`) | Bandı gizler ya da gösterir |
| `/kota dil tr` · `/kota dil en` · `/kota dil otomatik` | Dili anında değiştirir (`/kota lang tr\|en\|auto` da olur); saklanır ve sohbetler arasında eşitlenir |

### Görünümler

| Görünüm | Gösterdiği |
|---|---|
| **Ayrıntılı** (`detayli`) | Başlık, denetimler, gösterilen her pencere için altında üç yanıt olan bir çubuk, bağlam dökümü, son sıkıştırma ve Kadran çalışıyorsa diğer platformlar tablosu |
| **Kısa** (`kisa`) | Tek satırlık başlık, denetimler ve etiketli çubuklar; genişliğe göre tek satırda, iki satırda ya da her biri ayrı satırda |
| **Şerit** (`serit`) | Tek satır, tıklanabilir ve klavyeyle odaklanabilir: Sizi önce durduracak pencerenin üç yanıtı, varsa öteki pencere, ardından bağlam doluluğu; sığdığı kadar. Tek tık ya da `Enter` son açık görünüme döner |
| **Kapalı** | Mesaj kutusunun üstünde hiçbir şey yok |

```mermaid
stateDiagram-v2
    [*] --> Ayrintili
    Ayrintili --> Kisa: ▾ Kısa ya da /kota kısa
    Kisa --> Ayrintili: ▴ Ayrıntılı ya da /kota ayrıntılı
    Ayrintili --> Serit: ─ Şerit ya da /kota şerit
    Kisa --> Serit: ─ Şerit ya da /kota şerit
    Serit --> Ayrintili: tık ya da Enter, son açık Ayrıntılıysa
    Serit --> Kisa: tık ya da Enter, son açık Kısaysa
```

Kapalı ayrı bir anahtardır (`/kota`, `/kota kapat`, `/kota aç`); bant yeniden açılınca son
görünüm geri gelir. Her görünüm 20 sütundan başlayarak sayılar binmeden ve kırpılmadan yerleşir.
Yükseklik (`maxRows`) darsa Ayrıntılı görünüm Kısa'ya düşmeden önce diğer platformlar tablosu
tek satırlık özete katlanır. Kırılımlar: [docs/tasarim.md](docs/tasarim.md).

## Otomatik sıkıştırma

Sıkıştırma, uzun bir sohbetin eski bölümünün yerine özetini koyar; sohbet böylece sürebilir. Claude
Code bunu kendiliğinden yapar. Siz daha erken bir nokta istemedikçe bant buna karışmaz.

| Seçiminiz | Ne olur | Bantta yazan |
|---|---|---|
| Hiçbiri (varsayılan) | Claude Code kendi eşiğinde sıkıştırır, bant bir şey başlatmaz | `Claude %92`, soluk |
| `−` ile daha düşük bir yüzde | Bağlam o yüzdeye varınca ve süren bir yanıt yokken bant haber verip sıkıştırır | `%75` |
| `+` ile yeniden Claude'un eşiğine | Yine Claude'un kendi eşiği geçerli olur | `Claude %92`, soluk |
| Otomatik sıkıştırma kapalı | Bant hiç başlatmaz, Claude Code kendi eşiğinde yine sıkıştırır | `Claude %92`; `−` ve `+` görünmez |

Sayılar örnektir. Seçim yalnız o sohbet içindir, %15 ile %95 arasında 5'er adımla değişir ve iki
yüzdeden küçük olanı geçerlidir. Claude Code'un kendi otomatik sıkıştırması kapalıysa uyulacak bir
eşik yoktur; o durumda bant, siz başka bir yüzde seçmedikçe ya da kapatmadıkça %75'te sıkıştırır.

**Kendi varsayılanınız.** Yukarıdaki tablo `otoEsik` eklenti ayarı kapalıyken (`0`, varsayılan) geçerlidir.
15-95 arası bir değer verirseniz, seçim yapmadığınız her sohbet o yüzde geçilince, **yalnız tur bitince**
sıkıştırılır. Sohbetteki anahtar ya da `−`/`+` basışı her zaman üstündür, Claude Code'un kendi eşiği güvenlik ağı
olarak kalır. Bir sıkıştırmadan sonra bant, varsayılanı yeniden uygulamak için 15 puanlık yeni bağlam birikmesini
bekler; ağır sabit yük (araçlar, beceriler, talimatlar) her turda yeniden sıkıştırtamaz. Sizin kestiğiniz turun
ardından başlamaz.

```mermaid
flowchart TD
    A["Bağlam yüzdesi okundu"] --> B{"Claude'unkinden düşük<br/>bir yüzde seçtiniz mi?"}
    B -- "hayır" --> C["Claude Code kendi<br/>eşiğinde sıkıştırır"]
    B -- "evet" --> D{"Bağlam sizin<br/>yüzdenize vardı mı?"}
    D -- "hayır" --> E["Bir şey yapılmaz"]
    D -- "evet" --> F["Süren yanıt yoksa<br/>bant sıkıştırır"]
```

Yüzdeyi seçtiğiniz ya da otomatik sıkıştırmayı açtığınız anda bağlam o yüzdeyi **zaten** geçmişse
bant önce sorar: `Şimdi` ya da `Sonraki sıkıştırma`. Bir dakika yanıtsız kalan soru `Şimdi` sayılır.

**Tek ölçek.** Claude Code, modelin sunduğundan küçük bir bağlam penceresinde sıkıştırma yapabilir; örneğin 1M
bağlamlı bir modelde 400k. Banttaki bütün bağlam yüzdeleri bu küçük pencerenin payıdır, bu yüzden
Claude Code'un kendi bağlam çubuğuyla aynı sayıyı gösterir.

**Alt ajanların** bağlamı ayrıdır ve onu Claude Code kendisi sıkıştırır. Bant bu sıkıştırmaları
yalnız sayar; başlatmaz, değiştirmez.

> [!TIP]
> **Claude'un kendi eşiğini değiştirmek için** `settings.json` içinde `autoCompactWindow` değerini
> ayarlayın (ör. `400000`). Bant yeni değeri kendiliğinden okur. Bu yol çoğu zaman erken bir yüzde
> seçmekten iyidir: Claude Code özetini genellikle önceden hazırlar, oysa bandın ya da sizin
> başlattığınız sıkıştırma özeti o anda yazar ve sohbet bekler. İncelediğimiz uzun bir oturumda 17
> otomatik sıkıştırmanın ortanca süresi 40 ms, elle başlatılan tek sıkıştırmanınki 69 saniyeydi.

<details>
<summary><b>0.11.0'dan önce seçilmiş yüzdeler</b></summary>

0.10.6'ya kadar yüzde, modelin penceresinin payıydı. Elle seçtiğiniz bir yüzde, sohbet ilk
okunduğunda bir kez, yeni ölçekte aynı token sayısına denk gelecek biçimde çevrilir: 1M'nin %30'u
300k'dır, bu da 433k'lık pencerenin %69'u eder. Sonuç Claude'un eşiğine eşit ya da ondan yüksekse
Claude'un eşiği geçerli olur. Eski varsayılan %75 bir seçim sayılmaz; o sohbetler artık Claude'a
uyar.

Yalnız otomatik sıkıştırma anahtarına bastığınız sohbetler de buna dahildir. Eski sürümde %75'i elle
seçtiyseniz `−` ve `+` ile yeniden seçin; eski kayıt yüzdeyi kimin koyduğunu söylemiyor.

</details>

<details>
<summary><b>Yedek, yeniden deneme ve bekleme süreleri</b></summary>

- **Yedek:** Bağlam Claude'un eşiğini 10 puan geçtiği hâlde sıkıştırma olmadıysa bant yanıt bitince
  sıkıştırır ve "Claude gecikti" der. Otomatik sıkıştırma kapalıysa bunu yapmaz.
- **Yanıt sürerken asla:** Claude Code yanıtın ortasında da sıkıştırabilir, bant ise yanıtın
  bitmesini bekler.
- **Yeniden deneme:** Reddedilen sıkıştırma 2 saniye arayla en çok 6 kez denenir; doğrudan sıkıştırma
  ile `/compact` yazmak arasında geçilir (masaüstü uygulamasında doğrudan yol yoktur). Hepsi
  reddedilirse bant bunu söyleyip durur. En az 5 dakika sonra bir yanıt bittiğinde ya da bağlam
  yüzdenin altına inip onu yeniden geçtiğinde bir daha dener.
- **Her sıkıştırmadan sonra,** kim başlatmış olursa olsun, bant 3 dakika ve bir sonraki yanıtın
  değerlerini bekler; eski bir yüzde ikinci bir sıkıştırma başlatmaz.
- **`CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`** Claude'un eşiğini düşürür. Bandın bunun için gösterdiği sayı
  ölçümlere dayanan bir yaklaşıktır.

</details>

## Güncelleme

Yapay zekâ asistanına **“güncelle”** demek yeterli: indirilen klasördeki [UPDATE.md](UPDATE.md) ona depoyu, kurulu sürümü ve güvenli adımları söyler.

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın. Ayarlar korunur, önceki sürümde seçilmiş
yüzdeler [bir kez çevrilir](#otomatik-sıkıştırma). Bkz. [CHANGELOG.md](CHANGELOG.md).

[Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office) (`piksel-ofis`) 2.5.3 ya da
daha eskisi de kuruluysa Ayarlar sekmesindeki **Oto-sıkıştırma** seçeneğini kapatın; o sürüm kendi
eşiğinde sıkıştırma başlatabilir. Ofisin sonraki sürümü başlatmaz.

## Sorun giderme ve SSS

| Belirti | Ne bakılır |
|---|---|
| Kurulumdan sonra bant yok | Açık sohbette `/reload-plugins` çalıştırın. Tek satırlık kurulum Claude Code 2.1.275 ve sonrasını ister. |
| Bant kayboldu | Büyük olasılıkla kapatılmıştır: `/kota aç` yazın. |
| Dil yanlış | `dil` seçeneğini ayarlayın ya da `/kota dil tr` / `/kota dil en` çalıştırın. |
| 5 saat satırı yok | Varsayılan `gorunum` `hafta`dır (yalnız haftalık); `hepsi` yapın ([nasıl](#eklenti-seçenekleri)). 5 saatlik penceresi olmayan planlarda hiç görünmez. |
| İki bant ya da `2 bant açık` | Özgün `usage-quota` modu da yüklü. Terminalde: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, sonra `/reload-plugins`. Bant o modun ayarlarına dokunmaz; ilk kurulumda otomatik sıkıştırma ayarlarını ve öğrenilen hızı bir kez kopyalar. |
| 0.11.0'dan sonra bağlam yüzdesi yükseldi | Yüzde artık modelin tam penceresine değil, Claude Code'un kendi çubuğundaki gibi sıkıştırma yaptığı pencereye göre ölçülür. Sohbet büyümedi. |
| Değerler eski diye işaretli | Kullanım servisi okunamadı (çevrimdışı, zaman aşımı, 429). Bant 2, 5, sonra 15 dakika ya da servisin istediği kadar bekler. |
| Ayarlar hatırlanmıyor | Aşağıdaki [Ayar deposu bozulursa](#ayar-deposu-bozulursa) bölümüne bakın. |
| Bant kendiliğinden hiç sıkıştırmıyor | Varsayılan budur: `Claude %92`, işi Claude Code'un yaptığını söyler. Daha erken olsun isterseniz `−` ile düşük bir yüzde seçin. Seçtiğiniz hâlde bir şey olmuyorsa denemeler reddedilmiş olabilir: bir kez **Sıkıştır**'a basın. |
| Diğer platformlar tablosu yok ya da satırları soluk | Kadran isteğe bağlıdır ve çalışıyor olmalıdır. Soluk satır, Kadran'ın sustuğunu ya da o platformun verisinin eskidiğini gösterir. |

<a name="ayar-deposu-bozulursa"></a>
<details>
<summary><b>Ayar deposu bozulursa</b></summary>

Motorun ayar deposu (`~/.claude/plugins/store/kota-bandi_*.json`) NUL baytlarla dolar ya da yarım kalırsa
bant bunu kendisi onarır: bozuk dosyayı `~/.claude/plugins/data/kota-bandi/bozuk/` altına alır, geçerli
bir depo yazar, ayarlarınızı yedekten geri yükler ve bir kez bildirir. Birden çok sohbet açıksa onarımı
yalnız biri yapar.

Onarım başarısız olursa bant çalışmayı sürdürür: her ayarı `~/.claude/plugins/data/kota-bandi/depo/`
altında kendi dosyasında tutar ve dakikada bir yeniden dener.

Elle onarım:

1. `~/.claude/plugins/store/kota-bandi_*.json` dosyasını yedekleyin.
2. Dosyayı silin.
3. `/reload-plugins` çalıştırın.

</details>

<details>
<summary><b>Claude Code'u yavaşlatır mı, model çağırır mı?</b></summary>

Bant model çağırmaz; yalnız sıkıştırma sırasında, kim başlatırsa başlatsın, özeti Claude Code
modele yazdırır. Bant 5 saniyelik tek bir zamanlayıcıyla çalışır ve sohbet boş kaldıkça seyrekleşir.
Sayılar [Kaynak kullanımı](#kaynak-kullanımı) bölümündedir.

</details>

## Gizlilik

<details open>
<summary><b>Bandın okuduğu, gönderdiği ve sakladığı</b></summary>

- **Bandın kendi model çağrısı yok, telemetri yok.** Sıkıştırmada özeti Claude Code modele yazdırır.
- **Ağ:** `api.anthropic.com/api/oauth/usage` (uygulamanın kendi "Plan usage limits" panelinin
  verisi), oturumun kendi kimlik bilgisiyle; mod bu bilgiyi hiç görmez. Tüm sohbetler birlikte en çok
  2 dakikada bir sorar; ayrıca sohbet açılınca ya da yeniden yüklenince (son 20 saniyede
  sorulmadıysa) ve bant yeniden açılınca (son 5 saniyede sorulmadıysa) bir kez daha sorulur. `127.0.0.1` yalnız Kadran çalışıyorsa. İki adres de `plugin.json` içinde bildirilir
  (`network.hosts`). Bağlamın kesin sayımı `/context` komutundaki gibi Claude Code üzerinden yapılır:
  araç ve bellek dosyası başına bir token sayım isteği gider, bu istekler token harcamaz.
- **Kadran jetonu:** Kadran'ın `baglanti.json` dosyasından okunur (`KADRAN_DIZINI`,
  `CETVEL_DIZINI`, sonra `%LOCALAPPDATA%\Kadran`, sonra `%LOCALAPPDATA%\Cetvel`), yalnız bellekte
  tutulur; asla günlüğe yazılmaz, çizilmez, saklanmaz. Adres her zaman `http://127.0.0.1:<port>`.
  Bant Kadran'a sohbet kimliğinin kendisini değil, ondan üretilen özet kodu (hash) gönderir.
- **Yazılan dosyalar:** `~/.claude/plugins/store/` altındaki motor deposu, yedek klasör
  `~/.claude/plugins/data/kota-bandi/` (kullanım yanıtının anahtar adları, türleri ve
  limit çeşitleri dahil; kullanım değerleriniz ya da jeton asla) ve `~/.claude/plugins/data/claude-auto-compact/kota-tahmin.json`. Sonuncusu
  tahmindir; Claude Pixel Office de aynısını gösterebilsin diye yazılır.
- **Abonelik planı adları asla gösterilmez.**

</details>

<a name="kadran"></a>

## İsteğe bağlı: Kadran ile diğer platformlar

[Kadran](https://github.com/yigityildiz0/kadran) (eski adıyla Burette / Cetvel), başka yapay zekâ
araçlarının kotalarını izleyen yerel bir kullanım servisidir (Rust daemon, Windows). Kadran
olmadan bant tek başına çalışır.

<details>
<summary><b>Bant Kadran ile ne yapar</b></summary>

Kadran çalışıyorsa bant, bağlı her platformu kullanılan oranla listeler, servisi 10 saniyede
bir yoklar (ETag/304) ve zaten okuduğu Claude değerlerini ona gönderir. Plan sorgusunu yalnız bir
sohbet yapsın diye önce Kadran'dan sırayı alır. Servis susarsa bant bekleme süresini artırır (5-60
sn), bölümü soluklaştırır ve 10 dakika sonra kaldırır.

</details>

## İlişkili projeler

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): bu bandın
  tahminini okur, ikisi aynı hızı gösterir.
- [Kadran](https://github.com/yigityildiz0/kadran): diğer platformlar için isteğe bağlı yerel
  kullanım servisi.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): özgün mod.

## Kaldırma

Terminalde (sohbete değil):

```
claude plugin uninstall kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın.

<details>
<summary><b>Kalan dosyaları silmek</b></summary>

`~/.claude/plugins/data/kota-bandi/` elle silinebilir. Claude Pixel Office kullanmıyorsanız
`~/.claude/plugins/data/claude-auto-compact/` klasörünü de silebilirsiniz.

</details>

## Geliştirme

Bkz. [AGENTS.md](AGENTS.md). Depo kökünden:

```
claude plugin validate --strict .
claude plugin test .
```

<details>
<summary><b>Görünüme göre sürüm zip'leri</b> (bakımcılar için)</summary>

`python scripts/paketle.py` her `gorunum` değeri için o değeri varsayılan yapan ayrı bir zip
üretir (`dist/kota-bandi-<gorunum>-<sürüm>.zip`; `dist/` depoya girmez). `python
scripts/paketle.py hepsi` yalnız o görünümü üretir.

</details>

## Lisans

MIT. Copyright (c) 2026 Anant Raghunath ve Yiğit Yıldız. Bkz. [LICENSE](LICENSE).
