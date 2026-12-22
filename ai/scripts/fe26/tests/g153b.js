// g153 行为断言 B 段：NODE-806 ~ NODE-822（15 段）：15 张全部改动
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g153b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, ...hs) => a.routes.get.push({ p, stack: hs }); a.post = (p, ...hs) => a.routes.post.push({ p, stack: hs }); return a; };
const mkRes = () => { const r = new EventEmitter(); r.code = 200; r.headers = {}; r.ended = false; r.setHeader = (k, v) => { r.headers[k] = v; }; r.getHeader = (k) => r.headers[k]; r.status = (c) => { r.code = c; return r; }; r.end = function () { r.ended = true; return r; }; return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jsonRes = () => { const r = mkRes(); r.json = (o) => { r.body = o; }; return r; };
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('NODE-806 meta 过滤（修前规则声明的 fallback 从没被执行——过滤后为空只记一行日志就跳下一条规则；全部不健康时把空池交给 weightedPick；规则是常量，评分点的热更没有落点）', async () => {
  const why = []; const fb = []; const picked = [];
  const m = load('NODE-806', ['routeMeta', 'reloadRules'], { matchWhen: (when, req) => Object.entries(when).every(([k, v]) => req[k] === v), matchFilter: (meta, f) => Object.entries(f).every(([k, v]) => meta?.[k] === v), logWhy: (rule, pool) => { why.push(pool.map((i) => i.id).join()); }, logFallback: (rule, f) => { fb.push(f); }, weightedPick: (pool) => { picked.push(pool); return pool[0]; } });
  const inst = (id, meta, healthy = true) => ({ id, meta, healthy });
  const list = [inst('c1', { version: 'canary', region: 'cn' }), inst('c2', { version: 'canary', region: 'eu' }), inst('s1', { version: 'stable', region: 'cn' }), inst('s2', { version: 'stable', region: 'eu' })];
  let t = m.routeMeta(list, { gray: 'canary' });
  ok(t.id === 'c1' && why.join() === 'c1,c2' && fb.length === 0, '命中规则且过滤后有实例：在过滤结果里按权重选');
  list[0].healthy = false; list[1].healthy = false;
  t = m.routeMeta(list, { gray: 'canary' });
  ok(t.meta.version === 'stable' && fb.length === 1 && fb[0].version === 'stable' && picked.at(-1).every((i) => i.meta.version === 'stable' && i.healthy), 'canary 全挂：走规则声明的兜底回 stable');
  t = m.routeMeta(list, { region: 'eu' });
  ok(t.meta.region === 'eu' && fb.length === 1, '第二条规则：地域过滤命中');
  list[2].healthy = false; list[3].meta.region = 'us';
  t = m.routeMeta(list, { region: 'eu' });
  ok(fb.length === 2 && t.id === 's2', '兜底写 any = 通配：地域不限，只看健康');
  ok(await H.throws(() => m.routeMeta([], { gray: 'canary' })) === 'NO_HEALTHY_INSTANCE', '一个健康的都没有：显式报错');
  m.reloadRules([{ when: { gray: 'canary' }, filter: { version: 'beta' }, fallback: { version: 'stable' } }]);
  list.forEach((i) => { i.healthy = true; }); list[0].meta.version = 'beta';
  t = m.routeMeta(list, { gray: 'canary' });
  const t2 = m.routeMeta(list, { region: 'eu' });
  ok(t.id === 'c1' && t2.id === list[0].id && picked.at(-1).length === 4, '规则热更：整表换快照后按新规则路由，旧规则不再生效');
});

await T('NODE-807 ETag 优化（修前把数组直接交给 sha256；启用条件是顶层片段；If-None-Match 只做整串相等——客户端带多个 ETag 时永远不命中）', async () => {
  const counted = [];
  const m = load('NODE-807', ['etagMiddleware', 'mountEtag'], { sha256: (s) => { if (typeof s !== 'string') throw new TypeError('sha256 要字符串'); return crypto.createHash('sha256').update(s).digest('hex'); }, dataVersion: async () => 'v1', telemetry: { count: (k) => { counted.push(k); } } });
  const mw = m.etagMiddleware();
  const run = async (req) => { const res = mkRes(); let nexted = false; await mw(req, res, () => { nexted = true; }); return { res, nexted }; };
  let r = await run({ url: '/a', profile: 'ios', grayBucket: 'b1', headers: {} });
  const etag = r.res.headers.ETag;
  ok(etag.startsWith('W/"') && etag.length === 20 && r.res.headers.Vary === 'Accept-Encoding, X-Gray-Bucket' && r.nexted, '数据版本 + 维度生成弱 ETag，带 Vary，放行');
  r = await run({ url: '/a', profile: 'ios', grayBucket: 'b1', headers: { 'if-none-match': `"x", ${etag}` } });
  ok(r.res.code === 304 && r.nexted === false && counted[0] === 'etag-304', 'If-None-Match 带多个 ETag、其中一个是当前的：304，计数');
  r = await run({ url: '/a', profile: 'android', grayBucket: 'b1', headers: { 'if-none-match': etag } });
  ok(r.nexted === true && r.res.headers.ETag !== etag, '维度变了 ETag 就变：不命中');
  const router = { used: [] }; router.use = (p, fn) => router.used.push([p, fn]);
  m.mountEtag(router, [{ path: '/big', expectSize: 60_000 }, { path: '/small', expectSize: 200 }]);
  ok(router.used.length === 1 && router.used[0][0] === '/big' && router.used[0][1].length === 3, '大响应才启用：按路由声明的预期体积挂');
});

await T('NODE-809 协议适配（修前规则表按老字段名声明，适配函数却拿新数据的键去查——改名从不生效；transform 声明了从不调用；被删的字段靠遍历现有键永远补不上；版本只做整串相等）', async () => {
  const m = load('NODE-809', ['adaptForClient', 'COMPAT'], {});
  const data = { id: 1, promo: { amount: 30, until: 'd' }, state: 'ACTIVE', extra: 'x', items: [{ state: 'CLOSED', promo: { amount: 5 } }] };
  const r = m.adaptForClient(data, '3.1');
  ok(r.discount === 30 && r.status === 'ON' && r.removedField === null && r.id === 1 && r.extra === 'x' && r.promo === undefined && r.state === undefined, '改名 + 值转换 + 枚举映射 + 被删字段补降级值');
  ok(r.items[0].status === 'OFF' && r.items[0].discount === 5 && r.items[0].removedField === null && r.items[0].state === undefined, '嵌套对象 / 列表项逐个适配');
  ok(m.adaptForClient(data, '3.2') === data, '新版本：原样直通');
  const r2 = m.adaptForClient({ state: 'PENDING', id: 2 }, '3.1');
  ok(r2.status === undefined && r2.removedField === null && r2.discount === undefined, '枚举对不上：给降级值；新数据没有的字段不凭空造');
  ok(m.adaptForClient(data, '3.1.4').status === 'ON' && m.adaptForClient(data, '3.1.4').discount === 30, '版本号带补丁号：按「不高于客户端的最高版本」选表');
  ok(m.adaptForClient(data, '2.9').status === 'ON' && m.adaptForClient(data, undefined).status === 'ON', '比表里最老的还老、或没报版本：用最老的那张表，不是直通');
});

await T('NODE-810 双重限制（修前超限 / 超时时先 req.destroy() 再写响应——响应根本发不出去；挂了 data 监听却不暂停，请求体会在下游解析器接手前被读空；异常路由是顶层片段；req.setTimeout 是空闲超时，匀速慢上传掐不断）', async () => {
  const m = load('NODE-810', ['bodyGuard', 'mountBodyGuard'], { ossDirectSign: 'oss' });
  const mkReq = (headers = {}) => { const req = new PassThrough(); req.headers = headers; req.method = 'POST'; req.path = '/api'; req.destroyed = false; req.destroy = () => { req.destroyed = true; req.pause(); }; return req; };
  const mw = m.bodyGuard({ maxBytes: 100, timeoutMs: 80 });
  let req = mkReq({ 'content-length': '101' }); const res1 = jsonRes();
  mw(req, res1, () => {});
  ok(res1.code === 413, 'content-length 超限：立即 413');
  req = mkReq({ 'content-length': '10' }); const res2 = jsonRes(); let nexted = 0; const got = [];
  mw(req, res2, () => { nexted++; });
  const pausedAfterNext = req.isPaused();
  req.on('data', (c) => { got.push(c); }); req.resume();
  req.write(Buffer.alloc(60)); req.write(Buffer.alloc(60)); req.write(Buffer.alloc(60));
  await H.tick();
  ok(nexted === 1 && pausedAfterNext === true && got.length === 2 && res2.code === 413 && res2.body.code === 'BODY_TOO_LARGE' && res2.headers.Connection === 'close', '预检通过先放行、流保持暂停；实际体积超了：中途 413，响应发得出去');
  ok(req.destroyed === false, '413 发出去之前不断开连接');
  res2.emit('finish');
  ok(req.destroyed === true, '响应发完才断开');
  req = mkReq(); const res3 = jsonRes(); mw(req, res3, () => {});
  req.on('data', () => {}); req.resume();
  for (let i = 0; i < 5; i++) { req.write(Buffer.alloc(10)); await sleep(40); }   // 匀速慢上传：每 40ms 一小块，空闲超时掐不断
  ok(res3.code === 408 && res3.body.code === 'REQUEST_TIMEOUT' && got.length === 2, '请求总超时：匀速慢上传照样 408');
  req = mkReq(); const res4 = jsonRes(); mw(req, res4, () => {}); req.on('data', () => {}); req.resume(); req.end(Buffer.alloc(10));
  await sleep(120);
  ok(res4.code === 200 && res4.body === undefined, '请求体正常读完：不再计时，不会被当成超时');
  const router = { used: [] }; router.use = (fn) => { router.used.push(fn); }; router.post = (p, ...h) => { router.route = [p, h]; };
  m.mountBodyGuard(router);
  const up = mkReq({ 'content-length': '999999999' }); up.path = '/upload'; const upRes = jsonRes();
  router.used[0](up, upRes, () => { nexted += 10; });
  ok(router.route[0] === '/upload' && router.route[1].at(-1) === 'oss' && nexted === 11 && upRes.code === 200, '上传白名单路由：不受体积限制');
});

await T('NODE-811 渲染池（修前 acquireTimeout 存了没用，acquire / release / recycle 都不存在——一渲染就 TypeError；池满不排队；评分点的水位遥测没有）', async () => {
  const made = []; let n = 0;
  const m = load('NODE-811', ['RenderPool'], { createIsolate: () => { const iso = { id: ++n, memoryUsed: 0, resets: 0, disposed: 0, reset() { this.resets++; }, dispose() { this.disposed++; } }; made.push(iso); return iso; }, withTimeout: (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('RENDER_TIMEOUT')), ms))]) });
  const pool = new m.RenderPool({ size: 2, acquireTimeout: 40, renderTimeout: 60 });
  const used = []; const render = (ms) => pool.render(async (i) => { used.push(i.id); await sleep(ms); return i.id; });
  ok(pool.idle.length === 2 && made.length === 2, '构造：建 size 个 isolate');
  const ab = await Promise.all([render(10), render(10)]);
  ok(ab[0] !== ab[1] && pool.gauge().active === 0 && pool.gauge().idle === 2, '两个 isolate 并行渲染，用完归还；水位回到 0 在用 / 2 空闲');
  const p1 = render(30); const p2 = render(30); await H.tick();
  const g1 = pool.gauge();
  const p3 = render(30); await H.tick();
  ok(g1.active === 2 && pool.gauge().waiting === 1, '池满：第三个排队等名额');
  const all3 = await Promise.all([p1, p2, p3]);
  ok(all3.length === 3 && pool.gauge().waiting === 0, '有 isolate 归还：等着的马上接上');
  const q1 = render(200); const q2 = render(200); await H.tick();
  ok(await H.throws(() => render(1)) === 'POOL_BUSY', '排队超过 acquireTimeout：快速失败');
  await Promise.all([q1.catch(() => {}), q2.catch(() => {})]);
  ok(made.length === 4 && made[0].disposed === 1 && made[1].disposed === 1, '渲染超时：isolate 销毁重建（状态可能已损坏）');
  const bad = await H.throws(() => pool.render(async () => { throw new Error('boom'); }));
  ok(bad === 'boom' && made.length === 5, '渲染异常：同样重建 isolate，错误照抛');
  const before = made.length;
  const big = await pool.render(async (i) => { i.memoryUsed = 600e6; return 'big'; });
  ok(big === 'big' && made.length === before + 1 && pool.idle.length === 2, '内存超 500MB：回收（内存吃紧——新建干净的）');
  const cnt = await pool.render(async (i) => { i.renders = 1001; i.memoryUsed = 100e6; return 'cnt'; });
  ok(cnt === 'cnt' && made.length === before + 1, '只是渲染次数到顶、内存不大：原地 reset，不新建');
});

