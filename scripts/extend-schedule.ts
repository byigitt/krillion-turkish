import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { extendSchedule } from "../src/core/schedule.ts";
import type { Pack, PromptWithPack } from "../src/data/types.ts";

const DATA = join(import.meta.dirname, "../src/data");
const SCHEDULE = join(DATA, "schedule.json");

const pool: PromptWithPack[] = readdirSync(join(DATA, "packs"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .flatMap((f) => {
    const pack = JSON.parse(readFileSync(join(DATA, "packs", f), "utf8")) as Pack;
    return pack.prompts.map((p) => ({ ...p, pack: pack.pack }));
  });

const before = JSON.parse(readFileSync(SCHEDULE, "utf8")) as string[][];
const after = extendSchedule(before, pool);
writeFileSync(SCHEDULE, `[\n${after.map((d) => `  ${JSON.stringify(d)}`).join(",\n")}\n]\n`);
const unscheduled = pool.length - after.flat().length;
console.log(`program: ${before.length} → ${after.length} gün · programa girmeyen soru: ${unscheduled}`);
