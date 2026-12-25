module: tests/
level: L2
parent: CLAUDE.md
members:
  test_browser.py: 单样板真实 Chrome CDP 测试，断言三空间隔离零答案泄漏、播客与费曼交互、家长门槛与进度持久化、视觉资产 READY 与字号按钮组边界（默认样板 A，跑单文件产物）
  test_full.py: 全量真实 Chrome CDP 回归测试，遍历开放样板（当前 A/B/C/D/E/G），验证零答案泄漏、外置音频按需加载、课次级节点跨样板共享、家长门槛与 2.0 功能保留（跑目录包 index.html）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
