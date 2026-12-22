// g161 行为断言 C 段：JS-260 ~ JS-357（15 段）：10 张改动（JS-320、322、324、325、339、340、341、343、351、352）+ 5 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g161c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：带自增 id，clearTimeout 按 id 摘掉；runAll 跑完当前队列
const timerKit = () => {
  const q = []; let seq = 0;
  const setTimeout = (fn, ms = 0) => { const t = { id: ++seq, fn, ms }; q.push(t); return t.id; };
  const clearTimeout = (id) => { const i = q.findIndex((t) => t.id === id); if (i >= 0) q.splice(i, 1); };
  const runAll = () => { for (const t of q.splice(0)) t.fn(); };
  return { q, setTimeout, clearTimeout, runAll };
};

(async () => {
await T('JS-260（未改，冒烟）async 输出题', async () => {
  const c = cap();
  const m = load('JS-260', ['a', 'f', 'g', 'h'], { console: c });
  ok(c.logs.length === 0, '同步阶段什么都不打印');
  ok((await m.h()) === 'caught', 'return await：拒绝落在 try 里，能 catch');
  ok(flat(c.logs) === '1', 'return 1 的 promise 走 then：异步打印');
  const pf = m.f(); const pg = m.g();
  ok(c.logs.length === 1, 'await 普通值也要等微任务');
  await Promise.all([pf, pg]); await flush();
  ok(flat(c.logs) === '1|x|42', '输出顺序：先注册的先打印');
});

await T('JS-319（未改，冒烟）浅冻结与深冻结', async () => {
  const c = cap();
  const m = load('JS-319', ['cfg', 'deepFreeze'], { console: c });
  ok(Object.isFrozen(m.cfg) && m.cfg.api.url === '/v2' && c.logs.length === 0, '浅冻结：嵌套对象照改不误（非严格模式静默）');
  ok(Object.isFrozen(m.cfg.api) === true && m.cfg.api.url === '/v2', 'deepFreeze 之后嵌套也冻上，后面那次赋值没有生效');
  ok((await H.throws(() => { 'use strict'; m.cfg.api.url = '/v9'; })).includes('read only'), '严格模式下再改：TypeError');
  const cyc = { a: { b: null } }; cyc.a.b = cyc; const arr = [[1], [2]];
  ok(m.deepFreeze(cyc) === cyc && Object.isFrozen(cyc.a) && m.deepFreeze(arr) === arr && Object.isFrozen(arr[0]) && Object.isFrozen(arr[1]), '循环引用不卡死，数组一并冻结');
  ok(m.deepFreeze(5) === 5 && m.deepFreeze(null) === null, '原始值原样返回');
});

await T('JS-320 Proxy + Reflect（修前被代理的 obj 没定义，一加载就崩）', async () => {
  const c = cap(); const tracked = []; const triggered = [];
  const m = load('JS-320', ['obj', 'reactive'], { console: c, track: (k) => { tracked.push(k); }, trigger: (k) => { triggered.push(k); } });
  ok(m.obj.count === 0 && tracked.length === 0 && triggered.length === 0, '加载时只建代理：不读不写，不触发依赖收集');
  ok(m.reactive.count === 0 && tracked.join() === 'count' && triggered.length === 0, '读：track 一次');
  Object.defineProperty(m.obj, 'double', { get() { return this.count * 2; }, configurable: true });
  tracked.length = 0;
  ok(m.reactive.double === 0 && tracked.join() === 'double,count', 'receiver 透传：getter 里的 this 是代理，嵌套读取也被追踪');
  m.reactive.count = 5;
  ok(m.obj.count === 5 && triggered.join() === 'count', '写：Reflect.set 落到 target，再 trigger');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-322 reviver 与 toJSON（修前 raw 没定义，一加载就崩）', async () => {
  const c = cap();
  const m = load('JS-322', ['raw', 'data', 'Money'], { console: c });
  ok(m.data.id === 9007199254740993n && typeof m.data.id === 'bigint', '字符串 id 还原成 BigInt，精度不丢');
  ok(m.data.createdAt instanceof Date && m.data.createdAt.toISOString() === '2026-11-19T00:00:00.000Z', '日期字符串还原成 Date');
  ok(Object.keys(m.data).join() === 'id,createdAt', '下划线开头的内部字段被过滤');
  ok(JSON.stringify({ price: new m.Money(9950) }) === '{"price":99.5}' && JSON.stringify([new m.Money(100)]) === '[1]', 'toJSON：按元输出');
  ok((await H.throws(() => JSON.stringify(m.data))).includes('BigInt'), '还原出来的 BigInt 不能直接再序列化（记在存疑里）');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-324 import.meta 与动态 import（修前 button 没定义，一加载就崩；Worker 也裸露在顶层）', async () => {
  const c = cap(); const imported = [];
  const m = load('JS-324', ['routes', 'setupExport', 'startWorker'], {
    console: c,
    import: (spec) => { imported.push(spec); return Promise.resolve({ utils: { book_new: () => 'book' } }); },
    Worker: class W { constructor(url, opts) { this.url = String(url); this.opts = opts; } },
  });
  ok(Array.isArray(m.routes) && m.routes[0].path === '/editor' && typeof m.routes[0].component === 'function' && imported.length === 0, '路由懒加载：component 是函数，不点进去不 import');
  await m.routes[0].component();
  ok(imported.join() === './views/Editor.vue', '路由函数里动态 import 视图');
  const button = { onclick: null };
  m.setupExport(button);
  ok(typeof button.onclick === 'function' && imported.length === 1, '绑定时只挂处理函数，不加载');
  await button.onclick();
  ok(imported.join() === './views/Editor.vue,xlsx', '点击时才加载 xlsx');
  ok(typeof m.startWorker === 'function' && H.block('JS-324').code.includes("new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })"), 'worker 的路径以当前模块的 url 为基准');
});

await T('JS-325 eval 风险（修前 userInput 没定义，一加载就崩）', async () => {
  const c = cap();
  const m = load('JS-325', ['userInput', 'expr', 'OPS', 'calc'], { console: c });
  ok(m.expr === m.userInput && m.expr === '1); alert(document.cookie', '恶意输入：拼进 calc(…) 就能逃出括号执行任意代码');
  ok(m.calc('+', 1, 2) === 3 && m.calc('-', 5, 2) === 3, '白名单运算');
  ok((await H.throws(() => m.calc('); alert(1)', 1, 2))) === '不支持的操作', '白名单之外的操作直接拒绝');
  ok(c.logs.length === 0 && H.block('JS-325').code.includes("// eval('calc(' + expr + ')');"), 'eval 那行只留在注释里');
});

await T('JS-329（未改，冒烟）TurboFan', async () => {
  const c = cap();
  const m = load('JS-329', ['sum'], { console: c });
  ok(c.logs.length === 0 && m.sum([1, 2, 3]) === 6 && m.sum([1, 'a']) === '1a', '数值数组求和；混进字符串后变成字符串拼接');
  ok(m.sum([]) === 0 && m.sum([0.5, 0.25]) === 0.75, '空数组与小数');
});

await T('JS-339 Atomics（修前计数到了 total 也只 postMessage、不 notify：等待方永远阻塞；total 没定义，计数直接在顶层执行）', async () => {
  const c = cap(); const posts = []; const notes = [];
  const realNotify = Atomics.notify.bind(Atomics);
  const A = Object.assign(Object.create(Atomics), { notify: (ta, idx) => { notes.push([ta, idx]); return realNotify(ta, idx); } });
  const m = load('JS-339', ['sab', 'i32', 'reportDone', 'waitAll'], { console: c, Atomics: A, postMessage: (msg) => { posts.push(msg); } });
  ok(m.sab instanceof SharedArrayBuffer && m.sab.byteLength === 4 && m.i32 instanceof Int32Array && m.i32.length === 1 && m.i32[0] === 0, '一块 4 字节的共享内存，一个 Int32 视图');
  m.reportDone(3);
  ok(m.i32[0] === 1 && notes.length === 0 && posts.length === 0, '第 1 个完成：只加计数，不唤醒');
  m.reportDone(3);
  ok(m.i32[0] === 2 && notes.length === 0, '第 2 个完成：还没到');
  m.reportDone(3);
  ok(m.i32[0] === 3 && notes.length === 1 && notes[0][0] === m.i32 && notes[0][1] === 0 && posts.join() === 'all-done', '最后一个完成：notify 唤醒等待方，再通知主线程');
  m.reportDone(99);
  ok(m.i32[0] === 4 && notes.length === 1 && posts.length === 1, '计数不等于 total 就不 notify');
  // 真线程实测：卡里的 waitAll 放进 Worker 跑，主线程过 150ms 改计数并 notify
  const { Worker } = require('worker_threads');
  const sab2 = new SharedArrayBuffer(4); const i32b = new Int32Array(sab2);
  const woke = await new Promise((resolve) => {
    const w = new Worker(`const { parentPort } = require('worker_threads'); let i32; ${m.waitAll.toString()} ${m.reportDone.toString()}
      parentPort.on('message', (sab) => { i32 = new Int32Array(sab); waitAll(); parentPort.postMessage('woke:' + i32[0]); });`, { eval: true });
    const timer = realSetTimeout(() => { resolve('TIMEOUT'); w.terminate(); }, 3000);
    w.on('message', (msg) => { clearTimeout(timer); resolve(msg); w.terminate(); });
    w.on('error', (e) => { clearTimeout(timer); resolve('ERR ' + e.message); });
    w.postMessage(sab2);
    realSetTimeout(() => { i32b[0] = 3; realNotify(i32b, 0); }, 150);
  });
  ok(woke === 'woke:3', '真线程实测：waitAll 阻塞到主线程 notify 才醒，读到的是最新的计数');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-340 async 竞态（修前 currentCtrl 没声明：第一次搜索就 ReferenceError）', async () => {
  const c = cap(); const rendered = []; const signals = []; const calls = []; const pending = [];
  let ignoreAbort = false; let failWith = null;
  const fetch = (url, { signal } = {}) => {
    calls.push(url); signals.push(signal);
    if (failWith) return Promise.reject(failWith);
    return new Promise((resolve, reject) => {
      if (!ignoreAbort) signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      pending.push(() => resolve({ json: async () => ({ q: url }) }));
    });
  };
  const m = load('JS-340', ['search'], { console: c, fetch: (u, o) => fetch(u, o), render: (d) => { rendered.push(d); } });
  const p1 = m.search('a');
  await flush();
  ok(calls.join() === '/api/search?q=a' && signals.length === 1 && signals[0] instanceof AbortSignal && signals[0].aborted === false && pending.length === 1, '发请求时带上自己的 signal');
  const p2 = m.search('b');
  ok(signals[0].aborted === true && signals[1].aborted === false && pending.length === 2, '新搜索发起时取消上一个');
  await p1; pending[1](); await p2; await flush();
  ok(rendered.length === 1 && rendered[0].q === '/api/search?q=b', '被取消的请求静默收场：不渲染也不报错；新请求正常渲染');
  ignoreAbort = true;
  const p3 = m.search('c'); const p4 = m.search('d');
  pending[2](); await p3;   // 旧请求的响应晚到
  ok(rendered.length === 1, '双保险：就算请求不理会取消，序号过期的响应也不渲染');
  pending[3](); await p4;
  ok(rendered.length === 2 && rendered[1].q === '/api/search?q=d', '最新的请求照常渲染');
  failWith = new Error('network down');
  ok((await H.throws(() => m.search('e'))) === 'network down', '不是取消的错误：原样往外抛');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-341 可取消的异步链（修前片段里有个函数叫 process：Node 里它是全局对象；调用处与 AbortController 都裸露在顶层，还带顶层 await）', async () => {
  const c = cap(); const signals = []; const processed = []; const timeouts = []; const anys = [];
  let hang = false; let failChunk = false; let retries = 0;
  const fetch = (url, { signal }) => {
    signals.push(signal);
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
      if (!hang) resolve({ arrayBuffer: async () => url.length });
    });
  };
  const processChunk = async (buf) => { processed.push(buf); if (failChunk) throw new Error('disk'); };
  const SignalStub = {
    any: (sigs) => { anys.push(sigs); return AbortSignal.any(sigs); },
    timeout: (ms) => { const ctrl = new AbortController(); timeouts.push({ ms, ctrl }); return ctrl.signal; },
  };
  const m = load('JS-341', ['pipeline', 'runPipeline'], { console: c, fetch, processChunk, retry: () => { retries++; }, AbortSignal: SignalStub });
  const items = [{ url: 'a' }, { url: 'bb' }];
  const p = m.runPipeline(items);
  await flush();
  ok(processed.join() === '1,2' && retries === 0, '正常走完：每个切片都交给处理函数');
  ok(signals.length === 2 && signals[0] === signals[1] && signals[0] instanceof AbortSignal && timeouts.length === 1 && timeouts[0].ms === 10000, '同一个 signal 一路传给每个 fetch；总超时 10 秒');
  ok(anys.length === 1 && anys[0].length === 2 && anys[0][1] === timeouts[0].ctrl.signal, '总超时的 signal 与外层控制器的 signal 合并');
  ok(signals[0].aborted === true && timeouts[0].ctrl.signal.aborted === false && retries === 0, 'finally 里 abort 自己的控制器：链路清理');
  hang = true; processed.length = 0;
  const p2 = m.runPipeline(items);
  await flush();
  ok(processed.length === 0 && timeouts.length === 2, '请求挂着不动，等总超时');
  timeouts[1].ctrl.abort(new DOMException('total timeout', 'TimeoutError'));
  let err2 = null; p2.catch((e) => { err2 = e; });
  await flush();
  ok((await p2) === undefined && retries === 1 && err2 === null, '总超时：按 TimeoutError 走重试，不往外抛');
  hang = false; failChunk = true;
  const p3 = m.runPipeline(items); let err3 = null; p3.catch((e) => { err3 = e; });
  await flush();
  ok(err3 instanceof Error && err3.message === 'disk' && retries === 1, '其它错误原样往外抛，不重试');
  failChunk = false;
  const before = signals.length;
  ok((await H.throws(() => m.pipeline(items, AbortSignal.abort(new Error('stop'))))) === 'stop' && signals.length === before, '每个切片开头先查取消：已取消就不再发请求');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-342（未改，冒烟）重试与退避', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-342', ['retry'], { console: c, setTimeout: kit.setTimeout, Math: Object.assign(Object.create(Math), { random: () => 0.5 }) });
  const drain = async (p) => { let r; p.then((v) => { r = v; }, (e) => { r = e; }); for (let i = 0; i < 12 && r === undefined; i++) { await flush(); kit.runAll(); } return r; };
  let calls = 0; const notes = [];
  const flaky = async () => { calls++; if (calls < 3) throw Object.assign(new Error('boom'), { status: 503 }); return 'ok'; };
  const p = m.retry(flaky, { onRetry: (...a) => { notes.push(a); } });
  await flush();
  ok(calls === 1 && kit.q.length === 1 && kit.q[0].ms === 300, '第一次失败：等 200 × 2^0 + 100 抖动');
  kit.runAll(); await flush();
  ok(calls === 2 && kit.q.length === 1 && kit.q[0].ms === 500, '第二次失败：200 × 2^1 + 100');
  const r = await drain(p);
  ok(r === 'ok' && calls === 3 && notes.length === 2 && notes[0][0] === 0 && notes[0][1] === 300 && notes[0][2].status === 503 && notes[1][0] === 1 && notes[1][1] === 500, '第三次成功；onRetry 收到第几次、等多久、上一次的错误');
  let n404 = 0; let noted = 0;
  const e404 = Object.assign(new Error('nf'), { status: 404 });
  const r404 = await drain(m.retry(async () => { n404++; throw e404; }, { onRetry: () => { noted++; } }));
  ok(r404 === e404 && n404 === 1 && noted === 0, '4xx 不重试：原样抛出');
  let n0 = 0; const e0 = new Error('net');
  const r0 = await drain(m.retry(async () => { n0++; throw e0; }, { attempts: 3 }));
  ok(r0 === e0 && n0 === 3, '没有 status 的错误（网络类）：重试到次数用尽，抛最后一次的错误');
  let n429 = 0;
  const r429 = await drain(m.retry(async () => { n429++; if (n429 < 2) throw Object.assign(new Error('slow'), { status: 429 }); return 'late'; }));
  ok(r429 === 'late' && n429 === 2, '429 限流：重试');
  let nBig = 0; const delays = [];
  const rBig = await drain(m.retry(async () => { nBig++; throw new Error('x'); }, { base: 5000, onRetry: (i, d) => { delays.push(d); } }));
  ok(rBig instanceof Error && nBig === 3 && delays.join() === '5000,5000', '延迟封顶 maxDelay 5000');
  ok(kit.q.length === 0 && c.logs.length === 0, '定时器都跑完，没有输出');
});

