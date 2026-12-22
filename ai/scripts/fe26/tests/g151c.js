// g151 行为断言 C 段：NODE-721 ~ NODE-738（15 段）：14 张改动 + 1 张核对无误
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g151c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = require;
const expressApp = () => { const a = { stack: [], routes: { get: [], post: [] } }; a.use = (...args) => a.stack.push({ use: args }); a.get = (p, h) => a.routes.get.push({ p, h }); a.post = (p, h) => a.routes.post.push({ p, h }); return a; };

(async () => {
await T('NODE-721 事件循环延迟监控（核对无误）', async () => {
  const pushes = []; const alerts = []; const timers = []; let cleared;
  const m = load('NODE-721', ['eldMonitor'], { require: realReq, telemetry: { push: (o) => { pushes.push(o); } }, alert: (o) => { alerts.push(o); }, ringBuffer: { last: (n) => Array.from({ length: n }, (_, i) => `r${i}`) }, setInterval: (fn, ms) => { const h = { fn, ms }; timers.push(h); return h; }, clearInterval: (h) => { cleared = h; } });
  const mon = m.eldMonitor({ windowMs: 50, thresholdMs: 0, deBounce: 2 });
  ok(timers.length === 1 && timers[0].ms === 50 && typeof mon.stop === 'function', '按窗口周期采样，返回 stop');
  await H.tick(20); timers[0].fn();
  ok(pushes.length === 1 && typeof pushes[0].eldP50 === 'number' && pushes[0].eldP99 >= 0 && pushes[0].eldP99 < 1000 && pushes[0].count >= 1 && alerts.length === 0, '每窗推一次遥测：P50 / P99（ns 换成 ms）与样本数；第一个超阈值窗口只计数');
  let n = 1;
  while (!alerts.length && n < 5) { await H.tick(20); timers[0].fn(); n++; }
  ok(alerts.length === 1 && n <= 3 && alerts[0].type === 'ELD_HIGH' && typeof alerts[0].p99 === 'number' && alerts[0].snapshot.requests.length === 10 && typeof alerts[0].snapshot.handles === 'number' && typeof alerts[0].snapshot.heap === 'number', '连续 2 个窗口超阈值：告警并带归因快照（句柄数 / 最近请求 / 堆占用）');
  await H.tick(20); timers[0].fn();
  ok(alerts.length === 1 && pushes.length >= 3, '告警后计数清零：不连续轰炸');
  mon.stop();
  ok(cleared === timers[0], 'stop：停采样、清定时器');
});

await T('NODE-722 优雅停机（修前强杀定时器在启动时就计时：正常跑满 drainMs + 10s 的进程会被 exit(1)；close 事件 resolve 的值是 undefined，又会被当成排空超时）', async () => {
  const mk = () => {
    const sig = {}; const exits = []; const timers = []; const calls = []; const waiters = []; const sleepers = []; const st = { closeCb: null };
    const server = { close: (cb) => { st.closeCb = cb; } };
    const m = load('NODE-722', ['gracefulShutdown'], { require: realReq,
      process: { on: (ev, fn) => { sig[ev] = fn; }, exit: (c) => { exits.push(c); } },
      setTimeout: (fn, ms) => { const h = { fn, ms, unref() { this.un = true; } }; timers.push(h); return h; },
      waitFor: (srv, ev) => new Promise((r) => { waiters.push({ srv, ev, r }); }),
      sleep: (ms) => new Promise((r) => { sleepers.push({ ms, r }); }),
      forceCloseConnections: () => { calls.push('force'); }, flushTelemetry: async () => { calls.push('flush'); } });
    const sm = m.gracefulShutdown(server, async () => { calls.push('cleanup'); }, { drainMs: 1000 });
    return { sig, exits, timers, calls, waiters, sleepers, server, sm, st };
  };
  const a = mk();
  ok(typeof a.sig.SIGTERM === 'function' && typeof a.sig.SIGINT === 'function' && a.sm.state === 'RUNNING' && a.timers.length === 0, '注册两个信号；启动时不武装强杀定时器');
  const p = a.sig.SIGTERM();
  ok(a.sm.state === 'DRAINING' && a.timers.length === 1 && a.timers[0].ms === 11000 && a.timers[0].un === true, '收到信号：进入 DRAINING，强杀定时器从这一刻开始计时（drainMs + 10s），unref 不拦进程');
  await a.sig.SIGINT();
  ok(typeof a.st.closeCb === 'function' && a.timers.length === 1 && a.sm.state === 'DRAINING', '停收新请求；重复信号幂等');
  ok(a.waiters[0].srv === a.server && a.waiters[0].ev === 'close' && a.sleepers[0].ms === 1000, '等 server 的 close 事件，同时起一个 drainMs 的超时兜底');
  a.waiters[0].r(undefined);
  await p;
  ok(a.calls.join() === 'cleanup,flush' && a.exits.join() === '0' && a.sm.state === 'EXITED', '排空完成（close 事件不带参数）：先关连接池与消费者，最后 flush 遥测，exit(0)');
  const b = mk();
  const pb = b.sig.SIGTERM();
  b.sleepers[0].r();
  await pb;
  ok(b.calls.join() === 'force,cleanup,flush' && b.exits.join() === '0', '排空超时：强制断开在途连接，再清理退出');
  const c = mk();
  c.sig.SIGTERM();
  c.timers[0].fn();
  ok(c.exits.join() === '1', '清理迟迟不完成：到点 exit(1)');
});

await T('NODE-723 GC 归因（修前 GC 条目的 kind 读错了位置（实际在 detail.kind 且是数字常量），窗口判断用的 inWindow 没定义，majorShare 算成了数量）', async () => {
  const realPerf = require('node:perf_hooks');
  let feed; const obsArgs = [];
  class FakeObserver { constructor(cb) { feed = cb; } observe(o) { obsArgs.push(o); } }
  const m = load('NODE-723', ['gcCorrelation'], { require: (n) => (n === 'perf_hooks' ? { ...realPerf, PerformanceObserver: FakeObserver } : realReq(n)) });
  const g = m.gcCorrelation();
  ok(obsArgs.length === 1 && obsArgs[0].entryTypes.join() === 'gc' && obsArgs[0].buffered === true, 'buffered 监听 gc，不丢事件');
  feed({ getEntries: () => [
    { startTime: 100, duration: 30, detail: { kind: realPerf.constants.NODE_PERFORMANCE_GC_MAJOR, flags: 4 } },
    { startTime: 5000, duration: 20, detail: { kind: realPerf.constants.NODE_PERFORMANCE_GC_MINOR } }] });
  g.sampleRequest('a', 600, 120);                      // 毛刺，落在 major GC 窗口内
  g.sampleRequest('b', 700, 149);                      // 毛刺，GC 结束后 19ms（50ms 容差内）
  g.sampleRequest('c', 800, 400);                      // 毛刺，不在任何 GC 窗口
  g.sampleRequest('d', 10, 110);                       // 不是毛刺
  let r = g.correlate(500);
  ok(r.spikeCount === 3 && r.gcAttributed === 2 && Math.abs(r.gcShare - 2 / 3) < 1e-12 && r.majorShare === 1 && r.verdict === 'GC_DRIVEN', 'GC 期间与结束后 50ms 内完成的毛刺归因到 GC；major 占比是比例');
  g.sampleRequest('e', 900, 3000); g.sampleRequest('f', 900, 3100); g.sampleRequest('h', 900, 3200);
  r = g.correlate(500);
  ok(r.spikeCount === 6 && r.gcAttributed === 2 && r.verdict === 'OTHER', 'GC 相关的不到 60%：判为其他原因');
  r = g.correlate(5000);
  ok(r.spikeCount === 0 && r.gcShare === 0 && r.majorShare === 0 && r.verdict === 'OTHER', '没有毛刺：占比为 0，不除零');
  feed({ getEntries: () => [{ startTime: 6000, duration: 20, detail: { kind: realPerf.constants.NODE_PERFORMANCE_GC_MINOR } }] });
  g.sampleRequest('x', 900, 6010);
  r = g.correlate(500);
  ok(r.spikeCount === 7 && r.gcAttributed === 3 && Math.abs(r.majorShare - 2 / 3) < 1e-12, '落在 minor GC 窗口：归因到 GC，但不算 major');
});

await T('NODE-724 worker 池（修前从不创建 worker：任务永远卡在队列里；也没有 error 监听，脚本抛错进程直接崩）', async () => {
  const { EventEmitter } = require('node:events');
  const made = []; let seq = 0;
  class FakeWorker extends EventEmitter {
    constructor(file) { super(); this.file = file; this.n = ++seq; this.terminated = 0; this.msgs = []; made.push(this); }
    postMessage(task) { this.msgs.push(task); }
    terminate() { this.terminated++; setImmediate(() => this.emit('exit', 0)); }
  }
  const m = load('NODE-724', ['WorkerPool'], { require: (n) => (n === 'worker_threads' ? { Worker: FakeWorker } : realReq(n)) });
  const wOf = (t) => made.find((w) => w.msgs.includes(t));
  const busy = (from = 0) => made.slice(from).filter((w) => w.listenerCount('message') > 0);
  const pool = new m.WorkerPool({ size: 2, taskTimeout: 40 });
  ok(made.length === 2 && made.every((w) => w.file === './task.js') && pool.workers.size === 2, '建池时就起好固定数量的 worker');
  const p1 = pool.run('t1'); const p2 = pool.run('t2'); const p3 = pool.run('t3');
  ok(wOf('t1') !== wOf('t2') && pool.queue.length === 1 && pool.inflight === 3, '两个 worker 各接一个，第三个排队');
  wOf('t1').emit('message', 'r1');
  ok((await p1) === 'r1' && wOf('t1').msgs.join() === 't1,t3' && pool.queue.length === 0, 'worker 空出来接着取排队的任务');
  wOf('t2').emit('message', 'r2'); wOf('t3').emit('message', 'r3');
  ok((await Promise.all([p2, p3])).join() === 'r2,r3' && pool.inflight === 0, '任务结果按各自的 promise 回去');
  // 超时
  const pool1 = new m.WorkerPool({ size: 1, taskTimeout: 40 });
  const slow = pool1.run('slow'); const after = pool1.run('after');
  const wSlow = wOf('slow');
  ok(await H.throws(() => slow) === 'TASK_TIMEOUT' && wSlow.terminated === 1 && made.length === 4 && wOf('after') !== wSlow && wOf('after').msgs.join() === 'after', '任务超时：拒绝该任务，卡死的 worker 被杀并重建，接着跑排队的任务');
  wOf('after').emit('message', 'r-after');
  ok((await after) === 'r-after', '重建后的 worker 正常接活');
  await H.tick();
  ok(pool1.workers.size === 1 && pool1.idle.length === 1, '死 worker 退出后不再计入池');
  // worker 脚本抛错
  const pool2 = new m.WorkerPool({ size: 1, taskTimeout: 10_000 });
  const bad = pool2.run('bad'); const next = pool2.run('next');
  const wBad = wOf('bad');
  wBad.emit('error', new Error('script crashed'));
  ok(await H.throws(() => bad) === 'script crashed' && made.at(-1) !== wBad && wOf('next').msgs.join() === 'next', 'worker 脚本抛错：在途任务失败（不再是没人接的 error 事件），立刻重建，排队的任务继续');
  wOf('next').emit('message', 'r-next');
  ok((await next) === 'r-next', '重建后的 worker 把排队的任务跑完');
  // 队列上限
  const base = made.length;
  const pool3 = new m.WorkerPool({ size: 1, taskTimeout: 10_000 });
  const queued = Array.from({ length: 1001 }, (_, i) => pool3.run(`q${i}`));
  ok(pool3.queue.length === 1000, '池满排队：上限 1000');
  ok(await H.throws(() => pool3.run('overflow')) === 'POOL_FULL' && pool3.queue.length === 1000 && pool3.inflight === 1001, '超过上限：快速失败，不占队列');
  for (let i = 0; i < 1001; i++) { const [w] = busy(base); if (w) w.emit('message', 'ok'); }
  ok((await Promise.all(queued)).every((v) => v === 'ok') && pool3.inflight === 0, '排队的 1000 个任务最终都跑完');
  // drain
  const pool4 = new m.WorkerPool({ size: 2, taskTimeout: 10_000 });
  const d1 = pool4.run('d1'); const d2 = pool4.run('d2'); const d3 = pool4.run('d3');
  let drained = false; const dp = pool4.drain().then(() => { drained = true; });
  ok(drained === false, '还有在途任务：drain 不返回');
  for (const w of busy()) w.emit('message', 'ok');
  await H.tick();
  ok(drained === false, '最后一个还在跑：drain 仍不返回');
  for (const w of busy()) w.emit('message', 'ok');
  await dp;
  ok(drained === true && made.slice(-2).every((w) => w.terminated === 1) && (await Promise.all([d1, d2, d3])).join() === 'ok,ok,ok', '排空后 terminate 全部 worker');
});

await T('NODE-725 游标导出（修前把 res 交给 pipeline：出错时响应流被一并销毁，500 / 部分文件都发不出去；顶层片段代码加载即 ReferenceError）', async () => {
  const http = require('node:http'); const { Readable } = require('node:stream');
  const app = expressApp(); const logs = []; let mode = 'ok'; let lastStream;
  const rows = [{ id: 1, name: 'a', ts: 't1' }, { id: 2, name: 'b', ts: 't2' }, { id: 3, name: 'c', ts: 't3' }];
  const m = load('NODE-725', ['registerExportRoute'], { require: realReq, db: { queryStream: async () => {
    if (mode === 'fail-early') { const r = new Readable({ objectMode: true, read() {} }); setImmediate(() => r.destroy(new Error('db down'))); return r; }
    if (mode === 'fail-mid') { let i = 0; return new Readable({ objectMode: true, read() { if (i < 2) this.push(rows[i++]); else if (i++ === 2) setTimeout(() => this.destroy(new Error('cursor lost')), 5); } }); }
    if (mode === 'slow') { let i = 0; const r = new Readable({ objectMode: true, read() {} }); const timer = setInterval(() => r.push({ id: ++i, name: 'x', ts: `t${i}` }), 20); r.on('close', () => clearInterval(timer)); lastStream = r; return r; }
    return Readable.from(rows, { objectMode: true });
  } }, logger: { error: (o) => { logs.push(o); } }, als: { getStore: () => ({ traceId: 'trace-1' }) } });
  m.registerExportRoute(app);
  ok(app.routes.get.length === 1 && app.routes.get[0].p === '/export', '注册 GET /export');
  const server = http.createServer((req, res) => { res.status = (c) => { res.statusCode = c; return res; }; app.routes.get[0].h(req, res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/export`;
  try {
    const r1 = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const text = await r1.text();
    ok(r1.status === 200 && r1.headers.get('content-type') === 'text/csv' && text === '1,a,t1\r\n2,b,t2\r\n3,c,t3\r\n', '游标流的每一行转成 CSV，背压交给 pipeline');
    mode = 'fail-early';
    const r2 = await fetch(url, { signal: AbortSignal.timeout(3000) }); const t2 = await r2.text();
    ok(r2.status === 500 && t2 === '' && logs.at(-1).err.message === 'db down' && logs.at(-1).traceId === 'trace-1', '出错时还没发响应头：回 500 并结束响应，记日志');
    mode = 'fail-mid';
    const r3 = await fetch(url, { signal: AbortSignal.timeout(3000) }); const t3 = await r3.text();
    ok(r3.status === 200 && t3.startsWith('1,a,t1\r\n') && t3 !== '1,a,t1\r\n2,b,t2\r\n3,c,t3\r\n' && logs.at(-1).err.message === 'cursor lost', '已经发出去一部分：中断响应（部分文件）并记日志');
    mode = 'slow';
    const ac = new AbortController();
    const r4 = await fetch(url, { signal: ac.signal }); const reader = r4.body.getReader();
    await reader.read();
    ac.abort();
    for (let i = 0; i < 100 && !lastStream?.destroyed; i++) await H.tick(10);
    ok(lastStream?.destroyed === true, '客户端断开：DB 游标被销毁');
  } finally {
    server.closeAllConnections(); await new Promise((r) => server.close(r));
  }
});

await T('NODE-726 连接池监控（修前 waiting 从没被维护，耗尽熔断永远不会触发；巡检定时器在模块顶层就启动，那时 pool 还没定义）', async () => {
  const releases = []; const released = []; const opened = []; const alerts = []; const intervals = []; let closedCount = 0; const dedupSeen = new Set();
  const breaker = { isOpen: false, open: (r) => { breaker.isOpen = true; opened.push(r); }, close: () => { breaker.isOpen = false; closedCount++; } };
  const m = load('NODE-726', ['MonitoredPool', 'startLeakCheck'], { require: realReq, captureStack: () => 'stack-1', threshold: 0, breaker, dedup: (s) => (dedupSeen.has(s) ? true : (dedupSeen.add(s), false)), alert: (o) => { alerts.push(o); }, setInterval: (fn, ms) => { const h = { fn, ms, unref() { this.un = true; } }; intervals.push(h); return h; } });
  ok(intervals.length === 0, '加载时不启动巡检定时器');
  const pool = new m.MonitoredPool({ acquire: () => new Promise((r) => { releases.push(r); }), release: (c) => { released.push(c); } });
  const a1 = pool.acquire(); const a2 = pool.acquire();
  ok(pool.waiting === 2, '两个调用在等连接');
  releases[0]('c1');
  const c1 = await a1;
  ok(c1 === 'c1' && pool.leased.get('c1').stack === 'stack-1' && typeof pool.leased.get('c1').since === 'number', '借出后登记借出时间与调用栈（泄漏定位）');
  ok(breaker.isOpen === true && opened.join() === 'POOL_EXHAUSTED', '借到一个之后还有人在等：熔断打开');
  releases[1]('c2'); await a2;
  pool.release('c1');
  ok(released.join() === 'c1' && !pool.leased.has('c1') && pool.waiting === 0 && breaker.isOpen === false && closedCount === 1, '归还后水位回落到 0：熔断恢复');
  pool.leased.set('c9', { since: Date.now() - 31_000, stack: 'old-stack' }); pool.leased.set('c8', { since: Date.now() - 5_000, stack: 'new-stack' });
  pool.leakCheck(); pool.leakCheck();
  ok(alerts.length === 1 && alerts[0].type === 'CONN_LEAK' && alerts[0].stack === 'old-stack' && alerts[0].heldMs >= 31_000, '借出超 30s 未还：按调用栈告警，同一调用点只报一次');
  const timer = m.startLeakCheck(pool, 5000);
  ok(intervals.length === 1 && intervals[0].ms === 5000 && timer.un === true, '巡检定时器可设周期，unref 不拦进程退出');
});

await T('NODE-727 两级缓存（修前广播回调里的 this 指向模块，运行即崩；L2 命中把 Redis 里的字符串原样塞给了调用方）', async () => {
  const msgs = []; let handler; const subscribed = []; const store = new Map(); let setArgs;
  class LRUCache { constructor(o) { this.o = o; this.m = new Map(); } get(k) { return this.m.get(k); } set(k, v) { this.m.set(k, v); } delete(k) { return this.m.delete(k); } }
  const redis = { get: async (k) => store.get(k) ?? null, set: async (k, v, ex, ttl) => { store.set(k, v); setArgs = [k, v, ex, ttl]; }, del: async (k) => { store.delete(k); } };
  const m = load('NODE-727', ['TwoLevelCache'], { require: (n) => (n === 'lru-cache' ? { LRUCache } : realReq(n)), redis, redisPub: { publish: (...a) => { msgs.push(['pub', ...a]); } }, redisSub: { subscribe: (ch) => { subscribed.push(ch); }, on: (ev, fn) => { handler = fn; } }, serialize: JSON.stringify, deserialize: JSON.parse, jitter: (n) => n / 2, coalesceCrossInstance: async (k, fn) => fn() });
  const cache = new m.TwoLevelCache();
  ok(cache.l1.o.max === 5000 && cache.l1.o.ttl === 5_000 && subscribed.join() === 'cache:invalidate', 'L1：5000 条、5s；订阅失效广播');
  let loads = 0; const loader = async () => { loads++; return { v: 1 }; };
  const v1 = await cache.get('k', loader);
  ok(JSON.stringify(v1) === '{"v":1}' && loads === 1 && setArgs[0] === 'k' && setArgs[1] === '{"v":1}' && setArgs[2] === 'EX' && setArgs[3] === 330, '回源：写 L2（带 TTL 抖动防雪崩）并回填 L1');
  ok((await cache.get('k', loader)) === v1 && loads === 1, 'L1 命中：不回源');
  cache.l1.m.clear();
  const v2 = await cache.get('k', loader);
  ok(loads === 1 && JSON.stringify(v2) === '{"v":1}' && typeof v2 === 'object' && cache.l1.get('k') === v2, 'L2 命中：反序列化后回填 L1，与回源拿到的是同一种值');
  await cache.invalidate('k');
  ok(!store.has('k') && msgs[0].join() === 'pub,cache:invalidate,k', '失效：删 L2 并广播');
  cache.l1.set('other', 1);
  handler('cache:invalidate', 'other');
  ok(cache.l1.get('other') === undefined, '收到广播：清掉本实例的 L1');
});

await T('NODE-728 deadline 传递（修前 MQ 消费那行是个省略号，语法错；整段是顶层片段，加载即 ReferenceError）', async () => {
  let store; const ran = []; let handled;
  const als = { run: (s, fn) => { ran.push(s); return fn(); }, getStore: () => store };
  class DeadlineExhausted extends Error { constructor(left) { super('deadline exhausted'); this.left = left; } }
  const m = load('NODE-728', ['deadlineMiddleware', 'remaining', 'callDownstream', 'onMessage'], { require: realReq, als, DeadlineExhausted, handle: (msg) => { handled = msg; } });
  let consumerEvent; let consumerHandler;
  const consumer = { on: (ev, fn) => { consumerEvent = ev; consumerHandler = fn; } };
  m.onMessage(consumer, (msg) => { handled = msg; });
  ok(consumerEvent === 'message', 'MQ 消费侧：注册 message 监听');
  const now = Date.now();
  const mw = m.deadlineMiddleware(2000);
  let ranNext = false; mw({ headers: {} }, null, () => { ranNext = true; });
  ok(ranNext && Math.abs(ran[0].deadline - (now + 2000)) <= 5 && ran[0].start >= now, '没带 x-deadline：入口默认 2s 预算');
  mw({ headers: { 'x-deadline': String(now + 5000) } }, null, () => {});
  ok(ran[1].deadline === now + 5000, '上游传了绝对时间戳：沿用');
  store = { deadline: now + 5000, start: now };
  ok(m.remaining() <= 5000 && m.remaining() >= 4990, 'remaining() = deadline - now');
  const calls = [];
  await m.callDownstream(async (o) => { calls.push(o); });
  ok(calls.length === 1 && calls[0].headers['x-deadline'] === now + 5000 && calls[0].signal instanceof AbortSignal && calls[0].signal.aborted === false, '下游调用自动带上剩余 deadline 与中止信号');
  store = { deadline: Date.now() + 50, start: now };
  ok(await H.throws(() => m.callDownstream(async () => { calls.push('x'); })) === 'deadline exhausted' && calls.length === 1, '剩余预算不足 100ms：快速失败，不发起调用');
  const msg = { headers: { deadline: String(Date.now() + 3000) }, body: 'x' };
  consumerHandler(msg);
  ok(ran.at(-1).deadline === +msg.headers.deadline && handled === msg, 'MQ 消费：在新的 ALS 域里带上消息头的 deadline');
});

await T('NODE-729 聚合降级（修前 should / may 失败时 catch 里 return 了 fallback，Promise.allSettled 拿到的是 fulfilled，降级分支永远走不到）', async () => {
  const m = load('NODE-729', ['aggregator']);
  const sig = [];
  const agg = m.aggregator([
    { key: 'user', criticality: 'must', call: async (ctx, o) => { sig.push(o.signal); return 'u'; } },
    { key: 'price', criticality: 'should', fallback: null, call: async () => { throw new Error('price down'); } },
    { key: 'ads', criticality: 'may', fallback: [], call: async (ctx, o) => { sig.push(o.signal); return ['ad']; } },
  ]);
  const r = await agg({ uid: 1 });
  ok(r.data.user === 'u' && r.data.price === null && r.data.ads.join() === 'ad', 'should 失败用降级值，正常的数据原样');
  ok(r.degraded.join() === 'price' && r.headers['X-Degraded'] === 'price', '降级清单：响应头与响应体都带上');
  sig.length = 0;
  const agg2 = m.aggregator([
    { key: 'a', criticality: 'must', call: async () => { throw new Error('must down'); } },
    { key: 'b', criticality: 'should', fallback: 'fb', call: (ctx, o) => new Promise((res) => { sig.push(o.signal); o.signal.addEventListener('abort', () => res('late')); }) },
  ]);
  ok(await H.throws(() => agg2({})) === 'must down' && sig.length === 1 && sig[0].aborted === true, 'must 失败：整体失败，并 abort 其余下游');
});

await T('NODE-730 请求上下文跨边界（修前 MQ 消费用了 ctx.with——ALS 没有这个方法；worker 消息按 .data 取值也不对；整段是顶层片段，加载即 ReferenceError；评分点的定时任务边界没实现）', async () => {
  const reports = [];
  const m = load('NODE-730', ['ctx', 'installRequestContext', 'anyDeep', 'postTask', 'handleWorkerMessage', 'onMessage', 'withSystemContext', 'getCtx'], { require: realReq, report: (o) => { reports.push(o); }, captureStack: () => 'stk' });
  ok(m.ctx instanceof require('node:async_hooks').AsyncLocalStorage && m.getCtx() === undefined, 'ctx 是 AsyncLocalStorage；请求之外 getCtx 回 undefined');
  ok(reports.length === 1 && reports[0].type === 'CTX_LOST' && reports[0].stack === 'stk', '上下文丢失：哨兵上报并带上调用栈');
  const app = expressApp(); m.installRequestContext(app);
  const mw = app.stack[0].use[0];
  ok(typeof mw === 'function', '注册为全局中间件');
  const seen = [];
  await new Promise((resolve) => mw({ headers: { traceparent: 'tp-1', 'x-tenant': 't1', 'x-gray-bucket': 'b2' } }, null, async () => { await H.tick(); seen.push(m.anyDeep(), m.getCtx()); resolve(); }));
  ok(seen[0] === 'tp-1' && seen[1].tenant === 't1' && seen[1].gray === 'b2', '中间件注入后，深层零参数就能取到（跨 await 仍在）');
  ok(m.anyDeep() === undefined, '请求之外取不到');
  const posted = []; const worker = { postMessage: (o) => { posted.push(o); }, on: (ev, fn) => { worker.h = [ev, fn]; } };
  await new Promise((resolve) => mw({ headers: { traceparent: 'tp-w' } }, null, () => { m.postTask(worker, { id: 1 }); resolve(); }));
  ok(posted.length === 1 && posted[0].task.id === 1 && posted[0].ctx.traceId === 'tp-w', '发给 worker：把当前上下文一起序列化带上');
  const handled = [];
  m.handleWorkerMessage(worker, (msg) => { handled.push([msg.task.id, m.anyDeep()]); });
  ok(worker.h[0] === 'message', 'worker 侧监听 message 事件');
  worker.h[1]({ task: { id: 1 }, ctx: { traceId: 'tp-w' } });
  ok(handled.length === 1 && handled[0][0] === 1 && handled[0][1] === 'tp-w', 'worker 消息：在带回来的上下文里处理（事件值本身就是载荷）');
  let mqH; const consumer = { on: (ev, fn) => { mqH = [ev, fn]; } }; const handledMq = [];
  m.onMessage(consumer, (msg) => { handledMq.push(m.anyDeep()); });
  ok(mqH[0] === 'message', 'MQ 侧监听 message 事件');
  mqH[1]({ headers: { traceparent: 'tp-m' } });
  ok(handledMq.length === 1 && handledMq[0] === 'tp-m', 'MQ 消费：用消息头重建上下文后处理');
  const sys = [];
  await new Promise((resolve) => mw({ headers: { traceparent: 'tp-1' } }, null, () => {
    sys.push(m.withSystemContext(() => [m.anyDeep(), m.getCtx().tenant]));
    sys.push(m.anyDeep());
    resolve();
  }));
  ok(typeof sys[0][0] === 'string' && sys[0][0] !== 'tp-1' && sys[0][0].length === 36 && sys[0][1] === 'system' && sys[1] === 'tp-1', '定时任务边界：显式换到系统上下文（不沿用请求的 store），出来后还是请求的域');
});

await T('NODE-732 熔断器（修前构造参数解构完就丢，阈值 / 最小样本 / half-open 上限运行时全是 undefined；half-open 期间失败也不会重新打开）', async () => {
  const events = [];
  const m = load('NODE-732', ['CircuitBreaker', 'windowStats'], { emit: (ev) => { events.push(ev); }, CircuitOpen: class CircuitOpen extends Error { constructor() { super('circuit open'); } } });
  let fail = true;
  const fn = async () => { if (fail) throw new Error('down'); return 'ok'; };
  const cb = new m.CircuitBreaker(fn, { threshold: 0.5, minSamples: 5, halfOpenMax: 2, slowMs: 3000, openMs: 30 });
  ok(cb.threshold === 0.5 && cb.minSamples === 5 && cb.halfOpenMax === 2 && cb.slowMs === 3000 && cb.openMs === 30 && cb.probing === 0, '配置项存到实例上');
  const call = () => cb.call().catch((e) => e.message);
  ok((await call()) === 'down' && events.length === 0, '样本不够：不熔断，原样抛下游的错误');
  for (let i = 0; i < 4; i++) await call();
  ok(cb.state === 'open' && events.join() === 'open', '5 次全失败：失败率超过阈值，熔断');
  ok((await call()) === 'circuit open' && events.length === 1, 'open 状态：快速失败，不打下游');
  await H.tick(50);
  ok(cb.state === 'half-open' && cb.probing === 0, '冷却后进入 half-open');
  fail = false;
  const pr1 = cb.call(); const pr2 = cb.call(); const pr3 = cb.call().catch((e) => e.message);
  ok((await pr3) === 'circuit open', 'half-open 期间最多放行 2 个探测');
  ok((await Promise.all([pr1, pr2])).join() === 'ok,ok' && cb.state === 'closed' && events.join() === 'open,closed', '两个探测都通过：恢复');
  fail = true;
  for (let i = 0; i < 5; i++) await call();
  ok(cb.state === 'open', '恢复后又连续失败：再次熔断');
  await H.tick(50);
  ok(cb.state === 'half-open' && (await call()) === 'down' && cb.state === 'open' && events.at(-1) === 'open', '探测请求失败：重新打开');
  const cb2 = new m.CircuitBreaker(async () => { await H.tick(15); return 'slow-ok'; }, { threshold: 0.5, minSamples: 3, halfOpenMax: 2, slowMs: 5, openMs: 1000 });
  const r2 = [];
  for (let i = 0; i < 3; i++) r2.push(await cb2.call());
  ok(r2.join() === 'slow-ok,slow-ok,slow-ok' && cb2.state === 'open', '慢调用不算成功：超过 slowMs 计入失败，凑够样本就熔断');
  const cb3 = new m.CircuitBreaker(async () => 'ok', { minSamples: 2 });
  ok((await cb3.call()) === 'ok' && (await cb3.call()) === 'ok' && cb3.state === 'closed', '全部成功：保持闭合');
  const now = Math.floor(Date.now() / 1000);
  const buckets = new Map([[now - 1, { ok: 3, fail: 1, slow: 0 }], [now - 20, { ok: 100, fail: 100, slow: 100 }]]);
  ok(JSON.stringify(m.windowStats(buckets, 10_000)) === JSON.stringify({ ok: 3, fail: 1, slow: 0, total: 4 }), '滑动窗口：只统计窗口内的桶');
});

await T('NODE-733 outbox 扫描（修前 interval $2 在 Postgres 里是语法错；没有事务，FOR UPDATE SKIP LOCKED 的行锁语句结束就放；cron 在模块顶层就注册）', async () => {
  const queries = []; const published = []; const alerts = []; let failTopic = null; let cronSpec; let cronFn; let committed = 0; let rolledBack = 0;
  const rows = [{ id: 1, topic: 'order.created', payload: { a: 1 }, aggId: 'o1', attempts: 0 }, { id: 2, topic: 'mail.send', payload: { b: 2 }, aggId: 'm2', attempts: 10 }];
  const tx = { query: async (sql, params) => { queries.push([sql.replace(/\s+/g, ' ').trim(), params]); return sql.startsWith('SELECT') ? rows : null; }, commit: async () => { committed++; }, rollback: async () => { rolledBack++; } };
  const m = load('NODE-733', ['outboxFlusher', 'startOutboxFlusher'], { require: realReq, db: { transaction: async () => tx }, mq: { publish: async (...a) => { if (a[0] === failTopic) throw new Error('mq down'); published.push(a); } }, backoff: (n) => 2 ** n, alert: (o) => { alerts.push(o); }, cron: (spec, fn) => { cronSpec = spec; cronFn = fn; } });
  ok(cronSpec === undefined, '加载时不注册定时任务');
  m.startOutboxFlusher();
  ok(cronSpec === '*/2s' && cronFn === m.outboxFlusher, '每 2s 扫描一次');
  await m.outboxFlusher({ batch: 50 });
  ok(committed === 1 && queries[0][0].includes('FOR UPDATE SKIP LOCKED') && queries[0][0].includes('next_retry <= now()') && queries[0][0].includes('dead = false') && queries[0][1][0] === 50, '一个事务里扫描：SKIP LOCKED、只取到期的与没死的');
  ok(published.length === 2 && published[0][0] === 'order.created' && published[0][1].a === 1 && published[0][2].key === 'o1' && published[1][2].key === 'm2', '按聚合键顺序投递');
  ok(queries[1][0].startsWith('UPDATE outbox SET delivered = true') && queries[1][1][0] === 1 && queries[2][1][0] === 2, '投递成功：标记 delivered');
  failTopic = 'order.created';
  await m.outboxFlusher({ batch: 50 });
  const upd = queries.filter((q) => q[0].startsWith('UPDATE outbox SET attempts'));
  ok(upd.length === 1 && upd[0][0].includes('make_interval(secs => $2)') && upd[0][1].join() === '1,2,1' && committed === 2, '投递失败：累加次数、按退避算下次重试时间（Postgres 认的写法）');
  failTopic = 'mail.send';
  await m.outboxFlusher({ batch: 50 });
  ok(queries.at(-1)[0].includes('dead = true') && alerts.length === 1 && alerts[0].type === 'OUTBOX_DEAD' && alerts[0].id === 2 && alerts[0].topic === 'mail.send', '重试超过 10 次：转死信并告警人工');
  tx.query = async () => { throw new Error('db gone'); };
  ok(await H.throws(() => m.outboxFlusher()) === 'db gone' && rolledBack === 1 && committed === 3, '事务中途出错：回滚并把错误抛出去');
});

await T('NODE-734 分布式锁（修前用法那段的 try/finally 在顶层，加载即 SyntaxError；看门狗续期前没校验锁的归属）', async () => {
  const evals = []; const sets = []; let setOk = true; const intervals = []; let incrKey; let cleared; const orderCalls = []; let retryCalls = 0;
  const redis = { set: async (...a) => { sets.push(a); return setOk ? 'OK' : null; }, incr: async (k) => { incrKey = k; return 7; }, eval: async (...a) => { evals.push(a); return 1; } };
  const lockMgr = {};
  const m = load('NODE-734', ['DistributedLock', 'handleOrder'], { require: realReq, redis, lockMgr, setInterval: (fn, ms) => { const h = { fn, ms }; intervals.push(h); return h; }, clearInterval: (h) => { cleared = h; }, processOrder: async (order, fencing) => { orderCalls.push([order.id, fencing]); }, retryLater: () => { retryCalls++; return 'retry'; } });
  const inst = new m.DistributedLock(); lockMgr.acquire = (...a) => inst.acquire(...a);
  const lock = await inst.acquire('order:123', { ttl: 1000 });
  ok(sets.length === 1 && sets[0][0] === 'lock:order:123' && sets[0][2] === 'PX' && sets[0][3] === 1000 && sets[0][4] === 'NX' && typeof sets[0][1] === 'string', 'SET NX PX：抢锁与过期一条命令');
  ok(lock.fencing === 7 && incrKey === 'fencing:order:123', 'fencing token 单调递增');
  ok(intervals.length === 1 && intervals[0].ms === 700 && evals.length === 0, '看门狗按 ttl 的 0.7 倍续期');
  intervals[0].fn();
  ok(evals.length === 1 && evals[0][0].includes("redis.call('get',KEYS[1])==ARGV[1]") && evals[0][0].includes('pexpire') && evals[0][1] === 1 && evals[0].at(-1) === sets[0][1], '续期前先校验 token：只续自己的锁');
  await lock.release();
  ok(cleared === intervals[0] && evals[1][0].includes("redis.call('get',KEYS[1])==ARGV[1]") && evals[1][0].includes("redis.call('del',KEYS[1])") && evals[1][0].includes('end return 0') && evals[1].at(-1) === sets[0][1], '释放：停看门狗，Lua 原子删锁（只删自己的）');
  setOk = false;
  ok((await inst.acquire('r')) === null, '锁被别人持有：返回 null');
  await m.handleOrder({ id: 9 });
  ok(retryCalls === 1 && orderCalls.length === 0, '没拿到锁：交给调用方决定（这里是稍后重试）');
  setOk = true;
  const noWatchdog = await inst.acquire('r2', { ttl: 1000, watchdog: false });
  ok(intervals.length === 1 && noWatchdog.fencing === 7, '关掉看门狗：不续期');
  await m.handleOrder({ id: 9 });
  ok(orderCalls.length === 1 && orderCalls[0][0] === 9 && typeof orderCalls[0][1] === 'number' && sets.at(-1)[0] === 'lock:order:9' && evals.at(-1)[0].includes("redis.call('del',KEYS[1])"), '拿到锁：带着 fencing token 处理订单，处理完释放');
});

await T('NODE-737 雪花 ID（修前机器 ID 分配是模块顶层 await，node 执行即 SyntaxError；起始时间注释写成了 2024-01-01 UTC，与数值差 8 小时）', async () => {
  const base = 1_750_000_000_000;
  const clock = { now: base, sameUntil: 0, calls: 0 };
  const DateStub = { now: () => { clock.calls++; return clock.calls <= clock.sameUntil ? base : clock.now; } };
  let claimed;
  const m = load('NODE-737', ['Snowflake', 'createSnowflake'], { require: realReq, Date: DateStub, claimMachineId: async (inst) => { claimed = inst; return 42; } });
  ok(await H.throws(() => new m.Snowflake(1024)) === 'BAD_MACHINE_ID' && await H.throws(() => new m.Snowflake(-1)) === 'BAD_MACHINE_ID', '机器 ID 越界：拒绝');
  clock.calls = 0; clock.sameUntil = 4098; clock.now = base + 1;
  const sf = new m.Snowflake(42);
  const ids = Array.from({ length: 4100 }, () => sf.next());
  ok(ids.length === 4100 && new Set(ids.map(String)).size === 4100, '同一毫秒内连发 4100 个：ID 不重复');
  ok((ids[4095] & 4095n) === 4095n && (ids[4096] & 4095n) === 0n && (ids[4096] >> 22n) - (ids[4095] >> 22n) === 1n, '序列用到 4095 后等下一毫秒，序列归零');
  const id = ids[0];
  ok((id >> 22n) + 1704038400000n === BigInt(base) && ((id >> 12n) & 1023n) === 42n && (id & 4095n) === 0n && typeof id === 'bigint', '位结构：41 位时间戳 + 10 位机器 + 12 位序列');
  ok(new Date(1704038400000).toISOString() === '2023-12-31T16:00:00.000Z', '起始时间与注释一致（东八区 2024-01-01 零点）');
  clock.calls = 1e9; clock.now = base + 10; const t1 = sf.next();
  clock.now = base - 50; const t2 = sf.next();
  ok((t2 >> 22n) === (t1 >> 22n) && (t2 & 4095n) === (t1 & 4095n) + 1n, '小回拨（≤100ms）：沿用上次时间戳，序列接着涨');
  clock.now = base - 200;
  ok(await H.throws(() => sf.next()) === 'CLOCK_BACKWARD_210ms', '大回拨：拒绝并报告回拨量');
  clock.now = base + 500; const t3 = sf.next();
  ok((t3 & 4095n) === 0n && (t3 >> 22n) === BigInt(base + 500) - 1704038400000n, '进入新的毫秒：序列归零');
  const sf2 = await m.createSnowflake('inst-1');
  ok(claimed === 'inst-1' && sf2 instanceof m.Snowflake && sf2.machineId === 42n, '启动时先领机器 ID，再建生成器');
});

await T('NODE-738 库存预扣（修前订单防重记录塞在库存 key 里——字符串 key 上跑 hexists / hset 会 WRONGTYPE；-2 没处理，重复请求会再扣一次库；落库失败没有回补）', async () => {
  const evals = []; const pubs = []; const redisOps = []; let r = 3; let cronSpec; let cronFn; let handler; let handlerEvent; let rowCount = 1; let dbErr = null; const notified = []; let diff = null; let synced;
  const redis = { eval: async (...a) => { evals.push(a); return r; }, incr: async (...a) => { redisOps.push(['incr', ...a]); }, hdel: async (...a) => { redisOps.push(['hdel', ...a]); }, set: async (...a) => { redisOps.push(['set', ...a]); } };
  const m = load('NODE-738', ['deduct', 'DEDUCT', 'startStockConsumer', 'startReconcile'], { require: realReq, redis, mq: { publish: async (...a) => { pubs.push(a); } }, SoldOut: class SoldOut extends Error { constructor() { super('sold out'); } }, db: { query: async () => { if (dbErr) throw dbErr; return { rowCount, rows: [{ id: 1 }] }; } }, notifySoldOut: async (id) => { notified.push(id); }, cron: (spec, fn) => { cronSpec = spec; cronFn = fn; }, reconcileStock: async () => diff, syncRedis: async (d) => { synced = d; } });
  ok(cronSpec === undefined, '加载时不注册对账任务');
  m.startStockConsumer({ on: (ev, fn) => { handlerEvent = ev; handler = fn; } });
  await m.deduct('sku1', 'o1');
  ok(evals[0][0] === m.DEDUCT && evals[0][1] === 2 && evals[0][2] === 'stock:sku1' && evals[0][3] === 'stock:orders:sku1' && evals[0][4] === 'o1', '预扣：库存与订单防重记录是两个 key');
  ok(m.DEDUCT.includes("hexists', KEYS[2]") && m.DEDUCT.includes("hset', KEYS[2]") && m.DEDUCT.includes("get', KEYS[1]") && m.DEDUCT.includes("decr', KEYS[1]"), 'Lua：幂等检查与防重记录走 KEYS[2]，扣减走 KEYS[1]');
  ok(pubs.length === 1 && pubs[0][0] === 'stock-deduct' && JSON.stringify(pubs[0][1]) === '{"sku":"sku1","orderId":"o1"}', '预扣成功后发 MQ 异步落库');
  r = -1; pubs.length = 0;
  ok(await H.throws(() => m.deduct('sku1', 'o2')) === 'sold out' && pubs.length === 0, '售罄：抛 SoldOut，不发 MQ');
  r = -2;
  await m.deduct('sku1', 'o1');
  ok(pubs.length === 0, '同一订单重复预扣：直接返回，不再发 MQ');
  r = 3;
  await handler({ sku: 'sku1', orderId: 'o5' });
  ok(handlerEvent === 'stock-deduct' && redisOps.length === 0 && notified.length === 0, '消费落库：DB 条件更新成功，不用补偿');
  rowCount = 0; await handler({ sku: 'sku1', orderId: 'o6' });
  ok(redisOps.length === 1 && redisOps[0].join() === 'incr,stock:sku1' && notified.join() === 'o6', 'DB 无库存：回补 Redis，并通知用户');
  rowCount = 1; dbErr = new Error('db down'); redisOps.length = 0;
  ok(await H.throws(() => handler({ sku: 'sku1', orderId: 'o7' })) === 'db down' && redisOps.map((o) => o[0]).join() === 'incr' && redisOps[0].join() === 'incr,stock:sku1' && notified.join() === 'o6', '落库失败：回补预扣的库存（补偿闭环），错误抛给 MQ；不触发售罄通知');
  dbErr = null;
  m.startReconcile();
  ok(cronSpec === '0 * * * *' && typeof cronFn === 'function', '每小时对账一次');
  await cronFn();
  ok(synced === undefined, '没有差异：不动 Redis');
  diff = { sku1: 1 };
  await cronFn();
  ok(synced === diff, '有差异：校准 Redis');
});

H.done(15);
})();
