// g150 行为断言 B 段：NODE-485 ~ NODE-068（15 段：13 张改动 + 2 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g150b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = require;
const quiet = { log() {}, error() {}, warn() {}, info() {} };
// Koa 风格的 ctx.throw：4xx 默认 expose
const KoaErr = (status, msg) => Object.assign(new Error(msg || ({ 403: 'Forbidden', 404: 'Not Found' }[status] || 'err')), { status, expose: status < 500 });
const koaCtx = (o = {}) => ({ throw(status, msg) { throw KoaErr(status, msg); }, ...o });
const routerCls = (r) => function Router() { return r; };   // 题卡写的是 new Router()
const koaRouter = () => { const r = { routes: [] }; for (const m of ['get', 'post', 'delete', 'put', 'use']) r[m] = (...args) => { r.routes.push({ m, args }); return r; }; return r; };
const expressRes = () => { const r = { statusCode: 200, headers: {}, ended: undefined }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.ended = JSON.stringify(b); return r; }; r.writeHead = (c, h) => { r.statusCode = c; Object.assign(r.headers, h); }; r.end = (b) => { r.ended = b; }; r.setHeader = (k, v) => { r.headers[k] = v; }; return r; };
const expressApp = () => { const a = { stack: [] }; a.use = (...args) => { a.stack.push({ use: args }); return a; }; for (const m of ['get', 'post', 'put', 'delete', 'all']) a[m] = (p, ...h) => { a.stack.push({ m, p, h }); return a; }; a.listen = (p) => { a.port = p; return a; }; return a; };
const route = (app, method, path) => app.stack.find((s) => s.m === method && s.p === path).h[0];
const httpServerFor = (app, method, path) => { const h = route(app, method, path); return require('node:http').createServer((req, res) => { if (req.url === path) h(req, res); else { res.statusCode = 404; res.end(); } }); };

