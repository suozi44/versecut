import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeAlignment } from '../../skills/versecut/core/audio/alignment/normalize.mjs';

const fixture = JSON.parse(await readFile(new URL('./benchmark.v1.json', import.meta.url), 'utf8'));
assert.equal(fixture.schemaVersion, 1);
assert.deepEqual(fixture.cases.map((c) => c.id).sort(), [
  'held-vocal-notes',
  'instrumental-gap',
  'missing-words',
  'non-zero-start',
  'provider-failure',
  'repeated-chorus',
]);
const errors = [],
  cases = [];
for (const c of fixture.cases) {
  const sourceOffsetSec = c.offset ?? 0,
    duration = c.duration ?? 1;
  const common = {
    audio: { sha256: '0'.repeat(64), durationSec: sourceOffsetSec + duration, sourceOffsetSec },
    clipDurationSec: duration,
    timeBase: c.timeBase,
  };
  if (c.error) assert.throws(() => normalizeAlignment({ ...common, input: c.input }), new RegExp(c.error));
  else {
    const doc = normalizeAlignment({
      ...common,
      input: { words: c.candidates.map(([text, start, end]) => ({ text, start, end })) },
      lyrics: c.rows.map(([id, startSec, endSec, text]) => ({ id, startSec, endSec, text })),
    });
    let missing = [];
    assert.equal(doc.lines.length, c.gold.length);
    for (const [i, line] of doc.lines.entries()) {
      const gold = c.gold[i];
      assert.equal(line.id, c.rows[i][0]);
      assert.equal(line.words.length, gold.length);
      for (const [j, [text, onset, heldEnd]] of gold.entries()) {
        const w = line.words[j];
        assert.equal(w.text, text);
        if (onset === null) {
          assert.equal(w.status, 'unmatched');
          assert.equal(w.startSec, null);
          assert.equal(w.endSec, null);
          missing.push({ lineId: line.id, wordIndex: j, text, startSec: null, endSec: null });
        } else {
          assert.equal(w.status, 'matched');
          const shift = doc.timeBase === 'clip-local-seconds' ? sourceOffsetSec : 0;
          errors.push(Math.round(Math.abs(w.startSec + shift - onset) * 1000));
          if (heldEnd !== undefined) assert.equal(w.endSec + shift, heldEnd);
        }
      }
      const n = gold.filter(([, t]) => t !== null).length;
      assert.equal(line.granularity, !n ? 'line' : n < gold.length ? 'partial' : 'word');
    }
    assert.deepEqual(doc.unresolved, missing);
  }
  cases.push(c.id);
}
errors.sort((a, b) => a - b);
const percentile = (p) => errors[Math.ceil(p * errors.length) - 1];
const result = {
  cases,
  matchedWords: errors.length,
  p50OnsetErrorMs: percentile(0.5),
  p90OnsetErrorMs: percentile(0.9),
  maxOnsetErrorMs: errors.at(-1),
};
assert.ok(result.p90OnsetErrorMs <= 120, 'P90 onset error exceeds 120 ms');
console.log(JSON.stringify(result, null, 2));
