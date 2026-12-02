/**
 * Sabit pencereli, bellek içi hız sınırı (tek API kopyası çalıştığı için yeterli).
 * Anahtar genelde "kural:ip"; pencere dolunca sayaç sıfırlanır.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** İzin varsa 0, yoksa tekrar denemeden önce beklenecek saniye. */
  take(key: string, now = Date.now()): number {
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + this.windowMs };
      this.hits.set(key, entry);
    }
    if (entry.count >= this.limit) return Math.ceil((entry.resetAt - now) / 1000);
    entry.count++;
    return 0;
  }

  /** Süresi geçmiş kayıtları atar; bellek sınırsız büyümesin. */
  sweep(now = Date.now()): void {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
  }
}

/** Traefik arkasında gerçek istemci IP'si X-Forwarded-For'un ilk girdisidir. */
export function clientIp(req: Request, fallback: string | undefined): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || fallback || "unknown";
}
