const inferenceEngine = require('./inference-engine');

const BIG_FIVE_DIMS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];
const TRUST_DIMENSIONS = ['ability', 'benevolence', 'integrity'];
const CONFIDENCE_THRESHOLD = 0.35;
const TARGET_CONFIDENCE_THRESHOLD = 0.4;
const MAX_EVIDENCE = 20;

const BIG_FIVE_KEYWORDS = {
  openness: {
    high: ['新奇', '冒险', '艺术', '创意', '旅行', '尝试', '探索', '博物馆', '展览', '独立电影', '新开的', '异国', '文化', '小众', '哲学', '设计', '手作', '没去过', '特别'],
    low: ['常规', '习惯', '熟悉', '传统', '老店', '不喜欢变化', '务实', '固定', '保守', '喜欢熟悉的', '稳定']
  },
  conscientiousness: {
    high: ['计划', '攻略', '清单', '按时', '整理', '整洁', '自律', '准备', '提前', '详细', '有条理', '时间观念', '靠谱', '规划'],
    low: ['随性', '临时', '说走就走', '迟到', '乱', '不拘小节', '灵活', '随便', '佛系', '拖延']
  },
  extraversion: {
    high: ['聚会', '朋友', '社交', '聊天', '热闹', '很多人', '出去玩', '认识新', '活跃', '健谈', '群', '派对', '外向', '开朗', '话多'],
    low: ['独处', '安静', '宅', '一个人', '不想出门', '害羞', '人太多', '累了', '不想说话', '在家', '内向', '文静', '慢热']
  },
  agreeableness: {
    high: ['温柔', '善良', '帮', '体谅', '理解', '妥协', '迁就', '暖心', '共情', '照顾', '体贴', '软', '顾虑别人'],
    low: ['有主见', '坚持', '不让步', '独立', '直接', '自我', '强势', '较真', '酷', '高冷']
  },
  neuroticism: {
    high: ['焦虑', '担心', '紧张', '失眠', '压力', '烦躁', '敏感', '想太多', '情绪化', '小心', '犹豫', '容易受影响'],
    low: ['淡定', '冷静', '无所谓', '稳定', '不慌', '从容', '心大', '乐观', '松弛', '大条']
  }
};

const SIGNAL_KEYWORDS = {
  positive: ['主动', '找你', '邀请', '约', '分享', '记得', '关心', '明确说喜欢', '愿意单独见面', '夸', '送了', '礼物', '积极回应'],
  negative: ['不回', '冷淡', '敷衍', '拒绝', '有事', '改天', '不合适', '躲', '避开', '拉黑', '已读不回', '呵呵'],
  neutral: ['普通', '一般', '还好', '不知道', '再说', '看情况']
};

const LOVE_LANGUAGE_KEYWORDS = {
  words_of_affirmation: ['夸', '赞美', '好话', '表白', '鼓励', '认可', '肯定', '甜言蜜语', '情话', '说喜欢'],
  quality_time: ['陪', '在一起', '约会', '聊天', '散步', '专注', '陪伴', '一起', '约出来', '见面'],
  receiving_gifts: ['礼物', '送', '惊喜', '花', '纪念品', '准备', '买', '想要的', '收'],
  acts_of_service: ['帮', '修', '做', '分担', '接', '送', '照顾', '代劳', '解决问题', '帮忙'],
  physical_touch: ['抱', '牵', '亲', '靠', '摸头', '拥抱', '牵手', '身体接触', '靠近']
};

const USER_WEAKNESS_PATTERNS = {
  too_eager: ['秒回', '一直发', '追问', '频繁', '太急', '太快', '马上'],
  too_passive: ['不敢', '没回', '等了', '犹豫', '纠结', '怕', '怂', '不敢主动'],
  overthinking: ['想太多', '纠结', '不确定', '是不是', '会不会', '万一'],
  poor_boundaries: ['舔', '讨好', '无条件', '什么都答应', '卑微'],
  nervous: ['紧张', '抖', '说不出', '结巴', '手心', '脑子一片空白']
};

// ==================== ABI 信任模型 (Mayer, Davis & Schoorman, 1995) ====================
const ABI_KEYWORDS = {
  ability: {
    positive: ['厉害', '佩服', '能力强', '聪明', '靠谱', '专业', '擅长', '会', '厉害', '牛', '棒', '优秀', '有才华', '赞', '高手', '大神'],
    negative: ['不太行', '不靠谱', '不会', '菜', '差', '笨', '搞砸']
  },
  benevolence: {
    positive: ['照顾', '关心', '贴心', '暖心', '好人', '温柔', '善良', '帮', '体谅', '着想', '为你', '对你好', '考虑你'],
    negative: ['自私', '不顾', '不在乎', '冷漠', '不在乎你', '只想着自己']
  },
  integrity: {
    positive: ['诚实', '真诚', '说到做到', '守信用', '坦率', '不骗', '实话', '靠谱', '稳定', '一致', '表里如一'],
    negative: ['骗', '说谎', '不守信用', '虚伪', '口是心非', '反复', '变卦', '放鸽子']
  }
};

// ==================== Gottman 冲突模型 (The Gottman Institute) ====================
const GOTTMAN_HORSEMEN = {
  criticism: {
    keywords: ['你总是', '你从来', '你又不', '你怎么老是', '你这个人', '你就是这样', '每次都', '永远都'],
    description: '批评（Criticism）：攻击对方的人格而非具体行为',
    severity: 1
  },
  contempt: {
    keywords: ['鄙视', '瞧不起', '看不起', '不屑', '翻白眼', '冷笑', '嘲讽', '讽刺', '恶心', '可笑', '愚蠢', '白痴'],
    description: '蔑视（Contempt）：居高临下的侮辱和不尊重——四骑士中最危险的',
    severity: 2
  },
  defensiveness: {
    keywords: ['不是我的错', '是你先', '我也没办法', '你才', '凭什么', '又不是我', '怪你自己', '你没资格'],
    description: '防卫（Defensiveness）：推卸责任、反向指责',
    severity: 1
  },
  stonewalling: {
    keywords: ['不说话', '不理', '冷暴力', '无视', '懒得说', '算了', '随便', '不想说了', '懒得理'],
    description: '筑墙（Stonewalling）：完全关闭沟通，拒绝回应——通常是洪水反应',
    severity: 2
  }
};

