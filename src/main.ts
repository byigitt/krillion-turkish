import "./styles.css";
import { diveDate, diveNumber, msUntilNextDive, promptsForDive, randomPrompts } from "./core/schedule.ts";
import {
  ANSWER_MS,
  MAX_SCORE,
  MISS_EMOJI,
  ROUNDS,
  TIERS,
  TIER_BY_ID,
  depthMeters,
  formatMeters,
  verdict,
} from "./core/scoring.ts";
import { shareText } from "./core/share.ts";
import { Store, diveScore, type RoundResult } from "./core/storage.ts";
import { POOL, SCHEDULE } from "./data/index.ts";
import type { PromptWithPack } from "./data/types.ts";
import { h } from "./ui/dom.ts";
import { Game, answersByTier } from "./ui/game.ts";
import { reportUrl } from "./ui/report.ts";
import { Sea } from "./ui/sea.ts";

const app = document.getElementById("app")!;
const sea = new Sea(document.getElementById("sea")!, document.getElementById("gauge")!);
const store = new Store();
let current: Game | null = null;
let clock = 0;

type Mode = { kind: "daily" | "archive"; dive: number } | { kind: "practice" };

function leave(): void {
  current?.stop();
  current = null;
  clearInterval(clock);
  window.scrollTo(0, 0);
}

function countdown(): HTMLElement {
  const el = h("span", { class: "countdown" });
  const update = () => {
    const s = Math.max(0, Math.floor(msUntilNextDive(new Date()) / 1000));
    el.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  };
  update();
  clock = window.setInterval(update, 1000);
  return el;
}

function button(label: string, onclick: () => void, cls = "btn"): HTMLButtonElement {
  return h("button", { class: cls, type: "button", onclick: () => onclick() }, label);
}

function statsPanel(today: number): HTMLElement {
  const s = store.stats;
  const tiers = [...TIERS.map((t) => ({ key: t.id, emoji: t.emoji, label: t.label })), { key: "miss" as const, emoji: MISS_EMOJI, label: "Kaçan" }];
  const total = tiers.reduce((sum, t) => sum + (s.tierCounts[t.key] ?? 0), 0);
  return h(
    "section",
    { class: "card stats", "aria-label": "İstatistikler" },
    h(
      "dl",
      { class: "stat-row" },
      [
        ["Dalış", s.played],
        ["Ortalama", s.played ? Math.round(s.totalScore / s.played) : 0],
        ["En iyi", s.best],
        ["Seri", store.currentStreak(today)],
        ["En uzun seri", s.maxStreak],
      ].map(([k, v]) => h("div", null, h("dd", null, v!), h("dt", null, k!))),
    ),
    total
      ? h(
          "ul",
          { class: "tier-dist" },
          tiers.map((t) => {
            const n = s.tierCounts[t.key] ?? 0;
            return h(
              "li",
              null,
              h("span", { class: "tier-dist-label" }, `${t.emoji} ${t.label}`),
              h("span", { class: "tier-dist-bar", style: `--w:${((n / total) * 100).toFixed(1)}%` }),
              h("span", { class: "tier-dist-n" }, n),
            );
          }),
        )
      : null,
  );
}

