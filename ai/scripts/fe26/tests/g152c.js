// g152 行为断言 C 段：NODE-771 ~ NODE-787（15 段）：14 张改动 + 1 张核对无误（NODE-785）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g152c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
// 修前的卡在事件回调里 throw（NODE-781），基线复跑时接住，别让整个进程挂掉
const uncaught = [];
process.on('uncaughtException', (e) => { uncaught.push(e); });

(async () => {
await T('NODE-771 通知渠道路由（修前某个渠道重试完还抛错时整个 notify 就中断，后面的渠道不再试；回执监听是顶层片段）', async () => {
  const sent = []; const marks = []; const reports = []; const alerts = []; const states = []; const retries = []; const dlqs = [];
  let unsub = false; let quota = false; let allThrow = false; let handler; let evName;
  const m = load('NODE-771', ['notify', 'onReceipt'], { unsubscribed: () => unsub, overDailyQuota: async () => quota, routeMatrix: { order: () => ['sms', 'voice', 'push'] }, withRetry: async (fn) => fn(), channelSend: async (ch) => { sent.push(ch); if (allThrow) throw new Error(`${ch} down`); if (ch === 'sms') throw new Error('sms down'); return { ok: ch === 'push' }; }, markSent: async (id, ch) => { marks.push(ch); }, report: (o) => { reports.push(o); }, dlq: async (e) => { dlqs.push(e.id); }, alert: (s) => { alerts.push(s); }, updateState: (id, s) => { states.push([id, s]); }, scheduleRetryOrFallback: (r) => { retries.push(r.msgId); } });
  let r = await m.notify({ id: 'e1', type: 'order' }, {});
  ok(r.sent === 'push' && sent.join() === 'sms,voice,push' && marks.join() === 'push' && reports.map((x) => x.ch).join() === 'sms,voice' && alerts.length === 0, '短信通道抛错、语音返回失败：逐个换下一个渠道，每次失败都记录，直到成功');
  sent.length = 0; allThrow = true;
  r = await m.notify({ id: 'e2', type: 'order' }, {});
  ok(r.sent === null && sent.join() === 'sms,voice,push' && dlqs.join() === 'e2' && alerts[0] === 'ALL_CHANNELS_FAILED', '全渠道失败：进死信并告警');
  unsub = true;
  ok((await m.notify({ id: 'e3', type: 'order' }, {})).skipped === 'UNSUBSCRIBED', '退订：直接跳过');
  unsub = false; quota = true;
  ok((await m.notify({ id: 'e4', type: 'order' }, {})).skipped === 'QUOTA' && sent.length === 3, '超日频控：跳过，不发');
  const consumer = { on: (ev, fn) => { evName = ev; handler = fn; } };
  m.onReceipt(consumer);
  handler({ msgId: 'm1', status: 'DELIVERED' }); handler({ msgId: 'm2', status: 'FAILED' });
  ok(evName === 'receipt' && states.map((s) => s.join(':')).join() === 'm1:DELIVERED,m2:FAILED' && retries.join() === 'm2', '回执：推进状态，失败的进重试 / 降级');
});

await T('NODE-772 SSRF 防御（修前 https 没 import；自定义 lookup 回调回的是数组（net 要的是单个地址），连接根本建不起来；内置 fetch 不认 agent，防 rebinding 的检查形同虚设；IPv4-mapped IPv6 漏判）', async () => {
  const lookups = []; const gets = [];
  const answers = { 'good.com': [{ address: '93.184.216.34', family: 4 }], 'internal.com': [{ address: '10.0.0.5', family: 4 }], 'mixed.com': [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }] };
  const fakeDns = { lookup: (host, o, cb) => { lookups.push([host, o]); answers[host] ? cb(null, answers[host]) : cb(new Error('ENOTFOUND')); } };
  let responder = { status: 200, headers: { 'content-type': 'text/plain' }, body: 'hello' }; let failReq = false; let lastAgent = null;
  // 模拟 https + Agent 建连：建连先走 agent 的 lookup 定地址，lookup 出错就是请求出错
  const fakeHttps = { Agent: class { constructor(o) { this.options = o; lastAgent = this; } }, get: (url, o, cb) => { const req = new EventEmitter();
    o.agent.options.lookup(url.hostname, {}, (err) => { gets.push([url.href, o.agent === lastAgent, !err]);
      setImmediate(() => { if (err) return req.emit('error', err); if (failReq) return req.emit('error', new Error('ECONNRESET')); const res = new EventEmitter(); res.statusCode = responder.status; res.headers = responder.headers; cb(res); res.emit('data', Buffer.from(responder.body)); res.emit('end'); }); });
    return req; } };
  const conns = () => gets.filter((g) => g[2]).length;               // 真正建了连的请求数
  const m = load('NODE-772', ['isPrivate', 'safeFetch'], { require: (n) => (n === 'dns' ? fakeDns : n === 'https' ? fakeHttps : realReq(n)) });
  const priv = ['10.0.0.1', '172.16.0.1', '172.31.255.1', '192.168.1.1', '127.0.0.1', '169.254.169.254', '0.0.0.0', '::1', 'fc00::1', 'fd12::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.1.2.3'];
  const pub = ['8.8.8.8', '172.32.0.1', '172.15.0.1', '2606:4700::1111', '2001:db8::1'];
  ok(priv.every(m.isPrivate) && pub.every((ip) => !m.isPrivate(ip)), '内网段：IPv4 私有 / 回环 / 链路本地（含 metadata）、IPv6 回环 / fc00::/7 / fe80，以及 IPv4-mapped IPv6');
  const hosts = { allowedHosts: ['good.com', 'internal.com', 'mixed.com'] };
  ok(await H.throws(() => m.safeFetch('not a url', hosts)) === 'BAD_URL' && await H.throws(() => m.safeFetch('http://good.com/x', hosts)) === 'HTTPS_ONLY', '畸形 URL、非 HTTPS：拒');
  ok(await H.throws(() => m.safeFetch('https://evil.com/x', hosts)) === 'HOST_BLOCKED' && await H.throws(() => m.safeFetch('https://good.com/x')) === 'HOST_BLOCKED' && lookups.length === 0, '不在白名单、没给白名单：拒，不去解析');
  ok(await H.throws(() => m.safeFetch('https://internal.com/x', hosts)) === 'PRIVATE_IP' && conns() === 0, '解析到内网 IP：拒，不发起请求');
  ok(await H.throws(() => m.safeFetch('https://mixed.com/x', hosts)) === 'PRIVATE_IP', '解析结果里混着内网地址：拒');
  ok(lookups[0][0] === 'internal.com' && lookups[0][1].all === true, '解析要全部地址（all: true）');
  const cb = await new Promise((resolve) => lastAgent.options.lookup('good.com', {}, (err, addr, fam) => resolve({ err, addr, fam })));
  const cbAll = await new Promise((resolve) => lastAgent.options.lookup('good.com', { all: true }, (err, addrs) => resolve({ err, addrs })));
  ok(cb.err === null && cb.addr === '93.184.216.34' && cb.fam === 4 && Array.isArray(cbAll.addrs) && cbAll.addrs[0].address === '93.184.216.34', '自定义 lookup：默认回单个 (address, family)，要 all 时回数组——连接用的就是刚校验过的地址');
  let r = await m.safeFetch('https://good.com/x', hosts);
  ok(conns() === 1 && gets.at(-1)[0] === 'https://good.com/x' && gets.at(-1)[1] === true && r.status === 200 && r.body.toString() === 'hello', '白名单 + 公网 IP：用带自定义 lookup 的 agent 发请求，返回状态 / 响应头 / 正文');
  responder = { ...responder, status: 302, headers: { location: 'https://evil.com/' } };
  r = await m.safeFetch('https://good.com/x', hosts);
  ok(r.status === 302 && conns() === 2, '重定向不跟随（原样返回 3xx）');
  responder = { status: 200, headers: {}, body: '' }; failReq = true;
  ok(await H.throws(() => m.safeFetch('https://good.com/x', hosts)) === 'ECONNRESET', '请求出错：向外抛');
});

await T('NODE-773 响应脱敏序列化器（修前 CI 用例里 test / assert 没 import，rules 也没定义）', async () => {
  const tests = []; let compiled = 0; let rulesNow = {};
  const m = load('NODE-773', ['maskSerializer', 'deepMask'], { require: (n) => (n === 'node:test' ? { __esModule: true, default: (name, fn) => { tests.push([name, fn]); } } : n === 'node:assert/strict' ? { __esModule: true, default: (c, msg) => { if (!c) throw new Error(msg); } } : realReq(n)),
    compileMask: (schema, scene) => { compiled++; return rulesNow; }, piiFields: () => [{ name: 'phone' }, { name: 'email' }], UserSchema: { name: 'UserSchema' } });
  rulesNow = { name: { mask: (v) => v.toUpperCase() }, phone: { mask: (v) => `***${v.slice(-4)}` }, email: { mask: (v) => `***${v}` }, secret: { type: 'hidden' }, profile: { children: { phone: { mask: (v) => `***${v.slice(-4)}` } } }, friends: { children: { id: { mask: (v) => v } } } };
  const ser = m.maskSerializer('UserSchema', { scene: 'partial' });
  const out = ser({ name: 'a', secret: 'x', extra: 1, profile: { phone: '13800001234', city: 'bj' }, friends: [{ id: 1, token: 't' }, { id: 2 }], note: null });
  ok(compiled === 1 && out.name === 'A' && out.secret === '******' && out.extra === '******' && out.note === '******', 'schema 编译一次；未知字段与 hidden 字段一律打码（fail-closed），值为 null 的未知字段也不例外');
  ok(out.profile.phone === '***1234' && out.profile.city === '******' && out.friends[0].id === 1 && out.friends[0].token === '******' && out.friends[1].id === 2, '嵌套对象与数组项里的字段也按规则脱敏');
  ok(ser([{ id: 3, token: 'z' }])[0].token === '******', '顶层是数组：逐项脱敏');
  ok(tests.length === 1 && tests[0][0] === 'schema PII 与脱敏规则对齐', 'CI 用例已注册');
  ok(tests[0][1]() === undefined, 'PII 字段都有脱敏规则：通过');
  rulesNow = { name: { mask: (v) => v } };
  ok(await H.throws(async () => tests[0][1]()) === '字段 phone 缺脱敏规则', '有 PII 字段缺规则：CI 报错');
});

await T('NODE-774 跨实例单飞（修前拿到锁之后从不释放：回源成功后 3~5s 内的请求拿不到锁也取不到结果，只能重试到失败；回源失败时等待者要干等 5s 的 TTL）', async () => {
  const store = new Map(); const dels = []; const polls = []; let lockHeldByOther = false;
  const redis = { set: async (k) => { if (lockHeldByOther || store.has(k)) return null; store.set(k, 'A'); return 'OK'; }, setex: async (k, ttl, v) => { store.set(k, v); }, del: async (k) => { dels.push(k); store.delete(k); return 1; } };
  class RetryAfter extends Error {}
  const m = load('NODE-774', ['coalesce'], { inflight: new Map(), redis, instanceId: 'A', RetryAfter,
    withRetry: async (fn, n) => { for (let i = 0; i < n; i++) { if (i) await new Promise((r) => setTimeout(r, 2)); try { return await fn(i); } catch (e) { if (!(e instanceof RetryAfter)) throw e; } } throw new Error('RETRY_EXHAUSTED'); },
    pollResult: async (key, attempt) => { polls.push([key, attempt]); const v = store.get(`fly-result:${key}`); return v ? JSON.parse(v) : null; } });
  let loads = 0; let fail = false;
  const loader = async (k) => { loads++; if (fail) throw new Error('loader down'); return { v: k }; };
  const [r1, r2] = await Promise.all([m.coalesce('k1', loader), m.coalesce('k1', loader)]);
  ok(r1.v === 'k1' && r2.v === 'k1' && loads === 1 && store.get('fly-result:k1') === '{"v":"k1"}', '同实例并发：共用一次回源；结果写 Redis 短 TTL');
  ok(dels.join() === 'fly:k1' && store.has('fly:k1') === false, '回源结束就释放锁（不用等 TTL）');
  const r3 = await m.coalesce('k1', loader);
  ok(r3.v === 'k1' && loads === 2, '锁已释放：下一次请求能立刻自己回源');
  fail = true;
  ok(await H.throws(() => m.coalesce('k2', loader)) === 'loader down' && dels.includes('fly:k2') && store.has('fly:k2') === false, '回源失败：同样释放锁，等待者能马上接力');
  fail = false; loads = 0; lockHeldByOther = true; polls.length = 0;
  let pollsNow = 0;
  const m2 = load('NODE-774', ['coalesce'], { inflight: new Map(), redis, instanceId: 'B', RetryAfter,
    withRetry: async (fn, n) => { for (let i = 0; i < n; i++) { if (i) await new Promise((r) => setTimeout(r, 2)); try { return await fn(i); } catch (e) { if (!(e instanceof RetryAfter)) throw e; } } throw new Error('RETRY_EXHAUSTED'); },
    pollResult: async (key, attempt) => { pollsNow++; if (pollsNow >= 2) store.set(`fly-result:${key}`, '{"v":"shared"}'); return store.get(`fly-result:${key}`) ? JSON.parse(store.get(`fly-result:${key}`)) : null; } });
  const r4 = await m2.coalesce('k3', loader);
  ok(r4.v === 'shared' && loads === 0 && pollsNow === 2, '没抢到锁：轮询共享结果，拿到了就直接用，不重复回源');
  const r5 = await m2.coalesce('k3', loader);
  ok(r5.v === 'shared', '一直拿不到锁、结果还在：继续用共享结果');
});

await T('NODE-775 审计日志（修前路由是顶层片段且没闭合；敏感字段没脱敏就进审计；验证时按 e.entry 读，落库其实是平铺的——永远对不上；键序一变就误报断链）', async () => {
  const inserted = []; const alerts = [];
  let lastRow; let allRows = [];
  const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const stable = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => (a[k] = o[k], a), {}));
  const m = load('NODE-775', ['audit', 'verifyChain', 'registerAuditRoutes'], { sha256, redact: (e) => (e.phone === undefined ? e : { ...e, phone: '***' }), db: { query: async () => lastRow, insert: async (table, row) => { inserted.push({ table, row }); }, allAudit: async () => allRows }, requireRole: (r) => `role:${r}`, auditSearch: async (q) => [{ q }], alert: (o) => { alerts.push(o); } });
  await m.audit({ actor: 'u1', action: 'export', phone: '13800000000' });
  const row1 = inserted[0].row;
  ok(inserted[0].table === 'audit' && row1.phone === '***' && row1.prev === 'GENESIS' && row1.hash === sha256(stable({ actor: 'u1', action: 'export', phone: '***', prev: 'GENESIS' })), '敏感字段先脱敏；第一条链到 GENESIS；哈希覆盖脱敏后的内容');
  lastRow = { hash: row1.hash };
  await m.audit({ actor: 'u2', action: 'login' });
  const row2 = inserted[1].row;
  ok(row2.prev === row1.hash && row2.hash === sha256(stable({ actor: 'u2', action: 'login', prev: row1.hash })), '第二条链到前一条的 hash');
  allRows = [{ id: 1, ...row1 }, { id: 2, ...row2 }];
  let r = await m.verifyChain();
  ok(r.intact === true && alerts.length === 0, '完整性验证：读回的行是平铺的（带自增 id、键序可能变），照样验得过');
  allRows = [{ id: 1, ...row1, action: 'export-all' }, { id: 2, ...row2 }];
  r = await m.verifyChain();
  ok(alerts[0].type === 'CHAIN_BROKEN' && alerts[0].at === 1, '内容被改：断链告警');
  allRows = [{ id: 2, ...row2 }];
  alerts.length = 0;
  r = await m.verifyChain();
  ok(alerts[0].type === 'CHAIN_BROKEN' && alerts[0].at === 2, '被删过一条（链接对不上）：断链告警');
  const app = expressApp(); m.registerAuditRoutes(app);
  const route = app.routes.get[0];
  const res = mkRes(); res.json = (o) => { res.body = o; };
  ok(route.p === '/audit/search' && route.stack[0] === 'role:auditor' && await (async () => { await route.stack[1]({ query: { actor: 'u1' } }, res); return res.body[0].q.actor === 'u1'; })(), '检索接口挂在 auditor 角色后面');
});

