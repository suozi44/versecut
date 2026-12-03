/** A waterside exposure: the sky, glass, and river share one horizon light. */
import { clamp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  getFramingScale,
  noise2D as cloudNoise,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "starlight-noir",
  name: "Starlight Twilight Cinema",
  nameZh: "星海暮光电影风",
  tokens: {
    bgBase: "#0C1126",
    twilightTop: "#0B1028",
    twilightMid: "#2A2B5E",
    horizonGold: "#F5A668",
    rimGold: "#FFE6B0",
    scarfGlow: "#E86A54",
  },
  optical: {
    bgBlurPx: 0.4,
    foreBlurPx: 2.2,
    vignetteOpacity: 0.24,
    lightOpacity: 0.2,
    lightColor: "rgba(255, 214, 152, 0.82)",
    flashColor: "rgba(255, 232, 188, 0.85)",
    grainOpacity: 0.028,
  },
};

const TAU = Math.PI * 2;
function outline(g, p) {
  g.beginPath();
  g.moveTo(...p[0]);
  for (const a of p.slice(1)) {
    if (a.length === 6) g.bezierCurveTo(...a);
    else if (a.length === 4) g.quadraticCurveTo(...a);
    else g.lineTo(...a);
  }
}
function shape(g, c, p) {
  outline(g, p);
  g.closePath();
  g.fillStyle = c;
  g.fill();
}
function stroke(g, c, l, p) {
  outline(g, p);
  g.strokeStyle = c;
  g.lineWidth = l;
  g.stroke();
}
function light(g, x, y, r, inner, outer) {
  const v = g.createRadialGradient(x, y, 0, x, y, r);
  v.addColorStop(0, inner);
  v.addColorStop(1, outer);
  g.fillStyle = v;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
// A cloud is an optical-depth field, not a row of sprites. Bake each small painterly
// plate once; sampling this field every frame at display resolution would be wasteful.
const CLOUDS = new Map();
function cloudPlate(seed, warm) {
  const key = seed + ":" + warm;
  if (CLOUDS.has(key)) return CLOUDS.get(key);
  const c = document.createElement("canvas");
  c.width = 410;
  c.height = 116;
  const g = c.getContext("2d"),
    im = g.createImageData(c.width, c.height),
    d = im.data;
  const field = (x, y) => {
    const n = cloudNoise(x * 8.5, y * 3.2, seed),
      m = cloudNoise(x * 22 + 2.4 * n, y * 7.5, seed + 4),
      grain = cloudNoise(x * 61, y * 18, seed + 9);
    const rise =
        0.13 * Math.sin(x * 13 + seed) +
        0.1 * Math.sin(x * 24 + 1.6 * n) +
        0.06 * Math.sin(x * 41 + seed * 0.31),
      arc = Math.pow(Math.max(0, Math.sin(x * Math.PI)), 0.59);
    const center = 0.6 - rise * arc,
      half = arc * (0.135 + 0.2 * n);
    return half - Math.abs(y - center) + 0.21 * (n - 0.5) + 0.17 * (m - 0.5) + 0.075 * (grain - 0.5);
  };
  const low = warm ? [86, 78, 116] : [73, 81, 124],
    mid = warm ? [181, 129, 151] : [144, 134, 168],
    sun = warm ? [255, 211, 163] : [239, 202, 182];
  for (let j = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++) {
      const x = i / (c.width - 1),
        y = j / (c.height - 1),
        n = field(x, y),
        idx = (j * c.width + i) * 4;
      if (n < -0.047) continue;
      const opacity = clamp((n + 0.047) * 8, 0, 1) * Math.min(1, 12 * x, 12 * (1 - x)),
        lit = clamp((n - field(x + 0.01, y - 0.061)) * 8 + 0.2, 0, 1);
      const fleck = cloudNoise(x * 28, y * 10, seed + 66),
        edge = clamp((lit - 0.54) * 2, 0, 1) * (0.68 + 0.32 * fleck);
      for (let k = 0; k < 3; k++) {
        const base = low[k] + (mid[k] - low[k]) * lit;
        d[idx + k] = base + (sun[k] - base) * edge;
      }
      d[idx + 3] = Math.round(244 * opacity);
    }
  g.putImageData(im, 0, 0);
  CLOUDS.set(key, c);
  return c;
}
function drawVolumetricCloud(g, x, y, w, h, seed, warm) {
  g.drawImage(cloudPlate(seed, warm), x, y - h, w, h * 1.45);
}
const LOOKS = {
  "rainy-window": ["#121e37", "#445578", "#c38c92", "#f1c297"],
  "station-train": ["#19223f", "#514e79", "#ce878b", "#edbb92"],
  "alley-lantern": ["#171b37", "#484366", "#b7767c", "#e9aa83"],
  "rooftop-dawn": ["#334976", "#8878a0", "#f4a087", "#ffe0a9"],
  "paper-letter": ["#1f2846", "#5a567e", "#bd878b", "#f0c297"],
  "starlight-horizon": ["#0c1935", "#323e70", "#93799d", "#e2a897"],
};
// Cylindrical-lens bloom: horizontal astigmatism separates the colours, but
// the luminous nucleus is still a pin-point. Small pupil ghosts fall along the
// optical axis rather than forming arbitrary decorations across the sky.
function cometGlass(g, x, y, length, w, h, t) {
  g.save();
  g.globalCompositeOperation = "screen";
  for (const [off, v, rx, ry, color] of [
    [-5, 1, 39, 12, "#77cfff5f"],
    [6, -1, 32, 15, "#ea78c84b"],
    [1, 0, 14, 14, "#ffd494a8"],
  ]) {
    g.save();
    g.translate(x + off, y + v);
    g.scale(rx, ry);
    light(g, 0, 0, 1, color, "#00000000");
    g.restore();
  }
  const width = Math.min(w * 0.22, 310),
    v = g.createLinearGradient(x - width, 0, x + width, 0);
  for (const [f, c] of [
    [0, "#85caff00"],
    [0.28, "#77c1ff24"],
    [0.465, "#8fd6ff79"],
    [0.5, "#fff9dfd5"],
    [0.57, "#f3bfd567"],
    [0.85, "#d897c51b"],
    [1, "#ecb2c000"],
  ])
    v.addColorStop(f, c);
  shape(g, v, [
    [x - width, y],
    [x - 10, y - 0.93],
    [x + 14, y - 0.77],
    [x + width, y],
    [x + 7, y + 0.85],
    [x - 16, y + 0.76],
  ]);
  for (let j = 0; j < 27; j++) {
    const q = rand(j * 43 + 19),
      ax = x - length * q,
      ay = y - length * 0.22 * q - (4 + q * 12) * (rand(j * 11 + 8) - 0.36);
    const pulse = (0.5 + 0.5 * Math.sin(t * (1 + (j % 3)) + j * 2.6)) * (1 - q * 0.74);
    g.globalAlpha = 0.18 + 0.72 * pulse;
    g.fillStyle = j % 3 ? "#f6cbe2" : "#aaddff";
    const d = j % 6 ? 1.35 : 2.2;
    g.fillRect(ax, ay, d, d);
  }
  g.globalAlpha = 1;
  const dx = w * 0.5 - x,
    dy = h * 0.51 - y;
  for (const [offset, r, col] of [
    [0.36, 9, "#78c8ef1d"],
    [0.72, 17, "#f8a3a719"],
    [1.22, 30, "#df9bce10"],
  ])
    light(g, x + dx * offset, y + dy * offset, r, col, "#00000000");
  g.restore();
}
function sky(g, w, h, scene, t, p) {
  const [a, b, c, d] = LOOKS[scene],
    Y = h * 0.64;
  const grad = g.createLinearGradient(0, 0, 0, Y);
  grad.addColorStop(0, a);
  grad.addColorStop(0.43, b);
  grad.addColorStop(0.81, c);
  grad.addColorStop(1, d);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // Two contiguous galactic lanes, each with a tilted narrow core and a diffuse dust skirt.
  const bright = scene === "starlight-horizon" ? 1 : 0.64;
  g.save();
  g.globalAlpha = bright;
  for (let layer = 0; layer < 2; layer++)
    for (let j = 0; j < 145; j++) {
      const k = j * 17 + layer * 423,
        f = rand(k + 4),
        x = f * w;
      const off = (rand(k + 11) + rand(k + 27) - 1) * (layer ? 0.24 : 0.08);
      const y = h * (0.34 - f * 0.28 + off + layer * 0.05);
      g.fillStyle = j % 8 ? "#d5defb73" : "#ffdfbdac";
      const r = j % 9 ? 1 : 2;
      g.fillRect(x, y, r, r);
    }
  for (let j = 0; j < 52; j++) {
    const x = rand(j * 67 + 9) * w,
      y = rand(j * 41 + 4) * h * 0.52;
    g.fillStyle = "#eeeaffb0";
    g.fillRect(x, y, 1.6, 1.6);
    if (j % 23 === 0) {
      light(g, x, y, 17, "#bac9ff59", "#adbbff00");
      stroke(g, "#f8ecdfab", 1.1, [
        [x - 7, y],
        [x + 7, y],
      ]);
      stroke(g, "#f6efffab", 1, [
        [x, y - 11],
        [x, y + 11],
      ]);
    }
  }
  g.restore();
  light(g, w * 0.74, Y - 22, h * 0.25, scene === "rooftop-dawn" ? "#ffddb897" : "#ffc6a36d", "#ffc19c00");
  const drift = Math.sin(t * 0.12) * 7,
    cover = scene === "rainy-window" ? 1.3 : scene === "rooftop-dawn" ? 0.86 : 1;
  drawVolumetricCloud(g, -w * 0.13 + drift, h * 0.41, w * 0.66, h * 0.15 * cover, 13, false);
  drawVolumetricCloud(g, w * 0.42 + drift, h * 0.445, w * 0.63, h * 0.23 * cover, 53, true);
  drawVolumetricCloud(g, w * 0.19 + drift * 0.5, h * 0.545, w * 0.39, h * 0.063, 90, true);
  g.save();
  g.globalAlpha = 0.51;
  drawVolumetricCloud(g, w * 0.02, h * 0.53, w * 0.33, h * 0.046, 53, true);
  drawVolumetricCloud(g, w * 0.65, h * 0.51, w * 0.48, h * 0.053, 13, false);
  g.restore();
  // Two tapered ion trails converge at a single exposure bloom, not a shooting line.
  if (scene === "starlight-horizon" || scene === "rooftop-dawn") {
    const X = w * (0.7 + 0.055 * p),
      y = h * (0.23 + 0.04 * p),
      L = Math.min(w * 0.53, 680),
      rise = L * 0.22;
    const tail = (color, delta) => {
      const v = g.createLinearGradient(X - L, y - rise, X, y);
      v.addColorStop(0, "#b3d3ff00");
      v.addColorStop(0.65, color);
      v.addColorStop(1, "#fff1dc");
      shape(g, v, [
        [X - L, y - rise + delta],
        [X - L * 0.38, y - rise * 0.43 + delta, X - L * 0.12, y - rise * 0.13, X, y],
        [
          X - L * 0.36,
          y - rise * 0.44 + delta + 6,
          X - L * 0.65,
          y - rise * 0.71 + delta + 10,
          X - L,
          y - rise + delta,
        ],
      ]);
    };
    tail("#95bfffc6", -12);
    tail("#efa3d784", -3);
    tail("#f1bc9cbd", 3);
    light(g, X, y, 30, "#fff1dac4", "#f3c4ae00");
    g.fillStyle = "#fff5df";
    g.beginPath();
    g.arc(X, y, 2.7, 0, TAU);
    g.fill();
    cometGlass(g,X,y,L,w,h,t);

  }
}
function waterfront(g, w, h, t) {
  const y = h * 0.655;
  const water = g.createLinearGradient(0, y, 0, h);
  water.addColorStop(0, "#85778d");
  water.addColorStop(0.32, "#3c4566");
  water.addColorStop(1, "#161e37");
  g.fillStyle = water;
  g.fillRect(0, y, w, h - y);
  for (let layer = 0; layer < 2; layer++) {
    let x = -20;
    for (let i = 0; x < w; i++) {
      const n = i * 39 + layer * 211,
        B = 13 + rand(n + 3) * (layer ? 51 : 36),
        H = 11 + rand(n + 4) * (layer ? 65 : 88),
        ground = y - (layer ? 0 : 10),
        Y = ground - H;
      g.fillStyle = layer ? "#2d3451" : "#64627f";
      g.fillRect(x, Y, B, H);
      g.fillRect(x + B * 0.22, Y - 3 - B * 0.12, B * 0.53, 9);
      if (i % 6 === 2)
        stroke(g, "#525770", 1.5, [
          [x + B * 0.48, Y - 21],
          [x + B * 0.48, Y],
        ]);
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 5; k++) {
          if (rand(n + j * 17 + k * 3) < 0.49) continue;
          const lx = x + 3 + B * 0.2 * j,
            ly = Y + 8 + ((H - 9) * k) / 5;
          g.fillStyle = (i + k) % 4 ? "#e9b491" : "#a7d6dc";
          g.globalAlpha = layer ? 0.78 : 0.36;
          g.fillRect(lx, ly, 1.6 + (i % 3), 2);
          if (layer && k === 2) {
            const iy = y + 4 + (ground - ly) * 0.76;
            g.fillRect(lx + Math.sin(t * 1.2 + i) * 2, iy, 4 + (i % 4) * 2, 1.7);
          }
        }
      g.globalAlpha = 1;
      x += B + 1;
    }
  }
  const X = w * 0.72,
    top = y - h * 0.147;
  stroke(g, "#353d58", 3, [
    [X - 16, y - 9],
    [X - 4, top + 18],
    [X, top],
    [X + 4, top + 18],
    [X + 16, y - 9],
  ]);
  for (let j = 1; j < 6; j++) {
    const Y = top + (j * (y - top)) / 6,
      r = 2 + j * 2;
    stroke(g, "#49516b", 2, [
      [X - r, Y],
      [X + r, Y],
      [X - r + 1, Y - 13],
    ]);
  }
  light(g, X, top, 8, "#ff735abb", "#ff735a00");
  const bridgeY = y - 12;
  stroke(g, "#414861", 4, [
    [0, bridgeY],
    [w * 0.34, bridgeY - 5],
    [w * 0.58, bridgeY],
  ]);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = "#41455a";
    g.fillRect((w * 0.57 * i) / 9, bridgeY - 2, 4, 15);
  }
  for (let j = 0; j < 95; j++) {
    const x = rand(j * 11 + 7) * w,
      Y = y + rand(j * 19 + 2) * (h - y);
    g.fillStyle = j % 6 ? "#a0a6c52a" : "#e2bca358";
    g.fillRect(x + Math.sin(t * 0.8 + j) * 2, Y, 3 + (j % 13), 1.25);
  }
}
// Shallow water on the roof reflects slices of sky, not a second copy of the river.
function wetRoof(g, deck, w, h, foot, u, t) {
  g.save();
  outline(g, deck);
  g.closePath();
  g.clip();
  for (const [fx, depth, span, warm] of [[0.27, 0.18, 0.063, true], [0.12, 0.44, 0.15, false],
    [0.31, 0.57, 0.085, false], [0.2, 0.77, 0.14, true]]) {
    const X = w * fx, Y = foot + (h - foot) * depth, r = w * span / 2, d = (2.4 + depth * 5) * u;
    const sheen = g.createLinearGradient(X - r, Y, X + r, Y);
    sheen.addColorStop(0, "#9eacc200");
    sheen.addColorStop(0.4, warm ? "#b59cad30" : "#94a6c933");
    sheen.addColorStop(1, "#9eacc200");
    shape(g, sheen, [[X-r, Y+d*0.32], [X-r*0.56, Y-d*0.19, X-r*0.31, Y-d, X, Y-d*0.38],
      [X+r*0.37, Y-d*0.48], [X+r, Y-d*0.2], [X+r*0.59, Y+d*0.17, X+r*0.23, Y+d*0.07, X+r*0.1, Y+d*0.4],
      [X-r*0.31, Y+d*0.76]]);
    const lampX = X - r * 0.14 + Math.sin(t * 0.7 + fx * 19) * 0.9 * u;
    stroke(g, warm ? "#ffd4a153" : "#bfd3e23d", (1.2 + depth) * u,
      [[lampX - 6*u, Y], [lampX + 4*u, Y - 0.45*u]]);
    stroke(g, warm ? "#e0ada630" : "#a7bdde2b", u,
      [[lampX - 12*u, Y + 2*u], [lampX - 8*u, Y + 2*u]]);
  }
  g.restore();
}
// The near post is tall, the far end is compressed onto the roof's vanishing
// line. Both sets of wires are clipped together, then the pipework is inked on top.
function roofFence(g, end, foot, H, u) {
  const start = -24 * u,
    near = Math.min(H * 0.185, 190 * u),
    far = near * 0.46;
  const at = (q, v) => {
    const t = q / (0.72 + 0.28 * q),
      height = near + (far - near) * t;
    return [start + (end - start) * t, foot - (5 + 3 * (1 - t)) * u - height * (1 - v)];
  };
  g.save();
  outline(g, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]);
  g.closePath();
  g.clip();
  // Project individual crossings. Reuse the points on each row instead of
  // drawing a full-canvas alpha screen; only this quadrilateral contains wire.
  const cols = Math.max(8, Math.round(end / (25 * u))),
    rows = 7;
  for (const dir of [-1, 1]) {
    g.beginPath();
    for (let i = -rows - 1; i < cols + rows + 2; i++) {
      for (let j = 0; j <= rows; j++) {
        const q = (i + dir * j) / cols,
          point = at(Math.max(-0.55, Math.min(1.6, q)), j / rows);
        if (j === 0) g.moveTo(...point);
        else g.lineTo(...point);
      }
    }
    g.strokeStyle = dir < 0 ? "#283044c9" : "#35394bc4";
    g.lineWidth = (dir < 0 ? 1.65 : 1.25) * u;
    g.stroke();
  }
  g.restore();
  for (const q of [0, 0.24, 0.55, 0.8, 1]) {
    const a = at(q, -0.035),
      b = at(q, 1.02),
      d = (4.6 - 1.8 * q) * u;
    stroke(g, "#273044", d, [a, b]);
    stroke(g, "#c1a192a1", 1.05 * u, [
      [a[0] + d * 0.37, a[1]],
      [b[0] + d * 0.37, b[1]],
    ]);
  }
  for (const [q, Q] of [
    [0, 0.24],
    [0.8, 1],
  ])
    stroke(g, "#33394a", 2.7 * u, [at(q, 1), at(Q, 0)]);
  stroke(g, "#2e3348", 3.8 * u, [at(0, 0), at(1, 0)]);
  const glint = g.createLinearGradient(start, 0, end, 0);
  glint.addColorStop(0, "#dbb39454");
  glint.addColorStop(0.64, "#ffcf9ccc");
  glint.addColorStop(1, "#d5aea673");
  stroke(g, glint, 1.55 * u, [at(0, -0.011), at(1, -0.011)]);
}
function take(g, w, h, scene, t) {
  const floor = h * 0.73;
  if (scene === "rainy-window") {
    for (const x of [w * 0.08, w * 0.84]) {
      g.fillStyle = "#293448";
      g.fillRect(x, 0, 9, h);
      g.fillStyle = "#f4c9a286";
      g.fillRect(x + 9, 0, 2, h);
    }
    g.fillStyle = "#384054";
    g.fillRect(0, h * 0.13, w, 5);
    for (let i = 0; i < 68; i++) {
      const x = rand(i * 11 + 7) * w,
        y = (rand(i * 19 + 4) * h + t * (9 + (i % 8))) % h;
      stroke(g, "#dbeaff5c", 1.5, [
        [x, y],
        [x - 1, y + 3 + (i % 9)],
      ]);
    }
  }
  if (scene === "station-train") {
    const y = h * 0.59;
    g.fillStyle = "#343b59";
    g.fillRect(0, y, w, h * 0.066);
    for (let x = ((t * 80) % 65) - 65; x < w; x += 65) {
      g.fillStyle = "#e9bb96";
      g.fillRect(x + 3, y + 9, 48, h * 0.025);
      g.fillStyle = "#535171";
      g.fillRect(x + 27, y + 9, 2, h * 0.025);
    }
    stroke(g, "#eeddb19e", 2, [
      [0, y + h * 0.048],
      [w, y + h * 0.048],
    ]);
  }
  if (scene === "alley-lantern") {
    for (let i = 0; i < 4; i++) {
      const x = w * (0.64 + i * 0.096),
        Y = h * (0.25 + i * 0.035),
        r = 14 - i * 2;
      stroke(g, "#494254", 1.7, [
        [x, Y - 40],
        [x, Y],
      ]);
      light(g, x, Y, r * 3.5, "#ffc483aa", "#ffbf7400");
      g.fillStyle = "#ffd59d";
      g.beginPath();
      g.ellipse(x, Y, r, r * 1.3, 0, 0, TAU);
      g.fill();
    }
  }
  if (scene === "rooftop-dawn" || scene === "station-train") {
    for (let x = 0; x < w; x += 117)
      stroke(g, "#343a51", 4, [
        [x, floor - 62],
        [x, floor],
      ]);
    stroke(g, "#42445b", 4, [
      [0, floor - 60],
      [w, floor - 60],
    ]);
  }
  if (scene === "paper-letter") {
    const x = w * 0.76,
      Y = floor - 15;
    shape(g, "#cdb7ad", [
      [x - 70, Y - 29],
      [x + 29, Y - 44],
      [x + 65, Y - 7],
      [x - 42, Y + 4],
    ]);
    stroke(g, "#84788a", 2, [
      [x - 66, Y - 28],
      [x - 3, Y - 13],
      [x + 27, Y - 42],
    ]);
  }
}
function figure(ctx, cx, foot, s, t, lantern) {
  const wind = Math.sin(t * 1.9) * 8;
  ctx.save();
  ctx.translate(cx, foot);
  ctx.scale(s, s);
  for (let i = 0; i < 6; i++) {
    const e = -113 - i * 10 + wind,
      off = i * 4;
    shape(ctx, i % 2 ? "#252941" : "#272b4a", [
      [-15, -293 + off],
      [-52, -263, -87, -286 + off, e, -262 + off + wind],
      [-105, -281 + off, -63, -232 + off, -13, -250 + off],
    ]);
    if (i < 3)
      stroke(ctx, i ? "#bc9d9c" : "#f1c99c", i ? 0.9 : 1.7, [
        [-24, -283 + off],
        [-69, -253, -95, -284 + off, e, -262 + off + wind],
      ]);
  }
  for(const [lift,end,offset] of [[-8,-155,2],[-3,-169,9],[6,-148,17]]) {
    const flutter=Math.sin(t*1.75+offset*.15)*4;
    const v=ctx.createLinearGradient(end,0,-18,0);v.addColorStop(0,"#e8bb9700");v.addColorStop(.32,"#f6ce9dba");v.addColorStop(1,"#bb9e98a1");
    stroke(ctx,v,1.3,[[-24,-285+lift],[-69,-266+lift,-82,-295+offset,end+wind,-269+offset+flutter]]);
  }
  const coat = ctx.createLinearGradient(-80, -192, 45, 12);
  coat.addColorStop(0, "#262a44");
  coat.addColorStop(0.55, "#353952");
  coat.addColorStop(1, "#59546d");
  shape(ctx, coat, [
    [-25, -223],
    [7, -233, 36, -223, 43, -200],
    [50, -182, 40, -135, 49, -104],
    [56, -75, 62, -41, 84, -12],
    [61, -1, 20, 4, -13, -6],
    [-44, 5, -77, 6, -104, -7],
    [-75, -53, -57, -100, -62, -129],
    [-57, -163, -55, -197, -25, -223],
  ]);
  stroke(ctx, "#f6cd9e", 2.6, [
    [25, -220],
    [62, -213, 39, -151, 49, -104],
    [57, -64, 65, -37, 82, -13],
  ]);
  shape(ctx, "#454761", [
    [-12, -200],
    [13, -217, 33, -202, 28, -179],
    [26, -160, 9, -136, 25, -125],
    [42, -116, 60, -125, 75, -136],
    [81, -122],
    [60, -96, 28, -95, 7, -111],
    [-15, -128, -23, -170, -12, -200],
  ]);
  stroke(ctx, "#9f8a90", 1.5, [
    [24, -193],
    [25, -168, 5, -140, 25, -125],
    [37, -116, 56, -123, 74, -134],
  ]);
  shape(ctx, "#e9bfa7", [
    [73, -135],
    [81, -140, 83, -142, 87, -141],
    [89, -136, 85, -127, 79, -123],
  ]);
  if (lantern) {
    stroke(ctx, "#443642", 2, [
      [79, -131],
      [86, -151, 93, -138, 96, -125],
    ]);
    light(ctx, 89, -110, 38, "#ffd3987d", "#ffc19700");
    shape(ctx, "#ffce92", [
      [78, -126],
      [99, -125],
      [97, -97],
      [81, -97],
    ]);
  }
  shape(ctx, "#bb5856", [
    [-30, -222],
    [-65, -231, -107, -181, -166 + wind, -208 + wind],
    [-153 + wind, -193],
    [-165 + wind, -186],
    [-112, -166, -64, -201, -24, -197],
    [20, -205],
    [23, -222],
  ]);
  stroke(ctx, "#ffc39b", 2, [
    [-156 + wind, -205 + wind],
    [-105, -186, -71, -224, -30, -220],
  ]);
  // Delicate Anime Side-Profile Head gazing slightly upward toward the comet
  ctx.save();
  ctx.translate(6, -278);
  ctx.rotate(-0.1);
  // Warm twilight-lit anime side face silhouette (forehead, delicate nose, lips, chin)
  ctx.fillStyle = "#F6DFC8";
  ctx.beginPath();
  ctx.moveTo(-22, 42);
  ctx.lineTo(-24, -42);
  ctx.quadraticCurveTo(26, -48, 42, -16); // forehead
  ctx.lineTo(48, 2); // delicate anime nose tip
  ctx.lineTo(41, 10); // philtrum
  ctx.quadraticCurveTo(45, 17, 40, 22); // lips
  ctx.quadraticCurveTo(32, 36, 10, 40); // chin
  ctx.lineTo(6, 56);
  ctx.closePath();
  ctx.fill();
  // Warm golden edge highlight on nose bridge & forehead
  ctx.strokeStyle = "#FFF4D2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, -36);
  ctx.quadraticCurveTo(40, -24, 42, -16);
  ctx.lineTo(48, 2);
  ctx.stroke();

  // Soft anime cheek blush
  const bl = ctx.createRadialGradient(22, 12, 2, 22, 12, 14);
  bl.addColorStop(0, "rgba(244, 126, 134, 0.48)");
  bl.addColorStop(1, "rgba(244, 126, 134, 0)");
  ctx.fillStyle = bl;
  ctx.beginPath();
  ctx.arc(22, 12, 14, 0, Math.PI * 2);
  ctx.fill();

  // Glistening Upturned Anime Eye reflecting starlight!
  ctx.fillStyle = "#1A1E38";
  ctx.beginPath();
  ctx.ellipse(27, -6, 7.5, 10.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5C84D6";
  ctx.beginPath();
  ctx.ellipse(28, -4, 5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFDF4";
  ctx.beginPath();
  ctx.arc(30, -10, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(25, -1, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Delicate upper eyelash
  ctx.strokeStyle = "#141628";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, -15);
  ctx.quadraticCurveTo(27, -21, 37, -14);
  ctx.stroke();

  // Sculpted Anime Hair Crown & Side Locks catching twilight highlights
  ctx.fillStyle = "#1C213E";
  ctx.beginPath();
  ctx.arc(-4, -14, 52, Math.PI * 0.52, Math.PI * 1.92);
  ctx.lineTo(46, -24);
  ctx.quadraticCurveTo(22, -32, 12, -8);
  ctx.quadraticCurveTo(4, 24, -14, 38);
  ctx.closePath();
  ctx.fill();
  // Shinkai-style soft violet-gold hair sheen arc
  ctx.strokeStyle = "rgba(255, 214, 168, 0.72)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-2, -16, 48, -Math.PI * 0.72, -Math.PI * 0.14);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function createStarlightNoirStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.rimGold || "#FFF6E6",
        accentColor: tokens.horizonGold || "#FFB676",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 700,
        letterSpacingEm: isPortrait ? 0 : 0.08,
        carrier: "starlight-glass",
        scrimBg: "rgba(10, 14, 34, 0.56)",
        textShadow: "0 4px 18px rgba(8, 10, 26, 0.85), 0 0 24px rgba(255, 190, 128, 0.35)",
      };
    },
    render({ bgCtx: g, worldCtx: a, foreCtx: fg, overscan: o, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress } = state,
        {
          width: W,
          height: H,
          unit: u,
          safeZone: { heroZone: z },
        } = geometry;
      const scene = resolveNarrativeScene(shot, shotIndex),
        w = W / u,
        h = H / u;
      g.fillStyle = LOOKS[scene][0];
      g.fillRect(0, 0, W + 2 * o, H + 2 * o);
      g.save();
      g.translate(o, o);
      g.scale(u, u);
      sky(g, w, h, scene, tSec, shotProgress ?? 0);
      waterfront(g, w, h, tSec);
      take(g, w, h, scene, tSec);
      g.restore();
      applyAdaptToneGlaze(g, W + 2 * o, H + 2 * o, tokens, DEFAULT_META.tokens);
      const s = (((z.bottom - z.top) * 0.65) / 360) * getFramingScale(shot?.framing),
        ww = 280 * s,
        hh = 360 * s,
        foot = z.bottom - 12 * u;
      const left = clamp(W * (scene === "rainy-window" ? 0.41 : 0.34) - 178 * s, z.left, z.right - ww),
        x = left + 178 * s;
      // The quay starts under the near foot and recedes; the lit river remains visible on the right.
      const deck = [[0, foot - 6 * u], [x + 80 * s, foot - 5 * u], [W * 0.8, H], [0, H]];
      shape(a, "#232b41", deck);
      if (["rainy-window", "rooftop-dawn", "starlight-horizon"].includes(scene))
        wetRoof(a, deck, W, H, foot, u, tSec);
      stroke(a, "#8b849378", 2.3 * u, [
        [0, foot - 6 * u],
        [x + 80 * s, foot - 5 * u],
        [W * 0.8, H],
      ]);
      if (scene === "starlight-horizon" || scene === "rooftop-dawn")
        roofFence(a,x+65*s,foot,H,u);
      figure(a, x, foot - 10 * s, s, tSec, scene === "alley-lantern");
      fg.save();
      for (let i = 0; i < 7; i++) {
        const X = o + W * rand(i * 17 + 33),
          y = o + H * (0.65 + 0.23 * rand(i * 53 + 6));
        light(fg, X, y, (3 + (i % 3) * 3) * u, i % 2 ? "#f3b78a3a" : "#afcdfa38", "#eac0a000");
      }
      fg.restore();
      return {
        heroBounds: [{ id: "starlight-hero", label: "暮光旅人", x: left, y: foot - hh, w: ww, h: hh }],
      };
    },
  };
}
