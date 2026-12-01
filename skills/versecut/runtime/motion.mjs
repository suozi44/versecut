/**
 * Versecut v5.5 — Deterministic Motion, World Camera, Coverage & Aspect Geometry Core
 *
 * 100% pure-function, FPS-agnostic, DOM-free time evaluation (`t` in seconds):
 *   - Table-driven aspect geometries (16:9, 9:16, 1:1, 4:5) with `unit = min(W, H) / 1080`;
 *   - Unified 3-layer optical coverage math (`STAGE_LAYERS`, `layerScale`, `coverageGap`,
 *     `clampCameraToCoverage`, `drawLayerWithCamera`, `convertCameraKeysForAspect`);
 *   - Fritsch-Carlson monotone cubic Hermite world camera (`createWorldCamera`) with true hard-cut
 *     semantics (`cut: true`), zero overshoot, restrained PUNCH, and hard ban on Dutch-angle rotZ;
 *   - Single source of truth for shot transitions (`TRANSITION_LIMITS`, `resolveTransitionWindow`,
 *     `visibleRevealSec`, `resolveShotState`);
 *   - Asymmetric Disney physics curves (`disneyArc`), 3-layer parallax beat kicks (`evalBeatKicks`),
 *     and radial beat flashes (`evalBeatFlash`).
 */

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a), 0, 1));
export const smoothstep = (e0, e1, x) => {
  const t = invLerp(e0, e1, x);
  return t * t * (3 - 2 * t);
};
export const r1 = (n) => Math.round(n * 10) / 10;
export const r2 = (n) => Math.round(n * 100) / 100;
export const r3 = (n) => Math.round(n * 1000) / 1000;

/**
 * Deterministic PRNG in [0, 1) from integer or float seed. Never uses Math.random().
 */
export function rand(seed) {
  let x = (Math.imul(Math.floor(seed * 1000) ^ 0x9e3779b9, 0x85ebca6b) >>> 0);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Exact cubic-bezier(x1, y1, x2, y2) solver for cinematic reveal / dissolve curves.
 */
export function makeCubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (u) => ((ax * u + bx) * u + cx) * u;
  const sampleDX = (u) => (3 * ax * u + 2 * bx) * u + cx;
  const sampleY = (u) => ((ay * u + by) * u + cy) * u;

  return (t) => {
    const x = clamp(t, 0, 1);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(u) - x;
      if (Math.abs(dx) < 1e-5) break;
      const d = sampleDX(u);
      if (Math.abs(d) < 1e-6) break;
      u = clamp(u - dx / d, 0, 1);
    }
    return sampleY(u);
  };
}

export const EASE = {
  linear: (t) => clamp(t, 0, 1),
  inQuad: (t) => {
    const u = clamp(t, 0, 1);
    return u * u;
  },
  outQuad: (t) => {
    const u = clamp(t, 0, 1);
    return 1 - (1 - u) * (1 - u);
  },
  inOutQuad: (t) => {
    const u = clamp(t, 0, 1);
    return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  },
  outCubic: (t) => {
    const u = clamp(t, 0, 1);
    return 1 - Math.pow(1 - u, 3);
  },
  inOutCubic: (t) => {
    const u = clamp(t, 0, 1);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  },
  outQuart: (t) => {
    const u = clamp(t, 0, 1);
    return 1 - Math.pow(1 - u, 4);
  },
  outQuint: (t) => {
    const u = clamp(t, 0, 1);
    return 1 - Math.pow(1 - u, 5);
  },
  inOutSine: (t) => {
    const u = clamp(t, 0, 1);
    return -(Math.cos(Math.PI * u) - 1) / 2;
  },
  outBack: (t, s = 1.55) => {
    const u = clamp(t, 0, 1) - 1;
    return 1 + (s + 1) * u * u * u + s * u * u;
  },
  cinemaReveal: makeCubicBezier(0.16, 1, 0.3, 1),
  cinemaDissolve: makeCubicBezier(0.22, 1, 0.36, 1),
};

/**
 * Asymmetric Disney motion arc:
 *   Anticipation (pull back) -> Commitment/Strike -> Overshoot -> Settle -> Breath
 */
