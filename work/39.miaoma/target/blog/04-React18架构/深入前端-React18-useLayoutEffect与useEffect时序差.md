# 深入前端: React18-useLayoutEffect 与 useEffect 时序差

> 两个 Hook 的代码长得几乎一样，差别只在一个时间点上：一个在浏览器绘制之前同步跑完，一个在绘制之后异步补上。理解这个时间点，能解释弹窗位置闪一下才归位、在 effect 里改状态导致页面卡半秒这类现象；读取尺寸拿到 0 则另有原因，不应归咎于 Hook 选型。

## 纲要

- 一次提交分成哪几段
  - render 阶段只算不写
  - mutation 阶段写 DOM
  - layout 阶段同步跑副作用
  - 浏览器绘制
  - passive 阶段异步跑副作用
- 两个 Hook 各自挂在哪一帧
  - `useLayoutEffect` 的同步语义
  - `useEffect` 的调度语义
- 时序实测：三次打点看懂先后
- 用 layout effect 做测量与定位
  - 读尺寸、算位置、避免首帧闪烁
  - 与 `useInsertionEffect` 的分工
- 服务端渲染的差异与同构封装
  - 服务端的警告从哪来
  - `typeof document` 判断与真实源码写法
- 选型判据与代价
  - 什么时候必须同步
  - 阻塞绘制的成本
- 常见坑位
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 一次提交里到底发生了什么

React 更新界面分两个大阶段。render 阶段做协调，算出这棵树要变成什么样，这个过程可以被中断、可以重来，不碰真实 DOM。commit 阶段把结果写进 DOM，这个过程是同步的，一旦开始就必须走完。

commit 阶段内部还能再切。第一步是 before mutation，读取 DOM 变更前的快照，类组件的 `getSnapshotBeforeUpdate` 在这里执行。第二步是 mutation，真正增删改节点，同时执行 layout effect 的清除函数。第三步是 layout，执行 layout effect 的创建函数，也就是 `useLayoutEffect` 的回调。这三步全部走完，调用栈才还给浏览器，浏览器才有机会做样式计算、布局、绘制。

`useEffect` 不在这个调用栈里。React 在 commit 结束时把 passive effect 塞进调度队列，交给调度器安排。浏览器完成绘制后，调度器在下一个任务里把队列刷掉，`useEffect` 的回调这时才执行。这个「下一个任务」可能是宏任务，也可能被 React 提前到绘制前，取决于当前是否还有同步工作，但语义上它永远晚于 layout 阶段。

| 阶段 | 做什么 | 能否中断 | 谁在这里跑 |
|---|---|---|---|
| render | 协调、生成 workInProgress 树 | 能 | 组件函数体、`useMemo` 计算 |
| before mutation | 读取变更前快照 | 不能 | `getSnapshotBeforeUpdate` |
| mutation | 写 DOM、执行 layout 清除 | 不能 | `useLayoutEffect` 的 cleanup |
| layout | 执行 layout 创建 | 不能 | `useLayoutEffect` 的 setup |
| 浏览器绘制 | 样式、布局、合成、上屏 | 不归 React 管 | 浏览器 |
| passive | 异步执行普通副作用 | 不能 | `useEffect` 的 setup / cleanup |

```mermaid
flowchart TB
    A["setState 触发更新"] --> B["render 阶段：协调组件树"]
    B --> C["commit: before mutation"]
    C --> D["commit: mutation 写 DOM"]
    D --> E["useLayoutEffect cleanup"]
    E --> F["commit: layout"]
    F --> G["useLayoutEffect setup 同步执行"]
    G --> H["浏览器样式计算与布局"]
    H --> I["浏览器绘制上屏"]
    I --> J["调度器刷新 passive 队列"]
    J --> K["useEffect cleanup 与 setup"]
    G -->|"在其中 setState"| L["同一帧内再走一次 render 与 commit"]
    L --> H
```

这张图里有两条容易被忽略的边。一条是 layout 阶段里的 `setState`，它会触发一次同步重渲染，仍然发生在绘制之前，等于把界面「改对了再给你看」。另一条是 passive 队列的刷新时机，它不保证在绘制后的下一微任务，只保证在绘制之后。

