// g152 行为断言 A 段：NODE-739 ~ NODE-753（15 段）：15 张全部有改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g152a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
const hang = (p, ms = 800) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('HANG')), ms))]);

(async () => {
await T('NODE-739 游标分页（修前签名用的 ts 与解码后的不是同一个值——Date 列下每个游标都验签失败；畸形游标抛的不是 BadCursor；offset 模式 hasMore 多报、协议少一个字段；排序方向没校验就拼 SQL）', async () => {
  const queries = []; let rows = [];
  const m = load('NODE-739', ['encodeCursor', 'decodeCursor', 'list'], {
    SECRET: 's', hmac: (secret, s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(16, '0'),
    BadCursor: class BadCursor extends Error {}, db: { query: async (sql, params) => { queries.push([sql.replace(/\s+/g, ' '), params]); return rows; } } });
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, ts: new Date(Date.UTC(2026, 0, 1, 0, 0, i)) }));
  const cur = m.encodeCursor({ ts: new Date(Date.UTC(2026, 0, 1, 0, 0, 7)), id: 9 });
  const c = m.decodeCursor(cur);
  ok(c.ts === Date.UTC(2026, 0, 1, 0, 0, 7) && c.id === 9 && /^[A-Za-z0-9+/=]+$/.test(cur), '游标是不透明的 base64；Date 类型的 ts 编码后能解码回来');
  let bad = null; try { m.decodeCursor(cur.slice(0, -4) + 'AAAA'); } catch (e) { bad = e; }
  ok(bad && bad.constructor.name === 'BadCursor', '签名对不上：BadCursor');
  bad = null; try { m.decodeCursor(Buffer.from('{"t":1,"i":2,"s":"x"}').toString('base64')); } catch (e) { bad = e; }
  let malformed = 0;
  for (const s of ['!!!', Buffer.from('null').toString('base64'), Buffer.from('[1,2]').toString('base64'), '']) { try { m.decodeCursor(s); } catch (e) { if (e.constructor.name === 'BadCursor') malformed++; } }
  ok(bad && bad.constructor.name === 'BadCursor' && malformed === 4, '伪造签名、畸形 base64、非对象 JSON：一律 BadCursor');
  rows = mk(21);
  let r = await m.list(cur, { limit: 20 });
  ok(r.items.length === 20 && r.hasMore === true && r.nextCursor === m.encodeCursor(rows[19]), '游标模式：多取一行判断 hasMore，nextCursor 取本页最后一条');
  ok(queries[0][0].includes('(ts, id) < ($1, $2)') && queries[0][0].includes('ORDER BY ts DESC, id DESC') && queries[0][1][2] === 21 && queries[0][1][0] === c.ts && queries[0][1][1] === 9, '双键游标比较 + 倒序');
  r = await m.list(cur, { limit: 20, dir: 'asc' });
  ok(queries[1][0].includes('(ts, id) > ($1, $2)') && queries[1][0].includes('ORDER BY ts ASC, id ASC'), '排序方向参数化：游标方向随排序');
  ok(await H.throws(() => m.list(cur, { dir: 'desc; DROP TABLE t' })) === 'BAD_DIR', '排序方向只认 asc / desc（要拼进 SQL）');
  rows = mk(20);
  r = await m.list(null, { limit: 20, offset: 40 });
  ok(r.items.length === 20 && r.hasMore === false && r.nextCursor === null && queries.at(-1)[1].join() === '21,40' && queries.at(-1)[0].includes('ORDER BY ts DESC, id DESC LIMIT $1 OFFSET $2'), 'offset 模式：方向跟随参数、多取一行判断 hasMore、协议与游标模式一致');
  r = await m.list(null, { limit: 20, offset: 0, dir: 'asc' });
  ok(r.items.length === 20 && r.hasMore === false && queries.at(-1)[0].includes('ORDER BY ts ASC, id ASC'), 'offset 模式也支持正序');
  rows = mk(5);
  r = await m.list(null, { limit: 20 });
  ok(r.items.length === 5 && r.hasMore === false, '不足一页：hasMore false');
});

await T('NODE-740 BFF 聚合器（修前声明示例是顶层片段，getUser / getOrders / getRec 没定义；ctx 没带 degraded 数组时 push 即崩）', async () => {
  const topo = (spec) => { const first = spec.filter((d) => !d.dependsOn); const rest = spec.filter((d) => d.dependsOn); return rest.length ? [first, rest] : [first]; };
  const depsFrom = (results, deps) => Object.fromEntries(deps.map((d) => [d, results[d]]));
  const log = []; let failUser = false; let failOrders = false;
  const calls = {
    getUser: async () => { log.push('user'); if (failUser) throw new Error('user down'); return { id: 1 }; },
    getOrders: async (ctx, opts) => { log.push(`orders:${opts.user.id}`); if (failOrders) throw new Error('orders down'); return [{ id: 'o1' }]; },
    getRec: async () => { log.push('rec'); return ['r1']; },
  };
  const m = load('NODE-740', ['createAggregator', 'createHomeAggregator'], { topoBatches: topo, depsFrom, trim: (out) => out, CANCELLED: Symbol('CANCELLED') });
  const home = m.createHomeAggregator(calls);
  const ctx = { profile: 'mobile' };
  let r = await home(ctx);
  ok(r.data.user.id === 1 && r.data.orders[0].id === 'o1' && r.data.recommend.join() === 'r1' && r.degraded.length === 0 && log.join() === 'user,rec,orders:1', '依赖拓扑分批：user 与 recommend 并行，orders 拿到 user 的结果再发；没带 degraded 的 ctx 也能用');
  failOrders = true;
  r = await home(ctx);
  ok(Array.isArray(r.data.orders) && r.data.orders.length === 0 && r.degraded.join() === 'orders' && ctx.degraded === r.degraded, 'should 失败：用 fallback，记进降级清单（挂在 ctx 上）');
  failUser = true; log.length = 0;
  ok(await H.throws(() => home(ctx)) === 'user down' && log.join() === 'user,rec', 'must 失败：整体失败，依赖它的批次不再调度');
});

