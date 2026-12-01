import test from "node:test";
import assert from "node:assert/strict";
import { getAspectGeometry, SUPPORTED_ASPECTS } from "../../skills/versecut/runtime/motion.mjs";
import { renderCrossStyleTransition, SUPPORTED_TRANSITIONS } from "../../skills/versecut/runtime/transitions.mjs";
import { styleRegistry, STYLE_IDS } from "../../skills/versecut/styles/index.mjs";
import { boundsOf, drawDryInkBranch } from "../../skills/versecut/styles/_shared/craft.mjs";

function createMockContext(width = 1920, height = 1080) {
  const ops = [];
  const stateStack = [];
  let matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  let curPath = [];
  const grad = { addColorStop() {} };

  const ctx = {
    canvas: { width, height },
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    filter: "none",
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: "16px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    imageSmoothingEnabled: true,
    ops,
    save() {
      stateStack.push({ matrix: { ...matrix }, fillStyle: this.fillStyle, globalAlpha: this.globalAlpha });
    },
    restore() {
      const prev = stateStack.pop();
      if (prev) {
        matrix = prev.matrix;
        this.fillStyle = prev.fillStyle;
        this.globalAlpha = prev.globalAlpha;
      }
    },
    reset() {
      matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      this.globalAlpha = 1;
      this.globalCompositeOperation = "source-over";
      this.filter = "none";
      this.shadowColor = "transparent";
      this.shadowBlur = 0;
    },
    setTransform(a, b, c, d, e, f) { matrix = { a, b, c, d, e, f }; },
    getTransform() { return { ...matrix }; },
    translate(x, y) { matrix.e += matrix.a * x + matrix.c * y; matrix.f += matrix.b * x + matrix.d * y; },
    scale(sx, sy) { matrix.a *= sx; matrix.b *= sx; matrix.c *= sy; matrix.d *= sy; },
    rotate() {},
    clearRect() {},
    fillRect(x, y, w, h) { ops.push({ op: "fillRect", fillStyle: this.fillStyle, x, y, w, h }); },
    strokeRect() {},
    beginPath() { curPath = []; },
    closePath() {},
    moveTo(x, y) { curPath.push([x, y]); },
    lineTo(x, y) { curPath.push([x, y]); },
    quadraticCurveTo(cx, cy, x, y) { curPath.push([x, y]); },
    bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { curPath.push([x, y]); },
    arc(x, y, r) { curPath.push([x - r, y - r], [x + r, y + r]); },
    ellipse(x, y, rx, ry) { curPath.push([x - rx, y - ry], [x + rx, y + ry]); },
    roundRect(x, y, w, h) { curPath.push([x, y], [x + w, y + h]); },
    clip() {},
    fill() { ops.push({ op: "fill", fillStyle: this.fillStyle, alpha: this.globalAlpha, pts: curPath.slice() }); },
    stroke() { ops.push({ op: "stroke", strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, pts: curPath.slice() }); },
    fillText() {},
    strokeText() {},
    setLineDash() {},
    drawImage(src, ...args) { ops.push({ op: "drawImage", src, alpha: this.globalAlpha, args }); },
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    createConicGradient() { return grad; },
    createPattern() { return "pattern"; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData() {},
  };
  return ctx;
}

function installMockDocument() {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      const c = {
        tagName: tag.toUpperCase(),
        width: 256,
        height: 256,
        getContext() {
          return createMockContext(this.width, this.height);
        },
      };
      return c;
    },
  };
  return () => {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  };
}

