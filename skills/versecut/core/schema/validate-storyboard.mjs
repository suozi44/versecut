import {
  CAMERA_LIMITS as C,
  CAMERA_MOTION_TYPES,
  TRANSITION_LIMITS as T,
  SUPPORTED_ASPECTS,
  resolveTransitionWindow,
} from '../../runtime/motion.mjs';
import { planLyricLines } from '../../runtime/lyrics-layer.mjs';
import { invariant, assertPublic, portable, projectFile, shaFile } from '../utils/io.mjs';
import { probe } from '../utils/media.mjs';
import { checkWords } from '../audio/lyrics-parser.mjs';
export const STYLE_IDS = Object.freeze([
  'editorial-paper',
  'starlight-noir',
  'papercraft-diorama',
  'ink-vermilion',
  'risograph-zine',
  'pixel-cinema',
  'collage-stopmotion',
  'ukiyoe-woodblock',
  'rubber-hose-film',
  'one-line-kinetic',
  'shadow-puppet',
]);
export const TRANSITION_TYPES = Object.freeze([
  'cut',
  'dissolve',
  'mist',
  'light-leak',
  'snow-gust',
  'pixel-mosaic',
  'paper-tear',
  'ink-sweep',
  'watercolor-bloom',
  'shadow-curtain',
  'popup-fold',
  'riso-roller',
  'iris-wipe',
  'baren-wipe',
]);
const text = (x) => typeof x === 'string' && !!x.trim(),
  obj = (x) => x && typeof x === 'object' && !Array.isArray(x),
  finite = Number.isFinite;
const hash = (x) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x),
  eps = 1e-6;
