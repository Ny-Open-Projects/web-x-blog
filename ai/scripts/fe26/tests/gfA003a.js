// fA003 行为断言 —— 多 Agent 迁移/协议/评审/知识库分层 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-1127（改动）顶层 await/return 包进异步函数', async () => {
  const c = block('AGT-1127').code;
  ok(c.includes('async function splitAgent(intent, before, after)'), '包进异步函数（修前顶层 await/return 报 SYNTAX）');
  const coderAgent = { name: 'coder' };
  const qaAgent = { name: 'qa' };
  let mode = 'pass';
  const { splitAgent } = load('AGT-1127', ['splitAgent'], {
    pickBranch: () => 'coding',
    coderAgent, qaAgent, splitEvalSet: 'evalSet',
    evalBoth: async () => mode === 'pass'
      ? { before: { acc: 0.80 }, after: { acc: 0.85 } }
      : { before: { acc: 0.85 }, after: { acc: 0.80 } },
    rollbackToBranchMode: () => 'ROLLBACK',
  });
  const a = await splitAgent('intent', 'beforeAgent', 'afterAgent');
  ok(a === coderAgent, 'coding 分支拿到 coderAgent');
  mode = 'regress';
  const b = await splitAgent('intent', 'beforeAgent', 'afterAgent');
  ok(b === 'ROLLBACK', '拆后指标下降回滚到分支模式');
});

await T('AGT-1155（改动）seq 按 taskId 单调递增', async () => {
  const c = block('AGT-1155').code;
  ok(c.includes('seqs.get(ev.taskId)'), 'seq 用 Map 维护（修前 ++seqOf(...) 不能作赋值目标）');
  ok(!c.includes('++seqOf'), '旧的非法 ++ 调用已清理');
  const pub = [];
  const { emit } = load('AGT-1155', ['emit'], {
    assert: (cond, msg) => { if (!cond) throw new Error(msg); },
    bus: { publish: (topic, msg) => pub.push({ topic, msg }) },
    whitelist: (ev) => ({ type: ev.type, taskId: ev.taskId }),
  });
  emit({ type: 'phase_start', taskId: 't1' });
  emit({ type: 'step', taskId: 't1' });
  emit({ type: 'phase_start', taskId: 't2' });
  ok(pub.length === 3, '三条事件均发布');
  ok(pub[0].topic === 'task.t1' && pub[0].msg.seq === 1, 't1 首条 seq=1');
  ok(pub[1].msg.seq === 2, 't1 第二条 seq=2（递增）');
  ok(pub[2].topic === 'task.t2' && pub[2].msg.seq === 1, 't2 独立计数从 1 开始');
  let threw = false;
  try { emit({ type: 'bogus', taskId: 't1' }); } catch (e) { threw = true; }
  ok(threw, '未知事件类型被 assert 拦截');
});

await T('AGT-1128（改动）评审重做最多 2 轮后升人工', async () => {
  const c = block('AGT-1128').code;
  ok(c.includes('round = 0'), '加轮次计数（修前无上限递归）');
  ok(c.includes('round < 2') && c.includes('round + 1'), '重做条件带轮次上限并递增');
  if (!c.includes('round < 2')) throw new Error('无递归上限，跳过执行（修前会无限递归 OOM）');
  let checks = 0, redos = 0, humans = 0;
  const { withReview } = load('AGT-1128', ['withReview'], {
    reviewer: { check: async () => { checks++; return { pass: false, verifiable: true, issues: ['test failed'] }; } },
    executor: { redo: async (task, issues) => { redos++; return 'redo-' + redos; } },
    humanUph: () => { humans++; return 'HUMAN'; },
  });
  const r = await withReview({ redo: async () => { redos++; return 'redo-' + redos; } }, 'out-0', { risk: 'high' });
  ok(r === 'HUMAN', '两轮仍不通过升人工');
  ok(checks === 3, '评审共 3 次（首审 + 2 轮重做复审）');
  ok(redos === 2, '自动重做 2 次封顶');
  ok(humans === 1, '人工裁决仅 1 次');
});

await T('AGT-1141（改动）热层过期自动降级温层', async () => {
  const c = block('AGT-1141').code;
  ok(c.includes('hot && !expired(hot)'), '命中热层校验过期（修前过期仍返回 curated）');
  ok(!c.includes('stale:'), '不再返回 stale 标记的过期热层答案');
  let hotHit = { id: 'h1' }, isExpired = false, coldCalls = 0, needHistory = false;
  const { layeredRetrieve } = load('AGT-1141', ['layeredRetrieve'], {
    hotKb: { match: async () => hotHit },
    expired: () => isExpired,
    hybridSearch: async () => [{ id: 'w1' }],
    warmKb: {}, fuse: (xs) => xs,
    needsHistory: () => needHistory,
    coldKb: { search: async () => { coldCalls++; return [{ id: 'c1' }]; } },
  });
  const fresh = await layeredRetrieve('q');
  ok(fresh.source === 'curated' && fresh.hits[0].id === 'h1', '热层未过期直接返回 curated');
  isExpired = true;
  const stale = await layeredRetrieve('q');
  ok(stale.source === 'warm' && stale.hits[0].id === 'w1', '热层过期降级温层');
  needHistory = true;
  const withCold = await layeredRetrieve('q');
  ok(withCold.source === 'warm' && coldCalls === 1, '历史意图显式挂冷层');
  hotHit = null; isExpired = false;
  const miss = await layeredRetrieve('q');
  ok(miss.source === 'warm', '热层未命中走温层');
});

H.done(4);
})();