export function disneyArc(t, {
  anticip = 0.14,
  strike = 0.42,
  overshoot = 0.68,
  settle = 0.90,
  backAmt = -0.09,
  overAmt = 1.07,
} = {}) {
  const u = clamp(t, 0, 1);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < anticip) {
    const p = u / Math.max(1e-4, anticip);
    return backAmt * Math.sin(p * Math.PI * 0.5);
  }
  if (u < strike) {
    const p = (u - anticip) / Math.max(1e-4, strike - anticip);
    return lerp(backAmt, 1.0, EASE.outQuart(p));
  }
  if (u < overshoot) {
    const p = (u - strike) / Math.max(1e-4, overshoot - strike);
    return lerp(1.0, overAmt, Math.sin(p * Math.PI * 0.5));
  }
  if (u < settle) {
    const p = (u - overshoot) / Math.max(1e-4, settle - overshoot);
    return lerp(overAmt, 1.0, EASE.inOutSine(p));
  }
  return 1.0;
}

/**
 * Canonical constants shared by runtime, schema validator, and automated gates.
 */
export const STAGE_LAYERS = Object.freeze([
  Object.freeze({ id: "bg", parallax: 0.38, overscan: 60 }),
  Object.freeze({ id: "world", parallax: 1.0, overscan: 0 }),
  Object.freeze({ id: "fore", parallax: 1.42, overscan: 60 }),
]);

export const CAMERA_MOTION_TYPES = Object.freeze([
  "TRACK",
  "PUSH",
  "PULL_BACK",
  "DIVE",
  "WHIP",
  "PUNCH",
  "HOLD",
]);

export const CAMERA_LIMITS = Object.freeze({
  minZ: 1.0,
  maxZ: 1.65,
  maxLodZ: 2.25,
  maxPunchAmp: 0.06,
  recommendedPunchMin: 0.012,
  recommendedPunchMax: 0.030,
  defaultPunchAmp: 0.022,
  minPunchDur: 0.18,
  maxPunchDur: 0.80,
  defaultPunchDur: 0.42,
  kickReservePx: 8,
});

export const TRANSITION_LIMITS = Object.freeze({
  minDurSec: 0.12,
  maxDurSec: 1.2,
  maxNextShotRatio: 0.6,
  defaultDurSec: 0.48,
  defaultAlign: "center",
  alignments: Object.freeze(["center", "start", "end"]),
});

const ASPECT_TABLE = {
  "16:9": {
    aspect: "16:9",
    width: 1920,
    height: 1080,
    overscan: 60,
    safeZone: {
      left: 120,
      right: 1800,
      top: 72,
      bottom: 996,
      heroZone: { left: 140, right: 1780, top: 96, bottom: 800 },
      lyricBand: { left: 160, right: 1760, top: 816, bottom: 984 },
    },
  },
  "9:16": {
    aspect: "9:16",
    width: 1080,
    height: 1920,
    overscan: 60,
    // Douyin / WeChat Channels safe box: x 108..972, y 288..1540
    safeZone: {
      left: 108,
      right: 972,
      top: 288,
      bottom: 1540,
      heroZone: { left: 108, right: 972, top: 320, bottom: 1220 },
      lyricBand: { left: 108, right: 972, top: 1250, bottom: 1500 },
    },
  },
  "1:1": {
    aspect: "1:1",
    width: 1080,
    height: 1080,
    overscan: 60,
    safeZone: {
      left: 84,
      right: 996,
      top: 72,
      bottom: 1008,
      heroZone: { left: 96, right: 984, top: 92, bottom: 804 },
      lyricBand: { left: 96, right: 984, top: 820, bottom: 992 },
    },
  },
  "4:5": {
    aspect: "4:5",
    width: 1080,
    height: 1350,
    overscan: 60,
    safeZone: {
      left: 84,
      right: 996,
      top: 96,
      bottom: 1254,
      heroZone: { left: 96, right: 984, top: 120, bottom: 978 },
      lyricBand: { left: 96, right: 984, top: 996, bottom: 1224 },
    },
  },
};

export const SUPPORTED_ASPECTS = Object.freeze(Object.keys(ASPECT_TABLE));

/**
 * Table-driven aspect geometry and platform safe zones.
 */
