# 深入前端: Vue3-defineProps 与 defineEmits 的宏展开

> `defineProps` 与 `defineEmits` 不是运行时函数，是编译器认识的语法标记。写在 `<script setup>` 里的类型声明，会在构建期被翻译成组件选项对象上的 `props` 与 `emits`，同时把值注入到 setup 作用域。

## 纲要

- 为什么需要编译期宏
- `script setup` 的产物结构
- `defineProps` 的三种写法与展开结果
- 类型声明如何变成运行时校验
- `withDefaults` 与 props 解构
- `defineEmits` 的三种写法与展开结果
- emit 的运行时查找链
- 宏的使用边界与报错原因
- 其他宏：`defineModel`、`defineOptions`、`defineSlots`
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 为什么需要编译期宏

选项式 API 里，组件的 props 与 emits 写在导出对象的顶层：

```javascript
export default {
  props: { title: { type: String, required: true } },
  emits: ['change'],
  setup(props, { emit }) {
    // ...
  },
}
```

`<script setup>` 把这层对象去掉了，写的是「一段直接执行的 setup 代码」。但组件总得向外部声明自己接收什么、抛出什么，否则父组件传参没有校验，`$attrs` 也无法正确分流。

于是有了宏：写法像函数调用，实际是给编译器的指令。这些宏的内容会在编译时处理，编译器会注入一些代码到运行时环境里，所以不需要手动 import。

```typescript
<script setup lang="ts">
const props = defineProps<{ title: string }>()
const emit = defineEmits<{ (e: 'change', id: number): void }>()
</script>
```

这段代码里没有一行 `import { defineProps } from 'vue'`。如果真去 import，运行时也拿不到可用的实现，因为它的语义完全由 `compiler-sfc` 在构建期兑现。

## script setup 的产物结构

一份带宏的 `<script setup>` 会被 `compileScript` 改写成「一个普通组件对象加一个 setup 函数」。以非 inline 模式为例，产物骨架大致是：

```javascript
export default {
  __name: 'Example',
  props: {
    title: { type: String, required: true },
  },
  emits: ['change'],
  setup(__props, { expose: __expose, emit: __emit }) {
    __expose()
    const props = __props
    const emit = __emit

    // 原来 script setup 里的代码

    const __returned__ = { props, emit }
    Object.defineProperty(__returned__, '__isScriptSetup', { enumerable: false, value: true })
    return __returned__
  },
}
```

渲染函数由模板编译单独产出；若编译器采用 inline 模式，setup 才会直接返回 `(_ctx, _cache) => {...}` 这样的渲染函数，而此时没有 `__isScriptSetup` 标记。

几个关键点：

| 产物元素 | 来源 | 作用 |
|---|---|---|
| `props` 选项 | `defineProps` 的参数 | 运行时类型校验与默认值 |
| `emits` 选项 | `defineEmits` 的参数 | 声明事件名，区分原生事件与组件事件 |
| `setup(__props, { emit })` | 固定的 setup 签名 | 注入 props 与 emit |
| `__expose()` | 无 `defineExpose` 时的默认调用 | 关闭实例的隐式暴露 |
| `__name` | 从文件名推断 | 供开发工具与按名字匹配组件的场景使用 |
| `__returned__` 上的 `__isScriptSetup` | setup 返回值上的不可枚举属性 | 标记这是 script setup 产物，不是组件选项 |

`setup` 的第二个参数是 setup context，包含 `attrs`、`slots`、`emit`、`expose`。宏的作用就是把「声明」搬到选项对象上，把「值」注入到 setup 的第一个参数与第二个参数里。

## defineProps 的三种写法与展开结果

**运行时声明**，传一个对象，字段是构造函数或配置：

```typescript
const props = defineProps({
  title: String,
  count: { type: Number, default: 0 },
  tags: { type: Array as PropType<string[]>, required: true },
})
```

展开后 `props` 选项就是这段对象本身，几乎原样保留。

**类型声明**，传一个类型参数：

```typescript
interface Props {
  title: string
  count?: number
  tags: string[]
}
const props = defineProps<Props>()
```

展开后 `props` 选项由编译器根据类型生成：

```javascript
props: {
  title: { type: String, required: true },
  count: { type: Number, required: false },
  tags: { type: Array, required: true },
},
```

**类型加默认值**，用 `withDefaults`：

```typescript
const props = withDefaults(defineProps<Props>(), {
  count: 0,
  tags: () => [],
})
```

