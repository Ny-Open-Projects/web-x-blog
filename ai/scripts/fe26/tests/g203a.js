// g203 第一段行为断言：ZSM-133 ~ ZSM-192（22 张，含 5 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g203a.js
const H = require('../lib/hooks.js');
const { J, load, block, ok, T, h, hookStubs, findAll, textOf, fakeTimers, fakeRaf, fakeTarget, fakeZustand, tick, throws } = H;
const ext = (table) => (n) => { if (n in table) return table[n]; throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('ZSM-133 统一异步边界', async () => {
  let res = {};
  const useQuery = (o) => { res.opt = o; return res; };
  const { AsyncBoundary, GoodsPage } = load('ZSM-133', ['AsyncBoundary', 'GoodsPage'], { useQuery, Skeleton: 'Skeleton', LoginPrompt: 'LoginPrompt', ErrorView: 'ErrorView', GoodsDetail: 'GoodsDetail', DetailSkeleton: 'DetailSkeleton', api: { goods: async (id) => ({ id }) } });
  const render = (props, r) => { res = r; return h().mount(AsyncBoundary, props); };
  ok(render({}, { isLoading: true }).type === 'Skeleton', '首取：默认骨架');
  ok(render({ skeleton: 'S' }, { isLoading: true }) === 'S', '首取：自定义骨架');
  render({ queryKey: ['goods', 1], queryFn: 'fn', options: { staleTime: 5 } }, { isLoading: true });
  ok(res.opt.queryFn === 'fn' && J(res.opt.queryKey) === '["goods",1]' && res.opt.staleTime === 5 && res.opt.enabled === undefined, 'queryFn / queryKey / options 透传，没有 enabled:false（修前永不发请求）');
  ok(render({}, { error: { status: 401 } }).type === 'LoginPrompt', '401 → 引导登录');
  const ev = render({}, { error: { status: 500 }, refetch: 'R' });
  ok(ev.type === 'ErrorView' && ev.props.onRetry === 'R' && ev.props.error.status === 500, '其他错误 → 重试视图');
  const children = (d, meta) => ({ d, meta });
  const ok5 = render({ children }, { data: 'D', error: null });
  ok(ok5.d === 'D' && ok5.meta.error === null && ok5.meta.isFetching === undefined, '成功态渲染 children(data)');
  ok(render({ children: 'static' }, { data: 'D' }) === 'static', 'children 是节点时原样渲染');
  const r6 = render({ children }, { data: 'OLD', error: { status: 502 }, isFetching: false });
  ok(r6.d === 'OLD' && r6.meta.error.status === 502, '重取失败且有旧数据 → 降级展示旧数据，不切到错误页');
  ok(render({}, { data: undefined, error: null, isLoading: false }).type === 'Skeleton', '没数据没错误也没在取 → 骨架');
  const page = h().mount(GoodsPage, { id: 7 });
  ok(page.type === AsyncBoundary && J(page.props.queryKey) === '["goods",7]' && page.props.skeleton.type === 'DetailSkeleton', '业务侧一行接入：queryKey 带参数');
  ok(J(await page.props.queryFn()) === '{"id":7}', 'queryFn 取对应商品');
  const inner = page.props.children('G', { isFetching: true });
  ok(inner.type === 'GoodsDetail' && inner.props.goods === 'G' && inner.props.refreshing === true, 'children 把刷新态传下去');
});

await T('ZSM-134 URL 与 store 混合（未改动）', async () => {
  const sp = new URLSearchParams('kw=a&page=3'); let next, qOpt;
  const { GoodsListPage } = load('ZSM-134', ['GoodsListPage'], { useSearchParams: () => [sp, (n) => { next = n; }], useTempSelection: (sel) => sel({ ids: [1, 2] }), useQuery: (o) => { qOpt = o; return { data: { list: ['L'] } }; }, Table: 'Table', api: { goods: async () => [] } });
  const el = h().mount(GoodsListPage, {});
  ok(el.type === 'Table' && J(el.props.rows) === '["L"]' && J(el.props.checked) === '[1,2]', '表格拿到查询结果与临时勾选');
  ok(J(qOpt.queryKey) === '["goods",{"kw":"a","page":3}]', 'queryKey 由 URL 参数派生');
  el.props.onFilter({ kw: 'x', page: '' });
  ok(next instanceof URLSearchParams && next.get('kw') === 'x' && !next.has('page') && sp.get('kw') === 'a', '空值清参数、不改原 URLSearchParams');
  el.props.onFilter({ page: 2 });
  ok(next.get('page') === '2' && next.get('kw') === 'a', '保留其他参数');
});

await T('ZSM-135 缓存预热三档', async () => {
  const calls = []; const qc = { prefetchQuery: (o) => { calls.push(o); return Promise.resolve(); } };
  let idleCb = null; const win = { requestIdleCallback: (cb) => { idleCb = cb; return 7; }, cancelIdleCallback: (id) => { win.cancelled = id; } };
  const api = { goods: async (q) => (typeof q === 'object' ? q : { id: q }) };
  const Tm = fakeTimers();
  const mk = (w, hooks) => load('ZSM-135', ['goodsKeys', 'GoodsLink', 'usePrefetchNextPage'], { useQueryClient: () => qc, Link: 'Link', api, useEffect: hooks.useEffect, window: w, setTimeout: Tm.set, clearTimeout: Tm.clear });
  const hh = h();
  const { goodsKeys, GoodsLink, usePrefetchNextPage } = mk(win, hh.hooks);
  ok(J(goodsKeys.detail(3)) === '["goods",3]' && J(goodsKeys.list({ page: 2 })) === '["goods-list",{"page":2}]', 'queryKey 工厂');
  const link = hh.mount(GoodsLink, { id: 3 });
  ok(link.type === 'Link' && link.props.to === '/goods/3' && textOf(link) === '查看详情', '链接');
  link.props.onMouseEnter();
  ok(calls.length === 1 && J(calls[0].queryKey) === '["goods",3]' && calls[0].staleTime === 60000, 'hover 预取详情（key 与正式取数同一个工厂）');
  ok(J(await calls[0].queryFn()) === '{"id":3}', 'hover 预取的 queryFn');
  const hh2 = h(); const up2 = mk(win, hh2.hooks).usePrefetchNextPage;
  hh2.mount((p) => up2(p.qc, p.page), { qc, page: 2 });
  ok(typeof idleCb === 'function' && calls.length === 1 && win.cancelled === undefined, '空闲级：排进 requestIdleCallback，不立即预取');
  idleCb();
  ok(calls.length === 2 && J(calls[1].queryKey) === '["goods-list",{"page":3}]', '空闲回调触发时预取下一页');
  hh2.unmount();
  ok(win.cancelled === 7, '卸载取消空闲回调');
  const hh3 = h(); const up3 = mk({}, hh3.hooks).usePrefetchNextPage;
  hh3.mount((p) => up3(p.qc, p.page), { qc, page: 5 });
  ok(Tm.size() === 1 && Tm.at(1) === 2000 && calls.length === 2, '没有 requestIdleCallback：排 2s 定时器');
  await Tm.tick(2000);
  ok(calls.length === 3 && J(calls[2].queryKey) === '["goods-list",{"page":6}]', '定时器到点后真的预取了下一页（修前的兜底是空函数）');
  hh3.unmount();
  const hh4 = h(); const up4 = mk({}, hh4.hooks).usePrefetchNextPage;
  hh4.mount((p) => up4(p.qc, p.page), { qc, page: 7 });
  hh4.unmount();
  ok(Tm.size() === 0, '卸载清掉定时器');
});

await T('ZSM-141 Suspense 与 ErrorBoundary', async () => {
  let opt;
  const { GoodsSection, Page } = load('ZSM-141', ['GoodsSection', 'Page'], { require: ext({ '@tanstack/react-query': { useSuspenseQuery: (o) => { opt = o; return { data: 'G' }; } } }), api: { goods: async (id) => ({ id }) }, Detail: 'Detail', ErrorBoundary: 'ErrorBoundary', RedirectLogin: 'RedirectLogin', ErrorView: 'ErrorView', Suspense: 'Suspense', DetailSkeleton: 'DetailSkeleton' });
  const g = h().mount(GoodsSection, { id: 1 });
  ok(g.type === 'Detail' && g.props.goods === 'G', 'data 直接有值');
  ok(J(opt.queryKey) === '["goods",1]' && opt.throwOnError === true, 'throwOnError: true');
  ok(J(await opt.queryFn()) === '{"id":1}', 'queryFn');
  const pg = Page({ id: 1 });
  ok(pg.type === 'ErrorBoundary' && typeof pg.props.fallbackRender === 'function', '外层 ErrorBoundary');
  const fb = pg.props.fallbackRender;
  ok(fb({ error: { status: 401 }, resetErrorBoundary: 'r' }).type === 'RedirectLogin', '401 在边界里分流去登录，不展示错误页');
  const e5 = fb({ error: { status: 500 }, resetErrorBoundary: 'r' });
  ok(e5.type === 'ErrorView' && e5.props.retry === 'r' && e5.props.error.status === 500, '其他错误展示重试视图');
  const s = pg.props.children;
  ok(s.type === 'Suspense' && s.props.fallback.type === 'DetailSkeleton' && s.props.children.type === GoodsSection && s.props.children.props.id === 1, '内层 Suspense 包着片段');
});

await T('ZSM-146 Devtools 与缓存快照（未改动）', async () => {
  const reported = []; const env = { NODE_ENV: 'development' };
  const { App, reportCacheSnapshot } = load('ZSM-146', ['App', 'reportCacheSnapshot'], { require: ext({ '@tanstack/react-query-devtools': { ReactQueryDevtools: 'ReactQueryDevtools' } }), QueryClientProvider: 'QCP', queryClient: 'QC', Router: 'Router', process: { env }, report: (s) => reported.push(s) });
  const hh = h(); const a1 = hh.mount(App, {});
  ok(a1.type === 'QCP' && a1.props.client === 'QC' && J(a1.props.children.map((c) => c.type)) === '["Router","ReactQueryDevtools"]', '开发环境挂 devtools');
  const dv = a1.props.children[1];
  ok(dv.props.initialIsOpen === false && dv.props.buttonPosition === 'bottom-left', 'devtools 配置');
  env.NODE_ENV = 'production'; const a2 = hh.rerender({});
  ok(a2.props.children[1] === false, '生产环境不挂');
  const qc = { getQueryCache: () => ({ getAll: () => [{ queryKey: ['a', 1], state: { status: 'success', fetchStatus: 'fetching', dataUpdateCount: 3 }, observers: [{}] }, { queryKey: ['b'], state: { status: 'pending', fetchStatus: 'idle', dataUpdateCount: 0 }, observers: [] }] }) };
  const r = reportCacheSnapshot(qc);
  ok(r === undefined && reported.length === 1 && J(JSON.parse(reported[0])) === J([{ key: '["a",1]', status: 'success', fetchStatus: 'fetching', updates: 3 }, { key: '["b"]', status: 'pending', fetchStatus: 'idle', updates: 0 }]), '快照只带 key / status / fetchStatus / updates（不带 data）');
});

await T('ZSM-149 enabled 门控（未改动）', async () => {
  const opts = []; let pre = 0;
  const mk = (orderData) => load('ZSM-149', ['OrderFlow'], { useQuery: (o) => { opts.push(o); return o.queryKey[0] === 'precheck' ? { refetch: () => { pre++; } } : { data: o.queryKey[0] === 'merchant' ? { name: 'M' } : orderData }; }, OrderSkeleton: 'OrderSkeleton', Flow: 'Flow', api: {} });
  const A = mk(undefined); const a = h().mount(A.OrderFlow, { orderId: 'o1' });
  ok(a.type === 'OrderSkeleton' && opts[1].enabled === false && opts[1].queryKey[1] === undefined, '上游没就绪：骨架，第二段不发请求');
  opts.length = 0;
  const B = mk({ merchantId: 'm9' }); const b = h().mount(B.OrderFlow, { orderId: 'o1' });
  ok(b.type === 'Flow' && b.props.merchant.name === 'M' && opts[1].enabled === true && J(opts[1].queryKey) === '["merchant","m9"]', '上游就绪：第二段才发');
  ok(opts[2].enabled === false && J(opts[2].queryKey) === '["precheck","o1"]', '手动预检默认不发');
  b.props.runPrecheck();
  ok(pre === 1, '点按钮才触发预检');
});

await T('ZSM-150 缓存不当总线', async () => {
  const z = fakeZustand(); const log = []; let open;
  const qc = { setQueryData: (k, v) => { log.push(['set', J(k), v]); if (k[0] === 'ui') open = v; }, cancelQueries: async (o) => { log.push(['cancel', J(o.queryKey)]); }, getQueryData: (k) => { log.push(['get', J(k)]); return { id: k[1], title: 'T', likes: 1 }; } };
  const { openDrawer, useDrawer, useDrawerStore, likeGoods } = load('ZSM-150', ['openDrawer', 'useDrawer', 'useDrawerStore', 'likeGoods'], { require: ext({ zustand: { create: z.create } }), useQuery: () => ({ data: open }), queryClient: qc });
  ok(open === undefined, '初始没有幽灵 key');
  openDrawer(qc);
  ok(open === true && J(log[0]) === J(['set', '["ui","drawer-open"]', true]), '反模式：客户端状态塞进缓存');
  const d = useDrawer(qc);
  ok(d.open === true, '从缓存读回');
  d.setOpen(false);
  ok(open === false, 'setOpen 还是写缓存');
  const st = useDrawerStore.getState();
  ok(st.open === false, 'store 初值');
  st.setOpen(true);
  ok(useDrawerStore.getState().open === true, '客户端状态归 store');
  const ctx = await likeGoods.onMutate({ id: 1, title: 'X' });
  ok(J(ctx) === '{"prev":{"id":1,"title":"T","likes":1}}', '返回快照');
  ok(J(log.slice(2)) === J([['cancel', '["goods",1]'], ['get', '["goods",1]'], ['set', '["goods",1]', { id: 1, title: 'X', likes: 1 }]]), '先取消在途重取 → 读快照 → 写乐观值');
});

await T('ZSM-151 zundo 撤销重做', async () => {
  const z = fakeZustand(); const throttled = [];
  const temporal = (config, options) => { const w = (set, get) => config(set, get); w.__opts = options; return w; };
  const { useCanvasStore, Toolbar } = load('ZSM-151', ['useCanvasStore', 'Toolbar'], { require: ext({ zustand: { create: z.create }, zundo: { temporal }, lodash: { throttle: (fn) => { throttled.push(fn); return fn; } } }), NodeCanvas: 'NodeCanvas' });
  const o = useCanvasStore.__init.__opts;
  ok(o.limit === 50 && J(o.partialize({ nodes: [1], other: 2 })) === '{"nodes":[1]}', 'limit + partialize 只跟踪画布数据');
  ok(o.handleSet(() => {}) !== undefined && throttled.length === 1, 'handleSet 走 throttle');
  const before = useCanvasStore.getState();
  ok(before.nodes.length === 0, '初始 nodes 为空');
  useCanvasStore.getState().addNode({ id: 'a' });
  ok(J(useCanvasStore.getState().nodes) === '[{"id":"a"}]' && before.nodes.length === 0, 'addNode 不可变更新');
  let u = 0, r = 0, c = 0;
  useCanvasStore.temporal = { getState: () => ({ undo: () => { u++; }, redo: () => { r++; }, clear: () => { c++; } }) };
  const t = Toolbar();
  const btns = findAll(t, (n) => n.type === 'button');
  ok(btns.length === 2 && textOf(btns[0]) === '撤销' && textOf(btns[1]) === '重做', '按钮文案（修前是「重来来来做」）');
  btns[0].props.onClick(); btns[1].props.onClick();
  ok(u === 1 && r === 1 && c === 0, '点击触发 undo / redo');
  ok(findAll(t, (n) => n.type === 'NodeCanvas')[0].props.nodes.length === 1, '画布拿到 nodes');
});

await T('ZSM-152 Zustand 归一化', async () => {
  const z = fakeZustand();
  const { useShopStore, selectCartTotal } = load('ZSM-152', ['useShopStore', 'selectCartTotal'], { require: ext({ zustand: { create: z.create } }) });
  const s0 = useShopStore.getState();
  ok(selectCartTotal(s0) === 198, '小计现算：99 × 2');
  useShopStore.getState().updateGoods('g1', { price: 100 });
  const s1 = useShopStore.getState();
  ok(s1.goods.byId.g1.price === 100 && s1.goods.byId.g1 !== s0.goods.byId.g1 && s1.cart === s0.cart, '改商品：只重建这一个实体的引用，购物车引用不变');
  ok(selectCartTotal(s1) === 200, '小计跟着变');
  useShopStore.getState().changeQty('g1', 3);
  const s2 = useShopStore.getState();
  ok(s2.cart[0].qty === 3 && s2.cart !== s1.cart && s2.goods === s1.goods, '改数量：不动商品表');
  ok(selectCartTotal(s2) === 300 && J(s0.goods.byId.g1) === '{"id":"g1","price":99,"name":"键盘"}', '小计 300，旧快照没被改');
  ok(selectCartTotal({ ...s2, cart: [] }) === 0, '空购物车小计 0');
});

await T('ZSM-158 Jotai 与 Zustand 混用', async () => {
  const z = fakeZustand();
  const atom = (read) => ({ read });
  const evalAtom = (a, get = (d) => evalAtom(d)) => (typeof a.read === 'function' && a.read.length ? a.read(get) : a.read);
  const { StatusBar, useSessionStore, layersAtom, visibleLayersAtom, layerCountAtom } = load('ZSM-158', ['StatusBar', 'useSessionStore', 'layersAtom', 'visibleLayersAtom', 'layerCountAtom'], { require: ext({ zustand: { create: z.create }, jotai: { atom, useAtomValue: (a) => evalAtom(a) } }) });
  ok(evalAtom(layersAtom).length === 2 && J(evalAtom(visibleLayersAtom)) === '[{"id":"bg","on":true}]' && evalAtom(layerCountAtom) === 1, '派生森林：1 层可见');
  const el0 = h().mount(StatusBar, {});
  ok(textOf(el0) === ' · 1 层可见', '未登录');
  useSessionStore.getState().setUser({ name: 'Ada' }); useSessionStore.getState().addCart('x');
  const el1 = h().mount(StatusBar, {});
  ok(textOf(el1) === 'Ada · 1 层可见' && useSessionStore.getState().cart.length === 1, '领域状态走 Zustand、派生走 Jotai');
});

await T('ZSM-164 画布三层结构', async () => {
  const z = fakeZustand(); const R = fakeRaf(); const moves = []; let transacts = 0;
  const { useDocStore, bindCanvas, dragging } = load('ZSM-164', ['useDocStore', 'bindCanvas', 'dragging'], { require: ext({ zustand: { create: z.create } }), requestAnimationFrame: R.raf, cancelAnimationFrame: R.caf });
  const s0 = useDocStore.getState();
  ok(J(s0.shapes) === '{"byId":{},"allIds":[]}', '初始文档模型');
  const a0 = { x: 0, y: 0 }, b0 = { x: 1, y: 1 };
  useDocStore.setState({ shapes: { byId: { a: a0, b: b0 }, allIds: ['a', 'b'] } });
  useDocStore.getState().commitShape('a', { x: 5, y: 5 });
  const s1 = useDocStore.getState();
  ok(J(s1.shapes.byId.a) === '{"x":5,"y":5}' && s1.shapes.byId.b === b0 && a0.x === 0, 'commitShape：归一化局部更新，别的 shape 引用不变');
  const canvas = fakeTarget();
  const engine = { hit: (e) => e.id ?? null, move: (id, dx, dy) => { moves.push([id, dx, dy]); }, getPos: (id) => ({ x: dragging.dx, y: dragging.dy }) };
  bindCanvas(canvas, engine, { transact: () => { transacts++; } });
  canvas.fire('pointermove', { movementX: 10, movementY: 10 });
  R.frame();
  ok(moves.length === 0 && R.size() === 0, '没按下就移动：不碰引擎、不起 rAF');
  canvas.fire('pointerdown', { id: null });
  ok(R.size() === 0, '没按中 shape：不起 rAF');
  canvas.fire('pointerdown', { id: 'a' });
  ok(R.size() === 1, '按下：起 rAF 循环');
  canvas.fire('pointermove', { movementX: 1, movementY: 2 }); canvas.fire('pointermove', { movementX: 2, movementY: 3 }); canvas.fire('pointermove', { movementX: 3, movementY: 4 });
  ok(moves.length === 0 && dragging.dx === 6 && dragging.dy === 9, 'pointermove 只写瞬态对象');
  R.frame();
  ok(J(moves) === '[["a",6,9]]', '一帧只交给引擎一次');
  R.frame();
  ok(moves.length === 2, '循环持续到松手');
  canvas.fire('pointerup');
  ok(J(useDocStore.getState().shapes.byId.a) === '{"x":6,"y":9}' && transacts === 1 && R.size() === 0, '松手才落 store + 同步协作文档，并停掉 rAF');
  moves.length = 0; canvas.fire('pointermove', { movementX: 5, movementY: 5 }); R.frame();
  ok(moves.length === 0 && useDocStore.getState().shapes.byId.a.x === 6, '松手后的移动不生效');
  canvas.fire('pointerdown', { id: 'b' });
  ok(dragging.dx === 0 && dragging.dy === 0, '每次按下位移归零');
});

await T('ZSM-167 状态层测试分层', async () => {
  const tests = []; const mswUse = []; const renders = [];
  const cart = { items: [], addCart: (id, n) => { const it = cart.items.find((i) => i.goodsId === id); it ? (it.qty += n) : cart.items.push({ goodsId: id, qty: n }); } };
  class QC { constructor() { this.m = new Map(); } setQueryData(k, v) { this.m.set(J(k), v); } getQueryData(k) { return this.m.get(J(k)); } }
  const likeGoodsWith = async (qc) => { const k = ['goods', '1']; const prev = qc.getQueryData(k); qc.setQueryData(k, { ...prev, likes: 2 }); try { await Promise.reject(new Error('network')); } catch (e) { qc.setQueryData(k, prev); throw e; } };
  const miniExpect = (actual) => ({
    toEqual: (e) => { if (J(actual) !== J(e)) throw new Error('not equal: ' + J([actual, e])); },
    toBe: (e) => { if (actual !== e) throw new Error('not same: ' + J([actual, e])); },
    toBeInTheDocument: () => { if (!actual) throw new Error('not in document'); },
    rejects: { toThrow: async () => { try { await actual; } catch (e) { return; } throw new Error('did not throw'); } },
  });
  const src = block('ZSM-167').code;
  ok(/import \{ test, expect \} from 'vitest'/.test(src) && /from 'msw'/.test(src) && /from '@tanstack\/react-query'/.test(src) && /from '@testing-library\/react'/.test(src), '四个来源都补上了导入（修前顶层直接用 test，加载即 ReferenceError）');
  load('ZSM-167', [], { require: ext({ vitest: { test: (name, fn) => tests.push({ name, fn }), expect: miniExpect }, msw: { http: { patch: (p, hnd) => ({ method: 'PATCH', p, hnd }), get: (p, hnd) => ({ method: 'GET', p, hnd }) }, HttpResponse: { error: () => 'ERR' } }, '@tanstack/react-query': { QueryClient: QC }, '@testing-library/react': { render: (el, o) => renders.push([el, o]), screen: { findByRole: async () => 'btn' } } }), useCartStore: { getState: () => cart }, server: { use: (...a) => mswUse.push(a) }, likeGoodsWith, GoodsList: 'GoodsList', TestProviders: 'TP' });
  ok(tests.length === 3 && tests.map((t) => t.name).join('|') === 'addCart 合并同商品数量|乐观更新失败回滚|错误态展示重试按钮', '三个用例注册');
  for (const t of tests) await t.fn();
  ok(J(cart.items) === '[{"goodsId":"g1","qty":3}]', '用例 1：合并同商品数量');
  ok(mswUse.length === 2 && mswUse[0][0].method === 'PATCH' && mswUse[1][0].method === 'GET' && mswUse[0][0].hnd() === 'ERR', '用例 2/3：msw 拦截');
  ok(renders.length === 1 && renders[0][0].type === 'GoodsList' && renders[0][1].wrapper === 'TP', '用例 3：带 wrapper 渲染');
});

await T('ZSM-171 审批流状态（未改动）', async () => {
  let flow, me; const inv = [];
  const hh = h();
  const useMutation = (o) => ({ mutate: async (v) => { await o.mutationFn(v); if (o.onSuccess) await o.onSuccess(); }, isPending: false });
  const { ApprovalPage } = load('ZSM-171', ['ApprovalPage'], { ...hookStubs(hh), useQuery: (o) => ({ data: o.queryKey[0] === 'approval' ? flow : me }), useMutation, queryClient: { invalidateQueries: (o) => { inv.push(J(o.queryKey)); } }, api: { approve: async (id, v) => inv.push('approve:' + id + J(v)), me: async () => ({}) }, Flow: 'Flow', ApprovalPanel: 'ApprovalPanel' });
  flow = { status: 'pending', currentNode: { role: 'approver' } }; me = { role: 'approver' };
  const el = hh.mount(ApprovalPage, { id: 1 });
  const panel = findAll(el, (n) => n.type === 'ApprovalPanel')[0];
  ok(el.type === 'Flow' && !!panel && panel.props.pending === false && panel.props.comment === '', '流程态派生出可执行面板（悲观渲染 + pending）');
  panel.props.onComment('ok'); hh.flush();
  const panel2 = findAll(hh.out(), (n) => n.type === 'ApprovalPanel')[0];
  panel2.props.onApprove(true); await tick();
  ok(inv[0] === 'approve:1{"pass":true,"comment":"ok"}' && inv[1] === '["approval",1]', '审批提交后失效流程缓存');
  me = { role: 'viewer' }; const el2 = hh.rerender({ id: 1 });
  ok(findAll(el2, (n) => n.type === 'ApprovalPanel').length === 0, '角色不符：不渲染面板');
});

await T('ZSM-173 离线 PWA', async () => {
  let online = true, dataUpdatedAt = 0; const queued = []; const bodies = []; const nav = { onLine: false }; let fail = true; const err = new Error('net');
  const { OfflineBanner, createOrderWithRetry } = load('ZSM-173', ['OfflineBanner', 'createOrderWithRetry'], { useOnline: () => online, useQuery: () => ({ dataUpdatedAt }), fetchOrders: async () => [], api: { createOrder: async (body) => { bodies.push(body); if (fail) throw err; return { ok: true }; } }, navigator: nav, queueMutation: (fn) => queued.push(fn) });
  const hh = h();
  ok(hh.mount(OfflineBanner, {}) === null, '在线不显示横幅');
  online = false; dataUpdatedAt = Date.now() - 5.5 * 60000;
  ok(textOf(hh.rerender({})) === '离线模式 · 数据更新于 5 分钟前', '离线：显示数据时间戳');
  dataUpdatedAt = 0;
  ok(textOf(hh.rerender({})) === '离线模式 · 暂无本地数据', '没有本地数据：不再显示「两千九百万分钟前」');
  const r1 = await createOrderWithRetry({ sku: 'x', qty: 1 });
  ok(J(r1) === '{"pending":true,"clientId":"' + r1.clientId + '"}' && queued.length === 1 && bodies[0].clientId === r1.clientId, '离线失败：入队并返回 pending');
  fail = false;
  const p = queued[0]();
  ok(bodies.length === 2 && bodies[1].clientId === bodies[0].clientId, '重放用同一个 clientId（幂等去重）');
  await p;
  nav.onLine = true; fail = true;
  ok((await throws(() => createOrderWithRetry({ sku: 'y' }))) === 'net' && queued.length === 1, '在线失败：直接抛给调用方，不入队');
  fail = false;
  ok(J(await createOrderWithRetry({ sku: 'z' })) === '{"ok":true}' && bodies[3].clientId, '成功：正常返回');
});

await T('ZSM-174 多租户隔离', async () => {
  const log = []; let pred, lastPre;
  const qc = { removeQueries: (o) => { log.push('remove'); pred = o.predicate; }, prefetchQuery: async (o) => { log.push('prefetch'); lastPre = o; } };
  const session = { tenantId: 't1', setState: (p) => { Object.assign(session, p); log.push('setTenant'); } };
  const stubs = { useQuery: (o) => o, queryClient: qc, useSessionStore: { getState: () => session, setState: (p) => session.setState(p) }, useShopStore: { getState: () => ({ reset: () => log.push('reset') }) }, useLocalCart: { getState: () => ({ clear: () => log.push('clear') }) }, api: { checkTenantAccess: async (t) => { log.push('check'); if (t === 'bad') throw new Error('403'); }, tenantMe: async (t) => t, orders: async (t) => t }, router: { replace: (u) => log.push('replace:' + u) } };
  const { tk, useOrders, switchTenant } = load('ZSM-174', ['tk', 'useOrders', 'switchTenant'], stubs);
  ok(J(tk('t1', ['orders'])) === '["tenant","t1","orders"]' && J(tk('t1', 'me')) === '["tenant","t1","me"]', 'queryKey 一律带租户前缀');
  ok(useOrders('').enabled === false && useOrders('t2').enabled === true && J(useOrders('t2').queryKey) === '["tenant","t2","orders"]', 'useOrders：有租户才发');
  await switchTenant('t1');
  ok(log.length === 0, '切到当前租户：什么都不做');
  await switchTenant('t2');
  ok(log.join('>') === 'check>setTenant>remove>reset>clear>prefetch>replace:/t/t2/dashboard', '校验权限 → 换会话租户 → 清缓存 → store reset → 预取新租户 → 跳转');
  ok(session.tenantId === 't2' && pred({ queryKey: ['tenant', 't1', 'orders'] }) === true && pred({ queryKey: ['me'] }) === false, '会话租户已更新；只清租户前缀的 query');
  ok(J(lastPre.queryKey) === '["tenant","t2","me"]' && (await lastPre.queryFn()) === 't2', '预取新租户上下文');
  log.length = 0;
  ok((await throws(() => switchTenant('bad'))) === '403' && log.join('>') === 'check' && session.tenantId === 't2', '没有权限：后面都不做');
});

await T('ZSM-177 微任务批合并 store', async () => {
  const errs = [];
  const { createStore } = load('ZSM-177', ['createStore'], { console: { error: (e) => errs.push(e.message) } });
  const s = createStore({ n: 0, tag: 'a' });
  const got = [];
  const un = s.subscribe((st) => got.push({ ...st }));
  s.setState({ n: 1 }); s.setState((st) => ({ n: st.n + 1 })); s.setState({ tag: 'b' });
  ok(got.length === 0 && s.getState().n === 2, '同步阶段不广播，但 state 已是最新');
  await Promise.resolve(); await Promise.resolve();
  ok(got.length === 1 && J(got[0]) === '{"n":2,"tag":"b"}', '同一微任务周期多次 setState 只广播一次，读到最终合并结果');
  s.setState({ n: 5 });
  await tick(0);
  ok(got.length === 2 && got[1].n === 5 && got[0].n === 2, '下一轮再广播一次（快照互不影响）');
  un();
  s.setState({ n: 6 }); await tick(0);
  ok(got.length === 2, '退订后不再通知');
  const s2 = createStore({ n: 0 }); let b = 0;
  s2.subscribe(() => { throw new Error('boom'); }); s2.subscribe(() => { b++; });
  s2.setState({ n: 1 }); await tick(0);
  ok(b === 1 && errs.length === 1 && errs[0] === 'boom', '抛错的监听器不影响其他监听器');
  const s3 = createStore({ n: 0 }); let rounds = 0;
  s3.subscribe(() => { rounds++; s3.setState((st) => ({ n: st.n + 1 })); });
  s3.setState({ n: 1 }); await tick(20);
  ok(rounds === 1 && s3.getState().n === 2, '回调里无条件 setState：只通知一轮（修前 scheduled 先置 false，会一环扣一环无限通知）');
  s.setState(() => undefined); await tick(0);
  ok(J(s.getState()) === '{"n":6,"tag":"b"}' && typeof un === 'function', 'updater 返回 undefined 不清空 state');
});

await T('ZSM-179 拖拽排序乐观提交', async () => {
  const Tm = fakeTimers(); const toasts = [];
  const mk = (reorder) => {
    const hh = h(); let r;
    const { useSortableList } = load('ZSM-179', ['useSortableList'], { ...hookStubs(hh), api: { reorder }, toast: { error: (m) => toasts.push(m) }, setTimeout: Tm.set, clearTimeout: Tm.clear });
    hh.mount((p) => { r = useSortableList(p.init); return null; }, { init: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] });
    return { hh, cur: () => r, ids: () => { hh.flush(); return J(r.list.map((x) => x.id)); } };
  };
  const calls = []; const A = mk(async (inc) => { calls.push(inc); });
  A.cur().reorder(0, 2); A.hh.flush();
  ok(A.ids() === '["b","c","a","d"]' && calls.length === 0 && Tm.size() === 1, '先本地重排渲染，防抖 300ms 再提交');
  await Tm.tick(300);
  ok(J(calls) === '[{"id":"a","beforeId":"c","afterId":"d"}]', '增量提交：被移动项的新邻居（修前永远提交第一项）');
  calls.length = 0; const B = mk(async (inc) => { calls.push(inc); });
  B.cur().reorder(0, 3); B.hh.flush(); B.cur().reorder(0, 1); B.hh.flush();
  ok(Tm.size() === 1 && B.ids() === '["c","b","d","a"]', '连续拖拽合并成一个防抖窗口（第二次基于最新列表）');
  await Tm.tick(300);
  ok(calls.length === 2 && J(calls) === '[{"id":"a","beforeId":"d","afterId":null},{"id":"b","beforeId":"c","afterId":"d"}]', '一个提交批次里，每个被移动的项各发一个增量');
  const seq = []; let rel1;
  const C = mk((inc) => { seq.push(inc); return seq.length === 1 ? new Promise((res) => { rel1 = res; }) : Promise.resolve(); });
  C.cur().reorder(0, 1); C.hh.flush(); await Tm.tick(300);
  ok(seq.length === 1, '第一批已发出，在途');
  C.cur().reorder(2, 0); C.hh.flush(); await Tm.tick(300);
  ok(seq.length === 1 && C.ids() === '["c","b","a","d"]', '提交中再拖拽：本地照常乐观渲染，但请求排队，不并发');
  rel1(); await tick(5);
  ok(seq.length === 2 && J(seq[1]) === '{"id":"c","beforeId":null,"afterId":"b"}', '前一批确认后，排队的批次才发出，且基于最新顺序');
  toasts.length = 0; let n = 0;
  const D = mk(async () => { if (++n > 1) throw new Error('500'); });
  D.cur().reorder(0, 1); D.hh.flush(); await Tm.tick(300);
  ok(D.ids() === '["b","a","c","d"]', '第一次提交成功');
  D.cur().reorder(3, 0); D.hh.flush(); D.cur().reorder(3, 0); D.hh.flush(); await Tm.tick(300); await tick(5);
  ok(D.ids() === '["b","a","c","d"]' && J(toasts) === '["排序保存失败，已恢复"]', '失败回滚到最近一次服务端确认的顺序 + 提示');
  toasts.length = 0; const E = mk(async () => { throw new Error('500'); });
  E.cur().reorder(0, 1); E.hh.flush(); E.cur().reorder(2, 0); E.hh.flush(); await Tm.tick(300); await tick(5);
  ok(E.ids() === '["a","b","c","d"]' && toasts.length === 1, '回滚到提交前快照（不是中途某一次拖拽后的列表）');
  const F = mk(async () => {});
  F.cur().reorder(0, 1); F.hh.flush();
  ok(Tm.size() === 1, '有未发出的防抖');
  F.hh.unmount();
  ok(Tm.size() === 0, '卸载清掉定时器');
  const G = mk(async () => {});
  G.cur().reorder(1, 1); G.cur().reorder(9, 0); G.hh.flush();
  ok(G.ids() === '["a","b","c","d"]' && Tm.size() === 0, '原位拖拽 / 越界索引：不处理');
});

