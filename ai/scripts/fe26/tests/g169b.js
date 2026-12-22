// g169 行为断言 B 段：R19-087 ~ R19-116（15 张：3 张改动 R19-104、106、110 + 12 张未改的冒烟）
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ')).join('|');
const txt = (node) => H.textOf(node);

(async () => {
await T('R19-087 大表单非受控（未改）', async () => {
  let summary = null; const formRef = { current: { id: 'FORM' } };
  class FD { constructor(f) { this.f = f; } entries() { return [['q1', 'D'], ['q2', 'E']]; } }
  const m = load('R19-087', ['BigSurvey'], {
    require: (n) => (n === 'react' ? { useRef: () => formRef, useState: (v) => [v, (x) => { summary = x; }] } : ext(n)),
    FormData: FD,
  });
  const tree = m.BigSurvey({ questions: [{ id: 'q1', title: 'T', default: 'D' }] });
  const input = H.findAll(tree, (n) => n.type === 'input')[0];
  ok(input.props.name === 'q1' && input.props.defaultValue === 'D' && input.props.value === undefined && input.props.onChange === undefined, '输入用 defaultValue，不绑 value/onChange（零重渲染）');
  let prevented = 0;
  tree.props.onSubmit({ preventDefault: () => { prevented++; } });
  ok(prevented === 1 && summary.q1 === 'D' && summary.q2 === 'E' && formRef.current.id === 'FORM', '提交时 FormData 一次性收集并 preventDefault');
});

await T('R19-097 useDeferredValue（未改）', async () => {
  let keyword = ''; const deferred = 'old';
  const m = load('R19-097', ['SearchPage', 'ExpensiveList'], {
    require: (n) => (n === 'react' ? { memo: (fn) => fn, useDeferredValue: () => deferred, useState: (init) => [keyword, (v) => { keyword = v; }] } : ext(n)),
    filterAndSort: (data, q) => [{ id: 1, title: data + ':' + q }], bigData: 'BIG',
  });
  const tree = m.SearchPage();
  const kids = [].concat(tree.props.children);
  const input = kids.find((k) => k.type === 'input'); const stale = kids.find((k) => k.type === 'span');
  ok(input.props.value === '' && stale && txt(stale) === '计算中...', 'deferred 落后于输入时显示「计算中...」');
  input.props.onChange({ target: { value: 'ab' } });
  ok(keyword === 'ab', '输入高优先级即时更新 query');
  const listEl = kids.find((k) => k.type === m.ExpensiveList);
  ok(listEl.props.keyword === 'old' && txt(m.ExpensiveList({ keyword: 'old' })) === 'BIG:old', '重渲染后列表消费旧 deferred 值，避免阻塞输入');
});

await T('R19-098 Context 风暴定位与修复（未改）', async () => {
  const memoCalls = []; let ctxVal = null;
  const ReactStub = {
    createContext: (def) => { const ctx = { _def: def, Provider: function Provider(props) { return { type: 'PROVIDER', props }; } }; return ctx; },
    useMemo: (fn, deps) => { memoCalls.push(deps); return fn(); },
    useState: (init) => [init, () => {}],
  };
  const sel = { useContextSelector: (ctx, fn) => { ctxVal = ctx; return fn({ user: { name: 'Li' } }); } };
  const m = load('R19-098', ['StoreProvider', 'Header'], { require: (n) => (n === 'react' ? ReactStub : n === 'use-context-selector' ? sel : ext(n)) });
  const tree = m.StoreProvider({ children: 'KIDS' });
  const providers = H.findAll(tree, (n) => n.props && 'value' in n.props);
  ok(providers.length >= 2 && memoCalls.length === 2 && memoCalls[0][0] === null && memoCalls[1][0] && typeof memoCalls[1][0] === 'object', '高低频 Context 拆分，两个 value 都 useMemo');
  const span = m.Header();
  ok(span.type === 'span' && txt(span) === 'Li' && !!ctxVal, '消费端 useContextSelector 只订阅 name');
});

await T('R19-099 lazy hover 预取（未改）', async () => {
  const imports = []; let show = false;
  const ReactStub = { lazy: (fn) => ({ loader: fn }), Suspense: 'SUSP', useState: (init) => [show, (v) => { show = v; }] };
  const m = load('R19-099', ['Nav', 'preloadReport'], {
    require: (n) => (n === 'react' ? ReactStub : ext(n)),
    import: async (p) => { imports.push(p); return { default: 'HEAVY' }; },
  });
  const tree = m.Nav();
  const btn = H.findAll(tree, (n) => n.type === 'button')[0];
  ok(btn.props.onMouseEnter === m.preloadReport && btn.props.onFocus === m.preloadReport, 'onMouseEnter / onFocus 绑同一个预取函数');
  await m.preloadReport();
  ok(imports[0] === './HeavyReport', 'hover 提前 import 触发模块下载');
  btn.props.onClick();
  const tree2 = m.Nav();
  const susp = H.findAll(tree2, (n) => n.type === 'SUSP')[0];
  ok(susp && susp.props.fallback.type === 'div' && txt(susp.props.fallback) === '加载中...', '点击后才渲染 Suspense fallback');
  ok(typeof susp.props.children.type.loader === 'function', 'lazy 工厂与预取指向同一模块');
});

await T('R19-100 FLIP 动画（未改）', async () => {
  const effects = []; const rafs = [];
  const ReactStub = { useLayoutEffect: (fn) => effects.push(fn), useRef: (v) => ({ current: v }) };
  const m = load('R19-100', ['ReorderableList'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), requestAnimationFrame: (fn) => { rafs.push(fn); return 1; } });
  const inst = m.ReorderableList({ items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] });
  const el = { dataset: { id: 'a' }, top: 10, style: {}, getBoundingClientRect: () => ({ top: el.top }) };
  inst.refs = null;
  // 通过返回的 ul ref 注入 DOM 子元素
  const listRef = inst.props.ref;
  listRef.current = { children: [el] };
  effects[0]();
  ok(el.style.transition === undefined && el.style.transform === undefined, '首轮只记录位置，不做反演');
  el.top = 50;
  effects[0]();
  ok(el.style.transition === 'none' && el.style.transform === 'translateY(-40px)', 'Invert：反向偏移 prev-next=-40px 且禁用过渡');
  rafs[0]();
  ok(el.style.transition === 'transform 300ms' && el.style.transform === '', 'Play：下一帧过渡回 0');
});

