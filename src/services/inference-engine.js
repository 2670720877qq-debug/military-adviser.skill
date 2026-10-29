const BIG_FIVE_DIMS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];

const TARGET_CONFIDENCE_THRESHOLD = 0.4;
const MAX_PROBING_ROUNDS = 10;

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

const PROBE_QUESTIONS = {
  openness: {
    tier1: [
      '对方平时喜欢尝试新鲜事物吗？比如新开的餐厅、没去过的地方，对方是主动想去的那个还是别人拉着才去的？',
      '你觉得对方是那种喜欢探索未知的人吗？比如会不会对没吃过的东西很感兴趣？',
      '对方有没有表现出对艺术、设计或者创意类东西的兴趣？'
    ],
    tier2: [
      '你注意到没有——对方有没有去过什么比较小众的展览或者独立书店之类的？这个很能说明一个人的开放度。',
      '对方对旅行是什么态度？是更喜欢去熟悉的地方放松，还是对陌生的地方充满好奇？',
      '对方听哪种音乐？是比较主流的流行歌，还是比较有特色的独立音乐或小众乐队？'
    ]
  },
  conscientiousness: {
    tier1: [
      '对方做事有计划性吗？比如周末出门是提前安排好，还是睡醒了再想？',
      '你觉得对方是那种凡事都喜欢提前规划的人，还是比较随性、说走就走的类型？',
      '对方对时间和约会有没有什么特别的讲究？比如会不会准时、会不会提前确认细节？'
    ],
    tier2: [
      '你观察过对方的办公桌或者房间没有？是比较整洁有条理的那种，还是随意放松的风格？',
      '对方做决定的时候会考虑很久吗？还是想到了就直接去做？',
      '对方有没有跟你抱怨过别人迟到或者做事不靠谱？这能反映对方自己对秩序的要求。'
    ]
  },
  extraversion: {
    tier1: [
      '对方是喜欢热闹的人吗？比如聚会的时候是那种活跃气氛的人，还是比较安静的？',
      '对方的朋友多不多？平时会不会经常跟朋友出去玩？',
      '聊天的时候对方话多吗？是那种很会找话题的人，还是需要别人带着聊？'
    ],
    tier2: [
      '对方会不会主动约朋友出去玩？还是更多是别人约对方对方才去的？',
      '周末对方更倾向于跟一群人出去玩，还是一个人或者跟一两个密友待着？',
      '你注意到没有——在需要发言或者表达自己的场合，对方是主动的还是被动的？'
    ]
  },
  agreeableness: {
    tier1: [
      '对方性格里有没有比较柔和的一面？比如是不是那种会主动关心别人的人？',
      '在冲突或者意见不合的时候，对方一般是坚持自己的观点，还是容易妥协为别人考虑？',
      '你觉得对方是那种"好说话"的类型，还是比较有主见不轻易让步的？'
    ],
    tier2: [
      '你有没有见过对方拒绝别人的请求？或者对方是不是那种不太会说"不"的人？',
      '对方跟朋友相处的时候，是更多地照顾别人的感受，还是更敢于表达自己的需求？',
      '有没有什么小事能看出对方的同理心？比如对服务生的态度、对小动物的态度之类的。'
    ]
  },
  neuroticism: {
    tier1: [
      '对方情绪稳定吗？会不会容易被小事影响心情？',
      '你有没有注意到对方会有焦虑的时候？比如面对不确定性的时候会不会反复确认？',
      '对方是不是那种比较敏感、容易想多的人？还是心态比较稳、看得开的类型？'
    ],
    tier2: [
      '对方遇到压力的时候是什么反应？是能比较冷静地处理，还是会显得很紧张？',
      '对方有没有跟你提过失眠、容易烦躁或者情绪波动比较大的时候？',
      '你观察过吗——对方是不是那种会因为一条消息没回就想很多的性格？'
    ]
  },
  interests: {
    tier1: [
      '说回对方的爱好——除了你已经知道的，对方还有没有什么固定喜欢做的事情？',
      '对方周末最常去什么地方？这个能透露对方真正的兴趣方向。'
    ],
    tier2: [
      '你注意到对方最近有没有在追什么剧、看什么书或者关注什么博主？这些很能说明对方当下的兴趣点。',
      '对方有没有什么想做但一直没机会做的事？知道这种"未完成的心愿"能帮你找到很好的切入点。'
    ]
  },
  relationship_status: {
    tier1: [
      '你们现在到底是什么关系阶段？你觉得对方把你当普通朋友还是有点不一样？',
      '对方目前是否有伴侣或暧昧对象——这个信息是对方自愿告诉你的吗？'
    ],
    tier2: [
      '对方有没有跟你说过对方对感情的看法？比如想找什么样的人、对现在的感情生活满不满意？',
      '你有没有注意到对方对你的态度跟对其他人有什么不一样的地方？哪怕是很小的细节。'
    ]
  },
  trust: {
    tier1: [
      '你觉得对方信任你吗？对方会不会跟你分享一些比较私人的事情或者困扰？',
      '对方有没有在需要帮忙的时候第一个想到你？或者在遇到困难的时候主动找你？'
    ],
    tier2: [
      '你有没有答应过对方什么事然后做到了？或者反过来——有没有让对方失望过？',
      '对方跟你说话的语气，跟对方和其他人说话的语气，有什么不同吗？'
    ]
  }
};

