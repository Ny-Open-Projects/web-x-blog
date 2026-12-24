# 深入前端: Vue3-预览器与编辑器的双实例隔离

> 同一份页面 JSON，在编辑器里要能选中、能拖、能模拟手机外壳，发布出去又要干干净净只留内容。这不是两个页面的问题，是两套实例的问题。这篇讲清实例边界怎么划、状态怎么隔离、`v-memo` 缓存解决什么、以及一个容器被两套实例同时持有会出什么事。

## 纲要

- 问题起点：一份数据，两处渲染
- 编辑态的三类副作用
  - 选中与悬停
  - 拖拽占位
  - 设备模拟器外壳
- 三层结构：编辑器渲染器、运行端渲染器、页面预览器
- 实例边界的三层含义
  - 组件实例
  - 应用实例
  - 状态容器实例
- 隔离手段
  - `key` 强制重建
  - 独立 store 与注入作用域
  - 模块级单例的陷阱
- `v-memo` 与实例复用
- 设备模拟器为什么属于端能力
- 路由 `runner/:pageId` 与实例切换
- 副作用隔离：document 监听、样式、画布
- 销毁时机与内存
- 陷阱清单
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题起点：一份数据，两处渲染

平台里有两个入口要渲染同一份页面数据。

一个在编辑器中间那块预览区，用户拖一个块进去，立刻要看到效果。一个在发布后的运行端，路径是 `/runner/:pageId`，用户扫码或点链接打开，看到的是最终页面。

直觉做法是复用同一个组件：`<PageRender :schema="schema" />`，编辑器里放一份，运行端也放一份。这个做法在 demo 阶段完全能跑，上线后开始出问题：

第一，编辑器里点一下块会选中，出现蓝色边框和八个缩放手柄。这个选中态如果和页面数据存在同一个 store 里，发布出去会不会带上？不会，因为发布的是 schema 不是 store。但如果渲染组件自己去读全局的 `selectedId`，运行端就会在一个没有选中概念的环境里读到 `null`，然后渲染出一堆判断分支。

第二，编辑器要给块加 `draggable`、要监听 `dragover`、要在落点画一条占位线。这些行为在运行端一条都不该有，但它们和渲染逻辑缠在同一个组件里，只能靠 `isEditor` 布尔值层层包住。

第三，编辑器外面套着手机模拟器：状态栏、时间、电池、WiFi、底部横条。运行端在真实手机上打开，再多一层手机外壳就是明显的 bug。

实践中更稳的顺序是：先拆渲染器，再拆预览器，最后才谈实例隔离。顺序反了会白干，因为边界没划清之前，谈隔离没有对象。

## 编辑态的三类副作用

把编辑器和运行端的差异列全，是设计隔离方案的前提。差异可以归成三类，这三类的隔离手段完全不同。

| 类别 | 具体表现 | 生命周期 | 隔离手段 |
|---|---|---|---|
| 交互态 | 选中、悬停、拖拽中、落点提示 | 随一次操作产生和消失 | 独立 store，不进 schema |
| 端能力 | 模拟器外壳、设备尺寸、状态栏 | 随设备类型切换 | 组件分层，外层包壳 |
| 副作用 | document 监听、快捷键、画布实例 | 随组件挂载卸载 | 作用域绑定加显式清理 |

第一类最容易被写进 schema。选中态一旦进了 schema，保存时就会带着 `selected: true` 落到数据库，下次打开页面莫名其妙有个块是选中的。判断标准很简单：这个字段会不会影响别人的渲染结果？会，才进 schema。

第二类的关键认知是「外壳不属于内容」。一个反复被强调的点是，编辑端渲染器要做的事是在页面渲染器外面戴一顶帽子，帽子包含导航条、类型切换器、模拟器边框，内容本身还是那一份。

第三类的坑最深。`document.addEventListener('keydown')` 这类全局监听，如果编辑器实例和运行端实例同时存在，按一次删除键会触发两次删除。这类问题不会报错，只会让数据莫名其妙少一块。

## 三层结构

拆完之后的组件关系是这样：

```mermaid
graph TD
    A[AppLayout 编辑端] --> B[AppEditorRenderer]
    B --> C[Simulator 外壳]
    C --> D[AppPreviewer]
    D --> E[LaptopPreviewer]
    D --> F[MobilePreviewer]
    E --> G[BlockRenderer]
    F --> G

    H[RunnerView 运行端] --> I[AppRunnerRenderer]
    I --> D
```

