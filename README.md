<a id="english"></a>

<p align="center">
  <img src=".claude-plugin/icon.png" width="96" alt="Kota Bandı icon: two green usage bars with a grey pace tick above a blue context bar, on a dark rounded square">
</p>

<h1 align="center">Kota Bandı <sub>(claude-usage-band)</sub></h1>

<p align="center">
  A Claude Code plugin that shows how much of your plan is used, when it will run out, and how full the context is, right above the prompt box. It compacts the chat before it overflows.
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
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip"><img src="https://img.shields.io/badge/Download-latest%20zip-2ea44f?style=for-the-badge&logo=github" alt="Download the latest release zip"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Install-in%20Claude%20Code-D97757?style=for-the-badge" alt="Install in Claude Code"></a>
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases"><img src="https://img.shields.io/badge/Releases-all%20versions-555?style=for-the-badge" alt="All releases"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Changelog-what's%20new-555?style=for-the-badge" alt="Changelog"></a>
</p>

Kota Bandı is a Claude Code plugin that shows how much of your plan you’ve used, just above the box where you type.
If you’re on track to hit a limit before it resets, the band estimates when.
It also shows how much room is left in the chat and automatically condenses the conversation when it reaches the threshold you set.

```mermaid
flowchart LR
    U["Plan usage figures"] --> F["How much you've used<br/>and when you might hit a limit"]
    F --> B["Band above the typing box"]
    C["How much room the chat takes up"] --> B
    C --> A["Condense the chat<br/>when it reaches the threshold"]
```

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Install-D97757?style=for-the-badge" alt="Install"></a>
  <a href="#reading-the-band"><img src="https://img.shields.io/badge/Read%20the%20band-2b7bb9?style=for-the-badge" alt="Read the band"></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/How%20it%20works-555?style=for-the-badge" alt="How it works"></a>
  <a href="#troubleshooting-and-faq"><img src="https://img.shields.io/badge/FAQ-555?style=for-the-badge" alt="FAQ"></a>
</p>

---

It is for people who hit a Claude Code limit or a full context in the middle of work and want to
see it coming. The band shows the **used** share of each window of your plan (weekly, the 5-hour
window on plans that have one, and per-model weekly counters), forecasts the run-out time at the
current pace, shows the context fill with its size (200k or 1M), and runs auto-compact. The
interface is in **English or Turkish** from the same code.

This is a fork of Anant Raghunath's
[usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) mod (MIT, version
0.1.6). The original license is kept in `LICENSE`.

> [!NOTE]
> **Compatibility:** new models or Claude Code updates can change what the usage service returns
> or how the prompt area is laid out. If something breaks, please open an issue.

## Contents

