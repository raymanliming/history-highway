module: src/
level: L2
parent: CLAUDE.md
members:
  build_3.0.py: 构建组装入口，合并 2.0 基线样式、style-3.0.css、registry.js、content.js、pinyin-map.json 与资产清单；按 APP_FILES 顺序拼接六个 app-*.js 模块；默认输出目录包 HISTORY_HIGHWAY_3.0/（content/<样板>.js 仅含本样板注册项、正文与一跳邻居节点闭包，BOOTSTRAP 按样板 ID 去重；音频外置映射 ./audio/<样板>/xxx.mp3；assets/pwa/ 三枚图标复制到 icons/，manifest 声明 any 与 maskable 图标，sw.js 缓存 hh3-v4，页面导航网络优先并回退缓存、静态资源缓存优先并后台更新，注册时禁用 HTTP 缓存且新版本接管后自动刷新一次），--single 输出内嵌 base64 音频的单文件备份；内置阅读友好模式开关（顶栏 #readBtn，行宽/字距/行距/暖底，偏好键 hh3_read_mode_v1）；STAGE 常量控制开放样板列表（当前 A—H 八样板）；静态 GUIDE 栏目承载设计思路、孩子使用步骤与家长陪练说明
  app-3.0.js: 前端交互核心层，向 window.HH3 挂载状态（hh3_state_v1）、音频播放状态机（real/tts 降级）、段落聚光灯（hh3_spot_v1）、连续学习休息提醒（底部 #restBanner，二十分钟到点提醒、五分钟休息倒计时、切走标签页不计时，暴露 H.rest）、注册表与空间切换（george/parent/network/guide 四按钮切换 .space 显示，guide 为纯静态栏目不触发内容重渲染）、renderSpace 分发与 start() 启动入口
  app-pin.js: 家长 PIN 门槛模块，向 HH3 挂载 initPin 与 isParentUnlocked（哈希存 localStorage、解锁态存 sessionStorage、锁定清空答案 DOM）
  app-george.js: George 学习空间渲染模块，含播客分幕与连播、阅读尺（当前行横带随朗读段落对齐，点行或 ▲▼ 换行，偏好键 hh3_ruler_v1）、单步闯关（一幕逐段显示，听完再下一步，结束可进入下一幕）、费曼两级提示与自评、生僻字 ruby 注音与点击朗读、继续上次学习（state.last 记录样板/幕/段）、历史场景图廊（.asset-gallery 插槽，提示点击任意图片放大观看并阅读详细文字说明）
  app-parent.js: 家长陪练空间渲染模块，解锁后输出预习、讲稿、逐分钟脚本、参考答案与观察记录表
  app-network.js: 知识网络空间渲染模块，课次链节点、因果边标签与家长评定掌握状态
  app-boot.js: 前端模块拼接序列末环，调用 window.HH3.start() 完成入口绑定与三空间初始渲染
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
