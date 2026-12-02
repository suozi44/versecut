import path from 'node:path';
import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import { loadProject } from '../render/project.mjs';
import { renderVideo } from '../render/chunk-renderer.mjs';
import { decodeMono, ffmpeg, probe } from '../utils/media.mjs';
import { assertPublic, contains, invariant, projectFile, round, shaFile, writeJson } from '../utils/io.mjs';
import {
  mixAudio,
  synthOrganic,
  protectVocalBand,
  placeCue,
  findAttack,
  tailFade,
  isBannedPlasticSample,
} from '../audio/foley-mixer.mjs';
import { encodeWav, analyzeBgmHarmonyAt } from '../audio/dsp.mjs';

function timecode(sec) {
  const ms = Math.round(sec * 1000),
    pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
}
function timeline(board, start, duration) {
  const intersect = (rows) =>
    rows
      .filter((r) => r.endSec > start && r.startSec < start + duration)
      .map((r) => {
        const startSec = round(Math.max(0, r.startSec - start)),
          endSec = round(Math.min(duration, r.endSec - start));
        return { row: r, startSec, endSec, startTC: timecode(startSec), endTC: timecode(endSec) };
      });
  const escape = (s) =>
    s
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replace(/\r?\n\s*\n/g, '\n');
  const srt = intersect(board.lyrics)
    .filter((r) => r.startTC !== r.endTC)
    .map(({ row, startTC, endTC }, i) => `${i + 1}\n${startTC} --> ${endTC}\n${escape(row.text)}\n`)
    .join('\n');
  const meanings = new Map(board.lyrics.map((l) => [l.id, l.plainMeaning]));
  const shots = intersect(board.shots).map(({ row: s, ...clock }) => ({
    shotId: s.id,
    ...clock,
    styleId: s.styleId || board.style.styleId,
    framing: s.framing,
    sceneType: s.sceneType,
    transitionOut: s.transitionOut ?? null,
    lyricIds: s.lyricIds,
    plainMeaning: s.lyricIds.map((id) => meanings.get(id)).join('; '),
  }));
  const csvValue = (v) => {
    const raw = typeof v === 'string' ? v : JSON.stringify(v);
    // Preserve values in JSON; neutralize spreadsheet formulas in the human-facing sheet.
    return '"' + (/^\s*[=+@-]/.test(raw) ? "'" : '') + raw.replaceAll('"', '""') + '"';
  };
  const header =
    'shotId,startSec,endSec,startTC,endTC,styleId,framing,sceneType,transitionOut,lyricIds,plainMeaning';
  return {
    srt,
    shots,
    csv:
      [
        header,
        ...shots.map((s) =>
          header
            .split(',')
            .map((k) => csvValue(s[k]))
            .join(','),
        ),
      ].join('\r\n') + '\r\n',
  };
}

async function stem(file, p, cues, start, duration, offset) {
  const rate = 48000,
    bus = new Float32Array(Math.round(duration * rate));
  // Source drives pitch selection only. No source samples are routed to this mono bus.
  const guide = await decodeMono(p.audio, { start: offset, duration, rate: 16000 });
  for (const [i, cue] of cues.entries()) {
    invariant(
      !isBannedPlasticSample(cue.kind) && !isBannedPlasticSample(cue.sample),
      'Plastic UI foley rejected',
    );
    const atSec = cue.atSec - start,
      { pitchClass } = analyzeBgmHarmonyAt(guide, 16000, atSec);
    const raw = cue.sample
      ? await decodeMono(await projectFile(p.root, cue.sample), { rate, duration: cue.durSec ?? 5 })
      : synthOrganic(cue.kind, { rate, seed: i + 1, pitchClass, durSec: cue.durSec });
    placeCue(bus, tailFade(protectVocalBand(raw, rate), rate * 0.025), {
      rate,
      atSec,
      attackAt: cue.attackAt ?? findAttack(raw, rate),
      gainDb: cue.gainDb ?? -23,
    });
  }
  await fs.writeFile(file, encodeWav([tailFade(bus, rate * 0.02)], rate));
}