export function getAspectGeometry(aspect = "16:9") {
  const normRaw = String(aspect || "16:9").trim().toLowerCase();
  const key = normRaw === "portrait" ? "9:16"
    : normRaw === "landscape" ? "16:9"
      : normRaw === "square" ? "1:1"
        : ASPECT_TABLE[normRaw] ? normRaw : "16:9";
  const spec = ASPECT_TABLE[key];
  return {
    aspect: spec.aspect,
    width: spec.width,
    height: spec.height,
    cx: spec.width * 0.5,
    cy: spec.height * 0.5,
    overscan: spec.overscan,
    unit: Math.min(spec.width, spec.height) / 1080,
    safeZone: {
      left: spec.safeZone.left,
      right: spec.safeZone.right,
      top: spec.safeZone.top,
      bottom: spec.safeZone.bottom,
      heroZone: { ...spec.safeZone.heroZone },
      lyricBand: { ...spec.safeZone.lyricBand },
    },
  };
}

/**
 * Layer scale factor matching `cameraCssTransform` and `drawLayerWithCamera`.
 */
export function layerScale(z, parallax = 1.0) {
  const factor = parallax === 0 ? 0 : clamp(0.45 + 0.55 * parallax, 0.45, 1.35);
  return 1 + (z - 1) * factor;
}

/**
 * Detailed edge-exposure diagnostics for one stage layer given camera pose.
 */
export function coverageGapDetail(cam, geometry, layer = STAGE_LAYERS[1]) {
  const width = geometry?.width ?? 1920;
  const height = geometry?.height ?? 1080;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const p = Number(layer?.parallax ?? 1);
  const os = Number(layer?.overscan ?? 0);
  const s = layerScale(Number(cam?.z ?? 1), p);
  const marginX = os * s + (s - 1) * cx;
  const marginY = os * s + (s - 1) * cy;
  const dx = Math.abs((cx - Number(cam?.x ?? cx)) * p);
  const dy = Math.abs((cy - Number(cam?.y ?? cy)) * p);
  const gapX = Math.max(dx - marginX, 0);
  const gapY = Math.max(dy - marginY, 0);
  return {
    layerId: layer?.id || "layer",
    scale: s,
    marginX,
    marginY,
    gapX,
    gapY,
    maxGap: Math.max(gapX, gapY),
  };
}

/**
 * Scalar maximum edge-exposure gap in pixels for a layer (or worst across all STAGE_LAYERS when omitted).
 */
export function coverageGap(cam, geometry, layer = null) {
  if (layer) return coverageGapDetail(cam, geometry, layer).maxGap;
  let worst = 0;
  for (const lyr of STAGE_LAYERS) {
    const g = coverageGapDetail(cam, geometry, lyr).maxGap;
    if (g > worst) worst = g;
  }
  return worst;
}

function minZoomForCoverage(geometry, layers, reservePx) {
  const width = geometry?.width ?? 1920;
  const height = geometry?.height ?? 1080;
  const cx = width * 0.5;
  const cy = height * 0.5;
  let minZ = CAMERA_LIMITS.minZ;
  for (const layer of layers) {
    const p = Number(layer?.parallax ?? 1);
    const os = Number(layer?.overscan ?? 0);
    const factor = p === 0 ? 0 : clamp(0.45 + 0.55 * p, 0.45, 1.35);
    if (factor <= 0) continue;
    // margin = (os + dim/2) * s - dim/2 >= reservePx * p
    const needPx = reservePx * Math.max(1, p);
    const sMinX = (cx + needPx) / Math.max(1, cx + os);
    const sMinY = (cy + needPx) / Math.max(1, cy + os);
    const sMin = Math.max(1, sMinX, sMinY);
    const zReq = 1 + (sMin - 1) / factor;
    if (zReq > minZ) minZ = zReq;
  }
  return minZ;
}

/**
 * Clamps camera `(x, y, z)` so all 3 optical layers strictly cover `[0, W] x [0, H]`
 * with optional pixel reserve for beat-kick micro-translations.
 */
