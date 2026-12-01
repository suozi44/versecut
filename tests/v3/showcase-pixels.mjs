import { resolveTransitionWindow } from '../../skills/versecut/runtime/motion.mjs';
// Compare *decoded pixels* with the shipping Chromium stage. Changing #transition-layer's
// visibility at the identical timestamp gives a control unaffected by lyric/camera motion.
import assert from 'node:assert/strict';
import { openStageBrowser } from '../../skills/versecut/core/render/browser.mjs';
import { startStageServer, stageOptions } from '../../skills/versecut/core/render/project.mjs';
import { ffmpeg } from '../../skills/versecut/core/utils/media.mjs';

export function styleWitnesses(board) {
  const fps = board.fps,
    start = board.range.startSec;
  const frame = (t) => Math.round((t - start) * fps);
  return board.shots.flatMap((shot, i) => {
    const tr = board.shots[i - 1]?.transitionOut;
    const win = resolveTransitionWindow(board.shots[i - 1], shot),
      after = resolveTransitionWindow(shot, board.shots[i + 1]);
    const base = { shot: shot.id, styleId: shot.styleId ?? board.style.styleId };
    return [
      ...(win ? [{ ...base, transition: tr.type, frame: frame(win.revealSec) }] : []),
      {
        ...base,
        frame: Math.min(
          Math.ceil((shot.endSec - start) * fps) - 1,
          frame(
            (Math.max(shot.startSec, win?.endSec ?? shot.startSec) +
              Math.min(shot.endSec, after?.startSec ?? shot.endSec)) /
              2,
          ),
        ),
      },
    ];
  });
}

const width = 96,
  height = 54,
  bytes = width * height * 3;
const round = (v) => Number(v.toFixed(3));
const mae = (a, b) => {
  assert.equal(a.length, bytes);
  assert.equal(b.length, bytes);
  let sum = 0;
  for (let i = 0; i < bytes; i++) sum += Math.abs(a[i] - b[i]);
  return sum / bytes;
};
async function pixels(input, filters = []) {
  const pipe = Buffer.isBuffer(input);
  const encode = (mode) =>
    ffmpeg(
      [
        '-loglevel',
        'error',
        '-i',
        pipe ? 'pipe:0' : input,
        '-map',
        '0:v:0',
        '-an',
        '-vf',
        [...filters, `scale=${width}:${height}:flags=area`].join(','),
        ...mode,
        '-pix_fmt',
        'rgb24',
        '-threads',
        '1',
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      pipe ? { input } : {},
    );
  const { stdout } = await encode(['-fps_mode', 'passthrough']).catch((e) => {
    if (!/Unrecognized option 'fps_mode'|Option fps_mode not found/i.test(e.message)) throw e;
    return encode(['-vsync', '0']);
  });
  return stdout;
}
export async function checkStyleFrames(p, video) {
  const refs = styleWitnesses(p.board);
  const raw = await pixels(video, ['select=' + refs.map((r) => `eq(n\\,${r.frame})`).join('+')]);
  assert.equal(raw.length, refs.length * bytes, 'Decoded witness frame count');
  const server = await startStageServer(p);
  try {
    const stage = await openStageBrowser(stageOptions(p, server));
    try {
      for (const [i, r] of refs.entries()) {
        await stage.seek(r.frame);
        assert.equal((await stage.layout()).styleId, r.styleId, `Wrong production style at frame ${r.frame}`);
        const native = await pixels(await stage.still());
        const encoded = raw.subarray(i * bytes, (i + 1) * bytes);
        r.encodedVsStageRgbMae = round(mae(encoded, native));
        assert.ok(
          r.encodedVsStageRgbMae < 6,
          `Wrong encoded style/composite at ${r.frame}: ${JSON.stringify(r)}`,
        );
        if (!r.transition) continue;
        const selector = `document.getElementById('transition-layer')`;
        assert.equal(await stage.evaluate(`getComputedStyle(${selector}).opacity`), '1');
        await stage.evaluate(`${selector}.style.visibility='hidden'`);
        let bare;
        try {
          bare = await pixels(await stage.still());
        } finally {
          await stage.evaluate(`${selector}.style.visibility=''`);
        }
        r.compositeVsUncoveredRgbMae = round(mae(native, bare));
        assert.ok(r.compositeVsUncoveredRgbMae > 1, `No visible ${r.transition} at ${r.frame}`);
        for (const n of [i - 1, i + 1]) {
          const neighbour = raw.subarray(n * bytes, (n + 1) * bytes);
          assert.ok(
            mae(encoded, neighbour) > 1,
            `Transition ${r.frame} duplicates endpoint ${refs[n].frame}`,
          );
        }
      }
    } finally {
      await stage.close();
    }
  } finally {
    await server.close();
  }
  return refs;
}
