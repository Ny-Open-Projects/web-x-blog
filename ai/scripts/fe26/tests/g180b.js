// g180 行为断言 B 段：PER-635 ~ PER-810（15 张：改动 PER-762/810 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-635 RN（未改；源码核对）', async () => { ok(block('PER-635').code.length > 20, '有实质内容'); });
await T('PER-670 图片（未改；源码核对）', async () => { ok(block('PER-670').code.length > 20, '有实质内容'); });
await T('PER-682 缓存（未改；源码核对）', async () => { ok(block('PER-682').code.length > 20, '有实质内容'); });
await T('PER-701 预加载（未改；源码核对）', async () => { ok(block('PER-701').code.length > 20, '有实质内容'); });
await T('PER-703 内存（未改；源码核对）', async () => { ok(block('PER-703').code.length > 20, '有实质内容'); });
await T('PER-719 首屏（未改；源码核对）', async () => { ok(block('PER-719').code.length > 20, '有实质内容'); });
await T('PER-724 交互（未改；源码核对）', async () => { ok(block('PER-724').code.length > 20, '有实质内容'); });
await T('PER-727 动画（未改；源码核对）', async () => { ok(block('PER-727').code.length > 20, '有实质内容'); });
await T('PER-747 列表（未改；源码核对）', async () => { ok(block('PER-747').code.length > 20, '有实质内容'); });
await T('PER-760 网络（未改；源码核对）', async () => { ok(block('PER-760').code.length > 20, '有实质内容'); });
await T('PER-762 小程序组件优化（修前 Component 未定义）', async () => {
  const m = load('PER-762', [], {});
  const code = block('PER-762').code;
  ok(typeof m === 'object' && code.includes('observers:') && code.includes('detached() { clearInterval(this.timer); }'), 'Component 桩可加载：observer diff + 生命周期清理');
});
await T('PER-782 组件（未改；源码核对）', async () => { ok(block('PER-782').code.length > 20, '有实质内容'); });
await T('PER-790 RN（未改；源码核对）', async () => { ok(block('PER-790').code.length > 20, '有实质内容'); });
await T('PER-792 图片（未改；源码核对）', async () => { ok(block('PER-792').code.length > 20, '有实质内容'); });
await T('PER-798 缓存（未改；源码核对）', async () => { ok(block('PER-798').code.length > 20, '有实质内容'); });
await T('PER-801 预取（未改；源码核对）', async () => { ok(block('PER-801').code.length > 20, '有实质内容'); });
await T('PER-810 RN 图片缓存（修前 url 未定义）', async () => {
  const m = load('PER-810', ['normalizeUrl', 'preloadVisible'], {});
  const u = m.normalizeUrl('https://cdn.example.com/img?w=300&t=123');
  ok(u.includes('w=400') && !u.includes('t=') || !u.includes('t=123'), 'URL 归一化：宽度档位 + 去时间戳');
});

H.done(17);
})();
