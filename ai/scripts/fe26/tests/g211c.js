// g211 行为断言 C 段：NODE-283 ~ NODE-176（15 段：12 张改动 + 3 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g211c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); return app; }; return app; };

(async () => {
await T('NODE-283 幂等消费（核对无误）：Redis 快筛 + DB 唯一键兜底，失败释放', async () => {
  const store = new Map(); const dels = []; const execs = []; const applied = []; let dupErr = false; let applyFail = false;
  const tx = { execute: async (sql, params) => { execs.push([sql, params]); if (dupErr) throw Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }); } };
  const m = load('NODE-283', ['consume'], { redis: { set: async (k, v, o) => { if (store.has(k)) return null; store.set(k, [v, o]); return 'OK'; }, del: async (k) => { dels.push(k); store.delete(k); } }, db: { transaction: async (fn) => fn(tx) }, apply: async (msg) => { applied.push(msg.id); if (applyFail) throw new Error('apply failed'); }, isDuplicateKey: (e) => e.code === 'ER_DUP_ENTRY' });
  await m.consume({ id: 'm1' });
  ok(JSON.stringify(store.get('dedup:m1')) === '[1,{"nx":true,"ex":86400}]' && execs[0][0].includes('INSERT INTO consumed') && execs[0][1][0] === 'm1' && applied.join() === 'm1' && dels.length === 0, '首次：SETNX 占位，事务里写去重表 + 业务');
  execs.length = 0; applied.length = 0;
  await m.consume({ id: 'm1' });
  ok(execs.length === 0 && applied.length === 0, 'Redis 已有：重复消息直接跳过');
  dupErr = true;
  await m.consume({ id: 'm2' });
  ok(dels.length === 0 && applied.length === 0, 'Redis 没挡住、DB 唯一键撞上：兜底命中，不抛错');
  dupErr = false; applyFail = true;
  ok((await H.throws(() => m.consume({ id: 'm3' }))) === 'apply failed' && dels.at(-1) === 'dedup:m3' && !store.has('dedup:m3'), '业务失败：删掉 Redis 占位，允许重试');
  applyFail = false;
  await m.consume({ id: 'm3' });
  ok(applied.at(-1) === 'm3', '重试成功');
});

await T('NODE-285 消息堆积（修前顶层 await、对解析后的对象取 offset）：批处理完再逐条推进 offset', async () => {
  let cfg = null; const resolved = []; const bulked = []; let hearts = 0;
  const m = load('NODE-285', ['startBatchConsumer'], { consumer: { run: async (c) => { cfg = c; } }, bulkProcess: async (msgs) => { bulked.push(msgs); } });
  await m.startBatchConsumer({ run: async (c) => { cfg = c; } });
  const batch = { messages: [{ offset: '10', value: '{"n":1}' }, { offset: '11', value: '{"n":2}' }] };
  await cfg.eachBatch({ batch, resolveOffset: (o) => { resolved.push(o); }, heartbeat: async () => { hearts++; } });
  ok(JSON.stringify(bulked[0]) === '[{"n":1},{"n":2}]' && resolved.join() === '10,11' && hearts === 1, '一次批量处理；offset 取自原始消息（修前 msgs 是 JSON.parse 之后的对象，m.offset 是 undefined）');
});

