---
title: [AGT-488] 笔试题——实现多轮工具调用依赖检查（前置条件+缺失参数预检）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-488：手写依赖检查：工具前置条件声明、缺失参数预检、顺序校验

**需求与边界**：
- 输入：计划的工具调用序列、工具前置条件表；输出：可执行性检查结果。
- 边界要求：① 每工具声明前置（requires: {param, fromTool}）；② 预检缺失（前置工具不在序列中或顺序错误→提前报错不浪费调用）；③ 参数来源追踪（上游输出→下游输入的字段映射）；④ 可自动补全的（插入前置调用）给出建议。

**答**：
```javascript
const PRECONDITIONS = {
  send_email: [{ param: 'template', fromTool: 'get_template' },
               { param: 'recipient', fromTool: 'lookup_user' }],
  refund: [{ param: 'orderId', fromTool: 'query_order' }],
};
// 工具产出字段：上游输出 → 下游输入的映射依据
const TOOL_OUTPUTS = {
  get_template: ['template'], query_order: ['orderId'], lookup_user: ['recipient'] };
function checkDeps(sequence) {                    // [{tool, args}]
  const issues = [], fixes = [];
  const seen = new Map();                         // 已执行工具 → 它产出的字段集合
  for (let i = 0; i < sequence.length; i++) {
    const call = sequence[i];
    for (const pre of PRECONDITIONS[call.tool] ?? []) {
      if (call.args?.[pre.param] != null) continue;   // 显式提供则放行
      const produced = seen.get(pre.fromTool);
      if (produced?.has(pre.param)) continue;         // 上游已执行且产出该字段
      const base = { at: i, tool: call.tool,
        missing: pre.param, need: pre.fromTool };
      if (produced)                                 // 上游执行过，但不产出这个字段
        issues.push({ ...base, reason: `${pre.fromTool} 的输出不含 ${pre.param}` });
      else {
        const later = sequence.findIndex((c, j) => j > i && c.tool === pre.fromTool);
        if (later !== -1) {                         // 前置工具在序列里，但排在了后面：顺序错误
          issues.push({ ...base,
            reason: `${pre.fromTool} 在第 ${later} 步才执行（顺序错误，应前移到第 ${i} 步之前）` });
          fixes.push({ moveBefore: i, from: later });
        } else {                                    // 前置工具不在序列里：可自动补全
          issues.push(base);
          fixes.push({ insertBefore: i,
            call: { tool: pre.fromTool, args: {} } });
        }
      }
    }
    // 记录本工具产出字段（供下游依赖）
    const outs = seen.get(call.tool) ?? new Set();
    for (const out of TOOL_OUTPUTS[call.tool] ?? []) outs.add(out);
    seen.set(call.tool, outs);
  }
  return { ok: issues.length === 0, issues,
    suggestedFixes: fixes,                        // 可自动插入 / 前移前置调用
    orderFixed: fixes.length === issues.length }; // 全部问题都能靠调整调用顺序解决
}
```

**评分点**:
- 前置条件表驱动检查：缺失参数、前置未执行、顺序错误三类问题区分。
- 自动补全建议（insertBefore 插入前置调用）——修复而不只报错。
- 工具产出字段追踪（上游输出→下游输入映射）。
- 提前预检（不浪费真实调用成本）。
