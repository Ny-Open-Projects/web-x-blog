// fA011 行为断言 —— 评测体系/漂移/多评委/多模态评测类真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-629（改动）anchorCalibration 先算 drift 再用', async () => {
  const c = block('AGT-629').code;
  ok(c.includes('const drift = b.score - a.score'), '漂移先落变量（修前 note 里引用未声明 drift 抛 ReferenceError）');
  let newScore = 76.5;
  const { anchorCalibration } = load('AGT-629', ['anchorCalibration'], {
    dataset: { get: () => ['a1', 'a2'] },
    runEval: (anchors, { judge }) => ({ score: judge === 'new' ? newScore : 76 }),
  });
  const r1 = anchorCalibration('new', 'old');
  ok(Math.abs(r1.drift - 0.5) < 1e-9 && r1.note === '可直接对比', '漂移 0.5 可直接对比');
  newScore = 80;
  const r2 = anchorCalibration('new', 'old');
  ok(Math.abs(r2.drift - 4) < 1e-9 && r2.note === '需重算历史分数', '漂移 4 需重算历史分数（修前此处抛错）');
});

await T('AGT-635（改动）TraceTree 空树兜底且关键路径取并行 max', async () => {
  const c = block('AGT-635').code;
  ok(c.includes('if (!node) return []') && c.includes('this.roots.length ? this.pathDur'), '空树有兜底（修前 summary/criticalPath 访问 undefined span 抛错）');
  let now = 1000;
  const realNow = Date.now; Date.now = () => now;
  try {
    let n = 0;
    const { TraceTree } = load('AGT-635', ['TraceTree'], { genId: () => 's' + (++n) });
    const empty = new TraceTree();
    const sum0 = empty.summary();
    ok(sum0.totalMs === 0 && sum0.cost === 0 && sum0.open === 0 && empty.criticalPath().length === 0, '空树 summary 全 0、关键路径为空');
    const t = new TraceTree();
    const root = t.startSpan('root', null, { 'cost.usd': 0.01 });
    now = 1000;
    const a = t.startSpan('a', root);
    const b = t.startSpan('b', root);
    now = 1100; t.endSpan(a);
    now = 1130; t.endSpan(b);
    now = 1200; t.endSpan(root);
    const cp = t.criticalPath();
    ok(cp.length === 2 && cp[0] === root && cp[1] === a, '并行子 span 取耗时更长的 a（非简单相加）');
    const sum = t.summary();
    ok(sum.totalMs === 200 && Math.abs(sum.cost - 0.01) < 1e-9 && sum.open === 0, '总耗时走关键路径 200ms、成本可加、无 open');
    const single = new TraceTree();
    const sid = single.startSpan('only');
    const s1 = single.summary();
    ok(s1.open === 1 && s1.totalMs >= 0, '单 span 未关闭可统计且用当前时间兜底');
    now = 1450; single.endSpan(sid);
    ok(single.summary().totalMs === 250 && single.summary().open === 0, '关闭后耗时确定且 open 归零');
  } finally { Date.now = realNow; }
});

