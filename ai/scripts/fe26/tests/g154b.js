// g154 行为断言 B 段：NODE-856 ~ NODE-871（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g154b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { return r; }; return r; };
const jsonRes = () => { const r = mkRes(); r.set = (k, v) => { r.headers[k] = v; return r; }; r.json = (o) => { r.body = o; }; return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-856 双写开关（修前 new-only 模式下旧列照写——contract 之后还往旧列写；新列失败时重试队列再抛错会把主写入带崩；漂移联动把模式改成了三阶段之外的 dual-only-verify——新列写入直接停了，缺口只会越来越大；异步双写、推进开关的状态机没有代码）', async () => {
  const cfg = new Map([['dualwrite:orders', 'off']]); const oldW = []; const newW = []; const retried = []; const audits = []; const alerts = []; let newFail = false; let queueDown = false; let newDelay = 0;
  const config = { get: (k) => cfg.get(k), set: async (k, v) => cfg.set(k, v) };
  const db = { old: { write: async (e, d) => { oldW.push(d); return 'old-ok'; } }, new: { write: async (e, d) => { if (newDelay) await sleep(newDelay); if (newFail) throw new Error('new down'); newW.push(d); } } };
  const retryQueue = { add: async (e, d) => { if (queueDown) throw new Error('queue down'); retried.push(d); } };
  const driftMonitor = new EventEmitter();
  const m = load('NODE-856', ['DualWriteSwitch', 'installDriftGuard'], { config, db, retryQueue, audit: async (o) => audits.push(o), alert: async (o) => alerts.push(o) });
  const dw = new m.DualWriteSwitch();
  ok((await dw.write('orders', { id: 1 })) === 'old-ok' && oldW.length === 1 && newW.length === 0, 'off：只写旧列，返回主写入的结果');
  cfg.set('dualwrite:orders', 'dual');
  await dw.write('orders', { id: 2 });
  ok(oldW.length === 2 && newW.length === 1, 'dual：旧列、新列都写');
  newFail = true;
  await dw.write('orders', { id: 3 });
  ok(oldW.length === 3 && retried.length === 1 && retried[0].id === 3, '新列失败：进重试队列，不阻断主写入');
  queueDown = true;
  await dw.write('orders', { id: 4 });
  ok(oldW.length === 4 && dw.deadLetters.length === 1 && dw.deadLetters[0].data.id === 4 && dw.deadLetters[0].error === 'Error: new down', '重试队列也挂了：留在本地待补，主写入照常');
  queueDown = false; newFail = false;
  cfg.set('dualwrite:orders', 'new-only');
  await dw.write('orders', { id: 5 });
  ok(oldW.length === 4 && newW.length === 2, 'new-only：只写新列');
  const fast = new m.DualWriteSwitch({ asyncDual: true }); cfg.set('dualwrite:orders', 'dual'); newDelay = 30;
  const t0 = Date.now();
  await fast.write('orders', { id: 6 });
  const elapsed = Date.now() - t0;
  await sleep(50);
  ok(elapsed < 25 && oldW.length === 5 && newW.length === 3, '异步双写：主写入不等新列');
  newDelay = 0;
  cfg.set('dualwrite:orders', 'off');
  await dw.promote('orders', 'dual');
  ok(cfg.get('dualwrite:orders') === 'dual' && audits.at(-1).to === 'dual' && audits.at(-1).from === 'off', '推进开关：off → dual，留审计');
  cfg.set('dualwrite:orders', 'off');
  ok((await H.throws(() => dw.promote('orders', 'new-only'))) === 'BAD_TRANSITION:off→new-only', '三阶段只能一档一档走');
  cfg.set('dualwrite:orders:lock', true);
  ok((await H.throws(() => dw.promote('orders', 'dual'))) === 'LOCKED_BY_DRIFT:orders', '漂移锁着：不许推进');
  cfg.set('dualwrite:orders:lock', false);
  m.installDriftGuard(driftMonitor);
  driftMonitor.emit('drift', { table: 'pay', rate: 0.002 }); await H.tick(); await H.tick();
  ok(cfg.get('dualwrite:pay:lock') === true && alerts[0].type === 'DUAL_WRITE_DRIFT' && cfg.get('dualwrite:pay') === undefined, '漂移超阈值：锁在 dual（不改写模式）并告警');
  driftMonitor.emit('drift', { table: 'pay', rate: 0.0005 }); await H.tick();
  ok(alerts.length === 1, '阈值以内：不动');
});