await T('JS-343 防抖边界（修前 flush 把挂起的调用丢掉、拿 flush 自己的参数去调 fn；cancel 之后 leading 不复位）', async () => {
  const c = cap(); const kit = timerKit(); const listeners = [];
  const m = load('JS-343', ['debounce'], { console: c, setTimeout: kit.setTimeout, clearTimeout: kit.clearTimeout, addEventListener: (ev, fn) => { listeners.push([ev, fn]); } });
  const calls = [];
  const d = m.debounce((...a) => { calls.push(a); }, 100);
  d(1); d(2); d(3);
  ok(calls.length === 0 && kit.q.length === 1 && kit.q[0].ms === 100, '尾沿：等待期内只记最后一次');
  kit.runAll();
  ok(calls.length === 1 && calls[0].join() === '3' && kit.q.length === 0, '到点只执行最后一次');
  ok(typeof d.cancel === 'function' && typeof d.flush === 'function', '带 cancel 与 flush');
  d(7);
  d.flush();
  ok(calls.length === 2 && calls[1].join() === '7' && kit.q.length === 0, 'flush：立即执行挂起的那一次，并清掉定时器');
  d.flush();
  ok(calls.length === 2, '没有挂起的调用：flush 什么都不做');
  d(8); d.cancel(); kit.runAll();
  ok(calls.length === 2, 'cancel：丢掉挂起的调用');
  const lead = m.debounce((...a) => { calls.push(a); }, 100, { leading: true });
  lead('a');
  ok(calls.length === 3 && calls[2].join() === 'a' && kit.q.length === 1, 'leading：第一次立即执行');
  lead('b'); lead('c');
  ok(calls.length === 3, '等待期内的后续调用先攒着');
  kit.runAll();
  ok(calls.length === 4 && calls[3].join() === 'c', '到点补一次尾沿（最后一次）');
  lead('x'); kit.runAll();
  ok(calls.length === 5 && calls[4].join() === 'x', '单次孤立调用只执行 leading 这一次，不重复');
  lead('y'); lead('y2'); lead.cancel();
  lead('z');
  ok(calls.length === 7 && calls[5].join() === 'y' && calls[6].join() === 'z', 'cancel 之后下一次调用重新算首次');
  kit.runAll();
  ok(calls.length === 7 && listeners.length === 1 && listeners[0][0] === 'pagehide', '页面隐藏时 flush 的用法挂在 pagehide 上；没有多余执行');
});

