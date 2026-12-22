const fs = require('fs');
const H = require('../lib/hooks.js');
const { ok, T, load, block, L } = H;

const IDS = [
  'AIC-201', 'AIC-202', 'AIC-203', 'AIC-204', 'AIC-205', 'AIC-206', 'AIC-207', 'AIC-208',
  'AIC-209', 'AIC-210', 'AIC-211', 'AIC-212', 'AIC-213', 'AIC-214', 'AIC-215', 'AIC-216',
  'AIC-217', 'AIC-218', 'AIC-220', 'AIC-221', 'AIC-222', 'AIC-223', 'AIC-224', 'AIC-225',
  'AIC-226', 'AIC-227', 'AIC-228', 'AIC-229', 'AIC-230', 'AIC-231', 'AIC-232', 'AIC-233',
  'AIC-234', 'AIC-235', 'AIC-236', 'AIC-237',
];

(async () => {
await T('fA019 全量：36 张 JS 块去除残留尾行 r 且均可加载', async () => {
  const COMMENT_ONLY = new Set(['AIC-203', 'AIC-210', 'AIC-212', 'AIC-220']);
  for (const id of IDS) {
    const code = block(id).code;
    ok(!/\nr[ \t]*\n?$/.test(code), `${id} 仍残留独立尾行 r`);
    if (COMMENT_ONLY.has(id)) {
      ok(code.split('\n').filter(l => l.trim()).every(l => l.startsWith('//')), `${id} 应为纯 JS 注释块`);
      continue;
    }
    let err = '';
    try { load(id); } catch (e) { err = String((e && e.message) || e); }
    ok(err === '', `${id} 加载失败：${err}`);
  }
});

await T('AIC-219 markdown 块去除残留尾行 r', async () => {
  const txt = fs.readFileSync(L.find('AIC-219'), 'utf8');
  ok(!/\nr\n```/.test(txt), 'AIC-219 markdown 围栏内仍残留独立 r 行');
  ok(txt.includes('# migration-period.mdc') && txt.includes('React 18→19'), 'AIC-219 示例内容保留');
});

await T('AIC-222/227/229/233 提示词块包为模板字符串且原文完整', async () => {
  const p222 = load('AIC-222', ['prompt']).prompt;
  ok(p222.includes('你是架构评审员') && p222.includes('violatingImport') && p222.includes('`import type`'),
    'AIC-222 评审提示词保留分层规则与 JSON 输出要求');
  const p227 = load('AIC-227', ['prompt']).prompt;
  ok(p227.includes('Redux→Zustand') && p227.includes('至少对比一个替代方案'), 'AIC-227 迁移评审维度保留');
  const p229 = load('AIC-229', ['prompt']).prompt;
  ok(p229.includes('默认选择最简单的可行方案') && p229.includes('最多输出 5 条高危发现'), 'AIC-229 反模式约束保留');
  const p233 = load('AIC-233', ['prompt']).prompt;
  ok(p233.includes('parseCoupon(input)') && p233.includes('toBeDefined'), 'AIC-233 单测提示词要求保留');
});

await T('AIC-203/210/212/220 非 JS 说明块注释化后保持语义', async () => {
  const c203 = block('AIC-203').code;
  ok(c203.includes('// docs/standards/*.md') && c203.includes('node scripts/sync-rules.js')
    && c203.includes('git diff --exit-code'), 'AIC-203 单一事实源同步脚本思路保留');
  const c210 = block('AIC-210').code;
  ok(c210.includes('// rule-metadata 示例') && c210.includes('globs: ["src/**/*.tsx"]')
    && c210.includes('motivation: PR#1243'), 'AIC-210 rules 元数据示例保留');
  const c212 = block('AIC-212').code;
  ok(c212.includes('// server-rules.mdc') && c212.includes('Node.js BFF 层')
    && c212.includes('server/dal'), 'AIC-212 前后端规则隔离示例保留');
  const c220 = block('AIC-220').code;
  ok(c220.includes('规则表述风格对比') && c220.includes('color.text.primary')
    && c220.includes('aria-label'), 'AIC-220 规则表述对比保留');
});

await T('AIC-235 测试示意：注入依赖后可执行并断言部分失败不污染数据', async () => {
  const { partialImportTest } = load('AIC-235', ['partialImportTest']);
  ok(typeof partialImportTest === 'function', 'AIC-235 导出测试函数而非顶层 it/expect');
  let handler = null;
  const passed = [];
  let dbCount = null;
  let rowsResult = null;
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const expect = (actual) => ({
    toEqual: (exp) => { if (!eq(actual, exp)) throw new Error(`toEqual 失败: ${JSON.stringify(actual)} vs ${JSON.stringify(exp)}`); passed.push('toEqual'); },
    toBe: (exp) => { if (actual !== exp) throw new Error(`toBe 失败: ${actual} vs ${exp}`); passed.push('toBe'); },
  });
  const pending = [];
  const it = (name, fn) => { pending.push(fn()); };
  const server = { use: (h) => { handler = h.h; } };
  const http = { post: (path, h) => ({ path, h }) };
  const HttpResponse = { error: () => ({ error: true }), json: (o) => ({ json: o }) };
  const importRows = async (rows) => {
    const out = { succeeded: [], failed: [] };
    for (const row of rows) {
      const res = await handler({ request: { json: async () => ({ row }) } });
      if (res.error) out.failed.push({ row, retryable: true });
      else out.succeeded.push(row);
    }
    rowsResult = out;
    dbCount = out.succeeded.length;
    return out;
  };
  const db = { rows: { count: async () => dbCount } };
  await partialImportTest({ it, expect, server, http, HttpResponse, importRows, db });
  await Promise.all(pending);
  ok(pending.length === 1 && passed.length === 3, 'AIC-235 测试体执行并完成 3 个断言');
  ok(eq(rowsResult.succeeded, [1, 3]) && eq(rowsResult.failed, [{ row: 2, retryable: true }]),
    'AIC-235 部分失败返回 succeeded [1,3]');
  ok(dbCount === 2, 'AIC-235 失败行未污染已成功数据');
});

await T('AIC-236/237 测试示意：修复非法展括号并注入依赖可执行', async () => {
  const c236 = block('AIC-236').code;
  ok(!c236.includes('{...}'), 'AIC-236 移除省略号伪语法 {...}');
  const { checkSaveBehavior } = load('AIC-236', ['checkSaveBehavior']);
  const calls236 = [];
  const expect236 = (actual) => ({
    toHaveBeenCalledWith: (arg) => calls236.push(['calledWith', arg]),
    toBe: (arg) => { if (actual !== arg) throw new Error('status 断言失败'); calls236.push(['toBe', arg]); },
  });
  await checkSaveBehavior({
    expect: expect236, mockSave: () => {}, repo: { find: async () => ({ status: 'paid' }) }, id: 1,
  });
  ok(calls236.length === 2 && calls236[1][1] === 'paid', 'AIC-236 正反例断言均可执行');

  const { snapshotGovernanceExample } = load('AIC-237', ['snapshotGovernanceExample']);
  const calls237 = [];
  const expect237 = () => ({
    toMatchSnapshot: () => calls237.push('snapshot'),
    toBeEnabled: () => calls237.push('enabled'),
    toHaveTextContent: (t) => calls237.push('text:' + t),
  });
  const screen = { getByRole: () => ({}), getByTestId: () => ({}) };
  snapshotGovernanceExample({ expect: expect237, container: { innerHTML: '<div/>' }, screen });
  ok(calls237.length === 3 && calls237[0] === 'snapshot' && calls237[2] === 'text:¥129.00',
    'AIC-237 快照反例与语义断言正例均可执行');
});

H.done(6);
})();
