# 深入前端: React18-复合组件的受控与非受控双入口

一个下拉菜单看起来只是三个小组件拼在一起，真正难的是它们共享的那份状态归谁管。组件库通常给使用者两个入口：什么都不传，组件自己管开关；传 `open` 与 `onOpenChange`，由外部管开关。本文把这两个入口放进同一套行为用例里逐格对拍，看渲染结果、回调序列、重渲染次数与事件监听器的绑定次数到底一不一致。

## 纲要

本文只讲复合组件如何把一份开关状态分发给多个子组件，以及同一套组件如何同时支持受控与非受控两种用法；受控/非受控的一般判定规则不再展开。本文的验证代码是为补齐缺口写的最小实现，采用仓库里两个 hook 的真实实现逻辑，样本量与结果在「8 步行为用例的双入口对拍」一节给出。

- 复合组件用 Context 传递的不是数据，而是一组操作协议
- `useDisclosure` 把回调放进状态更新函数里，这在严格模式下有隐患
- `useClickOutside` 的多节点分支如何判断「点在了哪一个锚点之外」
- 双入口的判定条件不是布尔值真假，而是属性有没有出现
- 8 步行为用例里，两种用法的 DOM 与回调序列是否逐格一致
- 受控入口漏传回调时，点击为什么静默失效

## 复合组件传递的是协议，不是数据

把 Trigger、Panel、Item 三个组件拼起来的常规做法，是让它们都从同一个 Context 里取值。但这个 Context 里放什么，决定了复合组件好不好用。

只放状态（`open`）会导致每个子组件都自己写切换逻辑，Trigger 写 `setOpen(!open)`，Item 写 `setOpen(false)`，Panel 写 `setOpen(false)`，逻辑散在四处，状态更新规则无法统一。只放操作函数（`open`、`close`、`toggle`）也无法渲染 aria 属性，子组件拿不到当前状态。

可用的一版是把两者打包成一个协议对象：

```tsx
interface MenuState {
    open: boolean
    disabled: boolean
    setOpen: (next: boolean) => void
    mountTrigger: (el: HTMLButtonElement | null) => void
    mountPanel: (el: HTMLDivElement | null) => void
    anchors: React.MutableRefObject<{ trigger: HTMLButtonElement | null; panel: HTMLDivElement | null }>
    version: number
}
```

六类信息各司其职：状态给 aria 与渲染，禁用态给交互约束，`setOpen` 是唯一的修改入口，两个 mount 函数收集 DOM 节点，anchors 保存节点引用，version 用来在节点挂载后重算监听器依赖。

```tsx
export function Menu({ open, defaultOpen = false, disabled = false, onOpenChange, children }: MenuProps) {
    const [internalOpen, { open: openInternal, close: closeInternal }] = useDisclosure(defaultOpen)
    const isControlled = open !== undefined
    const resolved = isControlled ? open : internalOpen
    // ...
    return (
        <MenuContext.Provider value={value}>
            <div data-part="root" data-state={resolved ? 'open' : 'closed'} onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
                {children}
            </div>
        </MenuContext.Provider>
    )
}
```

这段里有两条容易被忽略的规则。

第一，**判断受控用 `open !== undefined`，不能用 `Boolean(open)`**。传 `open={false}` 是明确受控，传 `undefined` 才是非受控。如果写成 `open ? open : internalOpen`，外部传 `false` 时会静默回落到内部状态，外部传 `true` 时又受控，同一个组件在不同取值下切换控制权，是最典型的半受控 bug。

第二，两个 hook 都必须无条件调用。受控模式下 `useDisclosure` 的内部状态不会被使用，但 hook 调用次数在两次渲染之间必须一致，否则 React 的 hook 链表会错位。所以正确写法是「照常调用，只是不读它的结果」，而不是「受控时跳过调用」。

## `useDisclosure` 的两个细节

仓库里的实现只有 37 行，但它把回调放进了状态更新函数：

