// g165 行为断言 B 段：WEB-224 ~ WEB-429（15 张：8 张改动 WEB-224、234、245、255、261、279、284、429 + 7 张未改的冒烟）
// WEB 卡用替身真调用一遍（浏览器全局、express、dns、fetch、定时器都换成可观测的替身，不联网）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g165b.js
const H = require('../lib/hooks.js');
const { ok, T, load, loadTLA } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };

(async () => {
await T('WEB-224 PKCE 授权跳转（修前 state 没写进 sessionStorage，回调页拿不到对照值）', async () => {
  const store = {}; let shaArg = null; let uuidCalls = 0;
  const sessionStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => (k in store ? store[k] : null) };
  const crypto = { getRandomValues: (arr) => { arr.fill(1); return arr; }, randomUUID: () => { uuidCalls++; return 'st-uuid'; } };
  const location = { href: '' };
  const m = load('WEB-224', ['login'], {
    crypto, sessionStorage, location, origin: 'https://app.example.com',
    sha256: async (v) => { shaArg = v; return new Uint8Array([0, 1, 2, 3]); },
    base64url: (x) => (x.length === 32 && x[0] === 1 ? 'VERIFIER' : 'CHALLENGE'),
  });
  await m.login();
  ok(store.pkce_verifier === 'VERIFIER' && shaArg === 'VERIFIER', 'verifier 随机生成并存 sessionStorage，挑战值由它哈希而来');
  ok(store.oauth_state === 'st-uuid' && uuidCalls === 1, 'state 生成后写进 sessionStorage，回调页才能比对');
  const u = new URL(location.href);
  ok(u.origin + u.pathname === 'https://auth.example.com/authorize', '拼出授权页 URL 并跳转');
  ok(u.searchParams.get('response_type') === 'code' && u.searchParams.get('client_id') === 'spa' && u.searchParams.get('redirect_uri') === 'https://app.example.com/cb', 'response_type=code、client_id、redirect_uri');
  ok(u.searchParams.get('state') === store.oauth_state, 'URL 里的 state 与 sessionStorage 存的是同一个值');
  ok(u.searchParams.get('code_challenge') === 'CHALLENGE' && u.searchParams.get('code_challenge_method') === 'S256' && u.searchParams.get('scope') === 'profile', '带上 S256 的 code_challenge 与 scope');
});

await T('WEB-234 SSRF 防护（修前 fetch(u.hostname, { resolvedIP })：没协议、resolvedIP 不是 fetch 选项，等于没用解析后的 IP）', async () => {
  const lookups = []; const fetched = []; let addrMap = {};
  const dnsMod = { promises: { lookup: async (h) => { lookups.push(h); return { address: addrMap[h] || '93.184.216.34' }; } } };
  const m = load('WEB-234', ['safeFetchUrl'], {
    require: (n) => (n === 'dns' ? dnsMod : ext(n)),
    isPrivateIP: (ip) => ip.startsWith('10.') || ip.startsWith('127.') || ip.startsWith('169.254.'),
    fetch: async (u, o) => { fetched.push([u, o]); return 'RESP'; },
  });
  ok((await H.throws(() => m.safeFetchUrl('file:///etc/passwd'))) === 'bad protocol' && lookups.length === 0, '非 http/https 协议直接拒，连 DNS 都不查');
  addrMap = { 'intranet.local': '10.0.0.5' };
  ok((await H.throws(() => m.safeFetchUrl('http://intranet.local/secret'))) === '内网地址拒绝' && fetched.length === 0, '解析到内网 IP：拒绝出网');
  const r = await m.safeFetchUrl('https://api.example.com:8443/v1/x?y=1');
  ok(r === 'RESP' && fetched.length === 1 && fetched[0][0] === 'https://93.184.216.34:8443/v1/x?y=1', '用解析后的 IP 拼出请求 URL（协议 + IP + 端口 + path）');
  ok(JSON.stringify(fetched[0][1]) === '{"headers":{"Host":"api.example.com:8443"},"redirect":"manual"}', 'Host 头仍是原域名；不自动跟随 30x（每跳重校验）');
  await m.safeFetchUrl('http://api.example.com/a');
  ok(fetched[1][0] === 'http://93.184.216.34/a' && fetched[1][1].headers.Host === 'api.example.com', '默认端口不拼端口；Host 不带端口');
  ok(lookups.join() === 'intranet.local,api.example.com,api.example.com' && !fetched.some(([u]) => String(u).includes('api.example.com')), '除 Host 头外，请求 URL 里不再出现域名（防 rebinding）');
});

await T('WEB-245 ETag 手动生成（修前整段没有 express/app，加载即 ReferenceError）', async () => {
  const routes = {}; const app = { get: (p, h) => { routes[p] = h; } };
  const data = { id: 1, name: 'x' };
  const crypto = require('crypto');
  const expected = '"' + crypto.createHash('md5').update(JSON.stringify(data)).digest('hex') + '"';
  load('WEB-245', [], { require: (n) => (n === 'express' ? () => app : n === 'crypto' ? crypto : ext(n)), data });
  ok(typeof routes['/data.json'] === 'function', '在 app 上注册了 /data.json');
  const mkRes = () => ({ setCalls: [], status: null, body: undefined, set(k, v) { this.setCalls.push([k, v]); return this; }, sendStatus(c) { this.status = c; return this; }, json(d) { this.body = d; return this; } });
  const r1 = mkRes();
  routes['/data.json']({ headers: {} }, r1);
  ok(r1.setCalls.length === 1 && r1.setCalls[0][0] === 'ETag' && r1.setCalls[0][1] === expected, '按响应体的 md5 生成带引号的强 ETag');
  ok(r1.body === data && r1.status === null, '首次请求返回完整响应体');
  const r2 = mkRes();
  routes['/data.json']({ headers: { 'if-none-match': expected } }, r2);
  ok(r2.status === 304 && r2.setCalls.length === 1 && r2.body === undefined, 'If-None-Match 命中：304 不带响应体');
  const r3 = mkRes();
  routes['/data.json']({ headers: { 'if-none-match': '"other"' } }, r3);
  ok(r3.status === null && r3.body === data, 'ETag 不匹配：正常返回内容');
});

await T('WEB-255 白屏检测（修前用 LCP 的 renderTime：跨域图片没配 TAO 时它是 0，检测直接 return 不上报）', async () => {
  const obs = []; const timers = []; const sent = []; let root = { children: [] };
  class PO { constructor(cb) { this.cb = cb; obs.push(this); } observe(o) { this.opts = o; } }
  load('WEB-255', [], {
    PerformanceObserver: PO,
    setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; },
    document: { querySelector: (sel) => (sel === '#app' ? root : null) },
    navigator: { sendBeacon: (u, b) => sent.push([u, b]), userAgent: 'UA-test' },
    location: { href: 'https://app.example.com/page' },
  });
  ok(obs.length === 1 && obs[0].opts.type === 'largest-contentful-paint' && obs[0].opts.buffered === true, '订阅 LCP 且带 buffered');
  obs[0].cb({ getEntries: () => [{ startTime: 6000, renderTime: 0 }] });
  ok(timers.length === 1 && timers[0][1] === 3000, 'LCP 有一个条目：3 秒后才检查（renderTime 为 0 也不跳过）');
  timers[0][0]();
  ok(sent.length === 1 && sent[0][0] === '/report/blank', '挂载点没子节点 → 判定白屏并上报');
  const body = JSON.parse(sent[0][1]);
  ok(body.blank === true && body.lcp === 6000 && body.ua === 'UA-test' && body.url === 'https://app.example.com/page' && typeof body.ts === 'number', '上报内容带 url、blank、lcp（startTime）、ua、ts');
  root = { children: [1] };
  obs[0].cb({ getEntries: () => [{ startTime: 1000 }] });
  timers[timers.length - 1][0]();
  ok(sent.length === 1, '页面有内容且 LCP 不慢：不上报');
  obs[0].cb({ getEntries: () => [{ startTime: 5001 }] });
  timers[timers.length - 1][0]();
  ok(sent.length === 2 && JSON.parse(sent[1][1]).blank === false && JSON.parse(sent[1][1]).lcp === 5001, '有内容但 LCP 超过 5 秒：仍按慢加载上报');
});

