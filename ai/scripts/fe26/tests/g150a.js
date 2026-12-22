// g150 行为断言 A 段：NODE-060 ~ NODE-215（15 段：13 张改动 + 2 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g150a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = require;
const quiet = { log() {}, error() {}, warn() {}, info() {} };
// Koa 风格的 ctx.throw：4xx 默认 expose
const KoaErr = (status, msg) => Object.assign(new Error(msg || ({ 403: 'Forbidden', 404: 'Not Found' }[status] || 'err')), { status, expose: status < 500 });
const koaCtx = (o = {}) => ({ throw(status, msg) { throw KoaErr(status, msg); }, ...o });
const routerCls = (r) => function Router() { return r; };   // 题卡写的是 new Router()
const koaRouter = () => { const r = { routes: [] }; for (const m of ['get', 'post', 'delete', 'put', 'use']) r[m] = (...args) => { r.routes.push({ m, args }); return r; }; return r; };
const expressRes = () => { const r = { statusCode: 200, headers: {}, ended: undefined }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.ended = JSON.stringify(b); return r; }; r.writeHead = (c, h) => { r.statusCode = c; Object.assign(r.headers, h); }; r.end = (b) => { r.ended = b; }; r.setHeader = (k, v) => { r.headers[k] = v; }; return r; };
const expressApp = () => { const a = { stack: [] }; a.use = (...args) => { a.stack.push({ use: args }); return a; }; for (const m of ['get', 'post', 'put', 'delete', 'all']) a[m] = (p, ...h) => { a.stack.push({ m, p, h }); return a; }; return a; };
const route = (app, method, path) => app.stack.find((s) => s.m === method && s.p === path).h[0];

