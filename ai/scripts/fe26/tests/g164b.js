// g164 行为断言 B 段：WEB-035 ~ WEB-116（15 段）：4 张改动（WEB-036、052、061、089）+ 11 张未改的冒烟
// WEB 卡用替身真调用一遍（浏览器全局、express、http、定时器都换成可观测的替身，不联网）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g164b.js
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
await T('WEB-035（未改；顶层 fetch 在离线沙箱里跑不了，实跑器记 EXT）简单请求与预检', async () => {
  const calls = [];
  load('WEB-035', [], { fetch: (u, o) => { calls.push([u, o]); return Promise.resolve({}); } });
  const [, a] = calls[0]; const [, b] = calls[1];
  ok(calls.length === 2 && a.method === 'POST' && a.headers['Content-Type'] === 'application/x-www-form-urlencoded' && a.body === 'a=1&b=2', '表单编码的 POST：简单请求');
  ok(b.method === 'PUT' && b.headers['Content-Type'] === 'application/json' && b.headers['X-Request-Id'] === 'abc' && b.body === '{"ok":true}', 'PUT + JSON + 自定义头：要先预检');
  const simple = (o) => ['GET', 'HEAD', 'POST'].includes(o.method || 'GET') && ['text/plain', 'multipart/form-data', 'application/x-www-form-urlencoded'].includes(o.headers['Content-Type']) && Object.keys(o.headers).every((h) => ['Accept', 'Accept-Language', 'Content-Language', 'Content-Type'].includes(h));
  ok(simple(a) && !simple(b) && !simple({ method: 'POST', headers: { 'Content-Type': 'application/json' } }), '按 CORS 的简单请求判定条件核对：方法、Content-Type、自定义头任一不满足就要预检');
});

await T('WEB-036 手写 CORS 中间件（修前整段没有 require express，app 未定义，加载即 ReferenceError）', async () => {
  let mw; let port; const app = { use: (h) => { mw = h; }, listen: (p) => { port = p; } };
  const m = load('WEB-036', ['app'], { require: (n) => (n === 'express' ? () => app : ext(n)) });
  ok(typeof mw === 'function' && m.app === app, '中间件注册到 app 上');
  const hit = (req) => { const r = mkRes(); let next = false; mw(req, r, () => { next = true; }); return { r, next }; };
  const APP = 'https://app.example.com';
  const o = hit({ method: 'OPTIONS', headers: { origin: APP } });
  ok(o.r.headers['Access-Control-Allow-Origin'] === APP && o.r.headers['Access-Control-Allow-Credentials'] === 'true' && o.r.headers.Vary === 'Origin' && o.r.code === 204 && o.r.ended && !o.next, '白名单内的预检：回显具体源 + 允许凭据 + Vary，204 结束');
  ok(o.r.headers['Access-Control-Allow-Methods'] === 'GET, POST, PUT, DELETE, OPTIONS' && o.r.headers['Access-Control-Allow-Headers'] === 'Content-Type, Authorization, X-Request-Id' && o.r.headers['Access-Control-Max-Age'] === '86400', '允许的方法、请求头与预检缓存一天');
  const g = hit({ method: 'GET', headers: { origin: 'https://admin.example.com' } });
  ok(g.next && g.r.headers['Access-Control-Allow-Origin'] === 'https://admin.example.com' && !('Access-Control-Allow-Methods' in g.r.headers), '白名单内的普通请求：带上 CORS 头继续往后走');
  const u = hit({ method: 'GET', headers: { origin: 'https://evil.example.net' } });
  ok(u.next && Object.keys(u.r.headers).length === 0, '不在白名单：不回任何 CORS 头');
  const uo = hit({ method: 'OPTIONS', headers: { origin: 'https://evil.example.net' } });
  ok(uo.r.code === 204 && uo.r.ended && !('Access-Control-Allow-Origin' in uo.r.headers), '不在白名单的预检：照样 204，但没有 Allow-Origin，浏览器会拦');
});

