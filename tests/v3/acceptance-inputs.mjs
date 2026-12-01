// Fingerprint what the three runtime tests exercise, not machine paths, timestamps or generated movies.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { shaFile } from '../../skills/versecut/core/utils/io.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
export async function sourceStamp() {
  const files = [];
  async function walk(rel) {
    for (const e of await fs.readdir(path.join(root, rel), { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const name = `${rel}/${e.name}`;
      if (e.isDirectory()) await walk(name);
      else if (!/\.md$/i.test(e.name)) files.push(name);
    }
  }
  for (const rel of ['skills/versecut/core', 'skills/versecut/runtime', 'skills/versecut/styles']) await walk(rel);
  for (const f of ['storyboard.v3.json', 'storyboard.portrait.v3.json', 'beat-events.v3.json', 'lyrics.lrc', 'audio/demo-vocals.wav']) files.push(`skills/versecut/showcase/rainy-window-song/${f}`);
  for (const f of await fs.readdir(path.join(root, 'tests/v3'))) {
    if (f.endsWith('.test.mjs') || ['fixture.mjs', 'run-suite.mjs', 'showcase-pixels.mjs', 'optional-remotion.mjs'].includes(f)) files.push(`tests/v3/${f}`);
  }
  const h = createHash('sha256');
  for (const rel of files.sort()) h.update(rel + '\0' + await shaFile(path.join(root, rel)) + '\0');
  return h.digest('hex');
}
