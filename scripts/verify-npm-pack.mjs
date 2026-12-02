import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
const cwd = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({
  options: { json: { type: 'boolean' }, 'install-check': { type: 'boolean' } },
});
const issues = [];
let size,
  fileCount,
  tmp,
  installed = false,
  phase = 'pack';
const win = process.platform === 'win32';
function npm(args, dir, env = process.env) {
  // Run npm via node on Windows: no shell interpolation of Unicode temp paths.
  const cli = process.env.npm_execpath?.endsWith('npm-cli.js')
    ? process.env.npm_execpath
    : path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  return execFileSync(win ? process.execPath : 'npm', win ? [cli, ...args] : args, {
    cwd: dir,
    env,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}
try {
  if (values['install-check']) tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'versecut 安装 check '));
  const [pack] = JSON.parse(
    npm(['pack', '--json', '--ignore-scripts', ...(tmp ? ['--pack-destination', tmp] : ['--dry-run'])], cwd),
  );
  const files = new Set(pack.files.map((f) => f.path)),
    pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  size = pack.size;
  fileCount = files.size;
  if (!Number.isSafeInteger(size) || size <= 0 || size > 9_000_000)
    issues.push('tarball exceeds 9,000,000 bytes or size missing');
  if (
    Object.keys(pkg.dependencies ?? {}).length ||
    Object.keys(pkg.optionalDependencies ?? {}).length ||
    Object.keys(pkg.peerDependencies ?? {}).length ||
    Object.hasOwn(pkg.scripts ?? {}, 'postinstall')
  )
    issues.push('unexpected runtime dependency or postinstall');
  for (const p of files)
    if (
      /(?:^|\/)(?:work|\.mv-cache|site|examples|adapters)\/|\.(?:mp4|gif|mov|webm|mkv|avi|m4v|mpeg|mpg)$/i.test(
        p,
      )
    )
      issues.push(`forbidden package entry: ${p}`);
  for (const p of [
    'skills/versecut/SKILL.md',
    'skills/versecut/core/cli.mjs',
    'skills/versecut/LICENSE',
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    'gemini-extension.json',
  ])
    if (!files.has(p)) issues.push(`missing ${p}`);
  if (
    Object.keys(pkg.bin ?? {})
      .sort()
      .join(',') !== 'mv-cli,versecut'
  )
    issues.push('expected both bin aliases');
  for (const [alias, p] of Object.entries(pkg.bin ?? {}))
    if (!files.has(p.replace(/^\.\//, '')) || !fs.statSync(path.join(cwd, p)).isFile())
      issues.push(`invalid bin: ${alias}`);
  const dirs = new Set();
  for (const p of files)
    for (let d = path.posix.dirname(p); d !== '.'; d = path.posix.dirname(d)) dirs.add(d);
  for (const p of files) {
    if (!/\.(?:md|mdx)$/i.test(p)) continue;
    const text = fs.readFileSync(path.join(cwd, p), 'utf8');
    if (
      /(?:[a-z]:[\\/]|file:\/\/|\/(?:Users|home)\/[\w.-]+)/i.test(
        text.replaceAll('https://', '').replaceAll('http://', ''),
      )
    )
      issues.push(`local path in ${p}`);
    const markup = text.replace(/^\s*```[^\n]*\n[\s\S]*?^\s*```\s*$/gm, '');
    for (const m of markup.matchAll(
      /\]\(\s*<?([^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)|(?:href|src)\s*=\s*["']([^"']+)["']|^\s*\[[^\]]+\]:\s*<?([^\s>]+)/gim,
    )) {
      const href = m[1] ?? m[2] ?? m[3];
      if (/^(?:https?:\/\/|mailto:|#)/i.test(href)) continue;
      const local = decodeURIComponent(href.split(/[?#]/)[0]);
      const target = path.posix.join(path.posix.dirname(p), local).replace(/\/$/, '');
      if (/^(?:\/|\w+:)|\\/.test(local) || (!files.has(target) && !dirs.has(target)))
        issues.push(`broken package link in ${p}: ${href}`);
    }
  }
  if (tmp && !issues.length) {
    const dir = path.join(tmp, 'isolated consumer'),
      tar = path.join(tmp, pack.filename);
    if (fs.statSync(tar).size !== size) throw new Error('tarball size mismatch');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'package.json'), '{"private":true}');
    phase = 'isolated offline installation';
    npm(
      [
        'install',
        '--offline',
        '--no-audit',
        '--no-fund',
        '--ignore-scripts',
        '--no-package-lock',
        '--cache',
        path.join(tmp, 'empty cache'),
        tar,
      ],
      dir,
    );
    function bin(name, args) {
      const shim = path.join('node_modules', '.bin', name);
      return execFileSync(win ? 'cmd.exe' : './' + shim, win ? ['/d', '/c', shim + '.cmd', ...args] : args, {
        cwd: dir,
        windowsHide: true,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    }
    for (const name of ['versecut', 'mv-cli']) {
      phase = `${name} --help`;
      if (!bin(name, ['--help']).includes('versecut COMMAND')) throw new Error('bin help check failed');
    }
    phase = 'installed versecut doctor (media prerequisites required)';
    const diag = JSON.parse(bin('versecut', ['doctor', '--json']));
    if (!diag.passed || !diag.checks.node.ok) throw new Error('installed doctor check failed');
    installed = true;
  }
} catch {
  issues.push(`Verification failed: ${phase}`);
} finally {
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
const result = { passed: !issues.length, size, fileCount, issues, ...(tmp ? { installed } : {}) };
console.log(
  values.json
    ? JSON.stringify(result, null, 2)
    : `${result.passed ? 'PASS' : 'FAIL'} npm pack: ${size ?? '?'} bytes, ${fileCount ?? '?'} files${installed ? '; isolated offline installation and both bins passed' : ''}${issues.length ? '\n' + issues.join('\n') : ''}`,
);
if (issues.length) process.exitCode = 1;
