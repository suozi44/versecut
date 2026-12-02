import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { shaBytes } from '../skills/versecut/core/utils/io.mjs';
import { projectReviewContext } from '../skills/versecut/core/render/project.mjs';
import { route, readSkillContract } from './router.mjs';

const read = async (url) => JSON.parse(await readFile(url, 'utf8'));
const { cases, schemaVersion } = await read(new URL('./cases/skill-evals.v1.json', import.meta.url));
assert.equal(schemaVersion, 1);
assert.ok(cases.length >= 14);
assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
const contract = readSkillContract();
// Verify real checked-in identities, but do not need a browser, FFmpeg, model, API key or network.
const root = new URL('../skills/versecut/showcase/rainy-window-song/', import.meta.url);
const bytes = await readFile(new URL('storyboard.v3.json', root)),
  bb = await readFile(new URL('beat-events.v3.json', root));
const board = JSON.parse(bytes),
  beats = JSON.parse(bb);
assert.equal(shaBytes(await readFile(new URL(board.audio.path, root))), board.audio.sha256);
const context = await projectReviewContext({
  board,
  beats,
  storyboardSha256: shaBytes(bytes),
  beatsSha256: shaBytes(bb),
  fps: board.fps,
  duration: board.range.endSec - board.range.startSec,
});
let passed = 0;
for (const { id, request, env, expect } of cases) {
  try {
    const input = { ...env };
    if (env.fixture) {
      assert.ok(['valid', 'stale'].includes(env.fixture));
      Object.assign(input, {
        context,
        board,
        plan: await read(new URL(`./fixtures/${env.fixture}/review-plan.v1.json`, import.meta.url)),
      });
    }
    const actual = route(request, input, contract);
    for (const k of ['triggered', 'mode', 'stopPoints']) assert.deepEqual(actual[k], expect[k], k);
    if (actual.commands.includes('versecut review --video master.mp4')) {
      const ordered = [
        'doctor',
        'validate',
        'render --project DIR --out master.mp4',
        'camera,sync,layout,rhythm',
        'review --video master.mp4',
      ];
      const positions = ordered.map((fragment) => actual.commands.findIndex((c) => c.includes(fragment)));
      assert.ok(
        positions.every((pos, i) => pos >= 0 && (!i || pos > positions[i - 1])),
        'final QA command order',
      );
    }
    for (const k of ['mustActions', 'mustNotActions'])
      for (const action of expect[k] ?? []) assert.ok(actual[k].includes(action), `${k}: ${action}`);
    for (const c of expect.commandsContain ?? [])
      assert.ok(
        actual.commands.some((v) => v.includes(c)),
        `missing command: ${c}`,
      );
    for (const c of expect.commandsExclude ?? [])
      assert.ok(
        actual.commands.every((v) => !v.includes(c)),
        `forbidden command: ${c}`,
      );
    if (actual.mode === 'reject') assert.deepEqual(actual.commands, []);
    console.log(`PASS ${id}`);
    passed++;
  } catch (e) {
    console.error(`FAIL ${id}: ${e.message}`);
  }
}
console.log(`${passed}/${cases.length} offline routing contracts; live host recall not measured.`);
if (passed !== cases.length) process.exitCode = 1;
