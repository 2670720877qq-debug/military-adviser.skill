const express = require('express');
const cors = require('cors');
const path = require('path');
const wingmanRoutes = require('./routes/wingman');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/v1/wingman', wingmanRoutes);

app.get('/openapi.yaml', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'openapi.yaml'));
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'wingman-military-adviser',
    version: '1.0.0',
    description: '恋爱军师（僚机）SKILL — 基于 ESC 助人技能理论的 AI 恋爱顾问'
  });
});

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: `路由 ${req.method} ${req.path} 不存在`
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║    🎖️  恋爱军师（僚机）SKILL v1.0.0              ║
║    基于 ESC 助人技能理论 | Hill (2009)              ║
║    知彼知己，百战不殆                                ║
║                                                      ║
║    Server:   http://localhost:${PORT}                    ║
║    OpenAPI:  http://localhost:${PORT}/openapi.yaml          ║
║    Health:   http://localhost:${PORT}/health               ║
╚══════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
