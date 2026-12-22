// g153 行为断言 A 段：NODE-788 ~ NODE-805（15 段）：14 张改动 + 1 张核对无误（NODE-790）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g153a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const crypto = require('node:crypto');
const perf = require('node:perf_hooks').performance;
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-788 防护门（修前末尾的 rateLimit.wrap 不存在、调完也没人接；限流维度声明把 value 写成字符串，NODE-731 的 rateLimit 调的是 d.value(req)；路由注册是顶层片段）', async () => {
  const chain = []; const router = { post: (p, ...mw) => chain.push({ p, mw }) };
  const rateLimit = (dims) => (req, res, next) => { chain.push({ rl: dims.map((d) => d.value(req)).join(':') }); next(); };
  const m = load('NODE-788', ['mountPayRoute', 'skipLimitIfInvalid'], { PaySchema: {}, idempotent: () => 'idem', rateLimit, validate: () => 'validate', payHandler: 'handler', isValid: (schema, body) => body?.ok === true });
  m.mountPayRoute(router);
  const { p, mw } = chain[0];
  ok(p === '/pay' && mw[0] === 'idem' && mw[2] === 'validate' && mw[3] === 'handler' && typeof mw[1] === 'function', '组合顺序：幂等 → 限流 → 校验 → handler');
  let nexted = 0;
  mw[1]({ ip: '1.1.1.1', user: { id: 'u1' }, body: { ok: true } }, mkRes(), () => { nexted++; });
  mw[1]({ ip: '1.1.1.1', user: { id: 'u1' }, body: { ok: false } }, mkRes(), () => { nexted++; });
  mw[1]({ ip: '1.1.1.1', body: { ok: false } }, mkRes(), () => { nexted++; });
  ok(chain.length === 2 && chain[1].rl === '1.1.1.1:u1:pay' && nexted === 3, '校验通过才过限流（维度 ip / user / api）；校验失败跳过限流、不消耗配额，照常往下走交给 validate');
});

await T('NODE-789 灰度贯穿（修前 ALS 注入那行是半截中间件——req / next 没定义；MQ 那行是顶层 await 片段，没有请求上下文时 getStore() 为空即崩；定时任务的标记继承没实现）', async () => {
  let store; const ctx = { getStore: () => store, run: (s, fn) => { const prev = store; store = s; try { return fn(); } finally { store = prev; } } };
  const uses = []; const alerts = []; const reqHooks = []; const resHooks = []; const inserted = [];
  const gateway = { use: (fn) => uses.push(fn) };
  const axios = { interceptors: { request: { use: (fn) => reqHooks.push(fn) }, response: { use: (a, b) => resHooks.push({ a, b }) } } };
  const m = load('NODE-789', ['installGrayPropagation', 'publishWithGray', 'captureGray', 'runWithGray'], { ctx, axios, computeGrayBucket: (u) => (u.vip ? 'canary' : 'stable'), alert: (o) => alerts.push(o) });
  m.installGrayPropagation(gateway, { axios });
  ok(uses.length === 2 && reqHooks.length === 1 && resHooks.length === 1, '网关两条中间件、出站请求 / 响应拦截器都挂上');
  const req = { user: { vip: true }, headers: { 'x-gray-bucket': 'hacker' } };
  uses[0](req, null, () => {});
  ok(req.headers['x-gray-bucket'] === 'canary', '客户端传的值不信任：网关按用户重写');
  let seen;
  uses[1](req, null, () => { seen = ctx.getStore(); });
  ok(seen?.gray === 'canary' && ctx.getStore() === undefined, 'ALS 里是重写后的桶；出了回调上下文就没了');
  const cfg = { headers: {} };
  await ctx.run({ gray: 'canary' }, () => reqHooks[0](cfg));
  const cfg2 = { headers: {} }; await reqHooks[0](cfg2);
  ok(cfg.headers['x-gray-bucket'] === 'canary' && !('x-gray-bucket' in cfg2.headers), '出站请求透传灰度头；没有标记就不乱加');
  const bad = (err) => { try { resHooks[0].b(err); } catch { return 'threw'; } return 'returned'; };
  await ctx.run({ gray: 'canary' }, () => bad(Object.assign(new Error('x'), { config: { url: '/a', headers: {} } })));
  const r1 = bad(Object.assign(new Error('x'), { config: { url: '/b', headers: {} } }));
  const r2 = await ctx.run({ gray: 'canary' }, () => bad(Object.assign(new Error('x'), { config: { url: '/c', headers: { 'x-gray-bucket': 'canary' } } })));
  ok(alerts.length === 1 && alerts[0].type === 'GRAY_CHAIN_BROKEN' && alerts[0].url === '/a' && r1 === 'threw' && r2 === 'threw', '链断哨兵：上下文有标记、出站没带才告警；其余情况错误照抛');
  const tx = { insertOutbox: async (...a) => { inserted.push(a); } };
  await m.publishWithGray(tx, 'topic', { a: 1 });
  await ctx.run({ gray: 'canary' }, () => m.publishWithGray(tx, 't2', {}));
  ok(inserted.length === 2 && inserted[0][2].headers['x-gray-bucket'] === undefined && inserted[1][2].headers['x-gray-bucket'] === 'canary', 'MQ：outbox 带灰度头；请求上下文外发消息不崩');
  const snap = await ctx.run({ gray: 'canary' }, () => m.captureGray());
  let ran;
  await m.runWithGray(snap, () => { ran = ctx.getStore().gray; });
  ok(snap.gray === 'canary' && ran === 'canary' && ctx.getStore() === undefined, '定时任务：发起时固化标记，执行时重建上下文');
});

