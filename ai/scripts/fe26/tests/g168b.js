// g168 行为断言 B 段：MP-361 + R19-001 ~ R19-027（15 张：2 张改动 R19-020、022 + 13 张未改的冒烟）
// React 卡用自制 react / react-dom 替身 + JSX 自动运行时（hooks 由替身注入或 require('react') 提供）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g168b.js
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
await T('MP-361 客服工单上下文收集（未改）', async () => {
  const tickets = []; let errN = 0; const pages = [{ route: 'pages/a/index' }, { route: 'pages/b/index' }, { route: 'pages/c/index' }];
  const wx = { getDeviceInfo: () => ({ model: 'iPhone 15' }) };
  const m = load('MP-361', ['openTicket'], {
    wx, getCurrentPages: () => pages,
    errorBuffer: { last: (n) => { errN = n; return [{ msg: 'e1' }, { msg: 'e2' }]; } },
    api: { createTicket: async (p) => tickets.push(p) },
  });
  await m.openTicket({ title: '打不开' });
  ok(tickets.length === 1 && tickets[0].title === '打不开', '工单提交原问题描述');
  ok(tickets[0].trace.route === 'pages/a/index → pages/b/index → pages/c/index', '自动附页面路由栈');
  ok(tickets[0].trace.recentErrors.length === 2 && tickets[0].trace.recentErrors[0].msg === 'e1' && errN === 5, '附环形缓冲最近 5 条错误');
  ok(tickets[0].trace.device.model === 'iPhone 15', '附设备信息');
});

await T('R19-001 Actions 与 useTransition（未改；无 import，hooks 从注入桩取）', async () => {
  const updated = []; const alerts = [];
  const m = load('R19-001', ['UpdateNameForm'], {
    useTransition: () => [false, (fn) => { fn(); }],
    updateName: async (n) => { updated.push(n); return n === 'bad' ? '名字非法' : null; },
    alert: (msg) => alerts.push(msg),
  });
  const tree = m.UpdateNameForm();
  ok(tree.type === 'form' && typeof tree.props.action === 'function', '表单 action 绑定 handleSubmit（Action）');
  const kids = [].concat(tree.props.children);
  const input = kids.find((k) => k.type === 'input'); const btn = kids.find((k) => k.type === 'button');
  ok(input.props.disabled === false && btn.props.disabled === false && txt(btn) === '更新', '非 pending：输入与按钮可交互，文案「更新」');
  await tree.props.action({ get: (k) => (k === 'name' ? 'Bob' : undefined) }); await flush(10);
  ok(updated[0] === 'Bob' && alerts.length === 0, '提交表单：从 FormData 取值调异步 Action');
  await tree.props.action({ get: () => 'bad' }); await flush(10);
  ok(alerts[0] === '名字非法' && updated.length === 2, 'Action 返回错误：alert 提示');
});

await T('R19-002 useActionState（未改）', async () => {
  const saveCalls = []; let uasArgs = null;
  const ReactStub = { useActionState: (fn, init) => { uasArgs = [fn, init]; return [{ error: null }, 'FORM_ACTION', false]; } };
  const m = load('R19-002', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)), saveName: async (n) => saveCalls.push(n) });
  const tree = m.default();
  ok(uasArgs[0] && uasArgs[1].error === null, 'useActionState 接收 (submit, { error: null })');
  ok(tree.type === 'form' && tree.props.action === 'FORM_ACTION', 'form action 用返回的 formAction');
  const kids = [].concat(tree.props.children);
  ok(kids.some((k) => k && k.type === 'input' && k.props.name === 'name') && kids.some((k) => k && k.type === 'button' && k.props.disabled === false && txt(k) === '提交'), '初态：输入框 + 可用提交按钮');
  ok(!kids.some((k) => k && k.type === 'p'), '无错误时不渲染提示');
  const action = uasArgs[0];
  const r1 = await action(null, { get: () => '' });
  ok(r1.error === '姓名不能为空' && saveCalls.length === 0, '空姓名：返回错误对象，不调保存');
  const r2 = await action(null, { get: () => 'Li' });
  ok(r2.error === null && saveCalls[0] === 'Li', '合法姓名：保存并返回 error:null');
  const ReactStub2 = { useActionState: () => [{ error: '姓名不能为空' }, 'FA', true] };
  const m2 = load('R19-002', [], { require: (n) => (n === 'react' ? ReactStub2 : ext(n)), saveName: async () => {} });
  const tree2 = m2.default();
  const kids2 = [].concat(tree2.props.children);
  const p = kids2.find((k) => k && k.type === 'p');
  const btn2 = kids2.find((k) => k && k.type === 'button');
  ok(p && p.props.role === 'alert' && txt(p) === '姓名不能为空' && btn2.props.disabled === true && txt(btn2) === '提交中', '返回错误 + pending：提示 role=alert，按钮禁用显示提交中');
});