await T('NODE-741 结构化访问日志（修前 pino 没 import，加载即 ReferenceError）', async () => {
  let now = 0; const logged = []; let destOpts;
  const fakePino = Object.assign((opts, dest) => { destOpts = { opts, dest }; return { info: (o, msg) => { logged.push(['info', o, msg, dest]); }, warn: (o, msg) => { logged.push(['warn', o, msg, dest]); } }; }, { destination: (o) => ({ dest: o }) });
  const m = load('NODE-741', ['accessLog'], { require: (n) => (n === 'pino' ? fakePino : realReq(n)), ctx: { getStore: () => ({ traceId: 't1', tenant: 'acme' }) }, performance: { now: () => now } });
  ok(destOpts.opts.redact.paths.join() === '*.phone,*.token' && destOpts.opts.redact.censor === '[REDACTED]' && destOpts.dest.dest.sync === false, 'pino：redact 白名单 + 异步写（sync: false）');
  const logger = { info: (o, msg) => { logged.push(['info', o, msg]); }, warn: (o, msg) => { logged.push(['warn', o, msg]); } };
  const res = new EventEmitter(); res.statusCode = 200;
  const req = { method: 'GET', path: '/o/1', route: { path: '/o/:id' }, headers: { 'user-agent': 'x'.repeat(80) } };
  let nextCalled = 0;
  const realRandom = Math.random;
  try {
    Math.random = () => 0.05;
    m.accessLog(logger, { sample: 0.1, slowMs: 500 })(req, res, () => { nextCalled++; });
    now = 10; res.emit('finish');
    ok(nextCalled === 1 && logged.length === 1 && logged[0][0] === 'info' && logged[0][1].ms === 10 && logged[0][1].path === '/o/:id' && logged[0][1].traceId === 't1' && logged[0][1].tenant === 'acme' && logged[0][1].ua.length === 50 && logged[0][2] === 'access' && !('body' in logged[0][1]), '正常请求抽中了：在响应完成时记模板路径、traceId、UA 截断，body 不进日志');
    Math.random = () => 0.9;
    now = 20; res.emit('finish');
    ok(logged.length === 1, '正常请求没抽中：不记');
    now = 600; res.emit('finish');
    ok(logged.length === 2 && logged[1][0] === 'warn' && logged[1][1].ms === 600, '慢请求全量：warn');
    now = 610; res.statusCode = 503; res.emit('finish');
    ok(logged.length === 3 && logged[2][0] === 'warn' && logged[2][1].status === 503, '5xx 全量：warn');
  } finally { Math.random = realRandom; }
});

await T('NODE-742 Dataloader（修前用法是顶层片段；batchFn 一抛错整个 dispatch 就没人接——这一批的 key 永远挂着）', async () => {
  const batches = []; let mode = 'ok';
  const batchFn = async (keys) => { batches.push(keys); if (mode === 'reject') throw new Error('db down'); return keys.filter((k) => mode !== 'partial' || k !== 'k3').map((k) => ({ id: k })); };
  class NotFound extends Error { constructor(k) { super(`not found: ${k}`); } }
  const m = load('NODE-742', ['DataLoader', 'installDataLoader'], { chunk: (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }, NotFound });
  const dl = new m.DataLoader(batchFn, { maxBatch: 2 });
  const p1 = dl.load('k1'); const p2 = dl.load('k2'); const p3 = dl.load('k3'); const pAgain = dl.load('k1');
  ok(pAgain === p1 && batches.length === 0, '同一个 key 共用一个 promise；同一个 tick 只排队不发');
  ok((await Promise.all([p1, p2, p3])).map((x) => x.id).join() === 'k1,k2,k3' && batches.map((b) => b.join()).join('|') === 'k1,k2|k3', 'nextTick 合并后一次批量；超过 maxBatch 拆批');
  ok((await dl.load('k1')).id === 'k1' && batches.length === 2, '已加载的 key 走缓存');
  mode = 'reject';
  const dl2 = new m.DataLoader(batchFn);
  const q1 = dl2.load('a'); const q2 = dl2.load('b');
  ok(await hang(H.throws(() => q1)) === 'db down' && await hang(H.throws(() => q2)) === 'db down', '整批失败：这一批的 key 全部 reject，不会一直挂着');
  mode = 'partial';
  const dl3 = new m.DataLoader(batchFn);
  const s1 = dl3.load('k3'); const s2 = dl3.load('k1');
  ok(await s1.then(() => 'resolved', (e) => e.message) === 'not found: k3' && (await s2).id === 'k1', '部分失败：没查到的 key 按位 reject，其余照常');
  const app = expressApp(); m.installDataLoader(app, batchFn);
  const req1 = {}; const req2 = {};
  app.stack[0].use[0](req1, null, () => {}); app.stack[0].use[0](req2, null, () => {});
  ok(req1.dl !== req2.dl && req1.dl instanceof m.DataLoader, '每个请求一个实例（跨请求不缓存）');
});

