# 深入前端: React18-JSX 的编译产物与 jsx-runtime 迁移

> JSX 不是模板，也不是运行时能力，它是一段给编译器看的语法糖。理解它的关键不在会不会写，而在能不能说清三件事：Babel 把它变成了什么、这个产物由哪个包提供、以及从 `React.createElement` 换成 `jsx()` 之后工程上需要动哪些配置。本文按编译期、运行时、迁移三条线拆开讲。

## 纲要

- JSX 的定位
  - 为什么说它是「为编译器设计的规范」
  - AST 与语法转译的关系
- 两条编译路线
  - classic：`React.createElement`
  - automatic：`react/jsx-runtime` 的 `jsx` / `jsxs`
  - 两者在 `key`、`children`、`props` 上的产物差异
- 运行时的最后一公里
  - `jsx()` 与 `jsxDEV()` 的分流
  - `ReactElement` 的结构与 `$$typeof`
  - 从 Element 到 Fiber 的交接点
- 工程迁移清单
  - Babel 的 `runtime` 选项
  - TypeScript 的 `jsx` 编译选项
  - 为什么不再需要 `import React`
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## JSX 是被编译器消费的语法，不是运行时能力

一句关键的判断是：规范是为编译器设计的。JSX 的全称是 JavaScript XML，它描述的是「在 JS 代码里写 HTML 结构」的一套书写约定。浏览器不认识它，Node 也不认识它，所以只要这段代码要被执行，就必然存在一次转译。

把这段源码丢进浏览器控制台会直接报语法错误，因为 `<h1>` 在 JS 语法里没有定义。它之所以能成为一门「语法」，是因为存在一套可以解析它的文法，能产出对应的 AST，再由 AST 生成合法的 JS 代码。这条链路和模板引擎的编译是同一类问题，区别只在于输入的语言形态。

| 维度 | JSX（表达式语法） | 模板（Vue 模板） |
|---|---|---|
| 输入形态 | JS 表达式内嵌标签 | 类 HTML 的独立模板 |
| 可分析性 | 需要完整 JS 解析器，动态性强 | 静态结构明确，编译期可做靶向优化 |
| 编译器负担 | 重，表达式自由度大 | 轻，模板约束多 |
| 优化空间 | 主要靠运行时与手动 memo | 编译期可生成 PatchFlags 之类的提示 |
| 表达力 | 完全等同 JS，可任意组合 | 受指令系统约束 |

这张表解释了一个常见疑问：编译器实现上模板更简单，因为模板天然带着结构化约束，编译器能提前知道哪些节点是静态的。JSX 的自由度换来了表达力，代价是编译期能做的静态优化更少，性能压力后移到运行时。

## 两条编译路线：classic 与 automatic

Babel 处理 JSX 有两个入口，一个是预设 `@babel/preset-react`，一个是插件 `@babel/plugin-transform-react-jsx`。预设本质上是插件的集合，最终干活的还是插件。一个可复现的对照是：去掉 React 预设后，同一段 JSX 会报无法转译；加上预设，就能得到编译产物。这说明转译能力完全来自插件配置，而不是文件后缀或框架约定。

两条路线的产物形态不同，这是迁移时所有问题的源头。

```jsx
// 源码
function Welcome(props) {
  return (
    <div className="card" id="w1">
      <span>hello</span>
      <span>{props.name}</span>
    </div>
  );
}
```

```javascript
// classic 路线产物：React.createElement
function Welcome(props) {
  return React.createElement(
    'div',
    { className: 'card', id: 'w1' },
    React.createElement('span', null, 'hello'),
    React.createElement('span', null, props.name)
  );
}
```

```javascript
// automatic 路线产物：jsx / jsxs
import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';

function Welcome(props) {
  return _jsxs('div', {
    className: 'card',
    id: 'w1',
    children: [
      _jsx('span', { children: 'hello' }),
      _jsx('span', { children: props.name })
    ]
  });
}
```

差异集中在三处，每一处都会影响业务代码的写法。

