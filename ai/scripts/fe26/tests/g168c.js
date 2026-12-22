// g168 行为断言 C 段：R19-028 ~ R19-059（15 张：3 张改动 R19-033、039、040 + 12 张未改的冒烟）
// React 卡用自制 react / react-dom / 三方库替身；EXTERNAL 依赖（zustand / RTK / router / RTL）全部替身化
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g168c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const txt = (node) => H.textOf(node);

(async () => {
await T('R19-028 useTransition（未改；无 import，hooks 由注入桩提供）', async () => {
  const slots = []; const sets = []; const filt = []; let idx = 0;
  const m = load('R19-028', ['SearchBox'], {
    useState: (init) => { const i = idx++; if (!(i in slots)) slots[i] = init; return [slots[i], (v) => { slots[i] = v; sets.push([i, v]); }]; },
    useTransition: () => [false, (fn) => { fn(); }],
    filterHugeList: (q) => { filt.push(q); return ['r:' + q]; },
  });
  const t1 = m.SearchBox();
  const kids1 = [].concat(t1.props.children);
  ok(kids1[0].type === 'input' && kids1[0].props.value === '' && kids1[1].type === 'ul', '初始：输入框 + 空列表（非 pending）');
  kids1[0].props.onChange({ target: { value: 'ab' } });
  ok(sets.length === 2 && sets[0][0] === 0 && sets[0][1] === 'ab' && sets[1][0] === 1 && sets[1][1][0] === 'r:ab', '输入即时更新 query，过滤结果在 startTransition 里更新 list');
  ok(filt[0] === 'ab', '重过滤用当前输入值');
  idx = 0;
  const t2 = m.SearchBox();
  const kids2 = [].concat(t2.props.children);
  ok(kids2[0].props.value === 'ab' && kids2[1].type === 'ul' && txt(kids2[1]) === 'r:ab', '重渲染：输入与列表一致');
});

await T('R19-030 useSyncExternalStore（未改）', async () => {
  const listeners = {}; let registerArgs = null; let removed = 0; let snap;
  const window = { addEventListener: (t, cb) => { listeners[t] = cb; }, removeEventListener: (t, cb) => { if (listeners[t] === cb) removed++; } };
  const navigator = { onLine: true };
  const ReactStub = { useSyncExternalStore: (sub, getSnap, getServer) => { registerArgs = [sub, getSnap, getServer]; snap = getSnap; return getSnap(); } };
  const m = load('R19-030', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)), window, navigator });
  const tree = m.default();
  ok(tree.type === 'p' && txt(tree) === '在线', '客户端快照 navigator.onLine=true → 在线');
  const [sub, getSnap, getServer] = registerArgs;
  const unsub = sub(() => {});
  ok(typeof listeners.online === 'function' && typeof listeners.offline === 'function', 'subscribe 同时监听 online / offline');
  ok(getSnap() === true && getServer() === true, 'getSnapshot 与 getServerSnapshot 分别返回布尔');
  navigator.onLine = false;
  ok(snap() === false && txt(m.default()) === '离线', 'navigator.onLine 变 false → 重渲染离线');
  unsub();
  ok(removed === 2, '取消订阅同时移除两个监听');
});

await T('R19-031 useDebounce 自定义 Hook（未改）', async () => {
  const slots = []; const effects = []; const timers = []; const cleared = []; let idx = 0;
  const hookStub = {
    useState: (init) => { const i = idx++; if (!(i in slots)) slots[i] = init; return [slots[i], (v) => { slots[i] = v; }]; },
    useEffect: (fn, deps) => { effects.push([fn, deps]); },
  };
  const m = load('R19-031', ['useDebounce', 'Search'], {
    require: (n) => (n === 'react' ? hookStub : ext(n)),
    setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; },
    clearTimeout: (id) => cleared.push(id),
  });
  idx = 0; const v0 = m.useDebounce('a', 100);
  ok(v0 === 'a' && effects.length === 1 && effects[0][1].join() === 'a,100', '初始返回当前值，effect 依赖 [value, delay]');
  const cleanup1 = effects[0][0]();
  ok(timers.length === 1 && timers[0][1] === 100, '启动延迟定时器');
  cleanup1();
  ok(cleared[0] === 1, '清理函数清掉上一次定时器（值变或卸载时）');
  idx = 0; const v1 = m.useDebounce('b', 100);
  ok(v1 === 'a' && effects.length === 2 && effects[1][1].join() === 'b,100', '新值到达前仍返回旧 debounced 值（b → 旧 a）');
  effects[1][0]();
  timers[timers.length - 1][0]();
  ok(slots[0] === 'b', '延迟到点 setDebounced(value) 更新为 b');
  idx = 0; ok(m.useDebounce('b', 100) === 'b', '重渲染返回新 debounced 值 b');
  idx = 0; const search = m.Search();
  ok(search.type === 'input' && typeof search.props.onChange === 'function', 'Search 组件受控输入接入 useDebounce');
});

