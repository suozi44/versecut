/**
 * Style 01: Warm Editorial Paper & Watercolor Cinema (暖纸电影诗集 · v7.0 Showstopper Mastercraft)
 *
 * Completely reimagined as a New Yorker / Ghibli-inspired illustrated watercolor cinema frame:
 *   - Eliminates blocky front-facing stick-figure proportions in favor of an evocative Rule-of-Thirds
 *     editorial interior framing: a tall vintage arched/mullioned rainy window across the right two-thirds
 *     looking out onto luminous wet-watercolor twilight rooftops, warm bokeh streetlamps & drifting mist;
 *   - Graceful illustrated three-quarter side-profile girl leaning softly by the sunlit wooden sill,
 *     holding a steaming handmade ceramic mug, with flowing multi-layered inked & warm-rim-lit hair locks,
 *     gentle upturned eyelashes, knit terracotta-accented sweater & warm amber desk-lamp light bathing her face;
 *   - Foreground wooden sill dressed with a glowing vintage brass banker/table lamp, an open cream-paper
 *     poetry book with delicate curved pages, a terracotta potted botanical sprig, & glistening glass rain beads;
 *   - Richly staged across all 6 `sceneType` archetypes (rainy window, twilight station bench, lamplit letter
 *     desk, lush crimson umbrella rainstorm duet for chorus/dawn, lantern puddle street, starlight balcony).
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  drawBoilPoly,
  drawCalligraphicStroke,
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
  name: "Warm Editorial Paper",
  nameZh: "暖纸电影诗集",
  tokens: {
    bgBase: "#F4EBD6",
    ink: "#261E1A",
    accent: "#D8533E",
    rainBlue: "#5B84A6",
    coatYellow: "#EBB844",
    sweaterBlue: "#4E7290",
  },
  optical: {
    bgBlurPx: 0.25,
    foreBlurPx: 0.75,
    vignetteOpacity: 0.16,
    lightOpacity: 0.16,
    lightColor: "rgba(255, 240, 204, 0.88)",
    flashColor: "rgba(255, 228, 178, 0.80)",
    grainOpacity: 0.044,
  },
};

/**
 * Draws an expressive, gracefully proportioned storybook side-profile / 3/4 portrait
 * inspired by modern editorial book covers & Ghibli watercolor concept art.
 */
