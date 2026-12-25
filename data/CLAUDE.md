module: data/
level: L2
parent: CLAUDE.md
members:
  content.js: 单一内容数据源 window.HH_DATA，承载样板 A/B 的分幕播客、8 道费曼题、家长脚本、双译词典与知识网络节点
  gen_audio.py: 神经语音批量生成器，读取 content.js 调用 edge-tts 生成 mp3 并回写 audio-map.json
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