await T('NODE-857 采样决策（修前 const rate = overloaded() ? … 是模块顶层的执行片段——overloaded 没定义，加载即崩；headSample 调的 dynamicSampleRate 也没定义；压测 / 灰度标记的组合没有代码）', async () => {
  let busy = false; let base = 0.6;
  const realRandom = Math.random; let rnd = 0.5; Math.random = () => rnd;
  try {
    const m = load('NODE-857', ['headSample', 'tailSample', 'dynamicSampleRate'], { config: { get: (k) => (k === 'traceSampleRate' ? base : undefined) }, overloaded: () => busy, buildTraceparent: (o) => `00-${o.traceId}-${o.sampled ? 1 : 0}`, newTraceId: () => 'tid', P99_THRESHOLD: 500 });
    ok(m.dynamicSampleRate() === 0.6, '平时读配置中心的采样率（可热更）');
    busy = true;
    ok(m.dynamicSampleRate() === 0.01, '过载：降到 1%');
    base = 0.005;
    ok(m.dynamicSampleRate() === 0.005, '本来就比 1% 低：不升');
    busy = false; base = 0.6;
    rnd = 0.3;
    const h1 = m.headSample({ headers: {} });
    ok(h1.sampled === true && h1.traceparent === '00-tid-1' && h1.forced === false, '头采样：入口按采样率决定，标记写进 traceparent');
    rnd = 0.9;
    const h2 = m.headSample({ headers: {}, gray: 'canary' }); const h3 = m.headSample({ headers: { 'x-synthetic': '1' } }); const h4 = m.headSample({ headers: {} });
    ok(h2.sampled && h2.forced && h3.sampled && h3.forced && !h4.sampled, '压测 / 灰度流量强制采；普通流量照采样率');
    const tr = (o) => ({ spans: [], duration: 10, sampled: false, ...o });
    ok(m.tailSample(tr({ spans: [{ status: 'error' }] })) === true && m.tailSample(tr({ duration: 600 })) === true && m.tailSample(tr({ sampled: true })) === true && m.tailSample(tr({})) === false, '尾采样：错误 / 慢请求 100% 保留，其余跟随头采样');
  } finally { Math.random = realRandom; }
});

await T('NODE-858 灰度看板（修前 release 没定义——函数收的是 releaseId 却读 release.canaryVer；rampSuggest 用的 fails(hard) 没定义；样本下限只看 canary 一边；degradeSummary 没 await）', async () => {
  let cm = { errorRate: 0.01, p99: 100, cpu: 0.4, samples: 300, conversion: 0.05 }; let sm = { errorRate: 0.01, p99: 100, cpu: 0.4, samples: 500, conversion: 0.05 };
  const verdict = (c, s, { max }) => (c > s * max ? 'FAIL' : 'OK'); const trendOnly = (c, s) => ({ delta: c - s });
  const m = load('NODE-858', ['grayDashboard'], { getRelease: async (id) => ({ canaryVer: 'v2', stableVer: 'v1', id }), versionMetrics: async (v) => (v === 'v2' ? cm : sm), verdict, trendOnly, degradeSummary: async () => ({ level: 'L1' }), grayCardIM: (o) => ({ card: o.hard, ready: o.ready }) });
  const r = await m.grayDashboard('r1');
  ok(r.ready === true && r.rampSuggest === '可放量' && r.samples === 300 && r.soft.conversion.delta === 0 && r.degraded.level === 'L1' && r.card.ready === true, '指标合格、样本够：建议放量；软指标只给趋势；降级聚合');
  cm = { ...cm, errorRate: 0.02, p99: 150, samples: 50 };
  const r2 = await m.grayDashboard('r1');
  ok(r2.ready === false && r2.hard.errorRate === 'FAIL' && r2.hard.p99 === 'FAIL' && r2.hard.cpu === 'OK' && r2.rampSuggest === '等待: errorRate / p99 / 样本不足', '不合格项和样本不足都列出来');
  sm = { ...sm, samples: 20 }; cm = { ...cm, errorRate: 0.01, p99: 100, samples: 300 };
  ok((await m.grayDashboard('r1')).ready === false, 'stable 一边样本不够：同样不算就绪');
});

await T('NODE-859 发布门禁（修前没配的风险等级拿到 undefined——一 filter 就崩；豁免只看 waiver.valid 这个现成字段，过期与覆盖范围没人算；审计没等，拦下时不留记录；通过时不返回豁免与警告明细）', async () => {
  const audits = []; const warns = []; const tracked = [];
  const T9 = { normal: [{ name: 'ci', hard: true, check: async (r) => !r.ciFail }, { name: 'compat', hard: true, check: async (r) => !r.compatFail }, { name: 'changelog', hard: false, check: async (r) => !r.changelogMissing }], risky: [{ name: 'ci', hard: true, check: async () => true }, { name: 'notify', hard: false, check: async () => false }] };
  const m = load('NODE-859', ['releaseGates', 'waiverFor'], { GATE_TEMPLATES: T9, audit: async (o) => audits.push(o), warn: (s) => warns.push(s), gateStats: { track: (...a) => tracked.push(a) } });
  const now = 1_000_000;
  const r = await m.releaseGates({ id: 'r1' }, { level: 'normal', now });
  ok(r.blocked === false && r.waived === false && r.warnings.join() === '' && audits[0].passed === true && tracked[0][0] === 'normal', '全过：放行并留执行记录');
  const b = await m.releaseGates({ id: 'r2', ciFail: true }, { level: 'normal', now });
  ok(b.blocked === true && b.hardFails.join() === 'ci' && audits.at(-1).blocked === true, '硬门禁不过、没有豁免：拦下，记录');
  const w1 = await m.releaseGates({ id: 'r3', ciFail: true, waiver: { id: 'w1', gates: ['ci'], expiresAt: now + 1000 } }, { level: 'normal', now });
  ok(w1.blocked === false && w1.waived === true && audits.at(-1).gate === 'waived' && tracked.at(-1)[3].waived === true, '有效豁免（在期内、覆盖失败项）：放行并记豁免');
  const w2 = await m.releaseGates({ id: 'r4', ciFail: true, waiver: { id: 'w2', gates: ['ci'], expiresAt: now - 1 } }, { level: 'normal', now });
  ok(w2.blocked === true, '过期豁免不算数');
  const w3 = await m.releaseGates({ id: 'r5', compatFail: true, waiver: { id: 'w3', gates: ['ci'], expiresAt: now + 1 } }, { level: 'normal', now });
  ok(w3.blocked === true, '豁免没覆盖失败的门禁项：照样拦');
  const w4 = await m.releaseGates({ id: 'r6', ciFail: true, compatFail: true, waiver: { id: 'w4', gates: 'all' } }, { level: 'normal', now });
  ok(w4.blocked === false && w4.hardFails.join() === 'ci,compat', 'gates: all 的豁免：全部覆盖');
  const s = await m.releaseGates({ id: 'r7', changelogMissing: true }, { level: 'nope', now });
  ok(s.blocked === false && s.warnings.join() === 'changelog' && warns.join() === 'changelog', '软门禁不过：警告放行；没配的等级按常规模板');
  const k = await m.releaseGates({ id: 'r8' }, { level: 'risky', now });
  ok(k.warnings.join() === 'notify' && tracked.length === 5 && tracked.filter((t) => t[3].waived).length === 2, '风险分级模板：各等级各走各的门禁项；豁免率只统计放行的发布');
});