## 两个 Hook 各自挂在哪一帧

`useLayoutEffect` 的签名与 `useEffect` 完全一致：一个回调，一个依赖数组，回调可以返回清除函数。差别只在调度位置。它被放进 layout 阶段的副作用链表，commit 走到 layout 时同步执行，执行完才允许浏览器继续。

这个「同步」带来两个直接后果。

第一，回调执行时 DOM 已经是最新的，但用户还没看到这一帧。读取 `offsetWidth`、`getBoundingClientRect` 拿到的是真实布局值，不是旧值也不是零。用它算出来的位置可以直接写回样式，绘制出来的第一帧就是正确的。

第二，回调执行期间主线程被占用。回调里跑一个耗时五十毫秒的计算，这五十毫秒直接加在首帧时间上，用户看到的是白屏多停了五十毫秒。`useEffect` 不会有这个问题，因为它跑的时候界面已经上屏了，慢的只是后续更新。

`useEffect` 的语义是「渲染完成之后再做」，它不承诺在绘制前还是绘制后，只承诺在 DOM 更新之后。React 18 的并发渲染让这个差别更明显：一次更新可能被打断多次，passive effect 只对最终提交的那一版执行，中间被丢弃的渲染不会触发副作用。

```tsx
import { useEffect, useLayoutEffect, useRef } from 'react';

function Box() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const height = ref.current?.getBoundingClientRect().height;
    console.log('layout', height); // 一定拿得到真实值
  }, []);

  useEffect(() => {
    const height = ref.current?.getBoundingClientRect().height;
    console.log('passive', height); // 也拿得到，但已经画过一帧
  }, []);

  return <div ref={ref}>内容</div>;
}
```

两者拿到的尺寸通常一样，因为 DOM 在 mutation 阶段就写完了。差别在于「谁先被用户看见」。如果尺寸要参与定位，用 `useEffect` 会出现一帧错位：第一帧元素在默认位置被绘制，passive 回调跑完改样式，第二帧才归位，人眼看到的就是闪一下。

## 时序实测：三次打点看懂先后

把三个位置各打一个时间戳，顺序一目了然。

```tsx
import { useEffect, useLayoutEffect } from 'react';

export function Timeline() {
  console.log('render', performance.now());

  useLayoutEffect(() => {
    console.log('layout effect', performance.now());
  });

  useEffect(() => {
    console.log('passive effect', performance.now());
  });

  return <div>看控制台顺序</div>;
}
```

典型的输出是三行递增：render 最先，layout effect 紧随其后，passive effect 与它之间有一段间隔。这段间隔就是浏览器做样式计算、布局和绘制的时间。如果组件树很大，间隔会明显变长，因为绘制本身变贵了。

如果把 layout effect 里的日志换成一次强制同步布局，比如连续读取多个元素的 `offsetHeight` 再写入样式，会看到更极端的现象：passive 的时间戳被推得很后，因为主线程一直被占着，浏览器没有机会绘制，调度器也就没机会刷新队列。

还有一种情况会让顺序看起来反常：在 layout effect 里调用 `setState`。这时 React 会在同一个 commit 周期内再跑一次 render 与 commit，于是控制台会出现 render、layout、render、layout，然后才是 passive。这不是 bug，是同步更新被合并进了当前帧。

## 用 layout effect 做测量与定位

最典型的场景是浮层跟随。按钮点击后弹出一个下拉面板，面板要贴着按钮的底边，空间不够就翻到上面。位置依赖按钮的 `getBoundingClientRect()`，也依赖面板自身的高度。

```tsx
import { useLayoutEffect, useRef, useState } from 'react';

function Popover({ anchor, children }: { anchor: HTMLElement | null; children: React.ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  useLayoutEffect(() => {
    if (!anchor || !panelRef.current) return;
    const a = anchor.getBoundingClientRect();
    const p = panelRef.current.getBoundingClientRect();
    const below = window.innerHeight - a.bottom;
    const top = below >= p.height ? a.bottom + 8 : a.top - p.height - 8;

    setStyle({ position: 'fixed', top, left: a.left, visibility: 'visible' });
  }, [anchor]);

  return (
    <div ref={panelRef} style={style}>
      {children}
    </div>
  );
}
```