```ts
export function useDisclosure(initialState = false, callbacks?: { onOpen?: () => void; onClose?: () => void }) {
    const { onOpen, onClose } = callbacks || {}
    const [opened, setOpened] = useState(initialState)

    const open = useCallback(() => {
        setOpened(isOpened => {
            if (!isOpened) {
                onOpen?.()
                return true
            }
            return isOpened
        })
    }, [onOpen])
    // close 同构，toggle 依赖 close open opened
    return [opened, { open, close, toggle }] as const
}
```

这样做有一个好处：回调只有在状态真的变化时才触发。已经打开时再点 Trigger，`setOpened` 的更新函数会返回原值，`onOpen` 不会重复调用。这比在 `open()` 里直接 `if (!opened) { setOpened(true); onOpen?.() }` 更可靠，后者依赖闭包里的 `opened` 是最新的。

代价是**副作用被放进了更新函数**。React 在并发模式下可能多次调用更新函数（尤其是严格模式下的双调用），于是 `onOpen` 这类回调可能被触发两次。如果回调里做的是埋点上报或网络请求，就会出现重复记录。正确做法是把回调挪到 `useEffect` 里监听状态变化，或者用 ref 记录「已通知过」来去重。

第二个细节是 `toggle`：

```ts
const toggle = useCallback(() => {
    opened ? close() : open()
}, [close, open, opened])
```

它依赖 `opened`，因此每次状态变化都会生成新函数。在高频点击或把 `toggle` 作为 memo 子组件的 props 时，这条依赖会让优化失效。复合组件里 Trigger 只需要 `setOpen(!open)`，不需要 `toggle`，因此本实现刻意没有用它。

## `useClickOutside` 的双分支

这个 hook 有两个完全不同的判定路径：

```ts
export function useClickOutside<T extends Element = Element>(handler: () => void, nodes?: (Element | null)[]) {
    const ref = useRef<T>()

    useEffect(() => {
        const listener = (event: Event) => {
            const target = event.target as Element | null
            if (Array.isArray(nodes)) {
                const shouldIgnore = target?.hasAttribute('data-ignore-outside-clicks')
                const shouldTrigger = nodes.every(node => !!node && !event.composedPath().includes(node))
                shouldTrigger && !shouldIgnore && handler()
            } else if (ref.current && target && !ref.current.contains(target)) {
                handler()
            }
        }

        DEFAULT_EVENTS.forEach(fn => document.addEventListener(fn, listener))
        return () => DEFAULT_EVENTS.forEach(fn => document.removeEventListener(fn, listener))
    }, [ref, handler, nodes])

    return ref
}
```

单节点分支用 `contains`，只能覆盖 Trigger 与 Panel 在同一个 DOM 子树里的情况。多节点分支用 `every` 加 `composedPath`，语义是「点击目标不在任何一个锚点的组合路径里」，这才能支持 Panel 被渲染到 portal、脱离 Trigger 子树的场景。

两个容易踩的点：

① `nodes.every(node => !!node && ...)` 里那个 `!!node` 不是冗余。任何一个锚点还没挂载（值为 null）时，整个判定返回 false，外部点击不会误关闭菜单。这对复合组件很重要，因为 Trigger 与 Panel 的 ref 是在不同提交阶段挂上的。

② 依赖数组里有 `nodes` 和 `handler`。如果每次渲染都传新的数组字面量与新的处理函数，这个 effect 会在每次渲染时解绑再重绑监听器。本次实测确实如此：8 步交互中，mousedown 与 touchstart 各被绑定与解绑 8 次，共 16 次 add 与 16 次 remove，一一对应，没有泄漏。

修法是把两者都稳定下来：

```tsx
const setOpen = useCallback((next: boolean) => { /* 唯一的修改入口，内含 disabled 拦截 */ }, [disabled, resolved, isControlled, onOpenChange])
const nodes = useMemo(() => [anchors.current.trigger, anchors.current.panel], [version])
useClickOutside(useCallback(() => setOpen(false), [setOpen]), nodes)
```

版本计数器在这里是必要的：ref 挂载不触发渲染，必须借一次状态更新让 `useMemo` 重新计算，否则数组里永远是 null。

## 双入口怎么合到一条路径上

受控与非受控不该写两套逻辑。全部状态变化走同一个 `setOpen`，由它先拦禁用态，再决定「改内部状态」还是「通知外部」：

