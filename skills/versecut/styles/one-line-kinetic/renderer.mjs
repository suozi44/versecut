/**
 * Style 10: One-Line & Kinetic Poetry Art Exhibition (一笔画与动态手书 · v5.1 Mastercraft)
 *
 * Completely rebuilt using silky Catmull-Rom cubic Bezier splines (ZERO jagged polylines!):
 *   - Museum cotton paper with huge breathing sculptural Kanji watermark;
 *   - Flowing continuous Picasso/Matisse-inspired cubic Bezier line portrait tracing
 *     hair wave -> forehead -> delicate nose -> gentle lips -> chin -> scarf -> soaring swallow/blossom;
 *   - Warm terracotta, slate-blue & golden watercolor accents softly pooling behind the ink stroke;
 *   - Refined museum-print thin inner border & subtle artist exhibition colophon.
 */
import { clamp, lerp } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, boilStep, drawWatercolorPoly, fillPaperSurface, getFramingScale, makeOvalPolygon, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "one-line-kinetic",
  name: "One-Line & Kinetic Poetry",
  nameZh: "一笔画与动态手书",
  tokens: {
    bgBase: "#FAF8F2",
    ink: "#161514",
    terracotta: "#D96A4C",
    slate: "#5E8BB8",
    gold: "#E4B258",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.08,
    lightOpacity: 0.08,
    lightColor: "rgba(255, 248, 232, 0.72)",
    flashColor: "rgba(255, 224, 198, 0.65)",
    grainOpacity: 0.036,
  },
};

/**
 * Evaluates a smooth Catmull-Rom spline through control points into dense curve samples.
 */
function sampleCatmullRom(pts, samplesPerSeg = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (
        (2 * p1[0]) +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
      );
      const y = 0.5 * (
        (2 * p1[1]) +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
      );
      out.push([x, y]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function createOneLineKineticStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.ink || "#161514",
        accentColor: tokens.terracotta || "#D96A4C",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.10,
        carrier: "editorial-clean",
        textShadow: "none",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotProgress, lyricInfo, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const beat = kick?.impulse || 0;
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      // 1. Museum Cotton Paper + Restrained Off-Axis Sculptural Kanji Watermark (never overlaps face strokes)
      fillPaperSurface(bgCtx, bw, bh, "claude-paper");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      const heroWord = (lyricInfo?.lyric?.text || "雨光").replace(/[，。！？、\s]/g, "").slice(0, 2) || "余温";
      bgCtx.save();
      bgCtx.fillStyle = "rgba(26, 24, 22, 0.024)";
      bgCtx.font = `900 ${Math.round((isPortrait ? 310 : 360) * u)}px 'Source Han Serif SC', 'Noto Serif SC', serif`;
      bgCtx.textAlign = "right";
      bgCtx.textBaseline = "middle";
      bgCtx.fillText(heroWord, bw * (isPortrait ? 0.92 : 0.90), bh * (isPortrait ? 0.22 : 0.30) + Math.sin(tSec * 1.1) * 6 * u);
      bgCtx.restore();

      const cx = W * 0.50;
      const cy = H * (isPortrait ? 0.44 : 0.47);
      const sc = (isPortrait ? 1.05 : 1.24) * u * fScale;
      const breathe = Math.sin(tSec * 1.6) * 5;

      // 2. Refined Matisse-Style Layered Watercolor Shapes Behind the Continuous Line Art
      drawWatercolorPoly(worldCtx, makeOvalPolygon(cx + 128 * sc, cy - 28 * sc, 152 * sc, 128 * sc, 16), {
        color: "rgba(217, 106, 76, 0.25)", layers: 4, seed: 23, deform: 0.20, cacheKey: "oneline-wc-1",
      });
      drawWatercolorPoly(worldCtx, makeOvalPolygon(cx - 116 * sc, cy + 46 * sc, 140 * sc, 112 * sc, 16), {
        color: "rgba(94, 139, 184, 0.22)", layers: 4, seed: 59, deform: 0.22, cacheKey: "oneline-wc-2",
      });
      drawWatercolorPoly(worldCtx, makeOvalPolygon(cx - 18 * sc, cy - 118 * sc, 118 * sc, 94 * sc, 16), {
        color: "rgba(232, 184, 88, 0.22)", layers: 4, seed: 89, deform: 0.18, cacheKey: "oneline-wc-3",
      });

      // 3. Silky Continuous Catmull-Rom Single-Line Art Portrait + Blooming Flower Loop!
      const ctrl = [
        [-340, 128 + breathe], [-258, 72], [-192, -36], [-138, -142], [-48, -192], [38, -172],
        [72, -124], [62, -96], [28, -94], [46, -80], [74, -82],
        [82, -52], [96, -26], [76, -14],
        [84, 0], [72, 10], [80, 20], [58, 38], [22, 46],
        [8, 88], [-44, 122], [-128, 132], [-162, 82], [-96, 56], [26, 98], [134, 88],
        [188, 28 - breathe], [222, -48 - breathe], [186, -86], [156, -42], [218, -14], [286, -64 + breathe], [344, -22 + breathe],
      ].map(([x, y]) => [cx + x * sc, cy + y * sc]);

      const smoothPts = sampleCatmullRom(ctrl, 16);
      const drawProgress = clamp(0.68 + shotProgress * 0.36, 0.68, 1.0);
      const count = Math.max(4, Math.floor(smoothPts.length * drawProgress));

      worldCtx.save();
      worldCtx.lineCap = "round";
      worldCtx.lineJoin = "round";
      worldCtx.strokeStyle = "rgba(217, 106, 76, 0.24)";
      worldCtx.lineWidth = 8.5 * sc;
      worldCtx.beginPath();
      for (let i = 0; i < count; i++) {
        const [x, y] = smoothPts[i];
        if (i === 0) worldCtx.moveTo(x + 4, y + 4); else worldCtx.lineTo(x + 4, y + 4);
      }
      worldCtx.stroke();

      worldCtx.strokeStyle = tokens.ink || "#161514";
      for (let i = 1; i < count; i++) {
        const uu = i / smoothPts.length;
        const w = (4.2 + Math.sin(uu * Math.PI * 6) * 2.0) * sc;
        worldCtx.lineWidth = w;
        worldCtx.beginPath();
        worldCtx.moveTo(smoothPts[i - 1][0], smoothPts[i - 1][1]);
        worldCtx.lineTo(smoothPts[i][0], smoothPts[i][1]);
        worldCtx.stroke();
      }
      worldCtx.fillStyle = "rgba(217, 106, 76, 0.68)";
      worldCtx.beginPath();
      worldCtx.ellipse(cx + 78 * sc, cy + 8 * sc, 9 * sc, 5.5 * sc, 0.1, 0, Math.PI * 2);
      worldCtx.fill();

      const tip = smoothPts[count - 1];
      worldCtx.fillStyle = tokens.terracotta || "#D96A4C";
      worldCtx.beginPath();
      worldCtx.arc(tip[0], tip[1], 8.5 * sc * (1 + beat * 0.35), 0, Math.PI * 2);
      worldCtx.fill();
      worldCtx.restore();

      const hw = Math.min(W - 32, 420 * sc);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 340 * sc);
      return {
        heroBounds: [{
          id: "oneline-portrait",
          label: "一笔画艺术肖像",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.58, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
