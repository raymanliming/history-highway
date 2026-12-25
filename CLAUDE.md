project: history-highway - 七年级中国历史三空间离线学习应用（George 学习 / 家长陪练 / 知识网络），交付单文件自包含 HTML
stack: Python 3.13 + Vanilla JS (IIFE) + HTML/CSS + Chrome CDP 测试 + Node 22 门禁
directory:
  src/: 构建组装脚本 build_3.0.py 与三空间应用逻辑 app-3.0.js
  tests/: 基于 Chrome CDP 的浏览器交互与回归测试（test_browser.py 单样板 31 项、test_full.py 全量回归）
  data/: 结构化内容源 content.js、音频映射 audio-map.json、音频生成器 gen_audio.py 与 mp3 音频
  assets/: 视觉资产清单 asset-manifest.json、运行时 asset-manager.js 与视觉资产报告
  scripts/: harness 五道硬门禁 checker 与统一校验入口
  config/: shackles.config.js 阈值常量表与 code-smells.baseline.json 旧债基线
  backups/: 2.0 视觉基线工作副本与阶段性快照（门禁忽略，build_3.0.py 读取基线）
config:
  package.json: type=module，声明 check / baseline / build / test 脚本
  config/shackles.config.js: 门禁目录 src/tests/assets/data/config/scripts，源码后缀 .py/.js/.mjs，单文件上限 800 行
  构建约定: 在根目录执行 python src/build_3.0.py 或 npm run build 生成 HISTORY_HIGHWAY_3.0.html；STAGE 常量控制开放样板（A 或 AB）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
