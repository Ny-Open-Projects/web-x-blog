// fA002 行为断言 —— 评测/成本/安全组 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-1082（改动）并行工具顶层 await/return', async () => {
  const c = block('AGT-1082').code;
  ok(c.includes('async function runParallelTools()'), '包进异步函数（修前顶层 await/return 报 SYNTAX）');
  ok(!/^const plan = await/m.test(c), '顶层不再有裸 await');
  const { runParallelTools } = load('AGT-1082', ['runParallelTools'], {
    plannerPrompt: 'p', tools: [], llm: async () => ({ calls: [{ id: 1 }, { id: 2, deps: [1] }] }),
    execTool: async (c) => ({ id: c.id, ok: true }), feedBack: (calls, rs) => rs.map((r) => r.id),
  });
  const r = await runParallelTools();
  ok(Array.isArray(r) && r.length === 1 && r[0] === 1, '无依赖调用全并行，依赖项留给下一轮');
});

await T('AGT-1058（改动）CI 配置改为合法 TS 对象', async () => {
  const c = block('AGT-1058').code;
  ok(c.includes('const ciConfig = {'), '不再是标签语句伪 YAML');
  ok(!c.includes('on: pull_request:'), '旧的 YAML 写法已消除');
  ok(c.includes("paths: ['prompts/**', 'agents/**']"), '触发路径保留');
  const { ciConfig } = load('AGT-1058', ['ciConfig']);
  ok(ciConfig.steps.length === 3 && ciConfig.steps[0] === 'checkout', 'steps 三项保留');
  ok(ciConfig.on.pull_request.paths.length === 2, 'MR 触发配置可读');
});

H.done(2);
})();
