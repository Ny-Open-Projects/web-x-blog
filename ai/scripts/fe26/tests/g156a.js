// g156 行为断言 A 段：NODE-951 ~ NODE-988（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g156a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-951 决策建议（修前 else-if 链只记第一个命中的原因：历史成功率低会把日历冲突盖成「收窄范围」；风险因子取了不参与判定；带病发布只是建议延期、没有拦截标记）', async () => {
  const st = { health: { degraded: false }, history: { successRate: 0.95 }, cal: { conflict: false }, risk: 'low' };
  const m = load('NODE-951', ['releaseAdvice'], {
    systemHealth: async () => st.health, similarSuccessRate: async () => st.history, calendarConflicts: async () => st.cal,
    riskLevel: async () => st.risk, dataConfidence: (f) => 'C:' + f.history.successRate,
  });
  let r = await m.releaseAdvice({ id: 'p1' });
  ok(r.advice === 'PROCEED' && r.block === false && r.reasons.length === 0 && r.confidence === 'C:0.95' && /SCN-OPS-283/.test(r.note) && r.factors.health === st.health, '各因子正常：建议放行，置信度由因子算出');
  st.health = { degraded: true }; st.history = { successRate: 0.7 }; st.cal = { conflict: true };
  r = await m.releaseAdvice({ id: 'p1' });
  ok(r.advice === 'DELAY' && r.block === true && r.reasons.join() === '系统异常,日历冲突,历史成功率低', '带病 + 日历冲突 + 历史低：延期并拦截，三条原因都记');
  st.health = { degraded: false }; st.cal = { conflict: false };
  r = await m.releaseAdvice({});
  ok(r.advice === 'NARROW-SCOPE' && r.block === false && r.reasons.join() === '历史成功率低', '只有历史成功率低：收窄范围');
  st.history = { successRate: 0.9 }; st.risk = 'high';
  r = await m.releaseAdvice({});
  ok(r.advice === 'NARROW-SCOPE' && r.reasons.join() === '高风险变更', '高风险变更：收窄范围');
  st.risk = { level: 'high' };
  r = await m.releaseAdvice({});
  ok(r.advice === 'NARROW-SCOPE', '风险等级是对象形态也认');
  st.risk = { level: 'low' }; st.history = { successRate: 0.7 }; st.cal = { conflict: true };
  r = await m.releaseAdvice({});
  ok(r.advice === 'DELAY' && r.block === false && r.reasons.join() === '日历冲突,历史成功率低', '没有带病时延期只是建议（不拦截），延期盖过收窄');
});

await T('NODE-952 组合审批（修前组合风险没 await——拿 promise 取 level 恒为 undefined，模板查不到直接崩；自批过滤后没人审批也没人管；摘要每个节点算一遍；审计没 await；没有返回风险等级）', async () => {
  const members = { 'tech-lead': ['u1', 'u3', 'u4'], vp: ['u2', 'u5'], cto: ['u9'] };
  const templates = { normal: [{ role: 'tech-lead', timeout: '4h', escalateTo: 'vp' }], high: [{ role: 'tech-lead', timeout: '2h', escalateTo: 'vp' }, { role: 'vp', timeout: '4h', escalateTo: 'cto' }] };
  let level = 'high'; const audits = []; let briefCalls = 0;
  const m = load('NODE-952', ['comboApprovalFlow'], {
    comboRiskAssessment: async () => ({ level }), APPROVAL_TEMPLATES: templates,
    activeMembers: async (role) => members[role], comboBrief: async (plans) => { briefCalls++; return 'brief:' + plans.map(p => p.app).join('+'); },
    audit: async (o) => audits.push(o),
  });
  const plans = [{ app: 'a', by: 'u1' }, { app: 'b', by: 'u2' }];
  let r = await m.comboApprovalFlow(plans);
  ok(r.risk === 'high' && r.flow.length === 2 && r.flow[0].role === 'tech-lead' && r.flow[0].approvers.join() === 'u3,u4' && r.flow[0].brief === 'brief:a+b' && r.flow[0].timeout === '2h' && r.flow[0].escalate === 'vp' && r.flow[1].role === 'vp' && r.flow[1].approvers.join() === 'u5' && r.flow[1].timeout === '4h' && r.flow[1].escalate === 'cto', '按组合风险路由到高风险模板，两级审批都带上时效与升级去向');
  ok(briefCalls === 1 && audits.length === 1 && audits[0].combo.join() === 'a,b' && audits[0].flow === r.flow, '摘要只算一次、审计带组合与流程');
  members['tech-lead'] = ['u1'];
  r = await m.comboApprovalFlow(plans);
  ok(r.flow[0].role === 'vp' && r.flow[0].approvers.join() === 'u5' && r.flow[0].timeout === '2h', '角色下能批的人全是发布人：往上报给升级角色，仍然过滤自批');
  members['tech-lead'] = ['u1', 'u3', 'u4'];
  level = 'critical';
  r = await m.comboApprovalFlow(plans);
  ok(r.flow.length === 1 && r.flow[0].role === 'tech-lead' && r.flow[0].timeout === '4h', '模板没配的等级按常规模板走');
  r = await m.comboApprovalFlow([]);
  ok(r.flow.length === 0 && r.risk === null, '空组合不出审批节点');
});

