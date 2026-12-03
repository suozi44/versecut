/** Six impressions of one journey, from dusk bokashi to the red mountain at dawn. */
import { clamp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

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

const TAU = Math.PI * 2;
function trace(g, p) {
  g.beginPath();
  g.moveTo(...p[0]);
  for (const a of p.slice(1)) {
    if (a.length === 6) g.bezierCurveTo(...a);
    else if (a.length === 4) g.quadraticCurveTo(...a);
    else g.lineTo(...a);
  }
}
function block(g, c, p, key, width = 1.6) {
  trace(g, p);
  g.closePath();
  g.fillStyle = c;
  g.fill();
  if (key) {
    g.strokeStyle = key;
    g.lineWidth = width;
    g.stroke();
  }
}
function cut(g, c, l, p) {
  trace(g, p);
  g.strokeStyle = c;
  g.lineWidth = l;
  g.stroke();
}
const EDITIONS = {
  // top wiping, midtone, horizon, mountain, disk, title
  "rainy-window": ["#344f61", "#8da6a7", "#decfa4", "#627c82", "#d8c48d", "大橋驟雨"],
  "station-train": ["#304863", "#9aaeba", "#edcd92", "#677f89", "#e6a360", "東海道驛"],
  "alley-lantern": ["#30395b", "#ac8d92", "#f0c193", "#895b64", "#d7553d", "夕暮燈市"],
  "rooftop-dawn": ["#365276", "#9fb9c3", "#f6d190", "#b85c45", "#cc4d36", "凱風快晴"],
  "paper-letter": ["#566d87", "#bcc7b6", "#f1dec0", "#839394", "#d38666", "江岸寄書"],
  "starlight-horizon": ["#182b49", "#406682", "#9fb4b1", "#536e81", "#f5df9b", "山風星月"],
};
function kasumi(g, x, y, size, tone) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  // Long horizontal cuts with joined, round-ended fingers (suyari-gasumi).
  const p = [
    [-130, 0],
    [-134, -5, -126, -8, -118, -8],
    [-33, -8],
    [-22, -10, -22, -17, -34, -17],
    [-61, -17],
    [-70, -17, -71, -25, -59, -26],
    [81, -26],
    [91, -26, 92, -18, 81, -17],
    [55, -17],
    [45, -17, 45, -10, 54, -10],
    [136, -10],
    [149, -10, 150, -1, 138, 0],
  ];
  block(g, tone, p, "#b4965f", 1.4);
  cut(g, "#ebcd8b", 1.5, [
    [-115, -6],
    [-46, -6],
  ]);
  g.restore();
}
function fuji(g, x, y, w, h, col) {
  g.save();
  g.translate(x, y);
  g.scale(w / 400, h / 220);
  block(
    g,
    col,
    [
      [-214, 0],
      [-146, -24, -72, -91, -18, -200],
      [-7, -198],
      [0, -202],
      [17, -200],
      [69, -100, 128, -27, 213, 0],
    ],
    "#425768",
    1.7,
  );
  block(g, "rgba(34,61,84,.30)", [
    [0, -199],
    [17, -199],
    [77, -96, 134, -28, 213, 0],
    [91, 0],
    [45, -77, 20, -128, 10, -166],
    [-3, -142],
  ]);
  block(g, "#eee8d2", [
    [-43, -153],
    [-18, -200],
    [-7, -198],
    [0, -202],
    [17, -200],
    [43, -152],
    [23, -170],
    [27, -151],
    [10, -178],
    [1, -157],
    [4, -181],
    [-9, -170],
    [-18, -143],
    [-15, -173],
  ]);
  for (let i = 0; i < 11; i++) {
    const f = (i - 5) / 6;
    cut(g, "rgba(246,224,183,.42)", 1.4, [
      [f * 33, -147 + Math.abs(f) * 15],
      [f * 71, -74, f * 131, -35 + rand(i + 4) * 14],
    ]);
  }
  g.restore();
}
function wood(g, w, h) {
  g.save();
  g.strokeStyle = "rgba(76,57,42,.095)";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 57; i++) {
    const x = rand(i * 27 + 5) * w,
      y = rand(i * 41 + 7) * h,
      len = 30 + rand(i * 17 + 9) * w * 0.47;
    g.moveTo(x, y);
    g.bezierCurveTo(x + 0.28 * len, y - 5, x + 0.68 * len, y + 4, x + len, y);
  }
  for (let i = 0; i < 6; i++) {
    const x = w * 0.25,
      y = h * 0.28;
    g.moveTo(x - 30 - i * 15, y);
    g.bezierCurveTo(x - 8, y - i * 1.3, x + 6, y - i * 2, x + 38 + i * 13, y);
  }
  g.stroke();
  g.restore();
}
function breaker(g, x, y, sx, sy, body, light, t, seed) {
  g.save();
  g.translate(x + Math.sin(t * 0.68 + seed) * 3, y);
  g.scale(sx, sy);
  const cream = "#f1e8cc";
  block(
    g,
    body,
    [
      [-295, 56],
      [-193, 41, -159, 2, -116, -65],
      [-71, -135, -27, -153, 17, -141],
      [50, -132, 66, -111, 61, -94],
      [53, -114, 35, -119, 17, -104],
      [-13, -79, -40, -2, 23, 17],
      [100, 49, 170, -5, 420, 43],
      [700, 70],
      [950, 62],
      [1200, 76],
      [1200, 1800],
      [-1400, 1800],
      [-1400, 96],
      [-650, 61],
      [-295, 56],
    ],
    "#27485c",
    2.4,
  );
  if (seed === 47) {
    // The indigo overprint turns *inside* the hollow; clip to the first key block
    // so azurite ribbons never leak into the untouched paper between the claws.
    g.save();
    g.clip();
    for (let j = 0; j < 7; j++) {
      const k = j * 7;
      block(g, j % 2 ? "#588e99" : "#78a9ab", [
        [-257 + k * 1.8, 63 + k * 0.12],
        [-154 + k, 37, -114 + k, -91, -47 + k, -118],
        [-26 + k, -135, 5 + k * 0.35, -137, 26 + k * 0.24, -131],
        [3 + k * 0.4, -138, -26 + k, -123, -46 + k, -111],
        [-114 + k, -58, -135 + k, 30, -223 + k * 1.5, 65],
      ]);
    }
    block(g, "#224a69", [
      [-34, -96],
      [-67, -29, -61, 18, 2, 36],
      [53, 53, 95, 36, 141, 34],
      [85, 41, 54, 31, 25, 22],
      [-16, 8, -34, -30, -15, -80],
    ]);
    for (let j = 0; j < 4; j++)
      cut(g, j % 2 ? "#89b4b0" : "#476f86", 2.1, [
        [2 - j * 7, -112 + j * 3],
        [-62 - j * 7, -40, -54 - j * 9, 24, 19 - j * 3, 34 + j * 4],
        [53, 49 + j * 2, 86, 35 + j * 2, 118 + j * 18, 34 + j * 2],
      ]);
    g.restore();
  }
  // The outer lip hooks back into the hollow. Each foam splinter tapers to zero.
  block(g, cream, [
    [-133, -45],
    [-92, -113, -51, -153, 3, -146],
    [34, -145, 55, -128, 61, -109],
    [45, -127, 31, -133, 24, -128],
    [31, -123, 36, -116, 35, -108],
    [20, -125, 10, -124, 5, -117],
    [15, -119, 21, -112, 20, -102],
    [8, -115, -3, -115, -13, -107],
    [-25, -97, -37, -85, -46, -70],
    [-41, -88, -41, -96, -30, -111],
    [-62, -94, -79, -80, -93, -57],
    [-86, -77, -77, -92, -64, -103],
    [-96, -85, -112, -63, -133, -45],
  ]);
  for (let i = 0; i < 6; i++) {
    const n = i * 6;
    cut(g, i % 2 ? light : "#abc2b6", i % 3 ? 1.4 : 2.2, [
      [-245 + n, 50 + n * 0.2],
      [-152 + n * 0.5, 33, -128 + n, -58, -68 + n, -99],
      [-50 + n, -111, -41 + n, -115, -36 + n, -115],
    ]);
  }
  if (seed === 47) {
    // Short forked, down-turning tips; the farther tendrils break away into spray.
    for (const [X, Y, scale, angle] of [
      [9, -140, 0.66, -0.34],
      [30, -133, 0.82, -0.16],
      [47, -125, 0.96, 0.06],
      [59, -115, 0.72, 0.18],
      [40, -109, 0.43, 0.42],
      [74, -107, 0.37, 0.26],
      [-16, -137, 0.5, -0.5],
    ]) {
      g.save();
      g.translate(X, Y);
      g.rotate(angle);
      g.scale(scale, scale);
      block(g, cream, [
        [-8, 3],
        [-2, -4, 6, -3, 13, 1],
        [21, 5, 24, 13, 22, 19],
        [19, 12, 16, 9, 11, 9],
        [14, 16, 13, 20, 10, 23],
        [10, 13, 5, 8, 1, 8],
        [-5, 9, -8, 12, -12, 15],
        [-9, 8, -8, 6, -8, 3],
      ]);
      g.restore();
    }
  }
  for (let i = 0; i < 30; i++) {
    const f = rand(seed + i * 11),
      X = -50 + f * 154,
      Y = -140 + f * f * 60 - rand(i * 19 + seed) * 24;
    g.fillStyle = cream;
    g.beginPath();
    g.ellipse(X, Y, 1 + rand(i * 5 + 7) * 3.3, 1 + rand(i + 5) * 1.6, 0.6, 0, TAU);
    g.fill();
  }
  g.restore();
}
function bridge(g, w, y, rails) {
  const arc = (x) => y + Math.pow((x - w * 0.46) / w, 2) * 63;
  const dark = "#4e4439";
  for (let x = -18; x < w + 30; x += 118) {
    const b = arc(x);
    cut(g, dark, 10, [
      [x, b],
      [x - 4, b + 88],
    ]);
    cut(g, "#975441", 3, [
      [x - 2, b + 5],
      [x - 5, b + 82],
    ]);
    if (rails) {
      // Diagonal scarf joints are cut into the piled trestle, below the walkway.
      cut(g, "#514d47", 4, [
        [x - 2, b + 43],
        [x + 86, arc(x + 86) + 7],
      ]);
      cut(g, "#a47857", 1.4, [
        [x, b + 42],
        [x + 86, arc(x + 86) + 6],
      ]);
      cut(g, dark, 9, [
        [x, b],
        [x, b - 42],
      ]);
      cut(g, "#a3543d", 4, [
        [x - 1, b - 3],
        [x - 1, b - 42],
      ]);
      g.fillStyle = "#344b4d";
      g.beginPath();
      g.arc(x, b - 46, 7, 0, TAU);
      g.fill();
      block(g, "#455958", [
        [x - 4, b - 52],
        [x, b - 60],
        [x + 4, b - 52],
      ]);
      cut(g, "#c7a775", 1.7, [
        [x - 5, b - 43],
        [x + 5, b - 43],
      ]);
      cut(g, "#d4bc89", 1.1, [
        [x - 2, b - 51],
        [x - 5, b - 49, x - 5, b - 46],
      ]);
    }
  }
  for (const [dy, l, c] of [
    [0, 16, dark],
    [-3, 8, "#ac6348"],
    [-6, 2, "#dcad78"],
    ...(rails
      ? [
          [-28, 4, "#92543e"],
          [-39, 6, dark],
          [-40, 2.3, "#c47b54"],
        ]
      : []),
  ]) {
    const points = [];
    for (let x = -20; x <= w + 40; x += 20) points.push([x, arc(x) + dy]);
    cut(g, c, l, points);
  }
}
// Sparse, parallel key-block cuts with open paper between them. Each drop fades
// before it resets; this stays a shower, not a screen of crawling hatch marks.
function rainCuts(g, x, y, width, height, n, seed, t, opacity) {
  for (let j = 0; j < n; j++) {
    const k = seed + j * 31, f = (t * 0.78 + rand(k + 8)) % 1;
    const l = 24 + 38 * rand(k + 7), d = f * 62;
    const X = x + width * rand(k) - d * 0.35, Y = y + height * rand(k + 1) + d;
    cut(g, `rgba(46,62,75,${opacity * Math.sin(Math.PI * f)})`, 1.3, [[X, Y], [X - l * 0.35, Y + l]]);
  }
}
function motif(g, w, h, scene, t) {
  const x = w * 0.77,
    y = h * 0.57;
  if (scene === "station-train") {
    const X = w * 0.72 + Math.sin(t * 0.2) * 25;
    cut(g, "#51606a", 3, [
      [w * 0.51, y],
      [w, y - 3],
    ]);
    for (let j = 0; j < 3; j++) {
      g.fillStyle = "#4b5560";
      g.fillRect(X - j * 46, y - 23, 42, 19);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = "#dac9a2";
        g.fillRect(X - j * 46 + 4 + k * 10, y - 19, 5, 6);
      }
    }
    g.fillStyle = "#49566a";
    g.fillRect(X + 30, y - 33, 7, 14);
  }
  if (scene === "alley-lantern") {
    // Two low shoreline copses, not an evenly spaced row of houses on the mountain face.
    for (const [shoreX, size, seed] of [[0.61, 0.86, 3], [0.79, 1, 19]]) {
      g.save();
      g.translate(w * shoreX, h * 0.632);
      const scale = size * Math.min(w / 1500, 1);
      g.scale(scale, scale);
      block(g, "#687b79", [[-74, 1], [-55, -5, -37, -6, -15, -3], [12, -7, 50, -5, 73, 1]]);
      for (let j = 0; j < 9; j++) {
        const X = -58 + j * 14 + 7 * rand(seed + j), height = 5 + 8 * rand(seed + j * 13);
        cut(g, "#596e6e", 1.4, [[X, -1], [X + 1.4, -height]]);
        block(g, "#586c6d", [[X - 6, -height + 3], [X - 1, -height - 5, X + 8, -height + 1], [X + 1, -height + 2]]);
      }
      for (const X of (seed === 3 ? [-22, -6] : [20])) {
        g.fillStyle = "#917d71";
        g.fillRect(X, -7, 12, 6);
        block(g, "#59676a", [[X - 3, -6], [X + 4, -12], [X + 15, -7]]);
        g.fillStyle = "#e7ad71";
        g.fillRect(X + 7, -5.8, 2.6, 3.3);
      }
      g.restore();
    }
  }
  if (scene === "paper-letter") {
    g.save();
    g.translate(x, h * 0.36);
    g.rotate(-0.16);
    block(
      g,
      "#faf1d6",
      [
        [-33, -16],
        [31, -16],
        [31, 16],
        [-33, 16],
      ],
      "#847157",
      1.5,
    );
    cut(g, "#847157", 1.5, [
      [-33, -16],
      [0, 4],
      [30, -16],
    ]);
    g.restore();
  }
}

