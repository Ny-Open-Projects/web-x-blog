---
title: [AGT-923] RAG 幻觉率从 12% 降到 3% 的完整案例怎么做
date: 2026-11-17
categories: [AI与Agent]
tags: [前端面试, 面试题, RAG, 幻觉]
type: 面试题
---

## AGT-923：RAG 幻觉率从 12% 降到 3% 的完整案例怎么做

**答**：
- 先归因再动手：badcase 复盘发现 70% 幻觉来自「检索不足时模型硬答」，20% 来自「多源冲突时模型自己挑」，10% 才是纯生成失控——治理重点不在 prompt 措辞。
- 约束生成三件套：system prompt 显式规定「仅基于给定材料」「材料冲突时列出各方说法」；生成时 top_p 收紧；拒答模板固定。
- 答案校验层：抽取答案中的事实句与来源做蕴含校验（小模型打分），不蕴含的句子替换为「未在材料中找到」或整条降级。
- 数字双盲：对时间、金额、百分比做正则抽取后与来源比对，数字类幻觉零容忍。
- 追问钩子：校验层误杀怎么办？——同义改写导致蕴含分偏低，允许「来源同义改写」白名单通道，误杀率控制后再收紧阈值。

```ts
async function guardedAnswer(q, hits) {
  const ans = await llm(genPrompt(q, hits), { temperature: 0.2 });
  const facts = extractFactSentences(ans);        // 含数字/结论的句子
  for (const f of facts) {
    const ok = await entail(f, hits.map(h => h.text));  // 蕴含校验
    if (!ok && !isParaphrase(f, hits)) {          // 同义改写豁免
      return degrade(ans, f);                     // 替换/降级，并计入幻觉率
    }
  }
  // 数字双盲：数字类幻觉零容忍，不走同义改写豁免
  const sources = hits.map(h => normalizeNumbers(h.text));
  const stray = (ans.match(NUM_RE) ?? [])
    .filter(n => !sources.some(t => numberAppears(t, n)));
  if (stray.length) return degrade(ans, `数字未在材料中出现：${stray.join('、')}`);
  return ans;
}
const NUM_RE = /\d+(?:\.\d+)?(?:%|元|万|亿|年|个月|月|天|小时|分钟|秒|个|件|次|人|倍|条|行)?/g;   // 时间 / 金额 / 百分比
// 数字与单位之间的空格不算差异："2024 年" ≡ "2024年"
const normalizeNumbers = (text) =>
  String(text ?? '').replace(/(\d)\s+(?=[%元万亿年月日时分秒个件次人倍条行])/g, '$1');
// 单位可折算成数值比对：来源写 "100000" 也算命中答案里的 "10万"
const UNIT_SCALE = { 万: 1e4, 亿: 1e8 };
function numberAppears(text, token) {
  const m = /^(\d+(?:\.\d+)?)(.*)$/.exec(token);
  if (!m) return text.includes(token);
  const [, num, unit] = m;
  const candidates = [num + unit];
  // 量词差异不算冲突："3个" 与来源 "3" 视为同一数字
  if (!UNIT_SCALE[unit] && unit) candidates.push(num);
  if (UNIT_SCALE[unit]) {
    const scaled = Number(num) * UNIT_SCALE[unit];
    if (Number.isFinite(scaled)) candidates.push(String(scaled));
  }
  return candidates.some(c => {
    const esc = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // 边界匹配：数字前后不能紧邻其它数字字符，
    // 否则答案里的 "24" 会被来源 "2024" 命中，数字幻觉直接放行
    return new RegExp(`(?<![0-9])${esc}(?![0-9])`).test(text);
  });
}
```

