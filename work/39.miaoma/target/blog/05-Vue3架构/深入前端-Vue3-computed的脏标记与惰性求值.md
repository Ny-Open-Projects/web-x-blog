# 深入前端: Vue3-computed 的脏标记与惰性求值

> `computed` 不是「会自动更新的 getter」，而是一个带缓存位的 ref。本文从派生状态出发，拆开 `ComputedRefImpl` 的 `_dirty`、`effect`、`dep` 三个字段，讲清缓存何时失效、何时重算、何时不该用。

## 纲要

- 从派生状态说起：为什么需要 computed
- computed 的三种写法与返回值形态
- 惰性求值：读一次才算一次
- `ComputedRefImpl` 的字段结构
  - `_value` 与 `_dirty`
  - `effect` 与调度器
  - `dep` 与依赖收集
- 脏标记的完整流转
- 链式 computed 的传播顺序
- 缓存失效的真实边界
- computed 与 watch 的职责分工
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 从派生状态说起：为什么需要 computed

组件里经常出现「由已有状态算出来的状态」：购物车的总价由商品单价与数量算出，过滤后的列表由原始列表与关键字算出，表单的提交按钮是否可用由若干字段的校验结果算出。

最直接的写法是在模板里写表达式：

```html
<span>{{ price * count }}</span>
```

这行代码在每次重新渲染时都会执行。如果计算逻辑只是乘法，成本可以忽略；一旦换成「过滤加排序加分组」，每次渲染都重算就是明显的浪费。更麻烦的是复用：同一段派生逻辑在三个地方用到，只能复制三份表达式，或者抽成一个普通函数，而普通函数每次调用都会重新执行，没有缓存。

`computed` 解决的就是这两件事：把派生逻辑封装成可复用的响应式引用，并且在没有依赖变化时直接返回上次的结果。最小例子很朴素，一个基础响应式数据派生出一个二倍数：

```typescript
import { ref, computed } from 'vue'

const count = ref(1)
const double = computed(() => count.value * 2)

console.log(double.value) // 2
count.value = 2
console.log(double.value) // 4
```

点一次加号，`count` 从 1 变 2，`double` 从 2 变 4。表面上看像是一个自动联动的 getter，但真实实现里有两个关键设计：求值是惰性的，缓存是靠脏标记维护的。

## computed 的三种写法与返回值形态

`computed` 有三种写法（只读 getter、可写 get/set、getter 加调试选项），返回的都是 `ComputedRefImpl` 实例，也就是一个 ref：

| 写法 | 入参 | 可读 | 可写 | 典型场景 |
|---|---|---|---|---|
| 只读 | `computed(() => expr)` | 是 | 否，赋值会告警 | 绝大多数派生状态 |
| 可写 | `computed({ get, set })` | 是 | 是 | 需要把派生值反向写回源状态 |
| 带调试 | `computed(fn, { onTrack, onTrigger })` | 是 | 否 | 开发期排查依赖收集 |

可写形态的 `set` 不是去改缓存，而是把新值翻译成对源状态的修改：

```typescript
const first = ref('张')
const last = ref('三')
const full = computed({
  get: () => `${first.value}${last.value}`,
  set: (val) => {
    first.value = val.slice(0, 1)
    last.value = val.slice(1)
  },
})

full.value = '李四'
console.log(first.value, last.value) // 李 四
```

返回值是 ref 这件事很重要。它意味着 `computed` 的产物和 `ref` 在类型层面可以互换，模板里自动解包，`watch` 可以直接监听，`toRefs` 也能处理。源码里靠两个标记位实现：`__v_isRef = true` 与 `__v_isReadonly`（只读形态为 true）。

## 惰性求值：读一次才算一次

如果 `computed` 是急切的，那么在定义的那一瞬间就会执行 getter。实际上不是：

```typescript
const count = ref(1)
let runs = 0
const double = computed(() => {
  runs++
  return count.value * 2
})

console.log(runs)        // 0，定义时不执行
console.log(double.value) // 2，第一次读取才执行
console.log(double.value) // 2，第二次读取不再执行
console.log(runs)        // 1
```

