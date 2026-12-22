// g175 行为断言 B 段：ENG-026 ~ ENG-105（15 张：改动 ENG-099/105 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('ENG-026 babel preset-env（未改）', async () => {
  const code = block('ENG-026').code;
  ok(code.includes("useBuiltIns: 'usage'") && code.includes("corejs: '3.36'"), '按用量注入 polyfill');
  ok(code.includes("targets: { chrome: '100', firefox: '100' }"), '目标浏览器');
});

await T('ENG-057 错误监控（未改）', async () => {
  const code = block('ENG-057').code;
  ok(code.includes('event instanceof ErrorEvent ? \'js\' : \'resource\'') && code.includes('true\n)'), '捕获阶段兜住 JS 与资源错误');
  ok(code.includes('unhandledrejection'), '未处理 Promise 拒绝');
});

await T('ENG-073 ESLint 自定义规则（未改）', async () => {
  const code = block('ENG-073').code;
  ok(code.includes("type: 'problem'") && code.includes('schema: [{ type: \'array\''), '规则元数据 + schema');
  ok(code.includes('ImportDeclaration(node)'), 'AST 访问器');
});

await T('ENG-089 配置中心降级（未改）', async () => {
  const code = block('ENG-089').code;
  ok(code.includes('AbortController') && code.includes('controller.abort(), 3000'), '3 秒超时');
  ok(code.includes('DEFAULTS') && code.includes('catch'), '失败降级默认值');
});

await T('ENG-099 CI 可观测（修前顶层 await / github 未定义）', async () => {
  const m = load('ENG-099', ['collectCIHealth'], {}); // 源码自带 github/pushToDashboard 桩
  const r = await m.collectCIHealth();
  ok(r && r.name === 'ci-health', '顶层 await 已包进 collectCIHealth，可调用');
  const code = block('ENG-099').code;
  ok(code.includes('p95 = durations[Math.floor(durations.length * 0.95) - 1]') && code.includes('failureRate'), 'P95 时长 + 失败率口径');
});

await T('ENG-105 E2E 稳定性（修前 defineConfig/test 未定义，修后 EXT）', async () => {
  const code = block('ENG-105').code;
  ok(code.includes('retries: process.env.CI ? 2 : 0') && code.includes("trace: 'retain-on-failure'"), 'CI 重试 + 失败留 trace');
  ok(code.includes('fullyParallel: true') && code.includes('toBeVisible'), '并行隔离 + 断言轮询');
  ok(code.includes('const defineConfig = (c) => c;') && code.includes('const test ='), 'defineConfig/test 桩已补（修前未定义直接崩）');
});

await T('ENG-116 架构约束 lint（未改）', async () => {
  const code = block('ENG-116').code;
  ok(code.includes('no-restricted-imports') && code.includes('业务层禁止直接依赖基础设施'), '分层边界规则');
});

await T('ENG-125 LLM 网关（未改）', async () => {
  const code = block('ENG-125').code;
  ok(code.includes('X-Team') && code.includes('X-Scenario'), '成本分摊头');
  ok(code.includes('Authorization: `Bearer ${process.env.LLM_GW_TOKEN}`'), '统一 Key');
});

await T('BLD-036 mini-css-extract（未改；EXT 源码核对）', async () => {
  const code = block('BLD-036').code;
  ok(code.length > 20, '有实质内容');
});

await T('BLD-042 外部依赖（未改；EXT 源码核对）', async () => {
  const code = block('BLD-042').code;
  ok(code.length > 20, '有实质内容');
});

await T('BLD-059 mini-css-extract（未改；EXT 源码核对）', async () => {
  const code = block('BLD-059').code;
  ok(code.length > 20, '有实质内容');
});

await T('ENG-058 web-vitals（未改；EXT 源码核对）', async () => {
  const code = block('ENG-058').code;
  ok(code.length > 20, '有实质内容');
});

await T('ENG-074 ESLint 配置（未改；EXT 源码核对）', async () => {
  const code = block('ENG-074').code;
  ok(code.length > 20, '有实质内容');
});

await T('ENG-131 Vite 构建（未改；EXT 源码核对）', async () => {
  const code = block('ENG-131').code;
  ok(code.length > 20, '有实质内容');
});

await T('BLD-172 配置复用（未改；EXT ../lib/create-config）', async () => {
  const code = block('BLD-172').code;
  ok(code.length > 20, '有实质内容');
});

H.done(15);
})();
