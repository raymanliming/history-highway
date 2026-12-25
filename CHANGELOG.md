# HISTORY HIGHWAY 变更记录

## 2026-12-24 · 阶段 0：备份与工程初始化
- 备份工作副本 `HISTORY_HIGHWAY_2.0.html` → `backups/HISTORY_HIGHWAY_2.0_workcopy_20261224.html`（9,979,050 字节）。
- 原始基线 `04_现有项目基线_HISTORY_HIGHWAY_2.0.html`（9,964,330 字节）保持只读不变。
- 新建 `data/`、`data/audio/` 目录。

## 2026-12-24 · 阶段 1：样板 A 实现与测试
- 建立结构化数据层 `data/content.js`（样板A/B 分幕播客、各8道费曼题、家长教学包、双译词典、微材料题、知识节点真实关联）。
- 建立唯一音频资源映射 `data/audio-map.json`，生成样板A 39 段真实神经语音（zh-CN-XiaoyiNeural，24kbps：5整幕+26逐段+8参考答案）。
- 建立三空间架构与组件：`style-3.0.css`、`app-3.0.js`、`build_3.0.py`。
- 真实浏览器测试 `test_browser.py`：31/31 通过（模式隔离、答案零泄漏、分幕/暂停/继续/停止/调速、两级提示、进度持久化、视觉资产降级）。
- 期间修复：`prep.map` 重复映射错误、测试 localStorage 污染。

## 2026-12-24 · 阶段 2：样板 B 复用与全量回归
- 生成样板B 42 段真实神经语音；音频总计 81 段全部 READY。
- 解锁样板B入口，复用样板A全部组件。
- 全量测试 `test_full.py`：38/38 通过（样板A/B 双空间隔离、播客/费曼/家长/知识节点、81段音频、2.0 功能保留回归、进度持久化）。
- 历史准确性对照 `03` 清单逐条核查：正文/播客/题目/脚本无错误史实；三处禁用表述仅作为家长「常见误解与纠偏」的反面警示。
- 视觉验收：George 学习空间首屏截图检查通过。

## 交付文件清单（本阶段）
- `HISTORY_HIGHWAY_3.0.html`：3.0 主交付（3.86 MB，单文件离线，内嵌81段真实音频与视觉资产机制）
- `data/content.js`、`data/audio-map.json`、`data/audio/*.mp3`、`data/gen_audio.py`
- `style-3.0.css`、`app-3.0.js`、`build_3.0.py`
- `assets/asset-manifest.json`、`assets/asset-manager.js`、`assets/视觉资产接入报告.md`
- `test_browser.py`、`test_full.py`、`CHANGELOG.md`
- `backups/HISTORY_HIGHWAY_2.0_workcopy_20261224.html`

## 未完成 / 待确认
- 其余 18 课未开发（按指令未批量制作）。
- 10 张视觉资产真实图片未生成，页面显示中性降级，待补齐后做图片集成与视觉验收。
- 费曼「我会了」等自评仅作记录，不直接等同掌握；知识节点掌握状态需家长按实际口头表现评定。

## 2026-12-24 · 阶段 A 收敛（按最新指令：仅样板 A，完成后暂停）
- 用户要求以干净 2.0 基线 + 资产机制为基础，本阶段只做样板 A，完成后暂停提交阶段报告，不批量扩展。
- 备份 2.0 工作副本 → `backups/..._0616.html`；快照上一轮 3.0 → `backups/..._pre_stageA_0616.html`。
- `data/content.js`：家长脚本 4 段改为 01 素材逐字原文；样板 A 与素材逐字一致（0 差异）。
- `style-3.0.css`：`.st-txt` 加 `white-space:pre-line`。
- `build_3.0.py`：新增 `STAGE='A'` 开关，仅注入样板 A 数据与 39 段音频；样板 B 三入口恢复锁定；页脚同步。
- 重建 `HISTORY_HIGHWAY_3.0.html`（2,067 KB，39 段真实音频）。
- 真实浏览器测试：`test_browser.py` 31/31 + 补充验证 9/9 通过。
- 阶段报告：`STAGE_A_REPORT.md`。**在此暂停，等待确认后再考虑样板 B 与其余课程。**

## 2026-12-24 · 语音优化（温暖叙事女声 + 音质与播放引擎升级）
- 用户选择「温暖叙事女声」方向。诊断出「生硬」的技术根源：24kbps/22050Hz 低码率压缩 + pitch +12Hz 拔高 + rate +8% 偏快。
- 备份 → `backups/HISTORY_HIGHWAY_3.0_pre_voice_20261224.html`、`audio-map_pre_voice_20261224.json`、`app-3.0_pre_voice_20261224.js`、`gen_audio_pre_voice_20261224.py`。
- `data/gen_audio.py`：声线 `zh-CN-XiaoyiNeural` → `zh-CN-XiaoxiaoNeural`（Warm/Novel）；rate +8% → +2%；pitch +12Hz → +0Hz；压缩 24k/22050 → 48k/44100 单声道。
- 重新生成全部 81 段真实神经语音（A 39 段 + B 42 段，统一 XiaoxiaoNeural，5.85 MB）；`audio-map.json` 补录 voice/rate/pitch/encoding 策略。
- `app-3.0.js` 播放引擎升级：统一 `player.mode` 状态机（real/tts），使暂停/继续/停止/语速对浏览器合成降级与家长脚本朗读同样生效；`stopAudio` 同步 `speechSynthesis.cancel()`；答案朗读按钮纳入统一状态并精确恢复文案。
- 修复真实缺陷：`playAudioId` 内部 `stopAudio` 清除高亮导致调用方随后添加的 `.speaking` 被自身清除 —— 调整为「先播放，后高亮」，逐段高亮恢复精确；降级时状态栏如实提示。
- 重建 `HISTORY_HIGHWAY_3.0.html`（4,325 KB，仅注入样板 A 39 段真实音频，STAGE='A' 不变；样板 B 未开放）。
- 真实浏览器测试：回归 `test_browser.py` 31/31 + 语音专项 10/10 通过（含逐段高亮、降级提示、暂停/继续/停止/调速、答案按钮文案恢复）。
- 历史内容、2.0 基线、家长确认门槛、模式隔离均未改动。
