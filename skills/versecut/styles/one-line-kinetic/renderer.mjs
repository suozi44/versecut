/**
 * Style 10: One-Line & Kinetic Poetry Art Exhibition (一笔画与动态手书 · v7.0 MoMA Lithograph Mastercraft)
 *
 * Completely rebuilt single-line masterwork inspired by Picasso, Jean Cocteau & Matisse:
 *   - Discards the awkward old circle-head / flat-loop chin in favor of a golden-ratio sculptural
 *     artist single-line portrait: sweeping hair waves -> serene arched brow & closed dreaming eyelash ->
 *     delicate classical nose & lips -> slender neck & shoulder arc -> continuous soaring swallow & crescent star!
 *   - Bold, curated museum-grade Matisse cut-out shapes & translucent watercolor pigment plates (terracotta sun disc,
 *     Prussian slate sea-block, warm ochre moon arc) layered in `multiply` for luminous overlapping third colors;
 *   - Sculpted variable-width fountain-pen calligraphy (`drawCalligraphicStroke`) with subtle terracotta dry-point
 *     under-trace cleanly tapered away from nose/lips so facial linework stays razor-pure;
 *   - Dedicated poetic topologies across all 6 `sceneType` archetypes + architectural exhibition typography inside safe bounds.
 */
import { clamp } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  drawCalligraphicStroke,
  drawWatercolorPoly,
  fillPaperSurface,
  getFramingScale,
  makeOvalPolygon,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "one-line-kinetic",
  name: "One-Line & Kinetic Poetry",
  nameZh: "一笔画与动态手书",
  tokens: {
    bgBase: "#FAF7F0",
    ink: "#161514",
    terracotta: "#D85E42",
    slate: "#3D6A96",
    gold: "#E6AF48",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.08,
    lightOpacity: 0.08,
    lightColor: "rgba(255, 248, 232, 0.74)",
    flashColor: "rgba(255, 224, 198, 0.65)",
    grainOpacity: 0.038,
  },
};

