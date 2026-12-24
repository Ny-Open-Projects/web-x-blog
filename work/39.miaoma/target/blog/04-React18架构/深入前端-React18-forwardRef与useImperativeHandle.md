# 深入前端: React18-forwardRef 与 useImperativeHandle

> `ref` 是 React 里唯一一个能绕过数据流直接摸到实例的口子。它不能当普通 prop 传，因为它的语义是「引用」而不是「数据」，于是有了 `forwardRef` 这层中转；中转之后外部能拿到整个 DOM 节点，能力又太宽，于是有了 `useImperativeHandle` 把能力收进组件契约。这两个 API 一放一收，构成了组件对外暴露命令式能力的完整边界。

## 纲要

- `ref` 的两种用途
  - DOM 引用
  - 不触发渲染的存储位
- 为什么 `ref` 不能当 props 传
  - 属性驱动渲染，引用不驱动
  - 运行时提示与类型约束
- `forwardRef` 的中转机制
  - 第二个参数不是 props
  - 泛型参数的顺序
  - 与 `memo` 的组合
- `ref` 的三种形态
  - 对象 ref
  - 回调 ref
  - 字符串 ref 的废弃
- `useImperativeHandle` 收窄能力
  - 只暴露必要方法
  - 依赖数组与重建时机
  - 命令式 API 的契约设计
- 组件库里的真实取舍
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## ref 的两种用途

`ref` 直译是引用。它最早只服务于一个目的：拿到真实 DOM 节点，做那些声明式写法做不到的事，比如聚焦、测量尺寸、触发原生方法、接入以 DOM 为入口的第三方库。

后来它的用途扩展成两个。第一个仍是 DOM 引用，第二个是存放「不需要引起视图更新的数据」。定时器 id、上一次的滚动位置、是否首次渲染的标记、WebSocket 实例，这些数据变了也不需要重渲染，放在 `useState` 里反而多余，因为每次 `setState` 都会触发一次渲染，而界面根本不关心它们。

```tsx
const timerRef = useRef<number | null>(null);
const firstRender = useRef(true);

useEffect(() => {
  if (firstRender.current) {
    firstRender.current = false;
    return;
  }
  timerRef.current = window.setInterval(tick, 1000);
  return () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
  };
}, []);
```

两者的共同点是「可变容器」：`ref.current` 可以被读写，改它不触发渲染。这个特性决定了它不适合存放参与渲染的数据，一旦你用 `ref` 存了一个值又指望界面跟着变，就会陷入「数据变了但界面不动」的困境。这类 bug 排查成本很高，因为没有任何报错。

| 用途 | 典型场景 | 读写时机 |
|---|---|---|
| DOM 引用 | 聚焦、滚动、测量、第三方库挂载点 | 挂载后写入，卸载后置空 |
| 存储位 | 定时器、订阅句柄、上一轮值、渲染计数 | 任意时机读写，不影响渲染 |

## 为什么 ref 不能当 props 传

一个常见失败写法是：给自定义组件加一个 `ref` 属性，在组件内部用 `props.ref` 接住，再传给内部的 `input`。从代码上看是通的，但 `props.ref` 只会是 `undefined`，开发环境下控制台会给出 warning：「Function components cannot be given refs. Attempts to access this ref will fail. Did you mean to use React.forwardRef()?」。它不抛异常、渲染也不会中断，所以很容易被忽略。

原因在于 React 对 `ref` 有特殊处理。JSX 里的 `ref` 在编译后不会进入 `props` 对象，它被单独提取出来，作为元素的一个保留字段。React 在协调阶段会把 `ref` 挂到 Fiber 上，等提交阶段 DOM 就绪后再写入它的 `current`。这条路径刻意绕开了 props，因为 props 的语义是「数据变化驱动渲染」，而 `ref` 的语义是「稳定引用指向实例」，两者混在一起会破坏协调逻辑。

更具体地说，props 变化会触发组件重渲染，而 `ref` 的赋值时机在提交阶段，如果把它当 props 传，就会出现「渲染阶段拿到的是旧引用、提交阶段才更新」的时序错位，子组件在渲染期读到的 `ref.current` 可能是 `undefined`。

因此开发环境会有上面那段明确 warning，TypeScript 也会在类型上拦住：函数组件默认不接受 `ref` 属性，除非用 `forwardRef` 包装，或者组件类型里显式声明。

