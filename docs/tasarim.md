# Kota Bandı Tasarım Notu (v0.14)

Bandın neyi, hangi sırayla ve hangi genişlikte gösterdiğini; kodun nasıl bölündüğünü ve neden böyle olduğunu anlatır.
Sıkıştırma göstergesinin sözleri README'nin "Sıkıştırma" bölümündedir.

## Bir bakışta

Bant yorgun bir gözün bir bakışta anlayacağı kadar az şey söyler. Kota ve bağlam aynı parçalardan kurulu, eşit iki göstergedir:

| Parça | Kota | Bağlam |
|---|---|---|
| Simge ve ad | `◷ Hafta` | `◧ Bağlam` |
| Çubuk (hep aynı uzunlukta) | düzeyinin renginde | Mesajlar, Araçlar, Diğer renkleriyle |
| Çentik | bu hızla dönem sonu | Claude'un sıkıştırma noktası |
| Yüzde | kullanılan | kullanılan |
| Küçük sayı | `↻ 3g 7sa` yenilenmeye | `⤓ 298k` sıkıştırmaya |

- **Boşlukların tek ölçeği vardır** (`ortak.tsx` `space`): 5, 8, 13, 21, 34 px; her adım öncekinin altın oran katıdır. Birbirine ait olan yakın durur (simge ve adı 5, çubuk ve yüzdesi 8), aynı göstergenin parçaları 13, ayrı göstergeler en az 34. Satırda artan yer yalnız grupların arasına, eşit dağılır; göstergenin içinde boşluk kalmaz.
- **Her düşüncenin tek simgesi vardır:** sıkıştırma nerede geçerse geçsin aynı simgedir (kalan yerde de, düğmede de).
- **Söz yalnız gerekince çıkar.** Yolundaysa ek işaret yoktur, sayının rengi yeter; değilse `▲` ve kısa söz (`alertsOf`, en acili önde): kota bitecek ya da dolmuş, sıkıştırma yakın ya da sırada, veri eski, iki bant açık. Sözün tam hâli ayrıntılardadır.
- **`▲` yalnız gerçek uyarıda çıkar.** Bitişi uzak, az kullanılmış ve tahmini kaba bir pencere işaret almaz.
- **Bitiş saati yuvarlanır** (yakınsa 5 dk, uzaksa 15 dk ya da 1 saat): tahminin kesinliği o kadardır, sayı her ölçümde oynamaz. Kaba tahmin "gibi" ile söylenir. Saatin eki okunuşuna uyar (`trAt`).
- **Model sayacı** kendi göstergesidir, genel durumu etkilemez; şeritte ve kutuda yer almaz.

## Bağlam ve sıkıştırma noktası

- Bütün bağlam yüzdeleri **Claude'un sıkıştırma penceresinin** payıdır; Claude'un kendi çubuğuyla aynı sayı. Model penceresi daha büyükse ayrıntılarda ikisi de yazılır: `433k · model 1M`.
- Bant kendiliğinden sıkıştırmaz; eşik Claude uygulamasının bağlam panelinden seçilir.
- Motor eşiği bildiriyorsa "dolu" onun dediğidir: son %10'da sarı, önce yeşil. Bildirmiyorsa %50 sarı, %80 kırmızı; küçük sayı da boş yer olur.

## Görünümler

```
          gösterge ya da ▾
   Kısa ───────────────────▶ Ayrıntılı
     ▲ ◀──────── ▴ ─────────── │
     │                          │
     ├── ─ ──▶ Şerit ◀── ─ ─────┤
     └── ▫ ──▶ Kutu  ◀── ▫ ─────┘
Şerit ve Kutu: tek tık / Enter son açık görünüme döner
Kapalı: /kota kapat (ya da /kota); geri: /kota
```

Durum (`mode`, `last`) zaman damgasıyla ayar deposunda tutulur, bütün sohbetlerde ortaktır ve yeniden açılışta geri gelir. Eski `gizli` kaydı `serit` olarak okunur.

## Üzerine gelme

