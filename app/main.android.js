/* 安卓端入口：WebView 内启动 + 全屏/返回键处理 */
(function (global) {
'use strict';
function boot(){ global.WXUI.initLoading(); }
if (document.readyState === 'loading') global.addEventListener('DOMContentLoaded', boot);
else boot();

// 返回键：优先关闭浮层，再退出确认
global.addEventListener('backbutton', function (e) {
  var layer = document.getElementById('layer');
  if (layer && layer.childElementCount) {
    e.preventDefault();
    if (global.confirm && global.confirm('返回将结束本局合约，确定？')) {
      layer.innerHTML = ''; global.WXUI && global.WXUI.briefing();
    }
  }
}, false);
})(window);
