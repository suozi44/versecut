const STYLE_DETAILS = {
  'editorial-paper': {
    zh: '水彩粗纹棉纸基底、12fps 手绘活线与柔和晕染字幕。',
    en: 'Rough cotton paper, 12fps living line boil & watercolor mist lyrics.',
  },
  'pixel-cinema': {
    zh: '原生 320×180 像素整数放大、32 色 Bayer 抖动与复古 RPG 对话框。',
    en: 'True 320×180 integer upscale, 32-color Bayer dithering & RPG dialogue box.',
  },
  'collage-stopmotion': {
    zh: '软木板拼贴基底、5fps 纸偶定格与手撕笔记本胶带字幕。',
    en: 'Corkboard collage, 5fps stop-motion cutouts & washi-taped notebook lyrics.',
  },
  'ink-vermilion': {
    zh: '宣纸墨韵留白、飞白枯笔与朱砂印章题跋字幕。',
    en: 'Five-tone wet Xuan ink, flying-white brushwork & vermilion seal colophon.',
  },
  'shadow-puppet': {
    zh: '暖光布幕背透、正片叠底染色牛皮影与雕花木匾戏台字幕。',
    en: 'Backlit linen shadow screen, dyed-oxhide multiply overlap & carved wood plaque.',
  },
  'one-line-kinetic': {
    zh: '丝滑 Catmull-Rom 连续一笔画肖像、马蒂斯色块与展陈级排版。',
    en: 'Continuous Catmull-Rom single-line portrait, Matisse color pools & exhibition type.',
  },
  'papercraft-diorama': {
    zh: '前后景真实景深虚化、黄铜钉关节纸偶与模切书签字幕。',
    en: 'Layered paper bokeh, brass-brad jointed figures & die-cut cardstock bookmark.',
  },
  'rubber-hose-film': {
    zh: '1930s 饼状眼、橡胶管四肢、原创提灯旅人与默片双框字幕卡。',
    en: '1930s pie-cut eyes, rubber-hose limbs, original lantern traveler & silent title card.',
  },
  'risograph-zine': {
    zh: '靛蓝 / 荧光粉 / 柠檬黄三色错版套印、网点光束与独立志贴纸字幕。',
    en: 'Tri-ink misregistered Risograph press, halftone beams & zine knockout badge.',
  },
  'ukiyoe-woodblock': {
    zh: '回眸和服美人、浮世绘巨浪富士山与江户木版双线题签。',
    en: 'Edo woodblock bijin, curling Great Wave, snow Fuji & double-ruled cartouche.',
  },
  'starlight-noir': {
    zh: '深海暮光云层、双尾彗星逆光侧影与星夜微光玻璃字幕。',
    en: 'Volumetric twilight clouds, twin-tail comet rim-light & translucent starlight glass.',
  },
};

const INSTALL_TABS = {
  skills: {
    cmd: 'npx skills add suozi44/versecut',
    zh: '一键安装为跨宿主 Agent Skill，安装后直接让 Agent 用 $versecut 导演你的歌曲。',
    en: 'Install as a cross-host Agent Skill, then ask your agent to direct an MV with $versecut.',
  },
  cli: {
    cmd: 'npx versecut doctor\nnpx versecut preview --project skills/versecut/showcase/rainy-window-song\nnpx versecut export --project skills/versecut/showcase/rainy-window-song --format edit-kit --out-dir work/edit-kit',
    zh: '通过 npm 零依赖直跑 CLI：环境体检、本地交互审片台、或导出剪映 / PR / 达芬奇交接包。',
    en: 'Run the zero-dependency npm CLI directly: doctor check, interactive review workbench, or NLE edit-kit export.',
  },
  llms: {
    cmd: 'Install Versecut for me by reading https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt',
    zh: '粘贴给任意支持 SKILL.md 的 AI 编程助手，按安全边界自动完成安装与体检。',
    en: 'Paste into any SKILL.md-capable coding agent for guided, verified local installation.',
  },
};