初始 `visibility: hidden` 是为了让面板先完成布局但不被看见。layout effect 测量完写回坐标，再把可见性打开，整个过程在绘制前完成，用户看到的第一帧就是正确位置。换成 `useEffect`，第一帧会在左上角闪一下。

这类代码要注意三个细节。依赖数组里放的是锚点元素本身，不是它的位置，因为位置每次打开都可能变，靠依赖数组捕获不到。测量期间不要做动画，动画的起始值依赖最终位置，会互相干扰。面板内容异步加载导致高度变化时，要么重新测量，要么给面板一个固定高度。

### 与 useInsertionEffect 的分工

React 18 还多了一个 `useInsertionEffect`，专门给 CSS in JS 库用。它在 mutation 之前执行，比 layout effect 更早，目的是让库在浏览器计算样式之前把 `<style>` 标签插进文档头。业务代码基本用不到它，但它解释了为什么有的样式库在 SSR 下不会出现样式闪烁。

三者的顺序是：`useInsertionEffect`、`useLayoutEffect`、`useEffect`。记住这条链，遇到「样式没生效」或者「测量拿到旧值」时就能定位到是哪一层用错了。

## 服务端渲染的差异与同构封装

服务端没有 DOM，没有布局，也没有绘制。`useLayoutEffect` 的语义在这里无法成立，React 会给出警告，大意是它在服务端什么也不做，因为副作用无法被编码进服务端渲染的输出，最终会导致首屏结构与客户端预期不一致。

工程里常见的做法是封一个同构 Hook：浏览器环境用 `useLayoutEffect`，其他环境退回 `useEffect`。判断条件用 `typeof document !== 'undefined'`，而不是 `typeof window`，因为回调访问的是 `document`，让判断对象与实际要用的 API 对齐更贴合它的真实依赖。

```ts
import { useEffect, useLayoutEffect } from 'react';

export const useIsomorphicEffect =
  typeof document !== 'undefined' ? useLayoutEffect : useEffect;
```

这段代码的形态值得记住：它不是函数，而是一个直接导出的引用。调用方写 `useIsomorphicEffect(() => {}, [])`，运行时拿到的就是 `useLayoutEffect` 或 `useEffect` 本身。这样写有两个好处，一是不额外增加一层 Hook 调用，二是在打包时能保留 tree shaking 的可能。

服务端渲染的项目里，任何直接使用 `useLayoutEffect` 的第三方库都可能在控制台刷警告。处理方式有三种：库自己做了同构封装，最省事；应用层把该库包在 `useIsomorphicEffect` 里重新实现一遍，成本可控；直接关掉警告，最不推荐，因为警告本身提示的是水合不一致的风险。

## 选型判据与代价

判断标准只有一条：这个副作用是否必须在用户看到之前完成。是，用 `useLayoutEffect`；否，用 `useEffect`。

| 场景 | 选择 | 理由 |
|---|---|---|
| 读取元素尺寸并立刻写回样式 | `useLayoutEffect` | 晚一帧就会看到错位 |
| 浮层定位、滚动到指定位置 | `useLayoutEffect` | 首帧位置必须正确 |
| 初始化依赖 DOM 尺寸的图表 | `useLayoutEffect` | 容器为 0 时初始化会失败 |
| 订阅事件、请求数据 | `useEffect` | 与绘制无关，不该阻塞 |
| 打点上报、日志 | `useEffect` | 晚一点没有影响 |
| 定时器、轮询 | `useEffect` | 同上，且要保证清除 |
| 与服务端无关的第三方 SDK 初始化 | 视情况 | 要 DOM 就同步，不要就异步 |

