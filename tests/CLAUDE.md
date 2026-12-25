module: tests/
level: L2
parent: CLAUDE.md
members:
  test_browser.py: 单样板真实 Chrome CDP 测试，断言三空间隔离零答案泄漏、播客与费曼交互、家长 PIN 密码门槛（设密码、错误拦截、锁定清空答案 DOM）与进度持久化、视觉资产 READY、字号按钮组边界、阅读友好模式开关生效、段落聚光灯与只听模式按钮（默认样板 A，跑单文件产物）
  test_full.py: 全量真实 Chrome CDP 回归测试，遍历开放样板（当前 A—H 八样板），验证零答案泄漏、外置音频真实可加载解码、20 课节点全覆盖与邻居闭包注入、三空间样板选择卡数量与注册表一致且无重复激活、家长门槛与 2.0 功能保留、阅读友好模式持久化与段落聚光灯/只听模式交互（跑目录包 index.html）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
