# 深入前端: 低代码-CodeMirror 6 的 history 与 keymap 装配

## 纲要

- **问题背景与设计动机**
  - 变量编辑器要支持撤销、重做与补全，三者都落在按键上
  - `history()` 装了但撤销没反应，是装配问题不是功能问题
- **CodeMirror 6 的分层**
  - `@codemirror/state` 管状态，`@codemirror/view` 管视图，`@codemirror/commands` 管命令
  - 历史是状态字段，按键绑定是另一份扩展
- **`history()` 与 `historyKeymap` 是两件事**
  - 前者提供可撤销的历史栈，后者提供 Mod-z 等绑定
  - 只装前者，编辑器有历史但没有入口
- **keymap 的优先级模型**
  - 多个 keymap 扩展按优先级合并，命中第一个返回 true 的处理器
  - `Prec.highest` 把补全按键抬到默认键位之前
- **补全的按键为什么要单独接管**
  - `defaultKeymap: false` 关掉补全自带的键位
  - Tab 与 Enter 默认不是补全接受键，不接管就会触发浏览器行为
- **受控封装里的历史丢失**
  - 外部值变化时重建 `EditorState`，历史字段一起被清空
  - 用事务更新文档，不要用 `setState` 换整份状态
- **难点与取舍**
  - 多来源键位冲突
  - 补全接受与换行冲突
  - 重建状态与保留历史的矛盾

---

## 问题背景与设计动机

变量编辑器是一个嵌在属性面板里的小型代码编辑器。它的输入是模板片段，比如 `{{user.info.name}}` 与 `{{order.total * 0.8}}`，用户需要在里面写属性路径、运算符与函数调用。编辑器要提供三件事：语法高亮、自动补全、撤销重做。

前两件在另外的扩展里实现，本文只讨论第三件与它依赖的按键系统。之所以单独拿出来，是因为这里有一个非常典型的故障：代码里明明加了 `history()`，按 Command 加 Z 却没有任何反应。

这个故障的误导性很强。开发者会先怀疑浏览器拦截了快捷键，再怀疑 Mac 与 Windows 的键位差异，最后怀疑编辑器没有拿到焦点。实际原因很简单：`history()` 只提供了历史状态，没有提供按键绑定。历史栈在，但没有入口。

CodeMirror 6 把这件事拆得很干净。状态扩展负责能力，命令扩展负责操作，键位映射负责把按键接到命令上。三者可以独立组合，也正因如此，少装一个不会报错，只会表现为功能不存在。

```mermaid
flowchart TB
    A["keydown 事件"] --> B["EditorView 收集 keymap  facet"]
    B --> C["按优先级排序"]
    C --> D["Prec.highest 的补全键位"]
    C --> E["默认键位 defaultKeymap"]
    C --> F["历史键位 historyKeymap"]
    D --> G{"处理器返回 true"}
    E --> G
    F --> G
    G -->|"是"| H["执行命令并阻止默认行为"]
    G -->|"否"| I["浏览器默认行为<br/>Tab 移焦点"]
```

这张图解释了为什么 Tab 会把光标移走。补全键位没有接管 Tab 时，所有处理器都返回 false，浏览器执行默认行为，焦点跳到下一个可聚焦元素，看起来就是光标跑到了上面。

## CodeMirror 6 的分层

先分清四个包各自的职责。

| 包 | 职责 | 本文用到的导出 |
|---|---|---|
| `@codemirror/state` | 文档、选区、状态字段、事务 | `EditorState`、`Compartment`、`Prec` |
| `@codemirror/view` | DOM、渲染、事件、键位 facet | `EditorView`、`keymap` |
| `@codemirror/commands` | 通用编辑命令与默认键位 | `history`、`historyKeymap`、`defaultKeymap` |
| `@codemirror/autocomplete` | 补全源、补全面板、补全命令 | `autocompletion`、`acceptCompletion`、`moveCompletionSelection` |