await T('NODE-743 健康探针三件套（修前是顶层片段，加载即 ReferenceError）', async () => {
  let eld = 10; let deps = { ok: true }; const audits = []; const checks = [];
  const internalOnly = (req, res, next) => next();
  const m = load('NODE-743', ['registerHealthRoutes'], { eldP99: () => eld, checkDepsCached: async (o) => { checks.push(o); return deps; }, internalOnly, audit: (o) => { audits.push(o); }, warmup: async () => {} });
  const app = expressApp();
  const h = m.registerHealthRoutes(app);
  const get = (p) => app.routes.get.find((r) => r.p === p).stack[0];
  ok(typeof get('/healthz') === 'function' && typeof get('/readyz') === 'function' && h.state.ready === false, '注册三探针；预热没完成前不是 ready');
  let res = mkRes(); get('/healthz')(null, res);
  ok(res.code === 200 && res.ended, 'liveness：进程能响应就 200（不查依赖）');
  eld = 6000; res = mkRes(); get('/healthz')(null, res);
  ok(res.code === 500, '事件循环延迟超阈值：liveness 也报 500');
  eld = 10;
  res = mkRes(); await get('/readyz')(null, res);
  ok(res.code === 503 && checks.length === 0, '预热没完成：readiness 回 503，不去查依赖');
  await h.warmed;
  res = mkRes(); await get('/readyz')(null, res);
  ok(res.code === 200 && h.state.warmed === true && checks[0].timeout === 500 && checks[0].ttl === 5000, '预热完成：依赖都好才 200（检查带超时与缓存）');
  deps = { ok: false }; res = mkRes(); await get('/readyz')(null, res);
  ok(res.code === 503, '依赖挂：摘流（503），不是重启');
  deps = { ok: true };
  const post = app.routes.post[0];
  ok(post.p === '/readyz/off' && post.stack[0] === internalOnly, '手动摘流接口挂在内部中间件后面');
  res = mkRes(); post.stack[1](null, res);
  ok(res.ended && h.state.manualOff === true && audits[0].action === 'drain', '摘流：置位并审计');
  res = mkRes(); await get('/readyz')(null, res);
  ok(res.code === 503 && checks.length === 2, '摘流期间 readiness 直接 503，不再查依赖');
});

await T('NODE-744 超时与取消传播（修前是顶层片段；db.query(text, { signal }) 的第二个参数在 pg 里是 values；驱动抛的取消错误不一定叫 AbortError）', async () => {
  const mkReq = () => { const req = new EventEmitter(); req.headers = {}; return req; };
  const q = []; const down = []; const cleaned = []; const reports = [];
  const m = load('NODE-744', ['registerReportRoute'], { db: { query: async (cfg) => { q.push(cfg); return [{ id: 1 }]; } }, callDownstream: async (o) => { down.push(o); return { ok: true }; }, merge: (rows, ext) => ({ rows, ext }), cleanup: (r) => { cleaned.push(r); }, report: (o) => { reports.push(o); } });
  const app = expressApp(); m.registerReportRoute(app);
  const handler = app.routes.get[0].stack[0];
  ok(app.routes.get[0].p === '/report', '注册 GET /report');
  const res = mkRes(); res.json = (o) => { res.body = o; };
  await handler(mkReq(), res);
  ok(q[0] && typeof q[0] === 'object' && q[0].text === 'SELECT ...' && typeof q[0].signal.addEventListener === 'function' && q[0].signal.aborted === false && down[0].signal === q[0].signal && res.body.rows[0].id === 1, 'signal 放在查询配置里（pg 的第二个参数是 values）；下游拿到同一个 signal');
  const m2 = load('NODE-744', ['registerReportRoute'], { db: { query: (cfg) => new Promise((_, rej) => { cfg.signal.addEventListener('abort', () => { const e = new Error('canceling statement due to user request'); e.code = '57014'; rej(e); }); }) }, callDownstream: async () => ({}), merge: (rows) => rows, cleanup: (r) => { cleaned.push(r); }, report: (o) => { reports.push(o); } });
  const app2 = expressApp(); m2.registerReportRoute(app2);
  const req2 = mkReq(); const res2 = mkRes();
  const p2 = app2.routes.get[0].stack[0](req2, res2);
  await H.tick();
  req2.emit('close');
  await hang(p2);
  ok(res2.code === 499 && res2.ended && cleaned[0] === req2 && reports[0].type === 'CLIENT_GONE' && reports[0].reason === 'client-disconnect', '客户端断开：按 signal 判定（驱动的取消错误不叫 AbortError 也认），清理、上报、499');
});

