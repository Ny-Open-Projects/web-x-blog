// g169 行为断言 C 段：R19-117 ~ R19-368（15 张：4 张改动 R19-118、120、123、368 + 11 张未改的冒烟）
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
await T('R19-117 Profiler 定位慢渲染（未改）', async () => {
  const c = cap();
  const m = load('R19-117', ['App'], { require: (n) => (n === 'react' ? { Profiler: 'PROFILER', useCallback: (fn) => fn } : ext(n)), console: c, OrderList: 'ORDER' });
  const tree = m.App();
  ok(tree.type === 'PROFILER' && tree.props.id === 'OrderList' && typeof tree.props.onRender === 'function', 'Profiler 包住 OrderList 并注册 onRender');
  tree.props.onRender('OrderList', 'update', 20);
  tree.props.onRender('OrderList', 'update', 10);
  ok(c.logs.length === 1 && c.logs[0][0].includes('20.0ms'), 'actualDuration > 16ms 才告警（20ms 告警、10ms 不告警）');
});

await T('R19-118 并发更新点（修前 setResults 未声明，调用 onChange 即 ReferenceError）', async () => {
  let query = ''; const sets = []; const starts = []; let idx = 0;
  const ReactStub = { useDeferredValue: (v) => v, useState: (init) => { const i = idx++; return [i === 0 ? query : [], (v) => { sets.push([i, v]); if (i === 0) query = v; }]; }, useTransition: () => [false, (fn) => { starts.push(fn); fn(); }] };
  const m = load('R19-118', ['SearchBox'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), filterBigList: (q) => ['r:' + q] });
  idx = 0; const tree = m.SearchBox();
  ok(tree.type === 'input' && tree.props.value === '' && tree.props['data-pending'] === false, '输入框为高优先级更新点，isPending 初始 false');
  tree.props.onChange({ target: { value: 'ab' } });
  ok(sets.some((s) => s[0] === 0 && s[1] === 'ab') && sets.some((s) => s[0] === 1 && s[1][0] === 'r:ab'), '输入同步 setQuery，结果经 startTransition 写 setResults（修前该 setter 未定义）');
  ok(starts.length === 1, '只有结果侧进 transition，输入侧不包');
});

await T('R19-120 微前端集成（修前 getSharedToken 未定义，加载即 ReferenceError）', async () => {
  let apps = null; let startOpts = null; let rendered = null; let unmounted = 0;
  const m = load('R19-120', ['mount', 'unmount'], {
    require: (n) => (n === 'qiankun' ? { registerMicroApps: (a) => { apps = a; }, start: (o) => { startOpts = o; } } : n === 'react-dom/client' ? { createRoot: () => ({ render: (node) => { rendered = node; }, unmount: () => { unmounted++; } }) } : n === './auth' ? { getSharedToken: () => 'TOK' } : ext(n)),
    App: 'APP',
  });
  ok(apps && apps.length === 1 && apps[0].name === 'order-app' && apps[0].props.token === 'TOK', 'registerMicroApps 下发共享 token（修前 getSharedToken 未定义）');
  ok(startOpts.experimentalStyleIsolation === true, 'qiankun 开启 scoped 样式隔离');
  await m.mount({ container: { querySelector: () => '#root' } });
  ok(rendered && rendered.type === 'APP', '子应用 mount 用 createRoot 渲染 App');
  await m.unmount();
  ok(unmounted === 1, 'unmount 调 root.unmount() 释放资源');
});

await T('R19-121 Electron + React（未改）', async () => {
  const effects = []; let status = 'idle'; let updated = 0; let cleanup = null;
  const ReactStub = { useEffect: (fn) => effects.push(fn), useState: () => [status, (v) => { status = v; }] };
  const api = { onUpdaterEvent: (cb) => { cleanup = () => cb('idle'); api.cb = cb; return cleanup; }, invokeUpdate: () => { updated++; } };
  const m = load('R19-121', ['UpdaterBanner'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), window: { api } });
  ok(m.UpdaterBanner() === null, '初始 idle 不渲染横幅');
  effects[0]();
  ok(typeof api.cb === 'function' && typeof cleanup === 'function', 'effect 订阅 onUpdaterEvent，preload 返回 cleanup');
  api.cb('available'); status = 'available';
  const btn = m.UpdaterBanner();
  ok(btn && btn.type === 'button' && txt(btn) === '更新可用，立即安装', '状态变 available 后渲染按钮');
  btn.props.onClick();
  ok(updated === 1, '点击调 invokeUpdate');
});