await T('NODE-790 监控聚合（核对无误）', async () => {
  const calls = [];
  const metrics = { sum: async (...a) => { calls.push(['sum', ...a]); return 120; }, percentile: async (...a) => { calls.push(['p', ...a]); return 42; }, rate: async (...a) => { calls.push(['rate', ...a]); return 0.01; } };
  const m = load('NODE-790', ['oncallDashboard'], { metrics, poolStatsAll: async (ids) => `pools:${ids}`, queueDepthsAll: async () => 'queues', alertsStore: { query: async (q) => `alerts:${q.state}:${q.unclaimed}` }, dynamicBaseline: async (mt, t) => ({ at: t, qps: 100 }), now: () => 7, diffVsBaseline: (cur, base) => `diff:${cur.qps}/${base.qps}`, detailUrl: (metric) => `/detail/${metric}` });
  const r = await m.oncallDashboard('i1');
  ok(r.qps === 120 && r.latencyP99 === 42 && r.errorRate === 0.01 && r.pools === 'pools:i1' && r.queues === 'queues' && r.alerts === 'alerts:FIRING:true' && r.anomalies === 'diff:120/100', '多源并行聚合、对比基线、活跃告警');
  ok(calls.map((c) => c[0]).join() === 'sum,p,rate' && calls[0][2].window === '1m' && calls[1][2].p === 99 && calls[2][2].window === '5m' && r.drill('qps') === '/detail/qps', '指标窗口口径、下钻链接');
});

await T('NODE-791 签名 URL（修前 verify 里用了 signUrl 才有的 once——一验就 ReferenceError；key 在路径里却去 req.query 取；一次性的随机数没进 URL，签名永远对不上；timingSafeEqual 长度不等抛 RangeError；续签路由是顶层片段）', async () => {
  const hmac = (secret, s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16);
  const used = new Set();
  const m = load('NODE-791', ['signUrl', 'verifySignedUrl', 'mountRenewRoute'], { require: realReq, SECRET: 's', hmac, usedSet: { has: (k) => used.has(k) }, markUsed: (k, once) => { if (once) used.add(k); }, auth: () => 'auth', logger: { info: () => {} }, assertCanRenew: async () => {} });
  ok(await H.throws(() => m.signUrl({ key: 'k', userId: 1, op: 'DELETE' })) === 'BAD_OP', '操作类型只认 GET / PUT');
  const s1 = m.signUrl({ key: 'a b.pdf', userId: 1, op: 'GET', ttl: 60_000 });
  const q = Object.fromEntries(new URL('http://x' + s1.url).searchParams);
  ok(/\/files\/a%20b\.pdf\?/.test(s1.url) && !('n' in q) && m.verifySignedUrl({ params: { key: 'a b.pdf' }, query: q, user: { id: '1' } }).key === 'a b.pdf', '普通 URL：key 在路径里，签名能验过，用户 ID 字符串 / 数字都认');
  ok(await H.throws(() => m.verifySignedUrl({ params: { key: 'a b.pdf' }, query: { ...q, s: 'x' }, user: { id: 1 } })) === 'URL_FORGED' && await H.throws(() => m.verifySignedUrl({ params: { key: 'a b.pdf' }, query: { ...q, e: String(Date.now() - 1) }, user: { id: 1 } })) === 'URL_EXPIRED', '伪造签名、过期：各自报错，不抛 RangeError');
  ok(await H.throws(() => m.verifySignedUrl({ params: { key: 'a b.pdf' }, query: q, user: { id: 2 } })) === 'USER_MISMATCH' && used.size === 0, '换用户不可用；验不过不消耗一次性标记');
  const s2 = m.signUrl({ key: 'k2', userId: 1, op: 'PUT', ttl: 60_000, once: true });
  const q2 = Object.fromEntries(new URL('http://x' + s2.url).searchParams);
  const req2 = { params: { key: 'k2' }, query: q2, user: { id: 1 } };
  ok(!!q2.n && m.verifySignedUrl(req2).op === 'PUT' && used.size === 1 && await H.throws(() => m.verifySignedUrl(req2)) === 'URL_REPLAYED', '一次性 URL：随机数进签名也进 URL，第二次用拒绝');
  ok(await H.throws(() => m.verifySignedUrl({ params: {}, query: {} })) === 'URL_INVALID', '缺参数：URL_INVALID');
  const app = expressApp(); m.mountRenewRoute(app);
  const route = app.routes.post[0]; const res = mkRes(); res.json = (o) => { res.body = o; };
  await route.stack.at(-1)({ user: { id: 7 }, body: { key: 'k9', op: 'GET' } }, res);
  ok(route.p === '/files/renew' && route.stack[0] === 'auth' && new URL('http://x' + res.body.url).searchParams.get('u') === '7' && res.headers['Cache-Control'] === 'no-store', '续签：挂在鉴权后面，userId 以登录态为准，响应不进缓存');
});