代价要写清楚。`useLayoutEffect` 的回调会推迟首帧，回调越贵，用户等待越久。回调里调度的状态更新同样会阻塞浏览器重绘，等于把本可在后台做的事搬到了关键路径上；commit 的 layout 阶段本来就是同步、不可中断的，这不是由 `useLayoutEffect` 改变的标记。大量使用会让并发渲染的收益打折。

另一侧的代价是 `useEffect` 的「晚一帧」。对大多数逻辑这没问题，但对「视觉正确性」相关的逻辑就是硬伤。取舍很清楚：影响首帧视觉的放 layout，其他一律放 passive。

## 常见坑位

第一个坑是依赖数组写成空数组却在里面读 props。layout effect 只在挂载时跑一次，后续 props 变化不会重新测量，浮层位置会停在第一次打开的地方。正确做法是把参与计算的 props 放进依赖数组。

第二个坑是在 layout effect 里做请求。请求是异步的，放哪个 effect 都一样，但放在 layout 里会让回调本身阻塞绘制，得不偿失。请求应该放 `useEffect`，或者在事件处理里发起。

第三个坑是 StrictMode 下的双调用。开发环境下 React 会故意挂载、卸载、再挂载一次，layout effect 也会执行两遍。测量类逻辑通常无害，但涉及全局注册、单例初始化的逻辑必须写成幂等，清除函数要真的把注册撤掉。

第四个坑是把 layout effect 当成「更快的 useEffect」全局替换。这样做的直接后果是首屏时间变长，而且并发特性被削弱。判断依据始终是「是否影响用户看到的第一帧」。

第五个坑是在 layout effect 里同步读取大量元素的布局属性。每次读取都可能触发一次强制同步布局，读改写交错会让浏览器反复重排，几十个元素就能把一帧拖到几十毫秒。要批量读、批量写，中间不要插入样式修改。

| 坑 | 表现 | 修法 |
|---|---|---|
| 空依赖读 props | 位置不更新 | 补齐依赖 |
| layout 里发请求 | 首屏变慢 | 请求移到 passive 或事件里 |
| 非幂等注册 | StrictMode 下重复注册 | 清除函数真正撤销 |
| 全局替换 | 首屏变慢、并发收益下降 | 按首帧相关性选型 |
| 读写交错 | 强制同步布局、掉帧 | 先读完再统一写 |

## API 速览

| API | 执行时机 | 是否阻塞绘制 | 典型用途 |
|---|---|---|---|
| `useLayoutEffect(fn, deps)` | commit 的 layout 阶段，DOM 更新后、绘制前 | 是 | 测量、定位、首帧纠偏 |
| `useEffect(fn, deps)` | 绘制后，由调度器异步刷新 | 否 | 请求、订阅、日志 |
| `useInsertionEffect(fn, deps)` | mutation 之前 | 是 | CSS in JS 插入样式 |
| 清除函数 | layout 在 mutation 阶段，passive 在下一次执行前 | 视类型 | 撤销订阅、复位样式 |
| `useIsomorphicEffect` | 环境判断后的别名 | 浏览器内同 `useLayoutEffect` | 兼容 SSR |

## Demo 简单示例

一个能直接看出差别的对比组件：两行文字分别用两个 Hook 测量容器宽度，并把测量结果渲染出来。再配一个「故意延迟」的开关，把 layout effect 换成 `setTimeout`，观察闪烁。

```tsx
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export function MeasureCompare() {
  const layoutRef = useRef<HTMLDivElement>(null);
  const passiveRef = useRef<HTMLDivElement>(null);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const [passiveWidth, setPassiveWidth] = useState(0);

  useLayoutEffect(() => {
    setLayoutWidth(layoutRef.current?.offsetWidth ?? 0);
  }, []);

  useEffect(() => {
    setPassiveWidth(passiveRef.current?.offsetWidth ?? 0);
  }, []);

  return (
    <div style={{ padding: 16 }}>
      <div ref={layoutRef} style={{ background: '#eef', padding: 12 }}>
        layout 测得宽度 {layoutWidth}
      </div>
      <div ref={passiveRef} style={{ background: '#fee', padding: 12, marginTop: 8 }}>
        passive 测得宽度 {passiveWidth}
      </div>
    </div>
  );
}
```

