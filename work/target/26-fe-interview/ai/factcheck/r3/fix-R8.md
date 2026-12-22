# 修复记录 R8（g021/g022）

## 已修
| 组 | 文件 | 改动要点 |
|---|---|---|
| g021 | 13-Rust系构建工具/RBL-865-笔试手写staging差异审计器.md | `mk` 的 main.js hash 由常量 `'h-main'` 改为 `JSON.stringify(env ?? {})`，env 差异才产生 hash 差异；末条 `mk({X})` vs `mk({Y})` 现在真为 `ok:false`。node 实测 6 条全 true |
| g021 | 13-Rust系构建工具/RBL-871-构建器对monorepo依赖图可视化的数据准备.md | 边的写入拆成 `if (!edges.has(o)) edges.set(o, new Set()); edges.get(o).add(target);`，去掉 `\|\|` 短路（原来每个包只记第一条跨包边）。node --check 通过 |
| g021 | 13-Rust系构建工具/RBL-879-笔试手写WS重连退避调度.md | ① 建好 client 后补 `await Promise.resolve();` 冲刷 `tryConnect` 失败微任务（原来同步断言时 `attempts=0`、`scheduled=[]`，下一行直接 TypeError）；② `failCount = 2` → `1`（报告漏项：补微任务后首次重连仍失败，后 4 条自测全 false；改成 1 次失败才与「一次重连成功并重放 1,2」的断言自洽）。node 实测 9 条全 true |
| g021 | 13-Rust系构建工具/RBL-881-笔试手写RUM劣化分桶检测.md | 断言 `drift === '25.0'` → `=== 25`（`+((...).toFixed(1))` 返回数字）。node 实测 8 条全 true |
| g021 | 13-Rust系构建工具/RBL-894-笔试手写CSP哈希清单生成器.md | ① 样例名 `main.h1a2b3c4.js` → `main.a1b2c3d4.js`（`h` 非 hex，原正则排除不掉，导致 current/wide 多一项）；② 删掉 `verifySwitch` 里重复的第二行 `if (!superset(wideCsp, newCsp))`（与「宽覆盖新」同一命题），评分点「三条件」同步改为「两条件」并注明理由。node 实测 7 条全 true |
| g021 | 13-Rust系构建工具/RBL-896-笔试手写预取命中率分析器.md | 不改判定逻辑（命中按规则文字是 URL 精确匹配，改前缀匹配会让 `/shop/*` 全命中断言更偏），改数据+断言：第 1 条 prefetch 由 `/shop/a.js` 改为 `/shop`（与后续 navigate 同 URL，正好演示「url 出现在后续 navigate」）；`hitRate 25.0→28.6`（2/7）、`blog 0.83→0.8`，blog 注释「5/6」→「5 条中 1 命中」。node 实测 7 条全 true |
| g021 | 13-Rust系构建工具/RBL-898-笔试手写离线包闭包校验器.md | fallback 判定由 `fallbacks.has(local)` 改为通配匹配（`**` 结尾按前缀、否则全等），`tiles/**` 才能覆盖 `tiles/3/1.png`。node 实测 7 条全 true |
| g021 | 13-Rust系构建工具/RBL-899-构建器对构建产物的最终一致性守护清单.md | `ALL_DEFENSES` 注册表整体上移到 `DEFENSE_TIERS` 之前，消除 TDZ `ReferenceError`（保留 `Object.keys` 语义）。node --check 通过 |
| g021 | 13-Rust系构建工具/RBL-907-笔试手写依赖年龄与治理阶段判定.md | ① 补豁免过期语义：`const expired = base.exempt?.some(e => e.pkg === p.pkg)`（此处能走到说明 `exemptOf` 未命中，有记录即过期），`isNew = expired \|\| !known`；② controlled 用例 baseline 改 `{ ...baseline, exempt: [] }`，避免 2099 豁免先行短路。node 实测过期用例转 true |
| g021 | 13-Rust系构建工具/RBL-909-笔试手写分包归属与主包超限校验.md | 共享统计改从 `subpkgConfig` 闭包聚合（`for route/pkgs → for graph.closureOf(route) → refPkgs.get(mod).add(pkg)`）；原遍历 `owner` 一模块一归属，`pkgs.size` 恒 1，`'copy'` 分支不可达。node 实测 6 条全 true（`shared-big` 小阈值下归 `copy`） |
