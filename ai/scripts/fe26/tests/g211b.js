// g211 行为断言 B 段：NODE-269 ~ NODE-282（15 段：全部有改动）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g211b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); return app; }; app.get = app.post = (p, ...fns) => { app.routes = app.routes || {}; app.routes[p] = fns; }; return app; };

(async () => {
await T('NODE-269 请求收敛器（TS）：缓存 + 单飞；失败要摘掉单飞记录', async () => {
  const calls = []; let fail = false;
  const m = load('NODE-269', ['Downloader'], { fetch: (url) => { calls.push(url); return fail ? Promise.reject(new Error('net down')) : Promise.resolve({ json: async () => ({ url }) }); } });
  const d = new m.Downloader();
  const [a, b] = await Promise.all([d.get('https://x/a'), d.get('https://x/a')]);
  ok(calls.length === 1 && a.url === 'https://x/a' && b.url === 'https://x/a', '同 URL 并发：只发一次请求');
  await d.get('https://x/a'); await d.get('https://x/b', { ttl: 0 });
  ok(calls.join() === 'https://x/a,https://x/b', 'TTL 内命中缓存；TTL 过期重新请求');
  const before = H.noUnhandled.length; fail = true;
  ok((await H.throws(() => d.get('https://x/c'))) === 'net down' && (await H.throws(() => d.get('https://x/c'))) === 'net down' && calls.filter((u) => u === 'https://x/c').length === 2, '失败不进缓存，下一次重新请求（修前失败后单飞记录不摘，这个 URL 一直拿到同一个 rejected 结果）');
  await H.tick(5);
  ok(H.noUnhandled.length === before, '没有留下没人接的 rejection');
  fail = false;
  ok((await d.get('https://x/c')).url === 'https://x/c', '下游恢复后照常拿到数据');
});

await T('NODE-275 Apollo 缓存（TS；修前 cache 没定义、把 cache.modify 当分页 merge）：细粒度失效、typePolicies 里的 merge', async () => {
  let opts = null; let seen = null;
  const m = load('NODE-275', ['likePost', 'cache'], { require: (n) => (n === '@apollo/client' ? { InMemoryCache: class { constructor(o) { opts = o; } } } : realReq(n)) });
  const cache = { identify: (o) => { seen.id = o; return 'Post:' + o.id; }, modify: (a) => { seen.modify = a; } };
  seen = {};
  m.likePost(cache, 'p1');
  ok(seen.id.__typename === 'Post' && seen.id.id === 'p1' && seen.modify.id === 'Post:p1' && seen.modify.fields.likes(5) === 6, 'cache.modify：只改 likes 字段（带 id 定位到实体）');
  const feed = opts.typePolicies.Query.fields.feed;
  const ctx = { readField: (name, ref) => ref.__ref };
  ok(feed.keyArgs === false, 'feed 字段不按参数分桶：各页并进同一个列表');
  ok(feed.merge(undefined, [{ __ref: 'Post:1' }, { __ref: 'Post:2' }], ctx).length === 2, '第一页：existing 缺省按空数组处理');
  const merged = feed.merge([{ __ref: 'Post:1' }, { __ref: 'Post:2' }], [{ __ref: 'Post:2' }, { __ref: 'Post:3' }], ctx);
  ok(merged.map((r) => r.__ref).join() === 'Post:1,Post:2,Post:3', '下一页追加到已有列表之后，重复的实体去重');
});

await T('NODE-326 多级缓存：L1 / L2 / 回源、单飞（修前 inflight 没定义、finally 派生的 Promise 没人接）', async () => {
  const l1 = new Map(); const l2 = new Map(); const pub = []; const setOpts = []; let loads = 0; let fail = false; let l1Ttl = 0; let redisGets = 0;
  const lru = { get: (k) => l1.get(k), set: (k, v, ttl) => { l1.set(k, v); l1Ttl = ttl; } };
  const redis = { get: async (k) => { redisGets++; return l2.get(k) ?? null; }, set: async (k, v, o) => { l2.set(k, v); setOpts.push(o); }, publish: async (...a) => { pub.push(a); } };
  const m = load('NODE-326', ['cachedGet'], { lru, redis });
  l2.set('c:a', '{"v":"L2"}');
  ok((await m.cachedGet('a', async () => 'DB')).v === 'L2' && l1.get('a').v === 'L2' && l1Ttl === 15000, 'L2 命中：回填 L1（15s）');
  redisGets = 0;
  ok((await m.cachedGet('a', async () => 'DB')).v === 'L2' && redisGets === 0, 'L1 命中：不碰 Redis');
  const loader = async () => { loads++; await H.tick(3); if (fail) throw new Error('db down'); return { v: 'DB' }; };
  const [x, y] = await Promise.all([m.cachedGet('b', loader), m.cachedGet('b', loader)]);
  ok(loads === 1 && x.v === 'DB' && y.v === 'DB' && l2.get('c:b') === '{"v":"DB"}' && setOpts[0].px === 300000 && pub.join() === 'cache-invalidate,b' && l1.get('b').v === 'DB', 'L1 / L2 都没有：单飞回源一次，写 L2（5 分钟）并广播');
  const before = H.noUnhandled.length; fail = true;
  ok((await H.throws(() => m.cachedGet('c', loader))) === 'db down', '回源失败：错误抛给调用方');
  await H.tick(5);
  ok(H.noUnhandled.length === before, '不产生 unhandledRejection（修前 p.finally(...) 的返回值没人接）');
  fail = false;
  ok((await m.cachedGet('c', loader)).v === 'DB', '失败后单飞记录已摘，重试能成功');
});

await T('NODE-076 接口幂等（修前顶层 router.post）：回放快照、处理中 409、失败不存快照', async () => {
  const store = new Map(); const dels = []; let ttlSeen = 0;
  const redis = {
    get: async (k) => store.get(k) ?? null,
    set: async (k, v, ...rest) => { if (rest.join() !== 'EX,60,NX') return; if (store.has(k)) return null; store.set(k, v); return 'OK'; },
    setex: async (k, ttl, v) => { store.set(k, v); ttlSeen = ttl; },
    del: async (k) => { store.delete(k); dels.push(k); },
  };
  const m = load('NODE-076', ['idempotent', 'registerOrderRoute'], { redis });
  const mw = m.idempotent();
  const mkCtx = (key, path = '/orders') => { const c = { method: 'POST', path, state: { user: { uid: 'u1' } }, status: 0, _h: {}, get: (h) => c._h[h], set: (k, v) => { c._h[k] = v; } }; if (key) c._h['idempotency-key'] = key; return c; };
  let ran = 0;
  await mw(mkCtx(null), async () => { ran++; });
  ok(ran === 1 && store.size === 0, '没带幂等头：直接放行');
  const c1 = mkCtx('K1');
  await mw(c1, async () => { ran++; c1.status = 201; c1.body = { orderId: 'o1' }; });
  ok(ran === 2 && c1.status === 201 && JSON.parse(store.get('idem:POST:/orders:u1:K1:result')).body.orderId === 'o1' && ttlSeen === 86400 && dels.join() === 'idem:POST:/orders:u1:K1:processing', '首次请求：执行业务，2xx 存 24h 快照，处理锁清掉');
  const c2 = mkCtx('K1');
  await mw(c2, async () => { ran++; });
  ok(ran === 2 && c2.status === 201 && c2.body.orderId === 'o1' && c2._h['idempotent-replayed'] === 'true', '重复请求：原样回放，不再执行');
  const c3 = mkCtx('K1', '/payments');
  await mw(c3, async () => { ran++; c3.status = 201; c3.body = { pay: 1 }; });
  ok(ran === 3 && c3.body.pay === 1, '作用域含接口路径：同 key 不同接口互不影响');
  store.set('idem:POST:/orders:u1:K2:processing', '1');
  const c4 = mkCtx('K2');
  await mw(c4, async () => { ran++; });
  ok(ran === 3 && c4.status === 409 && c4.body.code === 'PROCESSING' && store.has('idem:POST:/orders:u1:K2:processing'), '正在处理中的相同 key：409，不碰别人的锁');
  const c5 = mkCtx('K3');
  ok((await H.throws(() => mw(c5, async () => { throw new Error('biz failed'); }))) === 'biz failed' && dels.at(-1) === 'idem:POST:/orders:u1:K3:processing' && !store.has('idem:POST:/orders:u1:K3:result'), '业务抛错：清锁、不存快照、错误继续往上走');
  const c6 = mkCtx('K4');
  await mw(c6, async () => { c6.status = 500; c6.body = { code: 'ERR' }; });
  ok(!store.has('idem:POST:/orders:u1:K4:result') && !store.has('idem:POST:/orders:u1:K4:processing'), '5xx 不存快照：允许客户端修正后重试');
  const posts = []; const handler = async () => {};
  m.registerOrderRoute({ post: (...a) => { posts.push(a); } }, handler);
  ok(posts[0][0] === '/orders' && typeof posts[0][1] === 'function' && posts[0][1].length === 2 && posts[0][2] === handler, '挂载：idempotent() 生成的中间件在业务 handler 之前');
});

await T('NODE-136 W3C traceparent：入站解析与校验、出站透传采样标记', async () => {
  const m = load('NODE-136', ['extractContext', 'injectContext'], { require: realReq });
  const t32 = '4bf92f3577b34da6a3ce929d0e0e4736', s16 = '00f067aa0ba902b7';
  const good = m.extractContext({ traceparent: `00-${t32}-${s16}-01` });
  ok(good.traceId === t32 && good.parentSpanId === s16 && good.sampled === true, '合法 traceparent：复用 traceId');
  ok(m.extractContext({ traceparent: `00-${t32}-${s16}-00` }).sampled === false, 'flags 最低位为 0：不采样');
  const fresh = () => m.extractContext({ traceparent: `01-${t32}-${s16}-01` });
  const f1 = fresh();
  ok(/^[0-9a-f]{32}$/.test(f1.traceId) && f1.parentSpanId === null && f1.sampled === true && f1.traceId !== t32, '版本号不对：生成新 traceId');
  const bad = (tp) => m.extractContext({ traceparent: tp }).traceId !== t32;
  ok(bad(`00-${t32}-${s16}`) && bad(`00-${t32}-${s16}-1`) && bad(`00-${t32.slice(0, 31)}-${s16}-01`) && bad(`00-${t32}-${s16.toUpperCase()}-01`) && bad(`00-${t32}-zzf067aa0ba902b7-01`) && m.extractContext({}).traceId.length === 32, '缺 flags、flags 不是两位十六进制、traceId 位数不对、大写或非十六进制：一律当非法（修前少校验 flags）');
  const h1 = {}; m.injectContext(h1, { traceId: t32, sampled: true });
  const h2 = {}; m.injectContext(h2, { traceId: t32, sampled: false });
  const h3 = {}; m.injectContext(h3, { traceId: t32, sampled: true });
  ok(/^00-4bf92f3577b34da6a3ce929d0e0e4736-[0-9a-f]{16}-01$/.test(h1.traceparent), '出站：透传 traceId、换新的 spanId、保持采样');
  ok(/-00$/.test(h2.traceparent), '上游没采样：出站也标 00（修前写死 01）');
  ok(h3.traceparent.slice(35, 51) !== h1.traceparent.slice(35, 51), '每次出站的 spanId 都是新的');
});

await T('NODE-143 熔断器（只把调用示例包成函数）：三态流转、降级兜底、恢复', async () => {
  const incs = []; let rpcFail = false;
  const m = load('NODE-143', ['CircuitBreaker', 'loadUser', 'userBreaker'], { metrics: { inc: (k) => incs.push(k) }, rpc: { getUser: async (uid) => { if (rpcFail) throw new Error('rpc down'); return 'U:' + uid; } }, cachedUser: async (uid) => 'C:' + uid });
  let calls = 0;
  const fail = async () => { calls++; throw new Error('x'); };
  const b = new m.CircuitBreaker({ threshold: 3, cooldownMs: 0 });
  ok((await b.exec(async () => 'ok')) === 'ok' && b.state === 'closed', 'closed：正常放行');
  ok((await b.exec(fail, () => 'fb')) === 'fb' && (await b.exec(fail, () => 'fb')) === 'fb' && b.state === 'closed', '失败未到阈值：走降级，仍然 closed');
  await b.exec(fail, () => 'fb');
  ok(b.state === 'open' && incs.join() === 'breaker_open', '连续失败到阈值：open，并打点');
  await b.exec(async () => 'ok', () => 'fb');
  ok(b.state === 'closed', '冷却结束：half-open 探针成功 → closed');
  const strict = new m.CircuitBreaker({ threshold: 1, cooldownMs: 1e9 });
  ok((await H.throws(() => strict.exec(fail))) === 'x', 'closed 状态下失败且没给 fallback：原错误抛出');
  calls = 0;
  ok((await strict.exec(async () => 'ok', () => 'fb')) === 'fb' && calls === 0, 'open 且没到冷却期：不打下游，直接降级');
  ok((await H.throws(() => strict.exec(async () => 'ok'))) === 'circuit open', 'open 且没给 fallback：明确 reject（修前返回 undefined，调用方分不清是失败还是空结果）');
  const probe = new m.CircuitBreaker({ threshold: 1, cooldownMs: 0 });
  await H.throws(() => probe.exec(fail));
  await H.throws(() => probe.exec(fail));
  ok(probe.state === 'open' && incs.length === 4, 'half-open 探针失败：立刻回到 open');
  rpcFail = false;
  ok((await m.loadUser('u1')) === 'U:u1', 'loadUser：下游正常');
  rpcFail = true;
  const ub = m.userBreaker; ub.state = 'closed'; ub.failures = 0;
  ok((await m.loadUser('u1')) === 'C:u1', 'loadUser：下游挂了返回 Redis 旧值');
});

await T('NODE-148 服务间通信（grpc 是外部依赖；修前顶层 await）：重试配置、deadline、链路头透传', async () => {
  const made = {};
  class OrderService { constructor(addr, creds, opts) { made.client = [addr, creds, opts]; } getOrder(req, meta, opts, cb) { made.call = [req, meta.entries, opts]; cb(null, { id: req.orderId }); } }
  const m = load('NODE-148', ['getOrder'], { require: (n) => (n === '@grpc/grpc-js' ? { credentials: { createInsecure: () => 'INSECURE' }, Metadata: class { constructor() { this.entries = {}; } set(k, v) { this.entries[k] = v; } } } : realReq(n)), orderPkg: { OrderService }, currentTraceparent: () => '00-abc-def-01' });
  const [addr, creds, opts] = made.client;
  ok(addr === 'order:50051' && creds === 'INSECURE' && opts['grpc.enable_retries'] === 1, '连 order 服务，开启重试');
  const cfg = JSON.parse(opts['grpc.service_config']).methodConfig[0];
  ok(cfg.name[0].service === 'order.OrderService' && cfg.timeout === '0.3s' && cfg.retryPolicy.maxAttempts === 3 && cfg.retryPolicy.retryableStatusCodes.join() === 'UNAVAILABLE' && cfg.retryPolicy.backoffMultiplier === 2, '服务级配置：deadline、最多 3 次、只重试 UNAVAILABLE');
  const before = Date.now();
  const client = new OrderService();
  ok((await m.getOrder(client, 'o1')).id === 'o1' && made.call[0].orderId === 'o1' && made.call[1].traceparent === '00-abc-def-01' && made.call[2].deadline >= before + 300 && made.call[2].deadline <= Date.now() + 300, '调用：metadata 带 traceparent，调用级 deadline 300ms');
  client.getOrder = (req, meta, o, cb) => cb(new Error('DEADLINE_EXCEEDED'));
  ok((await H.throws(() => m.getOrder(client, 'o1'))) === 'DEADLINE_EXCEEDED', '出错时 reject');
});

await T('NODE-160 订单状态机（修前顶层 await、订单不存在直接崩、返回旧状态）：CAS 流转、延迟关单', async () => {
  const order = { id: 'o1', status: 'CREATED' }; let casCount = 1; const added = [];
  const tx = { order: { findUnique: async () => (order.id === null ? null : order), updateMany: async ({ where, data }) => { tx.last = [where, data]; if (casCount === 0) return { count: 0 }; order.status = data.status; return { count: 1 }; } } };
  const errs = { notFound: (msg) => Object.assign(new Error(msg), { status: 404 }), badRequest: (msg) => Object.assign(new Error(msg), { status: 400 }), conflict: (msg) => Object.assign(new Error(msg), { status: 409 }) };
  const m = load('NODE-160', ['TRANSITIONS', 'transition', 'scheduleAutoClose'], { db: { $transaction: async (fn) => fn(tx) }, ...errs });
  const r = await m.transition('o1', 'PAID');
  ok(r.status === 'PAID' && r.id === 'o1' && tx.last[0].id === 'o1' && tx.last[0].status === 'CREATED' && tx.last[1].status === 'PAID', 'CREATED → PAID：where 带当前状态做 CAS，返回的是流转后的状态');
  let e = null; try { await m.transition('o1', 'DONE'); } catch (x) { e = x; }
  ok(e && e.status === 400 && /非法流转 PAID → DONE/.test(e.message), '非法流转：拒绝');
  await m.transition('o1', 'SHIPPED'); await m.transition('o1', 'DONE');
  ok(order.status === 'DONE', '合法链路走得通');
  e = null; try { await m.transition('o1', 'PAID'); } catch (x) { e = x; }
  ok(e && e.status === 400, '终态不能再流转');
  order.status = 'CREATED'; casCount = 0;
  e = null; try { await m.transition('o1', 'PAID'); } catch (x) { e = x; }
  ok(e && e.status === 409 && order.status === 'CREATED', '并发下被别人先改了：CAS 落空 → 409');
  order.id = null; e = null; try { await m.transition('o404', 'PAID'); } catch (x) { e = x; }
  ok(e && e.status === 404, '订单不存在：404（修前读 null.status，TypeError）');
  m.scheduleAutoClose({ add: (...a) => { added.push(a); } }, 'o9');
  ok(added[0][0] === 'close' && added[0][1].orderId === 'o9' && added[0][2].delay === 900000 && added[0][2].jobId === 'close:o9', '下单后投递 15 分钟的延迟消息，jobId 防重复入队');
});

await T('NODE-164 支付回调（修前顶层 app.post、Koa 里混用 express.raw）：原始报文验签、幂等 CAS、同事务 outbox', async () => {
  const log = []; let sigOk = true; let count = 1;
  const tx = { payment: { updateMany: async ({ where, data }) => { log.push(['cas', where.orderId, where.status, data.status]); return { count }; } }, outbox: { create: async ({ data }) => { log.push(['outbox', data.bizId]); } } };
  const m = load('NODE-164', ['rawBody', 'registerPayCallback'], { verifySignature: (raw, sig, secret) => { log.push(['verify', raw instanceof Buffer, sig, secret]); return sigOk; }, PAY_SECRET: 'sec', db: { $transaction: async (fn) => fn(tx) } });
  const app = mkApp(); m.registerPayCallback(app);
  const stack = app.routes['/pay/callback'];
  ok(stack.length === 2 && stack[0].length === 2, '原始报文中间件在前，handler 在后');
  const body = async function* () { yield Buffer.from('{"orderId":"o1","trade'); yield Buffer.from('No":"t1"}'); };
  const ctx = { req: body(), request: {}, get: (h) => 'SIG', throw(s) { throw Object.assign(new Error('Unauthorized'), { status: s }); } };
  let nextRan = false;
  await stack[0](ctx, async () => { nextRan = true; });
  ok(nextRan && Buffer.isBuffer(ctx.request.body) && ctx.request.body.toString() === '{"orderId":"o1","tradeNo":"t1"}', '把请求体收成 Buffer 挂到 ctx.request.body');
  await stack[1](ctx);
  ok(log[0][0] === 'verify' && log[0][1] === true && log[0][2] === 'SIG' && log[0][3] === 'sec' && log[1].join() === 'cas,o1,PENDING,PAID' && log[2].join() === 'outbox,o1' && ctx.status === 200 && ctx.body === 'success', '验签 → CAS 改状态 → 同事务写 outbox → ACK');
  log.length = 0; count = 0;
  const ctx2 = { req: body(), request: {}, get: () => 'SIG', throw(s) { throw Object.assign(new Error('Unauthorized'), { status: s }); } };
  await stack[0](ctx2, async () => {}); await stack[1](ctx2);
  ok(log.length === 2 && !log.some((l) => l[0] === 'outbox') && ctx2.status === 200 && ctx2.body === 'success', '重复回调：CAS 落空、不写 outbox，照样 ACK');
  sigOk = false;
  const ctx3 = { req: body(), request: {}, get: () => 'SIG', throw(s) { throw Object.assign(new Error('Unauthorized'), { status: s }); } };
  await stack[0](ctx3, async () => {}); e = null; try { await stack[1](ctx3); } catch (x) { e = x; }
  ok(e && e.status === 401, '验签不过：401');
  var e;
});

await T('NODE-165 Webhook 投递：HMAC 签名、4xx 不重试、5xx / 429 / 网络错误退避重试、死信', async () => {
  const sleeps = []; const marks = []; let queue = [];
  const m = load('NODE-165', ['deliver'], { require: realReq, fetch: async (url, o) => { if (!queue.length) throw new Error('assert: no more responses'); const r = queue.shift(); if (r instanceof Error) throw r; return r; }, recordSuccess: (...a) => { marks.push(['ok', a[1].id]); }, recordDead: (...a) => { marks.push(['dead', a[2]]); }, deadLetter: async (...a) => { marks.push(['dlq', a[1].id]); }, sleep: async (ms) => { sleeps.push(ms); } });
  const sub = { id: 's1', secret: 'topsecret', url: 'https://hook.example/x' }; const ev = { id: 'e1', type: 'order.paid', data: { a: 1 } };
  let sent = null;
  queue = [{ ok: true }];
  const p = m.deliver(sub, ev);
  await m.__nope; void p;
  await p;
  const sentHeaders = m.__h;
  void sentHeaders; void sent;
  ok(marks[0][0] === 'ok' && sleeps.length === 0, '2xx：记成功，不重试');
  queue = [{ ok: false, status: 404 }];
  await m.deliver(sub, ev);
  ok(marks[1].join() === 'dead,no-retry' && sleeps.length === 0, '4xx：语义失败，不重试');
  queue = [new Error('ECONNRESET'), { ok: false, status: 503 }, { ok: false, status: 429 }, { ok: true }];
  await m.deliver(sub, ev);
  ok(marks.at(-1)[0] === 'ok' && sleeps.join() === '1000,2000,4000', '网络错误、5xx、429：按 1s / 2s / 4s 退避后重试，成功即止');
  queue = [{ ok: false, status: 500 }, { ok: false, status: 500 }, { ok: false, status: 500 }, { ok: false, status: 500 }, { ok: false, status: 500 }];
  await m.deliver(sub, ev);
  ok(marks.at(-1)[0] === 'dlq' && sleeps.slice(-5).join() === '1000,2000,4000,8000,16000', '5 次都失败：进死信');
});

await T('NODE-166 任务调度平台（node-cron / bullmq 是外部依赖）：tick 锁、分片 jobId、按 id 取模走原生 SQL', async () => {
  const scheduled = []; const added = []; const workers = []; let lockRet = 'OK'; const raws = []; const synced = [];
  class Queue { constructor(name, opts) { this.name = name; this.opts = opts; } add(...a) { added.push(a); } }
  class Worker { constructor(name, fn, opts) { workers.push({ name, fn, opts }); } }
  const db = { user: { count: async () => 8000 }, $queryRaw: (strings, ...values) => { raws.push([strings.join('?'), ...values]); return 'ROWS'; } };
  const m = load('NODE-166', [], { require: (n) => (n === 'node-cron' ? { schedule: (expr, fn) => { scheduled.push([expr, fn]); } } : n === 'bullmq' ? { Queue, Worker } : realReq(n)), process: { env: { INSTANCE_ID: 'inst-2' } }, redis: { set: async (...a) => { m_set = a; return lockRet; } }, db, syncBatch: async (rows) => { synced.push(rows); } });
  var m_set;
  ok(scheduled.length === 1 && scheduled[0][0] === '*/5 * * * *' && workers.length === 1 && workers[0].name === 'sync' && workers[0].opts.concurrency === 4 && workers[0].opts.connection.host === '127.0.0.1', 'cron 每 5 分钟；worker 与队列同一个 connection 配置（修前 Worker、taskQueue 都没定义）');
  await scheduled[0][1]();
  ok(m_set[0].startsWith('cron:sync:20') && m_set[1] === 'inst-2' && m_set.slice(2).join() === 'PX,240000,NX' && added.length === 8, '先抢 tick 锁（PX + NX），抢到才投 8 个分片');
  ok(added.map((a) => a[2].jobId).join() === [...Array(8)].map((_, s) => `sync:${m_set[0].slice(10)}:${s}`).join() && added[3][1].shard === 3 && added[3][1].total === 8000 && added[0][2].attempts === 3 && added[0][2].backoff.delay === 2000, '每个分片一个 jobId，带重试与退避');
  added.length = 0; lockRet = null;
  await scheduled[0][1]();
  ok(added.length === 0, '锁被别的实例拿了：不重复投递');
  await workers[0].fn({ data: { shard: 3, total: 8 } });
  ok(raws[0].join() === 'SELECT id FROM "user" WHERE id % ? = ?,8,3' && synced[0] === 'ROWS', '按 id 取模分片：Prisma 的 where 没有 mod，用参数化的原生 SQL（修前写了不存在的 mod 过滤）');
});

await T('NODE-167 开放平台鉴权（修前顶层 app.use 带路径）：应用状态、时间戳防重放、签名、按应用限流', async () => {
  let app = { appKey: 'ak1', status: 'ACTIVE', secret: 's', rateLimit: 10 }; let sigOk = true; let allow = true; const tb = [];
  const m = load('NODE-167', ['installOpenApiAuth'], { db: { app: { findUnique: async ({ where }) => (where.appKey === 'ak1' ? app : null) } }, verifySig: (secret, ctx) => { m_sig = secret; return sigOk; }, tokenBucket: async (key, limit) => { tb.push([key, limit]); return allow; } });
  var m_sig; var m_sig2;
  const uses = []; m.installOpenApiAuth({ use: (...a) => { uses.push(a); } });
  const mw = uses[0][1];
  ok(uses[0][0] === '/open/v1' && typeof mw === 'function', '挂在 router.use 上');
  const mkCtx = (key = 'ak1', ts = Date.now()) => { const c = { _h: { 'x-api-key': key, 'x-timestamp': String(ts) }, state: {}, status: 0, get: (h) => c._h[h], throw(s, msg) { throw Object.assign(new Error(String(s) + ' ' + (msg || '')), { status: s }); } }; return c; };
  const attempt = async (ctx) => { let ran = false; let e = null; try { await mw(ctx, async () => { ran = true; }); } catch (x) { e = x; } return { ran, e, ctx }; };
  ok((await attempt(mkCtx('nope'))).e.status === 401, 'appKey 不认识：401');
  const saved = app; app = { ...saved, status: 'REVOKED' };
  ok((await attempt(mkCtx())).e.status === 401, '应用已停用：401');
  app = saved;
  const drift = await attempt(mkCtx('ak1', Date.now() - 301_000));
  ok(drift.e.status === 401 && /timestamp drifted/.test(drift.e.message), '时间戳偏差超过 5 分钟：401');
  sigOk = false;
  ok(/bad signature/.test((await attempt(mkCtx())).e.message) && m_sig === 's', '签名不对：401');
  sigOk = true; allow = false;
  const limited = await attempt(mkCtx());
  ok(limited.ran === false && limited.ctx.status === 429 && limited.ctx.body.code === 'RATE_LIMITED' && tb.at(-1)[0] === 'open:ak1' && tb.at(-1)[1] === 10, '限流桶按 appKey 建、容量取应用配额；超限 429');
  allow = true;
  const passed = await attempt(mkCtx());
  ok(passed.ran && passed.ctx.state.app === saved, '全部通过：ctx.state.app 就位，放行');
});

await T('NODE-182 视频转码（bullmq 是外部依赖；修前 Worker 没 import）：并行多清晰度、更新状态、回调', async () => {
  const workers = []; const one = []; const ups = []; const pubs = []; const upsDb = [];
  class Worker { constructor(name, fn, opts) { workers.push({ name, fn, opts }); } }
  const m = load('NODE-182', [], { require: (n) => (n === 'bullmq' ? { Worker } : realReq(n)), ffprobeMeta: async (src) => ({ durationMs: 65000 }), transcodeOne: async (src, p) => { one.push([src, p.name]); return 'out-' + p.name; }, uploadHlsToOss: async (r) => { ups.push(r); }, db: { file: { update: async (a) => { upsDb.push(a); } } }, mq: { publish: async (...a) => { pubs.push(a); } } });
  ok(workers.length === 1 && workers[0].name === 'transcode' && workers[0].opts.concurrency === 2 && workers[0].opts.timeout === 3600000, 'worker：并发 2、单任务 1 小时超时');
  await workers[0].fn({ data: { fileId: 'f1', src: 's3://v/1.mp4', presets: [{ name: '720p', height: 720, bitrate: '2M' }, { name: '480p', height: 480, bitrate: '1M' }] } });
  ok(one.map((x) => x.join(':')).join() === 's3://v/1.mp4:720p,s3://v/1.mp4:480p' && ups[0].join() === 'out-720p,out-480p', '先探针，再并行转多个清晰度，切片上传');
  ok(upsDb[0].where.id === 'f1' && upsDb[0].data.status === 'READY' && upsDb[0].data.durationMs === 65000 && pubs[0][0] === 'video.transcoded' && pubs[0][1].fileId === 'f1', '更新文件状态，发事件回调业务方');
});

await T('NODE-274 水合安全与 chunk 降级（tsx；修前 useState 没 import、window 顶层副作用）：固定 seed、资源错误监听', async () => {
  const hh = H.h(); const reports = []; let stale = true; let reloads = 0;
  class HTMLScriptElement { constructor(src) { this.src = src; } }
  const win = { addEventListener: (ev, fn, capture) => { win.h = [ev, fn, capture]; } };
  const m = load('NODE-274', ['Campaign', 'installChunkFallback'], { require: H.reqReact(hh.hooks, { 'react/jsx-runtime': H.RT }), Shuffle: 'Shuffle', report: (...a) => { reports.push(a); }, isStaleChunk: () => stale, window: win, HTMLScriptElement, location: { reload: () => { reloads++; } } });
  const el = hh.mount(m.Campaign, { items: ['a', 'b'] });
  ok(el.type === 'Shuffle' && el.props.seed === 12345 && el.props.items.length === 2, 'seed 固定：SSR 与 CSR 渲染一致');
  m.installChunkFallback();
  ok(win.h[0] === 'error' && win.h[2] === true, '资源加载错误不冒泡：监听要开捕获阶段');
  win.h[1]({ target: new HTMLScriptElement('https://cdn/app.12345678.js') });
  ok(reports[0][0] === 'chunk-fail' && reports[0][1].src === 'https://cdn/app.12345678.js' && reloads === 1, 'script 加载失败：上报；是旧 chunk 就刷新拿新 HTML');
  stale = false; win.h[1]({ target: new HTMLScriptElement('https://cdn/x.js') });
  win.h[1]({ target: {} });
  ok(reports.length === 2 && reloads === 1, '不是旧 chunk 只上报；非 script 元素的事件忽略');
});

await T('NODE-282 消息不丢（修前顶层 await、eachMessage 里没有 resolveOffset）：outbox 先落库后投递、eachBatch 手动提交', async () => {
  const log = []; let sendFail = false; let runCfg = null; const resolved = []; let hearts = 0; let failAt = 1;
  const db = { outbox: { insert: async (r) => { log.push('insert'); }, update: async (id, d) => { log.push('update:' + d.status); } } };
  const producer = { send: async (r) => { log.push('send:' + r.topic + ':' + r.messages[0].key); if (sendFail) throw new Error('broker down'); } };
  const consumer = { run: async (cfg) => { runCfg = cfg; } };
  const m = load('NODE-282', ['publishWithOutbox', 'startConsumer'], { db, producer, process: async (v) => { if (v.n === failAt) throw new Error('poison'); log.push('process:' + v.n); } });
  await m.publishWithOutbox({ id: 'e1', type: 'order.paid', n: 1 });
  ok(log.join() === 'insert,send:order.paid:e1,update:sent', '先落库、再投递、成功后标 sent');
  log.length = 0; sendFail = true;
  await m.publishWithOutbox({ id: 'e2', type: 'order.paid', n: 1 });
  ok(log.join() === 'insert,send:order.paid:e2', '投递失败：不标 sent，留给补偿任务（不抛错）');
  await m.startConsumer(consumer);
  ok(runCfg.autoCommit === false && typeof runCfg.eachBatch === 'function' && runCfg.eachMessage === undefined, '关掉自动提交，在 eachBatch 里手动推进 offset');
  log.length = 0;
  await runCfg.eachBatch({ batch: { messages: [{ offset: '0', value: '{"n":0}' }, { offset: '1', value: '{"n":2}' }] }, resolveOffset: (o) => { resolved.push(o); }, heartbeat: async () => { hearts++; } });
  ok(log.join() === 'process:0,process:2' && resolved.join() === '0,1' && hearts === 2, '每条处理成功才 resolveOffset，期间保活');
  log.length = 0; resolved.length = 0;
  ok((await H.throws(() => runCfg.eachBatch({ batch: { messages: [{ offset: '5', value: '{"n":1}' }, { offset: '6', value: '{"n":0}' }] }, resolveOffset: (o) => { resolved.push(o); }, heartbeat: async () => {} }))) === 'poison' && resolved.length === 0 && log.length === 0, '处理失败：不提交，后面的消息不再消费');
});

H.done(15);
})();
