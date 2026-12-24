# 深入前端: Vue3-无代码平台的块模型与 JSON 驱动渲染

> 无代码平台的页面不是写出来的，是存出来的。存的是 JSON，渲染靠解释。本文从 block 协议的设计讲起，拆开物料注册表、页面 schema、递归渲染器三者的关系，并解释为什么渲染器要从编辑器里抽出来、远程物料怎么动态挂载、schema 为什么要带版本号。

## 纲要

- 从写页面到描述页面
- block 协议：type、props、children、id
- 物料元信息与页面实例数据的分离
- 页面协议与嵌套结构
- 物料注册表与插件化注册
- 渲染器的递归与动态组件
- 编辑端与运行端渲染器为什么要拆
- 远程物料的动态加载与失败兜底
- schema 版本与迁移
- 表达式求值的沙箱边界
- 性能：深递归与重渲染
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 从写页面到描述页面

普通项目的页面是组件树，编译后写死在 bundle 里。无代码平台的页面必须由非开发者配置出来，配置结果要能存进数据库、能跨版本回放、能被另一端的渲染器解释执行。所以它不能是代码，只能是一份结构化数据。

这份数据就是 schema。它描述「页面上有哪些块、每块的属性是什么、块之间怎么嵌套」，不描述「怎么渲染」。渲染逻辑固定在渲染器里，schema 只提供参数。常见做法是把物料统一称为 block，一个标题叫 `HeroTitleBlock`，一张图叫 `ImageBlock`，一个表单叫 `FormBlock`，页面就是这些 block 的数组。

这个转变带来两个直接后果。第一，渲染器成了唯一的解释器，它必须足够通用，能处理所有已注册的 block 类型。第二，schema 成了长期资产，用户配置的页面要能存活三年五年，物料升级不能把旧页面搞崩。后者是低代码平台真正的难点，比渲染本身难得多。

## block 协议：type、props、children、id

一个 block 的最小结构：

```typescript
interface BlockSchema {
  id: string
  type: string
  props: Record<string, unknown>
  children?: BlockSchema[]
  version?: string
}
```

四个字段各有职责。

`id` 是实例标识，用于拖拽排序、选中态、属性面板定位。它必须在页面内唯一，通常用时间戳加随机串生成。`id` 不参与渲染，但编辑器的所有交互都依赖它。

`type` 是物料类型，字符串，与注册表里的键一一对应。`type` 决定了渲染哪个组件，也决定了属性面板展示哪些字段。`type` 写错时渲染器找不到组件，必须有一个可见的降级占位，不能整页白屏。

`props` 是物料属性，结构由物料自己定义。`HeroTitleBlock` 的 `props` 可能是 `{ title: '欢迎', subtitle: '...', align: 'center' }`，`ImageBlock` 的 `props` 可能是 `{ src, alt, ratio }`。渲染器不理解 `props` 的语义，只负责透传。

`children` 是嵌套块，只有容器类物料才有。容器物料自己在模板里放一个渲染出口，渲染器把子块渲染进去。这个出口在 Vue 里就是 `<slot>`，或者由渲染器递归调用自己。

`version` 是可选的 schema 版本，用于迁移。没有它，物料升级后旧数据只能靠猜。

四个字段之外，实际平台还会加 `style`、`events`、`visible`、`locked` 这类扩展字段。原则是：渲染必须的最小集合保持在四个，其余都作为可选扩展，渲染器遇到不认识的字段直接忽略，保证向前兼容。

## 物料元信息与页面实例数据的分离

物料管理里有一条容易忽略的原则：编排后的数据和物料的元信息是两样东西，要分开存。

物料元信息描述「平台支持哪些块」：

```typescript
interface BlockMeta {
  type: string
  name: string
  icon: string
  category: 'basic' | 'form' | 'chart'
  defaultProps: Record<string, unknown>
  propsSchema: PropField[]
  version: string
}
```

页面实例数据描述「这个页面用了哪些块、属性是什么」，也就是上一节的 `BlockSchema`。

分开的理由有三个。第一，元信息是整个平台共享的，页面数据是每个页面独立的，混在一起会导致每次打开页面都携带全部物料描述。第二，元信息随平台版本升级，页面数据随用户编辑变化，生命周期不同。第三，编辑器左侧物料面板读元信息，画布读实例数据，两条读取路径分开，缓存策略才能不同。

