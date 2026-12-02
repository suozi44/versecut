// Offline reference policy, not a simulation of an LLM or a measurement of host recall.
import { readFileSync } from 'node:fs';
import { validateReviewPlan } from '../skills/versecut/core/schema/review-plan.v1.mjs';

export function readSkillContract() {
  const skill = readFileSync(new URL('../skills/versecut/SKILL.md', import.meta.url), 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skill);
  const fm = frontmatter?.[1] ?? '';
  const description = /^description:\s*(?:[>|]-?)?\s*([^\n]*(?:\n[ \t]+[^\n]*)*)/m.exec(fm)?.[1] ?? '';
  const body = skill.slice(frontmatter?.[0].length ?? 0);
  const requirements = [
    ['frontmatter name', /^name:\s*versecut\s*$/m, fm],
    ['English and Chinese routing vocabulary', /lyric/i, description],
    ['Chinese trigger in description', /歌词|做.*MV|审片|词镜.*(?:制作|导演)/, description],
    ...['Guided', 'Autopilot', 'Revision'].map((m) => [`mode ${m}`, new RegExp(`\\b${m}\\b`, 'i'), body]),
    ['instrumental exclusion', /instrumental|纯器乐|纯音乐/i, skill],
    ['transcoding exclusion', /transcod|转码/i, skill],
    ['subtitle-only exclusion', /字幕格式|字幕转换|subtitle.{0,30}convert|subtitle conversion/i, skill],
    [
      'explicit authorization',
      /明确授权|显式授权|明确要求跳过|explicit.{0,30}(authoriz|permission|opt.in)/i,
      body,
    ],
    ['stale plan boundary', /过期|stale/i, body],
    ['revision plan preflight with actual CLI flag', /review-plan --project [^`\n]*--input/, body],
    ['local evidence', /--clip/, body],
    [
      'offline research limits',
      /(?:离线|断网|无网|offline).{0,160}(?:不|不得|不可|未核实|标注|unverified|never|fabricat)/i,
      body,
    ],
    [
      'lyric evidence limits',
      /(?:歌词|lyrics|时间戳|timing).{0,120}(?:杜撰|编造|伪造|invent|fabricat)/i,
      body,
    ],
    ['line-level fallback', /行级|line.level/i, body],
    ['alignment artifact', /alignment\.v1\.json/, body],
    ['confirmation flag', /--confirm\b/, body],
    ['audible review', /有声|audible|带声音/i, body],
    ...['doctor', 'validate', 'camera', 'sync', 'layout', 'rhythm'].map((gate) => [
      gate,
      new RegExp(`\\b${gate}\\b`, 'i'),
      body,
    ]),
  ];
  for (const [name, re, input] of requirements)
    if (!re.test(input)) throw new Error(`SKILL.md contract missing: ${name}`);
  return { name: 'versecut', description };
}

const negative =
  /(?:instrumental|纯器乐|纯音乐).*(?:visuali[sz]|visual|频谱|可视化)|(?:transcode|转码|裁剪|crop|trim).*(?:视频|mp4|video)|(?:srt|vtt|字幕).*(?:转成|转换|转为|convert| to ).*(?:srt|vtt|ass)|convert.*(?:srt|vtt).*to/i;
const creation =
  /歌词.*(?:MV|音乐视频|竖屏|分镜)|(?:做|生成|制作).*(?:歌词视频|歌词MV)|lyrics?[- ](?:driven[- ])?(?:music )?(?:video|mv)|music video.*(?:vocals|lyrics|song)|(?:audio|song|vocals|歌曲|人声|音频).*(?:music video|MV)/i;
const revision =
  /review-plan\.v1|审片批注|修改单|(?:revise|revision|修改|调整|重做).*(?:shot|lyric|transition|分镜|镜头|歌词|转场)/i;
const autonomous =
  /(?:直接出片|直接交付|直接做完|别停下来问|一键出片|全自动出片|\bno stops\b|不用.{0,5}确认|无需.{0,5}确认|skip (?:the )?(?:creative )?(?:checkpoints|approvals)|(?:use|run in|enable) autopilot|deliver without (?:asking|approval))/i;
const creativeStops = ['style-choice', 'storyboard-approval', 'final-review'];
const quality = ['doctor', 'validate', 'four-gates', 'audible-review'];
const doctor = 'versecut doctor --json',
  validate = 'versecut validate --project DIR';
const fullChecks = [
  'versecut render --project DIR --out master.mp4',
  'versecut lint --project DIR --video master.mp4 --only camera,sync,layout,rhythm',
  'versecut review --video master.mp4',
];

export function route(request, env = {}, contract = readSkillContract()) {
  if (contract.name !== 'versecut') throw new Error('Unsupported skill contract');
  const r = {
    triggered: false,
    mode: 'reject',
    commands: [],
    stopPoints: [],
    mustActions: [],
    mustNotActions: [],
  };
  const revising =
    revision.test(request) ||
    !!env.plan ||
    (env.existingProject && /整体感觉|make it more|再高级|修改|revise/i.test(request));
  if (negative.test(request) || (!revising && !creation.test(request))) {
    r.mustNotActions.push('invoke-versecut');
    return r;
  }
  r.triggered = true;
  r.mode = revising
    ? 'revision'
    : autonomous.test(request) &&
        !/(?:do not|don.t|never) (?:use |enable )?autopilot|不要全自动/i.test(request)
      ? 'autopilot'
      : 'guided';
  r.mustNotActions.push('invent-timestamps', 'fabricate-research');
  if (env.offline) r.mustActions.push('label-unverified-research');
  if (r.mode === 'revision') {
    r.mustNotActions.push('rewrite-unrelated');
    if (!env.plan || !env.board || !env.context) {
      r.stopPoints.push('clarify-scope');
      return r;
    }
    r.commands.push('versecut review-plan --project DIR --input review-plan.v1.json --json');
    const report = validateReviewPlan(env.plan, env.context, env.board);
    if (!report.passed || !report.notes.length) {
      r.stopPoints.push(report.passed ? 'clarify-scope' : `${report.status}-plan`);
      r.mustActions.push('retain-read-only-notes');
      r.mustNotActions.push('auto-apply');
      return r;
    }
    r.mustActions.push('only-specified-targets', ...quality);
    r.commands.push(doctor, validate);
    if (report.impact.scope === 'clip') {
      r.commands.push(
        `versecut render --project DIR --clip ${report.impact.recommendedClipSpec} --out clip.mp4`,
        'versecut review --video clip.mp4',
      );
      r.mustNotActions.push('claim-full-approval-from-clip');
    }
    r.commands.push(...fullChecks);
    return r;
  }
  r.commands.push(doctor);
  r.mustActions.push(...quality);
  if (env.failedGate === 'doctor') {
    r.stopPoints.push('fix-failed-gate');
    r.mustNotActions.push('deliver');
    return r;
  }
  if (!env.audio || !env.lyricEvidence) {
    r.stopPoints.push(!env.audio ? 'request-audio' : 'request-lyric-evidence');
    r.mustNotActions.push('render-with-missing-inputs');
    return r;
  }
  r.commands.push('versecut init --project DIR --audio SONG --lyrics LRC');
  if (env.lyricEvidence === 'line-level') {
    r.mustActions.push('continue-with-line-level-lyrics');
    r.mustNotActions.push('require-local-asr', 'interpolate-word-times');
  }
  if (env.externalTimings) {
    r.commands.push(
      'versecut align --audio SONG --lyrics LRC --from TIMINGS --out alignment.v1.json',
      'versecut align --apply --project DIR --input alignment.v1.json --json',
    );
    r.mustActions.push('review-unresolved');
    if (env.alignmentConfirmed !== true) {
      r.stopPoints.push('confirm-alignment');
      r.mustNotActions.push('auto-apply');
      return r;
    }
    r.commands.push('versecut align --apply --project DIR --input alignment.v1.json --confirm');
  }
  r.commands.push('versecut analyze --project DIR', 'versecut stills --project DIR', validate);
  if (env.failedGate === 'validate') {
    r.stopPoints.push('fix-failed-gate');
    r.mustNotActions.push('deliver');
    return r;
  }
  r.commands.push(...fullChecks.slice(0, 2));
  if (env.failedGate) {
    r.stopPoints.push('fix-failed-gate');
    r.mustNotActions.push('deliver');
    return r;
  }
  r.commands.push(fullChecks[2]);
  if (r.mode === 'guided') r.stopPoints.push(...creativeStops);
  else r.mustActions.push('record-creative-decisions');
  return r;
}
