// g154 行为断言 C 段：NODE-872 ~ NODE-889（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g154c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-872 漂移归因（修前三选一之后又用另一套条件算 key——双写遗漏的样本被塞进 transform-bug，这个键还没初始化时直接 TypeError；转换前后的值是对象，用 !== 比永远不等，归因全是「转换错误」）', async () => {
  const m = load('NODE-872', ['classifyDrift'], { transform: (v) => (v == null ? null : { ...v, status: 'v2' }) });
  const drifts = [
    { id: 1, oldVal: { status: 'v1' }, newVal: null, oldTs: 10, newTs: 10 },                 // 新列没写上
    { id: 2, oldVal: { status: 'v1' }, newVal: { status: 'v2' }, oldTs: 10, newTs: 20 },      // 新列写得晚
    { id: 3, oldVal: { status: 'v1' }, newVal: { status: 'v2' }, oldTs: 10, newTs: 10 },      // 对得上
    { id: 4, oldVal: { status: 'v1' }, newVal: { status: 'weird' }, oldTs: 10, newTs: 10 },   // 转换对不上
  ];
  const r = m.classifyDrift(drifts);
  ok(Object.entries(r.causes).map(([k, v]) => `${k}:${v.map((d) => d.id).join()}`).join() === 'dual-write-bug:1,concurrent-overwrite:2,unknown:3,transform-bug:4', '三类根因一次归位：没写上、写得晚、转换对不上；对得上的单列');
  ok(r.fix.length === 4 && r.autoFixable === false, '有双写遗漏：不可自动修，每类都带修复建议');
  const r2 = m.classifyDrift([drifts[1], drifts[3]]);
  ok(r2.autoFixable === true && r2.fix.join() === '接受新值（旧列重算）,修复 transform 函数 + 补偿（SCN-联想-764）', '只有可修的根因：可自动修');
});

await T('NODE-874 发布卡片（修前按钮按 release.allowedOps 过滤——那是发布本身允许的操作，不是看卡片的人的权限；onCardAction 的 cardToken 没用上，连点两下执行两次；stateSummary 没 await；降噪只有一行注释）', async () => {
  const exec = []; const updates = []; let summary = { stage: 1 };
  class AppError extends Error { constructor(c) { super(c); this.code = c; } }
  const m = load('NODE-874', ['releaseCard', 'onCardAction'], { hasReleasePermission: (user, op) => user.ops.includes(op), releaseBoardUrl: (id) => `/board/${id}`, execute: async (a, id, o) => { exec.push([a, id, o.by]); return `${a}-done`; }, stateSummary: async () => summary, updateCard: async (id, s) => updates.push([id, s]), AppError });
  const release = { id: 'r1', app: 'pay', version: '2.3.0', gray: { stage: 25 }, sentinel: { verdicts: { errorRate: 'OK' } }, fsm: { log: ['a', 'b', 'c', 'd'] }, allowedOps: ['ramp', 'rollback'] };
  const card = m.releaseCard(release, { ops: ['ramp'] });
  ok(card.title === '发布 pay v2.3.0' && card.stage === '25%' && card.decisions.join() === 'b,c,d' && card.buttons.length === 1 && card.buttons[0].action === 'ramp' && card.buttons[0].confirm === false && card.links.board === '/board/r1', '卡片聚合阶段 / 判定 / 最近三条决策；按钮按看的人过滤');
  const full = m.releaseCard(release, { ops: ['ramp', 'rollback'] });
  ok(full.buttons.map((b) => `${b.action}:${b.confirm}`).join() === 'ramp:false,rollback:true', '回滚按钮带二次确认');
  ok(await H.throws(() => m.onCardAction('r1', 'rollback', { ops: ['ramp'] }, 'tk1')) === 'PERM_DENIED' && exec.length === 0, '越权点按钮：拒，不执行');
  const r1 = await m.onCardAction('r1', 'ramp', { ops: ['ramp'] }, 'tk1', { cardDelayMs: 15 });
  const r2 = await m.onCardAction('r1', 'ramp', { ops: ['ramp'] }, 'tk1', { cardDelayMs: 15 });
  ok(r1 === 'ramp-done' && r2 === 'ramp-done' && exec.length === 1 && exec[0][2].ops.join() === 'ramp', '同一张卡片同一个按钮连点：只执行一次（幂等）');
  await m.onCardAction('r1', 'ramp', { ops: ['ramp'] }, 'tk2', { cardDelayMs: 15 });
  ok(exec.length === 2, '新的卡片 token：可以再执行');
  await sleep(40);
  ok(updates.length === 1 && updates[0][1].stage === 1, '短时间内的多次回写合成一次卡片刷新（降噪）');
  await m.onCardAction('r1', 'ramp', { ops: ['ramp'] }, 'tk3', { cardDelayMs: 10 });
  await sleep(30);
  ok(updates.length === 1, '内容没变：不刷');
  summary = { stage: 5 };
  await m.onCardAction('r1', 'ramp', { ops: ['ramp'] }, 'tk4', { cardDelayMs: 10 });
  await sleep(30);
  ok(updates.length === 2 && updates[1][1].stage === 5, '内容变了：刷新');
});

