# 深入前端：飞书文档对外 HTML 序列化的类名剥离与属性白名单

## 纲要

块编辑器把内部状态导出成通用 HTML 时，真正难的从来不是把节点拼成标签，而是把「为交互而生的东西」挡在门外。本文只讲导出链的最后一公里：类名怎么剥、属性怎么筛、为什么这套规则只在某一个分支里生效，以及内外两条序列化出口的分工。

读完你能回答四个问题：为什么对外 HTML 里看不到 bn- 开头的类；为什么 data-index、data-id 这些属性会被丢掉，而 data-style 会留下；为什么同一个函数在片段根节点上会失效；以及为什么属性过滤看上去是白名单，代码里却写成黑名单。文中的数字来自容器里的同构复刻与二十组 DOM 断言，不冒充仓库运行产物。

## 两条出口为什么必须分开

编辑器内部有自己的 HTML 形态：块组、块容器、块内容三层嵌套，加上行内节点和标记。它服务于选区、拖拽、手柄与增量更新，默认假定 DOM 由编辑器自己消费。对外 HTML 面对的是另一个世界：内容管理系统、邮件模板、静态站点、粘贴到别的编辑器。后者不认识编辑器内部的私有结构，也不该被迫加载编辑器的样式。

于是源码在 exporters 目录下留了两条平行链路。它们共享同一个 ProseMirror 的 DOMSerializer，却在块一级做了完全不同的投影：

| 维度 | 内部出口 | 对外出口 |
|---|---|---|
| 顶层包装 | blockGroup 节点生成的容器 | 普通 DocumentFragment |
| 块容器 | 保留 blockContainer 与属性 | 只取 toExternalHTML 的 dom 与 contentDOM |
| 私有类名 | 原样保留 bn- 前缀 | 剥掉 bn- 前缀，保留业务类名 |
| 数据属性 | 全部保留，含 data-index | 过滤七种编辑器属性 |
| 列表 | 依赖插件写入的序号属性 | 按两个类型集合重建 ul 与 ol |
| 回环性 | 内部 HTML 可回到块 | 明确有损，不保证回环 |

这里有一个容易混淆的点。类名剥离与属性过滤并不是 DOMSerializer 的职责，而是导出函数在 serializer 返回之后额外做的一层清理。ProseMirror 只按 schema 的 toDOM 规则输出；编辑器自己的约定由导出函数补上。把两件事分开看，才能解释为什么自定义块只要写 toExternalHTML 就能参与导出，却不必自己实现清理逻辑。

## 类名剥离的真实规则

先看源码里那个名字有点误导的函数。它叫 addAttributesAndRemoveClasses，实际只做一件事：从元素的 classList 里筛掉以 bn- 开头的项，其余按空格拼回去；若拼完为空，干脆删掉 class 属性。

```typescript
function addAttributesAndRemoveClasses(element: HTMLElement) {
    const className = [...element.classList].filter(className => !className.startsWith('bn-')) || []
    if (className.length > 0) {
        element.className = className.join(' ')
    } else {
        element.removeAttribute('class')
    }
}
```

三条细节值得逐字看。第一，判断用的是 startsWith，所以 bn-block-content、bn-inline-content、bn-text 都在清理范围内，bn-conditions 这类条件样式也一样；而 highlight、featured 这类业务类名不会被动。第二，空结果走 removeAttribute，而不是赋成空字符串，因为 class= 空串在不少 CSS 选择器与序列化工具里仍算一个空属性，会让输出不够干净。第三，`|| []` 这一段在当前 DOM 实现里几乎是冗余的，classList 展开后必然是数组，它更像历史遗留下来的防御式写法。

这个函数的调用点有两处。第一处在行内内容序列化：fragment 被 serializer 产出后，只有根节点是元素节点时才清理。第二处在块序列化：只有当 toExternalHTML 返回的 dom 带 bn-block-content 类时，清理才落到它的第一个子元素上。换句话说，类名剥离不是全局扫描，它只命中两个精确的落点。

