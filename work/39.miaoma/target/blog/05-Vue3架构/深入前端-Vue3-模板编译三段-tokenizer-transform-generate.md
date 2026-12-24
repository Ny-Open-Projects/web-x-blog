# 深入前端: Vue3-模板编译三段：tokenizer、transform、generate

> 模板不是运行时才解析的字符串，构建期就被编译成渲染函数。本文按 tokenizer、transform、generate 三段拆开，落到真实函数名、真实 AST 结构与真实产物形态。

## 纲要

- 编译在 Vue 3 整体架构中的位置
- 三段流水线的输入与输出
- 第一段 tokenizer：逐字符状态机
  - 状态枚举与指针推进
  - 文本、插值、开始标签、结束标签的切分
- 第二段 transform：从 AST 到 AST
  - 节点转换与指令降级
  - 静态提升、事件缓存、PatchFlags 标注
- 第三段 generate：拼接渲染函数源码
- 编译产物对照：模板写什么，产物长什么样
- 编译期优化与运行时的配合
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 编译在整体架构中的位置

Vue 3 的源码按职责切成三块：编译（compiler）、响应式（reactivity）、运行时（runtime）。这三块不是并列的功能模块，而是一条时间线上的三个阶段：编译发生在构建期，响应式负责状态追踪，运行时负责把虚拟节点落到真实 DOM 上。

编译器本身又拆成三个包，职责边界很清楚：

| 包 | 职责 | 典型入口 |
|---|---|---|
| `compiler-core` | 与平台无关的编译主流程，平台差异通过 options 注入 | `baseParse`、`transform`、`generate`、`baseCompile` |
| `compiler-dom` | 浏览器平台的补充：DOM 专属指令、属性、事件修饰符 | `compile`、`parserOptions`、`transformStyle` |
| `compiler-sfc` | 单文件组件解析：把 `.vue` 拆成 script、template、style 三块分别编译 | `parse`、`compileScript`、`compileTemplate`、`compileStyle` |

单文件组件的处理链路是这样的：`compiler-sfc` 先用 `parse` 把 SFC 切成三块，`compileScript` 处理 `<script>` 与 `<script setup>`，`compileTemplate` 调用 `compiler-dom` 的 `compile` 处理模板，`compileStyle` 处理样式。模板这一路最终产出一段 ESM 源码，交给打包器（`vite-plugin-vue` 或 `vue-loader`）继续处理。

```mermaid
flowchart LR
    A[.vue 单文件] --> B[compileScript]
    A --> C[compileTemplate]
    A --> D[compileStyle]
    C --> E[baseParse]
    E --> F[模板 AST]
    F --> G[transform]
    G --> H[带优化的 AST]
    H --> I[generate]
    I --> J[render 函数源码]
    J --> K[打包构建]
    K --> L[运行时创建 VNode]
    L --> M[patch 到真实 DOM]
```

这里有一个常见误解：以为模板是在浏览器里被解析的。带运行时编译器的完整版 `vue` 确实支持运行时编译（`template` 选项），但工程里用的是只带运行时的 `vue.runtime.esm-bundler.js`，模板在构建期就没了，产物里只有渲染函数。

## 三段流水线的输入与输出

`baseCompile` 是整个流程的总调度，做的事情可以概括成三行：

```typescript
export function baseCompile(template: string | RootNode, options: CompilerOptions = {}) {
  const onError = options.onError || defaultOnError
  const ast = isString(template) ? baseParse(template, options) : template
  transform(ast, {
    ...options,
    nodeTransforms: [transformElement, transformText, transformIf, transformFor, ...(options.nodeTransforms || [])],
  })
  return generate(ast, options)
}
```

这里有个容易踩的默认行为：`baseCompile` 与 `compiler-dom` 的 `compile` 对 `hoistStatic`、`cacheHandlers` 默认都是关的，`...options` 只是把调用方给的值透传下去。默认打开这两项的是 `@vue/compiler-sfc` 的 `compileTemplate`（以及 `vue-loader`、`@vitejs/plugin-vue` 的模板编译链路）；直接用 `compile()` 做 demo 时，产物里不会自动出现 `_hoisted_n` 或 `_cache[0]`。

三段的契约非常干净：字符串进，AST 出；AST 进，AST 出；AST 进，代码字符串出。中间的 AST 是唯一在三个阶段之间流转的数据结构，所以理解 AST 的节点类型，等于掌握了整条流水线的公共语言。