展开后 `count` 带上 `default: 0`，`tags` 带上 `default: () => []`。对象与数组的默认值必须用工厂函数，否则所有实例共享同一个引用，这是 Vue 从 Vue 2 延续下来的规则。

三种写法的取舍很清楚：运行时声明能表达 `validator`、自定义构造函数这类类型系统表达不了的东西；类型声明更贴近 TS，但只能生成基础的 `type` 与 `required`。两者不能混用，同一个 `defineProps` 只能选一种。

## 类型声明如何变成运行时校验

这一步是 `compiler-sfc` 里最复杂的部分之一。类型在编译后会被擦除，所以编译器必须在构建期把类型信息翻译成运行时可用的对象。链路分三步。

第一步，解析类型节点。`resolveTypeElements` 把 `Props` 这个类型引用展开成属性列表，每个属性拿到 `key`、`required`（有没有 `?`）、`type`（类型节点）。如果类型来自外部文件，需要它能被静态解析，跨包的复杂条件类型会退化成 `null`。

第二步，推断运行时构造函数。`inferRuntimeType` 把 TS 类型映射成 JS 构造函数：

| TS 类型 | 运行时 type | 说明 |
|---|---|---|
| `string` | `String` | 直接映射 |
| `number` | `Number` | 直接映射 |
| `boolean` | `Boolean` | 直接映射 |
| `string[]` / `Array<string>` | `Array` | 元素类型不参与运行时校验 |
| `Function` | `Function` | 直接映射 |
| `Object` / 接口 | `Object` | 接口结构不展开校验 |
| 字面量联合 | `String` 或 `Number` | 取字面量基底类型 |
| `Date` | `Date` | 通过全局构造函数识别 |
| 无法推断 | `null` | 跳过运行时校验，只保留 required |

第三步，生成 props 对象。`genRuntimeProps` 按属性顺序拼接 `key: { type, required, default }`，输出到组件的 `props` 选项里。所以类型声明并不是「零运行时开销」，它省掉的是手写 props 对象的重复劳动，运行时校验照常执行。

```mermaid
flowchart LR
    A[defineProps 类型参数] --> B[resolveTypeElements]
    B --> C[属性列表 key required type]
    C --> D[inferRuntimeType]
    D --> E[String Number Boolean Array Object]
    E --> F[genRuntimeProps]
    F --> G[组件 props 选项]
    G --> H[运行时 validateProps]
```

## withDefaults 与 props 解构

`withDefaults` 只影响编译产物，不产生运行时函数。它把第二个参数里的默认值合并进对应属性的 `default` 字段，仅此而已。

props 解构是另一条路。在支持解构的版本里，这样写是合法的：

```typescript
const { title, count = 0 } = defineProps<Props>()
```

编译器不会真的生成一个解构语句，而是把后续对 `title`、`count` 的引用改写成对 `__props.title`、`__props.count` 的访问。默认值怎么处理取决于版本：Vue 3.5 会把解构默认值提升成 props 选项里的 `default`，`count = 0` 生成 `count: { type: Number, required: false, default: 0 }`，非字面量默认值（如 `Math.random()`）则包成工厂函数；Vue 3.4 保留 `const { title, count = 0 } = __props` 这样的解构语句，不做提升。两代编译器都不会生成三元表达式，解构出来的变量仍然跟随 props 更新，本质是编译阶段的改写。

这条路有一个副作用：被解构的 props 不能再整体传给子组件，也不能用 `props` 变量访问其余字段。需要整体传递时保留 `const props = defineProps()` 的写法，需要解构时接受「每个字段单独访问」的代价。

## defineEmits 的三种写法与展开结果

**数组写法**，只声明事件名：

```typescript
const emit = defineEmits(['change', 'update'])
```

展开成 `emits: ['change', 'update']`。运行时用这个数组判断「某个 `onChange` 监听是组件事件还是原生事件」，也在开发环境校验 `emit` 调用的事件名是否声明过。

**对象写法**，带校验函数：

```typescript
const emit = defineEmits({
  change: (id: number) => typeof id === 'number',
  update: null,
})
```

展开成 `emits: { change: fn, update: null }`，校验函数在开发环境执行，返回 false 会打印警告。

**类型写法**，用调用签名声明参数：

```typescript
const emit = defineEmits<{
  (e: 'change', id: number): void
  (e: 'update', value: string): void
}>()
```

