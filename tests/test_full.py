# -*- coding: utf-8 -*-
# [INPUT]: 依赖 websocket-client 驱动本机 Chrome CDP，读取目录包 HISTORY_HIGHWAY_3.0/index.html，访问 file:// 页面
# [OUTPUT]: 执行资产清单目录对应静态断言（样板目录编号与字母顺序对应、READY 与文件存在一致、detail 详细说明非空）与目录包样板 A—H 全开放下的三空间隔离、图廊点击放大层、外置音频真实解码加载、二十课节点与探险通行证奖励记分回归断言，退出码零表示全过，一表示失败
# [POS]: tests/ 的全量回归测试，供目录包主交付的全样板回归、外置音频真实可达与 2.0 功能保留验证调用
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""3.0 全量功能与回归测试（真实 Chrome CDP）。"""
import sys, os, json, time, shutil, tempfile, subprocess, urllib.request
import websocket

PORT = 9340
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
url = 'file:///' + os.path.abspath('HISTORY_HIGHWAY_3.0/index.html').replace('\\', '/')
PROFILE_DIR = tempfile.mkdtemp(prefix='hh-cdp-full-')
proc = subprocess.Popen([
    CHROME, '--headless', '--disable-gpu', '--no-sandbox',
    f'--remote-debugging-port={PORT}', '--user-data-dir=' + PROFILE_DIR,
    '--window-size=1440,1000', url
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def wsurl():
    for _ in range(50):
        try:
            for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json', timeout=1)):
                if t.get('type') == 'page' and 'HISTORY' in t.get('url', ''):
                    return t['webSocketDebuggerUrl']
        except Exception: pass
        time.sleep(0.2)
    raise RuntimeError('CDP连接失败')

ws = websocket.create_connection(wsurl(), timeout=15)
mid = [0]
def cmd(method, params=None):
    mid[0] += 1
    ws.send(json.dumps({'id': mid[0], 'method': method, 'params': params or {}}))
    while True:
        m = json.loads(ws.recv())
        if m.get('id') == mid[0]: return m
def ev(e):
    return cmd('Runtime.evaluate', {'expression': e, 'returnByValue': True, 'awaitPromise': True}).get('result', {}).get('result', {}).get('value')

results = []
def wait_ready(expr, timeout=15.0):
    end = time.time() + timeout
    while time.time() < end:
        if ev(expr):
            return True
        time.sleep(0.2)
    return False

def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '|', name, ('| '+str(detail)) if detail else '')

# 资产清单与样板目录一一对应（编号与 A—H 字母顺序一致）：目录命名、目录与提示词/README 存在、READY 与目标文件真实存在一致
_manifest = json.load(open('assets/asset-manifest.json', encoding='utf-8'))
_order = 'ABCDEFGH'
_bad_dir, _bad_path, _bad_file, _bad_doc = [], [], [], []
for _a in _manifest['assets']:
    _prefix = '%02d_样板%s_' % (_order.index(_a['sample']) + 1, _a['sample'])
    _dir = os.path.join(_manifest['asset_root'], _a['directory'])
    if not _a['directory'].startswith(_prefix) or not os.path.isdir(_dir):
        _bad_dir.append(_a['asset_id'] + ':' + _a['directory'])
    if _a['relative_path'] != _manifest['asset_root'] + '/' + _a['directory'] + '/' + _a['target_filename']:
        _bad_path.append(_a['asset_id'])
    if (_a['status'] == 'READY') != os.path.isfile(os.path.join(_dir, _a['target_filename'])):
        _bad_file.append(_a['asset_id'] + ':' + _a['status'])
    if not os.path.isfile(_dir + '_图片生成提示词.md') or not os.path.isfile(os.path.join(_dir, 'README_素材放置说明.txt')):
        _bad_doc.append(_a['asset_id'])
check('资产清单目录编号与样板字母一一对应且目录存在', not _bad_dir, _bad_dir)
check('资产清单 relative_path 由根目录/目录/目标文件名拼成', not _bad_path, _bad_path)
check('资产清单 READY 与目标文件真实存在一致', not _bad_file, _bad_file)
check('资产清单每个样板目录有提示词文件与README', not _bad_doc, _bad_doc)
_bad_detail = [_a['asset_id'] for _a in _manifest['assets'] if not _a.get('detail') or len(_a['detail']) < int('40')]
check('资产清单每条资产含详细文字说明detail', not _bad_detail, _bad_detail)

time.sleep(1.0)
ev("localStorage.clear();sessionStorage.clear()"); cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")

# 家长 PIN 门槛：默认隐藏、DOM 不渲染答案、首次设密码、错误密码拦截、锁定清空 DOM
TEST_PIN = '246810'
ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
check('未设密码前门槛标题为首次设密码', '设置家长密码' in ev("document.getElementById('gateTitle').textContent"))
check('未解锁时gateContent计算样式为display:none', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
check('未解锁时parentSample无答案DOM', ev("document.getElementById('parentSample').innerText.trim()") == '')
ev(f"document.getElementById('gatePin').value='{TEST_PIN}';document.getElementById('gatePin2').value='111111';document.getElementById('gateConfirm').click()")
check('两次密码不一致拒绝解锁', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
ev(f"document.getElementById('gatePin').value='{TEST_PIN}';document.getElementById('gatePin2').value='{TEST_PIN}';document.getElementById('gateConfirm').click()")
check('设密码成功后解锁', ev("document.getElementById('gateContent').classList.contains('unlocked')"))
auth_ls = ev("localStorage.getItem('hh3_parent_auth_v1')")
check('localStorage只存哈希不存明文密码', bool(auth_ls) and TEST_PIN not in auth_ls)
check('解锁态不在localStorage持久化', ev("localStorage.getItem('hh3_state_v1')") is None or ev("!(JSON.parse(localStorage.getItem('hh3_state_v1')).parentConfirmed)"))
ev("document.getElementById('gateLock').click()")
check('点锁定后内容区隐藏且DOM清空', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none' and ev("document.getElementById('parentSample').innerText.trim()") == '')
ev("document.getElementById('gatePin').value='999999';document.getElementById('gateConfirm').click()")
check('错误密码拒绝解锁', ev("getComputedStyle(document.getElementById('gateContent')).display") == 'none')
ev(f"document.getElementById('gatePin').value='{TEST_PIN}';document.getElementById('gateConfirm').click()")
check('正确密码重新解锁', ev("getComputedStyle(document.getElementById('gateContent')).display") != 'none')
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")

check('三空间入口与使用说明入口', ev("document.querySelectorAll('.spacebtn').length") == int('4') and ev("!!document.querySelector('.spacebtn[data-space=\"guide\"]')"))
check('默认George空间', ev("document.getElementById('space-george').classList.contains('active')"))

for S in ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']:
    # George 空间切换到该样板
    ev(f"document.querySelector('#georgePick [data-sample=\"{S}\"]').click()")
    g = ev("document.getElementById('space-george').innerText")
    ans = ev(f"window.HH_DATA.samples['{S}'].feynman.map(q=>q.answer)")
    leak = [a for a in ans if a in g]
    check(f'样板{S} George空间无参考答案泄漏', len(leak) == 0, f'泄漏{len(leak)}')
    check(f'样板{S} 播客5幕', ev("document.querySelectorAll('#georgeSample .act-tab').length") == 5)
    check(f'样板{S} 费曼8题', ev("document.querySelectorAll('#georgeSample .fq-card').length") == 8)
    # 样板A—H视觉资产全部READY（图片预探测异步完成，先等待再断言）
    wait_ready("(function(){var a=document.querySelectorAll('#georgeSample .asset-slot[data-asset-id]');return a.length > 0 && document.querySelectorAll('#georgeSample .asset-slot[data-asset-status=\"READY\"]').length === a.length})()")
    n_slots = ev("document.querySelectorAll('#georgeSample .asset-slot[data-asset-id]').length")
    check(f'样板{S} 视觉资产全部READY', n_slots == int('5') and ev("document.querySelectorAll('#georgeSample .asset-slot[data-asset-status=\"READY\"]').length") == n_slots)
    check(f'样板{S} 真实img无破图', ev("[].every.call(document.querySelectorAll('img.asset-img'), i=>i.complete && i.naturalWidth>0)"))
    # 历史场景图廊：点击第一张图片弹出放大层并显示标题与详细说明，点图放大细看，下一张切换，Esc 关闭
    _first = ev("(function(){var s=document.querySelector('#georgeSample .asset-slot[data-asset-id]');return s?s.getAttribute('data-asset-id'):''})()")
    ev("document.querySelector('#georgeSample .asset-slot[data-asset-id]').click()")
    wait_ready("(function(){var i=document.querySelector('#assetLightbox .alight-img');return !!i && i.complete && i.naturalWidth>0})()")
    _lb = ev("(function(){var lb=document.getElementById('assetLightbox');var a=window.HHAssets.get('%s');return {open:!!lb&&!lb.hidden&&document.body.classList.contains('alight-open'),id:lb?lb.getAttribute('data-asset-id'):'',title:lb?lb.querySelector('.alight-title').textContent:'',detail:lb?lb.querySelector('.alight-detail').textContent:'',img:lb?lb.querySelector('.alight-img').naturalWidth:0,badge:lb?!lb.querySelector('.alight-badge').hidden:false,count:lb?lb.querySelector('.alight-count').textContent:'',expTitle:a.purpose,expDetail:a.detail,expBadge:!!a.schematic}})()" % _first)
    check(f'样板{S} 点击图廊图片弹出放大层并显示标题与详细说明', _lb['open'] and _lb['id'] == _first and _lb['title'] == _lb['expTitle'] and _lb['detail'] == _lb['expDetail'] and _lb['img'] > 0 and _lb['badge'] == _lb['expBadge'] and _lb['count'].startswith('1 /'), _lb)
    ev("document.querySelector('#assetLightbox .alight-img').click()")
    check(f'样板{S} 灯箱内再点图片切换放大细看', ev("document.querySelector('#assetLightbox .alight-media').classList.contains('zoomed')"))
    ev("document.querySelector('#assetLightbox [data-alight-next]').click()")
    check(f'样板{S} 灯箱下一张切换', ev("document.querySelector('#assetLightbox').getAttribute('data-asset-id')") != _first and ev("document.querySelector('#assetLightbox .alight-count').textContent").startswith('2 /'))
    ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
    check(f'样板{S} 灯箱按Esc关闭且恢复页面滚动', ev("document.getElementById('assetLightbox').hidden") and not ev("document.body.classList.contains('alight-open')"))
    check(f'样板{S} 默认不自动播放', ev("document.getElementById('podStatus').textContent") == '就绪')
    # 一级/二级提示
    ev("document.querySelector('[data-hint=\"1\"]').click()")
    ev("document.querySelector('[data-hint=\"2\"]').click()")
    check(f'样板{S} 两级提示可展开', ev("document.querySelectorAll('.hint-box.show').length") == 2)
    # 语速/切幕
    ev("document.querySelector('[data-rate=\"0.75\"]').click()")
    check(f'样板{S} 语速调节', ev("document.querySelector('[data-rate=\"0.75\"]').classList.contains('on')"))
    ev("document.querySelector('.act-tab[data-act=\"3\"]').click()")
    check(f'样板{S} 切幕', ev("document.querySelector('.act-panel[data-act=\"3\"]').classList.contains('active')"))
    # 家长空间（已解锁）
    ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
    ev(f"document.querySelector('#parentPick [data-sample=\"{S}\"]').click()")
    p = ev("document.getElementById('parentSample').innerText")
    check(f'样板{S} 家长含参考答案', ev(f"window.HH_DATA.samples['{S}'].feynman[0].answer") in p)
    check(f'样板{S} 家长含逐分钟脚本', '逐分钟陪练脚本' in p)
    check(f'样板{S} 家长含完整讲稿', '完整播客讲稿' in p)
    check(f'样板{S} 家长8个答案朗读按钮', ev("document.querySelectorAll('#parentSample [data-ans]').length") == 8)
    # 知识网络
    ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
    ev(f"document.querySelector('#networkPick [data-sample=\"{S}\"]').click()")
    expect_n = {'A': 4, 'B': 3, 'C': 4, 'D': 4, 'E': 4, 'F': 3, 'G': 5, 'H': 3}[S]
    check(f'样板{S} 知识节点{expect_n}个', ev("document.querySelectorAll('#networkSample .kn-node').length") == expect_n)
    check(f'样板{S} 节点详情可展开', ev("document.getElementById('knDetail').classList.contains('show')"))

# 音频映射与真实文件
n_ready = ev("Object.values(window.HH_AUDIO).filter(a=>a.status==='READY').length")
check('真实音频全部READY', n_ready == ev("Object.keys(window.HH_AUDIO).length"), n_ready)
check('无MISSING_AUDIO', ev("Object.values(window.HH_AUDIO).filter(a=>a.status==='MISSING_AUDIO').length") == 0)
# 真实音频文件按需可达解码：每样板抽首幕整段与首题答案，确认非 404 且能读出音频时长
probe_expr = "(async function(){var ids=[];['A','B','C','D','E','F','G','H'].forEach(function(s){ids.push(s+'_POD_1',s+'_F1')});var bad=[];for(var i=0;i<ids.length;i++){var ok=await new Promise(function(res){var a=new Audio();a.preload='metadata';var done=false;a.onloadedmetadata=function(){if(!done){done=true;res(a.duration>0)}};a.onerror=function(){if(!done){done=true;res(false)}};a.src=window.HH_AUDIO[ids[i]].src});if(!ok)bad.push(ids[i]+':'+window.HH_AUDIO[ids[i]].src)}return bad})()"
check('抽样真实音频文件可加载解码', ev(probe_expr) == [], ev(probe_expr))

# 2.0 功能保留回归
check('四条因果公路', ev("document.querySelectorAll('.road[data-road]').length") == 4)
check('20课进度网格', ev("document.querySelectorAll('#progGrid .pcell').length") == 20)
check('字号/专注/打印工具', ev("['fontBtn','focusBtn','printBtn'].every(id=>!!document.getElementById(id))"))
# 阅读友好模式与段落聚光灯（阅读障碍+专注力辅助）
check('阅读友好开关存在', ev("!!document.getElementById('readBtn')"))
ev("document.getElementById('readBtn').click()")
pstyle = "getComputedStyle(document.querySelector('#georgeSample .act-text p'))"
check('阅读友好模式开启并生效', ev("document.body.classList.contains('read-mode')") and ev("localStorage.getItem('hh3_read_mode_v1')") == '1' and ev(pstyle + ".letterSpacing") != 'normal' and ev(pstyle + ".maxWidth") != 'none')
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后阅读友好模式保持', ev("document.body.classList.contains('read-mode')"))
ev("document.getElementById('readBtn').click()")
check('阅读友好模式可关闭', ev("!document.body.classList.contains('read-mode')") and ev("localStorage.getItem('hh3_read_mode_v1')") == '0')
check('聚光灯开关存在且默认开', ev("document.querySelector('[data-pod=\"spot\"]').textContent") == '聚光灯：开')
ev("document.querySelector('#georgeSample .act-text p .mini-speak').click()")
check('播放段落触发聚光灯', ev("document.querySelector('#georgeSample .act-text.spot-on p.speaking') !== null"))
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
check('停止后聚光灯清除', ev("document.querySelectorAll('#georgeSample .act-text.spot-on').length") == 0)
ev("document.querySelector('#georgeSample [data-pod=\"toggletext\"]').click()")
check('只听模式隐藏非当前段', ev("document.querySelector('#georgeSample .act-text').classList.contains('hidden-text')") and ev("getComputedStyle(document.querySelectorAll('#georgeSample .act-text p')[1]).display") == 'none')
ev("document.querySelector('#georgeSample [data-pod=\"toggletext\"]').click()")
check('只听模式可切回显示文字', ev("!document.querySelector('#georgeSample .act-text').classList.contains('hidden-text')"))
ev("document.querySelector('#georgeSample [data-pod=\"spot\"]').click()")
check('聚光灯可关闭并持久化', ev("document.querySelector('#georgeSample [data-pod=\"spot\"]').textContent") == '聚光灯：关' and ev("localStorage.getItem('hh3_spot_v1')") == '0')
ev("document.querySelector('#georgeSample [data-pod=\"spot\"]').click()")

# 模块拆分（window.HH3 命名空间）与生僻字注音、点击朗读
check('前端模块挂载至HH3命名空间', ev("!!window.HH3 && ['renderGeorge','renderParent','renderNetwork','initPin','start'].every(function(k){return typeof window.HH3[k]==='function'})"))
check('注音表已注入且读音正确', ev("window.HH_DATA.pinyin && window.HH_DATA.pinyin['商鞅'] && window.HH_DATA.pinyin['商鞅'].join(' ') === 'shāng yāng'"))
check('George段落含ruby注音', ev("document.querySelectorAll('#georgeSample .act-text .py-term').length > 0 && document.querySelectorAll('#georgeSample .act-text .py-term rt').length > 0"))
check('注音只作用于George空间', ev("document.querySelectorAll('#parentSample .py-term').length === 0 && document.querySelectorAll('#networkSample .py-term').length === 0"))
py_term = ev("(function(){var el=document.querySelector('#georgeSample .act-text .py-term');if(!el)return '';var t=el.getAttribute('data-term');el.click();return t})()")
check('点击注音触发朗读状态', bool(py_term) and ('朗读：' + py_term) in ev("document.getElementById('podStatus').textContent"), py_term)
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")

# 继续上次学习（记录样板/幕/段并一键回到原位）
ev("document.querySelector('#georgePick [data-sample=\"A\"]').click()")
ev("document.querySelector('#georgeSample .act-tab[data-act=\"2\"]').click()")
ev("document.querySelectorAll('#georgeSample .act-panel[data-act=\"2\"] .act-text p')[1].querySelector('.mini-speak').click()")
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
rtext = ev("document.getElementById('resumeBox').innerText")
check('继续上次学习入口显示样板与幕段', '继续上次学习' in rtext and '样板 A' in rtext and '第 2 段' in rtext)
check('上次位置写入进度键', ev("JSON.stringify(JSON.parse(localStorage.getItem('hh3_state_v1')).last)") == '{"sample":"A","act":2,"par":1}')
ev("document.querySelector('#georgePick [data-sample=\"B\"]').click()")
check('切换样板后继续入口仍指向上次位置', '样板 A' in ev("document.getElementById('resumeBox').innerText"))
ev("document.getElementById('resumeBtn').click()")
check('点击继续回到原样板原幕', ev("document.querySelector('#georgePick .pick.active').dataset.sample") == 'A' and ev("document.querySelector('#georgeSample .act-tab.active').getAttribute('data-act')") == '2')
check('点击继续高亮上次段落', ev("!!document.querySelector('#georgeSample .act-panel[data-act=\"2\"] .act-text p.resume-mark')") and '已回到上次学习' in ev("document.getElementById('podStatus').textContent"))
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后继续上次学习入口保留', '样板 A' in ev("document.getElementById('resumeBox').innerText"))

# 阅读尺（当前行横带跟随朗读段落，可点行或 ▲▼ 换行，偏好持久化）
check('阅读尺按钮存在且默认关', ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').textContent") == '阅读尺：关' and ev("document.querySelectorAll('#georgeSample .ruler-band').length") == 0)
ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').click()")
check('开启阅读尺显示横带与换行按钮', ev("document.querySelector('#georgeSample .act-panel.active .act-text').classList.contains('ruler-on')") and ev("!!document.querySelector('#georgeSample .act-panel.active .ruler-band')") and ev("document.querySelector('#georgeSample .ruler-nav').classList.contains('show')") and ev("localStorage.getItem('hh3_ruler_v1')") == '1')
r_top0 = ev("parseFloat(document.querySelector('#georgeSample .act-panel.active .ruler-band').style.top)")
check('阅读尺定位到第一行', r_top0 >= 0 and ev("document.querySelector('#georgeSample .act-panel.active .act-text p.ruler-cur') !== null"))
ev("document.querySelector('#georgeSample [data-ruler=\"down\"]').click()")
r_top1 = ev("parseFloat(document.querySelector('#georgeSample .act-panel.active .ruler-band').style.top)")
check('阅读尺下一行下移', r_top1 > r_top0, f'{r_top0}->{r_top1}')
ev("document.querySelectorAll('#georgeSample .act-panel[data-act=\"0\"] .act-text p')[2].querySelector('.mini-speak').click()")
check('朗读段落时阅读尺对齐该段', ev("document.querySelectorAll('#georgeSample .act-panel[data-act=\"0\"] .act-text p')[2].classList.contains('ruler-cur')") and ev("document.querySelector('#georgeSample .act-panel[data-act=\"0\"] .ruler-band').style.top") != '')
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后阅读尺保持开启', ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').textContent") == '阅读尺：开' and ev("!!document.querySelector('#georgeSample .act-panel.active .ruler-band')"))
ev("document.querySelector('#georgeSample [data-pod=\"ruler\"]').click()")
check('关闭阅读尺移除横带', ev("document.querySelectorAll('#georgeSample .ruler-band').length") == 0 and ev("localStorage.getItem('hh3_ruler_v1')") == '0' and ev("!document.querySelector('#georgeSample .ruler-nav').classList.contains('show')"))

# 单步闯关（一幕逐段显示，听完再下一步）
check('单步闯关按钮存在', ev("!!document.querySelector('#georgeSample [data-pod=\"step\"]')"))
ev("document.querySelector('#georgeSample .act-tab[data-act=\"1\"]').click()")
ev("document.querySelector('#georgeSample .act-tab[data-act=\"0\"]').click()")
ev("document.querySelector('#georgeSample [data-pod=\"step\"]').click()")
step_total = ev("window.HH_DATA.samples.A.podcast.acts[0].paragraphs.length")
check('进入单步闯关隐藏分幕并显示步骤', ev("document.querySelector('#georgeSample .pod-player').classList.contains('step-on')") and ev("getComputedStyle(document.querySelector('#georgeSample .act-tabs')).display") == 'none' and ev("!document.getElementById('stepPanel').hidden") and ev("document.getElementById('stepCount').textContent") == f'第 1 / {step_total} 步')
ev("document.querySelector('#stepPanel [data-step=\"play\"]').click()")
check('听这一步触发朗读与高亮', ev("document.querySelector('#stepPanel .step-text p.speaking') !== null") and '正在读这一步' in ev("document.getElementById('stepStatus').textContent"))
ev("document.querySelector('#georgeSample [data-pod=\"stop\"]').click()")
ev("document.querySelector('#stepPanel [data-step=\"next\"]').click()")
check('下一步进入第2步', ev("document.getElementById('stepCount').textContent") == f'第 2 / {step_total} 步')
for _ in range(step_total - 1 - 1):
    ev("document.querySelector('#stepPanel [data-step=\"next\"]').click()")
check('最后一步显示本幕完成', ev("document.getElementById('stepCount').textContent") == f'第 {step_total} / {step_total} 步' and ev("!!document.querySelector('#stepPanel [data-step=\"finish\"]')"))
ev("document.querySelector('#stepPanel [data-step=\"finish\"]').click()")
check('本幕完成显示庆祝与下一幕', '闯关完成' in ev("document.getElementById('stepPanel').innerText") and ev("!!document.querySelector('#stepPanel [data-step=\"nextact\"]')"))
ev("document.querySelector('#stepPanel [data-step=\"exit\"]').click()")
check('退出闯关恢复分幕视图', ev("!document.querySelector('#georgeSample .pod-player').classList.contains('step-on')") and ev("getComputedStyle(document.querySelector('#georgeSample .act-tabs')).display") != 'none' and ev("document.getElementById('stepPanel').hidden") and ev("document.querySelector('#georgeSample [data-pod=\"step\"]').textContent") == '单步闯关')

# 奖励记分系统：探险通行证、里程、印章、灯箱「我讲了一遍」、toast 与持久化（T22—T37）
_rw = ev("JSON.parse(localStorage.getItem('hh3_reward_v1')||'null')")
check('奖励：单步本幕完成记听路里程+10', bool(_rw) and _rw.get('mileage') == int('10') and _rw.get('listen', {}).get('A', {}).get('0') == 1, _rw)
check('奖励：通行证卡片位于George空间顶部且含40枚印章墙', ev("(function(){var p=document.getElementById('rewardPass');var g=document.getElementById('space-george');if(!p||!g.contains(p))return false;var gm=document.getElementById('georgeSample');return !!(p.compareDocumentPosition(gm)&4)&&p.innerText.indexOf('探险通行证')>=0&&p.querySelectorAll('.pass-wall .seal').length===40&&p.querySelectorAll('.pass-group').length===8&&p.querySelectorAll('.pass-cur .seal').length===5})()"))
check('奖励：通行证显示当前样板与里程10', ev("document.querySelector('#rewardPass #passMileage').textContent") == '10' and '样板 A' in ev("document.querySelector('#rewardPass .pass-cur-title').textContent"))
wait_ready("document.querySelectorAll('#rewardPass .seal.has-medal').length === 45 && [].every.call(document.querySelectorAll('#rewardPass .seal-medal'),function(i){return i.complete&&i.naturalWidth>0})")
_m_cur = ev("document.querySelectorAll('#rewardPass .pass-cur .seal.has-medal .seal-medal').length")
_m_wall = ev("document.querySelectorAll('#rewardPass .pass-wall .seal.has-medal').length")
_m_all = ev("[].every.call(document.querySelectorAll('#rewardPass .seal-medal'),function(i){return i.complete&&i.naturalWidth>0})")
_m_char = ev("getComputedStyle(document.querySelector('#rewardPass .pass-cur .seal .seal-char')).display")
_m_hm = ev("document.querySelectorAll('#rewardPass .seal.has-medal').length")
_m_tot = ev("document.querySelectorAll('#rewardPass .seal-medal').length")
check('奖励：五枚勋章图全部加载且回退单字印章隐藏', _m_cur == int('5') and _m_wall == int('40') and _m_all and _m_char == 'none', (_m_cur, _m_wall, _m_all, _m_char, _m_hm, _m_tot))
ev("document.querySelector('#georgeSample .fq-card [data-fq=\"A_F1\"][data-rate-val=\"again\"]').click()")
check('奖励：费曼自评首次+10里程且toast提示', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('20') and ev("(function(){var t=document.getElementById('rewardToast');return !!t&&t.classList.contains('show')&&t.textContent.indexOf('＋10 里程')>=0})()"))
ev("document.querySelector('#georgeSample .fq-card [data-fq=\"A_F1\"][data-rate-val=\"got\"]').click()")
check('奖励：同题再次自评不叠加不扣分', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('20'))
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id=\"A01\"]').click()")
wait_ready("(function(){var lb=document.getElementById('assetLightbox');return !!lb&&!lb.hidden&&lb.getAttribute('data-asset-id')==='A01'})()")
check('奖励：灯箱出现我讲了一遍按钮且初始未讲', ev("(function(){var b=document.querySelector('#assetLightbox [data-alight-said]');return !!b&&b.textContent==='我讲了一遍'&&b.getAttribute('aria-pressed')==='false'})()"))
ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
check('奖励：灯箱点我讲了一遍+5里程并标记已讲', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('25') and ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).image.A.A01") == 1 and ev("(function(){var b=document.querySelector('#assetLightbox [data-alight-said]');return b.textContent==='✓ 我讲过了'&&b.getAttribute('aria-pressed')==='true'&&b.classList.contains('done')})()"))
ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
check('奖励：同图再次点击不叠加里程', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('25'))
ev("document.querySelector('#assetLightbox [data-alight-next]').click()")
check('奖励：灯箱翻到下一张按钮重置为未讲', ev("document.getElementById('assetLightbox').getAttribute('data-asset-id')") == 'A02' and ev("document.querySelector('#assetLightbox [data-alight-said]').textContent") == '我讲了一遍')
ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
check('奖励：第二张图讲一遍再+5里程', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('30'))
ev("document.querySelector('#assetLightbox [data-alight-close]').click()")
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
ev("document.querySelector('#networkPick [data-sample=\"A\"]').click()")
ev("document.querySelector('#networkSample [data-m=\"4\"]').click()")
check('奖励：家长掌握评定不发里程', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('30'))
for _nid in ['K_L04', 'K_L05', 'K_L06', 'K_L09']:
    ev("document.querySelector('#networkSample .kn-node[data-node=\"%s\"]').click()" % _nid)
check('奖励：点开本样板4个节点各+5得连因果章', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('50') and ev("window.HH3.reward.stamps('A').node") and not ev("window.HH3.reward.stamps('A').pass"))
check('奖励：印章墙点亮样板A连因果章', ev("!!document.querySelector('#rewardPass .pass-group[data-sample=\"A\"] .seal.on[data-stamp=\"node\"]')"))
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
ev("document.querySelector('#georgePick [data-sample=\"A\"]').click()")
for _fqid in ['A_F2', 'A_F3', 'A_F4', 'A_F5', 'A_F6', 'A_F7', 'A_F8']:
    ev("document.querySelector('#georgeSample .fq-card [data-fq=\"%s\"][data-rate-val=\"got\"]').click()" % _fqid)
wait_ready("(function(){var a=document.querySelectorAll('#georgeSample .asset-slot[data-asset-id]');return a.length===5&&document.querySelectorAll('#georgeSample .asset-slot[data-asset-status=\"READY\"]').length===5})()")
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id=\"A03\"]').click()")
wait_ready("(function(){var lb=document.getElementById('assetLightbox');return !!lb&&!lb.hidden&&lb.getAttribute('data-asset-id')==='A03'})()")
for _k in range(int('3')):
    ev("document.querySelector('#assetLightbox [data-alight-said]').click()")
    if _k < int('2'):
        ev("document.querySelector('#assetLightbox [data-alight-next]').click()")
ev("document.querySelector('#assetLightbox [data-alight-close]').click()")
check('奖励：5张图都讲一遍得看图讲述者章', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('135') and ev("window.HH3.reward.stamps('A').image") and ev("window.HH3.reward.stamps('A').fq"))
for _ai in ['1', '2', '3', '4']:
    ev("document.querySelector('#georgeSample .act-tab[data-act=\"%s\"]').click()" % _ai)
    ev("document.querySelector('#georgeSample [data-pod=\"step\"]').click()")
    ev("(function(){var g=document.getElementById('stepPanel');while(!g.querySelector('[data-step=\"finish\"]')){g.querySelector('[data-step=\"next\"]').click();}g.querySelector('[data-step=\"finish\"]').click();g.querySelector('[data-step=\"exit\"]').click();})()")
check('奖励：集齐4枚印章点亮公路通关并+50里程', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('225') and ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).pass.A") == 1 and ev("window.HH3.reward.stamps('A').pass"))
check('奖励：当前样板5枚印章全亮且印章墙点亮5枚', ev("document.querySelectorAll('#rewardPass .pass-cur .seal.on').length") == int('5') and ev("document.querySelector('#rewardPass #passMileage').textContent") == '225' and ev("document.querySelectorAll('#rewardPass .pass-wall .seal.on').length") == int('5'))
check('奖励：公路通关toast提示', ev("(function(){var t=document.getElementById('rewardToast');return !!t&&t.classList.contains('show')&&t.textContent.indexOf('公路通关')>=0})()"))
ev("document.querySelector('#georgeSample .fq-card [data-fq=\"A_F8\"][data-rate-val=\"again\"]').click()")
check('奖励：已计过的行为再点不叠加里程', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('225'))
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('奖励：刷新后里程与印章保留', ev("JSON.parse(localStorage.getItem('hh3_reward_v1')).mileage") == int('225') and ev("document.querySelector('#rewardPass #passMileage').textContent") == '225' and ev("document.querySelectorAll('#rewardPass .pass-cur .seal.on').length") == int('5'))

# 连续学习休息提醒（累计到点提醒、休息倒计时、欢迎回来）
check('休息提醒初始隐藏', ev("!!document.getElementById('restBanner') && !document.getElementById('restBanner').classList.contains('show')"))
ev("window.HH3.rest.tick(window.HH3.rest.now() + window.HH3.rest.LIMIT_MS + 1000)")
check('连续学习到点弹出休息提醒', ev("document.getElementById('restBanner').classList.contains('show')") and '20 分钟' in ev("document.getElementById('restBanner').innerText") and ev("window.HH3.rest.mode()") == 'due')
ev("document.querySelector('#restBanner [data-rest=\"break\"]').click()")
check('选择休息后提醒隐藏并进入休息倒计时', ev("!document.getElementById('restBanner').classList.contains('show')") and ev("window.HH3.rest.mode()") == 'break' and ev("window.HH3.rest.elapsed()") == 0)
ev("window.HH3.rest.tick(window.HH3.rest.now() + window.HH3.rest.BREAK_MS + 1000)")
check('休息结束弹出欢迎回来', ev("document.getElementById('restBanner').classList.contains('show')") and '欢迎回来' in ev("document.getElementById('restBanner').innerText") and ev("window.HH3.rest.mode()") == 'back')
ev("document.querySelector('#restBanner [data-rest=\"start\"]').click()")
check('开始学习后提醒关闭并重新计时', ev("!document.getElementById('restBanner').classList.contains('show')") and ev("window.HH3.rest.mode()") == 'study' and ev("window.HH3.rest.elapsed()") == 0)
ev("window.HH3.rest.tick(window.HH3.rest.now() + window.HH3.rest.LIMIT_MS + 1000)")
ev("document.querySelector('#restBanner [data-rest=\"later\"]').click()")
check('选择继续学习后提醒关闭并重置计时', ev("!document.getElementById('restBanner').classList.contains('show')") and ev("window.HH3.rest.mode()") == 'study' and ev("window.HH3.rest.elapsed()") == 0)

ev("document.querySelector('[data-road]').click()")
check('公路展开交互', ev("document.querySelector('[data-road]').classList.contains('open')"))
ev("document.querySelector('#progGrid .pcell').click()")
check('20课进度可勾选', ev("JSON.parse(localStorage.getItem('hh3_prog')).length") == 1)

# 进度持久化
ev("document.querySelector('#networkSample [data-m=\"4\"]').click()")
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后进度保留', ev("JSON.parse(localStorage.getItem('hh3_prog')).length") == 1)

# 三空间样板同步（state.sample 为唯一真相源，切选/切换/刷新后一致）
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
ev("document.querySelector('#georgePick [data-sample=\"B\"]').click()")
synced = "['george','parent','network'].every(function(p){return document.querySelector('#'+p+'Pick .pick.active').dataset.sample==='B'})"
check('选B后三空间入口同步高亮', ev(synced))
ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
check('家长空间同步丝绸之路', '张骞' in ev("document.getElementById('parentSample').innerText") and '逐分钟陪练脚本' in ev("document.getElementById('parentSample').innerText"))
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
check('知识网络同步丝绸之路', ev("!!document.querySelector('#networkSample .kn-node[data-node=\"K_L14\"]')") and '张骞' in ev("document.getElementById('networkSample').innerText"))
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
check('刷新后三空间同步保持B', ev(synced) and '张骞' in ev("document.getElementById('parentSample').innerText"))
ev("document.querySelector('#georgePick [data-sample=\"A\"]').click()")
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
check('切回A三空间同步回A', ev("!!document.querySelector('#networkSample .kn-node[data-node=\"K_L06\"]')") and ev("document.querySelector('#parentPick .pick.active').dataset.sample") == 'A')
check('三空间选择器各自仅一张激活卡', ev("['georgePick','parentPick','networkPick'].every(function(id){return document.querySelectorAll('#'+id+' .pick.active').length===1})"))

# 课次级知识节点：跨样板共享单一真相源
check('知识节点为课次级ID', ev("Object.keys(window.HH_DATA.knowledgeNodes).every(function(k){return /^K_L\\d{2}$/.test(k)})"))
expected_lessons = ['K_L01', 'K_L02', 'K_L03', 'K_L04', 'K_L05', 'K_L06', 'K_L07', 'K_L08', 'K_L09', 'K_L10', 'K_L11', 'K_L12', 'K_L13', 'K_L14', 'K_L15', 'K_L16', 'K_L17', 'K_L18', 'K_L19', 'K_L20']
check('20课节点全覆盖(K_L01至K_L20)', ev("Object.keys(window.HH_DATA.knowledgeNodes).sort()") == expected_lessons)
check('跨链prev/next邻居已注入无裸ID', ev("Object.values(window.HH_DATA.knowledgeNodes).every(function(n){return (n.prev||[]).concat(n.next||[]).every(function(id){return !!window.HH_DATA.knowledgeNodes[id]})})"))
check('注册表无重复样板ID', ev("var ids=window.HH_DATA.registry.map(function(r){return r.id});new Set(ids).size===ids.length"))
for prefix in ['georgePick', 'parentPick', 'networkPick']:
    check(f'{prefix}选择卡数量等于注册表且无重复', ev(f"(function(){{var btns=document.querySelectorAll('#{prefix} [data-sample]');var ids=[].map.call(btns,function(b){{return b.getAttribute('data-sample')}});return btns.length===window.HH_DATA.registry.length&&new Set(ids).size===ids.length}})()"))
check('样板链仅引用课次级节点', ev("Object.keys(window.HH_DATA.samples).every(function(s){return window.HH_DATA.samples[s].knowledge.chain.every(function(id){return !!window.HH_DATA.knowledgeNodes[id]})})"))
def click(sel):
    ev("document.querySelector(" + json.dumps(sel) + ").click()")
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
click('.spacebtn[data-space="network"]')
click('#networkSample .kn-node[data-node="K_L09"]')
click('#networkSample [data-m="4"]')
check('节点K_L09掌握状态写入', ev("JSON.parse(localStorage.getItem('hh3_state_v1')).kn_K_L09") == 4)
click('#georgePick [data-sample="B"]')
check('切样板不丢失另一节点掌握状态', ev("JSON.parse(localStorage.getItem('hh3_state_v1')).kn_K_L09") == 4)
click('#networkSample .kn-node[data-node="K_L14"]')
click('#networkSample [data-m="3"]')
click('#georgePick [data-sample="A"]')
check('再切回A两种掌握状态并存', ev("var s=JSON.parse(localStorage.getItem('hh3_state_v1'));s.kn_K_L09===4&&s.kn_K_L14===3"))
click('#networkSample .kn-node[data-node="K_L09"]')
check('跨样板节点详情显示已评掌握', '能独立建立连接' in ev("document.getElementById('knDetail').innerText"))

# 浅色卡片上的样板选择卡：家长与网络空间两入口均清晰可见（未选中非白字）
check('家长与网络选择卡启用浅色主题', ev("['parentPick','networkPick'].every(function(id){return document.getElementById(id).classList.contains('light')})"))
time.sleep(1)
check('浅色主题未选中样板非白字', ev("['parentPick','networkPick'].every(function(id){return getComputedStyle(document.querySelector('#'+id+' .pick:not(.active)')).color!=='rgb(255, 255, 255)'})"))

# PWA 图标与清单：manifest 声明图标、图标文件真实存在且尺寸与声明一致、页面声明 manifest 与图标、sw.js 预缓存图标
_pkg = 'HISTORY_HIGHWAY_3.0'
_DIM = len('WWWW')
_wm = json.load(open(_pkg + '/manifest.webmanifest', encoding='utf-8'))
_icons = _wm.get('icons') or []
check('manifest 声明 any 与 maskable 图标', any(i['purpose'] == 'any' for i in _icons) and any(i['purpose'] == 'maskable' for i in _icons), len(_icons))
_bad_icon = []
for _i in _icons:
    _p = os.path.join(_pkg, _i['src'].lstrip('./'))
    if not os.path.isfile(_p) or not os.path.isfile(os.path.join('assets/pwa', os.path.basename(_p))):
        _bad_icon.append(_i['src'])
        continue
    with open(_p, 'rb') as _f:
        _head = _f.read()
    _at = _head.find(b'IHDR') + _DIM
    _w = int.from_bytes(_head[_at:_at + _DIM], 'big')
    _h = int.from_bytes(_head[_at + _DIM:_at + _DIM + _DIM], 'big')
    if '%dx%d' % (_w, _h) != _i['sizes'] or not _head.startswith(b'\x89PNG'):
        _bad_icon.append(_i['src'] + ':' + '%dx%d' % (_w, _h))
check('manifest 图标文件存在且 PNG 尺寸与声明一致', len(_icons) > 0 and not _bad_icon, _bad_icon)
_idx = open(_pkg + '/index.html', encoding='utf-8').read()
check('index.html 声明 manifest、图标与主题色', 'rel="manifest"' in _idx and 'rel="icon"' in _idx and 'rel="apple-touch-icon"' in _idx and 'name="theme-color"' in _idx)
_sw = open(_pkg + '/sw.js', encoding='utf-8').read()
check('sw.js 预缓存全部图标', all(('./icons/' + os.path.basename(i['src'])) in _sw for i in _icons))
check('sw.js 预缓存五枚勋章且包内含勋章文件', all(('./assets/medals/medal-' + k + '.webp') in _sw and os.path.exists(_pkg + '/assets/medals/medal-' + k + '.webp') for k in ['listen', 'image', 'fq', 'node', 'pass']))
check('sw.js 缓存版本升级且导航请求网络优先', "var CACHE = 'hh3-v4'" in _sw and "mode === 'navigate'" in _sw and "cache: 'no-cache'" in _sw)
check('index.html 注册 sw 时禁用 HTTP 缓存并监听新版本接管刷新', "updateViaCache: 'none'" in _idx and 'controllerchange' in _idx)

# 手机竖屏适配（常见手机宽度模拟）：无横向溢出、顶栏压缩为单行工具条、触控目标达标、休息提醒不出屏
MOBILE_W = int('390')
MOBILE_H = int('844')
cmd('Emulation.setDeviceMetricsOverride', {'width': MOBILE_W, 'height': MOBILE_H, 'deviceScaleFactor': 1, 'mobile': True})
cmd('Page.reload'); wait_ready("document.querySelectorAll('#georgeSample .act-tab').length === 5")
time.sleep(float('0.6'))
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
check('手机视口宽度生效', ev("window.innerWidth") == MOBILE_W, ev("window.innerWidth"))
check('手机George空间无横向溢出', ev("document.documentElement.scrollWidth <= window.innerWidth"))
check('手机顶栏高度不超过100px', ev("document.querySelector('.topbar').getBoundingClientRect().height") <= int('100'), ev("document.querySelector('.topbar').getBoundingClientRect().height"))
check('手机顶栏工具按钮单行且触控高度达标', ev("(function(){var t=document.querySelectorAll('.tools .tbtn');var y=t[0].getBoundingClientRect().top;return t.length>=5&&[].every.call(t,function(b){var r=b.getBoundingClientRect();return Math.abs(r.top-y)<2&&r.right<=window.innerWidth&&r.height>=36})})()"))
check('手机播放控制按钮触控高度达标', ev("(function(){var v=[].filter.call(document.querySelectorAll('#georgeSample .pod-btn'),function(b){return b.getBoundingClientRect().height>0});return v.length>=5&&v.every(function(b){return b.getBoundingClientRect().height>=40})})()"))
check('手机样板选择卡占满行宽', ev("(function(){var p=document.querySelector('#georgePick .pick');return p.getBoundingClientRect().width >= window.innerWidth - 60})()"))
check('手机通行证卡片不出屏且印章墙单列完整', ev("(function(){var p=document.getElementById('rewardPass');if(!p)return false;var r=p.getBoundingClientRect();var g=p.querySelector('.pass-group');return r.height>0&&r.left>=0&&r.right<=window.innerWidth&&p.querySelectorAll('.pass-wall .seal').length===40&&p.querySelectorAll('.pass-cur .seal').length===5&&g.getBoundingClientRect().width>window.innerWidth/2})()") and ev("document.documentElement.scrollWidth <= window.innerWidth"))
ev("document.querySelector('#georgeSample .act-tab[data-act=\"1\"]').click()")
ev("document.querySelector('#georgeSample .act-tab[data-act=\"0\"]').click()")
ev("document.querySelector('#georgeSample [data-pod=\"step\"]').click()")
check('手机单步闯关按钮触控高度达标且无溢出', ev("[].every.call(document.querySelectorAll('#stepPanel .step-btn'),function(b){return b.getBoundingClientRect().height>=42})") and ev("document.documentElement.scrollWidth <= window.innerWidth"))
ev("document.querySelector('#stepPanel [data-step=\"exit\"]').click()")
ev("document.querySelector('.spacebtn[data-space=\"parent\"]').click()")
time.sleep(float('0.3'))
ev("var l=document.getElementById('gateLock'); if(l && l.offsetParent) l.click()")
time.sleep(float('0.3'))
check('手机家长PIN输入框不超出屏宽', ev("(function(){var i=document.getElementById('gatePin');var r=i.getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth&&r.height>=42})()") and ev("document.documentElement.scrollWidth <= window.innerWidth"))
ev("document.querySelector('.spacebtn[data-space=\"network\"]').click()")
time.sleep(float('0.3'))
check('手机知识网络无横向溢出', ev("document.documentElement.scrollWidth <= window.innerWidth") and ev("document.querySelectorAll('#networkSample .kn-node').length") > 0)
ev("document.querySelector('.spacebtn[data-space=\"guide\"]').click()")
time.sleep(float('0.3'))
check('手机使用说明栏目可打开且无横向溢出', ev("document.getElementById('space-guide').classList.contains('active')") and '孩子怎么用' in ev("document.getElementById('space-guide').innerText") and '家长怎么用' in ev("document.getElementById('space-guide').innerText") and ev("document.documentElement.scrollWidth <= window.innerWidth"))
ev("document.querySelector('.spacebtn[data-space=\"george\"]').click()")
ev("document.querySelector('#georgeSample .asset-slot[data-asset-id]').click()")
time.sleep(float('0.4'))
check('手机灯箱不超出屏宽且关闭与翻页按钮触控达标', ev("(function(){var lb=document.getElementById('assetLightbox');if(!lb||lb.hidden)return false;var p=lb.querySelector('.alight-panel').getBoundingClientRect();var c=lb.querySelector('.alight-close').getBoundingClientRect();var b=lb.querySelector('[data-alight-next]').getBoundingClientRect();return p.left>=0&&p.right<=window.innerWidth&&p.bottom<=window.innerHeight+1&&c.height>=40&&b.height>=40&&b.right<=window.innerWidth})()") and ev("document.documentElement.scrollWidth <= window.innerWidth"))
ev("document.querySelector('#assetLightbox [data-alight-close]').click()")
check('手机灯箱可关闭', ev("document.getElementById('assetLightbox').hidden"))
ev("window.scrollTo(0,0)")
ev("var n=Date.now(); window.HH3.rest.tick(n); window.HH3.rest.tick(n + window.HH3.rest.LIMIT_MS + 1000)")
time.sleep(float('0.5'))
check('手机休息提醒浮层不出屏且按钮可点', ev("document.getElementById('restBanner').classList.contains('show')") and ev("(function(){var r=document.getElementById('restBanner').getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth&&r.bottom<=window.innerHeight&&[].every.call(document.querySelectorAll('#restBanner .rest-btn'),function(b){return b.getBoundingClientRect().height>=42})})()"))
ev("document.querySelector('#restBanner [data-rest=\"later\"]').click()")
cmd('Emulation.clearDeviceMetricsOverride')

ws.close(); proc.terminate()
try: proc.wait(timeout=5)
except Exception: proc.kill()
shutil.rmtree(PROFILE_DIR, ignore_errors=True)
passed = sum(1 for _, c, _ in results if c)
print(f'\n=== 全量结果：{passed}/{len(results)} 通过 ===')
sys.exit(0 if passed == len(results) else 1)