await T('NODE-812 网关认证（修前 LRUCache 没 import；缓存 TTL 写死 30s，不看 token 剩余寿命；verifyJwt 抛错、没 token 都是在中间件里裸抛；过期与无效不区分）', async () => {
  class LRUCache { constructor() { this.m = new Map(); } get(k) { const e = this.m.get(k); return e && e.exp > Date.now() ? e.v : undefined; } set(k, v, o) { this.m.set(k, { v, ttl: o?.ttl, exp: o?.ttl ? Date.now() + o.ttl : Infinity }); } }
  let now = 1_000_000; const realNow = Date.now; Date.now = () => now;
  const verifications = []; let revoked = false; let store;
  const tenantCtx = { getStore: () => store, run: (s, fn) => { const prev = store; store = s; try { return fn(); } finally { store = prev; } } };
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  class AppError extends Error { constructor(code, msg, extra) { super(msg); this.code = code; Object.assign(this, extra); } }
  const m = load('NODE-812', ['gatewayAuth', 'authCache'], { require: (n) => (n === 'lru-cache' ? { LRUCache } : realReq(n)), sha256: sha, extract: (req) => req.headers.authorization?.replace('Bearer ', '') || null, verifyJwt: (t) => { verifications.push(t); const [id, exp] = t.split(':'); if (!Number.isFinite(Number(exp))) { const e = new Error('invalid token'); e.name = 'JsonWebTokenError'; throw e; } if (Number(exp) * 1000 < now) { const e = new Error('jwt expired'); e.name = 'TokenExpiredError'; throw e; } return { sub: id, jti: `j-${id}`, scopes: ['read'], exp: Number(exp) }; }, isRevoked: (jti) => revoked && jti === 'j-bob', tenantCtx, AppError });
  try {
    const mw = m.gatewayAuth();
    const call = async (headers, init) => { let out; const done = new Promise((r) => { out = r; }); tenantCtx.run(init ?? {}, () => mw({ headers }, mkRes(), (e) => out({ next: e, store }))); return done; };
    let r = await call({ authorization: 'Bearer alice:2000' }, { tenant: 'acme' });
    ok(r.next === undefined && r.store.user === 'alice' && r.store.scopes.join() === 'read' && r.store.tenant === 'acme' && verifications.length === 1, '验证通过：注入上下文（保留原有租户信息）并放行');
    now += 1000;
    await call({ authorization: 'Bearer alice:2000' });
    ok(verifications.length === 1, '同一个 token 短窗内：命中缓存，不再验签');
    now = 2000 * 1000 + 1;
    r = await call({ authorization: 'Bearer alice:2000' });
    ok(verifications.length === 2 && r.next?.code === 'AUTH-EXPIRED', 'token 到期后缓存项也到期：重新验签，报 AUTH-EXPIRED');
    r = await call({ authorization: 'Bearer mallory:bad' });
    ok(r.next?.code === 'AUTH-INVALID' && r.next.http === 401, '签名 / 格式不对：AUTH-INVALID，与过期区分');
    r = await call({});
    ok(r.next?.code === 'AUTH-MISSING', '没带 token：401');
    revoked = true; now = 3000 * 1000;
    r = await call({ authorization: 'Bearer bob:3100' });
    ok(r.next?.code === 'AUTH-REVOKED', '撤销的 token：缓存 miss 路径上查黑名单');
    r = await call({ authorization: 'Bearer carol:99999' });
    ok(r.next === undefined && r.store.user === 'carol', '另一个用户：各验各的');
    now = 4000 * 1000;
    await call({ authorization: 'Bearer dave:4005' });
    const dkey = sha('dave:4005').slice(0, 16);
    ok(m.authCache.m.get(dkey)?.ttl === 5000, '快过期的 token：缓存 TTL 跟着缩短（≤ 剩余寿命 5s）');
    now += 6_000;
    r = await call({ authorization: 'Bearer dave:4005' });
    ok(r.next?.code === 'AUTH-EXPIRED', '过了 token 寿命：缓存项早已到期，不会拿旧结果放行');
  } finally { Date.now = realNow; }
});

