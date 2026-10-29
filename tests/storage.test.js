const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { createStorage } = require('../src/services/storage');

test('memory storage is the default and supports deletion', () => {
  const storage = createStorage();
  const user = storage.getUser('memory_user');

  user.user_profile.name = '临时用户';
  storage.saveUser('memory_user', user);

  assert.equal(storage.mode, 'memory');
  assert.equal(storage.exportUser('memory_user').user_profile.name, '临时用户');
  assert.equal(storage.deleteUser('memory_user'), true);
  assert.equal(storage.exportUser('memory_user'), null);
});

test('separate memory storage instances do not retain prior data', () => {
  const firstProcess = createStorage({ mode: 'memory' });
  firstProcess.getUser('restart_user');

  const restartedProcess = createStorage({ mode: 'memory' });
  assert.equal(restartedProcess.exportUser('restart_user'), null);
});

test('file storage requires an explicit data directory', () => {
  assert.throws(
    () => createStorage({ mode: 'file' }),
    /WINGMAN_DATA_DIR is required/
  );
});

test('file storage reads an existing compatible JSON profile', (context) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-storage-'));
  context.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const legacy = {
    user_id: 'legacy_user',
    profile_id: 'legacy-profile',
    user_profile: { name: '兼容用户' },
    target_profile: {},
    interaction_log: [],
    strategy_sessions: []
  };
  fs.writeFileSync(path.join(dataDir, 'legacy_user.json'), JSON.stringify(legacy), 'utf8');

  const storage = createStorage({ mode: 'file', dataDir });
  assert.equal(storage.mode, 'file');
  assert.deepEqual(storage.exportUser('legacy_user'), legacy);
});

test('legacy profiles are normalized in memory without rewriting the file on read', (context) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-storage-'));
  context.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const legacy = { user_id: 'legacy_user', target_profile: {}, interaction_log: [] };
  fs.writeFileSync(path.join(dataDir, 'legacy_user.json'), JSON.stringify(legacy), 'utf8');

  const storage = createStorage({ mode: 'file', dataDir });
  const user = storage.getUser('legacy_user');

  assert.ok(user.target_profile.personality_clues.big_five.openness);
  assert.ok(user.probing_state);
  assert.equal(user.target_profile.ipc_style.octant, 'neutral');

  const onDisk = JSON.parse(fs.readFileSync(path.join(dataDir, 'legacy_user.json'), 'utf8'));
  assert.deepEqual(onDisk, legacy, '读取不应改写磁盘文件');
});

test('corrupt profile files are quarantined instead of crashing', (context) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-storage-'));
  context.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  fs.writeFileSync(path.join(dataDir, 'broken.json'), '{not-json', 'utf8');

  const storage = createStorage({ mode: 'file', dataDir });
  assert.equal(storage.exportUser('broken'), null);

  const quarantined = fs.readdirSync(dataDir).filter((name) => name.startsWith('broken.json.corrupt-'));
  assert.equal(quarantined.length, 1);
});

test('file writes are atomic and leave no temporary files', (context) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-storage-'));
  context.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const storage = createStorage({ mode: 'file', dataDir });
  storage.getUser('atomic_user');
  storage.saveUser('atomic_user', storage.getUser('atomic_user'));

  const leftovers = fs.readdirSync(dataDir).filter((name) => name.endsWith('.tmp'));
  assert.deepEqual(leftovers, []);
});

test('null 占位字段不会覆盖已存储的值', () => {
  const storage = createStorage({ mode: 'memory' });
  const user = storage.getUser('null_placeholder');
  user.probing_state.current_dimension = 'openness';
  user.target_profile.conflict_patterns.cascade_stage = 'contempt';
  storage.saveUser('null_placeholder', user);

  const reread = storage.getUser('null_placeholder');
  assert.equal(reread.probing_state.current_dimension, 'openness');
  assert.equal(reread.target_profile.conflict_patterns.cascade_stage, 'contempt');
});

test('interaction log is capped to keep profile files bounded', () => {
  const storage = createStorage({ mode: 'memory' });
  for (let index = 0; index < 505; index += 1) {
    storage.addInteraction('cap_user', { category: 'report', content: `第 ${index} 条` });
  }

  const user = storage.getUser('cap_user');
  assert.equal(user.interaction_log.length, 500);
  assert.equal(user.interaction_log[0].content, '第 5 条');
  assert.equal(user.interaction_log[499].content, '第 504 条');
});

test('reads without create return null and do not persist a profile', (context) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wingman-storage-'));
  context.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const storage = createStorage({ mode: 'file', dataDir });
  assert.equal(storage.getUser('peek_user', { create: false }), null);
  assert.equal(fs.existsSync(path.join(dataDir, 'peek_user.json')), false);
});
