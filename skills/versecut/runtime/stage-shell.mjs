/**
 * Versecut v5.5 — 6-Layer Cinema Optical Stage Shell + Per-Shot Multi-Style Transition Engine
 *
 * Implements the unified 6-layer deterministic optical stage shared by:
 *   - Interactive browser preview (`preview.html`)
 *   - Headless Chromium multi-worker renderer (`core/render/chunk-renderer.mjs`)
 *   - Real DOM layout & safe-zone collision gate (`core/gates/layout-lint.mjs`)
 *   - Multi-style gallery builder (`core/render/gallery-builder.mjs`)
 *   - Remotion bridge (`remotion-bridge.jsx`)
 *
 * Layer order (back -> front):
 *   1. #bg-layer         (overscan 60px, parallax 0.38x, optional bgBlurPx)
 *   2. #world-mount      (1.0x hero world + #hero-anchors)
 *   3. #fore-layer       (overscan 60px, parallax 1.42x, optional foreBlurPx)
 *   4. #transition-layer (cross-style physical media transition compositor, exact 3-layer camera freeze)
 *   5. #fx-layer         (vignette / breath light / beat flash / deterministic 24Hz film grain)
 *   6. #subtitle-layer   (pure screen-space diegetic lyrics, never shakes)
 */
import {
  clamp,
  clampCameraToCoverage,
  createWorldCamera,
  cameraCssTransform,
  disneyArc,
  drawLayerWithCamera,
  evalBeatFlash,
  evalBeatKicks,
  getAspectGeometry,
  hashString,
  rand,
  resolveShotState,
  EASE,
} from "./motion.mjs";
import { renderLyricsLayer, resolveActiveLyric } from "./lyrics-layer.mjs";
import { renderCrossStyleTransition } from "./transitions.mjs";