(async () => {
await T('NODE-485 Repository 数据访问层（修前 javascript 围栏里写了 interface / implements，入参没有类型）', async () => {
  const calls = [];
  const q = (tag) => async (sql, params) => { calls.push([tag, sql.replace(/\s+/g, ' '), params]); return tag; };
  const m = load('NODE-485', ['PgOrderRepo'], { require: realReq, replicaPool: { query: q('replica') }, pool: { query: q('primary') }, cursorSql: 'select * from orders where uid = $1' });
  const code = H.block('NODE-485').code;
  ok(H.block('NODE-485').lang === 'typescript' && /findPayableByUser\(uid: string, cursor\?: Cursor\): Promise<Page<Order>>/.test(code) && /markPaid\(id: string, payNo: string, tx\?: Tx\): Promise<number>/.test(code), '围栏标成 typescript，接口与实现的入参、返回值都有类型');
  const repo = new m.PgOrderRepo();
  ok((await repo.findPayableByUser('u1')) === 'replica' && calls[0][0] === 'replica' && calls[0][1].includes('uid = $1') && calls[0][2][0] === 'u1', '读方法走副本');
  await repo.markPaid('o1', 'p1');
  ok(calls[1][0] === 'primary' && calls[1][1].includes("status='paid'") && calls[1][1].includes("status='pending'") && calls[1][2].join() === 'o1,p1', 'markPaid：按状态做条件更新，重复调用不生效');
  const tx = { query: q('tx') };
  await repo.markPaid('o2', 'p2', tx);
  ok(calls[2][0] === 'tx', '传入事务上下文：在事务里执行');
});

await T('NODE-694 API 版本治理（修前 app 未定义；Deprecation 头写了 true，RFC 9745 规定值是时间戳）', async () => {
  const mkR = () => { const r = { stack: [] }; r.use = (...a) => { r.stack.push(a); return r; }; return r; };
  const v1 = mkR(); const v2 = mkR(); const hits = []; let reqSeen;
  const m = load('NODE-694', ['mountApiVersions'], { oldVersionHits: { increment: (k) => { hits.push(k); } }, routeKey: (req) => { reqSeen = req; return `${req.method} ${req.path}`; } });
  const app = expressApp();
  m.mountApiVersions(app, v1, v2);
  ok(app.stack.map((s) => s.use[0]).join() === '/v1,/v2' && app.stack[0].use[1] === v1 && app.stack[1].use[1] === v2, '双版本并存：分别挂到 /v1 与 /v2');
  ok(v1.stack.length === 1 && v2.stack.length === 0, '只有旧版本带废弃标注');
  const res = expressRes(); let next = 0;
  v1.stack[0][0]({ method: 'GET', path: '/orders' }, res, () => { next++; });
  ok(res.headers.Deprecation === '@1735689600' && res.headers.Sunset === 'Sat, 01 Jan 2027 00:00:00 GMT', 'Deprecation 是 RFC 9745 的时间戳，Sunset 是 RFC 8594 的 HTTP 日期');
  ok(new Date(1735689600 * 1000).toISOString() === '2025-01-01T00:00:00.000Z' && Date.parse(res.headers.Sunset) > 1735689600 * 1000, '废弃时间（2025-01-01）早于下线时间');
  ok(next === 1 && hits.join() === 'GET /orders' && reqSeen.path === '/orders', '按路由统计旧版本调用方后放行');
});

await T('NODE-020 HTTPS 服务（修前模块顶层读证书并直接 listen，一加载就起服务）', async () => {
  const reads = []; let created;
  const https = { createServer: (opts, h) => { created = { opts, h }; return { is: 'server' }; } };
  const fs = { readFileSync: (p) => { reads.push(p); return 'PEM:' + p; } };
  const m = load('NODE-020', ['createHttpsServer'], { require: (n) => ({ 'node:https': https, 'node:fs': fs }[n] ?? realReq(n)) });
  const srv = m.createHttpsServer('/certs');
  ok(srv.is === 'server' && reads.join() === '/certs/localhost+2-key.pem,/certs/localhost+2.pem', '证书目录由参数给，key 与 cert 成对读取');
  ok(created.opts.minVersion === 'TLSv1.2' && created.opts.key === 'PEM:/certs/localhost+2-key.pem' && !('requestCert' in created.opts), '强制 TLS 1.2+；mTLS 的三项是注释');
  const call = async (socket) => { const res = expressRes(); await created.h({ socket }, res); return { ...JSON.parse(res.ended), res }; };
  const a = await call({ getPeerCertificate: () => ({ subject: { CN: 'app' } }) });
  const b = await call({ getPeerCertificate: () => ({}) });
  const c = await call({});
  ok(a.secure === true && a.client === 'app' && a.res.headers['content-type'] === 'application/json', '带客户端证书：回证书里的 CN');
  ok(b.client === 'anonymous' && c.client === 'anonymous', '没开 mTLS、或取不到证书：anonymous');
  ok(/createHttpsServer\(__dirname\)\.listen\(3443/.test(H.block('NODE-020').code), '启动方式留在注释里');
});

await T('NODE-033 服务端 session（核对无误）：Redis 存储、滑动过期、强制下线', async () => {
  let app; class Koa { constructor() { app = this; this.stack = []; } use(...a) { this.stack.push(a); return this; } listen(p) { this.port = p; } }
  let redisInst; class Redis { constructor() { redisInst = this; } }
  const m = load('NODE-033', ['createSession', 'getSession', 'kickout'], { require: (n) => ({ koa: Koa, ioredis: Redis }[n] ?? realReq(n)) });
  const store = {}; const sets = {}; const dels = []; const expires = [];
  Object.assign(redisInst, {
    setex: async (k, s, v) => { store[k] = v; },
    sadd: async (k, v) => { (sets[k] ??= new Set()).add(v); },
    smembers: async (k) => [...(sets[k] ?? [])],
    del: async (...k) => { dels.push(k); },
    get: async (k) => store[k] ?? null,
    expire: async (k, s) => { expires.push([k, s]); return 1; },
  });
  const sid = await m.createSession(42, 'admin');
  ok(/^[a-f0-9]{48}$/.test(sid) && JSON.parse(store[`sess:${sid}`]).uid === 42 && sets['user:42:sessions'].has(sid), '建会话：随机 sid、写 Redis、按用户建索引');
  ok((await m.getSession({ cookies: { get: () => undefined } })) === null && (await m.getSession({ cookies: { get: () => 'nope' } })) === null, '没有 sid 或 sid 失效：null');
  const sess = await m.getSession({ cookies: { get: () => sid } });
  ok(sess.role === 'admin' && expires[0][0] === `sess:${sid}` && expires[0][1] === 1800, '取会话：顺带续期 30 分钟（滑动过期）');
  await m.kickout(42);
  ok(dels[0].join() === `sess:${sid},user:42:sessions`, '强制下线：删掉该用户全部 session 与索引');
  const mw = app.stack[0][0];
  let next = 0;
  let c = { path: '/login', state: {}, cookies: { set: (...a) => { c.setArgs = a; } } };
  await mw(c, async () => { next++; });
  const newSid = c.setArgs[1];
  ok(c.body.ok === true && c.setArgs[0] === 'sid' && store[`sess:${newSid}`].includes('"uid":42') && c.setArgs[2].httpOnly === true && c.setArgs[2].sameSite === 'lax' && c.setArgs[2].maxAge === 1800000 && next === 0, '登录：种 cookie（httpOnly、lax、与 session 同步过期）');
  c = { path: '/orders', state: {}, cookies: { get: () => 'nope' } };
  await mw(c, async () => { next++; });
  ok(c.status === 401 && c.body.code === 'AUTH_REQUIRED' && next === 0, '没登录：401');
  c = { path: '/orders', state: {}, cookies: { get: () => newSid } };
  await mw(c, async () => { next++; });
  ok(c.state.user.uid === 42 && next === 1 && app.port === 3000, '已登录：挂上 user 并放行');
});

await T('NODE-038 RBAC 鉴权中间件（修前 router 未定义；ownership 校验里用了不存在的 user）', async () => {
  const router = koaRouter(); const warns = []; const updates = [];
  class BizError extends Error { constructor(code, message, status) { super(message); this.code = code; this.status = status; } }
  const m = load('NODE-038', ['flatten', 'requirePermission', 'updateOrder', 'ROLE_PERMISSIONS'], { require: (n) => (n === '@koa/router' ? routerCls(router) : realReq(n)),
    console: { ...quiet, warn: (s) => warns.push(s) }, listOrders: 'L', createOrder: 'C', deleteUser: 'D', BizError,
    db: { orders: { find: async (id) => ({ id, ownerId: id === 'o1' ? 7 : 9 }), update: async (...a) => { updates.push(a); return 'updated'; } } } });
  ok(m.flatten(['admin', 'editor', 'viewer', 'ghost']).join() === 'order:read,order:write,user:manage', '多角色归并去重，不认识的角色按空处理');
  ok(router.routes.map((r) => `${r.m} ${r.args[0]} ${r.args.at(-1)}`).join('|') === 'get /orders L|post /orders C|delete /users/:id D' && router.routes.every((r) => typeof r.args[1] === 'function'), '三条路由各挂一个权限中间件');
  const need = router.routes[1].args[1];
  const mk = (user) => koaCtx({ state: { user }, path: '/orders' });
  ok(await H.throws(() => need(mk(undefined), async () => {})) === '未登录', '没有登录态：401');
  ok(await H.throws(() => need(mk({ uid: 1, roles: ['viewer'] }), async () => {})) === '需要权限 order:write' && JSON.parse(warns[0]).event === 'rbac_denied' && JSON.parse(warns[0]).uid === 1 && JSON.parse(warns[0]).need === 'order:write', '权限不足：403 并打审计日志');
  let next = 0;
  await need(mk({ uid: 1, roles: ['editor'] }), async () => { next++; });
  ok(next === 1 && warns.length === 1, '有权限：放行');
  ok((await m.updateOrder({ uid: 7, roles: ['viewer'] }, 'o1', { a: 1 })) === 'updated', '改自己的订单：通过');
  const denied = await m.updateOrder({ uid: 7, roles: ['viewer'] }, 'o2', { a: 1 }).catch((e) => e);
  ok(denied instanceof BizError && denied.code === 'ORDER_FORBIDDEN' && denied.status === 403, '改别人的订单又没有高权限：403（修前这里 user 未定义）');
  m.ROLE_PERMISSIONS.root = ['order:write:all'];
  ok((await m.updateOrder({ uid: 7, roles: ['root'] }, 'o2', { a: 1 })) === 'updated' && updates.length === 2, '带 order:write:all：别人的也能改');
});

await T('NODE-046 BFF 是什么（核对无误）：代码块全是注释，没有可执行语句', async () => {
  const b = H.block('NODE-046');
  ok(b.lang === 'javascript' && b.code.split('\n').every((l) => !l.trim() || l.trim().startsWith('//')), '整块是注释');
  ok(b.code.includes('max(200, 300, 250)') && b.code.includes('字段裁剪') && b.code.includes('并行聚合'), '并行聚合取最大耗时、字段裁剪');
});

await T('NODE-047 BFF 聚合 / 裁剪 / 协议转换（修前 router 未定义）', async () => {
  const router = koaRouter(); const fetched = []; let fail = new Set();
  const data = { goods: { id: 'g1', itemName: '商品名', images: [{ url: 'u1' }, { url: 'u2' }], seller: '13800000000' }, price: { amount: 1250 }, stock: { count: 3 } };
  const kind = (url) => ['goods', 'price', 'stock'].find((k) => url.includes(k)) || 'slow';
  const fetch = async (url, o) => {
    fetched.push([kind(url), !!o.signal]);
    if (fail.has(kind(url)) || kind(url) === 'slow') return new Promise((resolve, reject) => { o.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); }); });
    return { ok: true, json: async () => data[kind(url)] };
  };
  const m = load('NODE-047', ['fetchJSON'], { require: (n) => (n === '@koa/router' ? routerCls(router) : realReq(n)), fetch, PRODUCT_RPC: 'http://goods', PRICE_API: 'http://price', STOCK_API: 'http://stock' });
  ok(JSON.stringify(await m.fetchJSON('http://goods/v1/goods/g1')) === JSON.stringify(data.goods) && fetched[0][1] === true, 'fetchJSON：每个下游请求都带 AbortSignal');
  ok(await H.throws(() => m.fetchJSON('http://slow/x', 30)) === 'aborted', '超时：主动 abort');
  const h = router.routes[0].args[1];
  const run = async () => { fetched.length = 0; const c = koaCtx({ params: { id: 'g1' }, state: { user: { uid: 7 } } }); await h(c); return c; };
  let c = await run();
  ok(JSON.stringify(c.body) === JSON.stringify({ goods: { id: 'g1', title: '商品名', cover: 'u1', price: { current: 1250, formatted: '¥12.50' }, inStock: true } }), '聚合三路数据：改名、取首图、分转元、不透传手机号');
  ok(fetched.length === 3 && fetched.every((f) => f[1]), '商品、价格、库存并行请求');
  fail = new Set(['price', 'stock']);
  c = await run();
  ok(JSON.stringify(c.body.goods.price) === JSON.stringify({ current: null, formatted: '价格暂不可见' }) && c.body.goods.inStock === true, '附属数据失败：给默认值');
  fail = new Set(['goods']);
  ok(await H.throws(() => run()) === '商品服务不可用', '核心数据失败：502');
});