await T('NODE-776 灰度路由（修前路由结果是个数组，target.meta.version 直接 TypeError；res 没传；热更新那行是顶层片段）', async () => {
  const updated = []; let handler; let evName;
  const grayRules = { hit: (b) => b === 'canary', update: (r) => { updated.push(r); } };
  const m = load('NODE-776', ['grayRoute', 'watchGrayRules'], { computeBucket: () => 1, grayRules, stableHash: (b) => [...String(b)].reduce((s, c) => s + c.charCodeAt(0), 0) });
  const instances = [{ id: 's1', meta: { version: 'stable' }, healthy: true }, { id: 's2', meta: { version: 'stable' }, healthy: true }, { id: 'c1', meta: { version: 'canary' }, healthy: true }];
  const route = (req) => { const res = mkRes(); return { target: m.grayRoute(req, res, instances), res }; };
  let { target, res } = route({ headers: { 'x-gray-bucket': 'canary' } });
  ok(target.id === 'c1' && target.meta.version === 'canary' && res.headers['X-Served-Version'] === 'canary', '命中灰度：路由到 canary 实例，响应头带版本');
  ({ target, res } = route({ headers: {}, user: { id: 2 } }));
  ok(target.meta.version === 'stable' && res.headers['X-Served-Version'] === 'stable', '没命中（按用户算桶）：进 stable');
  const seen = new Set();
  for (let i = 0; i < 12; i++) seen.add(route({ headers: { 'x-gray-bucket': 'b9' } }).target.id);
  ok(seen.size === 1, '同一个分流桶始终落同一个实例（哈希稳定）');
  instances[2].healthy = false;
  ({ target } = route({ headers: { 'x-gray-bucket': 'canary' } }));
  ok(target.meta.version === 'stable', 'canary 不健康：回 stable');
  instances.forEach((i) => { i.healthy = false; });
  ok(await H.throws(() => route({ headers: { 'x-gray-bucket': 'canary' } })) === 'NO_HEALTHY_INSTANCE', '一个健康实例都没有：显式报错');
  instances.forEach((i) => { i.healthy = true; });
  m.watchGrayRules({ on: (ev, fn) => { evName = ev; handler = fn; } }, grayRules);
  handler({ canary: 0.1 });
  ok(evName === 'gray' && updated.length === 1 && updated[0].canary === 0.1, '配置中心推新比例：规则热更新');
});

