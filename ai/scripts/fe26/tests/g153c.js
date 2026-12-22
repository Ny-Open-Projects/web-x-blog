// g153 行为断言 C 段：NODE-823 ~ NODE-838（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g153c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const realReq = require;
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jsonRes = () => { const r = mkRes(); r.json = (o) => { r.body = o; }; return r; };
const tick = () => new Promise((r) => setImmediate(r));
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-823 组件级缓存（修前缓存是 Map 却按 set(key, data, { ttl }) 用——TTL 参数被忽略，永不过期；fresh.forEach 里的 cfg 是上一轮循环剩下的最后一个分区的配置，所有分区都按它写；res 不在作用域里；独立失效没有）', async () => {
  const renders = []; let clock = 1000; const realNow = Date.now; Date.now = () => clock;
  const m = load('NODE-823', ['assemblePage', 'invalidateZone', 'zoneCache'], { hash: (a) => JSON.stringify(a), renderZone: async (zone, o) => { renders.push([zone, o.signal instanceof AbortSignal]); return `${zone}-data`; }, deadline: () => null });
  try {
    let res = mkRes();
    let out = await m.assemblePage({ params: { id: 1 }, grayBucket: 'b1' }, res);
    ok(Object.keys(out).join() === 'hot,goods,recommend' && res.headers['X-Cache'] === 'hot=MISS, goods=MISS, recommend=MISS', '首次：三个分区都渲染，HIT/MISS 汇总');
    res = mkRes(); out = await m.assemblePage({ params: { id: 1 }, grayBucket: 'b1' }, res);
    ok(renders.length === 3 && out.hot === 'hot-data' && res.headers['X-Cache'] === 'hot=HIT, goods=HIT, recommend=HIT', '第二次：全部命中，不再渲染');
    res = mkRes(); await m.assemblePage({ params: { id: 2 }, grayBucket: 'b1' }, res);
    ok(renders.length === 6 && m.zoneCache.size === 6, '参数变了是另一个键：全维度键');
    clock += 11_000;
    res = mkRes(); await m.assemblePage({ params: { id: 1 }, grayBucket: 'b1' }, res);
    ok(renders.length === 7 && renders.at(-1)[0] === 'hot' && res.headers['X-Cache'] === 'hot=MISS, goods=HIT, recommend=HIT', '分区独立 TTL：只有过期的 hot 重渲染');
    clock += 61_500;
    res = mkRes(); await m.assemblePage({ params: { id: 1 }, grayBucket: 'b1' }, res);
    ok(renders.slice(-2).map((x) => x[0]).sort().join() === 'hot,recommend' && res.headers['X-Cache'] === 'hot=MISS, goods=HIT, recommend=MISS', 'hot / recommend 到点重渲染，goods 仍命中（各自的 TTL）');
    m.invalidateZone('goods');
    res = mkRes(); await m.assemblePage({ params: { id: 1 }, grayBucket: 'b1' }, res);
    ok(renders.at(-1)[0] === 'goods' && res.headers['X-Cache'] === 'hot=HIT, goods=MISS, recommend=HIT', '独立失效：只清指定分区');
    ok(m.zoneCache.size === 5 && [...m.zoneCache.values()].filter((v) => v.exp <= clock).length === 2 && [...m.zoneCache.values()].some((v) => v.exp > clock && v.exp <= clock + 11_000), '缓存项带过期时间（含抖动）：id 2 的 hot / recommend 已过期，刚渲染的 hot 最多再活 11s');
  } finally { Date.now = realNow; }
});

await T('NODE-824 依赖健康（修前只看一跳直接依赖，评分点的「图传播」没实现；predictedImpact 名义上是一个数，实际是数组；依赖图为空时健康分是 NaN）', async () => {
  const m = load('NODE-824', ['dependencyHealth'], {});
  const graph = { api: ['order', 'user'], order: ['db', 'cache'], user: ['db'], db: [], cache: [], solo: ['db'], lonely: [] };
  const live = { db: { breaker: 'open', latencyDelta: 80, criticality: 'high' }, cache: { breaker: 'closed', latencyDelta: 0 } };
  const r = m.dependencyHealth(graph, live);
  const by = Object.fromEntries(r.cascade.map((c) => [c.svc, c]));
  ok(r.cascade.length === 4 && by.order.broken.join() === 'db' && by.api.broken.join() === 'db' && by.user.broken.join() === 'db' && by.solo.broken.join() === 'db', '下游熔断沿图往上传：直接依赖 db 的和隔着几跳的都进预警');
  ok(by.api.predictedImpact === 80 && by.order.predictedImpact === 80, '影响预测是一个数（毫秒）：根因的延迟增量');
  ok(r.singlePoints.map((s) => s.svc).join() === 'user,solo' && r.singlePoints[1].single === 'db' && r.singlePoints[1].risk === 'high' && r.drillSuggest.length === 2, '单点依赖 + 风险等级 + 演练建议');
  ok(Math.abs(r.health - 3 / 7) < 1e-12, '健康分 = 没被波及的服务占比（7 个里 3 个没事）');
  const empty = m.dependencyHealth({}, {});
  ok(empty.health === 1 && empty.cascade.length === 0 && empty.singlePoints.length === 0, '空图：健康分是 1，不是 NaN');
  const cyc = m.dependencyHealth({ a: ['b'], b: ['a', 'c'], c: [] }, { c: { breaker: 'open' } });
  ok(cyc.cascade.map((c) => c.svc).sort().join() === 'a,b' && cyc.cascade.every((c) => c.broken.join() === 'c'), '图里有环：传播到不动点为止，不死循环');
});

