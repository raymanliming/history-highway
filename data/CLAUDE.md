module: data/
level: L2
parent: CLAUDE.md
members:
  content.js: 单一内容数据源 window.HH_DATA，承载样板 A/B/C 的分幕播客、8 道费曼题、家长脚本、双译词典与知识链
  registry.js: 样板注册表 window.HH_REGISTRY 与课次级知识节点表 window.HH_KNOWLEDGE_NODES，供 build_3.0.py 与前端共享
  gen_audio.py: 神经语音批量生成器，读取 content.js 调用 edge-tts 生成 mp3 并回写 audio-map.json
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