await T('R19-101 首屏代码分割 + Suspense（未改）', async () => {
  const lazy = (fn) => ({ loader: fn });
  const m = load('R19-101', [], { require: (n) => (n === 'react' ? { lazy, Suspense: 'SUSP' } : ext(n)), KpiCards: 'KPI', ChartSkeleton: 'CS', SlowChart: 'CH', TableSkeleton: 'TS', BigRankTable: 'BT' });
  const tree = m.default();
  const kids = [].concat(tree.props.children);
  ok(tree.type === 'main' && kids[0].type === 'KPI', '首屏 KPI 阻塞渲染、不包 Suspense');
  const susps = H.findAll(tree, (n) => n.type === 'SUSP');
  ok(susps.length === 3 && susps[0].props.fallback.type === 'CS' && susps[0].props.children.type === 'CH' && susps[1].props.fallback.type === 'TS' && susps[1].props.children.type === 'BT', '图表与榜单各自 Suspense 流式注入');
  const lazyEl = susps[2].props.children;
  ok(susps[2].props.fallback === null && typeof lazyEl.type.loader === 'function', '交互模块 lazy 加载且 fallback=null');
});

await T('R19-104 客户端/服务端边界（修前同块两个 export default，整块 SYNTAX）', async () => {
  const posts = [{ id: 1, title: 'T', likes: 2 }]; let likeCalls = 0; let count = null;
  const ReactStub = { useState: (init) => { if (count === null) count = init; return [count, (v) => { count = typeof v === 'function' ? v(count) : v; }]; }, useTransition: () => [false, (fn) => { fn(); }] };
  const LikeButtonStub = (props) => ({ type: 'LIKE_BTN_STUB', props });
  const m = load('R19-104', [], {
    require: (n) => (n === '@/lib/db' ? { db: { post: { findMany: async () => posts } } } : n === './LikeButton' ? LikeButtonStub : n === 'react' ? ReactStub : n === './actions' ? { likePost: async () => { likeCalls++; return { ok: true }; } } : ext(n)),
  });
  const articles = await m.default();
  ok(articles.length === 1 && articles[0].type === 'article' && txt(articles[0].props.children[0]) === 'T', 'Page 服务端直连 db 渲染文章静态 UI');
  ok(H.findAll(articles[0], (n) => n.props && n.props.postId === 1 && n.props.initialCount === 2).length === 1, '交互部分下沉为 LikeButton 岛屿（postId/initialCount 传给岛屿）');
  const btn = m.LikeButton({ postId: 1, initialCount: 2 });
  ok(btn.type === 'button' && txt(btn) === '2' && btn.props.disabled === false, 'LikeButton 接收 initialCount 作为初值');
  await btn.props.onClick(); await flush(5);
  ok(count === 3 && likeCalls === 1, '点击：先乐观 +1，再调 Server Action 回写');
});

