// fA008 行为断言 —— 记忆压缩保留集合 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-363（改动）mustKeep 用 Set 支持 has 判定并按行拼接', async () => {
  const c = block('AGT-363').code;
  ok(c.includes('new Set(extractByRule('), 'extractByRule 结果包成 Set（修前是数组，mustKeep.has 不是函数必 TypeError）');
  ok(c.includes(".map(m => typeof m === 'string' ? m : m.content).join('\\n')"), '关键约束取出正文按行拼接（修前数组直接拼字符串得逗号/对象串）');
  ok(!c.includes("' + mustKeep }"), '旧的数组字符串拼接已移除');

  const h1 = { role: 'user', content: '必须用方案 B，预算 500 万' };
  const h2 = { role: 'assistant', content: '好的' };
  const h3 = { role: 'user', content: '再聊聊其它' };
  let restSeen = null;
  const out = await load('AGT-363', ['smartCompact'], {
    extractByRule: () => [h1],
    llm: async (p, rest) => { restSeen = rest; return 'SUM'; },
    recent: (h, n) => h.slice(-n),
  }).smartCompact([h1, h2, h3]);
  ok(Array.isArray(restSeen) && restSeen.length === 2 && !restSeen.includes(h1), '必须保留项不进入摘要输入（rest 排除 mustKeep）');
  ok(out[0].role === 'system' && out[0].content === '关键约束（原文）：' + h1.content, '原文保留区包含约束内容');
  ok(out[1].content === '早期纪要（AI 摘要）：SUM', '摘要区正确拼接');
  ok(out.length === 5 && out[2] === h1 && out[4] === h3, '近期原文保留在尾部');
});

H.done(1);
})();