await T('NODE-792 风控管道（修前路由与消费者是顶层片段；请求体没有 events 即崩；题面的评分结果缓存没有实现）', async () => {
  const pubs = []; const persisted = []; const cache = new Map();
  const app = expressApp(); const consumer = new EventEmitter();
  const m = load('NODE-792', ['installRiskIngest'], { bulkLimit: () => 'bulk', COLLECT_SCHEMA: { click: 1, pay: 1 }, dedupBySidSeq: (s) => s.filter((x, i) => s.findIndex((y) => y.sid === x.sid) === i), cleanSignals: (s) => s.map((x) => ({ ...x, phone: '***' })), mq: { publish: async (...a) => { pubs.push(a); } }, batch: (x) => x, verdictCache: { get: async (k) => cache.get(k)?.v ?? null, set: async (k, v, o) => cache.set(k, { v, ttl: o.ttl }) }, syncRules: (s) => ({ n: s.length }), modelScore: async () => { throw new Error('down'); }, fallbackScores: (b) => b.map((x) => ({ uid: x.uid, s: 0 })), persistScores: async (s) => { persisted.push(s); } });
  m.installRiskIngest(app, consumer);
  const h = app.routes.post[0];
  ok(h.p === '/risk/signals' && h.stack[0] === 'bulk', '路由挂了批量上限中间件');
  const mk = async (req) => { const res = mkRes(); res.json = (o) => { res.body = o; }; await h.stack[1](req, res); return res.body; };
  let r = await mk({ user: { id: 'u1' }, body: { events: [{ type: 'click', sid: 'a' }, { type: 'click', sid: 'a' }, { type: 'evil' }] } });
  ok(pubs[0][0] === 'risk.signals' && pubs[0][1].length === 1 && pubs[0][1][0].phone === '***' && r.verdict.n === 1 && r.rejected === 1, '白名单外的信号不处理（计入 rejected）、批量去重、脱敏后才发管道');
  r = await mk({ user: { id: 'u1' }, body: { events: [{ type: 'click', sid: 'b' }, { type: 'pay', sid: 'c' }] } });
  ok(r.verdict.n === 1 && cache.get('u1').ttl === 60, '同用户短 TTL 内重复请求：直接用上次的评分结果');
  const r2 = await mk({ user: { id: 'u2' }, body: {} });
  ok(r2.verdict.n === 0 && pubs.length === 3, '没有 events 的请求体不崩，照常发管道');
  consumer.emit('risk.signals', [{ uid: 'u1' }]); await H.tick();
  ok(persisted[0][0].uid === 'u1' && persisted[0][0].s === 0, '模型挂了：规则兜底出的分数照样落库');
});

await T('NODE-793 兼容自检（修前末尾是顶层 await 片段；抽不到行时漂移率是 NaN）', async () => {
  const alerts = []; const fixed = []; const calls = [];
  let sample = [];
  const db = { sampleRows: async (t, rate) => { calls.push(['sample', rate]); return sample; } };
  const m = load('NODE-793', ['dualWriteDriftCheck', 'compatSelfCheck'], { db, transform: (n) => n, alert: async (o) => { alerts.push(o); }, pauseContractPhase: async (t) => { calls.push(['pause', t]); }, scheduleAutoFix: async (d) => { fixed.push(d); }, classifyDrift: () => ['cause'], oldVersionReadWrite: async (r) => { calls.push(['oldRead', r.length]); } });
  sample = [{ oldField: 1, newField: 1 }, { oldField: 2, newField: 2 }];
  ok((await m.dualWriteDriftCheck('t')).drifted === false && alerts.length === 0, '一致：不告警');
  sample = [{ oldField: 1, newField: 1 }, { oldField: 2, newField: 3, fixable: true }];
  const r = await m.dualWriteDriftCheck('t', { tolerance: 0.1 });
  ok(r.drifted === true && r.rate === 0.5 && r.causes.join() === 'cause' && alerts[0].rate === 0.5 && alerts[0].samples.length === 1 && calls.some((c) => c[0] === 'pause' && c[1] === 't') && fixed.length === 1 && fixed[0][0].oldField === 2, '漂移率超阈值：告警、暂停 contract、可修的进补偿任务、归因');
  sample = [];
  ok((await m.dualWriteDriftCheck('t')).rate === 0, '没抽到行：漂移率是 0，不是 NaN');
  sample = [{ oldField: 1, newField: 1 }];
  const r2 = await m.compatSelfCheck('t', { sampleRate: 0.5 });
  ok(r2.drifted === false && calls.at(-2)[0] === 'sample' && calls.at(-2)[1] === 0.5 && calls.at(-1)[0] === 'oldRead' && calls.at(-1)[1] === 1, '自检入口：漂移检测后拿抽样行让旧版本真读一遍');
});

