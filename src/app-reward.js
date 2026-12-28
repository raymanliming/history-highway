/*
[INPUT]: 依赖 window.HH3 核心层的 D/ASSETS/esc/curSample/regOf 与 localStorage（键 hh3_reward_v1）；依赖 window.HHAssets.bySample 读取每样板 READY 图廊资产；依赖 assets/medals/ 下五枚勋章 WebP（medal-<key>.webp）
[OUTPUT]: 向 window.HH3 挂载 reward（LS/state/has/act/stamps/progress/refresh/toast）：五类学习行为首次完成计里程（听完一幕、灯箱我讲了一遍、费曼自评、点开知识节点、集齐四章公路通关），在 #rewardPass 渲染探险通行证（总里程、当前样板五枚勋章进度、八条公路四十枚勋章墙，勋章图加载失败时回退红底单字印章），达成时右下角轻量 toast；只增不减、幂等不叠加
[POS]: src/ 的奖励记分模块，George 空间通行证卡片唯一渲染器；被 app-george（听完一幕、费曼自评）、app-network（点开节点）与 asset-manager（灯箱我讲了一遍）调用，核心层在切换样板与启动时调用 refresh
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  var H = window.HH3, D = H.D, esc = H.esc;
  var LS = 'hh3_reward_v1';
  const MILE_LISTEN = 10;
  const MILE_IMAGE = 5;
  const MILE_FQ = 10;
  const MILE_NODE = 5;
  const MILE_PASS = 50;
  const TOAST_MS = 2000;
  var KIND_MILE = { listen: MILE_LISTEN, image: MILE_IMAGE, fq: MILE_FQ, node: MILE_NODE };
  var KIND_LABEL = { listen: '听完一幕', image: '我讲了一遍', fq: '完成一道费曼自评', node: '点开一个知识节点' };
  var STAMP_DEFS = [
    { key: 'listen', seal: '听', name: '听路', need: '听完本样板全部故事幕', unit: '幕' },
    { key: 'image', seal: '讲', name: '看图讲述者', need: '图廊每张图都点「我讲了一遍」', unit: '张' },
    { key: 'fq', seal: '说', name: '开口', need: '每道费曼题都完成自评', unit: '题' },
    { key: 'node', seal: '连', name: '连因果', need: '本样板全部知识节点点开详情', unit: '个' },
    { key: 'pass', seal: '通', name: '公路通关', need: '集齐前四枚勋章', unit: '' }
  ];
  var BASE_KINDS = ['listen', 'image', 'fq', 'node'];

  // ---------- 进度存取：只增不减，损坏数据回退为空进度 ----------
  function blank() {
    return { v: 1, mileage: 0, listen: {}, image: {}, fq: {}, node: {}, pass: {} };
  }
  function load() {
    var r = null;
    try { r = JSON.parse(localStorage.getItem(LS)); } catch (e) { r = null; }
    var b = blank();
    if (!r || typeof r !== 'object') return b;
    b.mileage = (typeof r.mileage === 'number' && r.mileage > 0) ? r.mileage : 0;
    BASE_KINDS.concat(['pass']).forEach(function (k) {
      if (r[k] && typeof r[k] === 'object') b[k] = r[k];
    });
    return b;
  }
  var rec = load();
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(rec)); } catch (e) {}
  }

  // ---------- 每样板需求与进度：全部由内容数据推导，印章不单独存储 ----------
  function sampleNeed(sample) {
    var S = D.samples && D.samples[sample];
    var out = { listen: 0, image: 0, fq: 0, node: 0 };
    if (!S) return out;
    out.listen = S.podcast && S.podcast.acts ? S.podcast.acts.length : 0;
    out.fq = S.feynman ? S.feynman.length : 0;
    out.node = S.knowledge && S.knowledge.chain ? S.knowledge.chain.length : 0;
    out.image = H.ASSETS ? H.ASSETS.bySample(sample).filter(function (a) { return a.status === 'READY'; }).length : 0;
    return out;
  }
  function validKeys(kind, sample) {
    var S = D.samples && D.samples[sample];
    if (!S) return [];
    if (kind === 'listen') return S.podcast.acts.map(function (_, i) { return String(i); });
    if (kind === 'fq') return S.feynman.map(function (q) { return q.id; });
    if (kind === 'node') return S.knowledge.chain.slice();
    if (kind === 'image') return H.ASSETS ? H.ASSETS.bySample(sample).filter(function (a) { return a.status === 'READY'; }).map(function (a) { return a.asset_id; }) : [];
    return [];
  }
  function bucket(kind, sample) {
    if (!rec[kind][sample] || typeof rec[kind][sample] !== 'object') rec[kind][sample] = {};
    return rec[kind][sample];
  }
  function progress(kind, sample) {
    var b = rec[kind][sample] || {};
    var keys = validKeys(kind, sample);
    var n = 0;
    keys.forEach(function (k) { if (b[k]) n++; });
    return { done: n, total: keys.length };
  }
  function stampStates(sample) {
    var res = {};
    BASE_KINDS.forEach(function (k) {
      var p = progress(k, sample);
      res[k] = p.total > 0 && p.done >= p.total;
    });
    res.pass = res.listen && res.image && res.fq && res.node;
    return res;
  }
  function has(kind, sample, key) {
    var b = rec[kind] && rec[kind][sample];
    return !!(b && typeof b === 'object' && b[key]);
  }

  // ---------- 记一次奖励：同一行为只计一次，集齐四章触发公路通关 ----------
  function act(kind, sample, key) {
    if (!KIND_MILE[kind] || !D.samples || !D.samples[sample]) return null;
    var k = String(key);
    if (has(kind, sample, k)) return null;
    var before = stampStates(sample);
    bucket(kind, sample)[k] = 1;
    var gain = KIND_MILE[kind];
    rec.mileage += gain;
    var parts = ['＋' + gain + ' 里程 · ' + KIND_LABEL[kind]];
    var after = stampStates(sample);
    var pulse = [];
    STAMP_DEFS.forEach(function (d) {
      if (d.key !== 'pass' && !before[d.key] && after[d.key]) {
        pulse.push(d.key);
        parts.push('勋章点亮：' + d.name);
      }
    });
    if (after.pass && !rec.pass[sample]) {
      rec.pass[sample] = 1;
      rec.mileage += MILE_PASS;
      pulse.push('pass');
      parts.push('＋' + MILE_PASS + ' 里程 · 公路通关：' + H.regOf(sample).tag);
    }
    save();
    render(pulse);
    toast(parts.join('　'));
    return { mileage: rec.mileage };
  }

  // ---------- 探险通行证卡片：总里程、当前样板五枚勋章、八条公路四十枚勋章墙 ----------
  var MEDAL_DIR = 'assets/medals/';
  function sealHTML(def, on, pulse) {
    var tip = def.name + '：' + def.need + (on ? '（已点亮）' : '（未点亮）');
    return '<span class="seal' + (on ? ' on' : '') + (pulse ? ' lit' : '') + '" data-stamp="' + def.key + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
      '<img class="seal-medal" src="' + MEDAL_DIR + 'medal-' + def.key + '.webp" alt="" onload="this.parentNode.classList.add(\'has-medal\')">' +
      '<span class="seal-char">' + esc(def.seal) + '</span></span>';
  }
  function curStampHTML(def, on, progText, pulse) {
    return '<div class="pass-stamp' + (on ? ' on' : '') + (pulse ? ' lit' : '') + '">' +
      sealHTML(def, on, pulse) +
      '<span class="ps-name">' + esc(def.name) + '</span>' +
      '<span class="ps-prog">' + esc(on ? '已点亮' : progText) + '</span>' +
      '</div>';
  }
  function render(pulse) {
    var host = document.getElementById('rewardPass');
    if (!host) return;
    var cur = H.curSample();
    var st = stampStates(cur);
    var reg = D.registry || [];
    var totalLit = 0;
    reg.forEach(function (r) {
      var s = stampStates(r.id);
      STAMP_DEFS.forEach(function (d) { if (s[d.key]) totalLit++; });
    });
    var curHTML = STAMP_DEFS.map(function (d) {
      var on = st[d.key];
      var progText = '';
      if (d.key === 'pass') progText = '集齐前四枚勋章';
      else { var p = progress(d.key, cur); progText = p.done + ' / ' + p.total + ' ' + d.unit; }
      return curStampHTML(d, on, progText, pulse && pulse.indexOf(d.key) >= 0);
    }).join('');
    var wallHTML = reg.map(function (r) {
      var s = stampStates(r.id);
      var seals = STAMP_DEFS.map(function (d) {
        return sealHTML(d, s[d.key], pulse && r.id === cur && pulse.indexOf(d.key) >= 0);
      }).join('');
      return '<div class="pass-group' + (r.id === cur ? ' cur' : '') + '" data-sample="' + r.id + '">' +
        '<span class="pg-name">' + esc(r.tag) + '</span>' +
        '<span class="pg-short">' + esc(r.short || r.title || '') + '</span>' +
        '<span class="pg-seals">' + seals + '</span></div>';
    }).join('');
    var curReg = H.regOf(cur);
    host.innerHTML =
      '<div class="kicker"><span class="dot"></span>探险通行证 · 历史公路</div>' +
      '<div class="pass-top">' +
        '<div class="pass-mile"><b id="passMileage">' + rec.mileage + '</b><span>里程</span><small>只增不减 · 自己走过的路</small></div>' +
        '<div class="pass-cur">' +
          '<div class="pass-cur-title">当前样板 · ' + esc(curReg.tag) + ' · ' + esc(curReg.short || curReg.title || '') + '</div>' +
          '<div class="pass-stamps">' + curHTML + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="pass-wall-head"><b>全部勋章墙</b><span>' + reg.length + ' 条公路 · ' + (reg.length * STAMP_DEFS.length) + ' 枚勋章 · 已点亮 ' + totalLit + ' 枚</span></div>' +
      '<div class="pass-wall">' + wallHTML + '</div>' +
      '<p class="pass-note">规则：听完一幕、图廊讲一遍、费曼自评、点开知识节点，每种行为第一次完成才计里程；没有扣分，没有倒计时，休息回来里程还在。</p>';
  }

  // ---------- 轻量 toast：右下角一条短提示，新提示覆盖旧提示 ----------
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('rewardToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rewardToast';
      el.className = 'reward-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, TOAST_MS);
  }

  H.reward = {
    LS: LS,
    state: function () { return rec; },
    has: has,
    act: act,
    stamps: stampStates,
    progress: progress,
    need: sampleNeed,
    refresh: function (pulse) { render(pulse); },
    toast: toast
  };
  render();
})();
