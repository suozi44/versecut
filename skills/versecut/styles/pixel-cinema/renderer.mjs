/** A six-shot city nocturne, photographed on a six-device-pixel grid. */
import { clamp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  applyBayerDither32,
  boilStep,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "pixel-cinema",
  name: "16-Bit Pixel Cinema",
  nameZh: "精工 16-bit 像素电影",
  tokens: {
    bgBase: "#161B38",
    ink: "#FFF8DC",
    accent: "#F5C84C",
    hpGreen: "#7ED957",
    dangerRed: "#E84848",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.14,
    lightOpacity: 0.08,
    lightColor: "rgba(255, 240, 178, 0.72)",
    flashColor: "rgba(255, 244, 186, 0.85)",
    grainOpacity: 0.01,
  },
};

// A single indexed film stock: blue-violet shadows, verdigris half-tones, hot peach light.
const STOCK = [
  "121526",
  "1c2035",
  "292c45",
  "363852",
  "474860",
  "585c75",
  "747b91",
  "a3a7b1",
  "223649",
  "304c60",
  "42667a",
  "598797",
  "81c1bc",
  "b7ddca",
  "e5ddc4",
  "fff2cf",
  "443449",
  "604057",
  "80516a",
  "ae6c78",
  "d28b84",
  "edac90",
  "ffd4a0",
  "f4ba70",
  "553941",
  "80504e",
  "a96858",
  "be5058",
  "ee6a66",
  "904455",
  "497879",
  "e7a563",
];
const RGB = STOCK.map((c) => [0, 2, 4].map((n) => parseInt(c.slice(n, n + 2), 16)));
const C = STOCK.map((c) => "#" + c);
const plates = new Map(); // immutable dithered sets, one per scene and raster size
function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function rect(g, x, y, w, h, c) {
  g.fillStyle = C[c] || c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function line(g, x, y, X, Y, c) {
  x = Math.round(x);
  y = Math.round(y);
  X = Math.round(X);
  Y = Math.round(Y);
  const dx = Math.abs(X - x),
    dy = -Math.abs(Y - y),
    sx = x < X ? 1 : -1,
    sy = y < Y ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    rect(g, x, y, 1, 1, c);
    if (x === X && y === Y) break;
    const a = 2 * e;
    if (a >= dy) {
      e += dy;
      x += sx;
    }
    if (a <= dx) {
      e += dx;
      y += sy;
    }
  }
}
function glow(g, x, y, r) {
  const a = g.createRadialGradient(x, y, 0, x, y, r);
  a.addColorStop(0, "#fff4bbbd");
  a.addColorStop(0.38, "#efaa704f");
  a.addColorStop(1, "#f79b6a00");
  rect(g, x - r, y - r, r * 2, r * 2, a);
}
function towers(g, w, y, seed, near) {
  for (let x = -5, i = 0; x < w; i++) {
    const k = seed + i * 23,
      b = 6 + Math.floor(rand(k) * 18),
      h = 8 + Math.floor(rand(k + 4) * (near ? 29 : 18));
    rect(g, x, y - h, b, h, near ? 8 : 4);
    rect(g, x + 2, y - h - 2, b * 0.62, 2, near ? 9 : 5);
    if (i % 4 === 0) line(g, x + 3, y - h - 7, x + 3, y - h, 6);
    for (let j = 3; j < h - 2; j += 4)
      for (let v = 2; v < b - 2; v += 4)
        if (rand(k + j * 31 + v) > 0.59) rect(g, x + v, y - h + j, 2, 1, near ? (v % 3 ? 21 : 12) : 6);
    x += b + 1;
  }
}
function lamp(g, x, y, h) {
  rect(g, x, y - h, 2, h, 1);
  rect(g, x - 6, y - h, 8, 2, 3);
  rect(g, x - 7, y - h + 2, 5, 2, 23);
  glow(g, x - 5, y - h + 4, 15);
  rect(g, x - 6, y - h + 3, 4, 1, 15);
}
function shop(g, x, y, b, h) {
  rect(g, x, y - h, b, h, 2);
  rect(g, x + 3, y - h + 2, b - 6, 6, 25);
  rect(g, x + 4, y - h + 3, b - 8, 3, 22);
  for (let i = 0; i < 9; i++) rect(g, x + 6 + i * 3, y - h + 3, 1, 2, i % 3 ? 25 : 27);
  rect(g, x - 2, y - h + 9, b + 4, 4, 29);
  rect(g, x - 2, y - h + 9, b + 4, 1, 20);
  for (let z = 4; z < b - 8; z += 12) {
    rect(g, x + z, y - h + 15, 10, h - 19, 21);
    rect(g, x + z + 1, y - h + 16, 8, 4, 22);
    for (let j = 0; j < 3; j++) {
      rect(g, x + z + 2 + j * 2, y - 9 - (j % 2), 1, 4, j === 1 ? 30 : 26);
    }
    rect(g, x + z, y - 5, 10, 1, 24);
  }
  rect(g, x + 1, y - 2, b - 2, 2, 4);
  rect(g, x + b - 5, y - h - 10, 5, 16, 29);
  rect(g, x + b - 4, y - h - 9, 3, 13, 28);
}
// A can, a price rail and the return hatch must still read at native six-pixel resolution.
function vending(g, x, y) {
  const neon = g.createRadialGradient(x + 7, y - 15, 1, x + 7, y - 15, 22);
  neon.addColorStop(0, "#73e8dc99");
  neon.addColorStop(1, "#70e3e000");
  rect(g, x - 15, y - 37, 44, 44, neon);
  rect(g, x, y - 26, 17, 26, 1);
  rect(g, x + 1, y - 25, 15, 24, 10);
  rect(g, x + 2, y - 24, 13, 2, "#c3fff2");
  rect(g, x + 2, y - 21, 10, 12, 8);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 3; i++) {
      const X = x + 3 + i * 3,
        Y = y - 20 + j * 5;
      rect(g, X, Y, 2, 3, [13, 21, 12][(i + j) % 3]);
      rect(g, X, Y, 1, 1, 15);
    }
    rect(g, x + 2, y - 17 + j * 5, 10, 1, 12);
  }
  rect(g, x + 13, y - 17, 2, 4, 13);
  rect(g, x + 13, y - 11, 1, 1, 23);
  rect(g, x + 3, y - 7, 8, 1, 12);
  rect(g, x + 3, y - 6, 8, 3, 1);
  rect(g, x + 4, y - 2, 9, 1, 9);
}
// Paint the four-pixel mist cells only into the baked indexed plate. Their soft
// edge comes from the falloff, not from blurring the outlines of the actual lamp.
function sodiumMist(g, x, y) {
  for (let row = 0; row < 9; row++) {
    const d = row / 8,
      radius = 3 + 12 * d;
    for (let col = -4; col <= 4; col++) {
      const k = 1 - ((col * 4) / radius) ** 2;
      if (k > 0) rect(g, x + col * 4 - 2, y + row * 4, 4, 4, `rgba(251,182,104,${k * (0.27 - 0.16 * d)})`);
    }
  }
}
function neonRain(g, w, h, y, t) {
  const bx = Math.round(w * 0.55),
    by = Math.round(y * 0.89),
    B = Math.round(w * 0.4);
  const frame = Math.floor(t * 12);
  rect(g, bx + B - 5, by - 53, 1, 1, frame % 31 < 6 ? 28 : 25);
  for (let i = 0; i < 23; i++) {
    const d = (i + 1) / 24,
      side = i % 2,
      span = (side ? 14 : 20) * d;
    const X =
      (side ? bx - 10 : bx + B * 0.48) + (rand(i * 61 + 13) - 0.5) * span + Math.sin(frame * 0.21 + i) * 1.5;
    const Y = by + 4 + d * Math.min(h - by - 7, 48);
    rect(g, X - 1, Y, 2 + d * (side ? 5 : 10), 1, side ? (i % 5 ? 11 : 13) : i % 3 ? 26 : 21);
  }
  for (let i = 0; i < 8; i++) {
    const phase = (frame + i * 7) % 20,
      X = w * (0.09 + 0.82 * rand(i * 31 + 51)),
      Y = by + 7 + rand(i * 63 + 5) * (h - by - 10);
    if (phase < 3) {
      rect(g, X - 1, Y - 2, 1, 1, 14);
      rect(g, X + 2, Y - 1, 1, 1, 13);
    }
    if (phase < 10) {
      const r = 1 + (phase >> 1);
      rect(g, X - r, Y, 2, 1, 11);
      rect(g, X + r - 1, Y, 2, 1, 11);
      if (phase > 3) {
        rect(g, X - r + 2, Y + 1, 2 * r - 3, 1, 10);
        rect(g, X - 1, Y - 1, 3, 1, 10);
      }
    }
  }
}
function hills(g, w, y, phase, col, amp) {
  for (let x = 0; x < w; x++) {
    const edge = Math.round(
      y -
        amp *
          (0.48 +
            0.27 * Math.cos(x * 0.038 + phase) +
            0.2 * Math.sin(x * 0.093 + phase) +
            0.06 * Math.sin(x * 0.23)),
    );
    rect(g, x, edge, 1, y - edge + 1, col);
  }
}
function setPlate(w, h, scene, ground) {
  const key = [w, h, scene, ground].join("/");
  if (plates.has(key)) return plates.get(key);
  const canvas = surface(w, h),
    g = canvas.getContext("2d", { willReadFrequently: true }),
    y = ground;
  const dawn = scene === "rooftop-dawn",
    coast = scene === "starlight-horizon",
    desk = scene === "paper-letter";
  const sky = g.createLinearGradient(0, 0, 0, y);
  sky.addColorStop(0, C[dawn ? 4 : 0]);
  sky.addColorStop(0.55, C[dawn ? 19 : 3]);
  sky.addColorStop(1, C[dawn ? 22 : coast ? 18 : 11]);
  rect(g, 0, 0, w, h, sky);
  for (let i = 0; i < (dawn || desk ? 10 : coast ? 70 : 21); i++)
    rect(g, rand(i * 43 + 5) * w, rand(i * 9 + 6) * y * 0.68, 1, 1, i % 7 ? 6 : 14);
  if (dawn || coast) {
    const sx = w * (dawn ? 0.68 : 0.75),
      sy = y * (dawn ? 0.56 : 0.34);
    glow(g, sx, sy, dawn ? 30 : 14);
    for (let j = -9; j <= 9; j++) {
      const a = Math.floor(Math.sqrt(81 - j * j));
      rect(g, sx - a, sy + j, 2 * a + 1, 1, dawn ? 22 : 14);
    }
    for (let i = 0; i < (dawn ? 34 : 12); i++) {
      const x = rand(i * 7 + 2) * w,
        q = y * (0.21 + 0.36 * rand(i * 19 + 8));
      rect(g, x, q, 4 + rand(i * 11 + 8) * 32, 1, i % 4 ? (dawn ? 20 : 4) : dawn ? 22 : 6);
    }
    hills(g, w, y * 0.78, 3, dawn ? 18 : 5, 20);
    hills(g, w, y * 0.82, 0, dawn ? 16 : 8, 17);
  } else {
    towers(g, w, y * 0.64, 7, false);
    towers(g, w, y * 0.74, 61, true);
  }
  const floor = g.createLinearGradient(0, y * 0.72, 0, h);
  floor.addColorStop(0, C[coast ? 10 : desk ? 25 : 8]);
  floor.addColorStop(0.42, C[coast ? 8 : desk ? 24 : 2]);
  floor.addColorStop(1, C[0]);
  rect(g, 0, y * 0.82, w, h, floor);
  if (scene === "rainy-window") {
    // Shallow gutters hold a second, broken exposure of the storefront. Draw the
    // stone joints first so highlights can cross them without looking like a grid.
    for (let row = 0; row < 9; row++) {
      const ry = y * 0.88 + row * row * 1.25;
      let x = -10 - row * 2;
      for (let j = 0; x < w; j++) {
        const l = 7 + row * 3 + rand(71 * row + j * 41 + 3) * 13;
        rect(g, x, ry, l - 1, 1, row % 2 ? 3 : 9);
        rect(g, x + 1, ry + 1, 2, 1, 2);
        x += l + 2;
      }
    }
    const bx = Math.round(w * 0.55),
      by = Math.round(y * 0.89),
      B = Math.round(w * 0.4);
    shop(g, bx, by, B, 39);
    rect(g, bx - 5, by - 40, B + 9, 2, 1);
    rect(g, bx - 5, by - 40, B + 9, 1, 6);
    const door = bx + B * 0.68;
    rect(g, door, by - 25, 13, 24, 8);
    rect(g, door + 1, by - 24, 9, 16, 11);
    line(g, door + 1, by - 14, door + 7, by - 21, 13);
    rect(g, door + 10, by - 16, 1, 7, 22);
    for (let i = 0; i < 3; i++) {
      const sx = bx + 7 + i * 12;
      for (let k = 0; k < 4; k++) {
        rect(g, sx + k * 2, by - 14 - (k % 2), 1, 4, k % 2 ? 26 : 30);
      }
      rect(g, sx - 1, by - 10, 10, 1, 24);
    }
    // An independently illuminated cabinet stands outside the left jamb.
    vending(g, bx - 18, by);
    rect(g, bx + 4, by - 37, B - 9, 1, 15);
    for (let i = 14; i < B - 8; i += 19) rect(g, bx + i, by - 37, 1, 2, 26);
    line(g, bx + B - 5, by - 52, bx + B - 5, by - 40, 5);
    rect(g, bx - 3, by, B + 6, 2, 6);
    rect(g, bx - 4, by + 2, B + 8, 1, 1);
    for (let i = 0; i < 47; i++) {
      const k = i * 11 + 6,
        X = bx + rand(k) * B,
        Y = by + 4 + rand(k + 13) * Math.min(h - by, 39);
      rect(g, X, Y, 1 + rand(k + 9) * 6, 1, i % 4 ? 25 : 20);
    }
    for (let i = 0; i < 3; i++) {
      let lx = 0,
        ly = y * (0.19 + i * 0.027);
      for (let j = 1; j <= 11; j++) {
        const X = (w * j) / 11,
          Y = y * (0.19 + i * 0.027 + 0.057 * Math.sin((j * Math.PI) / 10));
        line(g, lx, ly, X, Y, 2);
        lx = X;
        ly = Y;
      }
    }
    const lampX = Math.min(w * 0.46, bx - 23);
    sodiumMist(g, lampX - 5, y * 0.94 - 31);
    lamp(g, lampX, y * 0.94, 35);
  }
  if (scene === "alley-lantern") {
    for (const side of [0, 1])
      for (let i = 0; i < 3; i++) {
        const b = w * (0.075 + 0.037 * i),
          x = side ? w - b * (3 - i) : b * (2 - i) - b * 0.55;
        shop(g, x, y * (0.78 + i * 0.095), b + 5, 23 + i * 11);
      }
    for (let i = 0; i < 7; i++) {
      const x = w * (0.04 + i * 0.15),
        ly = y * (0.25 + 0.1 * Math.sin(i * 0.53));
      if (i < 6) line(g, x, ly - 3, x + w * 0.15, y * (0.25 + 0.1 * Math.sin((i + 1) * 0.53)) - 3, 1);
      rect(g, x, ly, 4, 7, 27);
      rect(g, x + 1, ly + 1, 2, 5, 23);
      glow(g, x + 2, ly + 3, 8);
    }
  }
  if (scene === "station-train") {
    rect(g, 0, y * 0.66, w, 2, 8);
    rect(g, 0, y - 4, w, 6, 4);
    rect(g, 0, y - 5, w, 1, 22);
    for (let x = -10; x < w; x += 39) {
      rect(g, x, y * 0.33, 2, y * 0.48, 8);
      line(g, x, y * 0.43, x + 12, y * 0.33, 10);
    }
    rect(g, 0, y * 0.31, w * 0.82, 4, 1);
    rect(g, 0, y * 0.31 + 4, w * 0.82, 1, 12);
  }
  if (dawn) {
    rect(g, 0, y - 5, w, 6, 3);
    rect(g, 0, y - 6, w, 1, 21);
    for (let x = 0; x < w; x += 22) rect(g, x, y - 20, 1, 14, 3);
    rect(g, 0, y - 21, w, 1, 4);
    rect(g, 0, y - 14, w, 1, 4);
  }
  if (desk) {
    const x = w * 0.51;
    rect(g, 0, 0, w * 0.08, y, 24);
    rect(g, w * 0.46, 0, 3, y * 0.8, 24);
    rect(g, 0, y * 0.4, w, 2, 24);
    rect(g, 0, y * 0.8, w, 4, 26);
    rect(g, 0, y * 0.91, w, h, 24);
    rect(g, 0, y * 0.92, w, 2, 26);
    line(g, x + 24, y * 0.9, x + 31, y * 0.59, 25);
    line(g, x + 31, y * 0.59, x + 16, y * 0.5, 25);
    for (let j = 0; j < 7; j++) rect(g, x + 11 - j, y * 0.49 + j, 9 + j * 2, 1, j === 6 ? 22 : 10);
    glow(g, x + 14, y * 0.55 + 5, 26);
    for (let j = 0; j < 9; j++) rect(g, x + 6 - j * 0.7, y * 0.91 + j, 23, 1, 14);
    line(g, x + 5, y * 0.91 + 2, x + 14, y * 0.91 + 6, 26);
    line(g, x + 14, y * 0.91 + 6, x + 26, y * 0.91 + 2, 26);
    for (let i = 0; i < 3; i++) {
      rect(g, w * 0.83 - i, y * 0.91 - i * 3, 14 + i * 2, 3, i % 2 ? 30 : 29);
      rect(g, w * 0.83 - i + 1, y * 0.91 - i * 3 + 1, 12 + i * 2, 1, 13);
    }
  }
  if (!desk)
    for (let i = 0; i < 125; i++) {
      const x = rand(i * 23 + 6) * w,
        ry = y * (coast ? 0.83 : 0.97) + rand(i * 19 + 11) * (h - y * 0.84);
      const light =
        (scene === "rainy-window" && x > w * 0.55 && x < w * 0.93) || (coast && Math.abs(x - w * 0.75) < 15);
      rect(g, x, ry, 2 + rand(i * 27 + 7) * (light ? 10 : 7), 1, light ? (i % 3 ? 26 : 21) : i % 4 ? 3 : 9);
    }
  applyBayerDither32(g, w, h, RGB, 18);
  plates.set(key, canvas);
  return canvas;
}
// Hand-pixelled profile. Lit edges use amber, shadow contours shift to violet/teal.
const FIGURE = [
  "        hhHHhh",
  "      hhHHHHHHhh",
  "     hHHhHHHHhhhk",
  "    hhHhhhkkhFFfk",
  "    hhhhkkkfffFfk",
  "     hhkkkkffFfek",
  "      hkkkfsfffFFA",
  "       hkkfffffsk",
  "        hksfffAk",
  "       kTTttttk",
  "     kkTttttttGk",
  "    kTTtttwwwwtAk",
  "   kTttkwttwwwcGk",
  "  kTtk kcttwwccGk",
  " kTtk  kcttwwccck",
  "  kk   kctwwwcccGk",
  "      kcctwwwcckfA",
  "      kcctwwwcckfk",
  "     kccctwwwccGk",
  "     kccttwwwccGk",
  "    kcccttwwwccGk",
  "    kccttwwwwcccGk",
  "   kcccttwwwwcccGk",
  "    kkkkkcccttGGk",
  "      KbbK   Kbbk",
  "      KbbK   Kbbk",
  "      Kbk    Kbbk",
  "      Kbk    Kbbk",
  "     kbbk    Kbbk",
  "     kBBkk   kBBkk",
  "     kkkkk   kkkkkk",
];
const DYES = {
  h: 24,
  H: 26,
  k: 1,
  F: 22,
  f: 21,
  e: 1,
  s: 19,
  T: 9,
  t: 11,
  W: 13,
  w: 12,
  c: 30,
  K: 2,
  b: 4,
  B: 25,
};
function traveler(g, x, y, s, scene, frame) {
  const bob = frame % 17 < 3 ? -1 : 0;
  const ox = x - 10 * s,
    oy = y - (31 - bob) * s;
  // Adjacent runs must share snapped boundaries; rounding each span independently
  // used to leave transparent scanlines through the face and coat on fractional grids.
  const cell = (a, b, w, h, c) => {
    const l = Math.round(ox + a * s), top = Math.round(oy + b * s);
    rect(g, l, top, Math.round(ox + (a + w) * s) - l, Math.round(oy + (b + h) * s) - top, c);
  };
  const shopLight = scene === "rainy-window";
  for (let j = 0; j < FIGURE.length; j++)
    for (let i = 0; i < FIGURE[j].length; ) {
      const ch = FIGURE[j][i];
      let end = i + 1;
      while (FIGURE[j][end] === ch) end++;
      if (ch !== " ") {
        const dye = ch === "A" ? (shopLight ? 22 : 13) : ch === "G" ? (shopLight ? 23 : 12) : DYES[ch];
        cell(i, j, end - i, 1, ch === "e" && frame % 53 === 2 ? 25 : dye);
      }
      i = end;
    }
  const wind = Math.round(Math.sin(frame * 0.24));
  cell(1, 12, 5, 2, 9);
  cell(-2, 12 + wind, 4, 1, 11);
  if (scene === "rainy-window") {
    cell(19, -5, 1, 21, 25);
    cell(16, 15, 4, 1, 21);
    for (let j = 0; j < 8; j++) {
      const a = [2, 5, 8, 11, 13, 15, 16, 17][j];
      cell(18 - a, -12 + j, 2 * a + 1, 1, j < 3 ? 28 : 27);
      cell(18 - a, -12 + j, Math.max(1, a * 0.35), 1, 29);
      if (j > 2) cell(18 + j, -12 + j, 1, 1, 20);
    }
    cell(17, -13, 2, 1, 24);
    cell(1, -5, 34, 1, 29);
    for (const [a, b, offset] of [[9, -9, 2], [28, -9, 11], [18, -13, 16]]) {
      const phase = (frame + offset) % 21;
      if (phase < 3) {
        rect(g, ox + a*s - 1 - phase, oy + b*s - 1 - phase, 1, 1, 15);
        rect(g, ox + a*s + 2 + phase, oy + b*s - 1, 1, 1, 13);
      }
    }
  } else if (scene === "alley-lantern") {
    cell(17, 16, 4, 1, 23);
    cell(20, 17, 1, 3, 25);
    cell(18, 20, 5, 6, 26);
    cell(19, 21, 3, 4, 22);
    cell(18, 25, 5, 1, 24);
  }
}
function movement(g, w, h, y, scene, t) {
  if (scene === "station-train") {
    const pitch = 47,
      offset = Math.floor(t * 17) % pitch;
    for (let x = offset - pitch; x < w; x += pitch) {
      rect(g, x, y * 0.58, 46, y * 0.29, 10);
      rect(g, x + 1, y * 0.58 + 1, 44, 2, 13);
      rect(g, x, y * 0.8, 46, 2, 27);
      for (let j = 0; j < 4; j++) {
        rect(g, x + 4 + j * 10, y * 0.6 + 2, 7, 8, 21);
        rect(g, x + 5 + j * 10, y * 0.6 + 3, 5, 4, 22);
      }
      rect(g, x, y * 0.86, 46, 2, 1);
    }
  }
  if (scene === "rainy-window" || scene === "alley-lantern")
    for (let i = 0; i < 43; i++) {
      const x = (rand(i * 31 + 7) * w + t * 8) % w,
        ry = (rand(i * 43 + 3) * h + t * (41 + (i % 15))) % h;
      line(g, x, ry, x - 1, ry + 3, i % 4 ? 6 : 13);
      if (i < 10) {
        const f = (t * 1.6 + rand(i + 4)) % 1,
          px = rand(i * 7 + 4) * w,
          py = y + rand(i * 5 + 7) * (h - y);
        if (f < 0.42) {
          rect(g, px - 1 - f * 4, py - f * 2, 1, 1, 12);
          rect(g, px + 1 + f * 4, py - f * 2, 1, 1, 12);
        }
      }
    }
  if (scene === "starlight-horizon")
    for (let i = 0; i < 14; i++)
      rect(g, w * 0.73 + Math.sin(t + i * 1.7) * 7, y * 0.84 + i * 2, 1 + (i % 4), 1, i % 3 ? 11 : 13);
}