这也解释了一个常见误解：给函数组件传 `ref` 报错，不是 React 忘了支持，而是函数组件没有实例。类组件有实例，`ref` 可以指向它；函数组件只有一次次的渲染结果，没有稳定的 `this`，所以需要一个显式的转发声明来告诉 React「这个组件的 ref 应该交给谁」。

## forwardRef 的中转机制

`forwardRef` 的作用就是这层声明。它接收一个渲染函数，这个函数的第二个参数是 `ref`，React 会把外部传入的 `ref` 原样转进来。

```tsx
import React, { forwardRef } from 'react';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
};

const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, ...rest },
  ref
) {
  return (
    <label style={{ display: 'block' }}>
      {label && <span>{label}</span>}
      <input ref={ref} {...rest} />
    </label>
  );
});

export default TextField;
```

三个细节必须说清。

第一，参数顺序与直觉相反。渲染函数的第一个参数是 props，第二个才是 `ref`；而泛型参数 `forwardRef<T, P>` 的第一个 `T` 是 `ref` 指向的类型，第二个 `P` 是 props 类型。第一次写这段代码最容易卡在这里，把两个泛型写反，类型推导全线报错。

第二，`T` 填的是元素类型而不是组件类型。内部渲染的是 `input`，就写 `HTMLInputElement`；渲染的是 `div`，就写 `HTMLDivElement`。写错不会立刻编译失败，但调用方拿到的 `ref.current` 类型会是错的，`.focus()` 之类的方法会报不存在。

第三，组件要有名字。渲染函数用匿名函数时，DevTools 里显示为 `Anonymous`，调试时无法定位。写成具名函数或补上 `displayName`，这一点在组件库里是硬要求。

`forwardRef` 与 `memo` 组合时，顺序不能反：

```tsx
const MemoInput = React.memo(
  forwardRef<HTMLInputElement, InputProps>(function Inner(props, ref) {
    return <input ref={ref} {...props} />;
  })
);
```

`memo` 包在外层，比较的是 props；`forwardRef` 在内层，负责把 `ref` 透进去。写成 `forwardRef(memo(...))` 会得到类型错误，因为 `memo` 返回的是组件而不是渲染函数。

React 19 之后，`ref` 可以直接作为 props 传给函数组件，`forwardRef` 不再是必需品：

```tsx
function TextField({ ref, ...rest }: InputProps & { ref?: React.Ref<HTMLInputElement> }) {
  return <input ref={ref} {...rest} />;
}
```

这个变化降低了心智负担，但存量项目里大量组件仍然用 `forwardRef`，两者会长期共存。面试时如果被问到，正确的答法是「18 及以前必须用 `forwardRef`，19 起 `ref` 可作为普通 prop，`forwardRef` 仍可用但不再必要」。

## ref 的三种形态

对象 ref 是最常见的一种，由 `useRef` 或 `createRef` 创建，取值走 `.current`。

```tsx
const inputRef = useRef<HTMLInputElement>(null);
// 挂载后
inputRef.current?.focus();
```

回调 ref 是第二种，传一个函数，React 在挂载时用 DOM 节点调用它，卸载时用 `null` 调用它。

```tsx
<input ref={(node) => { if (node) node.focus(); }} />
```

回调 ref 的价值在于「一个 ref 装多个节点」。对象 ref 是单例容器，只能指向一个节点；要给列表里每个元素都留引用，就需要一个映射结构：

```tsx
const nodes = useRef<Record<string, HTMLHeadingElement | null>>({});

<h2 ref={(node) => { nodes.current.a = node; }}>A</h2>
<h2 ref={(node) => { nodes.current.b = node; }}>B</h2>
```

成熟组件库里常见两种写法：一种用 `useState` 存一个元素数组，在回调 ref 里 `setElements`，效果一样，只是每次挂载会多一次渲染；另一种用 `useRef` 存映射，是更轻的做法，缺点是写入不触发渲染，如果界面依赖「引用是否就绪」来渲染，就要配合一个状态标记。

回调 ref 还有一个容易忽略的细节：每次渲染时如果传入的是新的内联函数，React 会先用 `null` 调用旧函数、再用节点调用新函数。也就是说，内联回调 ref 在每次重渲染时都会经历一次「卸载再挂载」的调用序列。需要稳定时用 `useCallback` 包一层。

