/*
[INPUT]: 依赖 window.HH3 核心层提供的 curSample 与 renderParent；访问 localStorage（hh3_parent_auth_v1 仅存盐与哈希）与 sessionStorage（hh3_parent_unlocked_v1 解锁态）
[OUTPUT]: 向 window.HH3 挂载 initPin() 与 isParentUnlocked()，提供家长 PIN 首次设置、解锁、错误锁定、修改密码与手动锁定
[POS]: src/ 家长陪练空间的唯一门槛模块；锁定态清空 #parentSample 答案 DOM，解锁态仅在当前标签页会话内有效
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/
(function () {
  'use strict';
  var H = window.HH3;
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
      H.renderParent(H.curSample());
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

  function initPin() {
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
    syncGateUI();
  }
  H.initPin = initPin;
  H.isParentUnlocked = isParentUnlocked;
})();