await T('R19-105 Next.js 缓存层级（未改）', async () => {
  const tags = []; const paths = []; const urls = [];
  const m = load('R19-105', [], {
    require: (n) => (n === 'next/cache' ? { revalidateTag: (t) => tags.push(t), revalidatePath: (p) => paths.push(p) } : ext(n)),
    fetch: async (url, opts) => { urls.push([url, opts]); return { ok: true }; },
    saveData: async () => true,
  });
  ok(m.revalidate === 60, '段级 revalidate=60 导出');
  await m.default();
  ok(urls[0][0] === 'https://api.example.com/data' && urls[0][1].next.revalidate === 60 && urls[0][1].next.tags[0] === 'data', '数据缓存：ISR + tags');
  ok(urls[1][1].cache === 'no-store', '实时数据用 no-store 逐请求获取');
  await m.updateData();
  ok(tags[0] === 'data' && paths[0] === '/page', '写操作后 revalidateTag + revalidatePath 主动失效');
});

await T('R19-106 流式渲染与 loading.js（修前同块两个 export default，整块 SYNTAX）', async () => {
  const m = load('R19-106', [], { require: (n) => (n === 'react' ? { Suspense: 'SUSP' } : ext(n)), DashboardSkeleton: 'DS', ChartSkeleton: 'CS', Chart: 'CH', ListSkeleton: 'LS', SlowList: 'SL' });
  const loading = m.Loading();
  ok(loading.type === 'DS' && typeof m.Loading === 'function' && typeof m.default === 'function', 'loading.jsx 与 page.jsx 两个组件各自导出（避开重复 default）');
  const dash = m.default();
  const kids = [].concat(dash.props.children);
  ok(dash.type === H.Fragment && kids[0].type === 'h1' && txt(kids[0]) === '概览', '外壳与标题不包 Suspense（阻塞渲染保证完整）');
  const susps = H.findAll(dash, (n) => n.type === 'SUSP');
  ok(susps.length === 2 && susps[0].props.fallback.type === 'CS' && H.findAll(susps[0], (n) => n.type === 'CH').length === 1 && susps[1].props.fallback.type === 'LS' && H.findAll(susps[1], (n) => n.type === 'SL').length === 1, '图表 / 列表各自独立 Suspense 边界');
});

