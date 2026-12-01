import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CAMERA_LIMITS,
  STAGE_LAYERS,
  SUPPORTED_ASPECTS,
  TRANSITION_LIMITS,
  clampCameraToCoverage,
  convertCameraKeysForAspect,
  coverageGap,
  createWorldCamera,
  getAspectGeometry,
  layerScale,
  resolveShotState,
  resolveTransitionWindow,
  visibleRevealSec,
} from "../../skills/versecut/runtime/motion.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

test("P1-8: getAspectGeometry supports 16:9, 9:16, 1:1, 4:5 with unit scale", () => {
  assert.deepEqual([...SUPPORTED_ASPECTS], ["16:9", "9:16", "1:1", "4:5"]);
  const g16 = getAspectGeometry("16:9");
  const g9 = getAspectGeometry("9:16");
  const g1 = getAspectGeometry("1:1");
  const g45 = getAspectGeometry("4:5");
  assert.equal(g16.width, 1920);
  assert.equal(g16.height, 1080);
  assert.equal(g16.unit, 1);
  assert.equal(g9.width, 1080);
  assert.equal(g9.height, 1920);
  assert.equal(g9.unit, 1);
  assert.equal(g1.width, 1080);
  assert.equal(g1.height, 1080);
  assert.equal(g1.unit, 1);
  assert.equal(g45.width, 1080);
  assert.equal(g45.height, 1350);
  assert.equal(g45.unit, 1);
});

test("P0-1: clampCameraToCoverage clamps z<1 and off-edge pan so all 3 layers have 0 coverageGap", () => {
  const g16 = getAspectGeometry("16:9");
  const c1 = clampCameraToCoverage({ x: g16.cx, y: g16.cy, z: 0.9 }, g16, { reservePx: 0 });
  assert.ok(c1.z >= CAMERA_LIMITS.minZ);
  for (const layer of STAGE_LAYERS) {
    assert.equal(coverageGap(c1, g16, layer), 0);
  }

  const c2 = clampCameraToCoverage({ x: g16.cx, y: g16.cy + 200, z: 1.05 }, g16, { reservePx: 8 });
  for (const layer of STAGE_LAYERS) {
    assert.equal(coverageGap(c2, g16, layer), 0);
    // Even with worst-case beat kick offset (±4, ±6), coverage remains 0
    assert.equal(coverageGap({ ...c2, x: c2.x - 4, y: c2.y - 6 }, g16, layer), 0);
    assert.equal(coverageGap({ ...c2, x: c2.x + 4, y: c2.y + 6 }, g16, layer), 0);
  }
});

test("P0-1: convertCameraKeysForAspect preserves center isotropically with 0 gap across aspects", () => {
  const keys = [
    { t: 0, x: 960, y: 540, z: 1.12, type: "PUSH" },
    { t: 2, x: 860, y: 660, z: 1.24, type: "TRACK" },
  ];
  for (const toAspect of ["9:16", "1:1", "4:5"]) {
    const converted = convertCameraKeysForAspect(keys, "16:9", toAspect);
    const g = getAspectGeometry(toAspect);
    assert.equal(converted[0].x, g.cx);
    assert.equal(converted[0].y, g.cy);
    const cam = createWorldCamera(converted, { width: g.width, height: g.height, clampCoverage: false });
    for (let f = 0; f <= 60; f++) {
      assert.equal(coverageGap(cam.sample(f / 30), g), 0);
    }
  }
});

test("P0-1: both showcase storyboards have 0 coverageGap on every frame (even unclamped)", () => {
  const files = [
    "skills/versecut/showcase/rainy-window-song/storyboard.v3.json",
    "skills/versecut/showcase/rainy-window-song/storyboard.portrait.v3.json",
  ];
  for (const rel of files) {
    const sb = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), "utf8"));
    const g = getAspectGeometry(sb.aspect);
    const rawCam = createWorldCamera(sb.cameraKeys, { width: g.width, height: g.height, clampCoverage: false });
    const dur = sb.range.endSec - sb.range.startSec;
    const total = Math.round(dur * sb.fps);
    for (let i = 0; i < total; i++) {
      const t = sb.range.startSec + i / sb.fps;
      const gap = coverageGap(rawCam.sample(t), g);
      assert.equal(gap, 0, `${rel} frame ${i} (t=${t.toFixed(3)}) exposed ${gap}px`);
    }
  }
});