本例把元信息单独放一份配置，实例数据放 store，正是这个划分。反过来把 `defaultProps` 塞进每个实例里，页面 JSON 会膨胀几倍，且物料默认值一改，旧页面全部不跟随。

## 页面协议与嵌套结构

页面协议是 block 数组的外层包装：

```typescript
interface PageSchema {
  id: string
  name: string
  version: string
  layout: {
    type: 'flow' | 'grid' | 'free'
    settings: Record<string, unknown>
  }
  blocks: BlockSchema[]
}
```

`layout` 决定排版方式。流式布局按文档流从上到下排，网格布局按行列对齐，自由布局用绝对定位。三者的拖拽算法完全不同，但渲染器可以共用，因为渲染只关心 block 树，排版交给容器组件。

嵌套结构是 schema 表达力的来源。一个 `RowBlock` 的 `children` 里放两个 `ColumnBlock`，每个 `ColumnBlock` 的 `children` 里再放内容块，就构成了分栏。渲染器递归处理 `children`，不需要为每种组合写特例。

递归要有深度上限。用户可以在容器里套容器，理论上能套无限层，实际超过五层就很难保住可读性；成本随层数与节点数增长，深层重渲染还会继续放大。编辑器应该在拖入时判断当前深度，超过阈值直接拒绝，并给出提示。这个限制写在前端比写在渲染器里更好，用户能立刻得到反馈。

## 物料注册表与插件化注册

渲染器拿到 `type` 之后要找到组件，这个映射就是注册表：

```typescript
const registry = new Map<string, Component>()

export function registerBlock(type: string, component: Component) {
  if (registry.has(type)) {
    console.warn(`block ${type} 已被注册，后注册的会覆盖先注册的`)
  }
  registry.set(type, markRaw(component))
}

export function getBlock(type: string): Component | undefined {
  return registry.get(type)
}
```

`markRaw` 不能漏。组件对象被 `reactive` 包一层之后，Vue 会尝试代理它的 `render`、`setup` 等字段，既浪费性能又可能触发奇怪的告警。注册表里的组件一律 `markRaw`，表示「这个对象永远不需要响应式」。

注册动作通过插件完成：

```typescript
const BlockPlugin = {
  install(app: App) {
    app.component('HeroTitleBlock', HeroTitle)
    registerBlock('hero-title', HeroTitle)
    registerBlock('image', ImageBlock)
  },
}
```

做框架开发时通常往插件方向靠。插件的价值在于注册时机可控：内置物料在 `app.use` 时注册，远程物料在加载完成后注册，第三方扩展通过同一个 `install` 接口接入，渲染器不需要知道物料从哪来。

注册表用 `Map` 而不是普通对象，还有一个安全考虑。`type` 来自用户配置的 JSON，如果注册表是普通对象，`type` 写成 `__proto__` 或 `constructor` 会命中原型链，渲染出意料之外的东西。`Map` 没有这个问题。

## 渲染器的递归与动态组件

渲染器的核心是一个递归组件：

```mermaid
flowchart TD
  A[PageSchema.blocks 数组] --> B[循环交给 BlockRenderer]
  B --> C{注册表查询 type}
  C -->|命中| D[component is 渲染物料]
  C -->|未命中| E[降级占位并告警]
  D --> F[props 整对象透传]
  D --> G[children 递归回 BlockRenderer]
  G --> B
  F --> H[物料渲染成 DOM]
```

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { getBlock } from './registry'
import type { BlockSchema } from './types'

const props = defineProps<{ schema: BlockSchema }>()

const component = computed(() => getBlock(props.schema.type))
const blockProps = computed(() => props.schema.props ?? {})
</script>

<template>
  <component :is="component" v-if="component" v-bind="blockProps">
    <BlockRenderer
      v-for="child in schema.children ?? []"
      :key="child.id"
      :schema="child"
    />
  </component>
  <div v-else class="block-missing">
    未知物料 {{ schema.type }}
  </div>
