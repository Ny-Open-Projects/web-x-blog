// g165 行为断言 A 段：WEB-159 ~ WEB-223（15 张：2 张改动 WEB-197、198 + 13 张未改的冒烟；WEB-165/166 是实跑器工具限制，用替身核对）
// WEB 卡用替身真调用一遍（浏览器全局、DB、caches、fetch、定时器都换成可观测的替身，不联网）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g165a.js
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
await T('WEB-159（未改；localStorage 由替身提供，实跑器记 OK(shim)）storage 序列化陷阱与统一封装', async () => {
  const c = cap(); const store = new Map(); const winHandlers = {}; const synced = [];
  const localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  const m = load('WEB-159', ['setJSON', 'getJSON'], { console: c, localStorage, window: { addEventListener: (ev, fn) => { winHandlers[ev] = fn; } }, currentState: { id: 1 }, sync: () => synced.push(1) });
  ok(flat(c.logs) === 'false|{}', '实测印证答句：Date 变字符串所以不是 Date，Map 序列化成空对象');
  ok(typeof winHandlers.storage === 'function', '挂了 storage 事件监听');
  m.setJSON('k1', { a: 1 });
  ok(store.get('k1') === '{"v":{"a":1}}', 'setJSON 统一包一层 { v: value }');
  ok(JSON.stringify(m.getJSON('k1')) === '{"a":1}' && m.getJSON('missing') === null && m.getJSON('missing', 'fb') === 'fb', 'getJSON 取出原值；缺省走 fallback');
  store.set('dirty', '{not json');
  ok(m.getJSON('dirty', 'safe') === 'safe', '脏数据 JSON.parse 抛错时兜底');
  winHandlers.storage({ key: 'meta', newValue: JSON.stringify({ v: { id: 1 } }) });
  winHandlers.storage({ key: 'other', newValue: 'x' });
  ok(synced.length === 0, '先 parse 再比较：内容没变不触发 sync，别的 key 直接忽略');
  winHandlers.storage({ key: 'meta', newValue: JSON.stringify({ v: { id: 2 } }) });
  ok(synced.length === 1, 'parse 后内容不同才同步');
});

await T('WEB-163（未改）离线优先同步队列：幂等 ID + 冲突 / 5xx 处理', async () => {
  const dbOps = []; const deletes = []; const conflicts = []; let backoffs = 0; let flushCalls = 0; const fetched = []; let resps = [];
  const db = {
    get: async (s, k) => { dbOps.push(['get', s, k]); return { version: 7 }; },
    put: async (s, v) => { dbOps.push(['put', s, v]); },
    getAll: async (s) => { dbOps.push(['getAll', s]); return ops; },
    delete: async (s, k) => { deletes.push([s, k]); },
  };
  const ops = [{ mutationId: 'm1' }, { mutationId: 'm2' }, { mutationId: 'm3' }, { mutationId: 'm4' }];
  const fetchStub = async (u, o) => { fetched.push([u, o]); return resps.shift(); };
  const m = load('WEB-163', ['enqueue', 'flush'], { db, fetch: fetchStub, crypto: { randomUUID: () => 'uuid-1' }, scheduleFlush: () => { flushCalls++; }, backoff: () => { backoffs++; }, resolveConflict: (...a) => conflicts.push(a) });
  const mut = { docId: 'd1', text: 'hi' };
  await m.enqueue(mut);
  ok(mut.mutationId === 'uuid-1' && mut.baseVersion === 7, '入队时生成唯一 mutationId，并记下 baseVersion');
  ok(dbOps.some((o) => o[0] === 'put' && o[1] === 'syncQueue') && flushCalls === 1, '落到 syncQueue 并触发 flush');
  resps = [
    { status: 200 },
    { status: 409, json: async () => ({ serverDoc: { version: 9 } }) },
    { status: 200 },
    { status: 500 },
  ];
  await m.flush();
  ok(deletes.length === 2 && deletes[0][1] === 'm1' && deletes[1][1] === 'm3', '200 确认后从队列删除');
  ok(conflicts.length === 1 && conflicts[0][0].mutationId === 'm2' && conflicts[0][1].version === 9, '409 把服务端版本交给 resolveConflict');
  ok(backoffs === 1 && fetched.length === 4, '500 触发 backoff 并中断本轮');
  ok(fetched[0][1].method === 'POST' && JSON.parse(fetched[0][1].body).mutationId === 'm1', '按操作 PUT/POST 同步队列里的 op');
});

