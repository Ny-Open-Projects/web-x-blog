---
title: [AGT-413] 笔试题——实现检索质量门（correct/ambiguous/incorrect 三分支）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-413：手写 CRAG 质量门：评分判级、精炼、回退重检与拒答

**需求与边界**：
- 输入：query、召回文档（含 score）、评估函数（打分 correct/ambiguous/incorrect）、重检与拒答出口；输出：最终证据或拒答。
- 边界要求：① 精炼只保留与 query 相关句子；② 回退 ≤2 次（改写重检+补充检索）；③ 全失败走诚实拒答（带部分已知信息）；④ 低分段子阈值判级（分数+语义双判据）。

**答**：
```javascript
async function cragRetrieve(query, { retrieve, judge, rewrite, webSearch }) {
  const MIN_SCORE = 0.5;                          // 分数判据：低于此分视为弱证据
  let docs = await retrieve(query, 10);
  // 最多回退 2 次（补充检索 + 改写重检），每次回退后的结果都重新判级
  for (let attempt = 0; ; attempt++) {
    // 双判据：分数 + 语义。
    // 语义判据由 judge 给出；分数判据在这里先筛：
    // 一条证据都没到阈值时直接判 incorrect 走外部回退，
    // 否则「语义看着对但证据太弱」也会被当成 correct 放行。
    const strong = docs.filter(d => (d.score ?? 0) >= MIN_SCORE);
    const verdict = strong.length
      ? await judge(query, docs)
      : { grade: 'incorrect', reasons: ['没有证据达到分数阈值'] };
    if (verdict.grade === 'correct')
      return { docs: refine(docs, query), quality: 'high' };
    if (attempt === 2) break;                   // 回退已达上限 → 走拒答
    if (verdict.grade === 'ambiguous') {
      // 精炼 + 补充检索（首次原词，二次改写）
      const q2 = attempt === 0 ? query : await rewrite(query);
      const extra = await retrieve(q2, 5);
      docs = dedupe([...refine(docs, query), ...extra]);
    } else {
      // incorrect：外部补充 + 重检
      // 外部来源默认没有 score，用与 query 的相关度补一个，否则下一轮
      // 分数判据会认为「仍无强证据」而永远走不到 correct
      const external = (await webSearch(query))
        .map(d => ({ ...d, score: d.score ?? relevance(d.text, query) }));
      docs = dedupe([...docs.slice(0, 3), ...external]);
    }
  }
  // 全失败：诚实拒答 + 部分已知信息
  return {
    refusal: true,
    message: '知识库中未找到足够可靠的依据，以下为可能相关的片段（未经充分验证）：',
    partial: docs.filter(d => (d.score ?? 0) > 0.3).slice(0, 2),
  };
}
function refine(docs, query) {                   // 相关句抽取：整篇都不相关的文档直接丢掉
  return docs.map(d => ({ ...d,
    text: d.text.split(/(?<=[。；])/)
      .filter(s => relevance(s, query) > 0.5).join('') })).filter(d => d.text);
}
// 多轮结果合并去重：优先按 id，没有 id 按正文
function dedupe(docs) {
  const seen = new Set();
  return docs.filter(d => {
    const key = d.id ?? d.text;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
// 句子与 query 的相关性（示意）：query 的英文词与中文二元片段被命中的比例
function relevance(s, query) {
  const terms = [...new Set([
    ...(query.toLowerCase().match(/[a-z0-9]+/g) ?? []),
    ...(query.match(/[\u4e00-\u9fa5]+/g) ?? [])
      .flatMap(w => [...w].slice(1).map((_, i) => w.slice(i, i + 2))),
  ])];
  if (!terms.length) return 0;
  const text = String(s ?? '').toLowerCase();
  return terms.filter(t => text.includes(t)).length / terms.length;
}
```

**评分点**:
- 三分支完整：correct 精炼、ambiguous 精炼+补充重检、incorrect 外部回退。
- 回退次数上限 2 且改写递进（首次原词，二次改写）。
- 拒答非裸拒：带低分相关片段并明确标注"未经充分验证"。
- refine 句级相关过滤（证据净化）与 dedupe（多轮合并去重）。
