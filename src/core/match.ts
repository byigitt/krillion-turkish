import type { Answer } from "../data/types.ts";
import { foldKey, foldWords, looseKey, stripPlural } from "./normalize.ts";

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

/** Tekil eşleşen cevap; birden fazla farklı cevaba giden anahtar belirsizdir (null). */
function addUnique(map: Map<string, Answer | null>, key: string, answer: Answer): void {
  if (!key) return;
  const prev = map.get(key);
  map.set(key, prev === undefined || prev === answer ? answer : null);
}

export class AnswerIndex {
  private readonly byKey = new Map<string, Answer>();
  /** Tamlama eki/ünsüz yumuşaması atılmış anahtarlar ("adana kebabı" → "adanakebap"). */
  private readonly byLoose = new Map<string, Answer | null>();
  /** Çok kelimeli adların tek kelimeleri: soyadı ("aksu" → Sezen Aksu), "mercimek" → Mercimek çorbası. */
  private readonly byToken = new Map<string, Answer | null>();

  constructor(answers: readonly Answer[]) {
    for (const answer of answers) {
      for (const label of [answer.name, ...(answer.aliases ?? [])]) {
        const key = foldKey(label);
        if (key) this.byKey.set(key, answer);
        addUnique(this.byLoose, looseKey(label), answer);
        const words = foldWords(label);
        if (words.length > 1) for (const w of words) if (w.length >= 4) addUnique(this.byToken, w, answer);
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

    const loose = this.byLoose.get(looseKey(input));
    if (loose) return { answer: loose, exact: false };

    // Tek kelimelik girdi, tek bir cevabın adındaki bir kelimeyse (ör. sadece soyadı). Başka bir cevabın tam adı olamaz:
    // o durumda yukarıdaki tam eşleşme zaten kazanırdı.
    if (foldWords(input).length === 1) {
      const token = this.byToken.get(key) ?? (singular ? this.byToken.get(singular) : undefined);
      if (token) return { answer: token, exact: false };
    }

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
