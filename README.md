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

Dokploy `hamsilyon` projesi: `hamsilyon-web` (`Dockerfile`, nginx ile statik site), `hamsilyon-api` (`server/Dockerfile`, Bun, `/api` yolu), `hamsilyon-db` (Postgres), `umami` (site analitiği, umami.bayburt.lu). `main`'e her push web ve API'yi otomatik deploy eder. Yerelde API için `DATABASE_URL=... pnpm server`.

## Soru eklemek

1. `src/data/packs/<paket>.json` içine soru ekle (şema: [tasarım dokümanı](docs/02-tasarim.md#i̇çerik-şeması)).
2. `pnpm validate` — her soruda tam bir 🌟 hamsilyon, çakışan alias yok.
3. `pnpm schedule` — yeni soruları programın sonuna ekler; var olan günler değişmez.

Eksik cevaplar iki yoldan gelir:

- Oyundaki "bu cevap kabul edilmeliydi" linki → hazır doldurulmuş GitHub issue (`eksik-cevap` etiketi).
- Listede bulunamayan her girdi anonim olarak `misses` tablosuna yazılır. En sık reddedilenleri görmek için:

```sh
ssh dokploy-ssh 'docker exec -i $(docker ps -q -f name=hamsilyon-db | head -1) psql -U hamsilyon -d hamsilyon' <<'SQL'
SELECT prompt_id, input_key, count(*) FROM misses
WHERE created_at > now() - interval '7 days'
GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 50;
SQL
```

## Notlar

- Cevap listeleri tarayıcıya gitmez (Krillion gibi): oyun soruları `GET /api/days/:dive` ile cevapsız alır, her cevabı `POST /api/check` ile sunucuda kontrol ettirir, cevap listeleri ancak dalış bitince `GET /api/answers` ile açılır (bugünün soruları sadece bugünü gönderen oyuncuya). Yerelde oynamak için API ve veritabanı gerekir: `DATABASE_URL=... pnpm server` + `pnpm dev` (Vite `/api`'yi 3000'e yönlendirir).
- API hız sınırları (IP başına): okuma 120/dk, dalış gönderimi 10/saat, cevap kontrolü 150/10 dk.
