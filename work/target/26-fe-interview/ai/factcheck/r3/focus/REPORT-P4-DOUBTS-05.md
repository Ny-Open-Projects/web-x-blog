# REPORT-P4-DOUBTS-05：P4 存疑逐条裁决 第四批（g046~g062）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g046~g062 的 `P4-未标注需人工读` 共 **59 条**（`V3-205/V3-208/V3-209` 为合并条）。
- 逐条读卡裁决：
  - **确定缺陷修复：50 张卡**。
  - **已处理：8 张卡**（`REPORT-P4-FIX-01.md` 清单内 6 张 + 2 张重复卡已物理删除、由承接卡覆盖）。
  - **不改/维持通过：1 条**（V3-205/V3-208/V3-209 合并条，3 张卡）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 另对改写过的关键实现（JS-392 对象池统计、JS-418 环形队列、JS-396 可中断间隔、FRP-283 双端 diff、MP-382 归因解析、H5-403 光标还原）做了 node 冒烟验证通过。

## 2. 修复清单（50 张）

### 01-语言与基础：H5（9 张）

| 卡片 | 修复点 |
|---|---|
| H5-130 | 「stop 按添加顺序应用」不准 → 改为按 offset 升序参与插值，仅相同 offset 时按添加顺序 |
| H5-094 | 「downlink 取整到 25 档位」→ 改为按 25 kbps 粒度取整 |
| H5-096 | `writeValue` 已废弃 → 改注 `writeValueWithResponse` / `writeValueWithoutResponse` |
| H5-164 | `groupSize` 只列大写命令，小写相对命令被算 0 参数 → 统一 `toUpperCase()` 查表 |
| H5-193 | 「副本保留」注释称落两条，代码却塞进同一记录 `duplicate` 字段 → `resolveConflict` 返回 `{ payload, extra }`，副本以新 id 独立记录落库 |
| H5-330 | 「touchmove 监听默认 passive」过于绝对 → 限定 window/document/body 根节点，元素级默认非 passive |
| H5-382 | `delta` 未用且恢复公式恒等于 `el.offsetTop` → 保存锚点 `anchorTop`，按新旧 offsetTop 差值补偿 |
| H5-388 | 返回 `paddingTopModern` 等非 CSS 属性名；`max(constant(...))` 老 iOS 不生效 → 改 CSS 属性名 + 附 `cssText`（`calc(constant()+px)` 兜底） |
| H5-403 | 输入事件直接改 value 致光标跳末尾 → 记录数字位数后 `setSelectionRange` 还原 |

### 01-语言与基础：JS（9 张）

| 卡片 | 修复点 |
|---|---|
| JS-163 | 「wheel 需要显式声明」对根节点不成立 → 补 Chrome 73+ 根节点 wheel/mousewheel 默认 passive，元素级才需显式 |
| JS-271 | 「setTimeout 0 一律钳制 4ms」→ 仅嵌套层级 > 5 时钳制，首层 0ms 不受该规则 |
| JS-265 | 紧急分支 `yield ['red', 0]` 让红灯一闪而过 → 改为保持完整红灯时长 `25000` |
| JS-348 | 单核时默认 `max = 0` 使 `run()` 永久挂起 → `Math.max(1, ...)`；重建 worker 后立即补位排队任务，`_free` 转交先占位 |
| JS-301 | 题干「未开始队列任务直接 reject」与「取消不 reject」自相矛盾 → 统一为 resolve 取消态，并补已中止快速返回分支 |
| JS-298 | 「ES2025 原生方法可用前」措辞过时 → 改为手写理解/兼容旧环境，补原生方法对照 |
| JS-396 | `catch` 内 `await sleep` 在已 abort 时抛 AbortError 逃逸 → 检查 `signal.aborted` 并 try/catch 兜底 |
| JS-392 | `stats.queued` 只增不减、新建分支不更新统计 → 统一 `#sync()` 按等待队列长度刷新 |
| JS-418 | 先 CAS 推进 head 再写槽，消费者可能读到未写完数据 → 写槽后发布槽位就绪序号，消费者确认就绪再读 |

