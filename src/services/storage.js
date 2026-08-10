const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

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
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  write(userId, data) {
    fs.writeFileSync(this.userPath(userId), JSON.stringify(data, null, 2), 'utf8');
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

class StorageService {
  constructor(mode, backend) {
    this.mode = mode;
    this.backend = backend;
  }

  getUser(userId) {
    assertUserId(userId);
    let data = this.backend.read(userId);
    if (!data) {
      data = createDefaultUser(userId);
      this.backend.write(userId, data);
    }
    return data;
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
    this.saveUser(userId, data);
    return entry;
  }

  addStrategySession(userId, session) {
    const data = this.getUser(userId);
    const entry = { id: uuidv4(), timestamp: new Date().toISOString(), ...session };
    data.strategy_sessions.push(entry);
    this.saveUser(userId, data);
    return entry;
  }

  queryInteractions(userId, options = {}) {
    const data = this.getUser(userId);
    const { category, keyword, limit = 20 } = options;
    let results = [...data.interaction_log].reverse();
    if (category) results = results.filter((item) => item.category === category);
    if (keyword) {
      results = results.filter((item) =>
        (item.content || '').includes(keyword) || (item.context || '').includes(keyword)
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
  createStorage,
  mode: activeStorage.mode
};