await T('NODE-777 HTTP 缓存策略（修前带 Authorization 的请求会把共享规则对象永久改成 private；ETag 靠一个不存在的 onEtag，从不比较 If-None-Match（没有 304）；Vary 校验是顶层片段）', async () => {
  const alerts = [];
  const m = load('NODE-777', ['cachePolicy'], { sha256: (b) => crypto.createHash('sha256').update(b).digest('hex'), alert: (o) => { alerts.push(o); } });
  const rules = { '/api/p': { level: 'public', maxAge: 60, immutable: true, etag: true }, '/api/v': { level: 'private', maxAge: 0 }, '/api/n': { level: 'no-store' } };
  const mw = m.cachePolicy(rules);
  const mkRes2 = () => { const r = mkRes(); const parts = []; r.body = undefined; r.headersSent = false; r.statusCode = 200;
    r.write = (chunk) => { parts.push(chunk); r.headersSent = true; return true; };
    r.end = function (chunk) { if (chunk != null) parts.push(chunk); r.ended = true; if (parts.length) r.body = Buffer.concat(parts.map((x) => (typeof x === 'string' ? Buffer.from(x) : x))); return r; };
    r.removeHeader = (k) => { delete r.headers[k]; }; return r; };
  const run = (method, path, headers, write) => new Promise((resolve) => { const res = mkRes2(); const req = { method, route: { path }, path, headers }; mw(req, res, () => { write?.(res); res.emit('finish'); resolve(res); }); return res; });
  let res = await run('GET', '/api/p', {}, (r) => r.end('hello'));
  const tag = `W/"${crypto.createHash('sha256').update('hello').digest('hex').slice(0, 16)}"`;
  ok(res.headers['Cache-Control'] === 'public, max-age=60, immutable' && res.headers.ETag === tag && res.body.toString() === 'hello' && res.statusCode === 200, '声明式策略 + 按响应体算弱 ETag（res.send 传的是字符串）');
  res = await run('GET', '/api/p', { 'if-none-match': tag }, (r) => { r.setHeader('Content-Length', '5'); r.end('hello'); });
  ok(res.statusCode === 304 && res.body === undefined && res.headers.ETag === tag && !('Content-Length' in res.headers) && !('Content-Type' in res.headers), 'If-None-Match 命中：304，不带正文，摘掉正文相关的头');
  res = await run('GET', '/api/p', { 'if-none-match': `W/"${'0'.repeat(16)}"` }, (r) => r.end('hello'));
  ok(res.statusCode === 200 && res.body.toString() === 'hello', 'If-None-Match 对不上：照常返回正文');
  res = await run('GET', '/api/p', {}, (r) => r.end(Buffer.from([1, 2, 3])));
  ok(res.headers.ETag === `W/"${crypto.createHash('sha256').update(Buffer.from([1, 2, 3])).digest('hex').slice(0, 16)}"`, '二进制正文：照样算');
  res = await run('GET', '/api/p', {}, (r) => { r.write('he'); r.write(Buffer.from('llo')); r.end(); });
  ok(res.statusCode === 200 && !('ETag' in res.headers) && res.body.toString() === 'hello', '流式响应：头已经发出去了，补不了 ETag，也不能崩');
  res = await run('GET', '/api/p', { authorization: 'Bearer x' }, (r) => r.end('hi'));
  ok(res.headers['Cache-Control'] === 'private, max-age=60, immutable' && rules['/api/p'].level === 'public', '带 Authorization：强制 private，且不改动共享的规则对象');
  res = await run('GET', '/api/p', {}, (r) => r.end('x'));
  ok(res.headers['Cache-Control'].startsWith('public'), '之后的匿名请求：还是 public');
  res = await run('GET', '/api/unknown', {}, (r) => r.end('x'));
  ok(res.headers['Cache-Control'] === 'private, max-age=0' && !('ETag' in res.headers), '没声明的路由：默认 private、max-age=0，不算 ETag');
  res = await run('GET', '/api/n', {}, (r) => r.end('x'));
  ok(res.headers['Cache-Control'] === 'no-store', 'no-store 原样输出');
  res = await run('POST', '/api/p', {}, (r) => r.end('x'));
  ok(!('ETag' in res.headers), '只有 GET 做 ETag 协商');
  ok(alerts.length === 0, '前面这些请求没有灰度桶：不告警');
  const res2 = mkRes2();
  await new Promise((resolve) => mw({ method: 'GET', route: { path: '/api/v' }, path: '/api/v', headers: {}, grayBucket: 'b2' }, res2, () => { res2.end('x'); res2.emit('finish'); resolve(); }));
  ok(alerts.length === 1 && alerts[0].type === 'VARY_MISSING' && alerts[0].path === '/api/v', '响应依赖灰度桶却没 Vary：告警');
  const res3 = mkRes2();
  await new Promise((resolve) => mw({ method: 'GET', route: { path: '/api/v' }, path: '/api/v', headers: {}, grayBucket: 'b2' }, res3, () => { res3.setHeader('Vary', 'X-Gray-Bucket'); res3.end('x'); res3.emit('finish'); resolve(); }));
  ok(alerts.length === 1, '带了 Vary：不告警');
});