await T('R19-033 受控组件（修前 import 写的是未使用的 useActionState，用到的 useState 没引入）', async () => {
  let state = ''; let inited = false; let prevented = 0; const c = cap();
  const ReactStub = { useState: (init) => { if (!inited) { state = init; inited = true; } return [state, (v) => { state = v; }]; } };
  const m = load('R19-033', ['ControlledForm'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), console: c });
  const t1 = m.ControlledForm();
  const kids1 = [].concat(t1.props.children);
  const form = t1;
  const input = kids1.find((k) => k && k.type === 'input'); const btn = kids1.find((k) => k && k.type === 'button');
  ok(input.props.value === '' && typeof input.props.onChange === 'function', '受控输入：value 来自 state，onChange 写回');
  ok(btn.props.disabled === true && btn.props.type === 'submit' && txt(btn) === '提交', '长度 < 3 时提交按钮禁用');
  input.props.onChange({ target: { value: 'abc' } });
  const t2 = m.ControlledForm();
  const kids2 = [].concat(t2.props.children);
  ok(kids2.find((k) => k && k.type === 'input').props.value === 'abc' && kids2.find((k) => k && k.type === 'button').props.disabled === false, '输入 abc 后重渲染：值与按钮可用态更新');
  t2.props.onSubmit({ preventDefault: () => { prevented++; } });
  ok(prevented === 1 && flat(c.logs) === 'abc', 'onSubmit 阻止默认行为并拿到受控值');
});

await T('R19-034 非受控组件（未改）', async () => {
  const refs = []; const c = cap();
  const m = load('R19-034', ['UncontrolledForm'], {
    useRef: (v) => { const r = { current: v }; refs.push(r); return r; },
    console: c,
  });
  const tree = m.UncontrolledForm();
  const kids = [].concat(tree.props.children);
  const textInput = kids.find((k) => k.type === 'input' && k.props.type !== 'file');
  const fileInput = kids.find((k) => k.type === 'input' && k.props.type === 'file');
  ok(textInput.props.defaultValue === '默认值' && textInput.props.ref === refs[0], '文本输入用 defaultValue + ref');
  ok(fileInput.props.ref === refs[1] && textInput.props.value === undefined, 'file input 走 ref，不传 value');
  refs[0].current = { value: 'Wang' }; refs[1].current = { files: [{ name: 'a.png' }] };
  let prevented = 0;
  tree.props.onSubmit({ preventDefault: () => { prevented++; } });
  ok(prevented === 1 && flat(c.logs) === '姓名 Wang|文件 a.png', '提交时一次性从 DOM 读值');
});