`history()` 返回的是一个状态扩展，它在编辑器状态里维护 undo 与 redo 两条栈。`historyKeymap` 返回的是一组键位绑定，把 Mod-z、Shift-Mod-z、Mod-y 接到 `undo` 与 `redo` 命令上。两者没有依赖关系，可以只装历史不装键位，也可以只装键位不装历史，后者按了没反应。

这个项目的拼装是这样的：

```ts
const basicExtension = [
    history(),
    dropCursor(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    keymap.of([...defaultKeymap, ...closeBracketsKeymap, ...historyKeymap]),
]
```

六个扩展各管一件事。`history()` 提供撤销能力，`dropCursor()` 在拖拽文本时显示落点，`indentOnInput()` 在输入时自动调整缩进，`bracketMatching()` 高亮匹配括号，`closeBrackets()` 自动闭合括号，最后一个把三组键位合并成一个 keymap。

三组键位的顺序有意义。`defaultKeymap` 在前，`closeBracketsKeymap` 居中，`historyKeymap` 在后。同一个按键如果在多组里都有绑定，前面的先命中。默认键位里没有 Mod-z，所以历史键位不会被遮住。如果默认键位里也有 Mod-z，后面的历史键位就永远不生效。

## `history()` 与 `historyKeymap` 是两件事

把这两件事混在一起，是撤销失效的最常见原因。

`history()` 做三件事。第一，在状态里增加一个历史字段，记录每次事务的变更。第二，提供 `undo` 与 `redo` 命令可读写的栈。第三，在事务里标注哪些变更需要进入历史，比如远距离光标移动不应该产生一条撤销记录。

`historyKeymap` 只做一件事，把按键接到命令：

```ts
[
    { key: 'Mod-z', run: undo, preventDefault: true },
    { key: 'Mod-y', mac: 'Mod-Shift-z', run: redo, preventDefault: true },
    { key: 'Mod-Shift-z', run: redo, preventDefault: true },
]
```

这段是概念节选，实际导出共五条绑定：除上面三条形态外，还包括 `linux: 'Ctrl-Shift-z'` 的 redo 绑定，以及 `Mod-u` 的 undoSelection 与 `Alt-u`（mac 为 `Mod-Shift-u`）的 redoSelection。关键点是每个绑定都有 `run` 与 `preventDefault`。`run` 返回 true 表示命令已处理，`preventDefault` 表示阻止浏览器默认行为。少了 `preventDefault`，浏览器可能同时执行自己的撤销，比如撤销整个输入框的值，而不是编辑器内部的文档。

判断历史是否生效，可以不用按键，直接看命令：

```ts
import { undo, redo, undoDepth, redoDepth } from '@codemirror/commands'

const depthBefore = undoDepth(view.state)
view.dispatch({ changes: { from: 0, insert: 'hello' } })
const depthAfter = undoDepth(view.state)
```

如果 `undoDepth` 从零变成一，说明历史在记录，问题只在键位。如果深度一直是零，说明事务没有进入历史，要检查变更是否被标记为不记录，或者状态是否被整体替换。

## keymap 的优先级模型

CodeMirror 6 的键位不是一棵树，而是一个 facet。每个 `keymap.of([...])` 向 facet 里追加一组绑定，编辑器在按键时把所有组合并，按优先级排序，依次调用处理器，直到有一个返回 true。

优先级由扩展的来源决定。同一个优先级里，先加入的绑定先被检查，官方源码的说明是「specified early or with high priority get checked first」；`Prec.high` 与 `Prec.highest` 可以显式抬高。这个项目用了 `Prec.highest`：

```ts
const keyMapExtensions = Prec.highest(
    keymap.of([
        { key: 'Escape', run: closeCompletion },
        { key: 'ArrowDown', run: moveCompletionSelection(true) },
        { key: 'ArrowUp', run: moveCompletionSelection(false) },
        { key: 'PageDown', run: moveCompletionSelection(true, 'page') },
        { key: 'PageUp', run: moveCompletionSelection(false, 'page') },
        { key: 'Tab', run: acceptCompletion },
        { key: 'Enter', run: acceptCompletion },
    ])
)
```

