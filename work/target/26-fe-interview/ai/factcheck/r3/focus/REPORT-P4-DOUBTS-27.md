# REPORT-P4-DOUBTS-27：P4 存疑逐条裁决 第二十六批（g104）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g104 共 **41 条**存疑（AV 系列，含 P4/P3/P2 标注；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：19 张卡**（AV-167/168/173/215/218/220/228/246/249/252/259/264/271/313/321/322/415/417/418）；**不改/维持通过：22 条**（AV-171、AV-175、AV-176、AV-181、AV-187、AV-197、AV-198、AV-219、AV-241、AV-242、AV-250、AV-273、AV-275、AV-287、AV-294、AV-296、AV-307、AV-310、AV-314、AV-317、AV-325、AV-327）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（TS 块经 esbuild 转译），覆盖 19 张改动的卡，`ALL OK`。
- 特别说明：AV-176 存疑称"侧链闪避名不符实：Compressor 挂在总线上"，核对当前卡已改为 AnalyserNode 监测人声 RMS + `bgmGain.gain.setTargetAtTime` 平滑压低（并注明 WebAudio 无原生 sidechain），属存疑描述滞后，维持不改。

## 2. 修复清单（19 张）

| 卡片 | 修复点 |
|---|---|
| AV-167 | 8s 定时录音与 min/maxDuration 门槛未联动；录音结束未停轨 → `recordSentence` 新增选项 `{ minDuration, maxDuration, sentenceMs }`，`durationMs` 夹在 `[min*1000, max*1000]`；`stopTimer` 与 `onstop` 联动清理；结束 `stream.getTracks().stop()` 释放麦克风 |
| AV-168 | 注释声明 1280x720 但 canvas 尺寸未设置 → 构造内显式 `canvas.width/height = 1280/720` |
| AV-173 | `stop()` 只清 interval，摄像头轨泄漏 → 保存 `this.cam`，`stop()` 停轨并置 null |
| AV-215 | 切换后旧 track 未 stop；无摄像头分支未移轨；devicechange 未 await 切换 → 固定 `videoSender` 引用（`replaceTrack(null)` 后仍可复用），无摄像头 `replaceTrack(null)` + 停旧轨 + `currentCamId=null`；切换后 `oldTrack.stop()`；`await this.switchCamera(...)` |
| AV-218 | 对比整条 candidate 串导致端口变化也触发 restartIce → 按 `typ + address` 集合判新公网候选，`triggerRestart` 去重同次切换只重启一次，恢复 connected 时复位；`connection.change` 在已连接时直接触发重启 |
| AV-220 | AudioContext 未 resume；每帧新建 Uint8Array；每帧 `getContext` → 手势内 resume（suspended 时注册一次性 pointerdown），预分配 `timeData/freqData`，缓存 `c2d`，每帧 `clearRect`，新增 `stop()` 取消 rAF 并 close ctx |
| AV-228 | `seg` 越界时 undefined 崩溃、偏移无钳位 → `segments` 空/越界收口到首/末片，`offset` 钳位 `[0, duration]`，`seek` 返回 boolean |
| AV-246 | rVFC 不支持环境无降级 → 检测 `requestVideoFrameCallback` 函数存在性，缺失走 `seeked` + `requestAnimationFrame` 后截帧 |
| AV-249 | classify 兜底过粗；DRM 判断被 `NotSupportedError` 抢先命中成死分支 → 业务 `kind` 白名单优先，其次 key/license/drm 文案判 `drm`，再 MediaError `code 4/3`、`NotSupportedError` 判 `decode`，`code 2`/`AbortError` 判 `network` |
| AV-252 | `browser.close()` 未还池、异常路径泄漏实例 → `patrol` 改 try/finally，优先 `pool.release(browser)`，无池管理能力时兜底 `browser.close()` |
| AV-259 | MSE `abort()` 重置解析器；`remove` 未等 `updateend` 即 append → 去掉 `abort()`，`remove(0, Infinity)` 等 `updateend` 后再 `fetch/appendInit/appendFrom` |
| AV-264 | 权限失败后仍给"切换 WiFi"建议；测速/回环异常误标成权限错误 → `getUserMedia` 单独 try/catch 记 `permissionError`，带宽测速与回环各自 try/catch 仅影响 `network`/`speaker`，advice 按 permission/network/camera/speaker 分级 |
| AV-271 | 检测后立即返回恒为 false；无停止清理 → `await ctx.resume()`，测试音播完 `1100ms` 后判定，清 `onaudioprocess`、断开节点并 `ctx.close()`，注释标注生产换 AudioWorklet |
| AV-313 | exposures 为 0 时 ctr=NaN → `rate()` 0 曝光记 0，任一组 0 曝光时 `significant:false` 不判显著 |
| AV-321 | `% 100 > 1` 实为 2% 抽样 → 改为 `hashStr(userId) % 100 !== 0` 精确 1% |
| AV-322 | `allSettled` 部分失败不重试单任务 → 每项包一层 `retry(fn, 1)`（失败重试 1 次），report 增 `failed` 计数 |
| AV-415 | 游离注释 `// 342`；state 事件未发；空清单/失败不报错；追帧未落地；master/playlist 返回形状含糊 → 删死注释；`setState` 发 loading/ready/stalled/error；`fetchWithRetry` 重试 2 次后 `onerror`；空清单报 `empty playlist`；master 按 `downlink` 选不超过带宽估计的最高码率；`loop` 缓冲充足 sleep + 贴缓冲末尾追帧；`destroy()`；注释明确 parseHLS 返回 `{ levels?, segments? }` |
| AV-417 | 宣称"页面隐藏期间不计时"未实现；seek 被计入观看时长 → 监听 `visibilitychange`：隐藏结算当前 stall 并停表/停计时，恢复重置 `_lastTime`；`timeupdate` 增量 `delta < 1.5s` 才计入（seek 不计）；抽 `_closeStall()`；`report` 零值兜底 |
| AV-418 | 重复 play 只测首次/已有进度复用未实现；abort 未计失败；loadeddata 只打点不结束 → `currentTime > 0` 返回 `{ reused:true }`，进行中复用同一 Promise，同 `currentSrc` 结果缓存；监听 `abort/error` 计失败；`loadeddata` 打点并完成测量；done 补移除 abort/error 监听 |