await T('NODE-778 降级框架（修前缓存没命中也算成功、不再往下试；响应头标的是链上第一个策略而不是实际生效的；看板聚合是顶层片段）', async () => {
  const stale = new Map(); const pushes = []; const aggs = []; let level = 'L1';
  const telemetry = { push: (o) => { pushes.push(o); }, aggregate: (...a) => { aggs.push(a); } };
  const m = load('NODE-778', ['degradeMiddleware', 'initDegradeDashboard', 'strategies'], { staleCache: { get: async (k) => stale.get(k) ?? null }, staleTtl: () => 5, degradeMatrix: { current: () => level }, telemetry });
  const args = { a: 1 };                                   // 路由声明：缓存键，也是默认值
  const routes = { '/home': { levels: ['L2', 'L3'], strategyChain: ['cache', 'default', 'static'], args }, '/only-cache': { levels: ['L2'], strategyChain: ['cache'], args } };
  const mw = m.degradeMiddleware(routes);
  const call = (path) => new Promise((resolve) => { const res = mkRes(); res.json = (o) => { res.body = o; resolve({ res, next: false }); }; const req = { route: { path } }; const p = mw(req, res, () => resolve({ res, next: true })); return p; });
  let { res, next } = await call('/home');
  ok(next === true, '当前档位不在这个接口的降级范围内：放行');
  level = 'L2'; stale.set(args, { v: 'cached' });
  ({ res } = await call('/home'));
  ok(res.headers['X-Degraded'] === 'L2:cache' && res.body.data.v === 'cached' && res.body.ttl === 5 && res.body.source === 'cache' && res.body.degraded === true, '缓存里有：用缓存，响应头与响应体都带降级标记和数据来源');
  stale.clear();
  ({ res } = await call('/home'));
  ok(res.headers['X-Degraded'] === 'L2:default' && res.body.data === args && res.body.source === 'default', '缓存没拿到数据：接着试默认值');
  routes['/home'].strategyChain = ['cache'];
  ({ res } = await call('/home'));
  ok(res.headers['X-Degraded'] === 'L2:NONE' && res.body.degraded === true && res.body.data === null && !('source' in res.body), '整条链都没拿到：标记 NONE，响应体不带失败那次的来源标注');
  ok(pushes.length === 3 && pushes.map((p) => p.strategy).join() === 'cache,default,NONE' && pushes.every((p) => p.path === '/home' && p.level === 'L2'), '每次降级都上报接口 / 档位 / 实际策略（看板按接口与原因聚合）');
  m.initDegradeDashboard(telemetry);
  ok(aggs.length === 1 && aggs[0][0] === 'DEGRADED' && aggs[0][1].by.join() === 'path,level', '看板聚合按接口 / 档位');
  ok(m.strategies.static('x').source === 'static' && m.strategies.default('x').data === 'x', '策略库：default / static');
});

