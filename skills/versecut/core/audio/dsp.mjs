// Windowed real-input radix-2 FFT. A reusable plan avoids per-hop trig or heap churn.
export function spectrumPlan(n = 1024) {
  const re = new Float64Array(n),
    im = new Float64Array(n),
    mag = new Float64Array(n / 2),
    rev = new Uint32Array(n),
    win = new Float64Array(n),
    cos = new Float64Array(n / 2),
    sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) {
    rev[i] = (rev[i >> 1] >> 1) | ((i & 1) * (n >> 1));
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    if (i < n / 2) {
      cos[i] = Math.cos((-2 * Math.PI * i) / n);
      sin[i] = Math.sin((-2 * Math.PI * i) / n);
    }
  }
  return (samples, center) => {
    for (let i = 0; i < n; i++) {
      re[rev[i]] = (samples[center + i - (n >> 1)] || 0) * win[i];
      im[rev[i]] = 0;
    }
    for (let len = 2; len <= n; len *= 2) {
      const half = len / 2,
        step = n / len;
      for (let start = 0; start < n; start += len)
        for (let k = 0; k < half; k++) {
          const a = start + k,
            b = a + half,
            w = k * step,
            r = re[b] * cos[w] - im[b] * sin[w],
            j = re[b] * sin[w] + im[b] * cos[w];
          re[b] = re[a] - r;
          im[b] = im[a] - j;
          re[a] += r;
          im[a] += j;
        }
    }
    for (let i = 1; i < mag.length; i++) mag[i] = (Math.hypot(re[i], im[i]) * 2) / n;
    return mag;
  };
}
export const median = (a) => quantile(a, 0.5);
export function quantile(a, p) {
  if (!a.length) return 0;
  const sorted = [...a].sort((x, y) => x - y);
  return sorted[Math.floor((sorted.length - 1) * p)];
}
export function chromaBins(mag, rate, n, bassWeighted = false) {
  const chroma = Array(12).fill(0);
  for (let k = 2; k < mag.length - 1; k++) {
    const hz = (k * rate) / n;
    if (hz < 50 || hz > 3000 || mag[k] < mag[k - 1] || mag[k] <= mag[k + 1]) continue;
    const a = Math.log(mag[k - 1] + 1e-12),
      b = Math.log(mag[k] + 1e-12),
      c = Math.log(mag[k + 1] + 1e-12),
      delta = Math.min(0.5, Math.max(-0.5, (0.5 * (a - c)) / (a - 2 * b + c || 1)));
    const pc = ((Math.round(69 + 12 * Math.log2(((k + delta) * rate) / n / 440)) % 12) + 12) % 12;
    chroma[pc] += (mag[k] ** 2 * (bassWeighted && hz > 300 ? 0.03 : 1)) / Math.sqrt(hz / 100);
  }
  return chroma;
}
export function analyzeBgmHarmonyAt(samples, rate, timeSec) {
  const n = 4096,
    fft = spectrumPlan(n),
    sum = Array(12).fill(0),
    center = Math.round(timeSec * rate);
  for (const delta of [-0.12, 0, 0.12]) {
    const a = chromaBins(fft(samples, center + Math.round(delta * rate)), rate, n, true);
    a.forEach((v, i) => (sum[i] += v));
  }
  const total = sum.reduce((a, b) => a + b, 0);
  return {
    chroma: sum.map((v) => (total ? v / total : 0)),
    pitchClass: total > 1e-9 ? sum.indexOf(Math.max(...sum)) : null,
  };
}
export function encodeWav(channels, rate) {
  const frames = channels[0].length,
    n = channels.length,
    b = Buffer.alloc(44 + frames * n * 2),
    data = b.length - 44;
  b.write('RIFF');
  b.writeUInt32LE(data + 36, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(n, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * n * 2, 28);
  b.writeUInt16LE(n * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(data, 40);
  for (let i = 0, j = 44; i < frames; i++)
    for (let c = 0; c < n; c++, j += 2)
      b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(channels[c][i] * 32768))), j);
  return b;
}