await T('NODE-875 一致性巡检（修前 cron 是顶层片段；PRIORITY_TABLES.filter(t => !drifting(t)) 把已经在漂移的表排除在外——最该盯的表反而不巡；断点续巡没有，每轮都从头三张；趋势只在漂移时才记；一张表出错整轮中断；compensateAuto 收到的是一个布尔值）', async () => {
  const crons = []; const trend = []; const autos = []; const alerts = []; const rates = [];
  const tables = ['orders', 'pay', 'user', 'log'];
  const state = { drift: {}, fail: null, sizes: {}, auto: true };
  const m = load('NODE-875', ['patrolOnce', 'scheduleDriftPatrol', 'patrol'], { PRIORITY_TABLES: tables, dualWriteDriftCheck: async (t, { sampleRate }) => { if (state.fail === t) throw new Error(`${t} down`); rates.push([t, sampleRate]); const rate = state.drift[t] ?? 0; return { drifted: rate > 0.001, rate, samples: [{ id: t }] }; }, tableSize: (t) => state.sizes[t] ?? 1000, trend: { record: (t, r) => trend.push([t, r]) }, classifyDrift: (samples) => ({ causes: { x: samples }, fix: ['fix'], autoFixable: state.auto }), compensateAuto: async (samples, causes) => autos.push([samples.length, causes.autoFixable]), alert: async (o) => alerts.push(o) });
  const low = new Date(2026, 0, 1, 2); const busy = new Date(2026, 0, 1, 14);
  state.drift = { orders: 0.01, pay: 0, user: 0.0005 };
  const r = await m.patrolOnce(low);
  ok(r.map((x) => `${x.table}:${x.rate}`).join() === 'orders:0.01,pay:0,user:0.0005' && m.patrol.offset === 3 && autos.length === 1 && autos[0][0] === 1 && alerts.length === 0 && trend.map((t) => t[0]).join() === 'orders,pay,user', '低峰巡检：核心表优先，每轮 3 张；漂移的连同样本交给补偿；趋势不管漂不漂都记');
  state.sizes = { log: 5e6 }; state.drift = { log: 0.01 }; state.auto = false;
  const r2 = await m.patrolOnce(low);
  ok(r2.length === 3 && r2[0].table === 'log' && alerts[0].type === 'DRIFT_MANUAL' && m.patrol.offset === 6 && rates.at(-1)[0] === 'pay' && rates.some((x) => x[0] === 'log' && x[1] === 0.01), '断点：下一轮从停下的地方接着巡；大表抽样、小表全量');
  state.fail = 'user';
  const r3 = await m.patrolOnce(low);
  ok(r3.length === 3 && r3.some((x) => x.table === 'user' && x.error === 'Error: user down') && r3.filter((x) => !x.error).length === 2 && m.patrol.offset === 9, '一张表出错：不拖累后面的，断点照样推进');
  ok((await m.patrolOnce(busy)).skipped === 'NOT_LOW_PEAK', '不在低峰窗口：不巡（与业务隔离）');
  m.scheduleDriftPatrol((spec, fn) => crons.push([spec, fn]));
  ok(crons[0][0] === '0 */2 * * *', '每两小时挂一次');
});

await T('NODE-876 决策闭环（修前 board.verdicts.fails 不是看板的返回形态（恒为假）；release.nextStage 不存在；到 25% 以上以后每 10 分钟催一次人工、循环没有出口；指标迟迟不就绪就无限观察；audit 没 await、不留决策依据）', async () => {
  let verdicts = { errorRate: 'OK' }; let ready = true; let rounds = 0; let rel;
  const audits = []; const unroutes = []; const humans = []; const observed = [];
  const m = load('NODE-876', ['grayDecisionLoop'], { grayBoard: async (r) => { rounds++; return { verdicts, ready }; }, unroute: async (r) => unroutes.push(r.stage), grayFSM: { advance: async (o) => { rel.stage = o.to; } }, requireHumanRamp: async (r, b) => humans.push(b), observe: async (ms) => observed.push(ms), audit: async (o) => audits.push(o) });
  rel = { id: 'r1', stage: 0 };
  const r = await m.grayDecisionLoop(rel);
  ok(r.decision === 'HUMAN_RAMP' && rel.stage === 25 && observed.join() === '600000,600000,600000' && audits.filter((a) => a.decision === 'AUTO_RAMP').length === 3 && humans.length === 1 && audits[0].basis.errorRate === 'OK' && unroutes.length === 0, '就绪：1 → 5 → 25 自动放量（每档后观察 10 分钟），到 25% 交给人，决策依据留档');
  rel = { id: 'r1', stage: 50 };
  ok((await m.grayDecisionLoop(rel)).decision === 'HUMAN_RAMP' && humans.length === 2, '过了 25%：每一步都等人');
  rel = { id: 'r1', stage: 100 };
  ok((await m.grayDecisionLoop(rel)).decision === 'DONE' && rounds === 5, '收敛完成：闭环结束，不再看板');
  verdicts = { errorRate: 'FAIL', cpu: 'OK' }; rel = { id: 'r1', stage: 5 };
  const r2 = await m.grayDecisionLoop(rel);
  ok(r2.decision === 'UNROUTE' && unroutes.join() === '5' && audits.at(-1).basis.errorRate === 'FAIL', '指标不合格：摘流，留决策依据');
  verdicts = { errorRate: 'OK' }; ready = false; rel = { id: 'r1', stage: 1 };
  const r3 = await m.grayDecisionLoop(rel, { maxRounds: 3 });
  ok(r3.decision === 'WAIT_TIMEOUT' && observed.length === 5 && audits.filter((a) => a.decision === 'WAIT').length === 3, '迟迟不就绪：观察够轮数就交给人，不无限等');
});

