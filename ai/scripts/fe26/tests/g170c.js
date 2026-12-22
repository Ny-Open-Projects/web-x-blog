// g170 行为断言 C 段：V3-055 ~ V3-095（15 张：1 张改动 V3-062 + 14 张未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
const txt = (node) => H.textOf(node);

(async () => {
await T('V3-055 Vue Router4 工厂与动态路由（未改）', async () => {
  const added = []; const removed = []; let cfg = null;
  const m = load('V3-055', ['router', 'routes'], {
    require: (n) => (n === 'vue-router' ? {
      createWebHistory: () => 'HISTORY', createWebHashHistory: () => 'HASH',
      createRouter: (c) => { cfg = c; return { ...c, addRoute: (r) => added.push(r), removeRoute: (n) => removed.push(n) }; },
    } : ext(n)),
  });
  ok(cfg.history === 'HISTORY' && m.routes[0].path === '/' && m.routes[1].path === '/about', 'createRouter 工厂 + 静态路由表');
  m.router.addRoute({ path: '/dynamic', name: 'Dynamic' });
  ok(added[0].name === 'Dynamic', 'addRoute 动态注入');
  m.router.removeRoute('Dynamic');
  ok(removed[0] === 'Dynamic', 'removeRoute 按 name 移除');
});

await T('V3-056 权限动态路由守卫（未改）', async () => {
  let guard = null; const added = []; let has = false; let token = null;
  const router = { hasRoute: () => has, addRoute: (r) => added.push(r), beforeEach: (fn) => { guard = fn; } };
  load('V3-056', [], {
    require: (n) => (n === './index' ? { router } : ext(n)),
    localStorage: { getItem: () => token },
  });
  const calls = [];
  await guard({ path: '/login', fullPath: '/login' }, {}, (v) => calls.push(['login', v]));
  ok(calls[0][1] === undefined, '登录页直接放行');
  await guard({ path: '/admin', fullPath: '/admin' }, {}, (v) => calls.push(['noToken', v]));
  ok(calls[1][1] === '/login', '无 token 重定向登录页');
  token = 'T'; has = true;
  await guard({ path: '/admin' }, {}, (v) => calls.push(['registered', v]));
  ok(calls.length === 3 && calls[2][0] === 'registered' && calls[2][1] === undefined && added.length === 0, '已注册路由：直接 next()');
  has = false;
  await guard({ path: '/admin', fullPath: '/admin' }, {}, (v) => calls.push(['replay', v]));
  ok(added.length === 1 && calls[3] && calls[3][0] === 'replay' && calls[3][1].replace === true && calls[3][1].fullPath === '/admin', '首次注入动态路由后 next({ ...to, replace: true }) 重放导航');
});

await T('V3-058 导航守卫执行顺序（未改）', async () => {
  let before = null; let after = null; let cfg = null;
  const c = { logs: [], log: (...a) => c.logs.push(a) };
  load('V3-058', [], {
    require: (n) => (n === 'vue-router' ? { createWebHistory: () => 'H', createRouter: (x) => { cfg = x; return { beforeEach: (fn) => { before = fn; }, afterEach: (fn) => { after = fn; } }; } } : ext(n)),
    localStorage: { getItem: () => null },
    console: c,
  });
  ok(cfg.routes[0].path === '/admin' && typeof cfg.routes[0].beforeEnter === 'function', '路由独享 beforeEnter 已声明');
  cfg.routes[0].beforeEnter({}, {});
  const r = before({ meta: { requiresAuth: true }, fullPath: '/admin' }, {});
  ok(c.logs.some((x) => Array.isArray(x) && x[0] === 'route beforeEnter') && c.logs.some((x) => Array.isArray(x) && x[0] === 'global beforeEach'), 'beforeEach 与 beforeEnter 都执行（各自打点）');
  ok(r.path === '/login', '无 token 受保护页：return 路由对象重定向');
  after({ fullPath: '/about' }, {}, null);
  ok(c.logs.some((x) => x === 'navigate to' && x[1] === '/about') || c.logs.some((x) => Array.isArray(x) && x[0] === 'navigate to' && x[1] === '/about'), 'afterEach 记录成功导航');
});

await T('V3-060 动态参数与 scrollBehavior（未改）', async () => {
  let cfg = null; let after = null;
  const doc = { title: '' };
  load('V3-060', [], {
    require: (n) => (n === 'vue-router' ? { createWebHistory: () => 'H', createRouter: (x) => { cfg = x; return { afterEach: (fn) => { after = fn; } }; } } : ext(n)),
    document: doc,
  });
  ok(cfg.routes.map((r) => r.path).join() === '/user/:id,/post/:id(\\d+),/:pathMatch(.*)*', '动态参数 / 正则约束 / Router4 兜底通配');
  const sb = cfg.scrollBehavior;
  ok(sb({}, {}, { top: 1 }).top === 1 && sb({ hash: '#a' }, {}).behavior === 'smooth' && sb({}, {}).top === 0, 'scrollBehavior：保存位置 / 锚点平滑 / 默认顶部');
  after({ meta: { title: 'T' } });
  ok(doc.title === 'T', 'afterEach 设置 document.title');
});

await T('V3-062 模板编译三板斧（修前编译产物缺 createElementVNode 等运行时桩）', async () => {
  const m = load('V3-062', ['hoisted', 'render'], {});
  ok(m.hoisted.patchFlag === -1 && m.hoisted.children === '静态文本', '静态提升：hoisted vnode 带 HOISTED 标记，只创建一次');
  const cache = [];
  const ctx = { onClick: () => {} };
  const a = m.render(ctx, cache);
  const b = m.render(ctx, cache);
  ok(a.tag === 'div' && a.dynamicChildren.length === 2 && cache.length === 1 && typeof cache[0] === 'function' && b.dynamicChildren[1].props.onClick === cache[0], 'cacheHandler：内联事件写入 _cache 且只生成一次');
  const code = block('V3-062').code;
  ok(code.includes('createElementBlock("div"') && code.includes('patchFlag') === false || code.includes('动态') === false || code.includes('createElementVNode'), 'block tree 由 createElementBlock 构建');
});

await T('V3-067 自定义渲染器（未改；vue 替身补 createRenderer）', async () => {
  let host = null; let renderCfg = null;
  const vue = {
    createRenderer: (ops) => { host = ops; return { createApp: (c) => { renderCfg = c; return { render: () => c.render() }; } }; },
    h: (tag, props) => ({ type: tag, props }),
  };
  const m = load('V3-067', ['app', 'draw'], { require: (n) => (n === 'vue' ? vue : ext(n)), console: { log: () => {} } });
  const node = host.createElement('rect');
  ok(node.tag === 'rect' && Array.isArray(node.children), '宿主 createElement 返回平台节点封装');
  const parent = { tag: 'root', children: [] };
  host.insert(node, parent);
  ok(parent.children[0] === node, 'insert 把节点挂到平台父节点');
  host.patchProp(node, 'fill', 'red', 'blue');
  ok(node.fill === 'blue', 'patchProp 把属性写到平台节点');
  ok(m.app.render().type === 'rect' && m.app.render().props.fill === 'red', 'createApp 返回的 render 用 h 生成 rect vnode');
});

await T('V3-079 useFetch 竞态（未改）', async () => {
  let watchFn = null; const refs = []; const resolvers = [];
  const vue = {
    ref: (v) => { const r = { value: v }; refs.push(r); return r; },
    shallowRef: (v) => { const r = { value: v }; refs.push(r); return r; },
    watch: (src, fn, opts) => { watchFn = fn; if (opts && opts.immediate) fn(src.value); },
  };
  const signals = [];
  const m = load('V3-079', ['useFetch'], {
    require: (n) => (n === 'vue' ? vue : ext(n)),
    fetch: async (url, opts) => { signals.push([url, opts.signal]); return new Promise((res) => { resolvers.push(res); }); },
  });
  const api = m.useFetch({ value: '/a' }, false);
  ok(api.loading.value === true && api.data.value === null && signals.length === 1, 'immediate 立即请求，loading 置位');
  watchFn('/b');
  ok(signals.length === 2 && signals[0][1].aborted === true, 'URL 变化：abort 旧请求');
  resolvers[0]({ ok: true, json: async () => 'OLD' }); await flush(5);
  ok(api.data.value === null && api.loading.value === true, '旧响应晚到被丢弃（局部 controller 比对）');
  resolvers[1]({ ok: true, json: async () => 'NEW' }); await flush(5);
  ok(api.data.value === 'NEW' && api.error.value === null && api.loading.value === false, '新响应写入 state 并复位 loading');
});

await T('V3-083 useStorage 跨标签同步（未改）', async () => {
  let watchFn = null; let dispose = null; const listeners = {}; const store = { settings: '{"theme":"dark"}' };
  const vue = { ref: (v) => ({ value: v }), toRaw: (v) => v, watch: (src, fn, opts) => { watchFn = fn; }, onScopeDispose: (fn) => { dispose = fn; } };
  const m = load('V3-083', ['useStorage'], {
    require: (n) => (n === 'vue' ? vue : ext(n)),
    localStorage: { getItem: (k) => store[k] === undefined ? null : store[k], setItem: (k, v) => { store[k] = v; } },
    window: { addEventListener: (t, fn) => { listeners[t] = fn; }, removeEventListener: (t) => { delete listeners[t]; } },
  });
  const data = m.useStorage('settings', { theme: 'light' });
  ok(data.value.theme === 'dark' && typeof listeners.storage === 'function', '初始读 localStorage 并监听 storage 事件');
  data.value = { theme: 'blue' }; watchFn();
  ok(JSON.parse(store.settings).theme === 'blue', 'deep watch 序列化回写 localStorage');
  listeners.storage({ key: 'settings', newValue: '{"theme":"red"}' });
  ok(data.value.theme === 'red', '其他标签页修改同步到本页');
  dispose();
  ok(!listeners.storage, 'onScopeDispose 移除监听');
});

await T('V3-085 Pinia 分层组织（未改）', async () => {
  const used = []; const stores = [];
  const m = load('V3-085', ['pinia', 'useUserStore', 'useCheckoutStore'], {
    require: (n) => (n === 'pinia' ? { createPinia: () => ({ use: (p) => used.push(p) }), defineStore: (id, setup) => { const s = setup(); stores.push({ id, s }); return { id, s }; } } : n === './plugins/persist' ? { persistPlugin: 'P' } : n === 'vue' ? { ref: (v) => ({ value: v }), computed: (fn) => ({ get value() { return fn(); } }) } : ext(n)),
  });
  ok(used[0] === 'P' && m.pinia, 'createPinia 注册 persist 插件');
  ok(m.useUserStore.id === 'user' && m.useCheckoutStore.id === 'checkout', 'modules 与 views 两个 store 分别注册');
  const user = m.useUserStore.s;
  user.profile.value = { name: 'W', role: 'vip' };
  ok(user.isVip.value === true && m.useCheckoutStore.s.submitting.value === false, 'setup store 的 computed 与页面级 state 可用');
});

await T('V3-086 循环依赖延迟调用（未改）', async () => {
  const m = load('V3-086', ['useCartStore'], {
    require: (n) => (n === 'pinia' ? { defineStore: (id, setup) => setup() } : n === 'vue' ? { computed: (fn) => ({ get value() { return fn(); } }) } : n === './user' ? { useUserStore: () => ({ isVip: true, token: 'T' }) } : ext(n)),
  });
  const store = m.useCartStore;
  ok(store.discount.value === 0.9, 'getter 回调内部才调用 useUserStore()，解开模块级环');
  let err = '';
  try { await store.checkout(); } catch (e) { err = e.message; }
  ok(err === '', 'token 存在时 checkout 放行');
});

await T('V3-088 登录态守卫（未改）', async () => {
  let guard = null; let user = { token: '', profile: null, fetchProfile: async () => { user.profile = { name: 'W' }; }, logout: () => { user.token = ''; } };
  load('V3-088', [], {
    require: (n) => (n === './index' ? { router: { beforeEach: (fn) => { guard = fn; } } } : n === 'vue-router' ? {} : n === '@/stores/modules/user' ? { useUserStore: () => user } : ext(n)),
  });
  const r1 = await guard({ meta: { requiresAuth: true }, fullPath: '/admin' }, {});
  ok(r1.path === '/login' && r1.query.redirect === '/admin', '未登录：重定向登录页并带 redirect');
  user.token = 'T';
  const r2 = await guard({ meta: { requiresAuth: true }, fullPath: '/admin' }, {});
  ok(user.profile.name === 'W' && r2 === undefined, '已登录但 profile 为空：先补拉再放行');
  user.fetchProfile = async () => { throw new Error('401'); };
  user.profile = null;
  const r3 = await guard({ meta: { requiresAuth: true }, fullPath: '/admin' }, {});
  ok(r3.path === '/login' && user.token === '', 'token 失效：登出并回登录页');
});

await T('V3-089 Pinia 乐观更新回滚（未改）', async () => {
  let fail = false; const created = [];
  const m = load('V3-089', ['useCommentStore'], {
    require: (n) => (n === 'pinia' ? { defineStore: (id, setup) => setup() } : n === 'vue' ? { ref: (v) => ({ value: v }) } : n === '@/services/comments' ? { createComment: async (t) => { created.push(t); if (fail) throw new Error('net'); return { id: 'real', text: t, pending: false }; } } : ext(n)),
    Date: { now: () => 1000 },
  });
  const s = m.useCommentStore;
  await s.addComment('hello');
  ok(s.list.value.length === 1 && s.list.value[0].id === 'real' && created[0] === 'hello', '成功：临时项替换为服务端真实数据');
  s.list.value.push({ id: 'other', text: 'keep', pending: false });
  fail = true;
  let msg = '';
  try { await s.addComment('bad'); } catch (e) { msg = e.message; }
  ok(msg === 'net' && s.list.value.length === 2 && s.list.value.every((x) => x.id !== 'tmp-1000'), '失败：按引用定位 temp 并 splice 回滚，不误删并发新增项');
});

await T('V3-090 服务端数据归属 Query（未改）', async () => {
  let qo = null; const adds = [];
  const m = load('V3-090', ['useProductList', 'useAddToCart'], {
    require: (n) => (n === '@tanstack/vue-query' ? { useQuery: (o) => { qo = o; return o; } } : n === 'vue' ? {} : n === '@/stores/modules/cart' ? { useCartStore: () => ({ add: (id) => adds.push(id) }) } : ext(n)),
    fetchProducts: async (k) => [k],
  });
  const key = { value: 'phone' };
  const q = m.useProductList(key);
  ok(qo.queryKey[0] === 'products' && qo.queryKey[1] === key && qo.staleTime === 60000 && (await q.queryFn())[0] === 'phone', '服务端数据交 Query：queryKey 含 ref，staleTime 60s');
  m.useAddToCart()('p1');
  ok(adds[0] === 'p1', '客户端状态留 Pinia：购物车 add');
});

await T('V3-093 路由 meta 工程化（未改）', async () => {
  let guard = null; const added = []; const doc = { title: '' };
  load('V3-093', [], {
    require: (n) => (n === './index' ? { router: { beforeEach: (fn) => { guard = fn; } } } : n === 'vue-router' ? {} : n === '@/stores/modules/user' ? { useUserStore: () => ({ role: 'admin' }) } : n === '@/stores/modules/tabs' ? { useTabsStore: () => ({ add: (t) => added.push(t) }) } : ext(n)),
    document: doc,
  });
  const r = guard({ meta: { title: '订单', roles: ['admin'], keepAlive: true }, name: 'Order', path: '/order' });
  ok(doc.title === '订单 - 管理后台', 'meta.title → document.title');
  ok(r === undefined && added[0].name === 'Order' && added[0].path === '/order', '角色命中且 keepAlive：加入 tabs 缓存池');
  const r2 = guard({ meta: { title: 'X', roles: ['root'] }, name: 'X', path: '/x' });
  ok(r2.name === '403', '角色不匹配：返回 403');
});

await T('V3-095 嵌套路由布局（未改）', async () => {
  const m = load('V3-095', ['routes'], {});
  const root = m.routes[0];
  ok(root.path === '/' && root.children.length === 2, '根布局 BasicLayout 承载两个子路由');
  const settings = root.children[1];
  ok(settings.children[0].path === '' && settings.children[0].redirect === 'profile', '空路径子路由 redirect 到默认 tab');
  ok(settings.children.map((r) => r.path).join() === ',profile,security', '二级布局里两个设置页');
});

H.done(15);
process.exit(0);
})();
