// g162 行为断言 A 段：JS 10 张（JS-361、362、366、368、371、372、373、378、379、385）：3 张改动（JS-366、368、385）+ 7 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g162a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：带自增 id，clearTimeout 按 id 摘掉；runAll 跑完当前队列，runWhere 按条件挑出来跑
const timerKit = () => {
  const q = []; let seq = 0;
  const setTimeout = (fn, ms = 0) => { const t = { id: ++seq, fn, ms }; q.push(t); return t.id; };
  const clearTimeout = (id) => { const i = q.findIndex((t) => t.id === id); if (i >= 0) q.splice(i, 1); };
  const run = (list) => { for (const t of list) { q.splice(q.indexOf(t), 1); t.fn(); } return list.length; };
  return { q, setTimeout, clearTimeout, runWhere: (pred) => run(q.filter(pred)), runAll: () => run(q.slice()) };
};

(async () => {
await T('JS-361（未改，冒烟）allSettled 的部分失败策略', async () => {
  const c = cap(); const kit = timerKit(); let slow = false; let userFails = false;
  const api = {
    user: async () => { if (userFails) throw new Error('user down'); return 'u'; },
    summary: async () => 's',
    recommend: () => (slow ? new Promise(() => {}) : Promise.resolve('r')),
    activity: async () => 'a',
  };
  const m = load('JS-361', ['loadDashboard', 'withTimeout'], {
    console: c, api, setTimeout: kit.setTimeout,
    NAMES: ['recommend', 'activity'], zip: (keys, vals) => Object.fromEntries(keys.map((k, i) => [k, vals[i]])),
  });
  const r1 = await m.loadDashboard();
  ok(JSON.stringify(r1) === '{"user":"u","summary":"s","optional":[{"name":"recommend","data":"r"},{"name":"activity","data":"a"}]}', '全部成功：必须项按名字取，可选项带着任务名');
  kit.runAll();   // 第一轮留下的两个超时定时器（落进已经结束的 race）
  slow = true;
  const p2 = m.loadDashboard();
  await flush();
  ok(kit.q.length === 2 && kit.q[0].ms === 3000 && kit.q[1].ms === 2000, '两个可选请求各带一个超时');
  kit.runWhere((t) => t.ms === 3000);
  const r2 = await p2;
  ok(r2.optional[0].name === 'recommend' && r2.optional[0].retryable === true && r2.optional[0].error.message === 'timeout' && r2.optional[1].data === 'a', '推荐位超时：记下错误、标成可重试；活动位照常');
  ok(c.logs.length === 0, '没有输出');
  kit.runAll();
  ok((await m.withTimeout(Promise.resolve('v'), 100)) === 'v', 'withTimeout：没超时就拿业务结果');
  let err = null; m.withTimeout(new Promise(() => {}), 50).catch((e) => { err = e; });
  await flush(); kit.runWhere((t) => t.ms === 50); await flush();
  ok(err instanceof Error && err.message === 'timeout', '超时：拒绝');
  slow = false; userFails = true;
  ok((await H.throws(() => m.loadDashboard())) === 'user down', '必须项失败：整体失败（不降级）');
});

await T('JS-362（未改，冒烟）乐观更新与回滚', async () => {
  const c = cap(); const data = { 7: { liked: false, count: 10 } }; const patches = []; const toasts = []; const posts = [];
  let reply = async () => ({ count: 11 });
  const m = load('JS-362', ['optimisticLike'], {
    console: c, toast: (msg) => { toasts.push(msg); },
    store: { getItem: (id) => ({ ...data[id] }), patch: (id, p) => { patches.push(p); Object.assign(data[id], p); } },
    api: { post: async (url) => { posts.push(url); return reply(); } },
  });
  await m.optimisticLike(7);
  ok(posts.join() === '/like/7' && patches.length === 2 && patches[0].liked === true && patches[0].count === 11 && patches[1].count === 11 && data[7].liked === true, '先乐观改成已赞、计数加一，再按服务端返回校正');
  patches.length = 0; reply = async () => ({ count: 99 });
  await m.optimisticLike(7);
  ok(patches[1].count === 99 && data[7].count === 99, '服务端返回的数与本地不一样：以服务端为准');
  reply = async () => { throw new Error('500'); }; patches.length = 0;
  await m.optimisticLike(7);
  ok(patches.length === 2 && patches[1].liked === true && patches[1].count === 99 && toasts.join() === '点赞失败, 已恢复' && c.logs.length === 0, '失败：回滚到快照并提示');
});

await T('JS-366 倒计时（修前把服务端给的剩余秒数 serverRemaining 当成已有变量写在顶层，一加载就崩）', async () => {
  const c = cap(); const kit = timerKit(); let clock = 1000;
  const m = load('JS-366', ['countdown', 'startCountdown'], { console: c, setTimeout: kit.setTimeout, performance: { now: () => clock } });
  ok(c.logs.length === 0 && kit.q.length === 0 && typeof m.startCountdown === 'function', '加载时只定义函数，不起定时器');
  const ticks = []; const delays = [];
  m.startCountdown(3.2, (s) => { ticks.push(s); });
  ok(ticks.join() === '4' && kit.q.length === 1 && kit.q[0].ms === 200, '3.2 秒：先显示 4，等到下一个整秒边界（200ms 后）');
  let guardN = 0;
  while (kit.q.length && guardN++ < 30) { const t = kit.q.shift(); delays.push(t.ms); clock += t.ms + 0.5; t.fn(); }
  ok(ticks.join() === '4,3,2,1,0' && kit.q.length === 0, '逐秒递减到 0 就停');
  ok(delays.join() === '200,999.5,999.5,999.5', '每次等待的都是到边界的余数，不是固定的 1000：回调耗时不会累积成漂移');
  const ticks2 = []; m.startCountdown(10, (s) => { ticks2.push(s); });
  guardN = 0;
  while (kit.q.length && guardN++ < 40) { const t = kit.q.shift(); clock += t.ms + 0.5; t.fn(); }
  ok(ticks2.join() === '10,10,9,8,7,6,5,4,3,2,1,0' && kit.q.length === 0, '整秒开始：10 显示满一秒，再逐秒递减到 0（多出的那次是落在边界上的 0ms 补 tick，显示不变）');
  const ticks3 = []; m.countdown(clock - 500, (s) => { ticks3.push(s); });
  ok(ticks3.join() === '0' && kit.q.length === 0, '截止时间已经过去：直接显示 0，不再排定时器');
});

await T("JS-368 编辑权互斥（修前 lock.addEventListener('release') 是不存在的 API：Web Locks 的 Lock 没有任何事件，锁在回调返回的 Promise 落定时才释放，原写法永远不释放；readOnly 也没声明）", async () => {
  const c = cap(); const chans = []; const requests = []; const reloaded = []; let available = true;
  class BC { constructor(name) { this.name = name; chans.push(this); } postMessage() {} close() {} }
  // Lock 是个只有 name / mode 的只读对象：没有 addEventListener，也没有 release 方法
  const navigator = { locks: { request: (name, opts, cb) => { requests.push([name, opts]); const held = cb(available ? { name, mode: 'exclusive' } : null); return held === false ? Promise.resolve(false) : held; } } };
  const m = load('JS-368', ['acquireEditLock'], { console: c, navigator, BroadcastChannel: BC, reloadIfOpen: (id) => { reloaded.push(id); } },
    'globalThis.__s368 = { get readOnly() { return readOnly; }, get releaseEditLock() { return releaseEditLock; } };');   // 模块里的 let 要用 getter 才看得到实时值
  const state = globalThis.__s368;
  ok(chans.length === 1 && chans[0].name === 'docs' && state.readOnly === true && requests.length === 0, '加载时只建广播频道，没去抢锁');
  chans[0].onmessage({ data: { type: 'saved', docId: 'd1' } }); chans[0].onmessage({ data: { type: 'other', docId: 'd9' } });
  ok(reloaded.join() === 'd1', '收到 saved 才刷新对应的文档');
  let settled = false; const p = m.acquireEditLock('d1'); p.then(() => { settled = true; }, () => { settled = true; });
  ok(requests.length === 1 && requests[0][0] === 'doc-d1' && requests[0][1].ifAvailable === true, '按文档名抢锁，ifAvailable：抢不到不排队');
  ok(state.readOnly === false && typeof state.releaseEditLock === 'function' && settled === false, '抢到锁：进入可编辑；持有期间 request 的 Promise 一直挂着');
  state.releaseEditLock();
  ok(state.readOnly === true && state.releaseEditLock === null && (await p) === true, '主动放弃：回到只读，Promise 落定，锁随之释放');
  available = false;
  ok((await m.acquireEditLock('d1')) === false && state.readOnly === true, '没抢到：立即落定为 false，保持只读');
  ok(c.logs.length === 0, '没有输出');
  delete globalThis.__s368;
});

await T('JS-371（未改，冒烟）分层预算', async () => {
  const c = cap(); const kit = timerKit(); let clock = 0; const started = []; const pend = {};
  const m = load('JS-371', ['withBudget'], { console: c, setTimeout: kit.setTimeout, performance: { now: () => clock } });
  const task = (name) => () => { started.push(name); return new Promise((res, rej) => { pend[name] = { res, rej }; }); };
  const p = m.withBudget({ a: task('a'), b: task('b'), c: task('c') }, 100);
  await flush();
  ok(started.join() === 'a' && kit.q.length === 1 && kit.q[0].ms === 100, '第一个任务拿到全部预算 100');
  clock = 30; pend.a.res('a!');
  await flush();
  ok(started.join() === 'a,b' && kit.q.length === 2 && kit.q[1].ms === 70, '第二个任务只拿剩余的 70：预算感知');
  clock = 100;
  kit.runWhere((t) => t.ms === 70);
  await flush();
  const r = await p;
  ok(JSON.stringify(r) === '{"a":{"v":"a!"},"b":{"timeout":true},"c":{"timeout":true}}' && started.join() === 'a,b', 'b 超时记 timeout；预算耗尽后 c 不再启动，直接记 timeout');
  pend.b.res('late'); await flush();
  ok(kit.q.length === 1 && c.logs.length === 0, 'a 留下的 100ms 定时器没人清（到点后落进已经结束的 race，无副作用）');
  kit.runAll();
  ok((await H.throws(() => m.withBudget({ x: () => Promise.reject(new Error('x')) }, 100))) === 'x', '任务自己失败：原样上抛');
  kit.runAll();   // x 自己失败后预算定时器还留着
  const p0 = m.withBudget({ z: task('z') }, 0);
  await flush();
  ok(JSON.stringify(await p0) === '{"z":{"timeout":true}}' && !started.includes('z') && kit.q.length === 0, '预算为 0：任务不启动');
});

await T('JS-372（未改；vitest 的测试片段，it / vi / expect 在沙箱里都没有，实跑器报错，工具限制）竞态回归测试', async () => {
  const src = H.block('JS-372').code;
  ok(src.includes("it('旧响应不覆盖新结果'") && src.includes("expect(renderedResults).toEqual(['ab'])") && src.includes('d2.resolve'), '片段：先放行新请求、再放行旧请求，断言最终渲染的是新结果');
  // 用一个带竞态保护的 search 与最小 vitest 替身把这条测试真跑一遍
  const tests = []; let seq = 0; const renderedResults = [];
  const deferred = () => { let resolve; const p = new Promise((r) => { resolve = r; }); return { p, resolve }; };
  const search = async (q, fetchMock) => { const my = ++seq; const res = await fetchMock(q); if (my === seq) renderedResults.splice(0, renderedResults.length, ...res); return res; };
  const vi = { fn: () => { const f = ( ...a) => { const v = f.__vals.shift(); return v === undefined ? undefined : (typeof v === 'function' ? v(...a) : v); }; f.__vals = []; f.mockReturnValueOnce = (v) => { f.__vals.push(v); return f; }; return f; } };
  const expect = (actual) => ({ toEqual: (exp) => { if (JSON.stringify(actual) !== JSON.stringify(exp)) throw new Error(`not equal: ${JSON.stringify(actual)} ≠ ${JSON.stringify(exp)}`); } });
  load('JS-372', [], { console: cap(), it: (name, fn) => { tests.push([name, fn]); }, vi, deferred, search, renderedResults, expect });
  ok(tests.length === 1 && tests[0][0] === '旧响应不覆盖新结果', '注册了一条测试');
  await tests[0][1]();
  ok(JSON.stringify(renderedResults) === '["ab"]', '旧的后到：没有覆盖新结果');
});

await T('JS-373（未改，冒烟）死锁修复模式', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-373', ['safeWithLock'], { console: c, setTimeout: kit.setTimeout, clearTimeout: kit.clearTimeout });
  const mkMutex = () => { const released = []; return { released, acquire: async (key) => () => { released.push(key); } }; };
  const mu = mkMutex();
  ok((await m.safeWithLock(mu, 'k1', async () => 'ok')) === 'ok' && mu.released.join() === 'k1' && kit.q.length === 0, '正常完成：释放一次，租约定时器清掉');
  const mu2 = mkMutex();
  ok((await H.throws(() => m.safeWithLock(mu2, 'k2', async () => { throw new Error('boom'); }))) === 'boom' && mu2.released.join() === 'k2' && kit.q.length === 0, 'fn 抛错：照样释放一次');
  const mu3 = { acquire: async () => { throw new Error('acquire failed'); }, released: [] };
  ok((await H.throws(() => m.safeWithLock(mu3, 'k3', async () => 'x'))) === 'acquire failed' && mu3.released.length === 0, '没拿到锁：异常上抛，没有东西可释放');
  let releaseCount = 0; const mu4 = { acquire: async () => () => { releaseCount++; } };
  let finish = null;
  const hanging = m.safeWithLock(mu4, 'k4', () => new Promise((r) => { finish = () => r('late'); }));
  await flush();
  ok(kit.q.length === 1 && kit.q[0].ms === 30000 && releaseCount === 0, '执行期间挂着 30 秒租约');
  kit.runAll();
  ok(releaseCount === 1, '悬挂超过 30 秒：租约强制释放');
  finish('late');
  ok((await hanging) === 'late' && releaseCount === 1 && kit.q.length === 0, '之后 fn 完成：不重复释放');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-378（未改，冒烟）Result 模式', async () => {
  const c = cap();
  const api = { user: async () => ({ id: 1 }), feed: async () => { throw new Error('feed down'); } };
  const m = load('JS-378', ['safe', 'loadPage'], { console: c, api });
  const r = await m.safe(Promise.resolve('v'));
  ok(r.ok === true && r.v === 'v', 'safe：成功包成 ok + 值');
  const e = new Error('x'); const r2 = await m.safe(Promise.reject(e));
  ok(r2.ok === false && r2.e === e, '失败包成 ok + 错误，不往外抛');
  const page = await m.loadPage();
  ok(page.user.id === 1 && JSON.stringify(page.feed) === '{"items":[],"degraded":true}', '推荐位失败：降级成空列表，页面照常');
  api.user = async () => { throw new Error('401'); };
  let err = null; m.loadPage().catch((x) => { err = x; });
  await flush();
  ok(err instanceof Error && err.message === '致命: 无法获取用户' && err.cause && err.cause.message === '401', '用户信息失败：致命，带着 cause 上抛');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-379（未改，冒烟）时间线仲裁', async () => {
  const c = cap();
  const m = load('JS-379', ['createStore'], { console: c });
  const s = m.createStore('init');
  const t1 = s.nextTimeline();
  ok(s.get() === 'init' && t1 === 1 && s.apply('old', 0) === false && s.get() === 'init', '旧时间线的响应被丢弃');
  ok(s.apply('a1', t1) === true && s.get() === 'a1', '拿到的时间线可以写入');
  const t2 = s.nextTimeline();
  ok(s.apply('late', t1) === false && s.apply('a2', t2) === true && s.get() === 'a2', '又发起新请求后，上一次的响应过期');
  ok(s.apply('fresh') === true && s.get() === 'fresh' && s.apply('x', 4) === true && s.get() === 'x', '不带时间线的响应当最新的；等于当前时间线也接受');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-385 任务追踪（修前失败的任务也把 span 记成 done：finally 不分成败，上报里看不出失败）', async () => {
  const c = cap(); const spans = []; const active = new Map(); let clock = 0; let n = 0;
  const m = load('JS-385', ['traced'], {
    console: c, sessionTraceId: 'trace-1', queueWait: 12, activeSpans: active, beacon: (s) => { spans.push({ ...s }); },
    performance: { now: () => clock }, crypto: { randomUUID: () => `id-${++n}-0000` },
  });
  const okRun = m.traced('load', async () => { clock = 5; return 'v'; });
  ok(typeof okRun.then === 'function' && active.size === 1 && active.get('id-1-000').status === 'running', '执行中：span 挂在 activeSpans 上，状态 running');
  ok((await okRun) === 'v' && active.size === 0 && spans.length === 1 && spans[0].status === 'done' && spans[0].dur === 5 && spans[0].traceId === 'trace-1' && spans[0].name === 'load' && spans[0].queuedMs === 12, '成功：状态 done、耗时 5ms，上报后从活跃表移除');
  clock = 0;
  const bad = m.traced('fetch', () => Promise.reject(new Error('net')));
  clock = 7;
  ok((await H.throws(() => bad)) === 'net' && spans.length === 2 && spans[1].status === 'error' && spans[1].dur === 7 && active.size === 0, '失败：状态记 error，错误照常往上抛，同样上报并移除');
  ok(c.logs.length === 0, '没有输出');
});

H.done(10);
process.exit(0);
})();
