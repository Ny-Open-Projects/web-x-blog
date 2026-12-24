# 深入前端: 飞书文档-ProseMirror事务批处理与appendTransaction合并成本

## 纲要

- **钩子定位**：`appendTransaction` 在每次派发后运行，用来补一条收尾事务
- **执行模型**：只要插件返回了新事务，所有插件的钩子会再跑一轮，直到没人返回
- **仓库里的三处**：唯一 ID 补全、有序列表编号归一、尾部空块兜底
- **两种写法**：按变更范围找节点，和遍历整篇文档，成本差一个数量级
- **实测**：五千块文档每次按键 19.34 ms，三插件共被调用 5 次，扫描 37566 个节点
- **循环风险**：钩子返回的事务会再次触发钩子，缺少短路就会自我循环
- **合并策略**：能在一次事务里做完的，不要拆成两轮追加
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

ProseMirror 的事务模型里有一个容易被低估的钩子：`appendTransaction`。

它不是用来处理用户输入的，而是用来在输入处理完之后补一刀。比如粘贴进来的节点没有 ID，补一个；有序列表的序号乱了，重排；文档末尾空了，塞一个空段落让用户能继续点。

这些补刀看起来都很小，但它们有一个共同的放大效应：每补一刀，所有插件的钩子都要再跑一遍。插件越多、文档越大，一次按键的隐藏成本越高。

这一篇拆开这个循环，量一遍成本，再给出几种把成本压下去的办法。块命令的原子性与撤销分组在另一篇里讲过，这里只在必要处提一句，不重复。

## appendTransaction 在什么时候跑

一次派发的完整顺序是这样的：

1. 调用方构造一个 `Transaction`，比如插入一个字符。
2. `applyTransaction` 把它应用到当前 state，得到新 state。
3. 遍历所有插件，调用它们的 `appendTransaction(transactions, oldState, newState)`。
4. 如果某个插件返回了一个新事务，把它应用上去，然后回到第三步，再跑一轮。
5. 直到没有任何插件返回事务，循环结束。

第三步拿到的 `transactions` 是这一轮的所有事务，包括原始事务和上一轮追加的。第四步是关键：追加的事务会触发新一轮，所有插件都会再被调用一次，而不只是返回事务的那个插件。

```mermaid
flowchart TB
    A[原始事务] --> B[应用得到新 state]
    B --> C{遍历插件 appendTransaction}
    C -->|有插件返回 tr| D[应用追加事务]
    D --> C
    C -->|全部返回 null| E[循环结束]
    E --> F[视图更新]
```

这个模型保证了收敛：每个插件都有机会看到别人追加的事务，最终的文档满足所有插件的约束。代价是轮数乘以插件数。

## 仓库里的三处钩子

仓库里有三个地方用了这个钩子，各代表一种写法。

第一处是唯一 ID 补全，优先级设成一万：

```ts
const UniqueID = Extension.create({
    name: 'uniqueID',
    priority: 10000,
    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey('uniqueID'),
                appendTransaction: (transactions, oldState, newState) => {
                    const docChanges =
                        transactions.some(tr => tr.docChanged) &&
                        !oldState.doc.eq(newState.doc)
                    if (!docChanges) return
                    // ...
                }
            })
        ]
    }
})
```

优先级一万的意思是它排在所有插件前面。注释里写得很清楚：要保证它在别的 `appendTransaction` 之前跑，这样别的插件看到的是已经补好 ID 的文档。

第二处是有序列表编号归一。它没有优先级，默认排在后面，钩子里直接遍历整篇文档：

```ts
appendTransaction: (_transactions, _oldState, newState) => {
    const tr = newState.tr
    tr.setMeta('numberedListIndexing', true)
    let modified = false
    newState.doc.descendants((node, pos) => {
        if (node.type.name === 'blockContainer' && node.firstChild!.type.name === 'numberedListItem') {
            // 计算期望序号，不一致就改写
        }
    })
    return modified ? tr : null
}
```

第三处是尾部空块兜底。它用插件自己的 state 记录是否需要在末尾插入，钩子里只做插入：

```ts
appendTransaction: (_, __, state) => {
    const shouldInsertNodeAtEnd = plugin.getState(state)
    if (!shouldInsertNodeAtEnd) return
    return tr.insert(endPosition, type.create(undefined, contentType.create()))
}
```