| 输入类名 | 处理后类名 | 判断依据 |
|---|---|---|
| bn-inline-content | 无，class 属性被删除 | 前缀命中且结果为空 |
| bn-inline-content featured | featured | 前缀命中，业务类保留 |
| user-mark-2 bn-conditions | user-mark-2 | 条件类被剥，业务类保留 |
| plain-block custom | 原样保留 | 走另一分支，不调用清理 |
| bn-block-content 外层 | 整个外层被丢弃 | append 的是 childNodes |

最后一行是最容易被忽略的。包裹元素本身就带 bn-block-content，但源码并没有对它调用清理函数，而是把它的子节点搬进结果片段。因此外层上的任何类名都不会出现在结果里，包括非 bn- 前缀的类。这不是清理函数的功劳，而是节点搬运的副作用。写自定义块时若把样式挂在外层包装上，导出后样式会凭空消失，原因就在这里。

## 属性白名单为什么写成黑名单

块容器节点 toDOM 之后会带一组属性，源码把它们当成块级属性的 carriers，再与 toExternalHTML 返回的 dom 上的属性合并。合并结果经过一个 filter，只保留 data 开头、且不在七个排除项里的属性。

```typescript
const blockContentDataAttributes = [...attrs, ...ret.dom.attributes].filter(
    attr =>
        attr.name.startsWith('data') &&
        attr.name !== 'data-content-type' &&
        attr.name !== 'data-file-block' &&
        attr.name !== 'data-node-view-wrapper' &&
        attr.name !== 'data-node-type' &&
        attr.name !== 'data-id' &&
        attr.name !== 'data-index' &&
        attr.name !== 'data-editable'
)
for (const attr of blockContentDataAttributes) {
    ret.dom.firstChild!.setAttribute(attr.name, attr.value)
}
```

表面上叫白名单，实际是「data 开头」这一条正条件加七条排除项。这么写有它的现实理由：自定义块可以定义自己的 data 属性，若改成枚举白名单，每个新块都要回头改导出函数。排除项列的是编辑器赖以运转、对外毫无意义的七个标识：内容类型、文件块标记、节点视图包装、节点类型、块编号、列表序号、可编辑标记。

但这条规则有两个真实边界。其一，过滤只发生在 bn-block-content 分支。若 toExternalHTML 直接返回一个普通元素，源码走 else 分支 append ret.dom，既不剥类名也不筛属性，连 data-id 都会原样留在结果里。其二，过滤的输入是外层包装的属性，不是内层首子元素的属性。内层 element 上预先写好的 data-editable 不会进入 filter 的候选集合，因此会留在输出里。这不是漏网，而是输入集合本来就不包含它。

```typescript
if (ret.dom.classList.contains('bn-block-content')) {
    const blockContentDataAttributes = [...attrs, ...ret.dom.attributes].filter(/* 七项排除 */)
    for (const attr of blockContentDataAttributes) {
        ret.dom.firstChild!.setAttribute(attr.name, attr.value)
    }
    addAttributesAndRemoveClasses(ret.dom.firstChild! as HTMLElement)
    elementFragment.append(...ret.dom.childNodes)
} else {
    elementFragment.append(ret.dom)
}
```

注意 setAttribute 的目标是 firstChild，而清理函数也是 firstChild。源码隐含一个前提：包裹元素的第一个子节点必须是元素。若自定义块返回的是一段文本节点打头的结构，这里的 setAttribute 会直接抛类型错误。这个前提没有任何运行时校验，属于自定义块作者必须遵守的暗契约。

```mermaid
flowchart TD
    A[toExternalHTML 返回 dom] --> B{dom 有 bn-block-content 类?}
    B -->|是| C[收集 blockContainer 属性与 dom 属性]
    C --> D[filter: data 开头且不在七项排除]
    D --> E[写入 firstChild]
    E --> F[剥 firstChild 的 bn- 类名]
    F --> G[append childNodes]
    B -->|否| H[直接 append ret.dom]
    G --> I[按 ul 或 ol 归组]
    H --> I
    I --> J[对外 HTML 片段]
```

