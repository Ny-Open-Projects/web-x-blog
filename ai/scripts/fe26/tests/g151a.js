// g151 行为断言 A 段：NODE-1001 ~ NODE-1017（15 段）+ NODE-1000（跨组补返回值）：10 张改动 + 6 张核对无误
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g151a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = require;

(async () => {
await T('NODE-1001 SLA 约束发布（核对无误）：预算与门禁', async () => {
  let remaining = 10; let fails = []; const audits = [];
  const m = load('NODE-1001', ['slaConstrainedRelease'], { errorBudget: () => ({ remaining }), slaGates: async () => ({ fails }), audit: (o) => { audits.push(o); } });
  const rel = { id: 'r1', slo: {} };
  ok(JSON.stringify(await m.slaConstrainedRelease(rel)) === '{"allowed":true}' && audits.length === 0, '预算够、门禁都过：放行');
  fails = ['canary'];
  const r1 = await m.slaConstrainedRelease(rel);
  ok(r1.blocked === 'SLA_BUDGET_EXHAUSTED' && audits[0].release === 'r1' && audits[0].blockedBy === 'SLA', '门禁不过：拦下并审计');
  fails = []; remaining = 0;
  ok((await m.slaConstrainedRelease(rel)).blocked === 'SLA_BUDGET_EXHAUSTED' && audits.length === 2, '预算烧穿：拦下并审计');
});

await T('NODE-1002 改进闭环（修前读的是改进项上不存在的 duePassed，逾期升级永远不会走；入参与三个调用方对不上）', async () => {
  let due = Date.now() + 30 * 86400_000; let verifyOk = true;
  const tracked = []; const escalated = []; const verifications = [];
  const m = load('NODE-1002', ['slaImprovementLoop'], { inDays: (d) => due, track: async (x) => { tracked.push(x); }, verify: async (imp) => { verifications.push(imp.item); return verifyOk; }, escalate: (imp) => { escalated.push(imp.item); }, slaTrendForecast: async () => 'trend' });
  const r = await m.slaImprovementLoop([{ fix: 'a', owner: 'o1' }, { fix: 'b', verifyMetric: 'm2' }]);
  ok(r.improvements.length === 2 && r.improvements[0].owner === 'o1' && r.improvements[1].owner === 'sla-team' && r.improvements[1].verify === 'm2' && r.trend === 'trend', '收失败项数组（NODE-1014 / 1026 / 1029 的传法）：生成改进项，缺 owner 用默认值');
  ok(tracked[0] === r.improvements && escalated.length === 0 && verifications.length === 0, '期限没到：不验证也不升级');
  due = Date.now() - 1000; verifyOk = false;
  await m.slaImprovementLoop([{ fix: 'c' }]);
  ok(escalated.join() === 'c', '过了期限且验证不过：升级');
});

await T('NODE-1003 SLA 成熟度（修前对象字面量里写了四个裸省略号，语法错；weakest 没定义）', async () => {
  const scores = { 'SLA 定义完整性（SCN-SLA-703）': 0.95, '指标采集与达标率（SCN-SLA-740）': 0.75, '报告可复核（SCN-OPS-284）': 0.5, '审计闭环（SCN-SLA-997）': 0.9, '沉淀闭环（SCN-SLA-998）': 0.7 };
  let weakestSeen;
  const m = load('NODE-1003', ['slaMaturity', 'SLA_DIMS'], { autoCollect: async (c) => scores[c], minEntry: (dims) => Object.entries(dims).sort((a, b) => a[1] - b[1])[0][0], improvementFor: (w) => { weakestSeen = w; return ['imp']; } });
  const r = await m.slaMaturity();
  ok(Object.keys(m.SLA_DIMS).join() === 'promise,observe,report,compliance,knowledge' && m.SLA_DIMS.observe.level === m.SLA_DIMS.promise.level, '五个维度共用一张分级表');
  ok(JSON.stringify(r.dims) === JSON.stringify({ promise: 5, observe: 3, report: 1, compliance: 5, knowledge: 3 }), '0.9 以上 5 分、0.7 以上 3 分、其余 1 分');
  ok(r.weakest === 'report' && weakestSeen === 'report' && r.improvements.join() === 'imp', '木桶：拿分最低的维度去生成改进项');
  ok(m.SLA_DIMS.promise.level(0.9) === 5 && m.SLA_DIMS.promise.level(0.7) === 3 && m.SLA_DIMS.promise.level(0.699) === 1, '分级边界');
});

await T('NODE-1004 跨服务 SLA 一致性（修前没有返回值，NODE-1014 / 1026 / 1027 拿不到审计结果）', async () => {
  const slas = { a: 0.995, b: 0.995, c: 0.995, d: 0.999 };
  const alerts = [];
  const m = load('NODE-1004', ['crossServiceSlaCheck'], { slaOf: (s) => ({ compliance: slas[s] }), alert: (o) => { alerts.push(o); } });
  const r = await m.crossServiceSlaCheck({ a: ['b', 'c'], d: [] });
  ok(alerts.length === 1 && alerts[0].type === 'SLA_MATH_INCONSISTENT' && alerts[0].svc === 'a' && alerts[0].note.startsWith('上游预算 0.99002') && alerts[0].fix.includes('SCN-SLA-965'), '上游达标率连乘低于下游承诺：告警并给修复建议');
  ok(r.ok === false && r.fails.length === 1 && r.fails[0].svc === 'a', '返回 { ok, fails }');
  slas.a = 0.99;
  ok(JSON.stringify(await m.crossServiceSlaCheck({ a: ['b', 'c'], d: [] })) === '{"ok":true,"fails":[]}' && alerts.length === 1, '数学上成立：不告警');
});

await T('NODE-1005 合规变更（修前双跑用的 oldSla 没定义）', async () => {
  let okReview = true; const calls = [];
  const step = (n) => async (...a) => { calls.push([n, ...a]); return n === 'complianceReview' ? { ok: okReview, issues: ['gdpr'] } : n === 'slaOf' ? { id: 'old' } : 'approved'; };
  const m = load('NODE-1005', ['slaComplianceChange'], { ...Object.fromEntries(['slaOf', 'complianceReview', 'requireApprovals', 'dualRun', 'notify', 'archiveSlaChange'].map((n) => [n, step(n)])), audit: (o) => { calls.push(['audit', o]); } });
  const consumer = { id: 'c1', contractParty: 'legal@x' }; const newSla = { p99: 100 };
  await m.slaComplianceChange(consumer, newSla);
  ok(calls[0][0] === 'slaOf' && calls[0][1] === consumer, '先取现行 SLA');
  const dual = calls.find((c) => c[0] === 'dualRun');
  ok(dual[1] === consumer && dual[2].oldSla.id === 'old' && dual[2].newSla === newSla && dual[2].duration === '14d', '新旧 SLA 双跑 14 天');
  ok(calls.map((c) => c[0]).join() === 'slaOf,complianceReview,requireApprovals,dualRun,notify,archiveSlaChange,audit', '审查 → 审批 → 双跑 → 通知 → 归档 → 审计，顺序不乱');
  calls.length = 0; okReview = false;
  ok(JSON.stringify(await m.slaComplianceChange(consumer, newSla)) === '{"blocked":["gdpr"]}' && calls.map((c) => c[0]).join() === 'slaOf,complianceReview', '合规审查不过：带着问题项拦下，后面都不走');
});

await T('NODE-1006 SLA 豁免（核对无误）：声明豁免自动生效，其余走审批', async () => {
  const calls = [];
  const m = load('NODE-1006', ['slaExemptionRequest'], { degradationMatrix: { cache: { slaExempt: true } }, requireApprovals: async (who) => { calls.push(['approve', who]); return true; }, inHours: (h) => h * 3600_000, recordExemption: async (o) => { calls.push(['record', o]); }, audit: (o) => { calls.push(['audit', o]); }, exemptionRate: { track: (s) => { calls.push(['track', s]); } } });
  ok(JSON.stringify(await m.slaExemptionRequest({ type: 'cache' }, { id: 's' })) === '{"exempt":true,"auto":true}' && calls.length === 0, '降级矩阵里声明了豁免：自动生效，不走审批');
  await m.slaExemptionRequest({ type: 'db' }, { id: 's' });
  ok(calls[0][0] === 'approve' && calls[0][1].join() === 'owner,sla-team' && calls[1][1].approved === true && calls[1][1].expiresAt === 86_400_000 && calls[1][1].degradation.type === 'db', '没声明：走审批，记录豁免与过期时间');
  ok(calls[2][0] === 'audit' && calls[2][1].exempt === true && calls[3][0] === 'track' && calls[3][1].id === 's', '审计 + 豁免率统计');
});

await T('NODE-1007 根因聚合（修前逐个处置直接返回 promise 数组：既没等结果，处置失败也没人接）', async () => {
  let same = true; const alerts = []; const handled = []; let individualFail = false;
  const m = load('NODE-1007', ['crossTenantBreachAggregation'], { sameTimeWindow: () => same, classifyDrift: () => ['db-slow'], alert: (o) => { alerts.push(o); }, improvementsFor: () => ['fix'], individualHandle: async (b) => { handled.push(b.id); if (individualFail) throw new Error('handle failed'); return 'done'; } });
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: 'b' + i, drift: 'd' + i }));
  const r = await m.crossTenantBreachAggregation(mk(3));
  ok(r.systemic === true && r.causes.join() === 'db-slow' && r.action.join() === 'fix' && alerts[0].type === 'SYSTEMIC_BREACH' && alerts[0].tenants === 3, '3 个租户同时违约：按系统性问题处理');
  same = false;
  ok((await m.crossTenantBreachAggregation(mk(3))).join() === 'done,done,done' && handled.length === 3 && alerts.length === 1, '不在同一时间窗：逐个处理，等全部处置完拿到结果');
  ok((await m.crossTenantBreachAggregation(mk(2))).join() === 'done,done' && alerts.length === 1, '不足 3 个：逐个处理');
  individualFail = true;
  ok(await H.throws(() => m.crossTenantBreachAggregation(mk(2))) === 'handle failed', '个体处置失败：错误能传到调用方');
});