await T('NODE-955 SLA 跟踪（修前 compliance 取的是数组的 .compliance——恒为 undefined；报告不带达标数据就生成；归因叙事这个评分点没实现；没有达标结论）', async () => {
  let actual = [
    { key: 'availability', compliance: 0.999, slo: { compliance: 0.9995 }, cause: '发布引发' },
    { key: 'latency', compliance: 0.995, slo: { compliance: 0.99 } },
  ];
  const pdfs = []; const seen = []; const consumer = { id: 'c1' };
  const m = load('NODE-955', ['slaTracking'], {
    metrics: { monthly: async (c, mo) => { seen.push([c, mo]); return actual; } },
    slaReportPdf: async (c, mo, o) => { pdfs.push([c, mo, o]); return { id: 'pdf-1' }; },
  });
  let r = await m.slaTracking(consumer, '2026-10');
  ok(seen.length === 1 && seen[0][0] === consumer && seen[0][1] === '2026-10', '按依赖方和月份取月度指标');
  ok(r.breaches.length === 1 && r.breaches[0].key === 'availability' && Math.abs(r.compliance - 0.997) < 1e-12 && r.met === false && r.action === '按 SLA 条款处置', '月度达标率取各指标平均，有违约就按条款处置');
  ok(r.per.length === 1 && r.per[0].metric === 'availability' && r.per[0].actual === 0.999 && r.per[0].slo === 0.9995 && r.per[0].narrative.includes('发布引发') && r.per[0].narrative.includes((0.999 * 100).toFixed(2) + '%') && r.per[0].narrative.includes((0.9995 * 100).toFixed(2) + '%'), '逐项违约带归因叙事');
  ok(r.report.id === 'pdf-1' && pdfs.length === 1 && pdfs[0][0] === consumer && pdfs[0][1] === '2026-10' && pdfs[0][2].breaches === r.breaches && Math.abs(pdfs[0][2].compliance - 0.997) < 1e-12, '报告拿到达标率与违约清单');
  actual = [{ key: 'availability', compliance: 0.9999, slo: { compliance: 0.9995 } }, { key: 'latency', compliance: 0.995, slo: { compliance: 0.99 } }];
  r = await m.slaTracking(consumer, '2026-11');
  ok(r.breaches.length === 0 && r.met === true && r.action === null && r.per.length === 0 && Math.abs(r.compliance - 0.99745) < 1e-12, '全部达标：无处置动作');
  actual = [{ key: 'latency', compliance: 0.985, slo: { compliance: 0.99 } }];
  r = await m.slaTracking(consumer, '2026-12');
  ok(r.per[0].narrative.includes('待归因'), '没有归因信息：写待归因');
});

await T('NODE-959 通知偏好（修前关键类型只是标了 overridable、静音照样存下去；prefs(consumer) 没记录时取下标直接崩；路由只认 event.critical 这个标记、不认关键事件表；审计没 await；设置偏好没有返回值）', async () => {
  const store = { c1: { BREACH: { channel: 'im', muted: true }, digest: { channel: 'email', muted: true } } };
  const saved = []; const audits = []; const notes = [];
  const m = load('NODE-959', ['setNotifyPrefs', 'route'], {
    CRITICAL_EVENTS: ['BREACH'], savePrefs: async (c, p) => saved.push([c, p]), audit: async (o) => audits.push(o),
    prefs: (c) => store[c], DEFAULT_PREFS: { channel: 'email', muted: false }, skip: () => 'SKIPPED', notify: (ch, ev) => { notes.push([ch, ev.type]); return 'SENT'; },
  });
  const input = [{ type: 'digest', channel: 'email', muted: true }, { type: 'BREACH', channel: 'im', muted: true }];
  const out = await m.setNotifyPrefs('c1', input);
  ok(out.length === 2 && out[0].muted === true && out[0].overridable === true && out[1].muted === false && out[1].overridable === false && input[1].muted === true, '关键通知申请静音也不生效，普通通知保留静音，入参不被改写');
  ok(saved.length === 1 && saved[0][0] === 'c1' && saved[0][1] === out && audits.length === 1 && audits[0].consumer === 'c1' && audits[0].prefs === out, '保存校验后的偏好并记审计');
  ok(m.route({ type: 'BREACH' }, 'c1') === 'SENT' && notes.pop().join() === 'im,BREACH', '关键事件即使静音也照发');
  ok(m.route({ type: 'digest' }, 'c1') === 'SKIPPED' && notes.length === 0, '普通事件被静音：跳过');
  ok(m.route({ type: 'other', critical: true }, 'c1') === 'SENT' && notes.pop().join() === 'email,other', '带 critical 标记的事件走默认渠道照发');
  ok(m.route({ type: 'other' }, 'c1') === 'SENT' && notes.pop().join() === 'email,other', '没配偏好的事件类型走默认偏好');
  ok(m.route({ type: 'digest' }, 'nobody') === 'SENT' && notes.pop().join() === 'email,digest', '这个依赖方没有偏好记录：走默认值，不崩');
  ok(m.route({ type: 'BREACH', critical: false }, 'c1') === 'SENT' && notes.pop().join() === 'im,BREACH', '显式写 critical: false 也关不掉关键类型');
});

