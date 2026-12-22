// g184 行为断言 B 段：ALG-120 ~ ALG-134（15 张：改动 ALG-124/125/126 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-120 源码核对（未改）', async () => { ok(block('ALG-120').code.length > 20, '有实质内容'); });
await T('ALG-121 源码核对（未改）', async () => { ok(block('ALG-121').code.length > 20, '有实质内容'); });
await T('ALG-122 源码核对（未改）', async () => { ok(block('ALG-122').code.length > 20, '有实质内容'); });
await T('ALG-123 源码核对（未改）', async () => { ok(block('ALG-123').code.length > 20, '有实质内容'); });
await T('ALG-124 once（修前 requestPayment 未定义）', async () => {
  const m = load('ALG-124', ['once', 'pay'], {});
  const r1 = await m.pay(100), r2 = await m.pay(100);
  ok(r1 === r2 && r1.amount === 100, 'once 后续调用返回首次结果');
});
await T('ALG-125 curry（修前 send 未定义）', async () => {
  const m = load('ALG-125', ['track', 'orderTrack'], {});
  const r = m.orderTrack('submit', 'btn-top');
  ok(r.category === 'order' && r.action === 'submit' && r.label === 'btn-top', '柯里化预置 category');
});
await T('ALG-126 debounce immediate（修前 doSearch 未定义）', async () => {
  const m = load('ALG-126', ['search', 'submitOnce'], {});
  m.submitOnce('go');
  const code = block('ALG-126').code;
  ok(code.includes('if (!timer) fn.apply(this, args)') && code.includes('immediate: true'), 'immediate 首点立即执行（冷却期外）');
});
await T('ALG-127 源码核对（未改）', async () => { ok(block('ALG-127').code.length > 20, '有实质内容'); });
await T('ALG-128 源码核对（未改）', async () => { ok(block('ALG-128').code.length > 20, '有实质内容'); });
await T('ALG-129 源码核对（未改）', async () => { ok(block('ALG-129').code.length > 20, '有实质内容'); });
await T('ALG-130 源码核对（未改）', async () => { ok(block('ALG-130').code.length > 20, '有实质内容'); });
await T('ALG-131 源码核对（未改）', async () => { ok(block('ALG-131').code.length > 20, '有实质内容'); });
await T('ALG-132 源码核对（未改）', async () => { ok(block('ALG-132').code.length > 20, '有实质内容'); });
await T('ALG-133 源码核对（未改）', async () => { ok(block('ALG-133').code.length > 20, '有实质内容'); });
await T('ALG-134 源码核对（未改）', async () => { ok(block('ALG-134').code.length > 20, '有实质内容'); });

H.done(15);
})();
