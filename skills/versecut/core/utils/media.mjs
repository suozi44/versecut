import { trackChild, killTree } from './process-registry.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { invariant } from './io.mjs';

const win = process.platform === 'win32';
const envValue = (name) => {
  if (process.env[name]) return process.env[name];
  if (!win) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(process.env)) if (k.toLowerCase() === target && v) return v;
  return undefined;
};
const envPathDirs = () => {
  const raw = win
    ? Object.entries(process.env)
        .filter(([k, v]) => k.toLowerCase() === 'path' && v)
        .map(([, v]) => v)
        .join(path.delimiter)
    : process.env.PATH || '';
  return [...new Set(raw.split(path.delimiter).map((d) => d.trim().replace(/^"|"$/g, '')).filter(Boolean))];
};
export function findTool(kind) {
  const names =
    kind === 'browser'
      ? [
          'google-chrome-stable',
          'google-chrome',
          'chromium',
          'chromium-browser',
          'microsoft-edge',
          'msedge',
          'chrome',
        ]
      : [kind];
  const override =
    envValue({ ffmpeg: 'FFMPEG_PATH', ffprobe: 'FFPROBE_PATH', browser: 'CHROME_PATH' }[kind]) ||
    (kind === 'browser' && envValue('BROWSER_PATH'));
  const candidates = override ? [override] : [];
  if (!override && kind === 'browser') {
    if (win)
      for (const base of [
        envValue('ProgramFiles'),
        envValue('ProgramFiles(x86)'),
        envValue('LOCALAPPDATA'),
      ].filter(Boolean)) {
        for (const app of [
          'Google/Chrome/Application/chrome.exe',
          'Microsoft/Edge/Application/msedge.exe',
          'Chromium/Application/chrome.exe',
        ])
          candidates.push(path.join(base, app));
      }
    if (process.platform === 'darwin')
      for (const app of ['Google Chrome', 'Chromium', 'Microsoft Edge'])
        candidates.push(`/Applications/${app}.app/Contents/MacOS/${app}`);
  }
  if (!override || (override && path.basename(override) === override))
    for (const n of override ? [override] : names)
      for (const dir of envPathDirs())
        candidates.push(path.join(dir, n + (win && !/\.exe$/i.test(n) ? '.exe' : '')));
  for (const p of candidates) {
    try {
      fs.accessSync(p, win ? fs.constants.F_OK : fs.constants.X_OK);
      if (fs.statSync(p).isFile()) return path.resolve(p);
    } catch {}
  }
  throw new Error(`${kind} executable not found${override ? ' (check explicit override)' : ''}`);
}
export function launch(exe, args, opts = {}) {
  return trackChild(
    spawn(
      exe,
      args.map((x) => (typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(6) : String(x))),
      {
        detached: !win,
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        ...opts,
      },
    ),
  );
}
export const mediaTimeout = (duration) => Math.max(180000, Math.ceil((Number(duration) || 0) * 4000));
export async function run(
  exe,
  args,
  { input, maxBytes = 64 * 1024 ** 2, durationSec, timeout = mediaTimeout(durationSec), cwd } = {},
) {
  const child = launch(exe, args, { cwd });
  const chunks = [];
  let bytes = 0,
    stderr = '',
    failure;
  const kill = (reason) => {
    failure ||= new Error(reason);
    killTree(child.pid);
  };
  const timer = setTimeout(() => kill(`Tool timed out after ${timeout}ms`), timeout);
  timer.unref();
  child.stdout.on('data', (b) => {
    bytes += b.length;
    if (bytes > maxBytes) kill('Tool output exceeds byte limit');
    else chunks.push(b);
  });
  child.stderr.on('data', (b) => {
    stderr = (stderr + b.toString()).slice(-20000);
  });
  child.stdin.on('error', () => {});
  child.stdin.end(input);
  try {
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) =>
        failure || code !== 0
          ? reject(
              failure || new Error(`${path.basename(exe)} ${signal || code}: ${stderr.trim().slice(-1600)}`),
            )
          : resolve(),
      );
    });
  } finally {
    clearTimeout(timer);
  }
  return { stdout: Buffer.concat(chunks), stderr };
}
export const ffmpeg = (args, opts) =>
  run(findTool('ffmpeg'), ['-hide_banner', '-nostdin', '-y', ...args], {
    durationSec: args.includes('-t') ? Number(args[args.lastIndexOf('-t') + 1]) : 0,
    ...opts,
  });
export async function probe(file) {
  const { stdout } = await run(findTool('ffprobe'), [
    '-v',
    'error',
    '-show_format',
    '-show_streams',
    '-of',
    'json',
    file,
  ]);
  const info = JSON.parse(stdout);
  return {
    ...info,
    durationSec: Number(info.format.duration),
    audio: info.streams.find((s) => s.codec_type === 'audio'),
    video: info.streams.find((s) => s.codec_type === 'video'),
  };
}
export function sliceArgs(start = 0, duration) {
  invariant(
    Number.isFinite(start) && start >= 0 && (duration == null || (Number.isFinite(duration) && duration > 0)),
    'Invalid audio range',
  );
  return [
    ...(start ? ['-ss', start.toFixed(6)] : []),
    ...(duration != null ? ['-t', duration.toFixed(6)] : []),
  ];
}
export async function decodeMono(file, { start = 0, duration, rate = 16000 } = {}) {
  const { stdout: b } = await ffmpeg(
    [
      '-loglevel',
      'error',
      ...sliceArgs(start, duration),
      '-i',
      file,
      '-map',
      '0:a:0',
      '-vn',
      '-ac',
      '1',
      '-ar',
      rate,
      '-c:a',
      'pcm_f32le',
      '-f',
      'f32le',
      'pipe:1',
    ],
    { maxBytes: 512 * 1024 ** 2 },
  );
  // Buffer pools need not start at a float-aligned address.
  const raw = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  return new Float32Array(raw);
}
export const colorTags = ['-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709'];
export function assert709(stream, frames) {
  invariant(
    stream && ['color_space', 'color_transfer', 'color_primaries'].every((k) => stream[k] === 'bt709'),
    'Missing or incorrect BT.709 color_space/color_transfer/color_primaries',
  );
  if (frames != null)
    invariant(
      Number(stream.nb_frames) === frames,
      `Video frame count mismatch: expected ${frames}, got ${stream.nb_frames}`,
    );
}

// Assert the *entire* final presentation clock, not just duration/average fps.
// Packet PTS may be in decode order with B-frames, so compare presentation order.
export async function verifyFrameClock(file, fps, expectedFrames) {
  const { stdout } = await run(
    findTool('ffprobe'),
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file],
    { durationSec: expectedFrames / fps },
  );
  const times = stdout
    .toString()
    .split(/\r?\n/)
    .map((s) => s.match(/^(-?\d+(?:\.\d+)?)(?:,|$)/))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
  invariant(times.length === expectedFrames, 'Video packet/frame count mismatch');
  let error = 0;
  for (let i = 0; i < times.length; i++) error = Math.max(error, Math.abs(times[i] - i / fps));
  invariant(error <= 0.00015, `Video presentation clock drift ${Math.round(error * 1e6)}µs`);
  return { frames: times.length, maxErrorMs: Number((error * 1000).toFixed(4)) };
}
