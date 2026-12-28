project: history-highway - 七年级中国历史三空间离线学习应用（George 学习 / 家长陪练 / 知识网络，另设静态「使用说明」栏目），主交付为目录包 PWA，单文件 HTML 为备份产物
stack: Python 3.12 + Vanilla JS (IIFE) + HTML/CSS + Chrome CDP 测试 + Node 22 门禁 + edge-tts 神经语音
directory:
  src/: 构建组装脚本 build_3.0.py 与七个前端模块 app-*.js（核心、奖励、家长 PIN、George、家长、知识网络、启动）
  tests/: 基于 Chrome CDP 的浏览器交互与回归测试（test_browser.py 单样板、test_full.py 全量回归）
  data/: 内容源 content.js、注册表与节点表 registry.js、注音表 pinyin-map.json、音频映射 audio-map.json、音频生成器 gen_audio.py 与 mp3 音频
  assets/: 视觉资产清单 asset-manifest.json、运行时 asset-manager.js、PWA 图标源 pwa/（192 与 512 及 maskable 三枚 PNG）、通行证勋章 medals/（听/讲/说/连/通五枚 256px 透明底 WebP）
  scripts/: harness 五道硬门禁 checker 与统一校验入口
  config/: shackles.config.js 阈值常量表与 code-smells.baseline.json 旧债基线
  backups/: 2.0 视觉基线工作副本与阶段性快照（门禁忽略，build_3.0.py 读取基线）
  HISTORY_HIGHWAY_3.0_视觉资产包_首批/: 视觉资产源包（00 前缀为规范清单与通用目录，01—08 目录与同级提示词 md 按顺序一一对应样板 A—H，每样板目录内含 README_素材放置说明.txt）
  .github/workflows/: CI 工作流，gate.yml 跑 npm run check，pages.yml 构建目录包并发布到 GitHub Pages
  远程与线上: origin 为 https://github.com/raymanliming/history-highway.git（公开仓库），GitHub Pages 线上地址 https://raymanliming.github.io/history-highway/
config:
  package.json: type=module，声明 check / baseline / build / test / pack 脚本（pack 调用 scripts/pack_home.py 出项目备份包并拷到 F 盘）
  config/shackles.config.js: 门禁目录 src/tests/assets/data/config/scripts，源码后缀 .py/.js/.mjs，单文件上限 800 行
  DESIGN_DECISIONS.md: 品味账本，记录提示词未指定的设计决策、其他选项、理由与哥的裁决（T01—T39）
  构建约定: 在根目录执行 python src/build_3.0.py 生成目录包 HISTORY_HIGHWAY_3.0/index.html（主交付，content/<样板>.js + audio/<样板>/*.mp3 外置按需加载，可 file:// 双击离线运行）；python src/build_3.0.py --single 生成单文件备份 HISTORY_HIGHWAY_3.0.html；STAGE 常量控制开放样板列表（当前 A、B、C、D、E、F、G、H 八样板覆盖 20/20 课）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
