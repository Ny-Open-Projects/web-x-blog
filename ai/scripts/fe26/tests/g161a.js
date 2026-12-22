// g161 行为断言 A 段：JS-130 ~ JS-165（15 段）：6 张改动 + 9 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g161a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };
const timerKit = () => {
  const q = [];
  const add = (fn, ms = 0, ...extra) => { q.push({ fn, ms, extra }); return q.length; };
  const run = (list) => { for (const t of list) { q.splice(q.indexOf(t), 1); t.fn(...t.extra); } return list.length; };
  return { q, setTimeout: add, runWhere: (pred) => run(q.filter(pred)), runAll: () => run(q.slice()) };
};

(async () => {
await T('JS-130（未改；顶层调用了动态 import，实跑器离线跑不了）顶层 await', async () => {
  const c = cap(); let imported = 0;
  const m = load('JS-130', ['boot'], { console: c, import: () => { imported++; return Promise.resolve({ config: {} }); } });
  await flush();
  ok(imported === 1 && flat(c.logs) === '模块图就绪 ["config"]', '动态 import 等模块求值完才拿到命名空间');
  await m.boot();
  ok(imported === 2, 'boot 可以重复调用');
  const src = H.block('JS-130').code;
  ok(src.includes('export const configPromise') && src.includes('// const data = await fetch'), '解法与限制都以注释示意');
});

await T('JS-131（未改；import.meta 在离线沙箱里是空的，实跑器报 Invalid URL）import.meta', async () => {
  const src = H.block('JS-131').code;
  ok(src.includes('new URL(\'.\', import.meta.url)') && src.includes('new URL(\'./data.json\', import.meta.url)'), '由 url 推导资源路径');
  ok(src.includes('import.meta.dirname') && src.includes('import.meta.filename') && src.includes('import.meta.resolve') && src.includes('import.meta.env.MODE'), 'Node 专属与打包器注入各一项');
});

await T('JS-132 模块联邦加载器（修前顶层对着一个虚构地址发起加载，容器没注册，整段以未处理的拒绝收场）', async () => {
  const c = cap(); const appended = []; let created = 0;
  const mkScript = () => ({ src: '', onload: null, onerror: null });
  const document = { querySelector: () => null, createElement: () => { created++; return mkScript(); }, head: { appendChild: (s) => { appended.push(s); } } };
  const window = {};
  const fired = new Set();
  const firePending = () => { for (const s of appended) if (!fired.has(s)) { fired.add(s); if (s.onload) s.onload(); } };   // 把还没触发 onload 的 script 元素都触发一遍（修前版本顶层多插了一个）
  const m = load('JS-132', ['loadScript', 'loadRemoteModule'], { console: c, document, window });
  ok(created === 0 && appended.length === 0, '加载时不发起任何请求（用法留在注释里）');
  const p1 = m.loadRemoteModule('https://remote.app/remoteEntry.js', './ProductList');
  ok(appended.length === 1, '先拉远程入口脚本');
  firePending();
  ok((await H.throws(() => p1)) === '容器未注册', '脚本执行完没注册容器：报错');
  window.__remoteContainer__ = { get: async (name) => { c.logs.push(['get', name]); return () => ({ default: (el) => `render:${el}` }); } };
  const p3 = m.loadRemoteModule('https://remote.app/remoteEntry.js', './ProductList');
  firePending();
  const mod = await p3;
  ok(appended.length === 2 && mod.default('#app') === 'render:#app' && c.logs.some((l) => l[0] === 'get' && l[1] === './ProductList'), '按名取模块工厂，再执行得到命名空间');
  document.querySelector = () => ({});
  await m.loadRemoteModule('https://remote.app/remoteEntry.js', './X');
  ok(appended.length === 2, '脚本已经在页面上：不重复插入');
  document.querySelector = () => null;
  const p2 = m.loadScript('https://x/missing.js');
  appended.at(-1).onerror();   // 刚插进去的那个 script 元素加载失败
  ok((await H.throws(() => p2)).includes('远程入口加载失败'), '入口脚本加载失败：拒绝');
});

await T('JS-133（未改，冒烟）monorepo 模块解析', async () => {
  const c = cap();
  load('JS-133', [], { console: c });
  ok(flat(c.logs) === 'monorepo 解析规则见上方注释', '整段是注释说明，只留一行输出');
  ok(H.block('JS-133').code.includes('ERR_PACKAGE_PATH_NOT_EXPORTED') && H.block('JS-133').code.includes('preserveSymlinks'), '白名单拒绝与符号链接两个坑都有');
});

await T('JS-134 简版模块加载器（修前循环依赖拿到的「半成品」永远是空对象：工厂返回的是新对象，原 exports 从未被填满，「延迟访问」的建议落空）', async () => {
  const c = cap();
  const m = load('JS-134', ['loader'], { console: c });
  ok(m.loader.require('app').run() === 4 && m.loader.require('math') === m.loader.require('math'), '依赖先执行，模块是单例');
  m.loader.require('x');
  ok(m.loader.require('x').useY() === 'Y', '卡内示例：x 依赖 y、y 依赖 x，延迟访问能拿到值');
  m.loader.define('p', ['q'], (q) => ({ name: 'P', useQ: () => q.name }));
  m.loader.define('q', ['p'], (p) => ({ name: 'Q', useP: () => p.name }));   // p 循环回来时只是半成品 {}
  ok(m.loader.require('p').useQ() === 'Q' && m.loader.require('q').useP() === 'P', '先被拿走的 exports 对象随后被填满：循环依赖下双方延迟访问都成立');
  m.loader.define('fnmod', [], () => () => 'callable');
  ok(m.loader.require('fnmod')() === 'callable', '工厂返回函数：exports 换成这个函数');
  ok((await H.throws(() => m.loader.require('nope'))) === '模块未注册: nope', '没注册的模块报错');
  ok(flat(c.logs) === '4|true', '输出与注释一致');
});

await T('JS-137 手写 new 与 Object.create（修前 myCreate(null) 直接抛 TypeError：Object.create(null) 是合法用法；就算放行，F.prototype = null 时 new 会退回 Object.prototype）', async () => {
  const c = cap();
  const m = load('JS-137', ['myNew', 'myCreate'], { console: c });
  const bare = m.myCreate(null);
  ok(Object.getPrototypeOf(bare) === null && bare.isPrototypeOf === undefined && bare.toString === undefined, '原型可以是 null：得到无原型对象');
  ok((await H.throws(() => m.myCreate(42))).includes('only be an Object or null') && (await H.throws(() => m.myCreate('x'))).includes('only be an Object'), '原始值做原型：TypeError');
  const withProps = m.myCreate(null, { a: { value: 1, enumerable: true }, b: { get: () => 2 } });
  ok(withProps.a === 1 && withProps.b === 2 && Object.keys(withProps).join() === 'a', '第二个参数按属性描述符定义');
  function Fn() {}
  ok(Object.getPrototypeOf(m.myCreate(Fn)) === Fn && Object.getPrototypeOf(m.myNew(Fn)) === Fn.prototype, '原型链正确');
  function RetFn() { return () => 1; }
  ok(m.myNew(RetFn)() === 1, '构造函数返回函数也算引用类型');
  ok(flat(c.logs) === 'tom|{"overridden":true}|true|true|hi tom|true|["name"]', '输出与注释一致');
});

await T('JS-138 手写 call/apply/bind（修前「完整版」的 apply 用展开运算符传参，类数组不是可迭代对象，一传就抛 TypeError）', async () => {
  const c = cap();
  load('JS-138', [], { console: c });
  try {
    const fn = function (a, b, c2) { return [this && this.tag, a, b, c2]; };
    ok(fn.myCall({ tag: 'x' }, 1, 2, 3).join() === 'x,1,2,3', 'myCall：this 与参数');
    const ctx = { tag: 'y' };
    fn.myCall(ctx);
    ok(Object.keys(ctx).join() === 'tag' && Object.getOwnPropertySymbols(ctx).length === 0, '临时键不可枚举，调用后删掉');
    function whatIsThis() { return this === globalThis; }
    ok(whatIsThis.myCall(null) === true && whatIsThis.myCall(undefined) === true, 'null / undefined 指向全局');
    function boxed() { return typeof this; }
    ok(boxed.myCall(5) === 'object', '原始值被包装成对象');
    ok(fn.myApply({ tag: 'z' }, { length: 2, 0: 'a', 1: 'b' }).join() === 'z,a,b,' && fn.myApply({ tag: 'z' }, [1, 2]).join() === 'z,1,2,' && fn.myApply({ tag: 'z' }, null).join() === 'z,,,', 'myApply：数组、类数组、空值');
    function Point(x, y) { this.x = x; this.y = y; }
    const P1 = Point.myBind(null, 1);
    const pt = new P1(2);
    ok(pt instanceof Point && pt.x === 1 && pt.y === 2 && Object.getPrototypeOf(P1.prototype) === Point.prototype, 'bind 预设参数；new 出来的实例 instanceof 原函数');
    const obj2 = { tag: 'self' };
    function show() { return this && this.tag; }
    const boundShow = show.myBind({ tag: 'bound' });
    ok(boundShow.call(obj2) === 'bound' && boundShow() === 'bound', '普通调用用绑定的 ctx，call 覆盖不了');
    const arrow = (a) => a + 1;
    const boundArrow = arrow.myBind({ tag: 'irrelevant' });
    ok(boundArrow(1) === 2 && Object.getPrototypeOf(boundArrow.prototype) === Object.prototype, '箭头函数没有 prototype：照样能 bind，不去接原型');
  } finally {
    for (const k of ['myCall', 'myApply', 'myBind']) delete Function.prototype[k];
  }
  ok(flat(c.logs) === 'A: hi yo|B: a b|undefined: x y|true', '输出与注释一致');
});

await T('JS-142（未改，冒烟）循环输出题', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-142', ['createCounter', 'c'], { console: c, setTimeout: kit.setTimeout });
  kit.runAll();
  ok(flat(c.logs) === '15|A 3|A 3|A 3|B 0|B 1|B 2|C 0|C 1|C 2', '输出与注释一致');
  const k = m.createCounter();
  ok(k.inc() === 1 && k.inc() === 2 && k.dec() === 1 && k.get() === 1 && Object.keys(k).length === 3, '闭包计数器：外部只能通过方法读写');
});

await T('JS-144（未改，冒烟）变量提升', async () => {
  const c = cap();
  load('JS-144', [], { console: c });
  ok(flat(c.logs) === 'undefined|function|undefined|function|declared|expression|function', '输出与注释一致');
});

await T('JS-145（未改，冒烟）严格模式下的 this', async () => {
  const c = cap();
  const m = load('JS-145', ['sloppy', 'strict', 'Box'], { console: c });
  ok(c.logs[0][0] === 'sloppy' && c.logs[0][1] === globalThis && c.logs[1][1] === undefined && c.logs[2][1] === globalThis && c.logs[3][1] === null && c.logs[4][1] === 42, '输出与注释一致');
  m.sloppy.call(5);
  ok(String(c.logs[5][0]).includes('class 方法提取调用报错：') && c.logs.at(-1)[1] instanceof Number, 'class 方法独立调用报错；非严格下原始值被装箱');
});

await T('JS-146（未改，冒烟）作用域 + 提升 + 闭包', async () => {
  const c = cap();
  const m = load('JS-146', ['outer', 'a', 'b'], { console: c });
  ok(flat(c.logs) === '1 undefined|2 block|1 undefined|2 block|3 1 block|3 2 block|3 1 block', '输出与注释一致');
  ok(m.a() === 3 && m.a() === 4 && m.b() === 2, '两个闭包各自累加');
});

await T('JS-148（未改，冒烟）手写 async/await 执行器', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-148', ['run', 'main'], { console: c, setTimeout: kit.setTimeout });
  await flush(); kit.runAll(); await flush(); kit.runAll(); await flush();   // 两次 sleep 各要推一次定时器
  ok(flat(c.logs) === '{"user":{"id":7,"name":"Alice"},"posts":["p1","p2"]}', '输出与注释一致');
  const failing = m.run(function* () {
    try { return yield Promise.reject(new Error('boom')); } catch (e) { return { error: e.message }; }
  });
  ok(JSON.stringify(await failing()) === '{"error":"boom"}', 'yield 的 Promise 失败：gen.throw 落进 generator 内的 catch');
  const syncErr = m.run(function* () { throw new Error('inside'); });
  ok((await H.throws(() => syncErr())) === 'inside', 'generator 内部抛错：整体 reject');
  const plain = m.run(function* (a, b) { const x = yield a; return x + (yield b); });
  const main9 = m.main(9); await flush(); kit.runAll(); await flush(); kit.runAll(); await flush();
  ok((await plain(1, 2)) === 3 && (await main9).user.id === 9, '参数透传，非 Promise 的值也能 yield');
});