await T('NODE-1009 SLA 可视化（修前每个格子的下钻状态都写死成 BREACH）', async () => {
  const rates = { 'lat:jan': 0.999, 'lat:feb': 0.98, 'err:jan': 0.95, 'err:feb': 0.999 };
  const m = load('NODE-1009', ['slaHeatmap'], { compliance: (metric, month) => rates[`${metric}:${month}`], sloTarget: () => 0.99, levelOf: (rate) => (rate >= 0.99 ? 'green' : 'red'), thresholds: () => ({ green: 0.99 }), eventsIn: () => ['evt'], trendLine: () => 'trend', slaDetail: (c) => c });
  const r = m.slaHeatmap(['lat', 'err'], ['jan', 'feb']);
  ok(r.cells.length === 4 && r.cells.every((c) => c.level === (c.rate >= 0.99 ? 'green' : 'red')), '每个指标 × 月份一格，按达标率分级');
  ok(r.cells.filter((c) => c.drill.status === 'BREACH').map((c) => `${c.metric}:${c.month}`).join() === 'lat:feb,err:jan', '只有达标率低于承诺值的格子才标违约');
  ok(r.annotations.join() === 'evt' && r.trend === 'trend' && r.drill({ metric: 'lat', month: 'feb' }).month === 'feb', '违约标注、趋势线、下钻');
});

