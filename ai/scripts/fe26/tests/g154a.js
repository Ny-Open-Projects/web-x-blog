// g154 行为断言 A 段：NODE-839 ~ NODE-855（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g154a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
const jsonRes = () => { const r = mkRes(); r.set = (k, v) => { r.headers[k] = v; return r; }; r.json = (o) => { r.body = o; }; return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-839 数据归档（修前把 pg 的查询结果当数组用——rows.length 恒为 undefined，一张都归不了档；删热表用的 rows.ids 不存在；对账拿归档库总数比本轮归档数——归档库里有历史数据时永远对不上；检索路由是顶层片段，req.query 整个交给检索后端）', async () => {
  const alerts = []; const marked = []; const dels = []; let lose = false;
  let hot = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, ts: 1000 + i }));
  let archived = [];
  const db = { query: async (sql, params) => {
    if (sql.startsWith('SELECT')) return { rows: hot.filter((r) => r.ts < params[0] && r.id > params[1]).slice(0, 1000) };
    dels.push([sql, params]);
    for (const id of params[0]) hot = hot.filter((r) => r.id !== id);
    return { rowCount: params[0].length };
  } };
  const searches = [];
  const archiveDb = { count: async () => 100 + archived.length, insert: async (t, rows) => { archived.push(...(lose ? rows.slice(1) : rows)); }, search: async (q) => { searches.push(q); return { got: q }; } };
  const m = load('NODE-839', ['archiveTask', 'mountArchiveRoutes'], { daysAgo: () => 1002, db, archiveDb, sleep: async () => {}, alert: async (o) => alerts.push(o), markArchived: async (...a) => marked.push(a), auditRole: () => 'AUDIT' });
  const r = await m.archiveTask('orders');
  ok(r.archived === 2 && r.verify === true && hot.length === 5 && dels.length === 1 && dels[0][1].join() === '1,2' && dels[0][0].includes('= ANY($1)') && archived.length === 2 && marked.length === 1 && marked[0][0] === 'orders' && marked[0][2] === 2, '冷数据分批迁到归档库、删热表、行数对账通过、记下保留期起点');
  hot = [{ id: 5, ts: 1 }]; lose = true;
  const r2 = await m.archiveTask('orders', { olderThan: 30 });
  ok(r2.archived === 1 && r2.verify === false && alerts[0].type === 'ARCHIVE_VERIFY_FAIL' && alerts[0].table === 'orders', '归档少写了行：对账不过，告警');
  ok(await H.throws(() => m.archiveTask('orders; DROP TABLE x')) === 'TABLE_BLOCKED:orders; DROP TABLE x', '表名只认白名单');
  const app = expressApp(); m.mountArchiveRoutes(app);
  const route = app.routes.get[0];
  ok(route.p === '/archive/search' && route.stack[0] === 'AUDIT', '检索接口挂在鉴权后面');
  const run = async (query) => { const res = jsonRes(); await route.stack[1]({ query }, res); return res; };
  const res = await run({ table: 'secret_keys', from: 1, to: 2 });
  ok(res.code === 400 && res.body.code === 'TABLE_BLOCKED' && searches.length === 0, '不在白名单的表：400，不往后端送');
  const res2 = await run({ table: 'orders', from: '1', to: '2', evil: 'x' });
  ok(res2.body.got.table === 'orders' && res2.body.got.from === 1 && res2.body.got.to === 2 && !('evil' in res2.body.got), '只收白名单里的参数');
});

await T('NODE-840 失效广播（修前订阅回调里的 this 不是返回对象——lastSeq 是 undefined，空洞检测永远不触发，resync 也不存在；畸形消息直接把监听器带崩；重连补漏同样调不到；批量合并只合了一次调用里的键，高频失效还是一条一广播）', async () => {
  const dels = []; const pubs = []; const subs = []; let pubDown = false;
  const redis = { del: async (...k) => { dels.push(k); }, publish: async (ch, raw) => { if (pubDown) throw new Error('pub down'); pubs.push(JSON.parse(raw)); } };
  const redisSub = new EventEmitter(); redisSub.subscribe = (ch) => subs.push(ch);
  const m = load('NODE-840', ['invalidateBus'], { redis, redisSub });
  const bus = m.invalidateBus({ batchWindowMs: 15 });
  const p1 = bus.invalidate('a', 'b'); const p2 = bus.invalidate('b', 'c');
  ok(dels.length === 0 && pubs.length === 0, '同一个短窗口里的失效先攒着');
  await Promise.all([p1, p2]);
  ok(dels.length === 1 && dels[0].slice().sort().join() === 'a,b,c' && pubs.length === 1 && pubs[0].seq === 1 && pubs[0].keys.slice().sort().join() === 'a,b,c', '合并成一次 del + 一条广播（键去重）');
  const l1 = new Map([['a', 1], ['b', 1], ['x', 1]]); let clears = 0;
  bus.subscribe({ delete: (k) => l1.delete(k), clear: async () => { clears++; l1.clear(); } });
  ok(subs.join() === 'cache:inv', '订阅失效频道');
  redisSub.emit('message', 'cache:inv', JSON.stringify({ keys: ['a'], seq: 1 }));
  ok(!l1.has('a') && l1.has('b') && l1.size === 2 && clears === 0, '正常消息：只删消息里的键');
  redisSub.emit('message', 'cache:inv', '{not json');
  ok(clears === 0, '畸形消息：丢掉，不带崩监听器');
  await bus.invalidate('b');
  ok(pubs[1].seq === 2, '第二次广播 seq 递增');
  redisSub.emit('message', 'cache:inv', JSON.stringify({ keys: ['x'], seq: 5 }));
  ok(clears === 1 && l1.size === 0, 'seq 空洞：全量 resync（清空本地缓存）');
  redisSub.emit('message', 'cache:inv', JSON.stringify({ keys: ['zz'], seq: 6 }));
  ok(clears === 1, '没有空洞就不 resync');
  redisSub.emit('reconnect');
  ok(clears === 2, '重连：补漏（再清一遍）');
  pubDown = true;
  ok(await H.throws(() => bus.invalidate('q')) === 'pub down', '广播失败：调用方拿得到错误');
});

