/**
 * Versecut M2 — Trusted Interactive Review Workbench UI (`review-ui.mjs`)
 *
 * Dynamically loaded ONLY in interactive mode (`!renderMode`).
 * Never loaded when `?render=1`, keeping headless Chromium frame capture untouched.
 *
 * Security & Trust invariants:
 * - Zero innerHTML interpolation of user/project text (all text rendered via textContent).
 * - Explicit resource load failures enter `mode = "error"` and hard-disable export.
 * - Demo mode (no explicit `?storyboard=`) hard-disables export.
 * - Importing an invalid, malformed, or stale review-plan locks export (preventing stale
 *   notes from being re-stamped with fresh project digests) until cleared or replaced with
 *   a valid current-project plan.
 * - Synthetic preview (temporary aspect override or forced single style) warns clearly
 *   while always anchoring exported `review-plan.v1.json` to authored project metadata.
 */
import { resolveShotState, resolveTransitionWindow, SUPPORTED_ASPECTS } from "./motion.mjs";
import { resolveActiveLyric } from "./lyrics-layer.mjs";

export const REVIEW_PLAN_SCHEMA_VERSION = 1;

export const REVIEW_TARGET_KINDS = Object.freeze([
  "shot",
  "lyric",
  "transition",
  "audio",
  "global",
]);

export const REVIEW_CATEGORIES = Object.freeze([
  { value: "acting", label: "人物表演 (acting)" },
  { value: "framing", label: "景别构图 (framing)" },
  { value: "style", label: "画风质感 (style)" },
  { value: "transition", label: "镜头转场 (transition)" },
  { value: "lyric-timing", label: "歌词卡拍 (lyric-timing)" },
  { value: "lyric-layout", label: "字幕排版/遮挡 (lyric-layout)" },
  { value: "camera", label: "运镜节奏 (camera)" },
  { value: "audio", label: "人声/音频 (audio)" },
  { value: "other", label: "其他意见 (other)" },
]);

const VALID_CATEGORY_SET = new Set(REVIEW_CATEGORIES.map((c) => c.value));
const VALID_TARGET_KIND_SET = new Set(REVIEW_TARGET_KINDS);
const SHA256_RE = /^[a-f0-9]{64}$/i;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isPlainObj(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isNonEmptyStr(v) {
  return typeof v === "string" && Boolean(v.trim());
}

function isSha256(v) {
  return typeof v === "string" && SHA256_RE.test(v);
}

function isPortableRelPath(v) {
  if (!isNonEmptyStr(v)) return false;
  const s = v.trim();
  if (s.includes("\\") || s.startsWith("/") || /^[a-z]:/i.test(s) || /^file:/i.test(s)) return false;
  const parts = s.split("/");
  return parts.every((seg) => seg && seg !== "." && seg !== "..");
}

function nearSec(a, b) {
  return Number.isFinite(a) && Math.abs(a - b) <= 1e-3 + 1e-12;
}

function round6(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1e6) / 1e6;
}

