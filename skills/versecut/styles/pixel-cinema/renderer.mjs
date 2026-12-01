/**
 * Style 06: 32-Color Pixel Game RPG (像素游戏 RPG 风 · v5 Mastercraft)
 *
 * Authentic 320x180 (16:9) / 180x320 (9:16) pixel-art engine integer-upscaled to 1080p:
 *   - Real 32-color 4x4 ordered Bayer dithering pass (`applyBayerDither32`) for sky, grass & castle gradients;
 *   - 12fps hand-animated expressive RPG hero sprite (spiky brown hair, blinking eyes, rosy cheeks, red cape, sword/lantern);
 *   - Scene-aware narrative worlds: sunlit treasure-chest adventure, nocturnal glowing castle window boss battle,
 *     rooftop sunrise strike, lantern-lit retro town street, and campfire starry horizon;
 *   - Diegetic RPG HUD (HP / LV1 bar, BOSS gauge, beat-timed shrinking judgment ring, COMBO counter & bouncing 999 / PERFECT);
 *   - Paired with `pixel-dialogue` navy/gold RPG subtitle box + pixel hero portrait.
 */
import { clamp, lerp, rand } from "../../runtime/motion.mjs";
import { applyAdaptToneGlaze, applyBayerDither32, boilStep, getFramingScale, resolveNarrativeScene } from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "pixel-cinema",
  name: "Pixel Game RPG",
  nameZh: "像素游戏 RPG 风",
  tokens: {
    bgBase: "#161B38",
    ink: "#FFF8DC",
    accent: "#F5C84C",
    hpGreen: "#7ED957",
    dangerRed: "#E84848",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0,
    vignetteOpacity: 0.14,
    lightOpacity: 0.08,
    lightColor: "rgba(255, 240, 178, 0.72)",
    flashColor: "rgba(255, 244, 186, 0.85)",
    grainOpacity: 0.01,
  },
};

// Curated 32-color classic 16-bit SNES/GBA RPG palette
const PALETTE_32 = [
  [18, 16, 36], [30, 32, 66], [48, 56, 108], [68, 96, 168],
  [92, 148, 224], [142, 198, 250], [234, 244, 255], [255, 252, 232],
  [54, 42, 68], [94, 72, 118], [142, 102, 152], [204, 142, 176],
  [28, 72, 42], [54, 118, 56], [96, 168, 66], [156, 214, 88],
  [68, 40, 28], [116, 68, 42], [164, 104, 62], [212, 152, 92],
  [248, 206, 168], [252, 228, 196], [244, 146, 142], [216, 62, 54],
  [150, 34, 38], [248, 164, 48], [252, 214, 82], [255, 242, 154],
  [84, 92, 118], [134, 144, 172], [190, 202, 224], [38, 188, 196],
];

const pxCache = new Map();
function getLowCanvas(pw, ph) {
  const key = `${pw}x${ph}`;
  if (!pxCache.has(key)) {
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    pxCache.set(key, c);
  }
  return pxCache.get(key);
}