const I18N = {
  zh: {
    skipLink: '跳至正片银幕',
    navCinema: '银幕',
    navReels: '双片对照',
    navStyles: '十一画风',
    navInstall: '安装',
    heroEyebrow: '开源代码电影 MV 导演 SKILL · v3.0',
    playFullBtn: '开声观看 · 27s 完整展映',
    heroInstallJump: '一键安装 Skill ↓',
    timelineKicker: '正片物理转场章节 · 点击直跳',
    statStyles: '纯代码原生艺术画风',
    statTransitions: '物理媒介与剪辑转场',
    statBeats: '实测声学踩点精度',
    statDeps: 'Python 与核心 npm 依赖',
    reelsEyebrow: 'DUAL-REEL & DUAL-ASPECT CONTRAST',
    reelsTitle: '同一引擎，双语双节奏与横竖屏安全区',
    reelsSub: '切换 A 面中文慢抒情横/竖屏与 B 面 128 BPM 英文快切示范，直接观察镜头节拍、转场速度与竖屏安全区排版差异。',
    reelA16: 'A 面 · 16:9 电影横屏',
    reelA9: 'A 面 · 9:16 竖屏安全区',
    reelB16: 'B 面 · 128 BPM 英文快切',
    cmpMetric: '真实分镜对照',
    cmpA: 'A 面 · 中文抒情',
    cmpB: 'B 面 · 英文快歌',
    cmpBpm: '曲速',
    cmpShot: '平均镜长',
    cmpTr: '转场时长',
    cmpCam: '运镜语法',
    portraitCallout: '9:16 竖屏执行原生 1080×1920 构图：主歌词字高 ≥96px，启用中文防孤字与避头尾平衡断行，并由真实 Chromium DOM 门禁核验零碰撞抖音 / Reels 控件区。',
    stylesEyebrow: 'NATIVE GENERATIVE ART INDEX',
    stylesSub: '每一帧均取自该画风在《雨后窗台》中的原生唱词中段（远离转场窗口 ≥0.4s），自带独立角色动画与画风专属字幕容器。悬停或点选右侧片单实时切幕。',
    zoomHint: '点击全屏剧场视图 ⤢',
    transitionsHint: '亮标项可直接点击跳回首屏银幕观看',
    installEyebrow: 'INSTALL & RUN OFFLINE',
    installTitle: '一行命令接入你的 Coding Agent 或本地 CLI',
    installSub: '兼容 Claude Code、Codex、Cursor、Gemini CLI 及零依赖本地 stdio MCP；支持交互式帧级审片台与剪映 / PR / 达芬奇通用 NLE 交接包。',
    copyBtn: '复制命令',
    honestPrereq: '离线前提：需本机已安装 Node.js ≥ 18、FFmpeg / FFprobe 与 Chrome / Edge / Chromium；全程 100% 本地渲染，不上传用户音频，不静默下载模型。',
    evSummaryTitle: '工程实测回执与自动化门禁详情',
    evExpand: '展开核验 ▾',
    mGates: '4 重真机门禁',
    mAudio: 'AAC 偏移 / 响度差',
    mSize: '主片体积 / 帧数',
    mBudget: '全站 / 播前首屏',
    viewGateJson: '查看完整门禁报告 JSON ↗',
    viewManifest: '查看 demo-manifest.v1.json ↗',
    attrTitle: '版权与音频来源透明披露',
    linkDocs: '文档',
    linkRoadmap: '路线图',
    linkSecurity: '安全声明',
    switchLang: 'EN',
    passed: '全绿 (4/4)',
    failed: '校验失败',
    copiedToast: '已复制到剪贴板',
    heroClipTag: (n) => `《雨后窗台》自然收尾终章 · ${n} 次物理媒介转场 · 48 kHz 干人声`,
    stylesHeading: (n) => `${n} 种手工原生画风片单`,
    transitionsSummary: (p, e, total) => `${p} 种物理媒介转场 + ${e} 种基础剪辑转场（共 ${total} 种）`,
    manifestMissing: '当前目录未找到 demo-manifest.v1.json。请先运行 `npm run build:showcase-site -- --out-dir work/showcase-site` 并通过本地 HTTP 打开生成目录。',
    videoError: '视频加载失败，请确认当前是通过 HTTP 访问已构建的站点目录。',
  },
  en: {
    skipLink: 'Skip to cinema screen',
    navCinema: 'Cinema',
    navReels: 'A/B Reels',
    navStyles: '11 Styles',
    navInstall: 'Install',
    heroEyebrow: 'OPEN-SOURCE CODE-CINEMA AGENT SKILL · v3.0',
    playFullBtn: 'Play with Sound · 27s Finale',
    heroInstallJump: 'Install Skill ↓',
    timelineKicker: 'Physical Transition Chapters · Click to Jump',
    statStyles: 'Handcrafted Native Art Styles',
    statTransitions: 'Physical & Editorial Transitions',
    statBeats: 'Observed Acoustic Beat Precision',
    statDeps: 'Python & Core npm Dependencies',
    reelsEyebrow: 'DUAL-REEL & DUAL-ASPECT CONTRAST',
    reelsTitle: 'One Engine: Bilingual Tempos & 9:16 Safe-Zones',
    reelsSub: 'Switch between A-Side Chinese ballad (16:9 / 9:16) and B-Side 128 BPM English transit contrast to inspect cut pacing, transition durations, and portrait typography.',
    reelA16: 'A-Side · 16:9 Cinema',
    reelA9: 'A-Side · 9:16 Portrait',
    reelB16: 'B-Side · 128 BPM English',
    cmpMetric: 'Measured Storyboard Spec',
    cmpA: 'A-Side · Chinese Ballad',
    cmpB: 'B-Side · English Transit',
    cmpBpm: 'Tempo',
    cmpShot: 'Avg Shot',
    cmpTr: 'Transition',
    cmpCam: 'Camera Moves',
    portraitCallout: 'Native 1080×1920 portrait framing enforces ≥96px lyric height, CJK anti-orphan balanced wrapping, and real Chromium DOM zero-collision verification against Douyin / Reels overlays.',
    stylesEyebrow: 'NATIVE GENERATIVE ART INDEX',
    stylesSub: 'Every frame is captured from a clean mid-lyric moment inside Rainy Window Sill (≥0.4s outside any transition window), with its own character animation and diegetic lyric carrier.',
    zoomHint: 'Open full-screen theater ⤢',
    transitionsHint: 'Highlighted transitions jump straight to the cinema reel above',
    installEyebrow: 'INSTALL & RUN OFFLINE',
    installTitle: 'One Command for Your Coding Agent or Local CLI',
    installSub: 'Works with Claude Code, Codex, Cursor, Gemini CLI, and our zero-dependency local stdio MCP adapter — plus interactive frame review and portable NLE edit-kit export.',
    copyBtn: 'Copy',
    honestPrereq: 'Local prerequisites: Node.js ≥ 18, FFmpeg / FFprobe, and Chrome / Edge / Chromium. 100% offline rendering — zero audio uploads and zero silent model downloads.',
    evSummaryTitle: 'Measured Delivery Receipt & Automated QA Gates',
    evExpand: 'Inspect receipt ▾',
    mGates: '4 QA Gates',
    mAudio: 'AAC Sync / Loudness',
    mSize: 'Master Size / Frames',
    mBudget: 'Site / Pre-Play',
    viewGateJson: 'Inspect measured gates JSON ↗',
    viewManifest: 'Inspect demo-manifest.v1.json ↗',
    attrTitle: 'Copyright & Audio Provenance Transparency',
    linkDocs: 'Docs',
    linkRoadmap: 'Roadmap',
    linkSecurity: 'Security',
    switchLang: '中文',
    passed: 'PASS (4/4)',
    failed: 'FAILED',
    copiedToast: 'Copied to clipboard',
    heroClipTag: (n) => `Rainy Window Sill Finale · ${n} Physical Transitions · 48 kHz Dry Vocal`,
    stylesHeading: (n) => `${n} Handcrafted Native Art Styles`,
    transitionsSummary: (p, e, total) => `${p} Physical Media Transitions + ${e} Editorial Cuts (${total} total)`,
    manifestMissing: 'demo-manifest.v1.json was not found next to this page. Run `npm run build:showcase-site -- --out-dir work/showcase-site` and serve that folder over HTTP.',
    videoError: 'Failed to load video. Serve the built showcase folder over HTTP.',
  },
};

