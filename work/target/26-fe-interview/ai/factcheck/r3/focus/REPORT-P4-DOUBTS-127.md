# REPORT-P4-DOUBTS-127（g204 组）

## 范围与口径
- 台账分配 17 条：MFW-035 / 062 / 263 / 268 / 292 / 345 / 346 / 352 / 361 / 362 / 373、TST-020 / TST-079、VIZ-211 / 222、全组 EXT、跨卡引用/标题。
- 裁决口径：确定缺陷 / 答文与代码不一致 / 评分点宣称未实现 / 事实错误 → 修复；示意简化且自洽 → 不改维持并写理由。

## 逐条裁决

| 台账行 | 卡 | 裁决 | 说明 |
|---|---|---|---|
| 2190 P1 | MFW-035 | 不改（台账滞后） | 台账称评分点 2 说「只清 error state 脏 state 保留」，实卡已写「React 会把整棵子树卸载，清 error 后本来就会重新挂载；retryKey 作为显式保险」——描述与实卡不符，卡现状正确 |
| 2191 P4 | MFW-062 | **修复 2 处** | ① `<supressHydrationWarning>` → `<suppressHydrationWarning>`（tsx 块内拼写正确，仅答文错）；② 「比 18 的『443 行』友好得多」出处不明 → 改为「比 18 的整树 diff 长输出友好得多」 |
| 2192 P4 | MFW-263 | **修复 2 处** | ① 「RSC 不能用 React Context」→「RSC 不能提供 React Context（服务端无实例树共享），但可读取上层 Client Component 提供的 Context」；② 「Action/rgetoe Handler」→「Action/Route Handler」（转写错误） |
| 2193 P3 | MFW-268 | 不改维持 | 配额感知为答句宣称、代码未覆盖（示意）；`cache`/`thirdParty` 示意依赖 |
| 2194 P4 | MFW-292/MFW-345 | 不改维持 | `tier >= 2` 方向题面未定义，沿用原卡约定 |
| 2195 P1 | MFW-345 | 不改（台账滞后） | 台账称答句「延迟个人为期限」语句不通，实卡为「按 caller 白名单延迟下线（关键调用方给宽限期）」——通顺且与代码 autoProposeExtend 逻辑一致 |
| 2196 P4 | MFW-346 | **修复 1 处** | 答句「3 次 2 分钟间隔再判死」需跨次调用计时、代码为连续失败计数 → 对齐口径「连续 3 次失败再判死」 |
| 2197 P4 | MFW-352 | 不改（台账描述错位） | 台账说 ttfbP95/搜索页，实卡是 CPU_BUDGET 表（'/report': null 禁入 SSR 池），无该字段；实卡自洽 |
| 2198 P3 | MFW-361 | 不改维持 | `AbortSignal.any` 需 Node 20.3+（事实正确），示意依赖保留 |
| 2199 P3 | MFW-362 | 不改维持 | `acquireBuildLock` 返回约定与 casWrite 分工自洽 |
| 2200 P4 | MFW-373 | 不改维持 | `claim(key, ttl, fp)` 第三参数已由注释「同时记下请求指纹」解释，为 fpMismatch 比较之必要设计，非缺陷 |
| 2201 P4 | TST-020 | **修复 1 处** | `it.each(...).concurrent` 链式无效 → `it.concurrent.each(...)` |
| 2202 P4 | TST-079 | **修复 3 处** | ① `toBelVisible` → `toBeVisible`；② jest-dom 无 `trimAndCollapse` 选项 → 「整串匹配传正则 `/^...$/`（空白折叠用 `{ trim, collapseWhitespace }` 选项控制）」；③ 语言标记 ```typescript → ```tsx（块含 JSX，scoped_check ts loader 报错暴露）。答句「布尔差异友好」一条实卡表述自洽（toBeDisabled 失败时确实报元素可交互），不改 |
| 2203 P4 | VIZ-211 | **修复 1 处** | 「WebGPU 无硬件 query」不准确 → 「WebGPU 有 occlusion query（GPUQueryType.occlusion，需 occlusion-query 特性），但结果异步读回、赶不上同一帧的剔除决策」。zRange01 near=r2 代码正确（冒烟已验证） |
| 2204 P4 | VIZ-222 | **修复 1 处** | 「八叉树 O(n log)」→「O(n log n)」。bounds 形状为注释内约定，保留 |
| 2205 P4 | 全组 EXT | 不改维持 | 8 张 EXT（next/react-router/zod/vitest/testing-library 依赖）替身断言为离线示意，行为描述与框架公开语义一致 |
| 2206 P4 | 跨卡引用/标题 | 留给终验 | 8 处悬空引用与 frontmatter 箭头标题按台账约定留给全库链接终验批次，本批不动（避免冲突） |

## 修复清单（7 卡 11 处）
1. **MFW-062**：suppressHydrationWarning 拼写；「443 行」改为事实描述
2. **MFW-263**：RSC Context 表述补全；rgetoe → Route
3. **MFW-346**：重试口径对齐代码（连续 3 次失败）
4. **TST-020**：`it.concurrent.each(...)` 修正
5. **TST-079**：toBeVisible 拼写；trimAndCollapse 选项修正；代码块标记 tsx
6. **VIZ-211**：occlusion query 事实修正
7. **VIZ-222**：O(n log n) 补 n

## 验证
- `scoped_check.js /tmp/touched_g204.txt` → **touched 8 blocks 8 fails 0**（ts→tsx 标记修正后全绿）
- 冒烟 `/tmp/tg204.mjs`（7 卡）→ **ALL OK**：
  - MFW-346 桩执行：P0 两连败升级 / P1 三连败升级 / 恢复清零 ✓
  - MFW-352 桩执行：null 路由 deferred / 超 5ms 预算触发 dev warn ✓
  - MFW-373 桩执行：done 重放 42 / running 合并 / claim 执行 ✓
  - VIZ-211 实算：WebGPU 透视矩阵（n=1,f=3）near=[0,0,1,-1]、far=[0,0,-1,3]，视锥内保留、far 外剔除 ✓
  - VIZ-222 实跑：9 对象插入 + 全量查询 9 命中 + 局部查询正确 ✓
  - MFW-035/062：jsx/tsx 转换级 ✓

## 备注
- 冒烟再次暴露 1 个工具级问题：TST-079 代码块含 JSX 却标 ```typescript，已随批修正。
- TST-079 文件存在另一 worker 的并行改动（`checked`→`defaultChecked`），与本批修复无冲突。