await T('NODE-878 降级联动（修前两段 breaker.on 是顶层片段；去抖用的 recentlyTriggered 没定义；没配降级的下游直接崩；级联全失败后没有兜底转移；每级没有预算；恢复时不清去抖——再 open 不会重新降级）', async () => {
  const reports = []; const failovers = []; const restored = [];
  const breaker = new EventEmitter();
  let allFail = false;
  const matrix = { pay: { strategies: [{ name: 'cache', budget: 2000 }, { name: 'static', budget: 2000 }] }, slowapi: { strategies: [{ name: 'cache', budget: 10, slow: true }, { name: 'reroute-step', next: 'reroute' }] } };
  const m = load('NODE-878', ['installAutoDegrade'], { tryStrategy: async (s) => { if (s.slow) { await sleep(40); return 'late'; } return s.name === 'static' && !allFail ? 'static-page' : null; }, failover: async (t) => failovers.push(t), report: async (o) => reports.push(o), restoreChain: async (t) => restored.push(t) });
  m.installAutoDegrade(breaker, matrix, { debounceMs: 40 });
  breaker.emit('open', { target: 'pay' }); await H.tick(); await H.tick();
  ok(reports.length === 1 && reports[0].type === 'AUTO_DEGRADE' && reports[0].strategy === 'static' && failovers.length === 0, '熔断 open：策略级联，cache 拿不到就走 static');
  breaker.emit('open', { target: 'pay' }); await H.tick();
  ok(reports.length === 1, '去抖：同下游短时间内的重复 open 不重复触发');
  await sleep(60);
  allFail = true;
  breaker.emit('open', { target: 'pay' }); await H.tick(); await H.tick();
  ok(reports.length === 2 && reports[1].type === 'AUTO_DEGRADE_EXHAUSTED' && failovers.join() === 'pay', '级联全部失败：兜底转备用下游');
  await sleep(60);
  const t0 = Date.now();
  breaker.emit('open', { target: 'slowapi' });
  await H.tick(); await H.tick();
  ok(Date.now() - t0 >= 10 && Date.now() - t0 < 35 && reports.length === 3 && failovers.join() === 'pay,slowapi', '级联预算：这一级超时就算失败，不等它；声明 reroute 的转一次');
  await sleep(60);
  breaker.emit('closed', { target: 'pay' }); await H.tick(); await H.tick();
  ok(reports.at(-1).type === 'AUTO_RECOVER' && restored.join() === 'pay', '恢复：上报并回滚降级');
  allFail = false;
  breaker.emit('open', { target: 'pay' }); await H.tick(); await H.tick();
  ok(reports.at(-1).type === 'AUTO_DEGRADE', '恢复后清掉去抖：再 open 能重新触发降级');
  breaker.emit('open', { target: 'unknown' }); await H.tick(); await H.tick();
  ok(reports.map((x) => x.type).join() === 'AUTO_DEGRADE,AUTO_DEGRADE_EXHAUSTED,AUTO_DEGRADE_EXHAUSTED,AUTO_RECOVER,AUTO_DEGRADE,AUTO_DEGRADE_EXHAUSTED' && failovers.join() === 'pay,slowapi,unknown', '没配降级的下游：不崩，直接兜底转移；全链事件（触发 → 执行 → 恢复）都有上报');
});

