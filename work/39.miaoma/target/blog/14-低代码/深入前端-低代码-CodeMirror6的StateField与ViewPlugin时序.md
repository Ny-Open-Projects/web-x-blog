# 深入前端: 低代码-CodeMirror6的StateField与ViewPlugin时序

## 纲要

本文只讨论一次输入从事件进入编辑器到视图更新的回调顺序，以及 StateField 与 ViewPlugin 在同一轮更新里各自能看见什么，不重述扩展装配顺序与优先级仲裁、主题与语法高亮的分层、受控封装下的撤销历史处理。

- **一次事务的回调顺序**
  - 过滤器最先，字段更新其次，装饰求值紧随，插件更新在后
  - 更新监听器最后触发，此时 DOM 已经提交
- **旧 DOM 与新 DOM 的分界**
  - 插件更新时读 DOM 拿到旧文本
  - 监听器触发时读到新文本
- **没有视图时的行为**
  - 只做状态更新时插件回调一次都不跑
  - 装饰 facet 仍然会求值，因为它属于状态层
- **重建的代价**
  - 整份状态替换会让插件重新构造、字段重置、光标归零
  - 单次替换在千字符以上文档上约为普通提交的两倍半，小文档上与提交相近

---

## 问题背景与设计动机

CodeMirror 6 的扩展体系里有两个最常被混用的概念：状态字段与视图插件。前者属于状态层，后者属于视图层，两者的生命周期、能访问的对象、被调用的时机都不同。

混淆的代价是可观测的。把需要 DOM 的逻辑写进状态字段，编译期就会失败，因为字段拿不到视图。把需要读最新状态的逻辑写进视图插件，看起来能跑，实际上读到的是旧 DOM，因为插件更新发生在 DOM 提交之前。

这个仓库的变量编辑器把两类扩展都用上了。状态字段用于单行限制与只读开关，视图插件用于输入长度统计，装饰 facet 用于变量路径高亮，更新监听器用于向外抛值与抛焦点。这些扩展的组合方式不难，难的是搞清楚一次输入之后它们按什么顺序被调用。

本文的边界很明确。扩展数组里二十项的装配顺序、`Prec` 的优先级仲裁不在本文范围内；主题对象与高亮样式的分层同样不展开。本文只关心时序：谁先跑，谁后跑，各自能看见什么。

需要提前说明测量口径。实验在容器里跑，DOM 由 happy-dom 15.11.7 提供，没有真实布局与绘制。所以本文能给出回调顺序与耗时，不能给出首帧时间与重绘范围。凡是涉及视觉的结论，本文只按回调里读到的 DOM 文本判断，不给像素级断言。

## 一次事务的回调顺序

先看最直接的观测：给每一类回调打上序号与时间戳，然后派发一次插入。

| 序号 | 回调 | 附加信息 | 相对时间 |
|---|---|---|---|
| 1 | `field.create` | 无 | 2.438 毫秒 |
| 2 | `decor.compute` | 文档长度 5 | 2.509 |
| 3 | `plugin.constructor` | 实例数 1 | 6.139 |
| 4 | `dispatch.begin` | 无 | 20.291 |
| 5 | `transactionFilter` | 新长度 6 | 21.523 |
| 6 | `field.update` | 无 | 22.748 |
| 7 | `decor.compute` | 文档长度 6 | 22.791 |
| 8 | `plugin.update` | DOM 是否含新字符为假 | 24.274 |
| 9 | `updateListener` | DOM 是否含新字符为真 | 25.991 |
| 10 | `dispatch.end` | 无 | 26.012 |

前三条发生在视图构造阶段，与输入无关。它们说明了另一件事：字段先建，装饰先算，插件最后构造。这个顺序意味着插件在构造时能读到已经算好的装饰与字段值，反过来不行。

第 5 到第 9 条是本文的核心。顺序可以画成一条链。

