/** NFD, ç/ğ/ö/ş/ü/â/î/û'yu taban harf + birleştirici işarete böler (işaret sonra atılır); ı ayrışmaz. */
const DOTLESS_I = "ı";

/** Kelime kelime katlama: Türkçe küçük harf, kesmeden sonraki ek atılır, Türkçe harfler/aksanlar tabana iner. */
export function foldWords(input: string): string[] {
  const words: string[] = [];
  for (const word of input.trim().toLocaleLowerCase("tr").split(/\s+/)) {
    // "Ankara'da", "Ankara’nın" → "ankara". Tek tırnak/kesme işaretinden sonrası ek kabul edilir.
    const stem = word.split(/['’`´]/)[0] ?? "";
    let out = "";
    for (const ch of stem.normalize("NFD")) {
      const folded = ch === DOTLESS_I ? "i" : ch;
      if (/[a-z0-9]/.test(folded)) out += folded;
    }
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
 * Gevşek anahtar: son kelimedeki tamlama/iyelik eki ve ünsüz yumuşaması atılır.
 * "Adana kebabı" = "adana kebap", "Kayseri mantısı" = "kayseri mantı", "mercimek çorbası" = "mercimek çorba".
 * Kök de "-sı/-ı" ile bitebildiği için ("kayısı" / "kayısısı") sabit noktaya kadar soyulur; iki taraf aynı dönüşümden geçer.
 */
export function looseKey(input: string): string {
  const words = foldWords(input);
  let last = words.pop() ?? "";
  for (;;) {
    if (last.length >= 5 && /s[iu]$/.test(last)) last = last.slice(0, -2);
    else if (last.length >= 5 && /[^aeiou][iu]$/.test(last)) last = last.slice(0, -1);
    else break;
  }
  last = last.slice(0, -1) + (DEVOICE[last.at(-1) ?? ""] ?? last.at(-1) ?? "");
  return [...words, last].join("");
}
