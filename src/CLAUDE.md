module: src/
level: L2
parent: CLAUDE.md
members:
  build_3.0.py: 构建组装入口，合并 2.0 基线样式、style-3.0.css、registry.js、content.js 与资产清单；默认输出目录包 HISTORY_HIGHWAY_3.0/（content/<样板>.js 仅含本样板注册项、正文与一跳邻居节点闭包，BOOTSTRAP 按样板 ID 去重；音频外置映射 ./audio/<样板>/xxx.mp3），--single 输出内嵌 base64 音频的单文件备份；内置阅读友好模式开关（顶栏 #readBtn，行宽/字距/行距/暖底，偏好键 hh3_read_mode_v1）；STAGE 常量控制开放样板列表（当前 A—H 八样板）
  app-3.0.js: 三空间前端交互 IIFE，管理音频播放状态机（real/tts 降级）与段落聚光灯/只听模式、费曼两级提示与自评、家长 PIN 密码门槛（哈希存 localStorage、解锁态存 sessionStorage、锁定清空答案 DOM）与课次级知识节点掌握状态，支持 knowledge.edgeLabels 自定义链边文案，进度写入 localStorage
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
