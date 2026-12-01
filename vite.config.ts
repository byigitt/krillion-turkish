import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  server: {
    // `pnpm server` (Bun, DATABASE_URL gerekli) yerelde çalışıyorsa istatistik API'si.
    proxy: { "/api": "http://localhost:3000" },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
