---
title: [ENG-303] 笔试题——实现 eslint-disable 密度审计与豁免清单校验？
date: 2026-11-21
categories: [工程化]
tags: [前端面试, 笔试题, 工程化]
type: 笔试题
---

## ENG-303：手写 disable 审计

**需求与边界**：
- 需求：扫描源码 eslint-disable 注释——① 无原因注释的 disable 违规；② 密度（disable 数/千行）超阈值告警；③ disable 的规则必须仍在豁免清单中（清单外禁用规则 = 违规）；④ 过期豁免检测（豁免带 expiresAt）。
- 边界：① 支持 eslint-disable-next-line / eslint-disable 区间两种形式；② 多规则合并禁用（eslint-disable rule-a, rule-b）逐规则校验；③ 豁免清单按目录 scope 匹配。

**答**：
```javascript
function auditDisables(files, waiverList, { densityThreshold = 1 } = {}) {
  const issues = [];
  const counts = {};
  for (const f of files) {
    const lines = f.content.split('\n');
    let disables = 0;
    let blockStart = -1, blockRules = [], blockReason = false;
    const checkRule = (rule, lineNo, hasReason) => {
      if (!hasReason) issues.push({ file: f.path, line: lineNo, type: 'NO_REASON', rule });
      const waiver = waiverList.find(w => w.rule === rule && f.path.startsWith(w.scope));
      if (!waiver) issues.push({ file: f.path, line: lineNo, type: 'NOT_IN_WAIVER', rule });
      else if (waiver.expiresAt && new Date(waiver.expiresAt) < new Date())
        issues.push({ file: f.path, type: 'WAIVER_EXPIRED', rule });
    };
    lines.forEach((line, i) => {
      if (blockStart >= 0) {                           // 区间形式：区间内每行都计入密度
        if (/eslint-enable/.test(line)) {
          for (const rule of blockRules) checkRule(rule, blockStart + 1, blockReason);
          blockStart = -1; blockRules = [];
        } else {
          disables++;
        }
        return;
      }
      const text = line.replace(/\*\/\s*$/, '');       // 去掉块注释收尾，避免污染规则/原因
      const m = text.match(/eslint-disable(-next-line)?\s+([^*]+?)(?:\s*--\s+(.+))?$/);
      if (!m) return;
      const rules = m[2].trim().split(/[\s,]+/).filter(Boolean);
      const hasReason = Boolean(m[3]?.trim()) || reasonAbove(lines, i);   // 行内或上一行原因
      if (m[1]) {                                      // eslint-disable-next-line
        disables++;
        for (const rule of rules) checkRule(rule, i + 1, hasReason);
      } else {                                         // eslint-disable 区间开始
        blockStart = i; blockRules = rules; blockReason = hasReason;
        disables++;
      }
    });
    if (blockStart >= 0)                               // 区间未闭合：按区间起点校验
      for (const rule of blockRules) checkRule(rule, blockStart + 1, blockReason);
    counts[f.path] = disables / (lines.length / 1000);   // 千行密度
    if (counts[f.path] > densityThreshold)
      issues.push({ file: f.path, type: 'DENSITY_HIGH', value: counts[f.path].toFixed(2) });
  }
  return issues;
}
// 上一行（或上一行注释）是否带 -- 原因说明
function reasonAbove(lines, i) {
  const prev = lines[i - 1] ?? '';
  return /--\s+\S/.test(prev) || /^\s*(\/\/|\/\*)\s*(原因|reason)/i.test(prev);
}
```

**评分点**:
- 两种 disable 形式解析 + 多规则拆分校验。
- 原因检测（行内/上一行）+ 豁免清单三态（存在/过期/越界）。
- 千行密度阈值（ENG-219 的工程化落地）。
- 输出按类型可行动（NO_REASON/NOT_IN_WAIVER/WAIVER_EXPIRED）。
