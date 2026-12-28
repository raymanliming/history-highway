# -*- coding: utf-8 -*-
# [INPUT]: 依赖 backups 下的基线视觉工作副本、根目录样式表、data/content.js、data/audio-map.json、data/audio/*.mp3、assets/ 资产清单与管理器、assets/pwa/ 图标源、assets/medals/ 五枚勋章 WebP
# [OUTPUT]: 生成目录包 HISTORY_HIGHWAY_3.0/ 或 --single 单文件 HISTORY_HIGHWAY_3.0.html，按 STAGE 注入已开放样板、课次级知识节点、注音表与音频；目录包另含 manifest 图标声明、icons/ 图标、assets/medals/ 勋章与 sw.js 预缓存清单；页面含三空间与使用说明栏目
# [POS]: src/ 的唯一构建入口，目录包为主交付（音频外置、按需加载），单文件为备份产物；按 APP_FILES 顺序拼接七个 app-*.js 模块
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""组装 HISTORY HIGHWAY 3.0：目录包 + PWA 为主交付，--single 生成单文件备份。"""
import argparse, json, os, base64, shutil

BASE = 'backups/HISTORY_HIGHWAY_2.0_workcopy_20261224.html'
OUT_DIR = 'HISTORY_HIGHWAY_3.0'
OUT_SINGLE = 'HISTORY_HIGHWAY_3.0.html'
STAGE = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
ASSET_ROOT = 'HISTORY_HIGHWAY_3.0_视觉资产包_首批'
PWA_ICON_DIR = 'assets/pwa'
PWA_ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']
MEDAL_DIR = 'assets/medals'
MEDAL_KEYS = ['listen', 'image', 'fq', 'node', 'pass']

base = open(BASE, encoding='utf-8').read()
style_start = base.find('<style>')
style_end = base.find('</style>') + len('</style>')
css = base[style_start + len('<style>'):style_end - len('</style>')]
css += '\n' + open('style-3.0.css', encoding='utf-8').read()
content_js = open('data/content.js', encoding='utf-8').read()
registry_js = open('data/registry.js', encoding='utf-8').read()
APP_FILES = ['src/app-3.0.js', 'src/app-reward.js', 'src/app-pin.js', 'src/app-george.js', 'src/app-parent.js', 'src/app-network.js', 'src/app-boot.js']
app_js = '\n'.join(open(p, encoding='utf-8').read() for p in APP_FILES)
pinyin_terms = json.load(open('data/pinyin-map.json', encoding='utf-8'))['terms']
pinyin_json = json.dumps(pinyin_terms, ensure_ascii=False, separators=(',', ':'))
asset_manifest = open('assets/asset-manifest.json', encoding='utf-8').read()
asset_manager = open('assets/asset-manager.js', encoding='utf-8').read()

content_data = json.loads(content_js[content_js.find('{'):content_js.rfind('}') + 1])
registry_data = json.loads(registry_js[registry_js.find('window.HH_REGISTRY = ') + len('window.HH_REGISTRY = '):registry_js.find(';\nwindow.HH_KNOWLEDGE_NODES')])
nodes_data = json.loads(registry_js[registry_js.find('window.HH_KNOWLEDGE_NODES = ') + len('window.HH_KNOWLEDGE_NODES = '):registry_js.rfind(';')])
content_data['registry'] = [r for r in registry_data if r['id'] in STAGE]
content_data['samples'] = {k: v for k, v in content_data['samples'].items() if k in STAGE}
open_node_ids = set()
for r in content_data['registry']:
    open_node_ids.update(content_data['samples'][r['id']]['knowledge']['chain'])
content_data['knowledgeNodes'] = {k: v for k, v in nodes_data.items() if k in open_node_ids}
for r in content_data['registry']:
    r['locked'] = False
content_json = json.dumps(content_data, ensure_ascii=False, separators=(',', ':'))

amap = json.load(open('data/audio-map.json', encoding='utf-8'))
audio_entries = {aid: meta for aid, meta in amap['audio'].items() if meta.get('sample') in STAGE}

SPACENAV = '''<div class="spacenav"><div class="spacenav-in">
  <span class="spacenav-title">HISTORY HIGHWAY 3.0</span>
  <button class="spacebtn active" data-space="george"><span class="snum">1</span>George 学习空间</button>
  <button class="spacebtn" data-space="parent"><span class="snum">2</span>家长陪练空间</button>
  <button class="spacebtn" data-space="network"><span class="snum">3</span>知识网络空间</button>
  <button class="spacebtn" data-space="guide"><span class="snum">四</span>使用说明</button>
  <span class="spacenav-hint">先听懂 → 再讲清 → 再连接 → 最后写出来</span>
</div></div>'''

TOPBAR = '''<div class="topbar"><div class="topbar-in">
  <div class="brand"><div class="brand-mark">HH</div>
    <div class="brand-txt"><b>HISTORY HIGHWAY 3.0</b><span>George 历史知识高速公路 · 七年级中国历史</span></div></div>
  <div class="tools">
    <span class="fs-ctrl"><button class="tbtn" id="fontMinusBtn" title="缩小字号">A−</button><span class="fs-label" id="fontLabel">A</span><button class="tbtn" id="fontBtn" title="放大字号">A+</button></span>
    <button class="tbtn" id="readBtn" title="阅读友好模式：加大行距字距、限制每行字数、暖色底">阅读友好</button>
    <button class="tbtn" id="focusBtn" title="专注模式">专注</button>
    <button class="tbtn" id="printBtn" title="打印">打印</button>
  </div>
</div></div>'''

GEORGE = '''<section class="space active" id="space-george"><div class="wrap"><div class="bento">
  <div class="card today-card span-12">
    <div class="kicker"><span class="dot"></span>George 学习空间 · 今日探索</div>
    <h2>今天，你想走哪条历史高速公路？</h2>
    <p>戴上耳机听故事，做完实验自己讲，卡住了逐级看提示。所有标题与说明都是文字，音频缺失也能继续学。</p>
    <div class="sample-pick" id="georgePick"></div>
    <div id="resumeBox" class="resume-box"></div>
  </div>
  <div class="card span-12 reward-pass" id="rewardPass"></div>
  <div id="georgeSample" class="span-12" style="display:contents"></div>
</div></div></section>'''

PARENT = '''<section class="space" id="space-parent"><div class="wrap"><div class="bento">
  <div class="card span-12 gate-card" id="gateCard">
    <div class="kicker"><span class="dot"></span>家长陪练空间 · PIN 密码保护</div>
    <h2 id="gateTitle">请输入家长密码</h2>
    <p id="gateDesc">本空间包含完整播客讲稿、逐分钟陪练脚本与全部参考答案。输入家长 PIN 密码后解锁。</p>
    <form class="gate-form" id="gateForm" autocomplete="off">
      <input type="password" class="gate-pin" id="gatePin" inputmode="numeric" maxlength="8" placeholder="输入 4–8 位数字密码" aria-label="家长密码">
      <input type="password" class="gate-pin" id="gatePin2" inputmode="numeric" maxlength="8" placeholder="再次输入密码确认" aria-label="确认家长密码" style="display:none">
      <button type="submit" class="gate-btn" id="gateConfirm">解锁陪练空间</button>
    </form>
    <div class="gate-msg" id="gateMsg" role="alert"></div>
    <div class="gate-disclaimer">说明：PIN 用于本机防孩子误看答案，密码仅以哈希形式保存在本浏览器，解锁状态在关闭浏览器标签页后自动失效。<b>不构成服务器级安全认证</b>；忘记密码请家长按 F12 在控制台执行 localStorage.removeItem('hh3_parent_auth_v1') 后刷新重设。</div>
  </div>
  <div id="gateContent" class="gate-content">
    <div class="card span-12" style="padding:14px 24px">
      <button class="gate-lock-again" id="gateLock">锁定陪练空间</button>
      <button class="gate-lock-again" id="gateChangePin" style="margin-right:8px">修改密码</button>
      <div class="kicker"><span class="dot"></span>家长陪练空间 · 已解锁</div>
      <h3 style="margin:0">选择样板查看完整教学材料</h3>
      <div class="gate-form" id="gateChangeForm" style="display:none;text-align:left;margin:10px 0">
        <input type="password" class="gate-pin" id="oldPin" inputmode="numeric" maxlength="8" placeholder="当前密码" aria-label="当前密码">
        <input type="password" class="gate-pin" id="newPin" inputmode="numeric" maxlength="8" placeholder="新密码（4–8位数字）" aria-label="新密码">
        <button type="button" class="gate-btn" id="gateSavePin" style="margin-top:0;padding:9px 18px">确认修改</button>
        <span class="gate-msg" id="changePinMsg" style="color:#c0442b"></span>
      </div>
      <div class="sample-pick light" id="parentPick"></div>
    </div>
    <div id="parentSample" class="span-12" style="display:contents"></div>
    <div class="card span-12"><div class="kicker"><span class="dot"></span>2.0 家长工具箱 · 通用方法</div><h2>八类设问路标与陪练红线</h2>
      <div class="chips"><span class="chip hi">地位</span><span class="chip hi">原因与目的</span><span class="chip hi">差异与比较</span><span class="chip hi">内容与措施</span><span class="chip hi">作用与影响</span><span class="chip hi">主要特点</span><span class="chip hi">历史启示</span><span class="chip hi">补充与深化</span></div>
      <div class="redline"><b>红线一：</b>严禁中途打断纠正错别字，先听完、先判断逻辑，最后统一做术语转译。</div>
      <div class="redline"><b>红线二：</b>禁止直接布置背诵和填写整张思维导图，导图只作通关后的核对表。</div>
      <div class="redline"><b>红线三：</b>材料题日常训练只练列提纲，不以长篇书写为主。</div>
    </div>
  </div>
</div></div></section>'''

NETWORK = '''<section class="space" id="space-network"><div class="wrap"><div class="bento">
  <div class="card span-12"><div class="kicker"><span class="dot"></span>知识网络空间 · 真实数据关联</div>
    <h2>历史知识不是孤岛，而是一张高速公路网络</h2>
    <p>点击节点查看时间、人物、事件、因果与前后连接；连接状态由家长依据实际口头解释表现评定，不因点击自动升级。</p>
    <div class="sample-pick light" id="networkPick"></div>
    <div id="networkSample"></div>
  </div>
  <div class="card span-12"><div class="kicker"><span class="dot"></span>全册四条核心因果公路（2.0 保留）</div><h2>点击展开各单元课程站点</h2>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:14px">
      <div class="road r1" data-road><div class="rh"><div class="rbadge">一</div><div class="rtitle">生存升级公路 · 第1–3课</div></div><div class="rlogic">工具进化 → 食物可控 → 定居 → 剩余产品 → 社会分化 → 早期国家</div><div class="road-more">展开课程 ▾</div><div class="lessons"><span class="lchip"><b>1</b>远古人类的活动</span><span class="lchip"><b>2</b>原始农业与史前社会</span><span class="lchip"><b>3</b>中华文明的起源</span></div></div>
      <div class="road r2" data-road><div class="rh"><div class="rbadge">二</div><div class="rtitle">系统崩盘与重构公路 · 第4–8课</div></div><div class="rlogic">分封隐患 + 铁器牛耕 → 旧秩序瓦解 → 诸侯争霸 → 商鞅变法 → 思想文化</div><div class="road-more">展开课程 ▾</div><div class="lessons"><span class="lchip"><b>4</b>夏商西周更替</span><span class="lchip"><b>5</b>动荡变化的春秋</span><span class="lchip"><b>6</b>战国社会变革</span><span class="lchip"><b>7</b>百家争鸣</span><span class="lchip"><b>8</b>先秦科技与文化</span></div></div>
      <div class="road r3" data-road><div class="rh"><div class="rbadge">三</div><div class="rtitle">大一统帝国迭代公路 · 第9–15课【最高优先级】</div></div><div class="rlogic">秦制建立 → 暴政灭亡 → 汉初休养生息 → 汉武帝大一统 → 东汉兴衰 → 丝路与科技传播</div><div class="road-more">展开课程 ▾</div><div class="lessons"><span class="lchip"><b>9</b>秦统一中国</span><span class="lchip"><b>10</b>秦末农民大起义</span><span class="lchip"><b>11</b>西汉建立与文景之治</span><span class="lchip"><b>12</b>大一统王朝的巩固</span><span class="lchip"><b>13</b>东汉的兴衰</span><span class="lchip"><b>14</b>沟通中外文明的丝绸之路</span><span class="lchip"><b>15</b>秦汉科技与文化</span></div></div>
      <div class="road r4" data-road><div class="rh"><div class="rbadge">四</div><div class="rtitle">分裂与重塑公路 · 第16–20课</div></div><div class="rlogic">东汉解体 → 三国鼎立 → 西晋分封隐患 → 人口南迁与民族内迁 → 江南开发与民族交融</div><div class="road-more">展开课程 ▾</div><div class="lessons"><span class="lchip"><b>16</b>三国鼎立</span><span class="lchip"><b>17</b>西晋统一与民族内迁</span><span class="lchip"><b>18</b>东晋南朝与江南开发</span><span class="lchip"><b>19</b>北朝政治与民族交融</span><span class="lchip"><b>20</b>三国两晋南北朝科技与文化</span></div></div>
    </div>
  </div>
  <div class="card span-6"><div class="kicker"><span class="dot"></span>六条横向主题连接线路</div><h2>跨章节检索网络</h2>
    <ul class="lines"><li><b>1</b><span><span class="lm">经济民生线</span>：工具、农业、人口、经济</span></li><li><b>2</b><span><span class="lm">制度治理线</span>：禅让、世袭、分封、郡县、中央集权</span></li><li><b>3</b><span><span class="lm">疆域民族线</span>：统一、分裂、迁徙、民族交融</span></li><li><b>4</b><span><span class="lm">中外交流线</span>：贸易、技术、文化、丝绸之路</span></li><li><b>5</b><span><span class="lm">思想宗教线</span>：百家争鸣、儒学、道教、佛教</span></li><li><b>6</b><span><span class="lm">科技文化线</span>：文字、医学、数学、文学、艺术</span></li></ul>
  </div>
  <div class="card span-6"><div class="kicker"><span class="dot"></span>20课进度追踪（2.0 保留）</div><h2>点击标记「已通车」</h2><div class="prog-grid" id="progGrid"></div>
    <div class="note" id="progSummary"></div></div>
</div></div></section>'''

GUIDE = '''<section class="space" id="space-guide"><div class="wrap"><div class="bento">
  <div class="card span-12"><div class="kicker"><span class="dot"></span>使用说明 · 设计思路</div>
    <h2>为什么把这个网站做成「三空间 + 一条学习链」</h2>
    <p>历史不是一串要背下来的年份，而是一连串「为什么」。本应用围绕七年级中国历史，把同一课内容拆成孩子独立学习、家长陪练、知识连接三个入口，让孩子先听懂故事，再自己讲出来，最后把因果连成网络。</p>
    <div class="guide-chain"><span>听懂故事</span><i>→</i><span>自己讲清</span><i>→</i><span>连接因果</span><i>→</i><span>写下要点</span></div>
    <div class="guide-grid">
      <div class="guide-box"><h3>一、听读优先，降低文字负担</h3>
        <p>每课故事真人级神经语音朗读，默认不自动播放，孩子戴上耳机按自己的节奏点「播放本幕」。阅读友好模式加大行距字距、限制每行字数；阅读尺把当前行高亮；单步闯关一次只出现一段，听完再走下一步；生僻字和历史专名带拼音注音，点一下就能听读音。</p></div>
      <div class="guide-box"><h3>二、先理解，再表达，不直接给答案</h3>
        <p>George 空间只呈现故事、实验和两级提示，绝不显示参考答案。费曼问题让孩子用自己的话讲；卡住才逐级看提示。自评只作学习记录，是否真正掌握由家长按口头解释评定。</p></div>
      <div class="guide-box"><h3>三、三空间共用同一课，边界清楚</h3>
        <p>顶部切换空间后，当前样板自动同步。家长空间设 PIN 密码，防孩子误看答案，完整讲稿、逐分钟脚本与参考答案只在这里出现；知识网络空间展示课次因果链与掌握状态，点击节点查看时间、人物、事件与前后连接。</p></div>
      <div class="guide-box"><h3>四、离线优先，内容可追溯</h3>
        <p>网站是静态离线包：音频、内容数据与页面都在本地，断网也能打开。语音为真实神经语音，缺失时才降级到浏览器朗读；未生成的插图保持中性提示，不用占位图冒充史料。所有内容与复习资料独立编写，不照搬教材原文或老师复习卷。</p></div>
    </div>
  </div>
  <div class="card span-6"><div class="kicker"><span class="dot"></span>孩子怎么用 · George 学习空间</div>
    <h2>每天十五到二十分钟，按这五步走</h2>
    <ol class="guide-steps">
      <li><b>选样板</b>：在「今日探索」点今天要走的一条历史公路，上次没学完可点「继续上次学习」回到原位。</li>
      <li><b>听故事</b>：点「播放本幕」，用「阅读尺」跟住当前行，专注力弱可开「单步闯关」，一次只听一段；累了可换「只听模式」。下方「历史场景图廊」里点任意图片，可放大观看并读详细文字说明，看完用自己的话讲一遍，加深图文记忆。</li>
      <li><b>做实验</b>：看完「国家管理设计师」这类情境题，先自己说选择，再看两级提示。</li>
      <li><b>自己讲</b>：对着费曼问题用自己的话讲一遍，不会的词点拼音听读音，再点「我会了 / 还需再练」记录。</li>
      <li><b>看连接</b>：到知识网络空间点本课节点，说清「前因是什么、后果是什么」，请家长评定掌握状态。</li>
    </ol>
    <p class="guide-tip">探险通行证：George 空间顶部的通行证卡片记录你的里程与勋章。听完一幕、图廊里讲一遍、费曼题完成自评、点开知识节点，每种行为第一次完成才计里程；集齐四枚勋章点亮「公路通关」。只增不减，没有扣分，也没有倒计时。</p>
    <p class="guide-tip">连续学习满二十分钟，屏幕下方会提醒休息五分钟；切走标签页的时间不计入学习时长。</p>
  </div>
  <div class="card span-6"><div class="kicker"><span class="dot"></span>家长怎么用 · 陪练空间与知识网络</div>
    <h2>先设 PIN，再按脚本陪练</h2>
    <ol class="guide-steps">
      <li><b>首次设密码</b>：进入「家长陪练空间」设四到八位数字 PIN。密码以哈希存在本机浏览器，不上传服务器；解锁状态关掉标签页即失效。</li>
      <li><b>按脚本陪练</b>：选择同一样板，查看完整播客讲稿、逐分钟陪练脚本与参考答案，点「朗读」听标准表达，用观察表记录孩子表现。</li>
      <li><b>守住三条红线</b>：不中途打断纠正错别字，先听完再统一做术语转译；不直接布置背诵或整张思维导图；材料题日常只练列提纲。</li>
      <li><b>评定掌握</b>：在「知识网络空间」点节点，依据孩子能否口头解释、独立建立连接，选「未接触 / 已接触 / 能识别 / 能口头解释 / 能独立建立连接」。浏览页面或点按钮不会自动升级。</li>
      <li><b>手机与离线</b>：手机浏览器打开网站后可「添加到主屏幕」当 App 用；首次加载后断网也能打开页面。忘记 PIN 可在浏览器控制台清除本机记录重设。</li>
    </ol>
    <p class="guide-tip">PIN 只防孩子误看答案，不构成服务器级安全认证；答案不在 George 空间渲染。</p>
  </div>
</div></div></section>'''

TOOLS_JS = '''(function(){
  var fsLevels=[1,1.15,1.3],fsIdx=0;
  var fontMinus=document.getElementById('fontMinusBtn'),fontPlus=document.getElementById('fontBtn'),fontLabel=document.getElementById('fontLabel');
  var fsNames=['A','A+','A++'];
  function applyFont(){
    document.documentElement.style.setProperty('--fs',fsLevels[fsIdx]);
    fontLabel.textContent=fsNames[fsIdx];
    fontMinus.disabled=fsIdx===0;
    fontPlus.disabled=fsIdx===fsLevels.length-1;
    fontPlus.classList.toggle('on',fsIdx>0);
  }
  fontMinus.addEventListener('click',function(){if(fsIdx>0){fsIdx--;applyFont();}});
  fontPlus.addEventListener('click',function(){if(fsIdx<fsLevels.length-1){fsIdx++;applyFont();}});
  applyFont();
  var readBtn=document.getElementById('readBtn'),readOn=false;
  try{readOn=localStorage.getItem('hh3_read_mode_v1')==='1'}catch(e){}
  function applyRead(){
    document.body.classList.toggle('read-mode',readOn);
    if(readBtn){readBtn.classList.toggle('on',readOn);readBtn.textContent=readOn?'阅读友好：开':'阅读友好'}
  }
  if(readBtn)readBtn.addEventListener('click',function(){
    readOn=!readOn;try{localStorage.setItem('hh3_read_mode_v1',readOn?'1':'0')}catch(e){}applyRead();
  });
  applyRead();
  var focusOn=false;
  document.getElementById('focusBtn').addEventListener('click',function(){
    focusOn=!focusOn;document.body.classList.toggle('focus-mode',focusOn);this.classList.toggle('on',focusOn);
    if(!focusOn){document.querySelectorAll('.card').forEach(function(c){c.classList.remove('focus-on')})}
  });
  document.querySelectorAll('[data-focus]').forEach(function(b){b.addEventListener('click',function(e){
    e.stopPropagation();var card=this.closest('.card');
    if(!focusOn){focusOn=true;document.body.classList.add('focus-mode');document.getElementById('focusBtn').classList.add('on')}
    document.querySelectorAll('.card').forEach(function(c){c.classList.toggle('focus-on',c===card)});
  })});
  document.body.addEventListener('click',function(e){
    if(focusOn&&!e.target.closest('.card')&&!e.target.closest('.topbar')&&!e.target.closest('.spacenav')){
      focusOn=false;document.body.classList.remove('focus-mode');document.getElementById('focusBtn').classList.remove('on');
      document.querySelectorAll('.card').forEach(function(c){c.classList.remove('focus-on')});
    }
  });
  document.getElementById('printBtn').addEventListener('click',function(){window.print()});
  document.querySelectorAll('[data-road]').forEach(function(r){r.addEventListener('click',function(){
    r.classList.toggle('open');r.querySelector('.road-more').textContent=r.classList.contains('open')?'收起 ▴':'展开课程 ▾';
  })});
  var lessons=[[1,'远古人类的活动'],[2,'原始农业与史前社会'],[3,'中华文明的起源'],[4,'夏商西周的更替'],[5,'动荡变化的春秋'],[6,'战国社会变革'],[7,'百家争鸣'],[8,'先秦科技与文化'],[9,'秦统一中国'],[10,'秦末农民大起义'],[11,'西汉建立与文景之治'],[12,'大一统王朝的巩固'],[13,'东汉的兴衰'],[14,'沟通中外文明的丝绸之路'],[15,'秦汉科技与文化'],[16,'三国鼎立'],[17,'西晋统一与民族内迁'],[18,'东晋南朝与江南开发'],[19,'北朝政治与民族交融'],[20,'三国两晋南北朝科技与文化']];
  var grid=document.getElementById('progGrid');
  lessons.forEach(function(L){var d=document.createElement('div');d.className='pcell';d.dataset.lesson=L[0];
    d.innerHTML='<div class="pbox">✓</div><div class="pt"><b>第'+L[0]+'课</b>'+L[1]+'<small>四单元站点</small></div>';
    d.addEventListener('click',function(){d.classList.toggle('done');saveProg()});grid.appendChild(d);});
  function saveProg(){var done=[].slice.call(document.querySelectorAll('.pcell.done')).map(function(x){return x.dataset.lesson});
    try{localStorage.setItem('hh3_prog',JSON.stringify(done))}catch(e){}
    document.getElementById('progSummary').textContent='已通车 '+done.length+' / 20 课 · 按样板逐步开发。';}
  try{var p=JSON.parse(localStorage.getItem('hh3_prog')||'[]');document.querySelectorAll('.pcell').forEach(function(c){if(p.indexOf(c.dataset.lesson)>=0)c.classList.add('done')});saveProg();}catch(e){}
})();'''

FOOTER = '''<footer><b>HISTORY HIGHWAY 3.0 · George 历史知识高速公路</b>　|　统编人教版《中国历史 七年级 上册》2024年8月第1版<br>
当前开放样板：A、B、C、D、E、F、G、H（20课全覆盖） · 音频为真实神经语音，缺失时浏览器合成降级 · 家长确认门槛为前端防误触，非安全认证</footer>'''

MANIFEST = '''{
  "name": "HISTORY HIGHWAY 3.0 · George 历史知识高速公路",
  "short_name": "历史高速公路",
  "description": "七年级中国历史离线学习系统",
  "start_url": "./index.html",
  "scope": "./",
  "display": "standalone",
  "background_color": "#f3efe6",
  "theme_color": "#b44b34",
  "lang": "zh-CN",
  "icons": [
    {"src": "./icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
    {"src": "./icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
    {"src": "./icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}
  ]
}'''

SW_JS = '''/*[INPUT]: 依赖同源缓存与 install/activate/fetch 事件
[OUTPUT]: 缓存目录包外壳与已开放样板资源，离线可用
[POS]: PWA 离线缓存层，仅在 http(s) 下注册
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md*/
var CACHE = 'hh3-v4';
var CORE = CORE_PLACEHOLDER;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
var netFetch = self['fetch'].bind(self);
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(netFetch(e.request, { cache: 'no-cache' }).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
      }
      return res;
    }).catch(function () {
      return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
    }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = netFetch(e.request).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    });
    if (hit) {
      e.waitUntil(net.catch(function () {}));
      return hit;
    }
    return net;
  }));
});'''

PWA_REG = '''<script>
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  var hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (hadCtrl) { hadCtrl = false; location.reload(); }
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(function () {});
}
</script>'''


def build_content_script(asset_manifest_obj):
    """目录包：每个样板一个 content/<id>.js；单文件：内嵌全部开放的 content_data。"""
    payload = {'version': content_data['version'], 'registry': [], 'knowledgeNodes': {}, 'samples': {}}
    chain_ids = {k for r in content_data['registry'] for k in content_data['samples'][r['id']]['knowledge']['chain']}
    node_ids = set(chain_ids)
    for k in chain_ids:
        nb = nodes_data.get(k) or {}
        node_ids.update(nb.get('prev', []) + nb.get('next', []))
    payload['knowledgeNodes'] = {k: nodes_data[k] for k in sorted(node_ids) if k in nodes_data}
    payload['pinyin'] = pinyin_terms
    for r in content_data['registry']:
        kid = r['id']
        payload['registry'].append(r)
        payload['samples'][kid] = content_data['samples'][kid]
    content_script = 'window.HH_DATA = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';'
    manifest_copy = json.dumps(asset_manifest_obj, ensure_ascii=False, separators=(',', ':'))
    return content_script, manifest_copy


def build_audio_map(single):
    audio_obj = {}
    for aid, meta in audio_entries.items():
        p = meta['file']
        if single:
            if os.path.exists(p):
                b64 = base64.b64encode(open(p, 'rb').read()).decode('ascii')
                audio_obj[aid] = {'data': 'data:audio/mpeg;base64,' + b64, 'kind': meta['kind'], 'status': 'READY'}
            else:
                audio_obj[aid] = {'data': None, 'kind': meta['kind'], 'status': 'MISSING_AUDIO'}
        else:
            rel = meta.get('sample', '') + '/' + aid + '.mp3'
            audio_obj[aid] = {
                'src': './audio/' + rel,
                'kind': meta['kind'],
                'status': 'READY' if os.path.exists(p) else 'MISSING_AUDIO'
            }
    return audio_obj


BOOTSTRAP_JS = '''window.__HH_SAMPLE_BOOTSTRAP__ = function (D, AUDIO) {
  if (!D || !D.registry) return;
  var registry = D.registry;
  var samples = D.samples, nodes = D.knowledgeNodes || {};
  D.registry = [];
  D.samples = {};
  D.knowledgeNodes = {};
  var seen = {};
  registry.forEach(function (r) {
    if (r.locked || seen[r.id]) return;
    if (samples[r.id]) {
      seen[r.id] = true;
      D.registry.push(r);
      D.samples[r.id] = samples[r.id];
      samples[r.id].knowledge.chain.forEach(function (id) {
        if (nodes[id]) D.knowledgeNodes[id] = nodes[id];
      });
    }
  });
  var openIds = Object.keys(D.knowledgeNodes);
  openIds.forEach(function (id) {
    var n = nodes[id];
    if (!n) return;
    (n.prev || []).concat(n.next || []).forEach(function (nb) {
      if (nodes[nb]) D.knowledgeNodes[nb] = nodes[nb];
    });
  });
  Object.keys(AUDIO).forEach(function (id) {
    var rec = AUDIO[id];
    if (rec && rec.src) {
      var sid = String(id).split('_')[0];
      if (!D.samples[sid]) rec.status = 'MISSING_AUDIO';
    }
  });
};'''

def html_doc(single, manifest_copy, audio_json, content_tags):
    data_script = ('<script>\n' + BOOTSTRAP_JS +
                   '\nwindow.HH_DATA = window.HH_DATA || {version:"3.0",registry:[],knowledgeNodes:{},samples:{}};\n' +
                   'window.HH_DATA.pinyin = ' + pinyin_json + ';\n</script>\n' + content_tags)
    pwa_tag = '' if single else PWA_REG
    icon_tags = '' if single else ('<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">\n'
                                   '<link rel="apple-touch-icon" href="./icons/icon-512.png">\n')
    return '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#b44b34">
''' + icon_tags + ('' if single else '<link rel="manifest" href="./manifest.webmanifest">\n') + '''<title>HISTORY HIGHWAY 3.0 · George 历史知识高速公路</title>
<style>''' + css + '''
</style></head><body>
''' + SPACENAV + '\n' + TOPBAR + '\n' + GEORGE + '\n' + PARENT + '\n' + NETWORK + '\n' + GUIDE + '\n' + FOOTER + '''
<script>
window.HH_ASSET_MANIFEST = ''' + manifest_copy + ''';
''' + asset_manager + '''
</script>
''' + data_script + '''
<script>
window.HH_AUDIO = ''' + audio_json + ''';
</script>
<script>
''' + app_js + '''
</script>
<script>
''' + TOOLS_JS + '''
</script>
''' + pwa_tag + '''
</body></html>'''


def report(*parts):
    print(' '.join(str(x) for x in parts))


def build_dir(asset_manifest_obj):
    shutil.rmtree(OUT_DIR, ignore_errors=True)
    os.makedirs(OUT_DIR + '/content', exist_ok=True)
    os.makedirs(OUT_DIR + '/audio', exist_ok=True)
    os.makedirs(OUT_DIR + '/assets', exist_ok=True)
    # 每样板独立 content 脚本与音频目录
    sample_tags = []
    for r in content_data['registry']:
        kid = r['id']
        # 每个分包只注入本样板注册项、正文与链上节点（含一跳邻居）；不内嵌全量 registry_js
        payload_samples = {kid: content_data['samples'][kid]}
        chain_ids = content_data['samples'][kid]['knowledge']['chain']
        node_ids = set(chain_ids)
        for nid in chain_ids:
            nb = nodes_data.get(nid) or {}
            node_ids.update(nb.get('prev', []) + nb.get('next', []))
        payload_nodes = {nid: nodes_data[nid] for nid in sorted(node_ids) if nid in nodes_data}
        rel = 'content/' + kid + '.js'
        with open(OUT_DIR + '/' + rel, 'w', encoding='utf-8') as f:
            f.write('window.HH_DATA = window.HH_DATA || {version:' + json.dumps(content_data['version']) + ',registry:[],knowledgeNodes:{},samples:{}};\n')
            f.write('window.HH_DATA.registry.push(' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + ');\n')
            f.write('Object.assign(window.HH_DATA.samples, ' + json.dumps(payload_samples, ensure_ascii=False, separators=(',', ':')) + ');\n')
            f.write('Object.assign(window.HH_DATA.knowledgeNodes, ' + json.dumps(payload_nodes, ensure_ascii=False, separators=(',', ':')) + ');\n')
        sample_tags.append('<script src="./' + rel + '"></script>')
        adir = OUT_DIR + '/audio/' + kid
        os.makedirs(adir, exist_ok=True)
        for aid, meta in audio_entries.items():
            if meta.get('sample') == kid and os.path.exists(meta['file']):
                shutil.copyfile(meta['file'], adir + '/' + aid + '.mp3')
    # 视觉资产复制到包内，保持相对路径 assets/<rel>
    for a in asset_manifest_obj['assets']:
        if a['sample'] not in STAGE or a['status'] != 'READY':
            continue
        src = a['relative_path']
        if not os.path.exists(src):
            continue
        dst = OUT_DIR + '/assets/' + src
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
    # PWA 图标源复制到包内 icons/，供 manifest 与 apple-touch-icon 引用
    os.makedirs(OUT_DIR + '/icons', exist_ok=True)
    for name in PWA_ICONS:
        shutil.copyfile(PWA_ICON_DIR + '/' + name, OUT_DIR + '/icons/' + name)
    # 探险通行证勋章复制到包内 assets/medals/，供 app-reward.js 相对路径引用
    os.makedirs(OUT_DIR + '/assets/medals', exist_ok=True)
    for key in MEDAL_KEYS:
        shutil.copyfile(MEDAL_DIR + '/medal-' + key + '.webp', OUT_DIR + '/assets/medals/medal-' + key + '.webp')
    local_manifest = json.loads(json.dumps(asset_manifest_obj))
    for a in local_manifest['assets']:
        a['relative_path'] = './assets/' + a['relative_path']
    local_manifest_json = json.dumps(local_manifest, ensure_ascii=False, separators=(',', ':'))
    with open(OUT_DIR + '/manifest.webmanifest', 'w', encoding='utf-8') as f:
        f.write(MANIFEST)
    with open(OUT_DIR + '/sw.js', 'w', encoding='utf-8') as f:
        core_list = (['./', './index.html', './manifest.webmanifest'] + ['./icons/' + n for n in PWA_ICONS]
                     + ['./assets/medals/medal-' + k + '.webp' for k in MEDAL_KEYS]
                     + ['./content/' + r['id'] + '.js' for r in content_data['registry']])
        f.write(SW_JS.replace('CORE_PLACEHOLDER', json.dumps(core_list, ensure_ascii=False)))
    audio_json = json.dumps(build_audio_map(False), ensure_ascii=False, separators=(',', ':'))
    doc = html_doc(False, local_manifest_json, audio_json, '\n'.join(sample_tags))
    with open(OUT_DIR + '/index.html', 'w', encoding='utf-8') as f:
        f.write(doc)
    report('目录包 ' + OUT_DIR, len(doc.encode('utf-8')) // 1024, sum(1 for v in audio_entries.values() if os.path.exists(v['file'])), len(sample_tags), len(local_manifest['assets']))


def build_single(asset_manifest_obj):
    content_script, manifest_copy = build_content_script(asset_manifest_obj)
    audio_json = json.dumps(build_audio_map(True), ensure_ascii=False, separators=(',', ':'))
    doc = html_doc(True, manifest_copy, audio_json, '<script>\n' + content_script + '\n</script>')
    with open(OUT_SINGLE, 'w', encoding='utf-8') as f:
        f.write(doc)
    report('单文件备份 ' + OUT_SINGLE, len(doc.encode('utf-8')) // 1024, sum(1 for v in audio_entries.values() if os.path.exists(v['file'])), doc.count('<div') == doc.count('</div>'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--single', action='store_true', help='生成单文件离线备份 HTML')
    args = parser.parse_args()
    asset_manifest_obj = json.loads(asset_manifest)
    if args.single:
        build_single(asset_manifest_obj)
    else:
        build_dir(asset_manifest_obj)
