# REPORT-P4-DOUBTS-92：P4 存疑逐条裁决 第五十九批（g169）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g169 共 **7 条**存疑（R19 EXT 21 张、同块多文件 5 张、工具限制 3 张、R19-063、R19-071/074/133、R19-075、本组题面），位于 `02-框架与业务/`；组文件共 45 张卡。
- 逐条读卡裁决（重点实读 R19-063、071、074、075）：**修复 2 张**（R19-063、R19-075，均为答句/代码口径对齐）；**不改维持 5 条**。无台账滞后。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（2 张）

| 卡片 | 修复点 |
|---|---|
| R19-063 | 答句「子组件挂静态属性要在导出前完成，并用 displayName 便于 DevTools 识别」，代码只做 `Accordion.Item = function Item(...)` 未设置 displayName（答文与代码不一致）→ 代码补 `Accordion.Item.displayName = 'Accordion.Item'`（匿名函数挂静态属性后 DevTools 显示 Unknown，该行即为答句宣称的做法） |
| R19-075 | 答句「observer 只创建一次，不随渲染重建」与实现不符：effect 依赖 `[tryLoad]`，hasMore 变化时 observer 会重建（必要行为，否则闭包拿到旧 hasMore 导致提前停翻页）→ 答句改为「loadMore 用 ref 持最新引用；observer 依赖 tryLoad（随 hasMore 变化重建——闭包必须拿到最新 hasMore，且销毁时 disconnect，重建成本可忽略）」 |

## 3. 不改维持（5 条）

| 条目 | 裁决理由 |
|---|---|
| R19 EXT 21 张 | 外部依赖（@testing-library/react、zustand、@tanstack/react-query、msw、immer 等）离线不可用，上一轮已做断言替身化核对（renderHook/act、builder.query、server.listen、produce 等）。维持 |
| R19-104/106/110/123/363 | 同块多文件为题卡既有写法；硬错误（重复 default/重复声明/裸 JSON）上轮已修，不拆块避免改题面。维持 |
| R19-078/129/363 | 工具限制：`import type` 被 esbuild 擦除、`import.meta.env.DEV` vm 不可执行、jsx 块混 TS 注解——均按源码核对通过。维持 |
| R19-071/074/133 | useLatest 在 render 期间写 ref.current（071/074）与 133 的「渲染期写 ref 是反面教材」为不同粒度的示意：071/074 展示该用户态模式的写法本身，133 讨论并发严格口径的争议。三个示意各有语境，不强行统一口径。维持 |
| 本组题面 | 破折号 9 张为润色项；悬空引用 2 处（R19-060 → R19-061/R19-067 全库无对应卡）归收尾的链接终验统一处理。维持 |

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g169.txt` → `touched 2 blocks 2 fails 0`。
- 实抽代码冒烟（`/tmp/tg169.mjs`，jsx 经 esbuild transform 后以 React stub 执行）：`g169 ALL OK`。要点：R19-063 `Accordion.Item` 为函数且 `displayName === 'Accordion.Item'`；R19-075 jsx 代码转换通过（代码不变）。
- 全库复扫由主会话统一执行（本报告不含）。
