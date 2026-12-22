// g156 行为断言 B 段：NODE-989 ~ NODE-999 + BAS-023 / 042 / 130 / 200 + CSS-169（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g156b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-989 违约归因（修前 correlate 没 await——候选是个 promise，分组与取首条都是空的；归因的排除项这个评分点没实现；候选不按置信度排；人工确认只有标记没有入口）', async () => {
  let cands = [];
  const audits = []; const corr = [];
  const m = load('NODE-989', ['breachAttribution', 'confirmAttribution'], {
    correlate: async (b, o) => { corr.push([b, o]); return cands; },
    groupBy: (arr, fn) => arr.reduce((o, x) => { (o[fn(x)] ||= []).push(x); return o; }, {}),
    improvementItem: (c) => [{ fix: 'fix-' + c.id }], forReviewBoard: (cls) => ({ id: 'RB-1', classified: cls }), audit: async (o) => audits.push(o),
  });
  const breach = { id: 'B1' };
  cands = [{ id: 'c1', category: 'release', confidence: 0.6 }, { id: 'c2', category: 'capacity', confidence: 0.9 }, { id: 'c3', category: 'release', confidence: 0.95, excluded: true }];
  let r = await m.breachAttribution(breach);
  ok(corr.length === 1 && corr[0][0] === breach && corr[0][1].changesets === true && corr[0][1].capacity === true && corr[0][1].deps === true, '候选从变更集 / 容量 / 依赖三个维度关联');
  ok(r.candidates.map((c) => c.id).join() === 'c2,c1' && r.top === cands[1] && r.classified.capacity.length === 1 && r.classified.release.length === 1 && r.classified.release[0].id === 'c1' && cands.length === 3, '被排除的候选不参与，其余按置信度降序，不改原数组');
  ok(r.humanConfirmed === false && r.improvements[0].fix === 'fix-c2' && r.report.id === 'RB-1' && r.breach === 'B1', '确认前只是候选：改进项按最高置信度出，报告交看板');
  const out = await m.confirmAttribution(r, 'c1', 'ops');
  ok(out === r && r.top.id === 'c1' && r.humanConfirmed === true && r.improvements[0].fix === 'fix-c1' && audits.length === 1 && audits[0].breach === 'B1' && audits[0].by === 'ops' && audits[0].rootCause.id === 'c1', '人工确认：换首选候选、改进项跟着换、记审计');
  ok(await H.throws(() => m.confirmAttribution(r, 'zz', 'ops')) === 'NOT_A_CANDIDATE' && await H.throws(() => m.confirmAttribution(r, 'c3', 'ops')) === 'NOT_A_CANDIDATE' && audits.length === 1, '不在候选里或被排除的：不能确认');
  cands = [];
  r = await m.breachAttribution(breach);
  ok(r.top === null && r.candidates.length === 0 && r.improvements.length === 0 && Object.keys(r.classified).length === 0, '没有候选：不崩');
});

