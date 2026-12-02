# Tasarım: Hamsilyon — Krillion'un Türkiye sürümü

## İsim

**Hamsilyon** = *hamsi* + *milyon*. Orijinaldeki "one in a krillion" esprisinin birebir karşılığı: **"hamsilyonda bir"**. Kril yerine Karadeniz'in simgesi hamsi dalıyor.

## Çekirdek döngü (orijinalle aynı)

1. Günde 7 soru, Türkiye'deki herkes için aynı.
2. Her soruda 3 sn önizleme, ardından 25 sn cevap süresi. Listede olmayan cevapta "yankı yok, tekrar dene": süre bitene kadar yeniden denenebilir; kabul edilen ilk cevap kilitlenir.
3. Yazım hatasıyla eşleşen cevap hemen kilitlenmez: "“karincaa” → “Karınca” · onaylamak için tekrar gönder" (orijinaldeki gibi).
4. Süre biterse 0 puan.
5. Her puan 10 m derinlik; 700 puan = 7.000 m, hendek tabanı.
6. Günde bir dalış. Gün **Europe/Istanbul** gece yarısında değişir.

## Nadirlik basamakları

| Emoji | Basamak | Puan | Açıklama |
| --- | --- | --- | --- |
| 🫧 | Plankton | 10 | Herkesin ağzından ilk çıkan. |
| 🤡 | Çok Bilmiş | 15 | "Bunu kimse bilmez" diye herkesin seçtiği. |
| 🐟 | Hamsi Sürüsü | 30 | Sağlam ama sürüyle yüzüyorsun. |
| 🦑 | Nadir | 60 | Gerçekten az rastlanır. Güzel avlanış. |
| 🏮 | Dip Avı | 85 | Gerçek derinlik. Buraya az kişi iner. |
| 🌟 | Hamsilyonda Bir | 100 | Sorunun seçilmiş mücevheri. Her soruda tek. |

Gün sonu hükümleri: 0–150 Plankton · 151–250 Hamsi sürüsü · 251–350 Nadir · 351–449 Dip avı · 450+ Hamsilyonda bir.

## Yerelleştirme

- **Sorular tamamen Türkiye'ye özgü:** 81 il, yöresel yemekler, Yeşilçam, Süper Lig, Türkçe pop/arabesk, Osmanlı padişahları, İstanbul semtleri, Türk markaları, deyimler, TDK sözcükleri…
- **Çok Bilmiş tuzakları yerel kültürden:** ör. "bir il" sorusunda *Bayburt* ("Bayburt diye bir yer yok" esprisi), "bir padişah" sorusunda *Fatih* değil ama *Yavuz* gibi.
- **Derinlik çizgisi Türk denizleriyle:** Kaş'taki batık Dakota, Uluburun batığı (MÖ 14. yy, 44–61 m), Karadeniz'de oksijenin bittiği ~150 m, Marmara'nın dibi (~1.300 m), Karadeniz'in dibi (2.212 m), Akdeniz'in dibi (Calypso Derinliği, 5.267 m).
- **Dil:** Arayüz metinlerinin tamamı Türkçe; sayı biçimi `tr-TR` (7.000 m).

## Görsel dil (orijinalle aynı aile)

- **Piksel sanat + CRT:** VT323 yazı tipi (Türkçe karakterli latin-ext), tarama çizgileri, kenarları basamaklı (`clip-path` çentikli) paneller, pembe/camgöbeği kromatik kayma.
- **Tek uzun dünya:** gökyüzü → su yüzeyi → 7.000 m hendek. 1 m = 2 px; kamera `transform` ile kayar.
- **Batış animasyonu:** cevap etiketi basamak çizgilerinin (🫧 PLANKTON · 10 … 🌟 HAMSİLYONDA BİR · 100) içinden puanı kadar batar; kamera, derinlik/skor sayaçları ve oyuncunun hamsisi birlikte iner.
- **Türk dokunuşları:** Türk bayraklı Karadeniz teknesi, Kaş'taki batık Dakota ve Uluburun amforaları sahnede.
- **Ses:** WebAudio ile sentezlenen 8-bit efektler (dosya yok), sağ üstten kapatılır.
- `prefers-reduced-motion` açıkken tüm animasyonlar kapanır, kamera atlar.

## İyileştirmeler (orijinale göre)

