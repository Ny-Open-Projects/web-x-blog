---
title: [AGT-410] 笔试题——实现 LLM-as-judge 评分器（防位置/长度偏差）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-410：手写 judge 评分器：rubric 结构化、交换顺序去偏差、双人投票

**需求与边界**：
- 输入：样本 {query, output, baseline}、rubric（维度+分值+锚定示例）；输出：各维度分数+胜出判定。
- 边界要求：① A/B 交换顺序各评一次取均值（去位置偏差）；② rubric 含长度惩罚项（去长度偏差）；③ 两个异源 judge 取中位；④ 输出含分数依据（不可只给分）。

**答**：
```javascript
async function judge({ query, output, baseline, rubric, judges }) {
  // 单次评审：给答案A、答案B逐维度打分(1-5)并附依据
  async function oneJudge(J, a, b) {
    const r = await J({ prompt: `按 rubric 给答案A、答案B逐维度打分(1-5)并给依据，只输出 JSON：
      {"A":{"维度名":{"score":分值,"reason":"依据"}},"B":{...}}
      rubric: ${JSON.stringify(rubric)}
      注意：答案长度不作为加分项（rubric 已含简洁维度）。
      问题: ${query}\n答案A: ${a}\n答案B: ${b}`,
      temp: 0 });
    const parsed = parseScores(r);                // 校验输出格式与依据存在
    for (const side of ['A', 'B'])
      for (const d of rubric)
        if (!Number.isInteger(parsed?.[side]?.[d.name]?.score) || !parsed[side][d.name].reason)
          throw new Error('缺少依据');
    return parsed;
  }
  // 同一方在同一 judge 下的两份评分：分数取均值，依据都保留
  const merge = (runs) => Object.fromEntries(rubric.map(d => [d.name, {
    score: runs.reduce((s, r) => s + r[d.name].score, 0) / runs.length,
    reasons: runs.map(r => r[d.name].reason) }]));
  // 交换顺序评两次（A/B 互换），两次结果都还原成 output / baseline 再合并，去位置偏差
  async function swapped(J) {
    const [ab, ba] = await Promise.all([
      oneJudge(J, output, baseline), oneJudge(J, baseline, output)]);
    return { output: merge([ab.A, ba.B]), baseline: merge([ab.B, ba.A]) };
  }
  const first = await swapped(judges[0]);
  const second = await swapped(judges[1]);       // 异源 judge 同样交换顺序
  // 双 judge 取中位（两个 judge 即均值）；分数依据随结果输出，不是只给分
  const sides = Object.fromEntries(['output', 'baseline'].map(side => [side,
    Object.fromEntries(rubric.map(d => [d.name, {
      score: (first[side][d.name].score + second[side][d.name].score) / 2,
      reasons: [...first[side][d.name].reasons, ...second[side][d.name].reasons],
    }]))]));
  const avg = Object.fromEntries(['output', 'baseline'].map(side => [side,
    rubric.reduce((s, d) => s + sides[side][d.name].score, 0) / rubric.length]));
  return { scores: sides.output, baselineScores: sides.baseline, avg,
    win: avg.output > avg.baseline ? 'output'
      : avg.output < avg.baseline ? 'baseline' : 'tie',
    audit: { swapped: true, judges: judges.length } };
}
// 解析 judge 输出：接受对象、{text} 或 JSON 字符串，截取首个 {...}
function parseScores(r) {
  const raw = typeof r === 'string' ? r : r?.text ?? JSON.stringify(r);
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('judge 输出不是 JSON');
  return JSON.parse(m[0]);
}
// rubric 示例：[{name:'事实性',desc:'...'},{name:'简洁性',
//   desc:'冗长扣分：超过需求篇幅酌情-1'}]
```

**评分点**:
- 交换顺序双评+合并去位置偏差；rubric 显式含长度惩罚去长度偏差。
- 双异源 judge 取均值/中位，judge 输出强制带依据（缺依据报错）。
- rubric 结构化（维度+锚定），分数可按维度归因。
- 温度 0 与输出格式校验，工程化意识完整。
