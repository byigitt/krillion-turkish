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