await T('WEB-052 Web Vitals 采集（修前 layout-shift 分支写在只订阅 largest-contentful-paint 的观察者里，永远收不到条目；CLS 小数取整后是 0）', async () => {
  const sent = []; const obs = {};
  class PO { constructor(cb) { this.cb = cb; } observe(o) { (obs[o.type] ||= []).push({ cb: this.cb, o }); } }
  load('WEB-052', [], { PerformanceObserver: PO, navigator: { sendBeacon: (u, b) => sent.push([u, JSON.parse(b)]) }, console: cap() });
  ok(Object.keys(obs).sort().join() === 'largest-contentful-paint,layout-shift,paint' && obs['layout-shift'][0].o.buffered === true, 'LCP、layout-shift、paint 三种都订阅了');
  obs['largest-contentful-paint'][0].cb({ getEntries: () => [{ entryType: 'largest-contentful-paint', startTime: 1234.4 }] });
  obs.paint[0].cb({ getEntries: () => [{ entryType: 'paint', name: 'first-contentful-paint', startTime: 800.6 }] });
  obs['layout-shift'][0].cb({ getEntries: () => [{ entryType: 'layout-shift', value: 0.125, hadRecentInput: false }, { entryType: 'layout-shift', value: 0.3, hadRecentInput: true }, { entryType: 'layout-shift', value: 0.075, hadRecentInput: false }] });
  ok(sent.map((s) => s[1].name + '=' + s[1].value).join() === 'LCP=1234,FCP=801,CLS累计偏移=0.125,CLS累计偏移=0.2' && sent.every((s) => s[0] === '/metrics'), 'LCP、FCP 取整到毫秒；CLS 逐次累加（0.125 + 0.075），用户刚操作过引发的那次不算，小数不被取整');
});

await T('WEB-055（未改；document / rAF 靠替身，实跑器记 OK(shim)）rAF + delta time', async () => {
  const frames = []; const delays = []; const el = { style: {} };
  const m = load('WEB-055', ['animate', 'badAnimate'], { requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; }, document: { querySelector: () => el }, performance: { now: () => 0 }, setTimeout: (fn, ms) => { delays.push(ms); fn(); } });
  ok(frames.length === 1, 'animate 先排第一帧');
  frames.shift()(0);
  ok(el.style.transform === 'translateX(0px)' && frames.length === 1, '第 0 毫秒在起点，继续排下一帧');
  frames.shift()(300);
  ok(el.style.transform === 'translateX(262.5px)' && frames.length === 1, '走到一半：easeOutCubic 已经走了 87.5%');
  frames.shift()(600);
  ok(el.style.transform === 'translateX(300px)' && frames.length === 0, '到 600 毫秒正好到终点，不再排帧');
  el.style.transform = ''; m.badAnimate(el, 290);
  ok(el.style.transform === 'translateX(300px)' && delays.join() === '16,16', 'setTimeout 链：295 之后再到 300，间隔 16 毫秒');
});

await T('WEB-061 幂等方法才自动重试（修前只看 options.method：不写 method 的 GET 被当成非幂等，一次都不重试；options 省略时直接 TypeError）', async () => {
  const run = async (opts, maxRetry) => { let n = 0; const delays = []; let out; try { out = await load('WEB-061', ['requestWithRetry'], { fetch: async () => { if (++n < 3) throw new Error('timeout'); return 'ok'; }, setTimeout: (fn, ms) => { delays.push(ms); fn(); } }).requestWithRetry('/x', opts, maxRetry); } catch (e) { out = 'throw ' + e.message; } return { out, n, delays }; };
  const g = await run({});
  ok(g.out === 'ok' && g.n === 3 && g.delays.join() === '500,1000', 'GET（没写 method）超时后指数退避重试，第三次成功');
  ok((await run(undefined)).out === 'ok' && (await run({ method: 'get' })).out === 'ok' && (await run({ method: 'DELETE' })).n === 3, 'options 省略、method 小写、DELETE：都重试');
  const p = await run({ method: 'POST' });
  ok(p.out === 'throw timeout' && p.n === 1 && p.delays.length === 0, 'POST 不重试，错误直接抛出');
  const lim = await run({}, 1);
  ok(lim.out === 'throw timeout' && lim.n === 2, 'maxRetry = 1：总共两次');
});

await T('WEB-062（未改；顶层 fetch 在离线沙箱里跑不了，实跑器记 EXT）PUT 与 PATCH', async () => {
  const calls = [];
  await loadTLA('WEB-062', { fetch: (u, o) => { calls.push([u, o]); return Promise.resolve({}); } });
  ok(calls.length === 3 && calls.every(([u]) => u === 'https://api.example.com/articles/42'), '同一个资源的三种请求');
  ok(calls[0][1].method === 'PUT' && calls[0][1].headers['Content-Type'] === 'application/json' && calls[0][1].body === '{"content":"全新正文"}', 'PUT：整体替换，没带的字段会被清掉');
  ok(calls[1][1].method === 'PATCH' && calls[1][1].headers['Content-Type'] === 'application/merge-patch+json' && calls[2][1].method === 'PATCH' && calls[2][1].headers['Content-Type'] === 'application/json-patch+json' && JSON.parse(calls[2][1].body).length === 2, 'PATCH：merge-patch 只带变更字段，json-patch 是一组操作指令');
});