</template>
```

四个要点。

`<component :is>` 是动态组件的入口，`is` 接收组件对象或组件名字符串。传对象比传字符串快，也避免全局组件名冲突，所以注册表里存的是组件对象。

`v-bind="blockProps"` 把整个 `props` 对象摊平成组件的 attrs。物料组件用 `defineProps` 声明自己认识的字段，多出来的会落到 `attrs` 上，不会报错。这让物料可以渐进升级：新版本加了字段，旧渲染器不认识也不会崩。

默认插槽承载子块。容器类物料只要在模板里写 `<slot />`，子块就渲染在出口位置。不需要容器物料知道渲染器的存在，这是插槽带来的解耦。

未知类型必须有可见降级。整块跳过会让用户以为页面丢内容，抛错会让整个渲染中断。渲染一个带类型名的占位框，编辑态下可点击、运行态下隐藏，是最实用的处理。

## 编辑端与运行端渲染器为什么要拆

一种重构做法是把预览区里「模拟器外壳」的部分去掉，只留 `block renderer`，然后把这份逻辑复制成两个组件，一个给编辑器用，一个给运行端用。

拆的理由是两端的差异不在渲染，而在外壳。编辑端需要设备模拟器（手机外框、状态栏、地址栏）、需要选中态、需要拖拽占位；运行端只需要真实页面，多一个外框就是 bug。如果两端共用一个组件，靠 `isEditor` 布尔值分支，组件会迅速膨胀成「一半代码只在一种模式下执行」的怪物。

拆完之后共用什么？共用 `BlockRenderer` 与注册表。两端各自包一层布局：编辑端套模拟器，运行端套页面容器。本文把这两个组件称为编辑器渲染器与应用端渲染器，路由分别指向 `/editor/preview` 与 `/render/:pageId`。

这个拆分还带来一个部署上的好处。运行端可以单独打包成一个轻量 bundle，只带渲染器和已发布的物料，不带编辑器、属性面板、拖拽库。首屏体积能显著减小，具体幅度视物料体积而定，这对 C 端页面很关键。

## 远程物料的动态加载与失败兜底

物料不一定都在主包里。行业方案、第三方组件、按需加载的重型图表，都适合放远程。常见做法是准备一个 block 基座，远程物料打包后发布到 CDN，运行时动态注册。

Vue 侧用 `defineAsyncComponent` 加动态 `import`：

```typescript
import { defineAsyncComponent } from 'vue'

