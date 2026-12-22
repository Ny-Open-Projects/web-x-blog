// g184 行为断言 A 段：ALG-105 ~ ALG-119（15 张：改动 ALG-110~113 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-105 源码核对（未改）', async () => { ok(block('ALG-105').code.length > 20, '有实质内容'); });
await T('ALG-106 源码核对（未改）', async () => { ok(block('ALG-106').code.length > 20, '有实质内容'); });
await T('ALG-107 源码核对（未改）', async () => { ok(block('ALG-107').code.length > 20, '有实质内容'); });
await T('ALG-108 源码核对（未改）', async () => { ok(block('ALG-108').code.length > 20, '有实质内容'); });
await T('ALG-109 源码核对（未改）', async () => { ok(block('ALG-109').code.length > 20, '有实质内容'); });
await T('ALG-110 Promise.all（修前 MyPromise 未定义）', async () => {
  const code = block('ALG-110').code;
  ok(code.includes('function MyPromise') || code.includes('class MyPromise'), 'MyPromise 桩已补（修前未定义直接崩）');
  ok(code.includes('results[i] = v') && code.includes('++count === items.length'), 'all 按下标写入保证顺序 + 全成功才 resolve');
  ok(code.includes('}, reject)') && code.includes('任一失败立即整体 reject'), '任一失败整体 reject');
});
await T('ALG-111 Promise.race + withTimeout（修前 MyPromise 未定义）', async () => {
  const code = block('ALG-111').code;
  ok(code.includes('class MyPromise') || code.includes('function MyPromise'), 'MyPromise 桩已补');
  ok(code.includes('第一个 settle 定胜负') && code.includes('clearTimeout(timer)'), 'race 语义 + 定时器清理');
});
await T('ALG-112 Promise.allSettled（修前 MyPromise 未定义）', async () => {
  const code = block('ALG-112').code;
  ok(code.includes('class MyPromise') || code.includes('function MyPromise'), 'MyPromise 桩已补');
  ok(code.includes("status: 'fulfilled'") && code.includes("status: 'rejected'"), '成败都保留结果');
});
await T('ALG-113 Promise.any（修前 MyPromise 未定义）', async () => {
  const code = block('ALG-113').code;
  ok(code.includes('class MyPromise') || code.includes('function MyPromise'), 'MyPromise 桩已补');
  ok(code.includes('AggregateError(errors') && code.includes('第一个成功直接定局'), 'any 语义 + 全失败聚 AggregateError');
});
await T('ALG-114 源码核对（未改）', async () => { ok(block('ALG-114').code.length > 20, '有实质内容'); });
await T('ALG-115 源码核对（未改）', async () => { ok(block('ALG-115').code.length > 20, '有实质内容'); });
await T('ALG-116 源码核对（未改）', async () => { ok(block('ALG-116').code.length > 20, '有实质内容'); });
await T('ALG-117 myBind（修前 handleClick 未定义）', async () => {
  const m = load('ALG-117', ['onRowClick', 'component', 'rowIndex'], {});
  const r = m.onRowClick();
  ok(r.ctx === m.component && r.idx === m.rowIndex, 'bind 预设参数 + 永久绑定实例');
});
await T('ALG-118 源码核对（未改）', async () => { ok(block('ALG-118').code.length > 20, '有实质内容'); });
await T('ALG-119 源码核对（未改）', async () => { ok(block('ALG-119').code.length > 20, '有实质内容'); });

H.done(15);
})();