await T('ZSM-182 并发限制器', async () => {
  const { pLimit } = load('ZSM-182', ['pLimit']);
  ok(/positive integer/.test(await throws(() => pLimit(0))) && /positive integer/.test(await throws(() => pLimit(1.5))), '参数校验');
  const limit = pLimit(2); const started = [];
  const task = (name) => async () => { started.push(name); await new Promise((r) => setTimeout(r, 5)); return name; };
  const ps = ['a', 'b', 'c', 'd'].map((n2) => limit(task(n2)));
  await tick(2);
  ok(J(started) === '["a","b"]' && limit.activeCount() === 2 && limit.pendingCount() === 2, '最多 2 个并发，其余排队');
  ok(J(await Promise.all(ps)) === '["a","b","c","d"]' && limit.activeCount() === 0 && limit.pendingCount() === 0, 'Promise 语义保留，完成后归零');
  const l2 = pLimit(1); let ran = 0;
  ok((await throws(() => l2(() => { throw new Error('sync'); }))) === 'sync', '同步抛错传给调用方');
  ok((await l2(() => { ran++; return 'ok'; })) === 'ok' && ran === 1, '同步抛错后占位被释放');
  const l3 = pLimit(1); const gate = {};
  const p1 = l3(() => new Promise((r) => { gate.r = r; }));
  const p2 = l3(async () => 'x'), p3 = l3(async () => 'y');
  ok(l3.pendingCount() === 2, '两个在排队');
  l3.clearQueue();
  ok(/cancelled/.test(await throws(() => p2)) && /cancelled/.test(await throws(() => p3)) && l3.pendingCount() === 0, '等待中的任务以「已取消」reject');
  gate.r('done');
  ok((await p1) === 'done' && l3.activeCount() === 0, '进行中的不受影响；await 之后 activeCount 已经归零（修前先结算后释放，读到的是 1）');
  ok((await l3(async () => 'z')) === 'z', '清空后还能继续用');
});