## 与内部出口的分工

内部出口 serializeBlocksInternalHTML 几乎不做清理。它从 schema 里取 blockGroup 的 toDOM，遍历块时把 toInternalHTML 的结果塞进 blockContainer 的 contentDOM，再递归处理 children。有序列表的序号由 serializeBlock 在循环里维护，遇到 numberedListItem 加一，遇到其他类型归零，然后把 listIndex 写成 data-index。

这段逻辑解释了为什么内部 HTML 能承载编辑状态：data-index 是插件在实时文档里写入的派生属性，离线导出时必须补算，否则重新导入后编号会丢。而对外出口根本不关心这个属性，甚至专门把它列进排除项。同一份块数据，两条链路各自关心不同的信息，取舍泾渭分明。

还有一处对照值得记账。行内内容序列化在内外两个文件里几乎逐行相同，差别只有外部版多了一次根节点清理。这说明设计者把清理当成对外出口的专属职责，而不是序列化器本身的选项。如果某天要给内部 HTML 也做清理，改的应该是调用点，而不是 DOMSerializer 的规则表。

## 容器里的二十组 DOM 断言

证据脚本在容器里复刻了类名清理与属性投影两段逻辑，用 happy-dom 15.11.7 构造二十组输入：十组带 bn-block-content 包裹，十组不带。每组从块容器带上六个属性，其中五个是排在排除项里的 data 属性，一个是 class；包裹元素再带两个排除项和一个自定义项；内层元素带 data-editable 与 data-style。

| 断言 | 结果 | 依据 |
|---|---|---|
| 包裹分支的 bn- 类名被剥 | 十组全过 | 内层 bn-inline-content 消失 |
| 外层业务类名被丢弃 | 十组全过 | user-mark 前缀不出现在输出 |
| 内层业务类名被保留 | 两组全过 | featured 留在 class 上 |
| 只剩 bn- 类时 class 属性被删 | 八组全过 | getAttribute 返回空 |
| 块容器排除属性不出现 | 十组全过 | 六个标识属性均未落地 |
| 内层 data-editable 保留 | 十组全过 | 过滤候选不含内层属性 |
| 允许属性落地 | 十组全过 | data-align、data-custom、data-style 均在 |
| 非包裹分支整块不动 | 十组全过 | class 与 data-id 原样保留 |

其中一组的输出如下。可以看到包裹元素的类名彻底消失，内层的业务类名留下，块容器上的 data-align 与包裹上的 data-custom 被搬到首子元素；来自块容器与包裹元素的排除项均未落地，输出里的 data-editable 是内层元素预置的属性，按设计保留：

```html
<h2 class="featured" data-editable="true" data-style="s0" data-align="left" data-custom="keep-0">case 0</h2>
```

再跑一次同样的清理，输出逐字不变，说明这套规则幂等。一千次投影与清理合计 117.194 毫秒，单次约 0.1172 毫秒。这是容器本地盘的 Node 计时，只用于说明算法成本量级，不代表浏览器渲染帧耗时。

还测了行内序列化的两种根形态。单个 span 带 bn-text 与 user 两个类，清理后只剩 user；两个 span 组成的 DocumentFragment 节点类型是 11，源码的 nodeType 等于 1 判断不成立，清理根本不会调用，片段里的子元素仍然带着 bn-text。这说明「行内内容一定会被清理」是个错觉，只有根节点恰好是元素时才成立。

## 退化输入与边界

| 场景 | 源码行为 | 后果 |
|---|---|---|
| firstChild 是文本节点 | setAttribute 直接调用 | 抛类型错误，导出中断 |
| 非包裹分支 | append 原始 dom | 私有属性与类名全部泄漏 |
| 没有 content 的块 | 跳过行内序列化 | 只有壳，没有文字 |
| 自定义块未写 toExternalHTML | implementation 取不到 | 导出阶段报错 |
| 列表里嵌非列表块 | 列表被打断后重建 | 外部 HTML 有损，不可回环 |

