# 深入前端: 性能优化-Vue组件的重渲染归因与响应式粒度控制

> 实践中有一段很短的代码：`blocks.value = blocks.value.map(...)`。它看起来无害，却是一个典型的过度渲染源头。这篇从这个写法切入，讲清 Vue 的更新粒度到底由什么决定、`shallowRef` 与 `markRaw` 各自省掉了哪部分开销、以及怎么用 DevTools 把「谁在重渲染」定位出来。

## 纲要

- 问题背景：一次改一个块，整页重渲染
- 更新链路的四个环节
  - 依赖收集到组件级 effect
  - 渲染函数的执行边界
- 响应式粒度控制
  - `shallowRef` / `shallowReactive` 的适用面
  - `markRaw` 与不可变对象
  - `computed` 的缓存边界
- 模板层优化
  - `v-memo` 与 `v-once` 的差异
  - `key` 与组件复用
- 长列表与异步组件
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：一次改一个块，整页重渲染

一次真实改动里的块编辑器有两个函数：

```typescript
function selectBlock(id: string) {
  currentBlockId.value = id;
}

function updateBlock(id: string, newBlock: BlockInfo) {
  blocks.value = blocks.value.map((block) => {
    if (block.id === id) {
      return newBlock;
    }
    return block;
  });
}
```

`updateBlock` 的写法是「整数组替换」：`map` 生成一个新数组，赋给 `blocks.value`。所有没被修改的块对象引用没变，但数组本身变了。

Vue 的响应式是**引用级**的。`blocks` 是一个 `ref`，`blocks.value` 被整体替换，这个 ref 的依赖被触发，持有 `blocks` 的组件必然重新执行渲染函数。渲染函数里如果有 `v-for`，就要对新旧数组做一次 diff。

单个块编辑引发整个块列表的 diff，块数量上百时，一次输入就可能卡住。这不是 Vue 的问题，是数据更新方式与渲染粒度不匹配。

```mermaid
flowchart LR
    A[updateBlock 整体替换数组] --> B[blocks ref 触发]
    B --> C[父组件渲染函数重新执行]
    C --> D[v-for 生成新 vnode 树]
    D --> E[整列表 diff]
    E --> F[仅一个块真正变化]
```

## 更新链路的四个环节

### 依赖收集到组件级 effect

Vue 3 的依赖收集粒度是「effect 到属性」。每个组件实例对应一个 `ReactiveEffect`，渲染函数执行时读取了哪些响应式属性，就把这个 effect 收集进那些属性的 `dep` 里。

下面这段取自 Vue 3.4.x 的 `reactivity` 类型定义（`computed` 是可选字段，普通属性依赖不传它）：

```typescript
export type Dep = Map<ReactiveEffect, number> & {
  cleanup: () => void;
  computed?: ComputedRefImpl<any>;
};

export const createDep = (
  cleanup: () => void,
  computed?: ComputedRefImpl<any>,
) => {
  const dep = new Map() as Dep;
  dep.cleanup = cleanup;
  dep.computed = computed;
  return dep;
};
```

`Dep` 是一个 `Map`，key 是 effect，value 是该 effect 的 `_trackId`。每个 effect 在 track 时分配一个自增的 trackId，`trackEffects` 里用 `dep.get(effect) !== effect._trackId` 判断这条订阅是不是上一轮留下的残留，`cleanup` 时也靠这个 trackId 判断订阅是否仍然有效。之所以用 `Map` 而不是 `Set`，就是为了顺带存下这个判定用的 trackId——删除动作本身仍然按 effect 这个 key 做，不存在「按位置删除」。

需要说明版本：Vue 3.5 起 reactivity 模块被重构，`Dep` 从 `Map` 类型改成 class，内部用 `Link` 双向链表维护订阅；但机制结论不变——触发单元依旧是组件对应的 effect。

关键点：**触发粒度是 effect，不是 DOM 节点**。一个属性变了，依赖它的组件整体重渲染，哪怕模板里只有一行用到这个属性。

### 渲染函数的执行边界

渲染函数的边界就是组件边界。组件内部的 DOM 更新精度由 vnode diff 保证，但「有没有必要重新执行渲染函数」由依赖决定。

所以优化的第一层不是「让 diff 更快」，而是「让不该执行的渲染函数不执行」。三条路：

