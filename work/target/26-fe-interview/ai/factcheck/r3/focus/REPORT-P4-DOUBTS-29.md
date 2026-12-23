# REPORT-P4-DOUBTS-29：P4 存疑逐条裁决 第二十八批（g106）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g106 共 **45 条**存疑（均为 XP 系列；组文件 45 张卡，全部可读）。
- 逐条读卡裁决：**确定缺陷/口径修复：4 张卡**（XP-099、XP-196、XP-223、XP-394）；**不改/维持通过：41 条**（XP-097、XP-098、XP-108、XP-112、XP-115、XP-117、XP-119、XP-130、XP-134、XP-140、XP-142、XP-143、XP-155、XP-159、XP-170、XP-171、XP-176、XP-182、XP-190、XP-194、XP-199、XP-207、XP-212、XP-220、XP-228、XP-231、XP-233、XP-242、XP-243、XP-244、XP-245、XP-246、XP-248、XP-384、XP-387、XP-388、XP-391、XP-392）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/t6.mjs`，读卡片 md 抽 `javascript` 围栏后 `new Function` 注入 stub 环境），覆盖 4 张改动卡，`ALL OK`。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| XP-099 | HEAD 无/非法 `content-length` 时 `total = Number(null)=0` 或 `NaN`，`state.doneBytes / total` 得 `NaN/Infinity` 且 `canRange` 判断失控；降级链路只写在注释未落地 → `total` 改为正则校验后取数（非法记 0），`canRange = total > 0 && accept-ranges === 'bytes'`；新增 `!canRange` 降级分支：`fetch(url)` 单流 `streamToFile` → `verifyMd5` → `db.finishTask`，进度在 `total>0` 时报比例否则报 `null` |
| XP-196 | 启动分段只留注释未实现，段耗时无 `costMs`、无上报 → `mark(name)` 增 `costMs: at - prevAt` 逐段打点，`first-paint` 命中时 `fire('startup-stages', { stages: this.stages })` 上报启动分解 |
| XP-223 | 心跳只发 ping 无 pong 超时判定，题面「3 次超时判断线」未落地；重连成功后退避计数不清零；`onReconnected` 直接遍历队列重放，重放中 `send` 失败回推会死循环 → 新增 `missedPongs`，每次心跳 `++missedPongs > 3` 判假死 `ws.close()` 否则发 ping；`onmessage` 收到 `'pong'` 清零；`onopen` 重置 `retries = 0`；`onReconnected` 先摘出队列再重放（防重入）；`send` 增 `!this.ws` 守卫（未 connect 时入队不抛） |
| XP-394 | `rollback` 从 `history` 取走目标版本后不记录回滚前版本，无法再回滚回去；且原实现按 `for` 查找/删除不清 → 改 `findIndex` 定位并 `splice` 取出目标，把当前版本 `push` 入 `history`（超 2 淘汰最旧）后再切 `currentV = target.version`，实现 v1↔v3 往返回滚；不存在版本仍 `throw` |

## 3. 不改/维持通过（41 条）

- `XP-097`：bridge 为桥环境示意，100ms 原生超时为注释口径，popstate guard 与 iOS 侧滑两段式为陈述口径，维持。
- `XP-098`：nativeMemory/deviceTier/createWebView/page.emit/clearState 为容器环境示意，RSS 回收率采样为注释口径，维持。
- `XP-108`：实现正确（UTC 锚定/偏移插值/monotonic 口径齐），typescript 块豁免，维持。
- `XP-112`：http/forceUpdateFlow 为示意，协商协议与宽容读取陈述正确，残留导航行已清，维持。
- `XP-115`：sink/degrade/pageEvents 为示意，performance.memory 仅 Chromium 已在答文声明降级信号口径，维持。
- `XP-117`：sink/uid/monotonicNow 为示意（monotonicNow 在 XP-108 有定义），INP 阈值 200/100ms 为口径声明，维持。
- `XP-119`：downloadWithVerify/ModelMeta/TensorInput 为示意，各端 adapter 为注释落位说明，维持。
- `XP-130`：payApi/channelLauncher/pollStatus/reportTrace/Money 为示意，`if (status === 'failed') continue` 与单向状态机口径一致，维持。
- `XP-134`：RingBuffer/scheduleFlush/gzip/backoff/#persist/Transport 为示意，管线插件语义正确，维持。
- `XP-140`：match/validateParams/planFor/DeepLink/ClientCtx/JSONSchema 为示意，fallbackChain 为口径声明，维持。
- `XP-142`：http/authApi/bridge/eventBus/secureStore 为示意，单飞刷新 `??= + finally` 编排正确，维持。
- `XP-143`：depth/isLeaf/childrenOf/applyRead/msgApi/BadgeNode 为示意，自底向上按 depth 排序聚合成立，维持。
- `XP-155`：display/backgroundColor 之外属性未逐一映射属 flex 子集示意，parseColor 透传为容器侧映射示意，维持。
- `XP-159`：devtools/bridge/sanitize 为示意，console 重定向按单次安装口径，维持。
- `XP-170`：coldStartToFirstFrame/tapToResponseDelay/pushTenPagesPeakMem/BASELINES/median 为示意，劣化 20% 门禁口径一致，维持。
- `XP-171`：PUBLIC_KEY/base64ToBuf/sha256/hashStr/fire 为示意，运行时 `fn.toString` 抽查可被重写属教学口径，维持。
- `XP-176`：nativeNotify/showSettingsGuide/navigator 为示意，语法闭合已修，维持。
- `XP-182`：配置正确（三项 webPreferences/CSP/will-navigate），path/session/ALLOWED_HOSTS 为示意，维持。
- `XP-190`：顶层 `win` 为模块级/真实 App 作用域片段口径，trayIcon/app 为示意，维持。
- `XP-194`：cleanupPending/db/tempFiles/win/handleDeepLink 为示意，`will-quit preventDefault + app.exit(0)` 不再触发 will-quit 成立，维持。
- `XP-199`：jest.mock 提升语义与 import 顺序成立，`'../main/fs-guard'` 为外部实现，E2E 片段示意，维持。
- `XP-207`：genId/native.call 为示意，`errMsg ':ok'` 约定与 wx 口径一致，维持。
- `XP-212`：javascript 围栏内 Dart/Kotlin 混语言伪码豁免 JS 语法检查（通道选型陈述正确），维持。
- `XP-220`：send/getDeviceInfo/getAppVersion 为示意，FlutterError 仅 Flutter 环境按 platform 分发成立，维持。
- `XP-228`：getAuthToken/webview/evaluateJS/bridge/navigator 为示意；答文已改一次性短时效票据口径（`getOneTimeTicket` 换会话，长期 token 不入 URL），维持。
- `XP-231`：`this.data.list/this.setData/this.lastScrollTop` 依赖宿主 Page（小程序示意），量化数字为示意口径，维持。
- `XP-233`：parseDeepLink/wx.connectSocket 为宿主示意，洪泛直接丢弃为策略口径，维持。
- `XP-242`：validateSchema/warn/getAppVersion/getDeviceTier/reporter 为示意，维持。
- `XP-243`：currentRoute/getFormData/getScrollPositions/persist/navigateTo/restoreFormData/showToast 为示意，快照节流 10s 口径一致，维持。
- `XP-244`：startProfile/simulateScroll 为示意，`estAfter: 55` 为预估口径，维持。
- `XP-245`：contextPool/createViewRoot/report 为容器内核示意，postMessage 受控通信口径一致，维持。
- `XP-246`：genId/resolveBindings/this.data/bridge/childCount 为示意，顶层 walk 只建 page 节点为骨架示意，维持。
- `XP-248`：api/fieldMerge 为示意，本地 ops 只推未消费为骨架示意，维持。
- `XP-384`：实现正确（预热/复用/冷创建统计/重复保护/超量销毁全落实），维持。
- `XP-387`：`_scrolling` 用 scroll 事件时间戳近似滚动窗口（惯性 300ms 窗口口径可辩），avgFps 分母 16.7 兜底成立，维持。
- `XP-388`：实现正确（缺失中间值/fps 0 视为未测/档位映射/config 表均落实），维持。
- `XP-391`：wasted Top 按 prefetchedAt 升序近似过期顺序为口径近似，slow 阈值 3s 与题面一致，维持。
- `XP-392`：实现正确（分端/低样本/非法忽略/加权总体），维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（4 张改动卡，含 XP-099 Range/降级两路、XP-196 分段与上报、XP-223 心跳判死/退避/队列重放、XP-394 往返回滚与签名门控）：`ALL OK`。
- 精确提交本批 4 张卡 + 本报告，未带入工作区其他未提交改动。
