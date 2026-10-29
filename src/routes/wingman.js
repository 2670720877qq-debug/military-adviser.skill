const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const wingmanEngine = require('../services/wingman-engine');
const { sendError } = require('../lib/http');

const REPORT_CATEGORIES = ['report', 'observation', 'conflict', 'milestone', 'update'];
const DATE_OCCASIONS = ['casual', 'first_date', 'weekend', 'special'];
const HISTORY_MAX_LIMIT = 100;
const HISTORY_DEFAULT_LIMIT = 20;

function missingFields(res, message) {
  return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message });
}

function invalidContent(res) {
  return res.status(400).json({
    status: 'error',
    code: 'INVALID_CONTENT',
    message: 'content 必须是非空字符串'
  });
}

function defaultProfile(userId) {
  return storage.createDefaultUser(userId);
}

router.post('/report', (req, res) => {
  try {
    const { user_id, content, category = 'report' } = req.body;
    if (!user_id) return missingFields(res, 'user_id 和 content 为必填字段');
    if (typeof content !== 'string' || !content.trim()) return invalidContent(res);
    if (!REPORT_CATEGORIES.includes(category)) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_CATEGORY',
        message: `category 只支持 ${REPORT_CATEGORIES.join('、')}`
      });
    }

    const result = wingmanEngine.processWingmanQuery(user_id, content, category);
    res.status(201).json(result);
  } catch (err) {
    sendError(res, err, 'Report error:');
  }
});

router.post('/observe', (req, res) => {
  try {
    const { user_id, content, tags = [] } = req.body;
    if (!user_id) return missingFields(res, 'user_id 和 content 为必填字段');
    if (typeof content !== 'string' || !content.trim()) return invalidContent(res);

    const analysis = wingmanEngine.analyzeObservation(content);

    // 观察同样要落库信号，否则信号分析/冲突比例永远看不到这些记录。
    storage.addInteraction(user_id, {
      category: 'observation',
      content,
      tags,
      signals: analysis.signals
    });

    const data = storage.getUser(user_id);
    if (Object.keys(analysis.target_updates).length > 0) {
      wingmanEngine.updateTargetProfile(data.target_profile.personality_clues, analysis.target_updates);
    }
    storage.saveUser(user_id, data);

    res.status(201).json({
      status: 'success',
      affected_dimensions: Object.keys(analysis.target_updates).filter(k => !k.startsWith('_')),
      signals_detected: analysis.signals,
      message: '观察已记录'
    });
  } catch (err) {
    sendError(res, err, 'Observe error:');
  }
});

router.post('/insight', (req, res) => {
  try {
    const { user_id, query } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    if (query) {
      const result = wingmanEngine.processWingmanQuery(user_id, query, 'query');
      return res.json({
        status: 'success',
        ...result
      });
    }

    const data = storage.getUser(user_id);
    const stage = wingmanEngine.determineESCStage(data);
    const strategy = wingmanEngine.generateStrategy(data, stage);
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);
    const blankSpots = wingmanEngine.getBlankSpots(data);

    res.json({
      status: 'success',
      stage,
      stage_label: stage === 'exploration' ? '探索' : stage === 'comforting' ? '安慰' : '行动',
      insights: strategy.insights,
      tactics: strategy.tactics,
      warnings: strategy.warnings,
      signals,
      blank_spots: blankSpots.target,
      completeness: strategy.completeness
    });
  } catch (err) {
    sendError(res, err, 'Insight error:');
  }
});

router.post('/strategy', (req, res) => {
  try {
    const { user_id, scenario } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const stage = wingmanEngine.determineESCStage(data);
    const strategy = wingmanEngine.generateStrategy(data, stage, scenario || '');

    res.json({
      status: 'success',
      stage,
      stage_label: stage === 'exploration' ? '探索' : stage === 'comforting' ? '安慰' : '行动',
      strategy
    });
  } catch (err) {
    sendError(res, err, 'Strategy error:');
  }
});

