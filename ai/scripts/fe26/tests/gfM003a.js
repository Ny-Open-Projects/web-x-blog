// fM003 行为断言 —— 监控可观测组 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-631（改动）burnRate 变量', async () => {
  const c = block('AGT-631').code;
  ok(c.includes('const burnRate = br / (1 - slo.target)'), 'burnRate 先声明为局部变量');
  ok(c.includes('return { burnRate,') && !c.includes('frozen: burnRate > 14 && false'), '返回对象用同一变量');
  const { burnBudget } = load('AGT-631', ['burnBudget'], {
    badRatio: () => 0.4, freezeReleases: () => true,
  });
  const r = burnBudget({ target: 0.98 }, {});
  ok(Math.abs(r.burnRate - 20) < 1e-9, 'burnRate = 0.4 / 0.02 = 20');
  ok(r.frozen === true, '超 14 触发冻结（修前 ReferenceError）');
});

await T('AGT-634（改动）复盘模板占位字段', async () => {
  const c = block('AGT-634').code;
  ok(!/\{\s*item,\s*owner,\s*due,/.test(c), '不再用未定义变量的简写');
  const { RETRO_TEMPLATE, retroCheck } = load('AGT-634', ['RETRO_TEMPLATE', 'retroCheck']);
  ok(RETRO_TEMPLATE.actions[0].item && RETRO_TEMPLATE.actions[0].owner && RETRO_TEMPLATE.actions[0].due, '三项占位有值');
  ok(RETRO_TEMPLATE.actions[0].verify === '30天关闭率', 'verify 保留');
  ok(retroCheck({ actions: [{ closedBy: '2026-12-31' }] }) === true, '已关闭项通过校验');
  ok(retroCheck({ actions: [{ closedBy: null, overdueAlert: () => false }] }) === false, '未关闭且未逾期告警则判未收口');
});

await T('AIC-324（改动）删除残留字符 r', async () => {
  const c = block('AIC-324').code;
  ok(!/\nr\s*$/.test(c), '末尾孤立 r 已删除');
  const { costGuard } = load('AIC-324', ['costGuard'], {
    similarRequests: () => ({ streak: 0, top: null }),
  });
  const r = costGuard({ tokens: 1, budget: 10, minutes: 1, wall: 10, history: [] });
  ok(r.action === 'continue', '正常任务继续');
  const r2 = costGuard({ tokens: 100, budget: 10, minutes: 1, wall: 10, history: [] });
  ok(r2.action === 'halt' && r2.save === 'partial', '超预算熔断并保存中间产物');
});

await T('AIC-388（改动）删除残留字符 r', async () => {
  const c = block('AIC-388').code;
  ok(!/\nr\s*$/.test(c), '末尾孤立 r 已删除');
  const { observabilityAI } = load('AIC-388', ['observabilityAI']);
  ok(Object.keys(observabilityAI).length === 4, '四个职责键完整');
});

await T('AGT-975（改动）除零保护', async () => {
  const c = block('AGT-975').code;
  ok(c.includes('const dayDrop = d1 ? (d1 - d0) / d1 : 0'), 'd1 为 0 时按 0 处理');
  ok(c.includes('const prevRise = d2 ? (d1 - d2) / d2 : 0'), 'd2 为 0 时按 0 处理');
  ok(c.includes('const total = last3[0] ? (last3[0] - last3[2]) / last3[0] : 0'), '慢性漂移同样防除零');
  const { alert } = load('AGT-975', ['alert']);
  const pulse = alert([{ day: 1, value: 100 }, { day: 2, value: 130 }, { day: 3, value: 95 }],
    { dropPct: 0.03, risePct: 0.1, chronicPct: 0.05 });
  ok(pulse.length === 0, '脉冲回落仍被抑制');
  const zeroBase = alert([{ day: 1, value: 0 }, { day: 2, value: 10 }, { day: 3, value: 5 }],
    { dropPct: 0.03, risePct: 0.5, chronicPct: 0.05 });
  ok(zeroBase.length === 1 && /drop 50\.0%/.test(zeroBase[0].reason), 'd2=0 不再产生 Infinity（修前被当脉冲抑制）');
});

H.done(5);
})();
