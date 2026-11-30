import type { PromptWithPack } from "../data/types.ts";
import { mulberry32, shuffled } from "./random.ts";
import { ROUNDS } from "./scoring.ts";

export const TIME_ZONE = "Europe/Istanbul";
/** Dalış #1'in İstanbul tarihi. */
export const LAUNCH_DATE = "2026-12-01";
const DAY_MS = 86_400_000;

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** İstanbul'daki takvim günü, "YYYY-MM-DD". */
export function istanbulDate(now: Date): string {
  return dateFormat.format(now);
}

function dayIndex(isoDate: string): number {
  return Math.round(Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS);
}

/** Lansmandan önce de oyun açılsın diye en az 1. */
export function diveNumber(now: Date): number {
  return Math.max(1, dayIndex(istanbulDate(now)) - dayIndex(LAUNCH_DATE) + 1);
}

export function diveDate(dive: number): string {
  return new Date((dayIndex(LAUNCH_DATE) + dive - 1) * DAY_MS).toISOString().slice(0, 10);
}

/** Bir sonraki İstanbul gece yarısına kalan süre. Türkiye 2016'dan beri sabit UTC+3. */
export function msUntilNextDive(now: Date): number {
  const nextMidnightUtc = (dayIndex(istanbulDate(now)) + 1) * DAY_MS - 3 * 3_600_000;
  return nextMidnightUtc - now.getTime();
}

/**
 * Günün soruları: önce commit'lenmiş programdan, yoksa dalış numarasıyla tohumlanmış yedek seçim.
 * Programda olup havuzda bulunmayan id'ler (silinmiş soru) atlanır ve yedekle tamamlanır.
 */
export function promptsForDive(
  dive: number,
  pool: readonly PromptWithPack[],
  schedule: readonly (readonly string[])[],
): PromptWithPack[] {
  const byId = new Map(pool.map((p) => [p.id, p]));
  const picked: PromptWithPack[] = [];
  for (const id of schedule[dive - 1] ?? []) {
    const p = byId.get(id);
    if (p && !picked.includes(p)) picked.push(p);
  }
  if (picked.length < ROUNDS) {
    for (const p of shuffled(pool, mulberry32(dive * 2_654_435_761))) {
      if (picked.length >= ROUNDS) break;
      if (!picked.includes(p)) picked.push(p);
    }
  }
  return picked.slice(0, ROUNDS);
}

/** Pratik modu: programdan bağımsız rastgele 7 soru. */
export function randomPrompts(pool: readonly PromptWithPack[], rand: () => number = Math.random): PromptWithPack[] {
  return shuffled(pool, rand).slice(0, ROUNDS);
}

/**
 * Programı uzatır: henüz kullanılmamış soruları karıştırıp kategori çeşitliliğiyle 7'li günlere böler.
 * Var olan günler değişmez; 7'ye tamamlanamayan artık sorular sonraki uzatmaya kalır.
 */
export function extendSchedule(
  schedule: readonly (readonly string[])[],
  pool: readonly PromptWithPack[],
): string[][] {
  const used = new Set(schedule.flat());
  const rest = shuffled(
    pool.filter((p) => !used.has(p.id)),
    mulberry32(schedule.length + 1),
  );
  const days: string[][] = [];
  while (rest.length >= ROUNDS) {
    const day: PromptWithPack[] = [];
    while (day.length < ROUNDS) {
      const packs = new Set(day.map((p) => p.pack));
      const i = rest.findIndex((p) => !packs.has(p.pack));
      day.push(rest.splice(i === -1 ? 0 : i, 1)[0]!);
    }
    days.push(day.map((p) => p.id));
  }
  return [...schedule.map((d) => [...d]), ...days];
}