await T('R19-039 flushSync（修前 import 只引了 react-dom 的 flushSync，useState 没引入）', async () => {
  let copied = false; let inited = false; const events = []; const qs = []; const logs = [];
  const ReactStub = { useState: () => { copied = initState(); return [copied, (v) => { copied = v; events.push('set'); }]; } };
  function initState() { if (!inited) { inited = true; return false; } return copied; }
  const rdStub = { flushSync: (fn) => { events.push('flush'); fn(); } };
  const navigator = { clipboard: { writeText: async (t) => { events.push('clip:' + t); } } };
  const document = { querySelector: (sel) => { qs.push(sel); events.push('query'); return { textContent: copied ? '已复制' : '' }; } };
  const m = load('R19-039', ['CopyButton'], { require: (n) => (n === 'react' ? ReactStub : n === 'react-dom' ? rdStub : ext(n)), navigator, document, console: { log: (x) => logs.push(x) } });
  const t1 = m.CopyButton();
  const btn1 = [].concat(t1.props.children).find((k) => k && k.type === 'button');
  ok(t1.type === H.Fragment && !!btn1 && txt(btn1) === '复制', '初始只渲染按钮，不渲染「已复制」');
  await btn1.props.onClick();
  ok(events[0] === 'clip:hello' && events[1] === 'flush' && events[2] === 'set' && events[3] === 'query', '顺序：写剪贴板 → flushSync（同步 set）→ 读 DOM');
  ok(qs[0] === 'p' && logs[0] === '已复制', 'flushSync 后立即读到更新后的 DOM 文案');
  const t2 = m.CopyButton();
  const p = [].concat(t2.props.children).find((k) => k && k.type === 'p');
  ok(p && txt(p) === '已复制', '重渲染出现「已复制」提示');
});

await T('R19-040 Suspense 数据源（修前顶层 createResource(fetchUser()) 引用未定义 fetchUser）', async () => {
  const ReactStub = { Suspense: 'SUSPENSE' };
  const m0 = load('R19-040', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const m = load('R19-040', ['createResource', 'Profile', 'fetchUser'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  let resolve1; const p1 = new Promise((r) => { resolve1 = r; });
  const r1 = m.createResource(p1);
  let thrown = null; try { r1.read(); } catch (e) { thrown = e; }
  ok(thrown && typeof thrown.then === 'function', 'pending：read() 抛出 suspender（Promise）触发 suspend');
  resolve1({ name: 'A' }); await flush(10);
  ok(r1.read().name === 'A', 'resolve 后 read() 返回数据');
  let reject2; const p2 = new Promise((_, rej) => { reject2 = rej; });
  const r2 = m.createResource(p2);
  try { r2.read(); } catch (e) { thrown = e; }
  reject2(new Error('bad')); await flush(10);
  let err = null; try { r2.read(); } catch (e) { err = e; }
  ok(err && err.message === 'bad', 'reject 后 read() 抛出错误对象');
  await flush(10);
  const app = m0.default();
  ok(app.type === 'SUSPENSE' && app.props.fallback.type === 'p' && txt(app.props.fallback) === '加载中...', 'App 用 Suspense 包 Profile，fallback 文案');
  const h1 = m.Profile();
  ok(h1.type === 'h1' && h1.props.children === 'Wang', '演示数据源 resolve 后 Profile 渲染用户名');
});

await T('R19-042 错误边界（未改；react.Component 替身）', async () => {
  const errs = [];
  const m = load('R19-042', ['ErrorBoundary', 'App'], { require: (n) => (n === 'react' ? { Component: class {} } : ext(n)), Widget: 'WIDGET', console: { error: (...a) => errs.push(a) } });
  const st = m.ErrorBoundary.getDerivedStateFromError(new Error('x'));
  ok(st.hasError === true && st.error.message === 'x', 'getDerivedStateFromError 返回降级 state');
  const inst = new m.ErrorBoundary();
  inst.props = { fallback: 'FB', children: 'KID' };
  inst.state = { hasError: true, error: new Error('x') };
  ok(inst.render() === 'FB', 'hasError 时渲染 props.fallback');
  inst.state = { hasError: false, error: null };
  ok(inst.render() === 'KID', '正常时渲染 children');
  delete inst.props.fallback;
  inst.state = { hasError: true, error: new Error('x') };
  const def = inst.render();
  ok(def.type === 'p' && txt(def) === '出错了', '未给 fallback：默认降级文案');
  inst.componentDidCatch(new Error('boom'), { componentStack: 'at Widget' });
  ok(errs[0][0].message === 'boom' && errs[0][1] === 'at Widget', 'componentDidCatch 上报 error 与 componentStack');
  const app = m.App();
  ok(app.type === m.ErrorBoundary && app.props.fallback.type === 'p' && txt(app.props.fallback) === '面板崩了，请刷新' && app.props.children.type === 'WIDGET', 'App 用错误边界包住业务区块');
});

await T('R19-044 Context 全局状态局限（未改）', async () => {
  let idx = 0; const memoDeps = []; const ctxs = []; let ctxVal = null;
  const ReactStub = {
    createContext: (def) => { const ctx = { _def: def, Provider: function Provider(props) { return { type: 'PROVIDER', props }; } }; ctxs.push(ctx); return ctx; },
    useContext: () => ctxVal,
    useMemo: (fn, deps) => { memoDeps.push(deps); return fn(); },
    useState: (init) => { const i = idx++; return [init, () => {}]; },
  };
  const m = load('R19-044', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)), Header: 'HEADER' });
  const tree = m.default();
  ok(tree.type === ctxs[0].Provider, '外层 UserContext.Provider');
  const uv = tree.props.value;
  ok(uv.user.name === 'Wang' && typeof uv.setUser === 'function', 'UserContext value 拆出 user 订阅');
  const inner = tree.props.children;
  ok(inner.type === ctxs[1].Provider && inner.props.children.type === 'HEADER', '内层 ThemeContext.Provider（拆 Provider 缓解全量更新）');
  const tv = inner.props.value;
  ok(tv.theme === 'dark' && typeof tv.setTheme === 'function', 'ThemeContext value 独立 memo');
  ok(JSON.stringify(memoDeps[0]) === '[{"name":"Wang"}]' && JSON.stringify(memoDeps[1]) === '["dark"]', '两个 value 各自 useMemo，依赖为 [user] / [theme]');
  let msg = ''; try { m.useUser(); } catch (e) { msg = e.message; }
  ok(msg.includes('必须在 Provider 内使用'), 'Provider 外消费：useUser 抛错');
  ctxVal = { user: { name: 'Li' }, setUser: () => {} };
  ok(m.useUser() === ctxVal, 'Provider 内消费：返回 Context 值');
});

