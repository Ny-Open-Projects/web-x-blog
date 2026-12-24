# 深入前端: React18-React 事件系统与根容器委托

> 在 JSX 上写 `onClick` 时，绑定的并不是 DOM 节点的原生监听器。React 只在根容器上注册一次监听，把整棵子树的事件都收上来，再按 Fiber 树重新派发。理解这条链路，才能解释为什么 Portal 里的事件会冒泡到 React 父组件、为什么 `e.target` 和 `e.currentTarget` 经常被搞混、为什么 React 17 要把委托目标从 `document` 换成根容器。

## 纲要

- 合成事件解决的三件事
  - 浏览器差异归一
  - 监听器数量收敛
  - 与调度优先级对齐
- 委托目标为什么是根容器
  - React 16 委托在 `document`
  - React 17 改到 `createRoot` 的容器
  - 多版本共存与嵌套根
- 一次点击的完整链路
  - 根容器上的捕获与冒泡注册
  - 从 DOM 节点找到 Fiber
  - 捕获链与冒泡链的收集与执行
- 事件对象的真实面貌
  - `nativeEvent`、`target`、`currentTarget`
  - 事件池的移除
  - 类型标注与常见事件
- 与原生监听的混用边界
  - `document` 监听与根容器监听的顺序
  - `stopPropagation` 的双重效果
  - Portal 与 React 树的冒泡
- 事件优先级与更新节奏
  - 离散、连续与默认优先级
  - 同步输入里的挂起警告
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 合成事件解决的三件事

早期直接写 `addEventListener` 的时代，跨浏览器差异是实打实的成本：事件名不同、`event.target` 与 `event.srcElement` 不同、阻止默认行为有的用 `returnValue` 有的用 `preventDefault`。React 的合成事件第一层价值就是把这层差异抹平，对外只暴露一套驼峰命名的属性与统一的事件对象。

第二层价值是监听器数量。一个三千行的表格，如果每行都绑一个原生 `click`，浏览器要维护三千个监听器；React 只在根容器上绑一个，点击时通过 `event.target` 反查 Fiber，再沿着树找到所有写了 `onClick` 的节点。监听器从「节点数量级」降到「事件类型数量级」。

第三层价值是与调度对齐。原生事件触发后，React 需要知道这次更新该用哪个优先级。点击、按键这类离散事件必须同步响应，不能被打断；滚动、鼠标移动这类连续事件可以合并；而 `ReactDOM.flushSync` 之类的同步语义也要跟事件类型配合。合成事件在派发前就给事件打了优先级标记，后续 `setState` 产生的更新才能被分到正确的 lane 上。

| 维度 | 原生监听 | React 合成事件 |
|---|---|---|
| 命名 | 全小写 `onclick` | 驼峰 `onClick` |
| 绑定位置 | 具体 DOM 节点 | 根容器统一委托 |
| 回调参数 | 原生 `Event` | `SyntheticEvent` |
| 阻止冒泡 | `stopPropagation` | `stopPropagation`，同时置位内部标记 |
| 阻止默认 | `preventDefault` | `preventDefault`，内部调用原生方法 |
| 异步访问 | 事件对象长期有效 | 对象不再池化，可异步读字段 |
| 优先级 | 无 | 按事件类型映射到 lane |

实践中最容易忽略的细节是：JSX 里写的是驼峰，且拿到的不是浏览器事件，而是 React 事件系统提供的合成事件。这不是命名风格问题，而是两套完全不同的派发机制。

## 委托目标为什么是根容器

React 16 把几乎所有事件都委托到 `document` 上。这个选择在当时很省事，全局只有一个委托点，任何节点的事件都能收到。但它带来三个问题。

第一个是多版本共存。页面上同时存在两个 React 版本时，两个版本都想在 `document` 上抢同一个事件，`stopPropagation` 互相干扰，行为不可预测。微前端场景下这个问题尤其明显，主应用和子应用各自打包一份 React，事件系统直接打架。

第二个是渐进升级。一个页面里部分子树用旧版本渲染、部分用新版本，如果委托点都在 `document`，旧版本收到事件后可能错误地派发给新版本的树。

第三个是与原生事件的顺序不确定。业务代码有时会在 `document` 上直接 `addEventListener` 做全局埋点，此时它和 React 的委托监听器谁先执行，取决于注册顺序，而这种顺序在代码演进中极易被破坏。

