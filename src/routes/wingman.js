const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const wingmanEngine = require('../services/wingman-engine');

router.post('/report', (req, res) => {
  try {
    const { user_id, content, category = 'report' } = req.body;
    if (!user_id || !content) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 和 content 为必填字段' });
    }
    const result = wingmanEngine.processWingmanQuery(user_id, content, category);
    res.status(201).json(result);
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.post('/observe', (req, res) => {
  try {
    const { user_id, content, tags = [] } = req.body;
    if (!user_id || !content) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 和 content 为必填字段' });
    }
    storage.addInteraction(user_id, { category: 'observation', content, tags, signals: [] });
    const analysis = wingmanEngine.analyzeObservation(content);
    const data = storage.getUser(user_id);
    if (Object.keys(analysis.target_updates).length > 0) {
      wingmanEngine.updateTargetProfile
        ? wingmanEngine.updateTargetProfile(data.target_profile.personality_clues, analysis.target_updates)
        : null;
    }
    storage.saveUser(user_id, data);

    res.status(201).json({
      status: 'success',
      affected_dimensions: Object.keys(analysis.target_updates).filter(k => !k.startsWith('_')),
      signals_detected: analysis.signals,
      message: '观察已记录'
    });
  } catch (err) {
    console.error('Observe error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
    console.error('Insight error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
    console.error('Strategy error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
        '兄弟，每一个好的开始都源于充分的了解。你现在做的不是"等待"，而是"准备"。兵法讲究知己知彼，你现在正在做的恰恰是最重要的一步。',
        '别着急，诸葛亮出山之前也种了好几年地。把情况摸清楚了，后面自然水到渠成。'
      ],
      comforting: [
        '听着，被拒绝不丢人，不敢尝试才丢人。你至少迈出了那一步，很多人连这一步都迈不出。而且你想想，你真的那么差吗？不是。你是一个有自己想法、有自己价值的人。她没接受不代表你不行，可能是时机不对、方式不对、或者单纯不是对的人。军师不是在安慰你，是在说事实。',
        '你有没有想过，你现在遇到的这点事，十年后回头看可能就是一个有趣的回忆？深呼吸，调整一下，我们重新出发。'
      ],
      action: [
        '兄弟，时机到了就不要犹豫。你准备的已经够多了，再等下去黄花菜都凉了。你不是一个人在战斗——你的性格、你的经历、你要说的话，我这边都记着呢。放手去做，无论结果如何，军师都在。',
        '记住一句话：即使打不赢，气势不能输。你已经做了充分的准备，现在缺的就是临门一脚。上吧，兄弟！'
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
    console.error('Pep-talk error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.post('/date-plan', (req, res) => {
  try {
    const { user_id, occasion = 'casual', constraints = '' } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const tp = data.target_profile;
    const interests = tp.interests || [];
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);
    const personalitySummary = wingmanEngine.buildPersonalitySummary
      ? wingmanEngine.buildPersonalitySummary(tp.personality_clues?.big_five || {})
      : '';

    let plans = [];

    if (interests.length > 0) {
      plans.push({
        plan: `从她的兴趣入手：她喜欢${interests.slice(0, 2).join('和')}。找一个跟这个相关的活动或展览，不是正式约会，就"刚好看到有个XXX，要不要去看看"。自然、不给她压力。`,
        reasoning: '从共同兴趣切入是最自然的约会方式，对方不会有被逼的感觉。',
        suitable_when: '关系还处于初期，想进一步拉近距离'
      });
    }

    plans.push({
      plan: '安排一次轻松的活动：下午茶 + 散步。下午茶的节奏慢，氛围轻松，可以好好聊天。结束后散步可以延长时间，还能自然地产生一些不经意的身体接触（过马路拉一下手臂之类的）。',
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
        plan: '试探性约会：约一个群体活动。比如"周末几个朋友一起去XX，你要不要也来？"降低她的心理压力，同时观察她在有你在场的社交环境中的表现。',
        reasoning: '群体活动压力最小，如果她愿意来本身就是好信号。同时你可以观察她是不是会特意跟你互动。',
        suitable_when: '不确定对方态度，需要安全的方式测试'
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
    console.error('Date-plan error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
      '不要秒回——不是让你故意不理她，而是给自己一点时间想好怎么回。',
      '多用开放式问题——不要用"嗯""哦""好的"这种终结性回复。问她一个需要她回答的问题。',
      '制造轻松感——如果对话氛围太重，发一个有趣的表情包或者分享一个好笑的东西来破冰。',
      '真诚比技巧重要——不要说违心的话，她能感觉到。真诚的笨拙比油滑的完美更有吸引力。'
    ];

    if (signals.assessment === 'positive') {
      tips.push('目前信号积极，可以适当增加互动的频率和亲密度。偶尔可以用一些稍微暧昧的语气试探。');
      tips.push('在合适的时机，可以发一些只属于你们两个的"内部梗"——这能快速拉近心理距离。');
    } else if (signals.assessment === 'caution') {
      tips.push('信号不太理想，建议减少聊天频率。保持存在感，但不要主动找话题。让她来适应你的节奏。');
      tips.push('如果她回复冷淡，不要追问、不要抱怨、不要发小作文。最好的回应是：正常的间隔时间后，换一个新话题。');
    } else {
      tips.push('关系还处于不确定性阶段，保持轻松愉快的氛围最重要。不要表白、不要给压力。');
    }

    tips = tips.concat(generalTips.slice(0, 2));

    let draftAdvice = '';
    if (draft_message) {
      if (draft_message.length > 100) {
        draftAdvice = '消息有点长，建议缩短——微信聊天不是写信。核心意思表达到就行，给对方回应的空间。';
      } else if (draft_message.includes('?') && draft_message.includes('?')) {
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
      golden_rule: '兄弟，记住：话不投机半句多，话若投机一句就够。不是你说得越多越好，而是说到点子上。'
    });
  } catch (err) {
    console.error('Message-tips error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.get('/profile', (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const signals = wingmanEngine.analyzeSignals(data.interaction_log);
    const blankSpots = wingmanEngine.getBlankSpots(data);
    const stage = wingmanEngine.determineESCStage(data);

    res.json({
      status: 'success',
      user_id,
      stage,
      user_profile: data.user_profile,
      target_profile: {
        name: data.target_profile.name,
        basic_info: data.target_profile.basic_info,
        personality_clues: data.target_profile.personality_clues.big_five,
        interests: data.target_profile.interests,
        known_preferences: data.target_profile.known_preferences,
        _inferred_love_language: data.target_profile._inferred_love_language || null
      },
      signals,
      blank_spots: blankSpots.target,
      interaction_count: data.interaction_log.length,
      strategy_session_count: data.strategy_sessions.length,
      updated_at: data.updated_at
    });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
      tp.interests = [...new Set([...tp.interests, ...newInterests])];
    }
    if (updates.preferences) {
      for (const [key, val] of Object.entries(updates.preferences)) {
        if (tp.known_preferences[key]) {
          tp.known_preferences[key] = [...new Set([...tp.known_preferences[key], ...(Array.isArray(val) ? val : [val])])];
        }
      }
    }

    storage.saveUser(user_id, data);

    res.json({ status: 'success', updated_fields: Object.keys(updates), message: '画像已更新' });
  } catch (err) {
    console.error('Update-target error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.get('/history', (req, res) => {
  try {
    const { user_id, limit = 20, keyword } = req.query;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const interactions = storage.queryInteractions(user_id, {
      keyword,
      limit: parseInt(limit, 10)
    });

    const data = storage.getUser(user_id);
    const sessions = data.strategy_sessions.slice(-10).reverse();

    res.json({
      status: 'success',
      interactions,
      recent_strategy_sessions: sessions
    });
  } catch (err) {
    console.error('History error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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

    const trust = data.target_profile.trust_assessment;
    res.json({
      status: 'success',
      trust: {
        ability: { score: trust.ability, label: trust.ability >= 0.5 ? '可信赖的能力' : '能力信号偏弱' },
        benevolence: { score: trust.benevolence, label: trust.benevolence >= 0.5 ? '善意感知良好' : '善意感知不足' },
        integrity: { score: trust.integrity, label: trust.integrity >= 0.5 ? '可靠性较高' : '可靠性存疑' },
        overall: ((trust.ability + trust.benevolence + trust.integrity) / 3).toFixed(3),
        confidence: trust.confidence,
        evidence_count: trust.evidence_count
      },
      advice: getTrustAdvice(trust)
    });
  } catch (err) {
    console.error('Trust analysis error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
        positive_negative_ratio: Math.round(cp.positive_negative_ratio * 10) / 10
      },
      advice: getConflictAdvice(cp)
    });
  } catch (err) {
    console.error('Conflict analysis error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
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
    console.error('IPC analysis error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

function getTrustAdvice(trust) {
  const advice = [];
  if (trust.ability < 0.4) advice.push('建议在合适场合自然展示你的专长和能力');
  if (trust.benevolence < 0.4) advice.push('建议在小事上多用心，让她感受到你的真诚关怀');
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
  if (cp.positive_negative_ratio < 1.0) advice.push('积极互动严重不足，先增加不经意的正面接触再谈正式话题');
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
    console.error('Probe start error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.post('/probe/answer', (req, res) => {
  try {
    const { user_id, answer } = req.body;
    if (!user_id || !answer) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 和 answer 为必填字段' });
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
    console.error('Probe answer error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.post('/probe/status', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    const ps = data.probing_state;

    if (!ps) {
      return res.json({ status: 'success', probing_active: false, message: '从未启动过推理追问' });
    }

    const report = wingmanEngine.inferenceEngine.buildInferenceReport(data);

    res.json({
      status: 'success',
      probing_active: ps.active,
      phase: ps.phase,
      current_dimension: ps.current_dimension,
      current_tier: ps.current_tier,
      total_rounds: ps.total_rounds,
      max_rounds: ps.max_rounds,
      last_question: ps.last_question,
      completed_dimensions: ps.completed_dimensions,
      dimension_queue: ps.active ? ps.dimension_queue : [],
      probing_history: ps.probing_history.map(h => ({
        question: h.question,
        answer: h.answer,
        dimension: h.dimension,
        timestamp: h.timestamp
      })),
      inference_report: report
    });
  } catch (err) {
    console.error('Probe status error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

router.post('/probe/stop', (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) {
      return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS', message: 'user_id 为必填字段' });
    }

    const data = storage.getUser(user_id);
    if (!data.probing_state) {
      return res.json({ status: 'success', message: '没有活跃的推理追问' });
    }

    data.probing_state.active = false;
    storage.saveUser(user_id, data);

    res.json({ status: 'success', message: '推理追问已停止', probing_history_count: data.probing_state.probing_history.length });
  } catch (err) {
    console.error('Probe stop error:', err);
    res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
