import "@fontsource/vt323/index.css";
import "./styles.css";
import { diveDate, diveNumber, msUntilNextDive } from "./core/schedule.ts";
import { ANSWER_MS, MAX_SCORE, MISS_EMOJI, ROUNDS, TIERS, TIER_BY_ID, depthMeters, formatMeters, verdict } from "./core/scoring.ts";
import { shareText } from "./core/share.ts";
import { Store, diveScore, type DiveRecord, type RoundResult } from "./core/storage.ts";
import type { PublicPrompt, RevealedPrompt } from "./data/types.ts";
import { getAnswers, getDay, getPractice, getStats, submitDive } from "./ui/api.ts";
import { renderCrowd } from "./ui/crowd.ts";
import { h } from "./ui/dom.ts";
import { Game, Hud } from "./ui/game.ts";
import { reportUrl } from "./ui/report.ts";
import { Scene } from "./ui/scene.ts";
import { sound } from "./ui/sound.ts";
import { track } from "./ui/track.ts";

const app = document.getElementById("app")!;
const scene = new Scene(document.getElementById("scene")!);
const store = new Store();
let current: Game | null = null;
let clock = 0;
/** Her ekran değişiminde artar; geç gelen ağ yanıtları eski ekrana yazmasın. */
let navToken = 0;

type Mode = { kind: "daily" | "archive"; dive: number } | { kind: "practice" };

function leave(screen: "home" | "game" | "scroll"): void {
  navToken++;
  current?.stop();
  current = null;
  clearInterval(clock);
  scene.clearDynamic();
  app.className = `screen-${screen}`;
  document.documentElement.dataset.screen = screen;
  app.scrollTo(0, 0);
}

function button(label: string, onclick: () => void, cls = "btn-px btn-sm"): HTMLButtonElement {
  return h("button", { class: cls, type: "button", onclick: () => onclick() }, label);
}

function soundToggle(): HTMLButtonElement {
  const b = h("button", { class: "icon-btn sound-btn", type: "button", "aria-pressed": String(!sound.muted) });
  const paint = () => {
    b.textContent = sound.muted ? "🔇" : "🔊";
    b.setAttribute("aria-label", sound.muted ? "Sesi aç" : "Sesi kapat");
  };
  paint();
  b.addEventListener("click", () => {
    sound.toggle();
    paint();
  });
  return b;
}

