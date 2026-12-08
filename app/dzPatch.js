/* 覆盖 dz.js 中尚未对齐的部分：输入采集 / 开火 / 拾取 / 结算 */
(function(){
var D=window.DZUI; if(!D) return;
function G_(){return window.WXGame;}
/* ---- 每帧输入采集 ---- */
D.tick=function(G,dt){
  var inp=G.input, P=G.p;
  inp.padX=DZU_MX; inp.padY=DZU_MY;
  P.sprint=DZU_MAG>0.92;
  P.spdMul=P.prone?0.35:(P.crouch?0.6:1);
  P.peek=DZU_PEEK;
  if(DZU_HEAL&&!P.reloading&&G.meds>0){G.meds--;DZU_HEAL=false;P.hp=Math.min(P.hpMax,P.hp+35);D.notify('使用急救包 +35');}
  else if(!DZU_HEAL){} 
  if(DZU_THROW&&G.smokeN>0){DZU_THROW=false;G.smokeN--;if(G.smokeAt)G.smokeAt(P.x,P.y);D.notify('投掷烟雾弹');}
  var f=DZ.consumeFire(); inp.fire=f?1:0;
  if(f&&P.fireCd<=0&&!P.reloading){
    if(curAmmo()>0){ fireOnce(); } else { P.reloading=1.5; D.notify('换弹…'); }
  }
  if(DZU_RELOAD&&!P.reloading&&curAmmo()<weapMax()){P.reloading=1.5;D.notify('换弹…');}
  /* HUD */
  var s=document.getElementById('dzHpFill'); if(s)s.style.width=Math.max(0,P.hp/P.hpMax*100)+'%';
  document.getElementById('dzHpTxt').textContent=Math.max(0,Math.ceil(P.hp))+(P.armor?' / '+P.armor:'');
  var T=900-G.raidT; var m=Math.max(0,Math.floor(T/60)),ss=Math.max(0,Math.floor(T%60));
  document.getElementById('dzTime').textContent=m+': '+(ss<10?'0':'')+ss;
  document.getElementById('dzAmmo').textContent=curAmmo()+' / '+weapMax();
  var it=DZU_LOOT; document.getElementById('dzTip').textContent=it?('[拾取] '+ (window.ITEMS&&ITEMS[it.item]?ITEMS[it.item].n:'物资') + (DZU_LOOTD?'  ('+DZU_LOOTD+'m)':'')):'';
  var ex=document.getElementById('dzEx'); if(ex)ex.textContent=G.extractInfo||('撤离 '+(G.extracts?G.extracts.length:3)+' 处');
  if(G.hurtFlash){var h=document.getElementById('dzHit');if(h){h.style.opacity=Math.min(1,G.hurtFlash);}}
};
function curAmmo(){return window.WXGame.p.ammo;}
function weapMax(){return window.WXGame.p.ammoMax||24;}
function fireOnce(){var G=G_();if(G.fireOnce){G.fireOnce();return;}G.p.fireCd=0.14;if(window.fireBullet)fireBullet(G.p,G.p.aim||0);}
/* ---- 开局/重置 ---- */
var _reset=D.reset;
D.reset=function(){ _reset&&_reset(); DZU_MX=0;DZU_MY=0;DZU_MAG=0;DZU_PEEK=0;DZU_HEAL=false;DZU_THROW=false;DZU_RELOAD=false;DZU_LOOT=null; };
D.openBag=function(){}; 
})();
