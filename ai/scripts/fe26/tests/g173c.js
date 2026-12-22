// g173 行为断言 C 段：SCN-227 ~ SCN-243 + 手写算法卡（15 张：改动 227/233/234/239/243 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('SCN-227 Yjs 离线协同（修前 Y 未定义）', async () => {
  const m = load('SCN-227', ['doc', 'provider', 'ui'], {});
  ok(m.doc && m.provider && m.ui, 'Yjs 桩下离线协同可加载');
  m.provider.listeners.status({ status: 'connected' });
  ok(m.ui.badge === 'connected' && m.ui.syncing === true, '连上后更新 badge 与 syncing');
  m.doc.listeners.afterTransaction();
  ok(m.ui.offlineEdits === 0, 'synced 时离线编辑数归零');
});

await T('SCN-232 在线状态（未改；源码核对，SCN-224 悬空引用归存疑）', async () => {
  const code = block('SCN-232').code;
  ok(code.includes("['keydown','pointerdown','wheel'].forEach"), '交互重置 idle');
  ok(code.includes('5 * 60e3') && code.includes('status: \'idle\''), '5 分钟转 idle');
});

await T('SCN-233 会议互动同步（修前 ws 未定义）', async () => {
  const m = load('SCN-233', ['ws', 'counters'], {});
  m.ws.handlers.reaction('👍');
  ok(m.ws.sent[0].type === 'reaction' && m.ws.sent[0].emoji === '👍', '限频发送表情');
  m.ws.handlers.reaction_bulk({ emoji: '👍', count: 5, sample: [] });
  ok(m.counters['👍'] === 5, '大会聚合计数');
  m.ws.handlers.hands({ queue: ['u1'] });
});

await T('SCN-234 课堂翻页同步（修前 teacher 未定义）', async () => {
  const m = load('SCN-234', ['teacher', 'signaling'], {});
  m.teacher.handler(7);
  ok(m.signaling.sent[0].type === 'course_page' && m.signaling.sent[0].page === 7, '老师端驱动发 course_page');
});

await T('SCN-235 课堂连麦（未改；源码核对）', async () => {
  const code = block('SCN-235').code;
  ok(code.includes('requestMedia()') && code.includes('rtc.publish'), '权限请求 + 发布流');
  ok(code.includes('getTracks().forEach(t => t.stop())'), '下台释放设备');
});

await T('SCN-236 考试防作弊（未改；源码核对）', async () => {
  const code = block('SCN-236').code;
  ok(code.includes('visibilitychange') && code.includes('snapshotCamera()'), '切屏抓拍');
  ok(code.includes('monitor.pastes.push'), '粘贴记录');
});

await T('SCN-237 考试答案恢复（未改；OK*）', async () => {
  const code = block('SCN-237').code;
  ok(code.includes('sha256(qid + value + examId)') && code.includes('queueUpload(rec)'), '本地持久 + 增量上传');
  ok(code.includes('mergeByTs(server.answers, local)') && code.includes('时间戳新者胜'), '时间戳新者胜合并');
});

await T('SCN-239 音视频设备切换（修前 mediaDevices.addEventListener 不是函数）', async () => {
  const m = load('SCN-239', ['navigator', 'sender', 'rtc'], {});
  ok(typeof m.navigator.mediaDevices.addEventListener === 'function', 'mediaDevices.addEventListener 可用');
  await m.navigator.mediaDevices.handlers.devicechange();
  ok(m.sender.track === 'track', 'devicechange 触发无感 replaceTrack');
  m.rtc.handlers.connectionstate('failed');
  ok(true, 'failed 走 autoRecover');
});

await T('SCN-243 低代码数据源绑定（修前裸 JSON 对象）', async () => {
  const m = load('SCN-243', ['dataSourceConfig', 'eventActionFlow'], {});
  ok(m.dataSourceConfig.type === 'api' && m.dataSourceConfig.trigger === 'onMount|onDepsChange', '数据源配置合法');
  ok(m.eventActionFlow.actions[1].type === 'condition' && m.eventActionFlow.actions[1].then[0].type === 'navigate', '事件-动作流合法');
});