```tsx
const setOpen = useCallback(
    (next: boolean) => {
        if (disabled) return
        if (next === resolved) return
        if (!isControlled) {
            next ? openInternal() : closeInternal()
        } else if (!onOpenChange) {
            console.warn('[acme] Menu received open but no onOpenChange, user interaction has no effect')
        }
        onOpenChange?.(next)
    },
    [disabled, resolved, isControlled, openInternal, closeInternal, onOpenChange]
)
```

核心逻辑的含义：

⓪ 禁用态直接返回。原生按钮的 `disabled` 拦不住 Escape 与外部点击，必须在唯一入口统一拦截，才能让禁用态在任何触发路径下都保持关闭。

① 目标值与当前值相同就直接返回。这一步避免无意义的通知，也让「重复点击打开态的 Trigger」不产生回调。

② 非受控时才调用 hook 内部的开关函数，受控时绝不改内部状态。这样外部传的 `open` 始终是唯一真值。

③ 受控但没传回调时给出警告。没有这条警告，点击会静默失效，使用者只能看到「菜单打不开」，无法定位到漏传回调。

Trigger、Panel、Item 三个子组件都只调用 `setOpen`，不知道自己处在哪种模式。这就是双入口的正确落点：**逻辑只在父组件分叉一次，子组件完全无感**。

```mermaid
graph TD
    T["Trigger 点击"] --> S["统一 setOpen next"]
    I["Item 选中"] --> S
    O["点击外部 或 Escape"] --> S
    S --> G{"open !== undefined ?"}
    G -->|"是，受控"| P["调用 onOpenChange，等待外部回传"]
    G -->|"否，非受控"| H["调用 useDisclosure 的 open / close"]
    P --> R["父组件更新 open，重新渲染"]
    H --> R
    R --> D["Context value 更新，三个子组件同步"]
    P -. "漏传 onOpenChange" .-> W["警告并保持关闭"]
```

## 8 步行为用例的双入口对拍

用同一棵组件树渲染两个入口：非受控版不传 `open`，受控版用一个宿主组件持有 `open` 并把 `onOpenChange` 接回去。然后按相同顺序执行 8 步，每步读取根节点的 `data-state`、Panel 的 `data-state` 与 `hidden`、Trigger 的 `aria-expanded`，并序列化整段 HTML 做逐字比较。

| 步骤 | 非受控 状态/面板/隐藏/展开 | 受控 状态/面板/隐藏/展开 | 一致 |
|---|---|---|---|
| 初始 | closed/closed/true/false | closed/closed/true/false | 是 |
| 点击 Trigger | open/open/false/true | open/open/false/true | 是 |
| 点击面板内部 | open/open/false/true | open/open/false/true | 是 |
| 点击外部 mousedown | closed/closed/true/false | closed/closed/true/false | 是 |
| 再次点击 Trigger | open/open/false/true | open/open/false/true | 是 |
| 按 Escape | closed/closed/true/false | closed/closed/true/false | 是 |
| 再次打开 | open/open/false/true | open/open/false/true | 是 |
| 点击 Item | closed/closed/true/false | closed/closed/true/false | 是 |

结论是 **8 步全部一致，整段 HTML 逐字相等**。回调序列也一样：

```
["onOpenChange:true","onOpenChange:false","onOpenChange:true","onOpenChange:false","onOpenChange:true","select:rename","onOpenChange:false"]
```

其他量化结果：

| 指标 | 非受控 | 受控 |
|---|---|---|
| Panel 渲染次数（含挂载与锚点更新） | 8 | 8 |
| mousedown 与 touchstart 绑定次数 | 8 组 | 8 组 |
| 对应解绑次数 | 8 组 | 8 组 |
| 禁用态点击后状态 | closed | closed |
| 打开态 HTML 字节数 | 380 | 380 |

渲染次数完全一致，说明双入口没有引入额外的更新路径。非受控多一次内部 state 更新，受控多一次父组件 state 更新，对子组件而言都是一次 Context value 变化。