字符串 ref 是第三种，`ref="input"` 这种写法，通过 `this.refs.input` 访问。它在很早就被标记为不推荐，函数组件里完全不可用，React 的类型定义里也标注了待移除。存量代码里见到要改掉，新代码不要写。

| 形态 | 写法 | 适用 | 注意 |
|---|---|---|---|
| 对象 ref | `useRef<T>(null)` | 单个节点或稳定容器 | 挂载前 `current` 为 `null` |
| 回调 ref | `ref={(node) => {}}` | 多节点、需要响应挂载时机 | 内联函数每次渲染都会重调 |
| 字符串 ref | `ref="name"` | 已废弃 | 函数组件不可用，不要使用 |

## useImperativeHandle 收窄能力

`forwardRef` 把整个 DOM 节点交出去之后，外部拿到的是完整能力：可以改样式、可以移除节点、可以读写任意属性。这对于一个封装好的输入框来说太宽了，组件想保证的「只能聚焦、只能选中、只能清空」这些约束会被绕过。

`useImperativeHandle` 就是收口工具。它让组件自己决定 `ref.current` 上暴露什么。

```tsx
export type TextFieldHandle = {
  focus: () => void;
  selectAll: () => void;
  clear: () => void;
};

const TextField = forwardRef<TextFieldHandle, InputProps>(function TextField(props, ref) {
  const innerRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => innerRef.current?.focus(),
      selectAll: () => innerRef.current?.select(),
      clear: () => {
        if (innerRef.current) innerRef.current.value = '';
      },
    }),
    []
  );

  return <input ref={innerRef} {...props} />;
});
```

外部拿到的 `ref.current` 只有三个方法，类型上就已经限制了能做什么。这层收窄的价值不只是安全，还有可替换性：组件内部从 `input` 换成自定义的富文本编辑器，只要这三个方法的语义不变，调用方一行都不用改。

`useImperativeHandle` 的第三个参数是依赖数组，语义和 `useMemo` 一致。数组里的值变化时，暴露的对象会重建。这里有一个高频错误：依赖写成空数组，但方法里读取了会变化的 props，导致闭包里永远是首次渲染的值。

```tsx
// 错误：maxLength 变化后，clear 仍然按旧的 maxLength 判断
useImperativeHandle(ref, () => ({
  clear: () => { if (props.maxLength > 0) innerRef.current!.value = ''; },
}), []);

// 正确：把读取的外部值放进依赖
useImperativeHandle(ref, () => ({
  clear: () => { if (props.maxLength > 0) innerRef.current!.value = ''; },
}), [props.maxLength]);
```

还有一个语义细节：`useImperativeHandle` 不创建真实的对象身份保证。依赖变化时暴露的对象是新引用，如果调用方把 `ref.current` 存进了依赖数组，会因此触发额外的副作用。稳妥做法是调用方只在使用时读 `ref.current`，不要把它当依赖。

在 StrictMode 下，开发环境会双调用渲染函数，`useImperativeHandle` 的工厂函数也会被执行两次，最终只保留一次的结果。这不是 bug，但如果在工厂函数里写了副作用（比如注册事件、发起请求），就会执行两次。工厂函数必须是纯的。

## 组件库里的真实取舍

看一个组件库的真实结构会发现一个现象：不是所有组件都转发 `ref`。基础按钮组件往往只是一个带样式的 `button`，内部没有需要保护的逻辑，也没有需要暴露的方法，于是直接用 `React.FC` 定义，不写 `forwardRef`。

这带来的后果是调用方拿不到按钮的 DOM 节点，无法直接调用 `.focus()`，也无法测量尺寸。如果业务确实需要，只能在外面再包一层 `div` 拿引用，或者要求组件库补上转发。这是一个典型的能力与约束的权衡：不加转发，组件更简单，但把成本转给了使用者；加了转发，能力完整，但对外暴露面变大。

比较稳妥的约定是：

- 表单类组件（输入框、选择器、日期选择器）必须转发 `ref`，因为聚焦、选中、清除是刚需。
- 容器类组件（弹层、抽屉、下拉）转发 `ref` 并用 `useImperativeHandle` 暴露 `open`、`close`、`scrollTo` 这类方法，而不是暴露整个节点。
- 纯展示组件（按钮、标签、图标）可以不转发，若业务有测量需求，提供 `getRootDom` 之类的显式方法。

