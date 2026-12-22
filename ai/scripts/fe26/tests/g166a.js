// g166 行为断言 A 段：WEB-587 ~ FRP-056（15 张：7 张改动 WEB-592、593、616、FRP-013、022、047、056 + 8 张未改的冒烟）
// WEB 卡用替身真调用一遍；FRP 卡的运行时依赖（reactive / effect / h 等）能注入就注入
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g166a.js
const H = require('../lib/hooks.js');
const { ok, T, load, loadTLA } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
function makeReactiveRuntime() {
  let active = null; const depsMap = new WeakMap();
  const track = (t, k) => { if (!active) return; let m = depsMap.get(t); if (!m) depsMap.set(t, m = new Map()); let s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(active); };
  const trigger = (t, k) => { const m = depsMap.get(t); const s = m && m.get(k); if (s) for (const f of [...s]) f(); };
  const reactive = (obj) => new Proxy(obj, {
    get(t, k) { track(t, k); return t[k]; },
    set(t, k, v) { const old = t[k]; t[k] = v; if (old !== v) trigger(t, k); return true; },
  });
  const effect = (fn) => { active = fn; try { fn(); } finally { active = null; } };
  return { reactive, effect };
}

(async () => {
await T('WEB-587（未改；self 由替身提供，实跑器记 OK(shim)）Service Worker nav preload', async () => {
  const handlers = {}; let enabled = 0; const fetched = []; const waited = [];
  const self = { addEventListener: (ev, fn) => { handlers[ev] = fn; }, registration: { navigationPreload: { enable: async () => { enabled++; return 'ENABLED'; } } } };
  const fetchStub = async (req) => { fetched.push(req); return 'NET'; };
  load('WEB-587', [], { self, fetch: fetchStub });
  ok(typeof handlers.activate === 'function' && typeof handlers.fetch === 'function', '注册 activate 与 fetch');
  handlers.activate({ waitUntil: (p) => waited.push(p) });
  await flush(5);
  ok(enabled === 1 && waited.length === 1, 'activate 时开启 navigationPreload');
  const preResp = { tag: 'preload-res' }; const req = { mode: 'navigate' }; let responded;
  handlers.fetch({ request: req, preloadResponse: Promise.resolve(preResp), respondWith: (p) => { responded = p; } });
  ok((await responded) === preResp && fetched.length === 0, 'navigate 且预载有响应：直接用 preloadResponse，不再发网络');
  let responded2;
  handlers.fetch({ request: req, preloadResponse: Promise.resolve(undefined), respondWith: (p) => { responded2 = p; } });
  ok((await responded2) === 'NET' && fetched.length === 1 && fetched[0] === req, '预载没命中：回退到正常的 fetch(request)');
  let called = false;
  handlers.fetch({ request: { mode: 'cors' }, preloadResponse: Promise.resolve('x'), respondWith: () => { called = true; } });
  ok(called === false, '非 navigate 请求不进这条分支（其余 handler 处理）');
});

await T('WEB-592 扩展消息（修前顶层直接用 chrome，Node 里加载即 ReferenceError）', async () => {
  const called = []; let listener = null;
  const m = load('WEB-592', ['initContentScript', 'initBackground'], { applySettings: (s) => called.push(['apply', s]), loadSettings: async () => ({ theme: 'dark' }) });
  ok(typeof m.initContentScript === 'function' && typeof m.initBackground === 'function', 'content script 与 background 各自封成函数');
  const chrome1 = { runtime: { sendMessage: (msg, cb) => { called.push(['send', msg]); cb({ theme: 'dark' }); } } };
  m.initContentScript(chrome1);
  ok(called.some((x) => x[0] === 'send' && x[1].type === 'get-settings') && called.some((x) => x[0] === 'apply' && x[1].theme === 'dark'), 'content script：sendMessage 后把响应交给 applySettings');
  const chrome2 = { runtime: { onMessage: { addListener: (fn) => { listener = fn; } } } };
  m.initBackground(chrome2);
  ok(typeof listener === 'function', 'background：注册 onMessage 监听');
  let replied = null;
  const keepOpen = listener({ type: 'get-settings' }, {}, (r) => { replied = r; });
  ok(keepOpen === true, '异步回复必须 return true 保持消息通道');
  await flush(5);
  ok(replied && replied.theme === 'dark', 'loadSettings 完成后通过 reply 回传');
  let other = null;
  const ret2 = listener({ type: 'other' }, {}, (r) => { other = r; });
  ok(ret2 === undefined && other === null, '其它消息不处理');
});

await T('WEB-593 后台倒计时（修前顶层 tick() 调未定义的 render，加载即 ReferenceError）', async () => {
  let clock = 1_000_000; const timers = []; const docL = []; const renders = [];
  const m = load('WEB-593', ['tick', 'startCountdown'], { Date: { now: () => clock }, setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; }, document: { addEventListener: (ev, fn, opts) => docL.push({ ev, fn, opts }) } });
  m.startCountdown((v) => renders.push(v));
  ok(renders.length === 1 && renders[0] === 90000 && timers.length === 1 && timers[0][1] === 1000, '启动立刻渲染一次，剩余 90000ms，每隔 1s 再 tick');
  ok(docL.length === 1 && docL[0].ev === 'resume' && docL[0].opts && docL[0].opts.once === true, 'document 上挂 resume（Page Lifecycle），只触发一次');
  clock += 30000;
  timers[0][0]();
  ok(renders[1] === 60000 && timers.length === 2, '后台被节流 30 秒后才回来：按绝对时间算剩 60000ms（不是累减）');
  clock += 85000;
  const before = timers.length;
  timers[1][0]();
  ok(renders[2] === 0 && timers.length === before, '已过期：剩 0 且不再排下一次');
  docL[0].fn();
  ok(renders.length === 4 && renders[3] === 0, 'resume 时再 tick 一次校正');
});

await T('WEB-616 WASM 类型边界（修前顶层用未定义的 instance；包成 readPixels(instance, pixels) 可直接验证零拷贝）', async () => {
  const m = load('WEB-616', ['readPixels']);
  const mem = new Uint8Array(64); let processArg = null;
  const instance = { exports: { memory: { buffer: mem.buffer }, process_pixels: (len) => { processArg = len; mem.set(mem.subarray(0, 4), 16); return 16; } } };
  const pixels = Uint8Array.from([9, 8, 7, 6]);
  const out = m.readPixels(instance, pixels);
  ok(processArg === 4 && Array.from(mem.subarray(0, 4)).join() === '9,8,7,6', '像素先 set 进线性内存，只把长度跨一次边界');
  ok(out instanceof Uint8Array && Array.from(out).join() === '9,8,7,6' && out.buffer === mem.buffer, '结果视图仍共享同一块 memory.buffer（零拷贝）');
});

await T('WEB-619（未改）WASM 流式编译与 IDB 缓存', async () => {
  const cache = new Map(); const setCalls = []; const fetched = []; let streamArg = null; let compileArg = null; let failStream = false;
  const WebAssembly = {
    compileStreaming: async (p) => { streamArg = await p; if (failStream) throw new Error('bad mime'); return 'MOD-STREAM'; },
    compile: async (b) => { compileArg = b; return 'MOD-FB'; },
  };
  const m = load('WEB-619', ['loadModule'], { idbGet: async (k) => (cache.has(k) ? cache.get(k) : null), idbSet: async (k, v) => setCalls.push([k, v]), fetch: async (u) => { fetched.push(u); return { arrayBuffer: async () => new ArrayBuffer(8) }; }, WebAssembly });
  cache.set('wasm:/a.wasm', 'CACHED-MOD');
  ok((await m.loadModule('/a.wasm')) === 'CACHED-MOD' && fetched.length === 0, 'IDB 有已编译 Module：直接返回，不下载也不重编译');
  cache.clear();
  const mod = await m.loadModule('/b.wasm');
  ok(mod === 'MOD-STREAM' && streamArg && typeof streamArg.arrayBuffer === 'function' && fetched.join() === '/b.wasm', 'compileStreaming(fetch(url))：边下载边编译');
  ok(setCalls[0][0] === 'wasm:/b.wasm' && setCalls[0][1] === 'MOD-STREAM', '编译产物存 IDB（结构化克隆支持 Module）');
  failStream = true; fetched.length = 0;
  const mod2 = await m.loadModule('/c.wasm');
  ok(mod2 === 'MOD-FB' && compileArg instanceof ArrayBuffer && compileArg.byteLength === 8 && fetched.length === 2, 'MIME 不对/不支持流式：重新 fetch 取 arrayBuffer 后 compile()');
});

await T('WEB-630（未改）WASM 实例化：SRI 校验与白名单 import', async () => {
  const fetched = []; const compiled = []; const instantiated = []; let buildArg = null; let digestArg = null;
  const bytes = Uint8Array.from([1, 2, 3]);
  const WebAssembly = { compile: async (b) => { compiled.push(b); return 'MOD'; }, instantiate: async (mod, imports) => { instantiated.push([mod, imports]); return { instance: true, exports: {} }; } };
  const expected = { 'https://cdn.example.com/a.wasm': 'QUI=' };
  const m = load('WEB-630', ['safeInstantiate'], {
    fetch: async (u) => { fetched.push(u); return { arrayBuffer: async () => bytes.buffer }; },
    crypto: { subtle: { digest: async (alg, data) => { digestArg = [alg, data]; return Uint8Array.from([65, 66]); } } },
    EXPECTED_HASH: expected,
    buildImports: (allowed) => { buildArg = allowed; return { imports: allowed }; },
    WebAssembly,
  });
  const inst = await m.safeInstantiate('https://cdn.example.com/a.wasm', ['env']);
  ok(inst.instance === true && fetched.join() === 'https://cdn.example.com/a.wasm', '取 wasm 二进制并实例化');
  ok(digestArg[0] === 'SHA-256' && Array.from(digestArg[1]).join() === '1,2,3', '按字节做 SHA-256');
  ok(Array.from(compiled[0]).join() === '1,2,3' && instantiated[0][0] === 'MOD' && JSON.stringify(buildArg) === '["env"]' && JSON.stringify(instantiated[0][1]) === '{"imports":["env"]}', '编译后只注入白名单 import 实例化');
  expected['https://cdn.example.com/a.wasm'] = 'TAMPERED';
  const msg = await H.throws(() => m.safeInstantiate('https://cdn.example.com/a.wasm', ['env']));
  ok(msg === 'wasm integrity fail' && instantiated.length === 1, '哈希对不上直接抛错，拒绝实例化');
});

await T('FRP-003（未改）手写 ref：.value 的 getter/setter', async () => {
  const c = cap();
  const m = load('FRP-003', ['ref', 'effect'], { console: c });
  ok(flat(c.logs) === 'count is 0|count is 1', '加载即跑示例：effect 立即执行一次（count is 0），count.value++ 后重跑（count is 1）');
  const count = m.ref(0);
  ok(typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(count), 'value').get === 'function', '.value 是类上的访问器');
  const seen = [];
  m.effect(() => seen.push(count.value));
  ok(seen.join() === '0', 'effect 立即执行一次，收集到 0');
  count.value++;
  ok(seen.join() === '0,1', '写 .value 触发依赖里的 effect 重跑，再收集到 1');
  count.value = 1;
  ok(seen.length === 2, '赋同样的原始值（===）：不重复派发');
});