await T('NODE-990 趋势预测（修前排除事件引用的是选项里不存在的 events——默认就 ReferenceError；intercept(reg) 是不存在的函数；atRisk 先用后声明；预测固定乘 12 而不是现有月数；扩容没 await）', async () => {
  const st = { hist: [0.99, 0.98, 0.97] };
  const mc = []; const scaled = []; const events = [{ month: 3 }];
  const linreg = (pts) => { const n = pts.length; const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n; const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0); return { slope, intercept: my - slope * mx }; };
  const stubs = {
    monthlyCompliance: async (sla, n, o) => { mc.push([sla, n, o]); return st.hist; }, linearRegression: (pts) => ({ ...linreg(pts), n: pts.length }),
    confidenceInterval: (hist, reg) => [reg.slope * hist.length + reg.intercept - 0.01, reg.slope * hist.length + reg.intercept + 0.01],
    scalePreemptively: async (sla) => { scaled.push(sla.id); return { scaled: true, id: sla.id }; },
  };
  const m = load('NODE-990', ['slaTrendForecast'], stubs);
  const sla = { id: 's1', slo: { compliance: 0.95 } };
  let r = await m.slaTrendForecast(sla);
  ok(mc.length === 1 && mc[0][0] === sla && mc[0][1] === 12 && Array.isArray(mc[0][2].exclude) && mc[0][2].exclude.length === 0, '取近 12 个月历史，排除清单默认为空');
  const ev0 = [{ month: 3 }]; await m.slaTrendForecast(sla, { events: ev0, applyAction: false });
  ok(mc[1][2].exclude === ev0, '排除事件时把事件清单交给历史查询');
  ok(Math.abs(r.forecast - 0.96) < 1e-9 && r.atRisk === false && r.action === null && scaled.length === 0 && Math.abs(r.ci[0] - 0.95) < 1e-9 && Math.abs(r.ci[1] - 0.97) < 1e-9, '线性趋势外推下月：0.96，不低于 SLO 不动作');
  sla.slo.compliance = 0.97; r = await m.slaTrendForecast(sla);
  ok(r.atRisk === true && r.action && r.action.scaled === true && scaled.join() === 's1', '预测低于 SLO：触发预防性扩容并等它完成');
  r = await m.slaTrendForecast(sla, { applyAction: false });
  ok(r.atRisk === true && r.action === null && scaled.length === 1, '只要预测不要动作');
  await m.slaTrendForecast(sla, { excludeEvents: false });
  ok(mc[4][2].exclude === null, '不排除事件时不传事件清单');
  const ev2 = [{ month: 9 }]; await m.slaTrendForecast(sla, { events: ev2, applyAction: false });
  ok(mc[5][2].exclude === ev2, '事件清单可以换');
  st.hist = [0.99, 0.98]; r = await m.slaTrendForecast(sla);
  ok(r.forecast === null && r.ci === null && r.atRisk === false && r.action === null && r.reason === 'HISTORY_TOO_SHORT', '历史不足 3 个月：不出预测');
  st.hist = [0.9, 0.91, 0.92, 0.93]; r = await m.slaTrendForecast(sla, { applyAction: false });
  ok(Math.abs(r.forecast - 0.94) < 1e-9, '只有 4 个月历史时外推到第 5 个月，不是硬乘 12');
  const m2 = load('NODE-990', ['slaTrendForecast'], { ...stubs, linearRegression: (pts) => { const { slope, intercept } = linreg(pts); return { slope, b: intercept }; } });
  st.hist = [0.99, 0.98, 0.97];
  r = await m2.slaTrendForecast(sla, { applyAction: false });
  ok(Math.abs(r.forecast - 0.96) < 1e-9, '回归实现把截距记在 b 上也认');
});

await T('NODE-991 SLA 门禁（修前近 7 天检查没传窗口、还打 95 折；只挂提醒级检查也要走豁免；有豁免时 pass 不认；检查抛错整个门禁直接崩）', async () => {
  const st = { comp: 0.995, budget: 10, covers: true, throwBudget: false };
  const rc = []; const eb = []; const waivers = [];
  const m = load('NODE-991', ['slaGates'], {
    recentCompliance: async (sla, days) => { rc.push([sla, days]); return st.comp; },
    errorBudget: (slo, d) => { eb.push([slo, d]); if (st.throwBudget) throw new Error('budget down'); return { remaining: st.budget }; },
    degradeMatrixCovers: async () => st.covers, requireWaiver: (rel) => { waivers.push(rel.name); return { waiver: 'REQ', release: rel.name }; },
  });
  const release = { name: 'r1', sla: { id: 's1', compliance: 0.99 }, slo: { id: 'slo1' } };
  let r = await m.slaGates(release);
  ok(rc.length === 1 && rc[0][0] === release.sla && rc[0][1] === 7 && eb[0][0] === release.slo && eb[0][1] === 30, '达标看近 7 天、预算看 30 天');
  ok(r.pass === true && r.fails.length === 0 && r.waived === false && r.waiver === null && waivers.length === 0, '三维检查都过：放行');
  st.comp = 0.985; r = await m.slaGates(release);
  ok(r.pass === false && r.fails.length === 1 && r.fails[0].name === 'compliance-7d' && r.fails[0].level === 'block' && r.waived === false && r.waiver && r.waiver.release === 'r1' && waivers.length === 1, '近 7 天达标率低于承诺：阻断，要走豁免');
  st.comp = 0.99; st.covers = false; r = await m.slaGates(release);
  ok(r.pass === true && r.fails.map((f) => f.name).join() === 'degrade-matrix' && r.fails[0].level === 'warn' && r.waiver === null && waivers.length === 1, '只挂了提醒级检查：照常放行，不触发豁免');
  st.covers = true; st.budget = 0; r = await m.slaGates(release);
  ok(r.pass === false && r.fails.length === 1 && r.fails[0].name === 'budget-remaining' && r.fails[0].level === 'block', '错误预算用完：阻断');
  release.waiver = { valid: true }; r = await m.slaGates(release);
  ok(r.pass === true && r.waived === true && r.waiver === null && waivers.length === 2, '有效豁免：带阻断项放行，不再重复要豁免');
  release.waiver = { valid: false }; r = await m.slaGates(release);
  ok(r.pass === false && r.waived === false && r.waiver && r.waiver.release === 'r1', '豁免无效：仍然阻断');
  st.budget = 10; st.throwBudget = true; release.waiver = undefined; r = await m.slaGates(release);
  ok(r.pass === false && r.fails.length === 1 && r.fails[0].name === 'budget-remaining' && r.fails[0].error === 'Error: budget down', '检查本身出错：按不通过处理并带上错误');
});