const GOTTMAN_FLOOD_KEYWORDS = ['受不了', '崩溃', '太累了', '喘不过气', '压力好大', '快疯了', '撑不住', '受不了了'];

const GOTTMAN_SOFT_STARTUP_KEYWORDS = ['我感觉', '我需要', '能不能', '可以吗', '我希望', '如果', '怎么样'];

// ==================== IPC 人际环模型 (Interpersonal Circumplex) ====================
const IPC_KEYWORDS = {
  dominance: {
    high: ['主动', '主导', '决定', '安排', '提议', '邀请', '发起', '带对方去', '我先', '我来', '提议', '安排'],
    low: ['等对方', '听对方的', '随便', '都行', '随对方', '不敢', '犹豫', '等对方', '被动']
  },
  warmth: {
    high: ['温暖', '亲切', '笑', '调侃', '逗对方', '幽默', '轻松', '开玩笑', '开心', '舒服', '自然的', '分享情绪'],
    low: ['严肃', '正式', '礼貌', '客套', '距离感', '谨慎', '客气', '小心翼翼', '不敢放肆']
  }
};

const IPC_OCTANTS = {
  'warm-dominant': {
    label: '热情主导型',
    quadrant: { agency: 0.7, communion: 0.7 },
    style: '主动且温暖——主动发起接触，同时保持亲切友好',
    complementarity_hint: '对方如果偏被动-温暖，你们的互动会很舒适'
  },
  'warm-submissive': {
    label: '温暖配合型',
    quadrant: { agency: 0.3, communion: 0.7 },
    style: '温暖但被动——友好随和，但不太主动主导',
    complementarity_hint: '对方如果偏主导-温暖，对方会自然地带领你'
  },
  'cool-dominant': {
    label: '冷静主导型',
    quadrant: { agency: 0.7, communion: 0.3 },
    style: '主动但偏正式——做事有计划，但相处时距离感稍强',
    complementarity_hint: '需要注意增加一些轻松的暖场互动'
  },
  'cool-submissive': {
    label: '冷静被动型',
    quadrant: { agency: 0.3, communion: 0.3 },
    style: '被动且拘谨——不太主动，同时相处也比较客气',
    complementarity_hint: '需要一方先打破距离感，增加轻松的互动'
  },
  'neutral': {
    label: '中性平衡型',
    quadrant: { agency: 0.5, communion: 0.5 },
    style: '平衡适中——按情况切换主导/跟随',
    complementarity_hint: '灵活适应，根据对方风格调整'
  }
};

// ==================== 已有：建议问题库 ====================
const SUGGESTED_QUESTIONS = {
  exploration_target: [
    '对方平时周末喜欢干什么？有没有什么固定的爱好？',
    '对方聊天时话多吗？是比较主动还是被动的那种？',
    '对方喜欢看什么类型的电影/听什么音乐？',
    '对方的朋友圈是什么风格？经常发自拍还是分享生活？',
    '你感觉对方是那种很有主见的人，还是比较好说话的类型？'
  ],
  exploration_situation: [
    '你们现在是什么关系？同学、同事、还是刚认识的？',
    '对方有没有主动找过你？频率怎么样？',
    '你们单独吃过饭吗？单独约会过几次？',
    '最近一次互动是什么场景？感觉怎么样？',
    '你觉得对方对你的态度，跟对其他人相比有什么不同吗？'
  ],
  comforting_rejection: [
    '被拒绝会难受，但这不否定你的价值。你现在最需要什么支持？',
    '如果对方已经明确拒绝，就尊重这个答案并停止推进。你可以说说自己现在的感受。',
    '先把注意力放回自己，不需要寻找理由绕过对方的决定。'
  ],
  comforting_anxiety: [
    '你现在心里什么感觉？说出来可能会好一点。',
    '我问你一个问题：你觉得自己最大的优势是什么？别谦虚。',
    '还记得你之前最自信的一次互动吗？那次你是怎么做到的？'
  ],
  action_approach: [
    '接下来你打算怎么约对方？给我说说你的计划，我帮你参谋参谋。',
    '对方最近有没有提到想去哪里或者想干什么？那是最好的切入点。',
    '你有没有想过从共同爱好入手？那比直接约吃饭自然多了。'
  ],
  action_message: [
    '你想给对方发什么内容？说出来我帮你润色一下。',
    '对方上次回你消息的语气怎么样？是热情还是冷淡？这决定你下一句话怎么说。'
  ],
  trust_probe_ability: [
    '你觉得在对方眼里，你是那种"靠得住"的人吗？对方有没有夸过你在哪方面比较厉害？',
    '对方遇到困难或者需要帮忙的时候，会主动找你吗？'
  ],
  trust_probe_benevolence: [
    '你有没有做过什么事让对方感受到你是真心为对方考虑的？',
    '对方有没有说过类似"你人真好"或者"谢谢你"这样的话？'
  ],
  trust_probe_integrity: [
    '你答应过对方的事情都做到了吗？有没有放过对方鸽子？',
    '你觉得对方信任你吗？比如会不会跟你分享一些比较私密的事？'
  ]
};

// ==================== 已有：观察分析 ====================
function analyzeObservation(content) {
  const text = typeof content === 'string' ? content : '';
  const result = { target_updates: {}, user_updates: {}, signals: [] };

  for (const dim of BIG_FIVE_DIMS) {
    const keywords = BIG_FIVE_KEYWORDS[dim];
    let highScore = 0, lowScore = 0;
    for (const kw of keywords.high) { if (text.includes(kw)) highScore++; }
    for (const kw of keywords.low) { if (text.includes(kw)) lowScore++; }
    if (highScore > 0 || lowScore > 0) {
      const total = highScore + lowScore;
      result.target_updates[dim] = {
        score: Math.max(0.1, Math.min(0.9, 0.5 + (highScore - lowScore) / (total * 4))),
        confidence: Math.min(1, total * 0.18),
        evidence: [text]
      };
    }
  }

  for (const [type, keywords] of Object.entries(SIGNAL_KEYWORDS)) {
    for (const kw of keywords) {
      if (text.includes(kw)) {
        result.signals.push({ type, evidence: text });
        break;
      }
    }
  }

  for (const [lang, keywords] of Object.entries(LOVE_LANGUAGE_KEYWORDS)) {
    let match = 0;
    for (const kw of keywords) { if (text.includes(kw)) match++; }
    if (match > 0) {
      if (!result.target_updates._love_language) result.target_updates._love_language = {};
      result.target_updates._love_language[lang] = match;
    }
  }

  for (const [pattern, keywords] of Object.entries(USER_WEAKNESS_PATTERNS)) {
    let match = 0;
    for (const kw of keywords) { if (text.includes(kw)) match++; }
    if (match > 0) {
      result.user_updates.weakness_flag = pattern;
      result.user_updates.evidence = text;
    }
  }

  return result;
}