React 17 的改动是把委托点上移到每棵树的根容器，也就是 `createRoot(container)` 传进去的那个 DOM 节点。改动之后：

- 每棵树有独立的委托点，多版本互不干扰，因为各自的根容器不同。
- 嵌套根可以共存，内层根的事件不会莫名其妙冒到外层根的委托监听器上。
- 根容器之外的原生监听器不会再被 React 的委托「抢先」，顺序变得可推理。

```tsx
const container = document.getElementById('root')!;
const root = ReactDOM.createRoot(container);
root.render(<App />);
// 所有合成事件的委托监听器都注册在 container 上，
// 不再注册到 document
```

这个改动有一个必须知道的副作用：如果你把 React 组件的 DOM 通过 `createPortal` 渲染到根容器之外，事件依然能被合成事件系统捕获，因为 Portal 的事件是沿 React 树派发的，不依赖 DOM 位置。但如果你手动把某个节点的 DOM 挪到根容器外（例如 `appendChild` 到 `body`），它上面写的 `onClick` 就不会触发，因为它已经不在委托范围内。

## 一次点击的完整链路

合成事件的派发可以拆成四步：注册、捕获、收集、执行。

第一步注册发生在首次渲染时。React 会扫描所有可能需要的事件类型，在根容器上同时注册捕获阶段与冒泡阶段的监听器。注意这里是「所有可能用到的类型」，不是「当前用到的类型」，因为 React 无法预知后续渲染会不会用到某个事件。注册的入口是 `listenToAllSupportedEvents`，它把 `click`、`keydown`、`input`、`scroll` 等几十种原生事件一次性挂到容器上。

第二步捕获发生在用户点击时。浏览器按标准流程走捕获与冒泡，根容器上的监听器被触发，React 拿到原生事件对象，从中取出 `target`。

第三步是从 `target` 找到对应的 Fiber。DOM 节点上挂了一个内部属性，指向它的 Fiber 实例，React 通过它定位到事件源所在的组件节点。

第四步是收集与执行。React 从目标 Fiber 出发，先向上走到根收集捕获阶段的监听器，再从上往下执行捕获；然后从目标向上收集冒泡阶段的监听器，再自下而上执行冒泡。这个顺序和浏览器原生的捕获冒泡一致，所以业务代码的直觉不会被打断。

```mermaid
sequenceDiagram
    participant U as 用户
    participant D as DOM 节点
    participant R as 根容器监听器
    participant F as Fiber 树
    participant H as onClick 回调
    U->>D: 点击按钮
    D->>R: 原生事件冒泡到根容器
    R->>F: 由 target 反查 Fiber
    F->>F: 向上收集捕获链，向下执行 onClickCapture
    F->>F: 向上收集冒泡链，自下而上执行 onClick
    F->>H: 依次调用，检查 isPropagationStopped
    H-->>U: 状态更新进入对应 lane
```

这条链路解释了一个常见现象：在同一个组件里同时写 `onClickCapture` 和 `onClick`，捕获一定先执行，即使它们写在同一个节点上。因为 React 把两个阶段拆成两次遍历，捕获阶段的那次遍历会先跑完。

还有一个细节值得说：`scroll` 不冒泡。原生 `scroll` 事件只在触发它的元素上派发，不会向上传播。React 对这类不冒泡的事件采用捕获阶段监听，这样根容器依然能收到，代价是它无法通过冒泡链判断「谁先谁后」，只能按捕获顺序执行。

## 事件对象的真实面貌

合成事件对象是对原生事件的一层包装，关键字段有四个。

`nativeEvent` 指向原生事件对象，需要访问浏览器特有属性时用它，例如 `nativeEvent.composedPath()`。

`target` 是真正触发事件的 DOM 节点，也就是用户点到的那个最深的元素。

`currentTarget` 是当前正在执行回调的那个节点，也就是写了这个 `onClick` 的组件对应的 DOM 节点。

`type` 是事件类型字符串，`timeStamp` 是触发时间。

`target` 与 `currentTarget` 的区别是最高频的错误来源。事件委托场景下，点在子元素上时父节点 `onClick` 收到的 `target` 就是那个子元素，用 `target` 判断「点的是不是父节点本身」恒为假；只有点在父节点自身的空白区或背景上时 `target === currentTarget`，判定才为真。所以这条判断几乎不可用，正确写法是直接比较 `currentTarget`，或者用 `currentTarget.contains(target)` 判断包含关系。