router.post('/pep-talk', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const userProfile = data.user_profile;
    const stage = wingmanEngine.determineESCStage(data);

    const pepTalks = {
      exploration: [
        '每一个好的开始都源于坦诚了解。先确认彼此是否愿意继续接触，不需要急着推进。',
        '别着急，把事实和自己的期待分开看清楚，下一步会更稳。'
      ],
      comforting: [
        '被拒绝会难受，但这不否定你的价值。尊重对方的选择，也给自己一点恢复的空间。',
        '先深呼吸，不必马上做下一步决定。等情绪稳定后，再把注意力放回自己的生活。'
      ],
      action: [
        '信息已经比较充分，可以坦诚发出一次清晰、低压力的邀请，并让对方自由选择。',
        '行动不等于施压。表达自己的想法，接受任何答案，这就是成熟的推进。'
      ]
    };

    const talks = pepTalks[stage] || pepTalks.exploration;
    const pepTalk = talks[Math.floor(Math.random() * talks.length)];

    res.json({
      status: 'success',
      stage,
      pep_talk: pepTalk,
      user_strengths: userProfile.dating_history?.strengths || [],
      user_state: userProfile.current_state
    });
  } catch (err) {
    sendError(res, err, 'Pep-talk error:');
  }
});

router.post('/date-plan', (req, res) => {
  try {
    const { user_id, occasion = 'casual', constraints = '' } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }
    if (!DATE_OCCASIONS.includes(occasion)) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_OCCASION',
        message: `occasion 只支持 ${DATE_OCCASIONS.join('、')}`
      });
    }

    const data = storage.getUser(user_id);
    const tp = data.target_profile;
    const interests = Array.isArray(tp.interests) ? tp.interests : [];
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);
    const personalitySummary = wingmanEngine.buildPersonalitySummary(tp.personality_clues?.big_five || {});

    let plans = [];

    if (interests.length > 0) {
      plans.push({
        plan: `从对方的兴趣入手：对方喜欢${interests.slice(0, 2).join('和')}。找一个跟这个相关的活动或展览，不是正式约会，就"刚好看到有个XXX，要不要去看看"。自然、不给对方压力。`,
        reasoning: '从共同兴趣切入是最自然的约会方式，对方不会有被逼的感觉。',
        suitable_when: '关系还处于初期，想进一步拉近距离'
      });
    }

    plans.push({
      plan: '安排一次轻松的活动：下午茶 + 散步。下午茶节奏慢、方便交流；是否延长活动由双方当场意愿决定。任何身体接触都要先确认对方愿意。',
      reasoning: '下午茶比晚餐的压力小很多，而且有自然的时间限制——对方不用担心要待很久。',
      suitable_when: '任何阶段都适用，尤其是初期到中期'
    });

    if (signals.assessment === 'positive') {
      plans.push({
        plan: '可以考虑一次晚上约会：找一个氛围好的餐厅（不要太吵），然后看一场电影或者去一个能一起互动的地方——不要只看电影就散，那样聊天时间不够。重要的是约会之后的交流。',
        reasoning: '积极信号充足时，晚上约会的暗示性更强，有助于关系升级。',
        suitable_when: '信号积极，可以尝试推进关系'
      });
    }

    if (signals.assessment === 'uncertain') {
      plans.push({
        plan: '低压力邀请：可以邀请对方参加公开的群体活动，例如“周末几个朋友一起去 XX，你有兴趣吗？”明确表示拒绝也完全没关系。',
        reasoning: '群体活动的承诺成本较低，也给双方保留自然退出的空间。',
        suitable_when: '不确定对方态度，希望发出一次尊重边界的邀请'
      });
    }

    res.json({
      status: 'success',
      occasion,
      personality_insight: personalitySummary,
      signal_assessment: signals.assessment,
      recommendations: plans.slice(0, 3),
      constraints_note: constraints ? `已考虑你的约束：${constraints}` : ''
    });
  } catch (err) {
    sendError(res, err, 'Date-plan error:');
  }
});

