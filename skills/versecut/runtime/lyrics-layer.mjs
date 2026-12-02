/**
 * Versecut v5.5 — Diegetic Craft Lyrics, Grapheme-Aware Line Planner & Safe-Zone Presentation Layer
 *
 * Pure DOM-free exports (`resolveActiveLyric`, `resolveLyricState`, `planLyricLines`) are shared
 * across Node schema validation, automated tests, and the browser optical stage.
 *
 * Every art style owns a bespoke physical-medium subtitle container rather than a generic dark bar:
 *   - `pixel-dialogue`   : 16-bit RPG navy/gold double-frame dialogue box + live pixel hero portrait
 *   - `kraft-tape`       : Hand-torn lined notebook strip + diagonal striped washi tapes
 *   - `crayon-mist`      : Soft watercolor white wash aura + pastel halo
 *   - `ink-colophon`     : Xuan paper negative-space calligraphy inscription + vermilion seal chop
 *   - `shadow-plaque`    : Traditional shadow-theater carved dark-wood gold plaque
 *   - `popup-bookmark`   : Thick cream die-cut cardstock tab with top semi-circle pull ear
 *   - `riso-knockout`    : Indie zine stamp frame + fluorescent-pink star badge
 *   - `ukiyoe-cartouche` : Edo woodblock double-line cream title cartouche
 *   - `rubber-title-card`: 1930s silent-cinema double-border ink title card
 *   - `starlight-glass`  : Cinematic twilight glass aura with crisp luminous highlight
 */
import { clamp, EASE, getAspectGeometry } from "./motion.mjs";

const TIER_SPEC_16_9 = {
  l1: { sizePx: 56, weight: 700, lineHeight: 1.24, letterSpacingEm: 0.04, maxLines: 2 },
  turn: { sizePx: 62, weight: 800, lineHeight: 1.22, letterSpacingEm: 0.05, maxLines: 2 },
  hero: { sizePx: 68, weight: 900, lineHeight: 1.18, letterSpacingEm: 0.05, maxLines: 2 },
  poem: { sizePx: 72, weight: 700, lineHeight: 1.32, letterSpacingEm: 0.22, maxLines: 2 },
};

const TIER_SPEC_9_16 = {
  l1: { sizePx: 96, weight: 700, lineHeight: 1.15, letterSpacingEm: 0.0, maxLines: 3 },
  turn: { sizePx: 98, weight: 800, lineHeight: 1.14, letterSpacingEm: 0.0, maxLines: 3 },
  hero: { sizePx: 100, weight: 900, lineHeight: 1.12, letterSpacingEm: 0.0, maxLines: 3 },
  poem: { sizePx: 96, weight: 700, lineHeight: 1.22, letterSpacingEm: 0.12, maxLines: 3 },
};

const TIER_SPEC_COMPACT = {
  l1: { sizePx: 60, weight: 700, lineHeight: 1.20, letterSpacingEm: 0.03, maxLines: 3 },
  turn: { sizePx: 64, weight: 800, lineHeight: 1.18, letterSpacingEm: 0.04, maxLines: 3 },
  hero: { sizePx: 68, weight: 900, lineHeight: 1.16, letterSpacingEm: 0.04, maxLines: 3 },
  poem: { sizePx: 68, weight: 700, lineHeight: 1.26, letterSpacingEm: 0.14, maxLines: 2 },
};

const PIXEL_HERO_PORTRAIT_SVG = `<svg viewBox="0 0 12 12" width="58" height="58" style="display:block;image-rendering:pixelated;border:3px solid #F2D27A;background:#26345C;flex-shrink:0;">
  <rect x="3" y="1" width="6" height="2" fill="#7D4927"/>
  <rect x="2" y="2" width="8" height="3" fill="#9A5B32"/>
  <rect x="3" y="4" width="6" height="5" fill="#FCD7B0"/>
  <rect x="4" y="5" width="1" height="2" fill="#1D1622"/>
  <rect x="7" y="5" width="1" height="2" fill="#1D1622"/>
  <rect x="3" y="7" width="1" height="1" fill="#F28A8A"/>
  <rect x="8" y="7" width="1" height="1" fill="#F28A8A"/>
  <rect x="5" y="7" width="2" height="1" fill="#A84B40"/>
  <rect x="2" y="9" width="8" height="3" fill="#D9453B"/>
  <rect x="4" y="9" width="4" height="3" fill="#F6EFD6"/>
</svg>`;

const GRAPHEME_SEG = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

function splitGraphemes(text) {
  const s = String(text ?? "");
  if (!s) return [];
  if (GRAPHEME_SEG) {
    return Array.from(GRAPHEME_SEG.segment(s), (seg) => seg.segment);
  }
  return Array.from(s);
}