- 缩小响应式数据的粒度（`shallowRef`、拆分 ref）。
- 用 `computed` 把派生计算挡在渲染函数之外。
- 用 `v-memo` 在模板层做条件跳过。

## 响应式粒度控制

### `shallowRef` / `shallowReactive` 的适用面

`ref` 会深度代理对象的所有嵌套属性，`shallowRef` 只代理 `.value` 这一层，内部对象原样存着，不递归。

```typescript
import { shallowRef, triggerRef } from 'vue';

const blocks = shallowRef<BlockInfo[]>([...]);

// 修改内部对象：不会触发更新
blocks.value[0].title = 'new title';

// 必须显式触发
triggerRef(blocks);
```

适用面很明确：**整体替换为主、局部修改为辅**的数据。块编辑器、表格数据、图表配置这类场景，每次变更通常是整体替换，用 `shallowRef` 可以省掉深度代理的初始化开销，也避免「改内部字段触发整表更新」。

代价是局部修改不再自动响应，需要 `triggerRef` 手动触发。用错了会表现为「数据变了页面不变」，比过度渲染更难排查。

### `markRaw` 与不可变对象

`markRaw` 给对象打一个标记，让 `reactive`/`ref` 跳过它，永远不代理。

```typescript
import { markRaw } from 'vue';
import { EditorView } from '@codemirror/view';

const view = markRaw(new EditorView({ /* ... */ }));
```

典型场景是第三方类实例：CodeMirror 的 `EditorView`、ECharts 实例、地图 SDK 实例。这些对象内部有大量循环引用和私有字段，深度代理会带来两个后果：初始化极慢，以及代理破坏了类的内部方法（`this` 指向代理而非原对象）。

`markRaw` 之后这些实例变成普通对象，Vue 不再追踪它们。要更新视图，调实例自己的 API，而不是改它的属性。

### `computed` 的缓存边界

`computed` 的缓存条件是「依赖未变」：依赖没变时直接取缓存值，不再执行 getter；依赖一变就把 `dirty` 置为 `true`，下次读取重算。它缓存的是计算过程，不是结果对象的引用。

```typescript
const visibleBlocks = computed(() =>
  blocks.value.filter((b) => !b.hidden)
);
```

`filter` 每次调用都返回一个新数组。所以对渲染函数来说，`visibleBlocks` 并不是「过滤结果不变就不会变」的稳定依赖：只要 `blocks.value` 被整体替换，`computed` 就会重算，`.value` 拿到的是一个新数组引用，读过它的渲染 effect 照样重跑——哪怕过滤出来的可见项集合一模一样，按引用比较也判为不等。

一句话：`computed` 只挡「依赖没变时的重复计算」，不挡「依赖变了之后的重渲染」。要挡住这类更新，得让派生值保持稳定引用：

- 原地维护同一个数组（`push`/`splice` 修改后 `triggerRef`），而不是每次 `filter` 新建一个。
- 把派生结果放进 `shallowRef`，自己决定什么时候赋值、什么时候触发。
- 把这一项的渲染下沉到子组件，让父组件的重跑不连带子组件的 diff。

另外两个边界：

- 在 `computed` 里做副作用（发请求、改其他 ref），会破坏依赖追踪，可能造成循环更新。
- 别把 `computed` 当性能开关：它省的是计算，不是渲染。要判断渲染有没有被挡住，看的是依赖它的 effect 有没有重跑。

## 模板层优化

### `v-memo` 与 `v-once` 的差异

`v-once` 是「只渲染一次，之后永不更新」，适合纯静态内容。`v-memo` 是「依赖数组不变时跳过更新」，粒度更细。

```html
<div v-for="item in list" :key="item.id" v-memo="[item.id === selectedId]">
  <ExpensiveRow :item="item" />
</div>
```

`v-memo` 的数组里放的是「影响这个子树渲染的条件」。上面这行表示：只有当「这一项是否被选中」变化时才重新渲染，其他属性变化不触发。这在长列表里效果显著，因为它把「每项都要 diff」变成「只有选中态变化的项才 diff」。

坑位：`v-memo` 的依赖数组必须完整。漏了依赖会出现「数据变了视图不更新」，而且 Vue 不会警告。用之前先确认这个子树的渲染条件能被少数几个值完全表达。