禁用态单独验证：给 Trigger 加 `disabled` 后点击，两种入口都保持 closed；再触发一次外部点击，仍然 closed。这说明 `disabled` 必须在 `setOpen` 里也拦一道，光靠原生按钮的 disabled 属性不够，因为 Escape 与外部点击并不经过按钮。

漏传回调的对照结果：

```
受控但未接 onOpenChange：点击前=closed 点击后=closed
```

组件给出了警告，状态保持不变。这是受控入口的契约：**外部不更新，内部就不动**。有人把这当成 bug，其实正是受控的定义；需要的是一条能看见的警告，而不是自动切回非受控。

## API 速览

| API | 签名要点 | 说明 |
|---|---|---|
| `Menu` | `{ open?, defaultOpen?, disabled?, onOpenChange?, children }` | `open` 出现即受控；`defaultOpen` 只在非受控下生效 |
| `MenuTrigger` | `{ children }` | 从 Context 取状态与 `setOpen`，输出 aria 属性 |
| `MenuPanel` | `{ children }` | 从 Context 取状态，通过 ref 注册为外部点击锚点 |
| `MenuItem` | `{ children, onSelect? }` | 先调用 `onSelect` 再关闭 |
| `useDisclosure` | `(initialState?, callbacks?) => [opened, {open, close, toggle}]` | 内部开关状态；回调位于更新函数内 |
| `useClickOutside` | `(handler, nodes?) => ref` | 多节点分支用 composedPath 判断 |
| `setOpen` | `(next: boolean) => void` | 双入口共用的唯一修改入口 |

## Demo 简单示例

同一组子组件，两种用法互换：

```tsx
// 非受控：组件自己管开关
function Uncontrolled() {
    return (
        <Menu defaultOpen={false}>
            <MenuTrigger>Actions</MenuTrigger>
            <MenuPanel>
                <MenuItem onSelect={() => console.log('rename')}>Rename</MenuItem>
            </MenuPanel>
        </Menu>
    )
}

// 受控：外部持有状态，可以把状态同步到 URL 或服务端
function Controlled() {
    const [open, setOpen] = useState(false)

    return (
        <Menu open={open} onOpenChange={setOpen}>
            <MenuTrigger>Actions</MenuTrigger>
            <MenuPanel>
                <MenuItem onSelect={() => console.log('rename')}>Rename</MenuItem>
            </MenuPanel>
        </Menu>
    )
}
```

两种写法在本次 8 步用例里产出完全相同的 HTML。选择依据不是功能，是需求：需要把打开状态持久化、与其他组件联动、或从外部程序化关闭时选受控；纯局部交互选非受控，代码更短。

## 项目难点与解决方案

**难点一：hook 调用次数必须一致。** 受控模式下不需要内部状态，直觉会写成条件调用 `useDisclosure`，结果父组件从受控切到非受控时 hook 数量变化，React 直接报错。解决方案是无条件调用，只在读取时选择用哪一个值。

**难点二：初始值与受控值同时出现时谁赢。** 源码里 `defaultOpen` 与 `open` 可以同时传。正确规则是受控优先，`defaultOpen` 完全忽略。判断方式是把 `isControlled` 写成一个显式变量，所有分支都读它，而不是在每个地方写 `open !== undefined`。

**难点三：锚点挂载时序导致外部点击误触发。** `nodes.every(node => !!node && ...)` 保证了任一锚点未挂载时不触发关闭，但代价是依赖 `nodes` 数组会随版本变化重建。实测 8 步里监听器重绑 8 次，16 次 add 对 16 次 remove。解决方案是用 `useMemo` 稳定数组、`useCallback` 稳定 handler，把重绑次数降到只在锚点真正变化时发生。

**难点四：受控漏回调静默失效。** 点击 Trigger 后调了 `onOpenChange`，但外部没接，状态不变，用户看到的是「按钮没反应」。解决方案是在 `setOpen` 里检测 `isControlled && !onOpenChange` 并警告。这条警告要放在真正发生状态变更请求的位置，不能放在渲染期，否则每次渲染都提示，很快就被忽略。

## 面试考点精讲

### 题目1：复合组件为什么要用 Context 传协议，直接传 props 会有什么问题

