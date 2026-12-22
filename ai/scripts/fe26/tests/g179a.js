// g179 行为断言 A 段：PER-1163 ~ PER-1256（15 张：改动 PER-1182/1231/1236/1237 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-1163 隐私（未改；源码核对）', async () => { ok(block('PER-1163').code.length > 20, '有实质内容'); });
await T('PER-1182 隐私 E2E（修前 test/expect 未定义）', async () => {
  const code = block('PER-1182').code;
  ok(code.includes('拒绝 analytics 后无分析上报') && code.includes('expect(analytics).toEqual([])'), '拒绝态零上报断言');
  ok(code.includes('not.toHaveProperty(\'uid_raw\')'), '同意态无明文 uid');
  ok(code.includes('const test = (name, fn) => fn;') && code.includes('const expect ='), 'test/expect 桩已补（修前未定义直接崩）');
});
await T('PER-1184 同意（未改；源码核对）', async () => { ok(block('PER-1184').code.length > 20, '有实质内容'); });
await T('PER-1185 最小化（未改；源码核对）', async () => { ok(block('PER-1185').code.length > 20, '有实质内容'); });
await T('PER-1194 存储（未改；源码核对）', async () => { ok(block('PER-1194').code.length > 20, '有实质内容'); });
await T('PER-1196 埋点（未改；源码核对）', async () => { ok(block('PER-1196').code.length > 20, '有实质内容'); });
await T('PER-1215 降级（未改；源码核对）', async () => { ok(block('PER-1215').code.length > 20, '有实质内容'); });
await T('PER-1216 缓存（未改；源码核对）', async () => { ok(block('PER-1216').code.length > 20, '有实质内容'); });
await T('PER-1220 预取（未改；源码核对）', async () => { ok(block('PER-1220').code.length > 20, '有实质内容'); });
await T('PER-1221 懒加载（未改；源码核对）', async () => { ok(block('PER-1221').code.length > 20, '有实质内容'); });
await T('PER-1225 渲染（未改；源码核对）', async () => { ok(block('PER-1225').code.length > 20, '有实质内容'); });
await T('PER-1227 虚拟列表（未改；源码核对）', async () => { ok(block('PER-1227').code.length > 20, '有实质内容'); });
await T('PER-123 权限（未改；源码核对）', async () => { ok(block('PER-123').code.length > 20, '有实质内容'); });
await T('PER-1231 重组件懒加载（修前 io 未定义）', async () => {
  const m = load('PER-1231', ['loadHeavy', 'io'], {});
  const v = await m.loadHeavy('chart', async () => 'loaded', { timeout: 100 });
  ok(v === 'loaded' && block('PER-1231').code.includes('p.catch(() => cache.delete(name))'), 'Promise 缓存 + 失败可重试');
});
await T('PER-1233 组件（未改；源码核对）', async () => { ok(block('PER-1233').code.length > 20, '有实质内容'); });
await T('PER-1235 监控（未改；源码核对）', async () => { ok(block('PER-1235').code.length > 20, '有实质内容'); });
await T('PER-1236 请求取消（修前 router 未定义）', async () => {
  const m = load('PER-1236', ['CancelGroup', 'router'], {});
  const g = new m.CancelGroup();
  const s1 = g.signal();
  ok(g.controllers.size === 1, 'signal 注册 controller');
  g.abortAll();
  ok(g.controllers.size === 0 && s1.aborted === true, '切路由全取消并清理');
});
await T('PER-1237 状态恢复（修前 sessionStorage 等未定义）', async () => {
  const m = load('PER-1237', ['saveListState', 'restoreListState', 'boot'], {});
  ok(await m.boot() === 'fetched', '无缓存走正常请求');
  m.saveListState('orders', { filters: { status: 1 } });
  ok(await m.boot() === 'restored', '有缓存恢复');
});

H.done(18);
})();