function drawEditorialHeroProfile(ctx, cx, cy, {
  scale = 1,
  variant = "girl",
  facing = 1,
  boil = 0,
  tSec = 0,
  warmRim = true,
  seed = 17,
}) {
  const s = scale;
  const breath = Math.sin(tSec * 1.9) * 2.2;
  const hairSway = Math.sin(tSec * 1.5) * 4.5;

  ctx.save();
  ctx.translate(cx, cy + breath * s);
  ctx.scale(facing * s, s);

  // Soft warm shadow pooling behind figure on interior wall
  const wallShadow = ctx.createRadialGradient(-28, 12, 16, -28, 12, 195);
  wallShadow.addColorStop(0, "rgba(44, 34, 28, 0.20)");
  wallShadow.addColorStop(1, "rgba(44, 34, 28, 0)");
  ctx.fillStyle = wallShadow;
  ctx.beginPath();
  ctx.arc(-28, 12, 195, 0, Math.PI * 2);
  ctx.fill();

  // 1. Back flowing hair silhouette (organic sweeping layers, never a geometric block)
  if (variant === "girl") {
    ctx.fillStyle = "#292122";
    ctx.beginPath();
    ctx.moveTo(-24, -142);
    ctx.bezierCurveTo(-86, -124, -104, -34, -92 + hairSway * 0.4, 58);
    ctx.bezierCurveTo(-76, 86, -42, 92, -12, 74);
    ctx.bezierCurveTo(18, 42, 26, -34, 22, -106);
    ctx.closePath();
    ctx.fill();
    // Subtle hand-sketched crayon strands over hair volume
    fillCrayonPoly(ctx, [
      [-26, -138], [-82, -112], [-94, -22], [-84 + hairSway * 0.4, 56],
      [-32, 74], [8, 22], [14, -96],
    ], {
      fill: "#362A2B",
      strokeColor: "#1E1618",
      spacing: 7,
      strokeWidth: 6.5,
      angle: -1.15,
      boil: Math.floor(boil / 2),
      seed: seed + 11,
      baseAlpha: 0.78,
      hatchAlpha: 0.85,
    });
  }

  // 2. Sculpted sloped torso, textured knit cardigan / coat & subtle shadow folds
  const coatFill = variant === "girl" ? "#4B6F8C" : "#DFAA3C";
  const coatStroke = variant === "girl" ? "#35536C" : "#BA821E";
  fillCrayonPoly(ctx, [
    [-46, 36], [24, 32], [68, 72], [86, 232], [-96, 232], [-78, 86],
  ], {
    fill: coatFill,
    strokeColor: coatStroke,
    spacing: 7.5,
    strokeWidth: 8,
    angle: -0.45,
    boil: Math.floor(boil / 2),
    seed: seed + 19,
    baseAlpha: 0.90,
    hatchAlpha: 0.82,
  });

  // Warm ambient lamp light grazing front chest & shoulder edge
  if (warmRim) {
    const rimGrad = ctx.createLinearGradient(12, 30, 86, 170);
    rimGrad.addColorStop(0, "rgba(255, 226, 168, 0.36)");
    rimGrad.addColorStop(0.55, "rgba(255, 214, 146, 0.14)");
    rimGrad.addColorStop(1, "rgba(255, 214, 146, 0)");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.moveTo(10, 32);
    ctx.lineTo(68, 72);
    ctx.lineTo(84, 230);
    ctx.lineTo(18, 230);
    ctx.closePath();
    ctx.fill();
  }

  // Cozy knitted terracotta wool scarf draped naturally around shoulders & collarbone
  fillCrayonPoly(ctx, [
    [-46, 26], [34, 24], [48, 56], [22, 74], [-38, 68], [-54, 48],
  ], {
    fill: variant === "girl" ? "#D55D44" : "#3E6B5C",
    strokeColor: variant === "girl" ? "#AD3F2A" : "#2A4C40",
    spacing: 5.5,
    strokeWidth: 6.5,
    angle: 0.22,
    boil: Math.floor(boil / 2),
    seed: seed + 29,
    baseAlpha: 0.94,
  });
  // Soft trailing scarf tail over chest
  fillCrayonPoly(ctx, [
    [-22, 58], [10, 56], [22, 138], [-12, 144],
  ], {
    fill: variant === "girl" ? "#C84E38" : "#345C4E",
    strokeColor: variant === "girl" ? "#A03622" : "#224036",
    spacing: 5.5,
    strokeWidth: 5.5,
    angle: 1.45,
    boil: Math.floor(boil / 2),
    seed: seed + 33,
    baseAlpha: 0.90,
  });

  // 3. Slender neck tucked naturally behind jaw & scarf
  ctx.fillStyle = "#ECC9AC";
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.lineTo(16, -6);
  ctx.lineTo(18, 34);
  ctx.lineTo(-22, 34);
  ctx.closePath();
  ctx.fill();
  // Soft jaw cast shadow on neck
  ctx.fillStyle = "rgba(164, 108, 86, 0.24)";
  ctx.beginPath();
  ctx.ellipse(2, 6, 18, 10, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // 4. Sculpted Editorial 3/4 Side-Profile Face (graceful forehead, delicate nose bridge, warm lips & soft chin)
  ctx.save();
  ctx.translate(4, -56);
  ctx.rotate(-0.04 + Math.sin(tSec * 1.4) * 0.015);

  const skinGrad = ctx.createLinearGradient(-42, -52, 54, 46);
  skinGrad.addColorStop(0, "#F3D3B4");
  skinGrad.addColorStop(0.55, "#FAE3C8");
  skinGrad.addColorStop(1, "#FFF0DC");
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(-26, 48);
  ctx.lineTo(-34, -46);
  ctx.quadraticCurveTo(22, -62, 46, -24); // forehead curve
  ctx.quadraticCurveTo(50, -10, 58, 4); // delicate nose bridge & tip
  ctx.lineTo(49, 13); // philtrum
  ctx.quadraticCurveTo(54, 21, 47, 28); // soft lips
  ctx.quadraticCurveTo(38, 46, 12, 50); // gentle chin
  ctx.quadraticCurveTo(-12, 52, -26, 48);
  ctx.closePath();
  ctx.fill();

  // Fine hand-inked editorial profile line (warm sepia ink, never harsh pure black)
  drawCalligraphicStroke(ctx, [
    [22, -48], [44, -26], [50, -10], [58, 4], [49, 13], [51, 22], [44, 32], [20, 48], [-4, 50],
  ], {
    width: 2.8,
    fill: "rgba(68, 46, 38, 0.72)",
    noiseAmp: 0.14,
    taperFn: (u) => 0.45 + 0.55 * Math.sin(u * Math.PI),
    seed: seed + 41,
    alpha: 0.9,
  });

  // Soft watercolor rose-peach blush & gentle tinted lower lip
  const blush = ctx.createRadialGradient(26, 16, 2, 26, 16, 20);
  blush.addColorStop(0, "rgba(228, 118, 108, 0.36)");
  blush.addColorStop(1, "rgba(228, 118, 108, 0)");
  ctx.fillStyle = blush;
  ctx.beginPath(); ctx.arc(26, 16, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(206, 98, 88, 0.62)";
  ctx.beginPath(); ctx.ellipse(47, 24, 5.5, 2.8, 0.15, 0, Math.PI * 2); ctx.fill();

  // Expressive luminous gazing eye with delicate curved eyelash & warm window reflection catchlight!
  ctx.strokeStyle = "#34241E";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(20, -24); ctx.quadraticCurveTo(34, -29, 44, -22); ctx.stroke(); // eyebrow
  ctx.fillStyle = "#2A201E";
  ctx.beginPath(); ctx.ellipse(32, -8, 6.2, 8.8, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5C4438";
  ctx.beginPath(); ctx.ellipse(33, -6, 3.8, 5.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FFFDF6";
  ctx.beginPath(); ctx.arc(35, -11, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(30, -3, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#261B18";
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(22, -13); ctx.quadraticCurveTo(33, -19, 41, -12); ctx.stroke();

  // Layered feathered hair crown, side-swept bangs & warm amber light highlight on fringe
  ctx.fillStyle = variant === "girl" ? "#2E2324" : "#4E3426";
  ctx.beginPath();
  ctx.moveTo(42, -34);
  ctx.bezierCurveTo(22, -76, -54, -78, -68, -16);
  ctx.bezierCurveTo(-76, 32, -52, 74, -22, 82);
  ctx.quadraticCurveTo(-8, 42, -2, 6);
  ctx.quadraticCurveTo(6, -18, 22, -34);
  ctx.quadraticCurveTo(32, -38, 42, -34);
  ctx.closePath();
  ctx.fill();
  // Loose expressive side lock framing cheek
  drawCalligraphicStroke(ctx, [
    [12, -34], [14, 4], [2, 42], [-10, 68],
  ], {
    width: 9,
    fill: variant === "girl" ? "#2C2223" : "#4E3426",
    noiseAmp: 0.16,
    taperFn: (u) => lerp(1.0, 0.18, u),
    seed: seed + 59,
    alpha: 0.94,
  });
  // Warm golden hair sheen catching window & lamp light!
  if (warmRim) {
    drawCalligraphicStroke(ctx, [
      [-32, -54], [2, -58], [32, -40],
    ], {
      width: 5.5,
      fill: "rgba(255, 222, 162, 0.44)",
      noiseAmp: 0.12,
      taperFn: (u) => Math.sin(u * Math.PI),
      seed: seed + 63,
      alpha: 0.86,
    });
  }
  // Delicate crimson velvet hairclip nestled in hair
  if (variant === "girl") {
    ctx.save();
    ctx.translate(-14, -36);
    ctx.rotate(-0.34);
    ctx.fillStyle = "#D44234";
    ctx.beginPath(); ctx.roundRect(-14, -4.5, 28, 9, 4.5); ctx.fill();
    ctx.fillStyle = "rgba(255, 232, 200, 0.42)";
    ctx.fillRect(-10, -2.5, 16, 2.2);
    ctx.restore();
  }
  ctx.restore(); // end head

  // 5. Forearm & cupped hands holding a warm steaming ceramic mug!
  fillCrayonPoly(ctx, [
    [-24, 114], [18, 124], [74, 108], [82, 134], [22, 164], [-34, 152],
  ], {
    fill: variant === "girl" ? "#567C9B" : "#EAB84E",
    strokeColor: coatStroke,
    spacing: 6,
    strokeWidth: 7,
    boil: Math.floor(boil / 2),
    seed: seed + 71,
    baseAlpha: 0.94,
  });
  // Ceramic mug cradled in warm hands
  const mx = 88;
  const my = 118;
  ctx.fillStyle = "#FAF4E6";
  ctx.strokeStyle = "rgba(68, 52, 40, 0.68)";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.roundRect(mx - 18, my - 26, 36, 42, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#D55D44";
  ctx.fillRect(mx - 16, my - 12, 32, 9);
  // Warm cupped fingers resting around mug
  ctx.fillStyle = "#FAE2C6";
  ctx.beginPath(); ctx.ellipse(mx - 6, my + 2, 16, 12, 0.15, 0, Math.PI * 2); ctx.fill();
  // Soft translucent watercolor steam rising gently from mug
  ctx.save();
  ctx.lineCap = "round";
  for (let st = 0; st < 2; st++) {
    const sx = mx + (st === 0 ? -6 : 6);
    const sw = Math.sin(tSec * 2.1 + st * 2.3) * 9;
    const sg = ctx.createLinearGradient(sx, my - 30, sx, my - 98);
    sg.addColorStop(0, "rgba(255, 250, 238, 0.62)");
    sg.addColorStop(1, "rgba(255, 250, 238, 0)");
    ctx.strokeStyle = sg;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(sx, my - 32);
    ctx.bezierCurveTo(sx + sw, my - 54, sx - sw, my - 76, sx + sw * 0.4, my - 98);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawVintageBrassLamp(ctx, x, y, u, tSec, beat) {
  ctx.save();
  ctx.translate(x, y);
  // Broad cozy amber radiance bathing the windowsill & poetry book
  const glowR = (230 + beat * 24) * u;
  const glow = ctx.createRadialGradient(0, -108 * u, 12 * u, 0, -90 * u, glowR);
  glow.addColorStop(0, "rgba(255, 238, 178, 0.64)");
  glow.addColorStop(0.38, "rgba(248, 198, 112, 0.28)");
  glow.addColorStop(0.75, "rgba(232, 152, 82, 0.08)");
  glow.addColorStop(1, "rgba(232, 152, 82, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -90 * u, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Downward conical reading light beam onto table
  const cone = ctx.createLinearGradient(0, -100 * u, 0, 12 * u);
  cone.addColorStop(0, "rgba(255, 236, 174, 0.36)");
  cone.addColorStop(1, "rgba(255, 224, 148, 0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(-36 * u, -100 * u);
  ctx.lineTo(36 * u, -100 * u);
  ctx.lineTo(106 * u, 12 * u);
  ctx.lineTo(-106 * u, 12 * u);
  ctx.closePath();
  ctx.fill();

  // Brass base & slender arched stem
  ctx.fillStyle = "#8C6434";
  ctx.strokeStyle = "#463018";
  ctx.lineWidth = 2.4 * u;
  ctx.beginPath(); ctx.ellipse(0, -2 * u, 30 * u, 9 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#A47840";
  ctx.lineWidth = 6 * u;
  ctx.beginPath(); ctx.moveTo(0, -6 * u); ctx.lineTo(0, -108 * u); ctx.stroke();

  // Warm pleated cream-amber shade
  const shadeGrad = ctx.createLinearGradient(-44 * u, -148 * u, 44 * u, -98 * u);
  shadeGrad.addColorStop(0, "#F6D99B");
  shadeGrad.addColorStop(0.5, "#FFF3CA");
  shadeGrad.addColorStop(1, "#DFA658");
  ctx.fillStyle = shadeGrad;
  ctx.strokeStyle = "#5C3E22";
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.moveTo(-26 * u, -152 * u);
  ctx.lineTo(26 * u, -152 * u);
  ctx.lineTo(48 * u, -98 * u);
  ctx.lineTo(-48 * u, -98 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawOpenPoetryBook(ctx, x, y, u) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle contact shadow
  ctx.fillStyle = "rgba(42, 30, 20, 0.24)";
  ctx.beginPath(); ctx.ellipse(0, 6 * u, 74 * u, 11 * u, 0, 0, Math.PI * 2); ctx.fill();
  // Hardcover cloth spine
  ctx.fillStyle = "#8A4636";
  ctx.beginPath(); ctx.roundRect(-70 * u, -4 * u, 140 * u, 10 * u, 3 * u); ctx.fill();
  // Gently arching cream left & right book pages
  ctx.fillStyle = "#FCF7EA";
  ctx.strokeStyle = "rgba(92, 74, 56, 0.45)";
  ctx.lineWidth = 1.8 * u;
  ctx.beginPath();
  ctx.moveTo(-66 * u, -2 * u);
  ctx.quadraticCurveTo(-34 * u, -20 * u, 0, -4 * u);
  ctx.quadraticCurveTo(34 * u, -20 * u, 66 * u, -2 * u);
  ctx.lineTo(62 * u, 4 * u);
  ctx.lineTo(-62 * u, 4 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Delicate red ribbon bookmark draping over front edge
  ctx.strokeStyle = "#C84234";
  ctx.lineWidth = 3.2 * u;
  ctx.beginPath();
  ctx.moveTo(0, -2 * u);
  ctx.quadraticCurveTo(10 * u, 12 * u, 6 * u, 28 * u);
  ctx.stroke();
  ctx.restore();
}

function drawGiantCrayonUmbrella(ctx, cx, cy, r, { boil = 0, openP = 1, seed = 211 }) {
  const rad = r * clamp(0.65 + openP * 0.35, 0.65, 1.05);
  ctx.save();
  drawBoilPoly(ctx, [[cx - 18, cy - rad * 0.06], [cx - 18, cy + rad * 1.08], [cx - 38, cy + rad * 1.14], [cx - 48, cy + rad * 0.98]], {
    color: "#7C4C28",
    lineWidth: 8.5,
    boil,
    jitter: 1.5,
    seed: seed + 5,
  });
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.54]);
  }
  pts.push([cx + rad * 0.68, cy + 12], [cx, cy - 10], [cx - rad * 0.68, cy + 12]);
  fillCrayonPoly(ctx, pts, {
    fill: "#D43B30",
    strokeColor: "#A21E18",
    spacing: 8.5,
    strokeWidth: 10,
    angle: -0.35,
    boil,
    seed,
    baseAlpha: 0.88,
    hatchAlpha: 0.90,
  });
  for (let rIdx = -2; rIdx <= 2; rIdx++) {
    drawBoilPoly(ctx, [[cx, cy - rad * 0.52], [cx + rIdx * rad * 0.30, cy + 4]], {
      color: "rgba(255, 224, 196, 0.38)",
      lineWidth: 2.5,
      boil,
      jitter: 1.1,
      passes: 1,
      seed: seed + 30 + rIdx * 7,
    });
  }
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
      const boil = boilStep(tSec, 10);
      const beat = kick?.impulse || 0;
      const isColorBurst = scene === "rooftop-dawn" || scene === "alley-lantern" || shot?.paletteMood === "climax";
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      // 1. Textured Cotton Watercolor Paper Base
      fillPaperSurface(bgCtx, bw, bh, "watercolor-rough");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      const heroBounds = [];

      if (isColorBurst) {
        // Lush sunlit-rain watercolor wash chorus + café striped awning + giant red umbrella duet!
        const washes = [
          ["rgba(74, 174, 206, 0.34)", 0.24, 0.38, 0.48, "ed7-wc-b1"],
          ["rgba(116, 194, 178, 0.28)", 0.58, 0.28, 0.44, "ed7-wc-b2"],
          ["rgba(244, 166, 108, 0.32)", 0.44, 0.62, 0.44, "ed7-wc-b3"],
          ["rgba(170, 110, 190, 0.26)", 0.80, 0.52, 0.44, "ed7-wc-b4"],
        ];
        for (let i = 0; i < washes.length; i++) {
          const [col, fx, fy, fr, ck] = washes[i];
          const r = Math.max(bw, bh) * fr * 0.88;
          drawWatercolorPoly(bgCtx, makeOvalPolygon(bw * fx, bh * fy, r, r * 0.74, 14, 17 + i * 11), {
            color: col, layers: 6, seed: 41 + i * 29, deform: 0.24, cacheKey: ck,
          });
        }
        const shopX = W * (isPortrait ? 0.58 : 0.64);
        const shopY = H * (isPortrait ? 0.36 : 0.40);
        fillCrayonRect(worldCtx, shopX, shopY + 52 * u, W * 0.32, H * 0.46, {
          fill: "#6F4E7C", strokeColor: "#50345C", spacing: 11, strokeWidth: 11, boil, seed: 105, baseAlpha: 0.76, hatchAlpha: 0.72,
        });
        for (let s = 0; s < 6; s++) {
          fillCrayonRect(worldCtx, shopX - 20 * u + s * 56 * u, shopY - 18 * u, 52 * u, 82 * u, {
            fill: s % 2 === 0 ? "#FAF4E6" : "#CA3B32",
            strokeColor: s % 2 === 0 ? "#DDD2BC" : "#9E2018",
            spacing: 7, strokeWidth: 8, boil, seed: 120 + s * 11, baseAlpha: 0.90,
          });
        }

        const cx = W * (isPortrait ? 0.48 : 0.42);
        const cy = H * (isPortrait ? 0.48 : 0.51);
        const cScale = (isPortrait ? 1.04 : 1.24) * u * fScale;
        drawGiantCrayonUmbrella(worldCtx, cx - 18 * u, cy - 152 * cScale, 326 * cScale, { boil, openP: clamp(0.65 + shotProgress * 0.35, 0, 1), seed: 211 });
        drawEditorialHeroProfile(worldCtx, cx - 86 * cScale, cy + 44 * cScale, { scale: cScale * 0.92, variant: "girl", facing: 1, boil, tSec, seed: 31 });
        drawEditorialHeroProfile(worldCtx, cx + 92 * cScale, cy + 30 * cScale, { scale: cScale * 0.96, variant: "boy", facing: -1, boil, tSec, seed: 53 });
        const hw = Math.min(W - 32, 380 * cScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 340 * cScale);
        heroBounds.push({
          id: "crayon-duo",
          label: "绘本伞下双人",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.56, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      } else {
        // CINEMATIC WARM INTERIOR & RAINY TWILIGHT WINDOW BAY (Rule-of-Thirds Illustrated Cinema!)
        const wallGrad = bgCtx.createLinearGradient(0, 0, bw, bh);
        wallGrad.addColorStop(0, "#E5D3B3");
        wallGrad.addColorStop(0.45, "#F2E5C8");
        wallGrad.addColorStop(1, "#D2B78E");
        bgCtx.fillStyle = wallGrad;
        bgCtx.fillRect(0, 0, bw, bh);

        // Cozy warm-toned striped linen drapes on far left & far right margins
        fillCrayonRect(bgCtx, 0, 0, bw * (isPortrait ? 0.10 : 0.14), bh, {
          fill: "#B98874", strokeColor: "#9B6A58", spacing: 14, strokeWidth: 11, angle: 1.54, boil: Math.floor(boil / 3), seed: 31, baseAlpha: 0.70,
        });
        fillCrayonRect(bgCtx, bw * (isPortrait ? 0.90 : 0.88), 0, bw * (isPortrait ? 0.10 : 0.12), bh, {
          fill: "#B98874", strokeColor: "#9B6A58", spacing: 14, strokeWidth: 11, angle: 1.54, boil: Math.floor(boil / 3), seed: 37, baseAlpha: 0.70,
        });

        // Tall arched/rounded vintage rain window spanning the focal right-center bay
        const winX = overscan + W * (isPortrait ? 0.12 : 0.22);
        const winY = overscan + H * 0.07;
        const winW = W * (isPortrait ? 0.76 : 0.66);
        const winH = H * 0.72;

        bgCtx.save();
        bgCtx.beginPath();
        bgCtx.roundRect(winX, winY, winW, winH, [42 * u, 42 * u, 8 * u, 8 * u]);
        bgCtx.clip();

        // Rich wet-watercolor rainy twilight sky outside the glass (high aesthetic depth!)
        const skyG = bgCtx.createLinearGradient(winX, winY, winX, winY + winH);
        if (scene === "starlight-horizon") {
          skyG.addColorStop(0, "#1D2C4A");
          skyG.addColorStop(0.55, "#42587D");
          skyG.addColorStop(1, "#D8A476");
        } else {
          skyG.addColorStop(0, "#355370");
          skyG.addColorStop(0.46, "#648CA8");
          skyG.addColorStop(0.80, "#C4B8AE");
          skyG.addColorStop(1, "#ECC994");
        }
        bgCtx.fillStyle = skyG;
        bgCtx.fillRect(winX, winY, winW, winH);

        // Cached Tyler Hobbs wet-watercolor evening clouds & distant amber mist
        drawWatercolorPoly(bgCtx, makeOvalPolygon(winX + winW * 0.28, winY + winH * 0.30, winW * 0.36, winH * 0.24, 14, 19), {
          color: "rgba(248, 240, 224, 0.32)", layers: 7, seed: 67, deform: 0.24, cacheKey: "ed7-win-c1",
        });
        drawWatercolorPoly(bgCtx, makeOvalPolygon(winX + winW * 0.76, winY + winH * 0.26, winW * 0.34, winH * 0.22, 14, 31), {
          color: "rgba(246, 198, 138, 0.34)", layers: 7, seed: 73, deform: 0.22, cacheKey: "ed7-win-c2",
        });
        drawWatercolorPoly(bgCtx, makeOvalPolygon(winX + winW * 0.56, winY + winH * 0.70, winW * 0.44, winH * 0.22, 14, 43), {
          color: "rgba(244, 174, 114, 0.28)", layers: 6, seed: 83, deform: 0.22, cacheKey: "ed7-win-c3",
        });

        // Two-plane painterly twilight European/East-Asian gabled skyline outside window
        const roofBase = winY + winH * 0.90;
        bgCtx.fillStyle = "rgba(38, 56, 78, 0.34)";
        for (let b = 0; b < 12; b++) {
          const bx = winX + (b / 12) * winW;
          const bw2 = winW / 10.6;
          const bh2 = (82 + rand(b * 29 + 11) * 116) * u;
          bgCtx.beginPath();
          bgCtx.moveTo(bx, roofBase + 40 * u);
          bgCtx.lineTo(bx, roofBase - bh2);
          if (b % 2 === 0) {
            bgCtx.lineTo(bx + bw2 * 0.5, roofBase - bh2 - 26 * u);
            bgCtx.lineTo(bx + bw2, roofBase - bh2);
          } else {
            bgCtx.lineTo(bx + bw2, roofBase - bh2);
          }
          bgCtx.lineTo(bx + bw2, roofBase + 40 * u);
          bgCtx.closePath();
          bgCtx.fill();
        }
        // Closer darker wet silhouettes & glowing amber city-window watercolor bokeh orbs
        bgCtx.fillStyle = "rgba(30, 44, 64, 0.48)";
        for (let b = 0; b < 9; b++) {
          const bx = winX + (b / 9) * winW - 12 * u;
          const bw2 = winW / 8.2;
          const bh2 = (46 + rand(b * 53 + 7) * 74) * u;
          bgCtx.fillRect(bx, roofBase - bh2, bw2, bh2 + 40 * u);
        }
        for (let l = 0; l < 22; l++) {
          const lx = winX + (0.05 + rand(l * 43 + 3) * 0.90) * winW;
          const ly = winY + winH * (0.56 + rand(l * 61 + 7) * 0.34);
          const lr = (8 + rand(l * 29) * 18) * u * (0.92 + beat * 0.16);
          const lg = bgCtx.createRadialGradient(lx, ly, 1, lx, ly, lr);
          lg.addColorStop(0, l % 3 === 0 ? "rgba(255, 212, 128, 0.88)" : "rgba(255, 240, 186, 0.78)");
          lg.addColorStop(0.5, "rgba(246, 186, 108, 0.28)");
          lg.addColorStop(1, "rgba(246, 186, 108, 0)");
          bgCtx.fillStyle = lg;
          bgCtx.beginPath();
          bgCtx.arc(lx, ly, lr, 0, Math.PI * 2);
          bgCtx.fill();
        }
        // Soft diagonal twilight rain outside glass
        bgCtx.strokeStyle = "rgba(226, 240, 252, 0.34)";
        bgCtx.lineWidth = 2.0 * u;
        for (let r = 0; r < 42; r++) {
          const rx = winX + ((rand(r * 37 + 5) * winW - tSec * 72) % winW + winW) % winW;
          const ry = winY + ((rand(r * 73 + 9) * winH + tSec * 310) % winH);
          bgCtx.beginPath();
          bgCtx.moveTo(rx, ry);
          bgCtx.lineTo(rx - 9 * u, ry + 34 * u);
          bgCtx.stroke();
        }
        // Diagonal luminous glass glare streak
        bgCtx.fillStyle = "rgba(255, 244, 216, 0.12)";
        bgCtx.beginPath();
        bgCtx.moveTo(winX + winW * 0.52, winY);
        bgCtx.lineTo(winX + winW * 0.72, winY);
        bgCtx.lineTo(winX + winW * 0.44, winY + winH);
        bgCtx.lineTo(winX + winW * 0.26, winY + winH);
        bgCtx.closePath();
        bgCtx.fill();
        bgCtx.restore();

        // World-space crafted timber window mullions & glistening foreground raindrops on glass
        const wx = W * (isPortrait ? 0.12 : 0.22);
        const wy = H * 0.07;
        const ww = W * (isPortrait ? 0.76 : 0.66);
        const wh = H * 0.72;
        const woodMain = "#47594F";
        const woodDark = "#2F3D36";

        // Glistening transparent water beads & tracks rolling down the windowpane
        worldCtx.save();
        for (let d = 0; d < 22; d++) {
          const dx = wx + (0.06 + rand(d * 31 + 5) * 0.88) * ww;
          const dy = wy + ((rand(d * 53 + 11) * wh + tSec * (24 + (d % 4) * 12)) % (wh - 24 * u));
          worldCtx.strokeStyle = "rgba(255, 250, 238, 0.30)";
          worldCtx.lineWidth = 2.0 * u;
          worldCtx.beginPath();
          worldCtx.moveTo(dx, Math.max(wy + 8 * u, dy - 42 * u));
          worldCtx.lineTo(dx, dy);
          worldCtx.stroke();
          worldCtx.fillStyle = "rgba(255, 252, 244, 0.82)";
          worldCtx.beginPath();
          worldCtx.ellipse(dx, dy, 4.0 * u, 6.2 * u, 0, 0, Math.PI * 2);
          worldCtx.fill();
          worldCtx.fillStyle = "rgba(74, 108, 134, 0.36)";
          worldCtx.beginPath();
          worldCtx.ellipse(dx + 0.8 * u, dy + 1.5 * u, 2.2 * u, 2.8 * u, 0, 0, Math.PI * 2);
          worldCtx.fill();
        }
        worldCtx.restore();

        // Refined slim forest-cedar cross mullions & outer arched window frame
        worldCtx.save();
        worldCtx.fillStyle = woodMain;
        worldCtx.fillRect(wx + ww * 0.50 - 7 * u, wy, 14 * u, wh);
        worldCtx.fillRect(wx, wy + wh * 0.42, ww, 13 * u);
        worldCtx.strokeStyle = woodMain;
        worldCtx.lineWidth = 22 * u;
        worldCtx.beginPath();
        worldCtx.roundRect(wx, wy, ww, wh, [42 * u, 42 * u, 8 * u, 8 * u]);
        worldCtx.stroke();
        worldCtx.strokeStyle = woodDark;
        worldCtx.lineWidth = 3 * u;
        worldCtx.beginPath();
        worldCtx.roundRect(wx + 11 * u, wy + 11 * u, ww - 22 * u, wh - 22 * u, [32 * u, 32 * u, 4 * u, 4 * u]);
        worldCtx.stroke();
        worldCtx.restore();

        // Graceful illustrated 3/4 profile girl leaning near window & gazing out into the rain!
        const hx = W * (isPortrait ? 0.44 : 0.41);
        const hy = H * (isPortrait ? 0.46 : 0.50);
        const hScale = (isPortrait ? 1.32 : 1.48) * u * fScale;
        drawEditorialHeroProfile(worldCtx, hx, hy, {
          scale: hScale,
          variant: "girl",
          facing: 1,
          boil,
          tSec,
          warmRim: true,
          seed: 41,
        });

        // Rich warm timber desk / windowsill spanning foreground
        const sillY = H * 0.79;
        fillCrayonRect(worldCtx, W * 0.06, sillY, W * 0.88, 36 * u, {
          fill: "#9B6D46",
          strokeColor: "#724C2E",
          spacing: 7,
          strokeWidth: 8,
          angle: 0.01,
          boil: Math.floor(boil / 2),
          seed: 311,
          baseAlpha: 0.94,
        });
        worldCtx.fillStyle = "rgba(255, 232, 184, 0.28)";
        worldCtx.fillRect(W * 0.06, sillY, W * 0.88, 5 * u);

        // Glowing vintage brass table lamp on right sill + open poetry book + potted greenery on left
        drawVintageBrassLamp(worldCtx, W * (isPortrait ? 0.78 : 0.79), sillY + 2 * u, u, tSec, beat);
        drawOpenPoetryBook(worldCtx, W * (isPortrait ? 0.54 : 0.64), sillY - 2 * u, u);

        // Small terracotta pot with sage leaves on left sill
        const potX = W * (isPortrait ? 0.19 : 0.18);
        const potY = sillY - 2 * u;
        fillCrayonPoly(worldCtx, [
          [potX - 24 * u, potY - 46 * u], [potX + 24 * u, potY - 46 * u],
          [potX + 18 * u, potY], [potX - 18 * u, potY],
        ], { fill: "#C46244", strokeColor: "#94422A", spacing: 5, strokeWidth: 5, boil: Math.floor(boil / 2), seed: 347, baseAlpha: 0.92 });
        for (const [ang, len, col] of [[-0.58, 58, "#527C58"], [0.04, 74, "#6A946A"], [0.56, 54, "#466E4C"]]) {
          const tx = potX + Math.sin(ang) * len * u;
          const ty = potY - 46 * u - Math.cos(ang) * len * u;
          drawBoilPoly(worldCtx, [[potX, potY - 44 * u], [tx, ty]], { color: "#3A5A3E", lineWidth: 3.4 * u, boil: Math.floor(boil / 2), jitter: 0.9, seed: 355 + Math.round(len) });
          fillCrayonEllipse(worldCtx, tx, ty, 15 * u, 9.5 * u, { fill: col, boil: Math.floor(boil / 2), seed: 367 + Math.round(len), baseAlpha: 0.90 });
        }

        const hw = Math.min(W - 32, 234 * hScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 260 * hScale);
        heroBounds.push({
          id: "crayon-girl",
          label: "暖纸窗边女孩",
          x: clamp(hx - hw * 0.45, 16, W - hw - 16),
          y: clamp(hy - hh * 0.52, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      }

      // 3. Soft Foreground Floating Warm Lamp Dust Motes (or Rainbow Rain on Climax)
      foreCtx.save();
      if (isColorBurst) {
        const rainbow = ["#E65448", "#F0B03C", "#54A8D4", "#A46EC4", "#64B47C"];
        for (let i = 0; i < 46; i++) {
          const rx = ((rand(i * 47 + 11) * bw - tSec * 78) % bw + bw) % bw;
          const ry = (rand(i * 83 + 23) * bh + tSec * 440) % bh;
          foreCtx.strokeStyle = rainbow[i % rainbow.length];
          foreCtx.lineWidth = 4.4 * u;
          foreCtx.lineCap = "round";
          foreCtx.globalAlpha = 0.64;
          foreCtx.beginPath(); foreCtx.moveTo(rx, ry); foreCtx.lineTo(rx - 10 * u, ry + 34 * u); foreCtx.stroke();
        }
      } else {
        for (let i = 0; i < 20; i++) {
          const mx = ((rand(i * 53 + 7) * bw + Math.sin(tSec * 0.6 + i) * 24 * u) % bw + bw) % bw;
          const my = ((rand(i * 79 + 13) * bh * 0.78 - tSec * 12) % (bh * 0.78) + bh * 0.78) % (bh * 0.78);
          foreCtx.fillStyle = "rgba(255, 236, 184, 0.42)";
          foreCtx.beginPath();
          foreCtx.arc(mx, my, (2.2 + rand(i * 19) * 3.8) * u, 0, Math.PI * 2);
          foreCtx.fill();
        }
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