| # | İyileştirme | Neden |
| --- | --- | --- |
| 1 | Türkçe karakter katlama: `sanliurfa` = `Şanlıurfa`, `I/ı/İ/i` doğru | Türkçe klavyesi olmayan/acele eden oyuncu cezalandırılmasın |
| 2 | Türkçe ek toleransı: kesmeli ek (`Ankara'da`), boşluk (`çiğköfte` = `çiğ köfte`), çoğul (`köpekler`, çoğul adlara tekil `nogay`), `-lı/-lu` (`Yunan` = `Yunanlı` = `Yunanlılar`), tamlama eki ve ünsüz yumuşaması (`Adana kebabı` = `Adana kebap`, `Kayseri mantısı` = `Kayseri mantı`), Roma rakamı (`4. Murat` = `IV. Murad`) | Türkçe eklemeli dil |
| 2b | Kelime düzeyinde eşleşme (yazım hatası düzeltmesinden sonra): soruda çok geçen sınıf kelimeleri (`milli park`, `çorbası`) ayırt edici sayılmaz; tek kelime/soyadı (`aksu` → Sezen Aksu) ya da eksik kelime (`Göreme Milli Parkı`) onay adımıyla kabul edilir, girdideki her kelime adayda bulunmalı; sondaki ekli sınıf kelimesi atılabilir (`Sakarya Nehri` → Sakarya, `Uludağ Dağı` → Uludağ). Ters yön sadece iki kelimelik girdinin baş kelimesinde: `Malatya kayısısı` → Kayısı ama `Bulgurlu madımak` ↛ Bulgur | Oyuncular resmi adı değil, akıllarındaki adı yazar |
| 3 | Güvenli bulanık eşleşme: ≤5 harfte kapalı, 6–9 harfte 1, 10+ harfte 2 hata; ilk harf aynı olmalı; eşit uzaklıkta iki aday varsa **reddet**. Başka soruların cevaplarıyla taramada yanlış öneri oranı %0,66 (her biri onay ister), tek harf yer değişimini tanıma %99,7 | Orijinalin "sea monkey" sorunu; `Dinar` → Çınar, `Portakal` → Portekiz gibi düzeltmeler olmasın |
| 4 | Eşleşen resmi ad her zaman gösterilir ("*sanlıurfa* → Şanlıurfa") | Şeffaflık |
| 5 | Ücretsiz arşiv (geçmiş dalışlar) ve sınırsız pratik modu | Orijinalde 5 $ |
| 6 | Oyun sonu **Cevaplar** ekranı: mücevher en üstte kısa ilginç bilgisiyle, ardından tüm cevaplar puana göre, senin cevabın "SEN" ile işaretli. Mücevher tur sırasında gösterilmez (orijinaldeki gibi) | Üçüncü parti "answers today" sitelerine gerek kalmasın |
| 7 | "Bu cevap kabul edilmeliydi" bildirimi: hazır doldurulmuş GitHub issue linki | Eksik cevap kümeleri topluluğa açık şekilde büyür |
| 8 | Seri (streak), en iyi skor, basamak dağılımı istatistikleri (localStorage) | Wordle tarzı bağlılık |
| 9 | Yenilemeye dayanıklı: durum her adımda kaydedilir; yarıda kalan soru süre dolmuş sayılır | Hile önleme + kaza ile kayıp yok |
| 10 | Emoji ızgaralı Türkçe paylaşım metni, Web Share API + panoya kopyalama | Viral döngü |
| 11 | Erişilebilirlik: klavyeyle tam oynanır, `aria-live` geri bildirim, `prefers-reduced-motion` | — |
| 12 | Reklam yok, hesap yok. Oyun statik; sadece anonim topluluk istatistiği için küçük bir API | Ucuz, hızlı, gizlilik dostu |

## Mimari

Oyun statik site: **Vite + TypeScript**, framework yok (tek ekranlık durum makinesi; React gereksiz yük). Topluluk istatistiği için ayrı bir **Bun + Postgres** API, site analitiği için **Umami**; üçü de Dokploy'da.

```
src/
  core/            saf mantık, test edilir
    normalize.ts   Türkçe küçük harf, katlama, ek/kesme temizliği
    match.ts       tam + güvenli bulanık eşleşme
    schedule.ts    İstanbul tarihi, dalış numarası, günün 7 sorusu
    scoring.ts     basamaklar, hükümler, derinlik
    share.ts       paylaşım metni
    storage.ts     localStorage durum/istatistik
    crowd.ts       istemci↔sunucu sözleşmesi, gönderim doğrulama, "kaç kişi seçti" hesabı
  data/
    types.ts       Prompt / Answer / Tier
    packs/*.json   kategori bazlı soru paketleri
    index.ts       paketleri birleştirir (Vite)
    load-fs.ts     aynı paketleri diskten okur (betikler, sunucu)
  ui/              DOM ekranları, api.ts (istatistik istemcisi), track.ts (Umami olayları)
server/
  index.ts         Bun.serve + Bun SQL: GET/POST /api/dives/:dive
scripts/
  validate-content.ts  içerik doğrulayıcı (CI'da da koşar)
```

### İçerik şeması

```jsonc
{
  "pack": "cografya",
  "prompts": [
    {
      "id": "il",                         // benzersiz, değişmez (seçim tohumu buna bağlı)
      "text": "Türkiye'nin bir ilini söyle",
      "hint": "81 ilden biri",            // isteğe bağlı kısıt metni
      "answers": [
        { "name": "İstanbul", "tier": "plankton" },
        { "name": "Bayburt", "tier": "cokbilmis" },
        { "name": "Afyonkarahisar", "aliases": ["Afyon"], "tier": "suru" },
        { "name": "Düzce", "tier": "hamsilyon", "fact": "1999'da Bolu'dan ayrılarak 81. il oldu." }
      ]
    }
  ]
}
```