await T('NODE-992 租户分层（修前 capacityFor 没 await——拿 promise 比容量永远不超，巡检从不告警；alert 没 await；没有返回值；分层的变更这个需求点没实现）', async () => {
  const alerts = []; const audits = []; const caps = { gold: 1500, silver: 400, bronze: 100 };
  const m = load('NODE-992', ['tenantTierCheck', 'changeTenantTier', 'TENANT_TIERS'], {
    tenantsOf: (tier) => ({ gold: [{ id: 'g1' }, { id: 'g2' }], silver: [{ id: 's1' }], bronze: [] })[tier],
    capacityFor: async (tier) => caps[tier], alert: async (o) => alerts.push(o), audit: async (o) => audits.push(o),
  });
  ok(m.TENANT_TIERS.gold.quota.qps === 1000 && m.TENANT_TIERS.silver.sla.availability === 0.999 && m.TENANT_TIERS.bronze.quota.qps === 50, '金 / 银 / 铜三层的承诺与配额');
  let r = await m.tenantTierCheck();
  ok(alerts.length === 1 && alerts[0].type === 'TIER_CAP_MISMATCH' && alerts[0].tier === 'gold' && alerts[0].required === 2000 && alerts[0].cap === 1500 && /SCN-NODE-699/.test(alerts[0].fix), '金层 2 个租户 × 1000 QPS 超过分层容量：告警');
  ok(r.findings.length === 1 && r.findings[0] === alerts[0] && r.aligned === false, '返回发现项与对齐结论');
  caps.gold = 2500; alerts.length = 0;
  r = await m.tenantTierCheck();
  ok(alerts.length === 0 && r.findings.length === 0 && r.aligned === true, '各层容量都够：对齐');
  const t = { id: 't9', tier: 'gold' };
  ok(await H.throws(() => m.changeTenantTier(t, 'silver', { by: 'ops' })) === 'TIER_CAP_EXCEEDED' && t.tier === 'gold' && audits.length === 0, '目标层加上这个租户后容量不够：拒绝变更');
  const out = await m.changeTenantTier(t, 'bronze', { by: 'ops' });
  ok(out === t && t.tier === 'bronze' && audits.length === 1 && audits[0].tenant === 't9' && audits[0].from === 'gold' && audits[0].to === 'bronze' && audits[0].by === 'ops', '变更成功：留审计');
  ok(await H.throws(() => m.changeTenantTier(t, 'platinum')) === 'UNKNOWN_TIER:platinum' && audits.length === 1, '未知层级：报错');
});

