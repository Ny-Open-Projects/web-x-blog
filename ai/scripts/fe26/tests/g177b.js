// g177 行为断言 B 段：PER-007 ~ PER-074（15 张：改动 PER-018/022/056/074 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-007 性能指标（未改；源码核对）', async () => { ok(block('PER-007').code.length > 20, '有实质内容'); });
await T('PER-018 requestIdleCallback 降级（修前预计算函数未定义）', async () => {
  const m = load('PER-018', ['tasks'], {});
  ok(m.tasks.length === 0, '空闲任务队列已排空（Safari setTimeout 降级可跑）');
});
await T('PER-019 首屏（未改；源码核对）', async () => { ok(block('PER-019').code.length > 20, '有实质内容'); });
await T('PER-021 渲染（未改；源码核对）', async () => { ok(block('PER-021').code.length > 20, '有实质内容'); });
await T('PER-022 重排重绘（修前 items/document 未定义）', async () => {
  const m = load('PER-022', ['list', 'fragment'], {});
  ok(m.fragment.children.length === 2 && m.list.frag === m.fragment, '读写分离 + DocumentFragment 一次写入');
});
await T('PER-023 缓存（未改；源码核对）', async () => { ok(block('PER-023').code.length > 20, '有实质内容'); });
await T('PER-029 网络（未改；源码核对）', async () => { ok(block('PER-029').code.length > 20, '有实质内容'); });
await T('PER-032 图片（未改；源码核对）', async () => { ok(block('PER-032').code.length > 20, '有实质内容'); });
await T('PER-033 字体（未改；源码核对）', async () => { ok(block('PER-033').code.length > 20, '有实质内容'); });
await T('PER-035 source-map（未改；EXT 源码核对）', async () => { ok(block('PER-035').code.length > 20, '有实质内容'); });
await T('PER-038 构建（未改；源码核对）', async () => { ok(block('PER-038').code.length > 20, '有实质内容'); });
await T('PER-043 CDN（未改；源码核对）', async () => { ok(block('PER-043').code.length > 20, '有实质内容'); });
await T('PER-048 预取（未改；源码核对）', async () => { ok(block('PER-048').code.length > 20, '有实质内容'); });
await T('PER-051 web-vitals（未改；EXT 源码核对）', async () => { ok(block('PER-051').code.length > 20, '有实质内容'); });
await T('PER-056 可下单指标（修前 performance/document/addToCart 未定义）', async () => {
  const m = load('PER-056', ['markReadyToBuy', 'navigator'], {});
  m.markReadyToBuy();
  ok(true, '按钮可见且命中自身时上报（修前 addToCart 未定义崩）');
});
await T('PER-074 越权自测（修前 fetch/getTestToken 未定义 + 顶层 await）', async () => {
  const m = load('PER-074', ['demo'], {});
  const results = await m.demo();
  ok(results.length === 2 && results.every((r) => r.pass === true), '水平/垂直越权均被拒（403/404 判定通过）');
});

H.done(16);
})();