await T('FRP-008（未改）defineProperty 三大缺陷与 Proxy 修复', async () => {
  const logs = [];
  const c = { log: (...a) => logs.push(a.map(fmt).join(' ')) };
  load('FRP-008', [], { console: c });
  ok(logs.join('|') === 'set list [1,2,3]|get list|set newProp 1|get list|get list', '已有属性可监听；新增属性没日志；数组索引读先过 getter 再被 Proxy get 记一次');
});

await T('FRP-013 编译优化（修前 createElementVNode/openBlock 等运行时 helper 未定义，加载即 ReferenceError）', async () => {
  const m = load('FRP-013', ['render', 'patchBlock', '_hoisted_1']);
  const v1 = m.render({ cls: 'active', msg: 'hi' });
  ok(v1.type === 'div' && v1.children[0] === m._hoisted_1 && v1.children[1].type === 'p', 'render 走 Block Tree：静态 span 复用提升节点，动态 p 在内');
  ok(v1.children[1].props.class === 'active' && v1.children[1].children === 'hi' && v1.children[1].patchFlag === 9, '动态节点带 patchFlag=9（TEXT | CLASS）与动态 props');
  ok(v1.dynamicChildren.length === 1 && v1.dynamicChildren[0] === v1.children[1], 'dynamicChildren 只收集动态节点');
  const v2 = m.render({ cls: 'x', msg: 'yo' });
  ok(v2.children[0] === m._hoisted_1 && v2 !== v1, '再渲染一次仍是同一个静态节点引用（编译期提升到 render 外）');
  ok(m.patchBlock({ dynamicChildren: [{ a: 1 }] }, { dynamicChildren: [{ a: 2 }] }) === undefined, 'patchBlock 只遍历 dynamicChildren');
});