最隐蔽的是第二条。它不会报错，只会安静地产出带编辑器私有痕迹的 HTML，等内容平台把这些 data 属性当成业务字段消费时，问题才暴露。做自定义块时若绕开了 bn-block-content 包裹却仍想复用清理逻辑，必须自己在 toExternalHTML 里决定输出形态，不能指望导出函数兜底。

## API 速览

| 符号 | 位置 | 作用 |
|---|---|---|
| serializeBlocksExternalHTML | exporters/html/util/serializeBlocksExternalHTML.ts | 块数组转对外片段 |
| serializeInlineContentExternalHTML | 同文件 | 行内内容转片段并清理根元素类名 |
| addAttributesAndRemoveClasses | 同文件私有函数 | 剥 bn- 前缀，空则删属性 |
| serializeBlocksInternalHTML | exporters/html/util/serializeBlocksInternalHTML.ts | 块数组转内部块组 DOM |
| serializeInlineContentInternalHTML | 同文件 | 行内内容转片段，不做清理 |
| DOMSerializer.fromSchema | prosemirror-model | 按 schema 的 toDOM 规则序列化 |
| toExternalHTML | 块实现的方法 | 自定义块产出对外 DOM |
| toInternalHTML | 块实现的方法 | 自定义块产出内部 DOM |

## Demo 简单示例

下面是一段可以放进 Node 跑的最小实现，只复刻清理与投影两段，不依赖编辑器全量装配。包名与标识符均做了脱敏处理。

```javascript
import { Window } from 'happy-dom'

const window = new Window()
const document = window.document

const DENY = new Set([
  'data-content-type', 'data-file-block', 'data-node-view-wrapper',
  'data-node-type', 'data-id', 'data-index', 'data-editable',
])

function stripClasses(element) {
  const rest = [...element.classList].filter(c => !c.startsWith('bn-'))
  if (rest.length) element.className = rest.join(' ')
  else element.removeAttribute('class')
}

function project(retDom, carrierAttrs) {
  const fragment = document.createDocumentFragment()
  if (!retDom.classList.contains('bn-block-content')) {
    fragment.append(retDom)
    return fragment
  }
  const keep = [...carrierAttrs, ...retDom.attributes].filter(
    a => a.name.startsWith('data') && !DENY.has(a.name),
  )
  for (const attr of keep) retDom.firstChild.setAttribute(attr.name, attr.value)
  stripClasses(retDom.firstChild)
  fragment.append(...retDom.childNodes)
  return fragment
}

const wrapper = document.createElement('div')
wrapper.className = 'bn-block-content featured'
wrapper.setAttribute('data-id', 'block-7')
wrapper.setAttribute('data-custom', 'keep-7')
const inner = document.createElement('p')
inner.className = 'bn-inline-content'
inner.textContent = 'hello'
wrapper.appendChild(inner)

const carrier = document.createElement('div')
carrier.setAttribute('data-index', '3')
carrier.setAttribute('data-align', 'center')

const host = document.createElement('div')
host.append(project(wrapper, [...carrier.attributes]))
console.log(host.innerHTML)
```

输出是一行干净的段落：featured 挂在外层包裹上，随 `append(...childNodes)` 一起被丢弃；内层的 bn-inline-content 被剥掉后 class 属性整体删除，data-id 与 data-index 被挡住，data-custom 与 data-align 留下。把这二十组输入循环跑一遍，就能复现前面表格里的断言矩阵。

## 项目难点与解决方案

难点一，规则看起来是白名单却写成黑名单。解决方式是把设计意图写清楚：允许自定义块扩展 data 属性，代价是必须显式维护排除集。新增编辑器内部属性时，同步更新七项列表是硬性约束。