await T('NODE-053 SSR 渲染流程（注释把 renderToPipeableStream 说成 RSC，已改准）：onShellReady 开始流式输出', async () => {
  const app = expressApp(); let rendered; let pipeTo; const errs = [];
  const renderToPipeableStream = (el, opts) => { rendered = { el, opts }; return { pipe: (res) => { pipeTo = res; } }; };
  const App = function App() {};
  load('NODE-053', [], { require: (n) => ({ 'react-dom/server': { renderToPipeableStream }, express: () => app }[n] ?? realReq(n)), App, getUser: async (sid) => ({ uid: sid }), getPosts: async () => [{ id: 1 }], console: { ...quiet, error: (s) => errs.push(s) } });
  const res = expressRes();
  await route(app, 'get', '/')({ cookies: { sid: 'u9' } }, res);
  ok(rendered.el.type === App && rendered.el.props.user.uid === 'u9' && rendered.el.props.posts.length === 1, '数据并行取完后渲染组件树');
  ok(rendered.opts.bootstrapScripts[0] === '/static/main.js' && typeof rendered.opts.onAllReady === 'function' && typeof rendered.opts.onError === 'function', 'hydration 入口、全量就绪、错误回调');
  rendered.opts.onError(new Error('x'));
  ok(errs[0] === JSON.stringify({ event: 'ssr_error', msg: 'x' }), 'onError：结构化记录');
  rendered.opts.onShellReady();
  ok(res.statusCode === 200 && res.headers['content-type'] === 'text/html; charset=utf-8' && res.headers['cache-control'] === 'private, max-age=0' && pipeTo === res, 'onShellReady：设响应头并开始 pipe');
  ok(!/RSC 或 CSR/.test(H.block('NODE-053').code) && app.port === 3000, '注释改准：这是组件树的流式渲染，不是 RSC');
});

