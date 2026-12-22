// g150 行为断言 C 段：NODE-126 ~ NODE-1000（15 段：11 张改动 + 4 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g150c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = require;
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const quiet = { log() {}, error() {}, warn() {}, info() {} };
// Koa 风格的 ctx.throw：4xx 默认 expose
const KoaErr = (status, msg) => Object.assign(new Error(msg || ({ 403: 'Forbidden', 404: 'Not Found' }[status] || 'err')), { status, expose: status < 500 });
const koaCtx = (o = {}) => ({ throw(status, msg) { throw KoaErr(status, msg); }, ...o });
const routerCls = (r) => function Router() { return r; };   // 题卡写的是 new Router()
const koaRouter = () => { const r = { routes: [] }; for (const m of ['get', 'post', 'delete', 'put', 'use']) r[m] = (...args) => { r.routes.push({ m, args }); return r; }; return r; };
const expressApp = () => { const a = { stack: [] }; a.use = (...args) => { a.stack.push({ use: args }); return a; }; for (const m of ['get', 'post', 'put', 'delete', 'all']) a[m] = (p, ...h) => { a.stack.push({ m, p, h }); return a; }; a.listen = (p) => { a.port = p; return a; }; return a; };
const route = (app, method, path) => app.stack.find((s) => s.m === method && s.p === path).h[0];