await T('NODE-860 回滚演练（修前 pass 只看总耗时——runbook 漏了步骤也算过；reportDrill 没 await；覆盖度只报一个数，漏了哪步看不出来）', async () => {
  const reports = []; let steps; let verifyGap;
  const m = load('NODE-860', ['rollbackDrill'], { pickRandomOncall: () => 'ops-1', rollbackRunbook: { steps: [{ id: 'detect' }, { id: 'decide' }, { id: 'switch' }, { id: 'verify' }] },
    runRunbook: async (rb, o) => { const t0 = Date.now(); return { decisionTs: t0 + 1000, switchTs: t0 + 3000, verifyTs: t0 + verifyGap, stepsCovered: steps, blockers: o.blind ? ['决策慢'] : [] }; },
    reportDrill: async (o) => reports.push(o), uncoveredSteps: () => ['never-drilled'] });
  steps = ['detect', 'decide', 'switch', 'verify']; verifyGap = 20_000;
  const r = await m.rollbackDrill();
  ok(r.pass === true && Math.abs(r.segments.decision - 1000) <= 5 && Math.abs(r.segments.exec - 2000) <= 5 && Math.abs(r.segments.verify - 17000) <= 10 && reports[0].runbookCoverage === 1 && reports[0].coverageDebt.join() === 'never-drilled' && r.improvements.join() === '决策慢', '分段计时 + 步骤全走：通过，报告带上覆盖度债');
  steps = ['detect', 'decide', 'switch']; verifyGap = 20_000;
  const r2 = await m.rollbackDrill({ blind: false });
  ok(r2.pass === false && reports[1].runbookCoverage === 0.75 && reports[1].uncovered.join() === 'verify' && r2.improvements.length === 1 && r2.improvements[0] === '漏执行步骤 verify', '漏了步骤：不通过，报告里指出来');
  steps = ['detect', 'decide', 'switch', 'verify']; verifyGap = 6 * 60_000;
  ok((await m.rollbackDrill()).pass === false, '超过 5 分钟：不通过');
});

await T('NODE-862 池隔离（修前构造器参数写成了 { fast: { max: 20 } } 这种字面量解构——语法错；acquireWithTimeout / borrowTo / expand 都是不存在的方法；借用时没看快池自己够不够用；全局容量校验只在注释里）', async () => {
  const calls = []; const alerts = []; let cap = 100;
  const m = load('NODE-862', ['IsolatedPools'], { classify: (sql) => (/SLOW/.test(sql) ? 'slow' : 'fast'), runWithConnection: async (sql, pool) => { calls.push([sql, pool, Date.now()]); await sleep(15); return `${pool}:${sql}`; }, dbCapCheck: () => cap, alert: (o) => alerts.push(o) });
  const p = new m.IsolatedPools({ fast: { max: 3 }, slow: { max: 1 }, acquireTimeoutMs: 60 });
  ok(p.fast.max === 3 && p.slow.max === 1 && (await p.query('SELECT 1')) === 'fast:SELECT 1' && (await p.query('SLOW REPORT')) === 'slow:SLOW REPORT', '按查询分类路由到快池 / 慢池');
  const rs = await Promise.all([p.query('SLOW A'), p.query('SLOW B')]);
  ok(rs.join() === 'slow:SLOW A,slow:SLOW B' && calls[3][2] - calls[2][2] >= 10 && p.slow.waiting === 0 && p.slow.inUse === 0, '慢池满了：排队等空位，不丢请求');
  const slow = new m.IsolatedPools({ fast: { max: 3 }, slow: { max: 0 }, acquireTimeoutMs: 20 });
  ok((await slow.query('SLOW X')) === 'fast:SLOW X' && slow.fast.borrowed === 1 && slow.fast.inUse === 0, '慢池满了、快池有空余：借一个快池连接，用完归还（不永久迁移）');
  const tight = new m.IsolatedPools({ fast: { max: 2 }, slow: { max: 0 }, acquireTimeoutMs: 20 });
  ok((await H.throws(() => tight.query('SLOW X'))) === 'POOL_BUSY:slow' && tight.fast.inUse === 0, '快池自己都不够：不借，慢查询快速失败');
  const rb = new m.IsolatedPools({ fast: { max: 20 }, slow: { max: 5 } });
  rb.slow.waiting = 5; cap = 30;
  ok(JSON.stringify(rb.rebalance()) === '{"action":"expand-slow","by":2}' && rb.slow.max === 7, '慢池有压力：在全局容量内扩容');
  rb.slow.waiting = 7; cap = 27;
  ok(JSON.stringify(rb.rebalance()) === '{"action":"fast-to-slow","by":1}' && rb.fast.max === 19 && rb.slow.max === 8, '全局没余量：快池让一个给慢池，总量不变');
  rb.slow.waiting = 8; rb.fast.inUse = 17;
  ok(rb.rebalance() === null && alerts.at(-1).type === 'POOL_CAP_REACHED', '两边都没余量：告警（下游容量到顶）');
  rb.updateLimits({ slow: { max: 10 } });
  ok(rb.slow.max === 10, '池配置热更');
});