await T('JS-156（未改，冒烟）栈与队列', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('JS-156', ['isValid', 'TaskQueue', 'q'], { console: c, setTimeout: kit.setTimeout });
  await flush(); kit.runAll(); await flush();
  ok(m.isValid('{[()]}') && !m.isValid('{[(])}') && !m.isValid('(((') && !m.isValid('') === false && !m.isValid('()') === false && !m.isValid('([)]') && !m.isValid(']') && m.isValid(''), '括号校验：配对、乱序、多余、空串');
  ok(flat(c.logs) === 'true|false|false|任务1|任务2|任务失败： 炸了|任务4', '输出与注释一致');
  const q2 = new m.TaskQueue(); const order = [];
  const ret = q2.push(async () => { order.push('x'); return 'r'; });
  ok(ret instanceof Promise && (await ret) === 'r', 'push 返回链尾，外部可 await');
});

await T('JS-159 浅比较（修前 next1 里新写了一个 [1, 2] 数组，list 的引用已经变了，浅比较结果是 false，注释却写 true → 跳过渲染）', async () => {
  const c = cap();
  const m = load('JS-159', ['shallowEqual'], { console: c });
  ok(flat(c.logs) === '2|true|true|false|3 true', '输出与注释一致：新壳复用同一个 list 才算没变');
  ok(m.shallowEqual({ a: 1, b: [1] }, { a: 1, b: [1] }) === false && m.shallowEqual({ a: 1, b: 2 }, { b: 2, a: 1 }) === true && m.shallowEqual({ a: 1 }, { a: 1, b: 2 }) === false && m.shallowEqual(1, 1) && m.shallowEqual(1, 2) === false, '只比第一层：嵌套按引用，键顺序无关，键数不同即不等');
});

