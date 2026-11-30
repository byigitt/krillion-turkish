import scheduleJson from "./schedule.json";
import type { Pack, PromptWithPack } from "./types.ts";

const modules = import.meta.glob<Pack>("./packs/*.json", { eager: true, import: "default" });

export const PACKS: readonly Pack[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k]!);

export const POOL: readonly PromptWithPack[] = PACKS.flatMap((pack) =>
  pack.prompts.map((p) => ({ ...p, pack: pack.pack })),
);

export const SCHEDULE: readonly (readonly string[])[] = scheduleJson;
