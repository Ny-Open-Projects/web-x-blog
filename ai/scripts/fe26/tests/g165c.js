// g165 行为断言 C 段：WEB-430 ~ WEB-584（15 张：5 张改动 WEB-439、454、465、544、564 + 10 张未改的冒烟）
// WEB 卡用替身真调用一遍（浏览器全局、WebTransport、WebSocket、定时器都换成可观测的替身，不联网）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g165c.js
const H = require('../lib/hooks.js');
const { ok, T, load, loadTLA } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };

(async () => {
await T('WEB-430（未改）PKCE 参数生成', async () => {
  const digestArgs = [];
  const m = load('WEB-430', ['pkce'], {
    crypto: { getRandomValues: (arr) => { arr.fill(1); return arr; }, subtle: { digest: async (alg, data) => { digestArgs.push([alg, data]); return new Uint8Array([9, 8, 7]); } } },
    base64url: (x) => (typeof x !== 'undefined' && x.length === 32 ? 'VERIFIER' : 'CH:' + Array.from(x).join('-')),
  });
  const { verifier, challenge } = await m.pkce();
  ok(verifier === 'VERIFIER' && challenge === 'CH:9-8-7', 'verifier 来自 32 字节随机数，challenge 是它的 SHA-256 的 base64url');
  ok(digestArgs[0][0] === 'SHA-256' && new TextDecoder().decode(digestArgs[0][1]) === 'VERIFIER', '摘要算法是 SHA-256，输入是 verifier 的 UTF-8 字节');
});

await T('WEB-439 多 tab 刷新 token 竞态（修前拿到锁后不检查别的 tab 是否已刷新，cur 读了没用，轮换下会拿旧 refresh 再刷一次被全家吊销）', async () => {
  const lockNames = []; const store = {}; const fetched = [];
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
  const fetchStub = async (u, o) => { fetched.push([u, o]); return { json: async () => ({ access_token: 'new-tok' }) }; };
  const navigator = { locks: { request: (name, fn) => { lockNames.push(name); return fn({}); } } };
  const m = load('WEB-439', ['refreshWithLock'], { navigator, localStorage, fetch: fetchStub, currentRefreshToken: 'RT-1' });
  store.access_token = 'fresh-by-other-tab';
  const r1 = await m.refreshWithLock('expired-access');
  ok(r1 === 'fresh-by-other-tab' && fetched.length === 0, '等锁后发现别的 tab 已换好新 token：直接用，不再发 refresh 请求');
  ok(lockNames.join() === 'auth-refresh', '抢的是同一把 auth-refresh 锁');
  delete store.access_token;
  const r2 = await m.refreshWithLock('expired-access');
  ok(r2 === 'new-tok' && store.access_token === 'new-tok' && fetched.length === 1, '确实过期且没人刷过：在锁里刷新并写回 localStorage');
  ok(fetched[0][0] === '/api/refresh' && fetched[0][1].method === 'POST' && fetched[0][1].body === 'RT-1', 'refresh 请求带 refresh token');
  store.access_token = 'expired-access';
  const r3 = await m.refreshWithLock('expired-access');
  ok(r3 === 'new-tok' && fetched.length === 2, '本地还是自己持有的那个过期 token：走刷新');
});

await T('WEB-454 WebAuthn/Passkey 登录（修前 challenge 字符串没转 BufferSource、JSON.stringify(cred) 把 ArrayBuffer 全丢成 {}）', async () => {
  const fetched = []; let getArg = null; let serArg = null;
  const fetchStub = async (u, o) => { fetched.push([u, o]); return { json: async () => ({ challenge: [1, 2, 3], rpId: 'example.com', allowCredentials: [] }) }; };
  const navigator = { credentials: { get: async (o) => { getArg = o; return { id: 'cred-1' }; } } };
  const m = load('WEB-454', ['loginWithPasskey'], { window: { PublicKeyCredential: function PC() {} }, fetch: fetchStub, navigator, serialize: (c) => { serArg = c; return 'SER:' + c.id; } });
  const cred = await m.loginWithPasskey();
  ok(fetched[0][0] === '/api/webauthn/options' && fetched[0][1] === undefined, '先从服务端取 options');
  const pk = getArg.publicKey;
  ok(pk.challenge instanceof Uint8Array && Array.from(pk.challenge).join() === '1,2,3', 'challenge 转成 Uint8Array（BufferSource）');
  ok(pk.rpId === 'example.com' && Array.isArray(pk.allowCredentials), '其余 options 字段原样保留');
  ok(fetched[1][0] === '/api/webauthn/verify' && fetched[1][1].method === 'POST' && fetched[1][1].body === 'SER:cred-1', '断言交给 serialize 序列化后上报（不走 JSON.stringify）');
  ok(cred.id === 'cred-1' && serArg === cred, '返回凭证对象');
  const m2 = load('WEB-454', ['loginWithPasskey'], { window: {}, fetch: async () => { throw new Error('should not fetch'); }, navigator, serialize: () => '' });
  ok((await m2.loginWithPasskey()) === null, '浏览器不支持 PublicKeyCredential：直接返回 null 让调用方降级');
});

await T('WEB-455（未改）页面水印与 MutationObserver 防删', async () => {
  const appended = []; const present = new Set(); const obsList = []; const ctxCalls = []; const classes = [];
  const ctx = {};
  Object.defineProperty(ctx, 'font', { set(v) { ctxCalls.push(['font', v]); } });
  Object.defineProperty(ctx, 'fillStyle', { set(v) { ctxCalls.push(['fillStyle', v]); } });
  ctx.rotate = (a) => ctxCalls.push(['rotate', a]);
  ctx.fillText = (...a) => ctxCalls.push(['fillText', ...a]);
  const canvas = { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,WM' };
  const mkEl = (tag) => (tag === 'canvas' ? canvas : { tag, style: {} });
  const document = { createElement: mkEl, body: { appendChild: (el) => { appended.push(el); present.add(el); }, contains: (el) => present.has(el), classList: { add: (c) => classes.push(c) } } };
  class MO { constructor(cb) { this.cb = cb; obsList.push(this); } observe(t, o) { this.target = t; this.opts = o; } }
  const m = load('WEB-455', ['watermark'], { document, MutationObserver: MO });
  m.watermark('alice');
  ok(canvas.width === 200 && canvas.height === 120, '画布 200x120');
  ok(JSON.stringify(ctxCalls) === '[["rotate",-0.3],["font","14px sans-serif"],["fillStyle","rgba(0,0,0,0.08)"],["fillText","alice",20,60]]', '倾斜 -0.3 弧度、浅色字画一遍');
  ok(appended.length === 1 && appended[0].style.cssText.includes('position:fixed') && appended[0].style.cssText.includes('pointer-events:none') && appended[0].style.cssText.includes('url(data:image/png;base64,WM) repeat'), '在最上层铺平铺背景，不挡点击');
  ok(obsList.length === 1 && obsList[0].target === document.body && obsList[0].opts.childList === true, '观察 body 的子节点变化');
  obsList[0].cb();
  ok(appended.length === 1, '水印还在：不重复建');
  present.delete(appended[0]);
  obsList[0].cb();
  ok(appended.length === 2 && obsList.length === 2, '水印被移除：回调里立刻重建并重新挂观察者');
});

await T('WEB-462（未改）图片裂图降级', async () => {
  const reports = [];
  const m = load('WEB-462', ['imgFallback'], { report: (o) => reports.push(o) });
  const img = { dataset: { origin: 'https://cdn.a.com/a.webp' }, src: 'https://cdn.a.com/a.webp' };
  m.imgFallback(img);
  ok(typeof img.onerror === 'function', '挂上 onerror 回调');
  await img.onerror();
  ok(img.dataset.step === '1' && img.src === 'https://cdn.b.com/a.webp' && reports[0].step === '0' && reports[0].broken === 'https://cdn.a.com/a.webp', '第一次失败：换备用域名，并上报原始 URL');
  await img.onerror();
  ok(img.dataset.step === '2' && img.src === '/static/placeholder.png' && reports[1].step === '1', '第二次失败：换占位图');
  await img.onerror();
  ok(img.dataset.step === '2' && img.src === '/static/placeholder.png' && reports[2].step === '2', '第三次失败：不再乱换，继续上报');
});

await T('WEB-464（未改）大文件分片上传：并发 3、跳过已传', async () => {
  const sent = []; const retryArgs = [];
  const file = { size: 12 * 1024 * 1024, name: 'v.mp4', slice(start, end) { return { start, end: Math.min(end, this.size) }; } };
  const m = load('WEB-464', ['uploadChunks'], {
    doneSet: new Set([1]),
    retry: async (fn, n) => { retryArgs.push(n); return fn(); },
    sendChunk: async (blob, idx) => { sent.push([idx, blob.start, blob.end]); },
  });
  await m.uploadChunks(file);
  ok(sent.map((s) => s[0]).join() === '0,2', '5MB 分片共 3 片：跳过已完成的第 1 片，传 0 与 2');
  ok(sent[0][1] === 0 && sent[0][2] === 5 * 1024 * 1024 && sent[1][1] === 10 * 1024 * 1024 && sent[1][2] === 12 * 1024 * 1024, '每片按 5MB 切，最后一片只到文件尾');
  ok(retryArgs.join() === '3,3', '每片走 retry（最多 3 次）');
});

await T('WEB-465 WebSocket 断连重连与心跳（修前 ws / retry / connect 都没定义，加载即 ReferenceError）', async () => {
  const instances = []; const intervalFns = []; const intervalMs = []; const cleared = []; const timeouts = []; const docH = {};
  class FakeWS { constructor(url) { this.url = url; this.sent = []; this.readyState = 0; instances.push(this); } send(m) { this.sent.push(m); } }
  const doc = { addEventListener: (ev, fn) => { docH[ev] = fn; }, visibilityState: 'visible' };
  load('WEB-465', [], {
    WebSocket: FakeWS,
    document: doc,
    setInterval: (fn, ms) => { intervalFns.push(fn); intervalMs.push(ms); return intervalFns.length; },
    clearInterval: (id) => cleared.push(id),
    setTimeout: (fn, ms) => { timeouts.push([fn, ms]); return timeouts.length; },
  });
  ok(instances.length === 1 && instances[0].url === 'wss://im.example.com/ws', '加载即建连');
  instances[0].onopen();
  ok(intervalMs.join() === '30000', '连接打开后每 30 秒发心跳');
  intervalFns[0]();
  ok(instances[0].sent.join() === '{"type":"PING"}', '心跳发 PING');
  instances[0].onclose();
  ok(cleared.join() === '1', '断线先清心跳定时器');
  ok(timeouts.length === 1 && timeouts[0][1] >= 1000 && timeouts[0][1] < 2000, '第一次重连：1 秒 + 0~1 秒抖动（指数退避第 0 次）');
  timeouts[0][0]();
  ok(instances.length === 2, '延迟到点重建连接');
  instances[1].onclose();
  ok(timeouts.length === 2 && timeouts[1][1] >= 2000 && timeouts[1][1] < 3000, '连续断线：退避翻倍到 2 秒基数');
  timeouts[1][0]();
  ok(instances.length === 3 && typeof docH.visibilitychange === 'function', 'visibilitychange 监听已挂');
  instances[2].readyState = 1;
  docH.visibilitychange();
  ok(instances.length === 3, '回前台但连接还活着：不重连');
  instances[2].readyState = 3;
  docH.visibilitychange();
  ok(instances.length === 4 && instances[3].readyState === 0, '回前台发现连接已断：立刻重建');
});

await T('WEB-521（未改）明水印平铺与样式注入', async () => {
  const headAppended = []; const classes = []; const ctxCalls = [];
  const ctx = {};
  Object.defineProperty(ctx, 'globalAlpha', { set(v) { ctxCalls.push(['globalAlpha', v]); } });
  Object.defineProperty(ctx, 'font', { set(v) { ctxCalls.push(['font', v]); } });
  ctx.fillText = (...a) => ctxCalls.push(['fillText', ...a]);
  const canvas = { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,WM2' };
  const styleEl = { textContent: '' };
  const document = { createElement: (tag) => (tag === 'canvas' ? canvas : styleEl), head: { appendChild: (el) => headAppended.push(el) }, body: { classList: { add: (c) => classes.push(c) }, style: {} } };
  const m = load('WEB-521', ['tiledWatermark'], { document });
  m.tiledWatermark('张三');
  ok(canvas.width === 240 && canvas.height === 160 && JSON.stringify(ctxCalls) === '[["globalAlpha",0.06],["font","16px sans-serif"],["fillText","张三",24,80]]', '240x160 画布、透明度 0.06、16px 字画一遍');
  ok(headAppended.length === 1 && headAppended[0] === styleEl && styleEl.textContent.includes('.wm{position:fixed;inset:0;pointer-events:none;z-index:9999') && styleEl.textContent.includes('background:url(data:image/png;base64,WM2) repeat'), '注入 .wm 样式：全屏固定、不挡点击、背景平铺');
  ok(classes.join() === 'wm', 'body 挂上 wm 类生效');
});

await T('WEB-522（未改）设备指纹信号采集', async () => {
  const glCalls = [];
  const gl = { getExtension: (n) => { glCalls.push(['ext', n]); return { UNMASKED_RENDERER_WEBGL: 37446 }; }, getParameter: (p) => { glCalls.push(['param', p]); return 'ANGLE (Apple, Apple M1)'; } };
  const document = { createElement: () => ({ getContext: (t) => (t === 'webgl' ? gl : null) }) };
  const m = load('WEB-522', ['collectSignals'], { document, navigator: { userAgent: 'UA-G' }, screen: { width: 1920, height: 1080 }, devicePixelRatio: 2 });
  const s = await m.collectSignals();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  ok(s.ua === 'UA-G' && s.screen === '1920x1080@2' && s.tz === tz, 'UA、屏幕 + DPR、时区');
  ok(s.gpu === 'ANGLE (Apple, Apple M1)' && glCalls.some((c) => c[0] === 'param' && c[1] === 37446), 'WebGL 渲染器字符串：先取 WEBGL_debug_renderer_info 扩展再传对应枚举');
  const m2 = load('WEB-522', ['collectSignals'], { document: { createElement: () => ({ getContext: () => null }) }, navigator: { userAgent: 'UA-G' }, screen: { width: 800, height: 600 }, devicePixelRatio: 1 });
  const s2 = await m2.collectSignals();
  ok(s2.gpu === undefined && s2.screen === '800x600@1', '没有 WebGL 时 gpu 为 undefined，其余信号照采');
});

await T('WEB-538（未改）HTTP/3 灰度：前端协议采样上报', async () => {
  const added = {}; const sent = [];
  load('WEB-538', [], { performance: { getEntriesByType: () => [{ nextHopProtocol: 'h3', responseStart: 250, startTime: 50 }] }, navigator: { sendBeacon: (u, b) => sent.push([u, b]) }, window: { __REGION__: 'sh' }, addEventListener: (ev, fn) => { added[ev] = fn; } });
  ok(typeof added.pagehide === 'function', 'pagehide 挂上采样上报');
  added.pagehide();
  ok(sent.length === 1 && sent[0][0] === '/api/mon/protocol', '离开页面时上报一次');
  const body = JSON.parse(sent[0][1]);
  ok(body.proto === 'h3' && body.ttfb === 200 && body.region === 'sh', '协议、TTFB、地域三维度');
  const added2 = {}; const sent2 = [];
  load('WEB-538', [], { performance: { getEntriesByType: () => [] }, navigator: { sendBeacon: (u, b) => sent2.push([u, b]) }, window: { __REGION__: 'sh' }, addEventListener: (ev, fn) => { added2[ev] = fn; } });
  added2.pagehide();
  ok(sent2.length === 0, '没有 navigation 条目：不上报');
});

await T('WEB-541（未改）QUIC 0-RTT 重放的业务层兜底', async () => {
  const fetched = []; const retried = []; let resp = { status: 200, json: async () => ({ paid: true }) };
  const m = load('WEB-541', ['pay'], { fetch: async (...a) => { fetched.push(a); return resp; }, crypto: { randomUUID: () => 'nonce-1' }, retryAfterHandshake: (id) => { retried.push(id); return 'RETRIED:' + id; } });
  const out = await m.pay('o-1');
  ok(JSON.stringify(out) === '{"paid":true}' && fetched.length === 1, '支付成功原样返回响应体');
  const [url, opts] = fetched[0];
  const body = JSON.parse(opts.body);
  ok(url === '/api/pay' && opts.method === 'POST' && opts.headers['x-nonce'] === 'nonce-1' && body.nonce === 'nonce-1', '请求头与请求体同时带 nonce（服务端去重）');
  ok(typeof opts.headers['x-ts'] === 'string' && Number(opts.headers['x-ts']) === body.ts && Math.abs(body.ts - Date.now()) < 5000, '时间戳头与 body 一致，供服务端做偏移校验');
  resp = { status: 425, json: async () => ({}) };
  const out2 = await m.pay('o-2');
  ok(out2 === 'RETRIED:o-2' && retried.join() === 'o-2', '425 Too Early：等 1-RTT 握手完成后重放');
});

await T('WEB-542（未改）QUIC 连接迁移监控', async () => {
  const fetchCalls = []; const beacons = []; let reject = false;
  const conn = { type: 'wifi', listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } };
  load('WEB-542', [], { navigator: { connection: conn }, performance: { now: () => 100 }, fetch: (u, o) => { fetchCalls.push([u, o]); return reject ? Promise.reject(new Error('x')) : Promise.resolve({}); }, beacon: (o) => beacons.push(o) });
  ok(typeof conn.listeners.change === 'function', '监听 connection 的 change');
  conn.type = '4g';
  conn.listeners.change();
  await flush(10);
  ok(fetchCalls.length === 1 && fetchCalls[0][0] === '/api/conn-probe' && fetchCalls[0][1].cache === 'no-store', '网络类型 wifi → 4g：探测业务长连接');
  ok(beacons.length === 1 && beacons[0].event === 'net-switch-survive' && beacons[0].ms === 0, '探测成功：上报存活与耗时');
  conn.listeners.change();
  await flush(10);
  ok(fetchCalls.length === 1, '类型没变（还是 4g）：不重复探测');
  reject = true; conn.type = '5g';
  conn.listeners.change();
  await flush(10);
  ok(beacons.length === 2 && beacons[1].event === 'net-switch-broken', '探测失败：上报 broken');
});

await T('WEB-544 QPACK 收益采样（修前 beacon 未定义，加载即 ReferenceError）', async () => {
  const sent = [];
  const entries = [
    { name: 'https://cdn.example.com/a.js', nextHopProtocol: 'h3', transferSize: 500 },
    { name: 'https://api.example.com/x', nextHopProtocol: 'h2', transferSize: 999 },
    { name: 'https://cdn.example.com/b.css', nextHopProtocol: 'h3', transferSize: 700 },
  ];
  load('WEB-544', [], { performance: { getEntriesByType: () => entries }, navigator: { sendBeacon: (u, b) => sent.push([u, b]) } });
  ok(sent.length === 1 && sent[0][0] === '/api/mon/qpack', '采样结果用 sendBeacon 上报');
  const body = JSON.parse(sent[0][1]);
  ok(body.proto === 'h3' && body.headerSizeSum === 1200, '只累加 h3 连接上的 transferSize（500 + 700，排除 h2 的 999）');
  const sent2 = [];
  load('WEB-544', [], { performance: { getEntriesByType: () => [{ name: '/x', nextHopProtocol: 'h2', transferSize: 999 }] }, navigator: { sendBeacon: (u, b) => sent2.push([u, b]) } });
  ok(sent2.length === 1 && JSON.parse(sent2[0][1]).headerSizeSum === 0, '没有 h3 资源：汇总为 0');
});

await T('WEB-564 QUIC 长连接保活（修前重连后 wt 没换新连接，心跳继续打向已断的旧对象）', async () => {
  const instances = []; const intervals = []; const cleared = []; let changeHandler = null; let reconnects = 0; let seq = 0;
  class FakeWT {
    constructor(url) {
      this.url = url; this.id = ++seq; this.writes = []; instances.push(this);
      this.ready = Promise.resolve();
      this.closed = new Promise((r) => { this._close = r; });
      this.datagrams = { writable: { getWriter: () => ({ write: (d) => { this.writes.push(d); return Promise.resolve(); } }) } };
    }
  }
  const m = load('WEB-564', ['startKeepAlive'], {
    WebTransport: FakeWT,
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; },
    clearInterval: (id) => cleared.push(id),
    navigator: { connection: { addEventListener: (ev, fn) => { changeHandler = fn; } } },
    reconnect0RTT: async () => { reconnects++; return new FakeWT('https://api.example.com/wt2'); },
    PING: 'PING',
  });
  await m.startKeepAlive();
  ok(instances.length === 1 && instances[0].url === 'https://api.example.com/wt' && intervals.length === 1 && intervals[0].ms === 25000, '连上后按 25 秒定时发心跳（按 NAT 超时压一半）');
  intervals[0].fn();
  ok(instances[0].writes.join() === 'PING', '心跳打在首条连接上');
  ok(typeof changeHandler === 'function', '监听网络切换');
  instances[0]._close();
  await flush(5);
  ok(cleared.includes(1), '连接关闭（closed Promise resolve）：清掉心跳并标记断开');
  await changeHandler();
  ok(reconnects === 1 && instances.length === 2 && intervals.length === 2, '网络切换发现已断：0-RTT 重建连接并重挂心跳');
  intervals[1].fn();
  ok(instances[1].writes.join() === 'PING' && instances[0].writes.length === 1, '新心跳打在新连接上，不再写旧连接');
  await changeHandler();
  ok(reconnects === 1 && intervals.length === 3, '连接还活着时网络切换：不重建，只重挂定时器');
  intervals[2].fn();
  ok(instances[1].writes.length === 2, '心跳继续走当前连接');
});

await T('WEB-584（未改）Service Worker 透传 Response', async () => {
  let handler = null; let responded = null; const fetched = [];
  load('WEB-584', [], { self: { addEventListener: (ev, fn) => { if (ev === 'fetch') handler = fn; } }, fetch: async (req) => { fetched.push(req); return { ok: true, passthrough: req }; } });
  ok(typeof handler === 'function', '注册 fetch 监听');
  const req = { url: 'https://app.example.com/api/data' };
  handler({ request: req, respondWith: (p) => { responded = p; } });
  const res = await responded;
  ok(fetched.length === 1 && fetched[0] === req && res.passthrough === req, 'respondWith 直接返回 fetch 的 Promise，不 await res.text() 再 new Response（少两次拷贝）');
});

H.done(15);
process.exit(0);
})();