| 阶段 | 入口函数 | 输入 | 输出 | 核心数据结构 |
|---|---|---|---|---|
| 第一段 | `baseParse` | 模板字符串 | 抽象语法树 | `RootNode`、`ElementNode`、`TextNode`、`InterpolationNode`、`AttributeNode`、`DirectiveNode` |
| 第二段 | `transform` | 原始 AST | 打过标记的 AST | `VNodeCall`、`CompoundExpression`、`IfNode`、`ForNode`、`PatchFlags` |
| 第三段 | `generate` | 打过标记的 AST | 渲染函数源码 | `CodegenContext`、`code` 缓冲区、`helpers` 集合 |

AST 节点用数字常量区分类型，`NodeTypes` 里常用的几个是：`ROOT` 为 0、`ELEMENT` 为 1、`TEXT` 为 2、`COMMENT` 为 3、`SIMPLE_EXPRESSION` 为 4、`INTERPOLATION` 为 5、`ATTRIBUTE` 为 6、`DIRECTIVE` 为 7、`COMPOUND_EXPRESSION` 为 8。这个枚举贯穿三段，后面的转换和代码生成全靠它分支。

## 第一段 tokenizer：逐字符状态机

`baseParse` 内部维护一个 `Tokenizer` 实例，核心是一个 `while` 循环加 `switch`，每次只处理一个字符，处理完推进 `index`。下面这段按 3.4 及以前的接口示意；3.5 起 `Tokenizer` 是模块级单例（`baseParse` 每次只调 `reset()` 复用），`parse(input)` 接收入参、缓冲字段是 `buffer`，`reset/getPos/peek/fastForwardTo` 等方法也对外可见：

```typescript
parse() {
  while (this.index < this.source.length) {
    const c = this.source.charCodeAt(this.index)
    switch (this.state) {
      case State.Text:
        this.stateText(c)
        break
      case State.InterpolationOpen:
        this.stateInterpolationOpen(c)
        break
      case State.Interpolation:
        this.stateInterpolation(c)
        break
      case State.InTagName:
        this.stateInTagName(c)
        break
      case State.BeforeAttrName:
        this.stateBeforeAttrName(c)
        break
      case State.InClosingTagName:
        this.stateInClosingTagName(c)
        break
      default:
        this.index++
    }
  }
}
```

状态机的价值在于把「当前处于什么上下文」显式化了。同样是 `<` 字符，在文本状态下意味着一个标签开始，在属性值里只是普通字符。用状态变量记住上下文，就能用一套循环处理全部语法，不需要为每种情况写一个正则。

状态推进的规则可以按输入形态归成四类：

| 输入形态 | 进入状态 | 产出 |
|---|---|---|
| 普通文本 | `State.Text` | `TextNode`，遇到 `<` 或 `{{` 退出 |
| 插值 `{{ expr }}` | `State.InterpolationOpen` 后转 `State.Interpolation` | `InterpolationNode`，内容包成 `SimpleExpression` |
| 开始标签 `<div` | `State.InTagName` | `ElementNode`，属性逐个进 `AttributeNode` 或 `DirectiveNode` |
| 结束标签 `</div` | `State.InClosingTagName` | 关闭当前节点，弹栈 |

标签的嵌套关系靠一个栈维护。遇到开始标签，新建 `ElementNode` 挂到 `currentParent.children` 上，然后把自己压栈变成新的 `currentParent`；遇到结束标签，比对标签名后弹栈。自闭合标签（`<img />`）不压栈，注释（`<!-- -->`）单独走 `State.InCommentLike` 分支产出 `CommentNode`。

属性解析是 tokenizer 里分支最多的部分。`id="app"` 走静态属性，产出 `AttributeNode`，`name` 与 `value` 都是字符串；`v-if="ok"` 或 `:id="x"` 或 `@click="fn"` 走指令分支，产出 `DirectiveNode`，带 `name`、`rawName`、`arg`、`modifiers`、`exp` 五个字段。这个区分很关键，因为第二段的转换逻辑完全不同：静态属性直接进 props 对象，指令要走 `directiveTransforms`。

`compiler-dom` 在 tokenizer 之上补了一层平台逻辑：`isVoidTag` 判断哪些标签不需要闭合，`isNativeTag` 判断是不是原生标签，`decodeEntities` 处理 `&nbsp;` 这类实体。这些都以 options 的形式注入，`compiler-core` 本身不认识任何具体的 HTML 标签。

## 第二段 transform：从 AST 到 AST

