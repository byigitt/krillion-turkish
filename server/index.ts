import { SQL, type Server } from "bun";
import { type DiveStats, validateSubmission } from "../src/core/crowd.ts";
import { foldKey } from "../src/core/normalize.ts";
import { diveNumber, pickFreshDay, promptsForDive } from "../src/core/schedule.ts";
import { loadPool, loadSchedule } from "../src/data/load-fs.ts";
import { RateLimiter, clientIp } from "./rate-limit.ts";

const POOL = loadPool();
const SCHEDULE = loadSchedule();
const db = new SQL(process.env.DATABASE_URL!);

await db`
  CREATE TABLE IF NOT EXISTS plays (
    dive int NOT NULL,
    player_id uuid NOT NULL,
    score int NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (dive, player_id)
  )`;
await db`
  CREATE TABLE IF NOT EXISTS picks (
    dive int NOT NULL,
    player_id uuid NOT NULL,
    prompt_id text NOT NULL,
    answer text,
    points int NOT NULL,
    PRIMARY KEY (dive, player_id, prompt_id)
  )`;
await db`CREATE INDEX IF NOT EXISTS picks_dive_prompt_answer ON picks (dive, prompt_id, answer)`;
await db`
  CREATE TABLE IF NOT EXISTS misses (
    id bigserial PRIMARY KEY,
    prompt_id text NOT NULL,
    input_key text NOT NULL,
    input text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
await db`CREATE INDEX IF NOT EXISTS misses_prompt_key ON misses (prompt_id, input_key)`;
// Bir günün soruları ilk istendiğinde sabitlenir; sonradan içerik eklense de geçmiş günler değişmez.
await db`
  CREATE TABLE IF NOT EXISTS days (
    dive int PRIMARY KEY,
    prompt_ids text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

const POOL_BY_ID = new Map(POOL.map((p) => [p.id, p]));

/**
 * Dalışın 7 sorusu. Program dosyasında varsa oradan (silinmiş soru yedekle tamamlanır), yoksa tazelik sırasıyla
 * üretilir: önce önceki tüm günler sırayla sabitlenir ki "son sorulma" bilgisi eksiksiz olsun.
 */
async function dayPrompts(dive: number): Promise<string[]> {
  const rows = (await db`SELECT dive, prompt_ids FROM days WHERE dive <= ${dive} ORDER BY dive`) as { dive: number; prompt_ids: string }[];
  const known = new Map(rows.map((r) => [r.dive, JSON.parse(r.prompt_ids) as string[]]));
  const lastUsed = new Map<string, number>();
  for (let d = 1; d <= dive; d++) {
    let ids = known.get(d);
    if (!ids) {
      ids = (d <= SCHEDULE.length ? promptsForDive(d, POOL, SCHEDULE) : pickFreshDay(d, POOL, lastUsed)).map((p) => p.id);
      await db`INSERT INTO days (dive, prompt_ids) VALUES (${d}, ${JSON.stringify(ids)}) ON CONFLICT DO NOTHING`;
      // Eşzamanlı istekte diğer istek önce yazdıysa onunki geçerli.
      const [saved] = (await db`SELECT prompt_ids FROM days WHERE dive = ${d}`) as { prompt_ids: string }[];
      ids = JSON.parse(saved!.prompt_ids) as string[];
    }
    for (const id of ids) lastUsed.set(id, d);
    if (d === dive) return ids;
  }
  return [];
}

async function stats(dive: number): Promise<DiveStats> {
  const [scoreRows, countRows] = await Promise.all([
    db`SELECT score, count(*)::int AS n FROM plays WHERE dive = ${dive} GROUP BY score`,
    db`SELECT prompt_id, answer, count(*)::int AS n FROM picks WHERE dive = ${dive} AND answer IS NOT NULL GROUP BY prompt_id, answer`,
  ]);
  const scores: Record<string, number> = {};
  let players = 0;
  for (const r of scoreRows as { score: number; n: number }[]) {
    scores[r.score] = r.n;
    players += r.n;
  }
  const counts: Record<string, Record<string, number>> = {};
  for (const r of countRows as { prompt_id: string; answer: string; n: number }[]) {
    (counts[r.prompt_id] ??= {})[r.answer] = r.n;
  }
  return { players, scores, counts };
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Geçmiş ya da bugünkü dalış; gelecek dalışlar kabul edilmez. */
function parseDive(raw: string): number | null {
  const dive = Number(raw);
  return Number.isInteger(dive) && dive >= 1 && dive <= diveNumber(new Date()) ? dive : null;
}

const LIMITS = {
  read: new RateLimiter(120, 60_000),
  // Aynı ağdaki aile/arkadaş grubu sığsın, toplu sahte gönderim sığmasın.
  submit: new RateLimiter(10, 60 * 60_000),
  miss: new RateLimiter(60, 10 * 60_000),
};
setInterval(() => Object.values(LIMITS).forEach((l) => l.sweep()), 5 * 60_000);

function limited(rule: keyof typeof LIMITS, req: Request, srv: Server<undefined>): Response | null {
  const wait = LIMITS[rule].take(`${rule}:${clientIp(req, srv.requestIP(req)?.address)}`);
  return wait ? Response.json({ error: "çok fazla istek" }, { status: 429, headers: { "Retry-After": String(wait) } }) : null;
}

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  maxRequestBodySize: 16 * 1024,
  routes: {
    "/api/health": () => json({ ok: true }),
    // Günün soruları (sadece kimlikler; içerik /prompts/<id>.json). Bugün ve geçmiş, gelecek yok.
    "/api/days/:dive": {
      GET: async (req, srv) => {
        const blocked = limited("read", req, srv);
        if (blocked) return blocked;
        const dive = parseDive(req.params.dive);
        return dive ? json({ dive, promptIds: await dayPrompts(dive) }) : json({ error: "dalış geçersiz" }, 404);
      },
    },
    "/api/dives/:dive": {
      GET: async (req, srv) => {
        const blocked = limited("read", req, srv);
        if (blocked) return blocked;
        const dive = parseDive(req.params.dive);
        return dive ? json(await stats(dive)) : json({ error: "dalış geçersiz" }, 404);
      },
      POST: async (req, srv) => {
        const dive = parseDive(req.params.dive);
        if (!dive) return json({ error: "dalış geçersiz" }, 404);
        // Sadece günlük dalış sayılır: arşivden geçmiş güne gönderim yok.
        if (dive !== diveNumber(new Date())) return json({ error: "sadece bugünün dalışı gönderilebilir" }, 409);
        const blocked = limited("submit", req, srv);
        if (blocked) return blocked;
        const body = await req.json().catch(() => null);
        const prompts = (await dayPrompts(dive)).flatMap((id) => POOL_BY_ID.get(id) ?? []);
        const sub = validateSubmission(body, prompts);
        if (typeof sub === "string") return json({ error: sub }, 400);
        const score = sub.picks.reduce((s, p) => s + p.points, 0);
        await db.begin(async (tx) => {
          const inserted = await tx`
            INSERT INTO plays (dive, player_id, score) VALUES (${dive}, ${sub.playerId}, ${score})
            ON CONFLICT DO NOTHING RETURNING 1`;
          // Aynı oyuncu ikinci kez gönderirse ilk sonuç geçerli kalır.
          if (!inserted.length) return;
          for (const p of sub.picks) {
            await tx`INSERT INTO picks (dive, player_id, prompt_id, answer, points)
              VALUES (${dive}, ${sub.playerId}, ${p.promptId}, ${p.answerName}, ${p.points})`;
          }
        });
        return json(await stats(dive));
      },
    },
    // Listede bulunamayan girdiler: cevap listelerini büyütmek için toplanır (anonim, sadece metin).
    "/api/misses": {
      POST: async (req, srv) => {
        const blocked = limited("miss", req, srv);
        if (blocked) return blocked;
        const body = (await req.json().catch(() => null)) as { promptId?: unknown; input?: unknown } | null;
        const promptId = typeof body?.promptId === "string" ? body.promptId : "";
        const input = typeof body?.input === "string" ? body.input.trim().slice(0, 100) : "";
        const key = foldKey(input);
        if (!POOL_BY_ID.has(promptId) || !key) return json({ error: "geçersiz" }, 400);
        await db`INSERT INTO misses (prompt_id, input_key, input) VALUES (${promptId}, ${key}, ${input})`;
        return new Response(null, { status: 204 });
      },
    },
  },
  fetch: () => json({ error: "bulunamadı" }, 404),
});

console.log(`hamsilyon-api ${server.url}`);
