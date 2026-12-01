import { SQL } from "bun";
import { type DiveStats, validateSubmission } from "../src/core/crowd.ts";
import { diveNumber, promptsForDive } from "../src/core/schedule.ts";
import { loadPool, loadSchedule } from "../src/data/load-fs.ts";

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

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  maxRequestBodySize: 16 * 1024,
  routes: {
    "/api/health": () => json({ ok: true }),
    "/api/dives/:dive": {
      GET: async (req) => {
        const dive = parseDive(req.params.dive);
        return dive ? json(await stats(dive)) : json({ error: "dalış geçersiz" }, 404);
      },
      POST: async (req) => {
        const dive = parseDive(req.params.dive);
        if (!dive) return json({ error: "dalış geçersiz" }, 404);
        // Sadece günlük dalış sayılır: arşivden geçmiş güne gönderim yok.
        if (dive !== diveNumber(new Date())) return json({ error: "sadece bugünün dalışı gönderilebilir" }, 409);
        const body = await req.json().catch(() => null);
        const sub = validateSubmission(body, promptsForDive(dive, POOL, SCHEDULE));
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
  },
  fetch: () => json({ error: "bulunamadı" }, 404),
});

console.log(`hamsilyon-api ${server.url}`);