router.post('/message-tips', (req, res) => {
  try {
    const { user_id, context = '', draft_message = '' } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);

    let tips = [];
    const generalTips = [
      '按自然节奏回复，不必故意秒回或故意拖延；需要思考时就坦然晚一点回复。',
      '多用开放式问题——不要用"嗯""哦""好的"这种终结性回复。问对方一个需要对方回答的问题。',
      '制造轻松感——如果对话氛围太重，发一个有趣的表情包或者分享一个好笑的东西来破冰。',
      '真诚比技巧重要——不要说违心的话，对方能感觉到。真诚的笨拙比油滑的完美更有吸引力。'
    ];

    if (signals.assessment === 'positive') {
      tips.push('目前信号积极，可以坦诚增加互动，但每次推进都要给对方明确的选择空间。');
      tips.push('在合适的时机，可以发一些只属于你们两个的"内部梗"——这能快速拉近心理距离。');
    } else if (signals.assessment === 'caution') {
      tips.push('信号不太理想，建议停止推进并给对方空间，不要通过维持存在感施加压力。');
      tips.push('如果对方持续冷淡、回避或明确拒绝，不要追问、抱怨或换话题继续尝试。接受边界并停止联系。');
    } else {
      tips.push('关系还处于不确定性阶段，保持轻松愉快的氛围最重要。不要表白、不要给压力。');
    }

    tips = tips.concat(generalTips.slice(0, 2));

    let draftAdvice = '';
    if (draft_message) {
      const questionMarks = (draft_message.match(/[?？]/g) || []).length;
      if (draft_message.length > 100) {
        draftAdvice = '消息有点长，建议缩短——微信聊天不是写信。核心意思表达到就行，给对方回应的空间。';
      } else if (questionMarks >= 2) {
        draftAdvice = '一个问题就够了，连续问多个问题容易让对方感到被审问。';
      } else {
        draftAdvice = '这段文字本身不错，不过我建议发之前等几分钟再看一遍——有时候冷静之后会发现更好的表达方式。';
      }
    }

    res.json({
      status: 'success',
      signal_assessment: signals.assessment,
      tips,
      draft_advice: draftAdvice || null,
      golden_rule: '真诚表达一次，给对方充分选择；明确拒绝后就停止推进。'
    });
  } catch (err) {
    sendError(res, err, 'Message-tips error:');
  }
});

router.get('/export', (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }
    const data = storage.exportUser(user_id);
    if (!data) {
      return res.status(404).json({ status: 'error', code: 'PROFILE_NOT_FOUND', message: '画像不存在' });
    }
    res.json({ status: 'success', data });
  } catch (err) {
    sendError(res, err, 'Export error:');
  }
});

router.get('/profile', (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    // 只读端点不隐式创建画像；没有记录时返回一份内存中的默认画像。
    const data = storage.getUser(user_id, { create: false }) || defaultProfile(user_id);
    const targetProfile = data.target_profile || {};
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);
    const blankSpots = wingmanEngine.getBlankSpots(data);
    const stage = wingmanEngine.determineESCStage(data);

    res.json({
      status: 'success',
      user_id,
      stage,
      user_profile: data.user_profile,
      target_profile: {
        name: targetProfile.name,
        basic_info: targetProfile.basic_info,
        personality_clues: targetProfile.personality_clues?.big_five || {},
        interests: targetProfile.interests || [],
        known_preferences: targetProfile.known_preferences || {},
        _inferred_love_language: targetProfile._inferred_love_language || null
      },
      signals,
      blank_spots: blankSpots.target,
      interaction_count: Array.isArray(data.interaction_log) ? data.interaction_log.length : 0,
      strategy_session_count: Array.isArray(data.strategy_sessions) ? data.strategy_sessions.length : 0,
      updated_at: data.updated_at
    });
  } catch (err) {
    sendError(res, err, 'Profile error:');
  }
});

