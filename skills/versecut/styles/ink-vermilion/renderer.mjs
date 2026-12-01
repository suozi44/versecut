/**
 * Style 04: Chinese Ink & Vermilion Expressive Painting (中国水墨写意 · v5.1 Mastercraft)
 *
 * Refined after 1:1 visual audit against benchmark frame 06 & 07:
 *   - Graceful slender classical Chinese maiden silhouette with natural waist taper,
 *     flowing multi-layered translucent silk ink gown (replacing blocky lines),
 *     curved outstretched sleeve holding a tiny vermilion blossom, and crisp negative-space profile;
 *   - Sweeping wet-ink atmospheric clouds & misty distant mountain peaks in 5 ink tones;
 *   - Expressive diagonal dry-brush flying-white branches (`drawDryInkBranch`) dotted with
 *     wet-bled vermilion blossoms + gliding swallows + vertical calligraphic poem.
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  drawCalligraphicStroke,
  drawDryInkBranch,
  drawShanShuiMount,
  drawWetVermilionFlower,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "ink-vermilion",
  name: "Chinese Ink & Vermilion",
  nameZh: "中国水墨写意",
  tokens: {
    bgBase: "#F4EFE3",
    ink: "#1A1C1E",
    inkLight: "#788088",
    huaqing: "#5A768C",
    vermilion: "#C42E26",
  },
  optical: {
    bgBlurPx: 0.35,
    foreBlurPx: 0.8,
    vignetteOpacity: 0.14,
    lightOpacity: 0.10,
    lightColor: "rgba(255, 250, 236, 0.78)",
    flashColor: "rgba(252, 232, 218, 0.75)",
    grainOpacity: 0.042,
  },
};

function drawInkSwallow(ctx, x, y, scale = 1, wingPhase = 0) {
  const flap = Math.sin(wingPhase) * 14 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#1E2022";
  ctx.beginPath(); ctx.ellipse(0, 0, 19 * scale, 4.6 * scale, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14 * scale, 1 * scale); ctx.lineTo(-36 * scale, -4 * scale); ctx.lineTo(-22 * scale, 2 * scale); ctx.lineTo(-33 * scale, 10 * scale);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2 * scale, -2 * scale);
  ctx.quadraticCurveTo(10 * scale, -24 * scale - flap, 30 * scale, -18 * scale - flap * 0.8);
  ctx.quadraticCurveTo(10 * scale, -8 * scale - flap * 0.3, 6 * scale, 0);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(2 * scale, -1 * scale);
  ctx.quadraticCurveTo(-8 * scale, -18 * scale + flap * 0.5, -24 * scale, -16 * scale + flap * 0.4);
  ctx.quadraticCurveTo(-4 * scale, -6 * scale, 6 * scale, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * Refined graceful classical ink-wash maiden in side-back profile (modeled directly on benchmark frame 07!):
 * slender waist, high Ruqun sash, softly draped translucent ink-wash silk skirt,
 * gracefully extended curved water-sleeve holding a blossom, and delicate chignon + hairpin.
 */
