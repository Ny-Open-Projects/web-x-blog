# 深入前端: React18-useLayoutEffect的SSR警告与同构降级

## 纲要

本文只讲同构 Hook 的环境分支与服务端警告为什么消失，不展开 layout 阶段与 passive 阶段的时序（另篇详述）。

- 源码：一条三元赋值把判断放在模块求值期，而不是组件渲染期
- 警告从哪来：服务端渲染不执行副作用，layout effect 无法被编码进输出
- 沙箱：七组渲染用例，捕获 console.error 与输出 HTML
- 实测矩阵：直接用 layout 与同构封装的警告次数、分支取值、HTML 对照
- 分支锁定：模块加载后再补 document 为什么来不及
- 降级语义：服务端拿到 passive 分支后，哪些事会延后，哪些事不会发生
- 选型判据与发布注意点
- API 速览 / Demo 简单示例 / 项目难点与解决方案 / 面试考点精讲 / 参考文档 / 总结

## 一、源码里的判断发生在哪一刻

常见的组件库会把这段判断写成只有一条三元赋值的小文件：

```ts
import { useEffect, useLayoutEffect } from 'react'

// 服务端渲染直接使用 layout effect 会产生警告
export const useIsomorphicEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect
```

另一个文件把它包了一层业务语义：

```ts
import { useIsomorphicEffect } from '../use-isomorphic-effect/use-isomorphic-effect'

export function useDocumentTitle(title: string) {
  useIsomorphicEffect(() => {
    if (typeof title === 'string' && title.trim().length > 0) {
      document.title = title.trim()
    }
  }, [title])
}
```

注意第一条语句的位置。它在模块顶层执行，等号右边是一个三元表达式，结果被绑定到常量。模块一旦被求值，`useIsomorphicEffect` 就固定指向两个 Hook 中的一个，后续每次组件渲染只是调用这个已经选定的函数。这一点与很多人的直觉不同：不是每次渲染时再看一遍有没有 `document`，而是在模块被加载的那一次看。

这一区别解释了后面几组实测里最反直觉的结果。服务端进程没有 `document`，模块加载时选中 `useEffect`；浏览器进程有 `document`，模块加载时选中 `useLayoutEffect`。同一个包名、同一行调用，在两个环境里跑的其实是两个不同的 Hook。

`useDocumentTitle` 的回调里访问 `document.title`，但服务端分支永远不会执行它，所以不必写额外的空值保护。这里的保护来自分支选择，而不是回调内部的判断。回调内部的 `typeof title === 'string'` 与 `trim` 只负责过滤空标题，是另一层职责。

## 二、服务端为什么只对 layout effect 报警

服务端渲染做的事情是把组件树转成字符串。这个过程会执行组件函数体，会计算 props 与状态初值，但不会跑任何副作用。原因是副作用描述的是提交之后的动作，而服务端没有 DOM，也没有提交阶段。

`useEffect` 在服务端被安静地忽略，React 不认为这是问题。`useLayoutEffect` 不同，它的设计目的就是在浏览器绘制之前同步读取或修改 DOM，服务端既不能执行它，也无法把它的结果编码进 HTML。React 因此给出一条警告，提醒开发者首屏的初始 UI 与期望 UI 之间可能出现不一致。

本次实测捕获到的开头是：

```text
Warning: useLayoutEffect does nothing on the server, because its effect
cannot be encoded into the server renderer's output format. This will lead
to a mismatch between the initial, non-hydrated UI and the intended UI.
```

警告的重点不是报错，而是提示语义缺口。标题、滚动位置、元素尺寸这类副作用在服务端没有等价物，客户端接管之后才会补上。如果这些值参与了服务端生成的标记结构，水合时就会出现不一致；如果只是设置 `document.title`，它不参与 HTML 结构，缺口是安全的。

## 三、沙箱与实测口径

源码只有一条三元赋值，验证的工作量都在环境切换上。沙箱里放了三个小模块：

