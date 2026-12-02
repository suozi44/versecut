/**
 * Style 09: 1930s Rubber Hose Vintage Film (1930s 复古胶片卡通 · v5 Mastercraft)
 *
 * Authentic Fleischer / early Steamboat-era ink-and-paint cartoon cinema:
 *   - Warm sepia newsprint/vintage-film backdrop with spinning sunburst rays, animated smiling crescent moon,
 *     and dancing musical flowers bouncing strictly on the beat;
 *   - Expressive 1930s Rubber Hose protagonist with classic pie-cut eyes, jaunty bowler hat,
 *     bouncy squash-and-stretch torso, curved rubber-hose limbs, oversized 4-finger white gloves & cartoon shoes;
 *   - Brass horn vintage gramophone puffing animated musical eighth-notes into the air;
 *   - Deterministic vintage film scratches, dust flecks & projector flicker;
 *   - Paired with `rubber-title-card` silent-era double-border ink title card.
 */
import { clamp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, boilStep, fillPaperSurface, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "rubber-hose-film",
  name: "1930s Rubber Hose Film",
  nameZh: "1930s 复古胶片卡通",
  tokens: {
    bgBase: "#D8CEB8",
    ink: "#1B1815",
    cream: "#FAF3E2",
    sepia: "#8F7E62",
    brass: "#C8A054",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.30,
    lightOpacity: 0.12,
    lightColor: "rgba(255, 244, 212, 0.72)",
    flashColor: "rgba(255, 246, 218, 0.78)",
    grainOpacity: 0.065,
  },
};