await T('ZSM-183 指数退避重试', async () => {
  const Tm = fakeTimers(); let rnd = 0.5;
  const M = Object.create(Math); M.random = () => rnd;
  const { retry, defaultIsRetryable } = load('ZSM-183', ['retry', 'defaultIsRetryable'], { Math: M, setTimeout: Tm.set });
  const measure = async (r, err, opts = {}) => { rnd = r; let w = null; const p = throws(() => retry(async () => { throw err; }, { attempts: 1, onRetry: (x, n2, ww) => { w = ww; }, ...opts })); await Tm.tick(400000); return { w, e: (await p).message }; };
  ok((await measure(0.5, { status: 500 })).w === 1000 && (await measure(0, { status: 500 })).w === 500 && (await measure(0.999999, { status: 500 })).w > 1499.9 && (await measure(0.999999, { status: 500 })).w < 1500, '抖动 ±50%：[0.5×, 1.5×]（修前是 [0.5×, 1×]）');
  ok((await measure(0.5, { status: 500 }, { base: 20000 })).w === 20000 && (await measure(0, { status: 500 }, { base: 20000 })).w === 10000 && (await measure(0.999999, { status: 500 }, { base: 90000 })).w === 30000, 'maxDelay 封顶：先封顶再抖动，最终不超过 30000');
  ok((await measure(0, { status: 429, retryAfter: 10 })).w === 10000, 'Retry-After 覆盖本地计算，抖动不会把等待缩到它以下');
  const ra = await measure(0.999999, { status: 429, retryAfter: 10 });
  ok(ra.w > 14999.9 && ra.w < 15000.01, 'Retry-After 之上只做正向抖动');
  ok((await measure(0.5, { status: 429, retryAfter: 60 })).w === 60000, 'Retry-After 大于 maxDelay 时以服务端为准');
  let calls = 0;
  const p404 = throws(() => retry(async () => { calls++; throw { status: 404 }; })); await tick(5); await p404;
  ok(calls === 1 && Tm.size() === 0, '4xx 业务错不重试');
  calls = 0;
  const p5 = throws(() => retry(async () => { calls++; throw Object.assign(new Error('boom'), { status: 503 }); }, { attempts: 2 })); await Tm.tick(400000); const e5 = await p5;
  ok(calls === 3 && e5 === 'boom', 'attempts 不含首试：总共调用 attempts + 1 次');
  const waits = []; const order = [];
  const p = retry((() => { let n2 = 0; return async () => { if (++n2 <= 3) { order.push('fail'); throw { status: 500 }; } return 'ok'; }; })(), { onRetry: (e, n2, w) => { order.push('retry'); waits.push([n2, w]); } });
  await Tm.tick(40000);
  ok((await p) === 'ok' && J(waits) === '[[1,1000],[2,2000],[3,4000]]' && order[0] === 'fail' && order[1] === 'retry', 'delay = base * 2^n；每次重试前调用 onRetry，序号从 1 开始');
  ok([429, 500, 503].every((s) => defaultIsRetryable({ status: s })) && [400, 401, 404, 422].every((s) => !defaultIsRetryable({ status: s })), '429 / 5xx 可重试，4xx 不可');
  ok(defaultIsRetryable({ name: 'TypeError' }) && defaultIsRetryable({ name: 'FetchError' }) && defaultIsRetryable({ code: 'ETIMEDOUT' }) && defaultIsRetryable({ code: 'ECONNRESET' }) && !defaultIsRetryable(new Error('x')), '网络层错误与超时可重试');
});

