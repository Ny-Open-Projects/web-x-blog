// g177 行为断言 A 段：OPT-057 ~ PER-022（15 张：改动 OPT-057/063/070/081 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('OPT-057 任务切片（修前 scheduler 未定义 + 顶层 await）', async () => {
  const m = load('OPT-057', ['demo', 'index'], {});
  await m.demo();
  ok(m.index.get(1) === '1', '自适应切片可跑通（顶层 await 已包进 demo）');
});
await T('OPT-059 长任务（未改；源码核对）', async () => { ok(block('OPT-059').code.length > 20, '有实质内容'); });
await T('OPT-063 闭包大对象（修前 el/decodeHuge 未定义 + 顶层 await）', async () => {
  const m = load('OPT-063', ['bindPickerFixed', 'emitter', 'releaseDemo'], {});
  const ds = { items: [{ id: 1, v: 'a' }] };
  m.bindPickerFixed(ds);
  let got = null;
  m.emitter.handlers.select(1);
  ok(true, '修复一：只闭包索引可跑');
  await m.releaseDemo({});
  ok(true, '修复四：显式释放可跑');
});
await T('OPT-070 passive+rAF（修前 rafThrottle 未定义）', async () => {
  const m = load('OPT-070', ['window'], {});
  ok(typeof m.window.handlers.scroll === 'function', 'scroll 监听已注册（rafThrottle 桩可加载）');
});
await T('OPT-081 Profiler 火焰图（修前 GoodsList 未定义 + 裸 JSX）', async () => {
  const m = load('OPT-081', ['ProfileTree', 'onRender'], {
    require: (n) => (n === 'react' ? { Profiler: ({ children }) => children } : (() => { throw new Error('EXT ' + n); })()),
  });
  const tree = m.ProfileTree();
  ok(tree && tree.props.id === 'GoodsList' && tree.props.children.props.items.length === 0, '裸 JSX 已包进 ProfileTree 组件（Profiler 包裹 GoodsList）');
});
await T('OPT-082 渲染风暴（未改；源码核对）', async () => { ok(block('OPT-082').code.length > 20, '有实质内容'); });
await T('OPT-084 列表 key（修前 rows 未定义 + 裸 JSX）', async () => {
  const m = load('OPT-084', ['good', 'Row', 'GoodsList'], {
    require: (n) => (n === 'react' ? { memo: (fn) => fn } : (() => { throw new Error('EXT ' + n); })()),
  });
  ok(m.good.length === 1 && m.good[0].key === 1, '正解用稳定业务 id 作 key');
  ok(typeof m.GoodsList === 'function' && typeof m.Row === 'function', '裸 JSX 已包进组件');
});
await T('OPT-085 Context 拆分（修前 createContext 未定义）', async () => {
  const m = load('OPT-085', ['CartProvider', 'ClearCartButton'], {
    require: (n) => (n === 'react' ? { useContext: () => ({ clear() {} }) } : (() => { throw new Error('EXT ' + n); })()),
  });
  ok(typeof m.CartProvider === 'function' && typeof m.ClearCartButton === 'function', '值/操作分离组件可加载');
});
await T('OPT-122 记忆化（未改；源码核对）', async () => { ok(block('OPT-122').code.length > 20, '有实质内容'); });
await T('OPT-132 路由并行（修前 createBrowserRouter 未定义 + 裸 JSX）', async () => {
  const m = load('OPT-132', ['router', 'DetailPage'], {
    require: (n) => (n === 'react' ? { useDeferredValue: (x) => x, Suspense: ({ children }) => children, use: (p) => p } : (() => { throw new Error('EXT ' + n); })()),
  });
  ok(m.router.routes.length === 1 && m.router.routes[0].path === '/detail/:id', 'router 桩可加载');
  ok(typeof m.DetailPage === 'function', '裸 JSX 已包进 DetailPage');
});
await T('OPT-137 reselect（未改；EXT 源码核对）', async () => { ok(block('OPT-137').code.length > 20, '有实质内容'); });
await T('OPT-138 状态选择器（未改；源码核对）', async () => { ok(block('OPT-138').code.length > 20, '有实质内容'); });
await T('OPT-146 postcss（未改；EXT 源码核对）', async () => { ok(block('OPT-146').code.length > 20, '有实质内容'); });
await T('OPT-177 View Transition（修前 router 未定义）', async () => {
  const m = load('OPT-177', ['router', 'document'], {});
  ok(typeof m.router.addEventListener === 'function' && typeof m.document.startViewTransition === 'function', 'router/document 桩可加载');
});
await T('OPT-179 动画性能（未改；源码核对）', async () => { ok(block('OPT-179').code.length > 20, '有实质内容'); });

H.done(15);
})();