`transform` 是一次深度优先遍历，每个节点在进入（enter）和离开（exit）两个时机各被处理一次。之所以要两个时机，是因为很多转换依赖子节点已经处理完：比如 `transformElement` 要在 exit 阶段才能拿到子节点转换后的结果，拼出完整的 `VNodeCall`。

```typescript
export function traverseNode(node: ParentNode, context: TransformContext) {
  context.currentNode = node
  const { nodeTransforms } = context
  const exitFns: (() => void)[] = []
  for (const transform of nodeTransforms) {
    const onExit = transform(node, context)
    if (onExit) exitFns.push(onExit)
  }
  switch (node.type) {
    case NodeTypes.INTERPOLATION:
      context.helper(TO_DISPLAY_STRING)
      break
    case NodeTypes.IF:
      for (let i = 0; i < node.branches.length; i++) {
        traverseNode(node.branches[i], context)
      }
      break
    case NodeTypes.ELEMENT:
    case NodeTypes.ROOT:
      traverseChildren(node, context)
      break
  }
  context.currentNode = node
  let i = exitFns.length
  while (i--) exitFns[i]()
}
```

`context.helper()` 登记运行时 helper，最后在 `generate` 阶段统一生成 import 语句。这是编译期与运行时的第一个耦合点：模板里用了插值，产物就一定要引入 `toDisplayString`。

第二段的核心转换有五类：

| 转换 | 输入节点 | 输出 | 作用 |
|---|---|---|---|
| `transformElement` | `ELEMENT` | `VNodeCall` | 把元素节点降级成创建 VNode 的调用表达式 |
| `transformText` | 文本与插值混合的子节点 | `COMPOUND_EXPRESSION` | 把 `hello {{ name }}` 拼成一个字符串表达式 |
| `transformIf` | 带 `v-if` 的元素 | `IF` 节点与多个 `IF_BRANCH` | 把指令变成三元或 `if` 分支结构 |
| `transformFor` | 带 `v-for` 的元素 | `FOR` 节点 | 把循环变成 `renderList` 调用 |
| `transformExpression` | 表达式字符串 | `SIMPLE_EXPRESSION` | 给标识符加 `_ctx.` 前缀，处理 `prefixIdentifiers` |

`transformElement` 是最重的一个。它要做两件事：一是把标签名解析成具体的调用（原生标签用 `createElementVNode`，组件用 `resolveComponent` 包一层），二是把属性整理成 props 对象并顺带算出 `PatchFlags`。

```typescript
// 简化后的核心逻辑
export const transformElement: NodeTransform = (node, context) => {
  return function postTransformElement() {
    const { tag, props } = node
    const isComponent = !context.options.isNativeTag(tag)
    const vnodeTag = isComponent ? createCallExpression(context.helper(RESOLVE_COMPONENT), [createSimpleExpression(tag, true)]) : `"${tag}"`
    let patchFlag, dynamicProps
    const children = node.children
    let vnodeProps
    if (props.length > 0) {
      const propsBuildResult = buildProps(node, context, props)
      vnodeProps = propsBuildResult.props
      patchFlag = propsBuildResult.patchFlag
    }
    node.codegenNode = createVNodeCall(context, vnodeTag, vnodeProps, children, patchFlag, dynamicProps, isComponent)
  }
}
```

`buildProps` 里对每个属性做分类：静态属性值直接变成字符串字面量；`v-bind` 且值是常量时也当静态处理；`v-bind` 的值是动态表达式时，标记 `PatchFlags.PROPS` 并把属性名写进 `dynamicProps` 数组，运行时只比较这几个键。`v-on` 的内联函数默认就会被 `cacheHandlers` 缓存进 `_cache`，避免每次渲染都新建一个函数导致子组件 props 变化；是否缓存与 `.once`、`.capture`、`.stop` 这些修饰符无关，带修饰符只是产物键名变成 `onClickOnce`、`onClickCapture`。

静态提升（`hoistStatic`）在节点离开时判定：如果一个元素的所有属性都是静态的、子节点也全是静态的、没有 `ref`、没有 `v-once` 之外的副作用，就把整个 VNode 的创建挪到 render 函数外面，模块作用域里生成一个 `_hoisted_1` 常量。运行时每次渲染直接复用这个 VNode 对象，省掉创建开销。

`PatchFlags` 是第二段留给运行时的最重要的信息。它用位掩码标注这个节点哪些部分是动态的：