这组绑定覆盖了补全面板的全部操作。Escape 关闭面板，上下键在候选项之间移动，PageUp 与 PageDown 按页移动，Tab 与 Enter 接受当前候选项。

为什么必须用最高优先级。补全面板打开时，Tab 与 Enter 的语义要临时改变。Tab 不再是缩进或移焦点，Enter 不再是换行，它们都变成接受补全。如果这组绑定与默认键位同级，它排在默认键位之后，同键位会被先声明的默认键位遮住，Tab 仍然执行默认行为，光标跳走，补全面板留在原地。

`Prec.highest` 的代价是它覆盖了所有同级与低级的绑定。如果同一时刻还有另一个功能也想接管 Tab，两者就会冲突，只有一个能生效。键位是全局资源，任何一处抬高优先级，都要确认没有抢占别人的入口。

## 补全的按键为什么要单独接管

补全扩展自带一套键位，但项目把它关掉了：

```ts
autocompletion({
    override: [staticCompletion],
    defaultKeymap: false,
    closeOnBlur: false,
})
```

`defaultKeymap: false` 关掉的是补全扩展自带的键位，不是全局默认键位。关掉之后，补全的接受、关闭、移动全部要自己绑。项目这么做是为了把补全键位与编辑器键位放在同一处管理，避免两套键位在不同优先级上互相遮挡。

`closeOnBlur: false` 让面板在失焦时保持打开。变量编辑器是嵌在属性面板里的，用户可能先点一下别处再回来，面板如果一失焦就关，补全体验会断。代价是面板可能浮在别的元素上方，需要额外处理定位与层级。

补全键位的接管还有一个细节：`acceptCompletion` 在没有打开面板时返回 false。这意味着 Tab 在没有候选项时会继续向下传递，最终落到浏览器默认行为，焦点跳走。要让 Tab 在无候选项时执行缩进，需要再加一个 Tab 的缩进绑定，并且排在接受补全之后：

```ts
{ key: 'Tab', run: acceptCompletion },
{ key: 'Tab', run: indentWithTab },
```

第一个返回 false 时，第二个才有机会执行。顺序反过来，缩进会先吃掉 Tab，补全永远接受不了。

## 受控封装里的历史丢失

变量编辑器是 React 组件，外部通过 `value` 传入初始文本，内部通过 `onChange` 回传。这种受控封装最容易踩的坑是重建状态。

项目的初始化逻辑是这样的：

```tsx
if (!viewRef.current || (!focused && value !== viewRef.current.state.doc.toString())) {
    const state = EditorState.create({
        doc: snippet,
        extensions: [...],
    })

    if (viewRef.current) {
        viewRef.current.setState(state)
    } else {
        viewRef.current = new EditorView({ state, parent: wrapperRef.current })
    }
}
```

`EditorState.create` 会创建一份全新的状态，历史字段是空的。`setState` 把整份状态换掉，旧状态里的历史栈不会带过来。于是出现一个很怪的现象：编辑过程中可以撤销，失焦再回到编辑器，之前的历史全没了。

这段逻辑的意图是避免重复渲染导致内容丢失。判断条件是失焦且外部值与文档不一致时才重建，聚焦时不动。这个条件减少了一部分重建，但没有解决根本问题：只要外部值变化，历史就会断。

正确的做法是用事务更新文档，而不是换整份状态：

```ts
if (view.state.doc.toString() !== value) {
    view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
    })
}
```

事务会进入历史，外部赋值也变成一条可撤销的记录。如果外部赋值不应该被撤销，可以在事务上标注 `annotations: Transaction.addToHistory.of(false)`（`Transaction` 从 `@codemirror/state` 导入），这样文档更新了，历史不受影响。

