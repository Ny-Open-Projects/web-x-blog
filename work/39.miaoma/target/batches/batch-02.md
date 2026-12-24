# Batch 02 第一遍检查报告

> 审核范围：01-开学典礼 / 02-前端原理，5 篇
> 检查重点：技术正确性、事实正确性、表述严谨性
> 铁律：work/source/ 只读，未修改任何原文
> 复现口径：本机 Node v22.23.4；文章口径 Node v20.20.2。跨版本差异条目均标为「存疑」。全局检查：5 篇均未发现机构/课堂用语残留、跨篇引用、多 H1、代码围栏未闭合。

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 面试复盘与失败归因 | 0 | 0 | 1 | 零硬错；一处把模糊反馈称作「具体」，归因措辞不严谨 |
| Promise与async的实现机制 | 3 | 0 | 2 | 手写实现在 resolve 一次性、thenable 时序、gen.throw 上有硬错 |
| V8垃圾回收与内存分析 | 2 | 2 | 2 | 两处数字硬错；大对象阈值与写屏障描述需二次复核 |
| V8对象模型与内联缓存 | 1 | 3 | 2 | 稀疏数组倍数硬错；状态码/delete/字段索引需二次复核 |
| 事件循环微任务与渲染帧 | 2 | 1 | 2 | 渲染与 rAF 顺序自相矛盾；Node 输出表漏列 setImmediate |

## 逐篇明细

### 1. 深入前端-面试辅导-面试复盘与失败归因.md

未发现明确硬错或存疑；仅 1 条严谨性问题。

#### [严谨性] 「具体反馈」的示例本身仍是模糊反馈
- 位置：L253
- 原文：> ④ 看反馈的具体性。能力问题的反馈通常具体，比如「基础需要加强」；匹配问题的反馈通常模糊，比如「方向不太合适」。
- 问题：小节标题强调「具体性」，但举的能力反馈「基础需要加强」与匹配反馈「方向不太合适」同为模糊措辞，只是归因维度不同。该表述会误导读者把模糊反馈当成能力问题的特征。
- 证据/复现：文档自证，同一句内两个示例的可具体程度相当。
- 建议：改为「反馈的指向不同：能力问题多指向知识/表达维度，匹配问题多指向方向/层级；两者都可能很模糊，不能只凭模糊程度判断」。

### 2. 深入前端-前端原理-Promise与async的实现机制.md

#### [硬错] 手写 Promise 缺少 resolve/reject 一次性闸门
- 位置：L82-L86（并见 L32、L122）
- 原文：> `if (this.state !== 'pending') return;` / `if (state === 'fulfilled' && value && typeof value.then === 'function') { value.then(...); return; }`
- 问题：手写版用 `state !== 'pending'` 当唯一一次性判据。`resolve(thenable)` 时 `state` 仍是 pending，后续 `resolve`/`reject` 会覆盖第一次调用；原生 Promise 的 resolve/reject 函数自身有一次性的 `[[AlreadyResolved]]` 闸门。这使 L32「多次 resolve 只认第一次」及「六组对拍逐项相同」的概括在 thenable 边界失效。
- 证据/复现：`node /tmp/batch02-repro.js` 输出：`[alreadyResolved] my:second | native:from-thenable`（同一 thenable 后紧跟第二次 `r('second')`）。
- 建议：给每个 resolve/reject 闭包增加独立的 `alreadyResolved` 标志（置位先于 thenable 判定），并补一组「resolve(thenable) 后再 resolve/reject」对拍用例。

#### [硬错] thenable 展开的手写时序与原生不一致
- 位置：L38、L84
- 原文：> 代价是 `resolve` 一个 thenable 会让敲定推迟到它的 `then` 回调执行之后，中间至少多一个微任务。 / `value.then(settle.bind(null, 'fulfilled'), settle.bind(null, 'rejected')); // thenable 展开`
- 问题：原生先入 `PromiseResolveThenableJob`（微任务）再调用 thenable 的 `then`；手写版在 `settle` 中同步调用 `then`。L36-L47 把原生 job 时序当成通用机制，但 L43-L45 的对拍只比最终值，未比时序。
- 证据/复现：`[thenable timing] thenable.then called > after new MyPromise > after new native Promise > my.then:v > thenable.then called > native.then:v`。手写版在同步阶段就调用了 thenable 的 `then`，原生版在同步代码之后才调用。
- 建议：手写版用 `queueMicrotask(() => value.then(...))` 接入展开，或明确标注「手写版只对齐结果，不对齐原生 job 时序」。