(async () => {
await T('NODE-126 对象存储直传（修前 oss / app 未定义；分片初始化是模块顶层的 await）', async () => {
  const router = koaRouter(); const ossCalls = []; const updates = []; const auth = function auth() {};
  const m = load('NODE-126', ['initUpload', 'partUrl'], { require: (n) => (n === '@koa/router' ? routerCls(router) : realReq(n)), auth,
    oss: { initMultipartUpload: async (k) => { ossCalls.push(['init', k]); return { uploadId: 'up-1' }; }, signatureUrl: (...a) => { ossCalls.push(['sign', ...a]); return 'https://signed'; }, completeMultipartUpload: async (...a) => { ossCalls.push(['complete', ...a]); } },
    db: { file: { update: async (o) => { updates.push(o); } } }, MAX_VIDEO: 1000, CDN_HOST: 'https://cdn' });
  ok((await m.initUpload('f1')) === 'up-1' && ossCalls[0][0] === 'init' && ossCalls[0][1] === 'video/f1.mp4', '分片初始化：拿到 uploadId');
  ok(m.partUrl('video/f1.mp4', 'up-1', 3) === 'https://signed' && ossCalls[1][0] === 'sign' && ossCalls[1][1] === 'video/f1.mp4' && ossCalls[1][2].method === 'PUT' && ossCalls[1][2].expires === 1800 && JSON.stringify(ossCalls[1][2].subResource) === '{"uploadId":"up-1","partNumber":3}', '分片预签名 PUT URL：30 分钟有效，签名里带 uploadId 与分片号');
  const r = router.routes[0];
  ok(r.m === 'post' && r.args[0] === '/api/upload/complete' && r.args[1] === auth && typeof r.args[2] === 'function', '合并接口先过鉴权中间件');
  const h = r.args[2];
  const mk = (parts) => koaCtx({ request: { body: { fileId: 'f1', uploadId: 'up-1', parts } } });
  ok(await H.throws(() => h(mk([{ number: 1, etag: 'a', size: 600 }, { number: 2, etag: 'b', size: 600 }]))) === 'size/parts exceeded', '总大小超限：400');
  ok(await H.throws(() => h(mk(Array.from({ length: 10001 }, (_, i) => ({ number: i, etag: 'e', size: 0 }))))) === 'size/parts exceeded', '分片数超 10000：400');
  const c = mk([{ number: 1, etag: 'a', size: 600 }, { number: 2, etag: 'b', size: 300 }]);
  await h(c);
  ok(ossCalls[2][0] === 'complete' && ossCalls[2][1] === 'video/f1.mp4' && ossCalls[2][2] === 'up-1' && ossCalls[2][3] === c.request.body.parts, '发起合并：对象名、uploadId、分片列表');
  ok(updates[0].where.id === 'f1' && updates[0].data.status === 'READY' && updates[0].data.total === 900 && c.body.url === 'https://cdn/video/f1.mp4', '元数据入库，返回 CDN 地址');
});

await T('NODE-718 BFF 缓存（修前 LRUCache 没 import；renderPage 里用了不在作用域的 res）', async () => {
  let now = 1000;
  class LRUCache { constructor(o) { this.o = o; this.map = new Map(); } get(k) { const e = this.map.get(k); if (!e) return undefined; if (now - e.at > this.o.ttl) { this.map.delete(k); return undefined; } return e.v; } set(k, v) { this.map.set(k, { v, at: now }); } }
  const keys = []; let renders = 0;
  const m = load('NODE-718', ['renderPage', 'pageCache'], { require: (n) => (n === 'lru-cache' ? { LRUCache } : realReq(n)), hash: (a) => { keys.push(a); return JSON.stringify(a); }, render: async (req) => { renders++; return `<html>${req.url}</html>`; } });
  ok(m.pageCache.o.max === 10000 && m.pageCache.o.ttl === 30000, '页面缓存：最多 1 万条、TTL 30s');
  const mkRes = () => { const h = {}; return { setHeader: (k, v) => { h[k] = v; }, h }; };
  const req = { url: '/home', profile: 'mobile', grayBucket: 'b', locale: 'zh' };
  let res = mkRes();
  ok((await m.renderPage(req, res)) === '<html>/home</html>' && res.h['X-Cache'] === 'MISS' && renders === 1, '未命中：渲染并标 MISS');
  res = mkRes();
  ok((await m.renderPage(req, res)) === '<html>/home</html>' && res.h['X-Cache'] === 'HIT' && renders === 1 && JSON.stringify(keys.at(-1)) === JSON.stringify(['/home', 'mobile', 'b', 'zh']), '命中：不重复渲染，标 HIT');
  res = mkRes();
  await m.renderPage({ ...req, grayBucket: 'c' }, res);
  ok(res.h['X-Cache'] === 'MISS' && renders === 2, '灰度标记不同：不串页');
  now += 30001; res = mkRes();
  await m.renderPage(req, res);
  ok(res.h['X-Cache'] === 'MISS' && renders === 3, '超过 TTL：重新渲染');
});

await T('NODE-054 SSR 性能保障（修前 app.get 配 Koa 的 ctx、app 未定义）', async () => {
  let rendered; let redisInst;
  const renderToPipeableStream = (el, opts) => { rendered = el; setImmediate(() => { opts.onAllReady(); }); return { pipe(dest) { dest.write(`<html>${el.props.url}</html>`); dest.end(); return dest; } }; };
  class Redis { constructor() { redisInst = this; this.store = {}; } async get(k) { return this.store[k] ?? null; } async setex(k, s, v) { this.store[k] = v; this.s = s; } }
  const app = expressApp();
  let t = 1000000; const rwt = [];
  const m = load('NODE-054', ['renderPage', 'rateLimit', 'registerSsrRoutes', 'buckets'], { require: (n) => ({ 'react-dom/server': { renderToPipeableStream }, ioredis: Redis }[n] ?? realReq(n)), App: function App() {}, Date: { now: () => t }, renderWithTimeout: (...a) => { rwt.push(a); } });
  m.registerSsrRoutes(app);
  const r1 = await m.renderPage('/home');
  ok(r1.hit === false && r1.html === '<html>/home</html>' && rendered.props.url === '/home' && redisInst.store['ssr:page:/home'] === '<html>/home</html>' && redisInst.s === 60, '匿名页整页渲染，缓存 60s');
  ok((await m.renderPage('/home')).hit === true, '第二次命中缓存');
  let pass = 0;
  for (let i = 0; i < 20; i++) if (m.rateLimit('1.1.1.1')) pass++;
  ok(pass === 20 && m.rateLimit('1.1.1.1') === false && m.buckets.has('1.1.1.1'), '令牌桶：容量 20，用完拒绝');
  t += 1000;
  ok(m.rateLimit('1.1.1.1') === true, '过 1 秒回 5 个令牌');
  const res = () => { const r = { statusCode: 200, typeName: null, sent: null, file: null }; r.status = (c) => { r.statusCode = c; return r; }; r.sendFile = (f, o) => { r.file = [f, o]; }; r.type = (x) => { r.typeName = x; return r; }; r.send = (b) => { r.sent = b; }; return r; };
  const h = route(app, 'get', '*');
  let r;
  for (let i = 0; i < 21; i++) { r = res(); await h({ ip: '3.3.3.3', cookies: {}, url: '/x' }, r); }
  ok(r.statusCode === 503 && r.file[0] === 'shell.html' && r.file[1].root === 'public', '过载：降级为 CSR 壳');
  r = res();
  await h({ ip: '4.4.4.4', cookies: {}, url: '/anon' }, r);
  ok(r.typeName === 'html' && r.sent === '<html>/anon</html>', '匿名用户：走整页缓存');
  r = res();
  await h({ ip: '5.5.5.5', cookies: { sid: 's' }, url: '/me' }, r);
  ok(rwt[0][0].url === '/me' && rwt[0][2] === 3000, '登录用户：个性化渲染，3s 超时');
});

await T('NODE-077 反爬（实跑器报 OK，但逻辑是错的：封禁写进 Set 又被 EXPIRE 0 整个删掉，带 TTL 的封禁键从没被检查过）', async () => {
  const d = new Map();
  const redis = {
    d,
    exists: async (k) => (d.has(k) ? 1 : 0),
    setex: async (k, s, v) => { d.set(k, v); },
    incr: async (k) => { const v = (Number(d.get(k)) || 0) + 1; d.set(k, v); return v; },
    expire: async (k, s) => { if (s <= 0) d.delete(k); return 1; },
    sadd: async (k, mem) => { if (!(d.get(k) instanceof Set)) d.set(k, new Set()); d.get(k).add(mem); return 1; },
    sismember: async (k, mem) => (d.get(k) instanceof Set && d.get(k).has(mem) ? 1 : 0),
  };
  let captcha = false; const warns = [];
  const m = load('NODE-077', ['antiCrawler', 'RISK_LEVELS'], { redis, verifyCaptcha: async () => captcha, log: { warn: (o) => warns.push(o) } });
  const pass = async (ip, headers = {}, uid) => { let next = 0; const c = koaCtx({ ip, status: 200, state: { user: uid ? { uid } : null }, headers, get: (k) => headers[k.toLowerCase()] ?? '' }); await m.antiCrawler(c, async () => { next++; }); return { next, c }; };
  let r = await pass('1.1.1.1');
  ok(r.next === 1 && r.c.status === 200 && r.c.body === undefined, '低频请求：放行');
  captcha = true;
  ok((await pass('1.1.1.1', { 'x-captcha-token': 'ok' })).next === 1, '验证码通过：放行');
  captcha = false;
  r = await pass('1.1.1.1', { 'x-captcha-token': 'bad' });
  ok(r.next === 0 && r.c.status === 403 && r.c.body.code === 'CAPTCHA_FAILED', '验证码没过：403');
  for (let i = 0; i < 60; i++) await pass('2.2.2.2');
  r = await pass('2.2.2.2');
  ok(r.next === 0 && r.c.status === 401 && r.c.body.code === 'NEED_CAPTCHA' && r.c.body.captchaUrl === '/captcha/challenge', '1 分钟超过 60 次：要求人机验证');
  r = await pass('7.7.7.7', { 'x-req-interval': 'fixed' });
  ok(r.next === 0 && r.c.status === 401, '请求间隔过于均匀：判定为脚本');
  for (let i = 0; i < 300; i++) await pass('3.3.3.3');
  r = await pass('3.3.3.3');
  ok(r.next === 0 && r.c.status === 403 && r.c.body.code === 'BLOCKED' && d.get('block:ip:3.3.3.3') === '1' && warns[0].event === 'crawler_blocked' && warns[0].ip === '3.3.3.3', '超过 300 次：写 1 小时的封禁键并记日志');
  r = await pass('3.3.3.3');
  ok(r.next === 0 && r.c.status === 403 && r.c.body.code === 'BLOCKED' && d.get('req:3.3.3.3') === 301, '封禁期内直接拒绝，不再计数（修前封禁记录被删，每次都是重新判定）');
  ok((await pass('8.8.8.8')).next === 1, '别的 IP 不受影响');
  d.set('block:uid:9', '1');
  r = await pass('9.9.9.9', {}, 9);
  ok(r.next === 0 && r.c.body.code === 'BLOCKED', '按 uid 封禁同样生效');
});

await T('NODE-092 服务间通信选型（修前客户端调用是模块顶层的 await）：gRPC 服务端与 Promise 封装', async () => {
  const binds = []; let started = 0; let svc; let loaded; const watched = [];
  let serverInst; class Server { constructor() { serverInst = this; } addService(s, impl) { svc = { s, impl }; } bindAsync(addr, creds, cb) { binds.push([addr, creds]); this.cb = cb; } start() { started++; } }
  const creds = { name: 'insecure' };
  const grpc = { status: { NOT_FOUND: 5 }, Server, ServerCredentials: { createInsecure: () => ({ name: 'server-insecure' }) }, credentials: { createInsecure: () => creds },
    loadPackageDefinition: () => { const UserService = function UserService(addr, c) { this.addr = addr; this.creds = c; }; UserService.service = { serviceName: 'user.v1.UserService' }; return { user: { v1: { UserService } } }; } };
  const users = new Map([[42, { id: 42, name: 'a', roles: ['admin'] }]]);
  const m = load('NODE-092', ['createUserServiceClient', 'getUser'], { require: (n) => ({ '@grpc/grpc-js': grpc, '@grpc/proto-loader': { loadSync: (f) => { loaded = f; return { proto: 1 }; } } }[n] ?? realReq(n)),
    userService: { find: async (id) => users.get(id) ?? null },
    orderService: { watchByUser: (uid) => { const s = new EventEmitter(); s.uid = uid; s.close = () => { s.closed = true; }; watched.push(s); return s; } } });
  ok(loaded === 'user.proto' && svc.s.serviceName === 'user.v1.UserService' && binds[0][0] === '0.0.0.0:50051' && binds[0][1].name === 'server-insecure', '加载 proto、注册服务实现、绑定端口');
  serverInst.cb();
  const calls = [];
  await svc.impl.GetUser({ request: { uid: 42 } }, (...a) => { calls.push(a); });
  ok(calls[0][0] === null && JSON.stringify(calls[0][1]) === '{"uid":42,"name":"a","roles":["admin"]}', '查到用户：回调返回');
  await svc.impl.GetUser({ request: { uid: 1 } }, (...a) => { calls.push(a); });
  ok(calls[1][0].code === 5 && calls[1][0].message === '用户不存在', '查不到：NOT_FOUND');
  const call = new EventEmitter(); call.request = { uid: 7 }; call.writes = []; call.write = (x) => { call.writes.push(x); }; call.end = () => { call.ended = true; };
  svc.impl.StreamOrders(call);
  ok(watched[0].uid === 7, '服务端流式：按用户订阅订单');
  watched[0].emit('data', { id: 1, status: 'paid', ts: 9 });
  ok(JSON.stringify(call.writes[0]) === '{"order_id":1,"status":"paid","updated_at":9}', '有变化就往客户端写');
  watched[0].emit('end');
  ok(call.ended === true, '上游结束：结束这次调用');
  call.emit('cancelled');
  ok(watched[0].closed === true, '客户端取消：关掉订阅');
  const client = m.createUserServiceClient();
  ok(client.addr === 'user-service:50051' && client.creds === creds && started === 1, '客户端连下游地址；bindAsync 回调里才 start');
  client.GetUser = (req, cb) => cb(new Error('UNAVAILABLE'));
  ok(await H.throws(() => m.getUser(client, 42)) === 'UNAVAILABLE', 'callback 风格：出错时 promise 拒绝');
  client.GetUser = (req, cb) => cb(null, { uid: 42 });
  ok((await m.getUser(client, 42)).uid === 42, '成功时拿到结果');
});

await T('NODE-144 削峰填谷（修前 app.post 配 Koa 的 ctx、app 未定义；监控定时器在模块顶层启动）', async () => {
  let queue; let worker; const adds = []; let left = 3; const evals = []; const txs = []; const gauges = []; const intervals = [];
  class Queue { constructor(name, opts) { queue = { name, opts }; } async add(...a) { adds.push(a); return {}; } async getJobCounts() { return { waiting: 17 }; } }
  class Worker { constructor(name, fn, opts) { worker = { name, fn, opts }; } }
  const router = koaRouter(); const redisObj = { eval: async (...a) => { evals.push(a); return left; } };
  const m = load('NODE-144', ['startBacklogMonitor', 'SECKILL_LUA'], { require: (n) => ({ bullmq: { Queue, Worker }, '@koa/router': routerCls(router) }[n] ?? realReq(n)), redis: redisObj, genOrderId: () => 'ord-1', createOrderTx: async (d) => { txs.push(d); }, metrics: { gauge: (...a) => { gauges.push(a); } }, setInterval: (fn, ms) => { const h = { fn, ms, unref() { this.un = true; } }; intervals.push(h); return h; } });
  ok(queue.name === 'orders' && worker.opts.concurrency === 50 && worker.opts.limiter.max === 500 && worker.opts.limiter.duration === 1000 && worker.opts.connection === redisObj && queue.opts.connection === redisObj, '消费端：并发 50，组内限速 500/s');
  const h = router.routes[0].args[1];
  left = -1;
  let c = koaCtx({ params: { id: 'sku1' } });
  await h(c);
  ok(c.status === 409 && c.body.msg === 'sold out' && adds.length === 0 && evals[0][0].includes('decr') && evals[0][1] === 1 && evals[0][2] === 'stock:sku1', 'Lua 预扣失败：409，不入队');
  left = 3;
  c = koaCtx({ params: { id: 'sku1' }, state: { uid: 7 } });
  await h(c);
  ok(c.status === 202 && c.body.orderId === 'ord-1' && c.body.status === 'QUEUED' && adds[0][0] === 'create' && JSON.stringify(adds[0][1]) === JSON.stringify({ uid: 7, skuId: 'sku1', orderId: 'ord-1' }) && adds[0][2].attempts === 3 && adds[0][2].backoff.delay === 1000, '预扣成功：202 受理，任务带重试与退避入队');
  await worker.fn({ data: adds[0][1] });
  ok(JSON.stringify(txs[0]) === JSON.stringify(adds[0][1]), 'worker 按业务数据建单');
  ok(intervals.length === 0, '加载时不启动监控定时器');
  m.startBacklogMonitor();
  ok(intervals.length === 1 && intervals[0].ms === 5000 && intervals[0].un === true, '启动后每 5 秒采一次队列长度，定时器 unref');
  intervals[0].fn();
  await H.tick();
  ok(gauges.join() === 'mq_waiting,17', '积压指标上报');
});

await T('NODE-145 缓存一致性（核对无误）：删缓存 → 写库 → 延迟再删', async () => {
  const seq = [];
  const m = load('NODE-145', ['updateProduct'], { redis: { del: async (k) => { seq.push('del:' + k); } }, db: { product: { update: async (o) => { seq.push('db:' + o.where.id); } } }, delayQueue: { push: async (o) => { seq.push(`delay:${o.key}:${o.delayMs}`); } } });
  await m.updateProduct(9, { price: 100 });
  ok(seq.join() === 'del:product:9,db:9,delay:product:9:500', '先删、再写库、500ms 后二次删除');
});

await T('NODE-162 IM 消息服务（修前 io 未定义，连接处理直接写在模块顶层）', async () => {
  const io = { on: (ev, fn) => { io[ev] = fn; } };
  const online = new Map(); const sets = []; const incrs = []; const pubs = []; const hsets = []; const upd = []; const acks = [];
  let setResult = 'OK';
  const m = load('NODE-162', ['registerImHandlers'], { io, online, redis: { set: async (...a) => { sets.push(a); return setResult; }, incr: async (k) => { incrs.push(k); return incrs.length; }, hset: async (...a) => { hsets.push(a); } }, mq: { publish: async (...a) => { pubs.push(a); } }, db: { user: { update: async (o) => { upd.push(o); } } } });
  m.registerImHandlers(io);
  ok(typeof io.connection === 'function', '注册连接事件');
  const socket = new EventEmitter(); socket.handshake = { auth: { uid: 'u9' } }; socket.id = 'sid-1';
  const realEmit = socket.emit.bind(socket);
  socket.emit = (ev, d) => { acks.push([ev, d]); };          // 服务端 → 客户端：只记录，不回派给自己的监听器
  const send = (ev, d) => { realEmit(ev, d); };                         // 客户端 → 服务端：派发给监听器
  const wait = async () => { for (let i = 0; i < 12; i++) await H.tick(2); };
  io.connection(socket);
  ok(online.get('u9') === 'sid-1', '上线：记录 uid → socket');
  send('msg', { clientMsgId: 'c1', to: 'u2', body: 'hi' });
  await wait();
  ok(sets[0][0] === 'msg:dedup:c1' && sets[0].slice(1).join() === '1,PX,86400000,NX' && incrs[0] === 'seq:u2:u9', 'clientMsgId 去重；会话内递增 seq');
  ok(pubs[0][0] === 'im.deliver' && pubs[0][1].from === 'u9' && pubs[0][1].to === 'u2' && pubs[0][1].seq === 1 && pubs[0][1].body === 'hi' && acks[0][0] === 'msg:ack' && acks[0][1].clientMsgId === 'c1' && acks[0][1].seq === 1, '先落投递队列，再给发送方 ACK');
  setResult = null;
  send('msg', { clientMsgId: 'c1', to: 'u2', body: 'hi' });
  await wait();
  ok(pubs.length === 1 && acks.length === 1, '重复的 clientMsgId：不落队列、不回 ACK');
  send('msg:ack', { seq: 5 });
  send('msg:read', { convKey: 'u2:u9', seq: 6 });
  await wait();
  ok(JSON.stringify(upd[0]) === JSON.stringify({ where: { id: 'u9' }, data: { lastAckSeq: 5 } }) && hsets[0].join() === 'read:u9,u2:u9,6', '已送达、已读各记一个游标');
});

await T('NODE-288 消息与事务一致性（修前 outbox 记录的 id 取自不存在的 event；relay 定时器在模块顶层启动）', async () => {
  const ins = []; const sends = []; const ups = []; const chain = []; const intervals = [];
  const pending = [{ id: 'e1', type: 'order.created', payload: { a: 1 } }, { id: 'e2', type: 'order.paid', payload: { b: 2 } }];
  const db = {
    transaction: async (fn) => { const tx = { orders: { insert: async (o) => { ins.push(['orders', o]); } }, outbox: { insert: async (o) => { ins.push(['outbox', o]); } } }; await fn(tx); },
    outbox: { where: (q) => { chain.push(['where', q]); return db.outbox; }, orderBy: (f) => { chain.push(['orderBy', f]); return db.outbox; }, limit: (n) => { chain.push(['limit', n]); return Promise.resolve(pending); }, update: async (...a) => { ups.push(a); } },
  };
  const producer = { send: async (msg) => { sends.push(msg); } };
  const m = load('NODE-288', ['placeOrder', 'startRelay'], { require: realReq, db, producer, setInterval: (fn, ms) => { const h = { fn, ms }; intervals.push(h); return h; } });
  const order = { id: 'o1', amount: 9 };
  await m.placeOrder(order);
  ok(ins[0][0] === 'orders' && ins[0][1] === order && ins[1][0] === 'outbox' && ins[1][1].type === 'order.created' && ins[1][1].payload === order && ins[1][1].status === 'pending' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ins[1][1].id), '业务数据与 outbox 记录在同一个事务里，事件 id 是新生成的 uuid');
  ok(intervals.length === 0, '加载时不启动 relay');
  m.startRelay();
  ok(intervals.length === 1 && intervals[0].ms === 1000, 'relay 每秒扫一次');
  await intervals[0].fn();
  ok(chain.map((c) => c[0]).join() === 'where,orderBy,limit' && chain[0][1].status === 'pending' && chain[1][1] === 'created_at' && chain[2][1] === 100, '按创建时间取最早的一批未投递记录');
  ok(sends.length === 2 && sends[0].topic === 'order.created' && sends[0].messages[0].key === 'e1' && sends[0].messages[0].value === JSON.stringify({ a: 1 }) && sends[1].topic === 'order.paid', '逐条投递：topic 取事件类型，key 取事件 id，value 是 payload');
  ok(ups.length === 2 && ups[0][0] === 'e1' && ups[0][1].status === 'sent' && ups[0][1].sent_at instanceof Date, '投递成功后标记 sent');
});

await T('NODE-693 队列优先级（修前 worker / highRun 未定义，lowQueueWorker.runOne 不是 BullMQ 的 API，zrem 把数组当成了一个成员）', async () => {
  const jobs = { 'tasks-high': [], 'tasks-low': ['l1', 'l2', 'l3', 'l4', 'l5'] }; const log = []; const workers = {};
  class Worker {
    constructor(name, fn, opts) { this.name = name; this.fn = fn; this.opts = opts; this.paused = false; this.onceHandlers = {}; workers[name] = this; }
    on(ev, fn) { (this.handlers ??= {})[ev] ??= []; this.handlers[ev].push(fn); }
    once(ev, fn) { (this.onceHandlers[ev] ??= []).push(fn); }
    emit(ev) { for (const f of (this.onceHandlers[ev] ?? []).splice(0)) f(); for (const f of ((this.handlers ?? {})[ev] ?? [])) f(); }
    pause() { this.paused = true; log.push(`pause:${this.name}`); }
    resume() { this.paused = false; log.push(`resume:${this.name}`); setImmediate(() => this.fetch()); }
    async fetch() { if (this.paused) return; const job = jobs[this.name].shift(); if (!job) return; log.push(`active:${job}`); this.emit('active'); await this.fn(job); log.push(`completed:${job}`); this.emit('completed'); setImmediate(() => this.fetch()); }
  }
  const zadds = []; const evals = []; const disp = []; let cronCb; let cronSpec;
  const redis = { zadd: async (...a) => { zadds.push(a); }, eval: async (script, n, key, at) => { evals.push([script, n, key, at]); return ['t1', 't2']; } };
  const conn = { host: '127.0.0.1' };
  const m = load('NODE-693', ['startWorkers', 'schedule', 'startDelayedPoller', 'POP_DUE'], { require: (n) => (n === 'bullmq' ? { Worker } : realReq(n)), redis, conn, cron: (spec, cb) => { cronSpec = spec; cronCb = cb; }, dispatch: async (id) => { disp.push(`start:${id}`); await H.tick(5); disp.push(`end:${id}`); } });
  m.startWorkers(async () => {}, conn);
  const settle = async () => { for (let i = 0; i < 20; i++) await H.tick(3); };
  const high = workers['tasks-high']; const low = workers['tasks-low'];
  ok(high.opts.concurrency === 10 && low.opts.concurrency === 1 && high.opts.connection === conn && low.opts.connection === conn && low.paused === true && high.paused === false, '高、低两个队列各一个 worker，low 平时暂停');
  for (let i = 0; i < 10; i++) high.emit('completed');
  await settle();
  ok(log.filter((l) => l.startsWith('active:')).join() === 'active:l1' && low.paused === true && jobs['tasks-low'].length === 4, 'high 每完成 10 个才放行 1 个 low');
  const i0 = log.indexOf('resume:tasks-low');
  ok(log.slice(i0, i0 + 4).join() === 'resume:tasks-low,active:l1,pause:tasks-low,completed:l1', 'low 一取到任务就重新暂停');
  for (let i = 0; i < 15; i++) high.emit('completed');
  await settle();
  ok(log.filter((l) => l.startsWith('active:')).length === 2 && jobs['tasks-low'].length === 3, '再完成 15 个：只多放行 1 个');
  await m.schedule('job-9', 500);
  ok(zadds[0][0] === 'delayed' && zadds[0][1] >= Date.now() + 499 && zadds[0][2] === 'job-9', '延迟任务：到期时间做 score');
  m.startDelayedPoller();
  ok(cronSpec === '*/1s', '每秒轮询一次');
  await cronCb();
  ok(evals[0][0].includes('ZRANGEBYSCORE') && evals[0][0].includes('ZREM') && evals[0][1] === 1 && evals[0][2] === 'delayed' && Math.abs(evals[0][3] - Date.now()) < 1000, '到期任务的取出与移除在一次 Lua 调用里完成');
  ok(disp.join() === 'start:t1,end:t1,start:t2,end:t2', '到期任务逐个派发，上一个完成才派下一个');
});

await T('NODE-011 逐行处理大日志（实跑器报 OK，但方案二的流设了 binary 编码，中文全部乱码）', async () => {
  const path = require('node:path');
  const file = path.join(__dirname, '../../../backups/fe26/run/g150-lines.txt');
  // 把每次读取切成 1 字节：多字节字符一定被拆到两个 chunk
  const m = load('NODE-011', ['countErrorLines', 'readLinesByChunk'], { require: (n) => (n === 'node:fs' ? { ...fs, createReadStream: (p, o) => fs.createReadStream(p, { ...o, highWaterMark: 1 }) } : realReq(n)) });
  const text = ['第一行 INFO 启动', 'ERROR 中文乱码é', 'plain line', 'ERROR again', '最后一行没有换行符€'];
  fs.writeFileSync(file, text.join('\n'));
  try {
    const r = await m.countErrorLines(file);
    ok(r.total === 5 && r.errorCount === 2, '方案一 readline：逐行计数');
    const lines = [];
    await m.readLinesByChunk(file, (l) => { lines.push(l); });
    ok(lines.length === 5 && lines.join('|') === text.join('|'), '方案二：每行内容与原文一致（修前中文变成乱码、行数也不对）');
    ok(lines[1] === 'ERROR 中文乱码é' && lines[4] === '最后一行没有换行符€', '多字节字符跨 chunk 不截断，末尾没有换行的那一行也读到');
    ok(!/encoding: 'binary'/.test(H.block('NODE-011').code), '流不再按 binary 编码');
  } finally { fs.rmSync(file); }
});

await T('NODE-050 tRPC（核对无误）：procedure 定义、HTTP 服务、客户端批量链接', async () => {
  let serverOpts; let listened; const dbCalls = [];
  class Procedure { input(schema) { const p = new Procedure(); p.schema = schema; return p; } query(fn) { const p = new Procedure(); p.kind = 'query'; p.fn = fn; return p; } mutation(fn) { const p = new Procedure(); p.kind = 'mutation'; p.fn = fn; return p; } }
  const t = { procedure: new Procedure(), router: (obj) => obj };
  const m = load('NODE-050', ['appRouter'], { require: (n) => ({ '@trpc/server': { initTRPC: { create: () => t } }, zod: H.Z, '@trpc/server/adapters/standalone': { createHTTPServer: (o) => { serverOpts = o; return { listen: (p) => { listened = p; } }; } } }[n] ?? realReq(n)),
    db: { users: { find: async (id) => { dbCalls.push(['find', id]); return { id, name: 'n' }; }, create: async (i) => { dbCalls.push(['create', i]); } } } });
  ok(m.appRouter.getUser.kind === 'query' && m.appRouter.createUser.kind === 'mutation', '查询与变更分别是 query / mutation');
  await m.appRouter.getUser.fn({ input: { id: 'u1' } });
  await m.appRouter.createUser.fn({ input: { name: 'a' } });
  ok(dbCalls[0].join() === 'find,u1' && JSON.stringify(dbCalls[1][1]) === '{"name":"a"}', '处理函数拿到校验后的 input');
  ok(serverOpts.router === m.appRouter && JSON.stringify(serverOpts.createContext()) === '{}' && listened === 3000, 'HTTP 服务挂在 3000');
  const b2 = H.L.block('NODE-050', 1).code;
  ok(b2.includes("import { createTRPCProxyClient, httpBatchLink } from '@trpc/client'") && b2.includes('httpBatchLink({ url:') && b2.includes('Promise.all'), '客户端：批量链接，多个请求合并成一次调用');
});

await T('NODE-142 进程崩溃自愈（核对无误）：退出码与守护进程配合', async () => {
  const ph = {}; const logs = []; let shuts = 0; const exits = [];
  load('NODE-142', [], { process: { on: (ev, fn) => { ph[ev] = fn; }, exit: (c) => { exits.push(c); } }, logger: { fatal: (o, s) => { logs.push([o, s]); } }, gracefulShutdown: () => { shuts++; } });
  const err = new Error('boom');
  ph.uncaughtException(err);
  ok(logs[0][0].stack === err.stack && logs[0][1] === 'fatal, exiting for restart' && exits.join() === '1', '未捕获异常：记 fatal 后以 1 退出');
  ph.SIGTERM();
  ok(shuts === 1, 'SIGTERM：走优雅退出');
  const card = fs.readFileSync(H.L.find('NODE-142'), 'utf8');
  ok(/max_memory_restart: 1G/.test(card) && /min_uptime: 10s/.test(card) && /max_restarts: 10/.test(card) && /exp_backoff_restart_delay: 100/.test(card) && /kill_timeout: 8000/.test(card), 'PM2 自愈四参与内存兜底');
});

await T('NODE-717 全链路压测标记（修前 app 未定义；按请求头改写 db / mq 全局单例，并发的普通请求会被一起带偏）', async () => {
  const app = expressApp();
  const m = load('NODE-717', ['installShadowRouting', 'pickTable', 'pickTopic'], { require: realReq });
  m.installShadowRouting(app);
  ok(app.stack.length === 1 && app.stack[0].use.length === 1, '注册影子路由中间件');
  const mw = app.stack[0].use[0];
  ok(m.pickTable('t_order') === 't_order' && m.pickTopic('order.created') === 'order.created', '请求之外：用生产资源');
  const inside = []; let release;
  const gate = new Promise((r) => { release = r; });
  const run = (headers) => mw({ headers }, null, async () => { inside.push(`${m.pickTable('t_order')},${m.pickTopic('order.created')}`); await gate; inside.push('after'); });
  const p1 = run({ 'x-loadtest': '1' }); const p2 = run({});
  await H.tick();
  ok(inside[0] === 't_order_shadow,order.created_shadow' && inside[1] === 't_order,order.created', '压测流量走影子表与影子 topic；同时在处理的普通请求不受影响');
  release();
  await Promise.all([p1, p2]);
  ok(inside.length === 4 && m.pickTable('t_order') === 't_order', '请求结束后不残留');
  ok(!/mq\.topicSuffix|routeToShadow/.test(H.block('NODE-717').code), '不再改全局单例的状态');
});

await T('NODE-1000 手写租户公平（核对无误）：同级 SLA 方差告警', async () => {
  const alerts = []; const checks = []; const seen = []; let variance = 0.05;
  const m = load('NODE-1000', ['tenantFairnessCheck'], { TENANT_TIERS: { free: 1, pro: 1 }, tenantsOf: (tier) => [`${tier}-a`, `${tier}-b`], slaCompliance: async (t) => { checks.push(t); return 0.99; }, varianceOf: (arr) => { seen.push(arr); return variance; }, threshold: 0.1, alert: (o) => { alerts.push(o); } });
  await m.tenantFairnessCheck();
  ok(checks.length === 4 && seen.length === 2 && seen[0].join() === '0.99,0.99' && alerts.length === 0, '每个分级内检查全部租户，方差在阈值内不告警');
  variance = 0.2;
  await m.tenantFairnessCheck();
  ok(alerts.length === 2 && alerts[0].type === 'TIER_FAIRNESS' && alerts[0].tier === 'free' && alerts[0].variance === 0.2 && alerts[0].fix.includes('SCN-SLA-992'), '同级方差超阈值：按分级告警');
});

H.done(15);
})();
