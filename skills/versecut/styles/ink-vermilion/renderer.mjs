/**
 * Style 04: Chinese Ink & Vermilion Expressive Painting (生宣写意水墨 · v6.0 Song-Dynasty Mastercraft)
 *
 * Deeply crafted after 1:1 1080p visual audit & craft-API parameter verification:
 *   - Fixes `drawShanShuiMount` & `drawCalligraphicStroke` parameter contracts so real five-tone ink
 *     mountains (焦浓重淡清), directional 披麻皴 cliff strokes, and sculpted calligraphic brushwork shine;
 *   - Three receding misty shan-shui mountain planes + reflective river haze + organic Song-era negative space;
 *   - Natural diagonal S-curved dry-brush plum boughs entering cleanly from frame margins (never bisecting peaks!)
 *     with wet-bled vermilion blossoms, buds, and gentle wind-drifted petals;
 *   - Expressive classical ink maiden / traveler in translucent multi-layer silk drapery with refined profile,
 *     graceful posture & props tailored across all 6 narrative `sceneType` archetypes (`paper-letter`,
 *     `rainy-window`, `station-train`, `rooftop-dawn`, `alley-lantern`, `starlight-horizon`);
 *   - Museum scroll vertical calligraphic title + twin carved vermilion seals (引首章 + 落款印).
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  drawCalligraphicStroke,
  drawDryInkBranch,
  drawInkBlob,
  drawShanShuiMount,
  drawWetVermilionFlower,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "ink-vermilion",
  name: "Chinese Ink & Vermilion",
  nameZh: "生宣写意水墨",
  tokens: {
    bgBase: "#F4EFE3",
    ink: "#1A1C1E",
    inkLight: "#788088",
    huaqing: "#5A768C",
    vermilion: "#C42E26",
  },
  optical: {
    bgBlurPx: 0.35,
    foreBlurPx: 0.75,
    vignetteOpacity: 0.14,
    lightOpacity: 0.10,
    lightColor: "rgba(255, 250, 236, 0.78)",
    flashColor: "rgba(252, 232, 218, 0.72)",
    grainOpacity: 0.040,
  },
};

function drawInkSwallow(ctx, x, y, scale = 1, wingPhase = 0, alpha = 0.86) {
  const flap = Math.sin(wingPhase) * 13 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#1E2022";
  ctx.beginPath();
  ctx.ellipse(0, 0, 17 * scale, 4.2 * scale, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Forked scissor tail
  ctx.beginPath();
  ctx.moveTo(-12 * scale, 1 * scale);
  ctx.lineTo(-34 * scale, -5 * scale);
  ctx.lineTo(-20 * scale, 2 * scale);
  ctx.lineTo(-31 * scale, 10 * scale);
  ctx.closePath();
  ctx.fill();
  // Sweeping foreground wing
  ctx.beginPath();
  ctx.moveTo(-2 * scale, -1 * scale);
  ctx.quadraticCurveTo(10 * scale, -22 * scale - flap, 28 * scale, -16 * scale - flap * 0.78);
  ctx.quadraticCurveTo(10 * scale, -6 * scale - flap * 0.25, 6 * scale, 0);
  ctx.closePath();
  ctx.fill();
  // Softer distant wing
  ctx.globalAlpha = alpha * 0.58;
  ctx.beginPath();
  ctx.moveTo(2 * scale, -1 * scale);
  ctx.quadraticCurveTo(-7 * scale, -16 * scale + flap * 0.45, -22 * scale, -14 * scale + flap * 0.35);
  ctx.quadraticCurveTo(-4 * scale, -5 * scale, 6 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVermilionSeal(ctx, x, y, size, ch, { oval = false, solid = true, color = "#B92B24" } = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (oval) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, size * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.42, size * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(size * 0.50)}px 'Source Han Serif SC', 'STKaiti', serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, 0, 1);
  } else if (solid) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-size * 0.5, -size * 0.5, size, size, Math.max(2, size * 0.10));
    ctx.fill();
    ctx.fillStyle = "#F4EFE3";
    ctx.font = `700 ${Math.round(size * 0.62)}px 'Source Han Serif SC', 'STKaiti', serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, 0, 1);
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, size * 0.09);
    ctx.strokeRect(-size * 0.5, -size * 0.5, size, size);
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(size * 0.60)}px 'Source Han Serif SC', 'STKaiti', serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, 0, 1);
  }
  ctx.restore();
}

function drawInkBoat(ctx, x, y, scale = 1, tSec = 0) {
  const bob = Math.sin(tSec * 1.6) * 2.5 * scale;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  // Soft water ripple strokes beneath skiff
  ctx.strokeStyle = "rgba(62, 72, 82, 0.24)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-64 - i * 12, 12 + i * 7);
    ctx.quadraticCurveTo(0, 16 + i * 7, 68 + i * 10, 12 + i * 7);
    ctx.stroke();
  }
  // Slender bamboo-canopy skiff silhouette
  ctx.fillStyle = "rgba(28, 30, 34, 0.72)";
  ctx.beginPath();
  ctx.moveTo(-78, 0);
  ctx.quadraticCurveTo(-56, 12, 0, 12);
  ctx.quadraticCurveTo(58, 12, 84, -4);
  ctx.quadraticCurveTo(46, 5, -44, 5);
  ctx.closePath();
  ctx.fill();
  // Awning
  ctx.fillStyle = "rgba(44, 48, 52, 0.56)";
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.quadraticCurveTo(-2, -28, 28, 4);
  ctx.closePath();
  ctx.fill();
  // Tiny warm lantern glow at prow
  const glow = ctx.createRadialGradient(64, -10, 1, 64, -10, 22);
  glow.addColorStop(0, "rgba(214, 72, 48, 0.55)");
  glow.addColorStop(1, "rgba(214, 72, 48, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(64, -10, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C42E26";
  ctx.beginPath();
  ctx.arc(64, -10, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawInkPavilionLantern(ctx, x, y, scale = 1, tSec = 0) {
  const sway = Math.sin(tSec * 2.0) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Swept upturned ink eave silhouette
  ctx.fillStyle = "rgba(26, 28, 30, 0.84)";
  ctx.beginPath();
  ctx.moveTo(-180, -34);
  ctx.quadraticCurveTo(-52, -28, 18, -56);
  ctx.quadraticCurveTo(8, -22, -14, -12);
  ctx.lineTo(-180, -12);
  ctx.closePath();
  ctx.fill();
  // Hanging silk lantern
  ctx.save();
  ctx.translate(-34, -14);
  ctx.rotate(sway);
  ctx.strokeStyle = "rgba(32, 30, 28, 0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 30);
  ctx.stroke();
  const aura = ctx.createRadialGradient(0, 52, 4, 0, 52, 74);
  aura.addColorStop(0, "rgba(228, 92, 62, 0.42)");
  aura.addColorStop(0.5, "rgba(232, 162, 92, 0.16)");
  aura.addColorStop(1, "rgba(232, 162, 92, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 52, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(198, 48, 36, 0.86)";
  ctx.beginPath();
  ctx.ellipse(0, 52, 16, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 228, 168, 0.65)";
  ctx.beginPath();
  ctx.ellipse(0, 52, 7, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1E1F22";
  ctx.fillRect(-10, 28, 20, 5);
  ctx.fillRect(-9, 72, 18, 5);
  // Silk tassel
  ctx.strokeStyle = "rgba(196, 46, 38, 0.72)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 77);
  ctx.quadraticCurveTo(4, 96, -2, 112);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/**
 * Refined Song-style expressive ink-wash maiden (水墨写意仕女):
 * Uses real `drawCalligraphicStroke({ width, fill, taperFn, alpha })` brushwork,
 * graceful sloping shoulders, flowing translucent ink-wash Ruqun skirt + fluttering pibo ribbon,
 * delicate side-profile face, coiled classical chignon, and scene-aware prop (folded paper letter,
 * vermilion oiled-paper umbrella, or blossom sprig).
 */
