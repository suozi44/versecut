import { decodeMono, probe } from '../utils/media.mjs';
import { shaFile, invariant, round } from '../utils/io.mjs';
import { spectrumPlan, chromaBins, median, quantile } from './dsp.mjs';
const db = (v) => 20 * Math.log10(Math.max(1e-10, v));
const srDefault = 16000;
// Autocorrelate the onset envelope rather than voting on rounded integer BPMs.
function estimateTempo(frames, hopSec, peaks) {
  if (peaks.length < 4) return null;
  const lo = Math.ceil(60 / 178 / hopSec),
    hi = Math.min(frames.length >> 1, Math.floor(60 / 65 / hopSec));
  if (lo >= hi) return null;
  const env = frames.map((f) => Math.sqrt(f.flux)),
    mean = env.reduce((a, b) => a + b, 0) / env.length;
  const ac = new Float64Array(hi + 2);
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let sum = 0;
    for (let i = lag; i < env.length; i++) sum += (env[i] - mean) * (env[i - lag] - mean);
    ac[lag] = sum / (env.length - lag);
  }
  let best = lo;
  for (let i = lo + 1; i <= hi; i++) if (ac[i] > ac[best]) best = i;
  if (ac[best] <= 0) return null;
  const delta = Math.min(
    0.5,
    Math.max(-0.5, (0.5 * (ac[best - 1] - ac[best + 1])) / (ac[best - 1] - 2 * ac[best] + ac[best + 1] || 1)),
  );
  return 60 / ((best + delta) * hopSec);
}
// Ellis-style maximum score path on observed attacks. Skips keep meter across
// rests; no missing beat is ever inserted into the *observed* event arrays.
function trackBeats(peaks, period) {
  if (!period || !peaks.length) return [];
  const scores = [],
    back = [],
    steps = [],
    floor = Math.max(1e-8, median(peaks.map((e) => e.strength)));
  let best = 0;
  for (let i = 0; i < peaks.length; i++) {
    const reward = 1 + Math.min(2, Math.log1p(peaks[i].strength / floor));
    let top = 0,
      prev = -1,
      step = 1;
    for (let j = i - 1; j >= 0; j--) {
      const dt = peaks[i].tSec - peaks[j].tSec;
      if (dt > period * 8.4) break;
      const n = Math.max(1, Math.round(dt / period)),
        ratio = dt / (period * n);
      const candidate = scores[j] - 45 * Math.log(ratio) ** 2 - (n - 1) * 0.55;
      if (candidate > top) {
        top = candidate;
        prev = j;
        step = n;
      }
    }
    scores.push(top + reward);
    back.push(prev);
    steps.push(step);
    if (scores[i] > scores[best]) best = i;
  }
  const path = [];
  for (let i = best; i !== -1; i = back[i]) path.push({ event: peaks[i], step: steps[i] });
  path.reverse();
  let index = 0;
  return path.map(({ event, step }, i) => ({ ...event, index: i ? (index += step) : 0 }));
}
export function analyzeSamples(
  samples,
  { rate = srDefault, bpm = null, fromSample = 0, numSamples = samples.length - fromSample } = {},
) {
  invariant(Number.isFinite(rate) && rate >= 8000 && samples.length, 'No PCM samples to analyze');
  invariant(bpm == null || (Number.isFinite(bpm) && bpm >= 30 && bpm <= 300), 'BPM must be 30–300');
  const hop = Math.round(rate * 0.01),
    n = 1024,
    fft = spectrumPlan(n),
    prev = new Float64Array(n / 2),
    frames = [],
    harmony = [];
  const endSample = fromSample + numSamples;
  invariant(
    Number.isInteger(fromSample) &&
      fromSample >= 0 &&
      Number.isInteger(numSamples) &&
      numSamples > 0 &&
      endSample <= samples.length,
    'Invalid PCM analysis window',
  );
  let power = 0;
  for (let i = fromSample; i < endSample; i++) power += samples[i] * samples[i];
  const gain = power ? 0.1 / Math.sqrt(power / numSamples) : 1;
  samples = Float32Array.from(samples, (x) => x * gain);
  if (fromSample > 0) prev.set(fft(samples, fromSample - (hop >> 1)));
  for (let pos = fromSample, i = 0; pos < endSample; pos += hop, i++) {
    const mag = fft(samples, pos + (hop >> 1));
    let lf = 0,
      mf = 0,
      hf = 0,
      lowPow = 0,
      energy = 0;
    for (let k = 1; k < mag.length; k++) {
      const hz = (k * rate) / n,
        d = Math.max(0, mag[k] - prev[k]);
      if (hz < 180) {
        lf += d;
        lowPow += mag[k] ** 2;
      } else if (hz < 3200) mf += d;
      else hf += d;
      prev[k] = mag[k];
    }
    for (let j = pos; j < Math.min(pos + hop, endSample); j++) energy += samples[j] ** 2;
    const rms = Math.sqrt(energy / Math.min(hop, endSample - pos));
    frames.push({
      t: (pos - fromSample) / rate,
      flux: 2.3 * lf + mf + 0.4 * hf,
      lowFlux: lf,
      low: Math.sqrt(lowPow),
      rms,
    });
    if (i % 25 === 0 && rms > 0.00056) {
      const c = chromaBins(mag, rate, n),
        sum = c.reduce((a, b) => a + b, 0);
      if (sum > 1e-9)
        harmony.push({
          tSec: round((pos - fromSample) / rate),
          pitchClass: c.indexOf(Math.max(...c)),
          chroma: c.map((v) => round(v / sum, 4)),
        });
    }
  }
  const q = (key, p) =>
    quantile(
      frames.map((f) => f[key]),
      p,
    );
  const fluxFloor = Math.max(1e-7, q('flux', 0.9) * 0.025, q('flux', 0.5) * 0.2),
    rmsFloor = Math.max(1e-7, q('rms', 0.95) * 0.004),
    lowEnergyFloor = Math.max(1e-7, q('low', 0.95) * 0.035);
  const onsets = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f.flux < fluxFloor || f.flux < (frames[i - 1]?.flux || 0) || f.flux <= (frames[i + 1]?.flux || 0))
      continue;
    const local = frames.slice(Math.max(0, i - 32), i + 33).map((s) => s.flux),
      m = median(local),
      mad = median(local.map((v) => Math.abs(v - m)));
    if (f.flux < m + Math.max(fluxFloor, 2.8 * mad)) continue;
    // Snap the centred spectral window back onto an actually audible 10 ms hop.
    let at = -1,
      attack = -Infinity;
    for (let j = Math.max(0, i - 3); j <= Math.min(frames.length - 1, i + 3); j++) {
      const v = frames[j].rms - (frames[j - 1]?.rms || 0);
      if (frames[j].rms > rmsFloor && v > attack) {
        at = j;
        attack = v;
      }
    }
    // Truncation/zero padding at EOF is not an observed musical attack.
    if (
      at < 0 ||
      (fromSample + i * hop + n / 2 >= samples.length && attack < Math.max(rmsFloor, frames[at].rms * 0.22))
    )
      continue;
    const hit = {
      tSec: round(frames[at].t),
      strength: round(f.flux),
      lowStrength: round(f.lowFlux),
      rmsDb: round(db(frames[at].rms), 2),
    };
    const last = onsets.at(-1);
    if (last && hit.tSec - last.tSec < 0.085) {
      if (hit.strength > last.strength) onsets[onsets.length - 1] = hit;
    } else onsets.push(hit);
  }
  const lowFloor = Math.max(
      Math.max(1e-7, q('lowFlux', 0.9) * 0.05),
      quantile(
        onsets.map((e) => e.lowStrength),
        0.5,
      ) * 0.6,
    ),
    lowPeaks = onsets.filter((e) => e.lowStrength >= lowFloor);
  const high = quantile(
      onsets.map((e) => e.strength),
      0.8,
    ),
    loud = quantile(
      frames.map((e) => e.rms),
      0.8,
    ),
    quietAccents = [],
    climaxKicks = [],
    dropHits = [],
    lowBandDropouts = [];
  for (const e of onsets) {
    const idx = Math.round((e.tSec * rate) / hop),
      kick = e.lowStrength >= lowFloor,
      prev = frames.slice(Math.max(0, idx - 55), Math.max(0, idx - 6));

    if (!kick || e.rmsDb < db(loud) - 3) quietAccents.push(e.tSec);
    if (kick && e.strength >= high && e.rmsDb > Math.max(db(rmsFloor), db(loud) - 3))
      climaxKicks.push(e.tSec);
    if (!kick || prev.length < 30) continue;
    const before = quantile(
        prev.map((f) => f.low),
        0.75,
      ),
      after = Math.max(...frames.slice(idx, idx + 6).map((f) => f.low));
    const broadBefore = quantile(
        prev.map((f) => f.rms),
        0.75,
      ),
      growth = after > Math.max(lowEnergyFloor, before * 3) && e.strength >= high;
    // A loud kick alone is an accent, not a structural drop. Require evidence
    // of either a preceding bass withdrawal (8 dB) or sustained new low end.
    const earlier = frames.slice(Math.max(0, idx - 110), Math.max(0, idx - 54));
    const restored =
      earlier.length >= 20 &&
      quantile(
        earlier.map((f) => f.low),
        0.75,
      ) > Math.max(lowEnergyFloor, before * 2.5);
    const following = frames.slice(idx + 8, idx + 75);
    const established =
      following.length >= 35 &&
      quantile(
        following.map((f) => f.low),
        0.5,
      ) > Math.max(lowEnergyFloor, before * 2.5);
    if (
      growth &&
      (restored || established) &&
      (!dropHits.length || e.tSec - dropHits.at(-1) >= 1.0) &&
      frames[idx].rms > Math.max(rmsFloor, broadBefore * 1.8)
    )
      dropHits.push(e.tSec);
    // A low-band dropout is measured loss of bass with other material still audible; not a silent/grid beat.
    if (
      growth &&
      broadBefore > rmsFloor &&
      earlier.length >= 20 &&
      quantile(
        earlier.map((f) => f.low),
        0.75,
      ) > Math.max(lowEnergyFloor, before * 2.8) &&
      (!lowBandDropouts.length || e.tSec - lowBandDropouts.at(-1).endSec > 0.6)
    )
      lowBandDropouts.push({ startSec: round(prev[0].t), endSec: e.tSec, recoverySec: e.tSec });
  }
  let tempo = bpm ?? estimateTempo(frames, hop / rate, onsets);
  const path = trackBeats(onsets, tempo && 60 / tempo),
    downbeats = [],
    grid = [];
  // Use the tracked span to remove hop quantisation bias on long constant tracks.
  if (bpm == null && path.length >= 12) {
    const span = path.at(-1).tSec - path[0].tSec;
    const refined = (60 * path.at(-1).index) / span;
    if (Math.abs(refined - tempo) < tempo * 0.08) tempo = refined;
  }
  if (tempo) tempo = round(tempo, 3);
  const period = tempo && 60 / tempo,
    phase = path[0]?.tSec ?? onsets[0]?.tSec ?? 0;
  const bars = [];
  for (let i = 0; i < path.length; i += 64) {
    const segment = path.slice(i, i + 64),
      bins = [0, 0, 0, 0],
      counts = [0, 0, 0, 0];
    for (const e of segment) {
      bins[e.index % 4] += e.lowStrength;
      counts[e.index % 4]++;
    }
    const rank = bins
      .map((sum, k) => ({ k, weight: sum / Math.max(1, counts[k]) }))
      .sort((a, b) => b.weight - a.weight);
    const k = rank[0].k,
      confidence = 1 - rank[1].weight / Math.max(1e-10, rank[0].weight);
    if (rank[0].weight > 0 && counts[k] >= 2 && confidence > 0.13)
      for (const e of segment) if (e.index % 4 === k && e.lowStrength >= lowFloor) downbeats.push(e.tSec);
    bars.push({ startSec: segment[0].tSec, phase: k, confidence: round(rank[0].weight ? confidence : 0, 3) });
  }
  const strongFloor = quantile(
    onsets.map((e) => e.strength),
    0.92,
  );
  const strongOnsets = onsets
    .filter((e) => e.strength >= strongFloor && e.rmsDb >= db(loud) && e.lowStrength >= lowFloor)
    .map((e) => e.tSec);
  if (tempo) for (let t = phase % period; t < numSamples / rate - 1e-6; t += period) grid.push(round(t));
  return {
    observed: {
      onsets,
      strongOnsets,
      trackedBeats: path.map((e) => e.tSec),
      downbeats,
      quietAccents,
      dropHits,
      climaxKicks,
      lowBandDropouts,
      harmony,
    },
    theoreticalGrid: {
      bpm: tempo,
      source: bpm != null ? 'user' : tempo ? 'estimated' : 'undetermined',
      beats: grid,
    },
    analysis: {
      sampleRate: rate,
      hopMs: round((hop * 1000) / rate),
      fftSize: n,
      targetRmsDbfs: -20,
      barSegments: bars,
      observationBasis: 'positive spectral flux + audible PCM hop',
    },
  };
}
export async function extractBeatEvents({
  audio,
  sourceOffsetSec = 0,
  clipDurationSec,
  bpm = null,
  expectedSha256,
}) {
  const audioSha256 = await shaFile(audio);
  invariant(!expectedSha256 || expectedSha256 === audioSha256, 'Actual source file SHA-256 mismatch');
  const p = await probe(audio);
  invariant(p.audio, 'Source has no audio stream');
  const duration = clipDurationSec ?? p.durationSec - sourceOffsetSec;
  invariant(
    Number.isFinite(sourceOffsetSec) &&
      sourceOffsetSec >= 0 &&
      Number.isFinite(duration) &&
      duration > 0 &&
      sourceOffsetSec + duration <= p.durationSec + 0.002,
    'Analysis clip outside audio',
  );
  // Decode a small real context at each edge. A cut into a held note must not
  // become an artificial edge transient; exported times still start at clip zero.
  const before = Math.min(0.12, sourceOffsetSec),
    after = Math.max(0, Math.min(0.12, p.durationSec - sourceOffsetSec - duration)),
    fromSample = Math.round(before * srDefault);
  const samples = await decodeMono(audio, {
    start: sourceOffsetSec - before,
    duration: duration + before + after,
    rate: srDefault,
  });
  const numSamples = Math.min(Math.round(duration * srDefault), samples.length - fromSample);
  invariant(
    Math.abs(numSamples / srDefault - duration) <= 0.04,
    'Decoded duration differs from requested clip',
  );
  return {
    schemaVersion: 3,
    audioSha256,
    sourceOffsetSec,
    clipDurationSec: duration,
    timeBase: 'clip-local-seconds',
    ...analyzeSamples(samples, { bpm, fromSample, numSamples }),
  };
}
