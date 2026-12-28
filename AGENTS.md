# AGENTS.md

Guidance for agents (and people) contributing to Kota Bandı, a Claude Code mod that draws a
usage-quota band above the prompt box. User-facing description: [README.md](README.md).

## Layout

| Path | Role |
|---|---|
| `.claude-plugin/plugin.json` | Plugin manifest (name `kota-bandi`) |
| `.claude-plugin/marketplace.json` | Marketplace entry, so the repo installs with `/plugin install` |
| `hooks/hooks.json` | Names the one hooks module, `./register.tsx` |
| `hooks/register.tsx` | Registers the hooks and the `/kota` command, nothing else |
| `hooks/dongu.ts` | The one 5-second timer, its table of jobs, session set-up, daily housekeeping |
| `hooks/okuma.ts` | One reading of everything, and whether it changed anything visible |
| `hooks/baglam.ts` | The context, on the scale of the window Claude Code compacts in; the exact count |
| `hooks/sikistirma.ts` | The Compact button; where Claude Code compacts; every compaction heard |
| `hooks/limitler.ts`, `hooks/plan.ts` | The usage service and its back-off; the plan's shape and the `gorunum` views |
| `hooks/tempo.ts`, `hooks/tahmin.ts` | Learned pace, early warning, shared forecast; forecast and text helpers as pure functions |
| `hooks/durum.ts` | The state values: read and written only here |
| `hooks/ayarlar.ts` | Language, view, one-time copy of the older mod's settings |
| `hooks/ciz/` | The drawing: `tuval` (what to draw), `bant`, `ayrintili`, `kisa`, `serit`, `denetim`, `diger`, `ortak`, `parcalar`, `gosterge` (gauges and alerts), `ikon`, `yan` and `yan-kutu` (the box beside the message box) |
| `hooks/dil.ts` | Every user-visible string in Turkish and English, and language resolution (`dil` option, `/kota dil`) |
| `hooks/kalici.ts` | Persistence between chats and restarts, with a fallback to small files when the engine store is broken |
| `hooks/cetvel.ts` | Client of the optional Kadran service (loopback HTTP; formerly Burette / Cetvel, whose names the file keeps) |
| `hooks/sahip.ts` | One band when the same mod is installed from two marketplaces |
| `hooks/kaynak.ts` | Resource guard: capped memory, idle back-off, daily file rotation (kept identical in piksel-ofis) |
| `hooks/shared.ts` | Writes the forecast (`kota-tahmin.json`) that piksel-ofis reads, and sweeps that folder |
| `types/index.d.ts` | State types the band and its helpers share |
| `docs/views/` | README pictures: `{ultra,5h}-<look>-{en,tr}-{dark,light}.png`, drawn with sample data |
| `docs/band-{en,tr}.gif` | The animated picture at the top of the README (the older `docs/band-*.png` and `docs/states-*.png` are no longer used by it) |
| `docs/tasarim.md` | Design notes (Turkish) |
| `tests/band.test.tsx` | Band, forecast and layout tests (engine test harness) |
| `tests/sikistirma.test.tsx` | Compaction: the button, the shown threshold |
| `tests/hiz.test.tsx` | The buttons answer at once, whatever the disk does |
| `tests/basarim.test.tsx` | Counts what the band does while idle and during a reply, with ceilings |
| `tests/kaynak.test.tsx` | Resource guard ceilings |
| `tests/taslak.test.tsx` | The new chat screen's band, and `/kota 5h` / `/kota ultra` |
| `tests/zaman.ts` | Time helper for tests |
| `scripts/paketle.py` | Builds the two downloadable editions, `kota-bandi-ultra.zip` and `kota-bandi-5h.zip`, into `dist/` (not committed) |

## Run the tests

```
claude plugin validate --strict .
claude plugin test .
```

Run both from the repository root. Both must pass before a change is done.

## Rules

- **User-visible text lives in `hooks/dil.ts`, in Turkish and English.** Add every new string
  to both tables. Turkish keeps its percent style (`%60`) and g/sa/dk units; English uses `60%`
  and d/h/m. Code, comments and docs are English, except `docs/tasarim.md`, the design notes,
  which are in Turkish.
- **The band never compacts by itself.** Only its button does. It shows the threshold Claude Code names. Every context percentage is a share of the window Claude Code compacts in.
- **Mind what piksel-ofis relies on.** It reads `claude-auto-compact/kota-tahmin.json`; a change to
  that format needs a matching change there. `hooks/kaynak.ts` is kept identical in both mods.
- **The new chat screen is different.** There the app renders `AbovePrompt` with the request id
  `above-prompt-draft` (`DRAFT_BAND`), removes every picture inside a button and writes the button's label
  instead, and clicks do nothing. Draw no `Button` there.
- **Two editions, one code base.** They differ only in the default of `gorunum`; never fork the code for one.
- **One timer.** A new background job goes into the table in `hooks/dongu.ts`, never on a timer of its
  own, and state is written only when something visible has changed.
- **Never hardcode user-specific data.** No personal names, e-mail addresses, machine names,
  absolute user paths or keys in code, tests, data or docs. Use `~` or a placeholder in
  example paths. Tests use fake paths such as `C:/ev/.claude`.
- **Keep secrets out of output.** The Kadran token stays in memory: never log, draw or store
  it. The mod never sees the session credential.
- **Layout must not overflow or clip** at any width from 20 columns up. When you change the
  layout, extend the width tests; see [docs/tasarim.md](docs/tasarim.md) for the breakpoints.
- **Do not show subscription plan names** anywhere in the band.
- **Do not touch the original usage-quota mod's settings.** The band only reads them once on
  first install.
- `README.md` holds both languages, English first and Turkish below: change both halves together, and
  do not document features that do not exist. `README.tr.md` only points there.
- When the drawing or its texts change, draw the pictures in `docs/` again.
- Add or update a test with every behaviour change; do not delete a test to make it pass.

## Updating this copy

If the user asks to update this project, or whether it is current, follow [UPDATE.md](UPDATE.md): it names the repository, this copy's version and the safe steps. Kullanıcı "güncelle" derse aynı dosyayı izle.
