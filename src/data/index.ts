import type { PromptRef } from "../core/schedule.ts";
import manifestJson from "./manifest.json";
import scheduleJson from "./schedule.json";
import type { PromptWithPack } from "./types.ts";

/** Tüm soruların kimliği ve paketi (hafif). Tam soru `loadPrompts` ile istenir. */
export const MANIFEST: readonly PromptRef[] = manifestJson;

export const SCHEDULE: readonly (readonly string[])[] = scheduleJson;

const cache = new Map<string, Promise<PromptWithPack>>();

function loadPrompt(id: string): Promise<PromptWithPack> {
  let p = cache.get(id);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}prompts/${id}.json`).then((res) => {
      if (!res.ok) throw new Error(`soru yüklenemedi: ${id}`);
      return res.json() as Promise<PromptWithPack>;
    });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

/** Soruları sırasıyla yükler; silinmiş/eksik soru atlanır. */
export async function loadPrompts(ids: readonly string[]): Promise<PromptWithPack[]> {
  const settled = await Promise.allSettled(ids.map(loadPrompt));
  return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
}