await T('FRP-017（未改）Teleport 的锚点与跨容器挂载', async () => {
  const mounted = []; const moved = []; const diffed = []; const unmounted = []; const removed = [];
  const anchor = { parentNode: { removeChild: (n) => removed.push(n) } };
  const target = { id: 'modal' };
  const container = { appendChild: (n) => { appended.push(n); } }; const appended = [];
  const m = load('FRP-017', ['mountTeleport', 'patchTeleport', 'unmountTeleport'], {
    document: { createComment: (t) => anchor, querySelector: (sel) => { qs.push(sel); return target; } },
    mount: (c, p) => mounted.push([c, p]), moveChildren: (n, to) => moved.push([n, to]),
    diffChildren: (a, b, t) => diffed.push([a, b, t]), unmount: (c) => unmounted.push(c),
  });
  var qs = [];
  const c1 = { id: 1 }; const c2 = { id: 2 };
  const vnode = { props: { to: '#modal', onMounted: () => mounted.push('onMounted') }, children: [c1, c2] };
  m.mountTeleport(vnode, container);
  ok(appended[0] === anchor && vnode.el === anchor && vnode.anchor === anchor, '原位置插入注释锚点并记到 vnode 上');
  ok(qs.join() === '#modal' && mounted.length === 3 && mounted[0][1] === target && mounted[1][1] === target && mounted[2] === 'onMounted', '真实 children 挂到目标容器（逻辑父子关系不变）并触发 onMounted');
  const n1 = { el: anchor, target, props: { disabled: false } }; const n2 = { props: { disabled: true }, children: [] };
  m.patchTeleport(n1, n2);
  ok(n2.el === anchor && n2.target === target && moved.length === 1 && moved[0][1] === anchor.parentNode, 'disabled 切换：把 children 移回原位（锚点的父节点）');
  m.unmountTeleport({ el: anchor, children: [c1, c2] });
  ok(unmounted.length === 2 && unmounted[1] === c2 && removed[0] === anchor, '卸载：子节点一个个卸 + 移除锚点');
});

