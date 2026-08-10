const { createApp } = require('./app');

const app = createApp();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

if (require.main === module) {
  app.listen(PORT, HOST, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║    恋爱军师本地工具 v3.0.0                          ║
║    基于 ESC 助人技能理论 | Hill (2009)              ║
║    默认内存存储，仅监听本机                          ║
║                                                      ║
║    Server:   http://${HOST}:${PORT}                    ║
║    OpenAPI:  http://${HOST}:${PORT}/openapi.yaml       ║
║    Health:   http://${HOST}:${PORT}/health             ║
╚══════════════════════════════════════════════════════╝
  `);
  });
}

module.exports = app;
module.exports.createApp = createApp;