三个组件各有一句话职责：

- `AppEditorRenderer`：负责端的能力。模拟器外壳、导航条、设备类型切换器，全在这一层。它渲染的是「一个装了页面的设备」，不是页面本身。
- `AppRunnerRenderer`：负责运行端的容器。它只要页面内容，不要外壳，也不要任何编辑态装饰。
- `AppPreviewer`：负责页面本身的渲染。按设备类型二选一，PC 走 `LaptopPreviewer`，移动端走 `MobilePreviewer`，两者内部都是 `BlockRenderer` 递归。

关键在于 `AppPreviewer` 被两端共用。共用的是渲染本身，不共用的是外层容器。这样做的好处是：页面里新增一种 block，两端自动都有，不需要改两处。

## 实例边界的三层含义

谈「双实例」之前要先说清是哪个层面的实例，这三层经常被混为一谈。

**第一层，组件实例。** 同一个组件在页面上出现两次，就是两个实例，各自有独立的 `setup` 作用域、独立的响应式数据、独立的生命周期。这一层天然隔离，不需要额外做什么。

**第二层，应用实例。** `createApp()` 创建的根实例。编辑器通常只有一个应用实例，预览区是它的一部分。如果真的需要完全隔离，就得 `createApp` 两次，挂到两个容器上。代价是两份 Vue 运行时上下文，插件要注册两次，路由要两份，`provide` 也不共享。

**第三层，状态容器实例。** Pinia 的 `createPinia()` 或一个手写的 `reactive` 单例。这一层最容易出问题，因为它默认是模块级单例，两个组件实例读的是同一个对象。

本文采用的方案是：组件实例天然分离，应用实例保持一个，状态容器按需分离。不是所有状态都要独立，只有交互态需要。

## 隔离手段

### key 强制重建

最直接的手段是给渲染器绑一个会变的 `key`：

```vue
<template>
  <AppPreviewer
    :key="pageId"
    :schema="schema"
    :device="device"
  />
</template>
```

`key` 变化时 Vue 会销毁旧子树、创建新子树。`pageId` 切换时，旧的画布实例、旧的事件监听、旧的滚动位置全部随之消失，不需要手写清理。

反例：把 `device` 也拼进 `key`（`${device}-${pageId}`），切设备就会整棵子树重建、图表闪白，正是「难点一」要解决的故障。

代价是失去复用。`key` 变化时整棵子树重建，图表要重新 `init`，会闪一下。所以 `key` 不能滥用，只在「必须彻底重置」的维度上用它，比如 `pageId`。设备切换更适合用 `v-show` 或条件渲染加实例缓存。

### 独立 store 与注入作用域

交互态单独放一个 store，并且用 `provide` 注入而不是全局导入：

```typescript
// EditorInteractionStore：只存在于编辑端
export function createEditorInteraction() {
  const selectedId = ref<string | null>(null)
  const hoverId = ref<string | null>(null)
  const dragging = ref(false)

  return { selectedId, hoverId, dragging }
}

// AppEditorRenderer 内
const interaction = createEditorInteraction()
provide(EDITOR_INTERACTION, interaction)
```

渲染器内部通过 `inject(EDITOR_INTERACTION, null)` 拿，拿到 `null` 就说明自己在运行端，直接跳过所有交互逻辑：

```typescript
const interaction = inject<EditorInteraction | null>(EDITOR_INTERACTION, null)

function onClickBlock(id: string) {
  if (!interaction) return
  interaction.selectedId.value = id
}
```

这个写法的好处是运行端不需要任何开关。没有注入就没有交互，逻辑自然短路，也不用担心 tree-shaking 之外的多余分支。

### 模块级单例的陷阱

最容易踩的坑是这种写法：

```typescript
// 模块级单例，两处引用同一个对象
export const editorState = reactive({
  selectedId: null as string | null,
})
```

模块只会被求值一次，`editorState` 在整个应用里只有一份。编辑器选中一个块，运行端如果也 import 了这个模块，读到的是同一个 `selectedId`。更隐蔽的是 SSR 场景，模块级状态会在不同请求之间共享，直接造成用户数据串号。

判断标准：这个状态是不是「每个使用方各要一份」？是，就必须用工厂函数 `createXxx()`，不能用模块级常量。

## v-memo 与实例复用

