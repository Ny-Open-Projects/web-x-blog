# 深入前端: React18-Error Boundary 的能力边界

> 错误边界是 React 里唯一一个「用类组件实现、函数组件至今无法替代」的能力。它能把渲染期的一次崩溃限制在一棵子树里，避免整页白屏，但它接不住事件回调、接不住异步、接不住自己。把「能接什么」和「接不住什么」分清，才知道全局兜底该放在哪一层。

## 纲要

- 没有错误边界时会发生什么
  - 一次渲染异常卸载整棵树
  - 白屏与状态丢失
- 两个生命周期的分工
  - 类组件与两个生命周期
  - `getDerivedStateFromError` 与 `componentDidCatch` 的分工
  - fallback 的设计
- 能力边界
  - 能捕获的三类错误
  - 接不住的五类错误
  - 为什么函数组件做不到
- 边界之外的兜底
  - 事件回调与异步
  - 全局 `onerror` 与 `unhandledrejection`
- 层级设计与恢复策略
  - 路由级、模块级、组件级
  - 重置与重试
- 与 Suspense 的协作
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 没有错误边界时会发生什么

React 16 之前，渲染期抛出的异常会一路冒到根，React 卸载整棵树，页面变成空白。这个行为在当时被很多团队当成「React 不稳定」的证据，实际上是设计选择：渲染函数必须是纯的，一旦某个组件在渲染时抛错，React 无法判断这棵子树的其余部分是否还可信，只能整体放弃。

整体放弃的代价很大。一个侧边栏的日期格式化写错，可能导致整个后台管理系统白屏，用户正在填的表单数据全部丢失。React 16 引入错误边界，就是为了把「整棵树放弃」缩小成「这棵子树放弃」。

错误边界的定位很明确：它是一道渲染期的止损线。子树内任何组件在渲染、生命周期、构造函数里抛错，边界接住，渲染自己的 fallback，其余部分继续正常工作。

```tsx
class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportToMonitor(error, info.componentStack);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}
```

这段代码只有二十行，但每一行都有约束。

## 两个生命周期的分工

`getDerivedStateFromError` 是静态方法，接收抛出的错误，返回一个状态补丁。它的职责只有一件：把 `hasError` 置为 `true`，让下一次渲染走 fallback 分支。

它必须是静态的，因为 React 需要在渲染阶段调用它，此时组件实例的状态更新还没提交，不能依赖 `this`。它也必须是纯函数，不能在里面发请求、打日志、改外部变量，因为渲染可能被重复执行。

`componentDidCatch` 是实例方法，接收 `error` 与 `errorInfo`，在提交阶段调用。它的职责是副作用：上报监控、记录上下文、触发埋点。因为它发生在提交之后，可以安全地做 IO。

| 生命周期 | 调用时机 | 能做什么 | 不能做什么 |
|---|---|---|---|
| `getDerivedStateFromError` | 渲染阶段 | 返回状态补丁，切换 fallback | 副作用、读 `this`、异步 |
| `componentDidCatch` | 提交阶段 | 上报、日志、埋点 | 改状态影响本次渲染 |

两个都实现是最佳实践：前者保证界面立刻切到 fallback，后者保证错误被记录下来。只实现 `componentDidCatch` 也能工作，但 fallback 会在下一次渲染才出现，中间有一帧空白；只实现前者则错误信息不会离开浏览器，线上排查无从下手。

`errorInfo.componentStack` 是这个 API 最有价值的部分。它记录的是 React 组件层级的调用栈，不是 JavaScript 调用栈，能直接指出「错误发生在哪个组件的子树里」。JavaScript 栈告诉你出错的行号，组件栈告诉你出错的业务位置，两者配合才能定位。

注意 `componentStack` 在生产环境并不会被裁掉，仍然会给出组件栈，但会丢失 `_debugSource` 与 owner 信息，打包压缩后函数名可能被改写；要定位到源文件行号需要配合 SourceMap。如果监控平台只收到一条「Cannot read properties of undefined」，没有可辨认的组件名，排查成本会高一个数量级。

## 能力边界

错误边界能接住的，只有「React 调用栈内部、渲染阶段同步抛出」的错误。

能捕获的三类：

第一，子组件的渲染函数抛错。这是最主要的场景，比如访问 `undefined` 或 `null` 的属性（`list[0].title` 而 `list` 为空）、对可能为空的数据直接解构、格式化函数收到非法输入；`render` 过程中 `React.createElement` 的参数校验失败也属于这一类。

