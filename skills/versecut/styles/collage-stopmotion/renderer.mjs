/**
 * Style 07: Cutout Collage Stop-Motion Picture Book (手工拼贴定格绘本 · v7.0 Mixed-Media Diorama Mastercraft)
 *
 * Completely elevated into an Aardman / Wes Anderson / museum-grade mixed-media collage world:
 *   - Every hand-cut building uses rich tactile paper patterns (vintage newsprint type columns,
 *     diagonal kraft corrugation, woven plaid, & indigo wash cardstock) topped with chimneys, gables,
 *     and catenary festoon fairy-light strings sagging softly between rooftops!
 *   - Replaces the empty brown lower half with a layered torn-paper twilight cobblestone street,
 *     glowing warm streetlamp light cones, & shimmering yellow cut-paper puddle reflections;
 *   - Upgrades the protagonist into a refined 3/4 illustrated scissor-cut traveler doll (layered wool
 *     coat, red plaid paper scarf, soft expressive profile & tiny glowing paper lantern) with crisp
 *     white cardstock margins & 5fps stop-motion charm!
 */
import { clamp, EASE, lerp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  drawTornPaperPoly,
  drawWashiTape,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "collage-stopmotion",
  name: "Paper Collage Picture Book",
  nameZh: "手工拼贴定格绘本",
  tokens: {
    bgBase: "#C0986A",
    ink: "#261E18",
    accent: "#D95240",
    lemon: "#F4D454",
    cobalt: "#243760",
    blushPink: "#EFA0B2",
  },
  optical: {
    bgBlurPx: 0,
    foreBlurPx: 0.35,
    vignetteOpacity: 0.15,
    lightOpacity: 0.13,
    lightColor: "rgba(255, 246, 218, 0.86)",
    flashColor: "rgba(255, 236, 148, 0.78)",
    grainOpacity: 0.045,
  },
};

