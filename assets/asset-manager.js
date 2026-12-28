/*
[INPUT]: 读取全局 window.HH_ASSET_MANIFEST 资产清单、调用方声明的 data-asset-id DOM 插槽，以及 window.HH_DATA.registry 与 window.HH3.stopAudio
[OUTPUT]: 暴露全局 window.HHAssets（get/all/bySample/mount/mountAll/audit/openLightbox/closeLightbox），预探测成功后插入图片并绑定点击放大，失败时渲染中性降级；灯箱说明下方「我讲了一遍」按钮调用 window.HH3.reward.act('image')，已讲图片显示「✓ 我讲过了」
[POS]: assets/ 的唯一视觉资产运行时入口，被 build_3.0.py 内嵌进单文件 HTML，保证无破图、示意图标注与图廊大图说明弹层
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
/* ============================================================
 * HISTORY HIGHWAY 3.0 · 统一视觉资产管理与调用机制
 * 单一数据源：assets/asset-manifest.json（本文件内嵌同源副本以便离线单文件运行）
 * 规则：
 *  - 仅通过 asset_id 调用，不在组件中硬编码图片路径；
 *  - 图片加载失败或文件缺失时显示中性降级样式，绝不显示破图图标；
 *  - 绝不虚构图片文件或将占位内容当作成品；
 *  - 所有文字由 HTML/CSS 渲染，图片不承载关键答题信息；
 *  - 示意图（map/schema）强制标注“示意图”。
 * ============================================================ */