export function clampCameraToCoverage(cam, geometry, {
  reservePx = 0,
  layers = STAGE_LAYERS,
  maxZ = null,
} = {}) {
  const width = geometry?.width ?? 1920;
  const height = geometry?.height ?? 1080;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const zCeiling = Number.isFinite(maxZ)
    ? maxZ
    : (cam?.hasLod ? CAMERA_LIMITS.maxLodZ : CAMERA_LIMITS.maxZ);
  const zFloor = minZoomForCoverage(geometry, layers, Math.max(0, Number(reservePx) || 0));
  const z = clamp(Number.isFinite(Number(cam?.z)) ? Number(cam.z) : 1, zFloor, Math.max(zFloor, zCeiling));

  let maxDx = Infinity;
  let maxDy = Infinity;
  for (const layer of layers) {
    const p = Math.abs(Number(layer?.parallax ?? 1));
    if (p < 1e-6) continue;
    const os = Number(layer?.overscan ?? 0);
    const s = layerScale(z, p);
    const marginX = os * s + (s - 1) * cx;
    const marginY = os * s + (s - 1) * cy;
    const availX = Math.max(0, marginX - reservePx * p);
    const availY = Math.max(0, marginY - reservePx * p);
    maxDx = Math.min(maxDx, availX / p);
    maxDy = Math.min(maxDy, availY / p);
  }
  if (!Number.isFinite(maxDx)) maxDx = 0;
  if (!Number.isFinite(maxDy)) maxDy = 0;

  const rawX = Number.isFinite(Number(cam?.x)) ? Number(cam.x) : cx;
  const rawY = Number.isFinite(Number(cam?.y)) ? Number(cam.y) : cy;
  const x = clamp(rawX, cx - maxDx, cx + maxDx);
  const y = clamp(rawY, cy - maxDy, cy + maxDy);

  return {
    ...cam,
    x,
    y,
    z,
    rotZ: 0,
  };
}

/**
 * Center-preserving isotropic camera key conversion between aspects, followed by coverage clamp.
 * Shared single source of truth for `core/render/project.mjs` and `runtime/preview.html`.
 */
export function convertCameraKeysForAspect(cameraKeys = [], fromAspect = "16:9", toAspect = "9:16", {
  reservePx = CAMERA_LIMITS.kickReservePx,
} = {}) {
  const from = getAspectGeometry(fromAspect);
  const to = getAspectGeometry(toAspect);
  if (!Array.isArray(cameraKeys)) return [];
  const k = Math.min(to.width / from.width, to.height / from.height);

  return cameraKeys.map((key) => {
    if (!key || typeof key !== "object") return key;
    const rawX = Number.isFinite(Number(key.x)) ? Number(key.x) : from.cx;
    const rawY = Number.isFinite(Number(key.y)) ? Number(key.y) : from.cy;
    const rawZ = Number.isFinite(Number(key.z)) ? Number(key.z) : 1;
    const mapped = {
      ...key,
      x: to.cx + (rawX - from.cx) * k,
      y: to.cy + (rawY - from.cy) * k,
      z: Math.max(CAMERA_LIMITS.minZ, rawZ),
    };
    const clamped = clampCameraToCoverage(mapped, to, { reservePx });
    return {
      ...key,
      x: r1(clamped.x),
      y: r1(clamped.y),
      z: r3(clamped.z),
    };
  });
}

function normalizeCameraKey(k, cx, cy) {
  return {
    t: Number(k.t),
    x: Number.isFinite(Number(k.x)) ? Number(k.x) : cx,
    y: Number.isFinite(Number(k.y)) ? Number(k.y) : cy,
    z: clamp(
      Number.isFinite(Number(k.z)) ? Number(k.z) : 1,
      CAMERA_LIMITS.minZ,
      CAMERA_LIMITS.maxLodZ,
    ),
    type: String(k.type || k.motionType || "TRACK").toUpperCase(),
    ease: k.ease ? String(k.ease).toLowerCase() : null,
    cut: Boolean(k.cut),
    hasLod: Boolean(k.hasLod),
    punchAmp: clamp(
      Number.isFinite(Number(k.punchAmp)) ? Number(k.punchAmp) : CAMERA_LIMITS.defaultPunchAmp,
      0,
      CAMERA_LIMITS.maxPunchAmp,
    ),
    punchDur: clamp(
      Number.isFinite(Number(k.punchDur)) ? Number(k.punchDur) : CAMERA_LIMITS.defaultPunchDur,
      CAMERA_LIMITS.minPunchDur,
      CAMERA_LIMITS.maxPunchDur,
    ),
    rotZ: 0,
  };
}

/**
 * Fritsch-Carlson monotone cubic Hermite tangents for a continuous run of keyframes.
 * Guarantees C1 smooth motion without overshoot across key values, while respecting explicit HOLD / in-out stops.
 */
