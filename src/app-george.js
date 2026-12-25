/*
[INPUT]: 依赖 window.HH3 核心层的 state/save/esc、音频引擎、聚光灯与 selectSample；依赖 window.HH_DATA.pinyin 注音表与 window.HHAssets 挂载视觉资产
[OUTPUT]: 向 window.HH3 挂载 renderGeorge()：播客分幕播放条与连播、费曼提示与自评、实验、双译与微材料题、生僻字注音 ruby（点击朗读）、继续上次学习入口（state.last）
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

  // ---------- 播放控制条 ----------
  function playerBarHTML() {
    return '<div class="pod-bar">' +
      '<button class="pod-btn main" data-pod="playall">▶ 播放本幕</button>' +
      '<button class="pod-btn" data-pod="pause">暂停</button>' +
      '<button class="pod-btn" data-pod="resume">继续</button>' +
      '<button class="pod-btn" data-pod="stop">停止</button>' +
      '<button class="pod-btn" data-pod="toggletext">只听模式</button>' +
      '<button class="pod-btn" data-pod="spot">聚光灯：' + (H.spotEnabled() ? '开' : '关') + '</button>' +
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
          recordLast(sampleKey, idx, null);
          playActSequential(root, sampleKey, idx);
        } else if (cmd === 'pause') {
          H.pauseAudio(); root.querySelector('#podStatus').textContent = '已暂停';
        } else if (cmd === 'resume') {
          H.resumeAudio(); root.querySelector('#podStatus').textContent = '播放中';
        } else if (cmd === 'stop') {
          H.stopAudio(); root.querySelector('#podStatus').textContent = '已停止';
        } else if (cmd === 'toggletext') {
          var t = root.querySelector('.act-panel.active .act-text') || root.querySelector('.act-text');
          var hidden = t.classList.toggle('hidden-text');
          b.textContent = hidden ? '显示文字' : '只听模式';
        } else if (cmd === 'spot') {
          var on = !H.spotEnabled();
          try { localStorage.setItem(H.SPOT_LS, on ? '1' : '0'); } catch (e) {}
          b.textContent = '聚光灯：' + (on ? '开' : '关');
          root.querySelectorAll('.act-text').forEach(function (t) {
            t.classList.toggle('spot-on', on && !!t.querySelector('p.speaking'));
          });
        }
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
        H.stopAudio();
        var idx = parseInt(t.getAttribute('data-act'), RADIX_DEC);
        root.querySelectorAll('.act-tab').forEach(function (x) { x.classList.remove('active'); });
        root.querySelectorAll('.act-panel').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        root.querySelector('.act-panel[data-act="' + idx + '"]').classList.add('active');
        root.querySelector('#podStatus').textContent = '就绪';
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
      var act = acts[ai];
      var paras = root.querySelectorAll('.act-panel[data-act="' + ai + '"] .act-text p');
      root.querySelector('#podStatus').textContent = '第' + (ai + 1) + '幕';
      function stepPar(pi) {
        if (pi >= act.paragraphs.length) { stepAct(ai + 1); return; }
        var p = paras[pi];
        var id = act.audioId + '_P' + pi;
        // 先播放（内部 stopAudio 清高亮），再高亮当前段，避免被自身清除
        var kind = H.playAudioId(id, { fallbackText: act.paragraphs[pi] });
        paras.forEach(function (x) { x.classList.remove('speaking'); });
        if (p) { p.classList.add('speaking'); H.spotlightParagraph(p); }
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
        '<p style="font-size:.84em">图片仅作情境辅助，不承载答题信息；缺失素材显示中性降级。</p>' +
        '<div class="gallery-grid">' + gallerySlots + '</div>' +
      '</div>';

    bindPlayerBar(host, sampleKey);
    bindPyTerms(host);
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
