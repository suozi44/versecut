import { trackResource, killTree, sweepProfiles } from '../utils/process-registry.mjs';
import { getAspectGeometry, resolveShotState } from '../../runtime/motion.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { findTool, launch } from '../utils/media.mjs';
import { invariant } from '../utils/io.mjs';
import { connectCdp } from './websocket.mjs';
export const findHeadlessBrowser = () => findTool('browser');
export async function openBrowser({
  width = 1920,
  height = 1080,
  executable = findHeadlessBrowser(),
  verifyFrames = false,
} = {}) {
  await sweepProfiles();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lyric-mv-cdp-'));
  trackResource('dir', dir);
  await fs.writeFile(path.join(dir, '.versecut-owner'), String(process.pid));
  const child = launch(
    executable,
    [
      '--headless=new',
      ...(verifyFrames
        ? ['--disable-gpu', '--disable-accelerated-2d-canvas', '--run-all-compositor-stages-before-draw']
        : []),
      '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0',
      `--user-data-dir=${dir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-dev-shm-usage',
      '--force-color-profile=srgb',
      '--hide-scrollbars',
      '--autoplay-policy=no-user-gesture-required',
      ...(process.env.MV_BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let conn,
    closed = false,
    launchError;
  child.once('error', (e) => {
    launchError = e;
  });
  const exited = new Promise((r) => child.once('close', r));
  async function close() {
    if (closed) return;
    closed = true;
    try {
      if (conn) {
        await conn.send('Browser.close', {}, 1200).catch(() => {});
        conn.close();
      }
      if (child.exitCode === null && !child.signalCode) {
        await Promise.race([exited, sleep(350)]);
        if (child.exitCode === null && !child.signalCode) killTree(child.pid);
      }
      await Promise.race([exited, sleep(1500, undefined, { ref: false })]);
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
      trackResource('dir', dir, false);
    } catch (e) {
      process.emitWarning(`Browser cleanup: ${e.message}`);
    }
  }
  try {
    let port;
    const until = Date.now() + 25000;
    while (!port && Date.now() < until) {
      if (launchError) throw launchError;
      invariant(child.exitCode === null, 'Browser exited before opening CDP');
      try {
        port = Number((await fs.readFile(path.join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
      } catch {}
      if (!port) await sleep(35);
    }
    invariant(port, 'Browser did not publish a DevTools port');
    const base = `http://127.0.0.1:${port}`;
    let page;
    const settleUntil = Math.min(until, Date.now() + 1500);
    while (!page && Date.now() < until) {
      const list = await fetch(base + '/json/list', { signal: AbortSignal.timeout(5000) })
        .then((r) => r.json())
        .catch(() => []);
      const candidate = list.find((t) => t.type === 'page');
      if (candidate && (candidate.url === 'about:blank' || Date.now() >= settleUntil)) page = candidate;
      if (!page) await sleep(40);
    }
    invariant(page, 'No Chromium page target');
    conn = await connectCdp(page.webSocketDebuggerUrl);
    const send = conn.send;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable').catch(() => {});
    const resize = (w, h) =>
      send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: false,
        screenWidth: w,
        screenHeight: h,
      });
    await resize(width, height);
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails)
        throw new Error(`Stage JS: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
      return r.result.value;
    };
    const navigate = async (url) => {
      // Fresh headless Chromium on Windows can still commit its initial startup about:blank
      // navigation right as CDP issues the first Page.navigate, aborting it transiently.
      let last;
      for (let attempt = 0; attempt < 5; attempt++) {
        last = await send('Page.navigate', { url });
        if (!last.errorText) return;
        if (last.errorText !== 'net::ERR_ABORTED' || attempt === 4) break;
        await sleep(120 * (attempt + 1));
      }
      invariant(!last.errorText, `Stage navigation failed: ${last.errorText}`);
    };
    let supportsBeyond = true,
      fastScreenshot = true;
    const capture = async ({ w = width, h = height, scale = 1 } = {}) => {
      for (;;) {
        try {
          const r = await send('Page.captureScreenshot', {
            format: 'png',
            fromSurface: true,
            ...(fastScreenshot ? { optimizeForSpeed: true } : {}),
            ...(supportsBeyond ? { captureBeyondViewport: true } : {}),
            clip: { x: 0, y: 0, width: w, height: h, scale },
          });
          return Buffer.from(r.data, 'base64');
        } catch (e) {
          if (!/parameter|captureBeyondViewport|optimizeForSpeed/i.test(e.message)) throw e;
          if (fastScreenshot) {
            fastScreenshot = false;
            continue;
          }
          if (supportsBeyond) {
            supportsBeyond = false;
            continue;
          }
          throw e;
        }
      }
    };
    return {
      send,
      evaluate,
      navigate,
      capture,
      resize,
      close,
      diagnostics: conn.diagnostics,
      get fastScreenshot() {
        return fastScreenshot;
      },
      pid: child.pid,
    };
  } catch (e) {
    await close().catch((e) => process.emitWarning(e.message));
    throw e;
  }
}
export async function openStageBrowser({
  url,
  aspect = '16:9',
  fps = 30,
  styleId,
  shotStyles,
  initialLock = null,
  rangeStart = 0,
  width = getAspectGeometry(aspect).width,
  height = getAspectGeometry(aspect).height,
  executable,
  verifyFrames = false,
} = {}) {
  const b = await openBrowser({ width, height, executable, verifyFrames });
  try {
    await b.navigate(url);
    const until = Date.now() + 20000;
    let ready = false,
      renavigateAt = Date.now() + 1000,
      renavigations = 0;
    while (Date.now() < until) {
      try {
        const state = await b.evaluate(
          `({ href: location.href, ready: typeof window.__MV_API__?.ready === 'function' })`,
        );
        if (state.href === url && state.ready) {
          ready = true;
          break;
        }
        if (state.href === 'about:blank' && Date.now() >= renavigateAt && renavigations < 2) {
          renavigations++;
          renavigateAt = Date.now() + 1500;
          await b.navigate(url);
        }
      } catch {}
      await sleep(30);
    }
    invariant(ready, `Stage never exposed window.__MV_API__.ready(): ${b.diagnostics.join('; ')}`);
    await b.evaluate('window.__MV_API__.ready()').catch((e) => {
      throw new Error(`${e.message}; page: ${b.diagnostics.join('; ')}`, { cause: e });
    });
    let meta = await b.evaluate('window.__MV_API__.getMeta()');
    invariant(
      meta.aspect === aspect &&
        meta.fps === fps &&
        Number.isInteger(meta.totalFrames) &&
        meta.totalFrames > 0 &&
        Number.isInteger(meta.width) &&
        Number.isInteger(meta.height) &&
        meta.width > 0 &&
        meta.height > 0,
      'Stage metadata/fps/aspect mismatch',
    );
    if (styleId) invariant(styleId === meta.styleId, 'Stage rendered unexpected style');
    if (width !== meta.width || height !== meta.height) {
      await b.resize(meta.width, meta.height);
    }
    let lockedStyle = initialLock;
    const seek = async (frame) => {
      invariant(
        Number.isInteger(frame) && frame >= 0 && frame < meta.totalFrames,
        'Frame outside stage timeline',
      );
      if (shotStyles || lockedStyle) {
        const actual = await b.evaluate(
          `(async () => { const api = window.__MV_API__; await api.seekToFrame(${frame}); ${verifyFrames ? 'await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))); ' : ''}return api.getMeta(); })()`,
        );
        const t = rangeStart + frame / fps;
        const state = resolveShotState(shotStyles ?? [], t);
        const tr = state.transition;
        const expected =
          lockedStyle ?? (tr ? (tr.outgoingWeight > 0.5 ? tr.fromShot : tr.toShot) : state.shot)?.styleId;
        invariant(
          actual.styleId === expected,
          `Frame ${frame}: expected style ${expected}, rendered ${actual.styleId}`,
        );
        meta = actual;
      } else {
        await b.evaluate(
          verifyFrames
            ? `(async () => { await window.__MV_API__.seekToFrame(${frame}); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))); })()`
            : `window.__MV_API__.seekToFrame(${frame})`,
        );
      }
    };
    return {
      ...b,
      get meta() {
        return meta;
      },
      seek,
      layout: () => b.evaluate('window.__MV_API__.getLayoutAudit()'),
      still: (scale) => b.capture({ w: meta.width, h: meta.height, scale: scale ?? 1 }),
      setStyle: async (id, overrides = {}) => {
        await b.evaluate(`window.__MV_API__.setStyle(${JSON.stringify(id)},${JSON.stringify(overrides)})`);
        meta = await b.evaluate('window.__MV_API__.getMeta()');
        if (id) invariant(meta.styleId === id, `Stage did not adopt ${id}`);
        lockedStyle = id || null;
      },
    };
  } catch (e) {
    await b.close().catch((e) => process.emitWarning(e.message));
    throw e;
  }
}
