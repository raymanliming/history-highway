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

## 2026-12-24 · 样板A 视觉资产转 WebP 并接入
- 用户用 GEMINI 生成的 5 张 JPEG 放入 `HISTORY_HIGHWAY_3.0_视觉资产包_首批/01_样板A_官位从哪里来/`（2496×1664，3:2）。
- 内容审核（缩略图逐张核验）：5 张均无文字/数字/水印/伪汉字，服饰器物符合西周/春秋战国/秦代，绘本风格统一，无血腥/Q版；A05 左右对照中间有细竖线，作可选配图不影响使用。
- 转码：ffmpeg `crop=2496:1404:0:130,scale=1600:900` + `libwebp -q:v 85`，输出 5 张 16:9 WebP（208–336 KB），保留原 JPEG 源文件。
- `assets/asset-manifest.json`：A01–A05 status 由 MISSING_ASSET 改为 READY；B01–B05 仍 MISSING_ASSET。
- `python src/build_3.0.py` 重建 `HISTORY_HIGHWAY_3.0.html`（4326 KB），内嵌清单同步为 READY。
- 测试断言从「降级态」更新为「全插槽 READY + 真实 img 无破图」：`tests/test_browser.py` 32/32、`harness check` 五道全 PASS；真实 Chrome 渲染截图确认图廊 5 张图片正常显示、无破图、排版整齐。
- 未改源码逻辑，未开放样板 B 与其余 18 课；遵循门禁：新增/改动保持四行头、登记 members、不超 800 行与旧债基线。

## 2026-12-24 · 字号调节补齐调小按钮
- 原字号为单按钮循环（A→A+→A++→A），无独立调小。改为按钮组「A− / 当前档位标签 / A+」：新增 `fontMinusBtn` 与 `fontLabel`，`fontBtn` 保留作 A+ 兼容既有测试。
- `src/build_3.0.py`：TOOLS_JS 改为独立增减并同步 `--fs`、档位标签、两端 disabled 态，边界不越界；`style-3.0.css` 增 `.fs-ctrl`/`.fs-label`/`.tbtn:disabled` 样式。
- `python src/build_3.0.py` 重建（4327 KB）。验证：`harness check` 五道全 PASS、`npm test` 32/32、字号专项真实浏览器 6/6（初始 A 且 A− 禁用、A+ 到 1.15/A++1.3 并禁用、A− 逐级回落不越界）。

## 2026-12-25 · 样板 B「丝绸之路」开放
- 用户确认「现在开始做样板B」。备份 STAGE='A' 产物 → `backups/HISTORY_HIGHWAY_3.0_pre_stageB_20261224.html`（4,432,743 字节）。
- `src/build_3.0.py`：`STAGE='A'` → `'AB'`；解锁 George / 家长 / 知识网络三处样板 B 入口（移除 `locked` 与「下一阶段开放」锁标），页脚同步为「样板 A、B（其余课程未开放）」。
- `src/app-3.0.js`：家长空间课前预习标题改为通用的「核心时间线与要点」（兼顾 A/B），更新初始渲染注释；样板 B 的播客/费曼/创造实验/双译/微材料/知识节点均已数据驱动就绪，未改业务逻辑。
- `tests/test_browser.py`：音频断言改为「全部 READY 且非空」，兼容 AB 产物（81 段）。
- 重建 `HISTORY_HIGHWAY_3.0.html`（8,107 KB，内嵌 81 段真实神经语音，A39+B42；div 189/189 平衡）。
- 验证：`harness check` 五道全 PASS、`python tests/test_full.py` 39/39、`npm test` 36/36；真实浏览器 DOM 核对三空间 B 入口全解锁、零锁标；样板 B George 空间截图排版正常、5 个图廊插槽中性降级无破图。
- 样板 B 内容与 `02_样板B_丝绸之路_播客费曼家长包.md` 逐字一致（5 幕播客、8 道费曼题、家长脚本、3 个知识节点 K_B12→K_B14→K_B15）；42 段音频沿用温暖叙事女声 XiaoxiaoNeural。
- 边界：B01–B05 视觉资产仍 `MISSING_ASSET`（中性降级），待用户用 GEMINI 生成 JPEG 后转 WebP 接入；其余 18 课未开发。阶段报告：`STAGE_B_REPORT.md`。

