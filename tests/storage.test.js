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
