/**
 * Style 03: Pop-Up Paper Diorama Book (纸艺立体书剧场风 · v5.1 Mastercraft)
 *
 * Refined after 1:1 visual audit against benchmark frames 12, 13, 14:
 *   - Tight, sculpted die-cut white cardboard contour around paper puppets (replacing bloated egg halo);
 *   - Chorus Lotus Bloom enlarged to dramatic monumental center-stage scale (60%+ width!) with lush
 *     overlapping crimson petals, cream-thick cut rims & smiling close-up paper doll peeking beside it;
 *   - Starry Lantern Crowd populated with dense depth-layered umbrella & winter-coat passerby paper
 *     puppets + blurred foreground passersby silhouettes for genuine miniature 3D lens bokeh;
 *   - Top-down spinning walnut & black vinyl turntable coda preserved.
 */
import { clamp, EASE, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, boilStep, drawBrassBrad, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "papercraft-diorama",
  name: "Pop-Up Paper Book",
  nameZh: "纸艺立体书剧场",
  tokens: {
    bgBase: "#241E36",
    creamEdge: "#FAF4E4",
    crimson: "#D83A32",
    mustard: "#E8A832",
    lanternGold: "#FFD47A",
  },
  optical: {
    bgBlurPx: 3.2,
    foreBlurPx: 5.5,
    vignetteOpacity: 0.24,
    lightOpacity: 0.16,
    lightColor: "rgba(255, 224, 152, 0.84)",
    flashColor: "rgba(255, 232, 168, 0.80)",
    grainOpacity: 0.032,
  },
};

function drawGlowingPaperLantern(ctx, x, y, r = 34, tSec = 0) {
  const sway = Math.sin(tSec * 2.0 + x * 0.02) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.4);
  g.addColorStop(0, "rgba(255, 214, 126, 0.74)");
  g.addColorStop(0.5, "rgba(244, 156, 72, 0.22)");
  g.addColorStop(1, "rgba(244, 156, 72, 0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#FAF4E4";
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.12, r * 1.02, 0, 0, Math.PI * 2); ctx.fill();

  const body = ctx.createRadialGradient(0, -r * 0.1, r * 0.1, 0, 0, r);
  body.addColorStop(0, "#FFFCE0");
  body.addColorStop(0.65, "#F6B856");
  body.addColorStop(1, "#D87836");
  ctx.fillStyle = body;
  ctx.strokeStyle = "#6C3B1C";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.96, r * 0.88, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "rgba(128, 66, 28, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.52, r * 0.86, 0, 0, Math.PI * 2);
  ctx.moveTo(0, -r * 0.88); ctx.lineTo(0, r * 0.88);
  ctx.stroke();
  ctx.fillStyle = "#5A341C";
  ctx.fillRect(-r * 0.36, -r * 0.98, r * 0.72, r * 0.16);
  ctx.fillRect(-r * 0.32, r * 0.82, r * 0.64, r * 0.16);
  ctx.restore();
}

