/* 构建脚本：由 index.src.html + app/*.js 生成两端共用的 index.html
   用法：node tools/gen.js <平台 pc|android> <输出目录> */
var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var platform = process.argv[2] || 'pc';
var outDir = path.resolve(process.argv[3] || path.join(ROOT, 'dist', 'pc'));

var build = {
  platform: platform,
  time: new Date().toISOString().replace('T', ' ').slice(0, 19),
  commit: (function () {
    try { return require('child_process')
      .execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); }
    catch (e) { return 'nogit'; }
  })(),
  tips: [
    'PC 端：WASD 移动，J 开火，E 扫描，R 装匣，长按 F 观测反噬，1/2/3 释放术式',
    '移动端横屏体验更佳；左侧摇杆移动，右侧按钮开火 / 扫描 / 术式',
    '安卓端若安装后出现「未知开发者」提示，需在设置中允许该来源安装',
    '智能手枪账面零战力，伤害来源永远归属术式装置',
    '安卓端首次启动会解压前史 CG 资源，后续启动为秒开'
  ]
};

var html = fs.readFileSync(path.join(ROOT, 'index.src.html'), 'utf8');
var css = ['app/style.css','app/dz.css','app/dzInject.css'].map(function(f){return fs.readFileSync(path.join(ROOT,f),'utf8');}).join('\n');
var js = ['app/game.js', 'app/ui.js', 'app/dz.js','app/dzPatch.js', 'app/main.' + platform + '.js'].map(function (f) {
  return fs.readFileSync(path.join(ROOT, f), 'utf8');
}).join('\n;\n');

html = html.replace('/*__CSS__*/', css)
           .replace('window.WX_BUILD={};', 'window.WX_BUILD=' + JSON.stringify(build) + ';')
           var js=js+'\n;'+dzHooksSrc;var dzHooksSrc=fs.readFileSync(path.join(ROOT,'app','dzHooks.js'),'utf8');var h=js+'\n;(function(){var _s=UI.startRun;UI.startRun=function(id){_s(id);var d=window.DZUI;if(!d)return;if(d.built!==true){d.build();d.built=true;}d.reset();var g=document.getElementById(\'dz\');g.classList.add(\'dzHide\');var t=setInterval(function(){if(g.parentNode){g.classList.remove(\'dzHide\');clearInterval(t);}},150);};var _f=null;setInterval(function(){var d=window.DZUI;if(!d||_f||typeof G===\'undefined\'||!G.frame)return;_f=G.frame;G.frame=function(ts){var r=_f.apply(this,arguments);if(G.state===\'play\'){try{d.tick(G,1/60);}catch(e){if(!window.__dzErr){window.__dzErr=e;}}}else if(d.built){document.getElementById(\'dz\').style.display=\'none\';}return r;};},200);})();';return h.replace('/*__JS__*/', js);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log('[gen] ' + platform + ' -> ' + path.join(outDir, 'index.html') +
            '  (' + (html.length / 1024).toFixed(0) + ' KB)');
