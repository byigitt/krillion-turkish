import type { DiveStats, Pick } from "../core/crowd.ts";

const PLAYER_KEY = "hamsilyon:player";

/** Anonim, cihaza özel kimlik: aynı oyuncunun aynı günü iki kez sayılmasını önler. */
function playerId(): string {
  let id = localStorage.getItem(PLAYER_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(PLAYER_KEY, id);
  }
  return id;
}

/** Sunucuya ulaşılamazsa null: istatistik bölümü sessizce gizlenir, oyun etkilenmez. */
export async function getStats(dive: number): Promise<DiveStats | null> {
  try {
    const res = await fetch(`/api/dives/${dive}`);
    return res.ok ? ((await res.json()) as DiveStats) : null;
  } catch {
    return null;
  }
}

/** Günlük dalışı gönderir (sunucu tarafında tekrar gönderim yok sayılır) ve güncel istatistiği döner. */
export async function submitDive(dive: number, picks: Pick[]): Promise<DiveStats | null> {
  try {
    const res = await fetch(`/api/dives/${dive}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: playerId(), picks }),
    });
    return res.ok ? ((await res.json()) as DiveStats) : null;
  } catch {
    return null;
  }
}

/** "Yankı yok" girdisini kaydeder: eksik cevap listelerini büyütmek için. Sonuç beklenmez. */
export function reportMiss(promptId: string, input: string): void {
  void fetch("/api/misses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ promptId, input }),
    keepalive: true,
  }).catch(() => {});
}

/** Günün soru kimlikleri sunucudan: program dosyası bittikten sonra da (Wordle gibi) her gün yeni set; sunucu sabitler. */
export async function getDayIds(dive: number): Promise<string[] | null> {
  try {
    const res = await fetch(`/api/days/${dive}`);
    return res.ok ? ((await res.json()) as { promptIds: string[] }).promptIds : null;
  } catch {
    return null;
  }
}
