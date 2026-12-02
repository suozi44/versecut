import fs from 'node:fs/promises';
import path from 'node:path';
import { STYLE_IDS } from '../schema/validate-storyboard.mjs';
import { loadProject, startStageServer, stageOptions } from './project.mjs';
import { openStageBrowser } from './browser.mjs';
import { atomicWrite, writeJson, shaBytes, invariant } from '../utils/io.mjs';
import { ffmpeg } from '../utils/media.mjs';
const STYLE_META = {
  'editorial-paper': ['01', 'Warm Editorial Paper', '暖纸电影诗集'],
  'starlight-noir': ['02', 'Starlight Noir', '深海星云机制'],
  'papercraft-diorama': ['03', 'Papercraft Diorama', '纸艺立体光箱'],
  'ink-vermilion': ['04', 'Ink & Vermilion', '生宣写意水墨'],
  'risograph-zine': ['05', 'Risograph Zine', '孔版独立画报'],
  'pixel-cinema': ['06', 'Pixel Cinema', '像素电影院'],
  'collage-stopmotion': ['07', 'Collage Stop-Motion', '杂志拼贴定格'],
  'ukiyoe-woodblock': ['08', 'Ukiyo-e Woodblock', '和纸木版浮世绘'],
  'rubber-hose-film': ['09', '1930s Rubber Hose', '复古胶片卡通'],
  'one-line-kinetic': ['10', 'One-Line Poetry', '一笔画与手书'],
  'shadow-puppet': ['11', 'Shadow Puppet Theater', '中国传统皮影戏'],
};
function assertOutsideTransitionWindow(board, fps, frame, marginSec = 0.4) {
  const storySec = Number(board?.range?.startSec ?? 0) + frame / fps;
  const shots = Array.isArray(board?.shots) ? board.shots : [];
  for (let i = 1; i < shots.length; i++) {
    const sh = shots[i];
    const prev = shots[i - 1];
    const tr = sh?.transitionIn ?? prev?.transitionOut ?? sh?.transition ?? prev?.transition;
    const trType = typeof tr === 'string' ? tr : tr?.type;
    const dur = Number(typeof tr === 'object' ? (tr?.durationSec ?? tr?.durSec) : 0.72);
    const half = trType && trType !== 'cut' ? Math.max(0.36, (Number.isFinite(dur) ? dur : 0.72) / 2) : 0;
    const cutSec = Number(sh?.startSec);
    if (Number.isFinite(cutSec) && Math.abs(storySec - cutSec) < half + marginSec) {
      throw new Error(
        `Gallery frame ${frame} (${storySec.toFixed(2)}s) falls within ${marginSec}s of transition boundary ${cutSec.toFixed(2)}s (${sh.id}); pick a clean mid-shot lyric frame`,
      );
    }
  }
}