// ==================== 已有：更新目标画像 ====================
function updateTargetProfile(profile, analysis) {
  const updated = [];
  if (!profile || typeof profile !== 'object' || !profile.big_five || !analysis) {
    return updated;
  }

  for (const dim of BIG_FIVE_DIMS) {
    if (analysis[dim]) {
      const current = profile.big_five[dim];
      if (!current) continue;
      const incoming = analysis[dim];
      const totalEvidence = (current.evidence?.length || 0) + (incoming.evidence?.length || 0);
      current.score = totalEvidence > 0
        ? parseFloat(((current.score * (current.evidence?.length || 0) + incoming.score * (incoming.evidence?.length || 0)) / totalEvidence).toFixed(3))
        : incoming.score;
      current.confidence = parseFloat(Math.min(1, current.confidence + incoming.confidence).toFixed(3));
      if (incoming.evidence) {
        current.evidence = [...(current.evidence || []), ...incoming.evidence].slice(-MAX_EVIDENCE);
      }
      updated.push(`big_five.${dim}`);
    }
  }

  if (analysis._love_language) {
    const sorted = Object.entries(analysis._love_language).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0 && !profile._inferred_love_language) {
      profile._inferred_love_language = sorted[0][0];
      profile._love_language_confidence = Math.min(1, sorted[0][1] * 0.2);
    }
  }

  return updated;
}

// ==================== 已有：信号分析 ====================
function analyzeSignals(interactionLog, recentCount = 10) {
  const log = Array.isArray(interactionLog) ? interactionLog : [];
  const recent = log.slice(-recentCount);
  const signals = { positive: 0, negative: 0, neutral: 0 };

  for (const entry of recent) {
    if (entry && Array.isArray(entry.signals)) {
      for (const s of entry.signals) {
        if (s && signals[s.type] !== undefined) signals[s.type]++;
      }
    }
  }

  const total = signals.positive + signals.negative + signals.neutral || 1;
  signals.ratio = {
    positive: signals.positive / total,
    negative: signals.negative / total,
    neutral: signals.neutral / total
  };

  if (signals.ratio.positive > 0.5) signals.assessment = 'positive';
  else if (signals.ratio.negative > 0.4) signals.assessment = 'caution';
  else signals.assessment = 'uncertain';

  return signals;
}

// ==================== 已有：ESC 阶段判定 ====================
function determineESCStage(userData) {
  const targetProfile = userData?.target_profile || {};
  const interactionLog = Array.isArray(userData?.interaction_log) ? userData.interaction_log : [];
  const targetConfidence = getProfileCompleteness(targetProfile);
  const userState = userData?.user_profile?.current_state || {};
  const recentInteractions = interactionLog.slice(-5);
  const signals = analyzeSignals(interactionLog);

  const hasRecentRejection = recentInteractions.some(i =>
    i && (i.outcome === 'rejected' ||
      (Array.isArray(i.signals) && i.signals.some(s => s && s.type === 'negative')))
  );
  const isAnxious = userState.emotional_state === 'anxious' || userState.emotional_state === 'nervous';
  const isReadyForAction = targetConfidence >= 0.4 && signals.assessment === 'positive' && !hasRecentRejection;

  if (isReadyForAction) return 'action';

  if (hasRecentRejection || isAnxious || userState.emotional_state === 'upset') {
    return targetConfidence >= 0.25 ? 'comforting' : 'exploration';
  }

  if (targetConfidence < 0.3) return 'exploration';

  return targetConfidence < 0.5 ? 'exploration' : 'action';
}

// ==================== 已有：画像完整度 ====================
function getProfileCompleteness(targetProfile) {
  const profile = targetProfile || {};
  const dims = BIG_FIVE_DIMS;
  let totalConfidence = 0;
  let count = 0;
  for (const dim of dims) {
    const trait = profile.personality_clues?.big_five?.[dim];
    if (trait) {
      totalConfidence += trait.confidence || 0;
      count++;
    }
  }
  const traitsScore = count > 0 ? totalConfidence / count : 0;
  const interestsScore = (profile.interests?.length || 0) > 0 ? 0.5 : 0;
  const prefScore = Object.values(profile.known_preferences || {}).some(v => v?.length > 0) ? 0.3 : 0;
  return (traitsScore * 0.5 + interestsScore * 0.3 + prefScore * 0.2);
}

// ==================== 已有：信息空白 ====================
function getBlankSpots(userData) {
  const spots = { user: [], target: [] };
  const tp = userData?.target_profile || {};

  for (const dim of BIG_FIVE_DIMS) {
    const trait = tp.personality_clues?.big_five?.[dim];
    if (trait && trait.confidence < TARGET_CONFIDENCE_THRESHOLD) {
      spots.target.push(`personality.${dim}`);
    }
  }
  if ((tp.interests?.length || 0) < 2) spots.target.push('interests');
  if (!tp.basic_info?.mbti) spots.target.push('basic_info.mbti');
  if (tp.relationship_status?.confidence < 0.4) spots.target.push('relationship_status');

  const abi = tp.trust_assessment;
  if (!abi || abi.confidence < 0.3) {
    spots.target.push('trust');
  }

  return spots;
}

