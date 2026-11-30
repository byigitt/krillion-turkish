# Hamsilyon 🐟

**Canlı:** https://hamsilyon.bayburt.lu

Günlük, nadir cevap bilgi oyunu. [Krillion](https://krillion.io)'dan esinlenen Türkiye sürümü.

- Günde 7 soru, herkes için aynı.
- Her soruda 25 saniye. Listede olmayan cevapta süre bitene kadar tekrar dene.
- Cevap ne kadar az akla gelirse o kadar derine dalarsın. Bariz cevaplar yüzeyde kalır.
- Her soruda tek bir **hamsilyonda bir** cevap var.

## Dokümanlar

- [Araştırma: orijinal oyun nasıl çalışıyor](docs/01-arastirma.md)
- [Tasarım: Türkiye sürümü, yerelleştirme ve iyileştirmeler](docs/02-tasarim.md)

## Geliştirme

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # eşleştirme, program, kayıt testleri
pnpm build      # içerik doğrulama + tip kontrolü + dist/
```

Statik site: `Dockerfile` Vite çıktısını nginx ile sunar. Dokploy'da `hamsilyon` projesi, `hamsilyon-web` uygulaması; `main`'e her push otomatik deploy eder.

## Soru eklemek

1. `src/data/packs/<paket>.json` içine soru ekle (şema: [tasarım dokümanı](docs/02-tasarim.md#i̇çerik-şeması)).
2. `pnpm validate` — her soruda tam bir 🌟 hamsilyon, çakışan alias yok.
3. `pnpm schedule` — yeni soruları programın sonuna ekler; var olan günler değişmez.

Eksik cevap bildirimleri `eksik-cevap` etiketli issue olarak gelir.