function countdown(): HTMLElement {
  const el = h("b", { class: "countdown" });
  const update = () => {
    const s = Math.max(0, Math.floor(msUntilNextDive(new Date()) / 1000));
    el.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  };
  update();
  clock = window.setInterval(update, 1000);
  return el;
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function statsBody(today: number): HTMLElement {
  const s = store.stats;
  const rows = [...TIERS.map((t) => ({ key: t.id, emoji: t.emoji, label: t.label })), { key: "miss" as const, emoji: MISS_EMOJI, label: "Kaçan" }];
  const total = rows.reduce((sum, t) => sum + (s.tierCounts[t.key] ?? 0), 0);
  return h(
    "div",
    { class: "stats" },
    h(
      "dl",
      { class: "stat-row" },
      [
        ["DALIŞ", s.played],
        ["ORTALAMA", s.played ? Math.round(s.totalScore / s.played) : 0],
        ["EN İYİ", s.best],
        ["SERİ", store.currentStreak(today)],
        ["EN UZUN", s.maxStreak],
      ].map(([k, v]) => h("div", null, h("dd", null, v!), h("dt", null, k!))),
    ),
    total
      ? h(
          "ul",
          { class: "tier-dist" },
          rows.map((t) => {
            const n = s.tierCounts[t.key] ?? 0;
            return h(
              "li",
              { class: `tier-${t.key}` },
              h("span", null, `${t.emoji} ${t.label}`),
              h("span", { class: "tier-dist-bar", style: `--w:${((n / total) * 100).toFixed(1)}%` }),
              h("span", null, n),
            );
          }),
        )
      : h("p", { class: "muted" }, "İlk dalışından sonra istatistiklerin burada."),
  );
}

function home(): void {
  leave("home");
  scene.setPlayer(0, 0);
  scene.focus(0, 0.5, 1200);
  const today = diveNumber(new Date());
  const rec = store.dive(today);
  const primary = rec?.finished
    ? button("▼ BUGÜNÜN SONUCU ▼", () => summary({ kind: "daily", dive: today }), "btn-px btn-hero")
    : button(rec ? "▼ DALIŞA DEVAM ▼" : "▼ DALIŞA BAŞLA ▼", () => play({ kind: "daily", dive: today }), "btn-px btn-hero");

  app.replaceChildren(
    h("div", { class: "corner corner-r" }, soundToggle()),
    h(
      "section",
      { class: "hero" },
      h("h1", { class: "logo", "data-text": "HAMSİLYON" }, "HAMSİLYON"),
      h("p", { class: "subtitle" }, "GÜNLÜK DALIŞ"),
      h("p", { class: "tagline" }, `${ROUNDS} soru · ${ANSWER_MS / 1000} saniye · nadir cevap daha derine`),
    ),
    h(
      "section",
      { class: "below" },
      h(
        "details",
        { class: "px-details" },
        h("summary", null, "NASIL OYNANIR"),
        h(
          "ul",
          { class: "how" },
          h("li", null, `Günde ${ROUNDS} soru. Türkiye'de herkes için aynı.`),
          h("li", null, `Her soruda ${ANSWER_MS / 1000} saniye. Listede olmayan cevapta tekrar dene.`),
          h("li", null, "Nadir cevaplar çok puan getirir. Bariz olanlar yüzeyde kalır."),
          h("li", null, "“Bunu kimse bilmez” dediğin cevabı herkes biliyor olabilir. 🤡"),
          h("li", null, `Her puan 10 m. ${MAX_SCORE} puan = ${formatMeters(depthMeters(MAX_SCORE))}, hendek tabanı.`),
          h("li", null, "Günde bir dalış. İkinci şans yok."),
        ),
        h(
          "ul",
          { class: "tier-legend" },
          TIERS.map((t) => h("li", { class: `tier-${t.id}` }, h("span", { "aria-hidden": "true" }, t.emoji), ` ${t.label} `, h("b", null, t.points))),
        ),
      ),
      h("details", { class: "px-details" }, h("summary", null, "İSTATİSTİKLER"), statsBody(today)),
      primary,
      h(
        "div",
        { class: "home-row" },
        h("span", { class: "dive-no" }, `DALIŞ #${today} · sonraki `, countdown()),
        h("div", { class: "home-links" }, button("ARŞİV ⟲", archive), button("PRATİK ∞", () => play({ kind: "practice" }))),
      ),
      h("p", { class: "footer" }, "Krillion'dan esinlenmiştir · reklam yok · hesap yok · anonim istatistik"),
    ),
  );
}

/** Ağdan yüklerken ekranı tutar; bağlantı yoksa tekrar dene ekranı; kullanıcı bu sırada ekran değiştirdiyse null. */
async function load<T>(fetcher: () => Promise<T | null>, retry: () => void): Promise<T | null> {
  const token = ++navToken;
  app.replaceChildren(h("p", { class: "px-pill loading" }, "dalış hazırlanıyor…"));
  const value = await fetcher();
  if (token !== navToken) return null;
  if (value === null) {
    app.replaceChildren(
      h(
        "section",
        { class: "px-panel archive enter" },
        h("p", { class: "prompt-label" }, "BAĞLANTI YOK"),
        h("p", { class: "muted" }, "Dalış sunucusuna ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene."),
        button("TEKRAR DENE", retry),
        button("ANA SAYFA", home),
      ),
    );
  }
  return value;
}

/** Kayıtlı dalışın soru sırasını korur (sunucu günü sabitlediği için normalde zaten aynıdır). */
function inOrder(prompts: readonly PublicPrompt[], ids: readonly string[]): PublicPrompt[] {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

async function play(mode: Mode): Promise<void> {
  leave("game");
  const done = (results: readonly RoundResult[]) =>
    track("dalis-bitti", { mod: mode.kind, skor: results.reduce((s, r) => s + r.points, 0) });
  if (mode.kind === "practice") {
    const prompts = await load(getPractice, () => void play(mode));
    if (!prompts) return;
    track("dalis-basla", { mod: mode.kind });
    current = new Game(app, scene, prompts, [], {
      onOpen() {},
      onResult() {},
      onDone: (results) => {
        done(results);
        renderSummary(mode, prompts, results);
        void revealAnswers(prompts.map((p) => p.id));
      },
    });
    current.start();
    return;
  }
  const day = await load(() => getDay(mode.dive), () => void play(mode));
  if (!day) return;
  const existing = store.dive(mode.dive);
  const prompts = existing ? inOrder(day, existing.promptIds) : day;
  const rec = store.startDive(mode.dive, prompts.map((p) => p.id), mode.kind === "archive");
  if (store.settleOpenRound(rec) || rec.finished) {
    void summary(mode);
    return;
  }
  track("dalis-basla", { mod: mode.kind });
  current = new Game(app, scene, prompts, rec.results, {
    onOpen: (i) => store.openRound(rec, i),
    onResult: (r) => store.recordRound(rec, r),
    onDone: (results) => {
      done(results);
      void summary(mode);
    },
  });
  current.start();
}

async function summary(mode: { kind: "daily" | "archive"; dive: number }): Promise<void> {
  const rec = store.dive(mode.dive);
  if (!rec) return home();
  leave("scroll");
  const day = await load(() => getDay(mode.dive), () => void summary(mode));
  if (!day) return;
  renderSummary(mode, inOrder(day, rec.promptIds), rec.results);
  // Bugünün cevapları sunucuda ancak dalış gönderildikten sonra açılır: önce gönder, sonra cevapları iste.
  await loadCrowd(rec);
  await revealAnswers(rec.promptIds);
}

/** Günlük dalışı bir kez gönderir; arşiv ya da daha önce gönderilmiş dalış için sadece okur. */
async function loadCrowd(rec: DiveRecord): Promise<void> {
  const picks = rec.results.map((r) => ({ promptId: r.promptId, answerName: r.answerName, points: r.points }));
  const canSubmit = !rec.archive && !rec.submitted && rec.dive === diveNumber(new Date());
  const stats = canSubmit ? await submitDive(rec.dive, picks) : await getStats(rec.dive);
  if (canSubmit && stats) store.markSubmitted(rec);
  if (!stats) {
    app.querySelector(".crowd")?.remove();
    return;
  }
  renderCrowd(app, stats, picks, !!rec.submitted);
}

/** Cevap listelerini sunucudan alıp tur satırlarına yerleştirir. */
async function revealAnswers(ids: readonly string[]): Promise<void> {
  const revealed = new Map((await getAnswers(ids)).map((p) => [p.id, p]));
  for (const body of app.querySelectorAll<HTMLElement>(".round-body[data-prompt]")) {
    const prompt = revealed.get(body.dataset.prompt!);
    const result = currentResults.find((r) => r.promptId === body.dataset.prompt);
    body.replaceChildren(
      ...(prompt ? answerList(prompt, result) : [h("p", { class: "muted" }, "Cevaplar dalışın sunucuya ulaşınca açılır.")]),
    );
  }
}

/** Özet ekranındaki sonuçlar: cevaplar geç geldiğinde satırları doldurmak için. */
let currentResults: readonly RoundResult[] = [];

function renderSummary(mode: Mode, prompts: readonly PublicPrompt[], results: readonly RoundResult[]): void {
  leave("scroll");
  currentResults = results;
  const score = results.reduce((sum, r) => sum + r.points, 0);
  const meters = depthMeters(score);
  scene.setPlayer(meters, 0);
  scene.focus(meters, 0.3, 900);
  const hud = new Hud(results.length || ROUNDS);
  hud.update(results, null, 0);

  const shareBtn =
    mode.kind === "practice"
      ? null
      : button(
          "PAYLAŞ",
          async () => {
            track("paylas");
            const text = shareText(mode.dive, results, location.origin + location.pathname);
            try {
              if (matchMedia("(pointer: coarse)").matches && navigator.share) await navigator.share({ text });
              else {
                await navigator.clipboard.writeText(text);
                shareBtn!.textContent = "KOPYALANDI ✓";
              }
            } catch {
              // Paylaşım iptal edildi.
            }
          },
          "btn-dive btn-share",
        );

  app.replaceChildren(
    hud.el,
    h(
      "section",
      { class: "px-panel summary enter" },
      h("p", { class: "prompt-label" }, mode.kind === "practice" ? "PRATİK DALIŞ" : `DALIŞ #${mode.dive} · ${formatDate(diveDate(mode.dive)).toLocaleUpperCase("tr")}`),
      h("p", { class: "summary-score" }, score, h("small", null, ` / ${MAX_SCORE}`)),
      h("p", { class: "summary-depth" }, formatMeters(meters)),
      h("p", { class: "summary-verdict" }, verdict(score)),
      h(
        "div",
        { class: "squares squares-lg", "aria-hidden": "true" },
        results.map((r) => h("i", { class: `sq tier-${r.tier ?? "miss"}` })),
      ),
      mode.kind === "practice" ? null : h("div", { class: "crowd" }, h("p", { class: "crowd-sub" }, "dalgıçlar sayılıyor…")),
      h(
        "div",
        { class: "summary-actions" },
        shareBtn,
        mode.kind === "practice" ? button("YENİDEN DAL ∞", () => play({ kind: "practice" })) : button("ARŞİV ⟲", archive),
        button("ANA SAYFA", home),
      ),
    ),
    h(
      "section",
      { class: "px-panel rounds" },
      h("h2", { class: "prompt-label" }, "CEVAPLAR"),
      prompts.map((p) => roundRow(p, results.find((r) => r.promptId === p.id))),
    ),
  );
}

function roundRow(prompt: PublicPrompt, r: RoundResult | undefined): HTMLElement {
  const tier = r?.tier ? TIER_BY_ID[r.tier] : null;
  return h(
    "details",
    { class: `round tier-${r?.tier ?? "miss"}` },
    h(
      "summary",
      null,
      h("i", { class: `sq tier-${r?.tier ?? "miss"}` }),
      h(
        "span",
        { class: "round-main" },
        h("span", { class: "round-prompt" }, prompt.text),
        h(
          "span",
          { class: "round-answer" },
          !r ? "—" : r.answerName ? `${r.answerName} · ${tier!.label}` : r.input ? `“${r.input}” · listede yok` : "süre doldu",
        ),
        h("span", { class: "round-crowd", "data-crowd": prompt.id }),
      ),
      h("b", { class: "round-points" }, `+${r?.points ?? 0}`),
    ),
    h("div", { class: "round-body", "data-prompt": prompt.id }, h("p", { class: "muted" }, "cevaplar yükleniyor…")),
  );
}

/** Orijinaldeki gibi: mücevher ilginç bilgisiyle en üstte, gerisi puana (sonra alfabeye) göre, oyuncunun cevabı işaretli. */
function answerList(prompt: RevealedPrompt, r: RoundResult | undefined): HTMLElement[] {
  const gem = prompt.answers.find((a) => a.tier === "hamsilyon");
  const rest = prompt.answers
    .filter((a) => a !== gem)
    .sort((a, b) => TIER_BY_ID[b.tier].points - TIER_BY_ID[a.tier].points || a.name.localeCompare(b.name, "tr"));
  return [
    ...(gem
      ? [
          h(
            "div",
            { class: `catch catch-gem tier-hamsilyon${gem.name === r?.answerName ? " catch-you" : ""}` },
            h("span", { class: "catch-emoji", "aria-hidden": "true" }, "🌟"),
            h("span", { class: "catch-main" }, h("b", null, gem.name, gem.name === r?.answerName ? h("em", null, "SEN") : null), gem.fact ? h("small", null, gem.fact) : null),
            h("span", { class: "catch-pts" }, "+100"),
          ),
        ]
      : []),
    h(
      "ul",
      { class: "catch-list" },
      rest.map((a) => {
        const t = TIER_BY_ID[a.tier];
        return h(
          "li",
          { class: `catch tier-${a.tier}${a.name === r?.answerName ? " catch-you" : ""}` },
          h("span", { class: "catch-emoji", "aria-hidden": "true" }, t.emoji),
          h("span", { class: "catch-main" }, a.name, a.name === r?.answerName ? h("em", null, "SEN") : null),
          h("span", { class: "catch-pts" }, `+${t.points}`),
        );
      }),
    ),
    ...(r && !r.answerName && r.input
      ? [h("a", { class: "link-quiet", href: reportUrl(prompt, r.input), target: "_blank", rel: "noopener" }, `“${r.input}” kabul edilmeliydi →`)]
      : []),
  ];
}

function archive(): void {
  leave("scroll");
  scene.setPlayer(0, 0);
  scene.focus(0, 0.25, 900);
  const today = diveNumber(new Date());
  const items: HTMLElement[] = [];
  for (let n = today; n >= 1; n--) {
    const rec = store.dive(n);
    const label = rec?.finished ? `${diveScore(rec)} puan` : rec ? "yarıda" : n === today ? "bugün" : "oynanmadı";
    items.push(
      h(
        "li",
        null,
        button(
          `#${n} · ${formatDate(diveDate(n))} · ${label}`,
          () => (rec?.finished ? summary({ kind: rec.archive ? "archive" : "daily", dive: n }) : play({ kind: n === today ? "daily" : "archive", dive: n })),
          "btn-px btn-list",
        ),
      ),
    );
  }
  app.replaceChildren(
    h(
      "section",
      { class: "px-panel archive enter" },
      h("h2", { class: "prompt-label" }, "ARŞİV"),
      h("p", { class: "muted" }, "Kaçırdığın dalışları ücretsiz oyna. Arşiv dalışları seriyi etkilemez."),
      h("ul", { class: "archive-list" }, items),
      button("ANA SAYFA", home),
    ),
  );
}

home();