await T('NODE-879 窗口校验（修前 hotfix 放行那行 return audit(...) ?? { allowed: true }——返回的是审计函数的返回值；hotfix 没有 waiver 时直接掉进普通校验而不是拒；被拦下的几种情况不记审计、不带 allowed: false）', async () => {
  const audits = []; let frozen = false; let daysTo = 30; let concurrent = 0;
  const m = load('NODE-879', ['releaseWindowCheck'], { toLocalTime: (w) => new Date(w), freezeCalendar: { isFrozen: () => frozen }, holidayCalendar: { daysTo: () => daysTo }, concurrentReleases: async () => concurrent, audit: async (o) => audits.push(o) });
  const tue = (h, mi = 0) => new Date(2026, 11, 15, h, mi).getTime();   // 2026-12-15 是周二
  const run = (w, extra = {}) => m.releaseWindowCheck({ id: 'p', window: w, region: 'CN', ...extra });
  const r = await run(tue(15));
  ok(r.allowed === true && audits[0].plan === 'p' && audits[0].allowed === true, '工作日 14-17 点：放行，留记录');
  const sat = new Date(2026, 11, 19, 15).getTime(); const fri = new Date(2026, 11, 18, 15).getTime();
  ok(new Date(sat).getDay() === 6 && new Date(fri).getDay() === 5 && (await run(sat)).blocked === 'OUT_OF_WINDOW' && (await run(fri)).blocked === 'OUT_OF_WINDOW' && (await run(tue(10))).blocked === 'OUT_OF_WINDOW' && (await run(tue(17))).blocked === 'OUT_OF_WINDOW' && (await run(tue(16, 59))).allowed === true && (await run(tue(14))).allowed === true, '窗口规则：工作日 14-17 点，周五全天 / 周末不发');
  frozen = true;
  const fz = await run(tue(15));
  ok(fz.allowed === false && fz.blocked === 'FREEZE', '封网期：拒');
  frozen = false; daysTo = 1;
  ok((await run(tue(15))).blocked === 'PRE_HOLIDAY', '节前 2 天内：拒');
  daysTo = 30; concurrent = 2;
  const cc = await run(tue(15));
  ok(cc.allowed === false && cc.blocked === 'CONCURRENT' && audits.at(-1).blocked === 'CONCURRENT', '并发发布达到上限：拒；拦下的也记审计');
  ok((await run(tue(15), { hotfix: true })).blocked === 'HOTFIX_WAIVER_MISSING', 'hotfix 没有豁免审批：不放');
  const hf = await run(tue(3), { hotfix: true, waiver: { by: 'cto' } });
  ok(hf.allowed === true && hf.bypass === 'HOTFIX' && audits.at(-1).bypass === 'HOTFIX' && audits.at(-1).waiver.by === 'cto', 'hotfix 带豁免：放行并记审计');
});

await T('NODE-880 紧急通道（修前 requireApprovals 的返回值没人看——没批也照发；跳过了哪些软门禁取的是 plan.skippedSoft；审计 / 补审没 await；滥用监控只有一句 track）', async () => {
  const log = []; let frozen = true; let emergency = true; let approvals = []; let usage = 3;
  const m = load('NODE-880', ['emergencyRelease'], { freezeCalendar: { isFrozen: () => frozen }, normalRelease: async (p) => { log.push('normal'); return { path: 'normal' }; }, isEmergency: () => emergency, requireApprovals: async (p, roles) => approvals, gateList: async (p) => [{ name: 'ci', hard: true }, { name: 'compat', hard: true }, { name: 'changelog', hard: false }, { name: 'notify', hard: false }], executeWithGray: async (p, o) => { log.push(o); return { path: 'emergency', gates: o.gates.map((g) => g.name), canary: o.canary }; }, audit: async (o) => log.push(['audit', o]), schedulePostReview: async (p) => { log.push(['review', p.id]); }, emergencyChannelStats: { track: () => ({ count7d: usage }) }, alert: async (o) => { log.push(['alert', o.type]); } });
  const plan = { id: 'p1', app: 'pay', window: Date.now() };
  frozen = false;
  ok((await m.emergencyRelease(plan)).path === 'normal', '非封网：走常规发布');
  frozen = true; emergency = false;
  ok((await m.emergencyRelease(plan)).blocked === 'FREEZE', '封网期的非紧急发布：拒');
  emergency = true;
  const one = await m.emergencyRelease(plan);
  ok(one.blocked === 'APPROVAL_MISSING' && one.missing.length === 0, '一个审批都没有：拒');
  approvals = [{ role: 'owner', approved: true, by: 'alice' }, { role: 'platform', approved: true, by: 'alice' }, { role: 'oncall-mgr', approved: false, by: null }];
  const two = await m.emergencyRelease(plan);
  ok(two.blocked === 'APPROVAL_MISSING' && two.missing.join() === 'oncall-mgr', '值班经理没批：拒');
  approvals = [{ role: 'owner', approved: true, by: 'alice' }, { role: 'platform', approved: true, by: 'alice' }, { role: 'oncall-mgr', approved: true, by: 'alice' }];
  ok((await m.emergencyRelease(plan)).blocked === 'APPROVAL_MISSING', '三个角色都是同一个人批：不算双人');
  approvals = [{ role: 'owner', approved: true, by: 'alice' }, { role: 'platform', approved: true, by: 'bob' }, { role: 'oncall-mgr', approved: true, by: 'carol' }];
  const okr = await m.emergencyRelease(plan);
  const auditRec = log.filter((x) => Array.isArray(x) && x[0] === 'audit').at(-1)[1];
  ok(okr.path === 'emergency' && okr.canary === 'mandatory' && okr.gates.join() === 'ci,compat', '审批齐了（三个角色、至少两个人）：强制灰度，硬门禁保留');
  ok(auditRec.gatesSkipped.join() === 'changelog,notify' && auditRec.approvals.join() === 'alice,bob,carol' && log.some((x) => Array.isArray(x) && x[0] === 'review' && x[1] === 'p1') && !log.some((x) => Array.isArray(x) && x[0] === 'alert'), '软门禁跳过的清单进审计；事后补审已排；没到滥用线不告警');
  usage = 5;
  await m.emergencyRelease(plan);
  ok(log.some((x) => Array.isArray(x) && x[0] === 'alert' && x[1] === 'EMERGENCY_CHANNEL_ABUSE'), '紧急通道用得太勤：滥用告警');
});