await T('NODE-1011 违约影响面（修前 sampleRestore 已经还原过一次，这里又除了一次采样率）', async () => {
  const calls = [];
  const m = load('NODE-1011', ['breachImpact'], { metrics: { sampleRestore: async (w, o) => { calls.push([w, o]); return { count: 1200, uniqueUsers: 30, vipUsers: 3 }; } }, severityOf: (a, o) => (o.vipCount > 0 ? 'high' : 'normal') });
  const r = await m.breachImpact({ window: [1, 2], sampleRate: 0.1, slaTier: 'gold' });
  ok(calls[0][0].join() === '1,2' && calls[0][1].rate === 0.1, '按违约窗口与采样率还原');
  ok(r.requests === 1200 && r.users === 30, '还原后的数就是结果（修前会被再放大 10 倍）');
  ok(r.tier === 'high' && r.action === '立即补偿', '有 VIP 受影响：high；gold 租户立即补偿');
  ok((await m.breachImpact({ window: [1, 2], sampleRate: 1, slaTier: 'free' })).action === '标准补偿流程', '普通租户走标准流程');
});

await T('NODE-1012 弹性压测（核对无误）', async () => {
  const runs = []; let scaleOk = true; let p99 = 80; let scaleTarget; const audits = []; const proposals = [];
  const m = load('NODE-1012', ['elasticSlaTest'], { loadTest: async (o) => { runs.push(o.qps); return { p99, id: runs.length }; }, slaQps: () => 100, waitForScale: async (o) => { scaleTarget = o.target; return { ok: scaleOk, scaleInMs: 4200 }; }, measured: (s) => ({ p99: s.p99 }), proposeSlaChange: (s, o) => { proposals.push(o); return 'proposed'; }, audit: (o) => { audits.push(o); } });
  const sla = { id: 's1', latencyP99: 100 };
  let r = await m.elasticSlaTest(sla);
  ok(runs.join() === '80,200' && scaleTarget === 200 && r.pass === true && r.segments.base.id === 1 && r.segments.surge.id === 2 && r.segments.scaledIn === 4200, '基线 0.8 倍、峰值 2 倍、等到扩容完成，三段数据都留下');
  ok(audits[0].sla === 's1' && audits[0].pass === true, '通过：审计');
  p99 = 300;
  r = await m.elasticSlaTest(sla);
  ok(r === 'proposed' && proposals[0].to.p99 === 300, '不通过：按实测值提 SLA 变更');
});