还有一个容易忽略的细节：输入框和 `label` 的关联需要 `id`，而组件内部生成的 `id` 必须保证服务端与客户端一致，所以用 `useId` 而不是随机数。这个 API 的存在说明「组件内部自己生成标识」在 SSR 场景下是有坑的，`useId` 返回的值在同一次渲染的双端输出中保持一致，避免水合不匹配。

```tsx
function Field({ label }: { label: string }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} />
    </>
  );
}
```

## 命令式 API 的契约设计

`useImperativeHandle` 暴露的方法集合，本质上是组件的第二套 API。设计它时要回答三个问题。

第一，这个方法能不能用声明式表达。能就不要加。比如「输入框的值」，应该用 `value` 与 `onChange`，而不是暴露 `getValue` 与 `setValue`；再比如「弹层是否打开」，应该用 `open` 属性，而不是 `show` 与 `hide`。

第二，这个方法是否依赖动画或第三方实例。聚焦、滚动到指定位置、播放、重置表单、调用图表实例的 `resize`，这些没有声明式替代，适合放进命令式 API。

第三，方法名是否描述意图而不是实现。`focus` 是意图，`setInputFocus` 是实现；`scrollToBottom` 是意图，`setScrollTop` 是实现。意图命名让内部实现可替换。

```mermaid
flowchart LR
    A["父组件创建 ref"] --> B["JSX 传 ref 给子组件"]
    B --> C{"子组件是否 forwardRef"}
    C -->|否| D["ref 不进入 props，报类型错误"]
    C -->|是| E["渲染函数收到第二个参数 ref"]
    E --> F{"是否使用 useImperativeHandle"}
    F -->|否| G["ref.current 指向内部 DOM 节点"]
    F -->|是| H["ref.current 指向自定义方法集合"]
    G --> I["能力过宽，内部结构被外部依赖"]
    H --> J["能力收窄，内部实现可替换"]
```

这张图说明两个 API 的分工：`forwardRef` 解决「能不能拿到」，`useImperativeHandle` 解决「拿到什么」。只做前者，组件封装形同虚设；只做后者，外部根本传不进 `ref`。

还有一个组合场景值得注意：`forwardRef` 转发的是 `ref`，而 `ref` 也可能是一个回调函数。此时 `useImperativeHandle` 依然有效，因为它内部会把句柄交给这个回调，而不是写入 `.current`。所以在设计组件时不需要区分外部传的是对象还是回调，`useImperativeHandle` 两种都兼容。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `useRef<T>(initial)` | 创建可变容器 | 改 `current` 不触发渲染 |
| `createRef<T>()` | 类组件创建 ref | 每次渲染返回新对象，函数组件不要用 |
| `forwardRef<T, P>(render)` | 转发 ref | 泛型顺序是 ref 类型在前、props 在后 |
| `useImperativeHandle(ref, create, deps)` | 自定义暴露内容 | `deps` 变化时重建句柄，工厂函数必须纯 |
| `React.Ref<T>` | ref 的类型 | 兼容对象 ref 与回调 ref |
| `React.RefObject<T>` | ref 类型 | React 18 里 `current` 只读，`useRef<T>(null)` 与转发场景返回它；React 19 起 `current` 可写 |
| `React.MutableRefObject<T>` | 可写 ref 类型 | React 18 里 `useRef<T>(initial: T)`（非 null 初值）返回它；React 19 起标记废弃 |
| `useId()` | 生成稳定 id | 双端渲染一致，用于 `label` 关联 |

## Demo 简单示例

一个带命令式能力的搜索框，外部只能聚焦、选中、清空，拿不到内部 DOM。