这段代码说明三件事。定义阶段只创建实例，不执行 getter；第一次读 `.value` 触发求值；第二次读直接拿缓存。惰性的收益是明显的：一个页面上定义了十个 `computed`，其中只有三个被模板用到，另外七个一次都不会执行。

代价是求值时机被推迟到了读取那一刻，所以 `computed` 的 getter 里不能有「必须在某个时刻执行」的副作用。它应该是一个纯函数：同样的依赖，永远算出同样的结果。

```mermaid
flowchart TD
    A[定义 computed] --> B[_dirty = true]
    B --> C{有人读 .value?}
    C -->|否| D[保持未求值]
    C -->|是| E[trackRefValue 收集依赖]
    E --> F{_dirty 为 true?}
    F -->|是| G[effect.run 执行 getter]
    G --> H[_dirty = false 写入缓存]
    H --> I[返回 _value]
    F -->|否| I
    I --> J{依赖发生变化?}
    J -->|是| K[调度器把 _dirty 置回 true]
    K --> C
    J -->|否| I
```

这张图是整篇文章的骨架：`_dirty` 为 true 表示「缓存不可信，下次读要重算」，为 false 表示「缓存可用」。所有复杂度都围绕这两个状态的切换。

## ComputedRefImpl 的字段结构

把 `computed` 的返回值打印出来，能看到一个普通对象，上面挂着几个内部字段。去掉调试用的标记，核心是这四个：

| 字段 | 类型 | 含义 |
|---|---|---|
| `_value` | `any` | 上一次算出来的结果，缓存本体 |
| `_dirty` | `boolean` | 缓存是否失效，初始为 true |
| `dep` | `Dep` | 收集「谁在读我」，读者变化时通知谁 |
| `effect` | `ReactiveEffect` | 包住 getter 的副作用实例，负责追踪依赖 |

构造函数里最关键的一行是给 `effect` 传调度器：

```typescript
class ComputedRefImpl<T> {
  public dep?: Dep = undefined
  private _value!: T
  public readonly effect: ReactiveEffect<T>

  public readonly __v_isRef = true
  public readonly [ReactiveFlags.IS_READONLY]: boolean = false

  public _dirty = true
  public _cacheable: boolean

  constructor(getter: ComputedGetter<T>, private readonly _setter: Function, isReadonly: boolean, isSSR: boolean) {
    this.effect = new ReactiveEffect(getter, () => {
      if (!this._dirty) {
        this._dirty = true
        triggerRefValue(this)
      }
    })
    this.effect.computed = this
    this.effect.active = this._cacheable = !isSSR
    this[ReactiveFlags.IS_READONLY] = isReadonly
  }

  get value() {
    const self = this
    trackRefValue(self)
    if (self._dirty || !self._cacheable) {
      self._dirty = false
      self._value = self.effect.run()!
    }
    return self._value
  }

  set value(newValue: T) {
    this._setter(newValue)
  }
}
```

逐段拆开看。

`new ReactiveEffect(getter, scheduler)` 的第二个参数是调度器。普通 `effect` 的调度器默认直接重新执行，而这里传的是一个箭头函数：把 `_dirty` 置为 true，然后 `triggerRefValue(this)` 通知那些正在读这个 computed 的副作用。注意判断条件 `if (!this._dirty)`，它防止依赖在同一次更新里多次变化时重复触发下游。

`this.effect.computed = this` 是反向引用。`trigger` 遍历依赖集合时，如果发现某个依赖是 `ComputedRefImpl`，就不会直接执行它的 effect，而是先把它标记为脏，让它在被读取时再算。这是惰性在触发链上的体现。

`get value()` 分两步：先 `trackRefValue(this)` 把自己登记到当前活跃副作用上，这样「谁读了我」就被记下来了；再判断 `_dirty`，为 true 才执行 `effect.run()`，执行前置为 false，执行后把结果写进 `_value`。

`set value()` 直接调 `_setter`。只读形态下 `_setter` 是一个在开发环境抛警告的空函数，所以给只读 computed 赋值不会改缓存，只会得到一条警告。

## 脏标记的完整流转

把上面的字段串起来，一次典型的「读、改、再读」过程是这样：