function drawClassicalInkMaiden(ctx, cx, groundY, {
  scale = 1,
  tSec = 0,
  sleeveSweep = 0,
  scene = "paper-letter",
  inkColor = "#1A1C1E",
  vermilion = "#C42E26",
  huaqing = "#5A768C",
}) {
  const s = scale;
  const sway = Math.sin(tSec * 1.45) * 9 * s;
  const breath = Math.sin(tSec * 2.0) * 2.2 * s;
  const hasUmbrella = scene === "rainy-window";
  const holdsLetter = scene === "paper-letter" || scene === "station-train";

  ctx.save();
  ctx.translate(cx, groundY + breath);

  // Subtle misty ground ink shadow fading cleanly into Xuan paper
  const footMist = ctx.createRadialGradient(4 * s, 8 * s, 8 * s, 4 * s, 8 * s, 118 * s);
  footMist.addColorStop(0, "rgba(42, 46, 52, 0.18)");
  footMist.addColorStop(0.65, "rgba(42, 46, 52, 0.06)");
  footMist.addColorStop(1, "rgba(42, 46, 52, 0)");
  ctx.fillStyle = footMist;
  ctx.beginPath();
  ctx.ellipse(4 * s, 8 * s, 118 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional back-layer flowing silk Pibo (披帛) fluttering behind shoulders
  const piboSway = sway * 1.4 + sleeveSweep * 24 * s;
  drawCalligraphicStroke(ctx, [
    [-22 * s, -304 * s],
    [34 * s, -286 * s],
    [96 * s + piboSway * 0.5, -238 * s],
    [136 * s + piboSway, -158 * s],
    [118 * s + piboSway * 0.85, -72 * s],
  ], {
    width: 14 * s,
    fill: "rgba(92, 116, 134, 0.30)",
    noiseAmp: 0.25,
    taperFn: (u) => Math.sin(clamp(u, 0.04, 0.96) * Math.PI) * 0.9 + 0.1,
    seed: 103,
    alpha: 0.82,
  });

  // 1. Graceful S-curved billowing silk Ruqun (宋韵仕女迎风长裙) with Xuan-paper body veil
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20 * s, -312 * s);
  ctx.bezierCurveTo(-36 * s, -240 * s, -54 * s + sway * 0.3, -142 * s, -78 * s + sway * 0.9, 14 * s);
  ctx.quadraticCurveTo(4 * s + sway * 0.4, 26 * s, 92 * s + sway * 0.65, 12 * s);
  ctx.bezierCurveTo(72 * s + sway * 0.3, -98 * s, 44 * s, -216 * s, 26 * s, -308 * s);
  ctx.closePath();
  const veilGrad = ctx.createLinearGradient(0, -310 * s, 0, 24 * s);
  veilGrad.addColorStop(0, "rgba(244, 239, 227, 0.90)");
  veilGrad.addColorStop(0.74, "rgba(244, 239, 227, 0.84)");
  veilGrad.addColorStop(1, "rgba(244, 239, 227, 0.08)");
  ctx.fillStyle = veilGrad;
  ctx.fill();

  const skirtGrad = ctx.createLinearGradient(-56 * s, -310 * s, 84 * s, 18 * s);
  skirtGrad.addColorStop(0, "rgba(56, 78, 92, 0.22)");
  skirtGrad.addColorStop(0.38, "rgba(74, 102, 114, 0.34)");
  skirtGrad.addColorStop(0.72, "rgba(42, 52, 58, 0.42)");
  skirtGrad.addColorStop(0.92, "rgba(38, 42, 46, 0.22)");
  skirtGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
  ctx.fillStyle = skirtGrad;
  ctx.fill();
  ctx.restore();

  // Inner soft Xuan-white upper bodice (交领素衣)
  const bodiceGrad = ctx.createLinearGradient(-28 * s, -326 * s, 28 * s, -248 * s);
  bodiceGrad.addColorStop(0, "rgba(248, 244, 234, 0.86)");
  bodiceGrad.addColorStop(1, "rgba(218, 214, 204, 0.56)");
  ctx.fillStyle = bodiceGrad;
  ctx.beginPath();
  ctx.moveTo(-20 * s, -326 * s);
  ctx.quadraticCurveTo(0, -334 * s, 24 * s, -320 * s);
  ctx.lineTo(30 * s, -252 * s);
  ctx.lineTo(-28 * s, -252 * s);
  ctx.closePath();
  ctx.fill();

  // Subtle calligraphic silk skirt folds (REAL craft.mjs params: width, fill, taperFn!)
  const pleats = [
    { pts: [[-20, -250], [-36, -138], [-58 + sway * 0.06, 6]], w: 5.4, fill: "rgba(32, 36, 40, 0.56)" },
    { pts: [[-6, -248], [-16, -134], [-26 + sway * 0.04, 10]], w: 3.8, fill: "rgba(58, 66, 74, 0.40)" },
    { pts: [[12, -248], [16, -130], [22 + sway * 0.03, 10]], w: 4.2, fill: "rgba(44, 50, 56, 0.42)" },
    { pts: [[28, -250], [44, -128], [64 + sway * 0.03, 8]], w: 5.8, fill: "rgba(28, 32, 36, 0.60)" },
  ];
  pleats.forEach((pl, idx) => {
    drawCalligraphicStroke(ctx, pl.pts.map(([x, y]) => [x * s, y * s]), {
      width: pl.w * s,
      fill: pl.fill,
      noiseAmp: 0.28,
      taperFn: (u) => lerp(0.55, 1.0, Math.sin(clamp(u, 0.02, 0.98) * Math.PI)) * (1 - u * 0.35),
      seed: 120 + idx * 19,
      alpha: 0.85,
    });
  });

  // 2. High Song-style Waist Ink Sash + Flowing Vermilion Silk Tie (宫绦)
  drawCalligraphicStroke(ctx, [
    [-28 * s, -254 * s],
    [0, -250 * s],
    [30 * s, -254 * s],
  ], {
    width: 11 * s,
    fill: inkColor,
    noiseAmp: 0.16,
    taperFn: (u) => 0.72 + 0.28 * Math.sin(u * Math.PI),
    seed: 171,
    alpha: 0.84,
  });
  drawCalligraphicStroke(ctx, [
    [-4 * s, -252 * s],
    [-10 * s + sway * 0.22, -162 * s],
    [-22 * s + sway * 0.52, -52 * s],
  ], {
    width: 7.2 * s,
    fill: vermilion,
    noiseAmp: 0.18,
    taperFn: (u) => lerp(1.0, 0.35, u),
    seed: 179,
    alpha: 0.82,
  });
  drawCalligraphicStroke(ctx, [
    [6 * s, -251 * s],
    [14 * s + sway * 0.18, -172 * s],
    [10 * s + sway * 0.42, -78 * s],
  ], {
    width: 5.0 * s,
    fill: vermilion,
    noiseAmp: 0.2,
    taperFn: (u) => lerp(0.95, 0.3, u),
    seed: 183,
    alpha: 0.68,
  });

  // 3. Gracefully draped forward water-sleeve (广袖轻垂)
  const slvReach = (hasUmbrella ? 78 : holdsLetter ? 96 : 138 + sleeveSweep * 58) * s;
  ctx.fillStyle = "rgba(74, 88, 100, 0.22)";
  ctx.beginPath();
  ctx.moveTo(-16 * s, -314 * s);
  ctx.bezierCurveTo(-56 * s, -288 * s, -slvReach * 0.78, -264 * s, -slvReach, -256 * s + sway * 0.25);
  ctx.bezierCurveTo(-slvReach * 0.92, -184 * s + sway * 0.3, -52 * s, -172 * s, -18 * s, -216 * s);
  ctx.closePath();
  ctx.fill();

  drawCalligraphicStroke(ctx, [
    [-16 * s, -314 * s],
    [-54 * s, -290 * s],
    [-slvReach * 0.78, -268 * s],
    [-slvReach, -256 * s + sway * 0.25],
  ], {
    width: 5.2 * s,
    fill: inkColor,
    noiseAmp: 0.24,
    taperFn: (u) => lerp(0.9, 0.42, u),
    seed: 211,
    alpha: 0.76,
  });
  drawCalligraphicStroke(ctx, [
    [-slvReach, -256 * s + sway * 0.25],
    [-slvReach * 0.84, -196 * s + sway * 0.28],
    [-46 * s, -184 * s],
    [-20 * s, -214 * s],
  ], {
    width: 4.4 * s,
    fill: "rgba(38, 42, 46, 0.62)",
    noiseAmp: 0.26,
    taperFn: (u) => Math.sin(clamp(u, 0.05, 0.95) * Math.PI) * 0.8 + 0.2,
    seed: 223,
    alpha: 0.72,
  });

  // Scene-aware expressive hand prop
  if (holdsLetter) {
    // Gracefully curved semi-unrolled Xuan-paper scroll/letter (微卷宣纸折笺 + 飘动红丝)
    const lx = -slvReach - 14 * s;
    const ly = -268 * s + sway * 0.2;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(-0.16 + Math.sin(tSec * 1.5) * 0.04);
    ctx.fillStyle = "#FCF7EA";
    ctx.strokeStyle = "rgba(46, 42, 38, 0.68)";
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.moveTo(-26 * s, -14 * s);
    ctx.quadraticCurveTo(0, -21 * s, 26 * s, -12 * s);
    ctx.quadraticCurveTo(22 * s, 4 * s, 24 * s, 17 * s);
    ctx.quadraticCurveTo(0, 10 * s, -24 * s, 18 * s);
    ctx.quadraticCurveTo(-22 * s, 2 * s, -26 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle vertical calligraphy brush columns inside letter
    ctx.strokeStyle = "rgba(56, 52, 46, 0.34)";
    ctx.lineWidth = 1.4 * s;
    for (const cx2 of [-12, -2, 8]) {
      ctx.beginPath(); ctx.moveTo(cx2 * s, -9 * s); ctx.lineTo(cx2 * s, 7 * s); ctx.stroke();
    }
    // Delicate crimson silk tie fluttering off letter corner
    ctx.strokeStyle = vermilion;
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath(); ctx.moveTo(14 * s, 4 * s); ctx.quadraticCurveTo(24 * s, 18 * s, 18 * s + sway * 0.18, 34 * s); ctx.stroke();
    ctx.fillStyle = vermilion;
    ctx.beginPath(); ctx.arc(14 * s, 4 * s, 3.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (hasUmbrella) {
    // Classical oiled-paper bamboo umbrella (红油纸伞) resting gracefully over shoulder!
    const ux = -26 * s;
    const uy = -444 * s;
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(-0.22 + Math.sin(tSec * 1.3) * 0.03);
    // Bamboo shaft down to maiden's hand
    drawCalligraphicStroke(ctx, [[0, 6 * s], [0, 206 * s]], {
      width: 5.0 * s,
      fill: "#3A2C22",
      noiseAmp: 0.14,
      taperFn: () => 0.9,
      seed: 251,
      alpha: 0.86,
    });
    // Translucent vermilion-wash umbrella dome
    const umbGrad = ctx.createLinearGradient(-124 * s, -34 * s, 124 * s, 32 * s);
    umbGrad.addColorStop(0, "rgba(196, 46, 38, 0.86)");
    umbGrad.addColorStop(0.55, "rgba(216, 72, 54, 0.78)");
    umbGrad.addColorStop(1, "rgba(164, 34, 28, 0.84)");
    ctx.fillStyle = umbGrad;
    ctx.beginPath();
    ctx.moveTo(-126 * s, 24 * s);
    ctx.quadraticCurveTo(0, -56 * s, 126 * s, 24 * s);
    ctx.quadraticCurveTo(0, 4 * s, -126 * s, 24 * s);
    ctx.closePath();
    ctx.fill();
    // Delicate bamboo ribs
    ctx.strokeStyle = "rgba(44, 24, 18, 0.42)";
    ctx.lineWidth = 1.6 * s;
    for (let r = -4; r <= 4; r++) {
      ctx.beginPath();
      ctx.moveTo(0, -18 * s);
      ctx.lineTo(r * 28 * s, 18 * s);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Graceful raised hand holding a tiny wet vermilion plum blossom
    drawWetVermilionFlower(ctx, -slvReach - 6 * s, -264 * s + sway * 0.2, 9.5 * s, 505);
  }

  // 4. Slender Neck + Refined Classical Chinese Side-Profile Head (白描淡墨侧颜)
  ctx.fillStyle = "#F4EFE3";
  ctx.fillRect(-10 * s, -346 * s, 18 * s, 26 * s);

  ctx.save();
  ctx.translate(-2 * s, -374 * s);
  ctx.rotate(holdsLetter ? -0.10 : 0.03 + Math.sin(tSec * 1.6) * 0.02);

  // Delicate cream-paper face profile facing LEFT
  ctx.fillStyle = "#F7F2E6";
  ctx.beginPath();
  ctx.moveTo(16 * s, -24 * s);
  ctx.quadraticCurveTo(-8 * s, -30 * s, -22 * s, -14 * s); // forehead
  ctx.lineTo(-27 * s, 0); // subtle nose tip
  ctx.lineTo(-22 * s, 6 * s); // philtrum
  ctx.quadraticCurveTo(-24 * s, 12 * s, -20 * s, 16 * s); // lips
  ctx.quadraticCurveTo(-12 * s, 26 * s, 6 * s, 24 * s); // graceful chin
  ctx.lineTo(18 * s, 10 * s);
  ctx.closePath();
  ctx.fill();

  // Crisp fine-brush profile contour (白描游丝描)
  ctx.strokeStyle = "rgba(32, 34, 38, 0.72)";
  ctx.lineWidth = 2.0 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8 * s, -26 * s);
  ctx.quadraticCurveTo(-20 * s, -20 * s, -22 * s, -12 * s);
  ctx.lineTo(-27 * s, 0);
  ctx.lineTo(-22 * s, 6 * s);
  ctx.quadraticCurveTo(-23 * s, 13 * s, -19 * s, 17 * s);
  ctx.quadraticCurveTo(-11 * s, 26 * s, 4 * s, 24 * s);
  ctx.stroke();

  // Subtle downcast/contemplative ink eye & tiny vermilion lip dot
  ctx.strokeStyle = "rgba(26, 28, 30, 0.85)";
  ctx.lineWidth = 1.9 * s;
  ctx.beginPath();
  ctx.moveTo(-18 * s, -6 * s);
  ctx.quadraticCurveTo(-12 * s, -2 * s, -7 * s, -5 * s);
  ctx.stroke();
  ctx.fillStyle = "rgba(196, 46, 38, 0.82)";
  ctx.beginPath();
  ctx.ellipse(-21 * s, 11 * s, 3.2 * s, 1.8 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Rich flowing ink chignon coiffure (青丝高髻 + 鬓发)
  ctx.fillStyle = inkColor;
  ctx.beginPath();
  ctx.moveTo(-12 * s, -26 * s);
  ctx.bezierCurveTo(6 * s, -42 * s, 34 * s, -30 * s, 32 * s, -2 * s);
  ctx.bezierCurveTo(30 * s, 18 * s, 16 * s, 26 * s, 8 * s, 22 * s);
  ctx.quadraticCurveTo(10 * s, 2 * s, 0, -10 * s);
  ctx.quadraticCurveTo(-8 * s, -18 * s, -12 * s, -26 * s);
  ctx.closePath();
  ctx.fill();
  // Classical top coiled bun
  ctx.beginPath();
  ctx.ellipse(24 * s, -22 * s, 15 * s, 12 * s, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Trailing loose ink hair lock
  drawCalligraphicStroke(ctx, [
    [22 * s, 12 * s],
    [28 * s + sway * 0.15, 42 * s],
    [20 * s + sway * 0.25, 76 * s],
  ], {
    width: 6.5 * s,
    fill: inkColor,
    noiseAmp: 0.22,
    taperFn: (u) => lerp(1.0, 0.12, u),
    seed: 293,
    alpha: 0.86,
  });
  // Slender jade/ink hairpin & tiny vermilion blossom ornament
  ctx.strokeStyle = huaqing;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(8 * s, -16 * s);
  ctx.lineTo(48 * s, -38 * s);
  ctx.stroke();
  ctx.fillStyle = vermilion;
  ctx.beginPath();
  ctx.arc(20 * s, -23 * s, 4.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function createInkVermilionStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'STKaiti', 'KaiTi', 'Noto Serif SC', Georgia, serif",
        color: tokens.ink || "#1A1C1E",
        accentColor: tokens.vermilion || "#C42E26",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 700,
        letterSpacingEm: isPortrait ? 0.02 : 0.14,
        carrier: "ink-colophon",
        textShadow: "0 2px 12px rgba(244, 239, 227, 0.94)",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const beat = kick?.impulse || 0;
      const isRain = scene === "rainy-window" || shot?.paletteMood === "cold";
      const isDawn = scene === "rooftop-dawn" || shot?.paletteMood === "climax";
      const isNight = scene === "starlight-horizon" || scene === "alley-lantern";
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      const inkCol = tokens.ink || "#1A1C1E";
      const vermilion = tokens.vermilion || "#C42E26";
      const huaqing = tokens.huaqing || "#5A768C";

      // 1. Aged Xuan Paper + Atmospheric Five-Tone Ink Wash Sky + Three Receding Shan-Shui Planes
      fillPaperSurface(bgCtx, bw, bh, "xuan-paper");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      bgCtx.save();
      const skyGrad = bgCtx.createLinearGradient(0, 0, 0, bh * 0.62);
      if (isDawn) {
        skyGrad.addColorStop(0, "rgba(186, 128, 92, 0.24)");
        skyGrad.addColorStop(0.55, "rgba(218, 178, 124, 0.12)");
        skyGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
      } else if (isNight) {
        skyGrad.addColorStop(0, "rgba(44, 62, 82, 0.36)");
        skyGrad.addColorStop(0.58, "rgba(88, 108, 124, 0.16)");
        skyGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
      } else if (isRain) {
        skyGrad.addColorStop(0, "rgba(58, 76, 92, 0.34)");
        skyGrad.addColorStop(0.52, "rgba(104, 118, 128, 0.14)");
        skyGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
      } else {
        skyGrad.addColorStop(0, "rgba(84, 88, 92, 0.20)");
        skyGrad.addColorStop(0.5, "rgba(128, 126, 120, 0.08)");
        skyGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
      }
      bgCtx.fillStyle = skyGrad;
      bgCtx.fillRect(0, 0, bw, bh * 0.66);

      // Subtle moon or dawn sun disc in negative space
      if (isNight || isDawn) {
        const orbX = overscan + W * (isPortrait ? 0.72 : 0.66);
        const orbY = overscan + H * 0.22;
        const orbR = (isPortrait ? 52 : 64) * u;
        const orbG = bgCtx.createRadialGradient(orbX, orbY, orbR * 0.2, orbX, orbY, orbR * 2.2);
        orbG.addColorStop(0, isDawn ? "rgba(212, 86, 56, 0.42)" : "rgba(252, 248, 236, 0.92)");
        orbG.addColorStop(0.48, isDawn ? "rgba(222, 134, 88, 0.18)" : "rgba(244, 239, 227, 0.38)");
        orbG.addColorStop(1, "rgba(244, 239, 227, 0)");
        bgCtx.fillStyle = orbG;
        bgCtx.beginPath();
        bgCtx.arc(orbX, orbY, orbR * 2.2, 0, Math.PI * 2);
        bgCtx.fill();
        if (isNight) {
          bgCtx.fillStyle = "#FCF8EC";
          bgCtx.beginPath();
          bgCtx.arc(orbX, orbY, orbR * 0.66, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }

      // Drifting ink-wash cloud ribbons
      for (let i = 0; i < 5; i++) {
        const cy = overscan + H * (0.12 + i * 0.075);
        const cx = ((i * 390 + tSec * (11 + i * 2)) % (bw + 440)) - 220;
        const g = bgCtx.createRadialGradient(cx, cy, 16 * u, cx, cy, 340 * u);
        g.addColorStop(0, isRain ? "rgba(64, 82, 98, 0.16)" : "rgba(82, 86, 90, 0.11)");
        g.addColorStop(1, "rgba(82, 86, 90, 0)");
        bgCtx.fillStyle = g;
        bgCtx.beginPath();
        bgCtx.ellipse(cx, cy, 350 * u, 42 * u, -0.10, 0, Math.PI * 2);
        bgCtx.fill();
      }

      // REAL craft.mjs `drawShanShuiMount` calls + Song-dynasty Qinglv mineral blue-green glaze (淡彩青绿山水!)
      const mountBaseY = overscan + H * (isPortrait ? 0.60 : 0.72);
      // Far faint pale-ink & mineral azure ridge (远山淡花青)
      drawShanShuiMount(bgCtx, {
        x: bw * 0.30,
        baseY: mountBaseY - 46 * u,
        width: bw * 0.94,
        height: H * (isPortrait ? 0.25 : 0.36),
        seed: 17 + shotIndex * 5,
        inkAlpha: 0.24,
        textureDensity: 50,
        hasMoss: false,
        mistColor: "rgba(244, 239, 227, 0)",
      });
      // Subtle mineral azurite / malachite Qinglv wash hovering over mountain peaks (只此青绿淡彩!)
      const qinglv = bgCtx.createRadialGradient(bw * 0.68, mountBaseY - H * 0.14, 30 * u, bw * 0.68, mountBaseY - H * 0.10, bw * 0.44);
      qinglv.addColorStop(0, "rgba(56, 112, 118, 0.20)");
      qinglv.addColorStop(0.55, "rgba(86, 132, 114, 0.12)");
      qinglv.addColorStop(1, "rgba(244, 239, 227, 0)");
      bgCtx.fillStyle = qinglv;
      bgCtx.fillRect(0, mountBaseY - H * 0.44, bw, H * 0.48);

      // Mid dramatic Song-era peak on right balancing composition (中景苍岫 + 焦墨点苔)
      drawShanShuiMount(bgCtx, {
        x: bw * 0.73,
        baseY: mountBaseY - 4 * u,
        width: bw * 0.76,
        height: H * (isPortrait ? 0.22 : 0.32),
        seed: 43 + shotIndex * 7,
        inkAlpha: 0.46,
        textureDensity: 98,
        hasMoss: true,
        mistColor: "rgba(244, 239, 227, 0)",
      });
      // Warm mineral ochre glaze grounding lower mountain slopes
      const ochreWash = bgCtx.createLinearGradient(0, mountBaseY - 96 * u, 0, mountBaseY + 34 * u);
      ochreWash.addColorStop(0, "rgba(182, 144, 96, 0)");
      ochreWash.addColorStop(0.45, "rgba(176, 138, 92, 0.10)");
      ochreWash.addColorStop(1, "rgba(244, 239, 227, 0)");
      bgCtx.fillStyle = ochreWash;
      bgCtx.fillRect(0, mountBaseY - 96 * u, bw, 130 * u);

      // Luminous layered sea-of-clouds mist ribbons separating hills from foreground river
      const mist = bgCtx.createLinearGradient(0, mountBaseY - 88 * u, 0, bh);
      mist.addColorStop(0, "rgba(244, 239, 227, 0)");
      mist.addColorStop(0.36, "rgba(244, 239, 227, 0.80)");
      mist.addColorStop(0.68, "rgba(244, 239, 227, 0.94)");
      mist.addColorStop(1, "rgba(238, 232, 218, 0.98)");
      bgCtx.fillStyle = mist;
      bgCtx.fillRect(0, mountBaseY - 88 * u, bw, bh - (mountBaseY - 88 * u));

      // Foreground left-corner ink scholar rock & swaying river reeds framing depth!
      const bankY = overscan + H * 0.88;
      drawShanShuiMount(bgCtx, {
        x: overscan + W * 0.06,
        baseY: bankY + 32 * u,
        width: W * 0.36,
        height: H * 0.13,
        seed: 91,
        inkAlpha: 0.56,
        textureDensity: 36,
        hasMoss: true,
        mistColor: "rgba(244, 239, 227, 0)",
      });
      for (let rd = 0; rd < 5; rd++) {
        const rx = overscan + W * (0.08 + rd * 0.028);
        const rh = (74 + (rd % 3) * 32) * u;
        const sw = Math.sin(tSec * 1.4 + rd * 0.9) * 12 * u;
        drawCalligraphicStroke(bgCtx, [
          [rx, bankY + 12 * u],
          [rx + sw * 0.4, bankY - rh * 0.52],
          [rx + sw + 14 * u, bankY - rh],
        ], {
          width: 3.4 * u,
          fill: "rgba(38, 48, 52, 0.48)",
          noiseAmp: 0.16,
          taperFn: (uu) => lerp(1.0, 0.14, uu),
          seed: 311 + rd * 13,
          alpha: 0.85,
        });
      }

      // Subtle distant ink-wash water reflection strokes
      const riverY = overscan + H * (isPortrait ? 0.64 : 0.77);
      bgCtx.strokeStyle = "rgba(74, 86, 98, 0.14)";
      bgCtx.lineWidth = 2 * u;
      for (let r = 0; r < 6; r++) {
        const ry = riverY + r * 14 * u;
        const rx = overscan + W * (0.14 + (r % 3) * 0.22) + Math.sin(tSec * 0.9 + r) * 16 * u;
        bgCtx.beginPath();
        bgCtx.moveTo(rx, ry);
        bgCtx.lineTo(rx + (110 + (r % 2) * 70) * u, ry);
        bgCtx.stroke();
      }
      bgCtx.restore();

      // 2. Scene-specific secondary poetic accent (skiff on misty river or pavilion lantern)
      if (scene === "station-train" || scene === "starlight-horizon") {
        const boatX = W * (0.64 + shotProgress * 0.10);
        const boatY = H * (isPortrait ? 0.56 : 0.68);
        drawInkBoat(worldCtx, boatX, boatY, (isPortrait ? 0.92 : 1.18) * u, tSec);
      } else if (scene === "alley-lantern") {
        drawInkPavilionLantern(worldCtx, W * 0.24, H * 0.18, (isPortrait ? 0.85 : 1.12) * u, tSec);
      }

      // 3. Vertical Poetic Calligraphy Inscription & Twin Vermilion Seals (in upper-left safe zone)
      worldCtx.save();
      const colX = W * (isPortrait ? 0.13 : 0.12);
      const colY = H * (isPortrait ? 0.15 : 0.17);
      const titleMap = {
        "rainy-window": ["听", "雨"],
        "station-train": ["远", "舟"],
        "paper-letter": ["折", "信"],
        "rooftop-dawn": ["破", "晓"],
        "alley-lantern": ["灯", "归"],
        "starlight-horizon": ["余", "温"],
      };
      const poemTitle = titleMap[scene] || ["余", "温"];
      // Tiny oval lead-in seal (引首章)
      drawVermilionSeal(worldCtx, colX - 18 * u, colY - 12 * u, 22 * u, "诗", { oval: true, color: vermilion });
      worldCtx.fillStyle = "rgba(26, 28, 30, 0.84)";
      worldCtx.font = `700 ${Math.round((isPortrait ? 50 : 48) * u)}px 'STKaiti', 'KaiTi', 'Source Han Serif SC', serif`;
      worldCtx.textAlign = "center";
      worldCtx.textBaseline = "middle";
      poemTitle.forEach((ch, idx) => worldCtx.fillText(ch, colX + 12 * u, colY + idx * 58 * u));
      // Square artist colophon chop below title
      drawVermilionSeal(worldCtx, colX + 12 * u, colY + poemTitle.length * 58 * u + 4 * u, 26 * u, "镜", { solid: true, color: vermilion });
      worldCtx.restore();

      // 4. Natural Diagonal Dry-Brush Plum Bough Entering Gracefully From Right Margin (never cuts across peak!)
      const branchRootX = W * 1.02;
      const branchRootY = H * (isPortrait ? 0.34 : 0.42);
      const midX = W * (isPortrait ? 0.78 : 0.80);
      const midY = H * (isPortrait ? 0.25 : 0.26);
      const tipX = W * (isPortrait ? 0.56 : 0.62);
      const tipY = H * (isPortrait ? 0.17 : 0.15);

      drawDryInkBranch(worldCtx, branchRootX, branchRootY, midX, midY, { wStart: 30 * u, wEnd: 14 * u, seed: 41, color: inkCol });
      drawDryInkBranch(worldCtx, midX + 6 * u, midY + 4 * u, tipX, tipY, { wStart: 15 * u, wEnd: 4 * u, seed: 73, color: inkCol });
      drawDryInkBranch(worldCtx, midX + 34 * u, midY + 22 * u, W * 0.72, H * (isPortrait ? 0.34 : 0.42), { wStart: 12 * u, wEnd: 3.5 * u, seed: 89, color: inkCol });
      drawDryInkBranch(worldCtx, W * 0.94, H * 0.24, W * 0.82, H * 0.08, { wStart: 11 * u, wEnd: 3 * u, seed: 113, color: inkCol });

      // Organic moss dots on old plum bough
      for (const [mx, my] of [[midX + 18 * u, midY + 12 * u], [W * 0.88, H * 0.31], [W * 0.72, H * 0.21]]) {
        drawInkBlob(worldCtx, mx, my, 9 * u, 4.5 * u, -0.4, "rgba(26, 28, 30, 0.58)", Math.round(mx));
      }

      // Wet-bled vermilion blossoms + unopened crimson buds nestled organically along the boughs
      const blossoms = [
        [tipX + 22 * u, tipY + 14 * u, 16],
        [midX - 24 * u, midY - 12 * u, 21],
        [midX + 14 * u, midY + 4 * u, 18],
        [W * 0.74, H * (isPortrait ? 0.33 : 0.40), 17],
        [W * 0.85, H * 0.14, 19],
        [W * 0.91, H * 0.28, 22],
      ];
      if (isDawn) {
        blossoms.push([W * 0.68, H * 0.22, 22], [W * 0.80, H * 0.35, 19]);
      }
      for (let i = 0; i < blossoms.length; i++) {
        const [bx, by, br] = blossoms[i];
        drawWetVermilionFlower(worldCtx, bx, by, br * u * (0.82 + shotProgress * 0.24 + beat * 0.18), 19 + i * 29);
      }

      // 5. Classical Song-Era Ink-Wash Maiden (balanced against right plum bough with generous top sky breathing room)
      const figX = W * (isPortrait ? 0.48 : 0.43);
      const figY = H * (isPortrait ? 0.66 : 0.855);
      const figScale = (isPortrait ? 1.04 : 1.18) * u * fScale;
      drawClassicalInkMaiden(worldCtx, figX, figY, {
        scale: figScale,
        tSec,
        sleeveSweep: isDawn ? 0.78 : 0.24 + beat * 0.35,
        scene,
        inkColor: inkCol,
        vermilion,
        huaqing,
      });

      // 6. Pair of Gliding Swallows in upper negative space
      const swX = ((W * 0.20 + tSec * 34) % (W * 0.56)) + W * 0.16;
      drawInkSwallow(worldCtx, swX, H * 0.28 + Math.sin(tSec * 2.1) * 12 * u, 1.08 * u, tSec * 7.2, 0.86);
      drawInkSwallow(worldCtx, swX - 54 * u, H * 0.34 + Math.cos(tSec * 2.0) * 9 * u, 0.78 * u, tSec * 7.2 + 1.5, 0.64);

      // 7. Foreground Drifting Vermilion Petals & Fine Ink Rain (when rainy)
      foreCtx.save();
      if (isRain) {
        foreCtx.strokeStyle = "rgba(62, 78, 92, 0.26)";
        foreCtx.lineWidth = 1.6 * u;
        for (let i = 0; i < 34; i++) {
          const rx = ((rand(i * 37 + 5) * bw - tSec * 85) % bw + bw) % bw;
          const ry = (rand(i * 71 + 11) * bh + tSec * 440) % bh;
          foreCtx.beginPath();
          foreCtx.moveTo(rx, ry);
          foreCtx.lineTo(rx - 10 * u, ry + 36 * u);
          foreCtx.stroke();
        }
      }
      const petalCount = isDawn ? 22 : 12;
      for (let i = 0; i < petalCount; i++) {
        const px = ((rand(i * 41 + 9) * bw - tSec * (44 + (i % 4) * 16)) % bw + bw) % bw;
        const py = (rand(i * 67 + 13) * bh * 0.76 + tSec * (26 + (i % 3) * 12)) % (bh * 0.76);
        foreCtx.save();
        foreCtx.translate(px, py);
        foreCtx.rotate(tSec * 1.4 + i);
        foreCtx.fillStyle = vermilion;
        foreCtx.globalAlpha = 0.74;
        foreCtx.beginPath();
        foreCtx.ellipse(0, 0, 8.5 * u, 4.0 * u, 0, 0, Math.PI * 2);
        foreCtx.fill();
        foreCtx.restore();
      }
      foreCtx.restore();

      const hw = Math.min(W - 32, 180 * figScale);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 396 * figScale);
      return {
        heroBounds: [{
          id: "ink-maiden",
          label: "水墨古风仕女",
          x: clamp(figX - hw * 0.5, 16, W - hw - 16),
          y: clamp(figY - hh, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