await T('NODE-825 防重放（修前缺头时 +undefined 得 NaN，Math.abs(now - NaN) > window 为假——时间窗直接放过；timingSafeEqual 长度不等抛 RangeError；pipeline 的结果当布尔用，[err, null] 也是真值，重放永远判不出来；多余的 EXPIRE 拿毫秒当秒，nonce 被留 3.5 天）', async () => {
  const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex'); const hmac = (k, s) => 'H' + sha256(k + s);
  const store = new Map(); const execs = []; let redisDown = false;
  const redis = { pipeline: () => { if (redisDown) throw new Error('redis down'); let args; return { set(...a) { args = a; return this; }, async exec() { execs.push(args); if (store.has(args[1])) return [[null, null]]; store.set(args[1], args); return [[null, 'OK']]; } }; } };
  const m = load('NODE-825', ['antiReplay'], { require: realReq, SECRET: 's', sha256, hmac, timingSafeEqual: (a, b) => crypto.timingSafeEqual(a, b), canonicalBody: (req) => JSON.stringify(req.body ?? {}), redis });
  const mw = m.antiReplay();
  const now = Date.now();
  const signed = (over = {}) => { const h = { ts: String(now), nonce: 'n1', ...over }; h.sign = over.sign ?? hmac('s', `POST|/pay|${h.ts}|${h.nonce}|${sha256('{"a":1}')}`); return h; };
  const call = async (headers, body = { a: 1 }) => { const res = jsonRes(); let nexted = false; let err; await mw({ method: 'POST', path: '/pay', headers, body }, res, (e) => { nexted = !e; err = e; }); return { res, nexted, err }; };
  let r = await call(signed());
  ok(r.nexted === true && execs[0].join() === 'nonce:n1,1,PX,300000,NX', '签名对、第一次见：放行；nonce 用 PX 毫秒写入，与窗口一致');
  r = await call(signed());
  ok(r.res.code === 401 && r.res.body.code === 'REPLAY', '重放：NX 落空，拒');
  r = await call({ ts: String(now), nonce: 'n9' });
  ok(r.res.code === 401 && r.res.body.code === 'SIGN_MISSING' && execs.length === 2, '缺签名头：401，不混过时间窗');
  r = await call(signed({ ts: String(now - 6 * 60_000), nonce: 'n2' }));
  ok(r.res.body.code === 'TS_EXPIRED', '超过 ±5min：拒');
  r = await call(signed({ sign: 'short' }));
  ok(r.res.body.code === 'SIGN_INVALID', '签名长度不等：判为无效，不抛 RangeError');
  r = await call(signed({ nonce: 'n3' }), { a: 2 });
  ok(r.res.body.code === 'SIGN_INVALID' && execs.length === 2, '正文被改：摘要对不上；验签不过不消耗 nonce');
  redisDown = true;
  r = await call(signed({ nonce: 'n4' }));
  ok(r.nexted === false && r.err?.message === 'redis down', '存储出错：交给错误出口，不放行也不裸抛');
});

await T('NODE-826 灰度 AB（修前 bucket × experiments.combos 里的乘号是全角字符——语法错；函数里没有 ctx / next，tenantCtx.run 一执行就崩；会话 sticky 没有落点）', async () => {
  let store; const warns = [];
  const tenantCtx = { getStore: () => store, run: (s, fn) => { const prev = store; store = s; try { return fn(); } finally { store = prev; } } };
  let exps = [{ id: 'e1', variants: [1, 2] }, { id: 'e2', variants: [1, 2, 3] }];
  const m = load('NODE-826', ['splitter'], { tenantCtx, warn: (s) => { warns.push(s); }, activeExperiments: () => exps, graySplit: (subj, { layer }) => `${layer}:${String(subj).slice(-1)}`, abSplit: (subj, { layer }) => `${layer}:${String(subj).length % 2}` });
  const mw = m.splitter();
  const call = async (req, init) => { let out; const done = new Promise((r) => { out = r; }); tenantCtx.run(init ?? {}, () => mw(req, null, () => out({ gray: store.gray, exp: store.exp, tenant: store.tenant }))); return done; };
  let r = await call({ user: { id: 'u11' } }, { tenant: 'acme' });
  ok(r.gray === 'release:1' && r.exp.e1 === 'exp:e1:1' && r.exp.e2 === 'exp:e2:1' && r.tenant === 'acme' && warns.length === 0, '灰度层与实验层各用各的盐；分流结果进上下文并保留原有租户信息');
  ok((await call({ user: { id: 'u11' } })).gray === 'release:1' && (await call({ user: { id: 'u12' } })).gray === 'release:2', '同一个用户每次结果一样（会话 sticky）；换用户才换桶');
  ok((await call({ sessionID: 'sess-7' })).gray === 'release:7' && (await call({})).gray === 'release:d', '没登录：退到会话 id；什么都没有才落匿名桶');
  exps = Array.from({ length: 4 }, (_, i) => ({ id: `e${i}`, variants: [1, 2, 3] }));
  await call({ user: { id: 'u11' } });
  ok(warns.length === 1, '灰度桶数 × 各实验分组数超过上限：组合爆炸告警');
});

