# REPORT-P4-DOUBTS-26：P4 存疑逐条裁决 第二十五批（g103）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g103 共 **40 条**存疑（AV 系列，含 P4/P3/P2 标注；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：17 张卡**（AV-087/088/089/096/098/104/106/112/115/128/133/134/135/142/160/164/166）；**不改/维持通过：23 条**（AV-090、AV-093、AV-094、AV-095、AV-100、AV-105、AV-110、AV-114、AV-119、AV-120、AV-121、AV-131、AV-136、AV-139、AV-145、AV-148、AV-149、AV-152、AV-153、AV-154、AV-158、AV-159、AV-161）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（TS 块经 esbuild 转译），覆盖 16 张有代码改动的卡（AV-106 仅答文口径补充），`ALL OK`。
- 特别说明：AV-095 存疑称"avg 空数组返回 NaN"，核对当前卡 `avg` 已用 `Math.max(1, arr.length)` 防除零并返回 0，`Math.max(1, avg(...))` 兜底，实际不会产生 NaN，属存疑描述滞后。

## 2. 修复清单（17 张）

| 卡片 | 修复点 |
|---|---|
| AV-087 | 不支持 rVFC 时 `firstFrameMs` 恒 0；`pagehide` 监听 `once` 二次播放会话不再 flush；多会话首帧计时错乱 → 每次 `loadstart` 开新一轮计时，rVFC 缺失降级 `loadeddata` 并记 `firstFrameFallback`，旧会话回调按 session 作废；移除 `{ once: true }` 允许重复 flush |
| AV-088 | 注入的伪摄像头 `setInterval` 不清理，多次 getUserMedia 累积定时器/画布 → 保存 timer，在合成流视频轨 `ended` 时 `clearInterval`（无音轨简化按原注释声明保留） |
| AV-089 | `pick` 空池返回 `pool[0]` 即 undefined；`AbortSignal.timeout` 旧环境缺失 → 空池显式返回 null、权重和 ≤0 退化首项、浮点误差兜底；`fetchWithFailover` 遇 null break；新增 `timeoutSignal` 用 AbortController 回退 |
| AV-096 | `recommend` 无解返回 undefined 语义含糊；新协议 cost 未映射落 9 → 无解显式返回 `null`，`costRank` 注释要求新协议同步，候选排序后 `[0]?.name ?? null` |
| AV-098 | 重推成功再次 `onPushConnected` 时不清理旧 watchdog，轮询叠加 → 先 `if (this.watchdog) clearInterval` 再建新定时器 |
| AV-104 | `walkBoxes` 不支持 64-bit largesize（size=1），size=0/异常长度缺防御，Range 64KB 边界未说明 → 支持 `size===1` 读 8 字节 largesize 与 16 字节头、`size===0` 延伸到末尾、`size<headerSize` break 防死循环，注释补 Range 边界说明 |
| AV-106 | 混音归一增益口径待判 → 答文补口径：1/N 最保守；N 路不相关信号能量约按 √N 增长，常用 1/√N + limiter 保响度（与代码 1/N + DynamicsCompressor 保持一致） |
| AV-112 | `jitterBufferTarget` 赋值后未回读（浏览器可裁剪/拒绝）；首包前 `packetsLost/(received+lost)` 0 分母 NaN；`getStats` 异常未捕获 → `applyTarget` 赋值后回读并 try/catch，日志输出回读生效值；lossPct 分母 0 记 0；`getStats` try/catch |
| AV-115 | `updateVisible` 连续调用逐条发信令 → 改为记录最新期望集合 `desired`，微任务合并时间窗，flush 按 `desired` 与 `subscribed` 差量发一条 `subscribe-batch`，同窗先加后减不产生自相矛盾包 |
| AV-128 | `currentLevel` 越界取 `levels[idx]` 崩、`currentLevel=-1`（自动档）下标负；升档无冷却 → 自动档/异常 ms 直接返回，索引 clamp；新增 `recoverCooldownMs`（默认 10s）与 `lastRecoverAt` 冷却 |
| AV-133 | 本地 AnalyserNode 的 AudioContext 未 resume；500ms 防抖直接丢弃后续事件，最后一次说话人可能永不生效；检测器无停止清理 → 手势内 resume；改尾沿防抖（pendingPeer 只记最新，窗口结束统一应用）；新增 `stop()` 清 interval/close ctx |
| AV-134 | `flush` 立即清空队列，非倒计时类消息从未渲染即丢且优先级未批处理；时差换算符号混用 → `push` 微任务批量 flush，统一按优先级排序后逐条交付 `onMessage`，倒计时改 `deadlineServerTs - (Date.now() + skew)` 并注明 skew=server-local |
| AV-135 | 答文声明"上麦失败回退"但 `goLive` 无 catch → negotiate 失败时关闭 RTC、`leaveRtc`、恢复 CDN 观看并重抛错误 |
| AV-142 | `videoEl.videoWidth=0` 时创建 0 尺寸 canvas 抽帧上传无效图 → 增加 `readyState < 2 || !videoWidth || !videoHeight` 守卫，提示并返回 false |
| AV-160 | 歌词 rAF 与音高 setInterval 无停止路径；AudioContext 未解锁 → `tick/stop` 管理 rAF 生命周期，记录 `pitchTimer`，新增 `destroy()` 停 rAF/清定时器/close ctx，音高采集上下文手势解锁 |
| AV-164 | 顶层 `giftStorm` 未定义（模块加载即 ReferenceError）；TopN 阈值硬编码 3 → 顶层显式构造实例（特效/计数钩子示意注入），`topN` 作为构造参数（默认 3），`flush` 空队列早退 |
| AV-166 | `onTimeUpdate` 同一秒内多次 timeupdate 重复 `saveProgress` → 记录 `lastSavedSec`，同一整秒只写一次，0 秒不保存 |