await T('WEB-261 无痕埋点（修前 flush / queue 都没定义，加载即 ReferenceError）', async () => {
  const docL = []; const winL = []; const sent = []; const cssCalls = [];
  load('WEB-261', [], {
    document: { addEventListener: (ev, fn, cap3) => docL.push({ ev, fn, cap3 }) },
    addEventListener: (ev, fn) => winL.push({ ev, fn }),
    navigator: { sendBeacon: (u, b) => sent.push([u, b]) },
    cssPath: (el) => { cssCalls.push(el); return 'div>' + el.tag; },
  });
  ok(docL.length === 1 && docL[0].ev === 'click' && docL[0].cap3 === true, 'click 用捕获阶段监听');
  ok(winL.length === 1 && winL[0].ev === 'pagehide' && typeof winL[0].fn === 'function', 'pagehide 挂上 flush');
  docL[0].fn({ target: { closest: () => null, tag: 'p' } });
  docL[0].fn({ target: { closest: () => ({ dataset: { track: 'buy' } }) } });
  ok(cssCalls.length === 1, '没有 data-track：用 cssPath 兜底');
  winL[0].fn();
  ok(sent.length === 1 && sent[0][0] === '/collect', '离开页面时一次性用 sendBeacon 上报');
  const body = JSON.parse(sent[0][1]);
  ok(body.length === 2 && body[0].type === 'click' && body[0].path === 'div>p' && body[1].path === 'buy' && typeof body[0].ts === 'number', '队列里两条点击事件：cssPath 与 data-track 各一条');
  winL[0].fn();
  ok(sent.length === 1, '队列清空后再 flush 不重复上报');
});