## 2026-12-25 · 样板 B 视觉资产接入（4 张 READY，B04 合规拦截）
- 用户用 GEMINI 生成 5 张 JPEG（2496×1664, 3:2）放入 `02_样板B_丝绸之路/`；逐张缩略图内容审核。
- B01/B02/B03/B05 合格（无文字/数字/水印/Logo，西汉使团/张骞跋涉/绿洲双向交换/多向交流，绘本风格统一）。
- **B04 路线底图合规拦截**：放大核查发现含现代国界线（里海东岸、阿拉伯半岛、中亚各国笔直边界），与「不画国界/现代国界」规范冲突，且 AI 生成国界不符合国家标准地图要求；保持 `MISSING_ASSET`，清单加 note 说明，待重新生成纯地形与克制路线底图。
- 转码 4 张：ffmpeg `crop=2496:1404:0:130,scale=1600:900` + `libwebp -q:v 85` → 16:9 / 1600×900 WebP（270–409 KB），保留原 JPEG。
- `assets/asset-manifest.json`：B01/B02/B03/B05 → READY；B04 保持 MISSING_ASSET + note。
- `tests/test_full.py`：样板 B 断言更新为「除路线底图外 READY + 路线底图降级无破图」，不新增裸数字指纹。
- 重建 `HISTORY_HIGHWAY_3.0.html`（8107 KB）。验证：`harness check` 五道全 PASS、`test_full.py` 40/40、真实浏览器图廊截图 4 张清晰无破图 + B04 中性降级卡片排版正常。

## 2026-12-25 · 修复三空间样板不同步
- 用户反馈：在 George 空间选丝绸之路后，家长陪练与知识网络空间仍停在样板 A（内容未同步）。真实浏览器诊断确认根因：`switchSpace` 不重渲染、各空间初始固定 A、`bindSamplePicker` 只渲染当前空间且不同步其它空间 active。
- `src/app-3.0.js`：引入 `curSample()`（state.sample 为唯一真相源）、`syncPickers()`、`renderSpace()`；选样板时同步三空间入口高亮与内容，切空间/解锁/刷新均按当前样板渲染；初始渲染以持久化 state.sample 为准。
- `tests/test_full.py`：新增 5 条回归断言（选 B 三空间同步高亮、家长同步丝绸之路、知识网络同步丝绸之路、刷新后保持 B、切回 A 三空间同步回 A）。
- 重建 `HISTORY_HIGHWAY_3.0.html`（8108 KB）。验证：`harness check` 五道全 PASS、`test_full.py` 45/45、`npm test` 36/36；修复前后真实浏览器路径对比通过。

## 2026-12-25 · B04 重做版接入，样板 B 图廊 5/5 READY
- 用户按提示词重做 `B04_silk_road_route_base.jpeg`（2496×1664, 3:2）；放大审核：细线为蜿蜒河流/水系，无现代国界、无文字/地名/数字/水印，橙色虚线为克制路线轨迹，绘本风格与前 4 张统一，合规通过。
- 转码 16:9 WebP（238 KB，保留原 JPEG）；`assets/asset-manifest.json` B04 → READY 并移除拦截 note。
- `tests/test_full.py`：样板 B 断言恢复为「全部 READY + 无破图」。
- 重建 `HISTORY_HIGHWAY_3.0.html`（8107 KB）。验证：`harness check` 五道全 PASS、`test_full.py` 45/45、真实浏览器图廊截图 5 张全显示（B04 带「示意图」角标）无破图。样板 A、B 共 10 张视觉资产全部 READY。

## 2026-12-25 · 修复浅色空间样板选择卡「只显示一个」
- 用户反馈家长陪练/知识网络空间的样板选择区只看得见一个模板。诊断：DOM 中 A、B 两按钮均存在，但 `.pick` 默认白字+半透明白底是为 George 深棕 `today-card` 设计的；放到浅色卡片（`rgb(255,253,248)`）后，未选中按钮白字融进白底而不可见。非刻意设置，属样式可见性缺陷。
- `style-3.0.css`：新增 `.sample-pick.light` 浅色主题（未选中浅米底深字带边框、选中赭红底白字）；`src/build_3.0.py` 给 `parentPick`、`networkPick` 加 `light` 类，George 深色卡保持原样。
- `tests/test_full.py`：新增 2 条断言（浅色主题启用、未选中非白字）。
- 重建 `HISTORY_HIGHWAY_3.0.html`（8108 KB）。验证：`harness check` 五道全 PASS、`test_full.py` 47/47、`npm test` 36/36；稳态截图确认两卡均清晰可见、对比鲜明。

