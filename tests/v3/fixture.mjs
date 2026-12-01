import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { encodeWav } from '../../skills/versecut/core/audio/dsp.mjs';
import { shaFile, writeJson } from '../../skills/versecut/core/utils/io.mjs';
import { extractBeatEvents } from '../../skills/versecut/core/audio/beat-events.mjs';
export const skill = fileURLToPath(new URL('../../skills/versecut/', import.meta.url));
export const cli = path.join(skill, 'core', 'cli.mjs');
export function story(hash = 'a'.repeat(64)) {
  return {
    schemaVersion: 3,
    title: 'Morning vowels',
    aspect: '16:9',
    fps: 12,
    range: { startSec: 5, endSec: 7 },
    audio: { path: 'assets/晨曲 original.wav', sha256: hash, durationSec: 3.5, sourceOffsetSec: 0.65 },
    style: { decision: 'adopt', styleId: 'editorial-paper', overrides: {} },
    lyrics: [
      {
        id: 'a',
        startSec: 5,
        endSec: 6,
        text: 'Ah',
        plainMeaning: 'The door opens',
        emotion: 'anticipation',
        tier: 'l1',
        words: [{ text: 'Ah', startSec: 5, endSec: 6 }],
      },
      {
        id: 'o',
        startSec: 6,
        endSec: 7,
        text: 'Oh',
        plainMeaning: 'Light comes in',
        emotion: 'relief',
        tier: 'turn',
        allowSceneSplit: false,
      },
    ],
    shots: [
      {
        id: 's1',
        startSec: 5,
        endSec: 6,
        lyricIds: ['a'],
        framing: 'medium',
        sceneType: 'doorway',
        hero: { subject: 'traveler', action: 'pushes the door', props: ['key'] },
        paletteMood: 'cold',
      },
      {
        id: 's2',
        startSec: 6,
        endSec: 7,
        lyricIds: ['o'],
        framing: 'closeup',
        sceneType: 'daybreak',
        hero: { subject: 'traveler', action: 'opens her palm', props: [] },
        paletteMood: 'warm',
      },
    ],
    cameraKeys: [
      { t: 5, x: 943, y: 536, z: 1.06 },
      { t: 6, x: 958, y: 527, z: 1.08 },
      { t: 7, x: 980, y: 530, z: 1.05 },
    ],
    optionalFoley: [
      { atSec: 5.45, kind: 'door', gainDb: -29 },
      { atSec: 6, kind: 'page', gainDb: -30 },
    ],
  };
}
export function emptyBeats(s = story()) {
  return {
    schemaVersion: 3,
    audioSha256: s.audio.sha256,
    sourceOffsetSec: s.audio.sourceOffsetSec,
    clipDurationSec: s.range.endSec - s.range.startSec,
    observed: {
      onsets: [],
      downbeats: [],
      quietAccents: [],
      dropHits: [],
      climaxKicks: [],
      lowBandDropouts: [],
      harmony: [],
    },
    theoreticalGrid: { bpm: 120, beats: [0, 0.5, 1, 1.5] },
  };
}
// Two original pitched, voiced vowels (source-filter formants), not a copyrighted song.
export function vocalFixture(rate = 24000) {
  const pcm = new Float32Array(rate * 3.5);
  let phase = 0,
    state = 33803;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate - 0.65;
    if (t < 0 || t >= 2) continue;
    const vowel = t < 1 ? 0 : 1,
      time = t % 1,
      f0 = (vowel ? 196 : 164.81) * (1 + 0.009 * Math.sin(2 * Math.PI * 5.2 * t)) * (1 + 0.025 * time);
    phase += (2 * Math.PI * f0) / rate;
    const formants = vowel ? [500, 850, 2400] : [730, 1090, 2440];
    let voice = 0;
    for (let k = 1; k <= 25; k++) {
      const hz = k * f0,
        res = formants.reduce((s, f, j) => s + Math.exp(-0.5 * ((hz - f) / (95 + j * 40)) ** 2), 0);
      voice += ((0.18 + res * 2.2) * Math.sin(k * phase)) / k;
    }
    const env = Math.min(1, time / 0.025, (1 - time) / 0.09) * (0.85 + 0.15 * Math.cos(2 * Math.PI * time));
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const beat = t % 0.5;
    pcm[i] =
      0.28 * voice * env +
      0.18 * Math.exp(-beat * 28) * Math.sin(2 * Math.PI * (65 * beat + 3 * (1 - Math.exp(-beat * 12)))) +
      0.09 * (state / 2 ** 31 - 1) * Math.exp(-beat * 110);
  }
  return encodeWav([pcm], rate);
}
export const stageHtml = `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;overflow:hidden;background:#364c61}#hero,#lyric,#prop{position:absolute}#hero{background:#f3ad62;border-radius:45%}#lyric{font-family:sans-serif;color:white}#prop{background:white;width:8%;height:8%;left:90%;top:90%}</style><div id="hero"></div><div id="lyric"></div><i id="prop"></i><script type="module">
const q=new URLSearchParams(location.search), sb=await(await fetch(q.get('storyboard'))).json(), beats=await(await fetch(q.get('beats'))).json(), ly=await(await fetch(q.get('lyrics'))).json();if(!beats.observed||ly.lyrics.length!==sb.lyrics.length)throw Error('Missing sidecars');
const aspect=q.get('aspect'),w=aspect==='9:16'?1080:1920,h=aspect==='9:16'?1920:1080,fps=+q.get('fps'),dur=sb.range.endSec-sb.range.startSec,total=Math.round(dur*fps),hero=document.querySelector('#hero'),lyric=document.querySelector('#lyric');let frame=0,id=q.get('style');
const safeZone={left:w*.1,top:h*.15,right:w*.9,bottom:h*.8},meta=()=>({width:w,height:h,aspect,fps,durationSec:dur,totalFrames:total,styleId:id,safeZone});
const seek=f=>{frame=f;const t=f/fps+sb.range.startSec,l=sb.lyrics.find(l=>l.startSec<=t&&t<l.endSec);lyric.textContent=l?.text||'';lyric.dataset.id=l?.id||'';lyric.style.cssText='left:'+w*.27+'px;top:'+h*.65+'px;font-size:'+h*.07+'px';hero.style.cssText='width:'+w*.22+'px;height:'+h*.21+'px;top:'+h*.22+'px;left:'+w*(.12+.45*f/total)+'px';document.documentElement.style.background='hsl('+([...id].reduce((a,c)=>((a*31+c.charCodeAt(0))>>>0),0)%360)+' 32% '+(30+f%12)+'%)';};
const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
window.__MV_API__={ready:async()=>{await document.fonts.ready;seek(0)},getMeta:meta,seekToFrame:async f=>seek(f),seekToTime:async s=>seek(Math.floor(s*fps)),getLayoutAudit:()=>({frame,tSec:frame/fps,viewport:{width:w,height:h},safeZone,lyrics:lyric.textContent?[{id:lyric.dataset.id,text:lyric.textContent,tier:'l1',rect:rect(lyric),opacity:1,fontSizePx:parseFloat(getComputedStyle(lyric).fontSize)}]:[],heroes:[{id:'actor',label:'traveler',rect:rect(hero),opacity:1}]}),setStyle:async s=>{id=s;seek(frame)},setSafeGuides:()=>{}};
</script>`;
export async function makeFixture({ base, stage = true } = {}) {
  if (base) await fs.mkdir(base, { recursive: true });
  const parent = await fs.mkdtemp(path.join(base ?? os.tmpdir(), '歌曲 MV ')),
    projectRoot = path.join(parent, '导演 project'),
    skillRoot = stage ? path.join(parent, '测试舞台') : skill;
  const audio = path.join(projectRoot, story().audio.path);
  await fs.mkdir(path.dirname(audio), { recursive: true });
  await fs.writeFile(audio, vocalFixture());
  const board = story(await shaFile(audio));
  const beats = await extractBeatEvents({
    audio,
    sourceOffsetSec: board.audio.sourceOffsetSec,
    clipDurationSec: 2,
    bpm: 120,
  });
  for (const sh of board.shots)
    sh.actions = beats.observed.dropHits
      .map((t) => ({ atSec: 5 + t }))
      .filter((e) => e.atSec >= sh.startSec && e.atSec < sh.endSec);
  await writeJson(path.join(projectRoot, 'storyboard.v3.json'), board);
  await writeJson(path.join(projectRoot, 'beat-events.v3.json'), beats);
  if (stage) {
    await fs.mkdir(path.join(skillRoot, 'runtime'), { recursive: true });
    await fs.writeFile(path.join(skillRoot, 'runtime', 'preview.html'), stageHtml);
  }
  return {
    parent,
    projectRoot,
    skillRoot,
    audio,
    board,
    beats,
    cleanup: () => fs.rm(parent, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }),
  };
}
