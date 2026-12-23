# REPORT-P4-DOUBTS-24：P4 存疑逐条裁决 第二十三批（g101）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g101 的 `P4-未标注需人工读` 共 **31 条**（DP 23 条 + AV 8 条；组文件含 45 张卡）。
- 逐条读卡裁决：**确定缺陷修复：26 张卡**（DP 22 张 + AV 4 张）；**不改/维持通过：5 条**（DP-504 语义自洽；AV-023/AV-036 纯示意；AV-041 存疑描述与当前卡内容不符；AV-004~007 等正文抽查无事实错误）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖全部 26 张修复卡，`ALL OK`；过程中额外修正 DP-512 窗口右端边界（`viewH - 1` 末像素定位，恰好整项边界不误含下一项）。

## 2. 修复清单（26 张）

| 卡片 | 修复点 |
|---|---|
| DP-505 | `changed=true` 且 `items` 空时 `at(-1).id` 崩；变化率窗口固定除以 60 冷启动偏低；pause 对在途请求无效 → 空数组守卫，按实际窗口时长计算速率，`#paused` 守卫在途返回后不再排程 |
| DP-506 | 通配零段语义未声明；优先级排序缺失 → 注释声明 `*` 可匹配零段语义，新增 `routeRank` 静态>动态>通配计分与 `matchRoutes` 路由表选择 |
| DP-507 | `show` 抛错/拒绝后 `active` 永久卡死；`clearOnRoute` 让排队 Promise 悬挂；优先级语义未声明 → 统一 `then(resolve,reject).finally` 释放 active，清队列逐项 resolve(null)，注释数值小先出 |
| DP-508 | `set` 覆盖同 key 时先减重再被过期循环误删导致 evictions 虚高；`peek` 返回过期值 → 先移除旧条目再清过期（覆盖不计 eviction），`peek` 惰性过期返回 undefined |
| DP-509 | `authStore` 未定义、权限变更全页重判定只有注释 → 内置示意 `authStore`（`has/setPerms`）与 `scheduleRefresh` 微任务防抖，一轮变更只触发一次 `refreshPermissions` |
| DP-511 | MacroCommand 无 `merge`（宏与合并不组合） → 增加同 label 拼接 `merge`，补充 History 侧合并调用协议说明 |
| DP-512 | `getRange` 右端按 `scrollTop+viewH` 查找后未收口/边界处理；`count` 固定 → 用 `viewH-1` 定位视口末像素所在项再 `+1` 作开区间，`setCount` 支持动态条目数 |
| DP-514 | `trackNavigation` 忽略 key 恒计 hit；空 catch 吞错；无 rIC 兜底 → 按预取 key 集合判定命中，错误计数 `stats.errors`，`requestIdleCallback` 降级 setTimeout |
| DP-516 | `retry` 未定义且柯里化写法与 DP-378 签名不一致 → 内置 `retry(fn, opts, ...args)` 直接返回 Promise（与 DP-378 对齐），`limiter/breaker` 接口注释明确 |
| DP-517 | `legacyUserCache/deepEqual` 未定义；双跑校验跳过 bridge 来源看不到旧→新漂移 → 内置示意缓存/深比，双跑校验不再排除 bridge 来源，包装 `bus.on` 落地旧 API 使用统计 |
| DP-518 | 取消判定仅靠 `errMsg` 字符串；答文风控预检未实现 → `isUserCancel` 优先结构化 code 集合 + 文案兜底，补 `api.riskCheck` 预检分支 |
| DP-519 | 规则无 `when` 时崩；`#emit` 空桩；深度 3 写死 → `when` 缺省恒真，`maxDepth` 构造可配，实现监听器与 `required` 触发重校验 |
| DP-522 | 答文 Float32Array 与代码对象池不一致、每帧 filter 新建数组违背零 GC → 改为 Float32Array SoA + swap-remove 回收，容量固定零对象分配 |
| DP-525 | 灰度分支未 try/catch 隔离不一致；`sdk.name` 可能 undefined；采样随机与灰度耦合；diff 未定义 → 统一 `#safeTrack`，name 兜底，独立采样随机，内置 `diffEvent` 与 `onDrift` |
| DP-526 | `collectApproval`/escalate 空桩、`backTo` 可为 -1、all/any 仅注释 → 实现 `withTimeout` + 会签/或签收集、超时升级重审一次，首节点驳回明确 `backTo:0, restart:true` |
| DP-527 | 返回对象值未回写 ctx（管道名不副实） → 对象返回值 `Object.assign(ctx, r)` 真正传递，返回 `{ intercepted, results, ctx }`，注明 emit 恒 Promise |
| DP-528 | 不存在 id 直接 `.content` 崩；similarity/levenshtein/deepDiff 未定义；prune 砍半波动 → `#find` 明确报错、新增 `restore`，内置滚动 DP 编辑距离/段落级 diff，裁剪按均匀采样恰保留 50 条 |
| DP-534 | `cmd.serialize/deserializeCommand/sleep/MacroCommand` 未定义、序列化协议缺失 → 声明 `{ type, payload }` 协议 + 命令工厂注册表，内置 `MacroCommand/sleep`，stop 按协议快照导出并为命令示例补齐协议 |
| DP-535 | `basePrice/BASE/PROMO_STAGES` 未定义；满减不透传 applied 明细 → 内置 `basePrice`，full-reduction 透传 `...applied`，大促插队给出 `PROMO` 具体示例 |
| DP-540 | 资源登记/释放不可提前、重复登记隐患、dispose 不幂等 → Set 管理幂等 disposer，`listen/interval` 返回可提前调用幂等 off/stop，`track` 支持 resource.dispose 并校验入参 |
| DP-541 | prefersReducedMotion 依赖调用方、startViewTransition 忽略 meta、SSR 无 document 守卫 → 缺省直读 `matchMedia`，`name` 仍按 meta/方向计算并返回，SSR 守卫，补 `runTransition` 导航锁与打断容错 |
| DP-546 | 平台适配器/降级链只有注释、caps 键与注释不一致 → 统一 `subscribe-message` 键，内置适配器示意与 `createFallbackChain`（系统分享→复制链接），`createServices` 可运行 |
| AV-014 | `FALLBACK_MP4_URL` 未定义、400/403 换签名分支缺失 → 内置兜底源常量与构造参数，补 400/403 刷新签名后重试分支 |
| AV-037 | stop 时 getUserMedia 失败即抛错中断；屏幕音频轨道无移除路径；摄像头轨道未复用 → 记住摄像头轨道优先复用、失败降级 `replaceTrack(null)` 不抛，记录并 `removeTrack` 屏幕音频 sender，stop 防重入 |
| AV-038 | 本地 MediaRecorder 无 stop/导出收尾 → 新增 `stopLocalRecording()`：触发最后一次分片与 onstop，导出 Blob 并释放 chunks |
| AV-040 | 仅按 play 事件提示、未检测实际音频能量；AudioContext 未关闭 → 用 AnalyserNode RMS 能量 + 本端麦克风活跃近似检测，静音重置提醒，pause/ended/stop 关闭 AudioContext |

## 3. 不改/已处理（5 条）

- `DP-504`（singleflight）：TTL 命中优先于在途合并、失败共享 rejection、merged 只增不清均与卡片声明一致，无代码缺陷。
- `AV-023`（CDN）：`md5Token` 注释已声明签名应在服务端、探测受 CORS 约束属部署前提，均为例行示意。
- `AV-036`（连麦）：`signal/iceServers/uid` 为运行环境注入、`requestMixLayout` 已 await，属示意代码。
- `AV-041`（约束系统）：存疑描述的 `showToast/GUIDE` 与 `permissions.query` 在当前卡中不存在，无对应代码。
- `AV-004~007/011/013/030/032/033/035/036/043 正文`：抽查陈述与业界口径一致，代码为浏览器 API 示意，无需改动。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（26 张修复卡）：`ALL OK`。
- 精确提交本批 26 张卡 + 本报告，未带入工作区其他未提交改动。