test("P1-6 & P1-8: all 11 styles render cleanly across 4 aspects & 6 archetypes with valid non-empty heroBounds", () => {
  const restoreDoc = installMockDocument();
  const archetypes = ["rainy-window", "station-train", "paper-letter", "rooftop-dawn", "alley-lantern", "starlight-horizon"];
  try {
    assert.equal(STYLE_IDS.length, 11);
    for (const styleId of STYLE_IDS) {
      const pack = styleRegistry.resolveStyle(styleId);
      for (const aspect of SUPPORTED_ASPECTS) {
        const geometry = getAspectGeometry(aspect);
        for (const sceneType of archetypes) {
          const bgCtx = createMockContext(geometry.width + 120, geometry.height + 120);
          const worldCtx = createMockContext(geometry.width, geometry.height);
          const foreCtx = createMockContext(geometry.width + 120, geometry.height + 120);
          const res = pack.render({
            bgCtx,
            worldCtx,
            foreCtx,
            overscan: geometry.overscan,
            state: {
              geometry,
              tSec: 1.5,
              storySec: 1.5,
              shot: { id: "S1", sceneType, framing: "medium", paletteMood: "warm" },
              shotIndex: 0,
              shotProgress: 0.5,
              kick: { dx: 0, dy: 0, dz: 0, impulse: 0.2 },
              lyricInfo: { lyric: { text: "雨滴敲在玻璃窗上" } },
            },
          });
          assert.ok(Array.isArray(res.heroBounds) && res.heroBounds.length >= 1, `${styleId}/${aspect}/${sceneType} missing heroBounds`);
          for (const hb of res.heroBounds) {
            assert.ok(hb.w > 20 && hb.h > 20, `${styleId}/${aspect}/${sceneType} degenerate heroBounds`);
            assert.ok(hb.x >= 0 && hb.y >= 0 && hb.x + hb.w <= geometry.width + 1 && hb.y + hb.h <= geometry.height + 1,
              `${styleId}/${aspect}/${sceneType} heroBounds out of frame: ${JSON.stringify(hb)}`);
          }
        }
      }
    }
  } finally {
    restoreDoc();
  }
});

test("P0-2 & P1-6: papercraft-diorama starlight-horizon paints bg before world and returns vinyl heroBounds", () => {
  const restoreDoc = installMockDocument();
  try {
    const pack = styleRegistry.resolveStyle("papercraft-diorama");
    const geometry = getAspectGeometry("16:9");
    const order = [];
    const bgCtx = createMockContext(geometry.width + 120, geometry.height + 120);
    const origBgFill = bgCtx.fillRect.bind(bgCtx);
    bgCtx.fillRect = (...a) => { order.push("bg"); origBgFill(...a); };
    const worldCtx = createMockContext(geometry.width, geometry.height);
    const origWorldFill = worldCtx.fill.bind(worldCtx);
    worldCtx.fill = (...a) => { order.push("world"); origWorldFill(...a); };
    const foreCtx = createMockContext(geometry.width + 120, geometry.height + 120);

    const res = pack.render({
      bgCtx,
      worldCtx,
      foreCtx,
      overscan: 60,
      state: {
        geometry,
        tSec: 2.0,
        shot: { id: "S1", sceneType: "starlight-horizon", framing: "medium", paletteMood: "warm" },
        shotIndex: 0,
        shotProgress: 0.5,
        kick: { impulse: 0 },
      },
    });
    assert.equal(order[0], "bg", "bgCtx must be drawn before worldCtx");
    assert.ok(order.includes("world"));
    assert.equal(res.heroBounds.length, 1);
    assert.equal(res.heroBounds[0].id, "popup-vinyl");
  } finally {
    restoreDoc();
  }
});

test("P1-7: shot.framing wide vs closeup yields >= 1.4x heroBounds area ratio across all 11 styles", () => {
  const restoreDoc = installMockDocument();
  try {
    const geometry = getAspectGeometry("16:9");
    for (const styleId of STYLE_IDS) {
      const pack = styleRegistry.resolveStyle(styleId);
      const areaFor = (framing) => {
        const res = pack.render({
          bgCtx: createMockContext(geometry.width + 120, geometry.height + 120),
          worldCtx: createMockContext(geometry.width, geometry.height),
          foreCtx: createMockContext(geometry.width + 120, geometry.height + 120),
          overscan: 60,
          state: {
            geometry,
            tSec: 1.2,
            shot: { id: "S1", sceneType: "rainy-window", framing, paletteMood: "warm" },
            shotIndex: 0,
            shotProgress: 0.5,
            kick: { impulse: 0 },
          },
        });
        const hb = res.heroBounds[0];
        return hb.w * hb.h;
      };
      const ratio = areaFor("closeup") / areaFor("wide");
      assert.ok(ratio >= 1.4, `${styleId}: closeup/wide area ratio ${ratio.toFixed(2)} < 1.4`);
    }
  } finally {
    restoreDoc();
  }
});

