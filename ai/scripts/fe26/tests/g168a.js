// g168 行为断言 A 段：MP-177 ~ MP-357（15 张：4 张改动 MP-315、323、353、357 + 11 张未改的冒烟）
// 小程序卡用 Page / App / Component / wx 替身；每段按卡片自己的运行时依赖注入桩
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g168a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; return c; };
const fmt = (x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
function mkInst(cfg, data, extra = {}) {
  const sets = [];
  const inst = { data: JSON.parse(JSON.stringify(data || cfg.data || {})), sets, setData(p) { sets.push(p); for (const k in p) if (!/[.[]/.test(k)) this.data[k] = p[k]; } };
  for (const k of Object.keys(cfg)) if (k !== 'data') inst[k] = cfg[k];
  return Object.assign(inst, extra);
}

(async () => {
await T('MP-177 分享裂变落地页（未改；Page/wx 属宿主全局）', async () => {
  const pages = []; const sigArgs = []; const attr = []; const bonus = [];
  const api = { attrInvite: async (a) => attr.push(a), inviteBonusPreview: async (a) => { bonus.push(a); return { amount: 5 }; } };
  load('MP-177', [], { Page: (o) => pages.push(o), api, signInvite: (o) => { sigArgs.push(o); return 'SIG1'; }, verifyInvite: async (q) => q.s === 'SIG1' });
  const cfg = pages[0];
  const inst = mkInst(cfg, { shareConfig: { title: '砍一刀', cover: '/img/share.png' } }, { uid: 'u1', actId: 'act9' });
  const sh = inst.onShareAppMessage();
  ok(sh.title === '砍一刀' && sh.imageUrl === '/img/share.png' && sh.path === '/pages/activity/landing?act=act9&inviter=u1&s=SIG1', '分享卡片带服务端文案与 inviter/act 签名参数');
  ok(sigArgs[0].uid === 'u1' && sigArgs[0].act === 'act9' && typeof sigArgs[0].t === 'number', '签名覆盖 uid / 活动 / 时间戳');
  await inst.onLoad({ inviter: 'u0', act: 'act9', s: 'SIG1' });
  ok(attr.length === 1 && attr[0].inviter === 'u0' && attr[0].act === 'act9' && bonus[0] === 'act9' && inst.data.inviteBonus.amount === 5, '验签通过：落归因并拉助力奖励预览');
  await inst.onLoad({ inviter: 'u0', act: 'act9', s: 'BAD' });
  ok(attr.length === 1, '验签失败：不落归因');
});

await T('MP-188 生命周期时序（未改；App/Page/Component 宿主全局）', async () => {
  const c = cap(); const apps = []; const pages = []; const comps = [];
  load('MP-188', [], { console: c, App: (o) => apps.push(o), Page: (o) => pages.push(o), Component: (o) => comps.push(o) });
  apps[0].onLaunch(); pages[0].onLoad(); pages[0].onShow(); pages[0].onReady();
  comps[0].created(); comps[0].attached(); comps[0].ready();
  pages[0].onHide(); pages[0].onUnload(); comps[0].detached();
  ok(flat(c.logs) === 'app onLaunch|page onLoad|page onShow|page onReady|comp created|comp attached|comp ready|page onHide|page onUnload|comp detached', '十个生命周期回调各自打点，键名与官方回调名一致');
});

await T('MP-197 更新机制与版本比较（未改；App/wx 宿主全局）', async () => {
  const apps = []; const umHandlers = {}; let applied = 0; const modals = []; const redirs = []; let sdk = '2.29.0';
  const um = { onUpdateReady: (fn) => { umHandlers.ready = fn; }, onUpdateFailed: (fn) => { umHandlers.failed = fn; }, applyUpdate: () => applied++ };
  const wx = { canIUse: () => true, getUpdateManager: () => um, getSystemInfoSync: () => ({ SDKVersion: sdk }), showModal: (o) => { modals.push(o.title); o.success && o.success({ confirm: true }); }, redirectTo: (o) => redirs.push(o.url) };
  const m = load('MP-197', ['compareVersion'], { App: (o) => apps.push(o), wx, report: () => {} });
  ok(m.compareVersion('2.30.0', '2.30.0') === 0 && m.compareVersion('2.29.9', '2.30.0') === -1 && m.compareVersion('2.31.0', '2.30.0') === 1, 'compareVersion 逐段比较：相等 0 / 小 -1 / 大 1');
  apps[0].onLaunch();
  ok(typeof umHandlers.ready === 'function' && typeof umHandlers.failed === 'function', '注册 onUpdateReady / onUpdateFailed');
  umHandlers.ready();
  ok(modals[0] === '更新提示' && applied === 1, '新版本就绪弹窗，确认后 applyUpdate');
  ok(redirs[0] === '/pages/upgrade/upgrade', 'SDKVersion 低于 2.30.0：跳降级页');
  redirs.length = 0; sdk = '2.30.0'; apps[0].onLaunch();
  ok(redirs.length === 0, '达标版本不跳降级页');
});

await T('MP-308 页面栈与事件通道（未改；wx 宿主全局）', async () => {
  const navs = [];
  load('MP-308', [], { wx: { navigateTo: (o) => navs.push(o), redirectTo: () => {} } });
  ok(navs.length === 1 && navs[0].url === '/pages/select/index', 'navigateTo 打开选择页');
  ok(typeof navs[0].events.selected === 'function' && typeof navs[0].success === 'function', 'events.selected 监听回传 + success 拿 eventChannel');
  ok(navs[0].events.selected.length === 1, 'selected 回调接收 data 参数');
});

await T('MP-315 跨页面同步（修前顶层方法简写 onShow()/onBuy() 直接写在模块里，整块 SYNTAX）', async () => {
  const pages = []; const sets = []; let cartItems = [{ id: 'c1' }, { id: 'c2' }]; const item = { id: 'c3' };
  const app = { store: { cart: { items: cartItems } } };
  const detailSets = [];
  const pageStack = [{ route: 'pages/detail/index', setData: (p) => detailSets.push(p) }, { route: 'pages/cart/index', setData: (p) => sets.push(p) }];
  load('MP-315', [], { Page: (o) => pages.push(o), getApp: () => app, getCurrentPages: () => pageStack, item });
  ok(pages.length === 2, '列表页与详情页分别注册为 Page');
  const listInst = { data: {}, setData(p) { sets.push(p); } };
  pages[0].onShow.call(listInst);
  ok(sets[0].count === 2 && sets[0].list.length === 2 && sets[0].list[0].id === 'c1', '列表页 onShow 从 global store 同步 items 与数量');
  pages[1].onBuy.call({});
  ok(app.store.cart.items.length === 3 && app.store.cart.items[2].id === 'c3', '详情页购买后 push 进全局 cart');
  ok(sets[sets.length - 1].list.length === 3 && sets[sets.length - 1].list[2].id === 'c3', '按 route 精确找到列表页并 setData（不误伤详情页）');
  ok(detailSets.length === 0, '同栈的详情页实例未被同步');
});

await T('MP-318 请求并发队列（未改）', async () => {
  const reqs = [];
  const wx = { request: (o) => { reqs.push(o); } };
  const m = load('MP-318', ['enqueue'], { wx });
  const ps = [];
  for (let i = 0; i < 10; i++) ps.push(m.enqueue({ url: '/api/' + i, method: 'GET' }));
  ok(reqs.length === 8, 'MAX=8：前 8 个立即发出，留 2 个额度给核心接口');
  ok(reqs[0].url === '/api/0' && reqs[7].url === '/api/7', '按入队 FIFO 发送');
  const p0 = ps[0];
  reqs[0].success('R0'); reqs[0].complete();
  ok(reqs.length === 9 && reqs[8].url === '/api/8', '一个完成后 complete 触发 drain：第 9 个补位');
  for (let i = 1; i < reqs.length; i++) { reqs[i].success('R' + i); reqs[i].complete(); }
  ok(reqs.length === 10 && reqs[9].url === '/api/9', '额度持续释放直到 10 个全部发出');
  const results = await Promise.all(ps);
  ok(results[0] === 'R0' && results[9] === 'R9' && await p0 === 'R0', '成功回调返回值原样 resolve 对应 Promise');
});

await T('MP-323 云开发接入（修前顶层 await + 未定义的 sku，整块无法加载）', async () => {
  const chain = [];
  const wx = { cloud: {
    database: () => { const db = { collection: (n) => { chain.push(['collection', n]); return { where: (w) => { chain.push(['where', w]); return { orderBy: (f, d) => { chain.push(['orderBy', f, d]); return { limit: (k) => { chain.push(['limit', k]); return { get: async () => ({ data: [{ id: 'n1' }] }) }; } }; } }; } }; } }; chain.push(['db']); return db; },
    callFunction: async (o) => { chain.push(['callFunction', o]); return { result: { ok: 1 } }; },
  } };
  const m = load('MP-323', ['queryMyNotes', 'createOrder'], { wx });
  const notes = await m.queryMyNotes();
  ok(notes.data[0].id === 'n1' && chain.some((x) => x[0] === 'collection' && x[1] === 'notes'), '前端直查 notes 集合');
  const where = chain.find((x) => x[0] === 'where')[1];
  ok(where._openid === '{openid}', '按 _openid 隔离（仅创建者可读写）');
  ok(chain.some((x) => x[0] === 'orderBy' && x[1] === 'ts' && x[2] === 'desc') && chain.some((x) => x[0] === 'limit' && x[1] === 20), '按 ts 倒序取前 20');
  const r = await m.createOrder('sku9');
  ok(r.result.ok === 1 && chain.some((x) => x[0] === 'callFunction' && x[1].name === 'order' && x[1].data.action === 'create' && x[1].data.sku === 'sku9'), '敏感写操作走云函数并透传 sku');
});

await T('MP-325 异常兜底（未改；App/wx 宿主全局）', async () => {
  const apps = []; const beacons = []; const switches = []; const toasts = []; const reported = new Set();
  const wx = { switchTab: (o) => switches.push(o.url) };
  load('MP-325', [], { App: (o) => apps.push(o), wx, reported, hash: (m) => 'h:' + m, beacon: (b) => beacons.push(b), toast: (t) => toasts.push(t) });
  apps[0].onError('boom');
  apps[0].onError('boom');
  ok(beacons.length === 1 && beacons[0].type === 'js-error' && beacons[0].msg === 'boom', '同一错误 hash 去重只上报一次');
  apps[0].onError('other');
  ok(beacons.length === 2, '不同错误各报一次');
  apps[0].onPageNotFound({ path: '/pages/nope' });
  ok(switches[0] === '/pages/index/index' && toasts[0] === '页面不存在，已回到首页', '页面不存在：回首页 + 提示');
});

await T('MP-329 iOS/Android 差异兼容（未改；wx 宿主全局）', async () => {
  const pages = [];
  const wx = { getWindowInfo: () => ({ pixelRatio: 3, source: 'new' }), getSystemInfoSync: () => ({ pixelRatio: 2, source: 'old' }), canIUse: (k) => k === 'Skyline' };
  const m = load('MP-329', ['safeDate', 'getWindowInfo', 'supportSkyline'], { Page: (o) => pages.push(o), wx });
  const d = m.safeDate('2026/01/02');
  ok(d.getUTCFullYear() === 2026 && d.getUTCMonth() === 0 && d.getUTCDate() === 2, 'safeDate 把斜杠日期规整成 ISO 可解析格式');
  ok(m.getWindowInfo().source === 'new' && m.supportSkyline === true && pages[0].data.supportSkyline === true, '新 API 存在时优先 getWindowInfo；canIUse Skyline 结果进 data');
  const m2 = load('MP-329', ['getWindowInfo', 'supportSkyline'], { wx: { getSystemInfoSync: () => ({ source: 'old' }), canIUse: () => false }, Page: () => {} });
  ok(m2.getWindowInfo().source === 'old' && m2.supportSkyline === false, 'wx.getWindowInfo 不存在：可选链回退 getSystemInfoSync');
});

await T('MP-333 跨端代码组织（未改）', async () => {
  const calls = [];
  const prev = process.env.TARO_ENV;
  process.env.TARO_ENV = 'weapp';
  const m = load('MP-333', ['CAPS'], { wxPay: () => calls.push('wx'), webPay: () => calls.push('web') });
  ok(calls[0] === 'wx' && m.CAPS.pay() === true && m.CAPS.subscribe() === true, 'weapp：走微信支付分支，pay/subscribe 能力为真');
  process.env.TARO_ENV = 'alipay';
  const m2 = load('MP-333', ['CAPS'], { wxPay: () => calls.push('wx'), webPay: () => calls.push('web') });
  ok(m2.CAPS.pay() === false && m2.CAPS.subscribe() === false, 'alipay：pay 与 subscribe 能力矩阵均为假（业务隐藏入口）');
  process.env.TARO_ENV = 'h5';
  const m3 = load('MP-333', ['CAPS'], { wxPay: () => calls.push('wx'), webPay: () => calls.push('web') });
  ok(calls[calls.length - 1] === 'web' && m3.CAPS.pay() === true && m3.CAPS.subscribe() === false, 'h5：走 webPay，订阅能力不可用');
  if (prev === undefined) delete process.env.TARO_ENV; else process.env.TARO_ENV = prev;
});

await T('MP-346 权限收敛能力层（未改）', async () => {
  let priv = 0; let mode = 'ok'; const guided = [];
  const wx = { getLocation: async (o) => { if (mode === 'auth') throw { errMsg: 'getLocation:fail auth deny' }; if (mode === 'fail') throw { errMsg: 'getLocation:fail timeout' }; return { latitude: 22, longitude: 114, opts: o }; } };
  const m = load('MP-346', ['CAP'], { wx, ensurePrivacy: async () => { priv++; }, guideSetting: (s) => { guided.push(s); return { ok: false, reason: 'need-auth', scope: s }; } });
  const r = await m.CAP.getLocation({ type: 'gcj02' });
  ok(priv === 1 && r.ok === true && r.data.latitude === 22 && r.data.opts.type === 'gcj02', '调用前先过隐私协议，成功返回 { ok, data }');
  mode = 'auth';
  const r2 = await m.CAP.getLocation({});
  ok(r2.ok === false && r2.reason === 'need-auth' && guided[0] === 'scope.userLocation', '未授权（errMsg 含 auth）：走授权引导闭环');
  mode = 'fail';
  const r3 = await m.CAP.getLocation({});
  ok(r3.ok === false && r3.reason === 'fail', '其他失败：统一 { ok:false, reason:"fail" } 降级');
});

await T('MP-353 路由守卫（修前顶层 async onLogin() 方法简写，整块 SYNTAX）', async () => {
  const pages = []; const navs = []; const redirs = []; let backs = 0; let logins = 0; let token = '';
  const wx = { navigateTo: (o) => navs.push(o), redirectTo: (o) => redirs.push(o), navigateBack: () => backs++ };
  const m = load('MP-353', ['routeTo'], { Page: (o) => pages.push(o), wx, getApp: () => ({ store: { token } }), routeMap: { '/pages/vip/index': { auth: true }, '/pages/home/index': {} }, doLogin: async () => { logins++; } });
  m.routeTo('/pages/home/index');
  ok(navs[0].url === '/pages/home/index', '免鉴权路由直接放行');
  m.routeTo('/pages/vip/index', { extra: 1 });
  ok(navs[1].url === '/pages/login/index?redirect=' + encodeURIComponent('/pages/vip/index'), '需鉴权且未登录：重定向登录页并带 redirect 回跳参数');
  token = 'T1';
  m.routeTo('/pages/vip/index', { extra: 1 });
  ok(navs[2].url === '/pages/vip/index' && navs[2].extra === 1, '已登录：透传 options 放行');
  const inst = { options: { redirect: encodeURIComponent('/pages/vip/index') } };
  await pages[0].onLogin.call(inst);
  ok(logins === 1 && redirs[0].url === '/pages/vip/index', '登录页：登录成功后 redirectTo 回目标页（带解码）');
  await pages[0].onLogin.call({ options: {} });
  ok(backs === 1, '未带 redirect：navigateBack 回上一页');
});

await T('MP-354 埋点 SDK 缓冲（未改；App/wx 宿主全局）', async () => {
  const apps = []; const store = {}; const flushes = []; const requeued = []; let failCb = null;
  const tracker = { flush: (force) => flushes.push(force), requeue: (b) => requeued.push(b), onFlushFail: (fn) => { failCb = fn; } };
  const wx = { setStorageSync: (k, v) => { store[k] = v; }, getStorageSync: (k) => store[k] };
  load('MP-354', [], { App: (o) => apps.push(o), wx, tracker });
  ok(apps.length === 2, '两段片段都注册到 App（同块两文件示意）');
  apps[0].onHide(); apps[0].onError();
  ok(flushes.length === 2 && flushes[0] === true && flushes[1] === true, '切后台 / 报错时强制 flush');
  failCb({ b: 1 });
  ok(store['track:pending'].b === 1, 'flush 失败批次落盘 storage');
  apps[1].onLaunch();
  ok(requeued[0].b === 1, '下次启动从 storage 恢复并重新入队');
});

await T('MP-355 接口签名（未改）', async () => {
  const m = load('MP-355', ['signRequest'], { crypto: { randomUUID: () => 'NONCE1' }, Date: { now: () => 1700 }, hmacSHA256: (s) => 'HMAC:' + s, sortedQS: (p) => Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&') });
  const r = m.signRequest({ b: 2, a: 1 }, 'TOK');
  ok(r.a === 1 && r.b === 2 && r.ts === 1700 && r.nonce === 'NONCE1', '原参数 + ts + nonce 一并返回');
  ok(r.sign === 'HMAC:TOK|1700|NONCE1|a=1&b=2', '签名串 = token|ts|nonce|排序后的 query');
});

await T('MP-357 运营位配置化（修前顶层注册表引用未定义的 BannerFloor 等，加载即 ReferenceError）', async () => {
  const store = { floors: [{ type: 'cached' }] }; const sets = [];
  const wx = { getStorageSync: (k) => store[k], setStorageSync: (k, v) => { store[k] = v; } };
  const api = { floors: async () => [{ type: 'banner', payload: { id: 'b' } }, { type: 'unknown', payload: {} }, { type: 'seckill', payload: { id: 's' } }] };
  const m = load('MP-357', ['loadFloors'], { wx, api });
  const inst = { setData: (p) => sets.push(p) };
  await m.loadFloors.call(inst);
  ok(sets[0].floors[0].type === 'cached', '先渲染缓存楼层');
  ok(sets[1].floors.length === 2 && sets[1].floors[0].type === 'banner' && sets[1].floors[1].type === 'seckill', '接口数据未知楼层（unknown）被过滤掉');
  ok(store.floors.length === 3, '原始 fresh 列表落 storage 供下次缓存');
});

H.done(15);
process.exit(0);
})();
