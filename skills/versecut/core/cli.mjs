#!/usr/bin/env node
import path from 'node:path';
import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  invariant,
  readJsonSafe,
  writeJson,
  exists,
  projectFile,
  assertPublic,
  safeError,
  shaFile,
  protectOutput,
} from './utils/io.mjs';
import { doctor } from './utils/doctor.mjs';
import { initProject } from './utils/init.mjs';
import { createAlignment } from './audio/alignment/index.mjs';
import { applyAlignment } from './audio/alignment/apply.mjs';
import { importLyrics } from './audio/lyrics-parser.mjs';
import { extractBeatEvents } from './audio/beat-events.mjs';
import { beatClick } from './audio/beat-click.mjs';
import { mixAudio } from './audio/foley-mixer.mjs';
import { mixPicture, pictureRange } from './audio/mux-master.mjs';
import { measureAudioOffset } from './audio/loudness-offset.mjs';
import { validateStoryboard, clipDuration } from './schema/validate-storyboard.mjs';
import { validateReviewPlan, invalidReviewPlan } from './schema/review-plan.v1.mjs';
import {
  boardForAspect,
  loadProject,
  projectReviewContext,
  startStageServer,
  skillDefault,
} from './render/project.mjs';
import { renderStills, renderVideo } from './render/chunk-renderer.mjs';
import { exportEditKit } from './export/edit-kit.mjs';
import { renderRemotion } from './render/remotion.mjs';
import { buildGallery } from './render/gallery-builder.mjs';
import { lintCamera } from './gates/camera-lint.mjs';
import { lintSync } from './gates/sync-lint.mjs';
import { runLayoutLint } from './gates/layout-lint.mjs';
import { lintRhythm } from './gates/rhythm-lint.mjs';
import { prepareReview, parseTime } from './gates/review-prep.mjs';

const help = {
  preview:
    '[--project DIR] [--storyboard FILE --beats FILE] [--aspect ASPECT --style ID --guides] — interactive read-only loopback session; Ctrl-C to stop',
  'review-plan':
    '[--project DIR] --input FILE [--out FILE] — validate reviewer notes; 0 valid, 1 stale, 2 invalid',
  doctor: '[--compare previous.json] [--out doctor.json] — required and optional capability evidence',
  init: '[--project DIR] [--audio SONG --lyrics LRC|SRT|VTT|JSON] [--start SEC --duration SEC --fps N --aspect 16:9|9:16|1:1|4:5 --style ID --title TEXT] — create an editable vocal-first draft',
  align:
    '--audio FILE [--lyrics FILE] --from TIMINGS [--provider NAME --provider-version VER --time-base source-audio-seconds|clip-local-seconds --source-offset SEC --duration SEC --out alignment.v1.json] | --apply --project DIR --input alignment.v1.json [--confirm --out report.json] — preflight exits 1 without confirmation',
  lyrics:
    '--input LRC|SRT|VTT|JSON [--duration SOURCE_END_SEC] [--out lyrics.v3.json] — preserve explicit word timings and metadata',
  analyze:
    '[--project DIR | --audio SONG] [--source-offset SEC --duration SEC --bpm N] [--out FILE] — bind SHA/interval; observations never filled from grid',
  'beat-click':
    '[--grid] [--out check.wav|check.mp3] — original song plus observed transients (grid only by explicit request)',
  validate: '[--project DIR] [--storyboard FILE --beats FILE] — verify schema, actual audio and binding',
  stills: '[--frames 0,15,30] [--out-dir DIR] [--aspect 9:16 --style ID] — native stage PNGs',
  render:
    '[--out FILE] [--workers N --chunk-frames N --cache-dir DIR --cache-max-gb GB --force-unlock --verify-frames --short-side PX --crf N] [--clip [START:END]] [--stills [0,15]] [--foley | --picture-only] [--no-subtitles] [--engine cdp|remotion --export-only --out-dir DIR] — checked, resumable movie; preview 540p',
  export:
    '--project DIR --format edit-kit --out-dir DIR [--clip START:END --aspect ASPECT --foley --workers N --short-side PX --cache-dir DIR] — clean picture, dry WAV, optional stem, SRT and shot sheet',
  mix: '[--foley] [--out master.wav | --video picture.mp4 --out final.mp4] — original clip, opt-in organic foley with vocal-band protection',
  lint: '[--only camera,sync,layout,rhythm] [--video FILE] [--aspects 16:9,9:16 --every SEC] [--strict] [--out report.json] — no video: camera/sync/layout only; AAC not proven',
  review:
    '--video FILE [--every SEC --srt FILE --around TIME,TIME --out-dir DIR] — ≤7MB audible proxy, contact sheets, native evidence',
  gallery:
    '[--frame N] [--out-dir DIR] — 11 full-resolution stills, square crops, comparison PNG and offline HTML',
};
// The safe, machine-callable subset of CLI modes. Adapters may narrow path access,
// but do not own command names, flags, fixed modes or argument schemas.
const str = { type: 'string', minLength: 1 },
  numArg = { type: 'number' };