await T('NODE-960 决策执行（修前模块顶层直接引用 setGray 等处理函数——加载即崩；自动放量 ≤25% 的边界没实现；未知动作静默算完；执行失败没有审计；验证不通过没有任何处置）', async () => {
  const calls = []; const audits = []; const alerts = []; const idem = []; let verified = true; let grayThrows = false;
  const m = load('NODE-960', ['executeDecision', 'AUTO_RAMP_LIMIT'], {
    requireRole: (...a) => calls.push(['requireRole', ...a]), setGray: async (ctx) => { if (grayThrows) throw new Error('gray down'); return { ok: true, to: ctx.to }; },
    circuitBreak: async () => ({ ok: true }), multidimRollback: async (ctx) => ({ rolled: ctx.to, reason: ctx.reason }),
    withIdempotency: async (key, fn) => { idem.push(key); return fn(); }, verify: async (name) => { calls.push(['verify', name]); return verified; },
    audit: async (o) => audits.push(o), alert: async (o) => alerts.push(o),
  });
  let r = await m.executeDecision({ id: 'd1', by: 'u1', action: 'ramp', context: { to: 20 }, verify: 'metric-flat' });
  ok(r.r.to === 20 && r.verified === true && r.compensated === null && calls[0].join() === 'requireRole,u1,release-owner' && calls[1].join() === 'verify,metric-flat' && idem.join() === 'dec:d1', '放行：先校验权限，动作与验证包在幂等段里，验证口径可指定');
  ok(audits.length === 1 && audits[0].ok === true && audits[0].result.verified === true && alerts.length === 0, '执行成功记审计，不告警');
  await m.executeDecision({ id: 'd1b', by: 'u2', action: 'rollback', context: { to: 5 }, requires: 'sre' });
  ok(calls[2].join() === 'requireRole,u2,sre' && calls[3].join() === 'verify,metric-stable' && audits.length === 2 && audits[1].result.r.reason === undefined, '回滚动作映射正确，权限口径与验证口径都有默认值');
  const before = idem.length;
  ok(m.AUTO_RAMP_LIMIT === 25 && await H.throws(() => m.executeDecision({ id: 'd2', by: 'auto', action: 'ramp', context: { to: 26 } })) === 'AUTO_LIMIT_EXCEEDED' && idem.length === before, '自动放量超过 25%：拒绝执行，不进幂等段');
  r = await m.executeDecision({ id: 'd3', by: 'auto', action: 'ramp', context: { to: 25 } });
  ok(r.r.to === 25, '刚好 25% 可以自动执行');
  r = await m.executeDecision({ id: 'd3b', by: 'u1', action: 'ramp', context: { to: 80 } });
  ok(r.r.to === 80, '人来执行的放量不受 25% 限制');
  ok(await H.throws(() => m.executeDecision({ id: 'd4', by: 'u1', action: 'nuke' })) === 'UNKNOWN_ACTION:nuke', '未知动作：报错');
  verified = false;
  r = await m.executeDecision({ id: 'd5', by: 'u1', action: 'ramp', context: { to: 20 } });
  ok(r.verified === false && r.compensated && r.compensated.reason === 'unverified' && r.compensated.rolled === 20 && alerts.length === 1 && alerts[0].type === 'DECISION_UNVERIFIED' && alerts[0].compensated === r.compensated, '放量后指标没稳住：自动回滚并告警');
  r = await m.executeDecision({ id: 'd6', by: 'u1', action: 'break', context: {} });
  ok(r.verified === false && r.compensated === null && alerts.length === 2 && alerts[1].type === 'DECISION_UNVERIFIED', '熔断动作验证不过：只告警，不回滚');
  grayThrows = true; const n = audits.length;
  ok(await H.throws(() => m.executeDecision({ id: 'd7', by: 'u1', action: 'ramp', context: {} })) === 'gray down' && audits.length === n + 1 && audits[n].ok === false && audits[n].error === 'Error: gray down', '动作执行抛错：留审计后把错误抛给调用方');
});