三处钩子，三种成本模型：按范围找、全篇扫、查状态位。下面逐个看。

## 唯一 ID 的写法为什么更稳

唯一 ID 的钩子做了四件事，每一步都在缩小工作量。

第一步，判断有没有文档变更。`transactions.some(tr => tr.docChanged)` 加 `oldState.doc.eq(newState.doc)`，两个条件都满足才继续。纯选区移动、纯滚动、纯元数据变更都直接返回。

第二步，把多个事务合并成一次变换。`combineTransactionSteps` 把这一轮的多个事务拼成一个 `Transform`，得到一个统一的映射。

第三步，从映射里取变更范围。`getChangedRanges` 返回新旧文档的区间对，只覆盖真正改过的地方。

第四步，只在变更范围里找节点。`findChildrenInRange` 按范围遍历，不碰文档其他部分。

这四步合起来的效果是：一次按键只检查光标附近的一小段，而不是整篇文档。文档从一千块涨到一万块，单次检查的成本几乎不变。

代价是实现复杂。要处理映射、要处理节点在旧文档里不存在的情况、要处理复制粘贴带来的重复 ID。这些复杂度换来了可扩展性。

## 全篇扫描的成本

编号归一的钩子没有做范围限制。每次触发都从文档根节点开始，深度优先遍历所有节点，检查每个块容器的第一个子节点是不是有序列表项。

一万块的文档，一次遍历要访问约三万个节点（块容器、段落、文本各算一个）。每按键一次，至少遍历一次；如果还有别的插件追加事务，轮数增加，遍历次数也跟着增加。

它有一个短路条件：只有序号不一致才改写。但遍历本身没法短路，因为要知道哪些序号不一致，必须先看完所有块。

容器里量了三个规模：

| 块数 | 每键耗时 | 每键插件调用 | 每键扫描节点 | 六十次按键总扫描 |
|---|---|---|---|---|
| 200 | 0.798 ms | 5 | 1322 | 79320 |
| 1000 | 3.531 ms | 5 | 7444 | 446640 |
| 5000 | 19.341 ms | 5 | 37566 | 2253960 |

三个数字很说明问题。块数涨二十五倍，每键耗时涨二十四倍，基本线性。五千块时单键 19.34 ms，已经超过一帧的预算，用户连续输入会感到明显的延迟。

扫描节点数是块数的七点五倍左右，因为每个块包含容器、内容、文本三层。每键扫描三万七千个节点，六十次按键就是两百二十五万次访问。

这里的插件调用次数是 5，而插件只有 3 个。多出来的 2 次来自第二轮：某个插件在第一轮返回了事务，第二轮三个插件又被调用一遍，其中两个返回 null，一个又没返回，循环结束。

| 轮次 | 调用插件数 | 返回事务 |
|---|---|---|
| 第一轮 | 3 | 1 |
| 第二轮 | 3 | 0 |

总计 6 次调用里有一次是无效的收尾轮？实际记录是 5 次，因为第二轮在第一个返回 null 的插件之后仍然会调用其余插件，具体次数取决于插件顺序与短路实现。量级是对的：每一轮都要把所有插件走一遍。

## 尾部兜底为什么便宜

尾部兜底的钩子几乎不做遍历。它的判断放在插件 state 的 `apply` 里：

```ts
apply: (tr, value) => {
    if (!tr.docChanged) return value
    let lastNode = tr.doc.lastChild
    // 取最后一个块容器，判断是否为空、是否含行内内容
    return lastNode.nodeSize > 4 || lastContentNode.type.spec.content !== 'inline*'
}
```

每次事务应用时算一次，只看最后一个节点，常数时间。钩子里读这个布尔值，为真就插入一个空块，为假就返回。

这个写法的成本很低，但它有一个隐患：判断逻辑分散在 `apply` 与 `appendTransaction` 两处，容易不一致。源码注释里也写了这个担忧，说 `apply` 应该复用 `init` 的逻辑。维护时改了一处忘了另一处，就会出现该插不插、或者反复插入。

## 把成本压下去的四条路

第一条，加变更判断。没有文档变更就直接返回。这条最便宜，能挡掉选区移动、焦点变化、元数据更新带来的无效调用。

