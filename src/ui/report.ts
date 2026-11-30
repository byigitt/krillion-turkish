import type { PromptWithPack } from "../data/types.ts";

export const REPO_URL = "https://github.com/byigitt/krillion-turkish";

/** Hazır doldurulmuş "eksik cevap" issue'su. */
export function reportUrl(prompt: PromptWithPack, input: string): string {
  const params = new URLSearchParams({
    title: `Eksik cevap: “${input}” · ${prompt.text}`,
    labels: "eksik-cevap",
    body: [
      `**Soru:** ${prompt.text} (\`${prompt.pack}/${prompt.id}\`)`,
      `**Cevabım:** ${input}`,
      "",
      "**Neden kabul edilmeli? (kaynak linki ekleyin):**",
      "",
    ].join("\n"),
  });
  return `${REPO_URL}/issues/new?${params}`;
}
