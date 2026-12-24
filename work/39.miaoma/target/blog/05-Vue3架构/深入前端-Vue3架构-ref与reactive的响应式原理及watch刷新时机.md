# 深入前端: Vue3架构-ref与reactive的响应式原理及watch刷新时机

> Vue 3 的响应式实现：从 `ref`/`reactive` 的用法到 Proxy 依赖收集，再到 `watchEffect` 的 `flush` 三档刷新时机。全部机制可按 Vue 3 源码与官方文档核对。

## 纲要

- 问题背景：Vue 3 为什么用 Proxy 重写响应式
- 核心概念：`reactive` 与 `ref` 的分工
  - `reactive` 用 Proxy 代理对象
  - `ref` 用 `.value` 的 getter/setter 包装
- 依赖收集机制：effect、track、trigger
- `ref` 包装对象时的行为
- `watchEffect` 与 `watch` 的刷新时机
  - `flush` 三档：`pre`/`post`/`sync`
  - `watchPostEffect`、`watchSyncEffect`
- `watch` 的类型与选项
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：为什么用 Proxy 重写

Vue 2 用 `Object.defineProperty` 拦截属性读写，有三个硬伤：无法监听新增/删除属性、无法拦截数组下标和长度变化、需要递归遍历对象每一层。Vue 3 改用 Proxy 代理整个对象，按需拦截，解决了这三点。

Vue 3 把 `ref`、`reactive`、`watchEffect`、`watchPostEffect`、`watchSyncEffect` 作为响应式系统的核心 API，重点在「用法、原理及性能优化」。理解这些 API 的前提是理解 Proxy 拦截与依赖收集。

## reactive 与 ref 的分工

### reactive：代理对象

`reactive` 把一个对象变成响应式代理：

```typescript
import { reactive } from 'vue'

const state = reactive({ count: 0, user: { name: 'xm' } })
state.count++  // 触发更新
```

Proxy 的 `get` 陷阱里做依赖收集（track），`set` 陷阱里触发更新（trigger）。代理是懒惰的：只有被访问到的嵌套对象才在访问时转成代理，不做深度递归。

### ref：包装任意值

`ref` 可以包装基本类型和对象：

```typescript
import { ref } from 'vue'

const count = ref(0)            // 基本类型
const person = ref({ name: 'xiaoming', age: 18 })  // 对象

console.log(person.value)       // 通过 .value 访问
count.value++                   // 修改要 .value
```

`ref` 的核心是一个带 `.value` getter/setter 的对象：

```typescript
function ref(value) {
  return {
    get value() {
      track(this, 'value')       // 读取时收集依赖
      return value
    },
    set value(newVal) {
      value = newVal
      trigger(this, 'value')     // 写入时触发更新
    },
  }
}
```

为什么基本类型必须用 `ref`？因为 Proxy 只能代理对象，代理不了数字、字符串。所以 Vue 用 `.value` 包装一层，把基本类型装进对象再拦截。

```mermaid
flowchart TD
    A[响应式数据] --> B{是对象?}
    B -->|是| C[reactive<br/>Proxy 代理]
    B -->|否| D[ref<br/>.value getter/setter]
    C --> E[get 陷阱 track]
    C --> F[set 陷阱 trigger]
    D --> G[get value track]
    D --> H[set value trigger]
    E --> I[依赖effect]
    F --> I
    G --> I
    H --> I
```

## 依赖收集机制：effect、track、trigger

响应式系统的三要素：

- **effect**：副作用函数，读取响应式数据时被收集为依赖。组件的渲染函数就是一个 effect。
- **track**：在 `get` 陷阱里调用，把当前正在执行的 effect 记录到该属性的依赖集合里。
- **trigger**：在 `set` 陷阱里调用，取出该属性的依赖集合，重新执行这些 effect。

数据结构的对应关系：

```
target (原始对象)
  └── key (属性名)
        └── dep (Set<effect>)
```

全局用一个 `activeEffect` 指向当前正在运行的副作用函数。`track` 时把它加入 dep，`trigger` 时遍历 dep 执行。这是一套发布订阅模型，只是订阅关系自动建立，不用手动注册。

