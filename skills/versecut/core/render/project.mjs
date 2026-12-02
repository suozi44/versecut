import { planLyricLines } from '../../runtime/lyrics-layer.mjs';
import { convertCameraKeysForAspect, SUPPORTED_ASPECTS } from '../../runtime/motion.mjs';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import {
  invariant,
  jsonText,
  shaBytes,
  projectFile,
  shaFile,
  exists,
  assertPublic,
} from '../utils/io.mjs';
import { validateStoryboard, verifyAudio, clipDuration } from '../schema/validate-storyboard.mjs';
export const skillDefault = fileURLToPath(new URL('../../', import.meta.url));
export async function loadProject({
  projectRoot = '.',
  storyboardPath,
  beatsPath,
  skillRoot = skillDefault,
  withBeats = true,
} = {}) {
  const root = path.resolve(projectRoot);
  storyboardPath = path.resolve(storyboardPath ?? path.join(root, 'storyboard.v3.json'));
  beatsPath = withBeats ? path.resolve(beatsPath ?? path.join(root, 'beat-events.v3.json')) : null;
  // Parse and hash the same snapshot. A concurrent save cannot bind a new digest to an old board.
  const [sb, bb] = await Promise.all([
    fsp.readFile(storyboardPath),
    beatsPath && fsp.readFile(beatsPath),
  ]);
  const board = jsonText(sb.toString('utf8')),
    beats = bb ? jsonText(bb.toString('utf8')) : null;
  try {
    validateStoryboard(board, beats);
  } catch (e) {
    e.exitCode = 1;
    throw e;
  }
  if (beats) assertPublic(beats);
  const audio = await verifyAudio(board, root).catch((e) => {
    if (/mismatch/i.test(e.message)) e.exitCode = 1;
    throw e;
  });
  return {
    root,
    storyboardPath,
    beatsPath,
    storyboardSha256: shaBytes(sb),
    beatsSha256: bb ? shaBytes(bb) : null,
    skillRoot: path.resolve(skillRoot),
    board,
    beats,
    audio,
    duration: clipDuration(board),
    fps: board.fps ?? 30,
  };
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
};
// Camera x/y are authored in the board's native stage pixels. Preserve normalized
// framing on an alternate-aspect review/render without modifying the authored file.
export function boardForAspect(board, aspect = board.aspect) {
  invariant(SUPPORTED_ASPECTS.includes(aspect), 'Invalid target aspect');
  if (aspect !== board.aspect)
    for (const l of board.lyrics) {
      const p = planLyricLines(l.text, { aspect, tier: l.tier });
      invariant(p.fits, `Lyric ${l.id} does not fit ${aspect}: ${p.reason}`);
    }
  return aspect === board.aspect
    ? board
    : {
        ...board,
        aspect,
        cameraKeys: convertCameraKeysForAspect(board.cameraKeys, board.aspect, aspect),
      };
}
// Keep the requested global override separate from the expected style at frame zero.
// The first shot need not use the board default. The native stage treats a request for
// the default as timeline playback, and a different explicit style as a global lock.
export function stageOptions(p, server, opts = {}) {
  const base = p.board.style.styleId,
    forced = opts.styleId && opts.styleId !== base ? opts.styleId : null;
  const shotStyles = p.board.shots.some((sh) => sh.styleId)
    ? p.board.shots.map((sh) => ({
        startSec: sh.startSec,
        endSec: sh.endSec,
        transitionOut: sh.transitionOut,
        styleId: sh.styleId || base,
      }))
    : undefined;
  return {
    url: server.url(opts),
    aspect: opts.aspect ?? p.board.aspect,
    fps: p.fps,
    styleId: forced ?? shotStyles?.[0].styleId ?? base,
    initialLock: forced,
    shotStyles,
    rangeStart: p.board.range.startSec,
  };
}
export function computeStoryboardDigest(p) {
  return p.storyboardSha256 ?? shaBytes(JSON.stringify(p.board));
}

// Public review identity; filesystem paths stay local, including explicit --storyboard overrides.
export async function projectReviewContext(p) {
  const { board, fps, duration } = p;
  const customSceneModule = board.customSceneModule ?? null;
  return {
    schemaVersion: 1,
    project: {
      storyboardFile: path.basename(p.storyboardPath ?? 'storyboard.v3.json'),
      storyboardSha256: computeStoryboardDigest(p),
      beatsSha256: p.beats ? (p.beatsSha256 ?? shaBytes(JSON.stringify(p.beats))) : null,
      audioPath: board.audio.path,
      audioSha256: board.audio.sha256, // verified against the actual source by loadProject
      customSceneModule,
      customSceneSha256: customSceneModule
        ? await shaFile(await projectFile(p.root, customSceneModule))
        : null,
    },
    authored: {
      title: board.title,
      aspect: board.aspect,
      fps,
      range: { ...board.range },
      sourceOffsetSec: board.audio.sourceOffsetSec,
      durationSec: duration,
      totalFrames: Math.max(1, Math.round(duration * fps)),
      styleId: board.style.styleId,
    },
  };
}

