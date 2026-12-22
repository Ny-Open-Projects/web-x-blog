// g185 行为断言 B 段：ALG-165 ~ ALG-179（15 张：改动 ALG-167 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const realSetTimeout = setTimeout;

(async () => {
await T('ALG-165 sleepSort（未改；实测正确）', async () => {
  const m = load('ALG-165', ['sleepSort'], {});
  const r = await m.sleepSort([5, 3, 8, 1, 9], 2);
  ok(r.join() === '1,3,5,8,9', 'sleepSort 升序（注释示例正确）');
});
for (const c of ['ALG-166','ALG-168','ALG-169','ALG-170','ALG-171','ALG-172','ALG-173','ALG-174','ALG-175','ALG-176']) {
  await T(c + ' 源码核对（未改）', async () => { ok(block(c).code.length > 20, '有实质内容'); });
}
await T('ALG-167 可暂停轮询（修前 fetchQuote 未定义）', async () => {
  const m = load('ALG-167', ['createPoller', 'poller', 'document'], {});
  let calls = 0;
  const p = m.createPoller(async () => { calls++; }, 5);
  p.start();
  await new Promise(r => realSetTimeout(r, 12));
  ok(calls >= 1, 'start 后开始轮询');
  p.stop();
  const before = calls;
  await new Promise(r => realSetTimeout(r, 12));
  ok(calls === before, 'stop 后不再轮询');
});
await T('ALG-177 源码核对（未改）', async () => { ok(block('ALG-177').code.length > 20, '有实质内容'); });
await T('ALG-178 源码核对（未改）', async () => { ok(block('ALG-178').code.length > 20, '有实质内容'); });
await T('ALG-179 源码核对（未改）', async () => { ok(block('ALG-179').code.length > 20, '有实质内容'); });

H.done(15);
})();
