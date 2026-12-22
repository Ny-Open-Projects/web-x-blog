// g210 行为断言 A 段：NODE-021 ~ NODE-203（15 段：7 张改动 + 8 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g210a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); }; app.get = app.post = (p, ...fns) => { app.routes = app.routes || {}; app.routes[p] = fns; }; app.listen = (p) => { app.port = p; }; return app; };

(async () => {
await T('NODE-021 HTTP/2 服务（核对无误，只清卡尾残留）：createSecureServer、stream 事件、分帧写出', async () => {
  const out = []; let server = null; const opts = [];
  class Stream extends EventEmitter { constructor() { super(); this.frames = []; this.headers = null; } respond(h) { this.headers = h; } write(d) { this.frames.push(d); } end(d) { if (d) this.frames.push(d); this.ended = true; } }
  const timers = [];
  load('NODE-021', [], {
    require: (n) => (n === 'node:fs' ? { readFileSync: (f) => 'CONTENT:' + f } : n === 'node:http2' ? { createSecureServer: (o) => { opts.push(o); server = new EventEmitter(); server.listen = (p) => { server.port = p; }; return server; } } : realReq(n)),
    console: { error: (...a) => { out.push(a.map((x) => (x instanceof Error ? 'ERR:' + x.code : x)).join(' ')); }, log: (...a) => { out.push(a.join(' ')); } },
    setTimeout: (fn) => { timers.push(fn); return {}; },
  });
  ok(opts[0].key === 'CONTENT:localhost+2-key.pem' && opts[0].cert === 'CONTENT:localhost+2.pem' && opts[0].allowHTTP1 === true && opts[0].settings.maxConcurrentStreams === 100, '证书、allowHTTP1、每连接并发流上限');
  ok(server.listeners('stream').length === 1 && server.listeners('sessionError').length === 1 && server.port === 8443, '监听 stream / sessionError 事件，端口 8443');
  const onStream = server.listeners('stream')[0];
  const s1 = new Stream(); onStream(s1, { ':path': '/api/data' });
  ok(s1.headers[':status'] === 200 && s1.headers['content-type'] === 'application/json; charset=utf-8' && s1.frames[0] === '{"part":1}' && !s1.ended, '/api/data：先写出第一帧');
  timers[0]();
  ok(s1.frames.join('|') === '{"part":1}|{"part":2}' && s1.ended, '随后 end 第二帧');
  const s2 = new Stream(); onStream(s2, { ':path': '/nope' });
  ok(s2.headers[':status'] === 404 && s2.ended, '其它路径 404');
  server.emit('sessionError', Object.assign(new Error('x'), { code: 'ERR_HTTP2_ERROR' }));
  ok(out.join() === 'h2 session error: ERR_HTTP2_ERROR', 'sessionError 有日志');
});

await T('NODE-022 Express 中间件模型（核对无误，express 是外部依赖）：线性模型、四参错误中间件、异步 reject 不被捕获', async () => {
  const out = []; const sent = [];
  let app = null;
  const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(o) { sent.push([this.statusCode, o]); } };
  const console = { log: (s) => { out.push(s); }, error: (...a) => { out.push(a.join(' ')); } };
  load('NODE-022', [], { require: (n) => (n === 'express' ? () => (app = mkApp()) : realReq(n)), console });
  const run = (path) => {
    out.length = 0; sent.length = 0;
    const req = { path }; const stack = app.stack; let i = 0;
    const next = (err) => {
      const mw = stack[i++];
      if (!mw) return;
      if (err) { while (mw && mw.length !== 4) { i++; } return mw ? mw(err, req, res, next) : undefined; }   // 有错时跳过普通中间件，只找四参的
      try { return mw(req, res, next); } catch (e) { return next(e); }
    };
    return next();
  };
  run('/ok');
  ok(out.join() === 'A 进入,B 进入,A 退出' && sent[0][0] === 200 && sent[0][1].ok === true, 'next() 之后的代码会执行，但那时下游可能已经结束响应');
  run('/sync-error');
  ok(app.stack.at(-1).length === 4 && sent.length === 1 && sent[0][0] === 500 && sent[0][1].message === 'sync' && out.includes('error middleware: sync'), '同步 throw 被路由层捕获，转给四参错误中间件');
  const before = H.noUnhandled.length;
  run('/async-error');
  await H.tick(10);
  ok(H.noUnhandled.length > before && sent.length === 0 && !out.some((s) => s.startsWith('error middleware')), '异步 reject 没人接：落成 unhandledRejection，错误中间件不执行、也没人响应');
  ok(app.port === 3000, 'listen(3000)');
});

await T('NODE-029 模板渲染（只补 fs 的 require）：替换、each、HTML 转义', async () => {
  const tpl = '<h1>{{title}}</h1>{{#each users}}<li>{{name}}</li>{{/each}}';
  const handlers = []; const ports = [];
  load('NODE-029', ['render', 'escapeHtml'], { require: (n) => (n === 'node:fs' ? { readFileSync: () => tpl } : n === 'node:http' ? { createServer: (fn) => { handlers.push(fn); return { listen: (p) => { ports.push(p); } }; } } : realReq(n)) });
  ok(ports[0] === 3000 && handlers.length === 1, '读模板、起服务（修前 fs 没 require，加载即 ReferenceError）');
  const res = { code: 0, headers: null, body: null, writeHead(c, h) { this.code = c; this.headers = h; }, end(b) { this.body = b; } };
  handlers[0]({}, res);
  ok(res.code === 200 && res.headers['content-type'] === 'text/html; charset=utf-8', '响应头');
  ok(res.body === '<h1>用户列表 &lt;script&gt;alert(1)&lt;/script&gt;</h1><li>Alice</li><li>Bob</li>', 'title 被转义（防存储型 XSS），each 逐项渲染');
  const tplM = load('NODE-029', ['render', 'escapeHtml'], { require: (n) => (n === 'node:fs' ? { readFileSync: () => tpl } : n === 'node:http' ? { createServer: () => ({ listen() {} }) } : realReq(n)) });
  ok(tplM.render('{{#each users}}{{name}}{{/each}}', { users: [{ name: 'A&B' }] }) === 'A&amp;B', 'each 里的字段也转义');
});

await T('NODE-030 NestJS 选型（核对无误）：装饰器写法是合法 TS（esbuild 默认不开 experimentalDecorators，实跑器报 SYNTAX 属工具限制）', async () => {
  const esbuild = require('../../fe26tools/node_modules/esbuild');
  const code = H.block('NODE-030').code;
  let err = '';
  try { esbuild.transformSync(code, { loader: 'ts', format: 'esm', target: 'esnext', tsconfigRaw: { compilerOptions: { experimentalDecorators: true } } }); } catch (e) { err = String(e.message); }
  ok(err === '', '开启 experimentalDecorators 后解析通过' + (err ? '：' + err.slice(0, 80) : ''));
  ok(code.includes('@Controller(\'users\')') && code.includes("@Get()") && code.includes("@Query('id')") && code.includes('@Module({ controllers: [UserController], providers: [UserService] })'), 'Controller / Get / Query / Module 装饰器齐全');
});

await T('NODE-056 React 18 流式 SSR（react 是外部依赖）：Suspense 分块、shell 就绪即 pipe', async () => {
  let captured = null;
  const errs = [];
  const m = load('NODE-056', ['Page', 'registerSsrRoute'], {
    require: (n) => (n === 'react-dom/server' ? { renderToPipeableStream: (el, opts) => { captured = { el, opts }; return { pipe: (res) => { captured.piped = res; } }; } } : n === 'react' ? { Suspense: 'Suspense' } : realReq(n)),
    Header: 'Header', Skeleton: 'Skeleton', Reviews: 'Reviews', Ads: 'Ads', AdPlaceholder: 'AdPlaceholder',   // 示意子组件
    console: { error: (...a) => { errs.push(a.join(' ')); } },
  });
  const app = mkApp(); m.registerSsrRoute(app);
  ok(app.routes && typeof app.routes['/'][0] === 'function', '路由挂得上（修前模块顶层引用未定义的 app）');
  const boundaries = H.findAll(m.Page(), (e) => e.type === 'Suspense');
  ok(boundaries.length === 2 && boundaries[0].props.fallback.props.rows === 5 && H.findAll(boundaries[0].props.children, (e) => e.type === 'Reviews').length === 1, '两个 Suspense 边界：慢数据块先发骨架');
  const res = { setHeader: (k, v) => { res.header = [k, v]; } };
  app.routes['/'][0]({}, res);
  captured.opts.onShellReady();
  ok(res.header.join() === 'content-type,text/html; charset=utf-8' && captured.piped === res, 'onShellReady：设置 content-type 并把流接到响应上');
  captured.opts.onError(new Error('boom'));
  ok(errs[0] === '流式中出错，该 Suspense 块降级: boom', 'onError：出错的边界降级到 fallback 并记日志');
});

await T('NODE-090 接口版本管理（@koa/router 是外部依赖）：路由前缀隔离、v1 offset / v2 cursor、deprecation 响应头', async () => {
  const routers = []; const totals = [];
  class Router { constructor(o) { this.prefix = o.prefix; this.map = {}; routers.push(this); } get(p, fn) { this.map[p] = fn; } routes() { return () => {}; } }
  const orderService = { listByUser: async (uid, page) => [{ id: 1, uid, page }], toBrief: (o) => o.id, countByUser: async (uid) => 7 };
  const m = load('NODE-090', ['listOrders', 'mountApiVersions', 'deprecationNotice'], { require: (n) => (n === '@koa/router' ? Router : realReq(n)), orderService, metrics: { increment: (...a) => { totals.push(a); } } });
  ok(routers.map((r) => r.prefix).join() === '/v1,/v2', '两个版本的路由前缀');
  const c1 = { state: { user: { uid: 9 } }, query: {} }; await routers[0].map['/orders'](c1);
  ok(JSON.stringify(c1.body) === '{"data":[1],"total":7}', 'v1：offset 分页，带 total');
  const c2 = { state: { user: { uid: 9 } }, query: { size: '999', cursor: 'abc' } }; await routers[1].map['/orders'](c2);
  ok(JSON.stringify(c2.body) === '{"data":[1]}' && JSON.stringify(c2.body) === JSON.stringify({ data: [1] }), 'v2：游标分页，size 上限 50，不返回 total');
  const app = mkApp(); app.use = (...fns) => { app.stack.push(...fns); return app; };   // Koa 的 app.use 返回 this
  m.mountApiVersions(app);
  ok(app.stack.length === 2, '挂载两版路由（修前 Router 没 require、app 没定义）');
  const app2 = mkApp(); m.deprecationNotice(app2);
  const headers = {}; totals.length = 0;
  const mkCtx = (path) => ({ path, set(k, v) { headers[k] = v; } });
  await app2.stack[0](mkCtx('/v2/orders'), async () => {});
  ok(Object.keys(headers).length === 0 && totals.length === 0, 'v2 请求：不打 deprecation 标');
  await app2.stack[0](mkCtx('/v1/orders'), async () => { headers.order = 'after'; });
  ok(headers.order === 'after' && headers.deprecation === 'true' && headers.sunset === 'Wed, 31 Dec 2026 23:59:59 GMT' && headers.link === '</v2/orders>; rel="successor-version"' && totals[0][0] === 'api_deprecated_calls' && totals[0][1].version === 'v1', 'v1 请求：下游走完后加 Deprecation / Sunset / Link 响应头并计数');
});

await T('NODE-112 中间件顺序的三个案例：注册顺序、健康检查短路', async () => {
  const id = (x) => x; const tags = [];
  const tag = (n) => (...a) => { tags.push(n); };
  const router = { routes: () => 'ROUTES' }; const rateLimit = (o) => ({ rateLimit: o.qps });
  const m = load('NODE-112', ['wrongOrder', 'rightOrder', 'expressOrder', 'healthShortCircuit'], { router, bodyParser: () => 'BODYPARSER', requestLogger: 'LOGGER', auth: 'AUTH', notFoundHandler: 'NOTFOUND', errorHandler: 'ERROR', rateLimit });
  const a1 = mkApp(); m.wrongOrder(a1);
  ok(a1.stack.map(String).join() === 'ROUTES,BODYPARSER', '错误顺序：路由在前');
  const a2 = mkApp(); m.rightOrder(a2);
  ok(a2.stack.map(String).join() === 'BODYPARSER,ROUTES', '修复：parser 在消费它的中间件之前');
  const a3 = mkApp(); m.expressOrder(a3);
  ok(a3.stack.join() === 'LOGGER,AUTH,[object Object],NOTFOUND,ERROR', 'Express 的注册位次');
  const a4 = mkApp(); m.healthShortCircuit(a4);
  ok(a4.stack.length === 2 && a4.stack[1].rateLimit === 1000, '健康检查排在限流之前');
  let nextCalled = 0; const ctx = { path: '/healthz' };
  await a4.stack[0](ctx, async () => { nextCalled++; });
  ok(ctx.body === 'ok' && nextCalled === 0, '/healthz 直接返回，不进限流');
  const ctx2 = { path: '/api' }; await a4.stack[0](ctx2, async () => { nextCalled++; });
  ok(nextCalled === 1 && ctx2.body === undefined, '其它路径放行');
});

await T('NODE-117 HTTP/2 客户端多路复用（修前 http 没 require、顶层 await 跑不起来）', async () => {
  const reqs = []; let closed = false;
  const mkStream = () => { const s = new EventEmitter(); s.setEncoding = () => {}; s.chunks = []; s.on('data', (c) => s.chunks.push(c)); return s; };
  const session = { request(h) { const s = mkStream(); reqs.push([h[':path'], s]); return s; }, close() { closed = true; } };
  const m = load('NODE-117', ['h2get', 'demo', 'agent'], { require: (n) => (n === 'http2' ? { connect: (url) => { session.url = url; return session; } } : realReq(n)) });
  ok(session.url === undefined && m.agent.keepAlive === true && m.agent.maxSockets === 10, 'HTTP/1.1 对照：keepAlive 连接池、最多 10 条连接');
  const p = m.demo();
  await H.tick(5);
  ok(session.url === 'https://upstream.internal' && reqs.map((r) => r[0]).join() === '/a,/b,/c', '三个请求在同一连接上同时发出');
  for (const [path, s] of reqs) { s.emit('data', 'resp' + path.slice(1).toUpperCase()); s.emit('end'); }
  ok(JSON.stringify(await p) === '["respA","respB","respC"]' && closed, '各取各的响应；用完关闭会话');
  const s2 = mkStream(); reqs.push(['/x', s2]);
  const rej = m.h2get(session, '/x').catch((e) => e.message);
  await H.tick(5); reqs.at(-1)[1].emit('error', new Error('RST'));
  ok((await rej) === 'RST', '流出错时 reject');
  m.agent.destroy();
});

await T('NODE-128 SSRF 防御（核对无误）：协议与域名白名单、解析后校验 IP、禁重定向', async () => {
  const lookups = []; const calls = []; let reply = { ok: true };
  const m = load('NODE-128', ['isPrivate', 'safeFetch', 'ALLOW_HOSTS'], { require: (n) => (n === 'dns' ? { promises: { lookup: async (h) => { lookups.push(h); return { address: reply.address }; } } } : realReq(n)), fetch: async (u, o) => { calls.push([u.href, o]); return 'RES'; } });
  ok(['10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '127.0.0.1', '169.254.169.254', '0.0.0.0', '::1', 'fd00::1', 'fe80::1'].every(m.isPrivate) && !m.isPrivate('8.8.8.8') && !m.isPrivate('172.32.0.1') && !m.isPrivate('2001:db8::1'), '内网段判定');
  const err = async (u) => { reply = { address: '1.2.3.4' }; return H.throws(() => m.safeFetch(u)); };
  ok((await err('file:///etc/passwd')) === 'bad protocol' && (await err('ftp://api.github.com/x')) === 'bad protocol', '协议白名单');
  ok((await err('https://evil.example.com/x')) === 'host not allowed' && [...m.ALLOW_HOSTS].join() === 'api.github.com,notify.internal.com', '域名白名单');
  reply = { address: '10.0.0.5' };
  ok((await H.throws(() => m.safeFetch('https://api.github.com/x'))) === 'intranet blocked' && lookups.at(-1) === 'api.github.com', '解析后校验 IP：域名解析到内网也拦');
  reply = { address: '1.2.3.4' }; calls.length = 0;
  ok((await m.safeFetch('https://api.github.com/x')) === 'RES' && calls[0][1].redirect === 'error' && calls[0][1].signal instanceof AbortSignal, '放行：禁跟随重定向、带超时');
});

await T('NODE-130 JWT 算法混淆防御（核对无误，jsonwebtoken 是外部依赖）', async () => {
  const calls = [];
  const m = load('NODE-130', ['verifyAccess'], { require: (n) => (n === 'jsonwebtoken' ? { verify: (...a) => { calls.push(a); return 'PAYLOAD'; } } : realReq(n)), PUBLIC_KEY: 'PUB' });
  ok(m.verifyAccess('TOK') === 'PAYLOAD' && calls[0][0] === 'TOK' && calls[0][1] === 'PUB', 'verify 的入参');
  const o = calls[0][2];
  ok(o.algorithms.join() === 'RS256' && o.issuer === 'auth.example.com' && o.audience === 'bff' && o.clockTolerance === 5, 'algorithms 白名单硬编码，issuer / audience 断言，时钟偏移容忍');
});

await T('NODE-147 BFF 聚合裁剪（核对无误，只把路由包成函数）', async () => {
  const execs = []; const calls = [];
  const m = load('NODE-147', ['registerOrderDetailRoute'], {
    breaker: (n) => ({ exec: (fn) => { execs.push(n); return fn(); } }), rpc: { getOrder: async (id) => (id === 'o1' ? { id, status: 'paid', userId: 'u1', total: 99 } : null), getUserLite: async (uid) => ({ nickname: 'Nick' + uid, avatar: 'a' }), getLogistics: async () => ({ latest: '运输中', history: [] }) },
    cached: async (k, fn, ttl) => { calls.push(['cached', k, ttl]); return fn(); }, withTimeout: async (p, ms, fb) => { calls.push(['withTimeout', ms, fb]); return p; },
  });
  const app = mkApp(); m.registerOrderDetailRoute(app);
  const handler = app.routes['/api/mobile/order-detail/:id'][0];
  const mkCtx = (id) => ({ params: { id }, throw(s) { throw new Error(String(s)); } });
  const c1 = mkCtx('o1'); await handler(c1);
  ok(JSON.stringify(c1.body) === '{"status":"paid","buyer":"Nicku1","track":"运输中"}', '只输出裁剪后的三个字段');
  ok(calls[0][0] === 'cached' && calls[0][1] === 'user:u1' && calls[0][2] === 60 && calls[1][1] === 300 && calls[1][2] === null, '用户信息走缓存、物流带 300ms 超时降级为 null');
  const err = await H.throws(() => handler(mkCtx('nope')));
  ok(err === '404', '订单不存在：404');
});

await T('NODE-169 实时协作 CRDT（yjs 是外部依赖）：join 发全量、op 合并广播、未入室的 op 不崩', async () => {
  let onConn = null;
  const m = load('NODE-169', ['registerCollabHandlers'], { require: (n) => (n === 'yjs') ? { encodeStateAsUpdate: (d) => 'U:' + d.id, applyUpdate: (d, u) => d.updates.push(u) } : realReq(n), loadRoom: async (id) => ({ ydoc: { id, updates: [] } }), debouncedPersist: (...a) => { persist.push(a); } });
  var persist = [];
  m.registerCollabHandlers({ on: (ev, fn) => { onConn = fn; } });
  const mkSocket = () => { const s = { joined: [], sent: [], handlers: {}, uid: 'u1' }; s.join = (r) => { s.joined.push(r); }; s.emit = (...a) => { s.sent.push(a); }; s.on = (ev, fn) => { s.handlers[ev] = fn; }; s.to = (r) => ({ emit: (...a) => { s.broadcast = [r, ...a]; } }); return s; };
  const s1 = mkSocket(); onConn(s1);
  await s1.handlers['doc:join']({ docId: 'd1' });
  ok(s1.joined.join() === 'd1' && s1.sent[0][0] === 'doc:sync' && s1.sent[0][1] === 'U:d1', '加入房间：推送全量初始化');
  s1.handlers['doc:op']({ docId: 'd1', update: 'u1' });
  ok(s1.broadcast.join() === 'd1,doc:op,[object Object]' && persist[0].join() === 'd1,2000', 'op 合并进房间状态后广播给其他人，并防抖持久化');
  s1.handlers['doc:presence']({ docId: 'd1', cursor: { x: 1 } });
  ok(s1.broadcast[0] === 'd1' && s1.broadcast[1] === 'doc:presence' && persist.length === 1, 'presence 只广播不持久化');
  const s2 = mkSocket(); onConn(s2);
  ok((await s2.handlers['doc:op']({ docId: 'ghost', update: 'u' })) === undefined, '没加入房间就发 op：忽略（修前直接读 undefined.ydoc，整个进程崩掉）');
});

await T('NODE-170 AI 应用后端 SSE 透传（核对无误，只把路由包成函数）', async () => {
  const m = load('NODE-170', ['registerChatRoute'], { rateLimitPerUser: (o) => ({ rpm: o.rpm }), withMemory: (uid, msgs) => [...msgs, { role: 'system', content: 'mem' }], accumulateUsage: (u, t) => ({ prompt: u.prompt + 1, completion: u.completion + t.length }), billing: { record: async (...a) => { billed.push(a); } }, fetch: async (url, o) => { upstream.push([url, o]); return { body: { getReader: () => { const chunks = [...full]; return { read: async () => (chunks.length ? { done: false, value: chunks.shift() } : { done: true, value: undefined }) }; } } }; } });
  const billed = []; const upstream = []; let full = [];
  process.env.LLM_KEY = 'k-1';
  try {
    full = [Buffer.from([0xe4, 0xbd]), Buffer.from([0xa0, 0xe5, 0xa5, 0xbd]), Buffer.from('ok')];
    const app = mkApp(); m.registerChatRoute(app);
    const stack = app.routes['/api/chat'];
    ok(stack[0].rpm === 10, '按用户限流');
    const ctx = { request: { body: { messages: [{ role: 'user', content: 'hi' }], tools: [] } }, state: { uid: 'u1' }, set(k, v) { ctx[k] = v; }, res: { out: '', write(s) { this.out += s; }, ended: false, end() { this.ended = true; } } };
    await stack[1](ctx);
    const body = JSON.parse(upstream[0][1].body);
    ok(ctx['content-type'] === 'text/event-stream; charset=utf-8' && upstream[0][0] === 'https://open.bigmodel.cn/api/paas/v4/chat/completions' && upstream[0][1].headers.authorization === 'Bearer k-1' && body.model === 'glm-4' && body.stream === true && body.messages.at(-1).content === 'mem', 'SSE 响应头、上游地址（修前 LLM_BASE 是没定义的变量）、鉴权头、记忆注入');
    ok(ctx.res.out === '你好ok' && ctx.res.ended && billed[0].join() === 'u1,[object Object],glm-4', '逐块透传（多字节字符跨块不乱码）、结束后计费');
  } finally { delete process.env.LLM_KEY; }
});

await T('NODE-186 BFF 边界治理（@company/bff-kit 是外部依赖）：一行接入平台能力', async () => {
  const made = [];
  const kit = {}; for (const n of ['tracing', 'requestContext', 'ratelimit', 'aggregators']) kit[n] = (o) => { made.push([n, o]); return n.toUpperCase(); }; kit.auth = (o) => { made.push(['auth', o]); return 'AUTH'; };
  const m = load('NODE-186', ['installBffKit'], { require: (n) => (n === '@company/bff-kit' ? kit : realReq(n)) });
  process.env.JWKS_URL = 'https://jwks';
  try {
    const app = mkApp(); m.installBffKit(app);
    ok(app.stack.join() === 'TRACING,REQUESTCONTEXT,AUTH,RATELIMIT,AGGREGATORS', '五个中间件按顺序接入（修前模块顶层引用未定义的 app）');
    ok(made[2][1].jwksUrl === 'https://jwks' && made[3][1].strategy === 'token-bucket', '鉴权地址读 process.env.JWKS_URL（修前写的是不存在的 env.JWKS_URL）');
  } finally { delete process.env.JWKS_URL; }
});

await T('NODE-203 原生 WebSocket 客户端重连封装：缓冲队列、指数退避、优雅关闭不重连', async () => {
  const sockets = []; const timers = [];
  class FakeWS { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); } send(s) { this.sent.push(s); } close() { this.readyState = 3; this.onclose && this.onclose(); } }
  const m = load('NODE-203', ['WsClient'], { WebSocket: FakeWS, process: { env: { GATEWAY_WS: 'ws://gw' } }, setTimeout: (fn, ms) => { timers.push([fn, ms]); return {}; } });
  const c = new m.WsClient();
  c.send({ a: 1 }); c.send({ a: 2 });
  ok(sockets.length === 0 && timers.length === 0, '没连接时先缓冲（不隐式连接）');
  c.connect();
  ok(sockets.length === 1 && sockets[0].url === 'ws://gw', '连接网关地址');
  c.send({ a: 3 });
  ok(sockets[0].sent.length === 0, '连接未打开：继续缓冲');
  sockets[0].readyState = 1; sockets[0].onopen();
  ok(sockets[0].sent.join() === '{"a":1},{"a":2},{"a":3}', '打开后把缓冲一次性发出');
  c.send({ a: 4 });
  ok(sockets[0].sent.at(-1) === '{"a":4}', '打开状态直接发');
  let handled = null; c.handle = (m2) => { handled = m2; }; sockets[0].onmessage({ data: '{"x":1}' });
  ok(handled && handled.x === 1, '消息 JSON 解析后交给 handle');
  sockets[0].onclose();
  ok(timers.length === 1 && timers[0][1] >= 500 * 0.7 && timers[0][1] <= 1000 * 1.3, '断线：安排重连（第一次退避约 1s 内）');
  timers[0][0]();
  ok(sockets.length === 2, '到点重连');
  for (;;) { const n = timers.length; sockets.at(-1).onclose(); if (timers.length === n) break; timers.at(-1)[0](); }
  ok(sockets.length === 11 && timers.length === 10, '连续失败最多重连 10 次（之后停手）');
  const t0 = timers.length;
  const c2 = new m.WsClient(); c2.connect(); sockets.at(-1).readyState = 1; sockets.at(-1).onopen();
  c2.close();
  ok(sockets.at(-1).readyState === 3 && timers.length === t0, '优雅关闭：主动 close 后不再重连（修前没有 close 方法，shutdown 回调里的 client / server 也没定义）');
  ok(sockets.at(-1).readyState === 3 && timers.length === t0, '优雅关闭：主动 close 后不再重连（修前没有 close 方法，shutdown 回调里的 client / server 也没定义）');
});

H.done(15);
})();