export function createPixelCinemaStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  let scratch;
  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'Microsoft YaHei', monospace",
        color: tokens.ink || "#FFFCE8",
        accentColor: tokens.accent || "#FCD652",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.04,
        carrier: "pixel-dialogue",
        textShadow: "2px 2px 0 #121024",
      };
    },
    render({ bgCtx, worldCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex } = state,
        {
          width: W,
          height: H,
          safeZone: { heroZone: z },
        } = geometry;
      const scene = resolveNarrativeScene(shot, shotIndex),
        px = 6,
        w = W / px,
        h = H / px;
      const ground = Math.floor(z.bottom / px) - 3,
        rain = scene === "rainy-window";
      const s =
        Math.min((((z.bottom - z.top) / px) * 0.72) / (rain ? 46 : 34), 1.9) * getFramingScale(shot?.framing);
      const x = Math.round(
        clamp(
          w * (scene === "station-train" ? 0.57 : 0.32),
          z.left / px + 15 * s + 1,
          z.right / px - (rain ? 27 : 15) * s - 1,
        ),
      );
      // This scratch raster is instance-local and fully overwritten on every seek.
      if (!scratch || scratch.width !== w || scratch.height !== h) scratch = surface(w, h);
      const g = scratch.getContext("2d");
      g.clearRect(0, 0, w, h);
      movement(g, w, h, ground, scene, tSec);
      rect(g, x - 7 * s, ground - 1, 16 * s, 2, 1);
      rect(g, x - 3 * s, ground + 1, 7 * s, 1, 2);
      traveler(g, x, ground, s, scene, boilStep(tSec, 12));
      // Contact-sheet edge number and a three-hole film gate; no game statistics.
      rect(g, 5, 5, 22, 7, 1);
      for (let j = 0; j < 3; j++) rect(g, 7 + j * 3, 7, 1, 3, 13);
      g.fillStyle = C[14];
      g.font = "5px monospace";
      g.fillText(String((shotIndex ?? 0) + 1).padStart(2, "0"), 18, 10);
      const plate = setPlate(w, h, scene, ground);
      bgCtx.save();
      bgCtx.imageSmoothingEnabled = false;
      // The landscape can now parallax independently of the traveler. The oversized
      // backing exposure only fills the camera margins; the middle stays exactly 6x.
      bgCtx.drawImage(plate, 0, 0, W + 2 * overscan, H + 2 * overscan);
      bgCtx.drawImage(plate, overscan, overscan, W, H);
      if (rain) {
        bgCtx.translate(overscan, overscan); bgCtx.scale(px, px);
        neonRain(bgCtx, w, h, ground, tSec);
      }
      bgCtx.restore();
      worldCtx.save();
      worldCtx.imageSmoothingEnabled = false;
      worldCtx.drawImage(scratch, 0, 0, W, H);
      applyAdaptToneGlaze(worldCtx, W, H, tokens, DEFAULT_META.tokens);
      worldCtx.restore();
      const left = 15 * s,
        right = (rain ? 27 : 15) * s,
        high = (rain ? 46 : 34) * s;
      return {
        heroBounds: [
          {
            id: "pixel-hero",
            label: "像素旅人",
            x: (x - left) * px,
            y: (ground - high) * px,
            w: (left + right) * px,
            h: high * px,
          },
        ],
      };
    },
  };
}
