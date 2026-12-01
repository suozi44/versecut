import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const unbom = (text) => String(text).replace(/^\uFEFF/, '');
export const jsonText = (text) => JSON.parse(unbom(text));
export async function readJsonSafe(file) {
  return jsonText(await fsp.readFile(file, 'utf8'));
}
export function invariant(condition, message) {
  if (!condition) throw new Error(message);
}
export const round = (n, digits = 6) => Number(n.toFixed(digits));
export const shaBytes = (bytes) => createHash('sha256').update(bytes).digest('hex');
export async function shaFile(file) {
  const hash = createHash('sha256');
  for await (const block of fs.createReadStream(file)) hash.update(block);
  return hash.digest('hex');
}
export function portable(name) {
  invariant(
    typeof name === 'string' && name.trim() && !/[\x00-\x1f:*?"<>|]/.test(name),
    'Expected a project-relative file name',
  );
  const rel = name.replaceAll('\\', '/');
  invariant(
    !rel.startsWith('/') && !rel.split('/').some((p) => !p || p === '.' || p === '..'),
    'Absolute or escaping project path rejected',
  );
  return rel;
}
export function contains(root, target) {
  const rel = path.relative(root, target);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}
// Follow symlinks before checking the boundary, not just the spelling of the input.
export async function projectFile(root, rel) {
  const base = await fsp.realpath(root),
    file = await fsp.realpath(path.join(base, portable(rel)));
  invariant(contains(base, file), 'Project path escapes through a link');
  return file;
}
export function privateString(s) {
  return (
    path.posix.isAbsolute(s) ||
    /(?:(?:^|[^A-Za-z0-9])[A-Za-z]:[\\/]|\\\\[^\\\s]+\\|file:\/\/|(?:^|[\s"'=])\/(?:Users|home|root|private|tmp|mnt|media|Volumes|var|opt|srv|workspace|data)\/)/i.test(
      s,
    )
  );
}
export function assertPublic(value) {
  if (typeof value === 'string')
    invariant(
      !privateString(value),
      'Private absolute path in public artifact; use a project-relative reference',
    );
  else if (value && typeof value === 'object')
    for (const [key, v] of Object.entries(value)) {
      assertPublic(key);
      assertPublic(v);
    }
  return value;
}
export function safeError(err, root = process.cwd()) {
  const display = (f) =>
    contains(root, f) ? path.relative(root, f).replaceAll('\\', '/') || '.' : path.basename(f);
  const s = String(err?.message ?? err)
    .trim()
    .replaceAll(path.resolve(root) + path.sep, '');
  if (err?.retainedPath)
    return `Output replacement failed (${err.code}); finished file retained beside destination: ${display(err.retainedPath)}`;
  if (err?.path && err?.code) return `${err.code}: ${display(err.path)}`;
  if (privateString(s) && s.includes('render.lock'))
    return `Another process owns cache ${path.basename(path.dirname(s.match(/[^ ]*render\.lock/)?.[0] ?? ''))}/render.lock; verify owner before --force-unlock`;
  return privateString(s)
    ? `Local file/tool error (${err?.code || 'see input paths and permissions'}); private location omitted`
    : s.slice(0, 1500);
}
export async function renameWithRetry(src, dst, { rename = fsp.rename, attempts = 10, wait = sleep } = {}) {
  for (let i = 0; ; i++)
    try {
      return await rename(src, dst);
    } catch (e) {
      if (!['EACCES', 'EPERM', 'EBUSY'].includes(e.code) || i + 1 >= attempts) throw e;
      await wait(Math.min(500, 15 * 2 ** i));
    }
}
export async function preflightOutput(out) {
  await fsp.mkdir(path.dirname(out), { recursive: true });
  await fsp.access(path.dirname(out), fs.constants.W_OK);
  try {
    const fd = await fsp.open(out, 'r+');
    await fd.close();
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}
export async function atomicWrite(file, bytes) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await fsp.writeFile(tmp, bytes, { flag: 'wx' });
    await renameWithRetry(tmp, file);
  } finally {
    await fsp.rm(tmp, { force: true });
  }
}
export async function writeJson(file, data) {
  await atomicWrite(file, JSON.stringify(assertPublic(data), null, 2) + '\n');
}
export const exists = async (file) => {
  try {
    await fsp.access(file);
    return true;
  } catch {
    return false;
  }
};
export async function protectOutput(out, inputs) {
  const resolve = async (f) => {
    try {
      return await fsp.realpath(f);
    } catch {
      return path.resolve(f);
    }
  };
  const dest = await resolve(out);
  for (const f of inputs.filter(Boolean)) {
    const source = await resolve(f);
    invariant(path.relative(source, dest) !== '', 'Refusing to overwrite a source/input file');
  }
}
export async function withTempOutput(out, fn) {
  await fsp.mkdir(path.dirname(out), { recursive: true });
  const tmp = path.join(path.dirname(out), `.${randomUUID()}${path.extname(out)}`);
  let retain = false;
  try {
    const result = await fn(tmp);
    try {
      await renameWithRetry(tmp, out);
    } catch (e) {
      retain = true;
      e.retainedPath = tmp;
      e.message += `; finished file retained: ${tmp}`;
      throw e;
    }
    return result;
  } finally {
    if (!retain) await fsp.rm(tmp, { force: true });
  }
}
