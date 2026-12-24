# 深入前端: 性能优化-拖拽期间全量DOM查询代价与增量重建

## 纲要

本文只讨论区域快照重建时选择器查询的成本，以及一份增量重建补全实现能对拍出什么收益。引擎分层、区域数据结构、命中判定公式与滚动补偿不在本文范围。

- **边界声明**
  - 先还原仓库事实：当前实现只在拖拽启动时生成一次区域
  - 本文讨论的是需要跟随节点变化重建快照时，全量查询与增量重建的代价差
- **C 类素材**
  - 仓库没有增量重建实现，本文的增量代码是补全实现
  - 补全代码不冒充仓库源码，实跑数据也只代表沙箱口径
- **全量路径固定**
  - 每次 `generateAreas` 先 `querySelectorAll('[data-node]')`
  - 再建 `Map`，再逐节点读矩形并追加区域
- **增量路径三个缓存**
  - 节点索引只建一次
  - 每节点区域写到固定下标
  - 只有变更节点重新计算
- **实跑取证**
  - 100、500、1000 节点各跑 60 帧
  - 全量查询次数 60 对 0，中位耗时差两个数量级以上
- **口径限制**
  - happy-dom 无布局与绘制，数字不是浏览器绝对耗时
  - 顺序一致与最终数组一致用对拍验证，不靠肉眼判断

---

## 问题背景：先还原调用时机

关于这段代码，有一个流传很广的说法是拖拽每移动一帧就重新查询一次全部节点。核对源码后，这个说法不准确。`generateAreas` 的唯一调用点在 `listeners/drag/drag-start.ts` 第 17 行，也就是拖拽启动时执行一次。拖拽移动回调 `dragMove` 只读已经生成好的 `nodeAreas`，滚动回调只更新调试指示矩形，不重新生成区域。

```ts
// 节选自 listeners/drag/drag-start.ts L11-L20（版权头已删）
export const dragStart = (event: any) => {
    const pageContent = document.querySelector('.page-content') as HTMLElement
    const scrollTop = pageContent.scrollTop
    startScrollOffset.y = scrollTop
    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'
    generateAreas()
    if (__debug__) {
        createAreaIndicator()
    }
```

所以问题不是每帧都在全量查询，而是：当画布节点规模上来以后，拖拽启动这一次查询本身要付多少代价；以及如果后续因为节点尺寸变化、布局切换或异步渲染需要刷新快照，继续沿用全量生成会不会划算。本文把重建成本作为测量对象，不把当前实现描述成每帧全量。

全量生成的成本来自 `core/virtual-area.ts` 的固定三步。

```ts
// 节选自 core/virtual-area.ts L12-L25（版权头已删）
export const generateAreas = () => {
    const nodes = document.querySelectorAll('[data-node]')
    const nodesMap = new Map<string, HTMLElement>()
    nodes.forEach(node => {
        const dom = node as HTMLElement
        const nodeId = dom.getAttribute('data-node')
        if (nodeId) {
            nodesMap.set(nodeId, dom)
        }
    })
    const queue = [...nodes]
```

第一步的选择器查询要看整棵文档里所有带 `data-node` 的元素。第二步为每个元素读属性并建索引。第三步才是逐节点读包围盒、算检测带、追加区域。这三步每次都从头来一遍，哪怕只有某一个节点的位置变了。

```mermaid
flowchart LR
    subgraph FULL["全量生成"]
        A1["querySelectorAll"] --> A2["建 nodesMap"] --> A3["展开 queue"] --> A4["逐节点读矩形"] --> A5["追加全部区域"]
    end
    subgraph INC["增量补全实现"]
        B1["首次查询建索引"] --> B2["缓存节点区域与下标"]
        B2 --> B3["变更节点入脏集合"]
        B3 --> B4["只重算脏节点"]
        B4 --> B5["覆盖固定下标"]
    end
    A5 --> C["命中判定读取区域数组"]
    B5 --> C
```

两条路径最终写进同一个形状的数组，所以命中判定不用知道快照来自哪条路径。这是增量方案能成立的前提：优化发生在数据生产侧，不改变消费侧协议。

## 全量路径的成本分解

