// fA014 行为断言 —— AI 工程化 + RAG + 多 Agent 评估类真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block, throws } = H;

(async () => {
await T('AGT-868（改动）designAPI 先定案再写 ADR', async () => {
  const c = block('AGT-868').code;
  ok(c.includes('const decision = await human.pick'), 'decision 先落变量（修前对象字面量里引用未声明的 decision）');
  const opts = [{ definition: { a: 1 } }, { definition: { a: 2 } }];
  const adrs = [];
  const { designAPI } = load('AGT-868', ['designAPI'], {
    DS_API_CONVENTIONS: ['受控优先'],
    llm: { propose: async (req, opt) => { ok(opt.count === 3, '候选 3 个方案'); return opts; } },
    apiLint: (def) => ({ ok: def.a > 1 }),
    human: { pick: async (list) => list[1] },
    writeADR: (d) => { adrs.push(d); return 'ADR-1'; },
  });
  const r = await designAPI('DatePicker 需求');
  ok(r.decision && r.decision.definition === opts[1].definition && r.decision.lint.ok === true && r.record === 'ADR-1' && adrs.length === 1 && adrs[0] === r.decision, '人定案结果（含自查结果）与 ADR 记录一致');
  ok(r.options[0].lint.ok === false && r.options[1].lint.ok === true, '每个候选带 AI 自查结果');
});

await T('AGT-871（改动）体积预算超限回调封装为可注册门禁', async () => {
  const c = block('AGT-871').code;
  ok(c.includes('function attachBudgetGate(sizeBudget'), '注册逻辑收进函数（修前顶层引用未定义的 sizeBudget 抛 ReferenceError）');
  const { attachBudgetGate } = load('AGT-871', ['attachBudgetGate'], {
    artifactDiff: async () => ({ size: 120 }),
    git: { diffCommits: async () => ['c1'] },
    historyTrend: () => [1, 2, 3],
    llm: { attribute: async (ctx, opt) => ({ cause: 'full-import', ctx, opt }) },
  });
  let cb = null;
  const seen = [];
  attachBudgetGate({ onExceed: (fn) => { cb = fn; } }, (r) => seen.push(r));
  ok(typeof cb === 'function', '已注册 onExceed 回调');
  const report = { build: { prev: 'a', current: 'b' } };
  await cb(report);
  ok(report.attribution && report.attribution.cause === 'full-import' && report.attribution.ctx.commits[0] === 'c1' && seen.length === 1, '超限时归因结果写回 report 并交给处理器');
});

await T('AGT-878（改动）配置 schema 显式引入 zod（ERR 变 EXT）', async () => {
  const c = block('AGT-878').code;
  ok(c.includes("import { z } from 'zod'"), '补上 zod 导入（修前 z 未定义，一加载即 ReferenceError）');
  const msg = await throws(async () => load('AGT-878', ['CONFIG_SCHEMA']));
  ok(/EXT_DEP|\bzod\b/.test(msg) && !/ReferenceError/.test(msg), '加载失败仅因外部依赖 zod（EXT），不再是 ReferenceError');
});

await T('AGT-883（改动）契约 mock 生成封装为 createMock', async () => {
  const c = block('AGT-883').code;
  ok(c.includes('export function createMock(schema)'), 'mock 生成收进函数（修前顶层调用未定义的 mswFromSchema）');
  const calls = [];
  const { createMock, onSchemaChange } = load('AGT-883', ['createMock', 'onSchemaChange'], {
    mswFromSchema: (schema, opt) => { calls.push([schema, opt]); return { handlers: opt }; },
    aiRealisticData: (schema) => ({ sample: true }),
    regenTypes: () => {},
    compileErrors: async () => ['a.ts:10'],
    ai: { explain: async (impacted, opt) => ({ impacted, opt }) },
  });
  const mock = createMock({ paths: {} });
  ok(calls.length === 1 && mock.handlers.data.sample === true, '基于 schema + AI realistic 数据生成 mock');
  const r = await onSchemaChange({ changed: ['order.status'] });
  ok(r.impacted[0] === 'a.ts:10' && r.opt.diff.changed[0] === 'order.status', 'schema 变更走类型报错定位漂移点');
});

await T('AGT-913（改动）评估集构建收进异步函数', async () => {
  const c = block('AGT-913').code;
  ok(c.includes('async function buildEvalSet(ticketsDb)'), '顶层 await 收进函数（修前 ReferenceError/TLA）');
  let got = null;
  const { buildEvalSet } = load('AGT-913', ['buildEvalSet'], {
    buildFromTickets: async (opt) => { got = opt; return [{ query: 'q1', intent: 'fact' }]; },
  });
  const set = await buildEvalSet({ lastNDays: (n) => ({ days: n }) });
  ok(set.length === 1 && set[0].intent === 'fact', '返回结构化评估项');
  ok(got.source.days === 90 && got.stratify.reject === 0.15 && ['fact', 'flow', 'compare', 'reject'].reduce((s, k) => s + got.stratify[k], 0) === 1, '按 90 天工单且意图分层比例合法');
});

await T('AGT-914（改动）badcase 四分类可 await 且排序错/生成错分得清', async () => {
  const c = block('AGT-914').code;
  ok(c.includes('async function triage'), 'triage 声明为 async（修前 await 在非 async 函数里是 SyntaxError）');
  let hits = [];
  let sim = 0.9;
  const { triage } = load('AGT-914', ['triage'], {
    retrieve: async () => hits,
    answerSim: () => sim,
    CUT: 0.5,
  });
  const bc = { query: 'q', evidence: 'e1', answer: 'ans', evidenceText: 'ev' };
  ok(await triage(bc) === 'retrieval_miss', '无命中 → 检索没召回');
  hits = [{ score: 0.9, meta: { evidence: 'e2' } }, { score: 0.8, meta: { evidence: 'e1' } }];
  ok(await triage(bc) === 'rank_miss', '证据在候选但不在首条 → 排序错');
  hits = [{ score: 0.9, meta: { evidence: 'e1' } }];
  sim = 0.3;
  ok(await triage(bc) === 'gen_miss', '证据排第一但答案不符 → 生成丢信息');
  sim = 0.9;
  ok(await triage(bc) === 'knowledge_gap', '都正常 → 知识库缺失');
  hits = [{ score: 0.9, meta: { evidence: 'other' } }];
  ok(await triage(bc) === 'retrieval_miss', '候选里完全没有证据 → 仍归为检索没召回');
});

await T('AGT-918（改动）top-k × chunk 网格实验收进 async 函数', async () => {
  const c = block('AGT-918').code;
  ok(c.includes('async function tuneGrid(evalSet)'), '顶层 for-await 收进函数（修前 TLA / rebuildIndex 未定义）');
  const rebuilt = [];
  const realTable = console.table; console.table = () => {};
  try {
    const { tuneGrid, grid } = load('AGT-918', ['tuneGrid', 'grid'], {
      rebuildIndex: async (chunk) => { rebuilt.push(chunk); },
      runEval: async (set, cfg) => ({ acc: 0.7 + (cfg.chunk === 600 && cfg.topK === 5 ? 0.08 : 0.01), cost: cfg.topK * 0.1 }),
    });
    ok(grid.length === 9 && new Set(grid.map((g) => g.chunk)).size === 3 && new Set(grid.map((g) => g.topK)).size === 3, '3×3 网格共 9 组配置');
    const res = await tuneGrid(['case']);
    ok(res.length === 9 && res[0].chunk === 600 && res[0].topK === 5 && Math.abs(res[0].acc - 0.78) < 1e-9, '按 acc 降序，600+top5 最优');
    ok(rebuilt.length === 9 && rebuilt[0] === 400 && rebuilt[8] === 800, '每组配置都按对应 chunk 重建索引');
  } finally { console.table = realTable; }
});

await T('AGT-933（改动）子 Agent 预算分配可执行且超额抛错', async () => {
  const c = block('AGT-933').code;
  ok(c.includes('function allocateBudgets(plan, total)'), '分配逻辑收进函数（修前顶层引用未定义的 plan）');
  class BudgetExceeded extends Error {}
  const records = [];
  const { Budget, allocateBudgets } = load('AGT-933', ['Budget', 'allocateBudgets'], {
    BudgetExceeded,
    metrics: { record: (k, p) => records.push([k, p]) },
  });
  const plan = { steps: [{ weight: 0.5 }, { weight: 0.3 }, { weight: 0.2 }] };
  allocateBudgets(plan, 1000);
  ok(plan.steps.map((s) => s.budget.left).join(',') === '500,300,200', '按权重分配子任务预算');
  plan.steps[0].budget.spend(200, 'sub-1');
  ok(plan.steps[0].budget.left === 300 && records.length === 1 && records[0][0] === 'token_cost' && records[0][1].by === 'sub-1', '花费扣减并记录 token 成本');
  const msg = await throws(async () => plan.steps[0].budget.spend(999, 'sub-1'));
  ok(msg === 'sub-1' && plan.steps[0].budget.left === 300 && records.length === 1, '超出子预算抛 BudgetExceeded(by) 且不扣减、不计量');
});

await T('AGT-936（改动）任务书 schema 显式引入 zod（ERR 变 EXT）', async () => {
  const c = block('AGT-936').code;
  ok(c.includes("import { z } from 'zod'"), '补上 zod 导入（修前 z 未定义）');
  const msg = await throws(async () => load('AGT-936', ['briefSchema']));
  ok(/EXT_DEP|\bzod\b/.test(msg) && !/ReferenceError/.test(msg), '加载失败仅因外部依赖 zod（EXT）');
});

await T('AGT-945（改动）回归测试执行收进 async 函数', async () => {
  const c = block('AGT-945').code;
  ok(c.includes('async function runRegression(agent)'), '顶层 await 收进函数（修前 loadCases 顶层未定义 / TLA）');
  const results = []; const seqs = []; const runs = [];
  const { runRegression } = load('AGT-945', ['runRegression'], {
    loadCases: async (dir) => [{ id: 'c1', input: 'in1', resultKey: 'answer', expect: 'yes' }, { id: 'c2', input: 'in2', resultKey: 'ok', expect: true }],
    assert: (v, e, id) => results.push([v, e, id]),
    assertSeq: (called, exp, id) => seqs.push([called, exp, id]),
  });
  const agent = { run: async (inp) => { runs.push(inp); return inp === 'in1' ? { answer: 'yes', toolCalls: ['search'] } : { ok: true, toolCalls: ['read'] }; } };
  await runRegression(agent);
  ok(runs.length === 2 && results.length === 2 && results[0][2] === 'c1' && seqs.length === 2 && seqs[0][0][0] === 'search', '逐条跑结果断言与调用序列断言');
});

await T('AGT-946（改动）跨 Agent 信任传播与过滤可执行', async () => {
  const c = block('AGT-946').code;
  ok(c.includes('function passTo(nextAgent, msg, inputs)'), '顶层 return 收进函数（修前 Illegal return statement）');
  const sanitized = [];
  const { propagate, passTo } = load('AGT-946', ['propagate', 'passTo'], {
    sanitize: (m) => { sanitized.push(m); return { ...m, sanitized: true }; },
  });
  const out = propagate({ trust: 3, text: '摘要' }, [{ id: 'u1', trust: 2 }, { id: 'e1', trust: 1 }]);
  ok(out.trust === 1 && out.derivedFrom.join(',') === 'u1,e1' && out.text === '摘要', '产物信任等级取输入最低值（只降不升）');
  const passed = passTo({ minTrustRequired: 2 }, { trust: 3, id: 'm1' }, [{ id: 'e1', trust: 1 }]);
  ok(passed.sanitized === true && sanitized.length === 1, '高于下游门槛要求时跨边界必须过滤');
  const okPass = passTo({ minTrustRequired: 1 }, { trust: 3, id: 'm2' }, [{ id: 'e2', trust: 1 }]);
  ok(!okPass.sanitized && okPass.trust === 1, '满足门槛则直接透传（仍保留降级后的信任等级）');
});

await T('AGT-951（改动）评分卡权重函数合法且综合分可算', async () => {
  const c = block('AGT-951').code;
  ok(c.includes('function w(weight: number'), '补权重构造函数并把 named args 改对象入参（修前 w(0.4, target: 0.85) 语法错）');
  const { SCORECARD, composite } = load('AGT-951', ['SCORECARD', 'composite']);
  ok(SCORECARD.quality.acc.w === 0.4 && SCORECARD.quality.acc.target === 0.85 && SCORECARD.quality.fact.w === 0.3, '质量维权重与目标值正确');
  ok(SCORECARD.cost.tokensPerTask.ceiling === 8000 && SCORECARD.latency.p95.ceiling === 8000, '成本/延迟上限标注保留');
  const good = composite({ acc: 1, fact: 1, p95: 100, tokensPerTask: 100 });
  const bad = composite({ acc: 1, fact: 1, p95: 9000, tokensPerTask: 9000 });
  ok(Math.abs(good - 0.7) < 1e-9 && Math.abs(bad - (0.7 - 0.1 - 0.05)) < 1e-9, '延迟与 token 超限各自扣分');
});

await T('AGT-954（改动）回归评测调用收进 async 函数', async () => {
  const c = block('AGT-954').code;
  ok(c.includes('async function evalRegression()'), '顶层 await 收进函数（修前 runEval 顶层未定义 / TLA）');
  let got = null;
  const { evalRegression } = load('AGT-954', ['evalRegression'], {
    runEval: async (sets) => { got = sets; return { passed: true }; },
  });
  const r = await evalRegression();
  ok(r.passed === true && got.length === 2, '返回评测报告');
  ok(got[0].set === 'regressions.v3' && got[0].required === true && got[1].reportOnly === true, '回归集卡门禁、增量集只报告');
});

await T('AGT-956（改动）拒答报告函数名合法且指标可算', async () => {
  const c = block('AGT-956').code;
  ok(c.includes('function rejectReport(results)'), '函数名改为合法标识符（修前 function拒答Report 粘连成 SyntaxError）');
  const { rejectReport } = load('AGT-956', ['rejectReport'], {
    rate: (arr, fn) => arr.filter(fn).length / arr.length,
  });
  const r = rejectReport([
    { set: 'should_answer', rejected: false },
    { set: 'should_answer', rejected: true },
    { set: 'should_reject', rejected: true },
    { set: 'should_reject', rejected: false },
  ]);
  ok(r.answerRate === 0.5 && r.rejectRate === 0.5 && r.falseReject === 0.5, '三指标计算正确（回答率/拒答率/误拒率）');
  const r2 = rejectReport([{ set: 'should_answer', rejected: false }, { set: 'should_reject', rejected: true }]);
  ok(r2.answerRate === 1 && r2.rejectRate === 1 && r2.falseReject === 0, '全对时回答率与拒答率均为 1、误拒率 0');
});

await T('AGT-958（改动）工具 mock 可记录调用且断言示例可加载', async () => {
  const c = block('AGT-958').code;
  ok(c.includes('function assertCallSeq(calls)'), 'expect 断言收进函数（修前顶层 expect 未定义 ReferenceError）');
  const got = []; let eq = null;
  const { makeMockTool, assertCallSeq } = load('AGT-958', ['makeMockTool', 'assertCallSeq'], {
    expect: (actual) => ({ toEqual: (expected) => { eq = [actual, expected]; } }),
  });
  const t1 = makeMockTool('search', [{ hits: 3 }]);
  const r1 = await t1.impl('q');
  const r2 = await t1.impl('q2');
  ok(r1.hits === 3 && r2.error === 500 && t1.calls.length === 2 && t1.calls[0].args[0] === 'q', '按序返回 canned 结果，耗尽返回 500，并记录每次调用');
  assertCallSeq([{ name: 'search' }, { name: 'read' }]);
  ok(eq && eq[0].join(',') === 'search,read' && eq[1].join(',') === 'search,read', '调用序列断言与期望一致');
});

await T('AGT-967（改动）评测环境路由收进函数可按环境切换', async () => {
  const c = block('AGT-967').code;
  ok(c.includes('function buildEvalEnv(prodTools)'), '环境选择收进函数（修前顶层引用未定义的 prodTools）');
  const mockCalls = []; const tags = [];
  const { buildEvalEnv } = load('AGT-967', ['buildEvalEnv'], {
    mockTools: (opt) => { mockCalls.push(opt); return { mocked: true }; },
    metrics: { tag: (t) => tags.push(t) },
  });
  const real = { real: true };
  process.env.EVAL_ENV = 'shadow';
  const sh = buildEvalEnv(real);
  ok(sh.ENV === 'shadow' && sh.routedIndex === 'rag-idx-shadow' && sh.tools.mocked === true && mockCalls[0].recordCalls === true, 'shadow 环境用写入类 mock 且走影子索引');
  ok(tags[0].env === 'shadow', '监控打点带环境标记');
  process.env.EVAL_ENV = 'prod';
  const pr = buildEvalEnv(real);
  ok(pr.ENV === 'prod' && pr.routedIndex === 'rag-idx' && pr.tools === real, 'prod 环境使用真实工具与生产索引');
  delete process.env.EVAL_ENV;
});

H.done(16);
})();
