---
title: [ARC-852] 代码与文档同源：monorepo 下 API 文档如何自动生成并与发布联动？
date: 2026-12-22
categories: [前端架构]
tags: [前端面试, 面试题, 架构, 文档工程]
type: 面试题
---

## ARC-852：代码与文档同源，monorepo 下 API 文档如何自动生成并与发布联动？

**答**：
- 核心原则：**文档是代码的派生产物，不是旁路维护的副本**。能机器生成的（API 签名、Props 表、配置项、类型定义、接口示例）不手写；需要人写的（设计动机、迁移指南、最佳实践）放在独立片段里与生成内容拼装。
- 单一事实源分级：
  - TS 组件库/库：TS Compiler API 或 `ts-json-schema-generator` 抽 Props/导出签名 → JSON Schema → Markdown/MDX 渲染。
  - HTTP 接口：OpenAPI 作为契约源（或代码生成 OpenAPI），校验器校验格式与 breaking change。
  - 配置项/环境变量：从 `schema.ts`/zod 定义抽取，避免文档与运行时校验不一致。
- 生成流水线：源码变更 → 抽取器输出 IR（接口模型 JSON）→ 渲染为 MDX/页面区块 → 记入内容图谱与搜索索引；“人工补充区”走独立文件，不被生成器覆盖。
- PR 联动：代码 PR 触发 `docs-impact` 计算受影响文档并自动开文档任务/提醒 owner；生成文档的更新作为同一 PR 的一部分提交，保证合并时代码与文档同版本。门禁检查：API 签名变了但生成文档未更新 → 阻断；breaking change 未走版本/迁移流程 → 阻断。
- 发布联动：文档按库版本构建到对应版本文档路径（如 `/docs/sdk/v2/...`）；npm 发布流水线成功后触发对应版本文档发布，latest 跟随稳定版；文档与包版本号写入同一发布清单，便于回溯。
- 防漂移：定时任务在默认分支重跑抽取器，发现生成物与提交内容不一致即提修复 PR（证明是否存在绕过生成器的手改）；示例代码（doctest/typecheck）进 CI 防止示例过期。
- 反面模式：把整个 `README`/手写 API 表当事实源；生成文档与代码分两个仓库各自发布；生成器只覆盖 happy path，边界与错误码靠口口相传。

```javascript
const RULES = [
  { match: /^packages\/ui\/src\/(.+)\.tsx?$/, docs: ['docs/components/$1.md', 'docs/components/index.md'], checks: ['api-extract', 'example-compile'] },
  { match: /^packages\/sdk\/src\/(.+)\.ts$/, docs: ['docs/sdk/$1.md', 'docs/sdk/changelog.md'], checks: ['api-extract', 'typecheck'] },
  { match: /^openapi\/(.+)\.ya?ml$/, docs: ['docs/api/$1.md'], checks: ['openapi-validate', 'breaking-change'] },
];

function docsImpact(changedFiles) {
  const impacted = new Set();
  const checks = new Set();
  for (const file of changedFiles) {
    for (const rule of RULES) {
      const m = rule.match.exec(file);
      if (!m) continue;
      for (const doc of rule.docs) impacted.add(doc.replace('$1', m[1]));
      for (const c of rule.checks) checks.add(c);
    }
  }
  return { impacted: [...impacted], checks: [...checks], needsDocsUpdate: impacted.size > 0 };
}

console.log(docsImpact(['packages/ui/src/Button.tsx', 'packages/sdk/src/client.ts', 'README.md']));
```

**追问**：
- 生成文档太“机器味”没人读怎么办？——生成部分只放结构化事实（参数表、类型、示例签名），设计取舍/何时使用/常见坑由作者写在覆盖层，并在构建时合并；review 时只审人工补写部分。
- breaking change 怎么自动识别？——对比上一发布版本的 IR（导出符号、参数必填性/类型、响应字段、错误码），命中规则即标 breaking，要求 major 版本并生成迁移指南草稿。
- 生成器自身怎么测？——对固定 fixture 源码跑抽取并快照 IR 与渲染结果；真实仓库上加“生成物一致性检查”，防止抽取器升级造成静默大 diff。
