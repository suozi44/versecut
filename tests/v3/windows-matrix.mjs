// Windows: node tests/v3/windows-matrix.mjs OUTPUT NODE18_EXE NODE20_EXE NODE24_EXE
// Each npm's own JS entrypoint and all its child processes run under the nominated toolchain.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { shaFile, writeJson } from '../../skills/versecut/core/utils/io.mjs';
import { sourceStamp } from './acceptance-inputs.mjs';
const stamp = await sourceStamp();
const repo = fileURLToPath(new URL('../../', import.meta.url));
const [outArg, ...toolchains] = process.argv.slice(2), versions = ['18.20.8', '20.19.5', '24.16.0'];
assert.equal(process.platform, 'win32'); assert.equal(toolchains.length, versions.length);
const out = path.resolve(outArg), rows = [];
await fs.mkdir(out, { recursive: true });
for (const [i, toolchain] of toolchains.entries()) {
  const exe = path.resolve(toolchain), dir = path.dirname(exe), version = versions[i];
  const npm = path.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const key = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') || 'Path';
  const opts = { cwd: repo, encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 ** 2,
    env: { ...process.env, [key]: dir + path.delimiter + process.env[key], NO_COLOR: '1' } };
  assert.equal(spawnSync(exe, ['-v'], opts).stdout.trim(), 'v' + version);
  const npmVersion = spawnSync(exe, [npm, '--version'], opts).stdout.trim();
  const log = `npm-test-node-${version}.txt`, started = new Date().toISOString();
  console.error(`Testing Windows Node ${version}, npm ${npmVersion}`);
  const sub = spawnSync(exe, [npm, 'test'], opts);
  const output = (sub.stdout || '') + (sub.stderr || '');
  await fs.writeFile(path.join(out, log), output);
  if (sub.error) throw sub.error;
  assert.equal(sub.status, 0, `${log}: ${output.split(/\r?\n/).slice(-16).join('\n')}`);
  assert.ok(output.includes(`test-runtime: win32 v${version}`), 'npm ran tests with the wrong Node runtime');
  const tally = (k) => Number(output.match(new RegExp(`^[#ℹ]\\s+${k} (\\d+)`, 'm'))?.[1]);
  const counts = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map((k) => [k, tally(k)]));
  assert.ok(counts.tests > 0 && counts.tests === counts.pass && ['fail','cancelled','skipped','todo'].every((k) => counts[k] === 0));
  assert.equal(await sourceStamp(), stamp, 'Inputs changed during the matrix; rerun');
  rows.push({ platform: 'win32', sourceStamp: stamp, node: version, npm: npmVersion, exitCode: sub.status, started,
    ...counts, log, logSha256: await shaFile(path.join(out, log)) });
}
await writeJson(path.join(out, 'versecut-windows-matrix.json'), rows);
console.log(JSON.stringify(rows));