第一处是 `children` 的位置。`createElement` 把子节点作为第三及以后的参数传入，`jsx` 把子节点塞进 `props.children`。这意味着组件内部读 `props.children` 的行为不变，但任何依赖「第三个参数」做拦截的高阶封装都会失效。

第二处是 `key` 的位置。`jsx(type, props, key)` 的第三个参数是 `key`，它不再出现在 `props` 里。这是有意的设计：`key` 是调和算法的元信息，不属于组件可见的属性，把它从 `props` 里拿掉，可以避免组件意外读取或透传 `key`。

第三处是产物函数的数量。单子节点用 `jsx`，多静态子节点用 `jsxs`，开发环境用 `jsxDEV`。`jsxs` 的存在是为了复用同一个数组引用，减少每次渲染的分配；`jsxDEV` 则多带 `source`、`self` 等调试信息，用于定位是哪个文件哪一行产生的元素。

```mermaid
flowchart TB
    A["源码中的 JSX 表达式"] --> B["Babel 解析为 AST"]
    B --> C{"runtime 选项"}
    C -->|classic| D["生成 React.createElement 调用"]
    C -->|automatic| E["生成 jsx / jsxs 调用"]
    E --> F["import { jsx } from react/jsx-runtime"]
    D --> G["运行时执行 createElement"]
    F --> H["运行时执行 jsx"]
    G --> I["ReactElement 对象"]
    H --> I
    I --> J["reconciler 转为 Fiber"]
    J --> K["commit 阶段写入真实 DOM"]
```

## 运行时的最后一公里

编译产物只是函数调用，真正把描述变成对象的是 React 运行时。顺着源码看这条路径：`react` 包的 `src/jsx` 目录下有一个分流文件，开发环境走 `jsxDEV`，生产环境走 `jsx`。继续往下会看到 `jsx` 最终调用的是元素工厂，产出的是一个普通对象，也就是常说的 `ReactElement`。

```typescript
// ReactElement 的核心字段（精简自 react 包）
interface ReactElement {
  $$typeof: symbol;          // REACT_ELEMENT_TYPE，用于运行时类型校验
  type: string | Function;   // 标签名或组件函数
  key: string | null;
  ref: unknown;
  props: Record<string, unknown>;
  _owner: unknown;           // 仅开发环境，指向创建它的组件
}
```

`$$typeof` 这个字段值得单独说。它用 `Symbol.for('react.element')` 生成，作用是防止 XSS 场景下攻击者构造一个看似合法的对象被 React 当作元素渲染。因为 `Symbol` 无法被 JSON 序列化，从服务端透传的字符串永远伪造不出这个字段。

一句话概括：绕了一大圈，最后还是落到 `ReactElement`，这就是虚拟 DOM。更严谨的表述是，`ReactElement` 是不可变的描述对象，`Fiber` 是可复用的工作单元，两者是上下游关系而不是同一个东西。`jsx()` 负责前一半，`reconciler` 负责后一半。

## 工程迁移：三处配置决定成败

迁移的核心诉求是不再手写 `import React from 'react'`。这不是风格问题，而是 `jsx-runtime` 让编译器自己插入导入语句，源码里就不需要这个绑定了。

| 环节 | 旧配置 | 新配置 | 影响 |
|---|---|---|---|
| Babel | `runtime: 'classic'`（默认） | `runtime: 'automatic'` | 产物从 `createElement` 变为 `jsx` |
| TypeScript | `"jsx": "react"` | `"jsx": "react-jsx"` | 类型检查与产物对齐 |
| Vite / esbuild | `esbuild.jsx: 'transform'` | 默认 automatic | 开发态不再注入 React 绑定 |
| ESLint | `react/react-in-jsx-scope` 开启 | 关闭该规则 | 否则全量报未定义 React |

`@babel/preset-react` 的 `runtime` 选项还有一个配套参数 `importSource`，默认值是 `react`。它的用途是替换产物里的导入来源，比如某个渲染器需要从自己的包里取 `jsx`，就把 `importSource` 指过去。这条配置在跨渲染目标的组件库里是刚需，业务项目几乎用不到。