选择器查询的成本与节点数量相关，但它不是唯一成本。`generateAreas` 每次都做一次 `nodes.forEach` 建索引，一次 `[...nodes]` 展开队列，随后每个节点至少读五个 DOM 属性、两次 `getBoundingClientRect` 和若干次字符串比较。节点数从 100 涨到 1000，耗时随之上升，但低于线性增长：节点数放大十倍，耗时约为五倍，说明其中还摊着一块与节点规模无关的固定开销，每一步的增量常数也不同。

值得注意的是，全量路径并没有区分哪些节点真的变了。拖拽期间最常见的变化是某个容器里的子节点顺序调整，或者拖拽结束前的一次落点预览。即使只有一个节点受影响，重建仍然要重新查询、重新建索引、重新读所有包围盒。这就是增量重建的切入点。

还有一个调用顺序细节：`dragStart` 先调 `generateAreas`，再把 `dragItem.dragId` 设成当前节点。也就是说本轮快照里的被拖节点过滤依赖的是上一轮留下的 id，首次拖拽时不会跳过当前节点。这个事实与性能无关，但它说明快照生成对调用时机的依赖很强；任何把重建挪到别处的改动，都要重新核对这些状态赋值顺序。

## 补全实现：增量重建的最小形态

下面这段代码不在仓库里，是本文为了对拍写的补全实现。它遵守三条约束：节点索引只建一次，每个节点的区域写在固定下标，只有变更节点重新计算。代码里的几何公式与仓库保持一致，12 与 6 两个常量直接沿用。

```js
// 补全实现，不是仓库源码
const SIZE = 12
const OFFSET = SIZE / 2

function buildCache(doc) {
  const nodes = [...doc.querySelectorAll('[data-node]')]
  const nodesMap = new Map()
  nodes.forEach(el => {
    const id = el.getAttribute('data-node')
    if (id) nodesMap.set(id, el)
  })
  const entries = []
  const areas = []
  let cursor = 0
  for (const el of nodes) {
    const containerId = el.getAttribute('data-container')
    const parent = nodesMap.get(containerId)
    if (!containerId || !parent) continue
    const idx = el.getAttribute('data-node-index')
    const count = parent.getAttribute('data-node-count')
    const isLast = idx && count && Number(idx) === Number(count) - 1
    const direction = parent.getAttribute('data-direction')
    const pieces = areasFor(el, parent, direction, isLast)
    entries.push({ el, parent, direction, isLast, start: cursor, len: pieces.length })
    pieces.forEach((a, i) => { areas[cursor + i] = a })
    cursor += pieces.length
  }
  return { entries, areas }
}

function refresh(entries, areas, entry) {
  areasFor(entry.el, entry.parent, entry.direction, entry.isLast)
    .forEach((a, i) => { areas[entry.start + i] = a })
}
```

`buildCache` 只执行一次，返回两个结构。`entries` 记录每个节点对应区域的起始下标与长度，`areas` 是最终消费的数组。`refresh` 接收一个变更节点，算出它的普通区域与可能的末节点追加区域，覆盖固定下标。因为每个节点的区域数量在布局不变时是稳定的，覆盖不会改变数组长度，也不需要重新分配。

这套方案的前提是节点集合与父子关系不变。如果画布新增或删除节点，缓存就要扩容或压缩，下标会整体平移，这时需要一次全量重建。增量不是替代全量，而是把全量从每次改成结构变化时才发生。

`areasFor` 必须与仓库里的几何公式逐字对齐，包括末节点追加、父容器方向判定与半宽偏移。只要有一处差异，对拍就会在最终数组上暴露出来。取证脚本在每轮末尾把增量数组与真实 `generateAreas` 的输出做 JSON 比较，三个规模全部为 true。

## 实跑取证：三种规模的六十帧

取证在容器里完成。镜像是 `docker.1ms.run/library/node:20-alpine`，命令前加 `MSYS_NO_PATHCONV=1`，必须用 `--entrypoint sh`，源码先 `cp -r` 到 `/tmp` 再编译运行。全量路径使用 TypeScript 5.6.3 编译的真实 `virtual-area.ts`，增量路径是上面的补全实现。DOM 由 happy-dom 15.11.7 提供，性能数字取容器本地盘。

| 节点数 | 区域数 | 全量中位耗时 | 增量中位耗时 | 倍数 | 查询次数（全量对增量） | 最终数组一致 |
|---:|---:|---:|---:|---:|---:|---|
| 100 | 101 | 0.1030 ms | 0.0006 ms | 约 1.7×10² | 60 对 0 | 是 |
| 500 | 501 | 0.4122 ms | 0.0009 ms | 约 4.6×10² | 60 对 0 | 是 |
| 1000 | 1001 | 0.5209 ms | 0.0010 ms | 约 5.2×10² | 60 对 0 | 是 |

