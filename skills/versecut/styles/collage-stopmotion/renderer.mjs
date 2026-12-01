/**
 * Style 07: Cutout Collage Stop-Motion Picture Book (纸艺拼贴绘本风 · v5 Mastercraft)
 *
 * Directly inspired by tactile hand-cut collage stop-motion animation:
 *   - Real grainy corkboard & kraft-paper substrate with 5fps stop-motion frame stepping;
 *   - Hand-cut white-bordered paper dolls with jagged bangs, red hairclip, smiling/blinking eyes,
 *     rosy cheeks, white-stitched collar & cozy knit details (duo or solo depending on narrative);
 *   - Torn colorful memory postcards taped to the corkboard with diagonal patterned washi tapes,
 *     flying back together piece-by-piece on the beat;
 *   - Chorus bursts into vibrant lemon-yellow halftone starburst paper, pink heart paper backing
 *     & celebratory cutout confetti fireworks;
 *   - Paired with `kraft-tape` lined torn-paper subtitle strip + tilted yellow sticky-note word pop.
 */
import { clamp, EASE, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  drawTornPaperPoly,
  drawWashiTape,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "collage-stopmotion",
  name: "Paper Collage Picture Book",
  nameZh: "纸艺拼贴绘本风",
  tokens: {
    bgBase: "#C0986A",
    ink: "#261E18",
    accent: "#E55342",
    lemon: "#F7DB4C",
    cobalt: "#2C4E86",
    blushPink: "#F29BB2",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0.4,
    vignetteOpacity: 0.14,
    lightOpacity: 0.12,
    lightColor: "rgba(255, 248, 224, 0.85)",
    flashColor: "rgba(255, 236, 148, 0.82)",
    grainOpacity: 0.045,
  },
};