await T('NODE-286 重试队列与死信：重试次数从消息头读出（修前把 Buffer 当数字用）', async () => {
  const sends = []; const dlqs = [];
  const m = load('NODE-286', ['processWithRetry'], { process: async () => { throw new Error('bad message'); }, producer: { send: async (r) => { sends.push(r); } }, alert: { dlq: (msg) => { dlqs.push(msg); } } });
  await m.processWithRetry({ value: 'v', headers: {} });
  ok(sends.length === 1 && sends[0].topic === 'retry-1s' && sends[0].messages[0].headers['x-retry'] === '1', '第 0 次失败 → retry-1s，次数 +1');
  await m.processWithRetry({ value: 'v', headers: { 'x-retry': Buffer.from('1') } });
  ok(sends[1].topic === 'retry-30s' && sends[1].messages[0].headers['x-retry'] === '2', '头里的 Buffer 转成数字再 +1（修前是字符串拼接，得到 "11"，下一次直接进死信）');
  await m.processWithRetry({ value: 'v', headers: { 'x-retry': Buffer.from('2') } });
  ok(sends[2].topic === 'retry-5m' && sends[2].messages[0].headers['x-retry'] === '3', '延迟递增：1s → 30s → 5m');
  await m.processWithRetry({ value: 'v', headers: { 'x-retry': Buffer.from('3') } });
  ok(sends[3].topic === 'dlq' && sends[3].messages[0].headers['x-error'] === 'Error: bad message' && dlqs.length === 1, '3 次仍失败 → 死信 + 告警');
  ok(JSON.stringify(sends[0].messages[0].value) === '"v"', '原始报文原样带下去');
});

await T('NODE-317 消费并发与下游对齐（修前 PQueue 没定义、逐条 await 让 concurrency 失效、暂停后又立刻恢复）：并发上限、有界背压、熔断联动', async () => {
  class PQ {
    constructor({ concurrency }) { this.concurrency = concurrency; this.pending = []; this.running = 0; this.ls = {}; }
    get size() { return this.pending.length; }
    on(ev, fn) { (this.ls[ev] ||= []).push(fn); }
    add(fn) { return new Promise((res, rej) => { this.pending.push({ fn, res, rej }); this.drain(); }); }
    drain() {
      while (this.running < this.concurrency && this.pending.length) {
        const job = this.pending.shift(); this.running++;
        Promise.resolve().then(job.fn).then(job.res, job.rej).then(() => { this.running--; for (const f of this.ls.next || []) f(); this.drain(); });
      }
    }
  }
  let cfg = null; const pauses = []; const resumes = []; const errs = []; let running = 0; let maxRun = 0; let noBlock = false; let release = null;
  const block = () => { gate = new Promise((r) => { release = r; }); };
  let gate = Promise.resolve(); block();
  const flushOne = async () => { const r = release; block(); r(); await H.tick(3); };
  const breaker = new EventEmitter();
  const m = load('NODE-317', [], { require: (n) => (n === 'p-queue' ? { default: PQ } : realReq(n)), consumer: { run: async (c) => { cfg = c; }, pause: async (p) => { pauses.push(p); }, resume: async (p) => { resumes.push(p); } }, process: async (msg) => { running++; maxRun = Math.max(maxRun, running); try { if (!noBlock) await gate; if (msg.n === 3) throw new Error('proc failed'); done.push(msg.n); } finally { running--; } }, log: { error: (e) => { errs.push(e.message); } }, breaker });
  const done = [];
  ok(cfg && typeof cfg.eachMessage === 'function', 'consumer.run 被调用');
  const msg = (n) => cfg.eachMessage({ topic: 'orders', message: { n } });
  for (let n = 1; n <= 12; n++) await msg(n);
  await H.tick(3);
  ok(maxRun === 8, '同时最多 8 条在处理（并发度由 p-queue 控制，修前逐条 await 会变成串行）');
  for (let n = 13; n <= 220 && pauses.length === 0; n++) await msg(n);
  ok(pauses.length === 1 && pauses[0][0].topic === 'orders' && resumes.length === 0, '队列积压到 200：暂停该 topic 的拉取（背压）');
  for (let round = 0; round < 40 && resumes.length === 0; round++) await flushOne();
  ok(resumes.length === 1 && resumes[0][0].topic === 'orders' && pauses.length === 1, '队列消化到 100 以下：恢复拉取（修前暂停的下一行就恢复，等于没暂停）');
  ok(errs.join() === 'proc failed' && H.noUnhandled.length === 0, '处理失败有人接住：记日志，不留 unhandledRejection');
  breaker.emit('open'); breaker.emit('half-open-success');
  ok(pauses.at(-1)[0].topic === 'orders' && resumes.at(-1)[0].topic === 'orders', '下游熔断打开 → 暂停消费；半开成功 → 恢复');
  noBlock = true; release();
  for (let n = 221; n <= 226; n++) await msg(n);
  await H.tick(10);
  ok(done.filter((n) => n >= 221).length === 6, '背压解除后新消息照常处理');
});