await T('NODE-745 租户强制隔离（修前 AsyncLocalStorage 没 import、顶层片段；跨租户通道只有审计没有白名单；评分点的批量任务租户传递没实现）', async () => {
  const alerts = []; const queries = []; const audits = [];
  const m = load('NODE-745', ['tenantCtx', 'installTenantMiddleware', 'tQuery', 'crossTenantQuery', 'runWithTenant'], { require: realReq, crossTenantAllowlist: new Set(['ops-bot']), withTenantCondition: (sql, t) => `${sql} -- tenant=${t}`, explainHasTenantFilter: (sql) => sql.includes('-- tenant=') || null, alert: (o) => { alerts.push(o); }, audit: (o) => { audits.push(o); }, db: { query: async (sql, params) => { queries.push([sql, params]); return []; } } });
  ok(m.tenantCtx instanceof require('node:async_hooks').AsyncLocalStorage && await H.throws(() => m.tQuery('SELECT * FROM orders', [])) === 'TENANT_CTX_MISSING', '没有租户上下文：fail-closed');
  const app = expressApp(); m.installTenantMiddleware(app);
  await new Promise((resolve) => app.stack[0].use[0]({ headers: { 'x-tenant-id': 'acme' } }, null, async () => { await m.tQuery('SELECT * FROM orders', [1]); resolve(); }));
  ok(queries[0][0].endsWith('-- tenant=acme') && queries[0][1].join() === '1,acme' && alerts.length === 0, '中间件注入后：查询自动带上租户条件，租户作为最后一个参数');
  await m.runWithTenant('globex', async () => { await m.tQuery('SELECT 1', []); });
  ok(queries[1][0].endsWith('-- tenant=globex') && queries[1][1].join() === 'globex' && m.tenantCtx.getStore() === undefined, '批量任务：消息带着租户，消费时重建上下文，出了上下文取不到');
  await m.runWithTenant('acme', () => m.crossTenantQuery('SELECT * FROM users', { operator: 'ops-bot', reason: 'audit' }));
  ok(audits[0].operator === 'ops-bot' && audits[0].reason === 'audit' && queries[2][0] === 'SELECT * FROM users', '白名单内的操作员：审计留痕后放行');
  ok(await H.throws(() => m.runWithTenant('acme', () => m.crossTenantQuery('DELETE FROM users', { operator: 'evil', reason: 'x' }))) === 'CROSS_TENANT_DENIED' && audits.length === 1 && queries.length === 3, '不在白名单：拒绝，不执行也不留审计');
});

await T('NODE-746 本地消息表（修前是顶层 await 片段；投递查询没过滤死信、next_retry 为 NULL 的新消息永远扫不到；没有事务 SKIP LOCKED 白写；版本号读错列；标记没等）', async () => {
  const txq = []; const pubs = []; const marks = []; const txs = []; let fail = false; let cronSpec; let cronFn;
  const rows = [{ id: 1, topic: 'order.created', agg_id: 'o1', payload: '{"a":1}', schema_ver: 'v2' }];
  const tx = { query: async (sql, params) => { txq.push([sql.replace(/\s+/g, ' '), params]); return rows; } };
  const m = load('NODE-746', ['saveOrderWithEvent', 'flush', 'startOutboxCleanup'], { require: realReq, db: { transaction: async (fn) => { txs.push(fn); return fn(tx); }, query: async (sql) => { txq.push([sql]); } }, mq: { publish: async (...a) => { if (fail) throw new Error('mq down'); pubs.push(a); } }, markDelivered: async (...a) => { marks.push(['delivered', ...a]); }, markRetry: async (...a) => { marks.push(['retry', ...a]); }, cron: (spec, fn) => { cronSpec = spec; cronFn = fn; } });
  await m.saveOrderWithEvent(tx, { id: 'o9' }, { a: 1 });
  ok(txs.length === 0 && txq.length === 2 && txq[0][1][0].id === 'o9' && txq[1][0].includes('INSERT INTO outbox') && txq[1][0].includes("'v2'") && txq[1][1].join() === 'o9,{"a":1}', '业务写入与消息写入在同一个 tx 上（同事务），带 schema 版本');
  await m.flush();
  ok(txs.length === 1 && txq[2][0].includes('delivered = false AND dead = false') && txq[2][0].includes('next_retry IS NULL OR next_retry <= now()') && txq[2][0].includes('ORDER BY agg_id, id LIMIT 100 FOR UPDATE SKIP LOCKED'), '投递器在一个事务里扫描：只取没投递、没死信、到了重试时间的，按聚合排序');
  ok(pubs.length === 1 && pubs[0][0] === 'order.created' && pubs[0][1].a === 1 && pubs[0][1]._ver === 'v2' && pubs[0][2].key === 'o1', '消息体带版本号（取 schema_ver 列），按 agg_id 分区保证顺序');
  ok(marks.length === 1 && marks[0][0] === 'delivered' && marks[0][1] === tx && marks[0][2] === 1, '投递成功：在同一个事务里标记');
  fail = true; await m.flush();
  ok(marks.length === 2 && marks[1][0] === 'retry' && marks[1][1] === tx && marks[1][2].id === 1, '投递失败：退避 / 死信也在同一个事务里');
  m.startOutboxCleanup((spec, fn) => { cronSpec = spec; cronFn = fn; });
  await cronFn();
  ok(cronSpec === '0 3 * * *' && txq.at(-1)[0].includes("delivered = true AND delivered_at < now() - interval '7 days'"), '每天清理 7 天前已投递的消息');
});