| 操作 | 历史是否保留 | 适用场景 |
|---|---|---|
| `EditorState.create` 加 `setState` | 否 | 切换文档、重置编辑器 |
| `dispatch` 替换全文 | 是，多一条记录 | 外部值同步 |
| `dispatch` 加 `annotations: Transaction.addToHistory.of(false)` | 是，不增加记录 | 外部值同步且不希望可撤销 |
| 重新 `new EditorView` | 否 | 卸载重建 |

## 项目难点与解决方案

### 难点一：多来源键位冲突

**现状**：默认键位、括号键位、历史键位、补全键位四组同时存在，补全键位用最高优先级。

**原因**：keymap 是 facet，多组绑定合并后按优先级排序，同一个按键只有一个处理器能生效。没有统一的键位表，冲突只能靠现象发现。

**解法**：把键位收敛到一处声明，按功能分组，组间顺序固定。补全组用 `Prec.highest`，其余组用默认优先级。每次新增键位，先查有没有同键绑定，再决定插在哪一组。

### 难点二：补全接受与换行冲突

**现状**：Enter 既想接受补全，又想换行。面板打开时接受，面板关闭时换行。

**原因**：同一个按键在不同上下文有不同语义。keymap 本身不区分上下文，只按顺序调用处理器。

**解法**：利用返回值的短路语义。接受补全的处理器在面板未打开时返回 false，让换行处理器接手。两个绑定都保留，顺序不能反。

### 难点三：重建状态与保留历史

**现状**：外部值变化时用 `setState` 重建，历史被清空，用户失焦回来无法撤销。

**原因**：`EditorState.create` 创建的是全新状态，历史字段不在旧状态之外单独保存。

**解法**：用事务替换文档，必要时加 `annotations: Transaction.addToHistory.of(false)`。只有切换文档或显式重置时才重建状态，普通的外部值同步一律走事务。

## API 速览

| API | 作用 | 注意点 |
|---|---|---|
| `history()` | 提供撤销重做能力 | 只给状态，不给键位 |
| `historyKeymap` | Mod-z 等历史键位 | 要与 `history()` 同时装 |
| `defaultKeymap` | 通用编辑键位 | 不包含补全接受键 |
| `keymap.of` | 声明一组键位 | 多组按优先级合并 |
| `Prec.highest` | 抬高扩展优先级 | 会覆盖同级与低级绑定 |
| `autocompletion({ defaultKeymap: false })` | 关闭补全自带键位 | 关闭后要自己绑全部键 |
| `acceptCompletion` | 接受当前候选项 | 面板未开时返回 false |
| `moveCompletionSelection` | 移动候选项 | 参数控制方向与步长 |
| `closeCompletion` | 关闭补全面板 | 通常绑 Escape |
| `EditorState.create` | 创建状态 | 会重置历史 |
| `EditorView.setState` | 替换整份状态 | 历史不保留 |
| `view.dispatch` | 提交事务 | 可用 `Transaction.addToHistory` 控制是否入历史 |

## Demo 简单示例

下面是一个最小可运行的编辑器装配，包含历史、补全与键位优先级。示例省略了补全源的具体实现。

```ts
import { EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { autocompletion, acceptCompletion, closeCompletion } from '@codemirror/autocomplete'
import { javascript } from '@codemirror/lang-javascript'

const completionKeys = keymap.of([
    { key: 'Escape', run: closeCompletion },
    { key: 'Tab', run: acceptCompletion },
    { key: 'Tab', run: indentWithTab },
    { key: 'Enter', run: acceptCompletion },
])

const state = EditorState.create({
    doc: 'const total = 0',
    extensions: [
        history(),
        completionKeys,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        autocompletion({ defaultKeymap: false }),
        javascript(),
    ],
})

const view = new EditorView({ state, parent: document.querySelector('#editor')! })

// 外部值同步，保留历史
function syncValue(next: string) {
    if (view.state.doc.toString() === next) return
    view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: next },
    })
}
```