```typescript
export enum PatchFlags {
  TEXT = 1,
  CLASS = 1 << 1,
  STYLE = 1 << 2,
  PROPS = 1 << 3,
  FULL_PROPS = 1 << 4,
  NEED_HYDRATION = 1 << 5,
  STABLE_FRAGMENT = 1 << 6,
  KEYED_FRAGMENT = 1 << 7,
  UNKEYED_FRAGMENT = 1 << 8,
  NEED_PATCH = 1 << 9,
  DYNAMIC_SLOTS = 1 << 10,
  DEV_ROOT_FRAGMENT = 1 << 11,
}
```

一个节点可能同时有多个标记，所以用按位或组合。运行时 `patchElement` 里判断 `patchFlag & PatchFlags.CLASS` 决定要不要比对 class，判断 `patchFlag & PatchFlags.TEXT` 决定要不要更新文本，没有标记的节点直接跳过比对。

## 第三段 generate：拼接渲染函数源码

`generate` 不再操作树结构，只做字符串拼接。它维护一个 `CodegenContext`，里面有一个 `code` 缓冲区、一个 `indentLevel` 缩进层级、一个 `helpers` 集合，以及 `push`、`indent`、`deindent`、`newline` 四个方法。

输出分两部分：前导的 import 与 render 函数体。

```typescript
export function generate(ast: RootNode, options: CodegenOptions = {}) {
  const context = createCodegenContext(ast, options)
  const { push, newline, indent, deindent } = context
  genFunctionPreamble(ast, context)
  push(`function render(_ctx, _cache) {`)
  indent()
  push(`return `)
  if (ast.codegenNode) {
    genNode(ast.codegenNode, context)
  } else {
    push(`null`)
  }
  deindent()
  push(`}`)
  return { ast, code: context.code, preamble: context.preamble }
}
```

`genFunctionPreamble` 负责生成 helper 的 import。如果编译模式是 `module`，产物是 `import { toDisplayString as _toDisplayString } from "vue"`；如果是 `function` 模式（运行时编译），helper 从 `Vue` 全局对象上取，产物变成 `const _Vue = Vue`。

`genNode` 是一个大 `switch`，按节点类型分派到 `genElement`、`genText`、`genInterpolation`、`genIf`、`genFor`、`genCallExpression`、`genObjectExpression`。每个分支只负责把自己那一段写进缓冲区，缩进由 `indent` 与 `deindent` 控制。这种写法看起来朴素，但产物可读性很好，调试时能直接看懂。

编译产物长什么样，用一段模板对照最直观：

```html
<div id="app">
  <p>{{ msg }}</p>
  <p class="static">hello</p>
</div>
```

编译后的产物（省略了部分 helper，以下为 Vue 3.4 及以前口径）：

```javascript
import { toDisplayString as _toDisplayString, createElementVNode as _createElementVNode, openBlock as _openBlock, createElementBlock as _createElementBlock } from "vue"

const _hoisted_1 = { class: "static" }
const _hoisted_2 = _createElementVNode("p", _hoisted_1, "hello")

export function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("div", { id: "app" }, [
    _createElementVNode("p", null, _toDisplayString(_ctx.msg), 1 /* TEXT */),
    _hoisted_2
  ]))
}
```

这段产物里有三个信息点。第一，`_ctx.msg` 说明模板里的标识符被加上了渲染上下文前缀。第二，`1 /* TEXT */` 就是 `PatchFlags.TEXT`，运行时只看文本。第三，在 Vue 3.4 及以前，静态的 `<p class="static">` 被提到了模块作用域，变成 `_hoisted_2`，每次渲染复用同一个 VNode；3.5 起编译器改为按组件实例把静态 VNode 缓存进 `_cache`（产物形如 `_cache[0] || (_cache[0] = _createElementVNode("p", _hoisted_1, "hello", -1 /* CACHED */))`），不再生成模块级的 `_hoisted_2`，正是为了避开多实例共享同一可变 VNode 的风险。

`_openBlock()` 与 `createElementBlock` 是 Block Tree 的入口。编译期把可能变化的节点收集到当前 block 的 `dynamicChildren` 数组里，运行时 patch 只遍历这个数组，跳过整棵静态子树。这是编译期优化在运行时兑现的第二个点。

## API 速览