【标准答案】

复合组件的价值在于让使用者自己组合结构，代价是状态必须跨过「使用者写的 JSX」这一层。props 传不过去，因为 Trigger 与 Panel 是使用者直接写在页面里的，Menu 无法给它们塞属性。Context 是唯一能在不侵入使用者代码的前提下传递状态的通道。

① 传协议而不是传状态。只传 `open` 会让每个子组件自己写切换逻辑，规则散落且无法统一拦截。传一个包含状态、`setOpen`、禁用态、锚点注册方法的协议对象，才能让「哪些操作会关闭菜单」这件事只有一个决定点。

② 协议对象要稳定。`value` 每次渲染新建会让所有子组件重渲染，复合组件里子组件数量往往不少。本次实测里 8 步交互 Panel 渲染 8 次，这是状态真变产生的次数；如果 value 不稳定，同一个过程会翻倍。做法是用 `useMemo` 包住协议，依赖只放真正会变的状态与回调。

③ 锚点注册也是协议的一部分。外部点击判定需要同时知道 Trigger 与 Panel 的位置，而这两个节点由使用者决定顺序与嵌套方式。把 `mountTrigger` 与 `mountPanel` 放进协议，让子组件在 ref 回调里注册自己，Menu 才能在不假设 DOM 结构的前提下做判定。

④ 协议要能表达禁用与只读。禁用态不能只靠原生按钮的 disabled，因为 Escape 和外部点击不经过按钮。协议里必须带 `disabled`，并在 `setOpen` 里统一拦截。

直接传 props 的替代方案也存在，就是 cloneElement 给 children 注入属性。它的缺点是需要遍历 React 元素树，遇到 Fragment、条件渲染、自定义包装组件都会失效，而且类型无法保证。所以工业级复合组件几乎都选 Context。

【场景延伸】

- Tabs 组件需要让 TabList 与 TabPanel 共享选中项，中间隔着使用者写的布局容器。只有 Context 能穿过这一层。
- 表单组件里 Field、Label、Input、Error 需要共享校验状态。若用 props 逐层传，使用者每加一层布局都要手动透传，很快没人愿意用。
- 一个菜单的 Panel 要渲染到 portal，脱离 Trigger 的 DOM 子树。此时 `contains` 判定失效，必须靠协议里注册的多个锚点加 composedPath。

【追问】

- 问：Context value 里的函数怎么保持稳定？答：用 useCallback 包住，依赖只放真正变化的状态。本实现里 `setOpen` 依赖 resolved 与 isControlled，状态变化时它本来就该变，这不算浪费；每次渲染都因为新建箭头函数而变才是问题。
- 问：多个子组件同时注册 ref，会不会导致渲染风暴？答：会，如果 ref 回调每次渲染都是新函数，React 会先调用旧 ref 的 null 再调用新 ref 的元素，触发两次状态更新。解法是用 useCallback 固定 ref 回调，或者在回调里加引用相等判断。
- 问：复合组件里的 Context 需要拆成多个吗？答：状态更新频繁而静态配置很少变时值得拆。本例只有一个协议对象且更新频率低，单 Context 够用；若菜单里还有高频的键盘导航位置状态，应拆成独立的导航 Context。

【易错】

第一个错是只传状态不传操作，导致关闭逻辑散落在三个子组件里。第二个错是 value 每次渲染新建，把状态真变 8 次放大成 16 次或更多。第三个错是假设 Trigger 与 Panel 在同一 DOM 子树里，用 contains 做外部点击判定，portal 场景直接失效。第四个错是禁用态只靠原生 disabled，键盘与外部点击绕过了它。

### 题目2：受控与非受控双入口怎么实现才不会出现半受控状态

【标准答案】

半受控的根源是「控制权在运行时摇摆」。要避免它，必须把判定、修改、兜底三件事收在一个位置。

① 判定用属性存在性，不用值真假。`const isControlled = open !== undefined` 是唯一正确写法。传 `false` 表示受控且关闭，传 `undefined` 才表示非受控。用 `Boolean(open)` 或三元表达式都会让 `false` 滑回内部状态。

