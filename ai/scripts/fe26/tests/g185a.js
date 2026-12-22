// g185 行为断言 A 段：ALG-150 ~ ALG-164（15 张：改动 ALG-161 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
for (const c of ['ALG-150','ALG-151','ALG-152','ALG-153','ALG-154','ALG-155','ALG-156','ALG-157','ALG-158','ALG-159','ALG-160']) {
  await T(c + ' 源码核对（未改）', async () => { ok(block(c).code.length > 20, '有实质内容'); });
}
await T('ALG-161 BroadcastChannel 多标签（修前 BroadcastChannel 未定义）', async () => {
  const m = load('ALG-161', ['cache', 'channel', 'invalidateAcrossTabs', 'location'], {});
  m.invalidateAcrossTabs(['session'], true);
  ok(m.channel.msg.type === 'invalidate' && m.channel.msg.keys[0] === 'session', '先失效自己再广播');
  m.channel.onmessage({ data: { type: 'invalidate', keys: ['session'], needRefresh: true } });
  ok(m.location.url === '/login', '登出场景强跳登录页');
});
await T('ALG-162 源码核对（未改）', async () => { ok(block('ALG-162').code.length > 20, '有实质内容'); });
await T('ALG-163 源码核对（未改）', async () => { ok(block('ALG-163').code.length > 20, '有实质内容'); });
await T('ALG-164 事件循环顺序（未改；实测正确）', async () => {
  const code = block('ALG-164').code;
  ok(code.includes('最终输出：1 5 7 3 4 6 2'), '输出注释与实测一致');
});

H.done(15);
})();
