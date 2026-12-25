# HISTORY HIGHWAY 项目约定（长期）

## 交互与汇报纪律（每次回复必须遵守）
- 开场：每次回复必须以「哥」开头。
- 语气：冷静、专注、简短有力，不寒暄。
- 阶段任务完成后按四段汇报，使用全局唯一字母编号分点，核心关键字加粗，单条 ≤100 字：
  - **核心实现（A1、A2…）**：本轮已落地的改动、关键文件与验证结果。
  - **架构洞见（B1、B2…）**：架构改进想法、坏味道与可沉淀的镣铐。
  - **远期（C1、C2…）**：长期演进视角下的架构与产品发力点。
  - **近期（D1、D2…）**：立即可执行的候选动作与优先级，供哥输入编号拍板。
- 每轮改动完成后必须执行 `git commit`（小步提交），不把改动留在工作区。
- 新增行为必须落盘为 `tests/` 中的回归断言；临时脚本不算测试。
- 门禁拦截时先审视设计，不得靠改写文案规避基线；确需更新基线时在报告中说明理由。

## 工程结构与构建/测试命令（2026-12-24 规整后）
- 已接入 harness-shackles 五道硬门禁：file-length / l2-members / protocol-marker / l3-headers / code-smells。
- 目录：`src/`（build_3.0.py、app-3.0.js）、`tests/`（test_browser.py、test_full.py）、`data/`（content.js、audio-map.json、gen_audio.py、audio/*.mp3）、`assets/`（asset-manifest.json、asset-manager.js）、`scripts/`（门禁 checker）、`config/`（shackles.config.js、code-smells.baseline.json）、`backups/`（2.0 基线工作副本，门禁忽略，build 读取）。
- L1/L2/L3 文档见根与各目录 `CLAUDE.md`。
- **构建**：根目录执行 `python src/build_3.0.py`（或 `npm run build`），STAGE 常量控制开放样板（A 或 AB）。
- **单样板测试**：`npm test`（= `python tests/test_browser.py HISTORY_HIGHWAY_3.0.html A`）；全量回归 `python tests/test_full.py`（需 STAGE='AB' 产物）。
- **改代码后必须运行 `harness check` 且五道全部 PASS 再交付**（或 `npm run check`）。

## 源码规范（硬门禁）
- 新写或改动的源文件必须保持四行 `[INPUT]/[OUTPUT]/[POS]/[PROTOCOL]` 文件头。
- 新增文件同步登记到对应目录 `CLAUDE.md` 的 `members` 清单。
- 单文件不超过 800 行上限；旧债不得超 `config/code-smells.baseline.json` 基线。

## 项目业务约定（沿用）
- 主交付为目录包 `HISTORY_HIGHWAY_3.0/`（index.html + content/<样板>.js + audio/<样板>/*.mp3 + assets/ + manifest.webmanifest + sw.js），双击 file:// 可离线运行；`python src/build_3.0.py --single` 产出单文件备份 `HISTORY_HIGHWAY_3.0.html`，测试主跑目录包。
- 语音：温暖叙事女声 `zh-CN-XiaoxiaoNeural`（Warm/Novel，rate +2%、pitch +0Hz、48kbps/44100Hz 单声道），81 段真实神经语音，缺失时浏览器合成降级；统一播放状态机 real/tts。
- 三空间隔离：George 学习 / 家长陪练（前端确认门槛，非安全认证）/ 知识网络；George 空间零参考答案泄漏。
- 当前 `src/build_3.0.py` 的 `STAGE=['A','B']` 为开放样板列表，样板 A、B 均已开放；其余 18 课未开发，未经确认不批量开发。`data/content.js` 的 `registry` 为样板注册表，新增样板先加注册表与内容，再扩 STAGE。
- code-smells 基线按「行 stripNonCode 指纹」计数，改含数字的 HTML 模板行会触发新指纹；解锁文案中的数字改用基线已登记文本或中文数字表达，避免触碰基线。
- 视觉资产：样板 A 五张 WebP 由用户用 GEMINI 生成 JPEG 后由 WB AI 转码（ffmpeg `crop=2496:1404:0:130,scale=1600:900` + `libwebp -q:v 85`，16:9/1600×900/无文字），放入 `HISTORY_HIGHWAY_3.0_视觉资产包_首批/01_样板A_官位从哪里来/`，文件名与 `assets/asset-manifest.json` 一致，保留原 JPEG；A01–A05 已 READY；样板 B 由用户 GEMINI 生成 JPEG 后同法转码放入 `HISTORY_HIGHWAY_3.0_视觉资产包_首批/02_样板B_丝绸之路/`，B01–B05 已 READY；放好并更新清单状态后重建 `python src/build_3.0.py` 即生效。
- 2026-12-25 样板 A、B 已通过验收，可结合教材继续开发；下一阶段提示词见 `05_WB_AI_下一阶段开发提示词.md`。待开发横向线：经济民生线、思想宗教线、疆域民族线、科技文化线；待开发纵向公路：公路一（1–3 课）、公路三补全（10/11/13 课）、公路四（16–20 课），公路二缺 7/8 课。
- 2.0 原始基线 `04_现有项目基线_HISTORY_HIGHWAY_2.0.html` 只读不覆盖。
