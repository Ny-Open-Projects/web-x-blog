# 深入前端: React18架构-React源码的包结构与调试入口

## 纲要

- **四个包各管一段**：`react` 只有 20 个文件 311 KB，放组件与钩子的「配方」；`react-dom` 有 32 个文件 4408 KB，放把配方落到网页上的全部实现；`scheduler` 只有 17 个文件 91 KB，只管什么时候把时间片交给别人。版本是 `react` 18.3.1、`react-dom` 18.3.1、`scheduler` 0.23.2
- **入口分支**：`react-dom` 的导出表有八个键，`.`、`./client`、`./server`、`./server.browser`、`./server.node` 等，`./server` 再按运行环境分浏览器与 Node 两个文件；`react` 的 `.` 条件里还有一个只给服务端组件用的分支
- **入口有门禁**：`createRoot` 从 `react-dom` 里导入时开发版会报错，因为 `react-dom/client.js` 只有 619 字节，它做的事就是在调用前把一个内部标记置为真
- **首次渲染的调用链**：`createRoot` 到 `ReactDOMRoot.prototype.render` 到 `updateContainer` 到 `scheduleUpdateOnFiber` 到 `ensureRootIsScheduled`，然后跨出 JavaScript 的同步调用，由调度器的消息通道回来进 `performConcurrentWorkOnRoot`，七个工作单元后进 `commitRoot`
- **首次渲染不等于并发渲染**：调用栈里渲染循环是 `workLoopSync`，车道位图是 16，也就是默认车道；点击更新更直接，整个渲染在事件回调里同步完成，调用栈里根本没有调度器
- **断点该打在哪**：八个函数的声明行，首次渲染八个全中，点击更新命中五个，卸载命中六个；工作单元的遍历顺序是 根、App、div、h1、p、p、button，点击更新重复同样的七个，卸载只剩根一个
- **口径**：容器内 Chromium 149.0.7827.53 加载 npm 包里的开发版产物，静态取证读的是 `cjs` 目录下的文件，动态取证用的是 `umd` 目录下的同一版本，示例代码为自建最小复现，不代表仓库源码

---

读 React 源码最常见的挫败感来自两个问题：一打开仓库有几十个包，不知道该进哪一个；好不容易找到 `createRoot`，往下跟几层就跟丢了，因为调用链在中途跳出去了。这一篇只解决这两件事。素材是 npm 上的三个包，`react` 18.3.1、`react-dom` 18.3.1、`scheduler` 0.23.2，它们里面的开发版产物就是源码去掉类型标注之后的样子，带完整的函数名与注释。静态部分读的是 `cjs` 目录，`react-dom.development.js` 一个文件 29923 行；动态部分把 `umd` 目录的文件加载进 Chromium 149.0.7827.53，在真实的行号上下断点，记录首次渲染、一次点击更新与一次卸载时每个断点的调用栈。本篇只讲包的边界、入口与怎么把断点下对，不展开 Fiber 字段与 lane 语义。

## 四个包的边界

先看三个包的体积与依赖，数字来自容器里对 `node_modules` 的统计：

| 包 | 文件数 | 总体积 | 运行时依赖 | 对等依赖 | 导出表的键 |
|---|---|---|---|---|---|
| `react` 18.3.1 | 20 | 311 KB | `loose-envify` | 无 | 4 个 |
| `react-dom` 18.3.1 | 32 | 4408 KB | `loose-envify`、`scheduler` | `react` | 8 个 |
| `scheduler` 0.23.2 | 17 | 91 KB | `loose-envify` | 无 | 没有导出表 |

三个包加上源码仓库里的 `react-reconciler`，职责正好分成四段。`react-reconciler` 没有单独发布到 npm，它的代码在构建时被打了进 `react-dom`，所以在 `node_modules` 里找不到它，只能从 `react-dom` 的文件里读。

| 包 | 负责什么 | 不负责什么 |
|---|---|---|
| `react` | `createElement`、`useState` 这类钩子的实现、`Component` 与 `PureComponent`、`Children`、`Fragment` 等符号 | 任何与网页、节点、渲染时机有关的事 |
| `react-reconciler` | Fiber 的构造、`beginWork` 与 `completeWork`、车道、提交的三个子阶段 | 调度器的队列与堆，网页节点的操作 |
| `scheduler` | 一个按过期时间排的小顶堆、让出主线程的规则、用消息通道回到主线程 | 任何 React 的概念，它不知道 Fiber 是什么 |
| `react-dom` | 把协调器的指令翻译成节点操作、事件系统、`createRoot` 与 `hydrateRoot`、服务端渲染的四个入口 | 钩子的语义 |

