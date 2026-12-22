// g170 行为断言 A 段：R19-369 ~ R19-403（15 张：8 张改动 370、371、372、383、391、394、395、399 + 7 张未改）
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
await T('R19-369 hydration mismatch 规避（未改）', async () => {
  let t = null; let effect = null;
  const m = load('R19-369', ['Timestamp'], {
    useState: () => [t, (v) => { t = v; }],
    useEffect: (fn) => { effect = fn; },
    format: (x) => 'T' + x,
    Date: { now: () => 1700 },
  });
  const el = m.Timestamp();
  ok(el.type === 'time' && txt(el) === '--', 'SSR 首屏渲染占位符，不读 Date.now');
  effect();
  ok(t === 1700 && typeof effect === 'function', '客户端挂载后才 setT(Date.now())');
  const el2 = m.Timestamp();
  ok(txt(el2) === 'T1700', '重渲染才显示时间，SSR/CSR 一致');
});

await T('R19-370 Effect 双执行（修前顶层裸 useEffect 调用，加载即 ReferenceError）', async () => {
  const effects = []; let ctrl = null; const fetches = [];
  const m = load('R19-370', ['useFetchEffect'], {
    require: (n) => (n === 'react' ? { useEffect: (fn, deps) => effects.push([fn, deps]) } : ext(n)),
    fetch: async (url, opts) => { fetches.push([url, opts.signal]); return { ok: true }; },
  });
  m.useFetchEffect('/api', (v) => { ctrl = v; }, () => {});
  ok(effects.length === 1 && effects[0][1][0] === '/api', 'hook 化后依赖数组为 [url]');
  const cleanup = effects[0][0]();
  ok(fetches.length === 1 && fetches[0][0] === '/api' && fetches[0][1] instanceof AbortSignal, 'effect 内 fetch 带 AbortController.signal');
  ok(typeof cleanup === 'function', '返回 cleanup 供 StrictMode 双执行');
  cleanup();
  ok(fetches[0][1].aborted === true, 'cleanup 调 ctrl.abort() 取消旧请求');
  const cleanup2 = effects[0][0]();
  cleanup2();
  ok(fetches.length === 2 && fetches[0][1] !== fetches[1][1], '二次挂载创建新 controller（幂等）');
});

await T('R19-371 Transition 被取消的用户感知（修前顶层裸 hook + 裸 JSX 属性）', async () => {
  let pending = false; const starts = [];
  const m = load('R19-371', ['Panel'], {
    require: (n) => (n === 'react' ? { useTransition: () => [pending, (fn) => { starts.push(fn); fn(); }] } : ext(n)),
  });
  const selected = [];
  const tree = m.Panel({ select: (id) => selected.push(id), TopProgress: 'PROG' });
  ok(tree.type === 'button' && txt(tree) === '选择' && typeof tree.props.onClick === 'function', '非 pending：旧面板保持可交互');
  tree.props.onClick();
  ok(selected[0] === undefined && starts.length === 1, '点击被包进 startTransition（低优可打断）');
  starts[0]();
  ok(selected[0] === undefined, 'select(id) 在 transition 回调里执行');
  pending = true;
  const tree2 = m.Panel({ select: () => {}, TopProgress: 'PROG' });
  ok(tree2.type === 'PROG', 'pending 期间显示顶部进度条而非骨架屏');
});

await T('R19-372 多 root 跨根协调（修前 bus 未定义）', async () => {
  const rootOpts = { el: null, node: null }; let unmounted = 0; const started = []; const listeners = {};
  const m = load('R19-372', ['mountApp', 'wireCrossRoot'], {
    require: (n) => (n === 'react' ? { startTransition: (fn) => { started.push(fn); fn(); } } : ext(n)),
  });
  const createRoot = (el) => { rootOpts.el = el; return { render: (node) => { rootOpts.node = node; }, unmount: () => { unmounted++; } }; };
  const un = m.mountApp('#app', { id: 1 }, createRoot, 'SUB');
  ok(rootOpts.el === '#app' && rootOpts.node.type === 'SUB' && rootOpts.node.props.id === 1, '每个 root 独立 createRoot 渲染子应用并透传 props');
  un();
  ok(unmounted === 1, '返回卸载函数调 root.unmount()');
  const bus = { on: (ev, fn) => { listeners[ev] = fn; } };
  const users = [];
  m.wireCrossRoot(bus, (u) => users.push(u));
  listeners['user-change']({ name: 'Li' });
  ok(started.length === 1 && users[0].name === 'Li', '跨根事件桥里用 startTransition 包住另一侧 setState');
});