await T('NODE-794 日志采样（修前没有构造器：baseRate 是 undefined，Math.random() > undefined 恒假，正常日志一条都采样不掉；aggregator 也没建；题面的采样率上报没有落点）', async () => {
  const logged = []; let busy = false; const realRandom = Math.random;
  const m = load('NODE-794', ['SampledLogger'], { overloaded: () => busy, logger: { info: (o, msg) => { logged.push([o, msg]); } } });
  const sl = new m.SampledLogger({ baseRate: 0.5, dynamicRate: 0.01 });
  ok(sl.baseRate === 0.5 && sl.currentRate({ msg: 'x' }) === 0.5 && sl.currentRate({ error: true }) === 1 && sl.currentRate({ slow: true }) === 1 && sl.currentRate({ always: true }) === 1, '分层采样：正常按基础采样率，错误 / 慢请求 / 关键路径全量');
  busy = true;
  ok(sl.currentRate({ msg: 'x' }) === 0.01 && sl.currentRate({ always: true }) === 1, '过载：降采样，关键路径不受影响');
  busy = false;
  try {
    Math.random = () => 0.2; sl.write({ msg: 'a', fingerprint: 'fp' });
    Math.random = () => 0.9; sl.write({ msg: 'b', fingerprint: 'fp' });
    Math.random = () => 0.9; sl.write({ msg: 'c', fingerprint: 'fp' });
    Math.random = () => 0.9; sl.write({ msg: 'e', fingerprint: 'e', error: true });
    Math.random = () => 0.9; sl.write({ msg: 'z', fingerprint: 'z', slow: true });
    ok(logged.map((l) => l[0].msg).join() === 'a,e,z' && logged[0][0].sampleRate === 0.5 && logged[1][0].sampleRate === 1 && logged[2][0].sampleRate === 1, '抽中的落盘并带上采样率；错误 / 慢请求不被采样掉');
    sl.flushAggregates();
    ok(logged.length === 4 && logged[3][1] === 'AGGREGATED' && logged[3][0].count === 2 && logged[3][0].fingerprint === 'fp', '没抽中的同类聚合成一条摘要');
    sl.flushAggregates();
    ok(logged.length === 4, '出过摘要的清掉，不会重复出');
  } finally { Math.random = realRandom; }
});

await T('NODE-795 超时编排（修前叶子节点 node.children 是 undefined——一跑就崩；remaining / hasStealable / stealBudget / sum 都没定义；预算只算不用，从不真正超时；回收只有一行空循环）', async () => {
  const m = load('NODE-795', ['TimeoutTree', 'BudgetExhausted'], { performance: perf });
  const leaf = (key, ms, weight, extra = {}) => ({ key, weight, ...extra, call: async (node, results, { signal }) => { await sleep(ms); if (signal.aborted) throw new Error(`aborted:${key}`); return key; } });
  const t = new m.TimeoutTree();
  const r = await t.run({ children: [leaf('a', 5, 3), leaf('b', 5, 1)] }, 400);
  ok(r.join() === 'a,b' && t.log[0].alloc === 300 && t.log[1].alloc === 100, '叶子能跑；预算按权重 3:1 分，留下分配日志');
  const t2 = new m.TimeoutTree();
  const r2 = await t2.run({ children: [leaf('fast', 10, 1), leaf('slow', 70, 1)] }, 120);
  ok(r2.join() === 'fast,slow' && t2.log[1].alloc === 60 && t2.log[1].used >= 65, '快子节点省下的预算给后序：slow 自己那份只有 60ms，靠回收来的时间跑完了 70ms');
  const e1 = await H.throws(() => new m.TimeoutTree().run({ children: [leaf('hang', 200, 1)] }, 40));
  ok(e1 === 'BUDGET_EXHAUSTED: hang', '到点不等：超时的子调用以 BudgetExhausted 失败');
  const t4 = new m.TimeoutTree();
  await t4.run({ children: [leaf('must', 30, 1, { criticality: 'must', min: 80 }), leaf('may', 5, 3)] }, 100);
  ok(t4.log[0].alloc === 80 && t4.log[1].alloc === 20, 'must 的份额不够下限：从 may 那里抢');
  const e2 = await H.throws(() => new m.TimeoutTree().run({ children: [leaf('must', 5, 1, { criticality: 'must', min: 80 })] }, 50));
  ok(e2 === 'BUDGET_EXHAUSTED: must', '抢无可抢：直接报预算耗尽');
  const t5 = new m.TimeoutTree();
  const r5 = await t5.run({ children: [leaf('x', 5, 1)], call: (node, results, { budget }) => `parent(${results})@${Math.round(budget)}` }, 100);
  ok(/^parent\(x\)@(\d+)$/.test(r5) && 100 - Number(/^parent\(x\)@(\d+)$/.exec(r5)[1]) >= 4 && t5.log.length === 1, '父节点自己的调用吃剩余预算（子节点用掉的不再给），拿到子节点结果');
});

