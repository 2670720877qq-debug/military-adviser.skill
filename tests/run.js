const http = require('http');
const { createApp } = require('../src/app');

let BASE_URL;
const USER_ID = 'bro_test_' + Date.now();

function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: { 'Content-Type': 'application/json' }
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  BASE_URL = `http://127.0.0.1:${server.address().port}`;

  console.log('=== 恋爱军师 Wingman SKILL - 测试套件 ===\n');
  let passed = 0, failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ ${name}: ${err.message}`);
      failed++;
    }
  }

  await test('健康检查', async () => {
    const res = await request('GET', '/health');
    if (res.status !== 200 || res.body.status !== 'ok') throw new Error('健康检查失败');
  });

  await test('OpenAPI 规范可访问', async () => {
    const res = await request('GET', '/openapi.yaml');
    if (res.status !== 200) throw new Error('OpenAPI 不可访问');
  });

  await test('汇报进展 — 正向信号事件', async () => {
    const res = await request('POST', '/api/v1/wingman/report', {
      user_id: USER_ID,
      content: '今天部门聚餐她坐我旁边，主动跟我说了好几次话，还问了我周末有没有安排。散场时别人都说拜拜就走了，她特意回头跟我说"下周见"。'
    });
    if (res.status !== 201) throw new Error(`状态码 ${res.status}`);
    if (!res.body.stage) throw new Error('缺少 stage 字段');
    if (!res.body.insights || !res.body.tactics) throw new Error('缺少策略输出');
    if (res.body.stage === 'exploration') {
      if (!res.body.suggested_questions || res.body.suggested_questions.length === 0) {
        throw new Error('探索阶段应有追问');
      }
    }
  });

  await test('汇报进展 — 消极信号事件', async () => {
    const uid2 = USER_ID + '_negative';
    const res = await request('POST', '/api/v1/wingman/report', {
      user_id: uid2,
      content: '给她发消息已读不回，在公司遇见她也装作没看见。我好难过，感觉没戏了。'
    });
    if (res.status !== 201) throw new Error(`状态码 ${res.status}`);
    if (!res.body.stage) throw new Error('缺少 stage');
  });

  await test('记录观察', async () => {
    const res = await request('POST', '/api/v1/wingman/observe', {
      user_id: USER_ID,
      content: '她今天穿了一双新球鞋，似乎是限量款，她好像挺喜欢潮牌的？',
      tags: ['fashion', 'observation']
    });
    if (res.status !== 201) throw new Error(`状态码 ${res.status}`);
  });

  await test('获取军师洞察（不带query）', async () => {
    const res = await request('POST', '/api/v1/wingman/insight', {
      user_id: USER_ID
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!res.body.stage) throw new Error('缺少 stage');
    if (res.body.blank_spots === undefined) throw new Error('缺少 blank_spots');
  });

  await test('获取军师洞察（带query）', async () => {
    const res = await request('POST', '/api/v1/wingman/insight', {
      user_id: USER_ID,
      query: '我该约她周末去看电影吗？'
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
  });

  await test('获取策略建议', async () => {
    const res = await request('POST', '/api/v1/wingman/strategy', {
      user_id: USER_ID,
      scenario: '想约她周末出去玩'
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!res.body.stage) throw new Error('缺少 stage');
  });

  await test('约会方案推荐', async () => {
    const res = await request('POST', '/api/v1/wingman/date-plan', {
      user_id: USER_ID,
      occasion: 'weekend'
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!Array.isArray(res.body.recommendations)) throw new Error('缺少推荐列表');
    if (res.body.recommendations.length === 0) throw new Error('推荐列表为空');
  });

  await test('聊天话术建议 — 带草稿', async () => {
    const res = await request('POST', '/api/v1/wingman/message-tips', {
      user_id: USER_ID,
      context: '她刚发消息说周末可能有空',
      draft_message: '太好了！那我们去吃你说的那家意大利菜吧？然后还可以去看个电影，最近新上了一部文艺片，你不是一直想看的吗？然后晚上还可以去江边散步，怎么样？'
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!Array.isArray(res.body.tips)) throw new Error('缺少 tips');
  });

  await test('聊天话术建议 — 不带草稿', async () => {
    const res = await request('POST', '/api/v1/wingman/message-tips', {
      user_id: USER_ID
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!res.body.golden_rule) throw new Error('缺少 golden_rule');
  });

  await test('军师打气', async () => {
    const res = await request('POST', '/api/v1/wingman/pep-talk', {
      user_id: USER_ID
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!res.body.pep_talk || res.body.pep_talk.length < 10) throw new Error('pep_talk 内容太短');
  });

  await test('获取完整画像', async () => {
    const res = await request('GET', `/api/v1/wingman/profile?user_id=${USER_ID}`);
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!res.body.user_profile || !res.body.target_profile) throw new Error('缺少画像');
    if (!res.body.signals) throw new Error('缺少信号分析');
    if (!res.body.stage) throw new Error('缺少阶段');
  });

  await test('更新目标画像', async () => {
    const res = await request('PUT', '/api/v1/wingman/update-target', {
      user_id: USER_ID,
      updates: {
        name: '小美',
        interests: ['咖啡', '摄影'],
        preferences: { food: ['日料', '火锅'] }
      }
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
  });

  await test('获取互动历史', async () => {
    const res = await request('GET', `/api/v1/wingman/history?user_id=${USER_ID}&limit=5`);
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (!Array.isArray(res.body.interactions)) throw new Error('缺少互动列表');
  });

  await test('参数校验 — 缺少 user_id', async () => {
    const res = await request('POST', '/api/v1/wingman/report', {
      content: '没有user_id'
    });
    if (res.status !== 400) throw new Error(`期望 400 得到 ${res.status}`);
  });

  // ===== 推理追问 (Probing) 测试 =====
  const PROBE_USER = USER_ID + '_probe';

  await test('推理追问 — 启动', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/start', {
      user_id: PROBE_USER
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (res.body.probing_started !== true) throw new Error('probing_started 应为 true');
    if (!res.body.first_question || res.body.first_question.length < 5) throw new Error('缺少 first_question');
    if (!res.body.current_dimension) throw new Error('缺少 current_dimension');
  });

  await test('推理追问 — 回答问题（大五人格）', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/answer', {
      user_id: PROBE_USER,
      answer: '她挺喜欢尝试新东西的，上周还去了一个独立艺术展，平时旅行也喜欢去没去过的地方，很爱探索。'
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (res.body.probing_ended === true) {
    } else {
      if (!res.body.next_question && !res.body.question) {
        if (!res.body.follow_up) throw new Error('返回结果缺少问题字段');
      }
    }
  });

  await test('推理追问 — 回答问题（多轮）', async () => {
    const answers = [
      '她做事挺有计划的，周末出门都会提前看攻略，约会从不迟到，很有时间观念。',
      '她是比较外向的，聚会的时候很活跃，朋友也多，经常组织大家一起出去玩。',
      '她很温柔的，特别会照顾别人的感受，上次有同事不开心她还专门去安慰。',
      '她情绪比较稳定，不怎么焦虑，心态挺好的，遇到问题不会慌。'
    ];
    for (const answer of answers) {
      const res = await request('POST', '/api/v1/wingman/probe/answer', {
        user_id: PROBE_USER,
        answer
      });
      if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    }
  });

  await test('推理追问 — 查看状态', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/status', {
      user_id: PROBE_USER
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (res.body.probing_history === undefined) throw new Error('缺少 probing_history');
    if (typeof res.body.total_rounds !== 'number') throw new Error('缺少 total_rounds');
  });

  await test('推理追问 — 停止', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/stop', {
      user_id: PROBE_USER
    });
    if (res.status !== 200) throw new Error(`状态码 ${res.status}`);
    if (res.body.probing_history_count === undefined) throw new Error('缺少 probing_history_count');
  });

  await test('推理追问 — 无活跃追问时回答', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/answer', {
      user_id: PROBE_USER,
      answer: '随便回答'
    });
    if (res.status !== 400) throw new Error(`期望 400 得到 ${res.status}`);
  });

  await test('推理追问 — 启动时需要 user_id', async () => {
    const res = await request('POST', '/api/v1/wingman/probe/start', {});
    if (res.status !== 400) throw new Error(`期望 400 得到 ${res.status}`);
  });

  console.log(`\n=== 测试结果: ${passed} 通过, ${failed} 失败 ===\n`);
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (failed > 0) process.exitCode = 1;
}

runTests().catch(err => {
  console.error('测试运行失败:', err);
  process.exit(1);
});
