/* =============================================================
   《危行合约》可玩原型 —— 游戏核心
   纯前端实现，不依赖任何 CDN / 外部资源 / 网络
   PC（Electron 主进程）与安卓（WebView assets）共用同一份
   对应纪要：第0/1/2/3/4/5/6/7/8/11 章
   ============================================================= */
(function (global) {
'use strict';

/* ---------- 常量：明码标价，禁止隐藏公式（纪要 3.5 / 红线透明） ---------- */
var CFG = {
  WORLD: 2600,            // 地图边长
  ZONE_LAST: 400,         // 撤离点半径（红区核心）
  CARRY_MAX: 3,           // 充能匣上限
  LOOT_NEED: 6,           // 撤离所需战利品
  LOAD_FAST: 0.9,         // 负荷衰减/秒（站定）
  LOAD_MOVE: 0.4,         // 移动中衰减
  REVEAL_TIME: 6,         // 扫描揭示持续
  ALERT_TIME: 2.4,        // AI 警觉延迟
  ANOM_DMG: -0.6,         // 有护层时实弹伤害折扣（-60%）
  ENEMY_DMG: 14,          // 敌人单次伤害
  PISTOL_DMG: 8,          // 实弹手枪伤害
  BULLET_SPD: 15,
  BULLET_LIFE: 70
};

// 三档配装初始预算（对应纪要 3.4 充能匣自适应心算表）
var BUILDS = {
  light: { name:'全轻耗能', desc:'装置底裤能量够用，0 匣，背包全留给药与子弹',
           energy:100, cells:0, hp:100, bagBonus:6 },
  mid:   { name:'轻+中混合', desc:'中耗能<50%，带 1 匣，兼顾战术与生存',
           energy:70,  cells:1, hp:100, bagBonus:3 },
  heavy: { name:'高耗能为主', desc:'带满 3 匣，爆发强但背包紧张、容错低',
           energy:55,  cells:3, hp:100, bagBonus:0 }
};

// 术式三分类，明码五件事：能量/负荷/前摇/范围/克制（纪要 3.6）
var ARTS = [
  { id:'strip', name:'残响剥离', cat:'短时战术', energy:20, load:22, cast:0.20,
    range:260, cd:1.2, color:'#7fd4ff', key:'1',
    desc:'剥除污染异常体的残响护层，实弹伤害恢复 100%', target:true,  needTarget:true },
  { id:'phase', name:'断层折跃', cat:'短时战术', energy:35, load:30, cast:0.28,
    range:200, cd:3.0, color:'#b07dff', key:'2',
    desc:'沿当前朝向短距位移 200，穿越战线与弹幕', target:false, dash:true },
  { id:'still', name:'静滞场', cat:'环境改写', energy:45, load:40, cast:0.55,
    range:230, cd:6.0, color:'#ffd166', key:'3',
    desc:'范围改写：冻结场内敌人 3.5 秒，前摇长需找掩体', target:false, field:true }
];

var CELL_ENERGY = 45;   // 单匣容量（整匣消耗不拆分）
var RETAL_TIME  = 1.5;  // 观测反噬蓄力时长

/* ---------- 工具 ---------- */
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function rnd(a,b){ return a+Math.random()*(b-a); }
function dist(a,b){ var dx=a.x-b.x, dy=a.y-b.y; return Math.sqrt(dx*dx+dy*dy); }
function now(){ return (global.performance&&performance.now)?performance.now():Date.now(); }
function ls(k,v){ try{ if(v===undefined) return localGet(k); localStorage.setItem('wx_'+k,v); }catch(e){} }
function localGet(k){ try{ return localStorage.getItem('wx_'+k); }catch(e){ return null; } }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

/* ---------- 档案编码：ED-玩家ID-5位校验码（纪要 2.5） ----------
   前 2 位取 ID 数字部分倒数第 2、1 位（位置固定，非随机抽）
   后 3 位系统随机，全局唯一索引模拟（重名重掷）              */
var USED = {};
function genCode(pid){
  var d = (String(pid).match(/\d/g)||[]).join('');
  if(d.length<2) d = ('0000'+d).slice(-4);
  var head = d.slice(-2), taken = {}, i, c;
  try{ Object.keys(USED).forEach(function(k){ taken[k]=1; }); }catch(e){}
  var old = null; try{ old = localGet('code_tail'); }catch(e){}
  for(i=0;i<400;i++){
    c = head + String(Math.floor(Math.random()*1000)).padStart(3,'0');
    if(!taken[c] && c!==old) break;
  }
  USED[c]=1; try{ ls('code_tail',c); }catch(e){}
  return 'ED-'+String(pid).toUpperCase()+'-'+c;
}
function codeHead(code){ var m=code.match(/-(\d{5})$/); return m?m[1].slice(0,2):'--'; }

/* ---------- 输入 ---------- */
function Input(canvas){
  var k={}, st={x:0,y:0,fire:false,scan:false,retry:false};
  var self=this;
  self.hold={}; self.padX=0; self.padY=0;
  addEventListener('keydown',function(e){
    var c=e.code||e.key; k[c]=true;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(c)>=0) e.preventDefault();
  });
  addEventListener('keyup',function(e){ k[e.code||e.key]=false; });
  addEventListener('blur',function(){ for(var p in k) k[p]=false; st.x=st.y=0; st.fire=st.scan=false; });
  var stick={active:false,id:null,cx:0,cy:0,x:0,y:0};
  var btn={fire:false,scan:false,retry:false};
  function touch(e){
    var r=canvas.getBoundingClientRect(), i, t, dx, dy, d;
    for(i=0;i<e.changedTouches.length;i++){
      t=e.changedTouches[i];
      if(t.clientX>r.left&&t.clientX<r.right&&t.clientY>r.top&&t.clientY<r.bottom){
        if(!stick.active||stick.id===null){ stick.active=true; stick.id=t.identifier; stick.cx=t.clientX; stick.cy=t.clientY; }
      }
    }
    for(i=0;i<e.touches.length;i++){
      t=e.touches[i];
      if(stick.id===t.identifier){ dx=t.clientX-stick.cx; dy=t.clientY-stick.cy;
        d=Math.sqrt(dx*dx+dy*dy)||1; var m=Math.min(d,70)/70;
        stick.x=dx/d*m; stick.y=dy/d*m; }
    }
  }
  canvas.addEventListener('touchstart',function(e){ e.preventDefault(); touch(e);
    if(e.target&&e.target.dataset&&e.target.dataset.hold) btn[e.target.dataset.hold]=true;
    if(e.target&&e.target.dataset&&e.target.dataset.tap) self[e.target.dataset.tap]=true;
  },{passive:false});
  canvas.addEventListener('touchmove',function(e){ e.preventDefault(); touch(e); },{passive:false});
  canvas.addEventListener('touchend',function(e){ e.preventDefault();
    var i,t; for(i=0;i<e.changedTouches.length;i++){ t=e.changedTouches[i];
      if(stick.id===t.identifier){ stick.active=false; stick.id=null; stick.x=stick.y=0; }
      if(e.target&&e.target.dataset&&e.target.dataset.hold) btn[e.target.dataset.hold]=false;
    }
  },{passive:false});
  this.sample=function(){
    var x=0,y=0;
    if(k['KeyW']||k['ArrowUp']) y-=1; if(k['KeyS']||k['ArrowDown']) y+=1;
    if(k['KeyA']||k['ArrowLeft']) x-=1; if(k['KeyD']||k['ArrowRight']) x+=1;
    if(stick.active){ x+=stick.x*1.6; y+=stick.y*1.6; } else { x+=self.padX*1.8; y+=self.padY*1.8; }
    var m=Math.sqrt(x*x+y*y)||1;
    st.x=x/m; st.y=y/m; st.zero=(x===0&&y===0);
    st.fire=!!(k['KeyJ']||k['Space']||btn.fire||self.hold.fire);
    st.scan=!!(k['KeyE']||btn.scan||self.hold.scan);
    st.retry=!!(k['KeyR']||btn.retry||self.hold.retry);
    st.retal=!!(k['KeyF']||btn.retal||self.hold.retal);
    return st;
  };
}

/* ---------- 主对象 ---------- */
var G = {
  cfg:CFG, arts:ARTS, builds:BUILDS, cellEnergy:CELL_ENERGY,
  state:'load', acc:0, dmgFlash:0, shake:0, msg:'', msgT:0,
  ach:(localGet('ach')==='1'||localGet('wx_ach')==='1'), code:'', build:null
};

G.boot=function(canvas){
  G.canvas=canvas; G.ctx=canvas.getContext('2d');
  G.input=new Input(canvas);
  G.resize=function(){
    var dpr=Math.min(global.devicePixelRatio||1, 2);
    var r=canvas.getBoundingClientRect();
    canvas.width=Math.max(320,Math.floor(r.width*dpr));
    canvas.height=Math.max(240,Math.floor(r.height*dpr));
    G.w=canvas.width; G.h=canvas.height;
  };
  G.resize();
  global.addEventListener('resize',G.resize);
  global.addEventListener('orientationchange',function(){ setTimeout(G.resize,200); });
  G.lowend=(global.navigator&&navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2)||
           ((global.screen&&screen.width||999)<360);
  G.loadStart=now();
  G.state='load';
  G.last=now();
  requestAnimationFrame(G.frame);
};

G.newRun=function(buildId){
  var b=BUILDS[buildId]||BUILDS.light;
  var p=G.code.split('-');
  G.build=b; G.buildId=buildId;
  G.p={
    x:CFG.WORLD/2, y:CFG.WORLD-260, r:13, spd:196,
    hp:b.hp, hpMax:100,
    energy:b.energy, energyMax:Math.max(100,b.energy),
    load:0, cells:b.cells, bagUsed:0, bagMax:20+b.bagBonus,
    ammo:24, ammoMax:24, reloading:0, fireCd:0, muzzle:0
  };
  G.pistol=true;              // 实弹手枪（常规保底火力）
  G.enemies=[]; G.loot=[]; G.cells=[]; G.bullets=[]; G.fx=[]; G.arts_fx=[];
  G.reveal=0; G.dmgFlash=0; G.shake=0; G.overload=0; G.retalCharge=0;
  G.retalUsed=false; G.castT=0; G.castArt=null; G.dead=false;
  G.killCount=0; G.stripCount=0; G.artUse=0;
  G.time=0; G.msg=''; G.msgT=0;
  G.artCd={}; ARTS.forEach(function(a){ G.artCd[a.id]=0; });
  var i;
  for(i=0;i<26;i++) G.enemies.push(makeEnemy(false));
  for(i=0;i<22;i++) G.loot.push(makeLoot());
  for(i=0;i<4;i++) G.cells.push(makeCell());
  G.extracted=false;
  G.state='play';
};

function makeEnemy(elite){
  var z=Math.random();
  var x,y,edge=Math.floor(Math.random()*4);
  if(edge===0){ x=rnd(0,CFG.WORLD); y=rnd(0,400); }
  else if(edge===1){ x=rnd(0,CFG.WORLD); y=rnd(CFG.WORLD-400,CFG.WORLD); }
  else if(edge===2){ x=rnd(0,400); y=rnd(0,CFG.WORLD); }
  else { x=rnd(CFG.WORLD-400,CFG.WORLD); y=rnd(0,CFG.WORLD); }
  var anom=Math.random()<0.34;
  return { x:x,y:y,r:anom?15:12, hp:anom?70:40, hpMax:anom?70:40,
    spd:anom?52:rnd(46,74), anom:anom, shield:anom, elite:!!elite,
    alert:0, atkCd:0, freeze:0, hitFlash:0 };
}
function makeLoot(){ return { x:rnd(200,CFG.WORLD-200), y:rnd(200,CFG.WORLD-200),
  r:8, v:1+Math.floor(Math.random()*2) }; }
function makeCell(){ return { x:rnd(500,CFG.WORLD-200), y:rnd(200,CFG.WORLD-300), r:10, t:0 }; }

function zoneOf(x,y){
  var d=Math.max(Math.abs(x-CFG.WORLD/2),Math.abs(y-CFG.WORLD/2));
  if(d>CFG.WORLD/2-460) return 0;
  if(d>CFG.WORLD/2-900) return 1;
  return 2;
}
function msg(t,s){ G.msg=s; G.msgT=t; }

/* ---------- 更新 ---------- */
G.update=function(dt){
  var p=G.p, inp=G.input.sample(), i, e, z;
  if(G.castT>0){
    G.castT-=dt;
    if(G.castT<=0){ fireArt(G.castArt); G.castArt=null; }
  }
  if(G.msgT>0) G.msgT-=dt;

  // 负荷自动衰减：站定快、移动减半、跑动/受伤不衰减（纪要 3.1）
  var moving=!inp.zero;
  if(G.overload>0){ G.overload-=dt; if(G.overload<=0) G.overload=0; }
  else if(p.load>0){
    var dec = moving?CFG.LOAD_MOVE:CFG.LOAD_FAST;
    if(inp.fire) dec*=0.6;
    p.load=Math.max(0,p.load-dec*dt);
  }
  // 装填
  if(p.reloading>0){ p.reloading-=dt; if(p.reloading<=0){ p.ammo=p.ammoMax; } }

  // 移动（橙档移速 -10%，红/超载禁冲）
  var spd=p.spd, loadPct=p.load/100;
  if(loadPct>0.7) spd*=0.9;
  var sc=inp.scan?1:0.62;
  var nx=p.x+inp.x*spd*dt*sc, ny=p.y+inp.y*spd*dt*sc;
  nx=clamp(nx,16,CFG.WORLD-16); ny=clamp(ny,16,CFG.WORLD-16);
  if(!(inp.x===0&&inp.y===0)) p.face=Math.atan2(inp.y,inp.x); else p.face=p.face||0;
  p.x=nx; p.y=ny; p.moving=moving;

  // 扫描
  if(inp.scan){ G.reveal=CFG.REVEAL_TIME; }
  if(G.reveal>0) G.reveal-=dt;

  // 反噬蓄力（长按 F 1.5s）
  if(inp.retal && !G.retalUsed && p.energy>0 && G.overload<=0){
    G.retalCharge+=dt;
    if(G.retalCharge>=RETAL_TIME){ doRetal(); G.retalCharge=0; }
  } else if(!inp.retal){ G.retalCharge=Math.max(0,G.retalCharge-dt*2); }

  // 术式触发
  for(i=0;i<ARTS.length;i++){
    var a=ARTS[i];
    if(G.artCd[a.id]>0) G.artCd[a.id]-=dt;
    var pressed=false;
    try{ pressed = global.__artKey && global.__artKey===a.id && global.__artConsume(); }catch(err){}
    if(pressed) tryCast(a);
  }

  // 手枪开火
  if(p.fireCd>0) p.fireCd-=dt;
  if(inp.fire && p.fireCd<=0 && p.reloading<=0 && p.ammo>0){
    p.ammo--; p.fireCd=0.14; p.muzzle=0.06;
    G.bullets.push({x:p.x,y:p.y,vx:Math.cos(p.face)*CFG.BULLET_SPD,
      vy:Math.sin(p.face)*CFG.BULLET_SPD,life:CFG.BULLET_LIFE,pierce:0,dmg:CFG.PISTOL_DMG,art:false});
  }
  if(inp.fire && p.ammo<=0 && p.reloading<=0){ p.reloading=1.5; msg(1.2,'换弹中…'); }
  if(p.muzzle>0) p.muzzle-=dt;

  // 子弹
  for(i=G.bullets.length-1;i>=0;i--){
    var b=G.bullets[i]; b.x+=b.vx; b.y+=b.vy; b.life--;
    if(b.x<0||b.y<0||b.x>CFG.WORLD||b.y>CFG.WORLD||b.life<=0){ G.bullets.splice(i,1); continue; }
    for(var j=0;j<G.enemies.length;j++){
      var en=G.enemies[j];
      if(dist(b,en)<en.r+4){
        var dmg=b.dmg;
        if(en.shield && !b.art) dmg*= (1+CFG.ANOM_DMG);   // 有护层实弹 -60%
        en.hp-=dmg; en.hitFlash=0.12;
        G.fx.push({x:b.x,y:b.y,t:0.2,c:b.art?'#ff9d3c':'#ffe9a8',r:6});
        if(en.hp<=0){ killEnemy(en,j); }
        if(!b.pierce) { G.bullets.splice(i,1); break; }
      }
    }
  }

  // 敌人
  var revealAll=G.reveal>0;
  for(i=0;i<G.enemies.length;i++){
    e=G.enemies[i];
    if(e.hitFlash>0) e.hitFlash-=dt;
    if(e.freeze>0){ e.freeze-=dt; continue; }
    var d=dist(e,p);
    if(d<520) e.alert+=dt*1.6; else e.alert=Math.max(0,e.alert-dt);
    if(e.alert>CFG.ALERT_TIME){
      var ang=Math.atan2(p.y-e.y,p.x-e.x);
      e.x+=Math.cos(ang)*e.spd*dt*0.55; e.y+=Math.sin(ang)*e.spd*dt*0.55;
      if(d<230){ e.atkCd-=dt; if(e.atkCd<=0){ e.atkCd=1.5;
        p.hp-=CFG.ENEMY_DMG; G.dmgFlash=0.35; G.shake=0.3;
        if(p.load<100) p.load=Math.min(100,p.load+4);   // 受伤不衰减且加压
        if(p.hp<=0){ return die('你被'+(e.anom?'污染异常体':'敌方观测员')+'击倒'); } } }
      else e.atkCd=0.6;
    }
  }

  // 战利品
  for(i=G.loot.length-1;i>=0;i--){
    var l=G.loot[i]; l.t+=dt; l.y+=Math.sin(l.t*2)*0.3;
    if(dist(l,p)<p.r+14){
      if(p.bagUsed+l.v<=p.bagMax){ p.bagUsed+=l.v; G.loot.splice(i,1); msg(1.0,'收入背包 '+p.bagUsed+'/'+p.bagMax); }
      else msg(1.2,'背包已满——取舍时刻');
    }
  }
  // 充能匣
  for(i=G.cells.length-1;i>=0;i--){
    var c=G.cells[i]; c.t+=dt;
    if(dist(c,p)<p.r+16){
      if(p.cells<CFG.CARRY_MAX){ p.cells++; p.energy=Math.min(p.energyMax,p.energy+CELL_ENERGY);
        G.cells.splice(i,1); msg(1.2,'装填充能匣 +'+CELL_ENERGY+'  ('+p.cells+'/'+CFG.CARRY_MAX+')'); }
      else msg(1.2,'充能匣已达上限 3 个');
    }
  }

  // 特效
  for(i=G.fx.length-1;i>=0;i--){ G.fx[i].t-=dt; if(G.fx[i].t<=0) G.fx.splice(i,1); }
  for(i=G.arts_fx.length-1;i>=0;i--){ var af=G.arts_fx[i]; af.t-=dt;
    af.r+=dt*260; if(af.t<=0) G.arts_fx.splice(i,1); }
  if(G.dmgFlash>0) G.dmgFlash-=dt;
  if(G.shake>0) G.shake-=dt;
  if(G.retalUsed && G.energy<=0.01 && p.hp>0){ /* 空槽锁定 */ }

  // 撤离
  z=zoneOf(p.x,p.y);
  G.zone=z;
  if(z===2 && p.bagUsed>=CFG.LOOT_NEED && dist(p,{x:CFG.WORLD/2,y:CFG.WORLD/2})<CFG.ZONE_LAST){
    return extract();
  }
  G.time+=dt;
};

function tryCast(a){
  var p=G.p;
  if(G.overload>0){ msg(1.2,'神经过载中，禁术式 15 秒'); return; }
  if(G.castT>0) return;
  if(G.artCd[a.id]>0){ msg(1.0,a.name+' 冷却中'); return; }
  if(p.energy<a.energy){ msg(1.2,'装置能量不足——需装填充能匣'); return; }
  if(p.load+a.load>100){ msg(1.4,'身体负荷将超红线，强按会触发神经过载'); return; }
  G.castArt=a; G.castT=a.cast;   // 前摇，期间可被击中
}
function fireArt(a){
  var p=G.p, i, e, d;
  p.energy=Math.max(0,p.energy-a.energy);
  p.load=Math.min(100,p.load+a.load);
  G.artCd[a.id]=a.cd; G.artUse++;
  G.arts_fx.push({x:p.x,y:p.y,r:10,t:0.5,c:a.color});
  G.shake=0.22;
  if(a.dash){
    var tx=p.x+Math.cos(p.face)*a.range, ty=p.y+Math.sin(p.face)*a.range;
    for(i=0;i<24;i++){ var tt=i/23;
      G.fx.push({x:p.x+(tx-p.x)*tt,y:p.y+(ty-p.y)*tt,t:0.25,c:a.color,r:5}); }
    p.x=clamp(tx,16,CFG.WORLD-16); p.y=clamp(ty,16,CFG.WORLD-16);
    msg(1.0,'断层折跃 · 能量 -'+a.energy+' / 负荷 +'+a.load);
  } else if(a.field){
    var n=0;
    for(i=0;i<G.enemies.length;i++){ e=G.enemies[i];
      if(dist(e,p)<a.range){ e.freeze=3.5; n++; e.hitFlash=0.2; } }
    msg(1.4,'静滞场 · 冻结 '+n+' 个目标 · 能量 -'+a.energy+' / 负荷 +'+a.load);
  } else if(a.needTarget){
    var best=null,bd=1e9;
    for(i=0;i<G.enemies.length;i++){ e=G.enemies[i]; d=dist(e,p);
      if(d<a.range&&d<bd&&e.shield){ bd=d; best=e; } }
    if(best){ best.shield=false; best.hp-=6;
      G.fx.push({x:best.x,y:best.y,t:0.4,c:a.color,r:20}); G.stripCount++;
      msg(1.2,'残响护层已剥离——实弹伤害恢复'); }
    else msg(1.2,'范围内无可剥离的污染体');
  }
}
function doRetal(){
  var p=G.p, i, e, d, hit=0;
  var drain=p.energy;                 // 一次性倾泻当前剩余全部能量（纪要 3.1）
  p.energy=0; G.retalUsed=true;
  G.shake=0.6; G.dmgFlash=0.25;
  G.arts_fx.push({x:p.x,y:p.y,r:20,t:0.7,c:'#ff5a3c'});
  for(i=G.enemies.length-1;i>=0;i--){ e=G.enemies[i]; d=dist(e,p);
    if(d<210){ hit++; e.shield=false; e.hp-=90+drain*1.2;
      G.fx.push({x:e.x,y:e.y,t:0.4,c:'#ff9d3c',r:18});
      if(e.hp<=0) killEnemy(e,i); } }
  msg(2.2,'观测反噬 · 倾泻 '+Math.round(drain)+' 能量 · 本局术式锁死');
  if(hit===0) msg(2.2,'观测反噬落空 · 能量已清空');
}
function killEnemy(e,idx){
  G.enemies.splice(idx,1); G.killCount++;
  G.fx.push({x:e.x,y:e.y,t:0.35,c:e.anom?'#c77dff':'#ffd166',r:16});
  if(e.elite){ var c=makeCell(); c.x=e.x; c.y=e.y; G.cells.push(c); }
  else if(Math.random()<0.55){ var l=makeLoot(); l.x=e.x; l.y=e.y; G.loot.push(l); }
  if(G.enemies.length<18) G.enemies.push(makeEnemy(Math.random()<0.08));
}
function die(reason){
  G.dead=true; G.state='death'; G.deathReason=reason||'阵亡';
  G.deathAt=now();
  var first = !G.ach;
  if(first){ G.ach=true; ls('ach','1'); }
  G.firstAch=first;
  try{ if(global.__onDeath) global.__onDeath(G); }catch(e){}
}
function extract(){
  G.extracted=true; G.state='extract'; G.extractAt=now();
  try{ if(global.__onExtract) global.__onExtract(G); }catch(e){}
}

/* ---------- 渲染 ---------- */
G.draw=function(){
  var c=G.ctx, W=G.w, H=G.h, p=G.p, i, e;
  c.setTransform(1,0,0,1,0,0);
  c.fillStyle='#0a0d0c'; c.fillRect(0,0,W,H);
  if(!p) return;
  var shx=0,shy=0;
  if(G.shake>0){ shx=rnd(-6,6); shy=rnd(-6,6); }
  var camx=p.x-W/2+shx, camy=p.y-H/2+shy;
  camx=clamp(camx,0,CFG.WORLD-W); camy=clamp(camy,0,CFG.WORLD-H);
  function tx(x){ return x-camx; } function ty(y){ return y-camy; }

  // 地面 + 三区
  c.fillStyle='#131a18'; c.fillRect(0,0,W,H);
  c.fillStyle='#2a1512'; c.fillRect(tx(0),ty(0),CFG.WORLD,CFG.WORLD/3);
  c.fillStyle='#20221a'; c.fillRect(tx(0),ty(CFG.WORLD/3),CFG.WORLD,CFG.WORLD/3);
  c.fillStyle='#12211f'; c.fillRect(tx(0),ty(CFG.WORLD*2/3),CFG.WORLD,CFG.WORLD/3);
  // 格网
  c.strokeStyle='rgba(255,255,255,0.045)'; c.lineWidth=1;
  for(i=0;i<=CFG.WORLD;i+=130){ c.beginPath(); c.moveTo(tx(i),ty(0)); c.lineTo(tx(i),ty(CFG.WORLD)); c.stroke();
    c.beginPath(); c.moveTo(tx(0),ty(i)); c.lineTo(tx(CFG.WORLD),ty(i)); c.stroke(); }
  // 撤离点
  var ex=tx(CFG.WORLD/2), ey=ty(CFG.WORLD/2), pulse=2+Math.sin(now()/220)*2;
  c.strokeStyle='#5cf2b0'; c.lineWidth=2;
  c.beginPath(); c.arc(ex,ey,CFG.ZONE_LAST+pulse*6,0,6.3); c.stroke();
  c.beginPath(); c.arc(ex,ey,8,0,6.3); c.stroke();
  c.fillStyle='rgba(92,242,176,.10)'; c.beginPath(); c.arc(ex,ey,CFG.ZONE_LAST,0,6.3); c.fill();
  c.fillStyle='#5cf2b0'; c.font='11px monospace'; c.textAlign='center';
  c.fillText('撤离点 · 需 '+CFG.LOOT_NEED+' 份战利品',ex,ey-18);

  // 残响富集点
  for(i=0;i<G.cells.length;i++){ var cl=G.cells[i], cx=tx(cl.x), cy=ty(cl.y);
    c.fillStyle='#b07dff'; c.globalAlpha=0.5+Math.sin(cl.t*4)*0.3;
    c.beginPath(); c.arc(cx,cy,10,0,6.3); c.fill(); c.globalAlpha=1;
    c.strokeStyle='#d9b8ff'; c.beginPath(); c.arc(cx,cy,15,0,6.3); c.stroke();
    c.fillStyle='#e8d4ff'; c.font='10px monospace'; c.fillText('充能匣',cx,cy-16); }

  // 战利品
  for(i=0;i<G.loot.length;i++){ var l=G.loot[i], lx=tx(l.x), ly=ty(l.y);
    c.fillStyle='#ffd166'; c.fillRect(lx-5,ly-5+Math.sin(l.t*3)*3,10,10); }

  // 敌人
  var rev=G.reveal>0;
  for(i=0;i<G.enemies.length;i++){
    e=G.enemies[i]; var x=tx(e.x), y=ty(e.y);
    var vis=rev||e.alert>0.2||dist(e,p)<260;
    if(!vis) continue;
    if(e.shield){ c.strokeStyle='rgba(199,125,255,.85)'; c.lineWidth=2;
      c.beginPath(); c.arc(x,y,e.r+7,0,6.3); c.stroke(); }
    c.fillStyle=e.hitFlash>0?'#ffffff':(e.anom?'#8f6fd6':(e.elite?'#e0a04a':'#c05a4a'));
    c.beginPath(); c.arc(x,y,e.r,0,6.3); c.fill();
    if(e.freeze>0){ c.strokeStyle='#7fd4ff'; c.lineWidth=2;
      c.beginPath(); c.arc(x,y,e.r+4,0,6.3); c.stroke(); }
    if(rev||e.alert>0.2){
      c.fillStyle='#ff8a7a'; c.fillRect(x-12,y-e.r-12,24,3);
      c.fillStyle='#8fefb0'; c.fillRect(x-12,y-e.r-12,24*(e.hp/e.hpMax),3); }
  }

  // 特效
  for(i=0;i<G.fx.length;i++){ var f=G.fx[i];
    c.globalAlpha=Math.max(0,f.t*3); c.fillStyle=f.c;
    c.beginPath(); c.arc(tx(f.x),ty(f.y),f.r,0,6.3); c.fill(); c.globalAlpha=1; }
  for(i=0;i<G.arts_fx.length;i++){ var af=G.arts_fx[i];
    c.globalAlpha=Math.max(0,af.t*1.6); c.strokeStyle=af.c; c.lineWidth=3;
    c.beginPath(); c.arc(tx(af.x),ty(af.y),af.r,0,6.3); c.stroke(); c.globalAlpha=1; }
  for(i=0;i<G.bullets.length;i++){ var b=G.bullets[i];
    c.fillStyle=b.art?'#ff9d3c':'#ffe9a8';
    c.beginPath(); c.arc(tx(b.x),ty(b.y),b.art?5:3,0,6.3); c.fill(); }

  // 玩家
  var px=tx(p.x), py=ty(p.y);
  c.fillStyle='#3d7d6a'; c.beginPath(); c.arc(px,py,p.r,0,6.3); c.fill();
  c.strokeStyle='#8fe0c8'; c.lineWidth=2; c.beginPath(); c.arc(px,py,p.r+3,0,6.3); c.stroke();
  c.strokeStyle='#cfe'; c.beginPath(); c.moveTo(px,py);
  c.lineTo(px+Math.cos(p.face)*26,py+Math.sin(p.face)*26); c.stroke();
  if(p.muzzle>0){ c.fillStyle='#fff3b0'; c.beginPath();
    c.arc(px+Math.cos(p.face)*28,py+Math.sin(p.face)*28,8,0,6.3); c.fill(); }
  if(G.retalCharge>0){ var rt=G.retalCharge/RETAL_TIME;
    c.strokeStyle='#ff5a3c'; c.lineWidth=3;
    c.beginPath(); c.arc(px,py,26,-1.57,-1.57+6.28*rt); c.stroke(); }

  // 扫描揭示圈
  if(rev){ c.strokeStyle='rgba(127,212,255,.35)'; c.lineWidth=2;
    c.beginPath(); c.arc(px,py,520,0,6.3); c.stroke(); }

  drawHUD(c,W,H,p);
};

function drawHUD(c,W,H,p){
  c.fillStyle='rgba(8,12,11,.82)'; c.fillRect(0,0,W,74);
  c.fillStyle='#8fe0c8'; c.font='12px monospace'; c.textAlign='left';
  c.fillText('档案 '+esc(G.code),12,20);
  c.fillStyle='#7d8b88'; c.fillText('配装：'+G.build.name+'  |  击杀 '+G.killCount+
    '  |  剥层 '+G.stripCount+'  |  术式 '+G.artUse,12,40);
  var zt=['绿区 · 低风险','黄区 · 合约主战场','红区 · 棱镜断层（术式满功率）'][G.zone||0];
  c.fillStyle=['#7fd4a0','#ffd166','#ff7a6b'][G.zone||0]; c.fillText(zt,12,60);

  // 生命
  bar(c,12,H-30,150,10,p.hp/p.hpMax,'#ff5a5a','HP '+Math.round(p.hp));
  // 能量槽（预算型）
  bar(c,12,H-54,150,12,p.energy/p.energyMax,'#7fd4ff',
      '能量 '+Math.round(p.energy)+'/'+Math.round(p.energyMax)+
      (G.retalUsed?' · 反噬已用·空槽锁定':''));
  // 身体负荷（风险型，四档）
  var lp=p.load/100, lc = lp<0.4?'#5cf2b0':lp<0.7?'#ffd166':lp<0.9?'#ff9d3c':'#ff3b30';
  bar(c,12,H-78,150,10,lp,lc,'身体负荷 '+Math.round(p.load)+'%'+
      (G.overload>0?' · 神经过载 '+Math.ceil(G.overload)+'s':''));
  if(lp>=0.9) { c.fillStyle='rgba(255,59,48,.10)'; c.fillRect(0,0,W,H); }

  // 右：背包 / 匣 / 弹药
  c.textAlign='right'; c.font='12px monospace';
  c.fillStyle='#ffd166'; c.fillText('战利品 '+p.bagUsed+' / '+p.bagMax+'   （撤离需 '+CFG.LOOT_NEED+'）',W-12,H-24);
  c.fillStyle='#b07dff'; c.fillText('充能匣 '+p.cells+' / '+CFG.CARRY_MAX+
      '   （背包 '+p.bagUsed+'/'+p.bagMax+'，匣占格）',W-12,H-44);
  c.fillStyle=p.reloading>0?'#ff9d3c':'#e8e2c8';
  c.fillText(p.reloading>0?'换弹…':('实弹手枪 '+p.ammo+' / '+p.ammoMax),W-12,H-64);

  // 术式条
  var bw=Math.min(180,(W-40)/3), bx=W-12-bw*3-8, by=H-118;
  for(var i=0;i<ARTS.length;i++){ var a=ARTS[i], x=bx+i*(bw+4);
    var ready = p.energy>=a.energy && p.load+a.load<=100 && G.artCd[a.id]<=0 && G.overload<=0;
    c.fillStyle=ready?'rgba(20,30,28,.92)':'rgba(30,20,20,.9)';
    c.fillRect(x,by,bw,40);
    c.strokeStyle=ready?a.color:'#4a3a38'; c.lineWidth=1; c.strokeRect(x,by,bw,40);
    c.fillStyle=ready?a.color:'#7a6a68'; c.font='11px monospace'; c.textAlign='left';
    c.fillText(a.key+' '+a.name,x+6,by+15);
    c.fillStyle='#8a9a96'; c.fillText('能'+a.energy+' 荷'+a.load+(G.artCd[a.id]>0?' CD'+G.artCd[a.id].toFixed(1):''),x+6,by+30);
  }
  c.textAlign='left';
  if(G.msgT>0){ c.globalAlpha=Math.min(1,G.msgT); c.fillStyle='#0a0d0c';
    c.fillRect(W/2-190,80,380,26); c.fillStyle='#8fe0c8'; c.textAlign='center';
    c.font='13px monospace'; c.fillText(G.msg,W/2,97); c.globalAlpha=1; c.textAlign='left'; }
  if(G.dmgFlash>0){ c.fillStyle='rgba(255,40,30,'+(G.dmgFlash*0.5)+')'; c.fillRect(0,0,W,H); }
}
function bar(c,x,y,w,h,r,col,txt){
  c.fillStyle='rgba(0,0,0,.6)'; c.fillRect(x,y,w,h);
  c.fillStyle=col; c.fillRect(x,y,w*clamp(r,0,1),h);
  c.strokeStyle='rgba(255,255,255,.2)'; c.strokeRect(x,y,w,h);
  c.fillStyle='#fff'; c.font='10px monospace'; c.textAlign='left';
  c.fillText(txt,x+4,y-3);
}

/* ---------- 主循环 ---------- */
G.frame=function(t){
  var dt=Math.min(0.05,(t-G.last)/1000||0.016); G.last=t;
  if(G.state==='load'||G.state==='ready'){
    G.acc+=dt; G.drawIdle();
    if(G.state==='load'&&G.acc>2.4){ try{ if(global.__onReady) global.__onReady(G); }catch(e){} G.state='ready'; }
  } else if(false){
    if(G.acc>2.4){ try{ if(global.__onReady) global.__onReady(G); }catch(e){} G.state='ready'; }
  } else if(G.state==='play'){ G.update(dt); G.draw(); }
  else if(G.state==='death'||G.state==='extract'){ G.draw(); }
  requestAnimationFrame(G.frame);
};

G.drawIdle=function(){
  var c=G.ctx,W=G.w,H=G.h,t=G.acc;
  if(!W||!H) return;
  c.fillStyle='#070a09'; c.fillRect(0,0,W,H);
  var i;
  for(i=0;i<70;i++){
    var y=(i*37)%H, x=((i*91+t*40*(i%3+1))%(W+200))-100;
    c.fillStyle=i%4===0?'rgba(176,125,255,.5)':i%4===1?'rgba(255,209,102,.4)':'rgba(95,180,150,.35)';
    c.fillRect(x,y,3,12);
  }
  var gx=W*0.5, gy=H*0.55;
  var rg=c.createRadialGradient(gx,gy,10,gx,gy,Math.max(W,H)*0.6);
  rg.addColorStop(0,'rgba(92,242,176,.16)'); rg.addColorStop(1,'rgba(7,10,9,0)');
  c.fillStyle=rg; c.fillRect(0,0,W,H);
  c.textAlign='center'; c.fillStyle='rgba(143,224,200,.85)';
  c.font='bold '+Math.max(22,Math.floor(W*0.045))+'px monospace';
  c.fillText('危 行 合 约',gx,gy-10);
  c.fillStyle='rgba(120,140,135,.75)'; c.font=Math.max(11,Math.floor(W*0.016))+'px monospace';
  c.fillText('OBSERVATION CONTRACT  ·  EDEN',gx,gy+Math.max(20,W*0.035));
};
G.tryCast=tryCast;
global.WXGame=G;
})(window);
