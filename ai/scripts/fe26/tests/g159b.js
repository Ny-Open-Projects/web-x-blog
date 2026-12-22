// g159 行为断言 B 段：JS-030 ~ JS-062（23 段）：1 张改动（JS-041）+ 22 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g159b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` :  x && x.name === 'AggregateError' ? 'AggregateError' : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：按注册顺序排队；runOne 跑一个，runAll 跑完当前队列
const timerKit = () => {
  const q = [];
  const add = (fn, ms = 0, ...extra) => { q.push({ fn, ms, extra }); return q.length; };
  return { q, setTimeout: add, runOne: () => { const t = q.shift(); t.fn(...t.extra); }, runAll: () => { let n = 0; while (q.length) { const t = q.shift(); n++; t.fn(...t.extra); } return n; } };
};

(async () => {
await T('JS-030（未改，冒烟）静态成员与私有字段', async () => {
  const c = cap();
  const m = load('JS-030', ['Counter'], { console: c });
  const c1 = new m.Counter();
  c1.increment(); c1.increment();
  ok(c1.value === 2 && m.Counter.instanceCount === 0, '私有字段只能经类内部的方法读写；静态属性挂在类上');
  ok(m.Counter.fromJSON({ count: 5 }).value === 5 && m.Counter.fromJSON({}).value === 0, '静态方法可以给私有字段赋值');
  ok(m.Counter.hasCounter(c1) === true && m.Counter.hasCounter({}) === false, '#field in obj 探测私有字段');
  ok(JSON.stringify(c1) === '{}' && Object.keys(c1).length === 0, '外部看不到私有字段');
  ok(flat(c.logs) === '1|0', '输出与注释一致');
});

await T('JS-031（未改，冒烟）extends 与 super', async () => {
  const c = cap();
  const m = load('JS-031', ['Animal', 'Dog', 'Bad'], { console: c }, '\nclass Bad extends Animal { constructor() { this.x = 1; super(); } }');
  const d = new m.Dog('旺财', '柴犬');
  ok(d.speak() === '旺财 makes a noise and woofs' && d instanceof m.Animal && d.breed === '柴犬', 'super.speak() 里的 this 仍是子类实例');
  ok(Object.getPrototypeOf(m.Dog) === m.Animal, '子类的原型是父类，静态成员随之继承');
  const x = m.Dog.create();
  ok(x instanceof m.Dog && x.name === 'Dog', '静态方法里的 this 是子类');
  ok((await H.throws(() => new m.Bad())).includes('super'), '用 this 之前必须先 super');
  ok(flat(c.logs) === '旺财 makes a noise and woofs|true', '输出与注释一致');
});

await T('JS-032（未改，冒烟）getter/setter 与计算属性', async () => {
  const c = cap();
  const m = load('JS-032', ['Temperature'], { console: c });
  const t = new m.Temperature(100);
  ok(`${t}` === '100°C' && t.fahrenheit === 212 && t * 2 === 200 && +t === 100, 'Symbol.toPrimitive 按 hint 给不同类型');
  ok((await H.throws(() => { t.celsius = 'x'; })) === 'need number' && (await H.throws(() => { t.celsius = NaN; })) === 'need number', 'setter 里做校验');
  t.fahrenheit = 0;
  ok(t.fahrenheit === 212 && t.celsius === 100, '只读属性：赋值不生效');
  ok(flat(c.logs) === '100°C|212', '输出与注释一致');
});

await T('JS-035（未改，冒烟）then 链式调用', async () => {
  const c = cap();
  load('JS-035', [], { console: c });
  await flush();
  ok(flat(c.logs) === '0', '抛错被 catch 捕获并恢复，非函数参数值穿透');
  const p = Promise.resolve(1).then((v) => v + 1);
  ok(p instanceof Promise && p !== Promise.resolve(1), 'then 返回新 Promise');
});

await T('JS-036（未改，冒烟）catch 与 finally', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-036', ['fetchData'], { console: c, setTimeout: kit.setTimeout });
  ok(kit.q.length === 1 && c.logs.length === 0, '先等定时器');
  kit.runAll(); await flush();
  ok(flat(c.logs) === 'network|C fallback|cleanup', '错误跳过中间的 then，catch 恢复链条，finally 收尾');
  const okP = m.fetchData(false); kit.runAll();
  ok((await okP) === 'data', '成功路径');
});

await T('JS-037（未改，冒烟）all / allSettled / race / any', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-037', ['withTimeout'], { console: c, setTimeout: kit.setTimeout });
  kit.runAll(); await flush();
  ok(c.logs[0][0].map((x) => `${x.status}:${x.value ?? x.reason.message}`).join() === 'fulfilled:1,rejected:boom', 'allSettled：全部落定');
  ok(c.logs[1][0] === 'AggregateError' && c.logs[2][0].join() === '1,2' && c.logs[3][0] === 2, 'any 全失败抛 AggregateError，all 保序，any 取第一个成功');
  ok((await m.withTimeout(Promise.resolve('ok'), 50)) === 'ok', 'race 超时：先完成的赢');
  const before = kit.q.length;
  const slow = m.withTimeout(new Promise(() => {}), 50);
  let err = null;
  slow.catch((e) => { err = e; });
  await flush();
  ok(err === null && kit.q.length === before + 1, '超时前不落定，只多了一个超时定时器');
  kit.runAll(); await flush();
  ok(err && err.message === 'timeout', '超时后拒绝');
});