## 2026-12-25 · 样板 C 视觉资产接入，5/5 全部 READY
- 用户生成 5 张 JPEG 至 `03_样板C_饭碗怎么变多/`；WB AI 逐张审核：无文字、数字、水印、Logo，无现代国界，服饰器物符合原始农业、春秋铁犁牛耕、汉初、东晋南朝与江南水乡，绘本风格统一。
- 转码 16:9 1600×900 WebP（476–605KB），保留原 JPEG；`assets/asset-manifest.json` C01–C05 → READY，清单路径指向 WebP。
- 重建目录包与单文件备份；全量 68/68、`npm test` 36/36、五道门禁全 PASS。至此 A、B、C 共 15 张视觉资产全部 READY。

## 2026-12-25 · 样板 G「大一统帝国迭代」开放
- 原创素材包写入 `data/content.js` 与 `data/registry.js`，课次链第 9→10→11→12→13 课，补齐第 10、13 课，直接对接试卷第 18(3) 题「对秦朝历史认识的补充与深化」。
- 生成 44 段真实神经语音（统一 XiaoxiaoNeural），音频总计 173 段；`STAGE` 扩展为 A/B/C/G。
- 目录包主交付 `index.html` 106KB，音频外置按需加载；单文件备份 22,060KB。
- 全量回归 83/83（新增 G 套件与 5 节点断言）、单样板 36/36、五道门禁全 PASS。G01–G05 视觉资产待哥用 GEMINI 生成后接入。

## 2026-12-25 · 样板 D「思想宗教线」开放
- 原创素材包写入 `data/content.js` 与 `data/registry.js`，课次链第 7→12→15→20 课，补齐第 7、20 课；与样板 G/B 共享 K_L12、K_L15 节点。
- 生成 39 段真实神经语音，音频总计 212 段；`STAGE` 扩展为 A/B/C/D/G，当前开放样板覆盖 13/20 课。
- 目录包主交付 `index.html` 111KB；单文件备份 29,145KB（备份体积继续膨胀，日常用目录包）。
- 全量回归 98/98、单样板 36/36、五道门禁全 PASS。D01–D05 视觉资产待哥生成后接入。

## 2026-12-25 · 样板 E「疆域民族线」开放
- 原创素材包写入 `data/content.js` 与 `data/registry.js`，课次链第 16→17→18(交叉)→19 课，补齐第 16、17、19 课；支持链级 `edgeLabels` 处理南北并立非线性关系。
- 生成 37 段真实神经语音，音频总计 249 段；`STAGE` 扩展为 A/B/C/D/E/G，当前开放样板覆盖 16/20 课。
- 目录包 `index.html` 116KB，单文件备份 37,975KB（不再建议日常分发单文件）；全量回归 113/113、单样板 36/36、五道门禁全 PASS。

## 2026-12-25 · 样板 F「科技文化线」与样板 H「生存升级公路」开放（20/20 课全覆盖）
- 样板 F 课次链第 8→15→20 课，按 2024 版教材校准第 8 课为《先秦时期的科技与文化》（天文历法医学、甲骨文与青铜器/金文/三星堆、《诗经》与楚辞），都江堰归第 6 课不混入第 8 课；新增节点 `K_L08`，复用 `K_L15`、`K_L20` 并补跨链 `prev`。
- 样板 H 课次链第 1→2→3 课，按 2024 版校准《远古时期的人类活动》（元谋、蓝田、郧县、北京、山顶洞人）与《中华文明的起源与形成》（良渚、陶寺、私有制/阶级/国家、炎黄联盟与禅让）；新增 `K_L01`、`K_L03`，`K_L02.prev` 补 `K_L01`，`K_L04.prev` 补 `K_L03`。至此 `K_L01`—`K_L20` 20 课节点全齐。
- 修复目录包外置音频 `src` 路径漏掉样板子目录的缺陷（原写 `audio/<aid>.mp3` 导致真实音频 404 并静默降级 TTS，现改为 `./audio/<sample>/<aid>.mp3`），并在全量测试新增真实 `<audio>` 元数据解码断言。
- 修复 `sw.js` 预缓存列表引用不存在文件导致 PWA 安装失败的问题（按开放样板动态生成 `./content/<样板>.js`）；知识网络 bootstrap 保留一跳 prev/next 邻居节点，避免跨链详情显示裸 ID。
- `gen_audio.py` 升级适配 `edge-tts 7.4.2`（旧版 7.2.7 握手被微软返回 403），加入 4 路限流与 3 次自动重试。
- F01–F05、H01–H05 视觉资产占位 `MISSING_ASSET` 与提示词目录已建；`code-smells.baseline.json` 因新增样板数映射与 Python 限流/重试常量重新生成基线。