await T('NODE-813 拓扑编排（修前 hardFail 没声明——第一批执行到 if (hardFail) 就 ReferenceError；裁剪函数的入参传成了整个 ctx）', async () => {
  const trims = [];
  const m = load('NODE-813', ['dagOrchestrate'], { assertNoCycle: () => {}, topoBatches: (spec) => spec, allocBudget: (d, left) => left / 2, remaining: () => 200, pickDeps: (deps = [], results) => Object.fromEntries(deps.map((d) => [d, results[d]])), trim: (out, profile, schema) => { trims.push([profile, schema]); return out; }, CANCELLED: Symbol('CANCELLED') });
  const ctx = { profile: 'mobile' };
  const spec = [[{ key: 'user', criticality: 'must', schema: 'user', call: async () => ({ id: 1 }) }, { key: 'rec', criticality: 'may', call: async () => { throw new Error('rec down'); }, fallback: [] }], [{ key: 'orders', dependsOn: ['user'], criticality: 'should', call: async (c, o) => ({ uid: o.user.id }), fallback: null }]];
  const r = await m.dagOrchestrate(spec, ctx);
  ok(r.data.user.id === 1 && r.data.rec.length === 0 && r.data.orders.uid === 1 && r.degraded.join() === 'rec' && trims.length === 2 && trims.every((t) => t[0] === 'mobile') && trims.filter((t) => t[1] === 'user').length === 1, '拓扑批次、上游结果注入、非关键失败降级；裁剪按端 profile 与 schema');
  const e = await H.throws(() => m.dagOrchestrate([[{ key: 'user', criticality: 'must', call: async () => { throw new Error('user down'); } }, { key: 'rec', criticality: 'may', call: async () => 'late', fallback: [] }], [{ key: 'orders', call: async () => 'x' }]], ctx));
  ok(e === 'user down', 'must 失败：整体失败，后面的不再调度');
});

