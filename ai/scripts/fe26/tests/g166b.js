// g166 行为断言 B 段：FRP-118 ~ MP-016（15 张：FRP-118、162、304、310、MP-016 五张改动 + 10 张未改的冒烟）
// FRP 卡注入 reactive/effect/useRef 等运行时依赖；小程序卡用 Page/Component/wx 替身
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g166b.js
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
await T('FRP-118 v-model 双向绑定（修前顶层用了未定义的 reactive/effect，加载即 ReferenceError）', async () => {
  const c = cap();
  const mkInput = () => ({ value: '', listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; }, dispatchEvent(e) { const fn = this.listeners[e.type]; if (fn) fn(e); } });
  const doc = { createElement: (tag) => { const el = mkInput(); el.tag = tag; return el; } };
  const m = load('FRP-118', ['vModel', 'vModelDirective', 'demo'], { console: c, document: doc });
  const { reactive, effect } = makeReactiveRuntime();
  const { state, input } = m.demo({ reactive, effect });
  ok(flat(c.logs) === 'hello|world|changed', '数据 → 视图（hello）→ 用户输入回写 state（world）→ 外部改数据同步回视图（changed）');
  ok(state.msg === 'changed' && input.value === 'changed' && input.tag === 'input', '两边最终一致');
  const el = mkInput(); const setCalls = [];
  el.__set = (v) => setCalls.push(v);
  m.vModelDirective.mounted(el, { value: () => 'V', instance: { proxy: {} } });
  ok(el.value === 'V' && typeof el.listeners.input === 'function', '指令 mounted：初始同步 + 绑 input 事件');
  el.listeners.input({ target: { value: 'Z' } });
  ok(setCalls.join() === 'Z', '输入事件经 $emit 缺省时回落到 el.__set');
  const el2 = { value: 'old' };
  m.vModelDirective.updated(el2, { value: () => 'new' });
  ok(el2.value === 'new', '指令 updated：父组件重渲染时同步值');
});

await T('FRP-162 乐观更新闭环（修前 invalidateQueries 用 cache.get(hash(key))，而缓存按 key 存，取到 undefined 即崩）', async () => {
  const store = new Map(); const ops = []; const cancelled = []; const toasts = []; let apiMode = 'ok';
  const cache = { get: (k) => store.get(k), set: (k, v) => { ops.push('set'); store.set(k, v); } };
  store.set('todos', { data: [{ id: 1, done: false }, { id: 2, done: false }], observers: 1, isStale: false, fetch: () => ops.push('fetch') });
  const m = load('FRP-162', ['optimisticToggle', 'invalidateQueries'], {
    cache, todoKey: 'todos',
    cancelQueries: async (k) => cancelled.push(k),
    mutateApi: async (todo) => { ops.push('api:' + todo.id); if (apiMode === 'fail') throw new Error('boom'); },
    toast: { error: (msg) => toasts.push(msg) },
  });
  await m.optimisticToggle({ id: 1 });
  const cur = store.get('todos');
  ok(cur.data[0].done === true && cur.data[1].done === false, 'onMutate：先乐观写缓存（只翻目标项）');
  ok(cancelled.join() === 'todos' && JSON.stringify(ops) === '["set","api:1","fetch"]', '顺序：快照 → 取消 in-flight → 乐观写 → 真实请求 → invalidate 触发重取');
  ok(cur.isStale === true && toasts.length === 0, 'onSettled 无条件 invalidate，成功无 toast');
  const before = ops.length;
  apiMode = 'fail';
  const prevSnapshot = store.get('todos');
  await m.optimisticToggle({ id: 2 });
  ok(store.get('todos') === prevSnapshot && toasts.join() === '操作失败，已还原', 'onError：按快照原样写回');
  ok(ops.slice(before).includes('fetch') && store.get('todos').isStale === true, '失败也照样 invalidate，让服务端真值回流');
  void m.invalidateQueries('todos');
});

