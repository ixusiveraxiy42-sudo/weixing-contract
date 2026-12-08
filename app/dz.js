/* =============================================================
   《危行合约》对局 HUD —— 参照《三角洲行动》手游操作布局重写
   左下：固定移动摇杆（推到底=冲刺） | 左上：设置
   左中：蹲 / 趴 / 跳跃                右下：开火（大）
   右中：开镜、换弹、切枪、药品、投掷  右侧：探头 ← →
   底部：血量 + 护甲                   顶部：剩余时间 / 撤离点 / 战利品 / 击杀
   ============================================================= */
(function (global) {
'use strict';
var DZ = {};
var G = null, root = null, cv = null;
var btn = {}, wepEls = [], hpFill, hpTxt, ammoEl, tipEl, toastEl, menuEl, bagEl, hitEl, dmgEl, stick, knob;
var T = 0;            // 本局时间
var OVER = 900;       // 15 分钟
var HP = 100, HPMAX = 100, ARMOR = 0;
var KILLS = 0, CARRY = 0;
var LOOTERS = 4;      // 战利品价值
var DEAD = false;
var weapon = 0;       // 0 主武器(突击) 1 副武器(手枪)
var ammo = [30, 15], ammoMax = [30, 15];
var reloading = 0, ads = false, peeking = 0;
var fireT = 0, holdFire = false, burst = 0;
var firing=false,needFire=false,adsOn=false;
var DZU_MX=0,DZU_MY=0,DZU_MAG=0,DZU_PEEK=0,DZU_HEAL=false,DZU_THROW=false,DZU_RELOAD=false,DZU_LOOT=null,DZU_LOOTD=0;
var meds = 2, throwN = 1, healT = 0;
var lastHitAt = 0;
var M = { x: 0, y: 0, active: false, id: null, cx: 0, cy: 0, r: 70 };
var SAVE = 'weixing_dz_save_v1';
var store = { cash: 0, stash: 0, raids: 0, exf: 0 };
try { Object.assign(store, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}

function $(id) { return document.getElementById(id); }
function mkBtn(id, label, sub, cls, x, y, size) {
  var b = document.createElement('div');
  b.id = id; b.className = 'dzBtn' + (cls ? ' ' + cls : '');
  b.innerHTML = label + (sub ? '<span class="sub">' + sub + '</span>' : '');
  var s = size || 64;
  b.style.width = b.style.height = s + 'px';
  if (x != null) {
    if (x[0] === 'R') b.style.right = x[1] + 'px'; else b.style.left = x[1] + 'px';
    if (y[0] === 'B') b.style.bottom = y[1] + 'px'; else b.style.top = y[1] + 'px';
  }
  root.appendChild(b); btn[id] = b; return b;
}
function bind(el, name, fn) {
  el.addEventListener('touchstart', function (e) { e.preventDefault(); e.stopPropagation(); fn(true); }, { passive: false });
  el.addEventListener('touchend', function (e) { e.preventDefault(); e.stopPropagation(); fn(false); }, { passive: false });
  el.addEventListener('mousedown', function (e) { e.stopPropagation(); fn(true); });
  global.addEventListener('mouseup', function () { fn(false); });
}

/* ---------------- 摇杆 ---------------- */
function stickInit() {
  stick = document.createElement('div'); stick.id = 'dzStick';
  knob = document.createElement('div'); knob.id = 'dzKnob'; stick.appendChild(knob); root.appendChild(stick);
  var S = 132, K = 58;
  function place(cx, cy) {
    stick.style.left = (cx - S / 2) + 'px'; stick.style.top = (cy - S / 2) + 'px';
    stick.style.width = stick.style.height = S + 'px';
    knob.style.width = knob.style.height = K + 'px';
    M.cx = cx; M.cy = cy; M.r = S / 2 - K / 2;
  }
  function rel() { var r = cv.getBoundingClientRect(); place(r.width * 0.19, r.height * 0.74); }
  function move(kx, ky) {
    var dx = kx - M.cx, dy = ky - M.cy, d = Math.hypot(dx, dy) || 1;
    if (d > M.r) { dx = dx / d * M.r; dy = dy / d * M.r; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    M.x = dx / M.r; M.y = dy / M.r;
  }
  stick.addEventListener('touchstart', function (e) {
    e.preventDefault(); e.stopPropagation(); rel(); M.active = true;
    var t = e.changedTouches[0]; M.id = t.identifier; move(t.clientX, t.clientY);
  }, { passive: false });
  root.addEventListener('touchmove', function (e) {
    if (!M.active) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (M.id == null || t.identifier === M.id) { e.preventDefault(); move(t.clientX, t.clientY); }
    }
  }, { passive: false });
  function up(e) {
    if (!M.active) return;
    if (e && e.changedTouches) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === M.id) M.active = false; }
    else M.active = false;
    if (!M.active) { M.x = M.y = 0; knob.style.transform = ''; }
  }
  root.addEventListener('touchend', up); root.addEventListener('touchcancel', up);
  global.addEventListener('resize', function () { if (!M.active) rel(); });
  setTimeout(rel, 30);
  DZ.relStick = rel;
}

/* ---------------- 构建界面 ---------------- */
function build() {
  root = document.createElement('div'); root.id = 'dz';
  cv = $('cv'); cv.parentNode.insertBefore(root, cv.nextSibling);
  stickInit();
  /* 顶部信息条 */
  var top = document.createElement('div'); top.className = 'dzTop'; top.id = 'dzTop';
  top.innerHTML = '<div class="dzChip">剩余<b id="dzTime">15:00</b><small>对局时限</small></div>' +
    '<div class="dzChip">撤离点<b id="dzEx">3</b><small>最近距离</small></div>' +
    '<div class="dzChip">战利品<b id="dzCarry">0.0</b><small>万</small></div>' +
    '<div class="dzChip">击杀<b id="dzKill">0</b><small>敌兵</small></div>';
  root.appendChild(top);
  /* 左侧动作列 */
  var side = document.createElement('div'); side.className = 'dzSide'; side.style.bottom = '150px';
  side.appendChild(mkBtn('bC', '蹲', '', '', ['L', 14]));
  side.appendChild(mkBtn('bP', '趴', '', '', ['L', 14]));
  side.appendChild(mkBtn('bJ', '跳', '', '', ['L', 14]));
  root.appendChild(side);
  /* 左右探头 */
  mkBtn('bQL', '←', '探头', 'sm', ['L', 96], ['B', 330], 52);
  mkBtn('bQR', '→', '探头', 'sm', ['L', 168], ['B', 330], 52);
  /* 右侧武器与道具 */
  var weps = document.createElement('div'); weps.id = 'dzWeps'; weps.style.bottom = '250px'; root.appendChild(weps);
  mkBtn('bAim', '开镜', '', '', ['R', 92], ['B', 190], 66);
  mkBtn('bThrow', '投掷', '烟雾', 'sm', ['R', 176], ['B', 186], 56);
  mkBtn('bMed', '治疗', '', 'warn', ['R', 18], ['B', 178], 64);
  mkBtn('bFire', '开火', '', 'big', ['R', 30], ['B', 26], 118);
  mkBtn('bReload', '换弹', '', 'sm', ['R', 168], ['B', 96], 58);
  mkBtn('bBag', '背包', '战利品', 'sm', ['L', 12], ['T', 64], 56);
  mkBtn('bSet', '≡', '', 'sm', ['R', 14], ['T', 64], 44);
  /* 血量与护甲 */
  var hw = document.createElement('div'); hw.id = 'dzHpWrap';
  hw.innerHTML = '<div id="dzHpBar"><div id="dzHpFill"></div></div><div id="dzHpTxt">100 / 100　护甲 0</div>';
  root.appendChild(hw);
  btn.bAim.style.borderRadius = btn.bReload.style.borderRadius = btn.bMed.style.borderRadius =
    btn.bThrow.style.borderRadius = btn.bBag.style.borderRadius = btn.bSet.style.borderRadius = '16px';
  var am = document.createElement('div'); am.id = 'dzAmmo'; am.innerHTML = '<b>30</b><span>/ 30</span><br><small>突击步枪 · 全自动</small>'; root.appendChild(am);
  var ct = document.createElement('div'); ct.id = 'dzCenter'; ct.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; root.appendChild(ct);
  hitEl = document.createElement('div'); hitEl.id = 'dzHit'; root.appendChild(hitEl);
  dmgEl = document.createElement('div'); dmgEl.id = 'dzDmg'; root.appendChild(dmgEl);
  tipEl = document.createElement('div'); tipEl.id = 'dzTip'; tipEl.className = 'dzHide'; root.appendChild(tipEl);
  toastEl = document.createElement('div'); toastEl.id = 'dzToast'; root.appendChild(toastEl);
  /* 武器栏 */
  ['突击步枪', '手枪'].forEach(function (n, i) {
    var w = document.createElement('div'); w.className = 'dzWep' + (i === weapon ? ' on' : '');
    w.innerHTML = '<b>' + n + '</b>' + (i ? '副武器 · 点击切换' : '主武器 · 点击切换');
    w.onclick = function () { switchTo(i); }; root.appendChild(w); wepEls.push(w);
  });
  hpFill = $('dzHpFill'); hpTxt = $('dzHpTxt'); ammoEl = am;
  /* 事件 */
  bind(btn.bFire, 'fire', function (d) { holdFire = d; });
  bind(btn.bAim, 'aim', function (d) { ads = d; btn.bAim.style.background = d ? 'rgba(120,200,180,.55)' : ''; });
  btn.bReload.onclick = doReload; bind(btn.bReload, 'r', function () { });
  bind(btn.bMed, 'med', function (d) { if (d) useMed(); });
  bind(btn.bThrow, 'th', function (d) { if (d) useThrow(); });
  bind(btn.bC, 'c', function (d) { if (d) toggleStance('c'); });
  bind(btn.bP, 'p', function (d) { if (d) toggleStance('p'); });
  bind(btn.bJ, 'j', function (d) { P.jump = d; });
  bind(btn.bQL, 'ql', function (d) { peeking = d ? -1 : 0; });
  bind(btn.bQR, 'qr', function (d) { peeking = d ? 1 : 0; });
  btn.bBag.onclick = openBag; btn.bSet.onclick = openMenu;
  /* 菜单与背包 */
  menuEl = document.createElement('div'); menuEl.id = 'dzMenu'; menuEl.className = 'dzHide'; root.appendChild(menuEl);
  bagEl = document.createElement('div'); bagEl.id = 'dzBag'; bagEl.className = 'dzHide'; root.appendChild(bagEl);
}

var P = {蹲: 0};
var stance = 0; // 0站 1蹲 2趴
function toggleStance(s) {
  stance = (s === 'c') ? (stance === 1 ? 0 : 1) : (stance === 2 ? 0 : 2);
  btn.bC.style.background = stance === 1 ? 'rgba(120,200,180,.55)' : '';
  btn.bP.style.background = stance === 2 ? 'rgba(120,200,180,.55)' : '';
  G.p.crouch = stance === 1; G.p.prone = stance === 2;
}

/* ---------------- 对局流程 ---------------- */
function toast(t, c) { toastEl.textContent = t; toastEl.style.color = c || '#ffd777'; toastEl.dataset.t = String(performance.now()); }
function switchTo(i) {
  if (reloading > 0 || i === weapon) return;
  weapon = i; reloading = 0.55;
  wepEls.forEach(function (w, k) { w.className = 'dzWep' + (k === i ? ' on' : ''); });
  refreshAmmo();
}
function doReload() {
  if (reloading > 0 || ammo[weapon] >= ammoMax[weapon]) return;
  reloading = weapon ? 1.6 : 2.3; toast('换弹中…', '#cfe2dd');
}
function refreshAmmo() {
  ammoEl.innerHTML = '<b>' + ammo[weapon] + '</b><span>/ ' + ammoMax[weapon] + '</span><br>' +
    '<small>' + (weapon ? '手枪 · 半自动' : '突击步枪 · 全自动') + (reloading > 0 ? ' · 换弹' : '') + '</small>';
}
function useMed() {
  if (healT > 0) return;
  if (meds <= 0) { toast('没有急救包了', '#ff8a6a'); return; }
  meds--; healT = 4; toast('使用急救包 … 4 秒', '#8ff0c8'); btn.bMed.querySelector('.sub') ? null : null;
  btn.bMed.childNodes[0].nodeValue = '治疗'; var s = document.createElement('span'); s.className = 'sub'; s.textContent = String(meds); btn.bMed.appendChild(s);
}
function useThrow() {
  if (throwN <= 0) { toast('没有烟雾弹了', '#ff8a6a'); return; }
  throwN--; G.smokeAt = { x: G.p.x + Math.cos(G.p.face) * 90, y: G.p.y + Math.sin(G.p.face) * 90, t: 12 };
  toast('烟雾弹已投出', '#cfe2dd');
  btn.bThrow.childNodes[0].nodeValue = '投掷'; var s = document.createElement('span'); s.className = 'sub'; s.textContent = String(throwN); btn.bThrow.appendChild(s);
}
function openBag() {
  var items = [
    { n: '突击步枪', d: '主武器 / 已带出可入库', v: 1.2 },
    { n: '急救包 ×' + meds, d: '4 秒回复 50 生命', v: 0.3 },
    { n: '烟雾弹 ×' + throwN, d: '遮挡敌人视线', v: 0.2 },
    { n: '本局战利品', d: '撤离后折算现金', v: CARRY }
  ];
  bagEl.innerHTML = '<h2>战术背包</h2><div class="dzGrid">' + items.map(function (i) {
    return '<div class="dzItem"><b>' + i.n + '</b><em>' + i.d + '</em><br>≈' + i.v.toFixed(1) + ' 万</div>';
  }).join('') + '</div><p style="margin-top:12px;color:#9fb6b0">现金 ' + store.cash.toFixed(1) +
    ' 万　仓库 ' + store.stash + ' 件　出击 ' + store.raids + '　撤离 ' + store.exf + '</p>' +
    '<button class="dzAct" id="dzBagC">关闭</button>';
  bagEl.className = ''; $('dzBagC').onclick = function () { bagEl.className = 'dzHide'; };
  G.pauseHUD = true;
}
function openMenu() {
  menuEl.innerHTML = '<h1>危行合约</h1><p>参照《三角洲行动》手游布局：左下摇杆移动（推到底冲刺），右下开火，开镜长按。<br>' +
    '当前：现金 ' + store.cash.toFixed(1) + ' 万　仓库 ' + store.stash + ' 件</p>' +
    '<div class="dzRow"><button class="dzAct" id="dzQuit">放弃撤离</button><button class="dzAct ghost" id="dzMenuC">返回战斗</button></div>';
  menuEl.className = ''; G.pauseHUD = true;
  $('dzMenuC').onclick = function () { menuEl.className = 'dzHide'; G.pauseHUD = false; };
  $('dzQuit').onclick = function () { menuEl.className = 'dzHide'; G.pauseHUD = false; end(false, '主动放弃，物资全部丢失'); };
}
function end(ok, reason) {
  if (DEAD) return; DEAD = true;
  store.raids++;
  if (ok) { store.exf++; store.cash += CARRY; store.stash += 1; }
  try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch (e) {}
  var box = document.createElement('div'); box.id = 'dzMenu'; box.className = '';
  box.innerHTML = '<h1 style="color:' + (ok ? '#8ff0c8' : '#ff7a5a') + '">' + (ok ? '撤离成功' : '任务失败') + '</h1>' +
    '<p>' + reason + '<br>击杀 ' + KILLS + '　带出战利品 ' + CARRY.toFixed(1) + ' 万<br>' +
    '累计现金 ' + store.cash.toFixed(1) + ' 万　仓库 ' + store.stash + ' 件</p>' +
    '<button class="dzAct" id="dzAgain">再次出击</button>';
  root.appendChild(box);
  $('dzAgain').onclick = function () { box.remove(); DZ.restart(); };
  if (global.WXHUD && global.WXHUD.onEnd) global.WXHUD.onEnd(ok);
}

/* ---------------- 每帧 ---------------- */
function nearestExtract() {
  var best = null, bd = 1e9;
  (G.extracts || []).forEach(function (e) { var d = Math.hypot(e.x - G.p.x, e.y - G.p.y); if (d < bd) { bd = d; best = e; } });
  return { e: best, d: bd };
}
DZ.tick = function (game, dt) {
  if (!root) build();
  G = game;
  if (DEAD || G.pauseHUD) return;
  var p = G.p, inp = G.input;
  T += dt;
  /* 摇杆 → 输入 */
  var mx = M.x, my = M.y, mag = Math.hypot(mx, my);
  inp.padX = mx; inp.padY = my;
  inp.sprint = mag > 0.92;
  p.sprint = inp.sprint && stance === 0 && !ads;
  /* 开火 */
  if (reloading > 0) { reloading -= dt; if (reloading <= 0) { ammo[weapon] = ammoMax[weapon]; toast('换弹完成', '#8ff0c8'); } }
  if (healT > 0) { healT -= dt; p.healing = true; if (healT <= 0) { HP = Math.min(HPMAX, HP + 50); p.healing = false; toast('治疗完成', '#8ff0c8'); } }
  if (ads) p.spdMul = 0.55; else if (stance === 1) p.spdMul = 0.6; else if (stance === 2) p.spdMul = 0.3; else p.spdMul = 1;
  p.peek = peeking;
  if (holdFire) {
    if (weapon === 0) {
      if (ammo[0] > 0 && fireT <= 0) { ammo[0]--; fireT = 0.09; burst++; p.muzzle = 0.05; if (global.WXSFX) global.WXSFX.shoot(); }
      else if (ammo[0] <= 0) doReload();
    } else {
      if (!p._lp && ammo[1] > 0) { ammo[1]--; fireT = 0.28; p.muzzle = 0.06; burst++; if (global.WXSFX) global.WXSFX.shoot(); }
      else if (ammo[1] <= 0) doReload();
    }
  }
  p._lp = holdFire;
  if (fireT > 0) fireT -= dt;
  refreshAmmo();
  /* 受击反馈 */
  if (p.hp < HP) { var d = HP - p.hp; HP = Math.max(0, p.hp); lastHitAt = T; dmgEl.style.boxShadow = 'inset 0 0 70px 24px rgba(220,30,20,.45)'; hitEl.style.opacity = '1'; }
  else dmgEl.style.boxShadow = 'inset 0 0 60px 20px rgba(220,30,20,0)';
  if (hitEl.style.opacity === '1') hitEl.style.opacity = '0';
  hpFill.style.width = (HP / HPMAX * 100) + '%';
  hpFill.style.background = HP > 60 ? 'linear-gradient(90deg,#33d6a0,#8ff0c8)' : HP > 30 ? 'linear-gradient(90deg,#e0c060,#ffe6a8)' : 'linear-gradient(90deg,#d63a2a,#ff7a5a)';
  hpTxt.textContent = Math.ceil(HP) + ' / ' + HPMAX + '　护甲 ' + ARMOR + (healT > 0 ? '　治疗中 ' + Math.ceil(healT) + 's' : '');
  /* 顶部与提示 */
  var left = Math.max(0, OVER - T);
  $('dzTime').textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  $('dzTime').style.color = left < 120 ? '#ff6a4a' : '#ffd777';
  var ne = nearestExtract();
  $('dzEx').textContent = ne.e ? Math.round(ne.d) + 'm' : '—';
  $('dzCarry').textContent = CARRY.toFixed(1); $('dzKill').textContent = KILLS;
  var act = '';
  if (G.msg && G.msgT > 0) act = G.msg;
  else if (ne.e && ne.d < (ne.e.r || 12) + 12) act = '按住 F 或停留 8 秒 撤离　需战利品 ≥ 6';
  else if (G.nearestLootTip) act = G.nearestLootTip;
  if (act) { tipEl.textContent = act; tipEl.className = ''; } else tipEl.className = 'dzHide';
  if (toastEl.dataset.t && performance.now() - Number(toastEl.dataset.t) > 2200) { toastEl.textContent = ''; toastEl.dataset.t = ''; }
  if (left <= 0 && !DEAD) end(false, '时限已到，未能撤离');
  if (HP <= 0 && !DEAD) end(false, '你被击倒了，本局物资全部丢失');
};
DZ.onKill = function () { KILLS++; };
DZ.onLoot = function (v) { CARRY += v; };
DZ.reset = function () {
  T = 0; HP = HPMAX = 100; ARMOR = 0; KILLS = 0; CARRY = 0; meds = 2; throwN = 1; healT = 0;
  weapon = 0; ammo = [30, 15]; ammoMax = [30, 15]; reloading = 0; ads = false; peeking = 0; stance = 0; DEAD = false;
  M.x = M.y = 0; if (knob) knob.style.transform = '';
  if (root) { root.querySelectorAll('#dzMenu').forEach(function (n) { if (n.id === 'dzMenu') n.remove(); }); }
  setTimeout(function () { if (DZ.relStick) DZ.relStick(); }, 30);
};
DZ.getInput = function () { return M; };
global.DZUI = DZ;
})(window);
