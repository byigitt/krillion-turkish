import { LANDMARKS, MAX_SCORE, TIERS, depthMeters, formatMeters } from "../core/scoring.ts";
import { mulberry32 } from "../core/random.ts";
import { h } from "./dom.ts";
import { AMPHORA, BOAT, CLOUD, FISH, HAMSI, PLANE, SEAWEED, SUN } from "./sprites.ts";

export const PX_PER_M = 2;
const SKY_PX = 640;
const MAX_M = depthMeters(MAX_SCORE);
const WORLD_PX = SKY_PX + MAX_M * PX_PER_M + 480;

/** Derinliğe göre su rengi durakları (metre, renk). */
const WATER: readonly [number, string][] = [
  [0, "#2b86b8"],
  [40, "#1f6c9c"],
  [200, "#154d78"],
  [600, "#0e3256"],
  [1000, "#0a213d"],
  [2000, "#07152b"],
  [4000, "#050d1d"],
  [MAX_M, "#02050c"],
];

export function worldY(meters: number): number {
  return SKY_PX + meters * PX_PER_M;
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function html(markup: string, cls: string, style = ""): HTMLElement {
  const el = h("div", { class: cls, style });
  el.innerHTML = markup;
  return el;
}

export class Scene {
  private readonly world: HTMLElement;
  private readonly player: HTMLElement;
  private readonly you: HTMLElement;
  private readonly overlay: HTMLElement;
  private dynamic: HTMLElement[] = [];

  constructor(root: HTMLElement) {
    const rand = mulberry32(7);

    const landmarks = LANDMARKS.map((l, i) =>
      h(
        "div",
        { class: `landmark ${i % 2 ? "landmark-r" : "landmark-l"}`, style: `top:${worldY(l.meters)}px` },
        i % 2 ? `${l.text} · ${formatMeters(l.meters)} ──` : `── ${l.text} · ${formatMeters(l.meters)}`,
      ),
    );

    const ticks: HTMLElement[] = [];
    for (let m = 100; m <= MAX_M; m += 100) {
      ticks.push(h("div", { class: `tick${m % 500 ? "" : " tick-major"}`, style: `top:${worldY(m)}px` }, `-${m.toLocaleString("tr-TR")}m`));
    }

    const fish: HTMLElement[] = [];
    for (let i = 0; i < 26; i++) {
      // Sığda daha çok balık: karekök dağılımı.
      const m = 15 + Math.pow(rand(), 2.2) * 2400;
      const dur = 26 + rand() * 40;
      const flip = rand() < 0.5;
      const school = 1 + Math.floor(rand() * 3);
      const el = html(FISH.repeat(school), `swimmer${flip ? " swimmer-rev" : ""}`, `top:${worldY(m)}px;animation-duration:${dur}s;animation-delay:-${rand() * dur}s;--fish-o:${Math.max(0.15, 0.7 - m / 3000)}`);
      fish.push(el);
    }

    this.player = h("div", { class: "player" });
    this.player.innerHTML = HAMSI;
    this.you = h("div", { class: "you-marker" }, "◀ SEN");

    this.world = h(
      "div",
      { class: "world", style: `height:${WORLD_PX}px` },
      h(
        "div",
        { class: "sky", style: `height:${SKY_PX}px` },
        html(SUN, "sun-wrap"),
        html(CLOUD, "cloud-wrap c1"),
        html(CLOUD, "cloud-wrap c2"),
        html(CLOUD, "cloud-wrap c3"),
      ),
      h("div", {
        class: "sea",
        style: `top:${SKY_PX}px;height:${WORLD_PX - SKY_PX}px;background:linear-gradient(180deg, ${WATER.map(([m, c]) => `${c} ${m * PX_PER_M}px`).join(", ")})`,
      }),
      h("div", { class: "rays", style: `top:${SKY_PX}px` }),
      h("div", { class: "waves", style: `top:${SKY_PX - 10}px` }),
      html(BOAT, "boat-wrap", `top:${SKY_PX}px`),
      html(PLANE, "prop-wrap plane", `top:${worldY(25)}px`),
      html(AMPHORA + AMPHORA, "prop-wrap amphora", `top:${worldY(50)}px`),
      html(SEAWEED, "weed-wrap w1", `top:${worldY(90)}px`),
      html(SEAWEED, "weed-wrap w2", `top:${worldY(140)}px`),
      h("div", { class: "trench", style: `top:${worldY(MAX_M)}px` }),
      h("div", { class: "ruler" }, ticks, this.you),
      landmarks,
      fish,
      this.player,
    );

    this.overlay = h("div", { class: "fx" }, h("div", { class: "snow" }), h("div", { class: "scanlines" }), h("div", { class: "vignette" }));
    root.replaceChildren(this.world, this.overlay);
    this.setPlayer(0, 0);
    this.focus(0, 0.52, 0);
  }

  private duration(ms: number): number {
    return reducedMotion.matches ? 0 : ms;
  }

  /** Kamerayı `meters` derinliğini ekranın `anchor` (0..1) yüksekliğine getirecek şekilde kaydırır. */
  focus(meters: number, anchor: number, ms = 900): void {
    const y = anchor * window.innerHeight - worldY(meters);
    this.world.style.transition = `transform ${this.duration(ms)}ms cubic-bezier(.45,.05,.25,1)`;
    this.world.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    // Derinlikle kararan efektler (kar, vinyet) için 0..1.
    document.documentElement.style.setProperty("--abyss", Math.min(1, Math.sqrt(meters / MAX_M)).toFixed(3));
  }

  setPlayer(meters: number, ms = 900): void {
    const d = this.duration(ms);
    for (const el of [this.player, this.you]) {
      el.style.transition = `top ${d}ms cubic-bezier(.45,.05,.25,1)`;
      el.style.top = `${worldY(meters)}px`;
    }
    this.player.classList.toggle("player-surface", meters === 0);
  }

  /** Cevabın batacağı basamak çizgileri: `base` derinliğinden itibaren her basamağın puanı kadar aşağıda. */
  showTierLines(base: number): void {
    this.clearDynamic();
    for (const t of TIERS) {
      const line = h(
        "div",
        { class: `tier-line tier-${t.id}`, style: `top:${worldY(base + depthMeters(t.points))}px` },
        h("span", null, `${t.emoji} ${t.label.toLocaleUpperCase("tr")} · ${t.points}`),
      );
      this.dynamic.push(line);
      this.world.append(line);
    }
  }

  clearDynamic(): void {
    for (const el of this.dynamic) el.remove();
    this.dynamic = [];
  }

  /** Çizgiler ve etiket sonuç ekranına yer açmak için söner. */
  private fadeDynamic(): void {
    const els = this.dynamic;
    this.dynamic = [];
    for (const el of els) {
      el.classList.add("fade-out");
      setTimeout(() => el.remove(), this.duration(450));
    }
  }

  /** Cevap etiketini `from`'dan `to`'ya batırır; kamera onu takip eder. */
  async sinkChip(text: string, from: number, to: number, tierClass: string): Promise<void> {
    const chip = h("div", { class: `chip ${tierClass}`, style: `top:${worldY(from)}px` }, `“${text.toLocaleUpperCase("tr")}”`, h("span", { "aria-hidden": "true" }, " ▼"));
    this.dynamic.push(chip);
    this.world.append(chip);
    this.focus(from, 0.42, 500);
    await wait(this.duration(550));
    const ms = this.duration(900 + (to - from) * 1.6);
    chip.style.transition = `top ${ms}ms cubic-bezier(.5,0,.3,1)`;
    chip.style.top = `${worldY(to)}px`;
    this.focus(to, 0.42, ms);
    this.setPlayer(to, ms);
    this.bubbles(from, 14);
    await wait(ms + 150);
    chip.classList.add("chip-landed");
    await wait(this.duration(550));
    this.fadeDynamic();
  }

  /** Puan yoksa etiket yerinde söner. */
  async fizzle(text: string, at: number): Promise<void> {
    const chip = h("div", { class: "chip chip-miss", style: `top:${worldY(at)}px` }, `“${text.toLocaleUpperCase("tr")}”`);
    this.dynamic.push(chip);
    this.world.append(chip);
    this.focus(at, 0.42, 400);
    await wait(this.duration(900));
    this.fadeDynamic();
  }

  bubbles(meters: number, count: number): void {
    if (reducedMotion.matches) return;
    for (let i = 0; i < count; i++) {
      const b = h("i", {
        class: "bubble",
        style: `top:${worldY(meters) + Math.random() * 40}px;left:calc(50% + ${(Math.random() - 0.5) * 120}px);--s:${4 + Math.random() * 8}px;animation-delay:${Math.random() * 400}ms`,
      });
      this.world.append(b);
      b.addEventListener("animationend", () => b.remove());
    }
  }
}

export function wait(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  return promise;
}
