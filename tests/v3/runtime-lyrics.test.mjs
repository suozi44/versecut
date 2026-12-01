import test from "node:test";
import assert from "node:assert/strict";
import { getAspectGeometry } from "../../skills/versecut/runtime/motion.mjs";
import {
  planLyricLines,
  resolveActiveLyric,
  resolveLyricState,
} from "../../skills/versecut/runtime/lyrics-layer.mjs";

test("P1-4: resolveActiveLyric & resolveLyricState eliminate 60ms handoff lag and support crossfade", () => {
  const lyrics = [
    { id: "L1", startSec: 0, endSec: 2, text: "第一句歌词" },
    { id: "L2", startSec: 2, endSec: 4, text: "第二句歌词" },
  ];

  // At t=1.96 (L2 pre-roll start), L2 is already selected while L1 crossfades out
  const s196 = resolveLyricState(lyrics, 1.96);
  assert.equal(s196.active?.lyric?.id, "L2");
  assert.equal(s196.outgoing?.lyric?.id, "L1");
  assert.ok(s196.outgoing.alpha > 0);

  // Alpha strictly increases across L2 fade-in
  const s198 = resolveActiveLyric(lyrics, 1.98);
  const s200 = resolveActiveLyric(lyrics, 2.00);
  const s204 = resolveActiveLyric(lyrics, 2.04);
  assert.equal(s198.lyric.id, "L2");
  assert.equal(s200.lyric.id, "L2");
  assert.ok(s198.alpha > s196.active.alpha);
  assert.ok(s200.alpha >= 0.5, `expected alpha >= 0.5 at L2.startSec, got ${s200.alpha}`);
  assert.ok(s204.alpha > s200.alpha);
});

test("P1-5: planLyricLines table-driven tests across CJK, English, ZWJ emoji, and overflow", () => {
  const cases = [
    { name: "8-char CJK 9:16", text: "雨滴敲在玻璃窗上", aspect: "9:16", tier: "l1", expectFits: true, maxLines: 2 },
    { name: "18-char CJK 9:16", text: "我害怕冬天又来临窗外的雪飘落在我掌心", aspect: "9:16", tier: "l1", expectFits: true, maxLines: 3 },
    { name: "24-char CJK 9:16", text: "你把折好的纸信留在月台最后那班车天亮前风吹云", aspect: "9:16", tier: "l1", expectFits: true, maxLines: 3 },
    { name: "30-char CJK 16:9", text: "你把折好的纸信留在月台最后那班车天亮前风会吹开整片冬夜的云层", aspect: "16:9", tier: "l1", expectFits: true, maxLines: 2 },
    { name: "30-char CJK 9:16 overflows 3-line safe band at 96px floor", text: "你把折好的纸信留在月台最后那班车天亮前风会吹开整片冬夜的云层", aspect: "9:16", tier: "l1", expectFits: false, maxLines: 3 },
    { name: "80-char English 16:9", text: "Raindrops tapping softly on the window glass while the distant city lights wake up", aspect: "16:9", tier: "l1", expectFits: true, maxLines: 2 },
    { name: "Emoji ZWJ cluster", text: "冬夜里👨‍👩‍👧‍👦一起看烟花✨落在街角", aspect: "9:16", tier: "l1", expectFits: true, maxLines: 3 },
    { name: "Space-free long English token", text: "SupercalifragilisticexpialidociousSupercalifragilistic", aspect: "9:16", tier: "l1", expectFits: true, maxLines: 4 },
    { name: "Extreme 60-char CJK portrait", text: "一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十", aspect: "9:16", tier: "l1", expectFits: false, maxLines: 4 },
  ];

  for (const c of cases) {
    const geom = getAspectGeometry(c.aspect);
    const floorPx = Math.ceil(geom.height * 0.05);
    const plan = planLyricLines(c.text, { aspect: c.aspect, tier: c.tier });
    assert.ok(plan.fontPx >= floorPx, `${c.name}: fontPx ${plan.fontPx} below 5% floor ${floorPx}`);
    assert.equal(plan.fits, c.expectFits, `${c.name}: expected fits=${c.expectFits}, got ${JSON.stringify(plan)}`);
    if (c.expectFits) {
      assert.ok(plan.lines.length >= 1 && plan.lines.length <= c.maxLines, `${c.name}: unexpected line count ${plan.lines.length}`);
      // Verify no broken surrogate pairs or split ZWJ sequences
      for (const ln of plan.lines) {
        assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(ln), `${c.name}: dangling high surrogate`);
        assert.ok(!/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(ln), `${c.name}: dangling low surrogate`);
      }
      if (c.name.includes("ZWJ")) {
        assert.ok(plan.lines.join("").includes("👨‍👩‍👧‍👦"), "ZWJ emoji must stay intact");
      }
      if (c.name.includes("English 16:9")) {
        // Ensure whole English words were not split mid-word
        for (const word of ["Raindrops", "tapping", "softly", "window", "distant", "lights"]) {
          assert.ok(plan.lines.some((ln) => ln.includes(word)), `English word "${word}" was split across lines: ${JSON.stringify(plan.lines)}`);
        }
      }
    }
  }
});