await T('NODE-114 Koa onerror（修前 app 未定义）：错误中间件、app.on(error) 记录、进程兜底', async () => {
  const ph = {}; const logs = []; const exits = []; let store;
  const logger = { fatal: (o, s) => logs.push(['fatal', o, s]), error: (o, s) => logs.push(['error', o, s]), warn: (o, s) => logs.push(['warn', o, s]) };
  const m = load('NODE-114', ['installErrorBoundary'], { require: (n) => (n === './logger' ? logger : realReq(n)),
    process: { on: (ev, fn) => { ph[ev] = fn; }, exit: (c) => { exits.push(c); } }, als: { getStore: () => store } });
  const app = { stack: [], use(...a) { this.stack.push(a); return this; }, on(ev, fn) { (this.h ??= {})[ev] = fn; return this; }, emit(...a) { (this.emitted ??= []).push(a); } };
  m.installErrorBoundary(app);
  ok(app.stack.length === 1 && typeof app.h.error === 'function', '注册一个错误中间件 + app.on(error)');
  const mw = app.stack[0][0];
  store = { traceId: 't1' };
  let c = { app, url: '/x' };
  await mw(c, async () => { throw KoaErr(404, '没有这个接口'); });
  ok(c.status === 404 && c.body.code === 'INTERNAL_ERROR' && c.body.message === '没有这个接口' && c.body.traceId === 't1', '业务错误（expose）：回真实文案与 traceId');
  ok(app.emitted[0][0] === 'error' && app.emitted[0][2] === c, '错误交给 app 的 error 事件统一记录');
  c = { app, url: '/y', state: { traceId: 't2' } };
  const e500 = new Error('select * from t');
  await mw(c, async () => { throw e500; });
  ok(c.status === 500 && c.body.message === 'Internal Server Error', '内部错误：只回笼统文案，不泄露 SQL');
  app.h.error(e500, c);
  ok(logs.at(-1)[0] === 'error' && logs.at(-1)[1].url === '/y' && logs.at(-1)[1].traceId === 't2' && logs.at(-1)[2] === 'request error', '5xx 用 error 级别记录');
  app.h.error(KoaErr(404), c);
  ok(logs.at(-1)[0] === 'warn', '4xx 用 warn 级别');
  ph.uncaughtException(e500);
  ok(logs.at(-1)[0] === 'fatal' && logs.at(-1)[2] === 'uncaught exception, exiting' && exits.join() === '1', 'uncaughtException：fatal 后 exit(1)');
  ph.unhandledRejection(e500);
  ok(logs.at(-1)[0] === 'error' && logs.at(-1)[2] === 'unhandled rejection', 'unhandledRejection：error 级别记录');
});

