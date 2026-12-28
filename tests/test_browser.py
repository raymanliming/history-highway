# -*- coding: utf-8 -*-
# [INPUT]: 依赖 websocket-client 驱动本机 Chrome CDP，读取命令行 HTML 文件名与样板代号，访问 file:// 页面
# [OUTPUT]: 执行三空间与隔离断言（含样板A真实WebP加载校验、探险通行证奖励记分校验与字号按钮组边界校验），退出码 0 表示全过，1 表示存在失败项
# [POS]: tests/ 的单样板浏览器交互测试，验证 George 空间零答案泄漏、播客控件、家长 PIN 门槛与进度持久化
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""真实浏览器交互测试（Chrome DevTools Protocol）。
用法：python test_browser.py <html文件名> [A|B]
启动 Chrome 无头实例，实际点击与断言，不伪造结果。"""
import sys, os, json, time, shutil, tempfile, subprocess, urllib.request
import websocket

HTML = sys.argv[1] if len(sys.argv) > 1 else 'HISTORY_HIGHWAY_3.0.html'
SAMPLE = sys.argv[2] if len(sys.argv) > 2 else 'A'
PORT = 9333
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
url = 'file:///' + os.path.abspath(HTML).replace('\\', '/')
PROFILE_DIR = tempfile.mkdtemp(prefix='hh-cdp-')

proc = subprocess.Popen([
    CHROME, '--headless', '--disable-gpu', '--no-sandbox',
    f'--remote-debugging-port={PORT}', '--user-data-dir=' + PROFILE_DIR,
    '--window-size=1440,1000', url
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def get_ws():
    for _ in range(50):
        try:
            tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json', timeout=1))
            for t in tabs:
                if t.get('type') == 'page' and 'HISTORY' in t.get('url', ''):
                    return t['webSocketDebuggerUrl']
        except Exception:
            time.sleep(0.2)
    raise RuntimeError('无法连接 Chrome CDP')

ws = websocket.create_connection(get_ws(), timeout=15)
mid = [0]
def cmd(method, params=None):
    mid[0] += 1
    ws.send(json.dumps({'id': mid[0], 'method': method, 'params': params or {}}))
    while True:
        msg = json.loads(ws.recv())
        if msg.get('id') == mid[0]:
            return msg

def ev(expr):
    r = cmd('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True})
    return r.get('result', {}).get('result', {}).get('value')

def wait_ready(expr, timeout=15.0):
    end = time.time() + timeout
    while time.time() < end:
        if ev(expr):
            return True
        time.sleep(0.2)
    return False

results = []
def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '|', name, ('| '+str(detail)) if detail else '')

time.sleep(1.0)
# 清除上次测试残留的本地状态，保证确定性
ev("localStorage.clear();sessionStorage.clear()")
cmd('Page.reload')
wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
# 1. 三空间存在与默认激活
check('三空间入口与使用说明入口存在', ev("document.querySelectorAll('.spacebtn').length") == int('4') and ev("!!document.querySelector('.spacebtn[data-space=\"guide\"]')"))
check('默认George空间激活', ev("document.getElementById('space-george').classList.contains('active')"))

# 2. George空间不含参考答案 / 家长讲稿 / 答案性提示
g = ev("document.getElementById('space-george').innerText")
ansA = ev("window.HH_DATA.samples.A.feynman.map(q=>q.answer)")
leak = [a for a in ansA if a in g]
check('George空间不含任何费曼参考答案', len(leak) == 0, f'泄漏{len(leak)}条')
check('George空间不含家长逐分钟脚本', '逐分钟陪练脚本' not in g)
check('George空间不含常见误解/观察表', '家长观察记录表' not in g and '常见误解与纠偏' not in g)

# 3. 分幕播客
check('播客5幕标签', ev("document.querySelectorAll('#georgeSample .act-tab').length") == 5)
check('默认不自动播放', ev("document.getElementById('podStatus').textContent") == '就绪')
# 语速调节
ev("document.querySelector('[data-rate=\"1.25\"]').click()")
check('语速按钮可切换', ev("document.querySelector('[data-rate=\"1.25\"]').classList.contains('on')"))
# 切幕
ev("document.querySelector('.act-tab[data-act=\"2\"]').click()")
check('切幕生效', ev("document.querySelector('.act-panel[data-act=\"2\"]').classList.contains('active')"))
# 暂停/继续/停止按钮存在
check('播放/暂停/继续/停止/文字显隐控件齐全',
      ev("['playall','pause','resume','stop','toggletext'].every(c=>!!document.querySelector('[data-pod=\"'+c+'\"]'))"))

# 4. 费曼8题 + 两级提示 + 自评
fq = ev("document.querySelectorAll('#georgeSample .fq-card').length")
check('费曼8道题', fq == 8, fq)
ev("document.querySelector('[data-hint=\"1\"]').click()")
check('一级提示展开', ev("document.querySelector('.hint-box[id^=\"h1-\"]').classList.contains('show')"))
ev("document.querySelector('[data-hint=\"2\"]').click()")
check('二级提示展开', ev("document.querySelector('.hint-box[id^=\"h2-\"]').classList.contains('show')"))
ev("document.querySelector('[data-rate-val=\"got\"]').click()")
check('自评按钮写入进度', ev("JSON.parse(localStorage.getItem('hh3_state_v1')).fq_A_F1") == 'got')

# 5. 真实音频映射
n_audio = ev("Object.values(window.HH_AUDIO).filter(a=>a.status==='READY').length")
check('真实音频全部READY', n_audio == ev("Object.keys(window.HH_AUDIO).length") and n_audio > 0, n_audio)
check('音频唯一ID映射存在', ev("!!window.HH_AUDIO['A_POD_1'] && !!window.HH_AUDIO['A_F1']"))

# 6. 家长确认门槛 + 隔离
ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
check('家长门槛默认显示', ev("getComputedStyle(document.getElementById('gateCard')).display") != 'none')
check('门槛声明非服务器级安全认证', '不构成服务器级安全认证' in ev("document.getElementById('gateCard').innerText"))
check('未解锁时家长内容display:none且无答案DOM', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none' and ev("document.getElementById('parentSample').innerText.trim()") == '')
ev("document.getElementById('gatePin').value='135790';document.getElementById('gatePin2').value='135790';document.getElementById('gateConfirm').click()")
check('设PIN后解锁', ev("document.getElementById('gateContent').classList.contains('unlocked')"))
p = ev("document.getElementById('parentSample').innerText")
check('家长空间含参考答案', ev("window.HH_DATA.samples.A.feynman[0].answer") in p)
check('家长空间含逐分钟脚本', '逐分钟陪练脚本' in p)
check('家长空间含答案朗读按钮', ev("document.querySelectorAll('#parentSample [data-ans]').length") == 8)

# 7. 知识网络真实关联
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
check('知识节点4个', ev("document.querySelectorAll('#networkSample .kn-node').length") == 4)
check('连接标签含真实因果', '生产力发展' in ev("document.getElementById('networkSample').innerText") or '诸侯势力增强' in ev("document.getElementById('networkSample').innerText"))
ev("document.querySelector('#networkSample .kn-node[data-node=\"K_L06\"]').click()")
check('节点详情显示商鞅变法', '商鞅' in ev("document.getElementById('knDetail').innerText"))
ev("document.querySelector('#knDetail [data-m=\"3\"]').click()")
check('掌握状态写入进度', ev("JSON.parse(localStorage.getItem('hh3_state_v1')).kn_K_L06") == 3)

# 使用说明栏目：设计思路、孩子步骤、家长步骤静态展示，不泄漏参考答案
ev("document.querySelector('.spacebtn[data-space=\"guide\"]').click()")
g_txt = ev("document.getElementById('space-guide').innerText")
check('使用说明栏目激活并含三板块', ev("document.getElementById('space-guide').classList.contains('active')") and '为什么把这个网站做成' in g_txt and '孩子怎么用' in g_txt and '家长怎么用' in g_txt)
check('使用说明不含参考答案', all(a not in g_txt for a in ansA))
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
check('从使用说明切回George空间', ev("document.getElementById('space-george').classList.contains('active')") and not ev("document.getElementById('space-guide').classList.contains('active')"))

# 8. 进度刷新持久化
cmd('Page.reload')
wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后自评保留', ev("JSON.parse(localStorage.getItem('hh3_state_v1')).fq_A_F1") == 'got')
check('刷新后同标签页解锁态保留', ev("sessionStorage.getItem('hh3_parent_unlocked_v1')") == '1')

# 视觉资产（样板A的WebP已生成并放入目录，应为READY，无破图）
n_slots = ev("document.querySelectorAll('.asset-slot[data-asset-id]').length")
n_ready = ev("document.querySelectorAll('[data-asset-status=\"READY\"]').length")
check('样板A视觉资产全部READY', n_slots > 0 and n_ready == n_slots, f'{n_ready}/{n_slots}')
check('真实img全部加载', ev("document.querySelectorAll('img.asset-img').length") == n_slots)
check('无破图img', ev("[].every.call(document.querySelectorAll('img.asset-img'), i=>i.complete && i.naturalWidth>0)"))

# 历史场景图廊：点击图片弹出放大层显示标题与详细说明；下一张切换（示意图出徽标）、点图放大、Esc 关闭
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id=\"A01\"]').click()")
wait_ready("(function(){var i=document.querySelector('#assetLightbox .alight-img');return !!i && i.complete && i.naturalWidth>0})()")
check('图廊点击图片弹出放大层', ev("!!document.getElementById('assetLightbox') && !document.getElementById('assetLightbox').hidden && document.body.classList.contains('alight-open')"))
check('灯箱显示标题与详细说明', ev("document.getElementById('assetLightbox').querySelector('.alight-title').textContent") == ev("window.HHAssets.get('A01').purpose") and ev("document.getElementById('assetLightbox').querySelector('.alight-detail').textContent") == ev("window.HHAssets.get('A01').detail") and len(ev("window.HHAssets.get('A01').detail") or '') >= int('40'))
check('灯箱大图加载且非示意图不显徽标', ev("(function(){var i=document.querySelector('#assetLightbox .alight-img');return i.complete && i.naturalWidth>0 && document.querySelector('#assetLightbox .alight-badge').hidden})()"))
ev("document.querySelector('#assetLightbox [data-alight-next]').click()")
check('灯箱下一张切换到A02并显示示意图徽标', ev("document.getElementById('assetLightbox').getAttribute('data-asset-id')") == 'A02' and not ev("document.querySelector('#assetLightbox .alight-badge').hidden"))
ev("document.querySelector('#assetLightbox .alight-img').click()")
check('灯箱再点图片放大细看', ev("document.querySelector('#assetLightbox .alight-media').classList.contains('zoomed')"))
ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
check('灯箱按Esc关闭', ev("document.getElementById('assetLightbox').hidden") and not ev("document.body.classList.contains('alight-open')"))

# 奖励记分系统：探险通行证、里程、印章、灯箱「我讲了一遍」与持久化（T22—T37）
check('奖励：通行证卡片位于George空间顶部且含里程与40枚印章墙', ev("(function(){var p=document.getElementById('rewardPass');var g=document.getElementById('space-george');if(!p||!g.contains(p))return false;var gm=document.getElementById('georgeSample');return !!(p.compareDocumentPosition(gm)&4)&&p.innerText.indexOf('探险通行证')>=0&&p.querySelectorAll('.pass-wall .seal').length===40&&p.querySelectorAll('.pass-group').length===8&&p.querySelectorAll('.pass-cur .seal').length===5})()"))
wait_ready("document.querySelectorAll('#rewardPass .seal.has-medal').length === 45 && [].every.call(document.querySelectorAll('#rewardPass .seal-medal'),function(i){return i.complete&&i.naturalWidth>0})")
check('奖励：五枚勋章图全部加载且回退单字印章隐藏', ev("document.querySelectorAll('#rewardPass .pass-cur .seal.has-medal .seal-medal').length") == int('5') and ev("document.querySelectorAll('#rewardPass .pass-wall .seal.has-medal').length") == int('40') and ev("[].every.call(document.querySelectorAll('#rewardPass .seal-medal'),function(i){return i.complete&&i.naturalWidth>0})") and ev("getComputedStyle(document.querySelector('#rewardPass .pass-cur .seal .seal-char')).display") == 'none')
check('奖励：费曼自评与点开节点已计里程15', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('15') and ev("document.querySelector('#rewardPass #passMileage').textContent") == '15')
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id=\"A01\"]').click()")
wait_ready("(function(){var lb=document.getElementById('assetLightbox');return !!lb&&!lb.hidden&&lb.getAttribute('data-asset-id')==='A01'})()")
check('奖励：灯箱出现我讲了一遍按钮', ev("(function(){var b=document.querySelector('#assetLightbox [data-alight-said]');return !!b&&b.textContent==='我讲了一遍'})()"))
ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
check('奖励：点我讲了一遍+5里程并toast提示', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('20') and ev("(function(){var t=document.getElementById('rewardToast');return !!t&&t.classList.contains('show')&&t.textContent.indexOf('＋5 里程')>=0})()") and ev("document.querySelector('#assetLightbox [data-alight-said]').textContent") == '✓ 我讲过了')
ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
check('奖励：重复点击我讲了一遍不叠加', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('20'))
ev("document.querySelector('#assetLightbox [data-alight-close]').click()")
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
for _nid in ['K_L04', 'K_L05', 'K_L09', 'K_L06']:
    ev("document.querySelector('#networkSample .kn-node[data-node=\"%s\"]').click()" % _nid)
check('奖励：样板A节点全点开得连因果章且重复节点不叠加', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('35') and ev("window.HH3.reward.stamps('A').node"))
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
for _fqid in ['A_F2', 'A_F3', 'A_F4', 'A_F5', 'A_F6', 'A_F7', 'A_F8']:
    ev("document.querySelector('#georgeSample .fq-card [data-fq=\"%s\"][data-rate-val=\"got\"]').click()" % _fqid)
check('奖励：8题费曼全部自评得开口章', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('105') and ev("window.HH3.reward.stamps('A').fq"))
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id=\"A02\"]').click()")
wait_ready("(function(){var lb=document.getElementById('assetLightbox');return !!lb&&!lb.hidden&&lb.getAttribute('data-asset-id')==='A02'})()")
for _k in range(int('4')):
    ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
    if _k < int('3'):
        ev("document.querySelector('#assetLightbox [data-alight-next]').click()")
ev("document.querySelector('#assetLightbox [data-alight-close]').click()")
check('奖励：5张图全讲一遍得看图讲述者章', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('125') and ev("window.HH3.reward.stamps('A').image"))
for _ai in ['0', '1', '2', '3', '4']:
    ev("document.querySelector('#georgeSample .act-tab[data-act=\"%s\"]').click()" % _ai)
    ev("document.querySelector('#georgeSample [data-pod=\"step\"]').click()")
    ev("(function(){var g=document.getElementById('stepPanel');while(!g.querySelector('[data-step=\"finish\"]')){g.querySelector('[data-step=\"next\"]').click();}g.querySelector('[data-step=\"finish\"]').click();g.querySelector('[data-step=\"exit\"]').click();})()")
check('奖励：5幕听完集齐4章触发公路通关+50总里程225', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('225') and ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).pass.A") == 1 and ev("document.querySelectorAll('#rewardPass .pass-cur .seal.on').length") == int('5') and ev("document.querySelectorAll('#rewardPass .pass-wall .seal.on').length") == int('5'))
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('奖励：刷新后里程与印章保留', ev("document.querySelector('#rewardPass #passMileage').textContent") == '225' and ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('225') and ev("document.querySelectorAll('#rewardPass .pass-wall .seal.on').length") == int('5'))

# 字号按钮组（初始 A 档，A− 禁用；A+ 逐级放大至 A++ 禁用；A− 逐级回落不越界）
check('字号初始档位A且A-禁用',
      ev("document.getElementById('fontLabel').textContent") == 'A'
      and ev("document.getElementById('fontMinusBtn').disabled") == True)
ev("document.getElementById('fontBtn').click()")
check('A+后档位A+且--fs=1.15',
      ev("document.getElementById('fontLabel').textContent") == 'A+'
      and ev("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()") == '1.15')
ev("document.getElementById('fontBtn').click()")
check('A++档位且A+禁用且--fs=1.3',
      ev("document.getElementById('fontLabel').textContent") == 'A++'
      and ev("document.getElementById('fontBtn').disabled") == True
      and ev("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()") == '1.3')
ev("document.getElementById('fontMinusBtn').click()")
ev("document.getElementById('fontMinusBtn').click()")
check('A-逐级回落至A不越界',
      ev("document.getElementById('fontLabel').textContent") == 'A'
      and ev("document.getElementById('fontMinusBtn').disabled") == True
      and ev("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()") == '1')

# 锁定与 PIN 保护复验
ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
ev("document.getElementById('gateLock').click()")
check('手动锁定后答案DOM被清空', ev("document.getElementById('parentSample').innerText.trim()") == '' and ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
ev("document.getElementById('gatePin').value='000000';document.getElementById('gateConfirm').click()")
check('错误PIN不能解锁', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('锁定后刷新仍需密码', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
ev("document.getElementById('gatePin').value='135790';document.getElementById('gateConfirm').click()")
check('正确PIN再次解锁', ev("getComputedStyle(document.getElementById('gateContent')).display") != 'none')

# 阅读友好模式与段落聚光灯
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
check('阅读友好开关存在', ev("!!document.getElementById('readBtn')"))
ev("document.getElementById('readBtn').click()")
check('阅读友好模式生效', ev("document.body.classList.contains('read-mode')") and ev("getComputedStyle(document.querySelector('#georgeSample .act-text p')).letterSpacing") != 'normal')
ev("document.getElementById('readBtn').click()")
check('阅读友好模式可关闭', ev("!document.body.classList.contains('read-mode')"))
check('聚光灯与只听模式按钮存在', ev("['spot','toggletext'].every(c=>!!document.querySelector('[data-pod=\"'+c+'\"]'))"))
ev("document.querySelector('#georgeSample .act-text p .mini-speak').click()")
check('播放段落触发聚光灯', ev("document.querySelector('#georgeSample .act-text.spot-on p.speaking') !== null"))
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
check('停止后聚光灯清除', ev("document.querySelectorAll('#georgeSample .act-text.spot-on').length") == 0)

# 模块拆分命名空间、生僻字注音与继续上次学习
check('前端模块挂载至HH3命名空间', ev("!!window.HH3 && ['renderGeorge','renderParent','renderNetwork','initPin'].every(function(k){return typeof window.HH3[k]==='function'})"))
check('George 含 ruby 注音', ev("document.querySelectorAll('#georgeSample .py-term rt').length > 0"))
py_term = ev("(function(){var el=document.querySelector('#georgeSample .act-text .py-term');if(!el)return '';var t=el.getAttribute('data-term');el.click();return t})()")
check('点击注音触发朗读状态', bool(py_term) and ('朗读：' + py_term) in ev("document.getElementById('podStatus').textContent"), py_term)
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
ev("document.querySelector('#georgeSample .act-tab[data-act=\"1\"]').click()")
ev("document.querySelectorAll('#georgeSample .act-panel[data-act=\"1\"] .act-text p')[0].querySelector('.mini-speak').click()")
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
check('继续上次学习入口显示样板与幕段', '继续上次学习' in ev("document.getElementById('resumeBox').innerText") and '样板 A' in ev("document.getElementById('resumeBox').innerText") and '第 1 段' in ev("document.getElementById('resumeBox').innerText"))
ev("document.getElementById('resumeBtn').click()")
check('点击继续高亮上次段落', ev("!!document.querySelector('#georgeSample .act-panel[data-act=\"1\"] .act-text p.resume-mark')") and '已回到上次学习' in ev("document.getElementById('podStatus').textContent"))

# 阅读尺、单步闯关与连续学习休息提醒
check('阅读尺与单步闯关按钮存在', ev("['ruler','step'].every(c=>!!document.querySelector('#georgeSample [data-pod=\"'+c+'\"]'))"))
ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').click()")
r_top0 = ev("parseFloat(document.querySelector('#georgeSample .act-panel.active .ruler-band').style.top)")
ev("document.querySelector('#georgeSample [data-ruler=\"down\"]').click()")
check('阅读尺开启并下移一行', r_top0 >= 0 and ev("parseFloat(document.querySelector('#georgeSample .act-panel.active .ruler-band').style.top)") > r_top0)
ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').click()")
check('阅读尺关闭移除横带', ev("document.querySelectorAll('#georgeSample .ruler-band').length") == 0)
ev("document.querySelector('#georgeSample .act-tab[data-act=\"0\"]').click()")
ev("document.querySelector('#georgeSample [data-pod=\"step\"]').click()")
step_total = ev("window.HH_DATA.samples.A.podcast.acts[0].paragraphs.length")
check('单步闯关一次只显示一步', ev("document.querySelector('#georgeSample .pod-player').classList.contains('step-on')") and ev("getComputedStyle(document.querySelector('#georgeSample .act-tabs')).display") == 'none' and ev("document.getElementById('stepCount').textContent") == f'第 1 / {step_total} 步')
ev("document.querySelector('#stepPanel [data-step=\"exit\"]').click()")
check('退出单步闯关恢复分幕', ev("!document.querySelector('#georgeSample .pod-player').classList.contains('step-on')") and ev("getComputedStyle(document.querySelector('#georgeSample .act-tabs')).display") != 'none')
ev("window.HH3.rest.tick(window.HH3.rest.now() + window.HH3.rest.LIMIT_MS + 1000)")
check('休息提醒到点弹出', ev("document.getElementById('restBanner').classList.contains('show')") and '20 分钟' in ev("document.getElementById('restBanner').innerText"))
ev("document.querySelector('#restBanner [data-rest=\"later\"]').click()")
check('继续学习后休息提醒关闭', ev("!document.getElementById('restBanner').classList.contains('show')") and ev("window.HH3.rest.elapsed()") == 0)

ws.close()
proc.terminate()
try: proc.wait(timeout=5)
except Exception: proc.kill()
shutil.rmtree(PROFILE_DIR, ignore_errors=True)

passed = sum(1 for _, c, _ in results if c)
print(f'\n=== 结果：{passed}/{len(results)} 通过 ===')
sys.exit(0 if passed == len(results) else 1)