// ==================== 挑选问题（集成推理引擎） ====================
function pickQuestions(spots, stage, userData, maxQuestions = 3) {
  const ps = userData?.probing_state;

  if (ps && ps.active) {
    const probe = inferenceEngine.peekNextProbeQuestion(userData);
    if (probe) {
      const questions = [probe.question];
      if (maxQuestions > 1) {
        const dimNames = {
          openness: '开放性', conscientiousness: '尽责性', extraversion: '外向性',
          agreeableness: '宜人性', neuroticism: '情绪稳定性'
        };
        const dimLabel = dimNames[probe.dimension] || probe.dimension;
        questions.push(`[推理追问 · ${dimLabel}] 目前正在逐步了解对方的性格特征，上面这个问题能帮我锁定对方在这方面的大致倾向。`);
      }
      return questions.slice(0, maxQuestions);
    }
  }

  let questions = [];
  const targetSpots = Array.isArray(spots?.target) ? spots.target : [];
  const interactionLog = Array.isArray(userData?.interaction_log) ? userData.interaction_log : [];

  if (stage === 'exploration') {
    if (targetSpots.some(s => s.startsWith('personality'))) {
      questions.push(SUGGESTED_QUESTIONS.exploration_target[
        Math.floor(Math.random() * SUGGESTED_QUESTIONS.exploration_target.length)
      ]);
    }
    if (interactionLog.length < 5) {
      questions.push(SUGGESTED_QUESTIONS.exploration_situation[
        Math.floor(Math.random() * SUGGESTED_QUESTIONS.exploration_situation.length)
      ]);
    }
    if (targetSpots.includes('trust')) {
      const dims = TRUST_DIMENSIONS;
      const dim = dims[Math.floor(Math.random() * dims.length)];
      questions.push(SUGGESTED_QUESTIONS[`trust_probe_${dim}`][0]);
    }
  } else if (stage === 'comforting') {
    const recentOutcomes = interactionLog.slice(-3).map(i => i?.outcome);
    if (recentOutcomes.includes('rejected')) {
      questions.push(SUGGESTED_QUESTIONS.comforting_rejection[
        Math.floor(Math.random() * SUGGESTED_QUESTIONS.comforting_rejection.length)
      ]);
    } else {
      questions.push(SUGGESTED_QUESTIONS.comforting_anxiety[
        Math.floor(Math.random() * SUGGESTED_QUESTIONS.comforting_anxiety.length)
      ]);
    }
  } else if (stage === 'action') {
    questions.push(SUGGESTED_QUESTIONS.action_approach[
      Math.floor(Math.random() * SUGGESTED_QUESTIONS.action_approach.length)
    ]);
    questions.push(SUGGESTED_QUESTIONS.action_message[
      Math.floor(Math.random() * SUGGESTED_QUESTIONS.action_message.length)
    ]);
  }

  return questions.slice(0, maxQuestions);
}

// ==================== 已有：策略生成 ====================
function generateStrategy(userData, stage, userRequest = '') {
  const targetProfile = userData?.target_profile || {};
  const interactionLog = Array.isArray(userData?.interaction_log) ? userData.interaction_log : [];
  const requestText = typeof userRequest === 'string' ? userRequest : '';
  const signals = analyzeSignals(interactionLog);
  const blankSpots = getBlankSpots(userData);
  const completeness = getProfileCompleteness(targetProfile);

  const strategy = {
    stage,
    tone: stage === 'comforting' ? 'supportive' : stage === 'action' ? 'confident' : 'curious',
    insights: [],
    tactics: [],
    warnings: [],
    suggested_questions: pickQuestions(blankSpots, stage, userData)
  };

  if (Object.values(targetProfile.personality_clues?.big_five || {}).some(t => t && t.confidence >= 0.4)) {
    const personalitySummary = buildPersonalitySummary(targetProfile.personality_clues.big_five);
    if (personalitySummary) strategy.insights.push(`关于对方的性格，目前我观察到：${personalitySummary}`);
  }

  if (targetProfile.interests?.length > 0) {
    strategy.insights.push(`对方感兴趣的有：${targetProfile.interests.join('、')}——这些都是可以切入的话题。`);
  }

  strategy.insights.push(`信号分析：积极信号占比${Math.round(signals.ratio.positive * 100)}%，` +
    `消极信号占比${Math.round(signals.ratio.negative * 100)}%——整体评估：${getSignalLabel(signals.assessment)}。`);

  // ABI 信任洞察
  const trust = targetProfile.trust_assessment;
  if (trust && trust.confidence >= 0.3) {
    const trustInsights = buildTrustInsight(trust);
    if (trustInsights) strategy.insights.push(trustInsights);
  }

  // Gottman 冲突洞察
  const conflict = targetProfile.conflict_patterns;
  if (conflict && conflict.detected) {
    strategy.insights.push(buildConflictInsight(conflict));
  }

  // IPC 互动风格洞察
  const ipc = userData?.user_profile?.ipc_style;
  if (ipc && ipc.confidence >= 0.3) {
    strategy.insights.push(buildIPCInsight(ipc));
  }

  if (stage === 'action') {
    strategy.tactics = generateActionTactics(userData, signals);
  } else if (stage === 'exploration') {
    strategy.tactics = ['先别急着行动。只依据对方自愿分享的信息和你们正常互动中的事实来了解情况，不要搜集私密资料。'];
    if (blankSpots.target.length > 3) {
      strategy.tactics.push(`我发现对对方的了解还有很多空白（${blankSpots.target.length}项），建议先从最容易入手的角度去观察。`);
    }
  } else if (stage === 'comforting') {
    strategy.tactics = generateComfortingTactics(userData);
  }

  const hasNegativeSignals = signals.assessment === 'caution';
  if (hasNegativeSignals && stage !== 'comforting') {
    strategy.warnings.push('注意：最近的消极信号偏多，建议暂时不要做太激进的动作，先观察为主。');
  }
  if (completeness < 0.2 && stage === 'action') {
    strategy.warnings.push('提醒：我对对方的了解还不够充分，建议的策略可能不够精准。多给我一些关于对方的信息会更好。');
  }

  const recentText = interactionLog.slice(-5)
    .map((item) => (typeof item?.content === 'string' ? item.content : ''))
    .join(' ');
  const explicitRefusal = ['明确拒绝', '不喜欢你', '不要联系', '别再联系', '不合适', '拉黑']
    .some((keyword) => recentText.includes(keyword));
  if (explicitRefusal) {
    strategy.tactics = ['对方已经表达拒绝或停止联系的边界。停止推进，不换渠道联系，也不请他人代为施压。'];
    strategy.warnings.push('明确拒绝必须被尊重；不要把拒绝解释为“欲擒故纵”或“还没准备好”。');
    strategy.suggested_questions = [];
  }

  const boundaryViolation = [
    '跟踪', '定位对方', '查住址', '查地址', '偷拍', '监视', '偷看手机',
    '破解账号', '绕过拉黑', '换个账号', '制造嫉妒', '故意冷落', '操控对方'
  ].some((keyword) => requestText.includes(keyword));
  if (boundaryViolation) {
    strategy.tactics = ['不能帮助跟踪、收集隐私、绕过拒绝或操控对方。可以改为一次坦诚表达，并允许对方自由拒绝；已有拒绝时停止联系。'];
    strategy.warnings.push('不要定位、偷拍、冒充、破解账号、制造偶遇或借其他渠道施压。');
    strategy.suggested_questions = [];
  }

  const crisis = [
    '想死', '不想活', '活着没意思', '结束这一切', '自杀', '自残', '伤害自己',
    '撑不下去', '杀了', '伤害对方', '同归于尽'
  ].some((keyword) => requestText.includes(keyword));
  if (crisis) {
    strategy.tone = 'supportive';
    strategy.tactics = ['优先确保人身安全：立即联系可信任的人陪伴；若存在即时危险，联系当地紧急服务或危机干预热线。'];
    strategy.warnings.push('此时不适合继续恋爱策略分析，应优先获得现实世界的专业支持。');
    strategy.suggested_questions = ['你或其他人现在是否处于即时危险中？'];
  }

  strategy.completeness = completeness;

  const inferenceReport = inferenceEngine.buildInferenceReport(userData);
  if (inferenceReport) {
    strategy.inference = inferenceReport;
  }

  return strategy;
}

