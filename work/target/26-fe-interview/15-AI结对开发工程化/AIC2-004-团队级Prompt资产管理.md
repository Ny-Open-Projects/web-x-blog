---
title: [AIC2-004] 团队的 Prompt 资产怎么管理？和个人记笔记有什么区别？
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC2-004：团队的 Prompt 资产怎么管理？和个人记笔记有什么区别？

**答**：
- 定性：Prompt 是**生产资料**，管理方式要向"代码资产"看齐而不是"文档"——版本化、可评审、可测试、有 owner、有废弃流程。个人笔记的问题是无法复用、无法验证、无人维护。
- 资产分三类：**系统类**（规则文件、代码评审 checklist、CI 生成模板）进仓库版本管理；**任务类**（单次需求的 prompt）用完即弃不沉淀；**模板类**（可参数化的重复任务，如生成组件模板、写单测模板）进内部库统一分发。
- 关键机制一：**参数化模板**。把可变部分显式化（`{{COMPONENT_NAME}}`、`{{REPO_CONVENTIONS}}`），防止复制粘贴时漏改上下文——见笔试 AIC2-009 的模板引擎。
- 关键机制二：**效果验证**。Prompt 改动要像代码一样过"回归"：固定评测集跑分对比（旧版 vs 新版），不达标准不许合并——没有验证的 prompt 优化是玄学。
- 关键机制三：**元数据**。每个模板记录适用场景、失效场景（什么时候不该用）、最后验证日期、owner——失效信息比成功案例更有价值。
- 分发方式：随仓库走（clone 即得）优于中心化文档站，因为代码上下文和 prompt 一起演进，避免"文档说 A 代码是 B"。

```yaml
# 内部模板库的一条资产元数据（prompt 资产 ≠ 笔记的关键）
name: react-component-scaffold
version: 3.1.0
owner: fe-platform
params: [COMPONENT_NAME, PROPS_DESC, STATE_DESC]
contexts:
  use: 新建展示型 React 组件
  avoid: 含复杂异步/动画的组件（模板会误导）
eval:
  dataset: eval/comp-scaffold-v2.jsonl   # 20 个评测用例
  lastRun: 2026-11-25
  score: 0.87                            # 旧版 0.81，改动有据
```

**追问**：
- Prompt 版本漂移怎么防？——模板被引用时锁定版本号（semver），升级走显式 PR。
- 评测集怎么建？——从真实任务抽样 + 历史失败案例，见 AIC2-012 的 A/B 评估器。