```tsx
function List({ items }: { items: string[] }) {
  return (
    <ul onClick={(e) => {
      // 错误：点到 li 时 target 是 li，不是 ul
      // if (e.target === e.currentTarget) return;
      const li = (e.target as HTMLElement).closest('li');
      if (li) console.log(li.dataset.id);
    }}>
      {items.map((id) => <li key={id} data-id={id}>{id}</li>)}
    </ul>
  );
}
```

事件池是另一个历史包袱。React 16 为了省对象分配，会在回调结束后把合成事件对象的字段清空并回收，所以异步里访问 `e.target` 会拿到 `null`，必须调 `e.persist()`。React 17 移除了事件池，合成事件对象在回调结束后依然可读，`persist` 保留为空实现只是为了兼容。这件事的意义是：现代 React 里可以放心在 `setTimeout` 里读 `e.target`，但要注意 `currentTarget` 在异步里仍然会变成 `null`，因为它指向的是「当前正在处理的那个节点」，事件处理结束后这个语义就不存在了。

TypeScript 下的事件类型经常让人卡住。规律很简单：看 JSX 属性的类型定义。`onClick` 的类型是 `MouseEventHandler`，参数就是 `React.MouseEvent`；`onChange` 对应 `React.ChangeEvent`；`onDragStart` 对应 `React.DragEvent`。拖拽回调的标注方式是：

```tsx
const onDragStart = (e: React.DragEvent<HTMLDivElement>) => {
  console.log('drag start', e.dataTransfer?.getData('text/plain'));
};
```

各类事件的常用属性也可以按需记：鼠标事件有 `clientX`、`clientY`、`button`；键盘事件有 `key`、`code`、`altKey`；剪贴板事件有 `clipboardData`；拖拽事件有 `dataTransfer`。用到时看类型定义比查文档快。

## 与原生监听的混用边界

真实项目里 React 事件与原生监听经常同时存在，典型场景是「点击外部关闭弹层」。这个需求看起来简单，实现时却必须用原生监听，原因有两个。

第一，React 的合成事件只覆盖根容器内部。用户点击页面空白处时，事件目标可能就是 `body`，它不在任何 React 树的委托范围内，合成事件收不到。

第二，委托机制本身要求事件冒泡到根容器。如果中途有代码调用 `stopPropagation`，根容器就收不到，合成事件直接失效。

所以正确做法是在 `document` 上挂原生监听：

```tsx
import { useEffect, useRef } from 'react';

const DEFAULT_EVENTS = ['mousedown', 'touchstart'];

export function useClickOutside(handler: () => void, events: string[] = DEFAULT_EVENTS) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (ref.current && target && !ref.current.contains(target)) handler();
    };

    events.forEach((name) => document.addEventListener(name, listener));
    return () => {
      events.forEach((name) => document.removeEventListener(name, listener));
    };
  }, [handler, events]);

  return ref;
}
```

这里有两个工程细节。第一，用 `mousedown` 而不是 `click`。`click` 在 `mousedown` 与 `mouseup` 都完成之后才触发，如果弹层在 `mousedown` 阶段被关闭，`mouseup` 会落到别的元素上，可能误触发那个元素的行为。第二，移动端要同时监听 `touchstart`，否则手指点击不会触发。

更完整的实现会用 `composedPath()` 判断路径，而不是 `contains`：

```tsx
const shouldTrigger = !event.composedPath().includes(node);
```

`composedPath()` 返回事件经过的完整节点路径，包含 Shadow DOM 内部的节点。用 `contains` 只能判断普通的父子关系，遇到 Shadow DOM 会失效。组件库里的点击外部逻辑通常还会加一个忽略属性，例如节点上带 `data-ignore-outside-clicks` 时跳过判定，用来处理「点了某个按钮，弹层不关，由按钮自己控制」的场景。

`stopPropagation` 的混用是另一个坑。合成事件的 `stopPropagation` 做两件事：置位内部的 `isPropagationStopped` 标记，让 React 停止后续的合成回调；同时调用原生事件的 `stopPropagation`。后一件事意味着，即使你在 React 回调里阻止冒泡，挂在 `document` 上的原生监听器也不会再收到这个事件。

