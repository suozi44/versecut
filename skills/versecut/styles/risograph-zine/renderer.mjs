/**
 * Style 05: Risograph Indie Zine Print (孔版印刷 Risograph 风 · v5.1 Mastercraft)
 *
 * Refined after 1:1 visual audit against benchmark frames 15 & 16:
 *   - Eliminated bloated snowman white backdrop; replaced with tight 6px hand-cut paper-white rim
 *     hugging expressive head-neck-shoulder silhouettes;
 *   - Stylish beret girl (flowing dark-indigo hair, warm peach face, expressive eyes & blush,
 *     yellow trench coat with halftone shadow sleeve, red bow tie & mittens) and scarf boy
 *     (indigo parted hair, white tailored coat with blue halftone lining, vibrant fluorescent-pink scarf);
 *   - Dramatic diagonal halftone dot spotlight beams & bustling nocturnal city skyline with pink/yellow
 *     misregistered bursts & huge radial dual-ink fireworks!
 */
import { clamp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "risograph-zine",
  name: "Risograph Indie Zine",
  nameZh: "孔版印刷（Risograph）",
  tokens: {
    bgBase: "#2C255A",
    indigo: "#26389E",
    fluoPink: "#FF3888",
    yellow: "#FFE234",
    paperWhite: "#FAF6EA",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.16,
    lightOpacity: 0.10,
    lightColor: "rgba(255, 224, 108, 0.72)",
    flashColor: "rgba(255, 114, 174, 0.78)",
    grainOpacity: 0.055,
  },
};