运行端渲染器里有这么一段：根据设备类型二选一，并且用 `v-memo` 做缓存。原因是父组件重渲染仍会进入子树的 patch/diff；`v-memo` 让依赖未变时直接复用上次的 vnode、跳过这段 patch。这里 `<component :is>` 绑定的是稳定组件引用，重渲染只走 patch、不会重建实例，`v-memo` 也不是用来防止 remount 的。

`v-memo` 的语义是：依赖数组里的值没变，这段子树就跳过更新，直接复用上一次的虚拟节点。它和 `keep-alive` 不是一回事：

| 手段 | 作用对象 | 是否保留组件状态 | 典型用途 |
|---|---|---|---|
| `v-memo` | 虚拟节点子树 | 保留，但只在依赖未变时 | 大列表、频繁重渲染的静态子树 |
| `keep-alive` | 组件实例 | 保留，并缓存实例 | 路由切换、Tab 切换 |
| `key` 变化 | 组件实例 | 销毁重建 | 需要彻底重置的场景 |
| `v-show` | DOM 显示 | 保留，DOM 常驻 | 简单显隐切换 |

运行端的场景适合 `v-memo`，因为它的输入是 `schema` 与 `device`，这两个值不变时页面内容就不该变。写成：

```vue
<template>
  <div v-memo="[schema, device]">
    <AppPreviewer :schema="schema" :device="device" />
  </div>
</template>
```

这里有个前提：`schema` 必须是稳定的引用。如果每次父组件渲染都 `JSON.parse` 出一个新对象，`v-memo` 的依赖每次都变，等于没加。正确做法是让 schema 只在真正保存时更新，读取时用 `toRaw` 或 `shallowRef` 保持引用稳定。

一句话总结：`v-memo` 不是性能银弹，它的前提是你能说清「什么变了才需要重渲染」。说不清，加了也是白加。

## 设备模拟器为什么属于端能力

模拟器包含状态栏、时间、电池、WiFi、底部横条、外边框。这些元素和页面内容没有任何关系，它们描述的是「这台设备长什么样」。

把它们放进 `AppPreviewer` 会导致两个问题。第一，运行端要渲染真实页面，却被迫加载一堆模拟器资源，包里多出几百 KB。第二，模拟器的尺寸计算会污染页面布局，页面里 `100vh` 拿到的到底是视口高度还是模拟器内容区高度，会变得不确定。

正确的分层是：模拟器在 `AppEditorRenderer`，页面在 `AppPreviewer`。模拟器负责给页面一个确定的内容区尺寸，页面在这个尺寸里正常布局，不需要知道外面有没有壳。

这个原则可以推广：凡是「描述环境」的东西，都放在最外层；凡是「描述内容」的东西，都放在最内层。中间层只做尺寸与上下文的传递。

## 路由 runner/:pageId 与实例切换

运行端的入口是一个带动态参数的路由：

```typescript
{
  path: '/runner/:pageId',
  name: 'runner',
  component: () => import('@/views/RunnerView.vue'),
  props: true,
}
```

`props: true` 让 `pageId` 直接变成组件的 prop，省掉一次 `useRoute()`。这样 `RunnerView` 就能用 `watch(() => props.pageId)` 监听切换。

这里有个必须处理的细节：`/runner/1` 切到 `/runner/2`，路由复用同一个组件实例，`onMounted` 不会再执行。如果页面数据是在 `onMounted` 里加载的，切换页面会看到上一个页面的内容。

三种处理方式，按场景选：

```typescript
// 方式一：watch 参数，手动重新加载
watch(() => props.pageId, loadPage, { immediate: true })

// 方式二：给渲染器绑 key，整棵子树重建
<PageRender :key="pageId" :schema="schema" />

// 方式三：路由出口上加 key
<router-view :key="route.fullPath" />
```

方式一最省资源，但要求所有子组件的状态都能通过 props 重置。方式二最彻底，代价是重建开销。方式三最粗暴，会把整个路由页面重建，通常只在调试时用。

编辑器里的预览区和运行端是两条独立的路由分支，它们各自持有自己的实例。这意味着在编辑器里改 schema，运行端不会自动更新，这是符合预期的：运行端读的是已发布的快照，不是编辑中的草稿。如果产品要求实时预览，那也不该共用实例，而应该通过消息通道把 schema 推过去，让运行端自己重新渲染。

## 副作用隔离

三类副作用必须显式管理，否则双实例一定会互相干扰。