await T('FRP-197（未改）防重提交 hook：loading 锁 + 幂等键', async () => {
  const states = []; const refs = []; let si = 0; let keySeq = 0;
  const ReactStub = {
    useState: (init) => { const i = si++; if (!(i in states)) states[i] = init; return [states[i], (v) => { states[i] = v; }]; },
    useRef: (v) => { const i = si++; if (!refs[i]) refs[i] = { current: v }; return refs[i]; },
    useCallback: (fn) => fn,
  };
  const calls = []; let failNext = false;
  const m = load('FRP-197', ['useSubmit'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), crypto: { randomUUID: () => 'KEY-' + (++keySeq) } });
  const submitFn = async (payload, headers) => { calls.push([payload, headers]); if (failNext) throw new Error('net'); return 'RESULT'; };
  si = 0;
  const hook = m.useSubmit(submitFn);
  const r1 = await hook.run('a');
  ok(r1.ok === true && r1.result === 'RESULT' && calls[0][1]['Idempotency-Key'] === 'KEY-1', '首次提交：带上生成的幂等键，成功返回结果');
  await flush(0);
  const r2 = await hook.run('b');
  ok(r2.ok === true && calls[1][1]['Idempotency-Key'] === 'KEY-2', '成功后再提交：换新幂等键（新的一次提交动作）');
  failNext = true;
  const r3 = await hook.run('c');
  ok(r3.ok === false && r3.error.message === 'net', '失败：返回 { ok: false, error }，锁在 finally 里释放');
  failNext = false;
  await hook.run('d');
  ok(calls[3][1]['Idempotency-Key'] === 'KEY-3', '失败后重试沿用同一个幂等键（服务端按它去重）');
});

await T('FRP-202（未改）LIS：贪心 + 二分求最长递增子序列', async () => {
  const m = load('FRP-202', ['lis']);
  ok(JSON.stringify(m.lis([2, 0, 3, 1])) === '[0,1]', '[2,0,3,1] 的 LIS 取值为 [0,1]');
  ok(JSON.stringify(m.lis([3, 1, 2])) === '[1,2]' && JSON.stringify(m.lis([1, 2, 3])) === '[1,2,3]', '递减开头取 [1,2]；已递增原样返回');
  ok(JSON.stringify(m.lis([5, 4, 3])) === '[3]' && JSON.stringify(m.lis([])) === '[]', '全递减只有 1 个；空数组返回 []');
});

await T('FRP-304 跨框架事件桥接（修前顶层 onMounted / onUnmounted 未定义，加载即 ReferenceError；onMounted 也不给 el）', async () => {
  const added = [];
  const m = load('FRP-304', ['useBridgeEmit', 'setupVueBridge'], { useRef: (v) => ({ current: v }), cart: { add: (d) => added.push(d) } });
  const [ref, emit] = m.useBridgeEmit('cart:add');
  const dispatched = [];
  ref.current = { dispatchEvent: (ev) => dispatched.push(ev) };
  emit({ sku: 'A1' });
  ok(dispatched.length === 1 && dispatched[0].type === 'cart:add' && dispatched[0].detail.sku === 'A1', 'React 侧：emit 在 ref 上派发带 detail 的原生事件');
  const listeners = {}; const removed = [];
  const el = { addEventListener: (ev, fn) => { listeners[ev] = fn; }, removeEventListener: (ev, fn) => { removed.push([ev, fn]); } };
  let mounted; let unmounted;
  m.setupVueBridge(el, { onMounted: (fn) => { mounted = fn; }, onUnmounted: (fn) => { unmounted = fn; } });
  ok(typeof mounted === 'function', 'Vue 侧：onMounted 回调（不带 el 参数，el 从模板 ref 来）');
  mounted();
  ok(typeof listeners['cart:add'] === 'function', '挂载后监听 cart:add 原生事件');
  listeners['cart:add']({ detail: { sku: 'B2' } });
  ok(added.length === 1 && added[0].sku === 'B2', 'Vue 侧收到 detail 交给 cart.add');
  unmounted();
  ok(removed.length === 1 && removed[0][0] === 'cart:add', '卸载时摘监听（防僵尸订阅）');
});