await T('R19-004 useOptimistic（未改）', async () => {
  let updater = null; const added = []; const sends = [];
  const m = load('R19-004', ['MessageList'], {
    require: (n) => (n === 'react' ? { useOptimistic: (msgs, up) => { updater = up; return [msgs, (t) => added.push(t)]; } } : ext(n)),
    sendMessage: async (t) => sends.push(t),
  });
  const msgs = [{ id: '1', text: 'hi' }];
  const tree = m.MessageList({ messages: msgs, sendMessage: async (t) => sends.push(t) });
  const ps = H.findAll(tree, (n) => n.type === 'p');
  ok(ps.length === 1 && txt(ps[0]) === 'hi', '基于真实 messages 渲染列表');
  const next = updater(msgs, 'new');
  ok(next.length === 2 && next[1].id === 'tmp' && next[1].text === 'new' && next[1].sending === true && msgs.length === 1, '更新函数是纯函数：返回追加临时消息的新数组，不改原数组');
  const form = H.findAll(tree, (n) => n.type === 'form')[0];
  await form.props.action({ get: (k) => (k === 'text' ? 'new' : undefined) });
  ok(added[0] === 'new' && sends[0] === 'new', '提交：先 addOptimisticMessage 立即显示，再 await 真实发送');
});

await T('R19-005 use(Promise) 与 cache（未改；实跑器 react 桩无 cache 属工具限制）', async () => {
  let cacheCalls = 0; let fetchCalls = 0; const used = [];
  const ReactStub = {
    use: (p) => { used.push(p); return p.__value; },
    cache: (fn) => { cacheCalls++; let done = false; let v; return () => { if (!done) { v = fn(); done = true; } return v; }; },
    Suspense: 'SUSPENSE',
  };
  const m = load('R19-005', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)), fetchComments: async () => { fetchCalls++; return [{ id: 1, text: 'c1' }]; } });
  ok(cacheCalls === 1, '模块级用 cache() 包住数据源，不随渲染重建函数');
  const tree1 = m.default();
  const tree2 = m.default();
  const c1 = tree1.props.children; const c2 = tree2.props.children;
  ok(tree1.type === 'SUSPENSE' && tree1.props.fallback.type === 'p' && txt(tree1.props.fallback) === '评论加载中...', '外层 Suspense fallback 文案');
  ok(c1.props.commentsPromise === c2.props.commentsPromise && fetchCalls === 1, '两次渲染拿到同一个 Promise（cache 生效，不会无限 suspend）');
  const p = await c1.props.commentsPromise;
  p.__value = p;
  const list = c1.type({ commentsPromise: p });
  ok(list.type === 'ul' && H.findAll(list, (n) => n.type === 'li').length === 1 && txt(list).includes('c1'), 'use 读取结果后渲染评论列表');
  ok(used[0] === p, 'use 收到同一个 commentsPromise');
});

await T('R19-008 ref cleanup（未改）', async () => {
  const refs = [];
  const m = load('R19-008', ['VideoPlayer'], { require: (n) => (n === 'react' ? { useRef: (v) => { const r = { current: v }; refs.push(r); return r; } } : ext(n)) });
  const tree = m.VideoPlayer({ src: '/a.mp4' });
  ok(tree.type === 'video' && tree.props.src === '/a.mp4' && typeof tree.props.ref === 'function', 'video 挂 ref 回调');
  ok(refs[0].current === null, '初始 ref.current 为 null');
  const ret = tree.props.ref({ tag: 'NODE' });
  ok(refs[0].current.tag === 'NODE' && typeof ret === 'function', 'ref 回调挂节点并返回 cleanup 函数');
  ret();
  ok(refs[0].current === null, 'cleanup 执行：ref.current 复位为 null');
});