await T('NODE-779 任务调度器（修前三条队列、并发数、保底间隔都没初始化——一 pick 就 TypeError；保底计数每次非 critical 调度都加一（放 low 的那次也算、没有 low 时只增不减），不是题面的「每 N 个 high 跑 1 个 low」；并发上限靠一个不存在的 slotAvailable；最老 low 的年龄取不到）', async () => {
  const failed = []; const alerts = []; let handlerImpl = async () => {};
  const m = load('NODE-779', ['PriorityScheduler'], { handler: (task) => handlerImpl(task), markFailed: (t, e) => { failed.push([t.id, e.message]); }, alert: (s) => { alerts.push(s); } });
  const s = new m.PriorityScheduler({ concurrency: 2, floorEvery: 3 });
  ok(Array.isArray(s.critical) && Array.isArray(s.high) && Array.isArray(s.low) && s.concurrency === 2 && s.floorEvery === 3 && s.running === 0, '构造：三条队列 + 并发上限 + 保底间隔');
  s.enqueue({ id: 'h1' }, { priority: 'high' }); s.enqueue({ id: 'l1' }, { priority: 'low' }); s.enqueue({ id: 'c1' }, { priority: 'critical' });
  s.enqueue({ id: 'h2' }, { priority: 'high' }); s.enqueue({ id: 'h3' }); s.enqueue({ id: 'h4' }, { priority: 'high' }); s.enqueue({ id: 'l2' }, { priority: 'low' });
  const picks = [];
  for (let t = await s.pick(); t; t = await s.pick()) picks.push(t.id);
  ok(picks.join() === 'c1,h1,h2,h3,l1,h4,l2', 'critical 最先；high 跑满 3 个放 1 个 low（保底配额）；low 没任务时接着跑 high');
  ok(s.low.every((t) => typeof t.enqueuedAt === 'number'), '入队时记时间（算年龄用）');
  const resolvers = [];
  handlerImpl = (task) => new Promise((r) => { resolvers.push([task.id, r]); });
  const p1 = s.run({ id: 'a' }); const p2 = s.run({ id: 'b' }); const p3 = s.run({ id: 'c' });
  await H.tick();
  ok(s.running === 2 && resolvers.length === 2 && s.waiters.length === 1, '并发上限 2：第三个任务等名额');
  resolvers[0][1](); await p1; await H.tick();
  ok(s.running === 2 && resolvers.length === 3 && s.waiters.length === 0, '有任务结束：等着的任务马上接上');
  resolvers.slice(1).forEach(([, r]) => r()); await Promise.all([p2, p3]);
  ok(s.running === 0 && failed.length === 0, '全部结束：在途数归零');
  let aborted = null;
  handlerImpl = (task) => new Promise((_, rej) => { task.signal.addEventListener('abort', () => { aborted = task.signal.reason; const e = new Error(`aborted: ${task.signal.reason}`); e.name = 'AbortError'; rej(e); }); });
  await s.run({ id: 'slow', timeout: 30 });
  ok(aborted === 'timeout' && failed.length === 1 && failed[0][0] === 'slow', '任务超时：通过 signal 协作式取消，标记失败可重试');
  handlerImpl = async () => {};
  const old = new Date(Date.now() - 3_600_001);
  s.low.push({ id: 'stale', enqueuedAt: old.getTime() });
  await s.run({ id: 'z' });
  ok(alerts[0] === 'LOW_STARVING' && s.oldestLowAge() > 3_600_000, '最老的 low 等了一小时以上：饿死告警');
});