| API | 所属包 | 作用 |
|---|---|---|
| `compile(template, options)` | `compiler-dom` | 浏览器平台的编译入口，返回 `{ code }` |
| `baseCompile(template, options)` | `compiler-core` | 平台无关的编译主流程 |
| `baseParse(template, options)` | `compiler-core` | 第一段，字符串到 AST |
| `transform(ast, options)` | `compiler-core` | 第二段，AST 到 AST，执行 nodeTransforms |
| `generate(ast, options)` | `compiler-core` | 第三段，AST 到代码字符串 |
| `compileTemplate(options)` | `compiler-sfc` | SFC 中 `<template>` 块的编译入口 |
| `compileScript(descriptor, options)` | `compiler-sfc` | 处理 `<script>` 与 `<script setup>`，展开宏 |
| `compileStyle(options)` | `compiler-sfc` | 处理 `<style>`，支持 scoped 与预处理器 |
| `registerRuntimeHelpers(helpers)` | `compiler-core` | 注册自定义运行时 helper 名称 |

## Demo 简单示例

先用官方编译器看真实产物，再手写一个极简 tokenizer 理解状态机。

```javascript
// demo-compile.mjs
import { compile } from '@vue/compiler-dom'

const template = `<div :class="cls">{{ msg }}</div>`
const { code } = compile(template, { mode: 'module', prefixIdentifiers: true })
console.log(code)
```

输出里可以看到 `_ctx.cls`、`_ctx.msg`，产物标记是 `3 /* TEXT, CLASS */`：`:class` 走的是 class 专用通道，产出 `PatchFlags.CLASS`（2），与文本的 `PatchFlags.TEXT`（1）按位或成 3。同一个节点只有一个 flag，不会出现「两个标记」。把 `:class` 换成 `:id` 这类普通属性，才会看到 `8 /* PROPS */`（`v-html` 实测也是 `8 /* PROPS */, ["innerHTML"]`）；换成 `class="fixed"` 后只剩 `1 /* TEXT */`。

下面这个 60 行的 tokenizer 只处理文本、插值和成对标签，用来体会状态机的推进方式：

```javascript
function tokenize(input) {
  let i = 0
  const tokens = []
  let state = 'text'
  let buffer = ''

  const flushText = () => {
    if (buffer) {
      tokens.push({ type: 'text', value: buffer })
      buffer = ''
    }
  }

  while (i < input.length) {
    const c = input[i]

    if (state === 'text') {
      if (c === '<') {
        flushText()
        state = 'tagOpen'
        i++
        continue
      }
      if (c === '{' && input[i + 1] === '{') {
        flushText()
        state = 'interp'
        i += 2
        continue
      }
      buffer += c
      i++
      continue
    }

    if (state === 'interp') {
      if (c === '}' && input[i + 1] === '}') {
        tokens.push({ type: 'interp', value: buffer.trim() })
        buffer = ''
        state = 'text'
        i += 2
        continue
      }
      buffer += c
      i++
      continue
    }

    if (state === 'tagOpen') {
      if (c === '/') {
        state = 'tagClose'
        i++
        continue
      }
      const end = input.indexOf('>', i)
      const raw = input.slice(i, end)
      const [name, ...rest] = raw.split(/\s+/)
      const attrs = {}
      for (const item of rest) {
        const [k, v] = item.split('=')
        if (k) attrs[k] = (v || '').replace(/^"|"$/g, '')
      }
      tokens.push({ type: 'open', name, attrs })
      state = 'text'
      i = end + 1
      continue
    }

    if (state === 'tagClose') {
      const end = input.indexOf('>', i)
      tokens.push({ type: 'close', name: input.slice(i, end).trim() })
      state = 'text'
      i = end + 1
    }
  }
  flushText()
  return tokens
}

console.log(tokenize('<div id="app">hi {{ name }}</div>'))
```

输出的 token 序列是 `open`、`text`、`interp`、`close`，和 Vue 的 `baseParse` 产出的 AST 在结构上同构。差别在于真实实现要处理属性引号、注释、自闭合、实体解码、插值里的字符串字面量，所以状态数量从 4 个涨到 20 多个。

## 项目难点与解决方案

### 难点一：表达式作用域与标识符前缀

**现状**：手写编译插件时，模板里的 `msg` 在产物里必须变成 `_ctx.msg`，否则渲染函数执行时找不到变量。但表达式里还可能有局部变量（`v-for` 的 item）、全局对象（`Math`、`Date`）、字面量属性（`obj.msg` 里的 `msg` 不能加前缀）。

**原因**：编译期没有运行时作用域信息，只能靠静态分析判断哪个标识符是组件状态，哪个是局部变量。`prefixIdentifiers` 打开时走 `transformExpression`，用 `@babel/parser` 把表达式解析成 AST 再逐个标识符改写；关闭时产物用 `with (_ctx) { ... }` 包住，靠 JS 的作用域链兜底，代价是严格模式下不可用且性能更差。

