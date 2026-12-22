# Tasarım notları

Sürüm 0.12.1. Bandın neyi, hangi sırayla ve hangi genişlikte gösterdiğini; kodun nasıl bölündüğünü ve neden böyle olduğunu anlatır.
Sıkıştırma kuralları README'nin [Otomatik sıkıştırma](../README.md#otomatik-sıkıştırma) bölümündedir.

## Üç yanıt

Bant üç soruyu bir bakışta yanıtlamak için vardır. Ayrıntılı görünüm onları her pencere için bu sırayla verir. Kısa ve Şerit yalnız kişiyi ilk durduracak pencere için, sığdığı kadar verir; Kısa'da sıra değişir (tempo ve kalan başlıkta, sıfırlanma altında):

| Soru | Ayrıntılı | Kısa | Şerit |
|---|---|---|---|
| Ne kadar hakkım kaldı? | `%54 kaldı` | başlıkta `Haftalık %54 kaldı` | `%54 kaldı` |
| Ne zaman yenileniyor? | `sıfırlama Çar 16:00 (3 g 7 sa)` | adın yanında `3g 7sa` | `3g 7sa sonra sıfırlanır` |
| Bu hızla ne zaman biter? | `Dönem sonu ~%81 dolu` ya da `▲ Bitiş ~23:10` | başlık cümlesi | `bu hızla yeter` ya da `bu hızla ~23:10 biter` |

- **Çubuk ve büyük yüzde kullanılanı gösterir** (`%46 doldu`), tempo çentiği dolgunun ilerisindedir. Kalan, yazıyla ve bir kez söylenir;
  aynı satırda iki farklı büyük yüzde olmaz.
- **`▲` yalnız gerçek uyarıda çıkar** ve ilgili yanıtın yanında durur: limit dolmuşsa ya da erken bitiş sarı/kırmızı düzeydeyse. Bitişi
  uzak, az kullanılmış bir pencere yeşildir ve işaret almaz.
- **Bitiş saati yuvarlanır** (yakınsa 5 dk, uzaksa 15 dk ya da 1 saat): tahminin kesinliği o kadardır; ayrıca sayı her ölçümde oynayıp bandı yeniden çizdirmez.
- **Model sayacı** (`Haftalık · Fable`) kendi satırıdır, genel başlığı etkilemez.

## Bağlam ve sıkıştırma eşiği

- Bütün bağlam yüzdeleri **Claude'un sıkıştırma penceresinin** payıdır; Claude'un kendi çubuğuyla aynı sayı. Model penceresi daha büyükse ikisi de yazılır: `433k · model 1M` (dar yerde yalnız `433k`).
- Bantta **tek eşik** yazar: kişi seçmediyse `Claude %92` (soluk), seçtiyse `%75`. Seçilen eşik masaüstü ve mobil uygulamada çubukta çentik olarak da görünür; terminalde çizilmez. `otoEsik` ayarlıysa (15-95) seçim yapılmamış sohbette o yüzde geçerlidir ve yalnız tur bitince sıkıştırır.
- `−` bir alt 5'in katına iner, `+` Claude'unkine varınca ona uyar ve soluklaşır.
- Son sıkıştırma tek satırdır: `Son sıkıştırma 09:00 (Claude) · 367k → 96k · alt ajanlarda 1 sıkıştırma`.

## Görünümler

```
Ayrıntılı ──[▾ Kısa]──▶ Kısa ──[─ Şerit]──▶ Şerit (tek satır)
    ▲                     │                     │
    └────[▴ Ayrıntılı]────┘                     │
    └────────── tek tık / Enter: son açık görünüm
Kapalı: /kota kapat (ya da /kota); geri: /kota
```

Durum zaman damgasıyla tutulur ve bütün sohbetlerde ortaktır. Eski `gizli` kaydı `serit` olarak okunur.

## Genişlik

`innerWidth = max(20, bodyColumns)`. Masaüstünde yazı orantılı olduğundan bir karakter ortalama 0,8 hücre sayılır; terminalde 1 hücredir ve sağ üstteki `[-]` için 4 hücre ayrılır.
Aşağıdaki sınırlar dilin gerçek metin uzunluğundan hesaplanır, sabit değildir.