function drawPieCutEyes(ctx, lx, rx, y, r = 13) {
  for (const ex of [lx, rx]) {
    ctx.fillStyle = "#FAF4E4";
    ctx.strokeStyle = "#1B1815";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(ex, y, r * 0.82, r * 1.15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Classic 1930s pie-cut pupil!
    ctx.fillStyle = "#1B1815";
    ctx.beginPath();
    ctx.moveTo(ex + 2, y);
    ctx.arc(ex + 2, y, r * 0.56, 0.35, Math.PI * 1.82);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRubberHoseCharacter(ctx, cx, groundY, { scale = 1, tSec = 0, beat = 0 }) {
  const s = scale;
  const bounce = Math.abs(Math.sin(tSec * 4.2));
  const squashY = 1 - bounce * 0.08 + beat * 0.08;
  const stretchX = 1 / squashY;
  const sway = Math.sin(tSec * 4.2) * 14;

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(s, s);

  // Bouncy ink shadow
  ctx.fillStyle = "rgba(27, 24, 21, 0.25)";
  ctx.beginPath(); ctx.ellipse(0, 6, 78 * stretchX, 16, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.scale(stretchX, squashY);

  // Curved Rubber-Hose Legs (no knees!)
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-24, -104); ctx.quadraticCurveTo(-56 + sway * 0.5, -52, -44, -12);
  ctx.moveTo(24, -104); ctx.quadraticCurveTo(56 + sway * 0.5, -52, 46, -12);
  ctx.stroke();

  // Oversized 1930s Cartoon Shoes with bright white shine
  for (const [sx, dir] of [[-52, -1], [54, 1]]) {
    ctx.fillStyle = "#1B1815";
    ctx.beginPath(); ctx.ellipse(sx, -8, 32, 16, dir * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FAF4E4";
    ctx.beginPath(); ctx.ellipse(sx + dir * 10, -13, 10, 4, dir * 0.1, 0, Math.PI * 2); ctx.fill();
  }

  // Curved Rubber-Hose Arms: left arm waves joyfully, right arm holds a glowing vintage brass lantern
  const armWave = Math.sin(tSec * 4.2) * 24;
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-38, -182); ctx.quadraticCurveTo(-102, -162 + armWave, -116, -210 - armWave * 0.45);
  ctx.moveTo(38, -182); ctx.quadraticCurveTo(92, -172, 114, -192 - beat * 10);
  ctx.stroke();
  for (const [gx, gy] of [[-118, -214 - armWave * 0.45], [116, -194 - beat * 10]]) {
    ctx.fillStyle = "#FAF4E4";
    ctx.strokeStyle = "#1B1815";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(gx, gy, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy - 5); ctx.lineTo(gx - 4, gy + 5);
    ctx.moveTo(gx, gy - 7); ctx.lineTo(gx, gy + 5);
    ctx.moveTo(gx + 5, gy - 5); ctx.lineTo(gx + 4, gy + 5);
    ctx.stroke();
  }

  // Glowing 1930s Brass Street Lantern hanging from right gloved hand
  const lx = 118;
  const ly = -168 - beat * 10;
  const lSway = Math.sin(tSec * 4.2) * 0.14;
  ctx.save();
  ctx.translate(lx, ly - 16);
  ctx.rotate(lSway);
  ctx.fillStyle = "rgba(246, 212, 120, 0.30)";
  ctx.beginPath(); ctx.arc(0, 34, 48 + beat * 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 4, 10, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = "#C8A054";
  ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(18, 14); ctx.lineTo(11, 6); ctx.lineTo(-11, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#FFF4C2";
  ctx.fillRect(-13, 14, 26, 32);
  ctx.strokeRect(-13, 14, 26, 32);
  ctx.fillStyle = "#E89B42";
  ctx.beginPath(); ctx.ellipse(0, 32, 6, 10 + beat * 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#C8A054";
  ctx.fillRect(-16, 46, 32, 8);
  ctx.strokeRect(-16, 46, 32, 8);
  ctx.restore();

  // Original Vintage Tailored Trench Coat & Scarf (zero Mickey/Bimbo oval-button body!)
  ctx.fillStyle = "#3E342B";
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-40, -198);
  ctx.lineTo(40, -198);
  ctx.quadraticCurveTo(56, -142, 62, -96);
  ctx.lineTo(-62, -96);
  ctx.quadraticCurveTo(-56, -142, -40, -198);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Coat lapel & brass belt
  ctx.fillStyle = "#FAF4E4";
  ctx.beginPath();
  ctx.moveTo(-26, -198); ctx.lineTo(0, -156); ctx.lineTo(26, -198); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#C8A054";
  ctx.fillRect(-52, -138, 104, 12);
  ctx.strokeRect(-52, -138, 104, 12);
  // Fluttering vintage striped scarf
  ctx.fillStyle = "#B84E3E";
  ctx.beginPath();
  ctx.roundRect?.(-44, -206, 88, 18, 8);
  if (!ctx.roundRect) ctx.rect(-44, -206, 88, 18);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-32, -190);
  ctx.quadraticCurveTo(-54 + sway * 0.4, -154, -46 + sway * 0.6, -124);
  ctx.lineTo(-28 + sway * 0.5, -128);
  ctx.quadraticCurveTo(-34 + sway * 0.3, -154, -18, -190);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Original Warm Paper-Tone Hand-Inked Head (distinct silhouette, no heart-shaped mask!)
  ctx.save();
  ctx.translate(sway * 0.28, -254);
  ctx.rotate(Math.sin(tSec * 4.2) * 0.07);
  ctx.fillStyle = "#FAF4E4";
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 48, 52, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Soft vintage ink side-swept hair cap
  ctx.fillStyle = "#2A2420";
  ctx.beginPath();
  ctx.arc(0, -14, 46, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(22, -26, 0, -34);
  ctx.quadraticCurveTo(-24, -22, -45, -18);
  ctx.closePath();
  ctx.fill();
  drawPieCutEyes(ctx, -16, 16, -6, 12);
  // Warm rosy cheeks, playful nose & cheerful vintage smile
  ctx.fillStyle = "rgba(200, 118, 92, 0.35)";
  ctx.beginPath(); ctx.ellipse(-28, 10, 9, 5, 0, 0, Math.PI * 2); ctx.ellipse(28, 10, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 6, 6, -0.3 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 14, 18, 0.14 * Math.PI, 0.86 * Math.PI); ctx.stroke();

  // Jaunty Tilted 1930s Newsboy / Bowler Hat bouncing slightly on the beat
  ctx.save();
  ctx.translate(4, -48 - beat * 11);
  ctx.rotate(0.12);
  ctx.fillStyle = "#2B241E";
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 4, 54, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 2, 34, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#C8A054";
  ctx.fillRect(-33, -7, 66, 8);
  ctx.strokeRect(-33, -7, 66, 8);
  ctx.restore();
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawGramophone(ctx, cx, groundY, { scale = 1, tSec = 0, beat = 0 }) {
  const s = scale;
  const pulse = 1 + beat * 0.12 + Math.sin(tSec * 8.4) * 0.03;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(s, s);
  // Wooden box base
  ctx.fillStyle = "#6E5A42";
  ctx.strokeStyle = "#1B1815";
  ctx.lineWidth = 4.5;
  ctx.fillRect(-52, -62, 104, 62);
  ctx.strokeRect(-52, -62, 104, 62);
  // Brass horn pulsing to the music
  ctx.save();
  ctx.translate(16, -62);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#C8A45C";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-8, -74, -76, -118);
  ctx.lineTo(-42, -38);
  ctx.quadraticCurveTo(-4, -22, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2C2218";
  ctx.beginPath(); ctx.ellipse(-60, -78, 16, 44, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Floating bouncing musical eighth notes!
  for (let i = 0; i < 3; i++) {
    const phase = (tSec * 1.4 + i * 0.33) % 1;
    const nx = -72 - phase * 110;
    const ny = -140 - phase * 90 + Math.sin(phase * 10) * 14;
    ctx.save();
    ctx.globalAlpha = 1 - phase * 0.85;
    ctx.fillStyle = "#1B1815";
    ctx.strokeStyle = "#1B1815";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(nx, ny, 10, 7, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(nx + 8, ny); ctx.lineTo(nx + 8, ny - 32); ctx.lineTo(nx + 24, ny - 24); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function createRubberHoseFilmStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.cream || "#FAF3E2",
        accentColor: tokens.brass || "#E8C46A",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.08,
        carrier: "rubber-title-card",
        textShadow: "2px 2px 0 #12100E",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const beat = kick?.impulse || 0;
      const step12 = boilStep(tSec, 12);

      // 1. Vintage Sepia Sunburst Stage Backdrop
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      fillPaperSurface(bgCtx, bw, bh, "vintage-gray");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      bgCtx.save();
      bgCtx.translate(bw * 0.5, bh * 0.44);
      bgCtx.rotate(tSec * 0.14);
      for (let i = 0; i < 16; i++) {
        bgCtx.fillStyle = i % 2 === 0 ? "rgba(250, 242, 222, 0.28)" : "rgba(130, 114, 88, 0.12)";
        bgCtx.beginPath();
        bgCtx.moveTo(0, 0);
        bgCtx.arc(0, 0, Math.hypot(bw, bh), (i / 16) * Math.PI * 2, ((i + 0.5) / 16) * Math.PI * 2);
        bgCtx.closePath();
        bgCtx.fill();
      }
      bgCtx.restore();

      // Classic wooden theater floor boards
      const gy = H * (isPortrait ? 0.62 : 0.78);
      worldCtx.fillStyle = "#B8AA90";
      worldCtx.fillRect(0, gy, W, H - gy);
      worldCtx.strokeStyle = "#1B1815";
      worldCtx.lineWidth = 4;
      worldCtx.beginPath(); worldCtx.moveTo(0, gy); worldCtx.lineTo(W, gy); worldCtx.stroke();
      for (let i = -5; i <= 5; i++) {
        worldCtx.strokeStyle = "rgba(27,24,21,0.24)";
        worldCtx.lineWidth = 2.5;
        worldCtx.beginPath();
        worldCtx.moveTo(W * 0.5 + i * 110, gy);
        worldCtx.lineTo(W * 0.5 + i * 240, H);
        worldCtx.stroke();
      }

      // Smiling Vintage Crescent Moon hanging at top-left
      worldCtx.save();
      worldCtx.translate(W * 0.18, H * 0.22 + Math.sin(tSec * 2.1) * 10);
      worldCtx.fillStyle = "#FAF3E2";
      worldCtx.strokeStyle = "#1B1815";
      worldCtx.lineWidth = 4;
      worldCtx.beginPath();
      worldCtx.arc(0, 0, 56, 0.35, Math.PI * 1.65);
      worldCtx.quadraticCurveTo(-10, 0, Math.cos(0.35) * 56, Math.sin(0.35) * 56);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.stroke();
      drawPieCutEyes(worldCtx, -22, -4, -10, 8);
      worldCtx.restore();

      // Vintage Theater Velvet Side Curtains framing the 1930s stage!
      worldCtx.save();
      for (const side of [-1, 1]) {
        const cxEdge = side === -1 ? 0 : W;
        worldCtx.fillStyle = "#483A2E";
        worldCtx.strokeStyle = "#1B1815";
        worldCtx.lineWidth = 4;
        worldCtx.beginPath();
        worldCtx.moveTo(cxEdge, 0);
        worldCtx.lineTo(cxEdge - side * W * 0.14, 0);
        worldCtx.quadraticCurveTo(cxEdge - side * W * 0.08, H * 0.42, cxEdge - side * W * 0.16, H);
        worldCtx.lineTo(cxEdge, H);
        worldCtx.closePath();
        worldCtx.fill(); worldCtx.stroke();
      }
      // Dancing smiling 1930s cartoon flower bouncing on left!
      const flX = W * 0.20;
      const flSway = Math.sin(tSec * 4.2) * 18;
      worldCtx.strokeStyle = "#1B1815";
      worldCtx.lineWidth = 7;
      worldCtx.beginPath(); worldCtx.moveTo(flX, gy); worldCtx.quadraticCurveTo(flX + flSway, gy - 72, flX + flSway * 0.8, gy - 140); worldCtx.stroke();
      const fx = flX + flSway * 0.8;
      const fy = gy - 146;
      worldCtx.fillStyle = "#FAF3E2";
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2 + tSec * 0.4;
        worldCtx.beginPath(); worldCtx.ellipse(fx + Math.cos(a) * 28, fy + Math.sin(a) * 28, 16, 10, a, 0, Math.PI * 2); worldCtx.fill(); worldCtx.stroke();
      }
      worldCtx.fillStyle = "#E4C684";
      worldCtx.beginPath(); worldCtx.arc(fx, fy, 22, 0, Math.PI * 2); worldCtx.fill(); worldCtx.stroke();
      drawPieCutEyes(worldCtx, fx - 7, fx + 7, fy - 4, 5.5);
      worldCtx.beginPath(); worldCtx.arc(fx, fy + 4, 8, 0.15 * Math.PI, 0.85 * Math.PI); worldCtx.stroke();
      worldCtx.restore();

      // 2. Bouncy Rubber-Hose Star Protagonist + Brass Gramophone
      const hx = W * (isPortrait ? 0.44 : 0.45);
      const hScale = (isPortrait ? 1.24 : 1.48) * u * fScale;
      drawRubberHoseCharacter(worldCtx, hx, gy + 12 * u, { scale: hScale, tSec, beat });
      drawGramophone(worldCtx, W * (isPortrait ? 0.78 : 0.76), gy + 10 * u, { scale: (isPortrait ? 1.05 : 1.32) * u, tSec, beat });

      // 3. Deterministic 1930s Vertical Projector Film Scratches & Dust Specks
      foreCtx.save();
      foreCtx.strokeStyle = "rgba(27, 24, 21, 0.22)";
      foreCtx.lineWidth = 1.6 * u;
      for (let i = 0; i < 3; i++) {
        const sx = rand(step12 * 13 + i * 37) * bw;
        foreCtx.beginPath(); foreCtx.moveTo(sx, 0); foreCtx.lineTo(sx + (rand(i + step12) - 0.5) * 6, bh); foreCtx.stroke();
      }
      foreCtx.restore();

      const hw = Math.min(W - 32, 240 * hScale);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 320 * hScale);
      return {
        heroBounds: [{
          id: "rubber-hero",
          label: "复古胶片主角",
          x: clamp(hx - hw * 0.5, 16, W - hw - 16),
          y: clamp(gy - hh, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