迁移时最容易踩的坑不是配置，而是版本。`react/jsx-runtime` 这个入口是 React 17 才有的，如果组件库的产物里写了 `import { jsx } from 'react/jsx-runtime'`，而宿主项目锁在 16.x，构建会直接报模块找不到。所以组件库发布时必须把 `react` 声明为 peerDependency，并且把最低版本写清楚，不能只写一个通配范围。

## API 速览

| API / 选项 | 所属 | 作用 | 注意点 |
|---|---|---|---|
| `React.createElement(type, props, ...children)` | react | classic 路线的元素工厂 | `key` 与 `ref` 从 props 中取出 |
| `jsx(type, props, key)` | react/jsx-runtime | automatic 路线的单子节点工厂 | `children` 在 props 内 |
| `jsxs(type, props, key)` | react/jsx-runtime | 多静态子节点工厂 | 复用同一个数组引用 |
| `jsxDEV(type, props, key, isStatic, source, self)` | react/jsx-runtime | 开发环境工厂 | 附带 `_source`、`_owner` 调试信息 |
| `runtime: 'automatic'` | @babel/preset-react | 切换编译路线 | 老项目需同步关掉 React 作用域检查 |
| `importSource` | @babel/preset-react | 替换运行时来源 | 自定义渲染器才需要 |
| `"jsx": "react-jsx"` | tsconfig | 类型与产物对齐 | 老版本 TS 不支持该值 |
| `Fragment` | react | 无宿主节点的分组 | 简写 `<>` 同样走 jsx |

## Demo 简单示例

用一段可运行的最小示例，把「同一份 JSX 的两种产物」摆在一起对照。下面这段不依赖任何构建工具，直接用函数模拟两套运行时工厂，观察产物结构差异。

```javascript
// 两个极简工厂，模拟 createElement 与 jsx 的行为差异
function createElement(type, props, ...children) {
  const { key, ...rest } = props || {};
  return { type, key: key ?? null, props: { ...rest, children } };
}

function jsx(type, props, key) {
  return { type, key: key ?? null, props: { ...props } };
}

// classic 产物
const a = createElement('ul', { key: 'list' },
  createElement('li', null, 'one'),
  createElement('li', null, 'two')
);

// automatic 产物
const b = jsx('ul', {
  children: [
    jsx('li', { children: 'one' }),
    jsx('li', { children: 'two' })
  ]
}, 'list');

console.log(a.props.children.length); // 2，子节点挂在数组上
console.log(b.props.children.length); // 2，子节点来自 props
console.log(a.key, b.key);            // list list，key 都不在 props 里
```

把这段跑一遍能看清两件事：`key` 在两条路线里都不进入 `props`；`children` 的承载位置不同，但读取方式一致。业务组件之所以对迁移无感，就是因为它们读的是 `props.children`，而不是函数参数。

再看迁移后的工程侧验证。改完配置后不一定真的走到了新路线，最可靠的验证方式是看构建产物里有没有 `jsx-runtime` 的导入。要注意 `@babel/preset-react` 的 `runtime` 默认是 `classic`，必须显式传入 `runtime: 'automatic'` 才会产出 `jsx-runtime`；按默认配置转译只会得到 `React.createElement`，下面的计数会误判为迁移没生效。

```bash
# 显式声明 automatic（preset 默认 classic，不写这条只会产出 createElement）
# babel.automatic.json 内容：{ "presets": [["@babel/preset-react", { "runtime": "automatic" }]] }
npx babel src/App.jsx --config-file ./babel.automatic.json

# 确认产物中出现 jsx-runtime，而不是 createElement
grep -c "jsx-runtime" dist/assets/*.js

# TypeScript 项目检查编译选项是否生效
npx tsc --showConfig | grep '"jsx"'
```

## 项目难点与解决方案

### 难点一：旧项目迁移后 key 警告暴增

**现状**：把 `runtime` 切到 automatic 之后，控制台出现大量 `Each child in a list should have a unique key` 警告，而这些列表在迁移前是正常的。

