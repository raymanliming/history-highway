/*
[INPUT]: 依赖 window.HH3 核心层的 start()，以及 app-pin / app-george / app-parent / app-network 已挂载的模块函数
[OUTPUT]: 在全部模块就绪后调用 window.HH3.start()，完成入口绑定与三空间初始渲染
[POS]: src/ 前端交互模块拼接序列的最后一环，由 build_3.0.py 置于 APP_FILES 末尾执行
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  window.HH3.start();
})();