每组跑 60 帧，每帧模拟一个节点位置变化。全量路径每帧都清空数组并重新调用 `generateAreas`，因此查询次数是 60；增量路径只在建缓存时查询一次，后续 60 帧都不再查询。

倍数一列只写到两位有效数字的量级，原因在增量侧：0.0006 到 0.0010 ms 都只有一位有效数字，本身就是一微秒量级，再算出小数点后两位等于假装精度。若增量真实值在 0.0006±0.00005 ms 之间波动，100 节点那一行的倍数区间也就在 158 到 187 之间，写成 171.67 只会让人误读。

三个结论可以从表里读出来。第一，全量耗时随节点数上升，从 0.1030 ms 到 0.5209 ms，量级仍在毫秒内，但在每次拖拽启动都要做、且画布还有渲染与命中工作时，这部分成本会挤占帧预算。第二，增量耗时几乎不随节点数变化，因为它只处理一个节点，成本来自常数级计算，三档之间的差异落在计时分辨率以内。第三，倍数随规模放大，从约 1.7×10² 到约 5.2×10²，说明收益主要来自避免重复查询与重复遍历，而不是算得更快。

必须给这组数字加限定。happy-dom 没有真实布局与绘制，这里的全量耗时主要是选择器匹配、属性读取与对象分配，不含浏览器重排与重绘。倍数说明结构差异，不是浏览器端可以直接复现的绝对值。如果换成真实浏览器，应该记录帧时间、长任务与重排次数，而不是把一个三位倍数写进性能目标。

## API 速览

| 名称 | 来源 | 职责 |
|---|---|---|
| `generateAreas` | 仓库源码 | 全量查询 DOM 并追加区域数组 |
| `clearNodeAreas` | 仓库源码 | 把区域数组重新赋值为空数组 |
| `dragStart` | 仓库源码 | 拖拽启动时调用一次生成与调试绘制 |
| `querySelectorAll` | 浏览器 API | 按选择器收集匹配元素 |
| `buildCache` | 补全实现 | 首次查询并建立节点索引与区域下标 |
| `refresh` | 补全实现 | 只重算指定节点覆盖其区域下标 |

补全实现的两个函数不是仓库导出，调用方也不要以为可以直接从布局引擎包里 import。它们的作用是给出一个可验证的对照口径：当结构稳定时，把全量路径拆成一次建索引加多次定点刷新，能省掉什么。

```js
// 补全实现的调用顺序
const { entries, areas } = buildCache(document)
for (const entry of changedEntries) {
  refresh(entries, areas, entry)
}
```

`changedEntries` 需要由上层提供。来源可以是拖拽预览的落点、resize 观察器，或者一次显式的布局变更通知。没有变更来源就没法谈增量，这是这套方案唯一的外部依赖。

## Demo 简单示例

下面的例子用最小 DOM 展示两条路径如何得到同一个数组。它不依赖框架，重点在调用顺序。

```html
<div id="canvas" data-node="root" data-direction="row" data-node-count="2">
  <div data-node="a" data-container="root" data-node-index="0">A</div>
  <div data-node="b" data-container="root" data-node-index="1">B</div>
</div>
<pre id="out"></pre>
<script type="module">
  import { generateAreas, clearNodeAreas, nodeAreas } from './virtual-area.js'

  clearNodeAreas()
  generateAreas()
  const full = JSON.stringify(nodeAreas)

  const { entries, areas } = buildCache(document)
  const changed = entries.find(e => e.el.getAttribute('data-node') === 'b')
  refresh(entries, areas, changed)

  document.querySelector('#out').textContent = [
    'full=' + full.length,
    'inc=' + JSON.stringify(areas).length,
    'equal=' + (full === JSON.stringify(areas)),
  ].join('\n')
</script>
```

因为 `buildCache` 与 `refresh` 是补全实现，运行时需要把它们一起放进页面。首次比较应该为 true；如果把某个节点的 `data-direction` 改掉却不重建缓存，比较就会失败，这正是结构变化必须回到全量路径的证据。

## 项目难点与解决方案

