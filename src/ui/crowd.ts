import { type DiveStats, type Pick, crowdView } from "../core/crowd.ts";
import { MAX_SCORE } from "../core/scoring.ts";
import { h } from "./dom.ts";

const W = 520;
const H = 110;
const BIN = 25;

/** Skor dağılımı eğrisi: 25 puanlık kutular, 3'lü kayan ortalamayla yumuşatılmış. Sadece sayılardan üretilir. */
function curve(stats: DiveStats, me: number): string {
  const bins = new Array<number>(MAX_SCORE / BIN + 1).fill(0);
  for (const [score, n] of Object.entries(stats.scores)) bins[Math.min(bins.length - 1, Math.floor(Number(score) / BIN))]! += n;
  const smooth = bins.map((_, i) => ((bins[i - 1] ?? 0) + 2 * bins[i]! + (bins[i + 1] ?? 0)) / 4);
  const peak = Math.max(1, ...smooth);
  const x = (score: number) => (score / MAX_SCORE) * W;
  const pts = smooth.map((v, i) => `${x(i * BIN).toFixed(1)},${(H - 14 - (v / peak) * (H - 28)).toFixed(1)}`);
  const ticks = [0, 100, 200, 300, 400, 500, 600, 700]
    .map((t) => `<text x="${x(t)}" y="${H}" text-anchor="middle">${t}</text>`)
    .join("");
  return `<svg class="crowd-curve" viewBox="-12 0 ${W + 24} ${H + 4}" aria-hidden="true">
    <polygon points="0,${H - 14} ${pts.join(" ")} ${W},${H - 14}" class="crowd-fill"/>
    <polyline points="${pts.join(" ")}" class="crowd-line"/>
    <line x1="${x(me)}" x2="${x(me)}" y1="8" y2="${H - 14}" class="crowd-me"/>
    <text x="${x(me)}" y="${H - 16}" dx="4" class="crowd-me-label">SEN</text>
    ${ticks}
  </svg>`;
}

/**
 * Özet kartındaki topluluk bölümünü ve tur satırlarındaki "N oyuncu daha seçti" yazılarını doldurur.
 * `included`: oyuncunun kendi sonucu istatistikte sayılı mı.
 */
export function renderCrowd(root: HTMLElement, stats: DiveStats, picks: readonly Pick[], included: boolean): void {
  const view = crowdView(stats, picks, included);
  const me = picks.reduce((s, p) => s + p.points, 0);
  const slot = root.querySelector<HTMLElement>(".crowd");
  if (slot) {
    const graph = h("div");
    graph.innerHTML = curve(stats, me);
    slot.replaceChildren(
      h(
        "div",
        { class: "crowd-inner" },
        view.betterThan === null
          ? h("p", { class: "crowd-head" }, "BU DALIŞI İLK SEN TAMAMLADIN")
          : h("p", { class: "crowd-head" }, "SENDEN SIĞDA KALAN OYUNCU: ", h("b", null, `%${Math.round(view.betterThan * 100)}`)),
        view.others ? graph : null,
        h("p", { class: "crowd-sub" }, `${view.others.toLocaleString("tr-TR")} oyuncu daha bu dalışı yaptı`),
      ),
    );
  }
  for (const el of root.querySelectorAll<HTMLElement>("[data-crowd]")) {
    const n = view.sameAnswer[el.dataset.crowd!];
    el.textContent = n === undefined ? "" : n === 0 ? "bunu bir tek sen buldun" : `${n.toLocaleString("tr-TR")} oyuncu daha bunu seçti`;
  }
}
