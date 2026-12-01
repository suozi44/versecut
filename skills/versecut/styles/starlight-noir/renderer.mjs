/**
 * Style 02: Starlight Noir Anime Cinema (星海暮光电影风 · v5 Mastercraft)
 *
 * Inspired by Makoto Shinkai twilight-sky & luminous rain-bokeh anime cinema:
 *   - Multi-layered volumetric twilight clouds catching warm rose-gold & cobalt horizon light;
 *   - Luminous twin-tail comet streaking across starry deep-indigo vault + soft out-of-focus city bokeh;
 *   - Expressive anime side-profile protagonist with sculpted hair strands, warm rim-lighting,
 *     glistening upturned eyes gazing at the comet, and wind-blown terracotta scarf;
 *   - Delicate celestial astrolabe ring & glowing floating stardust particles;
 *   - Paired with `starlight-glass` translucent luminous cinema subtitles.
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "starlight-noir",
  name: "Starlight Twilight Cinema",
  nameZh: "星海暮光电影风",
  tokens: {
    bgBase: "#0C1126",
    twilightTop: "#0B1028",
    twilightMid: "#2A2B5E",
    horizonGold: "#F5A668",
    rimGold: "#FFE6B0",
    scarfGlow: "#E86A54",
  },
  optical: {
    bgBlurPx: 0.4,
    foreBlurPx: 2.2,
    vignetteOpacity: 0.24,
    lightOpacity: 0.20,
    lightColor: "rgba(255, 214, 152, 0.82)",
    flashColor: "rgba(255, 232, 188, 0.85)",
    grainOpacity: 0.028,
  },
};

function drawVolumetricCloud(ctx, cx, cy, w, h, { topCol, midCol, rimCol, seed = 11 }) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    const u = i / 7 - 0.5;
    const px = u * w;
    const py = -Math.cos(u * Math.PI) * h * 0.48 + (rand(seed + i * 29) - 0.5) * h * 0.25;
    const rr = h * (0.48 + Math.cos(u * Math.PI) * 0.42);
    const g = ctx.createRadialGradient(px, py - rr * 0.28, rr * 0.1, px, py, rr);
    g.addColorStop(0, rimCol);
    g.addColorStop(0.45, topCol);
    g.addColorStop(1, midCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws an expressive anime-cinema side-profile character backlit by twilight comet light:
 * sculpted bangs & flowing hair strands, golden edge rim-light, clear anime eye with star catchlight,
 * soft blush, winter coat & animated wind-swept scarf.
 */