export async function buildGallery(opts = {}) {
  const p = await loadProject(opts),
    server = await startStageServer(p),
    dir = path.resolve(opts.outDir ?? path.join(p.root, 'gallery'));
  try {
    const stage = await openStageBrowser(stageOptions(p, server));
    try {
      await fs.mkdir(dir, { recursive: true });
      const first = p.board.lyrics[0],
        defaultFrame =
          opts.frame ??
          Math.min(
            stage.meta.totalFrames - 1,
            Math.round(((first.startSec + first.endSec) / 2 - p.board.range.startSec) * p.fps),
          ),
        framesByStyle = opts.framesByStyle && typeof opts.framesByStyle === 'object' ? opts.framesByStyle : null,
        items = [],
        seen = new Set();
      for (const [i, id] of STYLE_IDS.entries()) {
        const styleFrame = framesByStyle && Number.isInteger(framesByStyle[id]) ? framesByStyle[id] : defaultFrame;
        if (framesByStyle || opts.strictCleanFrame) {
          assertOutsideTransitionWindow(p.board, p.fps, styleFrame, 0.4);
        }
        await stage.setStyle(id, opts.overrides ?? {});
        await stage.seek(styleFrame);
        const full = `${id}.png`,
          square = `square-${String(i).padStart(2, '0')}.png`;
        const image = await stage.still(),
          digest = shaBytes(image);
        invariant(
          !seen.has(digest),
          `Style ${id} produced a duplicate frame; choose an illuminated, active lyric frame`,
        );
        seen.add(digest);
        await atomicWrite(path.join(dir, full), image);
        await ffmpeg([
          '-loglevel',
          'error',
          '-i',
          path.join(dir, full),
          '-vf',
          "crop='min(iw,ih)':'min(iw,ih)',scale=360:360",
          '-threads',
          '1',
          '-frames:v',
          '1',
          path.join(dir, square),
        ]);
        items.push({ styleId: id, frame: styleFrame, full, square });
      }
      const frame = defaultFrame;
      const wall = 'comparison.png';
      await ffmpeg([
        '-loglevel',
        'error',
        '-framerate',
        '1',
        '-i',
        path.join(dir, 'square-%02d.png'),
        '-vf',
        `tile=4x${Math.ceil(items.length / 4)}:nb_frames=${items.length}:padding=4:color=black`,
        '-threads',
        '1',
        '-frames:v',
        '1',
        path.join(dir, wall),
      ]);
      const cardsHtml = items
        .map((i) => {
          const [num, en, zh] = STYLE_META[i.styleId] || ['··', i.styleId, ''];
          return `<figure class="card" data-full="${i.full}" data-id="${i.styleId}"><a class="thumb" href="${i.full}" target="_blank" rel="noopener"><img src="${i.full}" alt="${i.styleId}" loading="lazy"><span class="badge">${num}</span></a><figcaption><div class="names"><strong>${en}</strong><span>${zh}</span></div><button type="button" class="copy" data-copy="--style ${i.styleId}">--style ${i.styleId}</button></figcaption></figure>`;
        })
        .join('');
      await atomicWrite(
        path.join(dir, 'index.html'),
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Versecut (词镜) · Eleven Native Editions</title><style>:root{--bg:#131217;--card:#1C1A22;--border:rgba(250,249,245,.13);--text:#FAF9F5;--muted:#A8A39A;--accent:#D97757;--gold:#F2C46B}*{box-sizing:border-box}body{margin:0;padding:36px clamp(20px,4vw,56px) 56px;background:radial-gradient(ellipse 70% 50% at 50% 0%,rgba(217,119,87,.12),transparent 65%),var(--bg);color:var(--text);font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif}header{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;padding-bottom:20px;margin-bottom:28px;border-bottom:1px solid var(--border)}h1{margin:0;font-family:Georgia,'Source Han Serif SC',serif;font-size:clamp(24px,3vw,36px);letter-spacing:.03em}h1 span{color:var(--accent);font-size:.66em;margin-left:8px}p.meta{margin:6px 0 0;font:13px/1.5 ui-monospace,Consolas,monospace;color:var(--muted)}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:22px}.card{margin:0;background:var(--card);border:1px solid var(--border);border-radius:14px;overflow:hidden;box-shadow:0 16px 38px rgba(0,0,0,.42);transition:transform .16s ease,border-color .16s ease}.card:hover{transform:translateY(-3px);border-color:rgba(217,119,87,.62)}.thumb{display:block;position:relative;aspect-ratio:${stage.meta.aspect.replace(':', '/')};background:#0C0B10;overflow:hidden}.thumb img{width:100%;height:100%;object-fit:contain;display:block}.badge{position:absolute;left:10px;top:10px;padding:3px 9px;border-radius:6px;background:rgba(19,18,23,.82);border:1px solid var(--border);font:700 12px ui-monospace,Consolas,monospace;color:var(--gold)}figcaption{padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px}.names{display:flex;flex-direction:column;gap:2px;min-width:0}.names strong{font-family:Georgia,serif;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.names span{font-size:12.5px;color:var(--muted)}.copy{background:rgba(250,249,245,.06);color:var(--gold);border:1px solid var(--border);border-radius:8px;padding:6px 10px;font:11.5px ui-monospace,Consolas,monospace;cursor:pointer;white-space:nowrap}.copy:hover{border-color:var(--accent);color:var(--text)}</style></head><body><header><div><h1>Versecut · Eleven Native Editions<span>词镜十一风</span></h1><p class="meta">FRAME ${frame} · CLICK ANY EDITION FOR 1:1 NATIVE PIXELS · CLICK TAG TO COPY CLI FLAG</p></div></header><main>${cardsHtml}</main><script>document.addEventListener('click',e=>{const b=e.target.closest('.copy');if(!b)return;const v=b.dataset.copy;navigator.clipboard?.writeText(v).then(()=>{const t=b.textContent;b.textContent='Copied!';setTimeout(()=>b.textContent=t,1000);});});</script></body></html>`,
      );
      const report = { index: 'index.html', wall, items };
      await writeJson(path.join(dir, 'gallery.v3.json'), report);
      return report;
    } finally {
      await stage.close().catch((e) => process.emitWarning(e.message));
    }
  } finally {
    await server.close().catch((e) => process.emitWarning(e.message));
  }
}
