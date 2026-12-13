# Kota Bandı (claude-usage-band)

English | [Türkçe](README.tr.md)

A usage-quota band that sits right above the prompt box in Claude Code. It shows how much of
your plan's windows is **used** (weekly, the 5-hour window on plans that have one, and
per-model weekly counters), when a window will run out at the current pace, how full the
context window is (with its size, 200k or 1M), and compacts the conversation before it
overflows.

It is for people who hit Claude Code limits or a full context in the middle of work and want
to see it coming. The interface is in **English or Turkish** from the same code.

This is a fork of Anant Raghunath's
[usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) mod
(MIT, version 0.1.6). The original license is kept in `LICENSE`.

> **Compatibility:** new models or Claude Code updates can change what the usage service
> returns or how the prompt area is laid out. If something breaks, please open an issue.

## How it works at a glance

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
blends this window's pace with your usual one. The context fill drives the band's context row
and the auto-compact runner. Kadran is optional and only refines the pace (dashed line).

## Features

- **Used share of every window:** each limit shows what is used (`91% used` / `%91 doldu`);
  the bar fills to it, and a tick marks where the current pace ends at the reset. 99.6% reads
  `99%`, never full until 100%.
- **Plan-aware windows:** the plan's shape is read from the usage answer. Plans without a
  5-hour window (Ultra) never draw one; a model's own weekly counter gets its own row
  (`Weekly · <model>`) and never raises the general warning.
- **Run-out forecast:** when a window is on course to fill before it resets, the band says
  when (`~23:12`), marked `(est.)` while too little of the window has been seen.
- **Effective binding window:** the window that holds you back first is named in the headline.
- **Early-exhaustion warning:** one notification per window period, shared by all chats.
- **Context window:** size (`200k`, `1M`), fill percentage, free tokens, and a split into
  Messages, Tools and Other.
- **Compact button and auto-compact:** a **Compact** button (`Compacting…` while it runs) and
  per-chat automatic compaction, on by default at 75%, adjustable with `−` / `+`.
- **Views:** Detailed, Compact, a one-line Strip, or Off; shared by all chats.
- **Which windows (`gorunum`):** weekly only (default), weekly + model counter, every window,
  or context only.
- **Offline and rate-limited states** are shown in every view instead of stale numbers.
- **One band only:** if the same mod is installed from two marketplaces, one copy draws and
  the other stays silent (`hooks/sahip.ts`).
- **Resource guard:** shared files are rotated daily, background work slows when the chat is
  idle, and in-memory sets are capped (`hooks/kaynak.ts`, `tests/kaynak.test.tsx`).

## Install

```
/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
```

This one-step line works on Claude Code 2.1.275 or later. If your version does not recognise
it, add the marketplace first and install from it:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

Afterwards, run `/reload-plugins` in open chats.

## Usage

### Plugin options

| Option | Values | Default |
|---|---|---|
| `dil` (language) | `tr`, `en`, `otomatik` (follows Claude Code's `language` setting, then `LC_ALL` / `LC_MESSAGES` / `LANG`, then the system locale) | `tr` |
| `gorunum` (band view) | `hafta` weekly window · `hafta-model` weekly + a model's own weekly counter · `hepsi` every window of the plan · `baglam` context only | `hafta` |

The context fill is always shown. Forecasts and warnings follow the windows that are shown.
`python scripts/paketle.py` builds one zip per `gorunum` value with that value as the default
(into `dist/`, which is not committed).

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

Every view lays out from 20 columns up without overlapping or clipped numbers. When the height
(`maxRows`) is tight, the other-platform table folds into one summary line before the detailed
view gives way to the compact one. Breakpoints: [docs/tasarim.md](docs/tasarim.md) (Turkish).

## How the forecast works

All of it lives in `hooks/tahmin.ts` as pure functions of a reading, the time and the pace.

1. **Your usual pace.** At each window change the previous window's peak is kept; the median of
   the last 8 peaks is your typical use per window (50% until something is learned).
2. **This window's pace.** `own = (used − skip) / elapsed`. `skip` is the one-off jump the first
   reply of a reopened chat makes by re-reading its old context; it stays in the used share but
   is left out of the pace.
3. **Blend.** `weight = elapsed / (elapsed + 0.25 × window)`, so this window's own pace counts for
   half once a quarter of the window has passed:
   `rate = weight × own + (1 − weight) × typical / window`.
4. **Kadran's pace (optional).** When Kadran holds a forecast for the same window (reset within
   10 minutes), its EWMA pace is used instead, if it is not faster than the window allows
   (100%/h for 5 hours, 20%/h for weekly). For windows of a day or more only a verified
   (`hazir`) forecast counts, capped at 4 × (used + 1) / elapsed, so one short burst is not read
   as the pace of the whole week.