await T('NODE-780 API 版本路由（修前顶层片段；Deprecation 头写 true 不符合 RFC 9745；Sunset 的星期写错；没有 no-store；统计只有累计次数，判不了「最近 30 天还有没有流量」）', async () => {
  let now = Date.UTC(2026, 5, 1);
  const m = load('NODE-780', ['mountV1', 'canSunset'], { Date: { now: () => now } });
  const app = expressApp();
  m.mountV1(app, 'v1-router');
  const entry = app.stack[0].use;
  let nextCalled = 0;
  const res = mkRes();
  entry[1]({ headers: { 'x-app-key': 'app-1' }, ip: '1.2.3.4' }, res, () => { nextCalled++; });
  const dep = res.headers.Deprecation; const sunset = res.headers.Sunset;
  ok(/^@\d+$/.test(dep) && Number(dep.slice(1)) * 1000 === Date.parse(sunset) && new Date(Date.parse(sunset)).toUTCString() === sunset && sunset.endsWith(' GMT'), 'Deprecation 是 Unix 时间戳（RFC 9745），Sunset 是 HTTP 日期（RFC 8594），两者是同一时刻');
  ok(res.headers.Link === '</v2/docs>; rel="deprecation"' && res.headers['Cache-Control'] === 'no-store' && entry[0] === '/v1' && entry[2] === 'v1-router' && nextCalled === 1, '带 Link、废弃响应 no-store，继续往下走到 v1 路由');
  entry[1]({ headers: {}, ip: '1.2.3.4' }, res, () => { nextCalled++; });
  now += 1000;
  entry[1]({ headers: { 'x-app-key': 'app-1' }, ip: '5.6.7.8' }, res, () => { nextCalled++; });
  let r = m.canSunset();
  ok(r.ready === false && r.blockers.sort().join() === '1.2.3.4,app-1' && r.note.includes('流量归零才下线'), '消费方按 appKey、没有就按 IP 识别；最近 30 天有流量：不能下线，列出还在用的');
  now += 30 * 86_400_000;
  r = m.canSunset();
  ok(r.ready === false && r.blockers.join() === 'app-1', '30 天整刚到边界：按 30 天窗口内还有流量算');
  now += 1000;
  r = m.canSunset();
  ok(r.ready === true && r.blockers.length === 0, '30 天没有流量：可以下线');
});

await T('NODE-781 上传与出站双重安全（修前顶层片段；事件回调里 throw 会崩进程；落存储用的 tmpFile 没定义；crypto 没 import；预览接口把 ctx 当白名单传给了 safeFetch）', async () => {
  const puts = []; const quarantined = []; const fetched = []; let destroyed = 0;
  const m = load('NODE-781', ['registerSecurityRoutes', 'MAGIC'], { require: realReq, auth: () => 'auth-mw', store: { put: async (k, v) => { puts.push([k, v]); } }, quarantine: (k) => { quarantined.push(k); }, safeFetch: async (url, o) => { fetched.push([url, o]); if (url.includes('bad')) throw new Error('HOST_BLOCKED'); return { status: 200, body: 'page' }; }, ctx: { allowedHosts: ['good.com'] } });
  const app = expressApp(); m.registerSecurityRoutes(app);
  const upload = app.routes.post.find((r) => r.p === '/upload'); const preview = app.routes.post.find((r) => r.p === '/preview');
  ok(upload.stack[0] === 'auth-mw' && preview.stack[0] === 'auth-mw' && m.MAGIC.pdf.join() === '37,80,68,70', '两个接口都挂在鉴权后面；magic bytes 表驱动');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const runUpload = ({ body = png, uid = 'u-1', contentLength } = {}) => new Promise((resolve) => {
    const req = new EventEmitter(); req.headers = contentLength ? { 'content-length': String(contentLength) } : {}; req.user = { id: uid };
    req.destroy = () => { destroyed++; resolve({ destroyed: true }); };
    const res = mkRes(); res.status = (c) => { res.code = c; return res; }; res.json = (o) => { res.body = o; resolve({ res, req }); };
    upload.stack[1](req, res);
    req.emit('data', body.subarray(0, 5)); req.emit('data', body.subarray(5)); req.emit('end');
  });
  let { res } = await runUpload();
  ok(res.code === 200 && /^u\/u-1\/[0-9a-f-]{36}$/.test(res.body.key) && puts.length === 1 && puts[0][0] === res.body.key && puts[0][1].equals(png) && quarantined[0] === res.body.key, '合法类型：服务端生成 key，正文落存储，进隔离区扫描');
  ({ res } = await runUpload({ body: Buffer.from('<?php evil();') }));
  ok(res.code === 415 && res.body.code === 'BAD_MAGIC' && puts.length === 1, 'magic bytes 不对：415');
  ({ res } = await runUpload({ uid: '../../etc/passwd' }));
  ok(res.code === 400 && res.body.code === 'BAD_UID' && uncaught.length === 0, '用户 ID 里有路径字符：400（不在事件回调里 throw）');
  uncaught.length = 0;
  await runUpload({ contentLength: 20_000_000 });
  ok(destroyed === 1, 'content-length 预检超限：直接断开');
  const res2 = mkRes(); res2.status = (c) => { res2.code = c; return res2; }; res2.json = (o) => { res2.body = o; };
  await preview.stack[1]({ body: { url: 'https://good.com/x' } }, res2);
  ok(res2.code === 200 && res2.body.status === 200 && fetched[0][0] === 'https://good.com/x' && fetched[0][1].allowedHosts.join() === 'good.com', 'URL 预览：走 safeFetch，白名单按参数传');
  const res3 = mkRes(); res3.status = (c) => { res3.code = c; return res3; }; res3.json = (o) => { res3.body = o; };
  await preview.stack[1]({ body: {} }, res3);
  ok(res3.code === 400 && res3.body.code === 'NO_URL', '没给 URL：400');
  const res4 = mkRes(); res4.status = (c) => { res4.code = c; return res4; }; res4.json = (o) => { res4.body = o; };
  await preview.stack[1]({ body: { url: 'https://bad.com/x' } }, res4);
  ok(res4.code === 400 && res4.body.code === 'HOST_BLOCKED', 'safeFetch 拒绝：转成 400，不变成未处理的 rejection');
});