(async () => {
await T('NODE-060 优雅退出（修前 handler / app 未定义、close 回调靠手动 emit 伪造、不等排空就关资源）：真实 http 服务上走一遍 SIGTERM', async () => {
  const http = require('node:http');
  const sig = {}; const exits = []; const logs = []; const closed = []; const held = []; let arrived = 0;
  const m = load('NODE-060', ['server', 'state', 'handler'], {
    require: (n) => (n !== 'node:http' ? realReq(n) : { ...http, createServer: (h) => http.createServer((req, res) => { arrived++; if (req.url === '/work') held.push(() => h(req, res)); else setImmediate(() => h(req, res)); }) }),
    process: { on: (ev, fn) => { sig[ev] = fn; }, exit: (c) => exits.push(c) },
    console: { log: (s) => logs.push(s), error: (s) => logs.push(s) },
    pool: { end: () => { closed.push('pool'); return Promise.resolve(); } },
    redis: { quit: () => { closed.push('redis'); return Promise.resolve(); } },
    taskQueue: { close: () => { closed.push('queue'); return Promise.resolve(); } },
  });
  await new Promise((r) => m.server.listen(0, '127.0.0.1', r));
  const { port } = m.server.address();
  ok(m.server.keepAliveTimeout === 65000 && typeof sig.SIGTERM === 'function' && typeof sig.SIGINT === 'function', 'keep-alive 超时与 SIGTERM / SIGINT 处理都注册了');
  const agent = new http.Agent({ keepAlive: true });
  let idleSock; let idleClosed = false;
  const probe = await new Promise((resolve, reject) => {
    const rq = http.get({ port, path: '/healthz/ready', agent }, (res) => { let s = ''; res.on('data', (c) => { s += c; }); res.on('end', () => resolve({ status: res.statusCode, s })); });
    rq.on('socket', (s) => { idleSock = s; s.on('close', () => { idleClosed = true; }); });
    rq.on('error', reject);
  });
  ok(probe.status === 200 && probe.s === '{"ready":true}' && !!idleSock, '排空前：就绪探针 200 ready true');
  // 在途请求：声明 10 字节请求体只发 3 字节，服务端一直等着
  let finishSlow;
  const slow = new Promise((resolve, reject) => {
    const rq = http.request({ port, method: 'POST', path: '/work', agent: false, headers: { 'content-length': 10 } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    rq.on('error', reject);
    rq.write('abc');
    finishSlow = () => { rq.end('defghij'); held[0](); };
  });
  for (let i = 0; i < 100 && arrived < 2; i++) await H.tick(5);
  const n = await new Promise((r) => m.server.getConnections((e, c) => r(c)));
  ok(arrived === 2 && n === 2, '一条空闲 keep-alive 连接 + 一条在途请求');
  const p = sig.SIGTERM();
  for (let i = 0; i < 100 && !idleClosed; i++) await H.tick(10);
  ok(idleClosed === true, '空闲 keep-alive 连接被主动断开（修前只打了日志，再手动 emit close 冒充排空完成）');
  ok(closed.length === 0 && exits.length === 0, '在途请求没结束：不关资源也不退出（修前不等排空直接关资源 exit）');
  finishSlow();
  ok(await slow === 200, '在途请求正常处理完');
  await p;
  ok(logs.includes('[SIGTERM] 开始优雅退出') && logs.includes('全部连接已排空'), '开始日志与排空完成日志');
  ok(closed.slice().sort().join() === 'pool,queue,redis', '排空后释放 MySQL 池、Redis、任务队列');
  ok(exits.join() === '0', '最后 exit(0)');
  await sig.SIGTERM();
  ok(exits.length === 1, '重复的退出信号不重复执行');
  const res = expressRes();
  m.handler({ url: '/healthz/ready' }, res);
  ok(res.statusCode === 503 && res.ended === '{"ready":false}' && m.state.shuttingDown === true, '排空期就绪探针返回 503');
  agent.destroy();
});

await T('NODE-061 健康检查端点（修前 app 未定义；依赖全部超时时 results 为空，every 返回 true，就绪探针误报 200）', async () => {
  const state = { shuttingDown: false };
  const redis = { ping: () => Promise.resolve('PONG') };
  const pool = { query: () => Promise.resolve([[{ 1: 1 }]]) };
  const m = load('NODE-061', ['registerHealthRoutes'], { redis, pool, state });
  const app = expressApp();
  m.registerHealthRoutes(app);
  ok(app.stack.map((s) => s.p).join() === '/healthz,/healthz/ready', '注册 liveness 与 readiness 两个探针');
  const res = expressRes();
  await route(app, 'get', '/healthz')(null, res);
  const body = JSON.parse(res.ended);
  ok(res.statusCode === 200 && body.status === 'alive' && body.version === (process.env.GIT_COMMIT_SHA || 'dev') && typeof body.uptime === 'number', 'liveness：只报自己活着、版本、uptime');
  const ready = () => route(app, 'get', '/healthz/ready');
  let r = expressRes();
  await ready()(null, r);
  ok(r.statusCode === 200 && r.ended === JSON.stringify({ ready: true, version: body.version, deps: { redis: true, mysql: true } }), '依赖都通：200 ready true');
  pool.query = () => Promise.reject(new Error('down'));
  r = expressRes();
  await ready()(null, r);
  ok(r.statusCode === 503 && JSON.parse(r.ended).ready === false && JSON.parse(r.ended).deps.mysql === false, 'MySQL 挂了：503');
  redis.ping = () => new Promise(() => {});
  pool.query = () => new Promise(() => {});
  r = expressRes();
  await ready()(null, r);
  ok(r.statusCode === 503 && JSON.parse(r.ended).ready === false, '两个依赖都超时：503 未就绪（修前 results 为空、every 为 true，回 200）');
  pool.query = () => Promise.resolve([[{ 1: 1 }]]);
  r = expressRes();
  await ready()(null, r);
  const one = JSON.parse(r.ended);
  ok(r.statusCode === 503 && one.deps.mysql === true && !('redis' in one.deps), '一个超时一个通：未就绪，超时的那个在 deps 里没有键');
  let pings = 0; redis.ping = () => { pings++; return Promise.resolve('PONG'); };
  state.shuttingDown = true;
  r = expressRes();
  await ready()(null, r);
  ok(r.statusCode === 503 && r.ended === JSON.stringify({ ready: false, reason: 'draining' }) && pings === 0, '排空期直接回 503，不再探依赖');
});

await T('NODE-063 环境配置与密钥（核对无误）：zod 分层校验、失败 fail-fast、单例冻结', async () => {
  const rec = [];
  const env = { NODE_ENV: 'production', DB_HOST: 'h', DB_PASSWORD: 'p', REDIS_URL: 'redis://x', JWT_SECRET: 'x'.repeat(32) };
  const node = (path, outcome) => new Proxy(function () {}, {
    get: (t, k) => (typeof k === 'string' ? node(path + '.' + k, outcome) : undefined),
    apply: (t, th, args) => {
      if (path.endsWith('.safeParse')) { rec.push([path, args[0]]); return outcome; }
      rec.push([path, path.endsWith('.object') ? Object.keys(args[0]).sort() : args.length === 1 ? args[0] : args]);
      return node(path, outcome);
    },
  });
  const z = (outcome) => new Proxy(function () {}, { get: (t, k) => (k === 'z' ? node('z', outcome) : k === 'coerce' ? { number: () => node('z.coerce.number', outcome) } : node('z.' + k, outcome)) });
  const errs = []; const exits = [];
  const proc = { env, exit: (c) => { exits.push(c); throw new Error('EXIT'); } };
  const m = load('NODE-063', [], { require: (n) => (n === 'zod' ? z({ success: true, data: { NODE_ENV: 'production', PORT: 3000, RATE_LIMIT_QPS: 100 } }) : realReq(n)), process: proc, console: { error: (...a) => errs.push(a.map(String).join(' ')) } });
  ok(Object.isFrozen(m) && m.isProd === true && m.PORT === 3000, '校验通过：导出冻结后的配置对象');
  const find = (p) => rec.find((x) => x[0] === p);
  ok(find('z.object')[1].join() === 'DB_HOST,DB_PASSWORD,JWT_SECRET,LOG_LEVEL,NODE_ENV,PORT,RATE_LIMIT_QPS,REDIS_URL', '必填项与可选项都在 schema 里');
  ok(rec.filter((x) => x[0] === 'z.string.min').map((x) => x[1]).join() === '1,32' && find('z.string.url') && find('z.coerce.number.default')[1] === 3000 && find('z.enum')[1].join() === 'development,test,production', '密钥长度约束、URL 校验、端口默认值、环境枚举');
  ok(find('z.object.safeParse')[1] === env, '对 process.env 做校验');
  ok(exits.length === 0 && errs.length === 0, '通过时不退出');
  errs.length = 0;
  ok(await H.throws(() => load('NODE-063', [], { require: (n) => (n === 'zod' ? z({ success: false, error: { flatten: () => ({ fieldErrors: { DB_PASSWORD: ['Required'] } }) } }) : realReq(n)), process: proc, console: { error: (...a) => errs.push(a.map(String).join(' ')) } })) === 'EXIT', 'x');
  ok(errs[0] === '配置校验失败: {"DB_PASSWORD":["Required"]}' && exits.join() === '1', '校验失败：一次性报出缺失项并 exit(1)');
});

await T('NODE-070 分片上传（修前 router 未定义；init 每次新建 uploadId，「返回已有分片」永远是空；fileHash 直接拼路径可目录穿越）', async () => {
  const crypto = require('node:crypto');
  const { PassThrough, Writable } = require('node:stream');
  const mem = new Map(); const dirs = new Set(['/data/uploads/chunks', '/data/uploads/files']);
  const fsp = {
    access: async (p) => { if (!mem.has(p) && !dirs.has(p)) throw new Error('ENOENT'); },
    readFile: async (p) => { if (!mem.has(p)) throw new Error('ENOENT'); return mem.get(p); },
    mkdir: async (p) => { dirs.add(p); },
    writeFile: async (p, d) => { mem.set(p, d); },
    readdir: async (p) => { if (!dirs.has(p)) throw new Error('ENOENT'); return [...mem.keys()].filter((k) => k.startsWith(p + '/')).map((k) => k.slice(p.length + 1)); },
    rm: async (p) => { mem.delete(p); dirs.delete(p); for (const k of [...mem.keys()]) if (k.startsWith(p + '/')) mem.delete(k); },
    unlink: async (p) => { if (!mem.delete(p)) throw new Error('ENOENT'); },
  };
  const fss = { createWriteStream: (p) => new Writable({ write(c, e, cb) { mem.set(p, Buffer.concat([Buffer.from(mem.get(p) ?? Buffer.alloc(0)), c])); cb(); } }) };
  const router = koaRouter();
  load('NODE-070', [], { require: (n) => ({ 'node:fs/promises': fsp, fs: fss, '@koa/router': routerCls(router) }[n] ?? realReq(n)) });
  const h = (p) => router.routes.find((r) => r.args[0] === p).args.at(-1);
  const ctx = (o) => koaCtx({ request: { body: {} }, params: {}, ...o });
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const fileHash = sha('hello world');
  const initBody = (fh) => ({ fileHash: fh, fileName: 'a.txt', fileSize: 11, chunkSize: 5 });
  ok(await H.throws(() => h('/upload/init')(ctx({ request: { body: initBody('../../etc/passwd') } }))) === '非法 fileHash', 'fileHash 不是 64 位十六进制：400');
  const c1 = ctx({ request: { body: initBody(fileHash) } });
  await h('/upload/init')(c1);
  const dir = `/data/uploads/chunks/${c1.body.uploadId}`;
  ok(/^[0-9a-f-]{36}$/.test(c1.body.uploadId) && c1.body.uploaded.join() === '' && dirs.has(dir) && mem.has(`/data/uploads/chunks/${fileHash}.meta.json`), '首次 init：新建 uploadId，已有分片为空');
  for (const [i, text] of [[0, 'hello '], [1, 'world']]) {
    const req = new PassThrough();
    const c = ctx({ params: { uploadId: c1.body.uploadId, index: String(i) }, req });
    const p = h('/upload/chunk/:uploadId/:index')(c);
    req.end(text);
    await p;
    ok(c.body.ok === true && mem.get(`${dir}/chunk-${i}`).toString() === text, `第 ${i} 片流式落盘`);
  }
  ok(await H.throws(() => h('/upload/chunk/:uploadId/:index')(ctx({ params: { uploadId: '..', index: '0' }, req: new PassThrough() }))) === '非法路径参数', '路径参数带 ..：400');
  const c2 = ctx({ request: { body: initBody(fileHash) } });
  await h('/upload/init')(c2);
  ok(c2.body.uploadId === c1.body.uploadId && c2.body.uploaded.join() === '0,1', '中断后再 init：沿用上次的 uploadId 并返回已传分片（修前每次新建、列表恒为空）');
  const c3 = ctx({ request: { body: { uploadId: c1.body.uploadId, fileHash, totalChunks: 2 } } });
  await h('/upload/complete')(c3);
  ok(c3.body.url === `/files/${fileHash}` && mem.get(`/data/uploads/files/${fileHash}`).toString() === 'hello world', '按序合并成最终文件，整体 hash 校验通过');
  ok(!dirs.has(dir) && !mem.has(`/data/uploads/chunks/${fileHash}.meta.json`), '分片目录与初始化记录都清掉');
  const c4 = ctx({ request: { body: initBody(fileHash) } });
  await h('/upload/init')(c4);
  ok(c4.body.skipUpload === true && c4.body.url === `/files/${fileHash}`, '同内容再传：秒传');
  const bad = sha('other');
  const c5 = ctx({ request: { body: initBody(bad) } });
  await h('/upload/init')(c5);
  const req = new PassThrough();
  const c6 = ctx({ params: { uploadId: c5.body.uploadId, index: '0' }, req });
  const p6 = h('/upload/chunk/:uploadId/:index')(c6);
  req.end('hello world');
  await p6;
  const c7 = ctx({ request: { body: { uploadId: c5.body.uploadId, fileHash: bad, totalChunks: 1 } } });
  ok(await H.throws(() => h('/upload/complete')(c7)) === '文件校验失败，请重传', '整体 hash 对不上：422');
  ok(!mem.has(`/data/uploads/files/${bad}`) && !mem.has(`/data/uploads/chunks/${bad}.meta.json`), '校验失败：合并出的文件与临时分片都清掉');
});

await T('NODE-072 导出服务（修前 router / fs 未定义，导出完清理临时文件那一步会崩）：创建任务、worker 流式写、进度查询', async () => {
  const { Writable } = require('node:stream');
  let out = ''; let queue; const workers = []; const unlinks = []; const adds = []; const store = {};
  class Queue { constructor(name, opts) { queue = { name, opts }; } async add(...a) { adds.push(a); return {}; } }
  class Worker { constructor(name, fn, opts) { workers.push({ name, fn, opts }); } }
  const csv = { createObjectCsvStringifier: () => ({ getHeaderString: () => 'id,amount\n', stringifyRecords: (rows) => rows.map((r) => `${r.id},${r.amount}\n`).join('') }) };
  const router = koaRouter();
  const redis = { setex: async (k, s, v) => { store[k] = v; }, get: async (k) => store[k] ?? null };
  const redisOpts = { connection: { host: '127.0.0.1' } };
  const queries = [];
  const db = { query: async (sql, params) => { queries.push([sql, params]); if (sql.includes('COUNT')) return [{ c: 1005 }]; const last = params[1]; const n = last === 0 ? 1000 : last === 1000 ? 5 : 0; return Array.from({ length: n }, (_, i) => ({ id: last + i + 1, amount: i })); } };
  const saves = []; const saveTask = async (id, patch) => { saves.push([id, patch]); const k = `export:${id}`; store[k] = JSON.stringify({ ...JSON.parse(store[k]), ...patch }); };
  const uploads = []; const ossUpload = async (...a) => { uploads.push(a); return 'https://oss/signed-url'; };
  load('NODE-072', [], { require: (n) => ({ bullmq: { Queue, Worker }, 'csv-writer': csv, 'node:fs/promises': { unlink: async (p) => { unlinks.push(p); } }, fs: { createWriteStream: () => new Writable({ write(c, e, cb) { out += c; cb(); } }) }, '@koa/router': routerCls(router) }[n] ?? realReq(n)), redis, redisOpts, db, saveTask, ossUpload });
  const h = (p) => router.routes.find((r) => r.args[0] === p).args.at(-1);
  ok(queue.name === 'export' && queue.opts.connection === redisOpts, '队列名 export，连接配置放在 connection 下');
  const c = koaCtx({ request: { body: { type: 'orders', filters: { uid: 7 } } }, state: { user: { uid: 7 } } });
  await h('/exports')(c);
  const task = JSON.parse(store[`export:${c.body.taskId}`]);
  ok(/^[0-9a-f-]{36}$/.test(task.id) && task.status === 'pending' && c.body.pollAfterMs === 1000 && adds[0][0] === 'export' && adds[0][2].attempts === 3 && adds[0][2].backoff.delay === 5000, '创建任务：落 Redis（24h）、入队带重试与退避、返回轮询间隔');
  ok(workers.length === 1 && workers[0].name === 'export' && workers[0].opts.concurrency === 3 && workers[0].opts.connection === redisOpts, 'worker 并发上限 3');
  await workers[0].fn({ data: task });
  ok(queries[0][0].includes('COUNT(*)') && queries[1][0].includes('id > ?') && queries[1][0].includes('LIMIT 1000') && queries[2][1][1] === 1000 && queries.length === 4, '先数总数，再按 id 游标翻页（不是 OFFSET）');
  ok(out.startsWith('id,amount\n') && out.split('\n').length === 1007 && out.endsWith('1005,4\n'), '表头 + 1005 行流式写出');
  ok(saves[0][1].status === 'running' && saves[0][1].total === 1005 && saves[1][1].progress === 100 && saves[2][1].progress === 100, '进度可查：running、每批回写百分比');
  ok(saves.at(-1)[1].status === 'done' && saves.at(-1)[1].fileUrl === 'https://oss/signed-url' && uploads[0][1] === `exports/${task.id}.csv` && uploads[0][2].expiresIn === 3600, '完成：上传 OSS 拿签名临时 URL');
  ok(unlinks.length === 1 && unlinks[0] === `/tmp/export-${task.id}.csv`, '导出完清理临时文件（修前这里 fs 未定义）');
  const hGet = h('/exports/:id');
  ok(await H.throws(() => hGet(koaCtx({ params: { id: 'nope' }, state: { user: { uid: 7 } } }))) === 'Not Found', '查不到任务：404');
  ok(await H.throws(() => hGet(koaCtx({ params: { id: c.body.taskId }, state: { user: { uid: 8 } } }))) === 'Forbidden', '只能查自己的任务：403');
  const cq = koaCtx({ params: { id: c.body.taskId }, state: { user: { uid: 7 } } });
  await hGet(cq);
  ok(cq.body.status === 'done' && cq.body.fileUrl === 'https://oss/signed-url', '查询：返回状态、进度、下载地址');
});

await T('NODE-080 图片处理服务（修前 router 未定义）：缓存命中、参数白名单、限并发、水印合成', async () => {
  const calls = []; let buf = Buffer.from('img');
  const sharp = (...a) => { calls.push(['sharp', ...a]); const api = {}; for (const k of ['resize', 'toFormat', 'composite']) api[k] = (...x) => { calls.push([k, ...x]); return api; }; api.toBuffer = () => { calls.push(['toBuffer']); return Promise.resolve(buf); }; return api; };
  let limitN; const pLimit = (n) => { limitN = n; return (fn) => fn(); };
  const router = koaRouter();
  const cache = {};
  const sanitize = (q, schema) => Object.fromEntries(Object.entries(q).filter(([k]) => k in schema).map(([k, v]) => [k, schema[k].type === 'int' ? Number(v) : v]));
  const m = load('NODE-080', ['addWatermark'], { require: (n) => ({ sharp, 'p-limit': pLimit, '@koa/router': routerCls(router) }[n] ?? realReq(n)), sanitize,
    redis: { get: async (k) => cache[k] ?? null, setex: async (k, s, v) => { cache[k] = v; calls.push(['setex', s]); } },
    ossDownload: async (k) => { calls.push(['download', k]); return Buffer.from('src'); },
    ossUploadBuffer: async (...a) => { calls.push(['upload', ...a]); return 'https://cdn/d.webp'; } });
  ok(limitN === 8, '隔离舱：最多 8 个并发');
  const handler = router.routes.find((r) => r.args[0] === '/img/:fileId').args[1];
  const ctx = () => { const c = koaCtx({ query: { w: '200', fmt: 'webp', q: '80' }, params: { fileId: 'f1' } }); c.redirect = (s, u) => { calls.push(['redirect', s, u]); }; return c; };
  let c = ctx();
  await handler(c);
  const key = 'img:f1:{"w":200,"fmt":"webp","q":80}';   // 白名单把 int 字段转成了数字
  ok(calls[0][0] === 'download' && calls[0][1] === 'f1.png' && calls[1][0] === 'sharp' && calls[1][2].limitInputPixels === 1e8, '下载源图，限制输入像素上限（防解压炸弹）');
  ok(calls[2][0] === 'resize' && calls[2][1] === 200 && calls[2][2] === null && calls[2][3].withoutEnlargement === true && calls[2][3].fit === 'cover', '缩放：不放大');
  ok(calls[3][0] === 'toFormat' && calls[3][1] === 'webp' && calls[3][2].quality === 80 && calls[4][0] === 'toBuffer', '转格式与质量');
  ok(calls[5][0] === 'upload' && calls[5][1] === buf && calls[5][2] === key && calls[5][3].contentType === 'image/webp' && cache[key] === 'https://cdn/d.webp', '派生图上传，结果写缓存');
  ok(c.type === 'image/webp' && c.body === buf, '响应图片');
  calls.length = 0;
  c = ctx();
  await handler(c);
  ok(calls.length === 1 && calls[0][0] === 'redirect' && calls[0][1] === 302 && calls[0][2] === 'https://cdn/d.webp', '同参数再请求：302 到已生成的派生图');
  calls.length = 0;
  await m.addWatermark(Buffer.from('in'));
  ok(calls[0][0] === 'sharp' && calls[1][0] === 'composite' && calls[1][1].length === 1 && calls[1][1][0].gravity === 'southeast' && calls[1][1][0].input.toString().includes('<svg'), '水印：把 SVG 合成到右下角');
});

await T('NODE-083 CPU 打满排查（修前 app.get 配 Koa 的 ctx，app 未定义）：分片让路与 worker 线程', async () => {
  const made = [];
  class FakeWorker { constructor(file, opts) { this.file = file; this.opts = opts; this.h = {}; made.push(this); } on(ev, fn) { this.h[ev] = fn; return this; } }
  const router = koaRouter();
  const rows = Array.from({ length: 12000 }, (_, i) => ({ id: i, name: '行' + i }));
  const m = load('NODE-083', ['chunkStringify', 'heavyComputeInWorker'], { require: (n) => ({ '@koa/router': routerCls(router), 'node:worker_threads': { Worker: FakeWorker } }[n] ?? realReq(n)), db: { query: async (sql) => { m.sql = sql; return rows; } } });
  const ctx = koaCtx();
  await router.routes[0].args[1](ctx);
  ok(router.routes[0].args[0] === '/report/bad' && m.sql.includes('LIMIT 100000') && ctx.body === JSON.stringify(rows), '反例：一次 stringify 10 万行');
  let yielded = 0; let done = false;
  const probe = () => { if (!done) { yielded++; setImmediate(probe); } };
  setImmediate(probe);
  const out = await m.chunkStringify(rows, 5000);
  done = true;
  ok(out === JSON.stringify(rows) && yielded >= 2, '分片让路：结果与一次 stringify 相同，片间别的 setImmediate 得以插入');
  ok(await m.chunkStringify([], 5000) === '[]', '空数据：[]');
  const pending = m.heavyComputeInWorker({ n: 1 });
  ok(made[0].file === './heavy-worker.js' && made[0].opts.workerData.n === 1, 'worker 线程接收输入');
  made[0].h.message({ ok: 1 });
  ok(JSON.stringify(await pending) === '{"ok":1}', 'message：拿回结果');
  const bad = m.heavyComputeInWorker({});
  made[1].h.error(new Error('boom'));
  ok(await H.throws(() => bad) === 'boom', 'error：promise 拒绝');
});

await T('NODE-084 错误处理（核对无误）：兜底退出、类型化错误、指数退避', async () => {
  const ph = {}; const logs = []; const shutdowns = []; let lastErr = new Error('x');
  const logger = { fatal: (o, m2) => logs.push(['fatal', o, m2]), error: (o, m2) => logs.push(['error', o, m2]) };
  const m = load('NODE-084', ['OperationalError', 'callDownstream', 'withRetry'], { require: (n) => (n === './logger' ? logger : realReq(n)),
    process: { on: (ev, fn) => { ph[ev] = fn; }, exit: () => {} },
    gracefulShutdown: async (o) => { shutdowns.push(o); },
    fetchWithTimeout: async () => { throw lastErr; },
    setTimeout: (fn) => { fn(); } });
  ok(typeof ph.uncaughtException === 'function' && typeof ph.unhandledRejection === 'function', '注册两个进程级兜底');
  const err = new Error('boom');
  ph.uncaughtException(err); ph.uncaughtException(new Error('second'));
  await H.tick();
  ok(logs[0][0] === 'fatal' && logs[0][1].event === 'uncaughtException' && logs[0][1].msg === 'boom' && shutdowns.length === 1 && shutdowns[0].exitCode === 1 && shutdowns[0].timeout === 10000, 'uncaughtException：记 fatal 后排空退出，重入只执行一次');
  ok(await H.throws(() => ph.unhandledRejection(new Error('rej'))) === 'rej', 'unhandledRejection：记日志后抛出，统一走 uncaughtException');
  const oe = new m.OperationalError('X', 'msg');
  ok(oe.status === 500 && oe.retryable === false && oe.code === 'X', '类型化错误默认 500、不可重试');
  lastErr = Object.assign(new Error('reset'), { cause: { code: 'ECONNRESET' } });
  const e1 = await m.callDownstream('http://x').catch((e) => e);
  ok(e1 instanceof m.OperationalError && e1.code === 'UPSTREAM_TIMEOUT' && e1.status === 504 && e1.retryable === true, '下游连接类错误：转成可重试的 504');
  lastErr = new Error('weird');
  ok(await m.callDownstream('http://x').catch((e) => e) === lastErr, '未知错误原样上抛，不吞');
  let n = 0;
  ok(await m.withRetry(async () => { if (++n < 3) throw Object.assign(new Error('t'), { retryable: true }); return 'ok'; }) === 'ok' && n === 3, '可重试错误：失败两次后成功');
  n = 0;
  ok(await H.throws(() => m.withRetry(async () => { n++; throw new Error('fatal'); })) === 'fatal' && n === 1, '不可重试：不重试');
  n = 0;
  ok(await H.throws(() => m.withRetry(async () => { n++; throw Object.assign(new Error('always'), { retryable: true }); }, 4)) === 'always' && n === 4, '一直失败：达到次数后放弃');
});

await T('NODE-087 API 签名与防重放（核对无误）：客户端签名、服务端时间窗 / nonce / 时序安全比对', async () => {
  const crypto = require('node:crypto');
  let replay = false; const sets = [];
  const redis = { set: async (...a) => { sets.push(a); return replay ? null : 'OK'; } };
  const m = load('NODE-087', ['signRequest', 'verifySign'], { require: realReq, redis, process: { env: { CLIENT_A_SECRET: 's3cret' } } });
  const body = '{"x":1}';
  const { headers } = m.signRequest('client-a', 's3cret', { b: '2', a: '1' }, body);
  const canon = `a=1&appKey=client-a&b=2&nonce=${headers['x-nonce']}&timestamp=${headers['x-timestamp']}`;
  const expect = crypto.createHmac('sha256', 's3cret').update(`${canon}&body=${crypto.createHash('sha256').update(body).digest('hex')}`).digest('hex');
  ok(headers['x-app-key'] === 'client-a' && /^[a-f0-9]{16}$/.test(headers['x-nonce']) && headers['x-sign'] === expect, '参数按字典序拼接，body 摘要一起参与 HMAC');
  const mk = (h, o = {}) => koaCtx({ get: (k) => h[k.toLowerCase()] ?? '', query: { b: '2', a: '1' }, state: { rawBody: body }, ...o });
  let next = 0;
  await m.verifySign(mk(headers), async () => { next++; });
  ok(next === 1 && sets[0][0] === `nonce:client-a:${headers['x-nonce']}` && sets[0].slice(1).join() === '1,EX,300,NX', '签名通过：nonce 写入 Redis（EX 300 NX）并放行');
  next = 0;
  ok(await H.throws(() => m.verifySign(mk({ ...headers, 'x-app-key': 'ghost' }), async () => { next++; })) === '非法客户端' && sets.length === 1, '未知 appKey：401，不消耗 nonce');
  ok(await H.throws(() => m.verifySign(mk({ ...headers, 'x-timestamp': String(Date.now() - 6 * 60 * 1000) }), async () => {})) === '请求已过期', '超过 ±5 分钟：401');
  ok(await H.throws(() => m.verifySign(mk({ ...headers, 'x-sign': 'ff' }), async () => {})) === '签名校验失败', '签名不对：401');
  replay = true;
  ok(await H.throws(() => m.verifySign(mk(headers), async () => {})) === '重复请求', 'nonce 已用过：判定重放');
});

await T('NODE-093 测试策略（核对无误）：单测 mock 依赖、集成测试打真实 app', async () => {
  const suites = []; const its = []; const checked = [];
  const jestFn = () => { const f = (...a) => { f.calls.push(a); return f.result; }; f.calls = []; f.mockResolvedValue = (v) => { f.result = Promise.resolve(v); return f; }; return f; };
  const expect = (v) => ({
    toBe: (e) => checked.push(Object.is(v, e)),
    toEqual: (e) => checked.push(JSON.stringify(v) === JSON.stringify(e)),
    toHaveBeenCalledTimes: (n2) => checked.push(v.calls.length === n2),
    rejects: { toMatchObject: (o) => Promise.resolve(v).then(() => checked.push(false), (e) => checked.push(Object.keys(o).every((k) => e[k] === o[k]))) },
  });
  const script = [];
  const request = () => { const c = { post: () => c, set: () => c, send: () => c, then: (r) => r(script.shift()) }; return c; };
  const transfer = async (db, from, to, amount) => { await db.execute(); if (amount > 100) throw Object.assign(new Error('余额不足'), { code: 'INSUFFICIENT_BALANCE' }); };
  load('NODE-093', [], { require: (n) => ({ '@jest/globals': { describe: (name, fn) => { suites.push(name); fn(); }, it: (name, fn) => { its.push([name, fn]); }, expect, jest: { fn: jestFn } }, supertest: request, '../services/transfer': { transfer }, '../app': { name: 'app' } }[n] ?? realReq(n)), testToken: 't.t' });
  ok(suites.length === 2 && its.map((x) => x[0]).join() === '余额不足时抛出业务异常且不写库,未登录返回 401,正常下单返回 200 与幂等键回放', '两组 describe、三个用例');
  script.push({ status: 401, body: { code: 'AUTH_REQUIRED' } }, { status: 200, body: { id: 1 } }, { status: 200, body: { id: 1 }, headers: { 'idempotent-replayed': 'true' } });
  for (const [, fn] of its) await fn();
  ok(checked.length === 7 && checked.every(Boolean), '三个用例里的 7 条断言全部成立（mock 只查一次余额、401、幂等重放）');
});

await T('NODE-095 通知中心（修前 Queue / Worker / router 未定义；worker 里用了 dispatch 的 user；邮箱、手机号直接传了整个 user 对象）', async () => {
  let queue; let worker; const sent = []; const sets = []; const queries = [];
  class Queue { constructor(name, opts) { queue = { name, opts, jobs: [] }; } async add(...a) { queue.jobs.push(a); return {}; } }
  class Worker { constructor(name, fn, opts) { worker = { name, fn, opts }; } }
  const router = koaRouter();
  let setting = {}; let setResult = 'OK'; let pushFails = false;
  const m = load('NODE-095', ['pickChannels', 'dispatch'], { require: (n) => ({ bullmq: { Queue, Worker }, '@koa/router': routerCls(router) }[n] ?? realReq(n)),
    emailProvider: { send: async (...a) => { sent.push(['email', ...a]); } },
    smsProvider: { send: async (...a) => { sent.push(['sms', ...a]); } },
    pushProvider: { send: async (...a) => { sent.push(['push', ...a]); if (pushFails) throw new Error('push down'); } },
    render: (t, vars) => `${t}:${JSON.stringify(vars)}`,
    db: { inbox: { create: async (o) => { sent.push(['inbox', o]); } }, query: async (...a) => { queries.push(a); } },
    userService: { find: async (uid) => ({ uid, email: `${uid}@x.com`, phone: '13800000000', deviceTokens: ['tok'], notifySetting: setting }) },
    redis: { set: async (...a) => { sets.push(a); return setResult; } },
    templates: { t1: { email: 'mail', sms: 'sms', push: 'push' } }, parseCallback: (ch, b) => b });
  ok(m.pickChannels('critical', {}).join() === 'push,sms,inbox' && m.pickChannels('normal', { muted: ['push'] }).join() === 'inbox' && m.pickChannels('marketing', {}).join() === 'inbox', '按等级与用户偏好选渠道');
  const ev = { id: 'e1', uid: 7, level: 'critical', template: 't1', vars: { n: 1 } };
  await m.dispatch(ev);
  ok(queue.name === 'notify-center' && queue.opts.connection && typeof queue.opts.connection.port === 'number', '队列连接配置放在 connection 下');
  ok(queue.jobs.map((j) => j[0] + ':' + j[1].channel).join() === 'send:push,send:sms,send:inbox' && queue.jobs.every((j) => j[2].attempts === 3 && j[2].jobId === `e1:${j[1].channel}` && j[2].backoff.delay === 5000), '一条事件扇出到三个渠道，jobId 当幂等键');
  const run = (channel, event = ev) => worker.fn({ data: { channel, event } });
  await run('email');
  ok(sent[0][0] === 'email' && sent[0][1] === '7@x.com' && sent[0][2] === 'mail:{"n":1}', '邮件：发给 user.email（修前传的是整个 user 对象）');
  await run('sms');
  ok(sent[1][0] === 'sms' && sent[1][1] === '13800000000' && sent[1][2] === 'sms:{"n":1}', '短信：发给 user.phone');
  await run('inbox');
  ok(sent[2][0] === 'inbox' && sent[2][1].uid === 7 && sent[2][1].n === 1, '站内信：按 uid 落库');
  await run('push');
  ok(sent[3][0] === 'push' && sent[3][1][0] === 'tok', 'push：发给设备 token 列表');
  const n = sent.length;
  setResult = null;
  await run('inbox', { ...ev, level: 'marketing' });
  ok(sent.length === n && sets[0][0] === 'nf:7:t1' && sets[0].slice(1).join() === '1,EX,600,NX', '营销类频控：命中后静默丢弃');
  setResult = 'OK'; pushFails = true; sent.length = 0;
  await run('push');
  ok(sent.length === 2 && sent[0][0] === 'push' && sent[1][0] === 'sms' && sent[1][1] === '13800000000', 'critical 的 push 失败：降级发短信');
  sent.length = 0;
  ok(await H.throws(() => run('push', { ...ev, level: 'normal' })) === 'push down' && sent.length === 1, '非 critical：不降级，抛出去交给 BullMQ 重试');
  pushFails = false;
  ok(worker.opts.concurrency === 20 && worker.opts.connection === queue.opts.connection, 'worker 并发 20');
  const cb = router.routes[0].args.at(-1);
  const c = koaCtx({ params: { channel: 'email' }, request: { body: { messageId: 'm1', status: 'sent' } } });
  await cb(c);
  ok(queries[0][0].includes('status != ?') && queries[0][1].join() === 'sent,m1,delivered' && c.body === 'ok', '回执：状态机只前进，不让 delivered 被回退');
});

await T('NODE-098 服务注册与发现（修前 os 没 require，构造函数里 hostname 取不到）', async () => {
  const os = require('node:os');
  const { Readable } = require('node:stream');
  const rCalls = []; const data = {}; const logs = []; const intervals = []; const cleared = []; let fetchOk = true;
  const redis = {
    setex: async (k, s, v) => { rCalls.push(['setex', k, s]); data[k] = v; },
    del: async (k) => { rCalls.push(['del', k]); },
    scanStream: (o) => { rCalls.push(['scan', o]); return Readable.from([['instance:bff:a', 'instance:bff:b'], ['instance:bff:c']]); },
    mget: async (...keys) => { rCalls.push(['mget', keys]); return keys.map((k) => data[k] ?? null); },
  };
  const m = load('NODE-098', ['ServiceRegistry', 'discover'], { require: realReq, redis, log: { error: (...a) => logs.push(a) },
    fetch: async () => { if (!fetchOk) throw new Error('ECONNREFUSED'); return {}; },
    setInterval: (fn, ms) => { const h = { fn, ms, unref() { this.un = true; } }; intervals.push(h); return h; },
    clearInterval: (h) => { cleared.push(h); } });
  const reg = new m.ServiceRegistry({ serviceName: 'bff', port: 3000, heartbeatMs: 500 });
  ok(reg.instanceId === `${os.hostname()}:3000` && reg.meta.port === 3000 && reg.meta.version === process.env.APP_VERSION, '实例 id = 主机名:端口');
  await reg.renew();
  const key = 'instance:bff:' + reg.instanceId;
  const rec = JSON.parse(data[key]);
  ok(rCalls[0].join() === `setex,${key},10` && rec.port === 3000 && rec.healthy === true && typeof rec.lastSeen === 'number', '注册键 TTL 10s，带自检结果');
  fetchOk = false;
  await reg.renew();
  ok(JSON.parse(data[key]).healthy === false, '自检失败：healthy false');
  fetchOk = true;
  await reg.register();
  ok(intervals.length === 1 && intervals[0].ms === 500 && intervals[0].un === true && rCalls.at(-1)[0] === 'setex', '注册即续期一次，之后定时心跳，定时器 unref');
  await reg.deregister();
  ok(cleared[0] === intervals[0] && rCalls.at(-1).join() === `del,${key}`, '注销：停心跳并删键');
  data['instance:bff:a'] = JSON.stringify({ port: 1, healthy: true });
  data['instance:bff:b'] = JSON.stringify({ port: 2, healthy: false });
  const found = await m.discover('bff');
  ok(rCalls.find((x) => x[0] === 'scan')[1].match === 'instance:bff:*' && found.length === 1 && found[0].port === 1 && rCalls.filter((x) => x[0] === 'mget').length === 2, '发现：SCAN 匹配、批量 MGET，只留健康的实例');
});

await T('NODE-134 OpenTelemetry 接入（修前顶层 await，uid 未定义）：SDK 启动与手动 span', async () => {
  const sdkCalls = []; const spanCalls = []; let sdkOpts; let tracerName; let spanName;
  class NodeSDK { constructor(o) { sdkOpts = o; } start() { sdkCalls.push('start'); } }
  class Resource { constructor(a) { this.a = a; } }
  class OTLP { constructor(o) { this.o = o; } }
  const SEM = { SERVICE_NAME: 'service.name', DEPLOYMENT_ENVIRONMENT: 'deployment.environment' };
  const trace = { getTracer: (n) => { tracerName = n; return { startActiveSpan: async (name, fn) => { spanName = name; const span = { setAttribute: (k, v) => { spanCalls.push([k, v]); }, end: () => { spanCalls.push('end'); } }; return fn(span); } }; } };
  let fetched;
  const m = load('NODE-134', ['aggregateHomeTraced'], { require: (n) => ({ '@opentelemetry/sdk-node': { NodeSDK }, '@opentelemetry/auto-instrumentations-node': { getNodeAutoInstrumentations: (o) => ({ o }) }, '@opentelemetry/exporter-trace-otlp-http': { OTLPTraceExporter: OTLP }, '@opentelemetry/resources': { Resource }, '@opentelemetry/semantic-conventions': { SemanticResourceAttributes: SEM }, '@opentelemetry/api': { trace } }[n] ?? realReq(n)),
    process: { env: { NODE_ENV: 'production' } }, aggregateHome: async (uid) => { spanCalls.push(['fetch', uid]); return `data-${uid}`; } });
  ok(sdkCalls.join() === 'start' && sdkOpts.resource.a['service.name'] === 'bff' && sdkOpts.resource.a['deployment.environment'] === 'production', 'SDK 加载即启动，资源里带服务名与环境');
  ok(sdkOpts.traceExporter instanceof OTLP && sdkOpts.traceExporter.o.url === 'http://otel-collector:4318/v1/traces' && sdkOpts.instrumentations[0].o['@opentelemetry/instrumentation-fs'].enabled === false, '导出器地址与被关掉的 fs 插件');
  const r = await m.aggregateHomeTraced(7);
  ok(r === 'data-7' && tracerName === 'bff' && spanName === 'aggregate-home' && spanCalls[0][0] === 'user.id' && spanCalls[0][1] === 7, '手动 span：命名、带业务属性、返回业务数据');
  ok(spanCalls[1][0] === 'fetch' && spanCalls[1][1] === 7 && spanCalls[2] === 'end', '业务调用夹在中间，最后 end');
});

await T('NODE-181 文件预览服务（修前 Queue / Worker 没 import；Worker 没给 connection，BullMQ 会直接抛错）', async () => {
  let queue; let worker; const redisCalls = []; const ossCalls = []; const execCalls = [];
  class Queue { constructor(name, opts) { queue = { name, opts, jobs: [] }; } async add(...a) { queue.jobs.push(a); return { id: 'job-1' }; } }
  class Worker { constructor(name, fn, opts) { if (!opts || opts.connection == null) throw new Error('Worker requires a connection'); worker = { name, fn, opts }; } }
  const router = koaRouter();
  const redis = { get: async (k) => redisCalls[k] ?? null, setex: async (k, s, v) => { redisCalls[k] = v; } };
  const m = load('NODE-181', [], { require: (n) => ({ bullmq: { Queue, Worker }, '@koa/router': routerCls(router) }[n] ?? realReq(n)), redis,
    db: { file: { findUnique: async (o) => ({ id: o.where.id, ossKey: `src/${o.where.id}.docx`, md5: 'md5-' + o.where.id }) } },
    oss: { get: async (k) => { ossCalls.push(['get', k]); return `/tmp/${k}`; }, put: async (k, f) => { ossCalls.push(['put', k, f]); } },
    execFileAsync: async (...a) => { execCalls.push(a); }, CDN: 'https://cdn', pdfPages: async () => 12 });
  const h = router.routes[0].args[1];
  ok(queue.name === 'convert' && queue.opts.connection === redis, '转换队列');
  let c = koaCtx({ params: { fileId: 'f1' } });
  await h(c);
  ok(queue.jobs[0][0] === 'office2pdf' && queue.jobs[0][1].fileId === 'f1' && queue.jobs[0][1].md5 === 'md5-f1' && queue.jobs[0][2].timeout === 120000 && queue.jobs[0][2].attempts === 2, '未命中：投转换任务（2 分钟超时、重试 1 次），返回轮询间隔');
  ok(c.body.status === 'CONVERTING' && c.body.jobId === 'job-1' && c.body.pollAfter === 2000, '异步受理：CONVERTING');
  c = koaCtx({ params: { fileId: 'f1' } });
  redisCalls['preview:f1:md5-f1'] = JSON.stringify({ pdfUrl: 'cached' });
  await h(c);
  ok(c.body.pdfUrl === 'cached' && queue.jobs.length === 1, '命中缓存：直接返回，不再入队');
  ok(worker.name === 'convert' && worker.opts.concurrency === 4 && worker.opts.connection === redis, 'worker 并发限 4，且带 connection（修前缺这项，BullMQ 抛 Worker requires a connection）');
  await worker.fn({ data: queue.jobs[0][1] });
  ok(ossCalls[0][0] === 'get' && ossCalls[0][1] === 'src/f1.docx' && execCalls[0][0] === 'libreoffice' && execCalls[0][1].includes('--headless') && execCalls[0][1].includes('--convert-to') && execCalls[0][1].at(-1) === '/tmp/src/f1.docx', '沙箱里调 LibreOffice headless 转换');
  ok(ossCalls[1][0] === 'put' && ossCalls[1][1] === 'preview/f1.pdf' && redisCalls['preview:f1:md5-f1'] === JSON.stringify({ pdfUrl: 'https://cdn/preview/f1.pdf', pages: 12 }), 'PDF 上传 OSS，元数据按内容 hash 写缓存');
});

await T('NODE-215 流式 CSV 逐行批处理（修前 javascript 围栏里写了 TS 与顶层 await；insertBatch 没 await，背压与错误都传不出去）', async () => {
  const { Readable } = require('node:stream');
  const files = new Map();
  const m = load('NODE-215', ['CsvBatch', 'importCsv'], { require: (n) => (n === 'node:stream' ? { ...require('node:stream'), createReadStream: (f) => Readable.from(files.get(f)) } : realReq(n)), parseCsvLine: (l) => l });
  ok(H.block('NODE-215').lang === 'typescript' && /import \{ pipeline \} from 'node:stream\/promises'/.test(H.block('NODE-215').code) && /import \{ Transform, createReadStream \} from 'node:stream'/.test(H.block('NODE-215').code), '围栏语言标成 typescript；pipeline 用 stream/promises 的 promise 版，createReadStream 有导入');
  const mk = (lines) => { const buf = Buffer.from(lines.join('\n'), 'utf8'); const cut = buf.findIndex((b, i) => i > 40 && (b & 0xC0) === 0x80); return [buf.subarray(0, cut), buf.subarray(cut)]; };
  const lines = Array.from({ length: 2500 }, (_, i) => `中文行${i}`);
  files.set('big.csv', mk(lines));
  const batches = []; let inflight = 0; let maxInflight = 0;
  const insert = async (rows) => { inflight++; maxInflight = Math.max(maxInflight, inflight); batches.push(rows.slice()); await H.tick(3); inflight--; };
  await m.importCsv('big.csv', insert);
  ok(batches.map((b) => b.length).join() === '1000,1000,500' && batches.flat().join() === lines.join(), '攒满 1000 行批量写，末尾不足一批的也写；多字节字符跨 chunk 不乱码');
  ok(maxInflight === 1, '上一批写完才读下一批：同时在写的批量最多 1 个');
  files.set('slow.csv', mk(lines.slice(0, 1500)));
  let release; const gate = new Promise((r) => { release = r; });
  const slowBatches = [];
  let settled = false;
  const p = m.importCsv('slow.csv', async (rows) => { slowBatches.push(rows.length); await gate; }).then(() => { settled = true; });
  for (let i = 0; i < 20; i++) await H.tick(5);
  ok(settled === false && slowBatches.join() === '1000', '写入卡住时管道不往下走（修前不等 insert，管道先于写入完成）');
  release();
  await p;
  ok(slowBatches.join() === '1000,500', '放行后写完剩余批次');
  files.set('bad.csv', mk(lines.slice(0, 1001)));
  let n = 0;
  const err = await m.importCsv('bad.csv', async () => { if (++n === 2) throw new Error('db down'); }).catch((e) => e);
  ok(err.message === 'db down' && n === 2, '写入出错：经 pipeline 拒绝（修前是没人接的 unhandled rejection）');
  const ac = new AbortController(); ac.abort();
  ok(await H.throws(() => m.importCsv('big.csv', async () => {})) === '', '不带 signal：正常跑完');
  ok((await m.importCsv('big.csv', async () => {}, ac.signal).catch((e) => e)).name === 'AbortError', 'signal 已中止：管道拒绝');
  ok(H.noUnhandled.length === 0, '全程没有未处理的 rejection');
});

H.done(15);
})();