await T('WEB-067（未改；要监听端口，实跑器记 PERM）chunked 流式响应', async () => {
  let handler; let tick; let intervalMs; let cleared; let port; const writes = []; let ended = false; let head;
  const http = { createServer: (h) => { handler = h; return { listen: (p) => { port = p; } }; } };
  const queue = ['chunk 0\n', 'chunk 1\n'];
  const c = cap();
  load('WEB-067', [], { console: c, require: (n) => (n === 'http' ? http : ext(n)), fetch: async () => ({ body: { getReader: () => ({ read: async () => { const v = queue.shift(); return v ? { done: false, value: Buffer.from(v) } : { done: true }; } }) } }), setInterval: (fn, ms) => { tick = fn; intervalMs = ms; return 7; }, clearInterval: (id) => { cleared = id; } });
  handler({}, { writeHead: (code, h) => { head = [code, h]; }, write: (b) => { writes.push(b); }, end: () => { ended = true; } });
  ok(head[0] === 200 && head[1]['Content-Type'] === 'text/plain' && intervalMs === 200 && port === 3000, '不设 Content-Length、持续 write，由 Node 自动分块');
  for (let i = 0; i < 5; i++) tick();
  ok(writes.join('') === 'chunk 0\nchunk 1\nchunk 2\nchunk 3\nchunk 4\n' && ended && cleared === 7, '写五块后 end，并清掉定时器');
  ok(Buffer.byteLength('chunk 0\n') === 8 && H.block('WEB-067').code.includes('8\\r\\nchunk 0\\n\\r\\n'), '报文示例里的十六进制长度 8 对得上（chunk 0 加换行正好 8 字节）');
  await flush();
  ok(flat(c.logs) === 'chunk 0\n|chunk 1\n', '前端按块读取、逐块解码');
});

await T('WEB-068（未改，冒烟；异步 IIFE 用真 WebCrypto）ECDH 协商 + AES-GCM', async () => {
  const c = cap();
  load('WEB-068', [], { console: c });
  await flush(80);
  ok(flat(c.logs) === 'hello tls', '两边各自推出同一个会话密钥，对端解出明文');
});

await T('WEB-086（未改；Worker 靠替身，实跑器记 OK(shim)）结构化克隆与 Transferable', async () => {
  const c = cap(); let posted; let workerUrl;
  class Worker { constructor(u) { workerUrl = u; } postMessage(msg, transfer) { posted = { msg, transfer }; } }
  load('WEB-086', [], { console: c, Worker });
  ok(posted.msg.byteLength === 16 * 1024 * 1024 && posted.transfer.length === 1 && posted.transfer[0] === posted.msg, 'ArrayBuffer 随消息转移所有权：传的是 16MB 的 buffer 本身');
  ok(typeof workerUrl === 'string' && workerUrl.startsWith('blob:') && c.logs.length === 0, 'Worker 从 blob URL 起；计时只打印不占输出');
});

await T('WEB-089 关键渲染路径量化（修前「DOM 解析」量到的是 domComplete，把图片等子资源的加载也算进去了）', async () => {
  const handlers = {}; const obs = [];
  class PO { constructor(cb) { this.cb = cb; } observe(o) { obs.push([this.cb, o]); } }
  const nav = { domainLookupStart: 1, domainLookupEnd: 11, connectStart: 11, connectEnd: 31, secureConnectionStart: 21, requestStart: 31, responseEnd: 101, domInteractive: 150, domContentLoadedEventEnd: 160, domComplete: 400 };
  const trace = [];
  const mkBox = () => { const b = { style: {} }; Object.defineProperty(b.style, 'width', { set(v) { trace.push('W'); }, get() { return undefined; }, configurable: true }); Object.defineProperty(b, 'offsetWidth', { get() { trace.push('R'); return 100; } }); return b; };
  const boxes = [mkBox(), mkBox(), mkBox()];
  const c = cap();
  load('WEB-089', [], { window: { addEventListener: (ev, fn) => { handlers[ev] = fn; } }, performance: { getEntriesByType: () => [nav] }, PerformanceObserver: PO, document: { querySelectorAll: () => boxes }, console: c });
  handlers.load();
  ok(JSON.stringify(c.tables[0]) === '{"DNS":[10],"TCP":[20],"TLS":[10],"请求响应":[70],"DOM 解析":[49],"DOMContentLoaded":[160]}', '各阶段时长：DOM 解析到 domInteractive 为止');
  nav.secureConnectionStart = 0; handlers.load();
  ok(JSON.stringify(c.tables[1].TLS) === '[0]', '没有 TLS（或字段为 0）时记 0');
  const order = trace.join('');
  ok(order === 'RWRWRWRRRWWW', '反面教材：读写交错，每次读之前都刚写过');
  ok(order.slice(6) === 'RRRWWW', '正确写法：先批量读，再批量写');
  ok(obs[0][1].type === 'paint' && obs[0][1].buffered === true, 'paint 观察者带 buffered');
  obs[0][0]({ getEntries: () => [{ name: 'first-contentful-paint', startTime: 800.496 }] });
  ok(flat(c.logs) === 'first-contentful-paint 800ms', '首次内容绘制时间取整');
});