await T('NODE-841 降级矩阵（修前函数没有返回值——apply 是内部函数，外面拿不到；只执行目标档位自己的动作，中间档位的动作被跳过；matrix[next] 是数组，.notDrilled 永远是假；熔断自动升档也走签名校验，没有签名就被拒；降档没有还原动作）', async () => {
  const exec = []; const rev = []; const audits = []; const warns = [];
  const matrix = { L1: ['close-rec'], L2: ['close-comment'], L3: ['static-home'], L4: ['read-only'], autoRules: { pay: { level: 'L2' } }, notDrilled: ['L4'] };
  const mk = () => { const breaker = new EventEmitter(); const m = load('NODE-841', ['degradeExecutor'], { breaker, verifySig: (s) => s === 'good', execute: (a) => exec.push(a), revert: (a) => rev.push(a), audit: async (o) => audits.push(o), warn: (s) => warns.push(s) }); return { ex: m.degradeExecutor(matrix), breaker }; };
  const { ex } = mk();
  ok((await ex.apply('L2', { source: 'manual' })).rejected === 'BAD_SIGNATURE' && (await ex.apply('L2', { source: 'manual', signature: 'bad' })).rejected === 'BAD_SIGNATURE' && ex.getLevel() === 'L0' && exec.length === 0, '人工变更必须带有效签名');
  const r = await ex.apply('L2', { source: 'manual', signature: 'good' });
  ok(r.applied === 'L2' && r.prev === 'L0' && exec.join() === 'close-rec,close-comment' && audits.at(-1).source === 'manual', 'L0 升到 L2：L1、L2 的动作都执行（档位继承）');
  ok((await ex.apply('L1', { source: 'manual', signature: 'good' })).rejected === 'ONLY_EXPLICIT_ROLLBACK' && ex.getLevel() === 'L2', '只升不降：降档要显式 rollback');
  ok((await ex.apply('L2', { source: 'manual', signature: 'good' })).unchanged === true && exec.length === 2, '同一档重复下发：不重复执行');
  const rb = await ex.rollback('L1', { source: 'manual', signature: 'good' });
  ok(rb.applied === 'L1' && rev.join() === 'close-comment' && ex.getLevel() === 'L1', '显式 rollback：离开的档位还原');
  await ex.apply('L4', { source: 'manual', signature: 'good' });
  ok(exec.slice(2).join() === 'close-comment,static-home,read-only' && warns.join() === 'L4 未演练（SCN-861）', '跨多档升级：中间档位的动作也执行；未演练档位告警');
  await ex.rollback('L0', { source: 'manual', signature: 'good' });
  ok(rev.slice(1).join() === 'read-only,static-home,close-comment,close-rec', '回到底档：从高到低逐档还原');
  ok((await ex.apply('L9', { source: 'manual', signature: 'good' })).rejected === 'UNKNOWN_LEVEL', '不认识的档位：拒');
  const auto = mk();
  auto.breaker.emit('open', { target: 'pay' }); await H.tick();
  ok(auto.ex.getLevel() === 'L2' && exec.slice(5).join() === 'close-rec,close-comment' && audits.at(-1).source === 'auto-breaker', '熔断 open：自动升档，不需要签名');
  auto.breaker.emit('open', { target: 'nope' }); await H.tick();
  ok(auto.ex.getLevel() === 'L2' && exec.length === 7, '没配自动规则的下游：不升档');
});

