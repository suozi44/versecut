/**
 * Versecut v5.5 — Generative Art & Artisanal Craft Engine
 *
 * Implements authentic, deterministic, zero-dependency computational art algorithms distilled from:
 *   - Tyler Hobbs' recursive Gaussian polygon deformation watercolor engine (`drawWatercolorPoly`);
 *   - LingDong's {Shan, Shui}* variable-width brush polygon & layered mountain texture (`drawCalligraphicStroke`, `drawShanShuiMount`);
 *   - Anthropic Editorial design palette (#FAF9F5, #E8E6DC, #141413, #D97757, #6A9BCC, #788C5D) & organic print grain;
 *   - Procedural deckled torn-paper collage edges (`drawTornPaperPoly`) with fibrous white pulp rims;
 *   - Deterministic 2D value/FBM noise & curl-like flow fields (`noise2D`, `fbm2D`, `gaussRand`).
 *
 * Strictly deterministic: ZERO Math.random(), FPS-agnostic, safe across Node 18/20/24 & Chromium.
 */
import { clamp, disneyArc, EASE, hashString, lerp, rand } from "../../runtime/motion.mjs";

const textureCache = new Map();
const watercolorCache = new Map();
const WATERCOLOR_CACHE_LIMIT = 96;

/**
 * Official Anthropic Claude Editorial Warm Palette (verified from anthropics/skills brand-guidelines).
 */
export const CLAUDE_PALETTE = {
  dark: "#141413",
  darkWarm: "#1D1B18",
  light: "#FAF9F5",
  paperWarm: "#F3EFE4",
  lightGray: "#E8E6DC",
  midGray: "#B0AEA5",
  terracotta: "#D97757",
  terracottaDeep: "#B85B3E",
  slateBlue: "#6A9BCC",
  sageGreen: "#788C5D",
  warmGold: "#E9B96E",
};

/**
 * Deterministic 2D smooth value noise in [0, 1].
 */
function hash2(ix, iy, seed = 0) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2D(x, y, seed = 13) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

/**
 * Deterministic Fractal Brownian Motion (FBM) in [0, 1].
 */
export function fbm2D(x, y, seed = 13, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return norm > 0 ? val / norm : 0.5;
}

/**
 * Deterministic approximate Gaussian random in ~[-3, 3] (Central Limit sum of 4 uniforms).
 */
export function gaussRand(seed) {
  return (
    (rand(seed * 13 + 1) + rand(seed * 29 + 7) + rand(seed * 47 + 19) + rand(seed * 71 + 31)) - 2.0
  ) * 1.25;
}

/**
 * Generates and caches a deterministic organic paper / canvas texture tile.
 */
