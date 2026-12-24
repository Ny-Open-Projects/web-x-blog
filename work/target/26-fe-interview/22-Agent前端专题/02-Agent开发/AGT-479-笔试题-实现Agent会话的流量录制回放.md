---
title: [AGT-479] 笔试题——实现流量录制与回放（脱敏录制+确定性回放+对比断言）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-479：手写流量录制回放：请求录制脱敏、mock 回放、响应对比断言

**需求与边界**：
- 输入：生产流量、录制配置；输出：可回放的测试资产。
- 边界要求：① 录制脱敏（请求体 PII 处理后存储）；② 回放确定性：LLM/工具返回用录制 stub 替换（可切换"录制模式"或"回放模式"）；③ 回放断言（结构一致/关键内容一致——不比对全文，LLM 输出有随机性）；④ 采样录制（控存储成本）。

**答**：
```javascript
class TrafficRecorder {
  constructor({ mode = 'record', sample = 0.05, store }) {
    this.mode = mode; this.sample = sample; this.store = store;
  }
  async intercept(req, realCall) {
    if (this.mode === 'record') {
      if (Math.random() > this.sample) return realCall(req);
      const resp = await realCall(req);
      await this.store.save({
        id: uid(), req: redactPII(req),             // 录制脱敏
        resp: redactPII(resp),
        fingerprints: { structure: structOf(resp),
          keywords: extractKeywords(resp) },        // 回放断言依据
      });
      return resp;
    }
    // replay 模式：查 stub（录制存的是脱敏后的请求，这里用同一口径匹配）
    const hit = await this.store.match(redactPII(req));
    if (hit) return hit.resp;
    return realCall(req);                           // 未命中降级真调
  }
  async replayAssertions(session, run) {            // run：按请求执行一轮对话（内部走 intercept 取 stub）
    const results = [];
    for (const t of session.turns) {
      const cur = await run(t.req);
      const base = await this.store.get(t.id);
      if (!base) {                                  // 没有录制基线：这一轮无法断言，按不通过处理
        results.push({ turn: t.id, structureMatch: false, keywordCoverage: 0, missing: true });
        continue;
      }
      results.push({
        turn: t.id,
        structureMatch: structOf(cur) === base.fingerprints.structure,
        keywordCoverage: coverage(base.fingerprints.keywords,
          extractKeywords(cur)),                    // 关键内容覆盖
        // 不比对全文（LLM 输出随机性），比对结构+关键词
      });
    }
    return { pass: results.every(r =>
      r.structureMatch && r.keywordCoverage > 0.8), results };
  }
}
// ---- 录制 / 回放的小工具 ----
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
// 录制脱敏：手机号 / 身份证 / 邮箱 / 密钥换成占位符（请求与响应、嵌套对象与数组都过一遍）
const redactPII = (v) => typeof v === 'string'
  ? v
    .replace(/(?<!\d)(?:\+?86)?1[3-9]\d{9}(?!\d)/g, '[PHONE]')
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[IDCARD]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]')
    .replace(/(sk-|AKIA)[A-Za-z0-9]{16,}/g, '[KEY]')
  : Array.isArray(v) ? v.map(redactPII)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redactPII(x)]))
      : v;
// 结构指纹（序列化后的字符串，可直接比较）：键排序 + 叶子取类型；数组只看元素类型
function structOf(v) {
  const shape = (x) => Array.isArray(x)
    ? [x.length ? shape(x[0]) : 'empty']            // LLM 输出的条数会变，不比长度
    : x && typeof x === 'object'
      ? Object.fromEntries(Object.keys(x).sort().map(k => [k, shape(x[k])]))
      : x === null ? 'null' : typeof x;
  return JSON.stringify(shape(v));
}
// 关键词：英文 / 数字取整词，中文取二字词组
function extractKeywords(resp) {
  const words = [];
  (function walk(v) {
    if (typeof v === 'string')
      for (const t of v.match(/[A-Za-z_]{2,}|\d+(?:\.\d+)?|[\u4e00-\u9fff]+/g) ?? [])
        /^[\u4e00-\u9fff]+$/.test(t)
          ? words.push(...[...t].slice(1).map((c, i) => t[i] + c))   // 中文：相邻两字
          : words.push(t.toLowerCase());
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  })(resp);
  return [...new Set(words)];
}
// 覆盖率：录制时的关键词有多少比例仍出现在当前输出里
const coverage = (base, cur) =>
  base.length ? base.filter(k => cur.includes(k)).length / base.length : 1;
// 用途：压测回放 / 回归对比 / bug 复现（脱敏后可共享）。
```

**评分点**:
- 录制脱敏（PII 处理后存储）+ 采样控制成本。
- 回放 stub 化（LLM/工具确定化）+ 未命中降级真调。
- 断言设计正确：结构+关键词覆盖（不比对全文——LLM 随机性认知）。
- 三用途意识（压测/回归/复现）。