await T('JS-351 GC 抖动（修前两个同名的顶层 tick 互相覆盖、points 没定义，示例一跑就崩）', async () => {
  const c = cap(); const frames = [];
  const m = load('JS-351', ['makeTickBad', 'makeTick'], { console: c, requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; } });
  const points = [{ x: 1, y: 2 }, { x: 3, y: 4 }]; const seen = [];
  const bad = m.makeTickBad(points, (pts) => { seen.push(pts); });
  frames.length = 0; bad(); bad();
  ok(seen.length === 2 && seen[0] !== seen[1] && seen[0] !== points && seen[0][0].x === 2 && seen[0][1].y === 8 && frames.length === 2, '反模式：每帧都新建对象数组，并登记下一帧');
  seen.length = 0; frames.length = 0;
  const good = m.makeTick(points, (buf) => { seen.push(buf); });
  good(); good();
  ok(seen.length === 2 && seen[0] === seen[1] && frames.length === 2 && seen[0][0].x === 2 && seen[0][1].y === 8, '正解：同一块缓冲反复使用');
  points[0].x = 10;
  good();
  ok(seen[2] === seen[0] && seen[2][0].x === 20, '就地更新：数据变了缓冲不换');
  points.push({ x: 5, y: 6 });
  ok((await H.throws(() => good())).includes('Cannot set properties of undefined'), '缓冲是按建帧时的点数分配的：点变多了会崩（记在存疑里）');
  ok(c.logs.length === 0, '没有输出');
});