1. 创建 `computed`，`_dirty = true`，`effect` 已就绪但未执行。
2. 组件渲染函数读到 `double.value`，触发 `trackRefValue`，组件的渲染 effect 被记进 `double.dep`。
3. `_dirty` 为 true，执行 `effect.run()`，getter 内部读 `count.value`，`count` 的 dep 里记下 `double.effect`，同时 `activeEffect` 在 getter 结束后恢复。
4. 求值完成，`_dirty = false`，`_value` 写入结果。
5. 某处修改 `count.value`，`trigger` 遍历 `count.dep`，发现依赖里有 `double.effect`，调用它的调度器。
6. 调度器把 `_dirty` 置为 true，并 `triggerRefValue(this)`，通知 `double.dep` 里的组件渲染 effect。
7. 组件重新渲染，再次读 `double.value`，`_dirty` 为 true，重算，回到第 4 步。

这套流程里有两个队列在协作：`count.dep` 管「谁依赖了 count」，`double.dep` 管「谁依赖了 double」。前者触发重算标记，后者触发视图更新。两件事分开，才能做到「依赖变了但没人读，就不算」。

在 Vue 3.4 及之前的源码结构里，这套判断就是围绕 `_dirty` 展开的。后续版本把依赖版本比对引入了进来，用一个全局版本号加 `dep.version` 判断是否需要刷新，但语义没有变化：仍然是「有变化才置脏，读了才重算」。

## 链式 computed 的传播顺序

`computed` 可以依赖另一个 `computed`：

```typescript
const price = ref(100)
const count = ref(2)
const subtotal = computed(() => price.value * count.value)
const tax = computed(() => subtotal.value * 0.13)
const total = computed(() => subtotal.value + tax.value)
```

这里形成一条链：`price`、`count` 是叶子，`subtotal` 依赖叶子，`tax` 与 `total` 依赖 `subtotal`。修改 `price` 时，`trigger` 只会把 `subtotal` 标记为脏，`tax` 与 `total` 在被读取时才依次重算。

这个设计避免了「改一个值，整条链全部重算」的浪费。如果一次更新里连续改了 `price` 三次，调度器会被调用 3 次，但 `_dirty` 已是 true，因此置脏与 `triggerRefValue` 只各发生 1 次；在渲染 effect 只读取一次的前提下，真正重算也只发生一次。

代价是链越长，读取时的递归越深。三层链读一次 `total`，会依次触发 `total` 求值、`subtotal` 求值、叶子读取，是一次同步的嵌套调用。层级过深时栈会变长，所以派生逻辑超过三四层就该考虑合并，而不是无限制地串下去。

## 缓存失效的真实边界

`computed` 的缓存不是万能的，以下几种情况会让它失效或者表现得不符合预期。

**依赖是非响应式的外部状态。** getter 里读 `Date.now()`、`window.innerWidth`、模块级普通变量，这些都不在依赖收集范围内。第一次算完之后 `_dirty` 永远为 false，除非某个响应式依赖变化，否则不会重算。

```typescript
const now = computed(() => Date.now()) // 永远不会自动更新
```

**对象整体被 `markRaw` 或 `Object.freeze` 后不参与代理。** 读这类对象不会走 Proxy 的 `get`，不建立依赖，改它也不会让 computed 失效。

**代理成立但写入绕过了代理。** 模板里读的是响应式对象，真正被改的却是它持有的非响应式字段，或者一个没有经过 `reactive` 包装的 `Map`/`Set`、普通对象的内部值。Vue 3 对响应式集合本身有追踪，问题出在写入发生在代理之外，读的时候也不会经过它。

**getter 里有副作用。** 比如在 computed 里发请求、改别的 ref。因为求值时机由读取决定，副作用执行的次数与时机都不可控，链式依赖下可能执行多次，也可能一次都不执行。

**依赖是空数组或空对象。** `computed(() => list.value.filter(...))` 在 `list` 为空时返回新数组，这个新数组每次求值都是新引用，如果把它传给子组件，子组件的 props 比对会认为变了。这类问题不是缓存失效，而是「缓存的值本身不稳定」，解法是用 `shallowRef` 加手动赋值，或者把派生结果做成稳定引用。