await T('FRP-022 JSX 编译产物（修前示例里 count 未定义，加载即 ReferenceError）', async () => {
  const c = cap();
  const fakeReact = { createElement: (type, props, ...children) => ({ $$typeof: Symbol.for('react.element'), type, props: { ...props, children: children.length > 1 ? children : children[0] } }) };
  const m = load('FRP-022', ['el1', 'el2', 'count'], { console: c, require: (n) => (n === 'react' ? fakeReact : ext(n)) });
  ok(m.count === 2 && m.el1.type === 'div' && m.el1.props.className === 'box' && m.el1.props.key === 'k1', 'Classic 转换：React.createElement 产物带 className 与 key');
  ok(Array.isArray(m.el1.props.children) && m.el1.props.children[0].type === 'h1' && m.el1.props.children[1].props.children === 2, 'children 作为 props.children 传入，{count} 是变量值');
  ok(m.el2.type === 'div' && m.el2.key === 'k1' && m.el2.props.className === 'box' && m.el2.props.children.length === 2, 'Automatic 转换：jsx() 第三参单独传 key，children 在 props 里');
  ok(c.logs.length === 3 && fmt(c.logs[0][0]) === 'div' && fmt(c.logs[1][0]) === 'Symbol(react.element)', '产物是普通 element 对象（type / $$typeof 可打印）');
});

await T('FRP-038（未改）React 17 事件委托位置', async () => {
  const c = cap(); const timers = []; const setTexts = [];
  const ReactStub = { useState: (v) => [v, (nv) => setTexts.push(nv)] };
  const m = load('FRP-038', ['EventDemo'], { console: c, require: (n) => (n === 'react' ? ReactStub : ext(n)), setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; } });
  const tree = m.EventDemo();
  ok(tree.type === 'div' && typeof tree.props.onClick === 'function' && typeof tree.props.onClickCapture === 'function', '根 div 同时挂捕获与冒泡监听');
  const kids = tree.props.children;
  const input = kids.find((k) => k.type === 'input'); const btn = kids.find((k) => k.type === 'button'); const pEl = kids.find((k) => k.type === 'p');
  ok(input && btn && pEl && input.props.onChange === tree.props.children[0].props.onChange, 'input 上的 onChange 就是 handleChange');
  input.props.onChange({ target: { value: 'abc' } });
  ok(timers.length === 1 && timers[0][1] === 0, '异步回调里延迟读事件对象（17+ 无事件池，读得到 target）');
  timers[0][0]();
  ok(setTexts.join() === 'abc', 'setTimeout 里 e.target.value 仍可读');
  let stopped = 0;
  btn.props.onClick({ stopPropagation: () => { stopped++; } });
  ok(stopped === 1 && flat(c.logs) === '子，不再冒泡', '子节点 stopPropagation 只拦本 root 内的合成事件');
});