await T('R19-015 合成事件（未改）', async () => {
  let stopped = 0; const c = cap();
  const m = load('R19-015', ['EventDemo'], { console: c });
  const tree = m.EventDemo();
  ok(tree.type === 'button' && typeof tree.props.onClick === 'function', 'button 绑 onClick');
  const ev = { stopPropagation: () => { stopped++; }, nativeEvent: { type: 'click' }, target: 'T', currentTarget: 'C' };
  tree.props.onClick(ev);
  ok(stopped === 1 && flat(c.logs) === 'click T C', 'e.stopPropagation() + e.nativeEvent.type / target / currentTarget 可读');
});

await T('R19-016 useState 函数式更新（未改）', async () => {
  const holder = { value: -1 };
  const batch = [];
  const m = load('R19-016', ['Counter'], { useState: (init) => { if (holder.value === -1) holder.value = init; return [holder.value, (v) => batch.push(v)]; } });
  const tree = m.Counter();
  const kids = [].concat(tree.props.children);
  const btn = kids.find((k) => k.type === 'button'); const p = kids.find((k) => k.type === 'p');
  ok(txt(btn) === '加三' && p.props.children === 0, '初值 0');
  btn.props.onClick();
  ok(batch.length === 3 && batch.every((f) => typeof f === 'function'), '一次点击排入 3 个函数式更新');
  let s = holder.value;
  for (const f of batch) s = f(s);
  ok(s === 3, '基于最新值依次 +1，结果 3（直接写 count+1 只会 +1）');
  holder.value = s;
  const tree2 = m.Counter();
  ok(H.findAll(tree2, (n) => n.type === 'p')[0].props.children === 3, '重渲染后显示 3');
});

await T('R19-018 useEffect 依赖与竞态（未改）', async () => {
  const effects = []; const sets = []; const fetches = []; const errors = [];
  const m = load('R19-018', ['Profile'], {
    useState: () => [null, (v) => sets.push(v)],
    useEffect: (fn, deps) => effects.push([fn, deps]),
    fetchUser: (id, opts) => new Promise((res, rej) => fetches.push({ id, signal: opts.signal, res, rej })),
    console: { error: (e) => errors.push(e) },
  });
  const tree = m.Profile({ userId: 'u1' });
  ok(tree.type === 'p' && txt(tree) === '加载中', '初始 loading 文案');
  ok(effects.length === 1 && JSON.stringify(effects[0][1]) === '["u1"]', '依赖数组为 [userId]');
  const cleanup = effects[0][0]();
  ok(fetches.length === 1 && fetches[0].id === 'u1' && fetches[0].signal && typeof fetches[0].signal.aborted === 'boolean', 'effect 内按 userId 发请求并带 AbortController.signal');
  cleanup();
  ok(fetches[0].signal.aborted === true, '清理函数 abort 旧请求');
  fetches[0].res({ name: 'OLD' }); await flush(10);
  ok(sets.length === 0, '旧请求晚到：ignore 标记丢弃，不覆盖新数据');
  m.Profile({ userId: 'u2' });
  ok(effects.length === 2 && effects[1][1][0] === 'u2', 'userId 变化重新运行 effect');
  effects[1][0]();
  ok(fetches[1].id === 'u2', '按新 userId 发请求');
  fetches[1].res({ name: 'NEW' }); await flush(10);
  ok(sets.length === 1 && sets[0].name === 'NEW', '有效请求结果写入 state');
  fetchUserErr: {
    effects[1][0]();
    const f3 = fetches[2];
    const eAbort = new Error('aborted'); eAbort.name = 'AbortError';
    f3.rej(eAbort); await flush(10);
    ok(errors.length === 0, 'AbortError 静默忽略');
    effects[1][0]();
    fetches[3].rej(new Error('network')); await flush(10);
    ok(errors.length === 1 && errors[0].message === 'network', '其他错误进 console.error');
  }
});