await T('AGT-655（改动）多评委 panel 可作为模块加载并仲裁', async () => {
  const c = block('AGT-655').code;
  ok(!/function\s+judgedByPanel\s*\(\s*case\b/.test(c), '参数不再用保留字 case（修前 SyntaxError）');
  let addArg = null; const arbCalls = [];
  const { judgedByPanel } = load('AGT-655', ['judgedByPanel'], {
    JUDGES: [{ score: async () => 3 }, { score: async () => 8 }],
    ARBITER: { score: async (it, rubric) => { arbCalls.push([it, rubric]); return { score: 7 }; } },
    calibPool: { add: (x) => { addArg = x; } },
    avg: (a) => a.reduce((s, v) => s + v, 0) / a.length,
  });
  const item = { id: 'case-1', prompt: 'q' };
  const r = await judgedByPanel(item, 'rubric');
  ok(r.agreement === 'arbitrated' && r.score === 7 && arbCalls.length === 1 && arbCalls[0][0] === item, '分歧大进入仲裁');
  ok(addArg && addArg.case === item && addArg.scores.length === 2 && addArg.arb.score === 7, '仲裁样本进校准集');
  const { judgedByPanel: jp2 } = load('AGT-655', ['judgedByPanel'], {
    JUDGES: [{ score: async () => 4 }, { score: async () => 5 }],
    ARBITER: { score: async () => { throw new Error('不应仲裁'); } },
    calibPool: { add: () => {} }, avg: (a) => a.reduce((s, v) => s + v, 0) / a.length,
  });
  const r2 = await jp2(item, 'rubric');
  ok(r2.agreement === 'high' && r2.score === 4.5, '分歧 ≤1 取均值不仲裁');
});

await T('AGT-661（改动）多语言回译校验参数改名后可加载', async () => {
  const c = block('AGT-661').code;
  ok(c.includes('function validateByBacktranslate(item)'), '参数改名 item（修前 case 保留字 SyntaxError）');
  const { buildMultilangEval, validateByBacktranslate } = load('AGT-661', ['buildMultilangEval', 'validateByBacktranslate'], {
    translate: (t, opt) => opt && opt.back ? '回译:' + t : 'en:' + t,
    semanticSim: (a, b) => (a === b ? 1 : 0.9),
    LANG_CHECKS: { ja: ['keigo'] },
  });
  const rows = buildMultilangEval([{ id: 'c1', input: 'hi', native: { ja: 'こんにちは' }, golden: 'g', goldenByLang: { ja: 'gj' }, checks: ['base'] }], ['ja']);
  ok(rows.length === 1 && rows[0].input === 'こんにちは' && rows[0].golden === 'gj' && rows[0].checks.includes('keigo'), '按语言生成原生用例');
  ok(validateByBacktranslate({ input: 'こんにちは', lang: 'ja' }) === true, '回译一致通过');
  ok(validateByBacktranslate({ input: 'x', lang: 'ja' }) === true, '回译相似度 0.9 > 0.85 通过');
});

await T('AGT-665（改动）leakScan 记录最相似资产而非 undefined', async () => {
  const c = block('AGT-665').code;
  ok(c.includes('best = { sim: s, asset'), '逐资产比较并记录 asset（修前 sim.asset 恒 undefined）');
  let replaced = null;
  const { leakScan } = load('AGT-665', ['leakScan'], {
    embed: (t) => t,
    maxSim: (a, arr) => (arr.includes(a) ? 1 : 0),
    replaceCases: (h) => { replaced = h; return 'replaced'; },
    monthlyBlindScore: () => 0.7,
  });
  const res = leakScan(
    [{ id: 'a1', text: 'secret rule' }, { id: 'a2', text: 'other' }],
    [{ id: 'c1', input: 'secret rule' }, { id: 'c2', input: 'unrelated' }],
  );
  ok(res.suspects.length === 1 && res.suspects[0].case === 'c1' && res.suspects[0].asset === 'a1', '疑泄漏用例指向命中的资产（修前 asset 为 undefined）');
  ok(res.action === 'replaced' && res.blindProbe === 0.7, '有疑泄漏触发替换并带盲测分数');
});

await T('AGT-667（改动）renderScore 计算 ciWidth 并给样本不足提示', async () => {
  const c = block('AGT-667').code;
  ok(c.includes('const ciWidth = Math.max'), 'ciWidth 从 Wilson 区间算（修前 hint 引用未声明 ciWidth 抛错）');
  const { renderScore } = load('AGT-667', ['renderScore'], {
    wilson: (p, n) => { const r = p / n, w = n < 50 ? 0.06 : 0.02; return [r - w, r + w]; },
    noOverlap: (a, b) => a[1] < b[0] || b[1] < a[0],
  });
  const small = renderScore({ pass: 9, n: 10, rate: 0.9 }, { pass: 8, n: 10, rate: 0.8 });
  ok(small.hint === '样本不足，建议补充用例' && small.verdict === '区间重叠，无法区分', '宽区间提示补样本且判定无法区分（修前抛错）');
  const big = renderScore({ pass: 900, n: 1000, rate: 0.9 }, { pass: 800, n: 1000, rate: 0.8 });
  ok(big.hint === null && big.verdict === 'A胜(显著)', '窄区间不提示且区间不重叠判 A 胜');
});

await T('AGT-670（改动）人工标注任务可加载并走双盲分派', async () => {
  const c = block('AGT-670').code;
  ok(c.includes('function annotateTask(item, annotators)'), '参数改名 item（修前 case 保留字 SyntaxError）');
  const sent = []; const commits = [];
  const { annotateTask } = load('AGT-670', ['annotateTask'], {
    sample: (arr) => arr.slice(0, 2),
    blindVersion: (it) => ({ blind: it.id }),
    send: async (a, payload) => { sent.push(a + ':' + JSON.stringify(payload)); return { v: 1, a }; },
    agree: () => true, commit: (x) => { commits.push(x); return 'committed'; },
    arbitrate: () => 'arbitrated',
  });
  const item = { id: 'c1', judgeScore: 0.8 };
  const r = await annotateTask(item, ['ann1', 'ann2', 'ann3']);
  ok(r === 'committed' && sent.length === 2, '双人分派且一致时直接提交');
  ok(sent[0].includes('"case":{"blind":"c1"}') && sent[0].includes('"prefill":0.8'), '任务带盲版用例与 judge 预填分');
  ok(sent[0].includes('"anchorTest":'), '带盲标对照标记');
});

await T('AGT-714（改动）多模态评测：陷阱用例整条传给判据', async () => {
  const c = block('AGT-714').code;
  ok(c.includes("c.kind === 'hallucination'") && c.includes('checker(c)'), '幻觉判据吃整条 case（修前传 golden 导致 trap 取不到恒 false）');
  const { evalMultimodal } = load('AGT-714', ['evalMultimodal'], {
    tolerance: (g, o) => Math.abs(g - o) <= 0.5,
    citesExist: () => true, judgeSupport: () => true,
    mentionsAbsent: (it, absent) => it.mentioned.some((m) => absent.includes(m)),
    visionJudge: () => 0.5,
  });
  const cases = [
    { id: 'c1', kind: 'numeric', golden: { value: 5 } },
    { id: 'c2', kind: 'hallucination', trap: true, absent: ['编造数据'], mentioned: ['编造数据'] },
    { id: 'c3', kind: 'hallucination', trap: true, absent: ['不存在'], mentioned: [] },
  ];
  const res = evalMultimodal(cases, { c1: { value: 5 } });
  ok(res[0].case === 'c1' && res[0].score === true, '数值容差判对');
  ok(res[1].score === true, '陷阱用例编造了图中不存在的内容 → 判失败（score=true 表示命中陷阱；修前读 golden 恒 false）');
  ok(res[2].score === false, '未提及不存在内容 → 未命中陷阱');
});

H.done(8);
})();