## ref 包装对象时的行为

以 `ref({ name: 'xiaoming', age: 18 })` 为例。这里有个容易混淆的点：`ref` 包装对象时，内部其实会调用 `reactive` 把对象转成代理。

```typescript
const person = ref({ name: 'xiaoming', age: 18 })
person.value.name = 'xiaohong'  // 这层修改也能触发更新
```

`person.value` 返回的是被 `reactive` 代理过的对象，所以修改它的属性也会触发响应式更新。也就是说 `ref` 包装对象时是「`ref` 的外壳 + `reactive` 的内核」。

这解释了为什么访问 `ref` 包装的对象要写 `person.value.name` 而不是 `person.name`：`.value` 解开 ref 外壳，得到的对象内部才是响应式代理。

## watchEffect 与刷新时机

`watch` 的选项（`WatchOptions`）除了 `flush` 还有 `immediate`、`deep`、`once`，而 `watchEffect` 只接受 `flush`（外加调试用的 `onTrack`/`onTrigger`）。`watchEffect` 本身就会立即执行一次、也不做深比较，传 `immediate`/`deep`/`once` 在 TS 下会直接报错：

```typescript
// watch 的选项
{
  immediate?: boolean
  deep?: boolean
  once?: boolean   // 3.4+
  flush?: 'pre' | 'post' | 'sync'
}
// watchEffect 的选项只有 { flush?: 'pre' | 'post' | 'sync' }
```

`flush` 决定副作用函数什么时候执行：

| flush 值 | 时机 | 适用场景 |
|---|---|---|
| `pre`（默认） | 组件更新前 | 大多数场景，避免在 effect 里读旧 DOM |
| `post` | 组件更新后 | 需要读更新后的 DOM |
| `sync` | 数据变化立即同步执行 | 需要立刻响应，但可能多次触发 |

`watchPostEffect` 和 `watchSyncEffect` 是 `flush: 'post'` 和 `flush: 'sync'` 的语法糖：

```typescript
import { watchPostEffect, watchSyncEffect } from 'vue'

watchPostEffect(() => {
  // 等价于 watchEffect(fn, { flush: 'post' })
})
```

`sync` 的代价是每次数据变化都立即执行，失去了批量合并，同一 tick 内多次修改会触发多次副作用。默认 `pre` 会把多次修改合并到一次更新，性能更好。

## watch 的类型与选项

`watch` 的类型定义（简化）：

```typescript
type WatchCallback<V = any, OV = any> =
  (value: V, oldValue: OV, onCleanup: OnCleanup) => any

interface WatchOptionsImmediate extends WatchOptionsBase {
  immediate: boolean
}
```

`watch` 与 `watchEffect` 的区别：

- **`watchEffect`**：立即执行，自动追踪回调里用到的所有响应式依赖，拿不到旧值。
- **`watch`**：明确指定监听源，默认不立即执行（除非 `immediate: true`），回调能拿到新值和旧值。

`onCleanup` 用于清理上一次副作用留下的资源，比如取消过期的请求：

```typescript
watch(id, async (newId, oldId, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })
  const data = await fetchData(newId)
  if (!cancelled) render(data)
})
```

## API 速览（API Overview）

### `reactive`

- **所属库**：`vue`
- **签名**：`reactive<T>(target: T): UnwrapNestedRefs<T>`
- **返回**：对象的响应式代理

```typescript
const state = reactive({ count: 0 })
state.count++
```

### `ref`

- **所属库**：`vue`
- **签名**：`ref<T>(value: T): Ref<UnwrapRef<T>>`
- **访问**：通过 `.value`

```typescript
const count = ref(0)
count.value++
```

### `watchEffect`

- **所属库**：`vue`
- **签名**：`watchEffect(effect, options?): WatchStopHandle`
- **选项**：只接受 `flush`（`immediate`、`deep`、`once` 属于 `watch` 的 `WatchOptions`，传给 `watchEffect` 在 TS 下会报错）

```typescript
const stop = watchEffect(() => console.log(count.value))
```