await T('WEB-164（未改；实跑器替身只支持两参形式记 ERR，属工具限制）Web Locks 独占与 ifAvailable', async () => {
  const calls = []; const logs = cap(); const deleted = []; let migrated = 0;
  const navigator = { locks: { request: (name, opts, cb) => { const fn = typeof opts === 'function' ? opts : cb; const o = typeof opts === 'function' ? undefined : opts; calls.push({ name, o, fn }); return Promise.resolve('ok'); } } };
  await loadTLA('WEB-164', {
    navigator, console: logs,
    findStaleEntries: async () => ['k1', 'k2'],
    db: { delete: async (s, k) => { deleted.push([s, k]); } },
    runMigrationOnce: async () => { migrated++; },
  });
  ok(calls.length === 2 && calls[0].name === 'cache-gc' && calls[0].o && calls[0].o.ifAvailable === true, '清理用 ifAvailable: true（抢不到就跳过）');
  ok(calls[1].name === 'db-migrate' && calls[1].o === undefined, '迁移不加 ifAvailable：排队等锁');
  await calls[0].fn(null);
  ok(deleted.length === 0, '抢不到锁（lock 为 null）：直接跳过');
  await calls[0].fn({ name: 'cache-gc' });
  ok(deleted.length === 2 && deleted[0][1] === 'k1' && deleted[1][1] === 'k2' && flat(logs.logs) === 'gc done by this tab', '拿到锁：删掉过期条目并打点');
  await calls[1].fn({});
  ok(migrated === 1, '迁移在锁回调里执行');
});

await T('WEB-165（未改；实跑器 performance 替身返回空数组记 ERR，属工具限制）Navigation Timing 字段拆解', async () => {
  let nav; const reported = [];
  const perf = { getEntriesByType: (t) => (t === 'navigation' ? [nav] : []) };
  nav = { type: 'reload', startTime: 0, redirectStart: 0, redirectEnd: 0, domainLookupStart: 10, domainLookupEnd: 30, connectStart: 30, connectEnd: 100, secureConnectionStart: 60, responseStart: 150, responseEnd: 200, domContentLoadedEventEnd: 500, loadEventEnd: 900 };
  load('WEB-165', [], { performance: perf, report: (...a) => reported.push(a) });
  const t = reported[0][1];
  ok(reported[0][0] === 'navigation-timing' && t.type === 'reload' && t.redirect === 0 && t.dns === 20, 'type、重定向、DNS 段');
  ok(t.tcp === 30 && t.tls === 40 && t.ttfb === 150 && t.download === 50 && t.domReady === 500 && t.load === 900, 'TCP（到 secureConnectionStart 为止）、TLS、TTFB、下载与里程碑');
  nav = { ...nav, secureConnectionStart: 0, connectStart: 30, connectEnd: 100 };
  load('WEB-165', [], { performance: perf, report: (...a) => reported.push(a) });
  const t2 = reported[1][1];
  ok(t2.tcp === 70 && t2.tls === 0, '无 TLS（secureConnectionStart 为 0）：整段算 TCP，TLS 记 0');
});

await T('WEB-166（未改；实跑器 resource 替身返回空数组记 ERR，属工具限制）Resource Timing 与 TAO', async () => {
  const c = cap();
  const entry = { name: 'https://cdn.example.com/app.js', startTime: 5, requestStart: 0, nextHopProtocol: 'h3', domainLookupStart: 1, domainLookupEnd: 11, connectStart: 11, connectEnd: 31, responseStart: 101, transferSize: 0 };
  load('WEB-166', [], { console: c, performance: { getEntriesByType: () => [entry] } });
  ok(flat(c.logs) === '0|{"protocol":"h3","dns":10,"tcp":20,"ttfb":96,"size":0}', '未配 TAO：requestStart / transferSize 读到 0；其余字段照常算（ttfb 用 startTime 为基准）');
});

