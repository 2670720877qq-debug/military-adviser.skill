const assert = require('node:assert/strict');
const { test } = require('node:test');

const engine = require('../src/services/wingman-engine');
const { createDefaultUser } = require('../src/services/storage');

function trustEvidenceLog(count, content) {
  return Array.from({ length: count }, (_, index) => ({
    id: `synthetic-${index}`,
    content,
    signals: [{ type: 'positive', evidence: content }]
  }));
}

test('信任评估：正向证据不会降低分数，且重复调用结果稳定', () => {
  const target = createDefaultUser('trust_positive').target_profile;
  // 只包含能力维度关键词（“靠谱”同时命中诚信维度，这里刻意避开）。
  const log = trustEvidenceLog(6, '对方夸我能力强、很优秀');

  engine.updateTrustAssessment(target, log);
  const first = { ...target.trust_assessment };

  assert.ok(first.ability >= 0.5, `正向证据后 ability 应 >= 0.5，实际 ${first.ability}`);
  assert.equal(first.benevolence, 0.5, '没有善意证据时不应被一起拉低');
  assert.equal(first.integrity, 0.5, '没有诚信证据时不应被一起拉低');
  assert.equal(first.evidence_count, 6);

  engine.updateTrustAssessment(target, log);
  const second = target.trust_assessment;
  assert.equal(second.ability, first.ability);
  assert.equal(second.benevolence, first.benevolence);
  assert.equal(second.integrity, first.integrity);
  assert.equal(second.confidence, first.confidence);
  assert.equal(second.evidence_count, first.evidence_count);
});

test('信任评估：负向证据降低对应维度，其他维度保持不变', () => {
  const target = createDefaultUser('trust_negative').target_profile;
  engine.updateTrustAssessment(target, trustEvidenceLog(2, '对方很自私，还骗过我'));

  assert.ok(target.trust_assessment.benevolence < 0.5);
  assert.ok(target.trust_assessment.integrity < 0.5);
  assert.equal(target.trust_assessment.ability, 0.5);
});

test('IPC 评分：只更新有信号的维度', () => {
  const profile = createDefaultUser('ipc_user').user_profile;
  engine.updateIPCStyle(profile, [{ content: '他很温柔，笑起来很亲切' }]);

  assert.equal(profile.ipc_style.agency, 0.5);
  assert.ok(profile.ipc_style.communion > 0.5);
  assert.equal(profile.ipc_style.source, 'interaction-report');
});

test('IPC 评分：重复调用不会让分数持续漂移', () => {
  const profile = createDefaultUser('ipc_stable').user_profile;
  const log = [{ content: '我很主动，决定周末安排，还会逗对方笑' }];

  engine.updateIPCStyle(profile, log);
  const first = { ...profile.ipc_style };
  engine.updateIPCStyle(profile, log);

  assert.equal(profile.ipc_style.agency, first.agency);
  assert.equal(profile.ipc_style.communion, first.communion);
});

test('Gottman：日常填充词不再触发冲突，蔑视与筑墙短语仍可识别', () => {
  const profile = createDefaultUser('gottman_user').target_profile;

  engine.detectGottmanPatterns(profile, [{ content: '嗯，好的，我知道了' }]);
  assert.equal(profile.conflict_patterns.detected, false);

  engine.detectGottmanPatterns(profile, [{ content: '你总是这样，真可笑' }]);
  assert.equal(profile.conflict_patterns.detected, true);
  assert.equal(profile.conflict_patterns.cascade_stage, 'contempt');

  engine.detectGottmanPatterns(profile, [{ content: '他直接不想说了，也不理我' }]);
  assert.equal(profile.conflict_patterns.cascade_stage, 'stonewalling');
});

test('Gottman：没有互动证据时正负比例为 null', () => {
  const profile = createDefaultUser('gottman_empty').target_profile;
  engine.detectGottmanPatterns(profile, []);

  assert.equal(profile.conflict_patterns.detected, false);
  assert.equal(profile.conflict_patterns.positive_negative_ratio, null);
});

test('画像更新：缺少 big_five 结构时安全返回空列表', () => {
  const updated = engine.updateTargetProfile({}, {
    openness: { score: 0.8, confidence: 0.5, evidence: ['对方喜欢新开的店'] }
  });

  assert.deepEqual(updated, []);
});

test('追问预演：生成策略不会消耗追问队列或改写状态', () => {
  const userData = createDefaultUser('probe_peek');
  const started = engine.inferenceEngine.startProbing(userData);
  assert.equal(started.started, true);

  const before = JSON.stringify(userData.probing_state);
  const questions = engine.pickQuestions([], 'exploration', userData);

  assert.ok(questions.length > 0);
  assert.equal(JSON.stringify(userData.probing_state), before);
});
