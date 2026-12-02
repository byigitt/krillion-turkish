export const TIER_IDS = ["plankton", "cokbilmis", "suru", "nadir", "dipavi", "hamsilyon"] as const;
export type TierId = (typeof TIER_IDS)[number];

export interface Answer {
  name: string;
  aliases?: string[];
  tier: TierId;
  /** Sadece hamsilyon cevabında: dalış sonunda gösterilen kısa ilginç bilgi. */
  fact?: string;
}

export interface Prompt {
  /** Benzersiz ve değişmez; program (schedule.json) buna bağlı. */
  id: string;
  text: string;
  hint?: string;
  answers: Answer[];
}

export interface PromptWithPack extends Prompt {
  pack: string;
}

export interface Pack {
  pack: string;
  title: string;
  prompts: Prompt[];
}

/** Tarayıcıya giden soru: cevaplar sunucuda kalır. */
export interface PublicPrompt {
  id: string;
  pack: string;
  text: string;
  hint?: string;
}

/** Oyun bitince açılan soru: cevaplarıyla. */
export type RevealedPrompt = PublicPrompt & { answers: Answer[] };

/** POST /api/check yanıtı. */
export type CheckResult =
  | { result: "match"; name: string; tier: TierId; points: number }
  | { result: "suggest"; name: string }
  | { result: "miss" };