export const clipDuration = (s) => s.range.endSec - s.range.startSec;
export function assertBinding(s, b) {
  invariant(
    b?.schemaVersion === 3 && hash(b.audioSha256) && b.audioSha256 === s.audio.sha256,
    'beat-events audioSha256 mismatch',
  );
  invariant(
    finite(b.sourceOffsetSec) && Math.abs(b.sourceOffsetSec - s.audio.sourceOffsetSec) <= eps,
    'beat-events sourceOffsetSec mismatch',
  );
  const dur = clipDuration(s);
  invariant(
    finite(b.clipDurationSec) && Math.abs(b.clipDurationSec - dur) <= eps,
    'beat-events clipDurationSec mismatch',
  );
  invariant(
    obj(b.observed) && obj(b.theoreticalGrid),
    'beat-events requires separate observed and theoreticalGrid',
  );
  for (const key of [
    'downbeats',
    'quietAccents',
    'dropHits',
    'climaxKicks',
    ...['strongOnsets', 'trackedBeats'].filter((k) => k in b.observed),
  ]) {
    const a = b.observed[key];
    invariant(
      Array.isArray(a) && a.every((v, i) => finite(v) && v >= 0 && v < dur && (i === 0 || v > a[i - 1])),
      `Invalid observed.${key}`,
    );
  }
  invariant(
    Array.isArray(b.observed.lowBandDropouts) &&
      b.observed.lowBandDropouts.every(
        (d) =>
          obj(d) &&
          finite(d.startSec) &&
          finite(d.endSec) &&
          d.startSec >= 0 &&
          d.endSec > d.startSec &&
          d.endSec <= dur + eps &&
          finite(d.recoverySec) &&
          d.recoverySec >= d.endSec - eps &&
          d.recoverySec < dur,
      ),
    'Invalid observed.lowBandDropouts',
  );
  if (b.timeBase !== undefined) invariant(b.timeBase === 'clip-local-seconds', 'Unknown beat time base');
  if (b.observed.onsets !== undefined)
    invariant(
      Array.isArray(b.observed.onsets) &&
        b.observed.onsets.every(
          (e, i) =>
            obj(e) &&
            finite(e.tSec) &&
            e.tSec >= 0 &&
            e.tSec < dur &&
            (i === 0 || e.tSec > b.observed.onsets[i - 1].tSec),
        ),
      'Invalid observed.onsets',
    );
  invariant(
    (b.theoreticalGrid.bpm === null || (finite(b.theoreticalGrid.bpm) && b.theoreticalGrid.bpm > 0)) &&
      Array.isArray(b.theoreticalGrid.beats) &&
      b.theoreticalGrid.beats.every(
        (t, i) => finite(t) && t >= 0 && t < dur && (i === 0 || t > b.theoreticalGrid.beats[i - 1]),
      ),
    'Invalid theoreticalGrid',
  );
  return b;
}
export function validateStoryboard(s, b) {
  assertPublic(s);
  invariant(s?.schemaVersion === 3 && text(s.title), 'Expected v3 storyboard with title');
  invariant(SUPPORTED_ASPECTS.includes(s.aspect), 'Unsupported aspect');
  invariant(Number.isInteger(s.fps ?? 30) && (s.fps ?? 30) >= 12 && (s.fps ?? 30) <= 60, 'Invalid fps');
  const lo = s.range?.startSec,
    hi = s.range?.endSec;
  invariant(
    finite(lo) && lo >= 0 && finite(hi) && hi - lo >= 0.5,
    'Invalid storyboard range (minimum 0.5s stage span)',
  );
  const a = s.audio;
  invariant(
    obj(a) &&
      hash(a.sha256) &&
      finite(a.durationSec) &&
      a.durationSec > 0 &&
      finite(a.sourceOffsetSec) &&
      a.sourceOffsetSec >= 0 &&
      a.sourceOffsetSec + (hi - lo) <= a.durationSec + 0.001,
    'Invalid audio hash/duration/source range',
  );
  portable(a.path);
  if (s.customSceneModule !== undefined) {
    portable(s.customSceneModule);
    const norm = s.customSceneModule.replaceAll('\\', '/');
    invariant(
      /^(?:assets|custom-scenes)\/.+\.mjs$/.test(norm),
      'customSceneModule must be a portable .mjs path under assets/ or custom-scenes/',
    );
  }
  invariant(
    obj(s.style) &&
      ['adopt', 'adapt', 'bypass'].includes(s.style.decision) &&
      STYLE_IDS.includes(s.style.styleId) &&
      obj(s.style.overrides),
    'Invalid style decision/styleId/overrides',
  );
  function timed(rows, name) {
    invariant(
      Array.isArray(rows) && rows.length,
      `${name} required (vocal lyrics and narrative shots are mandatory)`,
    );
    let prev = lo;
    const ids = new Set();
    for (const row of rows) {
      invariant(obj(row) && text(row.id) && !ids.has(row.id), `Duplicate or invalid ${name} ID`);
      ids.add(row.id);
      invariant(
        finite(row.startSec) &&
          finite(row.endSec) &&
          row.startSec >= prev - eps &&
          row.endSec > row.startSec &&
          row.endSec <= hi + eps,
        `${name}.${row.id}: overlaps or outside range`,
      );
      prev = row.endSec;
    }
    return ids;
  }
  const ids = timed(s.lyrics, 'lyrics');
  timed(s.shots, 'shots');
  for (const l of s.lyrics) {
    invariant(
      text(l.text) &&
        text(l.plainMeaning) &&
        text(l.emotion) &&
        ['l1', 'turn', 'hero', 'poem'].includes(l.tier),
      `Lyric ${l.id} needs text, plainMeaning, emotion and tier`,
    );
    invariant(
      l.allowSceneSplit === undefined || typeof l.allowSceneSplit === 'boolean',
      'allowSceneSplit must be boolean',
    );
    const plan = planLyricLines(l.text, { aspect: s.aspect, tier: l.tier });
    invariant(plan.fits, `Lyric ${l.id} does not fit ${s.aspect}: ${plan.reason}`);
    checkWords(l);
  }
  const covered = new Set();
  let edge = lo;
  for (const [ix, sh] of s.shots.entries()) {
    invariant(Math.abs(sh.startSec - edge) <= eps, 'Uncovered gap in shot timeline');
    edge = sh.endSec;
    invariant(sh.styleId === undefined || STYLE_IDS.includes(sh.styleId), `Shot ${sh.id}: invalid styleId`);
    invariant(sh.customScene === undefined || text(sh.customScene), `Shot ${sh.id}: invalid customScene`);
    invariant(
      Array.isArray(sh.lyricIds) &&
        sh.lyricIds.length &&
        new Set(sh.lyricIds).size === sh.lyricIds.length &&
        sh.lyricIds.every((id) => ids.has(id)),
      `Shot ${sh.id}: unknown/empty lyricIds`,
    );
    invariant(
      ['wide', 'medium', 'closeup', 'detail'].includes(sh.framing) &&
        text(sh.sceneType) &&
        ['cold', 'warm', 'climax', 'dusk'].includes(sh.paletteMood),
      `Shot ${sh.id}: invalid framing/sceneType/paletteMood`,
    );
    invariant(
      text(sh.hero?.subject) &&
        text(sh.hero?.action) &&
        Array.isArray(sh.hero.props) &&
        sh.hero.props.every(text),
      `Shot ${sh.id}: visible subject, action and props[] required without subtitles`,
    );
    for (const l of s.lyrics.filter((l) => l.startSec < sh.endSec - eps && l.endSec > sh.startSec + eps)) {
      invariant(sh.lyricIds.includes(l.id), `Shot ${sh.id} missing active lyric ${l.id}`);
      covered.add(l.id);
      invariant(
        l.allowSceneSplit || !(sh.startSec > l.startSec + eps && sh.startSec < l.endSec - eps),
        `Scene split not allowed for ${l.id}`,
      );
    }
    if (sh.actions !== undefined)
      invariant(
        Array.isArray(sh.actions) &&
          sh.actions.every(
            (a) =>
              obj(a) &&
              finite(a.atSec) &&
              a.atSec >= sh.startSec &&
              a.atSec < sh.endSec &&
              (!a.lyricId || sh.lyricIds.includes(a.lyricId)),
          ),
        'Invalid shot action cue',
      );
    // null explicitly means this shot has no observed beat anchor (e.g. a quiet coda).
    if (sh.beatAnchorSec != null)
      invariant(
        finite(sh.beatAnchorSec) && sh.beatAnchorSec >= sh.startSec && sh.beatAnchorSec < sh.endSec,
        'beatAnchorSec outside shot',
      );
    if (sh.transitionOut !== undefined) {
      invariant(
        obj(sh.transitionOut) &&
          TRANSITION_TYPES.includes(sh.transitionOut.type) &&
          finite(sh.transitionOut.durSec) &&
          sh.transitionOut.durSec >= 0 &&
          (sh.transitionOut.align === undefined || T.alignments.includes(sh.transitionOut.align)),
        `Shot ${sh.id}: invalid transitionOut`,
      );
      if (sh.transitionOut.type !== 'cut') {
        const next = s.shots[ix + 1],
          tr = sh.transitionOut;
        invariant(next, `Shot ${sh.id}: last transition must be cut`);
        const win = resolveTransitionWindow(sh, next);
        invariant(
          win &&
            tr.durSec >= T.minDurSec &&
            tr.durSec <= Math.min(T.maxDurSec, (next.endSec - next.startSec) * T.maxNextShotRatio) + eps,
          `Shot ${sh.id}: invalid transition duration`,
        );
      }
    }
  }
  invariant(Math.abs(edge - hi) <= eps && covered.size === ids.size, 'Shots do not cover range / vocals');
  invariant(
    Array.isArray(s.cameraKeys) && Array.isArray(s.optionalFoley),
    'cameraKeys[] and optionalFoley[] required',
  );
  for (const [i, k] of s.cameraKeys.entries())
    invariant(
      obj(k) && finite(k.t) && k.t >= lo && k.t <= hi && (i === 0 || k.t > s.cameraKeys[i - 1].t),
      'Camera times must be ordered in storyboard range',
    );
  for (const k of s.cameraKeys) {
    for (const p of ['x', 'y', 'z', 'punchAmp', 'punchDur'])
      invariant(k[p] === undefined || finite(k[p]), `Invalid camera ${p}`);
    for (const p of ['type', 'motionType'])
      invariant(k[p] === undefined || CAMERA_MOTION_TYPES.includes(k[p]), `Invalid camera ${p}`);
    invariant(k.z === undefined || (k.z >= C.minZ && k.z <= C.maxLodZ), 'Camera z out of range');
    invariant(
      k.punchAmp === undefined || (k.punchAmp >= 0 && k.punchAmp <= C.maxPunchAmp),
      'Invalid punchAmp',
    );
    invariant(
      k.punchDur === undefined || (k.punchDur >= C.minPunchDur && k.punchDur <= C.maxPunchDur),
      'Invalid punchDur',
    );
  }
  let prevBlack = 0;
  invariant(
    s.intentionalBlack === undefined || Array.isArray(s.intentionalBlack),
    'Invalid intentionalBlack',
  );
  for (const b of s.intentionalBlack ?? []) {
    invariant(
      finite(b?.startSec) &&
        finite(b?.endSec) &&
        b.startSec >= prevBlack &&
        b.endSec > b.startSec &&
        b.endSec <= hi - lo,
      'Invalid intentionalBlack interval',
    );
    prevBlack = b.endSec;
  }
  for (const e of s.optionalFoley) {
    invariant(
      obj(e) && finite(e.atSec) && e.atSec >= lo && e.atSec < hi && text(e.kind || e.sample),
      'Invalid optionalFoley cue',
    );
    if (e.sample) portable(e.sample);
  }
  if (b !== undefined && b !== null) assertBinding(s, b);
  return { passed: true, lyrics: s.lyrics.length, shots: s.shots.length, durationSec: hi - lo };
}
export async function verifyAudio(s, root) {
  const file = await projectFile(root, s.audio.path);
  invariant((await shaFile(file)) === s.audio.sha256, 'Actual source file SHA-256 mismatch');
  const info = await probe(file);
  invariant(
    info.audio &&
      Number.isFinite(info.durationSec) &&
      Math.abs(info.durationSec - s.audio.durationSec) <= 0.025,
    'Actual audio stream/duration mismatch',
  );
  return file;
}