function computeMonotoneTangents(run, prop) {
  const n = run.length;
  const m = new Array(n).fill(0);
  if (n < 2) return m;

  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-5, run[i + 1].t - run[i].t);
    d[i] = (run[i + 1][prop] - run[i][prop]) / h[i];
  }

  const isStopKey = (k) => k.type === "HOLD" || k.ease === "in-out" || k.type === "WHIP";

  // Endpoints: soft ease-in / ease-out at run boundaries, zero on HOLD/in-out/WHIP
  m[0] = isStopKey(run[0]) ? 0 : d[0] * 0.5;
  m[n - 1] = isStopKey(run[n - 1]) ? 0 : d[n - 2] * 0.5;

  // Interior tangents via weighted harmonic mean (Fritsch-Carlson / Brodlie)
  for (let i = 1; i < n - 1; i++) {
    if (isStopKey(run[i]) || d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }

  // Enforce strict monotonicity per interval (no overshoot beyond [v_i, v_{i+1}])
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / d[i];
      const beta = m[i + 1] / d[i];
      const mag = Math.hypot(alpha, beta);
      if (mag > 3) {
        const tau = 3 / mag;
        m[i] = tau * alpha * d[i];
        m[i + 1] = tau * beta * d[i];
      }
    }
  }
  return m;
}

function evalHermite(v0, v1, m0, m1, h, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  return h00 * v0 + h10 * h * m0 + h01 * v1 + h11 * h * m1;
}

function evalHermiteDeriv(v0, v1, m0, m1, h, u) {
  const u2 = u * u;
  const dh00 = (6 * u2 - 6 * u) / h;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = (-6 * u2 + 6 * u) / h;
  const dh11 = 3 * u2 - 2 * u;
  return dh00 * v0 + dh10 * m0 + dh01 * v1 + dh11 * m1;
}

/**
 * Continuous Fritsch-Carlson Hermite World Camera with true hard-cut semantics,
 * restrained PUNCH, strict coverage clamping, and zero Dutch angle.
 */