await T('NODE-842 虚拟排队（修前 cron 是顶层片段、写法 */500ms；rate = capacityPerSec 给未声明的变量赋值；permits 为 0 时 zrange(key, 0, -1) 把整条队列放出去；removeQueue 不存在；token 没带出接口、也不绑活动；position 里的 rank 少传一个参数）', async () => {
  const z = new Map(); const str = new Map(); const pubs = [];
  const zset = (k) => z.get(k) ?? z.set(k, new Map()).get(k);
  const redis = { zadd: async (k, score, u) => { if (zset(k).has(u)) return 0; zset(k).set(u, score); return 1; },
    zrank: async (k, u) => { const i = [...zset(k).keys()].indexOf(u); return i < 0 ? null : i; },
    zrange: async (k, a, b) => [...zset(k).keys()].slice(a, b === -1 ? undefined : b + 1),
    zrem: async (k, u) => zset(k).delete(u),
    exists: async (k) => (str.has(k) ? 1 : 0),
    setex: async (k, ttl, v) => str.set(k, { v, ttl }), get: async (k) => str.get(k)?.v ?? null, del: async (k) => str.delete(k),
    publish: async (ch, u) => pubs.push([ch, u]) };
  let credits = 0;
  const tokenBucket = { take: async (rate) => { credits += rate; const n = Math.floor(credits); credits -= n; return n; } };
  const m = load('NODE-842', ['joinQueue', 'admitNext', 'position', 'startAdmitter'], { redis, tokenBucket, signToken: (s) => `tok(${s})`, logger: { error: () => {} }, capacityPerSec: 10 });
  const a = await m.joinQueue('act', 'u1'); const b = await m.joinQueue('act', 'u2');
  ok(a.position === 1 && a.token === 'tok(act:u1)' && a.ttl === 600 && b.position === 2 && str.get('qt:act:u1').ttl === 600, '排队登记：先到先得，token 绑活动 + 用户，10 分钟');
  const again = await m.joinQueue('act', 'u1');
  ok(again.position === 1 && again.token === undefined && zset('queue:act').size === 2, '重复登记：位置照给，不重复入队、不重发 token');
  ok((await m.admitNext('act', 0)).length === 0 && zset('queue:act').size === 2 && pubs.length === 0, '这一拍没令牌：一个都不放（不会把整条队列放出去）');
  await m.admitNext('act', 0.4); await m.admitNext('act', 0.4);
  const first = await m.admitNext('act', 0.4);
  ok(first.join() === 'u1' && pubs[0][0] === 'admit:act' && pubs[0][1] === 'u1' && !str.has('qt:act:u1') && [...zset('queue:act').keys()].join() === 'u2', '令牌桶恒速放行：队首放行、通知、出队、token 用掉');
  await str.delete('qt:act:u2');                        // token 过期
  ok((await m.admitNext('act', 5)).length === 0 && zset('queue:act').size === 0, 'token 过期：自动出队，不放行');
  await m.joinQueue('act', 'u3'); const c = await m.joinQueue('act', 'u4');
  str.set('qt:act:u8', { v: 'v8' });
  const pos = await m.position('act', 'u4', c.token);
  ok(pos.pos === 2 && pos.eta === 100, '位置查询 + ETA：前面一个人、每秒 10 个 → 约 100ms');
  ok((await m.position('act', 'u4', 'forged')).error === 'TOKEN_EXPIRED' && (await m.position('act', 'u9', 'x')).error === 'TOKEN_EXPIRED' && (await m.position('act', 'u8', 'v8')).error === 'NOT_IN_QUEUE', 'token 不对：不给查；不在队列里也说清楚');
  const stop = m.startAdmitter('act', () => 2, 5);
  await sleep(60); stop();
  ok(pubs.length >= 3 && pubs.slice(1).every((p) => p[0] === 'admit:act') && zset('queue:act').size === 0, '恒速放行循环：按下游容量给速率，可停');
  const n = pubs.length; await sleep(30);
  ok(pubs.length === n, '停了就不再放行');
});

await T('NODE-843 熔断配置中心（修前 configCenter.on 是顶层片段；getBreaker 每次都 new 一个 breaker 却不存回去——每次调用都是新实例，失败计数攒不起来；评分点的灰度生效与演练验证没有代码）', async () => {
  const made = []; const alerts = []; const audits = [];
  class CircuitBreaker { constructor(p) { this.params = p; this.updates = []; made.push(this); } updateParams(c) { this.updates.push(c); this.params = c; } }
  const cfgCenter = new EventEmitter(); let drillOk = true;
  const m = load('NODE-843', ['createBreakerConfigCenter'], { validBreakerCfg: (c) => c && typeof c === 'object' && c.errorRate > 0 && c.errorRate < 1, DEFAULT: { errorRate: 0.5 }, CircuitBreaker, audit: async (o) => audits.push(o), alert: (o) => alerts.push(o) });
  const c = m.createBreakerConfigCenter(cfgCenter, { instanceId: 'i-1', drill: async () => drillOk });
  const b1 = c.getBreaker('a'); const b2 = c.getBreaker('a');
  ok(b1 === b2 && made.length === 1 && b1.params.errorRate === 0.5, '同一个接口拿到的是同一个 breaker；没配的用默认参数');
  cfgCenter.emit('breaker-config', { a: { errorRate: 0.3, rolloutPct: 100 }, b: 'bad' }); await H.tick(); await H.tick();
  ok(b1.updates.length === 1 && b1.updates[0].errorRate === 0.3 && c.configs.get('a').errorRate === 0.3 && alerts[0].type === 'BAD_BREAKER_CFG' && alerts[0].api === 'b' && audits.length === 1 && audits[0].api === 'a', '热更：运行中的 breaker 更新参数、记审计；不合法的配置拒掉并告警');
  cfgCenter.emit('breaker-config', { a: { errorRate: 0.4, rolloutPct: 0 } }); await H.tick();
  ok(c.configs.get('a').errorRate === 0.3 && b1.updates.length === 1, '灰度 0%：这个实例不生效');
  drillOk = false;
  cfgCenter.emit('breaker-config', { a: { errorRate: 0.4, rolloutPct: 100 } }); await H.tick(); await H.tick();
  ok(c.configs.get('a').errorRate === 0.3 && b1.updates.at(-1).errorRate === 0.3 && alerts.at(-1).type === 'BREAKER_CFG_DRILL_FAIL', '演练验证不过：回滚到上一版配置并告警');
  drillOk = true;
  cfgCenter.emit('breaker-config', { c: { errorRate: 0.2 } }); await H.tick();
  ok(c.getBreaker('c').params.errorRate === 0.2, '新接口的配置生效');
});