await T('NODE-993 违约分级（修前处置矩阵只有两格，兜底取的 bronze-P0 根本不存在——金 P1、银 P0 这些组合一调就崩；audit 没 await；没有返回值）', async () => {
  const esc = []; const tracked = []; const audits = []; let slow = false;
  const m = load('NODE-993', ['handleTenantBreach', 'HANDLING_MATRIX'], {
    escalate: async (...a) => esc.push(a), track: async (b) => tracked.push(b.id),
    audit: async (o) => { audits.push(o); if (slow) await new Promise((r) => setTimeout(r, 25)); },
  });
  const mx = m.HANDLING_MATRIX;
  ok(Object.keys(mx).length === 9 && mx['gold-P0'].escalate === 'immediate' && mx['gold-P0'].team === 'gold-team' && mx['bronze-P1'].escalate === 'next-day' && mx['bronze-P1'].team === 'shared', '矩阵 9 个组合全覆盖，原有两格不变');
  const b1 = { id: 'b1', tier: 'gold', level: 'P1' };
  let r = await m.handleTenantBreach(b1);
  ok(r.escalate === 'immediate' && r.team === 'gold-team' && esc[0][0] === 'gold-team' && esc[0][1].breach === b1 && esc[0][1].within === 'immediate' && tracked.join() === 'b1' && audits[0].breach === 'b1' && audits[0].handling === r, '金租户：即时升级到专属团队，跟踪并审计');
  const pick = async (tier, level) => { const h = await m.handleTenantBreach({ id: 'x', tier, level }); return h.escalate + '/' + h.team; };
  ok([await pick('gold', 'P2'), await pick('silver', 'P0'), await pick('silver', 'P1'), await pick('silver', 'P2'), await pick('bronze', 'P0'), await pick('bronze', 'P2')].join(' ') === 'immediate/gold-team immediate/shared 4h/shared next-day/shared immediate/shared next-day/shared', '金租户各级别都即时，其余按级别定时效、走公共团队');
  ok(await H.throws(() => m.handleTenantBreach({ id: 'b7', tier: 'platinum', level: 'P9' })) === 'NO_HANDLING:platinum-P9', '矩阵没覆盖的组合：显式报错');
  slow = true; let done = false; const n = audits.length;
  m.handleTenantBreach({ id: 'b8', tier: 'silver', level: 'P1' }).then(() => { done = true; });
  await H.tick();
  ok(done === false && audits.length === n + 1, '审计还没写完不返回');
  for (let i = 0; i < 200 && !done; i++) await H.tick();
  ok(done === true, '审计写完后返回');
});

await T('NODE-995 租户报告（修前是顶层 schedule 片段——加载即崩；一个租户出错整轮中断；分发不带摘要；没有返回值）', async () => {
  const sends = []; const archives = []; const alerts = []; const snaps = []; const renders = []; const crons = [];
  let dead = null;
  const m = load('NODE-995', ['generateTierReports', 'scheduleTierReports'], {
    TENANT_TIERS: { gold: {}, silver: {}, bronze: {} }, lastMonth: () => 'last-month',
    tenantsOf: (tier) => ({ gold: [{ id: 'g1', ownerRole: 'ops' }], silver: [{ id: 's1', ownerRole: 'dba' }], bronze: [] })[tier],
    snapshotData: async (t, o) => { snaps.push([t.id, o.range]); if (t.id === dead) throw new Error('no data'); return { id: 'rev-' + t.id, calVer: 'v2' }; },
    renderReport: async (snap, o) => { renders.push([snap.id, o.template, o.audience]); return 'PDF:' + o.template; }, boardACL: (t) => 'ACL:' + t.id,
    send: async (msg) => sends.push(msg), archiveReport: async (pdf, snap) => archives.push([pdf, snap.id]), summaryOf: (snap) => 'SUM:' + snap.id,
    alert: async (o) => alerts.push(o),
  });
  let sent = await m.generateTierReports('Q1');
  ok(sent.length === 2 && sent[0].tenant === 'g1' && sent[0].tier === 'gold' && sent[0].dataRev === 'rev-g1' && sent[1].tenant === 's1' && sent[1].tier === 'silver', '按层逐个租户出报告');
  ok(renders.map((x) => x.join()).join(' | ') === 'rev-g1,sla-gold,ACL:g1 | rev-s1,sla-silver,ACL:s1', '每个租户用所在层的模板与权限');
  ok(sends[0].to === 'ops' && sends[0].attach === 'PDF:sla-gold' && sends[0].summary === 'SUM:rev-g1' && sends[0].meta.dataRev === 'rev-g1' && sends[0].meta.calVer === 'v2' && archives.length === 2, '分发带摘要与可复核版本，报告归档');
  ok(snaps.length === 2 && snaps[0][1] === 'Q1', '按时间范围取快照');
  dead = 's1'; alerts.length = 0;
  sent = await m.generateTierReports('Q2');
  ok(sent.length === 1 && sent[0].tenant === 'g1' && alerts.length === 1 && alerts[0].type === 'TIER_REPORT_FAILED' && alerts[0].tenant === 's1' && alerts[0].tier === 'silver', '一个租户出错：告警，其余租户照常出');
  m.scheduleTierReports((cron, fn) => crons.push([cron, fn]));
  const n = snaps.length; await crons[0][1]();
  ok(crons[0][0] === '0 9 1 * *' && snaps.length > n && snaps.slice(n).every((x) => x[1] === 'last-month'), '每月 1 号出上月报告');
});

