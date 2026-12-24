# 深入前端: React18-useMemo 与 useCallback 的收益判据

> 这两个 Hook 是最容易被无脑加上的，也是最容易被误解的。它们不是「性能优化开关」，而是两个有明确成本的缓存原语。本文给出两条判据：计算是否昂贵，引用是否被下游消费。只有命中其中一条，缓存才有正收益；都不命中时，加它只会让代码更难读。

## 纲要

- 两个 API 是同一个机制
  - `useMemo` 缓存值
  - `useCallback` 缓存函数
  - 两者可以互相改写
- 收益的两个来源
  - 省下重复计算
  - 保住引用相等
- 判据一：计算成本
  - 什么样的计算值得缓存
  - 首次渲染的额外开销
- 判据二：引用是否被消费
  - `React.memo` 的浅比较
  - 依赖数组里的函数
  - Context value 的稳定性
- 缓存的代价
  - 内存占用与依赖维护
  - 语义不保证
- 常见误用清单
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 两个 API 是同一个机制

`useMemo` 接收一个工厂函数和依赖数组，依赖不变时直接返回上次的结果；`useCallback` 接收一个函数和依赖数组，依赖不变时返回上次的函数引用。后者完全可以由前者实现：

```tsx
// 这两行等价
const handleSave = useCallback(() => save(id), [id]);
const handleSave = useMemo(() => () => save(id), [id]);
```

差异只在返回值形态。`useMemo` 的工厂函数在依赖变化时被调用，返回值被缓存；`useCallback` 缓存的就是传入的那个函数本身，不需要再包一层。理解这层等价关系，就不会把它们当成两个独立的知识点去背。

最常见的入门例子是计算二倍：

```tsx
const [count, setCount] = useState(0);
const doubleCount = useMemo(() => {
  return count * 2;
}, [count]);
```

然后演示了一个真实的失败：依赖数组漏了 `count`，点击按钮界面毫无反应。这个失败很有价值，它说明 `useMemo` 不是「加了一定对」，依赖写错时它会安静地返回过期结果，比不加更糟。

## 收益从哪来

缓存的收益只有两个来源，判断要不要用，就是判断当前场景能否命中其中之一。

| 收益来源 | 命中条件 | 观察方式 |
|---|---|---|
| 省下重复计算 | 计算本身耗时可观，且依赖变化频率低 | Profiler 里该函数耗时占比高 |
| 保住引用相等 | 结果被 `React.memo`、依赖数组或 Context 消费 | 子组件重渲染次数明显下降 |

两者都不命中的情况很常见：一个简单的字符串拼接、一个只返回常量对象的函数。这类场景加缓存，收益接近零，成本却是实打实的。

### 判据一：计算成本

不少教程把「耗时计算」当默认前提。真实的判断标准不是代码行数，而是这个计算在渲染链路里的占比。

```tsx
// 值得缓存：大数组排序与分组
const grouped = useMemo(() => groupByPrice(sortedList), [sortedList]);

// 不值得缓存：一次乘法
const double = count * 2;
```

经验阈值可以这样定：单次执行超过一毫秒、或数据量在千级以上、或涉及正则全文匹配与多层嵌套遍历，值得考虑缓存。一次乘法、一次字符串模板、一次 `filter` 处理十几个元素，加缓存的收益低于它带来的阅读成本。

还有一个容易忽略的成本：首次渲染时 `useMemo` 并不会跳过计算，它照样执行工厂函数，只是把结果存起来。所以对于只用一次、之后不再重算的场景，缓存是纯开销。

### 判据二：引用是否被消费

引用稳定之所以重要，是因为 React 的优化手段全都建立在引用比较上。`React.memo` 对 props 做浅比较，函数与对象每次新建就会判定为变化，缓存再多的子组件也会被穿透。

```tsx
const Child = React.memo(function Child({ onSave }: { onSave: () => void }) {
  return <button onClick={onSave}>保存</button>;
});

function Parent() {
  // 每次渲染新建函数，Child 的 memo 完全失效
  return <Child onSave={() => save()} />;
}
```

把 `onSave` 用 `useCallback` 稳定之后，`memo` 才真正起作用。这里的关键是「被消费」：如果 `Child` 没有用 `memo` 包裹，函数引用稳定与否根本不影响结果，因为父组件重渲染时子组件本来就会重渲染。

同理，函数作为另一个 Hook 的依赖时也需要稳定：

```tsx
const load = useCallback(async () => {
  const res = await fetch(`/api/${id}`);
  setData(await res.json());
}, [id]);

useEffect(() => {
  load();
}, [load]); // load 不稳定时 effect 每次都跑
```

Context 的 value 是第三个高频消费点。Provider 每次渲染都传一个新对象，所有消费者都会重渲染，此时用 `useMemo` 稳定 value 是必要手段。

