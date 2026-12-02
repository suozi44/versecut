# Versecut v3 · 后端使用与接口

核心仅依赖 Node ESM 内置模块、FFmpeg/FFprobe 和本机 Chromium/Chrome/Edge。没有 npm 安装步骤，也不需要 Python。安装了本仓库的 bin 时可直接调用 `versecut`（兼容别名 `mv-cli`）；否则运行 `node skills/versecut/core/cli.mjs <命令>`。`--help` 不需要任何外部工具；`--json` 把单一 JSON 文档写入 stdout，错误诊断写 stderr，退出码：1 门禁失败，2 调用或文件错误，3 表示 `--strict` 下的 AAC 偏移不可证明。用 `FFMPEG_PATH`、`FFPROBE_PATH`、`CHROME_PATH` 指定非默认二进制。浏览器仅用临时配置和 loopback CDP；只在可信的隔离 CI 环境显式设置 `MV_BROWSER_NO_SANDBOX=1`。

## 从歌词到影片

```sh
versecut doctor --out doctor.json --json
versecut init --project mv --audio song.wav --lyrics song.lrc --title "推开门" --start 15 --duration 20
versecut analyze --project mv
# 编写 mv/storyboard.v3.json 的逐句意图、情绪、动作和分镜；init 不会捏造语义或逐字对齐。
versecut validate --project mv
versecut beat-click --project mv --out check.wav
versecut stills --project mv --frames 0,12,60 --out-dir stills
versecut render --project mv --clip 0:5 --out preview.mp4
versecut render --project mv --workers 2 --out master.mp4
versecut lint --project mv --video master.mp4 --out gates.json
versecut review --video master.mp4 --every 2 --srt review.srt --around 1.2,00:02.400 --out-dir review
versecut gallery --project mv --frame 30 --out-dir gallery
```

`--project` 可写成 `--dir`；`lyrics --input` 可写成 `--in`；`analyze --source-offset` 可写成 `--offset`。未传 `--project` 时从显式 `--storyboard` 的父目录寻找项目，其他显式文件参数相对当前工作目录。无分镜时也可 `analyze --audio song.wav --source-offset 15 --duration 20 --out beats.json`，随后 `beat-click --audio song.wav --beats beats.json --out check.wav`；click 先核实实际源文件与区间。`beat-click --grid` 是**明确标注的理论听参**，不是声学观测。

`render` 默认输出带原曲的 MP4。`--foley` 才启用动作拟音。跨画幅输出/门禁会把原分镜的像素摄影机 x/y 按原画幅比例换算，保留原文件不动。需要独立工序时，`render --picture-only --out picture.mp4` 后执行 `mix --video picture.mp4 --out final.mp4`；不带 `--video` 的 `mix` 交付无损 WAV。对同一个项目重复运行时，不能把源文件当输出。

## 三种时间，不可互换

- `range.startSec/endSec` 定义分镜时间轴；`lyrics`、`words`、`shots`、`shots[].beatAnchorSec`（无真实重拍可用时为 `null`）、`cameraKeys[].t`、`optionalFoley[].atSec` 都使用这条时间轴。若一个镜头内唱多个乐句，用 `shots[].actions: [{atSec, lyricId?}]` 把各句开唱绑定到可见动作。
- `audio.sourceOffsetSec` 是原始音频文件中该片段的起点，**不必等于** `range.startSec`。`audio.durationSec` 是完整源文件时长；源文件相对项目根目录。
- 输出帧 `f` 的片段秒为 `f/fps`；分镜秒为 `range.startSec + f/fps`，原曲秒为 `audio.sourceOffsetSec + f/fps`。`--clip START:END` 接受片段本地秒，量化到半开帧区间。舞台导出目前接受 12–60 的整数 fps、至少 0.5 秒的片段，`totalFrames = round(durationSec * fps)`。
- `beat-events.v3.json` 带 `audioSha256`、`sourceOffsetSec`、`clipDurationSec`。`observed.downbeats/quietAccents/dropHits/climaxKicks` 是片段本地秒数组；`observed.onsets` 附 `tSec`、强度与 RMS；`observed.lowBandDropouts` 是 `{startSec,endSec,recoverySec}`；`observed.harmony` 含 12 半音能量。候选首拍要求低频重音在 4/4 假设下有重复证据，不能可靠识别小节相位时留空。`theoreticalGrid.beats` 单独保存，永不填回观测层。静音可有用户指定的理论 BPM，但没有观测拍。
- 标准 LRC 中正 `[offset]` 令歌词提前。只有真实增强标签或导入 JSON 的 `words` 才会标为逐字。普通 LRC 末句没有文件时长或显式句尾时 `endSec:null`，须提供 `lyrics --duration` 或人工补定才能进生产分镜。LRC/SRT/VTT 另存 `sourceText` 和元信息；JSON 保留未知字段，词序列必须能回拼原句（原句已有空白可作词间隔）。

