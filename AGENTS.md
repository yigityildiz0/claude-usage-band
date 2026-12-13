# AGENTS.md

Guidance for agents (and people) contributing to Kota Bandı, a Claude Code mod that draws a
usage-quota band above the prompt box. User-facing description: [README.md](README.md).

## Layout

| Path | Role |
|---|---|
| `.claude-plugin/plugin.json` | Plugin manifest (name `kota-bandi`) |
| `.claude-plugin/marketplace.json` | Marketplace entry, so the repo installs with `/plugin install` |
| `hooks/hooks.json` | Names the one hooks module, `./register.tsx` |
| `hooks/register.tsx` | The mod: the `AbovePrompt` band (terminal, desktop and mobile surfaces), the `/kota` command, polling, notifications, auto-compact runner |
| `hooks/tahmin.ts` | Forecast and text helpers: pure functions of a reading, the time and the learned pace |
| `hooks/esik.ts` | Auto-compact default threshold and the one-time pass that moves old defaults |
| `hooks/kalici.ts` | Persistence between chats and restarts, with a fallback to small files when the engine store is broken |
| `hooks/cetvel.ts` | Client of the optional Kadran service (loopback HTTP; formerly Burette / Cetvel, whose names the file keeps) |
| `hooks/dil.ts` | Every user-visible string in Turkish and English, and language resolution (`dil` option, `/kota dil`) |
| `hooks/plan.ts` | Reads the plan's shape (`limits[]`, 5-hour, weekly, per-model counters) from the usage answer; `gorunum` views |
| `hooks/sahip.ts` | One band when the same mod is installed from two marketplaces |
| `hooks/kaynak.ts` | Resource guard: capped memory, idle back-off, daily file rotation (kept identical in piksel-ofis) |
| `hooks/shared.ts` | Shared auto-compact file protocol and `kota-tahmin.json` (see rules below) |
| `types/index.d.ts` | State types the band and its helpers share |
| `tests/band.test.tsx` | Band, forecast, auto-compact and layout tests (engine test harness) |
| `tests/kaynak.test.tsx` | Resource guard ceilings |
| `tests/zaman.ts` | Time helper for tests |
| `scripts/paketle.py` | Builds one release zip per `gorunum` value into `dist/` (not committed) |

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
- **Do not edit `hooks/shared.ts` or `hooks/kaynak.ts` on their own.** `shared.ts` defines the
  file format under `claude-auto-compact` (`<chat>.json`, `<mod>.<chat>.alive`,
  `kota-tahmin.json`) that piksel-ofis shares; both files are kept identical across the mods. A format change needs a matching change in every mod that
  uses it.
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
- Keep the README (English) and README.tr.md (Turkish) in step, and do not document features
  that do not exist.
- Add or update a test with every behaviour change; do not delete a test to make it pass.
