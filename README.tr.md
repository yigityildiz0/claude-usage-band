# Kota Bandı (claude-usage-band)

[English](README.md) | Türkçe

Claude Code'da istem kutusunun hemen üstünde duran bir kota bandı. Planınızın pencerelerinden
ne kadarının **dolduğunu** (haftalık, planında varsa 5 saatlik pencere ve model başına haftalık
sayaçlar), bu hızla bir pencerenin ne zaman dolacağını, bağlam penceresinin ne kadar dolu
olduğunu (boyutuyla: 200k ya da 1M) gösterir ve sohbet taşmadan önce sıkıştırır.

İş ortasında Claude Code limitine ya da dolu bağlama takılan ve bunu önceden görmek isteyenler
için. Arayüz aynı koddan **Türkçe veya İngilizce** çalışır.

Anant Raghunath'ın [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod)
modunun (MIT, sürüm 0.1.6) çatalıdır. Özgün lisans `LICENSE` dosyasında korunur.

> **Uyumluluk:** yeni modeller ya da Claude Code güncellemeleri kullanım servisinin döndürdüğünü
> veya istem alanının düzenini değiştirebilir. Bir şey bozulursa lütfen issue açın.

## Bir bakışta nasıl çalışır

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
pencerenin hızını olağan hızınızla harmanlar. Bağlam doluluğu bandın bağlam satırını ve
otomatik sıkıştırmayı besler. Kadran isteğe bağlıdır ve yalnızca hızı inceltir (kesikli çizgi).

## Özellikler

- **Her pencerenin dolan payı:** her limit dolanı gösterir (`%91 doldu` / `91% used`); çubuk
  ona kadar dolar, bir çentik bu hızla sıfırlanmada nereye varılacağını işaretler. %99,6
  `%99` okunur; %100 olmadan asla dolu yazmaz.
- **Plana göre pencereler:** planın biçimi kullanım yanıtından okunur. 5 saatlik penceresi
  olmayan planlarda (Ultra) o pencere hiç çizilmez; bir modelin kendi haftalık sayacı ayrı
  satırdadır (`Haftalık · <model>`) ve genel uyarıyı tetiklemez.
- **Bitiş tahmini:** bir pencere sıfırlanmadan dolacaksa bant saatini söyler (`~23:12`);
  pencerenin henüz azı görüldüyse `(tahmini)` diye işaretler.
- **Bağlayan pencere:** sizi önce durduracak pencere başlıkta adıyla yazar.
- **Erken bitiş uyarısı:** pencere dönemi başına bir bildirim, tüm sohbetler ortak.
- **Bağlam penceresi:** boyut (`200k`, `1M`), doluluk yüzdesi, boş token ve Mesajlar,
  Araçlar, Diğer dökümü.
- **Sıkıştır düğmesi ve otomatik sıkıştırma:** **Sıkıştır** düğmesi (çalışırken
  `Sıkıştırılıyor…`) ve sohbet başına otomatik sıkıştırma; varsayılan açık, %75, `−` / `+`
  ile ayarlanır.
- **Görünümler:** Ayrıntılı, Kısa, tek satırlık Şerit ya da Kapalı; tüm sohbetlerde ortak.
- **Hangi pencereler (`gorunum`):** yalnız haftalık (varsayılan), haftalık + model sayacı,
  tüm pencereler ya da yalnız bağlam.
- **Çevrimdışı ve hız sınırı durumları** bayat sayı yerine her görünümde açıkça gösterilir.
- **Tek bant:** aynı mod iki pazardan kuruluysa bir kopya çizer, öteki sessiz kalır
  (`hooks/sahip.ts`).
- **Kaynak koruması:** ortak dosyalar günde bir döndürülür, sohbet boşta kaldıkça arka plan
  işleri seyrekleşir, bellekteki kümeler sınırlıdır (`hooks/kaynak.ts`, `tests/kaynak.test.tsx`).

## Kurulum

```
/plugin install kota-bandi --marketplace yigityildiz0/claude-usage-band
```

Bu tek satır Claude Code 2.1.275 ve sonrasında çalışır. Sürümünüz tanımazsa önce pazarı
ekleyip oradan kurun:

```
/plugin marketplace add yigityildiz0/claude-usage-band
/plugin install kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın.

## Kullanım

### Eklenti seçenekleri

| Seçenek | Değerler | Varsayılan |
|---|---|---|
| `dil` | `tr`, `en`, `otomatik` (Claude Code'un `language` ayarı, sonra `LC_ALL` / `LC_MESSAGES` / `LANG`, sonra sistem yerel ayarı) | `tr` |
| `gorunum` (bant görünümü) | `hafta` haftalık pencere · `hafta-model` haftalık + bir modelin haftalık sayacı · `hepsi` planın tüm pencereleri · `baglam` yalnız bağlam | `hafta` |

Bağlam doluluğu her zaman görünür. Tahminler ve uyarılar gösterilen pencereleri izler.
`python scripts/paketle.py` her `gorunum` değeri için o değeri varsayılan yapan ayrı bir zip
üretir (`dist/` içine; depoya girmez).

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

Her görünüm 20 sütundan başlayarak sayılar binmeden ve kırpılmadan yerleşir. Yükseklik
(`maxRows`) darsa Ayrıntılı görünüm Kısa'ya düşmeden önce diğer platformlar tablosu tek
satırlık özete katlanır. Kırılımlar: [docs/tasarim.md](docs/tasarim.md).

## Tahmin nasıl hesaplanır

Tamamı `hooks/tahmin.ts` içinde; bir okumanın, zamanın ve hızın saf işlevleri.

1. **Olağan hızınız.** Her pencere değişiminde önceki pencerenin tepe değeri saklanır; son 8
   tepenin ortancası pencere başına olağan kullanımınızdır (bir şey öğrenilene dek %50).
2. **Bu pencerenin hızı.** `kendi = (dolan − atla) / geçen`. `atla`, yeniden açılan bir
   sohbetin ilk yanıtının eski bağlamı yeniden okurken yaptığı tek seferlik sıçramadır; dolan
   payda kalır ama hıza katılmaz.
3. **Harman.** `ağırlık = geçen / (geçen + 0,25 × pencere)`; yani pencerenin dörtte biri
   geçince kendi hızı yarı yarıya sayılır:
   `hız = ağırlık × kendi + (1 − ağırlık) × olağan / pencere`.
4. **Kadran'ın hızı (isteğe bağlı).** Kadran aynı pencere için tahmin tutuyorsa (sıfırlaması
   10 dakika içinde), pencerenin izin verdiğinden hızlı değilse (5 saatlikte saatte %100,
   haftalıkta saatte %20) onun EWMA hızı kullanılır. Bir gün ve üstü pencerelerde yalnız
   doğrulanmış (`hazir`) tahmin sayılır ve 4 × (dolan + 1) / geçen ile sınırlanır; kısa bir
   yoğunluk tüm haftanın hızı diye okunmaz.
5. **Bitiş saati.** `öngörülen = dolan + hız × kalan` ve `bitiş = şimdi + (100 − dolan) / hız`.
   Pencere ancak `öngörülen` sıfırlamadan en az bir dakika önce %100'e varıyorsa "dolar".
6. **Kaba ya da sağlam.** Pencere açıldığından beri 3 tam yüzdeden az dolduysa, pencerenin
   dörtte biri geçmeden ya da hiç geçmiş pencere öğrenilmemişken yarısı geçmeden tahmin
   `(tahmini)` diye işaretlenir.
7. **Renk.** Dolan %75 ve üstü kehribar, %90 ve üstü kırmızı. Sağlam bir bitiş tahmini %30'dan
   kehribara, %85'ten kırmızıya çeker; kaba bir tahmin %60'tan kehribara. Pencere hız ne olursa
   olsun yeşil açılır.
8. **Bağlayan pencere.** Önce dolu pencere (en geç açılan), yoksa önce dolacak olan, yoksa en
   çok dolan (eşitlikte haftalık). Model sayaçları hiçbir zaman bağlamaz.
9. **Erken uyarı.** Sağlam bir tahmin sıfırlamadan en az 15 dakika önce bitiyor, en az %30
   dolmuş, bu 90 saniye sürmüş ve (Kadran aralık veriyorsa) alt ucu da bitiyorsa bildirim
   çıkar. Pencere başına bir kez, tüm sohbetler için.

## Otomatik sıkıştırma

Her sohbetin kendi ayarı vardır: varsayılan açık, %75; %15 ile %95 arası, 5 puanlık adımlarla.

```mermaid
flowchart TD
    A["Bağlam % okundu<br/>(her yanıtta ve yoklamada)"] --> B{"Otomatik sıkıştırma<br/>açık ve eşik var mı?"}
    B -- "hayır" --> Z["Bir şey yapılmaz"]
    B -- "evet" --> C{"Bağlam % eşiğin<br/>altında mı?"}
    C -- "evet" --> D["Varsa takılı bekletmeyi kaldır"]
    C -- "hayır" --> W{"Motorun eşiği bandın %'sine<br/>eşit ya da altında mı?"}
    W -- "evet" --> X["Bant geri durur: sormaz, sıkıştırmaz;<br/>'motor %N' gösterir"]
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
sıkıştırmaz: bant kendi düğmeleriyle sorar (şimdi sıkıştır ya da bir sonraki sıkıştırmayı
bekle). Masaüstü uygulamasında doğrudan sıkıştırma yoktur, orada bant `/compact` yazar; hangi
yolun çalıştığı tek bir retten değil, başlamış bir sıkıştırmadan öğrenilir (`hooks/register.tsx`).