await T('FRP-305（未改；nanostores 是外部依赖，实跑器记 EXT）框架无关状态内核', async () => {
  const fake = { atom: (v) => ({ value: v }), computed: (s, fn) => ({ get value() { return fn(s.value); } }) };
  const m = load('FRP-305', ['cart', 'total'], { require: (n) => (n === 'nanostores' ? fake : ext(n)) });
  ok(Array.isArray(m.cart.value) && m.total.value === 0, 'atom 初始 []，computed 由它派生出合计 0');
  m.cart.value = [{ price: 2 }, { price: 3 }];
  ok(m.total.value === 5, '购物车变化后 computed 汇总 = 5');
});

await T('FRP-310 跨框架路由集成（修前只 patch 了 pushState/replaceState，浏览器前进后退的 popstate 没派发 navigate）', async () => {
  const calls = []; const handlers = {}; const dispatched = []; const synced = [];
  const origPush = (...a) => calls.push(['push', ...a]);
  const origReplace = (...a) => calls.push(['replace', ...a]);
  const hist = { pushState: origPush, replaceState: origReplace };
  const loc = { href: 'https://app.example.com/a' };
  const m = load('FRP-310', [], {
    history: hist, location: loc, router: { sync: (u) => synced.push(u) },
    addEventListener: (t, fn) => { (handlers[t] ||= []).push(fn); },
    dispatchEvent: (ev) => { dispatched.push(ev); (handlers[ev.type] || []).forEach((fn) => fn(ev)); },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
  });
  ok(hist.pushState !== origPush && hist.replaceState !== origReplace, 'pushState / replaceState 被 patch');
  hist.pushState({ p: 1 }, '', '/b');
  ok(calls[0][0] === 'push' && calls[0][1].p === 1 && synced.join() === 'https://app.example.com/a', 'pushState 先调用原方法，再派发 navigate 让两边路由同步');
  ok(dispatched[0].type === 'navigate' && dispatched[0].detail.method === 'pushState' && dispatched[0].detail.url === 'https://app.example.com/a', 'navigate 事件带 url 与来源方法');
  loc.href = 'https://app.example.com/c';
  hist.replaceState({}, '', '/c');
  ok(dispatched[1].detail.method === 'replaceState' && synced[1] === 'https://app.example.com/c', 'replaceState 同样派发');
  ok(Array.isArray(handlers.popstate) && handlers.popstate.length === 1, '挂上 popstate 监听（前进/后退也走同一事件协议）');
  handlers.popstate[0]({});
  ok(dispatched[2].detail.method === 'popstate' && synced[2] === 'https://app.example.com/c' && dispatched[2].detail.url === 'https://app.example.com/c', 'popstate 归一成 navigate 后路由照旧同步');
});

await T('FRP-317（未改）跨框架微前端通信总线', async () => {
  const schemaCalls = []; const timers = [];
  const m = load('FRP-317', ['MicroBus'], { crypto: { randomUUID: () => 'id-1' }, schemaCheck: (t, p) => schemaCalls.push([t, p]), setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; } });
  const bus = new m.MicroBus();
  const p = bus.request('calc', { x: 1 }, { timeout: 300 });
  ok(timers.length === 1 && timers[0][1] === 300, 'request 起一个超时定时器');
  ok(schemaCalls[0][0] === 'calc:request' && schemaCalls[0][1].id === 'id-1' && schemaCalls[0][1].payload.x === 1, 'request 以 <type>:request 事件发出（带 requestId 供回包匹配）');
  timers[0][0]();
  ok((await H.throws(() => p)) === 'timeout', '超时未回包：reject timeout 并清理挂起表');
  bus.emit('evt', { a: 1 }, 'tabA');
  ok(schemaCalls.some((c) => c[0] === 'evt'), 'emit 前做 schema 校验');
});

