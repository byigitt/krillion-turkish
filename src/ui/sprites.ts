/**
 * Piksel sanat: her karakter bir renk, "." saydam. Yatay aynı renkli komşular tek <rect>'e birleştirilir.
 * Çıktı statik ve bize ait SVG metni; kullanıcı girdisi içermez.
 */
function sprite(rows: readonly string[], palette: Record<string, string>, scale: number, cls = ""): string {
  const width = Math.max(...rows.map((r) => r.length));
  let rects = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      let run = 1;
      while (row[x + run] === ch) run++;
      const fill = palette[ch];
      if (fill) rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`;
      x += run;
    }
  });
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${rows.length}" width="${width * scale}" height="${rows.length * scale}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

/** Türk bayraklı Karadeniz balıkçı teknesi. */
export const BOAT = sprite(
  [
    "...........mfffffff...........",
    "...........mffwwfff...........",
    "...........mfwffwfwf..........",
    "...........mffwwfff...........",
    "...........mfffffff...........",
    "...........m..................",
    "...........m..................",
    "........cccccccccc............",
    "........cyyccyycdc............",
    "........cccccccccc............",
    "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
    ".bbbbbbbbbbbbbbbbbbbbbbbbbbbbH",
    "..HHHHHHHHHHHHHHHHHHHHHHHHHHH.",
    "...dddddddddddddddddddddddddd.",
    "....dddddddddddddddddddddddd..",
  ],
  { m: "#13202f", f: "#e30a17", w: "#ffffff", c: "#24384f", y: "#ffd84d", d: "#0b1526", H: "#f2f5fa", b: "#1f5fa8" },
  5,
  "boat",
);

/** Hamsi: mavi-yeşil sırt, gümüş yan çizgi. Sağa bakar. */
export const HAMSI = sprite(
  [
    "t...bbbbbbbbbb....",
    "tt.bbbbbbbbbbbbb..",
    "tttsssssssssssseb.",
    "tttxxxxxxxxxxxxsss",
    "tt.lllllllllllll..",
    "t....llllllllll...",
  ],
  { t: "#8fb3cf", b: "#3a6f9a", s: "#c9d6e3", x: "#f4f8fc", l: "#e3ecf5", e: "#0b1526" },
  4,
  "hamsi",
);

export const SUN = sprite(
  [
    "....yyyy....",
    "..yyyyyyyy..",
    ".yyyyyyyyyy.",
    ".yyyyyyyyyy.",
    "yyyyyyyyyyyy",
    "yyyyyyyyyyyy",
    "yyyyyyyyyyyy",
    "yyyyyyyyyyyy",
    ".yyyyyyyyyy.",
    ".yyyyyyyyyy.",
    "..yyyyyyyy..",
    "....yyyy....",
  ],
  { y: "#ffe08a" },
  10,
  "sun",
);

export const CLOUD = sprite(
  [
    "........wwww..............",
    "......wwwwwwww....www.....",
    "....wwwwwwwwwwwwwwwwwww...",
    "..wwwwwwwwwwwwwwwwwwwwwww.",
    "wwwwwwwwwwwwwwwwwwwwwwwwww",
    "ssssssssssssssssssssssssss",
  ],
  { w: "#ffffff", s: "#d6e6f5" },
  8,
  "cloud",
);

export const FISH = sprite([".ddddd.d", "dddddddd", ".ddddd.d"], { d: "currentColor" }, 4, "fish");

/** Uluburun batığından bir amfora. */
export const AMPHORA = sprite(
  [
    "..aaa..",
    "a.aoa.a",
    "a.aoa.a",
    ".aaaaa.",
    "aaoaaaa",
    "aaoaaaa",
    "aaoaaaa",
    ".aoaaa.",
    ".aaaaa.",
    "..aaa..",
    "...a...",
  ],
  { a: "#8a4a2b", o: "#a85c36" },
  4,
  "prop",
);

/** Kaş'taki batık Dakota (C-47). */
export const PLANE = sprite(
  [
    "...........pp...........",
    "..........pppp..........",
    "pppppppppppppppppppppppp",
    "...........pppp.........",
    "...pppppppppppppppppp...",
    "..ppwpwpwpwpwpwpppppppp.",
    "...pppppppppppppppppp...",
    "...........pp...........",
  ],
  { p: "#24414d", w: "#3f6b7a" },
  5,
  "prop",
);

export const SEAWEED = sprite(
  [
    "..g.....",
    ".gg..g..",
    ".g..gg..",
    ".gg.g...",
    "..ggg..g",
    "...g..gg",
    "...gggg.",
    "...gg...",
    "..gg....",
    "..g.....",
    "..gg....",
    "...g....",
  ],
  { g: "currentColor" },
  8,
  "weed",
);