Claude Code'un kendi sıkıştırması modlardan bağımsızdır ve tur ortasında da çalışır (bant turun
bitmesini bekler). Önerilen: `settings.json` içinde `autoCompactWindow` ayarlayın (ör. `400000`:
1M pencere yaklaşık %37'de sıkışır) ve `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` değişkenini tanımsız
bırakın. Motor önce gelir: motorun eşiği bandın %'sine eşit ya da altındaysa bant geri durur
(sormaz, sıkıştırmaz) ve onun yerine motorunkini gösterir (`motor %37`). `autoCompactWindow`
yoksa bandın eşiği önce devreye girsin diye `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` değerini 95'in
üstünde (ör. `97`) tutun ya da tanımsız bırakın.

Kendini tekrarlamasın diye birkaç bekletme vardır: bir dakika yanıtsız kalan soru "şimdi"
sayılır; "takılı" bekletme (sıkıştırma reddedildi ya da bağlam hâlâ eşiğin üstünde) 5 dakika
sonra biten bir turda yeniden denenir; her sıkıştırmadan sonra bant 3 dakika ve bir sonraki
yanıtın %'sine kadar bekler, böylece eski bir % ikinci bir sıkıştırma başlatmaz.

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

| Dosya | Yazan | İçerik |
|---|---|---|
| `kota-tahmin.json` | bant | Sıfırlaması olan her pencere için `{ at, list: [{ kind, percent, resetsAt, status, projected, runOutAt }] }` (`status` `ok` ya da `out`; bitiş yoksa `runOutAt` 0). Son yazan kazanır: tek hesap. |
| `<sohbet>.json` | iki mod da | `isOn`, `at` ve `t` (bir basışın zamanı, varsayılan için 0). Birindeki değişiklik ötekine yaklaşık 3 saniyede ulaşır. |
| `kota-bandi.<sohbet>.alive` | bant | Zaman damgası; silahlıyken 5 sn'de bir yeniden yazılır (Şerit ve Kapalı görünümde de; bant soru sorarken ya da hiçbir sıkıştırma başlamadığı için takılıyken yazmaz). Sohbet başınadır; bandın olmadığı bir sohbet de sıkıştırmasını alır. |

Klasör günde bir süpürülür: bir günden eski ya da en yeni 60'ın dışındaki nabız dosyaları ve
30 günden eski ya da en yeni 100'ün dışındaki sohbet ayarları silinir (açık sohbetin kendi
dosyası asla). Bu biçimi `hooks/shared.ts` tanımlar ve iki modda aynı tutulur.

## Güncelleme

```
/plugin marketplace update claude-usage-band
/plugin update kota-bandi@claude-usage-band
```

Ardından açık sohbetlerde `/reload-plugins` çalıştırın. Ayarlar korunur: saklı `gizli` görünüm
Şerit'e taşınır, eski varsayılan eşikler (%40, %80) bir kez %75'e çekilir; elle seçilen eşikler
korunur. Bkz. [CHANGELOG.md](CHANGELOG.md).

## Sorun giderme

