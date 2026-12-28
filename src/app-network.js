/*
[INPUT]: 依赖 window.HH3 核心层的 state/save/esc 与 window.HH_DATA.samples[k].knowledge 链、window.HH_DATA.knowledgeNodes
[OUTPUT]: 向 window.HH3 挂载 renderNetwork()：课次链节点、因果边标签、节点详情与家长评定掌握状态（kn_<节点ID> 写入 hh3_state_v1）；孩子点击节点时调用 HH3.reward.act('node')，家长掌握评定不发里程
[POS]: src/ 的知识网络空间唯一渲染器；节点按课次级 ID 跨样板共享，掌握状态只由家长点击评定
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  var H = window.HH3, D = H.D, state = H.state, esc = H.esc;
  const RADIX_DEC = 10;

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
          state['kn_' + n.id] = parseInt(b.getAttribute('data-m'), RADIX_DEC); H.save();
          showDetail(n.id);
          var cardNode = host.querySelector('.kn-node[data-node="' + n.id + '"] .kn-state');
          if (cardNode) cardNode.textContent = '掌握：' + MASTERY[state['kn_' + n.id]];
        });
      });
    }
    host.querySelectorAll('.kn-node').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-node');
        if (H.reward) H.reward.act('node', sampleKey, id);
        showDetail(id);
      });
    });
    showDetail(chain[0]);
  }

  H.renderNetwork = renderNetwork;
})();