await T('WEB-093（未改；window / document 靠替身，实跑器记 OK(shim)）passive 监听器', async () => {
  const win = { scrollY: 0, handlers: {}, addEventListener(ev, fn, o) { this.handlers[ev] = { fn, o }; } };
  const doc = { handlers: {}, addEventListener(ev, fn, o) { this.handlers[ev] = { fn, o }; } };
  const tracked = [];
  load('WEB-093', [], { window: win, document: doc, trackScroll: (d) => tracked.push(d) });
  ok(win.handlers.wheel.o.passive === true && doc.handlers.touchstart.o.passive === true && doc.handlers.touchmove.o.passive === false, '只观察的监听显式 passive；要拦截的才关掉');
  win.handlers.wheel.fn({ deltaY: 12 });
  ok(tracked.join() === '12', 'wheel 回调拿到 deltaY');
  const ev = (y) => { const e = { touches: [{ clientY: y }], prevented: 0 }; e.preventDefault = () => { e.prevented++; }; return e; };
  doc.handlers.touchstart.fn(ev(100));
  win.scrollY = 0; const e1 = ev(130); doc.handlers.touchmove.fn(e1);
  win.scrollY = 40; const e2 = ev(130); doc.handlers.touchmove.fn(e2);
  const e3 = ev(90); doc.handlers.touchmove.fn(e3);
  ok(e1.prevented === 1 && e2.prevented === 0 && e3.prevented === 0, '下拉且已在顶部才拦截；页面不在顶部、上滑都不拦');
});

await T('WEB-101（未改；浏览器全局靠替身，实跑器记 OK(shim)）存储配额与清理', async () => {
  const run = async (usage, quota) => {
    const c = cap(); let opened; const deleted = [];
    load('WEB-101', [], { console: c, navigator: { storage: { estimate: async () => ({ usage, quota }), persist: async () => true, persisted: async () => true } }, caches: { open: async (n) => { opened = n; return { keys: async () => ['k1', 'k2', 'k3', 'k4'], delete: async (k) => { deleted.push(k); } }; } } });
    await flush(20);
    return { c, opened, deleted };
  };
  const a = await run(95, 100);
  ok(flat(a.c.logs) === '已用 0.0 MB / 配额 0.00 GB|persistent: true true', '打印用量与配额；申请持久化后再查一次');
  ok(a.opened === 'runtime-v1' && a.deleted.join() === 'k1,k2', '用量超过 90%：删掉运行时缓存里最旧的一半');
  const b = await run(1, 100);
  ok(b.opened === undefined && b.deleted.length === 0, '用量不高：不动缓存');
});

await T('WEB-113（未改；要监听端口，实跑器记 PERM）SSE 断点续传', async () => {
  let handler; let tick; let intervalMs; let cleared; let port;
  const http = { createServer: (h) => { handler = h; return { listen: (p) => { port = p; } }; } };
  const es = { listeners: {} };
  class EventSource { constructor(u) { es.url = u; } addEventListener(ev, fn) { es.listeners[ev] = fn; } set onerror(fn) { es.onerror = fn; } get onerror() { return es.onerror; } }
  const c = cap();
  load('WEB-113', [], { console: c, require: (n) => (n === 'http' ? http : ext(n)), EventSource, setInterval: (fn, ms) => { tick = fn; intervalMs = ms; return 3; }, clearInterval: (id) => { cleared = id; } });
  const open = (url, headers) => { const r = { ...mkRes(), writes: [], write: (b) => { r.writes.push(b); } }; const req = { url, headers, on: (ev, fn) => { req.close = fn; } }; handler(req, r); return { r, req }; };
  const a = open('/stream', {});
  ok(port === 3000 && a.r.headers['Content-Type'] === 'text/event-stream' && a.r.headers['Cache-Control'] === 'no-cache' && a.r.headers.Connection === 'keep-alive' && a.r.writes[0] === 'retry: 3000\n\n' && intervalMs === 1000, '响应头、retry: 3000、每秒一条');
  tick();
  ok(/^id: 1\nevent: msg\ndata: \{"seq":1,"ts":\d+\}\n\n$/.test(a.r.writes[1]), '消息格式：id、event、data 三行加空行');
  const b = open('/stream', { 'last-event-id': '5' });
  tick();
  ok(/^id: 6\n/.test(b.r.writes[1]), '重连带着 Last-Event-ID: 5：从 6 接着发');
  a.req.close();
  ok(cleared === 3 && open('/other', {}).r.writes.length === 0, '连接关闭时清定时器；非 /stream 的请求不进流逻辑');
  ok(es.url === '/stream' && typeof es.listeners.msg === 'function' && typeof es.onerror === 'function', 'EventSource 按 /stream 建、监听自定义事件 msg');
  es.listeners.msg({ data: '{"seq":9}', lastEventId: '9' }); es.onerror();
  ok(flat(c.logs) === '收到 {"seq":9} lastEventId 9|连接断开，浏览器将按 retry 自动重连', '客户端收到消息与断开提示');
});

