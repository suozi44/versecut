import fs from 'node:fs/promises';
import path from 'node:path';
import { invariant, jsonText, round, unbom } from '../utils/io.mjs';

const stamp = '(?:\\d+:)?\\d+:\\d{2}(?:[.,]\\d{1,3})?';
export function timestamp(value) {
  const s = String(value).trim().replace(',', '.');
  invariant(new RegExp(`^${stamp}$`).test(s), `Invalid timestamp: ${s}`);
  const parts = s.split(':').map(Number);
  invariant(parts.at(-1) < 60 && (parts.length < 3 || parts[1] < 60), 'Timestamp component out of range');
  return round(parts.reduce((acc, n) => acc * 60 + n, 0));
}
export function checkWords(line, { allowOpen = false } = {}) {
  if (line.words === undefined) return;
  invariant(Array.isArray(line.words), 'words must be an array');
  if (!line.words.length) return; // Explicitly unaligned, not a claim about word timing.
  // ASR/JSON tokens often omit spaces. Keep the exact sentence AND tokens; only
  // whitespace already present in the authored sentence may separate two words.
  let cursor = 0;
  for (const w of line.words) {
    invariant(typeof w?.text === 'string' && typeof line.text === 'string', 'Invalid lyric/word text');
    if (!line.text.startsWith(w.text, cursor)) cursor += line.text.slice(cursor).match(/^\s*/u)[0].length;
    invariant(line.text.startsWith(w.text, cursor), `Word text does not reassemble lyric ${line.id || ''}`);
    cursor += w.text.length;
  }
  invariant(/^\s*$/u.test(line.text.slice(cursor)), `Word text does not reassemble lyric ${line.id || ''}`);
  let prev = line.startSec;
  for (const [i, w] of line.words.entries()) {
    invariant(
      typeof w.text === 'string' && w.text.length && Number.isFinite(w.startSec) && w.startSec >= prev - 1e-6,
      'Word order/start outside lyric',
    );
    if (allowOpen && i === line.words.length - 1 && w.endSec === null) continue;
    invariant(
      Number.isFinite(w.endSec) &&
        w.endSec > w.startSec &&
        (line.endSec == null || w.endSec <= line.endSec + 1e-6),
      'Word end outside lyric',
    );
    prev = w.endSec;
  }
}
// LRC [mm:ss:cc] is centiseconds; SRT/VTT hh:mm:ss stays unambiguous.
const lrcTime = (s) => timestamp(s.replace(/^(\d+):(\d{2}):(\d{2})$/, '$1:$2.$3'));
const cleanText = (s) =>
  s.replace(/<\/?[a-z][\w.:_-]*(?:\s[^>]*)?\s*\/?\s*>/gi, '').replace(/\{\\[^}]*\}/g, '');