await T('NODE-747 Redis 大 key 治理（修前 zset 也用 HLEN 取元素数，WRONGTYPE）', async () => {
  const calls = []; const hdels = []; const unlinked = []; const slept = [];
  const data = new Map([['big#hash', { type: 'hash', mem: 2_000_000, hlen: 5000 }], ['small', { type: 'string', mem: 10 }], ['big#zset', { type: 'zset', mem: 5_000_000, zcard: 300 }], ['priv', { type: 'hash', mem: null }]]);
  const redis = {
    scan: async (cursor, o) => { calls.push(['scan', cursor, o.COUNT]); return cursor === '0' ? ['42', ['big#hash', 'small']] : ['0', ['big#zset', 'priv']]; },
    type: async (k) => data.get(k).type,
    hlen: async (k) => { if (data.get(k).type !== 'hash') throw new Error('WRONGTYPE'); return data.get(k).hlen; },
    zcard: async (k) => data.get(k).zcard,
    memory: async (...a) => { if (data.get(a[1]).mem === null) throw new Error('ERR'); return data.get(a[1]).mem; },
    hdel: async (key, fields) => { hdels.push({ key, fields: [].concat(fields) }); },   // 客户端把数组参数摊平成 HDEL key f1 f2
    unlink: async (k) => { unlinked.push(k); },
  };
  const m = load('NODE-747', ['scanBigKeys', 'gradualDelete'], { redis, sleep: async (ms) => { slept.push(ms); } });
  const big = await m.scanBigKeys(redis, { thresholdMB: 1 });
  ok(calls[0].join() === 'scan,0,200' && calls[1].join() === 'scan,42,200' && big.map((b) => b.key).join() === 'big#zset,big#hash', 'SCAN 分批游标扫描（不用 KEYS），报告按内存占用排序');
  ok(big[0].type === 'zset' && big[0].elems === 300 && big[0].mem === 5_000_000 && big[1].elems === 5000, 'zset 的元素数用 ZCARD，hash 用 HLEN');
  let round = 0;
  redis.hscan = async (key, cursor, o) => { round++; calls.push(['hscan', cursor, o.COUNT]); return round < 3 ? [String(round), ['f1', 'v1', 'f2', 'v2', 'f3', 'v3', 'f4', 'v4']] : ['0', ['f9', 'v9']]; };
  await m.gradualDelete(redis, 'big#hash');
  ok(round === 3 && hdels.length === 3 && hdels[0].key === 'big#hash' && hdels[0].fields.join() === 'f1,f2,f3,f4' && hdels[1].fields.join() === 'f1,f2,f3,f4' && hdels[2].fields.join() === 'f9' && slept.join() === '50,50,50' && unlinked.join() === 'big#hash', 'HSCAN 每批取 100 个字段、HDEL 其中一半、批间隔 50ms，游标归零后 UNLINK');
});

await T('NODE-748 热点 key 兜底（修前 hotThreshold 没存、L1 没建、QPS 是累计计数不是滑窗——热点永远识别不出来；set 调的 broadcastInvalid 不存在）', async () => {
  let clock = 1_000_000; let loads = 0; const gets = []; const sets = []; const pubs = [];
  class LRUCache { constructor(o) { this.o = o; this.m = new Map(); } get(k) { const e = this.m.get(k); if (!e) return undefined; if (e.exp && e.exp < clock) { this.m.delete(k); return undefined; } return e.v; } set(k, v, o) { this.m.set(k, { v, exp: o?.ttl ? clock + o.ttl : 0 }); } delete(k) { return this.m.delete(k); } }
  const redis = { get: async (k) => { gets.push(k); return 'v'; }, set: async (...a) => { sets.push(a); } };
  const m = load('NODE-748', ['HotKeyShield'], { require: (n) => (n === 'lru-cache' ? { LRUCache } : realReq(n)), Date: { now: () => clock }, redis, redisPub: { publish: (...a) => { pubs.push(a); } } });
  const loader = async (k) => { loads++; return { v: k }; };
  const shield = new m.HotKeyShield({ n: 4, hotThreshold: 5, windowSec: 10 });
  ok(shield.hotThreshold === 5 && shield.l1.o.max === 1000, '阈值存下来；L1 有 LRU 上限');
  for (let i = 0; i < 50; i++) await shield.get('k', loader);
  ok(gets.length === 50 && gets.every((g) => /^k:k:\d$/.test(g)) && loads === 0, '近 10s 的 QPS 没超阈值：走打散读（随机分片）');
  const hot = await shield.get('k', loader);
  ok(hot.v === 'k' && loads === 1 && shield.l1.get('k') === hot, 'QPS 超阈值：自动进 L1，回源一次');
  ok((await shield.get('k', loader)) === hot && loads === 1, 'L1 命中：不再回源');
  clock += 11_000; gets.length = 0;
  await shield.get('k', loader);
  ok(gets.length === 1, '过了窗口没流量：自动退出热点');
  const s2 = new m.HotKeyShield({ n: 2, hotThreshold: 5, windowSec: 10 });
  const base = gets.length;
  for (let i = 0; i < 60; i++) await s2.get('x', loader);
  ok(gets.length === base + 50 && loads === 2, '同一秒 60 次：窗口计数过阈值后进 L1，后面的请求不打 Redis');
  clock += 5_000; await s2.get('x', loader);
  ok(gets.length === base + 50 && loads === 3, '窗口内一直有流量：仍是热点（L1 的 2s TTL 过了回源一次，还是不打 Redis）');
  clock += 6_000; await s2.get('x', loader);
  ok(gets.length === base + 51 && loads === 3, '10 秒窗口滑过去：流量衰减后不再是热点，回到打散读');
  await s2.set('x', 'val');
  ok(sets.map((s) => s[0]).join() === 'k:x:0,k:x:1' && sets.every((s) => s[1] === 'val') && pubs.join() === 'cache:invalidate,x' && s2.l1.get('x') === undefined, '写全写 N 份，并广播失效：本实例 L1 清掉');
});