await T('R19-122 RN/Web 共享逻辑（未改）', async () => {
  const calls = [];
  const store = { subscribe: (fn) => { calls.push(['sub', fn]); return () => calls.push(['unsub']); }, getState: () => ({ name: 'Wang' }), login: () => calls.push(['login']), logout: () => calls.push(['logout']) };
  const m = load('R19-122', ['useAuth'], { require: (n) => (n === 'react' ? { useSyncExternalStore: (sub, get) => ({ user: get(), login: store.login, logout: store.logout, subscribe: sub }) } : n === '../store/authStore' ? { authStore: store } : ext(n)) });
  const auth = m.useAuth();
  const name = auth.user && (auth.user.name || (auth.user.user && auth.user.user.name));
  ok(name === 'Wang' && typeof auth.login === 'function' && typeof auth.logout === 'function', 'useSyncExternalStore 订阅 authStore 并暴露 login/logout');
  auth.login(); auth.logout();
  ok(calls.some((c) => c[0] === 'login') && calls.some((c) => c[0] === 'logout'), '动作透传 store 方法（shared 层零平台依赖）');
});

await T('R19-123 组件库 package.json（修前顶层裸 JSON 对象，整块 SYNTAX）', async () => {
  const m = load('R19-123', ['pkg'], {});
  ok(m.pkg.name === '@acme/ui' && m.pkg.version === '0.0.0' && m.pkg.type === 'module', '用 JS 对象承载 package.json 内容（遵守 ES 语法）');
  ok(m.pkg.exports['.'].types === './dist/index.d.ts' && m.pkg.exports['./styles.css'] === './dist/styles.css', 'exports 约束入口与类型');
  ok(m.pkg.peerDependencies.react === '^19.0.0' && m.pkg.peerDependencies['react-dom'] === '^19.0.0', 'react/react-dom 交给宿主，避免双实例 Invalid hook call');
  ok(m.pkg.scripts.build.includes('--external react') && m.pkg.scripts.test === 'vitest run', 'tsup lib 构建 + vitest 测试脚本');
});

await T('R19-124 web-vitals 上报（未改）', async () => {
  const handlers = {}; const beacons = [];
  const vitals = {};
  for (const k of ['LCP', 'INP', 'CLS', 'TTFB', 'FCP']) vitals['on' + k] = (fn) => { handlers[k] = fn; };
  load('R19-124', [], { require: (n) => (n === 'web-vitals' ? vitals : n === './auth' ? { getUserId: () => 'u1' } : ext(n)), navigator: { sendBeacon: (u, body) => beacons.push([u, JSON.parse(body)]) }, location: { pathname: '/orders' } });
  ok(Object.keys(handlers).join() === 'LCP,INP,CLS,TTFB,FCP', '注册五项标准指标回调');
  handlers.LCP({ name: 'LCP', value: 1200, rating: 'good', id: 'm1' });
  ok(beacons[0][0] === '/api/vitals' && beacons[0][1].name === 'LCP' && beacons[0][1].value === 1200 && beacons[0][1].route === '/orders' && beacons[0][1].userId === 'u1', 'sendBeacon 上报指标 + 路由 + 用户维度');
  handlers.INP({ name: 'INP', value: 50, rating: 'needs-improvement', id: 'm2' });
  ok(beacons[1][1].rating === 'needs-improvement', 'INP 评分随指标上报');
});

