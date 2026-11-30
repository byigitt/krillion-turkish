import type { TierId } from "../data/types.ts";

export interface Tier {
  id: TierId;
  label: string;
  emoji: string;
  points: number;
  blurb: string;
}

/** Sığdan derine sıralı. */
export const TIERS: readonly Tier[] = [
  { id: "plankton", label: "Plankton", emoji: "🫧", points: 10, blurb: "Herkesin ağzından ilk çıkan." },
  { id: "cokbilmis", label: "Çok Bilmiş", emoji: "🤡", points: 15, blurb: "“Bunu kimse bilmez” dedin. Herkes dedi." },
  { id: "suru", label: "Hamsi Sürüsü", emoji: "🐟", points: 30, blurb: "Sağlam ama sürüyle birlikte yüzüyorsun." },
  { id: "nadir", label: "Nadir", emoji: "🦑", points: 60, blurb: "Gerçekten az rastlanır. Güzel avlanış." },
  { id: "dipavi", label: "Dip Avı", emoji: "🏮", points: 85, blurb: "Gerçek derinlik. Buraya az kişi iner." },
  { id: "hamsilyon", label: "Hamsilyonda Bir", emoji: "🌟", points: 100, blurb: "Bu sorunun mücevheri. Hendek tabanı." },
];

export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t])) as Record<TierId, Tier>;

export const MISS_EMOJI = "⬛";
export const ROUNDS = 7;
export const PREVIEW_MS = 3_000;
export const ANSWER_MS = 25_000;
export const MAX_ANSWER_LENGTH = 100;
export const METERS_PER_POINT = 10;
export const MAX_SCORE = ROUNDS * 100;

export function depthMeters(score: number): number {
  return score * METERS_PER_POINT;
}

const VERDICTS: readonly { min: number; text: string }[] = [
  { min: 450, text: "Hamsilyonda bir. Hendek sakini. İnanılmaz." },
  { min: 351, text: "Dip avı. Ciddi derin bir dalış." },
  { min: 251, text: "Nadir. Termoklinin altındasın. Güzel." },
  { min: 151, text: "Hamsi sürüsü. Sürüyle birlikte yüzüyorsun." },
  { min: 0, text: "Plankton. Aşağıda daha çok deniz var." },
];

export function verdict(score: number): string {
  return (VERDICTS.find((v) => score >= v.min) ?? VERDICTS[VERDICTS.length - 1]!).text;
}

export interface Landmark {
  meters: number;
  text: string;
}

/** Derinlik göstergesindeki işaretler; Türk denizlerinden gerçek referanslar. */
export const LANDMARKS: readonly Landmark[] = [
  { meters: 25, text: "Kaş'ın batık Dakota uçağı" },
  { meters: 50, text: "Uluburun batığı · MÖ 14. yüzyıl" },
  { meters: 100, text: "ışık solmaya başlar" },
  { meters: 150, text: "Karadeniz'de oksijen burada biter" },
  { meters: 200, text: "alacakaranlık bölgesi başlar" },
  { meters: 332, text: "en derin tüplü dalış rekoru" },
  { meters: 660, text: "basınç: yüzeyin 67 katı" },
  { meters: 1_000, text: "GECE YARISI BÖLGESİ" },
  { meters: 1_300, text: "Marmara'nın dibi" },
  { meters: 1_600, text: "fener balığı bölgesi" },
  { meters: 2_212, text: "Karadeniz'in en derin noktası" },
  { meters: 3_000, text: "su 2 °C ve zifiri karanlık" },
  { meters: 3_800, text: "Titanik burada yatıyor" },
  { meters: 4_000, text: "ABİSAL BÖLGE" },
  { meters: 5_267, text: "Akdeniz'in dibi · Calypso Derinliği" },
  { meters: 6_000, text: "HADAL BÖLGE · adını Hades'ten alır" },
  { meters: 7_000, text: "hendek tabanı · kusursuz dalış burada biter" },
];

export function formatMeters(m: number): string {
  return `${m.toLocaleString("tr-TR")} m`;
}
