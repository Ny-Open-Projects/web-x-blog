// g210 行为断言 C 段：NODE-323 ~ NODE-581（15 段：12 张改动 + 3 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g210c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); return app; }; app.get = app.post = (p, ...fns) => { app.routes = app.routes || {}; app.routes[p] = fns; }; return app; };

(async () => {
await T('NODE-323 配置热更：校验失败保持旧值、变更事件、请求级快照进 ALS', async () => {
  const stores = []; let cur = undefined; const emits = []; const alarms = []; let nextId = 0;
  const als = { run: (store, next) => { const prev = cur; cur = store; stores.push(store); return Promise.resolve(next()).finally(() => { cur = prev; }); }, getStore: () => cur };
  const schema = { safeParse: (x) => (x && x.valid ? { success: true, data: x } : { success: false, error: 'E:' + JSON.stringify(x) }) };
  const m = load('NODE-323', ['ConfigService', 'installRequestContext'], { loadDefaults: () => ({ a: 1 }), schema, emitter: { emit: (...a) => { emits.push(a); } }, alarm: (...a) => { alarms.push(a); }, als, flagsEngine: { evalAll: (u) => ({ uid: u.uid }) } });
  const svc = new m.ConfigService();
  ok(JSON.stringify(svc.get()) === '{"a":1}', '默认配置');
  svc.onRemoteChange({ valid: true, b: 2 });
  ok(JSON.stringify(svc.get()) === '{"valid":true,"b":2}' && emits.length === 1 && emits[0][0] === 'config-changed' && JSON.stringify(emits[0][1]) === '{"prev":{"a":1},"next":{"valid":true,"b":2}}', '合法变更：生效并广播前后配置');
  svc.onRemoteChange({ bad: 1 });
  ok(alarms.length === 1 && alarms[0][0] === 'config-invalid' && alarms[0][1] === 'E:{"bad":1}' && JSON.stringify(svc.get()) === '{"valid":true,"b":2}' && emits.length === 1, '非法变更：告警、保持旧值');
  const app = mkApp(); m.installRequestContext(app, svc);
  let nextArg = null;
  await app.stack[0]({ state: { user: { uid: 7 } } }, (x) => { nextArg = x || 'next'; });
  ok(stores.length === 1 && stores[0].cfg.valid === true && stores[0].flags.uid === 7 && nextArg === 'next', '请求入口把配置快照与 flag 求值结果放进 ALS（修前只放了 flags，get() 里的 cfg 读不到）');
  cur = { cfg: { snap: 1 } };
  ok(svc.get().snap === 1, '请求内读的是快照，全程一致');
});

await T('NODE-325 分布式锁定时任务（核对无误）：抢不到锁不跑、心跳续期、成败都留痕', async () => {
  const calls = []; const recs = []; const alerts = []; const ints = []; let setRet = null; let ran = 0;
  const redis = { set: async (...a) => { calls.push(['set', ...a]); return setRet; }, expire: (...a) => { calls.push(['expire', ...a]); } };
  const m = load('NODE-325', ['runCron'], { redis, instanceId: 'inst-1', dayKey: () => '20261219', taskHistory: { record: (...a) => { recs.push(a); } }, alert: (n) => { alerts.push(n); }, setInterval: (fn, ms) => { ints.push([fn, ms]); return 7; }, clearInterval: (id) => { ints.push('clear:' + id); } });
  await m.runCron('sync', async () => { ran++; });
  ok(ran === 0 && recs.length === 0 && ints.length === 0, '别的实例已抢到锁：直接返回');
  ok(calls[0].slice(0, 4).join() === 'set,cron:sync:20261219,inst-1,[object Object]' && calls[0][3].nx === true && calls[0][3].px === 600000, '锁键带任务名与日期；NX + 10 分钟过期');
  setRet = 'OK';
  await m.runCron('sync', async () => { ran++; });
  ok(ran === 1 && ints[0][1] === 60000 && ints.at(-1) === 'clear:7', '抢到锁：执行任务，60s 续期心跳，结束后清掉');
  calls.length = 0; ints[0][0]();
  ok(calls[0].join() === 'expire,cron:sync:20261219,600000', '心跳：把锁续到 10 分钟');
  ok(recs[0][0] === 'sync' && recs[0][1].ok === true && typeof recs[0][1].ms === 'number' && alerts.length === 0, '成功：记执行耗时');
  await m.runCron('bill', async () => { throw new Error('boom'); });
  ok(recs[1][0] === 'bill' && recs[1][1].ok === false && recs[1][1].err === 'Error: boom' && alerts.join() === 'bill' && ints.at(-1) === 'clear:7', '失败：记错误、告警，心跳照样清掉');
});

await T('NODE-330 健康检查（修前 app 没定义）：liveness 看 ELU、readiness 查依赖', async () => {
  let elu = 0.4; let downFail = false; let dbFail = false; let redisFail = false; const qs = [];
  const m = load('NODE-330', ['registerHealthRoutes'], { eventLoopUtilization: () => ({ utilization: elu }), db: { query: async (sql) => { qs.push(sql); if (dbFail) throw new Error('db down'); } }, redis: { ping: async () => { if (redisFail) throw new Error('redis down'); } }, pingDownstream: async () => { if (downFail) throw new Error('down'); }, DEPS: ['db', 'redis', 'downstream'] });
  const app = mkApp(); m.registerHealthRoutes(app);
  const live = async () => { const ctx = {}; await app.routes['/healthz'][0](ctx); return ctx; };
  const ready = async () => { const ctx = {}; await app.routes['/ready'][0](ctx); return ctx; };
  let c = await live();
  ok(c.status === 200 && c.body.elu === 0.4 && qs.length === 0, 'liveness：只看事件循环利用率，不碰依赖');
  elu = 0.96; c = await live();
  ok(c.status === 503 && c.body.elu === 0.96, 'ELU 超过 0.95：503');
  c = await ready();
  ok(c.status === 200 && JSON.stringify(c.body) === '{"deps":[{"name":"db","ok":true},{"name":"redis","ok":true},{"name":"downstream","ok":true}]}' && qs.join() === 'SELECT 1', 'readiness：依赖都通 → 200');
  downFail = true; dbFail = true; c = await ready();
  ok(c.status === 503 && c.body.deps.map((d) => d.ok).join() === 'false,true,false', '任一依赖不通 → 503（allSettled：一个失败不挡其它检查）');
  redisFail = true; dbFail = false; downFail = false; c = await ready();
  ok(c.status === 503 && c.body.deps.map((d) => d.ok).join() === 'true,false,true', 'redis 不通也报得出');
});

await T('NODE-331 Graceful 编排器：按注册顺序关、单步失败不阻断、超时兜底、SIGTERM 出口码', async () => {
  const onSig = {}; const exits = []; const order = []; const timers = [];
  const process = { on: (ev, fn) => { onSig[ev] = fn; }, exit: (c) => { exits.push(c); } };
  const server = { close: () => { order.push('http'); } }; const pool = { end: () => { order.push('db'); } };
  let mqFails = false;
  const consumer = { gracefulStop: () => { order.push('mq'); if (mqFails) throw new Error('mq stuck'); } };
  const m = load('NODE-331', ['ShutdownManager', 'sleep', 'shutdownManager'], { process, server, consumer, pool, setTimeout: (fn, ms) => { timers.push([fn, ms]); return {}; } });
  ok(typeof onSig.SIGTERM === 'function', '注册 SIGTERM 处理（修前类在声明前被 new，加载即 TDZ 报错；sleep / register / items 也都没定义）');
  const mgr = new m.ShutdownManager(); const seq = [];
  mgr.register({ name: 'a', timeout: 5, close: async () => { seq.push('a'); } });
  mgr.register({ name: 'b', timeout: 5, close: async () => { seq.push('b'); throw new Error('x'); } });
  mgr.register({ name: 'c', timeout: 5, close: () => new Promise((_, rej) => { seq.push('c'); timers.push([() => rej(new Error('late failure')), 'late-c']); }) });
  mgr.register({ name: 'd', timeout: 9, close: async () => { seq.push('d'); } });
  const p = mgr.run();
  await H.tick(5);
  const ci = timers.findIndex((t) => t[1] === 'late-c');
  ok(seq.join() === 'a,b,c' && ci > 0 && timers[ci + 1][1] === 5, '按注册顺序关；c 卡住：等到超时才轮到 d');
  timers[ci + 1][0]();
  const err = await H.throws(() => p);
  ok(err === 'shutdown failed: b' && seq.join() === 'a,b,c,d', 'b 失败不阻断 d；最后统一报出失败的组件');
  timers[ci][0]();
  await H.tick(5);
  ok(H.noUnhandled.length === 0, 'c 在超时之后才失败：不会留下没人接的 rejection');
  const okMgr = new m.ShutdownManager(); okMgr.register({ name: 'a', timeout: 5, close: async () => {} });
  ok((await okMgr.run()) === undefined, '全部成功：正常 resolve');
  const sig = onSig.SIGTERM;
  await sig();
  ok(order.join() === 'http,mq,db' && exits.join() === '0', 'SIGTERM：http → mq → db 依次关，成功 exit(0)');
  order.length = 0; mqFails = true;
  await sig();
  ok(order.join() === 'http,mq,db' && exits.join() === '0,1', '有组件关不掉：exit(1)，编排器预置的三个组件照常走完');
});

await T('NODE-332 连接池监控（修前 pool 没定义）：采集事件、定时打指标、statement_timeout 写进建池配置', async () => {
  const incs = []; const gauges = []; const ints = [];
  const pool = new EventEmitter(); pool.totalCount = 20; pool.idleCount = 3; pool.waitingCount = 2;
  const m = load('NODE-332', ['monitorPool'], { metrics: { inc: (k) => { incs.push(k); }, gauge: (k, v) => { gauges.push([k, v]); } }, setInterval: (fn, ms) => { ints.push([fn, ms]); return 1; } });
  m.monitorPool(pool);
  ok(pool.listeners('acquire').length === 1, '挂上 acquire 监听');
  pool.emit('acquire'); pool.emit('acquire');
  ok(incs.join() === 'pool.acquire,pool.acquire', '每次取连接计一次');
  ok(ints.length === 1 && ints[0][1] === 5000, '每 5s 采一次');
  pool.totalCount = 21; ints[0][0]();
  ok(gauges.map((g) => g.join('=')).join() === 'pool.total=21,pool.idle=3,pool.waiting=2', '三个指标：总数 / 空闲 / 排队');
  const code = H.block('NODE-332').code;
  ok(code.includes('statement_timeout: 3000 })') && !/^\s*(const|await|pool\.query)/m.test(code), '超时参数写进 new Pool 的配置（修前 pool.query(SET …) 只改到一条连接）');
});

await T('NODE-343 Puppeteer 池化渲染（修前 BrowserPool 没定义）：acquire / release 成对', async () => {
  let page = null; let fail = false; const released = [];
  const pool = { acquire: async () => { page = { setContent: async (html, o) => { page.set = [html, o]; if (fail) throw new Error('nav failed'); }, pdf: async (o) => { page.pdfOpts = o; return 'PDF'; } }; return page; }, release: async (p) => { released.push(p); } };
  const m = load('NODE-343', ['createPdfRenderer'], {});
  const render = m.createPdfRenderer(pool);
  ok((await render('<h1>x</h1>')) === 'PDF' && page.set[0] === '<h1>x</h1>' && page.set[1].waitUntil === 'networkidle0', '先 setContent 等网络空闲，再出 PDF');
  ok(page.pdfOpts.format === 'A4' && page.pdfOpts.printBackground === true && page.pdfOpts.margin.top === '15mm' && page.pdfOpts.margin.bottom === '15mm', 'PDF 参数');
  ok(released.length === 1 && released[0] === page, '用完归还页面');
  fail = true;
  ok((await H.throws(() => render('<h1>y</h1>'))) === 'nav failed' && released.length === 2, '渲染失败也归还（finally）');
});

await T('NODE-390 降级开关（修前 ctx 没定义）：触发条件、降级回调、核心链路显式失败', async () => {
  const rep = []; class ServiceDegraded extends Error {}
  const m = load('NODE-390', ['degradeRegistry', 'withDegrade'], { ServiceDegraded, HOT_DEFAULTS: { hot: 1 }, reportDegrade: (n) => { rep.push(n); } });
  const fn = () => 'FN';
  ok(m.withDegrade('recommend', { redisDown: true, manual: { degrade: {} } }, fn).hot === 1, 'redis 挂了：推荐走兜底数据');
  ok(m.withDegrade('recommend', { redisDown: false, manual: { degrade: { recommend: true } } }, fn).hot === 1 && rep.join() === 'recommend,recommend', '手工降级：同样走兜底，并上报');
  ok(m.withDegrade('recommend', { redisDown: false, manual: { degrade: { recommend: false } } }, fn) === 'FN' && rep.length === 2, '没触发：原函数照常执行');
  let thrown = null; try { m.withDegrade('stock', { redisDown: true, manual: { degrade: { stock: true } } }, fn); } catch (e) { thrown = e; }
  ok(thrown instanceof ServiceDegraded && rep.at(-1) === 'stock' && m.degradeRegistry.stock.level === 'core', '核心链路不静默：抛 ServiceDegraded');
  ok(m.withDegrade('stock', { redisDown: true, manual: { degrade: { stock: false } } }, fn) === 'FN', '核心链路不看 redisDown，只认手工开关');
});

await T('NODE-394 通知中心（修前 consumer 没定义）：幂等、先落库再推、在线实推 / 离线 Web Push', async () => {
  let onData = null; const seenIds = new Set(); const log = [];
  const m = load('NODE-394', ['startNotifier'], {
    seen: async (id) => seenIds.has(id), template: { render: async (evt) => [{ id: 'n1', uid: 'u1', type: 'like' }, { id: 'n2', uid: 'u2', type: 'msg' }, { id: 'n3', uid: 'u1', type: 'sys' }] },
    suppress: async (list) => list.filter((n) => n.id !== 'n3'), db: { insertNotice: async (n) => { log.push('insert:' + n.id); } },
    online: (uid) => uid === 'u1', wsGateway: { push: (uid, n) => { log.push('push:' + n.id); } }, webPush: { send: async (n) => { log.push('webpush:' + n.id); } }, unread: { incr: async (uid, type) => { log.push('incr:' + type); } },
  });
  m.startNotifier({ on: (ev, fn) => { if (ev === 'data') onData = fn; } });
  ok(typeof onData === 'function', '挂上 consumer 的 data 监听');
  await onData({ id: 'e1' });
  ok(log.join() === 'insert:n1,push:n1,incr:like,insert:n2,webpush:n2,incr:msg', 'n3 被抑制；每条先落库，在线的实推、离线的发 Web Push，未读 +1');
  log.length = 0; seenIds.add('e1'); await onData({ id: 'e1' });
  ok(log.length === 0, '同一事件重复投递：幂等跳过');
});

await T('NODE-398 Webhook 推送：签名头、超时、4xx / 5xx 进重试', async () => {
  const calls = []; const marked = []; const retried = []; let resp = { ok: true, status: 200 }; let netFail = false;
  const m = load('NODE-398', ['pushWebhook'], { hmac: (s, b) => 'H:' + s + ':' + b.length, fetch: async (url, o) => { calls.push([url, o]); if (netFail) throw new Error('ECONNRESET'); return resp; }, markDelivered: (...a) => { marked.push(a); }, retryQueue: { add: async (e, o) => { retried.push([e, o]); } }, backoff: (n) => 100 * 2 ** n });
  const ep = { url: 'https://hooks.example/x', secret: 's3', id: 'ep1', failCount: 2 }; const ev = { id: 'e9', a: 1 };
  await m.pushWebhook(ep, ev);
  const o = calls[0][1];
  ok(calls[0][0] === ep.url && o.method === 'POST' && o.body === JSON.stringify(ev) && o.headers['x-signature'] === 'H:s3:' + JSON.stringify(ev).length && o.headers['x-event-id'] === 'e9', 'POST 签名体；头里带签名与事件 id');
  ok(o.signal instanceof AbortSignal && marked.length === 1 && marked[0].join() === 'e9,ep1' && retried.length === 0, '5s 超时；2xx 标记已送达');
  resp = { ok: false, status: 500 };
  await m.pushWebhook(ep, ev);
  ok(retried.length === 1 && retried[0][0] === ev && retried[0][1].delay === 400 && marked.length === 1, '500：不标送达，按失败次数退避重试（修前 fetch 对 4xx / 5xx 不 reject，被当成成功）');
  resp = { ok: false, status: 404 }; await m.pushWebhook(ep, ev);
  netFail = true; await m.pushWebhook(ep, ev);
  ok(retried.length === 3, '4xx 与网络层失败都进重试');
});

await T('NODE-454 OTP 发送与校验：哈希存储、输错不吃码、错误次数上限（修前 key 没定义、GETDEL 输错一次码就没了）', async () => {
  const rset = []; const rdel = []; const sms = []; const store = new Map(); let att = 0; let allow = true; let freqKey = '';
  class TooFrequent extends Error {} class Locked extends Error {} class WrongCode extends Error {}
  const m = load('NODE-454', ['sendOtp', 'verifyOtp'], { require: realReq, redis: { set: async (...a) => { rset.push(a); store.set(a[0], a[1]); }, get: async (k) => store.get(k) ?? null, del: async (k) => { rdel.push(k); store.delete(k); } }, freq: { allow: async (k) => { freqKey = k; return allow; } }, sms: { send: async (...a) => { sms.push(a); } }, tplOtp: 'TPL', hash: (c) => 'H' + c, attempts: async () => ++att, issueToken: (o) => ({ tok: o.scene }), TooFrequent, Locked, WrongCode });
  let e = null;
  await m.sendOtp('13800000000', 'login');
  const code = sms[0][2].code;
  ok(/^\d{6}$/.test(code) && sms[0][0] === '13800000000' && sms[0][1] === 'TPL' && freqKey === 'otp:login:13800000000', '6 位验证码、按场景与手机号限频');
  ok(rset[0].join() === 'otp:login:13800000000,H' + code + ',EX,300' && store.get('otp:login:13800000000') === 'H' + code, '存哈希不存明文，5 分钟过期');
  allow = false; e = null; try { await m.sendOtp('13800000000', 'login'); } catch (x) { e = x; }
  ok(e instanceof TooFrequent && sms.length === 1 && rset.length === 1, '太频繁：不发');
  try { await m.verifyOtp('13800000000', 'login', '000000'); } catch (x) { e = x; }
  ok(e instanceof WrongCode && rdel.length === 0 && store.has('otp:login:13800000000'), '输错：WrongCode，码还在（验证成功才 del）');
  let tok = null; e = null; try { tok = await m.verifyOtp('13800000000', 'login', code); } catch (x) { e = x; }
  ok(tok && tok.tok === 'login' && rdel.join() === 'otp:login:13800000000' && !store.has('otp:login:13800000000'), '输对：一次性消费并发 token');
  store.set('otp:login:13800000000', 'H111111');
  for (let i = 0; i < 5; i++) await m.verifyOtp('13800000000', 'login', '000000').catch(() => {});
  ok(store.has('otp:login:13800000000'), '连错 5 次仍可再试');
  e = null; try { await m.verifyOtp('13800000000', 'login', '111111'); } catch (x) { e = x; }
  ok(e instanceof Locked && store.has('otp:login:13800000000'), '超过 5 次：锁定，即使码对也不给过');
});

await T('NODE-472 自适应准入 AIMD（核对无误）：满则拒、延迟好加一、延迟差减半、上下限', async () => {
  let good = true;
  const m = load('NODE-472', ['tryAcquire', 'admission'], { latency: { ok: () => good }, MAX: 200, MIN: 10 });
  m.admission.limit = 100; m.admission.inight = 0; m.admission.inflight = 0;
  const rel = []; for (let i = 0; i < 100; i++) rel.push(m.tryAcquire());
  ok(rel.every(Boolean) && m.admission.inflight === 100, '限额内放行，返回 release');
  ok(m.tryAcquire() === null && m.admission.inflight === 100, '到达上限：拒绝');
  rel[0]();
  ok(m.admission.limit === 101 && m.admission.inflight === 99, '延迟正常：限额 +1');
  good = false; rel[1]();
  ok(m.admission.limit === 50 && m.admission.inflight === 98, '延迟恶化：限额减半');
  good = true; m.admission.limit = 200; m.admission.inflight = 1; const r = m.tryAcquire(); r(); r();
  ok(m.admission.limit === 200 && m.admission.inflight === 0, '不超过 MAX');
  good = false; m.admission.limit = 10; m.admission.inflight = 1; const r2 = m.tryAcquire(); r2(); r2();
  ok(m.admission.limit === 10, '不低于 MIN');
});

await T('NODE-537 修复平台执行器（核对无误）：干跑 → 备份 → 分批 → 验证，可中断', async () => {
  const log = []; let ab = false; let batches = null;
  const plan = { filter: { a: 1 }, dryRun: async () => { log.push('dry'); }, batches: (n) => { log.push('batches:' + n); return batches; } };
  const m = load('NODE-537', ['runFix'], { backup: async (f) => { log.push('backup:' + JSON.stringify(f)); }, pause: async (ms) => { log.push('pause:' + ms); }, aborted: () => ab, verify: async (p) => { log.push('verify:' + (p === plan)); } });
  batches = [{ apply: async () => { log.push('b1'); } }, { apply: async () => { log.push('b2'); } }, { apply: async () => { log.push('b3'); ab = true; } }, { apply: async () => { log.push('b4'); } }];
  await m.runFix(plan);
  ok(log.join() === 'dry,backup:{"a":1},batches:500,b1,pause:100,b2,pause:100,b3,pause:100,verify:true', '顺序正确；第三批后被叫停，第四批不再执行，仍然做验证');
});

await T('NODE-550 积分发放幂等（修前事务回调没 async、重复事件余额照加）', async () => {
  const qs = []; let rowCount = 1;
  const t = { query: async (sql, params) => { qs.push([sql.replace(/\s+/g, ' ').trim(), params]); return { rowCount, rows: [] }; } };
  const fns = [];
  const m = load('NODE-550', ['onOrderPaid'], { rule: { calc: (e) => 10 }, db: { tx: async (fn) => { fns.push(fn); return fn(t); } } });
  await m.onOrderPaid({ orderId: 'o1', uid: 'u1' });
  ok(fns[0].constructor.name === 'AsyncFunction' && qs.length === 2 && qs[0][1].join() === 'o1,u1,10' && /on conflict \(order_id\) do nothing/.test(qs[0][0]) && /update points_account set balance = balance \+ \$1/.test(qs[1][0]), '同一事务里先插流水、再改余额');
  qs.length = 0; rowCount = 0;
  await m.onOrderPaid({ orderId: 'o1', uid: 'u1' });
  ok(qs.length === 1, '重复事件：insert 被 on conflict 挡掉（rowCount 0），余额不再加一遍');
});

await T('NODE-570 多通道推送（核对无误）：按品牌路由、失效 token 清理、其它失败进重试', async () => {
  const log = [];
  const chOk = { send: async () => 'R', isTokenDead: () => false };
  const chDead = { send: async () => { throw Object.assign(new Error('gone'), { code: 'DEAD' }); }, isTokenDead: (e) => e.code === 'DEAD' };
  const chRetry = { send: async () => { throw new Error('timeout'); }, isTokenDead: () => false };
  const m = load('NODE-570', ['push'], { channelFor: (t) => ({ a: chOk, b: chDead, c: chRetry })[t.id], transform: (msg, ch) => ({ id: msg.id, ch: ch === chOk ? 'ok' : 'other' }), tokens: { remove: async (t) => { log.push('remove:' + t.id); return 'REMOVED'; } }, retryQueue: { add: async (j) => { log.push('retry:' + j.t.id); return 'RETRY'; } }, trackDelivery: (mid, t, r) => { log.push('track:' + t.id + '=' + r); } });
  await m.push([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { id: 'm1' });
  ok(log.join() === 'track:a=R,remove:b,track:b=REMOVED,retry:c,track:c=RETRY', '三个通道三种结局');
});

await T('NODE-581 任务提交与执行（修前 ctx / worker 没定义）：幂等键、ETA、可续跑的 processor', async () => {
  const added = []; const pre = []; let wrapped = null; const se = []; const up = [];
  const m = load('NODE-581', ['registerTaskRoutes', 'registerExportWorker'], { precheck: async (b) => { pre.push(b); }, taskQueue: { add: async (...a) => { added.push(a); return 'task-1'; } }, estimate: (b) => '2min', withCheckpoint: (fn) => { wrapped = fn; return 'WRAPPED'; }, streamExport: async (data, o) => { se.push([data, o]); return 'ROWS'; }, uploadArtifact: async (...a) => { up.push(a); return 'URL'; } });
  const app = mkApp(); m.registerTaskRoutes(app);
  const ctx = { body: { from: 1 }, idem: 'K1' }; await app.routes['/tasks/export'][0](ctx);
  ok(pre.length === 1 && added[0].join() === 'export,[object Object],[object Object]' && added[0][2].idempotencyKey === 'K1', '先预检，再带着幂等键入队');
  ok(JSON.stringify(ctx.body) === '{"taskId":"task-1","eta":"2min"}', '返回任务 id 与 ETA');
  const procs = []; m.registerExportWorker({ process: (...a) => { procs.push(a); } });
  ok(procs.length === 1 && procs[0][0] === 'export' && procs[0][1] === 'WRAPPED' && typeof wrapped === 'function', 'processor 包一层断点续跑');
  ok((await wrapped({ data: { q: 1 }, progress: 50, userId: 'u9' })) === 'URL' && se[0][0].q === 1 && se[0][1].resume === 50 && up[0][0] === 'ROWS' && up[0][1].watermark === 'u9' && up[0][1].ttl === '24h', '从上次进度续跑，产物带水印与有效期');
});

H.done(15);
})();
