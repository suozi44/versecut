import { checkWords, parseLyrics, timestamp } from '../lyrics-parser.mjs';
import { assertPublic, invariant, round } from '../../utils/io.mjs';

export const BASES = ['source-audio-seconds', 'clip-local-seconds'];
const finite = Number.isFinite;
const key = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const named = (s) => typeof s === 'string' && s.trim().length > 0;
const eps = 1e-6;

// Preserve authored spelling/punctuation so a complete row can pass checkWords unchanged.
function tokens(row) {
  if (row.words?.length) {
    const texts = row.words.map((w) => w.text);
    if (
      texts.every((t) => named(t) && !/\s/u.test(t.trim())) &&
      texts.join('').replace(/\s/gu, '') === row.text.replace(/\s/gu, '')
    )
      return texts;
  }
  const units = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(row.text)
    ? [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(row.text)].map((x) => x.segment)
    : row.text.match(/\S+|\s+/gu);
  const result = [];
  let prefix = '';
  for (const unit of units ?? []) {
    if (key(unit)) {
      result.push(prefix + unit);
      prefix = '';
    } else if (result.length) result[result.length - 1] += unit;
    else prefix += unit;
  }
  if (!result.length && prefix) result.push(prefix);
  return result.map((w) => w.trim() || w);
}

// Use the line parser for the framing cues, NOT its inferred end for an open final word.
// Only a subsequent inline timestamp constitutes evidence of a word's endpoint.
function enhancedLrc(text, end) {
  const stamp = '(?:\\d+:)?\\d+:\\d{2}(?:[.,]\\d{1,3})?';
  const tag = new RegExp(`<(${stamp})>`, 'g');
  const rows = parseLyrics(text.replace(tag, ''), { durationSec: end }).lyrics;
  const byStart = new Map(rows.map((row) => [row.startSec, row]));
  const shift = -Number([...text.matchAll(/\[offset:([+-]?\d+)\]/gi)].at(-1)?.[1] || 0) / 1000;
  const words = [];
  for (const line of text.split(/\r\n|\n|\r/)) {
    const lead = line.match(new RegExp(`^\\s*((?:\\[${stamp}\\]\\s*)+)`));
    if (!lead) continue;
    const marks = [...line.matchAll(tag)],
      cues = [...lead[1].matchAll(new RegExp(`\\[(${stamp})\\]`, 'g'))];
    for (const cue of cues) {
      const delta = shift + timestamp(cue[1]) - timestamp(cues[0][1]);
      const row = byStart.get(round(timestamp(cue[1]) + shift));
      for (const [i, m] of marks.entries()) {
        const next = marks[i + 1],
          token = line.slice(m.index + m[0].length, next?.index);
        if (named(token)) {
          (row.words ??= []).push({ text: token });
          words.push({
            text: token,
            start: round(timestamp(m[1]) + delta),
            end: next ? round(timestamp(next[1]) + delta) : null,
          });
        }
        if (!next && !token.trim()) {
          if (row && timestamp(m[1]) + delta > row.startSec)
            row.endSec = Math.min(row.endSec, round(timestamp(m[1]) + delta));
        }
      }
    }
  }
  invariant(words.length, 'Expected enhanced LRC with inline word timestamps');
  return { lines: rows, words };
}

function candidate(w) {
  const text = w?.word ?? w?.text,
    confidence = w?.probability ?? w?.confidence ?? w?.score ?? null;
  invariant(named(text), 'Provider word missing text');
  invariant(
    confidence === null || (finite(confidence) && confidence >= 0 && confidence <= 1),
    'Invalid provider confidence',
  );
  return { text, key: key(text), startSec: w.startSec ?? w.start, endSec: w.endSec ?? w.end, confidence };
}
function readTimings(input, format, lo, hi) {
  const data = format === 'lrc' ? enhancedLrc(input, hi) : input;
  invariant(data && typeof data === 'object', 'Expected timings document');
  const ms = (n) => (finite(n) ? n / 1000 : null);
  const cpp = data.transcription?.map((g) => ({
    text: g.text,
    start: ms(g.offsets?.from),
    end: ms(g.offsets?.to),
    words: g.tokens
      ?.filter((t) => named(t.text) && !/^\[_.*_\]$/.test(t.text))
      .map((t) => ({ text: t.text, start: ms(t.offsets?.from), end: ms(t.offsets?.to), confidence: t.p })),
  }));
  const groups = data.lines ?? data.segments ?? cpp;
  invariant(groups == null || (Array.isArray(groups) && groups.length), 'Expected non-empty provider lines');
  if ((data.segments || cpp) && !data.words)
    invariant(
      groups.some((g) => g?.words?.length),
      'Whisper output has no word timestamps',
    );
  if (groups)
    invariant(
      groups.every((g) => g && (g.words === undefined || Array.isArray(g.words))),
      'Malformed timing groups',
    );
  const raw = data.words ?? groups?.flatMap((g) => g.words ?? []);
  invariant(
    Array.isArray(raw) && (raw.length || groups?.length),
    'Expected words[], lines[] or segments[].words[]',
  );
  const words = raw.map(candidate);
  // Flat provider output supplies no independent phrase boundaries. Use a single clip window.
  const framed = groups?.every((g) => finite(g.startSec ?? g.start) && finite(g.endSec ?? g.end));
  const lines = framed
    ? groups.map((g) => ({
        ...g,
        // Whisper segment indexes are not authored lyric IDs.
        id: data.segments && Number.isInteger(g.id) ? undefined : g.id,
        startSec: g.startSec ?? g.start,
        endSec: g.endSec ?? g.end,
        text: g.text ?? g.words?.map((w) => w.word ?? w.text).join(' '),
        words: g.words?.map(candidate),
      }))
    : [
        {
          startSec: lo,
          endSec: hi,
          text: words.map((w) => w.text.trim()).join(' '),
          words: words.map((w) => ({ text: w.text.trim() })),
        },
      ];
  return { words, lines };
}