| Görünüm | Kural |
|---|---|
| **Ayrıntılı** | 84 hücreden itibaren limitler ve bağlam yan yana, altında alt alta. Üç yanıt tek satıra sığarsa tek satır; sığmazsa kalan ve sıfırlama birinci, tempo ikinci satır; çok darda her biri ayrı satır |
| **Kısa** | Tek satır, iki satır ya da her öge ayrı satır; hangisi sığarsa. 28 hücrenin altında yüzdelerin anlamı üstte bir kez yazılır |
| **Şerit** | Hiç alt satıra geçmez; en zengin metinden en kısaya doğru ilk sığan çizilir. Üç yanıt tam sığmıyorsa önce sıkıştırma eşiği, sonra sıradaki daha az önemli yanıt düşer: limit bitecekse bitiş saati, bitmeyecekse sıfırlanma kalır |

- Şeridin sağında bayat veri ya da çift bant uyarısı varsa metin, uyarıya yer kalacak kadar kısaltılır.
- **Yükseklik:** `maxRows` yetmiyorsa önce diğer platformlar tek satıra katlanır, sonra Kısa görünüme düşülür; kişinin seçimi değişmez.
- 34, 40, 60, 84, 100 ve 175 hücrede; üç görünüm, iki dil ve iki yüzeyde taşma ve kırpma olmadığı testle ölçülür (320, 480, 800 ve 1400 px dahil).

## Renk ve karşıtlık

Tema dosyası okunmaz. Yazılar Claude Code'un tema anahtarlarını kullanır; çubuklar iki zeminde de okunan orta tonlardır.

| Kullanım | Değer | Koyu (`#262624`) | Açık (`#faf9f5`) |
|---|---|---|---|
| Yazı ve etiket | `text` | ≥ 11:1 | ≥ 11:1 |
| İkincil yazı | `inactive` | tema | tema |
| Durum yazısı ve işareti | `success` / `warning` / `error` | tema, ≥ 4,5:1 | tema, ≥ 4,5:1 |
| Çubuk (yeşil / kehribar / kırmızı) | `#149245` / `#c26606` / `#e14348` | 3,68-3,77:1 | 3,82-3,91:1 |
| Mesajlar / Araçlar / Diğer ve çentik | `#0987a8` / `#7968eb` / `#767d8d` | 3,60-3,67:1 | 3,92-3,99:1 |

Renk tek başına anlam taşımaz: her düzeyin yazılı yüzdesi, uyarının ayrıca `▲` işareti vardır. Bantta hareketli öge yoktur.

## Kodun bölünmesi

Eskiden `register.tsx` 3034 satırlık tek parçaydı; şimdi yalnız kancaları kaydeder.

| Dosya | İş |
|---|---|
| `hooks/register.tsx` | Kancalar ve `/kota` |
| `hooks/dongu.ts` | Tek zamanlayıcı (5 sn) ve iş tablosu; açılış, bakım |
| `hooks/okuma.ts`, `baglam.ts` | Sayıların okunması; bağlam ölçeği ve dökümü |
| `hooks/limitler.ts`, `tempo.ts`, `tahmin.ts` | Limitler, kullanım hızı, bitiş tahmini ve metinleri |
| `hooks/sikistirma.ts`, `esik.ts` | Tek eşik, soru, yedek; sohbet başına kayıt |
| `hooks/durum.ts` | Durum değerleri; okuma ve yazma yalnız buradan |
| `hooks/ciz/` | Çizim: `tuval` (ne çizilecek), `ayrintili`, `kisa`, `serit`, `denetim`, `diger`, `ortak`, `parcalar` |
| `hooks/dil.ts` | Kullanıcıya görünen bütün metinler, Türkçe ve İngilizce |
| `hooks/cetvel.ts`, `shared.ts`, `kalici.ts`, `kaynak.ts`, `sahip.ts` | Kadran köprüsü, tahmin dosyası, ayar deposu, bakım sınırları, çift kopya |

**Motorun iki kuralı** bölünmeyi belirler: `$` yalnız `function` bildirimi olan modül fonksiyonlarına geçebilir (nesneye ya da metoda konmaz); bir durum değeri yalnız tanımlandığı dosyada okunup yazılabilir.

## Başarım

Durum yalnız çizilen bir şey değiştiğinde yazılır; yazılmayan durum çizim doğurmaz. Sohbet boşta kaldıkça işler 2, 4, 8 kat seyrekleşir.

| Boşta 1 dakika | 0.10.6 | 0.11.0 |
|---|---|---|
| Zamanlayıcı uyanması | 81 | 12 |
| Bağlam dökümü sayımı | 22 | 1 |
| Ayar deposu okuması | 212 | 51 |
| Dosya okuması | 194 | 10-12 |
| Dosya yazması | 12 | 0-4 |
| Çizim | 1 | 0 |

Aralık, günde bir kez yapılan bakımın o dakikaya denk gelip gelmemesindendir. Sayılar `tests/basarim.test.tsx` ile alınır; üst sınırları aynı test denetler.
