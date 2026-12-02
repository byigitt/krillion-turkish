import { describe, expect, it } from "vitest";
import { AnswerIndex } from "../src/core/match.ts";
import { foldKey } from "../src/core/normalize.ts";
import { diveNumber, extendSchedule, msUntilNextDive, pickFreshDay, promptsForDive } from "../src/core/schedule.ts";
import { Store } from "../src/core/storage.ts";
import { loadPool, loadSchedule } from "../src/data/load-fs.ts";

const POOL = loadPool();
const SCHEDULE = loadSchedule();
import type { Answer, PromptWithPack } from "../src/data/types.ts";

describe("foldKey", () => {
  it("Türkçe büyük/küçük harf ve klavyesiz yazımı eşitler", () => {
    expect(foldKey("ŞANLIURFA")).toBe("sanliurfa");
    expect(foldKey("sanliurfa")).toBe("sanliurfa");
    expect(foldKey("İzmir")).toBe(foldKey("izmir"));
    expect(foldKey("IĞDIR")).toBe("igdir");
  });

  it("kesme işaretli eki ve boşlukları atar", () => {
    expect(foldKey("Ankara'da")).toBe("ankara");
    expect(foldKey("Ankara’nın")).toBe("ankara");
    expect(foldKey("çiğ köfte")).toBe(foldKey("Çiğköfte"));
  });
});

describe("AnswerIndex", () => {
  const answers: Answer[] = [
    { name: "Kahramanmaraş", aliases: ["Maraş"], tier: "suru" },
    { name: "Van", tier: "plankton" },
    { name: "Bayburt", tier: "cokbilmis" },
    { name: "Bartın", tier: "nadir" },
    { name: "Batman", tier: "nadir" },
    { name: "Mersin", tier: "plankton" },
  ];
  const index = new AnswerIndex(answers);

  it("alias ve katlanmış yazımı tam eşleşme sayar", () => {
    expect(index.match("maras")).toMatchObject({ answer: { name: "Kahramanmaraş" }, exact: true });
  });

  it("uzun kelimede küçük yazım hatasını düzeltir", () => {
    expect(index.match("Kahramanmars")?.answer.name).toBe("Kahramanmaraş");
    expect(index.match("Baybrut")?.answer.name).toBe("Bayburt");
  });

  it("kısa kelimede bulanık eşleşme yapmaz", () => {
    expect(index.match("Vab")).toBeNull();
  });

  it("eşit uzaklıkta iki farklı cevap varsa reddeder", () => {
    // "Batrın" → Bartın: tek yer değiştirme, en yakın aday tek → kabul.
    expect(index.match("Batrın")?.answer.name).toBe("Bartın");
    // "Karntal": Kartal ve Kantal'a eşit uzaklıkta → reddet.
    const tie = new AnswerIndex([
      { name: "Kartal", tier: "plankton" },
      { name: "Kantal", tier: "hamsilyon" },
    ]);
    expect(tie.match("Karntal")).toBeNull();
  });

  it("çoğul eki atılmış hali dener", () => {
    const animals = new AnswerIndex([{ name: "Kedi", tier: "plankton" }, { name: "Köpek", tier: "plankton" }]);
    expect(animals.match("köpekler")?.answer.name).toBe("Köpek");
  });

  it("tamlama eki ve ünsüz yumuşamasını tolere eder", () => {
    const dishes = new AnswerIndex([
      { name: "Adana kebap", tier: "plankton" },
      { name: "Kayseri mantısı", tier: "suru" },
      { name: "Mercimek çorbası", tier: "plankton" },
      { name: "Ezogelin çorbası", tier: "plankton" },
    ]);
    expect(dishes.match("adana kebabı")?.answer.name).toBe("Adana kebap");
    expect(dishes.match("kayseri manti")?.answer.name).toBe("Kayseri mantısı");
    expect(dishes.match("mercimek corba")?.answer.name).toBe("Mercimek çorbası");
  });

  it("tek kelime bir cevabın adındaki kelimeyse kabul eder; birden çok uyarsa en yaygınını önerir", () => {
    const people = new AnswerIndex([
      { name: "Sezen Aksu", tier: "plankton" },
      { name: "Barış Manço", tier: "plankton" },
      { name: "Barış Akarsu", tier: "nadir" },
      { name: "Mercimek çorbası", tier: "plankton" },
      { name: "Ezogelin çorbası", tier: "plankton" },
    ]);
    expect(people.match("aksu")).toMatchObject({ answer: { name: "Sezen Aksu" }, exact: false });
    expect(people.match("mercimek")?.answer.name).toBe("Mercimek çorbası");
    expect(people.match("barış")?.answer.name).toBe("Barış Manço");
    expect(people.match("çorbası")).toBeNull();
  });

  it("sınıf kelimelerini ayırt edici saymaz, kelime alt kümesiyle eşleştirir", () => {
    const parks = new AnswerIndex([
      { name: "Göreme Tarihi Milli Parkı", tier: "plankton" },
      { name: "Kaçkar Dağları Milli Parkı", tier: "plankton" },
      { name: "Yozgat Çamlığı Milli Parkı", tier: "suru" },
    ]);
    expect(parks.match("Göreme Milli Parkı")?.answer.name).toBe("Göreme Tarihi Milli Parkı");
    expect(parks.match("kaçkar")?.answer.name).toBe("Kaçkar Dağları Milli Parkı");
    expect(parks.match("milli park")).toBeNull();

    const products = new AnswerIndex([
      { name: "Kayısı", tier: "plankton" },
      { name: "Fındık", tier: "plankton" },
      { name: "Çay", tier: "plankton" },
    ]);
    expect(products.match("Malatya kayısısı")?.answer.name).toBe("Kayısı");

    const meze = new AnswerIndex([
      { name: "Köz patlıcan", tier: "plankton" },
      { name: "Biber dolması", tier: "plankton" },
      { name: "Biber kavurma", tier: "suru" },
      { name: "Közlenmiş biber", aliases: ["Kırmızı biber közü"], tier: "suru" },
    ]);
    expect(meze.match("köz biber")?.answer.name).not.toBe("Köz patlıcan");
  });
});