await T('NODE-996 趋势行动（修前 actions.sort(byPriority) 引用不存在的比较函数；扩容解决即 return——最关键的那一步反而没进审计；预测里的扩容与清单里的扩容会执行两次；没有返回值）', async () => {
  const st = { forecast: { atRisk: false, forecast: 0.99, ci: [0.98, 1] } };
  const fc = []; const audits = []; const calls = [];
  const m = load('NODE-996', ['trendPrevention'], {
    slaTrendForecast: async (sla, o) => { fc.push([sla, o]); return st.forecast; },
    scalePreemptively: async () => { calls.push('scale'); return st.scale; }, verifyDegradeMatrix: async () => { calls.push('degrade-matrix'); return { ok: true, gaps: 0 }; },
    proposeSlaChange: async (sla, o) => { calls.push(['sla-change', o]); return { ok: false }; }, audit: async (o) => audits.push(o),
  });
  const sla = { id: 's1' };
  let r = await m.trendPrevention(sla);
  ok(r.atRisk === false && r.forecast === st.forecast && r.done.length === 0 && calls.length === 0 && audits.length === 0, '没有风险：不行动');
  ok(fc[0][0] === sla && fc[0][1] && fc[0][1].applyAction === false, '复用趋势预测，但只要预测，动作由清单执行');
  st.forecast = { atRisk: true, forecast: 0.9, ci: [0.85, 0.95] }; st.scale = { ok: true };
  r = await m.trendPrevention(sla);
  ok(calls.join() === 'scale' && r.atRisk === true && r.forecast === st.forecast && r.done.length === 1 && r.done[0].action === 'scale' && r.done[0].ok === true, '扩容解决：后面的动作不再执行');
  ok(audits.length === 1 && audits[0].sla === 's1' && audits[0].action === 'scale' && audits[0].result.ok === true, '成功的那一步也进审计');
  calls.length = 0; audits.length = 0; st.scale = { ok: false };
  r = await m.trendPrevention(sla);
  ok(calls.map((c) => Array.isArray(c) ? c.join(' ') : c).join(' | ') === 'scale | degrade-matrix | sla-change [object Object]' && r.done.map((d) => d.action + ':' + d.ok).join() === 'scale:false,degrade-matrix:true,sla-change:false', '扩容没解决：按优先级把降级预案、SLA 修正都跑一遍');
  ok(calls[2][1].to === 0.85 && audits.length === 3 && audits[2].action === 'sla-change', 'SLA 修正按区间下限提，每步都记审计');
});

