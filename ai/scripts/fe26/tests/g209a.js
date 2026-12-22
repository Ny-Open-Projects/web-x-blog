// g209 行为断言 A 段：NODE-013 ~ NODE-149（12 段：4 张改动 + 8 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g209a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { Readable, Writable, PassThrough, pipeline } = require('node:stream');
const realReq = (n) => require(n);

(async () => {
await T('NODE-013 NDJSON 对象流：行被 chunk 截断要拼回、多字节字符不乱码、坏行跳过', async () => {
  const out = [];
  const m = load('NODE-013', ['JsonParseTransform'], {
    console: { log: (...a) => { out.push(a.join(' ')); }, error: (...a) => { out.push(a.join(' ')); } },
    require: (n) => (n === 'node:fs' ? { createReadStream: () => Readable.from([]) } : realReq(n)),
  });
  await H.tick(20);
  ok(out.join() === '订单总额: 0', '模块顶层的 pipeline 能跑通（空输入输出 0）');
  const feed = (chunks) => new Promise((res, rej) => {
    const t = new m.JsonParseTransform(); const warns = []; const objs = [];
    t.on('warn', (w) => { warns.push(w); });
    pipeline(Readable.from(chunks), t, new Writable({ objectMode: true, write(o, _e, cb) { objs.push(o); cb(); } }), (err) => (err ? rej(err) : res({ objs, warns })));
  });
  const r1 = await feed(['{"price":10,"count"', ':2}\n{"price":3.5,"count":4}']);
  ok(r1.warns.length === 0 && JSON.stringify(r1.objs) === '[{"price":10,"count":2},{"price":3.5,"count":4}]', '一行被 chunk 截断：拼回再解析；末尾没有换行的最后一行也要输出（修前半行直接被当坏行丢掉）');
  const r2 = await feed(['{"a":1}\nnot json\n{"a":2}\n']);
  ok(r2.objs.length === 2 && r2.warns.length === 1, '坏行跳过并告警，不中断整个流');
  const full = Buffer.from('{"name":"前端"}\n');
  const r3 = await feed([full.subarray(0, 13), full.subarray(13)]);
  ok(r3.objs.length === 1 && r3.objs[0].name === '前端', '多字节字符跨 chunk 边界：用 StringDecoder 拼回，不出乱码');
  const r4 = await feed(['\n\n{"a":1}\n\n']);
  ok(r4.objs.length === 1, '空行跳过');
});

await T('NODE-017 大请求体与 Slowloris 防护（核对无误）：声明超限直接 413、流式计数兜底、超时收紧', async () => {
  let handler = null; const listenCalls = [];
  const server = new EventEmitter();
  server.listen = (...a) => { listenCalls.push(a); };
  server.requestTimeout = 300000; server.headersTimeout = 60000;      // Node 18+ 的默认值，题卡负责收紧
  load('NODE-017', [], { require: (n) => (n === 'node:http' ? { createServer: (fn) => { handler = fn; return server; } } : realReq(n)) });
  const mk = () => {
    const req = new EventEmitter(); req.headers = {}; req.destroyed = false; req.destroy = () => { req.destroyed = true; };
    const res = { code: 0, ended: false, writeHead(c) { this.code = c; return this; }, end() { this.ended = true; } };
    return { req, res };
  };
  const MB = 1024 * 1024;
  let { req, res } = mk(); req.headers['content-length'] = String(6 * MB);
  handler(req, res);
  ok(res.code === 413 && res.ended && req.destroyed, '声明的 content-length 超过 5MB：直接 413 并断开');
  ({ req, res } = mk());
  handler(req, res);
  req.emit('data', Buffer.alloc(2 * MB)); req.emit('data', Buffer.alloc(2 * MB));
  ok(res.code === 0, '没超限不打断');
  req.emit('data', Buffer.alloc(2 * MB));
  ok(res.code === 413 && res.ended && req.destroyed, 'chunked 没有 content-length：实际累计超过 5MB 才 413');
  ({ req, res } = mk());
  handler(req, res);
  req.emit('data', Buffer.from('hi')); req.emit('end');
  ok(res.code === 200 && res.ended, '正常请求：200');
  ok(server.requestTimeout === 30000 && server.headersTimeout === 25000 && server.maxHeadersCount === 200 && server.maxConnections === 2000, '整个请求 30s、header 25s、连接数兜底 2000');
  ok(listenCalls.length === 1 && listenCalls[0][0] === 3000, '监听 3000');
  const sock = { ms: null, cb: null, destroyed: false, setTimeout(ms, cb) { this.ms = ms; this.cb = cb; }, destroy() { this.destroyed = true; } };
  server.listeners('connection')[0](sock);
  ok(sock.ms === 60000 && typeof sock.cb === 'function', '每个连接 60s 空闲超时');
  sock.cb();
  ok(sock.destroyed, '空闲到点踢掉连接');
});

await T('NODE-057 hydration 注入防 XSS（核对无误）：转义 < > & 与行分隔符，内联脚本不会闭合', async () => {
  let captured = null; let piped = null;
  const m = load('NODE-057', ['serializeState', 'renderWithState'], { require: (n) => (n === 'react-dom/server' ? { renderToPipeableStream: (el, opts) => { captured = { el, opts }; return { pipe: (res) => { piped = res; } }; } } : realReq(n)) });
  const evil = '</script><script>steal()</script>\u2028&';
  const s = m.serializeState({ user: { name: evil } });
  ok(!s.includes('<') && !s.includes('>') && !s.includes('&') && s.includes('\\u003c/script\\u003e') && JSON.parse(s).user.name === evil, '序列化后没有裸的 < > &，JSON.parse 能原样还原');
  const appEl = { type: 'App', props: {} }; const res = {};
  m.renderWithState(res, appEl, { user: { name: evil } });
  const script = H.findAll(captured.el, (e) => e.type === 'script')[0];
  const html = script.props.dangerouslySetInnerHTML.__html;
  const literal = html.match(/^window\.__INITIAL_STATE__ = JSON\.parse\((.*)\)$/);
  ok(literal && !html.includes('</script>') && JSON.parse(JSON.parse(literal[1])).user.name === evil, '内联脚本里不含 </script>，字面量求值后能还原出原始状态');
  ok(Array.isArray(captured.el.props.children) && captured.el.props.children[1] === appEl, '脚本与应用组件并列渲染');
  captured.opts.onShellReady();
  ok(piped === res, 'shell 就绪后把流接到响应上');
});

await T('NODE-094 Feature Flag 求值引擎：白名单 → 属性 → 百分比 → 默认值', async () => {
  const calls = [];
  const m = load('NODE-094', ['isEnabled', 'registerFlagRoutes', 'hash'], {
    metrics: { increment: (...a) => { calls.push(a); } }, renderNewCheckout: async () => 'NEW', renderLegacyCheckout: async () => 'LEGACY',
  });
  ok(m.isEnabled('new-checkout', { uid: 42, attrs: {} }) === true && m.isEnabled('new-checkout', { uid: 7, attrs: { country: 'SG' } }) === true, '白名单、用户属性命中');
  ok(m.isEnabled('new-checkout', { uid: 7, attrs: { country: 'US' } }) === false && m.isEnabled('nope', { uid: 1 }) === false, '都没命中：回默认值；未登记的开关');
  ok(m.hash('new-checkout', 7) === m.hash('new-checkout', 7), '哈希稳定');
  let hit = 0;
  for (let uid = 100; uid < 400; uid++) {
    const want = m.hash('new-checkout', uid) < 20;
    if (m.isEnabled('new-checkout', { uid, attrs: {} }) !== want) { hit = -999; break; }
    if (want) hit++;
  }
  ok(hit >= 20 && hit <= 100, `300 个用户里约两成命中 20% 放量（实际 ${hit}）`);
  const routes = {}; m.registerFlagRoutes({ get: (p, h) => { routes[p] = h; } });
  const ctx = { state: { user: { uid: 1 } }, get: (h) => (h === 'x-country' ? 'US' : undefined) };
  await routes['/checkout'](ctx);
  ok(ctx.body === 'NEW' && calls[0][0] === 'flag_exposure' && calls[0][1].flag === 'new-checkout' && calls[0][1].variant === 'on', '路由挂得上（修前模块顶层引用未定义的 app）；命中走新版并记曝光');
  const ctx2 = { state: { user: { uid: 7 } }, get: () => 'US' };
  await routes['/checkout'](ctx2);
  ok(ctx2.body === 'LEGACY' && calls[1][1].variant === 'off', '未命中走旧版');
});

await T('NODE-104 线程池饥饿（核对无误）：排队耗时可观测，事件循环 lag 不受影响', async () => {
  const out = []; let interval = null;
  load('NODE-104', [], {
    require: realReq, console: { log: (...a) => { out.push(a.join(' ')); }, error: (...a) => { out.push(a.join(' ')); } },
    setInterval: (fn) => { interval = fn; return { unref() {} }; },
  });
  await H.tick(400);
  const line = out.find((s) => s.startsWith('pbkdf2 观测耗时 ms ='));
  ok(line && Number(line.split('= ')[1]) >= 0, '大文件读与 pbkdf2 同时发起：打印 pbkdf2 的观测耗时');
  interval();
  ok(out.some((s) => s.startsWith('eventloop p99 ms =')), '定时输出事件循环 p99');
});

await T('NODE-106 AsyncLocalStorage 追踪请求上下文（核对无误）', async () => {
  const logs = []; const queries = [];
  const m = load('NODE-106', ['installTraceContext', 'orderDbQuery', 'upstreamHeaders'], {
    require: realReq, logger: { info: (o, msg) => { logs.push([o, msg]); } }, db: { query: async (sql, params) => { queries.push([sql, params]); return 'rows'; } },
  });
  let mw = null; m.installTraceContext({ use: (fn) => { mw = fn; } });
  ok(typeof mw === 'function', '中间件挂得上（修前模块顶层引用未定义的 app）');
  const ctx = { get: (h) => (h === 'x-trace-id' ? 'tid-1' : ''), state: { uid: 7 } };
  const headers = await mw(ctx, async () => {
    await H.tick(5);
    ok((await m.orderDbQuery('select 1', [])) === 'rows' && logs[0][0].traceId === 'tid-1' && logs[0][0].uid === 7 && logs[0][0].sql === 'select 1' && logs[0][1] === 'db query', '深层函数不传参也能拿到 traceId / uid，异步之后仍在作用域内');
    return m.upstreamHeaders({ a: 1 });
  });
  ok(headers['x-trace-id'] === 'tid-1' && headers.a === 1, '下游请求头自动透传 traceId');
  await mw({ get: () => '', state: { uid: 1 } }, async () => { ok(/^[0-9a-f-]{36}$/.test(m.upstreamHeaders()['x-trace-id']), '没带 trace 头就生成 UUID'); });
  await m.orderDbQuery('x', []);
  ok(logs.at(-1)[0].traceId === undefined && queries.length === 2, '作用域外没有上下文（得到 undefined 而不是串请求）');
});

await T('NODE-107 Node 与浏览器事件循环对照（核对无误）', async () => {
  const out = [];
  // 放到宏任务里跑：和真实脚本一样在同步代码结束后进入检查点（在微任务里跑的话顺序会不同）
  let sync = null;
  await new Promise((r) => setImmediate(() => { load('NODE-107', [], { console: { log: (s) => { out.push(s); } } }); sync = out.slice(); r(); }));
  ok(sync.join() === '1,2', '同步代码先执行');
  await new Promise((r) => setImmediate(r));
  ok(out.slice(2, 4).join('|') === 'nextTick 优先于 Promise|3', 'nextTick 队列先于微任务清空');
  await new Promise((r) => setTimeout(r, 30));
  ok(out.slice(4).sort().join('|') === '4|setImmediate 走 check 阶段' && out.length === 6, '宏任务与 check 阶段随后执行');
});

await T('NODE-121 连接池调优（核对无误，mysql2 是外部依赖）：池参数、排队与在用数监控', async () => {
  const opts = []; let pool = null; const inc = []; const gauge = []; let interval = null;
  class FakePool extends EventEmitter { constructor(o) { super(); opts.push(o); this.pool = { _allConnections: new Array(20).fill({}), _freeConnections: new Array(12).fill({}) }; } }
  load('NODE-121', [], {
    require: (n) => (n === 'mysql2/promise' ? { createPool: (o) => (pool = new FakePool(o)) } : realReq(n)),
    metrics: { inc: (k) => { inc.push(k); }, gauge: (k, v) => { gauge.push([k, v]); } }, setInterval: (fn) => { interval = fn; return { unref() {} }; },
  });
  const o = opts[0];
  ok(o.connectionLimit === 20 && o.queueLimit === 200 && o.waitForConnections === true && o.maxIdle === 10 && o.idleTimeout === 60_000 && o.connectTimeout === 3000 && o.enableKeepAlive === true && o.database === 'shop', '池参数');
  pool.emit('enqueue');
  ok(inc.join() === 'db_pool_enqueue', '排队事件计数');
  interval();
  ok(gauge[0].join() === 'db_pool_in_use,8', '在用连接数 = 全部连接 - 空闲连接');
});

await T('NODE-135 RED 指标（prom-client 是外部依赖）：标签用路由模板、成功失败都计数', async () => {
  const made = []; let collect = null;
  class Metric { constructor(o) { made.push(o); this.o = o; } inc(x) { this.last = x; } startTimer(l) { this.labels = l; return () => { this.ended = true; }; } }
  const client = { Registry: class {}, collectDefaultMetrics: (o) => { collect = o; }, Counter: Metric, Histogram: Metric };
  const m = load('NODE-135', ['installMetrics', 'httpTotal', 'httpDuration', 'register'], { require: (n) => (n === 'prom-client' ? client : realReq(n)) });
  ok(collect && collect.register === m.register && made[0].labelNames.join() === 'method,route,status' && made[1].buckets.length === 7, 'Counter 带方法 / 路由 / 状态标签，Histogram 7 个桶');
  let mw = null; m.installMetrics({ use: (fn) => { mw = fn; } });
  ok(typeof mw === 'function', '中间件挂得上（修前模块顶层引用未定义的 app）');
  const ctx = { routerPath: '/user/:id', method: 'GET', status: 404 };
  await mw(ctx, async () => {});
  ok(m.httpTotal.last.route === '/user/:id' && m.httpTotal.last.status === 404 && m.httpDuration.labels.route === '/user/:id' && m.httpDuration.ended, '标签是路由模板，不是真实路径');
  const bad = { method: 'POST', status: 500 };
  ok((await H.throws(() => mw(bad, async () => { throw new Error('boom'); }))) === 'boom' && m.httpTotal.last.route === 'unmatched' && m.httpDuration.ended, '下游抛错也计数并计时（finally）');
});

await T('NODE-138 内存快照工作流：信号触发写快照、堆指标上报', async () => {
  const before = process.listeners('SIGUSR2');
  const out = []; const gauges = []; const snaps = []; let interval = null; let unrefd = false;
  load('NODE-138', [], {
    require: (n) => (n === 'v8' ? { writeHeapSnapshot: (p) => { snaps.push(p); return p; } } : realReq(n)),
    console: { log: (...a) => { out.push(a.join(' ')); }, error: (...a) => { out.push(a.join(' ')); } },
    metrics: { gauge: (k, v) => { gauges.push([k, v]); } }, setInterval: (fn) => { interval = fn; return { unref() { unrefd = true; } }; },
  });
  const added = process.listeners('SIGUSR2').filter((f) => !before.includes(f));
  try {
    ok(added.length === 1, '注册了 SIGUSR2 处理器（修前 timers.setInterval(0, fn) 参数写反，一加载就 TypeError）');
    added[0]();
    ok(/^\/tmp\/heap-\d+\.heapsnapshot$/.test(snaps[0]) && out[0] === 'snapshot written: ' + snaps[0], '收到信号写快照并打印路径');
  } finally { for (const f of added) process.removeListener('SIGUSR2', f); }
  interval();
  ok(gauges.map((g) => g[0]).join() === 'heap_used_mb,rss_mb,external_mb' && gauges.every((g) => typeof g[1] === 'number' && g[1] >= 0) && unrefd, '每 10 秒上报 heapUsed / rss / external（MB），定时器不阻止退出');
});

await T('NODE-149 服务发现（核对无误）：注册、续约、过期摘除', async () => {
  let sweep = null; let sweepMs = 0;
  const m = load('NODE-149', ['register', 'renew', 'discover'], { setInterval: (fn, ms) => { sweep = fn; sweepMs = ms; return {}; } });
  m.register('svc', { addr: 'a:1', weight: 2 }, 40);
  m.register('svc', { addr: 'a:2', weight: 1 });
  m.register('other', { addr: 'b:1', weight: 1 });
  ok(m.discover('svc').map((x) => x.addr + ':' + x.weight).sort().join() === 'a:1:2,a:2:1' && m.discover('none').length === 0, '按服务名发现，只带地址与权重');
  await H.tick(60);
  ok(m.discover('svc').map((x) => x.addr).join() === 'a:2', 'TTL 过期的实例立刻不可见');
  sweep();
  ok(sweepMs === 5000 && m.discover('svc').length === 1, '定时清扫摘除过期实例');
  m.renew('svc', 'a:2', 20);
  await H.tick(40); sweep();
  ok(m.discover('svc').length === 0, '停止续约：到期摘除');
  m.renew('svc', 'a:9', 60_000);
  ok(m.discover('svc').map((x) => x.addr).join() === 'a:9', '续约时实例不在：重新注册');
});

await T('NODE-129 原型污染防御（核对无误）：黑名单键拦截、只合并 plain object（本段放最后：题卡会冻结 Object.prototype）', async () => {
  const m = load('NODE-129', ['safeMerge', 'isPlain'], {});
  const evil = JSON.parse('{"__proto__": {"isAdmin": true}}');
  const t1 = m.safeMerge({}, evil);
  ok(({}).isAdmin === undefined && Object.keys(t1).length === 0, '请求体里的 __proto__ 被拦下，不会写穿原型');
  const t2 = m.safeMerge({ a: { x: 1 }, list: [1] }, { a: { y: 2 }, list: [9], n: null, d: new Date(0) });
  ok(t2.a.x === 1 && t2.a.y === 2 && t2.list.join() === '9' && t2.n === null && t2.d.getTime() === 0, '两侧都是 plain object 才递归合并，其余直接赋值');
  const t3 = m.safeMerge({}, JSON.parse('{"constructor": {"prototype": {"isAdmin": true}}}'));
  ok(Object.keys(t3).length === 0 && ({}).isAdmin === undefined, 'constructor / prototype 同样拦截');
  ok(m.isPlain({}) && !m.isPlain([]) && !m.isPlain(null) && !m.isPlain(Object.create(null)) && Object.isFrozen(Object.prototype) && Object.isFrozen(Array.prototype), 'isPlain 判定；兜底冻结已生效');
});

H.done(12);
})();
