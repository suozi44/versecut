# 雨后窗台 · Rainy Window Sill（Versecut 官方 46 秒多风格跨转场真唱示范工程）

本示范工程用于开箱展示 **Versecut（词镜）** 的完整上限：一首 **46 秒原创中文治愈女声钢琴弹唱**，串联 **多套手工电影级画风（蜡笔水彩 → 像素游戏 RPG → 纸艺拼贴绘本 → 中国水墨写意 → 中国传统皮影戏 → 蜡笔彩雨 → 纸艺立体书 → 孔版印刷 → 和纸木版浮世绘 → 星海暮光电影）**，并以 **9 种纯代码跨风格物理媒介转场**无缝衔接！

## 版权与开源透明声明
- **原创中文歌词与分镜编导**：本仓库 100% 原创（MIT / CC0 可自由再分发），不涉及任何第三方商业歌曲版权。
- **示范演唱音轨（`audio/demo-vocals.ogg`）**：使用 **Apache-2.0 开源音乐模型 [DiffRhythm 2（谛韵）](https://github.com/ASLP-lab/DiffRhythm2)** 根据上述原创歌词生成，并经 48kHz 立体声 `-14 LUFS` 母带处理；依据 Apache-2.0 协议规范透明披露 AI 演唱生成来源。

## 包含文件
- `audio/demo-vocals.ogg`：46 秒 48kHz 立体声真唱中文女声钢琴弹唱母带
- `lyrics.lrc`：精确对齐真唱咬字的增强逐字时间轴歌词
- `storyboard.v3.json`：`16:9` 横屏（`1920×1080`）多风格与跨风格物理转场官方大秀分镜
- `storyboard.portrait.v3.json`：`9:16` 竖屏抖音/视频号安全区（`1080×1920`）多风格大秀分镜

## 极速复现（仓库根目录执行）

```bash
# 1. 声学析拍并校验分镜
node skills/versecut/core/cli.mjs analyze  --project skills/versecut/showcase/rainy-window-song
node skills/versecut/core/cli.mjs validate --project skills/versecut/showcase/rainy-window-song

# 2. 实渲 1080p 有声多风格跨转场大片 + 四重门禁 + 11 画风离线画廊
node skills/versecut/core/cli.mjs render   --project skills/versecut/showcase/rainy-window-song --workers 2 --out work/versecut-showcase-16x9.mp4
node skills/versecut/core/cli.mjs lint     --project skills/versecut/showcase/rainy-window-song --video work/versecut-showcase-16x9.mp4
node skills/versecut/core/cli.mjs gallery  --project skills/versecut/showcase/rainy-window-song --frame 78 --out-dir work/gallery
```
