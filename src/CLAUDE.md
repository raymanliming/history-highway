module: src/
level: L2
parent: CLAUDE.md
members:
  build_3.0.py: 单文件组装入口，合并 2.0 基线样式、style-3.0.css、content.js 与 base64 音频并输出 HISTORY_HIGHWAY_3.0.html，STAGE 常量控制开放样板
  app-3.0.js: 三空间前端交互 IIFE，管理音频播放状态机（real/tts 降级）、费曼两级提示与自评、家长确认门槛和知识节点掌握状态，进度写入 localStorage
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