await T('NODE-1013 租户沉淀（核对无误）', async () => {
  const calls = []; let trend = 'down';
  const m = load('NODE-1013', ['tenantKnowledgeLoop'], { tenantSlaCase: async (b) => ({ id: `case-${b.id}`, prevention: `p-${b.id}`, rootCause: `r-${b.id}` }), addToTierGate: async (o) => { calls.push(['gate', o.tier, o.item]); }, addAuditRule: async (o) => { calls.push(['rule', o.scope, o.from]); }, audit: (o) => { calls.push(['audit', o.case]); }, tenantBreachTrend: () => trend, alert: (s) => { calls.push(['alert', s]); } });
  await m.tenantKnowledgeLoop([{ id: 1, tier: 'gold' }, { id: 2, tier: 'free' }]);
  ok(calls.length === 6 && calls[0].join() === 'gate,gold,p-1' && calls[1].join() === 'rule,tier:gold,r-1' && calls[2].join() === 'audit,case-1', '每条违约：案例 → 分层检查项 → 审计规则 → 审计');
  trend = 'up'; calls.length = 0;
  await m.tenantKnowledgeLoop([{ id: 3, tier: 'gold' }]);
  ok(calls.at(-1).join() === 'alert,租户沉淀失效', '违约趋势没降：告警');
});

await T('NODE-1014 多维合规审计（修前 crossServiceSlaCheck 被无参调用，函数里 Object.entries(undefined) 会崩）', async () => {
  const seen = []; const audits = []; const depsGraph = { a: ['b'] };
  const res = (name, ok) => async () => { seen.push(name); return { ok, name }; };
  const m = load('NODE-1014', ['slaAuditExtended'], { baseChecks: () => [{ name: 'b1', run: res('b1', true) }], tenantFairnessCheck: res('fair', true), crossServiceSlaCheck: async (g) => { seen.push(`cross=${g === depsGraph}`); return { ok: false, name: 'cross' }; }, slaDegradeAlignment: res('degrade', true), depsGraph, audit: (o) => { audits.push(o); }, improvementLoop: (f) => f.map((x) => x.name) });
  const r = await m.slaAuditExtended();
  ok(seen.join() === 'b1,fair,cross=true,degrade', '基础项 + 三项扩展全部执行，跨服务校验带上了依赖图');
  ok(r.failures.map((f) => f.name).join() === 'cross' && audits[0].failures === r.failures && audits[0].slaAudit === 'extended' && r.improvements.join() === 'cross', '失败项进审计，再交给改进闭环');
});

