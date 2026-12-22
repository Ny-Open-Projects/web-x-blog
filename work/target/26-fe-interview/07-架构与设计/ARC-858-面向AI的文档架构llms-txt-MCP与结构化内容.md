---
title: [ARC-858] 面向 AI 的文档架构：llms.txt、MCP 与结构化内容怎么设计？
date: 2026-12-22
categories: [前端架构]
tags: [前端面试, 面试题, 架构, 文档工程]
type: 面试题
---

## ARC-858：面向 AI 的文档架构：llms.txt、MCP 与结构化内容怎么设计？

**答**：
- 背景：文档读者不再只有人，还有 IDE 助手、Agent 和站内问答。目标是一份内容源，多种消费形态：人读的渲染页、搜索索引、AI 可读的纯文本/分块、可调用的 MCP/检索接口。避免维护两套内容。
- **机器可读产物**（构建期统一生成）：
  - 每页提供干净的 Markdown/纯文本版本（如 `/docs/{version}/{slug}.md`），去掉导航、广告、脚本噪声；
  - 站点级索引 `llms.txt`（标题 + URL + 一句话摘要 + 版本/更新时间），需要全量上下文时提供 `llms-full.txt` 或分片 JSON，但必须控制体积并支持按产品/版本拆分；
  - 结构化清单：`sitemap.xml`、`search-index.json`、页面元数据（owner/updatedAt/version/tags/相关链接）。
- **内容写法面向检索**：标题层级语义化（H2/H3 自包含，不写“这里”“如下”）；每节可独立成块（200-500 token）并带标题路径 + 锚点；关键结论前置；表格/代码块带语言标识；给每页写清摘要与适用版本。这样人类阅读、关键词搜索、向量切块、AI 引用都受益。
- **MCP / 工具接口**：把检索能力暴露成 MCP 工具（如 `search_docs(query, version)`、`fetch_doc(url)`、`list_sections`），返回片段而非整页，带 URL/锚点/版本/更新时间以便引用溯源；文档量大时做按需检索，不要把全站塞进上下文。
- **权限与版本**：AI 检索必须继承文档 ACL（见 ARC-856），内部文档不能进公开索引；旧版本文档默认不进入 AI 检索或标注版本，防止模型拿旧 API 回答新问题；接口返回 `version`、`deprecated` 标记。
- **新鲜度与变更通知**：文档构建成功后更新索引快照版本；支持增量 upsert/删除与内容哈希；可提供变更 feed（新增/更新/废弃 URL）供下游向量库与缓存同步。
- **度量**：AI 引用来源点击率、引用页面准确率/人工抽检、无结果问题清单、答案反馈（有用/无用 + 纠错）回流成文档补写任务；把“AI 答错但文档其实有写”和“文档没写”区分开，前者改内容结构，后者补内容。
- 常见坑：只加一个 `llms.txt` 却内容噪声巨大；整页 HTML 直接喂模型导致 token 爆炸；切块跨标题丢上下文；不更新索引导致模型答旧 API；内部文档被爬进公开向量库。

```javascript
function buildAiManifest(docs) {
  const entries = docs.map(d => ({
    title: d.title,
    url: `/docs/${d.version}/${d.slug}.md`,
    updatedAt: d.updatedAt,
    chunks: d.sections.map(s => ({
      heading: s.heading,
      anchor: s.anchor,
      tokenEstimate: Math.ceil(s.text.length / 2),
    })),
  }));

  const llmsTxt = [
    '# 产品文档',
    '',
    ...entries.map(e => `- [${e.title}](${e.url}) — 更新于 ${e.updatedAt}`),
  ].join('\n');

  return { llmsTxt, manifest: entries };
}

const manifest = buildAiManifest([
  {
    title: '增量构建',
    version: 'v2',
    slug: 'incremental-build',
    updatedAt: '2026-12-20',
    sections: [
      { heading: '原理', anchor: '原理', text: '内容哈希决定缓存 key，依赖图决定重建范围。' },
      { heading: '排障', anchor: '排障', text: '先看 dirty 集合，再看缓存命中日志。' },
    ],
  },
]);
console.log(manifest.llmsTxt);
console.log(JSON.stringify(manifest.manifest[0].chunks));
```

**追问**：
- `llms.txt` 和 MCP 的关系？——`llms.txt` 是静态入口清单，适合模型一次性发现站点结构；MCP 是运行时按需检索/取页工具，适合大站点与私有文档。两者共享同一份结构化元数据与索引。
- 怎么评估 AI 文档效果？——离线评测集（真实问题 → 期望文档片段 + 期望答案要点）测召回率与引用准确率；线上看引用点击、答案反馈、无结果/答错工单；定期对比不同切块/检索策略。
- 文档站要不要主动“屏蔽”AI 爬虫？——按内容策略决定：公开文档通常欢迎并优化机器读取；内部文档靠鉴权隔离而非只靠 robots.txt（robots 不是安全边界）。