```mermaid
sequenceDiagram
    participant D as dispatch
    participant F as transactionFilter
    participant S as 状态层
    participant C as 装饰 facet
    participant P as ViewPlugin
    participant L as updateListener
    D->>F: 事务先过过滤器
    F->>S: 放行后应用事务
    S->>S: StateField.update
    S->>C: 读取文档时求值
    C->>P: 进入视图更新
    P->>P: update 里读 DOM 仍是旧值
    P->>L: DOM 提交后通知监听器
    L->>L: 读到新文本
```

四点值得展开。

第一，过滤器在状态应用之前。`transactionFilter` 拿到的是未应用的事务对象，可以返回空数组拦截，也可以返回修改后的事务。单行限制就靠这个机制实现：新文档行数大于一就丢弃。

第二，字段更新在状态应用之内。`StateField.update` 与事务应用是同一件事，它拿到的参数是新旧状态与事务，没有视图。所以字段里不能读 DOM，也不该读。

第三，装饰求值发生在状态应用之后、插件更新之前。这是因为装饰 facet 的依赖被声明为文档，文档一变就要重算；而重算的触发点是有人读这个 facet，视图层在刷新时读，所以它落在中间。

第四，监听器最后。它拿到的 `update` 对象里既有新旧状态，也有视图，而此刻 DOM 已经提交。

最后一条是本文最有用的观察点，下一节展开。

## 旧 DOM 与新 DOM 的分界

同一次事务里，插件更新与监听器读到的 DOM 不一样。我在两个回调里都读了一次内容容器的文本，判断里面有没有刚插入的字符。

| 回调 | 是否读到新字符 | 结论 |
|---|---|---|
| `plugin.update` | 假 | DOM 仍是旧文本 |
| `updateListener` | 真 | DOM 已提交新文本 |

这个差别决定了写代码时的选择。

如果要在插件更新里做判断，唯一可靠的依据是 `update.state.doc`，也就是新状态。读 `update.view.contentDOM.textContent` 得到的是上一帧的内容，用它算出来的长度、行数、选区都是过期的。

```ts
// 正确：从新状态里取
update(update) {
    if (update.docChanged) {
        const len = update.state.doc.length
        // 用 len 做统计或绘制
    }
}
```

仓库里那个统计输入长度的插件正是这么写的，它在构造时读一次 `view.state.doc.length`，之后每次 `docChanged` 读 `update.state.doc.length`。这两处读的都是状态，不是 DOM，所以不受提交时机影响。

反过来，如果逻辑必须等 DOM 就绪，比如测量元素尺寸、读取计算样式、操作装饰层之外的原生节点，就应该放到监听器里，或者干脆用 `requestMeasure` 排队到测量阶段。写在插件更新里会拿到上一轮的元素状态，出错方式很隐蔽：第一次看起来对，从第二次开始错一帧。

这条边界还可以用一个反例说明。假设有人想在插件里判断某个字符是否已经渲染上去，用 `contentDOM.textContent.includes(ch)` 做条件，那么在插件更新里它永远为假，逻辑会一直被跳过；只有挪到监听器里才成立。这类错误不会有任何报错，只会表现为功能不生效。

## 只有状态没有视图时会发生什么

把同一个事务走一遍纯状态路径，也就是不经过视图，直接调用 `state.update`。

| 回调 | 是否触发 |
|---|---|
| `transactionFilter` | 是 |
| `field.update` | 是 |
| `decor.compute` | 是 |
| `plugin.update` | 否 |
| `updateListener` | 否 |

结果很清楚：状态层全部跑，视图层一个都不跑。

这条结论的用途是判断一段逻辑该放哪一层。如果逻辑只依赖文档内容，放状态字段；它能在没有视图的环境里工作，比如服务端渲染文档大纲、批量校验、离线求值。如果逻辑依赖 DOM 或需要跟随视图生命周期，放视图插件；它只在有视图时存在。