await T('NODE-844 接口灰度（修前路由表在模块顶层直接引用 createV1 这些处理函数——加载即 ReferenceError；依赖是否就绪看的是不存在的 canaryActive；单接口回滚与收敛没有入口）', async () => {
  const handlers = { createV1: () => 'v1c', createV2: () => 'v2c', detailV1: () => 'v1d', detailV2: () => 'v2d' };
  const m = load('NODE-844', ['routeGray', 'setRollout'], { handlers, graySplit: (id, { layer }) => id === 'u1' || (id === 'u3' && layer === 'api:/order/v2/create'), stableHandler: (req) => `stable:${req.route.path}` });
  const go = (path, id) => m.routeGray({ route: { path }, user: { id } });
  ok(go('/other', 'u1') === 'stable:/other' && go('/order/v2/create', 'u2') === 'v1c' && go('/order/v2/create', 'u1') === 'v2c', '没有灰度配置走 stable；稳定哈希分流');
  ok(go('/order/v2/detail', 'u1') === 'v2d' && go('/order/v2/detail', 'u3') === 'v1d', '依赖声明：上游对这个用户没放开新版本，本接口也走 stable');
  ok(m.setRollout('/order/v2/create', 0) === true && go('/order/v2/create', 'u1') === 'v1c' && go('/order/v2/detail', 'u1') === 'v1d' && m.setRollout('/order/v2/create', 100) === true && go('/order/v2/create', 'u2') === 'v2c' && m.setRollout('/nope', 1) === false, '单接口回滚（pct 0，依赖它的接口跟着回 stable）与收敛（pct 100）');
});

await T('NODE-845 读模型投影（修前消费与路由是顶层片段；重放时 events.forEach(applyToProjection) 既没等、applyToProjection 也不存在——投影没建完就标 fresh；重放期间实时事件照常写入，incr 被重复累加；查询里的 projection.lag(name) 的 name 不存在；req.query 整个交给查询）', async () => {
  const tables = new Map(); const versions = new Map(); const queries = []; const fresh = []; const reports = [];
  const tbl = (n) => tables.get(n) ?? tables.set(n, new Map()).get(n);
  const K = JSON.stringify;
  let lag = 1200;
  const projection = {
    upsert: async (t, key, { incr, push }) => { const cur = tbl(t).get(K(key)) ?? { sum: 0, list: [] }; if (incr) cur.sum += incr; if (push) cur.list.push(push); tbl(t).set(K(key), cur); },
    clear: async (t) => tables.delete(t), setVersion: async (t, v) => versions.set(t, v), version: async (t) => versions.get(t),
    swap: async (a, b) => { tables.set(a, tables.get(b)); versions.set(a, versions.get(b)); tables.delete(b); },
    lag: async () => lag, query: async (name, filter) => { queries.push([name, filter]); return { rows: tbl(name).size }; },
  };
  const consumer = new EventEmitter(); const app = expressApp();
  const events = [1, 2, 3].map((i) => ({ ts: 86400000 + i, amount: 10 * i, userId: `u${i}`, orderId: `o${i}` }));
  const live = { ts: 86400000 + 5000, amount: 7, userId: 'u9', orderId: 'o9' };
  const day = Math.floor((86400000 + 1) / 86400000);
  let mid = null;
  const db = { streamEvents: async (name, cb) => { await cb(events.slice(0, 2)); if (mid) mid(); await cb(events.slice(2)); } };
  const m = load('NODE-845', ['installProjection'], { projection, dayOf: (ts) => Math.floor(ts / 86400000), db, report: (o) => reports.push(o), markProjectionFresh: async (n) => fresh.push(n) });
  const { rebuildProjection } = m.installProjection(consumer, app);
  consumer.emit('order.paid', events[0]); await H.tick();
  ok(tbl('sales_by_day').get(K({ day })).sum === 10 && tbl('user_orders').get(K({ userId: 'u1' })).list.join() === 'o1', '事件消费：各投影各写各的');
  mid = () => consumer.emit('order.paid', live);
  const rb = await rebuildProjection('sales_by_day');
  ok(rb.applied === 3 && fresh.join() === 'sales_by_day' && versions.get('sales_by_day') === 1 && !tables.has('sales_by_day#rebuild') && reports.at(-1).applied === 3, '重放重建：逐条写进影子表、带上版本、原子切换后才标 fresh');
  ok(tbl('sales_by_day').get(K({ day })).sum === 67 && tbl('user_orders').get(K({ userId: 'u1' })).list.join() === 'o1' && tbl('user_orders').get(K({ userId: 'u9' })).list.join() === 'o9' && !tbl('user_orders').has(K({ userId: 'u2' })), '重建期间的实时事件先攒着、切换后补上；重放只写正在重建的投影（不重复累加）');
  mid = null;
  const p1 = rebuildProjection('sales_by_day'); const p2 = rebuildProjection('sales_by_day');
  ok((await p2).skipped === 'IN_PROGRESS' && (await p1).applied === 3 && tbl('sales_by_day').get(K({ day })).sum === 60, '同一个投影同时只重建一次');
  const route = app.routes.get[0];
  const res = jsonRes();
  await route.stack[0]({ query: { from: 1, to: 2, evil: 'x' } }, res);
  ok(route.p === '/stats/sales' && res.code === 200 && res.body.rows === 1 && res.body.freshness === 1200 && queries.at(-1)[0] === 'sales_by_day' && !('evil' in queries.at(-1)[1]) && queries.at(-1)[1].from === 1, '查询带 freshness；查询条件只收白名单字段');
  versions.set('sales_by_day', 0);                      // schema 版本落后
  await route.stack[0]({ query: {} }, jsonRes());
  await H.tick(); await H.tick();
  ok(versions.get('sales_by_day') === 1 && fresh.length === 3, '读到旧版本：后台自动重放重建');
  let release; const gate = new Promise((r) => { release = r; });
  const origClear = projection.clear; projection.clear = async (t) => { if (gate) await gate; return origClear(t); };
  versions.set('sales_by_day', 0);
  const pr = route.stack[0]({ query: {} }, jsonRes());
  await H.tick();
  const res2 = jsonRes();
  await route.stack[0]({ query: {} }, res2);
  ok(res2.code === 503 && res2.body.code === 'PROJECTION_REBUILDING' && res2.headers['Retry-After'] === 5, '重建进行中：查询回 503 + Retry-After');
  release(); await pr; projection.clear = origClear;
});