await T('JS-352 流式 CSV（修前跨块的半行直接被当成完整一行，文件末尾没换行符的最后一行被丢掉）', async () => {
  const c = cap(); const rows = [];
  const m = load('JS-352', ['processCsv'], { console: c, handleRow: (line) => { rows.push(line); }, TextDecoderStream });
  const enc = new TextEncoder();
  const file = (chunks) => ({ stream: () => new ReadableStream({ start(controller) { for (const ch of chunks) controller.enqueue(typeof ch === 'string' ? enc.encode(ch) : ch); controller.close(); } }) });
  ok((await m.processCsv(file(['id,name\n1,tom\n2,ja', 'ck\n3,amy']))) === 3 && rows.join('|') === '1,tom|2,jack|3,amy', '跨块的半行拼回去，没有换行符结尾的最后一行也处理');
  rows.length = 0;
  ok((await m.processCsv(file(['id,name\n1,a\n']))) === 1 && rows.join('|') === '1,a', '以换行符结尾：不会多出一行空记录');
  rows.length = 0;
  ok((await m.processCsv(file(['id,name\n', '1,a\r\n2,b\r\n']))) === 2 && JSON.stringify(rows) === '["1,a\\r","2,b\\r"]', '只按 \\n 切行：CRLF 的行尾会留着 \\r（记在存疑里）');
  rows.length = 0;
  const bytes = new TextEncoder().encode('名\n1,中\n');
  ok((await m.processCsv(file([bytes.slice(0, bytes.length - 2), bytes.slice(bytes.length - 2)]))) === 1 && rows.join('|') === '1,中', '多字节字符被切块截断：TextDecoderStream 能拼回来');
  ok(c.logs.length === 0 && H.block('JS-352').code.includes('file.stream().pipeThrough(new TextDecoderStream())'), '流式读，不整读文件');
});