await T('NODE-324 对账与 Saga 补偿：窗口内计数、差异进修复队列', async () => {
  const args = []; let remoteCount = 5; const fixed = []; const incs = [];
  const m = load('NODE-324', ['reconcile'], { db: { order: { count: async (a) => { args.push(a); return 5; } } }, payService: { count: async (w) => { args.push(['remote', w]); return remoteCount; } }, diffOrders: async (w) => (remoteCount === 5 ? [] : [{ id: 1 }, { id: 2 }]), fixQueue: { add: async (...a) => { fixed.push(a); } }, metrics: { inc: (...a) => { incs.push(a); } } });
  const before = Date.now();
  await m.reconcile();
  ok(args[0].where.status === 'paid' && args[0].where.updatedAt.gte <= Date.now() - 3600_000 + 5 && args[1][0] === 'remote' && fixed.length === 0 && incs.length === 0, '两侧计数一致：无事（计数条件在 where 里，修前写在 count 的第一层，条件不生效）');
  remoteCount = 7;
  await m.reconcile();
  ok(fixed.length === 2 && fixed[0][0] === 'reconcile' && fixed[0][1].id === 1 && incs.join() === 'reconcile.diff,2', '有差异：明细逐条进修复队列，差异数打点');
});

await T('NODE-329 限流降级配置平台（TS；修前入参没有类型）：限流规则、降级占位', async () => {
  let rules = []; let allow = true; const incs = []; const rlArgs = [];
  const m = load('NODE-329', ['ruleMiddleware'], { config: { get: (k) => rules }, matchRoute: (ctx, r) => ctx.path.startsWith(r.replace('*', '')), rateLimit: async (key, rl) => { rlArgs.push([key, rl.limit]); return allow; }, keyOf: (rl, ctx) => ctx.state.uid, metrics: { inc: (...a) => { incs.push(a); } } });
  const mkCtx = () => ({ path: '/api/x', state: { uid: 'u1' }, throw(s) { throw Object.assign(new Error('Too Many Requests'), { status: s }); } });
  let ran = 0;
  await m.ruleMiddleware(mkCtx(), async () => { ran++; });
  ok(ran === 1, '没有规则：放行');
  rules = [{ route: '/api', type: 'rate-limit', limit: 10 }];
  await m.ruleMiddleware(mkCtx(), async () => { ran++; });
  ok(rlArgs[0][0] === 'u1' && rlArgs[0][1] === 10 && ran === 2, '限流通过：放行');
  allow = false; let e = null;
  try { await m.ruleMiddleware(mkCtx(), async () => { ran++; }); } catch (x) { e = x; }
  ok(e && e.status === 429 && ran === 2, '超限：429');
  allow = true; rules = [{ route: '/api', type: 'rate-limit', limit: 10 }, { route: '/api', type: 'degrade', placeholder: { cached: true } }];
  await m.ruleMiddleware(mkCtx(), async () => { ran++; });
  ok(ran === 2 && incs[0][0] === 'degrade' && incs[0][1].route === '/api', '降级规则命中：直接返回占位数据，不走业务');
});

