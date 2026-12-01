import { getAspectGeometry, resolveTransitionWindow } from '../../runtime/motion.mjs';
import { openStageBrowser } from '../render/browser.mjs';
import { loadProject, startStageServer, stageOptions } from '../render/project.mjs';
import { invariant } from '../utils/io.mjs';
const box = (r) => {
  if (!r) return null;
  const x = r.x ?? r.left,
    y = r.y ?? r.top,
    right = r.right ?? x + (r.w ?? r.width),
    bottom = r.bottom ?? y + (r.h ?? r.height);
  return [x, y, right, bottom].every(Number.isFinite) && right > x && bottom > y
    ? { x, y, right, bottom }
    : null;
};
const overlap = (a, b) =>
  Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1;
export function lintLayoutAudit(a, aspect) {
  const errors = [],
    w = a.viewport?.width,
    h = a.viewport?.height;
  if (
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    w <= 0 ||
    h <= 0 ||
    Math.abs(w / h - getAspectGeometry(aspect).width / getAspectGeometry(aspect).height) > 0.005
  )
    return { passed: false, errors: ['Invalid layout viewport/aspect'] };
  const zone = box(a.safeZone),
    geom = getAspectGeometry(aspect);
  if (!zone || !Array.isArray(a.lyrics) || !Array.isArray(a.heroes))
    return { passed: false, errors: ['Missing safeZone/DOM evidence'] };
  const g = geom.safeZone,
    edges = [g.left / geom.width, g.top / geom.height, g.right / geom.width, g.bottom / geom.height];
  const safe = {
    x: Math.max(zone.x, w * edges[0]),
    y: Math.max(zone.y, h * edges[1]),
    right: Math.min(zone.right, w * edges[2]),
    bottom: Math.min(zone.bottom, h * edges[3]),
  };
  const visible = (items, kind) =>
    items.flatMap((e) => {
      if (!Number.isFinite(e.opacity)) {
        errors.push(`Invalid opacity ${kind}:${e.id}`);
        return [];
      }
      if (e.opacity < (kind === 'hero' ? 0.05 : 0.08)) return [];
      const rect = box(e.rect);
      if (!rect) {
        errors.push(`Invalid DOM bounds ${kind}:${e.id}`);
        return [];
      }
      return [{ ...e, rect }];
    });
  const lyrics = visible(a.lyrics, 'lyric'),
    heroes = visible(a.heroes, 'hero');
  // A closeup may intentionally bleed outside the frame. Guard the hero's focal
  // centre rather than rejecting the edges of every full-body DOM anchor.
  for (const hero of heroes) {
    const r = hero.rect,
      cx = (r.x + r.right) / 2,
      cy = (r.y + r.bottom) / 2;
    if (cx < safe.x || cx > safe.right || cy < safe.y || cy > safe.bottom)
      errors.push(`Hero focal centre ${hero.id} outside ${aspect} platform safe zone`);
  }
  for (const l of visible(a.lyricBoxes ?? [], 'carrier')) {
    const r = l.rect;
    if (r.x < safe.x - 1 || r.y < safe.y - 1 || r.right > safe.right + 1 || r.bottom > safe.bottom + 1)
      errors.push(`Carrier ${l.id} outside ${aspect} platform safe zone`);
    for (const h of heroes) if (overlap(r, h.rect)) errors.push(`Carrier covers hero ${l.id}/${h.id}`);
  }
  for (const [i, l] of lyrics.entries()) {
    const r = l.rect;
    if (r.x < safe.x - 1 || r.y < safe.y - 1 || r.right > safe.right + 1 || r.bottom > safe.bottom + 1)
      errors.push(`Lyric ${l.id} outside ${aspect} platform safe zone`);
    if (
      l.tier === 'poem' &&
      (!Number.isFinite(l.fontSizePx) || Math.min(l.fontSizePx, r.bottom - r.y) + 0.5 < h * 0.03)
    )
      errors.push(`Poem ${l.id} effective text height <3%`);
    if (
      l.tier !== 'poem' &&
      (!Number.isFinite(l.fontSizePx) || Math.min(l.fontSizePx, r.bottom - r.y) + 0.5 < h * 0.05)
    )
      errors.push(`Lyric ${l.id} effective text height <5%`);
    for (const other of lyrics.slice(i + 1))
      if (overlap(r, other.rect)) errors.push(`Lyric overlap ${l.id}/${other.id}`);
    for (const hero of heroes) if (overlap(r, hero.rect)) errors.push(`Lyric covers hero ${l.id}/${hero.id}`);
  }
  return { passed: !errors.length, errors };
}
export function layoutFrames(board, total, fps, every = 0.5) {
  invariant(Number.isFinite(every) && every > 0, 'Invalid layout sample cadence');
  const set = new Set([0, total - 1]),
    start = board.range.startSec,
    add = (t) => set.add(Math.max(0, Math.min(total - 1, Math.round((t - start) * fps))));
  for (let f = 0; f < total; f += Math.max(1, Math.round(every * fps))) set.add(f);
  for (const line of [...board.lyrics, ...board.shots]) {
    add(line.startSec);
    add(line.startSec + 1 / fps);
    add((line.startSec + line.endSec) / 2);
    add(line.endSec - 1 / fps);
  }
  // transitionOut is rendered on the *incoming* shot. Check the composite, not just the seam.
  for (const [i, sh] of board.shots.entries()) {
    const win = resolveTransitionWindow(board.shots[i - 1], sh);
    if (win)
      for (const t of [
        win.startSec,
        win.startSec + 1 / fps,
        win.revealSec,
        (win.startSec + win.endSec) / 2,
        win.endSec - 1 / fps,
        win.endSec,
      ])
        add(t);
  }
  return [...set].sort((a, b) => a - b);
}
export async function runLayoutLint(opts = {}) {
  const p = await loadProject(opts),
    server = await startStageServer(p),
    issues = [],
    aspects = opts.aspects ?? ['16:9', '9:16'],
    stats = {};
  try {
    for (const aspect of aspects) {
      const stage = await openStageBrowser(stageOptions(p, server, { ...opts, aspect }));
      try {
        const frames = opts.frames ?? layoutFrames(p.board, stage.meta.totalFrames, p.fps, opts.every),
          seen = new Set(),
          styles = new Set();
        let live = 0;
        for (const frame of frames) {
          await stage.seek(frame);
          const a = await stage.layout();
          invariant(
            a.frame === frame && Math.abs(a.tSec - frame / p.fps) < 0.006,
            'Stale DOM layout audit frame/time',
          );
          styles.add(stage.meta.styleId);
          const r = lintLayoutAudit(a, aspect);
          for (const message of r.errors) issues.push({ aspect, frame, tSec: a.tSec, message });
          for (const l of a.lyrics || []) if (l.opacity >= 0.08) seen.add(l.id);
          if (a.lyrics?.some((l) => l.opacity >= 0.08) && !a.heroes?.some((h) => h.opacity >= 0.05))
            issues.push({
              aspect,
              frame,
              tSec: a.tSec,
              message: 'Missing hero DOM evidence on visible lyric',
            });
          if (a.lyrics?.length) live++;
        }
        if (!opts.frames)
          for (const l of p.board.lyrics)
            if (!seen.has(l.id))
              issues.push({ aspect, message: `No visible DOM evidence for lyric ${l.id}` });
        stats[aspect] = { frames: frames.length, withLyrics: live, styles: [...styles] };
      } finally {
        await stage.close().catch((e) => process.emitWarning(e.message));
      }
    }
    return { passed: issues.length === 0, issues, stats };
  } finally {
    await server.close().catch((e) => process.emitWarning(e.message));
  }
}