function drawPasserbyPuppet(ctx, cx, groundY, { scale = 1, coatCol = "#887696", hasUmbrella = false, umbCol = "#527864" }) {
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, scale);

  // Sculpted tight die-cut cardboard rim
  ctx.fillStyle = "#EDE6D8";
  ctx.beginPath();
  ctx.arc(0, -214, 34, 0, Math.PI * 2);
  ctx.moveTo(-34, -182); ctx.lineTo(34, -182); ctx.lineTo(44, 0); ctx.lineTo(-44, 0); ctx.closePath();
  ctx.fill();

  // Legs
  ctx.fillStyle = "#3E3442";
  ctx.fillRect(-20, -48, 14, 48);
  ctx.fillRect(6, -48, 14, 48);
  // Winter coat
  ctx.fillStyle = coatCol;
  ctx.beginPath();
  ctx.moveTo(-29, -176); ctx.lineTo(29, -176); ctx.lineTo(38, -42); ctx.lineTo(-38, -42); ctx.closePath();
  ctx.fill();
  // Head & hair silhouette
  ctx.fillStyle = "#62524C";
  ctx.beginPath(); ctx.arc(0, -214, 29, 0, Math.PI * 2); ctx.fill();

  if (hasUmbrella) {
    ctx.strokeStyle = "#382820";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -268); ctx.lineTo(0, -162); ctx.stroke();
    ctx.fillStyle = "#EDE6D8";
    ctx.beginPath(); ctx.arc(0, -220, 78, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = umbCol;
    ctx.strokeStyle = "#342822";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -220, 72, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawPopUpPuppet(ctx, cx, groundY, {
  scale = 1,
  variant = "girl",
  facing = 1,
  step12 = 0,
  highlightRim = true,
}) {
  const s = scale;
  const popBob = (step12 % 6 === 0) ? -3 * s : 0;
  ctx.save();
  ctx.translate(cx, groundY + popBob);
  ctx.scale(facing * s, s);

  ctx.fillStyle = "rgba(14, 10, 22, 0.36)";
  ctx.beginPath(); ctx.ellipse(0, 4, 58, 13, 0, 0, Math.PI * 2); ctx.fill();

  const rimCol = highlightRim ? "#FFF5C8" : "#FAF3E4";
  const rimWidth = 14;

  // Draw head+coat with tight matching white cardboard die-cut contour (no giant mismatched circle!)
  const drawBodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-40, -184);
    ctx.lineTo(40, -184);
    ctx.lineTo(52, -46);
    ctx.lineTo(28, -46);
    ctx.lineTo(28, 0);
    ctx.lineTo(-28, 0);
    ctx.lineTo(-28, -46);
    ctx.lineTo(-52, -46);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = "rgba(16, 10, 24, 0.46)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 10;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = rimWidth;
  ctx.lineJoin = "round";
  drawBodyPath();
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "#3C261C";
  ctx.lineWidth = 4;
  ctx.fillStyle = "#5C4034";
  ctx.fillRect(-24, -54, 16, 52);
  ctx.fillRect(8, -54, 16, 52);
  ctx.fillStyle = "#2E1E18";
  ctx.beginPath(); ctx.roundRect(-28, -12, 24, 14, 5); ctx.roundRect(6, -12, 24, 14, 5); ctx.fill();

  ctx.fillStyle = variant === "girl" ? "#E8A22E" : "#447864";
  ctx.beginPath();
  ctx.moveTo(-40, -184); ctx.lineTo(40, -184); ctx.lineTo(52, -46); ctx.lineTo(-52, -46); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Separate articulated arm fastened with metallic Brass Brad (铜脚钉)
  ctx.save();
  ctx.translate(-22, -162);
  ctx.rotate(Math.sin(step12 * 0.45) * 0.14);
  ctx.fillStyle = variant === "girl" ? "#F2B644" : "#568E78";
  ctx.strokeStyle = "#3C261C";
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(-14, -14, 30, 102, 14); ctx.fill(); ctx.stroke();
  drawBrassBrad(ctx, 1, 2, 6.5);
  ctx.restore();

  // Separate articulated head piece with tight contoured die-cut white border!
  ctx.save();
  ctx.translate(0, -196);
  ctx.rotate(Math.sin(step12 * 0.35) * 0.05);

  // Tight white cardboard rim around hair + chin
  ctx.save();
  ctx.shadowColor = "rgba(16, 10, 24, 0.38)";
  ctx.shadowBlur = 16;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = rimWidth;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(0, -56, 56, Math.PI * 0.92, Math.PI * 2.08);
  if (variant === "girl") {
    ctx.lineTo(54, 6);
    ctx.lineTo(-54, 6);
  } else {
    ctx.arc(8, -48, 46, -0.3, Math.PI * 1.15);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Back hair
  ctx.fillStyle = variant === "girl" ? "#5A3828" : "#684432";
  ctx.strokeStyle = "#3C261C";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -56, 56, Math.PI * 0.92, Math.PI * 2.08);
  if (variant === "girl") {
    ctx.lineTo(54, 6); ctx.lineTo(-54, 6);
  }
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Warm paper face
  ctx.fillStyle = "#FCE0BE";
  ctx.beginPath(); ctx.ellipse(10, -48, 44, 48, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const b = ctx.createRadialGradient(20, -32, 2, 20, -32, 16);
  b.addColorStop(0, "rgba(236, 118, 118, 0.56)"); b.addColorStop(1, "rgba(236, 118, 118, 0)");
  ctx.fillStyle = b; ctx.beginPath(); ctx.arc(20, -32, 16, 0, Math.PI * 2); ctx.fill();

  for (const ex of [2, 30]) {
    ctx.fillStyle = "#2A1C16";
    ctx.beginPath(); ctx.ellipse(ex, -52, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFFDF8";
    ctx.beginPath(); ctx.arc(ex + 2, -55, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#3A241A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, -67); ctx.quadraticCurveTo(2, -72, 9, -67);
  ctx.moveTo(22, -67); ctx.quadraticCurveTo(30, -72, 36, -67);
  ctx.moveTo(14, -24); ctx.quadraticCurveTo(22, -18, 30, -24);
  ctx.stroke();

  ctx.fillStyle = variant === "girl" ? "#5A3828" : "#684432";
  ctx.beginPath();
  ctx.moveTo(-44, -64); ctx.quadraticCurveTo(-18, -114, 44, -92);
  ctx.lineTo(50, -68); ctx.lineTo(28, -78); ctx.lineTo(8, -68); ctx.lineTo(-14, -78);
  ctx.closePath(); ctx.fill();
  if (variant === "girl") {
    ctx.fillStyle = "#FAF0D6";
    ctx.beginPath(); ctx.roundRect(14, -84, 18, 7, 3); ctx.fill();
  }
  drawBrassBrad(ctx, 0, 0, 5.5);
  ctx.restore();
  ctx.restore();
}

function drawMonumentalPopUpLotus(ctx, cx, cy, scale = 1, openP = 1, beat = 0) {
  const s = scale * (0.82 + EASE.outBack(clamp(openP, 0, 1)) * 0.20 + beat * 0.06);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  const layers = [
    { count: 9, r: 340, w: 96, col: "#B2221E", spread: 2.35 },
    { count: 7, r: 295, w: 88, col: "#D4362C", spread: 1.92 },
    { count: 5, r: 245, w: 78, col: "#EC4E3C", spread: 1.42 },
  ];
  for (const l of layers) {
    for (let i = 0; i < l.count; i++) {
      const u = l.count === 1 ? 0 : (i / (l.count - 1)) * 2 - 1;
      const ang = u * l.spread * 0.58 * clamp(0.78 + openP * 0.24, 0.78, 1.04);
      ctx.save();
      ctx.rotate(ang);
      ctx.shadowColor = "rgba(28, 10, 12, 0.38)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = "#FAF4E4";
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.bezierCurveTo(-l.w * 1.18, -l.r * 0.42, -l.w * 0.86, -l.r * 0.92, 0, -l.r * 1.06);
      ctx.bezierCurveTo(l.w * 0.86, -l.r * 0.92, l.w * 1.18, -l.r * 0.42, 0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = "transparent";

      const pGrad = ctx.createLinearGradient(0, -l.r, 0, 0);
      pGrad.addColorStop(0, "#F45C4A");
      pGrad.addColorStop(0.55, l.col);
      pGrad.addColorStop(1, "#841814");
      ctx.fillStyle = pGrad;
      ctx.strokeStyle = "#4A1814";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-l.w * 0.96, -l.r * 0.40, -l.w * 0.68, -l.r * 0.84, 0, -l.r * 0.94);
      ctx.bezierCurveTo(l.w * 0.68, -l.r * 0.84, l.w * 0.96, -l.r * 0.40, 0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 224, 184, 0.36)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -l.r * 0.78); ctx.stroke();
      ctx.restore();
    }
  }
  // Golden die-cut scalloped lotus heart
  ctx.fillStyle = "#FAF4E4";
  ctx.beginPath(); ctx.ellipse(0, -34, 86, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#F4BE52";
  ctx.strokeStyle = "#8C5218";
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(0, -34, 72, 42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTopDownVinylTurntable(ctx, W, H, tSec) {
  const wood = ctx.createLinearGradient(0, 0, W, H);
  wood.addColorStop(0, "#46352B");
  wood.addColorStop(0.5, "#36271F");
  wood.addColorStop(1, "#261B15");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, W, H);
  const cx = W * 0.44;
  const cy = H * 0.47;
  const r = Math.min(W, H) * 0.36;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.62)";
  ctx.shadowBlur = 32;
  ctx.fillStyle = "#8A847C";
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.03, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#111114";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  for (let gr = r * 0.42; gr < r * 0.96; gr += 7) {
    ctx.strokeStyle = gr % 21 === 0 ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.03)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tSec * 0.15);
  const sheen = ctx.createConicGradient(0, 0, 0);
  sheen.addColorStop(0, "rgba(255,255,255,0.12)");
  sheen.addColorStop(0.18, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.10)");
  sheen.addColorStop(0.68, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(255,255,255,0.12)");
  ctx.fillStyle = sheen;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill();

  const lr = r * 0.36;
  ctx.rotate(tSec * 0.9);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, lr, 0, Math.PI * 2); ctx.clip();
  const lg = ctx.createLinearGradient(-lr, -lr, lr, lr);
  lg.addColorStop(0, "#4A78B8"); lg.addColorStop(0.55, "#E8B458"); lg.addColorStop(1, "#D8624A");
  ctx.fillStyle = lg; ctx.fillRect(-lr, -lr, lr * 2, lr * 2);
  ctx.fillStyle = "#FBE2C0";
  ctx.beginPath(); ctx.arc(-lr * 0.24, -lr * 0.1, lr * 0.18, 0, Math.PI * 2); ctx.arc(lr * 0.24, -lr * 0.14, lr * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#E8A22E"; ctx.fillRect(-lr * 0.42, lr * 0.08, lr * 0.36, lr * 0.65);
  ctx.fillStyle = "#447864"; ctx.fillRect(lr * 0.06, lr * 0.04, lr * 0.36, lr * 0.68);
  ctx.restore();
  ctx.fillStyle = "#161414";
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const pivotX = cx + r * 1.18;
  const pivotY = cy - r * 0.66;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#B8B4AC"; ctx.beginPath(); ctx.arc(pivotX, pivotY, 36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2E2C28"; ctx.beginPath(); ctx.arc(pivotX, pivotY, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#DEDBD4"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(cx + r * 0.56, cy + r * 0.12); ctx.stroke();
  ctx.fillStyle = "#1D1B1A";
  ctx.save(); ctx.translate(cx + r * 0.52, cy + r * 0.16); ctx.rotate(0.74); ctx.fillRect(-10, -18, 22, 36); ctx.restore();
  ctx.restore();
  ctx.restore();
}

export function createPapercraftDioramaStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: "#3A2B20",
        accentColor: tokens.crimson || "#C8342A",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.06,
        carrier: "popup-bookmark",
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
      const step12 = boilStep(tSec, 12);
      const beat = kick?.impulse || 0;
      const heroBounds = [];
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      if (scene === "starlight-horizon") {
        // P0-2 & P1-6: Paint background BEFORE turntable world layer and report accurate vinyl hero bounds
        bgCtx.fillStyle = tokens.bgBase !== DEFAULT_META.tokens.bgBase ? tokens.bgBase : "#261B15";
        bgCtx.fillRect(0, 0, bw, bh);
        const vCx = W * 0.44;
        const vCy = H * (isPortrait ? 0.44 : 0.47);
        const vR = Math.min(W, H) * 0.34 * clamp(fScale, 0.78, 1.18);
        worldCtx.save();
        if (Math.abs(fScale - 1) > 0.01) {
          worldCtx.translate(vCx, vCy);
          worldCtx.scale(clamp(fScale, 0.78, 1.18), clamp(fScale, 0.78, 1.18));
          worldCtx.translate(-vCx, -vCy);
        }
        drawTopDownVinylTurntable(worldCtx, W, H, tSec);
        worldCtx.restore();
        heroBounds.push({
          id: "popup-vinyl",
          label: "俯视黑胶唱片",
          x: clamp(vCx - vR, 16, W - 40),
          y: clamp(vCy - vR, 16, H - 40),
          w: Math.min(W - 32, vR * 2),
          h: Math.min(H - 32, vR * 2),
        });
        return { heroBounds };
      }

      const sky = bgCtx.createLinearGradient(0, 0, 0, bh);
      sky.addColorStop(0, tokens.bgBase || "#241B3E");
      sky.addColorStop(0.55, "#4E3254");
      sky.addColorStop(1, "#6C4646");
      bgCtx.fillStyle = sky;
      bgCtx.fillRect(0, 0, bw, bh);
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      for (let i = 0; i < 6; i++) {
        const tx = overscan + W * (0.08 + i * 0.18);
        const ty = overscan + H * 0.56;
        bgCtx.fillStyle = "#2E4E44";
        bgCtx.strokeStyle = tokens.creamEdge || "#EFE6D0";
        bgCtx.lineWidth = 6 * u;
        bgCtx.beginPath();
        bgCtx.moveTo(tx, ty - 190 * u); bgCtx.lineTo(tx + 56 * u, ty + 30 * u); bgCtx.lineTo(tx - 56 * u, ty + 30 * u);
        bgCtx.closePath(); bgCtx.fill(); bgCtx.stroke();
      }
      bgCtx.fillStyle = "#48343E";
      bgCtx.fillRect(0, overscan + H * 0.52, bw, bh * 0.52);

      for (let i = 0; i < 6; i++) {
        const lx = overscan + W * (0.10 + i * 0.16);
        const ly = overscan + H * (0.18 + (i % 2) * 0.08) + Math.sin(tSec * 1.4 + i) * 10 * u;
        drawGlowingPaperLantern(bgCtx, lx, ly, (isPortrait ? 34 : 42) * u, tSec + i);
      }

      if (scene === "rooftop-dawn" || shot?.paletteMood === "climax") {
        const pScale = (isPortrait ? 1.38 : 1.82) * u * fScale;
        const px = W * (isPortrait ? 0.26 : 0.25);
        const py = H * (isPortrait ? 0.65 : 0.88);
        drawPopUpPuppet(worldCtx, px, py, {
          scale: pScale, variant: "girl", facing: 1, step12, highlightRim: true,
        });
        const lotusScale = (isPortrait ? 0.92 : 1.34) * u * fScale;
        drawMonumentalPopUpLotus(worldCtx, W * (isPortrait ? 0.56 : 0.58), H * (isPortrait ? 0.54 : 0.72), lotusScale, shotProgress, beat);
        const boxW = Math.min(W * 0.80, W * 0.68 * fScale);
        const boxH = Math.min(H * 0.62, H * 0.54 * fScale);
        heroBounds.push({
          id: "popup-lotus",
          label: "立体书纸偶与红莲",
          x: clamp(W * 0.50 - boxW * 0.5, 24, W - boxW - 24),
          y: clamp(H * 0.48 - boxH * 0.5, 24, geometry.safeZone.heroZone.bottom - boxH),
          w: boxW,
          h: boxH,
        });
      } else {
        const groundY = H * (isPortrait ? 0.63 : 0.80);
        const crowd = [
          [0.09, "#8A6C58", 0.92, false, "#527864"],
          [0.20, "#6E6478", 0.84, false, "#527864"],
          [0.41, "#8A7694", 0.96, true, "#54765C"],
          [0.52, "#767E96", 0.90, true, "#8A4C48"],
          [0.64, "#7C6668", 0.86, false, "#527864"],
          [0.77, "#6C6074", 0.88, true, "#586888"],
          [0.90, "#866858", 0.90, false, "#527864"],
        ];
        for (const [fx, col, sc, umb, uCol] of crowd) {
          drawPasserbyPuppet(worldCtx, W * fx, groundY - 14 * u, { scale: sc * (isPortrait ? 0.86 : 1.04) * u, coatCol: col, hasUmbrella: umb, umbCol: uCol });
        }

        const gx = W * (isPortrait ? 0.29 : 0.28);
        const bx = W * (isPortrait ? 0.69 : 0.60);
        const boyScale = (isPortrait ? 1.05 : 1.24) * u * fScale;
        const girlScale = (isPortrait ? 1.12 : 1.32) * u * fScale;
        drawPopUpPuppet(worldCtx, bx, groundY - 26 * u, { scale: boyScale, variant: "boy", facing: -1, step12, highlightRim: true });
        drawPopUpPuppet(worldCtx, gx, groundY + 4 * u, { scale: girlScale, variant: "girl", facing: 1, step12: step12 + 2, highlightRim: true });

        worldCtx.save();
        worldCtx.strokeStyle = tokens.crimson || "#E63E38";
        worldCtx.lineWidth = 4.5 * u;
        worldCtx.beginPath();
        worldCtx.moveTo(gx + 36 * u, groundY - 122 * u);
        worldCtx.quadraticCurveTo((gx + bx) * 0.5, groundY - 82 * u + Math.sin(tSec * 3) * 14 * u, bx - 36 * u, groundY - 138 * u);
        worldCtx.stroke();
        worldCtx.restore();

        const gw = 148 * girlScale;
        const gh = 278 * girlScale;
        heroBounds.push({
          id: "popup-girl",
          label: "立体纸偶主角",
          x: clamp(gx - gw * 0.5, 16, W - gw - 16),
          y: clamp(groundY - gh, 16, geometry.safeZone.heroZone.bottom - gh),
          w: gw,
          h: gh,
        });
      }

      // Out-of-focus foreground passersby silhouettes & drifting die-cut petals
      foreCtx.save();
      if (scene !== "rooftop-dawn") {
        foreCtx.fillStyle = "rgba(38, 44, 68, 0.86)";
        foreCtx.beginPath();
        foreCtx.arc(overscan + W * 0.86, overscan + H * 0.44, 78, 0, Math.PI * 2);
        foreCtx.roundRect(overscan + W * 0.86 - 94, overscan + H * 0.44 + 54, 188, H * 0.55, 44);
        foreCtx.fill();
      }
      for (let i = 0; i < 12; i++) {
        const px = ((rand(i * 43 + 7) * bw + tSec * 32) % bw);
        const py = ((rand(i * 79 + 19) * bh * 0.72 + tSec * 22) % (bh * 0.72));
        foreCtx.save();
        foreCtx.translate(px, py);
        foreCtx.rotate(tSec + i);
        foreCtx.fillStyle = "#FAF4E4";
        foreCtx.beginPath(); foreCtx.ellipse(0, 0, 15, 8.5, 0, 0, Math.PI * 2); foreCtx.fill();
        foreCtx.fillStyle = "#DC3C34";
        foreCtx.beginPath(); foreCtx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2); foreCtx.fill();
        foreCtx.restore();
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