第二，子组件的生命周期方法抛错。`componentDidMount`、`componentDidUpdate`、`componentWillUnmount` 里抛出的异常都会被接住。

第三，子组件构造函数抛错。

接不住的五类：

第一，事件回调。`onClick` 里的错误不在渲染调用栈里，它是事件系统派发时调用的，React 不会把它交给错误边界。

```tsx
<button onClick={() => { throw new Error('click error'); }}>点我</button>
```

这段代码抛出的错误会冒到 `window.onerror`，页面不会白屏，但错误边界完全不知情，fallback 也不会出现。

第二，异步代码。`setTimeout`、`Promise.then`、`async` 函数里的 `await` 之后，调用栈已经脱离了 React 的渲染流程。

```tsx
useEffect(() => {
  fetch('/api/data').then((res) => {
    if (!res.ok) throw new Error('request failed'); // 边界接不住
  });
}, []);
```

第三，服务端渲染。服务端没有错误边界的概念，`renderToString` 期间抛错会直接让整个请求失败。

第四，错误边界自身抛出的错误。边界不能捕获自己，它内部的异常会冒到上一层边界，没有上一层就冒到根。

第五，水合阶段的部分错误。React 18 的并发水合对错误有特殊处理，某些不匹配会被降级为客户端重新渲染，而不是交给错误边界。

| 错误来源 | 错误边界能否接住 | 兜底方案 |
|---|---|---|
| 子组件渲染 | 能 | 边界 fallback |
| 生命周期方法 | 能 | 边界 fallback |
| 构造函数 | 能 | 边界 fallback |
| 事件回调 | 不能 | try/catch 或全局监听 |
| `setTimeout` / Promise | 不能 | `.catch` 或全局 `unhandledrejection` |
| 服务端渲染 | 不能 | 服务端中间件 |
| 边界自身 | 不能 | 上层边界 |
| 水合阶段的部分错误 | 不能（部分场景降级为客户端重渲染） | 由 React 降级处理，不交给边界 |
| 资源加载失败（不在上述五类内，属边界之外的兜底） | 不能 | `onError` 属性或 `window` 监听 |

这张表是这道题的核心。很多人以为包了错误边界就万事大吉，实际上它只覆盖了渲染期这一种来源，而线上错误的大头恰恰在事件与异步。

```mermaid
flowchart TB
    A["一次异常发生"] --> B{"发生在渲染调用栈内吗"}
    B -->|是| C{"是子组件抛出的吗"}
    C -->|是| D["最近的错误边界接住"]
    C -->|否，边界自身| E["冒到上一层边界"]
    B -->|否| F{"异常来源"}
    F -->|事件回调| G["window.onerror 或局部 try/catch"]
    F -->|Promise| H["unhandledrejection 或 .catch"]
    F -->|资源加载| I["元素 onError"]
    F -->|服务端渲染| J["服务端中间件兜底"]
    D --> K["渲染 fallback 并上报 componentStack"]
    E --> K
```

函数组件为什么做不到？因为捕获能力绑定在 `getDerivedStateFromError` 与 `componentDidCatch` 这两个类组件生命周期上，函数组件没有实例、没有生命周期，无法声明「我在这里接住子树异常」。社区曾讨论过 `useErrorBoundary` 之类的方案，但最终没有落地，官方推荐的替代是 `react-error-boundary` 这类库，它内部依然是一个类组件，只是把 API 包装成了组件形式。

## 边界之外的兜底

事件回调里的错误，第一道防线是局部 `try/catch`：

```tsx
const handleSubmit = async () => {
  try {
    await save(form);
  } catch (error) {
    setError(error instanceof Error ? error.message : '提交失败');
  }
};
```

局部捕获的好处是能给出针对性的用户提示，而不是让整个模块变成错误页。

第二道防线是全局监听：

```tsx
window.addEventListener('error', (event) => {
  report(event.error ?? event.message, { type: 'js-error' });
});

window.addEventListener('unhandledrejection', (event) => {
  report(event.reason, { type: 'promise-rejection' });
});
```

`error` 事件覆盖同步异常与资源加载失败，`unhandledrejection` 覆盖没有被 `.catch` 的 Promise。两个都监听才算完整。注意 `error` 事件里读取错误对象要用 `event.error`，它比 `event.message` 保留了堆栈；跨域脚本的错误会被浏览器屏蔽为 `Script error.`，需要在 script 标签上加 `crossorigin` 并配置 CORS 才能拿到完整信息。