await T('NODE-827 级联降级（修前策略返回空（缓存里没有 / 默认值缺失）也算成功，直接把空结果当降级响应返回；末尾的策略声明是裸数组；last-good 时效标注没实现）', async () => {
  const reports = []; let clock = 1_000_000; const realNow = Date.now; Date.now = () => clock;
  class AllStrategiesFailed extends Error {}
  const withTimeout = (p, ms) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('TIMEOUT')), ms); })]).finally(() => clearTimeout(t)); };
  const cache = new Map(); const DEFAULT = {}; const STATIC = { home: { title: 'static' } };
  const m = load('NODE-827', ['cascadeRespond', 'strategiesFor'], { withTimeout, AllStrategiesFailed, staleCache: { get: async (k) => cache.get(k) ?? null }, DEFAULT, STATIC, report: (o) => { reports.push(o); } });
  try {
    const st = m.strategiesFor('home');
    let r = await m.cascadeRespond('home', st, 200);
    ok(r.title === 'static' && r.degraded === true && r.marker === 'X-Degraded: static' && reports.map((x) => `${x.level}:${x.ok}`).join() === 'cache:false,default:false,static:true', '缓存没有、默认值也没有：一级级往下，落到静态兜底');
    cache.set('home', { title: 'stale', generatedAt: clock - 120_000 });
    r = await m.cascadeRespond('home', st, 200);
    ok(r.title === 'stale' && r.generatedAt === clock - 120_000 && r.marker === 'X-Degraded: cache; stale=120s' && reports.at(-1).staleSec === 120, '缓存有：last-good，标出有多旧');
    let e = null; try { await m.cascadeRespond('nope', m.strategiesFor('nope'), 200); } catch (x) { e = x; }
    ok(e instanceof AllStrategiesFailed, '三级都拿不到：显式失败（由错误出口转 503）');
    const slow = [{ name: 'cache', run: () => new Promise((r) => setTimeout(r, 50)), budget: 20 }, { name: 'static', run: () => 'fallback' }];
    r = await m.cascadeRespond('x', slow, 1000);
    ok(r.marker === 'X-Degraded: static' && reports.at(-2).ok === false, '每级有自己的预算：超时的那级算失败，接着下一级');
    let e2 = null; try { await m.cascadeRespond('x', slow, 10); } catch (x) { e2 = x; }
    ok(e2 instanceof AllStrategiesFailed && reports.at(-1).reason === 'NO_BUDGET', '总预算不够分：后面的级拿不到时间就不开跑，整体失败');
  } finally { Date.now = realNow; }
});