**解法**：需要兼容旧构建链时保留 `with` 模式；现代构建统一开 `prefixIdentifiers`，并在自定义 `nodeTransforms` 里先于 `transformExpression` 注册，把局部变量登记到 `context.identifiers`，避免被误加前缀。判断依据是 `context.prefixIdentifiers` 与 `context.inVOnce`，不要自己写正则去认标识符。

### 难点二：静态提升的判定边界

**现状**：为了减少 VNode 创建开销，编译器会把纯静态子树提到模块作用域。但一旦判定错误，就会出现「静态节点引用了动态数据」「多个组件实例共享同一个 VNode 导致状态串味」这类隐蔽 bug。

**原因**：`hoistStatic` 的判定条件不止「看起来是静态的」。带 `ref` 的节点不能提升（需要挂到实例上），带 `v-once` 的节点走单独的缓存逻辑，带 `key` 的动态列表子节点不能提升，包含组件的子树默认也不提升，因为组件实例与父级上下文绑定。`transformElement` 还要确认 `patchFlag` 为 0，否则说明有动态绑定。

**解法**：不要手写提升规则，交给 `hoistStatic`，需要干预时用 `/* @vue/hoist */` 注释或 `v-once` 显式控制。排查串味问题时，先看产物里有没有 `_hoisted_n` 常量，再确认该节点的 props 是否真的全静态。SSR 场景额外注意：提升后的 VNode 在模块级只创建一次，服务端渲染时不能被多个请求复用同一份可变对象，所以 `ssrTransform` 会走另一套 `ssrCodegenTransform`，不复用客户端产物。

### 难点三：自定义组件与自定义元素的解析分叉

**现状**：模板里的 `<my-button>` 到底是组件还是原生标签，编译期必须给出确定答案。判错的结果是：组件被当成原生标签，产物里没有 `resolveComponent`，运行时报未知元素警告，插槽和 props 全部失效。

**原因**：`compiler-dom` 通过 `isNativeTag` 判断，默认实现基于 HTML 与 SVG 标签表。`<my-button>` 不在表里，理应走组件分支；但如果构建配置里把 `isCustomElement` 写成了宽泛的正则（例如匹配所有带连字符的标签），它就会被当成原生元素，`resolveComponent` 不再生成。

**解法**：`isCustomElement` 只声明真正的 Web Components 前缀，业务组件不要命中；Vue 组件用 PascalCase 或明确的目录约定。需要确认时直接看编译产物：出现 `_resolveComponent("my-button")` 说明走组件分支，出现 `_createElementVNode("my-button")` 说明被当成了原生标签。

## 面试考点精讲

### 题目1：Vue 3 的模板编译为什么拆成三段？每段各自解决什么问题

**【标准答案】**

> 三段是编译器的标准分层：前端做词法与语法分析产出 AST，中段做语义转换与优化标注，后端做目标代码生成，拆开是为了让平台差异与优化策略互不污染。

① **第一段解决「字符串怎么变成结构」**：`baseParse` 内部的 `Tokenizer` 用状态机逐字符扫描，把 `<div id="app">{{ msg }}</div>` 切成开始标签、属性、文本、插值、结束标签，再按栈的嵌套关系组装成 `RootNode` 与 `ElementNode`，这一步只认语法，不认语义。

② **第二段解决「结构怎么变成可执行语义」**：`transform` 做深度优先遍历，`transformElement` 把元素降级成 `VNodeCall`，`transformIf` 与 `transformFor` 把指令变成分支与循环节点，`transformExpression` 给标识符加 `_ctx.` 前缀，同时算出 `PatchFlags`、执行 `hoistStatic`，把优化信息写回 AST。

③ **第三段解决「语义怎么变成目标代码」**：`generate` 只做字符串拼接，`genFunctionPreamble` 生成 helper 的 import，`genNode` 按节点类型分派，最终产出 `export function render(_ctx, _cache) { ... }`，产物是标准 ESM，交给打包器继续处理。

④ **拆分的收益是平台可替换**：`compiler-core` 里没有任何具体 HTML 标签知识，`isNativeTag`、`isVoidTag`、`decodeEntities` 全部由 `compiler-dom` 以 options 注入。所以同一套主流程可以服务浏览器、SSR 与自定义平台，代价是多一层 options 传递与一次 AST 复制，而不是直接在解析时顺手生成代码。

**【机制串联】**

模板字符串 → `baseParse` 逐字符状态机 → AST → `transform` 深度优先遍历并标注 `PatchFlags` 与静态提升 → `generate` 拼接字符串 → render 函数 → 构建期产出 ESM。

