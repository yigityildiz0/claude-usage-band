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

![The band changes from the short view to the details, the strip and the small box, one click each](docs/band-en.gif)

<sub>Sample picture. Every picture on this page is drawn by the band's own code with made-up figures; none is a screenshot of a real account.</sub>

## Start in three steps

1. **Install.** Open a chat in Claude Code, paste this line where you normally type your message, and press Enter. (It is not a PowerShell or Terminal command.)

   ```
   /plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
   ```

2. **Load it.** In a chat that was already open, type `/reload-plugins` and press Enter. The band appears above the message box; its figures fill in within a few seconds, or after the first reply.
3. **Choose English.** The band starts in Turkish. Type `/kota lang en` once; the choice is kept.

Needs Claude Code 2.1.275 or newer. If your version does not know that line, use these two instead:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

## The four views

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/band-en-dark.png">
  <img src="docs/band-en-light.png" width="880" alt="The band's four views. Short: two gauges of equal length on one row, the weekly quota at 22% that resets in 3d 7h and the context at 45% with 298k left until compaction, and four icon buttons. Details: the same gauges as two columns with rows of words. Strip: one thin line of icons and numbers. Box: a small box beside the message box.">
</picture>

| View | What it is for | How to get there |
|---|---|---|
| **Short** | The everyday view: two gauges on one row. | the *Short* button in the details, or `/kota short` |
| **Details** | The same gauges with their explanations. | click a gauge, the *Details* button, or `/kota detailed` |
| **Strip** | One thin line, when you want more room. A click anywhere on it brings the band back. | the *Strip* button, or `/kota strip` |
| **Box** | The band's row goes away and one small box stands beside the message box. A click brings the band back. In a terminal it stands at the right end of the band's row. | the *Box* button, or `/kota box` |
| **Off** | Nothing is shown. | `/kota`; the same word turns it on again |

The view is shared by all your chats and remembered after a restart.

## Reading a gauge

| On the band | Meaning |
|---|---|
| Clock sign and a bar | A quota window (weekly by default): the share you have **used**. |
| `↻ 3d 7h` | Time until that window resets. |
| Notch on the quota bar | Where the window is on course to end at your present pace. |
| Half-filled sign and a bar | The context: how much of the chat Claude is holding in memory. Blue is messages, purple tools, grey the rest. |
| Two arrows and `298k` | Tokens left until Claude Code compacts the chat, that is, condenses it into a summary. |
| Notch on the context bar | The point where that happens. |
| Green, amber, red | Fine, take care, nearly out. The colour looks at both use and pace. |
| `▲` and a few words | Something needs you: `▲ Runs out Thu 10:15`, `▲ 37k until compaction`, `▲ data from 9m ago`. While all is well there are no words at all. |

The forecast is an estimate from your recent pace. A rough one says *around*.

### When it needs your attention

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/states-en-dark.png">
  <img src="docs/states-en-light.png" width="880" alt="Four cases of the short view. Close to compaction: the context gauge is amber with 37k left. Running low: the weekly gauge is amber at 78%. Nearly out: the weekly gauge is red at 93%, and the context is past the compaction point, so the next reply compacts. Compacting: the band says so while Claude Code writes the summary.">
</picture>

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
| Shown windows (`gorunum`) | `hafta`: weekly · `hafta-model`: weekly and a model's own counter · `hepsi`: every window of the plan, the 5-hour one too · `baglam`: the context only | `hafta` | the plugin's options in `/plugin` |
| View | detailed, short, strip, box, off | short | the buttons or `/kota` |

`/kota` commands: `/kota` (on or off), `/kota detailed`, `/kota short`, `/kota strip`, `/kota box`, `/kota lang tr|en|auto`.

## Common problems