await T('NODE-882 导出闭环（修前末尾 traceWatermark(x) → operator 是伪代码——语法错；worker.on 是顶层片段；只签了上传地址没有真的上传、也拿不到下载链接；导出配额、保留期清理没有代码；导出失败时没有任何兜底）', async () => {
  const log = []; let quotaOk = true; let queryDown = false;
  const worker = new EventEmitter();
  const m = load('NODE-882', ['installExportWorker', 'traceWatermark', 'watermarks'], { exportQuota: { tryTake: async (u) => quotaOk }, scopedQuery: async (job) => { if (queryDown) throw new Error('db down'); return [{ phone: '13812345678', name: '张三' }, { phone: '13912345678' }]; }, exportRules: { phone: 'mask' }, deepMask: (rows) => rows.map((r) => ({ ...r, phone: '138****5678' })), streamToCsv: async (rows, { watermark }) => ({ name: `export-${watermark}.csv`, rows }), oss: { put: async (f) => log.push(['put', f.name]), signatureUrl: async (name, { expires }) => `https://oss/${name}?exp=${expires}` }, schedulePurge: async (name, ms) => log.push(['purge', name, ms]), auditExport: async (o) => log.push(['audit', o]), notify: async (u, o) => log.push(['notify', u, o]) });
  m.installExportWorker(worker);
  const h = worker.listeners('export')[0];
  await h({ user: 'u1', query: { a: 1 } });
  const audit = log.find((x) => x[0] === 'audit')[1];
  ok(log[0][0] === 'put' && audit.rows === 2 && audit.file === `export-${audit.watermark}.csv` && audit.retention === '30d' && audit.retentionUntil - Date.now() > 29 * 86400000 && log.some((x) => x[0] === 'purge' && x[2] === 30 * 86400000) && m.traceWatermark(`前文……${audit.watermark}……后文`) === 'u1', '脱敏后落文件、上传、审计、到保留期清理；水印能追到操作者');
  const note = log.find((x) => x[0] === 'notify');
  ok(note[1] === 'u1' && note[2].url === `https://oss/${audit.file}?exp=3600`, '通知里给的是有时效的下载直链');
  ok(m.traceWatermark('没有水印的文本') === null && m.watermarks.get(audit.watermark).user === 'u1', '追溯：没有水印返回 null');
  quotaOk = false;
  await h({ user: 'u2', query: {} });
  ok(log.at(-1)[0] === 'notify' && log.at(-1)[2].code === 'EXPORT_RATE_LIMITED' && log.filter((x) => x[0] === 'put').length === 1, '超出导出配额：限流，不干活');
  quotaOk = true; queryDown = true;
  await h({ user: 'u3', query: {} });
  const tail = log.slice(-2);
  ok(tail[0][0] === 'audit' && tail[0][1].error === 'Error: db down' && tail[1][0] === 'notify' && tail[1][2].code === 'EXPORT_FAILED', '导出失败：留痕 + 通知用户，不悄悄吞掉');
});