await T('ZSM-185 useSmoothPagination', async () => {
  const hh = h(); let r; const reqs = [];
  const fetcher = (q) => new Promise((resolve, reject) => { reqs.push({ ...q, resolve, reject }); });
  const { useSmoothPagination } = load('ZSM-185', ['useSmoothPagination'], hookStubs(hh));
  hh.mount((p) => { r = useSmoothPagination(p); return null; }, { fetcher, page: 1, pageSize: 10 });
  const S = () => { hh.flush(); return r; };
  ok(S().isLoading === true && S().isStale === false && S().data === null && reqs.length === 1 && reqs[0].page === 1 && reqs[0].signal instanceof AbortSignal, '首次加载 isLoading');
  reqs[0].resolve({ page: 1 }); await tick(2);
  ok(S().data.page === 1 && S().isLoading === false && S().isStale === false, '首页数据到达');
  hh.rerender({ fetcher, page: 2, pageSize: 10 });
  ok(S().isStale === true && S().isLoading === false && S().data.page === 1, '翻页：保留上一页数据并标 isStale');
  ok(reqs[0].signal.aborted === true && reqs.length === 2, '上一页请求被 abort');
  reqs[1].resolve({ page: 2 }); await tick(2);
  ok(S().data.page === 2 && S().isStale === false, '新页到达后替换');
  hh.rerender({ fetcher, page: 3, pageSize: 10 }); hh.rerender({ fetcher, page: 4, pageSize: 10 });
  reqs[2].resolve({ page: 3 }); reqs[3].resolve({ page: 4 }); await tick(2);
  ok(S().data.page === 4, '只有最新 page 的响应被采纳');
  hh.rerender({ fetcher, page: 5, pageSize: 10 });
  reqs[4].reject(new Error('net')); await tick(2);
  ok(S().data.page === 4 && S().error.message === 'net' && S().isStale === true && S().isLoading === false, '新页失败：数据不覆盖，旧页数据继续标 isStale，带出 error');
  S().refetch(); hh.flush();                 // refetch 能用（修前 setTick 未定义）
  reqs[5].resolve({ page: 5 }); await tick(2);
  ok(S().data.page === 5 && S().error === null && S().isStale === false, 'refetch 成功：换到新页并清掉 error');
  S().refetch(); hh.flush();
  ok(S().isStale === true && S().data.page === 5, '同页刷新中标 isStale');
  reqs[6].reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); await tick(2);
  ok(S().error === null && S().isStale === true, 'AbortError 被忽略（不算错误，保持刷新态）');
  hh.rerender({ fetcher, page: 6, pageSize: 10 }); reqs[7].resolve({ page: 6 }); await tick(2);
  ok(S().data.page === 6 && S().isStale === false, '换页后正常');
  S().refetch(); hh.flush(); reqs[8].reject(new Error('net')); await tick(2);
  ok(S().isStale === false && S().data.page === 6 && S().error.message === 'net', '同页刷新失败：数据仍是当前页的，不算 stale');
  let fb = 0; const fetcherB = (q) => { fb++; return fetcher(q); };
  hh.rerender({ fetcher: fetcherB, page: 7, pageSize: 10 });
  ok(fb === 1 && reqs.length === 10 && reqs[9].page === 7, '用的是最新的 fetcher');
  reqs[9].resolve({ page: 7 }); await tick(2);
  ok(S().data.page === 7 && S().error === null, '换 fetcher 后正常取数、error 清空');
});