## 2026-12-25 · 修复目录包首页样板卡重复堆叠（72 张 → 8 张）
- 根因：`build_dir` 为每个 `content/<样板>.js` 都内嵌了全量 `registry.js` 并把 `window.HH_REGISTRY`（8 项）与自身注册项各 `concat` 一次，8 个分包叠加导致 `D.registry` 含 72 项（每样板重复 9 次，9 张 A 卡同亮白色）；bootstrap 未去重。全量测试原先只用 `querySelector` 点首卡、节点又按对象键覆盖，未暴露此问题。
- 修复：`content/<样板>.js` 只注入本样板 1 条注册项、本样板正文与「链上 + 一跳 prev/next 邻居」节点闭包，不再内嵌 `registry.js` 全量表；单文件 `build_content_script` 同步采用一跳邻居闭包；`BOOTSTRAP_JS` 增加 `seen` 按 `r.id` 去重兜底。
- 镣铐加固：`test_full.py` 新增注册表 ID 无重复、三个空间选择卡数量等于注册表长度且无重复、每个选择器仅一张 `.pick.active` 共 5 条断言。全量 151/151、单文件 36/36、五道门禁全 PASS（未改 code-smells 基线）。

## 2026-12-25 · 家长陪练空间改为真正的 PIN 密码锁
- 修复门槛失效 bug：`#gateContent` 内联 `style="display:contents"` 覆盖了 `.gate-content{display:none}`，导致未确认时家长答案内容直接展示在门槛下方；改为无内联样式、解锁后加 `.unlocked{display:contents}`。
- 首次使用由家长自设 4–8 位数字 PIN（两次确认），不留通用默认密码；`localStorage` 仅存带随机盐的哈希（`hh3_parent_auth_v1`），不存明文。
- 解锁态仅存 `sessionStorage`（`hh3_parent_unlocked_v1`）：同标签页刷新保持解锁，关闭标签页/浏览器自动重新锁定；点「锁定陪练空间」立即锁并清空 `#parentSample` 的答案 DOM。
- 连续 5 次输错暂停 30 秒；解锁后支持「修改密码」（需验当前密码）；门槛启用深色 `gate-card` 高对比样式。
- 测试加固并提升稳定性：`test_full.py` 新增首次设密码、密码不一致拒绝、哈希不含明文、错误密码拒绝、锁定清空 DOM 等断言；两份测试将 `Page.reload` 后固定 sleep 改为 `wait_ready` 轮询目标元素就绪，避免 64MB 单文件解析慢导致偶发误报。
- 按规则执行 `npm run baseline` 更新 `code-smells.baseline.json`：仅新增两份测试 `wait_ready` 轮询超时常量（`timeout=15.0`、`sleep(0.2)`），无绕过违规；全量 161/161、单文件 40/40、五道门禁全 PASS。

## 2026-12-25 · 阅读友好模式与段落聚光灯（阅读障碍 + 专注力支持）
- 阅读友好模式：顶栏新增「阅读友好」开关（`#readBtn`），开启后 `body.read-mode` 加大播客段落/费曼题干/提示/知识节点/词典的字号、行距（2.3）与字距，限制每行约 34 字，段落加暖色底；偏好写入 `localStorage` 键 `hh3_read_mode_v1`，刷新保持。
- 段落聚光灯：朗读某段时给所在 `.act-text` 加 `spot-on`，其余段落淡至 0.3、当前段放大高亮并 `scrollIntoView` 居中；尊重 `prefers-reduced-motion`。播客条新增「聚光灯：开/关」按钮（偏好键 `hh3_spot_v1`，默认开），停止播放清除高亮。
- 只听模式：原「隐藏文字」升级为仅显示当前朗读段的大字卡片（1.22em 暖底），未播放时显示引导文案；按钮文案统一为「只听模式」/「显示文字」。
- 测试加固：`test_full.py` 新增 10 条、`test_browser.py` 新增 5 条断言覆盖开关存在、生效、持久化、清除与只听模式切换；全量 171/171、单文件 46/46、五道门禁全 PASS（未改 code-smells 基线）。