await T('NODE-453 多渠道推送（核对无误）：频控、逐通道降级、全失败进死信', async () => {
  const log = [];
  const chOk = { name: 'sms', send: async () => 'SMS-OK' };
  const chBad = { name: 'email', send: async () => { throw new Error('smtp down'); } };
  const chOk2 = { name: 'inbox', send: async () => 'INBOX-OK' };
  const m = load('NODE-453', ['send'], { frequency: { allow: async (to, scene) => { m_freq = [to, scene]; return !blocked; } }, template: { render: (tpl, vars) => 'R:' + tpl }, channels: (scene) => chans, receipt: { track: async (...a) => { log.push('track:' + a[1].name); } }, log: { warn: (e) => { log.push('warn:' + e.message); } }, dlq: { add: async (msg) => { log.push('dlq:' + msg.id); } }, skip: (why) => 'SKIPPED:' + why });
  var m_freq; var blocked = false; var chans;
  const msg = { id: 'm1', to: '13800000000', scene: 'otp', tpl: 'T1', vars: { code: 1 } };
  blocked = true;
  ok((await m.send(msg)) === 'SKIPPED:频控' && m_freq.join() === '13800000000,otp', '频控不让发：直接跳过');
  blocked = false; chans = [chOk];
  ok((await m.send(msg)) === 'SMS-OK' && log.join() === 'track:sms', '首选通道成功：发回执');
  log.length = 0; chans = [chBad, chOk2];
  ok((await m.send(msg)) === 'INBOX-OK' && log.join() === 'warn:smtp down,track:inbox', '首选通道失败：降级到下一个');
  log.length = 0; chans = [chBad, { name: 'push', send: async () => { throw new Error('apns down'); } }];
  await m.send(msg);
  ok(log.at(-1) === 'dlq:m1' && log.filter((l) => l.startsWith('warn')).length === 2, '全部失败：进死信');
});

await T('NODE-522 网关熔断器（修前没有构造器、onSuccess 没定义、计数器没初始化，一调用就崩）：阈值、最小请求数、半开防抖、事件广播', async () => {
  const events = []; const probes = [];
  const m = load('NODE-522', ['Breaker', 'CircuitOpen'], { broadcast: (ev, name) => { events.push(ev); }, scheduleProbe: (b, ms) => { probes.push([b.name, ms]); } });
  const mk = (opts) => new m.Breaker('svc-a', opts);
  const callN = async (b, n, fail) => { for (let i = 0; i < n; i++) await b.call(async () => { if (fail) throw new Error('down'); return 'ok'; }).catch(() => {}); };
  const b1 = mk({ minRequests: 4 });
  await callN(b1, 4, true);
  ok(b1.state === 'closed' && events.length === 0, '请求数没到最小值：不熔断（低流量不误判）');
  await callN(b1, 1, true);
  ok(b1.state === 'open' && events.join() === 'open' && probes[0][0] === 'svc-a' && probes[0][1] === 30000, '失败率超过 50% 且请求数够了：open，广播，安排探测');
  let fnRan = 0;
  let e = null; try { await b1.call(async () => { fnRan++; }); } catch (x) { e = x; }
  ok(e instanceof m.CircuitOpen && e.code === 'CIRCUIT_OPEN' && fnRan === 0, 'open 期间：不打下游，抛 CircuitOpen（由上层回降级响应）');
  b1.state = 'half-open';
  await callN(b1, 2, false);
  ok(b1.state === 'half-open', '半开：连续 2 次成功还不够');
  await callN(b1, 1, false);
  ok(b1.state === 'closed' && events.at(-1) === 'closed' && b1.total === 0 && b1.fails === 0, '连续 3 次成功：closed，广播，计数清零');
  b1.state = 'half-open';
  await callN(b1, 1, true);
  ok(b1.state === 'open', '半开时失败：立刻回 open');
  const b2 = mk({ okToClose: 1 });
  await callN(b2, 21, true);
  ok(b2.state === 'open', '默认参数：20 次以上、失败率过半才熔断');
  const b3 = mk({});
  await callN(b3, 30, false);
  ok(b3.state === 'closed' && b3.total === 30, '一直成功：不熔断');
  await callN(b3, 20, true);
  ok(b3.state === 'closed', '成功积累的样本让失败率没过阈值');
});