await T('WEB-171（未改；PerformanceObserver 靠替身，实跑器记 OK(shim)）分位数聚合上报', async () => {
  const obs = []; const handlers = {}; const sent = []; const c = cap();
  class PO { constructor(cb) { this.cb = cb; obs.push(this); } observe(o) { this.opts = o; } }
  const m = load('WEB-171', ['Quantile'], { PerformanceObserver: PO, window: { addEventListener: (ev, fn) => { handlers[ev] = fn; } }, navigator: { sendBeacon: (u, b) => sent.push([u, b]) }, console: c });
  ok(obs.length === 1 && obs[0].opts.type === 'largest-contentful-paint' && obs[0].opts.buffered === true, '只订阅 LCP 且带 buffered');
  const q = new m.Quantile();
  ok(q.p(0.5) === null, '没有样本返回 null');
  [40, 10, 30, 20].forEach((v) => q.push(v));
  ok(q.p(0.5) === 20 && q.p(0.75) === 30 && q.p(0.95) === 40, '排序后按位取：P50=20、P75=30、P95=40');
  obs[0].cb({ getEntries: () => [{ startTime: 1200 }, { startTime: 2500 }] });
  obs[0].cb({ getEntries: () => [{ startTime: 3000 }] });
  obs[0].cb({ getEntries: () => [{ startTime: 5000 }] });
  handlers.pagehide();
  ok(sent.length === 1 && sent[0][0] === '/rum', '离开页面时一次性上报');
  const body = JSON.parse(sent[0][1]);
  ok(body.metric === 'lcp' && body.n === 3 && body.p50 === 3000 && body.p75 === 5000 && body.p95 === 5000, '每批取最后一条样本，带指标名、分位数与样本量');
});

