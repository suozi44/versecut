import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadProject, boardForAspect } from './project.mjs';
import {
  atomicWrite,
  exists,
  invariant,
  writeJson,
  withTempOutput,
  contains,
  shaFile,
  protectOutput,
  preflightOutput,
} from '../utils/io.mjs';
import { findTool, ffmpeg, assert709, probe, colorTags, verifyFrameClock } from '../utils/media.mjs';
import { mixAudio } from '../audio/foley-mixer.mjs';
import { muxVerified } from '../audio/loudness-offset.mjs';
import { REMOTION_COMPOSITION_ID } from '../../runtime/composition-id.mjs';
const packages = ['react', 'react-dom', 'remotion', '@remotion/bundler', '@remotion/renderer'];
export function remotionHost(root) {
  const req = createRequire(path.join(path.resolve(root), 'package.json')),
    versions = {};
  for (const id of packages) {
    try {
      versions[id] = req(id + '/package.json').version;
    } catch {
      versions[id] = null;
    }
  }
  return {
    req,
    versions,
    available:
      packages.every((k) => versions[k]) &&
      versions.remotion === versions['@remotion/bundler'] &&
      versions.remotion === versions['@remotion/renderer'],
  };
}
const entry = `import React from 'react';
import {Composition,registerRoot,staticFile} from 'remotion';
import {MvComposition,REMOTION_COMPOSITION_ID,computeCompositionMetadata} from './runtime/remotion-bridge.jsx';
import source from './composition.json';
const props={...source,audioSrc:staticFile('song.wav')};
const metadata=({props})=>computeCompositionMetadata(props);
function Root(){return <Composition id={REMOTION_COMPOSITION_ID} component={MvComposition} {...metadata({props})} calculateMetadata={metadata} defaultProps={props}/>;}
registerRoot(Root);\n`;
async function exportBundle(p, dir, opts) {
  const bridge = path.join(p.skillRoot, 'runtime', 'remotion-bridge.jsx');
  invariant(await exists(bridge), 'Versecut runtime/remotion-bridge.jsx missing');
  invariant(
    !contains(p.skillRoot, dir) && !contains(dir, p.skillRoot),
    'Export directory must be separate from the skill source',
  );
  await fs.mkdir(dir, { recursive: true });
  invariant(!(await fs.readdir(dir)).length, 'Remotion export directory must be empty');
  for (const name of ['runtime', 'styles'])
    await fs.cp(path.join(p.skillRoot, name), path.join(dir, name), { recursive: true });
  const host = remotionHost(p.root),
    version = host.versions.remotion || '4.0.409',
    props = {
      storyboard: boardForAspect(p.board, opts.aspect ?? p.board.aspect),
      beats: p.beats,
      styleId: opts.styleId ?? null, // null follows the storyboard, including its per-shot styles.
      styleOverrides: p.board.style.overrides,
      aspect: opts.aspect ?? p.board.aspect,
      fps: p.fps,
    };
  await writeJson(path.join(dir, 'composition.json'), props);
  await atomicWrite(path.join(dir, 'entry.jsx'), entry);
  await writeJson(path.join(dir, 'package.json'), {
    name: 'editable-versecut-mv',
    private: true,
    scripts: {
      studio: 'remotion studio entry.jsx',
      render: `remotion render entry.jsx ${REMOTION_COMPOSITION_ID} master.mp4`,
    },
    dependencies: {
      '@remotion/cli': version,
      remotion: version,
      react: host.versions.react || '18.3.1',
      'react-dom': host.versions['react-dom'] || '18.3.1',
    },
  });
  const master = path.join(dir, 'public', 'song.wav');
  await mixAudio({
    audio: p.audio,
    out: master,
    sourceOffsetSec: p.board.audio.sourceOffsetSec,
    duration: p.duration,
    rangeStart: p.board.range.startSec,
    projectRoot: p.root,
    events: p.board.optionalFoley,
    enabled: !!opts.foley,
  });
  return { entry: 'entry.jsx', compositionId: REMOTION_COMPOSITION_ID, audio: 'public/song.wav', props };
}
export async function renderRemotion(opts = {}) {
  const p = await loadProject(opts);
  if (opts.exportOnly) {
    const { props, ...result } = await exportBundle(
      p,
      path.resolve(opts.outDir ?? path.join(p.root, 'remotion-editable')),
      opts,
    );
    return { ...result, editable: true };
  }
  invariant(
    !opts.clip,
    'Remotion clip mode is not supported; use the CDP preview or an explicit storyboard range',
  );
  const out = path.resolve(opts.out ?? path.join(p.root, 'remotion.mp4'));
  invariant(path.extname(out).toLowerCase() === '.mp4', 'Remotion output must be .mp4');
  await protectOutput(out, [
    p.audio,
    opts.storyboardPath ?? path.join(p.root, 'storyboard.v3.json'),
    opts.beatsPath ?? path.join(p.root, 'beat-events.v3.json'),
  ]);
  await preflightOutput(out);
  const host = remotionHost(p.root);
  invariant(
    host.available,
    'Optional Remotion v4 renderer/bundler and matching React packages not installed; use --export-only for a portable editable project',
  );
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-remotion-'));
  try {
    const dir = path.join(temp, 'editable'),
      { entry: entryFile, compositionId, props } = await exportBundle(p, dir, opts);
    const { bundle } = host.req('@remotion/bundler'),
      { selectComposition, renderMedia } = host.req('@remotion/renderer');
    const nodeMods = path.dirname(path.dirname(host.req.resolve('react/package.json')));
    const serveUrl = await bundle({
      entryPoint: path.join(dir, entryFile),
      outDir: path.join(temp, 'bundle'),
      publicDir: path.join(dir, 'public'),
      webpackOverride: (c) => ({
        ...c,
        resolve: { ...c.resolve, modules: [nodeMods, ...(c.resolve?.modules || ['node_modules'])] },
      }),
    });
    const browserExecutable = findTool('browser'),
      inputProps = { ...props, audioSrc: null },
      composition = await selectComposition({ serveUrl, id: compositionId, inputProps, browserExecutable });
    const visual = path.join(temp, 'visual.mp4'),
      tagged = path.join(temp, 'tagged.mp4');
    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      imageFormat: 'png',
      crf: opts.crf ?? 18,
      outputLocation: visual,
      inputProps,
      muted: true,
      concurrency: opts.workers ?? 2,
      browserExecutable,
      colorSpace: 'bt709',
    });
    await ffmpeg(
      [
        '-loglevel',
        'error',
        '-i',
        visual,
        '-an',
        '-c:v',
        'copy',
        '-bsf:v',
        'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
        ...colorTags,
        tagged,
      ],
      { durationSec: p.duration },
    );

    const sound = await withTempOutput(out, async (tmp) => {
      const r = await muxVerified({
        video: tagged,
        audio: path.join(dir, 'public', 'song.wav'),
        out: tmp,
        duration: p.duration,
        reference: p.audio,
        referenceStart: p.board.audio.sourceOffsetSec,
        fps: p.fps,
      });
      assert709((await probe(tmp)).video, composition.durationInFrames);
      await verifyFrameClock(tmp, p.fps, composition.durationInFrames);
      return r;
    });
    const result = {
      schemaVersion: 3,
      videoSha256: await shaFile(out),
      audioSha256: p.board.audio.sha256,
      sourceOffsetSec: p.board.audio.sourceOffsetSec,
      clipDurationSec: p.duration,
      firstFrame: 0,
      fps: p.fps,
      engine: 'remotion',
      compositionId,
      file: path.basename(out),
      frames: composition.durationInFrames,
      sound,
    };
    await writeJson(out + '.json', result);
    return result;
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  }
}