### 01-语言与基础：WEB（11 张）

| 卡片 | 修复点 |
|---|---|
| WEB-495 | 危险协议正则只匹配开头，前导空白/控制字符可绕过；script/style 内容被保留 → 去空白控制字符 + 协议白名单校验；script/style 连内容移除 |
| WEB-505 | BC 与 storage 双通道触发同一变更，onChange 收两次 → 加 100ms 同签名去重 |
| WEB-507 | 无 restore 还原 hook；listeners 以 fn 为 key 同 handler 多 target 互相覆盖 → 按 target + type + fnId 建索引，暴露 `restore()` |
| WEB-511 | replay 只调回调未回放 DOM → scroll 用 `scrollTo`、交互事件 `dispatchEvent`；录制时密码框不录值 |
| WEB-575 | flush 后 `dedup.prev` 未清，2s 内同 key 新事件 `indexOf=-1` 被静默丢弃 → 判断索引后再合并，否则按新事件入队；统一补 `ts` |
| WEB-610 | 原上下文为 webgl 时恢复期取 webgl2 返回 null → 记录 `contextType` 按原类型取回；连续丢失 ≥3 标记 permanent 并停止恢复 |
| WEB-611 | `lastAlive` 只在 activate 写一次，无法判冷热 → 每次请求 `waitUntil` 刷新活跃时间，fetch 内先 `await ready` 再算 idle |
| WEB-612 | 两种模式 `firstChunkMs` 都在 fetch 返回时取，测的是响应头 → stream 模式移到首个 `reader.read()` 之后 |
| WEB-614 | seq 按实例从 0 自增，跨 tab 共序导致乱序误判 → 加 `senderId`，按 `senderId + seq` 分别过滤 |
| WEB-624 | `ImageBitmap` 无 `.data`，rgba 恒全 0 编出黑图 → `OffscreenCanvas.drawImage` 后 `getImageData` 取像素 |
| WEB-615 | 每次采样遍历全量 resource 缓冲且 250 条上限致趋势饱和 → 按 `startTime` 只取窗口新增并 `clearResourceTimings` |

### 02-框架与业务：FRP（6 张）

| 卡片 | 修复点 |
|---|---|
| FRP-092 | 「InputContinuousLane 有 250ms 前后缓冲防抖」误读 → 250ms 是 Scheduler UserBlocking 的 timeout 到期时间，非防抖窗口 |
| FRP-103 | 「Solid 故意让 props 是 Proxy getter」绝对化 → 编译产物是带 getter 的普通对象，mergeProps/spread 才用 Proxy |
| FRP-110 | 「生产环境静默」不准 → 生产不输出 diff 细节但仍抛压缩错误（#418/#423）并经 `onRecoverableError` 上报 |
| FRP-150 | 源码函数名 `attemptSynchronousRetry` 不存在 → 改为 `recoverFromConcurrentError` + `renderRootSync` |
| FRP-283 | 题干 `moves` 字段与代码 `dir` 不一致、「反转零移动」表述矛盾 → 统一 `anchor` 字段、题干改「节点全部复用、unmount/mount 为空」 |
| FRP-295 | `moves <= minimalMoves` 是 LIS 最优性断言会误报 → 改为合理上限 `moves <= before.length` |

### 02-框架与业务：MP（4 张）

| 卡片 | 修复点 |
|---|---|
| MP-366 | `optimizePage(page)` 传 Page 配置对象时无 `setData` 首行报错、调用时机不明 → 明确 onLoad 传实例并加类型守卫；题干 `setDataurgent` 拼写改 `setDataUrgent` |
| MP-288 | 重试计数挂数组对象、失败回队无上限且乱序；`onAppHide` 把事件对象当 retry 参数 → 改为闭包 retry 参数 + 退避重试，回队 `unshift` 保序 + 500 上限丢最旧 |
| MP-380 | `setInterval` 无清理；`onLaunch` 时 `getApp().tracker` 可能未挂；`prev.flat()` 展开出的是批次对象而非事件 → 补 `destroy()`、模块级单例、按 `batch.events` 正确恢复并计入 dropped |
| MP-382 | `cold` 依赖不存在的 `options.entryType`；`split('=')` 截断含 `=` 的值 → `cold` 由调用时机参数传入；用 `indexOf('=')` 切分 |