await T('NODE-814 WAF 规则（修前 waf 不是中间件：block 靠 throw、captcha 靠返回值，没有能挂到网关的入口）', async () => {
  const reports = []; const trusted = new Set(['sqli', 'traversal']);
  class AppError extends Error { constructor(code, msg, extra) { super(msg); this.code = code; Object.assign(this, extra); } }
  const m = load('NODE-814', ['waf', 'wafMiddleware', 'WAF_RULES'], { performance: { now: () => 0 }, currentRules: () => m.WAF_RULES, withRegexTimeout: (re, s) => re.test(s), ruleTrust: (r) => (trusted.has(r.id) ? 'trusted' : 'trial'), report: (o) => { reports.push(o); }, captchaChallenge: (req) => ({ captcha: 'c1', path: req.url }), AppError });
  const mw = m.wafMiddleware();
  const run = async (req) => { const res = jsonRes(); let nexted = false; try { mw(req, res, () => { nexted = true; }); } catch (e) { return { err: e }; } return { res, nexted }; };
  let r = await run({ url: '/search?q=cat', body: {} });
  ok(r.nexted === true, '干净请求：放行');
  r = await run({ url: '/static/../../etc/passwd', body: {} });
  ok(r.err?.code === 'WAF-001' && r.err.http === 403, '路径穿越：block（AppError 交给统一错误出口）');
  r = await run({ url: '/comment', body: { text: '<script>alert(1)</script>' } });
  ok(r.nexted === true && reports.some((x) => x.type === 'WAF_LOG' && x.rule === 'xss'), '命中 xss 但规则在试用期：只记录、放行');
  r = await run({ url: '/x', body: { a: '1 UNION SELECT * FROM t --' } });
  ok(r.err?.code === 'WAF-001', 'SQL 注入特征：block');
  trusted.add('xss');
  r = await run({ url: '/comment', body: { text: 'javascript:alert(1)' } });
  ok(r.res.code === 403 && r.res.body.captcha === 'c1' && r.nexted === false, '规则转正后：命中 xss 下发验证挑战');
});