```tsx
const value = useMemo(() => ({ theme, setTheme }), [theme]);
return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
```

```mermaid
flowchart TB
    A["父组件渲染"] --> B{"useMemo 依赖是否变化"}
    B -->|否| C["返回上次缓存值，引用不变"]
    B -->|是| D["重新执行工厂函数，产生新引用"]
    C --> E{"子组件是否 memo"}
    D --> E
    E -->|是，props 引用相同| F["跳过子组件渲染"]
    E -->|否| G["子组件正常渲染"]
    F --> H["提交"]
    G --> H
```

这张图说明了为什么「引用稳定」必须和「下游消费」配对。缓存值本身不省任何东西，省下来的是下游基于引用比较做出的跳过决策。

## 缓存的代价

缓存不是免费的，代价有三项。

第一项是内存。`useMemo` 的结果会一直挂在 Hook 链表上，直到组件卸载或依赖变化。缓存一个巨大的数组或一份解析后的 AST，会显著抬高常驻内存。

第二项是依赖维护。每个缓存都引入一个依赖数组，漏写会导致读到过期值，多写会导致缓存频繁失效。依赖越多，出错概率越高，这也是为什么拆分组件往往比堆缓存更有效。

第三项是语义不保证。React 官方文档明确说明 `useMemo` 是性能优化手段，不是语义保证，React 在特定情况下可以丢弃缓存重新计算。把「只计算一次」这种正确性依赖挂在 `useMemo` 上，是设计错误。

```tsx
// 错误：把副作用放进 useMemo，依赖丢弃缓存时会重复执行
const token = useMemo(() => createToken(), []);
```

需要「只执行一次」的语义，应该用 `useRef` 或 `useEffect` 表达，而不是指望缓存命中。

## 常见误用清单

以下几种写法在实际项目里反复出现，共同点是缓存没有对应任何消费方。

- 给纯展示组件的内联样式对象加 `useMemo`，但该组件没有 `memo`。
- 给只在本组件使用的回调加 `useCallback`，子组件是普通函数组件。
- 给常量对象加 `useMemo` 且依赖为空，等价于在模块顶层定义。
- 给每次依赖必然变化的计算加 `useMemo`，缓存从未命中。
- 用 `useCallback` 包裹的函数里读取了大量状态，导致依赖数组极长。

最后一条尤其值得注意。依赖数组变长意味着缓存的命中率下降，此时更该考虑用函数式更新减少依赖，或者把逻辑移到 `useReducer` 里，让 `dispatch` 这个稳定引用承担传递职责。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `useMemo(factory, deps)` | 缓存计算结果 | 依赖不变返回上次值，首次必定执行 |
| `useCallback(fn, deps)` | 缓存函数引用 | 等价于 `useMemo(() => fn, deps)` |
| `React.memo(Component)` | 浅比较 props | 引用不变才跳过渲染 |
| `useRef(value)` | 稳定容器 | 用于表达「只执行一次」，不依赖缓存 |
| `Profiler` | 渲染耗时测量 | 判断是否真的需要缓存的依据 |

## Demo 简单示例

一个把两种收益同时体现出来的例子：昂贵计算与子组件引用稳定。

```tsx
import React, { useCallback, useMemo, useState } from 'react';

const Row = React.memo(function Row({ item, onPick }: { item: string; onPick: (v: string) => void }) {
  console.log('row render', item);
  return <li onClick={() => onPick(item)}>{item}</li>;
});

export function ExpensiveList() {
  const [keyword, setKeyword] = useState('');
  const [tick, setTick] = useState(0);

  const source = useMemo(
    () => Array.from({ length: 5000 }, (_, i) => `item-${i}`),
    []
  );

  // 收益一：依赖不变就不重新过滤
  const filtered = useMemo(
    () => source.filter((s) => s.includes(keyword)),
    [source, keyword]
  );

  // 收益二：引用稳定，Row 的 memo 才生效
  const handlePick = useCallback((v: string) => {
    console.log('picked', v);
  }, []);

  return (
    <div>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      <button onClick={() => setTick((t) => t + 1)}>无关更新 {tick}</button>
      <ul>
        {filtered.map((item) => (
          <Row key={item} item={item} onPick={handlePick} />
        ))}
      </ul>
    </div>
  );
}
```

点「无关更新」按钮时观察控制台。`tick` 变化导致父组件重渲染，但 `keyword` 没变，`filtered` 命中缓存，`handlePick` 引用不变，`Row` 的 `memo` 判定 props 未变，一行 `row render` 都不会打印。把这个 `useCallback` 去掉，五千行全部重渲染，差异非常明显。

反过来验证另一个方向：给 `double = count * 2` 加 `useMemo`，在 Profiler 里看不到任何改善，因为计算本身太便宜，测不出来。

