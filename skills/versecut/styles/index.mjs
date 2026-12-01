/**
 * Versecut v5.5 — Unified 11-Style Registry & Adopt/Adapt/Bypass Resolver
 *
 * All 11 native code styles share one clean contract while each retains its authentic craft:
 *   1. editorial-paper     (Warm Editorial Paper · Claude Signature)
 *   2. starlight-noir      (Starlight Noir Cinema)
 *   3. papercraft-diorama  (Papercraft Diorama Theater)
 *   4. ink-vermilion       (Chinese Ink & Vermilion)
 *   5. risograph-zine      (Risograph Indie Zine)
 *   6. pixel-cinema        (16-Bit Pixel Cinema)
 *   7. collage-stopmotion  (Cutout Collage Stop-Motion)
 *   8. ukiyoe-woodblock    (Ukiyo-e Woodblock Print)
 *   9. rubber-hose-film    (1930s Rubber Hose Film)
 *  10. one-line-kinetic    (One-Line & Kinetic Poetry)
 *  11. shadow-puppet       (Chinese Shadow Puppet Theater)
 */
import { createEditorialPaperStyle } from "./editorial-paper/renderer.mjs";
import { createStarlightNoirStyle } from "./starlight-noir/renderer.mjs";
import { createPapercraftDioramaStyle } from "./papercraft-diorama/renderer.mjs";
import { createInkVermilionStyle } from "./ink-vermilion/renderer.mjs";
import { createRisographZineStyle } from "./risograph-zine/renderer.mjs";
import { createPixelCinemaStyle } from "./pixel-cinema/renderer.mjs";
import { createCollageStopmotionStyle } from "./collage-stopmotion/renderer.mjs";
import { createUkiyoeWoodblockStyle } from "./ukiyoe-woodblock/renderer.mjs";
import { createRubberHoseFilmStyle } from "./rubber-hose-film/renderer.mjs";
import { createOneLineKineticStyle } from "./one-line-kinetic/renderer.mjs";
import { createShadowPuppetStyle } from "./shadow-puppet/renderer.mjs";

export const STYLE_CATALOG = [
  {
    id: "editorial-paper",
    name: "Warm Editorial Paper",
    nameZh: "暖纸电影诗集（Claude 招牌）",
    bestFor: "抒情 / 民谣 / 治愈 / 叙事独白",
    transition: "冻结雾溶 + 暖光漫涨",
    lyricCarrier: "思源宋体四级情绪字阶",
    factory: createEditorialPaperStyle,
  },
  {
    id: "starlight-noir",
    name: "Starlight Noir Cinema",
    nameZh: "星云暗室微光",
    bestFor: "深沉电子 / 夜景 / 成长蜕变 / 情绪爆发",
    transition: "连续摄影机穿越 + 破壁光环",
    lyricCarrier: "电影感双色情绪高亮",
    factory: createStarlightNoirStyle,
  },
  {
    id: "papercraft-diorama",
    name: "Papercraft Diorama",
    nameZh: "纸艺立体书剧场",
    bestFor: "童话感 / 冬日 / 温暖回忆",
    transition: "立体书折页压平与弹立",
    lyricCarrier: "手工卡纸书签条",
    factory: createPapercraftDioramaStyle,
  },
  {
    id: "ink-vermilion",
    name: "Chinese Ink & Vermilion",
    nameZh: "生宣写意水墨",
    bestFor: "古风 / 国风 / 戏腔 / 留白慢歌",
    transition: "滴墨晕开 / 手卷横移",
    lyricCarrier: "宣纸留白宋体题跋",
    factory: createInkVermilionStyle,
  },
  {
    id: "risograph-zine",
    name: "Risograph Indie Zine",
    nameZh: "孔版印刷独立志",
    bestFor: "独立流行 / City-Pop / 轻快都市",
    transition: "油墨滚筒卡拍刷版",
    lyricCarrier: "纸白挖空套印粗体",
    factory: createRisographZineStyle,
  },
  {
    id: "pixel-cinema",
    name: "16-Bit Pixel Cinema",
    nameZh: "精工 16-bit 像素电影",
    bestFor: "怀旧 / 青春 / 日系 / 叙事故事",
    transition: "方向性菱形像素翻格",
    lyricCarrier: "复古硬边像素对话牌",
    factory: createPixelCinemaStyle,
  },
  {
    id: "collage-stopmotion",
    name: "Cutout Collage Stop-Motion",
    nameZh: "手工拼贴定格绘本",
    bestFor: "快歌 / 节奏跳跃 / 俏皮反差",
    transition: "纸片甩入 / 撕纸揭幕",
    lyricCarrier: "撕纸牛皮条 + 半透明胶带",
    factory: createCollageStopmotionStyle,
  },
  {
    id: "ukiyoe-woodblock",
    name: "Ukiyo-e Woodblock Print",
    nameZh: "和纸木版浮世绘",
    bestFor: "旅途 / 四季更迭 / 和风抒情",
    transition: "同取景整套色版马连刷开",
    lyricCarrier: "传统双线木纹题签",
    factory: createUkiyoeWoodblockStyle,
  },
  {
    id: "rubber-hose-film",
    name: "1930s Rubber Hose Film",
    nameZh: "1930s 复古胶片卡通",
    bestFor: "摇摆爵士 / 欢快俏皮 / 稳拍律动",
    transition: "圆形光圈虹膜收放",
    lyricCarrier: "复古双线唱歌片字卡",
    factory: createRubberHoseFilmStyle,
  },
  {
    id: "one-line-kinetic",
    name: "One-Line & Kinetic Poetry",
    nameZh: "一笔画与动态排版手书",
    bestFor: "极简独白 / 说唱 / 强节奏金句",
    transition: "单线拓扑生长变形",
    lyricCarrier: "诗集衬线 + 空间大字呼应",
    factory: createOneLineKineticStyle,
  },
  {
    id: "shadow-puppet",
    name: "Shadow Puppet Theater",
    nameZh: "中国传统皮影戏",
    bestFor: "国风戏腔 / 东方叙事 / 光影剧场",
    transition: "幕后巨影放大横扫换场",
    lyricCarrier: "戏台雕花金字牌匾",
    factory: createShadowPuppetStyle,
  },
];

export const STYLE_IDS = STYLE_CATALOG.map((s) => s.id);

const factoryMap = new Map(STYLE_CATALOG.map((s) => [s.id, s.factory]));

/**
 * Resolves a style pack with optional `adopt | adapt | bypass` token overrides.
 */
export function resolveStyle(styleId = "editorial-paper", overrides = {}) {
  const key = factoryMap.has(styleId) ? styleId : "editorial-paper";
  const factory = factoryMap.get(key);
  return factory(overrides || {});
}

export const styleRegistry = {
  catalog: STYLE_CATALOG,
  ids: STYLE_IDS,
  has: (id) => factoryMap.has(id),
  resolveStyle,
};

export default styleRegistry;