await T('NODE-1015 演练计划（核对无误）', async () => {
  let sched;
  const m = load('NODE-1015', ['slaDrillPlan'], { slaBreachCases: () => [{ id: 'c1', pattern: 'p1' }], debtToSchedule: (sc, o) => { sched = { sc, o }; return 'sched'; }, slaDrillCoverage: (s) => `cov:${s}` });
  const r = await m.slaDrillPlan();
  ok(r.schedule === 'sched' && r.coverage === 'cov:sched' && sched.o.blind === true && sched.sc[0].name === 'sla-drill-c1' && sched.sc[0].inject.breach === 'p1' && sched.sc[0].assert.notified === '<5min', '违约案例 → 演练场景，盲演排期，算覆盖度');
});

await T('NODE-1016 多服务门禁矩阵（修前模块顶层展开了没定义的 GATE_DIMENSIONS，加载即 ReferenceError）', async () => {
  const m = load('NODE-1016', ['extendedGates'], { recentCompliance: (sla) => sla.c, errorBudget: (slo) => ({ remaining: slo.r }), degradeAligned: (sla) => sla.aligned });
  const base = { security: async () => ({ ok: true }) };
  const g = m.extendedGates(base);
  ok(Object.keys(g).join() === 'security,slaCompliance,slaBudget,slaDegrade' && g.security === base.security, '四维之上扩出三维，原门禁原样保留');
  ok(JSON.stringify(await g.slaCompliance({ sla: { c: 0.96 } })) === '{"ok":true,"level":"block"}' && (await g.slaCompliance({ sla: { c: 0.94 } })).ok === false, 'SLA 达标率 95% 以上才放行');
  ok((await g.slaBudget({ slo: { r: 1 } })).ok === true && (await g.slaBudget({ slo: { r: 0 } })).ok === false, '预算烧穿：拦下');
  ok(JSON.stringify(await g.slaDegrade({ sla: { aligned: false } })) === '{"ok":false,"level":"warn"}', '降级没对齐：只告警');
});

await T('NODE-1017 改进追踪（核对无误）', async () => {
  const tickets = []; const closed = []; const escalated = [];
  const m = load('NODE-1017', ['slaImprovementTracking'], { createTicket: async (o) => { const t = { o, onDue: (fn) => { t.due = fn; } }; tickets.push(t); return t; }, verifyImprovement: async (imp) => imp.ok, closeTicket: (t) => { closed.push(t); }, escalate: (imp) => { escalated.push(imp.id); } });
  await m.slaImprovementTracking([{ id: 'i1', due: 5, verify: 'v', ok: true }, { id: 'i2', due: 6, verify: 'v2', ok: false }]);
  ok(tickets.length === 2 && tickets[0].o.id === 'i1' && tickets[0].o.due === 5 && tickets[0].o.verify === 'v' && typeof tickets[0].due === 'function', '每个改进项开工单，带上期限与验证方式');
  await tickets[0].due();
  await tickets[1].due();
  ok(closed[0] === tickets[0] && escalated.join() === 'i2', '到期验证：通过关单，没过升级');
});

await T('NODE-1000 租户公平（跨组补返回值：多维审计要组合调用它）', async () => {
  let variance = 0.05; const alerts = []; const seen = [];
  const m = load('NODE-1000', ['tenantFairnessCheck'], { TENANT_TIERS: { free: 1, pro: 1 }, tenantsOf: (tier) => [`${tier}-a`, `${tier}-b`], slaCompliance: async () => 0.99, varianceOf: (arr) => { seen.push(arr); return variance; }, threshold: 0.1, alert: (o) => { alerts.push(o); } });
  ok(JSON.stringify(await m.tenantFairnessCheck()) === '{"ok":true,"fails":[]}' && alerts.length === 0 && seen.length === 2 && seen[0].join() === '0.99,0.99', '方差在阈值内：{ ok: true, fails: [] }');
  variance = 0.2;
  const r = await m.tenantFairnessCheck();
  ok(r.ok === false && r.fails.map((f) => f.tier).join() === 'free,pro' && alerts[0].type === 'TIER_FAIRNESS' && alerts[0].tier === 'free' && alerts[0].variance === 0.2 && alerts[0].fix.includes('SCN-SLA-992'), '超阈值：记进 fails 并告警');
});

H.done(16);
})();