| 场景 | 是否重算 | 原因 |
|---|---|---|
| 依赖的响应式属性变化 | 是 | `trigger` 调用调度器置脏 |
| 读取非响应式外部变量 | 否 | 没有建立依赖 |
| 给只读 computed 赋值 | 否 | `_setter` 只告警 |
| 依赖被 `markRaw` | 否 | 对象未被代理，读它不触发 track |
| 组件卸载后仍有引用 | 视情况 | 渲染 effect 已停止，但 computed 自身仍可被读 |

## computed 与 watch 的职责分工

两者都建立在响应式系统上，但方向相反。

| 维度 | computed | watch |
|---|---|---|
| 数据流向 | 拉，读取时才算 | 推，依赖变化就执行 |
| 返回值 | 一个 ref，有值 | 无返回值，执行副作用 |
| 是否缓存 | 有缓存，依赖不变不重算 | 无缓存，每次变化都执行 |
| 典型用途 | 派生状态、模板展示 | 发请求、写存储、操作 DOM |
| 同步异步 | 必须同步返回结果 | 回调里可以异步 |
| 首次执行 | 首次读取时 | 默认不执行，`immediate` 可开 |

选型的判据只有一条：需要「一个值」就用 `computed`，需要「做一件事」就用 `watch`。用 `watch` 去维护一个派生值，等于手动实现了一遍缓存与依赖追踪，还容易漏掉初始化；用 `computed` 去发请求，则完全违背了惰性与纯函数的前提。

`watch` 的 `flush` 三档（pre/post/sync）决定副作用时机；`computed` 不主动执行，不存在这个问题，只在你读的时候算。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `computed` | `computed<T>(getter: () => T): ComputedRef<T>` | 只读形态，返回带缓存的 ref |
| `computed` | `computed<T>(options: { get, set }): WritableComputedRef<T>` | 可写形态，`set` 转发到源状态 |
| `ComputedRef` | `interface` | 含 `value`、`effect`、`dep`，带 `__v_isRef` |
| `trackRefValue` | `(ref) => void` | 把当前活跃副作用记入 ref 的 dep |
| `triggerRefValue` | `(ref, newVal?) => void` | 通知 ref 的所有读者 |
| `isRef` | `(r) => boolean` | 判断是否为 ref，computed 返回 true |
| `unref` | `(r) => T` | 是 ref 取 `.value`，否则原样返回 |

## Demo 简单示例

先看链式 computed 的求值次数，验证惰性与缓存：

```typescript
import { ref, computed, effect } from 'vue'

const price = ref(100)
const count = ref(1)
let subtotalRuns = 0
let totalRuns = 0

const subtotal = computed(() => {
  subtotalRuns++
  return price.value * count.value
})

const total = computed(() => {
  totalRuns++
  return subtotal.value * 1.13
})

effect(() => {
  console.log('total =', total.value)
})

console.log('初始化后', { subtotalRuns, totalRuns }) // { 1, 1 }

price.value = 200
console.log('改 price 后', { subtotalRuns, totalRuns }) // { 2, 2 }

price.value = 300
price.value = 400
console.log('连改两次后', { subtotalRuns, totalRuns }) // { 4, 4 }
```

裸 `effect` 没有调度器，每次写入都同步重跑一次，每次重跑都读一次 `total.value`，于是 `subtotal` 与 `total` 各重算一次：两次写入把计数从 2 推到 4。批次合并在组件渲染 effect 的调度器里完成，不在本节验证范围；`if (!this._dirty)` 去重的是通知，不是这里的重算次数。

再手写一个 40 行的迷你 `computed`，把脏标记的逻辑摊开：

```javascript
let activeEffect = null
const targetMap = new WeakMap()

function track(target, key) {
  if (!activeEffect) return
  let depsMap = targetMap.get(target)
  if (!depsMap) targetMap.set(target, (depsMap = new Map()))
  let dep = depsMap.get(key)
  if (!dep) depsMap.set(key, (dep = new Set()))
  dep.add(activeEffect)
}

function trigger(target, key) {
  const depsMap = targetMap.get(target)
  if (!depsMap) return
  const dep = depsMap.get(key)
  if (dep) [...dep].forEach((e) => e.scheduler ? e.scheduler() : e.run())
}

class MiniComputed {
  constructor(getter) {
    this._value = undefined
    this._dirty = true
    this.dep = new Set()
    this.effect = {
      scheduler: () => {
        if (!this._dirty) {
          this._dirty = true
          this.dep.forEach((e) => (e.scheduler ? e.scheduler() : e.run()))
        }
      },
      run: () => {
        const prev = activeEffect
        activeEffect = this.effect
        try {
          return getter()
        } finally {
          activeEffect = prev
        }
      },
    }
  }

  get value() {
    if (activeEffect) this.dep.add(activeEffect)
    if (this._dirty) {
      this._dirty = false
      this._value = this.effect.run()
    }
    return this._value
  }
}
```

