// g166 行为断言 C 段：MP-017 ~ MP-095（15 张：3 张改动 MP-018、085、095 + 12 张未改的冒烟）
// 小程序卡全部用 Page / Component / Behavior / wx 替身接住宿主全局；断言聚焦配置形状与回调行为
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g166c.js
const H = require('../lib/hooks.js');
const { ok, T, load, loadTLA } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs, tables: [] }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.table = (x) => { c.tables.push(x); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };

(async () => {
await T('MP-017（未改；Page/Component 宿主全局，实跑器记 ERR 属宿主限制）页面与自定义组件通信', async () => {
  const comps = []; const pages = [];
  load('MP-017', [], { Component: (o) => comps.push(o), Page: (o) => pages.push(o) });
  const events = [];
  comps[0].methods.add.call({ data: { value: 0 }, triggerEvent: (...a) => events.push(a) });
  ok(events[0][0] === 'change' && events[0][1].value === 1, '子组件 add：triggerEvent 把新值上抛');
  const selCalls = []; const childAdd = []; const sets = [];
  const pageInst = { selectComponent: (sel) => { selCalls.push(sel); return { add: () => childAdd.push(1) }; }, setData: (d) => sets.push(d) };
  pages[0].onReady.call(pageInst);
  ok(selCalls.join() === '#counter' && childAdd.length === 1, '父调子：selectComponent 拿实例直接调方法');
  pages[0].onCounterChange.call(pageInst, { detail: { value: 5 } });
  ok(sets[0].count === 5, '父层接收事件 e.detail 写回 data');
});

await T('MP-018 全局状态选型（修前两文件合一块，export const store 与 import { store } 重复声明，整块 SYNTAX）', async () => {
  const comps = [];
  const m = load('MP-018', ['store'], {
    Component: (o) => comps.push(o),
    require: (n) => (n === 'mobx-miniprogram' ? { observable: (o) => o, action: (fn) => fn } : n === 'mobx-miniprogram-bindings' ? { storeBindingsBehavior: 'BINDINGS' } : ext(n)),
  });
  ok(m.store && m.store.cartCount === 0 && typeof m.store.setUser === 'function', 'observable 创建出 store：cartCount + action setUser');
  m.store.setUser.call(m.store, 3);
  ok(m.store.cartCount === 3, 'action 里 this 指向 store，能改状态');
  const cfg = comps[0];
  ok(cfg.behaviors[0] === 'BINDINGS' && cfg.storeBindings.store === m.store, '组件通过 storeBindingsBehavior 绑定同一个 store');
  ok(JSON.stringify(cfg.storeBindings.fields) === '["cartCount"]' && JSON.stringify(cfg.storeBindings.actions) === '["setUser"]', '只映射用到的字段与 action');
});

await T('MP-023（未改）自定义组件三件套', async () => {
  const comps = [];
  load('MP-023', [], { Component: (o) => comps.push(o) });
  const cfg = comps[0];
  ok(cfg.properties.value.type === Number && cfg.properties.value.value === 0 && typeof cfg.properties.value.observer === 'function', 'properties 带 type / value / observer');
  ok(cfg.data.label === 'counter' && typeof cfg.methods.add === 'function', 'data 与 methods 齐备');
  const events = [];
  cfg.methods.add.call({ data: { value: 2 }, triggerEvent: (...a) => events.push(a) });
  ok(events[0][0] === 'add' && events[0][1].value === 3, 'triggerEvent 对外抛事件（不直接改 properties）');
});

await T('MP-024（未改）observers / lifetimes / pageLifetimes', async () => {
  const comps = []; const c = cap();
  load('MP-024', [], { Component: (o) => comps.push(o), console: c });
  const cfg = comps[0];
  const sums = [];
  cfg.observers['a, b'].call({ setData: (d) => sums.push(d) }, 1, 2);
  ok(sums[0].sum === 3, '多字段 observer 拿到 a、b 并派生 sum');
  cfg.observers['a, b'].call({ setData: (d) => sums.push(d) }, undefined, 5);
  ok(sums[1].sum === 5, 'undefined 字段按 0 处理（a || 0）');
  cfg.observers['obj.**'].call(null, { x: 1 });
  ok(flat(c.logs).includes('obj 任意字段变化'), '通配 observer obj.** 触发');
  ok(['attached', 'ready', 'detached'].every((k) => typeof cfg.lifetimes[k] === 'function') && typeof cfg.pageLifetimes.show === 'function', 'lifetimes 与 pageLifetimes 钩子齐全');
  cfg.lifetimes.attached.call({}); cfg.lifetimes.ready.call({}); cfg.lifetimes.detached.call({}); cfg.pageLifetimes.show.call({});
  ok(flat(c.logs).includes('进入节点树') && flat(c.logs).includes('布局完成，可查节点') && flat(c.logs).includes('移除：清定时器') && flat(c.logs).includes('所在页面显示'), '各钩子按语义触发');
});

await T('MP-025（未改）behaviors 复用与合并', async () => {
  const behaviors = []; const comps = []; const log = [];
  load('MP-025', [], { Behavior: (def) => { behaviors.push(def); return def; }, Component: (o) => comps.push(o), require: (n) => (n === '../behaviors/loading.js' ? behaviors[0] : ext(n)) });
  ok(behaviors.length === 1 && behaviors[0].data.loading === false && typeof behaviors[0].methods.showLoading === 'function', 'Behavior 定义与组件同样含 data / methods');
  const b = behaviors[0];
  const inst = { setData: (d) => log.push(d.loading) };
  b.methods.showLoading.call(inst); b.methods.hideLoading.call(inst);
  ok(log.join() === 'true,false', 'behavior 的方法通过 this.setData 改状态');
  ok(comps[0].behaviors[0] === behaviors[0], '组件 behaviors 数组挂上该 behavior');
  const fetchInst = { showLoading: () => log.push('show'), hideLoading: () => log.push('hide') };
  await comps[0].methods.fetch.call(fetchInst).catch(() => {});
  ok(log.slice(-2).join() === 'show,hide', '组件 fetch：先 showLoading，失败也在 finally 里 hideLoading');
});

await T('MP-030（未改）relations 父子关联', async () => {
  const comps = [];
  load('MP-030', [], { Component: (o) => comps.push(o) });
  const tabs = comps[0]; const panel = comps[1];
  ok(tabs.relations['./tab-panel/index'].type === 'child' && panel.relations['../tabs/index'].type === 'parent', '双方声明相对路径与 child / parent 关系');
  const inst = {};
  tabs.lifetimes.attached.call(inst);
  const p1 = { id: 1 }; const p2 = { id: 2 };
  tabs.relations['./tab-panel/index'].linked.call(inst, p1);
  tabs.relations['./tab-panel/index'].linked.call(inst, p2);
  ok(inst._panels.length === 2 && inst._panels[0] === p1, 'linked：子组件挂载时收集到 _panels');
  tabs.relations['./tab-panel/index'].unlinked.call(inst, p1);
  ok(inst._panels.length === 1 && inst._panels[0] === p2, 'unlinked：子组件卸载时从集合里剔除');
});

await T('MP-034（未改）分包异步化', async () => {
  const comps = [];
  load('MP-034', [], { Component: (o) => comps.push(o) });
  const cfg = comps[0];
  ok(cfg.usingComponents['big-chart'] === '../../packageB/components/chart/chart', 'usingComponents 直接写对方分包路径（跨分包引用组件）');
  ok(cfg.componentPlaceholder['big-chart'] === 'view', 'componentPlaceholder 指定加载完成前的占位组件');
  ok(typeof cfg.methods.track === 'function', 'methods.track 通过 require.async 跨分包取 js（require.async 是宿主注入的，离线不可执行）');
});

await T('MP-040（未改）canvas 2d 新接口与 dpr 适配', async () => {
  const pages = []; const selects = []; const ctxType = []; const scales = []; const rects = []; const fills = [];
  const ctx = { scale: (...a) => scales.push(a), fillRect: (...a) => rects.push(a), set fillStyle(v) { fills.push(v); } };
  const canvas = { width: 0, height: 0, getContext: (t) => { ctxType.push(t); return ctx; } };
  const wx = {
    createSelectorQuery: () => ({ select: (sel) => ({ fields: (o) => ({ exec: (cb) => selects.push([sel, o, cb]) }) }) }),
    getWindowInfo: () => ({ pixelRatio: 2 }),
  };
  load('MP-040', [], { Page: (o) => pages.push(o), wx });
  pages[0].onReady.call({});
  ok(selects.length === 1 && selects[0][0] === '#myCanvas' && selects[0][1].node === true && selects[0][1].size === true, 'SelectorQuery 取 Canvas 节点与尺寸');
  const before = { width: canvas.width, height: canvas.height };
  selects[0][2]([{ node: canvas, width: 100, height: 50 }]);
  ok(canvas.width === 200 && canvas.height === 100 && before.width === 0, '按 dpr=2 设物理像素宽高（200×100）');
  ok(ctxType.join() === '2d' && JSON.stringify(scales[0]) === '[2,2]' && fills[0] === '#07c160' && JSON.stringify(rects[0]) === '[0,0,100,100]', 'getContext(2d) 与 Web Canvas API 一致：scale 后按逻辑坐标绘制');
});

await T('MP-041（未改）地图组件性能要点', async () => {
  const pages = []; const mapCalls = []; const throttles = []; const loaded = [];
  const wx = { createMapContext: (id) => ({ addMarkers: (o) => mapCalls.push(['addMarkers', id, o]), includePoints: (o) => mapCalls.push(['includePoints', o]) }) };
  load('MP-041', [], { Page: (o) => pages.push(o), wx, throttle: (fn, ms) => { throttles.push(ms); return fn; } });
  const markers = Array.from({ length: 60 }, (_, i) => ({ id: i }));
  const inst = { data: { markers, points: [{ latitude: 1, longitude: 2 }] }, loadMarkersInViewport: () => loaded.push(1) };
  pages[0].onReady.call(inst);
  const am = mapCalls.find((c) => c[0] === 'addMarkers');
  ok(am[1] === 'myMap' && am[2].markers.length === 50 && am[2].clear === true, 'addMarkers 批量一次最多 50 个并 clear: true（替代 setData markers）');
  const ip = mapCalls.find((c) => c[0] === 'includePoints');
  ok(JSON.stringify(ip[1].padding) === '[60,60,60,60]' && ip[1].points.length === 1, 'includePoints 带 padding 自适应视野');
  ok(throttles.join() === '300' && typeof pages[0].onRegionChange === 'function', 'regionchange 用 300ms 节流');
  pages[0].onRegionChange.call(inst, { type: 'begin' });
  ok(loaded.length === 0, 'begin 事件不触发加载');
  pages[0].onRegionChange.call(inst, { type: 'end' });
  ok(loaded.length === 1, 'end 事件才按视野加载');
});

await T('MP-055（未改）隐私协议弹窗', async () => {
  let authCb = null; let modal = null;
  const wx = { onNeedPrivacyAuthorization: (cb) => { authCb = cb; }, showModal: (o) => { modal = o; } };
  load('MP-055', [], { wx });
  ok(typeof authCb === 'function', '注册 onNeedPrivacyAuthorization 拦截隐私授权');
  const resolved = [];
  authCb((r) => resolved.push(r));
  ok(modal && modal.title === '隐私保护提示' && modal.confirmText === '同意' && modal.cancelText === '拒绝', '平台触发时展示自定义弹窗');
  modal.success({ confirm: true });
  modal.success({ confirm: false });
  ok(JSON.stringify(resolved) === '[{"event":"agree"},{"event":"disagree"}]', '用户选择后 resolve agree / disagree 回给平台');
});

await T('MP-062（未改）首屏数据精简与缓存先行', async () => {
  const pages = []; const stored = []; let cacheVal = { banner: 'B', list: [1] }; let fetchCount = 0;
  const wx = { getStorageSync: () => cacheVal, setStorageSync: (k, v) => stored.push([k, v]) };
  load('MP-062', [], { Page: (o) => pages.push(o), wx });
  const sets = [];
  const inst = { setData: (d) => sets.push(d), fetchHome: async () => { fetchCount++; return { banner: 'NEW', list: [2] }; } };
  const cfg = pages[0];
  ok(Object.keys(cfg.data).sort().join() === 'banner,list', 'data 只放首屏必需字段');
  cfg.onLoad.call(inst);
  ok(sets.length === 1 && sets[0].banner === 'B', '同步阶段先用缓存渲染（感知秒开）');
  await flush(10);
  ok(fetchCount === 1 && sets.length === 2 && sets[1].banner === 'NEW', '网络返回后覆盖渲染');
  ok(stored[0][0] === 'homeCache' && stored[0][1].banner === 'NEW', '新数据回写缓存');
});

await T('MP-081（未改）Page 包装器自动埋点', async () => {
  const pageCalls = []; const tracks = []; const loads = []; const unloads = [];
  const m = load('MP-081', ['Page'], { Page: (o) => { pageCalls.push(o); return o; }, track: (type, props) => tracks.push([type, props]) });
  const cfg = m.Page({ onLoad: function (q) { loads.push([this, q]); }, onUnload: function () { unloads.push(this); } });
  const inst = { route: 'pages/detail/index' };
  cfg.onLoad.call(inst, { id: 1 });
  ok(tracks[0][0] === 'pv' && tracks[0][1].path === 'pages/detail/index' && tracks[0][1].query.id === 1, 'onLoad 先打 PV（path + query）');
  ok(typeof inst.__enter === 'number' && loads.length === 1 && loads[0][1].id === 1, '记录进入时间并照常执行原 onLoad');
  cfg.onUnload.call(inst);
  ok(tracks[1][0] === 'stay' && tracks[1][1].path === 'pages/detail/index' && typeof tracks[1][1].duration === 'number' && tracks[1][1].duration >= 0, 'onUnload 上报停留时长');
  ok(unloads.length === 1, '原 onUnload 照常执行');
});

await T('MP-085 请求层封装（修前重试条件 options.retry < 2：undefined < 2 恒为 false，且 method 缺省不是 GET，GET 失败一次都不重试）', async () => {
  const wxCalls = []; const resolved = []; const rejected = []; const relogin = []; const handled = [];
  const wx = { request: (o) => { wxCalls.push(o); return 'TASK'; }, getStorageSync: (k) => 'TOKEN-' + k };
  const m = load('MP-085', ['request'], { wx, BASE_URL: 'https://api.example.com', reloginAndRetry: (o) => relogin.push(o), handleError: (d) => handled.push(d) });
  const mk = (extra = {}) => ({ url: '/a', resolve: (v) => resolved.push(v), reject: (e) => rejected.push(e), ...extra });
  const task = m.request(mk());
  const c0 = wxCalls[0];
  ok(task === 'TASK' && c0.url === 'https://api.example.com/a' && c0.method === 'GET', '拼接 baseUrl，默认 GET，返回 task 供 abort');
  ok(c0.header.Authorization === 'TOKEN-token' && c0.timeout === 10000, '自动注入 token 头与超时');
  c0.success({ statusCode: 200, data: { code: 0, data: { ok: 1 } } });
  ok(JSON.stringify(resolved) === '[{"ok":1}]', '业务码 0：resolve 出 data.data');
  c0.success({ statusCode: 200, data: { code: 4001, msg: 'bad' } });
  ok(handled.length === 1 && handled[0].code === 4001, '业务码非 0：统一错误处理');
  c0.success({ statusCode: 401 });
  ok(relogin.length === 1 && relogin[0].url === '/a', '401：走重新登录并重放');
  m.request(mk({ url: '/b' }));
  wxCalls[1].fail(new Error('net'));
  ok(wxCalls.length === 3 && wxCalls[2].url === 'https://api.example.com/b' && wxCalls[2] === wxCalls[2], 'GET 失败自动重试（不传 method 也算 GET）');
  wxCalls[2].fail(new Error('net'));
  ok(wxCalls.length === 4, '第二次失败继续重试（retry 1 → 2）');
  wxCalls[3].fail(new Error('net'));
  ok(rejected.length === 1 && wxCalls.length === 4, 'retry 到 2 次仍失败：reject 交给调用方');
  m.request(mk({ url: '/c', method: 'POST' }));
  wxCalls[4].fail(new Error('net'));
  ok(rejected.length === 2 && wxCalls.length === 5, 'POST 不重试（非幂等直接 reject）');
});

await T('MP-094（未改）小程序 i18n 混入', async () => {
  const pages = []; const sets = []; let lang = 'zh_CN';
  const wx = { getAppBaseInfo: () => ({ language: lang }) };
  load('MP-094', [], { Page: (o) => pages.push(o), wx });
  const cfg = pages[0];
  cfg.onLoad.call({ setData: (d) => sets.push(d) }, {});
  ok(sets[0].i18n.title === '首页' && sets[0].i18n.btn === '提交', 'language=zh_CN：混入中文文案到 data');
  lang = 'en_US';
  cfg.onLoad.call({ setData: (d) => sets.push(d) }, {});
  ok(sets[1].i18n.title === 'Home' && sets[1].i18n.btn === 'Submit', 'language=en_US：切到英文文案');
});

await T('MP-095 WebSocket 心跳与重连（修前线性退避、clearTimeout 清 interval、成功后 retry 不复位）', async () => {
  const sockets = []; const intervals = []; const cleared = []; const clearedT = []; const timeouts = []; const sent = [];
  const mkTask = () => ({ _open: null, onOpen(fn) { this._open = fn; return this; }, onMessage(fn) { this._msg = fn; }, onClose(fn) { this._close = fn; }, send(m) { sent.push(m); } });
  const wx = { connectSocket: (o) => { const t = mkTask(); t.arg = o; sockets.push(t); return t; } };
  const m = load('MP-095', ['WsClient'], {
    wx,
    setInterval: (fn, ms) => { intervals.push([fn, ms]); return intervals.length; },
    clearInterval: (id) => cleared.push(id),
    clearTimeout: (id) => clearedT.push(id),
    setTimeout: (fn, ms) => { timeouts.push([fn, ms]); return timeouts.length; },
  });
  const c = new m.WsClient();
  c.resync = () => {}; c.handle = () => {};
  c.connect();
  ok(sockets.length === 1 && sockets[0].arg.url === 'wss://ws.example.com', 'connect 用 wx.connectSocket 拿 SocketTask（推荐走 task 实例）');
  sockets[0]._open();
  ok(intervals.length === 1 && intervals[0][1] === 15000 && c.retry === 0, 'onOpen：重置 retry 并起 15 秒心跳');
  intervals[0][0]();
  ok(sent.length === 1 && sent[0].data === 'ping', '定时发 ping 保活');
  sockets[0]._close();
  ok(cleared.join() === '1' && clearedT.length === 0, '断线先 clearInterval（不是 clearTimeout）停心跳');
  ok(timeouts.length === 1 && timeouts[0][1] === 2000, '第 1 次重连：2 秒');
  timeouts[0][0]();
  ok(sockets.length === 2, '延迟到点重新 connect');
  sockets[1]._close();
  ok(timeouts[1][1] === 4000, '第 2 次重连：4 秒（翻倍）');
  timeouts[1][0]();
  sockets[2]._close();
  ok(timeouts[2][1] === 8000, '第 3 次重连：8 秒（指数退避，不是线性 6 秒）');
  timeouts[2][0]();
  sockets[3]._open();
  ok(c.retry === 0, '重连成功后 retry 复位');
  sockets[3]._close();
  ok(timeouts[3][1] === 2000, '下次断线重新从 2 秒起退避');
});

H.done(15);
process.exit(0);
})();