router.delete('/profile', (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }
    const deleted = storage.deleteUser(user_id);
    res.json({ status: 'success', deleted });
  } catch (err) {
    sendError(res, err, 'Delete profile error:');
  }
});

router.put('/update-target', (req, res) => {
  try {
    const { user_id, updates } = req.body;
    if (!user_id || !updates) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 和 updates 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const tp = data.target_profile;

    if (updates.name !== undefined) tp.name = updates.name;
    if (updates.basic_info) Object.assign(tp.basic_info, updates.basic_info);
    if (updates.interests) {
      const newInterests = Array.isArray(updates.interests) ? updates.interests : [updates.interests];
      const existing = Array.isArray(tp.interests) ? tp.interests : [];
      tp.interests = [...new Set([...existing, ...newInterests])];
    }
    if (updates.preferences) {
      for (const [key, val] of Object.entries(updates.preferences)) {
        const list = Array.isArray(val) ? val : [val];
        const existing = Array.isArray(tp.known_preferences[key]) ? tp.known_preferences[key] : [];
        tp.known_preferences[key] = [...new Set([...existing, ...list])];
      }
    }

    storage.saveUser(user_id, data);

    res.json({ status: 'success', updated_fields: Object.keys(updates), message: '画像已更新' });
  } catch (err) {
    sendError(res, err, 'Update-target error:');
  }
});

router.get('/history', (req, res) => {
  try {
    const { user_id, limit: rawLimit, keyword } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    let limit = HISTORY_DEFAULT_LIMIT;
    if (rawLimit !== undefined) {
      if (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
        return res.status(400).json({
          status: 'error',
          code: 'INVALID_LIMIT',
          message: `limit 必须是 1-${HISTORY_MAX_LIMIT} 的整数`
        });
      }
      limit = Number.parseInt(rawLimit, 10);
      if (!Number.isInteger(limit) || limit < 1) {
        return res.status(400).json({
          status: 'error',
          code: 'INVALID_LIMIT',
          message: `limit 必须是 1-${HISTORY_MAX_LIMIT} 的整数`
        });
      }
      limit = Math.min(limit, HISTORY_MAX_LIMIT);
    }

    const interactions = storage.queryInteractions(user_id, { keyword, limit });
    const data = storage.getUser(user_id, { create: false }) || defaultProfile(user_id);
    const sessions = (Array.isArray(data.strategy_sessions) ? data.strategy_sessions : [])
      .slice(-10)
      .reverse();

    res.json({
      status: 'success',
      interactions,
      recent_strategy_sessions: sessions
    });
  } catch (err) {
    sendError(res, err, 'History error:');
  }
});

// ---- 新增：ABI 信任分析端点 ----
router.post('/analysis/trust', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    wingmanEngine.updateTrustAssessment(data.target_profile, data.interaction_log);
    storage.saveUser(user_id, data);

    const trust = data.target_profile.trust_assessment || {
      ability: 0.5,
      benevolence: 0.5,
      integrity: 0.5,
      confidence: 0,
      evidence_count: 0
    };
    res.json({
      status: 'success',
      trust: {
        ability: { score: trust.ability, label: trust.ability >= 0.5 ? '可信赖的能力' : '能力信号偏弱' },
        benevolence: { score: trust.benevolence, label: trust.benevolence >= 0.5 ? '善意感知良好' : '善意感知不足' },
        integrity: { score: trust.integrity, label: trust.integrity >= 0.5 ? '可靠性较高' : '可靠性存疑' },
        overall: Number(((trust.ability + trust.benevolence + trust.integrity) / 3).toFixed(3)),
        confidence: trust.confidence,
        evidence_count: trust.evidence_count
      },
      advice: getTrustAdvice(trust)
    });
  } catch (err) {
    sendError(res, err, 'Trust analysis error:');
  }
});