await T('R19-020 StrictMode 双执行（修前 import 只引了 StrictMode，组件里的 useEffect 未定义）', async () => {
  const c = cap(); const effects = []; let rendered = null; let rootEl = null; let docId = '';
  const reactStub = { StrictMode: 'STRICT', useEffect: (fn) => effects.push(fn) };
  const rdStub = { createRoot: (el) => ({ render: (node) => { rootEl = el; rendered = node; } }) };
  const doc = { getElementById: (id) => { docId = id; return { id }; } };
  const m = load('R19-020', ['EffectProbe'], { require: (n) => (n === 'react' ? reactStub : n === 'react-dom/client' ? rdStub : ext(n)), document: doc, console: c });
  ok(docId === 'root' && rootEl.id === 'root' && rendered.type === 'STRICT', 'createRoot(root).render(<StrictMode>…)');
  ok(rendered.props.children.type === m.EffectProbe, 'StrictMode 包住 EffectProbe');
  const tree = m.EffectProbe();
  ok(tree.type === 'p' && txt(tree) === '观察控制台', '组件渲染 p 文案');
  const clean1 = effects[0]();
  ok(flat(c.logs) === '副作用执行' && typeof clean1 === 'function', 'effect 执行并返回清理函数');
  clean1();
  ok(flat(c.logs) === '副作用执行|清理执行', '清理阶段打点');
  effects[0]();
  ok(flat(c.logs) === '副作用执行|清理执行|副作用执行', '开发模式双执行顺序：副作用 → 清理 → 副作用');
});

await T('R19-022 memo + useCallback（修前顶层 memo(...) 未引入，加载即 ReferenceError）', async () => {
  const c = cap(); const sets = [];
  const reactStub = { memo: (fn) => fn, useCallback: (fn) => fn, useState: (init) => [init, (v) => sets.push(v)] };
  const m = load('R19-022', ['Child', 'Parent'], { require: (n) => (n === 'react' ? reactStub : ext(n)), console: c });
  let selected = 0;
  const child = m.Child({ onSelect: () => { selected++; }, label: 'L' });
  ok(child.type === 'button' && txt(child) === 'L' && typeof child.props.onClick === 'function', 'Child 渲染 button，onSelect 挂到 onClick');
  child.props.onClick(); ok(selected === 1 && flat(c.logs) === 'render Child L', '点击触发父传入回调，Child 渲染打点');
  const parent = m.Parent();
  const kids = [].concat(parent.props.children);
  const btn = kids.find((k) => k && k.type === 'button'); const childEl = kids.find((k) => k && k.type === m.Child);
  ok(childEl && childEl.props.label === '选择' && typeof childEl.props.onSelect === 'function', 'Parent 渲染 Child 并传 label + 稳定引用回调');
  btn.props.onClick();
  ok(sets[0] === 1, '父组件 count 0 → 1（setCount(count+1)）');
  childEl.props.onSelect();
  ok(c.logs[c.logs.length - 1][0] === 'selected', 'useCallback 包住的 handleSelect 可调用');
});

await T('R19-023 useRef 两大用途（未改）', async () => {
  const refs = []; const ivs = []; const cleared = []; const batch = []; let focused = 0;
  const m = load('R19-023', ['Stopwatch'], {
    useRef: (v) => { const r = { current: v }; refs.push(r); return r; },
    useState: (init) => [init, (v) => batch.push(v)],
    setInterval: (fn, ms) => { ivs.push([fn, ms]); return 77; },
    clearInterval: (id) => cleared.push(id),
  });
  const tree = m.Stopwatch();
  const kids = [].concat(tree.props.children);
  const input = kids.find((k) => k.type === 'input'); const btns = kids.filter((k) => k.type === 'button'); const p = kids.find((k) => k.type === 'p');
  ok(input.props.ref === refs[0] && [].concat(p.props.children).join('') === '0s', 'input 挂 DOM ref，初始 0s');
  refs[0].current = { focus: () => focused++ };
  btns[0].props.onClick();
  ok(ivs.length === 1 && ivs[0][1] === 1000 && refs[1].current === 77 && focused === 1, '开始：定时器 id 存 ref + 聚焦输入框');
  ivs[0][0]();
  ok(batch.length === 1 && batch[0](0) === 1, '定时器回调里函数式 setElapsed(s => s + 1)');
  btns[1].props.onClick();
  ok(cleared[0] === 77, '停止：按 ref 里的 id clearInterval');
});