export function createWorldCamera(rawKeys = [], {
  width = 1920,
  height = 1080,
  reservePx = CAMERA_LIMITS.kickReservePx,
  clampCoverage = true,
} = {}) {
  const geometry = { width, height, cx: width * 0.5, cy: height * 0.5 };
  const cx = geometry.cx;
  const cy = geometry.cy;

  const sorted = (Array.isArray(rawKeys) ? rawKeys : [])
    .filter((k) => k && Number.isFinite(Number(k.t)))
    .map((k) => normalizeCameraKey(k, cx, cy))
    .sort((a, b) => a.t - b.t);

  const keys = sorted.length
    ? sorted
    : [normalizeCameraKey({ t: 0, x: cx, y: cy, z: 1, type: "HOLD", punchAmp: 0 }, cx, cy)];

  // Split keys into continuous Hermite runs separated by `cut: true` keys.
  // When keys[i+1].cut === true, the camera holds keys[i] for t in [keys[i].t, keys[i+1].t)
  // and snaps instantaneously to keys[i+1] at t = keys[i+1].t.
  const runs = [];
  let curRunStart = 0;
  for (let i = 1; i < keys.length; i++) {
    if (keys[i].cut) {
      runs.push({ startIdx: curRunStart, endIdx: i - 1 });
      curRunStart = i;
    }
  }
  runs.push({ startIdx: curRunStart, endIdx: keys.length - 1 });

  const tangentsX = new Array(keys.length).fill(0);
  const tangentsY = new Array(keys.length).fill(0);
  const tangentsZ = new Array(keys.length).fill(0);

  for (const run of runs) {
    const slice = keys.slice(run.startIdx, run.endIdx + 1);
    const mx = computeMonotoneTangents(slice, "x");
    const my = computeMonotoneTangents(slice, "y");
    const mz = computeMonotoneTangents(slice, "z");
    for (let j = 0; j < slice.length; j++) {
      tangentsX[run.startIdx + j] = mx[j];
      tangentsY[run.startIdx + j] = my[j];
      tangentsZ[run.startIdx + j] = mz[j];
    }
  }

  const punches = keys.filter((k) => k.type === "PUNCH");

  function evalBaseWithDeriv(t) {
    if (t <= keys[0].t) {
      const k = keys[0];
      return { x: k.x, y: k.y, z: k.z, vx: 0, vy: 0, vz: 0, type: k.type, hasLod: k.hasLod, isCutBoundary: false };
    }
    const last = keys[keys.length - 1];
    if (t >= last.t) {
      return { x: last.x, y: last.y, z: last.z, vx: 0, vy: 0, vz: 0, type: last.type, hasLod: last.hasLod, isCutBoundary: false };
    }

    // Binary search for largest idx such that keys[idx].t <= t
    let lo = 0;
    let hi = keys.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (keys[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const idx = lo;
    const a = keys[idx];
    const b = keys[idx + 1];

    // True hard cut: hold `a` throughout [a.t, b.t), snap to `b` at t >= b.t
    if (b.cut) {
      if (t < b.t) {
        return { x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0, type: a.type, hasLod: a.hasLod, isCutBoundary: true };
      }
      return { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, type: b.type, hasLod: b.hasLod, isCutBoundary: true };
    }

    const span = Math.max(1e-5, b.t - a.t);
    const u = clamp((t - a.t) / span, 0, 1);
    const segType = b.type === "WHIP" || a.type === "WHIP" ? "WHIP" : b.type;

    if (segType === "WHIP") {
      const w = EASE.inOutCubic(u);
      const dw = u < 0.5 ? 12 * u * u : 12 * (1 - u) * (1 - u);
      return {
        x: lerp(a.x, b.x, w),
        y: lerp(a.y, b.y, w),
        z: lerp(a.z, b.z, w),
        vx: ((b.x - a.x) * dw) / span,
        vy: ((b.y - a.y) * dw) / span,
        vz: ((b.z - a.z) * dw) / span,
        type: segType,
        hasLod: Boolean(a.hasLod || b.hasLod),
        isCutBoundary: false,
      };
    }

    const x = evalHermite(a.x, b.x, tangentsX[idx], tangentsX[idx + 1], span, u);
    const y = evalHermite(a.y, b.y, tangentsY[idx], tangentsY[idx + 1], span, u);
    const z = evalHermite(a.z, b.z, tangentsZ[idx], tangentsZ[idx + 1], span, u);
    const vx = evalHermiteDeriv(a.x, b.x, tangentsX[idx], tangentsX[idx + 1], span, u);
    const vy = evalHermiteDeriv(a.y, b.y, tangentsY[idx], tangentsY[idx + 1], span, u);
    const vz = evalHermiteDeriv(a.z, b.z, tangentsZ[idx], tangentsZ[idx + 1], span, u);

    return {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      type: segType,
      hasLod: Boolean(a.hasLod || b.hasLod),
      isCutBoundary: false,
    };
  }

  function evalPunchDelta(t) {
    let dz = 0;
    let dy = 0;
    for (const p of punches) {
      const dt = t - p.t;
      if (dt < -0.09 || dt > p.punchDur) continue;
      if (dt < 0) {
        const u = 1 + dt / 0.09;
        dz -= p.punchAmp * 0.18 * Math.sin(u * Math.PI * 0.5);
      } else {
        const u = dt / p.punchDur;
        const env = Math.exp(-u * 5.2) * Math.cos(u * Math.PI * 1.15);
        dz += p.punchAmp * env;
        dy += p.punchAmp * 42 * Math.exp(-u * 6.5);
      }
    }
    return { dz, dy };
  }

  function sample(t) {
    const base = evalBaseWithDeriv(t);
    const pd = evalPunchDelta(t);
    const maxZ = base.hasLod ? CAMERA_LIMITS.maxLodZ : CAMERA_LIMITS.maxZ;
    let pose = {
      t,
      x: base.x,
      y: base.y + pd.dy,
      z: clamp(base.z + pd.dz, CAMERA_LIMITS.minZ, maxZ),
      vx: base.vx,
      vy: base.vy,
      vz: base.vz,
      speed: Math.hypot(base.vx, base.vy),
      type: base.type,
      hasLod: base.hasLod,
      rotZ: 0,
    };
    if (clampCoverage) {
      pose = clampCameraToCoverage(pose, geometry, { reservePx, maxZ });
    }
    return pose;
  }

  return { keys, sample };
}

/**
 * Compute CSS transform for a stage layer given camera sample and parallax factor.
 */
export function cameraCssTransform(cam, { width = 1920, height = 1080, parallax = 1.0 } = {}) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const dx = (cx - cam.x) * parallax;
  const dy = (cy - cam.y) * parallax;
  const z = layerScale(cam.z, parallax);
  return `translate3d(${r2(dx)}px, ${r2(dy)}px, 0) scale(${r3(z)})`;
}

/**
 * Draws an offscreen stage layer canvas onto a composite canvas using the exact same
 * camera + parallax + overscan transform as `cameraCssTransform`.
 */
export function drawLayerWithCamera(dstCtx, srcCanvas, cam, {
  width = 1920,
  height = 1080,
  parallax = 1.0,
  overscan = 0,
} = {}) {
  const s = layerScale(cam.z, parallax);
  const dx = (width * 0.5 - cam.x) * parallax;
  const dy = (height * 0.5 - cam.y) * parallax;
  const tx = width * 0.5 + dx - (width * 0.5 + overscan) * s;
  const ty = height * 0.5 + dy - (height * 0.5 + overscan) * s;
  dstCtx.setTransform(s, 0, 0, s, tx, ty);
  dstCtx.drawImage(srcCanvas, 0, 0);
}

/**
 * Restrained 3-layer render beat kicks (anticipate 0.1s before hit, 1.8:1 vertical gravity bounce).
 * Strictly clamped so scenes feel alive without cheap screen-shaking.
 */
export function evalBeatKicks(outSec, kicks = []) {
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let impulse = 0;
  for (const k of kicks || []) {
    const at = Number(k.atSec ?? k.tSec ?? k.t);
    if (!Number.isFinite(at)) continue;
    const strength = clamp(Number(k.strength ?? 0.6), 0.1, 1.5);
    const anticip = clamp(Number(k.anticipSec ?? 0.09), 0.04, 0.16);
    const dt = outSec - at;
    if (dt < -anticip || dt > 0.38) continue;
    if (dt < 0) {
      const u = 1 + dt / anticip;
      const pull = Math.sin(u * Math.PI * 0.5);
      dy -= 0.9 * strength * pull;
      dz -= 0.0006 * strength * pull;
    } else {
      const u = dt / 0.38;
      const dec = Math.exp(-u * 7.2);
      const bounce = dec * Math.cos(u * Math.PI * 1.6);
      const dir = (Math.round(at * 10) % 2 === 0 ? 1 : -1);
      dx += dir * 1.5 * strength * bounce;
      dy += 2.7 * strength * bounce;
      dz += 0.0018 * strength * dec;
      impulse = Math.max(impulse, strength * dec);
    }
  }
  return {
    dx: clamp(dx, -4, 4),
    dy: clamp(dy, -6, 6),
    dz: clamp(dz, -0.0015, 0.0035),
    impulse: clamp(impulse, 0, 1),
  };
}

/**
 * Restrained radial highlight flash on major chorus/drop hits.
 */
export function evalBeatFlash(outSec, flashes = []) {
  let intensity = 0;
  for (const fl of flashes || []) {
    const at = Number(fl.atSec ?? fl.tSec ?? fl.t);
    if (!Number.isFinite(at)) continue;
    const dur = clamp(Number(fl.durSec ?? 0.36), 0.12, 0.8);
    const peak = clamp(Number(fl.peak ?? 0.24), 0.04, 0.42);
    const dt = outSec - at;
    if (dt < -0.02 || dt > dur) continue;
    const env = dt < 0
      ? (dt + 0.02) / 0.02
      : Math.exp((-dt / dur) * 4.4);
    intensity = Math.max(intensity, peak * env);
  }
  return clamp(intensity, 0, 0.42);
}

/**
 * Single source of truth for shot-to-shot transition timing window.
 * Supports `align: "center" | "start" | "end"` (default `"center"` so 50% reveal hits `nextShot.startSec`).
 */
export function resolveTransitionWindow(prevShot, nextShot) {
  if (!prevShot || !nextShot) return null;
  const tr = prevShot.transitionOut;
  if (!tr || !tr.type || tr.type === "cut") return null;

  const rawDur = Number(tr.durSec ?? TRANSITION_LIMITS.defaultDurSec);
  const nextDur = Math.max(0.05, Number(nextShot.endSec) - Number(nextShot.startSec));
  const prevDur = Math.max(0.05, Number(prevShot.endSec) - Number(prevShot.startSec));
  const clampedDur = clamp(
    Number.isFinite(rawDur) ? rawDur : TRANSITION_LIMITS.defaultDurSec,
    TRANSITION_LIMITS.minDurSec,
    TRANSITION_LIMITS.maxDurSec,
  );
  const align = TRANSITION_LIMITS.alignments.includes(tr.align)
    ? tr.align
    : TRANSITION_LIMITS.defaultAlign;
  const cutSec = Number(nextShot.startSec);

  let startSec;
  let endSec;
  if (align === "start") {
    const effDur = Math.min(clampedDur, nextDur * 0.95);
    startSec = cutSec;
    endSec = cutSec + effDur;
  } else if (align === "end") {
    const effDur = Math.min(clampedDur, prevDur * 0.95);
    startSec = cutSec - effDur;
    endSec = cutSec;
  } else {
    const halfMax = Math.min(clampedDur * 0.5, prevDur * 0.48, nextDur * 0.48);
    startSec = cutSec - halfMax;
    endSec = cutSec + halfMax;
  }

  const durSec = Math.max(1e-4, endSec - startSec);
  return {
    type: tr.type,
    align,
    cutSec,
    startSec,
    endSec,
    durSec,
    requestedDurSec: clampedDur,
    revealSec: startSec + durSec * 0.5,
  };
}

/**
 * Returns the moment at which `nextShot` becomes >=50% visually revealed.
 */
export function visibleRevealSec(prevShot, nextShot) {
  if (!nextShot) return 0;
  const win = resolveTransitionWindow(prevShot, nextShot);
  return win ? win.revealSec : Number(nextShot.startSec);
}

/**
 * Resolves active shot and cross-shot transition state at story timestamp `tSec`.
 */
export function resolveShotState(shots = [], tSec = 0) {
  if (!Array.isArray(shots) || !shots.length) {
    return {
      shot: null,
      index: -1,
      localSec: 0,
      progress: 0,
      prevShot: null,
      nextShot: null,
      transitionProgress: 0,
      transitionType: null,
      transition: null,
    };
  }
  let idx = shots.length - 1;
  for (let i = 0; i < shots.length; i++) {
    if (tSec >= shots[i].startSec && tSec < shots[i].endSec) {
      idx = i;
      break;
    }
    if (tSec < shots[i].startSec) {
      idx = Math.max(0, i - 1);
      break;
    }
  }
  const shot = shots[idx];
  const dur = Math.max(0.05, shot.endSec - shot.startSec);
  const localSec = clamp(tSec - shot.startSec, 0, dur);
  const progress = clamp(localSec / dur, 0, 1);

  const prevShot = idx > 0 ? shots[idx - 1] : null;
  const nextShot = idx + 1 < shots.length ? shots[idx + 1] : null;

  let transition = null;
  // Check incoming transition from prevShot -> shot
  const inWin = prevShot ? resolveTransitionWindow(prevShot, shot) : null;
  if (inWin && tSec >= inWin.startSec && tSec < inWin.endSec) {
    const p = clamp((tSec - inWin.startSec) / inWin.durSec, 0, 1);
    transition = {
      ...inWin,
      fromShot: prevShot,
      toShot: shot,
      fromIndex: idx - 1,
      toIndex: idx,
      progress: p,
      outgoingWeight: clamp(1 - p, 0, 1),
      phase: "incoming",
    };
  } else {
    // Check outgoing transition from shot -> nextShot (for center / end alignment)
    const outWin = nextShot ? resolveTransitionWindow(shot, nextShot) : null;
    if (outWin && tSec >= outWin.startSec && tSec < outWin.endSec) {
      const p = clamp((tSec - outWin.startSec) / outWin.durSec, 0, 1);
      transition = {
        ...outWin,
        fromShot: shot,
        toShot: nextShot,
        fromIndex: idx,
        toIndex: idx + 1,
        progress: p,
        outgoingWeight: clamp(1 - p, 0, 1),
        phase: "outgoing",
      };
    }
  }

  return {
    shot,
    index: idx,
    localSec,
    progress,
    prevShot,
    nextShot,
    transitionProgress: transition ? transition.outgoingWeight : 0,
    transitionType: transition ? transition.type : null,
    transition,
  };
}