这段代码和真实实现的差距在于：没有处理嵌套 effect 的依赖清理、没有 `_cacheable`、没有只读标记、没有版本号比对。但 `_dirty` 的两处切换、调度器里的 `if (!this._dirty)` 去重、`get value` 里的先 track 再判断，和 `ComputedRefImpl` 是同一套骨架。

## 项目难点与解决方案

### 难点一：computed 里做异步或副作用

**现状**：列表页需要在筛选条件变化后请求接口，开发者把请求写进 `computed`，得到的是一个 pending 状态的 Promise，模板里拿不到数据，控制台还可能报「computed 中不应有副作用」。

**原因**：`computed` 的契约是同步返回一个值，`_value` 存的是 getter 的返回值。返回 Promise 意味着缓存的是 Promise 对象，`.value` 拿到的不是数据；而且求值时机由读取决定，请求可能被触发零次或多次。

**解法**：派生值用 `computed`，请求用 `watch`。把「根据筛选条件算出请求参数」交给 `computed`，把「参数变了发请求」交给 `watch` 并配 `flush: 'post'`，返回的数据存进 `ref`，再用一个 `computed` 组合「加载中、数据、错误」三种状态。

### 难点二：链式依赖导致的重复计算与循环

**现状**：多个 `computed` 互相引用，页面卡顿，或者出现栈溢出。常见于「总价依赖明细，明细依赖单价，单价又在某个 watcher 里依赖总价做优惠计算」。

**原因**：`computed` 只保证「依赖没变不重算」，不保证「依赖变了只算一次」。如果 getter 内部又去写别的响应式数据，就会形成 `computed → trigger → computed` 的回路。Vue 不会主动检测这种回路，只会在运行时表现为反复求值。

**解法**：getter 保持纯函数，只读不写。确实需要双向换算时，用可写 `computed` 的 `set` 把写入集中到一处，并保证 `set` 只改叶子状态，不改另一个 `computed` 的依赖。链路超过三层时，把中间结果合并成一个 `computed`，减少扇形依赖。

### 难点三：把 computed 当普通函数在渲染外使用

**现状**：在 `setup` 里把 `computed` 的结果解构出来传给工具函数，或者在事件回调里反复读 `.value` 做判断，发现值不更新。

**原因**：解构 `const { value } = computed(...)` 拿到的是求值那一刻的快照，后续依赖变化不会改这个局部变量。同理，把 `computed.value` 存进普通对象，也只是存了一份值。

**解法**：传递 ref 本身而不是它的值，需要值时在读取点调用 `.value`；需要传给子组件时保持 ref 形态，由模板自动解包；需要解构多个 ref 时用 `toRefs` 保留响应性。

## 面试考点精讲

### 题目1：computed 的缓存是怎么实现的？脏标记何时置位、何时清除

**【标准答案】**

> computed 的缓存由一个布尔位 `_dirty` 维护：初始为 true 表示待算，求值后置 false，依赖变化时由调度器重新置 true，读取时再判断。

① **结构上它是带 effect 的 ref**：`ComputedRefImpl` 持有 `_value` 存结果、`_dirty` 存缓存有效性、`dep` 收集读者、`effect` 包住 getter。`__v_isRef = true` 让它在模板里自动解包，行为和普通 ref 一致。

② **构造时把调度器接上**：`new ReactiveEffect(getter, () => { if (!this._dirty) { this._dirty = true; triggerRefValue(this) } })`。getter 执行时读到哪些响应式数据，就会把自己登记到那些数据的 dep 里；数据一变，`trigger` 调用这个调度器。