await T('NODE-961 发布检索（修前查询词转了小写、文档没转——大小写不一致永远匹配不上；标签不参与检索；superseded 只加注不降权；摘要行与稳定的零命中返回没有）', async () => {
  const cases = [
    { id: 'A', title: 'Gray Release Rollback', body: 'first line\nrollback steps', tags: ['rollback'] },
    { id: 'B', title: 'Rollback runbook', body: 'how to rollback', supersededBy: 'C' },
    { id: 'D', title: 'Canary', body: 'canary rollout' },
  ];
  const books = [{ id: 'R1', title: 'Runbook: rollback', body: 'db rollback', tags: ['rollback'] }];
  const m = load('NODE-961', ['feHowRelease'], { releaseCases: () => cases, runbooks: () => books });
  let r = m.feHowRelease('ROLLBACK');
  ok(r.results.map(x => x.doc.id).join() === 'A,R1,B' && r.results.map(x => x.score).join() === '6,6,2', '标题 3 + 标签 2 + 正文 1，被取代的文档分数减半');
  ok(r.results[0].summary === 'first line' && r.results[2].note === '已被 C 取代' && r.results[0].note === null && r.hint === null, '结果带摘要行与取代说明');
  ok(m.feHowRelease('rollback').results.map(x => x.doc.id).join() === 'A,R1,B', '大小写不影响检索结果');
  r = m.feHowRelease('canary');
  ok(r.results.map(x => x.doc.id).join() === 'D' && r.results[0].score === 4, '单个词：标题 3 + 正文 1');
  r = m.feHowRelease('zzz');
  ok(r.results.length === 0 && /零命中/.test(r.hint), '零命中：给出沉淀案例的建议');
  const many = Array.from({ length: 7 }, (_, i) => ({ id: 'M' + i, title: 'rollback ' + i, body: 'x' }));
  const m2 = load('NODE-961', ['feHowRelease'], { releaseCases: () => many, runbooks: () => [] });
  ok(m2.feHowRelease('rollback').results.length === 5, '最多返回 5 条');
});

await T('NODE-966 降噪偏好（修前个人偏好能盖掉 P0 矩阵——关键事件穿透不了；event.sla 不在矩阵里时 pref 为 undefined 直接崩；没有默认值；矩阵的审计这个评分点没实现）', async () => {
  const audits = [];
  const m = load('NODE-966', ['routeEvent', 'setRoutePref'], {
    sendNow: (ev, chs) => 'NOW:' + ev.type + ':' + chs.join(), digestBuffer: (ev, d) => 'DIGEST:' + ev.type + ':' + d, audit: async (o) => audits.push(o),
  });
  const c = { id: 'c1', prefs: { disk: { digest: '1d' }, build: { digest: '30m' } } };
  ok(m.routeEvent({ type: 'disk', sla: 'P0' }, c) === 'NOW:disk:im,sms', 'P0 事件只看矩阵，个人偏好盖不掉，全渠道立即发');
  ok(m.routeEvent({ type: 'build', sla: 'P1' }, c) === 'DIGEST:build:30m', 'P1 事件先看个人偏好');
  ok(m.routeEvent({ type: 'x', sla: 'P1' }, c) === 'DIGEST:x:1h', '没配个人偏好：按矩阵进小时级摘要');
  ok(m.routeEvent({ type: 'y' }, c) === 'DIGEST:y:1d' && m.routeEvent({ type: 'y' }, { id: 'c2' }) === 'DIGEST:y:1d', '没有级别或没有偏好：落到默认的日级摘要，不崩');
  const out = await m.setRoutePref(c, 'build', 'P1', { digest: '15m' });
  ok(out.build.digest === '15m' && out.disk.digest === '1d' && audits.length === 1 && audits[0].consumer === 'c1' && audits[0].type === 'build', '改偏好：合并保存并记审计');
  ok(m.routeEvent({ type: 'build', sla: 'P1' }, c) === 'DIGEST:build:15m', '新偏好立即被路由消费');
  ok(await H.throws(() => m.setRoutePref(c, 'disk', 'P0', { digest: '1d' })) === 'P0_NOT_CONFIGURABLE' && audits.length === 1, 'P0 不接受改偏好');
});

