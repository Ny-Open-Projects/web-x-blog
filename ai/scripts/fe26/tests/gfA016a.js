// fA016 行为断言 —— AI 结对工程化：补全竞态 + 模板顶层插值收进函数
const H = require('../lib/hooks.js');
const { ok, T, load, block, tick } = H;

(async () => {
await T('AIC-023（改动）补全引擎竞态：过期请求不复用新 ctrl 的 aborted 状态', async () => {
  const c = block('AIC-023').code;
  ok(c.includes('const local = new AbortController()') && c.includes('!local.signal.aborted'), '每轮请求绑本地 ctrl 检查（修前读的是被下一轮覆盖的 ctrl）');
  const { createCompletionEngine } = load('AIC-023', ['createCompletionEngine']);
  const pending = [];
  const fetchStub = (text, signal) => new Promise((resolve) => { pending.push({ text, signal, resolve }); });
  const eng = createCompletionEngine({ debounceMs: 10, fetch: fetchStub });
  const logs = [];
  const origLog = console.log;
  console.log = (...a) => { logs.push(a.slice(1).join(' ')); };
  try {
    eng.onType('a');
    await tick(25);
    eng.onType('b');
    await tick(25);
    pending[0].resolve(['A']);        // 旧请求不理会 abort，晚到返回
    await tick(10);
    pending[1].resolve(['B']);
    await tick(10);
  } finally {
    console.log = origLog;
    eng.dispose();
  }
  ok(logs.length === 1 && logs[0] === 'B', '晚到的旧请求结果被丢弃，只渲染最新一轮');
});

await T('AIC-031（改动）澄清模板收进函数接收变量', async () => {
  const c = block('AIC-031').code;
  ok(c.includes('function buildClarifyPrompts'), '模板收进函数（修前顶层引用 requirement 报 ReferenceError）');
  const { buildClarifyPrompts } = load('AIC-031', ['buildClarifyPrompts']);
  const r = buildClarifyPrompts({ requirement: '加搜索', answers: 'A', chosenPlan: '方案2' });
  ok(r.round1.includes('需求：加搜索') && r.round2.includes('采用方案：方案2'), '两轮 prompt 正确注入变量');
});

await T('AIC-036（改动）模块导读模板收进函数', async () => {
  const c = block('AIC-036').code;
  ok(c.includes('function buildOnboardingPrompt(moduleCode)'), '模板收进函数（修前顶层引用 moduleCode 报 ReferenceError）');
  const { buildOnboardingPrompt } = load('AIC-036', ['buildOnboardingPrompt']);
  const p = buildOnboardingPrompt('export const a = 1;');
  ok(p.includes('export const a = 1;') && p.includes('onboarding') === false && p.includes('数据流'), '模块代码被注入并保留导读要求');
});

await T('AIC-039（改动）commit 模板收进函数，格式校验保留', async () => {
  const c = block('AIC-039').code;
  ok(c.includes('function buildCommitPrompt({ intent, diff })'), '模板收进函数（修前顶层引用 intent 报 ReferenceError）');
  const { buildCommitPrompt, validateCommit } = load('AIC-039', ['buildCommitPrompt', 'validateCommit']);
  const p = buildCommitPrompt({ intent: '加优惠码', diff: '+ const coupon = 1;' });
  ok(p.includes('意图：加优惠码') && p.includes('+ const coupon = 1;'), '意图与 diff 都进入 prompt');
  ok(validateCommit('feat(cart): add coupon').ok === true && validateCommit('update').ok === false, 'Conventional Commits 校验工作正常');
});

await T('AIC-047（改动）测试审查模板收进函数', async () => {
  const c = block('AIC-047').code;
  ok(c.includes('function buildTestReviewPrompt({ source, tests })'), '模板收进函数（修前顶层引用 source 报 ReferenceError）');
  const { buildTestReviewPrompt } = load('AIC-047', ['buildTestReviewPrompt']);
  const p = buildTestReviewPrompt({ source: 'function f(){}', tests: 'it("x", ()=>{})' });
  ok(p.includes('function f(){}') && p.includes('it("x", ()=>{})') && p.includes('行为矩阵'), '源码与测试都注入且输出要求保留');
});

await T('AIC-051（改动）单测生成模板收进函数', async () => {
  const c = block('AIC-051').code;
  ok(c.includes('function buildUnitTestPrompt(source)'), '模板收进函数（修前顶层引用 source 报 ReferenceError）');
  const { buildUnitTestPrompt } = load('AIC-051', ['buildUnitTestPrompt']);
  const p = buildUnitTestPrompt('export function add(a, b) { return a + b; }');
  ok(p.includes('function add(a, b)') && p.includes('覆盖率增量'), '待测函数注入且验收条款保留');
});

await T('AIC-054（改动）CI 失败归因模板收进函数', async () => {
  const c = block('AIC-054').code;
  ok(c.includes('function buildFailurePrompt({ log, diffStat })'), '模板收进函数（修前顶层引用 log 报 ReferenceError）');
  const { buildFailurePrompt, trimLog } = load('AIC-054', ['buildFailurePrompt', 'trimLog']);
  const logText = Array.from({ length: 15 }, (_, i) => 'line' + i).join('\n') + '\nERROR boom\ntail';
  const trimmed = trimLog(logText, 80);
  ok(trimmed.includes('ERROR boom') && trimmed.includes('tail') && !trimmed.includes('line0'), '日志裁剪从首个错误前 10 行起截取');
  const p = buildFailurePrompt({ log: 'x\nERROR boom', diffStat: 'src/a.ts +3' });
  ok(p.includes('ERROR boom') && p.includes('src/a.ts +3') && p.includes('isFlaky'), '裁剪后的日志与 diff 摘要注入 prompt');
});

await T('AIC-065（改动）bugfix 回归模板收进函数', async () => {
  const c = block('AIC-065').code;
  ok(c.includes('function buildBugfixTemplate({ repro, rootCause })'), '模板收进函数（修前顶层引用 repro 报 ReferenceError）');
  const { buildBugfixTemplate } = load('AIC-065', ['buildBugfixTemplate']);
  const p = buildBugfixTemplate({ repro: '点击两次提交', rootCause: '未防重' });
  ok(p.includes('点击两次提交') && p.includes('未防重') && p.includes('先红后绿') === false && p.includes('修复前代码上失败'), '复现与根因注入且先红后绿要求保留');
});

await T('AIC-069（改动）多方案模板收进函数', async () => {
  const c = block('AIC-069').code;
  ok(c.includes('function buildOptionsPrompt(requirement)'), '模板收进函数（修前顶层引用 requirement 报 ReferenceError）');
  const { buildOptionsPrompt } = load('AIC-069', ['buildOptionsPrompt']);
  const p = buildOptionsPrompt('做权限系统');
  ok(p.includes('需求：做权限系统') && p.includes('方案C') && p.includes('推荐不成立'), '需求注入且多方案约束保留');
});

H.done(9);
})();