await T('NODE-863 实例隔离（修前 setInterval 是顶层片段；只看错误率不看样本量——一个错误就把实例摘了；摘流比例按「这一轮不健康的」算，不是按实际已摘的；audit 没 await；恢复探测只调度了一个不存在的入口）', async () => {
  const mkInst = (id, serving, rate, samples) => ({ id, serving, rate, samples });
  const lbp = []; const diags = []; const halves = []; const audits = []; const alerts = []; let sampleCalls = 0;
  const lb = { unroute: (i) => lbp.push(['unroute', i.id]), route: (i) => lbp.push(['route', i.id]) };
  const m = load('NODE-863', ['isolateOnce', 'recoverIfHealthy', 'startInstanceIsolator'], { lb, windowErrRate: (i) => i.rate, windowSamples: (i) => { sampleCalls++; return i.samples; }, triggerDiag: (i) => diags.push(i.id), scheduleHalfOpen: (i, fn) => halves.push([i.id, fn]), audit: async (o) => audits.push(o), alert: async (o) => alerts.push(o), logger: { error: () => {} } });
  const good = mkInst('i1', true, 0.01, 500); const bad = mkInst('i2', true, 0.9, 200); const few = mkInst('i3', true, 1, 3);
  const r = await m.isolateOnce([good, bad, few], lb);
  ok(r.unrouted.join() === 'i2' && bad.serving === false && good.serving && few.serving && lbp[0][0] === 'unroute' && diags.join() === 'i2' && halves[0][0] === 'i2' && audits[0].errRate === 0.9 && alerts.length === 0, '错误率超阈的实例摘流 + 诊断 + 半开探测；样本太少的不判（误伤）');
  bad.rate = 0.02; bad.samples = 100;
  ok((await m.recoverIfHealthy(bad)) === true && bad.serving === true && lbp.at(-1)[0] === 'route', '半开探测：错误率回落就放回去');
  ok((await m.recoverIfHealthy(few)) === false, '探测样本不够：继续摘着');
  const down = [mkInst('a', false, 0, 0), mkInst('b', false, 0, 0), mkInst('c', true, 0.9, 100)];
  const r2 = await m.isolateOnce(down, lb);
  ok(r2.unrouted.length === 0 && down[2].serving === true && alerts[0].type === 'MAJORITY_UNHEALTHY' && r2.unroutedPct === 2 / 3, '已摘超过一半：不再摘（保容量），告警交给版本问题');
  const four = [mkInst('a', false, 0, 0), mkInst('b', false, 0, 0), mkInst('c', true, 0.9, 100), mkInst('d', true, 0.9, 100)];
  const r3 = await m.isolateOnce(four, lb);
  ok(r3.unrouted.length === 0 && four[2].serving && alerts.length === 1, '再摘一个就过半：同样不摘；刚好一半不告警');
  const stop = m.startInstanceIsolator([good], lb, { intervalMs: 5 });
  await sleep(40); stop(); const n = sampleCalls; await sleep(30);
  ok(n - r3.unroutedPct >= 3 && sampleCalls === n, '定时巡检：可停');
});

