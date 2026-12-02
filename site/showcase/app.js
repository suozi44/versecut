const I18N = {
  en: {
    tagline: 'Deterministic Lyric-Cinema Agent Skill',
    navWatch: 'Watch',
    navStyles: '11 Styles',
    navTransitions: 'Transitions',
    navReproduce: 'Run Locally',
    pillVocal: 'Vocal-First · Click to Play with Sound',
    pillStack: 'Node 18+ · Zero Core npm · Zero Python',
    chaptersLabel: 'Jump to transition:',
    evidenceTitle: 'Measured Delivery Evidence',
    mGates: '4 QA Gates',
    mAudio: 'AAC Sync / Loudness',
    mSize: 'Clip Size / Frames',
    mBudget: 'Site / Pre-Play',
    viewGateJson: 'Inspect measured gates JSON ↗',
    viewManifest: 'Inspect demo-manifest.v1.json ↗',
    directorCheckTitle: 'Director Listening Check',
    directorCheckBody:
      'Turn sound on. Watch whether the very first vocal phrase immediately matches the visual action, and whether character & motion stay coherent across every cross-style cut.',
    stylesTitle: '11 Handcrafted Native Art Styles',
    stylesSub:
      'Every frame below is rendered from the exact same opening vocal moment — zero recycled stick-figure templates, each with its own diegetic subtitle carrier. Click any card for a full-size preview.',
    transitionsTitle: '14 Deterministic Physical Media Transitions',
    transitionsSub:
      'Pure Canvas 2D compositors with strict C0 continuity and bit-exact repeatability across Windows, macOS, and Linux — zero stock video overlays.',
    transitionsCaption:
      'pixel-mosaic · paper-tear · ink-sweep · shadow-curtain · popup-fold · riso-roller · watercolor-bloom · iris-wipe · baren-wipe · light-leak · snow-gust · dissolve · mist · cut',
    reproduceTitle: 'Run Locally or Install into Your Agent',
    reproduceSub:
      '100% offline local rendering with Node.js 18+, FFmpeg/FFprobe, and Chrome/Edge/Chromium. Copy either block below to verify on your own machine.',
    cmdAgentTitle: 'Install with any AI Agent (llms.txt)',
    cmdLocalTitle: 'Reproduce this exact 12.8s showcase clip locally',
    copyBtn: 'Copy',
    copiedBtn: 'Copied ✓',
    attrTitle: 'Copyright & AI Vocal Transparency',
    switchLang: '中文',
    passed: 'PASS (4/4)',
    failed: 'CHECK FAILED',
    manifestMissing:
      'demo-manifest.v1.json was not found next to this page. Run `npm run build:showcase-site -- --out-dir work/showcase-site` and serve that built folder to preview playable media.',
    videoError: 'Failed to load showcase video. Ensure this page is served from the built site directory over HTTP.',
  },
  zh: {
    tagline: '歌词驱动代码 MV 导演 Skill',
    navWatch: '有声展映',
    navStyles: '11 大画风',
    navTransitions: '物理转场',
    navReproduce: '本地复现',
    pillVocal: '人声优先 · 主动点击开声观看',
    pillStack: 'Node 18+ · 核心零 npm · 零 Python',
    chaptersLabel: '跳转转场锚点：',
    evidenceTitle: '同提交实测交付证据',
    mGates: '四重真机门禁',
    mAudio: 'AAC 偏移 / 响度差',
    mSize: '成片体积 / 帧数',
    mBudget: '全站 / 首屏预载',
    viewGateJson: '查看完整门禁报告 JSON ↗',
    viewManifest: '查看 demo-manifest.v1.json ↗',
    directorCheckTitle: '导演开声审片自问',
    directorCheckBody:
      '请打开声音观看：第一句唱词出来时，画面动作是否立刻有意义？跨画风物理转场切换后，人物情绪与节奏是否依然丝滑衔接？',
    stylesTitle: '11 大手工电影级原生画风',
    stylesSub:
      '以下 11 张样帧均在同一句开场画面上原生实渲，零火柴人换皮，各自配备画风专属字幕容器。点击任意画风卡片可看大图（支持键盘左右键切换）。',
    transitionsTitle: '14 种确定性物理媒介转场',
    transitionsSub:
      '纯代码 Canvas 2D 合成，零素材叠加，在 Windows / macOS / Linux 上通过逐比特确定性回归测试。',
    transitionsCaption:
      'pixel-mosaic · paper-tear · ink-sweep · shadow-curtain · popup-fold · riso-roller · watercolor-bloom · iris-wipe · baren-wipe · light-leak · snow-gust · dissolve · mist · cut',
    reproduceTitle: '一键安装到 Agent 或本地零依赖复现',
    reproduceSub:
      '仅需本机 Node.js 18+、FFmpeg/FFprobe 与 Chrome/Edge/Chromium，全程 100% 离线渲染。',
    cmdAgentTitle: '发给任意 AI Agent 自动安装（llms.txt）',
    cmdLocalTitle: '在本地复现这支 12.8 秒有声短片与 11 画风图库',
    copyBtn: '复制',
    copiedBtn: '已复制 ✓',
    attrTitle: '版权与 AI 演唱透明声明',
    switchLang: 'EN',
    passed: '全绿 (4/4)',
    failed: '校验未通过',
    manifestMissing:
      '当前目录未找到 demo-manifest.v1.json。请先运行 `npm run build:showcase-site -- --out-dir work/showcase-site` 并通过本地静态服务打开生成目录。',
    videoError: '视频加载失败，请确认当前是通过 HTTP 访问已构建的站点目录。',
  },
};

