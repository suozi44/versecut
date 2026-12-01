/**
 * Style 11: Traditional Chinese Shadow Puppet Theater (中国传统皮影戏 · v5 Mastercraft)
 *
 * Authentic backlit translucent leather shadow-play cinema:
 *   - Warm glowing oil-lamp backlit white linen screen (`shadow-screen`) whose hue shifts across
 *     narrative moods (amber candlelight -> crimson dusk -> silver moonlit night);
 *   - Translucent dyed-oxhide puppets (crimson, jade-green, ochre-gold, carbon-ink) rendered with
 *     `multiply` overlap darkening so overlapping articulated sleeves naturally cast deeper crimson tones
 *     while carved scrollwork cutouts shine brightest with pure lantern light;
 *   - Expressive carved side-profile shadow beauty (delicate phoenix eye, coral lip, ornate filigree
 *     headdress with dangling beaded hairpin 步摇, swaying bamboo manipulation rods 操纵杆);
 *   - Backlit carved circular moon-window lantern + delicate plum branch + traditional carved theater rail;
 *   - Paired with `shadow-plaque` dark-wood carved gold theater calligraphy plaque.
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, fillPaperSurface, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "shadow-puppet",
  name: "Shadow Puppet Theater",
  nameZh: "中国传统皮影戏",
  tokens: {
    bgBase: "#E8DEC4",
    ink: "#1E140E",
    crimson: "#B8241C",
    jade: "#3A725A",
    gold: "#D69C3A",
    lampWarm: "#FFF2C2",
  },
  optical: {
    bgBlurPx: 0.4,
    foreBlurPx: 1.2,
    vignetteOpacity: 0.34,
    lightOpacity: 0.14,
    lightColor: "rgba(255, 224, 148, 0.85)",
    flashColor: "rgba(255, 232, 162, 0.82)",
    grainOpacity: 0.045,
  },
};

function drawCarvedMoonWindow(ctx, cx, cy, r, tSec) {
  ctx.save();
  ctx.translate(cx, cy);

  // Backlit glowing moon halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.65);
  halo.addColorStop(0, "rgba(255, 252, 222, 0.98)");
  halo.addColorStop(0.45, "rgba(255, 224, 134, 0.68)");
  halo.addColorStop(0.85, "rgba(222, 152, 68, 0.16)");
  halo.addColorStop(1, "rgba(222, 152, 68, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
  ctx.fill();

  // Outer carved ochre leather moon-frame ring with bright punched holes
  ctx.strokeStyle = "rgba(154, 92, 34, 0.86)";
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(74, 42, 16, 0.82)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.29, 0, Math.PI * 2);
  ctx.arc(0, 0, r * 1.07, 0, Math.PI * 2);
  ctx.stroke();

  // Luminous punched cutouts along the carved outer frame (镂空最亮!)
  ctx.fillStyle = "#FFF8DC";
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + tSec * 0.03;
    const px = Math.cos(a) * r * 1.18;
    const py = Math.sin(a) * r * 1.18;
    ctx.beginPath();
    ctx.arc(px, py, i % 2 === 0 ? 5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner bright silk moon disc + delicate hanging thread
  ctx.strokeStyle = "rgba(120, 74, 30, 0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.65);
  ctx.lineTo(0, -r * 0.78);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 246, 200, 0.92)";
  ctx.strokeStyle = "rgba(156, 102, 38, 0.88)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle carved plum twig & five-petal blossoms crossing lower moon
  ctx.strokeStyle = "#5A2E14";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-r * 1.22, r * 0.88);
  ctx.lineTo(-r * 0.32, r * 0.62);
  ctx.lineTo(r * 0.56, r * 0.16);
  ctx.stroke();
  for (const [bx, by] of [[-r * 0.25, r * 0.54], [r * 0.24, r * 0.34], [r * 0.54, r * 0.14], [-r * 0.42, r * 0.82]]) {
    ctx.fillStyle = "#FFF8E2";
    ctx.strokeStyle = "#A62820";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#C62E24";
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCarvedAuspiciousCloud(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(186, 146, 86, 0.42)";
  ctx.strokeStyle = "rgba(92, 58, 26, 0.76)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-120, 32);
  ctx.bezierCurveTo(-136, -24, -76, -54, -44, -22);
  ctx.bezierCurveTo(-24, -76, 56, -78, 72, -24);
  ctx.bezierCurveTo(118, -32, 142, 12, 108, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Carved spiral cutouts inside cloud
  ctx.strokeStyle = "rgba(255, 246, 214, 0.72)";
  ctx.lineWidth = 2.5;
  for (const [cx, cy, rr] of [[-62, 2, 18], [14, -18, 24], [76, 8, 16]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the articulated translucent shadow-puppet beauty in refined side profile
 * (inspired directly by benchmark frame 10 & 11):
 * carved black-leather filigree coiffure, golden beaded buyao hairpin, translucent crimson
 * overlapping silk sleeves (`multiply` darkening), and gently trembling bamboo manipulation rods!
 */