await T('ZSM-189 useOptimisticList', async () => {
  const hh = h(); let r; const pend = []; let creates = 0; const removed = []; let failRemove = false;
  const api = {
    create: (draft) => new Promise((resolve, reject) => { creates++; pend.push({ resolve: () => resolve({ ...draft, id: 's' + creates }), reject }); }),
    remove: async (id) => { if (failRemove) throw new Error('500'); removed.push(id); },
  };
  const { useOptimisticList } = load('ZSM-189', ['useOptimisticList'], { ...hookStubs(hh), api });
  const items0 = [{ id: '1', t: 'a' }, { id: '2', t: 'b' }];
  hh.mount((p) => { r = useOptimisticList(p.items); return null; }, { items: items0 });
  const S = () => { hh.flush(); return r; };
  const ids = () => J(S().items.map((x) => x.id));
  ok(ids() === '["1","2"]', '初始就是服务端列表');
  const pAdd = S().add({ t: 'c' });
  const last = S().items.slice(-1)[0];
  ok(S().items.length === 3 && /^tmp_/.test(last.id) && last.t === 'c' && creates === 1, 'add：乐观追加在尾部，临时 id 为 tmp_ 前缀');
  pend[0].resolve(); await tick(2);
  ok(ids() === '["1","2","s1"]' && (await pAdd).id === 's1', '提交成功：换成服务端版本，对账前仍排在尾部、不重复');
  hh.rerender({ items: [...items0, { id: 's1', t: 'c', fromServer: true }] });
  ok(S().items.length === 3 && S().items[2].fromServer === true, '服务端列表对账到后：用服务端版本，乐观条目退出');
  hh.rerender({ items: items0 });
  ok(ids() === '["1","2"]', '被他人删除：条目自动消失（不会变成甩不掉的本地残留）');
  const pBad = S().add({ t: 'x' });
  ok(S().items.length === 3 && /^tmp_/.test(S().items[2].id), '失败前先乐观插入');
  pend[1].reject(new Error('500'));
  ok((await throws(() => pBad)) === '500' && ids() === '["1","2"]', 'add 失败：移除乐观占位并向外抛');
  const pRm = S().remove('1');
  ok(ids() === '["2"]', '服务端条目：立即从列表消失');
  await pRm; hh.rerender({ items: [...items0] });
  ok(ids() === '["2"]' && J(removed) === '["1"]', '服务端列表还没刷新时也一直挡着');
  failRemove = true; const pRm2 = S().remove('2');
  ok(ids() === '[]', '乐观移除');
  ok((await throws(() => pRm2)) === '500' && ids() === '["2"]', '失败恢复 + 向外抛');
  failRemove = false;
  const pTmp = S().add({ t: 'y' }); const tmp = S().items.slice(-1)[0].id;
  const before = removed.length;
  await S().remove(tmp);
  ok(removed.length === before && ids() === '["2"]', 'tmp 条目只撤本地，不发请求');
  pend[2].resolve(); await tick(2);
  ok(ids() === '["2"]', '迟到的创建结果不会再把条目加回来');
  const pA = S().add({ t: 'z' }); pend[3].resolve(); await tick(2); await pA;
  hh.rerender({ items: [{ id: '2', t: 'b' }, { id: 's4', t: 'z' }] });
  ok(J(S().items.map((x) => x.t)) === '["b","z"]', '合并顺序稳定：服务端顺序在前，乐观条目在尾');
});