第三道防线是资源降级。图片、字体、脚本加载失败不会抛异常，只会触发元素的 `error` 事件，错误边界看不到。图片需要写 `onError` 换占位图，脚本需要写 `onerror` 做兜底加载。

## 层级设计与恢复策略

边界的层级决定了故障的影响面。全部不包，一次错误白屏；只包一个在最外层，一次错误整站变错误页；包得太细，每个小组件一个边界，代码噪音大且 fallback 体验破碎。

实践中按三层来布：

第一层是路由级。每个路由页面一个边界，一个页面崩了不影响导航与全局布局。这一层必须包在布局组件内部，否则边界 fallback 会替换掉导航栏。

第二层是模块级。页面内的独立功能区各包一个，比如数据看板里的每个图表卡片、详情页的评论区、侧边栏的推荐列表。一个图表的数据格式异常，不应该让整个看板变成错误页。

第三层是高风险组件级。第三方嵌入、富文本渲染、用户自定义配置驱动的组件，这些输入不可控，单独包一层。

```tsx
<Layout>
  <ErrorBoundary fallback={<PageError />}>
    <Dashboard>
      <ErrorBoundary fallback={<CardError title="营收" />}>
        <RevenueChart />
      </ErrorBoundary>
      <ErrorBoundary fallback={<CardError title="留存" />}>
        <RetentionChart />
      </ErrorBoundary>
    </Dashboard>
  </ErrorBoundary>
</Layout>
```

恢复策略是另一个常被忽略的点。错误边界一旦把 `hasError` 置为 `true`，它会一直保持这个状态，直到组件被卸载重建。用户点击「重试」时，如果只是重新请求数据，界面依然是 fallback，因为边界状态没变。

两种重置方式：

第一种是用 `key` 强制重建。给边界或它的子内容一个随状态变化的 `key`，点击重试时改 `key`，React 卸载整棵子树重新挂载。

```tsx
const [attempt, setAttempt] = useState(0);

<ErrorBoundary key={attempt} fallback={<button onClick={() => setAttempt(a => a + 1)}>重试</button>}>
  <Panel />
</ErrorBoundary>
```

第二种是给边界加 `resetKeys`，在 `componentDidUpdate` 里比较这些 key，变化时把 `hasError` 复位。路由参数、查询条件这类「变化就意味着换了上下文」的值适合放进 `resetKeys`，这样用户切换标签页后，上一个标签的错误状态不会残留。

两种方式都要注意：重置只是让组件重新渲染，如果导致错误的根本原因还在，会立刻再次进入 fallback。所以 fallback 里最好提供一个「返回上一页」或「联系客服」的出口，不要只给一个必然失败的重试按钮。

## 与 Suspense 的协作

Suspense 抛的是 Promise，不是 Error，所以错误边界不会拦截挂起。但 Promise 被拒绝时，React 会把这次挂起转成错误，交给错误边界。

这就是为什么 Suspense 的数据层需要在 `rejected` 分支主动 `throw error`：如果不抛，而是继续抛 Promise，页面会永远停在 loading，错误边界也永远不会被触发。

组合顺序是错误边界在外、Suspense 在内：

```tsx
<ErrorBoundary fallback={<LoadFailed onRetry={retry} />}>
  <Suspense fallback={<Skeleton />}>
    <Detail id={id} />
  </Suspense>
</ErrorBoundary>
```

顺序反过来的话，错误会先进入 Suspense 的捕获逻辑，而它只认 thenable，遇到 Error 会继续向上抛，最终仍然由外层边界处理，但中间多了一层无意义的尝试。

还有一条细节：`lazy` 加载失败（比如 chunk 请求 404，常见于发版后用户没刷新页面）会抛出错误，这个错误可以被错误边界接住。生产环境因此需要在边界 fallback 里提供「刷新页面」的引导，否则用户会卡在一个永远加载不出来的模块上。

## 监控集成

错误边界的价值和监控是绑在一起的。没有上报，边界只是一个「不白屏」的补丁，问题被藏起来而不是被解决。

上报时至少要带四类信息：

- 错误消息与堆栈。
- `componentStack`，指出出错的组件路径。
- 当前路由与关键业务参数，用于复现。
- 用户标识与版本号，用于判断影响面。