export function getPaperTile(kind = "warm-cotton", size = 256) {
  const key = `${kind}:${size}:v4`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");

  const palette = {
    "warm-cotton": { base: [247, 244, 236], varAmp: 7.5, fiber: "rgba(116, 92, 66, 0.085)", speck: "rgba(92, 72, 52, 0.05)" },
    "watercolor-rough": { base: [250, 246, 236], varAmp: 12.5, fiber: "rgba(148, 128, 102, 0.11)", speck: "rgba(104, 86, 66, 0.065)" },
    "claude-paper": { base: [250, 249, 245], varAmp: 6.5, fiber: "rgba(128, 118, 102, 0.075)", speck: "rgba(20, 20, 19, 0.045)" },
    "cream-washi": { base: [243, 235, 217], varAmp: 10, fiber: "rgba(96, 76, 52, 0.11)", speck: "rgba(74, 58, 40, 0.06)" },
    "xuan-paper": { base: [244, 239, 227], varAmp: 10, fiber: "rgba(78, 72, 62, 0.10)", speck: "rgba(54, 48, 42, 0.055)" },
    "riso-paper": { base: [246, 242, 232], varAmp: 9, fiber: "rgba(60, 56, 48, 0.08)", speck: "rgba(44, 42, 38, 0.06)" },
    "kraft-paper": { base: [216, 188, 146], varAmp: 15, fiber: "rgba(92, 62, 34, 0.15)", speck: "rgba(72, 46, 24, 0.09)" },
    "corkboard": { base: [192, 152, 106], varAmp: 26, fiber: "rgba(84, 52, 24, 0.22)", speck: "rgba(58, 36, 16, 0.18)" },
    "shadow-screen": { base: [236, 228, 208], varAmp: 9, fiber: "rgba(130, 112, 82, 0.10)", speck: "rgba(96, 78, 54, 0.05)" },
    "vintage-gray": { base: [218, 212, 200], varAmp: 13, fiber: "rgba(48, 44, 38, 0.11)", speck: "rgba(32, 28, 24, 0.07)" },
  }[kind] || { base: [247, 244, 236], varAmp: 7.5, fiber: "rgba(116, 92, 66, 0.085)", speck: "rgba(92, 72, 52, 0.05)" };

  const img = g.createImageData(size, size);
  const d = img.data;
  const seed = hashString(kind);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const fine = (rand(seed + x * 31 + y * 131) - 0.5) * 2;
      // Seamless toroidal cloud variation using periodic trig + FBM
      const cloud =
        (Math.sin((x / size) * Math.PI * 2 + seed) * Math.cos((y / size) * Math.PI * 2) +
          0.5 * Math.sin(((x + y) / size) * Math.PI * 4 + 1.1)) * 0.45;
      const delta = fine * palette.varAmp + cloud * 5.5;
      d[idx] = clamp(Math.round(palette.base[0] + delta), 0, 255);
      d[idx + 1] = clamp(Math.round(palette.base[1] + delta * 0.96), 0, 255);
      d[idx + 2] = clamp(Math.round(palette.base[2] + delta * 0.90), 0, 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // Organic curved paper/mulberry fibers
  g.strokeStyle = palette.fiber;
  g.lineCap = "round";
  const fiberCount = Math.round(size * 0.52);
  for (let i = 0; i < fiberCount; i++) {
    const x0 = rand(seed + i * 17 + 1) * size;
    const y0 = rand(seed + i * 29 + 3) * size;
    const len = 8 + rand(seed + i * 43 + 7) * 28;
    const ang = rand(seed + i * 61 + 11) * Math.PI * 2;
    const cx = x0 + Math.cos(ang + 0.55) * len * 0.55;
    const cy = y0 + Math.sin(ang + 0.55) * len * 0.55;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    g.lineWidth = 0.55 + rand(seed + i * 73) * 0.85;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }

  // Subtle mineral paper pulp flecks
  g.fillStyle = palette.speck;
  for (let i = 0; i < 65; i++) {
    const sx = rand(seed + i * 83 + 5) * size;
    const sy = rand(seed + i * 97 + 9) * size;
    const sr = 0.6 + rand(seed + i * 101) * 1.4;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  textureCache.set(key, c);
  return c;
}

export function fillPaperSurface(ctx, w, h, kind = "warm-cotton", alpha = 1) {
  const tile = getPaperTile(kind, 256);
  const pat = ctx.createPattern(tile, "repeat");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * Tyler Hobbs Recursive Gaussian Polygon Deformation Algorithm.
 * Each vertex is [x, y, edgeVariance]; splitting edge A->C offsets midpoint B along
 * edge normal & tangent by Gaussian * edgeLength * variance, creating authentic watercolor
 * wet-bleed boundaries where some sides remain crisp and others bloom organically.
 */
export function deformPolygon(pts, { depth = 4, varianceScale = 0.24, decay = 0.64, seed = 11 } = {}) {
  let cur = pts.map((p, idx) => [p[0], p[1], p[2] ?? (0.5 + rand(seed + idx * 19) * 0.8)]);
  let s = seed * 101 + 7;
  for (let d = 0; d < depth; d++) {
    const next = [];
    const n = cur.length;
    for (let i = 0; i < n; i++) {
      const a = cur[i];
      const c = cur[(i + 1) % n];
      const v = a[2];
      const mx = (a[0] + c[0]) * 0.5;
      const my = (a[1] + c[1]) * 0.5;
      const dx = c[0] - a[0];
      const dy = c[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1.5) {
        next.push(a);
        continue;
      }
      const nx = -dy / len;
      const ny = dx / len;
      const g1 = gaussRand(s++);
      const g2 = gaussRand(s++) * 0.35;
      const disp = len * varianceScale * v;
      const bx = mx + nx * g1 * disp + (dx / len) * g2 * disp;
      const by = my + ny * g1 * disp + (dy / len) * g2 * disp;
      const childVar1 = clamp(v * (decay + (rand(s++) - 0.5) * 0.18), 0.12, 1.5);
      const childVar2 = clamp(v * (decay + (rand(s++) - 0.5) * 0.18), 0.12, 1.5);
      next.push([a[0], a[1], childVar1]);
      next.push([bx, by, childVar2]);
    }
    cur = next;
  }
  return cur;
}

/**
 * Draws an authentic multi-layer Tyler Hobbs watercolor paint wash!
 * Supports `deform` shorthand and offscreen LRU caching when `cacheKey` is provided.
 */
export function drawWatercolorPoly(ctx, basePts, {
  color = "rgba(217, 119, 87, 1)",
  layers = 26,
  baseDepth = 4,
  layerDepth = 2,
  deform = null,
  baseVar = 0.22,
  layerVar = 0.26,
  layerAlpha = 0.048,
  edgeRingAlpha = 0.055,
  seed = 17,
  cacheKey = null,
} = {}) {
  if (!Array.isArray(basePts) || basePts.length < 3) return;
  const effBaseVar = Number.isFinite(Number(deform)) ? Number(deform) : baseVar;
  const effLayerVar = Number.isFinite(Number(deform)) ? Number(deform) * 1.15 : layerVar;

  const paintOn = (targetCtx, pts) => {
    const basePoly = deformPolygon(pts, { depth: baseDepth, varianceScale: effBaseVar, seed });
    targetCtx.save();
    targetCtx.fillStyle = color;
    for (let l = 0; l < layers; l++) {
      const poly = deformPolygon(basePoly, { depth: layerDepth, varianceScale: effLayerVar, decay: 0.68, seed: seed + l * 37 + 5 });
      targetCtx.globalAlpha = layerAlpha * (0.82 + 0.36 * rand(seed + l * 13));
      targetCtx.beginPath();
      targetCtx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) targetCtx.lineTo(poly[i][0], poly[i][1]);
      targetCtx.closePath();
      targetCtx.fill();
    }
    if (edgeRingAlpha > 0) {
      targetCtx.globalAlpha = edgeRingAlpha;
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = 2.4;
      targetCtx.beginPath();
      targetCtx.moveTo(basePoly[0][0], basePoly[0][1]);
      for (let i = 1; i < basePoly.length; i++) targetCtx.lineTo(basePoly[i][0], basePoly[i][1]);
      targetCtx.closePath();
      targetCtx.stroke();
    }
    targetCtx.restore();
  };

  if (cacheKey && typeof document !== "undefined" && typeof document.createElement === "function") {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of basePts) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
    const pad = Math.ceil(Math.max(maxX - minX, maxY - minY) * Math.max(effBaseVar, effLayerVar) * 1.6 + 24);
    const ox = Math.floor(minX - pad);
    const oy = Math.floor(minY - pad);
    const cw = Math.max(8, Math.ceil(maxX - minX + pad * 2));
    const ch = Math.max(8, Math.ceil(maxY - minY + pad * 2));
    const ptsHash = hashString(basePts.map((p) => `${Math.round(p[0] - ox)},${Math.round(p[1] - oy)}`).join(";"));
    const fullKey = `${cacheKey}:${color}:${layers}:${effBaseVar.toFixed(3)}:${seed}:${cw}x${ch}:${ptsHash}`;
    let entry = watercolorCache.get(fullKey);
    if (!entry) {
      if (watercolorCache.size >= WATERCOLOR_CACHE_LIMIT) {
        const oldest = watercolorCache.keys().next().value;
        watercolorCache.delete(oldest);
      }
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d");
      const relPts = basePts.map((p) => [p[0] - ox, p[1] - oy, p[2]]);
      paintOn(g, relPts);
      entry = { canvas: c, cw, ch };
      watercolorCache.set(fullKey, entry);
    }
    ctx.drawImage(entry.canvas, ox, oy);
    return;
  }

  paintOn(ctx, basePts);
}

/**
 * Helper to create a regular polygon point list around (cx, cy) with optional organic aspect ratio.
 */
export function makeOvalPolygon(cx, cy, rx, ry, sides = 10, seed = 1) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const jitter = 0.90 + rand(seed + i * 23) * 0.22;
    pts.push([
      cx + Math.cos(a) * rx * jitter,
      cy + Math.sin(a) * ry * jitter,
      0.55 + rand(seed + i * 41) * 0.75,
    ]);
  }
  return pts;
}