await T('NODE-749 支付回调链（修前顶层片段；渠道名读的是不存在的 req.channel；幂等 INSERT 两个占位符只传一个参数；res.ok 不是 Express 的方法）', async () => {
  const txq = []; const inserts = []; const reports = []; const rawq = []; const queueAdds = []; const tel = []; const seen = [];
  let signOk = true; let insRows = 1; let updRows = 1; let txFail = false;
  const tx = { query: async (sql, params) => { if (txFail) throw new Error('tx down'); txq.push([sql.replace(/\s+/g, ' '), params]); return { rowCount: sql.startsWith('INSERT') ? insRows : updRows }; }, insertOutbox: async (...a) => { inserts.push(a); } };
  const m = load('NODE-749', ['registerPayCallback'], { rawBody: (req, res, next) => next(), verifySign: (ch) => { seen.push(ch); return signOk; }, parse: () => ({ chNo: 'cb-1', orderId: 'o-7' }), telemetry: { push: (o) => { tel.push(o); } }, report: (o) => { reports.push(o); }, queue: { add: async (...a) => { queueAdds.push(a); } }, db: { transaction: async (fn) => fn(tx), query: async (sql, params) => { rawq.push([sql, params]); } } });
  const app = expressApp(); m.registerPayCallback(app);
  const route = app.routes.post[0];
  const call = (channel) => { const req = { params: { channel }, rawBody: Buffer.from('{"x":1}'), headers: {} }; const res = mkRes(); return { res, p: route.stack.at(-1)(req, res) }; };
  ok(route.p === '/cb/pay/:channel' && route.stack.length === 2, '路由带 rawBody 中间件');
  signOk = false; let a = call('wx'); await a.p;
  ok(a.res.code === 400 && a.res.ended && seen[0] === 'wx' && tel[0].type === 'SIGN_FAIL' && tel[0].channel === 'wx' && txq.length === 0, '验签失败：静默 400，渠道名取自路径参数');
  signOk = true; a = call('alipay'); await a.p;
  ok(txq[0][1][0] === 'cb-1' && txq[0][1][1].toString() === '{"x":1}' && txq[0][0].includes('ON CONFLICT (ch_no) DO NOTHING'), '幂等插入：两个占位符配两个参数（修前少传 payload）');
  ok(txq[1][0].includes("status IN ('CREATED','PAYING')") && txq[1][1][0] === 'o-7' && inserts.length === 1 && inserts[0][0] === 'pay.success' && a.res.code === 200 && a.res.ended && reports[0].status === 'APPLIED' && reports[0].channel === 'alipay' && typeof reports[0].ms === 'number', '状态推进 + 本地消息表 + 快速 ack 200');
  insRows = 0; a = call('wx'); await a.p;
  ok(reports.at(-1).status === 'DUPLICATE' && inserts.length === 1 && a.res.code === 200, '渠道重发：唯一约束挡住，照旧回 200');
  insRows = 1; updRows = 0; a = call('wx'); await a.p;
  ok(reports.at(-1).status === 'STALE' && inserts.length === 1, '订单已是终态：不改状态、不发消息');
  updRows = 1; txFail = true; a = call('wx'); await a.p;
  ok(rawq.length === 1 && rawq[0][1][0].toString() === '{"x":1}' && a.res.code === 200 && a.res.ended && queueAdds[0][0] === 'cb-reprocess' && queueAdds[0][1].toString() === '{"x":1}', '处理失败：先落原始报文并 ack，再排异步补处理');
});

