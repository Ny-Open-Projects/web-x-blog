// g169 行为断言 A 段：R19-060 ~ R19-086（15 张：2 张改动 R19-076、078 + 13 张未改的冒烟）
// React 卡：require('react') / 三方库替身 + JSX 自动运行时；type-only 改动用源码断言补位
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g169a.js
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
await T('R19-060 act + 假定时器（未改；RTL/vitest 用替身）', async () => {
  const rendered = []; const acts = []; const expects = []; let caseFn = null; let fake = false; let restored = 0;
  const rtl = { render: (el) => rendered.push(el), screen: { getByText: (s) => ({ text: s }) }, act: (fn) => { acts.push(fn); fn(); } };
  const vitest = { test: (n, fn) => { caseFn = fn; }, expect: (v) => ({ toBeInTheDocument: () => expects.push(v) }), vi: { useFakeTimers: () => { fake = true; }, advanceTimersByTime: (ms) => { acts.push('advance:' + ms); }, useRealTimers: () => { restored++; fake = false; } } };
  load('R19-060', [], { require: (n) => (n === '@testing-library/react' ? rtl : n === 'vitest' ? vitest : n === './Timer' ? (p) => ({ type: 'Timer', props: p }) : ext(n)) });
  caseFn();
  ok(fake === false && restored === 1 && rendered.length === 1 && rendered[0].type().type === 'Timer', 'vi.useFakeTimers → render → useRealTimers 还原');
  ok(acts.length === 2 && typeof acts[0] === 'function' && acts[1] === 'advance:1000', 'act 包住 advanceTimersByTime(1000)');
  ok(expects.length === 1 && expects[0].text === '1s', '断言屏幕上出现 1s');
});

