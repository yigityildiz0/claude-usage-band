<p align="center">
  <img src=".claude-plugin/icon.png" width="96" alt="Kota Bandı simgesi: koyu yuvarlak köşeli karede gri hız çentikli iki yeşil kullanım çubuğu ve altında mavi bağlam çubuğu">
</p>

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

<p align="center"><a href="README.md">English</a> | <b>Türkçe</b></p>

<p align="center">
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases/latest/download/claude-usage-band.zip"><img src="https://img.shields.io/badge/%C4%B0ndir-son%20s%C3%BCr%C3%BCm%20zip-2ea44f?style=for-the-badge&logo=github" alt="Son sürümün zip dosyasını indir"></a>
  <a href="#kurulum"><img src="https://img.shields.io/badge/Kur-Claude%20Code'a-D97757?style=for-the-badge" alt="Claude Code'a kur"></a>
  <a href="https://github.com/yigityildiz0/claude-usage-band/releases"><img src="https://img.shields.io/badge/S%C3%BCr%C3%BCmler-t%C3%BCm%C3%BC-555?style=for-the-badge" alt="Tüm sürümler"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/De%C4%9Fi%C5%9Fiklik%20g%C3%BCnl%C3%BC%C4%9F%C3%BC-yenilikler-555?style=for-the-badge" alt="Değişiklik günlüğü"></a>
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
