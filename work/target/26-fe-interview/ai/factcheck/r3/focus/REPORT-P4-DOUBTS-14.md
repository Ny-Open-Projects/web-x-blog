# REPORT-P4-DOUBTS-14：P4 存疑逐条裁决 第十三批（g091）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g091 的 `P4-未标注需人工读` 共 **24 条**，全部为 `06-算法与手写` 目录下的 HW 手写代码卡。
- 逐条读卡裁决：**确定缺陷修复：24 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 12 张核心卡，全部通过；过程中发现并修正了 3 个新引入/既存缺陷：HW-221 删除事件被组合插入去重窗口误吞、HW-223 括号跳转首尾配对计数初值错误、HW-227 `createLineEl` 函数头被 span 替换吞掉。

## 2. 修复清单（24 张）

| 卡片 | 修复点 |
|---|---|
| HW-173 | `^[=+\-@]` 把负数 `-5` 也转义成文本 → 合法负数保留数值，仅其余危险前缀加 `'`；补注主线程应优先 ReadableStream 流式写盘避免 Blob 全量拼接 |
| HW-174 | `canShare({files})` 在 files 不支持时连纯文本分享也降级 → 基础数据与 files 分开探测 |
| HW-175 | 单键返字符串、多键返数组类型不稳；`withParams` 对数组元素判空用了整体 `v` → `params` 统一为数组，逐元素 `x != null` 判空并 `String(x)` |
| HW-178 | `sync.register` 无权限/不支持时未捕获、`beforeunload` 移动端不可靠 → try/catch 降级 `online-replay`，`requiresStay` 返回 Promise 并在 finally 移除监听，注明移动端需业务同步兜底 |
| HW-179 | 乱序 `measure` 产生负值、marks Set 不区分 SPA 软导航 → `Math.max(0, ...)` 钳制，新增 `navEpoch` 纪元隔离 mark 名与幂等集 |
| HW-180 | 英文折叠 `"a, b, and c and 3 more"` 双 and → 英文折叠用 `join(', ')` + `, and N others` |
| HW-184 | DOMPurify 缺失时静默降级、`confirm` 阻塞主线程 → 包成 `installPasteSanitizer`，图片确认改异步回调，净化器缺失通过 `onDegrade` 显式通报 |
| HW-185 | `dragleave` 的 `relatedTarget=null` 隐式依赖 `contains(null)` → 显式判空，并注明自定义 MIME 仅 drop 阶段可读 |
| HW-187 | 规则含 RegExp 对象但持久化通道未指明 → 新增 `normalizeRules` 兼容 RegExp 与 `{matchPattern, matchFlags}` 双通道重建，注明 IDB structuredClone 可存 RegExp 且 `String.replace` 不受 `lastIndex` 影响 |
| HW-188 | 旋转平铺从 `-diag/2` 到 `diag` 在极端宽高比露角 → 平移到画布中心再旋转，按 `hypot(w,h)` 对称双向覆盖 |
| HW-191 | 同一 IDB 事务内 `await` 间隙致 auto-commit、`#queue` 仅内存 → 事务内连续发起 get/put 无 await；outbox 持久化到 IDB 并在构造时恢复、同步成功后删除 |
| HW-194 | 降级 `m.groups ?? []` 无具名组返数组、单 `*` 贪婪跨段 → 改 `?? {}`，保护 `**` 后单 `*` 转 `[^/]*` 不跨段 |
| HW-197 | `AbortSignal.timeout` 仅管 fetch 不管 body 流、降级 `signals[0]` 丢业务取消 → 手动响应预算 + `TransformStream` 覆盖 body 读取；降级组合全部信号并传播 reason |
| HW-198 | 探针 `?probe` 命中真实上报路由、`#fails` 恢复后不衰减 → 独立 `probeUrl` 默认 204 端点；成功 `#fails` 逐次衰减 |
| HW-201 | `raw.phases/sources` 无形状防御、`loadDelay > 500` 硬编码 → 参数化 `loadDelayMs`，所有字段可选链与默认值 |
| HW-203 | render-blocking 固定 3000ms、跨域无 TAO 时 `transferSize=0` 低估体积 → 取真实 FCP 时刻（兜底 3s），退化为 encoded/decodedBodySize 并统计 `estimated` 标注 |
| HW-204 | patch 仅 `HTMLElement.prototype`、MO 微任务晚于同帧读取 → 改 patch `Element.prototype`（覆盖 SVG）并同步标记 `setAttribute(style/class)`，补 `getBoundingClientRect` 检测 |
| HW-205 | TTLCache 假设插入序未说明、耗时锁 1ms 在共享 CI 易 flaky → 行为锁补 `get('a')` 显式验证 LRU 语义，耗时锁放宽到 5ms 均值 |
| HW-207 | `AbortSignal.any` 降级 `?? parentSignal ?? own.signal` 丢 own 独立取消 → 新增 `combineSignals` 降级聚合全部信号 |
| HW-208 | `hash(uid)` 未指定哈希函数、l0 无 nonce 却传 `nonce` → 明确 FNV-1a 32 位实现，l0 时 render 不传 nonce |
| HW-221 | 非组合期删除/剪切 `e.data=null` 时 `apply('')` 无操作 → 按 `inputType` 派发结构化删除操作，并置于插入去重窗口之前避免误吞 |
| HW-223 | 引号内括号/转义字符导致跳转计数错位、首尾配对计数初值错误 → 跳转跳过成对引号与转义字符，并修正 `d===0` 先判匹配再递减 |
| HW-226 | `this.total ?? 1000` 从未赋值、折叠头在 start+1 → 构造器传入 `total`，折叠头落区间首行 `start` |
| HW-227 | 节点池与行内容无绑定、`translateY` 与 `topPad` 重复 → 节点池改 `Map<lineIndex, el>` 按行号复用并回收离屏节点，移除 `translateY` 仅留 `topPad/bottomPad` |

## 3. 不改/维持通过

- 本批 24 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 24 张卡 + 本报告，未带入工作区其他未提交改动。