```tsx
<div onClick={(e) => e.stopPropagation()}>
  <button>点我</button>
</div>
```

上面这段代码里，点击按钮时 `document` 上的点击外部监听不会触发。如果弹层依赖这个监听关闭，就会出现「点里面不关、点外面也不关」的错觉。排查这类问题的第一步就是搜 `stopPropagation`。

Portal 是第三个容易误判的地方。`createPortal` 把子节点渲染到另一棵 DOM 子树，但 React 树上的父子关系不变。合成事件沿 React 树派发，所以 Portal 里的点击依然会冒泡到 Portal 所属组件的父级。

```tsx
function Modal({ children }: { children: React.ReactNode }) {
  return ReactDOM.createPortal(
    <div className="modal">{children}</div>,
    document.body
  );
}

function Page() {
  return (
    <div onClick={() => console.log('page click')}>
      <Modal><button>确定</button></Modal>
    </div>
  );
}
```

点击「确定」时，`page click` 会打印。从 DOM 结构看，`modal` 挂在 `body` 下，根本不在 `Page` 的子树里，但从 React 树看它是 `Page` 的子节点，事件就沿 React 树走。这个行为在弹层里通常是想要的，因为它让「点击内容区不关闭」可以通过在内容区 `stopPropagation` 实现；如果不想要，就在 Portal 根节点上阻止冒泡。

## 事件优先级与更新节奏

React 18 给不同事件分配了不同的优先级。离散事件（`click`、`keydown`、`input`、`change`）对应 `DiscreteEventPriority`，必须同步、不能被更高优先级的更新打断；连续事件（`mousemove`、`scroll`、`dragover` 等）对应 `ContinuousEventPriority`，可以合并；注意 `dragstart`、`dragend` 属于离散事件，别把整个拖拽过程都当成连续事件；其余事件走默认优先级。

这个映射直接影响了并发特性的表现。同一个 `setState`，在 `onClick` 里调用和在 `setTimeout` 里调用，进入的 lane 不同，渲染时机也不同。`onClick` 里的更新是离散的，会尽快同步刷新；`setTimeout` 里的更新是默认优先级，可以被 `startTransition` 产生的低优先级更新打断。

这也解释了为什么 `Suspense` 在事件回调里触发挂起时会报一条特殊警告：一个组件在响应同步输入时挂起了。同步输入指的就是离散事件，React 认为这种场景不该出现挂起，因为用户期望点击后立刻有反馈。

## API 速览

| API / 属性 | 作用 | 关键行为 |
|---|---|---|
| `onClick` 等驼峰属性 | 绑定合成事件 | 实际不绑定到节点，只在 Fiber 上记录 |
| `onClickCapture` | 捕获阶段回调 | 在冒泡回调之前执行 |
| `e.nativeEvent` | 原生事件对象 | 用于访问 `composedPath` 等原生能力 |
| `e.target` | 事件源节点 | 最深层的触发元素，可能是子节点 |
| `e.currentTarget` | 当前处理节点 | 异步访问时为 `null` |
| `e.stopPropagation()` | 阻止冒泡 | 同时置位内部标记并调用原生方法 |
| `e.preventDefault()` | 阻止默认行为 | 内部调用原生 `preventDefault` |
| `createPortal` | 挂载到其他 DOM 子树 | 事件仍沿 React 树冒泡 |
| `createRoot(container)` | 创建根 | 委托监听器注册在 `container` 上 |

## Demo 简单示例

一个事件委托加捕获顺序的演示，顺带观察 Portal 的冒泡路径。

```tsx
import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';

function Toolbar() {
  const [log, setLog] = useState<string[]>([]);
  const push = (s: string) => setLog((prev) => [...prev.slice(-6), s]);

  useEffect(() => {
    const onDocClick = () => push('document 原生监听');
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  return (
    <div
      onClickCapture={() => push('父级捕获')}
      onClick={() => push('父级冒泡')}
      style={{ padding: 16, border: '1px solid #ccc' }}
    >
      <button
        onClickCapture={() => push('按钮捕获')}
        onClick={(e) => {
          push('按钮冒泡 target=' + (e.target as HTMLElement).tagName);
          push('按钮冒泡 currentTarget=' + (e.currentTarget as HTMLElement).tagName);
        }}
      >
        点我
      </button>
      <ul>{log.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  );
}

export function PortalDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div onClick={() => setOpen(true)} style={{ padding: 16 }}>
      <span>点这里打开弹层</span>
      {open &&
        ReactDOM.createPortal(
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', inset: 0, background: '#0006' }}>
            <div style={{ background: '#fff', margin: 80, padding: 16 }}>
              <button onClick={() => setOpen(false)}>关闭</button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <><Toolbar /><PortalDemo /></>
);
```

