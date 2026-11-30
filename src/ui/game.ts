import { AnswerIndex } from "../core/match.ts";
import { foldKey } from "../core/normalize.ts";
import { ANSWER_MS, MAX_ANSWER_LENGTH, PREVIEW_MS, TIERS, TIER_BY_ID, depthMeters, formatMeters } from "../core/scoring.ts";
import type { RoundResult } from "../core/storage.ts";
import type { Answer, PromptWithPack } from "../data/types.ts";
import { h } from "./dom.ts";
import { reportUrl } from "./report.ts";
import type { Scene } from "./scene.ts";
import { sound } from "./sound.ts";

export interface GameHooks {
  /** Soru gösterilmeden hemen önce (yenilemede süre dolmuş sayılsın diye). */
  onOpen(index: number): void;
  onResult(result: RoundResult): void;
  onDone(results: RoundResult[]): void;
}

const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

/** Üstteki derinlik / ilerleme / skor panelleri. Oyun ve özet ekranında ortak. */
export class Hud {
  readonly el: HTMLElement;
  private readonly depth = h("b", { class: "hud-value hud-depth" }, "0m");
  private readonly score = h("b", { class: "hud-value hud-score" }, "0");
  private readonly squares = h("div", { class: "squares" });
  private readonly label = h("span", { class: "hud-label" });
  private shown = 0;
  private anim = 0;

  constructor(private readonly total: number) {
    this.el = h(
      "header",
      { class: "hud" },
      h("div", { class: "px-panel hud-panel" }, h("span", { class: "hud-label" }, "DERİNLİK"), this.depth),
      h("div", { class: "hud-progress" }, this.squares, this.label),
      h("div", { class: "px-panel hud-panel hud-panel-r" }, h("span", { class: "hud-label" }, "SKOR"), this.score),
    );
  }

  update(results: readonly RoundResult[], current: number | null, animateMs = 0): void {
    this.squares.replaceChildren(
      ...Array.from({ length: this.total }, (_, i) => {
        const r = results[i];
        const cls = r ? `sq tier-${r.tier ?? "miss"}` : i === current ? "sq sq-current" : "sq";
        return h("i", { class: cls });
      }),
    );
    this.label.textContent = current === null ? "DALIŞ BİTTİ" : `SORU ${current + 1} / ${this.total}`;
    const score = results.reduce((s, r) => s + r.points, 0);
    this.countTo(score, animateMs);
  }

  /** Skor ve derinlik sayaçları batış süresince birlikte sayar. */
  private countTo(target: number, ms: number): void {
    cancelAnimationFrame(this.anim);
    const from = this.shown;
    const t0 = performance.now();
    const step = () => {
      const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1;
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(from + (target - from) * eased);
      this.score.textContent = String(v);
      this.depth.textContent = `${depthMeters(v).toLocaleString("tr-TR")}m`;
      if (k < 1) this.anim = requestAnimationFrame(step);
      else this.shown = target;
    };
    step();
  }
}

