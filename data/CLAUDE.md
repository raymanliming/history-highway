module: data/
level: L2
parent: CLAUDE.md
members:
  content.js: 结构化内容数据源 window.HH_DATA.samples（A—H 八个样板的 5 幕播客、8 道费曼题、家长包、双译词典、微材料题与 knowledge.chain）
  registry.js: 样板注册表 window.HH_REGISTRY（含 experiment 配置）与课次级知识节点表 window.HH_KNOWLEDGE_NODES（K_L01—K_L20 共 20 课全齐），供 build_3.0.py 与前端共享
  gen_audio.py: 神经语音批量生成器，读取 content.js 按命令行样板代号调用 edge-tts（zh-CN-XiaoxiaoNeural）限流重试生成 mp3 并回写 audio-map.json
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
