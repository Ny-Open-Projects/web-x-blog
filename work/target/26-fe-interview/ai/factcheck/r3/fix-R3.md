# fix-R3 修复记录

> 修复工程师：general-purpose-24。逐条先读卡片确认问题成立再改；已修项 `js/javascript` 代码块全部过 `node --check`，用例逻辑另用 node 实测（JSX/TS 豁免）。

## g008（9 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ZSM-517-atomFamily-缓存与生命周期 | 正文签名 `atomFamily(paramCreator, atomCreator)` → `atomFamily(atomCreator, areEqual?)`（与下文示例及 Jotai 实际 API 一致） |
| 2 | ZSM-528-乐观更新对账器 | `applyOptimistic` 改为 `mutate` 前先取切片快照 `const prevSlice = { [opKey]: get()[opKey] }`，避免存活引用；实测 reject 后 `{likes:0,views:100}`、confirm 后 `{likes:0,views:103}` |
| 3 | ZSM-531-命令栈撤销重做 | 用例注释按「同 label 500ms 合并」语义改写：首次 undo 得 `'报名表'`，再次 undo 得 `['name','phone']`（node 实测） |
| 4 | ZSM-540-IM多端已读游标 | 末行注释 `// 0：两端都到 3` → `// 1：本端仍停在 2`（min 游标为 2） |
| 5 | ZSM-536-URL状态同步 | `writeQuery` 遍历改为白名单 `Object.keys(DEFAULTS)`，不再把 `update` 函数写进 URL |
| 6 | ZSM-543-归一化store | 外键取值 `record[fk]` → `record[\`${fk}Id\`]`；同步把报错文案改为 `dangling ${fk}Id=` 以对上用例注释；实测抛 `dangling authorId=ghost on comment` |
| 7 | ZSM-546-向导步骤守卫 | `progress()` 注释 `0.75` → `0.33`（completed 仅由 tryComplete 累加 info，1/3） |
| 8 | ZSM-553-状态录制回放器 | `replay`/`replayUntil` 改为应用录制参数 `{...e.args, __replayed: e.name}`（函数型 updater 走 `__fn` 保护）；实测 `replayUntil` 得 `{n:2,__replayed:'inc'}` |
| 9 | ZSM-562-路径压缩器 | `push` 的 `next` 改为从新状态取变更后值（新增 `getPath`）；`at` 改按 index 过滤 `(from, index]` / `(index, from]`，兼容 compact 后数组位移；实测 `at(2)`/`at(4)`/`compact(4)` 后 `at(5)` 全部符合注释 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无 |

## g011（14 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | ZSM-671-Redux订阅与useSyncExternalStore接线 | 默认比较器说明改为 `refEquality`（`===`），并注明 shallowEqual 需显式传入 |
| 2 | ZSM-672-原子化库批量通知器 | 依赖过滤条件改为仅 `if (!depsChanged) continue`（原 `&& !changed.has(atom)` 恒假，过滤失效）；用例注释 `// 1` → `// 2`（两订阅者均在变更集内，node 实测 2） |
| 3 | ZSM-678-购物车结算校验器 | 用例注释按实测改为 3 个错误码（`total=5000` 等于门槛，不产生 THRESHOLD）与 3 条建议 |
| 4 | ZSM-681-评论树状态引擎 | `add` 去掉 `if (parentId)` 外壳，根节点也写入 `children` 索引（`null` 键）；并补上折叠锚点 `回复1(2)▸` 一行输出注释 |
| 5 | ZSM-690-快捷键作用域栈 | `parseBinding` 改为 `pop()` 末段为键名、其余为修饰；非 Mac 平台 `mod` 映射到 ctrlKey；模拟 Mac 实测 Enter/mod+k/输入态豁免均符合注释 |
| 6 | ZSM-696-presence引擎 | 把节流断言与 `p.destroy()` 放进 30ms 之后的定时器（原先同步 destroy 先清掉 throttle，update 计数为 0）；实测输出 1/1/0 |
| 7 | ZSM-704-状态矩阵用例生成器 | 用例注释按实测改为 `{12,6,6,6,0}`、`cases.length=6`，并说明 loading=true 的 6 组被第二条约束全剪 |
| 8 | ZSM-707-store测试重置守护 | `afterEach` 先 `guard.snapshotAll('after')` 再 `assertClean`（原来 after 快照不存在，`Object.entries(undefined)` 抛 TypeError） |
| 9 | ZSM-710-fixture场景工厂 | `product({ price: 2000, ...(o.p2 ?? {}) })`，让场景 override 覆盖默认价；实测 `price` 输出 0/0 |
| 10 | ZSM-721-漏斗聚合分析器 | `dwellP50: 40` → `50`；顺带修 `const prevReachedIds` → `let`（原代码每次 analyze 都抛 `Assignment to constant variable`，用例根本跑不完） |
| 11 | ZSM-729-二维码登录状态机 | mock 改为 `createQr` 依次产出 qr1/qr2、`qrStatus` 回显请求 id；用例加 `intervalMs:20` 并等待 200ms；实测 `valid qr1 → regenerating → valid qr2 → scanned → confirmed` |
| 12 | ZSM-732-WS降级链 | ① `tryWs` 改为单次握手 + 三次失败才降级（去掉 `\|\| true`）；② 轮询由「清定时器后空 setInterval」改为 `setTimeout` 自续排，退避/成功重置真正生效（桩测：降级到 polling 后按 5s 续排） |
| 13 | ZSM-742-通知聚合引擎 | `unread()` 注释 `// 3` → `// 1`（聚合组数）；`reported` 断言放进 600ms 后的 setTimeout（500ms 去抖，同步读为 null） |
| 14 | ZSM-749-文件版本树冲突裁决 | `forked` 计数注释改 `// 2`（v2/v3 同父不同枝）；删除 try 外那行重复 `resolve(...,'keep-both')`（已 committed，未捕获抛错会中断脚本） |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 无 |
