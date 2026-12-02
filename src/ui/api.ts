import type { DiveStats, Pick } from "../core/crowd.ts";
import type { CheckResult, PublicPrompt, RevealedPrompt } from "../data/types.ts";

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

/** JSON GET/POST; ağ hatası ya da başarısız yanıt null döner, çağıran bağlantı yok ekranını gösterir. */
async function call<T>(path: string, body?: unknown, timeoutMs = 8_000): Promise<T | null> {
  try {
    const res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Günün soruları, cevapsız. Sunucu günü sabitler (Wordle gibi sonsuz). */
export async function getDay(dive: number): Promise<PublicPrompt[] | null> {
  return (await call<{ prompts: PublicPrompt[] }>(`/api/days/${dive}`))?.prompts ?? null;
}

/** Pratik: daha önce sorulmuş sorulardan rastgele 7. */
export async function getPractice(): Promise<PublicPrompt[] | null> {
  return (await call<{ prompts: PublicPrompt[] }>("/api/practice"))?.prompts ?? null;
}

/** Cevabı sunucuda kontrol eder; `accept`: önerilen düzeltmeyi onaylıyor. Ağ hatasında null (oyuncu tekrar gönderir). */
export function checkAnswer(promptId: string, input: string, accept: boolean): Promise<CheckResult | null> {
  return call<CheckResult>("/api/check", { promptId, input, accept }, 5_000);
}

/** Oyun sonu cevap listeleri; sunucu sadece açılmasına izin verilenleri döner. */
export async function getAnswers(ids: readonly string[]): Promise<RevealedPrompt[]> {
  const q = new URLSearchParams({ ids: ids.join(","), playerId: playerId() });
  return (await call<{ prompts: RevealedPrompt[] }>(`/api/answers?${q}`))?.prompts ?? [];
}

/** Sunucuya ulaşılamazsa null: istatistik bölümü sessizce gizlenir. */
export function getStats(dive: number): Promise<DiveStats | null> {
  return call<DiveStats>(`/api/dives/${dive}`);
}

/** Günlük dalışı gönderir (sunucu tekrar gönderimi yok sayar) ve güncel istatistiği döner. */
export function submitDive(dive: number, picks: Pick[]): Promise<DiveStats | null> {
  return call<DiveStats>(`/api/dives/${dive}`, { playerId: playerId(), picks });
}
