/*
[INPUT]: 依赖 window.HH3 核心层的 state/save/esc、音频引擎、聚光灯与 selectSample；依赖 window.HH_DATA.pinyin 注音表与 window.HHAssets 挂载视觉资产
[OUTPUT]: 向 window.HH3 挂载 renderGeorge()：播客分幕播放条与连播、阅读尺（hh3_ruler_v1 持久化，当前行横带跟随朗读段落并可点行或 ▲▼ 换行）、单步闯关（一幕逐段显示，听完再下一步）、费曼提示与自评、实验、双译与微材料题、生僻字注音 ruby（点击朗读）、继续上次学习入口（state.last）；连播或单步本幕完成时调用 HH3.reward.act('listen')，费曼自评时调用 HH3.reward.act('fq')
[POS]: src/ 的 George 学习空间唯一渲染器；不渲染参考答案与家长讲稿，注音只作用于本空间文本，位置记录随 hh3_state_v1 持久化
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  var H = window.HH3, D = H.D, state = H.state, esc = H.esc;
  const RADIX_DEC = 10;

  // ---------- 生僻字与历史专名注音：ruby 注音 + 点击朗读 ----------
  var PY = D.pinyin || {};
  var PY_TERMS = Object.keys(PY).sort(function (a, b) { return b.length - a.length; });
  function pyHTML(term) {
    var ps = PY[term], chars = Array.from(term);
    var pyText = ps.join(' ');
    return '<span class="py-term" data-term="' + esc(term) + '" data-py="' + esc(pyText) + '" role="button" tabindex="0" title="点击朗读：' + esc(pyText) + '">' +
      chars.map(function (c, i) { return '<ruby>' + esc(c) + '<rt>' + esc(ps[i] || '') + '</rt></ruby>'; }).join('') + '</span>';
  }
  function annotate(text) {
    var s = String(text), out = '', i = 0;
    while (i < s.length) {
      var hit = null;
      for (var k = 0; k < PY_TERMS.length; k++) {
        var t = PY_TERMS[k];
        if (s.substr(i, t.length) === t) { hit = t; break; }
      }
      if (hit) { out += pyHTML(hit); i += hit.length; }
      else { out += esc(s[i]); i++; }
    }
    return out;
  }
  function bindPyTerms(host) {
    function toggleTerm(el) {
      var term = el.getAttribute('data-term');
      if (!term) return;
      if (el.classList.contains('playing')) { H.stopAudio(); return; }
      H.stopAudio();
      el.classList.add('playing');
      H.speakTTS(term, null, function () { el.classList.remove('playing'); });
      var st = host.querySelector('#podStatus');
      if (st) st.textContent = '朗读：' + term + '（' + el.getAttribute('data-py') + '）';
    }
    host.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('.py-term') : null;
      if (el && host.contains(el)) toggleTerm(el);
    });
    host.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest ? e.target.closest('.py-term') : null;
      if (el && host.contains(el)) { e.preventDefault(); toggleTerm(el); }
    });
  }

  // ---------- 继续上次学习：记录样板 / 幕 / 段，首页一键回到原位 ----------
  function recordLast(sampleKey, act, par) {
    state.last = { sample: sampleKey, act: act, par: par == null ? null : par };
    H.save();
    renderResume();
  }
  function recordTab(sampleKey, idx) {
    var prev = state.last;
    var par = (prev && prev.sample === sampleKey && prev.act === idx) ? prev.par : null;
    recordLast(sampleKey, idx, par);
  }
  function renderResume() {
    var box = document.getElementById('resumeBox');
    if (!box) return;
    var L = state.last;
    if (!L || H.openSampleIds().indexOf(L.sample) < 0 || !D.samples[L.sample]) { box.innerHTML = ''; return; }
    var act = D.samples[L.sample].podcast.acts[L.act];
    if (!act) { box.innerHTML = ''; return; }
    var r = H.regOf(L.sample);
    var detail = esc(act.title) + (L.par != null ? ' · 第 ' + (L.par + 1) + ' 段' : '');
    box.innerHTML = '<button class="resume-btn" id="resumeBtn">' +
      '<span class="rb-k">继续上次学习</span>' +
      '<span class="rb-t">' + esc(r.tag) + ' · ' + detail + '</span>' +
      '<span class="rb-go">回到这里 →</span></button>';
    document.getElementById('resumeBtn').addEventListener('click', continueLast);
  }
  function continueLast() {
    var L = state.last;
    if (!L || !D.samples[L.sample]) return;
    H.selectSample(L.sample);
    var host = document.getElementById('georgeSample');
    if (!host) return;
    var tab = host.querySelector('.act-tab[data-act="' + L.act + '"]');
    if (tab) tab.click();
    recordLast(L.sample, L.act, L.par);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var card = host.querySelector('.pod-player');
    if (card) {
      try { card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); } catch (e) {}
    }
    if (L.par != null) {
      var p = host.querySelectorAll('.act-panel[data-act="' + L.act + '"] .act-text p')[L.par];
      if (p) {
        p.classList.add('resume-mark');
        try { p.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) {}
      }
    }
    var st = host.querySelector('#podStatus');
    if (st) st.textContent = '已回到上次学习：' + D.samples[L.sample].podcast.acts[L.act].title;
  }

  // ---------- 阅读尺：当前行暖色横带，随朗读段落自动对齐，点行或 ▲▼ 换行 ----------
  var RULER_LS = 'hh3_ruler_v1';
  const RULER_PAD = 3;
  const RULER_MERGE_RATIO = 0.5;
  const RULER_MID_DIV = 2;
  var ruler = { box: null, idx: 0, lines: [] };
  function rulerEnabled() {
    try { return localStorage.getItem(RULER_LS) === '1'; } catch (e) { return false; }
  }
  /** 按视觉行切分 act-text 内全部段落：返回相对 box 的行矩形与所属段落序号 par */
  function lineRectsOf(box) {
    var boxRect = box.getBoundingClientRect();
    var lines = [];
    box.querySelectorAll(':scope > p').forEach(function (p, pi) {
      var rects = [];
      var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        if (!n.nodeValue || !n.nodeValue.trim()) continue;
        if (n.parentNode.closest && n.parentNode.closest('rt,rp,.mini-speak')) continue;
        var r = document.createRange();
        r.selectNodeContents(n);
        var list = r.getClientRects();
        for (var i = 0; i < list.length; i++) {
          var rc = list[i];
          if (rc.width < 1 || rc.height < 1) continue;
          rects.push({ top: rc.top, bottom: rc.bottom, left: rc.left, right: rc.right });
        }
      }
      rects.sort(function (a, b) { return a.top - b.top || a.left - b.left; });
      var merged = [];
      rects.forEach(function (rc) {
        var h = rc.bottom - rc.top;
        var last = merged[merged.length - 1];
        if (last && Math.abs(rc.top - last.top) < h * RULER_MERGE_RATIO) {
          last.bottom = Math.max(last.bottom, rc.bottom);
          last.left = Math.min(last.left, rc.left);
          last.right = Math.max(last.right, rc.right);
        } else {
          merged.push({ top: rc.top, bottom: rc.bottom, left: rc.left, right: rc.right });
        }
      });
      merged.forEach(function (m) {
        lines.push({ top: m.top - boxRect.top, bottom: m.bottom - boxRect.top, left: m.left - boxRect.left, right: m.right - boxRect.left, par: pi });
      });
    });
    return lines;
  }
  function rulerApply(box) {
    if (!box || !box.classList.contains('ruler-on')) return;
    var band = box.querySelector('.ruler-band');
    var lines = lineRectsOf(box);
    ruler.lines = lines;
    ruler.box = box;
    if (!lines.length) { if (band) band.style.display = 'none'; return; }
    if (ruler.idx >= lines.length) ruler.idx = lines.length - 1;
    if (ruler.idx < 0) ruler.idx = 0;
    var ln = lines[ruler.idx];
    if (band) {
      band.style.display = 'block';
      band.style.top = (ln.top - RULER_PAD) + 'px';
      band.style.height = (ln.bottom - ln.top + RULER_PAD + RULER_PAD) + 'px';
    }
    box.querySelectorAll(':scope > p').forEach(function (p, pi) { p.classList.toggle('ruler-cur', pi === ln.par); });
  }
  function rulerEnable(box) {
    if (!box) return;
    box.classList.add('ruler-on');
    if (!box.querySelector('.ruler-band')) {
      var band = document.createElement('div');
      band.className = 'ruler-band';
      band.setAttribute('aria-hidden', 'true');
      box.appendChild(band);
    }
    ruler.idx = 0;
    rulerApply(box);
  }
  function rulerDisable(scope) {
    scope.querySelectorAll('.act-text.ruler-on').forEach(function (box) {
      box.classList.remove('ruler-on');
      box.querySelectorAll(':scope > p').forEach(function (p) { p.classList.remove('ruler-cur'); });
      var band = box.querySelector('.ruler-band');
      if (band) band.parentNode.removeChild(band);
    });
    ruler.box = null; ruler.lines = [];
  }
  function rulerGo(delta) {
    var box = ruler.box;
    if (!box || !document.body.contains(box)) return;
    rulerApply(box);
    if (!ruler.lines.length) return;
    ruler.idx = Math.max(0, Math.min(ruler.lines.length - 1, ruler.idx + delta));
    rulerApply(box);
    var band = box.querySelector('.ruler-band');
    if (band) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { band.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); } catch (e) {}
    }
  }
  function rulerSnapToPar(box, pi) {
    if (!box || !box.classList.contains('ruler-on')) return;
    var lines = lineRectsOf(box);
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].par === pi) { ruler.idx = i; break; }
    }
    rulerApply(box);
  }
  function rulerClickLine(box, y) {
    var lines = lineRectsOf(box);
    var boxTop = box.getBoundingClientRect().top;
    var best = -1, bestD = Infinity;
    lines.forEach(function (ln, i) {
      var d = Math.abs((boxTop + ln.top + ln.bottom) / RULER_MID_DIV - y);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) { ruler.idx = best; rulerApply(box); }
  }
  window.addEventListener('resize', function () {
    if (ruler.box && document.body.contains(ruler.box)) rulerApply(ruler.box);
  });

  // ---------- 单步闯关：一次只显示一幕中的一段，听完再走下一步 ----------
  var step = { on: false, act: 0, i: 0 };
  function stepPlay(root, sampleKey, panel) {
    var act = D.samples[sampleKey].podcast.acts[step.act];
    var pi = step.i, last = pi === act.paragraphs.length - 1;
    var p = panel.querySelector('.step-text p');
    var playBtn = panel.querySelector('[data-step="play"]');
    var kind = H.playAudioId(act.audioId + '_P' + pi, {
      fallbackText: act.paragraphs[pi],
      onEnd: function () {
        if (p) p.classList.remove('speaking');
        var box = panel.querySelector('.step-text');
        if (box) box.classList.remove('spot-on');
        if (playBtn) playBtn.textContent = '▶ 再听一次';
      }
    });
    if (p) { p.classList.add('speaking'); H.spotlightParagraph(p); }
    recordLast(sampleKey, step.act, pi);
    var st = panel.querySelector('#stepStatus');
    if (st) st.textContent = kind === 'real'
      ? '正在读这一步，听完点「' + (last ? '本幕完成' : '下一步') + '」。'
      : '浏览器合成降级 · 正在读这一步。';
  }
  function renderStep(root, sampleKey) {
    var S = D.samples[sampleKey], act = S.podcast.acts[step.act];
    var panel = root.querySelector('#stepPanel');
    if (!panel) return;
    var total = act.paragraphs.length;
    var last = step.i === total - 1;
    var dots = act.paragraphs.map(function (_, i) {
      return '<span class="step-dot' + (i < step.i ? ' done' : (i === step.i ? ' cur' : '')) + '"></span>';
    }).join('');
    panel.innerHTML =
      '<div class="step-top"><span class="step-tag">单步闯关</span>' +
        '<span class="step-count" id="stepCount">第 ' + (step.i + 1) + ' / ' + total + ' 步</span>' +
        '<span class="step-dots">' + dots + '</span></div>' +
      '<h3 class="step-title">' + annotate(act.title) + '</h3>' +
      '<div class="act-text step-text"><p>' + annotate(act.paragraphs[step.i]) + '</p></div>' +
      '<div class="step-acts">' +
        '<button class="step-btn main" data-step="play">▶ 听这一步</button>' +
        (last
          ? '<button class="step-btn done" data-step="finish">✓ 本幕完成</button>'
          : '<button class="step-btn main2" data-step="next">下一步 →</button>') +
        '<button class="step-btn" data-step="exit">退出闯关</button>' +
      '</div>' +
      '<div class="step-status" id="stepStatus">' + (last ? '最后一步啦，听完点「本幕完成」。' : '先听这一步，听完点「下一步」。') + '</div>';
    panel.querySelector('[data-step="play"]').addEventListener('click', function () { stepPlay(root, sampleKey, panel); });
    var nextBtn = panel.querySelector('[data-step="next"]');
    if (nextBtn) nextBtn.addEventListener('click', function () { H.stopAudio(); step.i++; renderStep(root, sampleKey); });
    var finBtn = panel.querySelector('[data-step="finish"]');
    if (finBtn) finBtn.addEventListener('click', function () { H.stopAudio(); if (H.reward) H.reward.act('listen', sampleKey, step.act); renderStepDone(root, sampleKey); });
    panel.querySelector('[data-step="exit"]').addEventListener('click', function () { exitStep(root); });
    recordLast(sampleKey, step.act, step.i);
  }
  function renderStepDone(root, sampleKey) {
    var acts = D.samples[sampleKey].podcast.acts;
    var panel = root.querySelector('#stepPanel');
    if (!panel) return;
    var hasNext = step.act + 1 < acts.length;
    panel.innerHTML =
      '<div class="step-done">' +
        '<div class="sd-ico">🎉</div>' +
        '<h3>这一幕闯关完成！</h3>' +
        '<p>你一步一步听完了「' + esc(acts[step.act].title) + '」。</p>' +
        '<div class="step-acts">' +
          (hasNext ? '<button class="step-btn main" data-step="nextact">进入下一幕 →</button>' : '') +
          '<button class="step-btn main2" data-step="again">再闯一次</button>' +
          '<button class="step-btn" data-step="exit">退出闯关</button>' +
        '</div>' +
      '</div>';
    var na = panel.querySelector('[data-step="nextact"]');
    if (na) na.addEventListener('click', function () { step.act++; step.i = 0; renderStep(root, sampleKey); });
    panel.querySelector('[data-step="again"]').addEventListener('click', function () { step.i = 0; renderStep(root, sampleKey); });
    panel.querySelector('[data-step="exit"]').addEventListener('click', function () { exitStep(root); });
  }
  function enterStep(root, sampleKey) {
    H.stopAudio();
    var player = root.querySelector('.pod-player');
    if (!player) return;
    var tab = root.querySelector('.act-tab.active');
    var ai = tab ? parseInt(tab.getAttribute('data-act'), RADIX_DEC) : 0;
    var acts = D.samples[sampleKey].podcast.acts;
    var prev = state.last;
    step.on = true; step.act = ai;
    step.i = (prev && prev.sample === sampleKey && prev.act === ai && prev.par != null) ? prev.par : 0;
    if (step.i >= acts[ai].paragraphs.length) step.i = 0;
    root.querySelectorAll('.act-text.hidden-text').forEach(function (t) { t.classList.remove('hidden-text'); });
    var tt = root.querySelector('[data-pod="toggletext"]');
    if (tt) tt.textContent = '只听模式';
    player.classList.add('step-on');
    var panel = root.querySelector('#stepPanel');
    if (panel) panel.hidden = false;
    var btn = root.querySelector('[data-pod="step"]');
    if (btn) btn.textContent = '退出闯关';
    renderStep(root, sampleKey);
    try { player.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) {}
  }
  function exitStep(root) {
    H.stopAudio();
    step.on = false;
    var player = root.querySelector('.pod-player');
    if (player) player.classList.remove('step-on');
    var panel = root.querySelector('#stepPanel');
    if (panel) { panel.hidden = true; panel.innerHTML = ''; }
    var btn = root.querySelector('[data-pod="step"]');
    if (btn) btn.textContent = '单步闯关';
  }

  // ---------- 播放控制条 ----------
  function playerBarHTML() {
    var rulerOn = rulerEnabled();
    return '<div class="pod-bar">' +
      '<button class="pod-btn main" data-pod="playall">▶ 播放本幕</button>' +
      '<button class="pod-btn" data-pod="pause">暂停</button>' +
      '<button class="pod-btn" data-pod="resume">继续</button>' +
      '<button class="pod-btn" data-pod="stop">停止</button>' +
      '<button class="pod-btn" data-pod="toggletext">只听模式</button>' +
      '<button class="pod-btn" data-pod="spot">聚光灯：' + (H.spotEnabled() ? '开' : '关') + '</button>' +
      '<button class="pod-btn" data-pod="step">单步闯关</button>' +
      '<button class="pod-btn" data-pod="ruler">阅读尺：' + (rulerOn ? '开' : '关') + '</button>' +
      '<span class="ruler-nav' + (rulerOn ? ' show' : '') + '">' +
        '<button class="pod-btn" data-ruler="up">▲ 上一行</button>' +
        '<button class="pod-btn" data-ruler="down">▼ 下一行</button>' +
      '</span>' +
      '<div class="pod-speed">语速' +
        '<button data-rate="0.75">慢</button>' +
        '<button data-rate="1" class="on">正常</button>' +
        '<button data-rate="1.25">快</button>' +
      '</div><span class="pod-progress" id="podStatus">就绪</span></div>';
  }
  function bindPlayerBar(root, sampleKey) {
    var S = D.samples[sampleKey], acts = S.podcast.acts;
    function curAct() {
      var el = root.querySelector('.act-tab.active');
      return el ? parseInt(el.getAttribute('data-act'), RADIX_DEC) : 0;
    }
    root.querySelectorAll('[data-pod]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cmd = b.getAttribute('data-pod');
        var idx = curAct(), act = acts[idx];
        if (cmd === 'playall') {
          if (step.on) exitStep(root);
          recordLast(sampleKey, idx, null);
          playActSequential(root, sampleKey, idx);
        } else if (cmd === 'pause') {
          H.pauseAudio(); root.querySelector('#podStatus').textContent = '已暂停';
        } else if (cmd === 'resume') {
          H.resumeAudio(); root.querySelector('#podStatus').textContent = '播放中';
        } else if (cmd === 'stop') {
          H.stopAudio(); root.querySelector('#podStatus').textContent = '已停止';
          var sst = root.querySelector('#stepStatus');
          if (sst) sst.textContent = '已停止，点「▶ 听这一步」再听一次。';
        } else if (cmd === 'toggletext') {
          var t = step.on ? root.querySelector('.step-text') : (root.querySelector('.act-panel.active .act-text') || root.querySelector('.act-text'));
          if (t) {
            var hidden = t.classList.toggle('hidden-text');
            b.textContent = hidden ? '显示文字' : '只听模式';
          }
        } else if (cmd === 'spot') {
          var on = !H.spotEnabled();
          try { localStorage.setItem(H.SPOT_LS, on ? '1' : '0'); } catch (e) {}
          b.textContent = '聚光灯：' + (on ? '开' : '关');
          root.querySelectorAll('.act-text').forEach(function (t) {
            t.classList.toggle('spot-on', on && !!t.querySelector('p.speaking'));
          });
        } else if (cmd === 'step') {
          if (step.on) exitStep(root); else enterStep(root, sampleKey);
        } else if (cmd === 'ruler') {
          var rOn = !rulerEnabled();
          try { localStorage.setItem(RULER_LS, rOn ? '1' : '0'); } catch (e) {}
          b.textContent = '阅读尺：' + (rOn ? '开' : '关');
          var nav = root.querySelector('.ruler-nav');
          if (nav) nav.classList.toggle('show', rOn);
          if (rOn) rulerEnable(root.querySelector('.act-panel.active .act-text') || root.querySelector('.act-text'));
          else rulerDisable(root);
        }
      });
    });
    root.querySelectorAll('[data-ruler]').forEach(function (b) {
      b.addEventListener('click', function () { rulerGo(b.getAttribute('data-ruler') === 'up' ? -1 : 1); });
    });
    root.querySelectorAll('.act-panel .act-text').forEach(function (box) {
      box.addEventListener('click', function (e) {
        if (!box.classList.contains('ruler-on')) return;
        if (e.target.closest && e.target.closest('.mini-speak, .py-term')) return;
        var p = e.target.closest ? e.target.closest('p') : null;
        if (p && p.parentNode === box) rulerClickLine(box, e.clientY);
      });
    });
    root.querySelectorAll('[data-rate]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = parseFloat(b.getAttribute('data-rate'));
        H.setRate(r);
        root.querySelectorAll('[data-rate]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    root.querySelectorAll('.act-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        if (step.on) exitStep(root);
        H.stopAudio();
        var idx = parseInt(t.getAttribute('data-act'), RADIX_DEC);
        root.querySelectorAll('.act-tab').forEach(function (x) { x.classList.remove('active'); });
        root.querySelectorAll('.act-panel').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        root.querySelector('.act-panel[data-act="' + idx + '"]').classList.add('active');
        root.querySelector('#podStatus').textContent = '就绪';
        if (rulerEnabled()) { rulerDisable(root); rulerEnable(root.querySelector('.act-panel.active .act-text')); }
        recordTab(sampleKey, idx);
      });
    });
    root.querySelectorAll('[data-par]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = curAct(), act = acts[idx], pi = parseInt(b.getAttribute('data-par'), RADIX_DEC);
        var text = act.paragraphs[pi];
        var p = b.closest('p');
        // 先启动播放（内部 stopAudio 会清高亮），再加高亮，避免被自身清除
        var kind = H.playAudioId(act.audioId + '_P' + pi, {
          fallbackText: text,
          onEnd: function () {
            p.classList.remove('speaking');
            var box = p.closest('.act-text');
            if (box) box.classList.remove('spot-on');
          }
        });
        root.querySelectorAll('.act-text p').forEach(function (x) { x.classList.remove('speaking'); });
        p.classList.add('speaking');
        H.spotlightParagraph(p);
        rulerSnapToPar(p.closest('.act-text'), pi);
        recordLast(sampleKey, idx, pi);
        root.querySelector('#podStatus').textContent = kind === 'real'
          ? '朗读段落 ' + (pi + 1)
          : '浏览器合成降级 · 段落 ' + (pi + 1);
      });
    });
  }
  /** 分幕连播：逐段真实音频顺序播放并精确高亮，播完自动进入下一幕 */
  function playActSequential(root, sampleKey, startIdx) {
    var acts = D.samples[sampleKey].podcast.acts;
    function stepAct(ai) {
      if (ai >= acts.length) { root.querySelector('#podStatus').textContent = '播客已播完'; return; }
      root.querySelectorAll('.act-tab').forEach(function (x) { x.classList.toggle('active', parseInt(x.getAttribute('data-act'), RADIX_DEC) === ai); });
      root.querySelectorAll('.act-panel').forEach(function (x) { x.classList.toggle('active', parseInt(x.getAttribute('data-act'), RADIX_DEC) === ai); });
      if (rulerEnabled()) { rulerDisable(root); rulerEnable(root.querySelector('.act-panel.active .act-text')); }
      var act = acts[ai];
      var paras = root.querySelectorAll('.act-panel[data-act="' + ai + '"] .act-text p');
      root.querySelector('#podStatus').textContent = '第' + (ai + 1) + '幕';
      function stepPar(pi) {
        if (pi >= act.paragraphs.length) {
          if (H.reward) H.reward.act('listen', sampleKey, ai);
          stepAct(ai + 1);
          return;
        }
        var p = paras[pi];
        var id = act.audioId + '_P' + pi;
        // 先播放（内部 stopAudio 清高亮），再高亮当前段，避免被自身清除
        var kind = H.playAudioId(id, { fallbackText: act.paragraphs[pi] });
        paras.forEach(function (x) { x.classList.remove('speaking'); });
        if (p) { p.classList.add('speaking'); H.spotlightParagraph(p); rulerSnapToPar(p.closest('.act-text'), pi); }
        recordLast(sampleKey, ai, pi);
        if (H.player.audio) {
          H.player.audio.onended = function () {
            H.player.audio = null; H.player.id = null;
            stepPar(pi + 1);
          };
        } else {
          // 降级：不自动跳段，避免未核实的同步进度
          root.querySelector('#podStatus').textContent = '浏览器合成降级 · 本段';
        }
      }
      stepPar(0);
    }
    stepAct(startIdx);
  }

  // ============ George 学习空间 ============
  function renderGeorge(sampleKey) {
    var S = D.samples[sampleKey];
    var host = document.getElementById('georgeSample');
    step.on = false;
    var actsTabs = S.podcast.acts.map(function (a, i) {
      return '<button class="act-tab' + (i === 0 ? ' active' : '') + '" data-act="' + i + '">' + annotate(a.title) + '</button>';
    }).join('');
    var actsPanels = S.podcast.acts.map(function (a, i) {
      var ps = a.paragraphs.map(function (p, pi) {
        return '<p>' + annotate(p) + ' <button class="mini-speak" data-par="' + pi + '">朗读</button></p>';
      }).join('');
      return '<div class="act-panel' + (i === 0 ? ' active' : '') + '" data-act="' + i + '"><h3>' + annotate(a.title) + '</h3><div class="act-text">' + ps + '</div></div>';
    }).join('');

    // 费曼题：两级提示 + 自评，不含参考答案
    var fqCards = S.feynman.map(function (q, i) {
      var rec = state['fq_' + q.id] || '';
      function rateBtn(v, label, cls) {
        return '<button class="rate-btn ' + cls + (rec === v ? ' on' : '') + '" data-fq="' + q.id + '" data-rate-val="' + v + '">' + label + '</button>';
      }
      return '<div class="card span-12 fq-card">' +
        '<div class="fq-head"><span class="fq-idx">' + (i + 1) + '</span><span class="fq-q">' + annotate(q.q) + '</span></div>' +
        '<div class="fq-goal">回答目标：' + annotate(q.goal) + '　·　关联 ' + annotate(q.link) + '</div>' +
        '<div class="fq-hints">' +
          '<button class="hint-btn" data-hint="1" data-q="' + q.id + '">一级方向提示</button>' +
          '<button class="hint-btn" data-hint="2" data-q="' + q.id + '">二级关键词提示</button>' +
          '<div class="hint-box" id="h1-' + q.id + '"><b>方向：</b>' + annotate(q.hint1) + '</div>' +
          '<div class="hint-box" id="h2-' + q.id + '"><b>关键词：</b>' + annotate(q.hint2) + '</div>' +
        '</div>' +
        '<div class="fq-rate"><span class="rlabel">说完自己评：</span>' +
          rateBtn('got', '我会了', '') + rateBtn('unsure', '不确定', '') + rateBtn('again', '再听一次', 'again') +
        '</div></div>';
    }).join('');

    var dualRows = S.dualTranslate.map(function (p) {
      return '<div class="dict-row"><span>' + annotate(p[0]) + '</span><span class="mid">→</span><span class="rt">' + annotate(p[1]) + '</span></div>';
    }).join('');

    var microQs = S.micro.questions.map(function (q, i) {
      return '<div class="qblock"><div class="qtag">第' + (i + 1) + '问</div><div class="qtext">' + annotate(q) + '</div></div>';
    }).join('');
    var microOutline = S.micro.outline.map(function (o) { return '<div>' + annotate(o) + '</div>'; }).join('');

    // 实验与图廊复用 2.0 结构（按样板给出）
    var exp = experimentHTML(sampleKey);
    var gallerySlots = (H.ASSETS ? H.ASSETS.bySample(sampleKey) : []).map(function (a) {
      return '<div class="asset-slot" data-asset-id="' + a.asset_id + '"></div>';
    }).join('');

    host.innerHTML =
      '<div class="card span-12 pod-player" data-read>' +
        '<div class="kicker"><span class="dot"></span>① 听历史故事 · 分幕播客</div>' +
        '<h2>' + annotate(S.podcast.title) + '</h2>' +
        '<p style="font-size:.84em">' + esc(S.podcast.durationHint) + '　·　默认不自动播放　·　' + esc(S.disclaimer) + '</p>' +
        playerBarHTML() +
        '<div class="act-tabs">' + actsTabs + '</div>' +
        actsPanels +
        '<div class="step-panel" id="stepPanel" hidden></div>' +
        '<p class="pod-sim-note">说明：播客逐段均为真实神经语音（温暖叙事女声 · 44.1kHz 高保真），高亮与音频精确同步，支持暂停/继续/停止/语速调节；若音频文件缺失则自动降级为浏览器合成朗读，同样支持上述控制，不阻塞交互。</p>' +
      '</div>' +
      exp +
      '<div class="card span-12">' +
        '<div class="kicker"><span class="dot"></span>③ 费曼双译闯关 · 先自己说</div>' +
        '<h2>' + esc(S.feynman.length) + ' 道具体问题（两级提示 · 参考答案在家长空间）</h2>' +
        '<p style="font-size:.82em">先口头回答；卡住时逐级点开提示。本空间不显示参考答案，答案与朗读请在家长陪练空间查看。</p>' +
        fqCards +
      '</div>' +
      '<div class="card span-6">' +
        '<div class="kicker"><span class="dot"></span>④ 口语 → 术语双译</div>' +
        '<h2>把生活语言升级为得分术语</h2>' +
        '<p style="font-size:.82em">先保护孩子正确的历史逻辑，再贴术语标签，不把口语判为错误。</p>' +
        dualRows +
      '</div>' +
      '<div class="card span-6">' +
        '<div class="kicker"><span class="dot"></span>⑤ 微材料题 · 提纲先于长答案</div>' +
        '<h2>' + annotate(S.examTarget) + '</h2>' +
        '<span class="tag-rebuild">重建训练题</span>' +
        '<p class="cap-note">' + esc(S.micro.note) + '</p>' +
        '<div class="qblock"><div class="qtag">材料</div><div class="qtext" style="font-weight:500;font-size:.9em">' + annotate(S.micro.material) + '</div></div>' +
        microQs +
        '<div class="outline"><b>提纲参考：</b>' + microOutline + '</div>' +
      '</div>' +
      '<div class="card span-12 asset-gallery ' + esc(H.regOf(sampleKey).gallery) + '">' +
        '<div class="kicker"><span class="dot"></span>历史场景图廊 · 视觉辅助</div>' +
        '<h2>' + esc(H.regOf(sampleKey).tag) + ' · 历史场景图廊</h2>' +
        '<p style="font-size:.84em">图片仅作情境辅助，不承载答题信息；<b>点击任意图片可放大观看，并阅读详细文字说明</b>，看完用自己的话讲一遍，记得更牢。</p>' +
        '<div class="gallery-grid">' + gallerySlots + '</div>' +
      '</div>';

    bindPlayerBar(host, sampleKey);
    bindPyTerms(host);
    if (rulerEnabled()) rulerEnable(host.querySelector('.act-panel.active .act-text'));
    // 提示逐级
    host.querySelectorAll('[data-hint]').forEach(function (b) {
      b.addEventListener('click', function () {
        var box = document.getElementById('h' + b.getAttribute('data-hint') + '-' + b.getAttribute('data-q'));
        if (box) box.classList.toggle('show');
      });
    });
    // 自评（记录但不直接等同掌握）
    host.querySelectorAll('[data-rate-val]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-fq'), v = b.getAttribute('data-rate-val');
        state['fq_' + id] = v; H.save();
        if (H.reward) H.reward.act('fq', sampleKey, id);
        b.parentNode.querySelectorAll('.rate-btn').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    if (H.ASSETS) H.ASSETS.mountAll(host);
    renderResume();
  }

  function experimentHTML(sampleKey) {
    var E = H.regOf(sampleKey).experiment;
    if (!E) return '';
    var opts = E.options.map(function (o, i) {
      return '<button class="opt" data-exp="' + sampleKey + '_' + i + '">' +
        '<div class="ol">' + esc(o.label) + '</div><div class="ot">' + annotate(o.title) + '</div>' +
        '<div class="od">' + annotate(o.desc) + '</div></button>';
    }).join('');
    var results = E.results.map(function (r, i) {
      return '<div class="result" id="exp-' + sampleKey + '_' + i + '"><h4>' + esc(r.title) + '</h4>' +
        '<p>' + annotate(r.text) + '</p></div>';
    }).join('');
    return '<div class="card span-8" data-read>' +
      '<div class="kit-label"><span class="box">2</span>创造实验</div>' +
      '<h2>' + annotate(E.title) + '</h2>' +
      '<div class="scenario"><div class="role">' + esc(E.role) + '</div><p>' + annotate(E.prompt) + '</p></div>' +
      '<div class="opts">' + opts + '</div>' + results +
      '</div>';
  }

  // 绑定实验决策（方案与结果均由样板注册表驱动）
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-exp]');
    if (!b) return;
    var parts = b.getAttribute('data-exp').split('_');
    var key = parts[0], idx = parts[1];
    var res = document.getElementById('exp-' + key + '_' + idx);
    var other = document.getElementById('exp-' + key + '_' + (idx === '0' ? '1' : '0'));
    if (res) res.classList.add('show');
    if (other) other.classList.remove('show');
  });

  H.renderGeorge = renderGeorge;
})();
