import { AnswerIndex } from "../core/match.ts";
import { foldKey } from "../core/normalize.ts";
import {
  ANSWER_MS,
  MAX_ANSWER_LENGTH,
  PREVIEW_MS,
  TIERS,
  TIER_BY_ID,
  depthMeters,
  formatMeters,
} from "../core/scoring.ts";
import type { RoundResult } from "../core/storage.ts";
import type { PromptWithPack } from "../data/types.ts";
import { h } from "./dom.ts";
import { passedLandmark, type Sea } from "./sea.ts";
import { reportUrl } from "./report.ts";

export interface GameHooks {
  /** Soru gösterilmeden hemen önce (yenilemede süre dolmuş sayılsın diye). */
  onOpen(index: number): void;
  onResult(result: RoundResult): void;
  onDone(results: RoundResult[]): void;
}

export class Game {
  private readonly results: RoundResult[];
  private cancelTimer: (() => void) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly sea: Sea,
    private readonly title: string,
    private readonly prompts: readonly PromptWithPack[],
    previous: readonly RoundResult[],
    private readonly hooks: GameHooks,
  ) {
    this.results = [...previous];
  }

  start(): void {
    this.sea.show(true);
    this.sea.setDepth(depthMeters(this.score));
    this.next();
  }

  stop(): void {
    this.cancelTimer?.();
  }

  private get score(): number {
    return this.results.reduce((sum, r) => sum + r.points, 0);
  }

  private next(): void {
    const index = this.results.length;
    const prompt = this.prompts[index];
    if (!prompt) {
      this.hooks.onDone(this.results);
      return;
    }
    this.hooks.onOpen(index);
    this.round(prompt, index);
  }

  private hud(index: number): HTMLElement {
    const meters = depthMeters(this.score);
    const passed = passedLandmark(meters);
    return h(
      "header",
      { class: "hud" },
      h("span", null, this.title),
      h("span", null, `Soru ${index + 1}/${this.prompts.length}`),
      h("span", null, `Skor ${this.score}`),
      h("span", { class: "hud-depth" }, meters ? formatMeters(meters) : "Yüzey"),
      passed ? h("span", { class: "hud-landmark" }, `↓ ${passed}`) : null,
    );
  }

  private round(prompt: PromptWithPack, index: number): void {
    const input = h("input", {
      class: "answer-input",
      type: "text",
      maxlength: MAX_ANSWER_LENGTH,
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      enterkeyhint: "go",
      "aria-label": "Cevabın",
      placeholder: "Hazır ol…",
      disabled: true,
    });
    const button = h("button", { class: "btn btn-primary", type: "submit", disabled: true }, "Dal ▼");
    const bar = h("div", { class: "timer-bar" });
    const seconds = h("span", { class: "timer-sec", "aria-hidden": "true" }, "3");
    const status = h("p", { class: "sr-only", "aria-live": "polite" }, "Soru önizlemesi, 3 saniye");
    const form = h(
      "form",
      { class: "answer-form", autocomplete: "off" },
      input,
      button,
    );

    this.root.replaceChildren(
      this.hud(index),
      h(
        "section",
        { class: "card prompt-card" },
        h("p", { class: "eyebrow" }, `Soru ${index + 1}`),
        h("h1", { class: "prompt-text" }, prompt.text),
        prompt.hint ? h("p", { class: "prompt-hint" }, `(${prompt.hint})`) : null,
        h("div", { class: "timer" }, h("div", { class: "timer-track" }, bar), seconds),
        form,
        status,
      ),
    );

    let settled = false;
    const finish = (raw: string, timedOut: boolean) => {
      if (settled) return;
      settled = true;
      this.cancelTimer?.();
      this.cancelTimer = null;
      this.reveal(prompt, index, this.evaluate(prompt, raw, timedOut));
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (input.disabled || !foldKey(input.value)) return;
      finish(input.value, false);
    });

    const t0 = performance.now();
    let frame = 0;
    let phase: "preview" | "answer" = "preview";
    const tick = () => {
      const elapsed = performance.now() - t0;
      if (phase === "preview") {
        const left = PREVIEW_MS - elapsed;
        seconds.textContent = String(Math.max(1, Math.ceil(left / 1000)));
        bar.style.transform = "scaleX(1)";
        if (left <= 0) {
          phase = "answer";
          input.disabled = false;
          button.disabled = false;
          input.placeholder = "Cevabını yaz";
          input.focus();
          status.textContent = "Süre başladı, 25 saniye";
        }
      } else {
        const left = ANSWER_MS - (elapsed - PREVIEW_MS);
        seconds.textContent = String(Math.max(0, Math.ceil(left / 1000)));
        bar.style.transform = `scaleX(${Math.max(0, left / ANSWER_MS)})`;
        bar.classList.toggle("timer-low", left < 5_000);
        if (left <= 0) {
          finish(input.value, true);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    this.cancelTimer = () => cancelAnimationFrame(frame);
  }

  private evaluate(prompt: PromptWithPack, raw: string, timedOut: boolean): RoundResult {
    const input = raw.trim().slice(0, MAX_ANSWER_LENGTH);
    // Süre dolduğunda kutuda yazılı cevap varsa yine değerlendirilir; boşsa +0.
    const match = input ? new AnswerIndex(prompt.answers).match(input) : null;
    return {
      promptId: prompt.id,
      input,
      answerName: match?.answer.name ?? null,
      tier: match?.answer.tier ?? null,
      points: match ? TIER_BY_ID[match.answer.tier].points : 0,
      timedOut: timedOut && !match,
    };
  }

  private reveal(prompt: PromptWithPack, index: number, result: RoundResult): void {
    this.results.push(result);
    this.hooks.onResult(result);
    this.sea.setDepth(depthMeters(this.score));

    const tier = result.tier ? TIER_BY_ID[result.tier] : null;
    const gem = prompt.answers.find((a) => a.tier === "hamsilyon");
    const corrected = result.answerName && foldKey(result.input) !== foldKey(result.answerName);
    const last = index === this.prompts.length - 1;
    const next = h("button", { class: "btn btn-primary", type: "button" }, last ? "Yüzeye çık ▲" : "Sonraki soru ▼");
    next.addEventListener("click", () => this.next());

    this.root.replaceChildren(
      this.hud(index),
      h(
        "section",
        { class: `card result-card tier-${result.tier ?? "miss"}`, "aria-live": "polite" },
        h("p", { class: "eyebrow" }, prompt.text),
        h("div", { class: "result-emoji", "aria-hidden": "true" }, tier ? tier.emoji : result.timedOut ? "⏱️" : "⬛"),
        h("h1", { class: "result-title" }, tier ? tier.label : result.timedOut ? "Süre doldu" : "Listede yok"),
        h("p", { class: "result-points" }, `+${result.points}`),
        tier
          ? h("p", { class: "result-blurb" }, tier.blurb)
          : result.input
            ? h("p", { class: "result-blurb" }, `“${result.input}” bu sorunun cevap listesinde yok.`)
            : null,
        corrected ? h("p", { class: "result-match" }, `“${result.input}” → ${result.answerName}`) : null,
        tier && !corrected && result.answerName ? h("p", { class: "result-match" }, result.answerName) : null,
        gem && result.tier !== "hamsilyon"
          ? h("p", { class: "result-gem" }, "🌟 Bu sorunun hamsilyonu: ", h("strong", null, gem.name))
          : null,
        !tier && result.input
          ? h(
              "a",
              { class: "link-quiet", href: reportUrl(prompt, result.input), target: "_blank", rel: "noopener" },
              "Bu cevap kabul edilmeliydi →",
            )
          : null,
        next,
      ),
    );
    next.focus();
  }
}

/** Cevaplar ekranı için basamağa göre gruplanmış liste (derinden sığa). */
export function answersByTier(prompt: PromptWithPack) {
  return [...TIERS].reverse().map((tier) => ({
    tier,
    names: prompt.answers.filter((a) => a.tier === tier.id).map((a) => a.name),
  }));
}
