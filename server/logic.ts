import type { AnswerIndex } from "../src/core/match.ts";
import { TIER_BY_ID } from "../src/core/scoring.ts";
import type { CheckResult, PromptWithPack, PublicPrompt } from "../src/data/types.ts";

/**
 * Cevap kontrolü sunucuda (Krillion'daki /api/submit gibi): cevap listesi tarayıcıya hiç gitmez.
 * Tam eşleşme hemen kabul; yazım hatası/eksik kelimeyle eşleşme önce öneri döner, oyuncu aynı girdiyi
 * `accept` ile tekrar gönderirse kabul edilir.
 */
export function checkAnswer(index: AnswerIndex, input: string, accept: boolean): CheckResult {
  const match = index.match(input);
  if (!match) return { result: "miss" };
  if (!match.exact && !accept) return { result: "suggest", name: match.answer.name };
  const tier = match.answer.tier;
  return { result: "match", name: match.answer.name, tier, points: TIER_BY_ID[tier].points };
}

/** Tarayıcıya giden hali: cevaplar yok. */
export function publicPrompt({ id, pack, text, hint }: PromptWithPack): PublicPrompt {
  return hint ? { id, pack, text, hint } : { id, pack, text };
}

export interface DayHistory {
  /** Bugünden önceki günlerde sorulmuş sorular. */
  past: ReadonlySet<string>;
  /** Bugünün soruları. */
  today: ReadonlySet<string>;
}

/**
 * Cevap listesi gösterilebilir mi: geçmiş bir günde sorulmuş ve bugünün setinde olmayan sorular herkese açık;
 * bugünün soruları sadece bugünü gönderen oyuncuya (önceden bakıp oynamak olmasın).
 * Hiç sorulmamış (gelecekte gelecek) sorular asla açılmaz.
 */
export function canReveal(id: string, history: DayHistory, submittedToday: boolean): boolean {
  if (history.today.has(id)) return submittedToday;
  return history.past.has(id);
}

/** Kontrol edilebilir sorular: bugüne kadar sorulmuş olanlar (günlük, arşiv ve pratik bunlardan oluşur). */
export function canCheck(id: string, history: DayHistory): boolean {
  return history.today.has(id) || history.past.has(id);
}
