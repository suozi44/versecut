/**
 * Style 01: Wax Crayon & Watercolor Picture Book (蜡笔 / 水彩绘本风 · v5.1 Mastercraft)
 *
 * Refined after 1:1 visual audit against benchmark frame 08 & 09:
 *   - Full-bleed rich vertical wax-crayon curtain/rain backdrop (zero empty sterile paper);
 *   - Large intimate close-up crayon girl wiping mist/tears by the thick emerald crayon window frame
 *     with warm blush, red hairclip, textured slate-blue sweater & soft blossoms at sill;
 *   - Chorus blooms into a HUGE lush crimson crayon umbrella spanning the top frame over a cozy
 *     couple in blue sweater & yellow raincoat against a dreamy rainbow watercolor rainstorm & striped café awning!
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  drawBoilPoly,
  drawWatercolorPoly,
  fillCrayonEllipse,
  fillCrayonPoly,
  fillCrayonRect,
  fillPaperSurface,
  getFramingScale,
  makeOvalPolygon,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "editorial-paper",
  name: "Crayon & Watercolor Book",
  nameZh: "蜡笔水彩绘本风",
  tokens: {
    bgBase: "#F4EBD6",
    ink: "#2A221E",
    accent: "#D84238",
    rainBlue: "#68A8CC",
    coatYellow: "#EBB844",
    sweaterBlue: "#7299B4",
  },
  optical: {
    bgBlurPx: 0.25,
    foreBlurPx: 0.8,
    vignetteOpacity: 0.14,
    lightOpacity: 0.14,
    lightColor: "rgba(255, 248, 224, 0.86)",
    flashColor: "rgba(255, 232, 186, 0.80)",
    grainOpacity: 0.048,
  },
};

function drawCrayonCharacter(ctx, cx, cy, {
  scale = 1,
  variant = "girl",
  pose = "wipe",
  boil = 0,
  seed = 17,
}) {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  // Textured warm sweater or mustard raincoat
  if (variant === "girl") {
    fillCrayonPoly(ctx, [
      [-86, 66], [-96, 260], [98, 260], [88, 66], [42, 48], [-42, 48],
    ], {
      fill: "#6F99B8",
      strokeColor: "#4E799B",
      spacing: 7,
      strokeWidth: 9,
      angle: -0.42,
      boil,
      seed: seed + 11,
      baseAlpha: 0.78,
      hatchAlpha: 0.88,
    });
    // Crisp white Peter-Pan collar
    fillCrayonEllipse(ctx, 0, 74, 52, 22, {
      fill: "#FAF7EE",
      strokeColor: "#E8DFCA",
      spacing: 6,
      strokeWidth: 6,
      boil,
      seed: seed + 19,
      baseAlpha: 0.88,
    });
  } else {
    fillCrayonPoly(ctx, [
      [-92, 56], [-108, 268], [108, 268], [92, 56], [46, 40], [-46, 40],
    ], {
      fill: "#EBB63E",
      strokeColor: "#CE921C",
      spacing: 7.5,
      strokeWidth: 9,
      angle: 0.45,
      boil,
      seed: seed + 13,
      baseAlpha: 0.80,
      hatchAlpha: 0.88,
    });
    for (let b = 0; b < 3; b++) {
      fillCrayonEllipse(ctx, 0, 114 + b * 42, 7.5, 7.5, { fill: "#6A4624", boil, seed: seed + b * 7, baseAlpha: 0.9 });
    }
  }

  // Ears
  fillCrayonEllipse(ctx, -84, -14, 18, 20, { fill: "#F6D9B8", boil, seed: seed + 25, baseAlpha: 0.82 });
  fillCrayonEllipse(ctx, 84, -14, 18, 20, { fill: "#F6D9B8", boil, seed: seed + 27, baseAlpha: 0.82 });

  // Warm soft round face
  fillCrayonEllipse(ctx, 0, -24, 88, 86, {
    fill: "#F9E2C6",
    strokeColor: "#EFCBA6",
    spacing: 9,
    strokeWidth: 9,
    angle: -0.25,
    boil,
    seed: seed + 31,
    baseAlpha: 0.84,
    hatchAlpha: 0.56,
  });

  // Soft watercolor rosy cheeks
  for (const rx of [-50, 50]) {
    const g = ctx.createRadialGradient(rx, -2, 3, rx, -2, 30);
    g.addColorStop(0, "rgba(238, 122, 126, 0.56)");
    g.addColorStop(1, "rgba(238, 122, 126, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(rx, -2, 30, 0, Math.PI * 2); ctx.fill();
  }

  // Lush hand-hatched Crayon Hair (thick tactile strokes matching benchmark!)
  const hairPts = variant === "girl"
    ? [[-98, -4], [-102, -88], [-58, -134], [8, -140], [74, -118], [102, -30], [82, -10], [54, -56], [10, -76], [-44, -72], [-76, -30]]
    : [[-92, -26], [-92, -100], [-42, -138], [18, -142], [80, -118], [98, -38], [68, -54], [28, -80], [-24, -80], [-66, -50]];
  fillCrayonPoly(ctx, hairPts, {
    fill: variant === "girl" ? "#2E2B2E" : "#5B3B28",
    strokeColor: variant === "girl" ? "#1A181C" : "#3E2416",
    spacing: 6,
    strokeWidth: 9,
    angle: -0.78,
    boil,
    seed: seed + 47,
    baseAlpha: 0.80,
    hatchAlpha: 0.92,
  });

  // Signature crimson crayon hairclip
  if (variant === "girl") {
    fillCrayonRect(ctx, 30, -108, 42, 14, {
      fill: "#DC4036",
      strokeColor: "#AE241C",
      spacing: 4,
      strokeWidth: 6,
      boil,
      seed: seed + 61,
      baseAlpha: 0.92,
    });
  }

  // Expressive Eyes & Emotion
  if (pose === "wipe") {
    drawBoilPoly(ctx, [[-48, -22], [-34, -15], [-20, -22]], { color: "#2A221E", lineWidth: 5, boil, jitter: 1.5, seed: seed + 71 });
    drawBoilPoly(ctx, [[18, -22], [32, -15], [46, -22]], { color: "#2A221E", lineWidth: 5, boil, jitter: 1.5, seed: seed + 77 });
    drawBoilPoly(ctx, [[-12, 14], [0, 20], [12, 14]], { color: "#56382C", lineWidth: 3.8, boil, jitter: 1.1, seed: seed + 83 });
    // Cozy raised sleeve arm wiping cheek/glass
    fillCrayonPoly(ctx, [[22, 140], [10, 26], [116, 12], [124, 58], [62, 76], [70, 152]], {
      fill: "#79A2C0",
      strokeColor: "#5882A4",
      spacing: 6.5,
      strokeWidth: 8,
      boil,
      seed: seed + 91,
      baseAlpha: 0.84,
    });
    fillCrayonEllipse(ctx, 18, 22, 22, 18, { fill: "#F9E2C6", boil, seed: seed + 97, baseAlpha: 0.9 });
  } else {
    for (const ex of [-28, 28]) {
      ctx.fillStyle = "#261E1A";
      ctx.beginPath(); ctx.ellipse(ex, -24, 11, 14.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFDF8";
      ctx.beginPath(); ctx.arc(ex + 3.5, -30, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    drawBoilPoly(ctx, [[-10, 14], [0, 24], [10, 14]], { color: "#6E3A32", lineWidth: 4, boil, jitter: 1.0, seed: seed + 89 });
  }
  ctx.restore();
}

function drawGiantCrayonUmbrella(ctx, cx, cy, r, { boil = 0, openP = 1, seed = 211 }) {
  const rad = r * clamp(0.55 + openP * 0.45, 0.55, 1.06);
  ctx.save();
  // Warm curved umbrella J-handle
  drawBoilPoly(ctx, [[cx - 24, cy - rad * 0.08], [cx - 24, cy + rad * 1.12], [cx - 46, cy + rad * 1.18], [cx - 56, cy + rad * 1.02]], {
    color: "#7C4C28",
    lineWidth: 10,
    boil,
    jitter: 2.0,
    seed: seed + 5,
  });
  // Sweeping painterly crimson umbrella canopy
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.54]);
  }
  pts.push([cx + rad * 0.68, cy + 12], [cx, cy - 10], [cx - rad * 0.68, cy + 12]);
  fillCrayonPoly(ctx, pts, {
    fill: "#D4362C",
    strokeColor: "#A61E18",
    spacing: 9,
    strokeWidth: 12,
    angle: -0.35,
    boil,
    seed,
    baseAlpha: 0.84,
    hatchAlpha: 0.92,
  });
  ctx.restore();
}

export function createEditorialPaperStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'STKaiti', 'KaiTi', 'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.ink || "#261E1A",
        accentColor: tokens.accent || "#D83C34",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.08,
        carrier: "crayon-mist",
        textShadow: "0 2px 12px rgba(252, 248, 238, 0.98)",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const boil = boilStep(tSec, 12);
      const beat = kick?.impulse || 0;
      const isColorBurst = scene === "rooftop-dawn" || scene === "alley-lantern" || shot?.paletteMood === "climax";
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      // 1. Rich Full-Bleed Crayon & Watercolor Background
      fillPaperSurface(bgCtx, bw, bh, "watercolor-rough");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      if (isColorBurst) {
        // Vibrant dreamy turquoise-lavender-coral wet watercolor sky wash + crayon rain strokes!
        const washes = [
          ["rgba(86, 194, 218, 0.34)", 0.24, 0.42, 0.52],
          ["rgba(110, 206, 198, 0.30)", 0.56, 0.32, 0.48],
          ["rgba(244, 174, 122, 0.28)", 0.42, 0.62, 0.44],
          ["rgba(182, 114, 212, 0.28)", 0.78, 0.54, 0.46],
        ];
        for (let i = 0; i < washes.length; i++) {
          const [col, fx, fy, fr] = washes[i];
          const r = Math.max(bw, bh) * fr * (0.85 + beat * 0.12);
          drawWatercolorPoly(bgCtx, makeOvalPolygon(bw * fx, bh * fy, r, r * 0.75, 14), {
            color: col, layers: 4, seed: 41 + i * 29, deform: 0.28,
          });
        }
        // Full-bleed soft crayon rain texture across background
        fillCrayonRect(bgCtx, 0, 0, bw, bh, {
          fill: "rgba(92, 186, 214, 0.18)",
          strokeColor: "rgba(74, 168, 204, 0.28)",
          spacing: 22,
          strokeWidth: 14,
          angle: 1.42,
          boil: Math.floor(boil / 2),
          seed: 77,
          baseAlpha: 0.22,
          hatchAlpha: 0.42,
        });
      } else {
        // Warm cozy sunlit beige-ochre vertical crayon curtains + soft sage walls & rose dotted drapes (benchmark frame 08!)
        fillCrayonRect(bgCtx, 0, 0, bw, bh, {
          fill: "#E4D4AE",
          strokeColor: "#D1BA88",
          spacing: 16,
          strokeWidth: 14,
          angle: 1.52,
          boil: Math.floor(boil / 3),
          seed: 23,
          baseAlpha: 0.68,
          hatchAlpha: 0.54,
        });
        // Left & right soft rose-clay patterned side curtains
        fillCrayonRect(bgCtx, 0, 0, bw * 0.18, bh, {
          fill: "#C8A496", strokeColor: "#B28678", spacing: 14, strokeWidth: 12, angle: 1.48, boil: Math.floor(boil / 3), seed: 31, baseAlpha: 0.58,
        });
        fillCrayonRect(bgCtx, bw * 0.82, 0, bw * 0.18, bh, {
          fill: "#C8A496", strokeColor: "#B28678", spacing: 14, strokeWidth: 12, angle: 1.48, boil: Math.floor(boil / 3), seed: 37, baseAlpha: 0.58,
        });
        // Warm amber diagonal sunlight shaft through window
        fillCrayonPoly(bgCtx, [[bw * 0.12, 0], [bw * 0.34, 0], [bw * 0.22, bh], [bw * 0.04, bh]], {
          fill: "#E8B872", strokeColor: "#D69C4C", spacing: 14, strokeWidth: 12, angle: -0.68, boil: Math.floor(boil / 3), seed: 55, baseAlpha: 0.36, hatchAlpha: 0.42,
        });
        // Subtle dreamy blue-grey watercolor rain mist across the window glass
        drawWatercolorPoly(bgCtx, makeOvalPolygon(bw * 0.5, bh * 0.46, bw * 0.44, bh * 0.40, 14), {
          color: "rgba(128, 168, 186, 0.18)", layers: 4, seed: 67, deform: 0.24,
        });
      }

      // 2. Hero Narrative Composition
      const heroBounds = [];
      if (isColorBurst) {
        // Painterly café striped awning & vibrant violet doorway on right (benchmark frame 09!)
        const shopX = W * (isPortrait ? 0.58 : 0.62);
        const shopY = H * (isPortrait ? 0.36 : 0.40);
        fillCrayonRect(worldCtx, shopX, shopY + 56, W * 0.32, H * 0.46, {
          fill: "#984AA4", strokeColor: "#783286", spacing: 11, strokeWidth: 12, boil, seed: 105, baseAlpha: 0.72, hatchAlpha: 0.76,
        });
        for (let s = 0; s < 6; s++) {
          fillCrayonRect(worldCtx, shopX - 24 + s * 62, shopY - 22, 58, 92, {
            fill: s % 2 === 0 ? "#F8F2E4" : "#CA342C",
            strokeColor: s % 2 === 0 ? "#DDD2BC" : "#A2221B",
            spacing: 7, strokeWidth: 8, boil, seed: 120 + s * 11, baseAlpha: 0.86,
          });
        }

        // Giant Crimson Crayon Umbrella + Intimate Smiling Couple Close-Up!
        const cx = W * (isPortrait ? 0.48 : 0.42);
        const cy = H * (isPortrait ? 0.48 : 0.50);
        const cScale = (isPortrait ? 1.12 : 1.34) * u * fScale;
        drawGiantCrayonUmbrella(worldCtx, cx - 24 * u, cy - 154 * cScale, 340 * cScale, { boil, openP: clamp(0.55 + shotProgress * 0.6, 0, 1), seed: 211 });
        drawCrayonCharacter(worldCtx, cx - 96 * cScale, cy + 54 * cScale, { scale: cScale * 0.94, variant: "girl", pose: "smile", boil, seed: 31 });
        drawCrayonCharacter(worldCtx, cx + 82 * cScale, cy + 32 * cScale, { scale: cScale * 1.02, variant: "boy", pose: "smile", boil, seed: 53 });
        const hw = Math.min(W - 32, 390 * cScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 345 * cScale);
        heroBounds.push({
          id: "crayon-duo",
          label: "蜡笔伞下双人",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.56, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      } else {
        const frameCol = "#4A8668";
        fillCrayonRect(worldCtx, 0, H * 0.06, W, 44 * u, { fill: frameCol, strokeColor: "#32644B", spacing: 7, strokeWidth: 10, angle: 0.04, boil, seed: 14, baseAlpha: 0.86 });
        fillCrayonRect(worldCtx, W * 0.14, 0, 42 * u, H, { fill: frameCol, strokeColor: "#32644B", spacing: 7, strokeWidth: 10, angle: 1.5, boil, seed: 18, baseAlpha: 0.86 });
        fillCrayonRect(worldCtx, W * 0.83, 0, 42 * u, H, { fill: frameCol, strokeColor: "#32644B", spacing: 7, strokeWidth: 10, angle: 1.5, boil, seed: 22, baseAlpha: 0.86 });
        for (const [fx, fy] of [[W * 0.08, H * 0.68], [W * 0.13, H * 0.74], [W * 0.07, H * 0.78], [W * 0.90, H * 0.36], [W * 0.92, H * 0.56]]) {
          fillCrayonEllipse(worldCtx, fx, fy, 26 * u, 26 * u, { fill: "#B85C9A", boil, seed: Math.round(fx), baseAlpha: 0.84 });
          fillCrayonEllipse(worldCtx, fx, fy, 10 * u, 10 * u, { fill: tokens.coatYellow || "#F6D452", boil, seed: Math.round(fy), baseAlpha: 0.92 });
        }
        drawBoilPoly(worldCtx, [[W * 0.68, H * 0.46], [W * 0.68, H * 0.58], [W * 0.65, H * 0.64]], { color: "rgba(92,82,66,0.34)", lineWidth: 3.5 * u, boil, jitter: 1.5, seed: 401 });
        drawBoilPoly(worldCtx, [[W * 0.68, H * 0.58], [W * 0.71, H * 0.64]], { color: "rgba(92,82,66,0.34)", lineWidth: 3.5 * u, boil, jitter: 1.5, seed: 409 });

        const cx = W * 0.46;
        const cy = H * (isPortrait ? 0.45 : 0.48);
        const cScale = (isPortrait ? 1.46 : 1.72) * u * fScale;
        drawCrayonCharacter(worldCtx, cx, cy, {
          scale: cScale,
          variant: "girl",
          pose: scene === "rainy-window" ? "wipe" : "smile",
          boil,
          seed: 41,
        });
        const hw = Math.min(W - 32, 224 * cScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 255 * cScale);
        heroBounds.push({
          id: "crayon-girl",
          label: "蜡笔绘本女孩",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.53, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      }

      // 3. Tactile Raindrops & Rainbow Watercolor Splashes on Beats
      foreCtx.save();
      const rainbow = ["#E64C42", "#F4B032", "#4EB0E4", "#A460CE", "#5EC078"];
      const rainCount = isColorBurst ? 56 : 34;
      for (let i = 0; i < rainCount; i++) {
        const rx = ((rand(i * 47 + 11) * bw - tSec * 82) % bw + bw) % bw;
        const ry = (rand(i * 83 + 23) * bh + tSec * (isColorBurst ? 460 : 340)) % bh;
        foreCtx.strokeStyle = isColorBurst ? rainbow[i % rainbow.length] : "rgba(102, 146, 178, 0.62)";
        foreCtx.lineWidth = isColorBurst ? 5.5 : 3.6;
        foreCtx.lineCap = "round";
        foreCtx.globalAlpha = isColorBurst ? 0.76 : 0.58;
        foreCtx.beginPath();
        foreCtx.moveTo(rx, ry);
        foreCtx.lineTo(rx - 12, ry + 38);
        foreCtx.stroke();
      }
      if (isColorBurst && beat > 0.12) {
        for (let i = 0; i < 18; i++) {
          const sx = rand(i * 61 + boil) * bw;
          const sy = rand(i * 97 + boil) * bh * 0.72;
          foreCtx.fillStyle = rainbow[i % rainbow.length];
          foreCtx.globalAlpha = 0.50 * beat;
          foreCtx.beginPath();
          foreCtx.arc(sx, sy, 10 + rand(i * 29) * 24 * beat, 0, Math.PI * 2);
          foreCtx.fill();
        }
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