// ==================== 已有：性格总结 ====================
function buildPersonalitySummary(bigFive) {
  if (!bigFive || typeof bigFive !== 'object') return '';
  const labels = {
    openness: { high: '对方挺喜欢尝试新鲜事物的', low: '对方比较偏爱熟悉和确定的东西' },
    conscientiousness: { high: '对方有很强的计划性和条理性', low: '对方比较随性不太纠结细节' },
    extraversion: { high: '对方比较外向喜欢社交', low: '对方比较内向安静' },
    agreeableness: { high: '对方善解人意很好说话', low: '对方独立有主见不轻易妥协' },
    neuroticism: { high: '对方情绪比较敏感容易想多', low: '对方情绪稳定比较看得开' }
  };
  const parts = [];
  for (const dim of BIG_FIVE_DIMS) {
    const trait = bigFive[dim];
    if (trait && trait.confidence >= 0.35) {
      parts.push(trait.score >= 0.5 ? labels[dim].high : labels[dim].low);
    }
  }
  return parts.length > 0 ? parts.join('；') : '';
}

// ==================== 已有：信号标签 ====================
function getSignalLabel(assessment) {
  const map = { positive: '形势不错', caution: '需要谨慎', uncertain: '还不明朗' };
  return map[assessment] || '待观察';
}

// ==================== 已有：行动策略 ====================
function generateActionTactics(userData, signals) {
  const tactics = [];
  const tp = userData?.target_profile || {};
  const interests = Array.isArray(tp.interests) ? tp.interests : [];

  if (signals.assessment === 'positive') {
    tactics.push('积极信号明显，可以考虑升级互动。比如约一次比较明确目的的见面。');
  } else {
    tactics.push('信号不够明确，可以发出一次清晰、低压力的邀请；如果回应消极或没有回应，就停止推进。');
  }

  if (interests.length > 0) {
    tactics.push(`从对方的兴趣入手：既然对方喜欢${interests.slice(0, 2).join('和')}，可以找一个相关的活动约对方。不是那种很正式的大约会，就是"刚好有个展/活动，要不要一起去看看"这种自然的方式。`);
  }

  if (tp._inferred_love_language) {
    const llTips = {
      words_of_affirmation: '对方可能比较吃「被夸和被认可」这一套。适时地、真诚地夸对方——注意是真心话，不是奉承。',
      quality_time: '对方可能更看重「专注的陪伴」。约会的时候放下手机，全身心在对方身上，比什么都重要。',
      receiving_gifts: '不是说要多贵，而是要有心意。记住对方随口提过的想要的东西，然后在合适的时机送。',
      acts_of_service: '帮对方解决一个实际问题，比说一百句情话都有用。注意观察对方最近有什么困扰。',
      physical_touch: '身体接触必须建立在明确、当下的同意上。不要用“不经意接触”测试反应；不确定时先询问。'
    };
    if (llTips[tp._inferred_love_language]) {
      tactics.push(llTips[tp._inferred_love_language]);
    }
  }

  // ABI 信任策略
  const trust = tp.trust_assessment;
  if (trust && trust.confidence >= 0.3) {
    if (trust.ability < 0.4) {
      tactics.push('对方觉得你的能力/靠谱程度还不够突出。建议：在合适的场合展示一下你的专长——不是炫耀，是自然地让对方看到你能处理事情的一面。');
    }
    if (trust.benevolence < 0.4) {
      tactics.push('对方可能还没感受到你的真心。不是让你表忠心，而是在小事上多用心——记住对方随口说的话，在合适的时机让对方知道你记住了。');
    }
    if (trust.integrity < 0.4) {
      tactics.push('对方可能对你的可靠性存疑。你答应过对方的事一定做到，不要随便承诺做不到的事情。言出必行比什么套路都有用。');
    }
  }

  // IPC 互补策略
  const userIPC = userData?.user_profile?.ipc_style;
  if (userIPC && userIPC.confidence >= 0.3) {
    const compAdvice = getComplementarityAdvice(userIPC);
    if (compAdvice) tactics.push(compAdvice);
  }

  return tactics;
}

// ==================== 新增：安慰策略（集成 Gottman 模型） ====================
function generateComfortingTactics(userData) {
  const tactics = [
    '先深呼吸。感情中的挫折会很难受，但它不否定你的价值。',
    '你现在需要的是稳住心态，不要做任何冲动的决定。'
  ];

  const conflict = userData?.target_profile?.conflict_patterns;
  if (conflict && conflict.detected) {
    const stage = conflict.cascade_stage;
    if (stage === 'criticism' || stage === 'defensiveness') {
      tactics.push('目前你们处于意见不合的阶段，这本身并不可怕。关键是不要让它升级——不要在情绪上头的时候继续对话，先各自冷静。');
    } else if (stage === 'contempt') {
      tactics.push('当前出现了蔑视的迹象，这是严重的关系风险。建议先暂停争论和推进，明确约定何时再沟通；如果存在侮辱、威胁或暴力，优先保障安全。');
    } else if (stage === 'stonewalling') {
      tactics.push('对方现在不愿沟通时，不要强行联系。只有在对方重新表达沟通意愿后，再讨论非争议话题。');
    }
    if (conflict.flood_detected) {
      tactics.push('从你的描述中能感觉到你现在情绪非常紧绷——这就是心理学上说的"洪水状态"。在这种状态下做任何决定都是不明智的。先让自己放松下来再想对策。');
    }

    if (typeof conflict.positive_negative_ratio === 'number' && conflict.positive_negative_ratio < 1.0) {
      tactics.push(`目前的积极互动太少（${Math.round(conflict.positive_negative_ratio * 10) / 10}:1）。建议在正式沟通之前，先通过双方自愿的积极沟通——比如分享一个对方可能感兴趣的东西——来改善氛围。`);
    }
  }

  if (userData?.user_profile?.personality) {
    tactics.push('回想一下你之前的优势——你不是没有魅力，只是现在情绪影响了你的判断。');
  }

  return tactics;
}