await T('NODE-815 SSR 降级链（修前函数里没有 res——一走到设响应头就 ReferenceError；没有 last good 的时效标注；降级产物被当成 last good 写回缓存）', async () => {
  const cache = new Map(); let backlog = 0; const tel = []; const warns = [];
  const m = load('NODE-815', ['renderWithChain'], { lastGoodCache: { has: (k) => cache.has(k), get: (k) => cache.get(k) }, renderingBacklog: () => backlog, threshold: 5, renderLite: async () => { throw new Error('lite down'); }, csrFallback: async () => '<div>csr</div>', telemetry: { push: (o) => { tel.push(o); } }, logger: { warn: (o) => { warns.push(o); } } });
  const run = async (req) => { const res = mkRes(); const html = await m.renderWithChain(req, res); return { html, res }; };
  let r = await run({ url: '/p' });
  ok(r.html === '<div>csr</div>' && r.res.headers['X-SSR-DEGRADED'] === 'csr' && cache.size === 0, '缓存没有、简化渲染失败：落到 CSR；降级产物不回写 last good');
  const at = Date.now() - 5000; cache.set('/p', { html: '<html>good</html>', generatedAt: at });
  r = await run({ url: '/p' });
  ok(r.html === '<html>good</html>' && r.res.headers['X-SSR-DEGRADED'] === 'cache' && r.res.headers['X-SSR-Generated-At'] === new Date(at).toUTCString() && tel.at(-1).ageMs >= 5000, '缓存命中：标出是缓存、多旧（时效标注）');
  backlog = 2;
  ok((await run({ url: '/q' })).html === '<div>csr</div>' && warns.at(-1).strategy === 'lite-render', '池有余量才试简化渲染：试了失败再落 CSR');
  backlog = 99; cache.set('/s', null);
  ok((await run({ url: '/s' })).res.headers['X-SSR-DEGRADED'] === 'csr', '缓存项是空的：不算命中，往下走');
  ok(tel.map((t) => t.level).join() === 'csr,cache,csr,csr', '每次降级都上报到了哪一级');
});

