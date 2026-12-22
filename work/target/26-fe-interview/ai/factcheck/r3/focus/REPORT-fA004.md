# fA004 精读报告（协议 / 笔试手写批次 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA004.txt`（45 张）
- 实跑初态：ERR 2、EXT 1、OK 41、SYNTAX 1

## 修复（9 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-126 | 心跳判失联条件 `--this.missed >= 2` 从 2 递减永远不成立，`onDead` 不可达 | 改为 `--this.missed <= 0`（初始 2：连续两次超时判失联），仍保持 zod 外部依赖 EXT |
| AGT-1220 | 示例把同一数组同时作为 `log` 与 `qc.invalidate` 收集器，每项写两次，输出与注释不符 | 调用时不再传 `calls` 作 log，`calls` 恢复为 `['order.detail','stats.daily']` |
| AGT-1235 | `to.split('/')[2]` 对 `art://t/a2?v=1` 取到的是 task 段不是 id，所有引用被判悬空 | 用 `^art:\/\/[^/]+\/([^?]+)` 提取 id，悬空/边/环检测恢复正确 |
| AGT-1248 | 先按整预算比例分再 `max(2,n)`，最低保底会把总分配顶出预算（c3+d1 预算 4 → 5 步）；余量回填也未按权重 | 先发 2 步保底，余量按 4:2:1 权重分配，整除余数按复杂度降序回填，并加空列表守卫 |
| AGT-1257 | `updated` 未按路径深度排序（正文要求更新项浅的先重建） | `updated.sort(depth asc)`，plan 的删降序/增升序不变 |
| AGT-1265 | `embedBatch` 内用 `await` 但缺 `async` → SYNTAX | 声明改为 `async function embedBatch` |
| AGT-1267 | 中文正则写成 `/\u4e00-\u9fff/`（缺字符类方括号），汉字永不命中，纯中文被路由成 `en` | 改为 `/[\u4e00-\u9fff]/` |
| AGT-1268 | `pump` 先把 `active++` 再调队首 `tryRun`，后者看到 `active===limit` 又把自己放回队列 → 永久饥饿 + active 泄漏 | `pump` 只弹出并调用 `tryRun`，由 `tryRun` 自己占名额 |
| AGT-1272 | 展示缓冲 `display += text` 无节流，`flush()` 与阈值分支都不做合并，节流/冲刷形同虚设 | 增加 `pending` 缓冲：`pending.length >= 20 || now-lastFlush >= 100` 才并入 display；`flush()` 合并并重置计时；`lastFlush` 初始化为创建时刻 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA004a.js`（9 段 / 42 条）：修前 **通过 19、失败 19**；回写后 **42/42 通过**。
- 行为验证：心跳判据结构、依赖图示例单写+环终止、URI 解析/悬空/环、预算不超支与 5/3/2 分配、updated 浅层优先、async 批量去重与缓存回填、五语种路由、闸门唤醒/队列清空/key 隔离、双写阈值与 flush 合并。
- 修后实跑：`OK 8、EXT 1`（`fA004-verify`，AGT-126 因 zod 仍为 EXT）。

## 其余 36 张未改

- ERR 2 张为示意性外部上下文：`McpServer`(AGT-121，外部 MCP SDK)、`invalidateEvent`(AGT-1234，复用 AGT-1220 的遍历器)。
- EXT 1 张：AGT-126 的 zod 外部依赖（心跳逻辑已修）。
- 余下 OK。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-1210 | 构造参数 `rate` 未使用，实现是并发队列+熔断而非令牌速率桶；需求与评分点口径不一致 |
| AGT-1221 | `getters` 为空时 `rs[0].v` 抛错（空输入边界） |
| AGT-1224 | 需求写「连续 3 次复用且用户负反馈 → 告警」，代码只有连续复用计数、无负反馈入参 |
| AGT-1229 | `import_timeline = ...` 隐式全局赋值（非严格模式可跑） |
| AGT-1251 | 抢占为示意封装：`onPause` 传的是立即 resolve 的桩，运行中后台未真正可暂停 |
| AGT-1253 | `suspects` 返回前去重，但 `rate` 用未去重长度，重复数字会抬高幻觉率 |
| AGT-1254 | required 校验 `t.params[k].required === true && !(k in t.params)` 恒假（k 即来自 params keys），属空校验；需求表述与数据结构不自洽 |
| AGT-1263 | related 超预算截断 `room = budget - used - 10`，room <= 0 时仍会 omitted，极端预算下与「保留集必含每个 related」冲突 |
| AGT-1236 / 1237 | 注释输出与实跑略有出入（1236 注释漏写 soft low；1237 policy 注释 0.926 实际 0.919），代码正确 |