把 `useLayoutEffect` 换成 `useEffect` 后，第二个数字会晚一帧出现。真实项目里这一帧的差别表现为布局跳动，尤其是那种「先按默认尺寸渲染、再按测量结果重排」的组件，比如虚拟列表的容器、可折叠面板、跟随滚动的吸顶条。

再进一步，把测量结果写进 transform 而不是 top/left，可以避免触发布局重排，只走合成，成本低一个量级。测量仍然要在 layout effect 里做，因为 transform 的基准值来自元素的真实位置。

## 项目难点与解决方案

### 难点一：弹窗打开瞬间位置闪一下

**现状**：下拉面板打开时会先在左上角出现一帧，然后跳到按钮下方。网络慢、机器卡的时候更明显。

**原因**：定位计算写在 `useEffect` 里。第一帧用的是初始样式，浏览器已经把它画出来了，passive 回调跑完才改成正确坐标，于是用户看到两次绘制。

**解法**：把测量与定位移到 `useLayoutEffect`，并用 `visibility: hidden` 占位，测量完成后一并写回坐标和可见性。整个纠偏发生在绘制前，用户只会看到正确的那一帧。

### 难点二：图表容器宽度为 0，初始化失败

**现状**：图表库在挂载时读取容器宽度，拿到 0，画布尺寸为 0，后续窗口变化也不恢复。

**原因**：拿到 0 与 Hook 选型无关。读 `offsetWidth` 会先同步布局再返回，passive 阶段布局早已算过，不会读到「尚未布局」的 0。会得到 0 的是容器被父级的 `display: none` 隐藏、ref 为空或节点未挂载这类情况，任何时刻测量都是 0，换用 `useLayoutEffect` 也一样。

**解法**：初始化放 `useLayoutEffect` 保证拿到首次布局结果；同时用 `ResizeObserver` 监听容器尺寸，宽度从 0 变为非 0 时重新初始化。对隐藏容器，等可见性变为真再初始化，不要把 0 当成合法尺寸传进去。

### 难点三：加了测量逻辑后首屏时间变长

**现状**：把若干组件里的 `useEffect` 统一换成 `useLayoutEffect` 后，首屏指标变差，低端机上白屏时间增加约两百毫秒。

**原因**：layout 阶段的回调全部串行阻塞绘制。原本可以在绘制后慢慢做的事，被挤到了用户看到界面前，等于把后台工作搬到了关键路径上。

**解法**：只保留真正影响首帧视觉的测量，其余回退到 `useEffect`。对必须同步的测量，减少读写交错，合并成一次批量读取；把昂贵的派生计算移到 `useMemo`，避免每次测量都重算。

## 面试考点精讲

### 题目1：useLayoutEffect 和 useEffect 的执行时机有什么区别？

**【标准答案】**
> 前者在 DOM 更新后、浏览器绘制前同步执行，后者在绘制后由调度器异步执行；差别不在执行次数，而在是否卡在关键渲染路径上。

① **位置不同**：`useLayoutEffect` 挂在 commit 的 layout 阶段，属于同步调用栈的一部分，React 必须等它执行完才把控制权还给浏览器。`useEffect` 的回调被放进 passive 队列，commit 结束后由调度器在下一个任务里刷新，此时浏览器已经完成绘制。

② **能力不同**：layout 阶段读 `getBoundingClientRect` 拿到的是最终布局值，写回样式后第一帧就是正确的；passive 阶段读到的值同样是新值，但此时已经画过一帧，改样式会造成可见的跳动。这就是浮层定位、虚拟列表测量必须用前者的原因。

③ **代价不同**：layout 回调阻塞绘制，回调越贵首屏越慢，而且会让这次渲染无法被中断，削弱并发收益。passive 回调不占关键路径，但可能晚于绘制，且不保证在某个固定时间点执行。