- [Quick start](#install)
- [What it looks like](#what-it-looks-like)
- [Reading the band](#reading-the-band)
- [Features](#features)
- [How it works](#how-it-works)
- [Usage: options, `/kota`, views](#usage)
- [Auto-compact](#auto-compact)
- [Sharing with Piksel Ofis](#sharing-with-piksel-ofis)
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

Afterwards, run `/reload-plugins` in open chats. The band appears above the prompt box; its
figures fill in after the first reply.

The [Download](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip)
button always points at the zip of the latest release, for an offline copy of the plugin files.
The marketplace commands above are the supported way to install and update.

## What it looks like

A text approximation of the **Detailed** view in the terminal (English interface, a plan without
a 5-hour window, 1M context). Exact layout, widths and dates depend on the window size and the
moment; this is not a screenshot.

```text
● Quota on track until reset   ● Auto-compact  −  75%  +   Compact   ▾ Compact   ─ Strip

Claude
Weekly    ━━━━━━━━━━━━━━━━━━────────┃──────────────────    41% used
~58% used at reset · resets Mon 10:00 (3d 4h)

Context 1M                                     23% used · 768k free
━━━━━━━━━━━━━━━━────────────────────────────────────────────────────
● Messages                                                     180k
● Tools                                                         35k
● Other                                                         17k
```

The same state in the one-line **Strip** view:

```text
● Wk 41% used · Context 23% used  ▴ Open                    Auto 75%
```

## Reading the band

Every item, with its English and Turkish text. All strings come from
[`hooks/dil.ts`](hooks/dil.ts); behaviour from [`hooks/register.tsx`](hooks/register.tsx) and
[`hooks/tahmin.ts`](hooks/tahmin.ts).

| On the band (EN / TR) | Meaning |
|---|---|
| `●` before the headline | Status colour of the window that holds you back first: green, amber or red. |
| `▲` (strip dot, or before a bar's note) | That window is full or runs out before its reset at this pace. |
| `Quota on track until reset` / `Kotan sıfırlanmaya kadar rahatça yeter` | No window is at risk before its reset. |
| `At this pace, weekly limit runs out ~23:12` / `Bu hızla haftalık limit ~23:12 civarı dolar` | Forecast: this window fills before it resets, around that time. |
| `Weekly 78% used` / `Haftalık %78 doldu` · `nearly out` / `dolmak üzere` | Amber from 75% used, red ("nearly out") from 90%. |
| `Limit reached · resets …` / `Limite ulaşıldı · açılış …` | The window is full; it opens again at the time shown. |
| `(est.)` / `(tahmini)` | A rough forecast: too little of the window has been seen yet. |
| `●` / `○` switch + `Auto-compact` / `Oto. sıkıştır` | Auto-compact for this chat, on or off (a toggle switch in the desktop and mobile apps). |
| `−  75%  +` | This chat's auto-compact threshold, 15% to 95% in steps of 5. Default 75%. |
| `Claude 37%` / `Claude %37` | Claude Code's **own** auto-compact threshold, as a share of the model's context window. Shown only while auto-compact is on and the engine's threshold is at or under the band's. The engine then compacts first and the band stands back (no ask, no compaction of its own). If the context passes Claude's threshold by 10 points and Claude still has not compacted, the band takes over at the end of the turn. |
| `Compact` / `Sıkıştır` (`Compacting…` / `Sıkıştırılıyor…`) | Compacts the chat now. |
| `▾ Compact` · `▴ Details` · `─ Strip` / `▾ Kısa` · `▴ Ayrıntılı` · `─ Şerit` | Switch view. The choice is shared by all chats. |
| `Weekly`, `5-hour`, `Weekly · <model>` / `Haftalık`, `5 saat`, `Haftalık · <model>` | One row per shown window. A model's own weekly counter never raises the general warning. |
| Underlined row label | The binding window: the one that stops you first (when more than one general window is active). |
| Bar `━━━━──┃───` | The filled part is the used share; the `┃` tick is where the current pace ends at the reset (shown when at least 1 point ahead). |
| `41% used` / `%41 doldu` | Used share. 99.6% reads `99%`: never full until 100%. |
| `~58% used at reset · resets Mon 10:00 (3d 4h)` / `Dönem sonu ~%58 dolu · sıfırlama Pzt 10:00 (3 g 4 sa)` | Where this pace ends the window, and when it resets. |
| `Runs out ~23:12 · resets …` / `Bitiş ~23:12 · sıfırlama …` | The run-out time under a window that will fill early. |
| `Starts on next message` / `Sonraki mesajla başlar` | The window has not started yet. |
| `Context 1M` / `Bağlam 1M` | The model's context window size (`200k`, `1M`). |
| `23% used · 768k free` / `%23 doldu · 768k boş` | Context fill and the free tokens. Amber from 50%, red from 80%. |
| `● Messages` `● Tools` `● Other` / `Mesajlar` `Araçlar` `Diğer` | What fills the context. On the bar, Other and the autocompact buffer share one grey run. |
| `Week 3d 4h` (Compact view) / `Hafta 3g 4sa` | Window name with the time left until its reset. |
| `% = share used` / `% = dolan kısım` | Legend in the narrowest Compact layout, where the percentages lose their `used` word. |
| `Wk 41% used · Context 23% used  ▴ Open` / `Hf %41 doldu · Bağlam %23 doldu  ▴ Aç` | The Strip: tightest window and context fill. One click or `Enter` reopens the last view. |
| `Auto 75%` / `Oto %75` · `Auto Claude 37%` / `Oto Claude %37` | Right side of a wide Strip: the auto-compact threshold, or the engine's when it comes first. |
| `Context is already at 82% (above 75% threshold). Auto-compact:` `Now` · `After next compact` | Asked when you turn auto-compact on, or change the threshold, while the context is already past it. |
| `quota unavailable (offline) · data 5m old` · `stale (5m)` / `kota okunamadı … · bayat (5dk)` | The usage service could not be read; the figures shown are old. |
| `2 bands on` / `2 bant açık` | The original usage-quota mod is loaded too. See [Troubleshooting](#troubleshooting-and-faq). |
| `Other platforms · used` / `Diğer platformlar · dolu` | Quotas of other AI tools, only when [Kadran](#optional-other-platforms-through-kadran) runs. |

## Features

- **Used share of every window:** each limit shows what is used (`91% used` / `%91 doldu`); the
  bar fills to it, and a tick marks where the current pace ends at the reset.
- **Plan-aware windows:** the plan's shape is read from the usage answer. Plans without a 5-hour
  window (Ultra) never draw one; a model's own weekly counter gets its own row
  (`Weekly · <model>`) and never raises the general warning.
- **Run-out forecast:** when a window is on course to fill before it resets, the band says when
  (`~23:12`), marked `(est.)` while too little of the window has been seen.
- **Effective binding window:** the window that holds you back first drives the headline and is
  underlined in the rows.
- **Early-exhaustion warning:** one notification per window period, shared by all chats.
- **Context window:** size (`200k`, `1M`), fill percentage, free tokens, and a split into
  Messages, Tools and Other.
- **Compact button and auto-compact:** a **Compact** button (`Compacting…` while it runs) and
  per-chat automatic compaction, on by default at 75%, adjustable with `−` / `+`.
- **Views:** Detailed, Compact, a one-line Strip, or Off; shared by all chats.
- **Which windows (`gorunum`):** weekly only (default), weekly + model counter, every window, or
  context only.
- **Offline and rate-limited states** are shown in every view instead of stale numbers.
- **One band only:** if the same mod is installed from two marketplaces, one copy draws and the
  other stays silent (`hooks/sahip.ts`).
- **Resource guard:** shared files are rotated daily, background work slows when the chat is idle,
  and in-memory sets are capped (`hooks/kaynak.ts`, `tests/kaynak.test.tsx`).

## How it works

```mermaid
flowchart LR
    U["Usage service<br/>api.anthropic.com/api/oauth/usage<br/>(at most every 2 min, all chats)"] --> P["Plan reading<br/>hooks/plan.ts"]
    R["Figures carried by<br/>each Claude reply"] --> P
    S["Session context usage<br/>$.session.usage"] --> C["Context fill<br/>Messages / Tools / Other"]
    P --> L["Learned pace<br/>median of the last 8 windows"]
    K["Kadran (optional)<br/>127.0.0.1 EWMA pace"] -.-> F
    P --> F["Forecast<br/>hooks/tahmin.ts"]
    L --> F
    F --> B["Band above the prompt box"]
    C --> B
    F --> T["Early-exhaustion toast<br/>once per window"]
    C --> A["Auto-compact<br/>at the chat's threshold"]
```

Readings come from the usage service and from what each reply already carries; the forecast
blends this window's pace with your usual one. The context fill drives the band's context row and
the auto-compact runner. Kadran is optional and only refines the pace (dashed line).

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
   minutes), its EWMA pace is used instead, if it is not faster than the window allows (100%/h for
   5 hours, 20%/h for weekly). For windows of a day or more only a verified (`hazir`) forecast
   counts, capped at 4 × (used + 1) / elapsed, so one short burst is not read as the pace of the
   whole week.
5. **Run-out time.** `projected = used + rate × remaining` and
   `runOutAt = now + (100 − used) / rate`. The window "runs out" only if `projected` reaches 100% at
   least one minute before the reset.
6. **Rough or firm.** A forecast is marked `(est.)` while fewer than 3 whole percent have been used
   since the window opened, before a quarter of the window, or before half of it while no past
   window is learned.
7. **Colour.** Used ≥ 75% is amber, ≥ 90% red. A firm run-out raises it to amber from 30% used and
   red from 85%; a rough one to amber from 60%. A window opens green whatever the pace.
8. **Binding window.** A full window first (the one that opens last), else the one that runs out
   first, else the one with the most used (weekly on a tie). Per-model counters never bind.
9. **Early warning.** A toast fires when a firm forecast runs out at least 15 minutes before the
   reset with at least 30% used, holds for 90 seconds, and (when Kadran gives a range) even its low
   end runs out. Once per window, for all chats.

</details>

## Usage

### Plugin options

| Option | Values | Default |
|---|---|---|
| `dil` (language) | `tr`, `en`, `otomatik` (follows Claude Code's `language` setting, then `LC_ALL` / `LC_MESSAGES` / `LANG`, then the system locale) | `tr` |
| `gorunum` (band view) | `hafta` weekly window · `hafta-model` weekly + a model's own weekly counter · `hepsi` every window of the plan · `baglam` context only | `hafta` |

The context fill is always shown. Forecasts and warnings follow the windows that are shown.

### `/kota` command

| Command | Effect |
|---|---|
| `/kota` | Turns the band on or off (persistent); auto-compact keeps running while off |
| `/kota detailed` (`ayrıntılı`, `detaylı`) | Detailed view |
| `/kota compact` (`kısa`, `short`) | Compact view |
| `/kota strip` (`şerit`, `mini`; legacy `gizli`, `hide`) | One-line strip |
| `/kota off` (`kapat`) / `/kota on` (`aç`, `show`) | Hide or show the band |
| `/kota dil en` · `/kota dil tr` · `/kota dil otomatik` | Switch language live (also `/kota lang en\|tr\|auto`); kept and synced across chats |

### Views

| View | What it shows |
|---|---|
| **Detailed** (`detayli`) | Headline, controls, one bar per shown window with run-out and reset notes, the context breakdown, and the other-platform table when Kadran runs |
| **Compact** (`kisa`) | One-line headline, controls and labelled bars on 1, 2 or 3 rows depending on width |
| **Strip** (`serit`) | A single clickable, keyboard-focusable row: status dot, tightest window and context fill (`Auto 75%` on the right when wide). One click or `Enter` returns to the last open view |
| **Off** | Nothing above the prompt box |

```mermaid
stateDiagram-v2
    [*] --> Detailed
    Detailed --> Compact: ▾ Compact or /kota compact
    Compact --> Detailed: ▴ Details or /kota detailed
    Detailed --> Strip: ─ Strip or /kota strip
    Compact --> Strip: ─ Strip or /kota strip
    Strip --> Detailed: click or Enter, if Detailed was last
    Strip --> Compact: click or Enter, if Compact was last
```

Off is a separate switch (`/kota`, `/kota off`, `/kota on`); turning the band back on restores
the last view. Every view lays out from 20 columns up without overlapping or clipped numbers.
When the height (`maxRows`) is tight, the other-platform table folds into one summary line before
the detailed view gives way to the compact one. Breakpoints:
[docs/tasarim.md](docs/tasarim.md) (Turkish).

<details>
<summary><b>Release zips per view</b> (for maintainers)</summary>

`python scripts/paketle.py` builds one zip per `gorunum` value with that value as the default
(`dist/kota-bandi-<gorunum>-<version>.zip`; `dist/` is not committed). `python scripts/paketle.py
hepsi` builds that view only.

</details>

## Auto-compact

Each chat has its own setting: on by default at 75%, from 15% to 95% in 5-point steps.

```mermaid
flowchart TD
    A["Context % read<br/>(every reply and look)"] --> B{"Auto-compact on<br/>with a threshold?"}
    B -- "no" --> Z["Nothing"]
    B -- "yes" --> C{"Context % below<br/>the threshold?"}
    C -- "yes" --> D["Clear a stuck hold, if any"]
    C -- "no" --> W{"Engine's threshold at or under<br/>the band's %?"}
    W -- "yes" --> X["Band stands back: no ask, no compaction;<br/>it shows 'engine N%'"]
    W -- "no" --> E{"Waiting for an answer, stuck, reply running,<br/>compacting, or compacted in the last 3 min?"}
    E -- "yes" --> Z
    E -- "no" --> F["Toast, then after 1 s:<br/>compact through the session"]
    F --> G{"A reply started meanwhile?"}
    G -- "yes" --> H["Postpone: the end of the turn<br/>checks again"]
    G -- "no" --> I{"Compaction started?"}
    I -- "refused" --> J["Retry every 2 s, switching between<br/>direct compaction and typed /compact<br/>(up to 6 tries)"]
    J -- "all refused" --> K["Hold as stuck and say so"]
    J -- "started" --> L["Re-read the context %"]
    I -- "started" --> L
    L --> M{"Still at or above the threshold?"}
    M -- "yes" --> N["Say so once and stay held"]
    M -- "no" --> O["Release the hold"]
```

Turning auto-compact on, or changing the threshold, while the context is already past it does
not compact at once: the band asks with its own buttons (compact now, or wait for the next
compaction). The desktop app has no direct compaction, so there the band types `/compact`; which
way works is learnt from a compaction that started, never from one refusal
(`hooks/register.tsx`).

> [!TIP]
> **Recommended setup:** set `autoCompactWindow` in `settings.json` (for example `400000`: a 1M
> window then compacts at about 37%) and leave `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` unset. The band
> then shows `Claude 37%` and lets the engine compact. Without `autoCompactWindow`, keep
> `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` above 95 (for example `97`) or unset, so the band's threshold
> acts first.

<details>
<summary><b>The band and Claude Code's own compaction</b></summary>

Claude Code's own compaction is independent of mods, and it runs mid-turn too (the band waits for
the turn to end). The engine goes first: when its threshold is at or under the band's %, the band
stands back (no ask, no compaction) and shows the engine's threshold instead (`Claude 37%`
beside the stepper, `Auto Claude 37%` in the strip). The engine's threshold is measured over the
model's own window, so `autoCompactWindow` does not inflate the context %.

</details>

<details>
<summary><b>Holds that stop repeated compactions</b></summary>

- An ask left unanswered for a minute counts as "now".
- A "stuck" hold (the compaction was refused, or the context is still past the %) is tried again
  when a turn ends 5 minutes later.
- After any compaction (the band's, the engine's or a person's) the band waits 3 minutes, and for
  the next reply's %, so a stale % never fires a second one.

</details>

## Sharing with Piksel Ofis

[Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office) (`piksel-ofis`) also
offers auto-compact and shows the plan's pace. The two mods share one folder,
`~/.claude/plugins/data/claude-auto-compact/`, so a chat has one setting, one runner and one
forecast.

```mermaid
flowchart LR
    subgraph KB["kota-bandi"]
        F["Forecast"]
        S["Auto-compact<br/>setting"]
        H["Heartbeat<br/>every 5 s"]
    end
    subgraph D["plugins/data/claude-auto-compact/"]
        T["kota-tahmin.json<br/>(account-wide)"]
        C["chat-id.json<br/>isOn, at, t"]
        A["kota-bandi.chat-id.alive"]
    end
    subgraph PO["piksel-ofis"]
        P["Same pace for<br/>the same window"]
        Q["Threshold control<br/>in its pane"]
        R["Leaves compaction to the band<br/>while the beat is under 20 s old"]
    end
    F -- "at most every 30 s,<br/>or on a change" --> T --> P
    S <--> C <--> Q
    H --> A --> R
```

<details>
<summary><b>Shared file format</b></summary>

| File | Written by | Content |
|---|---|---|
| `kota-tahmin.json` | the band | `{ at, list: [{ kind, percent, resetsAt, status, projected, runOutAt }] }` for every window with a reset (`status` is `ok` or `out`; `runOutAt` is 0 when none). Last writer wins: one account. |
| `<chat>.json` | either mod | `isOn`, `at`, and `t` (time of a press, 0 for a default). A change in either mod reaches the other within about 3 seconds. |
| `kota-bandi.<chat>.alive` | the band | Timestamp, rewritten every 5 s while armed (also in the Strip and Off views; not while the band asks, or is stuck because no compaction would start). Per chat, so a chat without the band still gets its compaction. |

The folder is swept once a day: beat files older than a day or beyond the newest 60, and chat
settings older than 30 days or beyond the newest 100 (never the open chat's own file).
`hooks/shared.ts` defines this format and is kept identical in both mods.

</details>

## Updating

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Then run `/reload-plugins` in open chats. Settings carry over: the stored `gizli` view becomes the
Strip, and old default thresholds (40%, 80%) move to 75% once; thresholds set by hand are kept.
See [CHANGELOG.md](CHANGELOG.md).

## Troubleshooting and FAQ

| Symptom | What to check |
|---|---|
| No band after install | Run `/reload-plugins` in the open chat. The one-line install needs Claude Code 2.1.275 or later. |
| The band vanished | `/kota` toggles it; run `/kota` or `/kota strip`. |
| Wrong language | Set the `dil` option or run `/kota dil en` / `/kota dil tr`. |
| No 5-hour row | The default `gorunum` is `hafta` (weekly only); use `hepsi`. Plans without a 5-hour window never show one. |
| Two bands, or `2 bands on` | The original `usage-quota` mod is also loaded: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, then `/reload-plugins`. The band never changes that mod's settings; on first install it copies its auto-compact settings and learned pace once. |
| The band says 37% but Claude's bar says 62% | Claude reads its bar against its compaction window (597k under `auto`), the band against the model's (1M). Where they differ the band adds `in Claude 62%` beside the window size; the band's Auto % stays in % of the model's window. To make the two equal, set the compaction window to the model's (the app's Auto-compact selector, or `autoCompactWindow` in `settings.json`). |
| Numbers greyed or marked old | The usage service could not be read (offline, timeout, 429). The band backs off 2, 5, then 15 minutes, or what the service asks. |
| Settings not remembered | See [If the settings store is corrupted](#if-the-settings-store-is-corrupted) below. |
| Auto-compact never fires | The engine may compact first (the band then shows `engine N%`; see the [recommended setup](#auto-compact)), or a "stuck" hold is on after failed tries: press **Compact** once. |
| No other-platform table | Kadran is optional and must be running. |

<a name="if-the-settings-store-is-corrupted"></a>
<details>
<summary><b>If the settings store is corrupted</b></summary>

The engine's store (`~/.claude/plugins/store/kota-bandi_*.json`) may be damaged. The band detects
it at startup, keeps each key in its own file under `~/.claude/plugins/data/kota-bandi/depo/`,
retries every 5 minutes and moves the values back once the store works again.

To repair by hand:

1. Back up `~/.claude/plugins/store/kota-bandi_*.json`.
2. Delete it.
3. Run `/reload-plugins`.

</details>

<details>
<summary><b>Why does the band show <code>Claude 37%</code> instead of my threshold?</b></summary>

Claude Code compacts on its own at its own threshold. When that threshold is at or under yours,
the engine would compact first anyway, so the band does not ask or compact and shows the engine's
threshold as a share of the model's context window. Raise `autoCompactWindow`, or lower the band's
threshold below the engine's, if you want the band to act.

</details>

<details>
<summary><b>Does it work without a 5-hour window, or on the Ultra plan?</b></summary>

Yes. The plan's shape is read from the usage answer; windows the plan does not have are never
drawn. Plan names are never shown.

</details>

<details>
<summary><b>Does it slow Claude Code down or call a model?</b></summary>

It makes no model calls. The usage service is asked at most once every 2 minutes across all
chats, background jobs run less often while the chat is idle, and in-memory sets are capped
(`hooks/kaynak.ts`).

</details>

## Privacy

<details open>
<summary><b>What the band reads, sends and stores</b></summary>

- **No model calls, no telemetry.**
- **Network:** `api.anthropic.com/api/oauth/usage` (the data of the app's own "Plan usage limits"
  panel), at most once every 2 minutes across all chats, through the session's own credential,
  which the mod never sees. `127.0.0.1` only if Kadran runs. Both hosts are declared in
  `plugin.json` (`network.hosts`).
- **Kadran token:** read from Kadran's `baglanti.json` (`KADRAN_DIZINI`, `CETVEL_DIZINI`, then
  `%LOCALAPPDATA%\Kadran`, then `%LOCALAPPDATA%\Cetvel`), kept in memory only, never logged, drawn
  or stored. The address is always `http://127.0.0.1:<port>`. The band sends Kadran a hash of the
  chat id, never the id.
- **Files written:** the engine store under `~/.claude/plugins/store/`, the fallback folder
  `~/.claude/plugins/data/kota-bandi/` (including the usage answer's key names and types, never
  values or tokens), and the shared folder above.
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

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): shares the
  auto-compact setting and the forecast with this band.
- [Kadran](https://github.com/yigityildiz0/kadran): optional local usage service for other
  platforms.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): the original mod.

## Uninstall

```
claude plugin uninstall kota-bandi@claude-usage-band
```

Then run `/reload-plugins` in open chats.

<details>
<summary><b>Removing leftover files</b></summary>

`~/.claude/plugins/data/kota-bandi/` can be removed by hand. Keep
`~/.claude/plugins/data/claude-auto-compact/` if Piksel Ofis still uses it.

</details>

## Development

See [AGENTS.md](AGENTS.md). From the repository root:

```
claude plugin validate --strict .
claude plugin test .
```

## License

MIT. Copyright (c) 2026 Anant Raghunath and Yiğit Yıldız. See [LICENSE](LICENSE).

---

<a id="turkce"></a>

<h1 align="center">Kota Bandı <sub>(claude-usage-band)</sub></h1>

<p align="center">
  Planınızın ne kadarının dolduğunu, ne zaman biteceğini ve bağlamın doluluğunu istem kutusunun hemen üstünde gösteren bir Claude Code eklentisi. Sohbet taşmadan önce sıkıştırır.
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
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip"><img src="https://img.shields.io/badge/%C4%B0ndir-son%20s%C3%BCr%C3%BCm%20zip-2ea44f?style=for-the-badge&logo=github" alt="Son sürümün zip dosyasını indir"></a>
  <a href="#kurulum"><img src="https://img.shields.io/badge/Kur-Claude%20Code'a-D97757?style=for-the-badge" alt="Claude Code'a kur"></a>
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases"><img src="https://img.shields.io/badge/S%C3%BCr%C3%BCmler-t%C3%BCm%C3%BC-555?style=for-the-badge" alt="Tüm sürümler"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/De%C4%9Fi%C5%9Fiklik%20g%C3%BCnl%C3%BC%C4%9F%C3%BC-yenilikler-555?style=for-the-badge" alt="Değişiklik günlüğü"></a>
</p>

Kota Bandı, Claude Code'da kotanın ne kadarını kullandığını yazı kutusunun hemen üstünde gösteren bir eklenti.
Bu hızla kota yenilenmeden dolacaksa ne zaman dolacağını tahmin eder.
Sohbette ne kadar yer kaldığını da gösterir. Doluluk ayarladığınız eşiğe ulaşınca sohbeti otomatik olarak kısaltır.

```mermaid
flowchart LR
    U["Kota kullanım verileri"] --> F["Kullanılan kota<br/>ve tahmini dolma saati"]
    F --> B["Yazı kutusunun üstündeki bant"]
    C["Sohbetin ne kadar yer kapladığı"] --> B
    C --> A["Eşiğe ulaşınca<br/>sohbeti kısalt"]
```

<p align="center">
  <a href="#kurulum"><img src="https://img.shields.io/badge/Kurulum-D97757?style=for-the-badge" alt="Kurulum"></a>
  <a href="#bandı-okumak"><img src="https://img.shields.io/badge/Band%C4%B1%20okumak-2b7bb9?style=for-the-badge" alt="Bandı okumak"></a>
  <a href="#nasıl-çalışır"><img src="https://img.shields.io/badge/Nas%C4%B1l%20%C3%A7al%C4%B1%C5%9F%C4%B1r-555?style=for-the-badge" alt="Nasıl çalışır"></a>
  <a href="#sorun-giderme-ve-sss"><img src="https://img.shields.io/badge/S%C4%B1k%20sorulanlar-555?style=for-the-badge" alt="Sık sorulanlar"></a>
</p>

---

İş ortasında Claude Code limitine ya da dolu bağlama takılan ve bunu önceden görmek isteyenler
için. Bant planınızdaki her pencerenin **dolan** payını gösterir (haftalık, planında varsa 5
saatlik pencere ve model başına haftalık sayaçlar), bu hızla bitiş saatini tahmin eder, bağlam
doluluğunu boyutuyla (200k ya da 1M) gösterir ve otomatik sıkıştırmayı yürütür. Arayüz aynı
koddan **Türkçe veya İngilizce** çalışır.

Anant Raghunath'ın [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod)
modunun (MIT, sürüm 0.1.6) çatalıdır. Özgün lisans `LICENSE` dosyasında korunur.

> [!NOTE]
> **Uyumluluk:** yeni modeller ya da Claude Code güncellemeleri kullanım servisinin döndürdüğünü
> veya istem alanının düzenini değiştirebilir. Bir şey bozulursa lütfen issue açın.

## İçindekiler

- [Hızlı başlangıç](#kurulum)
- [Nasıl görünür](#nasıl-görünür)
- [Bandı okumak](#bandı-okumak)
- [Özellikler](#özellikler)
- [Nasıl çalışır](#nasıl-çalışır)
- [Kullanım: seçenekler, `/kota`, görünümler](#kullanım)
- [Otomatik sıkıştırma](#otomatik-sıkıştırma)
- [Piksel Ofis ile paylaşım](#piksel-ofis-ile-paylaşım)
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

Ardından açık sohbetlerde `/reload-plugins` çalıştırın. Bant istem kutusunun üstünde belirir;
değerler ilk yanıttan sonra dolar.

[İndir](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip)
düğmesi her zaman son sürümün zip dosyasına gider; eklenti dosyalarının çevrimdışı kopyası içindir.
Kurulum ve güncelleme için desteklenen yol yukarıdaki pazar komutlarıdır.

## Nasıl görünür

Terminalde **Ayrıntılı** görünümün metinle yaklaşık bir çizimi (Türkçe arayüz, 5 saatlik
penceresi olmayan bir plan, 1M bağlam). Gerçek yerleşim, genişlik ve tarihler pencere boyutuna ve
o ana göre değişir; bu bir ekran görüntüsü değildir.

```text
● Kotan sıfırlanmaya kadar rahatça yeter   ● Oto. sıkıştır  −  %75  +   Sıkıştır   ▾ Kısa   ─ Şerit

Claude
Haftalık  ━━━━━━━━━━━━━━━━━━────────┃──────────────────    %41 doldu
Dönem sonu ~%58 dolu · sıfırlama Pzt 10:00 (3 g 4 sa)

Bağlam 1M                                      %23 doldu · 768k boş
━━━━━━━━━━━━━━━━────────────────────────────────────────────────────
● Mesajlar                                                     180k
● Araçlar                                                       35k
● Diğer                                                         17k
```

Aynı durum tek satırlık **Şerit** görünümünde:

```text
● Hf %41 doldu · Bağlam %23 doldu  ▴ Aç                       Oto %75
```

## Bandı okumak

Banttaki her öğe, Türkçe ve İngilizce metniyle. Metinlerin tamamı
[`hooks/dil.ts`](hooks/dil.ts) dosyasından, davranış [`hooks/register.tsx`](hooks/register.tsx)
ve [`hooks/tahmin.ts`](hooks/tahmin.ts) dosyalarından gelir.

| Bantta (TR / EN) | Anlamı |
|---|---|
| Başlığın önündeki `●` | Sizi önce durduracak pencerenin durum rengi: yeşil, kehribar ya da kırmızı. |
| `▲` (şerit noktası ya da çubuk notunun önü) | O pencere dolu ya da bu hızla sıfırlanmadan önce bitiyor. |
| `Kotan sıfırlanmaya kadar rahatça yeter` / `Quota on track until reset` | Hiçbir pencere sıfırlanmadan önce tehlikede değil. |
| `Bu hızla haftalık limit ~23:12 civarı dolar` / `At this pace, weekly limit runs out ~23:12` | Tahmin: bu pencere sıfırlanmadan, yaklaşık o saatte dolar. |
| `Haftalık %78 doldu` / `Weekly 78% used` · `dolmak üzere` / `nearly out` | %75'ten itibaren kehribar, %90'dan itibaren kırmızı ("dolmak üzere"). |
| `Limite ulaşıldı · açılış …` / `Limit reached · resets …` | Pencere dolu; gösterilen saatte yeniden açılır. |
| `(tahmini)` / `(est.)` | Kaba tahmin: pencerenin henüz azı görüldü. |
| `●` / `○` anahtarı + `Oto. sıkıştır` / `Auto-compact` | Bu sohbetin otomatik sıkıştırması açık ya da kapalı (masaüstü ve mobil uygulamada kaydırmalı anahtar). |
| `−  %75  +` | Bu sohbetin otomatik sıkıştırma eşiği; %15 ile %95 arası, 5'er adımla. Varsayılan %75. |
| `Claude %37` / `Claude 37%` | Claude Code'un **kendi** otomatik sıkıştırma eşiği, modelin bağlam penceresine oranı olarak. Yalnız otomatik sıkıştırma açıkken ve motorun eşiği bandınkine eşit ya da altındayken görünür. O durumda önce motor sıkıştırır, bant geri durur (sormaz, kendisi sıkıştırmaz). Bağlam Claude'un eşiğini 10 puan geçtiği hâlde Claude sıkıştırmamışsa bant tur sonunda devralır. |
| `Sıkıştır` / `Compact` (`Sıkıştırılıyor…` / `Compacting…`) | Sohbeti hemen sıkıştırır. |
| `▾ Kısa` · `▴ Ayrıntılı` · `─ Şerit` / `▾ Compact` · `▴ Details` · `─ Strip` | Görünümü değiştirir. Seçim tüm sohbetlerde ortaktır. |
| `Haftalık`, `5 saat`, `Haftalık · <model>` / `Weekly`, `5-hour`, `Weekly · <model>` | Gösterilen her pencere için bir satır. Bir modelin kendi haftalık sayacı genel uyarıyı tetiklemez. |
| Altı çizili satır adı | Bağlayan pencere: sizi önce durduracak olan (birden çok genel pencere etkinken). |
| Çubuk `━━━━──┃───` | Dolu kısım dolan paydır; `┃` çentiği bu hızla sıfırlamada varılacak noktadır (en az 1 puan ilerideyse görünür). |
| `%41 doldu` / `41% used` | Dolan pay. %99,6 `%99` okunur; %100 olmadan asla dolu yazmaz. |
| `Dönem sonu ~%58 dolu · sıfırlama Pzt 10:00 (3 g 4 sa)` / `~58% used at reset · resets Mon 10:00 (3d 4h)` | Bu hızla pencerenin nerede biteceği ve ne zaman sıfırlanacağı. |
| `Bitiş ~23:12 · sıfırlama …` / `Runs out ~23:12 · resets …` | Erken dolacak bir pencerenin altında bitiş saati. |
| `Sonraki mesajla başlar` / `Starts on next message` | Pencere henüz başlamadı. |
| `Bağlam 1M` / `Context 1M` | Modelin bağlam penceresi boyutu (`200k`, `1M`). |
| `%23 doldu · 768k boş` / `23% used · 768k free` | Bağlam doluluğu ve boş token. %50'den kehribar, %80'den kırmızı. |
| `● Mesajlar` `● Araçlar` `● Diğer` / `Messages` `Tools` `Other` | Bağlamı neyin doldurduğu. Çubukta Diğer ile otomatik sıkıştırma payı tek gri parçadadır. |
| `Hafta 3g 4sa` (Kısa görünüm) / `Week 3d 4h` | Pencere adı ve sıfırlamaya kalan süre. |
| `% = dolan kısım` / `% = share used` | En dar Kısa yerleşimde, yüzdeler "doldu" sözcüğünü yitirdiğinde çıkan açıklama satırı. |
| `Hf %41 doldu · Bağlam %23 doldu  ▴ Aç` / `Wk 41% used · Context 23% used  ▴ Open` | Şerit: en sıkışık pencere ve bağlam doluluğu. Tek tık ya da `Enter` son görünümü geri açar. |
| `Oto %75` / `Auto 75%` · `Oto Claude %37` / `Auto Claude 37%` | Geniş Şerit'in sağı: otomatik sıkıştırma eşiği ya da önce gelen motorun eşiği. |
| `Bağlam zaten %82, eşik olan %75 aşıldı. Otomatik sıkıştırma:` `Şimdi` · `Sonraki sıkıştırma` | Bağlam eşiği zaten geçmişken otomatik sıkıştırmayı açtığınızda ya da eşiği değiştirdiğinizde sorulur. |
| `kota okunamadı (bağlantı kurulamadı) · veriler 5dk önceki` · `bayat (5dk)` / `quota unavailable … · stale (5m)` | Kullanım servisi okunamadı; gösterilen değerler eski. |
| `2 bant açık` / `2 bands on` | Özgün usage-quota modu da yüklü. Bkz. [Sorun giderme](#sorun-giderme-ve-sss). |
| `Diğer platformlar · dolu` / `Other platforms · used` | Başka yapay zekâ araçlarının kotaları; yalnız [Kadran](#kadran) çalışıyorsa. |

## Özellikler

- **Her pencerenin dolan payı:** her limit dolanı gösterir (`%91 doldu` / `91% used`); çubuk ona
  kadar dolar, bir çentik bu hızla sıfırlamada nereye varılacağını işaretler.
- **Plana göre pencereler:** planın biçimi kullanım yanıtından okunur. 5 saatlik penceresi
  olmayan planlarda (Ultra) o pencere hiç çizilmez; bir modelin kendi haftalık sayacı ayrı
  satırdadır (`Haftalık · <model>`) ve genel uyarıyı tetiklemez.
- **Bitiş tahmini:** bir pencere sıfırlanmadan dolacaksa bant saatini söyler (`~23:12`);
  pencerenin henüz azı görüldüyse `(tahmini)` diye işaretler.
- **Bağlayan pencere:** sizi önce durduracak pencere başlığı belirler, satırlarda altı çizilir.
- **Erken bitiş uyarısı:** pencere dönemi başına bir bildirim, tüm sohbetler ortak.
- **Bağlam penceresi:** boyut (`200k`, `1M`), doluluk yüzdesi, boş token ve Mesajlar, Araçlar,
  Diğer dökümü.
- **Sıkıştır düğmesi ve otomatik sıkıştırma:** **Sıkıştır** düğmesi (çalışırken
  `Sıkıştırılıyor…`) ve sohbet başına otomatik sıkıştırma; varsayılan açık, %75, `−` / `+` ile
  ayarlanır.
- **Görünümler:** Ayrıntılı, Kısa, tek satırlık Şerit ya da Kapalı; tüm sohbetlerde ortak.
- **Hangi pencereler (`gorunum`):** yalnız haftalık (varsayılan), haftalık + model sayacı, tüm
  pencereler ya da yalnız bağlam.
- **Çevrimdışı ve hız sınırı durumları** bayat sayı yerine her görünümde açıkça gösterilir.
- **Tek bant:** aynı mod iki pazardan kuruluysa bir kopya çizer, öteki sessiz kalır
  (`hooks/sahip.ts`).
- **Kaynak koruması:** ortak dosyalar günde bir döndürülür, sohbet boşta kaldıkça arka plan işleri
  seyrekleşir, bellekteki kümeler sınırlıdır (`hooks/kaynak.ts`, `tests/kaynak.test.tsx`).

## Nasıl çalışır

```mermaid
flowchart LR
    U["Kullanım servisi<br/>api.anthropic.com/api/oauth/usage<br/>(tüm sohbetlerde en çok 2 dk'da bir)"] --> P["Plan okuması<br/>hooks/plan.ts"]
    R["Her Claude yanıtının<br/>taşıdığı değerler"] --> P
    S["Oturumun bağlam kullanımı<br/>$.session.usage"] --> C["Bağlam doluluğu<br/>Mesajlar / Araçlar / Diğer"]
    P --> L["Öğrenilen hız<br/>son 8 pencerenin ortancası"]
    K["Kadran (isteğe bağlı)<br/>127.0.0.1 EWMA hızı"] -.-> F
    P --> F["Tahmin<br/>hooks/tahmin.ts"]
    L --> F
    F --> B["İstem kutusunun üstündeki bant"]
    C --> B
    F --> T["Erken bitiş bildirimi<br/>pencere başına bir kez"]
    C --> A["Otomatik sıkıştırma<br/>sohbetin eşiğinde"]
```

Okumalar kullanım servisinden ve her yanıtın zaten taşıdığı değerlerden gelir; tahmin bu
pencerenin hızını olağan hızınızla harmanlar. Bağlam doluluğu bandın bağlam satırını ve otomatik
sıkıştırmayı besler. Kadran isteğe bağlıdır ve yalnızca hızı inceltir (kesikli çizgi).

<details>
<summary><b>Tahmin nasıl hesaplanır</b> (adım adım)</summary>

Tamamı `hooks/tahmin.ts` içinde; bir okumanın, zamanın ve hızın saf işlevleri.

1. **Olağan hızınız.** Her pencere değişiminde önceki pencerenin tepe değeri saklanır; son 8
   tepenin ortancası pencere başına olağan kullanımınızdır (bir şey öğrenilene dek %50).
2. **Bu pencerenin hızı.** `kendi = (dolan − atla) / geçen`. `atla`, yeniden açılan bir sohbetin
   ilk yanıtının eski bağlamı yeniden okurken yaptığı tek seferlik sıçramadır; dolan payda kalır
   ama hıza katılmaz.
3. **Harman.** `ağırlık = geçen / (geçen + 0,25 × pencere)`; yani pencerenin dörtte biri geçince
   kendi hızı yarı yarıya sayılır:
   `hız = ağırlık × kendi + (1 − ağırlık) × olağan / pencere`.
4. **Kadran'ın hızı (isteğe bağlı).** Kadran aynı pencere için tahmin tutuyorsa (sıfırlaması 10
   dakika içinde), pencerenin izin verdiğinden hızlı değilse (5 saatlikte saatte %100, haftalıkta
   saatte %20) onun EWMA hızı kullanılır. Bir gün ve üstü pencerelerde yalnız doğrulanmış
   (`hazir`) tahmin sayılır ve 4 × (dolan + 1) / geçen ile sınırlanır; kısa bir yoğunluk tüm
   haftanın hızı diye okunmaz.
5. **Bitiş saati.** `öngörülen = dolan + hız × kalan` ve `bitiş = şimdi + (100 − dolan) / hız`.
   Pencere ancak `öngörülen` sıfırlamadan en az bir dakika önce %100'e varıyorsa "dolar".
6. **Kaba ya da sağlam.** Pencere açıldığından beri 3 tam yüzdeden az dolduysa, pencerenin dörtte
   biri geçmeden ya da hiç geçmiş pencere öğrenilmemişken yarısı geçmeden tahmin `(tahmini)` diye
   işaretlenir.
7. **Renk.** Dolan %75 ve üstü kehribar, %90 ve üstü kırmızı. Sağlam bir bitiş tahmini %30'dan
   kehribara, %85'ten kırmızıya çeker; kaba bir tahmin %60'tan kehribara. Pencere hız ne olursa
   olsun yeşil açılır.
8. **Bağlayan pencere.** Önce dolu pencere (en geç açılan), yoksa önce dolacak olan, yoksa en çok
   dolan (eşitlikte haftalık). Model sayaçları hiçbir zaman bağlamaz.
9. **Erken uyarı.** Sağlam bir tahmin sıfırlamadan en az 15 dakika önce bitiyor, en az %30
   dolmuş, bu 90 saniye sürmüş ve (Kadran aralık veriyorsa) alt ucu da bitiyorsa bildirim çıkar.
   Pencere başına bir kez, tüm sohbetler için.

</details>

## Kullanım

### Eklenti seçenekleri

| Seçenek | Değerler | Varsayılan |
|---|---|---|
| `dil` | `tr`, `en`, `otomatik` (Claude Code'un `language` ayarı, sonra `LC_ALL` / `LC_MESSAGES` / `LANG`, sonra sistem yerel ayarı) | `tr` |
| `gorunum` (bant görünümü) | `hafta` haftalık pencere · `hafta-model` haftalık + bir modelin haftalık sayacı · `hepsi` planın tüm pencereleri · `baglam` yalnız bağlam | `hafta` |

Bağlam doluluğu her zaman görünür. Tahminler ve uyarılar gösterilen pencereleri izler.

### `/kota` komutu

| Komut | Etkisi |
|---|---|
| `/kota` | Bandı açar ya da kapatır (kalıcı); kapalıyken otomatik sıkıştırma sürer |
| `/kota ayrıntılı` (`detaylı`, `detailed`) | Ayrıntılı görünüm |
| `/kota kısa` (`compact`, `short`) | Kısa görünüm |
| `/kota şerit` (`strip`, `mini`; eski `gizli`, `gizle`) | Tek satırlık şerit |
| `/kota kapat` (`off`) / `/kota aç` (`on`, `show`) | Bandı gizler ya da gösterir |
| `/kota dil tr` · `/kota dil en` · `/kota dil otomatik` | Dili anında değiştirir (`/kota lang tr\|en\|auto` da olur); saklanır ve sohbetler arasında eşitlenir |

### Görünümler

| Görünüm | Gösterdiği |
|---|---|
| **Ayrıntılı** (`detayli`) | Başlık, denetimler, gösterilen her pencere için bitiş ve sıfırlama notlu çubuk, bağlam dökümü ve Kadran çalışıyorsa diğer platformlar tablosu |
| **Kısa** (`kisa`) | Tek satırlık başlık, denetimler ve genişliğe göre 1, 2 ya da 3 satırda etiketli çubuklar |
| **Şerit** (`serit`) | Tek satır, tıklanabilir ve klavyeyle odaklanabilir: durum noktası, en sıkışık pencere ve bağlam doluluğu (genişse sağda `Oto %75`). Tek tık ya da `Enter` son açık görünüme döner |
| **Kapalı** | İstem kutusunun üstünde hiçbir şey yok |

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

<details>
<summary><b>Görünüme göre sürüm zip'leri</b> (bakımcılar için)</summary>

`python scripts/paketle.py` her `gorunum` değeri için o değeri varsayılan yapan ayrı bir zip
üretir (`dist/kota-bandi-<gorunum>-<sürüm>.zip`; `dist/` depoya girmez). `python
scripts/paketle.py hepsi` yalnız o görünümü üretir.

</details>

## Otomatik sıkıştırma

Her sohbetin kendi ayarı vardır: varsayılan açık, %75; %15 ile %95 arası, 5 puanlık adımlarla.

```mermaid
flowchart TD
    A["Bağlam % okundu<br/>(her yanıtta ve yoklamada)"] --> B{"Otomatik sıkıştırma<br/>açık ve eşik var mı?"}
    B -- "hayır" --> Z["Bir şey yapılmaz"]
    B -- "evet" --> C{"Bağlam % eşiğin<br/>altında mı?"}
    C -- "evet" --> D["Varsa takılı bekletmeyi kaldır"]
    C -- "hayır" --> W{"Motorun eşiği bandın %'sine<br/>eşit ya da altında mı?"}
    W -- "evet" --> X["Bant geri durur: sormaz, sıkıştırmaz;<br/>'Claude %N' gösterir"]
    W -- "hayır" --> E{"Yanıt bekleniyor, takılı, yanıt sürüyor,<br/>sıkıştırılıyor ya da son 3 dk'da sıkıştırıldı mı?"}
    E -- "evet" --> Z
    E -- "hayır" --> F["Bildirim, 1 sn sonra:<br/>oturum üzerinden sıkıştır"]
    F --> G{"Bu arada yanıt başladı mı?"}
    G -- "evet" --> H["Ertele: tur bitince<br/>yeniden bakılır"]
    G -- "hayır" --> I{"Sıkıştırma başladı mı?"}
    I -- "reddedildi" --> J["2 sn arayla yeniden dene, doğrudan<br/>sıkıştırma ile yazılı /compact arasında geçerek<br/>(en çok 6 deneme)"]
    J -- "hepsi reddedildi" --> K["Takılı olarak beklet ve söyle"]
    J -- "başladı" --> L["Bağlam %'yi yeniden oku"]
    I -- "başladı" --> L
    L --> M{"Hâlâ eşikte ya da üstünde mi?"}
    M -- "evet" --> N["Bir kez söyle, bekletmede kal"]
    M -- "hayır" --> O["Bekletmeyi kaldır"]
```

Bağlam zaten eşiği geçmişken otomatik sıkıştırmayı açmak ya da eşiği değiştirmek hemen
sıkıştırmaz: bant kendi düğmeleriyle sorar (şimdi sıkıştır ya da bir sonraki sıkıştırmayı bekle).
Masaüstü uygulamasında doğrudan sıkıştırma yoktur, orada bant `/compact` yazar; hangi yolun
çalıştığı tek bir retten değil, başlamış bir sıkıştırmadan öğrenilir (`hooks/register.tsx`).

> [!TIP]
> **Önerilen kurulum:** `settings.json` içinde `autoCompactWindow` ayarlayın (ör. `400000`: 1M
> pencere yaklaşık %37'de sıkışır) ve `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` değişkenini tanımsız
> bırakın. Bant o zaman `Claude %37` gösterir ve sıkıştırmayı motora bırakır. `autoCompactWindow`
> yoksa bandın eşiği önce devreye girsin diye `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` değerini 95'in
> üstünde (ör. `97`) tutun ya da tanımsız bırakın.

<details>
<summary><b>Bant ve Claude Code'un kendi sıkıştırması</b></summary>

Claude Code'un kendi sıkıştırması modlardan bağımsızdır ve tur ortasında da çalışır (bant turun
bitmesini bekler). Motor önce gelir: motorun eşiği bandın %'sine eşit ya da altındaysa bant geri
durur (sormaz, sıkıştırmaz) ve onun yerine motorun eşiğini gösterir (adımlayıcının yanında
`Claude %37`, şeritte `Oto Claude %37`). Motorun eşiği modelin kendi penceresi üzerinden ölçülür;
bu yüzden `autoCompactWindow` bağlam yüzdesini şişirmez.

</details>

<details>
<summary><b>Tekrarlayan sıkıştırmayı önleyen bekletmeler</b></summary>

- Bir dakika yanıtsız kalan soru "şimdi" sayılır.
- "Takılı" bekletme (sıkıştırma reddedildi ya da bağlam hâlâ eşiğin üstünde) 5 dakika sonra biten
  bir turda yeniden denenir.
- Her sıkıştırmadan sonra (bandın, motorun ya da kişinin) bant 3 dakika ve bir sonraki yanıtın
  %'sine kadar bekler; böylece eski bir % ikinci bir sıkıştırma başlatmaz.

</details>

## Piksel Ofis ile paylaşım

[Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office) (`piksel-ofis`) da
otomatik sıkıştırma sunar ve planın hızını gösterir. İki mod tek klasörü paylaşır,
`~/.claude/plugins/data/claude-auto-compact/`; böylece bir sohbetin tek ayarı, tek
çalıştırıcısı ve tek tahmini olur.

```mermaid
flowchart LR
    subgraph KB["kota-bandi"]
        F["Tahmin"]
        S["Otomatik sıkıştırma<br/>ayarı"]
        H["Nabız<br/>5 sn'de bir"]
    end
    subgraph D["plugins/data/claude-auto-compact/"]
        T["kota-tahmin.json<br/>(hesap geneli)"]
        C["sohbet-kimliği.json<br/>isOn, at, t"]
        A["kota-bandi.sohbet-kimliği.alive"]
    end
    subgraph PO["piksel-ofis"]
        P["Aynı pencere için<br/>aynı hız"]
        Q["Kendi panelinde<br/>eşik denetimi"]
        R["Nabız 20 sn'den tazeyken<br/>sıkıştırmayı banda bırakır"]
    end
    F -- "en çok 30 sn'de bir<br/>ya da değişince" --> T --> P
    S <--> C <--> Q
    H --> A --> R
```

<details>
<summary><b>Ortak dosya biçimi</b></summary>

| Dosya | Yazan | İçerik |
|---|---|---|
| `kota-tahmin.json` | bant | Sıfırlaması olan her pencere için `{ at, list: [{ kind, percent, resetsAt, status, projected, runOutAt }] }` (`status` `ok` ya da `out`; bitiş yoksa `runOutAt` 0). Son yazan kazanır: tek hesap. |
| `<sohbet>.json` | iki mod da | `isOn`, `at` ve `t` (bir basışın zamanı, varsayılan için 0). Birindeki değişiklik ötekine yaklaşık 3 saniyede ulaşır. |
| `kota-bandi.<sohbet>.alive` | bant | Zaman damgası; silahlıyken 5 sn'de bir yeniden yazılır (Şerit ve Kapalı görünümde de; bant soru sorarken ya da hiçbir sıkıştırma başlamadığı için takılıyken yazmaz). Sohbet başınadır; bandın olmadığı bir sohbet de sıkıştırmasını alır. |

Klasör günde bir süpürülür: bir günden eski ya da en yeni 60'ın dışındaki nabız dosyaları ve 30
günden eski ya da en yeni 100'ün dışındaki sohbet ayarları silinir (açık sohbetin kendi dosyası
asla). Bu biçimi `hooks/shared.ts` tanımlar ve iki modda aynı tutulur.

</details>

## Güncelleme

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın. Ayarlar korunur: saklı `gizli` görünüm
Şerit'e taşınır, eski varsayılan eşikler (%40, %80) bir kez %75'e çekilir; elle seçilen eşikler
korunur. Bkz. [CHANGELOG.md](CHANGELOG.md).

## Sorun giderme ve SSS

| Belirti | Ne bakılır |
|---|---|
| Kurulumdan sonra bant yok | Açık sohbette `/reload-plugins` çalıştırın. Tek satırlık kurulum Claude Code 2.1.275 ve sonrasını ister. |
| Bant kayboldu | `/kota` aç/kapat yapar; `/kota` ya da `/kota şerit` çalıştırın. |
| Dil yanlış | `dil` seçeneğini ayarlayın ya da `/kota dil tr` / `/kota dil en` çalıştırın. |
| 5 saat satırı yok | Varsayılan `gorunum` `hafta`dır (yalnız haftalık); `hepsi` seçin. 5 saatlik penceresi olmayan planlarda hiç görünmez. |
| İki bant ya da `2 bant açık` | Özgün `usage-quota` modu da yüklü: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, sonra `/reload-plugins`. Bant o modun ayarlarına dokunmaz; ilk kurulumda otomatik sıkıştırma ayarlarını ve öğrenilen hızı bir kez kopyalar. |
| Bant %37 diyor, Claude'un çubuğu %62 | Claude çubuğunu sıkıştırma penceresine (`auto`da 597k), bant modelin penceresine (1M) böler. Farklıysa bant pencere boyutunun yanına `Claude'da %62` ekler; bandın Oto %'si modelin penceresinin yüzdesi olarak kalır. İkisini eşitlemek için sıkıştırma penceresini modelinkine ayarlayın (uygulamadaki Otomatik sıkıştırma seçici ya da `settings.json` içindeki `autoCompactWindow`). |
| Sayılar soluk ya da eski diye işaretli | Kullanım servisi okunamadı (çevrimdışı, zaman aşımı, 429). Bant 2, 5, sonra 15 dakika ya da servisin istediği kadar bekler. |
| Ayarlar hatırlanmıyor | Aşağıdaki [Ayar deposu bozulursa](#ayar-deposu-bozulursa) bölümüne bakın. |
| Otomatik sıkıştırma hiç çalışmıyor | Motor önce sıkıştırıyor olabilir (bant o zaman `Claude %N` gösterir; [önerilen kurulum](#otomatik-sıkıştırma) notuna bakın) ya da başarısız denemelerden sonra "takılı" bekletme açıktır: bir kez **Sıkıştır**'a basın. |
| Diğer platformlar tablosu yok | Kadran isteğe bağlıdır ve çalışıyor olmalıdır. |

<a name="ayar-deposu-bozulursa"></a>
<details>
<summary><b>Ayar deposu bozulursa</b></summary>

Motorun deposu (`~/.claude/plugins/store/kota-bandi_*.json`) bozulmuş olabilir. Bant bunu
açılışta fark eder, her anahtarı `~/.claude/plugins/data/kota-bandi/depo/` altında kendi
dosyasında tutar, 5 dakikada bir yeniden dener ve depo düzelince değerleri geri taşır.

Elle onarım:

1. `~/.claude/plugins/store/kota-bandi_*.json` dosyasını yedekleyin.
2. Dosyayı silin.
3. `/reload-plugins` çalıştırın.

</details>

<details>
<summary><b>Bant neden benim eşiğim yerine <code>Claude %37</code> gösteriyor?</b></summary>

Claude Code kendi eşiğinde kendiliğinden sıkıştırır. Bu eşik sizinkine eşit ya da altındaysa önce
zaten motor sıkıştıracaktır; bu yüzden bant sormaz, sıkıştırmaz ve motorun eşiğini modelin bağlam
penceresine oranı olarak gösterir. Bandın devreye girmesini istiyorsanız `autoCompactWindow`
değerini yükseltin ya da bandın eşiğini motorunkinin altına indirin.

</details>

<details>
<summary><b>5 saatlik penceresi olmayan planlarda, örneğin Ultra'da çalışır mı?</b></summary>

Evet. Planın biçimi kullanım yanıtından okunur; planda olmayan pencereler hiç çizilmez. Abonelik
planı adları asla gösterilmez.

</details>

<details>
<summary><b>Claude Code'u yavaşlatır mı, model çağırır mı?</b></summary>

Model çağırmaz. Kullanım servisine tüm sohbetlerde en çok 2 dakikada bir sorulur; sohbet boşta
kaldıkça arka plan işleri seyrekleşir ve bellekteki kümeler sınırlıdır (`hooks/kaynak.ts`).

</details>

## Gizlilik

<details open>
<summary><b>Bandın okuduğu, gönderdiği ve sakladığı</b></summary>

- **Model çağrısı yok, telemetri yok.**
- **Ağ:** `api.anthropic.com/api/oauth/usage` (uygulamanın kendi "Plan usage limits" panelinin
  verisi), tüm sohbetlerde en çok 2 dakikada bir, oturumun kendi kimlik bilgisiyle; mod bu bilgiyi
  hiç görmez. `127.0.0.1` yalnız Kadran çalışıyorsa. İki adres de `plugin.json` içinde bildirilir
  (`network.hosts`).
- **Kadran jetonu:** Kadran'ın `baglanti.json` dosyasından okunur (`KADRAN_DIZINI`,
  `CETVEL_DIZINI`, sonra `%LOCALAPPDATA%\Kadran`, sonra `%LOCALAPPDATA%\Cetvel`), yalnız bellekte
  tutulur; asla günlüğe yazılmaz, çizilmez, saklanmaz. Adres her zaman `http://127.0.0.1:<port>`.
  Bant Kadran'a sohbet kimliğini değil, karmasını gönderir.
- **Yazılan dosyalar:** `~/.claude/plugins/store/` altındaki motor deposu, yedek klasör
  `~/.claude/plugins/data/kota-bandi/` (kullanım yanıtının anahtar adları ve türleri dahil; değer
  ya da jeton asla) ve yukarıdaki ortak klasör.
- **Abonelik planı adları asla gösterilmez.**

</details>

<a name="kadran"></a>

## İsteğe bağlı: Kadran ile diğer platformlar

[Kadran](https://github.com/yigityildiz0/kadran) (eski adıyla Burette / Cetvel), başka yapay zekâ
araçlarının kotalarını izleyen yerel bir kullanım servisidir (Rust daemon, Windows). Kadran
olmadan bant tek başına çalışır.

<details>
<summary><b>Bant Kadran ile ne yapar</b></summary>

Kadran çalışıyorsa bant bağlı her havuzu dolan payıyla listeler, 10 saniyede bir yoklar
(ETag/304), zaten okuduğu Claude değerlerini ona gönderir ve yalnız bir sohbet sorsun diye 2
dakikalık plan sorgusundan önce kira alır. Servis susarsa bant bekleme süresini artırır (5–60
sn), bölümü soluklaştırır ve 10 dakika sonra kaldırır.

</details>

## İlişkili projeler

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): otomatik sıkıştırma
  ayarını ve tahmini bu bantla paylaşır.
- [Kadran](https://github.com/yigityildiz0/kadran): diğer platformlar için isteğe bağlı yerel
  kullanım servisi.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): özgün mod.

## Kaldırma

```
claude plugin uninstall kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın.

<details>
<summary><b>Kalan dosyaları silmek</b></summary>

`~/.claude/plugins/data/kota-bandi/` elle silinebilir. Piksel Ofis hâlâ kullanıyorsa
`~/.claude/plugins/data/claude-auto-compact/` klasörünü bırakın.

</details>

## Geliştirme

Bkz. [AGENTS.md](AGENTS.md). Depo kökünden:

```
claude plugin validate --strict .
claude plugin test .
```

## Lisans

MIT. Copyright (c) 2026 Anant Raghunath ve Yiğit Yıldız. Bkz. [LICENSE](LICENSE).
