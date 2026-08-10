const cors = require('cors');
const express = require('express');
const path = require('path');

const wingmanRoutes = require('./routes/wingman');

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_TEXT_LENGTH = 10000;

function configuredOrigins() {
  return (process.env.WINGMAN_CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function containsOversizedText(value) {
  if (typeof value === 'string') return value.length > MAX_TEXT_LENGTH;
  if (Array.isArray(value)) return value.some(containsOversizedText);
  if (value && typeof value === 'object') return Object.values(value).some(containsOversizedText);
  return false;
}

function validateWingmanInput(req, res, next) {
  const userId = req.body?.user_id ?? req.query?.user_id;
  if (userId !== undefined && (typeof userId !== 'string' || !USER_ID_PATTERN.test(userId))) {
    return res.status(400).json({
      status: 'error',
      code: 'INVALID_USER_ID',
      message: 'user_id 只能包含字母、数字、下划线和连字符，长度为 1-64 个字符'
    });
  }
  if (containsOversizedText(req.body) || containsOversizedText(req.query)) {
    return res.status(413).json({
      status: 'error',
      code: 'TEXT_TOO_LONG',
      message: `文本字段不能超过 ${MAX_TEXT_LENGTH} 个字符`
    });
  }
  next();
}

function createApp() {
  const app = express();
  const allowedOrigins = configuredOrigins();

  app.use(cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.includes(origin));
    }
  }));
  app.use(express.json({ limit: '64kb' }));

  app.use('/api/v1/wingman', validateWingmanInput, wingmanRoutes);

  app.get('/openapi.yaml', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'openapi.yaml'));
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'wingman-military-adviser',
      version: '3.0.0',
      storage: process.env.WINGMAN_STORAGE || 'memory',
      description: '恋爱军师 SKILL 的可选本地关系建议工具'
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
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        status: 'error',
        code: 'PAYLOAD_TOO_LARGE',
        message: '请求体不能超过 64 KB'
      });
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: '服务器内部错误' });
  });

  return app;
}

module.exports = { createApp, MAX_TEXT_LENGTH, USER_ID_PATTERN };