装饰 facet 之所以归到状态层，是因为它的依赖声明是文档，求值函数只接收状态。实测在纯状态路径里它确实被求值了，尽管没有任何东西要绘制。这说明装饰 facet 的动态依赖在状态更新时就会被求值，读取 facet 只是触发点之一，与有没有视图无关。

这里有一个性能含义。装饰 facet 的求值范围是整个文档，仓库里的高亮实现就是对全文跑一次正则。纯状态路径也会触发它，说明任何一次 `state.update` 都可能带来一次全文扫描，哪怕根本没有视图。

```ts
// 节选自 extensions/highlighter/dynamicSyntaxHighlighter.ts（版权头已删）
export const customHighlightPlugin = EditorView.decorations.compute(['doc'], state => {
    return customHighlight({ state } as EditorView)
})
```

依赖数组只有 `doc`，所以文档每变一次就重算一次。实测五次按键对应五次求值，一次不多一次不少。

| 按键次数 | 装饰求值 | 字段更新 | 插件更新 |
|---|---|---|---|
| 5 | 5 | 5 | 5 |

三个数字完全同步，说明这条链上没有缓存也没有合并。对短文档无所谓，对长文档就是每次按键都要扫全文。这一类优化的做法是把依赖收窄，或者在求值里先比较变更范围，只重算受影响的区间。收窄与增量的完整方案不展开，本文只把时机说清楚。

## 重建的代价

`setState` 是另一个容易被低估的操作。它用一份全新的状态替换当前状态，等于把整个编辑器重新装配一次。

| 观测项 | 结果 |
|---|---|
| 插件构造函数调用 | 增加 1 次 |
| 字段 `create` 调用 | 1 次 |
| 字段值 | 重置为初始值 0 |
| 选区 | 归零，从 0 到 0 |
| 普通提交后撤销 | 返回真，文档回退 |
| 替换后撤销 | 返回假，文档不变 |

前四项说明重建的范围：插件重新构造，字段重新初始化，光标回到开头。第五第六项说明撤销栈也一起没了，因为撤销历史本身就存在状态字段里，字段重建等于历史清零。撤销历史的完整分析不展开，本文只把它当作重建范围的证据。

重建的成本也测了，四种文档规模、四十轮取中位数。

| 文档规模 | 普通提交 | 整份替换 |
|---|---|---|
| 20 字符 | 0.399 毫秒 | 0.282 毫秒 |
| 209 字符 | 0.386 毫秒 | 0.357 毫秒 |
| 1129 字符 | 0.445 毫秒 | 1.178 毫秒 |
| 4779 字符 | 0.257 毫秒 | 0.644 毫秒 |

普通提交稳定在 0.26 到 0.45 毫秒之间，与文档规模基本无关，因为插入一个字符只影响局部。整份替换在 0.28 到 1.18 毫秒之间，按表内数字逐档计算：20 与 209 字符两档的替换耗时约为提交的 0.71 与 0.93 倍，两者相近甚至替换更快；1129 与 4779 字符两档约为提交的 2.6 与 2.5 倍，千字符以上替换明显更贵。整体不随行数单调变化。第三行比第四行还慢，这不是规律，是测量噪声：替换会重建装饰、重建插件、重新解析语法树，这些步骤的耗时受垃圾回收与缓存状态影响很大。

所以这组数字只能得出一个结论：千字符以上替换明显比提交贵，约两倍半且不稳定；小文档上两者接近甚至替换更快，噪声占主导。不要用它做精细预算，但可以用它做决策：能在原状态上派发事务解决的，不要用替换。

那么仓库为什么用替换？看那段代码。