5. **Run-out time.** `projected = used + rate × remaining` and
   `runOutAt = now + (100 − used) / rate`. The window "runs out" only if `projected` reaches 100%
   at least one minute before the reset.
6. **Rough or firm.** A forecast is marked `(est.)` while fewer than 3 whole percent have been
   used since the window opened, before a quarter of the window, or before half of it while no
   past window is learned.
7. **Colour.** Used ≥ 75% is amber, ≥ 90% red. A firm run-out raises it to amber from 30% used
   and red from 85%; a rough one to amber from 60%. A window opens green whatever the pace.
8. **Binding window.** A full window first (the one that opens last), else the one that runs out
   first, else the one with the most used (weekly on a tie). Per-model counters never bind.
9. **Early warning.** A toast fires when a firm forecast runs out at least 15 minutes before the
   reset with at least 30% used, holds for 90 seconds, and (when Kadran gives a range) even its
   low end runs out. Once per window, for all chats.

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
not compact at once: the band asks with its own buttons (compact now, or wait for the next compaction). The desktop
app has no direct compaction, so there the band types `/compact`; which way works is learnt from
a compaction that started, never from one refusal (`hooks/register.tsx`).

Claude Code's own compaction is independent of mods, and it runs mid-turn too (the band waits
for the turn to end). Recommended: set `autoCompactWindow` in `settings.json` (for example
`400000`: a 1M window then compacts at about 37%) and leave `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`
unset. The engine goes first: when its threshold is at or under the band's %, the band stands
back (no ask, no compaction) and shows the engine's instead (`engine 37%`). Without
`autoCompactWindow`, keep `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` above 95 (for example `97`) or unset,
so the band's threshold acts first.

A few holds keep it from repeating itself: an ask left unanswered for a minute counts as "now";
a "stuck" hold (the compaction was refused, or the context is still past the %) is tried again
when a turn ends 5 minutes later; after any compaction the band waits 3 minutes, and for the
next reply's %, so a stale % never fires a second one.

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

| File | Written by | Content |
|---|---|---|
| `kota-tahmin.json` | the band | `{ at, list: [{ kind, percent, resetsAt, status, projected, runOutAt }] }` for every window with a reset (`status` is `ok` or `out`; `runOutAt` is 0 when none). Last writer wins: one account. |
| `<chat>.json` | either mod | `isOn`, `at`, and `t` (time of a press, 0 for a default). A change in either mod reaches the other within about 3 seconds. |
| `kota-bandi.<chat>.alive` | the band | Timestamp, rewritten every 5 s while armed (also in the Strip and Off views; not while the band asks, or is stuck because no compaction would start). Per chat, so a chat without the band still gets its compaction. |

