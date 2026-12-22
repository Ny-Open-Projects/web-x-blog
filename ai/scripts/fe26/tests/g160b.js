// g160 行为断言 B 段：JS-081 ~ JS-104（14 段）：4 张改动 + 10 张未改的冒烟（JS-093 单独放在 g160d.js：它的修前版本会吃光微任务，混在一起会让整段的基线对比跑不完）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g160b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && x.name === 'AggregateError' ? 'AggregateError' : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：按注册顺序排队；runWhere 按条件挑出来跑，runAll 跑完当前队列
const timerKit = () => {
  const q = [];
  const add = (fn, ms = 0, ...extra) => { q.push({ fn, ms, extra }); return q.length; };
  const run = (list) => { for (const t of list) { q.splice(q.indexOf(t), 1); t.fn(...t.extra); } return list.length; };
  return { q, setTimeout: add, runWhere: (pred) => run(q.filter(pred)), runAll: () => run(q.slice()), at: (ms) => q.filter((t) => t.ms === ms).length };
};
const guard = (p, ms = 300) => Promise.race([p, new Promise((r) => realSetTimeout(() => r('__HANG__'), ms))]);

(async () => {
await T('JS-081（未改，冒烟）手写 allSettled 与 any', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-081', ['allSettled', 'any'], { console: c, setTimeout: kit.setTimeout });
  kit.runAll(); await flush();
  ok(flat(c.logs) === '[{"status":"fulfilled","value":1},{"status":"rejected","reason":{}}]|first ok', '输出与注释一致（Error 序列化成空对象）');
  const slow = new Promise((r) => { kit.setTimeout(() => r('slow'), 30); });
  const all0 = m.allSettled([slow, Promise.resolve('b'), 'a']);
  await flush(); kit.runAll();
  const r = await all0;
  ok(r.map((x) => x.status + ':' + x.value).join() === 'fulfilled:slow,fulfilled:b,fulfilled:a', 'allSettled 永远 resolve，结果按传入顺序，普通值也兜住');
  const e1 = new Error('late'); const e2 = new Error('early');
  const late = new Promise((_, rej) => { kit.setTimeout(() => rej(e1), 30); });
  let agg = null;
  m.any([late, Promise.reject(e2)]).catch((e) => { agg = e; });
  await flush(); kit.runAll(); await flush();
  ok(agg instanceof AggregateError && agg.errors.length === 2 && agg.errors[0] === e1 && agg.errors[1] === e2, 'any 全部失败：错误按原顺序收进 AggregateError');
  ok((await m.any([Promise.reject(new Error('x')), 'ok'])) === 'ok', 'any：先失败后成功，仍然取成功的那个');
  let empty = null;
  m.any([]).catch((e) => { empty = e; });
  ok((await m.allSettled([])).length === 0 && empty instanceof AggregateError && empty.errors.length === 0, '空数组：allSettled 给空结果，any 拒绝');
});

await T('JS-082 超时 race（修前注释写输出 timeout: 500ms…，实际传的 label 是 query）', async () => {
  const c = cap(); const kit = timerKit(); const cleared = [];
  const m = load('JS-082', ['race', 'withTimeout'], { console: c, setTimeout: kit.setTimeout, clearTimeout: (id) => { cleared.push(id); }, fetch: () => new Promise(() => {}) });
  kit.runWhere((t) => t.ms === 500); await flush();
  ok(flat(c.logs) === 'query: 500ms 内未完成', '输出带着调用时传的 label');
  ok(H.block('JS-082').code.includes('// query: 500ms 内未完成'), '注释与实际输出一致');
  ok((await m.race([new Promise(() => {}), Promise.resolve('fast')])) === 'fast', 'race 先到先得');
  const before = cleared.length;
  ok((await m.withTimeout(Promise.resolve('v'), 100)) === 'v' && cleared.length === before + 1, '没超时：业务 promise 的结果，定时器照样清掉');
  let err = null;
  const p = m.withTimeout(new Promise(() => {}), 50, 'q');
  p.catch((e) => { err = e; });
  await flush();
  ok(err === null, '到时间之前不落定');
  kit.runWhere((t) => t.ms === 50); await flush();
  ok(err && err.message === 'q: 50ms 内未完成' && cleared.length === before + 2, '超时：按 label 拒绝，定时器清掉');
});

await T('JS-083（未改，冒烟）Promise.retry 指数退避', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-083', ['retry'], { console: c, setTimeout: kit.setTimeout, Math: Object.assign(Object.create(Math), { random: () => 0.5 }) });
  await flush();
  ok(kit.q.length === 1 && kit.q[0].ms === 150, '第一次失败：100ms × 2^0 + 50ms 抖动');
  kit.runAll(); await flush();
  ok(kit.q.length === 1 && kit.q[0].ms === 250, '第二次失败：200ms × 2^1 + 50ms 抖动');
  kit.runAll(); await flush();
  ok(flat(c.logs) === '第 1 次失败，150ms 后重试|第 2 次失败，250ms 后重试|ok after retry', '输出与注释一致（抖动固定为 50）');
  let calls = 0;
  const failing = m.retry(() => { calls++; return Promise.reject(new Error('always')); }, { retries: 3, base: 100, factor: 10, maxDelay: 500 });
  let err = null;
  failing.catch((e) => { err = e; });
  await flush(); kit.runAll(); await flush(); kit.runAll(); await flush(); kit.runAll(); await flush();
  ok(calls === 4 && err && err.message === 'always', '重试次数耗尽：一共调用 1 + 3 次，抛最后一次的错误');
  const delays = c.logs.slice(3).map((l) => l[0].match(/，(\d+)ms/)[1]).join();
  ok(delays === '150,550,550', '延迟按指数增长，到 maxDelay 封顶');
  let once = 0;
  ok((await m.retry(() => { once++; return Promise.resolve('first'); })) === 'first' && once === 1, '第一次就成功：不重试');
  let sync = 0;
  const sp = m.retry(() => { sync++; if (sync < 2) throw new Error('sync'); return 'after'; }, { retries: 2, base: 10 });
  await flush(); kit.runAll();
  ok((await sp) === 'after' && sync === 2, '任务同步抛错：同样进入重试');
});