await T('NODE-846 自适应限流（修前构造器没有 this.inflight——undefined 自增是 NaN，NaN > 阈值恒假，永远不拒绝；minRT / maxQPS 是历史极值不是滑窗，负载回落后容量不会回升；QPS（每秒）直接乘毫秒，容量虚高一千倍；与固定配额的组合只有一句注释）', async () => {
  let qps = 200; let eld = 10;
  const m = load('NODE-846', ['AdaptiveLimiter'], { windowQPS: () => qps, eldP99: () => eld });
  const l = new m.AdaptiveLimiter();
  ok(l.inflight === 0 && l.onRequest(20).allowed === true && l.inflight === 1 && l.cur === 80, '首个样本：容量 = 200 QPS × 20ms ÷ 1000 = 4，一步最多 ±20%（100 → 80）');
  l.done();
  ok(l.inflight === 0, 'done 归还');
  qps = 100;
  const hi = new m.AdaptiveLimiter({ windowSize: 1 });
  for (let i = 0; i < 10; i++) hi.onRequest(1000);     // 每个请求 1s：容量 = 100 QPS × 1s = 100
  ok(hi.cur === 100, '容量 = maxQPS × minRT：100 QPS × 1s = 100 个并发');
  for (let i = 0; i < 10; i++) hi.done();               // 前面探测容量的请求都归还
  let allowed = 0;
  for (let i = 0; i < 150; i++) if (hi.onRequest(1000).allowed) allowed++;
  ok(allowed === 100 && hi.inflight === 100 && hi.onRequest(1000).reason === 'OVERLOAD', '在途超过容量：拒绝');
  for (let i = 0; i < 100; i++) hi.done();
  eld = 150;
  ok(hi.onRequest(1000).reason === 'OVERLOAD' && hi.inflight === 0, '事件循环延迟超限：同样拒绝（在途数不涨）');
  eld = 10;
  const re = new m.AdaptiveLimiter({ windowSize: 3 });
  for (let i = 0; i < 10; i++) re.onRequest(1000);
  const loaded = re.cur;
  for (let i = 0; i < 10; i++) re.onRequest(100);      // 负载回落：RT 100ms
  const recovered = re.cur;
  for (let i = 0; i < 10; i++) re.onRequest(1000);     // 又慢回去
  ok(loaded === 100 && recovered < loaded && re.cur > recovered && re.cur <= 100, '滑窗：负载回落容量自己降下来，再慢回去再升上去（每步 ≤ ±20%）');
  const quota = new m.AdaptiveLimiter({ quota: { tryTake: () => false } });
  ok(quota.onRequest(10).reason === 'QUOTA' && quota.inflight === 0, '与固定配额组合：前一层不放行，后面不看');
});

await T('NODE-847 SQL 防御（修前运行时审计查 SQL 文本里的 ${ 和反引号拼接——模板插值到运行时早已替换完，这两个特征永远查不到；CI 扫描把整个文件源码打进失败信息、没有行号；db.on 是顶层片段；列名没有白名单，白名单变更不留痕）', async () => {
  const alerts = []; const fails = []; const audits = [];
  const db = new EventEmitter();
  const m = load('NODE-847', ['installSqlAudit', 'scanSources', 'safeTable', 'safeColumn', 'allowTable', 'ALLOWED_TABLES'], { extractUserInputTokens: (b) => b ?? [], captureStack: () => 'STACK#42', appearsAsIdentifier: (sql, t) => sql.includes(t), alert: (o) => alerts.push(o), fail: (msg) => fails.push(msg), audit: async (o) => audits.push(o) });
  m.installSqlAudit(db);
  const evil = "Robert'); DROP TABLE students;--";
  db.emit('query', { sql: 'SELECT * FROM t WHERE name = $1', bindings: [evil] });
  ok(alerts.length === 0, '参数化查询：值只在绑定位，不报');
  db.emit('query', { sql: `SELECT * FROM t WHERE name = '${evil}'`, bindings: [evil] });
  ok(alerts.length === 2 && alerts[0].type === 'SQL_CONCAT_SUSPECT' && alerts[0].stack === 'STACK#42' && alerts[1].type === 'SQL_INJECT_SUSPECT', '值出现在 SQL 文本里：拼接 + 注入特征，两条都报');
  db.emit('query', { sql: 'SELECT 1 LIMIT 1', bindings: [1] });
  ok(alerts.length === 2, '短数字绑定碰巧出现在 SQL 里（LIMIT 1）不算拼接');
  const sources = { 'a.js': 'const q = 1;\nconst s = db.query(`SELECT * FROM t WHERE id = ${id}`);', 'b.js': "db.query('SELECT * FROM t WHERE a = ' + x)", 'c.js': 'db.query($1 ..., [id])' };
  const hits = m.scanSources(sources);
  ok(hits.length === 2 && hits[0].file === 'a.js' && hits[0].line === 2 && fails.join() === 'SQL 拼接: a.js:2,SQL 拼接: b.js:1', 'CI 扫描：模板插值与字符串拼接都抓得到，带文件和行号');
  ok(m.safeTable('orders') === 'orders' && (await H.throws(() => m.safeTable('users'))) === 'TABLE_BLOCKED', '表名白名单');
  await m.allowTable('users', { by: 'ops' });
  ok(m.safeTable('users') === 'users' && audits[0].type === 'TABLE_WHITELIST_ADD' && audits[0].by === 'ops' && (await H.throws(() => m.allowTable('bad name'))) === 'BAD_TABLE_NAME', '白名单变更：只收合法标识符，变更留痕');
  ok(m.safeColumn('orders', 'status') === 'status' && (await H.throws(() => m.safeColumn('orders', 'secret'))) === 'COLUMN_BLOCKED' && (await H.throws(() => m.safeColumn('nope', 'id'))) === 'TABLE_BLOCKED', '列名白名单');
});