await T('WEB-265（未改）WebSocket 鉴权与重连', async () => {
  const insts = []; const timers = []; let refreshed = 0; let backoffArg = null;
  class FakeWS { constructor(u) { this.url = u; this.sent = []; insts.push(this); } send(m) { this.sent.push(m); } }
  const m = load('WEB-265', ['connect'], {
    WebSocket: FakeWS, store: { token: 'tok2' }, backoff: () => 1234,
    refreshToken: async () => { refreshed++; }, setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; },
  });
  m.connect('tok1');
  ok(insts.length === 1 && insts[0].url === 'wss://im.example.com/ws' && typeof insts[0].onclose === 'function', 'connect 建立 WS 并挂 onclose');
  await insts[0].onclose({ code: 4401 });
  ok(refreshed === 1 && insts.length === 2, '4401（token 失效）：先刷新 token 再重连');
  await insts[1].onclose({ code: 1006 });
  ok(timers.length === 1 && timers[0][1] === 1234 && refreshed === 1, '其它关闭码：走 backoff 延迟重连');
  timers[0][0]();
  ok(insts.length === 3, '延迟到点后重新建立连接');
});

await T('WEB-270 登录密码前端加密（顶层 await + fetch，实跑器记 EXT）', async () => {
  const fetched = []; let keyArg = null; let encArgs = null;
  const fetchStub = async (u, o) => { fetched.push([u, o]); return { json: async () => ({ pubKey: 'PUB-KEY' }) }; };
  await loadTLA('WEB-270', {
    fetch: fetchStub,
    importRsaKey: async (k) => { keyArg = k; return 'KEYOBJ'; },
    crypto: { subtle: { encrypt: async (alg, key, data) => { encArgs = [alg, key, data]; return new Uint8Array([1, 2, 250]).buffer; } } },
    user: 'alice', password: 'pw',
  });
  ok(fetched[0][0] === '/auth/pubkey' && fetched[0][1] === undefined, '先向服务端取一次性 RSA 公钥');
  ok(keyArg === 'PUB-KEY' && JSON.stringify(encArgs[0]) === '{"name":"RSA-OAEP"}' && encArgs[1] === 'KEYOBJ', '用 RSA-OAEP 与公钥加密');
  ok(new TextDecoder().decode(encArgs[2]) === 'pw', '加密的是密码原文的 UTF-8 字节');
  ok(fetched.length === 2 && fetched[1][0] === '/auth/login' && fetched[1][1].method === 'POST', '密文随登录请求发出');
  const body = JSON.parse(fetched[1][1].body);
  ok(body.user === 'alice' && body.password === Buffer.from([1, 2, 250]).toString('base64'), '密文转 base64 放进请求体，不发明文');
});