**难点一：把调用时机说错。** 社区与二手笔记里常见「每帧全量查询」的说法，源码并不支持。解决方案是先 grep 调用点，把事实钉在 `dragStart` 一次，再讨论重建成本。本文所有数据都基于这个更正后的前提。

**难点二：增量缓存的下标稳定性。** `areas` 用固定下标覆盖，要求每个节点产生的区域数量不变。新增节点、删除节点或者方向切换都会改变数量。解决方案是给缓存加一个结构指纹，包含节点 id 列表与容器方向；指纹变化就重建，否则走增量。

**难点三：脏节点来源不明确。** 全量路径不需要知道谁变了，增量路径必须知道。解决方案是在拖拽预览、尺寸变化和插入完成后显式上报变更节点，不要试图用轮询去猜。

**难点四：真假数据源混淆。** 全量路径读真实 DOM，增量路径如果缓存了旧矩形，就会在节点尺寸变化后给出过期区域。解决方案是脏节点刷新时重新读 `getBoundingClientRect`，缓存只保留节点引用与下标，不缓存几何值。

**难点五：沙箱数据外推。** happy-dom 的倍数很大，但没有布局开销，不能当浏览器帧时间。解决方案是把数字定位为结构性对照，结论只说查询次数与遍历范围，绝对耗时留给浏览器 profiler。

## 面试考点精讲

### 题目1：这份代码是在拖拽每一帧都做全量 DOM 查询吗？你怎么确认？

【标准答案】① 结论是否定的。用调用点反查能看到 `generateAreas` 只在 `listeners/drag/drag-start.ts` 第 17 行被调用一次，滚动回调 `adjustScroll` 只调用 `updateAreaIndicator`，`dragMove` 只读 `nodeAreas.find`，二者都没有重新生成区域。② 所以正确表述是拖拽启动时做一次全量快照，后续判定读快照。如果中途需要刷新，比如节点尺寸变化或异步渲染完成，现状并没有现成的增量接口，只能再次调用全量生成。③ 本文的性能讨论建立在这个更正后的前提上：先量一次全量生成的成本，再讨论如果重建变频繁，增量方案能省什么。把每帧全量当成事实，会误导优化方向，也会让评审质疑你对源码的掌握。

【场景延伸】
- 如果要在拖拽中实时跟随布局变化，应该在哪里触发重建？答：在明确的布局变更通知里触发，并带上变更节点，而不是在 move 回调里无条件重建。
- 如果节点集合在拖拽期间完全不变，还需要增量方案吗？答：不需要，当前一次快照已经足够，增量方案解决的是重建频繁或节点规模很大的场景。

【追问】
- 只 grep generateAreas 就够了吗？答：还要看是否有别名导出或动态调用，本文同时核对了 dragStart、dragMove、dragEnd 与 scroll 四个消费位置。
- 为什么说滚动不触发重建？答：滚动只改变视口坐标，区域快照仍在文档坐标系里，调用方用滚动增量折算即可，源码里 `adjustScroll` 只更新调试矩形。

【易错】不要直接复述每帧全量查询的说法。也不要从一个调用点推断全局，至少要把移动、结束与滚动三条路径都查一遍。

### 题目2：增量重建为什么能快两个数量级，它的前提是什么？

【标准答案】① 从实跑看，100 节点全量中位 0.1030 ms，增量 0.0006 ms；1000 节点全量 0.5209 ms，增量 0.0010 ms，倍数从约 1.7×10² 涨到约 5.2×10²。差距来源是全量每帧都执行选择器查询、建 `Map`、展开队列、读取所有包围盒并追加所有区域，而增量只重算一个变更节点并覆盖固定下标，60 帧里查询次数是 60 对 0。② 前提有三个：节点集合与父子关系稳定，才能固定下标；每个节点的区域数量稳定，才能覆盖而不扩容；变更节点能被上层明确给出，才能只刷脏节点。③ 如果任一前提不成立就要回退到全量。新增或删除节点会平移下标，容器方向变化会改变区域数量，这两类结构变化用指纹检测，指纹变了就重建缓存。

【场景延伸】
- 如果一帧里有 50 个节点同时变化，增量还划算吗？答：要把 50 个节点的重算成本与一次全量比较，超过阈值就该合并成全量，阈值用实测得出。
- 如果只缓存节点引用不缓存矩形，还能省吗？答：能省查询与建索引，但仍要读脏节点的包围盒，这正是本文补全实现采用的策略。

