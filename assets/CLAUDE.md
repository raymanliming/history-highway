module: assets/
level: L2
parent: CLAUDE.md
members:
  asset-manager.js: 视觉资产运行时 window.HHAssets，按 asset_id 预探测加载图片，失败时渲染中性降级占位且不产生破图图标；READY 插槽可点击或回车打开历史场景图廊灯箱（#assetLightbox，同样板 READY 资产上一张/下一张、再点图片放大细看、Esc 关闭），展示 purpose 标题、detail 详细文字说明与示意图徽标；说明下方「我讲了一遍」按钮调用 HH3.reward.act('image') 记看图印记，已讲图片显示「✓ 我讲过了」
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