### `watchPostEffect` / `watchSyncEffect`

- **所属库**：`vue`
- **说明**：`flush: 'post'` 与 `flush: 'sync'` 的简写

```typescript
watchPostEffect(() => { /* DOM 更新后执行 */ })
```

## Demo 简单示例

提供一个完整可运行的响应式示例，演示 track/trigger 与 flush 差异。

### 运行说明

用 Vite 建一个 Vue 3 项目，替换 `src/App.vue` 为下面代码，`npm run dev` 打开浏览器看控制台输出顺序。

### 完整代码

```vue
<template>
  <div>
    <p>{{ count }}</p>
    <button @click="count++">加一</button>
    <button @click="person.age++">改年龄</button>
  </div>
</template>

<script setup>
import { ref, reactive, watchEffect, watchPostEffect } from 'vue'

const count = ref(0)
const person = reactive({ name: 'xiaoming', age: 18 })

watchEffect(() => {
  console.log('pre effect:', count.value, person.age)
})

watchPostEffect(() => {
  console.log('post effect:', count.value)
})
</script>
```

### 代码说明

- `watchEffect` 默认 `flush: 'pre'`，在组件更新前执行，控制台先打印 pre 再更新 DOM。
- `watchPostEffect` 在组件更新后执行，能读到更新后的 DOM。
- `person` 用 `reactive` 代理，`person.age++` 触发 set 陷阱的 trigger。

### 技术点总结

- ref 的 `.value` 包装与 reactive 的 Proxy 代理
- track/trigger 的依赖收集流程
- watchEffect 的 flush 三档差异

## 项目难点与解决方案

### 核心难点

同一个逻辑用 `ref` 还是 `reactive`？`watchEffect` 的副作用什么时候执行才不会读到旧 DOM 或重复触发？

### 解决方案

- **选型原则**：基本类型用 `ref`，对象可用 `reactive`；需要整体替换对象时用 `ref` 更方便（`.value = 新对象`）。
- **刷新时机**：读 DOM 用 `post`，普通逻辑用默认 `pre`，需要立即响应才用 `sync` 并接受重复触发。
- **清理副作用**：异步 watch 用 `onCleanup` 取消过期请求，避免竞态。

### 广度

覆盖 Proxy 拦截、ref/reactive 分工、track/trigger 依赖模型、watch 家族 API 与 flush 三档，延伸到 Vue 2 `defineProperty` 的局限对比。

### 深度

深入到 ref 的 getter/setter 实现、ref 包装对象时内部转 reactive、依赖集合的数据结构、sync 失去批量合并的代价。

### 复杂度

- **时间复杂度**：track 是 O(1)（Set 插入），trigger 是 O(依赖数)。
- **工程复杂度**：flush 时机选错导致读旧值或重复执行、ref/reactive 混用导致响应式丢失是主要坑位。

## 面试考点精讲

### 题目一：Vue 3 为什么用 Proxy 替代 Object.defineProperty？具体解决了什么问题

**【标准答案】**

> 因为 Proxy 代理的是整个对象的行为，而 `Object.defineProperty` 只能改写已存在属性的描述符，前者能拦到「新增、删除、数组下标」这些描述符拦不到的操作。

① **拦截范围**：`defineProperty` 必须先把每个 key 遍历出来逐个定义 getter/setter，所以 `state.newKey = 1` 这种事后新增的属性根本没有 setter，改它不触发更新，得靠 `$set` 补刀；`delete state.key` 同理。
② **数组盲区**：数组下标本质是属性，用 `defineProperty` 逐个定义代价太高，Vue 2 只能重写 `push`/`pop`/`splice` 等七个方法做补丁；Proxy 的 `set` 陷阱直接收到 `arr[0] = x`，`length` 变化也能拦。
③ **惰性代理**：`reactive({ user: { name } })` 的 `get` 陷阱只在真正访问 `state.user` 时才把嵌套对象转成代理，不做初始化期的深度递归，大对象首屏开销明显下降。
④ **取舍**：Proxy 无法 polyfill，也没有 `Object.defineProperty` 那种兼容到 IE 的能力，这是 Vue 3 放弃 IE 的技术原因之一；换来的是行为级拦截，能力上限远高于属性描述符。