export async function startStageServer(p) {
  const context = await projectReviewContext(p);
  const virtual = new Map([
    ['/project/review-context.v1.json', context],
    ['/project/storyboard.v3.json', p.board],
    ['/project/lyrics.v3.json', { schemaVersion: 3, lyrics: p.board.lyrics }],
    ['/project/beat-events.v3.json', p.beats],
  ]);
  const s = http.createServer(async (req, res) => {
    const end = (code) => {
      res.writeHead(code);
      res.end();
    };
    try {
      if (!['GET', 'HEAD'].includes(req.method)) return end(405);
      if (req.headers.host !== new URL(base).host || (req.headers.origin && req.headers.origin !== base))
        return end(403);
      const name = decodeURIComponent((req.url || '').split('?')[0]);
      if (!name.startsWith('/') || name.includes('\\') || name.split('/').some((q) => q.startsWith('.')))
        return end(403);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'self'",
      );
      if (virtual.has(name)) {
        res.setHeader('Content-Type', mime['.json']);
        const payload =
          name === '/project/storyboard.v3.json'
            ? boardForAspect(p.board, new URL(req.url, base).searchParams.get('aspect') ?? p.board.aspect)
            : virtual.get(name);
        res.end(req.method === 'HEAD' ? undefined : JSON.stringify(payload));
        return;
      }
      let file;
      if (/^\/skill\/(runtime|styles)\//.test(name))
        file = await projectFile(p.skillRoot, name.slice('/skill/'.length));
      else if (
        name === `/project/${p.board.audio.path.replaceAll('\\', '/')}` ||
        name.startsWith('/project/assets/') ||
        name.startsWith('/project/custom-scenes/')
      )
        file = await projectFile(p.root, name.slice(9));
      else return end(404);
      const stat = await fsp.stat(file);
      if (!stat.isFile()) return end(404);
      res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
      res.setHeader('Accept-Ranges', 'bytes');
      let start = 0,
        finish = stat.size - 1;
      if (req.headers.range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (!m || (!m[1] && !m[2])) return end(416);
        if (m[1]) {
          start = Number(m[1]);
          if (m[2]) finish = Math.min(finish, Number(m[2]));
        } else start = Math.max(0, stat.size - Number(m[2]));
        if (start > finish || start >= stat.size) {
          res.setHeader('Content-Range', `bytes */${stat.size}`);
          return end(416);
        }
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${finish}/${stat.size}`);
      }
      res.setHeader('Content-Length', Math.max(0, finish - start + 1));
      if (req.method === 'HEAD' || !stat.size) return res.end();
      const stream = fs.createReadStream(file, { start, end: finish });
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      if (!res.headersSent) end(404);
      else res.destroy();
    }
  });
  let base;
  await new Promise((resolve, reject) => {
    s.once('error', reject);
    s.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${s.address().port}`;
  return {
    base,
    context,
    previewUrl({ aspect, styleId, guides } = {}) {
      const u = new URL('/skill/runtime/preview.html', base);
      u.searchParams.set('storyboard', '/project/storyboard.v3.json');
      if (p.beats) u.searchParams.set('beats', '/project/beat-events.v3.json');
      u.searchParams.set('lyrics', '/project/lyrics.v3.json');
      u.searchParams.set(
        'audio',
        '/project/' +
          p.board.audio.path.replaceAll('\\', '/').split('/').map(encodeURIComponent).join('/'),
      );
      u.searchParams.set('reviewContext', '/project/review-context.v1.json');
      if (aspect && aspect !== p.board.aspect) {
        invariant(SUPPORTED_ASPECTS.includes(aspect), 'Invalid preview aspect');
        u.searchParams.set('aspect', aspect);
      }
      if (styleId) u.searchParams.set('style', styleId);
      if (guides) u.searchParams.set('guides', '1');
      return u.href;
    },
    url({ aspect = p.board.aspect, styleId = p.board.style.styleId, noSubtitles = false } = {}) {
      const u = new URL('/skill/runtime/preview.html', base);
      u.search = new URLSearchParams({
        render: '1',
        fps: String(p.fps),
        aspect,
        style: styleId,
        storyboard: '/project/storyboard.v3.json?aspect=' + encodeURIComponent(aspect),
        beats: '/project/beat-events.v3.json',
        lyrics: '/project/lyrics.v3.json',
      }).toString();
      if (noSubtitles === true) u.searchParams.set('subtitles', '0');
      return u.href;
    },
    async close() {
      const done = new Promise((resolve) => s.close(resolve));
      s.closeAllConnections();
      await done;
    },
  };
}
async function hashTree(root, rel, h) {
  if (!(await exists(path.join(root, rel)))) return;
  const entries = await fsp.readdir(path.join(root, rel), { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const key = `${rel}/${e.name}`;
    invariant(!e.isSymbolicLink(), 'Render input trees cannot contain symlinks');
    if (e.isDirectory()) await hashTree(root, key, h);
    else if (e.isFile()) h.update(key + '\0' + (await shaFile(path.join(root, key))) + '\0');
  }
}
export async function cacheKey(p, options) {
  const h = createHash('sha256');
  h.update(JSON.stringify([p.board, p.beats, options]));
  for (const rel of ['runtime', 'styles']) await hashTree(p.skillRoot, rel, h);
  await hashTree(p.root, 'assets', h);
  await hashTree(p.root, 'custom-scenes', h);
  await hashTree(skillDefault, 'core', h);
  return h.digest('hex');
}