await T('NODE-816 请求去重（修前 finish 时正文早已发给首请求，pipeResponse(w, res) 拿不到正文——等待者要么拿到空响应要么挂着；timeout.refresh 那行没有对象；finishAll 没定义）', async () => {
  const hits = [];
  const m = load('NODE-816', ['dedupeMiddleware'], { sha256: (s) => s, telemetry: { count: (k) => { hits.push(k); } } });
  const mk = () => { const r = jsonRes(); r.statusCode = 200; r.writableFinished = false; r.getHeaders = () => r.headers; r.writeHead = (st, h) => { r.code = st; r.sentHeaders = h; }; r.out = ''; r.write = (c) => { r.out += c; return true; }; r.end = function (chunk) { if (chunk != null) this.out += chunk; this.ended = true; return this; }; return r; };
  const mw = m.dedupeMiddleware({ maxWait: 60, maxBody: 1000 });
  const call = (req) => { const res = mk(); let led = false; mw(req, res, () => { led = true; }); return { res, led }; };
  const req = { method: 'GET', url: '/api/x', user: { id: 'u1' } };
  const A = call(req); const B = call(req);
  const C = call({ method: 'GET', url: '/api/x', user: { id: 'u2' } }); const D = call({ method: 'POST', url: '/api/x', user: { id: 'u1' } });
  ok(A.led && C.led && D.led && B.led === false && hits.join() === 'dedupe-hit', '只合并同用户同 URL 的 GET；跨用户、非幂等都不合并');
  A.res.setHeader('Content-Type', 'application/json'); A.res.status(200); A.res.write('{"a":'); A.res.end('1}'); A.res.emit('finish');
  ok(B.res.code === 200 && B.res.out === '{"a":1}' && B.res.sentHeaders['Content-Type'] === 'application/json', '首响应的正文和头原样分发给等待者');
  const E = call(req); const F = call(req);
  await sleep(90);
  ok(F.res.code === 504 && F.res.body.code === 'DEDUPE_TIMEOUT' && F.res.body.retryAfter === 100 && E.res.code === 200, '首响应太慢：等待者全部 504（带退避提示），首请求自己不受影响');
  E.res.end('late'); E.res.emit('finish');
  const G = call(req);
  ok(G.led, '上一轮结束后：新请求重新当首请求');
  G.res.status(200); G.res.end('{}'); G.res.emit('finish');
  const Hh = call(req); const I = call(req);
  Hh.res.status(200); Hh.res.write('x'.repeat(1500)); Hh.res.end(); Hh.res.emit('finish');
  ok(I.res.code === 503 && I.res.body.code === 'DEDUPE_RETRY', '正文超出上限：不转发，让等待者自己重试');
  const J = call(req); const K = call(req);
  J.res.emit('close');
  ok(K.res.code === 503 && K.res.body.code === 'DEDUPE_RETRY', '首请求半路断开：等待者立刻 503 重试，不干等');
  const L = call(req);
  ok(L.led, '断开后 in-flight 清掉，新请求能当首请求');
  L.res.end('z'); L.res.emit('finish');
});