**【场景延伸】**

- 如果团队要写一个把模板编译到小程序 DSL 的工具。答：复用 `compiler-core` 的 `baseParse` 与 `transform`，把 `generate` 换成小程序代码生成器，平台差异通过 options 注入，不要在 tokenizer 里改分支。
- 如果产物里出现了 `with (_ctx)` 想去掉。答：把编译选项 `prefixIdentifiers` 设为 true，走 `transformExpression` 的静态改写，产物就不再依赖 `with`，严格模式与 ESM 下都能跑。

**【追问】**

- `transform` 为什么每个节点要分 enter 和 exit 两个时机？答：因为很多转换依赖子节点已处理完，`transformElement` 必须在 exit 阶段才能拿到子节点转换结果并拼出完整 `VNodeCall`，enter 阶段只做前置登记。
- 静态提升后的 `_hoisted_1` 放在模块作用域，多个组件实例共享会不会出问题？答：在 Vue 3.4 及以前，只要节点完全静态、没有 `ref`、没有动态 props，共享是安全的；一旦节点持有实例状态或可变引用，`hoistStatic` 的判定会把它排除在外。3.5 起编译器干脆按组件实例缓存静态 VNode（`_cache` 加 `-1 /* CACHED */`），从根上避开多实例共享。

**【易错】** 把 `generate` 说成「把 AST 转成 VNode」。它只产出源码字符串，VNode 是运行时执行 render 函数才创建的，编译期不碰真实 DOM，也不碰 VNode 实例。

### 题目2：tokenizer 为什么用状态机逐字符扫描，而不是用正则一次性切分

**【标准答案】**

> 因为模板语法是上下文相关的，同一个字符在不同状态下含义完全不同，状态机把上下文显式化，正则做不到这一点。

① **上下文相关性**：`<` 在文本状态是标签开始，在属性值里只是普通字符；`{{` 在文本里是插值开始，在 `<script>` 的原始文本里不生效。正则要覆盖这些情况只能写成多层嵌套的巨型模式，可维护性迅速恶化。

② **复杂度可控**：`Tokenizer.parse()` 是一个 `while (this.index < this.source.length)` 加 `switch (this.state)` 的循环，每次只处理一个 `charCodeAt` 结果，时间复杂度 O(n)，空间只多一个状态变量与若干索引。

③ **增量与定位能力强**：状态机天然知道当前行号、列号与 `index`，报错时能精确指到「第 3 行第 12 列，期望属性名」。正则匹配失败只能给一个整体失败位置，做 IDE 高亮与错误提示时信息不够。

④ **可扩展性好**：新增一种语法（例如 SFC 的 `<template lang="pug">`）只需加一个状态与转移函数，不需要重写匹配规则；Vue 的 `Tokenizer` 正是通过 `State.InSFCRootTagName` 这类状态支持 SFC 场景，这是正则方案很难优雅做到的。

**【机制串联】**

读取 `charCodeAt(index)` → `switch (state)` 分派到 `stateText`、`stateInTagName`、`stateInterpolation` 等处理函数 → 修改 `state` 与 `index` → 触发 `onopentagname`、`onattribend` 等回调 → `baseParse` 侧用栈组装 AST。

**【场景延伸】**

- 需要支持自定义分隔符（例如 `${ }` 代替 `{{ }}`）。答：在 `State.Text` 里增加一个判断分支并把 `interpolationOpen` 改成可配置，状态机的转移表改一处即可，正则方案要改全部模式。
- 模板特别大导致编译慢。答：先确认是否开了 `hoistStatic` 与 `cacheHandlers`，再看是否在 `nodeTransforms` 里加了 O(n²) 的自定义遍历，tokenizer 本身是线性扫描，通常不是瓶颈。

**【追问】**

- 状态机的状态数量大概有多少？答：`State` 枚举覆盖文本、插值开闭、标签名、属性名、属性值（单双引号与无引号）、结束标签、注释、CDATA、SFC 根标签等，二十多个。
- tokenizer 和 parser 是同一个东西吗？答：不是。tokenizer 只负责切分出 token，parser（`baseParse` 里的 `parseChildren`）负责按嵌套关系把 token 组装成树，两者在同一文件里协作但职责不同。

**【易错】** 说 tokenizer 直接产出 AST。它产出的是 token 流与回调事件，树结构是 `parseChildren` 用栈拼出来的。

### 题目3：静态提升与 PatchFlags 各自省了什么？边界在哪里

**【标准答案】**

