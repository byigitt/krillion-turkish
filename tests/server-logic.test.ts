import { describe, expect, it } from "vitest";
import { AnswerIndex } from "../src/core/match.ts";
import { canCheck, canReveal, checkAnswer, publicPrompt } from "../server/logic.ts";

const index = new AnswerIndex([
  { name: "Kahramanmaraş", aliases: ["Maraş"], tier: "suru" },
  { name: "Bayburt", tier: "cokbilmis" },
]);

describe("checkAnswer", () => {
  it("tam eşleşmeyi puanıyla kabul eder", () => {
    expect(checkAnswer(index, "maras", false)).toEqual({ result: "match", name: "Kahramanmaraş", tier: "suru", points: 30 });
  });

  it("düzeltmeyi önce önerir, onayla kabul eder; listede yoksa miss", () => {
    expect(checkAnswer(index, "Baybrut", false)).toEqual({ result: "suggest", name: "Bayburt" });
    expect(checkAnswer(index, "Baybrut", true)).toMatchObject({ result: "match", name: "Bayburt", points: 15 });
    expect(checkAnswer(index, "Paris", false)).toEqual({ result: "miss" });
  });
});

describe("cevap görünürlüğü", () => {
  const history = { past: new Set(["a", "b"]), today: new Set(["b", "c"]) };

  it("geçmiş soruları herkese, bugünküleri sadece göndermiş oyuncuya, gelecektekileri kimseye açar", () => {
    expect(canReveal("a", history, false)).toBe(true);
    expect(canReveal("b", history, false)).toBe(false);
    expect(canReveal("c", history, false)).toBe(false);
    expect(canReveal("c", history, true)).toBe(true);
    expect(canReveal("z", history, true)).toBe(false);
  });

  it("henüz sorulmamış soruda kontrol de yapılamaz", () => {
    expect(canCheck("c", history)).toBe(true);
    expect(canCheck("z", history)).toBe(false);
  });

  it("tarayıcıya giden soruda cevap yok", () => {
    const p = publicPrompt({ id: "x", pack: "p", text: "t", answers: [{ name: "A", tier: "hamsilyon", fact: "f" }] });
    expect(p).toEqual({ id: "x", pack: "p", text: "t" });
  });
});