**原因**：旧代码里存在把 `key` 放在自定义 props 上再透传给子组件的写法，例如在包装组件里解构 `props` 拿到 `key` 再手动塞回去。classic 路线下 `key` 会被 `createElement` 从 props 中剔除，这种写法只是无效但不会报错；automatic 路线下 `key` 必须作为第三个参数传入，包装层如果丢掉了它，子元素就彻底失去了 key。

**解法**：把包装组件的签名改成显式接收 `key`，并在返回时作为第三个参数传下去。同时用 ESLint 的 `react/jsx-key` 规则做静态拦截，避免再次出现。对于 `React.cloneElement` 的调用点要逐个检查，它的第二个参数可以覆盖 key，但必须显式写。

### 难点二：Monorepo 内组件库与宿主的 React 版本错配

**现状**：组件库按新路线构建，发布到业务项目后构建报错，提示找不到 `react/jsx-runtime`。

**原因**：组件库把 `react` 打进了自己的 dependencies 并参与打包，产物中引用了 `react/jsx-runtime`，而宿主项目的 React 版本低于 17，这个入口并不存在。版本不匹配的问题被构建工具延迟到了运行时或安装时暴露。

**解法**：组件库把 `react` 与 `react-dom` 全部移到 peerDependencies，并写明 `>=17`；构建时用 external 排除这两个包；在包管理器层面用 overrides 或 resolutions 锁死单一版本，避免依赖树里出现两份 React。发布前加一条冒烟检查，直接 `require('react/jsx-runtime')` 验证入口可用。

### 难点三：自定义渲染目标下 importSource 配错

**现状**：为某个非 DOM 渲染目标做适配时，产物能构建但运行时报 `jsx is not a function`。

**原因**：只改了 `importSource`，没有确认目标包是否真的导出了 `jsx` 与 `jsxs`。有些自研渲染器只实现了 `createElement`，automatic 路线对它是不可用的。

**解法**：先确认目标包入口的导出清单，缺少 `jsx` 就退回 classic 路线，或者在该包内补一层 `jsx` 的适配导出，内部转调 `createElement`。配置层面用 `runtime` 显式声明，不要依赖默认值，因为不同 Babel 版本的默认值策略曾经变过。

## 面试考点精讲

### 题目1：JSX 是什么，它最终被编译成了什么？

**【标准答案】**
> JSX 是一套面向编译器的语法扩展，最终被编译成对元素工厂函数的调用，再由运行时产出 `ReactElement` 对象。

① **定位是语法而非运行时**：JSX 全称 JavaScript XML，描述的是在 JS 中书写标签结构的约定，浏览器与 Node 都无法直接执行。它能成立的前提是存在可解析的文法并能产出 AST，所以它天生依赖一次转译。

② **转译入口是 Babel 插件**：实际干活的是 `@babel/plugin-transform-react-jsx`，`@babel/preset-react` 只是把插件打包成预设。配置 `runtime: 'classic'` 时产物是 `React.createElement(type, props, ...children)`，配置 `runtime: 'automatic'` 时产物是 `import { jsx } from 'react/jsx-runtime'` 并调用 `jsx(type, props, key)`。

③ **运行时产出 ReactElement**：`jsx` 与 `createElement` 都只是工厂函数，返回一个带 `$$typeof`、`type`、`key`、`props` 的普通对象。`$$typeof` 用 `Symbol.for('react.element')` 生成，用来防止外部构造的伪造对象被当作元素渲染。

④ **与 Fiber 是上下游关系**：`ReactElement` 是不可变的描述对象，每次渲染重新创建；`Fiber` 是可复用的工作单元，承载 `child`、`sibling`、`return` 与调度优先级。调和器把 Element 映射为 Fiber，提交阶段才写入真实 DOM。所以把 JSX 直接等同于虚拟 DOM 并不准确。

**【场景延伸】**
- 面试官追问 JSX 与 Vue 模板的编译差异。答：模板结构受约束，编译器可做静态分析与靶向更新；JSX 表达力等同 JS，编译期优化空间小，性能压力更多落在运行时与手动记忆化上。
- 面试官问为什么不直接用模板字符串拼 HTML。答：字符串拼接丢失了结构信息，无法在编译期校验标签闭合与属性类型，也无法让运行时拿到可调和的对象树，安全性与可维护性都更差。
- 面试官问 JSX 里能不能写 if 语句。答：不能写语句，因为 JSX 出现在表达式位置，条件逻辑要用三元表达式、逻辑与短路或提前抽变量解决。

