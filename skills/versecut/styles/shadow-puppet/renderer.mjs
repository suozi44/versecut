/**
 * Style 11: Traditional Chinese Shadow Puppet Theater (中国传统皮影戏 · v6.0 Backlit Filigree Mastercraft)
 *
 * Deeply refined after 1:1 1080p visual audit:
 *   - FIXES the critical `multiply` compositing bug that previously made light carved cutouts invisible!
 *     Dyed-oxhide translucent robes/sleeves now composite in `multiply` (creating authentic darker leather
 *     overlaps), while carved filigree cutouts (云纹/海棠眼/如意莲瓣/冰裂纹) are painted AFTER exiting
 *     `multiply` with luminous oil-lamp backlight (`#FFF7DC`) so light genuinely shines through the leather!
 *   - Replaces the cryptic abstract wheel with authentic carved Chinese moon-gate lattice (`月洞花窗`)
 *     + scene-aware shadow-play staging across all 6 `sceneType` archetypes (including a carved glowing
 *     shadow-play night train gliding past the moon window for `rainy-window` / `station-train`, matching
 *     "留在月台最后一班车" with instant storytelling clarity!);
 *   - Upgraded articulated shadow beauty puppet with multi-layered dyed-leather costume (crimson robe,
 *     jade-green cloud collar & skirt panels, gold trim), hinged two-segment arm + orchid hand gesture,
 *     delicate phoenix-eye profile, ornate openwork headdress + swaying beaded buyao, and twin bamboo rods.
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
    bgBlurPx: 0.35,
    foreBlurPx: 1.0,
    vignetteOpacity: 0.32,
    lightOpacity: 0.14,
    lightColor: "rgba(255, 224, 148, 0.86)",
    flashColor: "rgba(255, 232, 162, 0.82)",
    grainOpacity: 0.042,
  },
};

/**
 * Draws luminous backlit carved leather cutouts (阴刻透光纹样) OUTSIDE `multiply`
 * so the warm oil-lamp light genuinely radiates through the puppet's dyed oxhide!
 */
