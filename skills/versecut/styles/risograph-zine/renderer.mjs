/** Three spot inks on uncoated stock. */
import { clamp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  drawRegistrationMark,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "risograph-zine",
  name: "Risograph Indie Zine",
  nameZh: "孔版印刷（Risograph）",
  tokens: {
    bgBase: "#FAF6EA",
    indigo: "#26389E",
    fluoPink: "#FF3888",
    yellow: "#FFE234",
    paperWhite: "#FAF6EA",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.06,
    lightOpacity: 0.04,
    lightColor: "rgba(255, 224, 108, 0.72)",
    flashColor: "rgba(255, 114, 174, 0.78)",
    grainOpacity: 0.055,
  },
};

const TAU = Math.PI * 2;
function plate(g, ink, pts) {
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(...pts[0]);
  for (const p of pts.slice(1)) {
    if (p.length === 4) g.quadraticCurveTo(...p);
    else if (p.length === 6) g.bezierCurveTo(...p);
    else g.lineTo(...p);
  }
  g.closePath();
  g.fill();
}
function rule(g, c, x, y, X, Y, l = 2) {
  g.strokeStyle = c;
  g.lineWidth = l;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(X, Y);
  g.stroke();
}
function disk(g, c, x, y, r) {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
function box(g, c, x, y, w, h) {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}
// One fading dot screen per ink, not thousands of individual paths per video frame.
const screens = new Map();
function dotScreen(ink) {
  if (screens.has(ink)) return screens.get(ink);
  const c = document.createElement("canvas");
  c.width = 240;
  c.height = 240;
  const g = c.getContext("2d");
  g.fillStyle = ink;
  g.beginPath();
  for (let j = 0; j < 32; j++)
    for (let i = -1; i < 32; i++) {
      const x = i * 8 + (j % 2) * 4,
        y = j * 8,
        r = (0.3 + 3.5 * Math.pow(1 - j / 32, 1.3)) * (0.86 + 0.23 * rand((i + 31) * 79 + j * 43));
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
  g.fill();
  // Arbitrary custom inks should not make the module cache grow without bound.
  if (screens.size >= 12) screens.delete(screens.keys().next().value);
  screens.set(ink, c);
  return c;
}
function screen(g, ink, x, y, w, h) {
  const tile = dotScreen(ink);
  for (let i = 0; i < w; i += 240) {
    const a = Math.min(240, w - i);
    g.drawImage(tile, 0, 0, a, 240, x + i, y, a, h);
  }
}
// A stationary pair of ink pick-up/drop-out masks. Make the stock once and the
// native pattern once per context; scrubbing must never change the paper tooth.
let tooth;
const surfacePatterns = new WeakMap();
function dryStock(g) {
  if (!g.createPattern) return;
  if (!tooth) {
    tooth = document.createElement("canvas");
    tooth.width = 112;
    tooth.height = 112;
    const a = tooth.getContext("2d");
    for (let i = 0; i < 1100; i++) {
      const k = i * 23 + 19,
        w = 0.7 + rand(k + 2) * 2.2;
      box(a, i % 3 ? "#35225952" : "#fff6d5bc", 112 * rand(k), 112 * rand(k + 1), w, w * (0.35 + rand(k + 3)));
    }
  }
  if (!surfacePatterns.has(g)) surfacePatterns.set(g, g.createPattern(tooth, "repeat"));
  return surfacePatterns.get(g);
}
function crossingScreens(g, w, h, inks) {
  for (const [x, y, tilt, ink, opacity] of [
    [0.01, 0.46, -0.32, inks[0], 0.25],
    [0.2, 0.045, 0.28, inks[1], 0.17],
  ]) {
    g.save();
    g.translate(w * x, h * y);
    g.rotate(tilt);
    g.globalAlpha = opacity;
    screen(g, ink, -w * 0.23, 0, w * 1.25, h * 0.095);
    g.restore();
  }
}
function roofs(g, x, y, w, scale, c, accent) {
  let i = 0;
  while (x < w) {
    const n = 17 * i + 6,
      b = (28 + rand(n) * 62) * scale,
      ht = (28 + rand(n + 2) * 85) * scale;
    const peak = y - ht;
    plate(g, c, [
      [x, y],
      [x, peak + 10],
      [x + b * 0.32, peak - 6],
      [x + b * 0.62, peak + 2],
      [x + b, peak],
      [x + b, y],
    ]);
    if (i % 3 === 0) {
      box(g, c, x + b * 0.64, peak - 14 * scale, 6 * scale, 18 * scale);
      rule(g, c, x + b * 0.23, peak, x + b * 0.23, peak - 26 * scale, 2 * scale);
    }
    if (i % 4 !== 1)
      for (let j = 0; j < 3; j++)
        box(g, accent, x + b * (0.16 + j * 0.23), peak + 19 * scale, 3 * scale, 9 * scale);
    x += b - 1;
    i++;
  }
}
function burst(g, x, y, r, t, inks) {
  const [pink, blue, yellow] = inks;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24 + 0.025 * j + t * 0.035,
        l = r * (0.65 + 0.35 * rand(i * 9 + 2));
      const ix = x + 4 * j,
        iy = y - 2 * j;
      rule(
        g,
        j ? pink : yellow,
        ix + Math.cos(a) * l * 0.26,
        iy + Math.sin(a) * l * 0.26,
        ix + Math.cos(a) * l,
        iy + Math.sin(a) * l,
        3,
      );
      if (i % 4 === 0) disk(g, blue, ix + Math.cos(a) * (l + 9), iy + Math.sin(a) * (l + 9), 2.5);
    }
}
const ISSUES = {
  "rainy-window": ["01", "WINDOW SEAT"],
  "station-train": ["02", "LAST SERVICE"],
  "alley-lantern": ["03", "NIGHT WALK"],
  "rooftop-dawn": ["04", "DAYBREAK"],
  "paper-letter": ["05", "AIR MAIL"],
  "starlight-horizon": ["06", "NIGHT TIDE"],
};
function illustration(g, w, h, scene, t, inks, paper) {
  const [pink, blue, yellow] = inks,
    X =
      w *
      ({ "station-train": 0.78, "starlight-horizon": 0.65, "alley-lantern": 0.7, "paper-letter": 0.65 }[
        scene
      ] ?? 0.68),
    Y = h * (scene === "starlight-horizon" ? 0.29 : 0.37),
    R = Math.min(w, h) * (scene === "station-train" ? 0.14 : scene === "rooftop-dawn" ? 0.205 : 0.177),
    base = h * 0.72;
  g.save();
  g.globalCompositeOperation = "multiply";
  crossingScreens(g, w, h, inks);
  disk(g, yellow, X + 6, Y - 3, R);
  g.save();
  g.clip();
  g.translate(X, Y + R * 0.09);
  g.rotate(-0.12);
  screen(g, pink, -1.2 * R, -0.06 * R, 2.4 * R, R * 1.05);
  g.restore();
  // A print cut across the disk rather than a uniform wallpaper of dots.
  g.globalAlpha = 0.17;
  plate(g, blue, [
    [0, base],
    [w * 0.69, h * 0.38],
    [w, h * 0.45],
    [w, base],
  ]);
  g.globalAlpha = 1;
  if (scene === "rainy-window") {
    g.globalAlpha = 0.7;
    for (let i = 0; i < 36; i++) {
      const x = rand(i * 17 + 5) * w,
        y = (rand(i * 37 + 5) * 0.58 * h + t * 22) % (0.66 * h);
      rule(g, blue, x, y, x - 12, y + 37, 1.6);
    }
    g.globalAlpha = 1;
    roofs(g, 0, base, w, 1.2, blue, paper);
    box(g, blue, w * 0.77, h * 0.13, 10, h * 0.53);
    box(g, blue, w * 0.77, h * 0.32, w * 0.22, 7);
  } else if (scene === "station-train") {
    plate(g, blue, [
      [0, h * 0.33],
      [w * 0.78, h * 0.18],
      [w * 0.74, h * 0.22],
      [0, h * 0.39],
    ]);
    const y = base - h * 0.15;
    box(g, pink, 0, y, w, h * 0.105);
    box(g, yellow, 0, y + 6, w, h * 0.1);
    for (let x = ((t * 35) % 98) - 98; x < w; x += 98) {
      box(g, blue, x, y + 13, 62, h * 0.051);
      box(g, paper, x + 6, y + 17, 13, 4);
    }
    rule(g, blue, 0, base, w, base - 24, 7);
  } else if (scene === "paper-letter") {
    g.save();
    g.translate(X, Y + R * 0.19);
    g.rotate(-0.22);
    const a = R * 1.42,
      b = R * 0.8;
    box(g, pink, -a / 2 + 7, -b / 2 + 7, a, b);
    g.globalCompositeOperation = "source-over";
    box(g, paper, -a / 2, -b / 2, a, b);
    g.globalCompositeOperation = "multiply";
    rule(g, blue, -a / 2, -b / 2, 0, 6, 3);
    rule(g, blue, 0, 6, a / 2, -b / 2, 3);
    box(g, pink, a * 0.27, -b * 0.39, a * 0.14, b * 0.24);
    g.restore();
    for (let i = 0; i < 3; i++)
      rule(g, blue, w * 0.63, base - 32 + i * 9, w * 0.89 - i * 21, base - 38 + i * 9, 2);
  } else if (scene === "starlight-horizon") {
    plate(g, blue, [
      [0, base - 3],
      [w * 0.18, base - 52],
      [w * 0.36, base - 15],
      [w * 0.55, base - 66],
      [w * 0.73, base - 41],
      [w, base - 95],
      [w, base],
      [0, base],
    ]);
    for (let i = 0; i < 21; i++) {
      const x = rand(i * 7 + 2) * w,
        y = rand(i * 13 + 4) * h * 0.5;
      rule(g, blue, x - 4, y, x + 4, y, 2);
      rule(g, blue, x, y - 6, x, y + 6, 2);
    }
  } else {
    g.globalAlpha = 0.47;
    roofs(g, 0, base - 31, w, 0.92, pink, yellow);
    g.globalAlpha = 1;
    roofs(g, -12, base, w, 1.27, blue, paper);
    if (scene === "rooftop-dawn") {
      burst(g, w * 0.78, h * 0.28, R * 0.76, t, inks);
      burst(g, w * 0.18, h * 0.32, R * 0.38, -t, inks);
    } else {
      g.strokeStyle = blue;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, h * 0.2);
      g.quadraticCurveTo(w * 0.5, h * 0.41, w, h * 0.19);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const f = (i + 0.5) / 6,
          y = h * (0.2 + 0.42 * f * (1 - f));
        rule(g, blue, w * f, y, w * f, y + 15);
        disk(g, pink, w * f, y + 25, 12 + (i % 2) * 4);
      }
    }
  }
  g.restore();
  g.save();
  // A squeezed, inverted city under the baseline. Let it dissolve well before the lyric.
  if (scene === "rooftop-dawn" || scene === "alley-lantern") {
    g.save(); g.globalAlpha = .13; g.translate(0, base + 6); g.scale(1, -.33);
    roofs(g, -12, 0, w, 1.27, blue, paper); g.restore();
  }
  // A short second impression peeks out from one side of the blue dot, not a fourth ink.
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = 0.17;
  screen(g, pink, -2.7, base + 7, w + 3, h * 0.116);
  g.globalAlpha = 0.28;
  screen(g, blue, 0, base + 5, w, h * 0.14);
  g.restore();
}
// A fashion croquis cut into three stencils: a single long gesture from hat to heel.
function walker(g, t, leap, { indigo: b, fluoPink: p, yellow: y, paperWhite: white }) {
  const wind = Math.sin(t * 2.1) * 3,
    shift = leap ? 6 : 0;
  const tail = [
    [-10, -149],
    [-33, -150, -62, -135 + wind, -100, -157 + wind],
    [-83, -136 + wind],
    [-98, -130 + wind],
    [-61, -119, -39, -141, -9, -136],
  ];
  plate(g, b, [
    [-13, -146],
    [-51, -135, -61, -147 + wind, -103, -130 + wind],
    [-69, -147 + wind, -51, -155, -14, -151],
  ]);
  plate(g, p, tail);
  plate(g, "#ffd4c9", [
    [-96, -151 + wind],
    [-66, -135 + wind, -43, -144, -21, -144],
    [-47, -138, -75, -134 + wind, -96, -151 + wind],
  ]);
  // Each leg is a separate continuous brush shape, with tapered ankles, exposed
  // socks and an ink-trapped rubber sole; no ball-and-stick joints on the leap.
  const knee = leap ? [-50, -44] : [-27, -42],
    heel = leap ? [-90, -47] : [-37, -9];
  const [kx, ky] = knee,
    [hx, hy] = heel,
    fx = leap ? 64 : 32,
    fy = -14;
  if (leap) {
    for (const [x, y0, len] of [
      [-106, -44, 20],
      [-102, -39, 12],
      [-88, -88, 28],
      [-96, -83, 16],
      [40, -10, 27],
      [49, -5, 25],
    ]) {
      rule(g, p, x, y0, x + len, y0 - 1, 1.6);
      rule(g, b, x + 4, y0 + 2.5, x + len * 0.75, y0 + 1.8, 0.7);
    }
  }
  plate(g, b, [
    [-18, -94],
    [0, -90, 9, -77, 3, -67],
    [kx + 12, ky + 6, kx + 3, ky + 10, kx - 4, ky + 9],
    [hx - 2, hy + 3],
    [hx, hy - 3],
    [kx - 3, ky - 1],
    [kx + 9, ky - 11, -23, -85, -18, -94],
  ]);
  plate(g, b, [
    [-7, -82],
    [8, -97, 18, -91, 24, -78],
    [fx - 17, -60, fx - 14, -58, fx - 13, -53],
    [fx + 3, fy + 1],
    [fx - 2, fy + 4],
    [fx - 23, -48],
    [fx - 27, -54, 18, -58, -7, -68],
  ]);
  plate(g, "#7160ad", [
    [-6, -77],
    [18, -70, fx - 20, -59, fx - 16, -53],
    [fx - 21, -54],
    [18, -63, -6, -77],
  ]);
  for (const [x, y0, flip] of [
    [hx, hy, -1],
    [fx, fy, 1],
  ]) {
    g.save();
    g.translate(x, y0);
    g.scale(flip, 1);
    plate(g, white, [
      [-2, -5],
      [4, -5],
      [6, 1],
      [-1, 2],
    ]);
    plate(g, p, [
      [-2, 1],
      [5, 0],
      [12, 4, 18, 4, 21, 7],
      [22, 9],
      [-3, 9],
    ]);
    plate(g, b, [
      [-3, -1],
      [4, -2],
      [9, 3],
      [18, 2, 22, 5, 21, 7],
      [3, 8],
      [-4, 6],
    ]);
    rule(g, white, 7, 2, 10, 0, 0.9);
    rule(g, white, 10, 3, 13, 1, 0.8);
    g.restore();
  }
  const coat = [
    [-17, -145],
    [1, -151],
    [17, -141],
    [23, -110],
    [6, -76],
    [-20, -78],
    [-40, -74, -57, -85, -64, -89],
    [-43, -99, -31, -137, -17, -145],
  ];
  g.save();
  g.translate(3, -2);
  plate(g, p, coat);
  g.restore();
  plate(g, y, coat);
  g.save();
  g.clip();
  g.globalCompositeOperation = "multiply";
  plate(g, p, [
    [-64, -94],
    [-14, -131],
    [-27, -81],
    [-60, -72],
  ]);
  g.translate(-67, -91);
  g.scale(0.18, 0.18);
  screen(g, b, 0, 0, 530, 170);
  g.restore();
  plate(g, b, [
    [-17, -143],
    [-7, -147],
    [-4, -133],
    [-23, -109],
    [-17, -131],
    [-25, -131],
  ]);
  plate(g, p, [
    [-2, -139],
    [13, -138],
    [25, -119],
    [43 + shift, -128],
    [47 + shift, -122],
    [22, -106],
    [15, -107],
  ]);
  plate(g, b, [
    [43 + shift, -128],
    [48 + shift, -132],
    [51 + shift, -137, 53 + shift, -135],
    [52 + shift, -131],
    [59 + shift, -134, 61 + shift, -131],
    [59 + shift, -127, 54 + shift, -124],
    [47 + shift, -122],
  ]);
  plate(g, b, [
    [-4, -181],
    [-24, -187, -32, -167, -50, -165],
    [-65, -163, -69, -170 + wind, -82, -163 + wind],
    [-72, -165 + wind, -68, -154 + wind, -59, -156],
    [-68, -151, -80, -153 + wind, -87, -147 + wind],
    [-68, -151 + wind, -57, -141, -44, -149],
    [-28, -159, -24, -147, -7, -153],
    [8, -163],
  ]);
  plate(g, "#7351a3", [
    [-71, -161 + wind],
    [-54, -153, -49, -165, -34, -166],
    [-43, -160, -52, -153, -59, -155],
  ]);
  rule(g, b, -25, -105, -13, -111, 1.6);
  rule(g, b, -25, -103, -14, -108, 0.65);
  plate(g, p, [
    [1, -151],
    [9, -149],
    [5, -139],
    [-1, -145],
  ]);
  rule(g, "#ffeb9a", 20, -116, 26, -111, 1.1);
  // Broader cheek and a rounded, lifted bill; the nose is a small break in the keyline.
  const profile = [
    [12, -172],
    [13, -168, 17, -165],
    [19, -163, 14, -162],
    [14, -154, 5, -153],
  ];
  plate(g, white, [
    [-14, -180],
    [4, -182, 11, -179, 12, -172],
    ...profile.slice(1),
    [1, -146],
    [-11, -151],
    [-9, -163],
  ]);
  g.strokeStyle = b;
  g.lineWidth = 1.35;
  g.beginPath();
  g.moveTo(...profile[0]);
  for (const curve of profile.slice(1)) g.quadraticCurveTo(...curve);
  g.stroke();
  rule(g, b, 6, -170, 11, -170.5, 1.6);
  disk(g, b, 10, -169.1, 0.9);
  plate(g, p, [
    [-31, -176],
    [-28, -189, -15, -194, -4, -191],
    [5, -190, 12, -185, 16, -181],
    [0, -174],
    [-27, -171],
  ]);
  plate(g, b, [
    [-27, -174],
    [11, -183],
    [18, -185, 23, -184, 21, -180],
    [18, -177, 11, -177, 4, -174],
    [-18, -168],
  ]);
  plate(g, "#ef196b", [
    [-28, -179],
    [-22, -189, -9, -193, -3, -190],
    [-16, -189, -20, -182, -28, -179],
  ]);
  disk(g, y, -9, -162, 2.7);
  rule(g, p, 10, -157.5, 13.1, -158, 1.05);
  for (let j = 0; j < 3; j++) disk(g, b, -1 - j * 2, -122 + j * 10, 1.4);
}
// Slug and register belong to the printed page edge, not the moving illustration.
function marks(g, w, h, u, scene, [pink, blue, yellow], cam) {
  const zoom = cam?.z || 1,
    cx = w / 2,
    cy = h / 2;
  g.save();
  g.translate(cx + ((cam?.x ?? cx) - 2 * cx) / zoom, cy + ((cam?.y ?? cy) - 2 * cy) / zoom);
  g.scale(1 / zoom, 1 / zoom);
  const left = w * 0.055,
    right = w - left,
    top = h * 0.075;
  g.globalAlpha = 0.7;
  drawRegistrationMark(g, left, top, 7 * u, blue);
  const [n, title] = ISSUES[scene];
  g.fillStyle = blue;
  g.font = `600 ${13 * u}px monospace`;
  g.fillText(`F.E. ${n} / ${title}`, left + 16 * u, top + 4 * u);
  g.globalAlpha = 0.62;
  drawRegistrationMark(g, right, h * 0.56, 6 * u, blue);
  [yellow, pink, blue].forEach((c, i) =>
    box(g, c, right - 10 * u + i * 7 * u, h * 0.56 + 15 * u, 5 * u, 3 * u),
  );
  // The colophon lives at the corners; leave the centre strip for any lyric length.
  const Y = h * 0.935;
  g.globalAlpha = 0.72;
  rule(g, blue, left, Y - 15 * u, left + w * 0.14, Y - 15 * u, u);
  g.font = `600 ${11 * u}px monospace`;
  g.fillText(`FIELD EDITION / ${n}`, left, Y);
  for (let k = 0; k < 7; k++) {
    rule(
      g,
      k % 2 ? pink : blue,
      right - (35 - k * 4) * u,
      Y - 12 * u,
      right - (42 - k * 4) * u,
      Y + u,
      ((k % 3) + 1) * u,
    );
  }
  g.restore();
}
export function createRisographZineStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        color: tokens.indigo || "#26389E",
        accentColor: tokens.fluoPink || "#FF3888",
        sizePx: isPortrait ? 96 : tier === "hero" ? 66 : 58,
        weight: 900,
        letterSpacingEm: isPortrait ? 0 : 0.04,
        carrier: "riso-knockout",
        textShadow: "2px 2px 0 rgba(255, 226, 52, 0.72)",
      };
    },
    render({ bgCtx: g, worldCtx: a, overscan: o, state }) {
      const { geometry, tSec, shot, shotIndex } = state,
        {
          width: W,
          height: H,
          unit: u,
          safeZone: { heroZone: z },
        } = geometry;
      const scene = resolveNarrativeScene(shot, shotIndex),
        inks = [tokens.fluoPink, tokens.indigo, tokens.yellow],
        paper = tokens.paperWhite;
      box(g, paper, 0, 0, W + 2 * o, H + 2 * o);
      g.save();
      g.translate(o, o);
      g.scale(u, u);
      illustration(g, W / u, H / u, scene, tSec, inks, paper);
      if (scene !== "rooftop-dawn" && shot?.paletteMood === "climax") {
        burst(g, (W * 0.78) / u, (H * 0.27) / u, (Math.min(W, H) * 0.13) / u, tSec, inks);
      }
      g.restore();
      g.save();
      g.globalCompositeOperation = "multiply";
      fillPaperSurface(g, W + 2 * o, H + 2 * o, "riso-paper", 0.25);
      g.restore();
      const grain = dryStock(g);
      if (grain) { g.save(); g.globalAlpha = .43; box(g,grain,0,0,W+2*o,H+2*o); g.restore(); }
      applyAdaptToneGlaze(g, W + 2 * o, H + 2 * o, tokens, DEFAULT_META.tokens);
      const leap = scene === "rooftop-dawn" || shot?.paletteMood === "climax",
        f = getFramingScale(shot?.framing);
      const s = Math.min(((z.bottom - z.top) * 0.67) / 196, ((z.right - z.left) * 0.68) / 204) * f,
        hh = 196 * s,
        ww = 204 * s;
      const left = clamp(W * (leap ? 0.47 : 0.37) - 109 * s, z.left, z.right - ww),
        bottom = z.bottom - (leap ? 0.09 : 0.025) * (z.bottom - z.top);
      a.save();
      a.translate(left + 109 * s, bottom);
      a.scale(s, s);
      walker(a, tSec, leap, tokens);
      const wear = dryStock(a);
      if (wear) {
        a.save(); a.globalCompositeOperation = "source-atop"; a.globalAlpha = .45;
        a.scale(.45,.45); box(a,wear,-245,-433,470,435); a.restore();
      }
      a.restore();
      marks(a, W, H, u, scene, inks, state.cam);
      return {
        heroBounds: [
          {
            id: leap ? "riso-leap" : "riso-traveler",
            label: "孔版旅人",
            x: left,
            y: bottom - hh,
            w: ww,
            h: hh,
          },
        ],
      };
    },
  };
}
