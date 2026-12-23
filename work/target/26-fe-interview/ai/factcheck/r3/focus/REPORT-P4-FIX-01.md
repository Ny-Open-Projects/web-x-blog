# REPORT-P4-FIX-01：P4 硬缺陷修复 + 真缺失引用清零

日期：2026-12-23

## 1. P4「未标注需人工读」1229 条处置

- 台账 `closure/doubts-triage.tsv` 中 P4 共 1229 行，其中卡片条目 1168 行（其余为「本组题面」「题面（未改）」等汇总备注）。
- 按硬缺陷信号（未声明 / 未定义 / ReferenceError / 空操作 / 未实现 / 恒为 / 永久 pending / 自相矛盾 / 不生效 / 未 await / NaN / 死代码 等）筛出 **190 条**。
- 本轮逐条核对并修复 **42 张卡**（全部为可定位、可验证的确定错误；其余硬缺陷条目多为「伪代码骨架缺跨卡 helper」，按示意保留并记录，不计为错误）。

### 修复清单（42 张）

| 分区 | 卡片 | 修复点 |
|---|---|---|
| 06-算法与手写 | ALG-340 | 排队项无 `readyAt` 字段致排序 NaN → 改 FIFO 注释与实现一致 |
| 06-算法与手写 | HW-042 | `cleanupQueue` 从未 push、`flush` 空操作 → 收集到队列后微任务统一 flush |
| 06-算法与手写 | HW-108 | `report` 未声明 → 构造器注入 `report` 回调 |
| 06-算法与手写 | HW-235 | 构造器缺 `store`；`evict` 先写回再删且只淘汰未脏块（async） |
| 06-算法与手写 | HW-251 | `this.rev` 未初始化；冲突重试统一用 `res.rev` |
| 06-算法与手写 | HW-318 | 排队者无唤醒 → 入队预约 `#scheduleTick`，`tick` 连续唤醒 |
| 06-算法与手写 | HW-367 | 命中条件改 `c.text === text`，修正与评分点自相矛盾 |
| 06-算法与手写 | HW-396 | RTL 分支改 `\u2067`(RLI)，LTR 用 `\u2066`(LRI) |
| 07-架构与设计 | ARC-078 | `order` 未声明；注册时按全量插件拓扑排序 + 依赖查全量 |
| 12-状态管理新范式 | ZSM-447 | 改 `store.subscribe` 监听，action 内部 `set` 不再绕过 |
| 12-状态管理新范式 | ZSM-635 | 补 `async`、`Promise.resolve()`、JSX 围栏与分号 |
| 12-状态管理新范式 | ZSM-687 | 删除未声明 `activity_start` 赋值 |
| 12-状态管理新范式 | ZSM-698 | XState v5 用 `assign` 递减 countdown |
| 12-状态管理新范式 | ZSM-720 | 改 `snapshot.getMeta()` 兼容取 meta |
| 12-状态管理新范式 | ZSM-779 | 用例 `await` emit 后再读 `.ok` |
| 12-状态管理新范式 | ZSM-852 | 注入 `api.seize`（未注入抛错），用例补 stub |
| 13-Rust系构建工具 | RBL-199 | 定义 `exec`（spawn 封装）+ 失败重试 1 次 |
| 13-Rust系构建工具 | RBL-483 | `require` 改 `import fs from 'node:fs'` |
| 13-Rust系构建工具 | RBL-597 | 再平衡前懒建 `shared` 池，防 `undefined.push` |
| 13-Rust系构建工具 | RBL-757 | 自测补「无 priority 但多变体」样本并断言 attrs[4] |
| 13-Rust系构建工具 | RBL-825 | 补 `roleOf` 推断（entry/initial/async） |
| 13-Rust系构建工具 | RBL-829 | `selfHeal` 形参补 `rebuild` 注入 |
| 14-全栈元框架 | MFW-109 | 缓存键只含声明过的依赖输入，注释与实现一致 |
| 14-全栈元框架 | MFW-424 | 重写损坏代码块：签名/变量名/30d/数组索引等 |
| 14-全栈元框架 | MFW-612 | 补构造器注入 state；改用 hibernation `getWebSockets()` + attachment |
| 14-全栈元框架 | MFW-662 | Fastly body 字段改 `surrogate_keys` |
| 14-全栈元框架 | MFW-668 | 改 `NextResponse.next({ request: { headers } })` 写请求头 |
| 14-全栈元框架 | MFW-677 | 断言改 `routerLog.some(x => x[0] === 'back')` |
| 16-自动化测试 | TST-123 | 取消函数按 handler 引用精确定位 |
| 17-去框架化组件 | WCN-536 | `confirmedVersion` 未定义 → `base: confirmed` |
| 17-去框架化组件 | WCN-554 | 无匹配分支时清理并返回，防 `hit.build` TypeError |
| 22-Agent前端专题 | AIC-653 | `Date.now()` 改注入 `deps.now()` |
| 23-NodeJS专题 | NODE-731 | `remain` 声明并初始化，catch 分支归零 |
| 01-语言与基础 | H5-332 | 首屏 hero 图 `loading="eager"`，与正文一致 |
| 01-语言与基础 | H5-380 | FCP 改 PerformanceObserver(paint) 异步采集 |
| 01-语言与基础 | H5-376 | 并发数使用 `this.concurrency` |
| 01-语言与基础 | WEB-500 | 补 `DEFAULTS`，实现三级降级链（新鲜→stale→默认） |
| 01-语言与基础 | WEB-606 | 构造器接收 `fetcher`；连续 3 次失败才退避 |
| 02-框架与业务 | FRP-347 | 声明 `bc`；401 重放加 `retried` 上限 |
| 03-场景实战 | SCN-594 | `params` 补 `quiz`；轮换排除最近两次 |
| 03-场景实战 | SCN-743 | 首步 users=0 的除零防御 |
| 03-场景实战 | SCN-846 | 未注册类型走默认 5min 阈值；JSX 围栏修正 |

### 保留未改（硬缺陷条目中的非确定项，共 148 条）

- 伪代码骨架卡（PER-5xx/6xx/7xx、OPS/ENG/BLD 系列、DP-5xx、AV-1xx 等）：`xxx` helper 未在卡内定义，属示意性省略；
- 工具/宿主限制（MP 小程序、WEB-114/130/165/166）；
- 跨卡假设但目标卡已确认存在的引用；
- 其余为稳健性建议（无 0 防御、内存增长、边界语义），不影响主流程正确性，保留为可改进项。

## 2. 真缺失引用 48 处清零

见 `closure/DANGLING-RESOLUTION.md`「真缺失 48 处处理」一节：10 个目标改指活跃等价卡，其余去掉悬空卡号保留概念；活跃目录残留 0 处。

## 3. 自检

- 本轮共改 **79 张卡**（42 张 P4 修复 + 37 张真缺失引用改写，去重后 79）。
- 79 张卡全部代码块 esbuild 语法校验通过（TS/TSX/JSX 对应 loader，0 失败）。
- 未改 front-matter、date、标题。