await T('NODE-997 SLA 审计（修前 reports / burnouts / breaches 是未定义标识符；一项审计抛错整轮没有结论；审计报告不带全量结果；闭环的修复建议没实现）', async () => {
  const st = { fail: null, throw: null }; const seen = []; const audits = [];
  const m = load('NODE-997', ['slaAudit', 'scheduleSlaAudit'], {
    allReports: async () => { seen.push('allReports'); return [{ id: 'r1' }]; }, allBurnouts: async () => { seen.push('allBurnouts'); return [{ id: 'b1' }]; },
    openBreaches: async () => { seen.push('openBreaches'); return [{ id: 'br1' }]; },
    sloSlaAlignment: async () => ({ ok: true, aligned: 3 }),
    verifyReplication: async (rs) => { seen.push(['vr', rs]); if (st.throw === 'vr') throw new Error('db down'); return { ok: st.fail !== 'vr', checked: rs.length }; },
    freezeExecuted: async (bs) => { if (st.throw === 'fe') throw new Error('db down'); return { ok: st.fail !== 'fe', frozen: bs.length }; }, breachesClosed: async (brs) => ({ ok: true, closed: brs.length }),
    audit: async (o) => audits.push(o), fixOf: (f) => ({ fix: 'FIX:' + f.name }),
  });
  let r = await m.slaAudit();
  ok(seen.filter((x) => typeof x === 'string').join() === 'allReports,allBurnouts,openBreaches', '审计数据默认按需取');
  ok(r.results.map((x) => x.name + ':' + x.ok).join() === 'slo-strict-than-sla:true,report-replicable:true,budget-freeze-executed:true,breach-tracked:true' && r.failures.length === 0 && r.fixes.length === 0, '四项审计都过');
  ok(r.results[0].aligned === 3 && r.results[1].checked === 1, '审计项自己带出的细节留在结果里');
  ok(typeof r.at === 'number' && audits.length === 1 && audits[0].slaAudit === true && audits[0].results === r.results && audits[0].failures === r.failures, '审计报告带全量结果落审计');
  st.fail = 'vr'; st.throw = 'fe';
  r = await m.slaAudit();
  ok(r.failures.map((f) => f.name).join() === 'report-replicable,budget-freeze-executed' && r.failures[1].error === 'Error: db down' && r.results[2].ok === false && r.results.length === 4, '一项不通过、一项抛错：都算失败，整轮照常出结论');
  ok(r.fixes.length === 2 && r.fixes[0].check === 'report-replicable' && r.fixes[0].fix === 'FIX:report-replicable' && audits.length === 2, '失败项各带修复建议');
  seen.length = 0; st.fail = null; st.throw = null;
  r = await m.slaAudit({ reports: [{ id: 'r9' }], burnouts: [{ id: 'b9' }], breaches: [] });
  ok(seen.length === 1 && seen[0][0] === 'vr' && seen[0][1][0].id === 'r9' && r.failures.length === 0, '审计数据可以从外部传入，不再取默认值');
  const crons = []; m.scheduleSlaAudit((cron, fn) => crons.push([cron, fn]));
  ok(crons[0][0] === '0 3 1 * *' && (await crons[0][1]()).results.length === 4, '每月 1 号凌晨 3 点跑一轮');
});

await T('NODE-998 SLA 沉淀（修前 slaBreachTrend 没 await——拿 promise 比字符串永远不等，「沉淀失效」告警每轮必发；规则加不进去时整个循环中止，规则的降级没实现；audit 没 await；没有返回值）', async () => {
  const st = { trend: 'down' }; const gates = []; const rules = []; const audits = []; const alerts = [];
  const m = load('NODE-998', ['slaKnowledgeLoop'], {
    slaCase: async (b) => ({ id: 'case-' + b.id, prevention: 'prev-' + b.id, metric: 'metric-' + b.id, rootCause: 'root-' + b.id }),
    addToGate: async (o) => gates.push(o), addAuditRule: async (o) => { if (o.from === 'root-b2') throw new Error('RULE_INVALID'); rules.push(o); },
    audit: async (o) => audits.push(o), slaBreachTrend: async () => st.trend, alert: async (s) => alerts.push(s),
  });
  const breaches = [{ id: 'b1' }, { id: 'b2' }, { id: 'b3' }];
  let r = await m.slaKnowledgeLoop(breaches);
  ok(r.cases.join() === 'case-b1,case-b2,case-b3' && gates.map((g) => g.item + '/' + g.verify).join() === 'prev-b1/metric-b1,prev-b2/metric-b2,prev-b3/metric-b3', '每条违约沉淀成案例，预防措施进门禁');
  ok(rules.length === 2 && r.degraded.length === 1 && r.degraded[0].case === 'case-b2' && r.degraded[0].error === 'Error: RULE_INVALID' && audits.length === 3, '规则加不进去：降级记录，后面的案例继续沉淀');
  ok(r.recurrence === 'down' && alerts.length === 0, '违约趋势在降：不告警');
  st.trend = 'flat';
  r = await m.slaKnowledgeLoop(breaches);
  ok(r.recurrence === 'flat' && alerts.length === 1 && /沉淀失效/.test(alerts[0]), '趋势没降：告警');
});