describe("schedule", () => {
  it("gün İstanbul gece yarısında değişir (UTC 21:00)", () => {
    const before = new Date("2026-12-01T20:59:59Z");
    const after = new Date("2026-12-01T21:00:00Z");
    expect(diveNumber(before)).toBe(2);
    expect(diveNumber(after)).toBe(3);
    expect(msUntilNextDive(before)).toBe(1000);
  });

  it("lansmandan önce dalış #1 gösterilir", () => {
    expect(diveNumber(new Date("2026-11-29T12:00:00Z"))).toBe(1);
  });

  it("her gün 7 farklı soru verir; program bitince de", () => {
    for (const dive of [1, SCHEDULE.length, SCHEDULE.length + 1, 500]) {
      const ids = promptsForDive(dive, POOL, SCHEDULE).map((p) => p.id);
      expect(ids).toHaveLength(7);
      expect(new Set(ids).size).toBe(7);
    }
  });

  it("programı uzatmak var olan günleri değiştirmez ve tekrar etmez", () => {
    const extra: PromptWithPack[] = Array.from({ length: 9 }, (_, i) => ({
      id: `yeni-${i}`,
      pack: `p${i % 3}`,
      text: "x",
      answers: [],
    }));
    const extended = extendSchedule(SCHEDULE, [...POOL, ...extra]);
    expect(extended.slice(0, SCHEDULE.length)).toEqual(SCHEDULE.map((d) => [...d]));
    const flat = extended.flat();
    expect(new Set(flat).size).toBe(flat.length);
  });
});

describe("Store", () => {
  function memory() {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  }
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  const hit = (promptId: string) => ({ promptId, input: "x", answerName: "X", tier: "nadir" as const, points: 60, timedOut: false });

  it("yenilemede açık kalan soru süre dolmuş sayılır", () => {
    const backend = memory();
    const s1 = new Store(backend);
    const rec = s1.startDive(1, ids, false);
    s1.recordRound(rec, hit("a"));
    s1.openRound(rec, 1);

    const s2 = new Store(backend);
    const reloaded = s2.dive(1)!;
    s2.settleOpenRound(reloaded);
    expect(reloaded.results).toHaveLength(2);
    expect(reloaded.results[1]).toMatchObject({ promptId: "b", points: 0, timedOut: true });
  });

  it("ardışık günlük dalışlar seriyi artırır, arşiv etkilemez", () => {
    const s = new Store(memory());
    for (const [dive, archive] of [[1, false], [2, false], [5, true]] as const) {
      const rec = s.startDive(dive, ids, archive);
      for (const id of ids) s.recordRound(rec, hit(id));
    }
    expect(s.stats.streak).toBe(2);
    expect(s.stats.played).toBe(3);
    expect(s.stats.best).toBe(420);
    expect(s.currentStreak(3)).toBe(2);
    expect(s.currentStreak(4)).toBe(0);
  });
});

describe("normalize ek durumlar", () => {
  it("Roma rakamını, son ünsüzü ve kesmeli adları eşitler", () => {
    const sultans = new AnswerIndex([
      { name: "IV. Murad", tier: "suru" },
      { name: "II. Mehmed", aliases: ["Fatih"], tier: "plankton" },
      { name: "Shaquille O'Neal", tier: "plankton" },
    ]);
    expect(sultans.match("4. Murat")?.answer.name).toBe("IV. Murad");
    expect(sultans.match("2. mehmet")?.answer.name).toBe("II. Mehmed");
    expect(sultans.match("oneal")?.answer.name).toBe("Shaquille O'Neal");
    expect(foldKey("İstanbul'da")).toBe("istanbul");
  });
});