| 模块 | 内容 | 目的 |
|---|---|---|
| direct | 组件里直接调用 `useLayoutEffect` | 复现警告 |
| iso | 模块顶层按 `document` 选 Hook | 复刻第一节的同构实现 |
| title | 同构 Hook 加标题写入逻辑 | 复刻第一节的业务 Hook |

七组用例都调用 `renderToString`，捕获 `console.error`，记录返回的 HTML 与警告条数。为了让 `document` 的出现时机可控，每组用例跑在独立的 Node 子进程里：一组什么也不设置，一组在加载模块前挂上 `globalThis.document = {}`，还有一组在模块加载完成后才挂上。这样能把加载期判断和运行期判断彻底分开。

环境：容器内 Node v20.20.2，React 18.2.0，react-dom 18.2.0，源码只读复制后改用 `sh` 进入容器，所有脚本落在容器本地盘执行。

| 用例 | document 时机 | 组件分支 | 警告条数 | 输出 HTML |
|---|---|---|---:|---|
| direct 一次 | 不存在 | layout | 1 | `<span>direct</span>` |
| iso 一次 | 不存在 | passive | 0 | `<span>iso</span>` |
| title 一次 | 不存在 | passive | 0 | `<span>title</span>` |
| direct 两次 | 不存在 | layout | 2 | `<span>direct</span>` |
| iso 有 document | 加载前存在 | layout | 1 | `<span>iso</span>` |
| title 有 document | 加载前存在 | layout | 1 | `<span>title</span>` |
| iso 后补 document | 加载后存在 | passive | 0 | `<span>iso</span>` |

## 四、四个必须分开看的结论

第一，直接用 layout effect 的服务端渲染确实会报警，一次渲染一条。连续渲染两次同一个组件得到两条警告，说明在这个口径下 React 没有按组件类型去重，而是每次渲染都会提示。日志治理时不能假设警告只出现一次。

第二，同构封装在无 document 的环境里选中 passive 分支，警告为零。输出 HTML 与直接写法完全一致，都是纯文本节点。这说明分支切换只改变副作用的调度方式，不改变服务端产出的标记。

第三，在模块加载前挂上空的 document，同构封装会选中 layout 分支并产生警告。这件事在真实项目里对应的场景是：服务端构建把DOM兼容层挂到了全局，或者某些测试框架在导入模块前注入了 document。此时代码看起来是同构的，实际已经退化成纯客户端 Hook。判断依据只能是模块加载那一刻的全局环境。

第四，模块加载完成后再挂 document 没有任何效果，分支仍然是 passive，警告仍然为零。这一组是加载期判断最直接的证据：变量已经绑定，后续全局对象的变化不会再改变它。

```mermaid
sequenceDiagram
    participant N as Node 进程启动
    participant M as 模块求值
    participant B as useIsomorphicEffect 常量
    participant R as renderToString
    N->>M: 加载 hooks 模块
    M->>M: 读取 typeof document
    alt 加载前有 document
        M->>B: 绑定 useLayoutEffect
        R->>B: 调用 layout 分支
        B-->>R: 服务端警告一条
    else 加载前无 document
        M->>B: 绑定 useEffect
        R->>B: 调用 passive 分支
        B-->>R: 无警告
    end
    N->>M: 加载完成后再挂 document
    M-->>B: 不再重新求值
```

## 五、降级到底降掉了什么

选到 passive 分支并不等于副作用消失，只是它的执行时机被推到服务端渲染之外。服务端侧的结论是彻底不执行，因为 `renderToString` 不刷 passive 队列。换句话说，服务端那一遍里，标题不会被设置，尺寸不会被读取，滚动位置不会被恢复。

客户端侧要分两种环境看。浏览器加载同一个模块时 `document` 存在，拿到的是 layout 分支，所以水合之后那些副作用仍在绘制前同步执行。也就是说，同一份代码的服务端与客户端跑的不是同一个 Hook，但各自的语义都成立：服务端不做事也不报警，客户端保持同步时序。

真正需要警惕的是在服务端也挂了 document 的兼容层。这时两端都拿到 layout 分支，服务端会报警，而且兼容层里的 document 往往不是真实 DOM，回调可能读到空值。判断方法不是看构建配置，而是在服务端入口打印一次 `typeof document`，并确保敏感模块在被导入之前环境已经确定。