function drawAnimeSilhouetteHero(ctx, cx, groundY, { scale = 1, tSec = 0, beat = 0, holdLantern = false }) {
  const s = scale;
  const wind = Math.sin(tSec * 2.6) * 14 * s + beat * 12 * s;
  const breath = Math.sin(tSec * 1.9) * 3 * s;

  ctx.save();
  ctx.translate(cx, groundY + breath);
  ctx.scale(s, s);

  // Flowing backlit hair ribbons trailing in the evening breeze
  ctx.fillStyle = "#181C34";
  for (let i = 0; i < 4; i++) {
    const off = i * 16;
    ctx.beginPath();
    ctx.moveTo(-18, -280 + off * 0.6);
    ctx.bezierCurveTo(-84, -264 + off, -138 - wind * 0.6, -242 + off * 1.2, -196 - wind * (0.9 + i * 0.12), -218 + off * 1.6);
    ctx.quadraticCurveTo(-124 - wind * 0.4, -220 + off * 0.8, -14, -252 + off * 0.5);
    ctx.closePath();
    ctx.fill();
    // Luminous gold twilight rim highlight on upper hair ribbon
    if (i === 0) {
      ctx.strokeStyle = "rgba(255, 224, 166, 0.88)";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-18, -280);
      ctx.bezierCurveTo(-84, -264, -138 - wind * 0.6, -242, -196 - wind * 0.9, -218);
      ctx.stroke();
    }
  }

  // Winter coat torso with glowing twilight edge rim-light
  const coatGrad = ctx.createLinearGradient(-56, -210, 62, 0);
  coatGrad.addColorStop(0, "#191E36");
  coatGrad.addColorStop(0.75, "#282F52");
  coatGrad.addColorStop(1, "#444872");
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-36, -206);
  ctx.quadraticCurveTo(0, -222, 42, -202);
  ctx.bezierCurveTo(64, -120, 74, -40, 82, 18);
  ctx.lineTo(-78, 18);
  ctx.bezierCurveTo(-68, -68, -54, -138, -36, -206);
  ctx.closePath();
  ctx.fill();
  // Crisp warm twilight rim along right shoulder & sleeve
  ctx.strokeStyle = "rgba(255, 220, 158, 0.85)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, -202);
  ctx.bezierCurveTo(64, -120, 74, -40, 82, 16);
  ctx.stroke();

  // Flowing Terracotta-Coral Scarf whipping back in the night breeze
  ctx.fillStyle = "#DC5B4A";
  ctx.beginPath();
  ctx.moveTo(-26, -216);
  ctx.bezierCurveTo(-88, -200, -148 - wind * 0.5, -182, -214 - wind, -158);
  ctx.lineTo(-200 - wind, -126);
  ctx.bezierCurveTo(-136 - wind * 0.5, -152, -74, -168, -20, -186);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#E86E5A";
  ctx.beginPath(); ctx.roundRect(-34, -220, 76, 32, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255, 226, 178, 0.65)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Delicate Anime Side-Profile Head gazing slightly upward toward the comet
  ctx.save();
  ctx.translate(6, -278);
  ctx.rotate(-0.10);
  // Warm twilight-lit anime side face silhouette (forehead, delicate nose, lips, chin)
  ctx.fillStyle = "#F6DFC8";
  ctx.beginPath();
  ctx.moveTo(-22, 42);
  ctx.lineTo(-24, -42);
  ctx.quadraticCurveTo(26, -48, 42, -16); // forehead
  ctx.lineTo(48, 2); // delicate anime nose tip
  ctx.lineTo(41, 10); // philtrum
  ctx.quadraticCurveTo(45, 17, 40, 22); // lips
  ctx.quadraticCurveTo(32, 36, 10, 40); // chin
  ctx.lineTo(6, 56);
  ctx.closePath();
  ctx.fill();
  // Warm golden edge highlight on nose bridge & forehead
  ctx.strokeStyle = "#FFF4D2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, -36); ctx.quadraticCurveTo(40, -24, 42, -16); ctx.lineTo(48, 2);
  ctx.stroke();

  // Soft anime cheek blush
  const bl = ctx.createRadialGradient(22, 12, 2, 22, 12, 14);
  bl.addColorStop(0, "rgba(244, 126, 134, 0.48)"); bl.addColorStop(1, "rgba(244, 126, 134, 0)");
  ctx.fillStyle = bl; ctx.beginPath(); ctx.arc(22, 12, 14, 0, Math.PI * 2); ctx.fill();

  // Glistening Upturned Anime Eye reflecting starlight!
  ctx.fillStyle = "#1A1E38";
  ctx.beginPath(); ctx.ellipse(27, -6, 7.5, 10.5, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5C84D6";
  ctx.beginPath(); ctx.ellipse(28, -4, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FFFDF4";
  ctx.beginPath(); ctx.arc(30, -10, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(25, -1, 1.5, 0, Math.PI * 2); ctx.fill();
  // Delicate upper eyelash
  ctx.strokeStyle = "#141628";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(16, -15); ctx.quadraticCurveTo(27, -21, 37, -14); ctx.stroke();

  // Sculpted Anime Hair Crown & Side Locks catching twilight highlights
  ctx.fillStyle = "#1C213E";
  ctx.beginPath();
  ctx.arc(-4, -14, 52, Math.PI * 0.52, Math.PI * 1.92);
  ctx.lineTo(46, -24);
  ctx.quadraticCurveTo(22, -32, 12, -8);
  ctx.quadraticCurveTo(4, 24, -14, 38);
  ctx.closePath();
  ctx.fill();
  // Shinkai-style soft violet-gold hair sheen arc
  ctx.strokeStyle = "rgba(255, 214, 168, 0.72)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-2, -16, 48, -Math.PI * 0.72, -Math.PI * 0.14);
  ctx.stroke();
  ctx.restore();

  // Warm Glowing Lantern in Hand (when walking / lantern scene)
  if (holdLantern) {
    const lx = 96;
    const ly = -96;
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 118);
    lg.addColorStop(0, "rgba(255, 244, 198, 0.85)");
    lg.addColorStop(0.42, "rgba(248, 178, 92, 0.32)");
    lg.addColorStop(1, "rgba(248, 178, 92, 0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, 118, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2E2634";
    ctx.lineWidth = 4;
    ctx.strokeRect(lx - 14, ly - 20, 28, 38);
    ctx.fillStyle = "#FFF4C4";
    ctx.fillRect(lx - 11, ly - 17, 22, 32);
  }
  ctx.restore();
}

export function createStarlightNoirStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.rimGold || "#FFF6E6",
        accentColor: tokens.horizonGold || "#FFB676",
        sizePx: isPortrait ? 96 : tier === "hero" ? 68 : 58,
        weight: 700,
        letterSpacingEm: isPortrait ? 0 : 0.08,
        carrier: "starlight-glass",
        scrimBg: "rgba(10, 14, 34, 0.56)",
        textShadow: "0 4px 18px rgba(8, 10, 26, 0.85), 0 0 24px rgba(255, 190, 128, 0.35)",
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
      const isClimax = scene === "rooftop-dawn" || shot?.paletteMood === "climax";

      // 1. Makoto Shinkai Twilight Sky Gradient
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      const sky = bgCtx.createLinearGradient(0, 0, 0, bh);
      sky.addColorStop(0, tokens.twilightTop || "#0A0F28");
      sky.addColorStop(0.38, isClimax ? "#262862" : (tokens.twilightMid || "#161B44"));
      sky.addColorStop(0.68, isClimax ? "#8E4A74" : "#3E3468");
      sky.addColorStop(0.86, isClimax ? (tokens.horizonGold || "#F49E66") : "#B86E6A");
      sky.addColorStop(1, tokens.bgBase || "#181B34");
      bgCtx.fillStyle = sky;
      bgCtx.fillRect(0, 0, bw, bh);
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      // Twinkling crisp starfield in upper sky
      for (let i = 0; i < 72; i++) {
        const sx = rand(i * 43 + 7) * bw;
        const sy = rand(i * 89 + 19) * bh * 0.58;
        const tw = 0.45 + 0.55 * Math.sin(tSec * 2.4 + i);
        bgCtx.fillStyle = i % 5 === 0 ? `rgba(255,232,178,${tw})` : `rgba(220,234,255,${tw * 0.85})`;
        bgCtx.beginPath();
        bgCtx.arc(sx, sy, i % 9 === 0 ? 2.6 : 1.3, 0, Math.PI * 2);
        bgCtx.fill();
      }

      // Luminous Split-Tail Comet streaking across the twilight vault!
      const cx0 = overscan + W * (0.20 + shotProgress * 0.14);
      const cy0 = overscan + H * (0.14 + shotProgress * 0.05);
      const cx1 = cx0 + W * 0.48;
      const cy1 = cy0 + H * 0.14;
      const cg = bgCtx.createLinearGradient(cx0, cy0, cx1, cy1);
      cg.addColorStop(0, "rgba(182, 224, 255, 0)");
      cg.addColorStop(0.65, "rgba(182, 224, 255, 0.48)");
      cg.addColorStop(1, "rgba(255, 248, 224, 0.96)");
      bgCtx.strokeStyle = cg;
      bgCtx.lineWidth = 6 + beat * 4;
      bgCtx.lineCap = "round";
      bgCtx.beginPath(); bgCtx.moveTo(cx0, cy0); bgCtx.lineTo(cx1, cy1); bgCtx.stroke();
      const head = bgCtx.createRadialGradient(cx1, cy1, 2, cx1, cy1, 46);
      head.addColorStop(0, "rgba(255,255,248,1)");
      head.addColorStop(0.35, "rgba(186,226,255,0.65)");
      head.addColorStop(1, "rgba(186,226,255,0)");
      bgCtx.fillStyle = head;
      bgCtx.beginPath(); bgCtx.arc(cx1, cy1, 46, 0, Math.PI * 2); bgCtx.fill();

      // Volumetric twilight thunderhead clouds rim-lit with warm coral & gold!
      drawVolumetricCloud(bgCtx, overscan + W * 0.74, overscan + H * 0.56, W * 0.48, H * 0.24, {
        rimCol: "rgba(255, 212, 166, 0.82)",
        topCol: "rgba(218, 126, 134, 0.55)",
        midCol: "rgba(44, 38, 86, 0)",
        seed: 21,
      });
      drawVolumetricCloud(bgCtx, overscan + W * 0.22, overscan + H * 0.62, W * 0.42, H * 0.20, {
        rimCol: "rgba(255, 200, 154, 0.68)",
        topCol: "rgba(154, 96, 138, 0.44)",
        midCol: "rgba(32, 30, 72, 0)",
        seed: 57,
      });

      // Distant Tokyo-style twilight city lights & shimmering water reflection
      const horY = overscan + H * (isPortrait ? 0.62 : 0.72);
      bgCtx.fillStyle = "#10142A";
      bgCtx.fillRect(0, horY, bw, bh - horY);
      for (let i = 0; i < 42; i++) {
        const bx = overscan + i * (W / 38);
        const bh2 = 18 + rand(i * 31) * 76;
        bgCtx.fillStyle = "#12162E";
        bgCtx.fillRect(bx, horY - bh2, W / 36, bh2);
        if (i % 2 === 0) {
          bgCtx.fillStyle = i % 4 === 0 ? "rgba(255, 214, 136, 0.72)" : "rgba(164, 214, 255, 0.58)";
          bgCtx.fillRect(bx + 8, horY - bh2 + 10, 5, 4);
        }
      }

      // 2. Subtle Celestial Astrolabe Ring & Expressive Anime Protagonist on World Layer
      const ringCx = W * (isPortrait ? 0.58 : 0.64);
      const ringCy = H * (isPortrait ? 0.34 : 0.42);
      const ringR = (isPortrait ? 210 : 250) * (1 + beat * 0.04);
      worldCtx.save();
      worldCtx.translate(ringCx, ringCy);
      worldCtx.rotate(tSec * 0.08);
      worldCtx.strokeStyle = "rgba(255, 224, 168, 0.26)";
      worldCtx.lineWidth = 1.8;
      worldCtx.beginPath(); worldCtx.arc(0, 0, ringR, 0, Math.PI * 2); worldCtx.stroke();
      worldCtx.setLineDash([6, 10]);
      worldCtx.beginPath(); worldCtx.arc(0, 0, ringR * 0.82, 0, Math.PI * 2); worldCtx.stroke();
      worldCtx.restore();

      // Rooftop railing silhouette
      const railY = H * (isPortrait ? 0.62 : 0.78);
      worldCtx.strokeStyle = "rgba(24, 28, 52, 0.88)";
      worldCtx.lineWidth = 6;
      worldCtx.beginPath(); worldCtx.moveTo(0, railY); worldCtx.lineTo(W, railY); worldCtx.stroke();

      const hx = W * (isPortrait ? 0.44 : 0.38);
      const hy = H * (isPortrait ? 0.64 : 0.82);
      const hScale = (isPortrait ? 1.16 : 1.34) * u * fScale;
      drawAnimeSilhouetteHero(worldCtx, hx, hy, {
        scale: hScale,
        tSec,
        beat,
        holdLantern: scene === "alley-lantern" || scene === "paper-letter",
      });

      // 3. Soft Out-of-Focus Luminous City Bokeh Orbs & Starlight Motes in Foreground
      foreCtx.save();
      const bokehCols = ["rgba(255,212,138,0.28)", "rgba(255,156,168,0.22)", "rgba(146,204,255,0.24)"];
      for (let i = 0; i < 16; i++) {
        const bx = ((rand(i * 47 + 5) * bw + tSec * 22) % bw);
        const by = ((rand(i * 73 + 11) * bh * 0.76 - tSec * 14 + bh) % (bh * 0.76));
        const br = (10 + rand(i * 29) * 28) * u;
        foreCtx.fillStyle = bokehCols[i % bokehCols.length];
        foreCtx.beginPath(); foreCtx.arc(bx, by, br, 0, Math.PI * 2); foreCtx.fill();
      }
      foreCtx.restore();

      const hw = Math.min(W - 32, 220 * hScale);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 340 * hScale);
      return {
        heroBounds: [{
          id: "starlight-hero",
          label: "星海电影主角",
          x: clamp(hx - hw * 0.48, 16, W - hw - 16),
          y: clamp(hy - hh, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