export async function exportEditKit(opts) {
  const p = await loadProject(opts),
    out = path.resolve(opts.outDir);
  const parent = path.dirname(out);
  await fs.mkdir(parent, { recursive: true });
  const actual = path.join(await fs.realpath(parent), path.basename(out));
  invariant(!contains(actual, await fs.realpath(p.root)), 'Cannot export over project or its parent');
  const stat = await fs.lstat(out).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
  });
  invariant(
    !stat || (stat.isDirectory() && !stat.isSymbolicLink() && !(await fs.readdir(out)).length),
    'Output must be a new or empty directory',
  );
  if (opts.cacheDir) {
    // Check aliases even when the last components do not exist yet.
    async function canonical(file) {
      try {
        return await fs.realpath(file);
      } catch (e) {
        if (e.code !== 'ENOENT') throw e;
        return path.join(await canonical(path.dirname(file)), path.basename(file));
      }
    }
    invariant(
      !contains(actual, await canonical(path.resolve(opts.cacheDir))),
      'Cache must be outside the delivery directory',
    );
  }
  const work = await fs.mkdtemp(path.join(parent, '.versecut-edit-'));
  const local = (name) => path.join(work, name),
    installed = [];
  let madeDir = false;
  try {
    const names = {
      videoClean: 'video-clean.mp4',
      audioVocalDry: 'audio-vocal-dry.wav',
      audioFoleyStem: 'audio-foley-stem.wav',
      subtitlesSrt: 'subtitles.srt',
      shotSheetCsv: 'shot-sheet.csv',
      shotSheetJson: 'shot-sheet.json',
    };
    const r = await renderVideo({
      ...opts,
      out: local(names.videoClean),
      cacheDir: opts.cacheDir ?? local('cache'),
      pictureOnly: true,
      noSubtitles: true,
      foley: false,
    });
    const { fps, frames, width, height, sourceOffsetSec, clipDurationSec: durationSec } = r;
    const clipStartSec = r.firstFrame / fps,
      start = p.board.range.startSec + clipStartSec;
    const current = await loadProject(opts);
    invariant(
      current.storyboardSha256 === p.storyboardSha256 &&
        current.beatsSha256 === p.beatsSha256 &&
        r.audioSha256 === p.board.audio.sha256,
      'Project changed during export',
    );
    await mixAudio({
      audio: p.audio,
      out: local('source-slice.wav'),
      sourceOffsetSec,
      duration: durationSec,
      enabled: false,
    });
    // A whole-source WAV can be copied by mixAudio; discard private BWF/INFO tags,
    // cover art and other streams instead of distributing the original container.
    const dryCodec = (await probe(local('source-slice.wav'))).audio.codec_name;
    await ffmpeg(
      [
        '-loglevel',
        'error',
        '-i',
        local('source-slice.wav'),
        '-map',
        '0:a:0',
        '-map_metadata',
        '-1',
        '-map_chapters',
        '-1',
        '-c:a',
        dryCodec.startsWith('pcm_') ? 'copy' : 'pcm_f32le',
        local(names.audioVocalDry),
      ],
      { durationSec },
    );
    const cues = opts.foley
      ? p.board.optionalFoley.filter((e) => e.atSec >= start && e.atSec < start + durationSec)
      : [];
    if (cues.length) await stem(local(names.audioFoleyStem), p, cues, start, durationSec, sourceOffsetSec);
    const { srt, csv, shots } = timeline(p.board, start, durationSec);
    await fs.writeFile(local(names.subtitlesSrt), srt);
    await fs.writeFile(local(names.shotSheetCsv), csv);
    await writeJson(local(names.shotSheetJson), shots);
    const files = {};
    for (const [key, name] of Object.entries(names)) {
      if (key === 'audioFoleyStem' && !cues.length) {
        files[key] = null;
        continue;
      }
      const file = local(name),
        entry = (files[key] = { path: name, bytes: (await fs.stat(file)).size, sha256: await shaFile(file) });
      if (/\.(wav|mp4)$/.test(name)) {
        entry.durationSec = (await probe(file)).durationSec;
        invariant(Math.abs(entry.durationSec - frames / fps) <= 1 / fps, 'Edit-kit media clock mismatch');
        if (key === 'videoClean') entry.frames = frames;
      }
    }
    const manifest = assertPublic({
      schemaVersion: 1,
      format: 'edit-kit',
      createdAt: new Date().toISOString(),
      project: {
        storyboardFile: path.basename(p.storyboardPath),
        storyboardSha256: p.storyboardSha256,
        audioSha256: p.board.audio.sha256,
        beatsSha256: p.beatsSha256,
      },
      spec: {
        aspect: opts.aspect ?? p.board.aspect,
        fps,
        width,
        height,
        clipStartSec: round(clipStartSec),
        clipEndSec: round(clipStartSec + durationSec),
        durationSec,
        frames,
        sourceOffsetSec,
        cleanVideo: true,
        foleyStemIncluded: !!cues.length,
      },
      files,
    });
    await writeJson(local('manifest.v1.json'), manifest);
    if (!stat) {
      await fs.mkdir(out);
      madeDir = true;
    }
    invariant(
      (await fs.lstat(out)).isDirectory() && !(await fs.readdir(out)).length,
      'Output changed during export',
    );
    // Exclusive copies work on volumes without hard links; commit marker always goes last.
    for (const name of [
      ...Object.values(files)
        .filter(Boolean)
        .map((e) => e.path),
      'manifest.v1.json',
    ]) {
      await fs.copyFile(local(name), path.join(out, name), constants.COPYFILE_EXCL);
      installed.push(name);
    }
    return manifest;
  } catch (e) {
    for (const name of installed) await fs.unlink(path.join(out, name)).catch(() => {});
    if (madeDir) await fs.rmdir(out).catch(() => {});
    throw e;
  } finally {
    await fs.rm(work, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  }
}
