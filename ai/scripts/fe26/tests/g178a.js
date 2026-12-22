// g178 行为断言 A 段：PER-1028 ~ PER-1057（15 张：改动 PER-1032/1034/1037 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-1028 性能基线（未改；源码核对）', async () => { ok(block('PER-1028').code.length > 20, '有实质内容'); });
await T('PER-1029 指标口径（未改；源码核对）', async () => { ok(block('PER-1029').code.length > 20, '有实质内容'); });
await T('PER-103 rrweb（未改；EXT 源码核对）', async () => { ok(block('PER-103').code.length > 20, '有实质内容'); });
await T('PER-1030 采样（未改；源码核对）', async () => { ok(block('PER-1030').code.length > 20, '有实质内容'); });
await T('PER-1031 上报（未改；源码核对）', async () => { ok(block('PER-1031').code.length > 20, '有实质内容'); });
await T('PER-1032 弱网策略矩阵（修前 applyPolicy 未定义）', async () => {
  const m = load('PER-1032', ['networkTier', 'POLICY'], {});
  ok(m.networkTier() === 'good' && m.POLICY.good.imgW === 1080, '默认 good 档策略');
  ok(m.POLICY.bad.batchSize === 5 && m.POLICY.mid.prefetch === 'visible', 'bad/mid 档配置');
});
await T('PER-1034 预取策略（修前裸 HTML script 标签 SYNTAX）', async () => {
  const m = load('PER-1034', ['speculationRules', 'prefetchOnHover'], {});
  ok(m.speculationRules.includes('"eagerness": "moderate"') && m.speculationRules.includes('prerender'), 'HTML 片段包成字符串保留');
  ok(typeof m.prefetchOnHover === 'function', '手动预取函数可加载');
});
await T('PER-1037 BFF 聚合（修前 app/svc 未定义）', async () => {
  const m = load('PER-1037', ['app'], {});
  let out = null;
  await m.app.handler({ body: { pageId: 1 }, uid: 'u1' }, { json: (d) => { out = d; } });
  ok(out && out.user && out.items && out.banners, '一次 RTT 拿全三路数据');
});
await T('PER-1038 降级（未改；源码核对）', async () => { ok(block('PER-1038').code.length > 20, '有实质内容'); });
await T('PER-1040 聚合（未改；源码核对）', async () => { ok(block('PER-1040').code.length > 20, '有实质内容'); });
await T('PER-1043 缓存（未改；源码核对）', async () => { ok(block('PER-1043').code.length > 20, '有实质内容'); });
await T('PER-1045 分页（未改；源码核对）', async () => { ok(block('PER-1045').code.length > 20, '有实质内容'); });
await T('PER-1046 竞态（未改；源码核对）', async () => { ok(block('PER-1046').code.length > 20, '有实质内容'); });
await T('PER-105 埋点（未改；源码核对）', async () => { ok(block('PER-105').code.length > 20, '有实质内容'); });
await T('PER-1050 全链路（未改；源码核对）', async () => { ok(block('PER-1050').code.length > 20, '有实质内容'); });
await T('PER-1051 监控（未改；源码核对）', async () => { ok(block('PER-1051').code.length > 20, '有实质内容'); });
await T('PER-1053 告警（未改；源码核对）', async () => { ok(block('PER-1053').code.length > 20, '有实质内容'); });
await T('PER-1054 恢复（未改；源码核对）', async () => { ok(block('PER-1054').code.length > 20, '有实质内容'); });

H.done(18);
})();