### `key` 与组件复用

`key` 决定组件是否复用。同一位置、同一 `key`、同一组件类型，Vue 会复用实例并只更新 props；`key` 变了，实例销毁重建。

两个方向的误用：

- **该重建却复用了**。表单页在 `/form/1` 与 `/form/2` 之间切换，如果不给路由组件加 `:key="route.fullPath"`，组件复用导致「上一次的表单数据残留」。
- **该复用却重建了**。列表里用 `Math.random()` 当 key，每次渲染全部重建，性能与状态双崩。

## 长列表与异步组件

长列表的优化顺序是：先用 `v-memo` 减少 diff，再考虑虚拟滚动。虚拟滚动改变的是「渲染多少个节点」，属于结构性优化，代价是要自己管理滚动容器的高度与可视区计算，接入成本明显高于 `v-memo`。

异步组件用于把非首屏的重组件切成独立 chunk：

```typescript
import { defineAsyncComponent } from 'vue';

const HeavyChart = defineAsyncComponent({
  loader: () => import('./HeavyChart.vue'),
  delay: 200,
  timeout: 3000,
});
```

`delay` 是「加载超过这个时间才显示 loading」，避免快速加载时 loading 一闪而过。`timeout` 是超时上限，配合 `errorComponent` 做兜底。

## API 速览

| API | 作用 | 关键细节 |
|---|---|---|
| `shallowRef` | 只代理 `.value` 一层 | 内部修改需 `triggerRef` |
| `shallowReactive` | 只代理对象第一层属性 | 嵌套对象不响应 |
| `triggerRef` | 手动触发 shallowRef 更新 | 修改内部字段后必须调用 |
| `markRaw` | 标记对象永不代理 | 用于类实例，返回原对象 |
| `computed` | 派生状态并缓存 | 缓存的是依赖未变时的计算，结果引用每次重算都会变 |
| `v-memo` | 依赖数组不变则跳过更新 | 依赖必须完整，漏写无警告 |
| `v-once` | 只渲染一次 | 适合纯静态内容 |
| `defineAsyncComponent` | 异步组件 | `delay` 控制 loading 出现时机 |
| `toRaw` | 取回原始对象 | 传给第三方库时避免代理干扰 |

## Demo 简单示例

一个能直接对比两种写法的块编辑器片段：

```vue
<script setup lang="ts">
import { ref, shallowRef, computed, defineComponent, h } from 'vue';

interface BlockInfo {
  id: string;
  title: string;
  hidden: boolean;
}

// 最小行组件：只渲染标题，方便在里面打 console.log 数渲染次数
const ExpensiveRow = defineComponent({
  name: 'ExpensiveRow',
  props: {
    item: { type: Object as () => BlockInfo, required: true },
  },
  setup(props) {
    return () => h('span', props.item.title);
  },
});

// 写法 A：普通 ref，深度代理（对照用：blocksDeep.value[0].title = ... 会连带整表重渲染）
const blocksDeep = ref<BlockInfo[]>([]);
const deepCount = computed(() => blocksDeep.value.length);

// 写法 B：shallowRef，整体替换 + 手动触发
const blocks = shallowRef<BlockInfo[]>([]);
const selectedId = ref<string | null>(null);

const visibleBlocks = computed(() => blocks.value.filter((b) => !b.hidden));

function updateBlock(id: string, next: BlockInfo) {
  // 整体替换数组：shallowRef 下会正常触发，因为 .value 换了
  blocks.value = blocks.value.map((b) => (b.id === id ? next : b));
}
</script>

<template>
  <p>深度代理版本当前条数：{{ deepCount }}</p>
  <div
    v-for="item in visibleBlocks"
    :key="item.id"
    v-memo="[item.id === selectedId, item.hidden]"
    @click="selectedId = item.id"
  >
    <ExpensiveRow :item="item" />
  </div>
</template>
```

三个优化点叠在一起：`shallowRef` 省掉深度代理、`computed` 把过滤计算挡在渲染函数之外（依赖没变就不重算）、`v-memo` 让未选中且隐藏态未变的行跳过 diff。写法 A 保留在同一个片段里只作对照，把 `blocksDeep` 换成模板里的那份数据就能看到「改一个内部字段、整表重渲染」的差别。

## 项目难点与解决方案