const local = (access) => ({ ...str, access });
const project = local('directory'),
  file = local('file');
function descriptor(mode, command, description, properties, required = [], fixed = {}) {
  return { name: 'versecut_' + mode, command, description, properties, required, fixed };
}
export const commandDescriptors = [
  descriptor('doctor', 'doctor', 'Inspect local Node, media tools, browser and fonts.', { project }),
  descriptor('validate', 'validate', 'Verify the storyboard, beats and actual source audio.', { project }),
  descriptor(
    'review_plan_check',
    'review-plan',
    'Check review notes and their source identities.',
    { project, input: file },
    ['input'],
  ),
  descriptor(
    'align_normalize',
    'align',
    'Write a new alignment.v1.json without applying it to the storyboard.',
    {
      project,
      audio: file,
      from: file,
      lyrics: file,
      provider: str,
      'provider-version': str,
      'time-base': { ...str, enum: ['source-audio-seconds', 'clip-local-seconds'] },
      'source-offset': numArg,
      duration: numArg,
    },
    ['audio', 'from'],
  ),
  descriptor(
    'lint_preflight',
    'lint',
    'Run camera, sync and layout gates; include encoded-video checks when video is supplied.',
    { project, video: file },
  ),
  descriptor(
    'export_edit_kit',
    'export',
    'Export a clean edit-kit to a new workspace directory.',
    {
      project,
      'out-dir': local('new-directory'),
      clip: str,
      aspect: { ...str, enum: ['16:9', '9:16', '1:1', '4:5'] },
      foley: { type: 'boolean' },
      workers: { type: 'integer', minimum: 1, maximum: 16 },
      'short-side': { type: 'integer', minimum: 2, maximum: 4320 },
    },
    ['out-dir'],
    { format: 'edit-kit' },
  ),
];
const globalOptions =
  'All commands: --help, --json. Project commands: --project DIR, --storyboard FILE, --beats FILE, --skill-root DIR. Input/output flags resolve from the working directory; default artifacts live in the project.';
const bool = new Set([
  'apply',
  'confirm',
  'help',
  'json',
  'foley',
  'guides',
  'grid',
  'export-only',
  'picture-only',
  'no-subtitles',
  'force-unlock',
  'verify-frames',
  'strict',
]);
const optional = new Set(['clip', 'stills']);
const known = new Set([
  ...bool,
  ...optional,
  ...'format from provider provider-version time-base project storyboard beats skill-root out out-dir input audio lyrics title start source-offset duration fps aspect style compare bpm frames workers chunk-frames cache-dir cache-max-gb short-side crf engine only video aspects every srt around frame'.split(
    ' ',
  ),
]);
function parse(args) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const raw = args[i];
    invariant(raw.startsWith('--'), 'Expected a named --option');
    const eq = raw.indexOf('='),
      key = raw.slice(2, eq < 0 ? undefined : eq),
      k = { dir: 'project', in: 'input', offset: 'source-offset' }[key] ?? key;
    invariant(known.has(k), `Unknown option --${k}`);
    if (bool.has(k)) {
      invariant(eq < 0, `--${k} is a flag`);
      opts[k] = true;
    } else if (eq >= 0) opts[k] = raw.slice(eq + 1);
    else if (optional.has(k) && (!args[i + 1] || args[i + 1].startsWith('--'))) opts[k] = true;
    else {
      invariant(args[i + 1] && !args[i + 1].startsWith('--'), `--${k} requires a value`);
      opts[k] = args[++i];
    }
  }
  return opts;
}
const num = (o, k) => {
  if (o[k] == null) return undefined;
  const n = Number(o[k]);
  invariant(String(o[k]).trim() && Number.isFinite(n), `--${k} must be numeric`);
  return n;
};
const csv = (v) =>
  v == null
    ? undefined
    : String(v)
        .split(',')
        .map((s) => s.trim());