**【机制串联】**

`reactive(obj)` → 返回 `new Proxy` → 组件渲染时读 `state.count` → 触发 `get` 陷阱 → 调用 `track` 把当前 `activeEffect` 记进 dep → 写 `state.count++` → `set` 陷阱调 `trigger` → 取出 dep 重新执行 effect → 组件重渲染。

**【场景延伸】**

- 需要监听整个对象新增 key，用 Proxy 不需要任何额外 API；若在老项目里用 Vue 2 写，只能 `Vue.set` 或整对象替换，这是面试里最常被追问的迁移成本。
- 想把响应式对象传给第三方库又不希望它被代理，用 `toRaw` 取原对象，否则库内部做严格相等比较会失败。
- `reactive` 对 `Map`/`Set` 要额外处理，Proxy 默认拦不到集合的 `get`/`add`，Vue 3 是给集合类型单独包了一套 handler。

**【追问】**

- 为什么 `reactive` 传入基本类型不生效？答：Proxy 的 target 必须是对象，传 `1` 会在开发环境直接警告，基本类型只能走 `ref`。
- `reactive` 解构后会丢响应式吗？答：会，解构拿到的是一次求值后的普通值，`const { count } = state` 里的 `count` 与 dep 断了联系，要用 `toRefs` 转成一堆 ref 再解构。

**【易错】** 把 Proxy 的优势说成「性能更好」。真正的差别是拦截能力，性能是懒代理带来的副产品；而且 Proxy 的每次读写都有陷阱开销，密集读写场景未必更快。

### 题目二：`ref` 包装基本类型和对象时行为有什么不同？为什么访问对象也要 `.value`

**【标准答案】**

> 因为 `ref` 的外壳永远是同一个「带 `.value` 访问器的对象」，而壳里装的东西分两种：基本类型原样存，对象则被 `reactive` 转成代理，所以对象也必须先 `.value` 拆壳才拿到代理。

① **基本类型**：`ref(0)` 返回的对象上，`get value` 里 `track(this, 'value')`，`set value` 里先赋值再 `trigger(this, 'value')`，依赖是挂在 `value` 这个键上的，绕开 `.value` 就没有任何拦截点。
② **对象类型**：壳内保存的不是原始对象，而是经过 `toReactive` 处理后的 Proxy，所以 `person.value` 拿到的本身就是响应式代理，再写 `.name` 会走 Proxy 的 `set` 陷阱，一样能触发更新。
③ **为什么要拆壳**：`.value` 不是一个多余的语法负担，它是「把值取出/写回」的唯一通道，`ref` 的响应式全部建立在这个访问器上；对象多一层壳是因为代理已经在内层，壳只负责替换整个对象。
④ **取舍**：`ref` 能整体替换（`person.value = {...}` 直接换掉内核并触发一次更新），`reactive` 做不到，重新赋值会丢掉代理引用；代价是模板外必须写 `.value`，这也是组合式 API 里最容易漏的地方。

**【机制串联】**

`ref({name})` → 壳对象持有 `_value = toReactive({name})` → 读 `person.value.name` → 先触发壳的 `get value` 做 `track` → 返回 Proxy → Proxy 的 `get` 再对 `name` 做一次 `track` → 写 `person.value.name = 'x'` → Proxy 的 `set` 触发对应 dep。

**【场景延伸】**

- 需要把整个列表换掉（分页、搜索重置），用 `ref([])` 一句 `list.value = newList` 就完成，用 `reactive([])` 只能 `splice(0, len, ...newList)`。
- `ref` 放进 `reactive` 对象里时，Vue 会自动解包，`state.count` 拿到的就是值而不是 ref，不要再写 `state.count.value`。
- 传给子组件的 `props` 是浅只读的，想把 `props` 里的某个值再包一层响应式，必须 `toRef(props, 'x')`，直接 `ref(props.x)` 会丢掉后续更新。

**【追问】**

