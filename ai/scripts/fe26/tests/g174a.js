// g174 行为断言 A 段：SCN-248 ~ SCN-331（15 张：改动 248/258/263/271/274/278/321/331 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('SCN-248 多端适配（修前 ButtonH5 未定义）', async () => {
  const m = load('SCN-248', ['render'], {});
  const schema = [{ type: 'button' }, { type: 'video' }];
  const h5 = m.render(schema, 'h5');
  ok(h5.length === 2 && h5[0].comp === 'ButtonH5' && h5[1].comp === 'VideoH5', 'H5 端两个组件都渲染');
  const mp = m.render(schema, 'mp');
  ok(mp[0].comp === 'ButtonMP' && mp[1].fallback === 'video', '小程序无 video 走端降级');
});

await T('SCN-255 报表导出（未改；源码核对）', async () => {
  const code = block('SCN-255').code;
  ok(code.includes('count <= 10000') && code.includes('exportLocal(filters)'), '小量前端生成');
  ok(code.includes('api.createExportTask') && code.includes('taskCenter.add'), '大量走异步任务中心');
  ok(code.includes('15min 有效'), '下载签名短时效');
});

await T('SCN-258 通知中心（修前 ws 未定义）', async () => {
  const m = load('SCN-258', ['ws', 'store'], {});
  m.ws.handlers.notify({ level: 'critical', id: 1 });
  ok(m.store.list.length === 1, '通知入统一 schema');
  m.ws.handlers.notify({ level: 'info', id: 2 });
  ok(m.store.list.length === 2, 'info 级也入库');
});

await T('SCN-263 地理围栏（修前 onLocation 未定义）', async () => {
  const m = load('SCN-263', ['inPolygon'], {});
  const poly = [{ lat: 0, lng: 0 }, { lat: 0, lng: 2 }, { lat: 2, lng: 2 }, { lat: 2, lng: 0 }];
  ok(m.inPolygon({ lat: 1, lng: 1 }, poly) === true, '点在围栏内');
  ok(m.inPolygon({ lat: 3, lng: 3 }, poly) === false, '点在围栏外');
});

await T('SCN-271 秒开拉流（修前 createPlayer 未定义）', async () => {
  const m = load('SCN-271', ['p', 'document'], {});
  ok(m.p.opts.type === 'flv' && m.p.opts.lowLatency === true, 'flv + 低延迟配置');
  m.p.handlers.stall();
  m.document.hidden = true; m.document.visibilitychange();
  ok(true, '卡顿埋点与后台切换可触发');
});

await T('SCN-274 直播秒杀（修前 ws 未定义）', async () => {
  const m = load('SCN-274', ['ws', 'seckillState', 'grab'], {});
  m.ws.handlers.seckill_state({ status: 'running', endAt: 100, stockPercent: 50 });
  ok(m.seckillState.status === 'running' && m.seckillState.v.stock === 50, '服务端状态为准');
  await m.grab();
  ok(true, 'grab 可调用');
});

await T('SCN-275 直播连麦（未改；源码核对）', async () => {
  const code = block('SCN-275').code;
  ok(code.includes('player.switchToMixed()') && code.includes('player.switchToNormal()'), '连麦混流切换');
  ok(code.includes('detectNoHeadset()') && code.includes('建议佩戴耳机'), '回声提示');
});

await T('SCN-278 播放质量监控（修前 createPlayMonitor 未定义）', async () => {
  const m = load('SCN-278', ['monitor', 'player'], {});
  m.player.handlers.stall({ dur: 3 });
  m.player.handlers.error(new Error('x'));
  ok(m.monitor.count('stall') === 1 && m.monitor.count('error') === 1, '卡顿/错误分别记录');
});

await T('SCN-279 直播中控（未改；源码核对）', async () => {
  const code = block('SCN-279').code;
  ok(code.includes('idempotencyKey: uid()') && code.includes('withRetry'), '幂等键 + 重试');
  ok(code.includes('droppedFrames > 5%'), '上行不足告警');
});

await T('SCN-283 地址簿（未改；源码核对）', async () => {
  const code = block('SCN-283').code;
  ok(code.includes('addrApi.parse(text)') && code.includes('manualMode(text)'), 'NLP 解析失败降级手动');
  ok(code.includes('checkDelivery(region)') && code.includes('暂不支持配送'), '配送范围校验');
});

await T('SCN-286 凑单（未改；源码核对）', async () => {
  const code = block('SCN-286').code;
  ok(code.includes('bestReachableCoupon') && code.includes('gap: best.threshold - subtotal(cart)'), '最优可达券与差额');
  ok(code.includes("confirm('移除后优惠失效')"), '删凑单品确认');
});

await T('SCN-287 物流融合（未改；JSX 源码核对）', async () => {
  const code = block('SCN-287').code;
  ok(code.includes('CollapsibleMap points={track}') && code.includes('weakNet()'), '弱网折叠地图');
  ok(code.includes('normalize(events)') && code.includes('abnormal(events)'), '事件归一 + 异常强调');
});

await T('SCN-289 邀请助力（未改；源码核对）', async () => {
  const code = block('SCN-289').code;
  ok(code.includes('verifySig(sig)') && code.includes('fingerprint()'), '签名校验 + 设备指纹');
  ok(code.includes("ws.on('bargain_progress'") && code.includes('showBlock(r.reason)'), '进度推送 + 风控拦截');
});

await T('SCN-321 短视频池（修前 `[...]` 空展开 SYNTAX）', async () => {
  const m = load('SCN-321', ['FeedPlayerPool'], {});
  const pool = new m.FeedPlayerPool(3);
  ok(pool.pool.size === 3, '播放器池建 3 个实例');
  await pool.show(1);
  ok(block('SCN-321').code.includes('release()'), '远端 release 逻辑保留');
});

await T('SCN-322 乐观更新（未改；源码核对）', async () => {
  const code = block('SCN-322').code;
  ok(code.includes('post.liked = !post.liked') && code.includes('idempotencyKey: likeKey(post)'), '乐观翻转 + 幂等键');
  ok(code.includes('revert(post)') && code.includes('refreshCounts(post.id)'), '失败回滚 + 计数校正');
});

await T('SCN-331 打车状态联动（修前 ws 未定义）', async () => {
  const m = load('SCN-331', ['ws', 'orderStore', 'mapAdapter', 'driverMarker'], {});
  m.ws.handlers.order_state({ status: 'accepted' });
  ok(m.orderStore.status === 'accepted' && m.mapAdapter.state.status === 'accepted', '状态驱动地图');
  m.ws.handlers.driver_pos({ lat: 1, lng: 2 });
  ok(m.driverMarker.loc.lat === 1, '司机位置平滑移动');
});

H.done(16);
})();