function drawTornPhotoCard(ctx, cx, cy, w, h, {
  angle = 0,
  splitProgress = 1,
  variant = "beach",
  seed = 11,
}) {
  const gap = (1 - EASE.outBack(clamp(splitProgress, 0, 1))) * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Draw left & right torn halves sliding cleanly together
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * gap, side * gap * 0.25);
    ctx.rotate(side * (1 - splitProgress) * 0.16);
    ctx.shadowColor = "rgba(32, 20, 10, 0.30)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 7;

    // White torn paper edge
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(-w * 0.5, -h * 0.5);
      ctx.lineTo(4, -h * 0.5);
      for (let i = 1; i < 8; i++) ctx.lineTo((i % 2 === 0 ? -5 : 6), lerp(-h * 0.5, h * 0.5, i / 8));
      ctx.lineTo(-2, h * 0.5);
      ctx.lineTo(-w * 0.5, h * 0.5);
    } else {
      ctx.moveTo(4, -h * 0.5);
      ctx.lineTo(w * 0.5, -h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(-2, h * 0.5);
      for (let i = 7; i >= 1; i--) ctx.lineTo((i % 2 === 0 ? -5 : 6), lerp(-h * 0.5, h * 0.5, i / 8));
    }
    ctx.closePath();
    ctx.fillStyle = "#FAF5E8";
    ctx.fill();
    ctx.strokeStyle = "#FAF5E8";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.shadowColor = "transparent";
    ctx.clip();

    // Inner painted postcard illustration
    if (variant === "beach") {
      const g = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      g.addColorStop(0, "#7AC6DF");
      g.addColorStop(0.45, "#F9D69B");
      g.addColorStop(0.55, "#4E92B8");
      g.addColorStop(1, "#3A7298");
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.fillStyle = "#FBE374";
      ctx.beginPath(); ctx.arc(w * 0.12, -h * 0.08, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#E85C48";
      ctx.beginPath(); ctx.ellipse(-w * 0.14, h * 0.14, 24, 9, 0, 0, Math.PI); ctx.fill();
    } else if (variant === "umbrella") {
      ctx.fillStyle = "#A4B2BE";
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.fillStyle = "#8C9CA8";
      ctx.fillRect(-w * 0.5, h * 0.12, w, h * 0.4);
      // Red umbrella
      ctx.fillStyle = "#D84238";
      ctx.beginPath(); ctx.arc(0, -h * 0.04, 42, Math.PI, 0); ctx.closePath(); ctx.fill();
      // Mini couple silhouettes underneath
      ctx.fillStyle = "#F5D2B2";
      ctx.beginPath(); ctx.arc(-12, 14, 12, 0, Math.PI * 2); ctx.arc(14, 12, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5B8E68";
      ctx.fillRect(-24, 24, 22, 32);
      ctx.fillStyle = "#E8B84E";
      ctx.fillRect(4, 22, 22, 34);
    } else {
      // Starry hill sunrise postcard
      const g = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.4);
      g.addColorStop(0, "#2E3A7C");
      g.addColorStop(0.65, "#4E5FA8");
      g.addColorStop(1, "#F4C25C");
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.fillStyle = "#76B64E";
      ctx.beginPath(); ctx.arc(0, h * 0.72, w * 0.62, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#FDE052";
      ctx.beginPath(); ctx.arc(w * 0.28, -h * 0.04, 18, 0, Math.PI * 2); ctx.fill();
    }

    // Center white torn seam glow
    ctx.strokeStyle = "rgba(255, 250, 238, 0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, -h * 0.5);
    for (let i = 1; i < 8; i++) ctx.lineTo((i % 2 === 0 ? -5 : 6), lerp(-h * 0.5, h * 0.5, i / 8));
    ctx.lineTo(-2, h * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Diagonal washi tape on top corners
  drawWashiTape(ctx, -w * 0.42, -h * 0.44, 62, 18, {
    angle: -0.62,
    baseColor: "rgba(244, 182, 178, 0.82)",
    stripeColor: "rgba(218, 92, 92, 0.42)",
    seed: seed + 3,
  });
  drawWashiTape(ctx, w * 0.42, -h * 0.42, 62, 18, {
    angle: 0.56,
    baseColor: "rgba(166, 214, 188, 0.82)",
    stripeColor: "rgba(86, 148, 118, 0.40)",
    pattern: "dot",
    seed: seed + 9,
  });
  ctx.restore();
}

/**
 * Draws an expressive hand-cut paper doll with white cut-out rim, jagged bangs,
 * rosy cheeks, happy/gentle expression, red hairclip, and white stitched paper clothes.
 */
function drawPaperDoll(ctx, cx, cy, {
  scale = 1,
  variant = "girl",
  happy = false,
  tilt = 0,
  step5 = 0,
}) {
  const jRot = tilt + ((step5 % 3) - 1) * 0.018;
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(jRot);
  ctx.scale(s, s);

  // Layer 1: Tight contoured white scissor-cut silhouette backing (hugging head & curved shoulders cleanly!)
  ctx.save();
  ctx.shadowColor = "rgba(32, 20, 10, 0.34)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#FDFBF5";
  ctx.strokeStyle = "#FDFBF5";
  ctx.lineWidth = 16;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(0, -118, 84, Math.PI * 0.88, Math.PI * 2.12);
  ctx.lineTo(74, -34);
  ctx.quadraticCurveTo(82, -26, 80, 184);
  ctx.lineTo(-80, 184);
  ctx.quadraticCurveTo(-82, -26, -74, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Layer 2: Back Hair
  const hairCol = variant === "girl" ? "#5A3D2E" : "#3E322C";
  ctx.fillStyle = hairCol;
  ctx.beginPath();
  if (variant === "girl") {
    ctx.moveTo(-84, -120);
    ctx.bezierCurveTo(-88, -206, 88, -206, 84, -120);
    ctx.lineTo(92, -18);
    ctx.quadraticCurveTo(0, -4, -92, -18);
    ctx.closePath();
  } else {
    ctx.arc(0, -126, 80, Math.PI * 0.85, Math.PI * 2.15);
    ctx.closePath();
  }
  ctx.fill();

  // Layer 3: Paper Clothes (Cardigan / Track Jacket with white scissor-cut seams)
  const coatCol = variant === "girl" ? "#DFB642" : "#3B8E70";
  const coatSub = variant === "girl" ? "#EED274" : "#56A888";
  ctx.fillStyle = coatCol;
  ctx.beginPath();
  ctx.roundRect(-74, -26, 148, 210, 24);
  ctx.fill();
  // Inner sweater / collar
  ctx.fillStyle = "#F5EFE0";
  ctx.beginPath();
  ctx.moveTo(-36, -26);
  ctx.lineTo(36, -26);
  ctx.lineTo(18, 36);
  ctx.lineTo(-18, 36);
  ctx.closePath();
  ctx.fill();
  // Cute white paper cutout stitching & vertical stripes
  ctx.strokeStyle = "#FDFBF5";
  ctx.lineWidth = 4.5;
  ctx.strokeRect(-70, -22, 140, 200);
  ctx.fillStyle = coatSub;
  ctx.fillRect(-48, -16, 14, 184);
  ctx.fillRect(34, -16, 14, 184);
  // Shirt collar triangles
  ctx.fillStyle = "#FDFBF5";
  ctx.beginPath();
  ctx.moveTo(-38, -28); ctx.lineTo(-4, -22); ctx.lineTo(-24, -2); ctx.closePath();
  ctx.moveTo(38, -28); ctx.lineTo(4, -22); ctx.lineTo(24, -2); ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = "#E8C3A4";
  ctx.fillRect(-16, -46, 32, 26);

  // Layer 4: Warm Handmade Paper Face
  ctx.fillStyle = "#F8DEC6";
  ctx.beginPath();
  ctx.ellipse(0, -110, 68, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  // Subtle ear tabs
  ctx.beginPath();
  ctx.arc(-68, -104, 14, 0, Math.PI * 2);
  ctx.arc(68, -104, 14, 0, Math.PI * 2);
  ctx.fill();

  // Soft watercolor rosy cheeks
  for (const sx of [-38, 38]) {
    const blush = ctx.createRadialGradient(sx, -88, 2, sx, -88, 22);
    blush.addColorStop(0, "rgba(238, 128, 128, 0.56)");
    blush.addColorStop(1, "rgba(238, 128, 128, 0)");
    ctx.fillStyle = blush;
    ctx.beginPath(); ctx.arc(sx, -88, 22, 0, Math.PI * 2); ctx.fill();
  }

  // Expressive Eyes & Mouth
  ctx.strokeStyle = "#34241C";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  if (happy) {
    // Happy curved laughing/serene closed eyes
    for (const ex of [-24, 24]) {
      ctx.beginPath();
      if (variant === "boy") {
        ctx.arc(ex, -106, 12, Math.PI * 1.1, Math.PI * 1.9);
      } else {
        ctx.arc(ex, -102, 12, Math.PI * 0.1, Math.PI * 0.9);
      }
      ctx.stroke();
    }
    if (variant === "boy") {
      ctx.fillStyle = "#C64C48";
      ctx.beginPath(); ctx.arc(0, -78, 14, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, -82, 11, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
  } else {
    // Big warm expressive illustrated eyes with catchlights
    for (const ex of [-24, 24]) {
      ctx.fillStyle = "#FDFBF5";
      ctx.beginPath(); ctx.ellipse(ex, -108, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2E2226";
      ctx.beginPath(); ctx.ellipse(ex + 2, -108, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(ex + 5, -112, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 2, -103, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    // Gentle warm smile
    ctx.beginPath();
    ctx.arc(0, -80, 10, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }
  // Eyebrows
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-34, -128); ctx.quadraticCurveTo(-24, -134, -14, -128);
  ctx.moveTo(14, -128); ctx.quadraticCurveTo(24, -134, 34, -128);
  ctx.stroke();

  // Layer 5: Jagged Scissor-Cut Hair Bangs with white paper edge
  ctx.fillStyle = hairCol;
  ctx.strokeStyle = "#FDFBF5";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-72, -126);
  ctx.quadraticCurveTo(-56, -196, 0, -198);
  ctx.quadraticCurveTo(56, -196, 72, -126);
  // Zig-zag scissor bangs across forehead
  const bangs = [54, 34, 12, -10, -32, -52];
  for (let i = 0; i < bangs.length; i++) {
    ctx.lineTo(bangs[i], i % 2 === 0 ? -152 : -132);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature Red Paper Hairclip for girl
  if (variant === "girl") {
    ctx.save();
    ctx.translate(38, -162);
    ctx.rotate(-0.42);
    ctx.fillStyle = "#E44A3C";
    ctx.strokeStyle = "#FDFBF5";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-18, -7, 36, 14, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function createCollageStopmotionStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        color: tokens.ink || "#261E18",
        accentColor: tokens.accent || "#D94436",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.03,
        carrier: "kraft-tape",
        textShadow: "none",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const step5 = boilStep(tSec, 5);
      const beat = kick?.impulse || 0;
      const isChorus = scene === "rooftop-dawn" || shot?.paletteMood === "climax";

      // 1. Background
      if (isChorus) {
        bgCtx.fillStyle = tokens.lemon || "#F7DB4C";
        bgCtx.fillRect(0, 0, W + overscan * 2, H + overscan * 2);
        const bcx = (W + overscan * 2) * 0.5;
        const bcy = (H + overscan * 2) * 0.45;
        const rays = 18;
        const rot = (step5 * 0.04) % (Math.PI * 2);
        bgCtx.save();
        bgCtx.translate(bcx, bcy);
        bgCtx.rotate(rot);
        for (let i = 0; i < rays; i++) {
          const a0 = (i / rays) * Math.PI * 2;
          const a1 = a0 + (Math.PI / rays) * 0.85;
          bgCtx.fillStyle = i % 3 === 0 ? (tokens.accent || "#E6523C") : i % 3 === 1 ? "#F49E2C" : "#FCE97A";
          bgCtx.beginPath();
          bgCtx.moveTo(0, 0);
          bgCtx.arc(0, 0, Math.hypot(W, H), a0, a1);
          bgCtx.closePath();
          bgCtx.fill();
        }
        bgCtx.restore();
        bgCtx.save();
        bgCtx.fillStyle = "rgba(218, 124, 24, 0.14)";
        for (let y = 18; y < H + overscan * 2; y += 28) {
          for (let x = 18; x < W + overscan * 2; x += 28) {
            bgCtx.beginPath();
            bgCtx.arc(x, y, 4.5 * u, 0, Math.PI * 2);
            bgCtx.fill();
          }
        }
        bgCtx.restore();
      } else {
        fillPaperSurface(bgCtx, W + overscan * 2, H + overscan * 2, "corkboard");
        if (scene === "rainy-window" || shot?.paletteMood === "cold") {
          drawTornPaperPoly(bgCtx, [
            [0, 0], [W + overscan * 2, 0],
            [W + overscan * 2, (H + overscan * 2) * 0.56],
            [0, (H + overscan * 2) * 0.62],
          ], { fill: tokens.cobalt || "#284072", pulpColor: "#FAF4E4", pulpRimPx: 8, seed: 41 });
        }
      }
      applyAdaptToneGlaze(bgCtx, W + overscan * 2, H + overscan * 2, tokens, DEFAULT_META.tokens);

      // 2. Scene Composition on World Layer
      const heroBounds = [];
      if (isChorus) {
        const cx = W * 0.5;
        const cy = H * (isPortrait ? 0.44 : 0.50);
        const hs = (isPortrait ? 0.88 : 1.08) * u * fScale * (1 + beat * 0.05);
        worldCtx.save();
        worldCtx.translate(cx, cy - 40 * u);
        worldCtx.scale(hs, hs);
        worldCtx.shadowColor = "rgba(52, 24, 18, 0.28)";
        worldCtx.shadowBlur = 24;
        worldCtx.fillStyle = tokens.blushPink || "#F39BB4";
        worldCtx.strokeStyle = "#FDFBF5";
        worldCtx.lineWidth = 14;
        worldCtx.beginPath();
        worldCtx.moveTo(0, 175);
        worldCtx.bezierCurveTo(-320, 40, -310, -230, -110, -210);
        worldCtx.bezierCurveTo(-40, -200, 0, -135, 0, -135);
        worldCtx.bezierCurveTo(0, -135, 40, -200, 110, -210);
        worldCtx.bezierCurveTo(310, -230, 320, 40, 0, 175);
        worldCtx.closePath();
        worldCtx.fill();
        worldCtx.stroke();
        worldCtx.restore();

        const dScale = (isPortrait ? 1.12 : 1.32) * u * fScale;
        drawPaperDoll(worldCtx, cx - 122 * dScale * 0.85, cy + 120 * u, { scale: dScale, variant: "boy", happy: true, tilt: -0.05, step5 });
        drawPaperDoll(worldCtx, cx + 118 * dScale * 0.85, cy + 124 * u, { scale: dScale, variant: "girl", happy: true, tilt: 0.06, step5: step5 + 1 });
        const hw = Math.min(W - 32, 390 * dScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 290 * dScale);
        heroBounds.push({
          id: "collage-duo",
          label: "拼贴双人主角",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.52, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      } else {
        const p1 = clamp(shotProgress * 1.9, 0, 1);
        const p2 = clamp((shotProgress - 0.14) * 1.9, 0, 1);
        const p3 = clamp((shotProgress - 0.28) * 1.9, 0, 1);
        const pw = (isPortrait ? 270 : 320) * u;
        const ph = (isPortrait ? 170 : 196) * u;
        drawTornPhotoCard(worldCtx, W * (isPortrait ? 0.60 : 0.42), H * (isPortrait ? 0.25 : 0.29), pw, ph, { angle: -0.05, splitProgress: p1, variant: "starry", seed: 12 });
        drawTornPhotoCard(worldCtx, W * (isPortrait ? 0.56 : 0.64), H * (isPortrait ? 0.39 : 0.28), pw, ph, { angle: 0.04, splitProgress: p2, variant: "beach", seed: 25 });
        drawTornPhotoCard(worldCtx, W * (isPortrait ? 0.62 : 0.82), H * (isPortrait ? 0.52 : 0.34), pw * 0.88, ph * 0.88, { angle: 0.08, splitProgress: p3, variant: "umbrella", seed: 39 });
        if (!isPortrait) {
          drawTornPhotoCard(worldCtx, W * 0.44, H * 0.55, pw * 0.94, ph * 0.92, { angle: 0.03, splitProgress: clamp((shotProgress - 0.2) * 1.8, 0, 1), variant: "umbrella", seed: 52 });
        }

        const gx = W * (isPortrait ? 0.26 : 0.16);
        const gy = H * (isPortrait ? 0.56 : 0.64);
        const gScale = (isPortrait ? 1.15 : 1.38) * u * fScale;
        drawPaperDoll(worldCtx, gx, gy, { scale: gScale, variant: "girl", happy: scene === "alley-lantern", tilt: -0.04, step5 });
        const hw = Math.min(W - 32, 180 * gScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 270 * gScale);
        heroBounds.push({
          id: "collage-girl",
          label: "剪纸女孩",
          x: clamp(gx - hw * 0.5, 16, W - hw - 16),
          y: clamp(gy - hh * 0.72, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      }

      // 3. Foreground celebratory cutout paper stars & confetti on beats
      foreCtx.save();
      const count = isChorus ? 18 : 10;
      for (let i = 0; i < count; i++) {
        const sx = (rand(i * 53 + 7) * (W + overscan * 2) + step5 * (i % 2 === 0 ? 11 : -9)) % (W + overscan * 2);
        const sy = (rand(i * 89 + 19) * (H * 0.72) + step5 * 14) % (H * 0.72);
        const r = 10 + rand(i * 31) * 14;
        foreCtx.save();
        foreCtx.translate(sx < 0 ? sx + W : sx, sy);
        foreCtx.rotate(rand(i * 17) * Math.PI + step5 * 0.2);
        foreCtx.fillStyle = ["#F7DB4C", "#E85C48", "#6EB4D8", "#F39BB4", "#FAF4E4"][i % 5];
        foreCtx.strokeStyle = "#FDFBF5";
        foreCtx.lineWidth = 3;
        foreCtx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const a2 = a + Math.PI / 5;
          if (k === 0) foreCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else foreCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          foreCtx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
        }
        foreCtx.closePath();
        foreCtx.fill();
        foreCtx.stroke();
        foreCtx.restore();
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