## 3. 不改/维持通过（23 条）

- `AV-090`：`canPlayType` 粒度粗与 `hvc1` 跨设备差异已在答文声明（真机矩阵 + 能力上报聚合），运行时代码仅做探测与上报，维持。
- `AV-093`：`frame_%03d` 连续命名且读后 `deleteFile`，逐帧 catch break 语义成立；`pickDecoder` 已有 `window.VideoDecoder` 守卫，维持。
- `AV-094`：每帧新建 canvas、`postprocess` 空壳、WebGPU 算子风险均为例行示意/答文已声明，维持。
- `AV-095`：`alertP0/P1` 为外部告警钩子属示意；存疑所提 NaN 问题在当前卡已由 `Math.max(1, arr.length)` 消除，维持。
- `AV-100`：纯速记数据卡，口径与 AV-007/027/035 等前文一致，抽查无冲突，维持。
- `AV-105`：`drawToCanvas/avccConfigBytes` 为上游示意变量，`decodeQueueSize` 打印演示背压概念，维持。
- `AV-110`：`cameraTrack` 为环境注入，SVC `scalabilityMode` 注释已限定 VP9/AV1，维持。
- `AV-114`：TS 块 + `PUBLIC_IP/worker/Peer` 属服务端伪代码骨架（注释已声明），维持。
- `AV-119`：`alertP1` 为外部钩子、`probeAll` 由调用方驱动轮询，示例无定时器封装需要，维持。
- `AV-120`：`fallbackToHls/switchToHlsFallback/videoEl` 为宿主环境示意，flv.js 配置与 API 用法正确，维持。
- `AV-121`：`trackFirstFrame` 为上报示意；fatal 错误映射未覆盖类型由 `?? (() => hls.destroy())` 兜底，维持。
- `AV-131`：`report` 为上报钩子示意；`t0>0` 守卫避免 start 前误报，rVFC 持续监听捕获后续首帧，维持。
- `AV-136`：`ttsStream` 为上游注入、`new Audio('bgm.mp3')` 为占位 URL 示意；rAF 常驻属推流页面生命周期（答文已声明），维持。
- `AV-139`：`sfu` 为环境注入；静音预连接换切换零等待属带宽/体验权衡（答文声明），维持。
- `AV-145`：`showConsentDialog/showGuide/isSafari` 为 UI/平台钩子示意，授权流程本身正确，维持。
- `AV-148`：RN 播放器事件名与封装属概览示意（卡内声明），维持。
- `AV-149`：`showStayHint` 为 UI 示意；iframe scheme 在现代浏览器受限已在答文"微信屏蔽自定义 Scheme"等坑位声明，维持。
- `AV-152`：`captionStore/pcm-capture.js` 为外部模块示意；16k 重采样依赖浏览器 `AudioContext({ sampleRate })` 支持，属接入注意项（已在答文"接入形态"条说明），维持。
- `AV-153`：动态 `import('rnnoise-wasm')` 解析依赖打包配置、`registerProcessor` 属 worklet 文件级声明（卡内已标"骨架"），维持。
- `AV-154`：`L2DModel/ttsClient` 为域模型注入示意，`setViseme(null)` 语义由模型层定义（卡内注释），维持。
- `AV-158`：`SignalChannel/SfuClient/isMobile/Delta` 为域模型示意，架构表达完整，维持。
- `AV-159`：整块为模板化 DSL/概念卡，`createLiveRoom` 与插件工厂为框架约定；mermaid 为本域结构图，维持。
- `AV-161`：私有方法为设计卡占位空壳、`audit` 为外部审计钩子示意，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（16 张含代码改动卡，TS 经 esbuild 转译）：`ALL OK`。
- 精确提交本批 17 张卡 + 本报告，未带入工作区其他未提交改动。
