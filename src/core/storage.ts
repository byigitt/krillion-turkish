import type { TierId } from "../data/types.ts";

export interface RoundResult {
  promptId: string;
  input: string;
  /** Eşleşen cevabın resmi adı; eşleşme yoksa null. */
  answerName: string | null;
  tier: TierId | null;
  points: number;
  timedOut: boolean;
}

export interface DiveRecord {
  dive: number;
  promptIds: string[];
  results: RoundResult[];
  /** Bir soru açıldı ama sonucu kaydedilmeden sayfa kapandıysa yeniden yüklemede süre dolmuş sayılır. */
  openRound: number | null;
  finished: boolean;
  /** Arşivden oynanan dalış seriyi etkilemez. */
  archive: boolean;
  /** Sonuç topluluk istatistiğine gönderildi mi (sadece günlük dalış). */
  submitted?: boolean;
}

export interface Stats {
  played: number;
  totalScore: number;
  best: number;
  streak: number;
  maxStreak: number;
  lastDailyDive: number | null;
  tierCounts: Partial<Record<TierId | "miss", number>>;
}

interface SaveData {
  version: 1;
  dives: Record<string, DiveRecord>;
  stats: Stats;
}

const KEY = "hamsilyon:v1";

function empty(): SaveData {
  return {
    version: 1,
    dives: {},
    stats: { played: 0, totalScore: 0, best: 0, streak: 0, maxStreak: 0, lastDailyDive: null, tierCounts: {} },
  };
}

export class Store {
  private data: SaveData;

  constructor(private readonly backend: Pick<Storage, "getItem" | "setItem"> | null = safeLocalStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = this.backend?.getItem(KEY);
      if (!raw) return empty();
      const parsed = JSON.parse(raw) as SaveData;
      return parsed.version === 1 ? parsed : empty();
    } catch {
      return empty();
    }
  }

  private save(): void {
    try {
      this.backend?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Gizli sekme / kota dolu: oyun bellekte devam eder.
    }
  }

  get stats(): Readonly<Stats> {
    return this.data.stats;
  }

  dive(n: number): DiveRecord | undefined {
    return this.data.dives[n];
  }

  startDive(n: number, promptIds: string[], archive: boolean): DiveRecord {
    const existing = this.data.dives[n];
    if (existing) return existing;
    const rec: DiveRecord = { dive: n, promptIds, results: [], openRound: null, finished: false, archive };
    this.data.dives[n] = rec;
    this.save();
    return rec;
  }

  openRound(rec: DiveRecord, index: number): void {
    rec.openRound = index;
    this.save();
  }

  /**
   * Yeniden yüklemede: açık kalmış soru süre dolmuş sayılır.
   * Dönüş: dalış o sırada bittiyse true.
   */
  settleOpenRound(rec: DiveRecord): boolean {
    if (rec.openRound === null || rec.finished) return false;
    if (rec.results.length === rec.openRound) {
      const promptId = rec.promptIds[rec.openRound]!;
      this.recordRound(rec, { promptId, input: "", answerName: null, tier: null, points: 0, timedOut: true });
      return rec.finished;
    }
    rec.openRound = null;
    this.save();
    return false;
  }

  recordRound(rec: DiveRecord, result: RoundResult): void {
    rec.results.push(result);
    rec.openRound = null;
    const counts = this.data.stats.tierCounts;
    const k = result.tier ?? "miss";
    counts[k] = (counts[k] ?? 0) + 1;
    if (rec.results.length >= rec.promptIds.length) this.finish(rec);
    this.save();
  }

  markSubmitted(rec: DiveRecord): void {
    rec.submitted = true;
    this.save();
  }

  private finish(rec: DiveRecord): void {
    rec.finished = true;
    const s = this.data.stats;
    const score = rec.results.reduce((sum, r) => sum + r.points, 0);
    s.played++;
    s.totalScore += score;
    s.best = Math.max(s.best, score);
    if (!rec.archive) {
      s.streak = s.lastDailyDive === rec.dive - 1 ? s.streak + 1 : 1;
      s.maxStreak = Math.max(s.maxStreak, s.streak);
      s.lastDailyDive = rec.dive;
    }
  }

  /** Görüntülenen seri: dün veya bugün oynanmadıysa 0. */
  currentStreak(today: number): number {
    const last = this.data.stats.lastDailyDive;
    return last !== null && today - last <= 1 ? this.data.stats.streak : 0;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function diveScore(rec: DiveRecord): number {
  return rec.results.reduce((sum, r) => sum + r.points, 0);
}
