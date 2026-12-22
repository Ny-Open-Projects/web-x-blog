// g203 第二段行为断言：ZSM-201 ~ ZSM-296（12 张，含 2 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g203b.js
const H = require('../lib/hooks.js');
const { J, load, ok, T, h, hookStubs, findAll, textOf, tick, throws } = H;
const ext = (table) => (n) => { if (n in table) return table[n]; throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const defer = () => { let res; const p = new Promise((r) => { res = r; }); return { p, res }; };

(async () => {
await T('ZSM-201 queryFn 闭包与取消', async () => {
  let opt, res; const urls = [];
  const { Search } = load('ZSM-201', ['Search'], { require: ext({ '@tanstack/react-query': { useQuery: (o) => { opt = o; return { data: { q: 'x' } }; } } }), fetch: async (url, o) => { urls.push([url, o.signal]); return res || { ok: true, json: async () => ({ q: url }) }; } });
  const el = h().mount(Search, { keyword: 'a&b=#中 x', lang: 'zh' });
  ok(J(opt.queryKey) === '["search","a&b=#中 x","zh"]' && el.type === 'pre', '参与请求的变量都进 key');
  const ac = new AbortController();
  await opt.queryFn({ signal: ac.signal, queryKey: opt.queryKey });
  ok(urls.length === 1 && urls[0][1] === ac.signal && decodeURIComponent(urls[0][0]).replace(/\+/g, ' ') === '/api/search?q=a&b=#中 x&lang=zh', '参数编码后再拼查询串，signal 透传给 fetch（修前 kw 里的 & # 会把查询串拆坏）');
  res = { ok: false, status: 500, json: async () => ({}) };
  ok((await throws(() => opt.queryFn({ signal: ac.signal, queryKey: opt.queryKey }))) === 'HTTP 500', '非 2xx 抛错');
});

await T('ZSM-202 按错误类型重试（未改动）', async () => {
  let cfg;
  load('ZSM-202', [], { require: ext({ '@tanstack/react-query': { QueryClient: class { constructor(c) { cfg = c; } } } }) });
  const retry = cfg.defaultOptions.queries.retry, rd = cfg.defaultOptions.queries.retryDelay;
  ok(retry(0, { status: 500 }) === true && retry(2, { status: 503 }) === true && retry(3, { status: 503 }) === false, '5xx 最多 3 次');
  ok([400, 401, 403, 404, 422, 429].every((s) => retry(0, { status: s }) === false) && retry(0, { response: { status: 404 } }) === false, '4xx（含 429，按题面「4xx 不重试」）确定性失败');
  ok(retry(0, { name: 'AbortError' }) === false && retry(0, {}) === true && retry(0, new TypeError('Failed to fetch')) === true, '取消不重试，网络错误重试');
  ok(rd(0) === 1000 && rd(1) === 2000 && rd(3) === 8000 && rd(10) === 30000, 'retryDelay 指数退避封顶');
  ok(cfg.defaultOptions.mutations.retry === 0, 'mutation 默认不重试');
});

await T('ZSM-203 QueryCache 全局 toast', async () => {
  const cfg = []; const toasts = []; let redirected = 0, qOpt;
  const { queryClient, StockPrice } = load('ZSM-203', ['queryClient', 'StockPrice'], { require: ext({ '@tanstack/react-query': { QueryClient: class { constructor(c) { cfg.push(c); } }, QueryCache: class { constructor(o) { this.o = o; } }, MutationCache: class { constructor(o) { this.o = o; } } }, './toast': { toast: { error: (m) => toasts.push(m) } } }), redirectLogin: () => { redirected++; }, useQuery: (o) => { qOpt = o; return { data: 'D' }; }, fetchStock: async () => 'D' });
  const onQ = cfg[0].queryCache.o.onError, onM = cfg[0].mutationCache.o.onError;
  onQ({ status: 500, message: 'oops' }, { meta: { silent: true } });
  ok(toasts.length === 0 && redirected === 0, '静默查询不 toast');
  onQ({ status: 401 }, { meta: {} });
  ok(redirected === 1 && toasts.length === 0, '401 走登录');
  onQ({ status: 500, message: 'oops' }, {});
  ok(J(toasts) === '["oops"]', '其他错误 toast');
  const mut = (meta) => ({ options: { meta } });
  onM({ status: 422, message: '余额不足' }, {}, {}, mut({ errorMessage: '自定义文案' }));
  onM({ status: 500, message: 'TypeError' }, {}, {}, mut(undefined));
  onM({ status: 422, message: '余额不足' }, {}, {}, mut(undefined));
  onM({}, {}, {}, mut(undefined));
  ok(J(toasts.slice(1)) === '["自定义文案","服务异常，请稍后重试","余额不足","操作失败"]', 'mutation：meta 文案优先，4xx / 5xx 分级');
  ok(h().mount(StockPrice, { id: 7 }) === 'D' && J(qOpt.queryKey) === '["stock",7]' && qOpt.meta.silent === true, '查询侧用 meta 声明行为（修前是模块顶层的 hook 调用）');
});

await T('ZSM-205 离线 mutation 排队', async () => {
  const rec = {}; const listeners = [];
  class QueryClient { constructor(o) { rec.opts = o; } async resumePausedMutations(k) { rec.resumed = (rec.resumed ?? 0) + 1; rec.key = k; } }
  load('ZSM-205', [], { require: ext({ '@tanstack/query-sync-storage-persister': { createSyncStoragePersister: (o) => { rec.persister = o; return 'P'; } }, '@tanstack/react-query-persist-client': { persistQueryClient: (o) => { rec.persist = o; } }, '@tanstack/react-query': { QueryClient, onlineManager: { addEventListener: (ev, fn) => { listeners.push([ev, fn]); } } } }), localStorage: 'LS' });
  const m = rec.opts.defaultOptions.mutations;
  ok(m.networkMode === 'offlineFirst' && J(m.scope) === '{"id":"op"}' && m.mutationKey === undefined, 'offlineFirst + scope（串行重放靠 scope，不是 mutationKey）');
  ok(rec.persist.queryClient instanceof QueryClient && rec.persist.persister === 'P' && rec.persister.storage === 'LS', 'persistQueryClient 拿到的是已定义的 client（修前先用后定义，TDZ 报错）');
  ok(listeners.length === 1 && listeners[0][0] === 'online', '监听 online');
  await listeners[0][1]();
  ok(rec.resumed === 1, '恢复暂停的 mutation');
});

await T('ZSM-209 v4 → v5 回调迁移', async () => {
  let v4;
  const mod = load('ZSM-209', ['CartV4'], { useQuery: (o) => { v4 = o; }, fetchCart: async () => ({}), setLocal: () => {} });
  h().mount(mod.CartV4, { id: 1 });
  ok(typeof v4.onSuccess === 'function' && J(v4.queryKey) === '["cart",1]', '❌ v4 写法保留为对照（修前是模块顶层的 hook 调用，加载即 ReferenceError）');
  const tracked = []; const hh = h(); const data = { items: [{ price: 2 }, { price: 3 }] };
  const useQuery = (o) => { const base = { data, isSuccess: true }; return o.select ? { ...base, data: o.select(data) } : base; };
  const { CartSummary } = load('ZSM-209', ['CartSummary'], { ...hookStubs(hh), useQuery, fetchCart: async () => ({}), analytics: { track: (ev, d) => tracked.push([ev, d]) } });
  const el = hh.mount(CartSummary, {});
  ok(textOf(el) === '合计 5' && tracked.length === 1 && tracked[0][0] === 'cart_loaded' && tracked[0][1] === data, '派生用 select；UI 副作用用 effect');
  hh.rerender({});
  ok(tracked.length === 1, '依赖没变不重复触发');
});

await T('ZSM-219 401 刷新联动', async () => {
  const setup = (fetchImpl, refreshImpl) => {
    const log = []; const qc = { clear: () => { log.push('clear'); } }; const loc = { href: '/orders' };
    const { request } = load('ZSM-219', ['request'], { fetch: (url, opt) => { log.push('fetch:' + url); return fetchImpl(url, opt); }, refreshToken: () => { log.push('refresh'); return refreshImpl(); }, queryClient: qc, location: loc });
    return { request, log, qc, loc };
  };
  const res = (status, tag) => ({ status, tag });
  const a = setup(async () => res(200, 'A'));
  ok((await a.request('/api/a')).tag === 'A' && a.log.join() === 'fetch:/api/a', '正常请求不触发刷新');
  let n = 0;
  const b = setup(async () => (++n === 1 ? res(401) : res(200, 'replay')), async () => true);
  ok((await b.request('/api/a', { headers: { h: 1 } })).tag === 'replay' && b.log.join() === 'fetch:/api/a,refresh,fetch:/api/a', '401 → 单飞刷新 → 重放原请求');
  const gate = defer(); let c;
  c = setup(async () => res(401), async () => { await gate.p; return true; });
  const ps = [c.request('/api/x'), c.request('/api/y'), c.request('/api/z')];
  await tick(5);
  ok(c.log.filter((l) => l === 'refresh').length === 1, '并发 401 只触发一次刷新（single-flight）');
  gate.res();
  const rs = await Promise.all(ps);
  ok(rs.every((r) => r.status === 401) && c.log.filter((l) => l === 'refresh').length === 1 && c.log.filter((l) => l === 'fetch:/api/x').length === 2, '三个请求都重放一次；重放仍 401 不再循环（修前会无限刷新重放）');
  const d = setup(async () => res(401), async () => false);
  const rd = await d.request('/api/a');
  ok(rd.status === 401 && d.log.join() === 'fetch:/api/a,refresh,clear' && d.loc.href === '/login', '刷新返回 false：清缓存 + 跳登录');
  const e = setup(async () => res(401), async () => { throw new Error('refresh 500'); });
  const re = await e.request('/api/a');
  ok(re.status === 401 && e.log.join() === 'fetch:/api/a,refresh,clear' && e.loc.href === '/login', '刷新接口抛错也按刷新失败处理，不向调用方抛（修前 await refreshing 会直接 reject）');
  const f = setup(async () => res(401), async () => true);
  const rf = await f.request('/api/refresh');
  ok(rf.status === 401 && f.log.join() === 'fetch:/api/refresh', '刷新接口自己 401 不再触发刷新');
});

await T('ZSM-241 框架无关 store（未改动）', async () => {
  const { appStore } = load('ZSM-241', ['appStore']);
  const got = [];
  ok(J(appStore.get()) === '{"theme":"dark"}', '初值');
  const un = appStore.sub((s) => got.push(s.theme));
  appStore.set({ theme: 'light', user: 'u' });
  ok(got.length === 1 && got[0] === 'light' && J(appStore.get()) === '{"theme":"light","user":"u"}', '浅合并并通知');
  un(); appStore.set({ theme: 'dark' });
  ok(got.length === 1 && typeof un === 'function', '退订后不再通知');
});

await T('ZSM-249 跨边界序列化', async () => {
  const { toDTO, fromDTO } = load('ZSM-249', ['toDTO', 'fromDTO']);
  const d = new Date(1700000000000);
  const state = { title: 'Doc', createdAt: d, tags: new Map([['a', 1], [d, new Set([new Date(1)])]]), ids: new Set([1, 2]), plain: ['hot', 'new'], nested: { at: d, fn() { return 1; } }, n: 0, flag: false, nothing: null };
  const dto = toDTO(state);
  ok(J(dto) === J(JSON.parse(J(dto))), 'DTO 是纯 JSON 数据');
  ok(J(dto.createdAt) === '{"$t":"date","v":1700000000000}' && J(dto.plain) === '["hot","new"]' && dto.nested.fn === undefined, 'Date → 时间戳；普通数组不变；函数不跨边界');
  const back = fromDTO(JSON.parse(J(dto)));
  const keys = [...back.tags.keys()], vals = [...back.tags.values()];
  ok(back.createdAt instanceof Date && back.createdAt.getTime() === d.getTime() && back.nested.at instanceof Date, 'Date 还原');
  ok(back.tags instanceof Map && back.tags.get('a') === 1 && keys[1] instanceof Date && keys[1].getTime() === d.getTime() && vals[1] instanceof Set && [...vals[1]][0].getTime() === 1, 'Map 的键值、嵌套的 Set / Date 都还原');
  ok(back.ids instanceof Set && back.ids.has(1) && J(back.plain) === '["hot","new"]' && back.n === 0 && back.flag === false && back.nothing === null && back.title === 'Doc', 'Set / 数组 / 基本类型还原');
  const rt = (v) => fromDTO(JSON.parse(J(toDTO(v))));
  ok(J(rt(['a', 'bcd'])) === '["a","bcd"]' && rt([]).length === 0 && J(rt({ a: [1, { b: null }] })) === '{"a":[1,{"b":null}]}' && rt('x') === 'x' && rt(null) === null, '普通字符串数组原样往返（修前 fromDTO 一律 new Map，遇到普通数组会抛 Iterator value … is not an entry）');
  ok(rt({ at: null }).at === null && rt({ at: 5 }).at === 5, '不是 Date 的字段不动');
});

await T('ZSM-262 undo/redo 栈', async () => {
  let now = 1000;
  const { createHistory } = load('ZSM-262', ['createHistory'], { Date: Object.assign(Object.create(Date), { now: () => now }) });
  const S = (n) => ({ n });
  const hist = createHistory();
  hist.push(S(0), 'edit');
  ok(J(hist.undo(S(1))) === '{"n":0}' && J(hist.undo(S(0))) === '{"n":0}', 'undo 弹回上一态；栈空时原样返回');
  ok(J(hist.redo(S(0))) === '{"n":1}' && J(hist.redo(S(1))) === '{"n":1}', 'redo 从 future 取回；栈空时原样返回');
  now = 5000;
  const h2 = createHistory();
  h2.push(S(0), 'a'); now += 1000; h2.undo(S(1));
  h2.push(S(0), 'b');
  ok(J(h2.undo(S(2))) === '{"n":0}' && J(h2.redo(S(0))) === '{"n":2}', '新动作清空 redo 栈（分叉丢弃）');
  const h3 = createHistory();
  h3.push(S(0), 'title'); now += 100; h3.push(S(1), 'title'); now += 100; h3.push(S(2), 'title');
  ok(J(h3.undo(S(3))) === '{"n":0}', '合并窗口内同字段的连续输入只记一步');
  now += 400; h3.push(S(0), 'title');
  ok(J(h3.undo(S(9))) === '{"n":0}', '隔了合并窗口就算新的一步');
  now += 1000;
  const h4 = createHistory();
  h4.push(S(0), 'title'); now += 50; h4.undo(S(1));
  h4.push(S(0), 'title');
  ok(J(h4.undo(S(2))) === '{"n":0}' && J(h4.redo(S(0))) === '{"n":2}', '撤销后马上在同一字段输入：算新的一步（可撤销、redo 栈被清空）');
  now += 1000;
  const h5 = createHistory(2);
  h5.push(S(0), 'a'); now += 1000; h5.push(S(1), 'a'); now += 1000; h5.push(S(2), 'a');
  ok(J(h5.undo(S(3))) === '{"n":2}' && J(h5.undo(S(2))) === '{"n":1}' && J(h5.undo(S(1))) === '{"n":1}', '栈容量上限，FIFO 淘汰');
  now += 1000;
  const h6 = createHistory(1);
  h6.push(S(0), 'a'); now += 1000; h6.push(S(1), 'a'); now += 1000; h6.push(S(2), 'a');
  ok(J(h6.undo(S(3))) === '{"n":2}' && J(h6.undo(S(2))) === '{"n":2}', 'limit = 1 时也只留 1 步（修前 slice(-(limit - 1)) 等于 slice(0)，不限长）');
  now += 1000;
  const h7 = createHistory();
  h7.push(S(0), 'a'); now += 10; h7.push(S(1), 'b');
  ok(J(h7.undo(S(2))) === '{"n":1}' && J(h7.undo(S(1))) === '{"n":0}', '不同字段不合并');
  const h8 = createHistory(2);
  h8.push(S(0), 'a'); now += 1000; h8.push(S(1), 'a'); now += 1000; h8.undo(S(2)); now += 1000; h8.redo(S(1));
  ok(J(h8.undo(S(2))) === '{"n":1}' && J(h8.undo(S(1))) === '{"n":0}' && J(h8.undo(S(0))) === '{"n":0}', '重做回填也受上限约束');
});

await T('ZSM-266 录制 → 脚本', async () => {
  const { toPlaywrightTest, recording, q, step } = load('ZSM-266', ['toPlaywrightTest', 'recording', 'q', 'step']);
  const out = toPlaywrightTest('cart-flow', recording);
  ok(out === "test('cart-flow', async ({ page }) => {\n  await page.goto('/cart'); await page.click('.add-btn'); await page.fill('#qty', '2'); await expect(page.locator('.count')).toHaveText('2')\n})", '录制的动作流转成 Playwright 用例（与手写版逐字一致）');
  ok(q("a'b\\c") === "'a\\'b\\\\c'" && q(2) === "'2'" && q(undefined) === "'undefined'", '字符串字面量转义');
  ok(step({ type: 'scroll' }) === null, '未知动作不生成代码');
  const o2 = toPlaywrightTest('t', { url: '/x', actions: [{ type: 'scroll' }, { type: 'assert', snapshot: { cartCount: 2 } }] });
  ok(!o2.includes('scroll') && o2.includes("await page.goto('/x'); await expect(page.locator('.count')).toHaveText('2')"), '未知动作跳过，断言从快照生成');
});

await T('ZSM-294 乐观更新冲突合并', async () => {
  let opts; const cache = new Map(); const log = []; const dialogs = []; let apiImpl;
  const qc = {
    cancelQueries: async (o) => { log.push('cancel'); },
    getQueryData: (k) => cache.get(J(k)),
    setQueryData: (k, v) => { const next = typeof v === 'function' ? v(cache.get(J(k))) : v; if (next === undefined) return; log.push('set'); cache.set(J(k), next); },   // 与库一致：传 undefined 不更新
  };
  const { useSaveDoc } = load('ZSM-294', ['useSaveDoc'], { useMutation: (o) => { opts = o; return o; }, api: { saveDoc: (...a) => { log.push('save:' + J(a[1])); return apiImpl(...a); } }, openConflictDialog: (o) => { dialogs.push(o); } });
  const base = { id: 'd', version: 3, title: 'T0', status: 'draft', body: 'B0' };
  const K = '["doc","d"]';
  cache.set(K, base);
  ok(useSaveDoc(qc, 'd') === opts, '返回 mutation');
  const ctx = await opts.onMutate({ title: 'T1' });
  ok(ctx.prev === base && cache.get(K).title === 'T1' && cache.get(K)._pending === true && log[0] === 'cancel', '乐观更新前先取消在途重取，并留下快照');
  cache.set(K, base);
  await opts.onError({ status: 500 }, { title: 'T1' }, { prev: base });
  ok(cache.get(K) === base, '普通失败回滚');
  const remote = { ...base, status: 'published', version: 4 };
  cache.set(K, base); log.length = 0; dialogs.length = 0;
  apiImpl = async (id, vars) => ({ ...remote, ...vars, version: 5 });
  await opts.onError({ status: 409, body: { server: remote } }, { title: 'T1' }, { prev: base });
  ok(dialogs.length === 0 && log.map((l) => l.split(':')[0]).join('>') === 'set>save>set', '字段级无交集：静默合并，不弹窗');
  ok(log.includes('save:' + J({ title: 'T1', baseVersion: 4 })) && cache.get(K).version === 5 && cache.get(K).title === 'T1' && cache.get(K).status === 'published', '基于服务端最新版本号重提，结果落缓存');
  const remote2 = { ...base, title: 'HIS', version: 4 };
  cache.set(K, base); log.length = 0; dialogs.length = 0;
  await opts.onError({ status: 409, body: { server: remote2 } }, { title: 'T1' }, { prev: base });
  ok(dialogs.length === 1 && dialogs[0].local.title === 'T1' && dialogs[0].remote.title === 'HIS' && cache.get(K).remote.title === 'HIS' && cache.get(K).title === 'T0' && log.join('>') === 'set', '同字段冲突：回滚到快照 + 保留冲突现场 + 弹对比面板');
  cache.set(K, base); log.length = 0; dialogs.length = 0;
  let k = 0; apiImpl = async () => { if (++k === 1) throw { status: 409, body: { server: remote2 } }; return {}; };
  await opts.onError({ status: 409, body: { server: remote } }, { title: 'T1' }, { prev: base });
  ok(dialogs.length === 1 && dialogs[0].remote.title === 'HIS', '重提又撞上别人：转人工');
  cache.set(K, base); log.length = 0; dialogs.length = 0;
  apiImpl = async () => { throw { status: 0, message: 'net' }; };
  const e = await throws(() => opts.onError({ status: 409, body: { server: remote } }, { title: 'T1' }, { prev: base }));
  ok(e === 'net' && dialogs.length === 0 && cache.get(K).title === 'T0' && cache.get(K).status === 'published', '重提遇到网络错误：回到服务端版本并向上抛');
  cache.set(K, base);
  await opts.onError({ status: 500 }, {}, undefined);
  ok(cache.get(K) === base, '没有上下文（onMutate 抛错）也不崩');
  apiImpl = async (id, vars) => vars;
  ok(J(await opts.mutationFn({ title: 'X' })) === '{"title":"X","baseVersion":3}', '提交带 baseVersion（乐观锁）');
});

await T('ZSM-296 Server Action 衔接', async () => {
  const log = []; let created = 1;
  const qc = { setQueryData: (k, v) => log.push('set:' + J(k)), invalidateQueries: (o) => log.push('invalidate:' + J(o.queryKey)) };
  const hh = h(); let state = null;
  const { action, Checkout } = load('ZSM-296', ['action', 'Checkout'], { ...hookStubs(hh), createOrder: async (fd) => { if (fd === 'bad') throw new Error('库存不足'); return { id: created++ }; }, revalidatePath: (p) => log.push('revalidate:' + p), useQueryClient: () => qc, useActionState: () => [state, 'formAction'] });
  ok(J(await action('fd')) === '{"ok":true,"order":{"id":1}}' && log.join() === 'revalidate:/orders', '成功：revalidatePath + 返回最新数据');
  ok(J(await action('bad')) === '{"ok":false,"error":"库存不足"}', '失败：不静默吞掉，带回去让客户端呈现');
  log.length = 0;
  const el = hh.mount(Checkout, {});
  ok(el.type === 'form' && el.props.action === 'formAction' && textOf(el) === '提交', '初始渲染');
  state = { ok: true, order: { id: 7 } }; hh.rerender({});
  ok(log.join('>') === 'set:["order",7]>invalidate:["orders"]', '成功后：直接落缓存 + 失效列表');
  log.length = 0; hh.rerender({});
  ok(log.length === 0, 'state 没变不重复执行');
  state = { ok: false, error: '库存不足' }; const el2 = hh.rerender({});
  ok(log.length === 0 && textOf(el2) === '库存不足提交' && findAll(el2, (n) => n.props?.role === 'alert').length === 1, '失败态在页面上呈现');
});

ok(H.noUnhandled.length === 0, '没有未处理的 rejection：' + H.noUnhandled.join(' | '));
H.done(12);
})();