await T('NODE-848 密钥轮换（修前 currentKid / prevKid 没声明、赋值即崩；验证时 kid 查不到就回落到上一把密钥——kid 路由形同虚设；sign 直接改传入的 payload；紧急轮换仍然等过渡期才停旧密钥；cron 是顶层片段）', async () => {
  let n = 0; const audits = []; let revoked = 0;
  const jwt = {
    sign: (payload, key, opts) => JSON.stringify({ payload, key, alg: opts.algorithm }),
    decode: (t) => { try { return JSON.parse(t).payload; } catch { return null; } },
    verify: (t, key, opts) => { const o = JSON.parse(t); if (o.key !== key) throw new Error('EJWT: bad signature'); return o.payload; },
  };
  const crons = [];
  const m = load('NODE-848', ['rotate', 'sign', 'verify', 'scheduleRotation', 'keys'], { jwt, generateKey: async () => `key-${++n}`, audit: async (o) => audits.push(o), crypto: realReq('node:crypto'), revokeAllSessions: async () => { revoked++; } });
  const payload = { sub: 'u1' };
  const r1 = await m.rotate({ graceMs: 30 });
  const t1 = m.sign(payload);
  ok(r1.prevKid === null && JSON.parse(t1).payload.kid === r1.kid && payload.kid === undefined && m.verify(t1).sub === 'u1', '新密钥签名；kid 写进 token 的副本，不改调用方的 payload');
  const r2 = await m.rotate({ graceMs: 30 });
  const t2 = m.sign(payload);
  ok(r2.prevKid === r1.kid && m.verify(t1).sub === 'u1' && m.verify(t2).sub === 'u1' && m.keys.size === 2, '过渡期：新旧两把都能验（零停机）');
  await sleep(50);
  ok(m.keys.size === 1 && (await H.throws(() => m.verify(t1))) === 'UNKNOWN_KID' && m.verify(t2).sub === 'u1', '过渡期结束：旧密钥删除，旧 token 报 UNKNOWN_KID');
  const forged = JSON.stringify({ payload: { sub: 'x', kid: 'nope' }, key: 'key-1' });
  ok((await H.throws(() => m.verify(forged))) === 'UNKNOWN_KID', 'kid 路由：token 声明的 kid 查不到就拒，不回落到别的密钥');
  ok(audits.map((a) => a.action).join() === 'ROTATE,ROTATE', '轮换审计');
  await Promise.all([m.rotate({ graceMs: 30 }), m.rotate({ graceMs: 30 })]);
  ok(audits.length === 4 && m.keys.size === 3, '并发轮换排队执行，不互相踩');
  const before = m.sign(payload);
  const em = await m.rotate({ emergency: true });
  ok(m.keys.size === 1 && (await H.throws(() => m.verify(before))) === 'UNKNOWN_KID' && revoked === 1 && audits.at(-1).action === 'EMERGENCY_ROTATE' && em.prevKid, '紧急轮换：旧密钥立刻停用（不等过渡期）、清掉所有会话');
  m.scheduleRotation((spec, fn) => crons.push([spec, fn]));
  ok(crons[0][0] === '0 0 */30 * *' && (await crons[0][1]()).kid && audits.length === 6 && audits.at(-1).action === 'ROTATE', '定期自动轮换（30 天）');
});

