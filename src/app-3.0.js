/*
[INPUT]: 读取全局 window.HH_DATA / window.HH_AUDIO 与 window.HHAssets，访问 localStorage（进度与偏好）、浏览器 Audio/speechSynthesis 接口；通过 window.HH3 命名空间与 app-reward / app-pin / app-george / app-parent / app-network / app-boot 协作
[OUTPUT]: 核心层：状态与进度持久化（hh3_state_v1）、音频播放状态机（real/tts 降级）、段落聚光灯与只听模式基础能力（hh3_spot_v1）、连续学习休息提醒（二十分钟提醒 / 五分钟休息）、注册表与四空间切换（含静态使用说明栏目）、渲染分发与 start() 启动入口
[POS]: src/ 前端交互核心，由 build_3.0.py 按 APP_FILES 顺序拼接进产物；各空间模块向 window.HH3 挂载 renderGeorge / renderParent / renderNetwork / initPin 后由 app-boot.js 调用 start()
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
  var H = window.HH3 = {};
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
    document.querySelectorAll('.py-term.playing').forEach(function (b) { b.classList.remove('playing'); });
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
    document.querySelectorAll('.act-text p.resume-mark').forEach(function (x) { x.classList.remove('resume-mark'); });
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

  // ---------- 连续学习休息提醒：累计可见学习时长，到点提醒；休息期间暂停计时，结束后欢迎回来 ----------
  const MS_PER_SEC = 1000;
  const MS_PER_MIN = 60000;
  const REST_LIMIT_MIN = 20;
  const REST_BREAK_MIN = 5;
  const REST_TICK_MS = 15000;
  const REST_LIMIT_MS = REST_LIMIT_MIN * MS_PER_MIN;
  const REST_BREAK_MS = REST_BREAK_MIN * MS_PER_MIN;
  var rest = { studyMs: 0, lastTick: Date.now(), breakUntil: 0, showing: null };
  function restElapsed() { return Math.floor(rest.studyMs / MS_PER_SEC); }
  function restMode() {
    if (rest.showing) return rest.showing;
    return rest.breakUntil ? 'break' : 'study';
  }
  function restBanner() { return document.getElementById('restBanner'); }
  function restShow(kind) {
    var el = restBanner();
    if (!el) return;
    rest.showing = kind;
    el.className = 'rest-banner show ' + kind;
    var body = el.querySelector('.rest-body');
    if (kind === 'due') {
      body.innerHTML = '<div class="rest-ico">⏰</div>' +
        '<div class="rest-txt"><b>已经连续学习 ' + REST_LIMIT_MIN + ' 分钟啦！</b>' +
        '<span>让眼睛看看远处，站起来动一动，喝口水休息一下。</span></div>' +
        '<div class="rest-acts"><button class="rest-btn main" data-rest="break">休息 ' + REST_BREAK_MIN + ' 分钟</button>' +
        '<button class="rest-btn" data-rest="later">我还不累，继续学习</button></div>';
    } else if (kind === 'back') {
      body.innerHTML = '<div class="rest-ico">🌿</div>' +
        '<div class="rest-txt"><b>休息结束，欢迎回来！</b>' +
        '<span>准备好了，就开始新的 ' + REST_LIMIT_MIN + ' 分钟吧。</span></div>' +
        '<div class="rest-acts"><button class="rest-btn main" data-rest="start">开始学习</button></div>';
    }
  }
  function restHide() {
    var el = restBanner();
    if (el) el.className = 'rest-banner';
    rest.showing = null;
  }
  function restTick(now) {
    if (now == null) now = Date.now();
    var dt = now - rest.lastTick;
    rest.lastTick = now;
    if (document.hidden) return;
    if (dt < 0) dt = 0;
    if (rest.showing) return;
    if (rest.breakUntil) {
      if (now >= rest.breakUntil) { rest.breakUntil = 0; rest.studyMs = 0; restShow('back'); }
      return;
    }
    rest.studyMs += dt;
    if (rest.studyMs >= REST_LIMIT_MS) { rest.studyMs = REST_LIMIT_MS; restShow('due'); }
  }
  function restAction(act, now) {
    if (now == null) now = Date.now();
    if (act === 'break') {
      stopAudio();
      rest.breakUntil = now + REST_BREAK_MS;
    } else if (act === 'later' || act === 'start') {
      rest.breakUntil = 0;
    }
    rest.studyMs = 0;
    rest.lastTick = now;
    restHide();
  }
  function initRest() {
    if (restBanner()) return;
    var el = document.createElement('div');
    el.id = 'restBanner';
    el.className = 'rest-banner';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="rest-body"></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-rest]') : null;
      if (b) restAction(b.getAttribute('data-rest'));
    });
    document.addEventListener('visibilitychange', function () { rest.lastTick = Date.now(); });
    setInterval(function () { restTick(); }, REST_TICK_MS);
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

  // ---------- 当前样板与三空间同步（state.sample 为跨空间唯一真相源） ----------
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
    if (name === 'george' && H.renderGeorge) H.renderGeorge(k);
    else if (name === 'network' && H.renderNetwork) H.renderNetwork(k);
    else if (name === 'parent' && H.isParentUnlocked && H.isParentUnlocked() && H.renderParent) H.renderParent(k);
  }
  function selectSample(k) {
    state.sample = k; save();
    syncPickers(k);
    ['george', 'parent', 'network'].forEach(function (name) { renderSpace(name, k); });
    if (H.reward) H.reward.refresh();
  }
  // ---------- 空间切换（切换时按当前样板同步渲染目标空间） ----------
  function switchSpace(name) {
    document.querySelectorAll('.spacebtn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-space') === name);
    });
    document.querySelectorAll('.space').forEach(function (s) {
      s.classList.toggle('active', s.id === 'space-' + name);
    });
    stopAudio();
    if (name !== 'guide') renderSpace(name, curSample());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function bindSpaceButtons() {
    document.querySelectorAll('.spacebtn').forEach(function (b) {
      b.addEventListener('click', function () { switchSpace(b.getAttribute('data-space')); });
    });
  }
  // ---------- 各空间样板选择（三空间入口同步高亮与内容） ----------
  function bindSamplePicker(prefix) {
    var box = document.getElementById(prefix + 'Pick');
    if (!box) return;
    box.querySelectorAll('[data-sample]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.classList.contains('locked')) return;
        selectSample(b.getAttribute('data-sample'));
      });
    });
  }

  // ---------- 启动：绑定全部入口并以持久化 state.sample 初始渲染三空间 ----------
  function start() {
    initRest();
    bindRegistryPickers();
    bindSpaceButtons();
    if (H.initPin) H.initPin();
    bindSamplePicker('george');
    bindSamplePicker('parent');
    bindSamplePicker('network');
    var k0 = curSample();
    syncPickers(k0);
    renderSpace('george', k0);
    renderSpace('network', k0);
    if (H.isParentUnlocked && H.isParentUnlocked()) renderSpace('parent', k0);
    if (H.reward) H.reward.refresh();
  }

  H.D = D; H.AUDIO = AUDIO; H.ASSETS = ASSETS;
  H.state = state; H.save = save; H.esc = esc;
  H.player = player; H.audioSrc = audioSrc; H.audioReady = audioReady;
  H.playAudioId = playAudioId; H.speakTTS = speakTTS; H.speakText = speakText;
  H.stopAudio = stopAudio; H.pauseAudio = pauseAudio; H.resumeAudio = resumeAudio; H.setRate = setRate;
  H.clearActHighlight = clearActHighlight; H.spotEnabled = spotEnabled; H.SPOT_LS = SPOT_LS;
  H.spotlightParagraph = spotlightParagraph;
  H.rest = { tick: restTick, action: restAction, elapsed: restElapsed, mode: restMode, now: function () { return rest.lastTick; }, LIMIT_MS: REST_LIMIT_MS, BREAK_MS: REST_BREAK_MS };
  H.regOf = regOf; H.openSampleIds = openSampleIds;
  H.curSample = curSample; H.selectSample = selectSample; H.renderSpace = renderSpace; H.syncPickers = syncPickers;
  H.start = start;
})();