function drawClassicalInkMaiden(ctx, cx, groundY, { scale = 1, tSec = 0, sleeveSweep = 0 }) {
  const s = scale;
  const sway = Math.sin(tSec * 1.4) * 10 * s;

  ctx.save();
  ctx.translate(cx, groundY);

  // 1. Soft painterly translucent silk Ruqun skirt silhouette (graceful S-curve drapery)
  const skirtGrad = ctx.createLinearGradient(-46 * s, -350 * s, 68 * s, 20 * s);
  skirtGrad.addColorStop(0, "rgba(72, 76, 80, 0.30)");
  skirtGrad.addColorStop(0.45, "rgba(116, 120, 124, 0.48)");
  skirtGrad.addColorStop(0.82, "rgba(44, 48, 52, 0.40)");
  skirtGrad.addColorStop(1, "rgba(244, 239, 227, 0.08)");
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.moveTo(-18 * s, -342 * s); // nape/shoulder
  ctx.bezierCurveTo(-42 * s, -270 * s, -46 * s, -170 * s, -62 * s + sway * 0.8, 22 * s);
  ctx.lineTo(74 * s + sway * 0.4, 22 * s);
  ctx.bezierCurveTo(64 * s, -110 * s, 44 * s, -228 * s, 24 * s, -338 * s);
  ctx.closePath();
  ctx.fill();

  // Flowing soft vertical side-brush silk pleats (curved, tapering, luminous)
  const pleats = [
    [[-16, -264], [-28, -148], [-44 + sway * 0.05, 16]],
    [[2, -262], [-2, -142], [-10 + sway * 0.03, 18]],
    [[22, -262], [28, -140], [36 + sway * 0.02, 16]],
    [[34, -258], [46, -134], [58 + sway * 0.02, 14]],
  ];
  pleats.forEach((p, idx) => {
    drawCalligraphicStroke(ctx, p.map(([x, y]) => [x * s, y * s]), {
      widthStart: (idx === 1 ? 14 : 9) * s,
      widthEnd: (idx === 1 ? 5 : 3) * s,
      color: idx % 2 === 0 ? "#2E3134" : "#565B60",
      alpha: 0.44,
      taper: "both",
      seed: 120 + idx * 17,
    });
  });

  // 2. Gracefully curved outstretched water-sleeve (水袖柔垂并向前轻扬)
  const slvExt = (210 + sleeveSweep * 135) * s;
  ctx.save();
  // Translucent misty sleeve fabric
  ctx.fillStyle = "rgba(92, 96, 102, 0.24)";
  ctx.beginPath();
  ctx.moveTo(-12 * s, -326 * s);
  ctx.bezierCurveTo(-64 * s, -280 * s, -116 * s, -214 * s, -slvExt, -168 * s - sleeveSweep * 45 * s + sway * 0.8);
  ctx.quadraticCurveTo(-slvExt * 0.52, -160 * s + sway * 0.4, -22 * s, -210 * s);
  ctx.closePath();
  ctx.fill();
  // Crisp curved upper sleeve ink contour
  drawCalligraphicStroke(ctx, [
    [-12 * s, -326 * s],
    [-64 * s, -282 * s],
    [-122 * s, -222 * s - sleeveSweep * 18 * s],
    [-slvExt, -172 * s - sleeveSweep * 48 * s + sway * 0.8],
  ], {
    widthStart: 12 * s,
    widthEnd: 2.5 * s,
    color: "#222528",
    alpha: 0.72,
    taper: "end",
    seed: 211,
  });
  // Delicate raised left hand plucking/holding a crimson blossom
  drawCalligraphicStroke(ctx, [
    [-26 * s, -244 * s], [-88 * s, -264 * s], [-112 * s, -286 * s],
  ], { widthStart: 8 * s, widthEnd: 3.5 * s, color: "#282B2E", alpha: 0.75, taper: "end", seed: 233 });
  drawWetVermilionFlower(ctx, -114 * s, -292 * s, 9 * s, 505);
  ctx.restore();

  // 3. High Tang/Song Waist Ink Ribbon + Subtle Vermilion Tie
  ctx.fillStyle = "rgba(24, 26, 28, 0.86)";
  ctx.beginPath();
  ctx.roundRect(-28 * s, -268 * s, 56 * s, 11 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = "rgba(196, 46, 38, 0.86)";
  ctx.fillRect(-6 * s, -267 * s, 16 * s, 9 * s);
  // Flowing ribbon tail down skirt
  drawCalligraphicStroke(ctx, [
    [2 * s, -258 * s], [6 * s, -172 * s], [-4 * s + sway * 0.3, -64 * s],
  ], { widthStart: 5.5 * s, widthEnd: 2 * s, color: "#26282A", alpha: 0.62, taper: "end", seed: 277 });

  // 4. Elegant Negative-Space Maiden Head, Flowing Chignon & Hairpin
  ctx.fillStyle = "#F4EFE3";
  ctx.beginPath();
  ctx.ellipse(-6 * s, -396 * s, 26 * s, 33 * s, -0.10, 0, Math.PI * 2);
  ctx.fill();
  // Soft calligraphic jawline & nose profile facing left
  ctx.strokeStyle = "rgba(42, 46, 50, 0.72)";
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.arc(-6 * s, -396 * s, 26 * s, Math.PI * 0.52, Math.PI * 1.46);
  ctx.stroke();

  // Rich black ink classic coiled hair & sidebun (高挽青丝发髻)
  ctx.fillStyle = "#1C1E20";
  ctx.beginPath();
  ctx.ellipse(6 * s, -402 * s, 29 * s, 32 * s, 0.16, -Math.PI * 0.75, Math.PI * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(32 * s, -394 * s, 16 * s, 0, Math.PI * 2); ctx.fill();
  // Delicate hairpin & tiny vermilion flower pin
  ctx.strokeStyle = "#222426";
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(12 * s, -382 * s); ctx.lineTo(56 * s, -422 * s); ctx.stroke();
  ctx.fillStyle = "#C42E26";
  ctx.beginPath(); ctx.arc(24 * s, -402 * s, 5.5 * s, 0, Math.PI * 2); ctx.fill();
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
      const isClimax = scene === "rooftop-dawn" || shot?.paletteMood === "climax";
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      // 1. Xuan Paper + Dramatic Wet-Ink Cloud Canopy + Misty Distant Peaks
      fillPaperSurface(bgCtx, bw, bh, "xuan-paper");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      bgCtx.save();
      const skyGrad = bgCtx.createLinearGradient(0, 0, 0, bh * 0.56);
      skyGrad.addColorStop(0, isRain ? "rgba(62, 82, 98, 0.44)" : "rgba(76, 80, 84, 0.28)");
      skyGrad.addColorStop(0.55, isRain ? "rgba(96, 114, 126, 0.18)" : "rgba(120, 124, 126, 0.10)");
      skyGrad.addColorStop(1, "rgba(244, 239, 227, 0)");
      bgCtx.fillStyle = skyGrad;
      bgCtx.fillRect(0, 0, bw, bh * 0.62);

      for (let i = 0; i < 7; i++) {
        const cy = 62 + i * 48;
        const cx = ((i * 320 + tSec * 15) % (W + 460)) - 140;
        const g = bgCtx.createRadialGradient(cx, cy, 12, cx, cy, 360);
        g.addColorStop(0, isRain ? "rgba(54, 72, 88, 0.22)" : "rgba(66, 70, 74, 0.14)");
        g.addColorStop(1, "rgba(66, 70, 74, 0)");
        bgCtx.fillStyle = g;
        bgCtx.beginPath(); bgCtx.ellipse(cx, cy, 380, 46, -0.15, 0, Math.PI * 2); bgCtx.fill();
      }

      drawShanShuiMount(bgCtx, {
        width: bw,
        baseY: bh * 0.66,
        peakHeight: H * 0.22,
        seed: 21 + shotIndex * 7,
        color: "rgba(94, 102, 108, 0.18)",
        strokeColor: "rgba(44, 48, 52, 0.20)",
        layers: 6,
      });
      const mist = bgCtx.createLinearGradient(0, H * 0.54, 0, H * 0.88);
      mist.addColorStop(0, "rgba(244, 239, 227, 0.08)");
      mist.addColorStop(0.42, "rgba(244, 239, 227, 0.82)");
      mist.addColorStop(1, "rgba(244, 239, 227, 0.94)");
      bgCtx.fillStyle = mist;
      bgCtx.fillRect(0, H * 0.52, bw, H * 0.52);
      bgCtx.restore();

      // 2. Vertical Poetic Calligraphy Inscription
      worldCtx.save();
      worldCtx.fillStyle = "rgba(30, 32, 36, 0.80)";
      worldCtx.font = `700 ${isPortrait ? 52 : 46}px 'STKaiti', 'KaiTi', 'Source Han Serif SC', serif`;
      const poemTitle = isClimax ? ["破", "晓"] : isRain ? ["雨", "归"] : ["余", "温"];
      poemTitle.forEach((ch, idx) => worldCtx.fillText(ch, W * 0.14, H * 0.18 + idx * 56));
      worldCtx.strokeStyle = "#C42E26";
      worldCtx.lineWidth = 2.2;
      worldCtx.strokeRect(W * 0.14 + 9, H * 0.18 + poemTitle.length * 56 - 22, 24, 24);
      worldCtx.fillStyle = "#C42E26";
      worldCtx.font = "700 13px serif";
      worldCtx.fillText("镜", W * 0.14 + 14, H * 0.18 + poemTitle.length * 56 - 5);
      worldCtx.restore();

      // 3. Expressive Diagonal Dry-Brush Plum Branches + Wet Vermilion Blossoms
      const bRightX = W * 0.78;
      const inkCol = tokens.ink || "#1F2124";
      drawDryInkBranch(worldCtx, bRightX - 10 * u, H * 0.86, bRightX - 56 * u, H * 0.04, { wStart: 36 * u, wEnd: 13 * u, seed: 41, color: inkCol });
      drawDryInkBranch(worldCtx, bRightX - 38 * u, H * 0.44, W * 0.44, H * 0.48, { wStart: 20 * u, wEnd: 5 * u, seed: 73, color: inkCol });
      drawDryInkBranch(worldCtx, bRightX - 52 * u, H * 0.28, W * 0.98, H * 0.12, { wStart: 18 * u, wEnd: 5 * u, seed: 89, color: inkCol });
      drawDryInkBranch(worldCtx, W * 0.20, H * 0.12, W * 0.48, H * 0.24, { wStart: 16 * u, wEnd: 4 * u, seed: 113, color: inkCol });

      const blossoms = [
        [W * 0.28, H * 0.16, 22], [W * 0.40, H * 0.20, 20], [W * 0.56, H * 0.46, 24],
        [W * 0.65, H * 0.45, 21], [W * 0.88, H * 0.16, 24], [W * 0.94, H * 0.13, 18],
      ];
      if (isClimax) {
        blossoms.push([W * 0.34, H * 0.18, 25], [W * 0.50, H * 0.47, 26], [W * 0.76, H * 0.24, 22], [W * 0.84, H * 0.20, 22]);
      }
      for (let i = 0; i < blossoms.length; i++) {
        const [bx, by, br] = blossoms[i];
        drawWetVermilionFlower(worldCtx, bx, by, br * u * (0.72 + shotProgress * 0.38 + beat * 0.22), 19 + i * 29);
      }

      // 4. Graceful Classical Ink Maiden
      const figX = W * (isPortrait ? 0.50 : 0.44);
      const figY = H * (isPortrait ? 0.65 : 0.84);
      const figScale = (isPortrait ? 1.18 : 1.32) * u * fScale;
      drawClassicalInkMaiden(worldCtx, figX, figY, {
        scale: figScale,
        tSec,
        sleeveSweep: isClimax ? 0.85 : 0.25 + beat * 0.4,
      });

      // 5. Pair of Gliding Swallows
      const swX = ((W * 0.14 + tSec * 36) % (W * 0.68)) + W * 0.08;
      drawInkSwallow(worldCtx, swX, H * 0.44 + Math.sin(tSec * 2.2) * 14 * u, 1.2 * u, tSec * 7.5);
      drawInkSwallow(worldCtx, swX - 48 * u, H * 0.51 + Math.cos(tSec * 2.1) * 10 * u, 0.9 * u, tSec * 7.5 + 1.4);

      // 6. Swirling Vermilion Petals & Rain
      foreCtx.save();
      for (let i = 0; i < (isClimax ? 24 : 12); i++) {
        const px = ((rand(i * 41 + 9) * bw - tSec * (48 + (i % 4) * 18)) % bw + bw) % bw;
        const py = (rand(i * 67 + 13) * bh * 0.78 + tSec * (30 + (i % 3) * 14)) % (bh * 0.78);
        foreCtx.save();
        foreCtx.translate(px, py);
        foreCtx.rotate(tSec * 1.5 + i);
        foreCtx.fillStyle = tokens.vermilion || "rgba(196, 46, 38, 0.82)";
        foreCtx.beginPath(); foreCtx.ellipse(0, 0, 10 * u, 4.8 * u, 0, 0, Math.PI * 2); foreCtx.fill();
        foreCtx.restore();
      }
      foreCtx.restore();

      const hw = Math.min(W - 32, 176 * figScale);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 410 * figScale);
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
