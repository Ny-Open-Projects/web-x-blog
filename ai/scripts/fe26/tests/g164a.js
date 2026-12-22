// g164 行为断言 A 段：TS-194 ~ WEB-034（15 张：5 张改动 TS-194、195、196、WEB-010、020 + 10 张未改的冒烟；WEB-010 与 WEB-020 各拆两段，共 17 段）
// TS 卡三道检查：真编译器类型检查 + 注释里的类型结果探针 + esbuild 去类型后跑运行时；WEB 卡用替身真调用一遍
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g164a.js
process.env.FE26WD = process.env.FE26WD || '280000';   // 每条类型检查都要起一次编译，放宽看门狗
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { probe, errs, eq, count, TC } = require('../lib/tsassert.js');
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const clean = (id) => TC.diags(id).length === 0;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 40) => { await new Promise((r) => realSetTimeout(r, ms)); };

(async () => {
await T('TS-194 类型安全的 i18n（修前顶层调用只有类型声明的 t，加载即 ReferenceError）', async () => {
  const c = cap();
  const m = load('TS-194', ['render'], { console: c });
  ok(clean('TS-194') && typeof m.render === 'function' && c.logs.length === 0, '编译零报错；调用包在函数里，加载时不执行');
  ok(eq('TS-194', 'MessageKey', '"nav.home" | "nav.about" | "greet"'), '点分 key 联合');
  ok(eq('TS-194', 'MessageParams<"greet">', '"name" | "count"') && eq('TS-194', 'MessageParams<"nav.home">', 'never'), '从模板里提取占位符；没有占位符的 key 是 never');
  ok(errs('TS-194', ['t("greet");', 't("greet", { name: "a" });', 't("nav.hom");', 't("greet", { name: "a", count: 3, extra: 1 });', 't("nav.home", { name: "a" });']).length === 0, '缺参数、缺 count、错 key、多出的参数名、不该带参数：都报错');
  ok(count('TS-194', 'const a: string = t("nav.home");\nconst b: string = t("greet", { name: "a", count: 1 });', 0), '合法调用返回 string');
});

await T('TS-195 curry 含占位符（修前 Curry 把补齐后的槽位表交给 Done：没传的位置是原参数类型，被当成已填，c1("a") 一步就是 string，三行示例全部编译报错；顶层调用还加载即崩）', async () => {
  const c = cap();
  const m = load('TS-195', ['usage', 'fn'], { console: c });
  ok(clean('TS-195') && typeof m.usage === 'function' && m.fn('a', 1, true) === 'a1true', '编译零报错（修前 3 条 This expression is not callable）；调用包在 usage 里，加载不崩');
  ok(eq('TS-195', 'Step1', '[typeof __, 2, typeof __]') && eq('TS-195', 'Step2', '["a", 2, true]'), '逐位合并：占位符跳过这一位不填值，后面的调用把空位补上');
  ok(eq('TS-195', 'Fill<[1, typeof __, 3], [typeof __, 9]>', '[1, typeof __, 3]') && eq('TS-195', 'Fill<[typeof __], [1, 2]>', '[1]'), '已填的位置不会被覆盖；多出来的实参丢弃');
  const USE = ['declare const k: Curry<[string, number, boolean], string>;',
    'const k1 = k("a"); const k2 = k1(2); const k3 = k2(true);',
    'const p1 = k(__, 2); const p2 = p1("a", true);',
    'const m1 = k("a", __, true); const m2 = m1(2);',
    'const all = k("a", 2, true); const short = k("a");'].join('\n') + '\n';
  const is = (expr, want) => count('TS-195', USE + TC.expect([[expr, want]]), 0);
  ok(is('typeof k3', 'string') && is('typeof p2', 'string') && is('typeof m2', 'string') && is('typeof all', 'string'), '三行示例与一次传齐：填满之后都是 string');
  ok(count('TS-195', USE + 'k1(1);\nk2(1);\nshort(1, 2, 3);\n', 0) && count('TS-195', USE + 'const premature: number = k2;\nk3(1);', 2), '没填满之前是函数（修前 k2 已经是 string），填满之后不能再调');
});

await T('TS-196 类型安全的 ORM select（修前 select<T, K> 有两个类型参数却只显式给了一个：编译报 Expected 2 type arguments, but got 1；顶层调用还加载即崩）', async () => {
  const c = cap();
  const m = load('TS-196', ['demo'], { console: c });
  ok(clean('TS-196') && typeof m.demo === 'function', '编译零报错；调用包在函数里，加载不崩');
  ok(eq('TS-196', 'Row', '{ id: number; name: string }') && eq('TS-196', 'SelectedRow<UserTable, ["email"]>', '{ email: string }') && eq('TS-196', 'SelectedRow<UserTable, []>', '{}'), '选了哪些列，行类型就只有哪些列；空选集是空对象');
  ok(count('TS-196', 'function q() {\n  const rows = select<UserTable>("user")(["id", "name"]);\n  rows[0].email;\n}', 1) && count('TS-196', 'function q2() {\n  select<UserTable>("user")(["id", "nope"]);\n}', 1), '没选的列、拼错的字段名：都报错');
});

await T('TS-197（未改，冒烟）union 去重', async () => {
  ok(clean('TS-197'), '编译零报错');
  ok(eq('TS-197', 'D1', '"a" | "b" | 1') && eq('TS-197', 'D2', 'boolean'), '注释里的两个结果都对');
  ok(eq('TS-197', 'UnionToTuple<"a" | "b">', '["a", "b"]') && eq('TS-197', 'Unique<[1, 2, 1, 3, 2]>', '[1, 2, 3]'), '联合转元组、元组去重');
  ok(eq('TS-197', 'Has<[1, boolean], false>', 'false') && eq('TS-197', 'Has<[boolean], false>', 'false'), '判等是严格的类型相等：boolean 不等于它的半个成员');
});

await T('WEB-010（未改的部分照跑）幂等键防重复提交：safeGet', async () => {
  let n = 0;
  const good = () => ({ ok: true, status: 200, json: async () => 'data' });
  const m = load('WEB-010', ['safeGet'], { fetch: async () => { if (++n < 3) throw new Error('net'); return good(); } });
  ok((await m.safeGet('/x')) === 'data' && n === 3, 'GET 网络错误后直接重试，第三次成功');
  n = 0;
  const m2 = load('WEB-010', ['safeGet'], { fetch: async () => { n++; return { ok: false, status: 500, json: async () => 'x' }; } });
  ok((await m2.safeGet('/x').then(() => 'no', (e) => e.message)) === 'get failed after retries' && n === 3, '连续非 2xx：重试三次后抛错');
});

await T('WEB-010 幂等键（修前每次调用都重新 crypto.randomUUID()：同一笔订单网络重试时 key 变了，服务端去不了重）', async () => {
  const calls = [];
  const m = load('WEB-010', ['createOrder'], { fetch: async (url, init) => { calls.push({ url, method: init.method, headers: init.headers, body: init.body }); return { ok: true, status: 200, json: async () => ({ id: 1 }) }; } });
  const order = { sku: 'x', n: 1 };
  ok((await m.createOrder(order)).id === 1, '下单成功返回响应体');
  await m.createOrder(order); await m.createOrder({ sku: 'y' });
  const keys = calls.map((x) => x.headers['Idempotency-Key']);
  ok(calls.length === 3 && keys[0] === keys[1] && keys[2] !== keys[0], '同一笔订单重试复用同一个幂等键，不同订单各用各的');
  ok(calls.every((x) => x.url === '/api/orders' && x.method === 'POST' && x.headers['Content-Type'] === 'application/json') && calls[0].body === JSON.stringify(order), 'POST + JSON，body 是订单');
  ok(order.idempotencyKey === keys[0] && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(keys[0]), '键存在订单对象上，是 UUID');
});

await T('WEB-011（未改，冒烟）RSA 封装对称密钥 + AES-GCM', async () => {
  const c = cap();
  load('WEB-011', [], { console: c, require });
  ok(flat(c.logs) === 'hello https', '公钥封装的会话密钥只有私钥能解开，解出明文');
  ok(H.block('WEB-011').code.includes("createCipheriv('aes-256-gcm'") && H.block('WEB-011').code.includes('decipher.setAuthTag(tag)'), 'AES-GCM 带认证标签');
});

await T('WEB-016（未改；要连外网，实跑器记 PERM）SSL Pinning', async () => {
  const run = (fp) => {
    const c = cap(); let opts; let cb; const st = { destroyed: false, ended: false };
    const socket = { getPeerCertificate: () => ({ fingerprint256: fp }), destroy: () => { st.destroyed = true; }, end: () => { st.ended = true; } };
    load('WEB-016', [], { console: c, require: (n) => (n === 'tls' ? { connect: (o, fn) => { opts = o; cb = fn; return socket; } } : ext(n)) });
    cb();
    return { c, opts, st };
  };
  const a = run('AA:BB:CC:DD:...');
  ok(a.opts.host === 'api.example.com' && a.opts.servername === 'api.example.com' && a.opts.port === 443 && flat(a.c.logs) === 'server identity verified' && a.st.ended && !a.st.destroyed, '指纹对得上：验证通过，正常结束');
  const b = run('11:22:33:44:55');
  ok(b.st.destroyed && !b.st.ended && flat(b.c.logs) === 'certificate pinning failed, possible MITM', '指纹不符：直接断开');
});

await T('WEB-017（未改；express 是外部依赖）301 / 302 / 307 / 308', async () => {
  const routes = []; const redirects = []; let port;
  const app = { get: (p, h) => routes.push(['GET', p, h]), post: (p, h) => routes.push(['POST', p, h]), listen: (p) => { port = p; } };
  load('WEB-017', [], { require: (n) => (n === 'express' ? () => app : ext(n)) });
  routes[0][2]({}, { redirect: (s, l) => redirects.push([s, l]) });
  routes[1][2]({}, { redirect: (s, l) => redirects.push([s, l]) });
  routes[2][2]({ params: { id: '7' } }, { redirect: (s, l) => redirects.push([s, l]) });
  ok(JSON.stringify(redirects) === '[[308,"/v2/orders"],[307,"/dashboard"],[301,"/articles/7"]]', '接口迁移 308、登录回跳 307、旧地址 301，路径参数带过去');
  ok(routes.map((r) => r.slice(0, 2).join(' ')).join() === 'POST /v1/orders,POST /login,GET /old-article/:id' && port === 3000, '三条路由、监听 3000');
});

await T('WEB-018（未改；要监听端口，实跑器记 PERM）协商缓存 304', async () => {
  let handler; let port;
  const http = { createServer: (h) => { handler = h; return { listen: (p) => { port = p; } }; } };
  load('WEB-018', [], { require: (n) => (n === 'http' ? http : n === 'crypto' ? require('crypto') : ext(n)) });
  const mk = () => { const r = { code: 200, headers: {}, body: undefined, setHeader(k, v) { r.headers[k] = v; }, writeHead(code, h) { r.code = code; Object.assign(r.headers, h || {}); }, end(b) { r.body = b; } }; return r; };
  const want = require('crypto').createHash('sha256').update(JSON.stringify({ version: 42 })).digest('hex').slice(0, 16);
  const r1 = mk(); handler({ headers: {} }, r1);
  ok(r1.code === 200 && r1.headers.ETag === want && r1.headers['Content-Type'] === 'application/json' && r1.headers['Cache-Control'] === 'no-cache' && r1.body === '{"version":42}' && port === 3001, '第一次：200，带 ETag（正文的 sha256 前 16 位）与 no-cache');
  const r2 = mk(); handler({ headers: { 'if-none-match': want } }, r2);
  ok(r2.code === 304 && r2.body === undefined && r2.headers['Cache-Control'] === 'no-cache', 'If-None-Match 命中：304 且没有响应体');
  const r3 = mk(); handler({ headers: { 'if-none-match': '"stale"' } }, r3);
  ok(r3.code === 200 && r3.body === '{"version":42}', 'ETag 不符：重新给 200 与正文');
});

await T('WEB-020（未改的部分照跑）4xx 统一拦截', async () => {
  const run = async (seq, extra = {}, options = { method: 'GET' }) => {
    const delays = []; const seen = []; const loc = { href: '' };
    const fetch = async (url, init) => {
      seen.push([url, (init && init.method) || 'GET']);
      if (url === '/api/auth/refresh') return { ok: extra.refreshOk !== false, status: extra.refreshOk === false ? 401 : 200, headers: { get: () => null }, json: async () => ({}) };
      const s = seq.length > 1 ? seq.shift() : seq[0];
      const h = {}; for (const [hk, hv] of Object.entries(s.headers || {})) h[hk.toLowerCase()] = hv;
      return { ok: s.status === 200, status: s.status, headers: { get: (k) => h[k.toLowerCase()] || null }, json: async () => url + ':ok' };
    };
    const m = load('WEB-020', ['request'], { fetch, setTimeout: (fn, ms) => { delays.push(ms); fn(); }, location: loc });
    let out; try { out = await m.request('/x', options); } catch (e) { out = 'reject ' + e.message; }
    return { out, delays, seen, loc };
  };
  const r1 = await run([{ status: 429, headers: { 'Retry-After': '120' } }, { status: 200 }]);
  ok(r1.out === '/x:ok' && r1.delays.join() === '120000' && r1.seen.length === 2, '429 + Retry-After: 120：等 120 秒再重发');
  const r3 = await run([{ status: 429 }, { status: 200 }]);
  ok(r3.delays.join() === '2000', '429 没带 Retry-After：按 2 秒退避');
  ok((await run([{ status: 403 }])).out === 'reject 没有权限执行此操作' && (await run([{ status: 500 }])).out === 'reject HTTP 500', '403、500：拒绝并带出说明');
  ok((await run([{ status: 200 }])).out === '/x:ok', '200：返回 json');
  const r7 = await run([{ status: 401 }, { status: 200 }]);
  ok(r7.out === '/x:ok' && r7.seen.map((x) => x.join(' ')).join() === '/x GET,/api/auth/refresh POST,/x GET', '401：先刷新 token，成功后重放原请求');
  const r8 = await run([{ status: 401 }], { refreshOk: false });
  ok(r8.loc.href === '/login' && r8.out === 'reject unauthorized', '刷新也失败：跳登录');
});

await T('WEB-020 429 退避（修前 Number("Wed, 21 Oct …") 得 NaN，setTimeout(NaN) 等于 0：服务端让等 90 秒，实际立刻重发）', async () => {
  const delays = [];
  const at = new Date(Date.now() + 90000).toUTCString();
  let n = 0;
  const m = load('WEB-020', ['request'], { fetch: async () => ({ ok: ++n > 1, status: n > 1 ? 200 : 429, headers: { get: () => at }, json: async () => 'ok' }), setTimeout: (fn, ms) => { delays.push(ms); fn(); } });
  ok((await m.request('/x')) === 'ok' && delays.length === 1 && Math.abs(delays[0] - 90000) < 5000, `Retry-After 是 HTTP 日期：等到那个时间点（约 90000ms，实际 ${delays[0]}）`);
  const past = []; let k = 0;
  const m2 = load('WEB-020', ['request'], { fetch: async () => ({ ok: ++k > 1, status: k > 1 ? 200 : 429, headers: { get: () => new Date(Date.now() - 60000).toUTCString() }, json: async () => 'ok' }), setTimeout: (fn, ms) => { past.push(ms); fn(); } });
  await m2.request('/x');
  ok(past.length === 1 && past[0] <= 0, `日期已经过了：不再等待（${past[0]}ms）`);
});

await T('WEB-022（未改；express 是外部依赖）静态资源缓存策略', async () => {
  let staticOpts; const gets = []; let port; let sent;
  const app = { use: (p, h) => { if (p === '/static') staticOpts = h; }, get: (p, h) => { gets.push([p, h]); }, listen: (p) => { port = p; } };
  const express = () => app; express.static = (dir, o) => { express.args = [dir, o]; return o; };
  load('WEB-022', [], { require: (n) => (n === 'express' ? express : ext(n)) });
  const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, sendFile(f, o) { sent = [f, o]; } };
  staticOpts.setHeaders(r);
  ok(express.args[0] === 'dist' && r.headers['Cache-Control'] === 'public, max-age=31536000, immutable', '带 hash 的静态资源：一年强缓存 + immutable');
  gets[0][1]({}, r);
  ok(gets[0][0] === '/' && r.headers['Cache-Control'] === 'no-cache' && sent[0] === 'index.html' && sent[1].root === 'dist' && port === 3003, 'HTML：no-cache 每次协商');
});

await T('WEB-023（未改；要读盘监听端口，实跑器记 PERM）ETag 与 Last-Modified', async () => {
  let handler;
  const mtimeMs = 1700000000123.456; const mtime = new Date(Math.floor(mtimeMs));
  const fs = { statSync: () => ({ size: 100, mtimeMs, mtime }), readFileSync: () => 'BODY' };
  load('WEB-023', [], { require: (n) => (n === 'http' ? { createServer: (h) => { handler = h; return { listen() {} }; } } : n === 'fs' ? fs : ext(n)) });
  const mk = () => { const r = { code: 200, headers: {}, body: undefined, writeHead(code, h) { r.code = code; Object.assign(r.headers, h || {}); }, end(b) { r.body = b; } }; return r; };
  const etag = 'W/"100-1700000000123.456"'; const since = mtime.toUTCString();
  const hit = (headers) => { const r = mk(); handler({ headers }, r); return r; };
  const r1 = hit({});
  ok(r1.code === 200 && r1.headers.ETag === etag && r1.headers['Last-Modified'] === since && r1.headers['Cache-Control'] === 'no-cache' && r1.body === 'BODY', '首次：200，弱 ETag 按大小 + 修改时间生成，Last-Modified 精确到秒');
  ok(hit({ 'if-none-match': etag }).code === 304, 'If-None-Match 命中：304');
  ok(hit({ 'if-none-match': 'W/"other"', 'if-modified-since': since }).code === 200, '带了 If-None-Match 就只看 ETag：即使 Last-Modified 对得上也不给 304');
  ok(hit({ 'if-modified-since': since }).code === 304 && hit({ 'if-modified-since': new Date(1699999999000).toUTCString() }).code === 200, '没带 If-None-Match 才回退到 Last-Modified 比对');
});

await T('WEB-025（未改，冒烟）缓存策略与 contenthash', async () => {
  const m = load('WEB-025', [], {}, '\nmodule.exports.__cfg = module.exports.default;');
  const out = m.__cfg.build.rollupOptions.output;
  ok(out.entryFileNames === 'assets/[name].[hash].js' && out.chunkFileNames === 'assets/[name].[hash].js' && out.assetFileNames === 'assets/[name].[hash].[ext]', '入口、分包、静态资源都带 hash');
  ok(H.block('WEB-025').code.includes('max-age=60, stale-while-revalidate=300'), '接口响应示例：先给旧值后台刷新');
});

await T('WEB-031（未改；浏览器全局靠替身，实跑器记 OK(shim)）localStorage 与 sessionStorage', async () => {
  const store = () => { const d = new Map(); return { d, setItem: (k, v) => d.set(k, String(v)), getItem: (k) => (d.has(k) ? d.get(k) : null), removeItem: (k) => d.delete(k), clear: () => d.clear() }; };
  const localStorage = store(); const sessionStorage = store(); const handlers = {}; const location = { href: '' };
  const c = cap();
  load('WEB-031', [], { console: c, localStorage, sessionStorage, window: { addEventListener: (ev, fn) => { handlers[ev] = fn; } }, location });
  ok(flat(c.logs) === 'Wang' && localStorage.d.size === 0 && localStorage.getItem('user') === null, '取出来要自己 JSON.parse；末尾 removeItem + clear 之后 localStorage 是空的');
  ok(sessionStorage.getItem('draft') === '未提交的表单内容', 'sessionStorage 不受 localStorage.clear() 影响');
  handlers.storage({ key: 'theme', oldValue: null, newValue: 'dark' });
  ok(flat(c.logs) === 'Wang|key=theme oldValue=null newValue=dark' && location.href === '', 'storage 事件带回新旧值');
  handlers.storage({ key: 'logout', oldValue: 'x', newValue: null });
  ok(location.href === '/login', '收到 logout：跳登录页');
});

await T('WEB-034（未改；顶层 fetch 在离线沙箱里跑不了，实跑器记 EXT）同源判定', async () => {
  const c = cap(); let fetched;
  const m = load('WEB-034', ['isSameOrigin'], { console: c, fetch: (u) => { fetched = u; return Promise.resolve({}); } });
  ok(flat(c.logs) === 'https://www.example.com:443/api/list true|https://www.example.com:8443/api/list false|http://www.example.com:443/api/list false|https://api.example.com:443/api/list false', '协议、端口、域名任一不同就是跨源');
  ok(m.isSameOrigin('https://www.example.com/api/x') && m.isSameOrigin('https://WWW.EXAMPLE.com:443/a') && !m.isSameOrigin('https://example.com/'), '默认端口写不写都同源；域名不分大小写；换成上级域就是另一个源');
  ok(fetched === 'https://other-origin.com/data', '跨源请求照发，卡在读取响应那一步');
});

H.done(17);
process.exit(0);
})();
