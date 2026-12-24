---
title: [AGT-099] PII 与敏感数据如何处理（输入脱敏 / 输出过滤）？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-099：PII 与敏感数据如何处理（输入脱敏 / 输出过滤）？
**答**：
- 两个方向：输入脱敏（发给第三方模型前把手机号/身份证/邮箱替换为占位符，本地保留映射）、输出过滤（占位符还原或意外泄露拦截）。
- 可逆脱敏：会话内维护「占位符 → 原文」映射，模型输出里的占位符还原成真实值返回给用户本人——数据出了境但形态安全。
- 检测分层：正则（手机号/身份证等强模式）先行，NER 模型兜底（姓名/地址等弱模式）；拿不准的宁可脱敏。
- 日志同样要脱敏：审计与调试日志落库前统一过脱敏管道，否则等于白做。

```typescript
// PII 检测与可逆脱敏。规则按「长模式优先」排：18 位身份证里藏着手机号模式，先跑手机号规则会把身份证啃掉一段
const PII_RULES: { type: string; re: RegExp }[] = [
  { type: 'ID_CARD', re: /\b\d{17}[\dXx]\b/g },
  { type: 'PHONE', re: /\b1[3-9]\d{9}\b/g },
  { type: 'EMAIL', re: /[\w.+-]+@[\w-]+\.[\w.]+/g },
];

// map 可由调用方传入：一次会话里的多条消息共用一张映射表，还原时才找得到
export function maskPII(text: string, map: Map<string, string> = new Map()) {
  let masked = text;
  for (const { type, re } of PII_RULES) {
    masked = masked.replace(re, (m) => {
      const ph = `__${type}_${map.size}__`;
      map.set(ph, m);                              // 占位符 → 原文，会话内可还原
      return ph;
    });
  }
  return { masked, map };
}

export const unmaskPII = (text: string, map: Map<string, string>) =>
  text.replace(/__\w+_\d+__/g, (ph) => map.get(ph) ?? ph);

// 网关集成：入站脱敏 → LLM → 出站还原。
// 历史里的用户消息同样要脱敏：客户端带回的历史是原文，只处理最后一条等于没做
export async function maskedChat(messages: ChatMessage[]) {
  const map = new Map<string, string>();
  const safeMessages = messages.map((m) =>
    m.role === 'user' ? { ...m, content: maskPII(m.content, map).masked } : m);
  const output = await chatOnce(safeMessages);
  return unmaskPII(output, map);                   // 还原给用户本人；发给模型的版本已脱敏
}
// 日志管道统一走 maskPII：审计与调试日志中永不出现原始 PII
```