展开成 `emits: ['change', 'update']`。类型只用于开发期的 TS 校验，运行时退化成数组，不再校验参数类型。这是类型写法与对象写法的实际差别：类型检查在编译期，运行时只校验事件名。

三种写法都会在 setup 里注入 `const emit = __emit`，把 setup context 上的 `emit` 赋给本地变量。所以模板里可以直接 `emit('change', 1)`。

## emit 的运行时查找链

`emit` 最终调用的是组件实例上的 `emit` 方法，链路是：

1. 从 `instance.vnode.props` 里找 `onChange`（事件名首字母大写并加 `on` 前缀，连字符形式 `change-value` 会转成 `onChangeValue`）。
2. 找到处理函数数组就逐个调用，参数原样透传。
3. 没找到就检查 `emitsOptions`：如果事件名在声明里，说明是组件事件，不再向上冒泡；如果不在，且 `attrs` 里有同名监听，按原生事件处理。
4. 开发环境下校验事件名是否声明，未声明会打印警告。

这个「声明与不声明」的区别很关键。声明了 `emits: ['change']`，`onChange` 就不会出现在 `$attrs` 里，不会被透传到根元素；不声明，`onChange` 会被当成普通 attr 落到根元素上，可能触发两次。

`v-model` 就是这条链的特例。`<Child v-model="val" />` 编译成 `modelValue` 加 `onUpdate:modelValue` 两个 prop，子组件 `emit('update:modelValue', v)` 时，`emit` 找到的正是 `onUpdate:modelValue`。所以 `defineEmits` 里声明 `update:modelValue` 是必须的，否则开发环境会警告。

## 宏的使用边界与报错原因

宏不是函数，编译器对它的位置有硬性要求：

| 限制 | 报错表现 | 原因 |
|---|---|---|
| 只能在 `<script setup>` 顶层 | `defineProps` is a compiler macro and no longer needs to be imported | 编译器只扫描顶层语句 |
| 不能放在 `if`、函数、循环里 | 宏调用未被处理，运行时警告 | 编译期无法确定是否声明 |
| 不能引用本地变量 | `defineProps() in script setup cannot reference locally declared variables` | 编译时按静态文本解析，拿不到运行时值 |
| 参数必须是字面量或类型 | 类型解析失败，生成 `null` 校验 | 编译器没有类型求值能力 |

前两条是位置约束，第三条是能力约束。想在 props 里用本地常量，只能把它写成字面量，或者改用运行时声明并把常量直接写进对象。

## 其他宏：defineModel、defineOptions、defineSlots

编译器支持的官方宏不止两个，还有 `defineModel`、`defineOptions`、`defineSlots`、`defineExpose` 等；社区宏生态（如 vue-macros）另有 `defineRender`，它不属于 Vue 自带的编译期宏。官方宏的分工如下：

| 宏 | 展开结果 | 解决的问题 |
|---|---|---|
| `defineModel()` | `modelValue` prop 加 `update:modelValue` 监听，值为一个可写 ref | 省掉手写 `props.modelValue` 与 `emit` |
| `defineOptions()` | 合并进组件选项对象 | 声明 `name`、`inheritAttrs` 等选项 |
| `defineSlots()` | 生成 `slots` 类型，运行时无产物 | 给插槽提供类型提示 |
| `defineExpose()` | 生成 `expose()` 调用 | 控制父组件通过 ref 能拿到什么 |

`defineModel` 是最实用的一个。它内部用一个 `useModel` 把 prop 与 emit 包成可写 ref，读写都走同一个入口，`v-model` 的双向绑定在子组件里就变成对一个 ref 的普通操作。

## API 速览

| API | 形态 | 编译产物 |
|---|---|---|
| `defineProps` | 对象或类型参数 | 组件 `props` 选项，值注入 setup 首参 |
| `withDefaults` | `(defineProps(), defaults)` | 合并 `default` 字段 |
| `defineEmits` | 数组、对象或类型 | 组件 `emits` 选项，注入 `__emit` |
| `defineModel` | `(name?, options?)` | `modelValue` prop 加 `update` 监听，返回可写 ref |
| `defineOptions` | 对象 | 合并进组件选项 |
| `defineSlots` | 类型参数 | 仅类型，无运行时产物 |
| `defineExpose` | 对象 | 生成 `expose()` 调用 |

## Demo 简单示例

一份完整的子组件与它的编译产物对照：