await T('WEB-184（未改；window 靠替身，实跑器记 OK(shim)）切网中止在途请求与抖动重连', async () => {
  const fetches = []; const timers = []; const winHandlers = {}; const rendered = []; const retries = [];
  const fetchStub = (url, opts) => {
    const rec = { url, opts, aborted: false };
    fetches.push(rec);
    return new Promise((resolve, reject) => {
      rec.resolve = resolve; rec.reject = reject;
      opts.signal.addEventListener('abort', () => { rec.aborted = true; const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
    });
  };
  const m = load('WEB-184', ['loadFeed'], { fetch: fetchStub, window: { addEventListener: (ev, fn) => { winHandlers[ev] = fn; } }, render: (d) => rendered.push(d), scheduleRetry: () => retries.push(1), setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; } });
  ok(typeof winHandlers.offline === 'function' && typeof winHandlers.online === 'function', '挂了 offline / online 监听');
  const p1 = m.loadFeed();
  await flush(5);
  ok(fetches.length === 1 && fetches[0].url === '/api/feed' && fetches[0].opts.signal && !fetches[0].aborted, '请求带 AbortSignal');
  const p2 = m.loadFeed();
  await flush(5);
  ok(fetches[0].aborted && fetches.length === 2 && retries.length === 0, '再次加载：旧请求被 abort，AbortError 不触发重试');
  fetches[1].resolve({ json: async () => ({ feed: 1 }) });
  await p2;
  ok(JSON.stringify(rendered) === '[{"feed":1}]', '新请求成功并渲染');
  const p3 = m.loadFeed();
  await flush(5);
  winHandlers.offline();
  await flush(5);
  ok(fetches[2].aborted && retries.length === 0, 'offline：中止在途请求，不算失败重试');
  winHandlers.online();
  ok(timers.length === 1 && timers[0][1] >= 500 && timers[0][1] < 2000, 'online：延迟在 0.5~2 秒间抖动后再拉取（不立即打回源站）');
  timers[0][0]();
  await flush(5);
  ok(fetches.length === 4, '延迟到点后重新拉取');
  fetches[3].reject(new Error('network down'));
  await flush(5);
  ok(retries.length === 1, '非 AbortError 的失败才 scheduleRetry');
  await Promise.allSettled([p1, p3]);
});

await T('WEB-191（未改；ioredis 是外部依赖，实跑器记 EXT）WebSocket 多实例 + Redis 扇出', async () => {
  const insts = []; const c = cap(); let connHandler; const wsSent = [];
  class FakeRedis { constructor() { insts.push(this); this.handlers = {}; } psubscribe(p) { this.psub = p; } on(ev, fn) { this.handlers[ev] = fn; } publish(ch, msg) { this.published = [ch, msg]; return Promise.resolve(1); } }
  const wss = { clients: [], on: (ev, fn) => { connHandler = fn; } };
  const m = load('WEB-191', ['broadcast'], { console: c, require: (n) => (n === 'ioredis' ? FakeRedis : ext(n)), wss });
  ok(insts.length === 2 && insts[0].psub === 'chat:*' && typeof insts[0].handlers.pmessage === 'function', '订阅端 psubscribe chat:* 并挂 pmessage');
  const ws = { send: (msg) => wsSent.push(msg) };
  connHandler(ws, { url: '/ws?room=room1' });
  ok(ws.room === 'room1' && wsSent[0] === '{"t":"sync"}', '连上先下发 sync，提示前端回传 lastId 做增量补偿');
  const wsB = { send: (msg) => wsSent.push(['B', msg]), readyState: 0 }; wsB.room = 'room1';
  const wsC = { send: (msg) => wsSent.push(['C', msg]), readyState: 1 }; wsC.room = 'room2';
  const wsD = { send: (msg) => wsSent.push(['D', msg]), readyState: 1 }; wsD.room = 'room1';
  ws.readyState = 1;
  wss.clients = [ws, wsB, wsC, wsD];
  const payload = JSON.stringify({ room: 'room1', text: 'hi' });
  insts[0].handlers.pmessage('chat:*', 'chat:room1', payload);
  ok(wsSent.filter((x) => typeof x === 'string').length === 2 && wsSent.includes(payload) && wsSent.some((x) => x[0] === 'D') && !wsSent.some((x) => x[0] === 'B') && !wsSent.some((x) => x[0] === 'C'), '只投给本实例上同 room 且 readyState 为 1 的连接');
  m.broadcast('room1', { text: 'yo' });
  ok(insts[1].published[0] === 'chat:*' && insts[1].published[1] === '{"room":"room1","text":"yo"}', '发布方 publish 到 chat:*（psubscribe 通配收到），带 room 字段供实例过滤');
});

await T('WEB-193（未改）大文件分段并发下载', async () => {
  let total = 800; let rangesOk = true; const fetched = []; const progress = []; let streamArg = null; let conc = 0; let invalidRange = 0;
  const fetchStub = async (url, opts = {}) => {
    fetched.push([url, opts]);
    if (opts.method === 'HEAD') return { headers: { get: (k) => ({ 'content-length': String(total), 'accept-ranges': rangesOk ? 'bytes' : 'none' })[k.toLowerCase()] }, status: 200 };
    const m = /bytes=(\d+)-(\d+)/.exec(opts.headers.Range);
    const start = +m[1]; const end = +m[2];
    if (end < start) { invalidRange++; throw new Error('invalid range'); }
    return { status: 206, arrayBuffer: async () => new ArrayBuffer(end - start + 1) };
  };
  const m = load('WEB-193', ['downloadLarge'], { fetch: fetchStub, URL: { createObjectURL: (b) => `blob:${b.size}` }, parallel: (list, n, fn) => { conc = n; return Promise.all(list.map(fn)); }, singleStreamDownload: async (u) => { streamArg = u; return 'STREAM'; } });
  const out = await m.downloadLarge('/file', (p) => progress.push(p));
  const gets = fetched.filter(([, o]) => o.headers && o.headers.Range).map(([, o]) => o.headers.Range);
  ok(total === 800 && gets.join(',') === 'bytes=0-99,bytes=100-199,bytes=200-299,bytes=300-399,bytes=400-499,bytes=500-599,bytes=600-699,bytes=700-799', '按 Content-Length 切成 8 段，Range 首尾衔接无缺口');
  ok(conc === 8 && progress.length === 8 && progress[7] === 1 && progress[0] === 0.125, '并发 8 段，进度实时聚合到 100%');
  ok(out === 'blob:800' && fetched[0][1].method === 'HEAD', 'HEAD 探测后拼成整块 Blob');
  total = 1001;
  fetched.length = 0; progress.length = 0;
  await m.downloadLarge('/big', () => {});
  const gets2 = fetched.filter(([, o]) => o.headers && o.headers.Range).map(([, o]) => o.headers.Range);
  ok(gets2.length === 8 && gets2[7] === 'bytes=882-1000', '非整除长度：最后一段收到 total-1 为止，总覆盖 1001 字节');
  rangesOk = false;
  const out2 = await m.downloadLarge('/nostream', () => {});
  ok(out2 === 'STREAM' && streamArg === '/nostream' && fetched.filter(([u]) => u === '/nostream').length === 1, '不支持 Range（Accept-Ranges 不是 bytes）：退化为单线程流式');
});

await T('WEB-197 三层缓存（修前接口成功不写 IDB，IDB 兜底永远读到空；cache.put 也未 await）', async () => {
  let fetchHandler; const cachesOpened = []; const puts = []; let cacheMatch; const dbOps = []; let idbValue; let fetchImpl; const fetched = []; let cfArg = null; let nfArg = null;
  const self = { addEventListener: (ev, fn) => { if (ev === 'fetch') fetchHandler = fn; } };
  const caches = { open: async (n) => { cachesOpened.push(n); return { put: async (req, res) => { puts.push([req, res]); } }; }, match: async (req) => cacheMatch };
  const db = { put: async (...a) => { dbOps.push(['put', ...a]); }, get: async (...a) => { dbOps.push(['get', ...a]); return idbValue; } };
  const fetchStub = async (req) => { fetched.push(req); if (fetchImpl === 'throw') throw new Error('offline'); return fetchImpl; };
  const m = load('WEB-197', [], { self, caches, db, fetch: fetchStub, cacheFirst: (r) => { cfArg = r; return Promise.resolve('CF'); }, networkFirst: (r) => { nfArg = r; return Promise.resolve('NF'); } });
  const dispatch = (path) => { let responded; const req = { url: 'https://app.example.com' + path, method: 'GET' }; fetchHandler({ request: req, respondWith: (p) => { responded = p; } }); return { req, responded }; };
  ok((await dispatch('/static/app.js').responded) === 'CF' && cfArg.url === 'https://app.example.com/static/app.js', '/static/：走 cache-first');
  ok((await dispatch('/').responded) === 'NF' && nfArg.url === 'https://app.example.com/', '根路径（HTML）：走 network-first');
  ok((await dispatch('/app/home').responded) === 'NF', '/app 前缀的 HTML 也走 network-first');
  const res1 = new Response('{"v":1}', { status: 200, headers: { 'content-type': 'application/json' } });
  fetchImpl = res1;
  const d1 = dispatch('/api/item/1');
  const r1 = await d1.responded;
  ok(r1 === res1 && (await r1.json()).v === 1, '/api/：网络优先，原响应原样返回');
  ok(cachesOpened.includes('api-v1') && puts.length === 1 && puts[0][0] === d1.req, '成功响应 clone 一份进 Cache API');
  ok(dbOps.length === 1 && dbOps[0][0] === 'put' && dbOps[0][1] === 'apiBackup' && JSON.stringify(dbOps[0][2]) === '{"v":1}' && dbOps[0][3] === 'https://app.example.com/api/item/1', '接口数据同时落 IDB 兜底（key 是 URL）');
  ok(fetched.length === 1 && fetched[0] === d1.req, '只发起一次网络请求');
  fetchImpl = 'throw'; cacheMatch = new Response('cached-body', { status: 200 });
  const d2 = dispatch('/api/item/1'); const r2 = await d2.responded;
  ok((await r2.text()) === 'cached-body', '断网：Cache API 命中直接返回');
  fetchImpl = 'throw'; cacheMatch = undefined; idbValue = { v: 2 };
  const d3 = dispatch('/api/item/2'); const r3 = await d3.responded;
  ok(r3.status === 200 && r3.headers.get('content-type') === 'application/json' && (await r3.json()).v === 2, 'Cache 未命中：IDB 里取结构化数据拼成 JSON 响应');
  fetchImpl = 'throw'; cacheMatch = undefined; idbValue = undefined;
  const d4 = dispatch('/api/item/3'); const r4 = await d4.responded;
  ok(r4.status === 503 && (await r4.text()) === 'offline', '三层都没有：503 offline');
});

await T('WEB-198 采集 SDK 网络容错（修前退避 delay 是局部变量，每次失败都重置，永远只等 2 秒）', async () => {
  const beacons = []; const dbPuts = []; const dbDeletes = []; let dbItems = []; let beaconOk = true; let fetchImpl; const fetchCalls = []; const timers = []; const winHandlers = {};
  const m = load('WEB-198', ['queue', 'drainRetryQueue'], {
    navigator: { sendBeacon: (...a) => { beacons.push(a); return beaconOk; } },
    db: { put: async (...a) => { dbPuts.push(a); }, delete: async (...a) => { dbDeletes.push(a); }, getAll: async () => dbItems },
    window: { addEventListener: (ev, fn) => { winHandlers[ev] = fn; } },
    fetch: async (...a) => { fetchCalls.push(a); return fetchImpl(...a); },
    setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; },
  });
  ok(typeof winHandlers.online === 'function', 'online 时自动补传');
  await m.queue.push({ type: 'click' });
  ok(beacons.length === 1 && beacons[0][0] === '/collect' && beacons[0][1] === '{"type":"click"}' && dbPuts.length === 0, 'sendBeacon 成功就不入队');
  beaconOk = false;
  await m.queue.push({ type: 'click', x: 1 });
  ok(dbPuts.length === 1 && dbPuts[0][0] === 'retryQueue' && dbPuts[0][1].event.x === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(dbPuts[0][1].id), 'sendBeacon 失败：带 UUID 落 retryQueue 持久队列');
  dbItems = [{ id: 'a', event: { e: 1 } }];
  fetchImpl = async () => ({ ok: true });
  await m.drainRetryQueue();
  ok(fetchCalls.length === 1 && fetchCalls[0][0] === '/collect' && fetchCalls[0][1].method === 'POST' && fetchCalls[0][1].keepalive === true && fetchCalls[0][1].body === '{"e":1}', '补传走 keepalive fetch');
  ok(dbDeletes.join() === 'retryQueue,a', '成功后从队列删除');
  fetchImpl = async () => { throw new Error('net'); };
  timers.length = 0;
  for (let i = 0; i < 6; i++) await m.drainRetryQueue();
  ok(timers.map((t) => t[1]).join() === '2000,4000,8000,16000,32000,60000', '连续失败：退避翻倍 2s → 4s → 8s → 16s → 32s → 上限 60s');
  fetchImpl = async () => ({ ok: true });
  await m.drainRetryQueue();
  await m.drainRetryQueue();
  const lastTwo = timers.slice(-2).map((t) => t[1]);
  ok(lastTwo.join() === '32000,60000', '成功后再失败：退避从 2s 重新开始（上一条成功复位了计数）');
  fetchImpl = async () => { throw new Error('net'); };
  await m.drainRetryQueue();
  ok(timers[timers.length - 1][1] === 2000, '复位后第一次失败只等 2 秒');
});