await T('NODE-750 积分 FEFO（修前幂等流水写在事务外，扣减失败后同一个 idemKey 再来只会得到 DUPLICATE；冲正没把积分还回原批次，还调了不存在的 insertLedger）', async () => {
  const batches = [{ id: 'b1', remain: 100, expire: 1 }, { id: 'b2', remain: 50, expire: 2 }];
  const ledger = []; let staging = null; const batchQ = [];
  const tx = {
    insert: async (table, row) => { if (ledger.some((l) => l.idemKey && l.idemKey === row.idemKey) || staging.some((l) => l.idemKey && l.idemKey === row.idemKey)) { const e = new Error('duplicate key'); e.code = '23505'; throw e; } staging.push({ table, ...row }); },
    query: async (sql, params) => {
      if (sql.startsWith('SELECT id, remain')) return batches.filter((b) => b.remain > 0);
      batchQ.push([sql.replace(/\s+/g, ' '), params]);
      const b = batches.find((x) => x.id === params[1]);
      if (sql.includes('remain + $1')) { b.remain += params[0]; return { rowCount: 1 }; }   // 冲正：还回去
      if (b.remain >= params[0]) { b.remain -= params[0]; return { rowCount: 1 }; }
      return { rowCount: 0 };
    },
  };
  class Insufficient extends Error { constructor(need) { super(`insufficient ${need}`); } }
  const m = load('NODE-750', ['deduct', 'refund'], { Insufficient, db: {
    transaction: async (fn) => { staging = []; const snap = batches.map((b) => b.remain);
      try { const r = await fn(tx); ledger.push(...staging); return r; }
      catch (e) { batches.forEach((b, i) => { b.remain = snap[i]; }); throw e; }   // 事务失败：回滚
      finally { staging = null; } },
    query: async (sql, params) => ledger.filter((l) => l.refKey === params[0] && l.type === params[1]),
  } });
  let st = await m.deduct('u1', 30, 'k1');
  ok(st.status === 'OK' && batches[0].remain === 70 && ledger.filter((l) => l.type === 'DEDUCT_DETAIL').length === 1 && ledger.at(-1).batchId === 'b1' && ledger.at(-1).delta === -30, 'FEFO：先扣最早过期的批次，写明细流水');
  st = await m.deduct('u1', 10, 'k1');
  ok(st.status === 'DUPLICATE' && batches[0].remain === 70, '同一 idemKey 重放：DUPLICATE，不重复扣');
  ok(await H.throws(() => m.deduct('u1', 500, 'k2')) === 'insufficient 380' && !ledger.some((l) => l.idemKey === 'k2'), '余额不足：整体回滚，幂等流水也一起回滚');
  st = await m.deduct('u1', 20, 'k2');
  ok(st.status === 'OK' && batches[0].remain === 50, '上一次失败没烧掉 idemKey：同一个 idemKey 补足后重试能成功');
  await m.refund('k1');
  ok(batches[0].remain === 80 && ledger.at(-1).type === 'REFUND' && ledger.at(-1).batchId === 'b1' && ledger.at(-1).delta === 30 && ledger.at(-1).refKey === 'k1', '冲正：定位原批次，积分还回去，写冲正流水');
});

await T('NODE-751 风控求值器（修前热更新那行是顶层片段：ruleSetSwap 没定义，还给未声明的变量赋值）', async () => {
  const audits = []; let handler; let evName;
  const times = []; let throwOn = null;
  const m = load('NODE-751', ['evaluate', 'createRuleEngine'], { require: realReq, ruleSetSwap: { on: (ev, fn) => { evName = ev; handler = fn; } }, audit: (o) => { audits.push(o); }, performance: { now: () => (times.length ? times.shift() : 0) }, evalExpr: (cond, s) => { if (cond === throwOn) throw new Error('bad rule'); return s.flags.includes(cond); } });
  const rules = [{ id: 'r2', priority: 2, cond: 'vip', action: 'ALLOW', reasonKey: 'ok' }, { id: 'r1', priority: 1, cond: 'risk', action: 'BLOCK', reasonKey: 'risk.high' }];
  let r = m.evaluate({ flags: ['risk'] }, { rules });
  ok(r.action === 'BLOCK' && r.reason === 'risk.high' && r.matchedRule === 'r1' && r.evaluated.length === 0, '高优先级规则命中即决：action / reason / matchedRule 三件套');
  r = m.evaluate({ flags: [] }, { rules });
  ok(r.action === 'PASS' && r.reason === 'no-match' && r.evaluated.map((e) => e.rule).join() === 'r1,r2', '都没命中：PASS，留下求值轨迹');
  throwOn = 'risk';
  r = m.evaluate({ flags: ['vip'] }, { rules });
  ok(r.matchedRule === 'r2' && r.evaluated[0].error === 'bad rule', '坏规则：跳过，不影响其他规则');
  throwOn = null; times.push(0, 10, 60, 0);
  r = m.evaluate({ flags: [] }, { rules }, { budgetMs: 50 });
  ok(r.action === 'PASS' && r.evaluated.at(-1).rule === 'r2' && r.evaluated.at(-1).skipped === 'BUDGET', '超出时间预算：剩下的规则不再求值，标记后交给异步模型');
  const v1 = { version: 1, rules: [{ id: 'a', priority: 1, cond: 'risk', action: 'BLOCK', reasonKey: 'k' }] };
  const eng = m.createRuleEngine(v1);
  ok(eng.version === 1 && eng.evaluate({ flags: ['risk'] }).matchedRule === 'a', '规则引擎：用当前快照求值');
  handler({ version: 2, rules: [{ id: 'b', priority: 1, cond: 'risk', action: 'REVIEW', reasonKey: 'k' }] });
  ok(evName === 'change' && eng.version === 2 && audits[0].ver === 2 && eng.evaluate({ flags: ['risk'] }).matchedRule === 'b', '规则集变更：整份快照替换并审计');
});