```tsx
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';

export type SearchBoxHandle = {
  focus: () => void;
  selectAll: () => void;
  reset: () => void;
};

type SearchBoxProps = {
  placeholder?: string;
  onSearch?: (keyword: string) => void;
};

const SearchBox = forwardRef<SearchBoxHandle, SearchBoxProps>(function SearchBox(
  { placeholder = '搜索', onSearch },
  ref
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState('');

  useImperativeHandle(
    ref,
    () => ({
      focus: () => inputRef.current?.focus(),
      selectAll: () => inputRef.current?.select(),
      reset: () => {
        setKeyword('');
        inputRef.current?.focus();
      },
    }),
    []
  );

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        ref={inputRef}
        value={keyword}
        placeholder={placeholder}
        onChange={(e) => setKeyword(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSearch?.(keyword);
        }}
      />
      <button onClick={() => onSearch?.(keyword)}>搜索</button>
    </div>
  );
});

export function SearchPage() {
  const boxRef = useRef<SearchBoxHandle>(null);

  return (
    <div>
      <SearchBox ref={boxRef} onSearch={(k) => console.log('search', k)} />
      <button onClick={() => boxRef.current?.focus()}>聚焦</button>
      <button onClick={() => boxRef.current?.selectAll()}>全选</button>
      <button onClick={() => boxRef.current?.reset()}>重置</button>
    </div>
  );
}
```

把 `useImperativeHandle` 换成直接转发 `inputRef`，外部的 `boxRef.current` 就变成 `HTMLInputElement`，能直接改 `value`、能移除节点，组件对内部结构的控制权全部丧失。这个对比可以直观看出收窄前后的差别。

## 项目难点与解决方案

### 难点一：组件库升级后，业务调用 ref.focus 报方法不存在

**现状**：搜索框组件原本直接转发内部 `input` 的 `ref`，业务方一直用 `ref.current.focus()`。组件库改版后为了支持自定义渲染，把 `ref` 改成通过 `useImperativeHandle` 暴露句柄，只提供 `open` 与 `close`，业务全线报错。

**原因**：改版时把「对外暴露什么」当成了内部实现细节，没有把 `ref` 的类型当作公开契约。原本的 `HTMLInputElement` 类型被替换成自定义句柄类型，属于破坏性变更，但版本号只升了补丁位。

**解法**：句柄类型必须与组件 props 一起纳入公开 API，变更走主版本号。过渡期在句柄上保留 `focus` 等旧方法并标记废弃，给业务方一个迁移窗口。更根本的做法是把「聚焦」这类高频需求做成 `autoFocus` 属性，减少对命令式 API 的依赖。

### 难点二：useImperativeHandle 的依赖漏写，弹层关闭后滚动位置错乱

**现状**：一个虚拟列表面板，通过句柄暴露 `scrollToIndex`，外部在数据刷新后调用它回到顶部。上线后发现偶尔滚到错误位置，刷新数据越快越容易复现。

**原因**：`useImperativeHandle` 的依赖数组写的是空数组，句柄里的 `scrollToIndex` 闭包捕获的是首次渲染时的 `rowHeight` 与 `dataLength`。数据变化后行高变了，闭包里还是旧值，算出的偏移量自然错位。

**解法**：把闭包里读取的所有外部值放进依赖数组，或者让方法从 `ref` 里读最新值而不是从闭包读。前者更符合 React 的写法，后者适合方法很多、依赖很杂的场景，但要接受「句柄引用不稳定」的代价。

### 难点三：多节点引用用对象 ref，列表重排后引用错位

**现状**：一个可拖拽的标签列表，每个标签都需要 `ref` 以便测量宽度。实现用 `useRef({})` 存映射，`ref={(node) => { map.current[item.id] = node; }}`。删除中间一项后，后续项的测量结果全部错位。

**原因**：删除时 React 只卸载被删节点，其余节点的 `ref` 回调不会重新执行，映射里仍然保留旧顺序的引用。同时被删项没有清理，`map.current` 里留下一个指向已卸载节点的引用，造成内存泄漏。

**解法**：回调 ref 里判断 `node` 是否为 `null`，为空时删除对应键；同时在 `useEffect` 清理阶段重置整个映射。更稳的做法是用 `Map` 而不是普通对象，并在每次布局测量前按当前数据顺序重建索引，避免依赖回调的调用时机。

## 面试考点精讲

### 题目1：forwardRef 解决什么问题，为什么 ref 不能像普通 props 一样传？

**【标准答案】**
> 因为 `ref` 的语义是稳定引用而不是数据，React 把它从 props 中剥离单独处理，函数组件没有实例，必须用 `forwardRef` 显式声明转发目标。

① **语义不同**：props 是数据，变化驱动重渲染；`ref` 是指向实例或 DOM 的稳定容器，赋值发生在提交阶段，不参与渲染决策。把两者混在一起，渲染期读到的引用可能还没写入，时序上就不成立。

