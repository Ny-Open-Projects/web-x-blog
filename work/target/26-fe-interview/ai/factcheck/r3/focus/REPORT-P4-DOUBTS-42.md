# REPORT-P4-DOUBTS-42：P4 存疑逐条裁决 第四十一批（g119）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g119 共 **9 条**存疑（覆盖 MFW-456/459/462/466/476/483/487/611 与 MFW-614/682 合并条；组文件 45 张卡，全部位于 `14-全栈元框架` 目录）。
- 逐条读卡裁决：**确定缺陷修复：8 张卡**（MFW-456、MFW-459、MFW-462、MFW-466、MFW-476、MFW-483、MFW-487、MFW-611）；**不改/维持通过：2 张**（MFW-614、MFW-682，tsx 块为面试题示意片段，逐条推演核对逻辑正确）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg119.mjs`），覆盖 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| MFW-456 | 答文签名为 `deriveTimeouts(tree, { root = 8000 } = {})`，实现是 `deriveTimeouts(node, parentLeft, issues)`（无 root 默认、无 `issues` 出口）；答文「子预算 = min(自身默认, 父剩余 × ownShare%)」但实现完全没有 `ownShare`；`minPathOf` 用 `Math.min(0, ...children)` 使子链耗时恒贡献 0（预算冲突检测漏报）；根节点无 `default` 时默认吃掉 200ms 整棵预算 → 对齐答文签名 `deriveTimeouts(tree, { root = 8000, issues = [] } = {})`；`kidsOf` 同时支持 `children` 数组与对象；`minPathOf = cost + 最短子链（无子则 0）`；`walk` 支持 `ownShare`（默认 100%，budget = min(default, floor(parentLeft × share%))），根节点未声明 default 时仅占自身 `cost`；冲突检测 `cost + Σ 子链最小必要耗时 > parentLeft` → `issues.push({ at, issue: 'impossible', need, budget })` |
| MFW-459 | 记录被 `push` 立即 emit 后 `lines` 清空，续行若在下一个 chunk 到达（记录边界恰在行尾）则因 `lines` 为空被丢弃；`push` 返回条数而非答文所述本轮完整记录数组；`flush` 抛普通 `Error` 而非 `TruncatedFlightError` → 引入 `TruncatedFlightError` 类；重写解析器：`buf` 存半行、`cur` 保存当前记录（直到下个记录头或 `flush` 才落盘），续行跨 chunk 仍归属当前记录；`push` 返回本轮确认完整的 `[{ id, body }]` 并回调 `onRecord`；`flush` 先校验残缺缓冲抛 `TruncatedFlightError`（带 `rest`），再收尾最后一条记录并返回；兼容 CRLF |
| MFW-462 | BroadcastChannel 不回投发送方：中标标签 `postMessage(result)` 自己收不到，本标签 promise 永不 resolve；`elected` 只在收到 `< TAB` 的 claim 时置位，后到更小 TAB 无法改变已选结果；`swr` 过期时直接等刷新结果，未实现答文/评分点要求的「先回 stale 再后台刷新」 → 本地写回 `applyResult`（写 mem + 清 inflight + 唤醒本标签等待者），中标者先本地落缓存再广播 result；过期命中改为立即返回旧值并后台 `refresh`；广播新增 `run`（有人已发起 → 让位等结果）与 `result/error` 处理（全标签写回/同命运 reject）；`waiters` 集中管理 resolve/reject；`timer.unref?.()` |
| MFW-466 | 正则规则只特判 `/blog/` 前缀分支，且 `rule.replace('/blog/', '/blog/')` 是无操作替换、`new RegExp(rule)` 未锚定（`/blog/2024/extra` 会误匹配），其它路径的正则规则（如 `/post/(?<id>\\d+)`）落入段分支按字面比较无法匹配 → 删除 `/blog/` 特判；`tryMatch` 对不含 `:` 且含正则元字符（`\\ ( ) [ ] { } ^ $ | + ?`）的规则按 `^rule$` 整路径锚定匹配，命名组返回值对象、无名捕获组按序号回落；非法正则 catch 返回 null 不把异常抛进每请求路径；字面量含 `.` 不误判为正则 |
| MFW-476 | `setTimeout(() => inflight.delete(key), deadline)` 把绝对时间戳当延迟（≈1.7e12 ms），inflight 实际永不清理：窗口外调用永远搭旧车（结果永久陈旧 + Map 泄漏），与答文「10ms 窗口内合并」语义不符 → `inflight` 存 `{ promise, timer }`，`windowMs` 毫秒后清理（identity 比对防误删新 entry）；窗口内搭车复用同一 promise；首调立即发车不攒批；`fetcher` 同步抛错也转 rejection；失败 `p.catch` 立即清 inflight 且 `clearTimeout`；`timer.unref?.()` |
| MFW-483 | 读己之写判断 `(lag[best] ?? 0) >= writeTs` 把副本滞后毫秒数与写入时刻 epoch 直接比较（量纲不一致，任何真实 lag 都远小于 epoch 恒不成立或恒成立） → 改为同量纲比较：`elapsed = Date.now() - writeTs`，`lag > elapsed`（或写入时间在未来 `elapsed < 0`）才回落 primary，否则副本已追平可读；答文同步改为「副本滞后（ms）大于写入至今已过时间（now − ts）」 |
| MFW-487 | `rebuild` 默认是空实现（注释「默认空实现」），`rebuildShell(route)` 未给出；`drain` 无 try/catch/finally：单路由重建抛错后 `draining` 永久为 true、队列卡死，且 `enqueue` 里未 await 的 `drain()` 产生 unhandledRejection → 新增 `rebuildShell(route)`（有 `renderShell` 用新 HTML，否则重发布现有壳，保持幂等），构造器 `rebuild ?? ((r) => this.rebuildShell(r))`；`drain` 用 try/finally 复位 `draining`，单路由异常记入 `errors` Map、保持 `valid=false`、继续下一条；成功则 `valid=true` 并清错误 |
| MFW-611 | `hasPageBelow` 计算 `root._hasPageBelow` 后从未消费（死代码）；答文「每节点聚合 children 的 page/layout 计数」与实现（沿路径聚合 `hasLayout/hasPage` 并取 `sizeKB` 最大值）不一致；孤段粒度未言明 → 删除 `hasPageBelow` 与 `root._hasPageBelow`；答文改为沿路径聚合口径，并明确孤段按节点粒度逐节点报告（`/admin` 与 `/admin/ghost` 各一条，与自测 8 条一致） |

## 3. 不改 / 维持通过（2 张）

- **MFW-614（不改）**：台账备注「tsx 块含 TS 类型与 `{ ... }` 占位（伪码 by design），node --check 不适用——逻辑推演核对」。逐条核对答文：SSR 时区陷阱（server/client 时区差、相对时间水合 mismatch、构建期固化时间）、正确姿势（timestamp 为源/客户端格式化、显式 tz 来源优先级 cookie > geo IP > UTC）、追问钩子（时间流动性导致相对时间必然 mismatch，解为 suppress + client 更新 或绝对时间）均与 tsx 示例口径一致，示例为面试题示意片段，维持不改。
- **MFW-682（不改）**：同样为面试题 tsx 示意片段。核对：RSC 无状态不可 memo（缓存由 Data Cache/Full Route Cache 承担）、Flight 反序列化每次新对象引用导致 client `memo` 浅比较失效、解法为自定义 `propsAreEqual` 值比较或 client 内部 store selector——逻辑与示例一致，维持不改。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（MFW-456 root 总预算/ownShare 上限/children 数组与对象/minPath 递归累加报 impossible（root=100 时 need=120 原实现漏报为 60）/兄弟累加 need=130/预算内不报；MFW-459 半行缓冲/记录头确认前不落盘/跨 chunk 续行不丢/flush 收尾与 `TruncatedFlightError` 带 rest/空行跳过/CRLF/onRecord 次数；MFW-462 假 BroadcastChannel 不回投发送方：更小 TAB 中标、大 TAB 让位不请求、result 广播使 B 写回且中标者本地 resolve、SWR 过期先回 stale 后刷新缓存、同 key in-flight 复用；MFW-466 尾斜杠归一化/段数精确/`:param` 与 `:path*`/`!` 排除顺序无关/命名组与整路径锚定（`/blog/2024/extra` 不命中）/非 `/blog` 正则/无名组序号/含点字面量/非法正则不抛；MFW-476 窗口内同 promise 单次 fetch/窗口内已 resolve 仍搭车/窗口到期后重新发车/失败立即清并恢复/同步抛错传播；MFW-483 写必主/健康副本/全摘 degraded/读己之写 lag>已过时间回主、lag≤已过时间读副本、header 形态、未来时间戳保守回主；MFW-487 指纹幂等/invalidate 标记失效+默认 rebuildShell 重建/renderShell 新 html/无 renderShell 重发布/单路由失败不毒化队列且 draining 复位/errors 记录；MFW-611 卡片自测 6 个断言全 true（findings.length===8）、`_hasPageBelow` 已移除、孤段 /admin 与 /admin/ghost 各一条、空树与正常路由无 findings、heavy/deep 独立且首段不算深嵌套）：`ALL OK`。
- 精确提交本批 8 张卡 + 本报告，未带入工作区其他未提交改动。