**难点：改了数组里某个对象的字段，页面不更新。**

这是 `shallowRef` / `shallowReactive` 的典型副作用。诊断方法：打印 `isReactive(obj)` 或直接看 `.value` 的引用是否变化。修法是要么整体替换，要么 `triggerRef`。

**难点：`v-memo` 加了之后出现数据不同步。**

依赖数组漏项。`v-memo` 完全信任你给的依赖，不做兜底检查。修法是把子树的渲染条件逐条列出来，宁可多写一个依赖。

**难点：第三方实例放进响应式对象后行为异常。**

ECharts、CodeMirror、地图 SDK 这类实例被代理后，内部 `this` 指向代理对象，私有字段读写都可能出问题。用 `markRaw` 包一层，或者用 `toRaw` 取回原对象再操作。

**难点：异步组件导致布局跳动。**

`defineAsyncComponent` 的 `delay` 内不显示 loading，组件占位为空，加载完成后高度突变。解决方式是给异步组件的外层容器设固定高度或骨架屏。

## 面试考点精讲

### 题目1：Vue 3 的更新粒度是什么级别

**【标准答案】**

> 依赖收集的粒度是「响应式属性到 effect」，触发后重新执行的是组件渲染函数，不是单个 DOM 节点，精度在 diff 而不在触发。

① **收集单位**：每个组件实例对应一个 `ReactiveEffect`，渲染函数执行时读过哪些响应式属性，这个 effect 就被收进那些属性的 `dep` 里，一个组件一份 effect。

② **dep 结构**：`Dep` 被定义成 `Map<ReactiveEffect, number>`，key 是 effect、value 是该 effect 的 `_trackId`，由 `createDep(cleanup, computed)` 创建，比 `Set` 多出的两个槽位分别存清理回调和 computed 标记。Map 里的 trackId 用于判断这条订阅是否仍是该 effect 本轮的依赖（重建依赖列表时把上轮残留清掉），删除按 effect 这个 key 做，触发顺序则由 `effect.deps` 数组保证。

③ **触发范围**：`updateBlock` 里 `blocks.value = blocks.value.map(...)` 只换了 ref 的 `.value` 引用，所有读过 `blocks` 的组件都会重跑渲染函数，哪怕模板里只有一行用到它，`v-for` 还要再对新旧数组做一次全量 diff。

④ **取舍**：要做到节点级触发就得放弃「组件是天然缓存单元」这件事，Vue 选的是「渲染函数按组件重跑、DOM 更新靠 patch 收精度」，所以优化的第一层是让不该跑的渲染函数不跑，而不是把 diff 写得更快。

**【机制串联】**

改一个字段 → 属性 setter 触发自己的 dep → dep 里所有 effect 进调度队列 → 组件渲染函数重跑生成新 vnode 树 → patch 按 `key` 与类型做 diff → 只有真变了的节点落到 DOM。

**【场景延伸】**

- 一次输入让上百个块整列表重跑时，先测哪一段。答：在 `ExpensiveRow` 里打日志数执行次数，次数约等于块数说明该收数据粒度，次数是一说明瓶颈在 diff 或行组件内部。
- 同一个属性被父子两个组件同时读取时谁重渲染。答：两个 effect 都进了这个 dep，父组件重跑会连带子组件走一遍 patch，不能按「谁改的谁重渲染」推。

**【追问】**

- 为什么 `Dep` 用 `Map` 而不是 `Set`？答：要顺带存 effect 的 `_trackId`，依赖列表重建时靠它判断这条订阅是不是上一轮的残留；删除仍然按 effect 这个 key，触发顺序由 `effect.deps` 数组管，不靠 dep。
- React 的更新粒度差在哪？答：React 以组件为更新单元、默认自顶向下重跑，Vue 靠响应式精确到属性对应的 effect，边界相同但触发源不同。

**【易错】** 把「更新粒度」答成 DOM 节点级。触发在组件、精度在 diff，这两件事必须分开说。

### 题目2：`shallowRef` 和 `ref` 该怎么选

**【标准答案】**

> 判据只有一条：更新方式是整体替换就用 `shallowRef`，需要深层字段增量修改就用 `ref`，选错的代价是页面静默不更新。