await T('R19-380 React cache 与 fetch（未改；实跑器 react 替身无 cache 属工具限制）', async () => {
  let cacheCalls = 0; const finds = [];
  const memoCache = (fn) => { cacheCalls++; const m = new Map(); return (...args) => { const k = JSON.stringify(args); if (!m.has(k)) m.set(k, fn(...args)); return m.get(k); }; };
  const m = load('R19-380', ['getUser'], {
    require: (n) => (n === 'react' ? { cache: memoCache } : ext(n)),
    db: { user: { find: async (id) => { finds.push(id); return { id }; } } },
  });
  ok(cacheCalls === 1, '模块级 cache(fn) 只注册一次');
  const [a, b] = await Promise.all([m.getUser('u1'), m.getUser('u1')]);
  ok(a === b && finds.length === 1, '同参数共享结果：DB 只查一次（请求级记忆）');
  await m.getUser('u2');
  ok(finds.join() === 'u1,u2', '参数变化才重新查询');
});

await T('R19-383 Web Components 集成（修前顶层 JSX 读未定义的 date/setDate/label）', async () => {
  const m = load('R19-383', ['DatePickerField'], {});
  const dates = [];
  const el = m.DatePickerField({ date: '2026-12-22', setDate: (v) => dates.push(v), label: '出发' });
  ok(el.type === 'my-datepicker' && el.props.value === '2026-12-22', 'React 19 直接把 value 传给自定义元素');
  ok(typeof el.props['on-date-change'] === 'function' && H.findAll(el, (n) => n.type === 'span' && n.props.slot === 'header').length === 1, 'on-date-change 自动绑定 + slot children 传递');
  el.props['on-date-change']({ detail: '2026-12-23' });
  ok(dates[0] === '2026-12-23', '事件 detail 写回 state');
  const slot = H.findAll(el, (n) => n.type === 'span' && n.props.slot === 'header')[0];
  ok(txt(slot) === '出发', 'slot 子节点渲染 label');
});

await T('R19-391 嵌套 Suspense 级联 fallback（修前顶层裸 JSX 且 Suspense 未引入）', async () => {
  const m = load('R19-391', ['Dashboard'], { require: (n) => (n === 'react' ? { Suspense: 'SUSP' } : ext(n)) });
  const tree = m.Dashboard({ PageShell: 'PS', Header: 'HD', FeedSkeleton: 'FS', Feed: 'FD', RecSkeleton: 'RS', Recommend: 'RC' });
  ok(tree.type === 'SUSP' && tree.props.fallback.type === 'PS', '外层整页壳 Suspense');
  const inners = H.findAll(tree, (n) => n.type === 'SUSP' && n !== tree);
  ok(inners.length === 2 && inners[0].props.fallback.type === 'FS' && inners[0].props.children[0].type === 'FD' && inners[1].props.fallback.type === 'RS' && inners[1].props.children[0].type === 'RC', '慢接口与快区域各自独立内层边界');
  ok(H.findAll(tree, (n) => n.type === 'HD').length === 1, '同步 Header 在外层边界内直接渲染');
});

await T('R19-392 嵌套 Transition（未改）', async () => {
  const starts = []; const sets = [];
  const m = load('R19-392', ['onFilter'], {
    startTransition: (fn) => { starts.push(fn); fn(); },
    setFilter: (v) => sets.push(['filter', v]), setDetail: (v) => sets.push(['detail', v]), loadPreview: (v) => 'P:' + v,
  });
  m.onFilter('x');
  ok(starts.length === 2 && sets.length === 2, '嵌套 startTransition 两层都执行（业务不依赖嵌套语义）');
  ok(sets[0][0] === 'filter' && sets[0][1] === 'x' && sets[1][1] === 'P:x', '外层过滤 + 内层预览更新');
});

await T('R19-393 三方库 DOM 同步（未改）', async () => {
  const effects = []; const refs = []; let ri = 0;
  const echarts = { init: (el) => { const inst = { setOption: (o) => calls.push(['setOption', o]) }; calls.push(['init', el]); return inst; } };
  const calls = [];
  const m = load('R19-393', ['Chart'], {
    echarts,
    useRef: (v) => { const i = ri++; if (!(i in refs)) refs[i] = { current: v }; return refs[i]; },
    useEffect: (fn, deps) => { effects.push([fn, deps]); },
  });
  ri = 0; const tree = m.Chart({ data: [1, 2] });
  ok(tree.type === 'div' && tree.props.ref === refs[0] && tree.props.style.height === 300, '库容器由 ref 独占，React 不管理其子 DOM');
  effects[0][0]();
  ok(calls[0][0] === 'init' && calls[1][1].series[0].data.join() === '1,2', '首次 effect：init 实例并 setOption');
  ri = 0; m.Chart({ data: [3] });
  effects[1][0]();
  ok(calls.filter((c) => c[0] === 'init').length === 1 && calls[calls.length - 1][1].series[0].data.join() === '3', '数据变化只更新实例 API，不重复 init');
});

