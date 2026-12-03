// Assemble release sign-off only from this checkout's independently generated evidence.
// node tests/v3/release-receipt.mjs [EVIDENCE_DIRECTORY]
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readJsonSafe, shaFile, writeJson } from '../../skills/versecut/core/utils/io.mjs';
import { sourceStamp } from './acceptance-inputs.mjs';
const repo = fileURLToPath(new URL('../../', import.meta.url));
const archive = '9c2a5440c5ae070f8a78d8da834baca10e170b6d';
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', windowsHide: true }).trim();
export async function publishReceipt(dir) {
  const get = (file) => readJsonSafe(path.join(dir, file));
  const [show, windows, remotion, stamp] = await Promise.all([
    get('versecut-showcase-acceptance.json'), get('versecut-windows-matrix.json'), get('versecut-remotion-check.json'), sourceStamp(),
  ]);
  assert.ok(show.passed && show.mode === 'full' && show.movies.length === 2 && show.review.nativePixelsVerified);
  assert.equal(show.sourceStamp, stamp, 'The shipped stage/board/tests changed after showcase verification');
  assert.deepEqual(windows.map((w) => w.node), ['18.20.8','20.19.5','24.16.0']);
  for (const w of windows) {
    assert.ok(w.platform === 'win32' && w.exitCode === 0 && w.pass > 0 && w.pass === w.tests && !w.fail && !w.skipped && !w.cancelled && !w.todo);
    assert.equal(w.sourceStamp, stamp, `Repeat npm test for Node ${w.node} on the current inputs`);
    assert.equal(await shaFile(path.join(dir, w.log)), w.logSha256);
  }
  assert.equal(remotion.sourceStamp, stamp, 'Optional Remotion has not verified the current stage');
  assert.equal(remotion.composition, 'VersecutMv'); assert.ok(remotion.rhythm.passed && remotion.styleWitnesses.length === 3);
  assert.ok(remotion.styleWitnesses.some((w) => w.transition === 'shadow-curtain' && w.compositeVsUncoveredRgbMae > 1));
  const scan = JSON.parse(execFileSync(process.execPath, [path.join(repo, 'tests/v3/audit-release.mjs'), archive], { cwd: repo, encoding: 'utf8', windowsHide: true }));
  assert.ok(scan.passed && scan.archive === archive && !scan.issues.length);
  await writeJson(path.join(dir, 'versecut-release-scan.json'), scan);
  const media = [];
  for (const movie of show.movies) {
    const gates = await get(movie.gates), sidecar = await get(movie.video + '.json');
    assert.equal(await shaFile(path.join(dir, movie.video)), movie.sha256);
    assert.equal(sidecar.videoSha256, movie.sha256); assert.equal(gates.videoSha256, movie.sha256);
    if (movie.alias) assert.equal(await shaFile(path.join(dir, movie.alias)), movie.sha256);
    const checks = Object.fromEntries(Object.entries(gates.checks).map(([k,v]) => [k,v.passed]));
    assert.deepEqual(checks, { camera: true, sync: true, layout: true, rhythm: true });
    assert.equal(movie.frames, 1380); assert.equal(movie.witnesses.length, 21);
    assert.deepEqual(movie.checks, gates.checks);
    assert.equal(gates.checks.sync.stats.measuredOffsetSec, movie.offset.offsetSec);
    media.push({ video: movie.video, ...(movie.alias ? { byteIdenticalAlias: movie.alias } : {}), aspect: movie.aspect,
      seconds: movie.duration, dimensions: movie.dimensions, fps: movie.fps, frames: movie.frames, sha256: movie.sha256,
      videoCodec: 'h264', audioCodec: 'aac', sampleRate: 48000, channels: 2, color: movie.color, render: movie.render, frameTiming: movie.frameTiming,
      gates: checks, aacOffset: movie.offset, deltaLu: movie.deltaLu, punches: gates.checks.camera.stats.punches,
      longestCameraStillSec: gates.checks.camera.stats.longestStillSec, longestLowMotionSec: gates.checks.rhythm.longestStillSec,
      rhythmIssues: gates.checks.rhythm.issues.length, layoutIssues: gates.checks.layout.issues.length,
      layoutSamples: gates.checks.layout.stats, styleWitnesses: movie.witnesses, gateReport: movie.gates });
  }
  const handle = path.join(repo, 'skills/versecut/showcase/rainy-window-song');
  const board = await readJsonSafe(path.join(handle, 'storyboard.v3.json'));
  assert.equal(show.analysis.audioSha256, await shaFile(path.join(handle, board.audio.path)));
  assert.equal(show.gallery.items.length, 11);
  assert.equal(show.review.evidence.length, 21);
  const gallery = path.join(dir, show.gallery.directory), review = path.join(dir, show.review.directory);
  assert.equal(await shaFile(path.join(gallery, show.gallery.wall)), show.gallery.wallSha256);
  for (const item of show.gallery.items) {
    assert.equal(await shaFile(path.join(gallery, item.full)), item.sha256);
    assert.equal(await shaFile(path.join(gallery, item.square)), item.squareSha256);
  }
  assert.equal(show.review.sourceSha256, show.movies[0].sha256);
  assert.equal(await shaFile(path.join(review, show.review.proxy)), show.review.proxySha256);
  for (const sheet of show.review.contactSheets) assert.equal(await shaFile(path.join(review, sheet.file)), sheet.sha256);
  for (const e of show.review.evidence) assert.equal(await shaFile(path.join(review, e.file)), e.pngSha256);
  const receipt = { passed: true, project: 'versecut', showcaseVersion: '5.0', packageVersion: (await readJsonSafe(path.join(repo,'package.json'))).version,
    storyboardSchemaVersion: 3, verifiedAtUtc: new Date().toISOString(), sourceStamp: stamp, branch: git('branch','--show-current'),
    archive: { ref: archive, commit: git('rev-parse','--verify',`${archive}^{commit}`) }, analysis: show.analysis,
    shots: board.shots.map(({ id, startSec, endSec, styleId, transitionOut }) => ({ id, startSec, endSec, styleId, transitionOut })),
    media, review: show.review, gallery: show.gallery, windows, optionalRemotion: remotion, distributionScan: scan };
  await writeJson(path.join(dir, 'versecut-release-acceptance.json'), receipt);
  return receipt;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const dir = path.resolve(process.argv[2] ?? path.join(repo, 'work/v3-showcase-out'));
  await publishReceipt(dir);
  console.log('Release receipt verified: versecut-release-acceptance.json');
}