await T('NODE-828 熔断摘流（修前两行 breaker.on 是顶层片段；容量校验没算备用下游自己的负载，也没算已经转过去的流量；halfOpen 的上报不带 target；风暴防御没有）', async () => {
  const shifts = []; const reports = []; const degraded = [];
  const loads = { db: 100, auth: 60, a: 10, b: 10, c: 10 }; const caps = { db2: 150 };
  const m = load('NODE-828', ['installFailover'], { currentLoad: (t) => loads[t] ?? 0, backupCapacity: (t) => caps[t] ?? 0, degradePartially: (t) => { degraded.push(t); }, report: async (o) => { reports.push(o); }, probeDownstream: async (t) => !!probe[t] });
  const probe = { db: false };
  const breaker = new EventEmitter();
  const targets = { db: { backup: 'db2', priority: 'high' }, cache: { backup: null }, auth: { backup: 'db2', priority: 'low' } };
  m.installFailover(breaker, { targets, router: { shift: async (t, o) => { shifts.push([t, o.to]); } } }, { maxConcurrentShift: 2 });
  breaker.emit('open', { target: 'db' }); await tick();
  ok(shifts.map((s) => s.join('>')).join() === 'db>db2' && reports[0].type === 'FAILOVER' && reports[0].to === 'db2', '主下游熔断：备用扛得住，流量转移');
  breaker.emit('open', { target: 'auth' }); await tick();
  ok(shifts.length === 1 && degraded.join() === 'auth', '备用的余量要扣掉已经转过去的流量：不够就部分降级，不硬转');
  breaker.emit('open', { target: 'cache' }); await tick();
  ok(degraded.join() === 'auth,cache', '没配备用：直接降级');
  breaker.emit('halfOpen', { target: 'db' }); await tick();
  ok(shifts.length === 1, '探测没过：维持摘流');
  probe.db = true;
  breaker.emit('halfOpen', { target: 'db' }); await tick();
  ok(shifts.at(-1).join('>') === 'db>db' && reports.at(-1).type === 'FAILOVER_RECOVER' && reports.at(-1).target === 'db', 'half-open 探测通过：切回主下游');
  breaker.emit('open', { target: 'auth' }); await tick();
  ok(shifts.at(-1).join('>') === 'auth>db2', '主下游切回后备用余量恢复：低优先级的也能转了');
  const b2 = new EventEmitter(); const sh2 = [];
  m.installFailover(b2, { targets: { a: { backup: 'db2', priority: 'high' }, b: { backup: 'db2', priority: 'low' }, c: { backup: 'db2', priority: 'low' } }, router: { shift: async (t, o) => { sh2.push(`${t}>${o.to}`); } } }, { maxConcurrentShift: 2 });
  b2.emit('open', { target: 'a' }); await tick(); b2.emit('open', { target: 'b' }); await tick();
  ok(sh2.length === 2, '同时摘流的没超过上限：按容量转');
  b2.emit('open', { target: 'c' }); await tick();
  ok(sh2.length === 2 && degraded.at(-1) === 'c', '同时摘流的超过上限：低优先级的让路（部分降级）');
});

await T('NODE-829 兼容门禁（修前豁免参数里的 reason / required 没声明——一阻断就 ReferenceError；canaryTable 也是没定义的标识符；旧版本读抛错时整轮门禁中断）', async () => {
  const waivers = []; let drift = { drifted: false };
  const m = load('NODE-829', ['dataCompatGate'], { scanWritePaths: () => [{ path: 'orders.insert', schema: { a: 1, path: 'orders.insert' } }, { path: 'users.update', schema: { b: 2, path: 'users.update' } }], fixtureFromSchema: (s) => ({ ...s, fixture: true }), dualWriteDriftCheck: async (t, o) => { drift.table = t; drift.tol = o.tolerance; return drift; }, requireWaiver: (w) => { waivers.push(w); return `waiver:${w.reason}`; } });
  let seen = []; let stable = { read: async (s) => { seen.push(s); return { ok: true }; } };
  let r = await m.dataCompatGate('v2', stable, { canaryTable: 'orders_v2', waiverTtlMs: 1000 });
  ok(r.blocked === false && r.incompat.length === 0 && r.waiver === null && drift.table === 'orders_v2' && drift.tol === 0.001, '全部兼容、没漂移：放行，不需要豁免');
  seen = []; stable = { read: async (s) => { seen.push(s); return s.path === 'users.update' ? { ok: false, err: 'unknown field x' } : { ok: true }; } };
  const t0 = Date.now();
  r = await m.dataCompatGate('v2', stable, { canaryTable: 'orders_v2', waiverTtlMs: 1000 });
  ok(r.blocked === true && r.incompat.length === 1 && r.incompat[0].path === 'users.update' && r.incompat[0].err === 'unknown field x' && seen.length === 2 && seen.every((s) => s.fixture), '有不兼容：阻断；每条写路径都拿 fixture 让旧版本真读一遍');
  ok(waivers.length === 1 && waivers[0].reason.includes('1 条写路径') && waivers[0].expiresAt - t0 <= 1005 && waivers[0].expiresAt >= t0 && r.waiver === `waiver:${waivers[0].reason}`, '豁免记录：带原因与到期时间');
  stable = { read: async () => { throw new Error('boom'); } };
  r = await m.dataCompatGate('v2', stable, { canaryTable: 't', waiverTtlMs: 1000 });
  ok(r.blocked === true && r.incompat.length === 2 && r.incompat[0].err === 'boom', '旧版本读的时候直接抛：同样算不兼容，不中断门禁');
  stable = { read: async () => ({ ok: true }) }; drift = { drifted: true, rate: 0.01 };
  r = await m.dataCompatGate('v2', stable, { canaryTable: 't', waiverTtlMs: 1000 });
  ok(r.blocked === true && r.incompat.length === 0 && r.waiver.includes('双写漂移率 0.01'), '读写都兼容但双写漂移超阈值：照样阻断');
});