```tsx
componentDidCatch(error: Error, info: React.ErrorInfo) {
  report({
    message: error.message,
    stack: error.stack,
    componentStack: info.componentStack,
    route: location.pathname,
    version: APP_VERSION,
  });
}
```

`componentStack` 的读取要注意两点。第一，生产构建仍会给出组件栈，不是空栈，但会丢失 `_debugSource` 与 owner 信息，打包压缩后函数名可能被改写。第二，它包含的是组件层级，不是文件路径；要定位到具体代码行，需要配合 SourceMap 还原 JavaScript 堆栈。

上报还要做去重。一个渲染错误在并发模式下可能被触发多次，同一个错误重复上报会污染监控数据，通常用「错误消息 + 组件栈首行」做指纹去重。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `static getDerivedStateFromError(error)` | 切换 fallback | 渲染阶段调用，必须纯函数 |
| `componentDidCatch(error, info)` | 上报与记录 | 提交阶段调用，可做副作用 |
| `info.componentStack` | 组件层级栈 | 生产环境仍有，行号需配合 SourceMap |
| `key` 重置 | 强制重建子树 | 简单可靠，会丢失子树状态 |
| `resetKeys` | 条件复位 | 适合路由或查询条件变化时重置 |
| `window.onerror` | 全局同步错误 | 覆盖事件回调与资源加载失败 |
| `unhandledrejection` | 未捕获的 Promise | 覆盖异步链路 |
| `react-error-boundary` | 函数式封装 | 内部仍是类组件，提供 `useErrorBoundary` |

## Demo 简单示例

一个带重置能力的错误边界，配一个会抛错的子组件和两个兜底路径。

```tsx
import React, { useState } from 'react';

type BoundaryProps = {
  children: React.ReactNode;
  fallback: (reset: () => void) => React.ReactNode;
};

class Boundary extends React.Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[boundary]', error.message, info.componentStack);
  }

  reset = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) return this.props.fallback(this.reset);
    return this.props.children;
  }
}

function Broken({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    const data = undefined as unknown as { title: string };
    return <div>{data.title}</div>;
  }
  return <div>内容正常</div>;
}

export function BoundaryDemo() {
  const [broken, setBroken] = useState(true);

  return (
    <div>
      <Boundary
        fallback={(reset) => (
          <div>
            <p>这块内容出错了</p>
            <button onClick={() => { setBroken(false); reset(); }}>修复并重试</button>
          </div>
        )}
      >
        <Broken shouldThrow={broken} />
      </Boundary>

      <button
        onClick={() => {
          throw new Error('事件里的错误，边界接不住');
        }}
      >
        点我抛错
      </button>
    </div>
  );
}
```

第一个按钮触发的是渲染期错误，边界接住并显示 fallback，点击「修复并重试」会同时把数据修好并复位边界。第二个按钮触发的是事件回调错误，边界不会响应，错误直接出现在控制台，可以据此确认边界的能力范围。

## 项目难点与解决方案

### 难点一：错误边界上线后，线上错误量骤降但用户投诉没减少

**现状**：全站包了错误边界，监控里的渲染错误从每天几千条降到几十条，但客服反馈的「页面打不开」并没有减少。

**原因**：边界只接住渲染期错误，事件回调与异步请求的错误依然走 `window.onerror` 与 `unhandledrejection`，而这部分没有接入上报。用户点按钮没反应、列表一直转圈，都属于边界看不见的故障。

**解法**：补齐全局监听，把 `error` 与 `unhandledrejection` 两个事件接入同一套上报；同时在关键交互上补 `try/catch`，给出可读的失败提示。边界负责「不白屏」，全局监听负责「有记录」，两者不能互相替代。

### 难点二：一个图表组件报错，整个数据看板变成错误页

**现状**：看板有六个图表，其中一个因为后端返回了空数组导致渲染异常，结果整页被替换成错误提示，其余五个正常图表也看不到。

**原因**：边界只包在页面最外层，最近边界就是整页。任何子组件抛错都会让整个页面进入 fallback，影响面被放大到最大。

**解法**：把边界下沉到每个图表卡片，卡片内部再接一个边界，fallback 只替换这一张卡片并给出「重新加载」按钮。改造后单卡片故障不影响其他区域，用户仍能完成主要操作。

### 难点三：用户点重试没反应，只能刷新页面