await T('JS-086（未改，冒烟）LRU 两种实现', async () => {
  const c = cap();
  const m = load('JS-086', ['LRUCacheMap', 'LRUCacheList'], { console: c });
  for (const [name, Cls] of [['Map', m.LRUCacheMap], ['List', m.LRUCacheList]]) {
    const cache = new Cls(2);
    cache.put(1, 'a'); cache.put(2, 'b');
    ok(cache.get(1) === 'a' && cache.get(9) === -1, `${name} 版：命中返回值，未命中 -1`);
    cache.put(3, 'c');
    ok(cache.get(2) === -1 && cache.get(1) === 'a' && cache.get(3) === 'c', `${name} 版：get 过的 1 留下，最久没用的 2 被淘汰`);
    cache.put(1, 'a2'); cache.put(4, 'd');
    ok(cache.get(1) === 'a2' && cache.get(3) === -1 && cache.get(4) === 'd', `${name} 版：更新已有键算一次使用，也会挪到最新`);
  }
  const one = new m.LRUCacheList(1);
  one.put('x', 1); one.put('y', 2);
  ok(one.get('x') === -1 && one.get('y') === 2, '容量 1：只留最后一个');
  ok(flat(c.logs) === 'a|-1 c', '输出与注释一致');
});

await T('JS-089（未改，冒烟）值穿透与错误冒泡', async () => {
  const c = cap();
  load('JS-089', [], { console: c });
  await flush();
  ok(flat(c.logs) === '拿到 1|ab|捕获 boom|恢复后 100|尾部兜底 late', '输出与注释一致（两条链各自按微任务次序推进）');
});

await T('JS-090 并发限制器（修前任务同步抛错时槽位不释放：抛过的任务占着名额，后面的任务永远排队）', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-090', ['pLimit'], { console: c, setTimeout: kit.setTimeout });
  ok(kit.q.length === 2, '示例先起两个任务');
  while (kit.q.length) { kit.runAll(); await flush(); }
  ok(flat(c.logs) === 'done 1|done 2|done 3|done 4|done 5|all [1,2,3,4,5]', '输出与注释一致');
  let running = 0; let peak = 0;
  const limit = m.pLimit(2);
  const task = (id) => () => new Promise((r) => { running++; peak = Math.max(peak, running); kit.setTimeout(() => { running--; r(id); }, 10); });
  const ps = [1, 2, 3, 4, 5].map((i) => limit(task(i)));
  ok(running === 2 && kit.q.length === 2, '同时最多跑 2 个');
  for (let i = 0; i < 4; i++) { kit.runAll(); await flush(); }
  ok((await Promise.all(ps)).join() === '1,2,3,4,5' && peak === 2 && running === 0, '结算一个补一个，峰值不超过上限，结果按顺序');
  const one = m.pLimit(1);
  const boom = () => { throw new Error('sync boom'); };
  const r1 = one(boom).catch((e) => e.message);
  const r2 = guard(one(() => Promise.resolve('after boom')));
  await flush();
  ok((await r1) === 'sync boom' && (await r2) === 'after boom', '任务同步抛错：自己也拒绝，槽位照常释放，后面的任务接着跑');
  const a1 = await guard(one(() => 42)); const a2 = a1 === 42 ? await guard(one(() => 'next')) : '__HANG__';   // guard：修前版本槽位泄漏时这里会永远排队
  ok(a1 === 42 && a2 === 'next', '任务返回普通值：也正常结算');
  ok((await H.throws(() => m.pLimit(0))).includes('正整数') && (await H.throws(() => m.pLimit(1.5))).includes('正整数'), '并发上限必须是正整数');
});

