/**
 * Versecut v5.5 Ultra — Cinema-Grade Cross-Style Optical & Natural Media Transition Compositor
 *
 * Strict continuity & optical invariants:
 *   - At p = 0 (outgoingWeight = 1), EVERY transition renders prevCanvas at 100% opacity,
 *     scale = 1, zero holes, and zero stray decoration strokes -> < 1/255 diff vs outgoing last frame;
 *   - At p = 1 (outgoingWeight = 0), EVERY transition is 100% transparent -> zero pop into incoming shot;
 *   - Every decorative glow/shadow/highlight is strictly modulated by `env = Math.sin(clamp(p, 0, 1) * Math.PI)`;
 *   - `dissolve`/`mist` uses symmetric `alpha = 1 - EASE.inOutCubic(p)` so 50% reveal hits p = 0.5;
 *   - 100% deterministic (zero Math.random), full scratch-state reset on every call, FPS-agnostic, all aspects safe.
 */
import { clamp, EASE, lerp, rand } from "./motion.mjs";

let scratchCanvas = null;
let tinyCanvas = null;

function resetCtx2D(g, w, h) {
  if (typeof g.reset === "function") {
    g.reset();
    return;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.filter = "none";
  g.shadowColor = "transparent";
  g.shadowBlur = 0;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 0;
  g.fillStyle = "#000";
  g.strokeStyle = "#000";
  g.imageSmoothingEnabled = true;
  g.clearRect(0, 0, w, h);
}

function getScratch(w, h) {
  if (!scratchCanvas || scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas = document.createElement("canvas");
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  const g = scratchCanvas.getContext("2d");
  resetCtx2D(g, w, h);
  return { canvas: scratchCanvas, ctx: g };
}

function getTiny(tw, th) {
  if (!tinyCanvas || tinyCanvas.width !== tw || tinyCanvas.height !== th) {
    tinyCanvas = document.createElement("canvas");
    tinyCanvas.width = tw;
    tinyCanvas.height = th;
  }
  const g = tinyCanvas.getContext("2d");
  resetCtx2D(g, tw, th);
  return { canvas: tinyCanvas, ctx: g };
}

function drawZoomedOutgoing(ctx, prevCanvas, w, h, scale = 1, alpha = 1, dx = 0, dy = 0) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(w * 0.5 + dx, h * 0.5 + dy);
  ctx.scale(scale, scale);
  ctx.drawImage(prevCanvas, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

/**
 * 1. `light-leak`: 35mm cinema organic warm-amber & rose-gold light-leak wash.
 */
function renderLightLeak(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.10) / 0.80, 0, 1)), 0, 1);
  drawZoomedOutgoing(ctx, prevCanvas, w, h, 1 + u * 0.055, outAlpha);

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bigR = Math.max(w, h) * 0.88;

    const lx1 = lerp(-w * 0.15, w * 1.15, u);
    const ly1 = h * 0.36;
    const g1 = ctx.createRadialGradient(lx1, ly1, 0, lx1, ly1, bigR);
    g1.addColorStop(0, `rgba(255, 234, 184, ${(0.62 * env).toFixed(3)})`);
    g1.addColorStop(0.38, `rgba(248, 168, 96, ${(0.38 * env).toFixed(3)})`);
    g1.addColorStop(0.76, `rgba(220, 96, 84, ${(0.14 * env).toFixed(3)})`);
    g1.addColorStop(1, "rgba(220, 96, 84, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const lx2 = lerp(w * 1.12, w * 0.18, u);
    const ly2 = h * 0.68;
    const g2 = ctx.createRadialGradient(lx2, ly2, 0, lx2, ly2, bigR * 0.82);
    g2.addColorStop(0, `rgba(255, 212, 168, ${(0.44 * env).toFixed(3)})`);
    g2.addColorStop(0.5, `rgba(242, 146, 132, ${(0.20 * env).toFixed(3)})`);
    g2.addColorStop(1, "rgba(242, 146, 132, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 2. `snow-gust`: Poetic winter blizzard mist & layered depth-of-field snowflakes sweeping across cut.
 */
function renderSnowGust(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const feather = w * 0.42;
  const sweepX = lerp(-feather * 1.15, w + feather * 1.15, u);

  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const maskGrad = g.createLinearGradient(sweepX - feather, 0, sweepX + feather * 0.55, h * 0.25);
  maskGrad.addColorStop(0, "rgba(0,0,0,1)");
  maskGrad.addColorStop(0.65, "rgba(0,0,0,0.88)");
  maskGrad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = maskGrad;
  g.fillRect(0, 0, w, h);
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    const mistR = Math.max(w, h) * 0.58;
    const mg = ctx.createRadialGradient(sweepX, h * 0.48, 0, sweepX, h * 0.48, mistR);
    mg.addColorStop(0, `rgba(240, 248, 255, ${(0.56 * env).toFixed(3)})`);
    mg.addColorStop(0.52, `rgba(210, 232, 252, ${(0.28 * env).toFixed(3)})`);
    mg.addColorStop(1, "rgba(210, 232, 252, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i++) {
      const r0 = rand(seed + i * 29);
      const r1 = rand(seed + i * 53);
      const r2 = rand(seed + i * 71);
      const sx = sweepX + (r0 - 0.5) * w * 0.85;
      const sy = r1 * h + u * 65 * (0.4 + r2);
      const rad = 2.5 + r2 * 14;
      const fg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      fg.addColorStop(0, `rgba(255, 255, 255, ${(0.78 * env).toFixed(3)})`);
      fg.addColorStop(0.5, `rgba(232, 244, 255, ${(0.34 * env).toFixed(3)})`);
      fg.addColorStop(1, "rgba(232, 244, 255, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * 3. `watercolor-bloom`: Heavily feathered multi-center wet-paper watercolor dissolve.
 * Guarantees zero destination-out hole at p = 0 and smooth monotonic dissolve to 0 at p = 1.
 */
function renderWatercolorBloom(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const maxR = Math.hypot(w, h) * 0.78;

  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  if (u > 1e-4) {
    g.globalCompositeOperation = "destination-out";
    const centers = [
      [w * 0.50, h * 0.48, 1.08],
      [w * 0.28, h * 0.36, 0.90],
      [w * 0.74, h * 0.40, 0.94],
      [w * 0.38, h * 0.72, 0.88],
      [w * 0.68, h * 0.68, 0.88],
    ];
    for (let i = 0; i < centers.length; i++) {
      const [cx, cy, mult] = centers[i];
      const r = maxR * u * mult * 0.92;
      if (r < 0.5) continue;
      const rg = g.createRadialGradient(cx, cy, r * 0.16, cx, cy, r);
      rg.addColorStop(0, "rgba(0,0,0,1)");
      rg.addColorStop(0.58, "rgba(0,0,0,0.82)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glowR = Math.max(w, h) * 0.62;
    const wg = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, glowR);
    wg.addColorStop(0, `rgba(255, 246, 228, ${(0.32 * env).toFixed(3)})`);
    wg.addColorStop(0.55, `rgba(244, 212, 186, ${(0.14 * env).toFixed(3)})`);
    wg.addColorStop(1, "rgba(244, 212, 186, 0)");
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 4. `ink-sweep`: Ethereal Chinese ink-cloud wash sweeping diagonally + delicate drifting vermilion petals.
 */
function renderInkSweep(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const feather = w * 0.36;
  const sweepX = lerp(-feather * 1.15, w + feather * 1.15, u);

  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const mg = g.createLinearGradient(sweepX - feather, -h * 0.1, sweepX + feather * 0.55, h * 0.25);
  mg.addColorStop(0, "rgba(0,0,0,1)");
  mg.addColorStop(0.68, "rgba(0,0,0,0.84)");
  mg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = mg;
  g.fillRect(0, 0, w, h);
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    const puffs = [
      [sweepX - w * 0.04, h * 0.28, Math.min(w, h) * 0.48, 0.28],
      [sweepX + w * 0.03, h * 0.55, Math.min(w, h) * 0.56, 0.32],
      [sweepX - w * 0.02, h * 0.80, Math.min(w, h) * 0.44, 0.24],
    ];
    for (const [px, py, pr, a] of puffs) {
      const ig = ctx.createRadialGradient(px, py, 0, px, py, pr);
      ig.addColorStop(0, `rgba(28, 32, 38, ${(a * env).toFixed(3)})`);
      ig.addColorStop(0.55, `rgba(54, 60, 68, ${(a * 0.45 * env).toFixed(3)})`);
      ig.addColorStop(1, "rgba(54, 60, 68, 0)");
      ctx.fillStyle = ig;
      ctx.fillRect(0, 0, w, h);
    }

    for (let i = 0; i < 16; i++) {
      const py = rand(seed + i * 73) * h;
      const px = sweepX + (rand(seed + i * 37) - 0.5) * w * 0.34;
      const r = 3.5 + rand(seed + i * 59) * 6.5;
      ctx.fillStyle = `rgba(198, 48, 38, ${(0.76 * env).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.45, r * 0.62, rand(seed + i * 13) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * 5. `paper-tear`: Refined diagonal art-book page turn / soft-shadow lift reveal.
 * All curl/shadow accents scale with `env = sin(pi * p)` so p = 0 and p = 1 are strictly clean.
 */
function renderPaperTear(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const slant = w * 0.22;
  const shift = lerp(w + slant + 40, -40, u);

  if (env > 0.01) {
    ctx.save();
    const shGrad = ctx.createLinearGradient(shift - 12, 0, shift + 135, 38);
    shGrad.addColorStop(0, `rgba(18, 12, 8, ${(0.42 * env).toFixed(3)})`);
    shGrad.addColorStop(0.45, `rgba(18, 12, 8, ${(0.14 * env).toFixed(3)})`);
    shGrad.addColorStop(1, "rgba(18, 12, 8, 0)");
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(shift, -40);
    ctx.lineTo(shift + 145, -40);
    ctx.lineTo(shift - slant + 145, h + 40);
    ctx.lineTo(shift - slant, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, -40);
  ctx.lineTo(shift, -40);
  ctx.lineTo(shift - slant, h + 40);
  ctx.lineTo(-40, h + 40);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(prevCanvas, 0, 0, w, h);

  if (env > 0.01) {
    const curlW = Math.min(w, h) * 0.085 * env;
    const cg = ctx.createLinearGradient(shift - curlW, 0, shift + 4, 18);
    cg.addColorStop(0, "rgba(250, 244, 232, 0)");
    cg.addColorStop(0.65, `rgba(252, 246, 234, ${(0.72 * env).toFixed(3)})`);
    cg.addColorStop(1, `rgba(232, 220, 198, ${(0.92 * env).toFixed(3)})`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(shift - curlW, -40);
    ctx.lineTo(shift + 6, -40);
    ctx.lineTo(shift - slant + 6, h + 40);
    ctx.lineTo(shift - slant - curlW, h + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 6. `popup-fold`: Cinema focus zoom-through push dissolve.
 */
function renderPopupFold(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const scale = 1 + u * 0.10;
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.08) / 0.84, 0, 1)), 0, 1);

  ctx.save();
  if (outAlpha > 0.002) {
    const blurPx = (u * 10).toFixed(1);
    ctx.filter = u > 0.05 ? `blur(${blurPx}px)` : "none";
    drawZoomedOutgoing(ctx, prevCanvas, w, h, scale, outAlpha);
    ctx.filter = "none";
  }
  if (env > 0.01) {
    ctx.globalCompositeOperation = "screen";
    const rg = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.48, Math.max(w, h) * 0.65);
    rg.addColorStop(0, `rgba(255, 242, 214, ${(0.28 * env).toFixed(3)})`);
    rg.addColorStop(1, "rgba(255, 242, 214, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/**
 * 7. `pixel-mosaic`: Clean, brief retro resolution resample + soft cyan-gold optical dissolve.
 */
function renderPixelMosaic(ctx, prevCanvas, w, h, p) {
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.10) / 0.80, 0, 1)), 0, 1);

  if (outAlpha > 0.002) {
    const factor = Math.max(1, Math.round(1 + env * 18));
    if (factor <= 1) {
      drawZoomedOutgoing(ctx, prevCanvas, w, h, 1, outAlpha);
    } else {
      const tw = Math.max(32, Math.round(w / factor));
      const th = Math.max(18, Math.round(h / factor));
      const { canvas: tc, ctx: tg } = getTiny(tw, th);
      tg.imageSmoothingEnabled = true;
      tg.drawImage(prevCanvas, 0, 0, tw, th);

      ctx.save();
      ctx.globalAlpha = outAlpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tc, 0, 0, w, h);
      ctx.restore();
    }
  }

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.48, Math.max(w, h) * 0.6);
    g.addColorStop(0, `rgba(176, 224, 255, ${(0.24 * env).toFixed(3)})`);
    g.addColorStop(1, "rgba(176, 224, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 8. `riso-roller`: Restrained indie-zine chromatic slip + feathered cross-sweep dissolve.
 */
function renderRisoRoller(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const slip = env * Math.min(w, h) * 0.016;
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.10) / 0.80, 0, 1)), 0, 1);

  if (outAlpha > 0.002) {
    drawZoomedOutgoing(ctx, prevCanvas, w, h, 1 + u * 0.035, outAlpha, -slip * 0.6, 0);
    if (env > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(outAlpha * env * 0.28, 0, 0.28);
      ctx.drawImage(prevCanvas, slip, -slip * 0.35, w, h);
      ctx.restore();
    }
  }

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sweepX = lerp(-w * 0.2, w * 1.2, u);
    const rg = ctx.createRadialGradient(sweepX, h * 0.5, 0, sweepX, h * 0.5, Math.max(w, h) * 0.55);
    rg.addColorStop(0, `rgba(255, 118, 162, ${(0.28 * env).toFixed(3)})`);
    rg.addColorStop(0.55, `rgba(104, 146, 255, ${(0.16 * env).toFixed(3)})`);
    rg.addColorStop(1, "rgba(104, 146, 255, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 9. `shadow-curtain`: Warm backlit theater-lamp amber swell breathing gracefully across the cut.
 */
function renderShadowCurtain(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.10) / 0.80, 0, 1)), 0, 1);
  drawZoomedOutgoing(ctx, prevCanvas, w, h, 1 + u * 0.04, outAlpha);

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const r = Math.max(w, h) * 0.72;
    const lg = ctx.createRadialGradient(w * 0.5, h * 0.44, 0, w * 0.5, h * 0.44, r);
    lg.addColorStop(0, `rgba(255, 224, 152, ${(0.48 * env).toFixed(3)})`);
    lg.addColorStop(0.52, `rgba(218, 148, 72, ${(0.22 * env).toFixed(3)})`);
    lg.addColorStop(1, "rgba(218, 148, 72, 0)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 10. `iris-wipe`: 35mm vintage cinema heavily-feathered warm-sepia aperture breathe.
 */
function renderIrisWipe(ctx, prevCanvas, w, h, p) {
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const outAlpha = clamp(1 - EASE.inOutCubic(clamp((p - 0.12) / 0.76, 0, 1)), 0, 1);
  drawZoomedOutgoing(ctx, prevCanvas, w, h, 1 + p * 0.04, outAlpha);

  if (env > 0.01) {
    ctx.save();
    const maxR = Math.hypot(w * 0.5, h * 0.5) * 1.15;
    const innerR = lerp(maxR * 0.72, Math.min(w, h) * 0.24, env);
    const outerR = lerp(maxR * 1.25, Math.min(w, h) * 0.62, env);
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.47, innerR, w * 0.5, h * 0.47, outerR);
    vg.addColorStop(0, "rgba(24, 18, 12, 0)");
    vg.addColorStop(0.62, `rgba(24, 18, 12, ${(0.48 * env).toFixed(3)})`);
    vg.addColorStop(1, `rgba(18, 13, 9, ${(0.82 * env).toFixed(3)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * 11. `baren-wipe`: Wide feathered warm-washi horizontal light-wave dissolve.
 */
function renderBarenWipe(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const feather = w * 0.34;
  const sweepX = lerp(-feather * 1.15, w + feather * 1.15, u);

  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const mg = g.createLinearGradient(sweepX - feather, 0, sweepX + feather * 0.6, 0);
  mg.addColorStop(0, "rgba(0,0,0,1)");
  mg.addColorStop(0.65, "rgba(0,0,0,0.85)");
  mg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = mg;
  g.fillRect(0, 0, w, h);
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sheen = ctx.createLinearGradient(sweepX - feather * 0.85, 0, sweepX + feather * 0.85, 0);
    sheen.addColorStop(0, "rgba(242, 212, 152, 0)");
    sheen.addColorStop(0.5, `rgba(242, 212, 152, ${(0.32 * env).toFixed(3)})`);
    sheen.addColorStop(1, "rgba(242, 212, 152, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export const SUPPORTED_TRANSITIONS = [
  "cut",
  "dissolve",
  "mist",
  "light-leak",
  "snow-gust",
  "pixel-mosaic",
  "paper-tear",
  "ink-sweep",
  "watercolor-bloom",
  "shadow-curtain",
  "popup-fold",
  "riso-roller",
  "iris-wipe",
  "baren-wipe",
];

/**
 * Draws the outgoing style (`prevCanvas`) transitioning into the live incoming stage underneath.
 * `outgoingWeight` is in [0, 1]: 1 = start of transition (100% outgoing), 0 = finished (100% incoming).
 */
export function renderCrossStyleTransition(ctx, prevCanvas, {
  width,
  height,
  outgoingWeight = 0,
  type = "dissolve",
  seed = 101,
} = {}) {
  const w = width;
  const h = height;
  resetCtx2D(ctx, w, h);

  const ow = clamp(outgoingWeight, 0, 1);
  const p = clamp(1 - ow, 0, 1);
  if (ow <= 0.002 || p >= 0.998) return;

  // Strict C0 continuity at p = 0: render outgoing frame cleanly with zero leaks or pop
  if (p <= 1e-4) {
    ctx.drawImage(prevCanvas, 0, 0, w, h);
    return;
  }

  switch (type) {
    case "light-leak":
      renderLightLeak(ctx, prevCanvas, w, h, p);
      break;
    case "snow-gust":
      renderSnowGust(ctx, prevCanvas, w, h, p, seed);
      break;
    case "paper-tear":
      renderPaperTear(ctx, prevCanvas, w, h, p);
      break;
    case "pixel-mosaic":
      renderPixelMosaic(ctx, prevCanvas, w, h, p);
      break;
    case "ink-sweep":
      renderInkSweep(ctx, prevCanvas, w, h, p, seed);
      break;
    case "watercolor-bloom":
      renderWatercolorBloom(ctx, prevCanvas, w, h, p);
      break;
    case "shadow-curtain":
      renderShadowCurtain(ctx, prevCanvas, w, h, p);
      break;
    case "popup-fold":
      renderPopupFold(ctx, prevCanvas, w, h, p);
      break;
    case "riso-roller":
      renderRisoRoller(ctx, prevCanvas, w, h, p);
      break;
    case "iris-wipe":
      renderIrisWipe(ctx, prevCanvas, w, h, p);
      break;
    case "baren-wipe":
      renderBarenWipe(ctx, prevCanvas, w, h, p);
      break;
    case "dissolve":
    case "mist":
    default: {
      // Symmetric cinema crossfade: alpha(0) = 1.0, alpha(0.5) = 0.5, alpha(1) = 0.0
      const u = EASE.inOutCubic(p);
      const env = Math.sin(p * Math.PI);
      const alpha = clamp(1 - u, 0, 1);
      drawZoomedOutgoing(ctx, prevCanvas, w, h, 1 + u * 0.04, alpha);
      if (env > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.48, Math.max(w, h) * 0.65);
        g.addColorStop(0, `rgba(255, 248, 236, ${(0.18 * env).toFixed(3)})`);
        g.addColorStop(1, "rgba(255, 248, 236, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      break;
    }
  }
}