function sampleCatmullRom(pts, samplesPerSeg = 10) {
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

/**
 * Golden-ratio continuous single-line topologies for all 6 narrative scenes.
 */
function getOneLineControls(scene, breathe) {
  if (scene === "paper-letter") {
    return [
      [-310, 96 + breathe], [-210, 96], [-198, -36], [-18, 42], [148, -36], [160, 96], [-198, 96],
      [-114, 18], [-32, -74], [48, -142 - breathe], [126, -94], [58, -36], [156, -118], [248, -138 - breathe],
      [210, -48], [286, -16 + breathe], [326, -68 + breathe],
    ];
  }
  if (scene === "alley-lantern") {
    return [
      [-316, 108 + breathe], [-196, 76], [-98, 98], [-16, 46], [-16, -118], [62, -148],
      [110, -96], [112, -14], [56, 34], [-6, 18], [-22, -46], [28, -88], [84, -64],
      [44, 36], [114, 88], [208, 52 - breathe], [268, -28], [320, -64 + breathe],
    ];
  }
  if (scene === "rainy-window") {
    return [
      [-310, 104 + breathe], [-212, 104], [-212, -116], [-126, -162], [-44, -126],
      [-10, -78], [10, -34], [24, -18], [10, -8], [17, 4], [5, 16], [-16, 34], [-48, 62],
      [-86, 104], [114, 104], [172, 44], [208, -54 - breathe], [244, 44], [208, 82], [180, 44],
      [268, -18 + breathe], [322, -42],
    ];
  }
  if (scene === "station-train") {
    return [
      [-318, 102 + breathe], [-232, -38], [-118, -142], [14, -148], [136, -74], [226, 38],
      [304, 98], [104, 98], [-174, 98], [-56, 16], [46, -42 - breathe], [112, -94],
      [166, -118], [130, -52], [208, -84 - breathe], [284, -112], [322, -72 + breathe],
    ];
  }
  if (scene === "starlight-horizon") {
    return [
      [-320, 102 + breathe], [-198, 58], [-100, 86], [-66, -30], [-38, -104], [0, -84],
      [10, -20], [38, -90], [76, -68], [84, 38], [150, 72], [234, 22],
      [272, -72 - breathe], [218, -136], [142, -120], [180, -60], [256, -42], [322, -88 + breathe],
    ];
  }
  // MASTERPIECE DEFAULT (`rooftop-dawn`):
  // Sweeping left hair ribbon -> classical crown -> serene closed eyelash -> delicate nose & lips ->
  // graceful slender neck & collarbone sweep -> continuous soaring swallow & dawn loop!
  return [
    [-312, 118 + breathe], [-256, 56], [-210, -24], [-156, -108], [-76, -154], [6, -144],
    [42, -104], [24, -84], [-10, -78], [16, -64], [46, -68], // serene arched brow & closed eye
    [54, -44], [66, -18], [48, -6], // classical nose bridge & tip
    [56, 6], [46, 16], [52, 24], [34, 42], [4, 48], // soft lips & graceful chin
    [-24, 62], [-34, 104], [-96, 126], [-162, 120], // slender neck sweeping into shoulder line
    [-82, 86], [28, 102], [122, 66], // luminous collarbone ribbon lifting rightward
    [186, 4 - breathe], [228, -82 - breathe], [178, -114], [154, -56], [228, -32], // soaring swallow wing 1
    [292, -98 - breathe], [252, -40], [318, -56 + breathe], // soaring swallow wing 2 & star tail
  ];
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
        accentColor: tokens.terracotta || "#D85E42",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.10,
        carrier: "editorial-clean",
        textShadow: "none",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress, lyricInfo, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const beat = kick?.impulse || 0;
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      const inkCol = tokens.ink || "#161514";
      const terracotta = tokens.terracotta || "#D85E42";
      const slate = tokens.slate || "#3D6A96";
      const gold = tokens.gold || "#E6AF48";

      // 1. Museum Cotton Paper + Sculptural Serif Kanji Watermark
      fillPaperSurface(bgCtx, bw, bh, "claude-paper");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      const cleanText = (lyricInfo?.lyric?.text || "雨光").replace(/[，。！？、\s]/g, "");
      const heroWord = cleanText.slice(0, 2) || "余温";
      bgCtx.save();
      bgCtx.fillStyle = "rgba(26, 24, 22, 0.068)";
      bgCtx.font = `900 ${Math.round((isPortrait ? 270 : 340) * u)}px 'Source Han Serif SC', 'Noto Serif SC', serif`;
      bgCtx.textAlign = "right";
      bgCtx.textBaseline = "middle";
      bgCtx.fillText(heroWord, bw * (isPortrait ? 0.88 : 0.85), bh * (isPortrait ? 0.25 : 0.30) + Math.sin(tSec * 1.1) * 4 * u);
      bgCtx.restore();

      const cx = W * 0.50;
      const cy = H * (isPortrait ? 0.44 : 0.47);
      const sc = (isPortrait ? 1.00 : 1.18) * u * fScale;
      const breathe = Math.sin(tSec * 1.55) * 4.2;

      // 2. Curated MoMA Matisse Cut-Out Pigment Shapes + Watercolor Washes (`multiply` creates lush overlapping tones!)
      worldCtx.save();
      worldCtx.globalCompositeOperation = "multiply";
      // Crisp sculptural Matisse terracotta sun disc behind the soaring bird / profile gaze
      worldCtx.fillStyle = "rgba(216, 94, 66, 0.26)";
      worldCtx.beginPath();
      worldCtx.arc(cx + 148 * sc, cy - 54 * sc, 118 * sc, 0, Math.PI * 2);
      worldCtx.fill();
      // Organic curved Matisse slate-blue botanical/wave paper cut-out anchoring lower-left
      worldCtx.fillStyle = "rgba(61, 106, 150, 0.22)";
      worldCtx.beginPath();
      worldCtx.moveTo(cx - 266 * sc, cy + 126 * sc);
      worldCtx.bezierCurveTo(cx - 252 * sc, cy - 22 * sc, cx - 104 * sc, cy - 52 * sc, cx - 28 * sc, cy + 46 * sc);
      worldCtx.bezierCurveTo(cx + 22 * sc, cy + 114 * sc, cx - 122 * sc, cy + 158 * sc, cx - 266 * sc, cy + 126 * sc);
      worldCtx.closePath();
      worldCtx.fill();
      // Warm ochre-gold organic crescent wash behind crown
      drawWatercolorPoly(worldCtx, makeOvalPolygon(cx - 32 * sc, cy - 108 * sc, 136 * sc, 94 * sc, 16, 89), {
        color: "rgba(230, 175, 72, 0.34)", layers: 7, seed: 89, deform: 0.16, cacheKey: "oneline-v7-wc-gold",
      });
      drawWatercolorPoly(worldCtx, makeOvalPolygon(cx + 116 * sc, cy + 12 * sc, 138 * sc, 106 * sc, 16, 23), {
        color: "rgba(216, 94, 66, 0.24)", layers: 6, seed: 23, deform: 0.19, cacheKey: "oneline-v7-wc-terra",
      });
      worldCtx.restore();

      // Architectural exhibition print frame & micro-typography placed inside camera-safe bounds
      const padX = W * 0.135;
      const padY = H * 0.135;
      worldCtx.save();
      worldCtx.strokeStyle = "rgba(26, 24, 22, 0.15)";
      worldCtx.lineWidth = 1.4 * u;
      worldCtx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);
      // Corner gallery registration ticks
      worldCtx.strokeStyle = "rgba(26, 24, 22, 0.36)";
      worldCtx.lineWidth = 1.6 * u;
      for (const [rx, ry, dx, dy] of [
        [padX, padY, 12, 12],
        [W - padX, padY, -12, 12],
        [padX, H - padY, 12, -12],
        [W - padX, H - padY, -12, -12],
      ]) {
        worldCtx.beginPath();
        worldCtx.moveTo(rx, ry + dy * u); worldCtx.lineTo(rx, ry); worldCtx.lineTo(rx + dx * u, ry);
        worldCtx.stroke();
      }
      worldCtx.fillStyle = "rgba(26, 24, 22, 0.44)";
      worldCtx.font = `600 ${Math.round(12 * u)}px ui-monospace, 'Cascadia Mono', monospace`;
      worldCtx.fillText(`EDITION ${String((shotIndex ?? 0) + 1).padStart(2, "0")} · CONTINUOUS INK`, padX + 18 * u, padY + 26 * u);
      // Small crimson exhibition seal dot at top-right of inner mat
      worldCtx.fillStyle = terracotta;
      worldCtx.beginPath();
      worldCtx.arc(W - padX - 22 * u, padY + 22 * u, 5.0 * u, 0, Math.PI * 2);
      worldCtx.fill();
      worldCtx.restore();

      // Delicate astronomical drafting orbits & fine hairline guides behind the continuous line
      worldCtx.save();
      worldCtx.strokeStyle = "rgba(216, 94, 66, 0.30)";
      worldCtx.lineWidth = 1.5 * u;
      worldCtx.setLineDash([6 * u, 8 * u]);
      worldCtx.beginPath();
      worldCtx.arc(cx + 12 * sc, cy - 14 * sc, 184 * sc, -Math.PI * 0.92, Math.PI * 0.34);
      worldCtx.stroke();
      worldCtx.setLineDash([]);
      worldCtx.strokeStyle = "rgba(61, 106, 150, 0.24)";
      worldCtx.beginPath();
      worldCtx.arc(cx - 88 * sc, cy + 40 * sc, 88 * sc, Math.PI * 0.12, Math.PI * 1.38);
      worldCtx.stroke();
      // Fine horizon datum line anchoring the composition
      worldCtx.strokeStyle = "rgba(26, 24, 22, 0.12)";
      worldCtx.lineWidth = 1.2 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(cx - 280 * sc, cy + 126 * sc);
      worldCtx.lineTo(cx + 280 * sc, cy + 126 * sc);
      worldCtx.stroke();
      worldCtx.restore();

      // 3. Masterpiece Continuous Single-Line Calligraphy Stroke
      const ctrl = getOneLineControls(scene, breathe).map(([x, y]) => [cx + x * sc, cy + y * sc]);
      const smoothPts = sampleCatmullRom(ctrl, 8);
      const drawProgress = clamp(0.86 + shotProgress * 0.16, 0.86, 1.0);
      const count = Math.max(4, Math.floor(smoothPts.length * drawProgress));
      const activePts = smoothPts.slice(0, count);

      // Offset warm terracotta dry-point lithograph under-trace (tapers smoothly to 0 across nose/lips!)
      const tracePts = activePts.map(([x, y], i) => {
        const uu = i / Math.max(1, smoothPts.length - 1);
        const faceDamp = scene === "rooftop-dawn"
          ? 1 - 0.92 * Math.exp(-Math.pow((uu - 0.36) / 0.13, 2))
          : 1;
        return [x + 6.5 * sc * faceDamp, y + 5.2 * sc * faceDamp];
      });
      worldCtx.save();
      worldCtx.lineCap = "round";
      worldCtx.lineJoin = "round";
      worldCtx.strokeStyle = "rgba(216, 94, 66, 0.36)";
      worldCtx.lineWidth = 6.8 * sc;
      worldCtx.beginPath();
      for (let i = 0; i < tracePts.length; i++) {
        const [x, y] = tracePts[i];
        if (i === 0) worldCtx.moveTo(x, y);
        else worldCtx.lineTo(x, y);
      }
      worldCtx.stroke();
      worldCtx.restore();

      // Primary sculpted ink fountain-pen stroke with authentic thick-to-thin brush dynamics
      drawCalligraphicStroke(worldCtx, activePts, {
        width: 10.4 * sc,
        fill: inkCol,
        noiseAmp: 0.08,
        taperFn: (uu) => clamp(0.32 + 0.58 * Math.abs(Math.sin(uu * Math.PI * 4.2 + 0.6)) * Math.sin(clamp(uu, 0.03, 0.97) * Math.PI), 0.24, 1.0),
        seed: 71 + (shotIndex ?? 0) * 13,
        alpha: 0.97,
      });

      // Delicate crimson lip highlight, glowing nib tip & twin minimalist stars
      worldCtx.save();
      if (scene === "rooftop-dawn") {
        worldCtx.fillStyle = "rgba(216, 94, 66, 0.80)";
        worldCtx.beginPath();
        worldCtx.ellipse(cx + 50 * sc, cy + 12 * sc, 7.5 * sc, 4.2 * sc, 0.1, 0, Math.PI * 2);
        worldCtx.fill();
      }
      const tip = activePts[activePts.length - 1];
      const tipHalo = worldCtx.createRadialGradient(tip[0], tip[1], 1, tip[0], tip[1], 28 * sc * (1 + beat * 0.4));
      tipHalo.addColorStop(0, "rgba(216, 94, 66, 0.56)");
      tipHalo.addColorStop(1, "rgba(216, 94, 66, 0)");
      worldCtx.fillStyle = tipHalo;
      worldCtx.beginPath();
      worldCtx.arc(tip[0], tip[1], 28 * sc * (1 + beat * 0.4), 0, Math.PI * 2);
      worldCtx.fill();

      worldCtx.fillStyle = terracotta;
      worldCtx.beginPath();
      worldCtx.arc(tip[0], tip[1], 7.8 * sc * (1 + beat * 0.30), 0, Math.PI * 2);
      worldCtx.fill();

      for (const [sx, sy, baseR, col] of [
        [cx + 184 * sc, cy - 134 * sc + breathe * 0.6, 15, gold],
        [cx - 196 * sc, cy - 92 * sc - breathe * 0.5, 10, slate],
        [cx + 258 * sc, cy + 28 * sc + breathe * 0.4, 8, terracotta],
      ]) {
        const sr = (baseR + beat * 4.5) * sc;
        worldCtx.fillStyle = col;
        worldCtx.beginPath();
        worldCtx.moveTo(sx, sy - sr);
        worldCtx.quadraticCurveTo(sx, sy, sx + sr, sy);
        worldCtx.quadraticCurveTo(sx, sy, sx, sy + sr);
        worldCtx.quadraticCurveTo(sx, sy, sx - sr, sy);
        worldCtx.quadraticCurveTo(sx, sy, sx, sy - sr);
        worldCtx.closePath();
        worldCtx.fill();
      }
      worldCtx.restore();

      const hw = Math.min(W - 32, 420 * sc);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 340 * sc);
      return {
        heroBounds: [{
          id: "oneline-portrait",
          label: "一笔画艺术主像",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.58, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