await T('NODE-830 降级联动（修前 BFF 侧两行是顶层片段——res / data 没定义，加载即 ReferenceError；上报那行的 deg 在顶层没有；applyUiAction 拿不到映射表）', async () => {
  const acts = []; const tel = [];
  const m = load('NODE-830', ['sendDegraded', 'installDegradedFeedback'], { applyUiAction: (a) => { acts.push(a); }, telemetry: { push: (o) => { tel.push(o); } } });
  const res = jsonRes();
  m.sendDegraded(res, { a: 1 }, { recommend: 'stale', price: 'default' });
  ok(res.headers['X-Degraded'] === 'recommend:stale;price:default' && res.body._degraded.price === 'default' && res.body.data.a === 1 && res.headers['Cache-Control'] === 'no-store', 'BFF：header 与 body 双通道，内容一致');
  const hooks = [];
  m.installDegradedFeedback({ interceptors: { response: { use: (fn) => { hooks.push(fn); } } } });
  const h = 'recommend:stale;price:default';
  const resp1 = await hooks[0]({ headers: { 'x-degraded': h } });
  ok(acts.join() === 'show-static-badge,disable-order-button' && tel[0].type === 'CLIENT_DEGRADED' && tel[0].degradations === h && resp1.headers['x-degraded'] === h, '前端：按映射表逐项执行 UI 动作并上报降级率');
  await hooks[0]({ headers: {} });
  ok(acts.length === 2 && tel.length === 1, '没降级头：不动');
  await hooks[0]({ headers: { 'x-degraded': 'unknown:stale;recommend:weird' } });
  ok(acts.length === 2 && tel.length === 2, '映射表里没有的组合：不乱动 UI，照样上报');
});

await T('NODE-831 审计覆盖（修前没有敏感路由时覆盖率是 NaN；PATCH 也是写操作却不在敏感清单里；评分点的「路由栈自动枚举」没有代码）', async () => {
  const logs = [{ operator: 'u', action: 'x', target: 'y', ts: 1 }, { operator: 'u' }];
  const m = load('NODE-831', ['auditCoverage', 'assertAuditCoverage', 'listRoutes'], { isAdminPath: (p) => p.startsWith('/admin'), auditRoutes: () => logs });
  const audit = function audit() {}; const handler = function handler() {};
  const sub = { stack: [{ route: { path: '/items', methods: { get: true }, stack: [{ handle: handler }] } }] };
  const router = { stack: [
    { route: { path: '/orders/:id', methods: { get: true, patch: true }, stack: [{ handle: handler }] } },
    { route: { path: '/pay', methods: { post: true }, stack: [{ handle: audit }, { handle: handler }] } },
    { path: '/api', handle: sub },
    { handle: function logger() {} },
  ] };
  const routes = m.listRoutes(router);
  ok(routes.map((r) => `${r.method} ${r.path}`).join() === 'GET /orders/:id,PATCH /orders/:id,POST /pay,GET /api/items' && routes[2].middleware.join() === 'audit,handler', '从 express 路由栈枚举：方法、路径（带子路由前缀）、中间件名');
  let r = m.auditCoverage(routes);
  ok(r.coverage === 0.5 && r.uncovered.length === 1 && r.uncovered[0].method === 'PATCH' && r.uncovered[0].path === '/orders/:id', '写操作默认敏感：PATCH 没挂审计算缺口');
  ok(r.fieldIssues.length === 1 && r.fieldIssues[0].operator === 'u' && r.ci.includes('100%'), '审计记录四要素：缺要素的挑出来');
  ok(await H.throws(() => m.assertAuditCoverage(routes)) === '审计覆盖不达标：1 个敏感路由缺审计，1 条记录缺要素', 'CI 门禁：不达标就抛错');
  logs.length = 0;
  r = m.auditCoverage([{ method: 'GET', path: '/x', middleware: ['handler'] }]);
  ok(r.coverage === 1 && r.uncovered.length === 0 && m.assertAuditCoverage([{ method: 'GET', path: '/x', middleware: [] }]).coverage === 1, '没有敏感路由、记录也齐：覆盖率是 1，不是 NaN，门禁通过');
});