#### [硬错] 生成器驱动器的 gen.throw 分支为空，错误传播声称不成立
- 位置：L161（并见 L168、L174）
- 原文：> `Promise.resolve(r.value).then(step, e => { /* 用 gen.throw 把错误抛回生成器 */ });`
- 问题：错误分支只有注释，没有实现。被等待值拒绝时，驱动器返回的 Promise 既不 reject，也不把错误抛回生成器，生成器永久挂起；但 L168、L174 与 L332 均称 `try...catch` 跨 `await` 有效且「靠 `gen.throw`」。
- 证据/复现：`[gen.throw] PENDING`（拒绝后等 50ms 仍未 settle）。
- 建议：实现 `Promise.resolve(r.value).then(step, e => { let thrown; try { thrown = gen.throw(e); } catch (err) { return rej(err); } stepWithResult(thrown); })`，并补验证 `try { await bad(); } catch { ... }` 的用例。

#### [严谨性] 同延迟 race 的胜负依赖注册顺序，原文未说明
- 位置：L199（并见 L192）
- 原文：> `race` | 10 毫秒成功、10 毫秒失败 | 兑现，先敲定的是成功
- 问题：两个定时器同为 10ms 时，谁先敲定由定时器注册顺序决定，不是「成功」天然优先。表格未写注册顺序，容易被误读为成功方有优先级。
- 证据/复现：`[race same delay] ok registered first: ok | bad registered first: rejected:bad`。
- 建议：在输入列注明「成功先注册」或改成「先注册者先敲定；若失败先注册则输出 rejected」。

#### [严谨性] 「定时器会让回调晚于渲染」过度绝对
- 位置：L370
- 原文：> 定时器是宏任务，会让回调晚于渲染，还会受嵌套钳制的影响，与原生行为不一致。
- 问题：定时器任务与 rAF/渲染的先后取决于本轮是否到达渲染时机；HTML 事件循环中渲染是每轮可选步骤，不能表述为必然「晚于渲染」。与原生 Promise 不一致的核心在微任务队列，而非必然晚于渲染。
- 证据/复现：MDN rAF 表述为回调在「next repaint」之前执行；本次未做浏览器同机复现，按铁律标注「需二次复核浏览器实测」。
- 建议：改为「定时器是宏任务，排在微任务清空之后；它与渲染的先后视浏览器当轮渲染时机而定」。

### 3. 深入前端-前端原理-V8垃圾回收与内存分析.md

#### [硬错] MiB 换算常量写错
- 位置：L282
- 原文：> `(live / 1048560).toFixed(1) + ' MB'`
- 问题：1 MiB = 1048576 字节；1048560 少 16 字节。虽然 `toFixed(1)` 通常掩盖差异，但常量本身是明确的事实错误。
- 证据/复现：`1MiB-1048560 = 16`。
- 建议：改为 `1048576` 或 `1024 ** 2`，全文统一。

#### [硬错] 同一实验的回收前堆用量前后不一致
- 位置：L179、L401（并见 L190-L191）
- 原文：> 最后一点是 13.3 MB，强制回收之后残留 0.0 MB。 / 只制造垃圾的一组回收前 13.1 MB、强制回收后残留 0.0 MB
- 问题：同为「只制造垃圾」负载的回收前读数，正文/表格写 13.3 MB，面试考点写 13.1 MB。数字不自洽，且未附原始日志说明来源。
- 证据/复现：文档自证；文中未给出可直接对齐的原始采样日志。
- 建议：统一为 13.3 MB（或贴出对应日志并分别标注采样点），同步检查 L176 序列末值。