await T('NODE-975 SLA 巡检（修前 alert 没 await；函数没有返回值——巡检完不知道查了几条、对没对齐）', async () => {
  const alerts = []; let cfg = { cap: { a: 100, b: 500, c: 500 }, qps: { a: 200, b: 500, c: 300 }, gap: ['c'] };
  const m = load('NODE-975', ['slaCapacityAlignment'], {
    allSlas: () => ['a', 'b', 'c'].map((s) => ({ service: s })),
    capacityFor: async (svc) => cfg.cap[svc], slaQps: (sla) => cfg.qps[sla.service],
    degradeMatrixCovers: async (sla) => !cfg.gap.includes(sla.service), alert: async (o) => alerts.push(o),
  });
  let r = await m.slaCapacityAlignment();
  ok(alerts.length === 2 && alerts[0].type === 'SLA_CAP_MISMATCH' && alerts[0].service === 'a' && alerts[0].cap === 100 && alerts[0].required === 200 && /200 QPS/.test(alerts[0].fix), '容量撑不住承诺：告警带修复建议');
  ok(alerts[1].type === 'SLA_DEGRADE_GAP' && alerts[1].service === 'c', '降级矩阵不覆盖：告警');
  ok(r.checked === 3 && r.findings.length === 2 && r.findings[0] === alerts[0] && r.aligned === false, '返回巡检条数、发现项与对齐结论');
  cfg = { cap: { a: 300, b: 500, c: 500 }, qps: { a: 200, b: 500, c: 300 }, gap: [] }; alerts.length = 0;
  r = await m.slaCapacityAlignment();
  ok(alerts.length === 0 && r.findings.length === 0 && r.aligned === true, '全部对齐：不告警');
});

await T('NODE-980 预案回归（修前一张卡片执行抛错整套回归就中止；flaky 的卡片没人管；alert 没 await；没有 flaky 清单）', async () => {
  const alerts = []; const inj = [];
  const m = load('NODE-980', ['degradeRegressionSuite'], {
    playbookCards: () => ['c1', 'c2', 'c3', 'c4'].map((id) => ({ id })),
    executeCardWithInjection: async (card, opts) => {
      inj.push([card.id, opts]);
      if (card.id === 'c1') return { verified: true };
      if (card.id === 'c2') return { verified: false, flaky: true };
      if (card.id === 'c4') throw new Error('boom');
      return { verified: false };
    },
    alert: async (o) => alerts.push(o), coverageCalc: (results) => results.filter((r) => r.pass).length + '/' + results.length,
  });
  const r = await m.degradeRegressionSuite();
  ok(inj.length === 4 && inj.every(([, o]) => o.synthetic === true && o.pct === 10), '每张预案卡片都带注入与合成标记执行');
  ok(r.results.map((x) => [x.card, x.pass, x.flaky].join()).join(' | ') === 'c1,true,false | c2,false,true | c3,false,false | c4,false,false', '四张卡片的结果：通过 / 不稳定 / 稳定失败 / 执行出错');
  ok(r.broken.map((x) => x.card).join() === 'c3,c4' && r.flaky.length === 1 && r.flaky[0].card === 'c2', '稳定失败的进阻断清单，不稳定的单独隔离');
  ok(alerts.length === 2 && alerts[0].type === 'PLAYBOOK_BROKEN' && alerts[0].level === 'block' && alerts[0].cards === r.broken && alerts[1].type === 'PLAYBOOK_FLAKY' && alerts[1].level === 'warn' && alerts[1].cards.join() === 'c2', '阻断级告警给稳定失败的，提醒级告警给不稳定的');
  ok(r.coverage === '1/4', '覆盖度交给计算函数');
});

