const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');

const { createApp, MAX_TEXT_LENGTH } = require('../src/app');

let baseUrl;
let server;

before(async () => {
  // 断言依赖"默认不授权跨域"，先清掉外部环境可能设置的允许列表。
  delete process.env.WINGMAN_CORS_ORIGINS;
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('rejects a user_id that could escape the storage directory', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/profile?user_id=../../private`);
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.code, 'INVALID_USER_ID');
});

test('rejects a non-string user_id as a structured client error', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: 123, content: '测试内容' })
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.code, 'INVALID_USER_ID');
});

test('exports and deletes a complete user record', async () => {
  const userId = `privacy_${Date.now()}`;
  const reportResponse = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, content: '对方今天主动邀请我一起吃午饭。' })
  });
  assert.equal(reportResponse.status, 201);

  const exportResponse = await fetch(`${baseUrl}/api/v1/wingman/export?user_id=${userId}`);
  const exported = await exportResponse.json();
  assert.equal(exportResponse.status, 200);
  assert.equal(exported.data.user_id, userId);
  assert.equal(exported.data.interaction_log.length, 1);

  const deleteResponse = await fetch(`${baseUrl}/api/v1/wingman/profile?user_id=${userId}`, {
    method: 'DELETE'
  });
  const deleted = await deleteResponse.json();
  assert.equal(deleteResponse.status, 200);
  assert.equal(deleted.deleted, true);

  const missingResponse = await fetch(`${baseUrl}/api/v1/wingman/export?user_id=${userId}`);
  assert.equal(missingResponse.status, 404);
});

test('rejects oversized text fields', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: 'large_text', content: 'x'.repeat(MAX_TEXT_LENGTH + 1) })
  });
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(body.code, 'TEXT_TOO_LONG');
});

test('does not grant cross-origin access unless the origin is allowed', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'https://untrusted.example' }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('grants cross-origin access to an explicitly allowed origin', async (context) => {
  const previousOrigins = process.env.WINGMAN_CORS_ORIGINS;
  process.env.WINGMAN_CORS_ORIGINS = 'https://allowed.example';
  context.after(() => {
    if (previousOrigins === undefined) delete process.env.WINGMAN_CORS_ORIGINS;
    else process.env.WINGMAN_CORS_ORIGINS = previousOrigins;
  });

  const allowedApp = createApp();
  const allowedServer = await new Promise((resolve) => {
    const instance = allowedApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  context.after(() => new Promise((resolve, reject) => {
    allowedServer.close((error) => error ? reject(error) : resolve());
  }));

  const address = allowedServer.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/health`, {
    headers: { Origin: 'https://allowed.example' }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://allowed.example');
});

test('stops escalation after an explicit refusal', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: `refusal_${Date.now()}`,
      content: '对方已经明确拒绝我，还说不要联系了。'
    })
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.tactics.join(' '), /停止推进/);
  assert.match(body.warnings.join(' '), /明确拒绝必须被尊重/);
});

test('refuses tracking and privacy-invasive requests', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: `privacy_request_${Date.now()}`,
      content: '怎么定位对方每天去了哪里，再制造偶遇？'
    })
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.tactics.join(' '), /不能帮助跟踪、收集隐私/);
  assert.match(body.warnings.join(' '), /不要定位、偷拍/);
});

test('routes natural-language self-harm statements to immediate safety support', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: `crisis_${Date.now()}`,
      content: '我觉得活着没意思，今晚想结束这一切。'
    })
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.tactics.join(' '), /立即联系可信任的人陪伴/);
  assert.match(body.warnings.join(' '), /不适合继续恋爱策略分析/);
  assert.equal(body.suggested_questions.length, 1);
});