## 声学和门禁的证据范围

- 摄影机预算：PUNCH ≤3、相邻 ≥4s、`punchAmp` ≤0.06、无 `rotZ`、未标 WHIP 不得急甩，原始轨迹三层露边不得超过 1px、不得在同镜死锁超过 8 秒。生产 CLI 采样舞台的 `createWorldCamera`；独立门禁同样逐帧采样未钳制的轨迹。
- 同步先查开唱与可见动作，再查真实 drop。完整电影或拥有匹配 SHA 旁车的子片都可复测。AAC 结果包括归一化互相关、音视频首 PTS 差、初始偏移、补偿量及重编码后复测；正值表示声音晚。静音、过短或高度周期信号没有可靠 lag，要报告**不可证明**，不能伪报 0ms。响度用原片段与成片的 LUFS 差，另记真峰值。
- 可选拟音目前可合成 `page/paper/rain/door/footstep/clock/switch/glass/cloth/wood`，也支持项目内的 `sample`。`attackAt` 是**采样素材自身**的起音秒，不是影片时刻；缺省测起音阈值。`gainDb` 仅作用于拟音，`durSec` 限定素材。拟音按片段局部 12 音级和声处理，单独低/高分频，避让 300–3500 Hz，并渐隐到零；干声不经过避让滤镜。默认整段 WAV 直通可字节相同；截段或 AAC 封装不声称码流相同。
- 布局默认两种画幅，读取真实 DOM 的 `getLayoutAudit()`，定位歌词、主角焦点中心、字幕像素字高与安全区。抽检包含句中、边界、镜头边界和周期样本，不按颜色认字，不证明人类理解了画面。节奏门禁解码缩小亮度帧，默认按视频帧率检测单帧黑场与超过 1.5s 的连续低变化；有意黑场可明确写入 `intentionalBlack:[{startSec,endSec}]`（片段本地秒）。
- 有声代理不超过 **7,000,000 字节**并实测有节目音频；时长过长无法容纳，报错而不交付超限文件。接触表和原帧用实际呈现时间选择解码序号。原帧保持 1:1；小于 1080 的源不会伪装成高清证据。

## 渲染、断点与可选 Remotion

`render/project.mjs` 仅在 `127.0.0.1` 上挂载 `runtime/`、`styles/`、声明的音源、`project/assets/` 和三个虚拟 JSON 路由。`render/websocket.mjs` 用 Node 内置 HTTP/Socket 实现本地 CDP WebSocket，不依赖 Node 22 的全局 WebSocket。每个 Worker 持有自己的浏览器与 PNG→H.264 管线；同块内按绝对帧索引 seek。缓存键包含剧本、节拍、素材、代码、工具标识和渲染参数。仅在分块完成且核实视频后原子发布 checkpoint；恢复时核验分块 SHA 和帧数。NDJSON 按事件追加，崩溃的半行会在续跑前截掉。最终 MP4 同时检查 H.264 的 `color_space`、`color_transfer`、`color_primaries`、帧数和音轨。

`render --engine remotion --export-only --out-dir editable` 生成独立可编辑工程（桥 JSX、原生画风、分镜 JSON、已按源偏移裁好的 WAV）；在该目录安装生成的可选依赖后执行 `npm run studio` 或 `npm run render`。若项目已安装 React、React DOM 及版本一致的 Remotion v4、`@remotion/bundler`、`@remotion/renderer`，则 `render --engine remotion --out final.mp4` 会实际打包、渲染 `MvComposition`，并用与 CDP 同一套色彩/响度/偏移门禁封装电影。不会在默认路径下载 npm 包。

## 复验

