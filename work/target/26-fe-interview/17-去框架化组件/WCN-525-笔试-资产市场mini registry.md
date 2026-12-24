---
title: [WCN-525] 元素资产市场的「依赖解析 + 按需打包 + 版本锁定」如何实现？
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 面试题, WCN]
type: 面试题
---

## WCN-525：元素资产市场的「依赖解析 + 按需打包 + 版本锁定」如何实现？

**答**：
- 结论：registry 维护元素依赖图，按入口元素解析传递依赖，生成锁定版本的打包清单。
- 依赖解析：DFS 遍历 deps，检测循环依赖并报错；同名多依赖取满足所有区间的版本。
- 版本锁定：输出 lock 文件（tag → 精确版本 + URL），保证构建可复现。
- 追问：如何处理 peer 依赖由宿主提供而非打包？（答：标记 external，不进入打包清单）

```javascript
function resolveDeps(entries, catalog) {
  const ranges = new Map(), visiting = new Set(), order = [], done = new Set();
  function visit(name, range) {
    const list = ranges.get(name) || [];
    if (!list.includes(range)) list.push(range);  // 同名多依赖：区间全部累计
    ranges.set(name, list);
    if (visiting.has(name)) throw new Error('循环依赖: ' + name);
    if (done.has(name)) return;
    const meta = catalog[name]; if (!meta) throw new Error('未找到: ' + name);
    done.add(name); order.push(name);
    if (meta.external) return;                    // peer 由宿主提供
    visiting.add(name);
    (meta.deps || []).forEach(d => visit(d.name, d.range));   // 子依赖区间一并收集
    visiting.delete(name);
  }
  entries.forEach(e => visit(e.name, e.range));
  // 收集完全部约束后再定版：同名多依赖取满足所有区间的版本
  const out = new Map();
  for (const name of order) {
    const meta = catalog[name];
    if (meta.external) continue;
    const v = pickVersion(meta.versions, ranges.get(name));
    if (!v) throw new Error(`版本冲突: ${name} 无满足 ${ranges.get(name).join(' & ')} 的版本`);
    out.set(name, v);
  }
  return Object.fromEntries(out);                 // lock 文件
}
function parseSemver(v) { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v)); return m ? m.slice(1).map(Number) : [0, 0, 0]; }
function cmpSemver(a, b) { const x = parseSemver(a), y = parseSemver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
function satisfies(v, r) {
  const range = String(r ?? '*').trim();
  if (range === '*' || range === '') return true;
  const [maj, min, pat] = parseSemver(v);
  if (range.startsWith('^')) { const b = parseSemver(range.slice(1)); return maj === b[0] && (min > b[1] || (min === b[1] && pat >= b[2])); }
  if (range.startsWith('~')) { const b = parseSemver(range.slice(1)); return maj === b[0] && min === b[1]; }
  return String(v) === range;
}
function pickVersion(versions, ranges) {           // 满足所有区间的最高版本
  const rs = Array.isArray(ranges) ? ranges : [ranges];
  const hits = (versions || []).filter(v => rs.every(r => satisfies(v, r)));
  return hits.sort(cmpSemver).pop();
}
```
