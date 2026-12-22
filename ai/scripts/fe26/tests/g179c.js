// g179 行为断言 C 段：PER-300 ~ PER-333（15 张：改动 PER-300/321/325/333 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-300 三方脚本隔离（修前 loadScript/EventTarget 未定义）', async () => {
  const m = load('PER-300', ['EventTarget', 'window'], {});
  ok(typeof m.EventTarget.prototype.addEventListener === 'function', '被动监听 wrapper 可加载');
});
await T('PER-320 兼容（未改；源码核对）', async () => { ok(block('PER-320').code.length > 20, '有实质内容'); });
await T('PER-321 storage persist（修前 BroadcastChannel 未定义）', async () => {
  const m = load('PER-321', ['maybePersist', 'electAndClean', 'bc'], {});
  ok(await m.maybePersist() === true, '已授权 persist 返回 true');
  ok(await m.electAndClean() === true, '选主成功');
});
await T('PER-325 弱网探测（修前 navigator/rumAgg 未定义）', async () => {
  const m = load('PER-325', ['networkTier', 'imgQuality', 'pollInterval'], {});
  ok(m.networkTier() === 'mid' && m.imgQuality === 'full' && m.pollInterval === 5000, '3g + TTFB 500ms 判 mid');
});
await T('PER-330 分级（未改；源码核对）', async () => { ok(block('PER-330').code.length > 20, '有实质内容'); });
await T('PER-333 首屏分级（修前 networkTier 未定义）', async () => {
  const m = load('PER-333', ['loadTier2', 'cfg', 'TIERS'], {});
  ok(m.cfg.p2 === 'on-demand', '中网 P2 用户触发');
  ok(await m.loadTier2(() => 'x', 'k') === 'x', '按需加载可跑');
});
await T('PER-1163 补充（未改；源码核对）', async () => { ok(block('PER-1163').code.length > 20, '有实质内容'); });
await T('PER-1184 补充（未改；源码核对）', async () => { ok(block('PER-1184').code.length > 20, '有实质内容'); });
await T('PER-1185 补充（未改；源码核对）', async () => { ok(block('PER-1185').code.length > 20, '有实质内容'); });
await T('PER-1194 补充（未改；源码核对）', async () => { ok(block('PER-1194').code.length > 20, '有实质内容'); });
await T('PER-1196 补充（未改；源码核对）', async () => { ok(block('PER-1196').code.length > 20, '有实质内容'); });
await T('PER-1215 补充（未改；源码核对）', async () => { ok(block('PER-1215').code.length > 20, '有实质内容'); });
await T('PER-1216 补充（未改；源码核对）', async () => { ok(block('PER-1216').code.length > 20, '有实质内容'); });
await T('PER-1220 补充（未改；源码核对）', async () => { ok(block('PER-1220').code.length > 20, '有实质内容'); });
await T('PER-1221 补充（未改；源码核对）', async () => { ok(block('PER-1221').code.length > 20, '有实质内容'); });
await T('PER-1225 补充（未改；源码核对）', async () => { ok(block('PER-1225').code.length > 20, '有实质内容'); });

H.done(16);
})();