await T('JS-357 合帧批处理（未改；顶层就 document.addEventListener，实跑器靠垫片）', async () => {
  const c = cap(); const frames = []; const listeners = [];
  const cursor = { style: {} };
  const m = load('JS-357', ['frameBatch', 'onMove'], {
    console: c, cursor,
    requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; },
    document: { addEventListener: (ev, fn) => { listeners.push([ev, fn]); } },
  });
  const got = [];
  const push = m.frameBatch((args) => { got.push(args); });
  push(1); push(2); push(3);
  ok(got.length === 0 && frames.length === 1, '同一帧内多次调用只登记一次 rAF');
  frames.shift()();
  ok(got.length === 1 && got[0].join() === '3' && frames.length === 0, '默认只把最后一次的参数交给处理器');
  got.length = 0;
  const pushAll = m.frameBatch((batch) => { got.push(batch); }, { keepAll: true });
  pushAll('a'); pushAll('b');
  ok(frames.length === 1 && got.length === 0, 'keepAll 也是一帧登记一次');
  frames.shift()();
  ok(got.length === 1 && JSON.stringify(got[0]) === '[["a"],["b"]]', 'keepAll：整批交给处理器');
  got.length = 0;
  pushAll('x'); frames.shift()(); pushAll('y');
  ok(frames.length === 1, '上一帧执行完之后，新的调用重新登记');
  frames.shift()();
  ok(JSON.stringify(got) === '[[["x"]],[["y"]]]', '两帧各自成批，不串');
  ok(listeners.length === 1 && listeners[0][0] === 'mousemove', '鼠标移动的用法挂在 mousemove 上');
  listeners[0][1]({ clientX: 3, clientY: 4 });
  ok(frames.length === 1, '事件到了先攒着，等下一帧');
  frames.shift()();
  ok(cursor.style.transform === 'translate(3px,4px)' && c.logs.length === 0, '光标跟着移动走');
  ok(!H.block('JS-357').code.includes('cancelAnimationFrame'), '没有提供取消入口（记在存疑里）');
});

H.done(15);
process.exit(0);
})();