await T('JS-165 表单与输入法（修前把页面里的元素当成已有标识符 input，加载即崩；setValue 在顶层直接执行）', async () => {
  const c = cap();
  const nativeSets = []; const dispatched = [];
  class Event { constructor(type, opts) { this.type = type; this.opts = opts; } }
  const window = { HTMLInputElement: { prototype: Object.defineProperty({}, 'value', { set: function (v) { nativeSets.push(v); this.value = v; }, configurable: true }) } };
  const m = load('JS-165', ['setupSearchBox'], { console: c, window, Event });
  const input = mkTarget(); input.value = '';
  input.dispatchEvent = (e) => { dispatched.push(e); for (const fn of input.handlers[e.type] || []) fn({ target: input }); };
  const fire = (type) => { for (const fn of input.handlers[type] || []) fn({ target: input }); };
  m.setupSearchBox(input);
  ok(nativeSets.join() === 'hello' && input.value === 'hello' && dispatched.length === 1 && dispatched[0].type === 'input' && dispatched[0].opts.bubbles === true, '程序赋值：走原生 setter 并派发 input 事件');
  ok(flat(c.logs) === '实时： hello|搜索： hello', '派发的 input 事件让监听器看到了新值');
  input.value = 'ab'; fire('input');
  ok(flat(c.logs) === '实时： hello|搜索： hello|实时： ab|搜索： ab', '英文数字直输：实时搜索');
  fire('compositionstart'); input.value = '中'; fire('input');
  ok(flat(c.logs).endsWith('|实时： 中') && c.logs.length === 5, '拼音组合期间 input 连续触发：不搜索');
  input.value = '中文'; fire('compositionend');
  ok(flat(c.logs).endsWith('|搜索： 中文') && c.logs.length === 6, '上屏后才搜索一次');
  fire('change');
  ok(flat(c.logs).endsWith('|失焦触发： 中文'), 'change 在失焦时触发');
});

H.done(15);
process.exit(0);
})();