```ts
// 节选自 core/VariableEditorCore.tsx（版权头已删）
if (!codeMirrorEditorViewRef.current || (!focused && value !== codeMirrorEditorViewRef.current.state.doc.toString())) {
    const state = EditorState.create({ doc: snippet, extensions: [ /* 二十项扩展 */ ] })
    if (codeMirrorEditorViewRef.current) {
        codeMirrorEditorViewRef.current.setState(state)
    } else {
        codeMirrorEditorViewRef.current = new EditorView({ state, parent: editorWrapperRef.current })
    }
}
```

条件是「没有视图」或者「失焦且外部值与文档不一致」。第二个条件的设计意图是同步外部受控值，代价就是上面那张表里的重置。而在聚焦状态下，条件恒为假，所以输入过程中不会替换，这也解释了为什么打字时不会丢光标。

换言之，这套实现把替换当作同步手段，而不是更新手段。同步是不频繁的，所以重置的代价可以接受；一旦有人把它改成每次变化都同步，光标与撤销栈会立刻成为问题。

## Compartment 重配置不会重建插件

最后一个观测点是运行时重配置。

| 观测项 | 结果 |
|---|---|
| 重配置后插件构造次数增量 | 0 |
| 字段是否仍存在 | 是 |

`Compartment` 的 `reconfigure` 只替换它包裹的那部分扩展，其余扩展保持不变。所以插件不会重新构造，字段也不会重置。这条性质决定了它的用途：需要动态切换的配置放 `Compartment`，需要保持状态的东西放外面。

```ts
// 节选自 common/singleLineConfigure.ts（版权头已删）
export const singleLineConfigure = (singleLine: boolean) =>
    singleLine ? EditorState.transactionFilter.of(tr => (tr.newDoc.lines > 1 ? [] : [tr])) : EditorView.lineWrapping
```

这个函数返回的东西是二选一的：要么一个过滤器，要么一个换行策略。两者类型不同，但 `Compartment.of` 接受任意扩展，两种形态都可以直接放进同一个 `Compartment`，切换时 `reconfigure` 成另一个即可。实践里要动态切换单行模式，把当前配置包进 `Compartment`，运行时换内容就行，不需要因为类型不同做任何包装。

这也说明一个规律：能放进 `Compartment` 的前提是「换掉它不影响别的扩展的内部状态」。过滤器换掉不影响字段，换行策略换掉不影响历史，所以它们适合；插件换掉会重新构造，所以不适合。

## API 速览

与时序相关的 API 集中在两个包里，逐个说明它们的时机与可见对象。

| API | 包 | 时机 | 可见对象 |
|---|---|---|---|
| `StateField.define` | `@codemirror/state` | 状态应用时 | 新旧状态、事务 |
| `transactionFilter` | `@codemirror/state` | 状态应用前 | 未应用的事务 |
| `ViewPlugin.fromClass` | `@codemirror/view` | 视图构造时创建，之后每次更新 | 视图与更新对象 |
| `EditorView.decorations.compute` | `@codemirror/view` | 依赖变化后被读取时 | 状态 |
| `EditorView.updateListener` | `@codemirror/view` | 视图更新末尾 | 视图与更新对象 |
| `Compartment.reconfigure` | `@codemirror/state` | 派发效果时 | 只替换包裹的扩展 |

`ViewPlugin` 的生命周期三个钩子值得记住：构造时拿到视图，更新时拿到更新对象，销毁时清理自己挂出去的 DOM。仓库里那个统计长度的插件三个都写了。

```ts
// 节选自 extensions/tools/docSize.ts（版权头已删）
export const docSizePlugin = ViewPlugin.fromClass(
    class {
        dom: HTMLDivElement
        constructor(view: EditorView) {
            this.dom = view.dom.appendChild(document.createElement('div'))
            this.dom.textContent = String(view.state.doc.length)
        }
        update(update) {
            if (update.docChanged) this.dom.textContent = String(update.state.doc.length)
        }
        destroy() {
            this.dom.remove()
        }
    }
)
```