④ **选择依据**：只在「晚一帧就会让用户看见错误」时用 `useLayoutEffect`，其余一律 `useEffect`。这条判据的边界是视觉正确性，而不是「哪个更快」，因为 layout 版本在时间上更早，但在总成本上更高。

**【机制串联】**
setState → render 阶段协调 → commit 的 mutation 写 DOM → layout 阶段同步跑 `useLayoutEffect` → 浏览器布局与绘制 → 调度器刷新 passive 队列跑 `useEffect`。

**【场景延伸】**
- 面试官问服务端渲染时用 `useLayoutEffect` 会怎样。答：服务端没有 DOM 与绘制，React 会警告它在服务端不执行，并可能造成水合前后结构不一致，工程上要用同构封装退回 `useEffect`。
- 面试官问在 layout effect 里 `setState` 会不会闪。答：不会闪，React 会在同一帧内同步再走一次 render 与 commit，绘制前就拿到最终结果，代价是多一次渲染。
- 面试官问为什么测量元素宽度不能用 `useEffect`。答：能测到值，但首帧已按默认尺寸绘制，用户会看到一次重排跳动。

**【追问】**
- 两个 Hook 的清除函数分别在什么时候跑？答：layout 的清除在 mutation 阶段执行，passive 的清除在下一次副作用执行前执行。
- 依赖数组为空时它们分别跑几次？答：挂载时各一次，StrictMode 开发环境下各跑两轮挂载与卸载。
- 三个 effect 的完整顺序是什么？答：`useInsertionEffect`、`useLayoutEffect`、`useEffect`，前两个在绘制前，最后一个在绘制后。

**【易错】** 把 `useLayoutEffect` 当成「性能更好的 useEffect」全局替换，结果首屏变慢、并发特性失效。

### 题目2：什么场景必须用 useLayoutEffect，判断依据是什么？

**【标准答案】**
> 凡是副作用的结果会改变用户看到的第一帧，就必须用 `useLayoutEffect`；其余场景用它只会拖慢首屏。

① **测量后立即写回**：读取元素尺寸、位置、滚动高度，并把结果写进样式或 transform。典型如浮层定位、吸顶条高度、虚拟列表的可视区计算。这类逻辑晚一帧就会看到明显跳动。

② **依赖真实布局的初始化**：图表库、拖拽库、富文本编辑器在挂载时需要容器尺寸，容器为 0 会导致初始化失败或画出错误画布。放在 layout 阶段能保证拿到首次布局结果。

③ **滚动位置纠正**：从列表进入详情再返回时，需要把滚动条恢复到离开时的位置。恢复动作必须在绘制前完成，否则用户会看到从顶部跳到目标位置的动画。

④ **代价与边界**：layout 回调串行阻塞绘制，所以它只该做「读一次、写一次」这种极轻的工作。请求、日志、定时器、事件订阅都不属于这个范畴，放进 layout 阶段等于把后台任务搬到关键路径上，收益为零、成本为正。

**【机制串联】**
DOM mutation → layout 阶段同步回调 → 读取真实布局 → 写回样式 → 浏览器一次性完成布局与绘制。

**【场景延伸】**
- 面试官问第三方库内部用了 `useLayoutEffect` 但项目是 SSR。答：库应当自己做同构判断，没做的话应用层用 `typeof document` 包一层别名，或等客户端挂载后再渲染该组件。
- 面试官问用 `requestAnimationFrame` 能不能替代。答：能规避闪烁，但会多一帧延迟且与 React 提交时机脱钩，不如 layout effect 直接。
- 面试官问 CSS 能不能解决就不要用 JS 测量。答：能用 `position: sticky`、`anchor` 定位解决的优先用 CSS，JS 测量只用于 CSS 无法表达的动态约束。

**【追问】**
- 在 layout effect 里做耗时计算会怎样？答：直接加在首帧时间上，用户看到白屏延长，应该挪到 `useMemo` 或延后到 passive。
- layout effect 里能发请求吗？答：能但不该，请求是异步的，放进去只会白占关键路径，应放 passive 或事件处理。
- React 18 的 `useInsertionEffect` 用它做什么？答：给 CSS in JS 库在样式计算前插入 `<style>`，业务代码一般不用。

