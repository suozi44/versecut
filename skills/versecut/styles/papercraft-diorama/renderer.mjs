/** A four-plane card-stock lightbox and its record-sleeve coda. */
import { clamp, EASE, layerScale, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  drawBrassBrad,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

const DEFAULT_META = {
  id: "papercraft-diorama",
  name: "Pop-Up Paper Book",
  nameZh: "纸艺立体书剧场",
  tokens: {
    bgBase: "#241E36",
    creamEdge: "#FAF4E4",
    crimson: "#D83A32",
    mustard: "#E8A832",
    lanternGold: "#FFD47A",
  },
  optical: {
    bgBlurPx: 0.7,
    foreBlurPx: 1.8,
    vignetteOpacity: 0.24,
    lightOpacity: 0.16,
    lightColor: "rgba(255, 224, 152, 0.84)",
    flashColor: "rgba(255, 232, 168, 0.80)",
    grainOpacity: 0.032,
  },
};

const TAU = 2 * Math.PI,
  EDGE = "#fff0cf";
function trace(g, p) {
  g.beginPath();
  g.moveTo(...p[0]);
  for (const a of p.slice(1)) {
    if (a.length === 6) g.bezierCurveTo(...a);
    else if (a.length === 4) g.quadraticCurveTo(...a);
    else g.lineTo(...a);
  }
}
function flat(g, col, p) {
  trace(g, p);
  g.closePath();
  g.fillStyle = col;
  g.fill();
}
function crease(g, c, l, p, dash) {
  g.save();
  if (dash) g.setLineDash(dash);
  trace(g, p);
  g.lineWidth = l;
  g.strokeStyle = c;
  g.stroke();
  g.restore();
}
// Thickness and cast shadow belong to the stock, not to the painted marks on top of it.
function card(g, color, p, depth = 4) {
  g.save();
  g.lineJoin = "round";
  trace(g, p);
  g.closePath();
  g.fillStyle = color;
  g.strokeStyle = EDGE;
  g.lineWidth = depth;
  g.shadowColor = "rgba(56,37,45,.48)";
  g.shadowOffsetX = -depth * 1.6;
  g.shadowOffsetY = depth * 2.3;
  g.shadowBlur = depth * 1.45;
  g.fill();
  g.shadowColor = "transparent";
  g.stroke();
  g.fill();
  g.restore();
}
function oval(g, c, x, y, rx, ry) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}
function pine(g, x, y, s, lean, color) {
  g.save();
  g.translate(x, y);
  g.transform?.(1, 0, lean, 1, 0, 0);
  g.scale(s, s);
  card(
    g,
    color,
    [
      [0, -106],
      [11, -78],
      [7, -80],
      [23, -52],
      [14, -55],
      [32, -28],
      [20, -31],
      [38, -9],
      [9, -12],
      [5, 2],
      [-3, 2],
      [-4, -10],
      [-33, -4],
      [-23, -24],
      [-32, -21],
      [-17, -48],
      [-23, -45],
      [-7, -73],
      [-12, -72],
    ],
    2.6,
  );
  crease(g, "#dacfac8c", 1, [
    [0, -89],
    [0, -15],
  ]);
  g.restore();
}
// The lamp shines through five uneven slots in stacked card. This small alpha
// plate records their soft penumbrae; the opaque mountain cutouts occlude it.
let shafts;
function shaftPlate() {
  if (shafts) return shafts;
  const c = document.createElement("canvas");
  c.width = 252;
  c.height = 148;
  const a = c.getContext("2d"),
    im = a.createImageData(c.width, c.height);
  const slits = [
    [-1.03, 0.092, 0.33],
    [-0.68, 0.13, 0.47],
    [-0.19, 0.065, 0.32],
    [0.32, 0.14, 0.42],
    [0.87, 0.071, 0.27],
  ];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const d = (148 - y) / 148,
        slope = (x - 126) / (15 + 94 * d);
      let lum = 0;
      for (const [angle, soft, strength] of slits) {
        const edge = Math.max(0, 1 - Math.abs(slope - angle) / soft);
        lum += strength * edge * edge * (3 - 2 * edge);
      }
      const k = 4 * (y * c.width + x);
      im.data[k] = 255;
      im.data[k + 1] = 232;
      im.data[k + 2] = 167;
      im.data[k + 3] = 255 * lum * (1 - d) * (1 - d * 0.4) * Math.min(1, d * 9);
    }
  a.putImageData(im, 0, 0);
  shafts = c;
  return c;
}
const PROSCENIUM = new Map();
function cornerStock(right) {
  if (PROSCENIUM.has(right)) return PROSCENIUM.get(right);
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 260;
  const a = c.getContext("2d"),
    dark = right ? "#63454b" : "#34374e",
    mid = right ? "#a36c51" : "#565873";
  // Side-wing with a knife-cut inward curl and a visible turned-over flap.
  card(
    a,
    mid,
    [
      [-12, -9],
      [354, -9],
      [322, 5, 292, 27, 262, 21],
      [230, 14, 214, 18, 204, 27],
      [174, 47, 169, 70, 135, 67],
      [123, 66, 114, 58, 117, 48],
      [125, 36, 143, 42, 138, 54],
      [153, 45, 148, 32, 132, 32],
      [99, 32, 97, 82, 67, 98],
      [43, 113, 17, 128, -8, 143],
    ],
    4.3,
  );
  card(
    a,
    dark,
    [
      [-12, -12],
      [279, -12],
      [248, 9, 209, 7, 181, 5],
      [135, 0, 97, 17, 86, 47],
      [77, 72, 70, 90, 46, 105],
      [33, 114, 22, 129, 18, 148],
      [-1, 178, -5, 201, -9, 224],
    ],
    5.7,
  );
  // A single tapered bough and two branchlets carry individually folded leaves.
  card(
    a,
    dark,
    [
      [-10, 140],
      [30, 106, 50, 109, 81, 90],
      [109, 73, 133, 74, 164, 62],
      [206, 49, 216, 39, 247, 34],
      [222, 43, 215, 57, 171, 68],
      [131, 83, 114, 83, 84, 102],
      [38, 124, 22, 145, -8, 174],
    ],
    3.4,
  );
  for (const [X, Y, L, angle] of [
    [63, 109, 54, 0.73],
    [96, 91, 57, -0.96],
    [126, 82, 42, 0.86],
    [168, 66, 52, -0.8],
    [206, 49, 38, 0.38],
  ]) {
    a.save();
    a.translate(X, Y);
    a.rotate(angle + (right ? 0.18 : 0));
    card(
      a,
      mid,
      [
        [0, 0],
        [L * 0.24, -12, L * 0.72, -15, L, -7],
        [L * 0.72, 2, L * 0.31, 11, 0, 0],
      ],
      2.5,
    );
    flat(a, dark, [
      [1, 0],
      [L * 0.55, -5, L * 0.83, -6, L - 2, -7],
      [L * 0.62, 4, L * 0.25, 7, 1, 0],
    ]);
    crease(a, "#dbbd938f", 0.9, [
      [4, -0.4],
      [L * 0.43, -3.8, L * 0.7, -5.6],
    ]);
    a.restore();
  }
  PROSCENIUM.set(right, c);
  return c;
}
function theatreWings(g, W, H, o, cam) {
  if (!g) return;
  // The box lip is next to the lens. Keep its silhouette inside the gate even
  // on the most downward-looking shot, with a little residual near-layer slip.
  const parallax = 1.42,
    z = layerScale(cam?.z ?? 1, parallax),
    cx = W / 2,
    cy = H / 2;
  const dx = (cx - (cam?.x ?? cx)) * parallax,
    dy = (cy - (cam?.y ?? cy)) * parallax;
  const size = Math.min((W * 0.29) / 400, (H * 0.36) / 260),
    slip = Math.min(W, H) * 0.012;
  g.save();
  g.translate(o + cx - (cx + dx) / z, o + cy - (cy + dy) / z);
  g.scale(1 / z, 1 / z);
  g.translate(clamp(dx * 0.055, -slip, slip), clamp(dy * 0.055, -slip, slip));
  for (const right of [false, true]) {
    g.save();
    g.translate(right ? W : 0, 0);
    g.scale((right ? -1 : 1) * size * (right ? 0.92 : 1), size);
    g.drawImage(cornerStock(right), -13, -10);
    g.restore();
  }
  g.restore();
}
function goldRidge(g, path, w, sun) {
  const v = g.createLinearGradient(0, 0, w, 0);
  for (const [f, c] of [
    [0, "#ebc18e75"],
    [0.43, "#ffe1a8ab"],
    [sun, "#fff1b9"],
    [0.83, "#f8ce91ce"],
    [1, "#d6ad886e"],
  ])
    v.addColorStop(f, c);
  crease(g, v, 3.7, path);
}
const SETS = new Map(); // baked static stock/cut/shadow passes, bounded to two active exposures
function lightbox(W, H, o, u, scene, foot) {
  const key = [W, H, o, u, scene, foot].join(":");
  if (SETS.has(key)) return SETS.get(key);
  const plate = document.createElement("canvas");
  plate.width = W + 2 * o;
  plate.height = H + 2 * o;
  const g = plate.getContext("2d"),
    w = W / u,
    h = H / u,
    b = w * 0.68;
  const dawn = scene === "rooftop-dawn",
    wet = scene === "rainy-window",
    letter = scene === "paper-letter";
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, dawn ? "#a27170" : wet ? "#496b77" : "#71738a");
  sky.addColorStop(0.46, dawn ? "#f1c282" : "#dac19b");
  sky.addColorStop(1, "#f5dfa4");
  g.fillStyle = sky;
  g.fillRect(0, 0, plate.width, plate.height);
  g.save();
  g.translate(o, o);
  g.scale(u, u);
  const lamp = g.createRadialGradient(b, h * 0.46, 2, b, h * 0.46, h * 0.41);
  lamp.addColorStop(0, "#fff2bfe8");
  lamp.addColorStop(0.51, "#ffe5a088");
  lamp.addColorStop(1, "#ffdb9100");
  g.fillStyle = lamp;
  g.fillRect(0, 0, w, h);
  g.save();g.globalAlpha=dawn?1:.6;
  g.drawImage(shaftPlate(),b-w*.53,-h*.105,w*1.06,h*.526);g.restore();
  oval(g, "#fff0bb", b, h * 0.414, 51, 51);
  if (dawn) {
    // One translucent cut-stock cloud. Its narrow aperture is bare sky, not a white stripe.
    g.save();
    g.translate(w * 0.793, h * 0.245);
    const cloudScale = Math.min(w / 1590, 1);
    g.scale(cloudScale, cloudScale);
    trace(g, [[-117, 5], [-95, 2, -78, 1, -60, -3], [-39, -14, -26, -18, -3, -12],
      [21, -24, 35, -23, 53, -15], [71, -10, 86, -8, 117, -9],
      [97, -1, 65, 0, 39, -1], [7, 0, -65, 11, -117, 5]]);
    g.closePath();
    g.moveTo(-41, 0);
    g.bezierCurveTo(-15, -3, 6, -11, 29, -9);
    g.bezierCurveTo(11, -5, -23, 1, -41, 0);
    g.closePath();
    g.fillStyle = "rgba(255,232,189,.43)";
    g.fill("evenodd");
    for (const [X, Y, r] of [[-105, -27, 3.1], [75, -47, 2.1], [88, -52, 1.1]]) {
      flat(g, "#fff0c5af", [[X, Y-r], [X+r*0.7, Y], [X, Y+r], [X-r*0.7, Y]]);
    }
    g.restore();
  }
  // L1: distant peaks consist of two differently coloured faces cut on the same crease.
  const peaks = [
    [-30, h * 0.62],
    [w * 0.15, h * 0.43],
    [w * 0.24, h * 0.52],
    [w * 0.41, h * 0.355],
    [w * 0.56, h * 0.51],
    [w * 0.68, h * 0.41],
    [w * 0.78, h * 0.46],
    [w * 0.92, h * 0.34],
    [w + 55, h * 0.49],
    [w + 55, h],
    [-30, h],
  ];
  card(g, dawn ? "#b68477" : "#79909a", peaks, 4);
  for (const j of [1, 3, 5, 7]) {
    const [X, Y] = peaks[j],
      [nx, ny] = peaks[j + 1];
    flat(g, dawn ? "#cf9a81" : "#a6b5ad", [
      [X, Y],
      [nx, ny],
      [X + (nx - X) * 0.39, h * 0.64],
    ]);
  }
  goldRidge(g,peaks.slice(0,9),w,.68);
  // L2: scroll-sawn cloud bank. The negative spaces reveal the backlight and first layer.
  const bank = [
    [0, h * 0.49],
    [w * 0.08, h * 0.43, w * 0.17, h * 0.57, w * 0.28, h * 0.51],
    [w * 0.38, h * 0.44, w * 0.47, h * 0.54, w * 0.54, h * 0.52],
    [w * 0.66, h * 0.43, w * 0.77, h * 0.56, w * 0.85, h * 0.49],
    [w * 0.93, h * 0.42, w, h * 0.45, w + 8, h * 0.46],
    [w + 8, h],
    [0, h],
  ];
  card(g, dawn ? "#e8b79c" : "#c4bbb1", bank, 5.8);
  goldRidge(g,bank.slice(0,5),w,.68);
  // Punched apertures are genuine holes in the cloud overlay, not painted white glints.
  const flap = document.createElement("canvas");
  flap.width = plate.width;
  flap.height = plate.height;
  const f = flap.getContext("2d");
  f.translate(o, o);
  f.scale(u, u);
  card(
    f,
    dawn ? "#ca938e" : "#91a3a1",
    [
      [0, h * 0.55],
      [w * 0.23, h * 0.46, w * 0.31, h * 0.65, w * 0.53, h * 0.55],
      [w * 0.79, h * 0.43, w * 0.89, h * 0.55, w + 8, h * 0.5],
      [w + 8, h],
      [-5, h],
    ],
    6.5,
  );
  goldRidge(f,[[0,h*.55],[w*.23,h*.46,w*.31,h*.65,w*.53,h*.55],
    [w*.79,h*.43,w*.89,h*.55,w+8,h*.5]],w,.68);
  f.globalCompositeOperation = "destination-out";
  for (let j = 0; j < 8; j++) {
    const x = w * (0.04 + j * 0.133),
      Y = h * (0.568 + 0.033 * Math.sin(j));
    flat(f, "#000", [
      [x, Y],
      [x + 20, Y - 11, x + 51, Y - 14, x + 78, Y - 5],
      [x + 53, Y - 6, x + 29, Y + 2, x, Y],
    ]);
  }
  g.drawImage(flap, -o / u, -o / u, plate.width / u, plate.height / u);
  // L3: a sloping cut village at one side, a denser, irregular copse at the other.
  for (let j = 0; j < 8; j++) {
    const x = w * (0.53 + j * 0.073),
      y = h * (0.619 + 0.021 * Math.sin(j)),
      B = 40 + rand(j * 19 + 2) * 40,
      A = 30 + rand(j * 11 + 4) * 26;
    card(
      g,
      j % 2 ? "#9d7368" : "#b88a72",
      [
        [x, y],
        [x, y - A],
        [x + B * 0.47, y - A - 28],
        [x + B, y - A + 4],
        [x + B, y],
      ],
      2.5,
    );
    flat(g, "#745e65", [
      [x - 4, y - A + 2],
      [x + B * 0.47, y - A - 30],
      [x + B + 6, y - A + 3],
      [x + B * 0.49, y - A - 18],
    ]);
    for (let k = 0; k < 2; k++) {
      const X=x+7+k*B*.38, Y=y-A+9;
      const glow=g.createRadialGradient(X+5,Y+6,0,X+5,Y+6,18);
      glow.addColorStop(0,"#ffe8a6b8");glow.addColorStop(.42,"#ffca7587");glow.addColorStop(1,"#ffc37100");
      g.fillStyle=glow;g.fillRect(X-13,Y-13,36,38);
      g.fillStyle="#845b51";g.fillRect(X-1,Y-1,12,16);
      g.fillStyle="#fff0ac";g.fillRect(X,Y,9,13);
      g.fillStyle="#b58053";g.fillRect(X+4,Y,1.4,13);g.fillRect(X,Y+5.6,9,1.4);
    }
  }
  for (let j = 0; j < 15; j++) {
    const group = j < 9 ? 0.16 : 0.93,
      span = j < 9 ? 0.31 : 0.13;
    const x = w * (group + (rand(j * 27 + 11) - 0.5) * span),
      Y = h * (0.62 + 0.049 * rand(j * 31 + 6));
    pine(
      g,
      x,
      Y,
      0.44 + 1.08 * rand(j * 19 + 23),
      0.13 * (rand(j * 41 + 4) - 0.5),
      j % 3 ? "#597a73" : "#70877a",
    );
  }
  // L4: a mountain fold supports the actor. The fore-edge is the illustrated book block.
  const base = foot / u;
  card(
    g,
    "#b4a38a",
    [
      [0, base - 16],
      [w * 0.29, base - 7],
      [w * 0.55, base - 17],
      [w, base - 48],
      [w, h],
      [0, h],
    ],
    6,
  );
  flat(g, "#8f857b", [
    [w * 0.56, base - 17],
    [w, base - 48],
    [w, h],
    [w * 0.49, h],
  ]);
  crease(
    g,
    "#ead6b3",
    2,
    [
      [w * 0.55, base - 16],
      [w * 0.49, h],
    ],
    [8, 5],
  );
  for (let j = 0; j < 5; j++) {
    const Y = h - 30 + j * 4;
    crease(g, "#e1c8a1", 1, [
      [0, Y],
      [w * 0.49, Y + 9],
      [w, Y - 3],
    ]);
  }
  // Hand-bound spine, shallow knife marks and foreground cut-paper leaves give the
  // spread a reading direction without putting high contrast behind the lyrics.
  for (let j = 0; j < 30; j++) {
    const x = w * rand(j * 23 + 4),
      Y = base + 14 + rand(j * 29 + 3) * (h - base - 35);
    crease(g, "#dcc6a448", 1.5, [
      [x, Y],
      [x + 11, Y - 1, x + 25, Y + 3, x + 39, Y],
    ]);
  }
  for (const [X, flip] of [
    [w * 0.012, 1],
    [w * 0.984, -1],
  ]) {
    g.save();
    g.translate(X, h * 0.84);
    g.scale(flip, 1);
    crease(g, "#596b62", 5, [
      [0, 0],
      [22, -54, 5, -117, 46, -161],
    ]);
    for (let j = 0; j < 6; j++) {
      const x = 10 + j * 4,
        Y = -15 - j * 23,
        sign = j % 2 ? -1 : 1;
      card(
        g,
        j % 3 ? "#647e71" : "#849581",
        [
          [x, Y],
          [x + 18 * sign, Y - 5, x + 39 * sign, Y - 18, x + 46 * sign, Y - 40],
          [x + 19 * sign, Y - 36, x + 6 * sign, Y - 20, x, Y],
        ],
        2.8,
      );
    }
    g.restore();
  }
  // Top and side sheets overlap like the scalloped aperture of a toy theatre.
  for (let j = 0; j < 2; j++) {
    const d = 1 - j * 0.59;
    card(
      g,
      j ? "#455961" : "#71867e",
      [
        [-8, -8],
        [w + 8, -8],
        [w + 8, h * (0.39 * d)],
        [w * 0.97, h * 0.35 * d, w * 0.98, h * 0.18 * d, w * 0.91, h * 0.15 * d],
        [w * 0.84, h * 0.16 * d, w * 0.8, h * 0.095 * d, w * 0.76, h * 0.099 * d],
        [w * 0.62, h * 0.055 * d, w * 0.48, h * 0.11 * d, w * 0.35, h * 0.08 * d],
        [w * 0.22, h * 0.06 * d, w * 0.13, h * 0.14 * d, w * 0.1, h * 0.12 * d],
        [w * 0.035, h * 0.15 * d, w * 0.028, h * 0.3 * d, -8, h * 0.42 * d],
      ],
      4,
    );
  }
  if (wet) {
    const x = w * 0.83;
    crease(g, "#626a65", 6, [
      [x, h * 0.12],
      [x, h * 0.62],
    ]);
    crease(g, "#e2d0ab", 2, [
      [x + 4, h * 0.12],
      [x + 4, h * 0.62],
    ]);
    crease(g, "#67716c", 5, [
      [x, h * 0.33],
      [w, h * 0.33],
    ]);
  }
  if (letter) {
    g.save();
    g.translate(w * 0.74, h * 0.39);
    g.rotate(-0.21);
    card(
      g,
      "#f3dfba",
      [
        [-59, -33],
        [60, -33],
        [60, 33],
        [-59, 33],
      ],
      3,
    );
    crease(g, "#ac977a", 2, [
      [-59, -33],
      [0, 5],
      [60, -33],
    ]);
    g.fillStyle = "#bd6258";
    g.fillRect(37, -24, 13, 16);
    g.restore();
  }
  g.restore();
  g.save();
  g.globalCompositeOperation = "multiply";
  fillPaperSurface(g, plate.width, plate.height, "warm-cotton", 0.14);
  g.restore();
  if (SETS.size >= 2) SETS.delete(SETS.keys().next().value);
  SETS.set(key, plate);
  return plate;
}
function puppet(g, t, mustard) {
  const wind = Math.sin(t * 2) * 4;
  g.save();
  g.lineJoin = "round";
  oval(g, "rgba(43,36,39,.22)", -2, 1, 41, 6);
  for (const [x, tilt] of [
    [-13, 0.16],
    [13, -0.1],
  ]) {
    g.save();
    g.translate(x, -48);
    g.rotate(tilt);
    card(
      g,
      "#614c50",
      [
        [-7, -6],
        [8, -5],
        [6, 39],
        [19, 41],
        [19, 47],
        [-8, 46],
      ],
      2.5,
    );
    drawBrassBrad(g, 0, 31, 2.6);
    g.restore();
  }
  const coat = [
    [-17, -153],
    [0, -162, 21, -151, 25, -138],
    [29, -118, 21, -88, 43, -52],
    [27, -43, 11, -43, -2, -49],
    [-22, -39, -48, -42, -54, -51],
    [-30, -81, -33, -127, -17, -153],
  ];
  card(g, mustard, coat, 4.5);
  flat(g,"#945e483d",[[-18,-144],[-23,-101,-30,-65,-48,-51],[-37,-46,-26,-46,-18,-47],
    [-26,-77,-18,-116,-8,-139]]);
  crease(g,"#fff0b99e",1.6,[[22,-135],[25,-108,25,-78,38,-57]]);
  flat(g, "#bc8244", [
    [-3, -145],
    [9, -142],
    [11, -92],
    [22, -47],
    [5, -47],
    [-9, -91],
  ]);
  crease(
    g,
    "#8b684a",
    1,
    [
      [-32, -56],
      [-15, -50, -5, -54],
      [13, -51, 30, -53],
    ],
    [3, 3],
  );
  card(
    g,
    "#f4d295",
    [
      [-19, -148],
      [-7, -153],
      [3, -137],
      [-12, -116],
      [-10, -132],
      [-23, -133],
    ],
    1.4,
  );
  for (let j = 0; j < 3; j++) drawBrassBrad(g, 6 + j, -114 + j * 16, 2.2);
  g.save();
  g.translate(15, -136);
  g.rotate(-0.12 + wind * 0.014);
  card(
    g,
    "#ddb16d",
    [
      [-8, -2],
      [-6, -12, 8, -13, 11, -2],
      [15, 16],
      [28, 7],
      [34, 16],
      [16, 37],
      [9, 37, 3, 31, 2, 24],
    ],
    2.4,
  );
  card(
    g,
    "#eec7a2",
    [
      [27, 9],
      [30, -1, 36, -3, 38, 1],
      [41, 6, 37, 12, 33, 17],
    ],
    1.3,
  );
  drawBrassBrad(g, 1, -1, 3.7);
  g.restore();
  // Scarf has a second folded face and a fishtail notch at its free end.
  card(
    g,
    "#bb5751",
    [
      [-8, -158],
      [-36, -163, -47, -134 + wind, -76, -148 + wind],
      [-68, -137 + wind],
      [-79, -133 + wind],
      [-46, -123, -35, -150, -9, -143],
    ],
    2.1,
  );
  card(
    g,
    "#77574e",
    [
      [-28, -197],
      [-31, -226, 0, -237, 20, -220],
      [37, -205, 28, -177, 38, -160],
      [13, -155],
      [-23, -151],
      [-34, -158],
    ],
    3,
  );
  card(
    g,
    "#f2d0a9",
    [
      [-19, -192],
      [-21, -211, -5, -225, 12, -217],
      [24, -212, 28, -203, 26, -192],
      [33, -186],
      [27, -182],
      [25, -166, 10, -164, 4, -168],
      [-4, -153],
      [-16, -160],
      [-11, -176],
    ],
    2.4,
  );
  flat(g, "#725048", [
    [-24, -190],
    [-26, -220, 7, -238, 24, -214],
    [9, -205, 3, -196, -8, -194],
    [-13, -178],
  ]);
  oval(g, "#513e3b", 18, -193, 2.2, 3.1);
  crease(g, "#946957", 1.4, [
    [21, -177],
    [25, -175, 28, -179],
  ]);
  oval(g, "#d8957c", 11, -182, 4, 2.4);
  card(
    g,
    "#7c9e92",
    [
      [-30, -211],
      [-27, -227, -8, -241, 11, -232],
      [20, -229, 21, -220, 25, -217],
      [36, -220, 39, -216, 31, -213],
      [2, -210, -13, -203, -28, -205],
    ],
    2.3,
  );
  crease(
    g,
    "#e1d9b6",
    1.2,
    [
      [-24, -214],
      [-8, -217, 2, -221, 18, -220],
    ],
    [3, 2],
  );
  drawBrassBrad(g, -18, -207, 2.6);
  card(
    g,
    "#d77764",
    [
      [-17, -163],
      [5, -166],
      [16, -157],
      [0, -148],
      [-18, -152],
    ],
    2.2,
  );
  g.restore();
}
function lotus(g, x, y, s, p) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const ember=g.createRadialGradient(0,-21,2,0,-23,78);
  ember.addColorStop(0,"#ffd68a86");ember.addColorStop(.5,"#ef8d7a35");ember.addColorStop(1,"#de757000");
  g.fillStyle=ember;g.fillRect(-80,-103,160,160);
  oval(g, "rgba(78,46,52,.21)", -5, 4, 42, 4);
  const open = 0.72 + 0.28 * EASE.outCubic(clamp(p, 0, 1));
  for (const [n, r, c] of [
    [7, 81, "#943e50"],
    [5, 63, "#bc5054"],
    [3, 42, "#dd8267"],
  ])
    for (let j = 0; j < n; j++) {
      g.save();
      g.rotate((j / (n - 1) - 0.5) * 2.45 * open);
      card(
        g,
        c,
        [
          [0, 5],
          [-19, -13, -26, -53, 0, -r],
          [15, -64, 25, -27, 0, 5],
        ],
        2.6,
      );
      crease(g,"#ffdaabcb",1.15,[[0,-r+1],[7,-r*.78,7,-r*.5,4,-r*.38]]);
      flat(g, "rgba(248,188,147,.31)", [
        [0, 3],
        [0, -r],
        [15, -64, 25, -27, 0, 3],
      ]);
      g.restore();
    }
  card(
    g,
    "#e4b565",
    [
      [-21, -3],
      [-16, -21, 16, -20, 22, -2],
      [2, 7],
    ],
    2,
  );
  g.restore();
}
function deck(g, t) {
  card(
    g,
    "#815945",
    [
      [-132, -91],
      [131, -91],
      [131, 88],
      [-132, 88],
    ],
    4,
  );
  for (let j = 0; j < 28; j++) {
    const y = -85 + j * 6;
    crease(g, j % 4 ? "#694b3e" : "#aa7b5b", 0.6, [
      [-129, y],
      [-63, y - 2, 5, y + 4, 30, y],
      [72, y - 3, 103, y, 128, y + 1],
    ]);
  }
  for (const x of [-123, 122]) for (const y of [-82, 79]) drawBrassBrad(g, x, y, 2.4);
  oval(g, "#bbb09b", -23, 0, 78, 78);
  oval(g, "#242831", -23, 0, 75, 75);
  g.save();
  g.translate(-23, 0);
  for (let r = 30; r < 73; r += 2.7) {
    g.strokeStyle = r % 2 < 1 ? "#47505a" : "#343b44";
    g.lineWidth = 0.6;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  const gleam = g.createConicGradient(0.26, 0, 0);
  for (const [k, c] of [
    [0, "#dde6e600"],
    [0.12, "#d3dde441"],
    [0.18, "#dce7e400"],
    [0.61, "#dce7e400"],
    [0.67, "#b1c1cf34"],
    [0.76, "#ccdce300"],
    [1, "#ccdce300"],
  ])
    gleam.addColorStop(k, c);
  oval(g, gleam, 0, 0, 73, 73);
  g.rotate(t * 0.8);
  oval(g, "#deaa78", 0, 0, 26, 26);
  g.save();
  g.clip();
  flat(g, "#809a9a", [
    [-29, 14],
    [-5, -10],
    [11, 4],
    [23, -6],
    [32, 20],
    [-29, 32],
  ]);
  oval(g, "#ffdd9a", 12, -11, 5, 5);
  g.restore();
  drawBrassBrad(g, 0, 0, 2.8);
  g.restore();
  oval(g, "#cbbba0", 89, -50, 13, 13);
  oval(g, "#56575a", 89, -50, 8, 8);
  crease(g, "#3a3535", 5, [
    [91, -49],
    [87, 3],
    [53, 34],
  ]);
  crease(g, "#d9cebc", 3, [
    [89, -50],
    [85, 1],
    [52, 32],
  ]);
  card(
    g,
    "#56616a",
    [
      [53, 24],
      [60, 32],
      [49, 42],
      [42, 36],
    ],
    1,
  );
  g.fillStyle = "#dec7a0";
  g.font = "6px monospace";
  g.fillText("FIELD RECORDINGS / 06", -115, 83);
}

export function createPapercraftDioramaStyle(overrides = {}) {
  const tokens = { ...DEFAULT_META.tokens, ...(overrides.tokens || {}) };

  return {
    ...DEFAULT_META,
    tokens,
    getLyricTheme({ tier, geometry }) {
      const isPortrait = geometry.aspect === "9:16";
      return {
        fontFamily: "'Source Han Serif SC', 'Noto Serif SC', Georgia, serif",
        color: "#3A2B20",
        accentColor: tokens.crimson || "#C8342A",
        sizePx: isPortrait ? 96 : tier === "hero" ? 64 : 56,
        weight: 800,
        letterSpacingEm: isPortrait ? 0 : 0.06,
        carrier: "popup-bookmark",
        textShadow: "none",
      };
    },
    render({ bgCtx: g, worldCtx: a, foreCtx: fg, overscan: o, state }) {
      const { geometry, tSec, shot, shotIndex, shotProgress } = state,
        {
          width: W,
          height: H,
          unit: u,
          safeZone: { heroZone: z },
        } = geometry;
      const scene = resolveNarrativeScene(shot, shotIndex),
        f = getFramingScale(shot?.framing),
        zw = z.right - z.left,
        zh = z.bottom - z.top;
      if (scene === "starlight-horizon") {
        // The whole player (including tonearm) lives inside this actual safe-zone transform.
        const s = Math.min((zw * 0.7) / 272, (zh * 0.69) / 191) * f,
          w = 272 * s,
          h = 191 * s,
          x = (z.left + z.right) / 2,
          y = (z.top + z.bottom) / 2;
        const bg = g.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, "#46545c");
        bg.addColorStop(1, "#252d3b");
        g.fillStyle = bg;
        g.fillRect(0, 0, W + 2 * o, H + 2 * o);
        g.save();
        g.globalCompositeOperation = "multiply";
        fillPaperSurface(g, W + 2 * o, H + 2 * o, "warm-cotton", 0.23);
        g.restore();
        applyAdaptToneGlaze(g, W + 2 * o, H + 2 * o, tokens, DEFAULT_META.tokens);
        a.save();
        a.translate(x, y);
        a.scale(s, s);
        deck(a, tSec);
        a.restore();
        return {
          heroBounds: [{ id: "popup-vinyl", label: "俯视黑胶唱机", x: x - w / 2, y: y - h / 2, w, h }],
        };
      }
      const foot = z.bottom - 12 * u;
      g.drawImage(lightbox(W, H, o, u, scene, foot), 0, 0);
      applyAdaptToneGlaze(g, W + 2 * o, H + 2 * o, tokens, DEFAULT_META.tokens);
      if (scene === "station-train") {
        const y = foot - 80 * u;
        for (let j = -1; j < W / (100 * u) + 1; j++) {
          const x = j * 100 * u + ((tSec * 38 * u) % (100 * u));
          a.save();
          a.translate(x, y);
          a.scale(u, u);
          card(
            a,
            "#6f8584",
            [
              [0, -48],
              [91, -48],
              [96, -43],
              [96, 0],
              [0, 0],
            ],
            2,
          );
          for (const k of [8, 36, 64]) {
            a.fillStyle = "#eed39a";
            a.fillRect(k, -39, 20, 19);
          }
          a.restore();
        }
      }
      if (scene === "alley-lantern") {
        for (let i = 0; i < 4; i++) {
          const x = W * (0.57 + i * 0.104),
            y = H * (0.24 + 0.08 * Math.sin(i));
          a.save();
          a.translate(x, y);
          a.scale(u, u);
          crease(a, "#73685b", 1, [
            [0, -y / u],
            [0, -12],
          ]);
          a.rotate(0.05 * Math.sin(tSec * 2 + i));
          card(
            a,
            "#dcac69",
            [
              [-12, -14],
              [8, -17],
              [16, -9],
              [13, 13],
              [-8, 19],
              [-16, 8],
            ],
            2,
          );
          crease(a, "#f6d9a3", 2, [
            [0, -14],
            [0, 14],
          ]);
          a.restore();
        }
      }
      const open = scene === "rooftop-dawn",
        s = Math.min((zh * 0.65) / 249, (zw * 0.63) / (open ? 300 : 128)) * f,
        w = (open ? 300 : 128) * s,
        h = 249 * s;
      const left = clamp(W * (open ? 0.5 : 0.39) - w / 2, z.left, z.right - w),
        x = left + 82 * s;
      a.save();
      a.translate(x, foot - 8 * s);
      a.scale(s, s);
      puppet(a, boilStep(tSec, 12) / 12, tokens.mustard);
      if (open) lotus(a, 125, -2, 0.96, shotProgress ?? 0.5);
      a.restore();
      theatreWings(fg,W,H,o,state.cam);
      return {
        heroBounds: [
          {
            id: open ? "popup-lotus" : "popup-girl",
            label: open ? "纸偶与折莲" : "折纸旅人",
            x: left,
            y: foot - h,
            w,
            h,
          },
        ],
      };
    },
  };
}
