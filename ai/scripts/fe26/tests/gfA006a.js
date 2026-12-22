// fA006 行为断言 —— 大海捞针位置分桶 / MCP 网关按名路由 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-225（改动）埋针位置按文档长度换算成字符偏移', async () => {
  const c = block('AGT-225').code;
  ok(c.includes('haystack.length * at / 100'), '百分比位置换算为字符偏移（修前直接当偏移，全挤在开头 100 字符内）');
  ok(c.includes('insertAt(haystack, n.text, offset)'), 'insertAt 使用换算后的偏移');
  let got = [];
  const { needleTest } = load('AGT-225', ['needleTest'], {
    insertAt: (h, text, off) => { got.push(off); return h.slice(0, off) + text + h.slice(off); },
    llm: async (doc) => doc,
    bucket: (arr) => arr.slice(),
  });
  const orig = Math.random;
  Math.random = () => 0.5;
  try {
    const haystack = 'x'.repeat(1000);
    const r = await needleTest([{ text: 'NEEDLE', q: 'where?', answer: 'NEEDLE' }], haystack);
    ok(got.length === 1 && got[0] === 500, '1000 字符文档、50% 位置 → 偏移 500（修前为 50）');
    ok(r.recall === 1 && Array.isArray(r.byPos) && r.byPos.length === 1 && r.byPos[0] === 50, '命中的位置按百分比桶记录');
  } finally {
    Math.random = orig;
  }
});

await T('AGT-247（改动）MCP 网关按 Server 名查找而非数组下标', async () => {
  const c = block('AGT-247').code;
  ok(c.includes('this.servers.find(s => s.name === serverName)'), '按 name 查 Server（修前 servers[server] 用字符串索引数组，恒为 undefined）');
  ok(!c.includes('this.servers[server]'), '旧的数组下标访问已移除');
  const { McpGateway } = load('AGT-247', ['McpGateway'], { planner: {} });
  const down = [];
  const gw = new McpGateway();
  gw.servers = [
    { name: 'github', healthy: true, domain: 'code', tools: [{ name: 'search' }],
      call: async (fqn, args) => `ok:${fqn}:${args.q}` },
    { name: 'slack', healthy: true, domain: 'im', tools: [{ name: 'search' }],
      call: async () => { throw new Error('boom'); } },
  ];
  gw.markUnhealthy = (n) => down.push(n);
  const out = await gw.call('github.search', { q: 'x' });
  ok(out === 'ok:github.search:x', '正常调用返回结果');
  const err = await H.throws(() => gw.call('slack.search', {}));
  ok(err.includes('boom') && down.length === 1 && down[0] === 'slack', '失败时按名称标记该 Server 不健康');
  const err2 = await H.throws(() => gw.call('nope.search', {}));
  ok(err2.includes('未知 MCP Server'), '未知 Server 明确报错而非 TypeError');
});

H.done(2);
})();