Basamak kimlikleri: `plankton`, `cokbilmis`, `suru`, `nadir`, `dipavi`, `hamsilyon`.

Doğrulayıcı kuralları: her soruda **tam bir** `hamsilyon` ve onda zorunlu `fact`; `fact` başka basamakta olmaz; en az bir `plankton`; katlanmış ad/alias çakışması yok; geçerli basamak; `id` benzersiz.

### Günlük seçim

- `dalış no = İstanbul takvim günü − 2026-11-30 + 1` (dalış #1 = 30 Kasım 2026).
- **Kaynak sunucu (Krillion'daki `/api/today` gibi):** istemci `GET /api/days/:dive` ile günün 7 sorusunu **cevapsız** alır. Sunucu günü ilk istendiğinde `days` tablosuna yazar; **yazılan gün bir daha değişmez** (içerik eklense, soru silinse bile arşiv ve istatistik sabit).
- Günün seti: `src/data/schedule.json`'da elle/`pnpm schedule` ile kürate edilmiş gün varsa o; yoksa **sonsuz tazelik seçimi** (`pickFreshDay`): hiç sorulmamış sorular önce, sonra en uzun süredir sorulmamışlar; en taze 21 aday içinde paket çeşitliliği. Böylece Wordle gibi süresiz devam eder; bir soru havuz dönmeden (≈ soru sayısı / 7 gün; 248 soruda ~35 gün) tekrar gelmez. Yeni eklenen sorular "hiç sorulmamış" olduğu için hemen öne geçer.
- Gelecek günler sunucuda sorulamaz (önceden bakma yok); gönderim doğrulaması sabitlenmiş güne göre yapılır.
- Sunucuya ulaşılamazsa istemci aynı program dosyasına/yerel yedek seçime düşer (oyun durmaz, istatistik o gün gönderilemez).

### Durum makinesi

```mermaid
stateDiagram-v2
  [*] --> Giris
  Giris --> Onizleme: Dalışa başla
  Onizleme --> Cevap: 3 sn
  Cevap --> Sonuc: Gönder / 25 sn doldu
  Sonuc --> Onizleme: Sonraki (soru < 7)
  Sonuc --> Ozet: 7. soru bitti
  Ozet --> Cevaplar
  Giris --> Ozet: Bugün zaten oynandı
```

### Cevap kontrolü sunucuda

Krillion'daki gibi (`/api/today`, `/api/submit`, `/api/today/complete`) cevap listeleri tarayıcıya hiç gitmez:

- `POST /api/check {promptId, input, accept}` → `match` (ad, basamak, puan) | `suggest` (düzeltme önerisi; aynı girdi `accept: true` ile tekrar gönderilince kabul) | `miss` (sunucu eksik cevap kaydına yazar). Sadece bugüne kadar sorulmuş sorular kontrol edilebilir.
- `GET /api/answers?ids=…&playerId=…` → oyun sonu listeleri: geçmiş günlerin soruları herkese; bugünün soruları sadece bugünü göndermiş oyuncuya; hiç sorulmamış (gelecek) sorular kimseye.
- `GET /api/practice` → pratik dalış, gelecek günleri bozmamak için sadece daha önce sorulmuş sorulardan.
- Sınır: içerik dosyaları public repoda duruyor (bilinçli karar); amaç oyun sırasında tarayıcıdan bakılamaması.

### Topluluk istatistiği

- Günlük dalış bitince istemci tek seferlik anonim kimlikle (`crypto.randomUUID`, localStorage) 7 cevabı `POST /api/dives/:dive` ile gönderir. Sadece **bugünün** dalışı kabul edilir; arşiv sadece `GET` ile okur.
- Sunucu, istemcinin kullandığı aynı paketleri ve programı okuyup gönderimi doğrular: soru seti o günün programı, cevap listede, puan basamakla aynı. Aynı oyuncu ikinci kez gönderirse ilk sonuç kalır.
- Yanıt: oyuncu sayısı, skor → oyuncu sayısı, soru → cevap → seçen sayısı. Özet ekranı buradan skor dağılımı eğrisi ("SEN" işaretiyle), "senden sığda kalan oyuncu: %X" ve her cevapta "N oyuncu daha bunu seçti" üretir.
- API'ye ulaşılamazsa istatistik bölümü sessizce gizlenir; oyun etkilenmez.

### Site analitiği

Umami (`umami.bayburt.lu`): sayfa görüntüleme + `dalis-basla`, `dalis-bitti` (mod, skor), `paylas` olayları. Çerez yok.

## Kapsam dışı (şimdilik)

- Kötü niyetli toplu gönderime karşı hız sınırı (şimdilik oyuncu kimliği + içerik doğrulaması var).
- Çok oyunculu Puffer Party muadili.
- Mobil uygulama.
