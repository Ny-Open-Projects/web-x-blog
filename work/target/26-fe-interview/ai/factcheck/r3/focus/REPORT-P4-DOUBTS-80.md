# REPORT-P4-DOUBTS-80：P4 存疑逐条裁决 并行批 g157（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g157 共 **12 条**存疑行：11 张卡（CSS-192、CSS-238、CSS-283、H5-145、H5-202、H5-215、H5-217、H5-218、H5-222、H5-230、H5-238）+ 1 条全局题面备注；组内 45 张卡（`01-语言与基础/`）。
- 逐条读卡裁决：**修复 9 张**（CSS-192、CSS-238、CSS-283、H5-145、H5-202、H5-215、H5-217、H5-218、H5-222），**不改维持 2 张**（H5-230、H5-238）+ 全局题面备注。
- 局部语法校验（仅本批 touched 文件）：`touched 10 blocks 10 fails 0`；全库复扫由主会话提交前统一执行。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg157.mjs`），覆盖 9 张改动卡，`ALL OK`。

## 2. 修复清单（9 张）

| 卡片 | 修复点 |
|---|---|
| CSS-192 | 答文写「rAF 间隔统计（越 16.7ms 越掉帧）」是 60fps 口径，代码默认 `budgetMs = 20`（50fps）→ 两面并存；上报字段 `rate` 实为掉帧比例而非 fps → 默认预算统一为 `16.7`（注释注明 50fps 可传 20），上报改为 `{ dropRate, frames }`，答文同步写明「60fps 基准 16.7ms、预算可配」 |
| CSS-238 | 答文只讲用法未提「同一时刻同名 `view-transition-name` 只能一个，重名会跳过整次过渡」的约束（代码注释里有）→ 答文补「元素约束」一条，与代码注释一致 |
| CSS-283 | 答文乱句「浏览器被迫立也就是说同步 layout」→ 改为「浏览器被迫立即同步 layout」 |
| H5-145 | `adjustRate(drift)` 方向反了：`drift = videoPts - audioClock`，示例注释用的是 `videoEl.playbackRate`（调视频侧速率），视频超前（drift>0）应降速，原式 `1 + clamp(drift/10)` 却给 >1 → 改为 `1 - clamp(drift/10)` 并补注释，与答文 0.98~1.02 区间自洽 |
| H5-202 | 示例依赖未声明的 `canvas/ctx/w/h/drawDynamic` 页面全局 → 拆为 `createTextLayer({width,height,texts,font})` 与 `startFrame({ctx,layer,drawDynamic,width,height})`，并返回停止函数（`cancelAnimationFrame`）避免 RAF 循环泄漏 |
| H5-215 | 答文「2 的幂纹理全面支持 mipmap」表述错误（WebGL1 本来就支持 POT+mipmap，WebGL2 是解除 NPOT 限制）→ 改为「解除 NPOT 限制（非 2 的幂纹理也支持 mipmap 和重复模式，3D 纹理同样可用）」 |
| H5-217 | 示例写在普通脚本的顶层 `await` 且 `requestAdapter()` 未判空 → 包成 `async function initWebGPU()`（顶层 await 仅 ES 模块可用），`!navigator.gpu` 与 `!adapter` 两处判空均返回 `null` 走 WebGL 降级 |
| H5-218 | 答文「停止前最后一帧可能丢失（补 flush 逻辑）」与 `MediaRecorder.stop()` 语义不符（stop 会再触发一次 `dataavailable`，无需额外 flush/requestData）→ 答文改正；下载文件名固定 `rec.webm` 但 mimeType 可能落到 mp4 → 扩展名跟随容器（`ext = mimeType.includes('mp4') ? 'mp4' : 'webm'`）；`stream.getVideoTracks()[0].onended` 对纯音频流会抛错 → 判空后赋值（不能写 `?.onended =`，属非法赋值目标） |
| H5-222 | 代码块后多余口水话「补充一句：这套方案在真实项目里验证过……」→ 删除；`addSourceBuffer` 的 codec 字符串加注释说明须与分片实际编码一致（`avc1.64001f` 为 H.264 示意） |

## 3. 不改维持（2 张 + 全局备注）

| 卡片 | 裁决 |
|---|---|
| H5-230 | SharedWorker 垫片无 `port` 属沙箱工具限制；`onconnect = ({ ports: [port] }) => {...}` 在 worker 经典脚本中成立，只转发给其余 port 不回声，逻辑正确。维持 |
| H5-238 | `AudioWorkletProcessor` / `registerProcessor` 是 `AudioWorkletGlobalScope` 全局、`main.js` 顶层 await 是模块语义，二者同块在实跑器必报 ERR，属宿主环境限制；处理器与主线程注册两段代码本身核对无误（`parameterDescriptors`、128 样本、`return true` 保活）。维持 |
| 全局题面备注 | 破折号 20 张、跨卡引用 2 处、悬空 0，属题库全局文本治理范围。记录备查 |

## 4. 验证与提交

- 局部语法校验：`touched 10 blocks 10 fails 0`（`scoped_check.js`）。
- 实抽冒烟（`/tmp/tg157.mjs`，9 卡）：CSS-192（16.7 基准：10/16/20ms 三帧 → `frames=3, dropRate=1/3`；`auditAnimation` 识别非合成属性 `width`）、CSS-238（抛错/正常/无 API 三路）、CSS-283（读写分离后高度正确）、H5-145（wait/drop/render 与 `adjustRate` 方向：0.1→<1、-0.1→>1、±1→0.98/1.02）、H5-202（停止后不再执行帧回调）、H5-215（webgl2 建 VAO / 降级 webgl）、H5-217（无 gpu / 无 adapter → null，成功返回 device+pipeline）、H5-218（vp9 不支持落 vp8，mp4 → `rec.mp4`，空 videoTracks 不抛）、H5-222（sourceopen 后两段依次 append + endOfStream）：`ALL OK (9 cards)`。
- 提交：主会话（前端1）全库复扫 `fails 0` 后精确暂存并推送。
