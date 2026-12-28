<a id="english"></a>

<p align="center">
  <img src="assets/logo.svg" width="112" height="112" alt="Kota Bandı logo: three horizontal quota and context gauges with pace ticks on matte graphite">
</p>

<h1 align="center">Kota Bandı <sub>(claude-usage-band)</sub></h1>

<p align="center"><b>A small band above the message box in Claude Code that shows how much of your plan is used, when it resets, whether it will last, and how full the chat is.</b></p>

<p align="center">
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest"><img src="https://img.shields.io/github/v/release/yigityildiz0/claude-usage-band?label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/yigityildiz0/claude-usage-band" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-plugin-D97757" alt="Claude Code plugin">
  <img src="https://img.shields.io/badge/runs%20in-terminal%20%7C%20desktop%20%7C%20mobile-555" alt="Runs in the terminal, desktop and mobile apps">
  <img src="https://img.shields.io/badge/interface-EN%20%7C%20TR-2b7bb9" alt="Interface in English and Turkish">
</p>

<p align="center"><b>English</b> | <a href="#turkce">Türkçe</a></p>

<p align="center"><a href="#start-in-three-steps">Install</a> · <a href="#two-editions-pick-yours">Two editions</a> · <a href="#every-look">Every look</a> · <a href="#reading-a-gauge">Reading it</a> · <a href="#settings">Settings</a> · <a href="#common-problems">Problems</a></p>

![The band changes from the short view to the details, the strip and the small box, one click each](docs/band-en.gif)

<sub>Sample picture. Every picture on this page is drawn by the band's own code with made-up figures; none is a screenshot of a real account.</sub>

## Start in three steps

1. **Install.** Open a chat in Claude Code, paste this line where you normally type your message, and press Enter. (It is not a PowerShell or Terminal command.)

   ```
   /plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
   ```

2. **Load it.** In a chat that was already open, type `/reload-plugins` and press Enter. The band appears above the message box; its figures fill in within a few seconds, or after the first reply.
3. **Make it yours.** The band starts in Turkish: type `/kota lang en` once. If your plan has a 5-hour limit, type `/kota 5h` too. Both choices are kept.

Needs Claude Code 2.1.275 or newer. If your version does not know that line, use these two instead:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

## Two editions: pick yours

It is one band. The editions differ only in which limits they show, and you can switch at any time.