- `ref` 和 `shallowRef` 差在哪？答：`shallowRef` 只对 `.value` 的替换做响应，壳内对象的深层属性变化不触发更新，适合存大对象或第三方实例。
- 为什么不统一都用 `reactive`？答：`reactive` 只能代理对象，数字、字符串、布尔全用不了，而且整体替换会丢代理，`ref` 恰好补这两个缺口。

**【易错】** 说「`ref` 只能包基本类型，对象要用 `reactive`」。`ref` 完全能包对象，内部还会转成 `reactive`，答错这一句就等于不知道 `toReactive` 这一层。

### 题目三：`watchEffect` 的 `flush: 'pre'`、`'post'`、`'sync'` 有什么区别？什么时候该用 post

**【标准答案】**

> 三档决定副作用排在更新队列的哪个位置：`pre` 在组件更新前跑、`post` 在 DOM 更新后跑、`sync` 不进队列立刻同步跑，只有 `sync` 会丢掉同一 tick 的批量合并。

① **pre（默认）**：副作用被推进调度队列，在组件渲染之前执行，所以同一 tick 内多次改值只跑一次，读到的是「即将渲染」的新数据但 DOM 还是旧的。
② **post**：排到渲染之后，能读到更新后的 DOM，适合量尺寸、读 `scrollHeight`、依赖真实节点做计算；等价写法是 `watchPostEffect`，它就是这个选项的语法糖。
③ **sync**：`set` 陷阱里直接同步调用，不进调度队列，因此同一 tick 内改三次就跑三次，且能在 `trigger` 返回前拿到最新值，`watchSyncEffect` 是它的简写。
④ **取舍**：要读 DOM 就只能 `post`，代价是这个副作用不参与本次渲染的批处理，会多一次调度；`sync` 只在「必须拿到中间每一次变化」时才用，比如同步维护一个非响应式的第三方实例，其余场景用它等于主动放弃批处理。

**【机制串联】**

`count.value++` → `set` 陷阱 `trigger` → `pre` 任务进队列并去重 → 组件渲染函数执行、DOM 打补丁 → 渲染完成后 flush `post` 队列 → `sync` 那档不经过队列，直接在 `trigger` 里执行。

**【场景延伸】**

- 弹窗打开后要测量内容高度做定位，必须 `post`，用 `pre` 量到的是上一次的尺寸，表现为浮层总是偏移一帧。
- 需要在 `beforeUpdate` 之前同步改另一个响应式值，用 `pre` 会让两次更新合并成一次，用 `sync` 则可能触发嵌套更新甚至死循环。
- 组件卸载时 `post` 队列里还剩任务，Vue 会在卸载流程里清掉，不必手动 `stop`，但自己用 `setTimeout` 补的延迟逻辑不会自动清。

**【追问】**

- `post` 一定在 DOM 更新之后吗？答：在组件自己的 patch 之后，但父组件尚未更新完时子组件的 `post` 可能先跑，所以跨组件读 DOM 不能只靠 `post` 保序。
- `once: true` 和 `pre` 是什么关系？答：`once` 是 3.4+ `watch` 的选项，让副作用执行一次后自动停止，与刷新时机无关，两者可以叠用；`watchEffect` 没有 `once`。

**【易错】** 把 `post` 答成「性能更好」。`post` 只是时机更晚，反而多一次调度；选它的唯一理由是「需要读更新后的 DOM」，不是性能。

### 题目四：`watch` 和 `watchEffect` 怎么选？`onCleanup` 解决什么问题

**【标准答案】**

> 需要旧值、需要精确控制监听源就用 `watch`；只想「依赖变了就跑一遍」用 `watchEffect`；`onCleanup` 解决的是异步副作用的竞态，让过期的上一次执行自己作废。