## 2026-12-25 · 继续上次学习 + 生僻字拼音注音 + 前端模块拆分（D1/D2/D3）
- **D3 模块拆分**：`app-3.0.js` 从 750 行拆为 6 个 IIFE 模块（核心 / 家长 PIN / George / 家长 / 知识网络 / 启动），通过 `window.HH3` 命名空间协作，`build_3.0.py` 按 `APP_FILES` 顺序拼接；`parseInt` 进制 `10` 改为命名常量 `RADIX_DEC`，`npm run baseline` 仅删除 5 条失效旧基线，无新增违规。
- **D1 继续上次学习**：`state.last = {sample, act, par}` 随 `hh3_state_v1` 持久化，切幕/点段落/连播自动记录；今日探索卡显示「继续上次学习 · 样板 · 幕 · 段」按钮，点击切回原样板、激活原幕、滚动定位并虚线高亮上次段落；跨样板切换后入口仍指向上次位置。
- **D2 生僻字拼音注音**：新增 `data/pinyin-map.json`（133 条历史专名与生僻字，带声调拼音，pypinyin 生成并人工校正 锺繇 yóu、干栏 gān），构建注入 `window.HH_DATA.pinyin`；George 空间标题、播客段落、费曼题干与提示、双译、微材料题、实验文本以 `<ruby>` 注音，点击或回车朗读该词；注音不进入家长与知识网络空间。
- 测试加固：`test_full.py` 新增 11 条、`test_browser.py` 新增 5 条断言覆盖 HH3 命名空间、注音注入与读音、ruby 仅 George 空间、点击朗读状态、继续上次学习记录/跨样板返回/段落高亮/刷新保留；全量 182/182、单文件 51/51、五道门禁全 PASS。

## 2026-12-26 · 阅读尺 + 单步闯关 + 休息提醒（D2/D3/D4）
- **阅读尺**：播客播放条新增「阅读尺：开/关」（偏好键 `hh3_ruler_v1`，默认关）；开启后按 `Range.getClientRects()` 切分段落视觉行，暖色横带定位当前行、其余段落淡化；点任意行或用「▲ 上一行 / ▼ 下一行」移动，点击段落朗读或分幕连播时横带自动对齐到朗读段落首行。
- **单步闯关**：播放条新增「单步闯关」；进入后隐藏分幕标签与全部段落，一次只显示当前幕的一段（大字暖底、保留 ruby 注音），按钮为「▶ 听这一步 / 下一步 → / 退出闯关」；最后一步点「✓ 本幕完成」显示庆祝并可进入下一幕或再闯一次；进入时从上次段落续接。
- **休息提醒**：核心层新增 `H.rest` 与底部浮层 `#restBanner`；累计可见学习时长满 20 分钟弹出提醒，可选「休息 5 分钟」或「我还不累，继续学习」；休息倒计时结束弹出「休息结束，欢迎回来！」；切走标签页的时间不计入，提醒显示期间暂停累计。
- 测试加固：`test_full.py` 新增 20 条、`test_browser.py` 新增 7 条断言覆盖阅读尺开关/换行/跟随朗读/刷新保留、单步闯关逐步推进/本幕完成/退出恢复、休息提醒三态流转与重置；全量 202/202、单文件 58/58、五道门禁全 PASS。


## 2026-12-26 · 视觉资产包样板目录对齐（01—08 ↔ A—H）
- 资产包目录编号改为与样板字母顺序严格对应：01_样板A_官位从哪里来、02_样板B_丝绸之路、03_样板C_饭碗怎么变多、04_样板D_思想宗教线、05_样板E_疆域民族线、06_样板F_科技文化线、07_样板G_大一统帝国迭代、08_样板H_生存升级公路；新建缺失的 04D / 05E / 07G 目录。
- 非样板项统一改为 `00_` 前缀：`00_UI与通用素材/`、`00_交付规范/`、`00_视觉风格指南.md`、`00_ASSET_MANIFEST.md`、`00_WB_AI_启动执行指令.md`；同级提示词 md 全部重命名为与目录同名的 `NN_样板X_名称_图片生成提示词.md`。
- `assets/asset-manifest.json` 同步更新 D/E/F/G 的 `directory` 与 `relative_path`；修正 C01—C05 `target_filename` 与提示词「建议文件名」为实际被读取的 `.webp`（原 `.jpeg` 不一致导致字段指向未加载文件）。
- 文档同步：`00_ASSET_MANIFEST.md` 重写为 40 条完整清单镜像并标注目录对应关系；8 个样板目录均含列明目标文件名的 `README_素材放置说明.txt`；D/E/F/G 提示词补原图命名行；C/D/E/F/G 提示词、WB 指令/总提示词、08/09/10/12 内容包中的旧目录路径与旧公司 `E:\01_Projects` 绝对路径全部改为本项目相对新路径（未跟踪的 `11_带回家_...md` 未改动）。
- 测试加固：`test_full.py` 新增 4 条静态断言（目录编号与样板字母顺序对应且目录存在、`relative_path` 拼接一致、`READY` 与目标文件存在一致、每样板有提示词与 README）；全量 206/206、单文件 58/58、五道门禁全 PASS。

