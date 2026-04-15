const fs = require('fs');
const path = require('path');

const electronDistPath = path.join(__dirname, 'node_modules', 'electron', 'dist');
const electronExePath = path.join(electronDistPath, 'electron.exe');

console.log('检查 Electron 安装状态...\n');

if (fs.existsSync(electronExePath)) {
  console.log('✓ Electron 已正确安装');
  console.log('  路径:', electronExePath);
} else {
  console.log('✗ Electron 未正确安装');
  console.log('  期望路径:', electronExePath);
  console.log('\n由于网络限制，Electron 二进制文件下载失败。');
  console.log('您可以手动下载 Electron 27.0.0 并解压到上述路径。');
  console.log('\n下载地址:');
  console.log('https://npmmirror.com/mirrors/electron/v27.0.0/electron-v27.0.0-win32-x64.zip');
}

console.log('\n项目构建状态:');
const bundlePath = path.join(__dirname, 'renderer', 'bundle.js');
if (fs.existsSync(bundlePath)) {
  console.log('✓ 渲染进程已构建');
} else {
  console.log('✗ 渲染进程未构建，请运行: npm run build:renderer');
}
