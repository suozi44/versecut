import { STYLE_IDS, resolveStyle } from '../../styles/index.mjs';
import { getAspectGeometry } from '../../runtime/motion.mjs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { findTool, run } from './media.mjs';
import { exists, readJsonSafe, safeError } from './io.mjs';
import { skillDefault } from '../render/project.mjs';
import { openBrowser } from '../render/browser.mjs';
import { remotionHost } from '../render/remotion.mjs';
export async function doctor({ projectRoot = '.', skillRoot = skillDefault, compare } = {}) {
  const checks = {
    node: {
      required: true,
      ok: Number(process.versions.node.split('.')[0]) >= 18,
      version: process.versions.node,
      proves: 'running Node ESM process',
      notProven: 'separate installer requirements',
    },
  };
  try {
    const [ff, fp, c] = await Promise.all([
      run(findTool('ffmpeg'), ['-version']),
      run(findTool('ffprobe'), ['-version']),
      run(findTool('ffmpeg'), ['-hide_banner', '-encoders']),
    ]);
    const list = c.stdout.toString();
    checks.ffmpeg = {
      required: true,
      ok: /\blibx264\b/.test(list) && /\baac\b/.test(list),
      version: ff.stdout.toString().split('\n')[0].trim(),
      probeVersion: fp.stdout.toString().split('\n')[0].trim(),
      proves: 'ffmpeg/ffprobe launch; encoders listed',
      notProven: 'a particular source decodes or final color tags pass',
    };
  } catch (e) {
    checks.ffmpeg = { required: true, ok: false, error: safeError(e) };
  }
  let browser;
  try {
    browser = await openBrowser({ width: 640, height: 360 });
    const ver = await browser.send('Browser.getVersion');
    const png = await browser.capture({ w: 64, h: 64 });
    checks.browser = {
      required: true,
      ok: png.subarray(1, 4).toString() === 'PNG',
      product: ver.product,
      optimizeForSpeed: browser.fastScreenshot,
      proves: 'real local CDP launch + screenshot',
      notProven: 'specific stage assets/compositions',
    };
    await browser.evaluate(
      'document.body.innerHTML="<span id=latin>Lyric</span><span id=cjk>歌词舞台</span>"',
    );
    // Computed fonts are populated at paint time, not on DOM insertion. An empty
    // pre-paint result is not evidence of host drift (especially on a busy runner).
    await browser.evaluate(
      `(async()=>{document.documentElement.lang='zh-CN';document.body.getBoundingClientRect();await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true})()`,
    );
    await browser.send('DOM.enable');
    await browser.send('CSS.enable');
    const { root } = await browser.send('DOM.getDocument');
    const actual = {};
    for (const id of ['latin', 'cjk']) {
      const { nodeId } = await browser.send('DOM.querySelector', {
        nodeId: root.nodeId,
        selector: '#' + id,
      });
      let fonts = [];
      const deadline = Date.now() + 2000;
      do {
        ({ fonts } = await browser.send('CSS.getPlatformFontsForNode', { nodeId }));
        if (fonts.some((f) => f.glyphCount > 0)) break;
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>r(true)))');
      } while (Date.now() < deadline);
      actual[id] = fonts
        .filter((f) => f.glyphCount > 0)
        .map((f) => ({ family: f.familyName, glyphs: f.glyphCount }))
        .sort((a, b) => (a.family < b.family ? -1 : a.family > b.family ? 1 : a.glyphs - b.glyphs));
    }
    const styleFamilies = Object.fromEntries(
      STYLE_IDS.map((id) => [
        id,
        resolveStyle(id)
          .getLyricTheme({ geometry: getAspectGeometry(), lyric: { tier: 'l1' }, shot: {}, tier: 'l1' })
          .fontFamily.split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter((s) => !['serif', 'sans-serif', 'monospace', 'system-ui'].includes(s)),
      ]),
    );
    const families = await browser.evaluate(
      `(async()=>{const out={};for(const family of ${JSON.stringify([...new Set(Object.values(styleFamilies).flat())])}){try{await new FontFace('versecutProbe','local('+JSON.stringify(family)+')').load();out[family]=true;}catch{out[family]=false;}}return out;})()`,
    );
    checks.fonts = {
      byStyle: Object.fromEntries(
        Object.entries(styleFamilies).map(([id, fonts]) => [
          id,
          Object.fromEntries(fonts.map((f) => [f, families[f]])),
        ]),
      ),
      required: false,
      ok: actual.latin.length > 0 && actual.cjk.length > 0,
      actual,
      proves: 'platform fonts used for two test runs',
      notProven: 'all Chinese glyphs, absence of tofu or artistic suitability',
    };
  } catch (e) {
    checks.browser ??= { required: true, ok: false, error: safeError(e) };
    checks.fonts = {
      required: false,
      ok: false,
      notProven: 'platform glyph rendering',
      error: safeError(e),
    };
  } finally {
    if (browser) await browser.close().catch((e) => process.emitWarning(e.message));
  }
  const host = remotionHost(projectRoot),
    bridge = await exists(path.join(skillRoot, 'runtime', 'remotion-bridge.jsx'));
  checks.remotion = {
    required: false,
    ok: host.available && bridge,
    bridge,
    versions: host.versions,
    proves: 'optional packages resolve with matching renderer/bundler and JSX bridge exists',
    notProven: 'bundle/render; use render --engine remotion to verify',
  };
  const drift = [];
  if (compare) {
    const prior = await readJsonSafe(compare);
    for (const k of Object.keys(checks)) if (!isDeepStrictEqual(prior.checks?.[k], checks[k])) drift.push(k);
  }
  return {
    schemaVersion: 3,
    passed: Object.values(checks).every((c) => !c.required || c.ok) && !drift.length,
    checks,
    drift,
  };
}