**【追问】**
- 为什么 `key` 不在 `props` 里？答：`key` 属于调和算法的元信息而非组件属性，把它从 props 剔除可以避免组件误读或透传，也避免业务代码依赖一个不该被依赖的值。
- `jsxs` 和 `jsx` 有什么区别？答：`jsxs` 用于多静态子节点的场景，内部复用同一个数组引用减少分配，两者产出的元素结构一致。
- 开发环境为什么用 `jsxDEV`？答：它额外携带 `source` 与 `self`，能定位元素由哪个文件哪一行创建，生产环境为了体积与性能会走 `jsx`。

**【易错】** 把 JSX 说成字符串模板或说成运行时的虚拟 DOM 构造函数，都错在跳过了编译期这一环。

### 题目2：React 17 引入 jsx-runtime 解决了什么问题，classic 与 automatic 的本质区别是什么？

**【标准答案】**
> 本质区别在于产物由谁提供：classic 依赖作用域内的 `React` 绑定，automatic 由编译器自动从 `react/jsx-runtime` 导入工厂，源码不再需要 `import React`。

① **解耦了源码与运行时绑定**：classic 产物是 `React.createElement`，这要求每个 JSX 文件都在作用域里有 `React` 标识符，否则运行时直接 `ReferenceError`。automatic 把导入语句交给编译器插入，开发者不必关心绑定，也避免了忘记导入导致的低级错误。

② **产物更贴近优化目标**：`jsx` 不再把子节点作为变长参数传递，而是统一放进 `props.children`，省掉了变长参数展开与 `arguments` 处理，静态 children 数组可整体复用。`key` 升为独立参数，让运行时明确知道它不参与 props 合并。

③ **支持替换运行时来源**：`importSource` 选项可以指定产物从哪个包导入 `jsx`，这让非 DOM 渲染目标可以拥有自己的运行时实现，而不必强行复用 `react` 包。classic 路线做不到这一点，因为它把绑定名写死成了 `React`。

④ **代价是最低版本抬升**：`react/jsx-runtime` 是 React 17 才提供的入口，组件库若按新路线构建，就必须把 peer 依赖的最低版本写到 17 以上。这是选择 automatic 放弃兼容旧版本的直接代价，也是为什么老项目迁移要先统一 React 版本而不是先改配置。

**【场景延伸】**
- 面试官问迁移到 automatic 后要不要删掉文件里的 `import React`。答：可以删，但如果代码里还用到 `React.useState` 或 `React.Fragment` 这类命名空间访问，就仍需保留，稳妥做法是先改为具名导入再删默认导入。
- 面试官问 Vite 项目为什么没配 Babel 也能用 JSX。答：Vite 开发态用 esbuild 处理 JSX，默认采用 automatic 语义，生产构建交给 Rollup 配合插件，Babel 配置只在使用 `@vitejs/plugin-react` 的 Babel 路径时才生效。
- 面试官问自定义渲染器怎么接。答：设置 `importSource` 指向目标包，并确保该包导出 `jsx` 与 `jsxs`，否则退回 `runtime: 'classic'`。

**【追问】**
- 迁移后控制台报 `React is not defined` 是什么原因？答：产物仍走 classic 但源码删了 React 导入，检查 Babel 的 `runtime` 与 TS 的 `jsx` 选项是否都切到了新值。
- `@babel/preset-react` 与插件是什么关系？答：预设是插件集合，`preset-react` 内部包含 `plugin-transform-react-jsx` 等插件，直接配插件粒度更细，配预设更省事。

**【易错】** 把 automatic 说成只是「不用 import React」的语法糖，忽略了产物函数、`key` 位置、`children` 承载方式三处实质变化。

### 题目3：为什么 JSX 中的 key 不能通过 props 传给子组件，它到底被谁消费？

**【标准答案】**
> `key` 由编译产物交给运行时，最终被调和算法的 diff 过程消费，它是节点身份标识而不是业务属性。

