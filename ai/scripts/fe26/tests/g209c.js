// g209 行为断言 C 段：NODE-202 ~ NODE-293（18 段：17 张改动 + 1 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g209c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { EventEmitter } = require('node:events');
const { Readable, Writable, PassThrough, Transform, pipeline } = require('node:stream');
const realReq = (n) => require(n);
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const tmpDir = (tag) => fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-' + tag + '-'));
const rm = (dir) => fs.rmSync(dir, { recursive: true, force: true });
class FakeWorker extends EventEmitter {
  constructor(f) { super(); made.push(this); this.msgs = []; this.terminated = 0; setImmediate(() => this.emit('online')); }
  postMessage(m) { this.msgs.push(m); }
  terminate() { this.terminated++; setImmediate(() => this.emit('exit', 1)); }
}
let made = [];
const workerThreads = { Worker: FakeWorker };

(async () => {
await T('NODE-202 require(esm)：CJS 侧直接解构 ESM 的具名导出；顶层 await 的 ESM 不能被 require', async () => {
  const out = [];
  load('NODE-202', [], { console: { log: (s) => { out.push(s); } }, require: (n) => (n === './pkg-info.mjs' ? { version: '2.0', info: () => 'pkg@2.0' } : realReq(n)) });
  const code = H.block('NODE-202').code;
  ok(out.join() === 'pkg@2.0' && !code.split('\n').some((l) => /^\s*export\s/.test(l)), '代码块是合法的 CJS（修前把 .mjs 与 .cjs 两个文件写进同一块，version 重复声明，整块语法错误）');
  const dir = tmpDir('esm');
  try {
    fs.writeFileSync(path.join(dir, 'pkg-info.mjs'), code.split('\n').filter((l) => l.startsWith('// export ')).map((l) => l.slice(3)).join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'legacy.cjs'), "const { version, info } = require('./pkg-info.mjs');\nmodule.exports = { version, info };\n");
    const req = require('node:module').createRequire(path.join(dir, 'legacy.cjs'));
    const legacy = req('./legacy.cjs');
    ok(legacy.version === '2.0' && legacy.info() === 'pkg@2.0', '真实 Node：CJS 直接 require ESM 文件，具名导出成为返回对象的属性');
    fs.writeFileSync(path.join(dir, 'config.mjs'), 'export const cfg = await Promise.resolve(1);\n');
    let errCode = ''; try { req('./config.mjs'); } catch (e) { errCode = e.code; }
    ok(errCode === 'ERR_REQUIRE_ASYNC_MODULE', '含顶层 await 的 ESM：require 抛 ERR_REQUIRE_ASYNC_MODULE');
  } finally { rm(dir); }
});

await T('NODE-207 AbortSignal.any 组合取消：超时 + 上游 + 限流；一个失败取消其余', async () => {
  const seen = []; let plan = {};
  const fetch = (url, { signal }) => new Promise((res, rej) => {
    seen.push([url, signal]);
    const t = setTimeout(() => res({ url }), 5000);
    signal.addEventListener('abort', () => { clearTimeout(t); rej(signal.reason ?? new Error('aborted')); });
    if (plan[url]) plan[url]({ res, rej });
  });
  const m = load('NODE-207', ['fetchDownstream', 'registerAggregateRoute'], { fetch });
  plan = { '/x': ({ res }) => res({ url: '/x' }) };
  const res = await m.fetchDownstream('/x', { timeout: 15 });
  plan = {};
  ok(res.url === '/x' && seen[0][1].aborted === false, '下游正常返回时 signal 还没取消');
  await H.tick(40);
  ok(seen[0][1].aborted === true, '调用级超时：到点自动 abort');
  const ac = new AbortController();
  const rl = m.fetchDownstream('/y', { rateLimit: ac.signal }).catch((e) => e);
  const ac2 = new AbortController();
  const pp = m.fetchDownstream('/z', { parent: ac2.signal }).catch((e) => e);
  ac.abort(new Error('rate')); ac2.abort(new Error('upstream'));
  ok((await rl).message === 'rate' && (await pp).message === 'upstream', '限流取消信号、请求级上游取消都组合进同一个 signal（修前 rateLimit 收了参数却没用）');
  const routes = {}; m.registerAggregateRoute({ post: (p, h) => { routes[p] = h; } });
  ok(typeof routes['/aggregate'] === 'function', '路由挂得上（修前模块顶层引用未定义的 app）');
  seen.length = 0;
  plan = { '/user': ({ rej }) => setTimeout(() => rej(new Error('timeout')), 20) };
  const t0 = Date.now();
  await routes['/aggregate']({}, {});
  ok(Date.now() - t0 < 1500 && seen.length === 3 && seen.every(([, s]) => s.aborted), '一个下游失败：其余在途请求立即取消，不等 5 秒预算');
  ok(seen.filter(([u]) => u !== '/user').every(([, s]) => s.reason && s.reason.message === 'timeout'), '被取消的请求拿到的 reason 是第一个失败的错误');
});

await T('NODE-212 pipeline 与手工 pipe：全链错误到最终回调、取消信号透传', async () => {
  const out = [];
  const m = load('NODE-212', ['gzipFile'], { require: realReq, console: { log: (...a) => { out.push(a.join(' ')); }, error: (...a) => { out.push(a.map((x) => (x instanceof Error ? 'ERR:' + x.code : x)).join(' ')); } } });
  const dir = tmpDir('gz');
  try {
    const src = path.join(dir, 'a.txt'); const text = 'hello 流式\n'.repeat(2000);
    fs.writeFileSync(src, text);
    await m.gzipFile(src, path.join(dir, 'a.txt.gz'));
    ok(fs.readFileSync(path.join(dir, 'a.txt.gz')).subarray(0, 2).toString('hex') === '1f8b' && zlib.gunzipSync(fs.readFileSync(path.join(dir, 'a.txt.gz'))).toString() === text && out.length === 0, '正常路径：gzip 文件头、解压还原');
    await m.gzipFile(path.join(dir, 'missing.txt'), path.join(dir, 'b.gz'));
    ok(out.length === 1 && out[0] === 'pipeline failed: ERR:ENOENT', '上游读失败：错误到达最终 catch');
    const ac = new AbortController(); ac.abort();
    await m.gzipFile(src, path.join(dir, 'c.gz'), ac.signal);
    ok(out.length === 2 && out[1].includes('ABORT_ERR'), '取消信号透传：signal 已取消则管道中断');
  } finally { rm(dir); }
});

await T('NODE-213 自定义 Transform 的背压：行计数、残行留到 flush、必须调 cb', async () => {
  const m = load('NODE-213', ['LineCounter'], { require: realReq });
  const run = (chunks) => new Promise((res, rej) => { const t = new m.LineCounter(); let out = ''; t.on('data', (d) => { out += d; }); t.on('end', () => res(out)); t.on('error', rej); for (const c of chunks) t.write(c); t.end(); });
  ok((await run(['a\nb\nc\nd'])) === '4' && (await run(['a\nb', '\nc'])) === '3', '按行计数，残行留到下一块');
  ok((await run(['a\nb\n'])) === '2' && (await run([])) === '0' && (await run(['abc'])) === '1', '末尾有没有换行都算对（修前 count 没初始化，输出 NaN）');
});

await T('NODE-216 可读流的两种模式：显式拉取、流动、async iterator、push 背压', async () => {
  const seen = []; let n = 0;
  const m = load('NODE-216', ['readPaused', 'readFlowing', 'consume', 'Source'], { require: realReq, process: (c) => { seen.push(c); }, nextChunk: () => (n < 50 ? 'c' + n++ : null), setTimeout: (fn) => setImmediate(fn) });
  const fake = () => { const f = new EventEmitter(); f.counts = [0, 0]; f.pause = () => { f.counts[0]++; }; f.resume = () => { f.counts[1]++; }; return f; };
  const f1 = fake(); const chunks = ['a', 'b', null]; f1.read = () => chunks.shift() ?? null;
  m.readPaused(f1); f1.emit('readable');
  ok(seen.join() === 'a,b', 'paused 模式：readable 事件里循环 read() 直到 null');
  seen.length = 0; const f2 = fake(); m.readFlowing(f2); f2.emit('data', 'x');
  ok(seen.join() === 'x' && f2.listenerCount('data') === 1 && f2.counts.join() === '1,1', 'flowing 模式：data 事件推送，可 pause / resume');
  seen.length = 0; await m.consume(Readable.from([1, 2, 3]));
  ok(seen.join() === '1,2,3', 'async iterator 逐块消费');
  const got = []; for await (const c of new m.Source()) got.push(c);
  ok(got.length === 50 && String(got[0]) === 'c0' && String(got[49]) === 'c49', '自定义可读流：push 返回 false 后等一等再推，50 块按序到齐');
});

await T('NODE-217 Web Streams 与 Node Streams 互操作', async () => {
  const dir = tmpDir('web');
  try {
    const m = load('NODE-217', ['saveToDisk', 'fileResponse', 'toUpper'], {
      require: (n) => (n === 'node:fs' ? { createWriteStream: (p) => fs.createWriteStream(path.join(dir, p)), createReadStream: () => Readable.from([Buffer.from('%PDF-1.4 fake')]) } : realReq(n)),
      fetch: async () => ({ body: new Blob(['abc', 'def']).stream() }),
    });
    await m.saveToDisk('http://x/y');
    ok(fs.readFileSync(path.join(dir, 'out.bin'), 'utf8') === 'abcdef', 'fetch 的 Web 流经 Readable.fromWeb 落盘（修前 pipeline 没 import、顶层 await 的片段跑不起来）');
    const res = m.fileResponse();
    ok(res.headers.get('content-type') === 'application/pdf' && (await res.text()) === '%PDF-1.4 fake', 'Node 文件流经 Readable.toWeb 变成 Response（修前模块顶层直接 return，是语法错误）');
    const up = m.toUpper(new Blob(['ab', 'cd']).stream());
    const reader = up.getReader(); let text = '';
    for (;;) { const { done, value } = await reader.read(); if (done) break; text += value; }
    ok(up instanceof ReadableStream && text === 'ABCD', 'Web 管道用 pipeThrough 接 TransformStream（修前 pipeThrough(Readable.prototype) 不是可执行的代码）');
  } finally { rm(dir); }
});

await T('NODE-218 流的 destroy 语义：cb(err) 触发 error、promisified finished 观察终结', async () => {
  const logs = [];
  const m = load('NODE-218', ['t', 'watch'], { require: realReq, bad: (c) => c.toString() === 'bad', log: { error: (e) => { logs.push(['error', e.message]); }, info: (...a) => { logs.push(['info', ...a]); } } });
  const err = await H.throws(() => new Promise((res, rej) => { m.t.on('error', rej); m.t.end('bad'); }));
  ok(err === 'bad chunk' && logs[0].join() === 'error,bad chunk', 'transform 里 cb(err)：自动 destroy 并触发 error，监听了就不会 uncaughtException');
  await m.watch(Readable.from([1]));
  ok(logs.at(-1).join() === 'info,stream finished,abort', 'destroy(err)：finished reject（修前给 promisified 的 finished 传回调，回调根本不会被调用；source 也没定义）');
  await m.watch(Readable.from([]));
  ok(logs.length === 3, '空流同样走终结观察');
});

await T('NODE-219 objectMode：Buffer 进对象出、对象进文本出、多字节字符跨块不乱码', async () => {
  const m = load('NODE-219', ['CsvParse', 'ToJson'], { require: realReq, parseCsv: (l) => ({ cols: l.split(',') }) });
  const run = (stream, chunks) => new Promise((res, rej) => { const out = []; stream.on('data', (d) => { out.push(d); }); stream.on('end', () => res(out)); stream.on('error', rej); for (const c of chunks) stream.write(c); stream.end(); });
  const buf = Buffer.from('"前","端"\n"a",1\n'); const cut = buf.indexOf(0x8d);   // 在「前」的 3 个字节中间切开
  const objs = await run(new m.CsvParse(), [buf.subarray(0, cut), buf.subarray(cut)]);
  ok(objs.length === 2 && objs[0].cols.join() === '"前","端"' && objs[1].cols.join() === '"a",1', 'readableObjectMode：逐行输出对象（修前 Buffer 直接拼字符串，跨块的多字节字符会乱码）');
  const noNl = await run(new m.CsvParse(), ['x,y']);
  ok(noNl.length === 1 && noNl[0].cols.join() === 'x,y', '末尾没有换行的残行在 flush 里输出');
  const txt = await run(new m.ToJson(), [{ a: 1 }, { b: 2 }]);
  ok(txt.join() === '{"a":1}\n,{"b":2}\n', 'writableObjectMode：对象进、文本出');
  await new Promise((res, rej) => pipeline(Readable.from([Buffer.from('a,b\n')]), new m.CsvParse(), new m.ToJson(), (e) => (e ? rej(e) : res())));
  ok(true, '两个流能直接串起来');
});

await T('NODE-220 异步迭代器消费流：异常路径显式 destroy、有界队列并发、compose 组合', async () => {
  const dir = tmpDir('iter');
  const seen = []; let inflight = 0; let maxInflight = 0; let boom = false; const queues = [];
  class AsyncQueue {
    constructor(n) { this.n = n; this.waiters = []; this.pending = new Set(); queues.push(this); }
    // 入队即返回（拿到空位才算入队）；只有在途任务已满时才等出一个空位
    push(task) { return inflight >= this.n ? new Promise((res) => this.waiters.push(res)).then(() => this.enqueue(task)) : this.enqueue(task); }
    enqueue(task) { this.pending.add(this.run(task)); return Promise.resolve(); }
    async run(task) { inflight++; maxInflight = Math.max(maxInflight, inflight); try { return await task(); } finally { inflight--; this.waiters.shift()?.(); } }
  }
  class LineSplitter extends Transform {
    constructor() { super({ readableObjectMode: true }); this.buf = ''; }
    _transform(chunk, _e, cb) { this.buf += chunk; const lines = this.buf.split('\n'); this.buf = lines.pop(); for (const l of lines) this.push(l); cb(); }
  }
  const m = load('NODE-220', ['consumeFile', 'consumeConcurrently', 'words'], { require: realReq, process: async (c) => { if (boom) throw new Error('boom'); seen.push(c); await H.tick(2); return c; }, AsyncQueue, lineSplitter: () => new LineSplitter() });
  try {
    const file = path.join(dir, 'a.txt'); fs.writeFileSync(file, 'x'.repeat(100 * 1024));
    await m.consumeFile(file);
    ok(seen.reduce((s, c) => s + c.length, 0) === 100 * 1024, '逐块消费整个文件');
    seen.length = 0; boom = true;
    ok((await H.throws(() => m.consumeFile(file))) === 'boom', '循环体抛错：异常向上传播，finally 里显式 destroy（修前 finally 里的 source 没定义）');
    boom = false; seen.length = 0;
    await m.consumeConcurrently(Readable.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    await Promise.all([...queues.at(-1).pending]);
    ok(seen.length === 10 && maxInflight <= 4 && maxInflight >= 2, '并发消费：同时最多 4 个在处理，队列满时等待（等价背压）');
    const words = []; for await (const w of m.words()) words.push(w);
    ok(words.join() === 'a,b', 'Readable.from(...).compose(...) 组合');
  } finally { rm(dir); }
});

await T('NODE-223 流合并：顺序 concat、交错 merge 不丢慢源、出错向上抛', async () => {
  const m = load('NODE-223', ['concat', 'merge', 'pipeMerged'], { require: realReq });
  const src = (items, delay = 0) => (async function* () { for (const it of items) { if (delay) await H.tick(delay); yield it; } })();
  ok((await Array.fromAsync(m.concat(src(['a1', 'a2']), src(['b1'])))).join() === 'a1,a2,b1', '顺序合并');
  const merged = await Array.fromAsync(m.merge(src(['a1', 'a2']), src(['b1', 'b2'], 15)));
  ok(merged.length === 4 && ['a1', 'a2', 'b1', 'b2'].every((x) => merged.includes(x)), '交错合并：两个源的数据都在（修前解构的字段名对不上，一上来就 TypeError）');
  const slow = await Array.fromAsync(m.merge(src(['a1']), src(['b1', 'b2'], 15)));
  ok(slow.length === 3, '快源先读完：慢源的数据不会丢（修前已读完的源反复计入 alive，提前结束）');
  const bad = (async function* () { yield 'x'; throw new Error('src error'); })();
  ok((await H.throws(() => Array.fromAsync(m.merge(src(['a1']), bad)))) === 'src error', '任一源出错：向上抛');
  const got = [];
  const target = new Writable({ objectMode: true, write(c, _e, cb) { got.push(c); cb(); } });
  m.pipeMerged(src(['a']), src(['b']), target);
  await new Promise((res) => target.on('finish', res));
  ok(got.sort().join() === 'a,b', 'pipeMerged 接到下游（修前模块顶层引用未定义的 streamA / streamB / target）');
});

await T('NODE-225 全流式链路：上行解密解压入库、下游游标流打包响应', async () => {
  let inserted = null;
  class CsvBatch extends Writable { constructor(fn) { super(); this.chunks = []; this.fn = fn; } _write(c, _e, cb) { this.chunks.push(c); cb(); } _final(cb) { inserted = this.fn(Buffer.concat(this.chunks).toString()); cb(); } }
  class CsvSerialize extends Transform { constructor() { super({ writableObjectMode: true }); } _transform(o, _e, cb) { cb(null, JSON.stringify(o) + '\n'); } }
  const m = load('NODE-225', ['ingest', 'download'], { require: realReq, CsvBatch, CsvSerialize, insertBatch: (rows) => rows.split('\n').filter(Boolean).length, cursorStream: () => Readable.from([{ id: 1 }, { id: 2 }]) });
  const key = crypto.randomBytes(32); const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const wire = Buffer.concat([cipher.update(zlib.gzipSync(Buffer.from('id,name\n1,甲\n2,乙\n'))), cipher.final()]);
  await m.ingest(Readable.from([wire]), { key, iv });
  ok(inserted === 3, '上行：req → 解密 → gunzip → 按行批插（修前 createDecipheriv(...) 是语法错误，顶层 await 也跑不起来）');
  const res = new PassThrough(); const chunks = [];
  res.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => res.on('end', r));
  await m.download('select', {}, res);
  await done;
  ok(zlib.gunzipSync(Buffer.concat(chunks)).toString() === '{"id":1}\n{"id":2}\n', '下游：游标流 → 序列化 → gzip → res');
});

await T('NODE-226 worker_threads 适用边界（核对无误）', async () => {
  const m = load('NODE-226', ['shouldUseWorker'], {});
  ok(m.shouldUseWorker({ type: 'io', estimatedMs: 100 }) === false && m.shouldUseWorker({ estimatedMs: 5 }) === false && m.shouldUseWorker({ estimatedMs: 50, sharesMutableState: true }) === false && m.shouldUseWorker({ estimatedMs: 50 }) === true, 'I/O 密集、太小的任务、要共享可变状态的都不用 worker');
});

await T('NODE-228 Worker Pool：piscina 用 transferList；手写池复用 worker、按 id 关联结果、错误传播', async () => {
  made = [];
  let poolOpts = null; const runs = [];
  class FakePiscina { constructor(o) { poolOpts = o; } run(task, opts) { runs.push([task, opts]); return Promise.resolve('ok'); } }
  const m = load('NODE-228', ['resize', 'WorkerPool'], { require: (n) => (n === 'piscina' ? FakePiscina : n === 'node:worker_threads' ? workerThreads : realReq(n)) });
  ok(poolOpts.filename === './workers/image-worker.js' && poolOpts.maxThreads === Math.min(os.cpus().length, 8) && poolOpts.maxQueue === 1000 && poolOpts.idleTimeout === 30000, 'piscina 池参数（修前 os 没 import，加载即 ReferenceError）');
  const buf = Buffer.from('abc');
  await m.resize(buf);
  ok(runs[0][0].buf === buf && runs[0][1].transferList[0] === buf.buffer && runs[0][1].signal instanceof AbortSignal, 'run 的选项是 transferList（修前写成了 transfer，piscina 不认）');
  const wp = new m.WorkerPool(2);
  const t1 = wp.acquire({ id: 'a', data: 1 }); const w1 = made.at(-1);
  const t2 = wp.acquire({ id: 'b', data: 2 }); const w2 = made.at(-1);
  ok(w1 !== w2 && w1.msgs[0].id === 'a' && w2.msgs[0].id === 'b', '并发任务各占一个 worker，消息带 id');
  w2.emit('message', { id: 'b', result: 'rb' }); w1.emit('message', { id: 'a', result: 'ra' });
  ok((await t1) === 'ra' && (await t2) === 'rb', '按 id 关联结果');
  const t3 = wp.acquire({ id: 'c', data: 3 });
  ok(made.length === 2 && [w1, w2].some((w) => w.msgs[1] && w.msgs[1].id === 'c'), '空闲 worker 复用，不新建（修前 this.max 没赋过值，用完一律 terminate）');
  const used = w1.msgs[1] ? w1 : w2;
  ok(used.listenerCount('message') === 1, '每个 worker 只挂一次 message 监听（修前每次 acquire 都加一个）');
  used.emit('message', { id: 'c', result: 'rc' });
  ok((await t3) === 'rc', '复用的 worker 照常回结果');
  const t4 = wp.acquire({ id: 'd', data: 4 });
  ok(made.length === 2, '仍在复用');
  const w4 = [w1, w2].find((w) => w.msgs.some((x) => x.id === 'd'));
  const rej = t4.then(() => '', (e) => e.message);
  w4.emit('error', new Error('worker crashed'));
  ok((await rej) === 'worker crashed', 'worker 崩溃：手上的任务 reject（修前没监听 error，会变成 uncaughtException）');
});

await T('NODE-230 worker 池的异常与生命周期：结果关联、超时强杀、崩溃重建、优雅关闭', async () => {
  made = [];
  const m = load('NODE-230', ['Pool', 'TimeoutError'], { require: (n) => (n === 'node:worker_threads' ? workerThreads : realReq(n)) });
  const pool = new m.Pool(2);
  await H.tick(10);
  ok(made.length === 2, '启动时起 2 个池成员（修前 #respawn / #drain / #busy / #idle 没声明、run 不解析，整块语法错误）');
  const p1 = pool.run({ id: 'a', data: 1 }); const wa = made.find((w) => w.msgs.some((x) => x.id === 'a'));
  ok(wa && wa.msgs[0].data === 1, '任务投给空闲 worker，消息带 id');
  wa.reply = (id, result) => wa.emit('message', { id, result });
  wa.reply('a', 'ok1');
  ok((await p1) === 'ok1', '按 id 关联结果');
  const p2 = pool.run({ id: 'b', data: 2 }, { timeout: 30 }); const wb = made.find((w) => w.msgs.some((x) => x.id === 'b'));
  ok((await H.throws(() => p2)).includes('timeout after 30ms'), '僵尸任务：超时强杀并标记失败');
  await H.tick(10);
  ok(wb.terminated === 1 && made.length === 3, '被杀的 worker 自动重建');
  const p3 = pool.run({ id: 'c', data: 3 }); const wc = made.find((w) => w.msgs.some((x) => x.id === 'c'));
  const r3 = p3.then(() => '', (e) => e.message);
  wc.emit('error', new Error('boom'));
  ok((await r3) === 'boom', 'worker 崩溃：它的任务 reject');
  wc.emit('exit', 1);
  await H.tick(10);
  ok(made.length === 4, '非 0 退出：重建池成员');
  await H.tick(10);
  const p4 = pool.run({ id: 'd', data: 4 });
  const wd = made.find((w) => w.msgs.some((x) => x.id === 'd'));
  const shutting = pool.shutdown({ timeout: 1000 });
  await H.tick(5);
  ok(made.some((w) => w !== wd && w.msgs.some((x) => x.type === 'shutdown')), '关闭：先给空闲 worker 发关闭信号');
  wd.emit('message', { id: 'd', result: 'late' });
  ok((await p4) === 'late', '在途任务跑完再关');
  await shutting;
  ok((await H.throws(() => pool.run({ id: 'e' }))) === 'pool is closing', '关闭后不再接任务');
  await H.tick(10);
  ok(made.length === 4, '关闭期间的 terminate 不会再触发重建');
});

await T('NODE-231 worker 只算：用 parentPort 收发消息', async () => {
  const m = load('NODE-231', ['startComputeWorker'], { transform: (d) => d * 2 });
  const port = { sent: [], on(ev, fn) { this[ev] = fn; }, postMessage(m) { this.sent.push(m); } };
  m.startComputeWorker(port);
  await port.message({ data: 21 });
  ok(port.sent[0] === 42, '收到消息 → 纯计算 → 回传结果（修前写成了主线程的 worker.on，worker 线程里没有 worker 这个变量）');
});

await T('NODE-287 延迟任务与定时任务：BullMQ repeatable、按日期幂等、DB 轮询', async () => {
  const queues = []; class FakeQueue { constructor(name) { this.name = name; this.jobs = []; queues.push(this); } add(...a) { this.jobs.push(a); return Promise.resolve({}); } }
  const exists = []; const gens = []; const sqls = []; let runCalls = 0; let interval = null;
  const m = load('NODE-287', ['scheduleDailyReport', 'handler'], {
    require: (n) => (n === 'bullmq' ? { Queue: FakeQueue } : realReq(n)),
    reportRepo: { exists: async (d) => { exists.push(d); return exists.length > 1; } }, generate: async (d) => { gens.push(d); },
    db: { query: async (sql) => { sqls.push(sql); return [{ id: 1 }, { id: 2 }]; } }, run: () => { runCalls++; }, setInterval: (fn) => { interval = fn; return {}; },
  });
  await m.scheduleDailyReport(); await m.scheduleDailyReport();
  ok(queues[0].name === 'reports' && queues[0].jobs.length === 2 && queues[0].jobs[0][0] === 'daily-report' && queues[0].jobs[0][2].repeat.pattern === '0 2 * * *' && !('jobId' in queues[0].jobs[0][2]), 'repeatable 任务按 cron 登记（修前没 import Queue，加载即 ReferenceError）；去重靠 repeat 配置，不靠 jobId');
  const today = new Date().toISOString().slice(0, 10);
  await m.handler({}); await m.handler({});
  ok(exists.join() === today + ',' + today && gens.length === 1, 'Worker 幂等：同一天只生成一次');
  await interval();
  ok(sqls.length === 1 && sqls[0].includes('LIMIT 100') && sqls[0].includes('RETURNING *') && runCalls === 2, 'DB 轮询兜底：一次认领一批到期任务');
});

await T('NODE-290 事件溯源：fold 出当前状态、投影器把事件折叠到现有读模型', async () => {
  const events = [{ type: 'order.created', at: 't1' }, { type: 'order.paid', at: 't2' }, { type: 'order.shipped', at: 't3' }];
  const views = { o1: { status: 'paid', paidAt: 't2' } }; const upserts = []; let each = null;
  const m = load('NODE-290', ['rebuild', 'fold', 'startProjector'], { eventStore: { load: async () => events }, readDb: { get: async (t, id) => views[id], upsert: async (t, doc) => { upserts.push(doc); views[doc.orderId] = doc; } }, consumer: { run: (o) => { each = o.eachMessage; } } });
  ok(JSON.stringify(await m.rebuild({ load: async () => events }, 'o1')) === '{"status":"shipped","paidAt":"t2"}' && m.fold({ status: 'x' }, { type: 'other' }).status === 'x', '状态 = 事件序列的折叠，未知事件原样返回');
  m.startProjector({ run: (o) => { each = o.eachMessage; } });
  await each({ message: { value: Buffer.from(JSON.stringify({ type: 'order.shipped', data: { orderId: 'o1', amount: 9 } })) } });
  ok(JSON.stringify(upserts[0]) === '{"status":"shipped","paidAt":"t2","orderId":"o1","amount":9}', '投影：把事件折叠到该订单现有的读模型上');
  await each({ message: { value: Buffer.from(JSON.stringify({ type: 'order.note.added', data: { orderId: 'o1', note: 'n' } })) } });
  ok(upserts[1].status === 'shipped' && upserts[1].note === 'n', '不改变状态的事件：状态保持原值（修前每次从空对象折叠，status 变成 undefined）');
  await each({ message: { value: Buffer.from(JSON.stringify({ type: 'order.paid', at: 't9', data: { orderId: 'o9', amount: 1 } })) } });
  ok(upserts[2].status === 'paid' && upserts[2].paidAt === 't9' && upserts[2].amount === 1, '第一次见到的订单：从初始状态折叠');
});

await T('NODE-293 OTel span：嵌套 span、异常记录为 event、入口 span 也标错误（@opentelemetry/api 是外部依赖）', async () => {
  const spans = [];
  class FakeSpan { constructor(name) { this.name = name; this.attrs = {}; this.events = []; this.status = null; this.ended = 0; spans.push(this); } setAttribute(k, v) { this.attrs[k] = v; return this; } recordException(e) { this.events.push(e.message); } setStatus(s) { this.status = s.code; } end() { this.ended++; } }
  const tracer = { startActiveSpan: (name, fn) => fn(new FakeSpan(name)) };
  let fail = false;
  const m = load('NODE-293', ['aggregate'], { require: (n) => (n === '@opentelemetry/api' ? { trace: { getTracer: () => tracer }, SpanStatusCode: { ERROR: 2, OK: 1 } } : realReq(n)), fetchOrders: async () => { if (fail) throw new Error('down'); return [{ id: 1 }, { id: 2 }]; } });
  ok(JSON.stringify(await m.aggregate({})) === '[{"id":1},{"id":2}]' && spans.map((s) => s.name + ':' + s.ended).join() === 'aggregate:1,fetch.orders:1' && spans[0].attrs.route === '/aggregate' && spans[0].attrs.count === 2 && spans.every((s) => s.status === null), '成功：入口 span 与下游 span 都结束，属性带路由与条数，不标错');
  spans.length = 0; fail = true;
  ok((await H.throws(() => m.aggregate({}))) === 'down' && spans.map((s) => s.name + ':' + s.status + ':' + s.events.join()).join() === 'aggregate:2:down,fetch.orders:2:down' && spans.every((s) => s.ended === 1), '下游失败：两层 span 都记录异常并标成 ERROR，都正常 end（修前入口 span 没标错，这次请求在链路上看着是成功的）');
});

H.done(18);
})();