const LATIN_WORD_RE = /^[A-Za-z0-9'\-]+$/;
const SPACE_RE = /^\s+$/;
const WIDE_GLYPH_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF\u3000-\u30FF\uAC00-\uD7AF\p{Extended_Pictographic}]/u;
const BREAK_AFTER_PUNCT_RE = /[，,、。；;：:！!？?—\-\s]$/;
const NO_LINE_START_RE = /^[，,、。；;：:！!？?»》】）」』\)\]\.]/;
const NO_LINE_END_RE = /[«《【（「『\(\[]$/;

function tokenizeLineUnits(text) {
  const graphemes = splitGraphemes(text);
  const units = [];
  let buf = "";
  const flush = () => {
    if (buf) {
      units.push(buf);
      buf = "";
    }
  };
  for (const g of graphemes) {
    if (LATIN_WORD_RE.test(g)) {
      buf += g;
    } else if (SPACE_RE.test(g)) {
      flush();
      if (!units.length || !SPACE_RE.test(units[units.length - 1])) {
        units.push(" ");
      }
    } else {
      flush();
      units.push(g);
    }
  }
  flush();
  return units;
}

function estimateGraphemeEm(g) {
  if (SPACE_RE.test(g)) return 0.30;
  if (WIDE_GLYPH_RE.test(g)) return 1.02;
  if (/^[A-ZWM]$/.test(g)) return 0.66;
  if (/^[ilI1.,:;'|!]$/.test(g)) return 0.34;
  return 0.56;
}

export function estimateTextWidthPx(text, fontPx, letterSpacingEm = 0) {
  const gs = splitGraphemes(text);
  if (!gs.length) return 0;
  let em = 0;
  for (let i = 0; i < gs.length; i++) {
    em += estimateGraphemeEm(gs[i]);
    if (i < gs.length - 1) em += letterSpacingEm;
  }
  return Math.max(0, em * fontPx);
}

function splitLongToken(token, maxWidthPx, fontPx, letterSpacingEm) {
  const gs = splitGraphemes(token);
  if (gs.length <= 1) return [token];
  const pieces = [];
  let cur = "";
  for (const g of gs) {
    const next = cur + g;
    if (cur && estimateTextWidthPx(next, fontPx, letterSpacingEm) > maxWidthPx) {
      pieces.push(cur);
      cur = g;
    } else {
      cur = next;
    }
  }
  if (cur) pieces.push(cur);
  return pieces;
}

function balanceUnitsIntoLines(units, maxWidthPx, fontPx, letterSpacingEm, maxLines) {
  // Expand any unbreakable token that individually exceeds maxWidthPx
  const atoms = [];
  for (const u of units) {
    if (estimateTextWidthPx(u, fontPx, letterSpacingEm) > maxWidthPx && splitGraphemes(u).length > 1) {
      atoms.push(...splitLongToken(u, maxWidthPx, fontPx, letterSpacingEm));
    } else {
      atoms.push(u);
    }
  }

  // Greedy check to determine minimal needed line count
  const greedyLines = [];
  let cur = "";
  for (const a of atoms) {
    if (!cur && SPACE_RE.test(a)) continue;
    const candidate = cur + a;
    if (cur && estimateTextWidthPx(candidate.trimEnd(), fontPx, letterSpacingEm) > maxWidthPx) {
      greedyLines.push(cur.trim());
      cur = SPACE_RE.test(a) ? "" : a;
    } else {
      cur = candidate;
    }
  }
  if (cur.trim()) greedyLines.push(cur.trim());
  if (greedyLines.length <= 1) return greedyLines;
  if (greedyLines.length > maxLines) return greedyLines;

  // Dynamic-programming balanced line wrapping minimizing raggedness + favoring punctuation breaks
  const n = atoms.length;
  const lineText = (i, j) => atoms.slice(i, j).join("").trim();
  const dp = Array.from({ length: maxLines + 1 }, () => new Array(n + 1).fill(Infinity));
  const parent = Array.from({ length: maxLines + 1 }, () => new Array(n + 1).fill(-1));
  dp[0][0] = 0;

  const targetCount = greedyLines.length;
  const totalWidth = estimateTextWidthPx(atoms.join("").trim(), fontPx, letterSpacingEm);
  const idealWidth = Math.min(maxWidthPx, totalWidth / Math.max(1, targetCount));

  for (let l = 1; l <= targetCount; l++) {
    for (let j = 1; j <= n; j++) {
      for (let i = l - 1; i < j; i++) {
        if (!Number.isFinite(dp[l - 1][i])) continue;
        const txt = lineText(i, j);
        if (!txt) continue;
        const w = estimateTextWidthPx(txt, fontPx, letterSpacingEm);
        if (w > maxWidthPx) continue;
        const diff = (w - idealWidth) / Math.max(1, maxWidthPx);
        const punctBonus = l < targetCount && BREAK_AFTER_PUNCT_RE.test(atoms[j - 1]) ? -0.08 : 0;
        const kinsokuStartPenalty = l > 1 && NO_LINE_START_RE.test(txt) ? 1.5 : 0;
        const kinsokuEndPenalty = l < targetCount && NO_LINE_END_RE.test(txt) ? 1.5 : 0;
        const cjkCount = splitGraphemes(txt.replace(/[，,、。；;：:！!？?\s]/g, "")).length;
        const orphanPenalty = l === targetCount && targetCount >= 2 && cjkCount > 0 && cjkCount < 3 ? 0.85 : 0;
        const tinyPenalty = l === targetCount && w < idealWidth * 0.42 ? 0.32 : 0;
        const cost = dp[l - 1][i] + diff * diff + punctBonus + kinsokuStartPenalty + kinsokuEndPenalty + orphanPenalty + tinyPenalty;
        if (cost < dp[l][j]) {
          dp[l][j] = cost;
          parent[l][j] = i;
        }
      }
    }
  }

  if (!Number.isFinite(dp[targetCount][n])) return greedyLines;

  const out = [];
  let curJ = n;
  for (let l = targetCount; l >= 1; l--) {
    const i = parent[l][curJ];
    if (i < 0) return greedyLines;
    out.unshift(lineText(i, curJ));
    curJ = i;
  }
  return out.filter(Boolean);
}

function getTierSpec(geometry, tier) {
  const t = ["l1", "turn", "hero", "poem"].includes(tier) ? tier : "l1";
  if (geometry.aspect === "9:16") return TIER_SPEC_9_16[t];
  if (geometry.aspect === "16:9") return TIER_SPEC_16_9[t];
  return TIER_SPEC_COMPACT[t];
}

/**
 * Pure grapheme- & word-aware lyric line planner shared by runtime and schema validator.
 * Never splits Latin words unless an individual token exceeds line width; never splits surrogate pairs
 * or emoji ZWJ clusters; shrinks font down to the 5% frame-height floor before reporting `fits: false`.
 */
export function planLyricLines(text, {
  aspect = "16:9",
  tier = "l1",
  fontPx = null,
  letterSpacingEm = null,
  maxWidthPx = null,
  maxHeightPx = null,
  maxLines = null,
  carrierPaddingX = null,
  geometry = null,
} = {}) {
  const geom = geometry || getAspectGeometry(aspect);
  const spec = getTierSpec(geom, tier);
  const isPortrait = geom.aspect === "9:16";
  const band = geom.safeZone.lyricBand;
  const frameHeightFloor = Math.ceil(geom.height * 0.05);
  const padReserveX = Number.isFinite(carrierPaddingX) ? carrierPaddingX : (isPortrait ? 24 : 112);
  const availWidth = Math.max(120, Number.isFinite(maxWidthPx) ? maxWidthPx : (band.right - band.left - padReserveX));
  const availHeight = Number.isFinite(maxHeightPx) ? maxHeightPx : Math.max(140, (band.bottom - band.top) + (isPortrait ? 105 : 18));
  const lineLimit = Math.max(1, Number.isFinite(maxLines) ? maxLines : spec.maxLines);

  const raw = String(text ?? "").trim();
  const baseFontPx = Math.max(frameHeightFloor, Math.round(Number.isFinite(fontPx) ? fontPx : spec.sizePx));
  const baseLs = Number.isFinite(letterSpacingEm) ? letterSpacingEm : spec.letterSpacingEm;

  if (!raw) {
    return {
      lines: [],
      fontPx: baseFontPx,
      letterSpacingEm: baseLs,
      lineHeight: spec.lineHeight,
      maxLineWidthPx: 0,
      totalHeightPx: 0,
      fits: true,
      reason: null,
    };
  }

  const explicitParagraphs = raw.includes("\n")
    ? raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    : [raw];

  const attempt = (tryFontPx, tryLs, tryMaxLines) => {
    const lines = [];
    for (const para of explicitParagraphs) {
      const units = tokenizeLineUnits(para);
      const wrapped = balanceUnitsIntoLines(units, availWidth, tryFontPx, tryLs, tryMaxLines);
      lines.push(...wrapped);
    }
    const maxLineW = lines.reduce((m, ln) => Math.max(m, estimateTextWidthPx(ln, tryFontPx, tryLs)), 0);
    const totalH = lines.length * tryFontPx * spec.lineHeight;
    const okWidth = maxLineW <= availWidth + 1;
    const okLines = lines.length <= tryMaxLines;
    const okHeight = totalH <= availHeight + 1;
    return {
      lines,
      fontPx: tryFontPx,
      letterSpacingEm: tryLs,
      lineHeight: spec.lineHeight,
      maxLineWidthPx: Math.round(maxLineW * 10) / 10,
      totalHeightPx: Math.round(totalH * 10) / 10,
      fits: okWidth && okLines && okHeight,
      reason: !okLines
        ? `Exceeds maxLines (${lines.length} > ${tryMaxLines})`
        : !okWidth
          ? `Line width ${Math.round(maxLineW)}px > ${Math.round(availWidth)}px`
          : !okHeight
            ? `Block height ${Math.round(totalH)}px > ${Math.round(availHeight)}px`
            : null,
    };
  };

  // Pass 1: nominal font & tracking
  let res = attempt(baseFontPx, baseLs, lineLimit);
  if (res.fits) return res;

  // Pass 2: tighten letter spacing slightly while preserving readability
  const tightLs = Math.min(baseLs, isPortrait ? -0.04 : 0.0);
  res = attempt(baseFontPx, tightLs, lineLimit);
  if (res.fits) return res;

  // Pass 3: shrink font size in 2px increments down to the 5% frame-height floor
  for (let fp = baseFontPx - 2; fp >= frameHeightFloor; fp -= 2) {
    res = attempt(fp, tightLs, lineLimit);
    if (res.fits) return res;
  }

  // Pass 4: allow one extra line at floor font size if height fits (for long portrait/CJK lyrics)
  const extraLines = Math.max(lineLimit, isPortrait ? 4 : 3);
  if (extraLines > lineLimit) {
    const ext = attempt(frameHeightFloor, tightLs, extraLines);
    if (ext.fits) return ext;
  }

  // Still does not fit within safe band & 5% floor
  return attempt(frameHeightFloor, tightLs, lineLimit);
}

function evalSingleLyricEnvelope(line, index, tSec) {
  const startSec = Number(line.startSec);
  const endSec = Number.isFinite(Number(line.endSec)) ? Number(line.endSec) : startSec + 3.0;
  const dur = Math.max(0.2, endSec - startSec);
  const localSec = tSec - startSec;
  const inDur = Math.min(0.24, dur * 0.22);
  const outDur = Math.min(0.14, dur * 0.14);
  let alpha = 1;
  let enterP = 1;
  if (localSec < inDur) {
    enterP = clamp((localSec + 0.04) / (inDur + 0.04), 0, 1);
    alpha = EASE.cinemaReveal(enterP);
  } else if (tSec > endSec - outDur) {
    const outP = clamp((endSec + 0.025 - tSec) / (outDur + 0.025), 0, 1);
    alpha = EASE.outCubic(outP);
  }
  return {
    lyric: line,
    index,
    localSec,
    durationSec: dur,
    progress: clamp(localSec / dur, 0, 1),
    enterProgress: enterP,
    alpha: clamp(alpha, 0, 1),
  };
}

/**
 * Resolves the active lyric line AND any simultaneously fading-out predecessor line
 * using binary search for the last line with `startSec - 0.04 <= tSec`.
 */
export function resolveLyricState(lyrics = [], tSec = 0) {
  if (!Array.isArray(lyrics) || !lyrics.length) {
    return { active: null, outgoing: null };
  }

  // Binary search for the last line whose pre-roll window (`startSec - 0.04`) has begun
  let lo = 0;
  let hi = lyrics.length - 1;
  let candidateIdx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (Number(lyrics[mid].startSec) - 0.04 <= tSec) {
      candidateIdx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (candidateIdx < 0) return { active: null, outgoing: null };

  // Find latest line at or before candidateIdx whose window still covers tSec
  let activeIdx = -1;
  for (let i = candidateIdx; i >= 0; i--) {
    const line = lyrics[i];
    const startSec = Number(line.startSec);
    const endSec = Number.isFinite(Number(line.endSec)) ? Number(line.endSec) : startSec + 3.0;
    if (tSec >= startSec - 0.04 && tSec <= endSec + 0.06) {
      activeIdx = i;
      break;
    }
    if (endSec + 0.06 < tSec - 1.0) break;
  }

  if (activeIdx < 0) return { active: null, outgoing: null };

  const active = evalSingleLyricEnvelope(lyrics[activeIdx], activeIdx, tSec);

  // Check if the immediate predecessor is still in its exit fade window -> crossfade smoothly
  let outgoing = null;
  if (activeIdx > 0) {
    const prev = lyrics[activeIdx - 1];
    const prevEnd = Number.isFinite(Number(prev.endSec)) ? Number(prev.endSec) : Number(prev.startSec) + 3.0;
    if (tSec <= prevEnd + 0.06 && tSec >= Number(prev.startSec) - 0.04) {
      const prevEnv = evalSingleLyricEnvelope(prev, activeIdx - 1, tSec);
      // Crossfade down cleanly as incoming lyric rises
      const crossOutAlpha = clamp(prevEnv.alpha * (1 - active.alpha * 0.85), 0, 1);
      if (crossOutAlpha >= 0.02) {
        outgoing = { ...prevEnv, alpha: crossOutAlpha };
      }
    }
  }

  return { active, outgoing };
}

/**
 * Backward-compatible active lyric resolver (returns the incoming/current lyric line without 60ms handoff lag).
 */
export function resolveActiveLyric(lyrics = [], tSec = 0) {
  return resolveLyricState(lyrics, tSec).active;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildWordsHtml(lyric, tSec, { accentColor, baseColor, maxWidthPx, fontPx, letterSpacingEm, carrier, isPortrait, plannedLines = null }) {
  if (!Array.isArray(lyric.words) || !lyric.words.length) return null;

  // Prefer DP-balanced plannedLines (with CJK orphan & kinsoku protection) when word text aligns cleanly
  const breakSet = new Set();
  let alignedToPlan = false;
  if (Array.isArray(plannedLines) && plannedLines.length > 1) {
    const compactPlan = plannedLines.map((ln) => ln.replace(/\s+/g, ""));
    const compactWords = lyric.words.map((w) => String(w.text || "").replace(/\s+/g, ""));
    if (compactPlan.join("") === compactWords.join("")) {
      let lineIdx = 0;
      let acc = "";
      for (let i = 0; i < compactWords.length - 1 && lineIdx < compactPlan.length - 1; i++) {
        acc += compactWords[i];
        if (acc.length >= compactPlan[lineIdx].length) {
          breakSet.add(i);
          lineIdx += 1;
          acc = "";
        }
      }
      alignedToPlan = breakSet.size === plannedLines.length - 1;
    }
  }
  if (!alignedToPlan) {
    breakSet.clear();
    let curLine = "";
    for (let i = 0; i < lyric.words.length; i++) {
      const wt = String(lyric.words[i].text || "");
      const nextLine = curLine + wt;
      if (curLine && estimateTextWidthPx(nextLine.trim(), fontPx, letterSpacingEm) > maxWidthPx) {
        breakSet.add(i - 1);
        curLine = wt.trimStart();
      } else {
        curLine = nextLine;
      }
    }
  }

  return lyric.words
    .map((w, idx) => {
      const active = tSec >= w.startSec && tSec <= w.endSec + 0.05;
      const sung = tSec > w.endSec + 0.05;
      const wordDur = Math.max(0.08, (w.endSec ?? w.startSec + 0.25) - w.startSec);
      const wordProg = active ? clamp((tSec - w.startSec) / wordDur, 0, 1) : 0;
      // Snappy cinema karaoke pop curve on syllable attack (peaks fast, settles gracefully)
      const pop = active ? Math.sin(clamp(wordProg * 2.2, 0, 1) * Math.PI) : 0;
      const liftPx = active ? -(2.5 + pop * 4.5) : 0;
      const sc = active ? (1.04 + pop * 0.09) : 1;
      const br = breakSet.has(idx) ? "<br/>" : "";
      const txt = escapeHtml(w.text);

      if (carrier === "kraft-tape" && active && !isPortrait) {
        const rot = (-2.6 + pop * 1.4).toFixed(2);
        return `<span style="display:inline-block;background:#F7DE56;color:#221B14;padding:0 10px;margin:0 3px;border-radius:3px;box-shadow:3px 5px 0 rgba(36,24,14,0.26);transform:rotate(${rot}deg) translateY(${liftPx.toFixed(1)}px) scale(${sc.toFixed(3)});">${txt}</span>${br}`;
      }
      if (carrier === "pixel-dialogue" && active && !isPortrait) {
        return `<span style="display:inline-block;color:#FFF7CC;text-shadow:3px 0 0 #B83424,-3px 0 0 #B83424,0 3px 0 #B83424,0 -3px 0 #B83424,4px 4px 0 #121626;transform:translateY(${liftPx.toFixed(1)}px) scale(${(sc * 1.04).toFixed(3)});margin:0 4px;">${txt}</span>${br}`;
      }
      if (carrier === "riso-knockout" && active) {
        return `<span style="display:inline-block;color:#FF3378;text-shadow:-3px 2px 0 rgba(38,72,196,0.72),3px -2px 0 rgba(255,214,38,0.9);transform:translateY(${liftPx.toFixed(1)}px) scale(${sc.toFixed(3)});">${txt}</span>${br}`;
      }
      if (carrier === "crayon-mist" && active) {
        return `<span style="display:inline-block;color:#A81E1A;text-shadow:0 1px 2px rgba(255,250,242,0.45);transform:translateY(${liftPx.toFixed(1)}px) scale(${sc.toFixed(3)});">${txt}</span>${br}`;
      }
      if (carrier === "popup-bookmark") {
        const col = active || sung ? accentColor : baseColor;
        const tf = active ? `transform:translateY(${liftPx.toFixed(1)}px) scale(${sc.toFixed(3)});` : "";
        return `<span style="display:inline-block;color:${col};opacity:${active ? 1 : sung ? 0.96 : 0.78};${tf}">${txt}</span>${br}`;
      }

      const color = active ? accentColor : baseColor;
      const opacity = active ? 1 : sung ? 0.96 : 0.70;
      const glow = active ? `text-shadow:0 0 ${(10 + pop * 12).toFixed(0)}px rgba(255,224,158,0.65);` : "";
      const tf = active ? `transform:translateY(${liftPx.toFixed(1)}px) scale(${sc.toFixed(3)});` : "";
      return `<span style="display:inline-block;color:${color};opacity:${opacity};${glow}${tf}">${txt}</span>${br}`;
    })
    .join("");
}

function buildLyricMarkup(entry, { tSec, shot, stylePack, geometry, role }) {
  const { lyric, alpha, enterProgress } = entry;
  const tier = ["l1", "turn", "hero", "poem"].includes(lyric.tier) ? lyric.tier : "l1";
  const isPortrait = geometry.aspect === "9:16";
  const tierSpec = getTierSpec(geometry, tier);
  const mood = shot?.paletteMood || "warm";
  const theme = stylePack?.getLyricTheme?.({ mood, tier, geometry, shot, lyric, tSec }) || {};

  const carrier = theme.carrier || "editorial-clean";
  const carrierExtraX = carrier === "pixel-dialogue" && !isPortrait ? 140
    : carrier === "kraft-tape" ? 90
      : carrier === "riso-knockout" && !isPortrait ? 110
        : isPortrait ? 44 : 96;

  const band = geometry.safeZone.lyricBand;
  const bandWidth = band.right - band.left;
  const plan = planLyricLines(lyric.text, {
    geometry,
    tier,
    fontPx: theme.sizePx || tierSpec.sizePx,
    letterSpacingEm: isPortrait
      ? (tier === "poem" ? 0.12 : -0.02)
      : (theme.letterSpacingEm ?? tierSpec.letterSpacingEm),
    maxWidthPx: Math.max(120, bandWidth - carrierExtraX),
    maxHeightPx: Math.max(140, (band.bottom - band.top) + (isPortrait ? 72 : 12)),
    carrierPaddingX: carrierExtraX,
  });

  const fontSize = plan.fontPx;
  const fontFamily = theme.fontFamily || "'Source Han Serif SC', 'Noto Serif SC', 'Songti SC', 'STSong', Georgia, serif";
  const color = theme.color || (mood === "cold" || mood === "climax" ? "#FFF4DC" : "#3A2A1A");
  const accentColor = theme.accentColor || "#D97757";
  const shadow = theme.textShadow || (
    mood === "cold" || mood === "climax"
      ? "0 4px 16px rgba(10, 8, 18, 0.72), 0 2px 3px rgba(10, 8, 18, 0.65)"
      : "0 2px 0 rgba(255, 246, 232, 0.65)"
  );
  const scrimBg = theme.scrimBg || null;
  const letterSpacing = plan.letterSpacingEm;
  const indentCss = letterSpacing >= 0.12 ? `text-indent:${letterSpacing}em;` : "";
  const riseY = role === "lyric-out"
    ? Math.round((1 - alpha) * -4)
    : Math.round((1 - EASE.cinemaReveal(enterProgress)) * (isPortrait ? 4 : 6));

  let posStyle = "";
  if (tier === "poem") {
    const poemY = isPortrait ? 306 : Math.round(geometry.safeZone.top + 36);
    posStyle = `left:${band.left}px;width:${bandWidth}px;top:${poemY}px;transform:translateY(${riseY}px);`;
  } else {
    const bandMidY = Math.round(band.top + (band.bottom - band.top) * (isPortrait ? 0.46 : 0.50));
    posStyle = `left:${band.left}px;width:${bandWidth}px;top:${bandMidY}px;transform:translateY(calc(-50% + ${riseY}px));`;
  }

  const padY = isPortrait ? 6 : 10;
  const padX = isPortrait ? 12 : 28;
  let boxStyle = `display:inline-flex;align-items:center;justify-content:center;gap:16px;position:relative;max-width:100%;padding:${padY}px ${padX}px;border-radius:16px;`;
  let extraDecor = "";
  let leftBadge = "";
  let rightBadge = "";

  if (carrier === "pixel-dialogue") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;gap:18px;position:relative;max-width:${isPortrait ? "100%" : "94%"};padding:${padY + 4}px ${padX + 4}px;background:linear-gradient(180deg, rgba(24,30,62,0.94), rgba(14,18,40,0.96));border:4px solid #F2D27A;box-shadow:0 0 0 4px #12162A, inset 0 0 0 3px #4D62A6, 0 12px 28px rgba(0,0,0,0.52);image-rendering:pixelated;`;
    if (!isPortrait) {
      leftBadge = PIXEL_HERO_PORTRAIT_SVG;
      const blink = Math.floor(tSec * 4) % 2 === 0 ? 1 : 0.3;
      rightBadge = `<span style="position:absolute;right:14px;bottom:8px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:10px solid #F5D576;opacity:${blink};"></span>`;
    }
  } else if (carrier === "kraft-tape") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 4}px ${padX + 10}px;background:repeating-linear-gradient(180deg, #FAF4E4 0px, #FAF4E4 26px, rgba(112,148,186,0.22) 27px, #FAF4E4 28px);border:2px solid #E5D7BA;border-radius:3px;box-shadow:0 10px 24px rgba(24,16,8,0.28), 0 0 0 5px #FDFBF5;transform:rotate(-0.6deg);`;
    extraDecor = `<span data-role="lyric-decor" style="position:absolute;top:-11px;left:18px;width:66px;height:20px;background:repeating-linear-gradient(-45deg, rgba(226,122,110,0.72) 0 6px, rgba(255,246,236,0.82) 6px 12px);border:1px solid rgba(120,86,64,0.2);transform:rotate(-7deg);"></span><span data-role="lyric-decor" style="position:absolute;top:-10px;right:20px;width:64px;height:20px;background:repeating-linear-gradient(45deg, rgba(138,188,162,0.72) 0 6px, rgba(255,248,236,0.82) 6px 12px);border:1px solid rgba(90,110,96,0.2);transform:rotate(6deg);"></span>`;
  } else if (carrier === "crayon-mist") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:100%;padding:${padY + 6}px ${padX + 22}px;background:radial-gradient(ellipse 76% 74% at 50% 50%, rgba(252,248,238,0.95) 0%, rgba(252,248,238,0.74) 56%, rgba(252,248,238,0) 100%);`;
  } else if (carrier === "shadow-plaque") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 4}px ${padX + 12}px;background:linear-gradient(180deg, rgba(24,14,8,0.94), rgba(14,8,4,0.96));border:3px solid #C89B54;border-radius:4px;box-shadow:inset 0 0 0 3px #2A160B, inset 0 0 0 5px rgba(212,164,88,0.55), 0 12px 26px rgba(0,0,0,0.56);`;
    extraDecor = `<span style="position:absolute;inset:4px;border:1px dashed rgba(226,184,110,0.34);pointer-events:none;"></span>`;
  } else if (carrier === "popup-bookmark" || carrier === "paper-bookmark") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 4}px ${padX + 12}px;background:linear-gradient(180deg, #FDF8EA, #F2E8CF);border:2.5px solid #4A3728;border-radius:5px;box-shadow:0 12px 26px rgba(18,12,8,0.34), 0 5px 0 #D8CCB0, 0 7px 0 #3B2B1E;`;
    if (!isPortrait) {
      extraDecor = `<span data-role="lyric-decor" style="position:absolute;top:-15px;left:50%;transform:translateX(-50%);width:36px;height:18px;border-radius:18px 18px 0 0;background:#FDF8EA;border:2.5px solid #4A3728;border-bottom:none;"></span>`;
    }
  } else if (carrier === "riso-knockout") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;gap:14px;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 2}px ${padX + 8}px;background:#FAF4E6;border:3px solid #2648C4;box-shadow:6px 6px 0 #FF3378, -4px -3px 0 rgba(255,216,42,0.85);`;
    if (!isPortrait) {
      leftBadge = `<span style="color:#FF3378;font-size:34px;line-height:1;text-shadow:2px 2px 0 #FFE033;">★</span>`;
    }
  } else if (carrier === "ukiyoe-cartouche") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 3}px ${padX + 8}px;background:${theme.paperBg || "#EFE1BF"};border:3px solid #231F1D;box-shadow:inset 0 0 0 3px #EFE1BF, inset 0 0 0 5px #231F1D, 0 8px 20px rgba(24,20,16,0.26);`;
  } else if (carrier === "rubber-title-card") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:${isPortrait ? "100%" : "92%"};padding:${padY + 3}px ${padX + 10}px;background:#1A1714;border:4px double #EDE4D0;border-radius:10px;box-shadow:0 10px 24px rgba(0,0,0,0.48);`;
  } else if (carrier === "ink-colophon") {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;gap:14px;position:relative;max-width:100%;padding:${padY + 2}px ${padX + 18}px;background:radial-gradient(ellipse 76% 74% at 50% 50%, rgba(245,240,228,0.94) 0%, rgba(245,240,228,0.64) 58%, rgba(245,240,228,0) 100%);`;
    if (!isPortrait) {
      rightBadge = `<span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:2px solid #B82924;color:#B82924;font-size:13px;font-weight:900;line-height:1;border-radius:3px;opacity:0.86;flex-shrink:0;">词</span>`;
    }
  } else if (carrier === "starlight-glass" || scrimBg) {
    boxStyle = `display:inline-flex;align-items:center;justify-content:center;position:relative;max-width:100%;padding:${padY + 4}px ${padX + 16}px;background:radial-gradient(ellipse 68% 66% at 50% 50%, ${scrimBg || "rgba(10,14,28,0.62)"} 0%, rgba(0,0,0,0) 100%);`;
  }

  const wordsHtml = buildWordsHtml(lyric, tSec, {
    accentColor,
    baseColor: color,
    maxWidthPx: Math.max(120, bandWidth - carrierExtraX),
    fontPx: fontSize,
    letterSpacingEm: letterSpacing,
    carrier,
    isPortrait,
    plannedLines: plan.lines,
  });
  const innerTextHtml = wordsHtml || plan.lines.map((ln) => `<span style="display:block;white-space:nowrap;">${escapeHtml(ln)}</span>`).join("");

  const underlineHtml = (carrier === "editorial-clean" && (tier === "turn" || tier === "hero"))
    ? `<span data-role="lyric-decor" style="position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);width:${Math.min(200, Math.round(bandWidth * 0.22))}px;height:3.5px;border-radius:99px;background:${accentColor};opacity:0.86;"></span>`
    : "";

  const boxRole = role === "lyric-out" ? "lyric-box-out" : "lyric-box";

  return {
    html: `
      <div data-role="${role === "lyric-out" ? "lyric-wrap-out" : "lyric-wrap"}" style="position:absolute;${posStyle}text-align:center;opacity:${alpha.toFixed(3)};pointer-events:none;">
        <div data-role="${boxRole}" data-lyric-id="${escapeHtml(lyric.id || `L${entry.index + 1}`)}" data-lyric-tier="${tier}" data-carrier="${escapeHtml(carrier)}" style="${boxStyle}">
          ${extraDecor}
          ${leftBadge}
          <div
            data-role="${role}"
            data-lyric-id="${escapeHtml(lyric.id || `L${entry.index + 1}`)}"
            data-lyric-tier="${tier}"
            style="font-family:${fontFamily};font-size:${fontSize}px;font-weight:${theme.weight || tierSpec.weight};line-height:${tierSpec.lineHeight};letter-spacing:${letterSpacing}em;${indentCss}color:${color};text-shadow:${shadow};white-space:normal;word-break:keep-all;"
          >${innerTextHtml}</div>
          ${rightBadge}
          ${underlineHtml}
        </div>
      </div>
    `,
    meta: {
      lyricId: lyric.id || `L${entry.index + 1}`,
      tier,
      alpha,
      fontSizePx: fontSize,
      lines: plan.lines,
      fits: plan.fits,
    },
  };
}

export function renderLyricsLayer(subLayerEl, {
  lyrics = [],
  tSec = 0,
  shot = null,
  stylePack = null,
  geometry,
} = {}) {
  const { active, outgoing } = resolveLyricState(lyrics, tSec);
  if ((!active || active.alpha < 0.02) && (!outgoing || outgoing.alpha < 0.02)) {
    subLayerEl.innerHTML = "";
    return null;
  }

  let html = "";
  if (outgoing && outgoing.alpha >= 0.02) {
    html += buildLyricMarkup(outgoing, { tSec, shot, stylePack, geometry, role: "lyric-out" }).html;
  }
  let activeMeta = null;
  if (active && active.alpha >= 0.02) {
    const built = buildLyricMarkup(active, { tSec, shot, stylePack, geometry, role: "lyric" });
    html += built.html;
    activeMeta = built.meta;
  }

  subLayerEl.innerHTML = html;
  return activeMeta;
}