① **编译期就被剥离**：classic 路线下 `createElement` 从 props 中取出 `key` 与 `ref`，不放进元素的 props；automatic 路线下 `key` 是 `jsx(type, props, key)` 的第三个参数，从一开始就不在 props 对象里。两条路线行为一致，组件内部读 `props.key` 永远是 `undefined`。

② **消费方是协调器**：`key` 与 `type` 一起构成同级节点的匹配依据。同一层级内 `key` 相同且 `type` 相同的节点会被复用，其余走删除与新建。没有 `key` 时协调器退化为按索引匹配，列表插入或排序会导致状态错位。

③ **提升到父级才有效**：`key` 只在直接父级的同级比较中生效。写在组件内部的最外层元素上没有意义，因为协调器比较的是父元素 `children` 列表里的兄弟节点，组件内部那层已经是另一个层级。

④ **透传要靠显式参数**：包装组件若需要把 `key` 传给内部元素，必须把 `key` 作为独立参数接住再传，不能指望从 props 解构。这是 automatic 路线迁移时最容易漏掉的一处，也是 key 警告集中爆发的根因。

**【场景延伸】**
- 面试官问用数组索引当 key 什么时候会出问题。答：列表存在插入、删除、排序时索引会漂移，节点被错误复用导致输入框内容或组件内部状态串位，稳定业务 id 才安全。
- 面试官问 key 变化会发生什么。答：协调器判定为不同类型节点，直接卸载旧节点并挂载新节点，组件内部状态与副作用全部重建，这常被用来强制重置表单。
- 面试官问 Fragment 需不需要 key。答：用带 key 的列表场景下，`<Fragment key={id}>` 是合法且必要的写法，简写 `<>` 不接受任何属性因此不能带 key。

**【追问】**
- `ref` 为什么也不在 props 里？答：`ref` 同样属于运行时元信息，React 18 之前由 `createElement` 剥离，19 起可作为普通 prop 传入函数组件，但读取方式仍是 `ref.current`。
- 两个元素 key 相同会怎样？答：控制台给出重复 key 警告，协调器行为不可预期，可能出现节点复用错乱或渲染丢失。

**【易错】** 认为 key 只是给开发者看的提示，实际上它是 diff 匹配的输入，直接决定节点复用还是重建。

## 参考文档

- [React 官方文档：Writing Markup with JSX](https://react.dev/learn/writing-markup-with-jsx)
- [React 官方博客：Introducing the New JSX Transform](https://react.dev/blog/2020/09/22/introducing-the-new-jsx-transform)
- [Babel 文档：@babel/preset-react](https://babeljs.io/docs/babel-preset-react)
- [Babel 文档：@babel/plugin-transform-react-jsx](https://babeljs.io/docs/babel-plugin-transform-react-jsx)
- [React 源码：packages/react/src/jsx/ReactJSX.js](https://github.com/facebook/react/blob/main/packages/react/src/jsx/ReactJSX.js)
- [React 源码：packages/react/src/ReactElement.js](https://github.com/facebook/react/blob/main/packages/react/src/ReactElement.js)
- [TypeScript 文档：JSX 编译选项](https://www.typescriptlang.org/tsconfig#jsx)

## 总结

JSX 的价值不在书写便利，而在于它把「结构描述」变成了一种可被编译器完整分析的中间形态。理解它要抓住三个锚点：编译期由 Babel 插件把标签转成工厂调用，运行时的 `jsx` 与 `jsxDEV` 负责产出带 `$$typeof` 的 `ReactElement`，协调器再把 Element 转成可调度的 Fiber。

classic 与 automatic 的取舍，表面看是少写一行 `import React`，实质是把运行时绑定的控制权从源码交给编译器。这个转移换来了产物精简与渲染目标可替换，代价是组件库必须把 React 最低版本抬到 17，并且要重新审视所有依赖 `key`、`children` 位置的封装代码。

迁移的正确顺序是先统一版本、再改配置、最后清代码，三步都验证过再合并。顺序颠倒的结果通常是构建能过、运行时报警，排查成本反而更高。