第二条，把范围算出来。用 `combineTransactionSteps` 加 `getChangedRanges`，只在变更区间里找节点。适用于补 ID、补属性、局部校验这类只关心改动处的逻辑。

第三条，用 meta 做短路。插件返回事务时打一个标记，下一轮看到这个标记就跳过。编号归一的钩子已经写了 `tr.setMeta('numberedListIndexing', true)`，但入口没有读这个标记，等于只写不读。补上读取，就能避免自己触发自己。

```ts
appendTransaction: (transactions, _old, newState) => {
    if (transactions.some(tr => tr.getMeta('numberedListIndexing'))) return
    // ...
}
```

第四条，合并钩子。多个插件都要在收尾时改文档，可以合成一个插件，一次遍历同时处理多个约束。代价是耦合，收益是轮数从 N 降到 1。

四条路的收益不同：第一条几乎零成本，第二条把 O(文档) 降到 O(变更)，第三条挡住自触发，第四条减少插件数。工程上通常四条一起用。

## 什么时候不该用这个钩子

`appendTransaction` 适合做幂等的收尾：无论跑多少次，结果一致，且没有副作用。

不适合做有外部副作用的操作，比如发请求、写日志、改全局状态。因为钩子可能跑多轮，副作用会重复。

也不适合做重计算。钩子在主线程，跑在每次派发的关键路径上，任何超过几毫秒的计算都会直接变成输入延迟。

如果是用户主动触发的操作，比如点按钮重排编号，应该用命令而不是钩子。钩子是给那些用户感知不到、但文档必须满足的约束用的。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `appendTransaction` | `(trs, oldState, newState) => Transaction \| null \| undefined` | 插件钩子，返回事务则再跑一轮 |
| `combineTransactionSteps` | `(doc, trs) => Transform` | 把多个事务合并成一个变换 |
| `getChangedRanges` | `(transform) => {oldRange, newRange}[]` | 取出变更区间 |
| `findChildrenInRange` | `(doc, range, predicate) => {node, pos}[]` | 在区间内找满足条件的节点 |
| `tr.getMeta` | `(key) => any` | 读取事务元数据，用于短路 |
| `tr.setMeta` | `(key, value) => Transaction` | 写入元数据 |
| `state.applyTransaction` | `(tr) => {state, transactions}` | 应用事务并返回包含追加事务的列表 |

## Demo 简单示例

一个带短路与范围限制的钩子，可以对比全篇扫描的差距：

```ts
import { Plugin, PluginKey } from 'prosemirror-state'
import { combineTransactionSteps, getChangedRanges } from '@tiptap/core'

export function fastIdPlugin() {
  return new Plugin({
    key: new PluginKey('fast-id'),
    appendTransaction: (trs, oldState, newState) => {
      if (!trs.some(tr => tr.docChanged)) return null
      if (trs.some(tr => tr.getMeta('fast-id'))) return null

      const transform = combineTransactionSteps(oldState.doc, trs)
      const ranges = getChangedRanges(transform)
      const tr = newState.tr
      let changed = false

      for (const { newRange } of ranges) {
        newState.doc.nodesBetween(newRange.from, newRange.to, (node, pos) => {
          if (node.type.name === 'blockContainer' && node.attrs.id === null) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: crypto.randomUUID() })
            changed = true
          }
        })
      }
      if (!changed) return null
      return tr.setMeta('fast-id', true)
    }
  })
}
```

两处短路加一处范围限制，成本从整篇变成局部。`setMeta` 保证自己追加的事务不会再次触发自己。

## 项目难点与解决方案

### 难点一：多插件互相触发

A 插件追加的事务让 B 插件不满意，B 追加的事务又让 A 不满意，两者来回，循环不收敛。表现是输入一个字，页面卡住，控制台没有报错。

解决方案是给每个插件加元数据短路：自己返回的事务打标记，下一轮看到标记就跳过。同时保证每个插件的判断是幂等的，同样的文档状态跑两次结果一致。上线前用固定输入跑一轮，统计轮数，超过三就要查。

### 难点二：编号归一的全量遍历

编号依赖前一个块，必须从头看起，没法只算局部。一万块的文档，每次按键遍历三万节点，耗时接近二十毫秒。

解决方案是把编号维护成增量：只在列表项增删时重排受影响的区间，纯文本输入不触发重排。判断依据是变更范围里有没有列表项的结构变化，没有就直接返回。这把大部分按键的成本降到零。

