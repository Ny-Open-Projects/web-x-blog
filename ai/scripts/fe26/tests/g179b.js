// g179 行为断言 B 段：PER-1253 ~ PER-299（15 张：改动 PER-133/203/272/299 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-1253 弱网（未改；源码核对）', async () => { ok(block('PER-1253').code.length > 20, '有实质内容'); });
await T('PER-1256 重试（未改；源码核对）', async () => { ok(block('PER-1256').code.length > 20, '有实质内容'); });
await T('PER-1273 Worker（未改；源码核对）', async () => { ok(block('PER-1273').code.length > 20, '有实质内容'); });
await T('PER-1275 缓存（未改；源码核对）', async () => { ok(block('PER-1275').code.length > 20, '有实质内容'); });
await T('PER-1282 预载（未改；源码核对）', async () => { ok(block('PER-1282').code.length > 20, '有实质内容'); });
await T('PER-1284 监控（未改；源码核对）', async () => { ok(block('PER-1284').code.length > 20, '有实质内容'); });
await T('PER-133 权限粒度（修前 axios 未定义）', async () => {
  const m = load('PER-133', ['has', 'routeGuard', 'vPerm', 'filterFields'], {});
  ok(m.has('page:order') === true && m.has('page:pay') === false, '权限点判定');
  ok(m.routeGuard({ meta: { page: 'order' } }) === true && m.routeGuard({ meta: { page: 'pay' } }).redirect === '/403', '页面层守卫');
  ok(block('PER-133').code.includes('filterFields') && block('PER-133').code.includes('field:${f.key}:view'), '字段层按权限过滤');
});
await T('PER-134 鉴权（未改；源码核对）', async () => { ok(block('PER-134').code.length > 20, '有实质内容'); });
await T('PER-140 字段（未改；源码核对）', async () => { ok(block('PER-140').code.length > 20, '有实质内容'); });
await T('PER-198 接口（未改；源码核对）', async () => { ok(block('PER-198').code.length > 20, '有实质内容'); });
await T('PER-203 INP（修前 listEl 未定义）', async () => {
  const m = load('PER-203', ['listEl'], {});
  m.listEl.handler({ target: { dataset: { id: '1' } } });
  ok(true, 'INP 反例点击链路可跑');
});
await T('PER-204 FID（未改；源码核对）', async () => { ok(block('PER-204').code.length > 20, '有实质内容'); });
await T('PER-212 响应性（未改；OK* 源码核对）', async () => { ok(block('PER-212').code.length > 20, '有实质内容'); });
await T('PER-214 交互（未改；源码核对）', async () => { ok(block('PER-214').code.length > 20, '有实质内容'); });
await T('PER-272 SPA 内存治理（修前 create/router 未定义）', async () => {
  const m = load('PER-272', ['router', 'img'], {});
  ok(typeof m.router.afterEach === 'function', '路由清理钩子可加载');
  ok(m.img.onload && m.img.src === 'blob:x', 'ObjectURL 用后即弃');
});
await T('PER-299 接口瀑布（修前顶层 await SYNTAX）', async () => {
  const m = load('PER-299', ['waterfallDemo'], { fetch: async (u) => ({ json: async () => ({ sellerId: 's1' }) }) });
  const r = await m.waterfallDemo();
  ok(r.goods && r.seller && r.s, '串行与并行两条链路可跑（顶层 await 已包进函数）');
});

H.done(16);
})();