function detectInitialLang() {
  const qp = new URLSearchParams(window.location.search).get('lang');
  if (qp === 'en' || qp === 'zh') return qp;
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'zh';
}

const state = {
  lang: detectInitialLang(),
  manifest: null,
  activeReel: 'a-16x9',
  activeStyleIdx: 0,
  activeInstall: 'skills',
  mainPlaying: false,
  toastTimer: null,
};

const $ = (sel) => document.querySelector(sel);

function fmtBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KiB`;
}

function safeRelPath(p) {
  if (typeof p !== 'string' || !p || p.startsWith('/') || /^[a-z]+:/i.test(p) || p.includes('..')) return null;
  return `./${p.replace(/^\.\//, '')}`;
}

function t(key) {
  return I18N[state.lang]?.[key] ?? I18N.zh[key] ?? key;
}

function pickLocale(obj, fallback = '') {
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  return obj[state.lang] ?? obj.zh ?? obj.en ?? fallback;
}

function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 1800);
}

async function copyText(str) {
  try {
    await navigator.clipboard.writeText(str);
    showToast(t('copiedToast'));
  } catch {
    showToast(str);
  }
}

function showBanner(msg) {
  const el = $('#status-banner');
  el.hidden = !msg;
  el.textContent = msg || '';
}

function applyLanguage() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.lang = state.lang;
  $('#lang-toggle').textContent = t('switchLang');
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const val = t(el.dataset.i18n);
    if (typeof val === 'string') el.textContent = val;
  }
  renderInstallTab();
  if (state.manifest) renderFromManifest();
}