test("P1-9: drawDryInkBranch passes real wStart/wEnd/color into calligraphic stroke polygon", () => {
  const ctx = createMockContext(800, 600);
  drawDryInkBranch(ctx, 100, 300, 700, 300, { wStart: 36, wEnd: 13, seed: 41, color: "#2A1F1D" });
  const mainFill = ctx.ops.find((o) => o.op === "fill" && o.fillStyle === "#2A1F1D" && o.pts.length > 20);
  assert.ok(mainFill, "expected filled calligraphic stroke polygon with color #2A1F1D");

  // Sample polygon vertical thickness near x=200 (start side) and x=620 (end side)
  const spanAtX = (targetX) => {
    const near = mainFill.pts.filter(([x]) => Math.abs(x - targetX) <= 35);
    assert.ok(near.length >= 2, `no polygon points near x=${targetX}`);
    const ys = near.map(([, y]) => y);
    return Math.max(...ys) - Math.min(...ys);
  };
  const startWidth = spanAtX(180);
  const endWidth = spanAtX(620);
  assert.ok(startWidth >= 24 && startWidth <= 50, `expected start width near 36px, got ${startWidth.toFixed(1)}`);
  assert.ok(endWidth >= 7 && endWidth <= 24, `expected end width near 13px, got ${endWidth.toFixed(1)}`);
  assert.ok(startWidth > endWidth * 1.6, `branch must taper: start=${startWidth.toFixed(1)}, end=${endWidth.toFixed(1)}`);
});

test("P1-6: boundsOf transforms local rect through Canvas 2D transform matrix", () => {
  const ctx = createMockContext(1920, 1080);
  ctx.translate(400, 300);
  ctx.scale(2, 1.5);
  const b = boundsOf(ctx, { x: -50, y: -100, w: 100, h: 200 }, { id: "hero" });
  assert.deepEqual(b, { id: "hero", x: 300, y: 150, w: 200, h: 300 });
});

test("P0-2 & P1-2: all cross-style transitions are C0 continuous at p=0 and dissolve hits alpha=0.5 at p=0.5", () => {
  const restoreDoc = installMockDocument();
  try {
    const prevCanvas = { width: 1920, height: 1080 };
    for (const type of SUPPORTED_TRANSITIONS.filter((t) => t !== "cut")) {
      const ctx = createMockContext(1920, 1080);
      renderCrossStyleTransition(ctx, prevCanvas, { width: 1920, height: 1080, outgoingWeight: 1, type, seed: 77 });
      assert.equal(ctx.ops.length, 1, `${type} at p=0 must issue single pure drawImage`);
      assert.equal(ctx.ops[0].op, "drawImage");
      assert.equal(ctx.ops[0].alpha, 1);
    }

    // Dissolve midpoint check
    const midCtx = createMockContext(1920, 1080);
    renderCrossStyleTransition(midCtx, prevCanvas, { width: 1920, height: 1080, outgoingWeight: 0.5, type: "dissolve" });
    const drawOp = midCtx.ops.find((o) => o.op === "drawImage");
    assert.ok(drawOp);
    assert.ok(Math.abs(drawOp.alpha - 0.5) < 1e-6, `dissolve alpha at p=0.5 should be 0.5, got ${drawOp.alpha}`);
  } finally {
    restoreDoc();
  }
});
