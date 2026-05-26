const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const USERS_DIR = path.join(DATA_DIR, 'users');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJSON(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getUserPath(userId) {
  ensureDir(USERS_DIR);
  return path.join(USERS_DIR, `${userId}.json`);
}

function createDefaultUser(userId) {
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

function getUser(userId) {
  const filePath = getUserPath(userId);
  let data = readJSON(filePath);
  if (!data) {
    data = createDefaultUser(userId);
    writeJSON(filePath, data);
  }
  return data;
}

function saveUser(userId, data) {
  const filePath = getUserPath(userId);
  data.updated_at = new Date().toISOString();
  writeJSON(filePath, data);
  return data;
}

function addInteraction(userId, interaction) {
  const data = getUser(userId);
  const entry = {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    ...interaction
  };
  data.interaction_log.push(entry);
  saveUser(userId, data);
  return entry;
}

function addStrategySession(userId, session) {
  const data = getUser(userId);
  const entry = {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    ...session
  };
  data.strategy_sessions.push(entry);
  saveUser(userId, data);
  return entry;
}

function queryInteractions(userId, options = {}) {
  const data = getUser(userId);
  const { category, keyword, limit = 20 } = options;
  let results = [...data.interaction_log].reverse();

  if (category) {
    results = results.filter(i => i.category === category);
  }
  if (keyword) {
    results = results.filter(i =>
      (i.content || '').includes(keyword) || (i.context || '').includes(keyword)
    );
  }
  return results.slice(0, limit);
}

module.exports = {
  getUser,
  saveUser,
  addInteraction,
  addStrategySession,
  queryInteractions,
  createDefaultUser
};
