import { decodeMono, ffmpeg, probe, sliceArgs } from '../utils/media.mjs';
import { invariant, round, withTempOutput } from '../utils/io.mjs';

export async function measureLoudness(file, { start = 0, duration } = {}) {
  const durationSec = duration ?? (await probe(file)).durationSec;
  const { stderr } = await ffmpeg(
    [
      ...sliceArgs(start, duration),
      '-i',
      file,
      '-map',
      '0:a:0',
      '-vn',
      '-af',
      'aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-23:TP=-1:LRA=7:print_format=json',
      '-f',
      'null',
      '-',
    ],
    { durationSec },
  );
  const data = JSON.parse(stderr.match(/\{\s*"input_i"[^}]*\}/s)?.[0] || '{}');
  invariant('input_i' in data, 'FFmpeg did not report integrated loudness');
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
  return { integratedLufs: n(data.input_i), truePeakDbtp: n(data.input_tp), lraLu: n(data.input_lra) };
}
// Positive lag means the output audio arrives late. Zero-padding at the file boundaries
// and normalization prevent gain/codec changes from masquerading as a time shift.
export function correlateOffset(ref, out, { rate = 8000, maxSec = 0.22 } = {}) {
  const n = Math.min(ref.length, out.length),
    limit = Math.min(Math.round(rate * maxSec), Math.floor(n / 4)),
    w = Math.min(1536, Math.floor(n / 3));
  if (w < 64) return { status: 'unmeasurable', reason: 'short signal', offsetSec: null };
  const windows = [];
  for (let pos = 0; pos + w <= n; pos += Math.max(32, w >> 1)) {
    let power = 0,
      change = 0;
    for (let i = pos; i < pos + w; i++) {
      power += ref[i] ** 2;
      change += (ref[i] - (ref[i - 1] || 0)) ** 2;
    }
    if (power / w > 1e-8) windows.push({ pos, score: Math.sqrt(power * change) });
  }
  windows.sort((a, b) => b.score - a.score);
  const selected = [];
  for (const win of windows) {
    if (selected.every((p) => Math.abs(p - win.pos) >= w)) selected.push(win.pos);
    if (selected.length === 4) break;
  }
  if (!selected.length) return { status: 'unmeasurable', reason: 'silent reference', offsetSec: null };
  const scores = new Float64Array(limit * 2 + 1);
  let active = 0;
  for (const pos of selected) {
    let a2 = 0;
    for (let j = 0; j < w; j++) a2 += ref[pos + j] ** 2;
    let best = -1;
    const local = new Float64Array(scores.length);
    for (let lag = -limit; lag <= limit; lag++) {
      let dot = 0,
        b2 = 0;
      const lo = Math.max(0, -pos - lag),
        hi = Math.min(w, out.length - pos - lag);
      for (let j = lo; j < hi; j++) {
        const b = out[pos + j + lag];
        dot += ref[pos + j] * b;
        b2 += b * b;
      }
      const c = dot / Math.sqrt(Math.max(1e-25, a2 * b2));
      local[lag + limit] = c;
      if (c > best) best = c;
    }
    if (best > 0.35) {
      for (let j = 0; j < scores.length; j++) scores[j] += local[j];
      active++;
    }
  }
  if (!active) return { status: 'unmeasurable', reason: 'signals do not correlate', offsetSec: null };
  const peak = Math.max(...scores) / active;
  let best = 0;
  for (let i = 0; i < scores.length; i++)
    if (
      scores[i] / active >= peak - 0.0002 &&
      (scores[best] / active < peak - 0.0002 || Math.abs(i - limit) < Math.abs(best - limit))
    )
      best = i;
  const lag = best - limit;
  let rival = -1;
  for (let i = 0; i < scores.length; i++)
    if (Math.abs(i - best) > rate * 0.008) rival = Math.max(rival, scores[i] / active);
  if (peak < 0.5 || rival >= peak - 0.001)
    return {
      status: 'unmeasurable',
      reason: peak < 0.5 ? 'weak correlation' : 'ambiguous periodic signal',
      offsetSec: null,
      correlation: round(peak, 4),
    };
  return {
    status: 'measured',
    offsetSec: round(lag / rate),
    lagSamples: lag,
    sampleRate: rate,
    correlation: round(peak, 4),
    windows: active,
  };
}
export async function measureAudioOffset(
  source,
  rendered,
  { sourceOffsetSec = 0, duration, rate = 8000 } = {},
) {
  const [a, b, info] = await Promise.all([
    decodeMono(source, { start: sourceOffsetSec, duration, rate }),
    decodeMono(rendered, { duration, rate }),
    probe(rendered),
  ]);
  const m = correlateOffset(a, b, { rate }),
    streamPtsSec = round(Number(info.audio?.start_time || 0) - Number(info.video?.start_time || 0));
  return {
    ...m,
    pcmOffsetSec: m.offsetSec,
    streamPtsSec,
    offsetSec: m.status === 'measured' ? round(m.offsetSec + streamPtsSec) : null,
  };
}
export async function muxVerified({
  video,
  audio,
  out,
  sourceOffsetSec = 0,
  duration,
  fps = 30,
  reference = audio,
  referenceStart = sourceOffsetSec,
}) {
  const original = await measureLoudness(reference, { start: referenceStart, duration });
  return withTempOutput(out, async (tmp) => {
    const encode = async (correction) => {
      const filters = ['aformat=sample_rates=48000:channel_layouts=stereo'];
      if (correction > 0) filters.push(`atrim=start=${correction.toFixed(6)}`, 'asetpts=PTS-STARTPTS');
      if (correction < 0) filters.push(`adelay=${Math.round(-correction * 1000)}:all=1`);
      filters.push(`apad=whole_dur=${duration.toFixed(6)}`, `atrim=duration=${duration.toFixed(6)}`);
      await ffmpeg([
        '-loglevel',
        'error',
        '-i',
        video,
        ...sliceArgs(sourceOffsetSec, duration + Math.max(0, correction)),
        '-i',
        audio,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-af',
        filters.join(','),
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        '-movflags',
        '+faststart',
        tmp,
      ]);
    };
    await encode(0);
    const first = await measureAudioOffset(reference, tmp, { sourceOffsetSec: referenceStart, duration });
    let measured = first,
      correctionSec = 0;
    if (first.status === 'measured' && Math.abs(first.offsetSec) > Math.max(0.002, 0.15 / fps)) {
      correctionSec = first.offsetSec;
      await encode(correctionSec);
      measured = await measureAudioOffset(reference, tmp, { sourceOffsetSec: referenceStart, duration });
    }
    invariant(
      measured.status !== 'measured' || Math.abs(measured.offsetSec) <= 1 / fps,
      'Measured output audio offset exceeds one frame after compensation',
    );
    const rendered = await measureLoudness(tmp);
    const delta =
      original.integratedLufs != null && rendered.integratedLufs != null
        ? round(rendered.integratedLufs - original.integratedLufs, 2)
        : null;
    invariant(
      (original.integratedLufs === null) === (rendered.integratedLufs === null),
      'Audible/silent loudness mismatch',
    );
    invariant(delta === null || Math.abs(delta) <= 1, 'Rendered integrated loudness outside ±1 dB');
    invariant(
      measured.status === 'measured' ||
        ['silent reference', 'short signal', 'ambiguous periodic signal'].includes(measured.reason),
      'Rendered audio does not match the reference',
    );
    return { original, rendered, deltaLu: delta, offset: measured, initialOffset: first, correctionSec };
  });
}
