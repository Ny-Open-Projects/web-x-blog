// fA001 行为断言 —— Agent 基础与 RAG/安全组 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-1007（改动）异步包裹与出口审查前置', async () => {
  const c = block('AGT-1007').code;
  ok(c.includes('async function runIntent'), '顶层 await/return 已包进异步函数（修前 SYNTAX）');
  const iExec = c.indexOf('gateway.exec');
  const iGuard = c.indexOf('AK_PATTERN');
  ok(iGuard >= 0 && iExec >= 0 && iGuard < iExec, 'AK/SK 出口审查在执行之前（修前写在 return 之后是死代码）');
  let executed = 0;
  const stubs = {
    llm: async () => ({ api: 'sk-abcdef123', params: {} }),
    issueToken: async () => ({ token: 't' }),
    gateway: { exec: () => { executed += 1; return { ok: true }; } },
    AK_PATTERN: /sk-[a-z0-9]{6,}/i,
    block: (m) => `BLOCKED:${m}`,
  };
  const { runIntent } = load('AGT-1007', ['runIntent'], stubs);
  const r = await runIntent({ agentId: 'a1' });
  ok(r === 'BLOCKED:credential leak', '泄漏意图被拦截');
  ok(executed === 0, '被拦截时未执行工具');
});

H.done(1);
})();