await T('NODE-796 限速导出（修前把 pg 的查询结果当数组用——batch.length 恒为 undefined，导出只写了表头就结束；写响应不等背压；从不 res.end；saveCursor 没 await）', async () => {
  const saves = []; const done = []; const prog = []; let queries = 0;
  let all = Array.from({ length: 1201 }, (_, i) => ({ id: i + 1, ts: 1000 + i }));
  let resume = { ts: 1000 + 499, id: 500 }; let ended = 0;
  const db = { query: async (sql, params) => { queries++; return { rows: all.filter((x) => x.ts > params[0] || (x.ts === params[0] && x.id > params[1])).slice(0, 500) }; } };
  const m = load('NODE-796', ['exportStream'], { db, getCursor: async () => resume, saveCursor: async (id, c) => { saves.push(c); resume = c; }, clearCursor: async () => { resume = null; }, toCsv: (r) => `${r.id},x,${r.ts}\r\n`, sleep: async () => {}, progress: (id, n) => { prog.push(n); }, notifyDone: async (id) => { done.push(id); } });
  const mk = () => { const r = new EventEmitter(); r.written = []; r.headers = {}; r.setHeader = (k, v) => { r.headers[k] = v; }; r.write = (c) => { r.written.push(c); return true; }; r.end = () => { ended++; }; r.destroyed = false; return r; };
  const res = mk();
  await m.exportStream(res, {}, 't1');
  ok(res.written.length === 702 && res.written[0] === 'id,name,ts\r\n' && res.written[1].startsWith('501,') && ended === 1 && resume === null && done.join() === 't1', '从断点续导：701 行数据加表头，导完结束响应、清断点、通知完成');
  ok(queries === 3 && saves.length === 2 && saves.at(-1).id === 1201 && prog.join() === '500,701', '双键游标分批：每批 500，整批写完才推进游标（500 + 201 行）');
  resume = null; all = all.slice(0, 600);
  const res2 = mk(); let full = true;
  res2.write = (c) => { res2.written.push(c); return !full; };
  const p2 = m.exportStream(res2, {}, 't2');
  await H.tick();
  const stuckAt = res2.written.length;
  full = false; res2.emit('drain');
  await p2;
  ok(stuckAt === 2 && res2.written.length === 601, '写缓冲满了就等 drain：等的时候不再往下写，腾出来接着写');
  resume = null; const res3 = mk(); queries = 0;
  res3.write = (c) => { res3.written.push(c); return false; };
  const p3 = m.exportStream(res3, {}, 't3'); await H.tick();
  res3.destroyed = true; res3.emit('close');
  await p3;
  ok(res3.written.length === 2 && done.length === 2 && queries === 1 && saves.at(-1).id === 0, '等待背压时客户端断开：停止导出，游标停在上一批，不算完成');
  const res4 = mk(); res4.destroyed = true; queries = 0; saves.length = 0;
  await m.exportStream(res4, {}, 't4');
  ok(res4.written.length === 0 && queries === 0 && saves.length === 1 && saves[0].id === 0, '进来时客户端已经断了：存上游标就走，不写不查');
});

await T('NODE-797 一键诊断（修前路由是顶层片段；四项里只有 heapdump 有兜底；收集没有总超时；上传 / 审计没等，上传抛错就是没人接的 rejection）', async () => {
  const mkStubs = (uploadDiag) => {
    const calls = []; const audits = []; const uploads = []; const readySeen = []; const state = { ready: true };
    const stubs = { state, internalOnly: 'internal', singleFlight5m: 'sf', uploadDiag, audit: async (o) => { audits.push(o); },
      heapdumpAsync: async () => { calls.push('heap'); return 'heap'; }, cpuProfile: async (ms) => { calls.push(`cpu:${ms}`); readySeen.push(state.ready); return 'cpu'; }, runtimeSnapshot: async () => 'rt', ringBuffer: { last: (n) => { calls.push(`last:${n}`); return 'errs'; } },
      withTimeout: (p, ms, code) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(code)), ms))]) };
    return { stubs, calls, audits, uploads, readySeen, state };
  };
  const up = mkStubs(async (o) => { s.uploads.push(o); return 'https://signed'; }); const s = up;
  const m = load('NODE-797', ['registerDiagRoute'], up.stubs);
  const app = expressApp(); m.registerDiagRoute(app);
  const route = app.routes.post[0];
  ok(route.p === '/internal/diag' && route.stack[0] === 'internal' && route.stack[1] === 'sf', '挂在内部中间件与单飞之后');
  const run = async (h) => { const res = mkRes(); res.json = (o) => { res.body = o; }; await h({ user: { id: 'ops' } }, res); return res; };
  let res = await run(route.stack[2]);
  ok(up.uploads[0].heap === 'heap' && up.uploads[0].cpu === 'cpu' && up.uploads[0].runtime === 'rt' && up.uploads[0].errors === 'errs' && res.body.url === 'https://signed' && up.audits[0].by === 'ops' && up.state.ready === true, '四件套收集后上传，返回签名直链并审计，流量恢复');
  ok(up.readySeen.length === 1 && up.readySeen[0] === false, '收集期间 readiness 是关的（摘流执行）');
  const bad = mkStubs(async (o) => { bad.uploads.push(o); return 'https://signed'; });
  bad.stubs.heapdumpAsync = async () => { throw new Error('heap boom'); }; bad.stubs.cpuProfile = async () => { throw new Error('cpu boom'); }; bad.stubs.ringBuffer = { last: () => { throw new Error('ring boom'); } };
  const m2 = load('NODE-797', ['registerDiagRoute'], bad.stubs);
  const app2 = expressApp(); m2.registerDiagRoute(app2);
  res = await run(app2.routes.post[0].stack[2]);
  ok(res.body.url === 'https://signed' && bad.uploads[0].heap.err === 'heap boom' && bad.uploads[0].cpu.err === 'cpu boom' && bad.uploads[0].errors.err === 'ring boom', '单项失败只影响自己：其余照收，照样出报告');
  const boom = mkStubs(async () => { throw new Error('oss down'); });
  const m3 = load('NODE-797', ['registerDiagRoute'], boom.stubs);
  const app3 = expressApp(); m3.registerDiagRoute(app3);
  res = await run(app3.routes.post[0].stack[2]);
  ok(res.code === 500 && res.body.code === 'DIAG_FAILED' && res.body.message === 'oss down' && boom.state.ready === true, '上传失败：回 500，流量照常恢复');
});