## 3. 不改/维持通过（22 条）

- `AV-171`：`muxer/applyEffects` 为上游示意，帧全量驻内存已在答文声明"长任务监控内存"；分段并行/重试在注释声明，属索引卡，维持。
- `AV-175`：TS 块，`WebSocket` 注入，限频/停止/预置位指令逻辑完整，维持。
- `AV-176`：存疑描述滞后，当前卡已用 AnalyserNode + `bgmGain.setTargetAtTime` 实现说话压低音乐，并注明 WebAudio 无原生 sidechain；`SfxPool/whip` 为外部示意，维持。
- `AV-181`：insertable streams 新旧接口路径属能力探测示意，`outboundBytes` 差分由调用方计算（注释已声明），维持。
- `AV-187`：TS 块，`prev` Map 按 `r.id` 差分正确，RTT 用当前 nominated pair 的 `currentRoundTripTime`（秒→毫秒），维持。
- `AV-197`：`probePlayback` 为实播验证钩子示意，`CANDIDATES` 注释示例，矩阵探针结构完整，维持。
- `AV-198`：TS 块，`hash` 为注入示意，`GuardMonitor.check` 熔断判定公式正确（劣化率相对基线），维持。
- `AV-219`：`subscribePeer/onKicked` 为上层示意，`pending` 超时不自动重试已在注释声明"超时重试上层"，`cleanup` 已清 timer 并 reject，维持。
- `AV-241`：接线/增益/拆除函数齐全，`setTargetAtTime` 平滑，恢复函数已解绑节点，实现正确，维持。
- `AV-242`：Worklet 独立文件为注释声明，简化门限非真谱减已在答文声明性能取舍，维持。
- `AV-250`：`loadImage/formatTs` 为示意；hover 高频查表属演示简化，`findLast` 等边界已处理，维持。
- `AV-273`：测试常驻源（canvas setInterval + AudioContext）不清理可辩，1kHz 与注释一致，维持。
- `AV-275`：`waitForEvent/settle` 为测试工具示意，速率 `wait:null` 由 settle 兜底，断言矩阵结构完整，维持。
- `AV-287`：`probeCodecs/wrapWithLegacyTransform` 为示意，compatMatrix 为简化速记（真机矩阵需持续更新），维持。
- `AV-294`：0Hz 静音载波 + gain 0 维持音频会话为 iOS 策略经验值（不保证），MediaSession 需真实媒体元素联动，答文已列分级手段，维持。
- `AV-296`：布局模板与 slots 映射正确，pip 上限 `slice(0,1)` 封口，实现正确，维持。
- `AV-307`：`api/renderRoom/GIFT_ICON_LIST/connectWS` 为宿主/业务示意，进场快照 + 预加载思路完整，维持。
- `AV-310`：`collectLiveMetrics/getHistoricalAvg` 为示意，建议阈值固定属口径可辩（复盘规则库），维持。
- `AV-314`：`api/formatTs` 为示意，`effectiveSeconds` 依赖 AV-280 tracker 注入链（已修），维持。
- `AV-317`：`idempotentStore/db/tx/payService/diff/fire` 为服务端示意，幂等键 + 唯一约束冲突回读 + T+1 对账结构完整，维持。
- `AV-325`：实现正确（原译文双行、译文淡入、失败保留原文），`mtService/detectLanguage/TRANSLATABLE` 为示意，维持。
- `AV-327`：实现正确（通道选择/勿扰延迟/深链齐全），`pushService/getSubscribers/inDND/queueForLater` 为示意，维持。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（19 张改动卡，含 TS 经 esbuild 转译）：`ALL OK`。
- 精确提交本批 19 张卡 + 本报告，未带入工作区其他未提交改动。
