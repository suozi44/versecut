/** Warm two-tone cels photographed through a gently wandering film gate. */
import { clamp, rand } from "../../runtime/motion.mjs";
import {
  applyAdaptToneGlaze,
  boilStep,
  fillPaperSurface,
  getFramingScale,
  resolveNarrativeScene,
} from "../_shared/craft.mjs";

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
    vignetteOpacity: 0.3,
    lightOpacity: 0.12,
    lightColor: "rgba(255, 244, 212, 0.72)",
    flashColor: "rgba(255, 246, 218, 0.78)",
    grainOpacity: 0.065,
  },
};

const INK = "#352b29",
  UMBER = "#59453c",
  CREAM = "#fff0cd",
  OCHRE = "#cea36b",
  TAU = 2 * Math.PI;
function path(g, pts) {
  g.beginPath();
  g.moveTo(...pts[0]);
  for (const p of pts.slice(1)) {
    if (p.length === 6) g.bezierCurveTo(...p);
    else if (p.length === 4) g.quadraticCurveTo(...p);
    else g.lineTo(...p);
  }
}
function cel(g, fill, pts, width = 3) {
  path(g, pts);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (width) {
    g.strokeStyle = INK;
    g.lineWidth = width;
    g.stroke();
  }
}
function stroke(g, col, width, pts) {
  path(g, pts);
  g.lineWidth = width;
  g.strokeStyle = col;
  g.stroke();
}
function oval(g, x, y, rx, ry, fill, outline = 0, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  if (outline) {
    g.lineWidth = outline;
    g.strokeStyle = INK;
    g.stroke();
  }
}
function eyes(g, x, y, s) {
  for (const d of [-1, 1]) {
    const q = x + d * 6 * s;
    oval(g, q, y, 4.4 * s, 8 * s, INK);
    cel(
      g,
      CREAM,
      [
        [q - 4 * s, y - 3 * s],
        [q + 1 * s, y - 1 * s],
        [q - 4 * s, y + 1 * s],
      ],
      0,
    );
  }
}
function glove(g, x, y, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  cel(
    g,
    CREAM,
    [
      [-9, 7],
      [-14, 0, -13, -6, -9, -6],
      [-7, -6, -7, -16, -2, -16],
      [2, -16, 1, -9, 2, -7],
      [4, -16, 8, -17, 9, -12],
      [10, -8, 8, -6, 9, -4],
      [16, -10, 20, -4, 16, 0],
      [12, 4, 13, 14, 5, 15],
      [-2, 16, -7, 11, -9, 7],
    ],
    2.1,
  );
  for (let j = 0; j < 3; j++)
    stroke(g, UMBER, 1.2, [
      [-5 + j * 4, -3],
      [-7 + j * 4, 0, -4 + j * 4, 4],
    ]);
  oval(g, -5, 12, 8, 4.3, CREAM, 1.8, 0.4);
  g.restore();
}
function boot(g, x, y, flip) {
  g.save();
  g.translate(x, y);
  g.scale(flip, 1);
  cel(
    g,
    UMBER,
    [
      [-7, -8],
      [2, -9, 7, -6, 9, -4],
      [16, -8, 29, -6, 30, 2],
      [31, 10, 21, 12, 3, 11],
      [-13, 12, -16, 7, -13, 1],
    ],
    2.7,
  );
  stroke(g, INK, 2, [
    [-12, 7],
    [1, 12, 20, 9, 29, 5],
  ]);
  stroke(g, "#ceb391", 1.8, [
    [11, -3],
    [17, -5, 22, -4, 24, -2],
  ]);
  g.restore();
}
// A painted, elliptical light pool, laid down before the inked cel so blacks survive.
function warmPool(g, x, y, rx, ry, center) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const wash = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  wash.addColorStop(0, center);
  wash.addColorStop(0.52, "#efb56728");
  wash.addColorStop(1, "#efb56700");
  oval(g, 0, 0, 1, 1, wash);
  g.restore();
}
// One small painted light cel, shared by the lamps and the lantern. There is a
// warm, nearly clear penumbra outside a brighter, scalloped milk-glass core.
let conePlate;
function lampCone(g, x, y, width, height) {
  if (!conePlate) {
    conePlate = document.createElement("canvas");
    conePlate.width = 96;
    conePlate.height = 128;
    const a = conePlate.getContext("2d"),
      im = a.createImageData(96, 128);
    for (let row = 0; row < 128; row++)
      for (let col = 0; col < 96; col++) {
        const z = row / 127,
          spread = 5 + 43 * z,
          d = Math.abs(col - 47.5) / spread;
        const soft = Math.max(0, 1 - d * d),
          core = Math.max(0, 1 - d * d * 3.2);
        const k = 4 * (row * 96 + col),
          toe = Math.min(1, (1 - z) * 11);
        im.data[k] = 255;
        im.data[k + 1] = 208 + 18 * core;
        im.data[k + 2] = 132 + 22 * core;
        im.data[k + 3] = Math.round(255 * toe * (0.28 * soft * soft + 0.25 * core * core) * (1 - 0.5 * z));
      }
    a.putImageData(im, 0, 0);
  }
  g.drawImage(conePlate, x - width / 2, y, width, height);
}
function danceNotes(g, t) {
  for (let j = 0; j < 3; j++) {
    const phase = (t * 0.58 + j * 0.33) % 1,
      x = -46 - phase * 26,
      y = -10 - phase * 47;
    g.save();
    g.globalAlpha = 0.8 * Math.sin(phase * Math.PI);
    g.translate(x, y);
    g.rotate(-0.25 + 0.18 * Math.sin(phase * 5));
    oval(g, 0, 0, 3.6, 2.5, "#ffcf86", 0, -0.4);
    stroke(g, "#f5cb8b", 1.7, [
      [3, 0],
      [3, -13],
      [8, -12, 10, -9, 9, -7],
    ]);
    g.restore();
  }
}
function actor(g, t, beat, hasLantern) {
  const walk = Math.sin(t * 4.2),
    k = walk * 13,
    backLift = Math.max(0, -walk) * 14,
    foreLift = Math.max(0, walk) * 18,
    squish = 0.027 * Math.cos(t * 8.4) + 0.013 * beat;
  g.save();
  g.scale(1 - squish, 1 + squish);
  g.lineCap = "round";
  g.lineJoin = "round";
  if (hasLantern) {
    const center = 53 + k * 0.16;
    lampCone(g, 58, -79 - k, 100, 83 + k);
    warmPool(g, center, 4, 67, 11, "#ffd488a1");
    danceNotes(g, t);
    for (const [X, Y, l] of [
      [27, 4, 9],
      [49, 7, 12],
      [70, 2, 7],
    ]) {
      stroke(g, "#ffdfa991", 1.2, [
        [X, Y],
        [X + l * 0.42, Y - 2, X + l, Y - 0.6],
      ]);
    }
  }
  // S-curve limbs are drawn from hip to toe; cuffs and shoes stay attached while striding.
  stroke(g, INK, 10, [
    [-9, -60],
    [-46, -51 - backLift, -32, -24 - backLift, -22 + k, -12 - backLift],
  ]);
  boot(g, -22 + k, -11 - backLift, -1);
  stroke(g, INK, 11, [
    [12, -60],
    [42, -60 - foreLift, 17, -40 - foreLift, 19, -27 - foreLift],
    [19, -20 - foreLift, 27 - k, -18 - foreLift, 30 - k, -12 - foreLift],
  ]);
  boot(g, 31 - k, -10 - foreLift, 1);
  const ax = -49,
    ay = -101 + k,
    bx = 46,
    by = -113 - k;
  stroke(g, INK, 10, [
    [-12, -109],
    [-29, -110, -25, -80, -41, -86],
    [-50, -89, ax - 3, ay + 6, ax, ay],
  ]);
  glove(g, ax, ay, -0.6);
  stroke(g, INK, 10, [
    [12, -111],
    [28, -117, 29, -86, 40, -93],
    [48, -95, 47, by + 9, bx, by],
  ]);
  glove(g, bx, by, 0.73);
  cel(g, UMBER, [
    [-22, -103],
    [-28, -126, 6, -140, 19, -117],
    [31, -103, 25, -81, 22, -65],
    [14, -51, -12, -48, -25, -64],
    [-31, -76, -17, -83, -22, -103],
  ]);
  cel(
    g,
    "#ae6753",
    [
      [-19, -106],
      [-13, -113],
      [6, -103],
      [15, -111],
      [17, -83],
      [3, -68],
      [-17, -75],
    ],
    1.6,
  );
  cel(
    g,
    CREAM,
    [
      [-13, -114],
      [13, -114],
      [1, -95],
    ],
    1.6,
  );
  cel(
    g,
    "#784644",
    [
      [-17, -103],
      [-13, -99, -14, -85, -11, -80],
      [3, -73],
      [-1, -70],
      [-17, -76],
    ],
    0,
  );
  stroke(g, "#e7a675", 1.2, [
    [14, -109],
    [13, -95, 15, -86, 14, -83],
    [3, -71],
  ]);
  stroke(g, "#e5b57d", 1.65, [
    [22, -103],
    [27, -86, 25, -70, 20, -65],
  ]);
  for (let j = 0; j < 2; j++) oval(g, 0, -85 + j * 9, 1.8, 2.2, OCHRE);
  // The long bill of the cap and the cheek share a forward lean.
  g.save();
  g.translate(0, -138);
  g.rotate(-0.1 + walk * 0.035);
  oval(g, -8, -3, 28, 28, INK);
  cel(
    g,
    CREAM,
    [
      [-22, -9],
      [-18, -32, 10, -29, 20, -12],
      [22, -7, 31, -7, 30, 0],
      [29, 5, 24, 5, 23, 7],
      [25, 27, -1, 31, -16, 19],
      [-30, 15, -33, 2, -22, -9],
    ],
    2.5,
  );
  cel(
    g,
    "#e7c29d",
    [
      [-22, -8],
      [-23, 8, -17, 17, -7, 22],
      [4, 27, 17, 23, 21, 16],
      [17, 30, -3, 32, -16, 20],
      [-25, 12, -27, 4, -22, -8],
    ],
    0,
  );
  stroke(g, "#ffdfa6", 1.6, [
    [11, -24],
    [19, -20, 20, -12, 21, -10],
  ]);
  oval(g, -20, 6, 7, 8, "#d3ae86", 1.6);
  eyes(g, 7, -6, 0.87);
  oval(g, 25, 0, 6, 4, INK);
  cel(
    g,
    INK,
    [
      [-2, 10],
      [10, 16, 20, 10, 22, 7],
      [18, 23, 7, 25, -2, 10],
    ],
    1,
  );
  cel(
    g,
    "#d98b72",
    [
      [6, 17],
      [12, 15, 16, 16, 16, 16],
      [12, 21, 9, 20, 6, 17],
    ],
    0,
  );
  cel(
    g,
    UMBER,
    [
      [-32, -17],
      [-35, -34, -17, -44, 0, -40],
      [10, -39, 16, -33, 17, -27],
      [27, -29, 33, -26, 29, -23],
      [16, -17, 1, -17, -17, -15],
    ],
    2.8,
  );
  cel(
    g,
    "#886450",
    [
      [-29, -25],
      [-26, -37, -10, -42, -4, -39],
      [-18, -36, -20, -29, -29, -25],
    ],
    0,
  );
  stroke(g, OCHRE, 2.5, [
    [-26, -21],
    [-15, -29, 2, -32, 14, -29],
  ]);
  g.restore();
  if (hasLantern) {
    const x = bx + 12,
      y = by + 17;
    warmPool(g, x, y + 15, 24, 28, "#ffe1a9b8");
    stroke(g, INK, 2, [
      [x - 6, y + 5],
      [x - 3, y - 8, x + 4, y - 9, x + 6, y + 5],
    ]);
    cel(
      g,
      OCHRE,
      [
        [x - 9, y + 5],
        [x + 8, y + 5],
        [x + 6, y + 24],
        [x - 7, y + 24],
      ],
      2,
    );
    oval(g, x, y + 15, 4.8, 6.8, "#f5c077");
    oval(g, x, y + 15, 2.4, 5.5, CREAM);
  }
  g.restore();
}
function footlights(g, w, y) {
  for (let i = 0; i < 10; i++) {
    const x = ((i - 0.5) * w) / 9;
    stroke(g, "#91755b", 2, [
      [w * 0.5 + (x - w * 0.5) * 0.2, y],
      [x, y + 400],
    ]);
  }
}
function street(g, w, y, t) {
  // Painted flats recede toward the actor. The cinema has a stepped parapet and
  // a projecting bulb marquee; the jazz cellar has a round, ribbed canvas awning.
  const edges = [-0.07, 0.035, 0.16, 0.255, 0.345, 0.442, 0.531, 0.627, 0.747, 0.84, 0.937, 1.06];
  for (let i = 0; i < edges.length - 1; i++) {
    const x = w * edges[i],
      B = w * (edges[i + 1] - edges[i]) + 3;
    const jazz = i === 2,
      cinema = i === 7,
      distant = i === 4 || i === 5;
    const A = 100 + 215 * Math.abs(edges[i] - 0.45) + 74 * rand(11 + i * 33) + (cinema ? 56 : jazz ? 43 : 0),
      Y = y - A;
    const wall = g.createLinearGradient(x, Y, x + B, y);
    wall.addColorStop(0, distant ? "#99745e" : ["#644a4a", "#80594c", "#986851"][i % 3]);
    wall.addColorStop(1, distant ? "#9e7156" : "#4e3a3d");
    cel(
      g,
      wall,
      [
        [x, y],
        [x - 1, Y + 6],
        [x + B * 0.15, Y - 4],
        [x + B * 0.83, Y - 8],
        [x + B, Y + 4],
        [x + B, y],
      ],
      2.1,
    );
    cel(
      g,
      "#483a3d",
      [
        [x - 4, Y + 8],
        [x + B * 0.14, Y - 9],
        [x + B * 0.82, Y - 14],
        [x + B + 3, Y + 1],
        [x + B + 1, Y + 6],
        [x + B * 0.8, Y - 7],
        [x + B * 0.16, Y - 3],
      ],
      1.4,
    );
    if (cinema) {
      cel(
        g,
        "#93594b",
        [
          [x + B * 0.16, Y],
          [x + B * 0.16, Y - 12],
          [x + B * 0.34, Y - 12],
          [x + B * 0.34, Y - 28],
          [x + B * 0.66, Y - 28],
          [x + B * 0.66, Y - 14],
          [x + B * 0.81, Y - 14],
          [x + B * 0.81, Y],
        ],
        1.6,
      );
      stroke(g, "#e9b66e", 2, [
        [x + B * 0.38, Y - 20],
        [x + B * 0.62, Y - 20],
      ]);
    } else if (i % 3 === 0) {
      cel(
        g,
        "#503c40",
        [
          [x + B * 0.65, Y - 5],
          [x + B * 0.65, Y - 33],
          [x + B * 0.73, Y - 32],
          [x + B * 0.72, Y - 6],
        ],
        1.4,
      );
    }
    for (let row = 0; row < (A > 192 ? 2 : 1); row++)
      for (let j = 0; j < 3; j++) {
        const X = x + B * (0.12 + j * 0.3),
          ry = Y + 24 + row * 40,
          r = Math.min(B * 0.092, 13),
          lit = (i + j + 2 * row) % 4 !== 0;
        cel(
          g,
          lit ? ["#f0be79", "#e8a96b", "#d09364"][(i + j) % 3] : "#53454a",
          [
            [X, ry + 20],
            [X, ry],
            [X + 1, ry - 15, X + 2 * r - 1, ry - 16, X + 2 * r, ry],
            [X + 2 * r, ry + 20],
          ],
          1.6,
        );
        stroke(g, "#694b45", 1.8, [
          [X + r, ry - 10],
          [X + r, ry + 20],
        ]);
        stroke(g, "#795749", 1.4, [
          [X, ry + 3],
          [X + 2 * r, ry + 3],
        ]);
        stroke(g, "#bf916b", 1.6, [
          [X - 3, ry + 22],
          [X + 2 * r + 3, ry + 22],
        ]);
      }
    const mid = x + B * 0.5,
      half = B * (jazz || cinema ? 0.45 : 0.34),
      roof = y - (cinema ? 82 : jazz ? 69 : 54);
    cel(
      g,
      "#44373b",
      [
        [mid - half + 4, y],
        [mid - half + 4, roof],
        [mid + half - 4, roof],
        [mid + half - 4, y],
      ],
      1.5,
    );
    for (let j = -1; j <= 1; j++) {
      const X = mid + j * half * 0.56;
      cel(
        g,
        j === 0 ? "#d79356" : "#b67a54",
        [
          [X - half * 0.22, y - 6],
          [X - half * 0.22, roof + 12],
          [X + half * 0.22, roof + 12],
          [X + half * 0.22, y - 6],
        ],
        1.6,
      );
      stroke(g, "#775451", 1.3, [
        [X, roof + 12],
        [X, y - 8],
      ]);
    }
    if (cinema) {
      cel(
        g,
        "#ad6451",
        [
          [mid - half, roof],
          [mid + half * 0.85, roof - 8],
          [mid + half + 8, roof + 5],
          [mid + half * 0.81, roof + 31],
          [mid - half, roof + 34],
          [mid - half - 10, roof + 21],
        ],
        2,
      );
      cel(
        g,
        "#f5d292",
        [
          [mid - half - 8, roof + 9],
          [mid + half * 0.85, roof + 1],
          [mid + half * 0.79, roof + 23],
          [mid - half, roof + 26],
        ],
        1.2,
      );
      g.save();
      g.translate(mid, roof + 18);
      g.rotate(-0.055);
      g.textAlign = "center";
      g.fillStyle = "#76423d";
      g.font = "bold 16px Georgia, serif";
      g.fillText("C I N E M A", 0, 0, half * 1.55);
      g.restore();
      for (let j = 0; j < 9; j++)
        oval(g, mid - half + j * half * 0.218, roof + 30 - j * 0.38, 1.85, 1.85, "#ffe3a5");
    } else {
      cel(
        g,
        jazz ? "#a85849" : "#765550",
        [
          [mid - half - 5, roof + 13],
          [mid - half + 1, roof - 14, mid + half, roof - 29, mid + half + 5, roof + 8],
          [mid + half + 3, roof + 15],
          [mid - half - 5, roof + 20],
        ],
        1.8,
      );
      for (let j = 1; j < 5; j++) {
        const X = mid - half + j * half * 0.37;
        stroke(g, jazz ? "#edb37d" : "#aa8269", 1.6, [
          [mid + (X - mid) * 0.46, roof - 8],
          [X, roof - 2, X - 3, roof + 13],
        ]);
      }
      if (jazz) {
        g.textAlign = "center";
        g.fillStyle = "#efc38a";
        g.font = "bold 15px Georgia, serif";
        g.fillText("J A Z Z", mid, roof - 20, half * 1.5);
      }
    }
  }
  for (const [xa, ya, xb, yb, sag] of [
    [-0.04, 0.24, 0.57, 0.12, 0.11],
    [0.51, 0.105, 1.05, 0.19, 0.09],
  ]) {
    const cy = (ya + yb) * 0.5 + sag,
      Y = (q) => y * ((1 - q) ** 2 * ya + 2 * (1 - q) * q * cy + q * q * yb);
    stroke(g, "#3c3034", 2.3, [
      [w * xa, y * ya],
      [w * (xa + xb) * 0.5, y * cy, w * xb, y * yb],
    ]);
    for (let k = 1; k < 9; k++) {
      const q = k / 9,
        X = w * (xa + (xb - xa) * q),
        v = Y(q);
      stroke(g, "#473639", 1.5, [
        [X, v],
        [X, v + 6],
      ]);
      if (k % 3 !== 1) warmPool(g, X, v + 8, 10, 12, "#ffaa6272");
      oval(g, X, v + 8, 2.6, 3.8, k % 3 ? "#f3c384" : "#b87965");
    }
  }
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 15; i++) {
      const x = ((i + (row % 2) * 0.5) * w) / 14;
      stroke(g, "#a67a5f", 1.7, [
        [x, y + 14 + row * 15],
        [x + 10, y + 6 + row * 15, x + 27, y + 13 + row * 15, x + 42, y + 17 + row * 15],
      ]);
    }
  for (const [x, s] of [
    [w * 0.74, 1.88],
    [w * 0.9, 0.96],
    [w * 0.095, 1.18],
  ]) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    const a = Math.sin(t * 2 + x) * 8;
    lampCone(g, a, -141, 127, 150);
    warmPool(g, 2, 2, 62, 8.5, "#f5cf889c");
    stroke(g, INK, 8, [
      [0, 0],
      [17, -52, -17, -92, a, -130],
    ]);
    stroke(g, "#bfa27c", 1.8, [
      [2, -5],
      [15, -63, -13, -91, a + 2, -128],
    ]);
    oval(g, 0, -1, 16, 5, UMBER, 2);
    const halo = g.createRadialGradient(a, -151, 2, a, -151, 48);
    halo.addColorStop(0, "#ffe6a9bd");
    halo.addColorStop(0.57, "#f8c98146");
    halo.addColorStop(1, "#ffdb9100");
    oval(g, a, -151, 48, 48, halo);
    cel(
      g,
      "#f5d89b",
      [
        [a - 19, -169],
        [a + 21, -169],
        [a + 13, -132],
        [a - 11, -132],
      ],
      3,
    );
    stroke(g, "#fff1c7", 1.8, [
      [a - 14, -165],
      [a - 9, -138],
    ]);
    eyes(g, a, -151, 0.62);
    stroke(g, INK, 1.6, [
      [a - 5, -142],
      [a, -136, a + 6, -143],
    ]);
    cel(
      g,
      UMBER,
      [
        [a - 25, -170],
        [a, -186],
        [a + 24, -171],
      ],
      3,
    );
    g.restore();
  }
}
function engine(g, x, y, t) {
  g.save();
  g.translate(x, y);
  cel(
    g,
    "#a17f62",
    [
      [-182, -12],
      [-182, -82],
      [-123, -82],
      [-122, -60],
      [-25, -60],
      [4, -46],
      [7, -13],
    ],
    3,
  );
  cel(
    g,
    UMBER,
    [
      [-181, -80],
      [-188, -90],
      [-120, -90],
      [-114, -81],
    ],
    3,
  );
  cel(
    g,
    CREAM,
    [
      [-166, -72],
      [-140, -72],
      [-140, -46],
      [-166, -46],
    ],
    2,
  );
  cel(
    g,
    UMBER,
    [
      [-51, -56],
      [-54, -82],
      [-62, -90],
      [-39, -90],
      [-36, -83],
      [-40, -57],
    ],
    2,
  );
  oval(g, -9, -39, 18, 26, "#d8bc94", 3);
  eyes(g, -4, -42, 0.75);
  for (let i = 0; i < 4; i++) {
    let cx = -148 + i * 39;
    oval(g, cx, -10, 16, 16, UMBER, 3);
    for (let j = 0; j < 4; j++) {
      let a = t * 3 + (j * Math.PI) / 2;
      stroke(g, OCHRE, 2, [
        [cx, -10],
        [cx + Math.cos(a) * 13, -10 + Math.sin(a) * 13],
      ]);
    }
  }
  for (let j = 0; j < 4; j++) {
    const f = (t * 0.28 + j * 0.25) % 1;
    oval(g, -49 - 92 * f, -100 - 68 * f, 6 + f * 17, 6 + f * 12, `rgba(249,231,200,${0.8 - f * 0.5})`);
  }
  g.restore();
}
function stage(g, w, h, scene, t) {
  const ground = h * 0.7,
    x = w * 0.71,
    y = h * 0.31,
    R = Math.min(w, h) * 0.101;
  const sky = g.createLinearGradient(0, 0, 0, h);
  const nightStreet = scene === "alley-lantern";
  if (nightStreet) {
    sky.addColorStop(0,"#302833"); sky.addColorStop(.31,"#68444a"); sky.addColorStop(.62,"#b47855");
    sky.addColorStop(.704,"#dfad75"); sky.addColorStop(.71,"#986f55"); sky.addColorStop(1,"#4a373b");
  } else {
  sky.addColorStop(0, scene === "starlight-horizon" ? "#706a72" : "#bd9e7b");
  sky.addColorStop(0.52, "#f2dfbb");
  sky.addColorStop(1, "#c6ac85");
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.lineCap = "round";
  g.lineJoin = "round";
  if (nightStreet) {
    warmPool(g,w*.42,ground*.64,w*.35,h*.39,"#efba8663");
    for (let i=0;i<21;i++) {const X=rand(i*21+9)*w,Y=rand(i*37+4)*ground*.45; oval(g,X,Y,i%6?1.2:2.1,i%6?1.2:2.1,"#e7ba8da8");}
    street(g, w, ground, t);
  }
  if (scene === "station-train") {
    for (let i = 0; i < 7; i++)
      stroke(g, "#917d66", 4, [
        [(i * w) / 6, h * 0.31],
        [(i * w) / 6, ground],
      ]);
    cel(
      g,
      UMBER,
      [
        [0, h * 0.31],
        [w * 0.9, h * 0.23],
        [w * 0.94, h * 0.25],
        [0, h * 0.345],
      ],
      2,
    );
    g.save();
    g.translate(w * 0.72 + Math.sin(t * 0.4) * 35, ground - 8);
    g.scale(1.9, 1.9);
    engine(g, 0, 0, t);
    g.restore();
  }
  if (scene === "rainy-window") {
    const x0 = w * 0.58,
      y0 = h * 0.16,
      b = w * 0.31,
      a = h * 0.44;
    g.fillStyle = "#a99e8e";
    g.fillRect(x0, y0, b, a);
    g.strokeStyle = UMBER;
    g.lineWidth = 8;
    g.strokeRect(x0, y0, b, a);
    stroke(g, UMBER, 6, [
      [x0 + b * 0.46, y0],
      [x0 + b * 0.46, y0 + a],
    ]);
    stroke(g, UMBER, 6, [
      [x0, y0 + a * 0.5],
      [x0 + b, y0 + a * 0.5],
    ]);
    for (let i = 0; i < 9; i++) {
      const X = x0 + (((i % 3) + 0.49) * b) / 3,
        Y = y0 + ((Math.floor(i / 3) + 0.45) * a) / 3 + Math.sin(t * 5 + i) * 5;
      cel(
        g,
        CREAM,
        [
          [X, Y - 16],
          [X + 13, Y - 2, X + 11, Y + 9, X, Y + 10],
          [X - 11, Y + 9, X - 9, Y, X, Y - 16],
        ],
        1.8,
      );
      stroke(g, INK, 2, [
        [X - 3, Y + 10],
        [X - 6, Y + 17],
        [X - 10, Y + 16],
      ]);
      stroke(g, INK, 2, [
        [X + 3, Y + 9],
        [X + 7, Y + 13],
        [X + 11, Y + 9],
      ]);
    }
  }
  if (scene === "rooftop-dawn") {
    for (let i = 0; i < 17; i++) {
      const a = (i * TAU) / 17 + t * 0.05;
      cel(
        g,
        OCHRE,
        [
          [x + Math.cos(a - 0.09) * R * 1.12, y + Math.sin(a - 0.09) * R * 1.12],
          [x + Math.cos(a) * R * 1.43, y + Math.sin(a) * R * 1.43],
          [x + Math.cos(a + 0.09) * R * 1.12, y + Math.sin(a + 0.09) * R * 1.12],
        ],
        1.4,
      );
    }
    oval(g, x, y, R, R, "#e9bd7d", 3);
    eyes(g, x + 2, y - 8, 2);
    stroke(g, INK, 4, [
      [x - 24, y + 12],
      [x, y + 45, x + 32, y + 12],
    ]);
  }
  if (scene === "paper-letter") {
    g.save();
    g.translate(x, ground - 60);
    g.rotate(-0.1);
    cel(
      g,
      "#f7e5bd",
      [
        [-99, -81],
        [88, -81],
        [88, 24],
        [-99, 24],
      ],
      3,
    );
    stroke(g, UMBER, 3, [
      [-99, -81],
      [-6, -12],
      [88, -81],
    ]);
    g.rotate(Math.sin(t * 3) * 0.08);
    cel(
      g,
      "#77695a",
      [
        [4, -46],
        [14, -132, 51, -177, 100, -200],
        [96, -159, 73, -107, 4, -46],
      ],
      3,
    );
    stroke(g, CREAM, 2, [
      [4, -46],
      [48, -118, 87, -178],
    ]);
    g.restore();
  }
  if (scene === "starlight-horizon") {
    cel(
      g,
      CREAM,
      [
        [x + R * 0.42, y - R],
        [x - R * 1.35, y - R * 1.22, x - R * 1.39, y + R * 0.84, x - R * 0.13, y + R],
        [x + R * 0.38, y + R * 1.1, x + R * 0.69, y + R * 0.7, x + R * 0.78, y + R * 0.53],
        [x - R * 0.09, y + R * 0.75, x - R * 0.54, y - R * 0.25, x + R * 0.42, y - R],
      ],
      3,
    );
    eyes(g, x - R * 0.45, y + 3, 1.05);
    for (let i = 0; i < 20; i++) {
      const X = rand(i * 31 + 3) * w,
        Y = rand(i * 19 + 4) * ground * 0.76;
      cel(
        g,
        CREAM,
        [
          [X, Y - 7],
          [X + 2, Y - 1],
          [X + 8, Y],
          [X + 2, Y + 2],
          [X, Y + 8],
          [X - 2, Y + 2],
          [X - 7, Y],
          [X - 2, Y - 1],
        ],
        0.8,
      );
    }
  }
  stroke(g, UMBER, 3, [
    [0, ground],
    [w, ground],
  ]);
  if (scene !== "alley-lantern") footlights(g, w, ground + 3);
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
    render({ bgCtx: g, worldCtx: a, foreCtx: fg, overscan: o, state }) {
      const { geometry, tSec, shot, shotIndex, kick } = state,
        {
          width: W,
          height: H,
          unit: u,
          safeZone: { heroZone: z },
        } = geometry,
        scene = resolveNarrativeScene(shot, shotIndex);
      const frame = boilStep(tSec, 18),
        weave = (rand(frame + 83) - 0.5) * 2 * u,
        bw = W + 2 * o,
        bh = H + 2 * o;
      g.fillStyle = "#c3a886";
      g.fillRect(0, 0, bw, bh);
      g.save();
      g.translate(o + weave, o);
      g.scale(u, u);
      stage(g, W / u, H / u, scene, frame / 18);
      g.restore();
      fillPaperSurface(g, bw, bh, "warm-cotton", 0.13);
      applyAdaptToneGlaze(g, bw, bh, tokens, DEFAULT_META.tokens);
      const s = (((z.bottom - z.top) * 0.64) / 195) * getFramingScale(shot?.framing),
        w = 150 * s,
        h = 195 * s;
      const x = clamp(
          W * (scene === "alley-lantern" ? 0.42 : 0.34) + weave,
          z.left + w * 0.5,
          z.right - w * 0.5,
        ),
        ground = z.bottom - 8 * u;
      a.save();
      a.translate(x, ground - 4 * s);
      a.scale(s, s);
      oval(a, 0, 1, 47, 3.6, "rgba(77,51,35,.22)");
      actor(a, frame / 18, kick?.impulse || 0, scene === "alley-lantern");
      a.restore();
      fg.save();
      const v = fg.createRadialGradient(
        o + W * 0.5,
        o + H * 0.43,
        H * 0.21,
        o + W * 0.5,
        o + H * 0.43,
        Math.hypot(W, H) * 0.56,
      );
      v.addColorStop(0, "#35252700");
      v.addColorStop(0.77, "#51352610");
      v.addColorStop(1, "#38282291");
      fg.fillStyle = v;
      fg.fillRect(0, 0, bw, bh);
      fg.fillStyle = `rgba(255,219,164,${0.015 + 0.023 * rand(frame + 31)})`;
      fg.fillRect(0, 0, bw, bh);
      if (scene === "alley-lantern") {
        // A hairline stays in the gate for a few exposures; it doesn't jump across faces.
        const cycle = Math.floor(frame / 38), phase = frame % 38;
        if (phase < 9) {
          const side = cycle % 2 ? 0.81 : 0.17;
          const X = o + W * side + (rand(cycle + 77) * 8 + phase * 0.27) * u;
          const Y = o + H * (0.23 + rand(cycle + 11) * 0.26);
          fg.globalAlpha = Math.sin(Math.PI * (phase + 0.5) / 9);
          stroke(fg, "#fff3ce61", 1.2 * u, [[X, Y], [X - u, Y + 27 * u], [X, Y + 64 * u]]);
          stroke(fg, "#fff3ce3d", u, [[X, Y + 70 * u], [X + u, Y + 83 * u]]);
        }
      } else if (rand(frame + 39) > 0.87) {
        const X = o + W * rand(frame + 43);
        stroke(fg, "rgba(255,236,205,.21)", u, [
          [X, o],
          [X + 2 * u, o + H * 0.63],
        ]);
      }
      fg.restore();
      return {
        heroBounds: [{ id: "rubber-hero", label: "赛璐珞旅人", x: x - w / 2, y: ground - h, w, h }],
      };
    },
  };
}
