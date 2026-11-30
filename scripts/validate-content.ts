import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { foldKey } from "../src/core/normalize.ts";
import { TIER_IDS, type Pack } from "../src/data/types.ts";

const PACK_DIR = join(import.meta.dirname, "../src/data/packs");
const MIN_ANSWERS = 25;

const errors: string[] = [];
const warnings: string[] = [];
const ids = new Map<string, string>();
let promptCount = 0;
let answerCount = 0;

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(PACK_DIR).filter((f) => f.endsWith(".json")).map((f) => join(PACK_DIR, f));

for (const file of files) {
  let pack: Pack;
  try {
    pack = JSON.parse(readFileSync(file, "utf8")) as Pack;
  } catch (e) {
    errors.push(`${file}: JSON okunamadı: ${(e as Error).message}`);
    continue;
  }
  if (!pack.pack || !pack.title || !Array.isArray(pack.prompts)) {
    errors.push(`${file}: "pack", "title", "prompts" zorunlu`);
    continue;
  }
  for (const p of pack.prompts) {
    const where = `${pack.pack}/${p.id}`;
    promptCount++;
    if (!/^[a-z0-9-]+$/.test(p.id ?? "")) errors.push(`${where}: id sadece [a-z0-9-] olmalı`);
    const prev = ids.get(p.id);
    if (prev) errors.push(`${where}: id "${p.id}" zaten ${prev} içinde var`);
    ids.set(p.id, pack.pack);
    if (!p.text?.trim()) errors.push(`${where}: text boş`);
    if (!Array.isArray(p.answers)) {
      errors.push(`${where}: answers yok`);
      continue;
    }
    answerCount += p.answers.length;
    if (p.answers.length < MIN_ANSWERS) warnings.push(`${where}: sadece ${p.answers.length} cevap (öneri ≥ ${MIN_ANSWERS})`);

    const counts = Object.fromEntries(TIER_IDS.map((t) => [t, 0])) as Record<string, number>;
    const keys = new Map<string, string>();
    for (const a of p.answers) {
      if (!a.name?.trim()) errors.push(`${where}: adı boş cevap`);
      if (!(TIER_IDS as readonly string[]).includes(a.tier)) {
        errors.push(`${where}: "${a.name}" geçersiz basamak "${a.tier}"`);
        continue;
      }
      counts[a.tier]!++;
      if (a.tier === "hamsilyon" && !a.fact?.trim()) errors.push(`${where}: hamsilyon "${a.name}" için "fact" zorunlu`);
      if (a.fact && a.tier !== "hamsilyon") errors.push(`${where}: "fact" sadece hamsilyon cevabında olur ("${a.name}")`);
      for (const label of [a.name, ...(a.aliases ?? [])]) {
        const key = foldKey(label);
        if (!key) {
          errors.push(`${where}: "${label}" anahtarı boş`);
          continue;
        }
        const owner = keys.get(key);
        if (owner && owner !== a.name) errors.push(`${where}: "${label}" anahtarı "${owner}" ile çakışıyor (${key})`);
        keys.set(key, a.name);
      }
    }
    if (counts.hamsilyon !== 1) errors.push(`${where}: tam 1 hamsilyon olmalı (${counts.hamsilyon} var)`);
    if (counts.plankton! < 1) errors.push(`${where}: en az 1 plankton olmalı`);
  }
}

for (const w of warnings) console.warn(`uyarı: ${w}`);
for (const e of errors) console.error(`HATA: ${e}`);
console.log(`${files.length} paket, ${promptCount} soru, ${answerCount} cevap · ${errors.length} hata, ${warnings.length} uyarı`);
process.exit(errors.length ? 1 : 0);
