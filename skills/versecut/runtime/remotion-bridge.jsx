/**
 * Versecut v5.5 — True Full-Resolution Remotion Bridge
 *
 * Shares the exact same `mountMvStage`, `computeCompositionMetadata`, and 11 native
 * style packs as headless Chromium rendering & interactive preview (zero visual drift).
 *
 * Contract exports for backend CLI & doctor:
 *   - REMOTION_COMPOSITION_ID = "VersecutMv"
 *   - DEFAULT_REMOTION_PROPS
 *   - computeCompositionMetadata(props)
 *   - MvComposition({ storyboard, beats, styleId, styleOverrides, aspect, fps, audioSrc })
 *   - RemotionRoot()
 */
import React, { useLayoutEffect, useRef } from "react";
import { Audio, Composition, cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { getAspectGeometry } from "./motion.mjs";
import { mountMvStage } from "./stage-shell.mjs";
import { styleRegistry } from "../styles/index.mjs";

import { REMOTION_COMPOSITION_ID } from "./composition-id.mjs";
export { REMOTION_COMPOSITION_ID };

export const DEFAULT_REMOTION_PROPS = {
  storyboard: null,
  beats: null,
  styleId: null,
  styleOverrides: {},
  aspect: "16:9",
  fps: 30,
  audioSrc: null,
};

/**
 * Single source of truth for Remotion composition dimensions, fps, and frame count.
 */
export function computeCompositionMetadata(props = {}) {
  const aspect = props?.aspect || props?.storyboard?.aspect || "16:9";
  const geom = getAspectGeometry(aspect);
  const fps = Math.max(12, Math.min(60, Number(props?.fps || props?.storyboard?.fps || 30)));
  const startSec = Number(props?.storyboard?.range?.startSec ?? 0);
  const endSec = Number(
    props?.storyboard?.range?.endSec ??
    (props?.storyboard?.shots?.length ? props.storyboard.shots[props.storyboard.shots.length - 1].endSec : 12)
  );
  const durationInFrames = Math.max(1, Math.round(Math.max(0.5, endSec - startSec) * fps));
  return {
    width: geom.width,
    height: geom.height,
    fps,
    durationInFrames,
  };
}

export function MvComposition({
  storyboard = null,
  beats = null,
  styleId = null,
  styleOverrides = null,
  aspect = "16:9",
  fps: propFps = 30,
  audioSrc = null,
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mountRef = useRef(null);
  const apiRef = useRef(null);
  const frameRef = useRef(frame);
  const resolvedAspect = aspect || storyboard?.aspect || "16:9";
  const geom = getAspectGeometry(resolvedAspect);

  useLayoutEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;
    let cancelled = false;
    const readyHandle = delayRender("mv-stage-warmup");
    let pending = true;
    const release = () => { if (pending) { pending = false; continueRender(readyHandle); } };
    const api = mountMvStage({
      rootEl: el,
      storyboard,
      beats,
      styleRegistry,
      styleId,
      styleOverrides,
      aspect: resolvedAspect,
      fps: fps || propFps,
      renderMode: true,
      showSafeGuides: false,
    });
    apiRef.current = api;
    api.ready().then(async () => {
      if (cancelled) return;
      await api.seekToFrame(frameRef.current);
      if (!cancelled) release();
    }).catch((err) => { if (!cancelled) cancelRender(err); });
    return () => {
      cancelled = true;
      apiRef.current = null;
      release();
    };
  }, [storyboard, beats, styleId, styleOverrides, resolvedAspect, fps, propFps]);

  useLayoutEffect(() => {
    frameRef.current = frame;
    if (apiRef.current) {
      apiRef.current.seekToFrame(frame);
    }
  }, [frame]);

  return (
    <div style={{ position: "relative", width: geom.width, height: geom.height, overflow: "hidden" }}>
      <div ref={mountRef} style={{ position: "absolute", inset: 0 }} />
      {audioSrc ? <Audio src={audioSrc} /> : null}
    </div>
  );
}

export function RemotionRoot() {
  const defaultMeta = computeCompositionMetadata(DEFAULT_REMOTION_PROPS);
  return (
    <Composition
      id={REMOTION_COMPOSITION_ID}
      component={MvComposition}
      durationInFrames={defaultMeta.durationInFrames}
      fps={defaultMeta.fps}
      width={defaultMeta.width}
      height={defaultMeta.height}
      defaultProps={DEFAULT_REMOTION_PROPS}
      calculateMetadata={({ props }) => computeCompositionMetadata(props)}
    />
  );
}

export default RemotionRoot;