export function loadRemoteBlock(type: string, url: string) {
  const comp = defineAsyncComponent({
    loader: () => import(/* @vite-ignore */ url),
    timeout: 5000,
    delay: 200,
    onError(error, retry, fail, attempts) {
      if (attempts < 3) retry()
      else fail()
    },
  })
  registerBlock(type, comp)
}
```

三个参数值得说明。`timeout` 防止网络挂起导致页面一直空白；`delay` 是显示 loading 前的等待时间，200 毫秒内加载完就不闪 loading；`onError` 里做重试，三次失败后走 `fail`，由渲染器的降级占位接管。

`import(url)` 里的变量会被打包器当成动态导入，Vite 需要 `/* @vite-ignore */` 跳过静态分析，Webpack 需要用 `/* webpackIgnore: true */`。不加注释，构建时会把整个目录打进 chunk，或者直接报错找不到模块。

远程物料还有两个隐式契约。第一，物料必须自带样式，不能依赖主包的 CSS 变量，否则版本不一致时样式会错乱。第二，物料必须声明自己兼容的 schema 版本，渲染器加载前校验，不兼容就不注册，走降级。

## schema 版本与迁移

物料升级有三种情况。

第一种是加字段，向后兼容。旧 schema 没有新字段，物料用默认值兜底，不需要迁移。

第二种是改字段名或语义，破坏兼容。比如 `ImageBlock` 的 `ratio` 从字符串 `'16:9'` 改成数字 `1.777`，旧数据传进去会渲染出错误尺寸。这种情况必须迁移。

第三种是删物料。旧页面还引用着这个 `type`，渲染器找不到，只能降级。

迁移的做法是在页面 schema 上记 `version`，渲染前跑一遍迁移函数链：

```typescript
const migrations: Record<string, (page: PageSchema) => PageSchema> = {
  '1.0.0': (page) => ({
    ...page,
    blocks: page.blocks.map((b) =>
      b.type === 'image' && typeof b.props.ratio === 'string'
        ? { ...b, props: { ...b.props, ratio: parseRatio(b.props.ratio as string) } }
        : b
    ),
  }),
}
```

本文示例从零搭平台，没有涉及迁移，但这是平台上线一年后必然遇到的问题。设计阶段就把 `version` 留在协议里，比事后补要便宜得多。迁移函数只做数据转换，不碰渲染，保证可测试、可回放。

删物料的情况要额外处理：保留一个「已下线物料」的占位组件，渲染出「该模块已停止支持」，而不是让页面报错。用户看到占位还能去编辑，看到白屏只会来投诉。

## 表达式求值的沙箱边界

schema 里常有 `{{ user.name }}` 这类绑定。实现方式有两种：模板编译与表达式求值。

模板编译是用 `compile` 把字符串编成渲染函数，能力完整但风险高。用户能写任意表达式，包括 `window.location = ...`，等于把 XSS 的口子开在 schema 里。

表达式求值是自己写一个小解析器，只支持白名单语法：属性访问、三元、比较、逻辑运算、有限的函数调用。安全性可控，代价是能力受限。

模板编译加白名单过滤是常见方案，生产环境更建议表达式求值这种受控解析。无论哪种，三条底线不能破：不能访问 `window`、`document`、`globalThis`；不能调用 `eval`、`Function`；不能读写 cookie 与 localStorage。schema 来自用户，用户输入永远不可信，这条在低代码平台里比在任何系统里都重要。

## 性能：深递归与重渲染

渲染器的递归组件有一个天然的性能问题：任何一层 `props` 变化，都会让父级重新渲染，进而带着整棵子树走一遍 patch。页面做到四百多个 block 时，改一个标题就会卡顿。

三个优化方向。

第一，`props` 传递时保持引用稳定。父级每次都 `{ ...schema.props }` 创建新对象，子组件的 `shouldUpdateComponent` 就会判定需要更新。直接传 `schema.props`，引用不变就跳过。

第二，选中态、拖拽态这类编辑器状态不要放在 schema 里。它们变化频繁，放进 schema 会让整棵树重渲染。用单独的 `selectedId` 配合 `provide`，只有真正需要的组件去读。

第三，深层嵌套用 `shallowRef` 承载 schema，编辑操作整体替换根引用，而不是逐层改。渲染器读取时依赖根引用，一次替换只触发一次更新，比逐层 `trigger` 少很多。

props 传递时还有一个常见提醒：不要随手解构响应式对象，解构之后就丢了响应性。在渲染器里这条同样成立，`const { title } = props` 拿到的是快照，物料内部再改 `props.title` 不会更新。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `markRaw` | `<T>(value: T) => T` | 标记组件对象永不响应式 |
| `defineAsyncComponent` | `(options) => Component` | 异步组件，支持超时与重试 |
| `resolveComponent` | `(name: string) => Component` | 按名字解析组件，动态渲染用 |
| `app.component` | `(name, comp) => app` | 全局注册组件 |
| `app.use` | `(plugin) => app` | 安装插件，物料注册入口 |
| `provide` | `(key, value) => void` | 向渲染树注入上下文 |
| `inject` | `(key, default?) => T` | 取上下文，编辑态与运行态分流 |
| `shallowRef` | `<T>(value: T) => ShallowRef<T>` | 只监听引用替换，承载大 schema |
| `h` | `(type, props, children) => VNode` | 手写渲染函数，渲染器内部可用 |

## Demo 简单示例

一个能跑的最小实现，包含协议、注册表、渲染器与页面数据。

```typescript
// types.ts
export interface BlockSchema {
  id: string
  type: string
  props: Record<string, unknown>
  children?: BlockSchema[]
}

export interface PageSchema {
  id: string
  name: string
  version: string
  layout: {
    type: 'flow' | 'grid' | 'free'
    settings: Record<string, unknown>
  }
  blocks: BlockSchema[]
}
```

```typescript
// registry.ts
import { markRaw, type Component } from 'vue'
import HeroTitle from './blocks/HeroTitle.vue'
import ImageBlock from './blocks/ImageBlock.vue'
import RowBlock from './blocks/RowBlock.vue'

const registry = new Map<string, Component>()

