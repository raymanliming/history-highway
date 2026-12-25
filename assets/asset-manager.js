/*
[INPUT]: 读取全局 window.HH_ASSET_MANIFEST 资产清单与调用方声明的 data-asset-id DOM 插槽
[OUTPUT]: 暴露全局 window.HHAssets（get/all/bySample/render/enhance），预探测成功后插入图片，失败时渲染中性降级
[POS]: assets/ 的唯一视觉资产运行时入口，被 build_3.0.py 内嵌进单文件 HTML，保证无破图与示意图标注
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
    audit: audit
  };
})(window);