③ **读取时才判断与重算**：`get value()` 先 `trackRefValue(this)` 收集读者，再看 `_dirty`。为 true 就执行 `effect.run()` 并把结果写进 `_value`，同时把 `_dirty` 置 false；为 false 直接返回 `_value`，一次 getter 都不执行。

④ **置位有去重**：调度器里的 `if (!this._dirty)` 保证依赖多次变化时下游只被通知一次。它去重的是 `triggerRefValue` 的通知，不是求值次数：在组件渲染 effect 下读取被合并到一次渲染，才表现为一次重算；用裸 effect 每次同步重跑时，每次读取仍会重算。代价是必须等到读取时才恢复精确值，不能靠 `computed` 做即时副作用。

**【机制串联】**

依赖变化 → `trigger` 找到 `computed.effect` → 调度器置 `_dirty = true` 并 `triggerRefValue` → 渲染 effect 入队 → 渲染时读 `.value` → `_dirty` 为 true → `effect.run()` → 写 `_value`、清 `_dirty`。

**【场景延伸】**

- 一个 computed 从未被模板读取，只被 `watch` 读取。答：`watch` 的 getter 会触发 track 与首次求值，缓存照常生效，只是求值时机由 watch 建立时决定。
- SSR 场景下 computed 是否缓存。答：服务端每次请求新建应用实例，`isSSR` 为 true 时 `_cacheable` 为 false，读一次算一次，避免跨请求共享缓存。

**【追问】**

- 为什么调度器里要先判断 `_dirty` 再置位？答：避免同一次同步更新里依赖多次变化导致下游被重复通知，渲染队列虽然会去重，但 `triggerRefValue` 的通知本身有成本。
- `_dirty` 和 Vue 2 的 `dirty` 是一回事吗？答：语义一致，都是缓存失效标记。Vue 2 的 `Watcher` 用 `dirty` 配合 `lazy` 实现 computed，Vue 3 换成 `ReactiveEffect` 加调度器，标记位保留。

**【易错】** 说 computed 在依赖变化时立即重新计算。它只置脏，不重算，真正的求值发生在下一次读取。

### 题目2：computed 和 watch 有什么区别？什么时候必须用其中一个

**【标准答案】**

> computed 是拉模型，产出一个带缓存的值；watch 是推模型，依赖变化就执行副作用。判据是「要值还是要做事」。

① **返回值不同**：`computed` 返回 `ComputedRef`，有 `.value`，能参与模板渲染、能继续派生、能被 `watch` 监听；`watch` 没有返回值，只在回调里执行代码，结果要自己写进 ref。

② **执行时机不同**：`computed` 惰性，首次读取才求值，依赖不变就不重算；`watch` 在依赖变化后按 `flush` 调度执行，默认 `pre` 在组件更新前，`post` 在更新后，`sync` 同步执行。

③ **能力边界不同**：`computed` 的 getter 必须同步返回，不能发请求、不能操作 DOM；`watch` 的回调可以异步、可以拿 `onCleanup` 做取消、可以监听多个源、可以 `deep` 遍历。

④ **选错代价不同**：用 `watch` 维护派生值，要自己处理初始化、去重、清理，还要多存一份状态，容易出现「值不同步」；用 `computed` 做副作用，则违反纯函数前提，执行次数不可控。所以不是偏好问题，是契约问题。

**【机制串联】**

`computed`：读 `.value` → track → `_dirty` 判断 → `effect.run` → 缓存。`watch`：`doWatch` 建立 `ReactiveEffect` → 依赖变化 → `scheduler` 把 job 推入队列 → 按 `flush` 决定在组件更新前或后执行回调。

**【场景延伸】**

- 搜索框输入后请求接口。答：用 `computed` 算出请求参数（trim、拼接、序列化），用 `watch` 监听这个参数发请求，回调里用 `onCleanup` 取消上一次请求。
- 需要在子组件 props 变化后操作 DOM。答：用 `watch` 配 `flush: 'post'`，此时 DOM 已更新；用 `computed` 拿不到 DOM 操作时机。

**【追问】**

- `watch` 能监听 computed 吗？答：能。computed 是 ref，`watch(someComputed, cb)` 会在其值变化时触发，且天然拿到新旧值。
- `computed` 能被 `watchEffect` 追踪吗？答：能。`watchEffect` 执行时读到 `.value` 就会建立依赖，computed 置脏并通知后，`watchEffect` 重新执行。

