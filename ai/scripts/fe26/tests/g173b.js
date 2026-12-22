// g173 行为断言 B 段：SCN-1138 ~ SCN-1286（15 张：IoT/AI/手写算法卡，均未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('SCN-1138 IoT WS 重连（未改；源码核对）', async () => {
  const code = block('SCN-1138').code;
  ok(code.includes('action: \'subscribe\'') && code.includes('this.topics'), '重连后重新订阅 topics');
  ok(code.includes('this.resync()') && code.includes('lastTs'), '补拉断线期间数据');
});

await T('SCN-1147 固件分布（未改；源码核对）', async () => {
  const code = block('SCN-1147').code;
  ok(code.includes('KNOWN_VULNS.has(ver)') && code.includes('mustUpgrade'), '漏洞版本强制升级');
  ok(code.includes('SEMVER_GTE(ver, \'2.0.0\')'), '新指令兼容矩阵');
});

await T('SCN-1149 指令队列限速（未改；源码核对）', async () => {
  const code = block('SCN-1149').code;
  ok(code.includes('Promise.allSettled') && code.includes('this.q.splice(0, this.rate)'), '按 rate 批量 + allSettled');
  ok(code.includes('await sleep(1000)'), '批次间隔 1s');
});

await T('SCN-1160 OEE 计算（未改；源码核对）', async () => {
  const code = block('SCN-1160').code;
  ok(code.includes('availability * performance * quality'), 'OEE 三因子相乘');
  ok(code.includes('lossesPareto'), '损失帕累托分解');
});

await T('SCN-1165 SPC 控制图（未改；源码核对）', async () => {
  const code = block('SCN-1165').code;
  ok(code.includes('cl + 2.66 * r') && code.includes('lcl = cl - 2.66 * r'), 'R 图 2.66 系数上下限');
  ok(code.includes('westernElectric'), '西方电气判异规则');
});

await T('SCN-1203 AI 对话架构（未改；源码核对）', async () => {
  const code = block('SCN-1203').code;
  ok(code.includes('text/event-stream') && code.includes('getReader()'), 'SSE 流式读取');
  ok(code.includes('TextDecoder') && code.includes('sessionId'), '增量解码 + 多会话');
});

await T('SCN-1204 增量 Markdown（未改）', async () => {
  const m = load('SCN-1204', ['IncrementalMD'], { renderMD: (s) => s });
  const md = new m.IncrementalMD();
  let r = md.append('第一段\n\n');
  ok(r.done.length === 1 && r.done[0] === '第一段', '空行分块，完整块渲染');
  r = md.append('第二段未完');
  ok(r.done.length === 1 && r.partial === '第二段未完', '未完成块留 partial');
});

await T('SCN-1225 输入增强（未改；源码核对）', async () => {
  const code = block('SCN-1225').code;
  ok(code.includes("e.key === 'Enter' && !e.shiftKey") && code.includes('preventDefault()'), 'Enter 提交、Shift+Enter 换行');
  ok(code.includes('store.setDraft(sessionId') && code.includes('getData(\'text/plain\')'), '草稿保存 + 纯文本粘贴');
});

await T('SCN-1245 模型健康路由（未改）', async () => {
  const m = load('SCN-1245', ['ModelRouter'], {});
  const r = new m.ModelRouter([
    { id: 'a', cost: 10 }, { id: 'b', cost: 5 },
  ]);
  const p = await r.pick({});
  ok(p.model.id === 'b' && p.note === '已切换备用模型', '按成本选健康模型并提示切换');
  r.health.set('b', { ok: false });
  const p2 = await r.pick({});
  ok(p2.model.id === 'a' && p2.note === null, '主模型恢复后用回首选');
});

await T('SCN-1276 多语言回退（未改）', async () => {
  const m = load('SCN-1276', ['I18nText'], {});
  const i = new m.I18nText({ en: { hi: 'Hello' }, zh: { hi: '你好' } });
  ok(i.t('hi', 'zh').text === '你好' && i.t('hi', 'zh').machine === false, '命中目标语言');
  ok(i.t('hi', 'fr').machine === true && i.t('hi', 'fr').fallback === 'en', '缺翻译回退 en 并标注 machine');
  ok(i.t('bad key!', 'zh') === null, '非法 key 拒绝');
});

await T('SCN-1277 时区倒计时（未改）', async () => {
  const m = load('SCN-1277', ['Countdown'], {});
  const c = new m.Countdown(Date.now() + 90000, 'Asia/Shanghai');
  const r = c.remaining();
  ok(r.m === 1 && r.s >= 29 && r.s <= 30 && r.total > 0, '剩余时间拆分正确');
  ok(c.isLive(Date.now() + 100000) === true, '到点判 live');
});

await T('SCN-1281 单位换算（未改）', async () => {
  const m = load('SCN-1281', ['UnitFormatter'], {});
  const metric = new m.UnitFormatter('metric');
  ok(metric.length(100) === '100 cm' && metric.weight(2) === '2 kg', '公制直出');
  const us = new m.UnitFormatter('US');
  ok(us.length(10) === '3.9 in', '美制小尺寸英寸（修前 cm*2.54 判断错，显示 0 ft 3.9 in）');
  ok(us.length(100) === '3 ft 3.4 in', '大尺寸英尺+英寸');
  ok(us.weight(0.2) === '7.1 oz', '小重量 lb 转 oz 乘 16（修前字符串除法得 NaN）');
});

await T('SCN-1285 营销日历（未改）', async () => {
  const m = load('SCN-1285', ['PromoCalendar'], { Intl: { DateTimeFormat: class { format() { return '10:00'; } } } });
  const now = 1000;
  const cal = new m.PromoCalendar([
    { countries: ['CN'], startUtc: 0, endUtc: 2000, priority: 1, discountPct: 50 },
    { countries: ['CN'], startUtc: 0, endUtc: 2000, priority: 2, discountPct: 90 },
  ]);
  const r = cal.active('CN', now);
  ok(r.primary.discountPct === 90 && r.others.length === 1, '高优先级为主活动');
  ok(r.stackWarning && cal.display(r.primary, 'Asia/Shanghai').review === '折扣超 80% 需审查', '叠加告警 + 折扣审查');
});

await T('SCN-1286 渠道选择（未改；源码核对）', async () => {
  const code = block('SCN-1286').code;
  ok(code.includes('BANNED[country]?.some') && code.includes('c.maxWeight'), '禁运品与超重过滤');
  ok(code.includes("reason: '无可用渠道（禁运或超限）'"), '无可用渠道原因明确');
});

H.done(14);
})();