function getMainLandscape() {
  return state.manifest?.videos?.find((v) => v.aspect === '16:9') ?? state.manifest?.videos?.[0] ?? null;
}

function getMainPortrait() {
  return state.manifest?.videos?.find((v) => v.aspect === '9:16') ?? null;
}

function startMainCinema(seekToSec = null) {
  const entry = getMainLandscape();
  if (!entry) return;
  const mainVideo = $('#main-video');
  const teaserVideo = $('#teaser-video');
  const overlay = $('#hero-overlay');
  const src = safeRelPath(entry.path);
  const poster = safeRelPath(entry.posterPath);
  if (!src) return;

  teaserVideo.pause();
  overlay.hidden = true;
  mainVideo.hidden = false;
  if (poster) mainVideo.poster = poster;

  const begin = () => {
    if (Number.isFinite(seekToSec)) {
      mainVideo.currentTime = Math.max(0, Math.min(entry.durationSec - 0.1, seekToSec));
    }
    mainVideo.muted = false;
    mainVideo.play().catch(() => {});
  };

  if (mainVideo.dataset.src !== src) {
    mainVideo.dataset.src = src;
    mainVideo.src = src;
    mainVideo.addEventListener('loadedmetadata', begin, { once: true });
    mainVideo.load();
  } else if (mainVideo.readyState >= 1) {
    begin();
  } else {
    mainVideo.addEventListener('loadedmetadata', begin, { once: true });
    mainVideo.load();
  }
  state.mainPlaying = true;
}

function setupTeaserAutoplay() {
  const m = state.manifest;
  const teaserVideo = $('#teaser-video');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const saveData = navigator.connection?.saveData;
  if (!m?.teaser?.path || reduced || saveData || state.mainPlaying) return;
  const src = safeRelPath(m.teaser.path);
  if (!src || teaserVideo.dataset.src === src) return;

  const loadTeaser = () => {
    if (state.mainPlaying || teaserVideo.dataset.src === src) return;
    teaserVideo.dataset.src = src;
    teaserVideo.src = src;
    teaserVideo.addEventListener(
      'canplay',
      () => {
        if (!state.mainPlaying) {
          teaserVideo.classList.add('is-ready');
          teaserVideo.play().catch(() => {});
        }
      },
      { once: true },
    );
    teaserVideo.load();
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            loadTeaser();
            io.disconnect();
          }
        }
      },
      { threshold: 0.25 },
    );
    io.observe($('#hero-stage'));
  } else {
    loadTeaser();
  }
}