```vue
<!-- components/UserCard.vue -->
<script setup lang="ts">
interface Props {
  name: string
  age?: number
  tags?: string[]
  onLog?: (msg: string) => void
}

const props = withDefaults(defineProps<Props>(), {
  age: 18,
  tags: () => [],
})

const emit = defineEmits<{
  (e: 'select', id: number): void
  (e: 'rename', name: string): void
}>()

function handleClick() {
  emit('select', props.age)
}
</script>

<template>
  <div class="card" @click="handleClick">
    <strong>{{ name }}</strong>
    <span v-for="tag in tags" :key="tag">{{ tag }}</span>
  </div>
</template>
```

编译后（非 inline 模式，省略模板渲染函数的细节）：

```javascript
export default {
  __name: 'UserCard',
  props: {
    name: { type: String, required: true },
    age: { type: Number, required: false, default: 18 },
    tags: { type: Array, required: false, default: () => [] },
    onLog: { type: Function, required: false },
  },
  emits: ['select', 'rename'],
  setup(__props, { expose: __expose, emit: __emit }) {
    __expose()
    const props = __props
    const emit = __emit

    function handleClick() {
      emit('select', props.age)
    }

    const __returned__ = { props, emit, handleClick }
    Object.defineProperty(__returned__, '__isScriptSetup', { enumerable: false, value: true })
    return __returned__
  },
}
```

可以对照看到：`interface` 被完全擦除，换成了 `type` 与 `required`；`withDefaults` 的两个默认值进了 `default` 字段；`onLog` 这种「以 on 开头的函数类型」也被识别成 prop，说明编译器只按类型推断，不区分业务语义。

再写一个父子联动的例子，验证 emit 与 `v-model` 的关系：

```vue
<!-- 父组件 -->
<script setup lang="ts">
import { ref } from 'vue'
import UserCard from './components/UserCard.vue'

const picked = ref(0)
function onSelect(id: number) {
  picked.value = id
}
</script>

<template>
  <UserCard name="张三" :age="20" @select="onSelect" />
  <p>选中：{{ picked }}</p>
</template>
```

`@select` 在父组件编译成 `onSelect` 这个 prop，子组件 `emit('select', id)` 时按 `on` 加首字母大写的规则找到它。如果子组件没有声明 `emits: ['select']`，这个 `onSelect` 会落进 `$attrs` 并被透传到根元素，成为一次无效的原生监听。

## 项目难点与解决方案

### 难点一：类型声明写成外部导入的类型，编译后校验丢失

**现状**：`defineProps<import('./types').CardProps>()` 或从组件库导入类型，构建不报错，但运行时没有任何 props 校验，必填项缺失也不警告。

**原因**：`resolveTypeElements` 只能静态解析当前文件里能看到的类型结构。跨文件、跨包的类型如果无法被解析成属性列表，`inferRuntimeType` 拿不到信息，`genRuntimeProps` 生成 `null` 或空对象，运行时就没有校验。

**解法**：把需要运行时校验的 props 类型定义在使用它的文件内，或者确认构建链支持类型解析（Vue 3.3 之后对导入类型的支持有改进）。对关键的必填项与默认值，宁可用运行时声明写死，也不要依赖一个解析不出来的类型。

### 难点二：emits 未声明导致事件被透传两次

**现状**：子组件 `emit('change')`，父组件同时收到两次回调，或者回调里 `event` 参数变成了 DOM 事件。

**原因**：`emits` 没有声明 `change`，`onChange` 被当作普通 attr 落到根元素上。子组件 `emit` 时找 `instance.vnode.props.onChange` 仍然能找到并调用一次，同时根元素上的原生 `change` 事件也会触发同一个函数，参数是 Event 对象。

**解法**：所有对外事件都在 `defineEmits` 里声明，包括 `update:modelValue`。如果确实要让监听落到根元素，用 `inheritAttrs: false` 配合显式 `v-bind="$attrs"` 控制挂载位置，不要靠「不声明」来实现透传。

### 难点三：props 解构后默认值失效或传递断链

**现状**：改成 `const { count = 0 } = defineProps<Props>()` 之后，父组件不传 `count` 时界面显示 `undefined`，或者把 `props` 整体传给子组件时报未定义。

**原因**：解构写法下编译器不再生成 `props` 变量，只把引用改写成 `__props.count`。默认值需要靠 `withDefaults` 或解构默认值语法，两种写法混用会互相覆盖；同时 `props` 这个标识符不存在，整体传递自然失败。

**解法**：需要默认值就用 `withDefaults`，需要整体传递就保留 `const props = defineProps()`。两者只能选一个方向，不要在同一组件里既解构又引用 `props`。

