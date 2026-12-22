// g170 行为断言 B 段：R19-405 ~ V3-053（15 张：2 张改动 R19-406、V3-007 + 13 张未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ')).join('|');
const txt = (node) => H.textOf(node);

(async () => {
await T('R19-405 Transition 与数据预取（未改）', async () => {
  const prefetches = []; const starts = []; const navs = [];
  const m = load('R19-405', ['NavItem'], {
    useQueryClient: () => ({ prefetchQuery: (o) => prefetches.push(o) }),
    startTransition: (fn) => { starts.push(fn); fn(); },
    navigate: (to) => navs.push(to),
    api: { get: async (u) => 'GET:' + u },
  });
  const tree = m.NavItem({ href: '/report', prefetch: true });
  ok(tree.type === 'a' && tree.props.href === '/report' && typeof tree.props.onMouseEnter === 'function', 'NavItem 渲染链接并挂预取');
  await tree.props.onMouseEnter();
  ok(prefetches.length === 1 && prefetches[0].queryKey[1] === '/report' && (await prefetches[0].queryFn()) === 'GET:/report', 'hover 先预取数据到缓存');
  let prevented = 0;
  tree.props.onClick({ preventDefault: () => { prevented++; } });
  ok(prevented === 1 && starts.length === 1 && navs[0] === '/report', '点击 preventDefault 后 transition 导航，命中缓存');
});

await T('R19-406 多级缓存失效穿透（修前 db.update(...) 非法展开语法，整块 SYNTAX）', async () => {
  const updates = []; const tags = []; const invalidates = []; let now = 1000;
  const m = load('R19-406', ['updateOrder', 'onSubmitted'], {
    db: { update: async (patch) => updates.push(patch) },
    revalidateTag: (t) => tags.push(t),
    Date: { now: () => now },
    createOrder: async (fd) => { invalidates.push(['create', fd.id]); return { version: 1000 }; },
    queryClient: { invalidateQueries: (o) => invalidates.push(['invalidate', o]) },
  });
  const r = await m.updateOrder();
  ok(updates.length === 1 && updates[0].status === 'done' && tags[0] === 'orders' && r.version === 1000, 'server fn：更新 → revalidateTag → 返回版本戳');
  await m.onSubmitted({ id: 'fd1' });
  const inv = invalidates.find((x) => x[0] === 'invalidate');
  ok(inv && inv[1].queryKey[0] === 'orders' && inv[1].queryKey[1] === 1000, 'client 提交后按 queryKey 主动穿透失效到 React Query 层');
});

await T('V3-003 track / trigger 依赖模型（修前 demo 用普通对象，track 从未被调用）', async () => {
  const c = cap();
  const m = load('V3-003', ['state', 'trigger', 'effect', 'targetMap'], { console: c });
  const base = c.logs.length; // 卡片末尾自带一次 effect 演示
  ok(base === 1 && c.logs[0][1] === 0, '加载时 demo effect 输出 count is 0');
  m.state.count = 1;
  m.trigger(m.state, 'count');
  ok(c.logs.length === base + 1 && c.logs[base][1] === 1, 'demo 的 effect 真的收集了依赖，trigger 能重跑（修前普通对象不触发 track）');
  const other = { count: 9 };
  m.trigger(other, 'count');
  ok(c.logs.length === base + 1, '未收集过的对象不触发 effect');
});

await T('V3-004 reactive 代理（未改）', async () => {
  const tracked = []; const triggered = [];
  const m = load('V3-004', ['reactive'], { track: (t, k) => tracked.push([t, k]), trigger: (t, k, type) => triggered.push([t, k, type]) });
  const obj = m.reactive({ a: 1, nested: { b: 2 } });
  ok(obj.a === 1 && tracked[0][1] === 'a', 'get 拦截触发 track');
  obj.b = 3;
  ok(obj.b === 3 && triggered[0][2] === 'add', '新增属性 trigger add');
  obj.a = 9;
  ok(triggered[1][2] === 'set', '已存在属性变化 trigger set');
  delete obj.a;
  ok(triggered[2][2] === 'delete', 'deleteProperty trigger delete');
  const nested = obj.nested;
  ok(nested !== obj.nested && nested.b === 2, '嵌套对象惰性深代理（每次 get 生成新 Proxy）');
});

await T('V3-005 effect 依赖清理（未改）', async () => {
  const m = load('V3-005', ['track', 'cleanup', 'run', 'depsMap'], { console: cap() });
  const e = { deps: [] };
  const seen = [];
  m.run(e, () => { seen.push(m.depsMap.get('a') || null); m.track({}, 'a'); });
  const oldSet = m.depsMap.get('a');
  ok(oldSet && oldSet.has(e) && e.deps.length === 1, '首次运行收集 a 依赖并记录 depSet');
  m.run(e, () => { seen.push(m.depsMap.get('b') || null); m.track({}, 'b'); });
  ok(!oldSet.has(e) && e.deps.length === 1 && m.depsMap.get('b').has(e), '重跑前 cleanup 删除旧依赖 a，再收集 b');
});

await T('V3-006 ref 与 reactive（未改）', async () => {
  const m = load('V3-006', ['count', 'state', 'obj'], { require: (n) => (n === 'vue' ? { ref: (v) => ({ value: v }), reactive: (o) => o } : ext(n)) });
  ok(m.count.value === 1, 'ref 通过 .value 读写基本类型（卡片加载时已 +1）');
  ok(m.state.value.list.length === 1, '对象型 ref 的 .value 是深层响应式对象（卡片加载时已 push 1）');
  ok(m.obj.a === 1 && m.obj.b === 2, 'reactive 返回可读写对象');
});

await T('V3-007 异步批量更新（修前顶层直接 reactive，整块加载即崩）', async () => {
  const m = load('V3-007', ['demo'], {});
  const d = m.demo((o) => o);
  ok(d.state.count === 3, '三次赋值后状态为最新值 3');
  const calls = []; const jobA = () => calls.push('A');
  d.queueJob(jobA); d.queueJob(jobA);
  ok(d.queue.size === 1 && calls.length === 0, '同 tick 同一 job 入队两次：Set 去重成 1 个且不立即执行');
  d.queueJob(() => calls.push('B'));
  await flush(5);
  ok(calls.join() === 'A,B' && d.queue.size === 0, 'Promise.then 统一 flush 并清空队列');
  d.queueJob(() => calls.push('C'));
  await flush(5);
  ok(calls.join() === 'A,B,C', '下一轮 flush 可再次调度');
});

await T('V3-014 isRef / unref / proxyRefs（未改）', async () => {
  const isRef = (v) => !!(v && typeof v === 'object' && 'value' in v);
  const unref = (v) => (isRef(v) ? v.value : v);
  const m = load('V3-014', ['useDouble', 'proxyRefs'], { require: (n) => (n === 'vue' ? { isRef, unref, ref: (v) => ({ value: v }), computed: (fn) => ({ get value() { return fn(); } }) } : ext(n)) });
  ok(m.useDouble({ value: 4 }).value === 8 && m.useDouble(2).value === 4, 'useDouble 同时兼容 T 与 Ref<T>');
  const r = { value: 1 };
  const p = m.proxyRefs({ a: r, b: 'x' });
  ok(p.a === 1 && p.b === 'x', 'proxyRefs get 自动解包 ref');
  p.a = 9;
  ok(r.value === 9 && isRef(p.a) === false, '旧值为 ref 时写入 .value 而不是替换对象');
  p.b = 'y';
  ok(p.b === 'y' && m.useDouble(2).value === 4, '非 ref 字段普通写入');
});

await T('V3-024 composable useUser（未改）', async () => {
  const users = { 1: { name: 'Wang' } };
  const m = load('V3-024', ['useUser'], {
    require: (n) => (n === 'vue' ? { ref: (v) => ({ value: v }), computed: (fn) => ({ get value() { return fn(); } }) } : ext(n)),
    fetch: async (url) => ({ json: async () => users[url.split('/').pop()] }),
  });
  const api = m.useUser(1);
  ok(api.user.value === null && api.loading.value === false && api.displayName.value === '未知', '初值内聚：user/loading/displayName 都是 ref');
  await api.load(1);
  ok(api.user.value.name === 'Wang' && api.loading.value === false && api.displayName.value === 'Wang', 'load 成功后状态更新且 finally 复位 loading');
});

await T('V3-031 Pinia vs Vuex（未改）', async () => {
  let cfg = null;
  const m = load('V3-031', ['vuexLikeStore', 'useCounterStore'], { require: (n) => (n === 'pinia' ? { defineStore: (id, c) => { cfg = { id, c }; return { id, cfg: c }; } } : ext(n)) });
  const st = m.vuexLikeStore.state;
  m.vuexLikeStore.mutations.increment(st);
  ok(st.count === 1 && typeof m.vuexLikeStore.actions.asyncIncrement === 'function', 'Vuex 风格：mutation 是唯一同步改 state 入口');
  ok(m.useCounterStore.id === 'counter' && cfg.c.state().count === 0, 'Pinia：defineStore(id, options) 去掉 mutation');
  const s = cfg.c.state();
  cfg.c.actions.increment.call(s);
  ok(s.count === 1, 'Pinia action 直接改 this.count');
});

await T('V3-043 快速 diff 步骤（未改）', async () => {
  const code = block('V3-043').code;
  const m = load('V3-043', ['diffChildren'], {});
  const oldC = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  const newC = [{ key: 'a' }, { key: 'c' }];
  ok(typeof m.diffChildren === 'function' && m.diffChildren(oldC, newC) === undefined, 'diffChildren 可调用且无异常');
  ok(code.includes('oldChildren[start].key === newChildren[start].key') && code.includes('oldChildren[oldEnd].key === newChildren[newEnd].key'), '前缀 / 后缀预处理都存在');
  ok(code.includes('最长递增子序列 LIS') && code.includes('倒序遍历新节点'), '乱序区用 LIS + 倒序 move 降级移动次数');
});

await T('V3-049 setup store（未改）', async () => {
  let cfg = null;
  const m = load('V3-049', ['useCounterStore'], {
    require: (n) => (n === 'pinia' ? { defineStore: (id, setup) => { cfg = { id, setup }; return { id, state: setup() }; } } : n === 'vue' ? { ref: (v) => ({ value: v }), computed: (fn) => ({ get value() { return fn(); } }) } : ext(n)),
    fetch: async () => ({ json: async () => ({ count: 7 }) }),
  });
  const s = m.useCounterStore.state;
  ok(m.useCounterStore.id === 'counter' && s.count.value === 0 && s.double.value === 0, 'ref → state，computed → getter');
  s.increment(3);
  ok(s.count.value === 3 && s.double.value === 6, '普通函数 → action，直接操作 ref');
  await s.fetchAndSet();
  ok(s.count.value === 7, '异步 action 写回 state');
});

await T('V3-051 getter 传参无法缓存（未改）', async () => {
  let cfg = null;
  const m = load('V3-051', ['useProductStore'], { require: (n) => (n === 'pinia' ? { defineStore: (id, c) => { cfg = c; return c; } } : ext(n)) });
  const s = cfg.state();
  ok(cfg.getters.total(s) === 350 && cfg.getters.total(s) === 350, '普通 getter 基于 state 计算');
  const fn = cfg.getters.getByPrice(s);
  ok(typeof fn === 'function' && fn(200).length === 1 && fn(0).length === 2, '传参 getter 返回函数，每次调用重新过滤（无法缓存）');
});

await T('V3-052 action 跨 store 与异步（未改）', async () => {
  let cfg = null;
  const m = load('V3-052', ['useOrderStore'], {
    require: (n) => (n === 'pinia' ? { defineStore: (id, c) => { cfg = c; return c; } } : n === './user' ? { useUserStore: () => ({ token: 'TOK' }) } : ext(n)),
    fetch: async (url, opts) => { fetched = [url, opts]; return { json: async () => ({ id: 'o1' }) }; },
  });
  let fetched = null;
  ok(m.useOrderStore && cfg.state().submitting === false, 'defineStore 注册 order store');
  const s = { ...cfg.state(), orders: [] };
  const submit = cfg.actions.submit;
  await submit.call(s, 'sku1');
  ok(fetched[0] === '/api/orders' && fetched[1].headers.token === 'TOK' && fetched[1].method === 'POST', 'action 内取其他 store 的 token 发请求');
  ok(s.orders[0] === 'o1' && s.submitting === false, 'await 后直接改 state 且 finally 复位 submitting');
});

await T('V3-053 Pinia 持久化（未改）', async () => {
  const plugins = []; let cfg = null;
  const store = {};
  const m = load('V3-053', ['pinia', 'useUserStore'], {
    require: (n) => (n === 'pinia' ? { createPinia: () => ({ use: (p) => plugins.push(p) }), defineStore: (id, c) => { cfg = c; return c; } } : n === 'pinia-plugin-persistedstate' ? 'PLUGIN' : ext(n)),
    localStorage: store,
  });
  ok(plugins[0] === 'PLUGIN' && m.pinia, 'createPinia 后注册持久化插件');
  ok(cfg.persist.key === 'user-store' && cfg.persist.pick.join() === 'token' && cfg.persist.storage === store, 'persist 配置：key / pick / storage');
  ok(cfg.state().token === '' && cfg.state().theme === 'light', 'state 初值');
});

H.done(15);
process.exit(0);
})();