| Your usage panel (`/usage`) shows | Take | Switch to it any time |
|---|---|---|
| a 5-hour (session) limit **and** a weekly one | **5-hour edition** | `/kota 5h` |
| only a weekly limit (the author's Ultra plan, for one) | **Ultra edition** | `/kota ultra` |

<table>
<tr><td>

### Ultra edition · the week and the context

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-short-en-dark.png">
  <img src="docs/views/ultra-short-en-light.png" width="860" alt="Ultra edition: the weekly quota and the context on one row">
</picture>

**⬇ [Download kota-bandi-ultra.zip](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/kota-bandi-ultra.zip)** &nbsp;or install with the line in [step 1](#start-in-three-steps); this is its default.

</td></tr>
</table>

<table>
<tr><td>

### 5-hour edition · the 5-hour window, the week and the context

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-short-en-dark.png">
  <img src="docs/views/5h-short-en-light.png" width="860" alt="5-hour edition: the 5-hour window, the week and the context on three rows of equal length">
</picture>

**⬇ [Download kota-bandi-5h.zip](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/kota-bandi-5h.zip)** &nbsp;or install with the line in [step 1](#start-in-three-steps), then type `/kota 5h`.

</td></tr>
</table>

The 5-hour edition shows every window your plan has, a model's own weekly counter too if there is one.

<details>
<summary><b>The 5-hour edition in one line, from a terminal</b></summary>

```
claude plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band --config gorunum=hepsi
```

</details>

<details>
<summary><b>Installing from a downloaded zip</b></summary>

1. Unzip it into a folder you will keep, for example `Documents\kota-bandi`.
2. In a Claude Code chat, type `/plugin marketplace add` followed by a space and the full path of that folder.
3. Type `/plugin install kota-bandi@kota-bandi-5h` (for the other one: `kota-bandi@kota-bandi-ultra`).
4. Type `/reload-plugins`, then `/kota lang en`.

To update such an install, unzip the new file over the same folder, then run `/plugin marketplace update kota-bandi-5h` and `/plugin update kota-bandi@kota-bandi-5h` (or the `ultra` names).

</details>

## Every look

Five ways to show it, and the moments when it speaks up.

| View | What it is for | How to get there |
|---|---|---|
| **Short** | The everyday view. | the *Short* button in the details, or `/kota short` |
| **Details** | The same gauges with their explanations. | click a gauge, the *Details* button, or `/kota detailed` |
| **Strip** | One thin line, when you want more room. | the *Strip* button, or `/kota strip` |
| **Box** | One small box beside the message box. In a terminal it stands at the right end of the band's row. | the *Box* button, or `/kota box` |
| **Off** | Nothing is shown. | `/kota`; the same word turns it on again |

The view is shared by all your chats and remembered after a restart.

### Ultra edition

<table>
<tr><td>

**Short** · the everyday view. `/kota short`<br>Two gauges on one row: the week and the context.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-short-en-dark.png">
  <img src="docs/views/ultra-short-en-light.png" width="860" alt="Sample picture of the Ultra edition, short view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Details** · click a gauge, or `/kota detailed`<br>What is left, when it resets and whether it lasts; on the right, what fills the context and where compaction happens.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-details-en-dark.png">
  <img src="docs/views/ultra-details-en-light.png" width="860" alt="Sample picture of the Ultra edition, details view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Strip** · one thin line. `/kota strip`<br>Signs and numbers only. A click anywhere on it brings the band back.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-strip-en-dark.png">
  <img src="docs/views/ultra-strip-en-light.png" width="860" alt="Sample picture of the Ultra edition, strip view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Box** · the band's row goes away. `/kota box`<br>One small box beside the message box: the week and the context. A click brings the band back.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-box-en-dark.png">
  <img src="docs/views/ultra-box-en-light.png" width="860" alt="Sample picture of the Ultra edition, box view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Close to compaction** · the context turns amber<br>The band says how many tokens are left before Claude Code condenses the chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-near-compaction-en-dark.png">
  <img src="docs/views/ultra-near-compaction-en-light.png" width="860" alt="Sample picture of the Ultra edition, close to compaction view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Running low** · amber<br>At this pace the week runs out before it resets, and the band says when.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-running-low-en-dark.png">
  <img src="docs/views/ultra-running-low-en-light.png" width="860" alt="Sample picture of the Ultra edition, running low view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Nearly out** · red<br>The week is nearly used up, and the context is past the compaction point, so the next reply compacts.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-nearly-out-en-dark.png">
  <img src="docs/views/ultra-nearly-out-en-light.png" width="860" alt="Sample picture of the Ultra edition, nearly out view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Compacting** · after **Compact**<br>The band says so while Claude Code writes the summary; the other buttons go on working.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-compacting-en-dark.png">
  <img src="docs/views/ultra-compacting-en-light.png" width="860" alt="Sample picture of the Ultra edition, compacting view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**New chat screen** · before your first message<br>Gauges only, no buttons: the app strips pictures out of buttons on this screen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-new-chat-en-dark.png">
  <img src="docs/views/ultra-new-chat-en-light.png" width="860" alt="Sample picture of the Ultra edition, new chat screen view">
</picture>

</td></tr>
</table>

### 5-hour edition

<table>
<tr><td>

**Short** · the everyday view. `/kota short`<br>Three rows of the same length: the 5-hour window, the week and the context; four buttons in a square at the right.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-short-en-dark.png">
  <img src="docs/views/5h-short-en-light.png" width="860" alt="Sample picture of the 5-hour edition, short view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Details** · click a gauge, or `/kota detailed`<br>The 5-hour window and the week one under the other; on the right, what fills the context and where compaction happens.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-details-en-dark.png">
  <img src="docs/views/5h-details-en-light.png" width="860" alt="Sample picture of the 5-hour edition, details view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Strip** · one thin line. `/kota strip`<br>Both windows on one thin line, marked `5h` and `Wk`. A click anywhere brings the band back.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-strip-en-dark.png">
  <img src="docs/views/5h-strip-en-light.png" width="860" alt="Sample picture of the 5-hour edition, strip view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Box** · the band's row goes away. `/kota box`<br>One small box beside the message box: the window that will run out first, and the context.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-box-en-dark.png">
  <img src="docs/views/5h-box-en-light.png" width="860" alt="Sample picture of the 5-hour edition, box view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Close to compaction** · the context turns amber<br>The band says how many tokens are left before Claude Code condenses the chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-near-compaction-en-dark.png">
  <img src="docs/views/5h-near-compaction-en-light.png" width="860" alt="Sample picture of the 5-hour edition, close to compaction view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Running low** · amber<br>At this pace the 5-hour window runs out before it resets, and the band says when.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-running-low-en-dark.png">
  <img src="docs/views/5h-running-low-en-light.png" width="860" alt="Sample picture of the 5-hour edition, running low view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Nearly out** · red<br>The 5-hour window is nearly used up, and the context is past the compaction point, so the next reply compacts.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-nearly-out-en-dark.png">
  <img src="docs/views/5h-nearly-out-en-light.png" width="860" alt="Sample picture of the 5-hour edition, nearly out view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Compacting** · after **Compact**<br>The band says so while Claude Code writes the summary; the other buttons go on working.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-compacting-en-dark.png">
  <img src="docs/views/5h-compacting-en-light.png" width="860" alt="Sample picture of the 5-hour edition, compacting view">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**New chat screen** · before your first message<br>Gauges only, no buttons: the app strips pictures out of buttons on this screen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-new-chat-en-dark.png">
  <img src="docs/views/5h-new-chat-en-light.png" width="860" alt="Sample picture of the 5-hour edition, new chat screen view">
</picture>

</td></tr>
</table>

## Reading a gauge

| On the band | Meaning |
|---|---|
| Clock sign and a bar | A quota window: the share you have **used**. |
| `↻ 3d 7h` | Time until that window resets. |
| Notch on the quota bar | Where the window is on course to end at your present pace. |
| Half-filled sign and a bar | The context: how much of the chat Claude is holding in memory. Blue is messages, purple tools, grey the rest. |
| Two arrows and `298k` | Tokens left until Claude Code compacts the chat, that is, condenses it into a summary. |
| Notch on the context bar | The point where that happens. |
| Green, amber, red | Fine, take care, nearly out. The colour looks at both use and pace. |
| `▲` and a few words | Something needs you: `▲ Runs out Thu 10:15`, `▲ 37k until compaction`, `▲ data from 9m ago`. While all is well there are no words at all. |

The forecast is an estimate from your recent pace. A rough one says *around*.

## What every button does

| Button | What it really does |
|---|---|
| **Compact** | Runs Claude Code's own `/compact` on this chat, now. While it runs the band says *Compacting…* and the other buttons go on working. |
| **Details** / **Short** | Changes the view. |
| **Strip** | Folds the band into one thin line. |
| **Box** | Folds the band into the small box. |
| A gauge | Opens the details. |

The band **never compacts a chat by itself**. Claude Code does that at its own threshold, which you choose in Claude Code; the band only shows where it is.

## Settings

| Setting | Values | Default | Where |
|---|---|---|---|
| Language (`dil`) | `tr`, `en`, `otomatik` (follows Claude Code, then the system) | `tr` | `/kota lang en`, or the plugin's options in `/plugin` |
| Shown windows (`gorunum`) | `hafta`: weekly (Ultra edition) · `hafta-model`: weekly and a model's own counter · `hepsi`: every window of the plan (5-hour edition) · `baglam`: the context only | `hafta`; `hepsi` in the 5-hour zip | `/kota ultra`, `/kota 5h`, or the plugin's options in `/plugin` |
| View | detailed, short, strip, box, off | short | the buttons or `/kota` |

`/kota` commands: `/kota` (on or off), `/kota detailed`, `/kota short`, `/kota strip`, `/kota box`, `/kota 5h`, `/kota ultra`, `/kota lang tr|en|auto`.

## Common problems

| Problem | What to do |
|---|---|
| No band after installing | Type `/reload-plugins` in that chat. Check that Claude Code is 2.1.275 or newer. |
| The band is gone | `/kota` turns it on and off; type it once more. |
| It speaks Turkish | `/kota lang en` |
| The 5-hour window is missing | `/kota 5h`. Some plans have no 5-hour window. |
| The new chat screen shows long texts instead of signs | Fixed in 0.16: update, then restart Claude Code. |
| `▲ data from 9m ago` | The plan could not be read lately (offline, or the service asked to wait). The band shows the last figures and tries again by itself. |
| A button spins for a few seconds after a long break | The desktop app stops the process of an idle chat and starts it again on your first click. The band cannot shorten that start. |
| Two bands | Two copies are installed (the zip and the GitHub one, or the original `usage-quota` mod). Uninstall one in `/plugin`, then `/reload-plugins`. |
| Settings are forgotten | A damaged settings file is repaired by itself and the old one kept in `~/.claude/plugins/data/kota-bandi/bozuk/`. If it goes on, please open an issue. |

New models and new Claude Code versions can change what the usage service answers. If something breaks, please [open an issue](https://github.com/yigityildiz0/claude-usage-band/issues).

## Update and uninstall

To update, tell your AI assistant "update it" ([UPDATE.md](UPDATE.md) tells it how), or type:

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

To remove: `/plugin uninstall kota-bandi@claude-usage-band`. Then `/reload-plugins` in open chats. Its files stay in `~/.claude/plugins/data/kota-bandi/`; you can delete that folder. What changed in each version is in the [CHANGELOG](CHANGELOG.md).

## Privacy

- **It calls no model and sends no telemetry.** *Compact* has Claude Code write the summary, as `/compact` does.
- **Network:** `api.anthropic.com/api/oauth/usage`, the figures of the app's own usage panel, through the session's own credential, which the mod never sees. All your chats together ask at most every 2 minutes, and once more when a chat opens. `127.0.0.1` only if Kadran runs.
- **Files:** settings in Claude Code's plugin store, a copy in `~/.claude/plugins/data/kota-bandi/`, and the forecast in `~/.claude/plugins/data/claude-auto-compact/kota-tahmin.json`, so that [Pixel Office](https://github.com/yigityildiz0/claude-pixel-office) shows the same one.
- The name of your plan is never shown.

## Optional: other platforms

If [Kadran](https://github.com/yigityildiz0/kadran), a tray app for AI limits, runs on the same computer, the details also list your other platforms. Without it nothing is missing and nothing is asked. The band reads Kadran's port and token from its own folder, talks to `127.0.0.1` only, and never stores or shows the token.

## For AI assistants

If someone gave you this link: this repository is a **Claude Code plugin (mod)** named `kota-bandi`, written in TypeScript and loaded by Claude Code. It is not a standalone app, a website, an npm package or an MCP server.

- **Install:** `/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band` inside Claude Code 2.1.275 or newer, then `/reload-plugins`.
- **Which edition:** if the person's plan has a 5-hour limit, run `/kota 5h` afterwards (or install with `--config gorunum=hepsi`); otherwise change nothing.
- **Use:** `/kota` and the words listed under [Settings](#settings). The interface starts in Turkish: `/kota lang en`.
- **Limits:** it shows figures and never starts a compaction by itself. The forecast is an estimate.
- **More:** [llms.txt](llms.txt) (purpose, files, settings and defaults, limits), [AGENTS.md](AGENTS.md) (working on the code), [UPDATE.md](UPDATE.md) (updating an installed copy).

## Development

```
claude plugin validate --strict .
claude plugin test .
python scripts/paketle.py
```

Notes for contributors are in [AGENTS.md](AGENTS.md).

## Related projects

| Project | What it is |
|---|---|
| [claude-pixel-office](https://github.com/yigityildiz0/claude-pixel-office) | The work of a chat and its subagents as a live pixel-art office. |
| [kadran](https://github.com/yigityildiz0/kadran) | A tray app for AI limits. |

## License

[MIT](LICENSE). This is a fork of Anant Raghunath's [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) mod, version 0.1.6; the original license is kept in `LICENSE`. Not affiliated with or endorsed by Anthropic.

---

<a id="turkce"></a>

# Kota Bandı

**Claude Code'da mesaj kutusunun üstünde duran küçük bir bant: hakkının ne kadarını kullandın, ne zaman yenileniyor, bu hızla yetecek mi, sohbet ne kadar doldu.**

[English](#english) | **Türkçe**

[Kurulum](#üç-adımda-başla) · [İki sürüm](#iki-surum) · [Her görünüm](#her-görünüm) · [Okuma](#göstergeyi-okumak) · [Ayarlar](#ayarlar) · [Sorunlar](#sık-sorunlar)

![Bant kısa görünümden ayrıntılara, şeride ve küçük kutuya birer tıkla geçiyor](docs/band-tr.gif)

<sub>Örnek görüntü. Bu sayfadaki bütün görselleri bandın kendi çizim kodu, uydurma sayılarla çizdi; hiçbiri gerçek bir hesabın ekran görüntüsü değildir.</sub>

## Üç adımda başla

1. **Kur.** Claude Code'da bir sohbet aç, bu satırı mesaj yazdığın yere yapıştır ve Enter'a bas. (PowerShell ya da Terminal komutu değildir.)

   ```
   /plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
   ```

2. **Yükle.** Zaten açık olan sohbette `/reload-plugins` yazıp Enter'a bas. Bant mesaj kutusunun üstünde belirir; sayılar birkaç saniyede ya da ilk yanıttan sonra gelir.
3. **Kendine göre ayarla.** Planında 5 saatlik limit varsa bir kez `/kota 5h` yaz. Bant Türkçe başlar; İngilizce istersen `/kota dil en`. Seçimlerin hatırlanır.

Claude Code 2.1.275 ya da üstü gerekir. Sürümün o satırı tanımazsa bu ikisini kullan:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

<a id="iki-surum"></a>

## İki sürüm: kendine uyanı seç

Bant tektir. Sürümler yalnız hangi limitleri gösterdiğinde ayrılır ve istediğin an değiştirebilirsin.

| Kullanım panelinde (`/usage`) | Al | İstediğin an geç |
|---|---|---|
| 5 saatlik (oturum) limit **ve** haftalık limit görünüyor | **5 saatlik sürüm** | `/kota 5h` |
| yalnız haftalık limit görünüyor (ör. yazarın Ultra planı) | **Ultra sürümü** | `/kota ultra` |

<table>
<tr><td>

### Ultra sürümü · hafta ve bağlam

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-short-tr-dark.png">
  <img src="docs/views/ultra-short-tr-light.png" width="860" alt="Ultra sürümü: tek satırda haftalık kota ve bağlam">
</picture>

**⬇ [kota-bandi-ultra.zip indir](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/kota-bandi-ultra.zip)** &nbsp;ya da [1. adımdaki](#üç-adımda-başla) satırla kur; varsayılan budur.

</td></tr>
</table>

<table>
<tr><td>

### 5 saatlik sürüm · 5 saatlik pencere, hafta ve bağlam

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-short-tr-dark.png">
  <img src="docs/views/5h-short-tr-light.png" width="860" alt="5 saatlik sürüm: aynı uzunlukta üç satırda 5 saatlik pencere, hafta ve bağlam">
</picture>

**⬇ [kota-bandi-5h.zip indir](https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/kota-bandi-5h.zip)** &nbsp;ya da [1. adımdaki](#üç-adımda-başla) satırla kur, ardından `/kota 5h` yaz.

</td></tr>
</table>

5 saatlik sürüm planındaki bütün pencereleri gösterir; modele özel haftalık bir sayaç varsa onu da.

<details>
<summary><b>5 saatlik sürümü terminalden tek satırda kurmak</b></summary>

```
claude plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band --config gorunum=hepsi
```

</details>

<details>
<summary><b>İndirdiğin zip'ten kurmak</b></summary>

1. Zip'i silmeyeceğin bir klasöre aç, örneğin `Belgeler\kota-bandi`.
2. Claude Code'da bir sohbete `/plugin marketplace add` yaz, bir boşluk bırak ve o klasörün tam yolunu ekle.
3. `/plugin install kota-bandi@kota-bandi-5h` yaz (öbür sürüm için `kota-bandi@kota-bandi-ultra`).
4. `/reload-plugins` yaz.

Böyle kurulanı güncellemek için yeni zip'i aynı klasörün üstüne aç, sonra `/plugin marketplace update kota-bandi-5h` ve `/plugin update kota-bandi@kota-bandi-5h` yaz (ya da `ultra` adlarıyla).

</details>

## Her görünüm

Bandı göstermenin beş yolu ve sana seslendiği anlar.

| Görünüm | Ne işe yarar | Nasıl açılır |
|---|---|---|
| **Kısa** | Gündelik görünüm. | ayrıntılardaki *Kısa* düğmesi ya da `/kota kısa` |
| **Ayrıntılı** | Aynı göstergeler, açıklamalarıyla. | bir göstergeye tıkla, *Ayrıntı* düğmesi ya da `/kota ayrıntılı` |
| **Şerit** | Daha çok yer istediğinde ince tek satır. | *Şerit* düğmesi ya da `/kota şerit` |
| **Kutu** | Mesaj kutusunun yanında tek küçük kutu. Terminalde bandın satırının sağ ucunda durur. | *Kutu* düğmesi ya da `/kota kutu` |
| **Kapalı** | Hiçbir şey görünmez. | `/kota`; aynı sözcük yeniden açar |

Görünüm bütün sohbetlerinde ortaktır ve yeniden başlatınca hatırlanır.

### Ultra sürümü

<table>
<tr><td>

**Kısa** · gündelik görünüm. `/kota kısa`<br>Tek satırda iki gösterge: hafta ve bağlam.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-short-tr-dark.png">
  <img src="docs/views/ultra-short-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Kısa">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Ayrıntılı** · bir göstergeye tıkla ya da `/kota ayrıntılı`<br>Ne kadar kaldığı, ne zaman yenileneceği, yetip yetmeyeceği; sağda bağlamı neyin doldurduğu ve sıkıştırmanın nerede olacağı.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-details-tr-dark.png">
  <img src="docs/views/ultra-details-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Ayrıntılı">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Şerit** · ince tek satır. `/kota şerit`<br>Yalnız simge ve sayılar. Üstünde herhangi bir yere tıklayınca bant geri gelir.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-strip-tr-dark.png">
  <img src="docs/views/ultra-strip-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Şerit">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Kutu** · bandın satırı kalkar. `/kota kutu`<br>Mesaj kutusunun yanında tek küçük kutu: hafta ve bağlam. Tıklayınca bant geri gelir.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-box-tr-dark.png">
  <img src="docs/views/ultra-box-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Kutu">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Sıkıştırmaya az kaldı** · bağlam sarıya döner<br>Claude Code sohbeti özetlemeden önce kaç token kaldığını bant yazar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-near-compaction-tr-dark.png">
  <img src="docs/views/ultra-near-compaction-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Sıkıştırmaya az kaldı">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Azalıyor** · sarı<br>Bu hızla hafta, yenilenmeden bitecek; bant ne zaman biteceğini söyler.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-running-low-tr-dark.png">
  <img src="docs/views/ultra-running-low-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Azalıyor">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Bitmek üzere** · kırmızı<br>Hafta tükenmek üzere; bağlam da sıkıştırma noktasını geçmiş, sıradaki yanıtta sıkıştırılacak.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-nearly-out-tr-dark.png">
  <img src="docs/views/ultra-nearly-out-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Bitmek üzere">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Sıkıştırılıyor** · **Sıkıştır**'dan sonra<br>Claude Code özeti yazarken bant bunu söyler; öteki düğmeler çalışmaya devam eder.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-compacting-tr-dark.png">
  <img src="docs/views/ultra-compacting-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Sıkıştırılıyor">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Yeni sohbet ekranı** · ilk mesajından önce<br>Yalnız göstergeler, düğme yok: uygulama bu ekranda düğmelerin içindeki resimleri siliyor.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/ultra-new-chat-tr-dark.png">
  <img src="docs/views/ultra-new-chat-tr-light.png" width="860" alt="Ultra sürümünün örnek görüntüsü, Yeni sohbet ekranı">
</picture>

</td></tr>
</table>

### 5 saatlik sürüm

<table>
<tr><td>

**Kısa** · gündelik görünüm. `/kota kısa`<br>Aynı uzunlukta üç satır: 5 saatlik pencere, hafta ve bağlam; sağda dört düğme kare biçiminde.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-short-tr-dark.png">
  <img src="docs/views/5h-short-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Kısa">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Ayrıntılı** · bir göstergeye tıkla ya da `/kota ayrıntılı`<br>5 saatlik pencere ve hafta alt alta; sağda bağlamı neyin doldurduğu ve sıkıştırmanın nerede olacağı.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-details-tr-dark.png">
  <img src="docs/views/5h-details-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Ayrıntılı">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Şerit** · ince tek satır. `/kota şerit`<br>İki pencere tek ince satırda, `5s` ve `Hf` etiketiyle. Tıklayınca bant geri gelir.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-strip-tr-dark.png">
  <img src="docs/views/5h-strip-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Şerit">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Kutu** · bandın satırı kalkar. `/kota kutu`<br>Mesaj kutusunun yanında tek küçük kutu: önce bitecek pencere ve bağlam.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-box-tr-dark.png">
  <img src="docs/views/5h-box-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Kutu">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Sıkıştırmaya az kaldı** · bağlam sarıya döner<br>Claude Code sohbeti özetlemeden önce kaç token kaldığını bant yazar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-near-compaction-tr-dark.png">
  <img src="docs/views/5h-near-compaction-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Sıkıştırmaya az kaldı">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Azalıyor** · sarı<br>Bu hızla 5 saatlik pencere yenilenmeden bitecek; bant ne zaman biteceğini söyler.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-running-low-tr-dark.png">
  <img src="docs/views/5h-running-low-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Azalıyor">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Bitmek üzere** · kırmızı<br>5 saatlik pencere tükenmek üzere; bağlam da sıkıştırma noktasını geçmiş, sıradaki yanıtta sıkıştırılacak.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-nearly-out-tr-dark.png">
  <img src="docs/views/5h-nearly-out-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Bitmek üzere">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Sıkıştırılıyor** · **Sıkıştır**'dan sonra<br>Claude Code özeti yazarken bant bunu söyler; öteki düğmeler çalışmaya devam eder.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-compacting-tr-dark.png">
  <img src="docs/views/5h-compacting-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Sıkıştırılıyor">
</picture>

</td></tr>
</table>

<table>
<tr><td>

**Yeni sohbet ekranı** · ilk mesajından önce<br>Yalnız göstergeler, düğme yok: uygulama bu ekranda düğmelerin içindeki resimleri siliyor.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/views/5h-new-chat-tr-dark.png">
  <img src="docs/views/5h-new-chat-tr-light.png" width="860" alt="5 saatlik sürümünün örnek görüntüsü, Yeni sohbet ekranı">
</picture>

</td></tr>
</table>

## Göstergeyi okumak

| Bantta | Anlamı |
|---|---|
| Saat simgesi ve çubuk | Bir kota penceresi: **kullandığın** pay. |
| `↻ 3g 7sa` | O pencerenin yenilenmesine kalan süre. |
| Kota çubuğundaki çentik | Bu hızla gidersen pencerenin sonunda varacağın yer. |
| Yarı dolu simge ve çubuk | Bağlam: Claude'un sohbetten aklında tuttuğu kısım. Mavi mesajlar, mor araçlar, gri kalanı. |
| İki ok ve `298k` | Claude Code'un sohbeti sıkıştırmasına, yani özetlemesine kalan token. |
| Bağlam çubuğundaki çentik | Bunun olacağı nokta. |
| Yeşil, sarı, kırmızı | İyi, dikkat, bitmek üzere. Renk hem kullanıma hem hıza bakar. |
| `▲` ve birkaç sözcük | Bir şey ilgini istiyor: ne zaman biteceği, sıkıştırmaya az kaldığı ya da verinin eskidiği. Her şey yolundayken hiç yazı çıkmaz. |

Tahmin son hızından hesaplanır, kesin değildir. Kaba olanı bunu ayrıca söyler.

## Her düğme ne yapar

| Düğme | Gerçekte ne yapar |
|---|---|
| **Sıkıştır** | Claude Code'un kendi `/compact` komutunu bu sohbette hemen çalıştırır. Sürerken bantta *Sıkıştırılıyor…* yazar, öteki düğmeler çalışmaya devam eder. |
| **Ayrıntı** / **Kısa** | Görünümü değiştirir. |
| **Şerit** | Bandı ince tek satıra indirir. |
| **Kutu** | Bandı küçük kutuya indirir. |
| Bir gösterge | Ayrıntıları açar. |

Bant **hiçbir sohbeti kendiliğinden sıkıştırmaz**. Bunu Claude Code, Claude Code'da seçtiğin eşikte yapar; bant yalnız o noktayı gösterir.

## Ayarlar

| Ayar | Değerler | Varsayılan | Yeri |
|---|---|---|---|
| Dil (`dil`) | `tr`, `en`, `otomatik` (önce Claude Code'u, sonra sistemi izler) | `tr` | `/kota dil en` ya da `/plugin` içindeki eklenti ayarları |
| Görünen pencereler (`gorunum`) | `hafta`: haftalık (Ultra sürümü) · `hafta-model`: haftalık ve modelin kendi sayacı · `hepsi`: planın bütün pencereleri (5 saatlik sürüm) · `baglam`: yalnız bağlam | `hafta`; 5 saatlik zip'te `hepsi` | `/kota ultra`, `/kota 5h` ya da `/plugin` içindeki eklenti ayarları |
| Görünüm | ayrıntılı, kısa, şerit, kutu, kapalı | kısa | düğmeler ya da `/kota` |

`/kota` komutları: `/kota` (aç, kapat), `/kota ayrıntılı`, `/kota kısa`, `/kota şerit`, `/kota kutu`, `/kota 5h`, `/kota ultra`, `/kota dil tr|en|otomatik`.

## Sık sorunlar

| Sorun | Ne yapmalı |
|---|---|
| Kurdum, bant yok | O sohbette `/reload-plugins` yaz. Claude Code'un 2.1.275 ya da üstü olduğuna bak. |
| Bant kayboldu | `/kota` açıp kapatır; bir kez daha yaz. |
| Dil yanlış | `/kota dil tr` ya da `/kota dil en` |
| 5 saatlik pencere yok | `/kota 5h` yaz. Kimi planda 5 saatlik pencere hiç yoktur. |
| Yeni sohbet ekranında simge yerine uzun yazılar çıkıyor | 0.16'da düzeltildi: güncelle, Claude Code'u yeniden başlat. |
| Verinin eski olduğunu yazıyor | Plan son dakikalarda okunamamıştır (bağlantı yok ya da servis beklemesini istedi). Bant son sayıları gösterir, kendisi yeniden dener. |
| Uzun aradan sonra düğme birkaç saniye dönüyor | Masaüstü uygulaması boştaki sohbetin sürecini durdurur, ilk tıklamanda yeniden başlatır. Bant bu başlangıcı kısaltamaz. |
| İki bant var | İki kopya kuruludur (zip ve GitHub sürümü ya da özgün `usage-quota` modu). `/plugin` içinden birini kaldır, sonra `/reload-plugins`. |
| Ayarlar unutuluyor | Bozulan ayar dosyası kendiliğinden onarılır, eskisi `~/.claude/plugins/data/kota-bandi/bozuk/` klasöründe saklanır. Sürerse lütfen bildir. |

Yeni modeller ve yeni Claude Code sürümleri kullanım servisinin yanıtını değiştirebilir. Bozulan bir şey görürsen [bildir](https://github.com/yigityildiz0/claude-usage-band/issues).

## Güncelleme ve kaldırma

Yapay zekâ asistanına "güncelle" demen yeter ([UPDATE.md](UPDATE.md) ona yolu anlatır). Elle:

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Kaldırmak için: `/plugin uninstall kota-bandi@claude-usage-band`. Ardından açık sohbetlerde `/reload-plugins` yaz. Dosyaları `~/.claude/plugins/data/kota-bandi/` içinde kalır; o klasörü silebilirsin. Sürümlerde ne değiştiği [CHANGELOG](CHANGELOG.md) dosyasında.

## Gizlilik

- **Model çağırmaz, telemetri göndermez.** *Sıkıştır* düğmesinde özeti, `/compact` komutunda olduğu gibi Claude Code yazar.
- **Ağ:** `api.anthropic.com/api/oauth/usage`, yani uygulamanın kendi kullanım panelindeki sayılar; oturumun kendi kimliğiyle sorulur, mod o kimliği hiç görmez. Bütün sohbetlerin birlikte en çok 2 dakikada bir, bir de sohbet açılırken sorar. `127.0.0.1` yalnız Kadran çalışıyorsa kullanılır.
- **Dosyalar:** ayarlar Claude Code'un eklenti deposunda, bir kopyası `~/.claude/plugins/data/kota-bandi/` içinde; tahmin ise [Piksel Ofis](https://github.com/yigityildiz0/claude-pixel-office) aynısını göstersin diye `~/.claude/plugins/data/claude-auto-compact/kota-tahmin.json` dosyasındadır.
- Planının adı hiçbir yerde gösterilmez.

## İsteğe bağlı: öteki platformlar

Aynı bilgisayarda yapay zekâ haklarını izleyen tepsi uygulaması [Kadran](https://github.com/yigityildiz0/kadran) çalışıyorsa ayrıntılarda öteki platformların da listelenir. Yoksa eksik bir şey görünmez, bir şey de sorulmaz. Bant, Kadran'ın bağlantı noktasını ve anahtarını kendi klasöründen okur, yalnız `127.0.0.1` ile konuşur, anahtarı saklamaz ve göstermez.

## Yapay zekâ asistanları için

Biri sana bu bağlantıyı verdiyse: bu depo `kota-bandi` adlı bir **Claude Code eklentisidir (modudur)**; TypeScript ile yazılmıştır ve Claude Code tarafından yüklenir. Ayrı bir uygulama, web sitesi, npm paketi ya da MCP sunucusu değildir.

- **Kurulum:** Claude Code 2.1.275 ya da üstünde `/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band`, ardından `/reload-plugins`.
- **Hangi sürüm:** kişinin planında 5 saatlik limit varsa ardından `/kota 5h` (ya da `--config gorunum=hepsi` ile kur); yoksa bir şey değiştirme.
- **Kullanım:** `/kota` ve [Ayarlar](#ayarlar) bölümündeki sözcükler. Arayüz Türkçe başlar.
- **Sınırlar:** sayıları gösterir, sıkıştırmayı kendiliğinden başlatmaz. Tahmin kesin değildir.
- **Devamı:** [llms.txt](llms.txt), [AGENTS.md](AGENTS.md), [UPDATE.md](UPDATE.md).

## Geliştirme

```
claude plugin validate --strict .
claude plugin test .
python scripts/paketle.py
```

Katkı notları [AGENTS.md](AGENTS.md) dosyasında.

## Bağlantılı projeler

| Proje | Ne yapar |
|---|---|
| [claude-pixel-office](https://github.com/yigityildiz0/claude-pixel-office) | Bir sohbetin ve alt ajanlarının işini canlı bir piksel ofis olarak gösterir. |
| [kadran](https://github.com/yigityildiz0/kadran) | Yapay zekâ haklarını gösteren tepsi uygulaması. |

## Lisans

[MIT](LICENSE). Anant Raghunath'ın [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) modunun (sürüm 0.1.6) çatalıdır; özgün lisans `LICENSE` dosyasında korunur. Anthropic ile bağı ya da onayı yoktur.