export function registerBlock(type: string, component: Component) {
  registry.set(type, markRaw(component))
}

export function getBlock(type: string) {
  return registry.get(type)
}

registerBlock('hero-title', HeroTitle)
registerBlock('image', ImageBlock)
registerBlock('row', RowBlock)
```

```vue
<!-- BlockRenderer.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { getBlock } from './registry'
import type { BlockSchema } from './types'

const props = defineProps<{ schema: BlockSchema }>()
const component = computed(() => getBlock(props.schema.type))
</script>

<template>
  <component :is="component" v-if="component" v-bind="schema.props">
    <BlockRenderer
      v-for="child in schema.children ?? []"
      :key="child.id"
      :schema="child"
    />
  </component>
  <div v-else class="missing">未知物料：{{ schema.type }}</div>
</template>
```

页面数据长这样：

```json
{
  "id": "page-home",
  "name": "首页",
  "version": "1.0.0",
  "layout": { "type": "flow", "settings": {} },
  "blocks": [
    {
      "id": "b1",
      "type": "hero-title",
      "props": { "title": "欢迎使用", "align": "center" }
    },
    {
      "id": "b2",
      "type": "row",
      "props": { "gap": 24 },
      "children": [
        { "id": "b2-1", "type": "image", "props": { "src": "/a.png", "alt": "图 A" } },
        { "id": "b2-2", "type": "image", "props": { "src": "/b.png", "alt": "图 B" } }
      ]
    }
  ]
}
```

渲染入口只做一件事：把 `blocks` 交给渲染器循环。

```vue
<script setup lang="ts">
import BlockRenderer from './BlockRenderer.vue'
import type { PageSchema } from './types'

defineProps<{ page: PageSchema }>()
</script>

<template>
  <main class="page">
    <BlockRenderer v-for="block in page.blocks" :key="block.id" :schema="block" />
  </main>
