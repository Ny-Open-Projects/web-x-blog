// g152 行为断言 B 段：NODE-754 ~ NODE-770（15 段）：13 张改动 + 2 张核对无误（NODE-758、NODE-768）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g152b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };

(async () => {
await T('NODE-754 读写分离路由（修前 roundRobin 方法不存在——有健康副本时一读就 TypeError；副本初始 healthy 没置位，启动后所有读都落主库）', async () => {
  const lag = {}; const queries = []; const rw = new Map(); let current;
  const mk = (name) => ({ name, query: async (q) => { queries.push([name, q]); return name; } });
  const primary = mk('primary'); const r1 = mk('r1'); const r2 = mk('r2');
  const m = load('NODE-754', ['ReadWriteRouter'], { monitorLag: (r, h) => { lag[r.name] = h; }, redis: { get: async (k) => rw.get(k) ?? null, set: async (k, v, ex, ttl) => { rw.set(k, ttl); } }, ctx: { getStore: () => current } });
  const router = new m.ReadWriteRouter(primary, [r1, r2]);
  ok(r1.healthy === true && r2.healthy === true, '副本默认健康，延迟监控报超了才摘');
  const order = [];
  for (let i = 0; i < 4; i++) order.push(await router.read('q'));
  ok(new Set(order).size === 2 && order[0] !== order[1] && order[0] === order[2] && order[1] === order[3], '健康副本间轮询');
  lag.r1.onExceed();
  order.length = 0; for (let i = 0; i < 2; i++) order.push(await router.read('q'));
  ok(order.join() === 'r2,r2' && r1.healthy === false, '副本延迟超限：只摘这一个');
  lag.r1.onRecover(); lag.r2.onExceed();
  order.length = 0; for (let i = 0; i < 2; i++) order.push(await router.read('q'));
  ok(order.join() === 'r1,r1' && r1.healthy === true, '延迟回落：自动回流');
  lag.r1.onExceed();
  ok((await router.read('q')) === 'primary', '全挂回主（保底）');
  lag.r1.onRecover(); lag.r2.onRecover();
  ok((await router.read('q', { consistency: 'strong' })) === 'primary' && (await router.read('q', { inTx: true })) === 'primary', '强一致 / 事务内：读主');
  current = { user: 'u1' };
  await router.write('w');
  ok(rw.get('rw:u1') === 30 && queries.at(-1)[0] === 'primary' && queries.at(-1)[1] === 'w', '写后给该用户打 30s 标记');
  ok((await router.read('q')) === 'primary', '读己之写：标记期内读主');
  rw.clear();
  ok((await router.read('q')) !== 'primary', '标记过期：回副本');
  current = undefined;
  await router.read('q');
  ok(rw.size === 0, '没有登录用户：不查 rw:undefined 这种键');
});

await T('NODE-755 对账分片执行器（修前结果里没有订单数——差异率的分母无从算起；断点标记没等）', async () => {
  const marked = []; const dispatched = []; const deferred = []; const alerts = [];
  const orders = { 2: [1, 2, 3], 3: [1, 2, 3, 4, 5] }; const theirs = { 2: [1, 2, 3], 3: [1, 2, 3, 4] };
  const m = load('NODE-755', ['reconcileDay'], { hoursOf: () => [1, 2], isDone: async (d, h) => h === 1, db: { ordersByHour: async (d, h) => orders[h] }, withRetry: async (fn) => fn(), parseChannelFile: async (d, h) => theirs[h] ?? null, deferHour: (d, h) => { deferred.push(h); return { hour: h, deferred: true }; }, reconcilePair: (mine, other) => mine.filter((x) => !other.includes(x)).map((x) => ({ kind: 'LONG', amount: 50 })), dispatchDiffs: async (diff, o) => { dispatched.push([diff, o]); }, markDone: async (d, h) => { marked.push(h); }, totalDiff: (results) => results.reduce((s, r) => s + (r.diffs ?? 0), 0), totalOrders: (results) => results.reduce((s, r) => s + (r.orders ?? 0), 0), baseline: 0.05, alert: (o) => { alerts.push(o); } });
  const r = await m.reconcileDay('2026-12-18');
  ok(r.find((x) => x.hour === 1).skipped === true && marked.join() === '2' && r.find((x) => x.hour === 2).diffs === 0 && r.find((x) => x.hour === 2).orders === 3, '已完成的小时跳过；做完的小时才标断点；结果带订单数');
  theirs[2] = [1, 2];
  const r2 = await m.reconcileDay('2026-12-18');
  ok(r2.find((x) => x.hour === 2).diffs === 1 && alerts.length === 1 && alerts[0].type === 'RECON_ANOMALY' && Math.abs(alerts[0].diffRate - 1 / 3) < 1e-12, '差异率超过基线两倍：告警');
  alerts.length = 0;
  theirs[2] = null;
  const r3 = await m.reconcileDay('2026-12-18');
  ok(r3.find((x) => x.hour === 2).deferred === true && alerts.length === 0, '渠道文件没到：排进补对日历，不算差异');
});

await T('NODE-756 SSR 渲染（修前 res 没传进来——shell 就绪回调里就 ReferenceError；预算超时后仍可能已经 pipe 了响应，头都发了还去换 CSR）', async () => {
  let mode = 'fast'; const rendered = []; const reports = []; let dump = 0; let dumpOn = false; const cacheStore = new Map(); let lastStream;
  const m = load('NODE-756', ['renderPage'], { require: realReq, App: () => null, hash: (a) => JSON.stringify(a), cache: { get: (k) => cacheStore.get(k), set: (k, v) => { cacheStore.set(k, v); } },
    renderToPipeableStream: (el, opts) => { rendered.push(el); const s = { pipes: [], aborted: 0, pipe(res) { this.pipes.push(res); }, abort() { this.aborted++; } }; lastStream = s;
      if (mode === 'fast') setTimeout(() => opts.onShellReady(), 10); else setTimeout(() => opts.onShellReady(), 260);
      return s; },
    waitForStream: (s, signal) => new Promise((resolve, reject) => { if (mode === 'fast') return resolve('<html>ok</html>'); signal.addEventListener('abort', () => reject(Object.assign(new Error('timeout'), { name: 'AbortError' }))); }),
    report: (o) => { reports.push(o); }, csrFallback: () => '<div>csr</div>', heapGrew: () => dumpOn, heapdumpOnce: () => { dump++; } });
  const req = { url: '/p', dataVersion: 'v1', grayBucket: 'b1', data: { a: 1 } };
  const mkSsr = () => { const r = mkRes(); r.headersSent = false; return r; };
  const res = mkSsr();
  let r = await m.renderPage(req, res);
  ok(r.html === '<html>ok</html>' && rendered[0].props.data.a === 1 && cacheStore.get(JSON.stringify(['/p', 'v1', 'b1'])) === r.html, '缓存键含 URL / 数据版本 / 灰度桶；渲染结果进缓存');
  await H.tick(20);
  ok(lastStream.pipes[0] === res, 'shell 就绪：流式写给 res');
  const res2 = mkSsr();
  ok((await m.renderPage(req, res2)).cached === true && rendered.length === 1, '命中缓存：不再渲染');
  cacheStore.clear();
  mode = 'slow';
  const res3 = mkSsr();
  r = await m.renderPage(req, res3);
  ok(r === '<div>csr</div>' && res3.headers['X-SSR'] === 'DEGRADED' && reports.at(-1).type === 'SSR_DEGRADE' && lastStream.aborted === 1 && lastStream.pipes.length === 0 && cacheStore.size === 0, '预算内 shell 没出来：不接手，停掉渲染，降级 CSR 并打响应头，不进缓存');
  mode = 'late';
  const res4 = mkSsr();
  r = await m.renderPage(req, res4);
  await H.tick(90);
  ok(r === '<div>csr</div>' && lastStream.pipes.length === 0 && res4.headersSent === false, '超时之后 shell 才就绪：不再往响应里写');
  dumpOn = true; mode = 'fast';
  await m.renderPage(req, mkSsr());
  ok(dump === 1, '每次渲染后检查内存，涨了就抓一次 heap 快照');
});

await T('NODE-757 搜索联想（修前预算花完时没有静态热词兜底，空结果直接返回空）', async () => {
  let now = 1000; const calls = []; let globalRes = [];
  const m = load('NODE-757', ['suggest'], { Date: { now: () => now }, normalize: (q) => q.trim().toLowerCase(), hotPrefixCache: new Map([['sla', ['sla-1']]]), zrevrangeTimeout: async (key, n, dl) => { calls.push(['z', key, n, dl]); if (key === 'sug:xyz2') now += 70; return globalRes; }, userHistory: async () => ['h1'], fallbackChain: async (...a) => { calls.push(['fb', ...a]); return ['fb']; }, staticHot: (n) => { calls.push(['static', n]); return ['hot1', 'hot2']; }, dedupeMerge: (p, g) => [...new Set([...p, ...g])] });
  ok((await m.suggest(' a ')).length === 0 && calls.length === 0, '不足 2 个字符：不查');
  ok((await m.suggest(' SLA ')).join() === 'sla-1' && calls.length === 0, '规范化（trim / 小写）后命中热前缀缓存');
  globalRes = ['g1', 'g2'];
  ok((await m.suggest('sla 已', 'u1')).join() === 'h1,g1,g2' && calls[0][1] === 'sug:sla 已' && calls[0][2] === 10 && calls[0][3] === 1080, '冷前缀实时查，截止时间 = 现在 + 预算；与用户历史合并去重');
  globalRes = [];
  ok((await m.suggest('xyz', 'u1')).join() === 'fb' && calls.at(-1)[0] === 'fb' && calls.at(-1)[1] === 'xyz' && calls.at(-1)[2].deadline === 1080, '空结果且预算还够：走纠错 / 品类降级链（带上截止时间）');
  now += 75;
  ok((await m.suggest('xyz2', 'u1')).join() === 'hot1,hot2' && calls.at(-1)[0] === 'static', '预算已花完：直接给静态热词（P99 兜底）');
});

await T('NODE-758 推荐网关（核对无误）', async () => {
  let cfDown = true; let rankDown = false; let allDown = false; const calls = [];
  const m = load('NODE-758', ['recommend'], { call: async (name, user, o) => { calls.push([name, o]); if (allDown || (cfDown && name === 'cf')) throw new Error('down'); return [{ id: `${name}-1` }, { id: `${name}-2` }]; }, orEmpty: (r) => (r.status === 'fulfilled' ? r.value : []), mergeDedup: (lists) => [...new Set(lists.flat().map((x) => x.id))].map((id) => ({ id })), hotFallback: () => [{ id: 'hot' }], coarseRank: (c) => c.map((x) => ({ ...x, coarse: true })), rank: async (c, o) => { if (rankDown) throw new Error('rank down'); return c.map((x) => x.id); }, rerank: (r, o) => ({ r, o }) });
  let r = await m.recommend('u1', { traceId: 't1' });
  ok(r.r.join() === 'hot-1,hot-2,vec-1,vec-2' && r.o.traceId === 't1' && r.o.diversity.maxPerShop === 3 && calls.map((c) => c[1].timeout).join() === '50,80,100' && calls.map((c) => c[1].quota).join() === '200,200,300', '多路并行（每路超时 + 配额），失败的那路不影响其他；traceId 贯穿到重排');
  rankDown = true;
  r = await m.recommend('u1', { traceId: 't2' });
  ok(r.r.length === 4 && r.r.every((x) => x.coarse), '精排挂：退化成粗排结果');
  rankDown = false; allDown = true;
  r = await m.recommend('u1', { traceId: 't3' });
  ok(r.r.join() === 'hot', '全路失败：热门兜底');
});

await T('NODE-759 协作服务器（修前 LRUCache / Y 没 import；dispose 回调引用了下面才声明的 persistRoom——加载即 TDZ 报错；房间不进缓存；持久化只在淘汰时发生）', async () => {
  const saved = []; let used;
  class LRUCache { constructor(o) { this.o = o; this.m = new Map(); } get(k) { return this.m.get(k); } set(k, v) { this.m.set(k, v); } }
  const Y = { encodeStateAsUpdate: (doc) => Buffer.from(doc.log.join('|')), applyUpdate: (doc, u) => doc.log.push(String(u)) };
  const io = new EventEmitter(); io.use = (fn) => { used = fn; };
  const m = load('NODE-759', ['attachCollabServer'], { require: (n) => (n === 'lru-cache' ? { LRUCache } : n === 'yjs' ? Y : realReq(n)), db: { save: async (...a) => { saved.push(a); } }, loadRoom: (id) => ({ id, log: [] }), auth: 'auth-mw' });
  const rooms = m.attachCollabServer(io);
  ok(used === 'auth-mw' && rooms.o.max === 1000, '先挂鉴权中间件；房间 LRU 上限 1000');
  const mkSocket = (roomId, write) => { const s = { handlers: {}, sent: [], joined: [], bcast: [], handshake: { auth: { roomId, perm: { write } } } }; s.on = (ev, fn) => { s.handlers[ev] = fn; }; s.join = (r) => { s.joined.push(r); }; s.emit = (ev, d) => { s.sent.push([ev, d]); }; s.to = (r) => ({ emit: (ev, d) => { s.bcast.push([ev, d, r]); } }); return s; };
  const a = mkSocket('r1', true); const b = mkSocket('r1', true);
  io.emit('connection', a); io.emit('connection', b);
  const doc = rooms.get('r1');
  ok(!!doc && a.sent[0][0] === 'init' && a.sent[0][1].toString() === '' && a.joined.join() === 'r1', '新连接：进房间，先发全量初始状态');
  a.handlers.update('u1'); b.handlers.update('u2');
  ok(doc.log.join() === 'u1,u2' && a.bcast.map((x) => x[1]).join() === 'u1' && b.bcast.map((x) => x[1]).join() === 'u2' && a.bcast[0][2] === 'r1' && b.bcast[0][2] === 'r1', '更新合并进 Doc，广播给房间里的其他人');
  ok(saved.length === 0, '3s 内连续更新：防抖，先不落库');
  await new Promise((r) => setTimeout(r, 3100));
  ok(saved.length === 1 && saved[0][0] === 'r1' && saved[0][1].toString() === 'u1|u2', '3s 没有新更新：落一次库（全量快照）');
  const ro = mkSocket('r1', false); io.emit('connection', ro);
  ok(ro.sent[0][1].toString() === 'u1|u2', '后来的连接拿到的是最新全量');
  ro.handlers.update('u3');
  ok(doc.log.join() === 'u1,u2' && ro.bcast.length === 0, '只读连接：更新被拒，不广播');
  const c = mkSocket('r2', true); io.emit('connection', c);
  ok(rooms.get('r2') !== doc, '另一个房间另一份 Doc');
  rooms.o.dispose(rooms.get('r2'), 'r2');
  ok(saved.length === 2 && saved[1][0] === 'r2', '淘汰出 LRU 时立刻落盘');
});

await T('NODE-761 GraphQL 防护（修前顶层片段；complexityRule 挂在 customValidateFn 上——graphql-http 根本没有这个选项，复杂度限制从不生效；formatError 回的不是 GraphQLError）', async () => {
  const walk = (node, enter) => { if (node.name) enter(node); (node.fields ?? []).forEach((c) => walk(c, enter)); };
  class GraphQLError extends Error { constructor(msg, o) { super(msg); this.extensions = o?.extensions; } }
  let opts; const batch = async () => [];
  const m = load('NODE-761', ['complexityRule', 'mountGraphQL'], { require: realReq, visit: (query, visitors) => walk(query, visitors.Field.enter), FIELD_COST: { user: 1, orders: 5, reviews: 2 }, intArg: (a) => a.value, GraphQLError, graphqlHTTP: (o) => { opts = o; return 'graphql-handler'; }, schema: { tag: 'schema' }, batch, DataLoader: class { constructor(fn) { this.fn = fn; } }, depthLimit: (n) => `depth<=${n}`, mask: (s) => s.replace(/secret.*/, '***') });
  const rule = m.complexityRule({ maxCost: 40 });
  const q1 = { fields: [{ name: { value: 'user' }, fields: [{ name: { value: 'reviews' } }] }, { name: { value: 'orders' }, arguments: [{ name: { value: 'first' }, value: 10 }] }] };
  ok(rule(q1) === 1 + 2 + 5 + 5 * 10 * 0.5, '字段 cost 累加，列表字段按分页大小放大');
  let err = null;
  try { rule({ fields: [{ name: { value: 'orders' }, arguments: [{ name: { value: 'first' }, value: 100 }] }] }); } catch (e) { err = e; }
  ok(err && err.message === 'COST_EXCEEDED' && err.extensions.code === 'TOO_COMPLEX', '超过 maxCost：抛带 code 的 GraphQLError');
  const app = expressApp();
  m.mountGraphQL(app);
  ok(app.stack[0].use[0] === '/graphql' && app.stack[0].use[1] === 'graphql-handler' && Array.isArray(opts.validationRules) && opts.validationRules[0] === 'depth<=10' && typeof opts.validationRules[1] === 'function' && !('customValidateFn' in opts), '复杂度规则与深度限制一起放进 validationRules（graphql-http 没有 customValidateFn）');
  const ctx1 = opts.context(); const ctx2 = opts.context();
  ok(ctx1.loaders.user !== ctx2.loaders.user && ctx1.loaders.user.fn === batch && opts.schema.tag === 'schema', '每个请求一份 Dataloader');
  const fe = opts.formatError({ message: 'db secret leaked', extensions: { code: 'E1' } });
  ok(fe instanceof GraphQLError && fe.message === 'db ***' && fe.extensions.code === 'E1', 'formatError：message 脱敏，保留 code');
});

await T('NODE-762 压测影子路由（修前顶层片段；Sequelize 取表名只认 Model.getTableName()，在 beforeFind / beforeCreate 里改 options.tableName 不生效；评分点的影子数据清理没实现）', async () => {
  const models = { Order: { getTableName() { return 't_order'; } }, User: { getTableName() { return { tableName: 't_user', schema: 's', delimiter: '.' }; } } };
  let store; const tenantCtx = { getStore: () => store, run: (s, fn) => { store = s; try { return fn(); } finally { store = undefined; } } }; const reqHooks = []; const published = [];
  const axios = { interceptors: { request: { use: (fn) => { reqHooks.push(fn); } } } };
  const mq = { publish: async (...a) => { published.push(a); } };
  const m = load('NODE-762', ['installShadowMode', 'scheduleShadowCleanup'], {});
  const app = expressApp();
  const api = m.installShadowMode(app, { tenantCtx, sequelize: { models }, axios, mq });
  ok(app.stack.length === 1 && reqHooks.length === 1 && typeof api.publish === 'function', '装上标记中间件、下游透传拦截器，返回影子 publish');
  let seen;
  app.stack[0].use[0]({ headers: { 'x-loadtest': '1' } }, null, () => { seen = { ...tenantCtx.getStore() }; });
  ok(seen.shadow === true && models.Order.getTableName() === 't_order', '带 x-loadtest 的请求：ALS 里打影子标记；出了请求域表名不变');
  const inShadow = (fn) => new Promise((resolve) => app.stack[0].use[0]({ headers: { 'x-loadtest': '1' } }, null, () => resolve(fn())));
  let cfg;
  const publishP = await inShadow(() => {
    ok(models.Order.getTableName() === 't_order_shadow' && models.User.getTableName().tableName === 't_user_shadow' && models.User.getTableName().schema === 's', '影子标记下取表名统一带 _shadow 后缀（查、写都走 getTableName）');
    cfg = { headers: {} }; reqHooks[0](cfg);
    return api.publish('order.created', { a: 1 });
  });
  await publishP;
  ok(cfg.headers['x-loadtest'] === '1' && published[0][0] === 'order.created_shadow' && published[0][1].a === 1, '下游调用透传 x-loadtest；MQ 的 topic 加 _shadow 后缀');
  const plain = expressApp();
  m.installShadowMode(plain, { tenantCtx, sequelize: { models }, axios, mq });
  plain.stack[0].use[0]({ headers: {} }, null, () => { seen = tenantCtx.getStore(); });
  ok(seen === undefined && models.Order.getTableName() === 't_order', '普通请求：不打标记');
  const destroyed = []; let cronSpec; let cronFn;
  m.scheduleShadowCleanup((spec, fn) => { cronSpec = spec; cronFn = fn; }, [{ destroy: async (o) => { destroyed.push(o); } }]);
  await cronFn();
  ok(cronSpec === '0 5 * * *' && destroyed.length === 1 && destroyed[0].truncate === true && Object.keys(destroyed[0].where).length === 0, '每天清一次影子表');
});

await T('NODE-763 分库分表路由（修前评分点的「基因法双维度路由」只有 user 一个维度：订单号没嵌基因，按订单号查不了；读路径没有 fail-closed）', async () => {
  const inserts = []; const lookups = []; const shards = {}; let seq = 100; let ringOk = true;
  for (let i = 0; i < 4; i++) shards[i] = { db: { insert: async (o) => { inserts.push([i, o]); return o; }, queryByUser: async (uid) => [`u:${i}:${uid}`], queryByOrder: async (id) => [`o:${i}:${id}`] } };
  class NoShardKey extends Error {}
  const m = load('NODE-763', ['ShardRouter'], { buildConsistentHashRing: () => ({ lookup: (g) => { lookups.push(g); return ringOk ? shards[[...g].reduce((s, c) => s + c.charCodeAt(0), 0) % 4] : undefined; } }), nextId: () => `seq${++seq}`, NoShardKey });
  const r = new m.ShardRouter();
  const order = { userId: '100000001234', amount: 1 };
  const saved = await r.insert(order);
  ok(saved.id === 'seq10100001234' && inserts[0][1].id === saved.id, '订单号尾部嵌着 user 基因（后 8 位）');
  const byUser = await r.queryByUser('100000001234'); const byOrder = await r.queryByOrder(saved.id);
  ok(byUser[0].startsWith('u:') && byOrder[0].startsWith('o:') && byUser[0][2] === byOrder[0][2] && lookups.slice(1).every((g) => g === '00001234'), '按 user 或按订单号路由到同一片');
  ok(m.ShardRouter.geneOf(9876543210) === '9876543210'.slice(-8), '基因 = user_id 后 8 位');
  ringOk = false;
  ok(await H.throws(() => r.insert({ userId: '1' })) === 'ROUTE_UNAVAILABLE' && await H.throws(() => r.queryByUser('1')) === 'ROUTE_UNAVAILABLE' && await H.throws(() => r.queryByOrder('x')) === 'ROUTE_UNAVAILABLE', '路由拿不到分片：读写都 fail-closed');
  ringOk = true;
  let e = null; try { await r.queryBySomethingElse({}); } catch (x) { e = x; }
  ok(e instanceof NoShardKey, '没有分片键的查询：拒绝（走异构索引）');
});

await T('NODE-765 容量预估（修前 redisRatio 没定义，一算就 ReferenceError；峰值 QPS 取了单个接口的最大值而不是总和；Redis 需求又乘了实例数）', async () => {
  const m = load('NODE-765', ['capacityCalc'], { historicalAmplifier: (api) => (api === 'order' ? 2 : 1), instanceCost: (n) => n * 100 });
  const base = { uv: 1000, funnel: { view: 0.5, order: 0.1 }, steadyPerInstance: 300, poolMax: 20, dbMaxConn: 2000, redisCap: 5000 };
  let r = m.capacityCalc({ ...base, redisRatio: 2 });
  ok(r.qpsByApi.view === 500 && r.qpsByApi.order === 200 && r.instances === 4 && r.action === 'PASS' && r.cost === 400, '漏斗换算 × 历史放大系数；实例数按总峰值 QPS × 1.5 冗余算（700 × 1.5 / 300 向上取整）');
  ok(r.checks.db.need === 80 && r.checks.db.ok === true && r.checks.redis.need === 2100 && r.checks.redis.ok === true, '全局校验：连接池 × 实例数 ≤ DB 上限；Redis = 总 QPS × 冗余 × 每请求次数');
  r = m.capacityCalc({ ...base, redisRatio: 2, dbMaxConn: 50, redisCap: 2000 });
  ok(r.action.reduce === '降低实例数' && r.action.expand.join() === '扩 db,扩 redis' && r.checks.db.ok === false && r.checks.redis.ok === false, '校验不过：双向调整建议');
  r = m.capacityCalc(base);
  ok(r.checks.redis.need === 1050, 'redisRatio 默认每个请求 1 次');
});

await T('NODE-766 迁移版本管理（修前末尾是顶层片段；回填结果当数组用（pg 回的是 { rows }）；纯 DDL 的迁移也会去跑不存在的回填；断点只存不读；失败不回滚）', async () => {
  const done = new Set(); const progress = new Map(); const queries = []; const calls = []; const locked = []; let pending = [];
  const db = { query: async (sql, params) => { const s = sql.replace(/\s+/g, ' '); queries.push([s, params]); if (s.startsWith('SELECT 1 FROM migrations')) return { rowCount: done.has(params[0]) ? 1 : 0 }; if (s.startsWith('UPDATE rows')) return { rows: pending.shift() ?? [] }; if (s.startsWith('INSERT INTO migrations')) done.add(params[0]); return { rowCount: 1 }; } };
  const m = load('NODE-766', ['migrate', 'exampleMigration'], { db, withLock: async (k, fn) => { locked.push(k); return fn(); }, loadProgress: async (name) => progress.get(name) ?? null, saveProgress: async (name, c) => { progress.set(name, c); }, sleep: async () => {} });
  const mig = (name, extra = {}) => ({ name, backfillQuery: 'UPDATE rows SET x = 1 WHERE id > $1 LIMIT $2', backfillStart: 0, up: async () => { calls.push('up'); }, verify: async () => { calls.push('verify'); return true; }, down: async () => { calls.push('down'); }, ...extra });
  pending = [[{ id: 1 }, { id: 2 }], [{ id: 3 }]];
  const r = await m.migrate(mig('m1'));
  const backfillParams = () => queries.filter(([s]) => s.startsWith('UPDATE rows')).map((q) => q[1][0]);
  ok(r.done === true && locked[0] === 'migration:m1' && calls.join() === 'up,verify' && backfillParams().join() === '0,2,3' && progress.get('m1') === 3 && queries.at(-1)[0] === 'INSERT INTO migrations (name) VALUES ($1)' && done.has('m1'), '加锁 → 幂等检查 → DDL → 分批回填（断点推进）→ 校验 → 记版本表');
  calls.length = 0;
  const again = await m.migrate(mig('m1'));
  ok(again.skipped === true && calls.length === 0, '版本表里有的迁移：重跑跳过');
  pending = [[{ id: 30 }]]; progress.set('m2', 29);
  await m.migrate(mig('m2'));
  ok(backfillParams().slice(-2)[0] === 29, '中断恢复：回填先读上次存的进度');
  const before = queries.length;
  await m.migrate(mig('m3', { backfillQuery: undefined }));
  ok(queries.length === before + 2 && !queries.slice(before).some(([s]) => s.startsWith('UPDATE rows')), '没有回填的迁移（纯 DDL）：不跑回填');
  calls.length = 0;
  ok(await H.throws(() => m.migrate(mig('m4', { up: async () => { throw new Error('ddl failed'); } }))) === 'ddl failed' && calls.join() === 'down' && !done.has('m4'), '迁移失败：执行 down 回滚后把错误抛出去，不记版本表');
  calls.length = 0;
  ok(await H.throws(() => m.migrate(mig('m5', { verify: async () => { calls.push('verify'); return false; } }))) === 'VERIFY_FAIL' && calls.join() === 'up,verify,down', '校验不过：同样回滚');
  ok(m.exampleMigration.name === '2026-01-add-column' && typeof m.exampleMigration.up === 'function' && typeof m.exampleMigration.down === 'function', '迁移定义示例：up 与 down 配套');
});

await T('NODE-767 错误码体系（修前 loadYaml / assert 没定义、中间件与 CI 校验是顶层片段；未知码原样回给客户端而不是兜底 SYS-000）', async () => {
  const registry = { 'SYS-000': { messageKey: 'error.internal', http: 500, retryable: true }, 'PAY-001': { messageKey: 'error.pay.insufficient', http: 400, retryable: false } }; const logged = [];
  const m = load('NODE-767', ['AppError', 'installErrorHandler', 'checkRegistryStability'], { require: (n) => (n === 'node:fs' ? { readFileSync: () => 'yaml' } : n === 'js-yaml' ? { load: () => registry } : realReq(n)), logger: { error: (o) => { logged.push(o); } }, ctx: { getStore: () => ({ traceId: 't-9' }) }, assert: (c, msg) => { if (!c) throw new Error(msg); } });
  const e1 = new m.AppError('PAY-001', { need: 5 });
  ok(e1.message === 'error.pay.insufficient' && e1.code === 'PAY-001' && e1.http === 400 && e1.retryable === false && e1.detail.need === 5, '注册表驱动：文案 key / http / retryable');
  const e2 = new m.AppError('WHO-999');
  ok(e2.code === 'SYS-000' && e2.http === 500, '未知码：对外统一按 SYS-000 报');
  const app = expressApp(); m.installErrorHandler(app);
  const handler = app.stack[0].use[0];
  const res = mkRes(); res.json = (o) => { res.body = o; };
  handler(e1, {}, res, () => {});
  ok(res.code === 400 && res.body.code === 'PAY-001' && res.body.message === 'error.pay.insufficient' && res.body.retryable === false && res.body.traceId === 't-9' && logged[0].detail.need === 5 && !('detail' in res.body), '统一中间件：响应带码 / 文案 key / retryable / traceId，detail 只进日志');
  handler(new Error('boom'), {}, res, () => {});
  ok(res.code === 500 && res.body.code === 'SYS-000' && logged.at(-1).detail.length > 0 && res.body.message === 'error.internal', '非业务错误：兜底 SYS-000，堆栈不外发');
  ok(m.checkRegistryStability(registry, { 'PAY-001': { http: 400 } }) === undefined, 'CI：上一版的码还在、http 没变，通过');
  ok(await H.throws(() => m.checkRegistryStability(registry, { 'PAY-001': { http: 422 } })) === '错误码 PAY-001 被重排——禁止', 'CI：码被重排，报错');
  ok((await H.throws(() => m.checkRegistryStability(registry, { 'GONE-1': { http: 404 } }))).includes('GONE-1'), 'CI：码被删，报错');
});

await T('NODE-768 契约验证器（核对无误）', async () => {
  const events = []; let gate = { ok: true };
  const m = load('NODE-768', ['verifyPacts'], { request: async (server, req) => { events.push(`req:${req.path}`); return { status: 200, body: { a: 1 } }; }, matchResponse: (resp, expected, o) => { events.push(`match:${JSON.stringify(o.matchingRules)}`); return resp.status === expected.status ? null : { status: 'mismatch' }; }, classifyMismatch: (mm) => [`class:${mm.status}`], canIDeploy: async (o) => { gateArgs = o; return gate; }, VERSION: 'v7' });
  let gateArgs;
  const pacts = [{ consumer: 'web', interactions: [
    { description: 'GET user', request: { path: '/user' }, response: { status: 200, matchingRules: { type: 'loose' } }, states: { setup: async () => { events.push('setup1'); }, teardown: async () => { events.push('teardown1'); } } },
    { description: 'GET bad', request: { path: '/bad' }, response: { status: 201, matchingRules: {} } },
  ] }];
  const app = { listen: (port) => { events.push(`listen:${port}`); return { close: () => { events.push('close'); } }; } };
  let r = await m.verifyPacts(pacts, app);
  ok(r.ok === false && r.failures.length === 1 && r.failures[0].consumer === 'web' && r.failures[0].interaction === 'GET bad' && r.failures[0].diffs.join() === 'class:mismatch', '交互回放：不匹配的按字段级 diff 归类');
  ok(events.join() === 'listen:0,setup1,req:/user,match:{"type":"loose"},teardown1,req:/bad,match:{},close', '每个交互前后跑 stateHandlers 的 setup / teardown；匹配规则逐交互透传；跑完关服务');
  ok(gateArgs.provider === 'order-svc' && gateArgs.version === 'v7' && r.gate === gate, 'can-i-deploy 发布门禁带 provider 与版本');
});

await T('NODE-769 客户端 LB（修前 errorThreshold 没存、set 方法不存在——构造就 TypeError；平滑轮询要用的 cw / weight 没初始化）', async () => {
  let watch; const probed = [];
  const m = load('NODE-769', ['ClientLB', 'smoothWeightedRoundRobin'], { discovery: { watch: (svc, fn) => { watch = fn; } }, windowErrorRate: (stats) => { const w = stats.slice(-10); return w.filter((x) => !x).length / w.length; }, probeHalfOpen: (i) => { probed.push(i.id); } });
  const a = { id: 'a', weight: 5 }; const b = { id: 'b', weight: 1 }; const c = { id: 'c' };
  const lb = new m.ClientLB([a, b, c], { errorThreshold: 0.5 });
  ok(lb.errorThreshold === 0.5 && lb.instances.length === 3 && lb.instances[0].weight === 5 && lb.instances[2].weight === 1 && lb.instances.every((i) => i.cw === 0 && i.errRate === 0 && Array.isArray(i.stats)), '实例列表初始化：权重默认 1、轮询游标与错误率归零');
  const picks = Array.from({ length: 7 }, () => lb.pick().id);
  ok(picks.join() === 'a,a,b,a,c,a,a' && lb.instances.every((i) => i.cw === 0), '平滑加权轮询：5:1:1 的权重打散分布，一轮下来游标归零');
  for (let i = 0; i < 5; i++) lb.report(b, false);
  ok(lb.instances[1].errRate === 1 && probed.length === 5 && probed.every((x) => x === 'b'), '错误率超阈值：标记摘流并触发半开探测');
  const picks2 = Array.from({ length: 7 }, () => lb.pick().id);
  ok(!picks2.includes('b') && picks2.filter((x) => x === 'c').length === 1, '不健康的实例不再被选');
  for (let i = 0; i < 5; i++) { lb.report(a, false); lb.report(c, false); }
  const all = new Set(Array.from({ length: 14 }, () => lb.pick().id));
  ok(all.size === 3, '全部不健康：回退到全部实例（保底）');
  for (let i = 0; i < 10; i++) lb.report(b, true);
  ok(lb.instances[1].errRate === 0, '成功率回来：恢复');
  watch([a, c, { id: 'd' }]);
  ok(lb.instances.length === 3 && lb.instances.map((i) => i.id).join() === 'a,c,d' && lb.instances[0].stats.length === 5 && lb.instances[2].weight === 1 && lb.instances[2].cw === 0, 'discovery 推新列表：老实例沿用学到的状态，新实例初始化');
});

await T('NODE-770 批次导入框架（修前 pipeline / fs / csvParse 都没 import——回调版 pipeline 被 await，出错没人接；文件末尾不足一批的行永远不落库）', async () => {
  const upserts = []; const progress = new Map(); const reports = []; let startAt = 0; let rows = [];
  const m = load('NODE-770', ['importCsv'], { require: (n) => (n === 'csv-parse' ? { parse: () => 'parser' } : n === 'node:stream/promises' ? { pipeline: async (src, parser, gen) => { const it = gen(rows); for await (const _ of it); } } : n === 'node:fs' ? { createReadStream: (f) => `stream:${f}` } : realReq(n)),
    getProgress: async () => startAt, saveProgress: async (id, b) => { progress.set(id, b); }, reportProgress: (id, n) => { reports.push(n); }, db: { transaction: async (fn) => fn('tx') }, writeErrorReport: async () => {}, validate: (row) => { if (row.bad) throw new Error('bad row'); return row; }, upsertAll: (tx, buf) => { upserts.push(buf.map((r) => r.id)); }, sleep: async () => {} });
  rows = Array.from({ length: 1200 }, (_, i) => ({ id: i + 1, bad: i + 1 === 7 || i + 1 === 900 }));
  let r = await m.importCsv('orders.csv', 't1', { batchSize: 500 });
  ok(r.done === 1198 && r.errors === 2 && upserts.map((u) => u.length).join() === '500,500,198' && upserts.flat().length === 1198, '分批小事务：每 500 行一批，末尾不足一批的也落库；坏行跳过并计入错误');
  ok(reports.join() === '500,1000' && progress.get('t1') === 1200 / 500, '每批上报进度、存断点');
  upserts.length = 0; reports.length = 0; startAt = progress.get('t1');
  r = await m.importCsv('orders.csv', 't1', { batchSize: 500 });
  ok(r.done === 0 && upserts.length === 0, '断点续跑：上次跑完的任务重跑不再导入');
  startAt = 501 / 500;
  r = await m.importCsv('orders.csv', 't2', { batchSize: 500 });
  ok(r.done === 698 && upserts.map((u) => u.length).join() === '500,198', '中断后从断点接着跑：前 501 行跳过');
});

H.done(15);
})();