**全局监听。** `keydown`、`resize`、`scroll` 这类监听挂在 `document` 或 `window` 上，不属于任何组件。两个实例都注册，就会都收到事件。解法是注册时带上实例标识，或者在 `onBeforeUnmount` 里严格对称地移除：

```typescript
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Delete') return
  if (!interaction?.selectedId.value) return
  removeBlock(interaction.selectedId.value)
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
```

用 `onMounted` 加 `onBeforeUnmount` 而不是 `onActivated`，是因为快捷键只在编辑器可见时才有意义。如果用了 `keep-alive`，要换成 `onActivated` 与 `onDeactivated`。

**样式污染。** 编辑器里的选中边框如果用全局类名 `.selected { outline: 2px solid blue }`，运行端只要有一个元素碰巧带 `selected` 类就会被描边。解法是样式作用域化，`scoped` 或者给编辑器根节点加一个命名空间类，选择器全部挂在这个类下面。

**画布实例。** 图表、地图、画布表格都会创建绑定在 DOM 上的实例。两套实例同时存在时，显存占用翻倍。一个 4K 大屏的热力图实例可能占几十 MB 显存，编辑器里同时预览三个页面就可能把集显撑爆。解法是编辑端的非当前页面用 `v-show` 隐藏并主动 `dispose` 画布，切回来再重建。

## 销毁时机与内存

销毁时机的判断标准只有一条：这个实例还代表用户正在看的内容吗？

| 场景 | 该不该销毁 | 理由 |
|---|---|---|
| 切换页面 | 销毁 | 旧页面的画布、监听都没有意义 |
| 切换设备类型 | 销毁画布，保留数据 | 尺寸变了，画布要按新尺寸重建 |
| 编辑器最小化 | 挂起，不销毁 | 用户随时会切回来，重建成本高 |
| 发布后打开运行端 | 各自独立 | 两个实例不应共享任何可变状态 |

`keep-alive` 的 `include` 与 `max` 是这里的调节旋钮。`max` 设成 3 意味着最多缓存三个页面实例，超出的按 LRU 淘汰。淘汰走的是真正卸载：先重置 shapeFlag 再 `unmount`，会触发 `beforeUnmount`/`unmounted`，而 `deactivated` 不触发。所以画布的 `dispose` 要同时覆盖两条路径——正常缓存切走时在 `deactivated` 里挂起，被淘汰或组件卸载时在 `beforeUnmount` 里释放（或用 `onScopeDispose` 统一收口）；只写 `deactivated` 会让被淘汰的画布泄漏。

## 陷阱清单

| 现象 | 根因 | 处理 |
|---|---|---|
| 发布后页面带蓝色选中框 | 选中态写进了 schema 或全局类 | 交互态独立 store，样式作用域化 |
| 切页面看到上一个页面内容 | 路由复用实例，`onMounted` 未再执行 | `watch(pageId)` 或给渲染器绑 `key` |
| 按一次删除键删了两个块 | 两个实例都注册了 `keydown` | 监听与卸载严格配对，或加实例判断 |
| 运行端多出一层手机壳 | 模拟器写在了共用层 | 模拟器上移到编辑端渲染器 |
| 图表切换后空白 | 旧实例未 `dispose`，新实例拿到被占用的容器 | 销毁后再 `init` |
| `v-memo` 完全没生效 | 依赖是每次新建的对象 | 保持 schema 引用稳定 |

## API 速览

| API | 所属 | 作用 | 注意点 |
|---|---|---|---|
| `provide(key, value)` | vue | 向下注入 | 注入 `ref` 保留响应性 |
| `inject(key, default)` | vue | 取注入值 | 默认值可用来判断运行端 |
| `:key` | 模板 | 强制重建子树 | 粒度越粗重建越贵 |
| `v-memo="[a, b]"` | 模板 | 依赖未变则跳过更新 | 依赖必须是稳定引用 |
| `keep-alive` | 内置组件 | 缓存组件实例 | 配合 `include` 与 `max` |
| `onActivated` / `onDeactivated` | vue | 缓存态的生命周期 | 资源挂起写在这里 |
| `createApp()` | vue | 创建独立应用实例 | 插件与 provide 不共享 |
| `createPinia()` | pinia | 创建独立 store 容器 | 每实例一份才是真隔离 |
| `useRoute()` | vue-router | 取当前路由 | 参数变化不触发重挂载 |
| `router-view :key` | vue-router | 路由级重建 | 谨慎使用，开销大 |