② 修改走同一个入口。Trigger 点击、Item 选中、Escape、外部点击，四条路径都调用同一个 `setOpen(next)`。这个函数里只做一次分叉：受控时调 `onOpenChange`，非受控时调内部 hook。子组件完全不知道自己处于哪种模式。

③ 默认值只在非受控下生效。`defaultOpen` 是内部状态的初始值，受控时必须忽略。把这条写进 `setOpen` 的判定里，而不是让 `useDisclosure(defaultOpen)` 自己处理，因为 hook 不知道外面有没有受控。

④ 受控漏回调要有显式反馈。没有 `onOpenChange` 时点击不会有任何效果，这是受控语义的正确表现，但对使用者是黑盒。加一条运行时警告，说明「传了 open 就必须传 onOpenChange」，能把排查时间从小时级降到分钟级。

⑤ 两个 hook 无条件调用。React 要求每次渲染的 hook 数量一致，因此受控模式下也要调用 `useDisclosure`，只是不读它的返回值。条件调用会在两种模式切换时直接报错。

验证方式是对拍：同一套行为用例分别跑两种入口，逐字比较 DOM 与回调序列。本次实测 8 步全部一致，渲染次数比 1.00，这说明双入口没有引入额外的更新路径。若对拍发现某一步不一致，先查 `isControlled` 的判定，再查是否有某条路径绕过了 `setOpen`。

【场景延伸】

- 一个 DatePicker 同时支持受控与非受控，用户反馈「清空按钮有时不生效」。原因是清空路径直接调了内部 state，绕过了统一入口，受控时外部不知道这件事。
- 表单字段在 `value={undefined}` 与 `value={null}` 之间摇摆，导致组件在受控与非受控之间反复切换。修法是在类型层禁止 null，并在运行时对 null 给出警告。
- 组件最初只支持非受控，后来加受控入口时用 `open || internalOpen` 判断，结果受控传 false 时永远显示内部状态。这是半受控最经典的形态。

【追问】

- 问：`defaultOpen` 在组件生命周期内变了会怎样？答：不会怎样，useState 的初始值只在首次渲染生效。这是刻意的，否则外部每次渲染传新的 defaultOpen 会让内部状态被打回初始值。需要重置时应该给组件加 key。
- 问：受控模式下还要不要调用内部 hook 的 open 和 close？答：不要。内部状态在受控模式下没有任何消费者，改它只会产生一次无用的重渲染。但仍要调用 hook 本身，以满足 hook 数量一致规则。
- 问：怎么让外部程序化关闭菜单？答：受控模式下直接把 open 设为 false 即可；非受控模式下需要通过 ref 暴露 close 方法，用 useImperativeHandle 实现。这是受控的一个实际优势。

【易错】

第一个错是用值真假判断受控，`false` 被当成非受控。第二个错是某条关闭路径绕过统一入口直接改内部状态。第三个错是条件调用 hook。第四个错是漏传回调时没有任何提示，使用者只能靠猜。

### 题目3：点击外部关闭的监听器为什么重绑频繁，怎么量化和修复

【标准答案】

这类 hook 通常把 `handler` 与 `nodes` 放进 effect 依赖数组，两者又都是每次渲染新建的引用，于是每次渲染都走一遍「移除旧监听器、添加新监听器」。

① 量化方法。在挂载前替换 `document.addEventListener` 与 `removeEventListener`，统计调用次数与事件类型。本次实测在 8 步交互里，两个事件各绑定 8 次、解绑 8 次，合计 16 对，数量与渲染次数一致。补充一个细节：统计里还会出现一次 `selectionchange`，那是 DOM 兼容层的内部行为，不属于组件代码，做数据时要按事件名过滤。

② 为什么必须重绑。监听器闭包捕获了 `handler`，如果 handler 引用变了却不重绑，回调里读到的是旧状态，就会出现「点外部关不掉」这类闭包陷阱。所以重绑是正确性要求，不是纯浪费。

③ 怎么减少重绑。两条都做：handler 用 `useCallback` 包住，依赖只放 `setOpen`；nodes 用 `useMemo` 缓存，依赖放一个显式的 version 计数器。版本计数器是必需的，因为 ref 挂载不会触发渲染，不制造一次更新，memo 里的数组永远是空值。