#### [存疑] 大对象阈值「约 128 KB」缺版本化依据
- 位置：L81（并见 L49、L106）
- 原文：> V8 规定单个对象超过约 128 KB 就不进普通新生代，而是单独分配
- 问题：V8 main 源码定义为 `kMaxRegularHeapObjectSize = (1 << (kPageSizeBits - 1))`，注释为「half of the page size」，具体字节随版本/配置变化。本次未取到 Node v20.20.2 对应 V8 的 `kPageSizeBits`，也未做 128KB 边界实测。
- 证据/复现：V8 `src/common/globals.h` 摘录：`constexpr int kMaxRegularHeapObjectSize = (1 << (kPageSizeBits - 1));`。缺：Node v20.20.2 对应版本源码与 128KB 上下边界的分配日志。
- 建议：补一条边界实验（如 120KB/128KB/136KB 对象分别落在哪个 space），或改写为「约一个页的一半，具体阈值随 V8 版本而变」。

#### [存疑] 写屏障描述与 V8 官方增量标记机制不一致
- 位置：L128
- 原文：> 如果来源是黑的而目标是白的，就把这条边记进一个叫 remembered set 的结构，标记结束时补扫。
- 问题：V8 官方《Concurrent Marking》描述增量写屏障是 Dijkstra 风格：发现 black→white 后把 white 对象直接标灰并放入 marking worklist（`set_color(value, grey); marking_worklist.push(value)`），不是「记边进 remembered set、结束补扫」。可能是把分代 remembered set 与并发标记 worklist 混写。
- 证据/复现：V8 博客《Concurrent Marking》原文引文：`if (color(object) == black && color(value) == white) { set_color(value, grey); marking_worklist.push(value); }`。缺：Node v20.20.2 源码中是否仍有原文所述结构。
- 建议：改为「把目标对象标灰并入标记工作队列；老→新引用另由分代写屏障记录」，并注明版本。

#### [严谨性] mark-compact 成本口径前后矛盾
- 位置：L5、L41
- 原文：> 老生代用标记清除加整理，成本随存活对象增长 / mark-compact | 老生代 | 三色标记，清除，整理 | 整个老生代的大小
- 问题：纲要称成本随存活对象增长，表格称与「整个老生代的大小」成正比。标记与整理主要处理存活对象和引用图，堆大小也会影响扫描范围，两者不能互换为同一口径。
- 证据/复现：文档自证；原文 L41 已与 L5 冲突。
- 建议：统一为「主要随存活对象与引用图规模增长，并受堆整体大小影响」。

#### [严谨性] 晋升规则写成固定「两次」又承认提前晋升
- 位置：L77、L107、L108
- 原文：> 复制两次之后 V8 把它晋升到老生代 / 活过两次 scavenge 的小对象 | 复制两次之后晋升 / 新生代使用区放不下的存活对象 | 回收时空间不足，提前晋升
- 问题：正文把晋升写成固定两次，表格又列出空间不足时提前晋升；V8 实际还受动态晋升阈值等因素影响，「两次」是教学简化而非硬规则。
- 证据/复现：文档自证（L108 与 L77/L107 冲突）；动态阈值需按版本源码二次复核。
- 建议：改为「通常经历多次 scavenge 后晋升，具体次数由 V8 的晋升阈值与空闲区容量决定；空间不足会提前晋升」。

### 4. 深入前端-前端原理-V8对象模型与内联缓存.md

#### [硬错] 稀疏数组慢「一千倍以上」与自身表格/纲要矛盾
- 位置：L240（并见 L10、L238）
- 原文：> 稀疏数组最慢，是一千倍以上的差距来源，它把每次下标访问都变成哈希查找。
- 问题：表中 Smi 1.122 毫秒、Dictionary 15.687 毫秒，约 14 倍；纲要 L10 也写「慢 14 倍」。「一千倍以上」与自身数据直接冲突。
- 证据/复现：`15.687/1.122 = 13.98`。
- 建议：改为「约十四倍」，并说明这是该组基准下的相对值。