② **运行时剥离**：JSX 里的 `ref` 在创建元素时被单独提取，不会进入 `props` 对象。所以在子组件里写 `props.ref` 永远是 `undefined`，开发环境会给出 `Function components cannot be given refs...` 的 warning，不会中断渲染。这不是实现疏漏，而是刻意保留字段。

③ **函数组件没有实例**：类组件的 `ref` 可以指向组件实例，函数组件只有渲染结果，没有稳定对象。`forwardRef` 的作用是让组件自己决定把外部 `ref` 转交给谁，通常转给内部的某个 DOM 节点或一个自定义句柄。

④ **类型上也有约束**：`forwardRef<T, P>` 的第一个泛型是 `ref` 指向的类型，第二个是 props 类型，顺序与渲染函数的参数顺序相反。写反了不会立刻报运行错误，但调用方拿到的 `ref.current` 类型是错的，`.focus()` 这类方法在类型层就不存在。

**【场景延伸】**
- 面试官问 React 19 之后还需要 forwardRef 吗。答：不再必需，`ref` 可以作为普通 prop 传给函数组件，但存量组件仍在使用，两者会长期共存。
- 面试官问 forwardRef 和 memo 一起用谁包谁。答：`memo` 在外、`forwardRef` 在内，反过来类型不成立，因为 `memo` 返回组件而不是渲染函数。
- 面试官问能不能给函数组件强塞一个自定义的 ref prop 名。答：可以，比如 `innerRef`，但会破坏生态一致性，第三方库和 DevTools 都按 `ref` 约定工作。

**【追问】**
- `forwardRef` 的渲染函数第一个参数是什么？答：props，第二个才是 `ref`，与泛型顺序相反，这是最容易写错的地方。
- 转发 `ref` 之后外部拿到的类型是什么？答：由第一个泛型决定，填 `HTMLInputElement` 就拿到输入框节点，填自定义句柄类型就拿到方法集合。

**【易错】** 在子组件里用 `props.ref` 接引用，ref 根本不会进入 props，必须在渲染函数的第二个参数上接。

### 题目2：useImperativeHandle 的作用是什么，为什么不直接把整个 DOM 节点暴露出去？

**【标准答案】**
> 它让组件自己决定 `ref.current` 上暴露哪些方法，把能力从「整个 DOM 节点」收窄成一份明确的命令式契约。

① **收窄能力面**：直接转发 DOM 节点，外部可以改样式、改属性、移除节点、读取内部结构，组件无法保证封装边界。用 `useImperativeHandle` 后，外部只能调用声明过的方法，类型定义就是契约。

② **隔离内部实现**：句柄里的 `focus`、`selectAll`、`reset` 由组件实现，内部从原生 `input` 换成富文本编辑器时，只要方法语义不变，调用方不需要改。直接暴露节点则把内部结构永久绑定到外部代码上。

③ **控制重建时机**：第三个参数是依赖数组，依赖变化时句柄重建，语义与 `useMemo` 一致。依赖漏写会导致闭包捕获旧值，这是这个 API 最高频的错误；工厂函数本身必须是纯的，StrictMode 下会被执行两次。

④ **代价是多一层间接**：每次调用都要经过包装函数，且句柄对象在依赖变化时换新引用，调用方不能把它当稳定依赖。所以只应该把「没有声明式替代」的能力放进来，能用 props 表达的（值、开关状态）不要做成方法，否则等于在组件上开了第二套不受控的 API。

**【场景延伸】**
- 面试官问哪些能力适合放进句柄。答：聚焦、选中、滚动到指定位置、播放动画、重置表单、调用图表或编辑器实例，这些没有声明式替代。
- 面试官问弹层的开关该用 props 还是句柄。答：优先 props，`open` 加 `onClose` 可预测、可测试；句柄只用于「打开并滚动到某个位置」这类带副作用的组合动作。
- 面试官问 useImperativeHandle 能配合回调 ref 吗。答：能，它内部会把句柄交给回调函数而不是写 `.current`，两种 ref 形态都兼容。

**【追问】**
- 依赖数组为空会怎样？答：句柄只创建一次，方法里读到的外部值永远是首次渲染的值，属于隐蔽的过期闭包。
- 句柄对象每次渲染都新建吗？答：不一定，依赖不变时复用同一个对象，依赖变化才重建，所以不能假设它永远稳定。

**【易错】** 把 `useImperativeHandle` 当成「暴露更多能力」的工具，它的设计目的是收窄而不是扩张。