依赖方向是单向的：`react-dom` 依赖 `react` 与 `scheduler`，`react` 与 `scheduler` 互不依赖。`scheduler` 的对等依赖一栏是空的，它的包配置里连 `exports` 字段都没有，这正是它能被单独拿出来跑的原因。

体积上的反差值得记一下。`react` 的开发版通用模块文件 109931 字节，压缩后的生产版只有 10751 字节；`react-dom` 的开发版通用模块文件 1080227 字节，生产版 131835 字节，差八倍多。读源码要读开发版，它保留了 `warn` 与 `error` 的分支与注释；看线上行为要想生产版，那些检查一个都不在。

## 产物的环境分支

每个包的 `package.json` 里有一张导出表，Node 与打包工具靠它决定「导入这个路径时给哪个文件」。`react-dom` 的八个键是 `.`、`./client`、`./server`、`./server.browser`、`./server.node`、`./profiling`、`./test-utils`、`./package.json`。

其中 `.` 直接指向 `index.js`，`./client` 指向 `client.js`。`./server` 是唯一一个带条件的键：`deno`、`worker`、`browser` 三个条件指向 `server.browser.js`，其余情况指向 `server.node.js`。这解释了为什么服务端渲染的包在同一台机器上会有两套行为，浏览器端与 Node 端用的不是同一个文件。

`react` 的导出表只有四个键，但 `.` 也带条件：`react-server` 条件指向入口 `react.shared-subset.js`，只有 218 字节，它转发的开发版子集文件是 501 字节，其余情况指向完整的 `index.js`。`react-server` 是给服务端组件的运行时用的，里面只保留了组件与钩子的外壳。

文件层面还有三组平行的产物。`cjs` 目录给 Node 与打包工具用，`umd` 目录给直接用 `script` 标签加载的页面用，同一个文件名在两个目录下各有一份，行号差十行，因为通用模块版本外面多包了一层启动代码。本篇静态取证用的行号来自 `cjs` 目录，下断点用的行号来自 `umd` 目录，两者相差恰好十。第三个轴是开发版、生产版、性能分析版，文件名里分别是 `development`、`production.min`、`profiling.min`。

`client.js` 只有 619 字节，核心逻辑如下（`hydrateRoot` 也有同样的置标记包装，这里省略）：

```js
var m = require('react-dom');
if (process.env.NODE_ENV === 'production') {
  exports.createRoot = m.createRoot;
  exports.hydrateRoot = m.hydrateRoot;
} else {
  var i = m.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  exports.createRoot = function (c, o) {
    i.usingClientEntryPoint = true;
    try {
      return m.createRoot(c, o);
    } finally {
      i.usingClientEntryPoint = false;
    }
  };
}
```

生产版只是转发。开发版在调用前后把一个内部标记置真再置假，而在 `react-dom.development.js` 的第 29848 行，从 `react-dom` 主入口导出的那个 `createRoot` 会检查这个标记，不为真就打印一条错误，意思是你从不受支持的路径导入了 `createRoot`，应该从 `react-dom/client` 导入。所以这个报错不是在劝你讲究写法，两个入口在开发版里走的是不同的包装函数，最后都调用第 29382 行那个真正的 `createRoot`。

```mermaid
flowchart LR
    U["应用代码"] -->|"import { createRoot } from 'react-dom/client'"| C["client.js<br/>置标记后转发"]
    U -->|"import { createRoot } from 'react-dom'"| W["第 29848 行的包装函数<br/>开发版检查标记并报错"]
    C --> R["第 29382 行 createRoot"]
    W --> R
    R --> CC["createContainer 造出 FiberRoot"]
    R --> E["listenToAllSupportedEvents<br/>在容器上挂事件监听"]
    R --> O["返回 ReactDOMRoot 实例"]
```

## 从 createRoot 到首次渲染

`createRoot` 做三件事，源码在第 29382 行往下：校验容器、调用第 28821 行的 `createContainer` 造出一个 Fiber 根、在容器上挂好全部支持的事件监听，最后返回一个 `ReactDOMRoot` 实例。这个实例只有一个字段 `_internalRoot`。

