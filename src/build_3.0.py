# -*- coding: utf-8 -*-
# [INPUT]: 依赖 backups 下的 2.0 视觉工作副本、style-3.0.css、data/content.js、data/audio-map.json、data/audio/*.mp3、assets/ 资产清单与管理器
# [OUTPUT]: 生成单文件离线交付 HISTORY_HIGHWAY_3.0.html，并向标准输出报告产物大小与内嵌音频数
# [POS]: src/ 的唯一构建入口，按 STAGE 阶段开关注入已开放样板的数据与音频，保留 2.0 视觉基线与工具条
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""组装 HISTORY_HIGHWAY_3.0.html：复用 2.0 视觉体系 + 三空间架构 + 结构化数据 + 真实音频映射"""
import json, os, base64, re

BASE = 'backups/HISTORY_HIGHWAY_2.0_workcopy_20261224.html'  # 保留2.0全部功能与视觉体系
OUT = 'HISTORY_HIGHWAY_3.0.html'
STAGE = 'A'  # 本阶段仅开放样板A；下一阶段确认后改为 'AB' 即可复用已就绪的B资产
base = open(BASE, encoding='utf-8').read()

# 提取复用的 2.0 CSS 与 顶栏 tools
style_start = base.find('<style>'); style_end = base.find('</style>') + len('</style>')
css20 = base[style_start + len('<style>'):style_end - len('</style>')]
css30 = open('style-3.0.css', encoding='utf-8').read()
content_js = open('data/content.js', encoding='utf-8').read()
app_js = open('src/app-3.0.js', encoding='utf-8').read()
asset_manifest = open('assets/asset-manifest.json', encoding='utf-8').read()
asset_manager = open('assets/asset-manager.js', encoding='utf-8').read()

# 结构化数据：按阶段只注入已开放样板
content_data = json.loads(content_js[content_js.find('{'):content_js.rfind('}')+1])
if STAGE == 'A':
    content_data['samples'] = {'A': content_data['samples']['A']}
content_json = json.dumps(content_data, ensure_ascii=False, separators=(',', ':'))

# 音频映射：ID -> base64 data URI（真实文件，缺失则不写入；按阶段过滤）
amap = json.load(open('data/audio-map.json', encoding='utf-8'))
audio_obj = {}
for aid, meta in amap['audio'].items():
    if STAGE == 'A' and meta.get('sample') != 'A':
        continue
    p = meta['file']
    if os.path.exists(p):
        b64 = base64.b64encode(open(p, 'rb').read()).decode('ascii')
        audio_obj[aid] = {'data': 'data:audio/mpeg;base64,' + b64, 'kind': meta['kind'], 'status': 'READY'}
    else:
        audio_obj[aid] = {'data': None, 'kind': meta['kind'], 'status': 'MISSING_AUDIO'}
audio_json = json.dumps(audio_obj, ensure_ascii=False, separators=(',', ':'))

# 2.0 的视觉资产 CSS 中 .asset-* 规则在 css20 里已有（工作副本含视觉资产机制）
# 顶部三空间导航（复用 2.0 tools 按钮风格）
SPACENAV = '''<div class="spacenav"><div class="spacenav-in">
  <span class="spacenav-title">HISTORY HIGHWAY 3.0</span>
  <button class="spacebtn active" data-space="george"><span class="snum">1</span>George 学习空间</button>
  <button class="spacebtn" data-space="parent"><span class="snum">2</span>家长陪练空间</button>
  <button class="spacebtn" data-space="network"><span class="snum">3</span>知识网络空间</button>
  <span class="spacenav-hint">先听懂 → 再讲清 → 再连接 → 最后写出来</span>
</div></div>'''

# 复用 2.0 顶栏但精简为全局工具条
TOPBAR = '''<div class="topbar"><div class="topbar-in">
  <div class="brand"><div class="brand-mark">HH</div>
    <div class="brand-txt"><b>HISTORY HIGHWAY 3.0</b><span>George 历史知识高速公路 · 七年级中国历史</span></div></div>
  <div class="tools">
    <span class="fs-ctrl"><button class="tbtn" id="fontMinusBtn" title="缩小字号">A−</button><span class="fs-label" id="fontLabel">A</span><button class="tbtn" id="fontBtn" title="放大字号">A+</button></span>
    <button class="tbtn" id="focusBtn" title="专注模式">专注</button>
    <button class="tbtn" id="printBtn" title="打印">打印</button>
  </div>
</div></div>'''

# ---------- George 学习空间 ----------
GEORGE = '''<section class="space active" id="space-george"><div class="wrap"><div class="bento">
  <div class="card today-card span-12">
    <div class="kicker"><span class="dot"></span>George 学习空间 · 今日探索</div>
    <h2>今天，你想走哪条历史高速公路？</h2>
    <p>戴上耳机听故事，做完实验自己讲，卡住了逐级看提示。所有标题与说明都是文字，音频缺失也能继续学。</p>
    <div class="sample-pick" id="georgePick">
      <button class="pick active" data-sample="A">
        <div class="pk-tag">样板 A · 制度治理线</div>
        <div class="pk-title">官位从哪里来？</div>
        <div class="pk-meta">第 4 / 5 / 6 / 9 课 · 5 幕播客 · 8 道闯关</div>
      </button>
      <button class="pick locked" data-sample="B">
        <div class="pk-tag">样板 B · 中外交流线</div>
        <div class="pk-title">丝绸之路：古代世界的高速公路</div>
        <div class="pk-meta">第 12 / 14 / 15 课</div>
        <span class="pk-lock">下一阶段开放</span>
      </button>
    </div>
  </div>
  <div id="georgeSample" class="span-12" style="display:contents"></div>
</div></div></section>'''

# ---------- 家长陪练空间 ----------
PARENT = '''<section class="space" id="space-parent"><div class="wrap"><div class="bento">
  <div class="card span-12" id="gateCard">
    <div class="kicker"><span class="dot"></span>家长陪练空间</div>
    <h2>请先确认：你是 George 的家长吗？</h2>
    <p>本空间包含完整播客讲稿、逐分钟陪练脚本、全部参考答案与观察记录表，供家长预习与陪练使用，请勿让孩子直接进入。</p>
    <button class="gate-btn" id="gateConfirm">我是家长，进入陪练空间</button>
    <div class="gate-disclaimer">说明：此确认门槛仅为前端防误触设计，用于避免孩子误点进入答案区，<b>不构成任何安全认证或身份验证</b>。</div>
  </div>
  <div id="gateContent" class="gate-content" style="display:contents">
    <div class="card span-12" style="padding:14px 24px">
      <button class="gate-lock-again" id="gateLock">锁定陪练空间</button>
      <div class="kicker"><span class="dot"></span>家长陪练空间 · 已解锁</div>
      <h3 style="margin:0">选择样板查看完整教学材料</h3>
      <div class="sample-pick" id="parentPick">
        <button class="pick active" data-sample="A"><div class="pk-tag">样板 A</div><div class="pk-title">官位从哪里来？</div></button>
        <button class="pick locked" data-sample="B"><div class="pk-tag">样板 B</div><div class="pk-title">丝绸之路</div><span class="pk-lock">下一阶段开放</span></button>
      </div>
    </div>
    <div id="parentSample" class="span-12" style="display:contents"></div>
    <!-- 复用 2.0 家长工具箱 -->
    <div class="card span-12"><div class="kicker"><span class="dot"></span>2.0 家长工具箱 · 通用方法</div><h2>八类设问路标与陪练红线</h2>
      <div class="chips"><span class="chip hi">地位</span><span class="chip hi">原因与目的</span><span class="chip hi">差异与比较</span><span class="chip hi">内容与措施</span><span class="chip hi">作用与影响</span><span class="chip hi">主要特点</span><span class="chip hi">历史启示</span><span class="chip hi">补充与深化</span></div>
      <div class="redline"><b>红线一：</b>严禁中途打断纠正错别字，先听完、先判断逻辑，最后统一做术语转译。</div>
      <div class="redline"><b>红线二：</b>禁止直接布置背诵和填写整张思维导图，导图只作通关后的核对表。</div>
      <div class="redline"><b>红线三：</b>材料题日常训练只练列提纲，不以长篇书写为主。</div>
    </div>
  </div>
</div></div></section>'''

# ---------- 知识网络空间 ----------
NETWORK = '''<section class="space" id="space-network"><div class="wrap"><div class="bento">
  <div class="card span-12"><div class="kicker"><span class="dot"></span>知识网络空间 · 真实数据关联</div>
    <h2>历史知识不是孤岛，而是一张高速公路网络</h2>
    <p>点击节点查看时间、人物、事件、因果与前后连接；连接状态由家长依据实际口头解释表现评定，不因点击自动升级。</p>
    <div class="sample-pick" id="networkPick">
      <button class="pick active" data-sample="A"><div class="pk-tag">样板 A</div><div class="pk-title">第 4 → 5 → 6 → 9 课</div></button>
      <button class="pick locked" data-sample="B"><div class="pk-tag">样板 B</div><div class="pk-title">第 12 → 14 → 15 课</div><span class="pk-lock">下一阶段开放</span></button>
    </div>
    <div id="networkSample"></div>
  </div>
  <!-- 复用 2.0 四条因果公路 + 六条横向线路 -->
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
    <div class="note" id="progSummary">已通车 0 / 20 课 · 本阶段仅升级样板 A、B，其余课程待确认后开发。</div></div>
</div></div></section>'''

# ---------- 复用 2.0 全局工具 JS（字号/专注/打印/公路展开/20课进度） ----------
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
    document.getElementById('progSummary').textContent='已通车 '+done.length+' / 20 课 · 本阶段仅升级样板 A、B，其余课程待确认后开发。';}
  try{var p=JSON.parse(localStorage.getItem('hh3_prog')||'[]');document.querySelectorAll('.pcell').forEach(function(c){if(p.indexOf(c.dataset.lesson)>=0)c.classList.add('done')});saveProg();}catch(e){}
})();'''

FOOTER = '''<footer><b>HISTORY HIGHWAY 3.0 · George 历史知识高速公路</b>　|　统编人教版《中国历史 七年级 上册》2024年8月第1版<br>
本阶段：三空间架构 + 样板 A（样板 B 及剩余 18 课未开放）· 音频为真实神经语音，缺失时浏览器合成降级 · 家长确认门槛为前端防误触，非安全认证</footer>'''

# 组装完整文档
doc = '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HISTORY HIGHWAY 3.0 · George 历史知识高速公路</title>
<style>''' + css20 + '\n' + css30 + '''
</style></head><body>
''' + SPACENAV + '\n' + TOPBAR + '\n' + GEORGE + '\n' + PARENT + '\n' + NETWORK + '\n' + FOOTER + '''
<script>
window.HH_ASSET_MANIFEST = ''' + asset_manifest + ''';
''' + asset_manager + '''
</script>
<script>
window.HH_DATA = ''' + content_json + ''';
window.HH_AUDIO = ''' + audio_json + ''';
</script>
<script>
''' + app_js + '''
</script>
<script>
''' + TOOLS_JS + '''
</script>
</body></html>'''

open(OUT, 'w', encoding='utf-8').write(doc)
print('生成:', OUT, len(doc.encode('utf-8'))//1024, 'KB')
print('内嵌真实音频数:', sum(1 for v in audio_obj.values() if v['data']))
print('div开闭:', doc.count('<div'), doc.count('</div>'))