function timedText(payload, startSec, delta = 0, parseStamp = timestamp) {
  const marks = [...payload.matchAll(new RegExp(`<(${stamp})>`, 'g'))];
  if (!marks.length) return { text: payload };
  const chunks = [],
    prefix = payload.slice(0, marks[0].index);
  if (prefix) chunks.push({ text: prefix, startSec, endSec: round(parseStamp(marks[0][1]) + delta) });
  let explicitEnd = null;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i],
      next = marks[i + 1],
      at = round(parseStamp(m[1]) + delta),
      text = payload.slice(m.index + m[0].length, next?.index);
    if (text) chunks.push({ text, startSec: at, endSec: next ? round(parseStamp(next[1]) + delta) : null });
    else if (!next) explicitEnd = at;
  }
  return { text: chunks.map((w) => w.text).join(''), words: chunks, _explicitEnd: explicitEnd };
}
function finish(rows, durationSec, markers = []) {
  rows.sort((a, b) => a.startSec - b.startSec);
  let nextDistinct = durationSec ?? null;
  let markerIndex = markers.length;
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (rows[i + 1] && rows[i + 1].startSec > row.startSec) nextDistinct = rows[i + 1].startSec;
    row.id ??= `L${String(i + 1).padStart(3, '0')}`;
    while (markerIndex && markers[markerIndex - 1] > row.startSec) markerIndex--;
    row.endSec ??=
      row._explicitEnd ??
      (markers[markerIndex] == null
        ? nextDistinct
        : Math.min(markers[markerIndex], nextDistinct ?? Infinity));
    delete row._explicitEnd;
    if (row.words?.length && row.words.at(-1).endSec == null) row.words.at(-1).endSec = row.endSec;
    invariant(row.endSec == null || row.endSec > row.startSec, 'Lyric end must follow start');
    checkWords(row, { allowOpen: true });
  }
  return rows;
}
function lrc(source, durationSec) {
  const tags = [],
    endMarkers = [],
    lines = source.split(/\r\n|\n|\r/),
    rows = [];
  for (const line of lines)
    for (const m of line.matchAll(/\[([A-Za-z][\w-]*):([^\]]*)\]/g)) tags.push({ key: m[1], value: m[2] });
  const offset = tags.filter((t) => t.key.toLowerCase() === 'offset').at(-1)?.value ?? '0';
  invariant(/^[+-]?\d+$/.test(offset.trim()), 'Invalid LRC offset');
  const shift = -Number(offset) / 1000;
  for (const line of lines) {
    const lead = line.match(new RegExp(`^\\s*((?:\\[${stamp}\\]\\s*)+)`));
    if (!lead) continue;
    const marks = [...lead[1].matchAll(new RegExp(`\\[(${stamp})\\]`, 'g'))],
      first = lrcTime(marks[0][1]);
    // Use the closing bracket, not a whitespace-consuming regex, to retain lyric text.
    const payload = cleanText(line.slice(line.lastIndexOf(']', lead[0].length - 1) + 1));
    for (const m of marks) {
      const t = lrcTime(m[1]),
        startSec = round(t + shift);
      invariant(startSec >= 0, 'LRC offset produces negative timestamp');
      if (!payload.trim()) {
        endMarkers.push(startSec);
        continue;
      }
      rows.push({ startSec, ...timedText(payload, startSec, shift + t - first, lrcTime) });
    }
  }
  invariant(rows.length, 'No timestamped LRC lines');
  return {
    schemaVersion: 3,
    format: 'lrc',
    metadata: { tags, offsetMs: Number(offset), endMarkers: endMarkers.sort((a, b) => a - b) },
    sourceText: source,
    lyrics: finish(rows, durationSec, endMarkers),
  };
}
function captions(source, format) {
  const blocks = source.split(/\r?\n[\t ]*\r?\n/),
    rows = [],
    metadataBlocks = [];
  for (const block of blocks) {
    const lines = block.replace(/\r/g, '').replace(/\n+$/, '').split('\n');
    if (/^(WEBVTT|NOTE(?:\s|$)|STYLE$|REGION$)/.test(lines[0])) {
      metadataBlocks.push(block);
      continue;
    }
    const ix = lines.findIndex((l) => l.includes('-->'));
    if (ix < 0) {
      if (block.trim()) metadataBlocks.push(block);
      continue;
    }
    const m = lines[ix].trim().match(new RegExp(`^(${stamp})\\s*-->\\s*(${stamp})(?:\\s+(.*))?$`));
    invariant(m, 'Malformed subtitle cue timing');
    const startSec = timestamp(m[1]),
      endSec = timestamp(m[2]),
      rawText = lines.slice(ix + 1).join('\n');
    const visible = cleanText(rawText)
      .replace(/<\/?(?:[biu]|c(?:\.[^> ]+)*|v(?:\s[^>]*)?|lang(?:\s[^>]*)?|ruby|rt)>/gi, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, '\u00a0')
      .replace(/&amp;/g, '&');
    const cueId = lines.slice(0, ix).join('\n');
    rows.push({
      ...(cueId ? { cueId } : {}),
      settings: m[3] || '',
      rawText,
      startSec,
      endSec,
      ...timedText(visible, startSec),
    });
  }
  invariant(rows.length, 'No timestamped subtitle cues');
  return {
    schemaVersion: 3,
    format,
    metadata: { blocks: metadataBlocks },
    sourceText: source,
    lyrics: finish(rows),
  };
}
export function parseLyrics(input, { format = 'lrc', durationSec } = {}) {
  if (ArrayBuffer.isView(input)) {
    const bytes = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
    const bom = bytes.subarray(0, 3).toString('hex');
    const encodings = bom.startsWith('fffe')
      ? ['utf-16le']
      : bom.startsWith('feff')
        ? ['utf-16be']
        : bom === 'efbbbf'
          ? ['utf-8']
          : ['utf-8', 'gb18030', 'big5'];
    for (const encoding of encodings) {
      let decoded;
      try {
        decoded = new TextDecoder(encoding, { fatal: true }).decode(bytes);
      } catch {
        continue;
      }
      const doc = parseLyrics(decoded, { format, durationSec });
      doc.metadata = { ...doc.metadata, encoding };
      return doc;
    }
    throw new Error(`Cannot decode lyrics as ${encodings.join(', ')}`);
  }
  if (typeof input === 'object' || format.toLowerCase() === 'json') {
    const value = typeof input === 'string' ? jsonText(input) : structuredClone(input);
    const doc = Array.isArray(value) ? { schemaVersion: 3, lyrics: value } : value;
    invariant(Array.isArray(doc?.lyrics), 'JSON must contain lyrics[]');
    doc.lyrics.forEach((line) => checkWords(line, { allowOpen: true }));
    return doc;
  }
  const source = unbom(input),
    fmt = format.toLowerCase();
  if (fmt === 'lrc') return lrc(source, durationSec);
  if (fmt === 'vtt' || fmt === 'srt') return captions(source, fmt);
  throw new Error('Supported lyric formats: LRC, SRT, VTT, JSON');
}
export async function importLyrics(file, options = {}) {
  return parseLyrics(await fs.readFile(file), { format: path.extname(file).slice(1), ...options });
}
