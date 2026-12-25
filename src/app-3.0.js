/*
[INPUT]: 读取全局 window.HH_DATA / window.HH_AUDIO 与 window.HHAssets，访问 localStorage（进度与 PIN 哈希）、sessionStorage（家长解锁态）与浏览器 Audio/speechSynthesis 接口
[OUTPUT]: 挂载三空间渲染与事件逻辑（George 学习、家长陪练 PIN 门槛、知识网络），含播客段落聚光灯与只听模式（偏好键 hh3_spot_v1）；以 state.sample 同步三空间样板并写入本地进度键 hh3_state_v1
[POS]: src/ 的前端交互主体，由 build_3.0.py 内嵌进产物，只渲染孩子空间允许可见的内容，知识节点状态按课次级ID跨样板共享
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
/* ============================================================
 * HISTORY HIGHWAY 3.0 · 三空间应用逻辑
 * 数据：window.HH_DATA / window.HH_AUDIO / window.HH_ASSET_MANIFEST
 * 原则：内容由数据渲染；孩子空间不渲染参考答案与家长讲稿；
 *       音频按需加载、缺失降级；进度本地保存；不伪造状态。
 * ============================================================ */
(function () {
  'use strict';
  var D = window.HH_DATA, AUDIO = window.HH_AUDIO || {}, ASSETS = window.HHAssets;
  if (window.__HH_SAMPLE_BOOTSTRAP__) window.__HH_SAMPLE_BOOTSTRAP__(D, AUDIO);
  var LS = 'hh3_state_v1';
  var state = load();
  function load() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- 音频引擎：唯一 ID -> 资源，按需加载，统一支持暂停/继续/停止/调速 ----------
  // player.mode: 'real'（真实神经语音）| 'tts'（浏览器合成降级/脚本朗读）| null
  var player = { audio: null, id: null, rate: 1, mode: null, ttsText: '', ttsBtn: null };
  function audioSrc(id) {
    var rec = AUDIO[id];
    if (!rec) return null;
    if (rec.data) return rec.data;
    if (rec.src) return rec.src;
    return null;
  }
  function audioReady(id) {
    var rec = AUDIO[id];
    return !!(rec && (rec.data || rec.src) && rec.status === 'READY');
  }
  function resetSpeakBtns() {
    document.querySelectorAll('.mini-speak.playing').forEach(function (b) {
      b.classList.remove('playing');
      b.textContent = b.getAttribute('data-label') || '朗读';
    });
    if (player.ttsBtn) {
      player.ttsBtn.classList.remove('playing');
      player.ttsBtn.textContent = player.ttsBtn.getAttribute('data-label') || '朗读';
    }
    player.ttsBtn = null;
  }
  function stopAudio() {
    if (player.audio) { try { player.audio.pause(); } catch (e) {} }
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    player.audio = null; player.id = null; player.mode = null; player.ttsText = '';
    resetSpeakBtns();
    clearActHighlight();
  }
  function clearActHighlight() {
    document.querySelectorAll('.act-text p.speaking').forEach(function (x) { x.classList.remove('speaking'); });
    document.querySelectorAll('.act-text.spot-on').forEach(function (x) { x.classList.remove('spot-on'); });
  }
  // 段落聚光灯：当前朗读段放大提亮并滚入视野，其余段淡化；偏好持久化，默认开启
  var SPOT_LS = 'hh3_spot_v1';
  function spotEnabled() {
    try { return localStorage.getItem(SPOT_LS) !== '0'; } catch (e) { return true; }
  }
  function spotlightParagraph(p) {
    if (!p) return;
    var box = p.closest('.act-text');
    if (!box) return;
    if (spotEnabled()) box.classList.add('spot-on');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { p.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
  }
  /** 播放音频ID；缺失时用 speechSynthesis 降级（不阻塞交互） */
  function playAudioId(id, opt) {
    opt = opt || {};
    stopAudio();
    var src = audioSrc(id);
    if (audioReady(id) && src) {
      var a = new Audio(src);
      a.playbackRate = player.rate;
      player.audio = a; player.id = id; player.mode = 'real';
      a.onended = function () { player.audio = null; player.id = null; player.mode = null; if (opt.onEnd) opt.onEnd(); };
      a.onerror = function () { player.audio = null; player.id = null; player.mode = null; ttsFallback(opt.fallbackText || ''); };
      a.play().catch(function () { player.audio = null; player.id = null; player.mode = null; ttsFallback(opt.fallbackText || ''); });
      return 'real';
    }
    ttsFallback(opt.fallbackText || '', null, opt.onEnd);
    return 'fallback';
  }
  /** 统一 TTS 合成入口：纳入 player 状态机，支持暂停/继续/停止/调速 */
  function speakTTS(text, btn, onEnd) {
    if (!text || !('speechSynthesis' in window)) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = player.rate;
    player.mode = 'tts'; player.ttsText = text; player.ttsBtn = btn || null;
    if (btn) { btn.classList.add('playing'); btn.textContent = '停止'; }
    u.onend = function () {
      if (player.mode === 'tts' && player.ttsText === text) {
        player.mode = null; player.ttsText = '';
        if (player.ttsBtn === btn) { player.ttsBtn = null; }
      }
      if (btn) { btn.classList.remove('playing'); btn.textContent = btn.getAttribute('data-label') || '朗读'; }
      if (onEnd) onEnd();
    };
    u.onerror = function () {
      if (btn) { btn.classList.remove('playing'); btn.textContent = btn.getAttribute('data-label') || '朗读'; }
    };
    window.speechSynthesis.speak(u);
  }
  function ttsFallback(text, btn, onEnd) { speakTTS(text, btn, onEnd); }
  function pauseAudio() {
    if (player.mode === 'real' && player.audio) { try { player.audio.pause(); } catch (e) {} }
    else if (player.mode === 'tts' && 'speechSynthesis' in window) { try { window.speechSynthesis.pause(); } catch (e) {} }
  }
  function resumeAudio() {
    if (player.mode === 'real' && player.audio) { try { player.audio.play(); } catch (e) {} }
    else if (player.mode === 'tts' && 'speechSynthesis' in window) { try { window.speechSynthesis.resume(); } catch (e) {} }
  }
  function setRate(r) {
    player.rate = r;
    if (player.mode === 'real' && player.audio) {
      try { player.audio.playbackRate = r; } catch (e) {}
    } else if (player.mode === 'tts' && player.ttsText) {
      // 浏览器合成无法对已排队的 utterance 动态变速，按新语速重播当前文本
      var txt = player.ttsText, btn = player.ttsBtn;
      speakTTS(txt, btn);
    }
  }
  /** 朗读任意文字（家长长脚本按需朗读：浏览器合成，纳入统一状态机） */
  function speakText(text, btn) {
    if (!('speechSynthesis' in window)) { if (btn) btn.textContent = '不支持朗读'; return; }
    if (btn && btn.classList.contains('playing')) { stopAudio(); return; }
    stopAudio();
    document.querySelectorAll('.mini-speak.playing').forEach(function (b) {
      b.classList.remove('playing'); b.textContent = '朗读';
    });
    speakTTS(text, btn);
  }

  // ---------- 播放控制条 ----------
  function playerBarHTML() {
    return '<div class="pod-bar">' +
      '<button class="pod-btn main" data-pod="playall">▶ 播放本幕</button>' +
      '<button class="pod-btn" data-pod="pause">暂停</button>' +
      '<button class="pod-btn" data-pod="resume">继续</button>' +
      '<button class="pod-btn" data-pod="stop">停止</button>' +
      '<button class="pod-btn" data-pod="toggletext">只听模式</button>' +
      '<button class="pod-btn" data-pod="spot">聚光灯：' + (spotEnabled() ? '开' : '关') + '</button>' +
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
      return el ? parseInt(el.getAttribute('data-act'), 10) : 0;
    }
    root.querySelectorAll('[data-pod]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cmd = b.getAttribute('data-pod');
        var idx = curAct(), act = acts[idx];
        if (cmd === 'playall') {
          playActSequential(root, sampleKey, idx);
        } else if (cmd === 'pause') {
          pauseAudio(); root.querySelector('#podStatus').textContent = '已暂停';
        } else if (cmd === 'resume') {
          resumeAudio(); root.querySelector('#podStatus').textContent = '播放中';
        } else if (cmd === 'stop') {
          stopAudio(); root.querySelector('#podStatus').textContent = '已停止';
        } else if (cmd === 'toggletext') {
          var t = root.querySelector('.act-panel.active .act-text') || root.querySelector('.act-text');
          var hidden = t.classList.toggle('hidden-text');
          b.textContent = hidden ? '显示文字' : '只听模式';
        } else if (cmd === 'spot') {
          var on = !spotEnabled();
          try { localStorage.setItem(SPOT_LS, on ? '1' : '0'); } catch (e) {}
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
        setRate(r);
        root.querySelectorAll('[data-rate]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    root.querySelectorAll('.act-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        stopAudio();
        var idx = parseInt(t.getAttribute('data-act'), 10);
        root.querySelectorAll('.act-tab').forEach(function (x) { x.classList.remove('active'); });
        root.querySelectorAll('.act-panel').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        root.querySelector('.act-panel[data-act="' + idx + '"]').classList.add('active');
        root.querySelector('#podStatus').textContent = '就绪';
      });
    });
    root.querySelectorAll('[data-par]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = curAct(), act = acts[idx], pi = parseInt(b.getAttribute('data-par'), 10);
        var text = act.paragraphs[pi];
        var p = b.closest('p');
        // 先启动播放（内部 stopAudio 会清高亮），再加高亮，避免被自身清除
        var kind = playAudioId(act.audioId + '_P' + pi, {
          fallbackText: text,
          onEnd: function () {
            p.classList.remove('speaking');
            var box = p.closest('.act-text');
            if (box) box.classList.remove('spot-on');
          }
        });
        root.querySelectorAll('.act-text p').forEach(function (x) { x.classList.remove('speaking'); });
        p.classList.add('speaking');
        spotlightParagraph(p);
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
      root.querySelectorAll('.act-tab').forEach(function (x) { x.classList.toggle('active', parseInt(x.getAttribute('data-act'), 10) === ai); });
      root.querySelectorAll('.act-panel').forEach(function (x) { x.classList.toggle('active', parseInt(x.getAttribute('data-act'), 10) === ai); });
      var act = acts[ai];
      var paras = root.querySelectorAll('.act-panel[data-act="' + ai + '"] .act-text p');
      root.querySelector('#podStatus').textContent = '第' + (ai + 1) + '幕';
      function stepPar(pi) {
        if (pi >= act.paragraphs.length) { stepAct(ai + 1); return; }
        var p = paras[pi];
        var id = act.audioId + '_P' + pi;
        // 先播放（内部 stopAudio 清高亮），再高亮当前段，避免被自身清除
        var kind = playAudioId(id, { fallbackText: act.paragraphs[pi] });
        paras.forEach(function (x) { x.classList.remove('speaking'); });
        if (p) { p.classList.add('speaking'); spotlightParagraph(p); }
        if (player.audio) {
          player.audio.onended = function () {
            player.audio = null; player.id = null;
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

  // ---------- 样板注册表与通用数据访问 ----------
  var REG = (D && D.registry) || [];
  function regOf(k) {
    for (var i = 0; i < REG.length; i++) if (REG[i].id === k) return REG[i];
    return { id: k, tag: '样板 ' + k, line: '', title: '', meta: '', short: '', network: '', gallery: '', experiment: null };
  }
  function openSampleIds() {
    return REG.filter(function (r) { return !r.locked; }).map(function (r) { return r.id; });
  }
  function pickCardHTML(r, light) {
    var meta = light
      ? (r.network || r.short || r.title)
      : (r.meta || r.short || r.title);
    return '<button class="pick' + (light ? '' : '') + '" data-sample="' + r.id + '">' +
      '<div class="pk-tag">' + esc(r.tag) + ' · ' + esc(r.line) + '</div>' +
      '<div class="pk-title">' + esc(light ? (r.short || r.title) : r.title) + '</div>' +
      (light ? '' : '<div class="pk-meta">' + esc(meta) + '</div>') +
      '</button>';
  }
  function bindRegistryPickers() {
    ['george', 'parent', 'network'].forEach(function (prefix) {
      var box = document.getElementById(prefix + 'Pick');
      if (!box) return;
      var light = prefix !== 'george';
      box.innerHTML = REG.map(function (r) { return pickCardHTML(r, light); }).join('');
    });
  }
  bindRegistryPickers();

  // ---------- 空间切换（切换时按当前样板同步渲染目标空间） ----------
  function switchSpace(name) {
    document.querySelectorAll('.spacebtn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-space') === name);
    });
    document.querySelectorAll('.space').forEach(function (s) {
      s.classList.toggle('active', s.id === 'space-' + name);
    });
    stopAudio();
    renderSpace(name, curSample());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('.spacebtn').forEach(function (b) {
    b.addEventListener('click', function () { switchSpace(b.getAttribute('data-space')); });
  });

  // ============ George 学习空间 ============
  function renderGeorge(sampleKey) {
    var S = D.samples[sampleKey];
    var host = document.getElementById('georgeSample');
    var actsTabs = S.podcast.acts.map(function (a, i) {
      return '<button class="act-tab' + (i === 0 ? ' active' : '') + '" data-act="' + i + '">' + esc(a.title) + '</button>';
    }).join('');
    var actsPanels = S.podcast.acts.map(function (a, i) {
      var ps = a.paragraphs.map(function (p, pi) {
        return '<p>' + esc(p) + ' <button class="mini-speak" data-par="' + pi + '">朗读</button></p>';
      }).join('');
      return '<div class="act-panel' + (i === 0 ? ' active' : '') + '" data-act="' + i + '"><h3>' + esc(a.title) + '</h3><div class="act-text">' + ps + '</div></div>';
    }).join('');

    // 费曼题：两级提示 + 自评，不含参考答案
    var fqCards = S.feynman.map(function (q, i) {
      var rec = state['fq_' + q.id] || '';
      function rateBtn(v, label, cls) {
        return '<button class="rate-btn ' + cls + (rec === v ? ' on' : '') + '" data-fq="' + q.id + '" data-rate-val="' + v + '">' + label + '</button>';
      }
      return '<div class="card span-12 fq-card">' +
        '<div class="fq-head"><span class="fq-idx">' + (i + 1) + '</span><span class="fq-q">' + esc(q.q) + '</span></div>' +
        '<div class="fq-goal">回答目标：' + esc(q.goal) + '　·　关联 ' + esc(q.link) + '</div>' +
        '<div class="fq-hints">' +
          '<button class="hint-btn" data-hint="1" data-q="' + q.id + '">一级方向提示</button>' +
          '<button class="hint-btn" data-hint="2" data-q="' + q.id + '">二级关键词提示</button>' +
          '<div class="hint-box" id="h1-' + q.id + '"><b>方向：</b>' + esc(q.hint1) + '</div>' +
          '<div class="hint-box" id="h2-' + q.id + '"><b>关键词：</b>' + esc(q.hint2) + '</div>' +
        '</div>' +
        '<div class="fq-rate"><span class="rlabel">说完自己评：</span>' +
          rateBtn('got', '我会了', '') + rateBtn('unsure', '不确定', '') + rateBtn('again', '再听一次', 'again') +
        '</div></div>';
    }).join('');

    var dualRows = S.dualTranslate.map(function (p) {
      return '<div class="dict-row"><span>' + esc(p[0]) + '</span><span class="mid">→</span><span class="rt">' + esc(p[1]) + '</span></div>';
    }).join('');

    var microQs = S.micro.questions.map(function (q, i) {
      return '<div class="qblock"><div class="qtag">第' + (i + 1) + '问</div><div class="qtext">' + esc(q) + '</div></div>';
    }).join('');
    var microOutline = S.micro.outline.map(function (o) { return '<div>' + esc(o) + '</div>'; }).join('');

    // 实验与图廊复用 2.0 结构（按样板给出）
    var exp = experimentHTML(sampleKey);
    var gallerySlots = (ASSETS ? ASSETS.bySample(sampleKey) : []).map(function (a) {
      return '<div class="asset-slot" data-asset-id="' + a.asset_id + '"></div>';
    }).join('');

    host.innerHTML =
      '<div class="card span-12 pod-player" data-read>' +
        '<div class="kicker"><span class="dot"></span>① 听历史故事 · 分幕播客</div>' +
        '<h2>' + esc(S.podcast.title) + '</h2>' +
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
        '<h2>' + esc(S.examTarget) + '</h2>' +
        '<span class="tag-rebuild">重建训练题</span>' +
        '<p class="cap-note">' + esc(S.micro.note) + '</p>' +
        '<div class="qblock"><div class="qtag">材料</div><div class="qtext" style="font-weight:500;font-size:.9em">' + esc(S.micro.material) + '</div></div>' +
        microQs +
        '<div class="outline"><b>提纲参考：</b>' + microOutline + '</div>' +
      '</div>' +
      '<div class="card span-12 asset-gallery ' + esc(regOf(sampleKey).gallery) + '">' +
        '<div class="kicker"><span class="dot"></span>历史场景图廊 · 视觉辅助</div>' +
        '<h2>' + esc(regOf(sampleKey).tag) + ' · 历史场景图廊</h2>' +
        '<p style="font-size:.84em">图片仅作情境辅助，不承载答题信息；缺失素材显示中性降级。</p>' +
        '<div class="gallery-grid">' + gallerySlots + '</div>' +
      '</div>';

    bindPlayerBar(host, sampleKey);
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
        state['fq_' + id] = v; save();
        b.parentNode.querySelectorAll('.rate-btn').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    // 段落朗读
    if (ASSETS) ASSETS.mountAll(host);
  }

  function experimentHTML(sampleKey) {
    var E = regOf(sampleKey).experiment;
    if (!E) return '';
    var opts = E.options.map(function (o, i) {
      return '<button class="opt" data-exp="' + sampleKey + '_' + i + '">' +
        '<div class="ol">' + esc(o.label) + '</div><div class="ot">' + esc(o.title) + '</div>' +
        '<div class="od">' + esc(o.desc) + '</div></button>';
    }).join('');
    var results = E.results.map(function (r, i) {
      return '<div class="result" id="exp-' + sampleKey + '_' + i + '"><h4>' + esc(r.title) + '</h4>' +
        '<p>' + esc(r.text) + '</p></div>';
    }).join('');
    return '<div class="card span-8" data-read>' +
      '<div class="kit-label"><span class="box">2</span>创造实验</div>' +
      '<h2>' + esc(E.title) + '</h2>' +
      '<div class="scenario"><div class="role">' + esc(E.role) + '</div><p>' + esc(E.prompt) + '</p></div>' +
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

  // ============ 家长陪练空间 ============
  function renderParent(sampleKey) {
    var S = D.samples[sampleKey];
    var host = document.getElementById('parentSample');
    var prep = S.parent.prep.map(function (p, i) { return '<li><b>' + (i + 1) + '</b><span>' + esc(p) + '</span></li>'; }).join('');
    var script = S.parent.script.map(function (x) {
      return '<div class="script-line"><span class="st-time">' + esc(x.time) + '</span><span class="st-txt">' + esc(x.text) +
        ' <button class="mini-speak" data-speak-text="' + esc(x.text) + '">朗读</button></span></div>';
    }).join('');
    var transcript = S.podcast.acts.map(function (a) {
      return '<div class="qblock"><div class="qtag">' + esc(a.title) + '</div><p style="font-size:.88em;line-height:1.9">' +
        a.paragraphs.map(esc).join(' ') + '</p></div>';
    }).join('');
    var answers = S.feynman.map(function (q, i) {
      var terms = q.terms.map(function (t) { return '<span class="term-chip">' + esc(t) + '</span>'; }).join('');
      return '<div class="ans-item">' +
        '<div class="ai-q">' + (i + 1) + '. ' + esc(q.q) + '</div>' +
        '<div class="ai-a"><b>参考答案：</b>' + esc(q.answer) + '</div>' +
        '<div class="ai-meta">' + terms + '<span class="ai-link">关联 ' + esc(q.link) + '</span>' +
          '<button class="mini-speak" data-ans="' + q.audioId + '">朗读答案</button>' +
        '</div></div>';
    }).join('');
    var mis = S.parent.misconceptions.map(function (m) { return '<div class="redline"><b>注意：</b>' + esc(m) + '</div>'; }).join('');
    var obs = S.parent.observation.map(function (o, i) {
      var checked = state['obs_' + sampleKey + '_' + i] ? ' checked' : '';
      return '<label class="obs-item"><input type="checkbox" data-obs="' + sampleKey + '_' + i + '"' + checked + '><span>' + esc(o) + '</span></label>';
    }).join('');

    host.innerHTML =
      '<div class="card span-6"><div class="kicker"><span class="dot"></span>课前预习（家长5分钟）</div><h2>核心时间线与要点</h2><ul class="lines">' +
        prep +
      '</ul></div>' +
      '<div class="card span-6"><div class="kicker"><span class="dot"></span>常见误解与纠偏</div><h2>避免历史不准确</h2>' + mis + '</div>' +
      '<div class="card span-12"><div class="kicker"><span class="dot"></span>完整播客讲稿</div><h2>' + esc(S.podcast.title) + ' · 全文</h2>' + transcript + '</div>' +
      '<div class="card span-12"><div class="kicker"><span class="dot"></span>逐分钟陪练脚本（25分钟）</div><h2>照稿讲述与提问</h2>' + script + '</div>' +
      '<div class="card span-12"><div class="kicker"><span class="dot"></span>' + esc(S.feynman.length) + ' 道费曼题 · 参考答案与采分术语</div><h2>含答案朗读（真实神经语音，缺失时浏览器合成降级）</h2>' + answers + '</div>' +
      '<div class="card span-12"><div class="kicker"><span class="dot"></span>家长观察记录表</div><h2>结合一次独立口头解释判断掌握</h2>' + obs +
        '<p class="cap-note" style="margin-top:10px">不能仅凭页面完成或点击「我会了」判定掌握。状态仅在知识网络空间按实际表现更新。</p></div>';

    host.querySelectorAll('[data-ans]').forEach(function (b) {
      if (!b.getAttribute('data-label')) b.setAttribute('data-label', '朗读答案');
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-ans'), q = S.feynman.filter(function (x) { return x.audioId === id; })[0];
        if (b.classList.contains('playing')) { stopAudio(); return; }
        var src = audioSrc(id);
        if (audioReady(id) && src) {
          playAudioId(id, {
            fallbackText: q ? q.answer : '',
            onEnd: function () { b.classList.remove('playing'); b.textContent = '朗读答案'; }
          });
          b.classList.add('playing'); b.textContent = '停止';
        } else {
          // 降级：纳入统一 TTS 状态机，播完精确恢复按钮
          speakText(q ? q.answer : '', b);
        }
      });
    });
    host.querySelectorAll('[data-speak-text]').forEach(function (b) {
      b.addEventListener('click', function () { speakText(b.getAttribute('data-speak-text'), b); });
    });
    host.querySelectorAll('[data-obs]').forEach(function (c) {
      c.addEventListener('change', function () { state['obs_' + c.getAttribute('data-obs')] = c.checked; save(); });
    });
  }

  // 当前样板与三空间同步（state.sample 为跨空间唯一真相源）
  function curSample() {
    var open = openSampleIds();
    if (open.indexOf(state.sample) >= 0) return state.sample;
    return open.length ? open[0] : 'A';
  }
  function syncPickers(k) {
    ['george', 'parent', 'network'].forEach(function (prefix) {
      var box = document.getElementById(prefix + 'Pick');
      if (!box) return;
      box.querySelectorAll('[data-sample]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-sample') === k);
      });
    });
  }
  function renderSpace(name, k) {
    if (name === 'george') renderGeorge(k);
    else if (name === 'network') renderNetwork(k);
    else if (name === 'parent' && isParentUnlocked()) renderParent(k);
  }

  // ---------- 家长 PIN 门槛：哈希存 localStorage，解锁态仅存 sessionStorage（关标签页即失效） ----------
  const PIN_MIN = 4;
  const PIN_MAX = 8;
  const PIN_MAX_TRIES = 5;
  const PIN_LOCK_MS = 30000;
  const PIN_MOD = 4294967296;
  const HASH_S1 = 5381, HASH_S2 = 52711, HASH_M1 = 33, HASH_M2 = 31, HASH_RADIX = 16;
  const SALT_WORDS = 4, MS_PER_SEC = 1000;
  var AUTH_LS = 'hh3_parent_auth_v1';
  var UNLOCK_SS = 'hh3_parent_unlocked_v1';
  var failCount = 0, lockUntil = 0, gateMode = 'login';
  var gateCard = document.getElementById('gateCard');
  var gateContent = document.getElementById('gateContent');
  var gateForm = document.getElementById('gateForm');
  var gatePin = document.getElementById('gatePin');
  var gatePin2 = document.getElementById('gatePin2');
  var gateMsg = document.getElementById('gateMsg');

  function hashPin(salt, pin) {
    var str = salt + ':' + pin + ':hh3-gate';
    var h1 = HASH_S1, h2 = HASH_S2;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 = (h1 * HASH_M1 ^ c) % PIN_MOD;
      h2 = (h2 * HASH_M2 ^ c) % PIN_MOD;
    }
    return (h1 >>> 0).toString(HASH_RADIX) + (h2 >>> 0).toString(HASH_RADIX);
  }
  function loadAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_LS)) || null; } catch (e) { return null; }
  }
  function saveAuth(a) {
    try { localStorage.setItem(AUTH_LS, JSON.stringify(a)); } catch (e) {}
  }
  function makeSalt() {
    var arr = new Uint32Array(SALT_WORDS);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else for (var i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * PIN_MOD);
    return Array.from(arr).map(function (n) { return n.toString(HASH_RADIX); }).join('');
  }
  function isParentUnlocked() {
    try { return sessionStorage.getItem(UNLOCK_SS) === '1' && !!loadAuth(); } catch (e) { return false; }
  }
  function setGateMsg(msg) { if (gateMsg) gateMsg.textContent = msg || ''; }
  function syncGateUI() {
    var auth = loadAuth();
    var unlocked = isParentUnlocked();
    if (unlocked) {
      gateCard.style.display = 'none';
      gateContent.classList.add('unlocked');
      renderParent(curSample());
      return;
    }
    gateCard.style.display = '';
    gateContent.classList.remove('unlocked');
    var host = document.getElementById('parentSample');
    if (host) host.innerHTML = '';
    if (!auth) gateMode = 'setup';
    gatePin.value = ''; gatePin2.value = '';
    gatePin2.style.display = gateMode === 'setup' ? '' : 'none';
    document.getElementById('gateTitle').textContent = gateMode === 'setup' ? '首次使用：请设置家长密码' : '请输入家长密码';
    document.getElementById('gateDesc').textContent = gateMode === 'setup'
      ? '设置一个 4–8 位数字 PIN 密码，用于防止 George 误看参考答案与陪练讲稿。请家长牢记。'
      : '本空间包含完整播客讲稿、逐分钟陪练脚本与全部参考答案。输入家长 PIN 密码后解锁。';
    document.getElementById('gateConfirm').textContent = gateMode === 'setup' ? '设置密码并解锁' : '解锁陪练空间';
  }
  function unlockSession() {
    try { sessionStorage.setItem(UNLOCK_SS, '1'); } catch (e) {}
    failCount = 0; lockUntil = 0;
    setGateMsg(''); syncGateUI();
  }
  function validPin(p) { return new RegExp('^\\d{' + PIN_MIN + ',' + PIN_MAX + '}$').test(p); }
  if (gateForm) gateForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var now = Date.now();
    if (now < lockUntil) { setGateMsg('尝试次数过多，请 ' + Math.ceil((lockUntil - now) / MS_PER_SEC) + ' 秒后再试'); return; }
    var auth = loadAuth(), p = gatePin.value.trim();
    if (gateMode === 'setup' || !auth) {
      if (!validPin(p)) { setGateMsg('密码需为 ' + PIN_MIN + '–' + PIN_MAX + ' 位数字'); return; }
      if (p !== gatePin2.value.trim()) { setGateMsg('两次输入的密码不一致'); return; }
      var salt = makeSalt();
      saveAuth({ salt: salt, hash: hashPin(salt, p) });
      gateMode = 'login';
      unlockSession();
      return;
    }
    if (hashPin(auth.salt, p) === auth.hash) { unlockSession(); return; }
    failCount++;
    if (failCount >= PIN_MAX_TRIES) { lockUntil = Date.now() + PIN_LOCK_MS; failCount = 0; }
    setGateMsg('密码不正确' + (lockUntil > Date.now() ? '，已暂停输入 30 秒' : '，请重试'));
  });
  if (gatePin) gatePin.addEventListener('input', function () { gatePin.value = gatePin.value.replace(/\D/g, ''); });
  if (gatePin2) gatePin2.addEventListener('input', function () { gatePin2.value = gatePin2.value.replace(/\D/g, ''); });
  syncGateUI();
  var lockBtn = document.getElementById('gateLock');
  if (lockBtn) lockBtn.addEventListener('click', function () {
    try { sessionStorage.removeItem(UNLOCK_SS); } catch (e) {}
    syncGateUI();
  });
  var changeBtn = document.getElementById('gateChangePin');
  var changeForm = document.getElementById('gateChangeForm');
  if (changeBtn && changeForm) changeBtn.addEventListener('click', function () {
    changeForm.style.display = changeForm.style.display === 'none' ? 'flex' : 'none';
    document.getElementById('changePinMsg').textContent = '';
  });
  var savePinBtn = document.getElementById('gateSavePin');
  if (savePinBtn) savePinBtn.addEventListener('click', function () {
    var auth = loadAuth(), msgEl = document.getElementById('changePinMsg');
    var oldP = document.getElementById('oldPin').value.trim(), newP = document.getElementById('newPin').value.trim();
    if (!auth || hashPin(auth.salt, oldP) !== auth.hash) { msgEl.textContent = '当前密码不正确'; return; }
    if (!validPin(newP)) { msgEl.textContent = '新密码需为 4–8 位数字'; return; }
    var salt = makeSalt();
    saveAuth({ salt: salt, hash: hashPin(salt, newP) });
    document.getElementById('oldPin').value = ''; document.getElementById('newPin').value = '';
    changeForm.style.display = 'none'; msgEl.textContent = '';
  });

  // ============ 知识网络空间 ============
  var MASTERY = ['未接触', '已接触', '能识别', '能口头解释', '能独立建立连接'];
  function renderNetwork(sampleKey) {
    var S = D.samples[sampleKey], K = S.knowledge;
    var allNodes = D.knowledgeNodes || {};
    var host = document.getElementById('networkSample');
    var chain = K.chain;
    function nodeOf(id) { return allNodes[id]; }
    function scanNext(id) {
      var found = [];
      Object.keys(allNodes).forEach(function (k) {
        if (allNodes[k].prev.indexOf(id) >= 0) found.push(allNodes[k].lesson + '·' + allNodes[k].institution.split('、')[0]);
      });
      return found.join('、') || '无（当前开放样板终点）';
    }
    var html = '<div class="kn-chain">';
    chain.forEach(function (id, i) {
      var n = nodeOf(id);
      if (!n) return;
      var st = state['kn_' + n.id] != null ? state['kn_' + n.id] : 0;
      html += '<div class="kn-node' + (i === 0 ? ' sel' : '') + '" data-node="' + n.id + '">' +
        '<div class="kn-lesson">' + esc(n.lesson) + '</div>' +
        '<div class="kn-title">' + esc(n.institution.split('、')[0]) + '</div>' +
        '<div class="kn-era">' + esc(n.era) + '</div>' +
        '<div class="kn-state">掌握：' + MASTERY[st] + '</div></div>';
      if (i < chain.length - 1) {
        var edgeTxt = (K.edgeLabels && K.edgeLabels[n.id]) ? K.edgeLabels[n.id] : (n.edgeToNext || '');
        html += '<div class="kn-edge">→<div class="kn-cause">' + esc(edgeTxt) + '</div></div>';
      }
    });
    html += '</div><div class="kn-detail" id="knDetail"></div>';
    host.innerHTML = html;

    function showDetail(id) {
      var n = nodeOf(id);
      if (!n) return;
      host.querySelectorAll('.kn-node').forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-node') === id); });
      var st = state['kn_' + n.id] != null ? state['kn_' + n.id] : 0;
      var d = document.getElementById('knDetail');
      var prev = n.prev.map(function (p) { var x = nodeOf(p); return x ? x.lesson + '·' + x.institution.split('、')[0] : p; }).join('、') || '无（起点）';
      var next = n.next.map(function (p) { var x = nodeOf(p); return x ? x.lesson + '·' + x.institution.split('、')[0] : p; }).join('、') || scanNext(id);
      d.innerHTML = '<h4>' + esc(n.lesson + ' · ' + n.institution) + '</h4>' +
        '<div class="kd-row"><b>朝代 / 时间：</b>' + esc(n.era) + '</div>' +
        '<div class="kd-row"><b>人物或制度：</b>' + esc(n.person) + '　|　' + esc(n.institution) + '</div>' +
        '<div class="kd-row"><b>核心事件：</b>' + esc(n.event) + '</div>' +
        '<div class="kd-row"><b>一句话因果：</b>' + esc(n.cause) + '</div>' +
        '<div class="kd-row"><b>前序连接：</b>' + esc(prev) + '</div>' +
        '<div class="kd-row"><b>后续连接：</b>' + esc(next) + '</div>' +
        '<div class="kn-mastery"><span class="mlabel">连接掌握状态：</span>' +
          MASTERY.map(function (m, i) {
            return '<button class="mbtn' + (st === i ? ' on' : '') + '" data-m="' + i + '" data-node="' + n.id + '">' + m + '</button>';
          }).join('') + '</div>' +
        '<p class="mastery-note">仅依据实际口头解释与提示使用情况由家长评定，不因页面浏览或按钮点击自动升级。</p>';
      d.classList.add('show');
      d.querySelectorAll('[data-m]').forEach(function (b) {
        b.addEventListener('click', function () {
          state['kn_' + n.id] = parseInt(b.getAttribute('data-m'), 10); save();
          showDetail(n.id);
          var cardNode = host.querySelector('.kn-node[data-node="' + n.id + '"] .kn-state');
          if (cardNode) cardNode.textContent = '掌握：' + MASTERY[state['kn_' + n.id]];
        });
      });
    }
    host.querySelectorAll('.kn-node').forEach(function (el) {
      el.addEventListener('click', function () { showDetail(el.getAttribute('data-node')); });
    });
    showDetail(chain[0]);
  }

  // ---------- 各空间样板选择（三空间入口同步高亮与内容） ----------
  function bindSamplePicker(prefix) {
    var box = document.getElementById(prefix + 'Pick');
    if (!box) return;
    box.querySelectorAll('[data-sample]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sample');
        if (b.classList.contains('locked')) return;
        state.sample = k; save();
        syncPickers(k);
        ['george', 'parent', 'network'].forEach(function (name) { renderSpace(name, k); });
      });
    });
  }
  bindSamplePicker('george');
  bindSamplePicker('parent');
  bindSamplePicker('network');

  // 初始渲染（以持久化的 state.sample 为准，三空间同步）
  var k0 = curSample();
  syncPickers(k0);
  renderSpace('george', k0);
  renderSpace('network', k0);
  if (isParentUnlocked()) renderSpace('parent', k0);
})();
