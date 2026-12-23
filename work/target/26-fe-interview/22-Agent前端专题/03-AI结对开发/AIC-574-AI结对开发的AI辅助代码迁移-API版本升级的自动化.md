---
title: [AIC-574] AI 辅助 API 版本升级自动化
date: 2026-11-22
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC-574：AI 辅助 API 升级自动化

**答**：
- AI 辅助 API 升级（v1→v2）：1) **影响面分析**（API 变更 → 受影响的调用点（AI 扫描代码库——找出所有调用旧 API 的位置 RBL-946 推理链）；2) **自动迁移**：AI 生成迁移代码（旧 API → 新 API 的适配代码——RBL-666 配置翻译的代码版）；3) **迁移验证**：迁移前后行为一致（RBL-667 双栈对拍——旧 API 输出 = 新 API 输出）；4) **渐进迁移**：共存期（v1 + v2 同时可用——逐文件迁移——RBL-541 Pages→App 的 API 版）。
- AI 迁移的准确性：1) **映射表驱动**（API 映射表（旧方法名 → 新方法名 + 参数变化）——AI 按映射表迁移（确定性高）；2) **AI 补充**：映射表未覆盖的变更 → AI 推断（置信度标注——低置信进人工清单 RBL-666 哲学）；3) **迁移测试**：迁移后的代码跑同测试集（RBL-685 双包一致性）。
- 追问钩子：为什么「API 升级的 AI 迁移」需要「映射表优先 + AI 兜底」？——映射表 = 确定性迁移（旧方法名 → 新方法名的精确映射——AI 不会搞错）；AI 兜底 = 非确定性的迁移（映射表没覆盖的复杂变更——AI 推断但有幻觉风险）；「映射表优先的哲学」= 确定性优先（RBL-932 codemod 的哲学）：确定性规则能做的不让 AI 猜——AI 只处理规则无法表达的复杂变更。

```typescript
// API 升级的迁移管线：映射表能确定性迁移的交给映射表，映射表管不了的留给 AI / 人工
type Mapping = {
  newApi: string;
  args?: (argsSource: string) => string;   // 实参的确定性改写规则：拿到实参原文，返回新实参原文
  manual?: string;                         // 需要改逻辑：不自动迁移，只登记原因
};
const API_MAPPING: Record<string, Mapping> = {
  'oldApi.getUser': { newApi: 'newApi.fetchUser', args: a => `{ userId: ${a.trim()} }` },   // id → userId
  'oldApi.list':   { newApi: 'newApi.paginate', manual: 'page/limit → cursor 需要重写分页逻辑' },
  'oldApi.delete': { newApi: 'newApi.remove' },
};
// 取第 open 位那对括号里的实参范围 [start, end)；括号配平、跳过字符串，取不到返回 null。
// 局限：模板字符串里的 ${}、正则字面量不处理
function argRange(code: string, open: number): [number, number] | null {
  let depth = 0, quote: string | null = null;
  for (let i = open; i < code.length; i++) {
    const c = code[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      if (--depth === 0) return [open + 1, i];
    }
  }
  return null;
}
function migrateAPICalls(code: string, mapping: Record<string, Mapping>) {
  const unmigrated: { api: string; reason: string }[] = [];
  let migrated = 0;
  let result = code;
  for (const [old, spec] of Object.entries(mapping)) {
    // 完整标识符匹配：oldApi.list 不能命中 oldApi.listAll
    const re = new RegExp(`(?<![\\w$])${old.replace(/\./g, '\\.')}(?![\\w$])`, 'g');
    const hits = result.match(re)?.length ?? 0;
    if (spec.manual) {                              // 逻辑改不了：只登记，不动代码
      for (let i = 0; i < hits; i++) unmigrated.push({ api: old, reason: spec.manual });
      continue;
    }
    let out = '', last = 0;
    for (let m; (m = re.exec(result));) {
      const start = m.index, end = start + m[0].length;
      out += result.slice(last, start); last = end;
      migrated++;                                    // 按调用点计数
      if (!spec.args) { out += spec.newApi; continue; }
      const open = end + result.slice(end).match(/^\s*/)![0].length;
      const range = result[open] === '(' ? argRange(result, open) : null;
      if (!range) {                                  // 不是直接调用（被当值传递、可选调用…）：实参改不了
        out += spec.newApi;
        unmigrated.push({ api: old, reason: '不是直接调用，实参需要人工改' });
        continue;
      }
      out += spec.newApi + result.slice(end, range[0]) + spec.args(result.slice(range[0], range[1])) + ')';
      last = range[1] + 1;
    }
    if (last) { out += result.slice(last); result = out; }
  }
  // AI 兜底：映射表没覆盖的旧 API 引用——AI 推断，低置信进人工清单
  const prefixes = [...new Set(Object.keys(mapping).map(k => k.split('.')[0]))];
  const reLeft = new RegExp(`(?<![\\w$])(${prefixes.map(p => p.replace(/\./g, '\\.')).join('|')})\\.(\\w+)`, 'g');
  for (const m of result.matchAll(reLeft)) {
    const api = `${m[1]}.${m[2]}`;
    if (!Object.hasOwn(mapping, api)) unmigrated.push({ api, reason: '映射表未覆盖——AI 推断，低置信进人工清单' });
  }
  return { code: result, migrated, unmigrated };
}
```