function home(): void {
  leave();
  sea.show(false);
  sea.setDepth(0);
  const today = diveNumber(new Date());
  const rec = store.dive(today);
  const primary = rec?.finished
    ? button("Bugünün sonucunu gör", () => summary({ kind: "daily", dive: today }), "btn btn-primary")
    : button(rec ? "Dalışa devam et ▼" : "Dalışa başla ▼", () => play({ kind: "daily", dive: today }), "btn btn-primary");

  app.replaceChildren(
    h(
      "section",
      { class: "hero" },
      h("h1", { class: "logo" }, "HAMSİLYON"),
      h("p", { class: "eyebrow" }, "GÜNLÜK DALIŞ"),
      h("p", { class: "tagline" }, `${ROUNDS} soru · ${ANSWER_MS / 1000} saniye · nadir cevap daha derine`),
    ),
    h(
      "section",
      { class: "card how" },
      h("h2", null, "Nasıl oynanır?"),
      h(
        "ul",
        null,
        h("li", null, `Günde ${ROUNDS} soru. Türkiye'de herkes için aynı.`),
        h("li", null, `Her soruda ${ANSWER_MS / 1000} saniye, tek cevap.`),
        h("li", null, "Nadir cevaplar çok puan getirir. Bariz olanlar yüzeyde kalır."),
        h("li", null, "“Kimse bunu bilmez” dediğin cevabı herkes biliyor olabilir. 🤡"),
        h("li", null, `Her puan seni 10 m indirir. ${MAX_SCORE} puan = ${formatMeters(depthMeters(MAX_SCORE))}, hendek tabanı.`),
        h("li", null, "Günde bir dalış. İkinci şans yok."),
      ),
      h(
        "ul",
        { class: "tier-legend" },
        TIERS.map((t) => h("li", null, h("span", { "aria-hidden": "true" }, t.emoji), ` ${t.label} `, h("b", null, t.points))),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      primary,
      h("p", { class: "muted" }, `Dalış #${today} · ${formatDate(diveDate(today))} · sonraki dalışa `, countdown()),
      h("div", { class: "actions-row" }, button("Arşiv", archive), button("Pratik ∞", () => play({ kind: "practice" }))),
    ),
    statsPanel(today),
    h("footer", { class: "footer muted" }, "Krillion'dan esinlenmiştir. Reklam yok, hesap yok; skorların sadece bu cihazda."),
  );
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function play(mode: Mode): void {
  leave();
  if (mode.kind === "practice") {
    const prompts = randomPrompts(POOL);
    current = new Game(app, sea, "Pratik", prompts, [], {
      onOpen() {},
      onResult() {},
      onDone: (results) => renderSummary(mode, prompts, results),
    });
    current.start();
    return;
  }
  const prompts = promptsForDive(mode.dive, POOL, SCHEDULE);
  const rec = store.startDive(mode.dive, prompts.map((p) => p.id), mode.kind === "archive");
  if (store.settleOpenRound(rec) || rec.finished) {
    summary(mode);
    return;
  }
  current = new Game(app, sea, `Dalış #${mode.dive}`, prompts, rec.results, {
    onOpen: (i) => store.openRound(rec, i),
    onResult: (r) => store.recordRound(rec, r),
    onDone: () => summary(mode),
  });
  current.start();
}

function summary(mode: { kind: "daily" | "archive"; dive: number }): void {
  const rec = store.dive(mode.dive);
  if (!rec) return home();
  const byId = new Map(POOL.map((p) => [p.id, p]));
  const prompts = rec.promptIds.map((id) => byId.get(id)).filter((p): p is PromptWithPack => !!p);
  renderSummary(mode, prompts, rec.results);
}

function renderSummary(mode: Mode, prompts: readonly PromptWithPack[], results: readonly RoundResult[]): void {
  leave();
  const score = results.reduce((sum, r) => sum + r.points, 0);
  const meters = depthMeters(score);
  sea.show(true);
  sea.setDepth(meters);

  const shareBtn =
    mode.kind === "practice"
      ? null
      : button("Paylaş", async () => {
          const text = shareText(mode.dive, results, location.origin + location.pathname);
          const coarse = matchMedia("(pointer: coarse)").matches;
          try {
            if (coarse && navigator.share) await navigator.share({ text });
            else {
              await navigator.clipboard.writeText(text);
              shareBtn!.textContent = "Kopyalandı ✓";
            }
          } catch {
            // Paylaşım iptal edildi.
          }
        }, "btn btn-primary");

  app.replaceChildren(
    h(
      "section",
      { class: "card summary" },
      h("p", { class: "eyebrow" }, mode.kind === "practice" ? "Pratik dalış" : `Dalış #${mode.dive} · ${formatDate(diveDate(mode.dive))}`),
      h("p", { class: "summary-score" }, score, h("small", null, ` / ${MAX_SCORE}`)),
      h("p", { class: "summary-depth" }, formatMeters(meters)),
      h("p", { class: "summary-verdict" }, verdict(score)),
      h("p", { class: "summary-grid", "aria-hidden": "true" }, results.map((r) => (r.tier ? TIER_BY_ID[r.tier].emoji : MISS_EMOJI)).join("")),
      h(
        "div",
        { class: "actions-row" },
        shareBtn,
        mode.kind === "practice" ? button("Yeniden dal ∞", () => play({ kind: "practice" }), "btn") : null,
        button("Ana sayfa", home),
      ),
    ),
    h(
      "section",
      { class: "card rounds" },
      h("h2", null, "Cevaplar"),
      prompts.map((p) => roundRow(p, results.find((r) => r.promptId === p.id))),
    ),
  );
}

function roundRow(prompt: PromptWithPack, r: RoundResult | undefined): HTMLElement {
  const tier = r?.tier ? TIER_BY_ID[r.tier] : null;
  return h(
    "details",
    { class: "round" },
    h(
      "summary",
      null,
      h("span", { class: "round-emoji", "aria-hidden": "true" }, tier?.emoji ?? MISS_EMOJI),
      h(
        "span",
        { class: "round-main" },
        h("span", { class: "round-prompt" }, prompt.text),
        h(
          "span",
          { class: "round-answer" },
          !r ? "—" : r.answerName ? `${r.answerName} · ${tier!.label}` : r.timedOut ? "Süre doldu" : `“${r.input}” · listede yok`,
        ),
      ),
      h("span", { class: "round-points" }, `+${r?.points ?? 0}`),
    ),
    h(
      "div",
      { class: "round-body" },
      answersByTier(prompt)
        .filter((g) => g.names.length)
        .map((g) =>
          h(
            "div",
            { class: `answer-group tier-${g.tier.id}` },
            h("h3", null, `${g.tier.emoji} ${g.tier.label} · ${g.tier.points}`),
            h("p", null, g.names.join(", ")),
          ),
        ),
      r && !r.answerName && r.input
        ? h("a", { class: "link-quiet", href: reportUrl(prompt, r.input), target: "_blank", rel: "noopener" }, "“" + r.input + "” kabul edilmeliydi →")
        : null,
    ),
  );
}

function archive(): void {
  leave();
  sea.show(false);
  sea.setDepth(0);
  const today = diveNumber(new Date());
  const items: HTMLElement[] = [];
  for (let n = today; n >= 1; n--) {
    const rec = store.dive(n);
    const label = rec?.finished ? `${diveScore(rec)} puan` : rec ? "yarıda" : n === today ? "bugün" : "oynanmadı";
    items.push(
      h(
        "li",
        null,
        button(`#${n} · ${formatDate(diveDate(n))} · ${label}`, () =>
          rec?.finished ? summary({ kind: rec.archive ? "archive" : "daily", dive: n }) : play({ kind: n === today ? "daily" : "archive", dive: n }),
        "btn btn-list"),
      ),
    );
  }
  app.replaceChildren(
    h(
      "section",
      { class: "card" },
      h("h2", null, "Arşiv"),
      h("p", { class: "muted" }, "Kaçırdığın dalışları ücretsiz oyna. Arşiv dalışları seriyi etkilemez."),
      h("ul", { class: "archive-list" }, items),
    ),
    h("div", { class: "actions" }, button("Ana sayfa", home)),
  );
}

home();