await T('NODE-981 SLA 合规（修前 decisionChain 没 await； SLA_TIERS 里没有的级别直接崩；violationsOf 是个不存在的函数；没有审计）', async () => {
  const st = { decisions: [] }; const audits = [];
  const quantile = (sorted, q) => { const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); };
  const m = load('NODE-981', ['decisionSlaCompliance'], {
    decisionChain: async () => st.decisions, groupBy: (arr, fn) => arr.reduce((o, x) => { (o[fn(x)] ||= []).push(x); return o; }, {}),
    quantile, SLA_TIERS: { P0: { maxDelay: 60 }, P1: { maxDelay: 300 } }, improvementItem: (v) => ({ item: v.level }), audit: async (o) => audits.push(o),
  });
  const mk = (level, delays) => delays.map((ms) => ({ level, triggeredAt: 1000, decidedAt: 1000 + ms }));
  st.decisions = [...mk('P0', [...Array(149).fill(20), 400]), ...mk('P1', [100, 200, 250])];
  let r = await m.decisionSlaCompliance('2026-10');
  const c0 = r.compliance.P0, c1 = r.compliance.P1;
  ok(c0.samples === 150 && c0.p50 === 20 && c0.p99 === 20 && c0.maxDelay === 60 && c0.withinSla === true && c0.breaches === 1, 'P0：149 条 20ms + 1 条 400ms——P99 达标算合规，超时条数另记');
  ok(c1.samples === 3 && c1.p50 === 200 && Math.abs(c1.p99 - 249) < 1e-9 && c1.withinSla === true && c1.breaches === 0, 'P1：分位按时限判');
  ok(r.violations.length === 0 && r.actions.length === 0 && audits.length === 1 && audits[0].period === '2026-10' && audits[0].compliance === r.compliance, '没有违规：不产生改进项，结果记审计');
  st.decisions = [...mk('P1', [100, 350, 400]), ...mk('P2', [99999])];
  r = await m.decisionSlaCompliance('2026-11');
  const v = r.violations;
  ok(v.length === 1 && v[0].level === 'P1' && v[0].p50 === 350 && Math.abs(v[0].p99 - 399) < 1e-9 && v[0].breaches === 2 && v[0].withinSla === false, 'P1 的 P99 超过 300ms：进违规清单');
  ok(r.compliance.P2.maxDelay === Infinity && r.compliance.P2.withinSla === true && r.compliance.P2.breaches === 0, 'SLA 分级里没配的级别：不设时限，不崩');
  ok(r.actions.length === 1 && r.actions[0].item === 'P1', '每个违规级别生成一个改进项');
});

await T('NODE-982 SLA 报告（修前是顶层 schedule 片段——schedule 是未定义标识符，加载即崩；一个依赖方出错整轮中断；报告的摘要这个边界没实现；周度报告没实现）', async () => {
  const sends = []; const archives = []; const alerts = []; const snaps = []; const crons = [];
  const consumers = [{ id: 'c1', ownerRole: 'ops' }, { id: 'c2', ownerRole: 'dba' }, { id: 'c3', ownerRole: 'qa' }];
  const m = load('NODE-982', ['generateSlaReports', 'scheduleSlaReports'], {
    slaConsumers: () => consumers, lastMonth: () => 'last-month', lastWeek: () => 'last-week',
    snapshotData: async (c, o) => { snaps.push([c.id, o.range]); if (c.id === 'c2') throw new Error('snapshot down'); return { id: 'rev-' + c.id, calVer: 'v3' }; },
    renderReport: async (snap, o) => 'PDF:' + snap.id + ':' + o.template, boardACL: (c) => 'ACL:' + c.id,
    send: async (msg) => sends.push(msg), archiveReport: async (pdf, snap) => archives.push([pdf, snap.id]), alert: async (o) => alerts.push(o), summaryOf: (snap) => 'SUM:' + snap.id,
  });
  let sent = await m.generateSlaReports('2026-10');
  ok(sent.length === 2 && sent[0].consumer === 'c1' && sent[0].dataRev === 'rev-c1' && sent[1].consumer === 'c3', '出报告：逐个依赖方生成并分发');
  ok(sends[0].to === 'ops' && sends[0].attach === 'PDF:rev-c1:sla-monthly' && sends[0].summary === 'SUM:rev-c1' && sends[0].meta.dataRev === 'rev-c1' && sends[0].meta.calVer === 'v3', '分发带摘要与可复核的数据版本');
  ok(snaps.length === 3 && snaps[0][1] === '2026-10' && archives.length === 2 && archives[0][0] === 'PDF:rev-c1:sla-monthly', '按时间范围取快照，报告归档');
  ok(alerts.length === 1 && alerts[0].type === 'SLA_REPORT_FAILED' && alerts[0].consumer === 'c2', '一个依赖方出错：告警，不影响其余依赖方');
  m.scheduleSlaReports((cron, fn) => crons.push([cron, fn]));
  ok(crons.map((x) => x[0]).join() === '0 9 1 * *,0 9 * * 1', '月报每月 1 号、周报每周一');
  let n = snaps.length; await crons[0][1]();
  ok(snaps.length === n + 3 && snaps.slice(n).every((x) => x[1] === 'last-month'), '月报任务取上月范围');
  n = snaps.length; await crons[1][1]();
  ok(snaps.slice(n).every((x) => x[1] === 'last-week'), '周报任务取上周范围');
});