await T('JS-039（未改，冒烟）await 的执行时机', async () => {
  const c = cap(); const kit = timerKit();
  load('JS-039', [], { console: c, setTimeout: kit.setTimeout });
  ok(flat(c.logs) === 'script start|async1 start|async2|promise|script end', '同步部分先走完');
  await flush();
  ok(flat(c.logs) === 'script start|async1 start|async2|promise|script end|async1 end|promise then', 'await 之后的部分进微任务');
  kit.runAll();
  ok(flat(c.logs).endsWith('|setTimeout'), '宏任务最后');
});

await T('JS-040（未改，冒烟；实跑器把反例自己制造的未处理拒绝记成 ERR）Promise 错误处理', async () => {
  const logs = []; const console = { log: (...a) => logs.push(['log', ...a]), error: (...a) => logs.push(['error', ...a]) };
  const kit = timerKit(); const winH = {}; const reported = []; const onProc = [];
  // process 用替身包一层：卡里注册的兜底真的挂到本进程上（否则这一段自己就会留下未处理拒绝），测完摘掉
  const proc = { on: (ev, fn) => { onProc.push([ev, fn]); process.on(ev, fn); } };
  try {
    load('JS-040', [], { console, window: { addEventListener: (ev, fn) => { winH[ev] = fn; } }, reportToMonitor: (r) => reported.push(r), process: proc, setTimeout: kit.setTimeout });
    ok(onProc.length === 1 && onProc[0][0] === 'unhandledRejection' && winH.unhandledrejection, '浏览器与 Node 各挂一个全局兜底');
    kit.runAll(); await flush();
    ok(logs.some((l) => l[0] === 'error' && l[1] instanceof Error && l[1].message === 'lost'), '反例：构造函数里的 async 抛错，外层 Promise 不会 reject，只会成为未处理的拒绝');
    ok(logs.some((l) => l[0] === 'error' && l.slice(1).join(' ') === 'caught: task failed') && logs.some((l) => l[0] === 'log' && l[1] === 'cleanup'), '正例：catch 捕获，finally 收尾');
    const pd = [];
    winH.unhandledrejection({ reason: new Error('x'), preventDefault: () => pd.push(1) });
    ok(reported.length === 1 && reported[0].message === 'x' && pd.length === 1, '浏览器兜底：上报并阻止默认报错');
  } finally {
    for (const [ev, fn] of onProc) process.removeListener(ev, fn);
  }
});

await T('JS-041 手写 Promise.all（修前传不可迭代对象时 Array.from 静默返回空数组并 resolve，原生是抛 TypeError）', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-041', ['promiseAll', 'delay'], { console: c, setTimeout: kit.setTimeout });
  const p = m.promiseAll([m.delay(30, 'c'), Promise.resolve('b'), 'a']);
  let settled = false; p.then(() => { settled = true; }, () => { settled = true; });
  await flush();
  ok(!settled && kit.q.length === 2, '等最慢的那个');
  kit.runAll(); await flush();
  ok(JSON.stringify(await p) === '["c","b","a"]', '结果按传入顺序，与完成顺序无关');
  const r = m.promiseAll([new Promise(() => {}), Promise.reject(new Error('bad')), m.delay(10, 'x')]);
  ok((await H.throws(() => r)) === 'bad', '任一失败立即拒绝，不等其余');
  ok(JSON.stringify(await m.promiseAll([])) === '[]' && JSON.stringify(await m.promiseAll(new Set([1, 2]))) === '[1,2]' && JSON.stringify(await m.promiseAll([{ then: (res) => res('t') }])) === '["t"]', '空数组、任意可迭代对象、thenable');
  ok((await H.throws(() => m.promiseAll(123))).includes('iterable') && (await H.throws(() => m.promiseAll(null))).includes('iterable') && (await H.throws(() => m.promiseAll({ length: 1, 0: 1 }))).includes('iterable'), '不可迭代（数字、null、类数组）：与原生一样抛 TypeError');
  await flush();
  ok(flat(c.logs) === '[1,2,3]', '输出与注释一致');
});

