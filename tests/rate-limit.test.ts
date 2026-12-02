import { describe, expect, it } from "vitest";
import { RateLimiter, clientIp } from "../server/rate-limit.ts";

describe("RateLimiter", () => {
  it("pencere içinde sınırı aşanı bekletir, pencere bitince bırakır", () => {
    const l = new RateLimiter(2, 60_000);
    expect(l.take("a", 0)).toBe(0);
    expect(l.take("a", 1)).toBe(0);
    expect(l.take("a", 2)).toBe(60);
    expect(l.take("b", 2)).toBe(0);
    expect(l.take("a", 60_000)).toBe(0);
  });

  it("gerçek istemci IP'sini X-Forwarded-For'un ilk girdisinden alır", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientIp(req, "10.0.0.1")).toBe("1.2.3.4");
    expect(clientIp(new Request("http://x"), "10.0.0.9")).toBe("10.0.0.9");
  });
});