① **代理深度**：`ref` 递归代理嵌套对象和数组，`shallowRef` 只代理 `.value` 这一层，里面装的数组、对象原样存着，一个子属性都不代理。

② **触发条件**：`shallowRef` 下 `blocks.value[0].title = 'new title'` 不触发任何更新，必须整体赋新数组或显式调 `triggerRef(blocks)`；`ref` 下同一句会自动触发。

③ **收益面**：省掉整棵数据树的深度代理初始化，块编辑器、表格数据、图表配置这类每次变更都整体替换的场景收益最直接，也避免了改内部字段引发的整表重渲染。

④ **取舍**：`shallowRef` 用错的表现是「数据变了页面不变」，无警告、无报错，排查成本明显高于省下的初始化开销，所以它不是默认选项，只有确认更新方式就是整体替换时才换。

**【机制串联】**

`shallowRef` 建 ref → 只在 `.value` 上建 dep → 整体赋值走 setter 触发该 dep → 深层字段写入不经过任何代理 → 页面不动 → 手动 `triggerRef` 才把 effect 推进调度队列。

**【场景延伸】**

- 既要整体替换又要偶尔改一个字段。答：改字段那句后面补 `triggerRef`，或者把那个块换成新对象再整体替换，别在同一份数据上混用两种更新方式。
- 数据只读、渲染一次就不再变。答：`shallowRef` 加 `v-once` 更彻底，连后续 diff 都省掉。

**【追问】**

- `shallowReactive` 和 `shallowRef` 差在哪？答：前者只代理对象第一层属性、嵌套对象不响应；后者只管 `.value` 这一个引用，里面装什么都不管。
- 怎么快速确认掉进了这个坑？答：`isReactive(blocks.value[0])`，`ref` 下为 `true`，`shallowRef` 下为 `false`，比盯着页面变化靠谱。

**【易错】** 只说「`shallowRef` 性能好」不说代价。面试官要听的是它什么时候不能用。

### 题目3：`v-memo` 和 `v-once` 有什么本质区别

**【标准答案】**

> `v-once` 是首次渲染后彻底退出更新流程，`v-memo` 是每次更新都按依赖数组浅比较决定跳不跳，一个一次性、一个条件性。

① **语义差异**：`v-once` 渲染完就不再参与 patch，只适合纯静态内容；`v-memo` 的数组里放「影响这个子树渲染的条件」，条件没变就复用上次的 vnode。

② **典型写法**：`v-for` 里 `:key="item.id"` 配 `v-memo="[item.id === selectedId, item.hidden]"`，把「每项都要 diff」改成「只有选中态或隐藏态变了的项才 diff」，长列表收益最明显。

③ **失效风险**：`v-memo` 完全信任依赖数组，漏写不打警告，表现是数据变了视图不动，比不做优化更难查，用之前得确认这个子树的渲染条件能被少数几个值表达完。

④ **取舍**：`v-memo` 的代价是每个用它的子树都要人工维护一份完整的依赖清单，条件说不清就别上，改用虚拟滚动从「渲染多少个节点」这一层解决，那是结构性优化，接入成本更高但边界清晰。

**【机制串联】**

模板编译 → `v-memo` 转成带缓存数组的 `_withMemo` 调用 → 运行时把新数组与上次缓存做浅比较 → 相等直接返回缓存 vnode、整棵子树跳过 → 不等才重新渲染并存回缓存。

**【场景延伸】**

- 列表项里有输入框、光标正在编辑。答：跳过 diff 会让输入状态与数据脱节，这种行不要加 `v-memo`，把行拆成独立子组件靠 props 收敛更新范围。
- 依赖里放了对象或函数。答：浅比较按引用判等，每次渲染都是新引用就永远不相等，等于白加，依赖只放原始值和稳定引用。

**【追问】**

- `v-memo` 和 `computed` 一起用会冲突吗？答：不冲突，`computed` 挡的是渲染函数之外的派生计算，`v-memo` 挡的是模板子树的 patch，一个在数据层一个在 vnode 层。
- `v-once` 用错会怎样？答：把带交互的块标成 `v-once`，之后所有数据变化都不反映，页面像被冻结，而且不报任何错。

**【易错】** 把 `v-memo` 说成「缓存组件」。它缓存的是 vnode 子树的比较结果，组件实例复用靠的是 `key`。

### 题目4：第三方实例为什么必须 `markRaw`