</template>
```

这段代码不到一百行，但已经具备平台渲染的核心：协议、注册、递归、降级。剩下的是物料实现、属性面板、拖拽编排，都属于外围。

## 项目难点与解决方案

### 难点一：物料升级把旧页面搞崩

**现状**：`ImageBlock` 的 `ratio` 从字符串改成数字，新页面正常，上线后运营反馈三个月前做的落地页图片全部变形，有的直接不显示。

**原因**：schema 里存的是旧格式，物料组件按新格式解析，`parseFloat('16:9')` 得到 16，宽高比算成 16 而不是 1.777。协议没有版本字段，渲染器无法判断该用哪套解析。

**解法**：协议里加 `version`，渲染前跑迁移链，旧格式在进入组件前转换完成；物料内部对关键字段做运行时校验，类型不符时用默认值并打日志，不让错误数据直接进渲染。上线前用线上 schema 抽样回放，比在测试环境造数据可靠。

### 难点二：编辑器与运行端渲染逻辑重复

**现状**：编辑器里预览正常，发布后的页面样式错位、选中框还在、点击会触发编辑行为。排查发现两套渲染代码各改各的，运行端那份落后了三个版本。

**原因**：渲染器没有抽离，编辑器把渲染逻辑写在自己的布局组件里，运行端复制了一份。任何物料渲染的修复都要改两处，迟早不同步。

**解法**：抽出一个纯渲染组件，只接收 schema 与注册表，不含任何编辑态逻辑；编辑端与运行端各自包一层外壳，编辑态需要的选中框、拖拽手柄通过 `provide` 注入，渲染组件按需读取。两端共用同一份渲染代码，差异只在外壳。

### 难点三：四百多个 block 的页面编辑卡顿

**现状**：活动页做到四百多个块，拖动其中一个，整个画布卡住两秒。Devtools 里看到几乎所有 block 都在重渲染。

**原因**：拖拽状态存在页面 store 里，每次 `dragover` 都更新一次坐标，触发根组件重渲染；渲染器逐层透传 `props` 时又创建了新对象，`shouldUpdateComponent` 判定全部需要更新，整棵树走一遍 patch。

**解法**：拖拽中的坐标用局部状态或 `requestAnimationFrame` 节流，不写进全局 store；`props` 直接传 `schema.props` 保持引用；把 `selectedId`、`draggingId` 这类高频状态放到独立的 `provide` 里，只有命中的 block 去读。三招合起来能把拖拽时的渲染量压到个位数。

## 面试考点精讲

### 题目1：低代码平台的 schema 应该怎么设计？block 协议要包含哪些字段

**【标准答案】**
> schema 是页面的结构化描述，block 的最小协议是 `id`、`type`、`props`、`children` 四个字段，页面协议再包一层 `layout` 与 `blocks`。物料元信息必须与页面实例数据分开存。

① **`id` 与 `type` 分工明确**：`id` 是实例标识，供选中、拖拽、属性面板定位，页面内唯一；`type` 是物料类型，与注册表的键一一对应，决定渲染哪个组件。两者混用会让复制粘贴、跨页面复用全部失效。

② **`props` 只存差异，不存默认值**：物料默认值放在元信息的 `defaultProps` 里，实例只存用户改过的字段。否则物料默认值一升级，旧页面全部不跟随，且 JSON 体积膨胀几倍。

③ **`children` 承载嵌套，深度要限制**：容器类物料通过 `children` 表达分栏与嵌套，渲染器递归处理。深度超过五层既难保可读性，成本也会随层数与节点数增长、深层重渲染继续放大，编辑器应在拖入时拦截。

④ **`version` 是长期资产的前提**：没有版本号，物料改字段语义后旧 schema 无法迁移，只能靠猜。加上版本后，渲染前跑迁移链，把旧数据转成新格式，转换逻辑可测试、可回放。这是取舍：多一个字段，换来的是三年的兼容能力。

**【场景延伸】**
- 需要支持「复制一个块」。答：深拷贝时重新生成整棵子树的 `id`，`type` 与 `props` 保留，否则两个块 id 相同，选中与拖拽会串。
- 需要支持跨页面复用区块。答：把区块抽成独立的 `PageSchema` 片段，用引用节点加 `refId` 指向，渲染时展开，修改时同步，避免复制出多份副本。

**【追问】**
- 为什么物料元信息不能塞进页面 JSON？答：元信息全平台共享、随平台版本升级，页面数据随用户编辑变化，生命周期不同；混在一起会让每次打开页面都携带全部物料描述，且默认值无法统一升级。
- `props` 里能放函数吗？答：不能，schema 要能序列化存库，函数序列化后丢失；事件统一用字符串描述加白名单求值，或由渲染器注入固定回调。

**【易错】** 把组件名直接当 `type`，改一次组件命名就导致所有旧页面失效。

### 题目2：JSON 是怎么渲染成页面的？渲染器要处理哪些边界

**【标准答案】**
> 渲染器是一个递归组件，按 `type` 从注册表取组件，用 `<component :is>` 动态渲染，`props` 透传，`children` 递归。必须处理未知类型、循环引用、加载失败三类边界。

① **注册表用 `Map` 存 `markRaw` 组件**：`Map` 避免 `type` 为 `__proto__` 时命中原型链；`markRaw` 阻止 Vue 代理组件对象，避免无谓的性能开销与告警。

② **`props` 整对象透传而不是逐字段解构**：`v-bind="schema.props"` 让物料自己声明认识的字段，多出来的落 `attrs`。逐字段解构会在物料升级加字段时失效，也会因为每次创建新对象导致子组件必然更新。

③ **未知类型给可见降级**：渲染带类型名的占位，编辑态可点击、运行态可隐藏。整块跳过会让用户以为内容丢了，抛错会中断整页渲染，两种都比占位糟。

④ **循环引用必须检测**：schema 来自用户，理论上可以构造 A 的 children 指向 A。递归组件不检测会直接栈溢出，渲染前用 `Set` 记录路径上的 `id`，重复出现就中断并告警。

**【场景延伸】**
- 物料是远程加载的，首屏可能还没到。答：用 `defineAsyncComponent` 配 `delay` 与 `timeout`，加载中显示骨架，超时走降级，不要让整个页面等一个远程块。
- 渲染器要同时支持编辑态与运行态。答：渲染器只认 schema，编辑态能力通过 `provide` 注入，组件按需 `inject`，不要用布尔开关在渲染器里写分支。

**【追问】**
- 为什么用组件对象而不是组件名字符串？答：对象查找是 `Map.get`，O(1) 且不受全局注册影响；字符串要走全局解析，命名冲突时渲染错组件。
- 递归渲染的性能瓶颈在哪？答：每一层父组件重渲染都会带着子树走 patch，深层嵌套时放大明显，靠引用稳定、状态隔离与 `shallowRef` 缓解。

**【易错】** 用 `JSON.parse` 出来的对象直接当响应式数据，忽略了它没有代理，编辑后视图不更新。

### 题目3：编辑端与运行端的渲染器为什么要拆开？远程物料怎么接

**【标准答案】**
> 两端差异在外壳而不在渲染，拆开后共用同一个纯渲染组件，编辑端套模拟器与选中态，运行端只渲染页面。远程物料通过异步组件加载后注册进同一张表。

① **拆的是外壳，不是渲染**：编辑端需要设备模拟器、拖拽占位、选中框；运行端只需要真实页面。用 `isEditor` 布尔值在一个组件里分支，会让一半代码永不在另一种模式下执行，维护成本随时间上升。

② **共用渲染组件带来一致性**：同一份 `BlockRenderer` 加同一张注册表，物料渲染的修复只改一处，两端自动同步。这是拆分的核心收益，避免「预览正常、发布错位」这类经典问题。

③ **远程物料走异步注册**：`defineAsyncComponent` 配 `timeout`、`delay`、`onError` 重试，加载完成后 `registerBlock`。物料必须自带样式、声明兼容的 schema 版本，否则版本不一致时样式与数据都会出问题。

④ **运行端可以单独打包**：只带渲染器与已发布物料，不带编辑器、属性面板、拖拽库，首屏体积能显著减小（视物料体积而定）。代价是构建配置变复杂，需要维护两套入口与两份依赖清单。

**【场景延伸】**
- 运行端要支持按页面灰度加载不同物料版本。答：注册表按 `type@version` 建键，页面 schema 指定版本，渲染器按版本取组件，未命中时回退到默认版本。
- 远程物料加载失败要可观测。答：`onError` 里上报 `type`、`url`、`attempts`，渲染端同时展示降级占位，让用户与监控都能看到。

**【追问】**
- 远程物料为什么必须自带样式？答：主包的 CSS 变量与类名可能随版本变化，物料依赖主包样式会在版本不一致时错乱，自带样式才能独立演进。
- 运行端渲染器需要拖拽库吗？答：不需要，拖拽只发生在编辑端，把它打进运行端包只会增加体积。

**【易错】** 把编辑器的选中态、拖拽态写进 schema，发布后这些字段跟着进运行端，渲染出多余的元素。

## 参考文档

- Vue 3 官方文档，动态组件：https://cn.vuejs.org/guide/essentials/component-basics.html#dynamic-components
- Vue 3 官方文档，异步组件：https://cn.vuejs.org/guide/components/async.html
- Vue 3 API 参考，markRaw：https://cn.vuejs.org/api/reactivity-advanced.html#markraw
- Vue 3 API 参考，defineAsyncComponent：https://cn.vuejs.org/api/general.html#defineasynccomponent
- Vue 3 官方文档，插件：https://cn.vuejs.org/guide/reusability/plugins.html
- 阿里低代码引擎文档，协议规范：https://lowcode-engine.cn/site/docs/guide/design/schema
- Vue 3 官方文档，性能优化：https://cn.vuejs.org/guide/best-practices/performance.html

## 总结

无代码平台把页面从代码变成数据，渲染器成为唯一的解释器。block 协议的最小集合是 `id`、`type`、`props`、`children`，页面协议再加 `layout` 与 `blocks`，物料元信息独立存放，三者职责不混。

渲染器是一个递归组件：按 `type` 查 `Map` 注册表，用 `<component :is>` 渲染，`props` 整对象透传，`children` 递归，未知类型给占位，循环引用要检测。注册表用 `markRaw` 存组件，避免代理开销与原型链风险。

工程上的三个决定影响长期成本：渲染器从编辑器里抽出来，两端共用、外壳分离；远程物料走异步注册并带超时重试；协议里留 `version` 并准备迁移链。这三件事在项目第一周做，成本很低；上线一年后补，代价是全部旧页面重做。
