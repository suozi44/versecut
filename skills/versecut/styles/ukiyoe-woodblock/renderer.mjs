/**
 * Style 08: Edo Ukiyo-e Woodblock Print (江户和纸木版浮世绘 · v5 Mastercraft)
 *
 * Inspired by Katsushika Hokusai & Utagawa Hiroshige polychrome woodblock prints:
 *   - Warm cream kozo washi paper (`cream-washi`) with subtle baren woodgrain rub;
 *   - Prussian blue & indigo layered Great Wave crests with curling Hokusai foam claws;
 *   - Snow-capped Mount Fuji + gold-edged scalloped Edo clouds + vermilion rising sun;
 *   - Refined bijin/traveler woodblock portrait in crisp sumi ink linework (sculpted Japanese coiffure
 *     with red kanzashi hairpin, delicate woodblock profile face, patterned indigo kimono, crimson wagasa umbrella);
 *   - Authentic vertical crimson-bordered artist cartouche seal in upper margin;
 *   - Paired with `ukiyoe-cartouche` double-ruled Edo title cartouche subtitles.
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, fillPaperSurface, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "ukiyoe-woodblock",
  name: "Ukiyo-e Woodblock Print",
  nameZh: "和纸木版浮世绘",
  tokens: {
    bgBase: "#F1E7CE",
    prussian: "#1F446C",
    indigo: "#2C5E8A",
    vermilion: "#C63E2E",
    ochre: "#D8A44E",
    sumi: "#1E1B18",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0.4,
    vignetteOpacity: 0.14,
    lightOpacity: 0.08,
    lightColor: "rgba(255, 240, 200, 0.72)",
    flashColor: "rgba(252, 220, 162, 0.74)",
    grainOpacity: 0.045,
  },
};

function drawEdoCloud(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "#F5E9C8";
  ctx.strokeStyle = "#C69848";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y + h * 0.35);
  ctx.quadraticCurveTo(x - w * 0.35, y - h * 0.35, x - w * 0.08, y - h * 0.22);
  ctx.quadraticCurveTo(x + w * 0.12, y - h * 0.65, x + w * 0.34, y - h * 0.16);
  ctx.quadraticCurveTo(x + w * 0.56, y - h * 0.24, x + w * 0.52, y + h * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHokusaiWave(ctx, W, baseY, tSec, amp = 1) {
  const shift = Math.sin(tSec * 1.6) * 26;
  ctx.save();
  // Deep Prussian wave body
  ctx.fillStyle = "#1E426A";
  ctx.strokeStyle = "#1A1816";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, baseY + 260);
  ctx.lineTo(-40, baseY + 12);
  ctx.bezierCurveTo(W * 0.12, baseY - 110 * amp, W * 0.24 + shift, baseY - 185 * amp, W * 0.33 + shift, baseY - 96 * amp);
  ctx.bezierCurveTo(W * 0.24 + shift, baseY - 102 * amp, W * 0.22, baseY + 8, W * 0.44, baseY + 22);
  ctx.bezierCurveTo(W * 0.68, baseY + 34, W * 0.82 - shift * 0.5, baseY - 92 * amp, W * 0.96, baseY - 46 * amp);
  ctx.lineTo(W + 40, baseY + 260);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mid indigo stripe following wave swell
  ctx.strokeStyle = "#487AA4";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 42);
  ctx.bezierCurveTo(W * 0.20, baseY - 52 * amp, W * 0.45, baseY + 58, W * 0.78, baseY + 18);
  ctx.lineTo(W, baseY + 38);
  ctx.stroke();

  // Iconic curling Hokusai white foam claws at crest
  const cx = W * 0.30 + shift;
  const cy = baseY - 122 * amp;
  ctx.fillStyle = "#FAF4E2";
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 2.8;
  for (let i = 0; i < 6; i++) {
    const a = -0.8 + i * 0.34;
    const fx = cx + Math.cos(a) * (36 + i * 7);
    const fy = cy + Math.sin(a) * (28 + i * 5);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 15, 7, a + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWoodblockBijin(ctx, cx, groundY, { scale = 1, tSec = 0, beat = 0 }) {
  const s = scale;
  const sway = Math.sin(tSec * 1.8) * 6 * s;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(s, s);

  // Crimson Wagasa Oil-Paper Umbrella with Bamboo Ribs
  ctx.save();
  ctx.translate(16 + sway * 0.3, -290);
  ctx.rotate(-0.18 + Math.sin(tSec * 1.4) * 0.04);
  ctx.strokeStyle = "#3E2614";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 146); ctx.stroke();
  ctx.fillStyle = "#C63E2E";
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-148, 22);
  ctx.quadraticCurveTo(0, -56, 148, 22);
  ctx.quadraticCurveTo(0, 6, -148, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Crisp white bullseye ring & radial bamboo ribs
  ctx.strokeStyle = "#FAF2DC";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-98, 2); ctx.quadraticCurveTo(0, -34, 98, 2); ctx.stroke();
  ctx.strokeStyle = "rgba(30, 27, 24, 0.55)";
  ctx.lineWidth = 2;
  for (let r = -5; r <= 5; r++) {
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(r * 27, 18); ctx.stroke();
  }
  ctx.restore();

  // Flowing Kimono Wide Furisode Sleeves + Patterned Indigo Kimono with Gold Obi Sash
  ctx.fillStyle = "#22466C";
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 4;
  // Graceful hanging wide kimono sleeve swinging gently
  ctx.beginPath();
  ctx.moveTo(-34, -196);
  ctx.bezierCurveTo(-96, -172, -104, -84, -84, -36);
  ctx.quadraticCurveTo(-48, -32, -38, -96);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-34, -210);
  ctx.quadraticCurveTo(0, -222, 38, -206);
  ctx.bezierCurveTo(68, -140, 76, -52, 86, 20);
  ctx.lineTo(-76, 20);
  ctx.bezierCurveTo(-68, -68, -56, -146, -34, -210);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Traditional Seigaiha wave scallops & crimson/white layered kimono collar
  ctx.strokeStyle = "rgba(244, 232, 202, 0.48)";
  ctx.lineWidth = 2.2;
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col <= 1; col++) {
      ctx.beginPath();
      ctx.arc(col * 36 + (row % 2) * 18, -46 + row * 24, 16, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#FAF3E2";
  ctx.beginPath(); ctx.moveTo(-26, -214); ctx.lineTo(-4, -168); ctx.lineTo(24, -212); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath(); ctx.moveTo(-18, -214); ctx.lineTo(-4, -184); ctx.lineTo(14, -212); ctx.closePath(); ctx.fill();
  // Rich ochre-gold Obi sash
  ctx.fillStyle = "#D8A44E";
  ctx.fillRect(-52, -138, 104, 44);
  ctx.strokeRect(-52, -138, 104, 44);
  ctx.fillStyle = "#C63E2E";
  ctx.fillRect(-52, -120, 104, 10);

  // Refined 3/4 Looking-Back Edo Woodblock Bijin Profile Face (clear graceful eyes & crimson lips!)
  ctx.fillStyle = "#FAF2DF";
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(-10, -254, 30, 36, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Soft coral cheek tint
  ctx.fillStyle = "rgba(218, 96, 86, 0.28)";
  ctx.beginPath(); ctx.arc(-20, -244, 10, 0, Math.PI * 2); ctx.fill();
  // Classic Edo woodblock graceful narrow brow, almond eye, delicate nose & crimson lip
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-30, -264); ctx.quadraticCurveTo(-20, -270, -10, -264);
  ctx.moveTo(-28, -254); ctx.quadraticCurveTo(-19, -259, -10, -254);
  ctx.moveTo(-22, -250); ctx.lineTo(-28, -240); // delicate nose bridge
  ctx.stroke();
  ctx.fillStyle = "#1E1B18";
  ctx.beginPath(); ctx.arc(-19, -254, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath(); ctx.ellipse(-22, -232, 6, 3.6, 0.1, 0, Math.PI * 2); ctx.fill();

  // Classic Edo Shimada Coiffure + Vermilion Kanzashi Hairpins (framing the back & top, leaving face clear!)
  ctx.fillStyle = "#1C1A18";
  ctx.beginPath();
  ctx.arc(8, -262, 34, -Math.PI * 0.82, Math.PI * 0.56);
  ctx.quadraticCurveTo(4, -246, -8, -280);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(30, -286, 22, 16, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#D8A44E";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(4, -278); ctx.lineTo(54, -298); ctx.stroke();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath(); ctx.arc(16, -284, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function createUkiyoeWoodblockStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: tokens.sumi || "#1E1B18",
        accentColor: tokens.vermilion || "#C63E2E",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.08,
        carrier: "ukiyoe-cartouche",
        paperBg: tokens.bgBase || "#EFE1BF",
        textShadow: "none",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const u = geometry.unit ?? (Math.min(W, H) / 1080);
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const beat = kick?.impulse || 0;

      // 1. Cream Kozo Washi Paper + Bokashi Gradient Sky
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      fillPaperSurface(bgCtx, bw, bh, "cream-washi");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      const bokashi = bgCtx.createLinearGradient(0, 0, 0, bh * 0.52);
      bokashi.addColorStop(0, scene === "rooftop-dawn" ? "rgba(198, 62, 46, 0.34)" : "rgba(31, 68, 108, 0.38)");
      bokashi.addColorStop(0.5, "rgba(216, 164, 78, 0.16)");
      bokashi.addColorStop(1, "rgba(241, 231, 206, 0)");
      bgCtx.fillStyle = bokashi;
      bgCtx.fillRect(0, 0, bw, bh * 0.55);

      // Vermilion woodblock sun disc
      const sunX = overscan + W * 0.74;
      const sunY = overscan + H * 0.22;
      bgCtx.fillStyle = "#C63E2E";
      bgCtx.beginPath(); bgCtx.arc(sunX, sunY, isPortrait ? 66 : 74, 0, Math.PI * 2); bgCtx.fill();

      // Gold-edged scalloped Edo clouds
      drawEdoCloud(bgCtx, overscan + W * 0.24 + Math.sin(tSec * 0.4) * 18, overscan + H * 0.24, 340, 86);
      drawEdoCloud(bgCtx, overscan + W * 0.78 - Math.sin(tSec * 0.35) * 16, overscan + H * 0.34, 290, 74);

      // Snow-capped Mount Fuji
      const fy = overscan + H * (isPortrait ? 0.56 : 0.66);
      const fx = overscan + W * 0.64;
      bgCtx.fillStyle = "#264B74";
      bgCtx.strokeStyle = "#1E1B18";
      bgCtx.lineWidth = 4;
      bgCtx.beginPath();
      bgCtx.moveTo(fx - 340, fy);
      bgCtx.quadraticCurveTo(fx - 95, fy - 110, fx - 42, fy - 245);
      bgCtx.lineTo(fx + 42, fy - 245);
      bgCtx.quadraticCurveTo(fx + 95, fy - 110, fx + 340, fy);
      bgCtx.closePath();
      bgCtx.fill();
      bgCtx.stroke();
      // Crisp snow cap fingers
      bgCtx.fillStyle = "#FAF4E4";
      bgCtx.beginPath();
      bgCtx.moveTo(fx - 42, fy - 245);
      bgCtx.lineTo(fx + 42, fy - 245);
      bgCtx.lineTo(fx + 94, fy - 165);
      bgCtx.lineTo(fx + 48, fy - 182);
      bgCtx.lineTo(fx + 14, fy - 150);
      bgCtx.lineTo(fx - 18, fy - 180);
      bgCtx.lineTo(fx - 54, fy - 154);
      bgCtx.lineTo(fx - 94, fy - 168);
      bgCtx.closePath();
      bgCtx.fill();

      // 2. Wooden Bridge Pier + Hokusai Great Wave + Woodblock Bijin Traveler
      const waveY = H * (isPortrait ? 0.62 : 0.72);
      drawHokusaiWave(worldCtx, W, waveY, tSec, isPortrait ? 0.88 : 1.0 + beat * 0.12);

      // Arched Edo wooden bridge deck in mid-ground
      worldCtx.save();
      worldCtx.fillStyle = "#B68444";
      worldCtx.strokeStyle = "#1E1B18";
      worldCtx.lineWidth = 4;
      worldCtx.beginPath();
      worldCtx.moveTo(0, waveY + 26);
      worldCtx.quadraticCurveTo(W * 0.5, waveY - 34, W, waveY + 26);
      worldCtx.lineTo(W, waveY + 64);
      worldCtx.quadraticCurveTo(W * 0.5, waveY + 4, 0, waveY + 64);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.stroke();
      worldCtx.restore();

      const bx = W * (isPortrait ? 0.44 : 0.42);
      const by = waveY + 12 * u;
      const bScale = (isPortrait ? 1.12 : 1.24) * u * fScale;
      drawWoodblockBijin(worldCtx, bx, by, { scale: bScale, tSec, beat });

      // Traditional vertical Edo artist title cartouche in top-left safe margin
      worldCtx.save();
      worldCtx.fillStyle = tokens.bgBase || "#EFE1BF";
      worldCtx.strokeStyle = tokens.sumi || "#1E1B18";
      worldCtx.lineWidth = 3.5 * u;
      worldCtx.fillRect(W * 0.08, H * 0.12, 54 * u, 154 * u);
      worldCtx.strokeRect(W * 0.08, H * 0.12, 54 * u, 154 * u);
      worldCtx.fillStyle = tokens.vermilion || "#C63E2E";
      worldCtx.fillRect(W * 0.08 + 7 * u, H * 0.12 + 8 * u, 40 * u, 34 * u);
      worldCtx.fillStyle = "#FAF4E4";
      worldCtx.font = `700 ${Math.round(18 * u)}px serif`;
      worldCtx.fillText("词镜", W * 0.08 + 9 * u, H * 0.12 + 31 * u);
      worldCtx.fillStyle = tokens.sumi || "#1E1B18";
      worldCtx.font = `700 ${Math.round(24 * u)}px serif`;
      ["雨", "后", "窗"].forEach((ch, idx) => worldCtx.fillText(ch, W * 0.08 + 15 * u, H * 0.12 + (72 + idx * 32) * u));
      worldCtx.restore();

      // Woodblock rain slashes
      foreCtx.save();
      foreCtx.strokeStyle = "rgba(31, 68, 108, 0.34)";
      foreCtx.lineWidth = 2 * u;
      for (let i = 0; i < 24; i++) {
        const rx = rand(i * 53 + 7) * bw;
        const ry = (rand(i * 89 + 13) * bh + tSec * 420) % bh;
        foreCtx.beginPath(); foreCtx.moveTo(rx, ry); foreCtx.lineTo(rx - 14 * u, ry + 48 * u); foreCtx.stroke();
      }
      foreCtx.restore();

      const hw = Math.min(W - 32, 240 * bScale);
      const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 360 * bScale);
      return {
        heroBounds: [{
          id: "ukiyoe-bijin",
          label: "浮世绘旅人",
          x: clamp(bx - hw * 0.5, 16, W - hw - 16),
          y: clamp(by - hh, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        }],
      };
    },
  };
}
