// g173 行为断言 A 段：SCN-112 ~ SCN-214（15 张：改动 1091/120/207/210/211 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('SCN-1091 万级点位聚合（修前 ??= 非法赋值目标）', async () => {
  const m = load('SCN-1091', ['aggregatePoints'], {});
  const pts = [
    { lng: 1, lat: 1 }, { lng: 1.1, lat: 1.1 },   // 同格
    { lng: 100, lat: 100 },                         // 另一格
  ];
  const out = m.aggregatePoints(pts, 8);
  ok(out.length === 2, '按网格聚成 2 组');
  const cluster = out.find((x) => x.type === 'cluster');
  ok(cluster && cluster.count === 2 && cluster.center.lng > 1, '同格聚成 cluster 并算中心');
  ok(out.some((x) => x.type === 'point'), '单点直接 point');
});

await T('SCN-112 上传器 API 决策（未改；源码核对）', async () => {
  const code = block('SCN-112').code;
  ok(code.includes('defaultFileList?') && code.includes('fileList?'), '受控/非受控双模式');
  ok(code.includes('renderItem?') && code.includes('而不是无限加 props'), '插槽吸收差异');
});

await T('SCN-117 无障碍 P0（未改；源码核对）', async () => {
  const code = block('SCN-117').code;
  ok(code.includes('querySelector(\'button\')?.focus()'), '打开时焦点进入弹窗');
  ok(code.includes('trapFocus(e, ref.current)') && code.includes("e.key === 'Escape'"), 'Tab 循环 + Esc 关闭');
  ok(code.includes('removeEventListener'), '清理监听');
});

await T('SCN-120 四态组件（修前 JSX 顶层 return）', async () => {
  const m = load('SCN-120', ['StatePage', 'OrderList'], {
    require: (n) => (n === 'react/jsx-runtime' ? undefined : ext(n)),
  });
  ok(typeof m.StatePage === 'function' && typeof m.OrderList === 'function', '顶层 return 已包进 OrderList 组件');
  const cfg = block('SCN-120').code;
  ok(cfg.includes('STATE_CONFIG') && cfg.includes('forbidden:'), '四态配置齐全');
});

await T('SCN-121 离线包命中排查（未改；源码核对）', async () => {
  const code = block('SCN-121').code;
  ok(code.includes('e.transferSize === 0 && e.decodedBodySize > 0'), '用 transferSize 判定命中');
  ok(code.includes('hitRate') && code.includes('type: \'offline-package\''), '上报命中率');
});

await T('SCN-123 唤起 App（未改；源码核对）', async () => {
  const code = block('SCN-123').code;
  ok(code.includes('supportsUniversalLink()') && code.includes('location.href'), 'Universal Link 直接导航');
  ok(code.includes('visibilitychange') || code.includes('visibilit'), '超时兜底用 visibilitychange 判定');
  ok(code.includes('STORE'), '未安装跳商店');
});

await T('SCN-125 低延迟直播（未改；源码核对）', async () => {
  const code = block('SCN-125').code;
  ok(code.includes("window.mpegts?.isSupported()") && code.includes("type: 'flv'"), '优先 flv');
  ok(code.includes('liveBufferLatencyChasing: true') && code.includes('enableStashBuffer: false'), '追帧 + 关内部缓冲');
  ok(code.includes('HLS') || code.includes('hls'), '不支持 MSE 降级 HLS');
});

await T('SCN-130 四级联动（未改）', async () => {
  let calls = 0;
  const m = load('SCN-130', ['loadRegion'], {
    fetch: async (u) => { calls++; return { ok: true, json: async () => [{ code: '1' }] }; },
  });
  const [a, b] = await Promise.all([m.loadRegion('0'), m.loadRegion('0')]);
  ok(calls === 1 && a === b, '按父级 code 缓存 Promise，并发复用同一请求');
  const c = await m.loadRegion('1');
  ok(calls === 2, '不同父级重新请求');
});

await T('SCN-203 秒杀全链路（未改；源码核对）', async () => {
  const code = block('SCN-203').code;
  ok(code.includes("state !== 'ready'") && code.includes("setState('processing')"), '三态守卫 + 防重复');
  ok(code.includes("r.status === 'queue'") && code.includes('pollResult'), '排队轮询');
  ok(code.includes('timeout: 3000'), '请求超时');
});

await T('SCN-205 结算库存（未改；源码核对）', async () => {
  const code = block('SCN-205').code;
  ok(code.includes('cartApi.refresh') && code.includes('fresh.find'), '结算前全量刷新库存');
  ok(code.includes('markUnavailable(invalid)') && code.includes('showAlternatives'), '置灰 + 替代推荐');
  ok(code.includes('所购商品均已售罄'), '全售罄提示');
});

await T('SCN-207 楼层拼装（修前 BannerF 未定义）', async () => {
  const m = load('SCN-207', ['renderFloors'], { Suspense: ({ children }) => children, require: (n) => ext(n) });
  const out = m.renderFloors([
    { id: 1, type: 'banner', priority: 2 },
    { id: 2, type: 'unknown', priority: 1 },
    { id: 3, type: 'goods', priority: 1 },
  ]);
  ok(out.filter(Boolean).length === 2 && out.includes(null), '未知类型跳过返回 null');
  const nodes = out.filter(Boolean);
  ok(nodes[0].key === 3 && nodes[1].key === 1, '按 priority 排序');
});

await T('SCN-210 预加载矩阵（修前 LRU 未定义）', async () => {
  const m = load('SCN-210', ['prefetch', 'openDetail', 'cache'], {});
  await m.prefetch('p1', ['p0', 'p1']);
  ok(m.cache.has('p1'), '预载进 LRU');
  const r = await m.openDetail('p1');
  ok(r.id === 'p1' && r.prefetch === true, '命中缓存秒开（带 prefetch 标记）');
});

await T('SCN-211 埋点采样（修前 createTracker 未定义）', async () => {
  const m = load('SCN-211', ['track', 'tracker'], {
    window: { addEventListener: () => {} },
    navigator: { sendBeacon: () => {} },
    Math: Math,
  });
  ok(m.tracker.queueCap === 500 && m.tracker.sample.p0 === 1, '采样配置');
  const before = m.tracker.queue.length;
  m.track({ type: 'click', ts: 1 }); // p0 必采样
  ok(m.tracker.queue.length === before + 1, 'p0 事件必进队列');
});

await T('SCN-213 IM 可靠投递（未改；源码核对）', async () => {
  const code = block('SCN-213').code;
  ok(code.includes('clientMsgId = uid()') && code.includes("status: 'sending'"), '幂等键 + 乐观上屏');
  ok(code.includes('retries: 3, ackTimeout: 8000'), '重试与 ack 超时');
  ok(code.includes("status: 'failed'"), '失败手动重发入口');
});

await T('SCN-214 IM 顺序保证（未改；源码核对）', async () => {
  const code = block('SCN-214').code;
  ok(code.includes('msg.seq <= lastSeq') && code.includes('dedupe(msg)'), '旧消息/重复去重');
  ok(code.includes('buffered.set(msg.seq, msg)') && code.includes('pullSince(lastSeq)'), '缺口缓冲 + 拉取补齐');
  ok(code.includes('fullSync(lastSeq)'), '1s 仍缺全量同步兜底');
});

H.done(15);
})();
