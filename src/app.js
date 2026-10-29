const cors = require('cors');
const express = require('express');
const path = require('path');

const wingmanRoutes = require('./routes/wingman');

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_TEXT_LENGTH = 10000;

const STRING_FIELDS = [
  'content',
  'query',
  'scenario',
  'answer',
  'draft_message',
  'context',
  'constraints',
  'occasion',
  'category',
  'keyword'
];
const ARRAY_FIELDS = ['tags'];
const OBJECT_FIELDS = ['updates', 'preferences', 'basic_info'];

function configuredOrigins() {
  return (process.env.WINGMAN_CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readField(req, name) {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, name)) {
    return { present: true, value: req.body[name] };
  }
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, name)) {
    return { present: true, value: req.query[name] };
  }
  return { present: false, value: undefined };
}

function fieldTypeError(res, field, expected) {
  return res.status(400).json({
    status: 'error',
    code: 'INVALID_FIELD_TYPE',
    message: `${field} 必须是${expected}`
  });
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

  for (const field of STRING_FIELDS) {
    const { present, value } = readField(req, field);
    if (present && typeof value !== 'string') {
      return fieldTypeError(res, field, '字符串');
    }
  }

  for (const field of ARRAY_FIELDS) {
    const { present, value } = readField(req, field);
    if (present && !Array.isArray(value)) {
      return fieldTypeError(res, field, '数组');
    }
  }

  for (const field of OBJECT_FIELDS) {
    const { present, value } = readField(req, field);
    if (present && !isPlainObject(value)) {
      return fieldTypeError(res, field, '对象');
    }
  }

  const updates = readField(req, 'updates');
  if (updates.present) {
    const nested = updates.value;
    if (nested.name !== undefined && typeof nested.name !== 'string') {
      return fieldTypeError(res, 'updates.name', '字符串');
    }
    if (nested.basic_info !== undefined && !isPlainObject(nested.basic_info)) {
      return fieldTypeError(res, 'updates.basic_info', '对象');
    }
    if (nested.preferences !== undefined && !isPlainObject(nested.preferences)) {
      return fieldTypeError(res, 'updates.preferences', '对象');
    }
    if (
      nested.interests !== undefined &&
      !Array.isArray(nested.interests) &&
      typeof nested.interests !== 'string'
    ) {
      return fieldTypeError(res, 'updates.interests', '数组或字符串');
    }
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

  // express 4 在无请求体时不会初始化 req.body，统一成对象，避免路由解构抛错。
  app.use((req, res, next) => {
    if (!req.body) req.body = {};
    next();
  });

  app.use('/api/v1/wingman', validateWingmanInput, wingmanRoutes);

  app.get('/openapi.yaml', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'openapi.yaml'));
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'wingman-military-adviser',
      version: '3.0.1',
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
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_JSON',
        message: '请求体不是合法的 JSON'
      });
    }
    if (err?.type === 'charset.unsupported' || err?.type === 'encoding.unsupported') {
      return res.status(415).json({
        status: 'error',
        code: 'UNSUPPORTED_ENCODING',
        message: '不支持请求体使用的字符集或编码'
      });
    }

    console.error('Unhandled error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: '服务器内部错误' });
  });

  return app;
}

module.exports = { createApp, MAX_TEXT_LENGTH, USER_ID_PATTERN };