await T('R19-108 RTL 查询优先级与 userEvent（未改）', async () => {
  const its = []; const exps = []; let clicked = 0;
  const rtl = { render: (el) => { rendered = el; }, screen: { getByRole: (role, o) => ({ role, name: o && o.name, tag: 'ROLE' }), getByText: (s) => ({ text: s }), queryByText: (s) => undefined } };
  let rendered = null;
  const vue = { setup: () => ({ click: async (el) => { clicked++; } }) };
  const vitest = { describe: (n, fn) => fn(), it: (n, fn) => its.push(fn), expect: (v) => ({ toHaveTextContent: (s) => exps.push(['text', s]), toBeInTheDocument: () => exps.push(['doc', v]), not: { toBeInTheDocument: () => exps.push(['notDoc', v]) } }) };
  load('R19-108', [], { require: (n) => (n === '@testing-library/react' ? rtl : n === '@testing-library/user-event' ? vue : n === 'vitest' ? vitest : n === './Counter' ? () => ({ type: 'Counter' }) : ext(n)) });
  await its[0]();
  ok(typeof rendered.type === 'function' && clicked === 1 && exps[0][1] === '0' && exps[1][1] === '1', 'getByRole 查询 + userEvent.click 后断言状态 0→1');
  ok(exps.some((e) => e[0] === 'notDoc'), 'queryByText 用于断言不存在');
});

await T('R19-109 自定义 Hook 测试（未改）', async () => {
  const its = []; const actions = []; let wrapperUsed = false;
  const renderHook = (fn, opts) => {
    if (opts && opts.wrapper) wrapperUsed = true;
    const current = fn();
    return { result: { current }, act: (f) => { f(); actions.push('act'); } };
  };
  const rtl = { renderHook, act: (fn) => { fn(); actions.push('act'); } };
  const vitest = { describe: (n, fn) => fn(), it: (n, fn) => its.push(fn), expect: (v) => ({ toBe: (x) => { checks.push([v, x]); } }) };
  const checks = [];
  load('R19-109', [], { require: (n) => (n === '@testing-library/react' ? rtl : n === 'vitest' ? vitest : n === './useCounter' ? { useCounter: (init) => ({ count: init, increment: () => {} }) } : n === './useTheme' ? { useTheme: () => ({ theme: 'light' }) } : n === './ThemeProvider' ? (p) => ({ type: 'TP', props: p }) : ext(n)) });
  its[0]();
  ok(checks[0][0] === 10 && checks[0][1] === 10 && actions.includes('act'), 'renderHook + act 包住更新，断言 result.current');
  its[1]();
  ok(wrapperUsed && checks[2][1] === 'light', '依赖 Context 的 hook 用 wrapper 注入 Provider');
});

await T('R19-110 MSW handlers（修前同块两个 handlers 声明，整块 SYNTAX）', async () => {
  const hooks = {}; let listenOpts = null; let reset = 0; let closed = 0; const handlers = [];
  const msw = {
    http: { get: (path, fn) => ({ path, kind: 'get', fn }), post: (path, fn) => ({ path, kind: 'post', fn }) },
    HttpResponse: { json: (body, opts) => ({ body, status: opts ? opts.status : 200 }) },
  };
  const m = load('R19-110', ['handlers', 'server'], {
    require: (n) => (n === 'msw' ? msw : n === 'msw/node' ? { setupServer: (...hs) => { handlers.push(...hs); return { listen: (o) => { listenOpts = o; }, resetHandlers: () => { reset++; }, close: () => { closed++; } }; } } : ext(n)),
    beforeAll: (fn) => { hooks.beforeAll = fn; }, afterEach: (fn) => { hooks.afterEach = fn; }, afterAll: (fn) => { hooks.afterAll = fn; },
  });
  ok(m.handlers.length === 2 && m.handlers[0].path === '/api/users/:id' && m.handlers[1].kind === 'post', 'handlers 按资源组织成数组（删掉重复的 import 声明）');
  const getR = m.handlers[0].fn({ params: { id: 'u1' } });
  const bad = await m.handlers[1].fn({ request: { json: async () => ({}) } });
  const good = await m.handlers[1].fn({ request: { json: async () => ({ name: 'Li' }) } });
  ok(getR.body.name === 'Wang' && bad.status === 400 && good.status === 201 && good.body.id === 1, 'GET 用 params，POST 读 request 并能返回 400/201 动态响应');
  hooks.beforeAll(); hooks.afterEach(); hooks.afterAll();
  ok(handlers.length === 2 && listenOpts.onUnhandledRequest === 'error' && reset === 1 && closed === 1, 'server 注册 handlers，漏 mock 直接报错，用例后 reset/close');
});