await T('NODE-798 发布哨兵（修前 onRollbackDone 里用了 evaluate 内部的 stable——一调就 ReferenceError；平滑的是判定字符串 OK/FAIL 而不是指标；注释写了绝对下限，代码没有）', async () => {
  const audits = []; const rec = [];
  const rollingWindow = () => { const buf = []; return { push: (s) => { if (buf.length === 3) buf.shift(); buf.push(s); }, average: () => Object.fromEntries(['errorRate', 'p99', 'cpu'].map((k) => [k, buf.reduce((s, x) => s + x[k], 0) / buf.length])) }; };
  let c = {}; let s = {};
  const m = load('NODE-798', ['canarySentinel'], { rollingWindow, metrics: { slice: async (q) => (q.version === 'v2' ? c : s) }, audit: async (o) => { audits.push(o); }, waitForMetricRecovery: async (target, ms) => { rec.push([target.version, ms]); return true; } });
  const sent = m.canarySentinel({ id: 'r1', version: 'v2', stableVersion: 'v1' });
  c = { samples: 50, errorRate: 0.9, p99: 900, cpu: 0.9 }; s = { samples: 900, errorRate: 0.01, p99: 100, cpu: 0.4 };
  ok((await sent.evaluate()).verdict === 'INSUFFICIENT', '样本不足：不判定');
  c = { samples: 300, errorRate: 0.011, p99: 105, cpu: 0.41 };
  let r = await sent.evaluate();
  ok(r.verdicts.errorRate === 'OK' && r.verdicts.latencyP99 === 'OK' && r.verdicts.cpu === 'OK', '差距在倍数和绝对下限之内：算正常（0.011 只比 0.01 多 0.001，不算）');
  c = { samples: 300, errorRate: 0.03, p99: 200, cpu: 0.9 };
  r = await sent.evaluate();
  ok(r.action === 'ROLLBACK_SUGGESTED' && r.fails.map((f) => f[0]).join() === 'errorRate,latencyP99,cpu' && audits.at(-1).release === 'r1' && Math.abs(audits.at(-1).canary.errorRate - 0.0205) < 1e-12, '三项都超：建议回滚；判定用的是滑动窗平滑后的指标，并留审计');
  c = { samples: 300, errorRate: 0.012, p99: 100, cpu: 0.4 };
  await sent.evaluate(); await sent.evaluate();
  r = await sent.evaluate();
  ok(r.verdicts.latencyP99 === 'OK' && r.verdicts.cpu === 'OK', '新样本把坏样本稀释掉：判定回来');
  ok((await sent.onRollbackDone()) === true && rec[0].join() === 'v1,600000', '回滚后的恢复检测：盯的是 stable 版本，不再引用作用域外的变量');
});

