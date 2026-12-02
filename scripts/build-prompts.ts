import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR, loadPool } from "../src/data/load-fs.ts";

/**
 * 50 bin+ cevabı tek pakette istemciye göndermek yerine her soruyu ayrı dosya yapar:
 * - public/prompts/<id>.json   (oyun sadece o günün 7 sorusunu indirir)
 * - src/data/manifest.json     (id + paket; program ve pratik seçimi için, sıra loadPool ile aynı)
 * İkisi de üretilir, commit'lenmez.
 */
const OUT = join(DATA_DIR, "../../public/prompts");
const pool = loadPool();
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const p of pool) writeFileSync(join(OUT, `${p.id}.json`), JSON.stringify(p));
writeFileSync(join(DATA_DIR, "manifest.json"), JSON.stringify(pool.map(({ id, pack }) => ({ id, pack }))));
console.log(`${pool.length} soru → public/prompts, src/data/manifest.json`);