调用 `root.render(element)` 进入的是第 29320 行构造函数的原型上的 `render` 方法，它把参数原样交给第 28847 行的 `updateContainer`。`updateContainer` 是整条链上最重要的一站，所有更新都从这里进入协调器，不管是首次渲染、setState、还是卸载时传入 `null`。它依次做五件事：

| 步骤 | 函数 | 行号 | 做什么 |
|---|---|---|---|
| 一 | `requestEventTime` | 25414 | 取一个时间戳，后面计算过期用 |
| 二 | `requestUpdateLane` | 25430 | 根据当前事件的优先级挑一条车道 |
| 三 | `createUpdate` 加 `enqueueUpdate` | 14559 起的更新队列相关函数 | 造一个更新对象，挂到根的更新队列上 |
| 四 | `scheduleUpdateOnFiber` | 25513 | 在根上标记这条车道有待处理的工作 |
| 五 | `ensureRootIsScheduled` | 25612 | 决定用哪个调度器优先级、排一个任务 |

第四步与第五步在源码里是同一个函数体，`scheduleUpdateOnFiber` 在第 25570 行调用 `ensureRootIsScheduled`。后者先调用 `markStarvedLanesAsExpired` 看有没有车道被饿太久，再调用 `getNextLanes` 选出接下来要渲染的车道，然后用 `lanesToEventPriority` 把车道映射成调度器的五档优先级之一，最后在第 25690 行附近调用调度器的 `unstable_scheduleCallback`，回调是 `performConcurrentWorkOnRoot`。

到这里，同步的调用栈就结束了。容器里的断点记录证实了这一点：首次渲染时 `ensureRootIsScheduled` 被调用三次，而 `performConcurrentWorkOnRoot` 是从另一个调用栈里进来的，它的外层依次是 `workLoop`、`flushWork`、`performWorkUntilDeadline`，这三个都是调度器包里的函数，最外层是浏览器的消息事件。两个调用栈之间没有嵌套关系，中间隔了一次让出主线程。

```mermaid
sequenceDiagram
    participant A as 应用代码
    participant D as react-dom
    participant S as scheduler
    participant B as 浏览器消息通道
    A->>D: createRoot(container)
    D-->>A: ReactDOMRoot 实例
    A->>D: root.render(element)
    D->>D: updateContainer，28847 行
    D->>D: scheduleUpdateOnFiber，25513 行
    D->>D: ensureRootIsScheduled，25612 行
    D->>S: unstable_scheduleCallback(回调)
    S-->>B: postMessage
    Note over A: 同步调用栈在此结束
    B->>S: performWorkUntilDeadline
    S->>D: performConcurrentWorkOnRoot，25731 行
    D->>D: performUnitOfWork 七次
    D->>D: commitRoot，26712 行
```

## 首次渲染不等于并发渲染

断点记录里最出乎意料的一条是首次渲染的调用栈：

```text
performUnitOfWork < workLoopSync < renderRootSync < performConcurrentWorkOnRoot
  < workLoop < flushWork < performWorkUntilDeadline
```

函数名里有 `Concurrent`，但它里面调用的渲染循环是 `workLoopSync`。对照第 26502 行与第 26579 行的两个循环，区别只有一处：

```js
function workLoopSync() {
  // Already timed out, so perform work without checking if we need to yield.
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

function workLoopConcurrent() {
  // Perform work until Scheduler asks us to yield
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

首次渲染走的是上面那个，不检查是否该让出。另一个断点实验在 `renderRootSync` 的入口读到了这次渲染的车道位图，值是 16，也就是默认车道。原因在 `performConcurrentWorkOnRoot` 里：它先判断这次要渲染的车道里有没有阻塞型车道，有就用同步循环，没有才用可中断的循环。`root.render` 这种在普通位置发起的更新默认落在默认车道上，属于阻塞型，所以虽然经过了调度器派发，渲染本身是一口气做完的。只有放进 `startTransition` 的更新才走可中断的循环，那次实验里读到的车道位图是 64。

点击更新的路径更短。断点记录里完全没有 `performConcurrentWorkOnRoot`，调用栈是这样的：

```text
scheduleUpdateOnFiber < dispatchSetState < onClick < callCallback < invokeGuardedCallbackDev
  < executeDispatch < processDispatchQueue < dispatchEventsForPlugins
  < batchedUpdates < dispatchEventForPluginEventSystem