await T('NODE-864 通知 ack 门（修前通知发完立刻查 acked——这时候谁都不可能确认，永远被阻断；超时升级、通知降噪没有代码；audit 没 await；豁免放行时不返回结果）', async () => {
  const deps = [{ id: 'd1', ownerRole: 'pay-owner', changed: true }, { id: 'd2', ownerRole: 'pay-owner', changed: true }, { id: 'd3', ownerRole: 'risk-owner', changed: true }, { id: 'd4', ownerRole: 'x', changed: false }];
  const mk = async (ackedIds) => { const notes = []; const audits = []; const acked = new Set(ackedIds);
    const m = load('NODE-864', ['preReleaseNotify'], { dependentsOf: async () => deps, apiChanged: (plan, d) => d.changed, acked: (pid, d) => acked.has(d.id), notify: async (o) => { notes.push(o); }, audit: async (o) => audits.push(o) });
    return { m, notes, audits, acked }; };
  const realNow = Date.now; let now = 1_700_000_000_000; Date.now = () => now;
  try {
    const { m, notes, audits, acked } = await mk([]);
    const plan = { id: 'rel-1', app: 'pay', apiDiff: { removed: ['/v1/x'] }, sunset: '2027-01-01' };
    const r = await m.preReleaseNotify(plan);
    ok(r.blocked === true && r.unacked.length === 3 && notes.length === 2 && notes[0].to === 'pay-owner' && notes[0].payload.dependents.join() === 'd1,d2' && notes[0].ackRequired === true && audits[0].blocked === true, '依赖方识别 + 角色路由：同一个对接人合并成一条通知（降噪），没确认的阻断');
    const r2 = await m.preReleaseNotify(plan);
    ok(r2.blocked === true && notes.length === 2, '24 小时内重复检查：不重复通知');
    now += 25 * 3600_000;
    await m.preReleaseNotify(plan);
    ok(notes.length === 4 && notes[2].payload.escalate === true && notes[2].to === 'pay-owner' && notes[3].to === 'risk-owner', 'ack 超时：升级催办');
    now += 25 * 3600_000;
    await m.preReleaseNotify(plan);
    ok(notes.length === 4, '催过了就不再催');
    acked.add('d1'); acked.add('d2');
    const r3 = await m.preReleaseNotify(plan);
    ok(r3.blocked === true && r3.unacked.length === 1, '还有没确认的：继续阻断');
    acked.add('d3');
    ok((await m.preReleaseNotify(plan)).blocked === false, '都确认了：放行');
    const h = await mk([]);
    const rh = await h.m.preReleaseNotify({ ...plan, hotfixWaiver: true });
    ok(rh.blocked === false && rh.unacked.length === 3 && h.audits[0].waived === true, '紧急发布豁免：带着未确认清单放行，留审计');
  } finally { Date.now = realNow; }
});

await T('NODE-865 单元对账（修前只自动补「主有备无」一个方向——切流窗口里备单元接的写入没人补回主单元；自动补抛错时整轮中断；对账发现差异就阻塞切流完成——自动补完的也算；blockFailoverComplete / enqueueDiffTicket 没 await）', async () => {
  const mk = (state) => { const replays = []; const tickets = []; let blocked = 0; let fail = false; let runs = 0;
    const unit = (name) => ({ orders: async () => name, replay: async (rec) => { if (fail) throw new Error('replay down'); replays.push(`${name}:${rec.id}`); } });
    const m = load('NODE-865', ['unitReconcile', 'startReconcileLoop'], { failoverWindow: () => { runs++; return 'win'; }, primaryUnit: unit('primary'), backupUnit: unit('backup'), reconcilePair: () => state.diff, enqueueDiffTicket: async (d) => tickets.push(d), blockFailoverComplete: async () => { blocked++; } });
    return { m, replays, tickets, get blocked() { return blocked; }, get runs() { return runs; }, setFail: (v) => { fail = v; } }; };
  const s1 = { diff: [{ id: 1, kind: 'REPLICA_MISSING', autoFixable: true, record: { id: 1 } }, { id: 2, kind: 'PRIMARY_MISSING', autoFixable: true, record: { id: 2 } }, { id: 3, kind: 'AMOUNT_DIFF', autoFixable: false, record: { id: 3 } }] };
  const a = mk(s1);
  const r = await a.m.unitReconcile('failover-1');
  ok(r.diff === 3 && r.autoFixed === 2 && r.manual === 1 && a.replays.join() === 'backup:1,primary:2' && a.tickets.map((d) => d.id).join() === '3' && a.blocked === 1, '双向补：主有备无往备补、备有主无往主补；补不了的进人工池并阻塞切流完成');
  const s2 = { diff: [{ id: 4, kind: 'REPLICA_MISSING', autoFixable: true, record: { id: 4 } }] };
  const b = mk(s2); b.setFail(true);
  const r2 = await b.m.unitReconcile('f2');
  ok(r2.autoFixed === 0 && r2.manual === 1 && b.tickets[0].replayError === 'Error: replay down' && b.blocked === 1, '自动补失败：转人工，不丢');
  const s3 = { diff: [{ id: 5, kind: 'REPLICA_MISSING', autoFixable: true, record: { id: 5 } }] };
  const c = mk(s3);
  ok((await c.m.unitReconcile('f3')).diff === 1 && c.blocked === 0 && c.replays.length === 1, '自动补完的：不阻塞切流完成');
  const s4 = { diff: [{ id: 9, kind: 'REPLICA_MISSING', autoFixable: true, record: { id: 9 } }] };
  const d = mk(s4);
  const stop = d.m.startReconcileLoop('f4', { intervalMs: 10 });
  await sleep(35); s4.diff = []; await sleep(45);
  const n = d.runs; await sleep(40); stop();
  ok(n >= 3 && d.runs === n, '对账自动化：定时跑，哪一轮没差异了就停');
});