await T('WEB-199（未改；顶层 await 用 loadTLA，FedCM 与 Storage Access 靠替身）', async () => {
  const out = {}; let credOpts = null; const logged = [];
  const doc = { has: false, reqCount: 0, deny: false, hasStorageAccess: async () => doc.has, requestStorageAccess: async () => { doc.reqCount++; if (doc.deny) throw new Error('denied'); } };
  const nav = { credentials: { get: async (o) => { credOpts = o; return { token: 'tok-1' }; } } };
  await loadTLA('WEB-199', { document: doc, navigator: nav, loginWith: (t) => logged.push(t), __out: out }, '__out.ensure = ensureFirstPartyAccess;');
  const p = credOpts.identity.providers[0];
  ok(p.configURL === 'https://idp.example.com/fedcm.json' && p.clientId === 'my-app' && logged.join() === 'tok-1', '顶层 FedCM get：带 configURL/clientId，拿 IdentityCredential 的 token 登录');
  doc.has = true;
  ok((await out.ensure()) === true && doc.reqCount === 0, '已有第一方存储访问权：直接放行');
  doc.has = false;
  ok((await out.ensure()) === true && doc.reqCount === 1, '没有权限：申请 Storage Access');
  doc.deny = true;
  ok((await out.ensure()) === false, '用户拒绝：降级返回 false');
  const out2 = {}; let logged2 = 0;
  await loadTLA('WEB-199', { document: { hasStorageAccess: async () => false, requestStorageAccess: async () => {} }, navigator: { credentials: { get: async () => { throw new Error('nope'); } } }, loginWith: () => { logged2++; }, __out: out2 }, '__out.ensure = ensureFirstPartyAccess;');
  ok(logged2 === 0 && typeof out2.ensure === 'function', 'FedCM 被拒/不支持：异常吞掉，登录引导降级为传统 OAuth');
});