performUnitOfWork < workLoopSync < renderRootSync < performSyncWorkOnRoot < flushSyncCallbacks < (anonymous)
```

点击事件的优先级是同步车道，`scheduleUpdateOnFiber` 的尾部有一个分支专门处理这种情况：车道是同步的、当前没有在进行渲染、不在批量更新里，就当场把同步工作做完。所以点击引起的渲染在事件回调里同步完成，不经过调度器，不跨任务。

卸载的路径是被 `flushSync` 包起来的。`ReactDOMRoot.prototype.unmount` 先把自己的 `_internalRoot` 置空，再调用 `flushSync`，里面调用 `updateContainer(null, ...)`。断点记录里 `updateContainer` 的外层是一个匿名函数，再外层是 `flushSync`，然后才是 `unmount`。

## 断点该打在哪

八个断点，三个阶段，命中次数如下：

| 函数 | `cjs` 行号 | `umd` 行号 | 断点实际落点 | 首次渲染 | 点击更新 | 卸载 |
|---|---|---|---|---|---|---|
| `createRoot` | 29382 | 29392 | 29393 行第 4 列 | 1 | 0 | 0 |
| `updateContainer` | 28847 | 28857 | 28859 行第 6 列 | 1 | 0 | 1 |
| `scheduleUpdateOnFiber` | 25513 | 25523 | 25524 行第 4 列 | 1 | 1 | 1 |
| `ensureRootIsScheduled` | 25612 | 25622 | 25623 行第 36 列 | 3 | 3 | 3 |
| `performConcurrentWorkOnRoot` | 25731 | 25741 | 25743 行第 6 列 | 1 | 0 | 0 |
| `performUnitOfWork` | 26586 | 26596 | 26600 行第 29 列 | 7 | 7 | 1 |
| `beginWork` | 21555 | 21565 | 21567 行第 25 列 | 7 | 7 | 1 |
| `commitRoot` | 26712 | 26722 | 26725 行第 37 列 | 1 | 1 | 1 |

页面是一个根下面挂着 `App`，`App` 渲染一个 `div`，里面是一个 `h1`、两个 `p` 与一个带点击处理的 `button`。

断点实际落点与声明行有偏差，因为函数声明那一行往往没有可执行的位置，调试器会往后挪到第一条语句。八个断点里偏差最大的是 `ensureRootIsScheduled`，落到了下一行的第 36 列。下断点时按行号给就行，落点以调试器回报的为准。

`performUnitOfWork` 每命中一次就是一个工作单元。在断点处读 `unitOfWork.type`，首次渲染的顺序是：

```text
根（类型标记为 tag3） > App > div > h1 > p > p > button
```

七个单元，深度优先，父节点先于子节点。点击更新把同样的七个又走了一遍，因为 `App` 的状态变了，整棵树从 `App` 往下重新渲染。卸载只有一个单元，根本身，因为给根传入 `null` 之后只需要把根的子节点标记为删除。卸载完成后容器的 `innerHTML` 长度是 0。

`ensureRootIsScheduled` 每个阶段都是三次。它不只在调度更新时被调用，渲染循环每次让出之后、提交结束之后都会再调一次，确认没有遗漏的工作。看到它命中多次是正常的，不是重复调度。

```mermaid
flowchart TD
    A["在页面里加载 umd 开发版"] --> B["启用调试器，记下脚本编号"]
    B --> C["按行号下八个断点"]
    C --> D{"哪个断点先停"}
    D -->|createRoot| E["同步阶段开始<br/>跟到 ensureRootIsScheduled 为止"]
    D -->|performConcurrentWorkOnRoot| F["调度器阶段开始<br/>看外层是不是 performWorkUntilDeadline"]
    D -->|performUnitOfWork| G["读 unitOfWork.type<br/>记下遍历顺序"]
    D -->|commitRoot| H["提交阶段<br/>看外层是 finishConcurrentRender 还是 performSyncWorkOnRoot"]
    E --> D
    F --> D
    G --> D
    H --> I["resume，等下一个断点"]
    I --> D