还有一种常见误用是把这段同构封装当成通用逃生舱。它解决的是警告与环境分支，不解决首屏内容缺失。如果某个值必须出现在首屏 HTML 里，就应该在服务端计算并作为 props 或状态初值传进去，而不是指望任何 effect 补上。

| 场景 | 推荐写法 | 理由 |
|---|---|---|
| 设置标题、埋点、订阅外部事件 | 同构封装或直接用 passive | 不参与首屏结构，延后执行没有副作用 |
| 读取元素尺寸后决定布局 | 服务端提供初值，客户端再校正 | 避免首屏结构缺失与水合不一致 |
| 构建期就确定只跑客户端的模块 | 动态导入，避免在服务端加载该模块 | 从源头避开环境判断 |
| 测试框架会注入 document | 在导入前固定全局环境 | 分支在模块加载期锁定，事后修改无效 |

## API 速览

| 名称 | 形态 | 作用与边界 |
|---|---|---|
| `useLayoutEffect` | React Hook | 提交阶段同步执行，服务端渲染不执行且给警告 |
| `useEffect` | React Hook | 绘制后异步执行，服务端渲染不执行也不报警 |
| `useIsomorphicEffect` | 导出的常量 | 模块加载期二选一，不是函数包装器 |
| `useDocumentTitle` | 自定义 Hook | 用同构分支写标题，空标题被过滤 |
| `typeof document` | 环境探针 | 在模块顶层求值，反映加载那一刻的全局环境 |
| `renderToString` | react-dom/server API | 产出 HTML 字符串，不执行任何副作用 |
| `globalThis.document` | 全局对象属性 | 测试里可人为注入，会影响模块加载期判断 |

## Demo 简单示例

最小复刻需要两个运行文件和一个入口脚本。第一节的 `isomorphic.ts` 是库里的源码形态，这里把它以 CommonJS 模块格式落成 `isomorphic.cjs`，入口脚本才能直接用 `require` 加载：

```js
// isomorphic.cjs（第一节 isomorphic.ts 的 CommonJS 版本）
const { useEffect, useLayoutEffect } = require('react')

module.exports = {
  useIsomorphicEffect: typeof document !== 'undefined' ? useLayoutEffect : useEffect
}
```

```tsx
// use-title.tsx
import { useIsomorphicEffect } from './isomorphic'

export function useTitle(title: string) {
  useIsomorphicEffect(() => {
    if (title.trim().length > 0) document.title = title.trim()
  }, [title])
}
```

`use-title.tsx` 是给打包器消费的源码形态，不参与下面这个入口脚本的执行。

```js
// server-check.cjs
const React = require('react')
const server = require('react-dom/server')
const { useIsomorphicEffect } = require('./isomorphic.cjs')

const App = () => {
  useIsomorphicEffect(() => {}, [])
  return React.createElement('span', null, 'ok')
}
console.log(server.renderToString(React.createElement(App)))
```

在纯 Node 环境运行这段脚本，标准输出是 `<span>ok</span>`，标准错误为空。把 `globalThis.document = {}` 放在 `require` 之前，标准输出不变，标准错误多出一条 layout effect 警告。把同一句放在 `require` 之后，警告不会回来。

## 项目难点与解决方案

难点一，判断时机隐蔽。一条三元表达式看起来无状态，实际把环境差异固化在模块加载期。解决办法是把分支选择当成构建契约，写进代码注释，并在服务端入口断言 `typeof document`，避免兼容层意外注入。

难点二，警告去重不可靠。实测两次渲染得到两条警告，说明不能靠日志数量判断问题范围。解决办法是在测试里直接断言 `console.error` 的调用次数为零，把警告当作失败，而不是等上线后在日志平台里数条数。

难点三，同构封装被当成万能胶。它只解决调度环境，不解决首屏数据。解决办法是给团队划一条线：凡是影响首屏标记的副作用，一律走服务端初值加客户端校正；只有纯外部状态才交给同构 Hook。