function analyzeAnswer(content, dimension) {
  const text = typeof content === 'string' ? content : '';
  if (dimension === 'interests') {
    return { dimension, evidence: text, type: 'interests' };
  }
  if (dimension === 'relationship_status') {
    return { dimension, evidence: text, type: 'relationship_status' };
  }
  if (dimension === 'trust') {
    return { dimension, evidence: text, type: 'trust' };
  }

  const keywords = BIG_FIVE_KEYWORDS[dimension];
  if (!keywords) return null;

  let highScore = 0, lowScore = 0;
  for (const kw of keywords.high) {
    if (text.includes(kw)) highScore++;
  }
  for (const kw of keywords.low) {
    if (text.includes(kw)) lowScore++;
  }

  if (highScore === 0 && lowScore === 0) return null;

  return {
    dimension,
    score: Math.max(0.1, Math.min(0.9, 0.5 + (highScore - lowScore) / ((highScore + lowScore) * 4))),
    confidence: Math.min(0.5, (highScore + lowScore) * 0.12),
    evidence: text
  };
}

function initProbingState() {
  return {
    active: false,
    phase: 'big_five',
    dimension_queue: [],
    completed_dimensions: [],
    current_dimension: null,
    current_tier: 1,
    probing_history: [],
    total_rounds: 0,
    max_rounds: MAX_PROBING_ROUNDS,
    last_question: ''
  };
}

function buildDimensionQueue(targetProfile) {
  const profile = targetProfile || {};
  const dimScores = BIG_FIVE_DIMS.map(dim => {
    const trait = profile.personality_clues?.big_five?.[dim];
    return {
      dim,
      confidence: trait?.confidence || 0,
      score: trait?.score || 0.5
    };
  });

  dimScores.sort((a, b) => a.confidence - b.confidence);

  const queue = dimScores
    .filter(d => d.confidence < TARGET_CONFIDENCE_THRESHOLD)
    .map(d => d.dim);

  return queue;
}