await T('NODE-799 故障注入（修前 scheduleCleanup 没定义、清理不会真发生；emergencyStop 只清 Map 不清定时器——之后同目标的新注入会被旧定时器误删；timeout 注入 resolve 成 undefined；verify 里的 cfg 没定义；用法是顶层片段）', async () => {
  const checked = [];
  const m = load('NODE-799', ['FaultInjector', 'demoInject'], { sleep, metrics: { check: async (o) => { checked.push(o); return true; } } });
  const inj = new m.FaultInjector();
  const call = async () => 'ok';
  ok((await inj.wrap(call, 'db')) === 'ok' && (await inj.verify()).noop === true, '没注入：原样调用');
  inj.inject({ target: 'db', type: 'error', windowMs: 10_000 });
  ok(await H.throws(() => inj.wrap(call, 'db')) === 'INJECTED', '错误注入');
  inj.inject({ target: 'db', type: 'latency', value: 20, windowMs: 10_000, observe: { metric: 'p99' } });
  const t0 = Date.now();
  ok((await inj.wrap(call, 'db')) === 'ok' && Date.now() - t0 >= 15 && (await inj.verify())[0] === true && checked[0].metric === 'p99', '延迟注入：等够时间再调；verify 查的是当前注入声明的观察指标');
  inj.inject({ target: 'db', type: 'reject', windowMs: 10_000 });
  ok(await H.throws(() => inj.wrap(call, 'db')) === 'CONN_REFUSED', '连接拒绝注入');
  inj.inject({ target: 'db', type: 'timeout', windowMs: 10_000 });
  const late = []; let settled = false;
  inj.wrap(() => sleep(15).then(() => { late.push('resolved'); throw new Error('late boom'); }), 'db').then(() => { settled = true; }, () => { settled = true; });
  await sleep(40);
  ok(settled === false && late.join() === 'resolved', '超时注入：不给结果（不是 resolve 成 undefined），迟到的结果也不会变成未处理 rejection');
  inj.emergencyStop();
  ok((await inj.wrap(call, 'db')) === 'ok', '紧急停止：一键清除');
  inj.inject({ target: 'db', type: 'error', windowMs: 20 });
  inj.inject({ target: 'db', type: 'error', windowMs: 10_000 });
  await sleep(40);
  ok(await H.throws(() => inj.wrap(call, 'db')) === 'INJECTED', '旧注入的清理定时器不会误删同目标的新注入');
  inj.inject({ target: 'db', type: 'error', windowMs: 60, pct: 0, when: () => false });
  ok((await inj.wrap(call, 'db')) === 'ok' && (await inj.wrap(call, 'other')) === 'ok', '百分比 0% / when 不命中 / 没注入的目标：原样调用');
  inj.inject({ target: 'db', type: 'error', windowMs: 15 });
  await sleep(40);
  ok((await inj.wrap(call, 'db')) === 'ok' && inj.active.size === 0, '窗口结束自动清理，恢复现场');
  m.demoInject({ inject: (...a) => checked.push(['demo', a[0].target]) });
  ok(checked.at(-1).join() === 'demo,db', '用法示例包成函数');
});

await T('NODE-801 协议转换层（修前 grpc 没 import；映射表只有 9 个 status，题面要求 16 个全覆盖；一元调用挂 on(data)——grpc-js 的 call 对象不派发这些事件，promise 永远不落地）', async () => {
  const status = { OK: 0, CANCELLED: 1, UNKNOWN: 2, INVALID_ARGUMENT: 3, DEADLINE_EXCEEDED: 4, NOT_FOUND: 5, ALREADY_EXISTS: 6, PERMISSION_DENIED: 7, RESOURCE_EXHAUSTED: 8, FAILED_PRECONDITION: 9, ABORTED: 10, OUT_OF_RANGE: 11, UNIMPLEMENTED: 12, INTERNAL: 13, UNAVAILABLE: 14, DATA_LOSS: 15, UNAUTHENTICATED: 16 };
  class AppError extends Error { constructor(code, detail, extra) { super(code); this.code = code; this.detail = detail; Object.assign(this, extra); } }
  const calls = []; let reply = { id: 1 }; let err = null;
  const client = { getUser: (msg, opts, cb) => { calls.push([msg, opts]); setImmediate(() => (err ? cb(err) : cb(null, reply))); return { on() { throw new Error('call 对象不该被挂事件'); } }; } };
  const m = load('NODE-801', ['restToGrpc', 'GRPC_TO_HTTP'], { require: (n) => (n === '@grpc/grpc-js' ? { status } : realReq(n)), client, mapFields: (x, map) => (map ? { mapped: x } : x), remaining: () => 250, AppError });
  const route = { method: 'getUser', reqMap: { a: 'b' }, resMap: { c: 'd' } };
  const out = await m.restToGrpc(route, { body: { x: 1 } });
  ok(JSON.stringify(out) === '{"mapped":{"id":1}}' && calls[0][0].mapped.x === 1 && calls[0][1].deadline > Date.now() && calls[0][1].deadline - Date.now() <= 250, '请求 / 响应都过映射表；deadline 用上游剩余预算');
  const failWith = async (code) => { err = { code, details: 'd' }; try { await m.restToGrpc(route, { body: {} }); } catch (x) { return x; } return null; };
  const e1 = await failWith(status.UNAVAILABLE);
  ok(e1?.code === 'RPC-14' && e1.http === 503 && e1.retryable === true && e1.detail === 'd', 'UNAVAILABLE → 503，可重试');
  const e2 = await failWith(status.UNAUTHENTICATED);
  ok(e2?.http === 401 && e2.retryable === false, 'UNAUTHENTICATED → 401，不可重试');
  ok(Object.keys(status).length === 17 && Object.keys(m.GRPC_TO_HTTP).length === 17 && m.GRPC_TO_HTTP[status.ABORTED] === 409 && m.GRPC_TO_HTTP[status.UNIMPLEMENTED] === 501 && m.GRPC_TO_HTTP[status.CANCELLED] === 499 && m.GRPC_TO_HTTP[status.DATA_LOSS] === 500 && m.GRPC_TO_HTTP[status.OUT_OF_RANGE] === 400, '16 个错误 status 全覆盖');
});