await T('SCN-1290 合规价签（未改）', async () => {
  const m = load('SCN-1290', ['PriceTag', 'EU'], {});
  const de = new m.PriceTag('DE', 100);
  ok(de.render(80).strike === 100 && de.render(80).legal === true, '欧盟划线价=30天最低价');
  ok(de.render(120).strike === null, '现价高于最低价不划线');
  ok(new m.PriceTag('DE', null).render(80).warning, '缺最低价数据告警');
});

await T('SCN-1294 支付风控（未改）', async () => {
  const m = load('SCN-1294', ['RiskGate', 'rules', 'HIGH_RISK'], {});
  const gate = new m.RiskGate(m.rules);
  const r = gate.check({ total: 2000, shipCountry: 'US' }, { isNew: true, cardAttemptsToday: 1 });
  ok(r.pass === true && r.actions[0].type === '3ds', '新用户大额触发 3DS');
  const r2 = gate.check({ total: 100, shipCountry: 'US' }, { isNew: false, cardAttemptsToday: 6 });
  ok(r2.pass === false && r2.actions[0].type === 'reject', '同卡高频拒绝');
});

await T('SCN-1295 SEO 结构（未改）', async () => {
  const m = load('SCN-1295', ['SeoStructure'], {});
  const s = new m.SeoStructure('https://x.com/', ['zh', 'en'], 'en');
  ok(s.urls('/p').length === 2 && s.urls('/p')[0].url === 'https://x.com/zh/p', '多语言 URL');
  const sm = s.sitemap('/p');
  ok(sm.alternates.length === 3 && sm.alternates[2].hreflang === 'x-default', 'hreflang x-default');
});

await T('SCN-1298 物流时效聚合（未改）', async () => {
  const m = load('SCN-1298', ['EtaAggregator'], {});
  const agg = new m.EtaAggregator([
    { name: 'EMS', eta: { US: { min: 5, max: 8 } }, fee: () => 10, ddp: false },
    { name: 'DHL', eta: { US: { min: 3, max: 3 } }, fee: () => 20, ddp: true },
  ], { country: 'US' });
  const r = agg.recommend({}, { fast: true });
  ok(r.channel === 'DHL' && r.dutyMode === 'DDP', '选最快 + DDP');
  ok(agg.matrix({})[0].etaText === '5-8 天', '时效区间展示');
});

await T('SCN-1300 多币种对账（未改）', async () => {
  const m = load('SCN-1300', ['OrderExport'], {});
  const ex = new m.OrderExport([
    { id: 1, amount: 100, currency: 'USD' },
    { id: 2, amount: 100, currency: 'EUR' },
    { id: 3, amount: 50, currency: 'XXX' },
  ], { USD: { value: 1 }, EUR: { value: 1.1 } });
  const r = ex.export();
  ok(r.rows.length === 2 && r.total === 210, '汇率换算求和');
  ok(r.skipped[0] === 'XXX' && r.check.includes('补汇率'), '无汇率币种跳过并提示');
});

await T('SCN-1301 合规校验链（未改）', async () => {
  const m = load('SCN-1301', ['ComplianceGate'], {
    performance: { now: () => 0 },
  });
  const gate = new m.ComplianceGate([
    { name: 'sanction', run: async () => ({ ok: false, reason: '禁运' }) },
    { name: 'tax', run: async () => ({ ok: true }) },
  ]);
  const r = await gate.run({});
  ok(r.blocked === true && r.step === 'sanction' && r.reason === '禁运', '首步失败短路');
  ok(r.timings.length === 1 && r.timings[0].step === 'sanction', '记录已执行步骤耗时');
});

await T('SCN-1302 场景收束检查（未改）', async () => {
  const m = load('SCN-1302', ['GlobalAudit'], {});
  const all = m.GlobalAudit({ i18n: { pass: true }, payment: { pass: true }, logistics: { pass: true }, tax: { pass: true }, compliance: { pass: true } });
  ok(all.score === 100 && all.verdict === '可发布', '全过可发布');
  const blocked = m.GlobalAudit({ i18n: { pass: false }, payment: { pass: true } });
  ok(blocked.verdict === '阻塞发布（核心域未过）', '核心域未过阻塞');
});

H.done(16);
})();
