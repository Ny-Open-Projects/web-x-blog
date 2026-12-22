// g164 行为断言 C 段：WEB-117 ~ WEB-154（15 张：9 张改动 WEB-118、122、123、127、129、135、140、149、150 + 6 张未改的冒烟 WEB-117、130、139、144、148、154）
// WEB 卡用替身真调用一遍（浏览器全局、express、https、定时器都换成可观测的替身，不联网）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g164c.js
const H = require('../lib/hooks.js');
const { ok, T, load, loadTLA } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 40) => { await new Promise((r) => realSetTimeout(r, ms)); };
const mkRes = () => { const r = { code: 200, headers: {}, body: undefined, ended: false, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, writeHead(code, h) { r.code = code; Object.assign(r.headers, h || {}); }, end(b) { r.body = b; r.ended = true; return r; } }; return r; };

(async () => {
await T('WEB-117（未改；ResizeObserver / document / rAF 靠替身，实跑器记 OK(shim)）ResizeObserver 与实践细节', async () => {
  const roInstances = []; const observed = []; const rafCbs = []; const cancels = []; const applied = []; const qsa = [];
  class RO { constructor(cb) { this.cb = cb; this.targets = []; roInstances.push(this); } observe(t) { this.targets.push(t); observed.push(t); } }
  const mkCard = () => { const c = { styleHistory: [], classToggles: [] }; let fs = ''; Object.defineProperty(c, 'style', { get() { return { set fontSize(v) { fs = v; c.styleHistory.push(v); }, get fontSize() { return fs; } }; } }); c.classList = { toggle: (n, f) => c.classToggles.push([n, f]) }; return c; };
  const el1 = mkCard(); const el2 = mkCard();
  const doc = { querySelectorAll: (s) => { qsa.push(s); return [el1, el2]; } };
  load('WEB-117', [], { ResizeObserver: RO, document: doc, requestAnimationFrame: (fn) => { rafCbs.push(fn); return rafCbs.length; }, cancelAnimationFrame: (id) => { cancels.push(id); }, apply: (e) => applied.push(e) });
  ok(roInstances.length === 2 && qsa.join() === '.card' && observed.length === 2 && observed[0] === el1 && observed[1] === el2, '两个观察者；querySelectorAll(.card) 的两个元素都 observe 了');
  roInstances[0].cb([{ contentRect: { width: 100 }, target: el1 }, { contentRect: { width: 800 }, target: el2 }, { contentRect: { width: 400 }, target: el1 }]);
  ok(el1.styleHistory.join() === '12px,20px' && el2.styleHistory.join() === '24px', '卡片 100 / 800 / 400 对应字号 12px / 24px / 20px（下限 12、上限 24 生效，最后一次 400 覆盖成 20px）');
  ok(JSON.stringify(el1.classToggles) === '[["compact",true],["compact",false]]' && JSON.stringify(el2.classToggles) === '[["compact",false]]', '宽度小于 320 时 compact 为真，其余为假');
  const ent2 = [{ contentRect: { width: 500 } }];
  roInstances[1].cb(ent2);
  ok(cancels.join() === '0' && rafCbs.length === 1 && applied.length === 0, '第二个观察者只合帧：先 cancel，再 rAF，帧回调还没跑到');
  rafCbs[0]();
  ok(applied.length === 1 && applied[0] === ent2, '帧回调里把整批 entries 交给 apply');
  roInstances[1].cb(ent2);
  ok(cancels.join() === '0,1', '再触发一次：取消的是上一帧拿到的 id');
});

await T('WEB-118 统一性能采集（修前 first-paint 也被报成 FCP、CLS 小数取整后是 0）', async () => {
  const obs = []; const handlers = {}; const sent = [];
  class PO { constructor(cb) { this.cb = cb; } observe(o) { obs.push({ cb: this.cb, type: o.type, buffered: o.buffered }); } }
  load('WEB-118', [], { PerformanceObserver: PO, window: { addEventListener: (ev, fn) => { handlers[ev] = fn; } }, navigator: { sendBeacon: (u, b) => sent.push([u, b]) } });
  ok(obs.map((o) => o.type).sort().join() === 'largest-contentful-paint,layout-shift,longtask,paint' && obs.every((o) => o.buffered === true), '四种条目都按需订阅且带 buffered');
  const byType = (t) => obs.find((o) => o.type === t).cb;
  byType('paint')({ getEntries: () => [{ name: 'first-paint', startTime: 300.4 }, { name: 'first-contentful-paint', startTime: 800.6 }] });
  ok(sent.length === 0, '还没离开页面：一条都不上报，先攒在队列里');
  byType('layout-shift')({ getEntries: () => [{ value: 0.05 }, { value: 0.125 }] });
  byType('longtask')({ getEntries: () => [{ duration: 50.2 }] });
  byType('largest-contentful-paint')({ getEntries: () => [{ startTime: 1234.5 }] });
  ok(handlers.pagehide !== undefined, '挂了 pagehide 上报');
  handlers.pagehide();
  const body = JSON.parse(sent[0][1]);
  ok(sent.length === 1 && sent[0][0] === '/perf' && body.length === 6, '离开页面时 sendBeacon 一次，6 条全在');
  ok(body.map((x) => x.name + '=' + x.value).join() === 'FP=300,FCP=801,CLS=0.05,CLS=0.125,longtask=50,LCP=1235', 'FP 与 FCP 按条目名区分；CLS 保留三位小数（0.05、0.125）；时间类取整到毫秒');
  ok(body.every((x) => typeof x.ts === 'number' && x.ts > 0), '每条都带时间戳');
});

await T('WEB-122 剪贴板 API（修前 button、code 未定义，加载即 ReferenceError）', async () => {
  const c = cap(); const queries = []; const created = []; const appended = []; const commands = []; const selected = []; const removed = []; const writes = [];
  let clickHandler; let writeOk = true; let ta;
  const button = { addEventListener: (ev, fn) => { if (ev === 'click') clickHandler = fn; } };
  const pre = { textContent: 'const a = 1;' };
  const doc = {
    querySelector: (s) => { queries.push(s); return s === '.copy-btn' ? button : pre; },
    createElement: (t) => { created.push(t); ta = { value: '', style: {}, select: () => selected.push(1), remove: () => removed.push(1) }; return ta; },
    body: { appendChild: (n) => appended.push(n) },
    execCommand: (cmd) => { commands.push(cmd); return true; },
  };
  const clipboard = { writeText: async (t) => { writes.push(t); if (!writeOk) throw new Error('denied'); }, readText: () => Promise.resolve('clip-content') };
  load('WEB-122', [], { console: c, document: doc, navigator: { clipboard } });
  await flush(10);
  ok(queries.join() === '.copy-btn,pre' && typeof clickHandler === 'function', '按 .copy-btn 与 pre 取到按钮与代码文本，点击回调挂上了');
  ok(flat(c.logs) === '剪贴板内容 clip-content', '加载后 readText 的 then 打出剪贴板内容');
  clickHandler();
  await flush(10);
  ok(writes.join() === 'const a = 1;' && created.length === 0, 'writeText 成功：走标准路径，不去碰 execCommand');
  writeOk = false;
  clickHandler();
  await flush(10);
  ok(created.join() === 'textarea' && ta.value === 'const a = 1;' && ta.style.position === 'fixed' && ta.style.opacity === '0', 'writeText 失败：建隐藏 textarea 并写入同样的文本');
  ok(appended[0] === ta && selected.length === 1 && commands.join() === 'copy' && removed.length === 1, '挂到 body 上、select、execCommand(copy)、移除');
  ok(writes.length === 2 && flat(c.logs) === '剪贴板内容 clip-content', '失败时 copyCode 自己吞掉错误；readText 只打一次');
});

await T('WEB-123 全屏 + 横屏锁 + 唤醒锁（修前 btn 未定义，加载即 ReferenceError）', async () => {
  const handlers = {}; const locks = []; const wlReqs = []; const queried = [];
  let fsCount = 0; let unlocked = 0; let allowLock = true; let allowWake = true;
  const video = { requestFullscreen: async () => { fsCount++; } };
  const btn = { onclick: null };
  const doc = { querySelector: (s) => { queried.push(s); return s === 'video' ? video : btn; }, addEventListener: (ev, fn) => { handlers[ev] = fn; }, visibilityState: 'hidden', fullscreenElement: null };
  load('WEB-123', [], {
    document: doc,
    screen: { orientation: { lock: async (o) => { locks.push(o); if (!allowLock) throw new Error('lock denied'); }, unlock: () => { unlocked++; } } },
    navigator: { wakeLock: { request: async (t) => { wlReqs.push(t); if (!allowWake) throw new Error('wake denied'); return { released: false }; } } },
  });
  ok(queried.join() === 'video,#fullscreen-btn' && typeof btn.onclick === 'function' && typeof handlers.visibilitychange === 'function' && typeof handlers.fullscreenchange === 'function', '取到 video 与 #fullscreen-btn；按钮回调与两个事件监听都挂上了');
  await btn.onclick();
  ok(fsCount === 1 && locks.join() === 'landscape' && wlReqs.join() === 'screen', '点按钮：全屏 → 锁横屏 → 申请 screen 唤醒锁，各一次');
  doc.visibilityState = 'hidden'; handlers.visibilitychange();
  await flush(10);
  ok(wlReqs.length === 1, '隐藏时不重新申请');
  doc.visibilityState = 'visible'; handlers.visibilitychange();
  await flush(10);
  ok(wlReqs.length === 2, '回到可见且手里有锁：再申请一次唤醒锁');
  doc.fullscreenElement = {}; handlers.fullscreenchange();
  ok(unlocked === 0, '还在全屏：不解锁方向');
  doc.fullscreenElement = null; handlers.fullscreenchange();
  ok(unlocked === 1, '退出全屏：解锁方向');
  allowLock = false; allowWake = false;
  let err = '';
  try { await btn.onclick(); } catch (e) { err = e.message; }
  ok(err === '' && fsCount === 2 && locks.length === 2 && wlReqs.length === 3, '横屏锁与唤醒锁被拒：异常被吞，全屏照常完成');
});

await T('WEB-127 Fetch Metadata 中间件（修前 app 未定义；原规则把跨站顶层导航与同源 no-cors 脚本样式全拒了）', async () => {
  let mw; const app = { use: (h) => { mw = h; } };
  const m = load('WEB-127', ['app'], { require: (n) => (n === 'express' ? () => app : ext(n)) });
  ok(typeof mw === 'function' && m.app === app, '中间件注册到 app 上');
  const hit = (headers, method = 'GET') => { const r = mkRes(); let next = false; mw({ method, headers }, r, () => { next = true; }); return { r, next }; };
  const HDR = (site, mode, dest) => ({ 'sec-fetch-site': site, 'sec-fetch-mode': mode, 'sec-fetch-dest': dest });
  ok(hit(HDR('same-origin', 'no-cors', 'script')).next && hit(HDR('same-origin', 'no-cors', 'style')).next, '同源的 no-cors 脚本、样式：放行（站点自己的资源）');
  ok(hit({}, 'GET').next && hit(HDR('none', 'navigate', 'document')).next && hit(HDR('cross-site', 'cors')).next, '没有这些头的请求（curl）、直接地址栏访问、跨站 cors 取数：都放行');
  const navGet = hit(HDR('cross-site', 'navigate', 'document'), 'GET');
  ok(navGet.next && !navGet.r.ended, '跨站顶层导航的 document GET（外链、搜索引擎点进来）：放行');
  const navPost = hit(HDR('cross-site', 'navigate', 'document'), 'POST');
  ok(!navPost.next && navPost.r.code === 403 && navPost.r.ended && navPost.r.body.includes('CSRF'), '跨站 POST：403 CSRF 防护');
  const ifr = hit(HDR('cross-site', 'navigate', 'iframe')); const emb = hit(HDR('cross-site', 'navigate', 'embed')); const obj = hit(HDR('cross-site', 'navigate', 'object'));
  ok([ifr, emb, obj].every((x) => !x.next && x.r.code === 403 && x.r.body.includes('iframe')) && hit(HDR('same-origin', 'navigate', 'iframe')).next, '被嵌进 iframe / embed / object 的跨站导航：403；同源嵌入放行');
  ok(hit(HDR('cross-site', 'no-cors', 'image')).next, '跨站 no-cors 的图片（热链）：放行');
  const scr = hit(HDR('cross-site', 'no-cors', 'script'));
  ok(!scr.next && scr.r.code === 403 && scr.r.body.includes('no-cors'), '跨站 no-cors 的脚本：403 防侧信道');
});

await T('WEB-129 OffscreenCanvas（修前只把宽度乘了 dpr，高度没乘，下半截画面被裁掉）', async () => {
  const q = []; const posted = []; const timers = []; const scales = []; const arcs = []; const clears = []; const fills = []; let ctxType; let transferred = 0;
  const ctx = { scale: (x, y) => scales.push([x, y]), clearRect: (...a) => clears.push(a), beginPath: () => {}, arc: (...a) => arcs.push(a), fill: () => fills.push(1) };
  const offscreen = { width: 300, height: 150, getContext: (t) => { ctxType = t; return ctx; } };
  const canvas = { transferControlToOffscreen: () => { transferred++; return offscreen; } };
  class Worker { constructor(u) { this.url = u; } postMessage(msg, transfer) { posted.push({ msg, transfer }); } }
  const selfObj = {};
  load('WEB-129', [], { document: { querySelector: (s) => { q.push(s); return canvas; } }, Worker, devicePixelRatio: 2, self: selfObj, setTimeout: (fn, ms) => { timers.push(ms); return timers.length; } });
  ok(q.join() === 'canvas' && transferred === 1 && posted.length === 1 && posted[0].msg.canvas === offscreen && posted[0].msg.dpr === 2, '主线程：转移控制权后把 offscreen 与 dpr 发给 Worker');
  ok(posted[0].transfer.length === 1 && posted[0].transfer[0] === offscreen, '所有权随 transfer 列表转移');
  ok(typeof selfObj.onmessage === 'function' && timers.length === 0, '只挂 Worker 侧的 onmessage，加载时不画');
  selfObj.onmessage({ data: posted[0].msg });
  ok(ctxType === '2d' && offscreen.width === 600 && offscreen.height === 300 && JSON.stringify(scales) === '[[2,2]]', 'Worker 里宽高都乘 dpr（600x300），上下文再 scale(2, 2)');
  ok(timers.join() === '16' && fills.length === 1 && JSON.stringify(clears[0]) === '[0,0,300,150]', 'draw 先画一帧，再排 16 毫秒的循环定时器');
  ok(arcs[0][0] === 150 && arcs[0][1] === 75 && Math.abs(arcs[0][2] - (40 + Math.sin(0.02) * 10)) < 1e-9 && arcs[0][4] === Math.PI * 2, '第一帧的圆：t 从 0 起先加 0.02，半径 40 + sin(0.02) * 10');
});

await T('WEB-130（未改，顶层 await；实跑器的 navigator.gpu 是 undefined，记 ERR 属工具限制）WebGPU 与 WebTransport', async () => {
  let shaderArg; let pipelineArg; let wtUrl; const dgWrites = []; const swWrites = [];
  const adapter = { requestDevice: async () => device };
  const device = { createShaderModule: (o) => { shaderArg = o; return { shader: 'MOD' }; }, createComputePipeline: (o) => { pipelineArg = o; return { pipe: true }; } };
  class WT {
    constructor(u) { wtUrl = u; this.ready = Promise.resolve('ready'); this.datagrams = { writable: { getWriter: () => ({ write: (b) => { dgWrites.push(b); return Promise.resolve(); } }) } }; }
    async createUnidirectionalStream() { const w = { write: (b) => { swWrites.push(b); return Promise.resolve(); } }; return { getWriter: () => w }; }
  }
  await loadTLA('WEB-130', { navigator: { gpu: { requestAdapter: async () => adapter } }, WebTransport: WT });
  ok(typeof shaderArg.code === 'string' && shaderArg.code.includes('@compute @workgroup_size(64)') && shaderArg.code.includes('fn main(@builtin(global_invocation_id) id: vec3u)'), '申请适配器、设备，创建含计算入口的着色器模块');
  ok(pipelineArg.layout === 'auto' && pipelineArg.compute.entryPoint === 'main' && pipelineArg.compute.module && pipelineArg.compute.module.shader === 'MOD', '计算管线引用刚建的模块，entryPoint 为 main');
  ok(wtUrl === 'https://transport.example.com:4433' && dgWrites.length === 1, 'WebTransport 连上 4433 端口，写出一条数据报');
  ok(Buffer.from(dgWrites[0]).toString('utf8') === '{"t":"cursor","x":1,"y":2}', '数据报内容是光标坐标的 JSON');
  ok(swWrites.length === 1 && Buffer.from(swWrites[0]).toString('utf8') === 'reliable message', '单向流写入可靠消息');
});

await T('WEB-135 HTTPDNS（修前只设了 servername，Host 头其实是 IP，与注释「Host 仍是域名」不符）', async () => {
  const c = cap(); const calls = [];
  const https = { get: (a, b) => { calls.push([a, b]); } };
  load('WEB-135', [], { console: c, require: (n) => (n === 'https' ? https : ext(n)) });
  ok(calls.length === 1 && calls[0][0] === 'https://203.107.1.1/resolve?host=api.example.com', '第一步：直接向 HTTPDNS 服务查域名的 IP');
  const h = {}; calls[0][1]({ on: (ev, fn) => { h[ev] = fn; } });
  h.data('{"data":'); h.data('{"ips":["1.2.3.4"]}}'); h.end();
  ok(calls.length === 2, '拿回 IP 后发起第二步');
  const opt = calls[1][0];
  ok(typeof opt === 'object' && opt.host === '1.2.3.4' && opt.servername === 'api.example.com' && opt.headers && opt.headers.Host === 'api.example.com' && opt.path === '/', '连接用 IP，SNI（servername）与 Host 头都仍是域名');
  ok(!JSON.stringify(opt.headers).includes('1.2.3.4'), 'Host 头里不是 IP');
  calls[1][1]({ statusCode: 200 });
  ok(flat(c.logs) === 'HTTPDNS 直连结果: 200', '打印直连结果');
});

await T('WEB-139（未改；实跑器记 OK(shim)）网关 429 / 503 的统一退避', async () => {
  const delays = []; const reported = []; let queue = [];
  const mkR = (status, headers = {}) => ({ status, ok: status >= 200 && status < 300, headers: { get: (k) => headers[k.toLowerCase()] } });
  const M = Object.create(Math); M.random = () => 0.5;
  const m = load('WEB-139', ['requestWithBackoff'], {
    fetch: () => Promise.resolve(queue.shift()),
    setTimeout: (fn, ms) => { delays.push(ms); fn(); return 0; },
    Math: M,
    reportError: (...a) => reported.push(a),
  });
  queue = [mkR(429, { 'retry-after': '2' }), mkR(200)];
  const a = await m.requestWithBackoff('/api/x');
  ok(a.status === 200 && delays.join() === '2000', '429 带 Retry-After: 2 → 等 2000 毫秒后重试成功');
  delays.length = 0;
  queue = [mkR(503), mkR(503), mkR(503), mkR(200)];
  const b = await m.requestWithBackoff('/api/x');
  ok(b.status === 200 && delays.join() === '650,1150,2150', '503 走指数退避加抖动（随机数固定 0.5）：650 → 1150 → 2150');
  delays.length = 0;
  queue = [mkR(503), mkR(503), mkR(503), mkR(503)];
  const msg = await H.throws(() => m.requestWithBackoff('/api/x'));
  ok(msg === 'gateway busy: 503' && delays.join() === '650,1150,2150', '连着四次 503 抛 gateway busy: 503');
  delays.length = 0;
  queue = [mkR(404, { 'x-request-id': 'req-42' })];
  const msg2 = await H.throws(() => m.requestWithBackoff('/api/x'));
  ok(msg2 === 'HTTP 404' && reported.length === 1 && reported[0][0] === '/api/x' && reported[0][1] === 404 && reported[0][2] === 'req-42', '404：把网关注入的 x-request-id 一并上报再抛 HTTP 404');
});

await T('WEB-140 gRPC-Web（修前生成的客户端类未导入、顶层 await 不可用，加载即 ReferenceError）', async () => {
  const c = cap(); let ctorArgs; let echoArgs; let streamArgs; let streamObj;
  class FakeReq { constructor() { this.message = ''; } setMessage(m) { this.message = m; return this; } }
  class FakeClient {
    constructor(...a) { ctorArgs = a; }
    async echo(req, meta) { echoArgs = [req, meta]; return { getMessage: () => 'reply:' + req.message }; }
    serverStream(req, meta) { streamArgs = [req, meta]; streamObj = { listeners: {}, on(ev, fn) { this.listeners[ev] = fn; } }; return streamObj; }
  }
  load('WEB-140', [], { console: c, require: (n) => (n === './echo_grpc_web_pb' ? { EchoServicePromiseClient: FakeClient } : n === './echo_pb' ? { EchoRequest: FakeReq } : ext(n)) });
  await flush(20);
  ok(JSON.stringify(ctorArgs) === '["https://api.example.com",null,{}]', '两个类都从生成的模块里取到；客户端按地址构造');
  ok(echoArgs[0].message === 'hello' && JSON.stringify(echoArgs[1]) === '{"x-user-id":"42"}', '一元调用：setMessage 后的请求对象 + 自定义元数据头');
  ok(streamArgs[0].message === 'hello' && JSON.stringify(streamArgs[1]) === '{}', '服务端流用同一个请求对象');
  ok(flat(c.logs) === 'reply:hello', '一元的应答取到并打印');
  streamObj.listeners.data({ getMessage: () => 'frame-1' });
  streamObj.listeners.end();
  ok(flat(c.logs) === 'reply:hello|frame: frame-1|done', '服务端流：data 逐帧、end 收尾');
});

await T('WEB-144（未改，顶层 await；jsonwebtoken / redis / process 都给替身）JWT 结构与吊销黑名单', async () => {
  let signArgs; let verifyArgs; let setArgs;
  const nowSec = () => Math.floor(Date.now() / 1000);
  const jwt = { sign: (...a) => { signArgs = a; return 'TOKEN'; }, verify: (...a) => { verifyArgs = a; return { exp: nowSec() + 900 }; } };
  const redis = { set: (...a) => { setArgs = a; return Promise.resolve('OK'); } };
  await loadTLA('WEB-144', { require: (n) => (n === 'jsonwebtoken' ? jwt : ext(n)), redis, process: { env: { JWT_SECRET: 's3cr3t' } } });
  ok(JSON.stringify(signArgs[0]) === '{"sub":"u_42","role":"admin"}' && signArgs[1] === 's3cr3t' && JSON.stringify(signArgs[2]) === '{"expiresIn":"15m"}', '签发：payload 只放声明，密钥取环境变量，15 分钟过期');
  ok(verifyArgs[0] === 'TOKEN' && verifyArgs[1] === 's3cr3t', '验签用同一把密钥');
  ok(setArgs[0] === 'jwt:bl:TOKEN' && setArgs[1] === 1 && setArgs[2] === 'EX' && Math.abs(setArgs[3] - 900) <= 1 && setArgs.length === 4, '黑名单只存已签发未过期的 token，TTL 与剩余有效期（900 秒）对齐');
});

await T('WEB-148（未改；window / document / location 靠替身，实跑器记 OK(shim)）弹窗式第三方登录', async () => {
  const ids = []; const clicks = []; const winHandlers = {}; const removed = []; const closes = []; const opens = []; const assigns = [];
  let reloaded = 0; let popupImpl = () => ({ close: () => closes.push(1) });
  const button = { addEventListener: (ev, fn) => { if (ev === 'click') clicks.push(fn); } };
  const doc = { getElementById: (id) => { ids.push(id); return button; } };
  const win = { open: (...a) => { opens.push(a); return popupImpl(); }, addEventListener: (ev, fn) => { winHandlers[ev] = fn; }, removeEventListener: (ev, fn) => { removed.push([ev, fn]); } };
  const loc = { origin: 'https://app.example.com', reload: () => { reloaded++; }, assign: (u) => { assigns.push(u); } };
  const ss = { store: {}, setItem(k, v) { this.store[k] = v; } };
  load('WEB-148', [], { document: doc, window: win, location: loc, sessionStorage: ss, crypto: { randomUUID: () => 'uuid-1' } });
  ok(ids.join() === 'github-login' && clicks.length === 1, '给 github-login 按钮挂了点击回调');
  clicks[0]();
  ok(ss.store.oauth_state === 'uuid-1', 'state 写进 sessionStorage');
  ok(opens.length === 1 && opens[0][0] === 'https://github.com/login/oauth/authorize?client_id=xxx&redirect_uri=' + encodeURIComponent('https://app.example.com/oauth/callback') + '&state=uuid-1', '授权 URL 带 client_id、编码后的 redirect_uri 与同一个 state');
  ok(opens[0][1] === 'oauth' && opens[0][2] === 'width=600,height=700', '以弹窗方式打开');
  const onMsg = winHandlers.message;
  ok(typeof onMsg === 'function', '挂了 message 监听');
  ok(opens[0][0].includes('state=' + ss.store.oauth_state), '授权 URL 里的 state 等于写进 sessionStorage 的值');
  onMsg({ origin: 'https://evil.example.com', data: { type: 'oauth:done', ok: true } });
  ok(removed.length === 0 && closes.length === 0 && reloaded === 0, '别的 origin 的 message：忽略');
  onMsg({ origin: 'https://app.example.com', data: { type: 'other' } });
  ok(removed.length === 0 && reloaded === 0, '同源但 type 不对：忽略');
  onMsg({ origin: 'https://app.example.com', data: { type: 'oauth:done', ok: true } });
  ok(removed.length === 1 && removed[0][0] === 'message' && removed[0][1] === onMsg && closes.length === 1 && reloaded === 1, '同源 oauth:done：摘监听、关弹窗、刷新（后端已建会话）');
  popupImpl = () => null;
  clicks[0]();
  ok(opens.length === 2 && assigns.join() === '/oauth/start?provider=github', '弹窗被拦截：退到整页跳转');
  const onMsg2 = winHandlers.message;
  onMsg2({ origin: 'https://app.example.com', data: { type: 'oauth:done', ok: false } });
  ok(removed.length === 2 && closes.length === 1 && reloaded === 1, 'ok 为假：只清理不刷新，弹窗为 null 时不报错');
});

await T('WEB-149 TOTP（修前脚本顶层 return 整块语法错）', async () => {
  let verifyRet = false; const verifies = []; const optionSets = []; const keyuriArgs = [];
  const authenticator = {
    _options: null,
    get options() { return this._options; },
    set options(v) { this._options = v; optionSets.push(v); },
    generateSecret: () => 'SECRET',
    keyuri: (...a) => { keyuriArgs.push(a); return 'otpauth://totp/Example:user@example.com?secret=SECRET'; },
    verify: (o) => { verifies.push(o); return verifyRet; },
  };
  const m = load('WEB-149', ['verifyTotp'], { require: (n) => (n === 'otplib' ? { authenticator } : ext(n)) });
  ok(typeof m.verifyTotp === 'function' && keyuriArgs[0].join('|') === 'user@example.com|Example Inc|SECRET', '绑定阶段：生成密钥、生成 otpauth 链接给前端渲染二维码');
  const mkR = () => ({ code: 200, body: undefined, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } });
  const r1 = mkR(); const ret1 = m.verifyTotp({ body: { code: '000000' } }, r1);
  ok(ret1 === r1 && r1.code === 401 && JSON.stringify(r1.body) === '{"error":"invalid_totp"}' && verifies[0].token === '000000' && verifies[0].secret === 'SECRET', '错码：401 + invalid_totp');
  ok(authenticator.options && authenticator.options.window === 1 && optionSets.length >= 1, '校验前把窗口设成 ±1');
  verifyRet = true;
  const r2 = mkR(); const ret2 = m.verifyTotp({ body: { code: '123456' } }, r2);
  ok(ret2 === r2 && r2.code === 200 && JSON.stringify(r2.body) === '{"ok":true}' && verifies[1].token === '123456', '对码：返回成功响应');
});

await T('WEB-150 Passkey（修前顶层 await 用了未定义的 serverOptions、loginOptions）', async () => {
  let createArg; let getArg; const fetched = [];
  const navigator = { credentials: { create: async (o) => { createArg = o; return { id: 'cred-1' }; }, get: async (o) => { getArg = o; return { id: 'assert-1' }; } } };
  const fetch = async (u, o) => { fetched.push([u, o]); return { ok: true }; };
  const serialize = (c) => 'SER:' + c.id;
  const m = load('WEB-150', ['register', 'login'], { navigator, fetch, serialize });
  ok(typeof m.register === 'function' && typeof m.login === 'function', '注册与登录都是函数，加载时不执行');
  const cred = await m.register({ challenge: [1, 2, 3], userId: 'u_42' });
  const pk = createArg.publicKey;
  ok(cred.id === 'cred-1' && pk.challenge instanceof Uint8Array && Array.from(pk.challenge).join() === '1,2,3', '注册：challenge 转成 Uint8Array 喂给认证器');
  ok(JSON.stringify(pk.rp) === '{"name":"Example","id":"example.com"}' && pk.user.name === 'u@example.com' && pk.user.displayName === 'U' && new TextDecoder().decode(pk.user.id) === 'u_42', 'rp、user 信息齐全，userId 做 UTF-8 编码');
  ok(JSON.stringify(pk.pubKeyCredParams) === '[{"type":"public-key","alg":-7}]' && JSON.stringify(pk.authenticatorSelection) === '{"residentKey":"required","userVerification":"preferred"}', 'ES256 与 residentKey 要求');
  ok(fetched[0][0] === '/api/webauthn/register' && fetched[0][1].method === 'POST' && fetched[0][1].body === 'SER:cred-1', '注册结果序列化后 POST 上报');
  const assertion = await m.login({ challenge: [9, 8, 7] });
  ok(assertion.id === 'assert-1' && getArg.publicKey.challenge instanceof Uint8Array && Array.from(getArg.publicKey.challenge).join() === '9,8,7' && getArg.publicKey.rpId === 'example.com', '登录：新 challenge 转 Uint8Array + rpId');
  ok(fetched[1][0] === '/api/webauthn/login' && fetched[1][1].method === 'POST' && fetched[1][1].body === 'SER:assert-1', '断言结果序列化后 POST 上报');
});

await T('WEB-154（未改；实跑器记 OK，输出 true）原型污染与 safeMerge', async () => {
  const c = cap();
  try {
    const m = load('WEB-154', ['unsafeMerge', 'safeMerge'], { console: c });
    ok(flat(c.logs) === 'true' && ({}).isAdmin === true, '加载即演示：unsafeMerge 把 __proto__ 当普通键写，污染了 Object.prototype');
  } finally {
    delete Object.prototype.isAdmin;
  }
  ok(!('isAdmin' in {}), '清理后 Object.prototype 已恢复');
  const m = load('WEB-154', ['unsafeMerge', 'safeMerge'], { console: cap() });
  delete Object.prototype.isAdmin;
  const target = { a: 1, nested: { b: 2 } };
  const r = m.safeMerge(target, JSON.parse('{"__proto__": {"isAdmin": true}, "constructor": {"prototype": {"polluted": true}}, "c": 4, "nested": {"d": 5}}'));
  ok(r === target && r.a === 1 && r.c === 4 && r.nested.b === 2 && r.nested.d === 5, 'safeMerge 正常合并普通字段，且原地改 target');
  ok(!('isAdmin' in r) && !('polluted' in r) && ({}).isAdmin === undefined && ({}).polluted === undefined, '__proto__ 与 constructor 两个键都拦下了，全局没被污染');
  ok(!Object.prototype.hasOwnProperty.call(Object.prototype, 'isAdmin') && !Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'), 'Object.prototype 上没有新增属性');
  m.safeMerge({}, JSON.parse('{"nested": {"__proto__": {"deep": true}}}'));
  ok(({}).deep === undefined, '嵌套层的 __proto__ 同样跳过');
  delete Object.prototype.isAdmin; delete Object.prototype.polluted; delete Object.prototype.deep;
});

H.done(15);
process.exit(0);
})();
