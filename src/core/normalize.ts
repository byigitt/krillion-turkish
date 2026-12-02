/** NFD, ç/ğ/ö/ş/ü/â/î/û'yu taban harf + birleştirici işarete böler (işaret sonra atılır); ı ayrışmaz. */
const DOTLESS_I = "ı";

const ROMAN = /^(x{0,3})(ix|iv|v?i{0,3})$/;
const ROMAN_VALUE: Record<string, number> = { i: 1, v: 5, x: 10 };

/** "iv" → "4" (I–XXXIX). Padişah/papa sıra adları için: "IV. Murad" = "4. Murat". */
function romanToArabic(word: string): string {
  if (!word || !ROMAN.test(word)) return word;
  let total = 0;
  for (let i = 0; i < word.length; i++) {
    const v = ROMAN_VALUE[word[i]!]!;
    total += v < (ROMAN_VALUE[word[i + 1] ?? ""] ?? 0) ? -v : v;
  }
  return String(total);
}

/** Kelime kelime katlama: Türkçe küçük harf, kesmeden sonraki ek atılır, Türkçe harfler/aksanlar tabana iner, Roma rakamı sayıya döner. */
export function foldWords(input: string): string[] {
  const words: string[] = [];
  for (const word of input.trim().toLocaleLowerCase("tr").split(/\s+/)) {
    // "Ankara'da", "Ankara’nın" → "ankara": kesmeden sonrası Türkçe ek. Ama "O'Neal", "D'Artagnan" gibi
    // 1–2 harfli başlı adlarda kesme adın parçasıdır, birleştirilir.
    const [head = "", ...tail] = word.split(/['’`´]/);
    const stem = head.length <= 2 && tail.length ? head + tail.join("") : head;
    let out = "";
    for (const ch of stem.normalize("NFD")) {
      const folded = ch === DOTLESS_I ? "i" : ch;
      if (/[a-z0-9]/.test(folded)) out += folded;
    }
    out = romanToArabic(out);
    if (out) words.push(out);
  }
  return words;
}

/**
 * Karşılaştırma anahtarı: katlanmış kelimeler boşluksuz birleşir,
 * böylece "çiğ köfte" = "çiğköfte" = "cig kofte".
 */
export function foldKey(input: string): string {
  return foldWords(input).join("");
}

/** Yaygın çoğul eki (-lar/-ler) atılmış anahtar; tam eşleşme yoksa ikinci şans. */
export function stripPlural(key: string): string | null {
  if (key.length > 5 && (key.endsWith("lar") || key.endsWith("ler"))) return key.slice(0, -3);
  return null;
}

const DEVOICE: Record<string, string> = { b: "p", d: "t", g: "k" };

/**
 * Gevşek anahtar: son kelimedeki çoğul, -lı/-lu (Yunanlı), tamlama/iyelik eki ve ünsüz yumuşaması atılır.
 * "Adana kebabı" = "adana kebap", "Kayseri mantısı" = "kayseri mantı", "mercimek çorbası" = "mercimek çorba",
 * "Yunanlılar" = "Yunanlı" = "Yunan".
 * Kök de "-sı/-ı" ile bitebildiği için ("kayısı" / "kayısısı") sabit noktaya kadar soyulur; iki taraf aynı dönüşümden geçer.
 */
export function looseKey(input: string): string {
  const words = foldWords(input);
  let last = words.pop() ?? "";
  if (last.length > 5 && /l[ae]r$/.test(last)) last = last.slice(0, -3);
  if (last.length > 5 && /l[iu]$/.test(last)) last = last.slice(0, -2);
  for (;;) {
    if (last.length >= 5 && /s[iu]$/.test(last)) last = last.slice(0, -2);
    else if (last.length >= 5 && /[^aeiou][iu]$/.test(last)) last = last.slice(0, -1);
    else break;
  }
  // Son ünsüz sertleşmesi her kelimede: "Mehmed" = "Mehmet", "kebab" = "kebap".
  return [...words, last].map((w) => w.slice(0, -1) + (DEVOICE[w.at(-1) ?? ""] ?? w.at(-1) ?? "")).join("");
}