难点四，测试环境与生产环境分叉。某些测试框架在模块加载前注入 document，导致测试走 layout 分支而服务端走 passive 分支。解决办法是给这两类测试分别建入口，导入被测模块之前先固定全局环境，并把分支取值写进断言。

## 面试考点精讲

### 题目1：服务端渲染为什么会对 useLayoutEffect 报警，而 useEffect 不会？

【标准答案】

① 两者的调度阶段不同。`useLayoutEffect` 的语义是提交阶段同步执行，通常用来读取 DOM 尺寸或在绘制前修正位置；`useEffect` 的语义是提交完成后异步执行。服务端渲染只生成字符串，没有提交阶段，也没有 DOM，所以任何副作用都不会跑。② React 对两者的处理不同。passive effect 在服务端被安静忽略，layout effect 则给出警告，因为它承诺的同步时序在服务端没有等价实现，首屏标记可能与客户端接管后的期望状态不一致。实测里直接用 `useLayoutEffect` 的组件在 `renderToString` 时产生一条警告，输出 HTML 是 `<span>direct</span>`；换成同构封装后警告为零，HTML 完全一致。③ 警告是语义提示而非运行时错误。它不阻断渲染，也不影响字符串内容，但说明这块逻辑在首屏缺席。如果逻辑参与标记结构，水合时会暴露不一致；如果只是设置标题这类外部状态，缺席是可接受的，客户端接管后补上即可。

【场景延伸】

- 如果服务端渲染的组件只在条件分支里调用 layout effect，警告仍会在该分支命中时出现，测试要覆盖分支命中的用例。
- 如果启用了流式渲染，警告文本可能夹杂在分块输出里，断言方式应改为捕获 console.error 而不是搜索最终 HTML。

【追问】

- 问：为什么 React 不在服务端直接执行 layout effect 的结果并写进 HTML？答：布局效果依赖真实 DOM 的几何信息，服务端没有布局引擎，无法得到等价结果，强行写进 HTML 只会制造不可复现的标记。
- 问：连续渲染两次同一个组件，警告会出现几次？答：实测两次渲染得到两条警告，说明按渲染次数提示而不是按组件类型去重，测试里应按调用次数断言。

【易错】

常见错误是把警告理解成服务端不支持 Hooks，实际上 React 18 的 Hooks 在服务端渲染里照常计算状态，只是副作用不执行。另一个错误是看到 HTML 一致就认为行为一致，标记一致与作用时机一致是两回事。

### 题目2：useIsomorphicEffect 为什么用三元赋值，而不是包一层函数再判断？

【标准答案】

① 因为环境判断需要锁定在模块加载期。源码写的是 `typeof document !== 'undefined' ? useLayoutEffect : useEffect`，等号右边在模块求值时就算出结果，之后每次组件调用的都是已经选定的那个 Hook。包一层函数也可以工作，但每次渲染都要重复判断，且判断结果可能随测试环境注入发生变化，行为更不稳定。② 实测证明了锁定效果。无 document 时模块绑定 passive 分支，渲染无警告；加载前挂 document 时绑定 layout 分支，渲染出现警告；加载完成后才挂 document，绑定仍是 passive，警告不回来。第三种情形最关键，它说明运行期改变全局对象不会回溯修改已经绑定的常量。③ 这种写法还保持了 Hook 调用顺序稳定。同一组件每次渲染调用的都是同一个 Hook 函数，不会出现在某种环境下多一次或少一次 Hook 调用的情况，符合 Hooks 顺序约束。若把判断放进组件内部并在两个分支里分别调用不同 Hook，虽然 Hooks 总数可能相同，但语义更容易被后续改动破坏。

【场景延伸】

- 如果库需要同时支持 React 17 与 18，环境分支之外还要考虑服务端渲染 API 的差异，这部分应放在渲染入口而不是同构 Hook 里。
- 如果在测试里 mock 了 document，必须在导入被测模块之前完成，否则分支已经锁定，mock 不生效。

【追问】