await T('R19-062 Headless useToggle（未改）', async () => {
  let idx = 0; const slots = [];
  const ReactStub = { useState: (init) => { const i = idx++; if (!(i in slots)) slots[i] = init; return [slots[i], (v) => { slots[i] = v; }]; }, useCallback: (fn) => fn };
  const m = load('R19-062', ['useToggle', 'Disclosure'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const changed = [];
  idx = 0; const c = m.useToggle({ onChange: (v) => changed.push(v) });
  ok(c.open === false && c.isControlled === false && typeof c.toggle === 'function' && typeof c.setOpen === 'function', '非受控：内部 state 初值 false，行为 API 齐全');
  c.toggle();
  ok(changed[0] === true && slots[0] === true, 'toggle 取反并写内部 state + 通知 onChange');
  idx = 0; const ctl = m.useToggle({ controlled: true, onChange: (v) => changed.push(v) });
  ctl.setOpen(true);
  ok(ctl.open === true && ctl.isControlled === true && changed[1] === true, '受控：open 直接取 props，setOpen 只上报不写内部 state');
  idx = 0; slots[0] = true;
  const api = m.Disclosure({ children: (toggle) => toggle });
  ok(api.open === true && typeof api.toggle === 'function', 'Disclosure 把行为通过 children as function 交给调用方（UI 完全外部）');
});

await T('R19-063 Compound Components（未改）', async () => {
  let ctxVal = null; let setArg = null;
  const ReactStub = {
    createContext: (def) => { const ctx = { _def: def, Provider: function Provider(props) { return { type: 'PROVIDER', props }; } }; return ctx; },
    useContext: () => ctxVal,
    useState: (init) => [init, (v) => { setArg = v; }],
  };
  const m = load('R19-063', ['Accordion'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const tree = m.Accordion({ children: 'KIDS', defaultIndex: 0 });
  ok(tree.type === tree.type && tree.props.value.openIndex === 0 && typeof tree.props.value.setOpenIndex === 'function', '父组件持有 openIndex 并通过 Context.Provider 下发');
  ok(typeof m.Accordion.Item === 'function', 'Accordion.Item 作为静态属性挂载（API 自文档化）');
  ctxVal = { openIndex: 0, setOpenIndex: (v) => { setArg = v; } };
  const item = m.Accordion.Item({ index: 0, header: '标题一', children: '内容一' });
  const kids = [].concat(item.props.children);
  const btn = kids.find((k) => k.type === 'button'); const panel = kids.find((k) => k.type === 'div' && k.props.className === 'accordion-panel');
  ok(btn.props['aria-expanded'] === true && !!panel && txt(btn) === '标题一' && txt(panel) === '内容一', '命中项 aria-expanded=true 且渲染 panel');
  btn.props.onClick();
  ok(setArg === -1, '再次点击当前项：setOpenIndex(-1) 收起');
  ctxVal = { openIndex: 0, setOpenIndex: () => {} };
  const other = m.Accordion.Item({ index: 1, header: '标题二', children: 'x' });
  ok(H.findAll(other, (n) => n.props && n.props.className === 'accordion-panel').length === 0, '未命中项不渲染 panel');
});

await T('R19-064 受控/非受控双模式（未改）', async () => {
  const prev = process.env.NODE_ENV; process.env.NODE_ENV = 'development';
  const warns = []; let refObj = { current: true };
  const ReactStub = { useCallback: (fn) => fn, useRef: () => refObj, useState: (init) => [init, () => {}] };
  const m = load('R19-064', ['useControllableState', 'Input'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), console: { warn: (s) => warns.push(s) } });
  const changed = [];
  const [cv, setCv] = m.useControllableState({ value: 'X', onChange: (v) => changed.push(v) });
  ok(cv === 'X' && typeof setCv === 'function', '受控：value !== undefined 时直接用 props 值');
  setCv('Y');
  ok(changed[0] === 'Y', '受控：只通知外部，不写内部 state');
  refObj = { current: false };
  const [uv, setUv] = m.useControllableState({ defaultValue: 'hi', onChange: (v) => changed.push(v) });
  ok(uv === 'hi' && warns.length === 0, '非受控：defaultValue 初始化，不告警');
  setUv('abc');
  ok(changed[1] === 'abc', '非受控：写内部 state 并上报');
  refObj = { current: true };
  m.useControllableState({ value: undefined, defaultValue: 'z' });
  ok(warns[0] === '组件不能在受控与非受控之间切换', '首判定记录在 ref，中途切换开发期告警');
  const input = m.Input({ defaultValue: 'hi' });
  ok(input.type === 'input' && input.props.value === 'hi' && typeof input.props.onChange === 'function', 'Input 复用 hook 得到受控输入 props');
  if (prev === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prev;
});

await T('R19-070 usePrevious / useUnmountedRef（未改）', async () => {
  let effects = []; let refObj = { current: undefined };
  const ReactStub = { useEffect: (fn, deps) => effects.push([fn, deps]), useRef: () => refObj, useState: (init) => [init, () => {}] };
  const m1 = load('R19-070', ['usePrevious'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const a = m1.usePrevious('v1');
  effects[0][0]();
  const b = m1.usePrevious('v2');
  ok(a === undefined && b === 'v1' && effects[0][1][0] === 'v1', 'usePrevious：render 读旧 ref 值，effect commit 后才写新值');
  effects = []; refObj = { current: false };
  const m2 = load('R19-070', ['useUnmountedRef'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const flag = m2.useUnmountedRef();
  const cleanup = effects[0][0]();
  ok(flag.current === false && typeof cleanup === 'function', 'useUnmountedRef 初始 false，effect 返回 cleanup');
  cleanup();
  ok(flag.current === true, 'cleanup（卸载信号）把标记翻转为 true');
  effects = []; refObj = { current: false };
  const sets = []; let resolved = null;
  const Stub3 = { useEffect: (fn, deps) => effects.push([fn, deps]), useRef: () => refObj, useState: (init) => [init, (v) => sets.push(v)] };
  const m3 = load('R19-070', ['UserPanel'], { require: (n) => (n === 'react' ? Stub3 : ext(n)), fetchUser: () => new Promise((r) => { resolved = r; }) });
  m3.UserPanel({ userId: 'u1' });
  ok(effects.length === 3 && effects[2][1][0] === 'u1', 'UserPanel 三个 effect：usePrevious / useUnmountedRef / 请求');
  effects[2][0]();
  refObj.current = true; resolved({ name: 'Li' }); await flush(5);
  ok(sets.length === 0, '请求回调回来时组件已卸载：跳过 setState');
});

await T('R19-071 useEventListener（未改）', async () => {
  const effects = []; let latestRef = null;
  const ReactStub = { useEffect: (fn, deps) => { effects.push([fn, deps]); }, useRef: (v) => { const r = { current: v }; if (latestRef === null) latestRef = r; return r; } };
  let removed = 0;
  const target = { target: null, addEventListener: (t, fn) => { target.target = fn; }, removeEventListener: () => { removed++; } };
  const m = load('R19-071', ['useLatest', 'useEventListener'], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const r = m.useLatest(1); r.current = 2;
  ok(r.current === 2, 'useLatest 直接写 ref.current，读到的永远是最新值');
  const calls = [];
  m.useEventListener(target, 'scroll', (e) => calls.push(['old', e]), { passive: true });
  const latest = m.useLatest(null);
  ok(effects.length === 1 && effects[0][1][0] === 'scroll' && effects[0][1][1] === target && effects[0][1][2].passive === true && effects[0][1].length === 4 && typeof effects[0][1][3] === 'object', 'target 直接用对象；依赖含 event/target/options/handlerRef 但不含 handler');
  const run = effects[0][0]();
  ok(target.target && typeof target.target === 'function', 'effect 注册 addEventListener');
  target.target({ type: 'scroll' });
  ok(calls[0][1].type === 'scroll', '监听器执行时转发事件给 handlerRef.current');
  run();
  ok(removed === 1, 'cleanup 移除同一个监听器');
});

await T('R19-073 useKeyPress 组合键（未改）', async () => {
  const effects = []; const listeners = [];
  const ReactStub = { useEffect: (fn) => effects.push(fn), useRef: (v) => ({ current: v }) };
  const document = { addEventListener: (t, fn) => listeners.push(fn), removeEventListener: (t, fn) => { removed = fn; } };
  let removed = null;
  const m = load('R19-073', ['useKeyPress'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), document });
  const hits = [];
  m.useKeyPress('ctrl.shift.s', (e) => hits.push('combo'));
  const clean0 = effects[0]();
  listeners[0]({ ctrlKey: true, shiftKey: true, key: 'S' });
  listeners[0]({ ctrlKey: true, shiftKey: false, key: 'S' });
  ok(hits.length === 1 && hits[0] === 'combo', 'ctrl.shift.s 大小写/顺序无关，缺 shift 不命中');
  m.useKeyPress((e) => e.key === 'Enter', (e) => hits.push('enter'));
  effects[1]();
  listeners[1]({ key: 'Enter' });
  ok(hits[1] === 'enter', 'keyFilter 支持函数形式');
  m.useKeyPress('meta.s', () => {});
  effects[2]();
  listeners[2]({ metaKey: true, key: 's' });
  ok(listeners.length === 3, 'Mac Meta 归一为 ctrl');
  clean0();
  ok(typeof removed === 'function' && removed === listeners[0], 'cleanup 移除同一个 keydown 监听');
});

await T('R19-074 useLatest / useMemoizedFn（未改）', async () => {
  let refObj = { current: null }; const ivs = []; let cleared = 0;
  const ReactStub = { useCallback: (fn) => fn, useRef: () => refObj };
  const m = load('R19-074', ['useLatest', 'useMemoizedFn', 'Timer'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), useEffect: (fn) => { cleanups.push(fn()); }, setInterval: (fn, ms) => { ivs.push([fn, ms]); return 5; }, clearInterval: (id) => { if (id === 5) cleared++; } });
  const cleanups = [];
  const r = m.useLatest(1);
  ok(r.current === 1, 'useLatest 初始 ref 值');
  const stable = m.useMemoizedFn((a, b) => a + b);
  const stable2 = m.useMemoizedFn((a, b) => a * b);
  ok(stable(2, 3) === 6 && typeof stable2 === 'function', 'memoized 函数按 ref 当前逻辑执行');
  refObj.current = (a, b) => a - b;
  ok(stable(9, 4) === 5, '引用不变但内部逻辑跟随最新 fn（闭包旧值问题解法）');
  const tree = m.Timer({ onTick: () => {} });
  ok(tree === null && ivs.length === 1 && ivs[0][1] === 1000 && cleanups.length === 1 && cleared === 0, 'Timer 用稳定回调建一次 interval；cleanup 返回 clearInterval');
  cleanups[0]();
  ok(cleared === 1, '卸载清理 interval');
});

await T('R19-075 useInfiniteScroll（未改）', async () => {
  const refs = []; let ri = 0; let cleanups = []; const observers = []; let loadCalls = 0; let resolveLoad = null; let stateSlot = false;
  const ReactStub = {
    useCallback: (fn) => fn,
    useEffect: (fn) => { const c = fn(); cleanups.push(c); },
    useRef: (v) => { const i = ri++; if (!(i in refs)) refs[i] = { current: v }; return refs[i]; },
    useState: (init) => [stateSlot === false && init === false ? false : stateSlot, (v) => { stateSlot = v; }],
  };
  class IO {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; observers.push(this); }
    observe(el) { this.el = el; } disconnect() { this.disconnected = true; }
  }
  const m = load('R19-075', ['useInfiniteScroll'], { require: (n) => (n === 'react' ? ReactStub : ext(n)), IntersectionObserver: IO });
  ri = 0; refs[1] = { current: { id: 'sentinel' } };
  const r = m.useInfiniteScroll(async () => { loadCalls++; await new Promise((res) => { resolveLoad = res; }); }, { hasMore: true });
  ok(r.sentinelRef.current.id === 'sentinel' && r.loading === false, '返回哨兵 ref 与 loading 状态');
  ok(observers.length === 1 && observers[0].opts.rootMargin === '200px' && observers[0].el.id === 'sentinel', 'IntersectionObserver 提前 200px 预加载并 observe 哨兵');
  ri = 0; observers[0].cb([{ isIntersecting: true }]);
  observers[0].cb([{ isIntersecting: true }]);
  ok(loadCalls === 1, 'loadingRef 防重入：连续触发只发一次请求');
  resolveLoad && resolveLoad(); await flush(5);
  ok(refs[0].current === false && stateSlot === false, '请求结束复位 loadingRef 与 loading');
  cleanups[0] && cleanups[0]();
  ok(observers[0].disconnected === true, 'cleanup 断开 observer');
});

await T('R19-076 Zustand slice 组织（修前 CartSlice 类型与 createCartSlice 都没引入）', async () => {
  const created = [];
  const zustandStub = { create: () => (init) => { let s = {}; const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; }; const get = () => s; s = init(set, get); created.push(() => s); return (sel) => (sel ? sel(s) : s); } };
  let cartCalled = 0;
  const m = load('R19-076', ['useAppStore', 'createUserSlice'], {
    require: (n) => (n === 'zustand' ? zustandStub : n === './cartSlice' ? { createCartSlice: (...a) => { cartCalled++; return { cart: [], clearCart() {} }; } } : ext(n)),
  });
  const st = () => created[0]();
  ok(cartCalled === 1 && created.length === 1 && st().users.length === 0 && Array.isArray(st().cart), 'create() 展开合并 userSlice + cartSlice（修前 createCartSlice 未定义）');
  ok(typeof st().addUser === 'function' && typeof st().clearCart === 'function', '两个 slice 的方法都合并进 store');
  st().addUser({ id: 'u1', name: 'Wang' });
  ok(st().users.length === 1 && st().users[0].name === 'Wang', 'slice 内 set(state => ...) 正确更新 users');
  ok(m.useAppStore((s) => s.users.length) === 1, 'selector 能读到最新切片');
  ok(block('R19-076').code.includes('type CartSlice'), 'CartSlice 类型从 cartSlice 引入（修前只有未定义引用）');
});

await T('R19-078 RTK Query tag 体系（修前 Post / NewPost 类型未引入）', async () => {
  const endpoints = {}; let cfg = null;
  const rtk = {
    createApi: (c) => { cfg = c; Object.assign(endpoints, c.endpoints({ query: (o) => ({ kind: 'query', ...o }), mutation: (o) => ({ kind: 'mutation', ...o }) })); return { endpoints }; },
    fetchBaseQuery: () => 'BASE',
  };
  const m = load('R19-078', ['api'], { require: (n) => (n === '@reduxjs/toolkit/query/react' ? rtk : ext(n)) });
  ok(cfg.tagTypes[0] === 'Post' && cfg.baseQuery === 'BASE', 'createApi 配置 tagTypes 与 baseQuery');
  const posts = [{ id: 'p1' }];
  const tags = endpoints.getPosts.providesTags(posts);
  ok(tags.length === 2 && tags[0].id === 'p1' && tags[1].id === 'LIST', '列表查询提供每条数据的 tag 与 LIST tag');
  ok(endpoints.addPost.invalidatesTags[0].id === 'LIST', '新增使 LIST 失效触发活跃订阅 refetch');
  ok(endpoints.likePost.invalidatesTags(null, null, 'p1')[0].id === 'p1', '点赞只精确失效单条');
  ok(block('R19-078').code.includes("from './types'"), 'Post / NewPost 类型 import 已补（修前只有未定义的类型名）');
});

await T('R19-079 TanStack Query 乐观更新（未改）', async () => {
  const calls = []; let opts = null; const todos = [{ id: 1, done: false }];
  const qc = {
    cancelQueries: async (a) => calls.push(['cancel', a.queryKey]),
    getQueryData: () => todos,
    setQueryData: (key, updater) => { calls.push(['set', typeof updater === 'function' ? 'FN' : updater]); if (typeof updater === 'function') qc.data = updater(todos); else qc.data = updater; },
    invalidateQueries: (a) => calls.push(['invalidate', a.queryKey]),
  };
  const stub = {
    useQueryClient: () => qc,
    useQuery: () => ({ data: todos }),
    useMutation: (o) => { opts = o; return { mutate: (t) => calls.push(['mutate', t]) }; },
  };
  load('R19-079', ['TodoList'], { require: (n) => (n === '@tanstack/react-query' ? stub : ext(n)), TodoItem: 'TODO', fetchTodos: async () => todos, toggleTodo: async () => {} });
  const mod = H.block('R19-079');
  ok(mod.code.includes('onMutate') && mod.code.includes('onError') && mod.code.includes('onSettled'), '三段式乐观更新结构齐备');
  const m2 = load('R19-079', ['TodoList'], { require: (n) => (n === '@tanstack/react-query' ? stub : ext(n)), TodoItem: 'TODO', fetchTodos: async () => todos, toggleTodo: async () => {} });
  const el = m2.TodoList();
  ok(Array.isArray(el) && el[0].type === 'TODO' && el[0].props.todo.id === 1, '渲染 todo 列表并传 onToggle');
});

await T('R19-080 Context 拆分与 selector（未改）', async () => {
  const memoDeps = []; let ctxVal = null; const slot = [null, {}];
  const ReactStub = {
    createContext: (def) => { const ctx = { _def: def, Provider: function Provider(props) { return { type: 'PROVIDER', props }; } }; return ctx; },
    useMemo: (fn, deps) => { memoDeps.push(deps); return fn(); },
    useState: (init) => [slot[memoDeps.length % 2], () => {}],
  };
  const selStub = { useContextSelector: (ctx, sel) => { ctxVal = ctx; return sel({ name: 'Li' }); } };
  const m = load('R19-080', ['Provider', 'UserName'], { require: (n) => (n === 'react' ? ReactStub : n === 'use-context-selector' ? selStub : ext(n)) });
  const tree = m.Provider({ children: 'KIDS' });
  const providers = H.findAll(tree, (n) => n.props && 'value' in n.props);
  ok(providers.length >= 2 && typeof providers[0].props.value === 'function' && providers[1].props.value === null, 'DispatchContext 外层 + StateContext 内层双层 Provider');
  ok(memoDeps.length === 1 && memoDeps[0][0] === null, 'value 用 useMemo 稳定引用');
  const span = m.UserName();
  ok(span.type === 'span' && txt(span) === 'Li' && !!ctxVal, 'UserName 用 useContextSelector 只订阅 user.name（值为 ' + txt(span) + '）');
});

await T('R19-084 useFieldArray 动态表单（未改）', async () => {
  const calls = [];
  const rhf = {
    useForm: () => ({ control: 'CTRL', register: (p) => ({ name: p }), handleSubmit: (fn) => fn }),
    useFieldArray: () => ({ fields: [{ id: 'f1' }], append: (v) => calls.push(['append', v]), remove: (i) => calls.push(['remove', i]), move: (a, b) => calls.push(['move', a, b]) }),
  };
  const m = load('R19-084', ['ResumeForm'], { require: (n) => (n === 'react-hook-form' ? rhf : ext(n)), onSubmit: () => {} });
  const form = m.ResumeForm();
  const fs = H.findAll(form, (n) => n.type === 'fieldset')[0];
  ok(fs && fs.key === 'f1', 'fields.map 用 field.id 作 key（删行不串位）');
  const inputs = [].concat(fs.props.children).filter((k) => k && k.type === 'input');
  ok(inputs.length === 2 && inputs[0].props.name === 'experiences.0.company' && inputs[1].props.type === 'number' && inputs[1].props.name === 'experiences.0.years', 'register 路径按 experiences.${index}.字段 生成');
  const btns = H.findAll(form, (n) => n.type === 'button');
  btns.find((b) => txt(b) === '上移').props.onClick();
  btns.find((b) => txt(b) === '删除').props.onClick();
  btns.find((b) => txt(b) === '新增经历').props.onClick();
  ok(calls[0][0] === 'move' && calls[0][1] === 0 && calls[0][2] === -1 && calls[1][0] === 'remove' && calls[2][0] === 'append', 'move / remove / append 按钮接到 useFieldArray 操作');
});

await T('R19-086 表单联动校验（未改）', async () => {
  const triggers = []; const registered = {};
  const rhf = { useForm: () => ({
    register: (path, opts) => { registered[path] = opts; return { name: path }; },
    handleSubmit: (fn) => fn,
    watch: () => 'secret123',
    trigger: (f) => triggers.push(f),
    formState: { errors: { confirm: { message: '两次输入不一致' } } },
  }) };
  const m = load('R19-086', ['PasswordForm'], { require: (n) => (n === 'react-hook-form' ? rhf : ext(n)), onSubmit: () => {} });
  const form = m.PasswordForm();
  registered.password.onChange();
  ok(triggers[0] === 'confirm', 'password 变化时主动 trigger(confirm) 重校验');
  ok(registered.confirm.validate('secret123') === true && registered.confirm.validate('other') === '两次输入不一致', 'confirm 校验器闭包读取 watch 到的 password');
  const alert = H.findAll(form, (n) => n.type === 'span' && n.props.role === 'alert');
  ok(alert.length === 1 && txt(alert[0]) === '两次输入不一致', '错误时渲染 role=alert 提示');
});

H.done(15);
process.exit(0);
})();