function fmtSec(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(2).padStart(5, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null) continue;
    if (k === "className") {
      node.className = v;
    } else if (k === "textContent") {
      node.textContent = String(v);
    } else if (k === "dataset" && typeof v === "object") {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k === "attrs" && typeof v === "object") {
      for (const [ak, av] of Object.entries(v)) {
        if (av !== undefined && av !== null) node.setAttribute(ak, String(av));
      }
    } else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else {
      node[k] = v;
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function isValidReviewContext(ctx) {
  if (!isPlainObj(ctx) || ctx.schemaVersion !== 1) return false;
  const p = ctx.project;
  const a = ctx.authored;
  if (!isPlainObj(p) || !isPortableRelPath(p.storyboardFile) || !isSha256(p.storyboardSha256)) {
    return false;
  }
  if (!isPortableRelPath(p.audioPath) || !isSha256(p.audioSha256)) {
    return false;
  }
  if (p.beatsSha256 !== null && p.beatsSha256 !== undefined && !isSha256(p.beatsSha256)) {
    return false;
  }
  if (p.customSceneModule != null) {
    if (!isPortableRelPath(p.customSceneModule) || !isSha256(p.customSceneSha256)) return false;
  } else if (p.customSceneSha256 != null) {
    return false;
  }
  if (!isPlainObj(a)) return false;
  if (!SUPPORTED_ASPECTS.includes(a.aspect)) return false;
  if (!Number.isInteger(Number(a.fps)) || Number(a.fps) < 12 || Number(a.fps) > 60) return false;
  if (
    !isPlainObj(a.range) ||
    !Number.isFinite(Number(a.range.startSec)) ||
    Number(a.range.startSec) < 0 ||
    !Number.isFinite(Number(a.range.endSec)) ||
    Number(a.range.endSec) <= Number(a.range.startSec)
  ) {
    return false;
  }
  if (!Number.isFinite(Number(a.sourceOffsetSec)) || Number(a.sourceOffsetSec) < 0) return false;
  if (!Number.isSafeInteger(Number(a.totalFrames)) || Number(a.totalFrames) <= 0) return false;
  return true;
}

function resolveCurrentTargets(storyboard, storySec) {
  const shots = Array.isArray(storyboard?.shots) ? storyboard.shots : [];
  const lyrics = Array.isArray(storyboard?.lyrics) ? storyboard.lyrics : [];

  const shotState = resolveShotState(shots, storySec);
  const shot = shotState.shot || null;
  const activeLyricState = resolveActiveLyric(lyrics, storySec);
  const lyric = activeLyricState?.lyric || null;

  let transition = null;
  if (shotState.transition && shotState.transition.fromShot && shotState.transition.toShot) {
    const tr = shotState.transition;
    transition = {
      id: `${tr.fromShot.id}->${tr.toShot.id}`,
      fromShotId: tr.fromShot.id,
      toShotId: tr.toShot.id,
      type: tr.type || "dissolve",
      inWindow: true,
      cutSec: Number(tr.cutSec ?? tr.toShot.startSec),
    };
  } else if (shots.length >= 2) {
    let bestPair = null;
    let bestDist = Infinity;
    for (let i = 0; i < shots.length - 1; i++) {
      const fromShot = shots[i];
      const toShot = shots[i + 1];
      const cutSec = Number(toShot.startSec);
      const dist = Math.abs(storySec - cutSec);
      if (dist < bestDist) {
        bestDist = dist;
        const win = resolveTransitionWindow(fromShot, toShot);
        bestPair = {
          id: `${fromShot.id}->${toShot.id}`,
          fromShotId: fromShot.id,
          toShotId: toShot.id,
          type: fromShot.transitionOut?.type || win?.type || "cut",
          inWindow: false,
          cutSec,
        };
      }
    }
    transition = bestPair;
  }

  return { shot, lyric, transition };
}

function normalizeProjectMeta(ctx) {
  if (!ctx?.project) return null;
  const p = ctx.project;
  return {
    storyboardFile: String(p.storyboardFile),
    storyboardSha256: String(p.storyboardSha256),
    beatsSha256: p.beatsSha256 ? String(p.beatsSha256) : null,
    audioPath: String(p.audioPath),
    audioSha256: String(p.audioSha256),
    customSceneModule: p.customSceneModule ? String(p.customSceneModule) : null,
    customSceneSha256: p.customSceneSha256 ? String(p.customSceneSha256) : null,
  };
}

function normalizeAuthoredMeta(ctx, storyboard, fallbackFps, fallbackOffsetSec) {
  if (ctx?.authored) {
    const a = ctx.authored;
    return {
      aspect: String(a.aspect),
      fps: Number(a.fps),
      range: {
        startSec: Number(a.range.startSec),
        endSec: Number(a.range.endSec),
      },
      sourceOffsetSec: Number(a.sourceOffsetSec ?? a.range.startSec ?? 0),
      totalFrames: Math.round(Number(a.totalFrames)),
    };
  }
  const rangeStart = Number(storyboard?.range?.startSec ?? 0);
  const rangeEnd = Number(
    storyboard?.range?.endSec ??
      (storyboard?.shots?.length ? storyboard.shots[storyboard.shots.length - 1].endSec : 12),
  );
  const fps = Math.max(12, Math.min(60, Number(storyboard?.fps || fallbackFps || 30)));
  const durationSec = Math.max(0.5, rangeEnd - rangeStart);
  return {
    aspect: String(storyboard?.aspect || "16:9"),
    fps,
    range: { startSec: rangeStart, endSec: rangeEnd },
    sourceOffsetSec: Number(fallbackOffsetSec ?? storyboard?.audio?.sourceOffsetSec ?? rangeStart),
    totalFrames: Math.max(1, Math.round(durationSec * fps)),
  };
}

function buildViewWarning(viewState, authored) {
  if (!viewState.isSyntheticView) return null;
  const parts = [];
  if (viewState.previewAspect !== authored.aspect) {
    parts.push(`aspect=${viewState.previewAspect} (authored=${authored.aspect})`);
  }
  if (viewState.forcedStyleId) {
    parts.push(`forcedStyle=${viewState.forcedStyleId}`);
  }
  return `Synthetic preview active (${parts.join(", ")}); exported coordinates and metadata remain anchored to authored project (${authored.aspect}, ${authored.fps}fps).`;
}

/**
 * Mirrors `core/schema/review-plan.v1.mjs` validation rules strictly on the client:
 * checks full project digests (including customSceneModule/customSceneSha256),
 * authored specs (aspect, fps, range, sourceOffsetSec, totalFrames), note frame bounds,
 * timestamps, categories, text length, and target existence / adjacent transitions.
 */
function inspectImportedPlan(plan, ctx, storyboard) {
  if (!isPlainObj(plan)) {
    return {
      status: "invalid",
      errors: ["Expected a review-plan.v1 JSON object"],
      mismatches: [],
      notes: [],
    };
  }

  const errors = [];
  const mismatches = [];
  const check = (ok, label) => {
    if (!ok) errors.push(`Invalid ${label}`);
  };
  const match = (actual, expected, label) => {
    if (actual !== expected) mismatches.push(`${label} differs from current project`);
  };

  check(plan.schemaVersion === 1, "schemaVersion");
  check(
    isNonEmptyStr(plan.createdAt) && ISO_TS_RE.test(plan.createdAt) && Number.isFinite(Date.parse(plan.createdAt)),
    "createdAt (ISO timestamp)",
  );

  const p = isPlainObj(plan.project) ? plan.project : {};
  const a = isPlainObj(plan.authored) ? plan.authored : {};
  const range = isPlainObj(a.range) ? a.range : {};

  check(isPortableRelPath(p.storyboardFile), "project.storyboardFile");
  check(isPortableRelPath(p.audioPath), "project.audioPath");
  check(isSha256(p.storyboardSha256), "project.storyboardSha256");
  check(isSha256(p.audioSha256), "project.audioSha256");
  check(p.beatsSha256 === null || isSha256(p.beatsSha256), "project.beatsSha256");
  check(
    p.customSceneModule === null
      ? p.customSceneSha256 === null
      : isPortableRelPath(p.customSceneModule) && isSha256(p.customSceneSha256),
    "project.customSceneModule/customSceneSha256",
  );

  check(SUPPORTED_ASPECTS.includes(a.aspect), "authored.aspect");
  check(Number.isInteger(a.fps) && a.fps >= 12 && a.fps <= 60, "authored.fps");
  check(
    Number.isFinite(range.startSec) &&
      range.startSec >= 0 &&
      Number.isFinite(range.endSec) &&
      range.endSec > range.startSec,
    "authored.range",
  );
  check(Number.isFinite(a.sourceOffsetSec) && a.sourceOffsetSec >= 0, "authored.sourceOffsetSec");
  check(Number.isSafeInteger(a.totalFrames) && a.totalFrames > 0, "authored.totalFrames");

  if (plan.proxy != null) {
    check(
      isPlainObj(plan.proxy) &&
        isNonEmptyStr(plan.proxy.path) &&
        isSha256(plan.proxy.sha256) &&
        Number.isSafeInteger(plan.proxy.startFrame) &&
        plan.proxy.startFrame >= 0,
      "proxy",
    );
  }

  if (ctx?.project && ctx?.authored) {
    for (const k of [
      "storyboardFile",
      "storyboardSha256",
      "beatsSha256",
      "audioPath",
      "audioSha256",
      "customSceneModule",
      "customSceneSha256",
    ]) {
      match(p[k] ?? null, ctx.project[k] ?? null, `project.${k}`);
    }
    for (const k of ["aspect", "fps", "sourceOffsetSec", "totalFrames"]) {
      match(a[k], ctx.authored[k], `authored.${k}`);
    }
    match(range.startSec, ctx.authored.range.startSec, "authored.range.startSec");
    match(range.endSec, ctx.authored.range.endSec, "authored.range.endSec");
  } else {
    mismatches.push("current preview is not bound to a project reviewContext");
  }

  check(Array.isArray(plan.notes), "notes");
  const rawNotes = Array.isArray(plan.notes) ? plan.notes : [];
  const shots = Array.isArray(storyboard?.shots) ? storyboard.shots : [];
  const lyricIds = new Set((storyboard?.lyrics || []).map((l) => l.id));
  const seenIds = new Set();
  const parsedNotes = [];
  const checkBoardTargets = Boolean(storyboard) && mismatches.length === 0;

  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i];
    const key = `notes[${i}]`;
    if (!isPlainObj(n)) {
      check(false, key);
      continue;
    }
    check(isNonEmptyStr(n.id) && !seenIds.has(n.id), `${key}.id (non-empty, unique)`);
    if (isNonEmptyStr(n.id)) seenIds.add(n.id);

    const frameLimit = Number.isSafeInteger(a.totalFrames) && a.totalFrames > 0 ? a.totalFrames : 0;
    check(
      Number.isSafeInteger(n.frame) && n.frame >= 0 && n.frame < frameLimit,
      `${key}.frame (out of range)`,
    );

    if (Number.isInteger(a.fps) && a.fps > 0 && Number.isSafeInteger(n.frame)) {
      const clip = n.frame / a.fps;
      check(nearSec(n.clipSec, clip), `${key}.clipSec`);
      if (Number.isFinite(range.startSec)) {
        check(nearSec(n.storySec, range.startSec + clip), `${key}.storySec`);
      }
      if (Number.isFinite(a.sourceOffsetSec)) {
        check(nearSec(n.sourceAudioSec, a.sourceOffsetSec + clip), `${key}.sourceAudioSec`);
      }
    }

    check(VALID_CATEGORY_SET.has(n.category), `${key}.category`);
    check(isNonEmptyStr(n.text) && [...n.text.trim()].length <= 2000, `${key}.text`);

    const t = isPlainObj(n.target) ? n.target : {};
    const { kind, id, fromShotId, toShotId } = t;
    let targetOk = false;
    if (kind === "shot") {
      targetOk = isNonEmptyStr(id) && (!checkBoardTargets || shots.some((s) => s.id === id));
    } else if (kind === "lyric") {
      targetOk = isNonEmptyStr(id) && (!checkBoardTargets || lyricIds.has(id));
    } else if (kind === "transition") {
      if (checkBoardTargets) {
        targetOk = shots.some(
          (s, j) =>
            j + 1 < shots.length &&
            id === `${s.id}->${shots[j + 1].id}` &&
            (fromShotId === undefined || fromShotId === s.id) &&
            (toShotId === undefined || toShotId === shots[j + 1].id),
        );
      } else {
        targetOk =
          isNonEmptyStr(id) &&
          id.includes("->") &&
          (!fromShotId || id.startsWith(`${fromShotId}->`)) &&
          (!toShotId || id.endsWith(`->${toShotId}`));
      }
    } else if (kind === "audio") {
      targetOk = id === "master" || id === "foley";
    } else if (kind === "global") {
      targetOk = id === "project";
    }
    check(targetOk, `${key}.target (expected existing target or adjacent transition)`);

    parsedNotes.push({
      id: String(n.id ?? `N${i + 1}`),
      frame: Number.isSafeInteger(n.frame) ? n.frame : 0,
      clipSec: round6(n.clipSec ?? 0),
      storySec: round6(n.storySec ?? 0),
      sourceAudioSec: round6(n.sourceAudioSec ?? 0),
      target: {
        kind: String(kind ?? "global"),
        id: String(id ?? "project"),
        ...(fromShotId !== undefined ? { fromShotId: String(fromShotId) } : {}),
        ...(toShotId !== undefined ? { toShotId: String(toShotId) } : {}),
      },
      category: VALID_CATEGORY_SET.has(n.category) ? n.category : "other",
      text: String(n.text ?? ""),
    });
  }

  const status = errors.length ? "invalid" : mismatches.length ? "stale" : "valid";
  return { status, errors, mismatches, notes: parsedNotes };
}

