import type { Answer } from "../data/types.ts";
import { foldKey, stripPlural } from "./normalize.ts";

export interface Match {
  answer: Answer;
  /** Girdi bir ad/alias ile birebir (katlanmış) eşleşmediyse false. */
  exact: boolean;
}

/** Harf sayısına göre izin verilen yazım hatası: kısa kelimede bulanık eşleşme yok. */
export function maxTypos(keyLength: number): number {
  if (keyLength <= 4) return 0;
  if (keyLength <= 7) return 1;
  return 2;
}

/** Optimal string alignment (Damerau–Levenshtein, bitişik yer değiştirme dahil); `limit` aşılınca erken çıkar. */
export function osaDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    const row = new Array<number>(b.length + 1);
    row[0] = i;
    rows.push(row);
  }
  for (let j = 0; j <= b.length; j++) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    const row = rows[i]!;
    const prev = rows[i - 1]!;
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, rows[i - 2]![j - 2]! + 1);
      row[j] = d;
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > limit) return limit + 1;
  }
  return rows[a.length]![b.length]!;
}

export class AnswerIndex {
  private readonly byKey = new Map<string, Answer>();

  constructor(answers: readonly Answer[]) {
    for (const answer of answers) {
      for (const label of [answer.name, ...(answer.aliases ?? [])]) {
        const key = foldKey(label);
        if (key) this.byKey.set(key, answer);
      }
    }
  }

  match(input: string): Match | null {
    const key = foldKey(input);
    if (!key) return null;

    const exact = this.byKey.get(key);
    if (exact) return { answer: exact, exact: true };

    const singular = stripPlural(key);
    const fromPlural = singular ? this.byKey.get(singular) : undefined;
    if (fromPlural) return { answer: fromPlural, exact: false };

    // Bulanık eşleşme: en yakın tek bir cevap varsa kabul; eşit uzaklıkta iki farklı cevap varsa reddet.
    const limit = maxTypos(key.length);
    if (limit === 0) return null;
    let best = limit + 1;
    let winners = new Set<Answer>();
    for (const [candidate, answer] of this.byKey) {
      if (maxTypos(candidate.length) === 0) continue;
      const d = osaDistance(key, candidate, Math.min(best, limit));
      if (d < best) {
        best = d;
        winners = new Set([answer]);
      } else if (d === best && d <= limit) {
        winners.add(answer);
      }
    }
    if (best > limit || winners.size !== 1) return null;
    const [answer] = winners;
    return { answer: answer!, exact: false };
  }
}
