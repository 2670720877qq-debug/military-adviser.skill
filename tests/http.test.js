const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');

const { createApp } = require('../src/app');

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const response = await fetch(`${baseUrl}${path}`, options);
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: response.status, body: json };
}

function uniqueId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

test('非法 JSON 返回 400 而不是 500', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/report', '{"user_id":"x",');
  assert.equal(status, 400);
  assert.equal(body.code, 'INVALID_JSON');
});

test('缺少请求体时返回结构化 400', async () => {
  const response = await fetch(`${baseUrl}/api/v1/wingman/report`, { method: 'POST' });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.equal(body.code, 'MISSING_FIELDS');
});

test('非字符串字段返回 400 而不是 500', async () => {
  const cases = [
    ['/api/v1/wingman/report', { user_id: 'field_type', content: 123 }],
    ['/api/v1/wingman/message-tips', { user_id: 'field_type', draft_message: 123 }],
    ['/api/v1/wingman/strategy', { user_id: 'field_type', scenario: 123 }],
    ['/api/v1/wingman/probe/answer', { user_id: 'field_type', answer: 123 }],
    ['/api/v1/wingman/observe', { user_id: 'field_type', content: '正常', tags: 'not-array' }],
    ['/api/v1/wingman/update-target', { user_id: 'field_type', updates: [] }]
  ];

  for (const [path, payload] of cases) {
    const { status, body } = await request('POST', path, payload);
    assert.equal(status, 400, `${path} 应返回 400，实际 ${status}`);
    assert.equal(body.code, 'INVALID_FIELD_TYPE', `${path} 错误码应为 INVALID_FIELD_TYPE`);
  }
});

test('空白 content 返回 400 INVALID_CONTENT', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/report', {
    user_id: uniqueId('blank'),
    content: '   '
  });
  assert.equal(status, 400);
  assert.equal(body.code, 'INVALID_CONTENT');
});

test('history 的 limit 边界：非法值 400，超上限截断', async () => {
  const userId = uniqueId('history');
  await request('POST', '/api/v1/wingman/report', { user_id: userId, content: '对方今天主动约我吃饭。' });

  const invalidText = await request('GET', `/api/v1/wingman/history?user_id=${userId}&limit=abc`);
  assert.equal(invalidText.status, 400);
  assert.equal(invalidText.body.code, 'INVALID_LIMIT');

  const negative = await request('GET', `/api/v1/wingman/history?user_id=${userId}&limit=-2`);
  assert.equal(negative.status, 400);

  const oversized = await request('GET', `/api/v1/wingman/history?user_id=${userId}&limit=500`);
  assert.equal(oversized.status, 200);
  assert.ok(oversized.body.interactions.length <= 100);
});

test('message-tips 能识别全角问号里的多个问题', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/message-tips', {
    user_id: uniqueId('tips'),
    draft_message: '你周末有空吗？要不要一起吃饭？'
  });
  assert.equal(status, 200);
  assert.match(body.draft_advice, /一个问题就够了/);
});

test('trust.overall 返回数字而不是字符串', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/analysis/trust', {
    user_id: uniqueId('trust_api')
  });
  assert.equal(status, 200);
  assert.equal(typeof body.trust.overall, 'number');
});

test('category=observation 会落库，与文档一致', async () => {
  const userId = uniqueId('category');
  const report = await request('POST', '/api/v1/wingman/report', {
    user_id: userId,
    content: '对方今天穿了一件新外套。',
    category: 'observation'
  });
  assert.equal(report.status, 201);

  const exported = await request('GET', `/api/v1/wingman/export?user_id=${userId}`);
  assert.equal(exported.status, 200);
  assert.equal(exported.body.data.interaction_log.length, 1);
  assert.equal(exported.body.data.interaction_log[0].category, 'observation');
});

test('未知 category 返回 400', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/report', {
    user_id: uniqueId('category_bad'),
    content: '测试内容',
    category: 'unknown-category'
  });
  assert.equal(status, 400);
  assert.equal(body.code, 'INVALID_CATEGORY');
});

test('只读的 /profile 不会创建画像记录', async () => {
  const userId = uniqueId('readonly');
  const profile = await request('GET', `/api/v1/wingman/profile?user_id=${userId}`);
  assert.equal(profile.status, 200);

  const exported = await request('GET', `/api/v1/wingman/export?user_id=${userId}`);
  assert.equal(exported.status, 404);
});

test('/observe 写入的信号会进入信号分析', async () => {
  const userId = uniqueId('observe');
  const observed = await request('POST', '/api/v1/wingman/observe', {
    user_id: userId,
    content: '对方已读不回，回复也很冷淡。'
  });
  assert.equal(observed.status, 201);

  const profile = await request('GET', `/api/v1/wingman/profile?user_id=${userId}`);
  assert.equal(profile.status, 200);
  assert.ok(profile.body.signals.negative >= 1);
});

test('/date-plan 校验 occasion 枚举', async () => {
  const { status, body } = await request('POST', '/api/v1/wingman/date-plan', {
    user_id: uniqueId('date'),
    occasion: 'not-an-occasion'
  });
  assert.equal(status, 400);
  assert.equal(body.code, 'INVALID_OCCASION');
});

test('追问状态保留当前维度与问题（存储不吞字段）', async () => {
  const userId = uniqueId('probe_state');
  const started = await request('POST', '/api/v1/wingman/probe/start', { user_id: userId });
  assert.equal(started.status, 200);
  assert.equal(started.body.probing_started, true);

  const status = await request('POST', '/api/v1/wingman/probe/status', { user_id: userId });
  assert.equal(status.status, 200);
  assert.equal(status.body.probing_active, true);
  assert.equal(typeof status.body.current_dimension, 'string');
  assert.ok(status.body.current_dimension.length > 0);
  assert.equal(status.body.last_question, started.body.first_question);
});

test('update-target 接受未知偏好键', async () => {
  const userId = uniqueId('prefs');
  const updated = await request('PUT', '/api/v1/wingman/update-target', {
    user_id: userId,
    updates: { preferences: { pet: ['猫', '狗'] } }
  });
  assert.equal(updated.status, 200);

  const profile = await request('GET', `/api/v1/wingman/profile?user_id=${userId}`);
  assert.deepEqual(profile.body.target_profile.known_preferences.pet, ['猫', '狗']);
});
