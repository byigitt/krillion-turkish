import type { Answer } from "../data/types.ts";
import { foldKey, foldWords, looseKey, stripPlural } from "./normalize.ts";
import { TIER_BY_ID } from "./scoring.ts";

export interface Match {
  answer: Answer;
  /** Girdi bir ad/alias ile birebir (katlanmış) eşleşmediyse false. */
  exact: boolean;
}

/**
 * Harf sayısına göre izin verilen yazım hatası. Kısa kelimede yok: "dinar"/"çınar", "sabun"/"sabin" gibi
 * gerçek ama farklı kelimeler birbirine düzeltilmesin.
 */
export function maxTypos(keyLength: number): number {
  if (keyLength <= 5) return 0;
  if (keyLength <= 9) return 1;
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

/** Bir cevap etiketinin anlamlı kelimeleri (gevşek biçimde). */
type WordSet = ReadonlySet<string>;

export class AnswerIndex {
  private readonly byKey = new Map<string, Answer>();
  /** Tamlama eki/ünsüz yumuşaması atılmış anahtarlar ("adana kebabı" → "adanakebap"). */
  private readonly byLoose = new Map<string, Answer | null>();
  /** Her etiketin tüm kelimeleri (gevşek biçimde); en az bir ayırt edici kelimesi olan etiketler. */
  private readonly labels: { answer: Answer; words: WordSet }[] = [];
  /** Bu soruda pek çok cevapta geçen sınıf kelimeleri ("milli", "park", "gol", "corba"): ayırt edici değil. */
  private readonly generic = new Set<string>();

  constructor(answers: readonly Answer[]) {
    const freq = new Map<string, number>();
    const raw: { answer: Answer; words: string[] }[] = [];
    for (const answer of answers) {
      const seen = new Set<string>();
      for (const label of [answer.name, ...(answer.aliases ?? [])]) {
        const key = foldKey(label);
        if (key) this.byKey.set(key, answer);
        addUnique(this.byLoose, looseKey(label), answer);
        // "Nogaylar" / "Çuvaşlar" gibi çoğul adlar tekil yazılınca da bulunsun.
        const singular = key ? stripPlural(key) : null;
        if (singular) addUnique(this.byLoose, singular, answer);
        const words = foldWords(label).map(looseKey);
        raw.push({ answer, words });
        for (const w of words) seen.add(w);
      }
      for (const w of seen) freq.set(w, (freq.get(w) ?? 0) + 1);
    }
    for (const [w, n] of freq) if (n >= 3) this.generic.add(w);
    for (const { answer, words } of raw) {
      if (words.some((w) => w.length >= 3 && !this.generic.has(w))) this.labels.push({ answer, words: new Set(words) });
    }
  }

  /**
   * Kelime düzeyinde eşleşme. Girdide en az bir ayırt edici (sınıf kelimesi olmayan) kelime gerekir.
   * - girdinin tüm kelimeleri tek bir cevabın kelimeleri arasında ("aksu" → Sezen Aksu, "Göreme Milli Parkı" → Göreme Tarihi Milli Parkı;
   *   "köz biber" → Köz patlıcan OLMAZ, çünkü "biber" o cevapta yok)
   * - olmazsa sondaki tamlama ekli sınıf kelimesi atılarak aynısı ("Sakarya Nehri" → Sakarya, "Uludağ Dağı" → Uludağ;
   *   eksiz "köz biber" → Köz patlıcan OLMAZ)
   * - yoksa tek bir cevabın tüm kelimeleri girdide geçiyor ("Malatya kayısısı" → Kayısı)
   */
  private matchWords(input: string): Answer | null {
    const raw = foldWords(input);
    const words = raw.map(looseKey);
    if (!words.some((w) => w.length >= 3 && !this.generic.has(w))) return null;

    const last = raw.at(-1)!;
    const suffixed = looseKey(last) !== last || /[iu]$/.test(last); // "nehri", "dağı" (kısa olduğu için looseKey soymaz)
    const classSuffix = words.length >= 2 && this.generic.has(words.at(-1)!) && suffixed;
    const subset = this.matchSubset(words) ?? (classSuffix ? this.matchSubset(words.slice(0, -1)) : undefined);
    if (subset !== undefined) return subset;

    // Ters yön: tek kelimelik bir cevap, iki kelimelik girdinin son (baş) kelimesi:
    // "Malatya kayısısı" → Kayısı, "Horoz fasulyesi" → Fasulye. "Bulgurlu madımak" → Bulgur ya da
    // "Türkiye Sınai Kalkınma Bankası" → Türkiye OLMAZ (baş kelime başka).
    if (words.length !== 2) return null;
    const head = words[1]!;
    let found: Answer | null = null;
    for (const { answer, words: set } of this.labels) {
      if (set.size !== 1 || !set.has(head) || head.length < 4 || this.generic.has(head)) continue;
      if (found && found !== answer) return null;
      found = answer;
    }
    return found;
  }

  /**
   * Girdinin tüm kelimelerini içeren cevaplar. Birden çok cevaba uyuyorsa ("barış" → Barış Manço / Barış Akarsu):
   * en az fazladan kelimesi olan, o da eşitse en yaygın (en düşük puanlı) cevap; oyuncu onay adımında düzeltebilir.
   * Hiç aday yoksa undefined, eşitlikte null (reddet).
   */
  private matchSubset(words: readonly string[]): Answer | null | undefined {
    const best = new Map<Answer, number>();
    for (const { answer, words: set } of this.labels) {
      if (!words.every((w) => set.has(w))) continue;
      best.set(answer, Math.min(best.get(answer) ?? Infinity, set.size));
    }
    if (!best.size) return undefined;
    const ranked = [...best].sort((a, b) => a[1] - b[1] || TIER_BY_ID[a[0].tier].points - TIER_BY_ID[b[0].tier].points);
    const [first, second] = ranked;
    const tied = second && second[1] === first![1] && TIER_BY_ID[second[0].tier].points === TIER_BY_ID[first![0].tier].points;
    return tied ? null : first![0];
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

    // Önce tüm girdinin yazım hatası düzeltmesi ("Kuezy Kore" → Kuzey Kore), sonra kelime düzeyi;
    // aksi halde tek bir kelime ("Kore", "Sudan") yanlış cevaba çekebilir.
    const fuzzy = this.matchTypo(key);
    if (fuzzy) return { answer: fuzzy, exact: false };

    const byWords = this.matchWords(input);
    return byWords ? { answer: byWords, exact: false } : null;
  }

  /** Bulanık eşleşme: en yakın tek bir cevap varsa o; eşit uzaklıkta iki farklı cevap varsa yok. */
  private matchTypo(key: string): Answer | null {
    const limit = maxTypos(key.length);
    if (limit === 0) return null;
    let best = limit + 1;
    let winners = new Set<Answer>();
    for (const [candidate, answer] of this.byKey) {
      // İnsanlar ilk harfi nadiren yanlış yazar; "kanada" → "canada", "dinar" → "çınar" gibi atlamaları keser.
      if (maxTypos(candidate.length) === 0 || candidate[0] !== key[0]) continue;
      const d = osaDistance(key, candidate, Math.min(best, limit));
      if (d < best) {
        best = d;
        winners = new Set([answer]);
      } else if (d === best && d <= limit) {
        winners.add(answer);
      }
    }
    if (best > limit || winners.size !== 1) return null;
    return [...winners][0]!;
  }
}
