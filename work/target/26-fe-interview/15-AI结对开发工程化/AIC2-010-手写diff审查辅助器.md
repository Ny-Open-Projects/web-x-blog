---
title: [AIC2-010] 笔试：手写 diff 审查辅助器（LCS 行级 diff + 风险行标记）
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 笔试题, AIC]
type: 笔试题
---

## AIC2-010：手写 diff 审查辅助器

**需求**：评审 AI 生成代码时需要一个辅助器，标记高风险改动。实现 `reviewDiff(oldLines, newLines)`：
1. **行级 diff**：基于 LCS（最长公共子序列）算法，输出 `[{type: 'same'|'add'|'del', line}]`，顺序为 del 前置于 add（同位置先删后加）。
2. **风险行标记**：diff 结果中 type 为 add/del 的行，若命中风险模式则加 `risk: true` 与 `reason`：
   - 删除 `catch` 块内容 / 新增空 catch（吞异常）；
   - 新增行包含 `eval(`、`child_process`、`innerHTML`、`dangerouslySetInnerHTML`；
   - 删除 `await`（调用点从异步变同步，容易引入时序 bug）；
   - `==` 判断的删除或新增（宽松比较）。
3. 返回 `{ hunks, summary }`：hunks 为标记后的 diff 数组；summary 统计 `{ added, deleted, risky }`。
4. 风险模式匹配用预编译正则数组（常量 `RISK_PATTERNS`），方便扩展。

**边界说明**：任一输入为空数组时全部为 add/del；LCS 复杂度 O(m×n)，两输入总行数超过 5000 直接返回 `{hunks: null, summary: {skipped: true}}`（超大 diff 不做精细 diff）。

```javascript
const RISK_PATTERNS = [
  { re: /catch\s*\([^)]*\)\s*\{\s*\}/, reason: '空 catch 吞异常', side: 'add' },
  { re: /\beval\s*\(/, reason: 'eval 动态执行', side: 'add' },
  { re: /innerHTML|dangerouslySetInnerHTML/, reason: '不安全 DOM 写入', side: 'add' },
  { re: /child_process/, reason: '进程执行权限', side: 'add' },
  { re: /[^=!<>]==[^=]/, reason: '宽松相等比较', side: 'both' },
  { re: /\bawait\b/, reason: 'await 变更，注意时序', side: 'del' },
];

function riskOf(line, type = 'both') {
  for (const p of RISK_PATTERNS) {
    if (p.side && p.side !== 'both' && p.side !== type) continue;
    if (p.re.test(line)) return p.reason;
  }
  return null;
}

// 标出旧文本中属于 catch 块的行（含 catch 头与块内语句），用于识别「删除 catch 块内容」
function catchBlockLines(lines) {
  const marks = new Set();
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/\bcatch\b/);
    if (!m) continue;
    let depth = 0, opened = false;
    for (let j = i; j < lines.length; j++) {
      const src = j === i ? lines[j].slice(m.index + 5) : lines[j];
      for (const ch of src) {
        if (ch === '{') { depth++; opened = true; }
        else if (ch === '}') depth--;
      }
      if (j === i || opened) marks.add(j);
      if (opened && depth <= 0) break;
    }
  }
  return marks;
}

function reviewDiff(oldLines, newLines) {
  const m = oldLines.length, n = newLines.length;
  if (m + n > 5000) return { hunks: null, summary: { skipped: true } };

  // LCS 动态规划
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = oldLines[i] === newLines[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const oldCatch = catchBlockLines(oldLines);
  // 回溯生成 diff：同位置先 del 后 add
  const hunks = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      hunks.push({ type: 'same', line: oldLines[i] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      hunks.push(mark('del', oldLines[i], oldCatch.has(i)));
      i++;
    } else {
      hunks.push(mark('add', newLines[j++]));
    }
  }
  while (i < m) hunks.push(mark('del', oldLines[i], oldCatch.has(i++)));
  while (j < n) hunks.push(mark('add', newLines[j++]));

  const summary = hunks.reduce(
    (s, h) => {
      if (h.type === 'add') s.added++;
      if (h.type === 'del') s.deleted++;
      if (h.risk) s.risky++;
      return s;
    },
    { added: 0, deleted: 0, risky: 0 }
  );
  return { hunks, summary };

  function mark(type, line, inCatch = false) {
    const reason = riskOf(line, type) || (type === 'del' && inCatch ? '删除 catch 块内容' : null);
    const h = { type, line };
    if (reason) { h.risk = true; h.reason = reason; }
    return h;
  }
}
```

**评分点**：
- LCS DP 表构建与回溯方向（比较 dp[i+1][j] 与 dp[i][j+1] 决定先 del 还是 add）。
- del 前置于 add 的输出顺序（与 git diff 习惯一致）。
- 风险模式预编译正则数组、del 行也要标记（删除 await 是核心风险场景）。
- 超大 diff 短路返回 skipped（性能意识）。
- summary 统计正确、Uint16Array 省内存加分。

**变体与延伸**：
- 变体 1：输出聚合 hunk（连续变更行合并为一个带上下文 3 行的块）。
- 变体 2：忽略纯空白变化的 diff（`-w` 模式），讨论对 AI 生成代码审查的意义。
- 追问：为什么 del 的风险行比 add 的更值得看？——删保护代码往往是 AI"简化"引入的回归源。
