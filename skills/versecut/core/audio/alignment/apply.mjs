import path from 'node:path';
import {
  invariant,
  assertPublic,
  exists,
  readJsonSafe,
  round,
  writeJson,
  projectFile,
} from '../../utils/io.mjs';
import { clipDuration, validateStoryboard, verifyAudio } from '../../schema/validate-storyboard.mjs';
import { checkWords } from '../lyrics-parser.mjs';
import { BASES } from './normalize.mjs';
import { protectArtifact } from './index.mjs';

const same = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6;
export async function applyAlignment({ projectRoot, input, confirm = false, out }) {
  invariant(typeof confirm === 'boolean', 'Confirmation must be an explicit flag');
  invariant(input, '--input alignment.v1.json required');
  const file = path.join(projectRoot, 'storyboard.v3.json'),
    beatsFile = path.join(projectRoot, 'beat-events.v3.json');
  const board = await readJsonSafe(file),
    beats = (await exists(beatsFile)) ? await readJsonSafe(beatsFile) : null;
  const doc = assertPublic(await readJsonSafe(input));
  invariant(
    doc?.schemaVersion === 1 &&
      doc.status === 'needs-review' &&
      BASES.includes(doc.timeBase) &&
      ['name', 'version', 'adapter'].every(
        (k) => typeof doc.provider?.[k] === 'string' && doc.provider[k].trim(),
      ),
    'Invalid alignment header',
  );
  const audio = await verifyAudio(board, projectRoot);
  invariant(doc.audio?.sha256 === board.audio.sha256, 'Alignment audio SHA-256 mismatch');
  invariant(
    same(doc.audio.sourceOffsetSec, board.audio.sourceOffsetSec) &&
      same(doc.audio.durationSec, board.audio.durationSec) &&
      same(doc.clipDurationSec, clipDuration(board)),
    'Alignment audio interval mismatch',
  );
  invariant(
    Array.isArray(doc.lines) && doc.lines.length && Array.isArray(doc.unresolved),
    'Missing alignment lines or unresolved list',
  );
  const shift = board.range.startSec - (doc.timeBase === BASES[0] ? board.audio.sourceOffsetSec : 0);
  const rows = new Map(board.lyrics.map((l) => [l.id, l])),
    upgraded = [],
    lineLevel = [],
    pending = new Map();
  for (const l of doc.lines) {
    const row = rows.get(l?.id);
    invariant(
      row &&
        Number.isFinite(l.startSec) &&
        Number.isFinite(l.endSec) &&
        l.text === row.text &&
        same(l.startSec + shift, row.startSec) &&
        same(l.endSec + shift, row.endSec),
      'Lyric ID, text or window does not match storyboard',
    );
    rows.delete(l.id);
    invariant(Array.isArray(l.words) && l.words.length, 'Missing alignment word inventory');
    let matched = [],
      prev = l.startSec,
      cursor = 0;
    for (const [index, w] of l.words.entries()) {
      invariant(typeof w?.text === 'string' && w.text.trim(), 'Missing aligned word text');
      if (!row.text.startsWith(w.text, cursor)) cursor += row.text.slice(cursor).match(/^\s*/u)[0].length;
      invariant(row.text.startsWith(w.text, cursor), 'Alignment word text mismatch');
      cursor += w.text.length;
      if (w.status === 'unmatched') {
        invariant(
          w.startSec === null && w.endSec === null && w.confidence === null,
          'Unmatched word must not have timing or confidence',
        );
        pending.set(JSON.stringify([l.id, index]), w.text);
        continue;
      }
      invariant(
        w.status === 'matched' &&
          (w.confidence === null ||
            (Number.isFinite(w.confidence) && w.confidence >= 0 && w.confidence <= 1)) &&
          Number.isFinite(w.startSec) &&
          Number.isFinite(w.endSec) &&
          w.startSec >= prev - 1e-6 &&
          w.endSec > w.startSec &&
          w.endSec <= l.endSec + 1e-6,
        'Invalid matched word timing or confidence',
      );
      prev = w.endSec;
      matched.push({ text: w.text, startSec: round(w.startSec + shift), endSec: round(w.endSec + shift) });
    }
    invariant(/^\s*$/u.test(row.text.slice(cursor)), 'Alignment words do not reassemble lyric');
    const expected = !matched.length ? 'line' : matched.length < l.words.length ? 'partial' : 'word';
    invariant(l.granularity === expected, 'Inconsistent alignment granularity');
    if (expected === 'word') {
      row.words = matched;
      checkWords(row);
      upgraded.push(row.id);
    } else {
      delete row.words;
      lineLevel.push(row.id);
    }
  }
  for (const u of doc.unresolved) {
    const k = JSON.stringify([u?.lineId, u?.wordIndex]);
    invariant(
      pending.has(k) && pending.get(k) === u.text && u.startSec === null && u.endSec === null,
      'Invalid unresolved entry',
    );
    pending.delete(k);
  }
  invariant(!pending.size, 'Missing unresolved entries');
  validateStoryboard(board, beats);
  if (out)
    await protectArtifact(out, projectRoot, [
      input,
      audio,
      board.customSceneModule && (await projectFile(projectRoot, board.customSceneModule)),
    ]);
  if (confirm) await writeJson(file, board);
  const report = {
    applied: confirm,
    requiresConfirmation: !confirm,
    upgraded,
    lineLevel,
    untouched: [...rows.keys()],
  };
  if (out) await writeJson(out, report);
  return report;
}