- 问：既然 module 加载期就锁定，服务端热更新时注入 document 会不会改变分支？答：热更新重新求值模块时会重新判断，普通运行期的全局变化不会；这一点与实测里的后补 document 情形一致。
- 问：为什么不直接写成 `const useIso = typeof window !== 'undefined' ? ...`？答：判断对象应与实际要访问的 API 对齐，业务回调访问的是 `document.title`，用 `document` 判断更直接。

【易错】

一个错误是把同构 Hook 当成每次渲染动态切换的适配器，据此设计依赖全局状态的分支逻辑。另一个错误是在回调里再判断一次 document，把两层职责混在一起，最后既难测也难解释。

### 题目3：组件库要发布一个会操作标题的 Hook，怎样保证服务端不报警且客户端仍保持同步时序？

【标准答案】

① 把环境分支放在库内部，暴露一个稳定的 Hook 名。常见实现是导出模块级常量 `useIsomorphicEffect`，再由 `useDocumentTitle` 调用它，回调里过滤空白标题后写入 `document.title`。消费者不知道分支存在，也不该知道。② 验证要覆盖两端。服务端侧用 `renderToString` 渲染调用该 Hook 的组件，断言 `console.error` 调用次数为零，断言 HTML 中不包含依赖副作用生成的内容；客户端侧确认模块在有 document 的环境加载时绑定的是 layout 分支，写标题发生在绘制前。本文沙箱的七组用例就是这套验证的最小版本，其中加载前注入 document 的用例专门用来模拟兼容层误注入。③ 明确文档边界。标题不参与首屏标记，所以服务端缺席可以接受；要写进首屏的布局信息必须另走服务端初值。发布说明里还要提醒消费者，如果他们在服务端注入了 document 兼容层，警告会回来，这不是库的问题，而是环境判断被改变了。

【场景延伸】

- 如果标题依赖异步数据，应该在数据到达后更新 Hook 入参，由依赖数组触发重写，而不是在回调里自行订阅数据。
- 如果同一页面有多个组件争抢标题，应把标题收敛到路由层统一管理，避免最后一个 effect 覆盖前面的写入。

【追问】

- 问：消费者在服务端也注入了 document，库该怎么防御？答：库可以额外判断 document 是否具备真实 DOM 能力，例如检查 `document.createElement`，但这类探测会引入新的假阳性，最稳的仍是约束服务端入口不注入兼容层并在测试中固定环境。
- 问：只用 `useEffect` 不就没有警告了吗，为什么还要同构封装？答：确实没有警告，但客户端会失去绘制前同步写入的时序，标题会在首帧之后才更新；同构封装的价值是两端各取合适时序，而不是单纯消警告。

【易错】

最常见错误是为消除警告把所有 layout effect 换成 passive effect，结果牺牲了客户端时序。另一个错误是只在本地 Node 跑一遍没有警告就发布，忽略测试框架或兼容层在模块加载前注入 document 的情况。

## 参考文档

- https://react.dev/reference/react/useLayoutEffect
- https://react.dev/reference/react/useEffect
- https://react.dev/reference/react-dom/server/renderToString
- https://legacy.reactjs.org/docs/hooks-reference.html#uselayouteffect
- https://react.dev/reference/react/useLayoutEffect#im-getting-an-error-uselayouteffect-does-nothing-on-the-server
- https://react.dev/reference/react-dom/client/hydrateRoot

## 总结

同构降级的核心不是把两个 Hook 换个名字，而是把环境判断放在模块加载期。源码里那条三元赋值一旦求值，`useIsomorphicEffect` 就固定了身份：纯 Node 环境选 passive，警告为零；加载前存在 document 的环境选 layout，警告出现；加载后才补 document 不会改变结果。七组实测把这三种情形的输出 HTML、警告条数与分支取值逐项对齐，也说明警告次数按渲染次数计算，不会自动去重。

由此得到的工程规则很直接：服务端不要注入假的 document，测试要在导入模块前固定环境，标题这类外部状态交给同构 Hook，首屏结构所需的值走服务端初值。消警告只是表层目标，真正要守住的是两端各自合理的时序。
