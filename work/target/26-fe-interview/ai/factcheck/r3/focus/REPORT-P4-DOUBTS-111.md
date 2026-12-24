# REPORT-P4-DOUBTS-111：P4 存疑逐条裁决 第一百一十一批（g188）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g188 共 **2 条**存疑（ARC-041 EXT、本组题面），位于 `06-算法与手写/` 与 `07-架构与设计/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 0 张；不改维持 2 条**（ARC-041 为外部依赖离线不可用；题面复扫无悬空引用、无尾部章节残留，破折号属全库规范）。无台账滞后。
- 本批无修改文件，`/tmp/touched_g188.txt` 为空，按 SOP 跳过局部语法校验（与 g144/g178 同例）；实抽冒烟覆盖 ARC-041 代码块与组内引用复扫，`ALL OK`。

## 2. 修复清单

无（本批无修复）。

## 3. 不改维持（2 条）

| 卡片 | 裁决理由 |
|---|---|
| ARC-041 | **EXT，不改**：依赖 `single-spa`、`qiankun` 离线不可用；卡片本身无误。用桩核对注册参数：single-spa `registerApplication({ name:'app-trade', app, activeWhen:['/trade'], customProps })` + `start()`；qiankun `registerMicroApps([{ name, entry:'//trade.corp.com', container:'#subapp', activeRule:'/trade', props }])` + `start({ sandbox:{ experimentalStyleIsolation:true }, prefetch:'all' })`，答文「single-spa 是内核、qiankun 补齐 HTML Entry/沙箱/样式隔离/预加载」与代码一致 |
| 本组题面 | 破折号属全库排版规范留待统一处理；复扫组内 45 张卡：无悬空跨卡引用（`SHA-256` 为算法名非卡号）、无尾部章节残留，不改 |

## 4. 验证

- 局部语法校验：本批无修改文件，未跑 `scoped_check.js`（0 touched）。
- 实抽代码冒烟（`/tmp/tg188.mjs`，TS 块 esbuild 转译 + single-spa/qiankun/System 桩）：
  - ARC-041：两套注册调用各 1 次，name/activeWhen/entry/container/activeRule/prefetch 与卡片一致，`start` 被调用 2 次（single-spa 一次、qiankun 带 sandbox/prefetch 一次）。
  - refs-scan：遍历 active 库（排除 `_archive-20261123` 与 `ai`）核对组内 45 张卡编号引用与章节标题，悬空 0、残留 0。
- 结果：`ALL OK (2 groups: ARC-041, refs-scan)`。
- 本批未改任何卡片文件，仅新增本报告；未执行任何 git 写操作，未跑全库扫描。