## 面试考点精讲

### 题目1：defineProps 编译后变成了什么？为什么不需要 import

**【标准答案】**

> 它被编译成组件选项里的 `props` 字段，同时把值注入 setup 的第一个参数，所以运行时不需要任何函数实现，也就不需要 import。

① **它是编译期指令不是函数**：`compiler-sfc` 的 `compileScript` 扫描 `<script setup>` 顶层，识别 `defineProps` 调用，读取参数或类型，生成组件的 `props` 选项，并删掉这次调用。

② **值从 setup 参数来**：编译后 setup 签名变成 `setup(__props, { expose, emit })`，原来的 `const props = defineProps()` 变成 `const props = __props`，`__props` 就是运行时传进来的 props 对象。

③ **类型声明在构建期翻译**：`resolveTypeElements` 展开接口属性，`inferRuntimeType` 把 TS 类型映射成 `String`、`Number`、`Array` 等构造函数，`genRuntimeProps` 拼成 `{ key: { type, required } }`，运行时据此校验。

④ **不 import 是设计约束**：从 `vue` 导入 `defineProps` 虽然语法上能通过，但语义上是错的，因为它没有可用的运行时实现。编译器只认标识符本身，import 反而会让读者误以为它是普通函数。

**【机制串联】**

`<script setup>` 源码 → `compileScript` 扫描顶层宏 → 解析参数或类型 → `resolveTypeElements` 与 `inferRuntimeType` → `genRuntimeProps` 生成 `props` 选项 → 注入 `setup(__props, ctx)` → 删除原宏调用。

**【场景延伸】**

- 想在 props 上做自定义校验。答：用运行时声明加 `validator`，类型声明只能生成 `type` 与 `required`，表达不了校验函数。
- 组件库需要同时支持 JS 与 TS 使用者。答：用运行时声明写全 `type`、`required`、`default`、`validator`，TS 使用者通过 `PropType` 拿到类型。

**【追问】**

- `withDefaults` 是运行时函数吗。答：不是，它只影响编译产物，把第二个参数的默认值合并进对应 prop 的 `default` 字段。
- 类型声明里的 `interface` 会被打进产物吗。答：不会，类型在编译后被擦除，产物里只有 `type` 与 `required` 这些运行时可用的信息。

**【易错】** 认为 `defineProps` 有运行时实现、只是被编译器优化掉了。它根本没有可调用的实现，脱离编译器的环境（比如直接写 render 函数）只能用 `props` 选项。

### 题目2：类型声明的 props 和运行时声明的 props 有什么区别？该怎么选

**【标准答案】**

> 类型声明靠编译器把 TS 类型翻译成运行时校验，代码简洁但表达力有限；运行时声明手写配置，能表达校验函数与复杂默认值。

① **表达力不同**：运行时声明可以写 `validator`、`default` 工厂、`type: [String, Number]` 联合构造；类型声明只能推导出单一的 `type` 与 `required`，联合类型会退化成基类型，接口会退化成 `Object`。

② **解析成本不同**：类型声明需要 `resolveTypeElements` 静态解析类型结构，跨文件导入、条件类型、映射类型都可能解析失败，失败时运行时校验静默消失；运行时声明是字面量，没有解析风险。

③ **维护方式不同**：类型声明与 TS 类型同源，改类型即改校验，不会漂移；运行时声明是两份信息（TS 类型与 props 对象），容易改了一处忘了另一处。

④ **选择标准是「校验强度」**：内部组件、类型简单、追求写法简洁，用类型声明；对外发布的组件库、需要严格校验入参、需要自定义 validator，用运行时声明。两者不能混用，一个 `defineProps` 只能选一种。

**【机制串联】**

类型声明：源码类型 → `resolveTypeElements` 展开属性 → `inferRuntimeType` 推断构造函数 → `genRuntimeProps` 生成对象。运行时声明：源码对象 → 原样保留 → 合并 `withDefaults` 的默认值。

**【场景延伸】**

- 一个 props 既可能是字符串也可能是数字。答：运行时声明写 `type: [String, Number]`，类型声明只能写联合类型并被推断成其中一种，校验不精确。
- 组件库需要给出准确的类型提示又要严格校验。答：用运行时声明加 `PropType<T>` 标注，兼顾两者；只靠类型声明会在复杂类型上丢校验。

**【追问】**