await T('FRP-322（未改）跨框架状态同步防回环', async () => {
  const setCalls = []; const notified = [];
  const m = load('FRP-322', ['bridgedStore'], { bridge: { notify: (from, v) => notified.push([from, v]) } });
  const store = { set: (v) => setCalls.push(v) };
  const bs = m.bridgedStore(store, 'A');
  bs.set({ x: 1 }, 'ui');
  ok(setCalls.length === 1 && setCalls[0].x === 1 && notified.length === 1 && notified[0][0] === 'A', '业务侧写入：写内核并通知对端');
  bs.set({ x: 2 }, 'bridge');
  ok(setCalls.length === 2 && setCalls[1].x === 2 && notified.length === 1, '桥来的更新只写内核不再回写通知（防 A→B→A 死循环）');
});

await T('FRP-331（未改；动态 import 离线不可用，实跑器记 EXT）子应用挂载契约', async () => {
  const code = H.block('FRP-331').code;
  ok(code.includes('export async function mount') && code.includes('return () => app.unmount()'), '子应用导出 mount(el, props) 并返回卸载函数');
  ok(code.includes("await import('@sub/order')") && code.includes('m.mount(el'), '主应用动态 import 子应用后按契约调用 mount');
});

await T('FRP-338（未改）框架无关 Feature Flag 内核', async () => {
  const hashArgs = [];
  const m = load('FRP-338', ['createFlags'], { hash: (s) => { hashArgs.push(s); return 500000; } });
  const f = m.createFlags({ userId: 'u1' });
  ok(f.get('nope', 'def') === 'def', '没配的 flag 返回默认值');
  f.setAll({ a: { rollout: 1, value: 'on' } });
  ok(f.get('a') === 'on', 'rollout=1：全员打开');
  f.setAll({ b: { rollout: 0.6, expId: 'exp1', value: 'A' } });
  ok(f.get('b') === true && hashArgs.join() === 'exp1:u1', 'rollout<1：按 hash(expId:userId)/1e6 与 rollout 比（0.5 < 0.6 命中，返回布尔 true）');
  f.setAll({ c: { rollout: 0.4, value: 'B' } });
  ok(f.get('c') === false, 'hash 桶 0.5 不在 rollout=0.4 内：不命中');
  let n = 0; const off = f.sub(() => n++);
  f.setAll({});
  f.setAll({});
  ok(n === 2, 'setAll 触发订阅回调');
  off();
  f.setAll({});
  ok(n === 2, '返回的取消函数能摘掉订阅');
});

await T('FRP-354（未改）框架中性数据层的乐观更新与回滚', async () => {
  const m = load('FRP-354', ['DataKernel']);
  const kernel = new m.DataKernel();
  const state = { k: 'orig' }; const sets = [];
  kernel.get = (k) => state[k];
  kernel.set = (k, v) => { sets.push(v); state[k] = v; };
  const r = await kernel.mutate('k', async () => 'newVal', { optimistic: 'optVal' });
  ok(JSON.stringify(sets) === '["optVal","newVal"]' && r.result === 'newVal' && state.k === 'newVal', '先写乐观值，成功后写结果');
  state.k = 'prev';
  const msg = await H.throws(() => kernel.mutate('k', async () => { throw new Error('boom'); }, { optimistic: 'opt2' }));
  ok(msg === 'boom' && JSON.stringify(sets.slice(-2)) === '["opt2","prev"]' && state.k === 'prev', '失败：内核层写回快照并抛出原错误');
});

