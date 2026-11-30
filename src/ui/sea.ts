import { LANDMARKS, MAX_SCORE, depthMeters, formatMeters } from "../core/scoring.ts";
import { h } from "./dom.ts";

const MAX_METERS = depthMeters(MAX_SCORE);

/** Kök ölçek: sığ işaretler (25–332 m) üst üste binmesin. 0..1 */
export function gaugePosition(meters: number): number {
  return Math.sqrt(Math.min(meters, MAX_METERS) / MAX_METERS);
}

/** Yüzeyden hendeğe renk durakları (oklch: algısal olarak düzgün kararma). */
const STOPS: readonly [number, [number, number, number]][] = [
  [0, [0.62, 0.12, 225]],
  [0.25, [0.42, 0.1, 235]],
  [0.5, [0.27, 0.07, 250]],
  [0.75, [0.17, 0.04, 265]],
  [1, [0.1, 0.02, 275]],
];

function seaColor(t: number): string {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i]!;
    const [t0, c0] = STOPS[i - 1]!;
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      const mix = c0.map((v, j) => v + (c1[j]! - v) * k);
      return `oklch(${mix[0]!.toFixed(3)} ${mix[1]!.toFixed(3)} ${mix[2]!.toFixed(1)})`;
    }
  }
  return "oklch(0.1 0.02 275)";
}

export class Sea {
  private readonly marker: HTMLElement;
  private readonly readout: HTMLElement;

  constructor(
    private readonly sea: HTMLElement,
    private readonly gauge: HTMLElement,
  ) {
    this.marker = h("div", { class: "gauge-marker" }, "🐟");
    this.readout = h("div", { class: "gauge-readout" });
    const track = h(
      "div",
      { class: "gauge-track" },
      LANDMARKS.map((l) =>
        h(
          "div",
          { class: "gauge-mark", style: `top:${(gaugePosition(l.meters) * 100).toFixed(2)}%` },
          h("span", { class: "gauge-m" }, formatMeters(l.meters)),
          h("span", { class: "gauge-t" }, l.text),
        ),
      ),
      this.marker,
    );
    gauge.replaceChildren(this.readout, track);
    this.setDepth(0);
  }

  setDepth(meters: number): void {
    const t = gaugePosition(meters);
    this.sea.style.background = `linear-gradient(180deg, ${seaColor(t)} 0%, ${seaColor(Math.min(1, t + 0.25))} 100%)`;
    document.documentElement.style.setProperty("--depth", t.toFixed(3));
    this.marker.style.top = `${(t * 100).toFixed(2)}%`;
    this.readout.textContent = meters === 0 ? "YÜZEY" : formatMeters(meters);
  }

  show(visible: boolean): void {
    this.gauge.hidden = !visible;
  }
}

/** Geçilen en derin işaret (dar ekranda gauge yerine metin olarak). */
export function passedLandmark(meters: number): string | null {
  let last: string | null = null;
  for (const l of LANDMARKS) if (meters >= l.meters) last = l.text;
  return last;
}
