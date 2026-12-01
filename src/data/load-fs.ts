import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pack, PromptWithPack } from "./types.ts";

/** Vite dışı (betikler, sunucu) için: paketleri ve programı diskten okur. Sıra, istemcideki POOL ile aynı. */
export const DATA_DIR = import.meta.dirname;
export const SCHEDULE_PATH = join(DATA_DIR, "schedule.json");

export function loadPool(): PromptWithPack[] {
  return readdirSync(join(DATA_DIR, "packs"))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => {
      const pack = JSON.parse(readFileSync(join(DATA_DIR, "packs", f), "utf8")) as Pack;
      return pack.prompts.map((p) => ({ ...p, pack: pack.pack }));
    });
}

export function loadSchedule(): string[][] {
  return JSON.parse(readFileSync(SCHEDULE_PATH, "utf8")) as string[][];
}