### 02-框架与业务：R19（5 张）

| 卡片 | 修复点 |
|---|---|
| R19-194 | 5s 超时标 failed 是占位注释未实现；连接卸载后 onclose 仍重连 → 真正把 pending 置 failed；`connect` 加 `disposed` 并在 onclose 清理心跳 |
| R19-170 | 失败兜底 `lineHeight:'100%'` 无法垂直居中 → 绝对定位 + flex 居中 |
| R19-342 | `doneTimer` 用 ref，超时复位不触发重渲染导致按钮卡在已提交 → 改 `showDone` state |
| R19-349 | `draggingIndex` 未声明；transition 内直接 splice 外层 state 引用 → 声明 ref，基于快照不可变更新再 `setOrder`，补 `onPointerDown` |
| R19-449 | 锚点公式把 scrollTop 与 offsetTop 混算恒等、恢复依赖手动传 itemsLoaded → 保存 `anchorTop` 按新旧 offsetTop 差值补偿，回调改名 `onRestored` |

### 02-框架与业务：V3（6 张）

| 卡片 | 修复点 |
|---|---|
| V3-280 | 层级栈条目无 `onEsc`，Esc 关闭协议未接线 → `openLayer` 接收 `onEsc` 随条目入栈，`useDialog` 透传 |
| V3-279 | `stepFields/validate/saveDraft/SCHEMA_VERSION` 未定义；按全量 `steps` 导航在条件步骤剔除后跳步 → 补全骨架定义，`next()` 按 `activeSteps` 导航 |
| V3-416 | 整个 handler 被 `defineCachedEventHandler` 包裹致鉴权与 304 被缓存 → 改为 `defineCachedFunction` 只缓存数据读取，鉴权/ETag/304 每次执行 |
| V3-445 | onerror 先设占位又同 tick 覆盖；重试复用被改写的 webp src → 首次失败回退 `data-src` 原图，再次失败才落占位 |
| V3-531 | `wrapperProps.style.height` 一次性字符串插值不随列表变化 → 改 `computed` 响应式 style |
| V3-537 | `start()` 同步执行，targetRef 为 null 时永不 observe 且无重绑 → 加 `watch(targetRef, start, { flush: 'post' })` 动态绑定/解绑；曝光 slotId 延迟到回调时取 |

## 3. 已处理（8 张）

- `REPORT-P4-FIX-01.md` 清单内（6 张，复核确认已解决）：`H5-332`、`H5-380`、`H5-376`、`WEB-500`、`WEB-606`、`FRP-347`。
- 重复卡已物理删除、内容由承接卡覆盖（2 张）：`MP-276`（重复于 `MP-377`）、`V3-526`（重复于 `ZSM-308`）；两张承接卡复核均无对应缺陷。

## 4. 不改/维持通过（1 条，覆盖 3 张）

- `V3-205`、`V3-208`、`V3-209`：PR 编号等版本细节无法离线核实，结论方向（数组迭代依赖合并、deep 数字档位、链表增量 cleanup）与公开资料一致，维持通过。

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`（过程中 V3-416 的 TS 类型注解在 js 代码块触发一次解析失败，已去掉注解后复扫通过）。
- 冒烟验证：JS-392 对象池 queued/inUse/idle 统计随借还正确回落；JS-418 生产/消费 20 轮数据一致；JS-396 失败后 abort 无未捕获 rejection；FRP-283 反转与增删用例 mount/unmount/moves 正确；MP-382 含 `=` 的值不被截断且 cold 透传；H5-403 中间插入光标位置还原正确。
- 精确提交本批 50 张卡 + 本报告，未带入工作区其他未提交改动。