把 `Toolbar` 与 `PortalDemo` 一起挂载后，点击按钮，列表会依次出现「父级捕获」「按钮捕获」「按钮冒泡」「父级冒泡」「document 原生监听」。这个顺序说明了三件事：捕获从上往下、冒泡从下往上、以冒泡阶段注册的 `document` 原生监听在根容器委托之后执行。要注意这只对冒泡阶段的监听成立：如果监听是用 `addEventListener('click', fn, true)` 注册在 `document` 上的捕获阶段监听，它会在根容器的捕获监听之前执行，顺序正好反过来。把按钮回调里的 `stopPropagation` 打开，`document` 那一行就消失了，因为合成事件把它同步给了原生事件。

## 项目难点与解决方案

### 难点一：弹层里点任何地方都会关闭，连输入框都点不了

**现状**：一个下拉选择组件，点输入框想输入关键字时弹层立刻关闭，用户必须先点开再快速输入，体验很差。

**原因**：关闭逻辑挂在 `document` 的 `mousedown` 上，判定条件是 `!ref.current.contains(target)`。弹层被 `createPortal` 渲染到了 `document.body`，`ref` 只包住了触发按钮，弹层内容不在 `ref` 的 DOM 子树里，所以点弹层内部也被判定为外部。

**解法**：用一个数组保存所有需要保护的区域，判定改为「点击路径不包含任何保护节点」。实现上用 `composedPath().includes(node)` 遍历，或者给弹层根节点也挂一个 `ref` 一起传进判定。这个改法同时兼容 Shadow DOM，比 `contains` 稳。

### 难点二：子组件 stopPropagation 之后，全局埋点收不到点击

**现状**：接入点击埋点后，某些按钮的点击事件采集不到，其他按钮正常，排查时发现这些按钮都在一个写了 `stopPropagation` 的容器里。

**原因**：合成事件的 `stopPropagation` 会调用原生事件的 `stopPropagation`，而埋点是在 `document` 上挂的原生监听。事件在根容器被阻止后不再向上传播，`document` 永远收不到。

**解法**：埋点不要依赖冒泡到 `document`，改为在根容器上以捕获阶段监听，捕获阶段的监听在目标之前执行，不受目标处 `stopPropagation` 的影响。或者在根容器上直接监听，因为根容器就是委托点，它先于业务回调拿到事件。

### 难点三：动态渲染的列表点击错行，日志里的 id 总是上一行

**现状**：一个可编辑表格，点击单元格进入编辑，日志里打印的行 id 偶尔是上一行的，滚动后必现。

**原因**：回调里用了 `e.target` 去找行元素，但单元格内部还有图标与文本节点，`target` 往往是最内层的 `span`，用 `target.dataset.id` 读不到。后来改成 `target.parentElement.dataset.id`，又因为单元格结构在不同列不一样而错位。

**解法**：不要按层级猜，用 `closest('[data-row-id]')` 从 `target` 向上找最近的带标记祖先，读出 `dataset.rowId`。同时把行 id 通过闭包传进回调，DOM 只负责触发，数据由 React 侧提供，彻底避开结构耦合。

## 面试考点精讲

### 题目1：React 为什么要自己实现一套事件系统，合成事件解决了什么问题？

**【标准答案】**
> 合成事件把浏览器差异、监听器数量和调度优先级三件事统一收口，让业务代码只面对一套稳定的 API。

① **抹平浏览器差异**：早期各浏览器在事件名、`target` 取值、阻止默认行为的方式上都不一致。合成事件对外只暴露驼峰属性与统一的事件对象，`preventDefault` 与 `stopPropagation` 的行为在所有浏览器上一致，业务不需要写兼容分支。

② **收敛监听器数量**：React 不给每个节点绑原生监听，只在根容器上按事件类型注册一次，点击时通过 `target` 反查 Fiber，再沿树派发。一个三千行的表格因此只有一个 `click` 监听器，而不是三千个，内存与注册开销都降到与事件类型数量同级。