难点二，清理只覆盖两个落点。解决方式是把判定前移，自定义块必须返回 bn-block-content 包裹才能让 inner 获得清理，或者自己在 toExternalHTML 内产出干净 DOM。导出链不负责全局扫描，这是性能与可预测性的取舍。

难点三，内外出口共享行内序列化却行为不同。解决方式是在函数命名与调用点上做区分，外部版多一次根节点清理，内部版保持原样。两处逻辑同构但语义不同，不能简单合并成一个函数。

复杂度上，单次投影是属性数量级别的线性扫描，成本随块数线性增长。真正的代价在 DOM 节点的创建与搬运，而不是那七次字符串比较。因此优化重点应放在减少重复 toDOM 调用，而不是把排除集换成哈希集这类微优化。

## 面试考点精讲

### 题目1：对外 HTML 为什么要剥掉类名和私有属性，直接在内部 HTML 上套一层 div 不行吗？

【标准答案】

① 消费对象不同。内部 HTML 的三层结构与私有属性是编辑器为了选区、拖拽、手柄和增量更新而设的，外部系统不认识这些约定。直接套 div 只是换个壳，里面的 data-id、data-index、bn- 类名照样暴露出去，下游要么忽略、要么误当成业务字段，两种结果都不好。

② 契约不同。对外 HTML 的目标是通用可读，允许丢失嵌套与编辑态信息；内部 HTML 的目标是能回到块，必须保留序号和标识。两条链路共享 DOMSerializer，但块级投影不同，这正是分叉的原因。源码里的注释也明确写了转换回来可能丢数据，等于承认这是有损投影。

③ 清理是导出函数的附加层，不是序列化器的内建选项。ProseMirror 只按 toDOM 输出，编辑器自己的约定由导出函数补上。这样做的好处是自定义块只要写 toExternalHTML 就能参与导出，不必重复实现清理；坏处是清理只覆盖特定分支，非包裹形态会漏。

【场景延伸】

- 如果下游是邮件模板系统，多余类名会被当成样式钩子，剥掉能避免样式污染与隐私泄露。
- 如果要把导出结果交给另一个编辑器导入，有损投影意味着列表里嵌的非列表块会被提到列表外，导入后结构不同，这是设计上接受的代价。

【追问】

- 为什么不把七个排除项改成显式白名单？答：自定义块可以定义任意 data 属性，白名单会要求每加一个块都改导出函数，黑名单只维护编辑器私有属性，扩展成本更低。
- 如果内部 HTML 也要做同样的清理，应该改哪里？答：改调用点或内部序列化函数，而不是改 DOMSerializer；序列化器只负责按 schema 输出，不承载编辑器的业务约定。

【易错】

很多人以为 addAttributesAndRemoveClasses 会删掉所有类名，实际只剥 bn- 前缀，业务类名会留下。还有人以为属性过滤发生在所有块上，实际只在 bn-block-content 分支生效。

### 题目2：属性过滤看着像白名单，代码却用七个不等于串起来，这种写法的边界在哪里？

【标准答案】

① 正条件是属性名以 data 开头，负条件是七项显式排除，合起来才叫实际白名单。它放行的是自定义块带来的未知 data 属性，拦住的是编辑器内部标识：内容类型、文件块标记、节点视图包装、节点类型、块编号、列表序号、可编辑标记。

② 输入集合只包含块容器 toDOM 产出的属性与包裹元素自身的属性，不包含首子元素已有的属性。因此内层元素上预先写好的 data-editable 会留在输出里，这不是规则失效，而是它从未进入候选集。理解这一点，才能解释断言矩阵里「排除属性不出现」和「内层 data-editable 保留」同时成立。

③ 过滤结果通过 setAttribute 写到 firstChild，而不是包裹元素。配合后面的 append childNodes，最终输出里包裹元素整层消失，所有保留下来的属性都挂在首子元素上。若首子元素是文本节点，这一步会抛错，源码没有兜底。