这个插件是理解分层的极好样本。它往视图的 DOM 里插了一个元素，所以必须是视图插件；它读的是状态里的长度，所以不依赖 DOM 提交时机；它在销毁时移除元素，所以整份状态替换时不会留下孤儿节点。三件事分别对应三个层次，缺一个都会出问题。

顺带一提，这个插件在核心组件里的引入被注释掉了。它是可选的，删掉不影响功能，属于调试辅助。

## Demo 简单示例

下面是一个最小复现，用来观察回调顺序与 DOM 提交时机。

```ts
import { EditorState, StateField } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view'

const trace: string[] = []

const field = StateField.define({
    create() {
        trace.push('field.create')
        return 0
    },
    update(value, tr) {
        if (tr.docChanged) trace.push('field.update')
        return value
    },
})

const plugin = ViewPlugin.fromClass(
    class {
        constructor() {
            trace.push('plugin.constructor')
        }
        update(u: any) {
            if (u.docChanged) {
                const text = u.view.contentDOM.textContent ?? ''
                trace.push(`plugin.update dom=${text.includes('x')}`)
            }
        }
    },
    { decorations: () => Decoration.none }
)

const view = new EditorView({
    state: EditorState.create({
        doc: 'hello',
        extensions: [
            field,
            plugin,
            EditorState.transactionFilter.of(tr => {
                trace.push('transactionFilter')
                return [tr]
            }),
            EditorView.decorations.compute(['doc'], state => {
                trace.push(`decor.compute len=${state.doc.length}`)
                return Decoration.none
            }),
            EditorView.updateListener.of(u => {
                if (u.docChanged) {
                    const text = u.view.contentDOM.textContent ?? ''
                    trace.push(`listener dom=${text.includes('x')}`)
                }
            }),
        ],
    }),
    parent: document.body,
})

view.dispatch({ changes: { from: 5, insert: 'x' } })
console.log(trace)
```

期望的输出顺序是：构造阶段三条，派发阶段依次为过滤器、字段、装饰、插件、监听器。关键看最后两条：插件的 `dom` 是假，监听器的是真。这条差异就是本文的核心结论，任何一次改动之后都应该重新验证它。

## 项目难点与解决方案

**难点一：把 DOM 读取写进插件更新。** 插件更新时 DOM 还是旧的，读出来的是上一帧。这类错误不报错，只表现为统计值差一帧、测量值偏小。判断方法是把同一个读取同时放进插件与监听器，比较两次结果，不一致就说明位置错了。

**难点二：把需要视图的逻辑写进状态字段。** 反过来也常见，想在字段里读元素尺寸。字段的 `update` 只拿得到状态与事务，编译器会直接拒绝，所以这个错误在编译期就能发现，属于好处理的类型。真正难的是那些用 `any` 绕过类型检查的写法。

**难点三：装饰的求值范围。** 依赖声明为文档，就意味着文档每变一次全量重算。短文档看不出问题，长文档每次按键都要扫全文。优化方向是收窄依赖或增量重算，但要注意收窄之后必须保证依赖真的覆盖了所有影响装饰的因素，否则会出现该更新没更新的情况。

**难点四：整份替换的重置。** 替换会重置字段、重建插件、清空选区，连带清空撤销历史。用它同步外部值是合理的，用它做日常更新是灾难。判断标准是频率：一次交互里只有一两次替换，可以接受；每次输入都替换，界面会抖。

**难点五：分层与运行时切换的冲突。** 想动态切换的配置必须放 `Compartment`，但放进去的前提是切换不影响其他扩展的状态。把插件放进 `Compartment` 会导致每次切换都重建，挂出去的 DOM 元素会被销毁重建，视觉上会闪。

## 面试考点精讲

### 题目1：一次 CodeMirror 6 的输入，从事件到视图更新，各个扩展按什么顺序执行？

