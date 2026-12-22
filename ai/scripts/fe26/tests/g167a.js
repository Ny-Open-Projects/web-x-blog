// g167 行为断言 A 段：MP-102 ~ MP-120（15 张：8 张改动 MP-102、103、105、107、108、109、113、120 + 7 张未改的冒烟）
// 小程序卡统一用 Page / Component / App 替身接住宿主全局；wx 按需给替身
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g167a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
function mkInst(cfg, data, extra = {}) {
  const sets = [];
  const inst = {
    data: JSON.parse(JSON.stringify(data || cfg.data || {})), sets,
    setData(p) { sets.push(p); for (const k in p) if (!/[.[]/.test(k)) this.data[k] = p[k]; },
  };
  for (const k of Object.keys(cfg)) if (typeof cfg[k] === 'function') inst[k] = cfg[k];
  return Object.assign(inst, extra);
}

(async () => {
await T('MP-102 礼物队列（修前同款不合并、计数要等动画结束才累加）', async () => {
  const t = H.fakeTimers();
  const m = load('MP-102', ['GiftQueue'], { setTimeout: t.set });
  const q = new m.GiftQueue();
  const sets = [];
  q.setData = (d) => sets.push(d);
  q.push({ id: 'g1', name: '火箭' });
  ok(sets.length === 1 && sets[0].giftCount === 1 && q.playing === true, '首条立即播放，giftCount=1');
  q.push({ id: 'g1' }); q.push({ id: 'g1' }); q.push({ id: 'g2' });
  ok(q.queue.length === 2, '播放中同款在队列合并（g1×2 + g2 共 2 条，不是 3 条）');
  ok(q.queue[0].count === 2 && q.queue[0].id === 'g1' && q.queue[1].count === 1 && q.queue[1].id === 'g2', '合并条目带 count=2');
  await t.tick(2000);
  ok(sets.length === 2 && sets[1].giftCount === 3 && sets[1].giftAnim.id === 'g1', '播完第一条接着播合并后的 g1：累计 1+2=3');
  await t.tick(2000);
  ok(sets.length === 3 && sets[2].giftCount === 1 && sets[2].giftAnim.id === 'g2' && q.queue.length === 0 && q.playing === true, '再播 g2：按 id 独立计数（g2=1），队列已空');
  await t.tick(2000);
  ok(q.playing === false && sets.length === 3, '最后一条播完 playing 复位，不再空转');
});

await T('MP-103 信息流缓存分页（修前请求失败后 loading 锁永不释放，下拉刷新也不 stop）', async () => {
  const pages = []; const store = []; const calls = []; let stops = 0; let mode = 'reject';
  const wx = { getStorageSync: (k) => (k === 'feed_cache' ? { list: [{ id: 'c1' }], cursor: 'cur0' } : undefined), setStorageSync: (k, v) => store.push([k, v]), stopPullDownRefresh: () => stops++ };
  const api = { getFeed: async (q) => { calls.push(q); if (mode === 'reject') throw new Error('net'); return { data: [{ id: 'p1' }, { id: 'p2' }], nextCursor: 'cur1', hasMore: true }; } };
  load('MP-103', [], { Page: (o) => pages.push(o), wx, api });
  const inst = mkInst(pages[0], { list: [], cursor: '', loading: false, finished: false });
  await inst.fetch(false).catch(() => {});
  ok(calls.length === 1 && inst.data.loading === false, '加载失败后 loading 复位 false（修前永为 true）');
  mode = 'ok';
  await inst.fetch(false);
  ok(calls.length === 2, '失败后还能重新加载（修前被锁死直接 return）');
  ok(inst.data.list.length === 2 && inst.data.list[1].id === 'p2' && inst.data.cursor === 'cur1' && inst.data.finished === false, '成功：list / cursor / finished 写入');
  ok(store.length === 0, '非刷新不加缓存');
  mode = 'ok';
  inst.onPullDownRefresh(); await flush(10);
  ok(stops === 1 && inst.data.list.length === 2 && inst.data.list[0].id === 'p1', '下拉刷新重置列表并 stopPullDownRefresh');
  ok(store.length === 1 && store[0][0] === 'feed_cache' && store[0][1].cursor === 'cur1' && store[0][1].list.length === 2, '刷新后首屏写缓存（含游标）');
  mode = 'reject';
  inst.onPullDownRefresh(); await flush(10);
  ok(stops === 2, '下拉刷新失败也要 stopPullDownRefresh（finally，修前 .then 不会执行）');
  mode = 'ok';
  await inst.onLoad();
  await flush(10);
  ok(calls.length === 5 && inst.data.list[0].id === 'p1' && inst.data.list.length === 2, 'onLoad 先渲缓存再拉取第一页');
});

await T('MP-104 打卡日历矩阵与签到重渲（未改）', async () => {
  const pages = [];
  const api = { sign: async () => ({ code: 0, year: 2025, month: 2, signedDays: ['2025-02-01', '2025-02-14'] }) };
  load('MP-104', [], { Page: (o) => pages.push(o), api });
  const cfg = pages[0];
  const inst = mkInst(cfg, { days: [], signedSet: {} });
  inst.buildCalendar(2025, 2, ['2025-02-01']);
  ok(inst.data.days.length === 42, '固定 42 格矩阵');
  ok(inst.data.days[6].date === '2025-02-01' && inst.data.days[6].day === 1 && inst.data.days[6].signed === true, '2/1 落在第 7 格且已签');
  ok(inst.data.days[33].date === '2025-02-28' && inst.data.days[33].day === 28 && inst.data.days[33].signed === false, '2/28 位置正确、未签');
  ok(inst.data.days[5].date === undefined && inst.data.days[38].date === undefined, '月首月尾补空格');
  await inst.onSign();
  ok(inst.data.days[6].signed === true && inst.data.days[19].date === '2025-02-14' && inst.data.days[19].signed === true && inst.data.days[13].signed === false, 'onSign 用服务端返回的 signedDays 重渲');
});

await T('MP-105 领券并发锁（修前 finally 只复位 claiming，按钮 loading 永不撤销）', async () => {
  const pages = []; const calls = []; let resolveClaim; let rejectClaim;
  const api = { claimCoupon: (id) => new Promise((res, rej) => { calls.push(id); resolveClaim = res; rejectClaim = rej; }) };
  load('MP-105', [], { Page: (o) => pages.push(o), api });
  const cfg = pages[0];
  const inst = mkInst(cfg, { list: [{ id: 'c1', claiming: false }] }, { claiming: false });
  const e = { currentTarget: { dataset: { i: 0, id: 'c1' } } };
  const p1 = inst.onClaim(e);
  ok(inst.claiming === true && inst.sets[0]['list[0].claiming'] === true, '发起领取：并发锁 + 按钮置 loading');
  inst.onClaim(e);
  ok(calls.length === 1, '锁生效：连点不发第二次请求');
  resolveClaim({ code: 0 }); await p1;
  ok(inst.claiming === false && inst.sets[inst.sets.length - 1]['list[0].claiming'] === false, '请求结束后 claiming 与按钮 loading 同时复位');
  const p2 = inst.onClaim(e);
  rejectClaim(new Error('500')); await p2.catch(() => {});
  ok(inst.claiming === false && inst.sets[inst.sets.length - 1]['list[0].claiming'] === false, '请求失败也复位（finally）');
  ok(calls.length === 2, '失败后可再次领取');
});

await T('MP-106 拼团倒计时与轮询（未改）', async () => {
  const pages = []; const intervals = []; let cleared = 0; let polled = 0;
  const realNow = Date.now();
  const api = { getActivity: async () => ({ list: [{ id: 'g1', endTime: realNow + 5000 + 3600000 + 150000 }], serverTime: realNow + 5000 }) };
  load('MP-106', [], { Page: (o) => pages.push(o), api, setInterval: (fn, ms) => { intervals.push([fn, ms]); return 7; }, clearInterval: (id) => { if (id === 7) cleared++; } });
  const inst = mkInst(pages[0], { list: [] });
  inst.pollStatus = () => { polled++; };
  inst.onLoad(); await flush(10);
  ok(inst.offset > 0 && inst.data.list.length === 1 && intervals.length === 1 && intervals[0][1] === 1000, '用服务端时间偏移起 1s 倒计时');
  intervals[0][0]();
  const row = inst.data.list[0];
  ok(row.h === 1 && row.m === 2 && row.ended === false && row.id === 'g1', '倒计时按服务端时间偏移算：约 1h02m 未结束');
  inst.onHide();
  ok(cleared === 1 && inst.timer === null, 'onHide 清 interval 释放资源');
  inst.onShow();
  ok(intervals.length === 2, 'onShow 且列表已有数据：重新起定时器');
});

await T('MP-107 权益曝光埋点（修前 this.exposed 未初始化，回调里直接 TypeError）', async () => {
  const pages = []; const tracks = []; const observers = []; const nav = [];
  const wx = {
    createIntersectionObserver: (ctx, opts) => { const rec = { ctx, opts, observed: [] }; observers.push(rec); return { relativeToViewport() { return { observe(sel, cb) { rec.observed.push([sel, cb]); } }; } }; },
    navigateTo: (o) => nav.push(o),
  };
  load('MP-107', [], { Page: (o) => pages.push(o), wx, track: (ev, props) => tracks.push([ev, props]) });
  const inst = mkInst(pages[0], { user: { level: 3 } });
  inst.trackExpose(9);
  ok(observers.length === 1 && observers[0].observed[0][0] === '#benefit-9' && observers[0].opts.thresholds[0] === 0.5, '按 id 观察元素，阈值 0.5');
  const cb = observers[0].observed[0][1];
  cb({ intersectionRatio: 0.3 });
  ok(tracks.length === 0, '未达阈值不上报');
  cb({ intersectionRatio: 0.6 }); cb({ intersectionRatio: 0.9 });
  ok(tracks.length === 1 && tracks[0][0] === 'benefit_expose' && tracks[0][1].id === 9 && tracks[0][1].level === 3, '曝光只报一次且带会员等级');
  inst.trackExpose(10);
  ok(observers.length === 1 && observers[0].observed.length === 2, '观察器实例复用，不重复创建');
  inst.onTapBenefit({ currentTarget: { dataset: { id: 9, url: '/pages/benefit/9' } } });
  ok(tracks.length === 2 && tracks[1][0] === 'benefit_click' && nav[0].url === '/pages/benefit/9', '点击埋点与跳转');
});

await T('MP-108 动态表单校验（修前顶层引用未定义的 InputWidget 等，加载即崩）', async () => {
  const comps = []; const toasts = [];
  load('MP-108', [], { Component: (o) => comps.push(o), wx: { showToast: (o) => toasts.push(o.title) } });
  const cfg = comps[0];
  const events = [];
  const mk = (value) => ({ data: { schema: { fields: [{ key: 'name', label: '姓名', required: true }, { key: 'phone', label: '手机', pattern: '^1\\d{10}$' }] }, value }, validate: cfg.methods.validate, triggerEvent: (n, v) => events.push([n, v]) });
  const a = mk({ name: '张三', phone: '13800000000' });
  ok(cfg.methods.validate.call(a) === true, '全部合法：validate 通过');
  cfg.methods.submit.call(a);
  ok(events.length === 1 && events[0][0] === 'submit' && events[0][1].name === '张三', 'submit 通过后 triggerEvent');
  const b = mk({ phone: '13800000000' });
  ok(cfg.methods.validate.call(b) === false && toasts[0] === '请填写姓名', '必填缺失：提示并拦截');
  const c = mk({ name: '李四', phone: '123' });
  ok(cfg.methods.validate.call(c) === false && toasts[1] === '手机格式不正确', '正则不匹配：提示并拦截');
  ok(toasts.length === 2 && events.length === 1, '校验失败不触发 submit');
});

await T('MP-109 门店核销扫码与定位（修前把用户取消也当成权限失败弹 openSetting）', async () => {
  const pages = []; const modals = []; const toasts = []; const verifyCalls = []; let opened = 0;
  let scanImpl; const locImpl = async () => { throw new Error('loc fail'); };
  const api = { verifyCoupon: async (p) => { verifyCalls.push(p); return { code: 0, order: { id: 'o1' } }; } };
  const wx = {
    scanCode: (o) => scanImpl(o),
    showModal: (o) => { modals.push(o.title); if (o.success) o.success({ confirm: true }); },
    openSetting: () => { opened++; },
    getLocation: (o) => locImpl(o),
    showToast: (o) => toasts.push(o.title),
  };
  load('MP-109', [], { Page: (o) => pages.push(o), wx, api });
  const cfg = pages[0];
  const inst = mkInst(cfg, {}, { shopId: 's1' });
  scanImpl = async () => { throw { errMsg: 'scanCode:fail cancel' }; };
  await inst.onScan();
  ok(modals.length === 0 && verifyCalls.length === 0, '用户主动取消：不弹权限引导、不核销');
  scanImpl = async () => { throw { errMsg: 'scanCode:fail auth deny' }; };
  await inst.onScan();
  ok(modals.length === 1 && modals[0] === '相机权限未开启' && opened === 1, '权限被拒：弹窗引导 openSetting');
  scanImpl = async () => ({ result: 'CODE-1' });
  await inst.onScan(); await flush(10);
  ok(verifyCalls.length === 1 && verifyCalls[0].code === 'CODE-1' && verifyCalls[0].location === null && verifyCalls[0].shopId === 's1', '定位失败降级为 null，不阻塞核销');
  ok(inst.sets.length === 1 && inst.sets[0].done === true && inst.sets[0].order.id === 'o1', '核销成功写订单快照');
});

await T('MP-110 问卷逻辑跳转（未改）', async () => {
  const pages = [];
  load('MP-110', [], { Page: (o) => pages.push(o) });
  const cfg = pages[0];
  const inst = mkInst(cfg, { answers: { q1: 'A', q2: 'keep' }, current: 0 }, { questions: [{ id: 'q1', jump: [{ when: 'A', to: 2 }, { when: ['X', 'Y'], to: 'END' }] }, { id: 'q2', jump: [] }, { id: 'q3' }] });
  ok(inst.resolveNext(0) === 2, '单选命中 when=A 跳到索引 2');
  inst.data.answers = { q1: ['X', 'Y'], q2: 'keep' };
  ok(inst.resolveNext(0) === 3, '多选命中 when 数组 → END 即 questions.length');
  inst.data.answers = { q1: 'B' };
  ok(inst.resolveNext(0) === 1, '未命中走下一题');
  inst.data.answers = { q1: 'A', q2: 'keep' }; inst.data.current = 0;
  inst.next();
  ok(inst.data.current === 2 && inst.data.answers.q1 === 'A' && inst.data.answers.q2 === undefined, '跳过题的答案被清理，目标题答案保留');
});

await T('MP-111 跨平台适配层（未改；Node 无 wx/my 时落抖音分支）', async () => {
  const calls = [];
  const my = { getAuthCode: (o) => ({ scopes: o.scopes, code: 'AUTH' }), tradePay: (o) => { calls.push(o); return 'ALI_PAID'; } };
  const m1 = load('MP-111', ['uniLogin', 'uniPay'], { my });
  ok(m1.uniLogin().code === 'AUTH', '支付宝分支：my.getAuthCode');
  ok(m1.uniPay({ tradeNO: 'T1' }) === 'ALI_PAID' && calls[0].tradeNO === 'T1', '支付宝支付用 tradeNO');
  const wxCalls = [];
  const wx = { login: () => ({ code: 'WX' }), requestPayment: (o) => { wxCalls.push(o); return 'WX_PAID'; } };
  const m2 = load('MP-111', ['uniLogin', 'uniPay'], { wx });
  ok(m2.uniLogin().code === 'WX', '微信分支：wx.login');
  ok(m2.uniPay({ timeStamp: '1', nonceStr: 'n', package: 'p', signType: 'RSA', paySign: 's' }) === 'WX_PAID' && wxCalls[0].paySign === 's' && wxCalls[0].package === 'p', '微信支付透传五参给 wx.requestPayment');
  const tCalls = [];
  const tt = { login: () => ({ code: 'TT' }), pay: (o) => { tCalls.push(o); return 'TT_PAID'; } };
  const m3 = load('MP-111', ['uniLogin', 'uniPay'], { tt });
  ok(m3.uniLogin().code === 'TT' && m3.uniPay({ orderInfo: 'O1' }) === 'TT_PAID' && tCalls[0].orderInfo === 'O1', '抖音分支：tt.login / tt.pay(orderInfo)');
});

await T('MP-112 条件编译与三端订阅消息（未改；wx 属宿主全局）', async () => {
  const sub = [];
  const wx = { requestSubscribeMessage: (o) => sub.push(['wx', o.tmplIds]) };
  const my = { requestSubscribeMessage: (o) => sub.push(['my', o.entityIds]) };
  const tt = { requestSubscribeMessage: (o) => sub.push(['tt', o.tmplIds]) };
  const prev = process.env.TARO_ENV; process.env.TARO_ENV = 'weapp';
  load('MP-112', [], { wx, my, tt });
  ok(sub.length === 3 && sub[0][0] === 'wx' && sub[0][1][0] === 'tmpl-1', '三端各自的调用都送到对应宿主');
  ok(sub[1][0] === 'my' && sub[1][1][0] === 'alipay-tmpl-1', '支付宝入参是 entityIds');
  ok(sub[2][0] === 'tt' && sub[2][1][0] === 'tt-tmpl-1', '抖音入参 tmplIds');
  if (prev === undefined) delete process.env.TARO_ENV; else process.env.TARO_ENV = prev;
});

await T('MP-113 能力检测 polyfill（修前首行直接 typeof wx.getSystemSetting，无 wx 即抛 ReferenceError）', async () => {
  delete globalThis.wx;
  load('MP-113', [], {});
  ok(globalThis.wx && typeof globalThis.wx.setStorageSync === 'function' && typeof globalThis.wx.getStorageSync === 'function', '宿主无 wx：降级出内存版存储 API');
  globalThis.wx.setStorageSync('k1', { a: 1 });
  ok(globalThis.wx.getStorageSync('k1').a === 1, 'set/get 内存读写生效');
  globalThis.wx.removeStorageSync('k1');
  ok(globalThis.wx.getStorageSync('k1') === undefined, 'remove 清掉键');
  delete globalThis.wx;
  const realWx = { setStorageSync: () => {}, getStorageSync: () => {}, removeStorageSync: () => {} };
  load('MP-113', [], { wx: realWx });
  ok(typeof realWx.getSystemSetting === 'function' && realWx.getSystemSetting().bluetoothEnabled === false, '旧版 wx 补 getSystemSetting 同签名');
  ok(typeof realWx.setStorageSync === 'function' && realWx.getStorageSync.toString().includes('=>'), '已有存储能力不被内存版覆盖');
  delete globalThis.wx;
});

await T('MP-115 统一性能上报层（未改）', async () => {
  let obsCb = null; const observed = []; const reports = []; let selfCalled = 0;
  const wx = { getPerformance: () => ({ createObserver: (cb) => { obsCb = cb; return { observe: (o) => observed.push(o) }; } }) };
  const stubs = { wx, report: (t, p) => reports.push([t, p]), selfReportOnly: () => { selfCalled++; }, getPlatform: () => 'wechat', getCurrentPagePath: () => 'pages/index' };
  const m = load('MP-115', ['Perf'], stubs);
  m.Perf.init();
  ok(obsCb && observed.length === 1 && observed[0].entryTypes.join() === 'navigation,render,script', '创建 PerformanceObserver 并订阅三类 entry');
  obsCb({ getEntries: () => [{ name: 'firstRender', duration: 12.5 }] });
  ok(reports.length === 1 && reports[0][0] === 'perf' && reports[0][1].name === 'firstRender' && reports[0][1].duration === 12.5 && reports[0][1].platform === 'wechat' && reports[0][1].page === 'pages/index', '指标转换成统一 schema 上报');
  const m2 = load('MP-115', ['Perf'], { wx: {}, report: () => {}, selfReportOnly: () => { selfCalled++; }, getPlatform: () => 'x', getCurrentPagePath: () => '' });
  m2.Perf.init();
  ok(selfCalled === 1, '宿主无 getPerformance：走 selfReportOnly 降级');
});

await T('MP-117 小程序嵌入 App 与互跳（未改）', async () => {
  const calls = []; const toasts = [];
  const wxA = { ext: { callNative: (...a) => calls.push(a) }, navigateToMiniProgram: (o) => calls.push(['nav', o]), showToast: (o) => toasts.push(o.title) };
  const m1 = load('MP-117', ['onJumpToApp'], { wx: wxA });
  await m1.onJumpToApp('wxapp1', { id: 5 });
  ok(calls.length === 1 && calls[0][0] === 'openAppPage' && calls[0][1].route === 'detail' && calls[0][1].payload.id === 5, 'App 容器内：走宿主 bridge 回原生页');
  const calls2 = []; const toasts2 = [];
  const wxB = { navigateToMiniProgram: (o) => calls2.push(['nav', o]), showToast: (o) => toasts2.push(o.title) };
  const m2 = load('MP-117', ['onJumpToApp'], { wx: wxB });
  await m2.onJumpToApp('wxapp1', { id: 6 });
  const nav = calls2.find((x) => x[0] === 'nav')[1];
  ok(nav.appId === 'wxapp1' && nav.envVersion === 'release' && decodeURIComponent(nav.path).includes('"id":6'), '独立运行：navigateToMiniProgram 带参跳转');
  nav.fail();
  ok(toasts2[0] === '跳转失败', '跳转失败 toast 兜底');
});

await T('MP-120 BFF 聚合接口（修前顶层直接用未定义的 router，加载即崩）', async () => {
  const routes = []; const calls = [];
  const expressStub = { Router: () => ({ post: (path, mw, handler) => routes.push({ path, mw, handler }) }) };
  load('MP-120', [], {
    require: (n) => (n === 'express' ? expressStub : ext(n)),
    auth: 'AUTH_MW',
    userService: { summary: async (id) => { calls.push(['u', id]); return { id, nick: '13800001111', level: 5 }; } },
    cmsService: { banners: async (scene) => { calls.push(['b', scene]); return [{ id: 'b1' }]; } },
    feedService: { firstPage: async (id, opt) => { calls.push(['f', id, opt]); return { list: [{ id: 'a1' }], cursor: 'cur9' }; } },
    couponService: { usableCount: async (id) => { calls.push(['c', id]); return 2; } },
    mask: (s) => s.slice(0, 3) + '****' + s.slice(-4),
  });
  ok(routes.length === 1 && routes[0].path === '/api/mp/home/aggregate' && routes[0].mw === 'AUTH_MW', '注册聚合路由并挂统一鉴权中间件');
  let payload = null;
  await routes[0].handler({ auth: { userId: 'u1' }, query: { scene: '1089', cursor: 'cur0' } }, { json: (o) => { payload = o; } });
  ok(payload.code === 0 && payload.data.user.nick === '138****1111' && payload.data.user.level === 5, '用户摘要按 userId 取并脱敏');
  ok(payload.data.banner[0].id === 'b1' && payload.data.feed.list[0].id === 'a1' && payload.data.couponCount === 2 && payload.nextCursor === 'cur9', '聚合 banner / feed / couponCount 与游标');
  ok(calls.length === 4 && calls.some((x) => x[0] === 'b' && x[1] === '1089') && calls.some((x) => x[0] === 'f' && x[2].cursor === 'cur0'), '四个下游并行取数，带场景值与游标');
});

H.done(15);
process.exit(0);
})();