async function loadReviewProject(opts) {
  const root = opts.projectRoot ?? '.';
  const withBeats = !!opts.beatsPath || existsSync(path.join(root, 'beat-events.v3.json'));
  return loadProject({ ...opts, withBeats });
}
export async function startPreviewSession(opts = {}) {
  const p = await loadReviewProject(opts),
    server = await startStageServer(p);
  try {
    return {
      base: server.base,
      previewUrl: server.previewUrl(opts),
      reviewContextUrl: new URL('/project/review-context.v1.json', server.base).href,
      authored: server.context.authored,
      project: server.context.project,
      close: server.close,
    };
  } catch (e) {
    await server.close();
    throw e;
  }
}
export async function execute(args) {
  const [cmd, ...rest] = args;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help' || cmd === '--json')
    return { usage: 'versecut COMMAND [options]', commands: Object.keys(help), options: globalOptions };
  invariant(Object.hasOwn(help, cmd), `Unknown command: ${cmd}`);
  if (rest.includes('--help') || rest.includes('-h'))
    return { usage: `versecut ${cmd} ${help[cmd]}`, options: globalOptions };
  const o = parse(rest),
    root = path.resolve(o.project ?? (o.storyboard ? path.dirname(o.storyboard) : '.')),
    out = (name) => o.out ?? path.join(root, name);
  const common = {
    projectRoot: root,
    skillRoot: o['skill-root'] ?? skillDefault,
    storyboardPath: o.storyboard,
    beatsPath: o.beats,
    aspect: o.aspect,
    styleId: o.style,
    outDir: o['out-dir'],
    out: o.out,
    workers: num(o, 'workers'),
    foley: o.foley,
  };
  const resultFile = async (r) => {
    if (o.out) {
      await protectOutput(o.out, [
        o.compare,
        o.storyboard ?? path.join(root, 'storyboard.v3.json'),
        o.beats ?? path.join(root, 'beat-events.v3.json'),
        o.audio,
        o.video,
      ]);
      await writeJson(o.out, r);
    }
    return r;
  };
  if (cmd === 'preview') {
    const { close, ...info } = await startPreviewSession({ ...common, guides: o.guides });
    try {
      assertPublic(info);
    } catch (e) {
      await close();
      throw e;
    }
    const stop = () => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      close().catch(() => {
        process.exitCode = 2;
      });
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    return info;
  }
  if (cmd === 'review-plan') {
    const p = await loadReviewProject(common);
    if (o.out)
      await protectOutput(o.out, [
        o.input,
        p.audio,
        p.board.customSceneModule && (await projectFile(root, p.board.customSceneModule)),
      ]);
    let result;
    try {
      invariant(o.input, '--input required');
      result = validateReviewPlan(await readJsonSafe(o.input), await projectReviewContext(p), p.board);
    } catch (e) {
      result = invalidReviewPlan(safeError(e));
    }
    return resultFile(result);
  }
  if (cmd === 'doctor') return resultFile(await doctor({ ...common, compare: o.compare }));
  if (cmd === 'init')
    return initProject({
      ...common,
      audio: o.audio,
      lyrics: o.lyrics,
      title: o.title,
      fps: num(o, 'fps'),
      start: num(o, 'start'),
      duration: num(o, 'duration'),
    });
  if (cmd === 'align') {
    if (o.apply) {
      invariant(o.project && o.input, '--apply requires --project and --input');
      return applyAlignment({ projectRoot: root, input: o.input, confirm: !!o.confirm, out: o.out });
    }
    invariant(!o.confirm, '--confirm requires --apply');
    return createAlignment({
      projectRoot: root,
      audio: o.audio,
      lyrics: o.lyrics,
      from: o.from,
      provider: o.provider,
      providerVersion: o['provider-version'],
      timeBase: o['time-base'],
      sourceOffsetSec: num(o, 'source-offset'),
      duration: num(o, 'duration'),
      out: out('alignment.v1.json'),
    });
  }
  if (cmd === 'lyrics') {
    invariant(o.input || o.lyrics, '--input required');
    await protectOutput(out('lyrics.v3.json'), [o.input || o.lyrics]);
    const doc = await importLyrics(o.input || o.lyrics, { durationSec: num(o, 'duration') });
    await writeJson(out('lyrics.v3.json'), doc);
    return {
      file: path.basename(out('lyrics.v3.json')),
      lines: doc.lyrics.length,
      wordTimed: doc.lyrics.filter((l) => l.words?.length).length,
    };
  }
  if (cmd === 'analyze') {
    const bp = o.storyboard ?? path.join(root, 'storyboard.v3.json'),
      s = (await exists(bp)) ? await readJsonSafe(bp) : null;
    const audio = o.audio ?? (s && (await projectFile(root, s.audio.path)));
    invariant(audio, '--audio or project storyboard required');
    const sourceOffsetSec = num(o, 'source-offset') ?? num(o, 'start') ?? s?.audio?.sourceOffsetSec ?? 0,
      duration = num(o, 'duration') ?? (s && clipDuration(s)) ?? undefined;
    if (s) {
      invariant(
        Math.abs(sourceOffsetSec - s.audio.sourceOffsetSec) < 1e-6 &&
          Math.abs(duration - clipDuration(s)) < 1e-6,
        'Requested analysis interval does not match storyboard',
      );
      invariant(
        s.audio.sha256 && (await shaFile(audio)) === s.audio.sha256,
        'Actual source file SHA-256 mismatch',
      );
    }
    await protectOutput(out('beat-events.v3.json'), [audio, bp]);
    const b = await extractBeatEvents({
      audio,
      sourceOffsetSec,
      clipDurationSec: duration,
      bpm: num(o, 'bpm'),
      expectedSha256: s?.audio.sha256,
    });
    await writeJson(out('beat-events.v3.json'), b);
    return {
      file: path.basename(out('beat-events.v3.json')),
      audioSha256: b.audioSha256,
      sourceOffsetSec,
      clipDurationSec: b.clipDurationSec,
      observed: b.observed.onsets.length,
      bpm: b.theoreticalGrid.bpm,
    };
  }
  if (cmd === 'review') {
    invariant(o.video, '--video required');
    return prepareReview({
      video: o.video,
      outDir: o['out-dir'] ?? path.join(root, 'review'),
      every: num(o, 'every'),
      srt: o.srt,
      around: csv(o.around) ?? [],
    });
  }
  if (cmd === 'export') {
    invariant(o.format === 'edit-kit' && common.outDir, '--format edit-kit and --out-dir required');
    invariant(o.clip !== true, 'Use --clip START:END');
    return exportEditKit({
      ...common,
      clip: o.clip,
      shortSide: num(o, 'short-side'),
      cacheDir: o['cache-dir'],
    });
  }
  if (cmd === 'render' && !o.stills) {
    const engine = o.engine ?? 'cdp';
    invariant(['remotion', 'cdp'].includes(engine), 'Unknown render engine');
    if (engine === 'remotion') {
      for (const k of [
        'clip',
        'picture-only',
        'no-subtitles',
        'short-side',
        'cache-dir',
        'chunk-frames',
        'force-unlock',
        'verify-frames',
        'cache-max-gb',
        ...(o['export-only'] ? ['out', 'workers', 'crf'] : ['out-dir']),
      ])
        invariant(o[k] === undefined, `--${k} unsupported with Remotion`);
      return renderRemotion({ ...common, crf: num(o, 'crf'), exportOnly: o['export-only'] });
    }
    invariant(!o['export-only'], '--export-only requires --engine remotion');
    return renderVideo({
      ...common,
      pictureOnly: o['picture-only'],
      noSubtitles: o['no-subtitles'],
      clip: o.clip,
      shortSide: num(o, 'short-side'),
      crf: num(o, 'crf'),
      cacheDir: o['cache-dir'],
      forceUnlock: o['force-unlock'],
      verifyFrames: o['verify-frames'],
      cacheMaxGb: num(o, 'cache-max-gb'),
      chunkFrames: num(o, 'chunk-frames'),
    });
  }
  if (cmd === 'stills' || (cmd === 'render' && o.stills))
    return renderStills({
      ...common,
      noSubtitles: o['no-subtitles'],
      frames: csv(o.frames ?? (o.stills === true ? undefined : o.stills))?.map(Number),
    });
  if (cmd === 'gallery') return buildGallery({ ...common, frame: num(o, 'frame') });
  if (
    cmd === 'beat-click' &&
    o.audio &&
    !(await exists(o.storyboard ?? path.join(root, 'storyboard.v3.json')))
  ) {
    const beats = await readJsonSafe(o.beats ?? path.join(root, 'beat-events.v3.json'));
    const binding = {
      audio: {
        sha256: await shaFile(o.audio),
        sourceOffsetSec: num(o, 'source-offset') ?? beats.sourceOffsetSec,
      },
      range: { startSec: 0, endSec: num(o, 'duration') ?? beats.clipDurationSec },
    };
    return beatClick({
      audio: o.audio,
      storyboard: binding,
      beats,
      out: out('beat-click.wav'),
      grid: o.grid,
    });
  }
  const p = await loadProject(common);
  if (o.audio)
    invariant((await shaFile(o.audio)) === p.board.audio.sha256, 'Explicit audio SHA-256 mismatch');
  if (cmd === 'validate') return resultFile(validateStoryboard(p.board, p.beats));
  if (cmd === 'beat-click')
    return beatClick({
      storyboard: p.board,
      beats: p.beats,
      audio: p.audio,
      out: out('beat-click.wav'),
      grid: o.grid,
    });
  if (cmd === 'mix' && o.video)
    return mixPicture({ project: p, video: o.video, out: out('final.mp4'), foley: o.foley });
  if (cmd === 'mix')
    return mixAudio({
      audio: p.audio,
      out: out('mix.wav'),
      sourceOffsetSec: p.board.audio.sourceOffsetSec,
      duration: p.duration,
      rangeStart: p.board.range.startSec,
      projectRoot: root,
      events: p.board.optionalFoley,
      enabled: o.foley,
    });
  if (cmd === 'lint') {
    const gates = csv(o.only) ?? ['camera', 'sync', 'layout', ...(o.video ? ['rhythm'] : [])];
    invariant(
      gates.every((k) => ['camera', 'sync', 'layout', 'rhythm'].includes(k)),
      'Unknown lint gate',
    );
    const checks = {};
    if (gates.includes('camera')) {
      const aspects = [...new Set([p.board.aspect, ...(csv(o.aspects) ?? [])])];
      const results = Object.fromEntries(aspects.map((a) => [a, lintCamera(boardForAspect(p.board, a))]));
      checks.camera = {
        ...results[p.board.aspect],
        passed: Object.values(results).every((r) => r.passed),
        aspects: results,
      };
    }
    if (gates.includes('sync')) {
      const part = o.video ? await pictureRange(p, o.video) : null;
      const offset = part
        ? await measureAudioOffset(p.audio, o.video, {
            sourceOffsetSec: part.start,
            duration: part.duration,
          })
        : undefined;
      checks.sync = lintSync(p.board, p.beats, { offset });
    }
    if (gates.includes('layout'))
      checks.layout = await runLayoutLint({ ...common, aspects: csv(o.aspects), every: num(o, 'every') });
    if (gates.includes('rhythm')) {
      invariant(o.video, 'Rhythm lint requires --video');
      const part = await pictureRange(p, o.video),
        shift = part.local;
      checks.rhythm = await lintRhythm(o.video, {
        allowBlack: (p.board.intentionalBlack ?? []).map((r) => ({
          startSec: r.startSec - shift,
          endSec: r.endSec - shift,
        })),
      });
    }
    return resultFile({ passed: Object.values(checks).every((c) => c.passed), checks });
  }
}
if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url
) {
  const args = process.argv.slice(2),
    json = args.includes('--json');
  try {
    const value = assertPublic(await execute(args));
    const unproven =
      value.passed !== false &&
      args.includes('--strict') &&
      (value.checks?.sync?.stats.measuredOffsetSec === null ||
        value.sound?.offset?.status === 'unmeasurable');
    if (unproven) Object.assign(value, { passed: false, unproven: 'AAC offset' });
    process.stdout.write(
      (json
        ? JSON.stringify(value)
        : value.usage
          ? [value.usage, value.commands?.join(' · '), value.options].filter(Boolean).join('\n')
          : JSON.stringify(value, null, 2)) + '\n',
    );
    if (value.status === 'invalid') process.exitCode = 2;
    else if (unproven) process.exitCode = 3;
    else if (value.passed === false || value.requiresConfirmation === true) process.exitCode = 1;
  } catch (e) {
    const message = safeError(e);
    process.stderr.write(`versecut: ${message}\n`);
    const planError = args[0] === 'review-plan';
    if (json)
      process.stdout.write(
        JSON.stringify(planError ? invalidReviewPlan(message) : { passed: false, error: message }) + '\n',
      );
    process.exitCode = planError ? 2 : (e.exitCode ?? 2);
  }
}