function getNextProbeQuestion(userData) {
  const ps = userData?.probing_state;
  const tp = userData?.target_profile || {};

  if (!ps || !ps.active) {
    return null;
  }

  if (ps.total_rounds >= ps.max_rounds) {
    ps.active = false;
    return null;
  }

  if (ps.phase === 'big_five') {
    if (ps.dimension_queue.length === 0) {
      ps.dimension_queue = buildDimensionQueue(tp);
      if (ps.dimension_queue.length === 0) {
        ps.phase = 'interests';
        ps.dimension_queue = [];
        return getNextProbeQuestion(userData);
      }
    }

    ps.current_dimension = ps.dimension_queue.shift();
    const dim = ps.current_dimension;

    const trait = tp.personality_clues?.big_five?.[dim];
    if (trait && trait.confidence >= TARGET_CONFIDENCE_THRESHOLD) {
      ps.current_dimension = null;
      return getNextProbeQuestion(userData);
    }

    ps.current_tier = 1;
    const questions = PROBE_QUESTIONS[dim].tier1;
    const question = questions[ps.probing_history.length % questions.length];
    ps.last_question = question;
    return question;
  }

  if (ps.phase === 'interests') {
    if ((tp.interests?.length || 0) < 2) {
      ps.current_dimension = 'interests';
      const questions = PROBE_QUESTIONS.interests.tier1;
      const question = questions[ps.probing_history.length % questions.length];
      ps.last_question = question;
      return question;
    }
    ps.phase = 'relationship_status';
    return getNextProbeQuestion(userData);
  }

  if (ps.phase === 'relationship_status') {
    const rs = tp.relationship_status;
    if (rs && rs.confidence < 0.4) {
      ps.current_dimension = 'relationship_status';
      const questions = PROBE_QUESTIONS.relationship_status.tier1;
      const question = questions[ps.probing_history.length % questions.length];
      ps.last_question = question;
      return question;
    }
    ps.phase = 'trust';
    return getNextProbeQuestion(userData);
  }

  if (ps.phase === 'trust') {
    const abi = tp.trust_assessment;
    if (abi && abi.confidence < 0.3) {
      ps.current_dimension = 'trust';
      const questions = PROBE_QUESTIONS.trust.tier1;
      const question = questions[ps.probing_history.length % questions.length];
      ps.last_question = question;
      return question;
    }
    ps.active = false;
    return null;
  }

  ps.active = false;
  return null;
}

/**
 * 只读版本：在不修改用户画像的前提下，预演"下一个追问会是什么"。
 * 策略生成（/report、/insight、/strategy）只能用它，避免悄悄消耗追问队列。
 */
function peekNextProbeQuestion(userData) {
  const ps = userData?.probing_state;
  if (!ps || !ps.active) return null;

  const snapshot = JSON.parse(JSON.stringify(userData));
  const question = getNextProbeQuestion(snapshot);
  if (!question) return null;

  return {
    question,
    dimension: snapshot.probing_state.current_dimension
  };
}

function getFollowUpQuestion(userData, dimension) {
  const ps = userData?.probing_state;
  const tp = userData?.target_profile || {};
  if (!ps) return null;

  if (dimension === 'interests' && PROBE_QUESTIONS.interests) {
    const questions = PROBE_QUESTIONS.interests.tier2;
    return questions[ps.probing_history.length % questions.length];
  }
  if (dimension === 'relationship_status' && PROBE_QUESTIONS.relationship_status) {
    const questions = PROBE_QUESTIONS.relationship_status.tier2;
    return questions[ps.probing_history.length % questions.length];
  }
  if (dimension === 'trust' && PROBE_QUESTIONS.trust) {
    const questions = PROBE_QUESTIONS.trust.tier2;
    return questions[ps.probing_history.length % questions.length];
  }

  const trait = tp.personality_clues?.big_five?.[dimension];
  if (trait && trait.confidence < TARGET_CONFIDENCE_THRESHOLD) {
    ps.current_tier = 2;
    const questions = PROBE_QUESTIONS[dimension]?.tier2;
    if (!Array.isArray(questions) || questions.length === 0) return null;
    return questions[ps.probing_history.length % questions.length];
  }

  return null;
}

