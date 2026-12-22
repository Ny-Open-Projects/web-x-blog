// g210 行为断言 B 段：NODE-214 ~ NODE-313（15 段：12 张改动 + 3 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g210b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); return app; }; app.get = app.post = (p, ...fns) => { app.routes = app.routes || {}; app.routes[p] = fns; }; return app; };

(async () => {
await T('NODE-214 文件下载（只把路由包成函数）：Range、Content-Length、客户端断开取消管道', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-214-')); const file = path.join(dir, 'a.bin');
  fs.writeFileSync(file, '0123456789');
  const big = path.join(dir, 'big.bin');
  fs.writeFileSync(big, Buffer.alloc(1024 * 1024, 65));
  const errs = [];
  const m = load('NODE-214', ['registerDownloadRoute'], { repo: { getFileMeta: async (id) => (id === 'big' ? { id, size: 1024 * 1024, path: big } : { id, size: 10, path: file }) }, require: realReq, parseRange: (h, size) => { if (!h) return null; const [, a, b] = /^bytes=(\d+)-(\d+)$/.exec(h); return { start: +a, end: +b, length: +b - +a + 1 }; }, log: { error: (e) => { errs.push(e); } } });
  const app = mkApp(); m.registerDownloadRoute(app);
  const handler = app.routes['/download/:id'][0];
  const run = async (headers, abort) => {
    const req = new EventEmitter(); req.params = { id: abort ? 'big' : 'f1' }; req.headers = headers;
    const res = new PassThrough(); res.writeHead = (c, h) => { res.status = c; res.head = h; };
    const chunks = []; res.on('data', (c) => chunks.push(c));
    const done = new Promise((r) => { res.on('end', r); res.on('close', r); });
    const p = handler(req, res);
    if (abort) res.once('data', () => req.emit('close'));   // 收到第一块后客户端断开
    await p; await done;
    return { status: res.status, head: res.head, body: Buffer.concat(chunks).toString() };
  };
  const r1 = await run({});
  ok(r1.status === 200 && r1.head['Content-Length'] === 10 && r1.head['Accept-Ranges'] === 'bytes' && !('Content-Range' in r1.head) && r1.body === '0123456789', '不带 Range：200，Content-Length 是文件大小');
  const r2 = await run({ range: 'bytes=2-5' });
  ok(r2.status === 206 && r2.head['Content-Range'] === 'bytes 2-5/10' && r2.head['Content-Length'] === 4 && r2.body === '2345', '带 Range：206 + Content-Range，只传区间');
  const r3 = await run({}, true);
  ok(r3.status === 200 && errs.length === 0 && r3.body.length > 0 && r3.body.length < 1024 * 1024, '客户端断开：req 的 close 事件取消管道（1MB 只送出一部分），中止不算错误、不记日志');
  fs.rmSync(dir, { recursive: true, force: true });
});

await T('NODE-251 Koa 源码级精读：中间件列表初始化、ctx 原型继承、delegate 接法', async () => {
  const calls = []; const responded = [];
  const m = load('NODE-251', ['Application', 'delegateContext'], { respond: (ctx) => { responded.push(ctx); } });
  const app = new m.Application();
  ok(Array.isArray(app.middleware) && app.middleware.length === 0, '中间件列表与 app 级原型对象初始化（修前 use 一调用就 TypeError、createCtx 的 Object.create(undefined) 也崩）');
  const mw = async (ctx, next) => { calls.push('mw'); };
  ok(app.use(mw) === app && app.use(mw) === app && app.middleware.length === 2, 'use 返回 this，可链式注册');
  const ctx = app.createCtx({ url: '/' }, {});
  await app.handleRequest(ctx, app.middleware[0]);
  ok(calls.join() === 'mw' && responded.length === 1 && responded[0] === ctx, '洋葱走完后统一 respond');
  ok(app.context && Object.getPrototypeOf(ctx) === app.context && Object.getPrototypeOf(ctx.response) === app.response && Object.getPrototypeOf(ctx.request) === app.request && ctx.app === app, 'ctx / response / request 都原型继承自 app 级对象');
  const del = [];
  const delegate = (proto, key) => { del.push('delegate:' + (proto === app.context ? 'app.context' : 'other') + ':' + key); const chain = { access: (k) => { del.push('access:' + k); return chain; } }; return chain; };   // delegates 库的用法
  m.delegateContext(app, delegate);
  ok(del.join() === 'delegate:app.context:response,access:body,access:access'.replace(',access:access', ',access:status'), 'delegate 在 app.context 上代理 response 的 body / status（修前在模块顶层引用未定义的 proto / app）');
});

await T('NODE-252 Koa 错误链：状态码透出、5xx 不暴露内部信息、上报与 error 事件', async () => {
  const reported = []; const emitted = [];
  const m = load('NODE-252', ['installErrorHandler'], { monitor: { report: (e, c) => { reported.push([e, c]); } } });
  const app = mkApp(); m.installErrorHandler(app);
  const eh = app.stack[0];
  ok(app.stack.length === 1 && eh.length === 2 && eh.constructor.name === 'AsyncFunction', '安装一个洋葱最外层的错误处理中间件');
  const e404 = Object.assign(new Error('not found'), { code: 'ORDER_NOT_FOUND' });
  const ctx = { app: { emit: (...a) => { emitted.push(a); } } };
  await eh(ctx, async () => { throw e404; });
  ok(e404.status === 500 && ctx.status === 500 && JSON.stringify(ctx.body) === '{"code":"INTERNAL","message":"服务开小差了"}' && emitted[0][0] === 'error' && emitted[0][1] === e404, '没标状态的错误按 500 处理，对外不暴露内部信息');
  const e403 = Object.assign(new Error('无权限'), { status: 403, code: 'PERM_DENIED', expose: true });
  await eh(ctx, async () => { throw e403; });
  ok(ctx.status === 403 && JSON.stringify(ctx.body) === '{"code":"PERM_DENIED","message":"无权限"}', 'expose 的业务错误：原样返回 code 与 message');
  const e401 = Object.assign(new Error('login required'), { status: 401 });
  await eh(ctx, async () => { throw e401; });
  ok(JSON.stringify(ctx.body) === '{"code":"ERR","message":"login required"}', '4xx 即使不 expose 也返回 message，code 缺省为 ERR');
  ok(reported.length === 3 && reported[0][1] === ctx, '三次都有上报（带 ctx，含 trace id）');
  const ctx2 = { app: { emit() {} } }; let ran = false;
  await eh(ctx2, async () => { ran = true; });
  ok(ran && ctx2.status === undefined, '没有错误时不干预');
});

await T('NODE-253 Fastify hooks 实战（修前 fastify 没定义）：trace 起点、401 提前响应、路由级权限、响应头与耗时', async () => {
  const hooks = {}; const hist = []; const sent = []; const headers = {};
  const fastify = { addHook: (name, fn) => { hooks[name] = fn; } };
  let user = { uid: 'u1' }; let allow = true; let traceN = 0;
  const m = load('NODE-253', ['registerHooks'], { fastify: undefined, newTraceId: () => 'T' + (++traceN), auth: async (h) => (h === 'ok' ? user : null), requirePerm: (u, perm) => { allow = allow; return allow === perm || allow === true; }, perf: { histogram: (...a) => { hist.push(a); } } });
  m.registerHooks(fastify);
  ok(Object.keys(hooks).join() === 'onRequest,preHandler,onSend,onResponse', '四个 hook 都注册');
  const mkReply = () => ({ code(c) { this.c = c; return this; }, send(b) { sent.push([this.c, b]); return this; }, header(k, v) { headers[k] = v; } });
  const req = { headers: { 'x-trace-id': 'trace-1', authorization: 'ok' }, routeOptions: { config: { perm: 'order:create' }, url: '/order' } };
  const reply = mkReply(); await hooks.onRequest(req, reply);
  ok(req.traceId === 'trace-1' && req.user === user && sent.length === 0, '带 trace 头：沿用；鉴权通过：req.user 就位');
  const req2 = { headers: { authorization: 'bad' } }; const reply2 = mkReply();
  await hooks.onRequest(req2, reply2);
  ok(sent[0][0] === 401 && JSON.stringify(sent[0][1]) === '{"code":"UNAUTH"}' && req2.user === undefined, '鉴权失败：401 提前响应，后面的 hook 不再走');
  const req3 = { headers: { authorization: 'ok' }, routeOptions: { config: { perm: 'order:create' } } };
  await hooks.onRequest(req3, mkReply());
  ok(req3.traceId === 'T2', '没带 trace 头：新建一个');
  await hooks.preHandler(req3);
  ok(true, '权限够：preHandler 放行');
  allow = 'other:perm';
  let thrown = null; try { await hooks.preHandler(req3); } catch (e) { thrown = e; }
  ok(JSON.stringify(thrown) === '{"statusCode":403,"code":"PERM_DENIED"}', '路由级权限不够：抛 403（交给 error handler）');
  allow = true;
  const payload = await hooks.onSend(req, mkReply(), { ok: 1 });
  ok(headers['X-Trace-Id'] === 'trace-1' && payload.ok === 1, 'onSend：补响应头，payload 原样返回');
  const reply4 = { elapsedTime: 12.5 }; await hooks.onResponse(req, reply4);
  ok(hist[0].join() === 'http,[object Object]' && hist[0][1].route === '/order' && hist[0][1].ms === 12.5, 'onResponse：按路由记耗时');
});

await T('NODE-254 Fastify schema（修前 fastify 没定义）：入参校验规则、响应白名单', async () => {
  const posts = []; const fastify = { post: (...a) => { posts.push(a); } };
  const m = load('NODE-254', ['schema', 'registerOrderRoute'], { fastify: undefined, create: (b) => 'O-' + b.sku, calc: (b) => b.count * 9.9 });
  ok(posts.length === 0 && m.schema.body.required.join() === 'sku,count' && m.schema.body.properties.sku.pattern === '^SKU-\\d+$' && m.schema.body.properties.count.minimum === 1 && m.schema.body.properties.count.maximum === 99, '模块加载不副作用；body 的必填、pattern、范围');
  m.registerOrderRoute(fastify);
  ok(posts.length === 1 && posts[0][0] === '/order' && posts[0][1].schema === m.schema && posts[0][1].config.perm === 'order:create', 'post /order，带 schema 与路由 config');
  const out = await posts[0][2]({ body: { sku: 'SKU-7', count: 2 } });
  ok(JSON.stringify(out) === '{"orderId":"O-SKU-7","price":19.8,"internalSecret":"x"}', 'handler 返回里带 internalSecret');
  ok(JSON.stringify(Object.keys(m.schema.response[200].properties)) === '["orderId","price"]', '响应 schema 是白名单：internalSecret 不在输出里（fast-json-stringify 丢掉）');
});

await T('NODE-256 AsyncLocalStorage 传 trace：深层函数取上下文、ctx.state.traceId 同步落位、日志白名单', async () => {
  const queries = []; const logs = [];
  const m = load('NODE-256', ['installTrace', 'dbQuery', 'logRequest'], { require: realReq, newTrace: () => 'T-NEW', db: { query: (sql, o) => { queries.push([sql, o]); return 'R'; } }, log: { info: (o, tag) => { logs.push([o, tag]); } } });
  const app = mkApp(); m.installTrace(app);
  ok(app.stack.length === 1, '安装中间件（修前模块顶层 app.use 引用未定义的 app）');
  const ctx = { get: (k) => (k === 'x-trace-id' ? 'trace-9' : undefined), state: {}, path: '/o', status: 200 };
  let deep;
  await app.stack[0](ctx, async () => { await H.tick(2); deep = await m.dbQuery('SELECT 1'); });
  ok(deep === 'R' && queries[0][0] === 'SELECT 1' && queries[0][1].traceId === 'trace-9', '深层函数不用传 ctx：traceId 自动跟随异步链');
  ok(ctx.state.traceId === 'trace-9', 'traceId 同步落到 ctx.state（修前没人写它，logRequest 读到的是 undefined）');
  const ctx2 = { get: () => undefined, state: {} };
  await app.stack[0](ctx2, async () => { await m.dbQuery('SELECT 2'); });
  ok(ctx2.state.traceId === 'T-NEW' && queries[1][1].traceId === 'T-NEW', '没带 trace 头：新建');
  ok(m.dbQuery('SELECT 3') === 'R' && queries[2][1].traceId === undefined, '上下文之外调用：拿到空 store，traceId 为 undefined（不崩）');
  m.logRequest({ state: { traceId: 'trace-9', user: { uid: 1 } }, path: '/o', status: 200, headers: { big: 1 } });
  ok(JSON.stringify(logs[0][0]) === '{"traceId":"trace-9","path":"/o","status":200}' && logs[0][1] === 'req', '日志只打白名单字段（不展开整个 ctx）');
});

await T('NODE-258 框架无关 handler（TS）：401 与 200、Koa 适配把 Result 写回 ctx', async () => {
  const posts = []; const dep = { orderRepo: { create: async (dto) => ({ id: 'o1', ...dto }) } };
  const m = load('NODE-258', ['createOrder', 'registerOrderRoute']);
  const r1 = await m.createOrder({ method: 'POST', path: '/orders', headers: {}, body: { sku: 'A' } }, dep);
  ok(r1.status === 401 && JSON.stringify(r1.body) === '{"code":"UNAUTH"}' && typeof m.registerOrderRoute === 'function', '没有 user：401（修前 registerOrderRoute 在顶层引用未定义的 router）');
  const r2 = await m.createOrder({ method: 'POST', path: '/orders', headers: {}, body: { sku: 'A' }, user: { uid: 1 } }, dep);
  ok(r2.status === 200 && r2.body.id === 'o1' && r2.body.sku === 'A', '有 user：建单并返回');
  m.registerOrderRoute({ post: (...a) => { posts.push(a); } }, dep);
  const ctx = { path: '/orders', headers: {}, request: { body: { sku: 'B' } }, state: { user: { uid: 2 } } };
  await posts[0][1](ctx);
  ok(posts[0][0] === '/orders' && ctx.status === 200 && ctx.body.sku === 'B', 'Koa 适配：拼 Input 调 handler，把 Result 写回 ctx');
});

await T('NODE-259 SSE 直写（修前 writeHead 参数是语法错误、异步可迭代对象上用 forEach）：Koa 与 Fastify 两种写法', async () => {
  const m = load('NODE-259', ['registerSseRoute', 'registerChatRoute'], { aiStream: async function* (prompt) { yield prompt + '-1'; yield prompt + '-2'; } });
  const app = mkApp(); m.registerSseRoute(app);
  const written = []; const ctx = { query: { prompt: 'hi' }, set: (o) => { ctx.head = o; }, res: { writeHead: (c) => { ctx.code = c; }, write: (s) => { written.push(s); }, end: (s) => { written.push(s); ctx.ended = true; } } };
  await app.stack[0](ctx);
  ok(ctx.code === 200 && ctx.respond === false && ctx.head['Content-Type'] === 'text/event-stream' && ctx.head['Cache-Control'] === 'no-cache' && ctx.head.Connection === 'keep-alive', 'Koa：SSE 响应头 + 关闭框架的响应接管');
  ok(written.join('') === 'data: {"token":"hi-1"}\n\ndata: {"token":"hi-2"}\n\ndata: [DONE]\n\n', 'Koa：逐 token 写 SSE 帧，最后 [DONE]');
  const gets = []; m.registerChatRoute({ get: (...a) => { gets.push(a); } });
  const w2 = []; const headers = {}; const reply = { header: (k, v) => { headers[k] = v; }, raw: { writeHead: (c, h) => { reply.code = c; reply.h2 = h; }, write: (s) => { w2.push(s); }, end: (s) => { w2.push(s); } } };
  await gets[0][1]({ query: { prompt: 'yo' } }, reply);
  ok(gets[0][0] === '/chat' && headers['Content-Type'] === 'text/event-stream' && reply.code === 200 && reply.h2['Cache-Control'] === 'no-cache' && w2.join('') === 'data: {"token":"yo-1"}\n\ndata: {"token":"yo-2"}\n\ndata: [DONE]\n\n', 'Fastify：reply.raw 直写');
});

await T('NODE-267 BFF 鉴权收口（TS）：401 短路、user / permCtx 注入、声明式路由', async () => {
  let session = { sid: 's1' }; const snaps = []; const posts = []; let nextCalls = 0;
  const m = load('NODE-267', ['auth', 'registerOrderRoute'], { getSession: async () => session, tokenMgr: { resolve: async (s) => ({ uid: 7, sid: s.sid }) }, buildPermSnapshot: (u) => { snaps.push(u); return { roles: ['admin'] }; } });
  const ctx = { state: {}, throw(s) { throw Object.assign(new Error('Unauthorized'), { status: s }); } };
  session = null;
  ok((await H.throws(() => m.auth(ctx, async () => { nextCalls++; }))).includes('Unauthorized') && nextCalls === 0 && ctx.state.user === undefined, '没有会话：ctx.throw(401)，不进下游');
  session = { sid: 's1' };
  await m.auth(ctx, async () => { nextCalls++; });
  ok(nextCalls === 1 && ctx.state.user.uid === 7 && ctx.state.permCtx.roles[0] === 'admin' && snaps.length === 1, '有会话：解析 user、构建权限快照、放行');
  const permCheck = async () => {}; const handler = async () => {};
  m.registerOrderRoute({ post: (...a) => { posts.push(a); } }, permCheck, handler);
  ok(posts[0][0] === '/orders' && posts[0][1].perm === 'order:create' && posts[0][2] === m.auth && posts[0][3] === permCheck && posts[0][4] === handler, 'router.post(path, { perm }, auth, permCheck, handler)');
});

await T('NODE-268 聚合编排（TS）：signal 传给每个 slot、非核心降级、核心失败整体失败、父信号组合', async () => {
  const m = load('NODE-268', ['aggregate']);
  const seen = [];
  const slot = (key, critical, fn) => ({ key, critical, fetch: (signal) => { seen.push(signal); return fn(); } });
  const r1 = await m.aggregate([slot('order', true, async () => 'O'), slot('rec', false, async () => { throw new Error('down'); }), slot('log', false, async () => 'L')], new AbortController().signal);
  ok(r1.order === 'O' && r1.log === 'L' && typeof r1.rec === 'symbol' && String(r1.rec) === 'Symbol(degraded)', '非核心 slot 失败：降级占位，其余照常返回');
  ok(seen.length === 3 && seen.every((s) => s instanceof AbortSignal) && seen[0] === seen[1] && seen[1] === seen[2], '同一个预算 signal 传给每个 slot（修前算了 signal 却没传）');
  const err = await H.throws(() => m.aggregate([slot('order', true, async () => { throw new Error('db down'); }), slot('rec', false, async () => 'R')], new AbortController().signal));
  ok(err === 'db down', '核心 slot 失败：整体抛出（修前 allSettled 之后不查 rejected，核心数据丢了也照常返回）');
  seen.length = 0;
  const ac = new AbortController(); ac.abort();
  const r3 = await m.aggregate([{ key: 'x', critical: false, fetch: (signal) => { seen.push(signal); return new Promise((_, rej) => { if (signal.aborted) return rej(new Error('aborted')); signal.addEventListener('abort', () => rej(new Error('aborted')), { once: true }); }); } }], ac.signal);
  ok(seen[0].aborted === true && typeof r3.x === 'symbol', '父信号已中止：组合出的预算信号随之中止，slot 的 fetch 能感知');
  ok(seen[0].reason !== undefined, 'Node 20+ 的 AbortSignal.any / AbortSignal.timeout');
});

await T('NODE-271 SSR 超时兜底（核对无误）：2s 预算、超时走 CSR 骨架、其它错误照抛', async () => {
  let mode = 'ok'; const piped = []; const served = [];
  const m = load('NODE-271', ['ssrHandler'], {
    renderApp: async (req, o) => { if (mode === 'timeout') throw Object.assign(new Error('t'), { name: 'TimeoutError' }); if (mode === 'boom') throw new Error('boom'); m.opts = o; return { stream: { id: 'S' } }; },
    pipeStream: (s, r) => { piped.push([s.id, r.id]); }, isTimeout: (e) => e.name === 'TimeoutError', serveFallbackShell: (r) => { served.push(r.id); return 'FB'; },
  });
  const res = { id: 'res' }; const req = { id: 'req', abortSignal: new AbortController().signal };
  ok((await m.ssrHandler(req, res)) === undefined && piped.join() === 'S,res' && m.opts.signal instanceof AbortSignal && m.opts.signal.aborted === false, '正常：流接到响应上，signal 是超时与请求信号的组合');
  mode = 'timeout';
  ok((await m.ssrHandler(req, res)) === 'FB' && served.join() === 'res' && piped.length === 1, '超时：兜底到 CSR 骨架');
  mode = 'boom';
  ok((await H.throws(() => m.ssrHandler(req, res))) === 'boom' && served.length === 1, '其它错误：原样抛出（不吞）');
});

await T('NODE-296 OpenTelemetry 埋点（外部依赖）：自动埋点降噪、业务 span 包装与手动应用', async () => {
  const opts = []; const spans = [];
  const m = load('NODE-296', ['traced', 'OrderService'], {
    require: (n) => (n === '@opentelemetry/auto-instrumentations-node' ? { getNodeAutoInstrumentations: (o) => { opts.push(o); } } : realReq(n)),
    tracer: { startActiveSpan: async (name, fn) => { const s = { name, attrs: null, ended: false, setAttributes(a) { this.attrs = a; }, end() { this.ended = true; } }; spans.push(s); return fn(s); } },
  });
  ok(opts.length === 1 && opts[0]['@opentelemetry/instrumentation-http'].ignoreIncomingPaths.join() === '/health,/metrics,/favicon', '自动埋点：健康检查等路径不入 span');
  ok(m.OrderService.prototype.riskCheck.name !== 'riskCheck', 'riskCheck 已被包装（修前 JS 块里直接写装饰器，语法错误；装饰器改的是描述符，返回后要写回原型才生效）');
  const svc = new m.OrderService(); let thisArg = null; let arg = null;
  class S { async f(o) { thisArg = this; arg = o; return 'R:' + o.id; } }
  const d1 = Object.getOwnPropertyDescriptor(S.prototype, 'f'); m.traced('op.name', { domain: 'd1' })(S.prototype, 'f', d1); Object.defineProperty(S.prototype, 'f', d1);
  const s = new S();
  ok((await s.f({ id: 5 })) === 'R:5' && thisArg === s && arg.id === 5, '包装后的方法：this 与入参原样传给原方法，返回值透传');
  ok(spans[0].name === 'op.name' && spans[0].attrs.domain === 'd1' && spans[0].ended, '业务 span：命名、打属性、结束');
  class E { async g() { throw new Error('risk failed'); } }
  const d2 = Object.getOwnPropertyDescriptor(E.prototype, 'g'); m.traced('op.err', {})(E.prototype, 'g', d2); Object.defineProperty(E.prototype, 'g', d2);
  ok((await H.throws(() => new E().g())) === 'risk failed' && spans[1].ended, '方法抛错：span 照样结束，错误继续往上抛');
  await svc.riskCheck({ id: 1 });
  ok(spans[2].name === 'order.risk-check' && spans[2].attrs.domain === 'risk', 'OrderService.riskCheck 进了 order.risk-check span');
});

await T('NODE-299 四级兜底入口（核对无误）：失败上报并下发 CSR 骨架', async () => {
  let mode = 'ok'; const reports = [];
  const m = load('NODE-299', ['render', 'serveCSRShell'], { renderApp: async () => { if (mode === 'fail') throw new Error('render dead'); return 'HTML'; }, report: (o) => { reports.push(o); }, csrShellTemplate: '<div id=root></div>' });
  const res = { set: (k, v) => { res[k] = v; }, status(c) { res.code = c; return this; }, send: (b) => { res.body = b; } };
  ok((await m.render({}, res)) === 'HTML' && reports.length === 0, '正常渲染');
  mode = 'fail';
  ok((await m.render({}, res)) === undefined && res['Cache-Control'] === 'no-store' && res.code === 200 && res.body === '<div id=root></div>', '渲染失败：下发 CSR 骨架，禁止缓存');
  ok(reports.length === 1 && reports[0].type === 'ssr-fallback' && reports[0].level === 'csr' && reports[0].err === 'Error: render dead', '上报降级事件');
});

await T('NODE-307 批处理通信：50 条触发、10ms 窗口触发、满批后不再挂空窗口', async () => {
  const posts = []; const timers = [];
  const m = load('NODE-307', ['submit', 'flush'], { worker: { postMessage: (msg, transfer) => { posts.push([msg, transfer]); } }, setTimeout: (fn, ms) => { timers.push([fn, ms]); return { id: timers.length }; }, clearTimeout: () => {} });
  for (let i = 0; i < 50; i++) m.submit({ data: { i }, transfer: i % 2 ? [i] : null });
  ok(posts.length === 1 && posts[0][0].jobs.length === 50 && posts[0][0].jobs[49].i === 49 && posts[0][1].join() === '1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31,33,35,37,39,41,43,45,47,49', '满 50 条：立即一批发出，transfer 列表去掉空值');
  ok(timers.length === 1, '满批已发：沿用首个任务挂的窗口并被 flush 清掉，不再另挂（修前会再挂一个，到点 post 一批空任务）');
  for (let i = 0; i < 3; i++) m.submit({ data: { k: i } });
  ok(posts.length === 1 && timers.length === 2 && timers[1][1] === 10, '不满 50 条：挂 10ms 窗口');
  timers[1][0]();
  ok(posts.length === 2 && posts[1][0].jobs.map((j) => j.k).join() === '0,1,2' && posts[1][1].length === 0, '窗口到点：把这 3 条作为一批发出');
  for (let i = 0; i < 2; i++) m.submit({ data: { k: i } });
  ok(timers.length === 3, '每批各挂各的窗口');
});

await T('NODE-313 tRPC 订阅限额（TS，修前 wss 未定义、非订阅消息也计数、上限差一）：只数订阅、超限断开、退订减回', async () => {
  let onConn = null; let seq = 0;
  const m = load('NODE-313', ['setupSubscriptionLimits', 'limits', 'MAX_SUBS_PER_CONN'], { isSubscribe: (msg) => msg.type === 'sub', isUnsubscribe: (msg) => msg.type === 'unsub' });
  m.setupSubscriptionLimits({ on: (ev, fn) => { if (ev === 'connection') onConn = fn; } });
  const mkWs = (id) => { const ws = { id, closed: null, h: {} }; ws.on = (ev, fn) => { ws.h[ev] = fn; }; ws.close = (c, r) => { ws.closed = [c, r]; }; onConn(ws); return ws; };
  ok(m.MAX_SUBS_PER_CONN === 50, '每个连接最多 50 个订阅');
  const ws = mkWs('c1');
  for (let i = 0; i < 50; i++) ws.h.message({ type: 'sub', id: i });
  ok(ws.closed === null && m.limits.get('c1') === 50, '50 个：不超限');
  for (let i = 0; i < 60; i++) ws.h.message({ type: 'ping' });
  for (let i = 0; i < 20; i++) ws.h.message({ type: 'mutation' });
  ok(m.limits.get('c1') === 50 && ws.closed === null, '心跳、mutation 等非订阅消息不计数');
  ws.h.message({ type: 'unsub' });
  ok(m.limits.get('c1') === 49, '退订减一');
  ws.h.message({ type: 'sub' });
  ws.h.message({ type: 'sub' });
  ok(ws.closed && ws.closed[0] === 4001 && ws.closed[1] === 'too many subscriptions' && m.limits.get('c1') === 51, '第 51 个订阅：以 4001 断开');
  ws.h.close();
  ok(!m.limits.has('c1'), '连接关闭：计数清掉');
  const ws2 = mkWs('c1');
  ws2.h.message({ type: 'sub' });
  ok(m.limits.get('c1') === 1, '同 id 重连：从头计数');
  ws2.h.message({ type: 'unsub' }); ws2.h.message({ type: 'unsub' });
  ok(m.limits.get('c1') === 0, '退订不会减成负数');
});

H.done(15);
})();
