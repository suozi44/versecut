import { visibleRevealSec, createWorldCamera, getAspectGeometry } from '../../runtime/motion.mjs';
import { assertBinding } from '../schema/validate-storyboard.mjs';
export function lintSync(board, beats, { offset } = {}) {
  assertBinding(board, beats);
  const fps = board.fps ?? 30,
    errors = [],
    warnings = [],
    start = board.range.startSec;
  const bpm = beats.theoreticalGrid.bpm;
  const vocalTol = Number.isFinite(bpm) && bpm > 0 ? 30 / bpm : 0.25,
    beatTol = Math.max(1 / fps, 0.065),
    drops = beats.observed.dropHits;
  const all = [
    ...new Set(
      ['downbeats', 'dropHits', 'climaxKicks', 'strongOnsets'].flatMap((k) => beats.observed[k] ?? []),
    ),
  ];
  const anchors = [],
    density = (2 * beatTol * all.length) / beats.clipDurationSec;
  if (density > 0.5) warnings.push(`Dense strong-beat coverage: ${density.toFixed(3)}`);
  const near = (t, arr, d) => arr.some((a) => Number.isFinite(a) && Math.abs(t - a) <= d + 1e-6);
  const punches = (board.cameraKeys || [])
    .filter((k) => /^PUNCH$/i.test(k.type || k.motionType || ''))
    .map((k) => k.t - start);
  const reveals = board.shots.map((sh, i) => visibleRevealSec(board.shots[i - 1], sh));
  const moments = reveals.map((t) => t - start);
  const sortedStrong = [...all].sort((a, b) => a - b);
  for (const sh of board.shots) {
    if (sh.actions?.length) warnings.push(`Shot ${sh.id}: actions are creative notes, not runtime evidence`);
    if (sh.beatAnchorSec != null) {
      const t = sh.beatAnchorSec - start;
      const nearestStrongSec = sortedStrong.reduce(
        (best, x) => (best == null || Math.abs(x - t) < Math.abs(best - t) ? x : best),
        null,
      );
      const errorMs = nearestStrongSec == null ? null : Math.abs(nearestStrongSec - t) * 1000;
      anchors.push({ shotId: sh.id, nearestStrongSec, errorMs });
      if (!near(t, all, beatTol))
        errors.push(
          `Unobserved beatAnchorSec in ${sh.id}: nearestStrongSec=${nearestStrongSec}, errorMs=${errorMs}`,
        );
    }
  }
  for (const l of board.lyrics) {
    const events = reveals.filter((_, i) => board.shots[i].lyricIds.includes(l.id));
    if (!near(l.startSec, events, vocalTol))
      errors.push(`Vocal entry ${l.id} has no visible shot reveal within ${vocalTol.toFixed(3)}s`);
  }
  for (const t of punches) if (!near(t, drops, beatTol)) errors.push(`PUNCH ${t}s lacks observed dropHit`);
  // Compare the actual clamped stage pose with its zero-amplitude counterfactual
  // on output frames, not a PUNCH label. Zero and fully clipped punches prove nothing.
  const geom = getAspectGeometry(board.aspect),
    keys = board.cameraKeys ?? [];
  const camera = createWorldCamera(keys, geom),
    neutral = createWorldCamera(
      keys.map((k) => ({ ...k, punchAmp: 0 })),
      geom,
    );
  const punchEvidence = [];
  for (const t of punches) {
    const frame = Math.max(0, Math.ceil(t * fps - 1e-8)),
      local = frame / fps;
    if (local >= beats.clipDurationSec) continue;
    const a = camera.sample(start + local),
      b = neutral.sample(start + local);
    const displacementPx = Math.hypot(
      a.x - b.x,
      a.y - b.y,
      (Math.min(geom.width, geom.height) * (a.z - b.z)) / 2,
    );
    if (displacementPx >= 1) punchEvidence.push({ frame, local, displacementPx });
  }
  for (const t of drops)
    if (!near(t, [...moments, ...punchEvidence.map((p) => p.local)], beatTol))
      errors.push(`Uncovered observed dropHit ${t}s`);
  if (offset) {
    if (offset.status === 'measured') {
      if (!Number.isFinite(offset.offsetSec) || Math.abs(offset.offsetSec) > 1 / fps)
        errors.push('Measured AAC output offset exceeds one frame');
    } else if (
      offset.reason === 'silent reference' ||
      offset.reason === 'short signal' ||
      offset.reason === 'ambiguous periodic signal'
    )
      warnings.push(`Cannot prove AAC offset: ${offset.reason}`);
    else errors.push('AAC offset cannot be verified against source');
  } else warnings.push('No rendered audio supplied; AAC output offset not measured');
  return {
    passed: !errors.length,
    errors,
    warnings,
    stats: {
      observed: all.length,
      anchors,
      density,
      punchEvidence,
      dropHits: drops.length,
      vocalToleranceSec: vocalTol,
      measuredOffsetSec: offset?.offsetSec ?? null,
    },
  };
}