【标准答案】顺序是固定的四段。① 事务过滤器最先。它拿到的是尚未应用的事务对象，可以返回空数组拦截，也可以返回改写后的事务；单行限制就是在这一步把多行文档丢弃。② 状态应用其次，`StateField.update` 与事务应用是同一件事，参数只有新旧状态与事务，拿不到视图，所以字段里读 DOM 在类型上就不成立。③ 装饰 facet 在状态应用之后、插件更新之前求值，触发点是视图刷新时读取 facet，依赖声明为文档，所以文档一变就重算。④ 视图插件更新，之后才是更新监听器。实测的完整序列是过滤器、字段、装饰、插件、监听器五段，监听器最后触发时 DOM 已提交。这个顺序解释了两件事：为什么插件更新里读 DOM 是旧值；为什么需要 DOM 就绪的逻辑必须放到监听器或测量队列里。

【场景延伸】
- 如果想让某段逻辑在绘制之前跑但能看到新 DOM，放哪？答：监听器里可以拿到新 DOM，但要等布局完成就得用视图的测量队列。
- 如果一段逻辑既需要新状态又需要旧 DOM 做对比，放哪？答：插件更新里能同时拿到新旧状态与旧 DOM，是唯一能同时看到两者的位置。

【追问】
- 为什么装饰求值夹在字段与插件之间？答：它是状态层的派生物，依赖文档，视图刷新读它时触发重算，而刷新发生在插件更新之前。
- 监听器与插件更新的触发条件有什么不同？答：插件更新每次视图更新都跑，监听器也是，但监听器拿到的是完整的更新对象且 DOM 已提交。

【易错】认为插件更新时 DOM 已更新是常见误判，实测读到的是旧文本。另一个错误是把过滤器当成校验钩子，它其实可以改写事务，语义比校验强。

### 题目2：StateField 与 ViewPlugin 的边界在哪，怎么判断一段逻辑该放哪一层？

【标准答案】判据是它需不需要视图。① 状态字段属于状态层，能在没有视图的环境里工作。实测只调用 `state.update` 不走视图时，过滤器、字段、装饰三者都会执行，插件回调一次都不跑。所以文档校验、大纲生成、离线求值这类只依赖内容的逻辑应该放字段，它们可以在服务端或测试里独立运行。② 视图插件属于视图层，构造时拿到视图，更新时拿到更新对象，销毁时负责清理自己挂出去的 DOM。任何需要操作元素、监听原生事件、测量尺寸的逻辑都必须放这里。③ 两者的状态生命周期不同：字段随状态走，整份替换会重建；插件随视图走，替换也会重建。所以需要跨替换保留的数据不能只放在这两个地方，得放到视图之外。判断顺序可以固定成三问：要不要 DOM，要不要跨状态替换保留，要不要在没有视图时运行。三问的答案决定层，不用凭感觉。

【场景延伸】
- 一个插件既有状态又操作 DOM，怎么拆？答写成字段加插件一对，字段算状态，插件读字段画 DOM，两者通过 `state.field` 连接。
- 如果逻辑只在初始化时跑一次，放构造还是放字段的 `create`？答：与 DOM 有关放构造，与文档内容有关放 `create`，后者在没有视图时也会执行。

【追问】
- 为什么纯状态路径下装饰仍然求值？答：装饰 facet 的依赖是文档，动态依赖在状态更新时就会被求值，读取字段或 facet 只是触发点之一，与有没有视图无关。
- 插件被销毁时最容易漏掉什么？答：自己插入的 DOM 节点与绑定的原生监听器，漏掉会在整份替换后留下孤儿节点或重复绑定。

【易错】把状态字段当成组件的 `useState` 是错的，它随整个编辑器状态重建，不是局部状态。另一个错误是认为插件只能在有 DOM 时创建，实际上它的构造时机就是视图创建时，二者是同一件事。

### 题目3：为什么整份状态替换比普通提交贵，代价体现在哪些方面？