① **依赖收集**：`watchEffect` 边执行边收集，回调里读到的响应式数据自动成为依赖，漏读就漏依赖；`watch` 的监听源是显式声明的，依赖关系写在参数里，改动时一目了然。
② **新旧值**：`watch` 的回调签名是 `(value, oldValue, onCleanup)`，能直接对比前后状态；`watchEffect` 设计上不提供旧值，要做对比只能自己在外部存一份。
③ **执行时机**：`watchEffect` 立即执行一次，天然适合「初始化即需要」的逻辑；`watch` 默认懒执行，开 `immediate: true` 才有首次调用，适合「只在变化时响应」的逻辑。
④ **onCleanup**：`watch(id, async (newId, oldId, onCleanup) => {...})` 里调用 `onCleanup(fn)`，`fn` 会在下次执行前被调用，配合一个 `cancelled` 标志就能让过期请求的结果被丢弃，而不是靠时间戳猜。

**【机制串联】**

`id` 变化 → 先执行上一轮注册的 cleanup，把 `cancelled` 置 true → 进入新回调 → `await fetchData(newId)` → 若这期间 `id` 又变了，上一轮的 `cancelled` 已是 true → 旧结果回来时被 `if (!cancelled)` 拦掉，不写进状态。

**【场景延伸】**

- 搜索框输入联想，必须用 `onCleanup`，否则连续输入时先发的慢请求后到，会把新结果覆盖成旧数据，这是最常见的竞态故障。
- 需要深度监听对象内部变化，`watch` 要显式开 `deep: true`；`watchEffect` 只要读到嵌套属性就自动跟踪，但读得太深会收集过多依赖，触发得比预期频繁。
- 监听 `props` 的某个字段并做异步校验，`watch(() => props.value, ...)` 比 `watchEffect` 稳，因为不会因为回调里顺手读了别的响应式数据而多出依赖。

**【追问】**

- `onCleanup` 和 `onUnmounted` 的时机差别在哪？答：`onCleanup` 在每次重新执行前和停止监听时调用，可能被调用很多次；`onUnmounted` 只在组件卸载时一次，用于释放全局资源。
- `watch` 能监听多个源吗？答：能，传数组，回调的 `value`/`oldValue` 也是同长度数组，注意数组里的对象是引用比较，内容变了但引用没变不会触发。

**【易错】** 用 `watchEffect` 做需要旧值的对比，再抱怨「拿不到上一次的值」。旧值是 `watch` 的接口承诺，选错 API 不是 API 的问题。

## 验证与边界

- 文中代码按 `ref`/`reactive`/`watchEffect` 的用法还原，track/trigger 机制与 Vue 3 源码一致。
- `flush` 三档行为与 `watchPostEffect`/`watchSyncEffect` 别名关系以 Vue 3 官方文档为准。
- 相关主题还有 `Teleport` 和自定义指令，本文聚焦响应式核心，这两项点到为止，不展开为独立结论。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `Vue 3` | 响应式 API 文档 | [Vue 3 响应式指南](https://cn.vuejs.org/guide/essentials/reactivity-fundamentals.html) |
| `watchEffect` | 侦听器文档 | [Vue 3 侦听器](https://cn.vuejs.org/guide/essentials/watchers.html) |
| `reactive` | Proxy 原理 | [Vue 3 响应式原理](https://cn.vuejs.org/guide/extras/reactivity-in-depth.html) |
| `Teleport` | 传送组件 | [Teleport 文档](https://cn.vuejs.org/guide/built-ins/teleport.html) |
| `TypeScript` | 类型定义 | [TypeScript 官网](https://www.typescriptlang.org/) |

## 总结

Vue 3 用 Proxy 重写响应式，解决了 `defineProperty` 无法监听新增属性、数组下标、需深度递归的三个硬伤。`reactive` 用 Proxy 代理对象，`ref` 用 `.value` 包装基本类型（对象类型内部转 reactive），两者都基于 effect/track/trigger 的依赖收集模型。`watchEffect` 的 `flush` 分 `pre`（更新前，默认）、`post`（更新后）、`sync`（立即同步）三档，`watchPostEffect`/`watchSyncEffect` 是后两档的简写；`sync` 失去批处理会重复触发。`watch` 能拿新旧值、需显式监听源，`watchEffect` 自动收集依赖但拿不到旧值，异步场景用 `onCleanup` 消除竞态。