## 2026-12-26 · 备份包命名去「带回家」+ 打包脚本入库（D1/D2）
- 备份包改名以免误认是公司带回家的旧包：`HISTORY_HIGHWAY_项目完整备份_<日期>.zip`（含 .git 与大 HTML）与 `HISTORY_HIGHWAY_项目轻量备份_不含git_<日期>.zip`（不含 .git 与大 HTML）；F 盘 20261226 两份已同步改名。
- 新增 `scripts/pack_home.py` 与 `npm run pack`：刷新根目录资产包文档 zip → 生成完整/轻量备份 → 拷贝到 `--dest`（默认 F 盘根目录），`--date` 指定日期，`--no-copy` 只打包；排除规则与既有手工包一致（不带 11 号 md、不带旧备份 zip、轻量包去 .git/.github 与大 HTML）。
- 验证：`python scripts/pack_home.py` 完整备份 1759 项、轻量备份 825 项，拷到 F 盘大小一致；五道门禁全 PASS。

## 2026-12-26 · 手机适配 + PWA 图标 + Pages 部署工作流（D1/D2）
- **手机端样式**：`style-3.0.css` 追加 `@media(max-width:640px)` 断点：吸顶顶栏从约 145px 压缩到 95px（隐藏副标题、工具按钮单行五键铺满、触控高度 ≥38px）；页边距收窄为 12px；样板选择卡整行全宽；播放条按钮、单步闯关、提示/自评、休息提醒按钮触控高度 40–44px；家长 PIN 输入框整行宽、字号 16px 防 iOS 缩放；逐分钟脚本时间与正文竖排；知识网络节点与详情卡片自适应宽度；休息提醒浮层贴底左右 12px。
- **PWA 图标**：`assets/pwa/` 新增 `icon-192.png`、`icon-512.png`、`icon-maskable-512.png`（暖赭底 + 奶油公路 + 金色太阳 + HH 字标，PIL 生成）；`build_3.0.py` 复制到目录包 `icons/`，`manifest.webmanifest` 声明 any 与 maskable 图标，页面头部加 `theme-color`、`rel="icon"`、`apple-touch-icon`；`sw.js` 缓存版本升为 `hh3-v3` 并预缓存三枚图标。
- **GitHub Pages 工作流**：新增 `.github/workflows/pages.yml`，push main 或手动触发时 setup-python 3.12 → `python src/build_3.0.py` → `upload-pages-artifact` 发布 `HISTORY_HIGHWAY_3.0/` → `deploy-pages`；仓库尚未关联远程，待选定 GitHub 账号后推送并在 Settings → Pages 选择 GitHub Actions 即可上线。
- 测试加固：`test_full.py` 新增 14 条断言（manifest 图标声明与 PNG 尺寸一致、页面图标与主题色声明、sw.js 预缓存图标、手机视口无横向溢出、顶栏高度、工具按钮单行与触控高度、播放条与单步闯关触控高度、家长 PIN 输入框、知识网络溢出、休息提醒浮层不出屏）；全量 220/220、单文件 58/58、五道门禁全 PASS。

## 2026-12-26 · 网站「使用说明」栏目
- **栏目内容**：顶栏新增「使用说明」（data-space="guide"）静态栏目，含三大板块：开发设计思路（听懂故事→自己讲清→连接因果→写下要点的学习链，听读优先、先理解不直给答案、三空间边界、离线可追溯）、孩子使用五步（选样板、听故事、做实验、自己讲、看连接 + 二十分钟休息提醒说明）、家长使用五步（首次设四到八位 PIN、按脚本陪练、守住三条红线、五级掌握评定、手机添加到主屏幕与离线与 PIN 边界说明）。
- **样式与切换**：`style-3.0.css` 新增 `.guide-*` 卡片、链条与提示样式及手机单列适配；`app-3.0.js` 的 `switchSpace` 对 `guide` 仅切换显示不重渲染。
- 测试加固：`test_browser.py` 与 `test_full.py` 共新增 4 条断言（入口数量、栏目激活含三板块、零参考答案、切回 George、手机端无横向溢出）；全量 221/221、单文件 61/61。

