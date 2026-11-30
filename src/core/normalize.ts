/** NFD, ç/ğ/ö/ş/ü/â/î/û'yu taban harf + birleştirici işarete böler (işaret sonra atılır); ı ayrışmaz. */
const DOTLESS_I = "ı";

/**
 * Karşılaştırma anahtarı: Türkçe küçük harf → aksan/Türkçe harf katlama →
 * kesme işaretinden sonraki ek atılır → harf/rakam dışı her şey atılır.
 * Boşluklar da atılır, böylece "çiğ köfte" = "çiğköfte" = "cig kofte".
 */
export function foldKey(input: string): string {
  const lower = input.trim().toLocaleLowerCase("tr");
  let out = "";
  for (const word of lower.split(/\s+/)) {
    // "Ankara'da", "Ankara’nın" → "ankara". Tek tırnak/kesme işaretinden sonrası ek kabul edilir.
    const stem = word.split(/['’`´]/)[0] ?? "";
    for (const ch of stem.normalize("NFD")) {
      const folded = ch === DOTLESS_I ? "i" : ch;
      if (/[a-z0-9]/.test(folded)) out += folded;
    }
  }
  return out;
}

/** Yaygın çoğul eki (-lar/-ler) atılmış anahtar; tam eşleşme yoksa ikinci şans. */
export function stripPlural(key: string): string | null {
  if (key.length > 5 && (key.endsWith("lar") || key.endsWith("ler"))) return key.slice(0, -3);
  return null;
}
