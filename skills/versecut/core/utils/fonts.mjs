import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
export async function fontFingerprint(dirs) {
  const home = os.homedir();
  const winEnv = (name) => {
    if (process.env[name]) return process.env[name];
    const target = name.toLowerCase();
    for (const [k, v] of Object.entries(process.env)) if (k.toLowerCase() === target && v) return v;
    return undefined;
  };
  dirs ??=
    process.platform === 'win32'
      ? [
          path.join(winEnv('WINDIR') ?? 'C:' + path.sep + 'Windows', 'Fonts'),
          path.join(winEnv('LOCALAPPDATA') ?? home, 'Microsoft/Windows/Fonts'),
        ]
      : process.platform === 'darwin'
        ? ['/Library/Fonts', '/System/Library/Fonts', path.join(home, 'Library/Fonts')]
        : [
            '/usr/share/fonts',
            '/usr/local/share/fonts',
            path.join(home, '.fonts'),
            path.join(home, '.local/share/fonts'),
          ];
  const hash = createHash('sha256');
  async function walk(dir, prefix) {
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = prefix + '/' + ent.name,
        file = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(file, rel);
      else if (/\.(?:ttf|ttc|otf|woff2?)$/i.test(ent.name)) {
        const st = await fs.stat(file).catch(() => null);
        if (st) hash.update(JSON.stringify([rel, st.size, st.mtimeMs]));
      }
    }
  }
  for (const [i, dir] of dirs.entries()) await walk(dir, String(i));
  return hash.digest('hex');
}