### 题目3：ref 有哪几种形态，回调 ref 相比对象 ref 有什么优势和坑？

**【标准答案】**
> 有对象 ref、回调 ref、字符串 ref 三种，前两种是现行写法，字符串 ref 已废弃；回调 ref 的优势是多节点引用与挂载时机可控，坑是内联函数每次渲染都会重调。

① **对象 ref**：由 `useRef` 或 `createRef` 创建，通过 `.current` 读写。挂载前是 `null`，卸载后置回 `null`。它是单例容器，一个 ref 只能指向一个节点，适合聚焦、测量这类单目标场景。

② **回调 ref**：传一个函数，React 在提交阶段用节点调用它、卸载时用 `null` 调用它。优势是可以把节点写进任意结构，比如用 `useRef<Record<string, HTMLElement | null>>({})` 维护一个 id 到节点的映射，实现多节点引用。

③ **字符串 ref**：`ref="name"` 配 `this.refs.name`，早期类组件的写法，函数组件完全不可用，类型定义里已标注待移除。存量代码见到要改，新代码不要写。

④ **回调 ref 的坑**：如果传的是内联箭头函数，每次渲染都是新引用，React 会先用 `null` 调旧函数再用节点调新函数，等于每次渲染都触发一次「卸载再挂载」。依赖这个时机的逻辑（比如每次渲染都重新测量）会因此变慢或出错，需要 `useCallback` 稳定，或在回调里做幂等判断。这个代价换来的灵活性在多节点场景下是值得的，单节点场景直接用对象 ref 更省。

**【场景延伸】**
- 面试官问列表场景该用哪种 ref。答：用回调 ref 配 `Map`，并且在 `node` 为 `null` 时删除对应键，否则会残留已卸载节点的引用。
- 面试官问为什么不在渲染期读 `ref.current`。答：首次渲染时它还是 `null`，DOM 尚未提交，读到的值不可用，应该在 `useEffect` 或事件回调里读。
- 面试官问 ref 能不能存函数组件的实例。答：不能，函数组件没有实例，除非用 `forwardRef` 加 `useImperativeHandle` 显式暴露句柄。

**【追问】**
- 回调 ref 的清理函数怎么用？答：React 19 起回调可以返回一个清理函数，卸载时调用它，替代「用 `null` 调用一次」的旧约定。
- 对象 ref 的 `.current` 能直接赋值吗？答：`useRef` 有两支重载——传非 null 初值的 `useRef<T>(initial: T)` 返回 `MutableRefObject<T>`，`.current` 可写；传 `null` 的 `useRef<T>(null)` 返回 `RefObject<T>`，React 18 里 `.current` 只读，赋值会报类型错误。React 19 起 `RefObject.current` 也可写，`MutableRefObject` 已标记废弃。

**【易错】** 在渲染函数体里读 `ref.current` 做判断，首次渲染必然是 `null`，导致分支走错。

## 参考文档

- [React 官方文档：forwardRef](https://react.dev/reference/react/forwardRef)
- [React 官方文档：useImperativeHandle](https://react.dev/reference/react/useImperativeHandle)
- [React 官方文档：useRef](https://react.dev/reference/react/useRef)
- [React 官方文档：Manipulating the DOM with Refs](https://react.dev/learn/manipulating-the-dom-with-refs)
- [React 官方文档：useId](https://react.dev/reference/react/useId)
- [React 源码：forwardRef 实现](https://github.com/facebook/react/blob/main/packages/react/src/ReactForwardRef.js)
- [React 19 发布说明：ref 作为 prop](https://react.dev/blog/2024/12/05/react-19)

## 总结

`ref` 之所以特殊，是因为它描述的是引用而不是数据。React 把它从 props 里剥离，赋值放在提交阶段，因此它既不能被当作普通属性传递，也不能参与渲染决策。

`forwardRef` 解决「外部能不能拿到」，`useImperativeHandle` 解决「拿到什么」。前者必须写对泛型顺序与 `memo` 的包裹关系，后者必须写对依赖数组，并且只放没有声明式替代的能力。

工程上判断要不要开放命令式 API，只需要问一句：这个动作能不能用 props 表达。能，就不要开口子；不能，就用句柄把能力收窄成几个有明确语义的方法，并把它当成公开契约来维护版本。