await T('NODE-832 回滚验证（修前 stable.read 抛错时整轮验证中断；善后动作没等；评分点的「结果回填兼容声明」没有）', async () => {
  const log = [];
  const m = load('NODE-832', ['verifyRollbackData'], { scheduleRepair: async (r) => { log.push(['repair', r.length]); }, assessCompensation: async (r) => { log.push(['comp', r.map((x) => x.id).join()]); }, blockReleaseCompletion: async () => { log.push(['block']); }, updateCompatDeclaration: async (v, r) => { log.push(['compat', v, r.length]); } });
  const stable = { version: 'v1', read: async (d) => { if (d.id === 1) throw new Error('read boom'); return { ok: true, id: d.id }; }, render: async (x) => (x.id === 2 ? { ok: false, err: 'E_RENDER' } : { ok: true }), businessLogic: async (x) => (x.id === 3 ? { ok: false, err: 'E_LOGIC' } : { ok: true }) };
  const writes = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  let r = await m.verifyRollbackData(writes, stable);
  ok(r.verified === false && r.failures.map((f) => `${f.id}:${f.failure}`).join() === '1:READ,2:RENDER,3:LOGIC' && r.failures[0].detail === 'read boom', '三层实测（读 / 渲染 / 逻辑）；单条抛错不中断整轮');
  ok(log.map((l) => l[0]).join() === 'repair,comp,block,compat' && log[1][1] === '1,2,3' && log[3][1] === 'v1' && log[3][2] === 3, '有失败：排修复、评估补偿、阻塞善后完成，并把结果回填兼容声明');
  log.length = 0;
  const stable2 = { version: 'v1', read: async (d) => ({ ok: true, id: d.id }), render: async () => ({ ok: true }), businessLogic: async () => ({ ok: true }) };
  r = await m.verifyRollbackData(writes, stable2);
  ok(r.verified === true && r.failures.length === 0 && log.map((l) => l[0]).join() === 'compat' && log[0][2] === 0, '全部通过：不排善后，只回填');
});

await T('NODE-833 自动回滚（修前回滚次数记在执行器实例上——每次发布新建一个执行器，连续回滚的计数永远是 0，冻结分支走不到；哨兵连发会并行回滚两次；审计没等）', async () => {
  const log = []; let channelOk = true; let recovered = true; let inFlight = 0; let maxInFlight = 0;
  const m = load('NODE-833', ['AutoRollbackExecutor'], { verifyRollbackChannel: async () => ({ ok: channelOk }), switchEntry: async (prev) => { inFlight++; maxInFlight = Math.max(maxInFlight, inFlight); await sleep(10); inFlight--; log.push(['switch', prev]); }, audit: async (o) => { log.push(['audit', o.action, o.release]); }, waitForMetricRecovery: async () => recovered, postRollbackChain: async (rel) => { log.push(['chain', rel.id]); }, freezeReleases: async (app) => { log.push(['freeze', app]); } });
  let r = await new m.AutoRollbackExecutor({ id: 'r1', app: 'shop', prev: 'v1' }).execute('errorRate');
  ok(r.action === 'ROLLED_BACK' && r.recovered === true && log.map((l) => l[0]).join() === 'switch,audit,chain', '通道可用：切入口、审计、等指标恢复、善后链');
  recovered = false;
  r = await new m.AutoRollbackExecutor({ id: 'r2', app: 'shop', prev: 'v1' }).execute('errorRate');
  ok(r.action === 'ROOT_CAUSE_NOT_RELEASE' && log.at(-1)[0] === 'audit', '回滚了指标没回来：转常规故障，不跑善后链');
  r = await new m.AutoRollbackExecutor({ id: 'r3', app: 'shop', prev: 'v1' }).execute('errorRate');
  ok(r.action === 'FROZEN' && log.at(-1).join() === 'freeze,shop', '同一个应用连续回滚两次（跨发布累计）：发布冻结，交给人');
  r = await new m.AutoRollbackExecutor({ id: 'r4', app: 'pay', prev: 'v0' }, { auto: false }).execute('latency');
  ok(r.action === 'ROLLBACK_SUGGESTED' && r.reason === 'latency' && log.filter((l) => l[0] === 'switch').length === 2, '配置成只建议：不动手');
  recovered = true;
  const e1 = new m.AutoRollbackExecutor({ id: 'r5', app: 'pay', prev: 'v0' });
  const xy = await Promise.all([e1.execute('a'), e1.execute('b')]);
  ok(xy.map((x) => x.action).sort().join() === 'IN_PROGRESS,ROLLED_BACK' && maxInFlight === 1, '哨兵连发：同一个执行器只滚一次');
  channelOk = false;
  r = await new m.AutoRollbackExecutor({ id: 'r6', app: 'blog', prev: 'v0' }).execute('x');
  ok(r.action === 'MANUAL_REQUIRED' && log.filter((l) => l[0] === 'switch').length === 3, '回滚通道异常：交给人，不切入口');
});