await T('JS-095（未改，冒烟）异步迭代器', async () => {
  const c = cap(); const timers = H.fakeTimers();
  const m = load('JS-095', ['numberStream', 'pagedFetch'], { console: c, setTimeout: timers.set });
  const arrived = () => c.logs.filter((l) => String(l[0]).startsWith('到达')).map((l) => l.join(' ')).join('|');
  await timers.tick(50);
  ok(arrived() === '到达 1' && c.logs.some((l) => l.join(' ') === '1 false') && c.logs[0][0].join() === '1,2,3', '50ms 时第一条到；分页那条不等定时器，最先输出');
  await timers.tick(500);
  ok(arrived() === '到达 1|到达 2|到达 3', '数据逐条到达，逐条输出');
  const it = m.numberStream(3);
  const first = it.next();
  const second = it.next();
  await timers.tick(50);
  ok((await first).value === 1 && (await first).done === false, 'next() 返回 Promise');
  await timers.tick(50);
  ok((await second).value === 2 && (await second).done === false, '排队中的下一个请求接着取到下一条');
  const closed = it.return('early');
  await timers.tick(50);
  ok((await closed).value === 'early' && (await closed).done === true && (await it.next()).done === true, '中途 return：迭代器关闭，之后再 next 都是 done');
  const pages = []; for await (const x of m.pagedFetch('/api/list')) pages.push(x);
  ok(pages.join() === '1,2,3', '分页拉取：一直取到没有下一页');
});

await T('JS-096（未改，冒烟）属性描述符', async () => {
  const c = cap();
  const m = load('JS-096', ['obj'], { console: c });
  const d = Object.getOwnPropertyDescriptor(m.obj, 'value');
  ok(d.value === 1 && d.writable === false && d.enumerable === false && d.configurable === false && !Object.keys(m.obj).includes('value'), '数据描述符：不可写、不可枚举、不可配置');
  m.obj.access = 3; m.obj.access = -5;
  ok(m.obj.access === 0 && m.obj._v === 0 && Reflect.ownKeys(m.obj).join() === 'value,access,_v', '访问器：setter 里做了校验');
  ok(c.logs.length === 4 && c.logs[2][0] === true && c.logs[3][0].get && c.logs[3][0].set && c.logs[3][0].enumerable === true, '输出与注释一致：描述符里只有 get/set，没有 value/writable');
  ok((await H.throws(() => Object.defineProperty({}, 'x', { get() {}, value: 1 }))).includes('Invalid property descriptor'), 'get/set 与 value 混用：TypeError');
});

await T('JS-097（未改，冒烟）defineProperty 与 Proxy 拦截差', async () => {
  const c = cap();
  const m = load('JS-097', ['legacy', 'modern', 'arrProxy'], { console: c });
  ok(flat(c.logs) === 'set a 2|3|set b 1|delete a|idx 0 x' && m.legacy.b === 3, 'defineProperty 拦不到新增属性；Proxy 新增、删除都能拦');
  const v = m.modern.a;
  ok(v === undefined && c.logs.at(-1).join(' ') === 'get a', '删除后再读：走 get trap');
  m.arrProxy[1] = 'y';
  ok(m.arrProxy.length === 2 && c.logs.at(-1).join(' ') === 'idx 1 y', '数组按下标赋值可拦截');
});

