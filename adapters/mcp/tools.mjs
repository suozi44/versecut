import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { commandDescriptors } from '../../skills/versecut/core/cli.mjs';
import { invariant, contains, assertPublic } from '../../skills/versecut/core/utils/io.mjs';
const cli = fileURLToPath(new URL('../../skills/versecut/core/cli.mjs', import.meta.url));
const run = promisify(execFile);
export const tools = commandDescriptors.map(({ name, description, properties, required }) => ({
  name,
  description,
  inputSchema: {
    type: 'object',
    properties: Object.fromEntries(
      Object.entries(properties).map(([k, { access, ...schema }]) => [
        k,
        { ...schema, ...(access ? { description: `Workspace ${access}` } : {}) },
      ]),
    ),
    required,
    additionalProperties: false,
  },
}));
async function scoped(root, value, access) {
  // Test each existing component, including dangling links and implicit input files.
  invariant(
    typeof value === 'string' &&
      value.trim() &&
      !/[\x00-\x1f]/.test(value) &&
      !value.split(/[\\/]/).includes('..'),
    'Workspace path rejected',
  );
  const dest = path.resolve(root, value),
    rel = path.relative(root, dest);
  invariant(contains(root, dest) && !/[:*?"<>|]/.test(rel), 'Path outside workspace or not portable');
  let current = root,
    stat = await fs.stat(root);
  for (const component of rel.split(path.sep).filter(Boolean)) {
    current = path.join(current, component);
    stat = await fs.lstat(current).catch((e) => {
      if (e.code !== 'ENOENT') throw e;
    });
    if (!stat) {
      invariant(
        ['new-directory', 'optional-file', 'optional-directory', 'new-file'].includes(access),
        'Workspace input missing',
      );
      break;
    }
    invariant(
      !stat.isSymbolicLink() && contains(root, await fs.realpath(current)),
      'Workspace link rejected',
    );
  }
  if (access.startsWith('new-')) invariant(!stat, 'Workspace destination already exists');
  else if (stat)
    invariant(
      access.endsWith('directory') ? stat.isDirectory() : stat.isFile(),
      'Workspace path has wrong type',
    );
  return dest;
}
export async function callTool(root, name, args) {
  const d = commandDescriptors.find((d) => d.name === name);
  invariant(
    d && args && typeof args === 'object' && !Array.isArray(args),
    'Unknown tool or invalid arguments',
  );
  const values = Object.create(null);
  for (const k of d.required) invariant(Object.hasOwn(args, k), `Missing argument: ${k}`);
  for (const [k, v] of Object.entries(args)) {
    invariant(Object.hasOwn(d.properties, k), 'Unsupported tool argument');
    const s = d.properties[k];
    invariant(
      (s.type === 'integer' ? Number.isSafeInteger(v) : typeof v === s.type) &&
        (typeof v !== 'number' || Number.isFinite(v)) &&
        (!s.minLength || v.trim().length >= s.minLength) &&
        (!s.enum || s.enum.includes(v)) &&
        (s.minimum == null || v >= s.minimum) &&
        (s.maximum == null || v <= s.maximum),
      `Invalid argument: ${k}`,
    );
    values[k] = s.access ? await scoped(root, v, s.access) : v;
  }
  const project = (values.project ??= root);
  if (['validate', 'review-plan', 'lint', 'export'].includes(d.command)) {
    await scoped(root, path.join(project, 'storyboard.v3.json'), 'file');
    await scoped(
      root,
      path.join(project, 'beat-events.v3.json'),
      d.command === 'review-plan' ? 'optional-file' : 'file',
    );
    for (const dir of ['assets', 'custom-scenes'])
      await scoped(root, path.join(project, dir), 'optional-directory');
  }
  if (values.video) await scoped(root, values.video + '.json', 'optional-file');
  let temp, target;
  try {
    if (d.command === 'align') {
      target = await scoped(root, path.join(project, 'alignment.v1.json'), 'new-file');
      temp = await fs.mkdtemp(path.join(project, '.align-'));
      values.out = path.join(temp, 'alignment.v1.json');
    }
    const argv = [cli, d.command, '--json'];
    for (const [k, v] of Object.entries({ ...values, ...d.fixed })) {
      if (typeof v === 'boolean') {
        if (v) argv.push('--' + k);
      } else argv.push(`--${k}=${v}`);
    }
    let output;
    try {
      output = (
        await run(process.execPath, argv, { cwd: root, windowsHide: true, maxBuffer: 16 * 1024 ** 2 })
      ).stdout;
    } catch (e) {
      if (!e.stdout) throw new Error('Local CLI failed');
      output = e.stdout;
    }
    const result = assertPublic(JSON.parse(output));
    if (target && result.passed !== false) await fs.copyFile(values.out, target, constants.COPYFILE_EXCL);
    return { content: [{ type: 'text', text: JSON.stringify(result) }], isError: result.passed === false };
  } finally {
    if (temp) await fs.rm(temp, { recursive: true, force: true });
  }
}