function resetCanvas2D(ctx, canvas) {
  // Drain any unbalanced ctx.save() leaked by a style renderer (restore() on empty stack is a spec no-op)
  // without discarding Chromium's CanvasResourceProvider the way ctx.reset() does.
  for (let i = 0; i < 16; i++) ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#000000";
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.miterLimit = 10;
  ctx.lineDashOffset = 0;
  ctx.setLineDash?.([]);
  ctx.font = "10px sans-serif";
  ctx.textAlign = "start";
  ctx.textBaseline = "alphabetic";
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function createDeterministicGrainCanvas(size = 128, seedBase = 17) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.floor(rand(i * 19 + seedBase) * 255);
    const p = i * 4;
    d[p] = v;
    d[p + 1] = v;
    d[p + 2] = v;
    d[p + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

function deriveVisualBeats(storyboard, beats, rangeStart = 0) {
  const kicks = [];
  const flashes = [];

  if (beats && typeof beats === "object") {
    const obs = beats.observed && typeof beats.observed === "object" ? beats.observed : {};
    const dropHits = Array.isArray(obs.dropHits)
      ? obs.dropHits
      : Array.isArray(beats.dropHitsSec)
        ? beats.dropHitsSec
        : [];
    const climaxKicks = Array.isArray(obs.climaxKicks)
      ? obs.climaxKicks
      : Array.isArray(beats.climaxKicksSec)
        ? beats.climaxKicksSec
        : [];

    for (const t of dropHits) {
      const sec = Number(t);
      if (Number.isFinite(sec)) {
        kicks.push({ atSec: sec, strength: 1.05, anticipSec: 0.10 });
        flashes.push({ atSec: sec, peak: 0.26, durSec: 0.40 });
      }
    }
    let lastKick = -10;
    for (const t of climaxKicks) {
      const sec = Number(t);
      if (Number.isFinite(sec) && sec - lastKick >= 0.75) {
        kicks.push({ atSec: sec, strength: 0.55, anticipSec: 0.08 });
        lastKick = sec;
      }
    }
  }

  for (const sh of storyboard?.shots || []) {
    if (Number.isFinite(sh.beatAnchorSec)) {
      const localAnchor = sh.beatAnchorSec - rangeStart;
      if (localAnchor >= -0.05) {
        kicks.push({ atSec: localAnchor, strength: 0.45, anticipSec: 0.08 });
      }
    }
  }

  return { kicks, flashes };
}

function buildActionCues(shot, storySec) {
  const raw = Array.isArray(shot?.actions) ? shot.actions : [];
  if (!raw.length) return [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const atSec = Number(a?.atSec);
    if (!Number.isFinite(atSec)) continue;
    const durSec = clamp(Number(a?.durSec ?? 0.55), 0.15, 2.0);
    const localSec = storySec - atSec;
    const active = localSec >= -0.08 && localSec <= durSec;
    const progress = clamp((localSec + 0.08) / (durSec + 0.08), 0, 1);
    out.push({
      id: a.id || `${shot.id || "shot"}-act-${i + 1}`,
      atSec,
      durSec,
      lyricId: a.lyricId || null,
      kind: a.kind || a.action || "accent",
      localSec,
      active,
      progress,
      arc: active ? disneyArc(progress) : localSec > durSec ? 1 : 0,
    });
  }
  return out;
}

function buildSafeGuidesSvg(geometry) {
  const { width, height, safeZone } = geometry;
  const sz = safeZone;
  const lb = safeZone.lyricBand;
  const hz = safeZone.heroZone;
  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="display:block;">
    <rect x="${sz.left}" y="${sz.top}" width="${sz.right - sz.left}" height="${sz.bottom - sz.top}" fill="none" stroke="rgba(90,210,160,0.85)" stroke-width="2" stroke-dasharray="10 8"/>
    <rect x="${hz.left}" y="${hz.top}" width="${hz.right - hz.left}" height="${hz.bottom - hz.top}" fill="none" stroke="rgba(120,180,255,0.65)" stroke-width="1.5" stroke-dasharray="6 6"/>
    <rect x="${lb.left}" y="${lb.top}" width="${lb.right - lb.left}" height="${lb.bottom - lb.top}" fill="rgba(217,119,87,0.10)" stroke="rgba(217,119,87,0.9)" stroke-width="2" stroke-dasharray="8 6"/>
    <text x="${sz.left + 12}" y="${sz.top + 28}" fill="rgba(90,210,160,0.95)" font-family="monospace" font-size="20">SAFE ZONE (${geometry.aspect})</text>
    <text x="${lb.left + 12}" y="${lb.top + 26}" fill="rgba(217,119,87,0.95)" font-family="monospace" font-size="18">LYRIC BAND</text>
  </svg>`;
}

export function mountMvStage({
  rootEl,
  storyboard,
  beats = null,
  styleRegistry,
  customSceneRenderer = null,
  styleId = null,
  styleOverrides = {},
  aspect = null,
  fps = null,
  renderMode = false,
  showSafeGuides = false,
  showSubtitles = true,
} = {}) {
  const resolvedAspect = aspect || storyboard?.aspect || "16:9";
  const resolvedFps = Math.max(12, Math.min(60, Number(fps || storyboard?.fps || 30)));
  const geometry = getAspectGeometry(resolvedAspect);
  const { width, height, overscan } = geometry;

  const rangeStart = Number(storyboard?.range?.startSec ?? 0);
  const rangeEnd = Number(
    storyboard?.range?.endSec ??
    (storyboard?.shots?.length ? storyboard.shots[storyboard.shots.length - 1].endSec : 12)
  );
  const durationSec = Math.max(0.5, rangeEnd - rangeStart);
  const totalFrames = Math.max(1, Math.round(durationSec * resolvedFps));

  const baseStyleId = storyboard?.style?.styleId || "editorial-paper";
  const hasPerShotStyles = Array.isArray(storyboard?.shots) && storyboard.shots.some((sh) => sh?.styleId && styleRegistry.has(sh.styleId));
  let forcedStyleId = (styleId && (!hasPerShotStyles || styleId !== baseStyleId)) ? styleId : null;
  let baseOverrides = { ...(storyboard?.style?.overrides || {}), ...(styleOverrides || {}) };
  let forcedOverrides = styleOverrides && Object.keys(styleOverrides).length ? { ...styleOverrides } : null;
  const packCache = new Map();

  function mergeStyleOverrides(a, b) {
    if (!a && !b) return {};
    const out = { ...(a || {}), ...(b || {}) };
    if (a?.tokens || b?.tokens) {
      out.tokens = { ...(a?.tokens || {}), ...(b?.tokens || {}) };
    }
    if (a?.optical || b?.optical) {
      out.optical = { ...(a?.optical || {}), ...(b?.optical || {}) };
    }
    return out;
  }

  /**
   * P1-7 isolation: `storyboard.style.overrides` only applies to `storyboard.style.styleId`
   * (or when `forcedStyleId` is explicitly locked via `setStyle`); per-shot overrides use `shot.styleOverrides`.
   */
  function getPack(targetStyleId, shotStyleOverrides = null) {
    const id = targetStyleId || baseStyleId;
    let effective = {};
    if (forcedStyleId) {
      effective = forcedOverrides || baseOverrides;
    } else if (id === baseStyleId) {
      effective = baseOverrides;
    }
    if (shotStyleOverrides && typeof shotStyleOverrides === "object") {
      effective = mergeStyleOverrides(effective, shotStyleOverrides);
    }
    const key = `${id}:${JSON.stringify(effective)}`;
    if (!packCache.has(key)) {
      packCache.set(key, styleRegistry.resolveStyle(id, effective));
    }
    return packCache.get(key);
  }

  function resolveShotPack(shot) {
    if (forcedStyleId) return getPack(forcedStyleId);
    if (shot?.styleId && styleRegistry.has(shot.styleId)) {
      return getPack(shot.styleId, shot.styleOverrides || null);
    }
    return getPack(baseStyleId, shot?.styleOverrides || null);
  }

  let activePack = resolveShotPack(storyboard?.shots?.[0] || null);
  let guidesVisible = Boolean(showSafeGuides) && !renderMode;

  const worldCam = createWorldCamera(storyboard?.cameraKeys || [], { width, height });
  const visualBeats = deriveVisualBeats(storyboard, beats, rangeStart);

  if (renderMode) {
    document.documentElement.style.margin = "0";
    document.documentElement.style.padding = "0";
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.overflow = "hidden";
    document.body.classList.add("render-mode");
    rootEl.style.position = "fixed";
    rootEl.style.left = "0";
    rootEl.style.top = "0";
    rootEl.style.width = `${width}px`;
    rootEl.style.height = `${height}px`;
    rootEl.style.margin = "0";
    rootEl.style.padding = "0";
  }

  rootEl.innerHTML = `
    <div id="stage" data-aspect="${geometry.aspect}" data-style="${activePack.id}" style="position:${renderMode ? "fixed" : "relative"};left:0;top:0;width:${width}px;height:${height}px;overflow:hidden;background:${activePack.tokens.bgBase};">
      <div id="bg-layer" style="position:absolute;left:${-overscan}px;top:${-overscan}px;width:${width + overscan * 2}px;height:${height + overscan * 2}px;transform-origin:center center;will-change:transform;">
        <canvas id="bg-canvas" width="${width + overscan * 2}" height="${height + overscan * 2}" style="display:block;width:100%;height:100%;"></canvas>
      </div>
      <div id="world-mount" data-layer="illo" style="position:absolute;left:0;top:0;width:${width}px;height:${height}px;transform-origin:center center;will-change:transform;">
        <canvas id="world-canvas" width="${width}" height="${height}" style="display:block;width:100%;height:100%;"></canvas>
        <div id="hero-anchors" style="position:absolute;inset:0;pointer-events:none;"></div>
      </div>
      <div id="fore-layer" style="position:absolute;left:${-overscan}px;top:${-overscan}px;width:${width + overscan * 2}px;height:${height + overscan * 2}px;pointer-events:none;transform-origin:center center;will-change:transform;">
        <canvas id="fore-canvas" width="${width + overscan * 2}" height="${height + overscan * 2}" style="display:block;width:100%;height:100%;"></canvas>
      </div>
      <div id="transition-layer" style="position:absolute;left:0;top:0;width:${width}px;height:${height}px;pointer-events:none;opacity:0;">
        <canvas id="transition-canvas" width="${width}" height="${height}" style="display:block;width:100%;height:100%;"></canvas>
      </div>
      <!-- Optical discipline: #fx-layer is STRICTLY below #subtitle-layer -->
      <div id="fx-layer" style="position:absolute;inset:0;pointer-events:none;">
        <div id="shade-layer" style="position:absolute;inset:0;opacity:0;"></div>
        <div id="light-layer" style="position:absolute;inset:0;mix-blend-mode:screen;opacity:0;"></div>
        <div id="flash-layer" style="position:absolute;inset:0;mix-blend-mode:screen;opacity:0;"></div>
        <div id="grain-layer" style="position:absolute;inset:0;background-repeat:repeat;mix-blend-mode:overlay;opacity:0;"></div>
      </div>
      <div id="subtitle-layer" style="position:absolute;inset:0;pointer-events:none;"></div>
      <div id="safe-guides-layer" style="position:absolute;inset:0;pointer-events:none;display:${guidesVisible ? "block" : "none"};">${buildSafeGuidesSvg(geometry)}</div>
    </div>
  `;

  const stageEl = rootEl.querySelector("#stage");
  const bgLayer = rootEl.querySelector("#bg-layer");
  const bgCanvas = rootEl.querySelector("#bg-canvas");
  const bgCtx = bgCanvas.getContext("2d", { willReadFrequently: false });
  const worldMount = rootEl.querySelector("#world-mount");
  const worldCanvas = rootEl.querySelector("#world-canvas");
  const worldCtx = worldCanvas.getContext("2d", { willReadFrequently: false });
  const heroAnchorsEl = rootEl.querySelector("#hero-anchors");
  const foreLayer = rootEl.querySelector("#fore-layer");
  const foreCanvas = rootEl.querySelector("#fore-canvas");
  const foreCtx = foreCanvas.getContext("2d", { willReadFrequently: false });
  const transLayer = rootEl.querySelector("#transition-layer");
  const transCanvas = rootEl.querySelector("#transition-canvas");
  const transCtx = transCanvas.getContext("2d", { willReadFrequently: false });
  const shadeLayer = rootEl.querySelector("#shade-layer");
  const lightLayer = rootEl.querySelector("#light-layer");
  const flashLayer = rootEl.querySelector("#flash-layer");
  const grainLayer = rootEl.querySelector("#grain-layer");
  const subLayer = rootEl.querySelector("#subtitle-layer");
  const guidesLayer = rootEl.querySelector("#safe-guides-layer");

  // Dedicated 3-layer offscreen canvases for exact camera-matched frozen outgoing frames (P0-2)
  const makeOffscreen = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return { canvas: c, ctx: c.getContext("2d", { willReadFrequently: false }) };
  };
  const prevBg = makeOffscreen(width + overscan * 2, height + overscan * 2);
  const prevWorld = makeOffscreen(width, height);
  const prevFore = makeOffscreen(width + overscan * 2, height + overscan * 2);
  const prevComp = makeOffscreen(width, height);

  let cachedFreezeKey = null;
  let cachedFreezeHeroBounds = [];

  const grainDataUrl = createDeterministicGrainCanvas(128, 37);
  grainLayer.style.backgroundImage = `url("${grainDataUrl}")`;

  let currentFrame = 0;
  let currentSec = 0;
  let currentWorldOpacity = 1;
  let dominantPack = activePack;
  let lastHeroBounds = [];
  let lastTransitionAudit = null;
  let lastActionCues = [];
  let lastShotId = null;
  let readyPromise = null;

  function applyStageOpticalChrome(pack, tSec, shot, kick, flashVal, opticalOverride = null) {
    const opt = opticalOverride ? { ...(pack.optical || {}), ...opticalOverride } : (pack.optical || {});
    stageEl.style.background = opticalOverride?.bgBase || pack.tokens.bgBase;
    stageEl.dataset.style = pack.id;

    bgLayer.style.filter = opt.bgBlurPx ? `blur(${opt.bgBlurPx}px)` : "";
    foreLayer.style.filter = opt.foreBlurPx ? `blur(${opt.foreBlurPx}px)` : "";

    const vig = clamp(Number(opt.vignetteOpacity ?? 0.24), 0.14, 0.48);
    if (vig > 0.01) {
      shadeLayer.style.background = "radial-gradient(ellipse 82% 76% at 50% 45%, rgba(255,244,226,0.03) 0%, transparent 50%, rgba(15,11,14,0.86) 100%)";
      shadeLayer.style.opacity = vig.toFixed(3);
    } else {
      shadeLayer.style.opacity = "0";
    }

    const lightBase = clamp(Number(opt.lightOpacity ?? 0.14), 0, 0.45);
    const breath = 0.72 + 0.28 * Math.sin(tSec * 1.15);
    const moodBoost = shot?.paletteMood === "climax" ? 1.32 : shot?.paletteMood === "warm" ? 1.12 : 0.85;
    const lightOp = clamp(lightBase * breath * moodBoost, 0, 0.46);
    if (lightOp > 0.01) {
      const lightColor = opt.lightColor || "rgba(255, 244, 220, 0.90)";
      lightLayer.style.background = `radial-gradient(circle at 50% 28%, ${lightColor} 0%, rgba(255,244,220,0) 64%)`;
      lightLayer.style.opacity = lightOp.toFixed(3);
    } else {
      lightLayer.style.opacity = "0";
    }

    if (flashVal > 0.008) {
      flashLayer.style.background = `radial-gradient(circle at 50% 44%, ${opt.flashColor || "rgba(255,244,220,0.92)"} 0%, rgba(255,244,220,0) 68%)`;
      flashLayer.style.opacity = flashVal.toFixed(3);
    } else {
      flashLayer.style.opacity = "0";
    }

    const grainOp = clamp(Math.max(Number(opt.grainOpacity ?? 0.035), 0.018), 0, 0.10);
    if (grainOp > 0.002) {
      const step = Math.floor(tSec * 15);
      const gx = Math.floor(rand(step * 13 + 5) * 128);
      const gy = Math.floor(rand(step * 29 + 11) * 128);
      grainLayer.style.backgroundPosition = `${gx}px ${gy}px`;
      grainLayer.style.opacity = grainOp.toFixed(3);
    } else {
      grainLayer.style.opacity = "0";
    }

    const tailRemain = Math.max(0, durationSec - tSec);
    if (tailRemain < 0.7) {
      const tailFade = EASE.outCubic(clamp(tailRemain / 0.7, 0, 1));
      currentWorldOpacity = tailFade;
      bgLayer.style.opacity = tailFade.toFixed(3);
      worldMount.style.opacity = tailFade.toFixed(3);
      foreLayer.style.opacity = tailFade.toFixed(3);
    } else {
      currentWorldOpacity = 1;
      bgLayer.style.opacity = "1";
      worldMount.style.opacity = "1";
      foreLayer.style.opacity = "1";
    }
  }

  function renderHeroAnchors(boundsList = []) {
    lastHeroBounds = boundsList;
    if (!boundsList.length) {
      heroAnchorsEl.innerHTML = "";
      return;
    }
    heroAnchorsEl.innerHTML = boundsList
      .map((b, i) => {
        const op = Number.isFinite(Number(b.opacity)) ? clamp(Number(b.opacity), 0, 1) : 1;
        return `<div data-role="hero" data-hero-id="${b.id || `hero-${i + 1}`}" data-hero-label="${String(b.label || "hero").replaceAll('"', "")}" data-hero-opacity="${op.toFixed(3)}" style="position:absolute;left:${Math.round(b.x)}px;top:${Math.round(b.y)}px;width:${Math.round(b.w)}px;height:${Math.round(b.h)}px;pointer-events:none;"></div>`;
      })
      .join("");
  }

  function sampleClampedCam(storySecVal, kickVal) {
    const rawCam = worldCam.sample(storySecVal);
    return clampCameraToCoverage({
      ...rawCam,
      x: rawCam.x - (kickVal?.dx || 0),
      y: rawCam.y - (kickVal?.dy || 0),
      z: rawCam.z + (kickVal?.dz || 0),
      kick: kickVal,
    }, geometry, { reservePx: 0 });
  }

  function renderAtTime(outSec) {
    const tSec = clamp(outSec, 0, Math.max(0, durationSec - 1e-4));
    const storySec = rangeStart + tSec;
    currentSec = tSec;
    currentFrame = clamp(Math.round(tSec * resolvedFps), 0, totalFrames - 1);

    const shotState = resolveShotState(storyboard?.shots || [], storySec);
    const activeLyricInfo = resolveActiveLyric(storyboard?.lyrics || [], storySec);
    const kick = evalBeatKicks(tSec, visualBeats.kicks);
    const flashVal = evalBeatFlash(tSec, visualBeats.flashes);
    const cam = sampleClampedCam(storySec, kick);

    const tr = shotState.transition;
    const isTransitionActive = Boolean(tr && tr.outgoingWeight > 0.002);

    // During any transition (including center/end align before nominal cut), live stage renders `toShot`
    // while `#transition-layer` composites the exact camera-matched frozen `fromShot` above it.
    const liveShot = isTransitionActive ? tr.toShot : shotState.shot;
    const liveShotIndex = isTransitionActive ? tr.toIndex : shotState.index;
    const liveDur = liveShot ? Math.max(0.05, liveShot.endSec - liveShot.startSec) : 1;
    const liveLocalSec = liveShot ? clamp(storySec - liveShot.startSec, 0, liveDur) : 0;
    const liveProgress = liveShot ? clamp(liveLocalSec / liveDur, 0, 1) : 0;

    activePack = resolveShotPack(liveShot);
    lastShotId = liveShot?.id || null;

    // Full 2D context state reset every frame to prevent style state leakage (P1-8)
    resetCanvas2D(bgCtx, bgCanvas);
    resetCanvas2D(worldCtx, worldCanvas);
    resetCanvas2D(foreCtx, foreCanvas);

    const actionCues = buildActionCues(liveShot, storySec);
    lastActionCues = actionCues;

    // P0-6 mid-term real runtime consumption: active shot.actions drive Disney-arc protagonist pulse & micro-motion
    let actionArcMax = 0;
    for (const cue of actionCues) {
      if (cue.active) {
        const bell = Math.sin(clamp(cue.progress, 0, 1) * Math.PI);
        actionArcMax = Math.max(actionArcMax, clamp(Math.abs(cue.arc) * bell, 0, 1));
      }
    }
    const effectiveKick = actionArcMax > 0.01
      ? {
          ...kick,
          impulse: clamp(Math.max(kick.impulse, actionArcMax * 0.85), 0, 1),
          dy: clamp((kick.dy || 0) - actionArcMax * 3.5, -6, 6),
        }
      : kick;
    const effectiveFlash = Math.max(flashVal, actionArcMax * 0.14);
    const effectiveCam = actionArcMax > 0.01
      ? sampleClampedCam(storySec, effectiveKick)
      : cam;

    bgLayer.style.transform = cameraCssTransform(effectiveCam, { width, height, parallax: 0.38 });
    worldMount.style.transform = cameraCssTransform(effectiveCam, { width, height, parallax: 1.0 });
    foreLayer.style.transform = cameraCssTransform(effectiveCam, { width, height, parallax: 1.42 });

    const frameCtx = {
      tSec,
      storySec,
      frame: currentFrame,
      fps: resolvedFps,
      durationSec,
      geometry,
      shot: liveShot,
      shotIndex: liveShotIndex,
      shotProgress: liveProgress,
      shotLocalSec: liveLocalSec,
      prevShot: shotState.prevShot,
      transitionProgress: shotState.transitionProgress,
      transitionType: shotState.transitionType,
      transition: tr,
      actionCues,
      actionImpulse: actionArcMax,
      lyricInfo: activeLyricInfo,
      cam: effectiveCam,
      kick: effectiveKick,
      beats,
      storyboard,
    };

    const canUseCustomScene = (sh) =>
      !forcedStyleId && Boolean(sh?.customScene) && Boolean(customSceneRenderer?.has?.(sh.customScene));

    const renderShotVisual = (pack, ctxs, osVal, st) => {
      if (canUseCustomScene(st.shot)) {
        return customSceneRenderer.render({
          ...ctxs,
          overscan: osVal,
          state: st,
          basePack: pack,
        }) || {};
      }
      return pack.render({
        ...ctxs,
        overscan: osVal,
        state: st,
      }) || {};
    };

    const renderResult = renderShotVisual(
      activePack,
      { bgCtx, worldCtx, foreCtx },
      overscan,
      frameCtx,
    );

    const liveHeroBounds = Array.isArray(renderResult.heroBounds) ? renderResult.heroBounds : [];

    // Cross-style / cross-shot physical media transition layer with cached 3-layer camera-matched freeze
    if (isTransitionActive) {
      const fromShot = tr.fromShot;
      const fromPack = resolveShotPack(fromShot);
      const freezeStorySec = clamp(tr.startSec, fromShot.startSec, fromShot.endSec);
      const freezeOutSec = clamp(freezeStorySec - rangeStart, 0, Math.max(0, durationSec - 1e-4));
      const freezeKey = `${fromShot.id || tr.fromIndex}:${liveShot?.id || tr.toIndex}:${geometry.aspect}:${fromPack.id}:${forcedStyleId || "auto"}:${Math.round(freezeStorySec * 1000)}`;

      if (cachedFreezeKey !== freezeKey) {
        const freezeKick = evalBeatKicks(freezeOutSec, visualBeats.kicks);
        const freezeCam = sampleClampedCam(freezeStorySec, freezeKick);
        const fromDur = Math.max(0.05, fromShot.endSec - fromShot.startSec);
        const fromLocalSec = clamp(freezeStorySec - fromShot.startSec, 0, fromDur);
        const fromProgress = clamp(fromLocalSec / fromDur, 0, 1);

        resetCanvas2D(prevBg.ctx, prevBg.canvas);
        resetCanvas2D(prevWorld.ctx, prevWorld.canvas);
        resetCanvas2D(prevFore.ctx, prevFore.canvas);
        resetCanvas2D(prevComp.ctx, prevComp.canvas);

        const freezeResult = renderShotVisual(
          fromPack,
          { bgCtx: prevBg.ctx, worldCtx: prevWorld.ctx, foreCtx: prevFore.ctx },
          overscan,
          {
            ...frameCtx,
            tSec: freezeOutSec,
            storySec: freezeStorySec,
            shot: fromShot,
            shotIndex: tr.fromIndex,
            shotProgress: fromProgress,
            shotLocalSec: fromLocalSec,
            transitionProgress: 0,
            transitionType: null,
            transition: null,
            actionCues: buildActionCues(fromShot, freezeStorySec),
            cam: freezeCam,
            kick: freezeKick,
            isGhostFreeze: true,
          },
        );

        cachedFreezeHeroBounds = Array.isArray(freezeResult.heroBounds) ? freezeResult.heroBounds : [];
        const fromOpt = freezeResult.optical
          ? { ...(fromPack.optical || {}), ...freezeResult.optical }
          : (fromPack.optical || {});

        prevComp.ctx.fillStyle = fromOpt.bgBase || fromPack.tokens.bgBase;
        prevComp.ctx.fillRect(0, 0, width, height);

        prevComp.ctx.filter = fromOpt.bgBlurPx ? `blur(${fromOpt.bgBlurPx}px)` : "none";
        drawLayerWithCamera(prevComp.ctx, prevBg.canvas, freezeCam, { width, height, parallax: 0.38, overscan });

        prevComp.ctx.filter = "none";
        drawLayerWithCamera(prevComp.ctx, prevWorld.canvas, freezeCam, { width, height, parallax: 1.0, overscan: 0 });

        prevComp.ctx.filter = fromOpt.foreBlurPx ? `blur(${fromOpt.foreBlurPx}px)` : "none";
        drawLayerWithCamera(prevComp.ctx, prevFore.canvas, freezeCam, { width, height, parallax: 1.42, overscan });

        prevComp.ctx.setTransform(1, 0, 0, 1, 0, 0);
        prevComp.ctx.filter = "none";
        cachedFreezeKey = freezeKey;
      }

      renderCrossStyleTransition(transCtx, prevComp.canvas, {
        width,
        height,
        outgoingWeight: tr.outgoingWeight,
        type: tr.type || "dissolve",
        seed: hashString(`${fromShot.id || "prev"}:${liveShot?.id || "curr"}`),
        fromStyleId: fromPack.id,
        toStyleId: activePack.id,
        fromTokens: fromPack.tokens,
        toTokens: activePack.tokens,
      });
      transLayer.style.opacity = "1";

      // P2-14: reflect real hero visibility during transition according to outgoing/incoming weights
      const inWeight = clamp(1 - tr.outgoingWeight, 0, 1);
      const outWeight = clamp(tr.outgoingWeight, 0, 1);
      const weightedHeroes = [
        ...liveHeroBounds.map((b) => ({ ...b, opacity: inWeight })),
        ...cachedFreezeHeroBounds.map((b) => ({ ...b, id: `${b.id || "hero"}-out`, opacity: outWeight })),
      ];
      renderHeroAnchors(weightedHeroes);
      lastTransitionAudit = {
        fromShotId: fromShot.id || `S${tr.fromIndex + 1}`,
        toShotId: liveShot?.id || `S${tr.toIndex + 1}`,
        type: tr.type || "dissolve",
        outgoingWeight: Math.round(outWeight * 1000) / 1000,
        progress: Math.round(tr.progress * 1000) / 1000,
      };
    } else {
      transLayer.style.opacity = "0";
      renderHeroAnchors(liveHeroBounds.map((b) => ({ ...b, opacity: 1 })));
      lastTransitionAudit = null;
    }

    const chromePack = isTransitionActive && tr.outgoingWeight > 0.5 ? resolveShotPack(tr.fromShot) : activePack;
    dominantPack = chromePack;
    applyStageOpticalChrome(chromePack, tSec, liveShot, effectiveKick, effectiveFlash, isTransitionActive ? null : (renderResult.optical || null));

    const lyricPack = chromePack;
    const lyricShot = isTransitionActive && tr.outgoingWeight > 0.5 ? tr.fromShot : liveShot;
    if (showSubtitles) {
      renderLyricsLayer(subLayer, {
        lyrics: storyboard?.lyrics || [],
        tSec: storySec,
        shot: lyricShot,
        stylePack: lyricPack,
        geometry,
      });
    } else if (subLayer.childNodes.length) {
      subLayer.textContent = "";
    }
    // Force deterministic synchronous style/layout flush before screenshot capture
    void stageEl.offsetWidth;
  }

  function collectLayoutAudit() {
    const stageRect = stageEl.getBoundingClientRect();
    const scaleX = stageRect.width > 0 ? width / stageRect.width : 1;
    const scaleY = stageRect.height > 0 ? height / stageRect.height : 1;
    const toStageRect = (domRect) => ({
      x: Math.round((domRect.left - stageRect.left) * scaleX * 10) / 10,
      y: Math.round((domRect.top - stageRect.top) * scaleY * 10) / 10,
      w: Math.round(domRect.width * scaleX * 10) / 10,
      h: Math.round(domRect.height * scaleY * 10) / 10,
      right: Math.round((domRect.right - stageRect.left) * scaleX * 10) / 10,
      bottom: Math.round((domRect.bottom - stageRect.top) * scaleY * 10) / 10,
    });

    const unionDomRects = (rects) => {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const r of rects) {
        if (!r || (r.width === 0 && r.height === 0)) continue;
        if (r.left < left) left = r.left;
        if (r.top < top) top = r.top;
        if (r.right > right) right = r.right;
        if (r.bottom > bottom) bottom = r.bottom;
      }
      if (!Number.isFinite(left)) return null;
      return toStageRect({ left, top, right, bottom, width: right - left, height: bottom - top });
    };

    const lyrics = [];
    for (const el of subLayer.querySelectorAll('[data-role="lyric"]')) {
      const cs = getComputedStyle(el);
      const wrapEl = el.closest('[data-role="lyric-wrap"]') || el.parentElement?.parentElement || el;
      const parentOp = Number(getComputedStyle(wrapEl).opacity ?? 1);
      const op = Number(cs.opacity ?? 1) * parentOp;
      if (op < 0.05) continue;
      lyrics.push({
        id: el.getAttribute("data-lyric-id") || "lyric",
        tier: el.getAttribute("data-lyric-tier") || "l1",
        text: (el.textContent || "").trim().slice(0, 64),
        opacity: Math.round(op * 1000) / 1000,
        fontSizePx: Math.round(parseFloat(cs.fontSize || "0") * 10) / 10,
        rect: toStageRect(el.getBoundingClientRect()),
      });
    }

    // P1-6: Measure full diegetic subtitle carrier boxes INCLUDING protruding tape / bookmark ear / badges
    const lyricBoxes = [];
    for (const boxEl of subLayer.querySelectorAll('[data-role="lyric-box"]')) {
      const wrapEl = boxEl.closest('[data-role="lyric-wrap"]') || boxEl.parentElement || boxEl;
      const op = Number(getComputedStyle(wrapEl).opacity ?? 1) * Number(getComputedStyle(boxEl).opacity ?? 1);
      if (op < 0.05) continue;
      const rects = [boxEl.getBoundingClientRect()];
      for (const decor of boxEl.querySelectorAll('[data-role="lyric-decor"]')) {
        rects.push(decor.getBoundingClientRect());
      }
      const uRect = unionDomRects(rects);
      if (!uRect) continue;
      lyricBoxes.push({
        id: boxEl.getAttribute("data-lyric-id") || "lyric",
        tier: boxEl.getAttribute("data-lyric-tier") || "l1",
        carrier: boxEl.getAttribute("data-carrier") || "editorial-clean",
        opacity: Math.round(op * 1000) / 1000,
        rect: uRect,
      });
    }

    const heroes = [];
    for (const el of heroAnchorsEl.querySelectorAll('[data-role="hero"]')) {
      const r = toStageRect(el.getBoundingClientRect());
      if (r.w < 2 || r.h < 2) continue;
      const heroBaseOp = Number(el.getAttribute("data-hero-opacity") ?? 1);
      const effectiveOp = Math.round(clamp(currentWorldOpacity * heroBaseOp, 0, 1) * 1000) / 1000;
      heroes.push({
        id: el.getAttribute("data-hero-id") || "hero",
        label: el.getAttribute("data-hero-label") || "hero",
        opacity: effectiveOp,
        rect: r,
      });
    }

    return {
      frame: currentFrame,
      tSec: Math.round(currentSec * 1000) / 1000,
      styleId: dominantPack.id,
      viewport: { width, height },
      safeZone: geometry.safeZone,
      lyrics,
      lyricBoxes,
      heroes,
      transition: lastTransitionAudit,
    };
  }

  function collectFrameEvidence() {
    return {
      frame: currentFrame,
      tSec: Math.round(currentSec * 1000) / 1000,
      shotId: lastShotId,
      styleId: dominantPack.id,
      activeActionIds: lastActionCues.filter((c) => c.active).map((c) => c.id),
      heroCount: lastHeroBounds.length,
      heroCenters: lastHeroBounds.map((b) => ({
        id: b.id,
        cx: Math.round((b.x + b.w * 0.5) * 10) / 10,
        cy: Math.round((b.y + b.h * 0.5) * 10) / 10,
      })),
      transition: lastTransitionAudit,
    };
  }

  const api = {
    async ready() {
      // P2-8: idempotent cached Promise so repeated ready() calls only warm up once
      if (!readyPromise) {
        readyPromise = (async () => {
          if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
          }
          // Pre-decode deterministic film grain Data URL so frame 0 never races with async image decode
          if (typeof Image === "function" && grainDataUrl) {
            const gImg = new Image();
            gImg.src = grainDataUrl;
            await (typeof gImg.decode === "function"
              ? gImg.decode().catch(() => {})
              : new Promise((r) => { gImg.onload = r; gImg.onerror = r; }));
          }
          const ids = new Set([forcedStyleId || baseStyleId]);
          if (!forcedStyleId) {
            for (const sh of storyboard?.shots || []) {
              if (sh?.styleId && styleRegistry.has(sh.styleId)) ids.add(sh.styleId);
            }
          }
          for (const id of ids) {
            const pack = getPack(id);
            if (typeof pack.warmup === "function") await pack.warmup(geometry);
          }
          if (!forcedStyleId && typeof customSceneRenderer?.warmup === "function") {
            await customSceneRenderer.warmup(geometry);
          }
          renderAtTime(0);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return api.getMeta();
        })();
      }
      return readyPromise;
    },
    getMeta() {
      return {
        width,
        height,
        aspect: geometry.aspect,
        unit: geometry.unit,
        fps: resolvedFps,
        durationSec,
        totalFrames,
        styleId: dominantPack.id,
        styleName: dominantPack.name,
        safeZone: geometry.safeZone,
      };
    },
    async seekToFrame(frameIndex) {
      const f = clamp(Math.floor(Number(frameIndex) || 0), 0, totalFrames - 1);
      renderAtTime(f / resolvedFps);
      return { frame: f, tSec: f / resolvedFps };
    },
    async seekToTime(sec) {
      const t = clamp(Number(sec) || 0, 0, Math.max(0, durationSec - 1e-4));
      renderAtTime(t);
      return { frame: currentFrame, tSec: t };
    },
    async setStyle(nextStyleId, overrides = {}) {
      forcedStyleId = nextStyleId || null;
      forcedOverrides = overrides && Object.keys(overrides).length ? { ...overrides } : null;
      cachedFreezeKey = null;
      packCache.clear();
      activePack = getPack(forcedStyleId || baseStyleId);
      dominantPack = activePack;
      if (typeof activePack.warmup === "function") {
        await activePack.warmup(geometry);
      }
      renderAtTime(currentSec);
      return { styleId: activePack.id, styleName: activePack.name };
    },
    setSafeGuides(enabled) {
      guidesVisible = Boolean(enabled);
      guidesLayer.style.display = guidesVisible ? "block" : "none";
    },
    getLayoutAudit() {
      return collectLayoutAudit();
    },
    getFrameEvidence() {
      return collectFrameEvidence();
    },
    get fps() {
      return resolvedFps;
    },
    get totalFrames() {
      return totalFrames;
    },
    get durationSec() {
      return durationSec;
    },
  };

  window.__MV_API__ = api;
  window.__VIDEO_API__ = api;

  return api;
}
