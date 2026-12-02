import { resolveTransitionWindow, SUPPORTED_ASPECTS } from '../../runtime/motion.mjs';
import { portable } from '../utils/io.mjs';

export const categories = [
  'acting',
  'framing',
  'style',
  'transition',
  'lyric-timing',
  'lyric-layout',
  'camera',
  'audio',
  'other',
];
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => typeof v === 'string' && !!v.trim();
const sha = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/i.test(v);
const pathOK = (v) => {
  try {
    portable(v);
    return true;
  } catch {
    return false;
  }
};
const nonnegative = (v) => Number.isFinite(v) && v >= 0;
const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1e-3 + 1e-12;
const emptyImpact = () => ({
  scope: 'full',
  affectedShotIds: [],
  recommendedClipSpec: null,
  notesSummary: [],
});
export const invalidReviewPlan = (error) => ({
  schemaValid: false,
  status: 'invalid',
  passed: false,
  errors: [error],
  staleReasons: [],
  notes: [],
  impact: emptyImpact(),
});

// Bound local evidence in authored story time, then return a half-open interval in clip-local seconds.
function planImpact(notes, board, identityMatches) {
  const impact = emptyImpact(),
    touched = new Set();
  const shots = board.shots,
    lyrics = new Map(board.lyrics.map((l) => [l.id, l]));
  let full = !identityMatches || !notes.length;
  for (const n of notes) {
    const { kind, id } = n.target;
    impact.notesSummary.push({
      id: n.id,
      frame: n.frame,
      target: n.target,
      category: n.category,
      text: n.text,
    });
    if (
      kind === 'global' ||
      kind === 'audio' ||
      n.category === 'audio' ||
      /sourceOffsetSec|(?:全片|整片|整首).{0,8}(?:时长|偏移)|(?:total|project|whole (?:clip|film)) duration|source (?:audio )?offset/i.test(
        n.text,
      )
    )
      full = true;
    if (kind === 'shot') touched.add(id);
    if (kind === 'transition') {
      const from = shots.findIndex(
        (s, i) => i + 1 < shots.length && `${s.id}->${shots[i + 1].id}` === id,
      );
      if (from >= 0) {
        touched.add(shots[from].id);
        touched.add(shots[from + 1].id);
      }
    }
    if (kind === 'lyric') {
      const l = lyrics.get(id);
      for (const s of shots)
        if (s.lyricIds?.includes(id) || (l && s.startSec < l.endSec && s.endSec > l.startSec))
          touched.add(s.id);
    }
  }
  impact.affectedShotIds = shots.filter((s) => touched.has(s.id)).map((s) => s.id);
  if (full || !touched.size) return impact;
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < shots.length; i++) {
    if (!touched.has(shots[i].id)) continue;
    const windows = [
      shots[i],
      resolveTransitionWindow(shots[i - 1], shots[i]),
      resolveTransitionWindow(shots[i], shots[i + 1]),
    ].filter(Boolean);
    for (const w of windows) {
      lo = Math.min(lo, w.startSec);
      hi = Math.max(hi, w.endSec);
    }
  }
  // Include the interpolation spans crossing either edge, without adding entire unrelated shots.
  const keys = board.cameraKeys.map((k) => k.t),
    { startSec, endSec } = board.range;
  lo = keys.filter((k) => k <= lo).at(-1) ?? lo;
  hi = keys.find((k) => k >= hi) ?? hi;
  const fps = board.fps ?? 30,
    duration = endSec - startSec;
  const first = Math.max(0, Math.floor((lo - startSec) * fps + 1e-9));
  const end = Math.min(Math.round(duration * fps), Math.ceil((hi - startSec) * fps - 1e-9));
  if (end > first && (first || end < Math.round(duration * fps))) {
    impact.scope = 'clip';
    impact.recommendedClipSpec = `${+(first / fps).toFixed(6)}:${+Math.min(end / fps, duration).toFixed(6)}`;
  }
  return impact;
}