await T('NODE-783 数据导出全链路（修前顶层片段；客户端传来的 SQL 片段直接拼进查询——行级权限形同虚设；job.user 不存在；签名的是上传直链而不是下载）', async () => {
  const adds = []; const queries = []; const audits = []; const notifies = []; const signed = []; const toCsv = []; let handler; let evName; let count = 10;
  const m = load('NODE-783', ['registerExportRoutes'], { require: realReq, auth: () => 'auth', quota: () => 'quota', countRows: async (q) => (q.type === 'big' ? 200_000 : count), queue: { add: async (...a) => { adds.push(a); } }, exportSpecs: { orders: { sql: 'SELECT * FROM orders' } }, rowScope: (uid) => `user_id = '${uid}'`, oss: { signatureUrl: async (file, o) => { signed.push([file, o]); return 'https://signed/url'; } }, streamToCsv: async (rows, o) => { toCsv.push(o); return { key: 'f.csv' }; }, auditExport: async (...a) => { audits.push(a); }, notifyDone: async (...a) => { notifies.push(a); }, db: { query: async (sql) => { queries.push(sql); return [{ id: 1 }]; } } });
  const worker = { on: (ev, fn) => { evName = ev; handler = fn; } };
  const app = expressApp(); m.registerExportRoutes(app, worker);
  const post = app.routes.post[0];
  ok(post.p === '/export' && post.stack.slice(0, 2).join() === 'auth,quota' && evName === 'export', '导出接口带鉴权与配额；worker 监听 export 任务');
  const res = mkRes(); res.status = (c) => { res.code = c; return res; }; res.json = (o) => { res.body = o; };
  await post.stack[2]({ query: { type: 'big' }, user: { id: 'u1' } }, res);
  ok(res.code === 413 && res.body.code === 'TOO_LARGE' && adds.length === 0, '超行数上限：413，不建任务');
  await post.stack[2]({ query: { type: 'orders', sql: 'DROP TABLE orders' }, user: { id: 'u1' } }, res);
  ok(typeof res.body.taskId === 'string' && adds.length === 1 && adds[0][0] === 'export' && adds[0][1].type === 'orders' && adds[0][1].userId === 'u1' && adds[0][1].taskId === res.body.taskId && !('sql' in adds[0][1]), '异步任务：只传导出类型，客户端给的任何 SQL 片段都不进任务');
  const job = adds[0][1];
  await handler(job);
  ok(queries[0] === "SELECT * FROM (SELECT * FROM orders) t WHERE user_id = 'u1'", 'worker：SQL 取服务端的导出定义，再套行级权限');
  ok(toCsv[0].watermark === 'u1' && signed[0][1].expires === 3600 && audits[0][0] === 'u1' && audits[0][1] === 'orders' && notifies[0][0] === 'u1' && notifies[0][1].url === 'https://signed/url' && notifies[0][1].taskId === job.taskId, '水印、短时效签名直链下载、审计、通知都带上用户');
  ok(await H.throws(() => handler({ taskId: 't', type: 'nope', userId: 'u1' })) !== '', '不认识的导出类型：直接报错');
});

await T('NODE-784 搜索索引同步（修前顶层片段；KafkaJS 的一批消息在 batch.messages 里，对 batch 本身 flatMap 会报错；ES 拒掉旧版本的 409 被当成失败重投）', async () => {
  const bulks = []; const alerts = []; const requeued = []; const reindexed = []; let handler; let cronSpec; let cronFn; let failSecond = false;
  const m = load('NODE-784', ['startIndexSync', 'startConsistencyCheck'], { require: realReq,
    es: { bulk: async (o) => { bulks.push(o); return { items: o.body.filter((x, i) => i % 2 === 0).map((meta, i) => ({ index: { _id: meta.index._id, status: i === 0 ? 409 : failSecond && i === 1 ? 400 : 201, error: i === 0 ? { type: 'version_conflict_engine_exception' } : failSecond && i === 1 ? { type: 'mapper_parsing_exception' } : undefined } })) }; } },
    requeueFailed: async (f) => { requeued.push(f.map((x) => x.index._id).join()); }, alert: (o) => { alerts.push(o); }, cron: (spec, fn) => { cronSpec = spec; cronFn = fn; }, diffDbEs: async () => ({ count: 10 }), threshold: 5, fullReindex: async (i) => { reindexed.push(i); } });
  const consumer = { run: (opts) => { handler = opts.eachBatch; } };
  m.startIndexSync(consumer);
  const batch = { messages: [1, 2, 3].map((i) => ({ value: Buffer.from(JSON.stringify({ id: `g${i}`, seq: i * 10, doc: { t: i } })) })) };
  await handler({ batch });
  ok(bulks[0].body.length === 6 && bulks[0].refresh === false && bulks[0].body[0].index._id === 'g1' && bulks[0].body[0].index.version === 10 && bulks[0].body[0].index.version_type === 'external' && bulks[0].body[1].t === 1, 'bulk：元数据带 external 版本号（防乱序），正文是文档');
  ok(alerts.length === 0 && requeued.length === 0, '旧版本被 ES 拒（409）是预期内的：不告警也不重投');
  failSecond = true;
  await handler({ batch });
  ok(alerts.length === 1 && alerts[0].type === 'INDEX_FAIL' && alerts[0].id === 'g2' && requeued.join() === 'g2', '真失败：逐项告警并重投，409 的不在里面');
  m.startConsistencyCheck();
  await cronFn();
  ok(cronSpec === '0 4 * * *' && reindexed.join() === 'goods', '每天对账，差异超阈值就全量重建');
});