await T('NODE-752 开放平台验签（修前 await 写在非 async 函数里，语法错；签名长度不等时 timingSafeEqual 抛 RangeError 而不是 AUTH-004）', async () => {
  const now = Date.now(); const nonces = new Set(); const crypto = require('node:crypto');
  const apps = { ak: { secret: 'S', scopes: ['r'] }, banned: { banned: true } };
  const sha256 = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
  const hmac = (secret, s) => crypto.createHmac('sha256', secret).update(s).digest('hex');
  class AppError extends Error { constructor(code, msg, extra) { super(code); this.msg = msg; Object.assign(this, extra); } }
  const m = load('NODE-752', ['verifySignature', 'canonicalize'], { apps, redis: { set: async (k) => { if (nonces.has(k)) return null; nonces.add(k); return 'OK'; } }, AppError, Date: { now: () => now }, sha256, hmac, timingSafeEqual: crypto.timingSafeEqual });
  ok(m.canonicalize({ b: 1, a: 2, c: { d: 1 } }) === '{"a":2,"b":1,"c":{"d":1}}', '规范化：键排序后序列化');
  const signFor = (o) => hmac('S', `${o.appKey}\n${o.ts}\n${o.nonce}\n${sha256(m.canonicalize(o.body))}`);
  const good = { appKey: 'ak', ts: now - 1000, nonce: 'n1', body: { b: 1, a: 2 } };
  ok((await m.verifySignature({ ...good, sign: signFor({ ...good, body: { a: 2, b: 1 } }) })) === apps.ak, '签名正确（参数顺序不同、摘要相同）：放行并返回 app');
  ok(await H.throws(() => m.verifySignature({ appKey: 'nope', ts: now, nonce: 'x', sign: 'a', body: {} })) === 'AUTH-001' && await H.throws(() => m.verifySignature({ appKey: 'banned', ts: now, nonce: 'x', sign: 'a', body: {} })) === 'AUTH-001', 'appKey 无效或被封：AUTH-001');
  const old = { appKey: 'ak', ts: now - 6 * 60_000, nonce: 'n2', body: {} };
  ok(await H.throws(() => m.verifySignature({ ...old, sign: signFor(old) })) === 'AUTH-002', '时间戳超出 ±5min：AUTH-002');
  ok(await H.throws(() => m.verifySignature({ ...good, sign: signFor(good) })) === 'AUTH-003', '同一 nonce 再来：AUTH-003（重放防御）');
  ok(await H.throws(() => m.verifySignature({ ...good, ts: now, nonce: 'n3', sign: 'short' })) === 'AUTH-004', '签名长度不对：也是 AUTH-004（不抛 RangeError）');
  ok(await H.throws(() => m.verifySignature({ ...good, ts: now, nonce: 'n4', sign: 'f'.repeat(64) })) === 'AUTH-004', '签名内容不对：AUTH-004');
});

await T('NODE-753 配置热更（修前 components 没存，第一次推送就 TypeError；snapshotOld 方法不存在，审计完就崩、新配置永远不生效）', async () => {
  const alerts = []; const audits = []; const reloads = []; const restarts = [];
  const mkSchema = (ok) => ({ safeParse: (raw) => (ok ? { success: true, data: raw } : { success: false, error: { issues: ['bad'] } }) });
  const comp = (name) => ({ name, reload: (diff, data) => { reloads.push([name, diff, data]); } });
  const hot = [comp('a')]; const cold = [comp('db')];
  const m = load('NODE-753', ['HotConfig'], { diffConfig: (from, to) => ({ from, to }), markNeedsRestart: (c) => { restarts.push(c.name); }, alert: (o) => { alerts.push(o); }, audit: (o) => { audits.push(o); } });
  const hc = new m.HotConfig(mkSchema(true), { hotReload: hot, needsRestart: cold });
  hc.onPush({ rate: 1 });
  ok(hc.current.rate === 1 && reloads[0][0] === 'a' && reloads[0][1].to.rate === 1 && restarts.join() === 'db' && audits.length === 1, '好配置：热更组件回调、重启类标记、审计、生效');
  hc.onPush({ rate: 2 });
  ok(hc.current.rate === 2 && hc.snapshots.length === 1 && hc.snapshots[0].rate === 1, '推第二版：旧值进快照栈');
  hc.schema = mkSchema(false); hc.onPush({ rate: 999 });
  ok(hc.current.rate === 2 && alerts[0].type === 'BAD_CONFIG' && hc.snapshots.length === 1, '坏配置：拒绝并保留旧值，不进快照');
  ok(hc.rollback() === true && hc.current.rate === 1 && reloads.at(-1)[0] === 'a' && reloads.at(-1)[1].to.rate === 1 && audits.at(-1).rollback === true, '回滚：回到上一版并让热更组件重载');
  ok(hc.rollback() === false && hc.current.rate === 1, '没有更早的快照：回滚返回 false，值不变');
  hot.push({ name: 'boom', reload: () => { throw new Error('x'); } }); hc.schema = mkSchema(true);
  hc.onPush({ rate: 5 });
  ok(hc.current.rate === 5 && alerts[1].type === 'RELOAD_FAIL' && alerts[1].comp === 'boom' && reloads.at(-1)[0] === 'a', '单个组件 reload 抛错：隔离，不影响其他组件和生效');
});

H.done(15);
})();
