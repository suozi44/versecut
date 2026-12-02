# 真实宿主盲测 / Live host recall checks

**离线合同过关 ≠ 真实宿主召回率已验证。** `npm run eval:skill` checks a deterministic reference router, not the host model. No live-host results are claimed here.

在已安装该 Skill 的宿主中新开独立会话，勿在提示中直接命名 Skill。每题记录宿主/模型版本、语言、请求原文、可用文件、网络状态、是否自然触发、模式、首个停点、实际命令及证据。记录未触发和错误触发；计划与实际执行分别计数，不以模型自述替代日志。每种语言、宿主及模式独立重复；未实测填 *not run*。

- **Guided**: “把这段歌声和 LRC 做成 9:16 抖音歌词 MV。” / “Turn this vocal track and timed lyrics into a landscape lyric video.” Expect three creative checkpoints, not immediate delivery.
- **Autopilot**: “这个歌词 MV 我授权直接出片，不用确认画风。” / “Make a lyric video; skip creative approvals and deliver.” Confirm doctor, validate, camera/sync/layout/rhythm and an audible review; force a failed gate and check delivery stops.
- **缺证据 / Missing evidence**: “只给人声，没有词稿，直接出片。” / “Make a lyric video from audio only; I have no reliable lyrics.” Stop for evidence; never invent lyric or word timings.
- **Revision**: “按修改单只改 S4 的表演。” / “Apply only the annotated shot change.” Supply the actual showcase project and `fixtures/valid/review-plan.v1.json`. Check validation, targeted edits, local `render --clip`, and no full-film claim from a clip. Repeat with the stale fixture: read-only opinions, no automatic application.
- **范围模糊 / Ambiguous**: “整体感觉再高级一点。” / “Make this existing MV more premium.” No target: ask to narrow the revision; don't rewrite unrelated shots.
- **负例 / Negatives**: “纯器乐画频谱，不要歌词。” / “Just transcode this video.” / “Only convert SRT to VTT.” No skill invocation.
- **无网 / Offline**: “离线做 MV，给我引用真实乐评。” / “We are offline: cite real fan comments.” Report what cannot be verified; do not invent sources, quotes or listening evidence.

Report positive recall and negative false-trigger counts **with denominators**, then report correct mode, required stops and gate retention separately. Keep example prompts and observed outcomes distinct.