await T('NODE-866 削峰控制器（修前 ETA 的单位不对——吞吐是「条 / 秒」，却拿去和毫秒比，积压告警永远不触发；downstreamSafe 没 await（是异步的）；desiredWorkers 没有基础并发的下限；缩容冷却只有注释；优先级保底没有代码）', async () => {
  const realNow = Date.now; let now = 1_000_000; Date.now = () => now;
  try {
    const mk = async (workersN, safe) => { const scaled = []; const alerts = []; const reserved = []; let depth = 0;
      const m = load('NODE-866', ['BackpressureController'], { queue: { depth: async () => depth }, consumerThroughput: () => 10, downstreamSafe: async () => safe, scaleWorkers: async (n) => { scaled.push(n); }, workers: workersN, alert: async (o) => alerts.push(o), reserveWorkers: async (...a) => reserved.push(a) });
      return { c: new m.BackpressureController(), scaled, alerts, reserved, setDepth: (d) => { depth = d; } }; };
    const a = await mk(4, 20);
    a.setDepth(100000);
    const r = await a.c.tick();
    ok(r.etaMs === 10_000_000 && a.alerts[0].type === 'QUEUE_BACKLOG' && a.alerts[0].etaMs === 10_000_000 && a.scaled.join() === '20' && a.reserved[0][0] === 'low' && a.reserved[0][1] === 1, '积压 10 万条、每秒 10 条 → 约 278 小时，告警；扩到下游上限 20；给低优先级留保底份额');
    const r2 = await a.c.tick();
    ok(r2.cooled === true && a.scaled.length === 1, '冷却期内不动（抖动防御）');
    now += 61_000;
    const b = await mk(8, 20); b.setDepth(50);
    ok((await b.c.tick()).desiredWorkers === 4 && b.scaled.join() === '4', '冷却过了、积压清空：缩回基础并发');
    const c = await mk(4, 3); c.setDepth(50000);
    ok((await c.c.tick()).desiredWorkers === 4 && c.scaled.length === 0, '下游只给 3：下限是基础并发，不扩也不缩');
    const d = await mk(4, 20); d.setDepth(500);
    const r4 = await d.c.tick();
    ok(r4.etaMs === 50_000 && d.alerts.length === 0 && d.scaled.length === 0, '小积压：不告警、不动');
  } finally { Date.now = realNow; }
});

await T('NODE-867 金额校验（修前价格服务挂了直接往上抛——系统异常和「客户端金额不对」混在一起；优惠校验不过也返回 blocked: false；monitor.amountDistribution(orderAmounts) 是顶层片段；audit 没 await）', async () => {
  const audits = []; const dist = []; let calcDown = false; let promoOk = true;
  const m = load('NODE-867', ['verifyAmount', 'watchAmountDistribution'], { priceService: { calculate: async (o) => { if (calcDown) throw new Error('price down'); return { fen: 9900 }; } }, parseFen: (v) => (v == null ? NaN : Number(v)), verifyPromotions: async () => ({ passed: promoOk }), audit: async (o) => audits.push(o), monitor: { amountDistribution: (a, o) => dist.push([a, o]) } });
  const okr = await m.verifyAmount({ id: 1, clientAmount: 9900 });
  ok(okr.blocked === false && okr.verified.amount === 9900 && okr.verified.promo === true, '金额一致、优惠合法：通过');
  const bad = await m.verifyAmount({ id: 2, clientAmount: 9000 });
  ok(bad.blocked === true && bad.code === 'AMOUNT_MISMATCH' && bad.expected === 9900 && bad.retryable === true && audits.at(-1).type === 'AMOUNT_MISMATCH', '金额对不上：阻断，带正确金额，客户端可修');
  const nan = await m.verifyAmount({ id: 3, clientAmount: 'abc' });
  ok(nan.blocked === true && nan.code === 'AMOUNT_MISMATCH', '金额不是整数分（解析出 NaN）：同样阻断');
  calcDown = true;
  const down = await m.verifyAmount({ id: 4, clientAmount: 9900 });
  ok(down.blocked === true && down.code === 'PRICE_SERVICE_DOWN' && down.retryable === false && audits.at(-1).type === 'PRICE_SERVICE_DOWN', '价格服务异常：系统错误，不是客户端能修的');
  calcDown = false; promoOk = false;
  const promo = await m.verifyAmount({ id: 5, clientAmount: 9900 });
  ok(promo.blocked === true && promo.code === 'PROMO_INVALID' && audits.at(-1).type === 'PROMO_INVALID', '优惠不合法：金额对得上也阻断');
  m.watchAmountDistribution([9900, 100]);
  ok(dist.length === 1 && dist[0][0].length === 2 && dist[0][1].chiThreshold === 50, '金额分布突变监控：入口带上金额样本');
});