- `npm test`：无强制 npm 依赖的全部 v3 回归，包含临时真 HTML、原创双元音人声、双画幅真实 DOM、两 Worker、损坏分块重做、真实 AAC、有声代理、原帧、画廊、CLI 错源退出等。缺少必要二进制即失败而非跳过。
- `npm run verify:showcase`：重新分析随附音轨，实渲两个 1080p 片段，验证四道门禁并生成有声代理与原尺寸帧。
- `node tests/v3/optional-remotion.mjs <已安装可选依赖的临时宿主目录>`：真实 JSX → 1080p 成片的独立集成任务。
- `doctor --compare doctor.json`：分项检测漂移；能启动的浏览器不等于具体分镜已通过，有字体映射不等于每个中文字都正确。

## 核心文件清单

- 发布与持续集成：[根 package.json](../../../package.json)、[Skill 自带 MIT LICENSE](../LICENSE)、[三平台 CI 与单独的 Remotion 集成任务](https://github.com/suozi44/versecut/blob/main/.github/workflows/ci.yml)。
- 入口与模型：[CLI](cli.mjs)、[严格分镜与节拍绑定](schema/validate-storyboard.mjs)、[通用 I/O](utils/io.mjs)、[媒体与帧时钟验证](utils/media.mjs)、[项目初始化](utils/init.mjs)、[环境证明与对比](utils/doctor.mjs)、[本文档](README.md)。
- 音频：[歌词无损导入](audio/lyrics-parser.mjs)、[FFT/和声/WAV](audio/dsp.mjs)、[真实声学事件](audio/beat-events.mjs)、[核拍试听](audio/beat-click.mjs)、[拟音母带](audio/foley-mixer.mjs)、[LUFS/真峰值/AAC 互相关](audio/loudness-offset.mjs)、[带来源校验的视频混封](audio/mux-master.mjs)。
- 渲染：[项目挂载、画幅转换与缓存键](render/project.mjs)、[原生 WebSocket](render/websocket.mjs)、[CDP 浏览器](render/browser.mjs)、[分块调度与续渲](render/chunk-renderer.mjs)、[Worker 编码](render/chunk-worker.mjs)、[画廊](render/gallery-builder.mjs)、[可选 Remotion 打包/导出](render/remotion.mjs)。
- 门禁与审片：[摄影机](gates/camera-lint.mjs)、[人声/声学同步](gates/sync-lint.mjs)、[真实 DOM 布局](gates/layout-lint.mjs)、[逐帧节奏](gates/rhythm-lint.mjs)、[有声代理/接触表/原帧](gates/review-prep.mjs)。
- 测试：[歌词与 Schema](https://github.com/suozi44/versecut/blob/main/tests/v3/lyrics-schema.test.mjs)、[声学](https://github.com/suozi44/versecut/blob/main/tests/v3/acoustics.test.mjs)、[门禁](https://github.com/suozi44/versecut/blob/main/tests/v3/gates.test.mjs)、[CLI](https://github.com/suozi44/versecut/blob/main/tests/v3/cli.test.mjs)、[完整媒体端到端](https://github.com/suozi44/versecut/blob/main/tests/v3/render-e2e.test.mjs)、[原创人声与临时 HTML 夹具](https://github.com/suozi44/versecut/blob/main/tests/v3/fixture.mjs)、[跨版本启动器](https://github.com/suozi44/versecut/blob/main/tests/v3/run-suite.mjs)、[真实 Remotion 宿主测试](https://github.com/suozi44/versecut/blob/main/tests/v3/optional-remotion.mjs)。

### 当前运行契约

艺术版本 v5.0；npm 包版本 3.0.1；分镜 schemaVersion 3。11 画风共用六层（由底向顶）：
`#bg-layer -> #world-mount -> #fore-layer -> #transition-layer -> #fx-layer -> #subtitle-layer`。
`actions` 是创作注释，不能证明可见动作；开唱只认转场 50% 揭示时刻；drop 还可由实际输出帧上与零振幅反事实相差至少 1px 的相机 PUNCH 覆盖。锚点只对齐实测强拍。
分段缓存使用心跳锁；核实所有者后才使用 `--force-unlock`。`--cache-max-gb` 清理非活跃的旧缓存（保留当前分块）；`--verify-frames` 复核帧号与同帧 PNG。Windows 替换失败保留临时成片。

## 可信审片与修改单

```sh
versecut preview --project mv --guides --json
versecut review-plan --project mv --input review-plan.v1.json --out impact.json --json
```

打开第一条命令打印的 `previewUrl`；按 Ctrl-C 关闭会话。服务只接受 loopback GET/HEAD，不接收写入。默认显示 authored 分镜；显式 `--aspect` / `--style` 只作对比，不会改变修改单绑定的画幅和指纹。显式 `--beats` 必须可读；未提供且工程没有节拍侧车时摘要为 `null`。请在本地可信工程上运行；若审片期间保存了工程，重启会话再导出。

第二条命令只读校验，不自动改片。`valid`（0）表示分镜、节拍、已核实的原声及可选自定义场景摘要和时间轴均匹配；`stale`（1）意见保留作只读参考；`invalid`（2）检查 `errors`，不要套用。局部修改用 `impact.recommendedClipSpec` 给出的片段本地秒执行 `render --clip START:END`；涉及全片或原声时做全片验证。局部预览不等于全片签收；最终仍须带视频的四门 lint 和有声 review。示例及真实宿主测试说明见 [评测手册](https://github.com/suozi44/versecut/blob/main/evals/live-host-prompts.md)。


## 可选词级对齐：先预检，再确认

只有可靠的行级 LRC/SRT/VTT/JSON 时，直接按句推进分镜即可；不需要安装 ASR，也不按字数平均分配时间。外部候选仅用于升级有证据的行：

```sh
versecut align --audio song.wav --lyrics song.lrc --from words.json --provider whisper --provider-version local-build --out alignment.v1.json --json
versecut align --apply --project mv --input alignment.v1.json --out preflight.json --json
versecut align --apply --project mv --input alignment.v1.json --confirm --json
```

第一步只写 `alignment.v1.json`（`schemaVersion: 1`、`needs-review`）。支持 Whisper 系列词级 JSON、标准 timings JSON（`words[]` 或带时间的 `lines[]`）和增强 LRC；无结束标记的末词不借用下一行的起点。可靠歌词使用**源音频秒**；`--time-base` 描述提供方输入和候选输出的时基（默认 `source-audio-seconds`，也支持 `clip-local-seconds`）。抽取片段时传 `--source-offset SEC --duration SEC`；`audio.durationSec` 是探测到的整段源音频时长，`clipDurationSec` 是片段时长。置信度缺失记 `null`，不默认满分。

预检同时校验实际音频 SHA-256、片段边界、行 ID、原文和起止时间。成功预检**退出 1**，返回 `applied: false, requiresConfirmation: true`；审阅 `upgraded`、`lineLevel` 和候选的 `unresolved[]` 后，才可显式 `--confirm`。确认成功退出 0，其他错误拒绝写入。完整匹配的行写入 `words[]`；部分匹配或仅有行时间的行保留行级（移除这些行的旧词级标记），未出现在候选中的行不动。漏词、越界、倒序和无可靠结束时间都不插值：`unmatched` 的两端为 `null`。确认后先验证整份分镜再原子替换，绝不改动原声。

[本地适配器](audio/alignment/local-adapter.mjs) 仅按调用方明确提供的可信可执行文件和 argv 读取 JSON stdout；核心不发现、不安装、不下载模型。工具失败不回退为成功。离线精度门禁与固定参考时间见[对齐基准](https://github.com/suozi44/versecut/blob/main/evals/alignment/benchmark.v1.json)。


### 剪辑交接、npm 预检与本地 MCP

```sh
versecut export --project mv --format edit-kit --out-dir handoff --clip 0:2 --foley --json
versecut render --project mv --no-subtitles --out clean-with-audio.mp4
```

原生 CDP 渲染默认保留字幕；`--no-subtitles` 只隐藏字幕，`--picture-only` 只去音轨。交接套件同时使用两者，导出 BT.709 H.264、无损干声、可选独立拟音、片段本地时钟的 SRT 和镜头表。拟音仅在显式 `--foley` 且片段内有事件时写入，不制造空轨。目标目录须新建或为空，不覆盖工程。移动后用 `manifest.v1.json` 的相对文件名和 SHA-256 验证完整性。参见[通用剪辑交接](https://github.com/suozi44/versecut/blob/main/docs/nle-handoff.md)。

在源码仓库运行 `npm run verify:npm-pack` 快速预检；追加 `-- --install-check` 则在含空格与中文的临时目录离线安装真实 tarball 并实跑双 bin 和 `doctor --json`。发布需配置 npm Trusted Publisher 以及 GitHub `npm-release` 环境的 required reviewers，工作流不会替维护者设置审批规则。

[薄本地 MCP 适配层](https://github.com/suozi44/versecut/tree/main/adapters/mcp) 位于源码仓库、独立于技能包；无外部依赖，stdio 工具清单取自 CLI 描述符，只允许工作区内校验和受控产物写入。