// ---- 新增：Gottman 冲突分析端点 ----
router.post('/analysis/conflict', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    wingmanEngine.detectGottmanPatterns(data.target_profile, data.interaction_log);
    storage.saveUser(user_id, data);

    const cp = data.target_profile.conflict_patterns;
    res.json({
      status: 'success',
      conflict: {
        detected: cp.detected,
        cascade_stage: cp.cascade_stage,
        cascade_label: getCascadeLabel(cp.cascade_stage),
        horsemen_found: cp.horsemen_found,
        flood_detected: cp.flood_detected,
        repair_attempts: cp.repair_attempts,
        positive_negative_ratio: typeof cp.positive_negative_ratio === 'number'
          ? Math.round(cp.positive_negative_ratio * 10) / 10
          : null
      },
      advice: getConflictAdvice(cp)
    });
  } catch (err) {
    sendError(res, err, 'Conflict analysis error:');
  }
});

// ---- 新增：IPC 互动风格分析端点 ----
router.post('/analysis/ipc', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    wingmanEngine.updateIPCStyle(data.user_profile, data.interaction_log);
    wingmanEngine.updateIPCStyle(data.target_profile, data.interaction_log);
    storage.saveUser(user_id, data);

    const userIpc = data.user_profile.ipc_style;
    const targetIpc = data.target_profile.ipc_style;

    res.json({
      status: 'success',
      user_ipc: {
        agency: userIpc.agency,
        communion: userIpc.communion,
        octant: userIpc.octant,
        label: userIpc.label,
        confidence: userIpc.confidence
      },
      target_ipc: {
        agency: targetIpc.agency,
        communion: targetIpc.communion,
        octant: targetIpc.octant,
        label: targetIpc.label,
        confidence: targetIpc.confidence
      },
      advice: getIPCAdvice(userIpc)
    });
  } catch (err) {
    sendError(res, err, 'IPC analysis error:');
  }
});

function getTrustAdvice(trust) {
  const advice = [];
  if (trust.ability < 0.4) advice.push('建议在合适场合自然展示你的专长和能力');
  if (trust.benevolence < 0.4) advice.push('建议在小事上多用心，让对方感受到你的真诚关怀');
  if (trust.integrity < 0.4) advice.push('建议做到言出必行，建立可靠的印象');
  if (advice.length === 0) advice.push('信任基础不错，继续保持');
  return advice;
}

function getCascadeLabel(stage) {
  const map = {
    criticism: '批评阶段——开始攻击人格而非行为',
    contempt: '蔑视阶段——最危险的冲突升级信号',
    defensiveness: '防卫阶段——双方都在推卸和反向指责',
    stonewalling: '筑墙阶段——一方完全关闭沟通'
  };
  return map[stage] || '无明显冲突升级';
}

function getConflictAdvice(cp) {
  if (!cp.detected) return ['目前未检测到明显的冲突模式'];
  const advice = [];
  if (cp.cascade_stage === 'contempt' || cp.cascade_stage === 'stonewalling') {
    advice.push('当前的冲突已经升级到较危险阶段，建议暂停主动沟通，给彼此冷静的空间');
  } else {
    advice.push('冲突还在可控范围，建议用"我感觉…"的方式表达需求，避免"你总是…"的指责句式');
  }
  if (cp.flood_detected) advice.push('你正处于情绪洪水状态，建议先让自己冷静下来再做决策');
  if (typeof cp.positive_negative_ratio === 'number' && cp.positive_negative_ratio < 1.0) {
    advice.push('积极互动严重不足，先通过双方自愿的积极沟通改善氛围，再谈正式话题');
  }
  return advice;
}

function getIPCAdvice(ipc) {
  if (ipc.octant === 'cool-dominant') return ['风格偏冷静主导，建议增加轻松的玩笑和分享来拉近距离'];
  if (ipc.octant === 'cool-submissive') return ['偏被动拘谨，建议在小事上主动做决定，同时多分享情绪'];
  if (ipc.octant === 'warm-submissive') return ['温暖但被动，需要在关键时刻展现主导力'];
  if (ipc.octant === 'warm-dominant') return ['互动风格健康，保持主动且温暖的风格'];
  return ['风格平衡适中，可根据情况灵活调整'];
}