③ **与更新调度对齐**：合成事件在派发时给事件打上优先级标记，`click`、`keydown` 这类离散事件走同步优先级，`mousemove`、`scroll` 这类连续事件可以合并。后续 `setState` 产生的更新因此能进入正确的 lane，并发渲染才有可预测的行为。

④ **代价是间接层**：每次派发要创建合成事件对象、查找 Fiber、分配并执行回调数组，比直接调用原生监听多几次分配。但这个开销发生在事件触发时而不是渲染时，且换来的是跨浏览器一致与批量更新，整体是正收益。这也是为什么 React 不直接透传原生事件，而是在中间加一层。

**【场景延伸】**
- 面试官问合成事件和原生事件能同时用吗。答：能，但要清楚顺序，根容器上的委托监听先于以冒泡阶段注册的 `document` 原生监听（捕获阶段注册的 `document` 监听反而更早），且合成事件的 `stopPropagation` 会阻止后续原生监听。
- 面试官问为什么 React 17 之后事件对象不再池化。答：池化省下的分配开销被证明不值得，它导致异步访问事件字段失效，移除后行为更符合直觉。
- 面试官问 `onScroll` 为什么在根容器上也能收到。答：`scroll` 不冒泡，React 用捕获阶段监听，所以根容器依然能捕获到，但派发顺序按捕获走。

**【追问】**
- 合成事件对象的 `currentTarget` 在 `setTimeout` 里为什么是 `null`？答：它表示当前正在处理事件的节点，回调结束后这个语义消失，React 会把它置空。
- 一个节点上同时写 `onClick` 和 `onClickCapture` 谁先执行？答：捕获先，React 分两次遍历，捕获链整条跑完才走冒泡链。

**【易错】** 以为 `onClick` 会绑到具体 DOM 节点上，实际上它只是 Fiber 上的一个 prop，真正的监听器在根容器。

### 题目2：React 17 为什么把事件委托从 document 改到根容器，带来了哪些影响？

**【标准答案】**
> 因为委托到 `document` 会让多版本 React 抢同一个事件源，改到各自的根容器后，每棵树的事件边界清晰、互不干扰。

① **多版本共存**：微前端或渐进升级场景下页面可能同时存在两个 React 版本。都委托到 `document` 时，两个版本会收到同一批事件，`stopPropagation` 互相影响，派发结果不可预测。委托到各自的根容器后，每个版本只处理自己树内的事件。

② **嵌套根隔离**：一个 React 树渲染在另一个 React 树的容器里时，内层根的事件不会冒到外层根的委托监听器上，外层也不会误派发给内层。事件边界与组件边界对齐，调试时更容易定位。

③ **与原生监听的顺序可控**：`document` 上的业务监听器过去会被 React 的委托抢先，顺序依赖注册时机。改动后，根容器之外以冒泡阶段注册的监听器在 React 处理完之后才执行，顺序变得可推理；以捕获阶段注册的 `document` 监听仍在 React 的根容器捕获监听之前执行。全局埋点之类的逻辑不再被意外拦截。

④ **代价是委托范围变小**：只有根容器内部的事件才会进入合成事件系统。手动把 DOM 挪到容器外（例如 `appendChild` 到 `body`）的节点，写的 `onClick` 不会触发。这个限制在正常渲染下不会遇到，但用命令式 DOM 操作时必须知道。

**【场景延伸】**
- 面试官问 Portal 渲染到 `body` 的节点为什么还能收到合成事件。答：Portal 只改变 DOM 位置，React 树关系不变，事件沿 React 树派发，与 DOM 是否在根容器内无关。
- 面试官问多个 `createRoot` 会不会互相干扰。答：不会，每个根容器各自注册委托监听，事件只在自己容器内被收集，内层阻止冒泡也不会影响外层已收集的回调。
- 面试官问这个改动对旧项目升级有什么风险。答：依赖 `document` 上 React 监听先执行的代码会失效，需要改为在根容器上监听或使用捕获阶段。

**【追问】**
- 根容器之外的原生监听还能收到 React 内部的事件吗？答：能，只要合成事件没有调用 `stopPropagation`，原生事件会继续向上冒泡到 `document`。
- 为什么不用 `body` 作为委托点？答：`body` 仍然过粗，嵌套根与多版本场景下边界不清，用每棵树的容器才能真正做到隔离。

