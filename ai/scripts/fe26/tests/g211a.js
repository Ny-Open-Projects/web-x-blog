// g211 行为断言 A 段：NODE-310 ~ NODE-189（15 段：12 张改动 + 3 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g211a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const realReq = (n) => require(n);
const mkApp = () => { const app = { stack: [] }; app.use = (...fns) => { app.stack.push(...fns); return app; }; app.get = app.post = (p, ...fns) => { app.routes = app.routes || {}; app.routes[p] = fns; }; return app; };

(async () => {
await T('NODE-310 进程级错误策略（只把注入路由包成函数）：uncaughtException 退出、unhandledRejection 只记', async () => {
  const handlers = {}; const exits = []; const logs = []; const alerts = []; const incs = [];
  const m = load('NODE-310', ['registerCrashTestRoute'], { process: { on: (ev, fn) => { handlers[ev] = fn; }, exit: (c) => { exits.push(c); } }, log: { fatal: (o, t) => { logs.push(['fatal', t, o.err.message]); }, error: (o, t) => { logs.push(['error', t, o.err.message]); } }, monitor: { alert: (...a) => { alerts.push(a); }, inc: (k) => { incs.push(k); } } });
  ok(typeof handlers.uncaughtException === 'function' && typeof handlers.unhandledRejection === 'function', '两个进程级事件都注册（修前模块顶层 app.get 引用未定义的 app）');
  const err = new Error('boom');
  await handlers.uncaughtException(err);
  ok(logs[0].join() === 'fatal,uncaught,boom' && alerts[0][0] === 'process-crash' && alerts[0][1] === err && exits.join() === '1', 'uncaughtException：记录 + 告警 + exit(1) 让 PM2 拉起');
  await handlers.unhandledRejection(new Error('orphan'));
  ok(logs[1].join() === 'error,unhandledRejection,orphan' && incs.join() === 'unhandled_rejection' && exits.length === 1, 'unhandledRejection：记录不退出');
  const app = mkApp(); m.registerCrashTestRoute(app);
  ok((await H.throws(() => app.routes['/__boom'][0]({}, {}))) === 'test crash', '注入用的测试路由：handler 同步抛错');
});

await T('NODE-328 JWT 会话与踢出：版本比对、refresh 旋转的原子标记（修前先查后改、查无 token 直接崩）', async () => {
  const store = new Map(); const sent = [];
  class SessionRevokedError extends Error {} class ReplayError extends Error {}
  const redis = { get: async (k) => store.get(k) ?? null, incr: async (k) => { store.set(k, Number(store.get(k) ?? 0) + 1); return store.get(k); } };
  const rows = { r1: { id: 1, uid: 'u1', used: false }, r2: { id: 2, uid: 'u2', used: true } };
  const db = {
    refreshToken: {
      findUnique: async ({ where }) => rows[where.token.replace('H', '')] ?? null,
      updateMany: async ({ where, data }) => { const rec = Object.values(rows).find((r) => r.id === where.id); if (rec.used !== data.used) { rec.used = data.used; return { count: 1 }; } return { count: 0 }; },
    },
  };
  const m = load('NODE-328', ['verify', 'kick', 'rotate'], { jwt: { verify: (t, k) => ({ uid: 'u1', ver: +t }) }, PUB_KEY: 'PUB', redis, db, hash: (t) => 'H' + t, SessionRevokedError, ReplayError, issueTokens: (uid) => { sent.push(uid); return { accessToken: 'at' }; } });
  ok(m.verify('1') && (await m.verify('1')).uid === 'u1', '版本一致或没打过版本：通过');
  store.set('sessver:u1', '2');
  let e0 = null; try { await m.verify('1'); } catch (x) { e0 = x; }
  ok(e0 instanceof SessionRevokedError, '版本不符：SessionRevokedError（实际：' + (e0 && e0.constructor.name) + '）');
  ok((await m.verify('2')).ver === 2, '踢出后新签发的 token（带新版本号）通过');
  await m.kick('u9');
  ok(store.get('sessver:u9') === 1, 'kick = 版本号 +1');
  sent.length = 0;
  ok((await m.rotate('r1')) && sent.join() === 'u1' && rows.r1.used === true, '首次旋转：标记已用并发新 token');
  let e = null; try { await m.rotate('r1'); } catch (x) { e = x; }
  ok(e instanceof ReplayError && store.get('sessver:u1') === 3 && sent.length === 1, '旧 refresh 再用一次：ReplayError，整个会话失效');
  e = null; try { await m.rotate('r2'); } catch (x) { e = x; }
  ok(e instanceof ReplayError && store.get('sessver:u2') === 1, '已经是 used 的 token：同样按重放处理');
  e = null; try { await m.rotate('nope'); } catch (x) { e = x; }
  ok((e && e.message) === 'invalid refresh token', '查无此 token：明确报错（修前读 null.used，TypeError）');
  store.set('sessver:u3', 0); rows.r3 = { id: 3, uid: 'u3', used: false };
  const both = await Promise.allSettled([m.rotate('r3'), m.rotate('r3')]);
  ok(both.filter((r) => r.status === 'fulfilled').length === 1 && both.find((r) => r.status === 'rejected').reason instanceof ReplayError, '并发提交同一个 refresh：标记与判断是同一步，只有一次成功');
});

await T('NODE-352 HTTP 客户端治理：连接池交给 undici dispatcher、超时与退避重试', async () => {
  const calls = []; const sleeps = []; let fail = 0; let agents = [];
  const m = load('NODE-352', ['callDownstream'], { require: (n) => (n === 'undici' ? { Agent: class { constructor(o) { this.o = o; agents.push(this); } } } : realReq(n)), fetch: async (url, o) => { calls.push([url, o]); if (fail > 0) { fail--; throw Object.assign(new Error('ECONNRESET'), { retry: true }); } return 'RES'; }, retryable: (e) => !!e.retry, currentTraceHeader: () => '00-abc-def-01', sleep: async (ms) => { sleeps.push(ms); } });
  ok(agents.length === 1 && agents[0].o.connections === 100 && agents[0].o.keepAliveTimeout === 4000, '连接池：undici Agent（Node 的 fetch 不认 https.Agent，修前那行 agent 实际没生效）');
  const r = await m.callDownstream('https://svc/a');
  const o = calls[0][1];
  ok(r === 'RES' && o.dispatcher === agents[0] && o.signal instanceof AbortSignal && o.headers.traceparent === '00-abc-def-01' && !('agent' in o), '每次请求：带连接池、超时信号、链路头');
  fail = 2; sleeps.length = 0; calls.length = 0;
  ok((await m.callDownstream('https://svc/b')) === 'RES' && calls.length === 3 && sleeps.join() === '200,400', '可重试的错误：指数退避后重试，最多 2 次');
  fail = 5; calls.length = 0; sleeps.length = 0;
  ok((await H.throws(() => m.callDownstream('https://svc/c'))) === 'ECONNRESET' && calls.length === 3 && sleeps.join() === '200,400', '重试用完：抛出');
  calls.length = 0; fail = 0;
  await m.callDownstream('https://svc/d', { retries: 0, timeout: 100 });
  ok(calls[0][1].signal !== o.signal, '每次重试重新起超时计时');
});

await T('NODE-501 聚合耗时瀑布（核对无误）：关键路径、并行浪费、最慢下游', async () => {
  const m = load('NODE-501', ['analyze'], { longestChain: (t) => ({ duration: 80, depth: 4, spans: [{ name: 'a', dur: 100 }, { name: 'svc-recommend', dur: 450 }] }) });
  const r = m.analyze({ duration: 300 });
  ok(r.total === 300 && r.critical === 80 && r.depth === 4 && r.parallelWaste === 220, '总耗时、关键路径、串行深度、并行机会');
  ok(r.slowest.name === 'svc-recommend' && r.slowest.dur === 450, '关键路径上最慢的下游');
});

await T('NODE-004 CommonJS 循环依赖（核对无误）：拆成两个真实文件跑 node，输出与注释一致', async () => {
  const code = H.block('NODE-004').code;
  const i = code.indexOf('// b.js');
  ok(i > 0, '代码块里 a.js / b.js 两段齐全');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-004-'));
  fs.writeFileSync(path.join(dir, 'a.js'), code.slice(0, i));
  fs.writeFileSync(path.join(dir, 'b.js'), code.slice(i).split('\n').filter((l) => !l.startsWith('// node a.js') && !l.trim().startsWith('→')).join('\n'));
  const out = execFileSync(process.execPath, ['a.js'], { cwd: dir, encoding: 'utf8' }).trim().split('\n');
  fs.rmSync(dir, { recursive: true, force: true });
  ok(out.join('|') === 'a 开始|b 开始|b 中拿到 a.name: a-name|b 中拿到 a.fromB: undefined|b 结束|a 中拿到 b: { fromB: \'b-value\' }|a 结束', 'b 拿到的是 a 的部分导出：已赋值的 name 取得到，未执行到的 fromB 是 undefined');
});

await T('NODE-040 转账事务（mysql2 是外部依赖）：同一条连接、条件更新防超扣、成败都归还连接', async () => {
  const trace = []; let affected = 1; let failAt = '';
  const conn = { beginTransaction: async () => { trace.push('begin'); }, execute: async (sql, params) => { trace.push(['exec', sql.split(' ')[0], params]); if (failAt && sql.includes(failAt)) throw new Error('db down'); return [{ affectedRows: sql.includes('balance - ?') ? affected : 1 }]; }, commit: async () => { trace.push('commit'); }, rollback: async () => { trace.push('rollback'); }, release: () => { trace.push('release'); } };
  const pool = { getConnection: async () => conn };
  const m = load('NODE-040', ['transfer'], { require: (n) => (n === 'mysql2/promise' ? { createPool: (url) => { m_url = url; return pool; } } : realReq(n)), process: { env: { MYSQL_URL: 'mysql://u:p@h/db' } } });
  var m_url;
  ok(m_url === 'mysql://u:p@h/db', '建池（修前 pool 没 define，一调用就 ReferenceError）');
  ok((await m.transfer(1, 2, 50)) && m_url && JSON.stringify(trace) === JSON.stringify(['begin', ['exec', 'UPDATE', [50, 1, 50]], ['exec', 'UPDATE', [50, 2]], ['exec', 'INSERT', [1, 2, 50]], 'commit', 'release']), 'begin → 扣款 → 入账 → 流水 → commit → release，全程同一条连接');
  trace.length = 0; affected = 0;
  let e = null; try { await m.transfer(1, 2, 50); } catch (x) { e = x; }
  ok(e && e.status === 400 && e.code === 'INSUFFICIENT_BALANCE' && trace.map((t) => (Array.isArray(t) ? t[1] : t)).join() === 'begin,UPDATE,rollback,release', '余额不足：affectedRows 为 0 → 抛 400、回滚、不入账');
  trace.length = 0; affected = 1; failAt = 'balance + ?';
  e = null; try { await m.transfer(1, 2, 50); } catch (x) { e = x; }
  ok((e && e.message) === 'db down' && trace.includes('rollback') && trace.at(-1) === 'release' && !trace.includes('commit'), '中途失败：回滚、归还连接、错误继续往上抛');
});

await T('NODE-042 缓存穿透 / 击穿 / 雪崩：singleflight、布隆缺失不误拦、TTL 抖动', async () => {
  const store = new Map(); const sets = []; const queries = []; let bf = { exists: async () => false };
  const redis = { get bf() { return bf; }, get: async (k) => store.get(k) ?? null, setex: async (k, ttl, v) => { sets.push(ttl); store.set(k, v); }, query: () => { throw new Error('unused'); } };
  const m = load('NODE-042', ['singleflight', 'getHotData', 'getWithFallback'], { require: realReq, redis, db: { query: async (sql, params) => { queries.push(params[0]); return { id: params[0] }; } }, DEFAULT_ITEM_MAP: { 7: { fallback: true } }, console: { error: () => {} } });
  let loads = 0;
  const [x1, x2, x3] = await Promise.all([m.singleflight('k', async () => { loads++; await H.tick(3); return 'V'; }), m.singleflight('k', async () => { loads++; return 'W'; }), m.singleflight('k', async () => { loads++; return 'Z'; })]);
  ok(x1 === x2 && x2 === x3 && x1 === 'V' && loads === 1, '同 key 并发回源只查一次');
  ok((await m.singleflight('k', async () => 'again')) === 'again', '结束后摘掉，下一次重新回源');
  ok((await m.getHotData(5)) === null && queries.length === 0, '布隆说不存在：不碰 DB');
  bf = undefined;
  ok((await m.getHotData(5)) && queries.join() === '5', '没部署布隆模块：跳过预筛照常查（修前直接 return null，所有请求都被挡掉）');
  bf = { exists: async () => true };
  store.set('hot:5', '{"id":"5"}'); queries.length = 0;
  ok(JSON.stringify(await m.getHotData(5)) === '{"id":"5"}' && queries.length === 0, '缓存命中不回源');
  store.delete('hot:5'); const r = await m.getHotData(9);
  ok(r.id === 9 && sets[0] >= 600 && sets[0] <= 720 && store.get('hot:9') === '{"id":9}', '回源后写缓存，TTL 带 0~120s 随机抖动');
  bf = { exists: async () => { throw new Error('redis down'); } };
  ok(JSON.stringify(await m.getWithFallback(7)) === '{"fallback":true}' && (await m.getWithFallback(8)) === null, 'Redis 挂了：返回兜底数据而不是 500');
});

await T('NODE-043 MongoDB（外部依赖；修前顶层 await、goodsId 没定义）：聚合先拆标签再分组、条件扣减防超卖', async () => {
  const calls = []; let stock = 5;
  const col = {
    insertOne: async (d) => { calls.push(['insert', d.tags.join()]); },
    aggregate: (pipeline) => { calls.push(['aggregate', pipeline]); return { toArray: async () => [{ _id: 'hot', count: 1 }] }; },
    findOneAndUpdate: async (f, u, o) => { calls.push(['findOneAndUpdate', f, u, o]); return stock > 0 ? { _id: f._id, stock } : null; },
    createIndex: async (i) => { calls.push(['index', i]) },
    find: () => ({ explain: async () => ({ queryPlanner: { winningPlan: 'IXSCAN' } }) }),
  };
  const client = { connect: async () => { calls.push(['connect']); }, db: () => ({ collection: () => col }) };
  class BizError extends Error { constructor(c, msg, s) { super(msg); this.code = c; this.status = s; } }
  const m = load('NODE-043', ['demo'], { require: (n) => (n === 'mongodb' ? { MongoClient: class { constructor(url, o) { m_o = [url, o.maxPoolSize]; return client; } } } : realReq(n)), process: { env: { MONGO_URL: 'mongodb://h' } }, BizError, console: { log: () => {} } });
  var m_o;
  await m.demo('g1');
  ok(m_o && m_o.join() === 'mongodb://h,20', '连接串读环境变量，连接池上限 20');
  const pipe = calls.find((c) => c[0] === 'aggregate')[1];
  ok(pipe.map((s) => Object.keys(s)[0]).join() === '$match,$unwind,$group,$sort,$limit', '聚合管道：$match → $unwind → $group（修前对数组字段直接分组，统计的是标签组合而不是标签）');
  const f = calls.find((c) => c[0] === 'findOneAndUpdate');
  ok(f[1]._id === 'g1' && f[1].stock.$gte === 1 && f[2].$inc.stock === -1 && f[3].returnDocument === 'after', 'findOneAndUpdate：带库存条件的原子扣减');
  stock = 0; let e = null; try { await m.demo('g2'); } catch (x) { e = x; }
  ok(e instanceof BizError && e.code === 'OUT_OF_STOCK' && e.status === 409, '扣减落空：库存不足 409');
  stock = 3; await m.demo('g3');
  ok(calls.at(-1)[0] === 'index', '建索引与 explain 都执行到');
});

await T('NODE-124 Redis 哨兵与 Cluster（ioredis 是外部依赖；修前顶层 await）：配置项、hash tag 同 slot', async () => {
  const made = {};
  const Redis = function (o) { made.sentinel = o; };
  Redis.Cluster = function (nodes, o) { made.nodes = nodes; made.cluster = o; this.mset = (...a) => { made.mset = a; }; };
  const m = load('NODE-124', ['warmup'], { require: (n) => (n === 'ioredis' ? Redis : realReq(n)) });
  ok(made.sentinel.sentinels.length === 2 && made.sentinel.name === 'mymaster' && made.sentinel.maxRetriesPerRequest === 2, '哨兵：sentinels 列表 + master 名');
  ok(made.nodes.length === 2 && made.cluster.maxRedirections === 3 && made.cluster.enableOfflineQueue === false, 'Cluster：重定向上限、故障时快速失败');
  await m.warmup();
  ok(made.mset.join() === 'user:{1001}:profile,a,user:{1001}:orders,b', '多键操作用 hash tag 落到同一个 slot');
});

await T('NODE-127 SQL 注入防御（修前顶层 await 且 req / db / prisma 没定义）：参数化、白名单映射、tagged template', async () => {
  const q1 = []; const q2 = []; const raw = [];
  const m = load('NODE-127', ['SORTABLE', 'findUserByName', 'listGoods', 'findIdsByName']);
  ok(m.SORTABLE.created === 'created_at' && m.SORTABLE.price === 'price' && m.SORTABLE.sales === 'sales', '白名单');
  await m.findUserByName({ query: async (...a) => { q1.push(a); return 'ROWS'; } }, { body: { name: "x' OR '1'='1" } });
  ok(q1[0][1][0] === "x' OR '1'='1" && !q1[0][0].includes('OR') && q1[0][1][1] === 1, '用户输入只走参数，不进 SQL 文本');
  const list = m.listGoods;
  const db = { query: async (...a) => { q2.push(a); } };
  await list(db, { query: { sort: 'price', order: 'desc', limit: '20' } });
  ok(q2[0][0] === 'SELECT id, price FROM goods ORDER BY price DESC LIMIT ?' && q2[0][1][0] === 20, '排序字段走白名单、方向只有 ASC / DESC、limit 参数化');
  await list(db, { query: { sort: 'price; DROP TABLE goods; --', order: 'asc', limit: 'abc' } });
  ok(q2[1][0].includes('ORDER BY created_at ASC LIMIT ?'), '白名单外的字段回退默认值');
  await m.findIdsByName({ $queryRaw: (...a) => { raw.push(a); return 'OK'; } }, "robert'; DROP TABLE users;--");
  ok(raw[0][0][0] === 'SELECT id FROM users WHERE name = ' && raw[0][1] === "robert'; DROP TABLE users;--" && Object.isFrozen(raw[0][0]), 'Prisma tagged template：输入作为值传入模板');
});

await T('NODE-156 Prisma 类型安全 DB 层（TS；修前顶层 await、router 没定义、id 没定义）', async () => {
  const args = [];
  const m = load('NODE-156', ['listOrders', 'markPaid'], { prisma: { order: { findMany: async (a) => { args.push(a); return [{ id: 'o1', amount: 9, createdAt: 1 }]; } }, $transaction: async (fn) => fn({ order: { update: async (a) => { args.push(a); return { id: a.where.id, status: a.data.status }; } } }) } });
  const rows = await m.listOrders('u1');
  ok(args[0].where.userId === 'u1' && args[0].where.status === 'PAID' && JSON.stringify(args[0].select) === '{"id":true,"amount":true,"createdAt":true}' && args[0].orderBy.createdAt === 'desc' && args[0].take === 20 && rows.length === 1, 'findMany：where / select / orderBy / take');
  ok((await m.markPaid('o1')).status === 'PAID' && args[1].where.id === 'o1', '$transaction 里的 tx 同样带类型约束');
});

await T('NODE-168 爬虫（bullmq 是外部依赖）：hash 优先级、429 按 Retry-After 延迟重入队', async () => {
  const added = []; const workers = []; const queues = []; let status = 200; let delayFn = null; const t0 = Date.now();
  class Queue { constructor(name, opts) { queues.push([name, opts]); } add(...a) { added.push(a); } }
  class Worker { constructor(name, fn, opts) { workers.push({ name, fn, opts }); } }
  const m = load('NODE-168', ['schedule'], { require: (n) => (n === 'bullmq' ? { Queue, Worker } : realReq(n)), process: { env: {} }, UA_POOL: { random: () => 'ua' }, robotsDisallowed: async () => false, extract: () => 'rows', extractLinks: () => ['l1', 'l2'], bulkUpsert: async () => {}, fetch: async (url, o) => { m_fetch.push([url, o]); return { status, headers: { get: () => '7' }, text: async () => '<html>' }; } });
  var m_fetch = [];
  ok(queues[0][0] === 'crawl' && queues[0][1].connection.host === '127.0.0.1' && workers[0].name === 'crawl' && workers[0].opts.concurrency === 10 && workers[0].opts.limiter.max === 5, '队列与 worker（修前顶层 new Queue 里的 redis 没定义）');
  await m.schedule('https://a/1', 2); await m.schedule('https://a/1', 3); await m.schedule('https://a/2', 0);
  ok(added.length === 2 && added[0][1].depth === 2 && added[0][2].priority === 2 && added[1][2].priority === 0, '同一 url 只入队一次；浅层优先级数值小');
  const job = { data: { url: 'https://a/1', depth: 3 }, moveToDelayed: async (ts, token) => { delayFn = [ts, token]; }, token: 'tok-1' };
  await workers[0].fn(job);
  ok(m_fetch[0][1].headers['user-agent'] === 'ua' && m_fetch[0][1].signal instanceof AbortSignal, '抓取：UA 池 + 8s 超时');
  status = 429; delayFn = null;
  await workers[0].fn(job);
  ok(delayFn && delayFn[1] === 'tok-1' && delayFn[0] - t0 >= 7000 && delayFn[0] - t0 < 9000, '429：按 Retry-After（7s）延迟后重新入队（修前 throw job.retry()：retry 只能用于已结束的任务）');
  status = 200; delayFn = null;
  await workers[0].fn(job);
  ok(delayFn === null, '正常响应不走延迟');
});

await T('NODE-178 监控告警（修前顶层 app.post）：批量写入、规则状态机只在 firing / resolved 时通知', async () => {
  const ins = []; const routed = []; const states = {}; const ints = [];
  const rules = [{ expr: 'e1', severity: 'P1' }, { expr: 'e2', severity: 'P2' }, { expr: 'e3', severity: 'P3' }];
  const m = load('NODE-178', ['registerMetricsRoute', 'startRuleEngine'], { tsdb: { insert: async (s) => { ins.push(s); }, query: async (e) => [{ value: e === 'e1' ? 5 : 0 }] }, rules, updateAlertState: async (r) => { states[r.expr] ||= { e1: 'firing', e2: 'resolved', e3: 'pending' }[r.expr]; return states[r.expr]; }, notifier: { route: async (...a) => { routed.push(a); } }, renderAlert: (r, s) => 'ALERT:' + r.expr + ':' + s[0].value, renderResolved: (r) => 'RESOLVED:' + r.expr, setInterval: (fn, ms) => { ints.push([fn, ms]); return { unref() {} }; } });
  const app = mkApp(); m.registerMetricsRoute(app);
  const ctx = { request: { body: { samples: [{ name: 'a', labels: {}, value: 1, ts: 1 }, { name: 'b', labels: { k: 'v' }, value: 2, ts: 2 }] } }, status: 0 };
  await app.routes['/api/v1/metrics'][0](ctx);
  ok(ins.length === 2 && ins[1].metric === 'b' && ins[1].labels.k === 'v' && ctx.status === 204, '行协议样本逐条写入，204 应答');
  m.startRuleEngine();
  ok(ints.length === 1 && ints[0][1] === 30000, '每 30s 求值一次');
  await ints[0][0]();
  ok(routed.map((r) => r.join()).join() === 'P1,ALERT:e1:5,P2,RESOLVED:e2', 'firing 发告警、resolved 发恢复；pending 不打扰');
});

await T('NODE-183 多云存储同步（修前 await 写在非 async 回调里，语法错误）：比对跳过、大文件直拷、小文件限速中转', async () => {
  const log = []; let head = { etag: 'E1', size: 5 };
  const oss = { head: async () => head, publicUrl: (k) => 'https://pub/' + k, getStream: async (k) => ({ stream: 'S:' + k }) };
  const cos = { head: async () => (head.backup === false ? null : head), copyFrom: async (u) => { log.push('copy:' + u); }, putStream: async (k, s) => { log.push('put:' + k + ':' + s); } };
  const m = load('NODE-183', ['syncObject'], { oss, cos, limiter: { schedule: (fn) => { log.push('fn:' + fn.constructor.name); return fn(); } }, db: { syncLog: { create: async ({ data }) => { log.push('log:' + data.objKey); } } } });
  ok((await m.syncObject('same')) === 'skip' && log.length === 0, '两端 etag / size 一致：跳过');
  head = { etag: 'E2', size: 2 * 1024 * 1024 * 1024, backup: false };
  ok((await m.syncObject('big')) === 'synced' && log.join() === 'copy:https://pub/big,log:big', '大文件：云间直拷，不过本机');
  log.length = 0; head = { etag: 'E3', size: 10, backup: false };
  ok((await m.syncObject('small')) === 'synced' && log[0] === 'fn:AsyncFunction' && log[1] === 'put:small:S:small' && log[2] === 'log:small', '小文件：限速器里的回调是 async（修前是语法错误），流式中转；备份云查不到也照常同步');
});

await T('NODE-189 评论服务（修前 Koa handler 用 return 当响应、顶层 await）：热评缓存、物化路径子树', async () => {
  const store = new Map(); const finds = [];
  const m = load('NODE-189', ['registerCommentRoutes', 'subtreeOf'], { redis: { get: async (k) => store.get(k) ?? null, setex: async (k, s, v) => { store.set(k, v); m_ttl = s; } }, db: { comment: { findMany: async (a) => { finds.push(a); return [{ id: 1 }, { id: 2 }]; } } } });
  var m_ttl = 0;
  const app = mkApp(); m.registerCommentRoutes(app);
  const handler = app.routes['/api/comments'][0];
  const c1 = { query: { articleId: 'a1' } }; await handler(c1);
  ok(c1.body.length === 2 && finds[0].where.articleId === 'a1' && finds[0].where.status === 'VISIBLE' && finds[0].where.deletedAt === null && finds[0].orderBy.likeCount === 'desc' && finds[0].take === 50 && m_ttl === 60 && store.get('comments:hot:a1') === '[{"id":1},{"id":2}]', '未命中：查可见评论按点赞排序，写 60s 缓存，ctx.body 赋值');
  const c2 = { query: { articleId: 'a1' } }; await handler(c2);
  ok(finds.length === 1 && c2.body.length === 2, '命中：直接回放缓存（修前 return 的值在 Koa 里不会成为响应）');
  await m.subtreeOf({ path: '1/5' });
  ok(finds[1].where.path.startsWith === '1/5/', '子树：一次前缀查询');
});

H.done(15);
})();
