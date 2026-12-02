import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { skill, cli, makeFixture } from './fixture.mjs';
import { startPreviewSession } from '../../skills/versecut/core/cli.mjs';
import {
  boardForAspect,
  loadProject,
  projectReviewContext,
  startStageServer,
} from '../../skills/versecut/core/render/project.mjs';
import { openBrowser, openStageBrowser } from '../../skills/versecut/core/render/browser.mjs';
import { validateReviewPlan } from '../../skills/versecut/core/schema/review-plan.v1.mjs';
import { shaFile, writeJson } from '../../skills/versecut/core/utils/io.mjs';
const demo = path.join(skill, 'showcase', 'rainy-window-song');
const sample = async () =>
  JSON.parse(
    await fs.readFile(new URL('../../evals/fixtures/valid/review-plan.v1.json', import.meta.url)),
  );
function checkCLI(project, args, expected) {
  const r = spawnSync(process.execPath, [cli, 'review-plan', '--project', project, ...args, '--json'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.equal(r.status, expected, `${r.stderr} ${r.stdout}`);
  const report = JSON.parse(r.stdout);
  assert.equal(report.status, ['valid', 'stale', 'invalid'][expected]);
  assert.equal(report.passed, expected === 0);
  return report;
}
async function until(fn, label, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  do {
    try {
      if (await fn()) return;
    } catch (e) {
      last = e;
    }
    await sleep(50);
  } while (Date.now() < deadline);
  assert.fail(`${label}: ${last?.message ?? 'timed out'}`);
}
async function openReview(browser, url, mode) {
  await browser.navigate(url);
  await until(async () => {
    const state = await browser.evaluate(
      '({href:location.href, state:window.__MV_REVIEW__?.getState(), mounted:!!document.querySelector("[data-review-root]")})',
    );
    return (
      state.href === url &&
      state.mounted &&
      state.state?.mode === mode &&
      (mode !== 'project' || state.state.canExport)
    );
  }, `expected ${mode} review state`);
}

test('CI runs the offline skill contract without the browser, network or media tools', () => {
  const runner = fileURLToPath(new URL('../../evals/run.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [runner], {
    encoding: 'utf8',
    windowsHide: true,
    env: {
      ...process.env,
      PATH: '',
      HTTP_PROXY: 'http://127.0.0.1:1',
      HTTPS_PROXY: 'http://127.0.0.1:1',
    },
  });
  assert.equal(result.status, 0, `${result.stderr} ${result.stdout}`);
  assert.match(result.stdout, /offline routing contracts; live host recall not measured/);
});

test('validator: exact identities, target kinds, three clocks, impact, and malformed plans', async () => {
  const p = await loadProject({ projectRoot: demo }),
    ctx = await projectReviewContext(p),
    original = await sample();
  const run = (fn) => {
    const plan = structuredClone(original);
    fn?.(plan, plan.notes[0]);
    return validateReviewPlan(plan, ctx, p.board);
  };
  assert.deepEqual(run().impact.affectedShotIds, ['S4']);
  assert.equal(run().impact.recommendedClipSpec, '11.1:17.5');
  for (const kind of ['audio', 'global'])
    assert.equal(
      run((_, n) => {
        n.target = { kind, id: kind === 'audio' ? 'foley' : 'project' };
      }).impact.scope,
      'full',
    );
  assert.deepEqual(
    run((_, n) => {
      n.target = { kind: 'lyric', id: 'L1' };
    }).impact.affectedShotIds,
    ['S1', 'S2'],
  );
  assert.deepEqual(
    run((_, n) => {
      n.target = { kind: 'transition', id: 'S3->S4' };
    }).impact.affectedShotIds,
    ['S3', 'S4'],
  );
  for (const mutate of [
    (p) => {
      p.authored.aspect = '9:16';
    },
    (p) => {
      p.project.audioSha256 = '0'.repeat(64);
    },
    (p) => {
      p.project.beatsSha256 = null;
    },
  ]) {
    const r = run(mutate);
    assert.equal(r.status, 'stale');
    assert.ok(r.staleReasons.length);
    assert.equal(r.passed, false);
    assert.deepEqual(r.notes, original.notes);
    assert.equal(r.impact.recommendedClipSpec, null);
  }
  for (const mutate of [
    (p) => {
      p.notes = [null];
    },
    (p, n) => {
      n.frame = p.authored.totalFrames;
    },
    (_, n) => {
      n.sourceAudioSec += 0.002;
    },
    (_, n) => {
      n.category = 'typo';
    },
    (_, n) => {
      n.text = ' ';
    },
    (_, n) => {
      n.text = 'x'.repeat(2001);
    },
    (_, n) => {
      n.target = { kind: 'transition', id: 'S2->S4' };
    },
    (_, n) => {
      n.target = { kind: 'transition', id: 'S3->S4', toShotId: 'S2' };
    },
    (_, n) => {
      n.target = { kind: 'lyric', id: 'missing' };
    },
    (p) => {
      p.proxy = { path: 'proxy.mp4', sha256: 'wrong', startFrame: -1 };
    },
  ]) {
    const r = run(mutate);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.length);
    assert.equal(r.schemaValid, false);
  }
});

test('loopback preview uses verified snapshots, optional beats and encoded audio; reports cannot replace inputs', async (t) => {
  const f = await makeFixture({ stage: false });
  t.after(f.cleanup);
  const sb = path.join(f.projectRoot, 'alternate.json'),
    custom = 'custom-scenes/example.mjs';
  await fs.mkdir(path.join(f.projectRoot, 'custom-scenes'));
  await fs.writeFile(path.join(f.projectRoot, custom), 'export default {};');
  await writeJson(sb, { ...f.board, customSceneModule: custom });
  await fs.unlink(path.join(f.projectRoot, 'beat-events.v3.json'));
  const session = await startPreviewSession({
    ...f,
    storyboardPath: sb,
    aspect: '9:16',
    styleId: 'ink-vermilion',
    guides: true,
  });
  t.after(session.close);
  const q = new URL(session.previewUrl).searchParams,
    url = session.reviewContextUrl;
  assert.equal(q.get('storyboard'), '/project/storyboard.v3.json');
  assert.equal(q.get('render'), null);
  assert.equal(q.get('beats'), null);
  assert.equal(q.get('guides'), '1');
  assert.equal(q.get('aspect'), '9:16');
  assert.equal(q.get('style'), 'ink-vermilion');
  assert.equal((await fetch(new URL(q.get('audio'), session.base))).status, 200);
  const ctx = await (await fetch(url)).json();
  assert.equal(ctx.authored.aspect, '16:9');
  assert.deepEqual(ctx.project, session.project);
  assert.equal(ctx.project.storyboardSha256, await shaFile(sb));
  assert.equal(ctx.project.storyboardFile, 'alternate.json');
  assert.equal(ctx.project.beatsSha256, null);
  assert.equal(ctx.project.customSceneSha256, await shaFile(path.join(f.projectRoot, custom)));
  assert.equal((await fetch(url, { method: 'HEAD' })).headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
  assert.equal((await fetch(url, { headers: { Origin: 'https://example.invalid' } })).status, 403);
  const input = path.join(f.parent, 'malformed.json');
  await fs.writeFile(input, '{');
  checkCLI(f.projectRoot, ['--input', input], 2);
  checkCLI(f.projectRoot, [], 2);
  checkCLI(f.projectRoot, ['--input', input, '--out', f.audio], 2);
  assert.equal(await shaFile(f.audio), ctx.project.audioSha256);
});

for (const aspect of ['16:9', '9:16'])
  test(`real Chromium ${aspect}: annotate, download and validate actual project frames`, async (t) => {
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-notes-'));
    t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
    let projectRoot, frame;
    if (aspect === '16:9') {
      projectRoot = path.join(temp, 'showcase');
      await fs.cp(demo, projectRoot, {
        recursive: true,
        filter: (src) => path.basename(src) !== '.mv-cache',
      });
      frame = 120;
    } else {
      const f = await makeFixture({ stage: false });
      t.after(f.cleanup);
      projectRoot = f.projectRoot;
      await writeJson(path.join(projectRoot, 'storyboard.v3.json'), boardForAspect(f.board, aspect));
      frame = 5;
    }
    const p = await loadProject({ projectRoot }),
      s = await startStageServer(p);
    t.after(s.close);
    const b = await openBrowser({ width: 1280, height: 900 });
    t.after(b.close);
    await openReview(b, s.previewUrl(), 'project');
    await b.evaluate(
      `(()=>{const e=document.querySelector('#timeline-track'),r=e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+r.width*${frame / (p.duration * p.fps)}}));})()`,
    );
    await until(() => b.evaluate(`__MV_API__.getLayoutAudit().frame===${frame}`), 'timeline seek');
    const needle = `<script>&"'`,
      kinds = ['shot', 'lyric', 'transition'];
    for (const [i, kind] of kinds.entries()) {
      const category = ['acting', 'lyric-layout', 'transition'][i];
      await b.evaluate(
        `(()=>{ const q=(s)=>document.querySelector(s);q('[data-review-target-btn="${kind}"]').click(); const cat=q('[data-review-category]');cat.value='${category}';cat.dispatchEvent(new Event('change',{bubbles:true}));const input=q('[data-review-note-input]');input.value=${JSON.stringify(needle + kind)};input.dispatchEvent(new Event('input',{bubbles:true}));q('[data-review-add-btn]').click();})()`,
      );
    }
    const plan = await b.evaluate('__MV_REVIEW__.exportPlan()');
    assert.equal(plan.authored.aspect, aspect);
    assert.equal(plan.notes.length, 3);
    assert.deepEqual(
      plan.notes.map((n) => n.target.kind),
      kinds,
    );
    for (const n of plan.notes) {
      assert.equal(n.frame, frame);
      for (const [v, base] of [
        [n.clipSec, 0],
        [n.storySec, p.board.range.startSec],
        [n.sourceAudioSec, p.board.audio.sourceOffsetSec],
      ])
        assert.ok(Math.abs(v - (base + frame / p.fps)) <= 0.001);
      assert.equal(n.text, needle + n.target.kind);
    }
    assert.equal(await b.evaluate(`document.querySelectorAll('[data-review-note-item]').length`), 3);
    assert.equal(await b.evaluate(`!!document.querySelector('[data-review-note-item] script')`), false);
    assert.ok(
      await b.evaluate(
        `document.querySelector('[data-review-note-item]').textContent.includes(${JSON.stringify(needle)})`,
      ),
    );
    const downloads = path.join(temp, 'downloads');
    await fs.mkdir(downloads);
    await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await b.evaluate(`document.querySelector('[data-review-export-btn]').click()`);
    let file, download;
    await until(async () => {
      const found = (await fs.readdir(downloads)).find((n) => n.endsWith('.json'));
      if (!found) return false;
      file = path.join(downloads, found);
      download = JSON.parse(await fs.readFile(file));
      return true;
    }, 'downloaded JSON');
    assert.deepEqual(download.notes, plan.notes);
    assert.deepEqual(download.project, plan.project);
    const out = path.join(temp, 'impact.json');
    const accepted = checkCLI(projectRoot, ['--input', file, '--out', out], 0);
    assert.deepEqual(JSON.parse(await fs.readFile(out)), accepted);
    // A comparison aspect on the plan is not an authored aspect. Human-readable stale reasons survive.
    const mutated = path.join(temp, 'changed-plan.json');
    await writeJson(mutated, {
      ...plan,
      authored: { ...plan.authored, aspect: aspect === '9:16' ? '16:9' : '9:16' },
    });
    assert.match(checkCLI(projectRoot, ['--input', mutated], 1).staleReasons.join(), /authored\.aspect/);
    const bad = structuredClone(plan);
    bad.notes[0].frame = plan.authored.totalFrames;
    await writeJson(mutated, bad);
    checkCLI(projectRoot, ['--input', mutated], 2);
    bad.notes[0] = {
      ...plan.notes[0],
      target: {
        kind: 'transition',
        id: `${p.board.shots[0].id}->${p.board.shots.at(aspect === '16:9' ? 2 : 0).id}`,
      },
    };
    await writeJson(mutated, bad);
    checkCLI(projectRoot, ['--input', mutated], 2);
    await writeJson(p.storyboardPath, { ...p.board, title: p.board.title + ' revised' });
    assert.match(checkCLI(projectRoot, ['--input', file], 1).staleReasons.join(), /storyboardSha256/);
    const missing = new URL(s.previewUrl());
    missing.searchParams.set('storyboard', '/project/missing.json');
    await openReview(b, missing.href, 'error');
    const state = await b.evaluate('__MV_REVIEW__.getState()');
    assert.equal(state.canExport, false);
    assert.ok(state.loadErrors.length);
    assert.ok(
      await b.evaluate(
        `document.querySelector('[data-review-error-banner]').getBoundingClientRect().height>0 && document.querySelector('[data-review-export-btn]').disabled`,
      ),
    );
    await assert.rejects(b.evaluate('__MV_REVIEW__.exportPlan()'));
  });

test('interactive trust boundaries: synthetic view, read-only imports, bad JSON, demo and missing audio', async (t) => {
  const p = await loadProject({ projectRoot: demo }),
    server = await startStageServer(p);
  t.after(server.close);
  const b = await openBrowser({ width: 1280, height: 900 });
  t.after(b.close);
  const url = server.previewUrl({ aspect: '9:16', styleId: 'ink-vermilion' });
  await openReview(b, url, 'project');
  assert.equal(await b.evaluate('__MV_REVIEW__.getState().viewState.isSyntheticView'), true);
  assert.equal(await b.evaluate('__MV_REVIEW__.exportPlan().authored.aspect'), '16:9');
  assert.match(await b.evaluate('__MV_REVIEW__.buildAgentBrief()'), /review-plan .*--input/);
  const assertBlocked = async (label) => {
    await until(
      () =>
        b.evaluate(
          `!__MV_REVIEW__.getState().canExport && document.querySelector('[data-review-export-btn]').disabled`,
        ),
      label,
    );
    await assert.rejects(b.evaluate('__MV_REVIEW__.exportPlan()'));
  };
  for (const [label, mutate] of [
    [
      'stale aspect',
      (plan) => {
        plan.authored.aspect = '9:16';
      },
    ],
    [
      'out-of-range frame',
      (plan) => {
        plan.notes[0].frame = plan.authored.totalFrames;
      },
    ],
    [
      'non-adjacent transition',
      (plan) => {
        plan.notes[0].target = { kind: 'transition', id: 'S1->S3' };
      },
    ],
  ]) {
    const plan = await sample();
    mutate(plan);
    await b.evaluate(`(()=>{try{__MV_REVIEW__.importPlan(${JSON.stringify(plan)});}catch{} })()`);
    await assertBlocked(label);
    if (label === 'stale aspect')
      assert.equal(await b.evaluate('__MV_REVIEW__.getState().notes.length'), 1);
    await b.evaluate(`__MV_REVIEW__.importPlan(${JSON.stringify(await sample())})`);
    await until(
      () => b.evaluate('__MV_REVIEW__.getState().canExport'),
      'recover by importing a valid plan',
    );
  }
  await b.evaluate(
    `(()=>{const dt=new DataTransfer();dt.items.add(new File(['{'],'broken.json',{type:'application/json'}));const input=document.querySelector('[data-review-root] input[type=file]');input.files=dt.files;input.dispatchEvent(new Event('change'));})()`,
  );
  await assertBlocked('malformed JSON file');
  const badAudio = new URL(server.previewUrl());
  badAudio.searchParams.set('audio', '/project/missing.wav');
  await b.navigate(badAudio.href);
  await until(
    () =>
      b.evaluate(
        `location.href===${JSON.stringify(badAudio.href)} && !!window.__MV_REVIEW__?.getState().audioError`,
      ),
    'missing audio must be reported',
  );
  await assertBlocked('missing audio');
  await openReview(b, new URL('/skill/runtime/preview.html', server.base).href, 'demo');
  await assertBlocked('demo');
});

test('render=1 capture equals isolated native stage at the same frame', async (t) => {
  const p = await loadProject({ projectRoot: demo }),
    server = await startStageServer(p);
  t.after(server.close);
  const stage = await openStageBrowser({ url: server.url(), aspect: p.board.aspect, fps: p.fps });
  t.after(stage.close);
  await stage.seek(120);
  const production = await stage.still();
  assert.ok(
    await stage.evaluate(
      `window.__MV_REVIEW__===undefined && document.querySelector('[data-review-root]')===null && !performance.getEntriesByType('resource').some(r=>r.name.includes('/review-ui.mjs'))`,
    ),
  );
  // Strip the surrounding application, mount the native stage from scratch and compare actual Chromium pixels.
  await stage.evaluate(
    `(async()=>{const rootEl=document.createElement('div');document.body.replaceChildren(rootEl);const {mountMvStage}=await import('./stage-shell.mjs'),{styleRegistry}=await import('../styles/index.mjs');const get=async s=>(await fetch(s)).json();const api=mountMvStage({rootEl,storyboard:await get('/project/storyboard.v3.json'),beats:await get('/project/beat-events.v3.json'),styleRegistry,renderMode:true});await api.ready();await api.seekToFrame(120);})()`,
  );
  assert.deepEqual(await stage.still(), production);
});