function drawCutoutBlossom(ctx, x, y, r = 8) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(255, 248, 220, 0.92)";
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.44, r * 0.24, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#4A1A10";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCarvedAuspiciousCloud(ctx, x, y, scale = 1, tint = "rgba(176, 128, 66, 0.44)") {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = tint;
  ctx.strokeStyle = "rgba(82, 48, 20, 0.78)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-124, 30);
  ctx.bezierCurveTo(-138, -22, -78, -52, -46, -20);
  ctx.bezierCurveTo(-24, -74, 56, -76, 72, -22);
  ctx.bezierCurveTo(118, -30, 140, 12, 108, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Luminous backlit cloud scrolls
  ctx.strokeStyle = "rgba(255, 248, 220, 0.86)";
  ctx.lineWidth = 2.6;
  for (const [cx, cy, rr] of [[-62, 2, 17], [14, -18, 23], [74, 8, 15]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an ornate backlit carved Chinese Moon-Gate Lattice Window (雕花月洞窗)
 * with scene-aware shadow drama framed inside (gliding night train, rising dawn sun,
 * crescent moon, or hanging palace lantern).
 */
function drawCarvedMoonGate(ctx, cx, cy, r, { tSec = 0, scene = "rainy-window", shotProgress = 0.5, gold = "#D69C3A", crimson = "#B8241C" }) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft warm oil-lamp halo behind moon gate
  const halo = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.68);
  halo.addColorStop(0, "rgba(255, 252, 224, 0.96)");
  halo.addColorStop(0.48, "rgba(255, 222, 138, 0.58)");
  halo.addColorStop(0.84, "rgba(214, 146, 62, 0.16)");
  halo.addColorStop(1, "rgba(214, 146, 62, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.68, 0, Math.PI * 2);
  ctx.fill();

  // Inner luminous window aperture (clipped for shadow scene inside the moon gate!)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.clip();

  // Warm parchment backlight inside window
  const innerBg = ctx.createRadialGradient(0, -r * 0.1, r * 0.08, 0, 0, r * 0.96);
  innerBg.addColorStop(0, "#FFFCE6");
  innerBg.addColorStop(0.65, scene === "rooftop-dawn" ? "#FFE096" : "#F8E8BA");
  innerBg.addColorStop(1, "#DEC086");
  ctx.fillStyle = innerBg;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Traditional ice-crack / geometric lattice mullions (冰裂纹/回纹窗棂)
  ctx.strokeStyle = "rgba(136, 86, 36, 0.34)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.36); ctx.lineTo(r, -r * 0.36);
  ctx.moveTo(-r, r * 0.42); ctx.lineTo(r, r * 0.42);
  ctx.moveTo(-r * 0.44, -r); ctx.lineTo(-r * 0.44, r);
  ctx.moveTo(r * 0.44, -r); ctx.lineTo(r * 0.44, r);
  ctx.stroke();

  if (scene === "rainy-window" || scene === "station-train") {
    // Gliding carved shadow-play last train crossing the moon window with rail track, couplers & chimney!
    const trainX = lerp(-r * 0.92, r * 0.56, shotProgress);
    const trackY = r * 0.42;
    // Crisp dark carved railway line + ties right beneath the wheels
    ctx.strokeStyle = "#3E1E0C";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r, trackY + 6);
    ctx.lineTo(r, trackY + 6);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let tx = -r + 12; tx < r; tx += 18) {
      ctx.beginPath();
      ctx.moveTo(tx, trackY + 6);
      ctx.lineTo(tx - 5, trackY + 13);
      ctx.stroke();
    }
    // Steam cloud puffs trailing behind locomotive funnel
    for (let i = 0; i < 4; i++) {
      const sx = trainX + 18 - i * 32 - Math.sin(tSec * 3 + i) * 5;
      const sy = trackY - 76 - i * 13;
      ctx.fillStyle = `rgba(148, 108, 62, ${(0.28 - i * 0.05).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 13 + i * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Carved train carriages + locomotive funnel + iron couplers
    for (let c = 0; c < 3; c++) {
      const bx = trainX - c * 110;
      if (c > 0) {
        // Horizontal iron coupler bar connecting carriages unmistakably as a train
        ctx.fillStyle = "#2E160A";
        ctx.fillRect(bx + 48, trackY - 22, 16, 7);
      }
      ctx.fillStyle = "rgba(58, 30, 16, 0.88)";
      ctx.strokeStyle = "#2E160A";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 50, trackY - 54, 100, 46, 6);
      ctx.fill();
      ctx.stroke();
      // Leading locomotive stack & subtle cowcatcher nose
      if (c === 0) {
        ctx.fillStyle = "#3A1C0E";
        ctx.fillRect(bx + 22, trackY - 70, 14, 18);
        ctx.fillRect(bx + 18, trackY - 73, 22, 5);
        ctx.beginPath();
        ctx.moveTo(bx + 50, trackY - 12);
        ctx.lineTo(bx + 62, trackY + 2);
        ctx.lineTo(bx + 50, trackY + 2);
        ctx.closePath();
        ctx.fill();
      }
      // Luminous backlit carriage windows
      for (let w = 0; w < 3; w++) {
        ctx.fillStyle = "#FFF7D2";
        ctx.fillRect(bx - 38 + w * 29, trackY - 42, 19, 17);
      }
      // Carved flanged train wheels resting on the rail
      for (const wx of [bx - 28, bx + 26]) {
        ctx.fillStyle = "#3A1C0E";
        ctx.beginPath();
        ctx.arc(wx, trackY - 3, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF4CE";
        ctx.beginPath();
        ctx.arc(wx, trackY - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (scene === "rooftop-dawn") {
    // Backlit vermilion sun + soaring shadow crane pair
    ctx.fillStyle = "rgba(196, 46, 36, 0.72)";
    ctx.beginPath();
    ctx.arc(0, -r * 0.04, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFF7D8";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + tSec * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.48, -r * 0.04 + Math.sin(a) * r * 0.48);
      ctx.lineTo(Math.cos(a) * r * 0.66, -r * 0.04 + Math.sin(a) * r * 0.66);
      ctx.stroke();
    }
  } else if (scene === "alley-lantern") {
    // Hanging carved shadow palace lantern inside moon gate
    const sw = Math.sin(tSec * 2.2) * 0.08;
    ctx.save();
    ctx.rotate(sw);
    ctx.strokeStyle = "#4A2410";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 0.34); ctx.stroke();
    ctx.fillStyle = crimson;
    ctx.strokeStyle = "#2E120A";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.28, r * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawCutoutBlossom(ctx, 0, 0, r * 0.14);
    ctx.restore();
  } else {
    // Graceful carved shadow plum branch crossing bright moon disc
    ctx.strokeStyle = "#4E2610";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, r * 0.62);
    ctx.quadraticCurveTo(-r * 0.22, r * 0.36, r * 0.56, -r * 0.18);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 0.26);
    ctx.quadraticCurveTo(r * 0.10, -r * 0.20, r * 0.26, -r * 0.48);
    ctx.stroke();
    for (const [bx, by] of [[-r * 0.32, r * 0.38], [r * 0.16, r * 0.04], [r * 0.50, -r * 0.16], [r * 0.24, -r * 0.44]]) {
      ctx.fillStyle = "#B8241C";
      ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
      drawCutoutBlossom(ctx, bx, by, 9);
    }
  }
  ctx.restore(); // end aperture clip

  // Outer carved dyed-oxhide circular moon-gate ring
  ctx.strokeStyle = "rgba(142, 78, 28, 0.90)";
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.03, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#3E1E0C";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2);
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  // Luminous punched fretwork & blossom cutouts around ring (brightest points!)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const px = Math.cos(a) * r * 1.03;
    const py = Math.sin(a) * r * 1.03;
    if (i % 2 === 0) {
      drawCutoutBlossom(ctx, px, py, r * 0.068);
    } else {
      ctx.fillStyle = "#FFF7DC";
      ctx.beginPath();
      ctx.arc(px, py, r * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Top hanging gold ring & silk cord + swaying bottom crimson Chinese knot tassel (垂吊红流苏中国结)
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.56);
  ctx.lineTo(0, -r * 1.14);
  ctx.stroke();
  const tasSway = Math.sin(tSec * 2.3) * 8;
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.14);
  ctx.quadraticCurveTo(tasSway * 0.5, r * 1.28, tasSway, r * 1.46);
  ctx.stroke();
  ctx.fillStyle = crimson;
  ctx.beginPath(); ctx.roundRect(-8 + tasSway * 0.4, r * 1.18, 16, 14, 4); ctx.fill();
  ctx.fillStyle = gold;
  ctx.beginPath(); ctx.arc(tasSway * 0.5, r * 1.32, 4.5, 0, Math.PI * 2); ctx.fill();
  for (let ts = -2; ts <= 2; ts++) {
    ctx.strokeStyle = "rgba(184, 36, 28, 0.84)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tasSway * 0.5, r * 1.35);
    ctx.lineTo(tasSway + ts * 4.5, r * 1.56);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the upgraded articulated translucent leather shadow-play beauty:
 *   - Layer A (`multiply`): overlapping crimson upper robe, jade-green pleated skirt & articulated 2-segment sleeve;
 *   - Layer B (`source-over`): luminous backlit filigree cutouts (cloud scrolls, collar fretwork, floral eyelets)
 *     so lantern light visibly shines through the dyed leather;
 *   - Layer C: finely carved ivory profile face, phoenix eye, ornate black openwork headdress + swaying buyao;
 *   - Layer D: authentic trembling bamboo manipulation rods + articulated joint pins.
 */
function drawShadowBeautyPuppet(ctx, cx, cy, {
  scale = 1,
  tSec = 0,
  nod = 0,
  armRaise = 0,
  crimson = "#B8241C",
  jade = "#3A725A",
  gold = "#D69C3A",
}) {
  const s = scale;
  const tremor = Math.sin(tSec * 13.5) * 1.4 * s + Math.cos(tSec * 8.9) * 0.9 * s;
  const breath = Math.sin(tSec * 2.1) * 4.5 * s;

  ctx.save();
  ctx.translate(cx + tremor, cy + breath);
  ctx.scale(s, s);

  const upperArmAngle = -0.26 - armRaise * 0.42 + Math.sin(tSec * 2.6) * 0.07;
  const foreArmAngle = -0.34 - armRaise * 0.25 + Math.cos(tSec * 2.6) * 0.08;

  // --- LAYER A: Translucent Dyed-Oxhide Robes in `multiply` (authentic darker leather overlaps!) ---
  ctx.save();
  ctx.shadowColor = "rgba(42, 22, 8, 0.22)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.globalCompositeOperation = "multiply";

  // Jade-green translucent lower pleated skirt
  ctx.fillStyle = jade;
  ctx.globalAlpha = 0.80;
  ctx.strokeStyle = "#1E3228";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-42, 108);
  ctx.lineTo(48, 108);
  ctx.lineTo(84, 248);
  ctx.lineTo(-86, 248);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson translucent upper jacket (襦袄) overlapping skirt waist
  ctx.fillStyle = crimson;
  ctx.globalAlpha = 0.86;
  ctx.strokeStyle = "#3A120A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-46, 32);
  ctx.quadraticCurveTo(0, 14, 44, 34);
  ctx.quadraticCurveTo(60, 82, 62, 134);
  ctx.quadraticCurveTo(0, 152, -62, 134);
  ctx.quadraticCurveTo(-58, 82, -46, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Amber-gold cloud shoulder capelet (云肩)
  ctx.fillStyle = gold;
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = "#4A2C0C";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-48, 42);
  ctx.quadraticCurveTo(-24, 78, 0, 72);
  ctx.quadraticCurveTo(24, 78, 48, 42);
  ctx.quadraticCurveTo(0, 20, -48, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated 2-segment translucent crimson sleeve (natural overlap darkening at shoulder & elbow!)
  ctx.save();
  ctx.translate(-8, 66);
  ctx.rotate(upperArmAngle);
  ctx.fillStyle = crimson;
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = "#3A120A";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.roundRect(-20, -18, 92, 42, 18);
  ctx.fill();
  ctx.stroke();

  // Forearm & delicate orchid-finger silhouette
  ctx.translate(64, 2);
  ctx.rotate(foreArmAngle);
  ctx.beginPath();
  ctx.roundRect(-14, -15, 84, 34, 15);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore(); // EXIT `multiply`!

  // --- LAYER B: Luminous Backlit Huaxian Heritage Filigree Cutouts (华县非遗满工镂空!) ---
  ctx.save();
  // Warm translucent amber oxhide backlit inner glow across bodice center
  const oxGlow = ctx.createRadialGradient(0, 96, 8, 0, 96, 62);
  oxGlow.addColorStop(0, "rgba(255, 224, 146, 0.24)");
  oxGlow.addColorStop(1, "rgba(255, 224, 146, 0)");
  ctx.fillStyle = oxGlow;
  ctx.beginPath(); ctx.arc(0, 96, 62, 0, Math.PI * 2); ctx.fill();

  // Cloud shoulder openwork scallops & pearl dots
  for (const [fx, fy] of [[-26, 46], [0, 52], [26, 46]]) {
    drawCutoutBlossom(ctx, fx, fy, 8.2);
  }
  // Crimson bodice dense carved medallions, fretwork hem & snowflake eyelets (雪花纹/海棠眼)
  drawCutoutBlossom(ctx, -22, 92, 11);
  drawCutoutBlossom(ctx, 22, 92, 11);
  drawCutoutBlossom(ctx, 0, 118, 9.5);
  ctx.fillStyle = "rgba(255, 248, 220, 0.90)";
  for (const [dx, dy] of [[-38, 112], [38, 112], [-34, 72], [34, 72], [-18, 134], [18, 134]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 3.0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(255, 232, 168, 0.78)";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-54, 128); ctx.quadraticCurveTo(0, 144, 54, 128); ctx.stroke();

  // Jade skirt carved pleats, floral eyelets & lotus-petal wave scallops
  ctx.strokeStyle = "rgba(255, 246, 214, 0.86)";
  ctx.lineWidth = 2.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 22, 148);
    ctx.lineTo(i * 30, 238);
    ctx.stroke();
    drawCutoutBlossom(ctx, i * 25, 184 + (Math.abs(i) % 2) * 14, 6.2);
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(i * 28, 226, 11, Math.PI, 0);
    ctx.stroke();
  }
  // Sleeve openwork scrolls + articulated joint brass pins + delicate ivory orchid hand
  ctx.save();
  ctx.translate(-8, 66);
  ctx.rotate(upperArmAngle);
  ctx.strokeStyle = "rgba(255, 248, 220, 0.90)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(26, 3, 10, 0, Math.PI * 1.55);
  ctx.stroke();
  ctx.fillStyle = "#2A120A";
  ctx.beginPath(); ctx.arc(0, 3, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.translate(64, 2);
  ctx.rotate(foreArmAngle);
  ctx.strokeStyle = "rgba(255, 248, 220, 0.90)";
  ctx.beginPath();
  ctx.arc(28, 2, 9, 0, Math.PI * 1.55);
  ctx.stroke();
  ctx.fillStyle = "#2A120A";
  ctx.beginPath(); ctx.arc(0, 2, 4.2, 0, Math.PI * 2); ctx.fill();
  // Carved ivory orchid hand (兰花指)
  ctx.fillStyle = "rgba(248, 238, 212, 0.92)";
  ctx.strokeStyle = "#2A160C";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(64, -6);
  ctx.quadraticCurveTo(84, -14, 96, -8);
  ctx.quadraticCurveTo(86, 2, 92, 10);
  ctx.quadraticCurveTo(76, 12, 64, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // --- LAYER C: Articulated Carved Head & Openwork Filigree Headdress ---
  ctx.save();
  ctx.translate(4, 24);
  ctx.rotate(nod * 0.14 + Math.sin(tSec * 1.9) * 0.04);

  // Translucent ivory carved side profile facing RIGHT
  ctx.fillStyle = "rgba(250, 241, 218, 0.86)";
  ctx.strokeStyle = "#24160E";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-24, 8);
  ctx.lineTo(-24, -116);
  ctx.quadraticCurveTo(36, -114, 54, -76);
  ctx.lineTo(62, -54);
  ctx.lineTo(52, -42);
  ctx.quadraticCurveTo(56, -30, 50, -22);
  ctx.quadraticCurveTo(42, -4, 18, 4);
  ctx.lineTo(14, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arched brow, phoenix eye, blush & coral lip
  ctx.strokeStyle = "#1E140E";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(14, -82); ctx.quadraticCurveTo(34, -90, 46, -78);
  ctx.stroke();
  ctx.fillStyle = "#1E140E";
  ctx.beginPath();
  ctx.ellipse(32, -66, 11.5, 4.2, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFF8E0";
  ctx.beginPath(); ctx.arc(36, -67, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(216, 68, 56, 0.24)";
  ctx.beginPath(); ctx.ellipse(24, -44, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#C82820";
  ctx.beginPath(); ctx.ellipse(50, -29, 6.5, 4.2, 0.15, 0, Math.PI * 2); ctx.fill();
  // Jade-coral earring
  ctx.strokeStyle = "#B6842A";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-6, -36); ctx.lineTo(-6, -8); ctx.stroke();
  ctx.fillStyle = jade;
  ctx.beginPath(); ctx.arc(-6, -6, 5.5, 0, Math.PI * 2); ctx.fill();

  // Ornate black leather carved hair coiffure
  ctx.fillStyle = "#201612";
  ctx.strokeStyle = "#120B08";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, -96);
  ctx.bezierCurveTo(22, -158, -66, -164, -74, -92);
  ctx.bezierCurveTo(-82, -34, -52, 14, -22, 22);
  ctx.lineTo(6, -24);
  ctx.quadraticCurveTo(-18, -62, 24, -92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-40, -160, 40, 26, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bright backlit scrollwork cutouts inside hair
  ctx.strokeStyle = "#FFF7DC";
  ctx.lineWidth = 2.8;
  for (const [sx, sy, sr] of [[-36, -106, 13], [-46, -64, 15], [-28, -32, 10], [-42, -160, 12]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  // Phoenix headdress florals & swaying beaded buyao tassel
  for (const [fx, fy, col] of [[-12, -138, "#D43228"], [8, -120, "#F0E2B4"], [-60, -134, "#4E8E72"]]) {
    ctx.fillStyle = col;
    ctx.strokeStyle = "#24160E";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(fx, fy, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFF7DC";
    ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fill();
  }
  const buyaoSway = Math.sin(tSec * 4.4) * 8;
  ctx.strokeStyle = "#C69436";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-46, -154);
  ctx.quadraticCurveTo(-102, -168, -128 + buyaoSway, -138);
  ctx.stroke();
  for (let b = 0; b < 4; b++) {
    const bx = -112 - b * 6.5 + buyaoSway * (0.7 + b * 0.12);
    const by = -136 + b * 15;
    ctx.fillStyle = b % 2 === 0 ? "#C82C22" : "#E6B442";
    ctx.beginPath(); ctx.arc(bx, by, 5.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore(); // end head

  // --- LAYER D: Authentic Thin Dark Bamboo Manipulation Rods (操纵杆) ---
  const handWorldX = -8 + Math.cos(upperArmAngle) * 64 + Math.cos(upperArmAngle + foreArmAngle) * 76;
  const handWorldY = 66 + Math.sin(upperArmAngle) * 64 + Math.sin(upperArmAngle + foreArmAngle) * 76;
  ctx.strokeStyle = "rgba(38, 24, 14, 0.74)";
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(34, 24);
  ctx.lineTo(44, 286);
  ctx.moveTo(handWorldX, handWorldY);
  ctx.lineTo(handWorldX + 28, 286);
  ctx.stroke();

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
      const crimson = tokens.crimson || "#B8241C";
      const jade = tokens.jade || "#3A725A";
      const gold = tokens.gold || "#D69C3A";

      // 1. Backlit White Linen Shadow-Play Screen + Flickering Oil-Lamp Warm Vignette
      const bw = W + overscan * 2;
      const bh = H + overscan * 2;
      fillPaperSurface(bgCtx, bw, bh, "shadow-screen");
      applyAdaptToneGlaze(bgCtx, bw, bh, tokens, DEFAULT_META.tokens);
      const lampFlicker = 0.97 + Math.sin(tSec * 7.4) * 0.02 + Math.cos(tSec * 12.1) * 0.01;
      const lampX = bw * (isPortrait ? 0.56 : 0.62);
      const lampY = bh * (isPortrait ? 0.34 : 0.44);
      const lamp = bgCtx.createRadialGradient(lampX, lampY, 18 * u, lampX, lampY, Math.max(bw, bh) * 0.72);
      if (isWarmClimax) {
        lamp.addColorStop(0, `rgba(255, 246, 192, ${(0.88 * lampFlicker).toFixed(3)})`);
        lamp.addColorStop(0.45, "rgba(244, 182, 98, 0.38)");
        lamp.addColorStop(1, "rgba(52, 28, 14, 0.66)");
      } else {
        lamp.addColorStop(0, `rgba(255, 250, 224, ${(0.80 * lampFlicker).toFixed(3)})`);
        lamp.addColorStop(0.46, "rgba(226, 206, 162, 0.28)");
        lamp.addColorStop(1, "rgba(42, 28, 16, 0.64)");
      }
      bgCtx.fillStyle = lamp;
      bgCtx.fillRect(0, 0, bw, bh);

      // Atmospheric theatrical oil-lamp crepuscular glow rays radiating softly from behind moon gate
      bgCtx.save();
      bgCtx.translate(lampX, lampY);
      for (let ry = 0; ry < 7; ry++) {
        const a = -0.5 + ry * 0.48 + Math.sin(tSec * 0.35 + ry) * 0.04;
        bgCtx.fillStyle = "rgba(255, 244, 198, 0.055)";
        bgCtx.beginPath();
        bgCtx.moveTo(0, 0);
        bgCtx.arc(0, 0, Math.max(bw, bh) * 0.72, a, a + 0.16);
        bgCtx.closePath();
        bgCtx.fill();
      }
      bgCtx.restore();

      // Authentic carved redwood shadow-theater side curtains + drooping shadow willow fronds framing edges!
      bgCtx.save();
      for (const side of [-1, 1]) {
        const edgeX = side === -1 ? 0 : bw;
        bgCtx.fillStyle = "rgba(54, 28, 14, 0.78)";
        bgCtx.beginPath();
        bgCtx.moveTo(edgeX, 0);
        bgCtx.lineTo(edgeX - side * bw * 0.14, 0);
        bgCtx.quadraticCurveTo(edgeX - side * bw * 0.06, bh * 0.34, edgeX - side * bw * 0.10, bh);
        bgCtx.lineTo(edgeX, bh);
        bgCtx.closePath();
        bgCtx.fill();
        // Openwork carved golden-lit border eyelets along theater curtain edge
        bgCtx.strokeStyle = "rgba(226, 174, 88, 0.56)";
        bgCtx.lineWidth = 3 * u;
        bgCtx.beginPath();
        bgCtx.moveTo(edgeX - side * bw * 0.135, 0);
        bgCtx.quadraticCurveTo(edgeX - side * bw * 0.055, bh * 0.34, edgeX - side * bw * 0.095, bh);
        bgCtx.stroke();
      }
      // Delicate swaying shadow willow fronds draping softly from upper-right eave
      for (let w = 0; w < 3; w++) {
        const wx = overscan + W * (0.82 + w * 0.05);
        const wLen = (210 + w * 48) * u;
        const wSway = Math.sin(tSec * 1.4 + w) * 14 * u;
        bgCtx.strokeStyle = "rgba(54, 34, 18, 0.42)";
        bgCtx.lineWidth = 2.6 * u;
        bgCtx.beginPath();
        bgCtx.moveTo(wx, 0);
        bgCtx.quadraticCurveTo(wx + wSway * 0.5, wLen * 0.5, wx + wSway, wLen);
        bgCtx.stroke();
        bgCtx.fillStyle = "rgba(62, 86, 66, 0.36)";
        for (let lf = 1; lf <= 5; lf++) {
          const lt = lf / 6;
          const lx = wx + wSway * lt;
          const ly = wLen * lt;
          bgCtx.beginPath();
          bgCtx.ellipse(lx + (lf % 2 === 0 ? 8 : -8) * u, ly, 12 * u, 3.6 * u, lf % 2 === 0 ? 0.5 : -0.5, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }
      bgCtx.restore();

      drawCarvedAuspiciousCloud(bgCtx, overscan + W * 0.76 + Math.sin(tSec * 0.48) * 20 * u, overscan + H * 0.68, (isPortrait ? 0.88 : 1.12) * u);
      drawCarvedAuspiciousCloud(bgCtx, overscan + W * 0.22 - Math.sin(tSec * 0.42) * 16 * u, overscan + H * 0.22, 0.76 * u);

      // 2. Backlit Carved Moon-Gate Lattice Window with Scene-Specific Shadow Drama
      const moonX = W * (isPortrait ? 0.64 : 0.67);
      const moonY = H * (isPortrait ? 0.27 : 0.43);
      const moonR = (isPortrait ? 148 : 196) * u * (1 + beat * 0.035);
      drawCarvedMoonGate(worldCtx, moonX, moonY, moonR, { tSec, scene, shotProgress, gold, crimson });

      // 3. Articulated Translucent Dyed-Leather Shadow Beauty Puppet
      const pupX = W * (isPortrait ? 0.37 : 0.29);
      const pupY = H * (isPortrait ? 0.54 : 0.62);
      const pupScale = (isPortrait ? 1.38 : 1.72) * u * fScale;
      drawShadowBeautyPuppet(worldCtx, pupX, pupY, {
        scale: pupScale,
        tSec,
        nod: scene === "paper-letter" ? 0.34 : -0.08 + Math.sin(shotProgress * Math.PI) * 0.24,
        armRaise: isWarmClimax ? 0.82 : 0.36 + beat * 0.38,
        crimson,
        jade,
        gold,
      });

      // Delicate backlit celadon tea bowl + drifting warm tea steam on carved side tea stand (clear of subtitle!)
      const railH = (isPortrait ? 110 : 94) * u;
      worldCtx.save();
      const cupX = W * (isPortrait ? 0.78 : 0.76);
      const cupY = H - railH - 42 * u;
      // Slender carved wooden side tea stand rising cleanly from balustrade
      worldCtx.fillStyle = "rgba(48, 26, 14, 0.84)";
      worldCtx.fillRect(cupX - 52 * u, cupY + 4 * u, 104 * u, 8 * u);
      worldCtx.fillRect(cupX - 42 * u, cupY + 12 * u, 8 * u, 36 * u);
      worldCtx.fillRect(cupX + 34 * u, cupY + 12 * u, 8 * u, 36 * u);
      // Soft steam wisps rising from tea
      worldCtx.strokeStyle = "rgba(255, 248, 224, 0.54)";
      worldCtx.lineWidth = 2.4 * u;
      for (let st = -1; st <= 1; st += 2) {
        const sx = cupX + st * 10 * u;
        worldCtx.beginPath();
        worldCtx.moveTo(sx, cupY - 40 * u);
        worldCtx.quadraticCurveTo(sx + Math.sin(tSec * 2 + st) * 10 * u, cupY - 66 * u, sx - st * 4 * u, cupY - 90 * u);
        worldCtx.stroke();
      }
      worldCtx.fillStyle = tokens.jade !== DEFAULT_META.tokens.jade ? tokens.jade : "rgba(68, 134, 108, 0.66)";
      worldCtx.strokeStyle = "#263E34";
      worldCtx.lineWidth = 3.2 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(cupX - 38 * u, cupY - 34 * u);
      worldCtx.lineTo(cupX + 38 * u, cupY - 34 * u);
      worldCtx.quadraticCurveTo(cupX + 30 * u, cupY, cupX + 16 * u, cupY + 4 * u);
      worldCtx.lineTo(cupX - 16 * u, cupY + 4 * u);
      worldCtx.quadraticCurveTo(cupX - 30 * u, cupY, cupX - 38 * u, cupY - 34 * u);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.stroke();
      worldCtx.strokeStyle = "rgba(255, 248, 220, 0.86)";
      worldCtx.lineWidth = 2 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(cupX - 26 * u, cupY - 20 * u);
      worldCtx.lineTo(cupX + 26 * u, cupY - 20 * u);
      worldCtx.stroke();
      worldCtx.restore();

      // Traditional carved wood & openwork theater balustrade along bottom edge
      worldCtx.save();
      worldCtx.fillStyle = "rgba(38, 22, 12, 0.88)";
      worldCtx.fillRect(0, H - railH, W, railH);
      worldCtx.strokeStyle = "rgba(206, 154, 78, 0.66)";
      worldCtx.lineWidth = 3.5 * u;
      worldCtx.beginPath();
      worldCtx.moveTo(0, H - railH); worldCtx.lineTo(W, H - railH);
      worldCtx.moveTo(0, H - railH + 14 * u); worldCtx.lineTo(W, H - railH + 14 * u);
      worldCtx.stroke();
      for (let x = 24 * u; x < W; x += 96 * u) {
        const bx = x;
        const by = H - railH + 22 * u;
        const bw2 = 68 * u;
        const bh2 = railH - 36 * u;
        worldCtx.strokeRect(bx, by, bw2, bh2);
        // Inner carved key-fret motif
        worldCtx.strokeStyle = "rgba(255, 232, 174, 0.34)";
        worldCtx.lineWidth = 1.8 * u;
        worldCtx.strokeRect(bx + 10 * u, by + 8 * u, bw2 - 20 * u, bh2 - 16 * u);
        worldCtx.strokeStyle = "rgba(206, 154, 78, 0.66)";
        worldCtx.lineWidth = 3.5 * u;
      }
      worldCtx.restore();

      // Warm backlit floating dust motes
      foreCtx.save();
      for (let i = 0; i < 16; i++) {
        const px = (rand(i * 41 + 9) * bw + tSec * 16) % bw;
        const py = (rand(i * 71 + 13) * bh * 0.74 - tSec * 11 + bh) % (bh * 0.74);
        foreCtx.fillStyle = "rgba(255, 240, 184, 0.40)";
        foreCtx.beginPath();
        foreCtx.arc(px, py, (2.2 + rand(i * 19) * 3.4) * u, 0, Math.PI * 2);
        foreCtx.fill();
      }
      foreCtx.restore();

      const bwHero = Math.min(W - 32, 220 * pupScale);
      const bhHero = Math.min(geometry.safeZone.heroZone.bottom - 24, 326 * pupScale);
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