const state = {
  lang: navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en',
  manifest: null,
  activeAspect: '16:9',
  lightboxIndex: -1,
};

const $ = (sel) => document.querySelector(sel);

function fmtBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KiB`;
}

function safeRelPath(p) {
  if (typeof p !== 'string' || !p || p.startsWith('/') || /^[a-z]+:/i.test(p) || p.includes('..')) {
    return null;
  }
  return `./${p.replace(/^\.\//, '')}`;
}

function t(key) {
  return I18N[state.lang]?.[key] ?? I18N.en[key] ?? key;
}

function pickLocale(obj, fallback = '') {
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  return obj[state.lang] ?? obj.en ?? obj.zh ?? fallback;
}

function showBanner(msg) {
  const el = $('#status-banner');
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
  } else {
    el.hidden = false;
    el.textContent = msg;
  }
}

function applyLanguage() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.lang = state.lang;
  $('#lang-toggle').textContent = t('switchLang');
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  if (state.manifest) renderFromManifest();
}

function activeVideoEntry() {
  if (!state.manifest?.videos?.length) return null;
  return state.manifest.videos.find((v) => v.aspect === state.activeAspect) ?? state.manifest.videos[0];
}

function selectAspect(aspect) {
  state.activeAspect = aspect;
  for (const btn of document.querySelectorAll('.aspect-btn')) {
    const active = btn.dataset.aspect === aspect;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  renderActiveVideo();
}

function renderActiveVideo() {
  const entry = activeVideoEntry();
  if (!entry) return;

  const videoEl = $('#showcase-video');
  const frameEl = $('#video-frame');
  const src = safeRelPath(entry.path);
  const poster = safeRelPath(entry.posterPath);

  frameEl.classList.toggle('is-portrait', entry.aspect === '9:16');
  frameEl.classList.toggle('is-landscape', entry.aspect !== '9:16');

  if (poster) videoEl.poster = poster;
  if (src && videoEl.dataset.src !== src) {
    videoEl.pause();
    videoEl.dataset.src = src;
    videoEl.src = src;
    videoEl.load();
  }

  $('#video-meta').textContent = `${entry.width}×${entry.height} · ${entry.durationSec}s · ${fmtBytes(entry.bytes)}`;
  $('#clip-summary').textContent = pickLocale(entry.summary);

  const gatesOk = Boolean(entry.gates?.passed);
  $('#m-gates').textContent = gatesOk ? t('passed') : t('failed');

  const offMs = Number.isFinite(entry.audio?.measuredOffsetSec)
    ? `${Math.round(entry.audio.measuredOffsetSec * 1000)} ms`
    : 'n/a';
  const deltaLu = Number.isFinite(entry.audio?.deltaLu)
    ? `${entry.audio.deltaLu >= 0 ? '+' : ''}${entry.audio.deltaLu.toFixed(2)} LU`
    : 'n/a';
  $('#m-audio').textContent = `${offMs} / ${deltaLu}`;
  $('#m-size').textContent = `${fmtBytes(entry.bytes)} / ${entry.clipFrames}f`;

  const totals = state.manifest.totals;
  $('#m-budget').textContent = totals
    ? `${fmtBytes(totals.siteBytes)} / ${fmtBytes(totals.prePlayBytes)}`
    : '—';

  const chipsEl = $('#gate-chips');
  chipsEl.textContent = '';
  const summary = entry.gates?.summary || {};
  for (const [name, ok] of Object.entries(summary)) {
    const chip = document.createElement('span');
    chip.className = `gate-chip${ok ? '' : ' is-fail'}`;
    chip.textContent = `${ok ? '✓' : '✗'} ${name}`;
    chipsEl.appendChild(chip);
  }

  const reportHref = safeRelPath(entry.gates?.reportPath);
  const reportLink = $('#gate-report-link');
  if (reportHref) {
    reportLink.href = reportHref;
    reportLink.hidden = false;
  } else {
    reportLink.hidden = true;
  }
}

function renderChapters() {
  const list = $('#chapters-list');
  list.textContent = '';
  for (const ch of state.manifest.chapters || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chapter-btn';
    btn.textContent = pickLocale(ch.label, ch.id);
    btn.addEventListener('click', () => {
      const videoEl = $('#showcase-video');
      const target = Math.max(0, Number(ch.atSec) || 0);
      const jump = () => {
        videoEl.currentTime = target;
        videoEl.play().catch(() => {});
      };
      if (videoEl.readyState >= 1) {
        jump();
      } else {
        videoEl.addEventListener('loadedmetadata', jump, { once: true });
        videoEl.load();
      }
    });
    list.appendChild(btn);
  }
}

function renderStyles() {
  const grid = $('#styles-grid');
  grid.textContent = '';
  const styles = state.manifest.styles || [];
  styles.forEach((st, idx) => {
    const src = safeRelPath(st.path);
    if (!src) return;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'style-card';
    card.setAttribute('role', 'listitem');
    card.innerHTML = `
      <img src="${src}" alt="${st.name} (${st.nameZh || st.id})" width="${st.width || 960}" height="${st.height || 540}" loading="lazy" decoding="async" />
      <div class="style-card-body">
        <div class="style-card-title">
          <strong>${state.lang === 'zh' ? (st.nameZh || st.name) : st.name}</strong>
          <span class="style-card-id">${String(idx + 1).padStart(2, '0')} · ${st.id}</span>
        </div>
      </div>
    `;
    card.addEventListener('click', () => openLightbox(idx));
    grid.appendChild(card);
  });
}

function openLightbox(idx) {
  const styles = state.manifest?.styles || [];
  if (!styles.length) return;
  state.lightboxIndex = (idx + styles.length) % styles.length;
  const st = styles[state.lightboxIndex];
  const src = safeRelPath(st.path);
  if (!src) return;
  $('#lb-title').textContent = state.lang === 'zh' ? `${st.nameZh || st.name} (${st.name})` : `${st.name} (${st.nameZh || st.id})`;
  $('#lb-meta').textContent = `${st.id} · ${st.width}×${st.height} · ${fmtBytes(st.bytes)}`;
  const img = $('#lb-img');
  img.src = src;
  img.alt = st.name;
  const dlg = $('#lightbox');
  if (!dlg.open) dlg.showModal();
}

function renderFromManifest() {
  const m = state.manifest;
  if (!m) return;

  $('#hero-title').textContent = pickLocale(m.title, 'Versecut Showcase');
  $('#hero-subtitle').textContent = pickLocale(m.subtitle, '');

  if (m.sourceCommit) {
    const badge = $('#commit-badge');
    badge.textContent = `commit ${String(m.sourceCommit).slice(0, 7)}`;
    badge.hidden = false;
  }

  for (const btn of document.querySelectorAll('.aspect-btn')) {
    const match = m.videos?.find((v) => v.aspect === btn.dataset.aspect);
    if (match?.label) btn.textContent = pickLocale(match.label, btn.dataset.aspect);
  }

  renderActiveVideo();
  renderChapters();
  renderStyles();

  const stripPath = safeRelPath(m.transitionsStrip?.path);
  if (stripPath) {
    $('#transitions-img').src = stripPath;
  }

  $('#attr-lyrics').textContent = pickLocale(m.attribution?.lyricsAndStoryboard, '');
  $('#attr-audio').textContent = pickLocale(m.attribution?.audioTrack, '');
}

async function init() {
  applyLanguage();

  $('#lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    applyLanguage();
  });

  for (const btn of document.querySelectorAll('.aspect-btn')) {
    btn.addEventListener('click', () => selectAspect(btn.dataset.aspect));
  }

  $('#showcase-video').addEventListener('error', () => {
    if ($('#showcase-video').dataset.src) showBanner(t('videoError'));
  });

  for (const btn of document.querySelectorAll('.btn-copy')) {
    btn.addEventListener('click', async () => {
      const codeEl = document.getElementById(btn.dataset.copyTarget);
      if (!codeEl) return;
      try {
        await navigator.clipboard.writeText(codeEl.textContent || '');
        btn.textContent = t('copiedBtn');
        setTimeout(() => {
          btn.textContent = t('copyBtn');
        }, 1600);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(codeEl);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  }

  const dlg = $('#lightbox');
  $('#lb-prev').addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
  $('#lb-next').addEventListener('click', () => openLightbox(state.lightboxIndex + 1));
  $('#lb-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === 'ArrowLeft') openLightbox(state.lightboxIndex - 1);
    else if (e.key === 'ArrowRight') openLightbox(state.lightboxIndex + 1);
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