await T('NODE-883 演练脚本（修前 cron 是顶层片段、drills 没定义、forEach 不等结果；没有预案的故障模式照样硬生成空步骤的演练；覆盖度只有一行注释）', async () => {
  const crons = []; const ran = [];
  const m = load('NODE-883', ['generateDrillScripts', 'scheduleDrills'], { injectionFor: (mode) => ({ type: mode.id, pct: 10 }), fromPlaybook: (pb) => pb.steps, runDrill: async (d) => { ran.push(d.name); return { pass: true }; } });
  const modes = [{ id: 'db-down' }, { id: 'redis-down' }, { id: 'mq-lag' }];
  const r = m.generateDrillScripts(modes, { 'db-down': { steps: ['a', 'b'] }, 'mq-lag': { steps: ['c'] } });
  ok(r.scripts.length === 2 && r.gaps.join() === 'redis-down' && r.coverage === 2 / 3, '故障模式 → 演练场景；没有预案的记成缺口，不硬生成');
  const s = r.scripts[0];
  ok(s.name === 'drill-db-down' && s.inject.pct === 10 && s.steps.join() === 'a,b' && s.assert.fallbackWithin === '5min' && s.assert.notifyFired === true && s.scope.env === 'staging' && s.scope.pct === 10 && s.reviewed === false, '注入参数 / 预案步骤 / 断言 / 范围限定；默认未审核');
  m.scheduleDrills((spec, fn) => crons.push([spec, fn]), async () => [{ name: 'a', reviewed: true }, { name: 'b', reviewed: false }, { name: 'c', reviewed: true }]);
  ok(crons[0][0] === '0 3 * * 6', 'CI 定时（每周六 3 点）');
  const out = await crons[0][1]();
  ok(ran.join() === 'a,c' && out.length === 2 && out[0].name === 'a' && out[0].pass === true, '只跑审核过的脚本，逐个跑、等结果');
});

await T('NODE-884 部分命中（修前把 dagOrchestrate 的返回值当数组 forEach——它返回 { data, degraded }，一调就崩；循环变量 d / f 用反了；降级产物也写进了缓存；MISS 的上游是命中时，编排器拿不到上游结果；空请求的命中率是 NaN）', async () => {
  const store = new Map(); const sets = []; const alerts = []; const specs = []; const calls = [];
  const m = load('NODE-884', ['aggregateWithCache'], { cacheKey: (d, ctx) => `${ctx.u}:${d.key}`, componentCache: { get: (k) => store.get(k), set: (k, v, o) => { sets.push([k, o.ttl]); store.set(k, v); } },
    dagOrchestrate: async (sub, ctx) => { specs.push(sub.map((d) => `${d.key}<-[${(d.dependsOn ?? []).join()}]`).join(' ')); const data = {}; for (const d of sub) data[d.key] = await d.call(ctx, { signal: 'SIG' }); return { data, degraded: ['flaky'] }; }, alert: (o) => alerts.push(o), tuneTtls: () => 'TUNE' });
  const mkCall = (key) => (ctx, o) => { calls.push([key, o]); return key === 'flaky' ? null : `${key}:${JSON.stringify(o.user ?? null)}:${o.signal}`; };
  const spec = [{ key: 'user', ttl: 60, call: mkCall('user') }, { key: 'orders', ttl: 30, dependsOn: ['user'], call: mkCall('orders') }, { key: 'flaky', ttl: 10, call: mkCall('flaky') }];
  const r = await m.aggregateWithCache(spec, { u: 'u1' });
  ok(r.hitRate === 0 && calls.map((c) => c[0]).join() === 'user,orders,flaky' && r.data.user === 'user:null:SIG' && r.data.orders === 'orders:null:SIG' && r.data.flaky === null, '全 MISS：带着依赖声明交给编排器');
  ok(sets.map((s) => `${s[0]}@${s[1]}`).join() === 'u1:user@60,u1:orders@30' && !store.has('u1:flaky'), '新鲜结果按各自的 TTL 写缓存；降级产物不写');
  const r2 = await m.aggregateWithCache(spec, { u: 'u1' });
  ok(Math.abs(r2.hitRate - 2 / 3) < 1e-12 && calls.length === 4 && calls[3][0] === 'flaky' && specs.at(-1) === 'flaky<-[]', '部分命中：只编排 MISS 的组件');
  store.delete('u1:orders');
  await m.aggregateWithCache(spec, { u: 'u1' });
  ok(specs.at(-1) === 'orders<-[] flaky<-[]' && calls.at(-2)[0] === 'orders' && calls.at(-2)[1].user === 'user:null:SIG' && calls.at(-2)[1].signal === 'SIG', '上游命中、自己 MISS：命中的上游结果直接喂进去');
  store.clear();
  await m.aggregateWithCache(spec, { u: 'u1' });
  ok(specs.at(-1) === 'user<-[] orders<-[user] flaky<-[]' && calls.at(-2)[1].user === undefined, '上游也 MISS：依赖关系留给编排器排顺序，依赖结果由编排器注入');
  const big = Array.from({ length: 6 }, (_, i) => ({ key: `k${i}`, ttl: 1, call: async () => i }));
  store.set('u2:k0', 0); store.set('u2:k1', 1);        // 缓存值是 0 也算命中
  const r6 = await m.aggregateWithCache(big, { u: 'u2' });
  ok(alerts.length === 1 && Math.abs(r6.hitRate - 1 / 3) < 1e-12 && alerts[0].type === 'CACHE_HIT_LOW' && Math.abs(alerts[0].hitRate - 1 / 3) < 1e-12 && alerts[0].suggest === 'TUNE', '命中率掉到一半以下：告警 + TTL 调优建议');
  const n = specs.length;
  ok((await m.aggregateWithCache([], { u: 'u3' })).hitRate === 1 && specs.length === n, '空请求：不编排，命中率不是 NaN');
});

