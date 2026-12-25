/*
[INPUT]: 依赖 window.HH3 核心层的 state/save/esc、音频引擎与 speakText；由 app-pin.js 在解锁后调用，或核心层 renderSpace 分发
[OUTPUT]: 向 window.HH3 挂载 renderParent()：课前预习、常见误解纠偏、完整讲稿、逐分钟陪练脚本、费曼参考答案与朗读按钮、家长观察记录表
[POS]: src/ 的家长陪练空间唯一渲染器；答案 DOM 仅在解锁后写入 #parentSample，锁定由 app-pin.js 清空
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  var H = window.HH3, D = H.D, state = H.state, esc = H.esc;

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
        if (b.classList.contains('playing')) { H.stopAudio(); return; }
        var src = H.audioSrc(id);
        if (H.audioReady(id) && src) {
          H.playAudioId(id, {
            fallbackText: q ? q.answer : '',
            onEnd: function () { b.classList.remove('playing'); b.textContent = '朗读答案'; }
          });
          b.classList.add('playing'); b.textContent = '停止';
        } else {
          // 降级：纳入统一 TTS 状态机，播完精确恢复按钮
          H.speakText(q ? q.answer : '', b);
        }
      });
    });
    host.querySelectorAll('[data-speak-text]').forEach(function (b) {
      b.addEventListener('click', function () { H.speakText(b.getAttribute('data-speak-text'), b); });
    });
    host.querySelectorAll('[data-obs]').forEach(function (c) {
      c.addEventListener('change', function () { state['obs_' + c.getAttribute('data-obs')] = c.checked; H.save(); });
    });
  }

  H.renderParent = renderParent;
})();
