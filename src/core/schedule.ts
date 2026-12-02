import { mulberry32, shuffled } from "./random.ts";
import { ROUNDS } from "./scoring.ts";

export const TIME_ZONE = "Europe/Istanbul";
/** Dalış #1'in İstanbul tarihi. */
export const LAUNCH_DATE = "2026-11-30";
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

/** Programın ihtiyaç duyduğu kadarı: soru kimliği ve paketi. Tam soru ya da hafif manifest kaydı olabilir. */
export interface PromptRef {
  id: string;
  pack: string;
}

/**
 * Günün soruları: önce commit'lenmiş programdan, yoksa dalış numarasıyla tohumlanmış yedek seçim.
 * Programda olup havuzda bulunmayan id'ler (silinmiş soru) atlanır ve yedekle tamamlanır.
 * Havuz sırası istemci manifesti ile sunucuda aynıdır (paket dosya adı, sonra dosya içi sıra).
 */
export function promptsForDive<T extends PromptRef>(dive: number, pool: readonly T[], schedule: readonly (readonly string[])[]): T[] {
  const byId = new Map(pool.map((p) => [p.id, p]));
  const picked: T[] = [];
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

/**
 * Program dosyasının bittiği günler için (Wordle gibi sonsuz): hiç sorulmamış, sonra en uzun süredir sorulmamış
 * sorular önce; aynı gün aynı paketten ikinci soru yalnızca başka seçenek kalmazsa. `lastUsed`: soru → son sorulduğu dalış.
 * Aynı girdiyle her zaman aynı sonucu verir; sunucu sonucu kaydeder, böylece geçmiş günler içerik eklense de değişmez.
 */
export function pickFreshDay<T extends PromptRef>(dive: number, pool: readonly T[], lastUsed: ReadonlyMap<string, number>): T[] {
  // Sıralama kararlı: aynı tazelikteki sorular arasında tohumlu karışık sıra korunur.
  const order = shuffled(pool, mulberry32(dive * 2_654_435_761)).sort(
    (a, b) => (lastUsed.get(a.id) ?? 0) - (lastUsed.get(b.id) ?? 0),
  );
  const day: T[] = [];
  // Paket çeşitliliği sadece en taze 3 günlük aday içinde aranır; küçük paketler tazelikten ödün verdirmesin.
  for (const p of order.slice(0, ROUNDS * 3)) if (day.length < ROUNDS && !day.some((d) => d.pack === p.pack)) day.push(p);
  for (const p of order) if (day.length < ROUNDS && !day.includes(p)) day.push(p);
  return day;
}

/** Pratik modu: programdan bağımsız rastgele 7 soru. */
export function randomPrompts<T extends PromptRef>(pool: readonly T[], rand: () => number = Math.random): T[] {
  return shuffled(pool, rand).slice(0, ROUNDS);
}

/**
 * Programı uzatır: henüz kullanılmamış soruları karıştırıp kategori çeşitliliğiyle 7'li günlere böler.
 * Var olan günler değişmez; 7'ye tamamlanamayan artık sorular sonraki uzatmaya kalır.
 */
export function extendSchedule(schedule: readonly (readonly string[])[], pool: readonly PromptRef[]): string[][] {
  const used = new Set(schedule.flat());
  const rest = shuffled(
    pool.filter((p) => !used.has(p.id)),
    mulberry32(schedule.length + 1),
  );
  const days: string[][] = [];
  while (rest.length >= ROUNDS) {
    const day: PromptRef[] = [];
    while (day.length < ROUNDS) {
      const packs = new Set(day.map((p) => p.pack));
      const i = rest.findIndex((p) => !packs.has(p.pack));
      day.push(rest.splice(i === -1 ? 0 : i, 1)[0]!);
    }
    days.push(day.map((p) => p.id));
  }
  return [...schedule.map((d) => [...d]), ...days];
}
