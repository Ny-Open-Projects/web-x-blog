# REPORT-P4-DOUBTS-23：P4 存疑逐条裁决 第二十二批（g100）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g100 的 `P4-未标注需人工读` 共 **35 条**（组内共 45 张卡）。
- 逐条读卡裁决：**确定缺陷修复：32 张卡**；**不改/维持通过：2 条**（DP-336 卡片已满足存疑两点、DP-492 语义自洽）；**已处理（重复卡已删，承接卡无对应问题）：1 条**（DP-339→JS-417）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 26 张核心卡，全部通过；过程中额外发现并修正 2 个隐藏缺陷（DP-483 合并分支未落地新命令效果、DP-496 `deepDiff` 叶子 `concat` 返回值被丢弃导致恒为空）。

## 2. 修复清单（32 张）

| 卡片 | 修复点 |
|---|---|
| DP-330 | 仅 focus±20 伪窗口、Enter 无防重入 → 按 `scrollTop/itemHeight` 真正窗口化渲染 + translate 定位，rAF 合并滚动，Enter 异步回调锁防重入 |
| DP-332 | `togglePage` 内 `rows.find` O(n²)、缺反选入口 → 单次构建 `rowById` 索引，补 `toggleRow` / `invertPage`，`toggleAll` 基于索引 |
| DP-333 | 恢复路径 `JSON.parse` 无 try/catch、阻塞 `confirm` → 解析/存储容错，损坏或版本不符直接丢弃；改为 `pendingDraft` + `restoreDraft/discardDraft` 非阻塞提示 |
| DP-334 | storage 降级 `JSON.parse` 无保护、消息结构未校验 → try/catch + 字段类型校验，发送侧存储异常兜底 |
| DP-335 | `onPop` 监听累积无退订、write 未按 schema 白名单且丢 hash → 返回退订函数、仅写白名单键、保留 hash 并在无参数时省去 `?` |
| DP-337 | 类名契约硬编码 `btn-${type}` → `contract(props)` 参数化，`maxSamples` 可配，注明测试环境全局来源 |
| DP-338 | 资源构造时快照、空数据 0 不可区分、Observer 未保存 → 归因时实时取资源，percentile 空集返回 `null`，保存 observer 并加 `destroy()` |
| DP-342 | 历史加载无重入守卫、`insertAdjacentHTML` 注入面 → `#loading` 并发守卫，文本节点安全渲染，插入前一刻测量并补偿 |
| DP-345 | 失败后 inflight 残留 rejected promise、SWR 失败未处理、purge 不清 inflight → 统一 `#renderAndStore` finally 清 inflight + `.catch` 吞后台错，purge 递增 epoch 使旧渲染不回填 |
| DP-346 | `api.call(el)` Promise 未处理 → `.catch(enableFallback)` 自动降级，cleanup 幂等，cleanup 统一移除全部监听 |
| DP-347 | 页面隐藏后 rAF 停转恢复直接跳终值 → `visibilitychange` 记录暂停点并顺延 start，取消时保存当前值 |
| DP-348 | 序列化缺反序列化（往返不一致） → 增加 `deserialize` 十六进制还原并给出往返示例 |
| DP-349 | 服务端立即返回同版本时 `#poll` 热循环、destroy 不中断在途 fetch → 未变更且过快返回时最小间隔退避，`AbortController` 保存并在 destroy 时 abort |
| DP-350 | `--theme-transitioning` 死代码、系统跟随也写 localStorage 变成用户覆盖 → 删除死变量改配套 CSS 注释，`applyTheme` 纯应用不写存储，仅 `setTheme` 显式落盘 |
| DP-351 | `minLength` 对 null/undefined 崩、无异步策略 → `(v ?? '').length` 安全化，新增 `validateFieldAsync` 顺序执行支持异步与短路 |
| DP-356 | guard 只收 payload、`can` 不能按 payload 预判 → `can(event, payload)` 与 `send` 统一 `guard(payload, ctx)` 上下文 |
| DP-378 | 预算 0 首次尝试前直接抛 → 仅对重试检查预算，首试始终给机会，delay 下限钳制 0 |
| DP-481 | 通配语义未声明（`*` 仅单段 `[^.]+`） → 代码注释明确语义与跨层扩展方式 |
| DP-483 | merge 协议缺实现示例；合并分支未执行新命令效果 → 补 `typeCmd` 合并示例（merged 完整携带 execute/undo），合并时 `cmd.execute()` 落地增量 |
| DP-484 | 短路 `throw { errors }` 裸对象、`rules.map` 预发起全部异步策略 → 改 `async` 顺序 `await` 循环短路 `break` 返回错误数组；`minLength` 空值安全 |
| DP-487 | 组合示例漏传 name 日志 `[undefined]`、withRetry 不分类 4xx → 补传 `'api'`，withRetry 增加 `shouldRetry` 默认 5xx/网络 |
| DP-488 | 预算只尝试间检查、在途请求不中断、错误 cause 可能为空 → 每次尝试独立 AbortController + 剩余预算超时定时器真正中断；错误信息区分 `retry budget exhausted` / `retry exhausted` |
| DP-489 | open→half-open 无状态事件、Object.assign 公私混用 → 统一 `#setState` 所有迁移触发 `onStateChange`（含 half-open），构造函数显式赋值 |
| DP-490 | void 事件 emit 需显式传 undefined、缺显式 `off` → emit 条件元组参数使 `emit('cart:clear')` 合法，补类型保持的 `off` |
| DP-494 | release 依赖调用方自报 age、等待队列无上限 → 池内 WeakMap 记录出生时间计算超龄，`maxWaiters` 上限，超龄对象换新直转等待者 |
| DP-495 | 取消后 keyed promise 永久悬挂、同 key 新任务被旧 finally 误删 → `cancel` 出队并 reject、`#settleKey` 仅清自身条目，`fn` 同步抛错也进入结算 |
| DP-496 | deepDiff 无循环引用防护、数组路径按 a 判断、叶子 concat 返回值丢弃恒为空 → WeakMap seen 防环、任一侧数组走索引路径、叶子原地 `out.push` |
| DP-497 | dispose 后再调用会重新初始化 → `disposed` 状态使 dispose 后访问统一 reject，在途初始化完成时也检查并释放实例 |
| DP-498 | 子容器解析父注册 token 时单例两级各存一份 → 父注册 token 委托 `parent.resolve` 只存父容器，子 override 仍优先且不穿透 |
| DP-500 | 缓存键只含 resource.id、通配仅尾缀 `*`、hasAny/hasAll 不透传 resource → 缓存键含 id+ownerId，通用 `*` 通配（含 deny 通配），hasAny/hasAll 透传 resource |
| DP-501 | `startWatch` 依赖 this、首轮基线 0 误报、栈只取 1 行 → 闭包引用 audit，启动时基线为当前活跃数，栈取多帧 |
| DP-502 | 重入 acquire 不续租、release 先 clear 定时器导致嵌套释放丢租约、租约触发 count 未清零 → `#armLease` 每次获取/重入续租，嵌套 release 保留租约，租约释放清零计数并唤醒 FIFO |

## 3. 不改/已处理（3 条）

- `DP-336`（表单 Schema 渲染器）：卡片当前实现已包含「输入即清旧错」与「显式传参不透传 validate/visibleWhen」，与存疑描述不符，无需改动。
- `DP-492`（乐观更新 Store）：pending 队列按序叠加、stale 响应经 finally 精确回滚自身、并发 rev 仲裁均符合卡片声明语义，非缺陷。
- `DP-339`（WeakRef 缓存回收）：重复卡已删，承接卡 `JS-417` 以对象为 WeakMap 键，无 factory 原始值路径与同 key 竞态 get，无对应问题。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（26 张核心卡）：`ALL OK`。
- 精确提交本批 32 张卡 + 本报告，未带入工作区其他未提交改动。