await T('R19-111 Playwright 集成（未改）', async () => {
  let cfg = null; let caseFn = null; let expectArgs = []; let useState = null;
  const pw = {
    defineConfig: (c) => { cfg = c; return c; },
    test: (n, fn) => { caseFn = fn; },
    expect: (v) => ({ toHaveURL: (r) => expectArgs.push(['url', String(r)]), toContainText: (s) => expectArgs.push(['text', s]) }),
  };
  pw.test.use = (s) => { useState = s; };
  const page = {
    goto: async (u) => { expectArgs.push(['goto', u]); },
    getByTestId: (s) => ({ fill: async (v) => expectArgs.push(['fill', s, v]), toContainText: () => {} }),
    getByRole: () => ({ click: async () => expectArgs.push(['click']) }),
  };
  load('R19-111', [], { require: (n) => (n === '@playwright/test' ? pw : ext(n)) });
  ok(cfg.webServer.command === 'npm run dev' && cfg.webServer.port === 3000 && cfg.use.baseURL.includes('3000'), 'webServer 自动起本地服务，CI 可复现');
  await caseFn({ page });
  ok(expectArgs.some((a) => a[0] === 'goto' && a[1] === '/login') && expectArgs.some((a) => a[0] === 'click') && expectArgs.some((a) => a[0] === 'url' && a[1].includes('dashboard')), '登录流程：goto → 填写 → 点登录 → web-first 断言 URL');
  ok(useState && useState.storageState === 'e2e/.auth/state.json', 'storageState 复用登录态');
});

await T('R19-114 exhaustive-deps 治理（未改）', async () => {
  const effects = []; const calls = [];
  const ReactStub = { useEffect: (fn, deps) => effects.push([fn, deps]), useRef: (v) => ({ current: v }), useState: (init) => [init, (v) => calls.push(['setPrice', v])] };
  const m = load('R19-114', ['LivePrice'], {
    require: (n) => (n === 'react' ? ReactStub : n === './useMemoizedFn' ? { useMemoizedFn: (fn) => fn } : ext(n)),
    createSocket: () => ({ on: (t, fn) => calls.push(['on', t, fn]), close: () => calls.push(['close']) }),
    initTracking: (s) => calls.push(['init', s]),
  });
  const tree = m.LivePrice({ symbol: 'BTC' });
  ok(effects.length === 2 && effects[0][1].length === 1 && typeof effects[0][1][0] === 'function', '依赖只含稳定的 onMessage（引用来自 useMemoizedFn）');
  const clean = effects[0][0]();
  const onPrice = calls.find((c) => c[0] === 'on' && c[1] === 'price')[2];
  onPrice({ data: { BTC: 42000 } });
  ok(calls.some((c) => c[0] === 'setPrice' && c[1] === 42000), 'price 消息更新 state');
  effects[1][0]();
  effects[1][0]();
  ok(calls.filter((c) => c[0] === 'init').length === 1, '只想跑一次的初始化用 ref 守卫，重复 effect 不重复 init');
  clean();
  ok(calls.some((c) => c[0] === 'close'), 'cleanup 关闭 WebSocket');
});

await T('R19-116 React 19 迁移清单（未改）', async () => {
  const registered = [];
  const m = load('R19-116', ['Input', 'Field'], { register: (n) => registered.push(n) });
  const input = m.Input({ ref: 'REF', type: 'text' });
  ok(input.type === 'input' && input.props.ref === 'REF' && input.props.type === 'text', 'ref 作为 prop 直接传给函数组件（不再需要 forwardRef）');
  const field = m.Field();
  const refCb = field.props.ref;
  ok(typeof refCb === 'function', 'ref 回调可声明');
  const cleanup = refCb({ id: 'NODE' });
  ok(registered[0].id === 'NODE' && typeof cleanup === 'function', '挂载时 register(node)');
  cleanup();
  ok(registered.length === 2 && registered[1] === null, 'React 19 ref cleanup：卸载时 register(null)');
});

H.done(15);
process.exit(0);
})();
