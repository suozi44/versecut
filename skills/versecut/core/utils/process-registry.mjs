import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { isMainThread, parentPort } from 'node:worker_threads';
const pids = new Set(),
  dirs = new Set();
const validPid = (p) => Number.isSafeInteger(p) && p > 0 && p !== process.pid;
export function killTree(pid) {
  if (!validPid(pid)) return;
  try {
    if (process.platform === 'win32')
      spawnSync('taskkill.exe', ['/pid', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
        timeout: 5000,
      });
    else process.kill(-pid, 'SIGKILL');
  } catch {}
}
const validDir = (d) =>
  typeof d === 'string' &&
  path.dirname(path.resolve(d)) === path.resolve(os.tmpdir()) &&
  /^lyric-mv-cdp-[a-z0-9]+$/i.test(path.basename(d));
// exit/SIGTERM handlers cannot run after an uncatchable kill. A small independent
// reaper observes EOF on the parent's pipe and cleans any resources still registered.
let guardian;
function notifyGuardian(kind, value, add) {
  if (process.env.VERSECUT_REAPER === '1') return;
  if (!guardian) {
    guardian = spawn(process.execPath, [fileURLToPath(new URL('./resource-reaper.mjs', import.meta.url))], {
      stdio: ['pipe', 'ignore', 'ignore'],
      windowsHide: true,
      detached: true,
      env: { ...process.env, VERSECUT_REAPER: '1' },
    });
    guardian.stdin.on('error', () => {});
    guardian.on('error', (e) => process.emitWarning(e.message));
    guardian.unref();
    guardian.stdin.unref();
  }
  guardian.stdin.write(JSON.stringify({ kind, value, add }) + '\n');
}
export function trackResource(kind, value, add = true, relay = true) {
  if (!(kind === 'pid' ? validPid(value) : kind === 'dir' && validDir(value))) return;
  const set = kind === 'pid' ? pids : dirs;
  if (add) set.add(value);
  else set.delete(value);
  if (isMainThread) notifyGuardian(kind, value, add);
  if (relay && !isMainThread) parentPort?.postMessage({ type: 'resource', kind, value, add });
}
export async function releaseProfile(dir) {
  if (!validDir(dir)) return;
  try {
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
    trackResource('dir', dir, false);
  } catch (e) {
    process.emitWarning(`Profile cleanup: ${e.message}`);
  }
}
export function trackChild(child) {
  const pid = child.pid;
  trackResource('pid', pid);
  child.once('close', () => trackResource('pid', pid, false));
  return child;
}
function cleanup() {
  for (const p of pids) killTree(p);
  for (const d of dirs)
    try {
      fs.rmSync(d, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 });
    } catch (e) {
      process.emitWarning(e.message);
    }
  pids.clear();
  dirs.clear();
}
if (isMainThread) {
  process.once('exit', cleanup);
  for (const [sig, code] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])
    process.once(sig, () =>
      setImmediate(() => {
        cleanup();
        process.exit(code);
      }),
    );
}
export async function sweepProfiles() {
  const base = os.tmpdir();
  for (const ent of await fs.promises.readdir(base, { withFileTypes: true })) {
    const d = path.join(base, ent.name);
    if (!ent.isDirectory() || !validDir(d)) continue;
    try {
      const st = await fs.promises.lstat(d);
      if (st.isSymbolicLink() || Date.now() - st.mtimeMs < 3600000) continue;
      const owner = Number(
        await fs.promises.readFile(path.join(d, '.versecut-owner'), 'utf8').catch(() => 0),
      );
      if (owner > 0) {
        try {
          process.kill(owner, 0);
          continue;
        } catch (e) {
          if (e.code !== 'ESRCH') continue;
        }
      }
      await fs.promises.rm(d, { recursive: true, force: true });
    } catch (e) {
      if (e.code !== 'ENOENT') process.emitWarning(e.message);
    }
  }
}