## Demo 简单示例

下面这段把三层结构和隔离手段压缩成一个可运行的最小例子。

```vue
<!-- AppEditorRenderer.vue：编辑端，负责端能力 -->
<template>
  <div class="editor-shell">
    <div class="simulator" :style="simulatorStyle">
      <div class="status-bar">9:41</div>
      <AppPreviewer
        :key="pageId"
        :schema="schema"
        :device="device"
      />
    </div>
    <div class="device-switcher">
      <button @click="device = 'laptop'">PC</button>
      <button @click="device = 'mobile'">Mobile</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import AppPreviewer from './AppPreviewer.vue'
import { EDITOR_INTERACTION, createEditorInteraction } from './interaction'

const props = defineProps<{ schema: PageSchema; pageId: string }>()

const device = ref<'laptop' | 'mobile'>('laptop')
const interaction = createEditorInteraction()
provide(EDITOR_INTERACTION, interaction)

const simulatorStyle = computed(() => ({
  width: device.value === 'mobile' ? '375px' : '1280px',
  height: device.value === 'mobile' ? '812px' : '800px',
}))
</script>
```

```vue
<!-- AppRunnerRenderer.vue：运行端，只要内容 -->
<template>
  <div class="runner-shell" v-memo="[schema, device]">
    <AppPreviewer :schema="schema" :device="device" />
  </div>
</template>

<script setup lang="ts">
import AppPreviewer from './AppPreviewer.vue'

defineProps<{ schema: PageSchema; device: 'laptop' | 'mobile' }>()
</script>
```

```vue
<!-- AppPreviewer.vue：页面渲染，两端共用 -->
<template>
  <component
    :is="device === 'mobile' ? MobilePreviewer : LaptopPreviewer"
    :schema="schema"
  />
</template>

<script setup lang="ts">
import LaptopPreviewer from './LaptopPreviewer.vue'
import MobilePreviewer from './MobilePreviewer.vue'

defineProps<{ schema: PageSchema; device: 'laptop' | 'mobile' }>()
</script>
```

三段代码对应三条边界。外壳在编辑端，内容在预览器，缓存策略在运行端。运行端没有 `provide`，所以渲染器里 `inject` 拿到 `null`，所有交互逻辑自动短路，不需要任何 `isEditor` 判断。

## 项目难点与解决方案

### 难点一：切设备时图表闪白

现状：编辑器里从 PC 切到移动端，图表区域先白一下再出来，体验很跳。

原因：`key` 里带了 `device`，设备一变换整棵子树重建，ECharts 实例被销毁，新实例要等 `onMounted` 后才会 `init` 并 `setOption`，中间有一帧空白。

解法：把 `key` 收窄到只带 `pageId`，设备切换只改容器尺寸，然后对画布实例调 `resize()`。ECharts 的 `resize` 会按新尺寸重排，不需要重建。对于尺寸变化剧烈的场景，加一层占位骨架，避免白屏。

### 难点二：两个实例共享一份 schema，编辑器的临时修改泄漏到运行端

现状：编辑器里改了一个块的颜色，没保存，切到运行端预览却看到了新颜色。

原因：两端读取的是同一个 `reactive` 对象。编辑器直接改了 `schema` 的嵌套字段，运行端读到的自然是改后的值。

解法：编辑态的修改走草稿层。进入编辑时 `structuredClone` 一份草稿，所有编辑操作作用在草稿上，保存时才提交到源数据。运行端只读源数据的已发布快照。这层隔离比任何 `watch` 都可靠，因为它从数据源头切断了共享。

### 难点三：来回切换页面后画布实例堆积

现状：编辑器里连续切换十几个页面，任务管理器里 GPU 内存持续上涨，最后页面卡死。

原因：画布实例没有随页面卸载销毁。`keep-alive` 缓存了页面组件，`deactivated` 里没有 `dispose`，实例还挂在 detached 的 DOM 上；而 `max` 淘汰走的真实卸载路径也不会触发 `deactivated`。

解法：在 `deactivated` 里 `dispose` 画布并把引用置空，`activated` 里判断引用为空则重新 `init`；同时在 `beforeUnmount` 里也 `dispose`（或用 `onScopeDispose` 收口），覆盖被 `max` 淘汰的实例。给 `keep-alive` 设 `max` 限制缓存页面数。改完之后内存曲线在切换十次后趋于平稳。