await T('NODE-984 SLA 容量联动（修前是顶层 scaleEvents.on 片段——加载即崩；只有「容量变化 → SLA」单向，「SLA 变化 → 容量要求」没实现；alert 没 await；联动的审计这个需求点没实现）', async () => {
  const alerts = []; const proposals = []; const audits = []; const scales = [];
  const m = load('NODE-984', ['installSlaCapacityLink'], {
    slaOf: (svc) => ({ pay: { id: 'sla-pay', service: 'pay' }, none: null })[svc], instanceCapacity: (n) => n * 100, slaQps: (sla) => ({ 'sla-pay': 250 })[sla.id],
    alert: async (o) => alerts.push(o), proposeSlaChange: async (...a) => proposals.push(a), audit: async (o) => audits.push(o),
    capacityFor: async (svc) => ({ pay: 200 })[svc], proposeScaleUp: async (...a) => scales.push(a),
  });
  const scaleEvents = new EventEmitter(); const slaEvents = new EventEmitter();
  m.installSlaCapacityLink(scaleEvents, slaEvents);
  scaleEvents.emit('scaled', 'pay', 2); await H.tick();
  ok(alerts.length === 1 && alerts[0].type === 'SLA_AT_RISK' && alerts[0].svc === 'pay' && alerts[0].newCap === 200 && alerts[0].required === 250 && proposals.length === 1 && proposals[0][0] === 'pay' && proposals[0][1].to === 200, '缩容后撑不住承诺：告警并提 SLA 变更');
  ok(audits.length === 1 && audits[0].svc === 'pay' && audits[0].newInstanceCount === 2 && audits[0].atRisk === true, '联动留审计');
  scaleEvents.emit('scaled', 'pay', 3); await H.tick();
  ok(alerts.length === 1 && proposals.length === 1 && audits.length === 2 && audits[1].atRisk === false, '扩容后撑得住：不告警，只记审计');
  scaleEvents.emit('scaled', 'none', 2); await H.tick();
  ok(audits.length === 2, '服务没有 SLA：不处理');
  slaEvents.emit('changed', { id: 'sla-pay', service: 'pay' }); await H.tick();
  ok(alerts.length === 2 && alerts[1].type === 'CAPACITY_BEHIND_SLA' && alerts[1].cap === 200 && alerts[1].required === 250 && scales.length === 1 && scales[0][0] === 'pay' && scales[0][1].toQps === 250 && audits.length === 3, 'SLA 承诺调高而容量不够：告警并提扩容');
});

await T('NODE-985 降级评估（修前拿指标对象当键去查实测值——永远查不到，impacted 恒为空数组；没有违约也提 SLA 变更；变更流程没 await；评估的审计这个需求点没实现；降级期间的指标标记没实现）', async () => {
  const st = { values: { availability: 0.995, latency: 350 } }; const flows = []; const audits = []; const wins = [];
  const m = load('NODE-985', ['degradedSlaAssessment'], {
    degradationMatrix: { 'read-only': { slaExempt: true }, 'cache-fallback': { slaExempt: false }, thin: {} },
    metricsDuring: async (w) => { wins.push(w); return st.values; }, audit: async (o) => audits.push(o), slaChangeFlow: async (sla, o) => { flows.push(o); return { flow: 'ok' }; },
  });
  const sla = { id: 'sla-1', metrics: [{ key: 'availability', slo: 0.999, lowerIsBetter: true }, { key: 'latency', slo: 300 }] };
  let r = await m.degradedSlaAssessment({ type: 'cache-fallback', window: [1, 2] }, sla);
  ok(wins.join() === '1,2' && r.exempt === false && r.impacted.map((x) => x.key + ':' + x.actual).join() === 'availability:0.995,latency:350' && r.impacted.every((x) => x.degradedPeriod === true && x.slo !== undefined), '降级期间超 SLO 的指标逐个列出，带上实测值与降级期标记');
  ok(r.verdict === 'BREACH' && r.propose && r.propose.flow === 'ok' && flows.length === 1 && flows[0].adjust === r.impacted && audits.length === 1 && audits[0].verdict === 'BREACH', '不豁免且有违约：判违约，提 SLA 变更，记审计');
  r = await m.degradedSlaAssessment({ type: 'read-only', window: [3, 4] }, sla);
  ok(r.exempt === true && r.impacted.length === 2 && /SLA_EXEMPT/.test(r.verdict) && r.propose === null && flows.length === 1, '声明豁免的降级：指标照列但不提变更');
  st.values = { availability: 0.9995, latency: 100 };
  r = await m.degradedSlaAssessment({ type: 'thin', window: [5, 6] }, sla);
  ok(r.exempt === false && r.impacted.length === 0 && r.verdict === 'OK' && r.propose === null && flows.length === 1, '没有违约：结论 OK，不提变更');
  st.values = { availability: 0.9995, latency: 300 };
  r = await m.degradedSlaAssessment({ type: 'thin', window: [7, 8] }, sla);
  ok(r.impacted.length === 0 && r.verdict === 'OK', '刚好等于 SLO 不算违约');
  st.values = { latency: 350 };
  r = await m.degradedSlaAssessment({ type: 'thin', window: [7, 8] }, sla);
  ok(r.impacted.map((x) => x.key).join() === 'latency', '缺实测值的指标不误判为违约');
  st.values = { availability: 0.995 };
  r = await m.degradedSlaAssessment({ type: 'thin', window: [7, 8] }, { id: 'sla-2', metrics: [{ key: 'availability', slo: 0.999 }] });
  ok(r.impacted.length === 0, '没标 lowerIsBetter 的指标按「超过才算违约」');
});