await T('WEB-203（未改）HTTP/3 探测', async () => {
  const fetched = []; const c = cap();
  const m = load('WEB-203', ['probeHttp3'], { fetch: async (u, o) => { fetched.push([u, o]); return { headers: { get: (k) => (k === 'x-protocol' ? 'h3' : null) } }; }, console: c });
  await m.probeHttp3();
  ok(fetched.length === 1 && fetched[0][0] === '/__http3_probe' && fetched[0][1].priority === 'low', '低优先级探测请求');
  ok(flat(c.logs) === 'h3', '打印服务端暴露的实际协议');
});

await T('WEB-214（未改）对称与非对称加密实测', async () => {
  const timing = [];
  load('WEB-214', [], { console: { time: (l) => timing.push(['t', l]), timeEnd: (l) => timing.push(['e', l]) }, require: (n) => require(n) });
  ok(timing.map((x) => x[1]).join() === 'RSA 加密一次,RSA 加密一次,AES-GCM 加密一次,AES-GCM 加密一次', 'RSA 与 AES-GCM 各计时一次');
  ok(timing[0][0] === 't' && timing[1][0] === 'e' && timing[2][0] === 't' && timing[3][0] === 'e', '计时区间完整');
});

await T('WEB-223（未改）Refresh Token 轮换与重放检测', async () => {
  const setCalls = []; const keysArgs = []; const delCalls = []; const setexCalls = []; let setRet = 'OK'; let keyList = [];
  const redis = { set: async (...a) => { setCalls.push(a); return setRet; }, keys: async (p) => { keysArgs.push(p); return keyList; }, del: async (...a) => { delCalls.push(a); return 1; }, setex: async (...a) => { setexCalls.push(a); return 'OK'; } };
  const m = load('WEB-223', ['rotateRefresh'], { redis, signAccess: (u) => 'access:' + u, crypto: { randomUUID: () => 'NEWREFRESH' } });
  const r = await m.rotateRefresh('u1', 'old1');
  ok(JSON.stringify(setCalls[0]) === '["refresh:u1:old1","used","NX","EX",60]', '旧 token 原子标记已用（SET NX EX）');
  ok(setexCalls[0][0] === 'refresh:u1:NEWREFRESH' && setexCalls[0][1] === 7 * 86400 && setexCalls[0][2] === 'active', '发新 refresh（7 天有效）');
  ok(r.newRefresh === 'NEWREFRESH' && r.access === 'access:u1', '返回新 refresh 与 access');
  setRet = null; keyList = ['refresh:u1:old1', 'refresh:u1:NEWREFRESH'];
  const msg = await H.throws(() => m.rotateRefresh('u1', 'old1'));
  ok(msg === 'token 重放，已强制下线', '已用 token 再次出现：识别为重放并抛错');
  ok(keysArgs.join() === 'refresh:u1:*' && delCalls[0].join() === 'refresh:u1:old1,refresh:u1:NEWREFRESH', '按用户前缀吊销整条链');
});

H.done(15);
process.exit(0);
})();
