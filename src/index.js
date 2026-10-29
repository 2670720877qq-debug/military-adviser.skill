const { createApp } = require('./app');

const app = createApp();
const DEFAULT_PORT = 3000;
const HOST = process.env.HOST || '127.0.0.1';

function resolvePort(value) {
  if (value === undefined || value === '') return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return port;
}

if (require.main === module) {
  const PORT = resolvePort(process.env.PORT);

  if (PORT === null) {
    console.error(`错误：PORT 必须是 1-65535 的整数，当前值为 "${process.env.PORT}"`);
    process.exitCode = 1;
  } else {
    const server = app.listen(PORT, HOST, () => {
      console.log(`
╔══════════════════════════════════════════════════════╗
║    恋爱军师本地工具 v3.0.1                           ║
║    基于 ESC 助人技能理论 | Hill (2009)               ║
║    默认内存存储，仅监听本机                          ║
║                                                      ║
║    Server:   http://${HOST}:${PORT}                    ║
║    OpenAPI:  http://${HOST}:${PORT}/openapi.yaml       ║
║    Health:   http://${HOST}:${PORT}/health             ║
╚══════════════════════════════════════════════════════╝
  `);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`错误：端口 ${PORT} 已被占用，请设置 PORT 环境变量换一个端口后重试`);
      } else if (error.code === 'EACCES') {
        console.error(`错误：没有权限监听 ${HOST}:${PORT}`);
      } else {
        console.error('服务器启动失败:', error);
      }
      process.exitCode = 1;
    });
  }
}

module.exports = app;
module.exports.createApp = createApp;