await T('R19-125 CSS 方案选型（未改；同块多文件示意按源码核对）', async () => {
  const code = block('R19-125').code;
  ok(code.includes('rounded-md bg-blue-500 px-4 py-2 text-white hover:bg-blue-600'), 'Tailwind：原子类直接写在 className');
  ok(code.includes("import styles from './Card.module.css'") && code.includes('className={styles.card}'), 'CSS Modules：编译期作用域类名');
  ok(code.includes('createTheme') && code.includes('零运行时') === false || code.includes('构建期生成'), 'vanilla-extract：构建期产出 CSS');
  ok(code.includes('styled-components') && code.includes('RSC'), '运行时 CSS-in-JS 在 RSC 下有客户端成本');
});

await T('R19-126 React / Solid / Svelte 概念对比（未改）', async () => {
  let count = 0;
  const m = load('R19-126', ['CounterReact'], { require: (n) => (n === 'react' ? { useState: (init) => [count, (v) => { count = typeof v === 'function' ? v(count) : v; }] } : ext(n)) });
  const btn = m.CounterReact();
  ok(btn.type === 'button' && txt(btn) === '0', 'React 示例：按钮读快照值 0');
  btn.props.onClick();
  ok(count === 1, 'setCount 触发重渲染后才看到新值（每次渲染是快照）');
});

await T('R19-128 immer 结构共享（未改）', async () => {
  const produced = [];
  const share = (orig, clone) => { if (!orig || !clone || typeof orig !== 'object' || typeof clone !== 'object') return clone; if (JSON.stringify(orig) === JSON.stringify(clone)) return orig; for (const k in clone) clone[k] = share(orig[k], clone[k]); return clone; };
  const immer = { produce: (base, recipe) => { const draft = JSON.parse(JSON.stringify(base)); recipe(draft); const next = share(base, draft); produced.push(next); return next; } };
  const m = load('R19-128', ['baseState', 'nextState', 'todosReducer'], { require: (n) => (n === 'immer' ? immer : ext(n)) });
  ok(m.nextState !== m.baseState && m.nextState[0] === m.baseState[0] && m.nextState[1] !== m.baseState[1], '只复制改动路径：顶层与第 2 项变，未改的第 1 项引用不变');
  ok(m.nextState[1].name === 'B', 'draft 直接改名字产出新树');
  const s0 = { byId: { t1: { tags: ['a', 'b'] } }, other: { keep: 1 } };
  const s1 = m.todosReducer(s0, { type: 'renameTag', id: 't1', old: 'a', next: 'c' });
  ok(s1 !== s0 && s1.other === s0.other && s1.byId.t1.tags.join() === 'c,b', 'reducer 改深层字段时兄弟节点引用保持（memo 不失效）');
  ok(m.todosReducer(s0, { type: 'unknown' }) === s0, '未知 action 返回原 state');
});

await T('R19-129 依赖治理（未改；import.meta 在 vm 里不可用，按源码核对）', async () => {
  const code = block('R19-129').code;
  ok(code.includes('source-map-explorer') && code.includes('visualizer'), 'Bundle 体检工具：找体积元凶与重复打包');
  ok(code.includes('npm ls react') && code.includes('Invalid hook call'), '单实例红线：全树一个 React，多实例导致 Invalid hook call');
  ok(code.includes('shamefully-hoist=false'), 'pnpm 严格隔离治理幽灵依赖');
  ok(code.includes('import.meta.env.DEV') && code.includes('rendererCount > 1') && code.includes('检测到多个 React 实例'), '开发期检测 renderers 数量并对双实例告警');
});