- Farenin altında hiçbir şey açılmaz (bilerek). Simgelerin karşılığı ayrıntılarda adıyla yazar; ekran okuyucu düğmenin `label` metnini okur.
- Motor bandın çizimini bandın kenarında keser; bu yüzden açıklama yukarı taşmaz, bandın kendi satırında durur: göstergede çubuğun yerinde, düğmede düğmelerin solunda, şeritte ve kutuda boş yerde. Sığmıyorsa hiç çizilmez.
- Tıklanacak bir şeyi örten açıklama tıklamayı kendisi alır, sonuç aynıdır.
- Hiçbir bilgi yalnız açıklamada durmaz: ayrıntılarda sözcükle yazar, düğmeler orada adlarıyla durur.
- Soru penceresinin üstü (`AskUserQuestion`) ayrı bir bileşendir; bant oraya hiçbir şey çizmez.

## Genişlik

`innerWidth = max(20, bodyColumns)`. Masaüstünde yazı orantılı olduğundan bir karakter ortalama 0,8 hücre sayılır; terminalde 1 hücredir ve sağ üstteki `[-]` için 4 hücre ayrılır. Sınırlar metnin gerçek uzunluğundan hesaplanır.

| Görünüm | Kural |
|---|---|
| **Kısa** | Bütün parçalar en genişine göre yer alır, kalan yer çubuklara eşit bölünür. Çubuk 8 hücreden kısalırsa göstergeler alt alta, düğmeler yanda ikişerli iki sıra. Daha da darda önce küçük sayı, sonra ad düşer (birden çok pencere varsa `5s`, `Hf` kalır). Uyarı, çubuklara 14 hücre bırakıyorsa aynı satırda, yoksa üstte |
| **Ayrıntılı** | 84 hücreden itibaren iki eşit sütun, altında alt alta. Birden çok pencerede kalan, adın yanına geçer |
| **Şerit** | Hiç alt satıra geçmez: önce bağlamın sayısı, sonra yenilenme düşer |
| **Kutu** | En çok iki gösterge: ilk bitecek pencere ve bağlam. Masaüstünde `BesidePrompt` alanında tek kutu (`yan.tsx`, `yan-kutu.tsx`), bandın satırı boş kalır |

- **Yükseklik:** `maxRows` yetmiyorsa önce diğer platformlar tek satıra katlanır, sonra Kısa görünüme düşülür; kişinin seçimi değişmez.
- 34, 40, 60, 84, 100 ve 175 hücrede; dört görünüm, iki dil ve üç yüzeyde taşma ve kırpma olmadığı, 20-175 hücrede çubukların eşit olduğu testle ölçülür.

**Yüzey farkı** (`Canvas.button`): masaüstünde düğme çizimli kart taşır; terminalde metin kutuları taşır ve solunda bir hücre ayırır; telefonda ve editörde kart yalnız adıyla çizildiğinden düğmeler metin taşır, göstergeler tıklanmaz (ayrıntılar düğmesinden açılır).

## Renk ve karşıtlık

Tema dosyası okunmaz. Yazılar Claude Code'un tema anahtarlarını kullanır; çubuklar iki zeminde de okunan orta tonlardır.

| Kullanım | Değer | Koyu (`#262624`) | Açık (`#faf9f5`) |
|---|---|---|---|
| Simgeler (Svg) | `#858b99` | ≥ 3:1 | ≥ 3:1 |
| Açıklama | `#f5f4ef`, `#4a4843` üstünde | ≥ 7:1 | ≥ 7:1 |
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
| `hooks/sikistirma.ts` | Sıkıştır düğmesi ve duyulan her sıkıştırma |
| `hooks/durum.ts` | Durum değerleri; okuma ve yazma yalnız buradan |
| `hooks/ciz/` | Çizim: `tuval` (ne çizilecek), `gosterge` (göstergeler ve uyarılar), `kisa`, `ayrintili`, `serit` (şerit ve kutu), `denetim` (düğmeler), `diger`, `ikon`, `ortak`, `parcalar` |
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
