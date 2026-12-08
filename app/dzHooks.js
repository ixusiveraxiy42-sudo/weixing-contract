(function(){
var W=window;
function hookUI(){var UI=W.WXUI;if(!UI||UI.__dzHooked)return;UI.__dzHooked=1;
  var _start=UI.startRun;
  UI.startRun=function(id){ _start&&_start.apply(this,arguments); var d=W.DZUI; if(!d)return; d.reset&&d.reset(); d.built=true;
    var g=document.getElementById('dz'); if(g)g.classList.add('dzHide');
    var t=setInterval(function(){ if(g&&g.parentNode){g.classList.remove('dzHide');clearInterval(t);} },150); };
}
function hookFrame(){var d=W.DZUI,G=W.WXGame;if(!d||!G||!G.frame||G.__dzHooked)return;G.__dzHooked=1;
  var _frame=G.frame;
  G.frame=function(ts){var r=_frame.apply(this,arguments);
    if(G.state==='play'){try{d.tick(G,1/60);}catch(e){if(!W.__dzErr){W.__dzErr=e;console.error(e);}}}
    else if(d.built){var g=document.getElementById('dz'); if(g)g.style.display='none';}
    return r;};}
setInterval(function(){hookUI();hookFrame();},150);
hookUI();hookFrame();
})();