## 项目难点与解决方案

### 难点一：加了 memo 和 useCallback，列表仍然全量重渲染

**现状**：一个三千行的表格，子组件都包了 `React.memo`，回调也用了 `useCallback`，但每次筛选仍然卡顿，Profiler 显示所有行都重渲染。

**原因**：传给子组件的还有一个 `style` 对象与一个 `data` 数组，两者都在父组件里以内联字面量构造，每次渲染都是新引用。`memo` 的浅比较在第一个变化的 prop 处就判定不等，回调是否稳定已经无关紧要。

**解法**：把所有作为 prop 传递的对象与数组都稳定下来，样式提到模块顶层常量，数据用 `useMemo` 按依赖缓存。更彻底的做法是把行组件的数据依赖拆成原始值，避免传递容器。

### 难点二：Context value 每次渲染都变，消费者全部重渲染

**现状**：主题 Provider 里直接传 `value={{ theme, setTheme }}`，任何父级状态变化都导致整棵子树重渲染，包含大量静态内容。

**原因**：对象字面量每次渲染都是新引用，Context 的消费者按引用比较判断是否更新，因此全部命中更新。这与 Provider 内部的 `theme` 是否真的变化无关。

**解法**：用 `useMemo` 稳定 value，依赖只放真正参与构成的值。更进一步，把读与写拆成两个 Context，`setTheme` 单独放一个 value 恒定的 Context，只读主题的组件与只改主题的组件互不影响。

### 难点三：缓存导致数据不更新，排查耗时很久

**现状**：把某一项替换成另一项（或整表刷新但条数不变）后界面不变，刷新页面才恢复，本地偶发，线上稳定复现。

**原因**：列表数据来自 `useMemo(() => sort(list), [list.length])`，依赖写的是长度而不是数组本身。替换一项或整表刷新时条数没变，`[list.length]` 逐项比较相等，认为依赖未变，直接返回旧数组，界面因此不更新。

**解法**：依赖必须是被读取的响应式值本身，不能用人造的派生指标替代。修复为 `[list]`，并给这类缓存加一条单元测试覆盖「同长度不同内容」的场景，防止再次退化。

## 面试考点精讲

### 题目1：useMemo 和 useCallback 有什么区别与联系？

**【标准答案】**
> 两者是同一个缓存机制的不同包装，`useCallback` 等价于缓存一个函数，`useMemo` 缓存任意计算结果。

① **机制相同**：都接收依赖数组，依赖逐项用 `Object.is` 比较，全部相等就返回上一次的缓存，否则重新计算并更新缓存。它们共享同一套 Hook 链表存储结构。

② **返回值形态不同**：`useMemo` 执行传入的工厂函数并缓存返回值，工厂函数必须是纯的；`useCallback` 直接缓存传入的函数本身，不额外执行。因此 `useCallback(fn, deps)` 完全等价于 `useMemo(() => fn, deps)`。

③ **使用场景不同**：`useMemo` 用于昂贵计算的结果或需要稳定引用的对象、数组；`useCallback` 用于需要稳定引用的函数，典型场景是传给 `React.memo` 子组件或作为其他 Hook 的依赖。

④ **都不保证语义**：官方明确定位为性能优化，React 可能丢弃缓存重新计算，所以不能用它们表达「只执行一次」这类正确性要求。需要一次性语义应该用 `useRef` 或 `useEffect`，这是两者共同的能力边界。

**【场景延伸】**
- 面试官问能不能用 useMemo 替代 useCallback 统一写法。答：可以，但可读性变差，语义上也多了一层无用闭包，团队约定通常按用途分开使用。
- 面试官问缓存函数和缓存值的比较成本一样吗。答：一样，都是对依赖数组逐项比较，差异只在返回内容。
- 面试官问依赖为空时两者行为。答：运行时通常只算一次，但语义上不保证；确实要常量就提到组件外。

**【追问】**
- useCallback 包裹的函数会被调用两次吗？答：不会，包裹只影响引用，调用次数由业务逻辑决定，严格模式双调用的是渲染过程。
- 两个 Hook 能嵌套使用吗？答：可以但不必要，`useMemo` 内部调用 `useCallback` 只会增加复杂度。

**【易错】** 认为 useMemo 缓存的是「执行过程」，实际缓存的是「上一次的返回值」，副作用不会被缓存。

### 题目2：什么时候不该用 useMemo 和 useCallback？

**【标准答案】**
> 当计算很廉价、或结果没有被任何下游按引用消费时，加缓存只有成本没有收益。

① **计算本身廉价**：一次乘法、一次字符串拼接、十几个元素的过滤，执行时间远低于依赖比较与缓存维护的开销。这类场景加缓存，Profiler 里测不出改善，只增加了阅读负担。

