/**
 * Versecut v5.5 Ultra — Artisanal Style-Signature Physical Media Transition Compositor
 *
 * Every transition renders an unmistakable, medium-authentic physical cut tailored to its craft:
 *   - `pixel-mosaic`     : Diagonal 4x4 Bayer ordered pixel-tile flip & retro RPG spark reveal
 *   - `paper-tear`       : Deckled jagged poster rip with thick white-pulp fiber edge, curl flap & confetti scraps
 *   - `ink-sweep`        : Sweeping curved wolf-hair calligraphic brush with 14 dry-brush flying-white bristles & vermilion petals
 *   - `shadow-curtain`   : Backlit linen shadow-puppet theater sweep with carved cloud valance, dyed-oxhide motif & bamboo rods
 *   - `popup-fold`       : True 2.5D bi-fold pop-up cardstock spread opening from spine with bevel edges, brass brads & box shadow
 *   - `riso-roller`      : Staggered Indigo / Fluorescent Pink / Yellow halftone ink drums with chromatic slip & registration marks
 *   - `watercolor-bloom` : Multi-lobed organic wet-paper pigment blooms with capillary backrun rings (+ kinetic line for one-line)
 *   - `iris-wipe`        : Authentic 1930s silent-film circular iris-out / iris-in with warm sepia rim, film scratches & sprockets
 *   - `baren-wipe`       : Ukiyo-e Edo gold-rimmed cloud-scallop wipe with woodblock registration rim & concentric baren pressure rings
 *   - `light-leak`       : Starlight 35mm anamorphic horizontal lens streaks, twin-tail comet & warm amber film burn wipe
 *   - `snow-gust`        : Wind-sheared snow ribbons, crisp 6-point hexagonal snow crystals & layered winter mist sweep
 *
 * Strict continuity & determinism invariants:
 *   - At p = 0 (outgoingWeight = 1), EVERY transition issues a single pure drawImage(prevCanvas) (C0 exact);
 *   - At p = 1 (outgoingWeight = 0), EVERY transition is 100% transparent (zero pop/residue);
 *   - `dissolve`/`mist` preserves exact symmetric alpha = 1 - EASE.inOutCubic(p) (0.5 at p = 0.5);
 *   - 100% deterministic (zero Math.random), full scratch reset on every call, FPS-agnostic, all aspects safe.
 */
import { clamp, EASE, lerp, rand } from "./motion.mjs";

let scratchCanvas = null;

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function resetCtx2D(g, w, h) {
  // Never call g.reset(): in Chromium it discards the CanvasResourceProvider and can shift
  // GPU/CPU resampling rounding between consecutive identical draws.
  for (let i = 0; i < 8; i++) g.restore();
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
  g.lineWidth = 1;
  g.lineCap = "butt";
  g.lineJoin = "miter";
  g.setLineDash?.([]);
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

function parseHexRgb(color, fallback = [217, 119, 87]) {
  if (typeof color !== "string") return fallback;
  const s = color.trim();
  const m6 = /^#([0-9a-f]{6})$/i.exec(s);
  if (m6) {
    const n = parseInt(m6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (m3) {
    const h = m3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  return fallback;
}

function rgba(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;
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
 * 1. `pixel-mosaic` (Pixel Game RPG):
 * Diagonal 4x4 Bayer ordered pixel-tile flip & crunch with crisp cyan/gold pixel borders and spark blocks.
 */
function renderPixelMosaic(ctx, prevCanvas, w, h, p, seed, meta) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const cols = w >= h ? 24 : 14;
  const cell = Math.ceil(w / cols);
  const rows = Math.ceil(h / cell);
  const samplePerCell = 3;

  const accentRgb = parseHexRgb(meta?.toTokens?.accent, [255, 220, 102]);
  const hiGold = `rgb(${Math.min(255, accentRgb[0] + 40)},${Math.min(255, accentRgb[1] + 40)},${Math.min(255, accentRgb[2] + 20)})`;
  const hiCyan = "#66E8FF";
  const pxUnit = Math.max(2, Math.round(cell / 14));

  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const diag = (c / Math.max(1, cols - 1)) * 0.68 + (r / Math.max(1, rows - 1)) * 0.32;
      const bayer = BAYER4[(r & 3) * 4 + (c & 3)] / 16;
      const threshold = diag * 0.58 + bayer * 0.24;
      const cellP = clamp((u * 1.24 - threshold) / 0.26, 0, 1);

      const x = c * cell;
      const y = r * cell;
      const cw = Math.min(cell, w - x);
      const ch = Math.min(cell, h - y);

      if (cellP <= 0.001) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(prevCanvas, x, y, cw, ch, x, y, cw, ch);
      } else if (cellP < 0.995) {
        // Quantized 6-step retro pixel flip & shrink
        const q = Math.floor(cellP * 7) / 7;
        const flipScaleX = Math.max(0.08, Math.abs(Math.cos(q * Math.PI * 0.5)));
        const shrinkY = Math.max(0.18, 1 - q * 0.62);
        const dw = Math.max(pxUnit * 2, Math.round((cw * flipScaleX) / pxUnit) * pxUnit);
        const dh = Math.max(pxUnit * 2, Math.round((ch * shrinkY) / pxUnit) * pxUnit);
        const dx = Math.round((x + (cw - dw) * 0.5) / pxUnit) * pxUnit;
        const dy = Math.round((y + (ch - dh) * 0.5) / pxUnit) * pxUnit;

        // Crisp 3x3 integer-pixel point-sampled mosaic directly from prevCanvas (zero tinyCanvas GPU/CPU drift)
        ctx.imageSmoothingEnabled = false;
        for (let sy = 0; sy < samplePerCell; sy++) {
          const srcY = Math.min(h - 1, Math.floor(y + ((sy + 0.5) / samplePerCell) * ch));
          const subY0 = dy + Math.round((sy / samplePerCell) * dh);
          const subY1 = dy + Math.round(((sy + 1) / samplePerCell) * dh);
          const subH = subY1 - subY0;
          if (subH <= 0) continue;
          for (let sx = 0; sx < samplePerCell; sx++) {
            const srcX = Math.min(w - 1, Math.floor(x + ((sx + 0.5) / samplePerCell) * cw));
            const subX0 = dx + Math.round((sx / samplePerCell) * dw);
            const subX1 = dx + Math.round(((sx + 1) / samplePerCell) * dw);
            const subW = subX1 - subX0;
            if (subW <= 0) continue;
            ctx.drawImage(prevCanvas, srcX, srcY, 1, 1, subX0, subY0, subW, subH);
          }
        }

        // Hard-edged retro tile highlight frame + RPG scan gleam (pure 16-bit opaque rim)
        if (cellP >= 0.14 && cellP <= 0.88) {
          ctx.fillStyle = (c + r) % 2 === 0 ? hiGold : hiCyan;
          ctx.fillRect(dx, dy, dw, pxUnit);
          ctx.fillRect(dx, dy + dh - pxUnit, dw, pxUnit);
          ctx.fillRect(dx, dy, pxUnit, dh);
          ctx.fillRect(dx + dw - pxUnit, dy, pxUnit, dh);
        }
      } else if (env > 0.05) {
        // Just-vanished wavefront emits pure opaque 8-bit square pixel sparks shrinking in crisp pixel steps
        const post = (u * 1.24 - threshold - 0.26) / 0.16;
        if (post > 0 && post < 0.85 && rand(seed + r * 97 + c * 31) > 0.58) {
          const stepScale = post < 0.35 ? 3 : post < 0.62 ? 2 : 1;
          const spSize = pxUnit * stepScale;
          const spX = Math.round((x + cw * (0.2 + 0.6 * rand(seed + c * 41 + r)) + post * cell * 0.45) / pxUnit) * pxUnit;
          const spY = Math.round((y + ch * (0.2 + 0.6 * rand(seed + r * 67 + c)) - post * cell * 0.35) / pxUnit) * pxUnit;
          ctx.fillStyle = (c + r) % 3 === 0 ? "#FFF9D2" : (c + r) % 2 === 0 ? hiGold : hiCyan;
          ctx.fillRect(spX, spY, spSize, spSize);
          // Classic pixel plus-sparkle on hero sparks
          if ((c + r) % 5 === 0 && stepScale >= 2) {
            ctx.fillRect(spX - spSize, spY, spSize, spSize);
            ctx.fillRect(spX + spSize, spY, spSize, spSize);
            ctx.fillRect(spX, spY - spSize, spSize, spSize);
            ctx.fillRect(spX, spY + spSize, spSize, spSize);
          }
        }
      }
    }
  }
  ctx.restore();
}

/**
 * 2. `paper-tear` (Cutout Collage Picture Book):
 * Authentic hand-torn deckled jagged seam with thick white paper-pulp edge, kraft backing curl,
 * cast paper drop shadow, and fluttering torn scraps.
 */
function buildTearPoints(w, h, shift, slant, seed, env, steps = 76) {
  const amp = Math.min(w, h) * 0.022 * Math.max(0.25, env);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = lerp(-40, h + 40, t);
    const baseX = shift - slant * t;
    // Layered macro wave + sharp hand-tear teeth + micro paper-fiber jag
    const macro = Math.sin(t * Math.PI * 5.2 + seed * 0.07) * amp * 0.65;
    const tooth = (rand(seed + i * 29) - 0.5) * amp * 1.15;
    const fiber = (rand(seed + i * 71 + 7) - 0.5) * amp * 0.42;
    const pulpW = (11 + rand(seed + i * 43) * 16) * (0.55 + 0.55 * env) * (Math.min(w, h) / 1080);
    pts.push({ x: baseX + macro + tooth + fiber, y, pulpW });
  }
  return pts;
}

