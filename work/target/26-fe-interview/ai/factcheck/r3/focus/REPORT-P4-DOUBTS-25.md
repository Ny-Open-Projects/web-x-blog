# REPORT-P4-DOUBTS-25：P4 存疑逐条裁决 第二十四批（g102）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g102 共 **26 条**存疑（AV 系列，含 P4/P3/P2 标注；组文件含 45 张卡）。
- 逐条读卡裁决：**确定缺陷修复：21 张卡**（AV-044/045/046/047/051/053/057/058/062/064/065/070/071/072/074/077/078/082/083/084/086）；**不改/维持通过：5 条**（AV-048~050、AV-055、AV-073、AV-079、AV-085）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式（21 张修复卡），`ALL OK`；过程中额外修正 AV-053 未加载音效名在 suspended 时也会入队的问题。

## 2. 修复清单（21 张）

| 卡片 | 修复点 |
|---|---|
| AV-044 | `captureStream(fps)` 与 rAF 60Hz 双轨并行，实际帧率取小且节奏错位 → 改 `captureStream(0)` + rAF 按 fps 节流后 `track.requestFrame()` 推帧，`destroy` 停循环并停轨 |
| AV-045 | 构造漏赋 `this.video`（`this.video.readyState` 直接 TypeError）；`await segmentPeople` 阻塞渲染循环导致 mask 与当前帧错位；每次 `get track` 新建 captureStream → 补赋值，推理与渲染解耦（`segBusy` 防重入、`maskCanvas` 原子替换、画布跟随视频分辨率、`toCanvasImageSource` 统一 await 兼容 Promise/同步），流缓存并可在 destroy 释放 |
| AV-046 | AudioContext 创建后 suspended 无数据；说话阈值硬编码 0.06；rAF 无停止 → 挂一次性手势 `resume` 解锁（联动 AV-048），阈值作为构造参数，新增 `stop()` 取消 rAF/解绑监听/close |
| AV-047 | 本地留档 `chunks` 无上限长录内存线性增长 → 新增 `maxLocalChunks` 环形上限与 `droppedChunks` 统计，`stop()` 用 `addEventListener('stop', ..., { once: true })` 导出 |
| AV-051 | 频带 `i0` 未收口（低采样率高频段越界）；dB 映射硬编码 -100→0，静音 -Infinity 会产生负柱高 → `i0/i1` 收口到 `[0, freq.length]`，映射改用 `minDecibels/maxDecibels` 并钳位 0~1 |
| AV-053 | suspended 时直接丢弃本次音效；`active` 依赖 onended 且未命中 buffer 仍启动；未初始化 `active` → suspended 入队（上限 16）并由 `statechange` 恢复补播，`play` 前置校验 buffer 存在，`#start` 统一 release 防重复扣减并兜底 `start()` 抛错 |
| AV-057 | `currentTime = fromSec` 在元数据前设置会被忽略 → 新增 `seekWhenReady`：`fromSec=0`（直播）不 seek，否则 `loadedmetadata` 后再 seek 回断点 |
| AV-058 | `onStallTooLong` 降档后不解除封顶、无恢复计时器 → 同步设置 `autoLevelCapping`，新增 `restoreTimer`（默认 30s）稳定后恢复到 `manualLevel`，切自动/手动时清理旧计时器，`notifyUser` 可选调用 |
| AV-062 | Heartbeat 的 `visibilitychange` 监听与 pong 订阅 `stop()` 不解绑；`bindRecovery` 无 `restartIce` 回退、重复 disconnected 会叠加定时器且提前触发 → `stop()` 移除监听并 `off('pong')`；`restartIce` 不支持时走 `createOffer({iceRestart:true})`；记录首次断开时间、清理旧定时器、按剩余观察期定时 |
| AV-064 | 非法帧 `JSON.parse` 直接抛错；接收端不去重（仅至少一次）；失败时不清理 `unacked` 槽位 → parse 容错、`seen` 有界去重并重复帧补 ACK、`onFail` 前 `unacked.delete`、ACK 清理对应定时器 |
| AV-065 | 订阅无迟滞易振荡；能量不衰减导致停说者长期占位；不剔除已离房成员 → 在位订阅者能量乘 `margin` 参与排序（迟滞），过滤不在 `peers` 的成员与低于 `floor` 的电平，每轮衰减 `decay` 并回收 |
| AV-070 | `getSenders()[1]` 依赖音视频添加顺序，脆弱；visibilitychange 匿名监听 `stop()` 不移除 → 按 `track.kind === 'video'` 找 sender；保存 `onVisibility` 并在 `stop()` 解绑，按 probe→pc→tracks 顺序清理 |
| AV-071 | 切白板 `replaceTrack` 后摄像头轨未回收（灯常亮/悬挂） → 记住 `camTrack` 并 stop，屏幕轨挂 `ended` 自动 `stopShare()`，结束共享时回收屏幕轨并重新 getUserMedia 恢复摄像头 |
| AV-072 | `playBgm` 用虚拟 `deviceId: 'virtual-bgm'` 的 getUserMedia 拿不到音源；本地上麦轨未记录、`leave()` 不回收 → 改真实 URL 走 `Audio` 元素 + `createMediaElementSource` + `MediaStreamDestination` 接入混音台（自动播放被拒静默降级），记录 `localStream`，`leave()` 回收本地轨、清空 mics、暂停 BGM |
| AV-074 | `tryRestart` 只处理屏幕轨，face 轨 ended 永不恢复；重采后重复挂监听 → `watchTrackHealth` 用 WeakSet 防重复绑定，`tryRestart` 同时处理屏幕重取与正面摄像头重采并通过对应 sender `replaceTrack`，`startAll` 记录两路 sender |
| AV-077 | rAF 每帧调用 `fm.send` 无背压，待处理帧堆积；无销毁路径 → 用 `busy` + `await fm.send` 实现背压（上一帧未完成跳过本轮），新增 `destroy()` 停循环、释放摄像头并 close 模型 |
| AV-078 | `buffered` 末尾减 `currentTime` 的延迟口径未说明（易与端到端延迟混淆）；定时器不清理、暂停时也改 playbackRate、负余量未钳位 → 答文与代码补口径说明，`latency` 钳位并跳过 paused，新增 `stop()` 清定时器/关 pc/断源 |
| AV-082 | 振荡器只 connect 未 `start()`（测试音根本没响）；`createScriptProcessor` 已废弃；宽带 RMS 把说话/环境噪声误判为泄漏 → 改用 AnalyserNode 在 1kHz 附近 ±1 bin 峰值对比邻域底噪（显著突起才算泄漏），补 `testTone.start()`、`ctx.resume()`、收尾停轨与 close |
| AV-083 | 忽略构造项 `blackMs/stallMs` 硬编码 4000/6000；`stallSince ??= Date.now()` 在初值 0 时不赋值导致每轮直接超时误恢复；首采样 `lastDecoded=0` 易误判停滞；无 `destroy` → 选项生效并加 `pollMs`，用 `if (!stallSince)` 设起点、`lastDecoded=-1` 初始化，补 `destroy()` |
| AV-084 | `_ab` 初始 undefined 与"起点 0"混淆；无音频数据时仍算偏移；`applyOffset` 对 MSE 主链路不适用未说明；`getStats` 异常未捕获 → `_ab` 初始化 null，`audioBuffered` getter 回退 `audioSb.buffered`，`findStart` 无数据返回 null 且 `measure` 返回 null，注释明确 MSE 应改 `timestampOffset`，`jbDiffProbe` try/catch |
| AV-086 | `detect` 不识别 iPadOS 13+ 桌面 UA 误判 desktop → `Macintosh UA + maxTouchPoints > 1` 补判为 ios（并保持微信/QQ 内核判定与 x5 属性修正） |

## 3. 不改/维持通过（5 条）

- `AV-048~050`：文档级 `pointerdown` 常驻监听为全局单例解锁语义，`resume()` 幂等，示意可接受。
- `AV-055`：`fetch` 的 `priority` 选项兼容性一般，`rVFC` 未支持处已有 `loadeddata` 降级，属示意。
- `AV-073`：`this.probe/signal/sfu` 为注入依赖、`pollPosition` 未展开属示意约定。
- `AV-079`：`SIGNAL_PROTOCOL` 为自描述契约文档，`wx.createLivePusherContext` 为小程序端适配示意，无校验执行需求。
- `AV-085`：`pairs.find(...).nominated` 属性存在性随浏览器变化属示意，`sigLog` 由调用方采集。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（21 张修复卡）：`ALL OK`。
- 精确提交本批 21 张卡 + 本报告，未带入工作区其他未提交改动。