await T('NODE-834 弹性伸缩（修前预扩容是顶层 cron 片段；coolingDown / setCooldown 没有状态可依；desired 没有下限；扩容被下游卡住时没有任何信号）', async () => {
  let clock = 1_000_000; const realNow = Date.now; Date.now = () => clock;
  const log = []; const alerts = []; let inst = 10; let cur = { qps: 500, eldP99: 10, cpu: 0.3 }; let safeMax = 100;
  const m = load('NODE-834', ['ElasticController', 'schedulePrewarm'], { currentLoad: async () => cur, targetQps: 500, instances: { valueOf: () => inst }, downstreamSafeMax: () => safeMax, scaleUp: async (n) => { const v = typeof n === 'object' ? n.to : n; log.push(['up', v]); inst = v; }, scaleDown: async (n) => { log.push(['down', n]); inst = n; }, alert: (o) => { alerts.push(o); }, preSaleInstances: 50 });
  try {
    const c = new m.ElasticController();
    await c.tick();
    ok(log.length === 0, '压力正常：不动');
    cur = { qps: 1000, eldP99: 10, cpu: 0.3 };
    await c.tick();
    ok(log.at(-1).join() === 'up,20' && inst === 20 && c.coolingDown() === true, '按最大的压力指标扩容；扩完进入冷却，不马上缩');
    cur = { qps: 0, eldP99: 0, cpu: 0 };
    await c.tick();
    ok(log.length === 1, '冷却期内不缩容（抖动防御）');
    clock += 5 * 60_000 + 1;
    await c.tick();
    ok(log.at(-1).join() === 'down,1', '冷却期过了：缩到下限 1 台');
    safeMax = 15; cur = { qps: 50000, eldP99: 10, cpu: 0.3 };
    await c.tick();
    ok(log.at(-1).join() === 'up,15' && alerts[0].type === 'SCALE_CAPPED' && alerts[0].desired === 100 && alerts[0].capped === 15, '扩容上限与下游对齐：不够就告警');
    clock += 5 * 60_000 + 1; cur = { qps: 100, eldP99: 0, cpu: 0 };
    await c.tick();
    ok(log.at(-1).join() === 'down,3', '压力降下来、过了冷却：按比例缩容');
    const crons = [];
    m.schedulePrewarm((spec, fn) => { crons.push([spec, fn]); }, { to: 50 });
    await crons[0][1]();
    ok(crons[0][0] === '0 18 * * *' && log.at(-1).join() === 'up,50', '预扩容：定时任务把实例扩到预估值（大促 warm-up）');
  } finally { Date.now = realNow; }
});

await T('NODE-835 防爬限流（修前 antiCrawler 里没有 next / res；白名单用 Set.has 整串比对——带版本号的爬虫 UA 永远匹配不上；封禁之后没有任何响应；分级处置只有两级；评分点的动态阈值没有落点）', async () => {
  const checks = []; const banned = []; let attack = false; let allow = true; let strikes = 0;
  const m = load('NODE-835', ['antiCrawler'], { underAttack: () => attack, limiter: { check: (key, o) => { checks.push([key, o.scale]); return { allowed: allow, waitMs: 2500 }; } }, behaviorScore: () => ({ machineHint: false }), strikeCount: () => strikes, captchaChallenge: (req) => ({ captcha: 'c', path: req.path }), banTemporarily: async (...a) => { banned.push(a); } });
  const mk = () => { const r = jsonRes(); r.set = (k, v) => { r.headers[k] = v; return r; }; return r; };
  const call = async (req) => { const res = mk(); let nexted = false; await m.antiCrawler(req, res, () => { nexted = true; }); return { res, nexted }; };
  let ua = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
  let r = await call({ ip: '1.1.1.1', headers: { 'user-agent': ua }, route: { path: '/list' }, path: '/list' });
  ok(r.nexted && checks.length === 0, '合法爬虫 UA（带版本号）：白名单放行，不消耗限流');
  ua = 'python-requests/2.31';
  r = await call({ ip: '1.1.1.1', user: { id: 'u1' }, headers: { 'user-agent': ua }, route: { path: '/list' }, path: '/list' });
  ok(r.nexted && checks.map((c) => c[0]).join() === 'ip:1.1.1.1:/list,user:u1:/list,ua:python-requests/2.31:/list' && checks[0][1] === 1, '三个维度组合限流');
  attack = true;
  await call({ ip: '1.1.1.1', headers: { 'user-agent': ua }, path: '/list' });
  ok(checks.at(-2)[1] === 0.5 && checks.at(-1)[1] === 0.5 && checks.at(-2)[0].startsWith('ip:'), '攻击期：阈值收紧（动态阈值）');
  attack = false; allow = false; strikes = 1;
  r = await call({ ip: '1.1.1.1', headers: { 'user-agent': ua }, path: '/list' });
  ok(r.res.code === 429 && r.res.headers['Retry-After'] === 3 && r.nexted === false, '超限第 1 次：限速 429，带 Retry-After');
  strikes = 2;
  r = await call({ ip: '1.1.1.1', headers: { 'user-agent': ua }, path: '/list' });
  ok(r.res.code === 403 && r.res.body.captcha === 'c', '第 2 次：升级验证');
  strikes = 5;
  r = await call({ ip: '1.1.1.1', headers: { 'user-agent': ua }, path: '/list' });
  ok(r.res.body.code === 'BANNED' && r.res.body.appeal === '/appeal/ban' && banned.length === 1 && banned[0][2].duration === 1_800_000, '再犯：临时封禁，响应里带申诉通道');
});