await T('NODE-817 压缩协商（修前中间件刚进来就读 Content-Length——那时还没人设，NaN 让阈值判断形同虚设；isStatic 没定义；brotli 的质量参数传法不对；pipeline 没接回调也没 import；压缩源写成了不存在的 res.locals.bodyStream）', async () => {
  const m = load('NODE-817', ['compressionMiddleware'], { require: realReq, parseAcceptEncoding: (h) => Object.fromEntries(String(h ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => { const [enc, q] = s.split(';q='); return [enc.trim(), q ? +q : 1]; })), pickBest: (acc) => (acc.br ? 'br' : acc.gzip ? 'gzip' : null) });
  const handler = (req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/small') return res.end('small body');
    if (path === '/static/app.js') { res.setHeader('Content-Type', 'application/javascript'); res.setHeader('ETag', '"abc123"'); return res.end('console.log(1);'.repeat(200)); }
    if (path === '/big') { res.setHeader('Content-Type', 'application/json'); res.setHeader('ETag', '"xyz789"'); return res.end(JSON.stringify({ data: 'x'.repeat(3000) })); }
    res.end('ok');
  };
  const server = http.createServer((req, res) => m.compressionMiddleware()(req, res, () => handler(req, res)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const get = (path, enc) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path, headers: enc ? { 'accept-encoding': enc } : {} }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
  try {
    let r = await get('/big', 'gzip');
    ok(r.headers['content-encoding'] === 'gzip' && r.headers.vary === 'Accept-Encoding' && JSON.parse(zlib.gunzipSync(r.buf).toString()).data.length === 3000 && r.headers.etag === 'W/"xyz789"' && r.headers['content-length'] === undefined, 'gzip：流式压缩、带 Vary、强 ETag 转弱、摘掉 Content-Length');
    r = await get('/big', 'br');
    ok(r.headers['content-encoding'] === 'br' && zlib.brotliDecompressSync(r.buf).toString().includes('xxx'), 'brotli：质量参数传法正确，能解出来');
    r = await get('/big', 'identity');
    ok(r.headers['content-encoding'] === undefined && r.buf.toString().includes('xxx') && r.headers.etag === '"xyz789"', '客户端不接受压缩：原样发，ETag 不动');
    r = await get('/small', 'gzip');
    ok(r.headers['content-encoding'] === undefined && r.buf.toString() === 'small body' && r.headers.vary === 'Accept-Encoding', '不到 1KB：不压缩');
    r = await get('/static/app.js', 'gzip');
    ok(r.headers['content-encoding'] === 'gzip' && r.headers['content-type'] === 'application/javascript' && zlib.gunzipSync(r.buf).toString().startsWith('console.log(1);'), '静态资源：走高压缩级别照样能解');
  } finally { server.close(); }
});

await T('NODE-819 会话透传（修前两条路由是顶层片段；没带 tab 参数时所有 Tab 共用一个键；覆盖了别人的快照却不提示；比当前版本还新的快照会硬迁移）', async () => {
  const store = new Map(); const enc = [];
  const m = load('NODE-819', ['registerSnapshotRoutes', 'migrateSnapshot'], { auth: () => 'auth', sanitize: (b) => ({ data: { form: b.form }, schemaVer: b.schemaVer }), encrypt: async (d) => { enc.push(d); return `E:${JSON.stringify(d)}`; }, decrypt: async (e) => JSON.parse(e.slice(2)), CURRENT_SNAP_VER: 3, SNAP_MIGRATIONS: { 1: (d) => ({ ...d, v2: true }), 2: (d) => ({ ...d, form: { ...d.form, extra: 1 } }) }, redis: { get: async (k) => store.get(k)?.v ?? null, setex: async (k, ttl, v) => { store.set(k, { v, ttl }); } } });
  const app = expressApp(); m.registerSnapshotRoutes(app);
  const post = app.routes.post[0]; const getR = app.routes.get[0];
  ok(post.p === '/session/snapshot' && getR.p === '/session/snapshot' && post.stack[0] === 'auth' && getR.stack[0] === 'auth', '两条路由都挂在鉴权后面');
  const call = async (route, req) => { const res = jsonRes(); await route.stack[1](req, res); return res; };
  let res = await call(post, { user: { id: 'u1' }, query: { tab: 'a' }, body: { form: { name: 'x' }, schemaVer: 3, password: 'secret' } });
  ok(res.body.overwrote === false && store.get('snap:u1:a').ttl === 600 && enc[0].password === undefined, '首次保存：TTL 600s，敏感字段不进快照');
  res = await call(post, { user: { id: 'u1' }, query: { tab: 'a' }, body: { form: { name: 'y' }, schemaVer: 3 } });
  ok(res.body.overwrote === true, '同一个 Tab 再存：后写覆盖，有提示');
  await call(post, { user: { id: 'u1' }, query: {}, body: { form: { name: 'z' }, schemaVer: 3 } });
  ok(store.has('snap:u1:default') && store.has('snap:u1:a'), '不带 tab：落到 default，不串别的 Tab');
  res = await call(getR, { user: { id: 'u1' }, query: { tab: 'a' } });
  ok(res.body.form.name === 'y' && !!res.headers['X-Snapshot-Saved-At'], '恢复：解密后原样返回，带保存时间');
  await call(post, { user: { id: 'u2' }, query: {}, body: { form: { name: 'old' }, schemaVer: 1 } });
  res = await call(getR, { user: { id: 'u2' }, query: {} });
  ok(res.body.v2 === true && res.body.form.extra === 1, '旧版本快照：逐版迁移到当前版本');
  await call(post, { user: { id: 'u3' }, query: {}, body: { form: {}, schemaVer: 5 } });
  ok((await call(getR, { user: { id: 'u3' }, query: {} })).body === null && (await call(getR, { user: { id: 'nobody' }, query: {} })).body === null, '比当前版本还新的快照不恢复；没有快照回 null');
  ok(JSON.stringify(m.migrateSnapshot({ a: 1 }, 3, 3)) === '{"a":1}', '迁移器：版本相同不动');
});

await T('NODE-820 灰度摘流（修前是顶层 setInterval——模块一加载就起定时器；恢复时不把流量切回去；摘流当拍就判恢复（抖动）；审计没等）', async () => {
  const canaryInstances = [{ id: 'c1', stats: { rate: 0 }, serving: true }, { id: 'c2', stats: { rate: 0 }, serving: true }];
  const routes = []; const audits = []; const alerts = []; const probes = []; const okProbe = new Set();
  const m = load('NODE-820', ['startCanaryDrain'], { canaryInstances, traffic: { route: (i, o) => { routes.push([i.id, o.to]); } }, windowErrorRate: (s) => s.rate, audit: async (o) => { audits.push(o); }, alert: (o) => { alerts.push(o); }, scheduleHalfOpenProbe: (i) => { probes.push(i.id); }, probeOk: (i) => okProbe.has(i.id) });
  const stop = m.startCanaryDrain({ intervalMs: 500, probeAfterMs: 1200 });
  canaryInstances[0].stats.rate = 0.9;
  await sleep(650);
  ok(routes[0]?.join() === 'c1,stable' && canaryInstances[0].serving === false && audits[0]?.action === 'CANARY_UNROUTE' && probes.join() === 'c1' && alerts.length === 0 && canaryInstances[1].serving === true, '错误率超阈：摘流回 stable、审计、排半开探测；另一个 canary 不受影响');
  okProbe.add('c1');
  await sleep(650);
  ok(canaryInstances[0].serving === false, '刚摘流不到观察期：探测说好了也不马上放回（防抖）');
  await sleep(1000);
  ok(canaryInstances[0].serving === true && routes.at(-1).join() === 'c1,canary' && audits.at(-1).action === 'CANARY_RECOVER' && audits.at(-1).instance === 'c1', '观察期过了、半开探测通过：重新灰度，流量切回去，审计');
  canaryInstances[0].stats.rate = 0.9; canaryInstances[1].stats.rate = 0.9; okProbe.clear();
  await sleep(1100);
  ok(canaryInstances.every((c) => !c.serving) && alerts[0]?.type === 'GRAY_TERMINATED', 'canary 全部摘光：灰度自动终止信号');
  stop();
});

await T('NODE-821 流式合并（修前路由是顶层片段；res.write 不看背压（题面第三条）；下游失败被 allSettled 吞掉——客户端不知道哪一段断了）', async () => {
  let longMode = false; const abortedSeen = [];
  const downstreamSSE = async function* (src, { signal }) {
    try {
      if (src === 'alerts') throw new Error('alerts down');
      const n = longMode ? 1e6 : 3;
      for (let i = 0; i < n; i++) { yield `${src}${i}`; await sleep(src === 'chat' ? 5 : 15); }
    } finally { if (signal.aborted) abortedSeen.push(src); }
  };
  const m = load('NODE-821', ['registerStreamRoute'], { require: realReq, downstreamSSE });
  const app = expressApp(); m.registerStreamRoute(app);
  ok(app.routes.get[0].p === '/stream/combine', '注册合并路由');
  const server = http.createServer((req, res) => app.routes.get[0].stack[0](req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const text = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/stream/combine' }, (res) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => resolve({ text: Buffer.concat(chunks).toString(), type: res.headers['content-type'] })); }).on('error', reject);
    });
    const lines = text.text.trim().split('\n').map((l) => JSON.parse(l));
    ok(text.type === 'application/x-ndjson' && lines.length === 7 && new Set(lines.slice(0, 3).map((l) => l.src)).size === 3, 'NDJSON 分段；三个流同时开流，失败的那路不挡别人');
    ok(lines.filter((l) => l.src === 'alerts').length === 1 && lines.find((l) => l.src === 'alerts').error === 'STREAM_FAILED', '失败的下游写一行失败标记，其他流照常');
    ok(lines.filter((l) => l.data).map((l) => l.data).sort().join() === 'chat0,chat1,chat2,news0,news1,news2', '每行带来源，数据完整');
    longMode = true;
    await new Promise((resolve) => {
      const rq = http.get({ host: '127.0.0.1', port, path: '/stream/combine' }, (res) => { res.once('data', () => { res.destroy(); rq.destroy(); resolve(); }); });
    });
    await sleep(300);
    ok(abortedSeen.sort().join() === 'chat,news', '客户端断开：abort 传给所有下游，服务端循环退出');
  } finally { server.close(); }
});