**【易错】** 认为 computed 比 watch 性能好所以一律用 computed。两者的成本结构不同，computed 省的是重复计算，watch 省的是不必要的派发，选错方向都不省。

### 题目3：computed 的缓存什么时候会失效？哪些写法会让它看起来不工作

**【标准答案】**

> 缓存只对「响应式依赖」有效，非响应式来源、被标记为 raw 的对象、以及解构出来的快照，都会让缓存表现得像失效。

① **非响应式来源不建立依赖**：getter 里读 `Date.now()`、`window.innerWidth`、模块级普通变量，`track` 不会记录任何东西，`_dirty` 永远是 false，值停在第一次求值的结果。

② **`markRaw` 与 `Object.freeze` 让对象脱离代理**：读这类对象不会走 Proxy 的 `get`，自然不触发 `track`，改它们也不会触发 `trigger`。数据看起来变了，computed 不知道。

③ **解构与快照破坏响应性**：`const { value } = computed(...)`、`const n = count.value` 之后再使用，拿到的都是值拷贝，后续变化不会同步。要传就传 ref，要读就在使用点读。

④ **getter 返回不稳定引用会让下游误判**：每次求值都 `filter` 出新数组，虽然缓存生效，但缓存的值本身每次都是新对象，传给子组件会触发更新。这时问题不在缓存，而在「派生结果没有稳定引用」，需要用 `shallowRef` 加显式赋值来控制。

**【机制串联】**

读取 getter → 访问响应式对象触发 Proxy `get` → `track` 记入 `dep` → 数据变化 `trigger` → 调度器置 `_dirty` → 下次读取重算。链路上任何一环缺失（未代理、未读取、已解构），缓存都不会按预期更新。

**【场景延伸】**

- 定时刷新「当前时间」的展示。答：用 `ref` 存时间，`setInterval` 里赋值，computed 只做格式化，不要直接在 getter 里读 `Date.now()`。
- 大数组排序后传给表格。答：排序结果用 `shallowRef` 存，在 `watch` 里显式赋值，避免每次求值产生新引用导致表格全量重渲染。

**【追问】**

- `computed` 里读 `props` 会建立依赖吗？答：会。`props` 是响应式的 shallowReactive 对象，读某个 prop 会 track，父组件更新该 prop 时 computed 置脏。
- 为什么 `computed` 里不该改别的 ref？答：改 ref 会触发 `trigger`，可能反向回到自己的依赖链，形成回路；即使没有回路，也会让纯函数变成副作用，求值次数不可预测。

**【易错】** 把「computed 不更新」一律归因为缓存坏了。多数情况是依赖没有建立，先确认 getter 里读的到底是不是响应式数据。

## 参考文档

- Vue 3 官方文档，计算属性：https://cn.vuejs.org/guide/essentials/computed.html
- Vue 3 官方文档，响应式深入：https://cn.vuejs.org/guide/extras/reactivity-in-depth.html
- Vue 3 API 参考，computed：https://cn.vuejs.org/api/reactivity-core.html#computed
- Vue 3 源码，`computed.ts`：https://github.com/vuejs/core/blob/main/packages/reactivity/src/computed.ts
- Vue 3 源码，`effect.ts`：https://github.com/vuejs/core/blob/main/packages/reactivity/src/effect.ts
- Vue 3 源码，`dep.ts`：https://github.com/vuejs/core/blob/main/packages/reactivity/src/dep.ts

## 总结

`computed` 的本质是一个带缓存位的 ref。`_value` 存结果，`_dirty` 标记缓存是否可信，`effect` 负责追踪 getter 里的响应式依赖，`dep` 负责收集读取者。

依赖变化时它不立即重算，只把 `_dirty` 置回 true 并通知下游；真正的求值发生在下一次读取。这个惰性设计让未被使用的派生值零成本，也让同一次更新里的多次变化合并成一次计算。

用对它的前提是守住两条线：getter 必须是纯函数，只读不写；需要执行副作用时换 `watch`。越过这两条线，缓存就从优化变成了 bug 的来源。
