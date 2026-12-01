import {
  CAMERA_LIMITS,
  STAGE_LAYERS,
  coverageGap,
  createWorldCamera,
  getAspectGeometry,
} from '../../runtime/motion.mjs';
const kindOf = (k) => String(k?.type ?? k?.motionType ?? 'TRACK').toUpperCase();
const speed = (a, b, scale, dt) => [(b.x - a.x) / scale / dt, (b.y - a.y) / scale / dt, (b.z - a.z) / dt];
export function lintCamera(board) {
  const errors = [],
    warnings = [],
    keys = board.cameraKeys ?? [],
    fps = board.fps ?? 30;
  const geom = getAspectGeometry(board.aspect),
    scale = Math.min(geom.width, geom.height);
  const punches = keys.filter((k) => kindOf(k) === 'PUNCH');
  if (punches.length > 3) errors.push('PUNCH budget exceeds 3');
  for (const [i, k] of keys.entries()) {
    if (!Number.isFinite(k.t) || (i && k.t <= keys[i - 1].t)) errors.push('Unordered camera time');
    if (k.rotZ !== undefined && (!Number.isFinite(k.rotZ) || k.rotZ !== 0))
      errors.push(`rotZ forbidden at ${k.t}`);
    for (const prop of ['x', 'y', 'z', 'punchAmp'])
      if (k[prop] != null && !Number.isFinite(k[prop])) errors.push(`Invalid camera ${prop}`);
  }
  for (const [i, k] of punches.entries()) {
    const amp = k.punchAmp ?? 0.022;
    if (!Number.isFinite(amp) || amp < 0 || amp > CAMERA_LIMITS.maxPunchAmp)
      errors.push(`PUNCH amplitude at ${k.t} outside [0,.06]`);
    if (i && k.t - punches[i - 1].t < 4) errors.push(`PUNCH spacing <4s at ${k.t}`);
  }
  const at = createWorldCamera(keys, { ...geom, clampCoverage: false }).sample;
  let longest = 0,
    worst = { gapPx: 0 },
    maxSpeed = 0,
    maxAcceleration = 0;
  for (const sh of board.shots ?? []) {
    let prev,
      last,
      velocity,
      still = 0,
      shotStill = 0,
      abrupt = false;
    const start = board.range?.startSec ?? sh.startSec;
    const first = Math.ceil((sh.startSec - start) * fps - 1e-8),
      end = Math.ceil((sh.endSec - start) * fps - 1e-8);
    const ts = [
      ...new Set([
        sh.startSec,
        ...Array.from({ length: end - first }, (_, i) => start + (first + i) / fps),
        sh.endSec,
      ]),
    ].sort((a, b) => a - b);
    for (const t of ts) {
      const p = at(t);
      for (const layer of STAGE_LAYERS) {
        const gapPx = coverageGap(p, geom, layer);
        if (gapPx > worst.gapPx)
          worst = { gapPx, frame: Math.round((t - start) * fps), t, layer: layer.id, shotId: sh.id };
      }
      const dt = t - last;
      if (prev && dt > 1e-6 && !keys.some((k) => k.cut && k.t > last && k.t <= t)) {
        const v = speed(prev, p, scale, dt),
          magnitude = Math.hypot(...v);
        const acceleration = velocity ? Math.hypot(...v.map((n, i) => (n - velocity[i]) / dt)) : 0;
        maxSpeed = Math.max(maxSpeed, magnitude);
        maxAcceleration = Math.max(maxAcceleration, acceleration);
        const prevKey = keys.findLast((k) => k.t <= last),
          nextKey = keys.find((k) => k.t > last);
        if (
          ![prevKey, nextKey].some((k) => ['WHIP', 'PUNCH'].includes(kindOf(k))) &&
          (magnitude > 1.8 || acceleration > 14)
        )
          abrupt = true;
        velocity = v;
        still = magnitude * scale < 4 ? still + dt : 0;
        shotStill = Math.max(shotStill, still);
      } else {
        velocity = null;
        still = 0;
      }
      prev = p;
      last = t;
    }
    if (abrupt) errors.push(`Excess camera speed/acceleration without WHIP in ${sh.id}`);
    if (shotStill > 8) errors.push(`Dead camera >8s in ${sh.id}`);
    longest = Math.max(longest, shotStill);
  }
  for (let i = 1; i < keys.length - 1; i++) {
    const [a, k, b] = keys.slice(i - 1, i + 2);
    if (k.cut || b.cut || kindOf(k) === 'HOLD') continue;
    const v = speed(at(a.t), at(k.t), scale, k.t - a.t),
      w = speed(at(k.t), at(b.t), scale, b.t - k.t);
    const h = Math.min(0.01, (k.t - a.t) / 4, (b.t - k.t) / 4);
    if (
      v.reduce((n, x, j) => n + x * w[j], 0) > 0 &&
      Math.hypot(...speed(at(k.t - h), at(k.t + h), scale, 2 * h)) <
        0.15 * Math.min(Math.hypot(...v), Math.hypot(...w))
    )
      warnings.push(`Same-direction camera stalls at ${k.t}s`);
  }
  if (worst.gapPx > 1)
    errors.push(
      `Camera coverage ${worst.shotId} ${worst.layer} frame ${worst.frame}: ${worst.gapPx.toFixed(2)}px exposed`,
    );
  return {
    passed: !errors.length,
    errors,
    warnings,
    stats: {
      punches: punches.length,
      longestStillSec: +longest.toFixed(3),
      worst,
      maxSpeed,
      maxAcceleration,
    },
  };
}