function drawRisoFirework(ctx, cx, cy, r, { rays = 42, rot = 0, progress = 1 }) {
  const rad = r * clamp(0.4 + progress * 0.72, 0.4, 1.15);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  ctx.save();
  ctx.translate(-6, 4);
  ctx.strokeStyle = "rgba(255, 56, 136, 0.88)";
  ctx.lineWidth = 3.5;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const len = rad * (0.66 + rand(i * 31 + 7) * 0.36);
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * rad * 0.10, Math.sin(a) * rad * 0.10); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.translate(5, -4);
  ctx.strokeStyle = "rgba(255, 226, 52, 0.90)";
  ctx.lineWidth = 2.8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + 0.03;
    const len = rad * (0.60 + rand(i * 47 + 13) * 0.40);
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * rad * 0.14, Math.sin(a) * rad * 0.14); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    ctx.fillStyle = "#FFF4A8";
    ctx.beginPath(); ctx.arc(Math.cos(a) * len, Math.sin(a) * len, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawHalftonePatch(ctx, x, y, w, h, color = "rgba(255, 240, 220, 0.28)", step = 12) {
  ctx.save();
  ctx.fillStyle = color;
  for (let py = y; py < y + h; py += step) {
    const rowFade = 1 - Math.abs((py - (y + h * 0.5)) / (h * 0.5));
    for (let px = x; px < x + w; px += step) {
      const colFade = 1 - Math.abs((px - (x + w * 0.5)) / (w * 0.5));
      const rr = Math.max(0.8, (step * 0.36) * rowFade * colFade);
      if (rr > 1.0) {
        ctx.beginPath();
        ctx.arc(px + ((Math.round(py / step)) % 2) * step * 0.5, py, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawRisoCharacter(ctx, cx, cy, { scale = 1, variant = "beret-girl", action = "stand", tSec = 0 }) {
  const s = scale;
  const bob = Math.sin(tSec * 3.0) * 5 * s;

  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);

  if (variant === "beret-girl") {
    // Tight 7px white knockout outline hugging flowing hair + flared trench coat (NO giant snowman oval!)
    ctx.save();
    ctx.strokeStyle = "#FAF6EA";
    ctx.lineWidth = 14;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-64, -144);
    ctx.bezierCurveTo(-72, -212, 72, -212, 64, -144);
    ctx.lineTo(74, -42);
    ctx.lineTo(66, 178);
    ctx.lineTo(-66, 178);
    ctx.lineTo(-74, -42);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Long flowing deep-violet indigo hair
    ctx.fillStyle = "#281F5C";
    ctx.beginPath();
    ctx.moveTo(-64, -146);
    ctx.bezierCurveTo(-70, -206, 70, -206, 64, -146);
    ctx.lineTo(76, 36);
    ctx.lineTo(-76, 36);
    ctx.closePath();
    ctx.fill();

    // Misregistered Fluorescent Pink shadow undercoat + Bright Sun Yellow Trench Coat
    ctx.fillStyle = "#FF3888";
    ctx.beginPath();
    ctx.moveTo(-48, -68); ctx.lineTo(48, -68); ctx.lineTo(64, 178); ctx.lineTo(-64, 178); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFE234";
    ctx.beginPath();
    ctx.moveTo(-44, -72); ctx.lineTo(52, -72); ctx.lineTo(66, 176); ctx.lineTo(-60, 176); ctx.closePath();
    ctx.fill();
    // Halftone orange-pink shading column on left coat edge (signature benchmark detail!)
    drawHalftonePatch(ctx, -56, -68, 40, 224, "rgba(255, 56, 136, 0.62)", 9);
    // Red mittens & coat bow tie + indigo toggle buttons
    ctx.fillStyle = "#FF3888";
    ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(-26, -46); ctx.lineTo(-8, -78); ctx.moveTo(0, -68); ctx.lineTo(26, -46); ctx.lineTo(8, -78); ctx.fill();
    ctx.fillStyle = "#26389E";
    ctx.fillRect(-10, -26, 22, 6);
    ctx.fillRect(-10, 6, 22, 6);
    ctx.fillStyle = "#FF3888";
    ctx.fillRect(-52, 42, 114, 14);
    ctx.beginPath(); ctx.ellipse(-60, 118, 16, 24, 0.1, 0, Math.PI * 2); ctx.ellipse(62, 118, 16, 24, -0.1, 0, Math.PI * 2); ctx.fill();

    // Delicate Neck & Warm Peach Illustrated Face
    ctx.fillStyle = "#E8C2A2";
    ctx.fillRect(-12, -92, 24, 24);
    ctx.fillStyle = "#FCE3C8";
    ctx.beginPath(); ctx.ellipse(0, -134, 46, 52, 0, 0, Math.PI * 2); ctx.fill();
    // Rosy fluorescent-pink halftone cheeks
    for (const rx of [-26, 26]) {
      ctx.fillStyle = "rgba(255, 56, 136, 0.42)";
      ctx.beginPath(); ctx.arc(rx, -118, 13, 0, Math.PI * 2); ctx.fill();
    }
    // Expressive Indigo Eyes + Upper Eyelashes + Gentle Mouth
    for (const ex of [-18, 18]) {
      ctx.fillStyle = "#242A78";
      ctx.beginPath(); ctx.ellipse(ex, -136, 8, 10.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FAF6EA";
      ctx.beginPath(); ctx.arc(ex + 3, -140, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#281F5C"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ex - 11, -148); ctx.quadraticCurveTo(ex, -154, ex + 11, -148); ctx.stroke();
    }
    ctx.strokeStyle = "#D83868"; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, -108, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    // Styled Indigo Bangs framing forehead
    ctx.fillStyle = "#281F5C";
    ctx.beginPath();
    ctx.moveTo(-48, -148); ctx.quadraticCurveTo(-30, -186, 48, -156);
    ctx.lineTo(42, -138); ctx.lineTo(18, -154); ctx.lineTo(-4, -140); ctx.lineTo(-28, -154);
    ctx.closePath(); ctx.fill();

    // Iconic Tangerine-Pink Misregistered Beret Hat!
    ctx.fillStyle = "#FAF6EA";
    ctx.beginPath(); ctx.ellipse(0, -194, 64, 26, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FF3888";
    ctx.beginPath(); ctx.ellipse(-4, -191, 58, 22, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FF7836";
    ctx.beginPath(); ctx.ellipse(3, -196, 56, 20, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFE234";
    ctx.beginPath(); ctx.ellipse(14, -203, 22, 6, -0.08, 0, Math.PI * 2); ctx.fill();

    // Giant Celebratory Pink-Orange Paper Rocket in Chorus!
    if (action === "leap") {
      ctx.save();
      ctx.translate(78, -32);
      ctx.rotate(-0.68);
      ctx.strokeStyle = "#FAF6EA"; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(0, -92); ctx.bezierCurveTo(44, -36, 40, 48, 22, 82); ctx.lineTo(-22, 82); ctx.bezierCurveTo(-40, 48, -44, -36, 0, -92); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = "#FF4668"; ctx.fill();
      ctx.fillStyle = "#FFE234"; ctx.beginPath(); ctx.arc(0, -18, 13, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else {
    // Companion Boy in Crisp White Tailored Coat + Vibrant Fluorescent Pink Scarf (tight contoured knockout!)
    ctx.save();
    ctx.strokeStyle = "#FAF6EA";
    ctx.lineWidth = 12;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(0, -138, 52, 0, Math.PI * 2);
    ctx.moveTo(-48, -74); ctx.lineTo(48, -74); ctx.lineTo(58, 176); ctx.lineTo(-58, 176); ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // White winter coat with subtle blue indigo lapel & halftone chest shading
    ctx.fillStyle = "#FAF6EA";
    ctx.strokeStyle = "#26389E";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-46, -74); ctx.lineTo(46, -74); ctx.lineTo(56, 176); ctx.lineTo(-56, 176); ctx.closePath();
    ctx.fill(); ctx.stroke();
    drawHalftonePatch(ctx, -28, -56, 56, 112, "rgba(38, 56, 158, 0.28)", 9);

    // Cozy Fluorescent Pink Knit Scarf wrapping neck with hanging fringe tail
    ctx.fillStyle = "#FF3888";
    ctx.beginPath(); ctx.roundRect(-38, -86, 76, 30, 12); ctx.fill();
    ctx.beginPath(); ctx.roundRect(10, -60, 28, 108, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255, 226, 52, 0.65)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-26, -70); ctx.lineTo(26, -70); ctx.moveTo(14, 38); ctx.lineTo(34, 38); ctx.stroke();

    // Warm Peach Boy Face with Yellow Halftone Glow & Stylish Parted Indigo Hair
    ctx.fillStyle = "#FCE3C8";
    ctx.beginPath(); ctx.ellipse(0, -134, 46, 50, 0, 0, Math.PI * 2); ctx.fill();
    drawHalftonePatch(ctx, -32, -148, 64, 52, "rgba(255, 214, 58, 0.44)", 8);
    ctx.fillStyle = "#2A205C";
    ctx.beginPath();
    ctx.arc(0, -146, 50, Math.PI * 0.90, Math.PI * 2.10);
    ctx.lineTo(46, -134); ctx.quadraticCurveTo(8, -166, -46, -132);
    ctx.closePath(); ctx.fill();
    for (const ex of [-16, 16]) {
      ctx.fillStyle = "#242A78"; ctx.beginPath(); ctx.ellipse(ex, -134, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FAF6EA"; ctx.beginPath(); ctx.arc(ex + 2, -137, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#FF3888"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -108, 6.5, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
  }
  ctx.restore();
}

export function createRisographZineStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        color: tokens.indigo || "#26389E",
        accentColor: tokens.fluoPink || "#FF3888",
        sizePx: isPortrait ? 96 : tier === "hero" ? 66 : 58,
        weight: 900,
        letterSpacingEm: isPortrait ? 0 : 0.04,
        carrier: "riso-knockout",
        textShadow: "2px 2px 0 rgba(255, 226, 52, 0.72)",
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
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      const sky = bgCtx.createLinearGradient(0, 0, 0, bh);
      sky.addColorStop(0, tokens.bgBase || "#241E54");
      sky.addColorStop(0.55, "#422A72");
      sky.addColorStop(1, "#62327C");
      bgCtx.fillStyle = sky;
      bgCtx.fillRect(0, 0, bw, bh);
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      // Sweeping diagonal halftone dot light cone behind hero (benchmark frame 15!)
      bgCtx.save();
      bgCtx.translate(bw * 0.5, bh * 0.42);
      bgCtx.rotate(-0.34);
      drawHalftonePatch(bgCtx, -bw * 0.34, -bh * 0.42, bw * 0.68, bh * 0.84, "rgba(255, 240, 232, 0.30)", 14);
      bgCtx.restore();

      // Misregistered City Skyline + Pink/Yellow Glowing Halftone Ribbon along Horizon!
      const cityY = overscan + H * (isPortrait ? 0.54 : 0.64);
      drawHalftonePatch(bgCtx, overscan, cityY - 120, W, 120, "rgba(255, 76, 152, 0.44)", 11);
      for (let i = 0; i < 16; i++) {
        const bx = overscan + i * (W / 14);
        const bh2 = 82 + (i % 4) * 56;
        const bw2 = W / 16;
        bgCtx.fillStyle = "rgba(255, 56, 136, 0.38)";
        bgCtx.fillRect(bx - 6, cityY - bh2 + 5, bw2, bh2);
        bgCtx.fillStyle = "rgba(38, 56, 158, 0.80)";
        bgCtx.fillRect(bx, cityY - bh2, bw2, bh2);
        bgCtx.fillStyle = "rgba(255, 226, 52, 0.82)";
        for (let wy = cityY - bh2 + 16; wy < cityY - 12; wy += 22) {
          if ((i + Math.floor(wy)) % 2 === 0) bgCtx.fillRect(bx + 10, wy, 10, 8);
        }
      }
      bgCtx.fillStyle = "rgba(250, 246, 234, 0.34)";
      bgCtx.fillRect(0, cityY, bw, 4);

      // 2. Huge Bursting Radial Pink-Yellow Misregistered Fireworks!
      drawRisoFirework(worldCtx, W * 0.20, H * 0.24, (isPortrait ? 200 : 270) * (1 + beat * 0.14), {
        rays: 44, rot: tSec * 0.14, progress: clamp(0.45 + shotProgress * 0.85, 0, 1),
      });
      drawRisoFirework(worldCtx, W * 0.82, H * 0.26, (isPortrait ? 160 : 220) * (1 + beat * 0.12), {
        rays: 36, rot: -tSec * 0.18, progress: clamp(0.35 + shotProgress * 0.9, 0, 1),
      });

      worldCtx.fillStyle = "#FF3888";
      worldCtx.beginPath(); worldCtx.arc(W * 0.10 - 6, H * 0.14 + 4, 24, 0, Math.PI * 2); worldCtx.fill();
      worldCtx.fillStyle = "#FFE234";
      worldCtx.beginPath(); worldCtx.arc(W * 0.10, H * 0.14, 24, 0, Math.PI * 2); worldCtx.fill();

      // 3. Expressive Knockout Risograph Protagonists
      const heroBounds = [];
      if (isClimax) {
        const cx = W * 0.48;
        const cy = H * (isPortrait ? 0.49 : 0.60);
        const sc = (isPortrait ? 1.24 : 1.44) * u * fScale;
        drawRisoCharacter(worldCtx, cx, cy, { scale: sc, variant: "beret-girl", action: "leap", tSec });
        const hw = Math.min(W - 32, 220 * sc);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 330 * sc);
        heroBounds.push({
          id: "riso-leap",
          label: "孔版跃起主角",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.65, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      } else {
        const cy = H * (isPortrait ? 0.50 : 0.62);
        const sc = (isPortrait ? 1.14 : 1.38) * u * fScale;
        drawRisoCharacter(worldCtx, W * (isPortrait ? 0.32 : 0.36), cy, { scale: sc, variant: "scarf-boy", tSec });
        drawRisoCharacter(worldCtx, W * (isPortrait ? 0.68 : 0.62), cy + 10 * u, { scale: sc, variant: "beret-girl", tSec: tSec + 0.5 });
        const hw = Math.min(W - 32, W * 0.56 * fScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 320 * sc);
        heroBounds.push({
          id: "riso-duo",
          label: "孔版烟花双人",
          x: clamp(W * 0.50 - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.65, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      }

      // 4. Diagonal White-Pink Shooting Stars
      foreCtx.save();
      foreCtx.strokeStyle = "rgba(250, 246, 234, 0.78)";
      foreCtx.lineWidth = 3.5;
      for (let i = 0; i < 6; i++) {
        const sx = ((rand(i * 53 + 7) * W + tSec * 165) % (W + 300)) - 150;
        const sy = rand(i * 89 + 11) * H * 0.62;
        foreCtx.beginPath(); foreCtx.moveTo(sx, sy); foreCtx.lineTo(sx + 120, sy - 82); foreCtx.stroke();
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