- 为什么接口类型会被推断成 `Object`。答：运行时没有接口的概念，`inferRuntimeType` 只能识别内置构造函数，遇到对象结构就落到 `Object`，不校验内部字段。
- 类型声明里的函数类型 prop 会被识别吗。答：会，推断成 `Function`；以 `on` 开头的还会被当作事件监听处理，命名时要注意。

**【易错】** 认为类型声明「没有运行时开销所以更快」。它省的是手写代码，运行时 `validateProps` 照样执行，只是校验粒度更粗。

### 题目3：defineEmits 声明的 emit 是怎么找到父组件监听函数的？和 v-model 什么关系

**【标准答案】**

> emit 按「on 加事件名首字母大写」的规则从 vnode.props 里找监听函数，找到就调用；v-model 就是这条规则的一个固定用法。

① **编译产物是数组或对象**：`defineEmits(['change'])` 生成 `emits: ['change']`，类型写法也退化成名字数组；对象写法额外带校验函数。它们的作用是声明事件名，让运行时能区分组件事件与原生事件。

② **查找走 vnode.props**：`emit('change', 1)` 会去 `instance.vnode.props` 找 `onChange`，连字符事件名会转成驼峰，找到的函数数组逐个调用，参数原样透传。

③ **声明决定是否透传**：事件名在 `emits` 里，`onChange` 不会进入 `$attrs`，不会被透传到根元素；不在声明里，它会被当成普通 attr 落到根元素，可能触发两次。

④ **v-model 是固定组合**：`<Child v-model="val" />` 编译成 `modelValue` 与 `onUpdate:modelValue` 两个 prop，子组件 `emit('update:modelValue', v)` 正好命中第二个。所以 `defineEmits` 里必须声明 `update:modelValue`，`defineModel` 则把这两步封装成一个可写 ref。

**【机制串联】**

`defineEmits` → `emits` 选项 → `__emit` 注入 setup → `emit('change', 1)` → 在 `vnode.props` 找 `onChange` → 调用父函数 → 未声明则落入 `$attrs` 透传到根元素。

**【场景延伸】**

- 子组件要给根元素挂原生 `change` 监听又不想和组件事件冲突。答：组件事件换个名字（如 `value-change`），或者 `inheritAttrs: false` 后显式绑定 `$attrs` 到指定元素。
- 封装输入框组件支持 `v-model`。答：声明 `modelValue` prop 与 `update:modelValue` 事件，或者直接用 `defineModel()`，让编译器生成这一对。

**【追问】**

- 事件名用 kebab-case 还是 camelCase。答：模板里推荐 kebab-case，`emit` 调用时两种都会被规范化成 `onXxx` 形式查找；保持一致即可，不要混用。
- `emit` 的返回值是什么。答：没有返回值，它只负责派发；需要子组件知道父组件处理结果时，用回调 prop 或 `defineModel`。

**【易错】** 认为不声明 `emits` 也能正常工作所以不用声明。能跑通是因为监听恰好也能被找到，代价是重复触发与 `$attrs` 污染。

## 参考文档

- Vue 3 官方文档，`<script setup>` 与宏：https://cn.vuejs.org/api/sfc-script-setup.html
- Vue 3 官方文档，props：https://cn.vuejs.org/guide/components/props.html
- Vue 3 官方文档，组件事件：https://cn.vuejs.org/guide/components/events.html
- Vue 3 源码，`compileScript`：https://github.com/vuejs/core/blob/main/packages/compiler-sfc/src/compileScript.ts
- Vue 3 源码，`defineProps` 处理：https://github.com/vuejs/core/blob/main/packages/compiler-sfc/src/script/defineProps.ts
- Vue 3 源码，`defineEmits` 处理：https://github.com/vuejs/core/blob/main/packages/compiler-sfc/src/script/defineEmits.ts

## 总结

`defineProps` 与 `defineEmits` 是编译器认识的语法标记，不是运行时 API。它们把「声明」翻译成组件选项上的 `props` 与 `emits`，把「值」注入 setup 的参数，然后从源码里消失。

类型声明路线依赖 `resolveTypeElements`、`inferRuntimeType`、`genRuntimeProps` 三步把 TS 类型降级成运行时校验，表达力有限但写法简洁；运行时声明路线手写配置，能表达 validator 与复杂默认值。

emit 的查找规则是「on 加首字母大写」，声明决定它是否进入 `$attrs`；`v-model` 就是 `modelValue` 与 `onUpdate:modelValue` 的固定组合。把这三件事串起来，宏的行为就没有黑盒了。
