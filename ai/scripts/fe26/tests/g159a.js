// g159 行为断言 A 段：H5-410 ~ JS-029（22 段）：4 张改动 + 18 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g159a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x && x.name === 'AggregateError' ? 'AggregateError' : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：按注册顺序排队，setTimeout 的额外参数原样带回调
const timerKit = () => {
  const q = [];
  const add = (type) => (fn, ms = 0, ...extra) => { q.push({ type, fn, ms, extra }); return q.length; };
  return { q, setTimeout: add('t'), runAll: () => { let n = 0; while (q.length) { const t = q.shift(); n++; t.fn(...t.extra); } return n; } };
};

(async () => {
await T('H5-410 页面栈回退（修前 bridge 是未定义标识符，加载即崩）', async () => {
  const calls = []; const handlers = {}; let backs = 0;
  const history = { state: {}, length: 1, back: () => { backs++; } };
  const bridge = { call: (...a) => calls.push(a), on: (ev, fn) => { handlers[ev] = fn; } };
  const m = load('H5-410', ['goBack', 'selectGoods', 'onPageResult'], { history, bridge });
  history.state = { __h5routed: true }; history.length = 3;
  m.goBack();
  ok(backs === 1 && calls.length === 0, 'H5 内部还有历史：history.back()');
  history.state = null;
  m.goBack();
  ok(backs === 1 && calls.length === 1 && calls[0][0] === 'back', '不在 H5 路由里：桥调 back 出栈');
  history.state = { __h5routed: true }; history.length = 1;
  m.goBack();
  ok(calls.length === 2 && calls[1][0] === 'back', 'H5 历史只有一条：出栈');
  const applied = [];
  m.onPageResult((r) => applied.push(r));
  handlers['page.result']({ path: '/goods-select', result: [7] });
  handlers['page.result']({ path: '/other', result: [8] });
  ok(applied.length === 1 && applied[0][0] === 7, '只接收自己发起的那个页面的返回值');
  await m.selectGoods();
  ok(calls[2][0] === 'push' && calls[2][1].path === '/goods-select' && calls[2][1].params.multi === true, '带参数推入选择页');
});

await T('H5-411（未改，冒烟）离线同步的乐观锁重放', async () => {
  const order = []; let putRes = { status: 200 }; const dialogs = []; let server = { v: 2 };
  const api = { put: async (u, data, opt) => { order.push(['put', u, data, opt]); return putRes; }, get: async (u) => { order.push(['get', u]); return { data: server }; } };
  const m = load('H5-411', ['syncOps'], { api, mergeNonConflict: (a, b) => ({ ...a, ...b }), showConflictDialog: async (...a) => { dialogs.push(a); }, idb: { clear: async (store) => { order.push(['clear', store]); } } });
  const ops = [{ id: 1, data: { a: 1 }, baseVersion: 'v1', opId: 'o1' }, { id: 2, data: { b: 1 }, baseVersion: 'v2', opId: 'o2' }];
  putRes = { status: 409 };
  await m.syncOps(ops);
  ok(order[0][0] === 'put' && order[0][1] === '/entity/1' && order[0][3].headers['If-Match'] === 'v1' && order[0][3].idempotencyKey === 'o1', '按序重放，带版本号与幂等键');
  ok(order[1][0] === 'get' && order[1][1] === '/entity/1' && order[2][0] === 'put' && order[2][1] === '/entity/2', '409 时先取服务端最新数据，再处理下一条');
  ok(dialogs.length === 2 && dialogs[0][1] === server && dialogs[0][2].a === 1 && dialogs[0][2].v === 2, '无冲突字段先合并，冲突字段交给对话框');
  ok(order.at(-1)[0] === 'clear' && order.at(-1)[1] === 'oplog', '全部处理完清空操作日志');
  order.length = 0; dialogs.length = 0; putRes = { status: 200 };
  await m.syncOps(ops);
  ok(order.length === 3 && dialogs.length === 0, '没有冲突：不弹对话框，照常清空');
  putRes = { status: 500 };
  let err = null;
  await m.syncOps(ops).catch((e) => { err = e; });
  ok(err === null && order.at(-1)[0] === 'clear', '非 409 的失败没有分支处理（只做冒烟，不改）');
});

await T('H5-414 切片执行（修前 await 没加括号：没有 scheduler.yield 的浏览器里只是空等一个微任务，根本没让出主线程）', async () => {
  let poCb = null; let obs = null;
  class PO { constructor(cb) { poCb = cb; } observe(o) { obs = o; } }
  const beacons = []; const handled = []; let yields = 0; let y = 0; const order = [];
  const mk = (scheduler, handle) => load('H5-414', ['processList'], { PerformanceObserver: PO, beacon: (x) => beacons.push(x), scheduler, handle, setTimeout: (fn, ms) => { yields++; return realSetTimeout(fn, ms); } });
  const a = mk(undefined, (x) => order.push(x));
  ok(poCb && obs && obs.type === 'longtask' && obs.buffered === true, '长任务监控：observe longtask，带 buffered');
  poCb({ getEntries: () => [{ duration: 80, startTime: 12 }] });
  ok(beacons[0].longtask === 80 && beacons[0].start === 12, '每条长任务上报时长与起点');
  const items = Array.from({ length: 201 }, (_, i) => i);
  const p = a.processList(items);
  order.push('sync-end');
  realSetTimeout(() => order.push('macro'), 0);
  await p;
  ok(order[0] === 0 && order[1] === 'sync-end' && order.indexOf('macro') === order.indexOf(100) + 1 && order.at(-1) === 200 && order.length === 203, '每 100 条真的让出主线程：期间已排队的宏任务能插进来执行');
  ok(yields === 3, '201 条让出 3 次');
  const b = mk({ yield: () => { y++; return Promise.resolve(); } }, (x) => handled.push(x));
  await b.processList(items);
  ok(y === 3 && yields === 3 && handled.length === 201, '有 scheduler.yield 就用它');
  const c = mk({}, () => {});
  await c.processList([1, 2, 3]);
  ok(yields === 4, 'scheduler 存在但没有 yield：同样退回 setTimeout');
});

await T('H5-415（未改，冒烟）上传端归一化', async () => {
  const rec = []; let closed = 0; const drawn = [];
  const ctx = { drawImage: (...a) => drawn.push(a) };
  class OffscreenCanvas { constructor(w, h) { this.w = w; this.h = h; } getContext() { return ctx; } convertToBlob(o) { this.opts = o; return { blob: true, ...o }; } }
  const bmp = { width: 3000, height: 4000, close: () => { closed++; } };
  const m = load('H5-415', ['normalize'], { createImageBitmap: async (f, o) => { rec.push(o); return bmp; }, OffscreenCanvas });
  const out = await m.normalize('file');
  ok(rec[0].imageOrientation === 'from-image' && closed === 1, '按 EXIF 摆正后解码，用完关掉位图');
  ok(drawn.length === 1 && drawn[0][0] === bmp && out.type === 'image/webp' && out.quality === 0.85, '重编码成不带 EXIF 的 WebP');
});

await T('JS-001（未改，冒烟）typeof', async () => {
  const c = cap();
  load('JS-001', [], { console: c });
  ok(flat(c.logs) === 'number|string|boolean|undefined|object|symbol|bigint|object|object|function|undefined', '输出与注释一致（含 typeof null 与未声明变量）');
});

await T('JS-003（未改，冒烟）隐式转换', async () => {
  const c = cap();
  load('JS-003', [], { console: c });
  ok(flat(c.logs) === 'true|true|true|false|false|true|true|true', '八条比较结果与注释一致');
});

await T('JS-004（未改，冒烟）加号转换', async () => {
  const c = cap();
  load('JS-004', [], { console: c });
  const got = flat(c.logs).split('|');
  ok(got.slice(0, 9).join('|') === '12|3|a1|2|1|NaN|11|obj|3.14', '前九条与注释一致');
  ok(typeof c.logs[9][0] === 'string' && c.logs[9][0].endsWith('1') && c.logs[9][0].length > 30, 'Date 参与加号走字符串拼接');
});

await T('JS-005（未改，冒烟）经典比较题', async () => {
  const c = cap();
  load('JS-005', [], { console: c });
  ok(flat(c.logs) === 'true|[object Object]|[object Object]||false|53|2', '输出与注释一致');
});

await T('JS-006（未改，冒烟）判断 NaN', async () => {
  const c = cap();
  const m = load('JS-006', ['isRealNaN'], { console: c });
  ok(flat(c.logs) === 'false|true|false|false|true|true|false', '输出与注释一致');
  ok(m.isRealNaN(NaN) === true && m.isRealNaN('NaN') === false && m.isRealNaN(0) === false, 'x !== x 只对 NaN 成立');
});

await T('JS-008（修前故意演示的 TypeError 把整段脚本打断，最后一行 2n 根本执行不到）', async () => {
  const c = cap();
  load('JS-008', [], { console: c });
  ok(Array.isArray(c.logs[0][0]) && c.logs[0][0].join() === 'name' && c.logs[1][0] === 42, 'symbol 键不进常规枚举，但能取到');
  ok(flat(c.logs.slice(2, 6)) === 'true|true|false|TypeError', '全局注册表、精度丢失、混算抛 TypeError');
  ok(c.logs.length === 7 && typeof c.logs[6][0] === 'bigint' && c.logs[6][0] === 2n, '演示完错误，后面的 2n 照常输出');
});

await T('JS-010（未改，冒烟）值与引用', async () => {
  const c = cap();
  load('JS-010', [], { console: c });
  ok(flat(c.logs) === '1|2|2|9|false|true', '输出与注释一致');
});

await T('JS-014（未改，冒烟）循环定时器', async () => {
  const c = cap(); const kit = timerKit();
  load('JS-014', [], { console: c, setTimeout: kit.setTimeout });
  ok(c.logs.length === 0 && kit.q.length === 12, '回调全部异步');
  kit.runAll();
  ok(flat(c.logs) === 'var: 3|var: 3|var: 3|let: 0|let: 1|let: 2|iife: 0|iife: 1|iife: 2|arg: 0|arg: 1|arg: 2', '三种解法都拿到当轮的值');
});

await T('JS-015（未改，冒烟）闭包应用', async () => {
  const c = cap();
  const m = load('JS-015', ['createWallet', 'once', 'warn'], { console: c });
  const w = m.createWallet(100);
  w.deposit(20);
  ok(w.getBalance() === 120 && Object.keys(w).join() === 'deposit,getBalance', '私有变量只能通过暴露的方法访问');
  let n = 0; const f = m.once((a) => { n++; return a * 2; });
  const r1 = f(3); const r2 = f(4);
  ok(n === 1 && r1 === 6 && r2 === 6, 'once：只执行一次，之后返回首次结果');
  m.warn('x');
  ok(flat(c.logs) === '[WARN] x', 'bind 预设参数生成偏函数');
});

await T('JS-016（未改，冒烟）闭包与定时器清理', async () => {
  const c = cap(); const ivs = []; const cleared = [];
  const m = load('JS-016', ['leak', 'fixed', 'stop'], { console: c, setInterval: (fn, ms) => { ivs.push({ fn, ms }); return ivs.length; }, clearInterval: (id) => { cleared.push(id); } });
  ok(ivs.length === 1 && ivs[0].ms === 1000, '加载时 fixed() 已经起了一个定时器（示例里没调 stop，实跑器据此标 OK*）');
  m.leak();
  ok(ivs.length === 2, '泄漏示例：起定时器，没有任何清理入口');
  ivs[0].fn(); ivs[1].fn();
  ok(flat(c.logs) === '1000000|1000000', '两个回调都拿到长度');
  m.stop();
  ok(cleared.join() === '1', 'stop 清掉的是 fixed 起的那个');
});

await T('JS-019（未改，冒烟）this 绑定规则', async () => {
  const c = cap(); const q = [];
  const m = load('JS-019', ['show', 'obj', 'bound'], { console: c, setTimeout: (fn) => { q.push(fn); return q.length; } });
  ok(c.logs.length === 4 && c.logs[0][0] === globalThis && c.logs[1][0] === m.obj && c.logs[2][0] === globalThis, '默认绑定、隐式绑定、隐式丢失');
  ok(Object.getPrototypeOf(c.logs[3][0]) === m.show.prototype && c.logs[3][0].name === undefined, 'new 优先于 bind：this 是新实例');
  const cb0 = q[0]; cb0(); q[1]();   // 定时器回调是没有接收者的调用
  ok(c.logs[4][0] === globalThis && c.logs[5][0] === m.obj, '回调里隐式丢失；箭头函数包一层能保住');
});

await T('JS-020（修前注释把 apply 的输出写成 "Hey, ?"，实际是 "Hey, Tom?"）', async () => {
  const c = cap();
  const m = load('JS-020', ['greet', 'person', 'boundGreet', 'fn'], { console: c });
  ok(flat(c.logs) === 'Hi, Tom!|Hey, Tom?|Yo, Tom.|[3,3]', 'call 逐个传参、apply 传数组、bind 预设参数、类数组转数组');
  ok(m.fn(1, 2, 3).length === 2 && H.block('JS-020').code.includes('"Hey, Tom?"'), '注释与实际输出一致');
});

await T('JS-021（未改，冒烟）箭头函数的 this', async () => {
  const c = cap(); const ivs = [];
  const m = load('JS-021', ['timer', 'obj', 'A'], { console: c, setInterval: (fn) => { ivs.push(fn); return ivs.length; } });
  m.timer.start(); m.timer.wrongStart();
  ivs[0](); ivs[1]();
  ok(m.timer.seconds === 1 && c.logs[0][0] === undefined, '箭头函数捕获 start 的 this；普通函数里 this 不是 timer');
  m.obj.say();
  ok(c.logs[1][0] === undefined, '对象字面量里的箭头函数：this 不是对象');
  ok(m.A.prototype === undefined && (await H.throws(() => new m.A())) === 'm.A is not a constructor', '箭头函数不能 new');
});

await T('JS-023 手写 apply（修前用展开运算符传参，类数组不是可迭代对象，一传就抛 TypeError，与答里「数组或类数组」不符）', async () => {
  const c = cap();
  load('JS-023', [], { console: c });
  try {
    const my = Function.prototype.myApply;
    ok(typeof my === 'function', '挂到 Function.prototype 上');
    ok(flat(c.logs.slice(0, 2)) === '106|106', '数组与类数组都能展开传参');
    ok(Number.isNaN(c.logs[2][0]), 'null / undefined 等价于不传参');
    function f() { return this.base; }
    const ctx = { base: 7 };
    ok(f.myApply(ctx, []) === 7 && Object.getOwnPropertySymbols(ctx).length === 0, 'this 指向传入的对象，调用后不留临时属性');
    function g() { return this; }
    ok(g.myApply(null) === globalThis && g.myApply(undefined) === globalThis, '不传 context 时落到全局对象');
    ok((() => 5).myApply(1, null) === 5, '原始值做 context 不崩');
  } finally {
    delete Function.prototype.myApply;
  }
  ok(Function.prototype.myApply === undefined, '测完清掉全局原型上的方法');
});

await T('JS-025（未改，冒烟）手写 new', async () => {
  const c = cap();
  const m = load('JS-025', ['myNew', 'Dog'], { console: c });
  const d = m.myNew(m.Dog, 'x');
  ok(d instanceof m.Dog && Object.getPrototypeOf(d) === m.Dog.prototype && d.name === 'x' && d.bark() === 'woof', '原型指向、传参、可调原型方法');
  function Ret() { return { fake: 1 }; }
  function Prim() { this.a = 1; return 42; }
  function Null_() { this.a = 2; return null; }
  ok(m.myNew(Ret).fake === 1, '构造函数返回对象：用它');
  ok(m.myNew(Prim).a === 1 && m.myNew(Null_).a === 2, '返回原始值或 null：用新对象');
  ok(flat(c.logs) === '旺财|true|woof', '输出与注释一致');
});

await T('JS-027（未改，冒烟）for...in 与 hasOwnProperty', async () => {
  const c = cap();
  load('JS-027', [], { console: c });
  const got = flat(c.logs);
  ok(got.startsWith('own|inherited|own: own|["own"]|') && c.logs[4][0].length === 1 && typeof c.logs[4][0][0] === 'symbol', 'for...in 含原型属性，过滤后只剩自身；Symbol 键要单独取');
});

await T('JS-028（未改，冒烟）寄生组合式继承', async () => {
  const c = cap();
  const m = load('JS-028', ['Parent', 'Child'], { console: c });
  const c1 = new m.Child('A', 1); const c2 = new m.Child('B', 2);
  c1.colors.push('x');
  ok(c2.colors.length === 1 && c1.colors !== c2.colors, '实例属性互相独立');
  ok(c1 instanceof m.Child && c1 instanceof m.Parent && c1.say() === 'A' && c1.age === 1, '原型链接上，方法可用');
  ok(Object.getPrototypeOf(m.Child.prototype) === m.Parent.prototype && m.Child.prototype.constructor === m.Child && m.Parent.prototype.hasOwnProperty('colors') === false, '子原型是父原型的副本，父原型上没有冗余属性');
  ok(flat(c.logs) === '["red","blue"] ["red"]|Tom', '输出与注释一致');
});

await T('JS-029（未改，冒烟）class 的本质', async () => {
  const c = cap();
  const m = load('JS-029', ['Animal'], { console: c });
  const a = new m.Animal('X');
  ok(typeof m.Animal === 'function' && Object.keys(m.Animal.prototype).length === 0 && a.speak() === 'X makes a noise', '方法是原型上的不可枚举属性');
  ok(m.Animal.create('Cat') instanceof m.Animal && (await H.throws(() => m.Animal('Cat'))).includes('without'), '静态方法挂在类上；class 必须用 new 调用');
  ok(c.logs[0][0] === 'function' && typeof c.logs[1][0] === 'function' && c.logs[2][0].length === 0 && c.logs[3][0] === 'Cat makes a noise', '输出与注释一致');
});

H.done(22);
process.exit(0);
})();