## 面试考点精讲

### 题目1：编辑器的预览区和发布页为什么要跑两套渲染实例，共用一个不行吗？

**【标准答案】**
> 两端共享的是渲染逻辑，不该共享的是交互态与端能力，共用一套实例会让这三样东西互相污染。

① **交互态无处安放**：编辑器需要选中、悬停、拖拽落点，这些状态在运行端没有意义。共用实例时只能靠 `isEditor` 布尔值分支，组件会迅速退化成一半代码只在一种模式下执行的形态，任何一边改动都要回归另一边。

② **端能力归属错误**：模拟器外壳描述的是设备而不是页面。放在共用层，运行端会多加载几百 KB 的模拟器资源，页面里的 `100vh` 也会因为外层容器而算错。

③ **生命周期冲突**：编辑器里的实例要随页面切换频繁销毁重建，运行端的实例要长期存活。两者对缓存的诉求相反，共用一套就无法各自设置 `keep-alive` 与 `dispose` 策略。

④ **为什么不干脆 `createApp` 两次**：那会得到两份运行时上下文，插件注册两次、`provide` 不共享、路由两份，成本远高于收益。正确做法是组件实例天然分离，应用实例保持一个，只把交互态容器按需分离。

**【机制串联】**
页面 JSON → `AppEditorRenderer`（外壳）或 `AppRunnerRenderer`（容器） → 共用 `AppPreviewer` → `LaptopPreviewer` / `MobilePreviewer` → `BlockRenderer` 递归。

**【场景延伸】**
- 如果产品要求编辑器里实时看到运行端效果怎么办？答：仍然跑两套实例，通过消息通道把 schema 推给运行端，让它自己重渲染，不要共享可变对象。
- 只有一种设备类型，还需要三层吗？答：需要，设备判断可以先写死，但外壳与内容的边界留着，后续加端不用重构。

**【追问】**
- 共用 `AppPreviewer` 会不会导致运行端打进编辑器代码？答：不会，只要 `AppPreviewer` 不 import 编辑器模块，交互逻辑靠 `inject` 拿，未注入时整段短路，打包器也能摇掉。
- 两套实例都用同一个 Pinia 会怎样？答：会共享 `selectedId` 之类的交互态，运行端会读到编辑器的选中值，必须给编辑器单独 `createPinia()` 或在组件内用局部 store。

**【易错】** 以为组件实例天然隔离就等于状态隔离，忽略了模块级 `reactive` 单例才是真正的共享源。

### 题目2：双实例场景下，状态污染怎么排查和避免？

**【标准答案】**
> 先定位共享源，再用工厂函数切断，最后用作用域注入保证拿不到就不执行。

① **先分清三层实例**：组件实例天然独立，应用实例通常只有一个，状态容器实例默认是模块级单例。污染几乎都出在第三层，排查时先搜 `export const xxx = reactive` 这种写法。

② **用工厂函数替代模块单例**：`createEditorInteraction()` 每次调用返回一套新的 `ref`，谁创建谁持有，天然不共享。模块级常量的唯一合理用途是不可变的配置。

③ **用注入界定作用域**：交互态通过 `provide` 注入，运行端没有注入，`inject` 拿到的默认值是 `null`，逻辑直接短路。这比传 `isEditor` 更彻底，因为它让错误的调用根本走不通。

④ **为什么不用全局事件总线做同步**：事件总线只传递变更通知，不解决状态归属。两边各持一份状态再用事件同步，会出现顺序问题和回环更新，复杂度远高于一开始就不共享。

**【机制串联】**
模块求值一次 → 单例被多处 import → 编辑器写入 → 运行端读到同一引用 → 表现为脏数据 → 改为工厂函数加 `provide` → 作用域隔离。

**【场景延伸】**
- SSR 下模块级状态会出什么问题？答：模块在服务端进程内只求值一次，不同请求共享同一份状态，直接造成用户数据串号。
- 多个编辑器标签页同时打开同一个页面呢？答：这是跨进程共享，靠后端乐观锁或版本号解决，前端实例隔离管不到。

**【追问】**
- 怎么快速验证两个实例是否共享状态？答：在编辑器里改一个值，切到运行端看是否变化，或在两处打印对象的引用地址对比。
- `toRaw` 能解决污染吗？答：不能，`toRaw` 只是拿回原始对象，引用还是同一个，它解决的是代理带来的副作用，不是共享。

