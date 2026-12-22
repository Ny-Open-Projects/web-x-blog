// TS 断言的小工具（配合 lib/tscheck.js 的真编译器）
// probe(卡号, [[表达式, 期望类型], …])：返回与期望不符的那些；空串 = 全部一致（卡内代码本身有报错时也不为空）
// errs(卡号, [单行语句, …])：每条语句前面加 @ts-expect-error；返回「没报错或报错位置不对」的语句；空数组 = 都如预期报错
// eq(卡号, 表达式, 期望类型)：类型严格相等（Equal）时为 true
const H = require('./hooks.js');
const TC = require('./tscheck.js');
const base = (id) => H.block(id).code.split('\n').length;
const probe = (id, pairs) => {
  const d = TC.diags(id, { extra: TC.expect(pairs) });
  const own = d.filter((x) => x.line <= base(id) + 2).map((x) => `卡内 L${x.line} TS${x.code} ${x.message}`).join('；');
  const bad = d.filter((x) => x.line > base(id) + 2).map((x) => { const p = pairs[x.line - base(id) - 3]; return p ? `${p[0]} ≠ ${p[1]}` : `探针 L${x.line} TS${x.code} ${x.message}`; }).join('；');
  return [own, bad].filter(Boolean).join('；');
};
const errs = (id, stmts) => {
  const d = TC.diags(id, { extra: stmts.map((s) => `// @ts-expect-error\n${s}`).join('\n') });
  return stmts.filter((_, i) => d.some((x) => x.line === base(id) + 1 + 2 * i || x.line === base(id) + 2 + 2 * i));
};
const eq = (id, a, b) => probe(id, [[a, b]]) === '';
// 断言某段追加代码恰好产生 n 条报错
const count = (id, extra, n, opts) => TC.diags(id, { extra, ...opts }).length === n;
module.exports = { probe, errs, eq, count, TC };