await T('MP-001（未改；Page/wx 是小程序宿主全局，实跑器记 ERR 属宿主限制）双线程架构', async () => {
  const c = cap(); let pageOpts = null; const setData = [];
  load('MP-001', [], { console: c, Page: (o) => { pageOpts = o; }, wx: {} });
  ok(flat(c.logs) === 'undefined|undefined|object', '逻辑层没有 window / document，只有宿主注入的 wx');
  ok(pageOpts && typeof pageOpts.onTap === 'function', 'Page() 注册页面配置');
  pageOpts.onTap.call({ setData: (d) => setData.push(d) });
  ok(setData.length === 1 && setData[0].title === '由数据驱动视图', '只改数据（setData），由渲染层重新渲染');
});

await T('MP-012（未改；Page/wx 宿主全局，实跑器记 ERR 属宿主限制）重写 Page 做路由守卫', async () => {
  const pageCalls = []; const relaunch = []; const loads = [];
  const appObj = { globalData: { token: null } };
  const m = load('MP-012', ['Page'], { Page: function (o) { pageCalls.push(o); return o; }, getApp: () => appObj, getCurrentPages: () => [{ route: 'pages/home/index' }], wx: { reLaunch: (o) => relaunch.push(o) } });
  ok(typeof m.Page === 'function' && m.Page !== undefined, 'Page 被替换成守卫包装器（页面代码之后都用它）');
  const wrapped = m.Page({ requireAuth: true, onLoad: function (q) { loads.push([this, q]); } });
  const pageInst = { route: 'pages/home/index' };
  wrapped.onLoad.call(pageInst, { a: 1 });
  ok(loads.length === 0 && relaunch.length === 1 && relaunch[0].url === '/pages/login/login?redirect=' + encodeURIComponent('pages/home/index'), '未登录：拦下原 onLoad，reLaunch 到登录页并带 redirect');
  appObj.globalData.token = 'T';
  wrapped.onLoad.call(pageInst, { a: 2 });
  ok(loads.length === 1 && loads[0][0] === pageInst && loads[0][1].a === 2, '已登录：原 onLoad 照常执行，this / query 都透传');
  const w2 = m.Page({ onLoad: function (q) { loads.push(['2', q]); } });
  w2.onLoad.call({}, { b: 3 });
  ok(loads.length === 2 && loads[1][0] === '2', '没要求鉴权的页面：直接放行');
});

await T('MP-016 setData 优化（修前顶层方法简写 onPageScroll(e){} 非法，整块 SYNTAX）', async () => {
  const configs = []; let clock = 1000000;
  const m = load('MP-016', [], { Page: (o) => configs.push(o), Date: { now: () => clock } });
  ok(configs.length === 2, '差 / 好 两个 Page 配置都注册上了');
  const bad = { sets: [], setData(d) { this.sets.push(d); } };
  configs[0].onPageScroll.call(bad, { scrollTop: 400 });
  ok(bad.sets[0].scrollTop === 400 && bad.sets[0].backTopShow === true, '差示例：每次滚动都全量 setData，且 scrollTop > 300 才显示回顶');
  configs[0].onPageScroll.call(bad, { scrollTop: 100 });
  ok(bad.sets.length === 2 && bad.sets[1].backTopShow === false, '差示例：scrollTop ≤ 300 不显示回顶');
  const good = { sets: [], setData(d) { this.sets.push(d); } };
  configs[1].onPageScroll.call(good, { scrollTop: 10 });
  ok(good.sets.length === 1 && good.sets[0]['page.scrollTop'] === 10 && !('scrollTop' in good.sets[0]), '好示例：路径更新只传变化字段（page.scrollTop）');
  configs[1].onPageScroll.call(good, { scrollTop: 20 });
  clock += 100;
  configs[1].onPageScroll.call(good, { scrollTop: 30 });
  ok(good.sets.length === 1, '200ms 窗口内连续滚动被节流（含时钟前进 100ms）');
  clock += 150;
  configs[1].onPageScroll.call(good, { scrollTop: 40 });
  ok(good.sets.length === 2 && good.sets[1]['page.scrollTop'] === 40, '窗口过后恢复执行，this 透传到页面实例');
});

H.done(15);
process.exit(0);
})();