export function mountReviewWorkbench({
  containerEl,
  mode,
  loadErrors = [],
  audioError = null,
  context = null,
  storyboard = null,
  initialPreviewAspect = "16:9",
  initialForcedStyleId = null,
  initialFps = 30,
  initialAudioOffsetSec = 0,
  onSeekFrame = null,
  onResetView = null,
  onNotesChange = null,
} = {}) {
  const validContext = isValidReviewContext(context) ? context : null;
  const normalizedErrors = Array.isArray(loadErrors)
    ? loadErrors.map((e) => (typeof e === "string" ? e : `${e.resource || "resource"}: ${e.message || String(e)}`))
    : [];

  const resolvedMode =
    mode === "error" || normalizedErrors.length > 0
      ? "error"
      : mode === "project"
        ? "project"
        : "demo";

  const baseCanExport = resolvedMode === "project" && Boolean(validContext);
  const authored = normalizeAuthoredMeta(validContext, storyboard, initialFps, initialAudioOffsetSec);

  let currentAudioError = audioError ? String(audioError) : null;
  let currentFrame = 0;
  let notes = [];
  let nextNoteSeq = 1;
  // When an invalid or stale plan is imported, export is hard-locked until cleared or replaced with a valid plan.
  let importLock = null; // null | { status: "stale" | "invalid", reasons: string[] }
  let statusNotice = "";
  let userTouchedCategory = false;

  const isExportAllowed = () => baseCanExport && !importLock && !currentAudioError;
  const isEditingLocked = () => resolvedMode === "error" || Boolean(importLock);

  const viewState = {
    previewAspect: initialPreviewAspect || authored.aspect,
    forcedStyleId: initialForcedStyleId || null,
    isSyntheticView:
      (initialPreviewAspect || authored.aspect) !== authored.aspect || Boolean(initialForcedStyleId),
  };

  let selectedTarget = { kind: "shot", id: storyboard?.shots?.[0]?.id || "S1" };
  let audioTargetId = "master";

  const computeTimeAtFrame = (frameIndex) => {
    const maxFrame = Math.max(0, authored.totalFrames - 1);
    const f = Math.max(0, Math.min(maxFrame, Math.round(Number(frameIndex) || 0)));
    const clipSec = round6(f / authored.fps);
    const storySec = round6(authored.range.startSec + clipSec);
    const sourceAudioSec = round6(authored.sourceOffsetSec + clipSec);
    return { frame: f, clipSec, storySec, sourceAudioSec };
  };

  // --- Build DOM safely (zero innerHTML interpolation) ---
  containerEl.textContent = "";

  const root = el("section", {
    className: "rw-panel",
    attrs: { "data-review-root": "", "aria-label": "Versecut 交互式审片批注台" },
  });

  const modeBadge = el("span", { className: "rw-badge" });
  const headerTop = el("div", { className: "rw-head" }, [
    el("div", { className: "rw-head-title" }, [
      el("h2", { textContent: "审片批注台" }),
      modeBadge,
    ]),
    el("div", { className: "rw-head-meta" }),
  ]);
  const headMetaEl = headerTop.querySelector(".rw-head-meta");

  const errorBanner = el("div", {
    className: "rw-banner rw-banner-error",
    attrs: { "data-review-error-banner": "", role: "alert" },
    hidden: true,
  });

  const synthBanner = el("div", {
    className: "rw-banner rw-banner-warn",
    attrs: { "data-review-synthetic-banner": "" },
    hidden: true,
  });

  const importBanner = el("div", {
    className: "rw-banner rw-banner-warn",
    attrs: { "data-review-import-banner": "" },
    hidden: true,
  });

  const frameCard = el("div", { className: "rw-card rw-frame-card" });
  const frameTitleEl = el("div", { className: "rw-frame-code" });
  const frameDetailEl = el("div", { className: "rw-frame-sub" });
  frameCard.appendChild(frameTitleEl);
  frameCard.appendChild(frameDetailEl);

  const targetRow = el("div", { className: "rw-target-grid" });
  const targetButtons = {};
  const TARGET_BTN_META = [
    { kind: "shot", label: "当前镜头" },
    { kind: "lyric", label: "当前歌词" },
    { kind: "transition", label: "相邻转场" },
    { kind: "audio", label: "音轨" },
    { kind: "global", label: "全片全局" },
  ];

  for (const def of TARGET_BTN_META) {
    const sub = el("span", { className: "rw-target-id" });
    const btn = el(
      "button",
      {
        type: "button",
        className: "rw-target-btn",
        attrs: { "data-review-target-btn": def.kind },
      },
      [el("span", { className: "rw-target-lbl", textContent: def.label }), sub],
    );
    btn._subEl = sub;
    targetButtons[def.kind] = btn;
    targetRow.appendChild(btn);
  }

  const audioScopeRow = el("div", { className: "rw-inline-row", hidden: true }, [
    el("span", { className: "rw-field-label", textContent: "音频目标:" }),
    el("button", {
      type: "button",
      className: "rw-mini-btn active",
      textContent: "原唱主轨 (master)",
      dataset: { audioTarget: "master" },
    }),
    el("button", {
      type: "button",
      className: "rw-mini-btn",
      textContent: "有机拟音 (foley)",
      dataset: { audioTarget: "foley" },
    }),
  ]);

  const categorySelect = el("select", {
    className: "rw-select",
    attrs: { "data-review-category": "", "aria-label": "意见分类" },
  });
  for (const cat of REVIEW_CATEGORIES) {
    categorySelect.appendChild(el("option", { value: cat.value, textContent: cat.label }));
  }

  const noteInput = el("textarea", {
    className: "rw-textarea",
    rows: 3,
    placeholder: "写明具体修改要求（例如：人物推近一点、这句词提前 0.15s、换水墨转场）…",
    attrs: { "data-review-note-input": "", "aria-label": "修改意见内容" },
  });

  const addBtn = el("button", {
    type: "button",
    className: "rw-btn rw-btn-primary",
    textContent: "锚定当前帧并添加批注",
    attrs: { "data-review-add-btn": "" },
  });

  const composer = el("div", { className: "rw-card rw-composer" }, [
    el("div", { className: "rw-section-label", textContent: "1. 选择定位对象" }),
    targetRow,
    audioScopeRow,
    el("div", { className: "rw-section-label", textContent: "2. 分类与具体修改意见" }),
    categorySelect,
    noteInput,
    addBtn,
  ]);

  const notesHeader = el("div", { className: "rw-list-head" });
  const notesCountEl = el("span", { textContent: "修改单 (0)" });
  const clearBtn = el("button", {
    type: "button",
    className: "rw-link-btn",
    textContent: "清空",
    hidden: true,
    attrs: { "data-review-clear-btn": "" },
  });
  notesHeader.appendChild(notesCountEl);
  notesHeader.appendChild(clearBtn);

  const notesListEl = el("div", { className: "rw-notes-list" });
  const statusEl = el("div", { className: "rw-status", attrs: { "aria-live": "polite" } });

  const exportBtn = el("button", {
    type: "button",
    className: "rw-btn rw-btn-primary",
    textContent: "导出 review-plan.v1.json",
    attrs: { "data-review-export-btn": "" },
  });
  const copyBtn = el("button", {
    type: "button",
    className: "rw-btn",
    textContent: "复制给 Agent",
    attrs: { "data-review-copy-btn": "" },
  });
  const importFileInput = el("input", {
    type: "file",
    accept: ".json,application/json",
    style: { display: "none" },
  });
  const importBtn = el("button", {
    type: "button",
    className: "rw-btn rw-btn-subtle",
    textContent: "导入旧单查看",
  });

  const actionBar = el("div", { className: "rw-actions" }, [
    el("div", { className: "rw-actions-row" }, [exportBtn, copyBtn]),
    el("div", { className: "rw-actions-row" }, [importBtn, importFileInput]),
    statusEl,
  ]);

  root.appendChild(headerTop);
  root.appendChild(errorBanner);
  root.appendChild(synthBanner);
  root.appendChild(importBanner);
  root.appendChild(frameCard);
  root.appendChild(composer);
  root.appendChild(notesHeader);
  root.appendChild(notesListEl);
  root.appendChild(actionBar);
  containerEl.appendChild(root);

  // --- Rendering helpers ---
  function renderBanners() {
    const errors = [];
    for (const msg of normalizedErrors) errors.push(msg);
    if (currentAudioError) errors.push(`音频错误: ${currentAudioError}`);
    if (importLock?.status === "invalid") {
      for (const reason of importLock.reasons) errors.push(`导入单非法: ${reason}`);
    }

    errorBanner.textContent = "";
    if (errors.length > 0) {
      errorBanner.hidden = false;
      const title =
        resolvedMode === "error"
          ? "工程资源加载失败（已禁止回退演示并禁用导出）"
          : importLock?.status === "invalid"
            ? "导入的修改单无效（已锁定导出，请清空或重新导入有效单）"
            : "音频播放/加载异常（已锁定导出，请修复音频源后重试）";
      errorBanner.appendChild(el("strong", { textContent: title }));
      for (const line of errors) {
        errorBanner.appendChild(el("div", { className: "rw-banner-line", textContent: `• ${line}` }));
      }
    } else {
      errorBanner.hidden = true;
    }

    synthBanner.textContent = "";
    if (resolvedMode !== "error" && viewState.isSyntheticView) {
      synthBanner.hidden = false;
      const details = [];
      if (viewState.previewAspect !== authored.aspect) {
        details.push(`当前对比画幅 ${viewState.previewAspect} ≠ 工程画幅 ${authored.aspect}`);
      }
      if (viewState.forcedStyleId) {
        details.push(`临时锁定画风 ${viewState.forcedStyleId}`);
      }
      synthBanner.appendChild(el("strong", { textContent: "合成对比视图提醒" }));
      synthBanner.appendChild(
        el("div", {
          className: "rw-banner-line",
          textContent: `${details.join(" · ")}；导出仍锚定工程原画幅 (${authored.aspect}) 与原始坐标。`,
        }),
      );
      if (typeof onResetView === "function") {
        const resetBtn = el("button", {
          type: "button",
          className: "rw-mini-btn rw-reset-btn",
          textContent: "恢复工程原始视图",
        });
        resetBtn.addEventListener("click", () => onResetView());
        synthBanner.appendChild(resetBtn);
      }
    } else {
      synthBanner.hidden = true;
    }

    importBanner.textContent = "";
    if (importLock?.status === "stale") {
      importBanner.hidden = false;
      importBanner.appendChild(
        el("strong", { textContent: "导入修改单已过期（只读查看，已禁止换新指纹重导）" }),
      );
      for (const reason of importLock.reasons) {
        importBanner.appendChild(el("div", { className: "rw-banner-line", textContent: `• ${reason}` }));
      }
      const exitBtn = el("button", {
        type: "button",
        className: "rw-mini-btn rw-reset-btn",
        textContent: "清空旧单并解锁新建",
      });
      exitBtn.addEventListener("click", () => clearNotes());
      importBanner.appendChild(exitBtn);
    } else if (importLock?.status === "invalid") {
      importBanner.hidden = false;
      importBanner.appendChild(
        el("strong", { textContent: "修改单校验未通过（已阻塞导出）" }),
      );
      const exitBtn = el("button", {
        type: "button",
        className: "rw-mini-btn rw-reset-btn",
        textContent: "清除错误并解锁新建",
      });
      exitBtn.addEventListener("click", () => clearNotes());
      importBanner.appendChild(exitBtn);
    } else {
      importBanner.hidden = true;
    }
  }

  function renderHeader() {
    if (resolvedMode === "error") {
      modeBadge.textContent = "加载失败";
      modeBadge.className = "rw-badge rw-badge-error";
      headMetaEl.textContent = "请修复报错资源后刷新，导出已锁定";
    } else if (importLock?.status === "invalid") {
      modeBadge.textContent = "导入单非法";
      modeBadge.className = "rw-badge rw-badge-error";
      headMetaEl.textContent = "已阻塞导出，请清除错误或导入有效修改单";
    } else if (importLock?.status === "stale") {
      modeBadge.textContent = "过期只读";
      modeBadge.className = "rw-badge rw-badge-warn";
      headMetaEl.textContent = "仅可只读复查旧意见，禁止套用新指纹导出";
    } else if (currentAudioError) {
      modeBadge.textContent = "音频异常";
      modeBadge.className = "rw-badge rw-badge-error";
      headMetaEl.textContent = "音频加载或播放失败，已禁用修改单导出";
    } else if (resolvedMode === "demo") {
      modeBadge.textContent = "演示模式";
      modeBadge.className = "rw-badge rw-badge-demo";
      headMetaEl.textContent = "未绑定工程（不可导出修改单）";
    } else if (!baseCanExport) {
      modeBadge.textContent = "无工程指纹";
      modeBadge.className = "rw-badge rw-badge-warn";
      headMetaEl.textContent = "缺少完整 reviewContext，请用 versecut preview 启动";
    } else {
      modeBadge.textContent = "工程已绑定";
      modeBadge.className = "rw-badge rw-badge-ok";
      const shaShort = validContext.project.storyboardSha256.slice(0, 10);
      headMetaEl.textContent = `${validContext.project.storyboardFile} · ${authored.aspect} · ${authored.fps}fps · #${shaShort}`;
    }

    const editingLocked = isEditingLocked();
    exportBtn.disabled = !isExportAllowed();
    copyBtn.disabled = editingLocked || notes.length === 0;
    addBtn.disabled = editingLocked;
    noteInput.disabled = editingLocked;
    categorySelect.disabled = editingLocked;
  }

  function refreshCurrentContextTargets() {
    const t = computeTimeAtFrame(currentFrame);
    frameTitleEl.textContent = `F${t.frame} · 片段 ${fmtSec(t.clipSec)} · 故事 ${fmtSec(t.storySec)} · 原曲 ${fmtSec(t.sourceAudioSec)}`;

    if (resolvedMode === "error" || !storyboard) {
      frameDetailEl.textContent = "未加载有效分镜";
      for (const btn of Object.values(targetButtons)) {
        btn.disabled = true;
        btn._subEl.textContent = "--";
      }
      return { shot: null, lyric: null, transition: null };
    }

    const targets = resolveCurrentTargets(storyboard, t.storySec);
    const shotLabel = targets.shot
      ? `${targets.shot.id} (${targets.shot.framing || "shot"} · ${targets.shot.styleId || storyboard.style?.styleId || "base"})`
      : "无镜头";
    const lyricLabel = targets.lyric ? `${targets.lyric.id} ${targets.lyric.text}` : "间奏 / 无歌词";
    frameDetailEl.textContent = `${shotLabel} ｜ ${lyricLabel}`;

    const locked = isEditingLocked();
    targetButtons.shot.disabled = locked || !targets.shot;
    targetButtons.shot._subEl.textContent = targets.shot ? targets.shot.id : "无";

    targetButtons.lyric.disabled = locked || !targets.lyric;
    targetButtons.lyric._subEl.textContent = targets.lyric ? targets.lyric.id : "间奏";

    targetButtons.transition.disabled = locked || !targets.transition;
    targetButtons.transition._subEl.textContent = targets.transition
      ? `${targets.transition.id}${targets.transition.inWindow ? " · 窗口内" : ""}`
      : "无";

    targetButtons.audio.disabled = locked;
    targetButtons.audio._subEl.textContent = audioTargetId;

    targetButtons.global.disabled = locked;
    targetButtons.global._subEl.textContent = "project";

    if (selectedTarget.kind === "shot" && targets.shot) {
      selectedTarget = { kind: "shot", id: targets.shot.id };
    } else if (selectedTarget.kind === "lyric") {
      if (targets.lyric) {
        selectedTarget = { kind: "lyric", id: targets.lyric.id };
      } else if (targets.shot) {
        selectedTarget = { kind: "shot", id: targets.shot.id };
      }
    } else if (selectedTarget.kind === "transition") {
      if (targets.transition) {
        selectedTarget = {
          kind: "transition",
          id: targets.transition.id,
          fromShotId: targets.transition.fromShotId,
          toShotId: targets.transition.toShotId,
        };
      } else if (targets.shot) {
        selectedTarget = { kind: "shot", id: targets.shot.id };
      }
    } else if (selectedTarget.kind === "audio") {
      selectedTarget = { kind: "audio", id: audioTargetId };
    } else if (selectedTarget.kind === "global") {
      selectedTarget = { kind: "global", id: "project" };
    }

    for (const [kind, btn] of Object.entries(targetButtons)) {
      btn.classList.toggle("active", selectedTarget.kind === kind);
    }
    audioScopeRow.hidden = selectedTarget.kind !== "audio";
    return targets;
  }

  function renderNotes() {
    notesCountEl.textContent = importLock?.status === "stale" ? `只读旧单 (${notes.length})` : `修改单 (${notes.length})`;
    clearBtn.hidden = notes.length === 0 && !importLock;
    clearBtn.textContent = importLock ? "清空并解锁" : "清空";
    copyBtn.disabled = isEditingLocked() || notes.length === 0;
    notesListEl.textContent = "";

    if (notes.length === 0) {
      const emptyMsg =
        resolvedMode === "error"
          ? "当前处于加载失败状态，无法添加或导出批注。"
          : importLock?.status === "invalid"
            ? "上次导入的修改单校验失败，已阻塞导出。请清空错误或导入有效修改单。"
            : "暂无批注。拖动时间轴停在需调整的画面，选对象并添加意见。";
      notesListEl.appendChild(el("div", { className: "rw-empty", textContent: emptyMsg }));
    } else {
      const readOnly = Boolean(importLock);
      for (const note of notes) {
        const targetText = `${note.target.kind}:${note.target.id}`;
        const jumpBtn = el("button", {
          type: "button",
          className: "rw-note-jump",
          textContent: `F${note.frame} (${fmtSec(note.clipSec)})`,
          title: "点击跳转到该帧",
        });
        jumpBtn.addEventListener("click", () => {
          if (typeof onSeekFrame === "function") onSeekFrame(note.frame);
        });

        const topChildren = [
          el("span", { className: "rw-note-id", textContent: note.id }),
          jumpBtn,
          el("span", { className: "rw-pill", textContent: targetText }),
          el("span", { className: "rw-pill rw-pill-cat", textContent: note.category }),
        ];

        if (!readOnly) {
          const delBtn = el("button", {
            type: "button",
            className: "rw-note-del",
            textContent: "删除",
            attrs: { "aria-label": `删除批注 ${note.id}` },
          });
          delBtn.addEventListener("click", () => {
            notes = notes.filter((n) => n.id !== note.id);
            renderNotes();
            if (typeof onNotesChange === "function") onNotesChange(notes);
          });
          topChildren.push(delBtn);
        }

        const item = el(
          "article",
          {
            className: "rw-note-item",
            attrs: { "data-review-note-item": note.id },
          },
          [
            el("div", { className: "rw-note-top" }, topChildren),
            el("div", { className: "rw-note-body", textContent: note.text }),
          ],
        );
        notesListEl.appendChild(item);
      }
    }
    statusEl.textContent = statusNotice;
  }

  function setStatus(msg) {
    statusNotice = msg || "";
    statusEl.textContent = statusNotice;
  }

  function refreshAllUi() {
    renderHeader();
    renderBanners();
    refreshCurrentContextTargets();
    renderNotes();
  }

  function clearNotes() {
    notes = [];
    nextNoteSeq = 1;
    importLock = null;
    refreshAllUi();
    if (typeof onNotesChange === "function") onNotesChange(notes);
    setStatus("已清空修改单并恢复当前工程编辑态");
  }

  function lockInvalidImport(reasons) {
    importLock = {
      status: "invalid",
      reasons: Array.isArray(reasons) && reasons.length ? reasons.map(String) : ["Invalid review-plan JSON"],
    };
    notes = [];
    nextNoteSeq = 1;
    refreshAllUi();
    if (typeof onNotesChange === "function") onNotesChange(notes);
    setStatus(`导入被拦截（${importLock.reasons.length} 项错误），已锁定导出直至清空或导入有效单`);
    return {
      status: "invalid",
      valid: false,
      stale: false,
      canExport: false,
      importedCount: 0,
      errors: [...importLock.reasons],
      mismatches: [],
    };
  }

  // --- Public Review API ---
  function addNote(spec = {}) {
    if (resolvedMode === "error") {
      throw new Error("Cannot add review notes while project resources failed to load.");
    }
    if (importLock) {
      throw new Error(
        `Cannot add notes while in ${importLock.status} imported-plan lock. Clear the imported plan first.`,
      );
    }
    const text = String(spec.text ?? "").trim();
    if (!text) {
      throw new Error("Review note text must be non-empty.");
    }
    const t = computeTimeAtFrame(spec.frame ?? currentFrame);
    const liveTargets = resolveCurrentTargets(storyboard, t.storySec);

    const kind = spec.kind || selectedTarget.kind || "shot";
    if (!VALID_TARGET_KIND_SET.has(kind)) {
      throw new Error(`Invalid target kind: ${kind}`);
    }

    let target;
    if (kind === "shot") {
      const id = String(spec.id || liveTargets.shot?.id || "").trim();
      if (!id) throw new Error("No shot available at current frame.");
      target = { kind: "shot", id };
    } else if (kind === "lyric") {
      const id = String(spec.id || liveTargets.lyric?.id || "").trim();
      if (!id) throw new Error("No active lyric available at current frame.");
      target = { kind: "lyric", id };
    } else if (kind === "transition") {
      let fromShotId = spec.fromShotId || null;
      let toShotId = spec.toShotId || null;
      if ((!fromShotId || !toShotId) && typeof spec.id === "string" && spec.id.includes("->")) {
        const parts = spec.id.split("->");
        fromShotId = fromShotId || parts[0]?.trim();
        toShotId = toShotId || parts[1]?.trim();
      }
      if ((!fromShotId || !toShotId) && liveTargets.transition) {
        fromShotId = liveTargets.transition.fromShotId;
        toShotId = liveTargets.transition.toShotId;
      }
      if (!fromShotId || !toShotId) {
        throw new Error("No transition pair available for transition note.");
      }
      target = {
        kind: "transition",
        id: `${fromShotId}->${toShotId}`,
        fromShotId,
        toShotId,
      };
    } else if (kind === "audio") {
      const id = spec.id === "foley" ? "foley" : "master";
      target = { kind: "audio", id };
    } else {
      target = { kind: "global", id: "project" };
    }

    const category = String(spec.category || categorySelect.value || "other");
    if (!VALID_CATEGORY_SET.has(category)) {
      throw new Error(`Invalid review category: ${category}`);
    }

    const note = {
      id: `N${nextNoteSeq++}`,
      frame: t.frame,
      clipSec: t.clipSec,
      storySec: t.storySec,
      sourceAudioSec: t.sourceAudioSec,
      target,
      category,
      text,
    };
    notes = [...notes, note];
    renderNotes();
    if (typeof onNotesChange === "function") onNotesChange(notes);
    return { ...note, target: { ...note.target } };
  }

  function exportPlan() {
    if (!isExportAllowed() || !validContext) {
      const reason =
        resolvedMode === "error"
          ? "Cannot export review-plan.v1.json: explicit project resources failed to load."
          : currentAudioError
            ? `Cannot export review-plan.v1.json: audio error active (${currentAudioError}).`
            : importLock?.status === "invalid"
            ? `Cannot export review-plan.v1.json: invalid imported plan active (${importLock.reasons[0] || "validation failed"}). Clear or import a valid plan first.`
            : importLock?.status === "stale"
              ? "Cannot export review-plan.v1.json: imported plan is stale (read-only) and cannot be re-stamped with current project digests."
              : resolvedMode === "demo"
                ? "Cannot export review-plan.v1.json in demo mode (no bound project)."
                : "Cannot export review-plan.v1.json without a valid reviewContext.";
      throw new Error(reason);
    }

    const viewWarning = buildViewWarning(viewState, authored);
    const plan = {
      schemaVersion: REVIEW_PLAN_SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
      project: normalizeProjectMeta(validContext),
      authored: {
        aspect: authored.aspect,
        fps: authored.fps,
        range: {
          startSec: authored.range.startSec,
          endSec: authored.range.endSec,
        },
        sourceOffsetSec: authored.sourceOffsetSec,
        totalFrames: authored.totalFrames,
      },
      proxy: null,
      notes: notes.map((n) => ({
        id: n.id,
        frame: n.frame,
        clipSec: n.clipSec,
        storySec: n.storySec,
        sourceAudioSec: n.sourceAudioSec,
        target: { ...n.target },
        category: n.category,
        text: n.text,
      })),
    };
    if (viewWarning) {
      plan.viewWarning = viewWarning;
    }
    return plan;
  }

  function importPlan(planObj) {
    let parsed = planObj;
    if (typeof planObj === "string") {
      try {
        parsed = JSON.parse(planObj);
      } catch (err) {
        return lockInvalidImport([`Malformed JSON: ${err.message || String(err)}`]);
      }
    }

    const report = inspectImportedPlan(parsed, validContext, storyboard);
    if (report.status === "invalid") {
      return lockInvalidImport(report.errors);
    }

    notes = report.notes;
    nextNoteSeq = notes.length + 1;

    if (report.status === "stale") {
      importLock = { status: "stale", reasons: [...report.mismatches] };
      refreshAllUi();
      if (typeof onNotesChange === "function") onNotesChange(notes);
      setStatus(`已只读载入 ${notes.length} 条过期旧批注（禁止换新指纹重导）`);
      return {
        status: "stale",
        valid: false,
        stale: true,
        canExport: false,
        importedCount: notes.length,
        errors: [],
        mismatches: [...report.mismatches],
      };
    }

    importLock = null;
    refreshAllUi();
    if (typeof onNotesChange === "function") onNotesChange(notes);
    setStatus(`已载入 ${notes.length} 条有效工程批注`);
    return {
      status: "valid",
      valid: true,
      stale: false,
      canExport: isExportAllowed(),
      importedCount: notes.length,
      errors: [],
      mismatches: [],
    };
  }

  function buildAgentBrief() {
    const fileLabel = validContext?.project?.storyboardFile || "storyboard.v3.json";
    const shaShort = validContext?.project?.storyboardSha256
      ? validContext.project.storyboardSha256.slice(0, 12)
      : "unbound";
    const lines = [
      `# Versecut Revision Request (review-plan.v1)`,
      `模式：Revision（局部精准返工）`,
      `工程分镜：${fileLabel} (sha256: ${shaShort}...)`,
      `原始规格：aspect=${authored.aspect}, fps=${authored.fps}, range=${authored.range.startSec}s..${authored.range.endSec}s, totalFrames=${authored.totalFrames}`,
    ];
    const vw = buildViewWarning(viewState, authored);
    if (vw) {
      lines.push(`合成视图提醒：${vw}`);
    }
    lines.push(
      ``,
      `请先执行 \`versecut review-plan --project <project> --input <review-plan.v1.json> --json\` 校验摘要与目标，再仅针对下列指定目标实施最小修改并汇报影响范围：`,
      ``,
    );
    if (notes.length === 0) {
      lines.push(`（当前尚未添加批注）`);
    } else {
      for (const n of notes) {
        lines.push(
          `- [${n.id}] F${n.frame} (clip=${n.clipSec}s / story=${n.storySec}s / audio=${n.sourceAudioSec}s) · target=${n.target.kind}:${n.target.id} · category=${n.category} · ${n.text}`,
        );
      }
    }
    return lines.join("\n");
  }

  function getState() {
    return {
      mode: resolvedMode,
      canExport: isExportAllowed(),
      loadErrors: [...normalizedErrors],
      audioError: currentAudioError,
      importLock: importLock ? { status: importLock.status, reasons: [...importLock.reasons] } : null,
      context: validContext ? structuredClone(validContext) : null,
      notes: notes.map((n) => ({ ...n, target: { ...n.target } })),
      viewState: { ...viewState },
    };
  }

  // --- Wire UI events ---
  const DEFAULT_CATEGORY_BY_KIND = {
    shot: "acting",
    lyric: "lyric-timing",
    transition: "transition",
    audio: "audio",
    global: "other",
  };

  for (const [kind, btn] of Object.entries(targetButtons)) {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      selectedTarget = { kind, id: "" };
      if (!userTouchedCategory && DEFAULT_CATEGORY_BY_KIND[kind]) {
        categorySelect.value = DEFAULT_CATEGORY_BY_KIND[kind];
      }
      refreshCurrentContextTargets();
    });
  }

  for (const ab of audioScopeRow.querySelectorAll("[data-audio-target]")) {
    ab.addEventListener("click", () => {
      audioTargetId = ab.dataset.audioTarget === "foley" ? "foley" : "master";
      for (const sibling of audioScopeRow.querySelectorAll("[data-audio-target]")) {
        sibling.classList.toggle("active", sibling === ab);
      }
      refreshCurrentContextTargets();
    });
  }

  categorySelect.addEventListener("change", () => {
    userTouchedCategory = true;
  });

  addBtn.addEventListener("click", () => {
    try {
      const created = addNote({
        kind: selectedTarget.kind,
        id: selectedTarget.id,
        fromShotId: selectedTarget.fromShotId,
        toShotId: selectedTarget.toShotId,
        category: categorySelect.value,
        text: noteInput.value,
      });
      noteInput.value = "";
      userTouchedCategory = false;
      setStatus(`已添加 ${created.id} @ F${created.frame} (${created.target.kind}:${created.target.id})`);
    } catch (err) {
      setStatus(err.message || String(err));
    }
  });

  noteInput.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault();
      addBtn.click();
    }
  });

  clearBtn.addEventListener("click", () => clearNotes());

  exportBtn.addEventListener("click", () => {
    try {
      const plan = exportPlan();
      const blob = new Blob([`${JSON.stringify(plan, null, 2)}\n`], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "review-plan.v1.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`已导出 review-plan.v1.json（${plan.notes.length} 条批注）`);
    } catch (err) {
      setStatus(err.message || String(err));
    }
  });

  copyBtn.addEventListener("click", async () => {
    const brief = buildAgentBrief();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(brief);
        setStatus(`已复制 ${notes.length} 条修改单指令到剪贴板`);
      } else {
        setStatus("浏览器不支持剪贴板 API，请使用导出 JSON 或调用 buildAgentBrief()");
      }
    } catch {
      setStatus("剪贴板权限受限，可直接点击导出 review-plan.v1.json");
    }
  });

  importBtn.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    importFileInput.value = "";
    if (!file) return;
    try {
      const rawText = await file.text();
      importPlan(rawText);
    } catch (err) {
      lockInvalidImport([`读取文件失败: ${err.message || String(err)}`]);
    }
  });

  // Initial render
  refreshAllUi();

  const reviewApi = {
    getState,
    addNote,
    exportPlan,
    importPlan,
    clearNotes,
    buildAgentBrief,
  };

  window.__MV_REVIEW__ = reviewApi;

  return {
    api: reviewApi,
    syncPlayback({ frame, previewAspect, forcedStyleId } = {}) {
      if (Number.isFinite(Number(frame))) {
        currentFrame = Math.max(0, Math.min(authored.totalFrames - 1, Math.round(Number(frame))));
      }
      if (typeof previewAspect === "string" && previewAspect) {
        viewState.previewAspect = previewAspect;
      }
      if (forcedStyleId !== undefined) {
        viewState.forcedStyleId = forcedStyleId || null;
      }
      viewState.isSyntheticView =
        viewState.previewAspect !== authored.aspect || Boolean(viewState.forcedStyleId);
      renderBanners();
      refreshCurrentContextTargets();
    },
    setAudioError(msg) {
      currentAudioError = msg ? String(msg) : null;
      renderHeader();
      renderBanners();
    },
    getNoteFrames() {
      return notes.map((n) => n.frame);
    },
  };
}