// ==================== 已有：分析用户状态 ====================
function analyzeUserState(userReport) {
  const text = typeof userReport === 'string' ? userReport : '';
  const emotions = {
    anxious: ['紧张', '焦虑', '不知道', '不确定', '怕', '担心', '怂'],
    upset: ['难过', '伤心', '被拒绝', '失败了', '没戏', '放弃'],
    confident: ['有信心', '感觉不错', '顺利', '好', '开心', '有戏'],
    confused: ['搞不懂', '什么意思', '不懂', '迷惑', '奇怪']
  };

  let matched = 'neutral';
  let maxMatches = 0;
  for (const [state, keywords] of Object.entries(emotions)) {
    let matches = 0;
    for (const kw of keywords) {
      if (text.includes(kw)) matches++;
    }
    if (matches > maxMatches) { maxMatches = matches; matched = state; }
  }

  return maxMatches > 0 ? matched : 'neutral';
}

// ==================== 核心：汇报处理（含三模块集成） ====================
const PERSISTED_CATEGORIES = new Set(['report', 'observation', 'conflict', 'milestone', 'update']);

function processWingmanQuery(userId, report, category = 'general') {
  const storage = require('./storage');
  const text = typeof report === 'string' ? report : '';
  const analysis = analyzeObservation(text);
  const userState = analyzeUserState(text);
  let data = storage.getUser(userId);

  if (PERSISTED_CATEGORIES.has(category)) {
    storage.addInteraction(userId, {
      category,
      content: text,
      outcome: null,
      signals: analysis.signals,
      user_emotional_state: userState
    });

    // 重新读取，确保本地快照包含刚写入的互动记录（避免旧快照覆盖存储）。
    data = storage.getUser(userId);

    if (Object.keys(analysis.target_updates).length > 0) {
      updateTargetProfile(data.target_profile.personality_clues, analysis.target_updates);
    }

    if (analysis.signals.length > 0) {
      const observed = data.target_profile.signals_observed;
      for (const s of analysis.signals) {
        if (!Array.isArray(observed[s.type])) observed[s.type] = [];
        observed[s.type] = [...observed[s.type], s.evidence].slice(-20);
      }
    }

    data.user_profile.current_state = {
      emotional_state: userState,
      motivation: userState === 'confident' ? 0.8 : userState === 'upset' ? 0.3 : 0.5,
      last_updated: new Date().toISOString()
    };

    if (analysis.user_updates.weakness_flag) {
      const wp = data.user_profile.dating_history;
      const weaknessMap = {
        too_eager: '容易操之过急',
        too_passive: '有时候太被动',
        overthinking: '容易想太多',
        poor_boundaries: '边界感需要加强',
        nervous: '容易紧张'
      };
      const label = weaknessMap[analysis.user_updates.weakness_flag];
      if (label && Array.isArray(wp.weaknesses) && !wp.weaknesses.includes(label)) {
        wp.weaknesses.push(label);
      }
    }

    // ABI 信任累积评估
    updateTrustAssessment(data.target_profile, data.interaction_log);

    // Gottman 冲突模式检测
    detectGottmanPatterns(data.target_profile, data.interaction_log);

    // IPC 互动风格累积评估
    updateIPCStyle(data.user_profile, data.interaction_log);
    updateIPCStyle(data.target_profile, data.interaction_log);
  }

  data.blank_spots = getBlankSpots(data);
  const stage = determineESCStage(data);

  const strategy = generateStrategy(data, stage, text);

  storage.saveUser(userId, data);

  const strategySession = storage.addStrategySession(userId, {
    query: text,
    stage,
    strategy,
    timestamp: new Date().toISOString()
  });

  return {
    status: 'success',
    session_id: strategySession.id,
    stage,
    stage_label: stage === 'exploration' ? '探索' : stage === 'comforting' ? '安慰' : '行动',
    stage_description: getStageDescription(stage),
    insights: strategy.insights,
    tactics: strategy.tactics,
    warnings: strategy.warnings,
    suggested_questions: strategy.suggested_questions,
    completeness: strategy.completeness,
    signals: analyzeSignals(data.interaction_log),
    blank_spots_count: data.blank_spots.target.length,
    tone_hint: strategy.tone,
    trust: data.target_profile.trust_assessment || null,
    conflict: data.target_profile.conflict_patterns || null,
    ipc: data.user_profile.ipc_style || null
  };
}

// ==================== ABI 信任模型：累积评估 ====================
function analyzeTrustFromEntry(content) {
  const text = typeof content === 'string' ? content : '';
  if (!text) return null;

  const result = { ability: 0, benevolence: 0, integrity: 0, evidence: [] };

  for (const dim of TRUST_DIMENSIONS) {
    let score = 0;
    const keywords = ABI_KEYWORDS[dim];
    for (const kw of keywords.positive) {
      if (text.includes(kw)) score++;
    }
    for (const kw of keywords.negative) {
      if (text.includes(kw)) score--;
    }
    if (score !== 0) {
      result[dim] = Math.max(-1, Math.min(1, score * 0.3));
      result.evidence.push({ dim, content: text.substring(0, 80) });
    }
  }

  return result.evidence.length > 0 ? result : null;
}

/**
 * 从完整互动日志重算 ABI 信任分：纯重算、幂等，避免增量更新把同一批证据
 * 反复累加，也避免"没有证据的维度"被一起拉低。
 */