## 2026-12-27 · 修复旧手机看不到新栏目（Service Worker 缓存策略）
- **根因**：`sw.js` 对全部请求走缓存优先且缓存名固定 `hh3-v3`，sw.js 本身未变时旧设备一直返回旧 `index.html`，新增的「使用说明」栏目不可见。
- **修复**：缓存版本升为 `hh3-v4`（activate 时删除旧缓存）；页面导航改为网络优先（`cache: 'no-cache'` 强制回源，离线回退缓存 `index.html`）；其余同源静态资源缓存优先并后台更新；注册 SW 用 `updateViaCache: 'none'` 并监听 `controllerchange`，新版本接管后自动刷新一次。
- 测试加固：`test_full.py` 新增 2 条断言（sw.js 版本与导航网络优先、注册禁用 HTTP 缓存与接管刷新）；全量 223/223、五道门禁全 PASS。

## 2026-12-27 · 样板D（思想宗教线）视觉资产接入
- 原图 D01—D05.jpeg（2496×1664）居中裁切为 16:9、缩放至 1600×900、WebP 质量 88，输出为清单读取的 `d01.webp`—`d05.webp`（与样板 C 规格一致）；原图保留备查。
- 内容核对：D01 稷下学宫诸子论辩、D02 汉代太学讲堂、D03 丝路驼队与僧人携经、D04 洛阳白马寺早期寺院、D05 云冈龙门石窟佛像与工匠，五张均与清单用途一致。
- `assets/asset-manifest.json` D01—D05 状态改为 READY；`00_ASSET_MANIFEST.md` 与 04 目录 README 同步为 READY；`test_full.py` 阶段预期改为 A/B/C/D 全 READY、E/F/G/H 待生成。
- 验证：全量 223/223、单文件 61/61、五道门禁全 PASS；目录包 assets/04_样板D_思想宗教线/ 已含五张 webp。

## 2026-12-27 · 样板E（疆域民族线）视觉资产接入
- 原图 E01—E05.jpeg（2496×1664）居中裁切为 16:9、缩放至 1600×900、WebP 质量 88，输出为清单读取的 `e01.webp`—`e05.webp`；原图保留备查。
- 内容核对：E01 赤壁江面火攻夜战、E02 三国地理示意底图（纯地形无国界无文字，清单 schematic 为 true 运行时显示示意图标注）、E03 西晋末年迁徙队伍与车队、E04 游牧与农耕集市互市交融、E05 北魏洛阳多民族街景，五张均与清单用途一致。
- `assets/asset-manifest.json` E01—E05 状态改为 READY；`00_ASSET_MANIFEST.md` 与 05 目录 README 同步为 READY；`test_full.py` 阶段预期改为 A/B/C/D/E 全 READY、F/G/H 待生成。
- 验证：全量 223/223、单文件 61/61、五道门禁全 PASS；目录包 assets 下已含五张 webp。

## 2026-12-27 · 样板F/G/H（科技文化线、大一统帝国迭代、生存升级公路）视觉资产接入
- 原图 F01—F05 / G01—G05 / H01—H05（共 15 张，2496×1664）居中裁切为 16:9、缩放至 1600×900、WebP 质量 88，输出为清单读取的 `f01.webp`—`h05.webp`（约 330—503KB）；原图保留备查。
- 内容核对：F01 甲骨刻写、F02 青铜鼎与方尊、F03 造纸抄纸、F04 医者药炉与史家竹简、F05 北朝田畴与南朝算筹书法；G01 咸阳宫朝会与度量衡、G02 大泽乡起义、G03 汉初复耕粮仓、G04 汉武帝朝堂与铸币官署、G05 东汉洛阳城外农田；H01 周口店火塘、H02 河姆渡干栏稻作、H03 半坡半地穴彩陶、H04 良渚水城玉琮、H05 黄河部落会盟禅让，15 张均与清单用途一致。
- `assets/asset-manifest.json` F/G/H 15 条改为 READY（40/40 全 READY）；`00_ASSET_MANIFEST.md` 与 06/07/08 目录 README 同步为 READY；`test_full.py` 每样板预期统一为全部 READY。