await T('NODE-120 SSE（修前 app 未定义）：真实连接上验证响应头、事件格式与断开清理', async () => {
  const { EventEmitter } = require('node:events');
  const app = expressApp(); const bus = new EventEmitter(); const since = []; const intervals = []; const cleared = [];
  const m = load('NODE-120', ['registerSseRoute'], { bus, setInterval: (fn, ms) => { const h = { fn, ms }; intervals.push(h); return h; }, clearInterval: (h) => cleared.push(h), sendEventsSince: (res, id) => { since.push(id); } });
  m.registerSseRoute(app);
  const server = httpServerFor(app, 'get', '/api/events');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const ac = new AbortController();
  const resp = await fetch(`http://127.0.0.1:${port}/api/events`, { headers: { 'last-event-id': '42' }, signal: ac.signal });
  ok(resp.status === 200 && resp.headers.get('content-type') === 'text/event-stream; charset=utf-8' && resp.headers.get('cache-control') === 'no-cache, no-transform' && resp.headers.get('x-accel-buffering') === 'no', 'SSE 响应头：不缓存、关 nginx 缓冲');
  ok(since[0] === 42 && bus.listenerCount('order-update') === 1 && intervals.length === 1 && intervals[0].ms === 15000, 'Last-Event-ID 作为续传游标；订阅与 15s 心跳已挂上');
  const reader = resp.body.getReader();
  const event = { id: 43, status: 'paid' };
  bus.emit('order-update', event);
  const first = new TextDecoder().decode((await reader.read()).value);
  ok(first === `id: 43\nevent: order\ndata: ${JSON.stringify(event)}\n\n`, '按 SSE 报文格式推送：id / event / data + 空行');
  intervals[0].fn();
  ok(new TextDecoder().decode((await reader.read()).value) === ': hb\n\n', '心跳是注释行');
  ac.abort();
  for (let i = 0; i < 100 && bus.listenerCount('order-update'); i++) await H.tick(10);
  ok(bus.listenerCount('order-update') === 0 && cleared[0] === intervals[0], '客户端断开：取消订阅、清掉心跳定时器');
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

await T('NODE-347 SSE 与长轮询（修前 app 未定义；SSE 帧的 event 行与 data 行之间漏了换行，浏览器认不出事件类型）', async () => {
  const { EventEmitter } = require('node:events');
  const app = expressApp(); let subscriber; let unsubbed = 0; const intervals = []; const cleared = [];
  const bus = { subscribe: (fn) => { subscriber = fn; return { unsub: () => { unsubbed++; } }; } };
  load('NODE-347', ['registerEventsRoute'], { bus, setInterval: (fn, ms) => { const h = { fn, ms }; intervals.push(h); return h; }, clearInterval: (h) => cleared.push(h) }).registerEventsRoute(app);
  const req = new EventEmitter(); req.headers = { 'last-event-id': '10' };
  const res = expressRes(); res.write = (s) => { (res.chunks ??= []).push(s); };
  route(app, 'get', '/events')(req, res);
  ok(res.headers['Content-Type'] === 'text/event-stream' && res.headers['Cache-Control'] === 'no-cache' && res.headers['X-Accel-Buffering'] === 'no' && intervals[0].ms === 30000, '响应头与 30s 心跳');
  subscriber({ id: 10, type: 'a' }); subscriber({ id: 9, type: 'a' });
  ok(res.chunks === undefined, 'id 不大于 Last-Event-ID 的不重发');
  subscriber({ id: 11, type: 'order' });
  ok(res.chunks.join() === `id: 11\nevent: order\ndata: ${JSON.stringify({ id: 11, type: 'order' })}\n\n`, '新事件推送：id / event / data 各占一行');
  intervals[0].fn();
  ok(res.chunks.at(-1) === ': ping\n\n', '心跳');
  req.emit('close');
  ok(cleared[0] === intervals[0] && unsubbed === 1, '连接关闭：清定时器并取消订阅');
});

await T('NODE-400 搜索与过滤接口（修前 SQL 里的 $1、$2 没传参；编码用不存在的 base64、解码用 atob）', async () => {
  const calls = [];
  let rows = [];
  const db = { query: async (sql, params) => { calls.push([sql.replace(/\s+/g, ' '), params]); return rows; } };
  const m = load('NODE-400', ['list', 'encodeCursor', 'decodeCursor'], { db });
  const first = Array.from({ length: 21 }, (_, i) => ({ id: 100 - i, created_at: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
  rows = first;
  const page = await m.list({ filter: {}, cursor: undefined });
  ok(page.items.length === 20 && page.nextCursor === m.encodeCursor(first[19]), '多取一条判断有没有下一页，游标指向本页最后一条');
  ok(m.decodeCursor(page.nextCursor).join() === `${first[19].created_at},${first[19].id}`, '游标 = 排序值 + id，可解码');
  ok(calls[0][0].includes("now() - interval '0 day'") && calls[0][0].includes('order by created_at desc, id desc limit 21') && Array.isArray(calls[0][1]) && calls[0][1].length === 0, '首页：占位条件，不带参数');
  rows = first.slice(20);
  const page2 = await m.list({ filter: {}, cursor: page.nextCursor, limit: 20 });
  ok(calls[1][0].includes('(created_at, id) < ($1, $2)') && JSON.stringify(calls[1][1]) === JSON.stringify([first[19].created_at, first[19].id]) && page2.items.length === 1 && page2.nextCursor === null, '下一页：按游标比较并带上参数；没有更多数据时游标为 null');
  ok(m.encodeCursor({ created_at: '中文', id: 1 }) === Buffer.from(JSON.stringify(['中文', 1])).toString('base64') && m.decodeCursor(m.encodeCursor({ created_at: '中文', id: 1 }))[0] === '中文', '游标按 UTF-8 编解码');
});

await T('NODE-044 ORM 选型（修前顶层 await，事务示例里 fromId / toId / amount 没定义）', async () => {
  const acct = []; let found; let transferLog;
  const tx = { account: { update: async (o) => { acct.push(o); return 1; } }, transferLog: { create: async (o) => { transferLog = o; } } };
  const prisma = { user: { findMany: async (o) => { found = o; return 'rows'; } }, $transaction: async (fn) => { await fn(tx); return 'done'; } };
  class PrismaClient { constructor() { return prisma; } }
  const m = load('NODE-044', ['findUsersWithPosts', 'transfer'], { require: (n) => (n === '@prisma/client' ? { PrismaClient } : realReq(n)) });
  ok((await m.findUsersWithPosts()) === 'rows' && JSON.stringify(found) === JSON.stringify({ where: { email: { endsWith: '@example.com' } }, include: { posts: { where: { title: { contains: 'Node' } }, take: 5 } } }), '关联查询：include 里带过滤与条数');
  await m.transfer(1, 2, 50);
  ok(acct.length === 2 && acct[0].where.id === 1 && acct[0].data.balance.decrement === 50 && acct[1].where.id === 2 && acct[1].data.balance.increment === 50, '同一事务上下文里一减一增');
  ok(JSON.stringify(transferLog) === JSON.stringify({ data: { fromId: 1, toId: 2, amount: 50 } }), '转账流水写在同一个事务里');
  const b2 = H.L.block('NODE-044', 1).code;
  ok(b2.includes('repo.find({ relations:') && b2.includes('[Op.endsWith]'), 'TypeORM / Sequelize 的对比参考保留');
});

await T('NODE-045 数据库设计基础（修前 app.get 配 Koa 的 ctx、app 未定义；size 非法时 LIMIT 变成 NaN）', async () => {
  const router = koaRouter(); const calls = []; let lastRows = [];
  const query = async (sql, params) => { calls.push([sql.replace(/\s+/g, ' '), params]); return lastRows; };
  load('NODE-045', [], { require: (n) => (n === '@koa/router' ? routerCls(router) : realReq(n)), query });
  const h = router.routes[0].args[1];
  ok(router.routes[0].args[0] === '/api/orders', '路由挂在 koa-router 上');
  const run = async (q, n) => { lastRows = Array.from({ length: n }, (_, i) => ({ id: 999 - i })); const c = koaCtx({ query: q, state: { user: { uid: 42 } } }); await h(c); return c; };
  let c = await run({ size: '100' }, 50);
  ok(calls.at(-1)[0].endsWith('LIMIT ?') && calls.at(-1)[1].join() === '42,50' && c.body.nextCursor === 950, 'size 超上限：钳到 50');
  await run({ size: 'abc' }, 20);
  ok(calls.at(-1)[1].join() === '42,20', 'size 不是数字：回默认 20');
  await run({ size: '-5' }, 1);
  ok(calls.at(-1)[1].join() === '42,1', 'size 为负：钳到 1（修前是 NaN）');
  await run({ size: '0' }, 20);
  ok(calls.at(-1)[1].join() === '42,20', 'size 为 0：回默认 20');
  c = await run({}, 7);
  ok(calls.at(-1)[1].join() === '42,20' && c.body.nextCursor === null && !calls.at(-1)[0].includes('AND id < ?'), '不满一页：没有下一页游标');
  c = await run({ cursor: '900' }, 3);
  ok(calls.at(-1)[0].includes('WHERE uid = ? AND id < ? ORDER BY id DESC LIMIT ?') && calls.at(-1)[1].join() === '42,900,20' && c.body.data.length === 3, '带游标：按 id 往前翻');
});

await T('NODE-068 BFF 全链路（修前错误兜底排在洋葱最里层，鉴权 / 聚合抛出的异常它接不住）', async () => {
  // koa-compose 的语义：数组里靠前的在外层
  const compose = (mws) => async (ctx, next) => {
    let i = -1;
    const dispatch = (j) => { if (j <= i) return Promise.reject(new Error('next() called multiple times')); i = j; const fn = mws[j] || next; return fn ? Promise.resolve(fn(ctx, dispatch.bind(null, j + 1))) : Promise.resolve(); };
    return dispatch(0);
  };
  let app; class Koa { constructor() { app = this; } use(fn) { this.fn = fn; return this; } listen(p) { this.port = p; } emit(...a) { (this.emitted ??= []).push(a); } }
  const tokens = []; let tokenFails = false; let cacheHit = null; let lastKey; const cacheSets = []; const gathered = []; const infos = [];
  load('NODE-068', [], { require: (n) => ({ koa: Koa, 'koa-compose': compose }[n] ?? realReq(n)),
    PUBLIC_PATHS: new Set(['/healthz', '/login']),
    verifyToken: async (ctx) => { tokens.push(ctx.path); if (tokenFails) { const e = new Error('invalid token'); e.status = 401; e.code = 'UNAUTHORIZED'; throw e; } return { uid: 7 }; },
    getFromCache: async (k) => { lastKey = k; return cacheHit; }, setCache: async (...a) => { cacheSets.push(a); }, APP_VER: 'v3',
    call: async (name, p) => ({ name, p }), gather: async (deps) => { gathered.push(deps); return Object.fromEntries(deps.map((d) => [d.name, d.name === 'feed' ? { feed: 1 } : d.fallback])); },
    accessLog: () => async (ctx, next) => { await next(); }, log: { info: (o) => { infos.push(o); } } });
  ok(typeof app.fn === 'function' && app.port === 3000, '整条中间件链挂到 app 上');
  const mk = (o = {}) => ({ ip: '1.1.1.1', path: '/page/home', url: '/page/home', state: {}, headers: {}, status: 404, body: undefined, set(k, v) { (this.h ??= {})[k] = v; }, get(k) { return this.headers[k] ?? ''; }, app, ...o });
  tokenFails = true;
  let c = mk({ ip: '9.9.9.9' });
  await app.fn(c);
  ok(c.status === 401 && c.body.code === 'UNAUTHORIZED' && c.body.message === 'invalid token' && c.body.traceId === c.state.traceId, '鉴权抛出的 401 被兜底中间件转成响应，带上 traceId');
  ok(c.h['server-timing'].startsWith('total;dur=') && c.h['server-timing'].endsWith('cache=-') && c.h['x-trace-id'] === c.state.traceId && infos[0].status === 401 && infos[0].traceId === c.state.traceId, '出错也记访问日志、带 server-timing');
  ok(app.emitted[0][0] === 'error' && app.emitted[0][1].message === 'invalid token', '错误交给 app 的 error 事件');
  c = mk({ ip: '9.9.9.8', headers: { 'x-trace-id': 'abc' } });
  await app.fn(c);
  ok(c.state.traceId === 'abc' && c.body.traceId === 'abc', '上游传了 x-trace-id 就沿用');
  tokenFails = false; cacheHit = { feed: 1 };
  c = mk({ ip: '9.9.9.7' });
  await app.fn(c);
  ok(c.state.user.uid === 7 && c.body.feed === 1 && c.state.cache === 'HIT' && c.h['server-timing'].endsWith('cache=HIT') && lastKey === 'home:7:v3', '缓存命中：直接返回');
  cacheHit = null;
  c = mk({ ip: '9.9.9.6' });
  await app.fn(c);
  ok(gathered[0].map((d) => `${d.name}:${d.required}:${d.timeout}`).join() === 'feed:true:800,profile:false:300,ads:false:200' && c.state.cache === 'MISS' && cacheSets[0][0] === 'home:7:v3' && cacheSets[0][2] === 60, '缓存未命中：按降级矩阵并行聚合，回填 60s');
  const seen = tokens.length;
  c = mk({ ip: '9.9.9.5', path: '/healthz', url: '/healthz' });
  await app.fn(c);
  ok(c.status === 404 && tokens.length === seen, '白名单路径不验签；非首页接口 404');
  const codes = [];
  for (let i = 0; i < 55; i++) { c = mk({ ip: '5.5.5.5', path: '/healthz', url: '/healthz' }); await app.fn(c); codes.push(c.status); }
  ok(codes.filter((s) => s === 429).length === 5 && codes.indexOf(429) === 50, '同一 IP 连打 55 次：桶容量 50，之后 429');
});

H.done(15);
})();
