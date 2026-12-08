/* PC 端入口：Electron 主进程 + 渲染侧启动 */
(function (global) {
'use strict';
if (global.require && global.process && global.process.type) {
  var { app, BrowserWindow } = require('electron');
  var path = require('path');
  var win;
  app.whenReady().then(function () {
    win = new BrowserWindow({
      width: 1280, height: 800, minWidth: 960, minHeight: 600,
      backgroundColor: '#0a0d0c', autoHideMenuBar: true,
      title: '危行合约 · 原型', show: false
    });
    win.loadFile(path.join(__dirname, 'index.html'));
    win.once('ready-to-show', function () { win.show(); win.focus(); });
    win.on('closed', function () { win = null; });
  });
  app.on('window-all-closed', function () { app.quit(); });
  return;
}
// 浏览器直开（未走 Electron 时同样可玩）
global.addEventListener('load', function () { global.WXUI.initLoading(); });
})(window);