| Problem | What to do |
|---|---|
| No band after installing | Type `/reload-plugins` in that chat. Check that Claude Code is 2.1.275 or newer. |
| The band is gone | `/kota` turns it on and off; type it once more. |
| It speaks Turkish | `/kota lang en` |
| The 5-hour window is missing | The default shows the weekly window only. Set `gorunum` to `hepsi`. Some plans have no 5-hour window. |
| `▲ data from 9m ago` | The plan could not be read lately (offline, or the service asked to wait). The band shows the last figures and tries again by itself. |
| A button spins for a few seconds after a long break | The desktop app stops the process of an idle chat and starts it again on your first click. The band cannot shorten that start. |
| Two bands | The original `usage-quota` mod is on as well: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, then `/reload-plugins`. |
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
- **Use:** `/kota` and the words listed under [Settings](#settings). The interface starts in Turkish: `/kota lang en`.
- **Limits:** it shows figures and never starts a compaction by itself. The forecast is an estimate.
- **More:** [llms.txt](llms.txt) (purpose, files, settings and defaults, limits), [AGENTS.md](AGENTS.md) (working on the code), [UPDATE.md](UPDATE.md) (updating an installed copy).

## Development

```
claude plugin validate --strict .
claude plugin test .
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

![Bant kısa görünümden ayrıntılara, şeride ve küçük kutuya birer tıkla geçiyor](docs/band-tr.gif)

<sub>Örnek görüntü. Bu sayfadaki bütün görselleri bandın kendi çizim kodu, uydurma sayılarla çizdi; hiçbiri gerçek bir hesabın ekran görüntüsü değildir.</sub>

## Üç adımda başla

1. **Kur.** Claude Code'da bir sohbet aç, bu satırı mesaj yazdığın yere yapıştır ve Enter'a bas. (PowerShell ya da Terminal komutu değildir.)

   ```
   /plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
   ```

2. **Yükle.** Zaten açık olan sohbette `/reload-plugins` yazıp Enter'a bas. Bant mesaj kutusunun üstünde belirir; sayılar birkaç saniyede ya da ilk yanıttan sonra gelir.
3. **Dili seç.** Bant Türkçe başlar. İngilizce istersen `/kota dil en` yaz; seçimin hatırlanır.

Claude Code 2.1.275 ya da üstü gerekir. Sürümün o satırı tanımazsa bu ikisini kullan:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

## Dört görünüm

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/band-tr-dark.png">
  <img src="docs/band-tr-light.png" width="880" alt="Bandın dört görünümü. Kısa: tek satırda eşit uzunlukta iki gösterge, haftalık kota %22 ve 3g 7sa sonra yenileniyor, bağlam %45 ve sıkıştırmaya 298k var; sağda dört simge düğmesi. Ayrıntılı: aynı göstergeler iki sütunda, altlarında sözcüklü satırlar. Şerit: simge ve sayılardan ince bir satır. Kutu: mesaj kutusunun yanında küçük bir kutu.">
</picture>

| Görünüm | Ne işe yarar | Nasıl açılır |
|---|---|---|
| **Kısa** | Gündelik görünüm: tek satırda iki gösterge. | ayrıntılardaki *Kısa* düğmesi ya da `/kota kısa` |
| **Ayrıntılı** | Aynı göstergeler, açıklamalarıyla. | bir göstergeye tıkla, *Ayrıntı* düğmesi ya da `/kota ayrıntılı` |
| **Şerit** | Daha çok yer istediğinde ince tek satır. Üstüne tıklayınca bant geri gelir. | *Şerit* düğmesi ya da `/kota şerit` |
| **Kutu** | Bandın satırı kalkar, mesaj kutusunun yanında tek küçük kutu kalır. Tıklayınca bant geri gelir. Terminalde bandın satırının sağ ucunda durur. | *Kutu* düğmesi ya da `/kota kutu` |
| **Kapalı** | Hiçbir şey görünmez. | `/kota`; aynı sözcük yeniden açar |

Görünüm bütün sohbetlerinde ortaktır ve yeniden başlatınca hatırlanır.

## Göstergeyi okumak

| Bantta | Anlamı |
|---|---|
| Saat simgesi ve çubuk | Bir kota penceresi (varsayılan: haftalık): **kullandığın** pay. |
| `↻ 3g 7sa` | O pencerenin yenilenmesine kalan süre. |
| Kota çubuğundaki çentik | Bu hızla gidersen pencerenin sonunda varacağın yer. |
| Yarı dolu simge ve çubuk | Bağlam: Claude'un sohbetten aklında tuttuğu kısım. Mavi mesajlar, mor araçlar, gri kalanı. |
| İki ok ve `298k` | Claude Code'un sohbeti sıkıştırmasına, yani özetlemesine kalan token. |
| Bağlam çubuğundaki çentik | Bunun olacağı nokta. |
| Yeşil, sarı, kırmızı | İyi, dikkat, bitmek üzere. Renk hem kullanıma hem hıza bakar. |
| `▲` ve birkaç sözcük | Bir şey ilgini istiyor: ne zaman biteceği, sıkıştırmaya az kaldığı ya da verinin eskidiği. Her şey yolundayken hiç yazı çıkmaz. |

Tahmin son hızından hesaplanır, kesin değildir. Kaba olanı bunu ayrıca söyler.

### İlgini istediğinde

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/states-tr-dark.png">
  <img src="docs/states-tr-light.png" width="880" alt="Kısa görünümün dört hâli. Sıkıştırmaya az kaldı: bağlam göstergesi sarı, 37k kalmış. Azalıyor: haftalık gösterge %78 ile sarı. Bitmek üzere: haftalık gösterge %93 ile kırmızı, bağlam sıkıştırma noktasını geçmiş. Sıkıştırılıyor: Claude Code özeti yazarken bant bunu söylüyor.">
</picture>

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
| Görünen pencereler (`gorunum`) | `hafta`: haftalık · `hafta-model`: haftalık ve modelin kendi sayacı · `hepsi`: 5 saatlik dahil planın bütün pencereleri · `baglam`: yalnız bağlam | `hafta` | `/plugin` içindeki eklenti ayarları |
| Görünüm | ayrıntılı, kısa, şerit, kutu, kapalı | kısa | düğmeler ya da `/kota` |

`/kota` komutları: `/kota` (aç, kapat), `/kota ayrıntılı`, `/kota kısa`, `/kota şerit`, `/kota kutu`, `/kota dil tr|en|otomatik`.

## Sık sorunlar

| Sorun | Ne yapmalı |
|---|---|
| Kurdum, bant yok | O sohbette `/reload-plugins` yaz. Claude Code'un 2.1.275 ya da üstü olduğuna bak. |
| Bant kayboldu | `/kota` açıp kapatır; bir kez daha yaz. |
| Dil yanlış | `/kota dil tr` ya da `/kota dil en` |
| 5 saatlik pencere yok | Varsayılan yalnız haftalığı gösterir; `gorunum` ayarını `hepsi` yap. Kimi planda 5 saatlik pencere hiç yoktur. |
| Verinin eski olduğunu yazıyor | Plan son dakikalarda okunamamıştır (bağlantı yok ya da servis beklemesini istedi). Bant son sayıları gösterir, kendisi yeniden dener. |
| Uzun aradan sonra düğme birkaç saniye dönüyor | Masaüstü uygulaması boştaki sohbetin sürecini durdurur, ilk tıklamanda yeniden başlatır. Bant bu başlangıcı kısaltamaz. |
| İki bant var | Özgün `usage-quota` modu da açıktır: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, sonra `/reload-plugins`. |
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
- **Kullanım:** `/kota` ve [Ayarlar](#ayarlar) bölümündeki sözcükler. Arayüz Türkçe başlar.
- **Sınırlar:** sayıları gösterir, sıkıştırmayı kendiliğinden başlatmaz. Tahmin kesin değildir.
- **Devamı:** [llms.txt](llms.txt), [AGENTS.md](AGENTS.md), [UPDATE.md](UPDATE.md).

## Geliştirme

```
claude plugin validate --strict .
claude plugin test .
```

Katkı notları [AGENTS.md](AGENTS.md) dosyasında.

## Bağlantılı projeler

| Proje | Ne yapar |
|---|---|
| [claude-pixel-office](https://github.com/yigityildiz0/claude-pixel-office) | Bir sohbetin ve alt ajanlarının işini canlı bir piksel ofis olarak gösterir. |
| [kadran](https://github.com/yigityildiz0/kadran) | Yapay zekâ haklarını gösteren tepsi uygulaması. |

## Lisans

[MIT](LICENSE). Anant Raghunath'ın [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod) modunun (sürüm 0.1.6) çatalıdır; özgün lisans `LICENSE` dosyasında korunur. Anthropic ile bağı ya da onayı yoktur.