function processProbeAnswer(userData, answer) {
  const ps = userData?.probing_state;
  const tp = userData?.target_profile || {};

  if (!ps || !ps.active) {
    return { message: '当前没有进行中的追问', probing_ended: true };
  }

  const dimension = ps.current_dimension;

  const analysis = analyzeAnswer(answer, dimension);

  if (!Array.isArray(ps.probing_history)) ps.probing_history = [];

  ps.probing_history.push({
    question: ps.last_question,
    answer,
    dimension,
    analyzed: analysis,
    timestamp: new Date().toISOString()
  });

  ps.total_rounds++;

  if (analysis && analysis.type === 'interests') {
    if (!Array.isArray(tp.interests)) tp.interests = [];
    const potentialInterests = extractInterestsFromAnswer(answer);
    for (const interest of potentialInterests) {
      if (!tp.interests.includes(interest)) {
        tp.interests.push(interest);
      }
    }
  } else if (analysis && analysis.type === 'relationship_status') {
    if (!tp.relationship_status) tp.relationship_status = { current: 'unknown', confidence: 0, evidence: [] };
    tp.relationship_status.confidence = Math.min(0.8, (tp.relationship_status.confidence || 0) + 0.2);
    if (!Array.isArray(tp.relationship_status.evidence)) tp.relationship_status.evidence = [];
    tp.relationship_status.evidence.push(answer);
  } else if (analysis && analysis.type === 'trust') {
    if (!tp.trust_assessment) {
      tp.trust_assessment = { ability: 0.5, benevolence: 0.5, integrity: 0.5, confidence: 0, evidence_count: 0 };
    }
    tp.trust_assessment.confidence = Math.min(0.8, (tp.trust_assessment.confidence || 0) + 0.15);
    tp.trust_assessment.evidence_count = (tp.trust_assessment.evidence_count || 0) + 1;
  } else if (analysis && analysis.dimension) {
    const trait = tp.personality_clues?.big_five?.[analysis.dimension];
    if (trait) {
      const totalEvidence = (trait.evidence?.length || 0) + 1;
      trait.score = parseFloat(((trait.score * (trait.evidence?.length || 0) + analysis.score) / totalEvidence).toFixed(3));
      trait.confidence = parseFloat(Math.min(1, trait.confidence + analysis.confidence).toFixed(3));
      if (!Array.isArray(trait.evidence)) trait.evidence = [];
      trait.evidence.push(analysis.evidence);
    }
  }

  if (analysis && analysis.dimension && BIG_FIVE_DIMS.includes(analysis.dimension)) {
    const trait = tp.personality_clues?.big_five?.[analysis.dimension];
    if (trait && trait.confidence >= TARGET_CONFIDENCE_THRESHOLD) {
      if (!Array.isArray(ps.completed_dimensions)) ps.completed_dimensions = [];
      if (!ps.completed_dimensions.includes(analysis.dimension)) {
        ps.completed_dimensions.push(analysis.dimension);
      }
      ps.current_dimension = null;
    } else {
      const fq = getFollowUpQuestion(userData, analysis.dimension);
      if (fq) {
        ps.last_question = fq;
        return {
          message: '追问',
          follow_up_question: fq,
          dimension: analysis.dimension,
          confidence: trait.confidence,
          probing_ended: false
        };
      }
    }
  }

  const nextQuestion = getNextProbeQuestion(userData);

  if (!nextQuestion) {
    ps.active = false;
    return {
      message: '追问完成',
      probing_ended: true,
      summary: buildProbingSummary(userData)
    };
  }

  return {
    message: '下一轮追问',
    next_question: nextQuestion,
    dimension: ps.current_dimension,
    probing_ended: false,
    progress: {
      rounds: ps.total_rounds,
      max_rounds: ps.max_rounds,
      completed_dimensions: ps.completed_dimensions
    }
  };
}

function startProbing(userData) {
  if (!userData || typeof userData !== 'object') {
    return { started: false, message: '画像数据不可用' };
  }
  if (!userData.probing_state || typeof userData.probing_state !== 'object') {
    userData.probing_state = initProbingState();
  }

  const ps = userData.probing_state;
  ps.active = true;
  ps.phase = 'big_five';
  ps.dimension_queue = buildDimensionQueue(userData.target_profile);
  ps.completed_dimensions = [];
  ps.probing_history = [];
  ps.total_rounds = 0;
  ps.current_dimension = null;
  ps.current_tier = 1;

  if (ps.dimension_queue.length === 0) {
    ps.phase = 'interests';
  }

  const question = getNextProbeQuestion(userData);

  if (!question) {
    return { started: false, message: '所有维度已经足够清晰，无需追问' };
  }

  return {
    started: true,
    first_question: question,
    dimension: ps.current_dimension,
    total_gaps: ps.dimension_queue.length + 1
  };
}