await T('R19-045 zustand（未改；zustand 用替身）', async () => {
  let created = null;
  const zustandStub = { create: (init) => { let state; const set = (partial) => { const next = typeof partial === 'function' ? partial(state) : partial; state = { ...state, ...next }; }; state = init(set); const hook = (sel) => (sel ? sel(state) : state); hook.getState = () => state; hook.setState = set; created = hook; return hook; } };
  const m = load('R19-045', ['Counter'], { require: (n) => (n === 'zustand' ? zustandStub : ext(n)) });
  ok(created && created.getState().count === 0 && typeof created.getState().increment === 'function' && typeof created.getState().reset === 'function', 'create 生成 store：count/increment/reset');
  const t1 = m.Counter();
  const kids1 = [].concat(t1.props.children);
  const p1 = kids1.find((k) => k.type === 'p'); const btn = kids1.find((k) => k.type === 'button');
  ok(txt(p1) === '0' && txt(btn) === '加一', '按 count 切片订阅：初始 0');
  btn.props.onClick();
  ok(created.getState().count === 1, 'increment 通过 set 更新 state');
  const p2 = [].concat(m.Counter().props.children).find((k) => k.type === 'p');
  ok(txt(p2) === '1', '切片变化后组件读到 1');
  created.getState().reset();
  ok(created.getState().count === 0, 'reset 归零');
});