The folder is swept once a day: beat files older than a day or beyond the newest 60, and chat
settings older than 30 days or beyond the newest 100 (never the open chat's own file).
`hooks/shared.ts` defines this format and is kept identical in both mods.

## Updating

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Then run `/reload-plugins` in open chats. Settings carry over: the stored `gizli` view becomes
the Strip, and old default thresholds (40%, 80%) move to 75% once; thresholds set by hand are
kept. See [CHANGELOG.md](CHANGELOG.md).

## Troubleshooting

| Symptom | What to check |
|---|---|
| No band after install | Run `/reload-plugins` in the open chat. The one-line install needs Claude Code 2.1.275 or later. |
| The band vanished | `/kota` toggles it; run `/kota` or `/kota strip`. |
| Wrong language | Set the `dil` option or run `/kota dil en` / `/kota dil tr`. |
| No 5-hour row | The default `gorunum` is `hafta` (weekly only); use `hepsi`. Plans without a 5-hour window never show one. |
| Two bands, or a warning that two are on | The original `usage-quota` mod is also loaded: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, then `/reload-plugins`. The band never changes that mod's settings; on first install it copies its auto-compact settings and learned pace once. |
| Numbers greyed or marked old | The usage service could not be read (offline, timeout, 429). The band backs off 2, 5, then 15 minutes, or what the service asks. |
| Settings not remembered | The engine's store (`~/.claude/plugins/store/kota-bandi_*.json`) may be damaged. The band detects it at startup, keeps each key in its own file under `~/.claude/plugins/data/kota-bandi/depo/`, retries every 5 minutes and moves the values back. To repair by hand: back up and delete the store file, then `/reload-plugins`. |
| Auto-compact never fires | The engine may compact first (the band then shows `engine N%`; see `autoCompactWindow` and `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` above), or a "stuck" hold is on after failed tries: press **Compact** once. |
| No other-platform table | Kadran is optional and must be running. |

## Privacy

- **No model calls, no telemetry.**
- **Network:** `api.anthropic.com/api/oauth/usage` (the data of the app's own "Plan usage
  limits" panel), at most once every 2 minutes across all chats, through the session's own
  credential, which the mod never sees. `127.0.0.1` only if Kadran runs. Both hosts are
  declared in `plugin.json` (`network.hosts`).
- **Kadran token:** read from Kadran's `baglanti.json` (`KADRAN_DIZINI`, `CETVEL_DIZINI`, then
  `%LOCALAPPDATA%\Kadran`, then `%LOCALAPPDATA%\Cetvel`), kept in memory only, never logged,
  drawn or stored. The address is always `http://127.0.0.1:<port>`. The band sends Kadran a hash
  of the chat id, never the id.
- **Files written:** the engine store under `~/.claude/plugins/store/`, the fallback folder
  `~/.claude/plugins/data/kota-bandi/` (including the usage answer's key names and types, never
  values or tokens), and the shared folder above.
- **Plan names are never shown.**

## Optional: other platforms through Kadran

[Kadran](https://github.com/yigityildiz0/kadran) (formerly Burette / Cetvel) is a local usage
service (a Rust daemon, Windows) that tracks quotas of other AI tools. If it is running, the
band lists each connected pool with the share used, polls it every 10 seconds (ETag/304), sends
it the Claude figures it already reads, and takes a lease before the 2-minute plan query so only
one chat asks. If it goes quiet the band backs off (5 to 60 s), greys the section, and drops it
after 10 minutes. Without Kadran the band works on its own.

## Related projects

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): shares the
  auto-compact setting and the forecast with this band.
- [Kadran](https://github.com/yigityildiz0/kadran): optional local usage service for other platforms.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): the original mod.

## Uninstall

```
claude plugin uninstall kota-bandi@claude-usage-band
```

then `/reload-plugins` in open chats. `~/.claude/plugins/data/kota-bandi/` can be removed by
hand; keep `~/.claude/plugins/data/claude-auto-compact/` if Piksel Ofis still uses it.

## Development

See [AGENTS.md](AGENTS.md). From the repository root:

```
claude plugin validate --strict .
claude plugin test .
```

## License

MIT. Copyright (c) 2026 Anant Raghunath and Yiğit Yıldız. See [LICENSE](LICENSE).