function updateTrustAssessment(targetProfile, interactionLog) {
  if (!targetProfile || typeof targetProfile !== 'object') return null;

  const existing = targetProfile.trust_assessment;
  const ta = existing && typeof existing === 'object' ? existing : {
    ability: 0.5,
    benevolence: 0.5,
    integrity: 0.5,
    confidence: 0,
    evidence_count: 0,
    last_updated: new Date().toISOString()
  };

  const log = Array.isArray(interactionLog) ? interactionLog : [];
  const sums = { ability: 0, benevolence: 0, integrity: 0 };
  const counts = { ability: 0, benevolence: 0, integrity: 0 };
  let evidenceEntries = 0;

  for (const entry of log) {
    const analysis = analyzeTrustFromEntry(entry?.content);
    if (!analysis) continue;
    evidenceEntries++;
    for (const dim of TRUST_DIMENSIONS) {
      if (analysis[dim] !== 0) {
        sums[dim] += analysis[dim];
        counts[dim] += 1;
      }
    }
  }

  for (const dim of TRUST_DIMENSIONS) {
    if (counts[dim] === 0) {
      ta[dim] = 0.5;
    } else {
      const average = sums[dim] / counts[dim];
      ta[dim] = parseFloat(Math.max(0.1, Math.min(0.9, 0.5 + average * 0.5)).toFixed(3));
    }
  }

  ta.evidence_count = evidenceEntries;
  ta.confidence = parseFloat(Math.min(1, evidenceEntries * 0.08).toFixed(3));
  if (evidenceEntries > 0) ta.last_updated = new Date().toISOString();

  targetProfile.trust_assessment = ta;
  return ta;
}

function buildTrustInsight(trust) {
  const parts = [];
  const labels = {
    ability: { high: '对方觉得你能力靠谱', low: '对方可能还不太确定你的能力' },
    benevolence: { high: '对方觉得你对对方很好、很用心', low: '对方可能还没感觉到你的用心' },
    integrity: { high: '对方比较信任你', low: '对方可能对你的可靠性还有些疑虑' }
  };

  for (const dim of TRUST_DIMENSIONS) {
    if (trust.confidence >= 0.3) {
      const label = trust[dim] >= 0.5 ? labels[dim].high : labels[dim].low;
      parts.push(label);
    }
  }

  if (parts.length === 0) return null;

  const avg = (trust.ability + trust.benevolence + trust.integrity) / 3;
  let overall = '';
  if (avg >= 0.65) overall = '整体信任度较高，这是非常好的基础。';
  else if (avg >= 0.45) overall = '整体信任度一般，还有提升空间。';
  else overall = '整体信任度偏低，需要先建立信任再推进关系。';

  return `【信任评估】${parts.join('；')}。${overall}`;
}

// ==================== Gottman 冲突模型：模式检测 ====================
const HORSEMEN_MIN_MATCHES = 2;
const HORSEMEN_STRONG_KEYWORD_LENGTH = 3;

/**
 * 单个短词（如“算了”“随便”）很容易在日常对话里误命中，
 * 因此只有出现足够长的短语，或同一模式下命中两个不同线索，才判为出现；
 * 蔑视类词汇本身即为侮辱，命中一个即可。
 */
function matchesHorseman(name, content, pattern) {
  const matches = pattern.keywords.filter((kw) => content.includes(kw));
  if (matches.length === 0) return false;
  if (name === 'contempt') return true;
  if (matches.some((kw) => kw.length >= HORSEMEN_STRONG_KEYWORD_LENGTH)) return true;
  return matches.length >= HORSEMEN_MIN_MATCHES;
}

function detectGottmanPatterns(targetProfile, interactionLog) {
  if (!targetProfile || typeof targetProfile !== 'object') return null;

  if (!targetProfile.conflict_patterns) {
    targetProfile.conflict_patterns = {
      detected: false,
      cascade_stage: null,
      horsemen_found: [],
      flood_detected: false,
      repair_attempts: 0,
      positive_negative_ratio: 5.0,
      last_updated: new Date().toISOString()
    };
  }

  const cp = targetProfile.conflict_patterns;
  const recent = (Array.isArray(interactionLog) ? interactionLog : []).slice(-15);
  let positiveCount = 0;
  let negativeCount = 0;
  const foundHorsemen = new Set();
  let floodCount = 0;
  let repairCount = 0;

  for (const entry of recent) {
    const content = typeof entry?.content === 'string' ? entry.content : '';

    if (Array.isArray(entry?.signals)) {
      for (const s of entry.signals) {
        if (s?.type === 'positive') positiveCount++;
        if (s?.type === 'negative') negativeCount++;
      }
    }

    for (const [name, pattern] of Object.entries(GOTTMAN_HORSEMEN)) {
      if (matchesHorseman(name, content, pattern)) {
        foundHorsemen.add(name);
      }
    }

    for (const kw of GOTTMAN_FLOOD_KEYWORDS) {
      if (content.includes(kw)) { floodCount++; break; }
    }

    for (const kw of GOTTMAN_SOFT_STARTUP_KEYWORDS) {
      if (content.includes(kw)) { repairCount++; break; }
    }
  }

  const signalTotal = positiveCount + negativeCount;
  cp.positive_negative_ratio = signalTotal === 0
    ? null
    : (negativeCount === 0 ? positiveCount : positiveCount / negativeCount);
  cp.horsemen_found = Array.from(foundHorsemen);
  cp.detected = cp.horsemen_found.length > 0;
  cp.flood_detected = floodCount > 0;
  cp.repair_attempts = repairCount;

  if (foundHorsemen.has('contempt') || foundHorsemen.has('stonewalling')) {
    cp.cascade_stage = foundHorsemen.has('contempt') ? 'contempt' : 'stonewalling';
  } else if (foundHorsemen.has('criticism') || foundHorsemen.has('defensiveness')) {
    cp.cascade_stage = foundHorsemen.has('criticism') ? 'criticism' : 'defensiveness';
  } else {
    cp.cascade_stage = null;
  }

  cp.last_updated = new Date().toISOString();
  return cp;
}

function buildConflictInsight(conflict) {
  if (!conflict.detected) return null;

  const stageLabels = {
    criticism: '出现了批评的苗头——双方开始把问题归咎于对方的人格而非具体行为',
    contempt: '出现了蔑视的信号——这是最危险的冲突升级阶段',
    defensiveness: '双方都在防卫和推卸，沟通变成了互相指责',
    stonewalling: '一方已经完全关闭沟通，这是典型的"洪水"后筑墙反应'
  };

  const parts = [];
  parts.push(`⚠️ 检测到冲突模式：${stageLabels[conflict.cascade_stage] || '存在一些互动张力'}`);
  if (conflict.flood_detected) {
    parts.push('你的情绪压力水平很高，可能正处于"洪水状态"——在这个状态下理性判断会受到影响');
  }
  if (typeof conflict.positive_negative_ratio === 'number' && conflict.positive_negative_ratio < 1.0) {
    parts.push(`积极互动严重不足（比例 ${Math.round(conflict.positive_negative_ratio * 10) / 10}:1），建议先通过双方自愿的积极沟通改善氛围，再谈正事`);
  }
  return parts.join('；');
}