await T('R19-046 Redux Toolkit（未改；@reduxjs/toolkit 与 react-redux 用替身）', async () => {
  let sliceCfg = null; let storeCfg = null; const dispatches = []; let currentValue = 0;
  const rtkStub = {
    createSlice: (cfg) => {
      sliceCfg = cfg;
      const actions = {};
      for (const k of Object.keys(cfg.reducers)) actions[k] = (payload) => ({ type: `${cfg.name}/${k}`, payload });
      const reducer = (state = cfg.initialState, action) => {
        const key = action.type.split('/')[1];
        const draft = JSON.parse(JSON.stringify(state));
        if (cfg.reducers[key]) cfg.reducers[key](draft, action);
        return draft;
      };
      return { reducer, actions };
    },
    configureStore: (cfg) => { storeCfg = cfg; return { getState: () => ({ counter: { value: currentValue } }), dispatch: (a) => dispatches.push(a) }; },
  };
  const rdxStub = {
    Provider: function Provider(props) { return { type: 'PROVIDER', props }; },
    useDispatch: () => (a) => dispatches.push(a),
    useSelector: (sel) => sel({ counter: { value: currentValue } }),
  };
  const m = load('R19-046', [], { require: (n) => (n === '@reduxjs/toolkit' ? rtkStub : n === 'react-redux' ? rdxStub : ext(n)) });
  ok(sliceCfg.name === 'counter' && JSON.stringify(sliceCfg.initialState) === '{"value":0}' && typeof sliceCfg.reducers.increment === 'function', 'createSlice：name / initialState / reducers.increment');
  ok(storeCfg && typeof storeCfg.reducer.counter === 'function', 'configureStore 注入 { counter: slice.reducer }');
  const app = m.default();
  ok(app.type === rdxStub.Provider && app.props.store.getState().counter.value === 0, 'Provider 包裹应用并注入 store');
  const Counter = app.props.children.type;
  const btn0 = Counter();
  ok(btn0.type === 'button' && txt(btn0) === '0', 'useSelector 读 s.counter.value → 按钮显示 0');
  btn0.props.onClick();
  const action = dispatches[0];
  ok(action.type === 'counter/increment' && dispatches.length === 1, '点击 dispatch(counterSlice.actions.increment())');
  const nextState = storeCfg.reducer.counter(sliceCfg.initialState, action);
  ok(nextState.value === 1 && sliceCfg.initialState.value === 0, 'reducer 走 Immer：可写 state.value += 1，返回新 state 1');
  currentValue = 1;
  ok(txt(Counter()) === '1', '新 state 下 re-render 显示 1');
});

await T('R19-049 虚拟列表（未改）', async () => {
  let scroll = 0; let inited = false;
  const ReactStub = { useState: (init) => { if (!inited) { scroll = init; inited = true; } return [scroll, (v) => { scroll = v; }]; } };
  const m = load('R19-049', ['VirtualList'], { useState: ReactStub.useState });
  const items = Array.from({ length: 100 }, (_, i) => ({ id: i, text: 't' + i }));
  const t1 = m.VirtualList({ items, height: 400, itemHeight: 40 });
  ok(t1.type === 'div' && t1.props.style.height === 400 && t1.props.style.overflow === 'auto' && typeof t1.props.onScroll === 'function', '外层滚动容器固定视口高 400');
  const total = t1.props.children;
  ok(total.props.style.height === 4000 && total.props.style.position === 'relative', '撑高管 100*40=4000 形成真实滚动条');
  const win = total.props.children;
  ok(win.props.style.transform === 'translateY(0px)' && win.props.children.length === 20, '初始窗口：start=0，可渲染 20 条（ceil(400/40)+10 缓冲）');
  ok(win.props.children[0].key === 0 && win.props.children[0].props.style.height === 40 && txt(win.props.children[0]) === 't0', '条目高度 = itemHeight，key=id');
  t1.props.onScroll({ currentTarget: { scrollTop: 400 } });
  ok(scroll === 400, '滚动事件写 scrollTop');
  const t2 = m.VirtualList({ items, height: 400, itemHeight: 40 });
  const win2 = t2.props.children.props.children;
  ok(win2.props.style.transform === 'translateY(200px)' && win2.props.children[0].key === 5 && txt(win2.props.children[0]) === 't5', 'scrollTop=400：start=floor(400/40)-5=5，窗口平移到 200px');
});