【标准答案】因为它重建的是整套装配，不是一次增量。① 结构上，`setState` 用一份新状态替换当前状态，插件要重新构造，字段要重新初始化，选区归零。实测替换后插件构造次数加一，字段 `create` 被调用一次，字段值回到初始值，选区变成从 0 到 0。② 连带后果是撤销历史丢失，因为历史存在状态字段里，字段重建等于清零。实测普通提交后撤销返回真并回退文档，替换后撤销返回假、文档不动。③ 成本上，四十轮取中位数，普通提交在 20 到 4779 字符的文档上稳定在 0.26 到 0.45 毫秒，整份替换在 0.28 到 1.18 毫秒之间：千字符以上两档约为提交的两倍半，小文档两档与提交相近甚至更快，整体不随行数单调变化，因为重建装饰、重建插件、重新解析语法树的耗时受缓存与垃圾回收影响很大。所以结论是：替换适合低频同步，不适合高频更新。仓库把它用在失焦同步上，聚焦状态下条件不成立，所以输入过程不替换，这也是打字不丢光标的原因。

【场景延伸】
- 如果必须在聚焦状态下同步外部值，有没有不重建的办法？答：派发一个替换全文的事务，保留字段与插件实例，代价是失去增量解析的优势。
- 替换之后如何恢复光标？答：新建状态时显式给选区，或者在替换后派发一次选区设置事务。

【追问】
- 为什么替换的耗时不像行数那样单调增长？答：重建的固定开销占主导，包括插件构造与语法树首次解析，行数带来的增量被噪声掩盖。
- `Compartment.reconfigure` 会不会也重建插件？答：不会，实测重配置后插件构造次数为零，字段也保留，因为它只替换被包裹的那部分扩展。

【易错】把替换当成一种更新手段是常见误判，它的语义是重建。另一个错误是认为替换只影响文档内容，实际上插件、字段、选区、撤销栈全部重置。还有一种误判是把重建当成无害的操作，认为只要文档内容一致就没有差别；实测下来内容一致并不代表状态一致，字段值、装饰集合、插件的 DOM 节点都会换掉，依赖这些副作用的代码会在替换之后表现异常。判断一段代码能不能承受替换，最直接的办法是把替换前后的字段值、插件实例与选区都打印出来对照一遍。

## 参考文档

- CodeMirror 6 官方文档：StateField 与状态的组合方式，https://codemirror.net/docs/ref/#state.StateField
- CodeMirror 6 官方文档：ViewPlugin 的生命周期，https://codemirror.net/docs/ref/#view.ViewPlugin
- CodeMirror 6 官方文档：装饰与 facet 的求值时机，https://codemirror.net/docs/ref/#view.EditorView^decorations
- CodeMirror 6 官方文档：事务过滤器与更新监听器，https://codemirror.net/docs/ref/#state.EditorState^transactionFilter
- CodeMirror 6 官方文档：Compartment 的运行时重配置，https://codemirror.net/docs/ref/#state.Compartment
- CodeMirror 6 官方示例：装饰与插件的配合，https://codemirror.net/examples/decoration/
- MDN 文档：DOM 更新与浏览器渲染的时序，https://developer.mozilla.org/zh-CN/docs/Web/Performance/How_browsers_work

## 总结

一次输入的回调顺序是稳定的：过滤器、字段、装饰、插件、监听器。这条链把状态层与视图层分开，也把 DOM 提交夹在插件与监听器之间。记住了这条分界，就不会在插件里读 DOM，也不会在字段里找视图。

`setState` 是另一条线，它的语义是重建而不是更新。重建的范围包括插件、字段、选区与撤销栈，成本在千字符以上约为普通提交的两倍半且不稳定。用它做低频同步没问题，用它做高频更新会把交互拖垮。

最后一条经验：判断一段逻辑放哪一层，只要问它需不需要 DOM、要不要跨重建保留、要不要在没有视图时运行。三个问题的答案比任何架构图都直接。