await T('NODE-804 裁剪引擎（修前末尾 profiles 声明是裸对象字面量——语法错；编译结果从不写进缓存；telemetry 读的 out.droppedPct 不存在；认不出的端没有兜底）', async () => {
  const alerts = []; const tel = [];
  const m = load('NODE-804', ['createTrimmer'], { PROTECTED: ['id'], alert: (o) => { alerts.push(o); }, telemetry: { push: (o) => { tel.push(o); } } });
  const trim = m.createTrimmer({ 'app-ios:3.2': { fields: { id: true, title: true, price: true, cover: true, desc: false } }, 'app-ios': { fields: { id: true, title: true, '*': false } }, pc: { fields: { '*': true } } });
  const item = { id: 7, title: 'T', price: 1, cover: 'c.jpg', desc: 'long text', extra: 1, seller: { id: 2, name: 'S', secret: 'x' } };
  const out = trim(item, 'app-ios:3.2');
  ok(out.desc === undefined && out.id === 7 && out.extra === 1 && out.seller.secret === 'x', '按声明裁：desc 裁掉，其余（含没声明的）保留');
  const out2 = trim(item, 'app-ios');
  ok(JSON.stringify(out2) === '{"id":7,"title":"T"}', '认不出的精确版本退到端类型；\'*\': false 是白名单模式');
  const out3 = trim(item, 'android:9');
  ok(JSON.stringify(out3) === '{"id":7}' && alerts.length === 0, '完全认不出的端：只留必留字段（fail-closed）');
  const list = trim([item, { title: 'no id' }], 'pc');
  ok(Array.isArray(list) && list[1].title === 'no id' && alerts.length === 1 && alerts[0].type === 'TRIM_LOST_SEMANTIC' && alerts[0].profile === 'pc', '列表项逐个裁；必留字段丢了：哨兵告警');
  const trim2 = m.createTrimmer({ n: { fields: { id: true, seller: { children: { name: true, '*': false } }, '*': false } } });
  ok(JSON.stringify(trim2(item, 'n')) === '{"id":7,"seller":{"name":"S"}}', '深层裁剪：嵌套对象按 children 规则下钻');
  ok(tel.length === 5 && tel[0].droppedPct === 1 / 7 && Math.abs(tel[2].droppedPct - 6 / 7) < 1e-12, '裁剪率统计按访问到的字段算');
});

await T('NODE-805 缓存键（修前 CI 用例里 test / assert 没 import；碰撞评估里的 collisionProb 没定义，且 1e12 个键配 96 bit 的真实碰撞概率约 6e-6，并不小于 1e-9；k=v|k=v 拼接遇到带 | 的值会串键）', async () => {
  const tests = []; let dims = ['url', 'gray', 'locale'];
  const m = load('NODE-805', ['pageCacheKey', 'KEY_DIMS', 'collisionProb'], { require: (n) => (n === 'node:test' ? { __esModule: true, default: (name, fn) => { tests.push([name, fn]); } } : n === 'node:assert/strict' ? { __esModule: true, default: (c, msg) => { if (!c) throw new Error(msg); } } : realReq(n)), sha256: (s) => crypto.createHash('sha256').update(s).digest('hex'), collectResponseDims: () => dims });
  const k1 = m.pageCacheKey({ url: '/home', user: { tier: 'vip' } });
  const k2 = m.pageCacheKey({ url: '/home', profile: 'default', grayBucket: 'stable', locale: 'zh', user: { tier: 'vip' } });
  ok(k1 === k2 && k1.length === 24 && m.pageCacheKey({ url: '/home' }) !== k1, '维度取默认值与显式给默认值是同一个键；换任何一个维度键就变');
  ok(m.pageCacheKey({ url: '/p', locale: 'zh|url=/q' }) !== m.pageCacheKey({ url: '/q|url=/p', locale: 'zh' }), '值里带 | 和维度名也不会串键');
  ok(Math.abs(m.collisionProb(1e10, 96) - 6.31e-10) < 1e-11 && m.collisionProb(1e10, 96) < 1e-9 && m.collisionProb(1e12, 96) > 1e-9, '生日界：100 亿个键配 96 bit 约 6.3e-10（原稿写的 1e12 个键是 6e-6，不成立）');
  ok(tests.length === 1 && tests[0][0] === '缓存键维度完整性' && tests[0][1]() === undefined, 'CI 用例：响应依赖的维度都在键里，通过');
  dims = ['url', 'acceptLanguage'];
  ok(await H.throws(() => tests[0][1]()) === '缓存键漏维度 acceptLanguage', '漏维度：CI 报错');
});

H.done(15);
})();