三个点值得注意。`history()` 与 `historyKeymap` 同时出现，撤销才有入口。`completionKeys` 没有包 `Prec.highest`，因为它排在默认键位之前，按顺序已经优先；如果把它放到默认键位之后，就要显式抬高。`syncValue` 用事务而不是 `setState`，历史不会断。

## 面试考点精讲

### 题目1：CodeMirror 6 里装了 history 为什么还不能撤销

**【标准答案】**
> 因为 `history()` 只提供历史状态，按键绑定由 `historyKeymap` 单独提供，两者缺一不可。

① **能力与入口分离**：`history()` 在状态里维护撤销与重做两条栈，事务提交时记录变更；`historyKeymap` 把 Mod-z、Shift-Mod-z 等按键接到 `undo` 与 `redo` 命令。只装前者，能力在但没有触发入口。

② **验证方法**：不按按键，直接调用 `undoDepth(view.state)`。深度从零变成一说明历史在记录，问题在键位；深度一直为零说明事务没有进入历史，要检查状态是否被整体替换。

③ **常见连带问题**：受控组件用 `EditorState.create` 加 `setState` 同步外部值，每次同步都换一份新状态，历史栈被清空。这种情况下即使键位正确，失焦回来也无法撤销。

④ **取舍**：把历史键位与默认键位合并成一个 keymap，管理简单，但顺序决定优先级，后面的同键绑定会被遮住。分组声明、显式排序更可控，代价是要维护一份键位清单。

**【机制串联】**
用户按键 → keymap facet 合并 → 命中 historyKeymap → 调用 undo 命令 → 读取历史字段 → 生成反向事务 → 文档回退。

**【场景延伸】**
- 如果只想保留历史但禁用快捷键。答：只装 `history()`，不装 `historyKeymap`，通过工具栏按钮调用 `undo` 命令。
- 如果撤销要跳过某些程序化修改。答：在事务上标 `annotations: Transaction.addToHistory.of(false)`，文档更新但不进历史。

**【追问】**
- `undoDepth` 为零还有哪些原因。答：状态被重建、变更被标记为不入历史、编辑器没有拿到焦点导致按键根本没进来。
- Mac 与 Windows 的键位怎么统一。答：用 Mod 前缀，CodeMirror 会按平台映射到 Command 或 Control。
- 撤销会不会把补全面板一起关掉。答：不会，面板是视图层状态，撤销只改文档与选区。

**【易错】** 只加 `history()` 就认为撤销可用。历史与键位是两份扩展，缺一个都表现为功能不存在。

### 题目2：多个扩展都绑定了同一个按键，CodeMirror 如何决定谁生效

**【标准答案】**
> 所有 keymap 扩展合并成一个 facet，按优先级排序，依次调用处理器，第一个返回 true 的生效。

① **合并顺序**：普通扩展按加入顺序合并，同一个优先级里先加入的先被检查；`Prec.high` 与 `Prec.highest` 可以显式抬高。同一优先级内，先声明者先命中。

② **短路语义**：处理器返回 true 表示已处理，后续处理器不再执行，浏览器默认行为被阻止；返回 false 表示未处理，继续向下传递，全部返回 false 时执行浏览器默认行为。

③ **上下文判断**：同一个按键可以在不同上下文有不同语义，靠处理器内部判断。补全接受在没有面板时返回 false，让换行或缩进处理器接手。

④ **取舍**：把所有键位塞进一个 `Prec.highest` 的 keymap，冲突最少但会抢占其他功能的入口；分组声明、按需抬高，灵活但要求维护全局键位表。

**【机制串联】**
keydown → 收集所有 keymap facet → 按优先级排序 → 逐个匹配键名 → 调用 run → 返回 true 则 preventDefault 并停止。