function drawArtisanMemoryCard(ctx, cx, cy, w, h, {
  angle = 0,
  splitProgress = 1,
  variant = "harbor",
  seed = 11,
}) {
  const gap = (1 - EASE.outBack(clamp(splitProgress, 0, 1))) * 34;
  const seamBaseX = variant === "umbrella" ? -w * 0.22 : variant === "ticket" ? w * 0.08 : -w * 0.04;
  const seamPts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const drift = Math.sin(u * Math.PI * 1.4 + seed * 0.7) * 8;
    const jag = (i === 0 || i === 8) ? 0 : (rand(seed * 41 + i * 19) - 0.5) * 14;
    seamPts.push([seamBaseX + drift + jag, lerp(-h * 0.5, h * 0.5, u)]);
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * gap, side * gap * 0.20);
    ctx.rotate(side * (1 - splitProgress) * 0.11);
    ctx.shadowColor = "rgba(22, 14, 6, 0.30)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 8;

    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(-w * 0.5, -h * 0.5);
      for (const [sx, sy] of seamPts) ctx.lineTo(sx, sy);
      ctx.lineTo(-w * 0.5, h * 0.5);
    } else {
      ctx.moveTo(seamPts[0][0], seamPts[0][1]);
      ctx.lineTo(w * 0.5, -h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5);
      for (let i = seamPts.length - 1; i >= 0; i--) ctx.lineTo(seamPts[i][0], seamPts[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = "#FAF4E5";
    ctx.fill();
    ctx.strokeStyle = "#FAF4E5";
    ctx.lineWidth = 8.5;
    ctx.stroke();
    ctx.shadowColor = "transparent";
    ctx.clip();

    if (variant === "harbor") {
      const g = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      g.addColorStop(0, "#41607E");
      g.addColorStop(0.48, "#E2B986");
      g.addColorStop(0.56, "#314E6C");
      g.addColorStop(1, "#22364E");
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.fillStyle = "#F7D47A";
      ctx.beginPath(); ctx.arc(w * 0.16, -h * 0.08, h * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6B5446";
      ctx.beginPath(); ctx.ellipse(-w * 0.24, h * 0.28, w * 0.34, h * 0.24, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#F8F2E2";
      ctx.fillRect(-w * 0.24, -h * 0.08, 12, h * 0.24);
      ctx.fillStyle = "#C94A3A";
      ctx.fillRect(-w * 0.25, -h * 0.12, 14, 7);
    } else if (variant === "umbrella") {
      const g = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      g.addColorStop(0, "#758898");
      g.addColorStop(0.65, "#98A8B4");
      g.addColorStop(1, "#5C6D7C");
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      for (const [lx, ly] of [[-w * 0.28, -h * 0.12], [w * 0.28, -h * 0.06]]) {
        ctx.fillStyle = "rgba(248, 214, 134, 0.78)";
        ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill();
      }
      const ux = w * 0.10;
      ctx.strokeStyle = "#3E2A20";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ux, -h * 0.14); ctx.lineTo(ux, h * 0.26); ctx.stroke();
      ctx.fillStyle = "#C94238";
      ctx.beginPath(); ctx.arc(ux, -h * 0.02, Math.min(w, h) * 0.25, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#3B4A58";
      ctx.fillRect(ux - 17, h * 0.05, 14, h * 0.34);
      ctx.fillStyle = "#D49E46";
      ctx.fillRect(ux + 3, h * 0.07, 14, h * 0.32);
    } else {
      ctx.fillStyle = "#EFE5CE";
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.strokeStyle = "#3E5678";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-w * 0.42, -h * 0.38, w * 0.84, h * 0.76);
      ctx.fillStyle = "#293E64";
      ctx.fillRect(-w * 0.36, -h * 0.30, w * 0.48, h * 0.60);
      ctx.fillStyle = "#F6D478";
      ctx.beginPath(); ctx.arc(-w * 0.14, -h * 0.08, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#293E64";
      ctx.beginPath(); ctx.arc(-w * 0.10, -h * 0.11, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(196, 78, 62, 0.64)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w * 0.24, -h * 0.04, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w * 0.24, -h * 0.04, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(58, 48, 40, 0.45)";
      for (let ln = 0; ln < 3; ln++) {
        ctx.fillRect(w * 0.16, h * 0.12 + ln * 8, w * 0.22, 2.5);
      }
    }

    ctx.strokeStyle = "rgba(255, 250, 238, 0.92)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(seamPts[0][0], seamPts[0][1]);
    for (let i = 1; i < seamPts.length; i++) ctx.lineTo(seamPts[i][0], seamPts[i][1]);
    ctx.stroke();
    ctx.restore();
  }

  drawWashiTape(ctx, -w * 0.42, -h * 0.44, 56, 16, {
    angle: -0.60,
    baseColor: "rgba(238, 180, 168, 0.86)",
    stripeColor: "rgba(196, 86, 74, 0.44)",
    seed: seed + 3,
  });
  drawWashiTape(ctx, w * 0.42, -h * 0.42, 56, 16, {
    angle: 0.54,
    baseColor: "rgba(168, 206, 182, 0.86)",
    stripeColor: "rgba(82, 134, 108, 0.42)",
    pattern: "dot",
    seed: seed + 9,
  });
  ctx.restore();
}

/**
 * Mixed-media handcrafted paper city skyline with varied tactile textures (newsprint lines,
 * diagonal kraft stripes, plaid), chimney silhouettes, sagging rooftop fairy-light strings,
 * and progressively lighting warm paper windows!
 */
function drawMixedMediaCitySkyline(ctx, W, H, horizonY, u, { shotProgress = 0.5, beat = 0, step5 = 0 }) {
  const buildings = [
    { fx: 0.02, fw: 0.10, fh: 0.17, col: "#364662", tex: "stripe", roof: "flat", chim: true },
    { fx: 0.11, fw: 0.10, fh: 0.24, col: "#495B7A", tex: "newsprint", roof: "gable", chim: false },
    { fx: 0.21, fw: 0.10, fh: 0.16, col: "#644D4C", tex: "plaid", roof: "flat", chim: true },
    { fx: 0.31, fw: 0.11, fh: 0.27, col: "#2F415E", tex: "newsprint", roof: "spire", chim: false },
    { fx: 0.42, fw: 0.09, fh: 0.20, col: "#745948", tex: "stripe", roof: "gable", chim: true },
    { fx: 0.51, fw: 0.11, fh: 0.26, col: "#3A506E", tex: "plaid", roof: "flat", chim: false },
    { fx: 0.62, fw: 0.10, fh: 0.18, col: "#5C4B56", tex: "newsprint", roof: "gable", chim: true },
    { fx: 0.72, fw: 0.12, fh: 0.28, col: "#2D3D5A", tex: "stripe", roof: "spire", chim: false },
    { fx: 0.84, fw: 0.12, fh: 0.21, col: "#4C5E74", tex: "plaid", roof: "gable", chim: true },
  ];

  const roofAnchors = [];

  ctx.save();
  buildings.forEach((b, idx) => {
    const bx = W * b.fx;
    const bw = W * b.fw;
    const bh = H * b.fh;
    const jRot = (((step5 + idx) % 3) - 1) * 0.004;
    roofAnchors.push([bx + bw * 0.5, horizonY - bh - (b.roof === "gable" ? 12 * u : 0)]);

    ctx.save();
    ctx.translate(bx + bw * 0.5, horizonY);
    ctx.rotate(jRot);

    // Cutout white cardstock rim & deep paper drop shadow
    ctx.shadowColor = "rgba(18, 12, 6, 0.30)";
    ctx.shadowBlur = 14 * u;
    ctx.shadowOffsetX = 4 * u;
    ctx.shadowOffsetY = 6 * u;
    ctx.fillStyle = "#FAF4E5";
    ctx.beginPath();
    if (b.roof === "gable") {
      ctx.moveTo(-bw * 0.53, 12 * u);
      ctx.lineTo(-bw * 0.53, -bh + 24 * u);
      ctx.lineTo(0, -bh - 14 * u);
      ctx.lineTo(bw * 0.53, -bh + 24 * u);
      ctx.lineTo(bw * 0.53, 12 * u);
    } else if (b.roof === "spire") {
      ctx.moveTo(-bw * 0.53, 12 * u);
      ctx.lineTo(-bw * 0.53, -bh);
      ctx.lineTo(-bw * 0.22, -bh);
      ctx.lineTo(0, -bh - 30 * u);
      ctx.lineTo(bw * 0.22, -bh);
      ctx.lineTo(bw * 0.53, -bh);
      ctx.lineTo(bw * 0.53, 12 * u);
    } else {
      ctx.moveTo(-bw * 0.53, -bh - 5 * u);
      ctx.lineTo(bw * 0.53, -bh - 5 * u);
      ctx.lineTo(bw * 0.53, 13 * u);
      ctx.lineTo(-bw * 0.53, 13 * u);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Colored tactile paper facade (clipped to apply mixed-media paper patterns!)
    ctx.save();
    ctx.beginPath();
    if (b.roof === "gable") {
      ctx.moveTo(-bw * 0.47, 10 * u);
      ctx.lineTo(-bw * 0.47, -bh + 26 * u);
      ctx.lineTo(0, -bh - 6 * u);
      ctx.lineTo(bw * 0.47, -bh + 26 * u);
      ctx.lineTo(bw * 0.47, 10 * u);
    } else if (b.roof === "spire") {
      ctx.moveTo(-bw * 0.47, 10 * u);
      ctx.lineTo(-bw * 0.47, -bh + 4 * u);
      ctx.lineTo(-bw * 0.18, -bh + 4 * u);
      ctx.lineTo(0, -bh - 22 * u);
      ctx.lineTo(bw * 0.18, -bh + 4 * u);
      ctx.lineTo(bw * 0.47, -bh + 4 * u);
      ctx.lineTo(bw * 0.47, 10 * u);
    } else {
      ctx.moveTo(-bw * 0.47, -bh);
      ctx.lineTo(bw * 0.47, -bh);
      ctx.lineTo(bw * 0.47, 10 * u);
      ctx.lineTo(-bw * 0.47, 10 * u);
    }
    ctx.closePath();
    ctx.fillStyle = b.col;
    ctx.fill();
    ctx.clip();

    // Mixed-media paper craft texture inside each building silhouette!
    if (b.tex === "stripe") {
      ctx.strokeStyle = "rgba(250, 244, 229, 0.08)";
      ctx.lineWidth = 3 * u;
      for (let sy = -bh - 40 * u; sy < 40 * u; sy += 13 * u) {
        ctx.beginPath();
        ctx.moveTo(-bw, sy);
        ctx.lineTo(bw, sy + bw * 0.55);
        ctx.stroke();
      }
    } else if (b.tex === "newsprint") {
      ctx.fillStyle = "rgba(250, 244, 229, 0.09)";
      for (let ny = -bh + 12 * u; ny < 0; ny += 10 * u) {
        ctx.fillRect(-bw * 0.42, ny, bw * 0.36, 2.5 * u);
        ctx.fillRect(bw * 0.06, ny, bw * 0.36, 2.5 * u);
      }
    } else {
      ctx.strokeStyle = "rgba(250, 244, 229, 0.08)";
      ctx.lineWidth = 1.8 * u;
      for (let px = -bw * 0.45; px < bw * 0.45; px += 16 * u) {
        ctx.beginPath(); ctx.moveTo(px, -bh - 20 * u); ctx.lineTo(px, 10 * u); ctx.stroke();
      }
      for (let py = -bh; py < 10 * u; py += 16 * u) {
        ctx.beginPath(); ctx.moveTo(-bw * 0.5, py); ctx.lineTo(bw * 0.5, py); ctx.stroke();
      }
    }
    ctx.restore();

    // Tiny paper chimney
    if (b.chim) {
      ctx.fillStyle = "#3E2F2A";
      ctx.fillRect(bw * 0.16, -bh - 14 * u, 13 * u, 18 * u);
    }

    // Glowing warm cutout yellow windows lighting up in rhythm!
    const cols = 3;
    const rows = Math.max(2, Math.floor(bh / (40 * u)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const threshold = ((idx * 5 + r * 3 + c) % 13) / 15;
        const lit = shotProgress * 1.18 >= threshold;
        const wx = -bw * 0.34 + c * (bw * 0.26);
        const wy = -bh + (b.roof !== "flat" ? 34 * u : 18 * u) + r * 30 * u;
        const ww = Math.max(10 * u, bw * 0.16);
        const wh = 16 * u;
        if (lit) {
          const halo = ctx.createRadialGradient(wx + ww * 0.5, wy + wh * 0.5, 2, wx + ww * 0.5, wy + wh * 0.5, ww * 1.45);
          halo.addColorStop(0, `rgba(255, 226, 128, ${(0.42 + beat * 0.22).toFixed(2)})`);
          halo.addColorStop(1, "rgba(255, 226, 128, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(wx + ww * 0.5, wy + wh * 0.5, ww * 1.45, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = (r + c + idx) % 3 === 0 ? "#FCE082" : "#F3C65A";
        } else {
          ctx.fillStyle = "rgba(22, 28, 44, 0.58)";
        }
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
    ctx.restore();
  });

  // Charming festoon string lights draped between adjacent paper rooftops!
  for (let i = 1; i < roofAnchors.length - 1; i += 2) {
    const [x0, y0] = roofAnchors[i];
    const [x1, y1] = roofAnchors[i + 1];
    const mx = (x0 + x1) * 0.5;
    const my = Math.max(y0, y1) + 28 * u;
    ctx.strokeStyle = "rgba(44, 34, 28, 0.65)";
    ctx.lineWidth = 2.0 * u;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
    for (let b = 1; b <= 4; b++) {
      const t = b / 5;
      const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      ctx.fillStyle = `rgba(255, 228, 136, ${(0.36 + beat * 0.2).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(bx, by + 3 * u, 9 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b % 2 === 0 ? "#FFF2B2" : "#F6C858";
      ctx.beginPath(); ctx.arc(bx, by + 3 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Hand-torn foreground cobblestone street strip + vintage paper streetlamp + golden reflection scraps!
 */
function drawTornStreetForeground(ctx, W, H, horizonY, u, beat, step5) {
  ctx.save();
  // Hand-torn slate-indigo night pavement paper resting over the lower kraft corkboard
  drawTornPaperPoly(ctx, [
    [-20, horizonY + 12 * u],
    [W + 20, horizonY + 8 * u],
    [W + 20, H + 20],
    [-20, H + 20],
  ], { fill: "#384458", pulpColor: "#FAF4E5", pulpRimPx: 6.5 * u, seed: 83, shadow: true });

  // Cut-paper wet puddle shimmer scraps & warm streetlamp light pools
  for (let i = 0; i < 10; i++) {
    const px = W * (0.12 + i * 0.085) + (((step5 + i) % 2) * 3 * u);
    const py = horizonY + (42 + (i % 3) * 38) * u;
    const pw = (42 + (i % 4) * 20) * u;
    const ph = (7 + (i % 2) * 4) * u;
    ctx.fillStyle = i % 3 === 0
      ? `rgba(252, 220, 126, ${(0.44 + beat * 0.16).toFixed(2)})`
      : "rgba(250, 244, 229, 0.16)";
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 4 * u); ctx.fill();
  }

  // Hand-cut vintage streetlamp silhouette on right side casting a warm yellow paper light cone!
  const lx = W * 0.88;
  const ly = horizonY + 62 * u;
  // Translucent yellow triangular light cone
  const cone = ctx.createLinearGradient(lx, ly - 156 * u, lx, ly + 42 * u);
  cone.addColorStop(0, "rgba(252, 224, 126, 0.42)");
  cone.addColorStop(1, "rgba(252, 224, 126, 0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(lx - 12 * u, ly - 148 * u);
  ctx.lineTo(lx + 12 * u, ly - 148 * u);
  ctx.lineTo(lx + 86 * u, ly + 42 * u);
  ctx.lineTo(lx - 86 * u, ly + 42 * u);
  ctx.closePath();
  ctx.fill();

  // White paper-backed lamppost cutout
  ctx.strokeStyle = "#FAF4E5";
  ctx.lineWidth = 11 * u;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 160 * u); ctx.stroke();
  ctx.strokeStyle = "#262226";
  ctx.lineWidth = 6 * u;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 160 * u); ctx.stroke();
  ctx.fillStyle = "#FAF4E5";
  ctx.beginPath(); ctx.arc(lx, ly - 166 * u, 19 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FBE078";
  ctx.beginPath(); ctx.arc(lx, ly - 166 * u, 13 * u, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * Refined 3/4 illustrated scissor-cut paper doll with layered cardstock textures,
 * plaid scarf, stitched seams & warm handheld paper lantern!
 */
function drawPaperDoll(ctx, cx, cy, {
  scale = 1,
  variant = "girl",
  happy = false,
  tilt = 0,
  step5 = 0,
  holdLantern = false,
}) {
  const jRot = tilt + ((step5 % 3) - 1) * 0.015;
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(jRot);
  ctx.scale(s, s);

  // Layer 1: Tight contoured white cardstock cut-out backing + tactile shadow
  ctx.save();
  ctx.shadowColor = "rgba(20, 14, 8, 0.36)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#FCF8EE";
  ctx.strokeStyle = "#FCF8EE";
  ctx.lineWidth = 14;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(0, -118, 72, Math.PI * 0.88, Math.PI * 2.12);
  ctx.lineTo(66, -30);
  ctx.quadraticCurveTo(78, 54, 74, 174);
  ctx.lineTo(-74, 174);
  ctx.quadraticCurveTo(-78, 54, -66, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Layer 2: Back textured hair
  const hairCol = variant === "girl" ? "#463126" : "#342A26";
  ctx.fillStyle = hairCol;
  ctx.beginPath();
  if (variant === "girl") {
    ctx.moveTo(-72, -120);
    ctx.bezierCurveTo(-76, -196, 76, -196, 72, -120);
    ctx.lineTo(80, -12);
    ctx.quadraticCurveTo(0, 2, -80, -12);
    ctx.closePath();
  } else {
    ctx.arc(0, -124, 70, Math.PI * 0.85, Math.PI * 2.15);
    ctx.closePath();
  }
  ctx.fill();

  // Layer 3: Layered flared paper wool coat with stitched hem & buttons
  const coatCol = variant === "girl" ? "#D69E3B" : "#3C7A64";
  const coatSub = variant === "girl" ? "#E4B85E" : "#52927A";
  ctx.fillStyle = coatCol;
  ctx.beginPath();
  ctx.moveTo(-58, -26);
  ctx.lineTo(58, -26);
  ctx.lineTo(72, 172);
  ctx.lineTo(-72, 172);
  ctx.closePath();
  ctx.fill();
  // Diagonal woven paper stripe detail on coat
  ctx.save();
  ctx.strokeStyle = coatSub;
  ctx.lineWidth = 6;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * 22, -22); ctx.lineTo(i * 26, 168); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(252, 248, 238, 0.84)";
  ctx.lineWidth = 2.8;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(-54, -18, 108, 182);
  ctx.restore();

  // Crimson plaid hand-cut wool scarf wrapped warmly around neck!
  ctx.fillStyle = "#C94A38";
  ctx.beginPath(); ctx.roundRect(-48, -38, 96, 28, 12); ctx.fill();
  ctx.beginPath(); ctx.roundRect(14, -16, 26, 72, 8); ctx.fill();
  ctx.strokeStyle = "rgba(248, 224, 152, 0.65)";
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-36, -24); ctx.lineTo(36, -24); ctx.moveTo(27, -10); ctx.lineTo(27, 48); ctx.stroke();

  // Warm paper face turned softly 3/4 toward the city lights
  ctx.fillStyle = "#F8DFC7";
  ctx.beginPath(); ctx.ellipse(4, -108, 56, 62, 0, 0, Math.PI * 2); ctx.fill();
  for (const sx of [-24, 34]) {
    const blush = ctx.createRadialGradient(sx, -88, 2, sx, -88, 18);
    blush.addColorStop(0, "rgba(232, 120, 114, 0.48)");
    blush.addColorStop(1, "rgba(232, 120, 114, 0)");
    ctx.fillStyle = blush;
    ctx.beginPath(); ctx.arc(sx, -88, 18, 0, Math.PI * 2); ctx.fill();
  }

  // Refined delicate illustrated eyes & calm smile
  ctx.strokeStyle = "#34241C";
  ctx.lineWidth = 3.8;
  ctx.lineCap = "round";
  if (happy) {
    for (const ex of [-14, 24]) {
      ctx.beginPath();
      ctx.arc(ex, -102, 10, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(6, -78, 9, Math.PI * 0.16, Math.PI * 0.84); ctx.stroke();
  } else {
    for (const ex of [-14, 24]) {
      ctx.fillStyle = "#2A1E22";
      ctx.beginPath(); ctx.ellipse(ex + 2, -106, 6.4, 8.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(ex + 4, -109, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(6, -78, 8, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  }
  // Eyebrows
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-24, -124); ctx.quadraticCurveTo(-14, -129, -4, -124);
  ctx.moveTo(14, -124); ctx.quadraticCurveTo(24, -129, 34, -124);
  ctx.stroke();

  // Layered scissor-cut bangs with subtle white paper border & crimson clip
  ctx.fillStyle = hairCol;
  ctx.strokeStyle = "#FCF8EE";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-60, -122);
  ctx.quadraticCurveTo(-46, -184, 4, -184);
  ctx.quadraticCurveTo(52, -182, 62, -122);
  const bangs = [46, 28, 10, -10, -28, -46];
  for (let i = 0; i < bangs.length; i++) {
    ctx.lineTo(bangs[i], i % 2 === 0 ? -146 : -128);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (variant === "girl") {
    ctx.save();
    ctx.translate(32, -152);
    ctx.rotate(-0.36);
    ctx.fillStyle = "#D94C3C";
    ctx.strokeStyle = "#FCF8EE";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-15, -5.5, 30, 11, 5.5); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Optional tiny handheld paper lantern glowing warmly in hand!
  if (holdLantern) {
    const hx = 78;
    const hy = 52;
    const lg = ctx.createRadialGradient(hx, hy, 4, hx, hy, 64);
    lg.addColorStop(0, "rgba(255, 232, 138, 0.72)");
    lg.addColorStop(1, "rgba(255, 232, 138, 0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(hx, hy, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FCF8EE";
    ctx.beginPath(); ctx.roundRect(hx - 17, hy - 22, 34, 42, 8); ctx.fill();
    ctx.fillStyle = "#FBE078";
    ctx.strokeStyle = "#5A3820";
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(hx - 12, hy - 17, 24, 32, 6); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function createCollageStopmotionStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        color: tokens.ink || "#261E18",
        accentColor: tokens.accent || "#D94436",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.03,
        carrier: "kraft-tape",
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
      const step5 = boilStep(tSec, 5);
      const beat = kick?.impulse || 0;
      const isChorus = scene === "rooftop-dawn" || shot?.paletteMood === "climax";
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;

      if (isChorus) {
        bgCtx.fillStyle = tokens.lemon || "#F4D454";
        bgCtx.fillRect(0, 0, bw, bh);
        const bcx = bw * 0.5;
        const bcy = bh * 0.45;
        const rays = 18;
        const rot = (step5 * 0.04) % (Math.PI * 2);
        bgCtx.save();
        bgCtx.translate(bcx, bcy);
        bgCtx.rotate(rot);
        for (let i = 0; i < rays; i++) {
          const a0 = (i / rays) * Math.PI * 2;
          const a1 = a0 + (Math.PI / rays) * 0.82;
          bgCtx.fillStyle = i % 3 === 0 ? (tokens.accent || "#E25C44") : i % 3 === 1 ? "#F0A23A" : "#FBE784";
          bgCtx.beginPath();
          bgCtx.moveTo(0, 0);
          bgCtx.arc(0, 0, Math.hypot(W, H), a0, a1);
          bgCtx.closePath();
          bgCtx.fill();
        }
        bgCtx.restore();
      } else {
        fillPaperSurface(bgCtx, bw, bh, "corkboard");
        const splitH = bh * (isPortrait ? 0.54 : 0.61);
        drawTornPaperPoly(bgCtx, [
          [0, 0], [bw, 0],
          [bw, splitH - 16 * u],
          [0, splitH + 18 * u],
        ], { fill: tokens.cobalt || "#23365E", pulpColor: "#FAF4E5", pulpRimPx: 8 * u, seed: 41 });

        // Hand-cut stitched crescent moon & tiny stitched paper stars in night sky
        bgCtx.save();
        const mx = overscan + W * (isPortrait ? 0.22 : 0.14);
        const my = overscan + H * 0.17;
        bgCtx.fillStyle = "#F8DD82";
        bgCtx.strokeStyle = "#FAF4E5";
        bgCtx.lineWidth = 4 * u;
        bgCtx.beginPath();
        bgCtx.arc(mx, my, 32 * u, 0.4, Math.PI * 1.85);
        bgCtx.quadraticCurveTo(mx - 6 * u, my - 4 * u, mx + Math.cos(0.4) * 32 * u, my + Math.sin(0.4) * 32 * u);
        bgCtx.closePath();
        bgCtx.fill();
        bgCtx.stroke();
        bgCtx.restore();
      }
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);

      const heroBounds = [];
      if (isChorus) {
        const cx = W * 0.5;
        const cy = H * (isPortrait ? 0.44 : 0.50);
        const hs = (isPortrait ? 0.88 : 1.06) * u * fScale * (1 + beat * 0.05);
        worldCtx.save();
        worldCtx.translate(cx, cy - 40 * u);
        worldCtx.scale(hs, hs);
        worldCtx.shadowColor = "rgba(52, 24, 18, 0.26)";
        worldCtx.shadowBlur = 22;
        worldCtx.fillStyle = tokens.blushPink || "#EFA0B2";
        worldCtx.strokeStyle = "#FCF8EE";
        worldCtx.lineWidth = 14;
        worldCtx.beginPath();
        worldCtx.moveTo(0, 175);
        worldCtx.bezierCurveTo(-320, 40, -310, -230, -110, -210);
        worldCtx.bezierCurveTo(-40, -200, 0, -135, 0, -135);
        worldCtx.bezierCurveTo(0, -135, 40, -200, 110, -210);
        worldCtx.bezierCurveTo(310, -230, 320, 40, 0, 175);
        worldCtx.closePath();
        worldCtx.fill();
        worldCtx.stroke();
        worldCtx.restore();

        const dScale = (isPortrait ? 1.10 : 1.28) * u * fScale;
        drawPaperDoll(worldCtx, cx - 120 * dScale * 0.84, cy + 118 * u, { scale: dScale, variant: "boy", happy: true, tilt: -0.05, step5 });
        drawPaperDoll(worldCtx, cx + 116 * dScale * 0.84, cy + 122 * u, { scale: dScale, variant: "girl", happy: true, tilt: 0.06, step5: step5 + 1 });
        const hw = Math.min(W - 32, 385 * dScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 290 * dScale);
        heroBounds.push({
          id: "collage-duo",
          label: "拼贴双人主角",
          x: clamp(cx - hw * 0.5, 16, W - hw - 16),
          y: clamp(cy - hh * 0.52, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      } else {
        const cityHorizonY = H * (isPortrait ? 0.55 : 0.62);
        // Mixed-media paper skyline with fairy-light festoons & lighting windows
        drawMixedMediaCitySkyline(worldCtx, W, H, cityHorizonY, u, { shotProgress, beat, step5 });

        // Three distinct staggered Morandi artisan memory cards
        const p1 = clamp(shotProgress * 1.9, 0, 1);
        const p2 = clamp((shotProgress - 0.14) * 1.9, 0, 1);
        const p3 = clamp((shotProgress - 0.28) * 1.9, 0, 1);
        const pw = (isPortrait ? 240 : 284) * u;
        const ph = (isPortrait ? 148 : 176) * u;
        drawArtisanMemoryCard(worldCtx, W * (isPortrait ? 0.62 : 0.39), H * (isPortrait ? 0.20 : 0.24), pw, ph, { angle: -0.06, splitProgress: p1, variant: "ticket", seed: 12 });
        drawArtisanMemoryCard(worldCtx, W * (isPortrait ? 0.58 : 0.63), H * (isPortrait ? 0.34 : 0.20), pw, ph, { angle: 0.05, splitProgress: p2, variant: "harbor", seed: 25 });
        drawArtisanMemoryCard(worldCtx, W * (isPortrait ? 0.62 : 0.84), H * (isPortrait ? 0.47 : 0.30), pw * 0.86, ph * 0.86, { angle: -0.04, splitProgress: p3, variant: "umbrella", seed: 39 });

        // Hand-torn twilight street foreground with glowing streetlamp & wet golden scrap reflections!
        drawTornStreetForeground(worldCtx, W, H, cityHorizonY, u, beat, step5);

        // Foreground 3/4 hand-cut paper traveler girl holding tiny glowing paper lantern (kept cleanly left of wide lyrics!)
        const gx = W * (isPortrait ? 0.26 : 0.17);
        const gy = H * (isPortrait ? 0.56 : 0.63);
        const gScale = (isPortrait ? 1.12 : 1.30) * u * fScale;
        drawPaperDoll(worldCtx, gx, gy, { scale: gScale, variant: "girl", happy: scene === "alley-lantern", tilt: -0.04, step5, holdLantern: true });

        const hw = Math.min(W - 32, 176 * gScale);
        const hh = Math.min(geometry.safeZone.heroZone.bottom - 24, 264 * gScale);
        heroBounds.push({
          id: "collage-girl",
          label: "手工剪纸旅人",
          x: clamp(gx - hw * 0.5, 16, W - hw - 16),
          y: clamp(gy - hh * 0.74, 16, geometry.safeZone.heroZone.bottom - hh),
          w: hw,
          h: hh,
        });
      }

      // Foreground cutout paper stars & confetti on 5fps step
      foreCtx.save();
      const count = isChorus ? 16 : 9;
      for (let i = 0; i < count; i++) {
        const sx = (rand(i * 53 + 7) * bw + step5 * (i % 2 === 0 ? 10 : -8)) % bw;
        const sy = (rand(i * 89 + 19) * (H * 0.66) + step5 * 12) % (H * 0.66);
        const r = (9 + rand(i * 31) * 11) * u;
        foreCtx.save();
        foreCtx.translate(sx < 0 ? sx + bw : sx, sy);
        foreCtx.rotate(rand(i * 17) * Math.PI + step5 * 0.18);
        foreCtx.fillStyle = ["#F4D454", "#D95240", "#6B9EC0", "#EFA0B2", "#FAF4E5"][i % 5];
        foreCtx.strokeStyle = "#FCF8EE";
        foreCtx.lineWidth = 2.4 * u;
        foreCtx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const a2 = a + Math.PI / 5;
          if (k === 0) foreCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else foreCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          foreCtx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
        }
        foreCtx.closePath();
        foreCtx.fill();
        foreCtx.stroke();
        foreCtx.restore();
      }
      foreCtx.restore();

      return { heroBounds };
    },
  };
}