await T('R19-050 路由级 code splitting（未改；react-router-dom 用替身）', async () => {
  const lazies = [];
  const ReactStub = { lazy: (loader) => { const o = { loader }; lazies.push(o); return o; }, Suspense: 'SUSPENSE' };
  const rrdStub = { BrowserRouter: 'BROWSER', Routes: 'ROUTES', Route: 'ROUTE' };
  const m = load('R19-050', [], { require: (n) => (n === 'react' ? ReactStub : n === 'react-router-dom' ? rrdStub : ext(n)) });
  ok(lazies.length === 2 && typeof lazies[0].loader === 'function' && typeof lazies[1].loader === 'function', 'Home / Admin 各用 React.lazy 包动态 import');
  const tree = m.default();
  ok(tree.type === 'BROWSER' && tree.props.children.type === 'SUSPENSE', 'BrowserRouter 内层 Suspense');
  const fb = tree.props.children.props.fallback;
  ok(fb.type === 'p' && txt(fb) === '页面加载中...', 'fallback 文案');
  const routes = tree.props.children.props.children;
  ok(routes.type === 'ROUTES' && routes.props.children.length === 2, 'Routes 声明两条路由');
  ok(routes.props.children[0].props.path === '/' && routes.props.children[0].props.element.type === lazies[0], 'path="/" 走 Home chunk');
  ok(routes.props.children[1].props.path === '/admin' && routes.props.children[1].props.element.type === lazies[1], 'path="/admin" 走 Admin chunk');
});

await T('R19-056 Streaming SSR（未改；同块两文件片段）', async () => {
  const m = load('R19-056', [], { Suspense: 'SUSP', RevenueSkeleton: 'RS', Revenue: 'REV', UserStats: 'US', StatsSkeleton: 'SS' });
  const loading = m.default();
  ok(loading.type === 'p' && txt(loading) === '仪表盘加载中...', 'loading.jsx 默认导出骨架文案');
  const dash = m.Dashboard();
  const kids = [].concat(dash.props.children);
  ok(kids.length === 2 && kids[0].type === 'SUSP' && kids[1].type === 'SUSP', 'Dashboard 两个独立 Suspense 边界（分段流式）');
  ok(kids[0].props.fallback.type === 'RS' && kids[0].props.children[0].type === 'REV' && kids[1].props.fallback.type === 'SS' && kids[1].props.children[0].type === 'US', '快查询 Revenue 与慢查询 UserStats 各自骨架');
});

await T('R19-059 RTL mock 接口测试（未改；@testing-library/react + vitest 用替身）', async () => {
  const rendered = []; const its = []; const exps = []; const afters = []; const mocked = []; const found = []; let mockVal = null; let restored = 0;
  const fetchUser = { mockResolvedValue: (v) => { mockVal = v; return fetchUser; } };
  const rtlStub = { render: (el) => rendered.push(el), screen: { findByText: async (t) => { found.push(t); return { text: t, val: mockVal }; } } };
  const vitestStub = {
    describe: (n, fn) => { its.push(['describe:' + n]); fn(); },
    it: (n, fn) => { its.push(['it:' + n]); its.testFn = fn; },
    expect: (v) => ({ toBeInTheDocument: () => exps.push(v) }),
    vi: { mock: (n) => mocked.push(n), fn: () => async () => {}, mocked: (f) => f, restoreAllMocks: () => { restored++; } },
    afterEach: (fn) => afters.push(fn),
  };
  load('R19-059', [], {
    require: (n) => (n === '@testing-library/react' ? rtlStub : n === 'vitest' ? vitestStub : n === './UserCard' ? (props) => ({ type: 'UserCard', props }) : n === './api' ? { fetchUser } : ext(n)),
  });
  ok(mocked[0] === './api' && its[0][0] === 'describe:UserCard' && its[1][0] === 'it:渲染接口返回的用户名', 'vi.mock("./api") + describe/it 注册成功');
  await its.testFn();
  ok(mockVal && mockVal.id === 1 && mockVal.name === 'Wang', 'mockResolvedValue 设定接口返回');
  ok(typeof rendered[0].type === 'function' && rendered[0].props.userId === 1 && rendered[0].type(rendered[0].props).type === 'UserCard', 'render(<UserCard userId={1} />)：传 userId prop');
  ok(found[0] === 'Wang' && exps[0] && exps[0].text === 'Wang', 'findByText("Wang") 等待异步渲染并断言在文档中');
  afters[0]();
  ok(restored === 1, 'afterEach 调用 vi.restoreAllMocks 清理 mock');
});

H.done(15);
process.exit(0);
})();