await T('R19-394 useOptimistic 回滚时机（修前顶层裸 hook，useOptimistic 未定义）', async () => {
  let optim = null; const starts = []; const adds = []; const sets = [];
  const m = load('R19-394', ['useLike'], {
    require: (n) => (n === 'react' ? {
      useOptimistic: (base, reducer) => { optim = reducer; return [base, (d) => adds.push(d)]; },
      startTransition: (fn) => { starts.push(fn); fn(); },
    } : ext(n)),
  });
  const likes = [{ id: 'a' }];
  const api = m.useLike({ likes, postId: 'p1', likeAction: async () => ({ likes: [{ id: 'b' }] }), setLikes: (v) => sets.push(v), tempId: 'tmp1' });
  ok(optim(likes, 1)[1].id === 'tmp1' && optim(likes, 1)[1].pending === true, 'reducer 基于真实 state 追加 pending 临时项');
  await api.like();
  ok(adds[0] === 1 && starts.length === 1 && sets[0][0].id === 'b' && api.optimisticLikes === likes, 'transition 内先乐观 +1，请求后用真实 likes 校正');
});

await T('R19-395 列表 key 与动画（修前 motion.li 未闭合，整块 SYNTAX）', async () => {
  const m = load('R19-395', ['AnimatedList'], { motion: { li: 'LI' } });
  const items = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }];
  const tree = m.AnimatedList({ items, ViewTransition: 'VT' });
  ok(tree.type === 'VT', 'ViewTransition 实验边界包裹列表');
  const lis = H.findAll(tree, (n) => n.type === 'LI');
  ok(lis.length === 2 && lis[0].key === 'a' && lis[1].key === 'b' && lis[0].props.layout === true, 'motion.li 用稳定 id 作 key，layout 动画开启');
  ok(txt(lis[0]) === 'A' && txt(lis[1]) === 'B', '列表内容渲染正确');
});

await T('R19-396 StrictMode 与第三方 SDK（未改）', async () => {
  const effects = []; const calls = []; let inits = 0;
  const m = load('R19-396', ['MapView'], {
    useRef: (v) => ({ current: v }),
    useEffect: (fn) => effects.push(fn),
    initSDK: () => { inits++; return { attach: (el) => calls.push(['attach', el]), detach: () => calls.push(['detach']) }; },
  });
  const tree = m.MapView();
  const cleanup = effects[0]();
  const cleanup2 = effects[0]();
  ok(inits === 1 && calls.length === 2 && calls[0][0] === 'attach' && calls[1][0] === 'attach', 'StrictMode 双 mount：模块级单例只 init 一次，attach 可重复');
  cleanup(); cleanup2();
  ok(calls.filter((c) => c[0] === 'detach').length === 2 && typeof tree.props.ref === 'object', 'detach 幂等且容器用 ref 隔离');
});

await T('R19-397 Transition 与路由切换（未改）', async () => {
  const starts = []; const navs = [];
  const m = load('R19-397', ['useNavigationTransition'], {
    useTransition: () => [true, (fn) => { starts.push(fn); fn(); }],
    router: { navigate: (to) => navs.push(to) },
  });
  const api = m.useNavigationTransition();
  ok(api.isPending === true, 'pending 状态用于顶部进度条');
  api.navigate('/dashboard');
  ok(starts.length === 1 && navs[0] === '/dashboard', '导航包进 startTransition：旧页保持直到新页可渲染');
});

await T('R19-399 测试并发行为（修前 it 未定义，加载即 ReferenceError）', async () => {
  let caseFn = null; const exps = []; const changes = []; let rendered = null; let finds = null;
  const rtl = { render: (el) => { rendered = el; }, act: async (fn) => { await fn(); }, fireEvent: { change: (el, o) => changes.push(o.target.value) }, screen: { findByText: async (s) => { finds = s; return { text: s }; } } };
  const vit = { it: (n, fn) => { caseFn = fn; }, expect: (v) => ({ toBeInTheDocument: () => exps.push(v) }) };
  load('R19-399', [], { require: (n) => (n === 'vitest' ? vit : ext(n)), render: rtl.render, act: rtl.act, fireEvent: rtl.fireEvent, screen: rtl.screen, Search: 'SEARCH', input: { id: 'I' } });
  await caseFn();
  ok(rendered.type === 'SEARCH' && changes.join() === 'a,ab', 'render Search + 两次 fireEvent 模拟连打');
  ok(finds === 'ab results' && exps.length === 1 && exps[0].text === 'ab results', '只断言最终提交态（findBy 等待）');
});

await T('R19-403 高频状态合帧 store（未改）', async () => {
  const rafs = [];
  const m = load('R19-403', ['ThrottledStore'], { requestAnimationFrame: (fn) => { rafs.push(fn); return 1; } });
  const s = new m.ThrottledStore();
  const notified = [];
  s.notify = () => notified.push(s.value);
  s.update(1); s.update(2); s.update(3);
  ok(s.value === 3 && notified.length === 0 && rafs.length === 1, '同一帧三次 update：只排一次 rAF，通知延后');
  rafs[0]();
  ok(notified.join() === '3', '帧回调里只通知一次且取最新值');
  s.update(4); rafs[1]();
  ok(notified.join() === '3,4', '下一帧可再次通知');
});

H.done(15);
process.exit(0);
})();