function renderPaperTear(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const slant = w * 0.24;
  const margin = Math.max(140, w * 0.12);
  const shift = lerp(w + slant + margin, -margin, u);
  const pts = buildTearPoints(w, h, shift, slant, seed, env, 76);

  // 1. Multi-layered soft cast shadow under the lifted torn poster onto the incoming scene
  if (env > 0.01) {
    ctx.save();
    for (const [offX, offY, a] of [[18, 12, 0.24], [38, 24, 0.14], [64, 38, 0.07]]) {
      ctx.fillStyle = `rgba(22, 15, 10, ${(a * env).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-60, -40);
      for (const pt of pts) ctx.lineTo(pt.x + pt.pulpW + offX * env, pt.y + offY * env);
      ctx.lineTo(-60, h + 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Thick deckled white paper-pulp core extending slightly past the printed ink cut
  if (env > 0.01) {
    ctx.save();
    // Outer fibrous warm-white cotton pulp edge
    ctx.fillStyle = "#FAF4E6";
    ctx.beginPath();
    ctx.moveTo(-60, -40);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const jag = (rand(seed + i * 97 + 3) - 0.35) * pt.pulpW * 0.55;
      ctx.lineTo(pt.x + pt.pulpW + jag, pt.y);
    }
    ctx.lineTo(-60, h + 40);
    ctx.closePath();
    ctx.fill();

    // Inner bevelled kraft/recycled paper fiber layer (shows multi-ply thickness)
    ctx.fillStyle = "#E6D7BC";
    ctx.beginPath();
    ctx.moveTo(-60, -40);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      ctx.lineTo(pt.x + pt.pulpW * 0.42, pt.y);
    }
    ctx.lineTo(-60, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Outgoing picture cleanly clipped inside the jagged torn edge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-60, -40);
  for (const pt of pts) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(-60, h + 40);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(prevCanvas, 0, 0, w, h);

  // Subtle folded curl highlight & crease shading right beside the tear lip
  if (env > 0.01) {
    const curlW = Math.min(w, h) * 0.062 * env;
    const cg = ctx.createLinearGradient(shift - curlW * 1.4, 0, shift + 16, 26);
    cg.addColorStop(0, "rgba(25, 18, 12, 0)");
    cg.addColorStop(0.55, `rgba(25, 18, 12, ${(0.18 * env).toFixed(3)})`);
    cg.addColorStop(0.84, `rgba(255, 250, 238, ${(0.45 * env).toFixed(3)})`);
    cg.addColorStop(1, `rgba(250, 244, 230, ${(0.82 * env).toFixed(3)})`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(pts[0].x - curlW, -40);
    for (const pt of pts) ctx.lineTo(pt.x + 8, pt.y);
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x - curlW, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 4. Fine protruding paper-pulp whiskers + fluttering torn paper scraps & tape strip
  if (env > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(250, 244, 232, ${(0.88 * env).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0018);
    ctx.lineCap = "round";
    for (let i = 2; i < pts.length - 2; i += 2) {
      const pt = pts[i];
      const len = (5 + rand(seed + i * 113) * 14) * env;
      const ang = (rand(seed + i * 131) - 0.5) * 0.85;
      ctx.beginPath();
      ctx.moveTo(pt.x + pt.pulpW * 0.7, pt.y);
      ctx.lineTo(pt.x + pt.pulpW * 0.7 + Math.cos(ang) * len, pt.y + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Torn paper confetti scraps detaching along the rip line
    const scrapColors = ["#FAF4E6", "#F2DC9B", "#E8846B", "#D8C5A5", "#FAF4E6", "#88B6C8"];
    for (let i = 0; i < 9; i++) {
      const idx = Math.floor(rand(seed + i * 61) * (pts.length - 10)) + 5;
      const pt = pts[idx];
      const drift = (26 + rand(seed + i * 83) * 110) * env;
      const sx = pt.x + pt.pulpW + drift;
      const sy = pt.y + (rand(seed + i * 47) - 0.5) * 60 * env;
      const sw = (14 + rand(seed + i * 37) * 26) * (Math.min(w, h) / 1080);
      const sh = sw * (0.55 + rand(seed + i * 23) * 0.55);
      const rot = (rand(seed + i * 19) - 0.5) * 2.2 + u * 1.4;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.globalAlpha = clamp(env * 0.94, 0, 1);
      // Drop shadow
      ctx.fillStyle = "rgba(18,12,8,0.28)";
      ctx.fillRect(-sw * 0.5 + 4, -sh * 0.5 + 5, sw, sh);
      // White deckled backing
      ctx.fillStyle = "#FAF4E6";
      ctx.beginPath();
      ctx.moveTo(-sw * 0.55, -sh * 0.45);
      ctx.lineTo(sw * 0.48, -sh * 0.56);
      ctx.lineTo(sw * 0.58, sh * 0.42);
      ctx.lineTo(-sw * 0.46, sh * 0.54);
      ctx.closePath();
      ctx.fill();
      // Colored print face inside scrap
      ctx.fillStyle = scrapColors[i % scrapColors.length];
      ctx.fillRect(-sw * 0.36, -sh * 0.34, sw * 0.72, sh * 0.68);
      ctx.restore();
    }
    ctx.restore();
  }
}

/**
 * 3. `ink-sweep` (Chinese Ink & Vermilion):
 * Sweeping curved calligraphic wolf-hair brush with 14 dry-brush flying-white (飞白) bristle ribbons,
 * wet Xuan ink bleed edge, flying ink splatters, and drifting vermilion petals.
 */
function renderInkSweep(ctx, prevCanvas, w, h, p, seed, meta) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const bandW = w * 0.24;
  const sweepX = lerp(-bandW * 1.25, w + bandW * 1.25, u);

  // Curved calligraphic spine across vertical axis
  const curveX = (yNorm) =>
    sweepX + Math.sin(yNorm * Math.PI) * w * 0.085 - (yNorm - 0.5) * w * 0.14;

  // 1. Cut outgoing picture along a dry-brush bristle-notched curved edge
  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";

  // Solid cleared wake behind the brush spine with organic bristle teeth
  const segs = 48;
  g.fillStyle = "rgba(0,0,0,1)";
  g.beginPath();
  g.moveTo(-w * 0.3, -40);
  for (let i = 0; i <= segs; i++) {
    const yn = i / segs;
    const bristleJag = (rand(seed + i * 31) - 0.5) * bandW * 0.42 * env;
    g.lineTo(curveX(yn) + bristleJag, lerp(-40, h + 40, yn));
  }
  g.lineTo(-w * 0.3, h + 40);
  g.closePath();
  g.fill();

  // Soft wet Xuan-paper ink-bleed feather along the curved front
  for (let i = 0; i < 9; i++) {
    const yn = (i + 0.5) / 9;
    const bx = curveX(yn);
    const by = yn * h;
    const rad = bandW * (0.34 + rand(seed + i * 47) * 0.24);
    const rg = g.createRadialGradient(bx - rad * 0.2, by, rad * 0.08, bx, by, rad);
    rg.addColorStop(0, "rgba(0,0,0,0.92)");
    rg.addColorStop(0.55, "rgba(0,0,0,0.45)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.beginPath();
    g.arc(bx, by, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  // 2. Calligraphic five-tone ink sweep + flying-white (飞白) dry-brush bristles + splatters + vermilion petals
  if (env > 0.01) {
    ctx.save();
    // Wet dilute-ink atmospheric mist wash (淡墨晕染)
    for (let i = 0; i < 6; i++) {
      const yn = (i + 0.4) / 6;
      const px = curveX(yn) + (rand(seed + i * 19) - 0.5) * bandW * 0.28;
      const py = yn * h;
      const pr = Math.min(w, h) * (0.28 + rand(seed + i * 23) * 0.16);
      const ig = ctx.createRadialGradient(px, py, 0, px, py, pr);
      ig.addColorStop(0, `rgba(24, 28, 34, ${(0.34 * env).toFixed(3)})`);
      ig.addColorStop(0.5, `rgba(52, 58, 66, ${(0.16 * env).toFixed(3)})`);
      ig.addColorStop(1, "rgba(52, 58, 66, 0)");
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 14 calligraphic dry-brush flying-white (飞白) ribbons with bold brush-belly vs fine dry-bristle contrast
    ctx.lineCap = "round";
    for (let b = 0; b < 14; b++) {
      const frac = (b - 6.5) / 6.5;
      const spread = (frac * 0.85 + (rand(seed + b * 13) - 0.5) * 0.35) * bandW * 0.48;
      const yStart = -24 + rand(seed + b * 41) * h * 0.14;
      const yEnd = h + 24 - rand(seed + b * 53) * h * 0.14;
      const isBelly = b === 5 || b === 6 || b === 8;
      const tone = isBelly ? [16, 18, 22] : b % 3 === 0 ? [28, 32, 38] : [64, 70, 78];
      const baseAlpha = (isBelly ? 0.84 : b % 3 === 0 ? 0.58 : 0.36) * env;
      const lw = (isBelly ? 18 + rand(seed + b * 67) * 16 : 2.2 + rand(seed + b * 67) * 8.5) * unit * (0.45 + 0.55 * env);

      ctx.strokeStyle = rgba(tone, baseAlpha);
      ctx.lineWidth = lw;
      if (!isBelly && b % 2 === 1) {
        ctx.setLineDash([55 * unit + rand(seed + b * 17) * 110 * unit, 14 * unit + rand(seed + b * 29) * 34 * unit]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      const pts = [];
      for (let s = 0; s <= 14; s++) {
        const yn = lerp(yStart / h, yEnd / h, s / 14);
        const swell = Math.sin(yn * Math.PI * (2.2 + (b % 3) * 0.7) + b * 1.4) * (14 + (b % 4) * 5) * unit;
        pts.push([curveX(yn) + spread + swell, yn * h]);
      }
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length - 1; s++) {
        const mx = (pts[s][0] + pts[s + 1][0]) * 0.5;
        const my = (pts[s][1] + pts[s + 1][1]) * 0.5;
        ctx.quadraticCurveTo(pts[s][0], pts[s][1], mx, my);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Crisp thrown ink splatter droplets (飞墨点)
    for (let i = 0; i < 26; i++) {
      const yn = rand(seed + i * 79);
      const dx = (rand(seed + i * 37) - 0.45) * bandW * 1.15;
      const sx = curveX(yn) + dx;
      const sy = yn * h;
      const rad = (1.6 + rand(seed + i * 59) * 6.5) * unit * env;
      ctx.fillStyle = `rgba(22, 25, 30, ${(0.72 * env * (0.5 + 0.5 * rand(seed + i * 11))).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rad * 1.35, rad * 0.85, rand(seed + i * 17) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vermilion seal-red drifting petals (朱砂落瓣)
    const vermRgb = parseHexRgb(meta?.toTokens?.accent, [202, 46, 36]);
    for (let i = 0; i < 16; i++) {
      const yn = rand(seed + i * 73);
      const px = curveX(yn) + (rand(seed + i * 43) - 0.4) * bandW * 1.05;
      const py = yn * h + (u - 0.5) * 45 * unit;
      const r = (4.2 + rand(seed + i * 61) * 7.5) * unit;
      ctx.fillStyle = rgba(vermRgb, 0.82 * env);
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.55, r * 0.65, rand(seed + i * 13) * Math.PI + u * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * 4. `shadow-curtain` (Chinese Shadow Puppet Theater):
 * Warm backlit oil-lamp linen screen swell + sweeping diagonal carved shadow curtain +
 * authentic asymmetric dyed-oxhide phoenix-wing & ruyi cloud silhouettes with knife-carved light filigree
 * and trembling bamboo control rods.
 */
function renderShadowCurtain(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const curtainW = w * 0.28;
  const leadX = lerp(-curtainW * 1.25, w + curtainW * 1.25, u);

  // 1. Cut outgoing frame behind a gracefully curved backlit theater curtain edge (skip 8MB copy once fully cleared)
  if (leadX - curtainW * 0.72 < w) {
    const { canvas: sc, ctx: g } = getScratch(w, h);
    g.save();
    g.drawImage(prevCanvas, 0, 0, w, h);
    g.globalCompositeOperation = "destination-out";
    const mg = g.createLinearGradient(leadX - curtainW * 0.72, -h * 0.1, leadX + curtainW * 0.30, h * 0.15);
    mg.addColorStop(0, "rgba(0,0,0,1)");
    mg.addColorStop(0.68, "rgba(0,0,0,0.95)");
    mg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = mg;
    g.fillRect(0, 0, w, h);
    g.restore();
    ctx.drawImage(sc, 0, 0, w, h);
  }

  if (env > 0.01) {
    ctx.save();
    // 2. Warm backlit oil-lamp amber halo illuminating the white linen screen
    ctx.globalCompositeOperation = "screen";
    const lampR = Math.max(w, h) * 0.62;
    const lg = ctx.createRadialGradient(leadX + curtainW * 0.14, h * 0.45, 0, leadX + curtainW * 0.14, h * 0.45, lampR);
    lg.addColorStop(0, `rgba(255, 224, 150, ${(0.58 * env).toFixed(3)})`);
    lg.addColorStop(0.42, `rgba(228, 152, 66, ${(0.28 * env).toFixed(3)})`);
    lg.addColorStop(1, "rgba(228, 152, 66, 0)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);

    // Subtle linen weave texture visible inside the lamp wash
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = `rgba(255, 240, 206, ${(0.075 * env).toFixed(3)})`;
    ctx.lineWidth = 1;
    const weaveStep = Math.max(12, Math.round(16 * unit));
    for (let wx = Math.max(0, Math.floor((leadX - curtainW) / weaveStep) * weaveStep); wx <= Math.min(w, leadX + curtainW * 0.9); wx += weaveStep) {
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx, h);
      ctx.stroke();
    }

    // 3. Soft giant theater penumbra sweeping diagonally like a puppet lifted close to the back lamp
    const sweepGrad = ctx.createLinearGradient(leadX - curtainW * 0.72, 0, leadX + curtainW * 0.56, 0);
    sweepGrad.addColorStop(0, "rgba(24, 14, 9, 0)");
    sweepGrad.addColorStop(0.32, `rgba(28, 16, 10, ${(0.44 * env).toFixed(3)})`);
    sweepGrad.addColorStop(0.54, `rgba(22, 12, 8, ${(0.76 * env).toFixed(3)})`);
    sweepGrad.addColorStop(0.76, `rgba(34, 20, 12, ${(0.28 * env).toFixed(3)})`);
    sweepGrad.addColorStop(1, "rgba(34, 20, 12, 0)");
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(leadX - curtainW * 0.72, -20);
    ctx.quadraticCurveTo(leadX + curtainW * 0.65, h * 0.35, leadX + curtainW * 0.42, h + 20);
    ctx.lineTo(leadX - curtainW * 0.85, h + 20);
    ctx.quadraticCurveTo(leadX - curtainW * 0.45, h * 0.5, leadX - curtainW * 0.72, -20);
    ctx.closePath();
    ctx.fill();

    // 4. Sculpted dyed-oxhide shadow-puppet Ruyi clouds & soaring swallow-wing motif (非遗镂空皮影主景)
    const drawShadowCloud = (cx, cy, s, colRgb, flip = 1) => {
      if (cx + 220 * s < 0 || cx - 220 * s > w) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(flip * s, s);
      // Translucent dyed oxhide outer silhouette
      ctx.fillStyle = rgba(colRgb, 0.82 * env);
      ctx.strokeStyle = `rgba(22, 13, 8, ${(0.90 * env).toFixed(3)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-130, 18);
      ctx.bezierCurveTo(-125, -45, -62, -62, -28, -32);
      ctx.bezierCurveTo(-10, -86, 68, -88, 92, -30);
      ctx.bezierCurveTo(148, -36, 168, 22, 118, 42);
      ctx.bezierCurveTo(64, 58, -55, 60, -130, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Knife-carved warm-lamp inner spiral & crescent filigree cutouts (刀刻透灯纹)
      ctx.strokeStyle = `rgba(255, 228, 158, ${(0.88 * env).toFixed(3)})`;
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-44, 0, 22, 0.2, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(36, -12, 30, -0.3, Math.PI * 1.25);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 232, 168, ${(0.84 * env).toFixed(3)})`;
      for (const [kx, ky, kr] of [[-44, 0, 7], [36, -12, 9], [96, 10, 6]]) {
        ctx.beginPath();
        ctx.arc(kx, ky, kr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Asymmetric tiered shadow clouds + central soaring crimson-amber phoenix-tail silhouette
    drawShadowCloud(leadX - 24 * unit, h * 0.22, 0.92 * unit, [186, 48, 36], 1);
    drawShadowCloud(leadX + 22 * unit, h * 0.52, 1.18 * unit, [218, 146, 42], -1);
    drawShadowCloud(leadX - 16 * unit, h * 0.80, 0.86 * unit, [42, 114, 104], 1);

    // Sweeping dark-carved theatrical ribbon wing arcing across the middle
    ctx.save();
    ctx.translate(leadX + 6 * unit, h * 0.44);
    ctx.rotate(-0.18 + u * 0.24);
    ctx.fillStyle = `rgba(24, 14, 9, ${(0.86 * env).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(-220 * unit, 40 * unit);
    ctx.quadraticCurveTo(-40 * unit, -130 * unit, 195 * unit, -55 * unit);
    ctx.quadraticCurveTo(60 * unit, 10 * unit, -150 * unit, 85 * unit);
    ctx.closePath();
    ctx.fill();
    // Carved translucent red feather windows along the wing
    ctx.fillStyle = `rgba(224, 96, 54, ${(0.80 * env).toFixed(3)})`;
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.ellipse((-110 + f * 68) * unit, (14 - f * 20) * unit, 22 * unit, 8 * unit, -0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Authentic slender bamboo puppet control rods (皮影竹签操纵杆) with brass wire joints
    for (const [tipXOff, yRatio, tilt] of [[-12, 0.24, -0.16], [30, 0.52, 0.14], [-6, 0.78, -0.10]]) {
      const tipX = leadX + tipXOff * unit;
      const tipY = h * yRatio;
      const botX = tipX + (h - tipY) * tilt - 24 * unit;
      ctx.strokeStyle = `rgba(34, 21, 13, ${(0.76 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(2.2, 4 * unit);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(botX, h + 30);
      ctx.stroke();

      ctx.strokeStyle = `rgba(238, 192, 106, ${(0.78 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 2.2 * unit);
      ctx.beginPath();
      ctx.arc(tipX, tipY, 6 * unit, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 5. `popup-fold` (Pop-Up Paper Book Theater):
 * True 2.5D bi-fold pop-up cardstock doors opening from the center spine with strong trapezoidal
 * perspective flare, curved paper shading, thick cream cardstock bevel edges, brass brads & box shadow.
 */
function renderPopupFold(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const halfW = w * 0.5;
  const openAngle = u * Math.PI * 0.5;
  const panelScaleX = Math.cos(openAngle);
  const liftFactor = Math.sin(openAngle);
  const strips = 28;
  // Pronounced 2.5D perspective taper: outer hinge stays h, inner opening lip lifts & expands vertically
  const maxFlare = 0.18 * liftFactor;

  // 1. Deep diorama theater box shadow cast onto the newly revealed central pop-up stage
  if (env > 0.01) {
    ctx.save();
    const shW = Math.max(36, halfW * 0.28 * env);
    const leftEdgeX = halfW * panelScaleX;
    const rightEdgeX = w - halfW * panelScaleX;

    const lg = ctx.createLinearGradient(leftEdgeX, 0, leftEdgeX + shW, 0);
    lg.addColorStop(0, `rgba(14, 9, 6, ${(0.64 * env).toFixed(3)})`);
    lg.addColorStop(0.45, `rgba(14, 9, 6, ${(0.24 * env).toFixed(3)})`);
    lg.addColorStop(1, "rgba(14, 9, 6, 0)");
    ctx.fillStyle = lg;
    ctx.fillRect(leftEdgeX, 0, shW, h);

    const rg = ctx.createLinearGradient(rightEdgeX, 0, rightEdgeX - shW, 0);
    rg.addColorStop(0, `rgba(14, 9, 6, ${(0.64 * env).toFixed(3)})`);
    rg.addColorStop(0.45, `rgba(14, 9, 6, ${(0.24 * env).toFixed(3)})`);
    rg.addColorStop(1, "rgba(14, 9, 6, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(rightEdgeX - shW, 0, shW, h);
    ctx.restore();
  }

  // 2. Render both perspective-folded cardstock wings with pronounced trapezoidal 3D depth
  if (panelScaleX > 0.005) {
    const drawWing = (isRight) => {
      const panelW = halfW * panelScaleX;
      const stripSrcW = halfW / strips;
      const stripDstW = panelW / strips;

      // Top/bottom vertical inset at outer hinge vs expanded lift at inner opening edge -> unmistakable 3D trapezoid
      const hingeScale = 1 - 0.10 * liftFactor;
      const lipScale = 1 + maxFlare * 0.55;
      const yTopAt = (tEdge) => h * 0.5 - (h * lerp(hingeScale, lipScale, tEdge)) * 0.5;
      const hAt = (tEdge) => h * lerp(hingeScale, lipScale, tEdge);

      for (let i = 0; i < strips; i++) {
        const tEdge = isRight ? 1 - (i + 0.5) / strips : (i + 0.5) / strips;
        const dstH = hAt(tEdge);
        const dstY = yTopAt(tEdge);
        const srcX = isRight ? halfW + i * stripSrcW : i * stripSrcW;
        const dstX = isRight ? w - panelW + i * stripDstW : i * stripDstW;

        ctx.drawImage(
          prevCanvas,
          srcX, 0, stripSrcW + 0.85, h,
          dstX, dstY, stripDstW + 0.85, dstH,
        );
      }

      // Trapezoid polygon matching the folded cardstock wing for accurate directional lighting & cream border
      const hingeX = isRight ? w : 0;
      const lipX = isRight ? w - panelW : panelW;
      const hTop = yTopAt(0), hBot = hTop + hAt(0);
      const lTop = yTopAt(1), lBot = lTop + hAt(1);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(hingeX, hTop);
      ctx.lineTo(lipX, lTop);
      ctx.lineTo(lipX, lBot);
      ctx.lineTo(hingeX, hBot);
      ctx.closePath();

      const shadeGrad = ctx.createLinearGradient(hingeX, 0, lipX, 0);
      shadeGrad.addColorStop(0, `rgba(20, 14, 10, ${(0.46 * liftFactor).toFixed(3)})`);
      shadeGrad.addColorStop(0.52, `rgba(20, 14, 10, ${(0.14 * liftFactor).toFixed(3)})`);
      shadeGrad.addColorStop(0.85, `rgba(255, 248, 232, ${(0.18 * liftFactor).toFixed(3)})`);
      shadeGrad.addColorStop(1, `rgba(255, 250, 238, ${(0.34 * liftFactor).toFixed(3)})`);
      ctx.fillStyle = shadeGrad;
      ctx.fill();

      // Thick cream cardstock top/bottom/inner frame border
      ctx.strokeStyle = "#FAF3E4";
      ctx.lineWidth = Math.max(4, 12 * unit * env);
      ctx.lineJoin = "miter";
      ctx.stroke();
      ctx.restore();

      // 3D cardstock side-thickness bevel along the opening spine lip
      const bevelW = Math.max(5, 16 * unit * env);
      ctx.fillStyle = "#E6D8BC";
      ctx.fillRect(isRight ? lipX - bevelW : lipX, lTop, bevelW, lBot - lTop);
      ctx.fillStyle = "#FAF3E4";
      ctx.fillRect(isRight ? lipX - bevelW * 0.45 : lipX, lTop, bevelW * 0.45, lBot - lTop);

      // Handcrafted pop-up fold score line & golden brass brads (铜脚钉)
      if (env > 0.08 && panelW > 34 * unit) {
        const inset = Math.min(panelW * 0.16, 26 * unit);
        const creaseX = isRight ? lipX + inset : lipX - inset;
        const tCrease = clamp(1 - inset / Math.max(1, panelW), 0, 1);
        const cTop = yTopAt(tCrease), cH = hAt(tCrease);

        ctx.save();
        ctx.strokeStyle = `rgba(218, 198, 162, ${(0.65 * env).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, 2.2 * unit);
        ctx.setLineDash([10 * unit, 7 * unit]);
        ctx.beginPath();
        ctx.moveTo(creaseX, cTop + 26 * unit);
        ctx.lineTo(creaseX, cTop + cH - 26 * unit);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const yr of [0.22, 0.78]) {
          const bx = isRight ? lipX + inset * 1.15 : lipX - inset * 1.15;
          const by = cTop + cH * yr;
          const br = 8.5 * unit * env;
          ctx.fillStyle = "rgba(18,12,8,0.30)";
          ctx.beginPath();
          ctx.arc(bx + 2 * unit, by + 3 * unit, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#C9963B";
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FBE4A2";
          ctx.beginPath();
          ctx.arc(bx - br * 0.25, by - br * 0.25, br * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    ctx.save();
    drawWing(false);
    drawWing(true);
    ctx.restore();
  }
}

/**
 * 6. `riso-roller` (Risograph Indie Zine):
 * Staggered Indigo / Fluorescent Pink / Yellow three-drum ink wipe with genuine 45-degree halftone dots,
 * chromatic misregistration slip on outgoing frame, and editorial registration crosshairs (⊕).
 */
function renderRisoRoller(ctx, prevCanvas, w, h, p) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;

  const drumW = w * 0.145;
  // Staggered three ink drums sweeping left -> right
  const xIndigo = lerp(-drumW * 1.4, w + drumW * 2.5, clamp(u * 1.06, 0, 1));
  const xPink = lerp(-drumW * 2.1, w + drumW * 1.7, clamp(u * 1.02, 0, 1));
  const xYellow = lerp(-drumW * 2.8, w + drumW * 1.0, u);
  const cutX = xPink;

  // 1. Outgoing print clipped to the right of the Pink ink drum, with slight Riso plate slip near seam
  if (cutX < w + 4) {
    const slip = env * 12 * unit;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, cutX), 0, Math.max(0, w - cutX), h);
    ctx.clip();
    ctx.drawImage(prevCanvas, 0, 0, w, h);

    // Subtle misregistered ghost plate right ahead of the Indigo roller
    if (env > 0.04) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(0.24 * env, 0, 0.26);
      ctx.drawImage(prevCanvas, slip, -slip * 0.45, w, h);
    }
    ctx.restore();
  }

  // 2. Three staggered Riso halftone ink drum bands (Indigo -> Fluorescent Pink -> Yellow)
  if (env > 0.01) {
    const drums = [
      { x: xIndigo, color: [30, 58, 152], dotColor: [18, 36, 112], op: 0.72, phase: 0 },
      { x: xPink, color: [255, 68, 154], dotColor: [224, 30, 120], op: 0.76, phase: 1 },
      { x: xYellow, color: [255, 224, 24], dotColor: [232, 184, 0], op: 0.68, phase: 2 },
    ];

    const dotPitch = Math.max(12, Math.round(18 * unit));

    ctx.save();
    for (const d of drums) {
      const left = d.x - drumW * 0.5;
      const right = d.x + drumW * 0.5;
      if (right < -10 || left > w + 10) continue;

      // Soft-edged translucent ink roller pass (true Riso overprint mix!)
      ctx.save();
      ctx.globalCompositeOperation = d.phase === 2 ? "multiply" : "source-over";
      const bg = ctx.createLinearGradient(left, 0, right, 0);
      bg.addColorStop(0, rgba(d.color, 0));
      bg.addColorStop(0.18, rgba(d.color, d.op * env));
      bg.addColorStop(0.82, rgba(d.color, d.op * env));
      bg.addColorStop(1, rgba(d.color, 0));
      ctx.fillStyle = bg;
      ctx.fillRect(Math.max(0, left), 0, Math.min(w, right) - Math.max(0, left), h);
      ctx.restore();

      // Authentic 45-degree halftone dot matrix inside the roller strip
      ctx.save();
      ctx.fillStyle = rgba(d.dotColor, 0.78 * env);
      const xStart = Math.max(0, Math.floor(left / dotPitch) * dotPitch);
      const xEnd = Math.min(w, Math.ceil(right / dotPitch) * dotPitch);
      for (let gx = xStart; gx <= xEnd; gx += dotPitch) {
        const distNorm = Math.abs((gx - d.x) / (drumW * 0.5));
        if (distNorm >= 1) continue;
        const rDot = (1 - distNorm * 0.72) * dotPitch * 0.29 * env;
        if (rDot < 0.8) continue;
        const colIdx = Math.round(gx / dotPitch);
        const yOff = ((colIdx + d.phase) & 1) * (dotPitch * 0.5);
        for (let gy = yOff; gy <= h; gy += dotPitch) {
          ctx.beginPath();
          ctx.arc(gx, gy, rDot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Crisp leading ink-drum press rule line
      ctx.fillStyle = rgba(d.dotColor, 0.85 * env);
      ctx.fillRect(d.x + drumW * 0.34, 0, Math.max(2, 3 * unit), h);
    }

    // 3. Editorial Risograph registration crosshairs (⊕) & color-bar swatches riding the Pink drum
    const drawRegMark = (rx, ry) => {
      if (rx < -20 || rx > w + 20) return;
      const r = 13 * unit;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 250, 240, ${(0.92 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 2.2 * unit);
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.moveTo(rx - r * 1.55, ry);
      ctx.lineTo(rx + r * 1.55, ry);
      ctx.moveTo(rx, ry - r * 1.55);
      ctx.lineTo(rx, ry + r * 1.55);
      ctx.stroke();
      ctx.restore();
    };
    drawRegMark(xPink, h * 0.14);
    drawRegMark(xPink, h * 0.86);
    ctx.restore();
  }
}

/**
 * 7. `watercolor-bloom` (Crayon & Watercolor Book / + One-Line Kinetic ribbon bridge):
 * Multi-lobed organic wet-paper blooms with characteristic watercolor pigment backrun rings (水痕聚边)
 * and delicate scattered watercolor droplets. When bridging to/from `one-line-kinetic`, adds a flowing
 * continuous single-line ink ribbon guiding the eye across the wash.
 */
function traceOrganicBlob(g, cx, cy, r, seed, lobes = 7, verts = 48) {
  const pts = [];
  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2;
    const wave =
      1 +
      0.11 * Math.sin(a * lobes + seed * 1.1) +
      0.065 * Math.cos(a * (lobes + 2) - seed * 0.7) +
      0.035 * Math.sin(a * (lobes * 2 - 1) + seed * 2.1);
    pts.push([cx + Math.cos(a) * r * wave, cy + Math.sin(a) * r * wave]);
  }
  const firstMidX = (pts[verts - 1][0] + pts[0][0]) * 0.5;
  const firstMidY = (pts[verts - 1][1] + pts[0][1]) * 0.5;
  g.beginPath();
  g.moveTo(firstMidX, firstMidY);
  for (let i = 0; i < verts; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % verts];
    g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5);
  }
  g.closePath();
}

function renderWatercolorBloom(ctx, prevCanvas, w, h, p, seed, meta) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const maxR = Math.hypot(w, h) * 0.58;

  const accentRgb = parseHexRgb(meta?.toTokens?.accent, [224, 122, 95]);
  const blooms = [
    { cx: w * 0.48, cy: h * 0.48, delay: 0.00, mult: 0.98, rgb: accentRgb, lobes: 6 },
    { cx: w * 0.22, cy: h * 0.30, delay: 0.08, mult: 0.82, rgb: [242, 184, 75], lobes: 5 },
    { cx: w * 0.78, cy: h * 0.34, delay: 0.10, mult: 0.84, rgb: [92, 158, 173], lobes: 7 },
    { cx: w * 0.30, cy: h * 0.78, delay: 0.14, mult: 0.80, rgb: [129, 178, 154], lobes: 6 },
    { cx: w * 0.74, cy: h * 0.74, delay: 0.16, mult: 0.82, rgb: [232, 146, 124], lobes: 5 },
    { cx: w * 0.12, cy: h * 0.64, delay: 0.20, mult: 0.72, rgb: [148, 134, 188], lobes: 5 },
    { cx: w * 0.88, cy: h * 0.62, delay: 0.22, mult: 0.74, rgb: [238, 174, 96], lobes: 6 },
  ];

  // 1. Cut outgoing picture with smooth feathered multi-lobed wet-paper blooms
  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  if (u > 1e-4) {
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < blooms.length; i++) {
      const b = blooms[i];
      const bp = clamp((u - b.delay) / (1 - b.delay), 0, 1);
      const r = maxR * EASE.inOutCubic(bp) * b.mult * 1.18;
      if (r < 1) continue;

      // Multi-tier wet feather (soft cotton-paper bleed)
      for (const [scale, alpha] of [[0.84, 1.0], [0.95, 0.62], [1.05, 0.28]]) {
        traceOrganicBlob(g, b.cx, b.cy, r * scale, seed + i * 17, b.lobes);
        g.fillStyle = `rgba(0,0,0,${alpha})`;
        g.fill();
      }
    }
  }
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  // 2. Soft wet watercolor pigment washes & delicate capillary backrun edge (水彩湿润花晕)
  if (env > 0.01) {
    ctx.save();
    for (let i = 0; i < blooms.length; i++) {
      const b = blooms[i];
      const bp = clamp((u - b.delay) / (1 - b.delay), 0, 1);
      const r = maxR * EASE.inOutCubic(bp) * b.mult * 1.18;
      if (r < 6) continue;

      // Wide translucent wet pigment wash ring (layered smooth strokes simulate watercolor diffusion)
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const [rMult, lwPx, op] of [
        [0.92, 54 * unit, 0.14],
        [0.97, 28 * unit, 0.22],
        [1.01, 12 * unit, 0.28],
      ]) {
        traceOrganicBlob(ctx, b.cx, b.cy, r * rMult, seed + i * 17, b.lobes);
        ctx.strokeStyle = rgba(b.rgb, op * env);
        ctx.lineWidth = Math.max(3, lwPx * env);
        ctx.stroke();
      }

      // Soft darker capillary backrun rim on outer boundary
      traceOrganicBlob(ctx, b.cx, b.cy, r * 1.03, seed + i * 17 + 1, b.lobes);
      ctx.strokeStyle = rgba([Math.max(0, b.rgb[0] - 34), Math.max(0, b.rgb[1] - 34), Math.max(0, b.rgb[2] - 34)], 0.36 * env);
      ctx.lineWidth = Math.max(1.5, 3.5 * unit * env);
      ctx.stroke();
    }

    // Soft radial wet-paper watercolor droplets
    for (let i = 0; i < 32; i++) {
      const b = blooms[i % blooms.length];
      const bp = clamp((u - b.delay) / (1 - b.delay), 0, 1);
      const r = maxR * EASE.inOutCubic(bp) * b.mult * 1.18;
      if (r < 14) continue;
      const ang = rand(seed + i * 53) * Math.PI * 2;
      const dist = r * (0.94 + rand(seed + i * 71) * 0.24);
      const dx = b.cx + Math.cos(ang) * dist;
      const dy = b.cy + Math.sin(ang) * dist;
      const dr = (5 + rand(seed + i * 37) * 14) * unit * env;
      const dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
      dg.addColorStop(0, rgba(b.rgb, 0.56 * env));
      dg.addColorStop(0.65, rgba(b.rgb, 0.34 * env));
      dg.addColorStop(1, rgba(b.rgb, 0));
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Style-aware bridge: when entering/leaving `one-line-kinetic`, weave a smooth calligraphic continuous ribbon
    if (meta?.toStyleId === "one-line-kinetic" || meta?.fromStyleId === "one-line-kinetic") {
      const inkRgb = parseHexRgb(meta?.toTokens?.inkPrimary, [34, 30, 28]);
      ctx.strokeStyle = rgba(inkRgb, 0.82 * env);
      ctx.lineWidth = Math.max(2.6, 5 * unit * env);
      ctx.lineCap = "round";
      const pts = [];
      const spanStart = clamp(u - 0.45, 0, 1);
      const spanEnd = clamp(u * 1.16, 0, 1);
      for (let s = 0; s <= 40; s++) {
        const t = lerp(spanStart, spanEnd, s / 40);
        pts.push([
          lerp(-w * 0.05, w * 1.05, t),
          h * 0.50 + Math.sin(t * Math.PI * 2.6 + 0.5) * h * 0.20 + Math.cos(t * Math.PI * 4.2) * h * 0.05,
        ]);
      }
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length - 1; s++) {
        ctx.quadraticCurveTo(pts[s][0], pts[s][1], (pts[s][0] + pts[s + 1][0]) * 0.5, (pts[s][1] + pts[s + 1][1]) * 0.5);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 8. `iris-wipe` (1930s Rubber Hose Film):
 * Classic vintage cinema hard-edged circular iris-out -> iris-in with darkroom sepia mask,
 * double warm silver-halide aperture rings, flickering vertical film scratches & side sprocket hints.
 */
function renderIrisWipe(ctx, prevCanvas, w, h, p, seed) {
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const cx = w * 0.5;
  const cy = h * 0.48;
  const maxR = Math.hypot(w * 0.5, h * 0.5) * 1.12;
  const minR = Math.min(w, h) * 0.032;

  const mid = 0.48;
  let radius;
  let showOutgoing;
  if (p < mid) {
    showOutgoing = true;
    const t = EASE.inOutCubic(clamp(p / mid, 0, 1));
    radius = lerp(maxR, minR, t);
  } else {
    showOutgoing = false;
    const t = EASE.inOutCubic(clamp((p - mid) / (1 - mid), 0, 1));
    radius = lerp(minR, maxR, t);
  }

  // 1. In first half, outgoing frame remains visible inside the closing circular iris
  if (showOutgoing) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, radius + 3), 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(prevCanvas, 0, 0, w, h);
    ctx.restore();
  }

  // 2. Crisp vintage darkroom sepia-black iris surround (cut out via scratchCanvas to work cleanly on both halves)
  if (radius < maxR - 0.5) {
    const { canvas: sc, ctx: g } = getScratch(w, h);
    g.save();
    g.fillStyle = "#15110C";
    g.fillRect(0, 0, w, h);

    // Vintage 1930s subtle film grain/scratches & faint side sprocket filmstrip holes inside the darkroom mask
    const frameStep = Math.floor(p * 24);
    g.strokeStyle = `rgba(244, 232, 206, ${(0.16 * env).toFixed(3)})`;
    g.lineWidth = Math.max(1, 1.8 * unit);
    for (let i = 0; i < 6; i++) {
      const sx = rand(seed + frameStep * 19 + i * 47) * w;
      g.beginPath();
      g.moveTo(sx, 0);
      g.lineTo(sx + (rand(seed + i * 29) - 0.5) * 8 * unit, h);
      g.stroke();
    }

    // Subtle vintage 35mm sprocket holes along left & right frame borders
    const holeW = 22 * unit;
    const holeH = 34 * unit;
    const holeStep = 72 * unit;
    const scrollY = (p * 260 * unit) % holeStep;
    g.fillStyle = `rgba(240, 224, 192, ${(0.14 * env).toFixed(3)})`;
    for (let hy = -holeStep + scrollY; hy < h + holeStep; hy += holeStep) {
      g.fillRect(14 * unit, hy, holeW, holeH);
      g.fillRect(w - 14 * unit - holeW, hy, holeW, holeH);
    }

    // Punch out the circular optical aperture with a refined 12px cinema lens feather
    g.globalCompositeOperation = "destination-out";
    const feather = Math.max(6, 16 * unit);
    const rg = g.createRadialGradient(cx, cy, Math.max(0, radius - feather), cx, cy, radius + feather * 0.5);
    rg.addColorStop(0, "rgba(0,0,0,1)");
    rg.addColorStop(0.75, "rgba(0,0,0,0.92)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.beginPath();
    g.arc(cx, cy, radius + feather * 0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();

    ctx.drawImage(sc, 0, 0, w, h);

    // 3. Double vintage silver-halide warm-sepia aperture ring framing the iris
    if (env > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(244, 222, 176, ${(0.62 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, 3.5 * unit);
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 3 * unit, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(218, 178, 114, ${(0.34 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 2 * unit);
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 14 * unit, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * 9. `baren-wipe` (Ukiyo-e Woodblock Print):
 * Traditional Edo gold-rimmed scalloped cloud wipe (金箔祥云切边) with Prussian-indigo & vermilion
 * woodblock registration bands, cherry-woodgrain striations, and concentric bamboo Baren pressure arcs.
 */
function traceEdoCloudCurve(g, sweepX, h, amp, lobes = 8, seed = 1, startSubpath = true) {
  const lobeH = (h + 80) / lobes;
  if (startSubpath) g.moveTo(sweepX - amp * 0.2, -40);
  else g.lineTo(sweepX - amp * 0.2, -40);
  for (let i = 0; i < lobes; i++) {
    const y0 = -40 + i * lobeH;
    const y1 = y0 + lobeH;
    const bulge = amp * (0.85 + 0.28 * Math.sin(i * 1.7 + seed * 0.3));
    // Smooth S-cusp Edo cloud scallop using cubic Bezier so adjacent cloud puffs join smoothly
    g.bezierCurveTo(
      sweepX + bulge * 1.08, y0 + lobeH * 0.16,
      sweepX + bulge * 1.08, y1 - lobeH * 0.16,
      sweepX - amp * 0.2, y1,
    );
  }
}

function renderBarenWipe(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const amp = Math.min(w, h) * 0.055 * (0.4 + 0.6 * env);
  const bandW = w * 0.14;
  const sweepX = lerp(-bandW * 1.4, w + bandW * 1.4, u);

  // 1. Cut outgoing frame cleanly along the Edo scalloped cloud boundary
  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "rgba(0,0,0,1)";
  g.beginPath();
  g.moveTo(-w * 0.3, -40);
  traceEdoCloudCurve(g, sweepX, h, amp, 8, seed, false);
  g.lineTo(-w * 0.3, h + 40);
  g.closePath();
  g.fill();
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    // 2. Woodblock registration bands trailing the cloud seam: Prussian Indigo + Vermilion + Gold Leaf
    const drawCloudStroke = (offsetX, color, lw) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      traceEdoCloudCurve(ctx, sweepX + offsetX, h, amp, 8, seed);
      ctx.stroke();
    };

    // Soft warm washi-gold sheen behind the seam
    const sheen = ctx.createLinearGradient(sweepX - bandW, 0, sweepX + bandW * 0.85, 0);
    sheen.addColorStop(0, "rgba(244, 224, 174, 0)");
    sheen.addColorStop(0.45, `rgba(244, 220, 162, ${(0.34 * env).toFixed(3)})`);
    sheen.addColorStop(1, "rgba(244, 224, 174, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(Math.max(0, sweepX - bandW), 0, bandW * 1.85, h);

    // Indigo woodblock edge (普鲁士蓝套色边)
    drawCloudStroke(-20 * unit * env, `rgba(28, 62, 108, ${(0.76 * env).toFixed(3)})`, 22 * unit * env);
    // Vermilion accent registration line (朱赤版线)
    drawCloudStroke(-6 * unit * env, `rgba(196, 58, 42, ${(0.82 * env).toFixed(3)})`, 10 * unit * env);
    // Crisp Edo gold-leaf double rim (江户金箔细边)
    drawCloudStroke(4 * unit * env, `rgba(236, 198, 108, ${(0.95 * env).toFixed(3)})`, 5.5 * unit * env);
    drawCloudStroke(13 * unit * env, `rgba(252, 236, 184, ${(0.72 * env).toFixed(3)})`, 2.2 * unit * env);

    // 3. Concentric bamboo Baren rubbing rings (马连同心圆擦印纹) & cherry-woodblock grain
    for (let i = 0; i < 4; i++) {
      const cy = h * (0.16 + i * 0.23);
      const cx = sweepX - 18 * unit + (i % 2 === 0 ? -16 : 14) * unit;
      const maxArcR = (70 + (i % 2) * 24) * unit;
      ctx.strokeStyle = `rgba(216, 180, 110, ${(0.32 * env).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 2 * unit);
      for (let ring = 1; ring <= 4; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, maxArcR * (ring / 4), -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      }
    }

    // Horizontal cherry-woodblock grain lines across the active pressure band
    ctx.strokeStyle = `rgba(38, 52, 74, ${(0.18 * env).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 1.5 * unit);
    for (let i = 0; i < 24; i++) {
      const gy = (i + 0.5) * (h / 24);
      const gx0 = sweepX - bandW * (0.4 + 0.4 * rand(seed + i * 31));
      const gx1 = sweepX + bandW * (0.25 + 0.3 * rand(seed + i * 53));
      ctx.beginPath();
      ctx.moveTo(gx0, gy);
      ctx.lineTo(gx1, gy + Math.sin(i * 1.1) * 3 * unit);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 10. `light-leak` (Starlight Twilight Cinema):
 * Diagonal 35mm optical light-wave wipe with anamorphic blue-amber horizontal lens streaks,
 * twin-tail shooting comet arc, and crisp 4-point starburst flares.
 */
function renderLightLeak(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const feather = w * 0.34;
  const sweepX = lerp(-feather * 1.15, w + feather * 1.15, u);

  // 1. Diagonal optical light-wave wipe of outgoing frame (much richer than plain flat fade)
  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const mg = g.createLinearGradient(sweepX - feather, -h * 0.15, sweepX + feather * 0.65, h * 0.35);
  mg.addColorStop(0, "rgba(0,0,0,1)");
  mg.addColorStop(0.62, "rgba(0,0,0,0.88)");
  mg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = mg;
  g.fillRect(0, 0, w, h);
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 2. Warm 35mm film burn amber-rose bloom riding the diagonal wave
    const bigR = Math.max(w, h) * 0.68;
    const g1 = ctx.createRadialGradient(sweepX, h * 0.38, 0, sweepX, h * 0.38, bigR);
    g1.addColorStop(0, `rgba(255, 236, 186, ${(0.64 * env).toFixed(3)})`);
    g1.addColorStop(0.32, `rgba(248, 162, 96, ${(0.38 * env).toFixed(3)})`);
    g1.addColorStop(0.68, `rgba(146, 118, 224, ${(0.18 * env).toFixed(3)})`);
    g1.addColorStop(1, "rgba(146, 118, 224, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    // 3. Cinema anamorphic horizontal lens flare streaks (变形宽银幕拉丝炫光)
    for (const [yFrac, thickness, col] of [
      [0.34, 24 * unit, [120, 198, 255]],
      [0.38, 10 * unit, [255, 240, 200]],
      [0.64, 18 * unit, [242, 148, 196]],
    ]) {
      const sy = h * yFrac;
      const sg = ctx.createLinearGradient(0, sy, w, sy);
      const centerStop = clamp(sweepX / w, 0.05, 0.95);
      sg.addColorStop(0, rgba(col, 0));
      sg.addColorStop(Math.max(0.01, centerStop - 0.38), rgba(col, 0.14 * env));
      sg.addColorStop(centerStop, rgba(col, 0.72 * env));
      sg.addColorStop(Math.min(0.99, centerStop + 0.38), rgba(col, 0.14 * env));
      sg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, sy - thickness * 0.5, w, thickness);
    }

    // 4. Twin-tail Makoto-Shinkai comet streak + crisp 4-point starbursts
    const cometX = lerp(-w * 0.08, w * 1.08, u);
    const cometY = lerp(h * 0.18, h * 0.52, u);
    const tailLen = w * 0.34 * env;
    const cg = ctx.createLinearGradient(cometX, cometY, cometX - tailLen, cometY - tailLen * 0.30);
    cg.addColorStop(0, `rgba(255, 252, 240, ${(0.95 * env).toFixed(3)})`);
    cg.addColorStop(0.28, `rgba(146, 214, 255, ${(0.62 * env).toFixed(3)})`);
    cg.addColorStop(0.65, `rgba(246, 152, 182, ${(0.28 * env).toFixed(3)})`);
    cg.addColorStop(1, "rgba(246, 152, 182, 0)");
    ctx.strokeStyle = cg;
    ctx.lineWidth = Math.max(3, 9 * unit * env);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cometX, cometY);
    ctx.lineTo(cometX - tailLen, cometY - tailLen * 0.30);
    ctx.stroke();

    // 4-point star flares along the light wave
    const drawStar = (sx, sy, rad) => {
      ctx.fillStyle = `rgba(255, 248, 224, ${(0.92 * env).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy - rad);
      ctx.quadraticCurveTo(sx, sy, sx + rad * 1.45, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + rad);
      ctx.quadraticCurveTo(sx, sy, sx - rad * 1.45, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - rad);
      ctx.closePath();
      ctx.fill();
    };
    drawStar(cometX, cometY, 24 * unit * env);
    for (let i = 0; i < 5; i++) {
      const sx = sweepX + (rand(seed + i * 41) - 0.5) * w * 0.32;
      const sy = h * (0.14 + 0.72 * rand(seed + i * 67));
      drawStar(sx, sy, (10 + rand(seed + i * 29) * 14) * unit * env);
    }
    ctx.restore();
  }
}

/**
 * 11. `snow-gust` (Poetic Winter Blizzard):
 * Diagonal cold-wind snow-mist wipe with sweeping wind-sheared snow ribbons and crisp
 * 6-point hexagonal ice crystals layered over depth-of-field snow flurries.
 */
function drawHexCrystal(ctx, cx, cy, r, rot, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    // Tiny crystalline side-twigs near tips
    const bx = dx * 0.58;
    const by = dy * 0.58;
    const twig = r * 0.28;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.7) * twig, by + Math.sin(a + 0.7) * twig);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.7) * twig, by + Math.sin(a - 0.7) * twig);
    ctx.moveTo(-bx, -by);
    ctx.lineTo(-bx - Math.cos(a + 0.7) * twig, -by - Math.sin(a + 0.7) * twig);
    ctx.moveTo(-bx, -by);
    ctx.lineTo(-bx - Math.cos(a - 0.7) * twig, -by - Math.sin(a - 0.7) * twig);
    ctx.stroke();
  }
  ctx.restore();
}

function renderSnowGust(ctx, prevCanvas, w, h, p, seed) {
  const u = EASE.inOutCubic(p);
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  const unit = Math.min(w, h) / 1080;
  const feather = w * 0.36;
  const sweepX = lerp(-feather * 1.15, w + feather * 1.15, u);

  const { canvas: sc, ctx: g } = getScratch(w, h);
  g.save();
  g.drawImage(prevCanvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const maskGrad = g.createLinearGradient(sweepX - feather, 0, sweepX + feather * 0.55, h * 0.28);
  maskGrad.addColorStop(0, "rgba(0,0,0,1)");
  maskGrad.addColorStop(0.64, "rgba(0,0,0,0.88)");
  maskGrad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = maskGrad;
  g.fillRect(0, 0, w, h);
  g.restore();
  ctx.drawImage(sc, 0, 0, w, h);

  if (env > 0.01) {
    ctx.save();
    // Cold frosty atmospheric gust
    const mistR = Math.max(w, h) * 0.55;
    const mg = ctx.createRadialGradient(sweepX, h * 0.48, 0, sweepX, h * 0.48, mistR);
    mg.addColorStop(0, `rgba(238, 248, 255, ${(0.58 * env).toFixed(3)})`);
    mg.addColorStop(0.5, `rgba(196, 226, 252, ${(0.28 * env).toFixed(3)})`);
    mg.addColorStop(1, "rgba(196, 226, 252, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);

    // Wind-sheared diagonal silk snow ribbons
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const yBase = ((i + 0.5) / 12) * h;
      const len = (240 + rand(seed + i * 37) * 340) * unit;
      const x0 = sweepX - len * 0.55 + (rand(seed + i * 19) - 0.5) * w * 0.28;
      const x1 = x0 + len;
      const y1 = yBase + len * 0.24;
      const wg = ctx.createLinearGradient(x0, yBase, x1, y1);
      wg.addColorStop(0, "rgba(255,255,255,0)");
      wg.addColorStop(0.5, `rgba(244, 250, 255, ${(0.42 * env).toFixed(3)})`);
      wg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = wg;
      ctx.lineWidth = (3 + rand(seed + i * 61) * 9) * unit * env;
      ctx.beginPath();
      ctx.moveTo(x0, yBase);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (yBase + y1) * 0.5 - 22 * unit, x1, y1);
      ctx.stroke();
    }

    // Crisp foreground hexagonal ice crystals
    for (let i = 0; i < 16; i++) {
      const sx = sweepX + (rand(seed + i * 43) - 0.5) * w * 0.65;
      const sy = rand(seed + i * 67) * h + u * 80 * unit;
      const rad = (8 + rand(seed + i * 89) * 14) * unit;
      drawHexCrystal(ctx, sx, sy, rad, rand(seed + i * 17) * Math.PI + u * 1.4, 0.86 * env);
    }

    // Soft depth-of-field snow flurries
    for (let i = 0; i < 36; i++) {
      const sx = sweepX + (rand(seed + i * 29) - 0.5) * w * 0.85;
      const sy = rand(seed + i * 53) * h + u * 65 * unit * (0.4 + rand(seed + i * 71));
      const rad = (2.5 + rand(seed + i * 71) * 11) * unit;
      const fg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      fg.addColorStop(0, `rgba(255, 255, 255, ${(0.82 * env).toFixed(3)})`);
      fg.addColorStop(0.5, `rgba(226, 242, 255, ${(0.34 * env).toFixed(3)})`);
      fg.addColorStop(1, "rgba(226, 242, 255, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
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
 * Optional `fromStyleId`, `toStyleId`, `fromTokens`, `toTokens` enable style-aware chromatic bridging.
 */
export function renderCrossStyleTransition(ctx, prevCanvas, {
  width,
  height,
  outgoingWeight = 0,
  type = "dissolve",
  seed = 101,
  fromStyleId = null,
  toStyleId = null,
  fromTokens = null,
  toTokens = null,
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

  const meta = { fromStyleId, toStyleId, fromTokens, toTokens };

  switch (type) {
    case "light-leak":
      renderLightLeak(ctx, prevCanvas, w, h, p, seed);
      break;
    case "snow-gust":
      renderSnowGust(ctx, prevCanvas, w, h, p, seed);
      break;
    case "paper-tear":
      renderPaperTear(ctx, prevCanvas, w, h, p, seed);
      break;
    case "pixel-mosaic":
      renderPixelMosaic(ctx, prevCanvas, w, h, p, seed, meta);
      break;
    case "ink-sweep":
      renderInkSweep(ctx, prevCanvas, w, h, p, seed, meta);
      break;
    case "watercolor-bloom":
      renderWatercolorBloom(ctx, prevCanvas, w, h, p, seed, meta);
      break;
    case "shadow-curtain":
      renderShadowCurtain(ctx, prevCanvas, w, h, p, seed);
      break;
    case "popup-fold":
      renderPopupFold(ctx, prevCanvas, w, h, p);
      break;
    case "riso-roller":
      renderRisoRoller(ctx, prevCanvas, w, h, p);
      break;
    case "iris-wipe":
      renderIrisWipe(ctx, prevCanvas, w, h, p, seed);
      break;
    case "baren-wipe":
      renderBarenWipe(ctx, prevCanvas, w, h, p, seed);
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