await T('NODE-822 配额协商（修前顶层 setInterval 里引用了没声明的 negotiating——第一次到点就 ReferenceError；协商请求本身出错没人接）', async () => {
  const log = []; let used = 0.5; let reply = null; let talks = 0;
  const quota = Object.assign(() => 100, { set: (d, v) => { log.push(['set', d, v]); } });
  const m = load('NODE-822', ['startQuotaNegotiator', 'negotiateQuota'], { quotaUsedPct: () => used, quota, endOfCampaign: () => 'T1', CONTRACT_ADMIN_TOKEN: 'tok', downstreamQuotaAPI: { request: async (req, o) => { talks++; used = 0.5; if (reply instanceof Error) throw reply; return reply ?? { ok: true, newQuota: 150 }; } }, audit: async (o) => { log.push(['audit', o.action, o.granted.newQuota, o.downstream]); }, scheduleRevert: (d, until) => { log.push(['revert', d, until]); }, escalateQuotaConflict: (d, g) => { log.push(['escalate', d, g.reason ?? g.error]); } });
  const stop = m.startQuotaNegotiator('order-svc', { threshold: 0.8, intervalMs: 300 });
  await sleep(700);
  ok(talks === 0, '使用率没到 80%：不谈');
  used = 0.9;
  await sleep(450);
  ok(talks === 1 && log.find((l) => l[0] === 'set')?.[2] === 150 && log.find((l) => l[0] === 'audit')?.join() === 'audit,quota-negotiated,150,order-svc' && log.find((l) => l[0] === 'revert')?.[2] === 'T1', '到 80%：发起协商，对方确认后生效、审计、到期回收');
  used = 0.9; reply = { ok: false, reason: 'no capacity' };
  await sleep(450);
  ok(talks === 2 && log.at(-1).join() === 'escalate,order-svc,no capacity', '对方拒绝：升级人工');
  used = 0.9; reply = new Error('network');
  await sleep(450);
  ok(talks === 3 && log.at(-1).join() === 'escalate,order-svc,network', '协商请求出错：同样升级，不留未处理 rejection');
  stop();
  reply = { ok: true, newQuota: 200 };
  await m.negotiateQuota('order-svc');
  ok(log.filter((l) => l[0] === 'set').length === 2 && log.at(-1)[0] === 'revert', '自动协商 API：granted.ok 才生效');
});

H.done(15);
})();