await T('NODE-885 影响面扫描（修前风险分级非 P0 一律 MID——P2 也成了中风险；byRisk 没定义；接口与消息两边都出现的消费方重复列；plan.topics 为空时直接崩）', async () => {
  const m = load('NODE-885', ['releaseImpactScan'], { contractBroker: { consumers: async () => [{ id: 'c1', slaLevel: 'P0' }, { id: 'c2', slaLevel: 'P2' }] }, mq: { topicsConsumers: async () => [{ id: 'c1', slaLevel: 'P0' }, { id: 'c3', slaLevel: 'P1' }] }, requireAck: (c, plan) => c.id !== 'c2', releaseReviewMaterial: (o) => ({ material: o.impacted.map((i) => i.consumer.id).join() }) });
  const r = await m.releaseImpactScan({ app: 'pay' });
  ok(r.impacted.map((i) => `${i.consumer.id}:${i.risk}:${i.ack}`).join() === 'c1:HIGH:true,c3:MID:true,c2:LOW:false', '接口 + 消息两个方向的消费方：去重、按 SLA 分三级、风险高的排前面、带 ack 要求');
  ok(r.material.material === 'c1,c3,c2', '评审材料按风险排序生成');
});

await T('NODE-886 配置同步（修前缺的配置同时也被算成「schema 不过」——同一个键报两遍；值不合法的没有补齐建议；blocked 是个表达式，看不出问题落在哪一类）', async () => {
  const prod = new Map([['A', '1'], ['B', 'wrong'], ['D', 'x']]); const stg = new Map([['A', '1'], ['B', '2'], ['C', '3']]);
  const m = load('NODE-886', ['configSyncCheck'], { prodConfig: { has: (k) => prod.has(k), get: (k) => prod.get(k) }, stagingConfig: { has: (k) => stg.has(k), get: (k) => stg.get(k) }, EXPECTED_DIFFS: ['D'], configSchema: { safeParse: (v) => ({ success: /^\d+$/.test(String(v)) }) }, diff: (p, s) => [...stg.keys()].filter((k) => p.get(k) !== s.get(k)), unexpectedDrift: (d) => d });
  const r = await m.configSyncCheck({ requiredConfig: ['A', 'B', 'C'] });
  ok(r.blocked === true && r.missing.map((x) => x.key).join() === 'C' && r.invalid.map((x) => x.key).join() === 'B' && r.drifted.join() === 'B,C', '缺失的只在 missing 里；值不合法的在 invalid 里；环境漂移单列');
  ok(r.missing[0].fix.includes('添加 C') && r.invalid[0].fix.includes('当前值：wrong'), '每条都带可行动的补齐建议');
  const r2 = await m.configSyncCheck({ requiredConfig: ['A'] });
  ok(r2.blocked === false && r2.missing.length === 0 && r2.invalid.length === 0, '都齐了、都合法：放行');
});

await T('NODE-887 熔断演练（修前报告里的 opened 是耗时（毫秒数），pass 里却拿它当布尔用——熔断根本没触发、只要跑够 1 毫秒就「通过」；injector.stop 不在 finally 里，中间一步抛错注入就一直挂着）', async () => {
  let state = 'closed'; let degrade = false; let throwOnWait = false; let willOpen = false; const recs = []; let stopped = 0;
  const m = load('NODE-887', ['breakerDrill'], { injector: { inject: async () => { if (willOpen) { state = 'open'; degrade = true; } }, stop: () => { stopped++; state = 'closed'; degrade = false; } }, waitFor: async (pred) => { if (throwOnWait) throw new Error('probe crashed'); return pred(); }, breaker: () => ({ state }), degradeActive: () => degrade, coverage: { record: async (o) => recs.push(o) } });
  const r = await m.breakerDrill('pay');
  ok(r.pass === false && r.openedOk === false && r.recoveredOk === true && stopped === 1 && recs[0].pass === false, '熔断没被触发（注入没打开它）：不通过，不会被一个正数耗时蒙混过去');
  willOpen = true;
  const okr = await m.breakerDrill('pay', { pct: 10, windowMs: 1000 });
  ok(okr.pass === true && okr.openedOk && okr.degradedOk && okr.recoveredOk && okr.opened >= 0 && okr.recovered >= okr.opened && recs.length === 2 && recs[1].pass === true, '注入 → 熔断 → 降级 → 恢复：全链通过，分段计时');
  throwOnWait = true;
  ok(await H.throws(() => m.breakerDrill('pay')) === 'probe crashed' && stopped === 3, '探测本身抛错：注入照样停掉（不留后台故障）');
});

