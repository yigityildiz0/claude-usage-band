# Tasarım notları

Kota Bandı'nın görünüm ilkeleri, görünüm durumları ve genişlik kırılımları (sürüm 0.10.4). Bant
`AbovePrompt` bileşeni olarak `terminal`, `desktop` ve `mobile` yüzeylerinde çizilir. Davranışın
kaynağı `hooks/register.tsx`, metinler `hooks/dil.ts`, tahmin `hooks/tahmin.ts`.

## İlkeler

- **Rozet yok, ton var:** yüzdelerin arkasında renkli kutu yoktur; durum, temanın `success`,
  `warning`, `error` anahtarlarıyla ve çubuğun rengiyle anlatılır. İkincil metin `inactive`.
- **Tek anlam: dolan.** Her limit (5 saat, haftalık, model sayaçları, diğer platformlar) ve
  bağlam **dolan** payı gösterir (`%91 doldu` / `91% used`). Çubuk dolana kadar dolar; tahmin
  çentiği bu hızla sıfırlamada varılacak noktayı işaretler (en az 1 puan ilerideyse).
- **%99,6 dolu değildir:** gösterilen yüzde 100'e ulaşana dek en çok `%99` yazar.
- **Plan adı yok:** abonelik planının adı hiçbir yerde gösterilmez.
- **Çift dil:** tüm görünür metin `hooks/dil.ts` içindeki tek Türkçe + İngilizce tablodan gelir;
  düğme genişlikleri etkin dildeki gerçek metin uzunluğundan hesaplanır.
- **Yüzey farkı:** masaüstü ve mobilde yarı saydam çerçeve ve piksel çubuklar; terminalde
  çerçevesiz, çizgi karakterli çubuklar ve sağ üstteki ana uygulama düğmesi için 4 sütun boşluk
  (`HOST_HIDE`).

## Görünüm durumları

```mermaid
stateDiagram-v2
    [*] --> Ayrintili
    Ayrintili --> Kisa: "▾ Kısa" ya da /kota kısa
    Kisa --> Ayrintili: "▴ Ayrıntılı" ya da /kota ayrıntılı
    Ayrintili --> Serit: "─ Şerit" ya da /kota şerit
    Kisa --> Serit: "─ Şerit" ya da /kota şerit
    Serit --> Ayrintili: tık ya da Enter, son açık Ayrıntılıysa
    Serit --> Kisa: tık ya da Enter, son açık Kısaysa
```

Görünüm tüm sohbetlerde tek ayardır ve zaman damgasıyla (`{ mode, last, t }`) tutulur; her
sohbet 1,5 sn'de bir bakar ve yalnız gördüğünden yeni bir kaydı alır. Saklı eski `gizli` değeri
açılışta `serit` olur.

**Kapalı** ayrı bir anahtardır (`bandOn`): `/kota` bandı açıp kapatır, `/kota kapat` / `/kota aç`
kesin olarak kapatır ya da açar; bant açılınca son görünüm geri gelir. Kapalıyken bir görünüm
adı (`/kota şerit` gibi) o görünümü seçip bandı açar. Kapalıyken otomatik sıkıştırma sürer.

- **Ayrıntılı (`detayli`):** başlık + denetimler + gösterilen her pencere için çubuk ve bitiş /
  sıfırlama notu + bağlam (pencere boyu, `%X doldu · Y boş`, Mesajlar / Araçlar / Diğer dökümü) +
  Kadran çalışıyorsa diğer platformlar.
- **Kısa (`kisa`):** tek satırlık öz başlık + denetimler + etiketli çubuklar.
- **Şerit (`serit`):** tek satır, tek `Button`: durum noktası, en sıkışık pencere ve bağlam
  doluluğu; genişse sağda `Oto %75`. Fare, klavye odağı ve ekran okuyucu etiketiyle çalışır.

## Renk ve kontrast

Tema dosyası okunmaz; bant hem koyu (`#262624`) hem açık (`#faf9f5`) zeminde çalışacak biçimde
seçilmiştir. Metinde temanın kendi anahtarları kullanılır; çubuk ve nokta dolguları en az 3:1
olan orta tonlardır.

| Kullanım | Değer | Koyu zemin | Açık zemin |
|---|---|---|---|
| Çubuk / nokta, rahat | `#149245` | 3.77:1 | 3.82:1 |
| Çubuk / nokta, dikkat | `#c26606` | 3.75:1 | 3.84:1 |
| Çubuk / nokta, kritik | `#e14348` | 3.68:1 | 3.91:1 |
| Mesajlar / Araçlar / Diğer ve çentik | `#0987a8` / `#7968eb` / `#767d8d` | 3.60–3.67:1 | 3.92–3.99:1 |

Renk eşikleri (`hooks/tahmin.ts`): dolan %75'ten kehribar, %90'dan kırmızı. Sağlam bir bitiş
tahmini %30'dan kehribara, %85'ten kırmızıya; kaba bir tahmin %60'tan kehribara çeker.

## Genişlik kırılımları

En küçük desteklenen iç genişlik 20 sütundur; hiçbir genişlikte sayı binmez ya da kırpılmaz
(genişlik testleri `tests/band.test.tsx`).

### Ayrıntılı görünüm

| İç genişlik | Yerleşim |
|---|---|
| 84 ve üstü | Claude ve Bağlam yan yana (iki sütun en az 40 + 4 boşluk) |
| 84'ün altı | Claude ve Bağlam alt alta |
| 81 ve üstü | Diğer platformlar 4 sütunlu tablo (Platform 24, iki pencere 18'er, Sıfırlama 15) |
| 64–80 | 3 sütunlu tablo; sıfırlama üzerine gelince açılır |
| 42–63 | Her platform iki satırlı kart, mini çubuklu |
| 42'nin altı | Çubuksuz metin kartları |

Satır etiketi sütunu, sütunun en çok 4/10'u kadardır (en az 8); bir model sayacının uzun etiketi
sığmazsa yalnız model adı, o da sığmazsa üç noktayla kısaltılmış adı yazılır.

**Yükseklik (`maxRows`):** önce diğer platformlar tablosu tek satırlık özete katlanır; çekirdek
Ayrıntılı gövde bile sığmıyorsa tercih korunarak geçici olarak Kısa görünüm çizilir.

### Kısa görünüm

Kırılımlar sabit sayı değil, etkin dildeki ad, süre ve yüzde hücrelerinin gerçek genişliğinden
hesaplanır:

1. Tüm öğeler tam adlarla tek satıra sığıyorsa (her çubuk en az 6 hücre) tek satır.
2. Sığmıyorsa kısa adlarla tek satır.
3. O da sığmıyorsa iki satır: üstte limitler, altta tam genişlikte Bağlam.
4. Daha darda üç satır alt alta, yüzdeler sağa hizalı; çok darda (yaklaşık 28 sütunun altı)
   yüzde eki düşer ve üstte tek satırlık soluk bir açıklama çıkar.

### Şerit

Kullanılabilir genişliğe (`iç genişlik − HOST_HIDE`, en az 16) göre aşamalı tek satır: geniş
panelde iki pencere + bağlam + sağda `Oto %X`; daraldıkça önce sağdaki bilgi, sonra ikinci
pencere, sonra bağlam düşer. Şerit hiçbir genişlikte ikinci satıra taşmaz.
