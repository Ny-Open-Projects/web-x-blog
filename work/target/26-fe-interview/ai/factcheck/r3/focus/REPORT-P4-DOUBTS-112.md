# REPORT-P4-DOUBTS-112（g189 组）

## 范围与口径
- 台账行 2150：EXT 7 张 —— ARC-083 / ARC-092 / ARC-126 / ARC-145 / ARC-204 / ARC-205 / ARC-209（依赖 msw/node、recast、@playwright/test、./legacy-sdk、federation 插件等离线不可装，断言以源码核对为准）。
- 台账行 2151：题面原文归收尾。
- 裁决口径：确定缺陷 / 答文与代码不一致 / 评分点宣称未实现 / 事实错误 → 修复；示意简化且自洽 → 不改维持并写理由。

## 逐条裁决

| 卡 | 裁决 | 说明 |
|---|---|---|
| ARC-083 | 不改维持 | SDK 测试策略题，msw/node 为外部依赖（EXT），答文与示意代码自洽，测试分层描述（单测 msw handler / 集成 / E2E Playwright）口径正确 |
| ARC-092 | 台账滞后 | 卡已被提交 31d37eacd（refactor(fe26): 物理删除重复卡 95 张并修正引用）物理删除，全库 find 无匹配、git diff-filter=D 命中该提交；与 JS-048 同批删除 |
| ARC-126 | 不改维持 | Playwright config 示意，配置项（testDir/use/retries/workers/projects）与答文一致，属示意简化自洽 |
| ARC-145 | 不改维持 | 防腐层示意，`./legacy-sdk` 为卡内虚构 EXT 依赖；翻译器职责、魔法数字消化、约束三件套（lint 限制 / 单测 / 调用埋点）自洽 |
| ARC-204 | **修复** | 答文括注「（见 ARC-276 灰度平台）」——ARC-276 全库不存在、git 历史无删除记录，为悬空交叉引用（事实错误），去引用保语义 |
| ARC-205 | 不改维持 | SSR 联邦链路示意（@module-federation/enhanced/runtime EXT），进程级单例 share-scope、buildVersion 缓存失效、水合版本指纹等工程点描述自洽 |
| ARC-209 | 不改维持 | 运行时 hooks 定制示意（EXT），beforeLoadRemote 改写 / afterLoadRemote 上报 / errorLoadRemote 降级的插件协议与 2.0 运行时公开 API 形态一致 |
| 题面 | 无需处理 | 题面原文归收尾批次统一处理 |

## 修复清单
1. **ARC-209**（07-架构与设计）：删除悬空引用「见 ARC-276 灰度平台」→「beforeLoadRemote 里做 CDN 域名改写（按用户就近）与灰度路由；」。ARC-276 卡从未存在（find 无匹配、git 全历史无该文件），同款悬空引用另见 NODE-245（归 g209 批次处理）。

## 不改理由
EXT 依赖卡均为示意自洽：外部包 API 形态与官方文档一致（vite-plugin-federation、@module-federation/enhanced/runtime、msw/node、@playwright/test），无法也不必离线实跑；逻辑分层与工程点描述无内部矛盾。

## 验证
- `scoped_check.js /tmp/touched_g189.txt` → **touched 1 blocks 1 fails 0**
- 转换级冒烟 `/tmp/tg189.mjs`（esbuild：ARC-145 ts 块、ARC-204/205/209 js 块）→ **ALL OK**