(function (global) {
  'use strict';

  var MANIFEST = global.HH_ASSET_MANIFEST || { assets: [] };
  var BY_ID = {};
  MANIFEST.assets.forEach(function (a) { BY_ID[a.asset_id] = a; });

  function get(assetId) { return BY_ID[assetId] || null; }
  function all() { return MANIFEST.assets.slice(); }
  function bySample(sample) {
    return MANIFEST.assets.filter(function (a) { return a.sample === sample; });
  }

  /**
   * 渲染单个资产插槽：
   * 默认渲染中性降级层；仅当 new Image() 真正 onload 成功后，才插入 <img> 并隐藏降级层。
   * 这样在文件缺失时永远不会出现破图图标，也不会谎称图片已加载。
   */
  function mount(slotEl) {
    if (!slotEl) return;
    var id = slotEl.getAttribute('data-asset-id');
    var asset = get(id);
    if (!asset) {
      slotEl.innerHTML = '<div class="asset-fallback"><span class="asset-fb-tag">UNKNOWN_ASSET</span>'
        + '<span class="asset-fb-txt">未登记的 asset_id：' + (id || '') + '</span></div>';
      slotEl.setAttribute('data-asset-status', 'UNKNOWN_ASSET');
      return;
    }
    slotEl.setAttribute('data-asset-status', 'MISSING_ASSET');

    // 渲染文字层（始终存在，图片只是视觉辅助）
    var caption = asset.caption || asset.purpose || '';
    var badge = asset.schematic ? '<span class="asset-badge">示意图</span>' : '';
    var alt = asset.alt || caption;

    slotEl.innerHTML =
      '<div class="asset-frame">' +
        '<div class="asset-fallback">' +
          '<span class="asset-fb-tag">' + asset.asset_id + ' · MISSING_ASSET</span>' +
          '<span class="asset-fb-txt">' + caption + '</span>' +
          '<span class="asset-fb-note">素材待补齐 · 文字说明可正常阅读</span>' +
        '</div>' +
        '<div class="asset-img-holder" hidden></div>' +
        '<span class="asset-zoom-hint">点击放大</span>' +
      '</div>' +
      '<div class="asset-caption">' + badge + '<span>' + caption + '</span></div>';

    // 预探测真实文件；仅加载成功才替换为图片
    var probe = new Image();
    probe.onload = function () {
      var holder = slotEl.querySelector('.asset-img-holder');
      var fb = slotEl.querySelector('.asset-fallback');
      if (!holder || !fb) return;
      var img = document.createElement('img');
      img.src = asset.relative_path;
      img.alt = alt;
      img.loading = 'lazy';
      img.className = 'asset-img';
      img.setAttribute('data-asset-id', asset.asset_id);
      holder.appendChild(img);
      holder.hidden = false;
      fb.style.display = 'none';
      slotEl.setAttribute('data-asset-status', 'READY');
      slotEl.setAttribute('role', 'button');
      slotEl.setAttribute('tabindex', '0');
      slotEl.setAttribute('aria-label', '放大观看：' + (asset.purpose || caption));
      slotEl.addEventListener('click', function () { openLightbox(asset.asset_id, slotEl); });
      slotEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openLightbox(asset.asset_id, slotEl);
        }
      });
    };
    probe.onerror = function () {
      // 保持中性降级，不做任何“成功”声明
      slotEl.setAttribute('data-asset-status', 'MISSING_ASSET');
    };
    probe.src = asset.relative_path;
  }

  function mountAll(root) {
    var scope = root || document;
    var slots = scope.querySelectorAll('[data-asset-id]');
    Array.prototype.forEach.call(slots, function (el) { mount(el); });
    return slots.length;
  }

  // ---------- 历史场景图廊：点击放大 + 详细文字说明 ----------
  var LB = null, lbList = [], lbIndex = 0, lbTrigger = null;
  function sampleLabel(sampleId) {
    var reg = (global.HH_DATA && global.HH_DATA.registry) || [];
    for (var i = 0; i < reg.length; i++) {
      if (reg[i].id === sampleId) return reg[i].tag + ' · ' + reg[i].short;
    }
    return '样板 ' + sampleId;
  }
  function ensureLightbox() {
    if (LB) return LB;
    LB = document.createElement('div');
    LB.id = 'assetLightbox';
    LB.className = 'alight';
    LB.hidden = true;
    LB.setAttribute('role', 'dialog');
    LB.setAttribute('aria-modal', 'true');
    LB.setAttribute('aria-label', '历史场景大图与详细说明');
    LB.innerHTML =
      '<div class="alight-back" data-alight-close></div>' +
      '<div class="alight-panel">' +
        '<button type="button" class="alight-close" data-alight-close aria-label="关闭大图">×</button>' +
        '<div class="alight-media">' +
          '<img class="alight-img" alt="">' +
          '<span class="alight-badge" hidden>示意图</span>' +
          '<span class="alight-zoom-tip">再点图片可放大细看</span>' +
        '</div>' +
        '<div class="alight-info">' +
          '<div class="alight-meta"></div>' +
          '<h3 class="alight-title"></h3>' +
          '<p class="alight-detail"></p>' +
          '<p class="alight-cue">看图记：先说画面里有什么，再说它说明了什么。</p>' +
          '<div class="alight-say">' +
            '<button type="button" class="alight-said" data-alight-said aria-pressed="false">我讲了一遍</button>' +
            '<span class="alight-say-tip">讲完点一下，记一枚看图印记</span>' +
          '</div>' +
          '<div class="alight-nav">' +
            '<button type="button" class="alight-btn" data-alight-prev>← 上一张</button>' +
            '<span class="alight-count"></span>' +
            '<button type="button" class="alight-btn" data-alight-next>下一张 →</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(LB);
    Array.prototype.forEach.call(LB.querySelectorAll('[data-alight-close]'), function (el) {
      el.addEventListener('click', closeLightbox);
    });
    LB.querySelector('[data-alight-prev]').addEventListener('click', function () { stepLightbox(-1); });
    LB.querySelector('[data-alight-next]').addEventListener('click', function () { stepLightbox(1); });
    LB.querySelector('[data-alight-said]').addEventListener('click', function () {
      var a = lbList[lbIndex];
      if (!a) return;
      if (global.HH3 && global.HH3.reward) global.HH3.reward.act('image', a.sample, a.asset_id);
      syncSaid(a);
    });
    LB.querySelector('.alight-img').addEventListener('click', function () {
      this.classList.toggle('zoomed');
      this.parentNode.classList.toggle('zoomed');
    });
    document.addEventListener('keydown', function (ev) {
      if (!LB || LB.hidden) return;
      if (ev.key === 'Escape') closeLightbox();
      else if (ev.key === 'ArrowLeft') stepLightbox(-1);
      else if (ev.key === 'ArrowRight') stepLightbox(1);
    });
    return LB;
  }
  function renderLightbox() {
    var a = lbList[lbIndex];
    if (!a) return;
    var media = LB.querySelector('.alight-media');
    var img = LB.querySelector('.alight-img');
    img.classList.remove('zoomed');
    media.classList.remove('zoomed');
    media.scrollTop = 0;
    media.scrollLeft = 0;
    img.src = a.relative_path;
    img.alt = a.alt || a.purpose || '';
    LB.querySelector('.alight-badge').hidden = !a.schematic;
    LB.querySelector('.alight-meta').textContent = sampleLabel(a.sample) + ' · ' + (a.lesson || '') + ' · 历史场景图';
    LB.querySelector('.alight-title').textContent = a.purpose || a.caption || a.asset_id;
    LB.querySelector('.alight-detail').textContent = a.detail || a.caption || '';
    LB.querySelector('.alight-count').textContent = (lbIndex + 1) + ' / ' + lbList.length;
    LB.setAttribute('data-asset-id', a.asset_id);
    syncSaid(a);
  }
  /** 「我讲了一遍」按钮状态：已记看图印记的图片显示「✓ 我讲过了」 */
  function syncSaid(a) {
    var btn = LB.querySelector('[data-alight-said]');
    if (!btn) return;
    var done = !!(global.HH3 && global.HH3.reward && global.HH3.reward.has('image', a.sample, a.asset_id));
    btn.classList.toggle('done', done);
    btn.setAttribute('aria-pressed', done ? 'true' : 'false');
    btn.textContent = done ? '✓ 我讲过了' : '我讲了一遍';
  }
  function openLightbox(assetId, trigger) {
    var a = get(assetId);
    if (!a) return;
    if (global.HH3 && global.HH3.stopAudio) global.HH3.stopAudio();
    lbList = bySample(a.sample).filter(function (x) { return x.status === 'READY'; });
    lbIndex = 0;
    for (var i = 0; i < lbList.length; i++) {
      if (lbList[i].asset_id === assetId) { lbIndex = i; break; }
    }
    if (!lbList.length) { lbList = [a]; lbIndex = 0; }
    lbTrigger = trigger || null;
    ensureLightbox();
    renderLightbox();
    LB.hidden = false;
    document.body.classList.add('alight-open');
    LB.querySelector('.alight-close').focus();
  }
  function closeLightbox() {
    if (!LB || LB.hidden) return;
    LB.hidden = true;
    document.body.classList.remove('alight-open');
    if (lbTrigger && lbTrigger.focus) lbTrigger.focus();
  }
  function stepLightbox(delta) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + delta + lbList.length) % lbList.length;
    renderLightbox();
  }

  /** 运行期审计：返回每个 asset_id 的真实加载状态，供测试与缺失报告使用 */
  function audit(callback) {
    var list = all();
    var result = [];
    var done = 0;
    if (!list.length) { callback(result); return; }
    list.forEach(function (asset) {
      var probe = new Image();
      var rec = {
        asset_id: asset.asset_id,
        sample: asset.sample,
        relative_path: asset.relative_path,
        declared_status: asset.status,
        alt: asset.alt,
        schematic: !!asset.schematic,
        present: false
      };
      probe.onload = function () { rec.present = true; finish(); };
      probe.onerror = function () { finish(); };
      probe.src = asset.relative_path;
      function finish() {
        result.push(rec);
        done++;
        if (done === list.length) {
          result.sort(function (a, b) { return a.asset_id.localeCompare(b.asset_id); });
          callback(result);
        }
      }
    });
  }

  global.HHAssets = {
    manifest: MANIFEST,
    get: get,
    all: all,
    bySample: bySample,
    mount: mount,
    mountAll: mountAll,
    audit: audit,
    openLightbox: openLightbox,
    closeLightbox: closeLightbox
  };
})(window);
