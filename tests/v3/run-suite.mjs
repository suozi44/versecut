// Node 18 on Windows does not expand shell globs. Pass discovered files as argv.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const dir = fileURLToPath(new URL('./', import.meta.url));
const files = fs
  .readdirSync(dir)
  .filter((n) => n.endsWith('.test.mjs'))
  .sort()
  .map((n) => path.join(dir, n));
if (!files.length) throw new Error('No test files discovered');
console.log(
  `test-runtime: ${process.platform} ${process.version}; ${files.length} discovered: ${files.map((p) => path.basename(p)).join(', ')}`,
);
const result = spawnSync(process.execPath, ['--test', ...files], {
  stdio: 'inherit',
  windowsHide: true,
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