④ 多节点判定为什么用 composedPath 而不是 contains。Panel 可能被渲染到 portal，此时 Trigger 与 Panel 不在同一个子树，任何一个 contains 都覆盖不全。`every(node => !composedPath().includes(node))` 的语义是「点击路径不经过任何一个锚点」，才是复合组件需要的判定。

⑤ 空节点要当真。`nodes.every(node => !!node && ...)` 里对 null 的判断让「锚点尚未挂载」时不做任何关闭动作。去掉它，挂载过程中一次误判就会让菜单刚打开就关闭。

修复后用同样的方法再测一次，期望绑定次数从「等于渲染次数」降到「等于锚点变化次数」。本例锚点只在首次挂载时变化，理论上从 16 次降到 2 次。

【场景延伸】

- 弹窗组件同时监听 mousedown、touchstart、keydown 三个事件，每次输入都重绑，快速输入时出现掉帧。把 handler 稳定后绑定次数降到挂载一次。
- 下拉框的 Panel 用 portal 渲染到 body，外部点击判定必须在两个锚点上都做 composedPath 检查，否则点 Trigger 会被当成外部点击，出现「一点就关、关了又开」的抖动。
- 组件带 `data-ignore-outside-clicks` 属性，用于标记那些视觉上在组件外、逻辑上属于组件的元素（如工具栏弹出层）。判定里要先检查这个属性再决定是否触发。

【追问】

- 问：用 document 级监听和 React 合成事件有什么差别？答：document 级监听不受 React 事件系统的根容器约束，portal 里的节点也能正确捕获；React 合成事件依赖根容器，跨 portal 时需要特别处理。外部点击通常用原生 document 监听。
- 问：能不能只在 mousedown 时检查一次，不监听 touchstart？答：移动端可能没有 mousedown，或延迟很久才触发，不监听 touchstart 会导致点击外部时菜单不关闭。两个都要监听。
- 问：监听器数量多会不会影响性能？答：少量的 addEventListener 成本很低，本例 16 次重绑的总耗时远小于一次渲染。真正的问题是闭包陷阱导致的错误行为，以及大量组件实例同时重绑时的累积成本。所以优先级是正确性大于性能。

【易错】

第一个错是只看有没有泄漏，把 16 次 add 对 16 次 remove 当成没问题，忽略了每次重绑带来的闭包更新成本。第二个错是统计时把兼容层自己的 `selectionchange` 算进组件数据。第三个错是只有单节点 contains 判定，portal 场景失效。第四个错是为了减少重绑直接把 handler 引用固定死，结果读到旧状态。

## 参考文档

- React 官方文档关于 Context 用于深层传递数据的说明：https://react.dev/learn/passing-data-deeply-with-context
- React 官方 useCallback 参考与依赖数组语义：https://react.dev/reference/react/useCallback
- React 官方 useRef 参考：https://react.dev/reference/react/useRef
- React 官方 useImperativeHandle 参考：https://react.dev/reference/react/useImperativeHandle
- MDN 关于 Event.composedPath 的说明：https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath
- MDN 关于 addEventListener 与事件冒泡：https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener
- WAI-ARIA 菜单模式的键盘交互约定：https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/

## 总结

复合组件的难点不在渲染，在协议设计。Context 里要放状态、唯一修改入口、禁用态和锚点注册方法，让三个子组件都不必知道彼此的位置。双入口的实现只需在 `setOpen` 里分叉一次：受控调 `onOpenChange`，非受控调内部 hook，其余四条触发路径共用这一处。

对拍结果是干净的：8 步行为用例，两种用法的 DOM 逐字相同，回调序列相同，渲染次数比 1.00，禁用态表现相同。差异只在契约：受控漏传 `onOpenChange` 时点击静默失效，必须补一条运行时警告。

值得带走三条：判定受控用 `open !== undefined` 而不是值真假；hook 无条件调用，受控时只是不读结果；外部点击判定用多锚点加 composedPath，并让 handler 与 nodes 的引用稳定下来。