await T('WEB-275（未改）multipart 分片并行上传', async () => {
  const calls = [];
  const file = new Blob([new Uint8Array(9 * 1024 * 1024)]);
  Object.defineProperty(file, 'name', { value: 'big.bin' });
  const m = load('WEB-275', ['uploadChunked'], { fetch: async (u, o) => { calls.push([u, o]); return { ok: true }; } });
  await m.uploadChunked(file);
  ok(calls.length === 4 && calls[3][0] === '/upload/merge' && JSON.parse(calls[3][1].body).name === 'big.bin' && JSON.parse(calls[3][1].body).total === 3, '9MB 按 4MB 切片：3 片 + 一次 merge');
  const chunks = calls.slice(0, 3);
  ok(chunks.every(([u, o]) => u === '/upload/chunk' && o.method === 'POST' && o.body instanceof FormData), '每片一个 FormData POST，不手动设 Content-Type');
  const idxs = chunks.map(([, o]) => o.body.get('index')).join();
  ok(idxs === '0,1,2', '每片带 index 字段');
  const f0 = chunks[0][1].body.get('file'); const f1 = chunks[1][1].body.get('file'); const f2 = chunks[2][1].body.get('file');
  ok(f0.name === 'big.bin.part0' && f0.size === 4 * 1024 * 1024 && f1.size === 4 * 1024 * 1024 && f2.size === 1 * 1024 * 1024, '文件名带 part 后缀，最后一片只带剩余字节');
});

await T('WEB-279 BFF 聚合接口（修前整段没有 express/app，加载即 ReferenceError）', async () => {
  const routes = {}; const app = { get: (p, h) => { routes[p] = h; } }; const rpcCalls = [];
  const rpcData = { 'product-service': { title: 'T恤', image: '/i.png' }, 'price-service': { value: 99 }, 'stock-service': { ok: true } };
  load('WEB-279', [], { require: (n) => (n === 'express' ? () => app : ext(n)), rpc: async (svc, method, id) => { rpcCalls.push([svc, method, id]); return rpcData[svc]; } });
  ok(typeof routes['/api/product-page/:id'] === 'function', '注册了聚合路由');
  let body; const res = { json: (d) => { body = d; return res; } };
  await routes['/api/product-page/:id']({ params: { id: 'p1' } }, res);
  ok(rpcCalls.length === 3 && rpcCalls.every((c) => c[2] === 'p1') && rpcCalls.map((c) => c[0]).sort().join() === 'price-service,product-service,stock-service', '并发调用三个下游，原样透传商品 id');
  ok(JSON.stringify(body) === '{"title":"T恤","image":"/i.png","price":99,"inStock":true}', '裁剪拼装成页面要的形状一次返回');
});

await T('WEB-284 QUIC 流独立交付（修前交付指针按当前到达块的 data.length 推进，长块补上空格后偏移算错）', async () => {
  const c = cap();
  const m = load('WEB-284', ['quicStream'], { console: c });
  ok(flat(c.logs) === '流级独立 = QUIC 解决队头阻塞的核心', '加载时打印主题');
  c.logs.length = 0;
  const s1 = m.quicStream(1);
  s1.onChunk(8, 'ijklm');      // 长度 5 的块先到：不能交付
  s1.onChunk(0, 'abcd');       // 长度 4 的块到了：交付到 4
  s1.onChunk(4, 'efgh');       // 4 到了：4+4=8 已在，再按 8 那块的 5 字节到 13
  s1.onChunk(0, 'abcd');       // 重复到达的老块不影响已交付位置
  ok(flat(c.logs) === 'stream 1 可交付到字节 0|stream 1 可交付到字节 4|stream 1 可交付到字节 13|stream 1 可交付到字节 13', '乱序到达按各自长度接续：0 → 4 → 13，重复块不再前进');
  c.logs.length = 0;
  const s2 = m.quicStream(2);
  s2.onChunk(0, 'xy');
  s1.onChunk(13, 'zzz');
  ok(flat(c.logs) === 'stream 2 可交付到字节 2|stream 1 可交付到字节 16', '每条流各算各的交付指针，互不阻塞');
});

await T('WEB-285（未改）QUIC 可插拔拥塞控制', async () => {
  const c = cap();
  const m = load('WEB-285', ['ccs'], { console: c });
  ok(flat(c.logs) === 'BBR 丢包不降窗，按带宽时积控窗: 8000', 'BBR onAck：btlBw 取大（100），cwnd = 100 * 40 * 2 = 8000');
  const s = { cwnd: 100 };
  m.ccs.CUBIC.onLoss(s);
  ok(s.cwnd === 70, 'CUBIC 丢包降窗 0.7 倍');
  const b = { btlBw: 10, rateSample: 50, rtt: 20, cwnd: 0 };
  m.ccs.BBR.onAck(b);
  ok(b.btlBw === 50 && b.cwnd === 2000, 'BBR 用新的瓶颈带宽样本更新窗口');
});