await T('NODE-986 弹性验证（修前弹性验证的结果根本没用——判断用的是不存在的 elasticOk，修正提案用的是不存在的 measured；审计没 await；验证的定期这个需求点没实现）', async () => {
  const st = { result: { pass: true, p99: 120 }, elastic: { pass: true, measuredQps: 1500 } };
  const loads = []; const sv = []; const props = []; const audits = [];
  const m = load('NODE-986', ['slaCapacityVerify', 'scheduleCapacityVerify'], {
    loadTest: async (o) => { loads.push(o); return st.result; }, slaQps: () => 1000, scaleVerify: async (sla, o) => { sv.push(o); return st.elastic; },
    proposeSlaChange: async (...a) => { props.push(a); return 'PROP'; }, audit: async (o) => audits.push(o),
  });
  const sla = { id: 's1', latencyP99: 200, errorRate: 0.001 };
  let r = await m.slaCapacityVerify(sla);
  ok(loads[0].targetQps === 1000 && loads[0].marker === 'shadow' && loads[0].assert.p99 === 200 && loads[0].assert.errorRate === 0.001, '按承诺 QPS 压测，影子流量，断言延迟与错误率');
  ok(r.pass === true && r.p99 === 120 && r.outcome === 'PASS' && r.proposal === null && sv.length === 0 && audits[0].outcome === 'PASS', '压测通过：不做弹性验证');
  st.result = { pass: false }; r = await m.slaCapacityVerify(sla);
  ok(sv.length === 1 && sv[0].targetQps === 1000 && r.outcome === 'PASS_AFTER_SCALE' && r.proposal === null && props.length === 0, '压测不过、扩容后达标：结论为扩容后通过');
  st.elastic = { pass: false, measuredQps: 600 }; r = await m.slaCapacityVerify(sla);
  ok(r.outcome === 'FAIL' && r.proposal === 'PROP' && props.length === 1 && props[0][0] === sla && props[0][1].to === 600 && audits.length === 3 && audits[2].proposal === 'PROP', '扩容也撑不住：按实测 QPS 提 SLA 修正');
  const crons = [];
  m.scheduleCapacityVerify(sla, (cron, fn) => crons.push([cron, fn]));
  const r4 = await crons[0][1]();
  ok(crons[0][0] === '0 4 * * 0' && r4.outcome === 'FAIL', '每周日凌晨定期重测');
});

await T('NODE-988 可复核（修前 verify 比的是 report.expectedHash——报告上没有这个字段，永远比对失败；对象直接交给 sha256，键序不同的等价结果会算出不同哈希；没有期望哈希可供第三方核对）', async () => {
  const hashed = [];
  const m = load('NODE-988', ['slaReplicationPack'], { sha256: (s) => { hashed.push(s); return 'H(' + s + ')'; }, ANALYSIS_CODE_VER: 'v1.2.3' });
  const report = { calVer: '2026-01', dataRev: 'rev-9', results: { b: [2, 1], a: 'x' } };
  const pack = await m.slaReplicationPack(report);
  ok(pack.config === '2026-01' && pack.dataSnapshot === 'rev-9' && pack.analysisCode === 'v1.2.3' && pack.expectedHash === 'H({"a":"x","b":[2,1]})', '可复核包四要素齐全，期望哈希按稳定的键序算');
  ok(!('expectedHash' in report), '不往报告上补字段');
  let args = [];
  const v1 = await pack.verify({ recompute: async (...a) => { args = a; return { a: 'x', b: [2, 1] }; } });
  ok(args[0] === 'rev-9' && args[1] === '2026-01' && v1.ok === true && v1.recomputedHash === pack.expectedHash, '第三方按快照与口径重算：结果一致');
  const v2 = await pack.verify({ recompute: async () => ({ a: 'x', b: [1, 2] }) });
  ok(v2.ok === false && v2.recomputedHash === 'H({"a":"x","b":[1,2]})', '重算结果不同：比对失败并带回重算的哈希');
  const m2 = load('NODE-988', ['slaReplicationPack'], { sha256: (s) => 'H(' + s + ')', ANALYSIS_CODE_VER: 'v1' });
  const pack2 = await m2.slaReplicationPack({ calVer: 'v', dataRev: 'r', results: undefined });
  ok(pack2.expectedHash === 'H(undefined)', '结果是 undefined 也能算出哈希');
});

H.done(15);
})();