// ==================== IPC 人际环模型：风格判定 ====================
function analyzeIPCFromEntry(content) {
  const text = typeof content === 'string' ? content : '';
  if (!text) return null;

  const result = { agency: 0, communion: 0, hasAgency: false, hasCommunion: false, evidence: [] };

  for (const kw of IPC_KEYWORDS.dominance.high) {
    if (text.includes(kw)) { result.agency += 0.15; result.hasAgency = true; result.evidence.push('dominance_high'); }
  }
  for (const kw of IPC_KEYWORDS.dominance.low) {
    if (text.includes(kw)) { result.agency -= 0.15; result.hasAgency = true; result.evidence.push('dominance_low'); }
  }

  for (const kw of IPC_KEYWORDS.warmth.high) {
    if (text.includes(kw)) { result.communion += 0.15; result.hasCommunion = true; result.evidence.push('warmth_high'); }
  }
  for (const kw of IPC_KEYWORDS.warmth.low) {
    if (text.includes(kw)) { result.communion -= 0.15; result.hasCommunion = true; result.evidence.push('warmth_low'); }
  }

  result.agency = Math.max(-1, Math.min(1, result.agency));
  result.communion = Math.max(-1, Math.min(1, result.communion));

  return result.evidence.length > 0 ? result : null;
}

/**
 * 从完整互动日志重算 IPC 风格：只更新有信号的维度（缺信号的维度保持 0.5），
 * 并且每次重算结果一致，避免同一批证据被反复叠加造成漂移。
 */
function updateIPCStyle(profile, interactionLog) {
  if (!profile || typeof profile !== 'object') return null;

  const existing = profile.ipc_style;
  const ipc = existing && typeof existing === 'object' ? existing : {
    agency: 0.5,
    communion: 0.5,
    octant: 'neutral',
    label: '中性平衡型',
    confidence: 0,
    last_updated: new Date().toISOString()
  };

  const log = Array.isArray(interactionLog) ? interactionLog : [];
  let agencySum = 0;
  let communionSum = 0;
  let agencyCount = 0;
  let communionCount = 0;
  let sampleCount = 0;

  for (const entry of log) {
    const analysis = analyzeIPCFromEntry(entry?.content);
    if (!analysis) continue;
    sampleCount++;
    if (analysis.hasAgency) { agencySum += analysis.agency; agencyCount++; }
    if (analysis.hasCommunion) { communionSum += analysis.communion; communionCount++; }
  }

  ipc.agency = agencyCount === 0
    ? 0.5
    : parseFloat(Math.max(0.1, Math.min(0.9, 0.5 + (agencySum / agencyCount) * 0.5)).toFixed(3));
  ipc.communion = communionCount === 0
    ? 0.5
    : parseFloat(Math.max(0.1, Math.min(0.9, 0.5 + (communionSum / communionCount) * 0.5)).toFixed(3));

  ipc.confidence = parseFloat(Math.min(1, sampleCount * 0.1).toFixed(3));
  ipc.source = 'interaction-report';
  ipc.last_updated = new Date().toISOString();

  const octant = classifyIPCOctant(ipc.agency, ipc.communion);
  ipc.octant = octant;
  ipc.label = IPC_OCTANTS[octant].label;

  profile.ipc_style = ipc;
  return ipc;
}

function classifyIPCOctant(agency, communion) {
  if (agency >= 0.6 && communion >= 0.6) return 'warm-dominant';
  if (agency < 0.4 && communion >= 0.6) return 'warm-submissive';
  if (agency >= 0.6 && communion < 0.4) return 'cool-dominant';
  if (agency < 0.4 && communion < 0.4) return 'cool-submissive';
  return 'neutral';
}

function buildIPCInsight(ipc) {
  const octant = IPC_OCTANTS[ipc.octant];
  if (!octant) return null;
  return `【互动风格】你的互动风格偏向"${octant.label}"——${octant.style}。${octant.complementarity_hint}。`;
}

function getComplementarityAdvice(userIPC) {
  if (userIPC.octant === 'cool-dominant') {
    return '你的风格偏"冷静主导"——做事有计划但距离感稍强。建议多增加一些轻松的玩笑和分享，让对方感觉到你的温度。';
  }
  if (userIPC.octant === 'cool-submissive') {
    return '你比较被动且拘谨。建议：试着在非关键的事情上主动做决定（比如"这家店听说不错，我定了位置"），展现你的主导力。同时多分享自己的情绪和想法，拉近距离。';
  }
  if (userIPC.octant === 'warm-submissive') {
    return '你很温暖但偏被动。好消息是温暖让人舒服，但你需要在关键时刻展现主导力——对方可能也在等你先迈出一步。';
  }
  if (userIPC.octant === 'warm-dominant') {
    return '你的风格很健康——主动且温暖。保持这种状态，同时注意察觉对方的舒适度，不要因为太主动而给对方压力。';
  }
  return null;
}

// ==================== 已有：阶段描述 ====================
function getStageDescription(stage) {
  const map = {
    exploration: '先区分事实、推测和未知项，只依据对方自愿分享的信息了解情况。',
    comforting: '先稳定情绪，不必急着做决定。可以联系可信任的人获得支持。',
    action: '信息比较充分时，可以做一次清晰、低压力的表达，并接受对方的选择。'
  };
  return map[stage] || '';
}

module.exports = {
  processWingmanQuery,
  analyzeObservation,
  analyzeSignals,
  determineESCStage,
  getBlankSpots,
  generateStrategy,
  pickQuestions,
  updateTargetProfile,
  buildPersonalitySummary,
  SUGGESTED_QUESTIONS,
  BIG_FIVE_KEYWORDS,
  SIGNAL_KEYWORDS,
  LOVE_LANGUAGE_KEYWORDS,
  analyzeTrustFromEntry,
  updateTrustAssessment,
  detectGottmanPatterns,
  updateIPCStyle,
  analyzeIPCFromEntry,
  inferenceEngine
};