await T('WEB-288（未改）QUIC 连接迁移', async () => {
  const c = cap();
  const m = load('WEB-288', ['onNetworkChange', 'quicConn'], { console: c });
  ok(flat(c.logs) === '连接保持，仅验证新路径: ab12cd34 10.0.0.8' && m.quicConn.path.ip === '10.0.0.8' && m.quicConn.pendingPathChallenge === true, '换 IP 只更新路径并发起 PATH_CHALLENGE，CID 不变');
  const conn = { cid: 'c1', path: { ip: '1.1.1.1' } };
  m.onNetworkChange(conn, '2.2.2.2');
  ok(conn.cid === 'c1' && conn.path.ip === '2.2.2.2' && conn.pendingPathChallenge === true, 'onNetworkChange 改路径不改连接标识');
});

await T('WEB-319（未改）JWT 三段与 alg 白名单', async () => {
  const c = cap();
  const m = load('WEB-319', ['decodeJWT', 'atobURL'], { console: c });
  ok(flat(c.logs) === '{"sub":"1"}', '三段解出 payload，前两段只是 base64url 编码');
  ok(JSON.stringify(m.atobURL('eyJzdWIiOiIxIn0')) === '{"sub":"1"}', 'atobURL 解码后 JSON.parse');
  const tok = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc';
  ok(JSON.stringify(m.decodeJWT(tok)) === '{"sub":"1"}', 'HS256 在允许列表里：返回 payload');
  const h = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
  const p = Buffer.from(JSON.stringify({ sub: 'evil' })).toString('base64url');
  ok((await H.throws(() => m.decodeJWT(`${h}.${p}.x`))) === 'alg 不在白名单', 'alg: none 被拒');
  const h2 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  ok(JSON.stringify(m.decodeJWT(`${h2}.${p}.x`)) === '{"sub":"evil"}', '注意：只做解码与 alg 校验，验签在服务端');
});

await T('WEB-361（未改）XSS payload 变形绕过黑名单', async () => {
  const c = cap();
  const m = load('WEB-361', ['payloads', 'badFilter'], { console: c });
  ok(flat(c.logs) === '4 个绕过黑名单', '5 个 payload 里只有一个带 script 关键字');
  ok(m.payloads.length === 5 && m.badFilter('<script>alert(1)</script>') === true && m.badFilter('<ScRiPt>alert(1)</sCrIpT>') === true, '大小写混写照样命中 /<script/i');
  const bypass = m.payloads.filter((p) => !m.badFilter(p));
  ok(bypass.length === 4 && bypass.some((p) => p.includes('onerror=')) && bypass.some((p) => p.includes('onload=')) && bypass.some((p) => p.includes('javascript:')) && bypass.some((p) => p.includes('srcdoc')), '绕过样本覆盖事件属性、svg、javascript: 伪协议、srcdoc 实体编码');
});

await T('WEB-429 OAuth2 授权码流程（修前 CLIENT_ID 未定义加载即崩；发起与回调校验混在同一顶层流程，发起点执行必抛 state 校验失败）', async () => {
  const store = {}; const location = { origin: 'https://app.example.com', search: '?code=abc&state=st-1', href: '' };
  const sessionStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => (k in store ? store[k] : null) };
  const m = load('WEB-429', ['verifyCallbackState'], { crypto: { randomUUID: () => 'st-1' }, sessionStorage, location });
  ok(store.oauth_state === 'st-1', '发起前把 state 存进 sessionStorage');
  const u = location.href;
  ok(u instanceof URL && u.searchParams.get('client_id') === 'your-client-id' && u.searchParams.get('response_type') === 'code', '授权 URL 带上 client_id 与 response_type=code');
  ok(u.searchParams.get('state') === 'st-1' && u.searchParams.get('redirect_uri') === 'https://app.example.com/callback' && u.searchParams.get('scope') === 'profile order', 'state / redirect_uri / scope 都对，跳转地址已写好');
  ok(m.verifyCallbackState() === undefined, '回调页 state 与 sessionStorage 一致：校验通过');
  location.search = '?code=abc&state=forged';
  ok((await H.throws(() => m.verifyCallbackState())) === 'state 校验失败，疑似 CSRF', 'state 不一致：抛错拒绝');
  location.search = '?code=abc';
  ok((await H.throws(() => m.verifyCallbackState())) === 'state 校验失败，疑似 CSRF', '缺 state：同样拒绝');
});

H.done(15);
process.exit(0);
})();
