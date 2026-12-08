/* =============================================================
   《危行合约》界面层 —— PC / 安卓共用（无外部依赖）
   S0 前史 CG（四段式 180s，段二嵌角色创建）→ S0 主线简报
   → 术式配装 → 局内 → 死亡入境 CG / 撤离结算
   对应纪要 2.5 / 3 / 6 / 7 / 8
   ============================================================= */
(function (global) {
'use strict';
var G = global.WXGame;
var $ = function(id){ return document.getElementById(id); };
function el(tag,cls,html){ var d=document.createElement(tag); if(cls)d.className=cls;
  if(html!==undefined)d.innerHTML=html; return d; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function isTouch(){ return ('ontouchstart' in global)||(navigator.maxTouchPoints>0); }
function lsGet(k){ try{ return localStorage.getItem('wx_'+k); }catch(e){ return null; } }
function lsSet(k,v){ try{ localStorage.setItem('wx_'+k,v); }catch(e){} }

var UI = { screen:'load' };

/* ---------------- 启动加载 ---------------- */
UI.initLoading=function(){
  var cv=$('cv'); G.boot(cv);
  var t0=Date.now();
  var bar=$('loadBar'), tip=$('loadTip');
  var bv=(window.WX_BUILD)||{};
  var tips=(bv.tips&&bv.tips.length)?bv.tips:[
    '伊甸规则残留：局部叠加于现实物理之上','术式不是魔法，是一项被时代淘汰的技术',
    '身体负荷不会杀死你，子弹会','稀缺才珍贵：术式每次出现都是事件',
    '观测员母世界与术式文明曾有过接触……？','左手腕只属于三件永不丢失的东西'];
  var i=0;
  var tm=setInterval(function(){ i++; if(bar) bar.style.width=Math.min(100,i*9)+'%';
    if(tip&&i%3===0) tip.textContent=tips[Math.floor(Math.random()*tips.length)]; },120);
  var done=function(){
    clearInterval(tm); if(bar) bar.style.width='100%';
    setTimeout(function(){ UI.splash(); },260);
  };
  var chk=setInterval(function(){ if(G.state==='ready'&&Date.now()-t0>1400){ clearInterval(chk); done(); } },60);
  setTimeout(function(){ clearInterval(chk); done(); },4200);
};

/* ---------------- S0 前史 CG：四段式 180 秒（纪要 8.2） ---------------- */
var PROLOGUE=[
  { t:40, k:'depart', title:'段一 · 母世界最后一日',
    lines:['中介所观测船坞 · 轨道环 07','「你被派往伊甸。那边的规则，和这里不一样。」',
           '同事交接了密钥，家人把名字刻进了你的登舰牌。'] },
  { t:60, k:'create', title:'段二 · 登舰身份录入终端',
    lines:['中介所要求每位登舰观测员做最终身份确认。','—— 请录入你的观测员编号 ——'] },
  { t:50, k:'rift', title:'段三 · 穿越棱镜断层',
    lines:['舰体穿过断层，舷窗外第一次出现破碎的伊甸大陆。',
           '扫描仪捕捉到三段不属于本次任务的残响……',
           '碎片 A 末世前孩子在刻字 / B 物资箱上的手写字条 / C 一段陌生频率 —— 只埋不收。'] },
  { t:30, k:'sleep', title:'段四 · 协议压制',
    lines:['伊甸协议开始强制降权。','智能手枪从完整观测形态收缩，核心舱空槽暴露在冷光下。',
           '观测员被推入休眠舱 —— S0 前史结束，S0 赛季主线开始。'] }
];
UI.splash=function(){
  UI.screen='prologue'; UI.pSeg=0; UI.pT=0;
  $('layer').innerHTML=''; removePad();
  var L=$('layer');
  var wrap=el('div','film'); wrap.id='film';
  wrap.innerHTML=
    '<div class="filmBar"><span id="filmSeg">段一 / 四</span><span id="filmTime">0:40</span>'+
    '<button class="skip" id="btnSkip">跳过前史 ▶</button></div>'+
    '<div class="filmStage"><canvas id="fcv" width="480" height="270"></canvas>'+
    '<div id="filmTitle" class="filmTitle"></div><div id="filmLine" class="filmLine"></div></div>'+
    '<div class="filmNote">S0 · 前史 CG 不可玩、不承载教学、账号级仅播一次 · 智能手枪 8 秒残响特写位于段四 · 可跳过无惩罚</div>';
  L.appendChild(wrap);
  UI.drawFilm('depart',0); UI.filmStep(0);
  UI.pLast=Date.now();
  UI.pTimer=setInterval(function(){ UI.pT++; UI.filmStep(UI.pT); },1000);
  $('btnSkip').onclick=UI.confirmSkip;
  // 老账号（已看过前史）不重播，直接进主线
  if(lsGet('prologue_seen')==='1'){
    if(!lsGet('pid')){ UI.pSeg=1; UI.pT=0; UI.charCreate(); return; }
    UI.confirmSkip();
  }
};
UI.filmStep=function(t){
  var seg=PROLOGUE[UI.pSeg]; if(!seg) return;
  var fs=$('filmSeg'), ft=$('filmTime');
  var left=Math.max(0,seg.t-t);
  if(fs) fs.textContent=['段一 / 四','段二 / 四','段三 / 四','段四 / 四'][UI.pSeg];
  if(ft) ft.textContent='0:'+String(left).padStart(2,'0');
  var ti=$('filmTitle'), li=$('filmLine');
  if(ti&&li){
    ti.textContent=seg.title;
    var n=Math.min(seg.lines.length, Math.floor((t/seg.t)*seg.lines.length)+1);
    li.innerHTML=seg.lines.slice(0,n).join('<br>');
  }
  if(t>=seg.t){
    UI.pSeg++; UI.pT=0;
    if(UI.pSeg>=PROLOGUE.length){ UI.confirmSkip(); return; }
    if(UI.pSeg===1){ clearInterval(UI.pTimer); UI.charCreate(); return; }
    UI.filmStep(0);
  }
};
UI.confirmSkip=function(){
  clearInterval(UI.pTimer);
  lsSet('prologue_seen','1');
  restoreCode();
  UI.briefing();
};
UI.drawFilm=function(kind,prog){
  var cv=$('fcv'); if(!cv) return; var c=cv.getContext('2d'), W=480, H=270;
  var i;
  c.fillStyle='#070a09'; c.fillRect(0,0,W,H);
  if(kind==='depart'){           // 母世界：冷白秩序感
    c.fillStyle='#0e1620'; c.fillRect(0,0,W,H);
    c.strokeStyle='rgba(160,200,255,.25)';
    for(i=0;i<12;i++){ var yy=i*24+prog*24; if(yy>H) yy-=H;
      c.beginPath(); c.moveTo(0,yy); c.lineTo(W,yy); c.stroke(); }
    c.fillStyle='#cfe4ff'; c.font='bold 20px monospace'; c.textAlign='center';
    c.fillText('MEDIATION STATION · ORBIT 07',W/2,H/2-10);
    c.fillStyle='#7f9dc4'; c.font='12px monospace';
    c.fillText('登舰通道已开启 · 观测协议待签署',W/2,H/2+18);
  } else if(kind==='create'){    // 身份录入终端
    c.fillStyle='#08130f'; c.fillRect(0,0,W,H);
    c.strokeStyle='#5cf2b0'; c.lineWidth=2; c.strokeRect(60,50,W-120,H-100);
    c.fillStyle='#5cf2b0'; c.font='14px monospace'; c.textAlign='left';
    c.fillText('> OBSERVER IDENTITY TERMINAL',80,80);
    c.fillText('> AWAITING INPUT_'+(Math.floor(prog*2)%2?'█':''),80,110);
    c.fillStyle='#2f6b58'; c.fillText('ED-________-_____',80,150);
    c.fillStyle='#7f9c92'; c.fillText('（下方表单即该终端的输入界面）',80,200);
  } else if(kind==='rift'){      // 穿越棱镜断层：三路碎片各露一角
    c.fillStyle='#0a0d0c'; c.fillRect(0,0,W,H);
    for(i=0;i<40;i++){ var x=(i*37+prog*420)%W, y=(i*71)%H;
      c.fillStyle=i%3===0?'rgba(199,125,255,.7)':i%3===1?'rgba(255,209,102,.6)':'rgba(127,212,255,.6)';
      c.fillRect(x,y,3,14); }
    c.fillStyle='rgba(176,125,255,.9)'; c.font='20px monospace'; c.textAlign='center';
    c.fillText('伊 甸',W/2,H/2-6);
    c.fillStyle='#8fa39e'; c.font='11px monospace';
    c.fillText('三路视角互不认知 · 关联只在观测员扫描仪中并置',W/2,H/2+22);
  } else if(kind==='sleep'){     // 协议压制 + 智能手枪残响特写
    var p=prog;
    c.fillStyle='#050807'; c.fillRect(0,0,W,H);
    var gx=W/2-60, gy=H/2-30, gw=120*(1-p*0.35), gh=60*(1-p*0.35);
    var grd=c.createLinearGradient(gx,gy,gx+gw,gy+gh);
    grd.addColorStop(0,'#2b3a36'); grd.addColorStop(1,'#0f1715');
    c.fillStyle=grd; c.fillRect(gx,gy,gw,gh);
    c.strokeStyle='rgba(140,224,200,'+(1-p*0.5)+')'; c.lineWidth=2; c.strokeRect(gx,gy,gw,gh);
    c.fillStyle='#040706'; c.fillRect(gx+gw/2-14,gy+gh/2-10,28,20);
    c.strokeStyle='#3d5c53'; c.strokeRect(gx+gw/2-14,gy+gh/2-10,28,20);
    for(i=0;i<26;i++){ var a=i*0.24+prog*6, rr=10+i*2.4*(1-p);
      c.fillStyle='rgba(255,209,102,'+Math.max(0,0.7-p)+')';
      c.fillRect(gx+gw/2+Math.cos(a)*rr-2, gy+gh/2+Math.sin(a)*rr-2, 4,4); }
    c.fillStyle='#8fe0c8'; c.font='12px monospace'; c.textAlign='center';
    c.fillText(p<0.55?'观测协议压制中……':'核心舱空槽 · 原厂装置无法自循环',W/2,H-30);
  }
};

/* ---------------- 段二：角色创建（嵌在 CG 内部） ---------------- */
function makeCode(pid){
  var d=(String(pid).match(/\d/g)||[]).join(''); if(d.length<2) d=('0000'+d).slice(-4);
  var head=d.slice(-2), c, i, taken={};
  try{ (lsGet('used')||'').split(',').forEach(function(x){ taken[x]=1; }); }catch(e){}
  for(i=0;i<400;i++){ c=head+String(Math.floor(Math.random()*1000)).padStart(3,'0'); if(!taken[c]) break; }
  lsSet('used',((lsGet('used')||'').split(',').filter(Boolean).concat([c])).join(','));
  return 'ED-'+String(pid).toUpperCase().replace(/[^A-Z0-9_]/g,'_')+'-'+c;
}
function restoreCode(){
  var pid=lsGet('pid');
  if(pid){ G.code=makeCode(pid); G.pid=pid; }
  else if(!G.code){ G.code='ED-ANONYMOUS-00000'; }
  return G.code;
}
UI.charCreate=function(){
  UI.screen='create';
  clearInterval(UI.pTimer);
  $('layer').innerHTML=''; removePad();
  var L=$('layer');
  var box=el('div','panel wide');
  box.innerHTML='<h2>登舰身份录入终端</h2>'+
    '<div class="sub">S0 前史 CG 段二 · 角色创建嵌入世界观合理节点，CG 未被打断</div>'+
    '<label>观测员编号 / 呼号</label>'+
    '<input id="inName" maxlength="14" placeholder="例：OBSERVER_7392" value="OBSERVER_'+
      String(Math.floor(Math.random()*9000)+1000)+'">'+
    '<div class="row"><div><label>外观母题</label>'+
      '<select id="inSkin"><option value="a">中介所制式 · 冷白</option>'+
      '<option value="b">伊甸改良 · 陶土</option><option value="c">遗构逆向 · 紫纹</option></select></div>'+
    '<div><label>语音库</label><select id="inVoice">'+
      '<option>标准观测口译</option><option>低噪场域口译</option><option>静默型（仅文本）</option></select></div></div>'+
    '<div class="codeBox">档案编码预览<br><b id="codePrev">ED-———-—————</b>'+
    '<div class="tiny">前缀 ED 全服固定 · 中段随 ID · 后 5 位终身不变：前 2 位取 ID 数字倒数第 2/1 位（位置固定非随机抽），'+
    '后 3 位系统随机并全服唯一索引 · 内部 UID 永不出现在客户端</div></div>'+
    '<button class="primary" id="btnDone">确认录入，继续前史 ▸</button>';
  L.appendChild(box);
  var inp=$('inName');
  var upd=function(){ var v=inp.value.trim()||'ANON';
    var d=(v.match(/\d/g)||[]).join(''); if(d.length<2) d=('0000'+d).slice(-4);
    $('codePrev').textContent='ED-'+v.toUpperCase().replace(/[^A-Z0-9_]/g,'_')+'-'+d.slice(-2)+'···'; };
  inp.oninput=upd; upd();
  $('btnDone').onclick=function(){
    var v=(inp.value.trim()||'ANON').toUpperCase().replace(/[^A-Z0-9_]/g,'_');
    G.code=makeCode(v); G.pid=v; G.skin=$('inSkin').value; G.voice=$('inVoice').value;
    lsSet('pid',v); lsSet('skin',G.skin); lsSet('voice',G.voice);
    UI.pSeg=2; UI.pT=0; UI.splash2();
  };
};
UI.splash2=function(){
  UI.screen='prologue';
  $('layer').innerHTML=''; removePad();
  var wrap=el('div','film');
  wrap.innerHTML='<div class="filmBar"><span>段三 / 四 → 段四 / 四</span>'+
    '<button class="skip" id="btnSkip2">跳过 ▶</button></div>'+
    '<div class="filmStage"><canvas id="fcv" width="480" height="270"></canvas>'+
    '<div id="filmTitle" class="filmTitle"></div><div id="filmLine" class="filmLine"></div></div>';
  $('layer').appendChild(wrap);
  $('btnSkip2').onclick=UI.confirmSkip;
  UI.pT=0;
  clearInterval(UI.pTimer);
  UI.pTimer=setInterval(function(){
    var seg=PROLOGUE[UI.pSeg]; if(!seg){ clearInterval(UI.pTimer); return; }
    UI.pT++;
    UI.drawFilm(seg.k, UI.pT/seg.t);
    var ti=$('filmTitle'), li=$('filmLine');
    if(ti){ ti.textContent=seg.title;
      li.innerHTML=seg.lines.slice(0,Math.min(seg.lines.length,
        Math.floor((UI.pT/seg.t)*seg.lines.length)+1)).join('<br>'); }
    if(UI.pT>=seg.t){ UI.pT=0; UI.pSeg++;
      if(UI.pSeg>=PROLOGUE.length){ clearInterval(UI.pTimer); UI.confirmSkip(); } }
  },1000);
};

/* ---------------- S0 赛季主线入口（简报） ---------------- */
UI.briefing=function(){
  UI.screen='brief';
  clearInterval(UI.pTimer);
  $('layer').innerHTML=''; removePad();
  restoreCode();
  var L=$('layer');
  var ach=lsGet('ach')==='1';
  var box=el('div','panel wide');
  box.innerHTML='<h2>S0 · 赛季主线（首个可玩赛季）</h2>'+
   '<div class="sub">S0 前史已播完。以下是本季四章主线；本原型直接开放全部三类地图区，供验证核心循环。</div>'+
   '<div class="chapter"><b>第一章 苏醒</b><span>前哨认门 · 首次扫描 · 首次进绿区 · 首次撤离</span></div>'+
   '<div class="chapter"><b>第二章 现场</b><span>首次遇污染异常体 · 首次放术式 · 首次装匣</span></div>'+
   '<div class="chapter"><b>第三章 借力</b><span>棱镜断层开放 · 原厂装置觉醒 · 拿临时核心 · 首次观测反噬</span></div>'+
   '<div class="chapter"><b>第四章 落地</b><span>前哨被发现 · 暴露/隐蔽抉择 · 防守合约</span></div>'+
   '<div class="kv"><span>档案编码</span><b>'+esc(G.code)+'</b></div>'+
   '<div class="kv"><span>初遇成就</span><b>'+(ach?'已解锁「伊甸的初遇者」':'未解锁（首次死亡入境时永久解锁）')+'</b></div>'+
   '<div class="kv"><span>原厂装置</span><b>核心舱空 · 缺核心模块，无法自循环</b></div>'+
   '<div class="tiny">红线：付费不卖战力 · 负荷不致死 · 术式不做持续输出 · 全部 CG 可跳过无惩罚</div>'+
   '<button class="primary" id="btnPrep">进入配装 ▸</button>'+
   '<button class="ghost" id="btnReplay">重看前史 CG</button>';
  L.appendChild(box);
  $('btnPrep').onclick=UI.loadout;
  $('btnReplay').onclick=function(){ UI.pSeg=0; UI.pT=0; UI.splash(); };
};

/* ---------------- 术式配装（独立页，明码五件事） ---------------- */
UI.loadout=function(){
  UI.screen='loadout';
  $('layer').innerHTML=''; removePad();
  var L=$('layer');
  var box=el('div','panel wide');
  var h='<h2>术式配装 · 本土适配装置</h2>'+
    '<div class="sub">3 活跃 + 1 备用。每张卡明码：能量 / 负荷 / 前摇 / 范围 / 克制。禁止隐藏公式。</div>'+
    '<div class="arts">';
  G.arts.forEach(function(a){
    h+='<div class="art"><div class="artTop"><b>'+a.key+' '+a.name+'</b>'+
      '<span class="tag">'+a.cat+'</span></div>'+
      '<div class="artRow"><span>能量 <b>'+a.energy+'</b></span><span>负荷 <b>'+a.load+'</b></span>'+
      '<span>前摇 '+a.cast+'s</span><span>范围 '+a.range+'</span></div>'+
      '<div class="artDesc">'+esc(a.desc)+'</div></div>';
  });
  h+='</div><h3>进图前定打法姿态 —— 匣与背包争同一份空间</h3><div class="builds">';
  Object.keys(G.builds).forEach(function(k){ var b=G.builds[k];
    h+='<div class="build" data-k="'+k+'"><b>'+b.name+'</b><div class="tiny">'+b.desc+'</div>'+
      '<div class="brow">底裤能量 '+b.energy+' · 初始匣 '+b.cells+'/3 · 背包 '+(20+b.bagBonus)+' 格</div></div>';
  });
  h+='</div><div class="tiny" style="margin-top:8px">充能匣单匣 +'+G.cellEnergy+
    ' 能量，占 1 格，整匣消耗不拆分；智能手枪观测反噬将一次性倾泻当前全部剩余能量（同一本账）。</div>'+
    '<button class="primary" id="btnGo">携带此配装进入伊甸 ▸</button>';
  box.innerHTML=h; L.appendChild(box);
  var sel=lsGet('build')||'light';
  function paint(){ Array.prototype.forEach.call(box.querySelectorAll('.build'),function(d){
    d.classList.toggle('on', d.dataset.k===sel); }); }
  Array.prototype.forEach.call(box.querySelectorAll('.build'),function(d){
    d.onclick=function(){ sel=d.dataset.k; lsSet('build',sel); paint(); }; });
  paint();
  $('btnGo').onclick=function(){ UI.startRun(sel); };
};

/* ---------------- 虚拟按键 ---------------- */
function removePad(){ var o=document.getElementById('padHost'); if(o&&o.parentNode) o.parentNode.removeChild(o); }
var PAD_BTN=[['fire','开火'],['scan','扫描'],['art:strip','剥离'],['art:phase','折跃'],
             ['art:still','静滞'],['cell','装匣'],['retal','反噬']];
function ensurePad(){
  var host=document.getElementById('padHost');
  if(host) return host;
  host=el('div','pad'); host.id='padHost';
  host.innerHTML='<div class="stick" data-stick><i></i></div><div class="btns">'+
    PAD_BTN.map(function(b){ return '<button data-act="'+b[0]+'"'+(b[0]==='retal'?' class="danger"':'')+'>'+
      b[1]+'</button>'; }).join('')+'</div>';
  document.getElementById('stage').appendChild(host);
  var inp=G.input, stick=host.querySelector('[data-stick]'), knob=stick.querySelector('i');
  var id=null, cx=0, cy=0;
  stick.addEventListener('touchstart',function(e){ e.preventDefault(); e.stopPropagation();
    var t=e.changedTouches[0]; if(id===null){ id=t.identifier; cx=t.clientX; cy=t.clientY; } },{passive:false});
  stick.addEventListener('touchmove',function(e){ e.preventDefault(); e.stopPropagation();
    for(var i=0;i<e.touches.length;i++){ var t=e.touches[i]; if(t.identifier!==id) continue;
      var dx=t.clientX-cx, dy=t.clientY-cy, d=Math.sqrt(dx*dx+dy*dy)||1, m=Math.min(d,60)/60;
      inp.padX=dx/d*m; inp.padY=dy/d*m;
      knob.style.left=(30+m*dx/d*22-25)+'px'; knob.style.top=(30+m*dy/d*22-25)+'px'; } },{passive:false});
  function up(e){ for(var i=0;i<e.changedTouches.length;i++){ if(e.changedTouches[i].identifier===id){
    id=null; inp.padX=inp.padY=0; knob.style.left=''; knob.style.top=''; } } }
  stick.addEventListener('touchend',up); stick.addEventListener('touchcancel',up);
  host.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  host.addEventListener('touchstart',function(e){
    var b=e.target.closest?e.target.closest('button[data-act]'):null; if(!b) return;
    e.preventDefault(); e.stopPropagation();
    var a=b.dataset.act;
    if(a==='cell') UI.cellKey();
    else if(a.indexOf('art:')===0) UI.tryArt(a.slice(4));
    else inp.hold[a]=true;
  },{passive:false});
  function bup(e){ var b=e.target.closest?e.target.closest('button[data-act]'):null;
    if(b&&b.dataset.act.indexOf('art:')!==0&&b.dataset.act!=='cell') inp.hold[b.dataset.act]=false; }
  host.addEventListener('touchend',bup); host.addEventListener('touchcancel',bup);
  // PC 鼠标也可点
  host.addEventListener('mousedown',function(e){ var b=e.target.closest?e.target.closest('button[data-act]'):null;
    if(!b) return; var a=b.dataset.act;
    if(a==='cell') UI.cellKey(); else if(a.indexOf('art:')===0) UI.tryArt(a.slice(4)); else inp.hold[a]=true; });
  host.addEventListener('mouseup',function(e){ var b=e.target.closest?e.target.closest('button[data-act]'):null;
    if(b) inp.hold[b.dataset.act]=false; });
  return host;
}

UI.startRun=function(buildId){
  $('layer').innerHTML='';
  G.newRun(buildId);
  UI.screen='play';
  if(isTouch()) ensurePad(); else removePad();
  var k=$('hudKeys'); if(k) k.style.display=isTouch()?'none':'block';
  msgBig('S0 合约开始 · 绿区搜刮 → 红区撤离','#8fe0c8');
};
UI.tryArt=function(id){ var a=G.arts.filter(function(x){return x.id===id;})[0]; if(a) G.tryCast(a); };
UI.cellKey=function(){ var p=G.p;
  if(p.cells<3){ p.cells++; p.energy=Math.min(p.energyMax,p.energy+G.cellEnergy);
    G.msg='装填充能匣 +'+G.cellEnergy; G.msgT=1.2; }
  else { G.msg='充能匣已达上限 3 个'; G.msgT=1.2; } };
function msgBig(t,c){ G.msg=t; G.msgT=2.4; }

/* ---------------- 死亡入境 CG（被击杀端，纪要 6.1） ---------------- */
global.__onDeath=function(GM){
  UI.screen='death';
  removePad();
  var first=GM.firstAch;
  if(first) lsSet('ach','1');
  var L=$('layer');
  L.innerHTML='';
  var box=el('div','panel cg');
  box.innerHTML='<h2 class="cgT">死 亡 入 境</h2>'+
    '<div class="cgStage" id="cgStage"><canvas id="cgcv" width="420" height="200"></canvas>'+
    '<div id="cgLine" class="cgLine"></div></div>'+
    '<div class="kv"><span>击杀者</span><b>'+esc(GM.deathReason)+'</b></div>'+
    '<div class="kv"><span>损失清单</span><b>战术背包 '+GM.p.bagUsed+' 份战利品 · 充能匣 '+GM.p.cells+
      ' 个（安全箱内容不掉落）</b></div>'+
    '<div class="kv"><span>本局小传</span><b>击杀 '+GM.killCount+' · 剥层 '+GM.stripCount+
      ' · 术式 '+GM.artUse+' · 存活 '+GM.time.toFixed(0)+'s</b></div>'+
    '<div class="kv"><span>举报 / 补偿</span><b>一键举报 · 一键补偿入口（占位）</b></div>'+
    (first?'<div class="ach">✦ 成就解锁「伊甸的初遇者」<br>'+
      '<span class="tiny">账号终身一次：称号 + 残响第一页 + 残响之匣 + 智能手枪初遇纹。'+
      '全部零战力、不可交易、不可付费补发。</span></div>'
      :'<div class="tiny">「伊甸的初遇者」已于此前解锁，本局不再重复发放（账号终身一次）。</div>')+
    '<button class="primary" id="btnAgain">返回配装 ▸</button>'+
    '<button class="ghost" id="btnSkipCg">跳过演出</button>';
  L.appendChild(box);
  drawDeathCG(first);
  var i=0, lines= first
    ? ['观测残响 · 回放击杀者最后 1.5 秒','伊甸文字浮现：「见证者亦是被见证者」','你第一次被伊甸记住 —— 残响第一页已归档']
    : ['观测残响 · 回放','伊甸文字在视野边缘散开','结算'];
  var tm=setInterval(function(){ i++; var d=$('cgLine'); if(!d){ clearInterval(tm); return; }
    d.innerHTML=esc(lines.slice(0,Math.min(lines.length,i)).join('<br>'));
    if(i>lines.length+1) clearInterval(tm); },900);
  $('btnSkipCg').onclick=function(){ clearInterval(tm); };
  $('btnAgain').onclick=function(){ clearInterval(tm); UI.loadout(); };
};
function drawDeathCG(first){
  var cv=$('cgcv'); if(!cv) return; var c=cv.getContext('2d'),W=420,H=200,t=0;
  var tm=setInterval(function(){ t+=0.05;
    if(!document.getElementById('cgcv')){ clearInterval(tm); return; }
    c.fillStyle='#050807'; c.fillRect(0,0,W,H);
    var a=Math.max(0,1-t/6);
    for(var i=0;i<60;i++){ var x=(i*67+t*40)%W, y=(i*113+t*22)%H;
      c.fillStyle='rgba(127,212,255,'+(0.35*a)+')'; c.fillRect(x,y,2,10); }
    c.strokeStyle='rgba(176,125,255,'+a+')'; c.lineWidth=2;
    c.strokeRect(W/2-70,H/2-40,140,80);
    c.fillStyle='#8fe0c8'; c.font='13px monospace'; c.textAlign='center';
    c.fillText('OBSERVATION ECHO',W/2,H/2+4);
    if(first){ c.fillStyle='rgba(255,209,102,'+a+')'; c.font='16px monospace';
      c.fillText('见证者亦是被见证者',W/2,H/2+34); }
    if(t>6.5) clearInterval(tm);
  },50);
}

/* ---------------- 撤离结算 ---------------- */
global.__onExtract=function(GM){
  UI.screen='extract';
  removePad();
  var L=$('layer');
  L.innerHTML='';
  var box=el('div','panel');
  box.innerHTML='<h2 style="color:#5cf2b0">撤 离 成 功</h2>'+
    '<div class="sub">红区核心撤离点 · 携出 '+GM.p.bagUsed+' 份战利品</div>'+
    '<div class="kv"><span>击杀 / 剥层 / 术式</span><b>'+GM.killCount+' / '+GM.stripCount+' / '+GM.artUse+'</b></div>'+
    '<div class="kv"><span>剩余能量 / 负荷</span><b>'+Math.round(GM.p.energy)+' / '+Math.round(GM.p.load)+'%</b></div>'+
    '<div class="kv"><span>安全箱</span><b>内容全部带回（死亡不掉落）</b></div>'+
    '<div class="tiny">背包死亡全掉、安全箱永不丢。前哨四阶段、制造台 S1 不开、交易行 S2 起开放 —— 本原型未包含。</div>'+
    '<button class="primary" id="btnAgain2">再来一局 ▸</button>';
  L.appendChild(box);
  $('btnAgain2').onclick=function(){ UI.loadout(); };
};

/* ---------------- PC 热键：1/2/3 术式，R 装匣 ---------------- */
addEventListener('keydown',function(e){
  if(UI.screen!=='play'||!G.p) return;
  var k=e.key;
  if(k==='1') UI.tryArt('strip');
  else if(k==='2') UI.tryArt('phase');
  else if(k==='3') UI.tryArt('still');
  else if(k==='r'||k==='R') UI.cellKey();
});
UI.makeCode=makeCode; UI.restoreCode=restoreCode;
global.WXUI=UI;
})(window);