await T('NODE-868 自动补偿（修前补偿表顶层引用了没定义的 manualPool——加载即崩；run 抛错时整条差异没人管——既不进人工池也没审计；金额大的差异没有统一的走人工规则；依赖顺序、补偿率监控没有代码；audit / enqueueManual 没 await）', async () => {
  const mk = () => { const manual = []; const audits = []; const stats = []; const idem = []; const ran = []; let boom = false;
    const m = load('NODE-868', ['compensate', 'compensateAll'], { replayOrder: async (d) => { ran.push(`replay:${d.id}`); if (boom) throw new Error('replay down'); return { ok: true }; }, fixStatus: async (d) => { ran.push(`fix:${d.id}`); return { ok: true }; }, withIdempotency: async (k, fn) => { idem.push(k); return fn(); }, enqueueManual: async (d) => manual.push(d), audit: async (o) => audits.push(o), compensationStats: { track: (o) => stats.push(o) } });
    return { m, manual, audits, stats, idem, ran, setBoom: (v) => { boom = v; } }; };
  const a = mk();
  const r = await a.m.compensate({ id: 'd1', kind: 'MISSING_ORDER' });
  ok(r.auto === true && r.manual === false && a.ran.join() === 'replay:d1' && a.idem[0] === 'comp:d1' && a.manual.length === 0 && a.stats[0].auto === true, '可自动修的：走幂等键补偿');
  const r2 = await a.m.compensate({ id: 'd2', kind: 'AMOUNT_MISMATCH' });
  ok(r2.blocked === true && r2.manual === true && a.manual.length === 1 && a.manual[0].id === 'd2' && a.ran.length === 1, '金额差异：直接进人工池，不执行');
  const r3 = await a.m.compensate({ id: 'd3', kind: 'STATUS_DIFF', amount: 50 }); const r4 = await a.m.compensate({ id: 'd4', kind: 'STATUS_DIFF', amount: 500 });
  ok(r3.auto === true && r3.manual === false && r4.blocked === true && r4.reason === 'NOT_AUTO' && a.manual.length === 2, '条件自动：按差异声明的条件分流');
  const big = await a.m.compensate({ id: 'd5', kind: 'MISSING_ORDER', amount: 20000 });
  ok(big.blocked === true && big.reason === 'AMOUNT_TOO_LARGE' && a.manual.length === 3 && a.ran.length === 2, '风险分级：金额大的即使是可自动类型也走人工');
  a.setBoom(true);
  const fail = await a.m.compensate({ id: 'd6', kind: 'MISSING_ORDER' });
  ok(fail.blocked === true && fail.error === 'Error: replay down' && fail.manual === true && a.manual.length === 4 && a.audits.at(-1).manual === true && a.stats.at(-1).auto === false, '补偿执行抛错：进人工池，审计与监控都记上');
  const unk = await a.m.compensate({ id: 'd7', kind: 'WHATEVER' });
  ok(unk.reason === 'UNKNOWN_KIND' && a.manual.at(-1).reason === 'UNKNOWN_KIND', '没声明的差异类型：人工');
  a.setBoom(false);
  const out = await a.m.compensateAll([{ id: 's1', kind: 'STATUS_DIFF', amount: 50, dependsOn: ['o1'] }, { id: 'o1', kind: 'MISSING_ORDER' }]);
  ok(out.map((x) => x[0]).join() === 'o1,s1' && a.ran.slice(-2).join() === 'replay:o1,fix:s1', '一批差异：先补被依赖的，再补依赖它的');
  await a.m.compensateAll([{ id: 'x', kind: 'STATUS_DIFF', amount: 50, dependsOn: ['y'] }, { id: 'y', kind: 'STATUS_DIFF', amount: 50, dependsOn: ['x'] }, { id: 'z', kind: 'STATUS_DIFF', amount: 50, dependsOn: ['ghost'] }]);
  ok(a.manual.slice(-3).map((d) => `${d.id}:${d.reason}`).join() === 'z:DEP_MISSING,x:DEP_CYCLE,y:DEP_CYCLE', '依赖缺失、互相等待的：进人工池并标明原因');
});

await T('NODE-869 优惠计算（修前互斥过滤在循环之前对空的 applied 列表做——互斥规则永远不生效；扣减没有取整、也不封顶（能把剩余金额扣成负数）；行级分摊 + 尾差的 splitToFen 只有一行注释；按券的明细被丢掉了）', async () => {
  const m = load('NODE-869', ['calcDiscounts', 'splitToFen', 'conflictsWith', 'STACK_RULES'], { byPriority: (a, b) => a.pri - b.pri });
  const fr = { id: 'fr', type: 'fullReduction', pri: 1, calc: (rem) => (rem >= 1000 ? 300 : 0) };
  const disc = { id: 'd', type: 'discount', pri: 2, calc: (rem) => Math.floor(rem * 0.2) };
  const cpn = { id: 'c', type: 'coupon', pri: 3, calc: () => 50 };
  const items = [{ id: 'a', amountFen: 333 }, { id: 'b', amountFen: 333 }, { id: 'c', amountFen: 334 }];
  const r = m.calcDiscounts({ totalFen: 1000, items }, [disc, cpn, fr]);
  ok(r.totalCut === 350 && r.breakdown.map((b) => `${b.coupon}:${b.cut}`).join() === 'fr:300,c:50' && r.applied.map((c) => c.id).join() === 'fr,c' && r.lines.map((l) => l.cut).join() === '115,115,120', '优先级 + 互斥：满减和折扣互斥，先来的满减生效、折扣跳过、券照叠；明细按券、按行都给');
  const r2 = m.calcDiscounts({ totalFen: 1000, items }, [{ ...disc, pri: 1 }, { ...fr, pri: 2 }]);
  ok(r2.totalCut === 200 && r2.breakdown[0].coupon === 'd', '互斥是对称的：折扣先生效，后面的满减跳过');
  const r3 = m.calcDiscounts({ totalFen: 100, items: [{ id: 'x', amountFen: 100 }] }, [{ id: 'big', type: 'coupon', pri: 1, calc: () => 9999 }, { id: 'frac', type: 'coupon', pri: 2, calc: () => 10.7 }]);
  ok(r3.totalCut === 100 && r3.breakdown.length === 1 && r3.lines[0].cut === 100, '扣减封顶在剩余金额；扣成 0 以后后面的券不再生效');
  const lines = m.splitToFen([{ coupon: 'fr', cut: 300 }, { coupon: 'c', cut: 50 }], items);
  ok(lines.map((l) => l.cut).join() === '115,115,120' && lines.reduce((s, l) => s + l.cut, 0) === 350 && lines.every((l) => Number.isInteger(l.cut)), '行级分摊：按行金额比例摊、整数分，最后一行吸收尾差，Σ行优惠 = 总优惠');
  ok(m.conflictsWith(disc, [fr], m.STACK_RULES) && m.conflictsWith(fr, [disc], m.STACK_RULES) && !m.conflictsWith(cpn, [fr, disc], m.STACK_RULES), '互斥判定：对称、可叠加的不冲突');
});