**【易错】** 用 `JSON.parse(JSON.stringify())` 做深拷贝来隔离，丢掉 `undefined`、`Date`、`Map` 等类型，结构化克隆用 `structuredClone`。

### 题目3：这里的 v-memo 解决什么问题，为什么不直接用 keep-alive？

**【标准答案】**
> `v-memo` 解决的是「输入没变就别重渲染」，`keep-alive` 解决的是「实例别销毁」，两者作用对象不同。

① **作用对象不同**：`v-memo` 作用在虚拟节点子树上，依赖数组没变就跳过整个子树的 diff；`keep-alive` 作用在组件实例上，把实例从销毁流程里摘出来缓存住。

② **触发条件不同**：`v-memo` 的开关是依赖数组的浅比较，`[schema, device]` 里任意一项引用变化就重新渲染；`keep-alive` 的开关是组件是否被切换走，与数据无关。

③ **成本不同**：`v-memo` 不保留实例之外的东西，开销是每个依赖的引用比较；`keep-alive` 会常驻内存，缓存多了要设 `max` 做 LRU 淘汰。

④ **为什么运行端不直接用 keep-alive**：运行端只有一个页面，没有切换场景，缓存实例没有收益，反而会让旧实例长期占用画布资源。它需要的是避免父组件无意义重渲染，正好是 `v-memo` 的靶心。

**【机制串联】**
父组件重渲染 → 检查 `v-memo` 依赖 → 未变则复用旧 vnode → 跳过子树的 patch → 图表实例不重建。

**【场景延伸】**
- 编辑器里的页面切换该用哪个？答：用 `keep-alive` 加 `max`，保留最近几个页面实例，同时在 `deactivated` 里挂起画布释放显存。
- `v-memo` 依赖里放了 `schema` 但每次都新对象会怎样？答：依赖每次都变，等于没加，还会多一层比较开销，要先保证引用稳定。

**【追问】**
- `v-memo` 和 `v-once` 有什么区别？答：`v-once` 只渲染一次永不更新，`v-memo` 可以按依赖更新，粒度更细。
- 依赖数组里能放对象深层字段吗？答：不能，只做引用比较，深层字段变化不会触发，要在数据层保证不可变更新。

**【易错】** 把 `v-memo` 当成通用性能开关到处加，依赖写不清时它的比较开销反而超过渲染开销。

## 参考文档

- Vue 3 依赖注入：https://cn.vuejs.org/guide/components/provide-inject.html
- Vue 3 内置组件 keep-alive：https://cn.vuejs.org/guide/built-ins/keep-alive.html
- Vue 3 模板指令 v-memo：https://cn.vuejs.org/api/built-in-directives.html#v-memo
- Vue 3 组合式 API 生命周期：https://cn.vuejs.org/api/composition-api-lifecycle.html
- Vue Router 动态路由匹配：https://router.vuejs.org/zh/guide/essentials/dynamic-matching.html
- Pinia 核心概念与实例：https://pinia.vuejs.org/zh/core-concepts/
- MDN structuredClone：https://developer.mozilla.org/zh-CN/docs/Web/API/Window/structuredClone
- ECharts 实例与销毁：https://echarts.apache.org/zh/api.html#echarts.dispose

## 总结

双实例隔离这件事，表面看是组件拆分，实际是边界设计。

第一条边界是内容与环境。页面内容在 `AppPreviewer`，设备外壳在编辑端渲染器。外壳描述环境，内容描述页面，两者混在一起，运行端就必然带上不该有的东西。

第二条边界是数据与交互。schema 是可序列化、可发布的数据，选中态、悬停态、拖拽态是转瞬即逝的交互。交互态进 schema，发布的页面就会带着编辑器的临时状态。

第三条边界是共享与独享。组件实例天然独立，模块级单例天然共享。真正的污染几乎都来自后者，用工厂函数加 `provide` 把它切开，比任何同步机制都省事。

第四条边界是缓存与销毁。`v-memo` 管重渲染，`keep-alive` 管实例存活，`key` 管彻底重建。三者解决的是三个不同层次的问题，混用只会得到「看起来生效但说不清为什么」的代码。

落到实现上，判断标准只有一句：这个状态会不会影响别人的渲染结果，这个副作用该不该在运行端发生。答案是不会、不该，就不要让它跨过边界。