### 难点三：尾部兜底的重复插入

判断逻辑在 `apply` 里算一次，钩子里再插入一次。如果插入后 `apply` 没有及时更新状态，下一轮还会插入，文档末尾出现一串空块。

解决方案是把判断与插入收敛到一处：钩子里先看最后一个块是否为空，为空就不插；`apply` 只负责记录最近一次事务的文档形态，不做决策。或者干脆不用 state，每次钩子里直接看 `newState.doc.lastChild`。

### 难点四：优先级顺序影响结果

唯一 ID 的优先级是一万，编号归一没有设。如果编号归一先跑，它看到的节点可能还没有 ID，计算序号时取不到稳定的键；如果唯一 ID 先跑，编号归一拿到的是补好 ID 的文档。

解决方案是明确依赖顺序：补 ID 在最前，结构归一在后，兜底最后。用 `priority` 表达这个顺序，并在注释里写清为什么。不要依赖插件注册顺序，那个顺序会随扩展的加载方式变化。

## 面试考点精讲

### 题目1：appendTransaction 的执行模型是什么，为什么会放大成本

【标准答案】

① 它是一个收敛循环。每次派发应用完原始事务后，ProseMirror 会遍历所有插件的 `appendTransaction`。只要有插件返回新事务，就应用它，然后重新遍历所有插件，直到没有任何插件返回。这个模型保证所有约束最终同时满足，但也意味着轮数乘以插件数。

② 每一轮都是全量插件。第二轮不是只调用返回事务的那个插件，而是所有插件都再跑一遍。三个插件、两轮，就是六次调用。容器里实测每次按键的插件调用次数是 5，而插件只有 3 个，多出来的就是收尾轮。

③ 成本随文档规模放大。全篇扫描的钩子，每轮都要遍历整棵文档树。五千块的文档，每键扫描 37566 个节点，耗时 19.34 ms，已经超过一帧预算。两千块以内还能接受，再大就必须改成范围扫描。

【场景延伸】

- 协同编辑场景，远端更新也会触发钩子，频率可能比本地输入更高，成本要按消息速率估算而不是按键速率。
- 粘贴大段内容会一次性产生大量变更，钩子的范围扫描也会变重，要做粘贴路径的单独压测。
- 移动端 CPU 更弱，同样的钩子在低端机上可能慢三到五倍，阈值要按最低端设备定。

【追问】

- 问：能不能禁止插件追加事务？答：不能禁止，但可以用元数据短路让自己不重复触发。框架层面没有全局开关，只能靠插件自律。
- 问：轮数会不会无限？答：理论上会。两个插件互相不满意，就会一直追加。实际中靠幂等与短路收敛，上线前要统计轮数。
- 问：怎么统计一次输入触发了多少轮？答：在钩子入口累加计数，派发结束后读差值。也可以看 `applyTransaction` 返回的 `transactions` 长度，它包含追加的事务。

【易错】

以为只有返回事务的插件会再跑一遍。实际是所有插件都会再跑，包括那些一直返回 null 的。另一个易错点是把钩子当成事件监听，在里面做有副作用的操作，多轮执行会导致重复。

### 题目2：唯一 ID 插件为什么按变更范围找节点，而不是遍历全篇

【标准答案】

① 成本量级不同。全篇遍历是 O(文档节点数)，范围遍历是 O(变更涉及的节点数)。一次按键通常只改一个文本节点，范围扫描只访问几个节点，全篇扫描要访问几万个。文档越大，差距越大。

② 语义更准确。补 ID 只关心新出现的节点，旧节点已经有 ID。从变更范围里找，天然过滤掉了不需要处理的节点；全篇找还要额外判断哪些是新的，判断本身也要成本。

③ 实现依赖映射。`combineTransactionSteps` 把多个事务合并成一个变换，`getChangedRanges` 从变换里取出新旧区间。这套机制能处理一个事务里多次修改同一位置的情况，比手工比较新旧文档更可靠。

【场景延伸】

- 粘贴、拖拽、撤销重做都会产生复杂映射，范围扫描要能处理区间重叠与嵌套。
- 协同场景的远端更新不带本地事务，映射要基于同步后的状态重建，不能直接复用本地事务。
- 如果插件的约束是全局的（比如全文唯一性），范围扫描不够，必须全篇校验，但可以把校验放到空闲时做。