#### [存疑] 状态码 81 的位释义与主流位表不符
- 位置：L193（并见 L188-L190、L269、L374、L388）
- 原文：> 状态码 81 是三个位的并：第 0 位表示这是函数，第 4 位表示当前有优化代码，第 6 位表示优化代码来自顶层优化编译器。
- 问题：第三方对 `%GetOptimizationStatus` 的位表给出：bit0=isFunction、bit4=isOptimized、bit5=isTurboFanned、bit6=isInterpreted、bit11=isTopmostFrameTurboFanned。原文把 bit6 解释为「顶层优化编译器」与该位表不符。本机 Node v22 预热后状态为 33793，未能复现原文 V8 11.3 的 81 语义。
- 证据/复现：`81 bits: bit0(1) + bit4(16) + bit6(64)`；`optimization status before/after: 33793 33793`；opti-status 源码 `isInterpreted: 2 ** 6, isTurboFanned: 2 ** 5, isTopmostFrameTurboFanned: 2 ** 11`。缺：V8 11.3 官方源码对该位的定义。
- 建议：按 Node v20.20.2 对应 V8 源码复核后再定稿；若位表属实，改为「bit6 表示处于解释执行，topmost 帧是否为 TurboFanned 是更高位」。

#### [存疑] 删除末尾属性后仍共享隐藏类/快速属性，本机未复现
- 位置：L83、L90、L288
- 原文：> 删除刚加的那个字段 | `HasFastProperties` 为 `true` / 删除最后添加的字段，V8 可以沿转移树退回上一个隐藏类，对象仍是快速属性 / `console.log('field removed   ', %HaveSameMap(a1, a2)); // true，沿转移树退回`
- 问题：本机 Node v22.23.4 实测删除最后添加属性后既不共享 Map，也不是快速属性。原文口径为 V8 11.3，可能是版本行为差异，需按目标版本复核才能判硬错。
- 证据/复现：`field removed   false fast: false`（脚本 `/tmp/batch02-v8.js`）。缺：Node v20.20.2 同脚本输出。
- 建议：补目标版本实测；若同样为 false，改为「删除任意属性通常转入字典模式，不应依赖沿转移树退回」。

#### [存疑] 单态 LoadHandler 的 field index = 3 与前文槽位示例不自洽
- 位置：L131（并见 L38-L41）
- 原文：> `[weak] <Map[40](HOLEY_ELEMENTS)>: LoadHandler(Smi)(kind = kField, is in object = 1, is double = 0, field index = 3)`
- 问题：前文两属性对象 `a`、`b` 的槽位是 0/1，L134 又直接把 `field index = 3` 解释为「槽位下标」，但未给出产生该日志的对象或读写点，读者无法对齐。
- 证据/复现：文档自证；本次未复现该 handler 日志。缺：生成该 `%DebugPrint` 对象的完整定义。
- 建议：补齐日志对应的对象定义并说明 `field index` 是否含对象头偏移；否则改用与前文 `{a,b}` 一致的样例。

#### [严谨性] 「第四行是关键」编号/逻辑错位
- 位置：L86
- 原文：> 前三行的道理已经在上一节说过：形状一致就共享隐藏类。第四行是关键，`{id, name}` 与 `{name, id}` 是两个隐藏类
- 问题：表中第二行「字段相同但添加顺序不同的两个实例 → false」已经说明顺序影响隐藏类；第四行只是字面量版本的重复，不是首次关键点。
- 证据/复现：对照 L78-L81 表格即可判定。
- 建议：改为「第二行与第四行共同说明顺序影响形状；前三行说明同序共享」。

#### [严谨性] 超态缓存的术语前后不统一
- 位置：L116、L157、L403
- 原文：> `MEGAMORPHIC` | 放弃逐个缓存，改走全局的桩缓存 / 超态则直接查一张全局的哈希表 / 超态放弃逐个比对，改查一张全局的哈希表。
- 问题：同一机制先称「全局的桩缓存」，后称「全局的哈希表」，未说明二者关系；容易让读者以为有两种实现。
- 证据/复现：文档自证，三处对同一状态给出不同名词。
- 建议：统一为 V8 语境的 global stub cache，并补一句「可理解为全局查找表；具体结构随版本变化」。

### 5. 深入前端-前端原理-事件循环微任务与渲染帧.md

