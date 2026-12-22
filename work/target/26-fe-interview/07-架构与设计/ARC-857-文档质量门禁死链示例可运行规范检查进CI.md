---
title: [ARC-857] 文档质量门禁怎么建：死链、示例可运行、规范检查如何进 CI？
date: 2026-12-22
categories: [前端架构]
tags: [前端面试, 面试题, 架构, 文档工程]
type: 面试题
---

## ARC-857：文档质量门禁怎么建：死链、示例可运行、规范检查如何进 CI？

**答**：
- 分层拦截，越靠左越便宜：
  1. **编辑期**（编辑器 lint / pre-commit）：frontmatter 必填字段与类型、文件命名、Markdown 格式（markdownlint）、拼写；秒级反馈，不阻断提交只提示。
  2. **PR 阶段**（CI，改变合并门禁）：构建必须成功；死链与锚点检查（SCN-1315）；代码块语言标注与危险命令（SCN-1322）；示例代码编译/类型检查/可执行 doctest；OpenAPI 规范校验；本地链接与重定向表校验。
  3. **发布后/定时巡检**：外链失效（外链不能进 PR 强阻断，易因第三方波动误杀）、过期文档巡检（SCN-1321）、孤儿页（无入口）、搜索无结果词、404 排行。
- 阻断规则要分级：**必须阻断（error）**——构建失败、站内死链/坏锚点、非法 frontmatter、示例代码编译失败、危险命令未豁免；**警告（warn）**——风格、未知语言标签、TODO 占位、过长页面；**提示（info）**——可访问性建议、图片缺 alt。不要让风格问题把紧急修复卡死。
- 豁免机制：行级/文件级 ignore 注释或配置文件，必须带 `reason` 与 `owner` 和到期时间（如 30/90 天）；豁免本身进代码评审，到期自动重新报错，防止“永久 ignore”腐化。
- Owner 制：每篇文档或目录有 owner（目录默认值 + 文件覆盖），CI 发现其名下文档门禁失败/过期时在 PR 评论 @owner 或自动建单；orphan 文档（无 owner）直接在巡检报告里列为治理项。
- 工具链：Markdown 解析走 AST（remark/mdast）写自定义规则，避免正则误判；示例可运行用独立沙箱 worker（给超时、禁网、资源限制），白名单语言才跑；失败输出定位到文件:行号并支持本地一键复现。
- 度量：门禁通过率、平均修复时长、豁免数量与过期率、死链存量与新增、示例失效率；把“新增问题”与“存量问题”分开统计，存量用巡检逐批清，新增必须拦住。

```javascript
function runGate(results, waivers = [], today = '2026-12-22') {
  const activeWaivers = waivers.filter(w => !w.expiresAt || w.expiresAt > today);
  const blocking = [];
  let warnings = 0;
  let waived = 0;

  for (const r of results) {
    if (r.level !== 'error' && r.level !== 'warn') continue;
    const isWaived = activeWaivers.some(w => w.rule === r.rule && w.file === r.file);
    if (isWaived) { waived++; continue; }
    if (r.level === 'error') blocking.push(r);
    else warnings++;
  }
  return { pass: blocking.length === 0, blocking, warnings, waived };
}

const results = [
  { rule: 'dead-link', file: 'docs/a.md', level: 'error' },
  { rule: 'dead-link', file: 'docs/legacy.md', level: 'error' },
  { rule: 'doctest', file: 'docs/b.md', level: 'error' },
  { rule: 'style', file: 'docs/c.md', level: 'warn' },
  { rule: 'info', file: 'docs/c.md', level: 'info' },
];
const waivers = [
  { rule: 'dead-link', file: 'docs/legacy.md', owner: 'docs-team', reason: '外链临时不可达', expiresAt: '2027-01-15' },
  { rule: 'doctest', file: 'docs/b.md', owner: 'sdk-team', reason: '示例依赖内网服务，待改造', expiresAt: '2026-12-01' },
];
console.log(runGate(results, waivers));
```

**追问**：
- 外链检查为什么不能放 PR 强阻断？——第三方站点抖动、限流、地域网络都会造成误报；应异步缓存检测结果，连续多次失败才在巡检里报，PR 只查站内链接与重定向表。
- 示例代码“可运行”怎么避免成本过高？——分级：纯函数/无外部依赖的 JS/TS 块进沙箱全量跑；依赖网络的示例只做类型检查或 mock；文档内标注 `no-test` 但需要理由与评审。
- 存量问题太多如何开始？——先只拦“新增/修改文件”（基于 diff 范围），同时跑全量报告做基线；按目录设置存量清零目标，owner 认领，避免一次性全量阻断导致团队绕过门禁。