function renderChapters() {
  const rail = $('#chapters-rail');
  rail.textContent = '';
  const chapters = state.manifest?.chapters || [];
  chapters.forEach((ch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-chip${idx === 0 ? ' is-active' : ''}`;
    btn.dataset.atSec = String(ch.atSec);
    const labelText = pickLocale(ch.label, ch.id);
    const parts = labelText.split('·').map((s) => s.trim());
    btn.innerHTML = `<span class="chapter-time">${parts[0] || `${ch.atSec.toFixed(1)}s`}</span><span class="chapter-name">${parts.slice(1).join(' · ') || labelText}</span>`;
    btn.addEventListener('click', () => {
      startMainCinema(Math.max(0, Number(ch.atSec) - 0.25));
      highlightChapter(ch.atSec);
    });
    rail.appendChild(btn);
  });
}

function highlightChapter(currentSec) {
  const chips = [...document.querySelectorAll('.chapter-chip')];
  if (!chips.length) return;
  let active = chips[0];
  for (const c of chips) {
    if (currentSec + 0.3 >= Number(c.dataset.atSec)) active = c;
  }
  for (const c of chips) c.classList.toggle('is-active', c === active);
}

function renderActiveReel() {
  const m = state.manifest;
  if (!m) return;
  let entry = getMainLandscape();
  let badgeText = state.lang === 'zh' ? 'A 面 · 16:9 原生横屏 · DiffRhythm 2 真唱' : 'A-Side · 16:9 Cinema · DiffRhythm 2 Vocal';
  let titleText = state.lang === 'zh' ? '《雨后窗台》· 16:9 电影宽银幕' : 'Rainy Window Sill · 16:9 Cinema';

  if (state.activeReel === 'a-9x16' && getMainPortrait()) {
    entry = getMainPortrait();
    badgeText = state.lang === 'zh' ? 'A 面 · 9:16 抖音 / Reels 安全区' : 'A-Side · 9:16 Douyin / Reels Safe-Zone';
    titleText = state.lang === 'zh' ? '《雨后窗台》· 9:16 竖屏安全区' : 'Rainy Window Sill · 9:16 Portrait Safe-Zone';
  } else if (state.activeReel === 'b-16x9' && m.contrast) {
    entry = m.contrast;
    badgeText = pickLocale(m.contrast.badge, 'B-Side · 128 BPM');
    titleText = pickLocale(m.contrast.label, 'Midnight Express');
  }
  if (!entry) return;

  const frame = $('#reel-frame');
  const video = $('#reel-video');
  frame.classList.toggle('is-portrait', entry.aspect === '9:16');
  frame.classList.toggle('is-landscape', entry.aspect !== '9:16');
  $('#portrait-callout').hidden = entry.aspect !== '9:16';

  const src = safeRelPath(entry.path);
  const poster = safeRelPath(entry.posterPath);
  if (poster) video.poster = poster;
  if (src && video.dataset.src !== src) {
    video.pause();
    video.dataset.src = src;
    video.src = src;
    video.load();
  }

  $('#reel-badge').textContent = badgeText;
  $('#reel-meta').textContent = `${entry.width}×${entry.height} · ${entry.durationSec}s · ${fmtBytes(entry.bytes)}`;
  $('#reel-active-title').textContent = titleText;
  $('#reel-active-summary').textContent = pickLocale(entry.summary, '');

  const cMetrics = m.contrast?.metrics;
  if (cMetrics) {
    $('#cmp-a-bpm').textContent = cMetrics.aSide.bpm;
    $('#cmp-b-bpm').textContent = cMetrics.bSide.bpm;
    $('#cmp-a-shot').textContent = cMetrics.aSide.avgShot;
    $('#cmp-b-shot').textContent = cMetrics.bSide.avgShot;
    $('#cmp-a-tr').textContent = cMetrics.aSide.transitionDur;
    $('#cmp-b-tr').textContent = cMetrics.bSide.transitionDur;
    $('#cmp-a-cam').textContent = cMetrics.aSide.camera;
    $('#cmp-b-cam').textContent = cMetrics.bSide.camera;
  }
}

function cleanStyleZh(nameZh, fallback) {
  return String(nameZh || fallback || '').replace(/\s*[（(][^）)]*Claude[^）)]*[）)]\s*/gi, '').trim();
}

function selectStyleIndex(idx) {
  const styles = state.manifest?.styles || [];
  if (!styles.length) return;
  state.activeStyleIdx = (idx + styles.length) % styles.length;
  const st = styles[state.activeStyleIdx];
  const src = safeRelPath(st.path);
  if (!src) return;

  const img = $('#index-img');
  img.src = src;
  img.alt = `${st.name} (${cleanStyleZh(st.nameZh, st.id)})`;
  $('#index-num').textContent = String(state.activeStyleIdx + 1).padStart(2, '0');
  $('#index-name').textContent = state.lang === 'zh' ? cleanStyleZh(st.nameZh, st.name) : st.name;
  $('#index-id').textContent = st.id;
  $('#index-desc').textContent = STYLE_DETAILS[st.id]?.[state.lang] || STYLE_DETAILS[st.id]?.en || '';
  $('#copy-style-flag').textContent = `--style ${st.id}`;
  $('#copy-style-flag').dataset.flag = `--style ${st.id}`;

  for (const row of document.querySelectorAll('.style-row')) {
    const active = Number(row.dataset.idx) === state.activeStyleIdx;
    row.classList.toggle('is-active', active);
    row.setAttribute('aria-selected', String(active));
  }
}

function renderStyleIndex() {
  const list = $('#style-index-list');
  list.textContent = '';
  const styles = state.manifest?.styles || [];
  styles.forEach((st, idx) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'style-row';
    row.setAttribute('role', 'option');
    row.dataset.idx = String(idx);
    const num = String(idx + 1).padStart(2, '0');
    const zhClean = cleanStyleZh(st.nameZh, st.name);
    const primary = state.lang === 'zh' ? zhClean : st.name;
    const secondary = state.lang === 'zh' ? st.name : (zhClean || st.id);
    row.innerHTML = `<span class="style-row-main"><span class="style-row-idx">${num}</span><span class="style-row-name">${primary}</span></span><span class="style-row-sub">${secondary}</span>`;
    row.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover)').matches) selectStyleIndex(idx);
    });
    row.addEventListener('click', () => selectStyleIndex(idx));
    list.appendChild(row);
  });
  selectStyleIndex(state.activeStyleIdx);
}

function renderTransitionsBar() {
  const m = state.manifest;
  const stats = m?.catalogStats;
  const pillsEl = $('#transitions-pills');
  pillsEl.textContent = '';
  if (!stats) return;

  $('#stat-styles').textContent = String(stats.styleCount);
  $('#stat-transitions').textContent = `${stats.physicalTransitions} + ${stats.editorialTransitions}`;
  $('#styles-heading').textContent = t('stylesHeading')(stats.styleCount);
  $('#transitions-summary').textContent = t('transitionsSummary')(
    stats.physicalTransitions,
    stats.editorialTransitions,
    stats.totalTransitions,
  );

  const chapterMap = new Map((m.chapters || []).map((c) => [c.transition, c.atSec]));
  for (const name of stats.transitionNames || []) {
    const pill = document.createElement('button');
    pill.type = 'button';
    const jumpSec = chapterMap.get(name);
    if (jumpSec !== undefined) {
      pill.className = 'tr-pill is-playable';
      pill.textContent = `▶ ${name}`;
      pill.addEventListener('click', () => {
        $('#cinema').scrollIntoView({ behavior: 'smooth' });
        startMainCinema(Math.max(0, jumpSec - 0.25));
        highlightChapter(jumpSec);
      });
    } else {
      pill.className = 'tr-pill is-static';
      pill.textContent = name;
      pill.disabled = true;
    }
    pillsEl.appendChild(pill);
  }
}

function renderInstallTab() {
  const cfg = INSTALL_TABS[state.activeInstall] || INSTALL_TABS.skills;
  $('#install-code').textContent = cfg.cmd;
  $('#install-note').textContent = cfg[state.lang] || cfg.zh;
  for (const btn of document.querySelectorAll('.install-tab')) {
    const active = btn.dataset.install === state.activeInstall;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
}

function renderEvidence() {
  const m = state.manifest;
  const main = getMainLandscape();
  if (!m || !main) return;
  const gatesOk = Boolean(main.gates?.passed);
  $('#ev-status-dot').style.background = gatesOk ? 'var(--ok)' : 'var(--accent-bright)';
  $('#m-gates').textContent = gatesOk ? t('passed') : t('failed');

  const offMs = Number.isFinite(main.audio?.measuredOffsetSec)
    ? `${Math.round(main.audio.measuredOffsetSec * 1000)} ms`
    : 'n/a';
  const deltaLu = Number.isFinite(main.audio?.deltaLu)
    ? `${main.audio.deltaLu >= 0 ? '+' : ''}${main.audio.deltaLu.toFixed(2)} LU`
    : 'n/a';
  $('#m-audio').textContent = `${offMs} / ${deltaLu}`;
  $('#m-size').textContent = `${fmtBytes(main.bytes)} / ${main.clipFrames}f`;
  $('#m-budget').textContent = m.totals
    ? `${fmtBytes(m.totals.siteBytes)} / ${fmtBytes(m.totals.prePlayBytes)}`
    : '—';

  const shortSha = m.sourceCommit ? String(m.sourceCommit).slice(0, 7) : '';
  $('#ev-summary-inline').textContent = `${gatesOk ? '4/4 PASS' : 'CHECK'} · ${offMs} · ${deltaLu}${shortSha ? ` · ${shortSha}` : ''}`;
  $('#commit-tag').textContent = shortSha ? `commit ${shortSha}` : '';

  const chipsEl = $('#gate-chips');
  chipsEl.textContent = '';
  for (const [name, ok] of Object.entries(main.gates?.summary || {})) {
    const chip = document.createElement('span');
    chip.className = `gate-chip${ok ? '' : ' is-fail'}`;
    chip.textContent = `${ok ? '✓' : '✗'} ${name}`;
    chipsEl.appendChild(chip);
  }

  const reportHref = safeRelPath(main.gates?.reportPath);
  const reportLink = $('#gate-report-link');
  if (reportHref) {
    reportLink.href = reportHref;
    reportLink.hidden = false;
  }
}

function openLightbox(idx) {
  const styles = state.manifest?.styles || [];
  if (!styles.length) return;
  selectStyleIndex(idx);
  const st = styles[state.activeStyleIdx];
  const src = safeRelPath(st.path);
  if (!src) return;
  $('#lb-title').textContent = state.lang === 'zh'
    ? `${st.nameZh || st.name} (${st.name})`
    : `${st.name} (${st.nameZh || st.id})`;
  $('#lb-meta').textContent = `${st.id} · ${st.width}×${st.height} · frame ${st.frame ?? '—'} · ${fmtBytes(st.bytes)}`;
  const img = $('#lb-img');
  img.src = src;
  img.alt = st.name;
  const dlg = $('#lightbox');
  if (!dlg.open) dlg.showModal();
}

function renderFromManifest() {
  const m = state.manifest;
  if (!m) return;
  const main = getMainLandscape();

  $('#hero-title').textContent = pickLocale(m.title, 'Versecut');
  $('#hero-subtitle').textContent = pickLocale(m.subtitle, '');
  $('#hero-clip-tag').textContent = t('heroClipTag')((m.chapters || []).length);

  if (main) {
    const poster = safeRelPath(main.posterPath);
    if (poster) $('#hero-poster').src = poster;
    $('#hero-video-spec').textContent = `${main.width}×${main.height} · ${main.durationSec}s · ${fmtBytes(main.bytes)}`;
  }

  const bTab = document.querySelector('[data-reel="b-16x9"]');
  if (bTab) bTab.hidden = !m.contrast;

  renderChapters();
  setupTeaserAutoplay();
  renderActiveReel();
  renderStyleIndex();
  renderTransitionsBar();
  renderEvidence();

  $('#attr-lyrics').textContent = pickLocale(m.attribution?.lyricsAndStoryboard, '');
  $('#attr-audio').textContent = pickLocale(m.attribution?.audioTrack, '');
}

async function init() {
  applyLanguage();

  $('#lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    applyLanguage();
  });

  $('#play-sound-btn').addEventListener('click', () => startMainCinema(0));
  $('#main-video').addEventListener('timeupdate', (e) => highlightChapter(e.target.currentTime));
  $('#main-video').addEventListener('error', () => {
    if ($('#main-video').dataset.src) showBanner(t('videoError'));
  });

  for (const btn of document.querySelectorAll('.reel-tab')) {
    btn.addEventListener('click', () => {
      state.activeReel = btn.dataset.reel;
      for (const b of document.querySelectorAll('.reel-tab')) {
        const active = b.dataset.reel === state.activeReel;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      }
      renderActiveReel();
    });
  }

  $('#index-preview-btn').addEventListener('click', () => openLightbox(state.activeStyleIdx));
  $('#copy-style-flag').addEventListener('click', (e) => {
    const flag = e.currentTarget.dataset.flag;
    if (flag) copyText(flag);
  });

  for (const btn of document.querySelectorAll('.install-tab')) {
    btn.addEventListener('click', () => {
      state.activeInstall = btn.dataset.install;
      renderInstallTab();
    });
  }
  $('#copy-install-btn').addEventListener('click', () => {
    copyText($('#install-code').textContent || '');
  });

  const dlg = $('#lightbox');
  $('#lb-prev').addEventListener('click', () => openLightbox(state.activeStyleIdx - 1));
  $('#lb-next').addEventListener('click', () => openLightbox(state.activeStyleIdx + 1));
  $('#lb-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === 'ArrowLeft') openLightbox(state.activeStyleIdx - 1);
    else if (e.key === 'ArrowRight') openLightbox(state.activeStyleIdx + 1);
  });

  try {
    const resp = await fetch('./demo-manifest.v1.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.manifest = await resp.json();
    showBanner('');
    renderFromManifest();
  } catch {
    showBanner(t('manifestMissing'));
  }
}

init();
