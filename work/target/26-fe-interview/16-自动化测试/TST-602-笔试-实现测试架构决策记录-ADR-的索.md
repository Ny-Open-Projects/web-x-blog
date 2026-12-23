---
title: [TST-602] 笔试：实现测试架构决策记录（ADR）的索引与检索工具
date: 2026-11-23
categories: [自动化测试]
tags: [前端面试, 笔试题, TST]
type: 笔试题
---

## TST-602：笔试：实现测试架构决策记录（ADR）的索引与检索工具

**题目**：输入 ADR 数组 {id,title,status,supersededBy,tags,body}。实现 search(keyword,{status,tag}) 返回按相关度排序且标记 superseded 的列表；chain(id) 返回替代链，需防环。

**答**：
- ADR 用 id + status（proposed/accepted/superseded）+ supersededBy 表达演进，检索时必须标出已被取代的记录。
- 相关性按标题/标签/正文加权求和（标题 ×3 > 标签 ×2 > 正文 ×1，标题命中权重最高），按字面量计数（忽略大小写），不把关键词当正则。
- chain(id) 沿 supersededBy 正向追踪替代链，需防环。

```javascript
class ADRIndex {
  constructor(list) { this.map = new Map(list.map(a => [a.id, a])); }
  search(kw, { status, tag } = {}) {
    const q = String(kw ?? '').trim().toLowerCase();
    const count = (text) => {                    // 按字面量统计命中次数（忽略大小写，关键词含 ( [ + 等不会抛错）
      if (!q) return 0;                          // 空关键词得分为 0，不靠 match('') 凑分
      const s = String(text || '').toLowerCase();
      let n = 0, i = 0;
      while ((i = s.indexOf(q, i)) !== -1) { n++; i += q.length; }
      return n;
    };
    return [...this.map.values()]
      .filter(a => !status || a.status === status)
      .filter(a => !tag || (a.tags || []).includes(tag))
      .map(a => ({ a, score: count(a.title) * 3
        + (a.tags || []).reduce((s, t) => s + count(t), 0) * 2
        + count(a.body) }))
      .filter(x => x.score > 0 || !q)
      .sort((x, y) => y.score - x.score)
      .map(x => ({ ...x.a, score: x.score,
        superseded: !!x.a.supersededBy }));
  }
  chain(id) {
    const out = [], seen = new Set();
    let cur = this.map.get(id);
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id); out.push(cur.id);
      cur = cur.supersededBy && this.map.get(cur.supersededBy);
    }
    return out;
  }
}
```

**评分点**：
- 状态语义正确，superseded 标记无遗漏
- 相关度加权合理（标题 > 标签 > 正文）
- 替代链追踪且不死循环
- 每个方法职责单一、可单测