await T('NODE-836 权限校验（修前数据范围那行拿 req.params.tenant 去比——路由是 /orders/:id，没有这个参数，每个读请求都被判跨租户；角色对但没权限时报的也是 NO_ROLE；注册路由是顶层片段）', async () => {
  let store; const resolved = [];
  const ctx = { getStore: () => store, run: (s, fn) => { const prev = store; store = s; try { return fn(); } finally { store = prev; } } };
  const orders = { tenantOf: async (id) => `t-${id}` };
  const m = load('NODE-836', ['requirePermission', 'requireScope', 'mountOrderRoute'], { ctx, resolveRole: (u) => { resolved.push(u.id); return u.role; }, orders, auth: () => 'auth', handler: 'h' });
  const run = async (mw, user, tenant, req = { params: { id: 'o1' } }) => { const res = jsonRes(); let out; await ctx.run({ user, tenant }, () => mw(req, res, () => { out = 'next'; })); return { res, out, req }; };
  let r = await run(m.requirePermission('order:read'), { id: 'u1', role: 'auditor' }, 'acme');
  ok(r.out === 'next', '角色有这个动作：放行');
  r = await run(m.requirePermission('order:approve'), { id: 'u1', role: 'auditor' }, 'acme');
  ok(r.res.code === 403 && r.res.body.code === 'PERM_DENIED' && r.res.body.reason === 'NO_PERMISSION', '角色没这个动作：NO_PERMISSION');
  r = await run(m.requirePermission('order:read'), { id: 'u2', role: 'ghost' }, 'acme');
  ok(r.res.body.reason === 'NO_ROLE', '角色不在矩阵里：NO_ROLE');
  r = await run(m.requirePermission('order:read'), null, 'acme');
  ok(r.res.code === 401 && r.res.body.code === 'UNAUTHENTICATED', '没登录：401');
  const sameReq = { params: { id: 'o1' } }; const before = resolved.length;
  await run(m.requirePermission('order:read'), { id: 'u9', role: 'auditor' }, 'acme', sameReq);
  await run(m.requirePermission('order:read'), { id: 'u9', role: 'auditor' }, 'acme', sameReq);
  ok(resolved.length === before + 1, '同一个请求里角色解析只做一次（memoize）');
  r = await run(m.requireScope((req) => orders.tenantOf(req.params.id)), { id: 'u1', role: 'auditor' }, 't-o1');
  ok(r.out === 'next', '资源属于当前租户：放行');
  r = await run(m.requireScope((req) => orders.tenantOf(req.params.id)), { id: 'u1', role: 'auditor' }, 'other');
  ok(r.res.code === 403 && r.res.body.code === 'OUT_OF_SCOPE', '资源不属于当前租户：OUT_OF_SCOPE');
  const router = { get: null }; router.get = (p, ...h) => { router.route = [p, h]; };
  m.mountOrderRoute(router);
  ok(router.route[0] === '/orders/:id' && router.route[1][0] === 'auth' && router.route[1][3] === 'h' && router.route[1].length === 4, '声明式挂载：鉴权 → 权限 → 数据范围 → handler');
  const routeMw = router.route[1];
  r = await run(routeMw[1], { id: 'u1', role: 'approver' }, 'acme');
  ok(r.out === 'next', '路由上的权限中间件能跑');
});

await T('NODE-838 查询构建器（修前过滤字段名和排序子句直接吃用户输入——字段名能被写成任意 DSL 键；没有关键词时 multi_match.query 是 undefined；数组值用 term 查不到）', async () => {
  const m = load('NODE-838', ['buildQuery'], {});
  let q = m.buildQuery({ q: 'phone', filters: { status: 'on', categoryId: [1, 2], evil: { script: 'x' } }, sort: [{ price: 'asc' }], after: [99] });
  ok(q.query.bool.must.multi_match.query === 'phone' && q.query.bool.must.multi_match.fields.join() === 'title^3,desc', '关键词：multi_match 带字段权重');
  ok(JSON.stringify(q.query.bool.filter) === '[{"term":{"status":"on"}},{"terms":{"categoryId":[1,2]}}]', '过滤：值数组用 terms；白名单外的字段进不了 DSL');
  ok(q.sort[0].price === 'asc' && q.search_after[0] === 99 && q.size === 20 && q.highlight.fields.title && q.highlight.fields.desc, '排序白名单内照用；search_after 游标；高亮');
  q = m.buildQuery({ filters: { status: 1 } });
  ok(JSON.stringify(q.query.bool.must) === '{"match_all":{}}' && !('search_after' in q) && q.sort.length === 2, '没有关键词：match_all；没给游标就不带 search_after');
  q = m.buildQuery({ q: 'x', sort: [{ _script: { script: 'bad' } }], after: 'not-array' });
  ok(q.sort[0]._score === 'desc' && !('search_after' in q), '排序字段不在白名单、游标不是数组：退到默认，不把用户输入拼进 DSL');
});

H.done(15);
})();