await T('NODE-849 敏感扫描（修前 scanDeep 没定义；手机号 / 身份证正则没有边界，13 位时间戳里也能截出一段；解析后的对象里键和值是两个字符串，密钥正则对不上；afterAll 是顶层片段，而且只断言 gate === PASS，不过的时候看不到是哪个字段；抓不到响应时门禁空跑通过）', async () => {
  let hook = null;
  const m = load('NODE-849', ['scanResponses', 'sensitiveScanGate'], { afterAll: (fn) => { hook = fn; return 'registered'; } });
  const body = { data: { list: [{ phone: '13812345678' }, { note: 'id 11010119900307123X' }, { ts: 1700000000000 }], meta: { api_key: 'abcdefghijklmnopqrstuvwxyz' } } };
  const r = await m.scanResponses([{ route: 'GET /a', body }]);
  ok(r.gate === 'BLOCK' && r.issues.map((i) => `${i.path}:${i.pattern}`).join() === '$.data.list[0].phone:phone,$.data.list[1].note:idcard,$.data.meta.api_key:secret', '深层扫描：嵌套 / 数组里的手机号、身份证、密钥字段；13 位时间戳不误报');
  ok(r.issues.every((i) => i.fix.includes('SCN-FIN-544')) && r.issues[2].api === 'GET /a' && r.issues[2].sample === 'abcdefghijklmnopqrstuvwxyz', '每条问题指到接口 + 字段路径，带修复指引');
  const r2 = await m.scanResponses([{ route: 'GET /b', body: JSON.stringify({ token: 'sk-live-abcdefghijklmnopqrstuvwxyz', note: 'tel 13912345678' }) }]);
  ok(r2.issues.length === 1 && r2.issues[0].path === '$.note', '字符串响应体先解析再扫');
  const raw = await m.scanResponses([{ route: 'GET /c', body: '"api_key":"abcdefghijklmnopqrstuvwxyzqwertyuiop"' }]);
  ok(raw.issues.length === 1 && raw.issues[0].pattern === 'secret', '解析不了的纯文本按正则扫');
  ok((await m.scanResponses([{ route: 'GET /d', body: { ok: true } }])).gate === 'PASS', '干净响应：PASS');
  const empty = await m.scanResponses([]);
  ok(empty.gate === 'BLOCK' && empty.issues[0].pattern === 'NO_CAPTURE', '一条响应都没抓到：不能空跑通过');
  ok(m.sensitiveScanGate([{ route: 'x', body: { ok: 1 } }]) === 'registered' && (await hook()) === undefined, 'CI 门禁挂到 afterAll：干净时通过');
  m.sensitiveScanGate([{ route: 'GET /a', body }]);
  const err = await H.throws(() => hook());
  ok(err.includes('敏感字段扫描未通过（3 处）') && err.includes('GET /a $.data.list[0].phone'), '不过的时候：把接口和字段逐条抛出来');
});

await T('NODE-850 指标隔离（修前四段都是顶层片段：metrics.push 里展开了没定义的 dims、versionPct / sum 不存在；占比校验用 === 100，浮点求和过不了）', async () => {
  const pushed = []; const warns = []; const labels = ['a1b2c3d4', 'a1b2c3d4', 'e5f6a7b8'];
  const stats = { v1: { p50: 120, samples: 300 }, v2: { p50: 100, samples: 50 } };
  const metrics = { push: (m, v, l) => pushed.push([m, v, l]), slice: async (mt, { version }) => stats[version], labels: async () => labels };
  const m = load('NODE-850', ['recordRequest', 'versionCompare', 'checkVersionCardinality', 'checkTrafficSplit'], { BUILD: { commit: 'a1b2c3d4e5f6' }, metrics, warn: (s) => warns.push(s) });
  m.recordRequest({ route: '/a', version: 'evil' });
  ok(pushed.length === 1 && pushed[0][0] === 'http_requests' && pushed[0][1] === 1 && pushed[0][2].version === 'a1b2c3d4' && pushed[0][2].route === '/a', '指标注入版本 label：取构建信息的 commit，请求带来的覆盖不了');
  const cmp = await m.versionCompare('v1', 'v2', 'latency');
  ok(cmp.a === 120 && cmp.b === 100 && cmp.delta === 20 && cmp.significant === false, '版本对比：v2 样本不够，不显著');
  stats.v2.samples = 200;
  ok((await m.versionCompare('v1', 'v2', 'latency')).significant === true, '两边样本都过百才算显著');
  ok((await m.checkVersionCardinality(5)).length === 2 && warns.length === 0 && (await m.checkVersionCardinality(1)).length === 2 && warns.length === 1, 'label 基数治理：活跃版本数超上限告警');
  ok(m.checkTrafficSplit({ v1: 60, v2: 40 }).ok === true && m.checkTrafficSplit({ a: 33.3, b: 33.3, c: 33.3 }).ok === false && m.checkTrafficSplit({ v1: 50, v2: 40 }).ok === false && m.checkTrafficSplit({ a: 0.1, b: 0.2, c: 99.7 }).ok === true, '流量占比完整性：和不是 100 不过，浮点误差在容忍内算过');
});

await T('NODE-853 超时对齐（修前链路是写死的示例，配置收集没有落点；suggestBudget 没定义——一调就 ReferenceError；偏差容忍只在题面里；返回值不是能进评审的报告）', async () => {
  const m = load('NODE-853', ['collectTimeouts', 'timeoutAlignment', 'suggestBudget']);
  const cfg = { get: async (k) => ({ lb: 5000, gateway: 4800, bff: 4500, svc: 4600, db: 4700 })[k.split(':')[1]] };
  const chain = await m.collectTimeouts(cfg);
  ok(chain.map((c) => c.layer).join() === 'lb,gateway,bff,svc,db' && chain[3].timeout === 4600, '按 LB → DB 收集各层超时配置');
  const r = await m.timeoutAlignment({ chain });
  ok(r.violations.length === 2 && r.violations[0].upstream === 'bff' && r.violations[0].downstream === 'svc' && r.violations[0].fix.includes('≤ 4050ms') && r.violations[1].upstream === 'svc' && r.violations[1].downstream === 'db', '逐层校验：下游比上游长就是白干，建议留 10% 给时钟 / 网络偏差');
  ok(r.suggested.map((s) => s.timeout).join() === '5000,4500,4050,3645,3280', '自动分配：从 5000 起逐层留 10%');
  ok(r.report.includes('- svc: 4600ms') && r.report.includes('- 违规: 下游 4600ms > 上游 4500ms') && r.report.includes('- 建议: db 3280ms'), '对齐报告：现状 + 违规 + 建议，可以进评审');
  const okc = await m.timeoutAlignment({ chain: [{ layer: 'lb', timeout: 5000 }, { layer: 'svc', timeout: 4000 }, { layer: 'db', timeout: 3500 }] });
  ok(okc.violations.length === 0 && okc.suggested[2].timeout === 4050, '都合规时没有违规');
});