> 静态提升省的是 VNode 创建开销，PatchFlags 省的是 diff 比对范围，两者一个作用在创建阶段，一个作用在更新阶段。

① **静态提升省创建**：`hoistStatic` 把纯静态子树的 VNode 创建提到模块作用域，产物里出现 `const _hoisted_1 = _createElementVNode(...)`，render 函数每次执行只是引用这个常量，不再重复调用 `createElementVNode`，也不再重复创建 props 对象。

② **PatchFlags 省比对**：编译期为每个动态节点算出位掩码，`TEXT = 1`、`CLASS = 1 << 1`、`STYLE = 1 << 2`、`PROPS = 1 << 3`。运行时 `patchElement` 用按位与判断哪部分需要更新，没有标记的节点直接跳过，不再做全量 props 递归对比。

③ **Block Tree 省遍历**：`openBlock` 与 `createElementBlock` 把动态子孙收集进 `dynamicChildren`，更新时只遍历这个扁平数组，跳过整棵静态子树，树越深收益越大。

④ **边界在于正确性优先**：带 `ref` 的节点不能提升，因为它要挂到组件实例上；带动态 props、`v-once` 之外副作用、组件子树的节点不提升；`PatchFlags` 只在编译期能确定动态部分时才标注，遇到 `v-bind="obj"` 这种展开会退化成 `FULL_PROPS`，遇到插槽内容不确定会标 `DYNAMIC_SLOTS`。优化失效时编译器选择保守，不选择出错。

**【机制串联】**

`transformElement` 调 `buildProps` → 静态属性进 props 字面量、动态属性记入 `dynamicProps` 并置 `PatchFlags.PROPS` → `hoistStatic` 判定纯静态子树并提升 → `generate` 输出 `_hoisted_n` 与数字标记 → 运行时 `patchElement` 按位判断更新范围。

**【场景延伸】**

- 一个长列表每次更新都卡。答：先看产物里列表项有没有 `PatchFlags`，如果整块是 `FULL_PROPS`，说明属性用了对象展开，改成逐个 `:prop` 绑定就能恢复定向更新。
- 组件库希望产物更小。答：`hoistStatic` 会增加模块级常量，但省掉运行时创建；产物体积与运行性能要按场景权衡，首屏敏感的项目可以关掉 `hoistStatic` 观察。

**【追问】**

- 为什么 `PatchFlags` 用位掩码而不是枚举字符串？答：一个节点可能同时有多种动态部分，位掩码可以用一次按位与判断多项，且数字常量在产物里体积最小。
- 静态提升后的节点还能被 `patch` 修改吗？答：运行时不会去 patch 它，因为它不在 `dynamicChildren` 里；这也意味着提升的节点必须是真正不可变的，否则修改不会反映到视图。

**【易错】** 认为 `PatchFlags` 是运行时算出来的。它完全由编译期 `buildProps` 与 `transformElement` 静态推导，运行时只负责读这个数字。

## 参考文档

- Vue 3 官方文档，渲染函数与 JSX：https://cn.vuejs.org/guide/extras/render-function.html
- Vue 3 官方文档，模板编译优化说明：https://cn.vuejs.org/guide/extras/rendering-mechanism.html
- Vue 3 源码，编译入口 `compile.ts`：https://github.com/vuejs/core/blob/main/packages/compiler-dom/src/index.ts
- Vue 3 源码，解析器 `parse.ts`：https://github.com/vuejs/core/blob/main/packages/compiler-core/src/parse.ts
- Vue 3 源码，转换入口 `transform.ts`：https://github.com/vuejs/core/blob/main/packages/compiler-core/src/transform.ts
- Vue 3 源码，代码生成 `codegen.ts`：https://github.com/vuejs/core/blob/main/packages/compiler-core/src/codegen.ts
- Vue 3 源码，`PatchFlags` 定义：https://github.com/vuejs/core/blob/main/packages/shared/src/patchFlags.ts

## 总结

模板编译是一条单向流水线：`baseParse` 用状态机把字符串切成 token 并组装成 AST，`transform` 在深度优先遍历中把语法结构降级成 VNode 调用、算出 `PatchFlags`、执行静态提升，`generate` 把 AST 拼成渲染函数源码。

三段拆分的本质是把「语法」「语义」「目标代码」三种关注点分离，平台差异通过 options 注入，优化策略集中在第二段，代码生成只负责格式。理解了这条链路，再看产物里的 `_ctx.`、`_hoisted_n`、`1 /* TEXT */`、`_openBlock()` 就不再是黑盒，而是每一段留下的可验证痕迹。