/**
 * LingDong {Shan, Shui}* + Perfect-Freehand Variable-Width Calligraphic Brush Stroke!
 * Converts a polyline into a sculpted filled polygon whose width varies smoothly by
 * `taperFn(u)` (pressure/speed) + organic bristle noise, producing genuine brush / fountain-pen
 * expressiveness instead of flat uniform Canvas strokes.
 */
export function drawCalligraphicStroke(ctx, pts, {
  width = 8,
  fill = "#1C1917",
  noiseAmp = 0.26,
  taperFn = (u) => Math.pow(Math.sin(clamp(u, 0.01, 0.99) * Math.PI), 0.55),
  seed = 19,
  alpha = 1,
} = {}) {
  if (!pts || pts.length < 2) return;
  // Subdivide dense smooth curve first so normals never kink
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = clamp(Math.ceil(segLen / 10), 2, 16);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      // Catmull-Rom spline interpolation
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      dense.push([x, y]);
    }
  }
  dense.push(pts[pts.length - 1]);

  const leftPts = [];
  const rightPts = [];
  const n = dense.length;
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1);
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(n - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const br = noise2D(i * 0.24, seed * 0.7, seed);
    const halfW = Math.max(0.65, width * 0.5 * taperFn(u) * (1 - noiseAmp * 0.5 + noiseAmp * br));
    leftPts.push([dense[i][0] + nx * halfW, dense[i][1] + ny * halfW]);
    rightPts.push([dense[i][0] - nx * halfW, dense[i][1] - ny * halfW]);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(leftPts[0][0], leftPts[0][1]);
  for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
  for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * LingDong {Shan, Shui}* organic ink dab / pine foliage / moss dot (`blob`).
 */
export function drawInkBlob(ctx, x, y, len = 24, wid = 10, ang = 0, fill = "rgba(32,30,28,0.72)", seed = 7) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.beginPath();
  const reso = 18;
  for (let i = 0; i <= reso; i++) {
    const a = (i / reso) * Math.PI * 2;
    const n = 0.72 + 0.52 * noise2D(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, seed);
    const px = Math.cos(a) * len * 0.5 * n;
    const py = Math.sin(a) * wid * 0.5 * n;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Authentic LingDong {Shan, Shui}* procedural Chinese mountain with:
 *   - Multi-layer receding topographic ridge mesh modulated by 2D FBM noise;
 *   - Flowing Xuan-paper ink-wash gradient dissolving into valley mist;
 *   - Concentrated directional hemp-fiber cliff strokes (披麻皴 / 斧劈皴) along sunlit & shaded slopes;
 *   - Organic ink moss dots (点苔) along upper crags.
 */
export function drawShanShuiMount(ctx, {
  x = 960,
  baseY = 760,
  width = 1100,
  height = 380,
  seed = 11,
  inkAlpha = 0.55,
  textureDensity = 120,
  hasMoss = true,
  mistColor = "rgba(244, 239, 227, 0)",
} = {}) {
  const layers = 9;
  const cols = 42;
  const grid = [];

  for (let j = 0; j < layers; j++) {
    const p = 1 - j / layers;
    const hoff = j * (height * 0.045);
    const row = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const theta = (u - 0.5) * Math.PI;
      const arch = Math.pow(Math.max(0, Math.cos(theta)), 1.15);
      const n = fbm2D(u * 4.2 + seed * 0.31, j * 0.24 + seed * 0.17, seed, 4);
      const px = x + (u - 0.5) * width * (0.62 + 0.38 * p);
      const py = baseY - arch * (0.28 + 1.15 * n) * height * p + hoff;
      row.push([px, py]);
    }
    grid.push(row);
  }

  const topRidge = grid[0];
  ctx.save();

  // 1. Soft translucent ink-wash mountain body dissolving cleanly into paper mist at base
  const grad = ctx.createLinearGradient(0, baseY - height * 1.05, 0, baseY + 50);
  grad.addColorStop(0, `rgba(26, 25, 23, ${(inkAlpha * 0.92).toFixed(3)})`);
  grad.addColorStop(0.42, `rgba(54, 52, 48, ${(inkAlpha * 0.56).toFixed(3)})`);
  grad.addColorStop(0.78, `rgba(128, 124, 116, ${(inkAlpha * 0.16).toFixed(3)})`);
  grad.addColorStop(1, mistColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(topRidge[0][0], baseY + 45);
  for (let i = 0; i < topRidge.length; i++) ctx.lineTo(topRidge[i][0], topRidge[i][1]);
  ctx.lineTo(topRidge[topRidge.length - 1][0], baseY + 45);
  ctx.closePath();
  ctx.fill();

  // 2. Calligraphic silhouette ink contour on upper crest (varied wet-to-dry pressure)
  drawCalligraphicStroke(ctx, topRidge, {
    width: 4.5 + inkAlpha * 3.5,
    fill: `rgba(24, 23, 21, ${(inkAlpha * 0.85).toFixed(3)})`,
    noiseAmp: 0.42,
    taperFn: (u) => Math.sin(u * Math.PI) * 0.85 + 0.15,
    seed: seed + 5,
  });

  // 3. LingDong directional cliff texture strokes (披麻皴): concentrated on left/right flanks with breathing light gap
  ctx.lineCap = "round";
  for (let k = 0; k < textureDensity; k++) {
    const r0 = rand(seed + k * 23);
    // Concentrate strokes on outer thirds like traditional ink shading
    const uNorm = r0 < 0.55 ? (rand(seed + k * 37) * 0.42) : (0.58 + rand(seed + k * 41) * 0.40);
    const colIdx = clamp(Math.floor(uNorm * cols), 1, cols - 2);
    const jStart = Math.floor(rand(seed + k * 53) * (layers - 3));
    const jLen = 2 + Math.floor(rand(seed + k * 67) * 4);
    const strokePts = [];
    for (let dj = 0; dj <= jLen && jStart + dj < layers; dj++) {
      const pt = grid[jStart + dj][colIdx];
      const jitterX = (rand(seed + k * 13 + dj * 7) - 0.5) * 14;
      strokePts.push([pt[0] + jitterX, pt[1] + dj * 5]);
    }
    if (strokePts.length >= 2) {
      const a = inkAlpha * (0.14 + rand(seed + k * 79) * 0.28) * (1 - jStart / layers);
      ctx.strokeStyle = `rgba(26, 25, 23, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.1 + rand(seed + k * 89) * 2.4;
      ctx.beginPath();
      ctx.moveTo(strokePts[0][0], strokePts[0][1]);
      for (let m = 1; m < strokePts.length; m++) ctx.lineTo(strokePts[m][0], strokePts[m][1]);
      ctx.stroke();
    }
  }

  // 4. Traditional ink moss dabs (点苔) clustering organically along upper cliff ridges
  if (hasMoss) {
    for (let i = 4; i < cols - 4; i += 2) {
      if (rand(seed + i * 71) > 0.52) {
        const pt = topRidge[i];
        const cluster = 2 + Math.floor(rand(seed + i * 83) * 3);
        for (let c = 0; c < cluster; c++) {
          const dx = (rand(seed + i * 19 + c * 7) - 0.5) * 24;
          const dy = 4 + rand(seed + i * 29 + c * 11) * 16;
          drawInkBlob(
            ctx,
            pt[0] + dx,
            pt[1] + dy,
            8 + rand(seed + c * 17 + i) * 10,
            4.5 + rand(seed + c * 31 + i) * 5,
            (rand(seed + c * 43 + i) - 0.5) * 0.8,
            `rgba(22, 21, 19, ${(inkAlpha * (0.45 + rand(seed + i + c) * 0.35)).toFixed(3)})`,
            seed + i * 7 + c
          );
        }
      }
    }
  }
  ctx.restore();
}

/**
 * Procedural Hand-Torn Deckled Paper Polygon (`drawTornPaperPoly`)!
 * Subdivides every edge with fine multi-frequency deckled fiber tear jitter, renders:
 *   1. Authentic contact + lift drop shadow;
 *   2. Exposed white/cream torn fibrous paper pulp rim (4-7px irregular deckled edge);
 *   3. Clipped outer colored/patterned handcrafted paper fill.
 */
export function buildTornEdgePoints(pts, { stepPx = 10, roughness = 4.2, seed = 17 } = {}) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const steps = Math.max(2, Math.round(len / stepPx));
    const nx = len > 0 ? -dy / len : 0;
    const ny = len > 0 ? dx / len : 0;
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const t = i * 100 + s;
      const jag = (noise2D(t * 0.45, seed * 0.3, seed) - 0.5) * roughness * 2.0 +
        (rand(seed * 31 + t * 17) - 0.5) * roughness * 0.9;
      out.push([lerp(a[0], b[0], u) + nx * jag, lerp(a[1], b[1], u) + ny * jag]);
    }
  }
  return out;
}

export function drawTornPaperPoly(ctx, pts, {
  fill = "#D9664A",
  pulpColor = "#FAF4E6",
  pulpRimPx = 7,
  roughness = 4.5,
  stepPx = 10,
  seed = 17,
  shadow = true,
} = {}) {
  const outer = buildTornEdgePoints(pts, { stepPx, roughness: roughness * 1.15, seed });
  const inner = buildTornEdgePoints(pts, { stepPx, roughness: roughness * 0.72, seed: seed + 193 });

  ctx.save();
  // 1. Torn white fibrous pulp backing + realistic paper drop shadow
  if (shadow) {
    ctx.shadowColor = "rgba(32, 24, 16, 0.28)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 10;
  }
  ctx.fillStyle = pulpColor;
  ctx.strokeStyle = pulpColor;
  ctx.lineWidth = pulpRimPx * 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Printed/painted top surface clipped cleanly inside the torn white pulp edge
  ctx.shadowColor = "transparent";
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(inner[0][0], inner[0][1]);
  for (let i = 1; i < inner.length; i++) ctx.lineTo(inner[i][0], inner[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws an authentic printmaker's Risograph / offset registration crosshair mark.
 */
export function drawRegistrationMark(ctx, x, y, r = 12, color = "rgba(34, 30, 28, 0.45)") {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.restore();
}

/**
 * Framing scale multiplier so `shot.framing` (`wide | medium | closeup | detail`) meaningfully
 * drives protagonist composition across every style renderer (closeup/wide area ratio >= 2.4x).
 */
export function getFramingScale(framing = "medium") {
  const key = String(framing || "medium").toLowerCase();
  return ({
    wide: 0.78,
    medium: 1.0,
    closeup: 1.24,
    detail: 1.34,
  })[key] ?? 1.0;
}

/**
 * Computes consistent hero scale & anchor inside the safe heroZone for all aspects (16:9, 9:16, 1:1, 4:5).
 */
export function getHeroPlacement(geometry, framing = "medium") {
  const hz = geometry.safeZone.heroZone;
  const cx = (hz.left + hz.right) * 0.5;
  const cy = (hz.top + hz.bottom) * 0.5;
  const isPortrait = geometry.aspect === "9:16";
  const unit = Number.isFinite(geometry.unit) ? geometry.unit : (Math.min(geometry.width, geometry.height) / 1080);
  const framingScale = getFramingScale(framing);
  const baseH = (hz.bottom - hz.top) * (isPortrait ? 0.46 : 0.54) * framingScale;
  const groundY = hz.bottom - Math.round((isPortrait ? 88 : 24) * unit);
  return { cx, cy, groundY, heroH: baseH, hz, unit, framingScale, isPortrait };
}

/**
 * Transforms a local-space bounding rect through the current Canvas 2D transform matrix (`ctx.getTransform()`)
 * into canvas-space axis-aligned coordinates for accurate `heroBounds` layout auditing (P1-6).
 */
export function boundsOf(ctx, rect, meta = {}) {
  const { x = 0, y = 0, w = 0, h = 0 } = rect || {};
  const m = typeof ctx?.getTransform === "function"
    ? ctx.getTransform()
    : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const corners = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of corners) {
    const tx = m.a * px + m.c * py + m.e;
    const ty = m.b * px + m.d * py + m.f;
    if (tx < minX) minX = tx;
    if (ty < minY) minY = ty;
    if (tx > maxX) maxX = tx;
    if (ty > maxY) maxY = ty;
  }
  return {
    ...meta,
    x: Math.round(minX * 10) / 10,
    y: Math.round(minY * 10) / 10,
    w: Math.round(Math.max(0, maxX - minX) * 10) / 10,
    h: Math.round(Math.max(0, maxY - minY) * 10) / 10,
  };
}

/**
 * Applies a restrained token-override atmosphere glaze when `adapt` customizes `bgBase` or primary accents.
 * No-op under unmodified `adopt` defaults.
 */
export function applyAdaptToneGlaze(ctx, w, h, tokens, defaultTokens) {
  if (!tokens || !defaultTokens) return;
  if (tokens.bgBase && defaultTokens.bgBase && tokens.bgBase !== defaultTokens.bgBase) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = tokens.bgBase;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * Legacy-compatible editorial actor helper (retained for custom user sketches & backward compatibility).
 */
export function drawEditorialActor(ctx, {
  x,
  groundY,
  height = 360,
  tSec = 0,
  progress = 0.5,
  pose = "gaze",
  facing = 1,
  coatColor = "#2A2533",
  scarfColor = "#D97757",
  skinColor = "#F2DEC8",
  hairColor = "#231E26",
  outlineColor = null,
  lineWidth = 3,
  rimLightColor = "rgba(255, 240, 210, 0.45)",
  shadowColor = "rgba(18, 14, 24, 0.24)",
  prop = null,
  beatImpulse = 0,
} = {}) {
  const s = height / 360;
  const breath = Math.sin(tSec * 2.1) * 2.8 * s;
  const wind = Math.sin(tSec * 2.7 + 0.6) * 9 * s + beatImpulse * 10 * s;
  const arc = disneyArc(clamp(progress * 1.15, 0, 1));
  const stride = pose === "walk" ? Math.sin(tSec * 5.2) : 0;

  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 54 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(facing, 1);

  const shoulderY = -258 * s + breath;
  const hemSway = wind * 1.2 + (pose === "walk" ? -14 * s : 0);
  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.moveTo(-26 * s, shoulderY + 6 * s);
  ctx.quadraticCurveTo(0, shoulderY - 8 * s, 28 * s, shoulderY + 8 * s);
  ctx.bezierCurveTo(40 * s, shoulderY + 72 * s, 46 * s + hemSway * 0.4, -108 * s, 54 * s + hemSway * 0.5, -14 * s);
  ctx.quadraticCurveTo(8 * s + hemSway * 0.2, -2 * s, -54 * s + hemSway, -16 * s);
  ctx.bezierCurveTo(-48 * s + hemSway * 0.6, -146 * s, -36 * s, shoulderY + 56 * s, -26 * s, shoulderY + 6 * s);
  ctx.closePath();
  ctx.fill();
  if (outlineColor) { ctx.strokeStyle = outlineColor; ctx.lineWidth = lineWidth; ctx.stroke(); }

  if (rimLightColor) {
    ctx.strokeStyle = rimLightColor;
    ctx.lineWidth = Math.max(1.5, 3.2 * s);
    ctx.beginPath();
    ctx.moveTo(26 * s, shoulderY + 10 * s);
    ctx.bezierCurveTo(38 * s, shoulderY + 74 * s, 44 * s + hemSway * 0.35, -110 * s, 52 * s + hemSway * 0.45, -16 * s);
    ctx.stroke();
  }

  ctx.fillStyle = scarfColor;
  ctx.beginPath();
  ctx.roundRect(-24 * s, shoulderY - 6 * s, 50 * s, 22 * s, 10 * s);
  ctx.fill();

  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(2 * s, shoulderY - 36 * s, 22 * s, 26 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(0, shoulderY - 42 * s, 24 * s, Math.PI * 0.85, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();

  const handX = 68 * s;
  const handY = shoulderY + 46 * s - 28 * s * arc;
  if (prop === "lantern") {
    const g = ctx.createRadialGradient(handX, handY + 34 * s, 4, handX, handY + 34 * s, 72 * s);
    g.addColorStop(0, "rgba(255,224,146,0.72)");
    g.addColorStop(1, "rgba(255,224,146,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(handX, handY + 34 * s, 72 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  return {
    id: "protagonist",
    label: "protagonist",
    x: x - 64 * s,
    y: groundY - 335 * s,
    w: 152 * s,
    h: 340 * s,
  };
}

export function drawWindowBackdrop(ctx, { x, y, w, h, tSec, mood = "cold", frameColor = "#24202D", paneGlow = "#F2C46B" }) {
  ctx.save();
  ctx.fillStyle = mood === "warm" ? "#2E2738" : "#151726";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  ctx.fillStyle = paneGlow;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(x + w * 0.65, y + h * 0.35 + Math.sin(tSec) * 4, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAmbientParticles(ctx, {
  w,
  h,
  tSec,
  count = 22,
  color = "#FFF4DC",
  kind = "dust",
  avoidRect = null,
}) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 67 + 19;
    let px = (rand(seed + 1) * w + tSec * (kind === "rain" ? -70 : 18 + rand(seed + 2) * 24)) % w;
    if (px < 0) px += w;
    let py = (rand(seed + 3) * h + tSec * (kind === "rain" ? 560 : -14 - rand(seed + 4) * 18)) % h;
    if (py < 0) py += h;
    if (avoidRect && px > avoidRect.x && px < avoidRect.x + avoidRect.w && py > avoidRect.y && py < avoidRect.y + avoidRect.h * 0.45) {
      continue;
    }
    ctx.globalAlpha = 0.14 + rand(seed + 5) * 0.28;
    if (kind === "rain") {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 6, py + 28);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 2 + rand(seed + 6) * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Maps any shot's `sceneType` / `hero.action` into one of the 6 expressive narrative archetypes
 * so every lyric line plays out a legible, human-readable scene.
 */
export function resolveNarrativeScene(shot, shotIndex = 0) {
  const raw = String(shot?.sceneType || "").toLowerCase();
  const known = ["rainy-window", "station-train", "paper-letter", "rooftop-dawn", "alley-lantern", "starlight-horizon"];
  if (known.includes(raw)) return raw;
  const action = `${shot?.hero?.action || ""} ${shot?.hero?.subject || ""}`.toLowerCase();
  if (/窗|雨|玻璃|window|rain/.test(action)) return "rainy-window";
  if (/车|站|月台|行李|远行|train|station|leave/.test(action)) return "station-train";
  if (/信|书|纸|翻|写|letter|paper|book|page/.test(action)) return "paper-letter";
  if (/光|破晓|日出|天台|重逢|张开|dawn|sun|climax|embrace/.test(action)) return "rooftop-dawn";
  if (/街|灯|巷|走|雨伞|lantern|street|alley|walk/.test(action)) return "alley-lantern";
  return known[shotIndex % known.length];
}

// ============================================================================
// Versecut v5.0 — Artisanal Physical Media Primitives
//   - 12fps Hand-Drawn Line Boil (`boilStep`, `drawBoilStroke`, `drawBoilPoly`)
//   - Authentic Back-and-Forth Wax Crayon Hatching (`fillCrayonPoly`, `fillCrayonEllipse`, `fillCrayonRect`)
//   - Striped/Dotted Semi-Transparent Washi Tape (`drawWashiTape`)
//   - Pop-Up Book Metallic Brass Brad Joint (`drawBrassBrad`)
//   - True 32-Color 4x4 Ordered Bayer Dither Quantizer (`applyBayerDither32`)
//   - Authentic Multi-Bristle Ink Brush & Vermilion Watermark Blossom (`drawDryInkBranch`, `drawWetVermilionFlower`)
// ============================================================================

export function boilStep(tSec, fps = 12) {
  return Math.floor(Math.max(0, tSec) * fps);
}

/**
 * Strokes a hand-drawn polyline with 12fps living animation line boil & subtle pencil/crayon grain.
 */
export function drawBoilPoly(ctx, pts, {
  color = "#2C2420",
  lineWidth = 3.2,
  boil = 0,
  jitter = 1.9,
  closed = false,
  passes = 2,
  seed = 19,
  alpha = 0.88,
} = {}) {
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let p = 0; p < passes; p++) {
    ctx.globalAlpha = alpha * (p === 0 ? 0.92 : 0.48);
    ctx.lineWidth = lineWidth * (p === 0 ? 1.0 : 0.68);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const s = seed + boil * 97 + p * 311 + i * 29;
      const dx = (rand(s) - 0.5) * jitter * 2;
      const dy = (rand(s + 17) - 0.5) * jitter * 2;
      if (i === 0) ctx.moveTo(pts[i][0] + dx, pts[i][1] + dy);
      else ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
    }
    if (closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fills any polygon with authentic back-and-forth diagonal wax-crayon hatching strokes
 * clipped inside a softly jiggled edge so shapes feel hand-colored on rough toothy paper.
 */
export function fillCrayonPoly(ctx, pts, {
  fill = "#E25E4C",
  strokeColor = null,
  angle = -0.58,
  spacing = 7.5,
  strokeWidth = 6.2,
  boil = 0,
  seed = 31,
  baseAlpha = 0.56,
  hatchAlpha = 0.72,
  outlineWidth = 0,
  outlineColor = "rgba(44,34,28,0.68)",
} = {}) {
  if (!pts || pts.length < 3) return;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const jPts = pts.map(([x, y], i) => {
    const s = seed + boil * 53 + i * 23;
    const jx = x + (rand(s) - 0.5) * 3.0;
    const jy = y + (rand(s + 7) - 0.5) * 3.0;
    if (jx < minX) minX = jx;
    if (jy < minY) minY = jy;
    if (jx > maxX) maxX = jx;
    if (jy > maxY) maxY = jy;
    return [jx, jy];
  });

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(jPts[0][0], jPts[0][1]);
  for (let i = 1; i < jPts.length; i++) ctx.lineTo(jPts[i][0], jPts[i][1]);
  ctx.closePath();

  // Soft toothy under-layer
  ctx.globalAlpha = baseAlpha;
  ctx.fillStyle = fill;
  ctx.fill();

  // Clip & apply parallel diagonal wax-crayon strokes with organic tooth gaps
  ctx.clip();
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const diag = Math.hypot(maxX - minX, maxY - minY) * 0.64 + spacing * 2;
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.strokeStyle = strokeColor || fill;
  ctx.lineCap = "round";
  let idx = 0;
  for (let y = -diag; y <= diag; y += spacing) {
    const s = seed + boil * 13 + idx * 41;
    ctx.globalAlpha = hatchAlpha * (0.58 + rand(s) * 0.42);
    ctx.lineWidth = strokeWidth * (0.72 + rand(s + 5) * 0.48);
    ctx.beginPath();
    const x0 = -diag + (rand(s + 11) - 0.5) * 14;
    const x1 = diag + (rand(s + 17) - 0.5) * 14;
    const midY = y + (rand(s + 23) - 0.5) * spacing * 0.55;
    ctx.moveTo(x0, y + (rand(s + 29) - 0.5) * 2.4);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, midY, x1, y + (rand(s + 37) - 0.5) * 2.4);
    ctx.stroke();
    idx++;
  }
  ctx.restore();

  if (outlineWidth > 0) {
    drawBoilPoly(ctx, pts, {
      color: outlineColor,
      lineWidth: outlineWidth,
      boil,
      jitter: 2.0,
      closed: true,
      passes: 2,
      seed: seed + 701,
    });
  }
}

export function fillCrayonEllipse(ctx, cx, cy, rx, ry, opts = {}) {
  const pts = [];
  const n = opts.segments || 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  fillCrayonPoly(ctx, pts, opts);
}

export function fillCrayonRect(ctx, x, y, w, h, opts = {}) {
  fillCrayonPoly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], opts);
}

/**
 * Draws a hand-torn translucent patterned washi tape strip.
 */
export function drawWashiTape(ctx, x, y, w = 86, h = 24, {
  angle = -0.32,
  baseColor = "rgba(246, 224, 152, 0.80)",
  stripeColor = "rgba(214, 102, 84, 0.42)",
  pattern = "stripe",
  seed = 17,
} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const hw = w * 0.5;
  const hh = h * 0.5;

  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  // Jagged torn right edge
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    ctx.lineTo(hw + (i % 2 === 0 ? -3.5 : 2.5) + (rand(seed + i * 11) - 0.5) * 2, lerp(-hh, hh, u));
  }
  ctx.lineTo(hw, hh);
  ctx.lineTo(-hw, hh);
  // Jagged torn left edge
  for (let i = 4; i >= 1; i--) {
    const u = i / 5;
    ctx.lineTo(-hw + (i % 2 === 0 ? 3.5 : -2.5) + (rand(seed + i * 29) - 0.5) * 2, lerp(-hh, hh, u));
  }
  ctx.closePath();

  ctx.shadowColor = "rgba(24, 16, 8, 0.16)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = baseColor;
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.clip();
  ctx.fillStyle = stripeColor;
  if (pattern === "stripe") {
    for (let sx = -hw - h; sx < hw + h; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, -hh);
      ctx.lineTo(sx + 5, -hh);
      ctx.lineTo(sx - 5, hh);
      ctx.lineTo(sx - 10, hh);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (let sx = -hw + 8; sx < hw; sx += 14) {
      for (let sy = -hh + 6; sy < hh; sy += 12) {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * Draws a metallic pop-up paper puppet brass brad fastener (铜脚钉).
 */
export function drawBrassBrad(ctx, x, y, r = 6.5) {
  ctx.save();
  ctx.shadowColor = "rgba(24,14,6,0.36)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1.5;
  ctx.shadowOffsetY = 2;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.12, x, y, r);
  g.addColorStop(0, "#FFF4C2");
  g.addColorStop(0.45, "#DFAA48");
  g.addColorStop(0.85, "#9A671F");
  g.addColorStop(1, "#5C390E");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(62,36,10,0.65)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/**
 * Quantizes an offscreen low-res canvas (e.g. 320x180) to a curated 32-color palette
 * using real 4x4 ordered Bayer dithering for authentic retro pixel RPG aesthetics.
 */
export function applyBayerDither32(ctx, w, h, paletteRgb, spread = 24) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const nPal = paletteRgb.length;
  for (let y = 0; y < h; y++) {
    const bRow = BAYER_4X4[y & 3];
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] < 24) continue;
      const bias = ((bRow[x & 3] + 0.5) / 16 - 0.5) * spread;
      const r = clamp(d[idx] + bias, 0, 255);
      const g = clamp(d[idx + 1] + bias, 0, 255);
      const b = clamp(d[idx + 2] + bias, 0, 255);
      let best = 0;
      let bestDist = Infinity;
      for (let k = 0; k < nPal; k++) {
        const pr = paletteRgb[k][0] - r;
        const pg = paletteRgb[k][1] - g;
        const pb = paletteRgb[k][2] - b;
        const dist = pr * pr * 0.30 + pg * pg * 0.59 + pb * pb * 0.11;
        if (dist < bestDist) {
          bestDist = dist;
          best = k;
        }
      }
      d[idx] = paletteRgb[best][0];
      d[idx + 1] = paletteRgb[best][1];
      d[idx + 2] = paletteRgb[best][2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Draws an expressive dry-brush calligraphic tree branch with flying-white bristles (侧锋飞白).
 */
export function drawDryInkBranch(ctx, x0, y0, x1, y1, {
  wStart = 22,
  wEnd = 4,
  seed = 71,
  color = "#1F2124",
} = {}) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  // Main ink body with organic bends
  const steps = 14;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const bend = Math.sin(u * Math.PI * 1.4 + seed) * Math.min(26, len * 0.06);
    const knot = (rand(seed + i * 31) - 0.5) * 4;
    pts.push([lerp(x0, x1, u) + nx * (bend + knot), lerp(y0, y1, u) + ny * (bend + knot)]);
  }
  // Core calligraphic brush stroke (correct parameter mapping for drawCalligraphicStroke)
  const endRatio = clamp(wEnd / Math.max(1, wStart), 0.08, 1.5);
  drawCalligraphicStroke(ctx, pts, {
    width: wStart,
    fill: color,
    alpha: 0.84,
    seed,
    taperFn: (u) => lerp(1, endRatio, u) * Math.pow(Math.sin(clamp(u, 0.02, 0.98) * Math.PI), 0.25),
  });
  // Side-brush flying-white bristle streaks
  ctx.strokeStyle = "rgba(244, 239, 227, 0.42)";
  for (let b = 0; b < 4; b++) {
    const off = (b - 1.5) * wStart * 0.18;
    ctx.lineWidth = 1.6 + rand(seed + b * 17) * 1.6;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0] + nx * off * (1 - i / pts.length * 0.6);
      const py = pts[i][1] + ny * off * (1 - i / pts.length * 0.6);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Ink bamboo/plum nodes
  ctx.fillStyle = "rgba(18, 20, 22, 0.72)";
  for (let i = 3; i < pts.length - 2; i += 4) {
    const u = i / steps;
    const rw = lerp(wStart, wEnd, u) * 0.68;
    ctx.beginPath();
    ctx.ellipse(pts[i][0], pts[i][1], rw, 2.6, Math.atan2(dy, dx) + Math.PI * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a wet vermilion blossom bled onto Xuan paper with natural pigment watermark halo.
 */
export function drawWetVermilionFlower(ctx, x, y, r = 18, seed = 11) {
  ctx.save();
  // Soft watery blush halo
  const halo = ctx.createRadialGradient(x, y, r * 0.15, x, y, r * 1.9);
  halo.addColorStop(0, "rgba(206, 44, 34, 0.32)");
  halo.addColorStop(0.55, "rgba(214, 72, 56, 0.14)");
  halo.addColorStop(1, "rgba(214, 72, 56, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // 5 irregular bled petals
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + rand(seed + p * 19) * 0.45;
    const pr = r * (0.44 + rand(seed + p * 31) * 0.24);
    const px = x + Math.cos(a) * r * 0.52;
    const py = y + Math.sin(a) * r * 0.52;
    ctx.fillStyle = p % 2 === 0 ? "rgba(196, 38, 30, 0.78)" : "rgba(218, 62, 48, 0.66)";
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.12, pr * 0.84, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Darker crimson stamen core
  ctx.fillStyle = "rgba(116, 18, 16, 0.85)";
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2, r * 0.18), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