await T('ZSM-192 useTransient', async () => {
  const R = fakeRaf(); const win = fakeTarget(); const hh = h();
  const common = { ...hookStubs(hh), requestAnimationFrame: R.raf, cancelAnimationFrame: R.caf, window: win };
  const { useTransient } = load('ZSM-192', ['useTransient'], common);
  const frames = []; let u;
  hh.mount(() => { u = useTransient((v) => { frames.push({ ...v }); }); return null; }, {});
  ok(R.size() === 0, '不 start 不跑 rAF');
  u.start(); u.start();
  ok(R.size() === 1, 'rAF 循环只有一条');
  R.frame(); u.ref.current.x = 5; u.ref.current.y = -1;
  ok(frames.length === 1 && hh.dirty() === false, '每帧调用一次 onFrame；写 ref 不触发渲染');
  R.frame();
  ok(frames.length === 2 && frames[1].x === 5 && frames[1].y === -1, 'onFrame 读到最新值');
  let committed;
  u.commit((v) => { committed = { ...v }; });
  ok(J(committed) === '{"x":5,"y":-1}' && R.size() === 0, 'commit 一次性落地并结束高频阶段');
  u.start(); hh.unmount();
  ok(R.size() === 0, '卸载停止 rAF');
  const win2 = fakeTarget(); const hh2 = h();
  const { Draggable } = load('ZSM-192', ['Draggable'], { ...hookStubs(hh2), requestAnimationFrame: R.raf, cancelAnimationFrame: R.caf, window: win2 });
  const el = hh2.mount(Draggable, {});
  ok(el.type === 'div' && typeof el.props.onPointerDown === 'function', '渲染出可拖拽节点');
  el.props.ref.current = { style: {} };
  el.props.onPointerDown();
  ok(R.size() === 1 && win2.count('pointermove') === 1 && win2.count('pointerup') === 1, '按下：起 rAF、挂监听');
  win2.fire('pointermove', { movementX: 3, movementY: 4 }); win2.fire('pointermove', { movementX: 3, movementY: 4 });
  ok(hh2.dirty() === false && el.props.ref.current.style.transform === undefined, '移动中零重渲染');
  R.frame();
  ok(el.props.ref.current.style.transform === 'translate(6px, 8px)', 'rAF 里直改 DOM');
  win2.fire('pointerup');
  ok(R.size() === 0 && win2.count('pointermove') === 0 && win2.count('pointerup') === 0 && hh2.dirty() === true, '松手：停 rAF、撤监听、一次 setState');
  hh2.flush();
  ok(hh2.dirty() === false, '重渲染完成');
  hh2.unmount(); const hh3 = h();
  const { Draggable: D3 } = load('ZSM-192', ['Draggable'], { ...hookStubs(hh3), requestAnimationFrame: R.raf, cancelAnimationFrame: R.caf, window: win2 });
  const el3 = hh3.mount(D3, {});
  el3.props.ref.current = { style: {} }; el3.props.onPointerDown();
  hh3.unmount();
  ok(win2.count('pointermove') === 0 && win2.count('pointerup') === 0 && R.size() === 0 && hh3.lateSets() === 0, '拖到一半卸载：监听和 rAF 都撤掉');
});

ok(H.noUnhandled.length === 0, '没有未处理的 rejection：' + H.noUnhandled.join(' | '));
H.done(22);
})();