await T('NODE-091 灰度与染色（修前顶层 app.use / setInterval、callDownstream 里的 ctx 不在作用域）：取模分流、响应头、自动回滚', async () => {
  const ints = []; const alerts = []; const logs = []; const headers = {}; let v2 = 0.05; let v1 = 0.01;
  const m = load('NODE-091', ['grayConfig', 'pickVersion', 'installGray', 'callDownstream', 'startAutoRollback'], { murmurhash: (s) => Number(s), DOWNSTREAM_URL: 'https://down', fetch: async (url, o) => { m_f = [url, o]; return 'R'; }, metrics: { get: (k, o) => (o.tag === 'v2' ? v2 : v1) }, log: { error: (o) => { logs.push(o); } }, alertToOps: (s) => { alerts.push(s); }, setInterval: (fn, ms) => { ints.push([fn, ms]); return { unref: () => { ints.unrefed = true; } }; } });
  var m_f;
  ok(m.pickVersion(42) === 'v2' && m.pickVersion(10086) === 'v2', '白名单：进灰度');
  ok(m.pickVersion(3) === 'v2' && m.pickVersion(5) === 'v1' && m.pickVersion(50) === 'v1', '按 uid 取模：桶号小于 5% 进灰度，同一 uid 结果稳定');
  m.grayConfig.enabled = false;
  ok(m.pickVersion(3) === 'v1', '开关关掉：全量 v1');
  m.grayConfig.enabled = true;
  const app = mkApp(); m.installGray(app);
  const mkCtx = (uid) => { const c = { state: { user: { uid } }, set: (k, v) => { c[k] = v; } }; return c; };
  const c1 = mkCtx(42); await app.stack[0](c1, async () => {});
  ok(c1.state.grayTag === 'v2' && c1['x-gray-tag'] === 'v2', '中间件：染色结果写 ctx.state 与响应头');
  const c0 = { state: {}, set() {} }; await app.stack[0](c0, async () => {});
  ok(c0.state.grayTag === 'v2', '没登录（uid 0）：落在 0 号桶');
  await m.callDownstream(c1, '/x');
  ok(m_f[0] === 'https://down/x' && m_f[1].headers['x-gray-tag'] === 'v2', '调下游：透传染色头（ctx 由参数传入）');
  m.startAutoRollback();
  ok(ints[0][1] === 30000 && ints.unrefed === true, '每 30s 对比一次，定时器 unref 不挡进程退出');
  await ints[0][0]();
  ok(alerts.join() === '灰度自动回滚已触发' && m.grayConfig.enabled === false && logs[0].event === 'gray_auto_rollback', '灰度错误率翻倍且超 1%：自动回滚');
  m.grayConfig.enabled = true; alerts.length = 0; v2 = 0.005; v1 = 0.004;
  await ints[0][0]();
  ok(alerts.length === 0 && m.grayConfig.enabled === true, '没超阈值：不动');
});