#### [硬错] rAF、定时器、渲染的先后在文内自相矛盾
- 位置：L27、L42、L57（并见 L5）
- 原文：> 渲染 | 样式、布局、绘制、合成、`requestAnimationFrame` 回调 / `requestAnimationFrame` 在渲染之前，本帧的微任务与定时器都跑完才轮到它 / `R->>R: rAF 回调、样式、布局、绘制、合成`
- 问题：L5 定义「微任务清空 → 渲染 → 下一个宏任务」，L42 却把定时器（下一个宏任务）放到 rAF 之前；L27 把 rAF 排在合成之后，L57 又把 rAF 排在最前。MDN 明确 rAF 回调在下次重绘之前调用，L57 更接近正确顺序，L27/L42 需修。
- 证据/复现：文档自证（L5/L27/L42/L57 四种表述互冲）；MDN rAF：`tells the browser you wish to perform an animation. It requests the browser to call a user-supplied callback function before the next repaint.`。本次未做浏览器同机时间戳复现。
- 建议：统一为「同步任务 → 微任务清空 →（到了渲染时机）rAF 回调 → 样式/布局/绘制/合成 → 下一个任务」；把 L42 的「定时器都跑完」改为「本轮微任务清空后，若到了渲染时机先执行 rAF」，`requestIdleCallback` 是否同帧触发另按 L338 的边界说明。

#### [硬错] Node 输出对照表漏列代码里注册的 setImmediate
- 位置：L139-L151
- 原文：> `setImmediate(() => log('setImmediate'));        // 仅 Node` / `| Node | sync、nextTick、promise.then、queueMicrotask、setTimeout(0) |`
- 问题：代码注册了 5 类 Node 回调，输出表只列了 4 类（漏 `setImmediate`）；L153 又专门讨论它的先后，表格数据与代码和后续分析不一致。
- 证据/复现：本机两次运行 `/tmp/batch02-node-order.js` 均为：`sync → nextTick → promise.then → queueMicrotask → setTimeout(0) → setImmediate`（本机顺序；原文顺序随环境变，但「漏列」是确定的）。
- 建议：在 Node 行补入 `setImmediate`，并标为「位置不固定，见下文」；浏览器行保持不含该项。

#### [存疑] 用户手势失效归因过于绝对
- 位置：L242
- 原文：> 原因是用户点击这个宏任务早已结束，五步之后的回调虽然在微任务里，但中间夹着网络请求这样的宏任务，用户手势的标记已经失效。
- 问题：MDN 的 transient activation 有超时窗口，且可能被某些 API 消费；并非「点击宏任务一结束标记就失效」。是否拦截取决于具体 API、耗时与是否被消费。
- 证据/复现：MDN User activation：`Transient activation expires after a timeout (if not renewed by further interaction) and may also be consumed by some APIs`。缺：该 SDK 具体调用的 API、链路耗时与浏览器实测。
- 建议：改为「异步链路可能超出 transient activation 窗口或已消费该激活；需要激活的 API 尽量在点击回调中同步触发」。

#### [严谨性] requestIdleCallback「一定在本帧最后」与后文边界矛盾
- 位置：L42（并见 L338）
- 原文：> `requestIdleCallback` 排在这一帧的最后，剩下的预算归它。
- 问题：L42 写成必然在本帧执行，L338 又写「不一定，本帧预算用完时会被推迟」。前后对同一 API 的确定性描述不一致。
- 证据/复现：文档自证（L42 与 L338 冲突）。
- 建议：L42 改为「若本帧有剩余预算，`requestIdleCallback` 在帧末尾执行；否则推迟」。

#### [严谨性] rAF 读位置示例用注释代替实际读取
- 位置：L105-L111
- 原文：> `requestAnimationFrame(() => { box.style.transform = 'translateX(100px)'; /* 读位置 */ });`
- 问题：代码里「读位置」只是注释，照此运行不会读取几何信息，也无法复现文中「三个回调读到的横坐标都是 108」。注释不能作为可执行示例。
- 证据/复现：注释不产生任何读取；文中未给出 `getBoundingClientRect()` 或 `offsetLeft` 等实际语句。
- 建议：补上真实读取（如 `console.log(box.getBoundingClientRect().x)`），并说明强制同步布局的触发点。