await T('NODE-999 SLA 控制台（修前不是 async——五个区返回的都是裸 promise，不是数据；breaches 是未定义标识符，加载即崩；趋势区会顺手触发扩容，违背只聚合不决策）', async () => {
  const st = { trackDown: false }; const fc = []; const kl = [];
  const m = load('NODE-999', ['slaConsole'], {
    month: () => '2026-11', notifySlaBoard: async (mo) => 'BOARD:' + mo,
    breachTracker: async (c) => { if (st.trackDown) throw new Error('tracker down'); return 'TRACK:' + c.id; },
    slaTrendForecast: async (sla, o) => { fc.push([sla, o]); return { atRisk: true, forecast: 0.9 }; },
    slaAudit: async () => ({ failures: [], results: [] }), slaKnowledgeLoop: async (br) => { kl.push(br); return 'KNOW:' + br.length; },
  });
  const c = { id: 'c1', sla: { id: 's1' } };
  let r = await m.slaConsole(c, { breaches: [{ id: 'b1' }] });
  ok(r.board === 'BOARD:2026-11' && r.breaches === 'TRACK:c1' && r.forecast.atRisk === true && r.audit.failures.length === 0 && r.knowledge === 'KNOW:1', '五区都拿到数据，不是 promise');
  ok(fc.length === 1 && fc[0][0] === c.sla && fc[0][1].applyAction === false, '趋势区只取预测，不触发扩容');
  ok(['advice', 'governance', 'data', 'loop'].every((k) => Array.isArray(r.map[k]) && r.map[k].length > 0), '带 SLA 能力地图');
  st.trackDown = true;
  r = await m.slaConsole(c);
  ok(r.breaches.error === 'Error: tracker down' && r.board === 'BOARD:2026-11' && r.knowledge === 'KNOW:0' && kl.length === 2, '一个区挂了：该区给错误，其余区照常，违约清单默认为空');
});

await T('BAS-023 宽松相等（修前示例直接读未声明的 x——演示 x == null 的那行本身就是 ReferenceError）', async () => {
  const m = load('BAS-023', ['__v'], {}, "\nconst __v = [0 == '', '1' == true, null == 0, 0 === '', x == null, x];");
  ok(m.__v[0] === true && m.__v[1] === true && m.__v[2] === false && m.__v[3] === false, '前四行与注释一致');
  ok(m.__v[4] === true && m.__v[5] === null, 'x 为 null 时 x == null 为 true（x 未赋值的那行在它之前已经求值，不抛错）');
});

await T('BAS-042 回调 / Promise / async（修前 Promise 链是顶层片段，getUser 与 id 都未定义——加载即崩）', async () => {
  const errs = []; const logs = []; const asked = [];
  const m = load('BAS-042', ['loadByPromise', 'load'], {
    getUser: async (id) => { asked.push(id); if (id === 'bad') throw new Error('no user'); return { id: 'u-' + id }; },
    getOrders: async (uid) => [uid, 'o1'], handleError: (e) => errs.push(e.message), console: { log: (...a) => logs.push(a) },
  });
  const p = m.loadByPromise('a');
  ok(p instanceof Promise, 'Promise 链版返回 promise');
  await p;
  ok(logs.length === 1 && logs[0][0].join() === 'u-a,o1' && asked.join() === 'a', '链式：上一层的返回值传给下一层');
  await m.loadByPromise('bad');
  ok(errs.join() === 'no user' && logs.length === 1, '链上出错：落到 catch');
  const r = await m.load('b');
  ok(r.join() === 'u-b,o1' && asked.join() === 'a,bad,b', 'async/await 版把结果返回出来');
  const r2 = await m.load('bad');
  ok(r2 === undefined && errs.join() === 'no user,no user', 'await 版出错：try/catch 捕获');
});

await T('BAS-130 严格模式（修前 function g(a, a) 在严格模式下是语法错——整段代码解析失败，前面的演示一行都跑不了；x = 1 的 ReferenceError 没接，加载即崩）', async () => {
  const logs = [];
  const m = load('BAS-130', [], { console: { log: (...a) => logs.push(a) } });
  ok(m && logs.length === 3 && logs[0][0] === 'ReferenceError', '未声明就赋值：ReferenceError');
  ok(logs[1][0] === undefined, '普通函数调用 this 是 undefined');
  ok(logs[2][0] === 'SyntaxError', '参数重名：放进字符串里单独解析，拿到 SyntaxError');
});