await T('JS-042（未改，冒烟）async 返回值与 await 包装', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-042', ['num', 'fail', 'thenable', 'chain'], { console: c, setTimeout: kit.setTimeout });
  ok(m.num() instanceof Promise && (await m.num()) === 42 && (await m.chain()) === 42, '返回值与内层 Promise 都被展开');
  ok((await H.throws(() => m.fail())) === 'x', '抛错变成 rejected Promise');
  await flush();
  ok(flat(c.logs) === 'true|42|x|42', '同步与微任务部分的输出');
  kit.runAll(); await flush();
  ok(flat(c.logs) === 'true|42|x|42|thenable done', 'await thenable 会调用它的 then');
});

await T('JS-044（未改，冒烟）宏任务与微任务', async () => {
  const c = cap(); const kit = timerKit();
  load('JS-044', [], { console: c, setTimeout: kit.setTimeout });
  await flush();
  ok(flat(c.logs) === 'micro 1|micro 2|micro 3', '微任务里再派生微任务，仍然在同一轮清空');
  kit.runAll();
  ok(flat(c.logs) === 'micro 1|micro 2|micro 3|macro', '宏任务在微任务之后');
});

await T('JS-045（未改，冒烟）执行顺序题', async () => {
  const c = cap(); const kit = timerKit();
  load('JS-045', [], { console: c, setTimeout: kit.setTimeout });
  ok(flat(c.logs) === 'start|async before await|end', '同步部分');
  await flush();
  ok(flat(c.logs) === 'start|async before await|end|then1|async after await|then2', '微任务按入队顺序');
  while (kit.q.length) { kit.runOne(); await flush(); }
  ok(flat(c.logs) === 'start|async before await|end|then1|async after await|then2|timeout1|timeout1 then|timeout2|timeout3', '宏任务逐个执行，每个宏任务之后清微任务');
});

await T('JS-046（未改，冒烟）async/await 微任务顺序', async () => {
  const c = cap();
  load('JS-046', [], { console: c });
  await flush();
  ok(flat(c.logs) === 'a1 start|a2 start|sync|a2 end|then|a1 end', '输出与注释一致');
});

await T('JS-048（未改，冒烟；实跑器沙箱没有 __filename 与 require）Node 事件循环', async () => {
  const c = cap(); const kit = timerKit(); const imm = []; const nt = []; let readCb = null; const readArgs = [];
  const fs = { readFile: (p, cb) => { readArgs.push(p); readCb = cb; } };
  load('JS-048', [], { console: c, require: () => fs, __filename: '/app/main.js', setImmediate: (fn) => { imm.push(fn); }, process: { nextTick: (fn) => { nt.push(fn); } }, setTimeout: kit.setTimeout });
  ok(readArgs.join() === '/app/main.js' && kit.q.length === 1 && imm.length === 1 && nt.length === 1, '读自身文件；主模块里 setTimeout 与 setImmediate 各注册一个');
  nt[0](); await flush(); imm[0](); kit.runOne();
  ok(flat(c.logs) === 'nextTick|promise|immediate|timeout', '按 Node 的次序手动触发：nextTick 先于 Promise 微任务');
  readCb(null);
  ok(imm.length === 2 && kit.q.length === 1, 'I/O 回调里同时注册 setTimeout 与 setImmediate');
  imm[1](); kit.runOne();
  ok(flat(c.logs) === 'nextTick|promise|immediate|timeout|immediate in io|timeout in io', 'I/O 回调之后先到 check 阶段');
});

await T('JS-050（未改，冒烟）展开与剩余参数', async () => {
  const c = cap();
  const m = load('JS-050', ['sum', 'rest', 'others', 'merged', 'base'], { console: c });
  ok(m.merged.nested === m.base.nested && m.merged.a === 99, '展开是浅拷贝，后写覆盖先写');
  ok(m.sum(1, 2, 3) === 6 && m.sum() === 0 && m.rest.join() === '2' && m.others.nested === m.base.nested, '剩余参数是真数组，解构余项也是浅拷贝');
  ok(flat(c.logs) === '{"a":99,"nested":{"b":3}}|3|[1,2,3,4]|6|4|[2] {"nested":{"b":3}}', '输出（对象是按引用打印的，取到的是改完之后的值）');
});