await T('JS-099（未改，冒烟）Proxy 配 Reflect', async () => {
  const c = cap();
  const m = load('JS-099', ['parent', 'child', 'broken', 'fixed', 'c1', 'c2'], { console: c });
  ok(flat(c.logs) === 'parent 默认值|child 的值|parent 默认值|ok' && m.c1.name === 'parent 默认值' && m.c2.name === 'ok', 'receiver 透传与否决定 getter 里的 this');
  ok(Reflect.get(m.parent, 'name', m.child) === 'child 的值' && m.child.name === 'child 的值', 'Reflect.get 第三个参数就是 receiver');
});

await T('JS-101（未改，冒烟）对象遍历方式', async () => {
  const c = cap();
  load('JS-101', [], { console: c });
  ok(flat(c.logs) === 'for-in: a|for-in: b|for-in: inherited|["a","b"]|[["a",1],["b",2]]|["a","b","hidden"]|[null]|["a","b","hidden",null]|a = 1|b = 2|true', '输出与注释一致（symbol 键被 JSON 序列化成 null）');
});

await T('JS-102 不可变性（修前 deepFreeze 用 isFrozen 当递归闸门：示例里的根对象已经浅冻结，函数直接返回，嵌套对象根本没冻；验证又只靠 try/catch，非严格模式下赋值静默失败，什么都看不到）', async () => {
  const c = cap();
  const m = load('JS-102', ['deepFreeze', 'state', 'v1', 'v2', 'nextList'], { console: c });
  ok(Object.isFrozen(m.state) && Object.isFrozen(m.state.user) && m.state.user.name === 'b', 'deepFreeze 之后嵌套对象也冻结，改名没有生效');
  ok(flat(c.logs) === 'b|true b|3 4|true|[1,2,3] [1,99,3]', '输出：现在不靠异常也能看到冻结生效');
  ok(m.v1.meta === m.v2.meta && m.v1.list.length === 3 && JSON.stringify(m.nextList) === '[1,99,3]' && m.v1.list.join() === '1,2,3', '结构共享与不可变更新');
  const deep = m.deepFreeze({ a: { b: [1, { c: 2 }] } });
  ok(Object.isFrozen(deep.a) && Object.isFrozen(deep.a.b) && Object.isFrozen(deep.a.b[1]) && m.deepFreeze(deep) === deep, '数组与更深层的对象一并冻结，重复冻结安全');
});

await T('JS-103 纯函数（修前 todayISO 的默认参数写成 now = new Date：Date 当普通函数调用返回的是字符串，一调就崩）', async () => {
  const c = cap();
  const m = load('JS-103', ['calculateDiscount', 'applyDiscount', 'badSort', 'goodSort', 'rollDice', 'todayISO'], { console: c });
  ok(m.todayISO(() => new Date('2026-01-02T03:04:05Z')) === '2026-01-02' && /^\d{4}-\d{2}-\d{2}$/.test(m.todayISO()), '时钟注入：传什么时间就格式化什么时间');
  ok(m.rollDice(() => 0.99) === 6 && m.rollDice(() => 0) === 1, '随机源注入：结果可预测');
  const cart = { price: 100, user: { vip: true } };
  ok(m.calculateDiscount(100, { vip: true }) === 80 && m.applyDiscount(cart).price === 80 && cart.price === 100, '纯计算不改入参');
  const arr = [3, 1, 2];
  m.badSort(arr.slice()); const sorted = m.goodSort(arr);
  ok(arr.join() === '3,1,2' && sorted.join() === '1,2,3' && sorted !== arr, '不要原地改：拷贝后再排');
  ok(flat(c.logs) === '6', '输出与注释一致');
});

await T('JS-104 函数组合（修前 pipeAsync(...) 返回的是函数，后面直接接 .then：一跑就崩，异步管道的示例没有输出）', async () => {
  const c = cap();
  const m = load('JS-104', ['compose', 'pipe', 'pipeN', 'pipeAsync', 'normalize'], { console: c });
  await flush();
  ok(flat(c.logs) === '<p>hello world</p>|<p>hi</p>|16|TOM', '输出与注释一致');
  ok(m.pipe((x) => x + 1, (x) => x * 2)(3) === 8 && m.compose((x) => x + 1, (x) => x * 2)(3) === 7, 'pipe 从左到右，compose 从右到左');
  ok(m.pipe()(5) === 5 && m.compose()(5) === 5, '空管道原样返回');
  const seen = [];
  const out = await m.pipeAsync((x) => { seen.push(x); return Promise.resolve(x.length); }, (n) => { seen.push(n); return n * 2; })('abcd');
  ok(out === 8 && seen.join() === 'abcd,4', '异步管道：初始值传给第一环，返回 Promise 的环节会被展开');
});

H.done(14);
process.exit(0);
})();