await T('NODE-097 静态资源回源站（修前 router / fs / path 没定义、混用 fs 的两种 API、没防目录穿越）：缓存头、协商、防盗链、目录穿越', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-097-'));
  fs.mkdirSync(path.join(dir, 'js')); fs.mkdirSync(path.join(dir, 'private'));
  fs.writeFileSync(path.join(dir, 'js', 'app.3f8a2b91.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dir, 'index.html'), '<html>');
  fs.writeFileSync(path.join(dir, 'private', 'a.js'), 'secret');
  fs.writeFileSync(path.join(dir, '..', 'fe26-outside.txt'), 'OUTSIDE');
  const m = load('NODE-097', ['registerStaticRoute'], { require: realReq, PUBLIC_DIR: dir, mime: (ext) => ({ '.js': 'text/javascript', '.html': 'text/html', '.txt': 'text/plain' })[ext], PROTECTED_PATHS: [path.join(dir, 'private')], verifyCdnSign: (sign) => sign === 'ok' });
  const router = { get: (p, fn) => { router.h = fn; } };
  m.registerStaticRoute(router);
  const run = async (p, h = {}) => { const ctx = { path: p, _h: h, status: 0, get: (k) => ctx._h[k], set: (k, v) => { ctx[k.toLowerCase()] = v; } }; await router.h(ctx); let body = ''; if (ctx.body && ctx.body.pipe) { body = await new Promise((r) => { const c = []; ctx.body.on('data', (d) => c.push(d)); ctx.body.on('end', () => r(Buffer.concat(c).toString())); }); } return { ctx, body }; };
  const r1 = await run('/static/js/app.3f8a2b91.js');
  ok(r1.ctx['cache-control'] === 'public, max-age=31536000, immutable' && r1.ctx.type === 'text/javascript' && r1.body === 'console.log(1)', '带 hash 的资源：一年 immutable，流式返回');
  ok(/^"[0-9]+-[0-9.]+"$/.test(r1.ctx.etag), 'ETag 由 size + mtime 生成');
  const r2 = await run('/static/index.html');
  ok(r2.ctx['cache-control'] === 'no-cache' && r2.body === '<html>', 'index.html：no-cache，每次协商');
  const r3 = await run('/static/index.html', { 'if-none-match': r2.ctx.etag });
  ok(r3.ctx.status === 304 && r3.body === '', 'CDN 回源带 If-None-Match 且命中：304');
  const r4 = await run('/static/nope.js');
  ok(r4.ctx.status === 404, '文件不存在：404');
  const r5 = await run('/static/../../' + path.basename(dir) + '/../fe26-outside.txt');
  ok(r5.ctx.status === 403 && r5.body === '', '目录穿越：403，不读静态目录之外的文件');
  const r6 = await run('/static/private/a.js');
  ok(r6.ctx.status === 403 && r6.body === '', '受保护路径没有 CDN 签名：403');
  const r7 = await run('/static/private/a.js', { 'x-cdn-sign': 'ok' });
  ok(r7.status === undefined && r7.ctx.status === 0 && r7.body === 'secret', '签名有效：正常回源');
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(path.join(dir, '..', 'fe26-outside.txt'), { force: true });
});

await T('NODE-105 事件循环监控（核对无误）：直方图 P99 上报、哨兵探针漂移触发采样', async () => {
  const real = realReq('perf_hooks'); const gauges = []; const errs = []; const ints = []; let captures = 0; let now = 0; let p99 = 20e6; let resets = 0; let unrefs = 0; let step = 80;
  const m = load('NODE-105', [], { require: (n) => (n === 'perf_hooks' ? { monitorEventLoopDelay: () => ({ enable() {}, percentile: () => p99, reset: () => { resets++; } }), performance: { now: () => now } } : realReq(n)), metrics: { gauge: (k, v) => { gauges.push([k, v]); } }, logger: { error: (o, t) => { errs.push([o.p99, t]); } }, captureProfilerSnapshot: () => { captures++; }, setInterval: (fn, ms) => { ints.push([fn, ms]); return { unref: () => { unrefs++; } }; }, setImmediate: (fn) => { now += step; fn(); } });
  ok(ints.length === 2 && ints[0][1] === 5000 && ints[1][1] === 100 && unrefs === 2, '两个定时器：5s 上报、100ms 探针，都不挡退出');
  ints[0][0]();
  ok(gauges[0][0] === 'node_eventloop_lag_p99_ms' && gauges[0][1] === 20 && resets === 1 && errs.length === 0, '纳秒换算成毫秒上报，上报后 reset');
  p99 = 180e6; ints[0][0]();
  ok(errs[0][0] === 180 && errs[0][1] === 'event loop lag 超阈值', 'P99 超过 100ms：告警');
  ints[1][0]();
  ok(captures === 1, '探针漂移 80ms（> 50）：自动抓火焰图');
  ints[1][0](); ints[1][0]();
  ok(captures === 3, '每次漂移超阈值都采一次');
  step = 10; ints[1][0]();
  ok(captures === 3, '漂移只有 10ms：不采');
});

await T('NODE-133 结构化日志（pino 是外部依赖；修前顶层 app.use）：pino 配置、请求级 child、traceId 回写', async () => {
  let opts = null; const logs = []; const stores = [];
  const logger = { child: (b) => ({ info: (o, t) => { logs.push(['info', t, b.traceId, b.uid, o.route, o.status, 'cost' in o]); }, error: (o, t) => { logs.push(['error', t, b.traceId, o.route, typeof o.stack]); } }) };
  const pino = (o) => { opts = o; return logger; }; pino.stdTimeFunctions = { isoTime: 'ISO' };
  const m = load('NODE-133', ['installRequestLogger'], { require: (n) => (n === 'pino' ? pino : realReq(n)), process: { env: {} }, als: { run: (s, fn) => { stores.push(s); return fn(); } } });
  ok(opts.level === 'info' && opts.base.service === 'bff' && opts.timestamp === 'ISO' && JSON.stringify(opts.formatters.level('info', 30)) === '{"level":"info"}', 'pino：级别、服务级 base、ISO 时间、level 输出成文字标签');
  const app = mkApp(); m.installRequestLogger(app);
  const mkCtx = (h) => { const c = { _h: h || {}, state: { uid: 'u1' }, path: '/api/home', status: 200, get: (k) => c._h[k], set: (k, v) => { c[k] = v; } }; return c; };
  const c1 = mkCtx({ 'x-trace-id': 'trace-1' }); await app.stack[0](c1, async () => {});
  ok(logs[0].slice(0, 4).join() === 'info,access,trace-1,u1' && logs[0][4] === '/api/home' && logs[0][5] === 200 && logs[0][6] && stores[0].traceId === 'trace-1', '有上游 traceId：沿用，请求级 logger 带上，访问日志记 route / status / cost');
  const c2 = mkCtx(); await app.stack[0](c2, async () => {});
  ok(/^[0-9a-f-]{36}$/.test(c2['x-trace-id']) && logs[1][2] === c2['x-trace-id'], '没有上游 traceId：生成一个并回写响应头');
  const c3 = mkCtx(); let err = null;
  try { await app.stack[0](c3, async () => { throw new Error('biz'); }); } catch (x) { err = x; }
  ok(err && err.message === 'biz' && logs[2][0] === 'error' && logs[2][4] === 'string', '出错：记 error 日志后把错误继续往上抛');
});

await T('NODE-151 压测染色（修前顶层 app.use）：标记识别、SQL 改写、外部调用硬阻断', async () => {
  const m = load('NODE-151', ['installShadowFlag', 'rewriteSql', 'guardExternal']);
  const app = mkApp(); m.installShadowFlag(app);
  const mk = (v) => { const c = { _h: v ? { 'x-load-test': v } : {}, state: {} }; c.get = (k) => c._h[k]; return c; };
  const c1 = mk('1'); await app.stack[0](c1, async () => {});
  ok(c1.state.shadow === true && c1.state.tableSuffix === '_shadow' && c1.state.cachePrefix === 'lt:' && c1.state.topicSuffix === '.shadow', '带压测头：打标记并给出各层的落点改写');
  const c2 = mk('0'); await app.stack[0](c2, async () => {});
  ok(c2.state.shadow === false && c2.state.tableSuffix === undefined, '普通流量：不动');
  ok(m.rewriteSql('SELECT * FROM orders WHERE id = ?', true) === 'SELECT * FROM orders_shadow WHERE id = ?' && m.rewriteSql('INSERT INTO orders (a) VALUES (?)', true) === 'INSERT INTO orders_shadow (a) VALUES (?)', '压测流量：SQL 改写到影子表');
  ok(m.rewriteSql('SELECT * FROM orders', false) === 'SELECT * FROM orders', '生产流量：SQL 原样');
  ok((await H.throws(() => { m.guardExternal(c1); })) === 'external call blocked under load test', '压测流量下外部调用：直接抛错');
  m.guardExternal(c2);
  ok(true, '生产流量不受影响');
});

await T('NODE-155 zod 配置加载（核对无误，zod 用最小替身）：启动即校验、类型推导、跨字段约束', async () => {
  const z = (() => {
    const node = (tests, coerce) => {
      const n = { tests, coerce, def: undefined, hasDef: false };
      n.int = () => node([...tests, (x) => Number.isInteger(x)], coerce);
      n.min = (mn) => node([...tests, (x) => x.length != null ? x.length >= mn : x >= mn], coerce);
      n.url = () => node([...tests, (x) => { try { new URL(x); return true; } catch { return false; } }], coerce);
      n.default = (d) => { const o = node(tests, coerce); o.def = d; o.hasDef = true; return o; };
      n.run = (x) => { const v = coerce && x != null ? Number(x) : x; for (const t of tests) if (!t(v)) throw new Error('invalid:' + String(v).slice(0, 20)); return v; };
      return n;
    };
    return {
      enum: (opts) => node([(x) => opts.includes(x)]), coerce: { number: () => node([], true) }, string: () => node([(x) => typeof x === 'string']),
      object: (shape) => ({ refine: (fn, cfg) => ({ parse: (obj) => { const out = {}; for (const k of Object.keys(shape)) { const s = shape[k]; out[k] = s.hasDef && obj[k] === undefined ? s.def : s.run(obj[k]); } if (!fn(out)) throw new Error(cfg.message); return out; } }) }),
    };
  })();
  const m = load('NODE-155', ['Env', 'env'], { require: (n) => (n === 'zod' ? { z } : realReq(n)), process: { env: { PORT: '8080', DATABASE_URL: 'mysql://h/db', REDIS_URL: 'redis://h:6379', JWT_PUBLIC_KEY: 'k'.repeat(120) } } });
  ok(m.env.PORT === 8080 && m.env.NODE_ENV === 'development' && m.env.LOG_LEVEL === 'info', '字符串环境变量转数字，可选项给默认值');
  const good = (o) => m.Env.parse(o);
  ok(good({ NODE_ENV: 'production', DATABASE_URL: 'mysql://h/db', REDIS_URL: 'redis://h', JWT_PUBLIC_KEY: 'k'.repeat(120) }).NODE_ENV === 'production', '生产环境 + 合法密钥：通过');
  let e = null; try { good({ NODE_ENV: 'production', DATABASE_URL: 'mysql://h/db', REDIS_URL: 'redis://h', JWT_PUBLIC_KEY: 'k'.repeat(20) }); } catch (x) { e = x; }
  ok(e && e.message.startsWith('invalid'), '密钥不足 100 个字符：字段自身的 min 先拦下');
  e = null; try { good({ NODE_ENV: 'production', DATABASE_URL: 'mysql://h/db', REDIS_URL: 'redis://h', JWT_PUBLIC_KEY: 'k'.repeat(100) }); } catch (x) { e = x; }
  ok(e && e.message === '生产环境必须配置 JWT_PUBLIC_KEY', '恰好 100 个字符的密钥在生产环境：refine 的跨字段约束才触发');
  e = null; try { good({ DATABASE_URL: 'not-a-url', REDIS_URL: 'redis://h', JWT_PUBLIC_KEY: 'k'.repeat(120) }); } catch (x) { e = x; }
  ok(e && e.message.startsWith('invalid'), '必填项缺失或格式不对：启动即失败');
});

await T('NODE-176 灰度规则引擎（修前顶层 app.use）：规则有序、先匹配先生效、染色头', async () => {
  const m = load('NODE-176', ['RULES', 'tint', 'installTint']);
  const mk = (uid, city) => ({ state: { uid }, query: { city } });
  ok(m.tint(mk(1001, 'bj')) === 'gray-v2', '白名单优先');
  ok(m.tint(mk(1002, 'bj')) === 'gray-v2' && m.tint(mk(3, 'bj')) === 'gray-v2' && m.tint(mk(3, 'bj')) === m.tint(mk(3, 'bj')), '按 uid 取模 10%：同一 uid 稳定');
  ok(m.tint(mk(50, 'sh')) === 'gray-v2' && m.tint(mk(50, 'hz')) === 'gray-v2' && m.tint(mk(50, 'bj')) === 'stable', '城市维度兜在后面；都不命中：stable');
  ok(m.tint(mk(undefined, 'bj')) === 'gray-v2', '没登录（uid 0）：0 % 100 = 0 < 10 → 命中比例规则');
  const app = mkApp(); m.installTint(app);
  const ctx = { state: { uid: 50 }, query: { city: 'sh' }, set: (k, v) => { ctx[k] = v; } };
  await app.stack[0](ctx, async () => {});
  ok(ctx.state.tint === 'gray-v2' && ctx['x-tint'] === 'gray-v2', '中间件：染色结果进 ctx.state 与响应头');
});

H.done(15);
})();
