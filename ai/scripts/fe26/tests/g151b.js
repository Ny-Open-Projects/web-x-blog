// g151 行为断言 B 段：NODE-1018 ~ NODE-1032（15 段）：7 张改动 + 8 张核对无误
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g151b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;

(async () => {
await T('NODE-1018 同层知识共享（核对无误）', async () => {
  let pub; let linked;
  const m = load('NODE-1018', ['shareTenantKnowledge'], { tenantSlaCases: async (tier) => [{ id: `${tier}1`, secret: 'x' }], desensitize: (c) => ({ id: c.id }), publishToTier: async (cases, o) => { pub = [cases, o]; }, linkToOnboarding: async (cases) => { linked = cases; }, caseReuseRate: () => 0.4 });
  const r = await m.shareTenantKnowledge('gold');
  ok(r.shared === 1 && r.reuse === 0.4 && pub[1].scope === 'tier:gold' && !('secret' in pub[0][0]) && linked === pub[0], '同层案例脱敏后共享，挂到 onboarding，算复用率');
});

await T('NODE-1019 合规链校验（核对无误）', async () => {
  let chain = [{ step: 'approval' }, { step: 'notify' }]; let hashOk = true; let hashed;
  const m = load('NODE-1019', ['complianceChainVerify'], { complianceChangeChain: (c) => { seen = c; return chain; }, verifyChainHash: async (c) => { hashed = c; return hashOk; }, link: (c) => `archive/${c}` });
  let seen;
  let r = await m.complianceChainVerify('c1');
  ok(seen === 'c1' && r.pass === false && r.missing.join() === 'compliance-review,archive' && r.archive === 'archive/c1', '四步缺两步：列出缺的步骤');
  chain = [{ step: 'compliance-review' }, { step: 'approval' }, { step: 'notify' }, { step: 'archive' }];
  r = await m.complianceChainVerify('c1');
  ok(r.pass === true && r.missing.length === 0 && hashed === chain, '四步齐全且哈希链校验通过');
  hashOk = false;
  ok((await m.complianceChainVerify('c1')).pass === false, '哈希链对不上：不通过');
});

await T('NODE-1020 SLA 变更影响面（核对无误）', async () => {
  const deps = [{ name: 'd1', sla: { name: 'd1' }, ownerRole: 'ops' }, { name: 'd2', sla: { name: 'd2' }, ownerRole: 'dev' }];
  let able = new Set(['d1', 'd2']); const notes = [];
  const m = load('NODE-1020', ['slaChangeImpact'], { slaDependents: async () => deps, canSupport: (sla) => able.has(sla.name), notify: async (o) => { notes.push(o); } });
  let r = await m.slaChangeImpact('c1', { p99: 50 });
  ok(r.gate === 'PASS' && r.impacts.length === 2 && r.impacts.every((i) => !i.affected) && notes.length === 0, '下游都撑得住：PASS，不打扰');
  able = new Set();
  r = await m.slaChangeImpact('c1', {});
  ok(r.gate === 'BLOCK' && r.impacts.filter((i) => i.affected).length === 2 && notes[0].to.join() === 'ops,dev' && notes[0].ackRequired === true, '有下游撑不住：通知责任人并要求 ack，门禁 BLOCK');
});

await T('NODE-1021 预算门禁（核对无误）', async () => {
  let remaining = 10; const audits = [];
  const m = load('NODE-1021', ['budgetGate'], { errorBudget: () => ({ remaining }), audit: (o) => { audits.push(o); } });
  ok(JSON.stringify(await m.budgetGate({ id: 'r1' })) === '{"allowed":true}' && audits.length === 0, '预算够：放行，不审计');
  remaining = 0;
  ok(JSON.stringify(await m.budgetGate({ id: 'r1', waiver: { valid: true } })) === '{"allowed":true,"waived":true}' && audits[0].waived === true, '预算烧穿但有豁免：放行并审计');
  ok(JSON.stringify(await m.budgetGate({ id: 'r2' })) === '{"blocked":"BUDGET_EXHAUSTED"}' && audits[1].waived === undefined && audits[1].budget === 'exhausted' && audits[1].release === 'r2', '没有豁免：拦下并审计');
});

await T('NODE-1022 改进验证（核对无误）', async () => {
  let delta = { achieved: true, controlled: true }; const calls = [];
  const m = load('NODE-1022', ['verifyImprovement'], { metrics: { compare: async (...a) => { calls.push(['compare', ...a]); return delta; } }, reopenImprovement: (imp) => { calls.push(['reopen', imp.id]); }, closeImprovement: async (imp) => { calls.push(['close', imp.id]); }, archiveImprovement: (imp) => { calls.push(['archive', imp.id]); } });
  let r = await m.verifyImprovement({ id: 'i1', metric: 'p99', due: 123 });
  ok(r.verified === true && r.delta === delta && calls.map((c) => c[0]).join() === 'compare,close,archive' && calls[0][1] === 'p99' && calls[0][2] === 123 && calls[0][3] === '-30d', '指标有改善且对照组也改善：验证通过，关单归档');
  calls.length = 0; delta = { achieved: true, controlled: false };
  r = await m.verifyImprovement({ id: 'i2', metric: 'p99', due: 1 });
  ok(r.verified === false && r.delta === delta && calls.map((c) => c[0]).join() === 'compare,reopen', '对照组也变了：不算改进的功劳，重开');
});

await T('NODE-1023 趋势闭环（修前没有置信度门槛，低置信度的预测也会触发处置）', async () => {
  let forecast = { atRisk: false }; const calls = []; let pm;
  const m = load('NODE-1023', ['trendClosedLoop'], { slaTrendForecast: async (s) => forecast, trendPrevention: async () => { calls.push('prevent'); return ['a1', 'a2']; }, verifyAction: async (a) => { calls.push(`verify:${a}`); return `${a}-ok`; }, slaPostmortem: async (o) => { pm = o; }, audit: (o) => { calls.push(`audit:${o.sla}`); } });
  let r = await m.trendClosedLoop({ id: 's1' });
  ok(r === undefined && calls.length === 0, '没有风险：不动');
  forecast = { atRisk: true, confidence: 0.4 };
  ok((await m.trendClosedLoop({ id: 's1' })) === undefined && calls.length === 0, '有风险但置信度不到 0.7：不行动');
  forecast = { atRisk: true, confidence: 0.9 };
  r = await m.trendClosedLoop({ id: 's1' });
  ok(calls.join() === 'prevent,verify:a1,verify:a2,audit:s1' && r.forecast === forecast && r.verified.join() === 'a1-ok,a2-ok', '预测 → 行动 → 验证 → 复盘 → 审计');
  ok(pm.forecast === forecast && pm.actions.join() === 'a1,a2' && pm.verified.join() === 'a1-ok,a2-ok', '复盘带上三份数据');
  forecast = { atRisk: true, confidence: 0.5 };
  r = await m.trendClosedLoop({ id: 's1' }, { minConfidence: 0.3 });
  ok(r !== undefined, '置信度门槛可调');
});

await T('NODE-1024 租户 SLA 看板（修前 archive 是没 await 的 promise）', async () => {
  const tiers = { free: 1, pro: 2 }; const archived = []; let w;
  const m = load('NODE-1024', ['tenantSlaAggregate'], { TENANT_TIERS: tiers, tenantSlaBoard: async (t, month) => ({ t, month }), tenantFairnessCheck: async () => ({ ok: false }), weightedAverage: (rows, o) => { w = [rows, o]; return 0.98; }, tenantDetail: (t) => `detail-${t}`, archiveSlaReport: async (rep) => { archived.push(rep); return 'archived'; } });
  const r = await m.tenantSlaAggregate('2026-01');
  ok(r.archive === 'archived' && archived[0] === r.report, '归档完成后才返回');
  ok(r.report.byTier.length === 2 && r.report.byTier[0].month === '2026-01' && r.report.fairness.ok === false && r.report.overall === 0.98 && w[0] === r.report.byTier && w[1].weights === tiers, '分层看板 + 公平性 + 加权总分');
  ok(r.report.drill('pro') === 'detail-pro', '下钻');
});

await T('NODE-1025 SLA 检索（修前文档没转小写，查询词转了小写，SLA 这种大写标题永远命中不了）', async () => {
  const docs = [{ title: 'SLA 违约处置', body: 'Runbook' }, { title: '缓存雪崩', body: 'sla 重试' }, { title: '其他', body: '无关' }];
  const m = load('NODE-1025', ['slaHow'], { slaCases: () => [docs[0], docs[2]], slaRunbooks: () => [docs[1]] });
  let r = m.slaHow('SLA 违约');
  ok(Array.isArray(r) && r.length === 2 && r[0].doc === docs[0] && r[0].score === 6 && r[1].doc === docs[1] && r[1].score === 1, '标题命中 3 分、正文 1 分，按分排序；大小写不影响命中');
  ok(JSON.stringify(m.slaHow('完全不存在')) === '{"hint":"零命中——沉淀案例（SCN-OPS-248）"}', '零命中：提示沉淀案例');
  const many = Array.from({ length: 8 }, (_, i) => ({ title: `sla-${i}`, body: 'sla' }));
  const m2 = load('NODE-1025', ['slaHow'], { slaCases: () => many, slaRunbooks: () => [] });
  r = m2.slaHow('sla');
  ok(r.length === 5, '最多回 5 条');
});

await T('NODE-1026 租户 SLA 合规审计（核对无误；依赖 NODE-1000 / 1004 回 { ok }）', async () => {
  const depsGraph = { a: ['b'] }; const audits = []; const names = []; let seenGraph;
  const okRes = (name) => async () => { names.push(name); return { ok: name !== 'fair', name }; };
  const m = load('NODE-1026', ['tenantSlaAudit'], { baseChecks: () => [okRes('b1')()], tenantFairnessCheck: okRes('fair'), crossServiceSlaCheck: (g) => { seenGraph = g; return okRes('cross')(); }, slaDegradeAlignment: okRes('degrade'), depsGraph, audit: (o) => { audits.push(o); }, improvementLoop: (f) => f.length });
  const r = await m.tenantSlaAudit();
  ok(seenGraph === depsGraph && names.sort().join() === 'b1,cross,degrade,fair', '基础 + 租户公平 + 跨服务 + 降级对齐，全部执行');
  ok(r.failures.map((f) => f.name).join() === 'fair' && audits[0].failures === r.failures && audits[0].tenantSlaAudit === true && r.improvements === 1, '失败项进审计并交给闭环');
});

await T('NODE-1027 多服务 SLA 看板（修前 archive 是没 await 的 promise）', async () => {
  const archived = []; let seenGraph; let w;
  const m = load('NODE-1027', ['multiServiceSlaAggregate'], { slaTracking: async (s, month) => ({ s, month }), weightedAverage: (rows, o) => { w = [rows, o]; return 0.97; }, crossServiceSlaCheck: async (g) => { seenGraph = g; return { ok: true, fails: [] }; }, depsGraph: { a: [] }, slaDetail: (s) => `d-${s}`, archiveSlaReport: async (rows) => { archived.push(rows); return 'ok'; } });
  const r = await m.multiServiceSlaAggregate(['order', 'pay'], '2026-01');
  ok(r.archive === 'ok' && archived[0] === r.byService && r.byService.length === 2 && r.overall === 0.97 && w[0] === r.byService && w[1].by === 'traffic', '多服务看板、流量加权、归档完成后才返回');
  ok(seenGraph.a !== undefined && r.consistency.ok === true && r.drill('pay') === 'd-pay', '跨服务一致性带上了依赖图；下钻');
});

await T('NODE-1028 分层知识共享（核对无误）', async () => {
  let pub; let linked; let tierSeen;
  const m = load('NODE-1028', ['shareSlaKnowledge'], { tenantSlaCases: async (tier) => { tierSeen = tier; return [{ id: 'c1', secret: 'x' }]; }, desensitize: (c) => ({ id: c.id }), publishToTier: async (cases, o) => { pub = [cases, o]; }, linkToOnboarding: async (cases) => { linked = cases; }, caseReuseRate: () => 0.25 });
  const r = await m.shareSlaKnowledge('pro');
  ok(tierSeen === 'pro' && r.shared === 1 && r.reuse === 0.25 && pub[1].scope === 'tier:pro' && !('secret' in pub[0][0]) && linked === pub[0], '分层取案例、脱敏后共享到同层，算复用率');
});

await T('NODE-1029 合规闭环（修前把 NODE-1002 回的 { improvements, trend } 当数组 .map，直接 TypeError）', async () => {
  let arg; let impArg;
  const m = load('NODE-1029', ['slaComplianceLoop'], { slaAuditExtended: async () => ({ failures: ['f1'] }), slaImprovementLoop: async (f) => { impArg = f; return { improvements: ['i1'], trend: 'x' }; }, verifyImprovement: async (i) => `v-${i}`, slaTrendForecast: async () => 'trend' });
  const r = await m.slaComplianceLoop();
  ok(impArg && impArg.join() === 'f1' && r.audit.failures.join() === 'f1' && r.improvements.join() === 'i1' && r.verified.join() === 'v-i1' && r.trend === 'trend', '审计 → 改进 → 验证 → 度量（改进环节收失败项数组，回 { improvements, trend }）');
});

await T('NODE-1030 跨服务预算联动（修前拿 remaining 相乘：两个负数相乘是正数，同时烧穿两个上游的服务反而被放过）', async () => {
  const budgets = { b: 10, c: -5, d: -3 }; const frozen = []; const alerts = []; const audits = [];
  const m = load('NODE-1030', ['crossServiceBudget'], { errorBudget: (d) => ({ remaining: budgets[d] }), freezeFeatureReleases: async (s) => { frozen.push(s); }, alert: (o) => { alerts.push(o); }, audit: (o) => { audits.push(o); } });
  await m.crossServiceBudget({ a: ['b'], x: ['c', 'd'], y: ['b', 'c'] });
  ok(frozen.join() === 'x,y' && alerts[0].svc === 'x' && alerts[0].type === 'CROSS_SERVICE_BUDGET' && alerts[0].deps.join() === 'c,d' && alerts[1].svc === 'y' && alerts[1].deps.join() === 'c', '任一上游预算烧穿就冻结发布并告警');
  ok(audits.length === 2 && audits[0].svc === 'x' && audits[0].budget === 'exhausted' && frozen.includes('a') === false, '冻结的都审计；上游都健康的不动');
});

await T('NODE-1031 分层检索（修前文档没转小写，sla 命中不了 SLA）', async () => {
  const docs = [{ title: 'Gold 租户限流', body: 'SLA 降级' }, { title: '无关', body: '内容' }];
  let tierSeen;
  const m = load('NODE-1031', ['tenantSlaHow'], { tenantSlaCases: (tier) => { tierSeen = tier; return docs.map((d) => ({ ...d, secret: 'x' })); }, desensitize: (c) => ({ title: c.title, body: c.body }) });
  const r = m.tenantSlaHow('sla 降级', 'gold');
  ok(tierSeen === 'gold' && Array.isArray(r) && r.length === 1 && r[0].doc.title === 'Gold 租户限流' && r[0].score === 2 && !('secret' in r[0].doc), '分层取案例、脱敏后检索；大小写不影响命中');
  ok(JSON.stringify(m.tenantSlaHow('不存在', 'gold')) === '{"hint":"零命中——沉淀租户案例（SCN-OPS-248）"}', '零命中提示');
});

await T('NODE-1032 控制台聚合（核对无误）', async () => {
  const names = ['grayReleaseConsole', 'slaConsole', 'multiServiceBoard', 'comboRiskAssessment', 'crossServiceDrill', 'slaAuditExtended', 'complianceChainVerify', 'configDriftDetect', 'feHowRelease', 'slaHow', 'knowledgeLoop'];
  const stubs = Object.fromEntries(names.map((n) => [n, () => n]));
  const m = load('NODE-1032', ['nodeSlaConsole'], stubs);
  const c = m.nodeSlaConsole();
  ok(c.pipeline === 'grayReleaseConsole' && c.sla === 'slaConsole' && c.multiService.board === stubs.multiServiceBoard && c.multiService.combo === stubs.comboRiskAssessment && c.multiService.drill === stubs.crossServiceDrill, '① 发布全流程 ② SLA 五区 ③ 协同');
  ok(c.compliance.audit === stubs.slaAuditExtended && c.compliance.chain === stubs.complianceChainVerify && c.compliance.drift === stubs.configDriftDetect && c.knowledge.how === stubs.feHowRelease && c.knowledge.slaHow === stubs.slaHow && c.knowledge.deposit === stubs.knowledgeLoop, '④ 合规 ⑤ 沉淀：只放引用不执行');
  ok(Object.keys(c.map).join() === 'runtime,reliability,consistency,bff,gray,sla' && c.map.sla.at(-1) === '1032-console' && c.map.gray.includes('921-console'), '⑥ 能力地图：六个域，收束到 1032');
  ok(c.note.includes('只聚合不决策'), '只聚合不决策');
});

H.done(15);
})();
