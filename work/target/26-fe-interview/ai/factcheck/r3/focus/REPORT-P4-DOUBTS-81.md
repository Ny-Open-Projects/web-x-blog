# REPORT-P4-DOUBTS-81：P4 存疑逐条裁决 第八十一批（g158）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g158 共 **11 条**存疑（H5-251、273、281、289、351、362、364、341、338、365、本组题面），均位于 `01-语言与基础/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 8 张**（H5-251、273、281、289、351、362、338、365）；**不改 2 条**（H5-341 修法取舍、H5-338 部分已并入修复）；**台账滞后/已处理 2 条**（H5-364 引用的 JS-169 实际存在且语境一致；本组题面悬空引用复扫为 0，破折号属全库规范不逐卡改）。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 8 blocks 8 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg158.mjs`，JS 块 AsyncFunction 注入 stub），覆盖 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| H5-251 | 答文写「install 事件里做预缓存（cache.addAll 全部资源）」，无独立 `cache.addAll` API → 改为「先 caches.open(版本) 再 cache.addAll 全部资源」，与代码一致 |
| H5-273 | EXIF 方向只处理 3/6/8，镜像方向 2/4/5/7 漏处理会左右/上下颠倒 → 新增 `ORIENT` 表覆盖 1~8：2 flipX、4 flipY、5 rot90+flipY（转置）、7 rot270+flipY（反置），canvas 在 rotate 后按需 scale；答文同步写「旋转/镜像绘制（8 种方向全覆盖）」 |
| H5-281 | 片段只定义 `frame` 循环不会自动开始 → 末尾补启动：`if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); }`（首帧对齐 last 避免 dt 巨大） |
| H5-289 | 顶层 `await` 仅模块可用、`writer.write()` 未 await、代码块后有多余口水话 → 包进 `async function connect()` 并 `connect()` 调用，`await writer.write(...)`，删除口水话 |
| H5-351 | 代码块后有多余口水话「补充一句：这套方案在真实项目里验证过…」 → 删除 |
| H5-362 | 答文乱句+笔误「usage 细分由 performane.storage 不提供」 → 改为「navigator.storage.estimate() 不提供 usage 细分」 |
| H5-338 | 声明了未使用的 `lastT`；松手不取消在途 touchmove 帧属有意取舍但未注明 → 删除 `lastT`，touchend 注释补「不取消在途的 touchmove 帧，最后一次位移不丢」 |
| H5-365 | 降级条件含 `Date.now() - start < 2000`，定时器被节流拖到 2s 后才触发时不再降级 → 去掉绝对时间窗，仅以 `visibilityState !== 'hidden'` 判断是否被 App 接管；800ms 抽为 `FALLBACK_DELAY_MS` 常量并注明经验值 |

## 3. 不改 / 台账滞后（3 条）

| 卡片 | 裁决 |
|---|---|
| H5-341 | 修法取舍：`setupStream` 返回连接便于调用方关闭，`onmessage` 保持原写法，逻辑自洽无缺陷，不改 |
| H5-364 | **台账滞后**：答文引用 `JS-169`，实查 `01-语言与基础/JS-169-BroadcastChannel-如何封装跨标签.md` 存在且正是 BroadcastChannel/storage 事件对比，引用有效，不改 |
| 本组题面 | 复扫组内 45 张卡的全部编号引用，当前无悬空引用（原记 1 处即 JS-169）；题面破折号 31 张属全库排版规范，留待全库统一处理，不改 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g158.txt` → `touched 8 blocks 8 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg158.mjs`）：
  - H5-251：install 先 `caches.open('v2')` 再 `addAll(ASSETS)`、activate 只删旧缓存、forceUpdate postMessage + controllerchange reload。
  - H5-273：EXIF 1~8 逐项验证尺寸是否互换、旋转角（0/180/90/270）、镜像 scale（2/4/5/7）、中心绘制坐标。
  - H5-281：加载自动排首帧、首帧 dt clamp 100、持续排帧、隐藏暂停不再排帧、恢复后从暂停点继续不累计暂停时间。
  - H5-289：async 包装后 `await write` 实际写入 JSON、无 WebTransport 时降级创建 WebSocket。
  - H5-351：反例读写交替（read/write/read/write），正解先批量读再批量写。
  - H5-362：空间足够不清理不申请持久化、不足时清理+persist、清理后仍不足抛 `QuotaExceededError`。
  - H5-338：同帧多次 touchmove 只排一次 rAF、越界阻尼 0.3、松手惯性衰减不取消在途帧、touchstart 打断取消惯性并重置后可再排帧。
  - H5-365：唤起 scheme 深链、800ms 定时、定时器延后到 5s 后仍降级、页面隐藏不降级、自定义兜底页生效。
- 结果：`ALL OK (8 cards: H5-251, H5-273, H5-281, H5-289, H5-351, H5-362, H5-338, H5-365)`。
- 本批只改上述 8 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