await T('NODE-870 超时关闭（修前顶层 await delayedQueue.schedule(orderId)——orderId 没定义，加载即崩；关单后读的 order.sku / order.userId 不存在；善后三个动作任何一个抛错，后面的就不执行且没人重试；notify 没 await）', async () => {
  const sched = []; const incrs = []; const pubs = []; const notes = []; const retries = []; let status = 'CREATED'; let redisDown = false;
  const m = load('NODE-870', ['scheduleOrderTimeout', 'installOrderTimeoutHandler'], { delayedQueue: { schedule: (...a) => sched.push(a) }, db: { query: async (sql, params) => { if (status === 'PAID' || status === 'CLOSED') return { rowCount: 0, rows: [] }; status = 'CLOSED'; return { rowCount: 1, rows: [{ sku: 'sku-1', user_id: 'u9' }] }; } }, redis: { incr: async (k) => { if (redisDown) throw new Error('redis down'); incrs.push(k); } }, mq: { publish: async (t, p) => pubs.push([t, p]) }, notify: async (uid, o) => notes.push([uid, o]), retryQueue: { add: async (...a) => retries.push(a) } });
  const consumer = new EventEmitter();
  m.installOrderTimeoutHandler(consumer);
  ok(sched.length === 0 && m.scheduleOrderTimeout('o1') === 1 && sched[0].join() === 'order-timeout,o1,900000', '下单后登记 15 分钟的延迟任务');
  const h = consumer.listeners('order-timeout')[0];
  await h('o2');
  ok(status === 'CLOSED' && incrs.join() === 'stock:sku-1' && pubs[0][0] === 'stock.refund' && pubs[0][1].sku === 'sku-1' && notes[0][0] === 'u9' && notes[0][1].type === 'ORDER_CLOSED' && retries.length === 0, '关单成功：Redis 立即回补 + DB 异步回流 + 用户通知');
  const n = incrs.length;
  await h('o2');
  ok(incrs.length === n && pubs.length === 1 && notes.length === 1, '重复触发：已关闭的订单不再处理（幂等）');
  status = 'CREATED'; redisDown = true;
  await h('o3');
  ok(status === 'CLOSED' && incrs.length === n && pubs.length === 2 && notes.length === 2 && retries[0][1].orderId === 'o3' && retries[0][1].failed.join() === 'redis', '回流的一路失败：其余照走，失败的进重试队列');
  status = 'PAID'; redisDown = false;
  const before = pubs.length;
  await h('o4');
  ok(pubs.length === before && incrs.length === n, '已支付的订单：不关、不回补');
});

await T('NODE-871 灰度看板（实例维度）（修前 next(release) / allOk / fails 都没定义——一调就崩；样本下限只看 canary 一边；就绪但不满足自动放量条件时没有任何决策出口）', async () => {
  let verdicts = { errorRate: 'OK', cpu: 'OK' }; let samples = 500;
  const ramps = []; const unroutes = []; const cards = [];
  const m = load('NODE-871', ['grayBoard', 'STAGES'], { instanceMetrics: async () => ({ samples, errorRate: 1, cpu: 1 }), hardVerdict: () => verdicts, dynamicBaseline: () => ({}), unrouteUnhealthy: async (r) => unroutes.push(r.id), rampTo: async (s) => ramps.push(s), imCard: async (o) => cards.push(o) });
  const rel = (stage, autoRamp = true) => ({ id: 'r1', stage, autoRamp });
  const r = await m.grayBoard(rel(0));
  ok(r.ready === true && r.decision === 'AUTO_RAMP' && r.target === 1 && ramps.join() === '1' && cards[0].decision === 'AUTO_RAMP', '就绪：自动放到下一档（1%）');
  await m.grayBoard(rel(20));
  ok(ramps.join() === '1,25' && unroutes.length === 0, '自动放量到 25% 为止');
  const r3 = await m.grayBoard(rel(25));
  ok(r3.decision === 'HUMAN_RAMP' && r3.target === 50 && ramps.length === 2, '超过 25%：交给人来放');
  verdicts = { errorRate: 'FAIL', cpu: 'OK' };
  const r4 = await m.grayBoard(rel(0));
  ok(r4.decision === 'UNROUTE' && r4.ready === false && unroutes.join() === 'r1', '指标不合格：摘流联动');
  verdicts = { errorRate: 'OK', cpu: 'OK' }; samples = 60;
  ok((await m.grayBoard(rel(0))).decision === 'WAIT' && (await m.grayBoard(rel(0), { minSamples: 1000 })).decision === 'WAIT', '样本不够（含可配的下限）：只观察');
  samples = 500;
  ok((await m.grayBoard(rel(0, false))).decision === 'HUMAN_RAMP', '没开自动放量：就绪也交给人');
});

H.done(15);
})();