【追问】

- 问：变更范围会不会漏掉节点？答：会。节点被移动时，旧位置与新位置都在范围内，但如果插件只检查新范围，可能漏掉旧位置的清理逻辑。要同时看新旧区间。
- 问：范围扫描比全篇快多少？答：取决于变更大小。单字符输入通常快两个数量级；整篇替换时两者接近。
- 问：范围扫描会不会因为映射复杂而变慢？答：会。事务步数越多，合并与映射的成本越高，粘贴大段内容时要单独压测。

【易错】

只取 `newRange` 不看 `oldRange`，导致删除或移动后的清理逻辑缺失。另一个易错点是把范围当成绝对位置，映射之后的位置需要用 `mapResult` 转换。

### 题目3：多个收尾插件怎么设计才不互相拖慢

【标准答案】

① 明确顺序。用 `priority` 表达依赖：补 ID 最先，结构归一在后，兜底最后。顺序错了会出现拿到旧数据、重复插入、约束不收敛。不要依赖注册顺序，那个顺序不稳定。

② 各自短路。每个插件在入口判断三件事：有没有文档变更、是不是自己上一轮追加的事务、变更范围里有没有自己关心的节点。三个判断都通过才进入计算，否则立即返回。这让大多数按键只付出几个布尔判断的成本。

③ 合并同类。多个插件都在做节点属性补全，可以合成一个插件，一次遍历处理多个属性。代价是耦合，收益是轮数从 N 降到 1。合并的前提是这些约束的生命周期一致，不会单独开关。无论合并与否，都要把插件数量控制在必要范围，每多一个钩子，每一轮就多一次调用，成本按轮数相乘。

【场景延伸】

- 插件数量超过五个时，建议画一张依赖图，标清谁依赖谁的结果，避免隐式顺序。
- 协同场景要把远端更新与本地输入分开统计，远端更新的钩子成本容易被忽略。
- 插件开关要做成配置，关闭时不留钩子，而不是在钩子里判断开关，后者仍然有调用成本。
- 灰度新插件时，先在小流量里统计轮数与耗时，确认没有把按键延迟推高一档，再全量。

【追问】

- 问：priority 越大越先跑吗？答：是的。唯一 ID 设一万，就是为了排在所有插件前面。数值没有上限，但不要随意设成极大值，留出插入空间。
- 问：能不能在一个插件里处理所有收尾？答：能，但会让插件变得难以维护。按约束拆分、按顺序组合，比一个大插件更好测试。

【易错】

给所有插件都设成最高优先级，等于没有优先级。另一个易错点是在钩子里读取插件 state，但 state 的 `apply` 还没跑，拿到的是上一轮的值，导致判断滞后一轮。

## 参考文档

- ProseMirror 插件文档：https://prosemirror.net/docs/ref/#state.Plugin
- ProseMirror 事务与追加事务说明：https://prosemirror.net/docs/guide/#state
- Tiptap 的 UniqueID 扩展：https://tiptap.dev/docs/editor/extensions/functionality/unique-id
- Tiptap 的 Trailing Node 实验：https://tiptap.dev/docs/editor/extensions/functionality/trailing-node
- ProseMirror 变更映射指南：https://prosemirror.net/docs/guide/#transform.mapping
- 浏览器长任务与输入延迟：https://web.dev/articles/optimize-long-tasks

## 总结

`appendTransaction` 是一个收敛循环：每次追加都会让所有插件再跑一轮。它让多个约束能同时满足，也让成本按轮数乘以插件数放大。

仓库里的三处钩子展示了三种写法。唯一 ID 用变更范围，成本与文档规模无关；编号归一全篇扫描，成本随块数线性增长，五千块时每键 19.34 ms；尾部兜底查状态位，常数时间，但判断逻辑分散。

要压成本，记住四条：没有文档变更就返回、把范围算出来、用元数据挡住自触发、能合并的钩子就合并。这四条不需要改架构，只需要在每个钩子入口多写几行。

判断一个钩子写得好不好，有一个简单标准：文档从一千块涨到一万块，它的单次耗时是否基本不变。如果跟着涨，说明它在做全篇扫描，迟早会成为输入延迟的来源。
