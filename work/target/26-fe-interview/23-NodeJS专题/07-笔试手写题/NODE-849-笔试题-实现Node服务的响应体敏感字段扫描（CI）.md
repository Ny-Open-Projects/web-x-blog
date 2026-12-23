---
title: [NODE-849] 笔试题——实现响应体敏感字段扫描（CI 自动化）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-849：手写敏感扫描

**需求与边界**：
- 需求：响应体敏感扫描（NODE-698/联想-849）——① 测试环境响应捕获（接口测试的响应——SCN-849 抽样）；② 敏感模式扫描（手机号/身份证/密钥——SCN-849 模式库）；③ 归因（响应字段 → schema 定义）；④ CI 门禁（未脱敏响应阻断——OPS-289）。
- 边界：① 测试数据的真实性（真实感测试数据——非 "test123"）；② 模式库更新（新敏感类型——SCN-849）；③ 报告的修复指引（哪个字段哪个接口）。

**答**：
```javascript
const PATTERNS = [
  { name: 'phone', re: /(?<!\d)1[3-9]\d{9}(?!\d)/, mask: 'phone' },   // 前后不能再接数字：不然 13 位时间戳、身份证号里也能截出一段
  { name: 'idcard', re: /(?<!\d)\d{17}[\dXx](?!\d)/, mask: 'idcard' },
  // 密钥类：字段名像密钥、值又是一长串。对象按「键名 + 值」判（解析以后键和值是两个字符串，光靠正则对不上），纯文本按正则判
  { name: 'secret', re: /(api[_-]?key|secret)['":\s]*[\w-]{20,}/i, keyRe: /^(api[_-]?key|.*secret|access[_-]?token|password)$/i, minLen: 20, mask: 'hidden' },
];
// 深层扫描（嵌套 / 数组）：path 是字段路径，报告里指到具体字段
function scanDeep(node, p, path = '$', hits = []) {
  if (typeof node === 'string') { const m = node.match(p.re); if (m) hits.push({ path, match: m[0] }); }
  else if (Array.isArray(node)) node.forEach((v, i) => scanDeep(v, p, `${path}[${i}]`, hits));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) {
    if (p.keyRe && p.keyRe.test(k) && typeof v === 'string' && v.length >= p.minLen) hits.push({ path: `${path}.${k}`, match: v });
    else scanDeep(v, p, `${path}.${k}`, hits);
  }
  return hits;
}
const parseBody = (body) => { try { return typeof body === 'string' ? JSON.parse(body) : body; } catch { return body; } };
async function scanResponses(e2eCapture) {
  const issues = [];
  if (!e2eCapture.length) issues.push({ api: '*', path: '$', pattern: 'NO_CAPTURE', fix: 'E2E 没抓到任何响应：门禁不能空跑通过' });
  for (const resp of e2eCapture) {                      // E2E 响应捕获（SCN-849 抽样）
    const body = parseBody(resp.body);
    for (const p of PATTERNS) {
      const hits = scanDeep(body, p);                 // 深层扫描
      hits.forEach(h => issues.push({
        api: resp.route, path: h.path, pattern: p.name, sample: h.match,
        fix: `schema 标记 ${p.mask}或加 redact（NODE-646）` }));   // 修复指引
    }
  }
  return { issues, gate: issues.length === 0 ? 'PASS' : 'BLOCK' };   // CI 门禁（OPS-289）
}
// CI：E2E 测试捕获响应 → 扫描 → 门禁（挂在测试框架的 afterAll 上）；不过就把逐条问题抛出来，别只给一个断言失败
function sensitiveScanGate(captured) {
  return afterAll(async () => {
    const r = await scanResponses(captured);
    if (r.gate !== 'PASS') throw new Error(`敏感字段扫描未通过（${r.issues.length} 处）：\n` + r.issues.map(i => `${i.api} ${i.path} [${i.pattern}] → ${i.fix}`).join('\n'));
  });
}
```

**评分点**:
- E2E 响应捕获扫描（真实响应——SCN-849）。
- 模式库 + 修复指引（联动）。
- 深层扫描（嵌套/数组）。
- CI 门禁（OPS-289 跑数据）。