export function validateReviewPlan(plan, context, board) {
  if (!obj(plan)) return invalidReviewPlan('Expected a review-plan.v1 object');
  const errors = [],
    staleReasons = [];
  const check = (ok, key) => {
    if (!ok) errors.push(`Invalid ${key}`);
  };
  const match = (actual, expected, key) => {
    if (actual !== expected) staleReasons.push(`${key} differs from current project`);
  };
  check(plan.schemaVersion === 1, 'schemaVersion');
  check(
    text(plan.createdAt) &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(plan.createdAt) &&
      Number.isFinite(Date.parse(plan.createdAt)),
    'createdAt (ISO timestamp)',
  );
  const p = plan.project ?? {},
    a = plan.authored ?? {},
    range = a.range ?? {};
  for (const k of ['storyboardFile', 'audioPath']) check(pathOK(p[k]), `project.${k}`);
  for (const k of ['storyboardSha256', 'audioSha256']) check(sha(p[k]), `project.${k}`);
  check(p.beatsSha256 === null || sha(p.beatsSha256), 'project.beatsSha256');
  check(
    p.customSceneModule === null
      ? p.customSceneSha256 === null
      : pathOK(p.customSceneModule) && sha(p.customSceneSha256),
    'project.customSceneModule/customSceneSha256',
  );
  check(SUPPORTED_ASPECTS.includes(a.aspect), 'authored.aspect');
  check(Number.isInteger(a.fps) && a.fps >= 12 && a.fps <= 60, 'authored.fps');
  check(
    nonnegative(range.startSec) && Number.isFinite(range.endSec) && range.endSec > range.startSec,
    'authored.range',
  );
  check(nonnegative(a.sourceOffsetSec), 'authored.sourceOffsetSec');
  check(Number.isSafeInteger(a.totalFrames) && a.totalFrames > 0, 'authored.totalFrames');
  if (plan.proxy != null)
    check(
      obj(plan.proxy) &&
        text(plan.proxy.path) &&
        sha(plan.proxy.sha256) &&
        Number.isSafeInteger(plan.proxy.startFrame) &&
        plan.proxy.startFrame >= 0,
      'proxy',
    );
  for (const k of Object.keys(context.project)) match(p[k], context.project[k], `project.${k}`);
  for (const k of ['aspect', 'fps', 'sourceOffsetSec', 'totalFrames'])
    match(a[k], context.authored[k], `authored.${k}`);
  for (const k of ['startSec', 'endSec'])
    match(range[k], context.authored.range[k], `authored.range.${k}`);
  check(Array.isArray(plan.notes), 'notes');
  const notes = Array.isArray(plan.notes) ? plan.notes : [];
  const seen = new Set(),
    shots = board.shots,
    lyricIds = new Set(board.lyrics.map((l) => l.id));
  for (const [i, n] of notes.entries()) {
    const key = `notes[${i}]`;
    if (!obj(n)) {
      check(false, key);
      continue;
    }
    check(text(n.id) && !seen.has(n.id), `${key}.id (non-empty, unique)`);
    seen.add(n.id);
    check(Number.isSafeInteger(n.frame) && n.frame >= 0 && n.frame < a.totalFrames, `${key}.frame`);
    const clip = n.frame / a.fps;
    check(near(n.clipSec, clip), `${key}.clipSec`);
    check(near(n.storySec, range.startSec + clip), `${key}.storySec`);
    check(near(n.sourceAudioSec, a.sourceOffsetSec + clip), `${key}.sourceAudioSec`);
    check(categories.includes(n.category), `${key}.category`);
    check(text(n.text) && [...n.text.trim()].length <= 2000, `${key}.text`);
    const { kind, id, fromShotId, toShotId } = n.target ?? {};
    const targetOK =
      kind === 'shot'
        ? shots.some((s) => s.id === id)
        : kind === 'lyric'
          ? lyricIds.has(id)
          : kind === 'transition'
            ? shots.some(
                (s, j) =>
                  j + 1 < shots.length &&
                  id === `${s.id}->${shots[j + 1].id}` &&
                  (fromShotId === undefined || fromShotId === s.id) &&
                  (toShotId === undefined || toShotId === shots[j + 1].id),
              )
            : kind === 'audio'
              ? ['master', 'foley'].includes(id)
              : kind === 'global' && id === 'project';
    check(targetOK, `${key}.target (expected existing target or adjacent transition)`);
  }
  const status = errors.length ? 'invalid' : staleReasons.length ? 'stale' : 'valid';
  return {
    schemaValid: !errors.length,
    status,
    passed: status === 'valid',
    errors,
    staleReasons,
    notes,
    impact: errors.length ? emptyImpact() : planImpact(notes, board, status === 'valid'),
  };
}