test("P0-3: cut:true holds previous pose until exact cut timestamp then snaps instantaneously", () => {
  const cam = createWorldCamera(
    [
      { t: 0, x: 960, y: 540, z: 1.15, type: "TRACK" },
      { t: 2, x: 910, y: 510, z: 1.22, type: "TRACK", cut: true },
    ],
    { width: 1920, height: 1080, clampCoverage: false },
  );
  for (const t of [0, 0.5, 1.0, 1.5, 1.999]) {
    const s = cam.sample(t);
    assert.equal(s.x, 960, `t=${t} should hold at 960`);
    assert.equal(s.speed, 0, `t=${t} velocity before cut should be 0`);
  }
  const atCut = cam.sample(2.0);
  assert.equal(atCut.x, 910);
  assert.equal(atCut.y, 510);
  assert.equal(atCut.z, 1.22);
});

test("P1-1: Fritsch-Carlson monotone Hermite has smooth velocity through collinear keys and never overshoots", () => {
  const cam = createWorldCamera(
    [
      { t: 0, x: 900, y: 540, z: 1.15, type: "TRACK" },
      { t: 1, x: 950, y: 540, z: 1.18, type: "TRACK" },
      { t: 2, x: 1000, y: 540, z: 1.21, type: "TRACK" },
    ],
    { width: 1920, height: 1080, clampCoverage: false },
  );
  const mid = cam.sample(1.0);
  assert.ok(Math.abs(mid.vx - 50) < 0.5, `expected mid vx ~50 px/s, got ${mid.vx}`);

  // Non-collinear monotone test: must never overshoot outside [v_i, v_{i+1}]
  const stepCam = createWorldCamera(
    [
      { t: 0, x: 920, y: 540, z: 1.15, type: "TRACK" },
      { t: 1, x: 980, y: 540, z: 1.20, type: "TRACK" },
      { t: 2, x: 980, y: 540, z: 1.20, type: "HOLD" },
      { t: 3, x: 930, y: 540, z: 1.15, type: "TRACK" },
    ],
    { width: 1920, height: 1080, clampCoverage: false },
  );
  for (let i = 0; i <= 300; i++) {
    const s = stepCam.sample(i / 100);
    assert.ok(s.x >= 920 - 1e-6 && s.x <= 980 + 1e-6, `overshoot x=${s.x} at t=${i / 100}`);
    assert.ok(s.z >= 1.15 - 1e-6 && s.z <= 1.20 + 1e-6, `overshoot z=${s.z} at t=${i / 100}`);
  }
});

test("P1-2 & P1-3: resolveTransitionWindow & visibleRevealSec respect center/start/end alignment", () => {
  const s1 = { id: "S1", startSec: 0, endSec: 4, transitionOut: { type: "dissolve", durSec: 0.75, align: "center" } };
  const s2 = { id: "S2", startSec: 4, endSec: 8, transitionOut: { type: "cut", durSec: 0 } };
  const wCenter = resolveTransitionWindow(s1, s2);
  assert.ok(Math.abs(wCenter.startSec - 3.625) < 1e-6);
  assert.ok(Math.abs(wCenter.endSec - 4.375) < 1e-6);
  assert.ok(Math.abs(visibleRevealSec(s1, s2) - 4.0) < 1e-6);

  // Before nominal cut (t=3.8), center alignment is already transitioning into S2
  const st = resolveShotState([s1, s2], 3.8);
  assert.ok(st.transition);
  assert.equal(st.transition.fromShot.id, "S1");
  assert.equal(st.transition.toShot.id, "S2");
  assert.ok(st.transition.outgoingWeight > 0.5 && st.transition.outgoingWeight < 1);

  const s1Start = { ...s1, transitionOut: { type: "dissolve", durSec: 0.75, align: "start" } };
  assert.ok(Math.abs(visibleRevealSec(s1Start, s2) - 4.375) < 1e-6);

  const s1End = { ...s1, transitionOut: { type: "dissolve", durSec: 0.6, align: "end" } };
  assert.ok(Math.abs(visibleRevealSec(s1End, s2) - 3.7) < 1e-6);

  assert.equal(TRANSITION_LIMITS.minDurSec, 0.12);
  assert.equal(TRANSITION_LIMITS.maxDurSec, 1.2);
  assert.ok(layerScale(1.2, 1.0) > layerScale(1.2, 0.38));
});