function pxRect(g, x, y, w, h, fill) {
  g.fillStyle = fill;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelCloud(g, x, y, scale = 1) {
  const s = scale;
  pxRect(g, x, y + 4 * s, 26 * s, 7 * s, "#EAF4FF");
  pxRect(g, x + 4 * s, y + 1 * s, 18 * s, 10 * s, "#FFFCE8");
  pxRect(g, x + 8 * s, y - 2 * s, 10 * s, 5 * s, "#FFFCE8");
  pxRect(g, x + 2 * s, y + 9 * s, 22 * s, 2 * s, "#BEE0FA");
}

function drawPixelHero(g, cx, gy, { step12 = 0, pose = "adventure", scale = 1, facing = 1, beat = 0 }) {
  const bob = (step12 % 4 === 1 || step12 % 4 === 3) ? -1 : 0;
  const swing = pose === "strike" ? Math.sin(step12 * 1.1) : Math.sin(step12 * 0.7);
  const blink = step12 % 24 === 0;
  const capeWave = (step12 % 3) - 1;

  g.save();
  g.translate(Math.round(cx), Math.round(gy + bob));
  g.scale(facing * scale, scale);

  // Ground shadow
  pxRect(g, -13, -2, 26, 4, "rgba(18,16,36,0.45)");

  // Flowing red RPG adventurer cape
  pxRect(g, -15 + capeWave, -25, 11, 12, "#962226");
  pxRect(g, -14 + capeWave, -24, 10, 9, "#D83E36");
  pxRect(g, -12, -26, 8, 4, "#F46858");

  // Legs (animated stride / heroic lunge)
  const stride = Math.round(swing * 3);
  pxRect(g, -8 - stride, -11, 5, 10, "#1E2042");
  pxRect(g, -7 - stride, -10, 3, 8, "#30386C");
  pxRect(g, -9 - stride, -3, 6, 3, "#44281C");
  pxRect(g, 3 + stride, -11, 5, 10, "#1E2042");
  pxRect(g, 4 + stride, -10, 3, 8, "#30386C");
  pxRect(g, 3 + stride, -3, 7, 3, "#44281C");

  // Tunic & belt
  pxRect(g, -8, -26, 16, 16, "#121024");
  pxRect(g, -7, -25, 14, 14, "#FFFCE8");
  pxRect(g, -7, -16, 14, 3, "#74442A");
  pxRect(g, -2, -16, 4, 3, "#FCD652");
  pxRect(g, -7, -25, 14, 3, "#D83E36");

  // Expressive Rounded 16-bit Anime RPG Head (soft chamfered silhouette, dynamic spiky hair, warm blush)
  pxRect(g, -9, -46, 18, 21, "#121024");
  pxRect(g, -11, -43, 22, 16, "#121024");
  pxRect(g, -8, -45, 16, 19, "#FCE4C4");
  pxRect(g, -10, -42, 20, 14, "#FCE4C4");
  // Dynamic sweeping anime-RPG spiky brown hair
  pxRect(g, -10, -45, 20, 6, "#74442A");
  pxRect(g, -11, -43, 5, 12, "#74442A");
  pxRect(g, -13, -46, 6, 4, "#74442A");
  pxRect(g, -9, -50, 7, 6, "#74442A");
  pxRect(g, -4, -53, 6, 5, "#A4683E");
  pxRect(g, 1, -49, 8, 5, "#A4683E");
  pxRect(g, -8, -44, 15, 3, "#A4683E");
  pxRect(g, 6, -42, 4, 4, "#74442A");
  // Ear
  pxRect(g, -11, -36, 4, 5, "#F8CEA8");
  pxRect(g, -10, -35, 2, 3, "#D4985C");
  // Eyes & smile
  if (blink) {
    pxRect(g, -2, -36, 3, 1, "#121024");
    pxRect(g, 5, -36, 3, 1, "#121024");
  } else {
    pxRect(g, -2, -38, 3, 4, "#121024");
    pxRect(g, 5, -38, 3, 4, "#121024");
    pxRect(g, -1, -38, 1, 1, "#FFFCE8");
    pxRect(g, 6, -38, 1, 1, "#FFFCE8");
  }
  // Rosy cheeks & upbeat smile
  pxRect(g, -4, -33, 3, 2, "#F4928E");
  pxRect(g, 7, -33, 3, 2, "#F4928E");
  pxRect(g, 1, -32, 4, 1, "#962226");

  // Arm + Heroic Pixel Sword or Warm Lantern
  const armY = -22 + Math.round(beat * -2);
  pxRect(g, 6, armY, 8, 4, "#FCE4C4");
  if (pose === "lantern") {
    pxRect(g, 13, armY - 1, 2, 5, "#74442A");
    pxRect(g, 11, armY + 4, 6, 8, "#44281C");
    pxRect(g, 12, armY + 5, 4, 6, "#FFF29A");
  } else {
    // Gleaming pixel sword thrusting forward
    const ang = pose === "strike" ? -0.35 + swing * 0.25 : -0.18 + swing * 0.12;
    g.save();
    g.translate(12, armY + 2);
    g.rotate(ang);
    pxRect(g, -2, -4, 3, 8, "#FCD652"); // crossguard
    pxRect(g, -5, -1, 4, 2, "#74442A"); // hilt
    pxRect(g, 1, -2, 22, 4, "#121024"); // blade outline
    pxRect(g, 1, -1, 20, 2, "#EAF4FF"); // blade bright
    pxRect(g, 3, 0, 17, 1, "#8690AC");  // blade shade
    g.restore();
  }
  g.restore();
}

function drawPixelChest(g, x, y, openAmt = 0) {
  pxRect(g, x - 26, y - 30, 52, 30, "#121024");
  pxRect(g, x - 25, y - 29, 50, 28, "#A4683E");
  // Wood slats
  for (let row = 0; row < 4; row++) {
    pxRect(g, x - 25, y - 23 + row * 6, 50, 1, "#74442A");
  }
  // Lid shading
  pxRect(g, x - 25, y - 29, 50, 8, "#D4985C");
  pxRect(g, x - 25, y - 21, 50, 2, "#44281C");
  // Gold center band & lock
  pxRect(g, x - 5, y - 29, 10, 28, "#FCD652");
  pxRect(g, x - 4, y - 29, 3, 28, "#FFF29A");
  pxRect(g, x - 6, y - 20, 12, 10, "#121024");
  pxRect(g, x - 5, y - 19, 10, 8, "#FCD652");
  pxRect(g, x - 1, y - 16, 2, 3, "#121024");
  // Shine sparkle
  if (openAmt > 0.2) {
    pxRect(g, x - 16, y - 25, 3, 3, "#FFFCE8");
    pxRect(g, x + 12, y - 24, 2, 2, "#FFF29A");
  }
}

function drawRpgHud(g, pw, ph, { combo = 9, hitVal = "999", isBoss = false, tSec = 0, beat = 0, targetX = 160, targetY = 76 }) {
  // Inset HUD strictly inside 12% camera-safe margin so 1.25x zoom NEVER crops HP/LV1/COMBO!
  const mx = Math.round(pw * 0.12);
  const my = Math.round(ph * 0.12);

  // Top-left HP / LV1 RPG frame
  pxRect(g, mx, my, 68, 24, "#121024");
  pxRect(g, mx + 1, my + 1, 66, 22, "#FFFCE8");
  pxRect(g, mx + 2, my + 2, 64, 20, "#1E2042");

  g.fillStyle = "#FFFCE8";
  g.font = "bold 7px monospace";
  g.fillText("HP", mx + 5, my + 10);
  pxRect(g, mx + 18, my + 5, 44, 5, "#121024");
  pxRect(g, mx + 19, my + 6, 42, 3, "#60A842");
  pxRect(g, mx + 19, my + 6, 42, 1, "#9CD658");
  for (let s = 1; s < 5; s++) pxRect(g, mx + 19 + s * 8, my + 6, 1, 3, "#1E2042");

  g.fillStyle = "#FCD652";
  g.fillText("LV1", mx + 5, my + 18);
  pxRect(g, mx + 23, my + 14, 34, 4, "#121024");
  pxRect(g, mx + 24, my + 15, Math.round(14 + (Math.sin(tSec * 1.4) * 0.5 + 0.5) * 18), 2, "#F8A430");

  // Optional Boss Bar inside safe top band
  if (isBoss) {
    const bx = Math.round(pw * 0.48);
    const bw2 = Math.round(pw * 0.34);
    pxRect(g, bx, my + 2, bw2, 9, "#121024");
    pxRect(g, bx + 1, my + 3, bw2 - 2, 7, "#362A44");
    const hpW = Math.max(8, (bw2 - 4) * (0.72 - 0.25 * Math.sin(tSec * 0.9)));
    pxRect(g, bx + 2, my + 4, hpW, 5, "#D83E36");
    pxRect(g, bx + 2, my + 4, hpW, 2, "#F4928E");
    g.fillStyle = "#F4928E";
    g.font = "bold 7px monospace";
    g.fillText("BOSS", bx - 22, my + 9);
  }

  // Top-right COMBO counter inside safe margin
  const rx = pw - mx - 8;
  g.save();
  g.textAlign = "right";
  g.font = "bold 14px monospace";
  g.fillStyle = "#121024";
  g.fillText(String(combo), rx, my + 24);
  g.fillStyle = "#5C94E0";
  g.fillText(String(combo), rx - 1, my + 23);
  g.fillStyle = "#FFFCE8";
  g.font = "bold 8px monospace";
  g.fillText("COMBO", rx, my + 34);
  g.restore();

  // Beat-timed shrinking rhythm judgment circle
  const pulseFrac = 1 - ((tSec * 2) % 1);
  const ringR = 8 + pulseFrac * 18;
  g.save();
  g.strokeStyle = pulseFrac < 0.25 ? "#FFF29A" : "#F8A430";
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(targetX, targetY, ringR, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#26BCC4";
  g.beginPath();
  g.arc(targetX, targetY, 8, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Bouncing pixel damage/PERFECT popup on beats
  const popY = targetY + 12 - beat * 8;
  g.save();
  g.font = "bold 16px monospace";
  g.textAlign = "center";
  const txt = beat > 0.35 ? "PERFECT!" : hitVal;
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) {
    g.fillStyle = "#962226";
    g.fillText(txt, targetX + 24 + ox, popY + oy);
  }
  g.fillStyle = "#FFF29A";
  g.fillText(txt, targetX + 24, popY);
  g.restore();
}

export function createPixelCinemaStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'Microsoft YaHei', monospace",
        color: tokens.ink || "#FFFCE8",
        accentColor: tokens.accent || "#FCD652",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.04,
        carrier: "pixel-dialogue",
        textShadow: "2px 2px 0 #121024",
      };
    },
    render({ bgCtx, worldCtx, foreCtx, overscan, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress, kick } = state;
      const { width: W, height: H } = geometry;
      const isPortrait = geometry.aspect === "9:16";
      const fScale = getFramingScale(shot?.framing);
      const scene = resolveNarrativeScene(shot, shotIndex);
      const step12 = boilStep(tSec, 12);
      const beat = kick?.impulse || 0;

      const lowDims = {
        "16:9": [320, 180],
        "9:16": [180, 320],
        "1:1": [240, 240],
        "4:5": [216, 270],
      }[geometry.aspect] || [320, 180];
      const [pw, ph] = lowDims;
      const low = getLowCanvas(pw, ph);
      const g = low.getContext("2d", { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, pw, ph);

      const isNight = scene === "rainy-window" || scene === "alley-lantern" || shot?.paletteMood === "cold";
      const isDawn = scene === "rooftop-dawn" || shot?.paletteMood === "climax";
      const gy = Math.round(ph * (isPortrait ? 0.62 : 0.72));

      // 1. Sky gradient (will be quantized into crisp 32-color Bayer dithering!)
      const sky = g.createLinearGradient(0, 0, 0, gy);
      if (isDawn) {
        sky.addColorStop(0, "#4460A8");
        sky.addColorStop(0.55, "#CC8EB0");
        sky.addColorStop(1, "#FCD652");
      } else if (isNight) {
        sky.addColorStop(0, "#121024");
        sky.addColorStop(0.6, "#30386C");
        sky.addColorStop(1, "#5E4876");
      } else {
        sky.addColorStop(0, "#4460A8");
        sky.addColorStop(0.55, "#5C94E0");
        sky.addColorStop(1, "#8EC6FA");
      }
      g.fillStyle = sky;
      g.fillRect(0, 0, pw, ph);

      // Stars or sunny RPG clouds
      if (isNight) {
        for (let i = 0; i < 24; i++) {
          const sx = Math.floor(rand(i * 41 + 7) * pw);
          const sy = Math.floor(rand(i * 67 + 13) * (gy - 20));
          const tw = (step12 + i) % 8 < 5;
          pxRect(g, sx, sy, tw ? 2 : 1, tw ? 2 : 1, i % 3 === 0 ? "#FFF29A" : "#EAF4FF");
        }
      } else {
        drawPixelCloud(g, ((28 + tSec * 6) % (pw + 40)) - 20, 26, 1.1);
        drawPixelCloud(g, ((pw * 0.56 + tSec * 4.5) % (pw + 40)) - 20, 22, 1.0);
        if (isDawn) {
          g.fillStyle = "#FFF29A";
          g.beginPath();
          g.arc(pw * 0.68, gy - 26, 20, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 2. Scene-specific rich pixel world
      if (scene === "rainy-window") {
        // Castle brick fortress with glowing arched pixel window (inspired by benchmark frame 02!)
        const wallX = Math.round(pw * 0.38);
        pxRect(g, wallX, 0, pw - wallX, gy + 40, "#30386C");
        for (let row = 0; row < Math.ceil((gy + 40) / 8); row++) {
          const off = (row % 2) * 8;
          for (let col = 0; col < Math.ceil((pw - wallX) / 16) + 1; col++) {
            const bx = wallX + col * 16 - off;
            const by = row * 8;
            pxRect(g, bx, by, 15, 7, (row + col) % 3 === 0 ? "#445288" : "#30386C");
            pxRect(g, bx, by + 7, 16, 1, "#1E2042");
          }
        }
        // Glowing warm pixel window target
        const wx = Math.round(pw * 0.60);
        const wy = Math.round(ph * 0.22);
        pxRect(g, wx - 16, wy - 2, 32, 34, "#EAF4FF");
        pxRect(g, wx - 14, wy, 28, 30, "#D4985C");
        pxRect(g, wx - 12, wy + 2, 24, 26, "#FCD652");
        pxRect(g, wx - 1, wy, 2, 30, "#74442A");
        pxRect(g, wx - 14, wy + 14, 28, 2, "#74442A");
        // Targeting brackets around window
        pxRect(g, wx - 22, wy - 6, 5, 1, "#FFFCE8");
        pxRect(g, wx - 22, wy - 6, 1, 5, "#FFFCE8");
        pxRect(g, wx + 17, wy - 6, 5, 1, "#FFFCE8");
        pxRect(g, wx + 21, wy - 6, 1, 5, "#FFFCE8");
        // Pixel rain streaks
        for (let r = 0; r < 22; r++) {
          const rx = Math.floor(rand(r * 29 + 3) * pw);
          const ry = Math.floor((rand(r * 53 + 11) * ph + tSec * 90) % ph);
          pxRect(g, rx, ry, 1, 6, "#8EC6FA");
        }
      } else {
        // Rolling RPG mountains & lush dithered grass prairie
        for (let mx = 0; mx < pw; mx += 4) {
          const h1 = Math.round(24 + Math.sin(mx * 0.025 + 0.5) * 14 + Math.cos(mx * 0.055) * 7);
          pxRect(g, mx, gy - h1, 4, h1 + 2, isNight ? "#362A44" : "#4460A8");
        }
        const grass = g.createLinearGradient(0, gy, 0, ph);
        grass.addColorStop(0, isNight ? "#367638" : "#9CD658");
        grass.addColorStop(0.45, isNight ? "#1C482A" : "#60A842");
        grass.addColorStop(1, "#1C482A");
        g.fillStyle = grass;
        g.fillRect(0, gy, pw, ph - gy);

        // Treasure chest or street lamp landmark
        if (scene === "paper-letter" || scene === "rooftop-dawn") {
          drawPixelChest(g, Math.round(pw * 0.52), gy + 10, shotProgress);
        } else {
          // Retro RPG glowing street lamp post
          const lx = Math.round(pw * 0.66);
          pxRect(g, lx - 2, gy - 48, 4, 52, "#1E2042");
          pxRect(g, lx - 7, gy - 54, 14, 10, "#44281C");
          pxRect(g, lx - 5, gy - 52, 10, 6, "#FFF29A");
        }
      }

      // Apply authentic 32-color 4x4 Bayer ordered dithering to background BEFORE crisp sprite & HUD!
      applyBayerDither32(g, pw, ph, PALETTE_32, 28);

      // 3. Crisp animated pixel hero & RPG HUD
      const heroX = scene === "rainy-window" ? Math.round(pw * 0.25) : Math.round(pw * (0.28 + shotProgress * 0.06));
      const heroPose = scene === "alley-lantern" ? "lantern" : scene === "rooftop-dawn" ? "strike" : "adventure";
      const heroScale = (isPortrait ? 1.05 : 1.15) * fScale;
      drawPixelHero(g, heroX, gy + 12, {
        step12,
        pose: heroPose,
        scale: heroScale,
        facing: 1,
        beat,
      });

      const targetX = scene === "rainy-window" ? Math.round(pw * 0.60) : Math.round(pw * 0.52);
      const targetY = scene === "rainy-window" ? Math.round(ph * 0.32) : gy - 12;
      drawRpgHud(g, pw, ph, {
        combo: 7 + (Math.floor(tSec * 1.5) % 12),
        hitVal: scene === "rooftop-dawn" ? "999" : "256",
        isBoss: scene === "rainy-window" || scene === "rooftop-dawn",
        tSec,
        beat,
        targetX,
        targetY,
      });

      // Integer nearest-neighbor upscale onto full worldCanvas
      bgCtx.fillStyle = tokens.bgBase || "#121024";
      bgCtx.fillRect(0, 0, W + overscan * 2, H + overscan * 2);
      worldCtx.save();
      worldCtx.imageSmoothingEnabled = false;
      worldCtx.drawImage(low, 0, 0, pw, ph, 0, 0, W, H);
      applyAdaptToneGlaze(worldCtx, W, H, tokens, DEFAULT_META.tokens);
      worldCtx.restore();

      // Subtle golden sparkles in foreground on chorus beats
      if (beat > 0.15) {
        foreCtx.save();
        foreCtx.imageSmoothingEnabled = false;
        const pxUnit = Math.max(2, Math.round(W / pw));
        for (let i = 0; i < 10; i++) {
          const sx = Math.floor(rand(i * 43 + step12) * (W + overscan * 2));
          const sy = Math.floor(rand(i * 71 + step12) * (H + overscan * 2) * 0.65);
          foreCtx.fillStyle = i % 2 === 0 ? "#FFF29A" : (tokens.accent || "#FCD652");
          foreCtx.fillRect(sx, sy, pxUnit * 2, pxUnit * 2);
        }
        foreCtx.restore();
      }

      const scaleX = W / pw;
      const scaleY = H / ph;
      const hbW = 40 * heroScale * scaleX;
      const hbH = 52 * heroScale * scaleY;
      return {
        heroBounds: [{
          id: "pixel-hero",
          label: "RPG 像素勇者",
          x: clamp((heroX - 18 * heroScale) * scaleX, 16, W - hbW - 16),
          y: clamp((gy + 12) * scaleY - hbH, 16, geometry.safeZone.heroZone.bottom - hbH),
          w: hbW,
          h: hbH,
        }],
      };
    },
  };
}