**现状**：错误页提供了重试按钮，点击后重新发请求，但界面依然停在错误提示，用户以为按钮坏了。

**原因**：重试只触发了数据请求，没有复位边界状态。`hasError` 一旦为 `true`，除非组件重建或显式复位，否则一直是 fallback，新的数据根本没有机会渲染。

**解法**：把复位函数通过 fallback 的参数传出去，重试时先复位再请求；或者给边界加 `resetKeys`，把请求参数放进去，参数变化时自动复位。两种方式都要保证「复位」和「重新取数」发生在同一次交互里，缺一个都会让用户觉得按钮无效。

## 面试考点精讲

### 题目1：错误边界能捕获哪些错误，哪些捕获不到，为什么？

**【标准答案】**
> 它只捕获 React 渲染调用栈内同步抛出的错误，事件回调、异步、服务端渲染与自身错误都在能力之外。

① **能捕获的范围**：子组件的渲染函数、生命周期方法、构造函数里抛出的异常，以及 `render` 过程中的参数校验失败。这些错误都发生在 React 主动调用的同步栈里，渲染器可以用 `try/catch` 包住并转交边界。

② **接不住事件回调**：`onClick`、`onChange` 这些回调是在合成事件派发时调用的，已经脱离渲染栈。React 不会把它们的异常交给边界，错误直接冒到 `window.onerror`，页面不白屏但也没有 fallback。

③ **接不住异步**：`setTimeout`、Promise 的 `then`、`async` 函数 `await` 之后的代码都在微任务或宏任务里执行，渲染早就结束了，边界没有机会介入。这类错误要靠 `.catch` 或全局 `unhandledrejection`。

④ **接不住自身与服务端**：边界内部的异常会冒到上一层边界，没有上层就冒到根；服务端渲染没有边界概念，`renderToString` 期间抛错直接让请求失败。这也解释了为什么函数组件做不到：捕获能力绑定在 `getDerivedStateFromError` 与 `componentDidCatch` 两个类组件生命周期上，函数组件没有实例可挂。

**【场景延伸】**
- 面试官问图片加载失败能不能被边界捕获。答：不能，资源加载失败只触发元素的 `error` 事件，不抛异常，需要写 `onError` 换占位图。
- 面试官问懒加载 chunk 404 会怎样。答：`lazy` 会抛出错误，可以被边界接住，fallback 里应引导用户刷新页面。
- 面试官问边界能不能包在 Provider 外层。答：能捕获，但 fallback 会失去 Context，主题与国际化全部失效，通常包在 Provider 内层。

**【追问】**
- 为什么必须用类组件？答：捕获依赖两个生命周期钩子，函数组件没有对应的挂载点，社区方案内部也都是类组件。
- 边界能捕获子组件里 `useEffect` 抛的错吗？答：不能，`useEffect` 在提交后异步执行，已经离开渲染栈。

**【易错】** 认为包了错误边界就覆盖了所有线上错误，实际上它只管渲染期，事件与异步占线上错误的大头。

### 题目2：getDerivedStateFromError 和 componentDidCatch 有什么区别，为什么两个都要实现？

**【标准答案】**
> 前者在渲染阶段切换 fallback，必须是纯函数；后者在提交阶段做副作用，负责上报与记录，两者分工不可互换。

① **调用时机不同**：`getDerivedStateFromError` 在渲染阶段被调用，React 需要它立刻返回状态补丁以便本次渲染就输出 fallback；`componentDidCatch` 在提交阶段调用，此时 DOM 已经更新。

② **能力约束不同**：前者是静态方法，拿不到 `this`，也不能做副作用，只能返回 `{ hasError: true }` 这类补丁；后者是实例方法，可以访问 `this`、可以发请求、可以写日志，接收 `error` 与 `errorInfo` 两个参数。

③ **只实现后者的后果**：界面能恢复，但 fallback 要等下一次渲染才出现，中间会有一帧空白或旧内容，用户感知为闪一下。只实现前者则错误信息留在浏览器里，线上没有任何记录。

④ **两个都实现的收益**：渲染阶段立刻切 fallback 保证体验，提交阶段上报保证可观测。上报时重点取 `errorInfo.componentStack`，它给的是 React 组件层级栈，能直接定位到出错的业务组件，这是普通 JavaScript 堆栈给不了的信息，也是生产环境保留组件栈并配合 SourceMap 定位的原因。