```

## 源码版本与行为的对应

同一行代码在不同版本里行为不同，读源码前先确认三件事。

第一，版本号要三个包一起看。`react-dom` 18.3.1 的包配置里对 `scheduler` 的依赖是 `^0.23.2`，对 `react` 的对等依赖是 `^18.3.1`。调度器是 0 点几的版本，次版本号一变就可能有行为差异，它让出主线程、再回到主线程的方式是调度器自己的实现细节，`react` 的版本号看不出来。本篇读的 0.23.2 用的是消息通道，源码注释写明理由是避开定时器的 4 毫秒钳制。

第二，确认读的是开发版。线上出现的行为要用 `production.min` 对照，尤其是警告类的问题，生产版里这些分支被整段去掉了。

第三，确认导入路径与导出表。`react-dom` 与 `react-dom/client` 是两个键，`react-dom/server` 按环境分成两个文件。遇到「同一个函数在两处行为不一样」，先查导出表。

## 一套读源码的方法

把上面的步骤收成一个可以重复的流程。

先定边界。要读的问题属于哪个包：钩子的语义在 `react`，渲染时机在 `scheduler`，Fiber 的结构与提交在 `react-dom` 的文件里。定了包再打开对应的 `cjs` 开发版文件，全篇搜函数声明，行号一次记全。

再定入口。入口永远是导出表最靠外的那一层：`createRoot`、`hydrateRoot`、`flushSync`、`unstable_batchedUpdates`、服务端的 `renderToString`。从入口往下跟，每一站记三样东西：函数名、行号、它调用的下一站。

然后找断点。断点只下在「阶段交界」上：进入调度器之前、从调度器回来之后、每个工作单元、提交。交界找对了，八个断点就能把三个阶段分开。

最后验证。读出来的结论要用断点记录对照，调用栈对不上就是读错了。本篇里「首次渲染走同步循环」这一条，源码读十遍也不如有一次断点记录来得确定。

## API 速览

| 入口或函数 | 所在包 | `cjs` 行号 | 作用 |
|---|---|---|---|
| `createRoot(container, options)` | `react-dom` | 29382 | 造 Fiber 根、挂事件监听、返回根实例 |
| `ReactDOMRoot.prototype.render(children)` | `react-dom` | 29320 起 | 转调 `updateContainer` |
| `ReactDOMRoot.prototype.unmount()` | `react-dom` | 29320 起 | `flushSync` 里调 `updateContainer(null)` |
| `updateContainer(element, container, ...)` | `react-dom` | 28847 | 所有更新的统一入口 |
| `scheduleUpdateOnFiber(root, fiber, lane, eventTime)` | `react-dom` | 25513 | 标记车道、触发调度 |
| `ensureRootIsScheduled(root, currentTime)` | `react-dom` | 25612 | 选车道、映射优先级、排调度器任务 |
| `performConcurrentWorkOnRoot(root, didTimeout)` | `react-dom` | 25731 | 调度器回调的入口 |
| `performUnitOfWork(unitOfWork)` | `react-dom` | 26586 | 处理一个 Fiber，进 `beginWork` |
| `commitRoot(root, ...)` | `react-dom` | 26712 | 提交入口 |

```js
// 片段：client 是已建立的 CDP 会话。按脚本编号下断点，行号来自 umd 开发版，从 0 起算
await client.send('Debugger.enable');
let scriptId = null;
client.on('Debugger.scriptParsed', e => { if (e.url.endsWith('react-dom.development.js')) scriptId = e.scriptId; });
// 页面加载完、脚本编号拿到之后
const r = await client.send('Debugger.setBreakpoint', { location: { scriptId: scriptId, lineNumber: 26595, columnNumber: 2 } });
console.log(r.actualLocation); // 调试器回报的实际落点
```

## Demo 简单示例

一个最小的页面与一段下断点的脚本，跑出来的就是本篇的断点记录。页面只定义组件，不自己调用 `createRoot`，这样断点可以在渲染之前下好：

```html
<div id="root"></div>
<script src="/react.development.js"></script>
<script src="/react-dom.development.js"></script>
<script>
function App() {
  const [n, setN] = React.useState(0);
  return React.createElement('div', null,
    React.createElement('h1', null, 'count ' + n),
    React.createElement('p', null, 'first'),
    React.createElement('p', null, 'second'),
    React.createElement('button', { id: 'inc', onClick: () => setN(n + 1) }, 'inc'));
}
window.__App = App;
</script>
```

下断点与记录调用栈：

```js
const BP = {
  createRoot: 29392, updateContainer: 28857, scheduleUpdateOnFiber: 25523, ensureRootIsScheduled: 25622,
  performConcurrentWorkOnRoot: 25741, performUnitOfWork: 26596, beginWork: 21565, commitRoot: 26722,
};
const hits = {}, stacks = {}; // client、page、scriptId 由已建立的 CDP 会话提供
let phase = 'first render';
client.on('Debugger.paused', async e => {
  const top = e.callFrames[0];
  const key = phase + ' / ' + top.functionName;
  hits[key] = (hits[key] || 0) + 1;
  if (!stacks[key]) stacks[key] = e.callFrames.map(f => f.functionName || '(anonymous)').join(' < ');
  client.send('Debugger.resume');
});
for (const [name, line] of Object.entries(BP)) {
  await client.send('Debugger.setBreakpoint', { location: { scriptId, lineNumber: line - 1, columnNumber: 2 } });
}
await page.evaluate(() => {
  window.__root = ReactDOM.createRoot(document.getElementById('root'));
  window.__root.render(React.createElement(window.__App));
});
```

容器里的输出，三个阶段的命中次数：

```text
breakpoints bound (actual line:column): createRoot -> 29393:4 | updateContainer -> 28859:6 | scheduleUpdateOnFiber -> 25524:4 | ensureRootIsScheduled -> 25623:36 | performConcurrentWorkOnRoot -> 25743:6 | performUnitOfWork -> 26600:29 | beginWork -> 21567:25 | commitRoot -> 26725:37
first render / createRoot 1, updateContainer 1, scheduleUpdateOnFiber 1, ensureRootIsScheduled 3, performConcurrentWorkOnRoot 1, performUnitOfWork 7, beginWork 7, commitRoot 1
click update / scheduleUpdateOnFiber 1, ensureRootIsScheduled 3, performUnitOfWork 7, beginWork 7, commitRoot 1
unmount / updateContainer 1, scheduleUpdateOnFiber 1, ensureRootIsScheduled 3, performUnitOfWork 1, beginWork 1, commitRoot 1
performUnitOfWork order, first render: tag3 > App > div > h1 > p > p > button
performUnitOfWork order, unmount: tag3
versions: react 18.3.1, react-dom 18.3.1, Chrome/149.0.7827.53
```

## 项目难点与解决方案

**难点一：按地址下的断点一个都不命中。** 第一版脚本在页面加载前按地址正则下断点，等了三轮都是零命中。原因是我给脚本文件起的访问路径与真实文件名不一致，正则匹配的是后者。解决：页面加载完之后从「脚本已解析」事件里取脚本编号，按编号下断点；下断点之前不要触发渲染。

**难点二：断点要在渲染之前下好。** 页面如果在加载时就调用 `createRoot`，等脚本从外部下好断点，首次渲染已经过去了。解决：页面只定义组件，由外部脚本在下完断点之后调用 `createRoot` 与 `render`。

**难点三：两个目录的行号差十。** 静态取证读的是 `cjs` 目录，通用模块版本多包了一层启动代码。解决：在两个文件里各搜一遍函数声明，确认偏移量恒为十，正文里两套行号并列给出。

**难点四：`react-reconciler` 在 npm 里找不到。** 按四个包去读源码，`node_modules` 里只有三个。解决：确认它没有单独发布，构建时被打进 `react-dom`，正文写明这一点，避免读者去找一个不存在的包。

**难点五：函数名有 `Concurrent` 但循环是同步的。** 首次渲染的调用栈里 `performConcurrentWorkOnRoot` 下面是 `workLoopSync`，与名字的暗示相反。解决：在渲染入口的断点处读车道位图，首次渲染是 16，过渡更新是 64，把分支条件写进正文。

## 面试考点精讲

### 题目1：React 为什么拆这么多包

【标准答案】
① 职责不同，变化的原因不同。`react` 只有 311 KB、20 个文件，放的是组件与钩子的实现，不含任何与网页相关的代码；`react-dom` 有 4408 KB、32 个文件，是把协调结果落到网页上的实现；`scheduler` 只有 91 KB、17 个文件，只管什么时候把主线程让出去，不知道 Fiber 是什么。
② 依赖是单向的。`react-dom` 依赖 `react` 与 `scheduler`，后两者互不依赖，`scheduler` 连对等依赖都没有。所以调度器可以单独拿出来跑，别的框架也可以只换掉 `react-dom` 这一层，比如渲染到原生节点或画布。
③ 包配置里的导出表承担环境分支。`react-dom` 有八个导出键，`./server` 按环境分成浏览器与 Node 两个文件，`./client` 是一个单独的文件；`react` 的主入口在 `react-server` 条件下指向只有 218 字节的入口文件，它转发到 501 字节的开发版子集。
④ 第四个包 `react-reconciler` 没有单独发布，构建时被打进了 `react-dom`，所以在依赖目录里找不到，读 Fiber 相关的代码要去 `react-dom` 的文件里找。
⑤ 开发版与生产版是两套产物。`react-dom` 的开发版通用模块文件 1080227 字节，生产版 131835 字节，差八倍多，警告与检查只在开发版里存在。

【场景延伸】
- 要给列表加虚拟滚动或者自己写一个渲染器：只替换 `react-dom` 这一层，钩子与协调器不动，`react-reconciler` 的代码在 `react-dom` 的文件里可以直接对照着读。
- 线上出现一个只在开发环境复现的问题：先看它是不是来自开发版的检查分支，生产版把这些分支整段去掉了，所以线上不出现不代表问题不存在。

【追问】
- 问：`createRoot` 应该从哪个路径导入？答：`react-dom/client`。从 `react-dom` 主入口导入时，开发版会报一条「不受支持」的错误。实测原因在 `client.js` 这个 619 字节的文件里，它在调用前把一个内部标记置真，主入口的那个包装函数会检查这个标记，两个入口最后调用的都是第 29382 行的同一个 `createRoot`。
- 问：`scheduler` 为什么是 0 点几的版本？答：它被 `react-dom` 以 `^0.23.2` 的范围依赖，次版本号一变就可能有行为差异，而它回到主线程用哪种机制是它自己的实现细节。本篇读的 0.23.2 用的是消息通道，注释写的理由是避开定时器的 4 毫秒钳制。读调度器的源码要先确认版本，不能用 `react` 的版本号去推断它的行为。

【易错】
把 `react` 当成「React 的全部」。它只有 311 KB，里面没有 `createRoot`、没有 Fiber、没有调度，只有 `createElement` 与钩子。面试里说「React 的源码」要讲清指的是哪个包，渲染相关的内容几乎都在 `react-dom` 那 4408 KB 里。

### 题目2：读源码该从哪个入口进

【标准答案】
① 从导出表最外层的入口进。客户端渲染是 `createRoot`，它在 `cjs` 开发版的第 29382 行，做三件事：校验容器、调用第 28821 行的 `createContainer`、挂事件监听，最后返回只有一个 `_internalRoot` 字段的根实例。
② 所有更新都汇到 `updateContainer`，第 28847 行。`root.render`、状态更新、卸载时传入 `null`，最后都进这里。它取事件时间、挑车道、把更新对象挂上队列，然后进第 25513 行的 `scheduleUpdateOnFiber`。
③ 调度在第 25612 行的 `ensureRootIsScheduled` 完成。它先处理被饿太久的车道，再选车道、把车道映射成调度器的五档优先级之一，排一个任务，回调是第 25731 行的 `performConcurrentWorkOnRoot`。到这里同步调用栈结束。
④ 断点只下在阶段交界上。八个函数就够：`createRoot`、`updateContainer`、`scheduleUpdateOnFiber`、`ensureRootIsScheduled`、`performConcurrentWorkOnRoot`、`performUnitOfWork`、`beginWork`、`commitRoot`。实测首次渲染八个全中，点击更新命中五个。
⑤ 读出来的结论要用断点记录验证。比如首次渲染的调用栈里有 `workLoopSync`，说明它虽然经过调度器派发，渲染本身是不可中断的，车道位图是 16；点击更新则完全在事件回调里同步完成，调用栈里没有调度器。

【场景延伸】
- 排查一次多余的渲染：在 `performUnitOfWork` 下断点，读每次的 `unitOfWork.type`，看哪个组件被多走了一遍，再往上看是哪一次更新触发的。
- 排查一个更新没有生效：在 `scheduleUpdateOnFiber` 下断点，先确认调度有没有发生；再在 `commitRoot` 下断点，确认有没有提交。两处都停了就是提交之后的问题，比如副作用清理把状态改了回去。

【追问】
- 问：为什么首次渲染的函数叫 `performConcurrentWorkOnRoot`，里面却是同步循环？答：这个函数先判断本次渲染的车道里有没有阻塞型车道，有就用不检查让出的 `workLoopSync`，没有才用 `workLoopConcurrent`。`root.render` 默认落在默认车道上，属于阻塞型。实测首次渲染的车道位图是 16，放进 `startTransition` 的更新是 64，走的才是可中断的循环。
- 问：`ensureRootIsScheduled` 为什么每个阶段命中三次？答：它不只在调度更新时被调用，渲染循环每次让出之后、提交结束之后都会再调一次，确认没有遗漏的工作。看到多次命中是正常的，不是重复调度造成的性能问题。

【易错】
从 `beginWork` 开始读源码。它是渲染循环里最核心也最深的一站，第 21555 行往下有上千行，从这里进去很快就会在 Fiber 的字段里迷路。正确的顺序是先沿着入口把三个阶段的交界走一遍，知道每个阶段从哪里开始、到哪里结束，再进 `beginWork`。

### 题目3：怎么确认自己读的源码和跑的是同一份行为

【标准答案】
① 版本号三个包一起看。`react`、`react-dom` 是 18.3.1，`scheduler` 是 0.23.2，`react-dom` 对调度器的依赖范围是 `^0.23.2`。调度器的次版本号一变就可能有行为差异，回到主线程用哪种机制就是它自己的实现细节。
② 确认读的是开发版。本篇读的 `react-dom.development.js` 有 29923 行，生产版把它压成了 131835 字节的文件，警告与检查整段不在。线上的行为要拿生产版对照。
③ 确认导入路径与导出表。`react-dom` 与 `react-dom/client` 是两个键，`react-dom/server` 按环境分成两个文件。同一个函数在两处行为不一样时先查导出表，`client.js` 置标记的例子就是这么找到的。
④ 注意目录带来的行号差。`cjs` 目录与 `umd` 目录各有一份同名文件，行号恒差十，因为通用模块版本多了一层启动代码。读源码记的行号要注明是哪个目录的。
⑤ 用断点记录做最终验证。读出来的调用链与断点拿到的调用栈逐层对照，对不上的地方就是读错或者版本不一致的地方。本篇的八个断点落点都由调试器回报，与声明行有偏差的以回报为准。

【场景延伸】
- 升级依赖之后行为变了：先把两个版本的开发版文件各搜一遍对应的函数，对比函数体，再在页面上用断点确认新版本实际走的是哪条分支。
- 依赖装了两个版本的 `scheduler`：`react-dom` 用的是它自己依赖的那一份，单独装在项目顶层的另一份不会被用到，断点按地址或脚本编号下的时候要看清落在哪个文件上。

【追问】
- 问：只装了 `react` 与 `react-dom`，`scheduler` 是从哪里来的？答：它是 `react-dom` 的运行时依赖，装 `react-dom` 时被一起装进依赖目录。它没有被打进 `react-dom` 的文件里，而是作为独立的包被引用，所以断点下在调度器的函数上时要找它自己的文件，那个文件只有 634 行。
- 问：`react-dom` 的通用模块版本和模块版本行号差十，怎么确定是恒定的？答：在两个文件里各搜一遍函数声明，逐个对比。本篇对比了八个函数，`cjs` 的行号加十全部对得上，说明偏移只来自文件开头多出来的那段启动代码。

【易错】
拿网上的文章里的行号直接去下断点。行号只对某一个文件的某一个版本有效，换一个目录、换一个版本就全变了。正确做法是按函数名搜当前文件的声明行，再让调试器回报实际落点。

## 参考文档

- https://react.dev/reference/react-dom/client/createRoot
- https://www.npmjs.com/package/react-dom/v/18.3.1
- https://unpkg.com/react-dom@18.3.1/cjs/react-dom.development.js
- https://unpkg.com/scheduler@0.23.2/cjs/scheduler.development.js
- https://github.com/facebook/react/tree/v18.3.1/packages
- https://nodejs.org/api/packages.html
- https://chromedevtools.github.io/devtools-protocol/tot/Debugger/
- https://pptr.dev/api/puppeteer.cdpsession

## 总结

React 的源码按职责分成三层，`react` 放钩子与组件的实现，`react-dom` 放把协调结果落到网页上的全部实现，`scheduler` 只管让出与回到主线程；题目里的第四个包 `react-reconciler` 没有单独发布，被打进了 `react-dom`。入口靠导出表分支，`createRoot` 要从 `react-dom/client` 导入，那个入口只有 619 字节，作用是在调用前置一个内部标记。读的路线是从 `createRoot` 沿 `updateContainer`、`scheduleUpdateOnFiber`、`ensureRootIsScheduled` 走到调度器，同步调用栈到此结束，再从 `performConcurrentWorkOnRoot` 回来，经过工作单元循环进 `commitRoot`。断点只需要八个，下在阶段交界上，落点以调试器回报为准。两个实测结论要记住：首次渲染经过调度器派发但走的是不可中断的同步循环，车道位图是 16；点击引起的更新在事件回调里同步完成，调用栈里没有调度器。