await T('NODE-854 数据版本（修前顶层 await 片段；writeOrder 漏了表名；没带版本戳的老数据 schemaVer 是 undefined，迁移循环一步都不走；兼容矩阵用的 canRead / RELEASED_VERSIONS 没定义；灰度期间哪个版本在写没有区分）', async () => {
  const inserts = []; const warns = [];
  const m = load('NODE-854', ['readOrder', 'writeOrder', 'compatMatrixCheck', 'canRead', 'CODE_MAX_SCHEMA', 'MIGRATIONS'], { db: { insert: async (...a) => { inserts.push(a); } }, warn: (s) => warns.push(s), assert: (c, msg) => { if (!c) throw new Error(msg); } });
  await m.writeOrder({ id: 1, amount: 9 });
  await m.writeOrder({ id: 2 }, { writerVer: 'v0' });
  ok(inserts[0][0] === 'orders' && inserts[0][1].schemaVer === 2 && inserts[1][1].schemaVer === 1, '写路径：写当前版本；老版本代码在写就写它认得的最高版本');
  ok(m.readOrder({ id: 1 }).status === 'legacy' && m.readOrder({ id: 2, schemaVer: 2, status: 'paid' }).status === 'paid', '读路径：没带版本戳的老数据按第 1 版走迁移链；当前版本的不动');
  ok(m.readOrder({ id: 3, schemaVer: 5 }).id === 3 && warns.length === 1, '数据比代码新（回滚后读灰度写的数据）：告警，原样返回');
  ok(m.compatMatrixCheck().length === 0 && m.canRead('v1', 2) && !m.canRead('v9', 1), '兼容矩阵：每个在网版本读得了每个 schema');
  m.CODE_MAX_SCHEMA.v1 = 1;
  ok((await H.throws(() => m.compatMatrixCheck())) === 'v1 不能读 schema 2——SCN-OPS-829 门禁', '有版本读不了某个 schema：CI 门禁不过');
  const mig1 = m.MIGRATIONS[1]; delete m.MIGRATIONS[1];
  ok((await H.throws(() => m.readOrder({ id: 1 }))) === 'NO_MIGRATION:1→2', '迁移链缺一环：明确报错，不悄悄返回旧数据');
  m.MIGRATIONS[1] = mig1;
});

await T('NODE-855 顺序消费（修前 consumer.run 是顶层片段；lastSeq 当读写两用却没定义；AsyncQueue / GapDetected 不存在；空洞检测直接 throw，异常留在 per-key 的 promise 链里，这个 key 之后的消息全部失败；失败消息没有跳过 / 死信的决策）', async () => {
  let each; const dead = []; const handled = []; let release;
  const consumer = { run: async (cfg) => { each = cfg.eachMessage; } };
  const handler = async (msg) => { if (msg.fail) { msg.fail--; throw new Error(`boom:${msg.seq}`); } if (msg.block) await new Promise((r) => { release = r; }); handled.push(`${msg.key}:${msg.seq}`); };
  const m = load('NODE-855', ['startOrderedConsumer', 'tails', 'lastSeqs'], {});
  await m.startOrderedConsumer(consumer, handler, { maxRetries: 1, onDeadLetter: async (d) => dead.push(d) });
  const msg = (key, seq, extra = {}) => ({ message: { key, seq, headers: { seq: String(seq) }, ...extra } });
  await each(msg('k', 1)); await each(msg('k', 2)); await each(msg('k', 3));
  await each(msg('k', 2));
  ok(handled.join() === 'k:1,k:2,k:3' && m.lastSeqs.get('k') === 3, '同 key 按顺序处理；乱序 / 重复的丢弃');
  const pa = each(msg('a', 1, { block: true }));        // a 的第一条卡住
  await H.tick();
  const pb = each(msg('b', 1));
  ok(await pb.then(() => handled.includes('b:1')) && !handled.includes('a:1'), '不同 key 互不阻塞');
  release(); await pa;
  ok(handled.includes('a:1'), 'a 的第一条放开后处理完');
  await each(msg('c', 1, { fail: 5 }));                  // 一直失败：重试 1 次后进死信
  ok(dead.length === 1 && dead[0].reason === 'boom:1' && dead[0].key === 'c' && m.lastSeqs.get('c') === 1, '处理失败：重试到上限进死信，seq 照样推进');
  await each(msg('c', 2));
  ok(handled.includes('c:2'), '失败消息不阻塞后面的（显式跳过）');
  await each(msg('d', 1)); await each(msg('d', 5));
  ok(dead.length === 2 && dead[1].reason === 'GAP' && dead[1].missing.join() === '2,4' && dead[1].seq === 5 && !handled.includes('d:5') && m.lastSeqs.get('d') === 5, '空洞检测：这条不处理、连消息一起进死信，上报缺失区间');
  await H.tick(); await H.tick();
  ok(m.tails.size === 0, '队列空了就清掉（key 多的时候不攒内存）');
});

H.done(15);
})();