await T('R19-133 手写 useRef（修前 Timer 没返回 timerRef，a.timerRef===b.timerRef 恒为 undefined）', async () => {
  const mini = { currentFiber: null, hookIndex: 0 };
  mini.render = (fiber) => { mini.currentFiber = fiber; mini.hookIndex = 0; fiber.output = fiber.Component(); };
  mini.useState = (init) => {
    const f = mini.currentFiber; const i = mini.hookIndex++;
    if (f.hooks[i] === undefined) f.hooks[i] = typeof init === 'function' ? init() : init;
    const set = (v) => { f.hooks[i] = typeof v === 'function' ? v(f.hooks[i]) : v; if (f.output) f.output = f.Component(); };
    return [f.hooks[i], set];
  };
  const ivs = []; let cleared = 0;
  const m = load('R19-133', ['useRef', 'Timer'], {
    require: (n) => (n === './mini-react' ? mini : ext(n)),
    setInterval: (fn, ms) => { ivs.push([fn, ms]); return 7; },
    clearInterval: (id) => { if (id === 7) cleared++; },
    console: { log: () => {} },
  });
  const fiber = { Component: m.Timer, hooks: [], output: null };
  mini.render(fiber); const a = fiber.output;
  mini.render(fiber); const b = fiber.output;
  ok(a.timerRef && a.timerRef === b.timerRef && a.timerRef.current === null, '跨两次渲染返回同一个 ref 盒子（修前没返回 timerRef，验证恒真）');
  a.start();
  ok(a.timerRef.current === 7 && ivs.length === 1 && ivs[0][1] === 1000 && a.start() === undefined && ivs.length === 1, 'start 存定时器 id 且防重复启动');
  a.stop();
  ok(cleared === 1 && a.timerRef.current === null, 'stop 清定时器并复位（改 current 不触发渲染）');
});

await T('R19-239 Action + useOptimistic 点赞按钮（未改）', async () => {
  let optimistic = null; const starts = []; const likes = [];
  const m = load('R19-239', ['LikeButton'], {
    useOptimistic: (base, up) => { optimistic = up; return [base, (d) => likes.push(d)]; },
    useTransition: () => [null, (fn) => { starts.push(fn); }],
    toast: (s) => likes.push(s),
    likeAction: async (id) => ({ ok: id === 'p1' }),
  });
  const btn = m.LikeButton({ postId: 'p1', likes: 5, likeAction: async () => ({ ok: true }) });
  ok(btn.type === 'button' && txt(btn).includes('5') && btn.props.className === '', '初态显示服务端 likes 且无 active 高亮');
  btn.props.onClick();
  ok(starts.length === 1 && optimistic(5, 1) === 6 && optimistic(0, -1) === 0, 'startTransition 包 Action：乐观更新是纯函数且下限 0');
  await starts[0](); await flush(5);
  ok(likes.length === 1 && likes[0] === 1, 'Action 内 addOptimistic(1) 生效，成功时无需 toast');
});

await T('R19-363 Server Functions 序列化边界（未改；jsx 块内混 TS 类型注解，按源码核对）', async () => {
  const code = block('R19-363').code;
  ok(code.includes("'use server'") && code.includes('export async function createOrder'), 'server.ts 导出 Server Function');
  ok(code.includes('OrderSchema.parse(Object.fromEntries(fd))') && code.includes('checkAuth()'), 'Server Function 是公开端点：参数校验 + 鉴权');
  ok(code.includes('db.orders.create(data)') && code.includes("revalidatePath('/orders')"), '落库后 revalidatePath 触发重新渲染');
  ok(code.includes('<form action={createOrder}>') && code.includes('name="sku"'), '客户端 form action 渐进增强');
});

await T('R19-368 并发边界：输入同步（修前 JSX 属性裸写在模块顶层，整块 SYNTAX）', async () => {
  const starts = []; const sets = [];
  const m = load('R19-368', ['BadInput', 'GoodInput'], {
    useTransition: () => [false, (fn) => { starts.push(fn); }],
    useDeferredValue: (v) => 'deferred:' + v,
  });
  const setQuery = (v) => sets.push(v);
  const bad = m.BadInput({ query: 'a', setQuery });
  const good = m.GoodInput({ query: 'b', setQuery });
  bad.props.onChange({ target: { value: 'x' } });
  ok(sets.length === 0 && starts.length === 1, '反模式：输入 setState 被塞进 startTransition，输入延迟');
  starts[0]();
  ok(sets[0] === 'x', 'transition 完成后才更新，输入滞后');
  good.props.onChange({ target: { value: 'y' } });
  ok(sets[1] === 'y' && starts.length === 1, '正解：输入同步 setQuery，不进 transition');
  ok(good.props['data-deferred'] === 'deferred:b', '列表侧才用 useDeferredValue 延迟');
});

H.done(15);
process.exit(0);
})();
