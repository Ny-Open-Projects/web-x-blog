// g204 行为断言 B 段：MFW-262 ~ MFW-373（三波速成稿 24 张，含 2 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g204b.js
const H = require('../lib/hooks.js');
const { ok, T, load, h, hookStubs, textOf, tick } = H;
const ext = (t) => (n) => { if (n in t) return t[n]; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };

(async () => {
await T('MFW-262 generateMetadata：与页面同源取数 / Next 15 params 是 Promise', async () => {
  const fetched = [];
  const { getProduct, generateMetadata, productQuery } = load('MFW-262', ['getProduct', 'generateMetadata', 'productQuery'], {
    fetch: async (url, opts) => { fetched.push([url, opts.next.tags]); return { json: async () => ({ title: 'T-' + url.slice(-2) }) }; },
    ogUrl: (id) => `/og/${id}.png`,
  });
  const d = await getProduct('p1');
  ok(d.title === 'T-p1' && fetched[0][0] === '/api/p/p1' && fetched[0][1].join() === 'p:p1', 'getProduct 来自单例工厂：URL 与 tag 一致（修前定义了 productQuery 却调用未定义的 getProduct）');
  const meta = await generateMetadata({ params: Promise.resolve({ id: 'p1' }) });
  ok(JSON.stringify(meta) === JSON.stringify({ title: 'T-p1', openGraph: { images: ['/og/p1.png'] } }), 'metadata 与页面同源；params 先 await');
  ok(productQuery('p2').queryKey.join() === 'product,p2', 'queryKey 带参数');
});

await T('MFW-263 getUser：请求级缓存 / 取 token 字符串 / 未登录返回 null', async () => {
  const dbCalls = [];
  let jar = { session: { name: 'session', value: 'tok1' } };
  // 每个「请求」一个 cache 作用域：换一次 load 模拟下一个请求
  const mkReq = () => load('MFW-263', ['getUser'], {
    require: ext({ react: { cache: (fn) => { let p; return () => (p ??= fn()); } }, 'next/headers': { cookies: async () => ({ get: (k) => jar[k] }) } }),
    db: { user: { byToken: async (t) => { dbCalls.push(t); return { id: 'u1' }; } } },
  }).getUser;
  const getUser = mkReq();
  const [a, b] = await Promise.all([getUser(), getUser()]);
  ok(a === b && dbCalls.join() === 'tok1', '同请求多次调用 → 同一个结果，只查一次库；传的是 token 字符串（修前传的是整个 cookie 对象）');
  jar = {};
  ok((await mkReq()()) === null && dbCalls.length === 1, '未登录：显式 null，不拿 undefined 去查库');
});

await T('MFW-264 / MFW-276 核对无误：冒烟', async () => {
  const calls = [];
  const { api } = load('MFW-264', ['api'], { fetch: (u, o) => { calls.push([u, o]); return Promise.resolve('ok'); }, FIXED: Object.freeze({ headers: { accept: 'application/json' } }) });
  await api.product('p1');
  ok(calls[0][0] === '/api/p/p1' && calls[0][1].next.tags.join() === 'p:p1' && calls[0][1].headers.accept === 'application/json', 'MFW-264：同 key 同选项的集中工厂');
  const hh = h();
  const { Time } = load('MFW-276', ['Time'], { ...hookStubs(hh), setInterval: () => 1, clearInterval: () => {} });
  hh.mount(Time, { ts: Date.UTC(2026, 0, 2) });
  const el = hh.out();
  ok(el.type === 'time' && textOf(el) === '' && el.props.suppressHydrationWarning === true, 'MFW-276：首帧（SSR 与客户端水合）渲染空串');
  hh.flush();
  ok(textOf(hh.out()).length > 0, 'MFW-276：水合后 useEffect 再按本地时区渲染');
});

await T('MFW-265 assertBudget：预算表进代码 / 超预算抛错 / stop 必调', async () => {
  let metrics = {}; let stopped = 0; const spans = [];
  const { assertBudget, BUD } = load('MFW-265', ['assertBudget', 'BUD'], { startRenderSpan: (r) => { spans.push(r); return { stop: () => { stopped++; } }; }, renderApp: async () => metrics });
  metrics = { ttfbP95: 500, dbP95: 150 };
  ok((await assertBudget('list')) === metrics && stopped === 1 && spans[0] === 'list', '预算内：返回指标，span 已 stop');
  metrics = { ttfbP95: 500, dbP95: 210 };
  ok((await H.throws(() => assertBudget('list'))).includes('list 超预算') && stopped === 2, 'DB P95 超预算：抛错（修前 rowte 未定义）');
  metrics = { ttfbP95: 280, dbP95: 9999 };
  await assertBudget('marketing');
  ok(true, '营销页不设 DB 预算：只看 TTFB');
  metrics = { ttfbP95: 950, dbP95: 10 };
  ok((await H.throws(() => assertBudget('search'))).includes('900'), '搜索页 TTFB 超 900ms 抛错');
  ok(JSON.stringify(BUD.list) === '{"ttfb":600,"dbMs":200}' && BUD.search.ttfb === 900 && BUD.marketing.ttfb === 300, '预算表与答句一致');
});

await T('MFW-266 getWithGuard：未过期直回 / 逻辑过期回旧值并后台刷新 / 跨实例单飞', async () => {
  let now = 1_000_000;
  const mkEnv = () => {
    const data = new Map(); const locks = new Map(); const log = []; const count = { set: 0, eval: 0 };
    const store = {
      get: async (k) => data.get(k),
      set: async (k, v, ...rest) => { data.set(k, v); log.push(['set', k, rest.join()]); },
    };
    const redis = {
      set: async (k, v) => { count.set++; if (locks.has(k)) return null; locks.set(k, v); return 'OK'; },
      eval: async (script, n, key, arg) => { count.eval++; if (locks.get(key) === arg) { locks.delete(key); return 1; } return 0; },
    };
    return { data, locks, log, count, store, redis };
  };
  const mk = (env, extra = {}) => load('MFW-266', ['getWithGuard'], { store: env.store, redis: env.redis, Date: { now: () => now }, ...extra }).getWithGuard;
  const env = mkEnv(); const get = mk(env); let fetched = 0;
  const v1 = await get('k', async () => { fetched++; return 'fresh'; }, { ttl: 60_000 });
  ok(v1 === 'fresh' && fetched === 1 && env.locks.size === 0, '冷启动：抢到锁重建，完成后释放');
  ok(env.log[0][1] === 'k' && env.log[0][2] === 'PX,120000' && env.data.get('k').exp === now + 60_000, '物理 TTL 是逻辑 TTL 的 2 倍');
  const v2 = await get('k', async () => { fetched++; return 'should-not'; });
  ok(v2 === 'fresh' && fetched === 1 && env.count.set === 1, '逻辑未过期：直接回，不碰锁');
  now += 61_000;
  let release;
  const bg = get('k', () => { fetched++; return new Promise((r) => { release = () => r('renewed'); }); });
  let settled = false; bg.then(() => { settled = true; });
  await tick();
  ok(settled && (await bg) === 'fresh' && fetched === 2, '逻辑过期：立即回旧值，同时后台刷新（修前抢到锁的请求会阻塞等重建）');
  release(); await tick();
  ok(env.data.get('k').data === 'renewed' && env.locks.size === 0, '后台刷新写入新值并释放锁');
  ok((await get('k', async () => 'x')) === 'renewed', '刷新后回新值');
  now += 61_000;
  const r = await get('k', async () => { throw new Error('db down'); });
  ok(r === 'renewed' && H.noUnhandled.length === 0, '后台刷新失败：旧值照回，不产生未处理拒绝');
  // 抢锁失败 + 没有旧值：等重建结果
  const env2 = mkEnv(); const get2 = mk(env2);
  env2.locks.set('lock:q', 'other-instance');
  setTimeout(() => { env2.data.set('q', { data: 'from-peer', exp: now + 60_000 }); }, 120);
  let me = 0;
  const w = await get2('q', async () => { me++; return 'mine'; });
  ok(w === 'from-peer' && me === 0, '抢锁失败：不自己重建，轮询等对方写完');
  // 等待有上限
  const env3 = mkEnv(); let n3 = 1_000_000;
  const get3 = load('MFW-266', ['getWithGuard'], { store: env3.store, redis: env3.redis, Date: { now: () => n3 }, setTimeout: (fn, ms) => { n3 += ms; fn(); return 1; } }).getWithGuard;
  env3.locks.set('lock:t', 'other-instance');
  ok((await H.throws(() => get3('t', async () => 'x'))).includes('cache refill timeout'), '等待超上限：报错而不是永久挂起（修前 waitForRefill 未定义）');
  // 并发未命中：只重建一次
  const env4 = mkEnv(); const get4 = mk(env4); let built = 0; let rel4;
  const fetcher = () => { built++; return new Promise((r) => { rel4 = () => r('built-once'); }); };
  const [x, y] = [get4('c', fetcher), get4('c', fetcher)];
  await tick(); rel4();
  ok((await x) === 'built-once' && (await y) === 'built-once' && built === 1, '并发冷启动：单飞，只打一次下游');
});

await T('MFW-268 withGovernance：缓存 / 单飞 / 令牌桶 / 礼貌重试 / 降级链', async () => {
  let now = 1_000_000; const sleeps = [];
  const bucket = new Map(); const stale = new Map();
  const cache = { forScope: () => ({ get: (k) => bucket.get(k), set: (k, v) => bucket.set(k, v) }), stale: (k) => stale.get(k) };
  let mode = 'ok'; let fxCalls = 0; let flakyLeft = 0;
  const thirdParty = { fx: async () => { fxCalls++; if (mode === 'fail') throw Object.assign(new Error('503'), { status: 503, retryAfterMs: 1 }); if (mode === 'flaky' && flakyLeft-- > 0) throw Object.assign(new Error('429'), { status: 429, retryAfterMs: 1 }); if (mode === 'nope') throw Object.assign(new Error('404'), { status: 404 }); return { rate: 1.1 }; } };
  const { getRate, withGovernance } = load('MFW-268', ['getRate', 'withGovernance'], { cache, thirdParty, FX_DEFAULT: { rate: 1 }, setTimeout: (fn, ms) => { sleeps.push(ms); fn(); return 1; }, Date: { now: () => now } });
  ok(JSON.stringify(await getRate('d1')) === '{"rate":1.1}' && fxCalls === 1, '首次取数');
  await getRate('d1');
  ok(fxCalls === 1 && bucket.get('fx:d1').value.rate === 1.1, 'TTL 内复用缓存');
  now += 300_001;
  const [a, b] = [getRate('d2'), getRate('d2')];
  ok(JSON.stringify(await a) === JSON.stringify(await b) && fxCalls === 2, '并发同 key 单飞：只打一次');
  mode = 'fail'; stale.set('fx:d3', { rate: 0.5 });
  ok(JSON.stringify(await getRate('d3')) === '{"rate":0.5}', '重试用尽 → 降级链：最近缓存');
  mode = 'flaky'; flakyLeft = 2; sleeps.length = 0;
  const before = fxCalls;
  ok(JSON.stringify(await getRate('d4')) === '{"rate":1.1}' && fxCalls - before === 3 && sleeps.join() === '1,1', '5xx / 429：重试 2 次后成功，间隔尊重 Retry-After');
  mode = 'nope'; stale.delete('fx:d5'); sleeps.length = 0;
  const before2 = fxCalls;
  ok(JSON.stringify(await getRate('d5')) === '{"rate":1}' && fxCalls - before2 === 1 && sleeps.length === 0, '不可重试的错误（404）直接走降级：常量默认值');
  mode = 'ok';
  const tk = async (k) => withGovernance('tk:' + k, { fetch: async () => k, ttl: 0, rate: { capacity: 2, per: 's' } });
  sleeps.length = 0;
  await tk('a'); await tk('b');
  ok(sleeps.length === 0, '令牌桶容量 2：前两次直接拿令牌');
  await tk('c');
  ok(sleeps.length === 1 && sleeps[0] === 500, '桶空：按回填速率等 500ms（每秒回填 2 个）');
});

await T('MFW-269 模块级单例：三种生命周期分级（不在加载时求值）', async () => {
  const als = { getStore: () => 'req-store' }; const redisClient = { tag: 'redis' };
  const m = load('MFW-269', ['sessionCache', 'getSharedCache', 'getRequestScope', 'COMPILED'], { als, redisClient });
  ok(m.sessionCache instanceof Map && m.getSharedCache() === redisClient && m.getRequestScope() === 'req-store', '共享 → 外部存储；请求级 → ALS（修前重复声明 sessionCache 是语法错）');
  ok(Object.isFrozen(m.COMPILED) && JSON.stringify(m.COMPILED) === '{}', '构建期物化：只读常量');
  const m2 = load('MFW-269', ['COMPILED'], { process: { env: { COMPILED_JSON: '{"v":7}' } } });
  ok(m2.COMPILED.v === 7, '物化内容由构建期注入');
});

await T('MFW-275 zod schema：显式导入 zod', async () => {
  const rec = [];
  const mk = () => { const c = { min: (n) => { rec.push(['min', n]); return c; }, int: () => { rec.push(['int']); return c; }, email: () => { rec.push(['email']); return 'EMAIL'; } }; return () => c; };
  const { schema } = load('MFW-275', ['schema'], { require: ext({ zod: { z: { object: (shape) => ({ shape }), string: mk(), number: mk() } } }) });
  ok(schema.shape.email === 'EMAIL' && rec.some((r) => r[0] === 'int') && rec.some((r) => r[0] === 'min' && r[1] === 1), 'email / int / min(1) 都落在同一 schema 上');
});

await T('MFW-285 优雅停机：先 goaway 再排水 / 出错也要退出', async () => {
  const TAIL = "module.exports.isReady = () => ready";
  const mk = (drainImpl) => {
    const handlers = {}; const order = []; const exits = [];
    const isReady = load('MFW-285', [], {
      process: { on: (t, fn) => { handlers[t] = fn; }, exit: (c) => exits.push(c) },
      wsServer: { broadcastGoaway: () => order.push('goaway') },
      drainInflight: async (ms) => { order.push('drain:' + ms); await drainImpl(); },
      pool: { end: async () => { order.push('pool'); } },
    }, TAIL).isReady;
    return { handlers, order, exits, isReady };
  };
  const good = mk(async () => {});
  ok(typeof good.handlers.SIGTERM === 'function' && good.isReady() === true, '注册 SIGTERM 处理');
  await good.handlers.SIGTERM();
  ok(good.order.join() === 'goaway,drain:30000,pool', '顺序：摘流 → 长连接 goaway → 在途排水 → 关连接池（修前先排水再 goaway，WS/SSE 永不结束会把 30s 等满）');
  ok(good.exits.join() === '0' && good.isReady() === false, 'exit 0，且 readiness 已摘流');
  const bad = mk(async () => { throw new Error('drain failed'); });
  await bad.handlers.SIGTERM();
  ok(bad.exits.join() === '1' && !bad.order.includes('pool'), '排水抛错：也要退出（exit 1），不能挂着等 SIGKILL');
});

await T('MFW-289 loadWithFallback：主源先试 → 备用源逐个降级 → 全失败才 reject', async () => {
  const els = [];
  const document = { createElement: () => { const el = {}; els.push(el); return el; }, head: { appendChild: (el) => { el.appended = true; } } };
  const { loadWithFallback } = load('MFW-289', ['loadWithFallback'], { document });
  let done = null;
  const p = loadWithFallback('/main.js', ['/bak1.js', '/bak2.js']);
  p.then(() => { done = 'ok'; }, (e) => { done = e.message; });
  ok(els.length === 1 && els[0].src === '/main.js' && els[0].appended, '先加载主源（修前 src 参数没用上）');
  els[0].onerror(new Error('cdn down'));
  ok(els.length === 2 && els[1].src === '/bak1.js', '主源失败：换第一个备用源');
  els[1].onerror(new Error('backup down'));
  ok(els.length === 3 && els[2].src === '/bak2.js', '再失败：换下一个');
  els[2].onload();
  await tick();
  ok(done === 'ok', '成功 resolve');
  const p2 = loadWithFallback('/x.js', []); p2.catch(() => {});
  els.at(-1).onerror(new Error('x'));
  ok((await p2.then(() => '', (e) => e.message)) === 'all sources failed: /x.js', '全部失败：reject 并带出整条链（修前 reject 的是 undefined）');
  const p3 = loadWithFallback('/a.js', ['/b.js']); p3.catch(() => {});
  const n0 = els.length;
  els.at(-1).onerror(new Error('a')); els.at(-1).onerror(new Error('b'));
  ok((await p3.then(() => '', (e) => e.message)).includes('/a.js, /b.js') && els.length === n0 + 1, '逐个尝试后终止，不死循环');
});

await T('MFW-292 rotateRefresh：使用即轮换 / 宽限窗内重放幂等 / 超窗全家吊销', async () => {
  const mk = () => {
    let now = 1_000_000; const data = new Map(); const issued = []; const revoked = [];
    const store = {
      get: async (k) => data.get(k),
      set: async (k, v, ...rest) => { if (rest[0] === 'NX' && data.has(k)) return null; data.set(k, v); return 'OK'; },
    };
    const m = load('MFW-292', ['rotateRefresh'], {
      store, Date: { now: () => now }, hash: (t) => 'h:' + t,
      issueNewPair: (uid, ua) => { const pair = { access: 'a' + issued.length, refresh: 'r' + issued.length, ua }; issued.push(pair); return pair; },
      revokeFamily: (uid) => { revoked.push(uid); return { revoked: uid }; },
      forceReloginAll: () => ({ relogin: true }),
    });
    return { ...m, data, issued, revoked, advance: (ms) => { now += ms; } };
  };
  const e1 = mk();
  ok(JSON.stringify(await e1.rotateRefresh('ghost', 'ua')) === '{"relogin":true}', '未知 token');
  e1.data.set('rt:h:t1', { userId: 'u1' });
  const first = await e1.rotateRefresh('t1', 'ua');
  ok(first.access === 'a0' && e1.data.get('rt-used:h:t1') > 0, '首次使用：轮换出新对，并原子标记旧 token 已用');
  const again = await e1.rotateRefresh('t1', 'ua');
  ok(again === e1.issued[0] && e1.issued.length === 1 && e1.revoked.length === 0, '3 秒内重放（网络重试）：回放同一对，不再签发新对');
  e1.advance(3001);
  const late = await e1.rotateRefresh('t1', 'ua');
  ok(JSON.stringify(late) === '{"revoked":"u1"}' && e1.issued.length === 1, '超过宽限窗：视为被盗，全家吊销');
  const e2 = mk(); e2.data.set('rt:h:t2', { userId: 'u2' });
  const [p1, p2] = [e2.rotateRefresh('t2', 'ua'), e2.rotateRefresh('t2', 'ua')];
  ok((await p1) === (await p2) && e2.issued.length === 1 && e2.revoked.length === 0, '并发同 token：只有一个赢，另一个回放同一对');
  const e3 = mk(); e3.data.set('rt:h:t3', { userId: 'u3' });
  e3.data.set('rt-used:h:t3', 1_000_000 - 10);
  setTimeout(() => { e3.data.set('rt-replay:h:t3', { access: 'late', refresh: 'late-r' }); }, 120);
  ok(JSON.stringify(await e3.rotateRefresh('t3', 'ua')) === '{"access":"late","refresh":"late-r"}' && e3.issued.length === 0, '重放时结果还没写完：轮询等待，不新签');
});

await T('MFW-316 runGuarded：时间片锁 / 重复触发跳过 / 失败重试有上限且入审计', async () => {
  const mk = (allow) => {
    let now = 1_000_000; const sets = []; const rows = [];
    const m = load('MFW-316', ['runGuarded'], {
      redis: { set: async (...a) => { sets.push(a); return allow ? 'OK' : null; } },
      audit: { append: async (r) => { rows.push(r); } }, Date: { now: () => now },
    });
    return { ...m, sets, rows };
  };
  let runs = 0;
  const e1 = mk(true);
  const r1 = await e1.runGuarded('nightly', async () => { runs++; return [1, 2, 3]; }, { lockTtl: 600_000 });
  ok(JSON.stringify(r1) === '{"ok":true,"rows":3}' && runs === 1, '拿到锁：执行任务');
  ok(e1.sets[0][0] === 'cron:nightly:1' && e1.sets[0].slice(1).join() === '1,NX,PX,600000', '锁 key 带时间片 floor(now / 片长)（修前 now / slotOf 都未定义），NX + PX');
  ok(e1.rows.length === 1 && e1.rows[0].ok === true && e1.rows[0].rows === 3 && e1.rows[0].attempt === 0, '审计记输入摘要与结果行数');
  const e2 = mk(false);
  const r2 = await e2.runGuarded('nightly', async () => { runs++; return 1; });
  ok(JSON.stringify(r2) === '{"skipped":"already-running"}' && runs === 1, '同一时间片已有实例在跑：直接跳过');
  let n = 0;
  const r3 = await e1.runGuarded('flaky', async () => { n++; if (n < 3) throw new Error('transient ' + n); return 42; });
  ok(r3.ok === true && r3.rows === 42 && n === 3, '失败后重试，直到成功');
  ok(e1.rows.filter((r) => r.name === 'flaky').map((r) => r.attempt + ':' + r.ok).join() === '0:false,1:false,2:true', '每次尝试都入审计');
  let m = 0;
  const r4 = await e1.runGuarded('dead', async () => { m++; throw new Error('always'); });
  ok(JSON.stringify(r4) === '{"ok":false,"error":"always"}' && m === 3, '重试到上限（默认 2 次）后放弃：一共执行 3 次');
});

await T('MFW-326 gatherWithDeps：分级摘除 / 预算内竞速 / 失败也走占位', async () => {
  const timers = [];
  const { gatherWithDeps, PLACEHOLDER, TIER } = load('MFW-326', ['gatherWithDeps', 'PLACEHOLDER', 'TIER'], {
    probe: { isDown: (n) => n === 'rec' },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; },
  });
  const called = [];
  const items = [
    ['price', () => { called.push('price'); return new Promise(() => {}); }],
    ['stock', () => { called.push('stock'); return Promise.resolve({ n: 3 }); }],
    ['rec', () => { called.push('rec'); return Promise.resolve(['r1']); }],
  ];
  let done = null; gatherWithDeps(items, 800).then((v) => { done = v; });
  await tick();
  ok(called.join() === 'price,stock' && done === null, '拨测不健康的非核心依赖直接摘除；核心依赖不摘');
  const t = timers.find((x) => x.ms === 800 && !x.cleared);
  ok(t !== undefined, '慢依赖挂了预算定时器');
  t.fn();
  await tick();
  ok(JSON.stringify(done) === JSON.stringify({ price: null, stock: { n: 3 }, rec: [] }), '超预算的段落走占位，其余照常（修前参数解构写成字符串字面量，整段是语法错）');
  ok(PLACEHOLDER.price === null && TIER.price === 'core', '分级表与占位表');
  let done2; gatherWithDeps([['comment', () => Promise.reject(new Error('boom'))]], 800).then((v) => { done2 = v; });
  await tick();
  ok(JSON.stringify(done2) === '{"comment":[]}' && H.noUnhandled.length === 0, '依赖失败：回占位，不产生未处理拒绝');
});

await T('MFW-331 登出清 cookie：矩阵驱动 / 偏好类保留', async () => {
  const { logoutSetCookie } = load('MFW-331', ['logoutSetCookie'], { domainAttr: (n) => (n.startsWith('_s') ? 'Domain=.app.com; Secure; HttpOnly' : '') });
  const matrix = [{ name: 'sid', 目的: '会话' }, { name: '_s_rt', 目的: '刷新' }, { name: 'theme', 目的: '偏好' }];
  const out = logoutSetCookie(matrix);
  ok(out.join('|') === 'sid=; Max-Age=0; Path=/; |_s_rt=; Max-Age=0; Path=/; Domain=.app.com; Secure; HttpOnly', '枚举删除业务 cookie，偏好类不动');
  ok(load('MFW-331', ['logoutSetCookie'], { domainAttr: () => '' }).logoutSetCookie([]).length === 0, '空矩阵');
});

await T('MFW-341 drill：信号 + MTTR 双条件 / 注入必清理', async () => {
  const mk = (m) => {
    const log = [];
    const { drill } = load('MFW-341', ['drill'], {
      cdn: { dropPercent: (t, p) => log.push('inject:' + t + ':' + p), restore: () => log.push('cleanup') },
      observe: async (ms) => { log.push('observe:' + ms); if (m instanceof Error) throw m; return m; },
      fileRunbookPR: async (r) => { log.push('pr:' + JSON.stringify(r)); },
    });
    return { drill, log };
  };
  const good = mk({ t0: 0, at: 30_000, probeBlocked: true, userVisible5xx: 0 });
  ok(JSON.stringify(await good.drill('halfShip')) === '{"ok":true,"mttr":30000}', '信号命中且 MTTR 达标');
  ok(good.log.join() === 'inject:chunks:30,observe:120000,cleanup,pr:{"name":"halfShip","ok":true,"mttr":30000}', '注入 → 观测 → 清理 → Runbook PR');
  const slow = mk({ t0: 0, at: 90_000, probeBlocked: true, userVisible5xx: 0 });
  ok((await slow.drill('halfShip')).ok === false, 'MTTR 超 60s 目标：演练不通过（修前 s.mttr 没用上）');
  const badSignal = mk({ t0: 0, at: 10_000, probeBlocked: false, userVisible5xx: 3 });
  ok((await badSignal.drill('halfShip')).ok === false, '预期信号不命中：不通过');
  const boom = mk(new Error('otel down'));
  ok((await H.throws(() => boom.drill('halfShip'))).includes('otel down') && boom.log.includes('cleanup'), '观测抛错：故障注入仍然清理');
  ok((await H.throws(() => good.drill('nope'))).includes('unknown scenario'), '未知演练景：明确报错');
});

await T('MFW-345 sunsetGate：到期前 7 天关键调用方 → 自动提案延期', async () => {
  const DAY = 86_400_000; const sunset = 100 * DAY;
  const mk = (rules) => load('MFW-345', ['sunsetGate'], {
    RULES: rules, dateOf: (d) => d,
    passThrough: () => ({ kind: 'pass' }),
    attachSunsetHeaders: (rule) => ({ kind: 'sunset-header', route: rule.route }),
    autoProposeExtend: (x) => ({ kind: 'propose', by: x.by.map((c) => c.id) }),
    gone410WithDoc: (rule) => ({ kind: '410', to: rule.successor }),
  }).sunsetGate;
  const gate = mk({ '/v1/orders': { route: '/v1/orders', sunsetAt: sunset, successor: '/v2/orders' } });
  ok(gate('/v2/orders', { now: 0 }).kind === 'pass', '未声明弃用的路由：正常放行（修前 rule 未定义）');
  ok(gate('/v1/orders', { now: sunset - 30 * DAY }).kind === 'sunset-header', '离到期还远：附 Sunset 头');
  const critical = [{ id: 'svc-a', tier: 2, seen7d: true }, { id: 'bot', tier: 1, seen7d: true }, { id: 'old', tier: 2, seen7d: false }];
  const r = gate('/v1/orders', { now: sunset - 6 * DAY, callers: critical });
  ok(r.kind === 'propose' && r.by.join() === 'svc-a', '到期前 7 天内仍有关键调用方：自动提案延期，清单只含在用的关键方');
  ok(gate('/v1/orders', { now: sunset - 6 * DAY }).kind === 'sunset-header', '没有关键调用方：按期推进（callers 缺省不抛错）');
  ok(gate('/v1/orders', { now: sunset + 1 }).kind === '410', '到期且无人反对：410 + 文档跳转');
  ok(gate('/v1/orders', { now: sunset + 1, callers: critical }).kind === 'propose', '到期但关键调用方还在：先提案延期');
});

await T('MFW-346 probe：内容断言 / P0 两连败才告警 / 维护窗静默', async () => {
  const mk = () => {
    const esc = []; const covered = []; const regionsHit = []; const state = { results: {}, maint: false };
    const { probe } = load('MFW-346', ['probe'], {
      runInRegion: async (rg, fn) => { regionsHit.push(rg); return fn(); },
      browser: { cover: async (steps) => { covered.push(steps); return state.results[regionsHit.at(-1)] ? { ok: true } : { ok: false, step: 'checkout' }; } },
      shellHas: (s) => ({ has: s }),
      slaOf: (route) => (route === '/pay' ? 'P0' : 'P1'),
      inMaintenanceWindow: () => state.maint,
      escalate: async (x) => { esc.push(x); },
    });
    return { probe, esc, covered, regionsHit, state };
  };
  const e = mk();
  const site = { route: '/pay' };
  e.state.results = { us: false, eu: false, ap: false };
  await e.probe(site);
  ok(e.esc.length === 0 && [...e.regionsHit].sort().join() === 'ap,eu,us', '三个 region 并发拨测；首败不告警（修前失败分支引用未定义的 s，直接 ReferenceError）');
  ok(e.covered[0][1].has === '[data-testid=price]', '断言带内容标记（防骨架假绿）');
  await e.probe(site);
  ok(e.esc.length === 3 && e.esc.every((x) => x.level === 'P0' && x.streak === 2 && x.kind === 'checkout'), 'P0 路径 2 连败即 page');
  e.state.results = { us: true, eu: false, ap: false };
  await e.probe(site);
  ok(e.esc.length === 5, 'us 恢复：它的连续计数清零，不再告警');
  e.state.results = { us: false, eu: false, ap: false };
  await e.probe(site);
  ok(e.esc.length === 7 && e.esc.slice(5).every((x) => x.region !== 'us'), 'us 重新从 1 连败数起，这次不告警');
  const site2 = { route: '/about' };
  e.state.results = { us: false, eu: true, ap: true };
  await e.probe(site2); await e.probe(site2);
  ok(e.esc.length === 7, '非 P0 路径两次失败不告警');
  await e.probe(site2);
  ok(e.esc.length === 8 && e.esc[7].level === 'P1' && e.esc[7].streak === 3, '非 P0 路径 3 连败才判死');
  e.state.maint = true;
  await e.probe(site2);
  ok(e.esc.length === 8, '维护窗静默');
});

await T('MFW-347 orderClause：白名单列 / 未知键与原型键都 400 / 有返回值', async () => {
  const sql = (strings, ...vals) => ({ text: strings.join('?'), vals });
  sql.ident = (s) => ({ ident: s });
  const { orderClause } = load('MFW-347', ['orderClause'], { sql });
  const q1 = orderClause({ sort: 'price' }, 'asc');
  ok(q1.vals[0].ident === 'price_cents' && q1.text === 'ORDER BY ? ?' && q1.vals[1].text === 'ASC', 'price → price_cents ASC');
  ok(orderClause({ sort: 'created' }, 'desc').vals[1].text === 'DESC' && orderClause({ sort: 'created' }, 'bogus').vals[1].text === 'DESC', '方向枚举：非 asc 一律 DESC');
  for (const key of ['salary', 'constructor', '__proto__', 'toString', undefined]) {
    let got;
    try { orderClause({ sort: key }, 'asc'); } catch (e) { got = e; }
    ok(got instanceof Error && got.status === 400 && got.message.includes('unknown sort key'), `未知键 ${key} → 400（修前 \`sort in SORTABLE\` 被原型键绕过）`);
  }
});

await T('MFW-352 CPU 预算：cpuUsage 差分 / 两级处置 / 禁入路由', async () => {
  const mk = (usage, env) => {
    const warns = []; const inc = []; const cpuArgs = [];
    const m = load('MFW-352', ['renderWithBudget', 'CPU_BUDGET'], {
      process: { cpuUsage: (prev) => { cpuArgs.push(prev); return usage(); }, env: { NODE_ENV: env } },
      console: { warn: (s) => warns.push(s) }, profileLink: (r) => 'profile://' + r, metrics: { overBudget: { inc: (x) => inc.push(x) } },
    });
    return { ...m, warns, inc, cpuArgs };
  };
  let rendered = 0;
  const dev = mk(() => ({ user: 6_000, system: 0 }), 'development');
  ok(JSON.stringify(await dev.renderWithBudget('/report', async () => { rendered++; })) === '{"deferred":true}' && rendered === 0, '预算表判死的路由：直接排入异步段，不渲染');
  await dev.renderWithBudget('/', async () => 'home');
  ok(dev.warns.length === 1 && dev.warns[0].includes('profile:///') && dev.warns[0].includes('6.0ms'), 'dev：超 5ms 预算 → 警告 + profile 链接');
  await dev.renderWithBudget('/list', async () => 'list');
  ok(dev.warns.length === 1 && dev.cpuArgs.length === 4 && dev.cpuArgs[0] === undefined && dev.cpuArgs[1] !== undefined, '预算内不警告；process.cpuUsage(start) 做差分');
  const prod = mk(() => ({ user: 30_000, system: 5_000 }), 'production');
  await prod.renderWithBudget('/list', async () => 'list');
  ok(prod.warns.length === 0 && prod.inc.length === 1 && prod.inc[0].route === '/list', 'prod：超 20ms 预算 → 上报降级指标');
  ok(dev.CPU_BUDGET['/'] === 5 && dev.CPU_BUDGET['/list'] === 20 && dev.CPU_BUDGET['/report'] === null, '预算表');
});

await T('MFW-361 loadDashboard：三源信号合一 / 每支独立预算 / 失败兜底', async () => {
  if (typeof AbortSignal.any !== 'function' || typeof AbortSignal.timeout !== 'function') { ok(false, 'Node 版本不支持 AbortSignal.any / timeout'); return; }
  const seen = [];
  const fetchWith = (url, { signal }) => { seen.push([url, signal]); return url.includes('price') ? Promise.resolve({ p: 1 }) : Promise.reject(new Error('rec down')); };
  const { loadDashboard } = load('MFW-361', ['loadDashboard'], { fetchWith, unwrapOrStale: (r) => (r.status === 'fulfilled' ? r.value : 'stale'), REC_FALLBACK: ['fallback'] });
  const ac = new AbortController();
  const out = await loadDashboard('i1', { reqSignal: ac.signal });
  ok(JSON.stringify(out) === JSON.stringify({ price: { p: 1 }, recs: ['fallback'] }), '非核心依赖失败 → 兜底值');
  ok(seen.length === 2 && seen.every(([, s]) => s instanceof AbortSignal && s.aborted === false), '每支都拿到合并后的 AbortSignal');
  const ac2 = new AbortController();
  const p = loadDashboard('i2', { reqSignal: ac2.signal });
  ac2.abort();
  await p;
  ok(seen[2][1].aborted && seen[3][1].aborted, '请求取消 → 两支信号一起 abort（请求结束，在途 IO 必须终结）');
  let threw = false;
  try { await loadDashboard('i3'); } catch { threw = true; }
  ok(!threw, '不传 reqSignal 也能用（修前引号错位，整段是语法错）');
  const m2 = load('MFW-361', ['loadDashboard'], { fetchWith: () => Promise.reject(new Error('down')), unwrapOrStale: (r) => (r.status === 'fulfilled' ? r.value : 'stale'), REC_FALLBACK: [] }).loadDashboard;
  ok(JSON.stringify(await m2('i5')) === JSON.stringify({ price: 'stale', recs: [] }), '核心依赖失败 → 回旧值');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

await T('MFW-362 跨实例重建锁：fence 条件写 / 等待者不空转 / 超时自愈', async () => {
  const mk = ({ locks, onPoll, fail } = {}) => {
    let now = 1_000_000; const log = []; const data = new Map(); let i = 0;
    const run = load('MFW-362', ['rebuildWithFence'], {
      acquireBuildLock: async (k, ms) => { log.push('lock:' + k + ':' + ms); return locks[i++]; },
      rebuildSlowly: async (k) => { log.push('rebuild'); if (fail) throw new Error('db down'); return 'fresh:' + k; },
      casWrite: async (k, v, o) => { log.push('cas:' + k + ':' + v + ':' + o.expectFence); },
      redis: { publish: async (ch) => { log.push('publish:' + ch); } },
      cache: { get: async (k) => { if (onPoll) onPoll(k, data); return data.get(k); } },
      Date: { now: () => now }, setTimeout: (fn, ms) => { now += ms; fn(); return 1; },
    }).rebuildWithFence;
    return { run, log, data };
  };
  const e1 = mk({ locks: [{ token: 7 }] });
  ok(await e1.run('hot') === 'fresh:hot', '抢到锁：自己重建');
  ok(e1.log.join() === 'lock:hot:10000,rebuild,cas:hot:fresh:hot:7,publish:done:hot', '重建后带 fence 条件写入，再通知等待者');
  const e2 = mk({ locks: [null] }); e2.data.set('k2', 'stale');
  ok(await e2.run('k2') === 'stale' && !e2.log.includes('rebuild'), '抢锁失败 + 有旧值：立即回旧值，不空转（修前解构 null 直接 TypeError）');
  let n3 = 0;
  const e3 = mk({ locks: [null], onPoll: (k, d) => { if (++n3 === 3) d.set(k, 'peer'); } });
  ok(await e3.run('k3') === 'peer' && !e3.log.includes('rebuild'), '抢锁失败 + 无旧值：退避轮询，对方写完即返回');
  let polls4 = 0;
  const e4 = mk({ locks: [null, { token: 9 }], onPoll: () => { polls4++; } });
  ok(await e4.run('k4') === 'fresh:k4' && polls4 === 50 && e4.log.filter((l) => l.startsWith('lock:')).length === 2, '等待超 15s：自愈，重新抢锁自己重建（300ms × 50 次）');
  const e5 = mk({ locks: [{ token: 1 }], fail: true });
  ok((await H.throws(() => e5.run('k5'))).includes('db down') && !e5.log.includes('publish:done:k5'), '重建失败：错误上抛，不发完成通知');
});

await T('MFW-366 normalizeFilters：先判模式再裁参 / 透明提示 / URL 回写', async () => {
  const toasts = []; const rs = [];
  const { normalizeFilters } = load('MFW-366', ['normalizeFilters'], { toastOnce: (m) => toasts.push(m), history: { replaceState: (...a) => rs.push(a) }, typed: (x) => x });
  const out = normalizeFilters('view=chart&export=csv&page=3');
  ok(JSON.stringify(out) === JSON.stringify({ view: 'chart' }), 'chart 态：export 与 page 被裁掉');
  ok(toasts[0] === '已忽略：export、page（chart 视图不支持）', '被丢弃的参数给一次性提示（修前 dropped 未定义）');
  ok(rs[0][0] === null && rs[0][1] === '' && rs[0][2] === '?view=chart', 'replaceState(null, "", url) 回写归一后的 URL');
  ok(JSON.stringify(normalizeFilters('view=list&page=abc')) === JSON.stringify({ view: 'list', page: 1 }) && toasts.length === 1, 'list 态：页码归一，不误报');
  const big = normalizeFilters('page=5000');
  ok(big.page === 1000 && big.view === 'list', '缺省模式 list；页码上限 1000');
  ok(JSON.stringify(normalizeFilters('view=bogus&export=csv')) === JSON.stringify({ view: 'list', export: 'csv' }), '非法模式归一到 list，合法参数保留');
  ok(!('page' in normalizeFilters('view=list&q=x')), '没传 page 时不凭空加');
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const q = new URLSearchParams(); const pool = ['view', 'export', 'page', 'q', 'sort'];
    for (let k = 0; k < 2; k++) q.set(pool[Math.floor(Math.random() * pool.length)], ['chart', 'list', 'x', '0', '-5', '99999', ''][Math.floor(Math.random() * 7)]);
    const r = normalizeFilters(q.toString());
    const legal = (r.view === 'list' || r.view === 'chart') && (r.view !== 'chart' || (!('export' in r) && !('page' in r))) && (!('page' in r) || (r.page >= 1 && r.page <= 1000));
    if (!legal) bad++;
  }
  ok(bad === 0 && rs.length === 305, '300 组随机参数：输出全部落在合法集');
});

await T('MFW-373 withIdempotency：三态 / 抢占执行 / 失败可同 key 重试', async () => {
  const mk = (initial, preClaimed = []) => {
    const data = new Map(initial ? [initial] : []); const log = []; const claimed = new Set(preClaimed);
    const run = load('MFW-373', ['withIdempotency'], {
      idem: { get: async (k) => data.get(k) },
      claim: async (k, ttl, f) => { log.push('claim:' + k + ':' + ttl + ':' + f); if (claimed.has(k)) { data.set(k, { status: 'running' }); return false; } claimed.add(k); return true; },
      fp: (req) => req.fp,
      fpMismatch: (req, rec) => rec.fp !== undefined && rec.fp !== req.fp,
      replay: (rec) => ({ replayed: rec.result }),
      attachWatcher: async (rec) => ({ watching: rec?.status }),
      reject422: () => ({ status: 422 }),
      save: async (k, r, ttl) => { log.push('save:' + k + ':' + ttl); data.set(k, { status: 'done', result: r, fp: 'h1' }); },
      markRetryable: async (k) => { log.push('retryable:' + k); claimed.delete(k); data.set(k, { status: 'failed', fp: 'h1' }); },
    }).withIdempotency;
    return { run, log, data };
  };
  const req = { fp: 'h1' };
  const e1 = mk(['k', { status: 'done', result: 42 }]);
  ok(JSON.stringify(await e1.run('k', req, async () => 1)) === '{"replayed":42}' && e1.log.length === 0, '已完成：重放首次结果，不再执行');
  const e2 = mk(['k', { status: 'running' }]);
  ok(JSON.stringify(await e2.run('k', req, async () => 1)) === '{"watching":"running"}', '进行中：并发同 key 合并，当观察者');
  const e3 = mk(['k', { status: 'failed', fp: 'other' }]);
  ok(JSON.stringify(await e3.run('k', req, async () => 1)) === '{"status":422}' && e3.log.length === 0, '同 key 不同 payload：422 拒绝，不抢占');
  const e4 = mk();
  ok((await e4.run('order:1', req, async () => 'r1')) === 'r1' && e4.log.join() === 'claim:order:1:60000:h1,save:order:1:86400000', '首次：抢占执行并记指纹，结果与 key 绑定存 24h');
  ok(JSON.stringify(await e4.run('order:1', req, async () => 'again')) === '{"replayed":"r1"}', '重试同 key：拿到同一结果');
  let ran = 0;
  const e5 = mk();
  ok((await H.throws(() => e5.run('pay:9', req, async () => { ran++; throw new Error('gateway'); }))).includes('gateway') && e5.log.includes('retryable:pay:9'), '执行失败：释放占位，错误上抛');
  ok((await e5.run('pay:9', req, async () => { ran++; return 'ok-after-retry'; })) === 'ok-after-retry' && ran === 2, '同 key 可以重试');
  const e7 = mk(['busy', null], ['busy']);
  let dup = 0;
  ok(JSON.stringify(await e7.run('busy', req, async () => { dup++; })) === '{"watching":"running"}' && dup === 0, '没抢到执行权（修前忽略 claim 结果会重复执行）：当观察者');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(23);
})();