**【易错】** 认为改成根容器后事件就不再冒泡到 `document`，实际上原生事件照常冒泡，变化的只是 React 委托监听器的位置。

### 题目3：Portal 里的事件为什么会冒泡到 React 父组件，stopPropagation 混用有什么坑？

**【标准答案】**
> Portal 只改变 DOM 挂载位置，不改变 React 树的父子关系，合成事件沿 React 树派发，所以依然会冒泡到逻辑父组件。

① **派发依据是 Fiber 树**：React 从 `target` 找到 Fiber 后，沿 `return` 指针向上收集监听器，这条路径由组件嵌套决定，与 DOM 层级无关。Portal 的 Fiber 父节点仍是声明它的组件，事件自然往上走。

② **与 DOM 冒泡的差异**：DOM 层面 Portal 内容挂在 `body` 下，父组件的 DOM 并不是它的祖先，原生事件不会经过父组件节点。所以同一个点击，原生监听看到的是「点在 `body` 子树」，React 看到的是「点在父组件内部」，两套视角必须区分。

③ **stopPropagation 的双重效果**：合成事件的 `stopPropagation` 既置位 React 内部的阻止标记，又调用原生事件的 `stopPropagation`。因此在弹层内容上阻止冒泡，会同时挡住 React 父组件的回调和 `document` 上的原生监听，后者常导致点击外部关闭失效。

④ **工程上的正确姿势**：需要「点内容不关闭」时，在弹层内容根节点阻止冒泡，同时把关闭逻辑挂在 `document` 的 `mousedown` 上；需要「点内容也关闭」时不要阻止冒泡。两种需求不要靠猜，明确写在组件契约里，避免使用者反复试。代价是弹层必须知道自己被谁包裹，这也是弹层组件通常要提供 `closeOnClickOutside` 这类开关的原因。

**【场景延伸】**
- 面试官问 Portal 里的事件能不能冒泡到 DOM 上的父节点。答：不能，DOM 父节点是 `body`，原生事件按 DOM 树走，只有 React 合成事件按 Fiber 树走。
- 面试官问如何在弹层里阻止事件传到 React 父组件。答：在弹层根节点写 `onClick` 并调用 `stopPropagation`，注意它同时会阻止 `document` 上的原生监听。
- 面试官问多个 Portal 嵌套时事件顺序如何。答：按 Fiber 树的捕获与冒泡顺序，与它们各自挂载到哪个 DOM 容器无关。

**【追问】**
- 埋点为什么在 Portal 场景下容易丢数据？答：埋点若挂在 `document` 上依赖冒泡，弹层内容阻止冒泡后就收不到，应改为捕获阶段或根容器监听。
- `e.target` 在 Portal 里指向什么？答：仍然是实际被点击的 DOM 节点，可能位于 `body` 下的 Portal 容器中。

**【易错】** 用 DOM 结构推断事件传播路径，Portal 场景下必须按 React 树推断，两者结论相反。

## 参考文档

- [React 官方文档：Responding to Events](https://react.dev/learn/responding-to-events)
- [React 官方文档：Common components 与事件对象](https://react.dev/reference/react-dom/components/common)
- [React 官方文档：createPortal](https://react.dev/reference/react-dom/createPortal)
- [React 官方文档：createRoot](https://react.dev/reference/react-dom/client/createRoot)
- [React 17 发布说明：事件委托变更](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html)
- [React 源码：DOMPluginEventSystem.js](https://github.com/facebook/react/blob/main/packages/react-dom-bindings/src/events/DOMPluginEventSystem.js)
- [MDN：Event.composedPath](https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath)

## 总结

React 的事件系统是「一次注册、全局收集、按树派发」。监听器只在根容器上注册一次，事件触发后由 `target` 反查 Fiber，再沿 React 树走一遍捕获与冒泡。合成事件负责抹平差异、收敛监听器、对齐优先级。

React 17 把委托点从 `document` 移到根容器，解决了多版本抢占与嵌套根干扰，代价是委托范围收缩到容器内部。Portal 是理解这套机制的最好切口：DOM 位置与 React 树位置不一致时，事件跟着 React 树走。

工程上真正会踩的坑集中在三处：`target` 与 `currentTarget` 混用、`stopPropagation` 连带阻止了原生监听、用 DOM 结构推断传播路径。把这三处理顺，事件相关的问题基本都能靠推理定位。