await T('NODE-888 容量看板（修前压测时效读的 r.stale 在行数据里根本不存在——超 90 天的提醒永远不出；真要提醒时 r 又不在作用域里（ReferenceError）；没有压测基线时余量是 NaN / Infinity；scaleSuggest / campaignCapacityPlan 没 await）', async () => {
  const day = 86_400_000; const now = Date.now();
  const realNow = Date.now; Date.now = () => now;
  try {
    const data = { a: { qps: 700, steady: { qps: 1000, testedAt: now - 10 * day } }, b: { qps: 950, steady: { qps: 1000, testedAt: now - 100 * day } }, c: { qps: 10, steady: null } };
    const m = load('NODE-888', ['capacityBoard'], { currentQps: async (a) => data[a].qps, currentP99: async () => 120, steadyCapacity: async (a) => data[a].steady, scaleSuggest: async (a) => ({ add: 4, api: a }), campaignCapacityPlan: async () => ({ peakQps: 5000 }), byMargin: (x, y) => (x.margin ?? -1) - (y.margin ?? -1) });
    const r = await m.capacityBoard(['a', 'b', 'c']);
    ok(r.rows.map((x) => x.api).join() === 'c,b,a', '按余量从小到大排（没有基线的排最前）');
    const [c, b, a] = r.rows;
    ok(Math.abs(a.margin - 0.3) < 1e-12 && a.stale === false && a.suggest === null && a.p99 === 120 && a.steady === 1000, '余量 = 1 − 当前 QPS / 稳态容量；余量够不给建议');
    ok(Math.abs(b.margin - 0.05) < 1e-12 && b.stale === true && b.suggest.add === 4, '余量 < 30%：扩容建议；压测数据超 90 天标陈旧');
    ok(c.margin === null && c.stale === true && c.suggest === null, '没有压测基线：余量是 null，不是 NaN');
    ok(r.note === 'b、c 压测数据超 90 天——建议重测' && r.campaign.peakQps === 5000, '时效提醒点名到接口；大促预估带出来');
  } finally { Date.now = realNow; }
});

await T('NODE-889 连接泄漏（修前 setInterval 是顶层片段；回滚抛错时后面的回收、告警、审计都不执行；边遍历边删；泄漏频率监控只有一行注释；audit / alert 没 await）', async () => {
  const mk = () => { const alerts = []; const audits = []; const rolled = []; const released = []; let rollbackDown = false;
    const pool = { leased: new Map(), forceRollback: async (c) => { if (rollbackDown) throw new Error('socket closed'); rolled.push(c); }, release: async (c) => { released.push(c); pool.leased.delete(c); } };
    const m = load('NODE-889', ['createLeakDetector'], { pool, alert: async (o) => alerts.push(o), audit: async (o) => audits.push(o), logger: { error: () => {} } });
    return { d: m.createLeakDetector(pool, { intervalMs: 3600_000 }), pool, alerts, audits, rolled, released, setDown: (v) => { rollbackDown = v; } }; };
  const realNow = Date.now; let now = 1_000_000; Date.now = () => now;
  try {
    const a = mk();
    a.pool.leased.set('fresh', { since: now - 1000, stack: 'S0' });
    ok((await a.d.sweep()).length === 0 && a.rolled.length === 0, '借出没超时：不动');
    now += 31_000;
    a.pool.leased.get('fresh').since = now - 1000;   // 没泄漏的连接：借出时间跟着走
    a.pool.leased.set('leaky', { since: now - 31_000, stack: 'S1' });
    const found = await a.d.sweep();
    ok(found.length === 1 && a.rolled.join() === 'leaky' && a.released.join() === 'leaky' && a.pool.leased.has('fresh') && a.alerts[0].type === 'CONN_LEAK_RECOVERED' && a.alerts[0].stack === 'S1' && a.alerts[0].heldMs === 31_000 && a.audits[0].action === 'conn-force-release', '借出超 30s：先回滚、再强制回收，带借出时的调用栈告警 + 审计');
    a.d.stop();
    const b = mk(); b.setDown(true); b.pool.leased.set('dead', { since: now - 60_000, stack: 'S2' });
    const r = await b.d.sweep();
    ok(r[0].action === 'rollback-failed' && b.released.join() === 'dead' && b.pool.leased.size === 0, '回滚失败（连接已断）：照样回收');
    b.d.stop();
    const c = mk();
    for (let i = 0; i < 6; i++) c.pool.leased.set(`c${i}`, { since: now - 40_000, stack: `S${i}` });
    await c.d.sweep();
    ok(c.released.length === 6 && c.alerts.filter((x) => x.type === 'CONN_LEAK_RECOVERED').length === 6 && c.alerts.at(-1).type === 'CONN_LEAK_FREQUENT' && c.alerts.at(-1).lastHour === 6, '一小时回收超过 5 次：泄漏成风告警');
    c.d.stop();
  } finally { Date.now = realNow; }
});

H.done(15);
})();