// ---- 推理追问 (Probing) 端点 ----
router.post('/probe/start', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const result = wingmanEngine.inferenceEngine.startProbing(data);
    storage.saveUser(user_id, data);

    if (!result.started) {
      return res.json({
        status: 'success',
        probing_started: false,
        message: result.message,
        profile_complete: true
      });
    }

    res.json({
      status: 'success',
      probing_started: true,
      first_question: result.first_question,
      current_dimension: result.dimension,
      total_gaps: result.total_gaps
    });
  } catch (err) {
    sendError(res, err, 'Probe start error:');
  }
});

router.post('/probe/answer', (req, res) => {
  try {
    const { user_id, answer } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 和 answer 为必填字段' });
    }
    if (typeof answer !== 'string' || !answer.trim()) {
      return res.status(400).json({ status: 'error', code: 'INVALID_ANSWER', message: 'answer 必须是非空字符串' });
    }

    const data = storage.getUser(user_id);
    if (!data.probing_state || !data.probing_state.active) {
      return res.status(400).json({ status: 'error', code: 'NO_ACTIVE_PROBE', message: '没有进行中的推理追问，请先调用 /probe/start' });
    }

    const result = wingmanEngine.inferenceEngine.processProbeAnswer(data, answer);
    storage.saveUser(user_id, data);

    if (result.probing_ended) {
      return res.json({
        status: 'success',
        probing_ended: true,
        message: result.message,
        summary: result.summary || null,
        profile_updated: true
      });
    }

    if (result.follow_up_question) {
      return res.json({
        status: 'success',
        probing_ended: false,
        follow_up: true,
        question: result.follow_up_question,
        current_dimension: result.dimension,
        dimension_confidence: result.confidence,
        message: '需要更深一步了解这个维度'
      });
    }

    res.json({
      status: 'success',
      probing_ended: false,
      next_question: result.next_question,
      current_dimension: result.dimension,
      progress: result.progress
    });
  } catch (err) {
    sendError(res, err, 'Probe answer error:');
  }
});

router.post('/probe/status', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id, { create: false });
    const ps = data?.probing_state;

    if (!ps) {
      return res.json({ status: 'success', probing_active: false, message: '从未启动过推理追问' });
    }

    const report = wingmanEngine.inferenceEngine.buildInferenceReport(data);
    const history = Array.isArray(ps.probing_history) ? ps.probing_history : [];

    res.json({
      status: 'success',
      probing_active: ps.active,
      phase: ps.phase,
      current_dimension: ps.current_dimension,
      current_tier: ps.current_tier,
      total_rounds: ps.total_rounds,
      max_rounds: ps.max_rounds,
      last_question: ps.last_question,
      completed_dimensions: Array.isArray(ps.completed_dimensions) ? ps.completed_dimensions : [],
      dimension_queue: ps.active && Array.isArray(ps.dimension_queue) ? ps.dimension_queue : [],
      probing_history: history.map(h => ({
        question: h?.question,
        answer: h?.answer,
        dimension: h?.dimension,
        timestamp: h?.timestamp
      })),
      inference_report: report
    });
  } catch (err) {
    sendError(res, err, 'Probe status error:');
  }
});

router.post('/probe/stop', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id, { create: false });
    if (!data || !data.probing_state) {
      return res.json({ status: 'success', message: '没有活跃的推理追问' });
    }

    data.probing_state.active = false;
    storage.saveUser(user_id, data);

    const history = Array.isArray(data.probing_state.probing_history) ? data.probing_state.probing_history : [];
    res.json({ status: 'success', message: '推理追问已停止', probing_history_count: history.length });
  } catch (err) {
    sendError(res, err, 'Probe stop error:');
  }
});

module.exports = router;