function buildProbingSummary(userData) {
  const tp = userData?.target_profile || {};
  const ps = userData?.probing_state || {};
  const history = Array.isArray(ps.probing_history) ? ps.probing_history : [];

  const parts = [];

  for (const dim of BIG_FIVE_DIMS) {
    const trait = tp.personality_clues?.big_five?.[dim];
    if (trait && trait.confidence >= TARGET_CONFIDENCE_THRESHOLD) {
      const dimNames = {
        openness: '开放性',
        conscientiousness: '尽责性',
        extraversion: '外向性',
        agreeableness: '宜人性',
        neuroticism: '情绪稳定性'
      };
      const tendency = trait.score >= 0.55 ? '偏高' : trait.score <= 0.45 ? '偏低' : '中等';
      parts.push(`${dimNames[dim]}：${tendency}（置信度 ${Math.round(trait.confidence * 100)}%）`);
    } else {
      const dimNames = {
        openness: '开放性',
        conscientiousness: '尽责性',
        extraversion: '外向性',
        agreeableness: '宜人性',
        neuroticism: '情绪稳定性'
      };
      parts.push(`${dimNames[dim]}：信息不足`);
    }
  }

  let interestsNote = '';
  if (tp.interests?.length > 0) {
    interestsNote = `兴趣：${tp.interests.join('、')}`;
  } else {
    interestsNote = '兴趣：信息不足';
  }

  return {
    big_five_summary: parts,
    interests: interestsNote,
    total_questions: history.length,
    probing_history: history.map(h => ({
      question: h?.question,
      answer: h?.answer,
      dimension: h?.dimension
    }))
  };
}

function extractInterestsFromAnswer(answer) {
  const text = typeof answer === 'string' ? answer : '';
  const interestKeywords = [
    '咖啡', '摄影', '拍照', '画画', '画', '瑜伽', '健身', '跑步', '游泳', '爬山',
    '烘焙', '做菜', '烹饪', '美食', '探店', '看展', '逛博物馆', '逛美术馆',
    '电影', '追剧', '看剧', '动漫', '游戏', '打游戏', '剧本杀', '密室逃脱',
    '露营', '徒步', '骑行', '滑雪', '冲浪', '跳舞', '唱歌', '弹琴', '钢琴',
    '吉他', '看书', '读书', '写作', '书法', '插花', '养花', '宠物', '养猫',
    '养狗', '手工', 'DIY', '手账', '穿搭', '时尚', '美妆', '旅行', '旅游',
    '日料', '火锅', '烧烤', '奶茶', '甜点', '喝酒', '品酒', '茶', '手办',
    '电竞', '篮球', '足球', '网球', '羽毛球', '桌游', '脱口秀', 'livehouse',
    '音乐节', '演唱会', '话剧', '舞台剧'
  ];

  const found = [];
  for (const kw of interestKeywords) {
    if (text.includes(kw) && !found.includes(kw)) {
      found.push(kw);
    }
  }
  return found.slice(0, 3);
}

function buildInferenceReport(userData) {
  const tp = userData?.target_profile || {};
  const ps = userData?.probing_state;

  if (!ps || !Array.isArray(ps.probing_history) || ps.probing_history.length === 0) {
    return null;
  }

  const confirmedDimensions = [];
  for (const dim of BIG_FIVE_DIMS) {
    const trait = tp.personality_clues?.big_five?.[dim];
    if (trait && trait.confidence >= TARGET_CONFIDENCE_THRESHOLD) {
      confirmedDimensions.push(dim);
    }
  }

  const unconfirmedDimensions = [];
  for (const dim of BIG_FIVE_DIMS) {
    const trait = tp.personality_clues?.big_five?.[dim];
    if (!trait || trait.confidence < TARGET_CONFIDENCE_THRESHOLD) {
      unconfirmedDimensions.push(dim);
    }
  }

  return {
    confirmed_dimensions: confirmedDimensions,
    unconfirmed_dimensions: unconfirmedDimensions,
    probing_history: ps.probing_history,
    total_rounds: ps.total_rounds,
    trusting_progress: tp.trust_assessment?.confidence || 0,
    relationship_clarity: tp.relationship_status?.confidence || 0
  };
}

module.exports = {
  initProbingState,
  startProbing,
  processProbeAnswer,
  getNextProbeQuestion,
  peekNextProbeQuestion,
  analyzeAnswer,
  buildInferenceReport,
  buildProbingSummary,
  buildDimensionQueue,
  PROBE_QUESTIONS,
  TARGET_CONFIDENCE_THRESHOLD,
  BIG_FIVE_DIMS
};