【场景延伸】

- 新增一种编辑器私有属性时，必须同步加入排除集，否则它会悄悄出现在对外 HTML 里，成为下游可见的噪声。
- 自定义块若想把某个内部标识暴露给下游，正确做法是在 toExternalHTML 里主动生成新的 data 属性，而不是依赖过滤放行。

【追问】

- 如果某个块没有 bn-block-content 包裹，过滤会不会执行？答：不会，走 else 分支直接 append ret.dom，类名与属性都原样保留，这是最常见的泄漏路径。
- 幂等性怎么验证？答：对同一输出再跑一次清理与投影，比较序列化字符串是否逐字相同；容器实测输出一致，说明规则不会反复改变结果。

【易错】

把 firstChild 当成一定存在的元素是最常见的误判。源码隐含包裹元素首子节点必须是元素这一契约，文本节点打头会在 setAttribute 处直接失败。

### 题目3：行内内容序列化里的根节点判断为什么只认 nodeType 等于 1，片段根节点会怎样？

【标准答案】

① serializer.serializeFragment 的返回值不保证是元素。单个行内节点会得到一个元素，多个节点并列时会得到 DocumentFragment，后者的 nodeType 是 11。源码用数字字面量 1 做判断，本质是在区分这两种返回形态。

② 判断成立才调用清理函数，否则直接返回片段。这意味着多个根节点的行内内容不会被剥类名，子元素上的 bn-text 会原样留在对外 HTML 里。容器实测：单根 span 从 bn-text user 变成 user，双根片段的首子元素仍是 bn-text user0。

③ 这个设计不是遗漏，而是清理函数只能作用于元素：它依赖 classList。片段没有 classList，直接调用会抛类型错误，所以判断既是类型保护，也是行为边界。要处理多根形态，得遍历子元素逐个清理，那是另一套语义。

【场景延伸】

- 一段包含加粗与链接混合的文本，serializeFragment 往往返回片段，此时对外 HTML 里可能残留私有类名，需要靠 CSS 兜底或在业务层再扫一遍。
- 如果自定义行内内容节点自己写了 toExternalHTML，返回的 dom 根节点形态由它决定，是否触发清理也随之变化。

【追问】

- 为什么不用 instanceof HTMLElement 判断？答：源码用 nodeType 数字，可能是为了兼容不同 document 实现；数字判断不依赖全局构造器，在该实现里更稳。
- 如果改成遍历片段所有子元素清理，会不会破坏现有语义？答：会，业务类名之外的所有 bn- 前缀都会被剥，且不同子元素的自定义类名可能承担不同职责，必须重新定义边界。

【易错】

把 nodeType 等于 1 理解成「总是元素」不算错，但据此推断「行内内容一定被清理」就错了。片段根节点不触发清理，是这条路径上最容易被忽略的缺口。

## 参考文档

- https://prosemirror.net/docs/ref/#model.DOMSerializer
- https://prosemirror.net/docs/ref/#model.DOMSerializer.serializeFragment
- https://developer.mozilla.org/en-US/docs/Web/API/DocumentFragment
- https://developer.mozilla.org/en-US/docs/Web/API/Element/classList
- https://developer.mozilla.org/en-US/docs/Web/API/Element/removeAttribute
- https://developer.mozilla.org/en-US/docs/Web/API/NamedNodeMap

## 总结

对外 HTML 序列化看起来只是把块变成标签，真正决定质量的却是两处小函数。类名剥离只认 bn- 前缀，并在结果为空时删掉整个属性；属性过滤只处理 data 开头的候选，再排除七项编辑器标识。两者都只在特定分支生效，且都把结果写到首子元素上。

容器里的二十组 DOM 断言把这层边界钉死了：包裹形态能清理，非包裹形态会泄漏；块容器上的私有属性被挡住，内层已有的 data-editable 会保留；单根行内元素会清理，片段根节点不会。写自定义块时记住这两条落点，比背整个导出流程更有用。
