import type { PromptWithPack } from "../data/types.ts";
import { ROUNDS, TIER_BY_ID } from "./scoring.ts";

/** İstemci ↔ sunucu sözleşmesi: günlük dalış bitince gönderilen anonim sonuç. */
export interface Pick {
  promptId: string;
  /** Kabul edilen cevabın resmi adı; kaçırılan soruda null. */
  answerName: string | null;
  points: number;
}

export interface Submission {
  playerId: string;
  picks: Pick[];
}

export interface DiveStats {
  players: number;
  /** skor → oyuncu sayısı */
  scores: Record<string, number>;
  /** soru id → cevap adı → seçen oyuncu sayısı */
  counts: Record<string, Record<string, number>>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sunucu tarafı doğrulama: soru seti o günün programıyla, cevaplar listeyle, puanlar basamakla tutarlı olmalı.
 * Hata metni ya da temizlenmiş gönderim döner.
 */
export function validateSubmission(body: unknown, prompts: readonly PromptWithPack[]): string | Submission {
  if (typeof body !== "object" || body === null) return "gövde nesne olmalı";
  const { playerId, picks } = body as Partial<Submission>;
  if (typeof playerId !== "string" || !isPlayerId(playerId)) return "playerId geçersiz";
  if (!Array.isArray(picks) || picks.length !== ROUNDS || prompts.length !== ROUNDS) return `tam ${ROUNDS} cevap gerekli`;
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const clean: Pick[] = [];
  for (const pick of picks as unknown[]) {
    const { promptId, answerName, points } = (pick ?? {}) as Partial<Pick>;
    const prompt = typeof promptId === "string" ? byId.get(promptId) : undefined;
    if (!prompt || seen.has(prompt.id)) return `soru geçersiz: ${String(promptId)}`;
    seen.add(prompt.id);
    if (answerName === null) {
      if (points !== 0) return "kaçan soruda puan 0 olmalı";
      clean.push({ promptId: prompt.id, answerName: null, points: 0 });
      continue;
    }
    const answer = prompt.answers.find((a) => a.name === answerName);
    if (!answer) return `cevap listede yok: ${String(answerName)}`;
    if (points !== TIER_BY_ID[answer.tier].points) return "puan basamakla uyuşmuyor";
    clean.push({ promptId: prompt.id, answerName: answer.name, points });
  }
  return { playerId: playerId.toLowerCase(), picks: clean };
}

export interface CrowdView {
  /** Kendisi hariç oyuncu sayısı. */
  others: number;
  /** Kendisinden düşük skor alanların oranı (0..1); başka oyuncu yoksa null. */
  betterThan: number | null;
  /** soru id → kendisi hariç aynı cevabı seçen sayısı */
  sameAnswer: Record<string, number>;
}

/**
 * Oyuncunun gözünden istatistik. `included`: oyuncunun kendi sonucu `stats` içinde sayılmış mı
 * (günlük dalışta evet; arşivde gönderilmediği için hayır).
 */
export function crowdView(stats: DiveStats, picks: readonly Pick[], included: boolean): CrowdView {
  const me = picks.reduce((s, p) => s + p.points, 0);
  const self = included ? 1 : 0;
  const others = Math.max(0, stats.players - self);
  let lower = 0;
  for (const [score, n] of Object.entries(stats.scores)) if (Number(score) < me) lower += n;
  const sameAnswer: Record<string, number> = {};
  for (const p of picks) {
    if (p.answerName === null) continue;
    sameAnswer[p.promptId] = Math.max(0, (stats.counts[p.promptId]?.[p.answerName] ?? 0) - self);
  }
  return { others, betterThan: others ? lower / others : null, sameAnswer };
}

export function isPlayerId(value: string): boolean {
  return UUID_RE.test(value);
}