**【标准答案】**

> 因为 `Proxy` 会把方法执行时的 `this` 变成代理对象，类实例的私有字段和内部身份判定会失效，`markRaw` 让它彻底绕过代理。

① **症状**：ECharts 实例、CodeMirror 的 `EditorView`、地图 SDK 实例放进 `ref` 或 `reactive` 之后，方法里的 `this` 指向代理，私有字段读写出错，或者行为悄悄错乱，报错栈还指不到调用处。

② **机制**：`markRaw` 在对象上打一个「永不代理」的标记，`reactive` / `ref` 创建代理前先查这个标记，命中就原样返回原对象，之后所有读写都直接落在实例上。

③ **代价**：标记之后该对象完全脱离响应式，视图不会因它的内部变化自动更新，必须调实例自己的 API，比如 ECharts 的 `setOption`、CodeMirror 的 `dispatch`。

④ **取舍**：已经代理过的对象用 `toRaw` 只能取回原对象再操作，代理关系还在、标记补不回去；正确顺序是创建时就用 `markRaw(new EditorView({ ... }))` 包住，而不是事后再想办法脱掉。

**【机制串联】**

`markRaw(instance)` → 对象写入跳过标记 → `reactive` / `ref` 建代理前查标记 → 命中直接返回原对象 → 组件拿到真实例 → 更新走实例 API 而不是响应式触发。

**【场景延伸】**

- 实例要参与渲染、又要感知「换了一个实例」。答：把实例包进 `shallowRef`，换实例时整体赋值触发更新，实例内部依然不被代理。
- 实例只是当参数往下传。答：props 传递不建代理，但只要存进 `reactive` 的 state 就会被代理，在入口处 `markRaw` 最省事。

**【追问】**

- 深度代理为什么慢？答：初始化要遍历整棵对象树逐层建 `Proxy`，第三方实例内部循环引用多，遍历成本高，还会触发内部 getter 的副作用。
- 怎么判断一个对象已经被代理了？答：`isReactive(obj)` 为 `true` 就是代理对象，`toRaw` 取回原对象再比引用即可确认。

**【易错】** 答成「`markRaw` 是为了提升性能」。性能只是附带，核心是代理破坏了类的内部语义，功能本身就是坏的。

## 验证与边界

- 「谁在重渲染」可以用 Vue DevTools 的 Component 面板配合 `onRenderTriggered` 定位，后者能打印出是哪个依赖触发了渲染。
- `shallowRef` 的行为差异可以用 `isReactive(blocks.value[0])` 直接判断，`ref` 下为 `true`，`shallowRef` 下为 `false`。
- `v-memo` 的跳过效果不能只靠肉眼观察，正确做法是在子组件里打 `console.log` 计渲染次数。
- 文中引用的 `Dep` 源码片段对应 Vue 3.4.x；Vue 3.5 起 `Dep` 重构为 class + `Link` 链表，机制结论（触发在组件级 effect）不变，对照源码时先确认版本。
- 本节的数据更新写法来自前文的块编辑器示例，性能结论为通用原理推导，未附带基准测试数据。具体收益量与列表长度、行组件复杂度强相关，接入前应实测。

## 参考文档

**标准 API**

- Vue `shallowRef`：https://cn.vuejs.org/api/reactivity-advanced.html#shallowref
- Vue `markRaw`：https://cn.vuejs.org/api/reactivity-advanced.html#markraw
- Vue `v-memo`：https://cn.vuejs.org/api/built-in-directives.html#v-memo
- Vue `defineAsyncComponent`：https://cn.vuejs.org/api/general.html#defineasynccomponent
- Vue 渲染机制与优化：https://cn.vuejs.org/guide/best-practices/performance.html

**验证工具链**

- Vue DevTools：https://devtools.vuejs.org/
- Vue SFC Playground：https://play.vuejs.org/

## 总结

Vue 的性能优化有一条清晰的主线：先减少「不必要的渲染函数执行」，再减少「渲染函数内部的 diff 成本」，最后才是减少「DOM 操作」。

`shallowRef`、`computed`、`v-memo` 分别作用在这三层。反过来，如果一上来就用虚拟滚动解决「渲染函数执行次数过多」的问题，属于用结构性改造掩盖数据设计问题，维护成本会持续上升。
