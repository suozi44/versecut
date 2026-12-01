import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { decodeMono, ffmpeg, sliceArgs, probe } from '../utils/media.mjs';
import { invariant, projectFile, round, withTempOutput, protectOutput } from '../utils/io.mjs';
import { analyzeBgmHarmonyAt, encodeWav } from './dsp.mjs';
import { measureLoudness } from './loudness-offset.mjs';
export const isBannedPlasticSample = (id) =>
  /(?:^|\/)(?:ui(?:\/|[-_])|common\/(?:click|key-press|tap|beep|pop|ping|switch))|(?:switch[-_]tap|switch[-_]click|ui[-_]popup|chime[-_]crystal|ui[-_]message|button[-_]click|mouse[-_]click|notification|(?:^|[\W_])(?:beep|ping)(?:$|[\W_]))/i.test(
    String(id).replaceAll('\\', '/'),
  );
export function tailFade(data, count) {
  const n = Math.min(data.length, Math.max(1, Math.round(count)));
  for (let j = 0; j < n; j++) data[data.length - n + j] *= n === 1 ? 0 : (n - 1 - j) / (n - 1);
  return data;
}
function biquad(data, rate, freq, high) {
  const w = (2 * Math.PI * freq) / rate,
    c = Math.cos(w),
    a = Math.sin(w) / Math.SQRT2,
    den = 1 + a,
    b0 = (high ? 1 + c : 1 - c) / (2 * den),
    b1 = (high ? -2 : 2) * b0,
    a1 = (-2 * c) / den,
    a2 = (1 - a) / den;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return Float32Array.from(data, (x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  });
}
// Two smooth crossovers on the FOLEY BUS ONLY. Preserve the recording and consonants.
export function protectVocalBand(data, rate) {
  const low = biquad(biquad(data, rate, 300, false), rate, 300, false),
    high = biquad(biquad(data, rate, 3500, true), rate, 3500, true);
  return Float32Array.from(data, (x, i) => 0.1 * x + 0.9 * (low[i] + high[i]));
}
const models = {
  page: [0.35, 4, 6],
  paper: [0.35, 4, 6],
  rain: [0.7, 1, 2],
  door: [0.38, 0.28, 14],
  footstep: [0.24, 0.42, 20],
  clock: [0.13, 0.65, 38],
  switch: [0.12, 0.8, 35],
  glass: [0.8, 0.15, 5],
  cloth: [0.48, 3, 8],
  wood: [0.35, 0.35, 15],
};
export function synthOrganic(kind, { rate = 48000, pitchClass = null, seed = 1, durSec } = {}) {
  invariant(
    !isBannedPlasticSample(kind) && Object.hasOwn(models, kind),
    `Unsupported/banned organic foley: ${kind}`,
  );
  const [length, noise, decay] = models[kind],
    dur = durSec ?? length;
  invariant(Number.isFinite(dur) && dur > 0 && dur <= 10, 'Invalid foley duration');
  const data = new Float32Array(Math.ceil(rate * dur)),
    f = pitchClass == null ? 83 : 65.406 * 2 ** (pitchClass / 12);
  let state = seed + 1,
    brown = 0;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const white = (2 * state) / 2 ** 32 - 1,
      t = i / rate;
    brown = 0.84 * brown + 0.16 * white;
    const env = Math.min(1, (i + 1) / (rate * 0.003)) * Math.exp(-decay * t),
      rub =
        kind === 'rain' || kind === 'cloth' || kind === 'page' || kind === 'paper'
          ? 0.65 + 0.35 * Math.sin(2 * Math.PI * (7 * t + 9 * t * t))
          : 1;
    data[i] =
      env *
      rub *
      (noise * (0.5 * brown + 0.16 * white) +
        0.55 * Math.sin(2 * Math.PI * f * t) * Math.exp(-2 * t) +
        0.17 * Math.sin(2 * Math.PI * f * 2.013 * t));
  }
  return tailFade(data, rate * 0.035);
}
export function findAttack(data, rate) {
  let peak = 0;
  for (const x of data) peak = Math.max(peak, Math.abs(x));
  invariant(peak > 0.0001, 'Silent foley sample');
  const threshold = Math.max(0.0001, peak * 0.035);
  return data.findIndex((x) => Math.abs(x) >= threshold) / rate;
}
export function placeCue(bus, input, { rate, atSec, attackAt, gainDb = -23 }) {
  invariant(
    Number.isFinite(atSec) && Number.isFinite(gainDb) && gainDb <= 0 && gainDb >= -90,
    'Invalid foley placement/gain',
  );
  const attack = attackAt ?? findAttack(input, rate);
  invariant(
    Number.isFinite(attack) && attack >= 0 && attack < input.length / rate,
    'attackAt outside sample',
  );
  const index = Math.round(atSec * rate),
    sourceAttack = Math.round(attack * rate),
    gain = 10 ** (gainDb / 20);
  // Trim pre-attack silence; do not offset the picture or the dry source to compensate.
  for (let i = sourceAttack, j = index; i < input.length && j < bus.length; i++, j++)
    if (j >= 0) bus[j] += input[i] * gain;
  return { atSample: index, attackAt: round(sourceAttack / rate), atSec: round(index / rate) };
}
export async function mixAudio({
  audio,
  out,
  sourceOffsetSec = 0,
  duration,
  events = [],
  enabled = false,
  projectRoot = path.dirname(audio),
  rangeStart = 0,
}) {
  await protectOutput(out, [audio]);
  const info = await probe(audio);
  duration ??= info.durationSec - sourceOffsetSec;
  invariant(
    info.audio && duration > 0 && sourceOffsetSec + duration <= info.durationSec + 0.002,
    'Mix range outside source',
  );
  invariant(path.extname(out).toLowerCase() === '.wav', 'Mix master must be .wav (no lossy intermediate)');
  const active = enabled ? events : [],
    rate = 48000,
    placements = [];
  let appliedGain = 1;
  const original = await measureLoudness(audio, { start: sourceOffsetSec, duration });
  const result = await withTempOutput(out, async (tmp) => {
    if (!active.length) {
      if (
        sourceOffsetSec === 0 &&
        Math.abs(duration - info.durationSec) < 1e-6 &&
        path.extname(audio).toLowerCase() === '.wav'
      )
        await fs.copyFile(audio, tmp);
      else
        await ffmpeg([
          '-loglevel',
          'error',
          ...sliceArgs(sourceOffsetSec, duration),
          '-i',
          audio,
          '-map',
          '0:a:0',
          '-vn',
          '-c:a',
          'pcm_f32le',
          tmp,
        ]);
      return { rendered: await measureLoudness(tmp), mode: 'dry' };
    }
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-foley-'));
    try {
      const file = path.join(dir, 'bus.wav'),
        bgm = await decodeMono(audio, { start: sourceOffsetSec, duration, rate: 16000 }),
        bus = new Float32Array(Math.ceil(duration * rate));
      for (const [i, e] of active.entries()) {
        invariant(
          !isBannedPlasticSample(e.kind || '') && !isBannedPlasticSample(e.sample || ''),
          'Plastic UI foley rejected',
        );
        const at = e.atSec - rangeStart;
        invariant(Number.isFinite(at) && at >= 0 && at < duration, 'Foley event outside selected clip');
        const h = analyzeBgmHarmonyAt(bgm, 16000, at);
        const raw = e.sample
          ? await decodeMono(await projectFile(projectRoot, e.sample), { rate, duration: e.durSec ?? 5 })
          : synthOrganic(e.kind, { rate, pitchClass: h.pitchClass, seed: i + 1, durSec: e.durSec });
        const attack = e.attackAt ?? findAttack(raw, rate),
          cue = tailFade(protectVocalBand(raw, rate), rate * 0.025);
        placements.push({
          ...placeCue(bus, cue, { rate, atSec: at, attackAt: attack, gainDb: e.gainDb ?? -23 }),
          pitchClass: h.pitchClass,
        });
      }
      await fs.writeFile(file, encodeWav([tailFade(bus, rate * 0.02)], rate));
      let rendered;
      for (let attempt = 0; attempt < 6; attempt++) {
        await ffmpeg([
          '-loglevel',
          'error',
          ...sliceArgs(sourceOffsetSec, duration),
          '-i',
          audio,
          '-i',
          file,
          '-filter_complex',
          `[1:a]volume=${appliedGain.toFixed(6)}[fx];[0:a][fx]amix=inputs=2:duration=first:normalize=0[a]`,
          '-map',
          '[a]',
          '-c:a',
          'pcm_f32le',
          tmp,
        ]);
        rendered = await measureLoudness(tmp);
        if (
          original.integratedLufs != null &&
          rendered.integratedLufs != null &&
          Math.abs(original.integratedLufs - rendered.integratedLufs) <= 1 &&
          rendered.truePeakDbtp <= (original.truePeakDbtp > -1 ? original.truePeakDbtp + 0.1 : -1.0)
        )
          break;
        if (attempt === 5) throw new Error('Cannot mix foley within vocal/loudness budget');
        appliedGain *= 0.45;
      }
      return { rendered, mode: 'organic' };
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
  const deltaLu =
    original.integratedLufs != null && result.rendered.integratedLufs != null
      ? round(result.rendered.integratedLufs - original.integratedLufs, 2)
      : null;
  invariant(deltaLu == null || Math.abs(deltaLu) <= 1, 'Dry/mixed master exceeds ±1 dB');
  return { ...result, original, deltaLu, placements, foleyBusGain: appliedGain };
}
