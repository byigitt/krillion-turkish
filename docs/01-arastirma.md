# Araştırma: Krillion (krillion.io)

> Son kontrol: 30 Kasım 2026 · Bu doküman orijinal oyunun nasıl çalıştığını, neden tuttuğunu ve Türkçe sürümde neyi koruyup neyi değiştireceğimizi kaydeder.

## 1. Oyun nedir?

Krillion, tarayıcıda oynanan **günlük, açık uçlu bir "nadir cevap" bilgi yarışmasıdır**. Wordle gibi herkes aynı gün aynı soruları görür, ama amaç doğru cevabı bulmak değil, **doğru olup en az akla gelen** cevabı bulmaktır.

- Yapımcı: tek kişi, takma adı **kp** (23 yaşında ABD'li bilgisayar mühendisliği mezunu) — [SSS](https://krillion.io/faq)
- Kasım 2026 itibarıyla viral: Gen Z / Gen Alpha arasında yayıldı, onlarca klonu, subreddit'i ve YouTube içeriği var — [Fast Company, 24 Kasım 2026](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game)
- İsim: *krill* (balinaların yediği küçük kabuklu) + *one in a million* esprisi → "one in a krillion".

## 2. Kurallar (günlük dalış)

| Kural | Değer | Kaynak |
| --- | --- | --- |
| Günlük soru sayısı | 7, herkes için aynı | krillion.io ana sayfa |
| Önizleme süresi | 3 sn (soru okunur, yazılamaz) | [krillion.run/how-to-play](https://krillion.run/how-to-play/) (prod JS sabitleri `PREVIEW_MS`) |
| Cevap süresi | 25 sn | ana sayfa, `ANSWER_MS` |
| Cevap sayısı | Soru başına **tek** cevap, tek gönderim | ana sayfa |
| Maks. cevap uzunluğu | 256 karakter | `MAX_ANSWER_LENGTH` |
| Listede olmayan cevap | Süre bitene kadar tekrar denenir ("no echo. try again") | 30.11.2026 oynanarak gözlendi |
| Otomatik düzeltme | Düzeltilen cevap ikinci gönderimde onaylanır ("submit again to confirm · or edit") | 30.11.2026 oynanarak gözlendi |
| Süre biterse | +0 puan, ceza yok | how-to-play |
| Günlük deneme | 1 dalış, ikinci şans yok | ana sayfa |
| Günlük maks. skor | 700 (7 × 100) | `MAX_DAY_SCORE` |
| Derinlik | Her puan 10 m; 700 = hendek tabanı | ana sayfa |
| Sıfırlanma | Gece yarısı America/New_York | krillion.run |

Soru örnekleri (Dive #138, 30 Kasım 2026): "-ia ile biten bir ülke", "insan vücudunda bir kemik veya eklem", "çamaşır yıkamakta kullanılan bir şey", "evcil hayvan ürünü", "estetik amaçlı bir ameliyat", "bir müzik aletinin parçası", "hava tahmininin öngördüğü bir şey". Sorular çoğu zaman parantez içinde kısıt verir: *"(belgelenmiş, düzenli beslenmesinin parçası)"*, *"(100+ IMDb oyu)"*.

## 3. Puanlama: nadirlik basamakları

Canlı bundle'daki `TIERS` sabitlerinden ([krillion.run/tiers](https://krillion.run/tiers/)):

| Basamak | Puan | Orijinal açıklama |
| --- | --- | --- |
| 🫧 Plankton | 10 | Herkesin ağzından ilk çıkan cevap. |
| 🤡 Too Clever | 15 | "Ünlü derecede obskür" seçim; herkes ona uzanır. |
| 🐟 Schooler | 30 | Sağlam, sürüyle yüzüyor. |
| 🦑 Rare | 60 | Gerçekten az rastlanır. |
| 🏮 Deep Cut | 85 | Gerçek derinlik, az kişi iner. |
| 🌟 One in a Krillion | 100 | Seçilmiş mücevher, hendek tabanı. **Her soruda tek.** |

Gün sonu hüküm bantları (`SCORE_BANDS`): 0–150 Plankton, 151–250 Schooler, 251–350 Rare, 351–449 Deep cut, 450+ One in a krillion.

### Önemli tasarım detayları

1. **"Too Clever" tuzağı (15 puan):** Plankton'dan (10) çok az fazla. Herkesin "bunu kimse bilmez" diye seçtiği cevabı cezalandırır. Oyunun en çok konuşulan, en "paylaşılabilir" mekaniği budur.
2. **Krillion mücevheri sadece nadirlikle seçilmez:** "Bulması en tatmin edici" olanı seçilir; birkaç oyuncunun gerçekten bulabileceği bir şey olmalı ([SSS](https://krillion.io/faq)).
3. **Nadirlik canlı oyuncu istatistiği değildir.** Önceden belirlenir: bazı sorular kelime sıklığı veritabanıyla mekanik olarak, diğerleri LLM yardımı + elle gözden geçirme ile puanlanır.
4. **Cevap kümeleri** sözlük, wiki, ansiklopedi gibi kaynaklardan toplanıp birleştirilir ve temizlenir. Eksik cevap olabilir; yapımcı bunu kabul ediyor.
5. **Cömert otomatik düzeltme:** Takma adlar (alias) da kontrol edilir; bu yüzden "sea monkey" → "Threebanded Sheephead" (alias'ı "sea donkey") gibi garip eşleşmeler oluyor. Oyuncuların en çok şikâyet ettiği nokta.

## 4. Diğer modlar ve iş modeli

| Mod | Durum |
| --- | --- |
| Günlük dalış | Ücretsiz |
| Arşiv (geçmiş günler) | Tek seferlik 5 $ |
| Temalı paketler (Coğrafya, Filmler…) | Paket başına 5 $ |
| Unlimited (sınırsız klasik) | 5 $ |
| Puffer Party (çok oyunculu, "sıcak patates" + JKLM BombParty esinli) | Beta, ücretsiz |
| Reklam | Var; herhangi bir satın alım kaldırır |
| Mobil uygulama | Google Play'de ayrı bir yayıncı (Inowios) var; resmi değil |

## 5. Neden tutuyor?

- **Wordle formülü:** günde bir kez, herkes aynı, kısa (≈3 dk), paylaşılabilir sonuç.
- **Tersine çevrilmiş bilgi yarışması:** "Doğruyu bilmek" yetmiyor; "herkes ne der?" diye düşünüp ondan kaçmak gerekiyor. Bu, Family Feud'ün (Türkiye'de *Ailece Yarışıyoruz*) tam tersi.
- **Zaman baskısı:** 25 saniye; düşünüp kaçış yolu aramaya yetecek ama rahatlatmayacak kadar.
- **Gösterişli geri bildirim:** derinlik animasyonu, emoji basamaklar, "Too Clever" palyaçosu.
- **Konuşma yaratıyor:** "Ben X dedim 100 aldım" → oyuncular cevaplarını tartışıyor.

## 6. Zayıf noktalar (bizim fırsatlarımız)

| Sorun | Kanıt | Türkçe sürümde çözüm |
| --- | --- | --- |
| Garip otomatik düzeltme eşleşmeleri | Resmi SSS, Reddit | Eşleşen cevabı **her zaman** göster; kısa kelimelerde bulanık eşleşmeyi kapat; belirsiz eşleşmeyi reddet |
| Geçerli cevap listede yok | SSS: "kaynağı kaçırdım" | "Bu cevap listede olmalı" bildirim butonu (yerel kayıt + GitHub issue linki) |
| Arşiv/paketler ücretli | 5 $ | Arşiv ve pratik modu ücretsiz |
| ABD merkezli sorular | Örn. "100+ IMDb oyu", ABD markaları | Tamamen Türkiye'ye özgü sorular |
| Sıfırlanma New York saatinde | `America/New_York` | Gece yarısı **Europe/Istanbul** |
| Türkçe karakter yok | İngilizce | `İ/ı`, `ş`, `ğ`… doğru küçük harf; Türkçe klavyesi olmayanlar için `s`=`ş` vb. eşdeğerlik |
| Cevaplar oyun sonunda gizli | Üçüncü parti "answers today" siteleri türedi | Oyun bitince her sorunun basamak örneklerini ve mücevheri gösteren "Cevaplar" ekranı |
| Sayfa yenilenince ne olur belirsiz | — | Dalış durumu kaydedilir; yarıda kalan soru süre dolmuş sayılır (hile önleme) |

## 7. Türkçeye özgü teknik zorluklar

1. **Büyük/küçük harf:** `"I".toLowerCase()` → `"i"` (yanlış, Türkçede `ı`); `"İ".toLowerCase()` → `"i̇"` (birleştirici nokta artığı). `toLocaleLowerCase("tr")` kullanılmalı, ardından karşılaştırma için katlama (folding) yapılmalı.
2. **Klavye:** Birçok kişi telefonda/PC'de Türkçe karakter kullanmadan yazar (`sanliurfa`, `cig kofte`). Katlama: `ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u, â→a, î→i, û→u`.
3. **Ekler ve kesme işareti:** `İstanbul'da`, `Ankara'nın` → kesme işaretinden sonrası atılır. Kesmesiz ekler (`kediler`) için çoğul `-lar/-ler` toleransı.
4. **Yazım varyantları:** `Kayseri mantısı` / `mantı`, `Çiğ köfte` / `çiğköfte`, `Afyonkarahisar` / `Afyon` → alias listesiyle ve boşluk-bağımsız karşılaştırmayla çözülür.

## 8. Rakipler / benzerler

- Klonlar: krillion.cc, krillion.me, krillion.to, krillion.run (çoğu SEO odaklı rehber + pratik modu).
- Benzer mekanikler: RNGdle, fermi.gg, TimeGuessr, RareFind (coğrafya), Crowdict, Noillirk.
- Türkiye'de bilinen bir yerel muadil bulunamadı (Kasım 2026 araması) → pazar boş.

## Kaynaklar

- https://krillion.io/ ve https://krillion.io/faq (resmi)
- https://www.fastcompany.com/91647974/ (Fast Company, 24.11.2026)
- https://krillion.run/how-to-play/ , https://krillion.run/tiers/ (prod JS sabitleri)
- https://nisu.io/guides/krillion/ (modlar, "too clever", otomatik düzeltme)
