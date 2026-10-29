const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_INTERACTION_LOG = 500;
const MAX_STRATEGY_SESSIONS = 100;

function assertUserId(userId) {
  if (typeof userId !== 'string' || !USER_ID_PATTERN.test(userId)) {
    const error = new Error('Invalid user_id');
    error.code = 'INVALID_USER_ID';
    throw error;
  }
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function defaultsFor(value) {
  if (Array.isArray(value)) return value.slice();
  if (isPlainObject(value)) return mergeDefaults(value, {});
  return value;
}

/**
 * 以默认画像为骨架合并已存储的数据：
 * - 默认结构负责补齐历史版本缺失的字段；
 * - 存储中已有的值与未知字段原样保留；
 * - 类型明显不符时回退到默认值，避免下游对 null/错误类型取值崩溃。
 */
function mergeDefaults(defaults, actual) {
  if (Array.isArray(defaults)) {
    return Array.isArray(actual) ? actual : defaults.slice();
  }
  if (!isPlainObject(defaults)) {
    if (actual === undefined || actual === null) return defaults;
    // null 只表示"尚未确定"，不能把已存储的字符串等值覆盖回 null。
    if (defaults === null) return actual;
    if (typeof defaults !== typeof actual) return defaults;
    return actual;
  }
  if (!isPlainObject(actual)) return defaultsFor(defaults);

  const result = { ...actual };
  for (const [key, defaultValue] of Object.entries(defaults)) {
    if (!(key in actual) || actual[key] === undefined || actual[key] === null) {
      result[key] = defaultsFor(defaultValue);
    } else {
      result[key] = mergeDefaults(defaultValue, actual[key]);
    }
  }
  return result;
}

class MemoryStore {
  constructor() {
    this.users = new Map();
  }

  read(userId) {
    return clone(this.users.get(userId) || null);
  }

  write(userId, data) {
    this.users.set(userId, clone(data));
  }

  delete(userId) {
    return this.users.delete(userId);
  }
}

class FileStore {
  constructor(dataDir) {
    if (!dataDir) {
      throw new Error('WINGMAN_DATA_DIR is required when WINGMAN_STORAGE=file');
    }
    this.dataDir = path.resolve(dataDir);
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  userPath(userId) {
    assertUserId(userId);
    return path.join(this.dataDir, `${userId}.json`);
  }

  read(userId) {
    const filePath = this.userPath(userId);
    if (!fs.existsSync(filePath)) return null;

    const raw = fs.readFileSync(filePath, 'utf8');
    try {
      return JSON.parse(raw);
    } catch (error) {
      const quarantine = `${filePath}.corrupt-${Date.now()}`;
      fs.renameSync(filePath, quarantine);
      console.warn(`[storage] 画像文件损坏，已隔离到 ${quarantine}：${error.message}`);
      return null;
    }
  }

  write(userId, data) {
    const filePath = this.userPath(userId);
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tempPath, filePath);
    } finally {
      if (fs.existsSync(tempPath)) {
        fs.rmSync(tempPath, { force: true });
      }
    }
  }

  delete(userId) {
    const filePath = this.userPath(userId);
    if (!fs.existsSync(filePath)) return false;
    fs.unlinkSync(filePath);
    return true;
  }
}