export function normalizeAlignment({
  input,
  format = 'json',
  lyrics,
  audio,
  clipDurationSec,
  timeBase = input?.timeBase ?? BASES[0],
  provider,
  providerVersion,
  adapter = 'file',
}) {
  invariant(BASES.includes(timeBase), 'Unknown alignment time base');
  const { sha256, durationSec, sourceOffsetSec } = audio;
  invariant(
    /^[0-9a-f]{64}$/.test(sha256) &&
      finite(durationSec) &&
      finite(sourceOffsetSec) &&
      sourceOffsetSec >= 0 &&
      finite(clipDurationSec) &&
      clipDurationSec > 0 &&
      sourceOffsetSec + clipDurationSec <= durationSec + 0.001,
    'Invalid source audio interval',
  );
  const shift = timeBase === BASES[1] ? sourceOffsetSec : 0,
    lo = sourceOffsetSec - shift,
    hi = lo + clipDurationSec;
  const { words: candidates, lines: providerLines } = readTimings(input, format, lo, hi);
  // Authored lyrics always use source-audio seconds, independent of provider time base.
  const rows = lyrics ?? providerLines,
    lines = [],
    unresolved = [],
    ids = new Set();
  invariant(Array.isArray(rows) && rows.length, 'No lyric lines');
  // Index by onset for window lookup, but consume in original provider order (never repair reversals by sorting).
  const ordered = candidates
    .map((c, i) => i)
    .filter((i) => finite(candidates[i].startSec))
    .sort((a, b) => candidates[a].startSec - candidates[b].startSec);
  function lowerBound(time) {
    let low = 0,
      high = ordered.length;
    while (low < high) {
      const m = Math.floor((low + high) / 2);
      if (candidates[ordered[m]].startSec < time) low = m + 1;
      else high = m;
    }
    return low;
  }
  let previousEnd = lo,
    cursor = 0;
  for (const row of rows) {
    invariant(
      named(row?.text) && finite(row.startSec) && finite(row.endSec) && row.endSec > row.startSec,
      'Reliable lyric window required',
    );
    const startSec = round(row.startSec - (lyrics ? shift : 0)),
      endSec = round(row.endSec - (lyrics ? shift : 0));
    if (endSec <= lo || startSec >= hi) continue;
    invariant(
      startSec >= previousEnd - eps && endSec <= hi + eps,
      'Overlapping lyric windows or clip cuts through lyric',
    );
    previousEnd = endSec;
    const id = row.id ?? `L${lines.length + 1}`;
    invariant(named(id) && !ids.has(id), 'Duplicate or invalid lyric ID');
    ids.add(id);
    const targets = tokens(row),
      words = [];
    let last = startSec;
    // Window first: a repeated chorus or a noise token in the instrumental gap is not evidence here.
    const window = ordered
      .slice(lowerBound(startSec - eps), lowerBound(endSec))
      .filter((i) => i >= cursor)
      .sort((a, b) => a - b);
    let pos = 0;
    for (const text of targets) {
      // Punctuation-only authored tokens still need exact explicit evidence.
      const wanted = key(text) || text.trim().normalize('NFKC');
      let match;
      for (let p = pos; wanted && p < window.length && !match; p++) {
        const first = candidates[window[p]];
        let joined = '',
          end = last,
          scores = [];
        // Hyphenated authored words may correspond to consecutive provider tokens.
        // Never split one timestamp over several words, or consume an unmatched target's neighbor.
        for (let q = p; q < window.length; ++q) {
          const ix = window[q],
            c = candidates[ix];
          if (
            (q > p && ix !== window[q - 1] + 1) ||
            c.startSec < end - eps ||
            !finite(c.endSec) ||
            c.endSec <= c.startSec ||
            c.endSec > endSec + eps
          )
            break;
          joined += c.key || c.text.trim().normalize('NFKC');
          if (!wanted.startsWith(joined)) break;
          end = c.endSec;
          scores.push(c.confidence);
          if (joined === wanted) {
            match = {
              text,
              startSec: first.startSec,
              endSec: end,
              confidence: scores.includes(null) ? null : scores.reduce((min, s) => Math.min(min, s), 1),
              status: 'matched',
            };
            pos = q + 1;
            cursor = ix + 1;
            last = end;
            break;
          }
        }
      }
      if (!match)
        unresolved.push({ lineId: id, wordIndex: words.length, text, startSec: null, endSec: null });
      words.push(match ?? { text, startSec: null, endSec: null, confidence: null, status: 'unmatched' });
    }
    const count = words.filter((w) => w.status === 'matched').length;
    const line = {
      id,
      text: row.text,
      startSec,
      endSec,
      words,
      granularity: !count ? 'line' : count < words.length ? 'partial' : 'word',
    };
    if (line.granularity === 'word') checkWords(line);
    lines.push(line);
  }
  invariant(lines.length, 'No lyrics in selected interval');
  const meta = {
    name:
      provider ??
      input?.provider?.name ??
      (typeof input?.provider === 'string' ? input.provider : undefined) ??
      (format === 'lrc' ? 'enhanced-lrc' : 'unspecified'),
    version: providerVersion ?? input?.provider?.version ?? input?.providerVersion ?? 'unknown',
    adapter,
  };
  invariant(Object.values(meta).every(named), 'Invalid provider metadata');
  return assertPublic({
    schemaVersion: 1,
    status: 'needs-review',
    audio: { sha256, durationSec, sourceOffsetSec },
    clipDurationSec,
    timeBase,
    provider: meta,
    lines,
    unresolved,
  });
}
