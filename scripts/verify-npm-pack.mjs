import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
const cwd = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { json: { type: 'boolean' } } });
const issues = [];
let size, fileCount;
try {
  const args = ['pack', '--dry-run', '--json', '--ignore-scripts'];
  // npm.cmd isn't an executable on Windows. Invoke only this fixed command line through cmd.
  const [pack] = JSON.parse(
    process.platform === 'win32'
      ? execFileSync('cmd.exe', ['/d', '/c', 'npm.cmd', ...args], {
          cwd,
          encoding: 'utf8',
          windowsHide: true,
        })
      : execFileSync('npm', args, { cwd, encoding: 'utf8' }),
  );
  const files = new Set(pack.files.map((f) => f.path)),
    pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  size = pack.size;
  fileCount = files.size;
  if (!Number.isSafeInteger(size) || size <= 0 || size > 9437184)
    issues.push('tarball exceeds 9 MiB or size missing');
  if (
    Object.keys(pkg.dependencies ?? {}).length ||
    Object.keys(pkg.optionalDependencies ?? {}).length ||
    Object.hasOwn(pkg.scripts ?? {}, 'postinstall')
  )
    issues.push('unexpected runtime dependency or postinstall');
  for (const p of files)
    if (/(?:^|\/)(?:work|\.mv-cache|site)\/|\.(?:mp4|gif|mov|webm)$/i.test(p))
      issues.push(`forbidden package entry: ${p}`);
  for (const p of [
    'skills/versecut/SKILL.md',
    'skills/versecut/core/cli.mjs',
    'skills/versecut/LICENSE',
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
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
} catch (e) {
  issues.push(e.message);
}
const result = { passed: !issues.length, size, fileCount, issues };
console.log(
  values.json
    ? JSON.stringify(result, null, 2)
    : `${result.passed ? 'PASS' : 'FAIL'} npm pack: ${size ?? '?'} bytes, ${fileCount ?? '?'} files${issues.length ? '\n' + issues.join('\n') : ''}`,
);
if (issues.length) process.exitCode = 1;
