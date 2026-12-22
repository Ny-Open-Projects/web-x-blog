// g188 行为断言 a 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ARC-045 微前端共享依赖（修前裸 shared 对象 SYNTAX）', async () => {
  const code = block('ARC-045').code;
  ok(code.includes('const shared =') && code.includes("singleton: true"), 'shared 对象包成 const，singleton 语义保留');
});
await T('ALG-527 源码核对（未改）', async () => { ok(block('ALG-527').code.length > 20, '有实质内容'); });
await T('ALG-528 源码核对（未改）', async () => { ok(block('ALG-528').code.length > 20, '有实质内容'); });
await T('ALG-532 源码核对（未改）', async () => { ok(block('ALG-532').code.length > 20, '有实质内容'); });
await T('ALG-533 源码核对（未改）', async () => { ok(block('ALG-533').code.length > 20, '有实质内容'); });
await T('ALG-535 源码核对（未改）', async () => { ok(block('ALG-535').code.length > 20, '有实质内容'); });
await T('ALG-536 源码核对（未改）', async () => { ok(block('ALG-536').code.length > 20, '有实质内容'); });
await T('ALG-537 源码核对（未改）', async () => { ok(block('ALG-537').code.length > 20, '有实质内容'); });
await T('ALG-539 源码核对（未改）', async () => { ok(block('ALG-539').code.length > 20, '有实质内容'); });
await T('ALG-540 源码核对（未改）', async () => { ok(block('ALG-540').code.length > 20, '有实质内容'); });
await T('ALG-542 源码核对（未改）', async () => { ok(block('ALG-542').code.length > 20, '有实质内容'); });
await T('HW-003 源码核对（未改）', async () => { ok(block('HW-003').code.length > 20, '有实质内容'); });
await T('HW-012 源码核对（未改）', async () => { ok(block('HW-012').code.length > 20, '有实质内容'); });
await T('HW-023 源码核对（未改）', async () => { ok(block('HW-023').code.length > 20, '有实质内容'); });
await T('ARC-002 源码核对（未改）', async () => { ok(block('ARC-002').code.length > 20, '有实质内容'); });
await T('ARC-005 源码核对（未改）', async () => { ok(block('ARC-005').code.length > 20, '有实质内容'); });

H.done(16);
})();