function createDefaultUser(userId) {
  assertUserId(userId);
  return {
    user_id: userId,
    profile_id: uuidv4(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    user_profile: {
      name: '',
      personality: {
        mbti: '',
        big_five: {
          openness: { score: 0.5, confidence: 0, evidence: [] },
          conscientiousness: { score: 0.5, confidence: 0, evidence: [] },
          extraversion: { score: 0.5, confidence: 0, evidence: [] },
          agreeableness: { score: 0.5, confidence: 0, evidence: [] },
          neuroticism: { score: 0.5, confidence: 0, evidence: [] }
        },
        communication_style: { type: 'unknown', confidence: 0, evidence: [] },
        confidence_level: { score: 0.5, confidence: 0, evidence: [] }
      },
      dating_history: { experience_level: 'unknown', past_patterns: [], strengths: [], weaknesses: [] },
      current_state: { emotional_state: 'neutral', motivation: 0.5, last_updated: new Date().toISOString() },
      ipc_style: {
        agency: 0.5,
        communion: 0.5,
        octant: 'neutral',
        label: '中性平衡型',
        confidence: 0,
        last_updated: new Date().toISOString()
      }
    },
    target_profile: {
      name: '',
      basic_info: { age: '', occupation: '', zodiac: '', mbti: '' },
      personality_clues: {
        big_five: {
          openness: { score: 0.5, confidence: 0, evidence: [] },
          conscientiousness: { score: 0.5, confidence: 0, evidence: [] },
          extraversion: { score: 0.5, confidence: 0, evidence: [] },
          agreeableness: { score: 0.5, confidence: 0, evidence: [] },
          neuroticism: { score: 0.5, confidence: 0, evidence: [] }
        }
      },
      interests: [],
      known_preferences: { food: [], activities: [], music: [], movies: [], other: [] },
      signals_observed: { positive: [], negative: [], neutral: [] },
      relationship_status: { current: 'unknown', confidence: 0, evidence: [] },
      trust_assessment: {
        ability: 0.5,
        benevolence: 0.5,
        integrity: 0.5,
        confidence: 0,
        evidence_count: 0,
        last_updated: new Date().toISOString()
      },
      conflict_patterns: {
        detected: false,
        cascade_stage: null,
        horsemen_found: [],
        flood_detected: false,
        repair_attempts: 0,
        positive_negative_ratio: 5.0,
        last_updated: new Date().toISOString()
      },
      ipc_style: {
        agency: 0.5,
        communion: 0.5,
        octant: 'neutral',
        label: '中性平衡型',
        confidence: 0,
        last_updated: new Date().toISOString()
      }
    },
    interaction_log: [],
    strategy_sessions: [],
    blank_spots: {
      user: ['user_profile.personality'],
      target: ['target_profile.personality_clues', 'target_profile.interests', 'target_profile.relationship_status', 'target_profile.trust_assessment']
    },
    probing_state: {
      active: false,
      phase: 'big_five',
      dimension_queue: [],
      completed_dimensions: [],
      current_dimension: null,
      current_tier: 1,
      probing_history: [],
      total_rounds: 0,
      max_rounds: 10,
      last_question: ''
    }
  };
}

/**
 * 把任意历史版本的画像补齐到当前结构。纯函数，可重复调用。
 * 迁移结果在下次 saveUser 时写回，读取本身不修改存储。
 */
function normalizeUser(userId, stored) {
  assertUserId(userId);
  const merged = mergeDefaults(createDefaultUser(userId), stored || {});
  merged.user_id = userId;
  merged.interaction_log = Array.isArray(merged.interaction_log)
    ? merged.interaction_log.slice(-MAX_INTERACTION_LOG)
    : [];
  merged.strategy_sessions = Array.isArray(merged.strategy_sessions)
    ? merged.strategy_sessions.slice(-MAX_STRATEGY_SESSIONS)
    : [];
  return merged;
}

class StorageService {
  constructor(mode, backend) {
    this.mode = mode;
    this.backend = backend;
  }

  getUser(userId, options = {}) {
    assertUserId(userId);
    const { create = true } = options;
    const stored = this.backend.read(userId);

    if (!stored) {
      if (!create) return null;
      const fresh = createDefaultUser(userId);
      this.backend.write(userId, fresh);
      return normalizeUser(userId, fresh);
    }

    return normalizeUser(userId, stored);
  }

  saveUser(userId, data) {
    assertUserId(userId);
    data.updated_at = new Date().toISOString();
    this.backend.write(userId, data);
    return data;
  }

  exportUser(userId) {
    assertUserId(userId);
    return this.backend.read(userId);
  }

  deleteUser(userId) {
    assertUserId(userId);
    return this.backend.delete(userId);
  }

  addInteraction(userId, interaction) {
    const data = this.getUser(userId);
    const entry = { id: uuidv4(), timestamp: new Date().toISOString(), ...interaction };
    data.interaction_log.push(entry);

    if (data.interaction_log.length > MAX_INTERACTION_LOG) {
      data.interaction_log.splice(0, data.interaction_log.length - MAX_INTERACTION_LOG);
    }

    this.saveUser(userId, data);
    return entry;
  }

  addStrategySession(userId, session) {
    const data = this.getUser(userId);
    const entry = { id: uuidv4(), timestamp: new Date().toISOString(), ...session };
    data.strategy_sessions.push(entry);

    if (data.strategy_sessions.length > MAX_STRATEGY_SESSIONS) {
      data.strategy_sessions.splice(0, data.strategy_sessions.length - MAX_STRATEGY_SESSIONS);
    }

    this.saveUser(userId, data);
    return entry;
  }

  queryInteractions(userId, options = {}) {
    const data = this.getUser(userId, { create: false });
    const log = data && Array.isArray(data.interaction_log) ? data.interaction_log : [];
    const { category, keyword } = options;
    const requested = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 20;
    const limit = Math.min(requested, MAX_INTERACTION_LOG);

    let results = [...log].reverse();
    if (category) results = results.filter((item) => item.category === category);
    if (keyword) {
      results = results.filter((item) =>
        String(item.content ?? '').includes(keyword) || String(item.context ?? '').includes(keyword)
      );
    }
    return results.slice(0, limit);
  }
}

function createStorage(options = {}) {
  const mode = options.mode || process.env.WINGMAN_STORAGE || 'memory';
  if (mode === 'memory') return new StorageService(mode, new MemoryStore());
  if (mode === 'file') {
    const dataDir = options.dataDir || process.env.WINGMAN_DATA_DIR;
    return new StorageService(mode, new FileStore(dataDir));
  }
  throw new Error(`Unsupported WINGMAN_STORAGE mode: ${mode}`);
}

const activeStorage = createStorage();

module.exports = {
  getUser: activeStorage.getUser.bind(activeStorage),
  saveUser: activeStorage.saveUser.bind(activeStorage),
  exportUser: activeStorage.exportUser.bind(activeStorage),
  deleteUser: activeStorage.deleteUser.bind(activeStorage),
  addInteraction: activeStorage.addInteraction.bind(activeStorage),
  addStrategySession: activeStorage.addStrategySession.bind(activeStorage),
  queryInteractions: activeStorage.queryInteractions.bind(activeStorage),
  MemoryStore,
  FileStore,
  createDefaultUser,
  normalizeUser,
  createStorage,
  MAX_INTERACTION_LOG,
  MAX_STRATEGY_SESSIONS,
  mode: activeStorage.mode
};