function drawShadowBeautyPuppet(ctx, cx, cy, { scale = 1, tSec = 0, nod = 0, armRaise = 0 }) {
  const s = scale;
  const tremor = Math.sin(tSec * 14) * 1.6 * s + Math.cos(tSec * 9.3) * 1.1 * s; // Authentic puppet rod micro-tremor!
  const breath = Math.sin(tSec * 2.2) * 5 * s;

  ctx.save();
  ctx.translate(cx + tremor, cy + breath);
  ctx.scale(s, s);

  // Soft warm projection shadow cast onto linen screen
  ctx.save();
  ctx.shadowColor = "rgba(42, 22, 8, 0.24)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;

  // 1. Torso & Translucent Crimson Dyed-Oxhide Robe (multiply blend for authentic leather overlap!)
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(186, 36, 28, 0.82)";
  ctx.strokeStyle = "#3A140C";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-48, 36);
  ctx.quadraticCurveTo(0, 12, 46, 36);
  ctx.lineTo(74, 248);
  ctx.lineTo(-78, 248);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Carved light-transmitting collar trim & geometric fretwork
  ctx.strokeStyle = "rgba(255, 244, 210, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, 46); ctx.lineTo(0, 82); ctx.lineTo(36, 46);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-28 + i * 18, 126 + (i % 2) * 18, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Articulated Upper & Lower Translucent Crimson Sleeve (overlaps torso -> naturally darker!)
  const armAngle = -0.35 - armRaise * 0.55 + Math.sin(tSec * 2.8) * 0.08;
  ctx.save();
  ctx.translate(-12, 68);
  ctx.rotate(armAngle);
  ctx.fillStyle = "rgba(178, 32, 26, 0.80)";
  ctx.strokeStyle = "#3A140C";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-24, -18, 148, 48, 20);
  ctx.fill();
  ctx.stroke();
  // Carved scroll cutout on sleeve
  ctx.strokeStyle = "rgba(255, 242, 206, 0.72)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(44, 6, 12, 0, Math.PI * 1.5);
  ctx.arc(82, 6, 10, 0, Math.PI * 1.5);
  ctx.stroke();
  // Joint pin dot
  ctx.fillStyle = "#2A120A";
  ctx.beginPath(); ctx.arc(0, 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore(); // end multiply

  // 3. Articulated Carved Head & Filigree Headdress (tilts gracefully with lyrics)
  ctx.save();
  ctx.translate(4, 26);
  ctx.rotate(nod * 0.16 + Math.sin(tSec * 1.9) * 0.04);

  // Delicate translucent ivory carved profile silhouette facing RIGHT
  ctx.fillStyle = "rgba(248, 238, 212, 0.78)";
  ctx.strokeStyle = "#24160E";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 8);
  ctx.lineTo(-26, -120);
  ctx.quadraticCurveTo(38, -118, 56, -78); // forehead
  ctx.lineTo(64, -56); // delicate nose bridge
  ctx.lineTo(54, -44); // under nose
  ctx.quadraticCurveTo(58, -32, 52, -24); // upper & lower lips
  ctx.quadraticCurveTo(44, -4, 18, 4); // graceful chin
  ctx.lineTo(14, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Phoenix eye, arched brow & crimson lip (traditional shadow-play iconography!)
  ctx.strokeStyle = "#1E140E";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(14, -84); ctx.quadraticCurveTo(34, -92, 48, -80); // brow
  ctx.stroke();
  ctx.fillStyle = "#1E140E";
  ctx.beginPath();
  ctx.ellipse(32, -68, 12, 4.5, 0.1, 0, Math.PI * 2); // phoenix eye
  ctx.fill();
  ctx.fillStyle = "#FFF8E0";
  ctx.beginPath(); ctx.arc(36, -69, 2.2, 0, Math.PI * 2); ctx.fill();
  // Red coral lip
  ctx.fillStyle = "#C82820";
  ctx.beginPath();
  ctx.ellipse(52, -30, 7, 5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Dangling gold-jade earring
  ctx.strokeStyle = "#B6842A";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-8, -36); ctx.lineTo(-8, -8); ctx.stroke();
  ctx.fillStyle = "#D43228";
  ctx.beginPath(); ctx.arc(-8, -6, 6, 0, Math.PI * 2); ctx.fill();

  // Ornate Black Carved Hair Coiffure & Filigree Scrollwork Cutouts (镂空云纹发髻)
  ctx.fillStyle = "#221814";
  ctx.strokeStyle = "#140E0B";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, -98);
  ctx.bezierCurveTo(22, -162, -68, -168, -76, -94);
  ctx.bezierCurveTo(-84, -36, -54, 14, -22, 22);
  ctx.lineTo(6, -24);
  ctx.quadraticCurveTo(-18, -64, 24, -94);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top coiled chignon bun
  ctx.beginPath();
  ctx.ellipse(-42, -164, 42, 28, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bright backlit scrollwork cutouts inside hair (镂空透白光!)
  ctx.strokeStyle = "#FFF6D8";
  ctx.lineWidth = 3;
  for (const [sx, sy, sr] of [[-38, -108, 14], [-48, -66, 16], [-30, -34, 11], [-44, -164, 13]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  // Floral hair pins + swaying beaded buyao tassel (步摇珠串)
  for (const [fx, fy, col] of [[-12, -142, "#D43228"], [8, -124, "#ECE0B2"], [-62, -138, "#6A9E78"]]) {
    ctx.fillStyle = col;
    ctx.strokeStyle = "#24160E";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(fx, fy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFF6D4";
    ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Swaying Buyao gold stem & crimson beads
  const buyaoSway = Math.sin(tSec * 4.5) * 8;
  ctx.strokeStyle = "#C69436";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-48, -158);
  ctx.quadraticCurveTo(-104, -172, -132 + buyaoSway, -142);
  ctx.stroke();
  for (let b = 0; b < 4; b++) {
    const bx = -114 - b * 7 + buyaoSway * (0.7 + b * 0.12);
    const by = -140 + b * 16;
    ctx.fillStyle = b % 2 === 0 ? "#C82C22" : "#E6B442";
    ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore(); // end head

  // 4. Authentic Thin Dark Bamboo Manipulation Rods (操纵杆)
  ctx.strokeStyle = "rgba(42, 28, 18, 0.72)";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(42, 22);
  ctx.lineTo(52, 290);
  ctx.moveTo(92 + armRaise * 20, 48 - armRaise * 40);
  ctx.lineTo(138, 290);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function createShadowPuppetStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'STKaiti', 'KaiTi', 'Source Han Serif SC', Georgia, serif",
        color: tokens.lampWarm || "#F6E2B0",
        accentColor: tokens.gold || "#FFD470",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 700,
        letterSpacingEm: isPortrait ? 0 : 0.10,
        carrier: "shadow-plaque",
        textShadow: "0 2px 10px rgba(240, 178, 72, 0.45)",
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
      const isWarmClimax = scene === "rooftop-dawn" || shot?.paletteMood === "climax";

      // 1. Backlit White Linen Shadow-Play Screen + Shifting Theater Oil-Lamp Glow
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      fillPaperSurface(bgCtx, bw, bh, "shadow-screen");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      const lampX = bw * (isPortrait ? 0.54 : 0.62);
      const lampY = bh * (isPortrait ? 0.36 : 0.44);
      const lamp = bgCtx.createRadialGradient(lampX, lampY, 20 * u, lampX, lampY, Math.max(bw, bh) * 0.72);
      if (isWarmClimax) {
        lamp.addColorStop(0, "rgba(255, 246, 192, 0.85)");
        lamp.addColorStop(0.45, "rgba(244, 186, 102, 0.36)");
        lamp.addColorStop(1, "rgba(56, 34, 18, 0.62)");
      } else {
        lamp.addColorStop(0, "rgba(255, 250, 224, 0.76)");
        lamp.addColorStop(0.48, "rgba(222, 206, 168, 0.25)");
        lamp.addColorStop(1, "rgba(44, 34, 22, 0.58)");
      }
      bgCtx.fillStyle = lamp;
      bgCtx.fillRect(0, 0, bw, bh);

      drawCarvedAuspiciousCloud(bgCtx, overscan + W * 0.72 + Math.sin(tSec * 0.5) * 24 * u, overscan + H * 0.64, (isPortrait ? 0.9 : 1.15) * u);
      drawCarvedAuspiciousCloud(bgCtx, overscan + W * 0.24 - Math.sin(tSec * 0.4) * 18 * u, overscan + H * 0.24, 0.75 * u);

      // 2. Backlit Carved Moon-Window Lantern + Jade Tea Bowl / Theater Props
      const moonX = W * (isPortrait ? 0.66 : 0.68);
      const moonY = H * (isPortrait ? 0.28 : 0.43);
      const moonR = (isPortrait ? 150 : 185) * u * (1 + beat * 0.04);
      drawCarvedMoonWindow(worldCtx, moonX, moonY, moonR, tSec);

      // 3. Articulated Translucent Dyed-Leather Shadow Beauty Puppet
      const pupX = W * (isPortrait ? 0.38 : 0.28);
      const pupY = H * (isPortrait ? 0.54 : 0.62);
      const pupScale = (isPortrait ? 1.44 : 1.78) * u * fScale;
      drawShadowBeautyPuppet(worldCtx, pupX, pupY, {
        scale: pupScale,
        tSec,
        nod: scene === "paper-letter" ? 0.38 : -0.10 + Math.sin(shotProgress * Math.PI) * 0.28,
        armRaise: isWarmClimax ? 0.85 : 0.38 + beat * 0.4,
      });

      worldCtx.save();
      const cupX = W * (isPortrait ? 0.60 : 0.46);
      const cupY = H - (isPortrait ? 126 : 108) * u;
      worldCtx.fillStyle = tokens.jade !== DEFAULT_META.tokens.jade ? tokens.jade : "rgba(86, 146, 122, 0.52)";
      worldCtx.strokeStyle = "#2E4A3E";
      worldCtx.lineWidth = 3.5 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(cupX - 46 * u, cupY - 40 * u);
      worldCtx.lineTo(cupX + 46 * u, cupY - 40 * u);
      worldCtx.quadraticCurveTo(cupX + 38 * u, cupY, cupX + 20 * u, cupY + 6 * u);
      worldCtx.lineTo(cupX - 20 * u, cupY + 6 * u);
      worldCtx.quadraticCurveTo(cupX - 38 * u, cupY, cupX - 46 * u, cupY - 40 * u);
      worldCtx.closePath();
      worldCtx.fill(); worldCtx.stroke();
      worldCtx.strokeStyle = "rgba(255, 246, 214, 0.72)";
      worldCtx.lineWidth = 2 * u;
      worldCtx.beginPath(); worldCtx.moveTo(cupX - 34 * u, cupY - 26 * u); worldCtx.lineTo(cupX + 34 * u, cupY - 26 * u); worldCtx.stroke();
      worldCtx.restore();

      const railH = (isPortrait ? 110 : 94) * u;
      worldCtx.save();
      worldCtx.fillStyle = "rgba(42, 24, 12, 0.82)";
      worldCtx.fillRect(0, H - railH, W, railH);
      worldCtx.strokeStyle = "rgba(182, 134, 68, 0.55)";
      worldCtx.lineWidth = 4 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(0, H - railH); worldCtx.lineTo(W, H - railH);
      worldCtx.moveTo(0, H - railH + 14 * u); worldCtx.lineTo(W, H - railH + 14 * u);
      worldCtx.stroke();
      for (let x = 28 * u; x < W; x += 96 * u) {
        worldCtx.strokeRect(x, H - railH + 22 * u, 68 * u, railH - 36 * u);
      }
      worldCtx.restore();

      foreCtx.save();
      for (let i = 0; i < 16; i++) {
        const px = (rand(i * 41 + 9) * bw + tSec * 18) % bw;
        const py = (rand(i * 71 + 13) * bh * 0.76 - tSec * 12 + bh) % (bh * 0.76);
        foreCtx.fillStyle = "rgba(255, 240, 184, 0.42)";
        foreCtx.beginPath();
        foreCtx.arc(px, py, (2.5 + rand(i * 19) * 3.5) * u, 0, Math.PI * 2);
        foreCtx.fill();
      }
      foreCtx.restore();

      const bwHero = Math.min(W - 32, 220 * pupScale);
      const bhHero = Math.min(geometry.safeZone.heroZone.bottom - 24, 330 * pupScale);
      return {
        heroBounds: [{
          id: "shadow-beauty",
          label: "传统皮影美人",
          x: clamp(pupX - bwHero * 0.5, 16, W - bwHero - 16),
          y: clamp(pupY - bhHero * 0.56, 16, geometry.safeZone.heroZone.bottom - bhHero),
          w: bwHero,
          h: bhHero,
        }],
      };
    },
  };
}