export class Game {
  private readonly results: RoundResult[];
  private readonly hud: Hud;
  private cancelTimer: (() => void) | null = null;
  private stopped = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly scene: Scene,
    private readonly prompts: readonly PromptWithPack[],
    previous: readonly RoundResult[],
    private readonly hooks: GameHooks,
  ) {
    this.results = [...previous];
    this.hud = new Hud(prompts.length);
  }

  start(): void {
    this.scene.setPlayer(this.depth, 0);
    this.next();
  }

  stop(): void {
    this.stopped = true;
    this.cancelTimer?.();
  }

  private get depth(): number {
    return depthMeters(this.results.reduce((sum, r) => sum + r.points, 0));
  }

  private next(): void {
    if (this.stopped) return;
    const index = this.results.length;
    const prompt = this.prompts[index];
    if (!prompt) {
      this.hooks.onDone(this.results);
      return;
    }
    this.hooks.onOpen(index);
    this.round(prompt, index);
  }

  private round(prompt: PromptWithPack, index: number): void {
    this.scene.clearDynamic();
    this.scene.focus(this.depth, 0.26, 700);
    this.hud.update(this.results, index);

    const input = h("input", {
      class: "answer-input",
      type: "text",
      maxlength: MAX_ANSWER_LENGTH,
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      enterkeyhint: "go",
      "aria-label": "Cevabın",
      placeholder: "tek bir cevap yaz…",
      disabled: true,
    });
    const button = h("button", { class: "btn-dive", type: "submit", disabled: true }, "DAL");
    const ring = h("div", { class: "ring" });
    ring.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${RING_R}" class="ring-bg"/><circle cx="32" cy="32" r="${RING_R}" class="ring-fg" stroke-dasharray="${RING_C}" stroke-dashoffset="0"/></svg>`;
    const seconds = h("span", { class: "ring-sec", "aria-hidden": "true" }, String(ANSWER_MS / 1000));
    ring.append(seconds);
    const ringFg = ring.querySelector<SVGCircleElement>(".ring-fg")!;
    const bar = h("div", { class: "input-bar" });
    const feedback = h("p", { class: "feedback", "aria-live": "polite" });
    const pill = h("p", { class: "px-pill" }, "dalıyoruz · süre ", h("b", null, String(PREVIEW_MS / 1000)), " sn sonra başlıyor");
    const form = h("form", { class: "dock-form", autocomplete: "off" }, ring, h("div", { class: "input-wrap" }, input, bar), button);

    this.root.replaceChildren(
      this.hud.el,
      h(
        "section",
        { class: "stage" },
        h(
          "div",
          { class: "px-panel prompt-card enter" },
          h("p", { class: "prompt-label" }, `SORU ${index + 1} / ${this.prompts.length}`),
          h("h1", { class: "prompt-text" }, prompt.text),
          prompt.hint ? h("p", { class: "prompt-hint" }, `(${prompt.hint.replace(/^\((.*)\)$/, "$1")})`) : null,
          h("p", { class: "prompt-sub" }, "▼ nadir cevaplar daha derine ▼"),
        ),
      ),
      h("footer", { class: "dock" }, pill, feedback, form),
    );

    const matcher = new AnswerIndex(prompt.answers);
    let pending: Answer | null = null;
    let pendingInput = "";
    let lastMiss = "";
    let settled = false;

    const finish = (answer: Answer | null, raw: string, timedOut: boolean) => {
      if (settled) return;
      settled = true;
      this.cancelTimer?.();
      this.cancelTimer = null;
      const result: RoundResult = {
        promptId: prompt.id,
        input: raw.trim().slice(0, MAX_ANSWER_LENGTH),
        answerName: answer?.name ?? null,
        tier: answer?.tier ?? null,
        points: answer ? TIER_BY_ID[answer.tier].points : 0,
        timedOut,
      };
      this.results.push(result);
      this.hooks.onResult(result);
      void this.reveal(prompt, index, result);
    };

    input.addEventListener("input", () => {
      pending = null;
      feedback.textContent = "";
      feedback.className = "feedback";
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = input.value;
      if (input.disabled || !foldKey(raw)) return;
      if (pending && raw === pendingInput) return finish(pending, raw, false);
      const match = matcher.match(raw);
      if (match?.exact) return finish(match.answer, raw, false);
      if (match) {
        // Otomatik düzeltme sürprizi olmasın: düzeltilmiş cevap için ikinci onay.
        pending = match.answer;
        pendingInput = raw;
        feedback.className = "feedback feedback-fix";
        feedback.replaceChildren(`“${raw.trim()}” → `, h("b", null, `“${match.answer.name}”`), h("small", null, "onaylamak için tekrar gönder · ya da düzelt"));
        return;
      }
      lastMiss = raw;
      sound.miss();
      feedback.className = "feedback feedback-miss";
      feedback.textContent = `“${raw.trim()}”: yankı yok. tekrar dene`;
      input.classList.remove("shake");
      void input.offsetWidth;
      input.classList.add("shake");
      input.select();
    });

    const t0 = performance.now();
    let frame = 0;
    let phase: "preview" | "answer" = "preview";
    let lastSec = -1;
    const tick = () => {
      if (this.stopped) return;
      const elapsed = performance.now() - t0;
      if (phase === "preview") {
        const left = PREVIEW_MS - elapsed;
        pill.querySelector("b")!.textContent = String(Math.max(1, Math.ceil(left / 1000)));
        if (left <= 0) {
          phase = "answer";
          pill.remove();
          input.disabled = false;
          button.disabled = false;
          input.focus();
        }
      } else {
        const left = Math.max(0, ANSWER_MS - (elapsed - PREVIEW_MS));
        const k = left / ANSWER_MS;
        const sec = Math.ceil(left / 1000);
        seconds.textContent = String(sec);
        ringFg.setAttribute("stroke-dashoffset", String(RING_C * (1 - k)));
        bar.style.transform = `scaleX(${k})`;
        const low = left < 5_000;
        ring.classList.toggle("ring-low", low);
        bar.classList.toggle("input-bar-low", low);
        if (low && sec !== lastSec) sound.tick();
        lastSec = sec;
        if (left <= 0) {
          finish(null, lastMiss || input.value, true);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    this.cancelTimer = () => cancelAnimationFrame(frame);
  }

  private async reveal(prompt: PromptWithPack, index: number, result: RoundResult): Promise<void> {
    const base = this.depth - depthMeters(result.points);
    const tier = result.tier ? TIER_BY_ID[result.tier] : null;
    const card = this.root.querySelector(".prompt-card");
    card?.classList.add("leave");
    this.root.querySelector(".dock")?.replaceChildren();

    if (tier) {
      sound.blub();
      this.scene.showTierLines(base);
      const sinkMs = 900 + depthMeters(result.points) * 1.6;
      this.hud.update(this.results, index, sinkMs + 500);
      await this.scene.sinkChip(result.answerName!, base, this.depth, `tier-${tier.id}`);
    } else {
      this.hud.update(this.results, index);
      if (result.input) await this.scene.fizzle(result.input, base);
    }
    if (this.stopped) return;
    sound.tier(result.tier);

    const gem = prompt.answers.find((a) => a.tier === "hamsilyon");
    const last = index === this.prompts.length - 1;
    const next = h("button", { class: "btn-px", type: "button" }, last ? "SONUÇLAR ▼" : "SONRAKİ SORU ▼");
    next.addEventListener("click", () => this.next());

    this.root.querySelector(".stage")!.replaceChildren(
      h(
        "div",
        { class: `result tier-${result.tier ?? "miss"}`, "aria-live": "polite" },
        h("div", { class: "result-emoji", "aria-hidden": "true" }, tier ? tier.emoji : result.timedOut ? "⏱️" : "🫥"),
        h("h1", { class: "result-title" }, tier ? tier.label.toLocaleUpperCase("tr") : "SÜRE DOLDU"),
        result.answerName ? h("p", { class: "result-answer" }, `“${result.answerName}”`) : null,
        h("p", { class: "result-points" }, `+${result.points} PUAN`, tier ? ` · ${formatMeters(depthMeters(result.points))} dal` : ""),
        h("p", { class: "result-blurb" }, tier ? tier.blurb : result.input ? `Son denemen “${result.input}” listede yoktu.` : "Bu soruda yüzeyde kaldın."),
        gem && result.tier !== "hamsilyon" ? h("p", { class: "result-gem" }, "🌟 hamsilyonda bir: ", h("b", null, gem.name)) : null,
        !tier && result.input
          ? h("a", { class: "link-quiet", href: reportUrl(prompt, result.input), target: "_blank", rel: "noopener" }, "bu cevap kabul edilmeliydi →")
          : null,
      ),
    );
    this.root.querySelector(".dock")!.replaceChildren(next);
    next.focus();
  }
}

/** Cevaplar listesi için basamağa göre gruplanmış cevaplar (derinden sığa). */
export function answersByTier(prompt: PromptWithPack) {
  return [...TIERS].reverse().map((tier) => ({
    tier,
    names: prompt.answers.filter((a) => a.tier === tier.id).map((a) => a.name),
  }));
}
