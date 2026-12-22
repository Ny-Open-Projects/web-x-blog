// g167 行为断言 C 段：MP-156 ~ MP-175（15 张：5 张改动 MP-157、160、163、165、166 + 10 张未改的冒烟）
// 小程序卡用 Page / Component / wx 替身；websocket / storage / echarts 按需替身
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g167c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
function mkInst(cfg, data, extra = {}) {
  const sets = [];
  const inst = { data: JSON.parse(JSON.stringify(data || cfg.data || {})), sets, setData(p) { sets.push(p); for (const k in p) if (!/[.[]/.test(k)) this.data[k] = p[k]; } };
  for (const k of Object.keys(cfg)) if (k !== 'data') inst[k] = cfg[k];
  return Object.assign(inst, extra);
}

(async () => {
await T('MP-156 多门店上下文（未改；host 全局 wx / api / getApp / event 替身）', async () => {
  const storage = {}; const app = { globalData: {} }; const emitted = []; const cross = []; let nearestLoc = null; let splitCalls = 0; let crossResult = true;
  const wx = { getStorageSync: (k) => storage[k], setStorageSync: (k, v) => { storage[k] = v; }, getLocation: async () => ({ latitude: 22, longitude: 114 }) };
  const api = { nearestShop: async (loc) => { nearestLoc = loc; return { id: 's1' }; }, defaultShop: async () => ({ id: 's9' }) };
  const hasCrossShopCart = async (a, b) => { cross.push([a, b]); return crossResult; };
  const m = load('MP-156', ['tenantStore'], { wx, api, getApp: () => app, event: { emit: (n) => emitted.push(n) }, hasCrossShopCart });
  const ts = m.tenantStore;
  ts.confirmSplitCart = () => { splitCalls++; return 'SPLIT'; };
  await ts.init();
  ok(nearestLoc && nearestLoc.latitude === 22 && ts.shopId === 's1', '按定位算最近门店并切到该店');
  ok(storage.last_shop.id === 's1' && app.globalData.shopId === 's1', '门店上下文同时写 storage 与 globalData');
  const r = await ts.switchShop({ id: 's2' });
  ok(r === 'SPLIT' && splitCalls === 1 && ts.shopId === 's1' && cross[0][0] === 's1' && cross[0][1] === 's2', '跨店购物车存在：走拆分确认，不直接切店');
  crossResult = false;
  await ts.switchShop({ id: 's2' });
  ok(ts.shopId === 's2' && emitted[0] === 'shop-changed' && app.globalData.shopId === 's2', '无混店购物车：切店并广播事件');
  const wx2 = { getStorageSync: () => undefined, setStorageSync: () => {}, getLocation: async () => { throw new Error('deny'); } };
  const m2 = load('MP-156', ['tenantStore'], { wx: wx2, api: { nearestShop: async () => ({ id: 'x' }), defaultShop: async () => ({ id: 's9' }) }, getApp: () => app, event: { emit: () => {} }, hasCrossShopCart: async () => false });
  await m2.tenantStore.init();
  ok(m2.tenantStore.shopId === 's9', '未授权定位且无缓存：走 defaultShop 降级');
});

await T('MP-157 发布页压缩直传（修前 uploadFile 返回对象直接塞 fileIDs、tempFilePath 也取错）', async () => {
  const pages = []; const toasts = []; const redirects = []; const postArgs = []; const upOpts = []; let cleared = 0; let verdict = 'PASS';
  const wx = {
    compressImage: async (o) => ({ tempFilePath: `/tmp/c-${o.src}.jpg`, quality: o.quality }),
    cloud: { uploadFile: async (o) => { upOpts.push(o); return { fileID: `cloud://${o.filePath}` }; } },
    redirectTo: (o) => redirects.push(o.url), showToast: (o) => toasts.push(o.title),
  };
  const api = { createPost: async (p) => { postArgs.push(p); return { postId: 'p1', verdict }; } };
  load('MP-157', [], { Page: (o) => pages.push(o), wx, api });
  const inst = mkInst(pages[0], { text: 'hello', localPhotos: [{ src: 'a', hash: 'h1' }, { src: 'b', hash: 'h2' }] }, { draft: { clear: () => cleared++ } });
  await inst.publish();
  ok(upOpts.length === 2 && upOpts[0].cloudPath.startsWith('post/') && upOpts[0].cloudPath.endsWith('-h1.jpg') && upOpts[0].filePath === '/tmp/c-a.jpg', '每张图压缩后拿 tempFilePath 直传，cloudPath 带原图 hash');
  ok(postArgs.length === 1 && JSON.stringify(postArgs[0].fileIDs) === JSON.stringify(['cloud:///tmp/c-a.jpg', 'cloud:///tmp/c-b.jpg']), '提交的 fileIDs 是 fileID 字符串数组（修前是 {fileID} 对象）');
  ok(cleared === 1 && redirects[0] === '/pages/post/detail?id=p1', 'PASS 直接入流并清草稿');
  verdict = 'MANUAL'; cleared = 0; redirects.length = 0; toasts.length = 0;
  await inst.publish();
  ok(toasts[0] === '已提交，审核通过后展示' && redirects.length === 0 && cleared === 1, '非 PASS：提示审核中、不跳详情');
});

await T('MP-158 审批轨迹动作（未改；Component 宿主全局）', async () => {
  const comps = [];
  const auditArgs = []; let refreshed = 0;
  const api = { auditAct: async (a) => { auditArgs.push(['act', a]); return true; } };
  load('MP-158', [], { Component: (o) => comps.push(o), api });
  const cfg = comps[0];
  ok(Array.isArray(cfg.data.timeline) && cfg.data.timeline.length === 0, '初始 timeline 为空数组');
  const inst = mkInst(cfg, { instance: { id: 'i1' } }, {
    pickComment: async (type) => { auditArgs.push(['pick', type]); return { value: '同意' }; },
    refreshTimeline: () => refreshed++,
  });
  await cfg.methods.act.call(inst, { currentTarget: { dataset: { type: 'approve' } } });
  ok(auditArgs[0][0] === 'pick' && auditArgs[0][1] === 'approve' && auditArgs[1][1].instanceId === 'i1' && auditArgs[1][1].type === 'approve' && auditArgs[1][1].comment === '同意', '先弹意见（驳回必填）再带 instanceId 提交审批');
  ok(refreshed === 1, '审批通过后重拉轨迹');
});

await T('MP-159 预约时段库存与取消窗口（未改）', async () => {
  const pages = []; const toasts = []; const subs = []; let resolveBook; let bookCalls = 0;
  const api = {
    getSlots: async (q) => { slotsQ = q; return [{ id: 's1', capacity: 5, booked: 5 }, { id: 's2', capacity: 5, booked: 2 }]; },
    book: (o) => { bookCalls++; bookArgs = o; return new Promise((res) => { resolveBook = res; }); },
  };
  let slotsQ = null; let bookArgs = null;
  const wx = { requestSubscribeMessage: async (o) => { subs.push(o); return {}; }, showToast: (o) => toasts.push(o.title) };
  load('MP-159', [], { Page: (o) => pages.push(o), wx, api, REMIND_TMPL: 'tmpl-1' });
  const cfg = pages[0];
  const inst = mkInst(cfg, {}, { serviceId: 'svc1' });
  await inst.pickDate('2025-05-01');
  ok(slotsQ.date === '2025-05-01' && slotsQ.serviceId === 'svc1' && inst.data.date === '2025-05-01', '按日期 + 服务取时段');
  ok(inst.data.slots[0].full === true && inst.data.slots[0].left === 0 && inst.data.slots[1].full === false && inst.data.slots[1].left === 3, '余量 = capacity - booked，满员标记 full');
  const p1 = inst.book({ id: 's1' });
  ok(inst.booking === true && bookArgs.slotId === 's1' && bookArgs.serviceId === 'svc1', '预约发起：带时段与服务 id，加并发锁');
  inst.book({ id: 's1' });
  ok(bookCalls === 1, '连点只发一次预约');
  resolveBook({ ok: 1 }); await p1;
  ok(subs.length === 1 && subs[0].tmplIds[0] === 'tmpl-1' && toasts[0] === '预约成功' && inst.booking === false, '成功后引导订阅提醒、提示并释放锁');
  ok(inst.canCancel({ startTime: Date.now() + 120000, cancelDeadlineMs: 60000 }) === true, '距开始 2 分钟 > 提前 1 分钟截止：可取消');
  ok(inst.canCancel({ startTime: Date.now() + 30000, cancelDeadlineMs: 60000 }) === false, '距开始 30 秒内：超过取消窗口');
});

await T('MP-160 直播弹幕与点赞上屏（修前 danmuBuf 未初始化 onDanmu 直接 TypeError，且 length>=20 分支使刷新失效）', async () => {
  const pages = []; const ivs = []; const t = H.fakeTimers();
  load('MP-160', [], { Page: (o) => pages.push(o), setTimeout: t.set, setInterval: (fn, ms) => { ivs.push([fn, ms]); return 99; }, clearInterval: () => {} });
  const cfg = pages[0];
  ok(typeof cfg.onLoad === 'function', '有 onLoad 初始化缓冲与计数（修前缺失 → onDanmu 首行就崩）');
  const inst = mkInst(cfg, {});
  inst.onLoad();
  ok(Array.isArray(inst.danmuBuf) && inst.likeCount === 0, 'onLoad 初始化 danmuBuf 与 likeCount');
  inst.onDanmu({ id: 1 }); inst.onDanmu({ id: 2 }); inst.onDanmu({ id: 3 });
  ok(inst.sets.length === 0, '100ms 内不立即 setData');
  await t.tick(100);
  ok(inst.sets.length === 1 && inst.data.danmus.length === 3 && inst.data.danmus[2].id === 3, '100ms 批量 flush 一次上屏 3 条');
  ok(inst.danmuFlushScheduled === false && inst.danmuBuf.length === 0, 'flush 后缓冲清空、标志复位');
  const before = inst.sets.length;
  for (let i = 0; i < 40; i++) inst.onDanmu({ id: 100 + i });
  await t.tick(100);
  ok(inst.sets.length === before + 1 && inst.data.danmus.length === 30 && inst.data.danmus[0].id === 110, '高频弹幕合并成一次 setData，只保留最近 30 条');
  for (let i = 0; i < 15000; i++) inst.onLike();
  ok(ivs.length === 1 && ivs[0][1] === 3000 && inst.sets.length === before + 1, '点赞只在内存累加，3s 定时器只建一个');
  ivs[0][0]();
  ok(inst.data.likeText === '1.5万人点赞', '3s 刷一次聚合后的点赞数文案');
});

await T('MP-161 跨境支付多币种展示（未改）', async () => {
  const pages = []; const pays = [];
  const api = {
    getSettlePrice: async () => ({ settleCurrency: 'USD', amount: 29.9, taxEstimate: 2.1 }),
    getFxRate: async () => ({ mid: 7.1, at: '12:00' }),
    createCrossPayOrder: async () => ({ channel: 'wechat', payParams: { timeStamp: '1', paySign: 'S' } }),
  };
  const wx = { requestPayment: (p) => { pays.push(p); return 'PAID'; } };
  load('MP-161', [], { Page: (o) => pages.push(o), wx, api });
  const inst = mkInst(pages[0], {}, { skuId: 'sku1' });
  await inst.onLoad();
  ok(inst.data.settle.settleCurrency === 'USD' && inst.data.settle.amount === 29.9, '展示服务端结算价（不前端算价）');
  ok(inst.data.display === '≈ ¥212.29' && inst.data.fxTip.includes('7.1') && inst.data.fxTip.includes('更新于 12:00'), '按参考汇率折算展示并标注仅供参考');
  const r = await inst.pay();
  ok(r === 'PAID' && pays[0].timeStamp === '1' && pays[0].paySign === 'S', '服务端路由到微信渠道：透传 payParams');
});

await T('MP-162 物流跟踪地图时间轴（未改）', async () => {
  const pages = []; const thinCalls = []; const subs = []; const polls = []; let cleared = 0;
  const points = Array.from({ length: 150 }, (_, i) => [22 + i / 1000, 114]);
  const api = { trace: async (id) => ({ trackPoints: points, lat: 22.5, lng: 114.1, lastTrace: '已揽收', nodes: [{ t: '10:00' }], status: 'DELIVERING' }) };
  const wx = { requestSubscribeMessage: (o) => subs.push(o) };
  load('MP-162', [], { Page: (o) => pages.push(o), wx, api, PICK_TMPLS: ['tmpl-a'], thinOut: (pts, n) => { thinCalls.push([pts.length, n]); return pts.slice(0, 5); }, clearInterval: (id) => { if (id === 5) cleared++; } });
  const cfg = pages[0];
  const inst = mkInst(cfg, { markers: [], polyline: [], trace: [] }, { startPoll: (ms) => polls.push(ms) });
  inst.onLoad({ id: 'o1' }); await flush(10);
  ok(thinCalls.length === 1 && thinCalls[0][1] === 100 && inst.data.polyline[0].points.length === 5, '轨迹点抽稀到 100 个以内');
  ok(inst.data.markers[0].latitude === 22.5 && inst.data.markers[0].callout.content === '已揽收' && inst.data.trace.length === 1 && inst.data.isDelivering === true, '地图 marker / 折线 / 时间轴 / 配送态写入 data');
  ok(subs.length === 1 && subs[0].tmplIds[0] === 'tmpl-a', '首屏加载引导订阅状态变更');
  inst.onShow(); ok(polls[0] === 30000, '配送中：30s 轮询');
  inst.data.isDelivering = false; inst.onShow();
  ok(polls[1] === 300000, '已签收：5 分钟低频轮询');
  inst.pollTimer = 5; inst.onHide(); ok(cleared === 1, 'onHide 清掉轮询定时器');
});

await T('MP-163 IM 客户端 seq 去重与乱序保留（修前按 lastSeq 丢弃乱序、pending 未初始化、无 backoff）', async () => {
  const pages = []; const sent = []; const socks = []; const ios = {}; const timeouts = []; const pulled = [];
  let idSeq = 0;
  const ws = { onMessage: (fn) => { ios.msg = fn; }, onClose: (fn) => { ios.close = fn; }, onOpen: (fn) => { ios.open = fn; }, send: (m) => sent.push(m) };
  const wx = { connectSocket: (o) => { socks.push(o); return ws; } };
  load('MP-163', [], { Page: (o) => pages.push(o), wx, token: 'T1', genId: () => 'c' + (++idSeq), setTimeout: (fn, ms) => { timeouts.push([fn, ms]); return timeouts.length; } });
  const cfg = pages[0];
  const inst = mkInst(cfg, { messages: [] }, { pullMissed: (seq) => pulled.push(seq), dedupSort: (arr) => arr.slice().sort((a, b) => a.seq - b.seq) });
  inst.connect();
  ok(socks[0].url.includes('token=T1') && typeof ios.msg === 'function' && typeof ios.open === 'function' && typeof ios.close === 'function', '连接时注册 onMessage / onOpen / onClose');
  ios.msg({ data: JSON.stringify({ seq: 5, text: 'e' }) });
  ios.msg({ data: JSON.stringify({ seq: 3, text: 'c' }) });
  ios.msg({ data: JSON.stringify({ seq: 5, text: 'e' }) });
  ios.msg({ data: JSON.stringify({ seq: 4, text: 'd' }) });
  ok(inst.data.messages.length === 3 && inst.data.messages.map((m) => m.seq).join() === '3,4,5', '按 seq 去重且保留乱序到达的消息，最终按 seq 排序');
  ok(inst.lastSeq === 5, 'lastSeq 取已收到的最大 seq（修前被 3/4 覆盖成较小值）');
  inst.send('hello');
  ok(inst.pending instanceof Map && inst.pending.get('c1') === 'hello' && sent[0].type === 'msg' && sent[0].id === 'c1' && sent[0].text === 'hello', '发送前先记 pending 待 ack，再发协议包');
  ios.close();
  ok(timeouts.length === 1 && timeouts[0][1] === 2000, '断线按指数退避重连（第 1 次 2s）');
  ios.open();
  ok(inst.retry === 0 && pulled[0] === 5, '重连成功 retry 复位，并按 lastSeq 补拉缺消息');
  inst.transfer();
  ok(sent[1].type === 'transfer' && sent[1].skill === 'after-sale', '转人工发协议包');
});

await T('MP-164 数据看板懒加载图表（未改）', async () => {
  const pages = []; let initOpts = null; let opt = null; let refreshes = 0;
  const chart = { init: (cb) => { cb('CANVAS', 300, 200, 2); }, refresh: () => { refreshes++; } };
  const echarts = { init: (canvas, theme, o) => { initOpts = [canvas, theme, o]; return { setOption: (x) => { opt = x; } }; } };
  const api = { dashboardTrend: async () => ({ series: [1, 2], xLabels: ['a', 'b'] }) };
  load('MP-164', [], { Page: (o) => pages.push(o), api, echarts });
  const cfg = pages[0];
  const inst = mkInst(cfg, {}, { range: '7d', selectComponent: () => chart });
  inst.onReady();
  ok(inst.chart === chart && cfg.data.ec.lazyLoad === true, 'onReady 拿组件实例，初始 lazyLoad');
  await inst.onTabShow();
  ok(initOpts && initOpts[0] === 'CANVAS' && initOpts[2].width === 300 && initOpts[2].devicePixelRatio === 2, '首次切入 tab 才初始化图表（dpr 透传）');
  ok(opt.series[0].type === 'line' && JSON.stringify(opt.series[0].data) === '[1,2]' && opt.xAxis.data.join() === 'a,b' && opt.dataZoom[0].type === 'inside', '折线图 option：x 轴类目、inside 手势缩放');
  await inst.onTabShow();
  ok(refreshes === 1, '再次切入只 refresh 不重建');
});

await T('MP-165 七日签到渲染（修前连续 0 天时 0%7||7 把今天高亮到第 7 天）', async () => {
  const pages = []; let panel = null; let signRes = { continuous: 5, reward: { type: 'gift' } }; const anims = [];
  const api = { signPanel: async () => panel, sign: async () => signRes };
  load('MP-165', [], { Page: (o) => pages.push(o), api });
  const cfg = pages[0];
  const rewards = [{ day: 3, type: 'coupon', value: 10 }, { day: 7, type: 'gift' }];
  panel = { days: [1, 2, 3, 4, 5, 6, 7], rewards, continuous: 0, todaySigned: false };
  const inst = mkInst(cfg, {}, { playRewardAnim: (r) => anims.push(r) });
  await inst.onLoad();
  const cells0 = inst.data.cells;
  ok(cells0.length === 7 && cells0[0].isToday === true && cells0[6].isToday === false, '从未签过：今天应是第 1 天（修前高亮第 7 天）');
  ok(cells0.every((c) => c.signed === false), '从未签过：没有已签格');
  panel = { days: [1, 2, 3, 4, 5, 6, 7], rewards, continuous: 3, todaySigned: false };
  await inst.onLoad();
  const cells3 = inst.data.cells;
  ok(cells3[2].isToday === true && cells3[2].day === 3 && cells3[0].signed === true && cells3[1].signed === true && cells3[2].signed === false, '连签昨天为第 2 天：今天高亮第 3 天，已签 1/2');
  ok(cells3[2].reward && cells3[2].reward.type === 'coupon' && cells3[6].reward.type === 'gift' && cells3[0].reward === undefined, '奖励按后端 day→奖励映射挂到格子');
  panel = { days: [1, 2, 3, 4, 5, 6, 7], rewards, continuous: 4, todaySigned: true };
  await inst.onLoad();
  const cellsT = inst.data.cells;
  ok(cellsT.every((c) => c.isToday === false) && cellsT[3].signed === true && cellsT[4].signed === false, '今日已签：不高亮今天，已签格到第 4 天');
  panel = { days: [1, 2, 3, 4, 5, 6, 7], rewards, continuous: 7, todaySigned: false };
  await inst.onLoad();
  ok(inst.data.cells[6].isToday === true && inst.data.cells[6].signed === false && inst.data.cells[5].signed === true, '满 7 天未签今天：已签 1~6，今天高亮第 7 天');
  await inst.onSign();
  ok(inst.data.continuous === 5 && inst.data.todaySigned === true && anims[0].type === 'gift', '签到以服务端返回为准并播放奖励动效');
});

await T('MP-166 转盘抽奖角度（修前把含扇区偏移的 target 存进 baseTurn，下一轮起落点错位）', async () => {
  const pages = []; const t = H.fakeTimers(); let prizeIndex = 5; let misses = 0; const wins = [];
  const api = { draw: async () => ({ prizeIndex, prizeName: prizeIndex === 5 ? '谢谢参与' : '5元券' }) };
  load('MP-166', [], { Page: (o) => pages.push(o), api, setTimeout: t.set });
  const cfg = pages[0];
  const inst = mkInst(cfg, {}, { showMiss: () => misses++, showWin: (r) => wins.push(r) });
  const angleOf = (s) => Number(/rotate\(([-\d.]+)deg\)/.exec(s.rot)[1]);
  await inst.draw();
  const a1 = angleOf(inst.sets[0]);
  ok(a1 === 1440 + 112.5 && inst.sets[0].transition.includes('4s'), '第 1 次：4 圈 + 谢谢参与扇区（第 6 扇区中心 112.5°）');
  await t.tick(4100);
  ok(misses === 1 && inst.spinning === false, '动画结束弹未中奖并解锁');
  prizeIndex = 1;
  await inst.draw();
  const a2 = angleOf(inst.sets[1]);
  ok(a2 === 2880 + 292.5, '第 2 次应落在第 2 扇区中心（累计 8 圈 + 292.5°），修前是 target+旧 baseTurn 的 3330° 错位');
  ok(a2 % 360 === 292.5 && a2 > a1, '落点取模等于扇区中心且角度递增（逆时针扇区编号）');
  await t.tick(4100);
  ok(wins.length === 1 && wins[0].prizeIndex === 1, '中奖弹窗带结果');
  prizeIndex = 5;
  await inst.draw();
  const a3 = angleOf(inst.sets[2]);
  ok(a3 === 4320 + 112.5 && a3 % 360 === 112.5 && a3 > a2, '第 3 次换回谢谢参与：仍准确落在 112.5°');
});

await T('MP-168 SWR 缓存与离线兜底页（未改）', async () => {
  const pages = []; const store = {};
  const wx = { getStorageSync: (k) => store[k], setStorageSync: (k, v) => { store[k] = v; } };
  let netFail = false; const api = { homeAggregate: async () => { if (netFail) throw new Error('offline'); return { banners: [1], list: [{ id: 'a1' }] }; } };
  const m = load('MP-168', ['swr'], { Page: (o) => pages.push(o), wx, api });
  const okFresh = await m.swr('home', async () => ({ v: 1 }));
  ok(okFresh.data.v === 1 && okFresh.stale === false && store['swr:home'].data.v === 1 && typeof store['swr:home'].t === 'number', 'fetcher 成功：写缓存并返回 stale=false');
  const okStale = await m.swr('home', async () => { throw new Error('net'); });
  ok(okStale.data.v === 1 && okStale.stale === true, 'fetcher 失败但缓存未过期：返回旧数据 stale=true');
  store['swr:home'].t = Date.now() - 5000;
  let msg = ''; try { await m.swr('home', async () => { throw new Error('net'); }, { maxAge: 1000 }); } catch (e) { msg = e.message; }
  ok(msg === 'net', '缓存超 maxAge：抛出错误交给页面错误态');
  const inst = mkInst(pages[0], {});
  await inst.load();
  ok(inst.data.list[0].id === 'a1' && inst.data.showStaleBar === false, '页面加载成功：展开数据并关闭过期条');
  delete store['swr:home']; netFail = true;
  await inst.load();
  ok(inst.data.errorPage && inst.data.errorPage.code === 'NETWORK' && typeof inst.data.errorPage.retry === 'function', '断网且无缓存：进错误页并给重试入口');
  netFail = false;
  await inst.data.errorPage.retry();
  ok(inst.data.list[0].id === 'a1' && inst.data.showStaleBar === false, '重试成功后恢复内容');
});

await T('MP-171 灰度实验 SDK 对接（未改；wx 属宿主全局）', async () => {
  const store = { exp: { old: { bucket: 'A', params: { x: 1 } } } };
  let cfgArgs = null; let failCfg = false;
  const wx = { getStorageSync: (k) => store[k], setStorageSync: (k, v) => { store[k] = v; } };
  const api = { expConfig: async (a) => { cfgArgs = a; if (failCfg) throw new Error('net'); return { groups: { exp_2024_cart: { bucket: 'B', params: { color: 'red' } } } }; } };
  const m = load('MP-171', ['exp'], { wx, api, getApp: () => ({ version: '3.0.0' }), getDeviceId: () => 'dev-1' });
  const exp = m.exp;
  ok(exp.cache.old && exp.cache.old.bucket === 'A', '模块加载时从 storage 恢复旧分组');
  exp.get = exp.get;
  await exp.init('u1');
  ok(cfgArgs.key === 'u1' && cfgArgs.v === '3.0.0' && exp.cache.exp_2024_cart.bucket === 'B' && store.exp.exp_2024_cart.params.color === 'red', '按 uid + 版本拉配置并写缓存');
  ok(exp.get('exp_2024_cart', { color: 'blue' }).color === 'red' && exp.get('exp_2024_cart', {}).bucket === 'B', '命中实验：bucket + 参数');
  ok(exp.get('none', { color: 'blue' }).bucket === 'control' && exp.get('none', { color: 'blue' }).color === 'blue', '未命中：control 组 + 默认值');
  ok(exp.killSwitch('none') === true && exp.killSwitch('exp_2024_cart') === false, 'killSwitch 以是否落 control 组判定');
  await exp.init(null);
  ok(cfgArgs.key === 'dev-1', '未登录用设备 id 分桶');
  failCfg = true;
  await exp.init('u2');
  ok(exp.cache.exp_2024_cart.bucket === 'B', '配置接口失败：沿用旧分组不抛错');
});

await T('MP-174 Taro 渐进迁移配置（未改；module.exports 与 export default 混写，按实际导出核对）', async () => {
  const m = load('MP-174', [], {});
  ok(m.compiler === 'webpack5', 'Taro 编译配置 compiler=webpack5');
  ok(Array.isArray(m.copy.patterns) && m.copy.patterns[0].from === 'src/native/' && m.copy.patterns[0].to === 'dist/native/', '原生目录 copy 直通 dist');
});

await T('MP-175 插件化业务架构（未改；require 外部插件与宿主上下文用替身）', async () => {
  const inits = []; const ctx = { request: { get: () => 'REQ' }, service: { get: () => () => 'SVC' }, registerService: (k, f) => inits.push(['reg', k]), event: { on: (n, fn) => inits.push(['on', n, fn]) } };
  const plugins = [{ name: 'points', init: (c) => { c.registerService('points.query', () => c.request.get('/api/points')); c.event.on('order:paid', () => c.service.get('points.query')()); return c; } }];
  const m = load('MP-175', [], { require: (n) => (n === './plugins/index' ? plugins : ext(n)), appContext: ctx });
  ok(m.default && m.default.name === 'points' && m.default.components['p-points-card'] === 'index', '插件协议：页面 / 组件 / 路由声明');
  ok(inits.some((x) => x[0] === 'reg' && x[1] === 'points.query') && inits.some((x) => x[0] === 'on' && x[1] === 'order:paid'), '宿主注入 ctx：插件注册服务并订阅主业务事件');
});

H.done(15);
process.exit(0);
})();