② **没有下游消费引用**：子组件没有 `React.memo`、函数没有作为其他 Hook 的依赖、对象没有进入 Context value，引用是否稳定对渲染结果毫无影响。这是最常见的无效优化。

③ **依赖必然变化**：缓存依赖了一个每次渲染都新建的对象，命中率恒为零，此时应先把依赖拆成原始值，而不是继续加缓存。

④ **成本是实打实的**：缓存占用内存、引入依赖数组、增加漏写依赖的风险，还让代码多一层间接。选择缓存的正确姿势是先测量再优化，用 Profiler 确认瓶颈位置，而不是在写代码时预防性地全量包裹，这两种顺序的维护成本差距很大。

**【场景延伸】**
- 面试官问团队规范里要不要一律禁用 useCallback。答：不应一刀切，应以「是否传给 memo 子组件或作为依赖」作为代码审查的判断点，而不是按文件统一规则。
- 面试官问什么时候该改用拆组件而不是加缓存。答：当缓存依赖数组过长、逻辑耦合严重时，拆出子组件让状态局部化，往往比堆缓存更彻底。
- 面试官问 React 19 之后还需要手动缓存吗。答：编译器优化能自动处理一部分，但跨组件引用稳定与 Context value 拆分仍需要显式设计。

**【追问】**
- 怎么判断缓存是否有效？答：用 Profiler 对比加缓存前后的渲染次数与耗时，或观察子组件日志的输出数量。
- 缓存失效会报错吗？答：不会，它是静默返回旧值，所以依赖漏写是隐蔽性很高的一类 bug。

**【易错】** 把「加了 useMemo」当成性能优化完成的标志，不去验证下游是否真的因此跳过了渲染。

### 题目3：useMemo 的缓存一定会命中吗，能不能用它保证某段逻辑只执行一次？

**【标准答案】**
> 不能。`useMemo` 是性能优化而非语义保证，React 在必要时可以丢弃缓存并重新执行工厂函数。

① **官方定位是优化**：文档明确说明 `useMemo` 用于跳过不必要的计算，不保证缓存一定被保留。React 可能在内存压力或未来实现变化时丢弃缓存，此时工厂函数会重新执行。

② **工厂函数必须是纯的**：正因为可能重复执行，工厂函数不能包含请求、写存储、改外部变量这类副作用。把副作用放进去，一旦缓存被丢弃就会产生重复请求或重复写入。

③ **一次性语义的正确表达**：需要「整个生命周期只执行一次」时，用 `useEffect` 配空依赖表达挂载时机，或用 `useRef` 保存是否已执行。这类语义绑定在生命周期上，与缓存策略无关。

④ **依赖数组不是触发器**：依赖变化只表示「允许重新计算」，不等于「一定会重新计算」，也不等于「只会计算这一次」。把依赖当成调度器使用，会在缓存策略变化时出现难以定位的行为差异，这是把优化原语当语义原语的典型代价。

**【场景延伸】**
- 面试官问严格模式下 useMemo 会执行两次吗。答：开发环境组件渲染被双调用，工厂函数可能执行两次，这正好用来验证它是否是纯函数。
- 面试官问能不能用 useMemo 做单例初始化。答：不建议，应放在模块顶层或用 `useRef` 判空，缓存不是单例容器。
- 面试官问缓存被丢弃会有什么可见影响。答：只有重复计算的开销，若工厂函数是纯的，结果完全一致，用户无感知。

**【追问】**
- 依赖数组为空是否等于永久缓存？答：运行时通常如此，但语义上仍不保证，不能作为正确性依赖。
- useCallback 缓存的函数会被丢弃吗？答：同样不保证，引用稳定是实践中的常态而非契约。

**【易错】** 把 useMemo 当成「只执行一次」的生命周期钩子，用它在里面发初始化请求。

## 参考文档

- [React 官方文档：useMemo](https://react.dev/reference/react/useMemo)
- [React 官方文档：useCallback](https://react.dev/reference/react/useCallback)
- [React 官方文档：memo](https://react.dev/reference/react/memo)
- [React 官方文档：Keeping Components Pure](https://react.dev/learn/keeping-components-pure)
- [React 官方文档：Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [React 源码：packages/react-reconciler/src/ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js)

## 总结

`useMemo` 与 `useCallback` 是同一台机器的两种外壳，判断要不要用，只需要回答两个问题：这段计算贵不贵，这个引用有没有下游在比较。

两个问题都否，缓存就是负债。它占内存、加依赖、制造阅读障碍，还可能因为漏写依赖而返回过期结果，这类 bug 比性能问题更难排查。

两个问题有一个是，缓存才有意义。此时还要注意它的边界：它是优化不是语义，工厂函数必须纯，需要「只执行一次」就用 `useEffect` 或 `useRef` 表达。把这三层想清楚，优化就不会变成新的技术债。
