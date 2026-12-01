import { describe, expect, it } from "vitest";
import { type DiveStats, type Pick, crowdView, validateSubmission } from "../src/core/crowd.ts";
import { promptsForDive } from "../src/core/schedule.ts";
import { TIER_BY_ID } from "../src/core/scoring.ts";
import { loadPool, loadSchedule } from "../src/data/load-fs.ts";

const prompts = promptsForDive(1, loadPool(), loadSchedule());
const PLAYER = "0b6f4c1e-2f4a-4d6b-9c1a-3e5f7a9b1c2d";

function honestPicks(): Pick[] {
  return prompts.map((p, i) => {
    if (i === 0) return { promptId: p.id, answerName: null, points: 0 };
    const a = p.answers[0]!;
    return { promptId: p.id, answerName: a.name, points: TIER_BY_ID[a.tier].points };
  });
}

describe("validateSubmission", () => {
  it("o günün sorularıyla tutarlı gönderimi kabul eder", () => {
    const sub = validateSubmission({ playerId: PLAYER, picks: honestPicks() }, prompts);
    expect(typeof sub).toBe("object");
  });

  it("şişirilmiş puanı reddeder", () => {
    const picks = honestPicks();
    picks[1] = { ...picks[1]!, points: picks[1]!.points + 1 };
    expect(validateSubmission({ playerId: PLAYER, picks }, prompts)).toBe("puan basamakla uyuşmuyor");
  });

  it("listede olmayan cevabı ve başka günün sorusunu reddeder", () => {
    const fake = honestPicks();
    fake[1] = { ...fake[1]!, answerName: "Uydurma" };
    expect(validateSubmission({ playerId: PLAYER, picks: fake }, prompts)).toMatch(/cevap listede yok/);
    const foreign = honestPicks();
    foreign[0] = { promptId: "baska-gun", answerName: null, points: 0 };
    expect(validateSubmission({ playerId: PLAYER, picks: foreign }, prompts)).toMatch(/soru geçersiz/);
  });

  it("aynı soruyu iki kez sayan ve kimliksiz gönderimi reddeder", () => {
    const dup = honestPicks();
    dup[2] = dup[1]!;
    expect(validateSubmission({ playerId: PLAYER, picks: dup }, prompts)).toMatch(/soru geçersiz/);
    expect(validateSubmission({ playerId: "x", picks: honestPicks() }, prompts)).toBe("playerId geçersiz");
  });
});

describe("crowdView", () => {
  const stats: DiveStats = {
    players: 5,
    scores: { "100": 2, "200": 2, "300": 1 },
    counts: { a: { Kedi: 3 } },
  };
  const mine: Pick[] = [
    { promptId: "a", answerName: "Kedi", points: 200 },
    { promptId: "b", answerName: null, points: 0 },
  ];

  it("kendi sonucu sayılmışsa kendini hariç tutar", () => {
    const v = crowdView(stats, mine, true);
    expect(v.others).toBe(4);
    expect(v.sameAnswer).toEqual({ a: 2 });
    expect(v.betterThan).toBe(2 / 4);
  });

  it("gönderilmemiş (arşiv) sonuçta herkesi sayar", () => {
    const v = crowdView(stats, mine, false);
    expect(v.others).toBe(5);
    expect(v.sameAnswer).toEqual({ a: 3 });
  });

  it("başka oyuncu yoksa oran yoktur", () => {
    expect(crowdView({ players: 1, scores: { "200": 1 }, counts: {} }, mine, true).betterThan).toBeNull();
  });
});