**【易错】** 把所有 `useEffect` 无脑换成 `useLayoutEffect`，以为能「更早执行更安全」，实际把首屏拖慢。

### 题目3：在 layout effect 里 setState 会发生什么，为什么不会造成闪烁？

**【标准答案】**
> 会触发一次同步重渲染，但这次重渲染在当前帧内完成，浏览器还没绘制，所以用户看不到中间态，代价是多一次 render 与 commit。

① **同步刷新**：layout 阶段的更新被标记为同步优先级，React 在当前 commit 结束后立即处理，不进入调度队列等待。这保证了「改完再画」，也是条件渲染纠偏能生效的基础。

② **不产生中间帧**：浏览器的绘制由渲染引擎在 JS 调用栈清空后进行。只要同步重渲染仍在同一个调用栈内完成，浏览器就没有机会插入一次绘制，中间状态不会上屏。

③ **成本可见**：多一次 render 意味着组件函数体、`useMemo`、子组件协调都再跑一遍。如果这次更新导致大子树重渲染，首帧时间会成倍增加，所以 layout effect 里的 `setState` 应当尽量只改局部、只改一次。

④ **与 passive 的区别**：`useEffect` 里的 `setState` 会触发一次新的渲染任务，可能跨越绘制，用户会看到旧值到新值的跳变。这也是「需要视觉纠偏的状态不要放 passive」的根本原因。

**【机制串联】**
layout 回调中 setState → 标记同步优先级 → 当前 commit 结束后立即调度 → 同一调用栈内完成 render 与 commit → 浏览器绘制最终结果。

**【场景延伸】**
- 面试官问能不能用 `flushSync` 强制同步。答：在事件里可以，在 layout effect 里没必要，它本来就是同步的，用了反而增加警告风险。
- 面试官问连续多次 setState 会渲染几次。答：同一个 layout 回调内的多次调用会被批量合并，只触发一次重渲染。
- 面试官问无限循环怎么排查。答：检查 layout effect 是否无条件 setState 且依赖了每次新建的对象，这类写法会一直自我触发。

**【追问】**
- 这种同步更新会被并发特性打断吗？答：不会，同步优先级不可中断，必须一口气走完。
- 在 StrictMode 下会执行两次吗？答：开发环境会挂载两次，setState 也执行两次，但状态结果一致，属于预期行为。
- 子组件的 layout effect 和父组件谁先跑？答：挂载时子先父后，卸载时父先子后，与 commit 的深度优先遍历顺序一致。

**【易错】** 在 layout effect 里无条件 `setState` 一个每次新建的对象，导致无限重渲染并且页面直接卡死。

## 参考文档

- [React 官方文档：useLayoutEffect](https://react.dev/reference/react/useLayoutEffect)
- [React 官方文档：useEffect](https://react.dev/reference/react/useEffect)
- [React 官方文档：useInsertionEffect](https://react.dev/reference/react/useInsertionEffect)
- [React 官方文档：副作用与生命周期](https://react.dev/learn/synchronizing-with-effects)
- [React 源码：ReactFiberCommitWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCommitWork.js)
- [React 源码：ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js)
- [MDN：Web 性能关键渲染路径](https://developer.mozilla.org/zh-CN/docs/Web/Performance/Critical_rendering_path)

## 总结

两个 Hook 的差别是一个时间点：绘制前还是绘制后。绘制前同步执行，能读到真实布局、能改对第一帧，代价是占用关键路径；绘制后异步执行，不阻塞首屏，代价是可能晚一帧。

判断只看一条：这个副作用的结果是否会改变用户看到的第一帧。会，用 `useLayoutEffect`；不会，用 `useEffect`。

工程上还要处理两个环境问题。服务端没有 DOM，直接调用会警告并可能造成水合不一致，用 `typeof document !== 'undefined'` 做同构封装。layout 回调要轻，只做读一次写一次，把请求、日志、订阅这些全部留给 passive 阶段。