await T('BAS-200 弱网感知（修前直接读 navigation 条目的 responseStart——没有条目的环境（Worker / 非页面脚本）加载即崩）', async () => {
  const logs = []; const added = []; const entries = []; const types = [];
  const nav = { connection: { saveData: false, rtt: 800, effectiveType: '4g' } };
  const stubs = {
    navigator: nav, document: { documentElement: { classList: { add: (c) => added.push(c) } } },
    performance: { getEntriesByType: (t) => { types.push(t); return entries; } }, console: { log: (...a) => logs.push(a) },
  };
  const run = () => load('BAS-200', [], stubs);
  run();
  ok(added.join() === 'lite', 'rtt 超过 500ms：切轻量模式');
  added.length = 0; nav.connection = { saveData: false, rtt: 50, effectiveType: '4g' }; run();
  ok(added.length === 0, '网络正常：不加类');
  nav.connection = { saveData: false, rtt: 50, effectiveType: '2g' }; run();
  ok(added.join() === 'lite', '2g：切轻量');
  added.length = 0; nav.connection = { saveData: true, rtt: 50, effectiveType: '4g' }; run();
  ok(added.join() === 'lite', '省流量模式：切轻量');
  added.length = 0; nav.connection = undefined; run();
  ok(added.length === 0, '没有 connection：跳过');
  nav.connection = null; entries.push({ requestStart: 100, responseStart: 350 }); run();
  ok(added.length === 0 && logs.length === 1 && logs[0].join() === 'TTFB,250' && types.join() === 'navigation,navigation,navigation,navigation,navigation,navigation', 'TTFB = responseStart - requestStart');
  logs.length = 0; entries.length = 0; run();
  ok(logs.length === 0, '没有 navigation 条目：不算 TTFB，不崩');
});

await T('CSS-169 design token 构建（修前按旧文档写 require + StyleDictionary.extend 静态方法——style-dictionary 5.x 是纯 ESM 包、extend 已不是静态方法，脚本在新版上跑不起来）', async () => {
  const made = [];
  class FakeSD {
    static VERSION = '5.8.1';
    constructor(cfg) { this.config = cfg; this.built = []; made.push(this); }
    async extend(cfg) { Object.assign(this.config, cfg); return this; }
    async buildAllPlatforms() { for (const [name, p] of Object.entries(this.config.platforms)) this.built.push([name, p.transformGroup, p.buildPath, p.files.map((f) => f.format)]); return this; }
  }
  const m = load('CSS-169', [], { require: (n) => { if (n === 'style-dictionary') return { __esModule: true, default: FakeSD }; throw new Error('EXT_DEP: ' + n); } });
  ok(made.length === 1 && made[0].config.source.join() === 'tokens/**/*.json', 'v4 起是 new StyleDictionary(config)，包里没有静态 extend 可调');
  const css = made[0].config.platforms.css, js = made[0].config.platforms.js;
  ok(css.transformGroup === 'css' && css.buildPath === 'dist/' && css.files[0].destination === 'tokens.css' && css.files[0].format === 'css/variables' && css.files[0].options.selector === ':root', 'CSS 平台：css 转换组、css/variables 格式、:root 选择器');
  ok(js.transformGroup === 'js' && js.buildPath === 'dist/' && js.files[0].destination === 'tokens.js' && js.files[0].format === 'javascript/es6', 'JS 平台：javascript/es6');
  await H.tick();
  ok(JSON.stringify(made[0].built) === JSON.stringify([['css', 'css', 'dist/', ['css/variables']], ['js', 'js', 'dist/', ['javascript/es6']]]), 'buildAllPlatforms 跑完两个平台');
  class DeadSD { static VERSION = '5.8.1'; constructor(cfg) { this.config = cfg; } async buildAllPlatforms() { throw new Error('bad token'); } }
  const errs = []; const proc = { exitCode: 0 }; const un0 = H.noUnhandled.length;
  load('CSS-169', [], { require: () => ({ __esModule: true, default: DeadSD }), console: { error: (...a) => errs.push(a) }, process: proc });
  await H.tick(); await H.tick();
  ok(errs.length === 1 && errs[0][0] === 'token 构建失败' && errs[0][1].message === 'bad token' && proc.exitCode === 1 && H.noUnhandled.length === un0, '构建失败：报错并以非零码退出，不留未处理的拒绝');
});

H.done(15);
})();