await T('FRP-042（未改）Hooks 闭包陷阱三种解法', async () => {
  const c = cap(); const effects = []; const intervals = []; const cleared = []; const setterArgs = []; const refs = [];
  const ReactStub = {
    useState: (init) => [init, (v) => setterArgs.push(v)],
    useEffect: (fn, deps) => effects.push({ fn, deps }),
    useRef: (v) => { const r = { current: v }; refs.push(r); return r; },
  };
  const m = load('FRP-042', ['ClosureTrap'], { console: c, require: (n) => (n === 'react' ? ReactStub : ext(n)), setInterval: (fn, ms) => { intervals.push([fn, ms]); return intervals.length; }, clearInterval: (id) => cleared.push(id) });
  const tree = m.ClosureTrap();
  ok(tree.type === 'p' && tree.props.children === 0, '渲染出 <p>{0}</p>');
  ok(effects.length === 4 && effects[0].deps.join() === '' && effects[3].deps.join() === '' && effects[2].deps === undefined, '两个空依赖的 interval effect、一个每次渲染同步 ref 的 effect（无依赖）、一个读 ref 的 interval');
  const cleanup1 = effects[0].fn();
  ok(intervals[0][1] === 1000 && typeof cleanup1 === 'function', '陷阱 effect：注册 1 秒 interval 并返回清理函数');
  intervals[0][0]();
  ok(flat(c.logs) === 'count is 0', '闭包里抓到首次渲染的 count=0');
  cleanup1();
  ok(cleared[0] === 1, '清理函数 clearInterval 掉注册的定时器');
  effects[1].fn();
  intervals[1][0]();
  ok(typeof setterArgs[0] === 'function' && setterArgs[0](0) === 1, '解法一：setCount(n => n + 1) 由 React 基于最新值计算');
  refs[0].current = 7;
  effects[3].fn();
  intervals[2][0]();
  ok(flat(c.logs).endsWith('latest count 7'), '解法二：useRef 读到的永远是最新值（7）');
});

await T('FRP-047 虚拟 DOM 的代价（修前 h 未定义，加载即 ReferenceError）', async () => {
  const c = cap();
  const m = load('FRP-047', ['h', 'render'], { console: c });
  const vnode = m.render({ name: 'x', age: 3 });
  ok(vnode.type === 'div' && vnode.children.length === 2 && vnode.children[0].type === 'span' && vnode.children[0].children[0] === 'x', 'render 返回一棵 vnode 树（声明目标状态）');
  ok(vnode.children[1].children[0] === '3', 'age 用 String() 转文本');
  ok(m.h('p', { id: 'a' }, 'hi').type === 'p' && m.h('p', { id: 'a' }, 'hi').children[0] === 'hi' && c.logs.length === 0, 'h 构造最简 vnode；加载时只计时不打印');
});

await T('FRP-056 toRef/toRefs（修前顶层用了未定义的 reactive，加载即 ReferenceError）', async () => {
  const c = cap();
  const m = load('FRP-056', ['toRef', 'toRefs', 'unref', 'demo'], { console: c });
  ok(m.unref(3) === 3, 'unref：非 ref 原样返回');
  const refs = m.toRefs({ a: 1, b: 2 });
  ok(Object.keys(refs).join() === 'a,b' && refs.a.__v_isRef === true && refs.b.__v_isRef === true, 'toRefs 给每个 key 建一个转发 ref');
  refs.a.value = 10;
  ok(refs.a.value === 10, 'toRef 的 getter/setter 可用');
  const { reactive, effect } = makeReactiveRuntime();
  const state = m.demo({ reactive, effect });
  ok(flat(c.logs) === 'count = 0|count = 5|5|hi', 'demo 输出：初始 0 → 写 count.value 转发回 state 并触发 effect → state.count = 5 → unref(msg) = hi');
  ok(state.count === 5, 'toRefs 拿到的 count 与原 state 仍是同一个数据源');
});

H.done(15);
process.exit(0);
})();
