const { spawn } = require('child_process');
const path = require('path');

console.log('启动开发服务器...\n');

const server = spawn('node', ['server/index.js'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    shell: true
});

const vite = spawn('npx', ['vite', '--config', 'vite.config.js'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    shell: true
});

server.on('close', (code) => {
    console.log('后端服务器退出，关闭前端...');
    vite.kill();
    process.exit(code);
});

vite.on('close', (code) => {
    console.log('前端服务器退出，关闭后端...');
    server.kill();
    process.exit(code);
});

process.on('SIGINT', () => {
    server.kill();
    vite.kill();
    process.exit();
});