| Belirti | Ne bakılır |
|---|---|
| Kurulumdan sonra bant yok | Açık sohbette `/reload-plugins` çalıştırın. Tek satırlık kurulum Claude Code 2.1.275 ve sonrasını ister. |
| Bant kayboldu | `/kota` aç/kapat yapar; `/kota` ya da `/kota şerit` çalıştırın. |
| Dil yanlış | `dil` seçeneğini ayarlayın ya da `/kota dil tr` / `/kota dil en` çalıştırın. |
| 5 saat satırı yok | Varsayılan `gorunum` `hafta`dır (yalnız haftalık); `hepsi` seçin. 5 saatlik penceresi olmayan planlarda hiç görünmez. |
| İki bant ya da iki bant açık uyarısı | Özgün `usage-quota` modu da yüklü: `claude plugin uninstall usage-quota@claude-code-usage-quota-mod`, sonra `/reload-plugins`. Bant o modun ayarlarına dokunmaz; ilk kurulumda otomatik sıkıştırma ayarlarını ve öğrenilen hızı bir kez kopyalar. |
| Sayılar soluk ya da eski diye işaretli | Kullanım servisi okunamadı (çevrimdışı, zaman aşımı, 429). Bant 2, 5, sonra 15 dakika ya da servisin istediği kadar bekler. |
| Ayarlar hatırlanmıyor | Motorun deposu (`~/.claude/plugins/store/kota-bandi_*.json`) bozulmuş olabilir. Bant bunu açılışta fark eder, her anahtarı `~/.claude/plugins/data/kota-bandi/depo/` altında kendi dosyasında tutar, 5 dakikada bir yeniden dener ve depo düzelince değerleri geri taşır. Elle onarım: depo dosyasını yedekleyip silin, sonra `/reload-plugins`. |
| Otomatik sıkıştırma hiç çalışmıyor | Motor önce sıkıştırıyor olabilir (bant o zaman `motor %N` gösterir; yukarıdaki `autoCompactWindow` ve `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` notuna bakın) ya da başarısız denemelerden sonra "takılı" bekletme açıktır: bir kez **Sıkıştır**'a basın. |
| Diğer platformlar tablosu yok | Kadran isteğe bağlıdır ve çalışıyor olmalıdır. |

## Gizlilik

- **Model çağrısı yok, telemetri yok.**
- **Ağ:** `api.anthropic.com/api/oauth/usage` (uygulamanın kendi "Plan usage limits" panelinin
  verisi), tüm sohbetlerde en çok 2 dakikada bir, oturumun kendi kimlik bilgisiyle; mod bu
  bilgiyi hiç görmez. `127.0.0.1` yalnız Kadran çalışıyorsa. İki adres de `plugin.json`
  içinde bildirilir (`network.hosts`).
- **Kadran jetonu:** Kadran'ın `baglanti.json` dosyasından okunur (`KADRAN_DIZINI`,
  `CETVEL_DIZINI`, sonra `%LOCALAPPDATA%\Kadran`, sonra `%LOCALAPPDATA%\Cetvel`), yalnız
  bellekte tutulur; asla günlüğe yazılmaz, çizilmez, saklanmaz. Adres her zaman
  `http://127.0.0.1:<port>`. Bant Kadran'a sohbet kimliğini değil, karmasını gönderir.
- **Yazılan dosyalar:** `~/.claude/plugins/store/` altındaki motor deposu, yedek klasör
  `~/.claude/plugins/data/kota-bandi/` (kullanım yanıtının anahtar adları ve türleri dahil;
  değer ya da jeton asla) ve yukarıdaki ortak klasör.
- **Abonelik planı adları asla gösterilmez.**

## İsteğe bağlı: Kadran ile diğer platformlar

[Kadran](https://github.com/yigityildiz0/kadran) (eski adıyla Burette / Cetvel), başka yapay
zekâ araçlarının kotalarını izleyen yerel bir kullanım servisidir (Rust daemon, Windows).
Çalışıyorsa bant bağlı her havuzu dolan payıyla listeler, 10 saniyede bir yoklar (ETag/304),
zaten okuduğu Claude değerlerini ona gönderir ve yalnız bir sohbet sorsun diye 2 dakikalık plan
sorgusundan önce kira alır. Servis susarsa bant bekleme süresini artırır (5–60 sn), bölümü
soluklaştırır ve 10 dakika sonra kaldırır. Kadran olmadan bant tek başına çalışır.

## İlişkili projeler

- [Claude Pixel Office](https://github.com/yigityildiz0/claude-pixel-office): otomatik
  sıkıştırma ayarını ve tahmini bu bantla paylaşır.
- [Kadran](https://github.com/yigityildiz0/kadran): diğer platformlar için isteğe bağlı yerel kullanım servisi.
- [usage-quota](https://github.com/anantraghunath/claude-code-usage-quota-mod): özgün mod.

## Kaldırma

```
claude plugin uninstall kota-bandi@claude-usage-band
```

ardından açık sohbetlerde `/reload-plugins`. `~/.claude/plugins/data/kota-bandi/` elle
silinebilir; Piksel Ofis hâlâ kullanıyorsa `~/.claude/plugins/data/claude-auto-compact/`
klasörünü bırakın.

## Geliştirme

Bkz. [AGENTS.md](AGENTS.md). Depo kökünden:

```
claude plugin validate --strict .
claude plugin test .
```

## Lisans

MIT. Copyright (c) 2026 Anant Raghunath ve Yiğit Yıldız. Bkz. [LICENSE](LICENSE).