function drawWoodblockBijin(ctx, cx, groundY, { scale = 1, tSec = 0, beat = 0 }) {
  const s = scale;
  const sway = Math.sin(tSec * 1.8) * 6;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(s, s);

  // Crimson Wagasa Oil-Paper Umbrella with Bamboo Ribs
  ctx.save();
  ctx.translate(16 + sway * 0.3, -290);
  ctx.rotate(-0.18 + Math.sin(tSec * 1.4) * 0.04);
  ctx.strokeStyle = "#3E2614";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 146);
  ctx.stroke();
  ctx.fillStyle = "#c73429";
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
  ctx.beginPath();
  ctx.moveTo(-98, 2);
  ctx.quadraticCurveTo(0, -34, 98, 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(30, 27, 24, 0.55)";
  ctx.lineWidth = 1.65;
  for (let r = -5; r <= 5; r++) {
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(r * 27, 18);
    ctx.stroke();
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
  ctx.fill();
  ctx.stroke();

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
  ctx.save(); ctx.clip();
  ctx.strokeStyle = "rgba(233,226,191,.74)";
  ctx.lineWidth = 2.2;
  for (let row = 0; row < 4; row++) {
    for (let col = -3; col <= 2; col++) {
      ctx.beginPath();
      for (const r of [5, 10, 15]) {
        const x = col * 32 + (row % 2) * 16;
        ctx.moveTo(x - r, -67 + row * 22);
        ctx.arc(x, -67 + row * 22, r, Math.PI, 0);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = "#FAF3E2";
  ctx.beginPath();
  ctx.moveTo(-26, -214);
  ctx.lineTo(-4, -168);
  ctx.lineTo(24, -212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath();
  ctx.moveTo(-18, -214);
  ctx.lineTo(-4, -184);
  ctx.lineTo(14, -212);
  ctx.closePath();
  ctx.fill();
  // Rich ochre-gold Obi sash
  ctx.fillStyle = "#D8A44E";
  ctx.fillRect(-52, -138, 104, 44);
  ctx.strokeRect(-52, -138, 104, 44);
  ctx.fillStyle = "#C63E2E";
  ctx.fillRect(-52, -120, 104, 10);
  for (let j = -2; j <= 2; j++) {
    const x = j * 18;
    block(ctx, "#f8e6a8", [
      [x, -134],
      [x + 5, -129],
      [x, -124],
      [x - 5, -129],
    ]);
  }
  // The near sleeve bends to meet the bamboo handle rather than hanging behind it.
  block(
    ctx,
    "#375f7e",
    [
      [33, -195],
      [52, -185, 53, -163, 49, -151],
      [23, -158],
      [4, -178],
      [14, -189],
      [32, -177],
    ],
    "#242e3a",
    2,
  );
  block(
    ctx,
    "#f4dbb8",
    [
      [8, -181],
      [6, -190, 14, -197, 18, -192],
      [23, -189, 21, -182, 17, -178],
    ],
    "#433d35",
    1.4,
  );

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
  ctx.beginPath();
  ctx.arc(-20, -244, 10, 0, Math.PI * 2);
  ctx.fill();
  // Classic Edo woodblock graceful narrow brow, almond eye, delicate nose & crimson lip
  ctx.strokeStyle = "#1E1B18";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-30, -264);
  ctx.quadraticCurveTo(-20, -270, -10, -264);
  ctx.moveTo(-28, -254);
  ctx.quadraticCurveTo(-19, -259, -10, -254);
  ctx.moveTo(-22, -250);
  ctx.lineTo(-28, -240); // delicate nose bridge
  ctx.stroke();
  ctx.fillStyle = "#1E1B18";
  ctx.beginPath();
  ctx.arc(-19, -254, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath();
  ctx.ellipse(-22, -232, 6, 3.6, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Classic Edo Shimada Coiffure + Vermilion Kanzashi Hairpins (framing the back & top, leaving face clear!)
  ctx.fillStyle = "#1C1A18";
  ctx.beginPath();
  ctx.arc(8, -262, 34, -Math.PI * 0.82, Math.PI * 0.56);
  ctx.quadraticCurveTo(4, -246, -8, -280);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(30, -286, 22, 16, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#D8A44E";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, -278);
  ctx.lineTo(54, -298);
  ctx.stroke();
  ctx.fillStyle = "#C63E2E";
  ctx.beginPath();
  ctx.arc(16, -284, 7.5, 0, Math.PI * 2);
  ctx.fill();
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
    render({ bgCtx: g, worldCtx: a, foreCtx: fg, overscan: o, state }) {
      const { geometry, tSec, shot, shotIndex } = state,
        {
          width: W,
          height: H,
          unit: u,
          safeZone: { heroZone: z },
        } = geometry;
      const scene = resolveNarrativeScene(shot, shotIndex),
        [top, mid, gold, mountain, disc, title] = EDITIONS[scene],
        w = W / u,
        h = H / u;
      const sky = g.createLinearGradient(0, o, 0, o + H * 0.66);
      sky.addColorStop(0, top);
      sky.addColorStop(0.32, mid);
      sky.addColorStop(0.77, gold);
      sky.addColorStop(1, "#eadfc3");
      g.fillStyle = sky;
      g.fillRect(0, 0, W + 2 * o, H + 2 * o);
      g.save();
      g.translate(o, o);
      g.scale(u, u);
      const night = scene === "starlight-horizon",
        rain = scene === "rainy-window";
      if (night) {
        g.fillStyle = "#f3dfad";
        for (let j = 0; j < 54; j++) {
          let x = rand(j * 13 + 3) * w,
            y = rand(j * 7 + 2) * h * 0.47;
          g.fillRect(x, y, j % 4 ? 1.8 : 3, j % 4 ? 1.8 : 3);
        }
      }
      g.fillStyle = disc;
      g.beginPath();
      g.arc(w * (rain ? 0.38 : 0.7), h * (night ? 0.22 : 0.29), night ? 43 : 59, 0, TAU);
      g.fill();
      kasumi(g, w * 0.21, h * 0.28, 0.93, "#e8d4a6");
      kasumi(g, w * 0.83, h * 0.39, 0.73, night ? "#a5aba0" : "#ebd9b5");
      block(g, "#8d9d96", [
        [0, h * 0.64],
        [w * 0.2, h * 0.53],
        [w * 0.29, h * 0.57],
        [w * 0.42, h * 0.49],
        [w * 0.6, h * 0.6],
        [w * 0.8, h * 0.48],
        [w, h * 0.53],
        [w, h * 0.66],
      ]);
      fuji(
        g,
        w * (scene === "rooftop-dawn" ? 0.63 : 0.68),
        h * 0.635,
        Math.min(w * 0.63, 760),
        h * (scene === "rooftop-dawn" ? 0.33 : 0.24),
        mountain,
      );
      const water = g.createLinearGradient(0, h * 0.61, 0, h);
      water.addColorStop(0, "#8faea8");
      water.addColorStop(0.31, "#578593");
      water.addColorStop(1, "#294d68");
      g.fillStyle = water;
      g.fillRect(0, h * 0.635, w, h * 0.4);
      for (let j = 0; j < 43; j++) {
        let x = w * rand(j * 43 + 6),
          y = h * (0.64 + 0.34 * rand(j * 11 + 5));
        cut(g, "#b2c1a9", 1.4, [
          [x, y],
          [x + 12 + (j % 5) * 8, y - 1],
        ]);
      }
      const surf = rain ? 1.2 : scene === "paper-letter" ? 0.62 : 1;
      breaker(g, w * 0.91, h * 0.69, 0.84, 0.46 * surf, "#739b9f", "#d1d6b8", tSec, 81);
      breaker(g, w * 0.19, h * 0.715, Math.min(w / 950, 1.72), 1.484 * surf, "#204d70", "#aac9be", tSec, 47);
      breaker(g, w * 0.78, h * 0.98, 1.42, 0.89 * surf, "#2a536f", "#799eaa", tSec, 29);
      motif(g, w, h, scene, tSec);
      // Broken sea hatching binds the three overlapping blue blocks into one surface.
      for (let j = 0; j < 55; j++) {
        const X = w * rand(j * 47 + 6),
          Y = h * (0.8 + 0.205 * rand(j * 13 + 1));
        const l = 10 + rand(j * 71 + 4) * 67;
        cut(g, "rgba(186,206,191,.39)", 1.3, [
          [X, Y],
          [X + l * 0.3, Y - 4, X + l * 0.65, Y + 3, X + l, Y - 2],
        ]);
      }
      wood(g, w, h);
      g.restore();
      fillPaperSurface(g, W + 2 * o, H + 2 * o, "cream-washi", 0.12);
      applyAdaptToneGlaze(g, W + 2 * o, H + 2 * o, tokens, DEFAULT_META.tokens);
      const s = (((z.bottom - z.top) * 0.65) / 373) * getFramingScale(shot?.framing),
        ww = 335 * s,
        hh = 373 * s,
        foot = z.bottom - 8 * u,
        x = clamp(W * (rain ? 0.4 : 0.36), z.left + ww / 2, z.right - ww / 2);
      a.save();
      a.scale(u, u);
      if (rain || scene === "alley-lantern") {
        rainCuts(a, w * 0.14, h * 0.135, w * 0.75, h * 0.115, 20, 109, tSec, 0.25);
        // Speak to the umbrella with a denser patch of rain on its windward side;
        // the figure and canopy are printed afterwards so their fine carving stays clean.
        rainCuts(a, (x - 211 * s) / u, (foot - 349 * s) / u, 341 * s / u, 184 * s / u, 15, 241, tSec, 0.32);
      }
      bridge(a, w, foot / u - 2, rain || scene === "alley-lantern" || scene === "station-train");
      a.restore();
      drawWoodblockBijin(a, x - 14 * s, foot - 24 * s, { scale: s, tSec });
      a.save();
      // This is the margin of the print, not an object on the bridge. Invert
      // the world camera here so zooms and diagonal pans cannot trim the seal.
      const zoom = state.cam?.z || 1, midX=W/2, midY=H/2;
      a.translate(midX+((state.cam?.x??midX)-W)/zoom,midY+((state.cam?.y??midY)-H)/zoom);
      a.scale(u/zoom,u/zoom); a.translate(w*.062,h*.078);
      a.fillStyle="#efe4c8";a.fillRect(0,0,53,160);
      a.strokeStyle="#443c36";a.lineWidth=2.6;a.strokeRect(0,0,53,160);
      a.strokeStyle="#bb654c";a.lineWidth=1;a.strokeRect(3.8,4.1,45.4,151.7);
      a.fillStyle="#a6362c";a.fillRect(6.5,7,40,23);
      a.textAlign="center"; a.fillStyle="#fff0d3";a.font='bold 14px "Noto Serif SC",serif';a.fillText("詞鏡",26,24);
      a.fillStyle="#352f2b";a.font='bold 24px "Noto Serif SC",serif';
      [...title].forEach((v,i)=>a.fillText(v,26,56+29*i));
      a.fillStyle="#a9352c";a.fillRect(9,168,33,31); a.strokeStyle="#f4dec0";a.strokeRect(11.5,170.5,28,26);
      a.fillStyle="#f9e8cf";a.font='bold 18px "Noto Serif SC",serif';a.fillText("版",25.5,190.7);
      a.restore();
      if (rain) {
        fg.save();
        fg.strokeStyle = "rgba(43,65,77,.42)";
        fg.lineWidth = 1.3 * u;
        fg.beginPath();
        for (let j = 0; j < 96; j++) {
          const y = (rand(j * 79 + 9) * (H + 2 * o) + tSec * 380 * u) % (H + 2 * o),
            x = (rand(j * 23 + 5) * (W + 2 * o) - y * 0.32 + W + 2 * o) % (W + 2 * o),
            l = 24 + (j % 6) * 6;
          fg.moveTo(x, y);
          fg.lineTo(x - l * 0.32 * u, y + l * u);
        }
        fg.stroke();
        fg.restore();
      }
      return {
        heroBounds: [{ id: "ukiyoe-bijin", label: "和伞旅人", x: x - ww / 2, y: foot - hh, w: ww, h: hh }],
      };
    },
  };
}
