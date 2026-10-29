const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');

// 必须在 require app 之前设置：storage 在模块加载时读取环境变量。
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-legacy-'));
process.env.WINGMAN_STORAGE = 'file';
process.env.WINGMAN_DATA_DIR = dataDir;

const legacyProfile = {
  user_id: 'legacy_user',
  profile_id: 'legacy-profile',
  created_at: '2025-01-01T00:00:00.000Z',
  updated_at: '2025-01-01T00:00:00.000Z',
  user_profile: { name: '旧用户', dating_history: { strengths: ['真诚'] } },
  target_profile: {},
  interaction_log: [],
  strategy_sessions: []
};
fs.writeFileSync(
  path.join(dataDir, 'legacy_user.json'),
  JSON.stringify(legacyProfile, null, 2),
  'utf8'
);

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
  if (server) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function request(method, urlPath, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${baseUrl}${urlPath}`, options);
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: response.status, body: json };
}

test('旧版画像可以读取完整 profile，不会 500', async () => {
  const { status, body } = await request('GET', '/api/v1/wingman/profile?user_id=legacy_user');
  assert.equal(status, 200);
  assert.equal(body.user_profile.name, '旧用户');
  assert.equal(Object.keys(body.target_profile.personality_clues).length, 5);
  assert.deepEqual(body.target_profile.interests, []);
});

test('旧版画像可以追加观察并落盘为当前结构', async () => {
  const observed = await request('POST', '/api/v1/wingman/observe', {
    user_id: 'legacy_user',
    content: '对方喜欢尝试新开的餐厅，做事很有计划。'
  });
  assert.equal(observed.status, 201);

  const exported = await request('GET', '/api/v1/wingman/export?user_id=legacy_user');
  assert.equal(exported.status, 200);
  assert.equal(exported.body.data.user_profile.name, '旧用户');
  assert.ok(exported.body.data.target_profile.personality_clues.big_five.openness);
  assert.equal(exported.body.data.interaction_log.length, 1);
});

test('带大五结构但缺少新模块的旧画像也能读取', async () => {
  const sample = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'fixtures', 'wingman-sample.json'), 'utf8')
  );
  sample.user_id = 'sample_user';
  fs.writeFileSync(
    path.join(dataDir, 'sample_user.json'),
    JSON.stringify(sample, null, 2),
    'utf8'
  );

  const profile = await request('GET', '/api/v1/wingman/profile?user_id=sample_user');
  assert.equal(profile.status, 200);
  assert.ok(profile.body.target_profile.personality_clues.openness);

  const probeStatus = await request('POST', '/api/v1/wingman/probe/status', {
    user_id: 'sample_user'
  });
  assert.equal(probeStatus.status, 200);
  assert.equal(probeStatus.body.probing_active, false);
});

test('旧版画像可以走汇报、追问状态与删除流程', async () => {
  const reported = await request('POST', '/api/v1/wingman/report', {
    user_id: 'legacy_user',
    content: '对方最近回消息很冷淡，我有点焦虑。'
  });
  assert.equal(reported.status, 201);
  assert.ok(reported.body.stage);

  const probeStatus = await request('POST', '/api/v1/wingman/probe/status', {
    user_id: 'legacy_user'
  });
  assert.equal(probeStatus.status, 200);

  const deleted = await request('DELETE', '/api/v1/wingman/profile?user_id=legacy_user');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.deleted, true);

  const gone = await request('GET', '/api/v1/wingman/export?user_id=legacy_user');
  assert.equal(gone.status, 404);
});