await T('R19-024 useContext（未改）', async () => {
  let ctxVal = null; let ctxObj = null; const memoCalls = []; const setters = [];
  const ReactStub = {
    createContext: (def) => { const ctx = { _def: def, Provider: function Provider(props) { return { type: 'PROVIDER', props }; } }; ctxObj = ctx; return ctx; },
    useContext: (ctx) => { ok(ctx === ctxObj, 'useContext 传入同一个 Context 对象'); return ctxVal; },
    useMemo: (fn, deps) => { memoCalls.push(deps); return fn(); },
    useState: (init) => [init, (v) => setters.push(v)],
  };
  const m = load('R19-024', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const tree = m.default();
  ok(tree.type === ctxObj.Provider && tree.props.value.lang === 'zh' && typeof tree.props.value.setLang === 'function', 'Provider 收到稳定 value { lang, setLang }');
  ok(memoCalls[0].length === 1 && memoCalls[0][0] === 'zh', 'useMemo 依赖 [lang]');
  const childEl = tree.props.children;
  ctxVal = { lang: 'en', setLang: (v) => setters.push(v) };
  const child = childEl.type();
  const kids = [].concat(child.props.children);
  const p = kids.find((k) => k.type === 'p'); const btn = kids.find((k) => k.type === 'button');
  ok([].concat(p.props.children).join('') === '当前语言 en', '子组件读 Context 渲染语言');
  btn.props.onClick();
  ok(setters[0] === 'zh', '切换按钮用 Context 里的 setLang');
});

await T('R19-025 useReducer（未改）', async () => {
  const dispatches = []; let reducerFn = null;
  const ReactStub = { useReducer: (fn, init) => { reducerFn = fn; return [init, (a) => dispatches.push(a)]; } };
  const m = load('R19-025', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const tree = m.default();
  const btns = H.findAll(tree, (n) => n.type === 'button');
  ok(btns.length === 2 && txt(btns[0]) === '添加' && txt(btns[1]) === '清空', '列表操作区：添加 / 清空');
  btns[0].props.onClick();
  ok(dispatches[0].type === 'add' && dispatches[0].payload.text === '新任务' && typeof dispatches[0].payload.id === 'number', '添加：dispatch({ type:"add", payload })');
  btns[1].props.onClick();
  ok(dispatches[1].type === 'clear', '清空：dispatch({ type:"clear" })');
  const s0 = { todos: [] };
  const s1 = reducerFn(s0, dispatches[0]);
  ok(s1 !== s0 && s1.todos.length === 1 && s0.todos.length === 0, 'reducer 纯函数：返回新对象不改旧 state');
  const s2 = reducerFn(s1, { type: 'remove', id: s1.todos[0].id });
  ok(s2.todos.length === 0, 'remove 按 id 过滤');
  const s3 = reducerFn(s1, { type: 'clear' });
  ok(s3.todos.length === 0, 'clear 清空 todos');
  ok(reducerFn(s1, { type: 'unknown' }) === s1, '未知 action 返回原 state');
});

await T('R19-027 useId（未改）', async () => {
  let seq = 0;
  const ReactStub = { useId: () => 'r' + (++seq) };
  const m = load('R19-027', [], { require: (n) => (n === 'react' ? ReactStub : ext(n)) });
  const tree = m.default();
  const fields = [].concat(tree.props.children);
  ok(fields.length === 2 && typeof fields[0].type === 'function', 'Form 渲染两个 Field');
  const a = fields[0].type({ label: '用户名' });
  const b = fields[1].type({ label: '邮箱' });
  const aKids = [].concat(a.props.children); const bKids = [].concat(b.props.children);
  const labelA = aKids.find((k) => k.type === 'label'); const inputA = aKids.find((k) => k.type === 'input');
  ok(labelA.props.htmlFor === inputA.props.id && inputA.props.id === 'r1' && txt(labelA) === '用户名', 'label htmlFor 与 input id 同一 useId 值');
  const inputB = bKids.find((k) => k.type === 'input');
  ok(inputB.props.id === 'r2' && inputB.props.id !== inputA.props.id, '组件复用时各自唯一（r1 / r2）');
});

H.done(15);
process.exit(0);
})();