**【场景延伸】**
- 面试官问能不能在 getDerivedStateFromError 里上报。答：不能，它是渲染期纯函数，可能被重复调用，副作用会导致重复上报。
- 面试官问 componentDidCatch 里能不能 setState。答：可以但不必要，会多一次渲染，切换 fallback 应该在前一个钩子里完成。
- 面试官问生产环境组件栈为什么定位不到源码行。答：组件栈本身仍在，但 `_debugSource`/owner 这类开发期信息不生成，打包压缩后函数名可能被改写；要定位到文件行号需配合 SourceMap。

**【追问】**
- 两个钩子都会在每次错误时调用吗？答：是的，一次错误会先走渲染阶段的钩子，提交后再走另一个。
- 边界状态复位后还能再次捕获吗？答：能，复位只是把 `hasError` 改回 `false`，边界仍然在位。

**【易错】** 把上报逻辑写进 `getDerivedStateFromError`，导致同一次错误被重复上报多次。

### 题目3：线上项目的错误边界该怎么分层，用户点重试为什么没反应？

**【标准答案】**
> 按路由、模块、高风险组件三层布置边界，把影响面控制到最小；重试没反应是因为只重新取数、没有复位边界的 `hasError`。

① **分层原则**：路由级保证单页崩溃不影响导航与全局布局，必须包在布局内部；模块级让独立功能区互不牵连，比如每个图表卡片各包一层；高风险组件级针对第三方嵌入与用户配置驱动的渲染单独兜底。

② **fallback 要可操作**：只写「出错了」等于把问题丢给用户。fallback 至少提供重试与返回两个出口，重试要能真正复位状态，返回要能回到一个确定可用的页面。

③ **复位机制**：`hasError` 一旦为真会一直保持，直到组件重建或显式复位。两种做法是用变化的 `key` 强制重建，或用 `resetKeys` 在关键参数变化时复位。前者简单但丢失子树状态，后者精细但需要维护 key 列表。

④ **重试要有意义**：复位只是让组件重新渲染，如果根因还在会立刻再次进入 fallback。所以重试前要处理根因（重新请求、清空脏数据、切换降级数据源），并且给重试次数设上限，连续失败时引导用户走人工通道，而不是让按钮变成无意义的循环。

**【场景延伸】**
- 面试官问边界应该包在 Provider 里面还是外面。答：包在里面，fallback 仍能拿到主题与国际化；包在外面一旦出错，fallback 自身可能因为缺 Context 再次报错。
- 面试官问一个页面要不要包多个边界。答：要，按功能区拆，单个区域故障时其余内容仍可用，这比整页 fallback 的体验好得多。
- 面试官问错误上报如何避免刷量。答：按错误消息加组件栈首行做指纹去重，同一指纹在一个会话内只报一次。

**【追问】**
- 切换路由后上一个页面的错误状态会带到新页面吗？答：不会，路由切换通常卸载旧页面；如果复用了组件实例，需要用 `resetKeys` 绑定路由参数复位。
- 边界能嵌套多少层？答：没有硬限制，但层数越多 fallback 组合越复杂，三层足够覆盖绝大多数场景。

**【易错】** 重试按钮只重新请求数据，不复位边界状态，界面永远停在 fallback，用户以为功能坏了。

## 参考文档

- [React 官方文档：捕获渲染错误](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [React 官方文档：componentDidCatch](https://react.dev/reference/react/Component#componentdidcatch)
- [React 官方文档：getDerivedStateFromError](https://react.dev/reference/react/Component#static-getderivedstatefromerror)
- [react-error-boundary 文档](https://github.com/bvaughn/react-error-boundary)
- [MDN：Window error 事件](https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event)
- [MDN：unhandledrejection 事件](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [React 16 发布说明：错误边界](https://legacy.reactjs.org/blog/2017/07/26/error-handling-in-react-16.html)

## 总结

错误边界是一道渲染期止损线，能接住子组件在渲染、生命周期、构造函数里抛出的同步错误，接不住事件回调、异步、服务端渲染和它自己。这条边界不是实现缺陷，而是捕获能力绑定在类组件生命周期上的必然结果。

工程上要按路由、模块、高风险组件三层布置，让故障影响面与业务边界对齐；fallback 必须可操作，重试要同时做「复位」与「处理根因」两件事。

边界负责不白屏，全局监听负责有记录，两者缺一不可。只做前者，问题被藏起来；只做后者，用户看到的是白屏加一条日志。