**【场景延伸】**
- 如果两个功能都要接管 Tab。答：合并成一个处理器，在内部按状态判断先执行哪个，不要并列两个同键绑定。
- 如果插件动态启用键位。答：用 `Compartment` 包住 keymap，运行时 reconfigure，不要反复销毁重建编辑器。

**【追问】**
- `Prec.highest` 会不会影响输入法。答：会，输入法组合期间按键语义特殊，键位处理器要在组合状态下让行。
- 为什么 Tab 会把焦点移走。答：没有任何处理器接管 Tab，浏览器执行默认的焦点遍历。
- 键位绑定要不要 `preventDefault`。答：要，否则浏览器可能同时执行自己的行为，比如页面滚动或表单提交。

**【易错】** 认为后绑定的按键一定覆盖先绑定的。实际由优先级与合并顺序共同决定，同一优先级里先加入的先检查，但 `Prec` 可以改变结果。

### 题目3：React 受控封装里如何同步外部值而不丢撤销历史

**【标准答案】**
> 用事务替换文档，不要用 `EditorState.create` 加 `setState` 换整份状态。

① **状态与历史**：历史字段属于 `EditorState`，新建状态等于从零开始，旧历史不会被继承。`setState` 换的是整份状态，历史一起丢。

② **事务更新**：`view.dispatch({ changes })` 在现有状态上提交变更，历史字段继续累积。外部赋值也变成一条可撤销记录，用户按撤销可以回到赋值前。

③ **控制入栈**：如果外部同步不应该产生撤销记录，在事务上标 `annotations: Transaction.addToHistory.of(false)`。文档仍然更新，历史不变，适合服务端回填或格式化。

④ **取舍**：事务同步保留了历史，但外部值与用户输入会混在一条时间线上，撤销可能回到一个用户没见过的状态。重建状态历史干净，但用户丢失操作记录。编辑器类产品通常选择保留历史。

**【机制串联】**
外部 `value` 变化 → 比较文档内容 → 不同则 dispatch → 事务进入历史 → 视图更新 → `onChange` 回传时避免再次 dispatch。

**【场景延伸】**
- 如果切换编辑对象。答：这种情况应该重建状态，历史属于上一个文档，带过来会撤销到别的对象。
- 如果外部值来自撤销操作本身。答：要在回传链路上加来源标记，避免撤销触发同步再产生新事务。

**【追问】**
- 为什么不能在 `onChange` 里直接 `setState`。答：每次输入都重建状态，历史全丢，光标也会跳。
- 如何判断外部值变化来自自身。答：比较文档内容，相同就跳过；或用标记位记录最近一次回传的值。
- `annotations: Transaction.addToHistory.of(false)` 会影响选区吗。答：不会，选区仍然按事务更新，只是不进入撤销栈。

**【易错】** 用 `setState` 同步外部值，然后奇怪为什么撤销只能撤到失焦前。

## 参考文档

- CodeMirror 6 系统指南：https://codemirror.net/docs/guide/
- CodeMirror 6 示例与扩展：https://codemirror.net/examples/
- `@codemirror/commands` 参考：https://codemirror.net/docs/ref/#commands
- `@codemirror/view` 的 keymap：https://codemirror.net/docs/ref/#view.keymap
- `@codemirror/autocomplete` 参考：https://codemirror.net/docs/ref/#autocomplete
- CodeMirror 6 迁移与状态模型：https://codemirror.net/docs/migration/

## 总结

撤销失效不是历史没装，而是历史与键位被拆成了两份扩展。`history()` 提供能力，`historyKeymap` 提供入口，缺一份都表现为按了没反应。键位是 facet，多组绑定按优先级合并，第一个返回 true 的处理器生效，全部返回 false 时浏览器接手，Tab 就会把焦点移走。

受控封装里最容易丢历史的地方是状态重建。`EditorState.create` 加 `setState` 会清空历史栈，事务更新才能保留。需要控制撤销粒度时用 `Transaction.addToHistory` 标注事务，不要用重建状态这种粗粒度的办法。