## 2026-12-27 · 历史场景图廊：点击图片放大观看 + 详细文字说明
- **详细说明**：`assets/asset-manifest.json` 全部 40 条资产新增 `detail` 字段（59—90 字中文，说明画面内容与历史含义）。
- **灯箱交互**：`assets/asset-manager.js` 为 READY 插槽加「点击放大」角标与点击/回车打开 `#assetLightbox`（role=dialog）；显示大图、示意图徽标、样板与课次、purpose 标题、detail 说明与「看图记」复述提示；同样板 READY 资产可上一张/下一张（循环），再点大图切换放大细看（170%），Esc 或点遮罩/× 关闭并恢复焦点；打开时停止音频、锁定页面滚动；导出 `HHAssets.openLightbox` 与 `closeLightbox`。
- **样式与文案**：`style-3.0.css` 追加 `.asset-zoom-hint`、READY 悬停上浮与 `.alight-*` 灯箱桌面样式及手机端（≤640px）适配；`app-george.js` 图廊说明与 `build_3.0.py` 使用说明孩子第 2 步加入点击放大说明。
- 测试加固：`test_full.py` 新增 detail 静态断言、每样板灯箱 4 条断言与手机灯箱 2 条断言；`test_browser.py` 新增灯箱 6 条断言。
- 验证：全量 258/258、单文件 67/67、五道门禁全 PASS。

## 2026-12-28 · 奖励记分系统：探险通行证（T22—T37）
- **新增模块** `src/app-reward.js`：向 `HH3.reward` 挂载奖励 API，进度存 `localStorage hh3_reward_v1`；听完一幕 +10、灯箱「我讲了一遍」+5、费曼自评 +10、点开知识节点 +5，同一样板的同一条目只计一次；只增不减，无扣分、无倒计时。
- **印章**：每样板五枚——听路（听完 5 幕）、看图讲述者（5 张图全点「我讲了一遍」）、开口（8 题费曼全自评）、连因果（点开本样板全部知识节点）、公路通关（集齐前四枚再 +50 里程）；印章由内容数据实时推导，不单独存储。
- **通行证卡片** `#rewardPass`：置于 George 空间今日探索卡之后、样板内容之前；展示总里程、当前样板五枚印章进度、八条公路共 40 枚印章墙；右下角约 2 秒 toast 提示本次得分与点亮印章；切换样板与启动时刷新。
- **触发钩子**：`app-george.js` 连播或单步「本幕完成」与费曼自评、`app-network.js` 孩子点击节点、`assets/asset-manager.js` 灯箱「我讲了一遍」按钮（已讲显示「✓ 我讲过了」）；家长掌握评定不发里程，知识网络自动展示的首个节点不计分。
- **样式与文案**：`style-3.0.css` 追加通行证、印章墙、toast、灯箱按钮的桌面与手机端样式及 reduced-motion 规则；`build_3.0.py` GUIDE 孩子步骤补通行证说明；`src/CLAUDE.md`、`assets/CLAUDE.md`、根 `CLAUDE.md`、`DESIGN_DECISIONS.md`（T31—T37 待定）同步。
- 测试加固：`test_full.py` 新增 19 条奖励断言与 1 条手机通行证断言，`test_browser.py` 新增 10 条单文件奖励断言。
- 验证：全量 278/278、单文件 77/77、五道门禁全 PASS。

## 2026-12-28 · 探险通行证勋章图片接入（T38—T39）
- **勋章源图**：Gemini 生成五枚透明底勋章（听路/看图讲述者/开口/连因果/公路通关），裁去透明边、统一居中到 256px 方形画布，转 WebP 质量 90，输出 `assets/medals/medal-listen.webp`、`medal-image.webp`、`medal-fq.webp`、`medal-node.webp`、`medal-pass.webp`（约 12—15KB 一张）；五字「听讲说连通」逐枚核对笔画正确。
- **渲染**：`app-reward.js` 的 `sealHTML` 在 `.seal` 内渲染勋章图与单字回退层；图片 `onload` 给 `.seal` 加 `has-medal` 隐藏单字；未点亮态灰度降透明，点亮态全彩加轻投影；图片加载失败时保留原红底单字印章。
- **文案与构建**：可见文案「印章」统一改称「勋章」（全部勋章墙、枚勋章、勋章点亮、集齐前四枚勋章、使用说明）；`build_3.0.py` 把 `assets/medals/` 五枚复制进目录包 `assets/medals/` 并写入 `sw.js` 预缓存清单（缓存版本仍为 hh3-v4）。
- 文档：根 `CLAUDE.md`、`src/CLAUDE.md`、`tests/CLAUDE.md`、`DESIGN_DECISIONS.md`（新增 T38、T39 待定）同步。
- 测试加固：`test_full.py` 新增 2 条（勋章图加载与回退隐藏、sw.js 预缓存与包内勋章文件），`test_browser.py` 新增 1 条。
- 验证：全量 280/280、单文件 78/78、五道门禁全 PASS。
