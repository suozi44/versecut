// Explicit optional integration job, NOT a skipped portion of the zero-npm suite.
// npm install the matching Remotion v4 packages in HOST; no dependency is added to the skill.
import path from 'node:path';
import { checkStyleFrames } from './showcase-pixels.mjs';
import { loadProject } from '../../skills/versecut/core/render/project.mjs';
import { writeJson } from '../../skills/versecut/core/utils/io.mjs';
import assert from 'node:assert/strict';
import { makeFixture, cli } from './fixture.mjs';
import { ffmpeg, run, probe, assert709 } from '../../skills/versecut/core/utils/media.mjs';
import { lintRhythm } from '../../skills/versecut/core/gates/rhythm-lint.mjs';
import { remotionHost } from '../../skills/versecut/core/render/remotion.mjs';
import { sourceStamp } from './acceptance-inputs.mjs';
const stamp = await sourceStamp();
const host = process.argv[2];
if (!host || !remotionHost(host).available)
  throw new Error('Pass the directory containing an installed matching Remotion v4 host');
const p = await makeFixture({ base: host, stage: false });
try {
  p.board.style.styleId = 'ink-vermilion';
  Object.assign(p.board.shots[0], {
    styleId: 'pixel-cinema',
    transitionOut: { type: 'shadow-curtain', durSec: 0.5, align: 'start' },
  });
  p.board.shots[1].styleId = 'shadow-puppet';
  await writeJson(path.join(p.projectRoot, 'storyboard.v3.json'), p.board);
  const out = path.join(p.projectRoot, 'remotion-master.mp4');
  const r = await run(
    process.execPath,
    [
      cli,
      'render',
      '--project',
      p.projectRoot,
      '--engine',
      'remotion',
      '--workers',
      '1',
      '--out',
      out,
      '--json',
    ],
    { cwd: p.projectRoot, timeout: 240000 },
  );
  const report = JSON.parse(r.stdout);
  assert.equal(report.engine, 'remotion');
  assert.equal(report.compositionId, 'VersecutMv');
  assert.equal(report.frames, 24);
  assert.equal(report.sound.offset.status, 'measured');
  assert.ok(Math.abs(report.sound.offset.offsetSec) <= 1 / 8000);
  const info = await probe(out);
  assert709(info.video, 24);
  assert.equal(info.video.width, 1920);
  assert.equal(info.audio.codec_name, 'aac');
  const rhythm = await lintRhythm(out);
  assert.equal(rhythm.passed, true, JSON.stringify(rhythm));
  const cdp = path.join(p.projectRoot, 'cdp-picture.mp4');
  await run(
    process.execPath,
    [cli, 'render', '--project', p.projectRoot, '--engine', 'cdp', '--picture-only', '--out', cdp, '--json'],
    { timeout: 240000 },
  );
  const { stderr } = await ffmpeg(['-i', out, '-i', cdp, '-lavfi', '[0:v][1:v]psnr', '-f', 'null', '-']);
  const psnrDb = Number(
    stderr.match(/average:([\d.]+)/)?.[1] ?? (stderr.includes('average:inf') ? 999 : NaN),
  );
  assert.ok(psnrDb >= 30, `Remotion/CDP PSNR = ${psnrDb}dB`);
  console.log(
    JSON.stringify({
      sourceStamp: stamp,
      psnrDb,
      version: remotionHost(host).versions.remotion,
      composition: report.compositionId,
      frames: report.frames,
      color: [info.video.color_space, info.video.color_transfer, info.video.color_primaries],
      audio: info.audio.codec_name,
      deltaLu: report.sound.deltaLu,
      offsetSec: report.sound.offset.offsetSec,
      styleWitnesses: await checkStyleFrames(await loadProject(p), out),
      rhythm,
    }),
  );
  if (process.argv.includes('--keep')) console.error('Private temporary movie:', out);
} finally {
  if (!process.argv.includes('--keep')) await p.cleanup();
}
