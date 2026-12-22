// g160 行为断言 A 段：JS-063 ~ JS-080（15 段）：5 张改动 + 10 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g160a.js
const H = require('../lib/hooks.js');
const { ok, near, T, load } = H;
const fs = require('fs'); const path = require('path');
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };
// 读某张卡的全部 javascript 围栏（拆成多块的卡用）
const cardDir = path.resolve(__dirname, '../../../../work/target/26-fe-interview/01-语言与基础');
const blocksOf = (id) => { const f = fs.readdirSync(cardDir).find((n) => n.startsWith(id + '-')); return [...fs.readFileSync(path.join(cardDir, f), 'utf8').matchAll(/```javascript\n([\s\S]*?)```/g)].map((x) => x[1]); };

(async () => {
await T('JS-063（未改，冒烟）defineProperty 与 Proxy', async () => {
  const c = cap();
  const m = load('JS-063', ['vue2like', 'vue3like', 'arrProxy'], { console: c });
  m.vue2like.count = 5; m.vue2like.newKey = 7;
  ok(flat(c.logs) === 'dep update|update newKey|remove count|arr set 5 9|dep update', 'defineProperty 只拦已知属性，新增拦不到');
  ok(m.vue2like.newKey === 7 && m.vue3like.newKey === 2 && Reflect.ownKeys(m.vue3like).join() === 'newKey' && m.arrProxy.length === 6, 'Proxy 新增、删除都能拦；数组按下标赋值后 length 自动更新');
});

await T('JS-064 ESM 语法（修前 utils.js 与 main.js 贴在同一个代码块里，Logger 重复声明，整块是语法错）', async () => {
  const m = load('JS-064', ['version', 'format', 'Logger'], {}, 'globalThis.__m64 = module.exports;');   // esbuild 的导出对象在追加 module.exports 之前先留一份
  const exp = globalThis.__m64; delete globalThis.__m64;
  ok(m.version === '1.0' && m.format('  a  ') === 'a' && typeof m.Logger === 'function' && exp.fmt === m.format && exp.default === m.Logger, '命名导出、默认导出、重命名导出');
  const blocks = blocksOf('JS-064');
  ok(blocks.length === 2 && blocks[0].startsWith('// utils.js') && blocks[1].startsWith('// main.js'), '按文件拆成两个代码块');
  ok(blocks[1].includes("import Logger from './utils.js';") && blocks[1].includes("import { version, fmt } from './utils.js';") && blocks[1].includes("import * as utils from './utils.js';") && blocks[1].includes("import './polyfill.js';"), '默认导入、命名导入、命名空间、副作用导入都在');
  ok(blocks[1].includes('const mod = await import('), '动态导入保留');
});

await T('JS-065 CJS 与 ESM（修前四个文件贴在一个代码块里，count 重复声明，整块是语法错）', async () => {
  const mod = { exports: {} };
  load('JS-065', [], { module: mod, process: { env: {} }, require: () => ({}) });
  const exp = mod.exports;
  const snapshot = exp.count;
  exp.inc(); exp.inc();
  ok(snapshot === 0 && exp.count === 0, 'CJS 导出的是值的拷贝：内部变了，外面拿到的还是 0');
  const blocks = blocksOf('JS-065');
  ok(blocks.length === 5 && blocks.map((b) => b.split('\n')[0]).join(';') === '// counter.cjs —— CommonJS;// main.cjs;// counter.mjs —— ESM;// main.mjs;// 条件加载差异', '按文件拆成五个代码块');
  ok(blocks[1].includes("console.log(count); // 0，值拷贝") && blocks[3].includes('console.log(count); // 1，live binding') && blocks[2].includes('export let count = 0;'), '两种模块的输出差异写在各自的入口文件里');
});

await T('JS-066 动态 import（修前 button 未声明，加载即崩；顶层 await 在普通脚本里也是语法错）', async () => {
  const h = {}; let matches = true; let imported = 0; const made = []; let fail = false; const c = cap();
  class Chart { constructor(container, data) { made.push([container, data]); } }
  const btn = mkTarget();
  const m = load('JS-066', ['routes', 'setupChartLoader', 'loadHoverEffect'], { console: c, window: { matchMedia: (q) => { h.q = q; return { matches }; } }, import: (p) => { imported++; h.path = p; return fail ? Promise.reject(new Error('offline')) : Promise.resolve({ default: Chart }); } });
  ok(m.routes[0].path === '/admin' && typeof m.routes[0].component === 'function' && imported === 0, '路由表里放的是返回 Promise 的加载函数，不会立刻加载');
  m.setupChartLoader(btn, 'ctn', { a: 1 });
  btn.handlers.click[0]();
  await flush();
  ok(imported === 1 && h.path === './lib/chart.js' && made.length === 1 && made[0][0] === 'ctn' && made[0][1].a === 1, '点击才加载，拿到默认导出后使用');
  fail = true;
  btn.handlers.click[0]();
  await flush();
  ok(btn.handlers.click.length === 1 && flat(c.logs) === 'chunk load failed, retry...', '加载失败走 catch，不抛未处理的拒绝');
  fail = false;
  const p = m.loadHoverEffect();
  ok(h.q === '(hover: hover)' && p instanceof Promise, '条件加载：条件成立才 import');
  matches = false;
  const before = imported;
  ok(m.loadHoverEffect() === undefined && imported === before, '条件不成立：不加载');
});

await T('JS-067（未改，冒烟）手写浅拷贝', async () => {
  const c = cap();
  const m = load('JS-067', ['shallowClone', 'src', 'copy', 'c1', 'c2', 'a1', 'a2'], { console: c });
  const nested = { a: 1 }; const arr = [1, nested];
  const ca = m.shallowClone(arr);
  ok(Array.isArray(ca) && ca !== arr && ca[1] === nested, '数组拷贝出来还是数组，嵌套的引用共享');
  const o = Object.create({ proto: 1 }); o.own = 2; Object.defineProperty(o, 'hidden', { value: 3, enumerable: false });
  const co = m.shallowClone(o);
  ok(!Array.isArray(co) && co.own === 2 && co.hidden === undefined && co.proto === undefined, '只拷自有可枚举属性');
  ok(m.shallowClone(null) === null && m.shallowClone(5) === 5 && m.shallowClone('s') === 's' && m.shallowClone(undefined) === undefined, '原始值与 null 原样返回');
  ok(flat(c.logs) === '1|[1,2,3]' && m.c1.list === m.src.list && m.c2.list === m.src.list && Array.isArray(m.a1) && Array.isArray(m.a2), '输出与注释一致；内置方案也都是浅拷贝');
});

await T('JS-068（未改，冒烟）手写深拷贝', async () => {
  const c = cap();
  const m = load('JS-068', ['deepClone', 'obj', 'copied'], { console: c });
  class Point { constructor(x) { this.x = x; } move() { return this.x + 1; } }
  const inner = { v: 1 };
  const sym = Symbol('s');
  const src = { d: new Date(1234567890), re: /ab+c/gi, m: new Map([['k', inner]]), s: new Set([inner]), f() { return 'fn'; }, arr: [1, [2]], p: new Point(1) };
  src[sym] = { y: 2 }; src.self = src;
  const d = m.deepClone(src);
  ok(d !== src && d.self === d && d.arr[1] !== src.arr[1] && d.arr[1][0] === 2, '循环引用与嵌套数组');
  ok(+d.d === +src.d && d.re.source === 'ab+c' && d.re.flags === 'gi', 'Date、RegExp 各自新建');
  ok(d.m !== src.m && d.m.get('k') !== inner && d.m.get('k').v === 1 && d.s !== src.s && [...d.s][0] !== inner, 'Map、Set 递归拷贝');
  ok(d.f === src.f && d.p instanceof Point && d.p !== src.p && d.p.move() === 2, '函数保留引用，实例保留原型');
  ok(d[sym] !== src[sym] && d[sym].y === 2, 'Symbol 键也拷');
  ok(flat(c.logs) === 'true|true', '输出与注释一致');
});

await T('JS-069（未改，冒烟；实跑器靠 window 垫片）手写防抖', async () => {
  const c = cap(); const timers = H.fakeTimers(); const h = {};
  const m = load('JS-069', ['debounce', 'search', 'onResize'], { console: c, setTimeout: timers.set, clearTimeout: timers.clear, window: { addEventListener: (ev, fn) => { h[ev] = fn; } } });
  m.search('j'); m.search('js'); m.search('javascript');
  await timers.tick(499);
  ok(c.logs.length === 0, '停止触发 500ms 之前不执行');
  await timers.tick(1);
  ok(flat(c.logs) === 'search: javascript', '只执行最后一次');
  m.onResize(); m.onResize(); m.onResize();
  ok(flat(c.logs) === 'search: javascript|resize' && timers.size() === 1, '立即执行版：第一次马上执行，之后的静默');
  await timers.tick(200);
  ok(c.logs.length === 2, '静默期结束不再补一次');
  m.onResize();
  ok(c.logs.length === 3 && h.resize === m.onResize, '过了等待期，下一次又立即执行');
  const got = []; let n = 0;
  const d = m.debounce(function (a, b) { n++; got.push([this.v, a, b]); }, 50);
  const ctx = { v: 7 };
  d.call(ctx, 1, 2); d.call(ctx, 3, 4); d.cancel();
  await timers.tick(500);
  ok(n === 0 && timers.size() === 0, 'cancel 之后不再执行，定时器清掉');
  d.call(ctx, 5, 6);
  await timers.tick(50);
  ok(n === 1 && got[0].join() === '7,5,6', 'this 与参数原样带过去');
});

await T('JS-070（未改，冒烟；实跑器靠 window 垫片）手写节流', async () => {
  const c = cap(); const timers = H.fakeTimers(); let clock = 1000; const h = {};
  const m = load('JS-070', ['throttle'], { console: c, Date: { now: () => clock }, setTimeout: timers.set, clearTimeout: timers.clear, window: { addEventListener: (ev, fn) => { h[ev] = fn; }, scrollY: 42 } });
  const got = [];
  const t = m.throttle(function (...a) { got.push([this.k, ...a]); }, 300);
  const ctx = { k: 'ctx' };
  t.call(ctx, 'a');
  ok(got.length === 1 && got[0].join() === 'ctx,a', '首次立即执行');
  clock += 100; t.call(ctx, 'b'); t.call(ctx, 'c');
  ok(got.length === 1 && timers.size() === 1 && timers.at(1) === 200, '间隔内的调用不执行，只排一个尾沿（剩下的 200ms 之后）');
  clock += 300;
  await timers.tick(300);
  ok(got.length === 2 && got[1].join() === 'ctx,b' && timers.size() === 0, '停止触发后在间隔点补一次（用的是被压下的第一次调用的参数）');
  clock += 500; t.call(ctx, 'd');
  ok(got.length === 3 && got[2].join() === 'ctx,d' && timers.size() === 0, '过了间隔：立即执行，不排尾沿');
  h.scroll(); h.scroll();
  ok(c.logs.length === 1 && c.logs[0].join(' ') === 'scroll pos: 42' && timers.size() === 1, '滚动监听：窗口滚动位置在触发时读取');
});

await T('JS-071（未改，冒烟）手写柯里化', async () => {
  const c = cap();
  const m = load('JS-071', ['curry', 'curriedAdd', 'add', 'log', 'apiError'], { console: c });
  ok(m.curriedAdd(1)(2)(3) === 6 && m.curriedAdd(1, 2)(3) === 6 && m.curriedAdd(1)(2, 3) === 6 && m.curriedAdd(1, 2, 3) === 6, '任意组合，攒够才执行');
  ok(m.log('INFO')('db')('x') === '[INFO][db] x' && m.apiError('timeout') === '[ERROR][api] timeout', '参数复用');
  const two = m.curry((a, b) => [a, b]);
  ok(JSON.stringify(two(1)(2)) === '[1,2]' && m.add.length === 3, '按 fn.length 判断');
  ok(flat(c.logs) === '6|6|6|3 1', '输出与注释一致');
});

await T('JS-072（未改，冒烟）手写 instanceof', async () => {
  const c = cap();
  const m = load('JS-072', ['myInstanceof', 'Animal', 'Dog', 'd'], { console: c });
  ok(m.myInstanceof(m.d, m.Dog) && m.myInstanceof(m.d, m.Animal) && !m.myInstanceof(m.d, Array) && m.myInstanceof(m.d, Object), '沿原型链逐级查找');
  ok(!m.myInstanceof('str', String) && m.myInstanceof(new String('s'), String) && m.myInstanceof(() => {}, Function) && m.myInstanceof(null, Object) === false && m.myInstanceof(1, Number) === false, '基本类型与 null 直接 false，函数与包装对象按原型链判');
  ok(flat(c.logs) === 'true|true|false|false|true', '输出与注释一致');
});

await T('JS-075 严格模式（修前 function dup(a, a) {} 写成了真代码，整块是语法错；x = 1 也会让脚本在第一行中断）', async () => {
  const c = cap();
  load('JS-075', [], { console: c });
  ok(flat(c.logs) === 'ReferenceError|undefined|TypeError', '未声明赋值、独立调用的 this、冻结对象赋值');
  const src = H.block('JS-075').code;
  ok(src.includes('// function dup(a, a) {}') && src.includes('// with (obj) {}'), '语法错只能注释示意');
});

await T('JS-076（未改，冒烟）迭代器协议', async () => {
  const c = cap();
  const m = load('JS-076', ['range', 'x1', 'x2'], { console: c });
  ok(flat(c.logs) === '1|2|3|[1,2,3]|0|1|a|b' && m.x1 === 1 && m.x2 === 2, 'for...of、展开、解构都消费迭代器');
  const it = m.range[Symbol.iterator]();
  const v1 = it.next().value; const v2 = it.next().value; const v3 = it.next().value;
  const last = it.next();
  ok(v1 === 1 && v2 === 2 && v3 === 3 && last.value === undefined && last.done === true, 'next() 返回 { value, done }');
  ok((await H.throws(() => [...{ a: 1 }])).includes('not iterable'), '普通对象不可迭代');
});

await T('JS-077 正则（修前注释写 exec 捕获到 2024 01 15，实际是 2024 02 20：上一行的 test() 已经把 lastIndex 推到了 10）', async () => {
  const c = cap();
  load('JS-077', [], { console: c });
  ok(flat(c.logs) === 'true|2024 02 20|["1","22","333"]|<div>1</div>|<div>|true|trim|getUserInfo', '输出：全局正则的 exec 接着 test 留下的 lastIndex 往后找');
  ok(H.block('JS-077').code.includes('lastIndex 推到了 10'), '注释改成与实际输出一致');
});

await T('JS-078（未改，冒烟）错误处理体系', async () => {
  const c = cap();
  const m = load('JS-078', ['parseJSON', 'finallyReturn'], { console: c });
  let err = null;
  try { m.parseJSON('{bad'); } catch (e) { err = e; }
  ok(err instanceof Error && err.cause instanceof SyntaxError && err.message.startsWith('invalid json: '), '包装错误时保留 cause');
  ok(JSON.stringify(m.parseJSON('{"a":1}')) === '{"a":1}' && m.finallyReturn() === 'finally', '正常解析；finally 的 return 覆盖 try 的');
  ok(flat(c.logs) === 'true true|cleanup always runs|finally', '输出与注释一致');
});

await T('JS-080（未改，冒烟；实跑器靠 DOM 垫片）rAF 动画', async () => {
  const c = cap(); const q = [];
  const m = load('JS-080', ['animate'], { console: c, setTimeout: () => {}, document: { querySelector: () => ({ style: {} }) }, requestAnimationFrame: (fn) => { q.push(fn); return q.length; } });
  const step = (t) => { const fns = q.splice(0); fns.forEach((f) => f(t)); };
  ok(q.length === 2, 'animate 起一帧；示例里另排了一帧');
  q.length = 0;
  const ups = [];
  m.animate(1000, (v) => ups.push(v));
  step(500);
  ok(ups.length === 1 && ups[0] === 0 && q.length === 1, '第一帧：进度 0，继续排下一帧');
  step(1000);
  ok(ups.length === 2 && near(ups[1], 0.875), '时间过去一半：easeOutCubic 走到 0.875');
  step(1500);
  ok(ups.length === 3 && ups[2] === 1 && q.length === 0, '到时：进度 1，停止排帧');
  step(5000);
  ok(ups.length === 3, '结束后不再回调');
});

H.done(15);
process.exit(0);
})();