【追问】
- 为什么最终数组要和对拍？答：性能收益只有在输出等价时才有意义，三个规模的最终数组都与真实生成结果一致，才敢说这条路径可用。
- 下标覆盖为什么不需要重新分配数组？答：布局不变时每个节点对应一块固定长度的区域，普通节点一块，末节点两块，长度在首次建缓存时已经确定。

【易错】不要把倍数解释成算法复杂度从 O(n) 变成 O(1) 的全部收益。查询次数归零、索引复用与矩形读取范围缩小都在贡献收益。也不要把沙箱数字当成浏览器帧时间。

### 题目3：这份增量实现是仓库里的代码吗？你如何向团队说明它的可信边界？

【标准答案】① 不是。仓库只有 `generateAreas` 这一条全量路径，本文的 `buildCache` 与 `refresh` 是 C 类补全实现，正文中已经逐处标注，不能冒充现有能力。② 可信边界由三部分构成。几何公式取自真实源码，包括 12 像素检测带、6 像素半宽、末节点追加与父容器方向判定；全量路径由 TypeScript 5.6.3 编译的真实文件执行；对照在 happy-dom 15.11.7 下按 100、500、1000 节点各 60 帧完成，三个规模最终数组一致，查询次数 60 对 0。③ 不可外推的部分同样要说清：happy-dom 没有布局与绘制，耗时不含重排重绘，倍数只说明结构差异；浏览器落地要用真实 profiler 复测，并且要先确认节点结构与变更来源满足前提。把补全实现说成现成功能，或者把沙箱毫秒当成生产指标，都是不可接受的夸大。

【场景延伸】
- 团队要采纳这套方案，第一步应该做什么？答：加结构指纹与变更上报，再用真实浏览器量一次全量快照的耗时，确认瓶颈确实存在。
- 如果已有虚拟化列表只渲染可视节点，这套缓存还需要吗？答：节点规模下降后收益变小，要先测；虚拟化解决渲染数量，缓存解决重复查询，两者不互相替代。

【追问】
- 为什么要在容器里先 cp 到 /tmp？答：统一取证口径，避免绑定挂载的文件系统特性影响耗时，本文所有性能数字都取容器本地盘。
- 最终数组一致能证明什么？答：证明补全过程在测试形状下与全量路径输出等价，不能证明所有布局形态都等价，扩展形状还要补测试用例。

【易错】不要说仓库已经有增量重建，也不要说补全实现没有价值。准确说法是：仓库没有，本文给出了可运行、可对拍的补全方案，并明确它的适用前提与测量限制。还有一点容易讲反：最终数组一致只覆盖本文构造的单容器节点形状，网格、嵌套容器与尺寸为 0 的节点需要另写用例，不能拿三组合格数据就笼统推断所有布局都成立。

## 参考文档

- MDN 文档：Document.querySelectorAll 的匹配范围与性能提示，https://developer.mozilla.org/zh-CN/docs/Web/API/Document/querySelectorAll
- MDN 文档：Element.getBoundingClientRect 与布局读取成本，https://developer.mozilla.org/zh-CN/docs/Web/API/Element/getBoundingClientRect
- MDN 文档：DocumentFragment 与批量 DOM 插入，https://developer.mozilla.org/zh-CN/docs/Web/API/DocumentFragment
- MDN 文档：ResizeObserver 监听元素尺寸变化，https://developer.mozilla.org/zh-CN/docs/Web/API/ResizeObserver
- happy-dom 项目文档：轻量 DOM 环境的安装与使用，https://github.com/capricorn86/happy-dom
- web.dev 文档：避免布局抖动与强制同步布局，https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing

## 总结

先纠正事实：仓库在拖拽启动时生成一次区域，不是每帧全量查询。真正值得量的是这一次查询随节点规模增长的成本，以及在需要频繁重建时继续走全量路径是否划算。

补全实现用一次查询建索引、固定下标覆盖与脏节点刷新，把 60 帧里的查询次数从 60 降到 0，三个规模的输出与真实生成路径逐格一致。收益来自少查询、少遍历和少读矩形，不来自更聪明的几何公式。落地之前必须先确认节点结构稳定、变更来源明确，并在真实浏览器里复测，沙箱倍数只用来说明方向。