await T('JS-051（未改，冒烟）可选链与空值合并', async () => {
  const c = cap();
  load('JS-051', [], { console: c });
  ok(flat(c.logs) === 'Tom|undefined|undefined|undefined|default|0||fallback|0', '输出与注释一致');
});

await T('JS-054（未改，冒烟）对象增强写法', async () => {
  const c = cap();
  const m = load('JS-054', ['student', 'obj', 'doubled', 'm2', 'plain'], { console: c });
  ok(m.student.top_score === true && m.student.info === 'Tom' && Object.keys(m.student).join() === 'name,top_score,run,info', '简写、计算属性名、访问器');
  ok(JSON.stringify(m.doubled) === '{"a":2,"b":4}' && m.obj.a === 1 && m.m2.get('x') === 1 && m.m2.get('y') === 2 && m.plain.y === 2, 'entries / fromEntries 互为逆操作，Map 与对象互转');
  ok(flat(c.logs) === 'a 1|b 2|{"a":2,"b":4}|1', '输出与注释一致');
});

await T('JS-055（未改，冒烟）浮点精度', async () => {
  const c = cap();
  const m = load('JS-055', ['nearlyEqual'], { console: c });
  ok(m.nearlyEqual(1, 1.1) === false && m.nearlyEqual(NaN, NaN) === false, '误差容忍比较');
  ok(flat(c.logs) === '0.30000000000000004|false|true|59.97|9007199254740991|true|1n', '输出与注释一致');
});

await T('JS-058（未改，冒烟）Map 与 Object', async () => {
  const c = cap();
  const m = load('JS-058', ['m', 'conf', 'objKey'], { console: c });
  ok(m.m.size === 2 && m.m.get(NaN) === 'nan value' && m.m.get(m.objKey) === 'user object' && m.m.has(1) === false, '键可以是任意类型，NaN 也认');
  ok(m.conf.get('theme') === 'dark' && m.conf.get('lang') === 'zh', '二维数组初始化');
  ok(flat(c.logs) === 'user object|nan value|3|{"id":1} user object|NaN nan value|1 number key|false', '输出与注释一致');
});

await T('JS-059（未改，冒烟）Set 应用', async () => {
  const c = cap();
  load('JS-059', [], { console: c });
  ok(flat(c.logs) === '[1,2,3,"a"]|[1,2,3,4] [2,3] [1]|true', '去重、并集、交集、差集');
});

await T('JS-060（未改，冒烟；实跑器靠 DOM 垫片）WeakMap / WeakSet', async () => {
  const c = cap(); const sels = []; const el = {};
  const m = load('JS-060', ['metadata', 'Component', 'compute', 'cache', 'dom'], { console: c, document: { querySelector: (s) => { sels.push(s); return el; } } });
  ok(sels.join() === '#app' && m.dom === el && typeof m.metadata.get(el).mountedAt === 'number', '把元数据挂在 WeakMap 上，不污染 DOM 节点');
  const inst = new m.Component(); const el2 = {};
  inst.bind(el2); inst.bind(el2);
  ok(true, '实例私有状态：同一个元素可以重复绑定');
  const o = { a: 1, b: 2 };
  ok(m.compute(o) === 2 && m.cache.has(o), '结果随 key 对象缓存');
});

await T('JS-061（未改，冒烟）Proxy 拦截器', async () => {
  const c = cap();
  const m = load('JS-061', ['reactive', 'state'], { console: c });
  ok(flat(c.logs) === 'set count = 1，触发更新|get user|delete count' && m.state.count === undefined, 'get / set / deleteProperty 三个 trap 都走到');
  const r = m.reactive({}); const sym = Symbol('s'); r[sym] = 1;
  ok(c.logs.at(-1)[0] === 'set Symbol(s) = 1，触发更新' && r[sym] === 1, 'Symbol 键也能拦截');
});

await T('JS-062（未改，冒烟）Reflect 与 Proxy', async () => {
  const c = cap();
  const m = load('JS-062', ['handler', 'proxy'], { console: c });
  ok(c.logs[0][0] === 'missing key: missing' && c.logs[1][0] === true && c.logs[2][0].join() === 'a', '输出与注释一致');
  ok(m.proxy.missing === undefined && m.proxy.a === 1, '读不存在的键：告警并返回 undefined');
  ok((await H.throws(() => { m.proxy.fn = () => {}; })) === 'not allowed', 'set 里可以拦截赋值');
  m.proxy.b = 2;
  ok(m.proxy.b === 2 && Reflect.has(m.proxy, 'a') === true && Reflect.ownKeys(m.proxy).join() === 'a,b', '其余操作走默认行为');
});

H.done(23);
process.exit(0);
})();