await T('WEB-114（未改；实跑器的 RTCPeerConnection 替身没有 createOffer，记 ERR，工具限制）DataChannel 与信令交换', async () => {
  const c = cap(); const sent = [];
  const offer = { type: 'offer', sdp: 'v=0' }; const answer = { type: 'answer', sdp: 'v=0' };
  class PC { constructor(cfg) { this.cfg = cfg; } createDataChannel(name, init) { const dc = { name, init, sent: [], send: (m) => dc.sent.push(m) }; this.dc = dc; return dc; } async createOffer() { return offer; } async setLocalDescription(d) { this.local = d; } async setRemoteDescription(d) { this.remote = d; } async createAnswer() { return answer; } }
  let local; const peer = new PC();
  await loadTLA('WEB-114', { console: c, RTCPeerConnection: class extends PC { constructor(cfg) { super(cfg); local = this; } }, peerPc: peer, remoteOffer: offer, signaling: { send: (m) => sent.push(m) } });
  ok(local.cfg.iceServers[0].urls === 'stun:stun.l.google.com:19302' && local.dc.name === 'game' && JSON.stringify(local.dc.init) === '{"ordered":false,"maxRetransmits":0}', 'STUN 服务器；通道配置成不可靠低延迟');
  local.dc.onopen();
  ok(local.dc.sent.join() === '{"type":"move","x":10,"y":20}' && local.local === offer && sent[0].type === 'offer' && sent[0].sdp === offer, '通道打开就能发；offer 设为本地描述后经信令发出');
  local.dc.onmessage({ data: 'yo' });
  ok(local.remote === undefined && peer.remote === offer && peer.local === answer && sent[1].type === 'answer' && sent[1].sdp === answer && sent.length === 2, '接收方：设远端描述、生成 answer、回送');
  const chan = {};
  peer.ondatachannel({ channel: chan });
  chan.onmessage({ data: 'hi' });
  ok(flat(c.logs) === '对端数据 yo|hi', '两端的消息回调都挂上了');
});

await T('WEB-116（未改；IntersectionObserver / document 靠替身，实跑器记 OK(shim)）懒加载与曝光打点', async () => {
  let io; let opts;
  class IO { constructor(cb, o) { io = { cb, observed: [], unobserved: [] }; opts = o; } observe(t) { io.observed.push(t); } unobserve(t) { io.unobserved.push(t); } }
  const img = { dataset: { src: 'a.png' } }; const exp = { dataset: {} }; const tracked = [];
  load('WEB-116', [], { IntersectionObserver: IO, document: { querySelectorAll: () => [img, exp] }, track: (s) => tracked.push(s) });
  ok(opts.root === null && opts.rootMargin === '200px 0px 200px 0px' && JSON.stringify(opts.threshold) === '[0,0.5,1]' && io.observed.length === 2, '视口为参照、上下外扩 200px、三个曝光档位');
  io.cb([{ isIntersecting: false, target: img, intersectionRatio: 0 }, { isIntersecting: true, target: img, intersectionRatio: 0.5 }, { isIntersecting: true, target: exp, intersectionRatio: 0.5 }]);
  ok(img.src === 'a.png' && io.unobserved.includes(img) && !io.unobserved.includes(exp), '带 data-src 的图片进入判定区才加载，加载完解除观察');
  ok(tracked.join() === '曝光 ratio=0.50', '曝光元素按比例打点');
});

H.done(15);
process.exit(0);
})();