await T('NODE-785 JWT 鉴权（核对无误）', async () => {
  const verifyArgs = []; let state = 'ok'; let revoked = false;
  const tenantCtx = new (require('node:async_hooks').AsyncLocalStorage)();
  const jwt = { verify: (token, key, opts) => { verifyArgs.push([token, key, opts]); if (state === 'expired') { const e = new Error('jwt expired'); e.name = 'TokenExpiredError'; throw e; } if (state === 'bad') throw new Error('invalid signature'); return { sub: 'u1', jti: 'j1', scopes: ['read'] }; } };
  const m = load('NODE-785', ['auth'], { jwt, getKeyByKid: (kid) => `key-${kid}`, isRevoked: () => revoked, hasPermission: (s, req) => s.includes(req), tenantCtx });
  const call = (required, headers) => { const res = mkRes(); res.json = (o) => { res.body = o; }; let store; m.auth(required)({ headers }, res, function () { store = tenantCtx.getStore(); }); return { res, store }; };
  let { res, store } = call('read', { authorization: 'Bearer t.ok', 'x-kid': 'k2' });
  ok(verifyArgs[0][0] === 't.ok' && verifyArgs[0][1] === 'key-k2' && verifyArgs[0][2].algorithms.join() === 'RS256' && verifyArgs[0][2].clockTolerance === 30 && store.user === 'u1' && store.scopes.join() === 'read', 'alg 白名单 RS256、按 kid 取密钥、时钟偏差 30s；验证通过后在租户上下文里放 user 与 scopes 再放行');
  ({ res } = call('write', { authorization: 'Bearer t.ok' }));
  ok(res.code === 403 && res.ended, '权限不够：403');
  revoked = true;
  ({ res } = call('read', { authorization: 'Bearer t.ok' }));
  ok(res.code === 401 && res.body.code === 'REVOKED', '已撤销：401 REVOKED');
  revoked = false; state = 'expired';
  ({ res } = call('read', { authorization: 'Bearer t.ok' }));
  ok(res.code === 401 && res.body.code === 'EXPIRED', '过期：401 EXPIRED');
  state = 'bad';
  ({ res } = call('read', { authorization: 'Bearer t.ok' }));
  ok(res.code === 401 && res.body.code === 'INVALID', '签名不对：401 INVALID');
});

await T('NODE-787 任务幂等与断点续跑（修前 report 里的 steps 没定义；孤儿检测是顶层片段，对 promise 用 forEach）', async () => {
  const doneRows = new Set(); const claimed = []; const execs = []; const failures = []; const completed = []; const requeued = []; const windows = [];
  let claimFail = new Set(); let throwOn = null;
  const tasks = {};
  const m = load('NODE-787', ['TaskRunner', 'startOrphanDetector'], { getDoneSteps: async () => new Set(doneRows), getTask: async (id) => tasks[id], claimStep: async (id, name) => { claimed.push(name); return !claimFail.has(name); }, heartbeatSignal: (id) => `sig:${id}`, markStepDone: async (id, name) => { doneRows.add(name); }, markFailed: (id, name, e) => { failures.push([name, e.message]); }, complete: async (id) => { completed.push(id); }, tasksWithoutHeartbeat: async (ms) => { windows.push(ms); return ['t1', 't2']; }, requeueFromCheckpoint: async (id) => { requeued.push(id); } });
  const task = { id: 'job1', steps: [{ name: 'extract', exec: async (o) => { execs.push(o); if (throwOn === 'extract') throw new Error('boom'); } }, { name: 'transform', exec: async (o) => { execs.push(o); } }, { name: 'load', exec: async (o) => { execs.push(o); } }] };
  tasks.job1 = task;
  const runner = new m.TaskRunner();
  await runner.run(task);
  ok(execs.length === 3 && execs[0].task === task && execs[0].signal === 'sig:job1' && [...doneRows].join() === 'extract,transform,load' && completed.join() === 'job1', '逐步执行：带心跳 signal，做完一步记一步，最后完成任务');
  claimed.length = 0;
  await runner.run(task);
  ok(execs.length === 3 && claimed.length === 0, '重跑：已完成的步骤直接跳过');
  let p = await runner.report('job1');
  ok(p.done === 3 && p.total === 3, '进度 API：已完成数 / 总步数');
  throwOn = 'extract';
  doneRows.clear(); claimed.length = 0;
  ok(await H.throws(() => runner.run(task)) === 'boom' && failures[0][0] === 'extract' && completed.length === 2, '步骤失败：标记失败并抛出，任务不算完成');
  throwOn = null; doneRows.clear(); claimFail = new Set(['transform']);
  execs.length = 0;
  await runner.run(task);
  ok(execs.length === 2 && !doneRows.has('transform') && doneRows.has('extract') && doneRows.has('load'), 'claim 不到的步骤（别的实例在做）：跳过，其余照常');
  doneRows.clear(); claimFail = new Set();
  let cronSpec; let cronFn;
  m.startOrphanDetector((spec, fn) => { cronSpec = spec; cronFn = fn; });
  await cronFn();
  ok(cronSpec === '*/1m' && windows.join() === '300000' && requeued.join() === 't1,t2', '每分钟查一次 5 分钟没心跳的任务，逐个从断点重新入队');
});

H.done(15);
})();