describe("çoğul adlı cevaplar", () => {
  it("tekil yazımı da kabul eder", () => {
    const peoples = new AnswerIndex([{ name: "Nogaylar", tier: "nadir" }, { name: "Çuvaşlar", tier: "hamsilyon" }]);
    expect(peoples.match("nogay")?.answer.name).toBe("Nogaylar");
    expect(peoples.match("Çuvaş")?.answer.name).toBe("Çuvaşlar");
  });
});

describe("düzeltme sınırları (canlı misses ve çapraz yanlış pozitif taramasından)", () => {
  it("Yunan / Yunanlı, Yunanlılar diye listelenen halkı bulur", () => {
    const civs = new AnswerIndex([{ name: "Antik Yunanlar", aliases: ["Yunanlılar"], tier: "suru" }, { name: "Hititler", tier: "plankton" }]);
    expect(civs.match("yunan")?.answer.name).toBe("Antik Yunanlar");
    expect(civs.match("Yunanlı")?.answer.name).toBe("Antik Yunanlar");
  });

  it("tek kelime yanlış cevaba çekmeden önce tüm girdiyi yazım hatası olarak düzeltir", () => {
    const asia = new AnswerIndex([{ name: "Güney Kore", aliases: ["Kore"], tier: "plankton" }, { name: "Kuzey Kore", tier: "suru" }]);
    expect(asia.match("Kuezy Kore")?.answer.name).toBe("Kuzey Kore");
  });

  it("kısa ya da ilk harfi farklı gerçek kelimeleri birbirine düzeltmez", () => {
    const names = new AnswerIndex([{ name: "Çınar", tier: "suru" }, { name: "Portekiz", tier: "suru" }, { name: "Canada", tier: "suru" }]);
    expect(names.match("Dinar")).toBeNull();
    expect(names.match("Portakal")).toBeNull();
    expect(names.match("Kanada")).toBeNull();
    expect(names.match("Portekzi")?.answer.name).toBe("Portekiz");
  });

  it("ters kelime eşleşmesi sadece iki kelimelik girdinin baş kelimesinde", () => {
    const pantry = new AnswerIndex([{ name: "Bulgur", tier: "suru" }, { name: "Türkiye", tier: "suru" }, { name: "Fasulye", tier: "suru" }]);
    expect(pantry.match("Horoz fasulyesi")?.answer.name).toBe("Fasulye");
    expect(pantry.match("Bulgurlu madımak")).toBeNull();
    expect(pantry.match("Türkiye Sınai Kalkınma Bankası")).toBeNull();
  });

  it("sınıf kelimesi eklenmiş adı bulur: Sakarya Nehri → Sakarya", () => {
    const rivers = new AnswerIndex([
      { name: "Sakarya", tier: "plankton" },
      { name: "Fırat", tier: "plankton" },
      { name: "Seyhan", aliases: ["Seyhan Nehri"], tier: "suru" },
      { name: "Ceyhan", aliases: ["Ceyhan Nehri"], tier: "suru" },
      { name: "Gediz", aliases: ["Gediz Nehri"], tier: "suru" },
    ]);
    expect(rivers.match("Sakarya Nehri")?.answer.name).toBe("Sakarya");
    expect(rivers.match("Fırat nehri")?.answer.name).toBe("Fırat");
    expect(rivers.match("Dicle Nehri")).toBeNull();
  });
});

describe("pickFreshDay (sonsuz program)", () => {
  it("program bitince her gün 7 farklı soru verir ve bir soruyu havuz dönmeden tekrar sormaz", () => {
    const lastUsed = new Map<string, number>();
    SCHEDULE.forEach((day, i) => day.forEach((id) => lastUsed.set(id, i + 1)));
    const cycle = Math.floor(POOL.length / 7);
    let minGap = Infinity;
    for (let d = SCHEDULE.length + 1; d <= SCHEDULE.length + 400; d++) {
      const day = pickFreshDay(d, POOL, lastUsed);
      expect(new Set(day.map((p) => p.id)).size).toBe(7);
      expect(new Set(day.map((p) => p.pack)).size).toBeGreaterThanOrEqual(5);
      for (const p of day) {
        const prev = lastUsed.get(p.id);
        if (prev !== undefined) minGap = Math.min(minGap, d - prev);
        lastUsed.set(p.id, d);
      }
    }
    expect(minGap).toBeGreaterThanOrEqual(cycle - 2);
  });

  it("aynı girdiyle aynı günü üretir", () => {
    const used = new Map<string, number>([["cografya-il", 3]]);
    expect(pickFreshDay(50, POOL, used).map((p) => p.id)).toEqual(pickFreshDay(50, POOL, used).map((p) => p.id));
  });
});
