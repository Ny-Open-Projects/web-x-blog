# Vue3 运行时的响应式与渲染器协作

## 纲要

响应式与渲染器是 Vue 的两套系统，它们之间的接缝决定了组件更新的粒度。响应式负责知道「谁依赖了什么」，渲染器负责知道「怎么把变化写进 DOM」。两者通过一个渲染 effect 连接起来：组件挂载时建立这个 effect，读取数据时被依赖收集记录，数据变化时触发 effect 重跑，重跑的结果交给渲染器做 diff。

这篇按一次更新的完整路径来讲：当前订阅者怎么建立依赖、属性级依赖为什么能精确、调度器怎么把一百次写入合并成一次执行、computed 的惰性求值怎么省掉重复计算、watch 与直接 effect 的触发条件差别在哪里，最后落到 diff 入口怎么按 PatchFlags 选择路径。所有数字来自容器内 `@vue/reactivity` 3.5.47 的实跑，Node 版本 v20.20.2；`watchEffect` 与 `nextTick` 属于 runtime-core，不在 reactivity 包里，实验里用直接 effect 与微任务替代，正文明确标注。

本文只讲依赖收集、调度器与 diff 入口的接缝，不展开 Diff 算法与响应式 API 用法。

## 依赖收集：effect 栈与属性级粒度

`effect` 是响应式系统的最小执行单元。执行时，框架把当前 effect 记录为全局订阅者：3.5 的 `@vue/reactivity` 用 `activeSub` 指向正在执行的 effect，并在 `finally` 里恢复为上一个 effect；3.4 及以前用的是全局 effect 栈，压栈与出栈。函数内部对响应式属性的每一次读取都会触发 getter，getter 把当前 effect 记进该属性的依赖集合（3.5 用链表组织依赖，行为与旧版 Set 一致）。这套机制解决的是嵌套读取时「谁依赖谁」的归属问题。

实验一验证粒度。对 `{ a: 1, b: 2, nested: { c: 3 } }` 建立一个只读 `a` 的 effect，然后依次改 `b`、`a`、`nested.c`：改 b 后执行次数仍是 1（只有首次运行），改 a 后变成 2，改 nested.c 后不变。说明依赖记录到了属性级别，不是对象级别。这也解释了为什么深层属性变化时不会牵动只读取顶层其他属性的组件。

| 操作 | effect 累计执行次数 | 说明 |
|---|---|---|
| 首次建立 effect | 1 | 立即执行一次收集依赖 |
| 修改 b | 1 | 没有依赖 b，不触发 |
| 修改 a | 2 | 依赖 a，触发一次 |
| 修改 nested.c | 2 | 没有读取 c，不触发 |

`isReactive(state.nested)` 返回 true，说明深层对象被访问时也会被代理；`toRaw(state) === state` 返回 false，说明 reactive 返回的是代理对象，原始对象可以通过 `toRaw` 取回。这两点是理解「响应式是代理而非拷贝」的直接证据。

```js
const { reactive, effect } = require('@vue/reactivity');
const state = reactive({ a: 1, b: 2 });
let runs = 0;
effect(() => { runs++; console.log('a=', state.a); });
state.b = 9; // runs 不变
state.a = 2; // runs 加一
```

读取时收集，写入时触发，这是整个系统的两条基本动作。渲染 effect 只是 effect 的一种特殊形态，它把组件渲染函数作为执行体，因此组件读过的属性都成了它的依赖。

## 嵌套 effect 与归属

实验二在外层 effect 里创建了一个内层 effect，观察两者的触发顺序。记录是 `["outer:1", "inner:2", "outer:2", "inner:2", "inner:3", "inner:3"]`。首次执行时外层先跑，创建内层；外层执行完恢复上一个订阅者后内层留下。随后改外层依赖的 a，外层重跑并再次创建内层，所以出现一组新的 `inner:2`。改内层依赖的 b 时，两次创建的内层都触发，因此 `inner:3` 出现两次。

| 事件 | 记录片段 | 解释 |
|---|---|---|
| 首次建立 | outer:1 → inner:2 | 外层 create 时内层被同步创建 |
| 修改 a | outer:2 → inner:2 | 外层重跑，新建一个内层 effect |
| 修改 b | inner:3 → inner:3 | 两个内层 effect 都依赖 b，各自触发一次 |

这段记录暴露了一个真实风险：在渲染函数或者 effect 里创建 effect，每次重跑都会新增一个实例，旧的如果没有停止就会残留。Vue 组件里由框架管理的 effect 会在卸载时统一停止，手动创建的 effect 要自己保存返回值并调用停止函数。泄漏的表现是数据一变触发次数越来越多，与监听器泄漏是同一类问题。

当前订阅者的归属还影响依赖记录的准确性。如果读取发生在内层 effect 里，依赖会记到内层而不是外层；外层依赖的是内层 effect 的创建行为，而不是内层读到的属性。理解这一点才能解释为什么把读取逻辑抽进子函数后，父组件的更新范围会变化。

```mermaid
flowchart TD
    A[组件渲染] --> B[建立渲染 effect]
    B --> C[执行 render 函数]
    C --> D[读取响应式属性]
    D --> E[getter 收集当前 effect 到依赖集合]
    E --> F[生成虚拟节点 交给渲染器]
    G[属性写入] --> H[setter 触发依赖]
    H --> I{有调度器?}
    I -->|有| J[排队 批量执行]
    I -->|无| K[立即执行 effect]
    J --> F
    K --> F
```

## 调度器：一百次写入合并成一次执行

调度器是响应式与渲染器协作的关键接口。effect 被触发时，如果有 scheduler，框架不直接执行 effect，而是调用 scheduler 决定什么时候执行。渲染器提供的 scheduler 把任务放进微任务队列，于是在同一个同步代码块里连续改一百次数据，只会产生一次渲染。

实验三对 `{ n: 0 }` 建立带 scheduler 的 effect，用 `queueMicrotask` 排队，然后连续写入一百次。结果是同步结束时执行次数为 1（首次建立），微任务跑完后变成 101，最后一次值是 100。一百次写入只换来一次额外执行，一百次写入本身耗时 1641.1 微秒，平均每次约 16 微秒。

| 阶段 | effect 执行次数 | 说明 |
|---|---|---|
| 建立 effect | 1 | 立即执行，收集依赖 |
| 同步写入一百次结束 | 1 | 调度器只排队，没有执行 |
| 微任务队列清空后 | 101 | 排队任务执行，最终值 100 |

「微任务队列清空后 101 次」这个数字要解释清楚：实验里的 scheduler 每次触发都排一个微任务，并刻意让每个微任务执行一次 effect，所以是 100 次额外执行，加上首次共 101。Vue 渲染器实际用的是带去重标记的队列，同一个 effect 排队多次也只执行一次，那是 runtime-core 调度器的职责，不在这个包的实验范围内。这里证明的是「effect 触发会走 scheduler 而不是立即执行」这一层契约。

一次写入约 16 微秒（1641.1/100）是带微任务调度这条路径的耗时，多出来的十几微秒主要是每次触发排一个微任务的成本（建闭包加微任务入队）；不带调度器的纯 trigger 路径约 2.3 微秒，和后面一万次写入的 2.37 微秒一致。两种观测条件不同，不能把 16 微秒归因到依赖遍历与触发通知。结论不变：响应式本身不是瓶颈，真正昂贵的是 effect 重跑后触发的组件渲染与 DOM 更新，调度器的价值是把多次重跑压成一次。

```js
// 带调度器的 effect：写入时只排队，不立即重跑
let runs = 0;
effect(() => { runs++; void state.n; }, {
  scheduler() { queueMicrotask(() => { runs++; void state.n; }); }
});
state.n = 1; state.n = 2; // 同步阶段 runs 不变
```

如果把 scheduler 换成直接调用 `fn()`，每次写入都会同步重跑，一百次写入就是一百次执行。渲染器选择微任务队列，是因为它需要在同一轮同步代码结束后再统一渲染，此时数据已经稳定，避免中间态渲染。

## computed 的惰性求值与缓存

computed 是带缓存的 effect。它不会在依赖变化时立即重算，而是把自身标记为脏，下次读取时才执行。实验四对一个 `state.n * 2` 的 computed 做五步观测：建立后计算次数 0，第一次读取后 1，再次读取仍是 1，依赖变化后仍是 1，再读取变成 2。值是 200、200、400，符合惰性求值与脏标记的行为。

| 步骤 | computed 计算次数 | 返回值 |
|---|---|---|
| 刚建立 | 0 | 未读 |
| 第一次读取 | 1 | 200 |
| 第二次读取 | 1 | 200 |
| 修改依赖 n=200 | 1 | 未读 |
| 再次读取 | 2 | 400 |

这个行为解释了两个常见现象。第一，computed 依赖变了但界面没更新，是因为没有组件读取它，脏标记没有触发求值。第二，同一个 computed 在一次渲染里被读十次，只算一次，因为缓存命中。把昂贵计算放进 computed 而不是普通函数，收益正来自这里。

computed 的缓存有效范围由依赖集合决定。如果依赖集合里的属性每次都变，或者计算里读了非响应式数据，缓存就形同虚设。与 React 的 useMemo 相比，computed 的失效是自动收集的，不需要手写依赖数组，代价是只能追踪响应式读取。

## watch 与直接 effect 的触发差别

实验五在对象上放两个属性 x 与 y，分别注册一个 `watch(() => w.x, cb)` 和一个只读 y 的直接 effect。改 x 之后，watch 执行 1 次、effect 仍是 1 次；改 y 之后，watch 仍是 1 次、effect 变成 2 次。结论很直接：watch 只对它显式返回的来源变化做回调，直接 effect 对函数体里读到的任何属性都敏感。

| 操作 | watch 次数 | effect 次数 |
|---|---|---|
| 建立 | 0 | 1 |
| 修改 x | 1 | 1 |
| 修改 y | 1 | 2 |

`watch` 在 reactivity 包里可用，`watchEffect` 与 `nextTick` 不在，它们属于 runtime-core。实验里用直接 effect 替代 watchEffect，用 `queueMicrotask` 替代 nextTick。微任务实验的输出是：写入后、微任务前读到的旧值是 0，微任务里读到的新值是 7。这与 nextTick 的语义一致：组件更新被排在微任务里，nextTick 回调在同一队列尾部执行，能看到更新后的值。

watch 与 effect 的选择标准是：需要对比新旧值、需要精确控制监听来源时用 watch；只是想在任意依赖变化时跑一段逻辑时用 effect。渲染 effect 属于后者，它关心的是组件读过的所有响应式数据。

## 从 effect 到 diff 入口

组件更新时，渲染 effect 重跑得到新的虚拟节点树，渲染器进入 patch 流程。这里与编译产物接上：模板编译时写进产物的 PatchFlag 作为参数传给 `createElementBlock`，渲染器读取标记决定比较范围。文本标记只比文本，class 标记只比 class，带 key 的片段走带 key 的 diff 路径。

响应式这一侧不关心标记。它只知道「渲染 effect 需要重跑」，调度器把这次重跑排进队列。渲染器这一侧也不关心哪个属性触发了更新，它拿到新树就按标记做比较。两边的接口就是一个 effect 与一次调度，正是这种松散耦合让响应式系统可以独立于渲染器被复用。

实验六测了一万次写入的耗时：总计 23664 微秒，平均每次 2.37 微秒。这是不带调度器的纯 trigger 路径，包含依赖遍历与触发通知，不含渲染、也不含微任务排队；与前面带调度器的约 16 微秒是两种观测条件。它说明响应式层的成本与渲染层不在一个量级，优化时先量清楚瓶颈在哪一层，不要让响应式背渲染的锅。

## API 速览

| API | 来源包 | 作用 |
|---|---|---|
| reactive | @vue/reactivity | 返回对象的代理，读取时收集依赖 |
| ref | @vue/reactivity | 把单个值包装成响应式引用 |
| effect | @vue/reactivity | 建立响应式副作用，返回停止函数 |
| computed | @vue/reactivity | 惰性求值的缓存派生值 |
| watch | @vue/reactivity | 监听显式来源并回调新旧值 |
| toRaw | @vue/reactivity | 取回代理背后的原始对象 |
| isReactive | @vue/reactivity | 判断是否为响应式代理 |
| watchEffect | @vue/runtime-core | 自动收集依赖的监听 API，不在 reactivity 包 |
| nextTick | @vue/runtime-core | 等更新队列执行完再回调，不在 reactivity 包 |

| effect 选项 | 作用 |
|---|---|
| scheduler | 依赖变化时调用调度函数而非立即重跑 |
| lazy | 不立即执行，等手动调用 |
| onTrack | 依赖被收集时回调，用于调试 |
| onTrigger | 依赖被触发时回调，用于调试 |

## Demo 简单示例

下面这段用 `@vue/reactivity` 3.5.47 直接跑，复现实验里的三个核心行为：属性级依赖、调度器批量执行、computed 惰性求值。

```js
const { reactive, effect, computed } = require('@vue/reactivity');

const state = reactive({ a: 1, b: 2 });
let runs = 0;
effect(() => { runs++; void state.a; });

state.b = 9;           // 无关属性，runs 不变
console.log('after b', runs); // 1
state.a = 2;           // 依赖属性，立即重跑
console.log('after a', runs); // 2

let scheduled = 0;
effect(() => { void state.a; }, {
  scheduler() { queueMicrotask(() => { scheduled++; void state.a; }); },
});
state.a = 3; state.a = 4;
console.log('sync', scheduled); // 0
queueMicrotask(() => console.log('microtask', scheduled)); // 2

const doubled = computed(() => state.a * 2);
console.log('computed reads', doubled.value, doubled.value); // 8 8
```

两次同步写入各排一个微任务，注释里的 2 就是两个微任务都执行后的计数；真实渲染队列会去重，这里为了展示触发与调度的契约刻意不去重。跑完把 `toRaw(state)` 与原对象做引用比较，结果是 false，说明 reactive 返回的是代理。把 `scheduler` 去掉再跑，两次同步写入会立即触发两次重跑，这就是调度器存在的作用。

## 项目难点与解决方案

难点一：数据变了组件没更新。常见原因是computed 没有被任何 effect 读取，脏标记没有触发求值；或者 template 里读的是 `toRaw` 后的对象，绕过了代理。解决方法是先确认读取是否发生在 effect 上下文里，再确认读的是代理对象。

难点二：一次操作触发了太多次渲染。同步代码里连续改多个属性，如果更新没有走调度器，每次写入都会重跑渲染。解决方法是确认渲染 effect 挂了 scheduler，或者把多次写入合并成一次对象替换。实验三给出了「触发走调度器」的证据。

难点三：嵌套 effect 越跑越多。在 effect 里创建 effect，每次重跑都会新增实例。解决方法是把内层 effect 提到外层创建，或者用框架提供的监听 API 并在卸载时停止。

难点四：computed 缓存没生效。原因是计算里读了非响应式数据，或者依赖属性每次都变。解决方法是把非响应式输入显式作为参数传入，并检查依赖是否稳定。

难点五：把 reactivity 包当成 Vue 全家桶。实验里 `watchEffect` 与 `nextTick` 都不在这个包里，直接导入会得到 undefined。解决方法是明确包的边界：reactivity 只提供响应式原语，调度、组件实例与生命周期在 runtime-core。

## 面试考点精讲

### 题目1：Vue3 的响应式为什么能精确到属性级别

【标准答案】
① 依赖收集发生在读取时。执行 effect 时把它设为当前订阅者（3.5 的 `activeSub`；3.4 及以前是压入 effect 栈），effect 内部对响应式属性的每次读取都会触发代理的 getter，getter 把当前 effect 记入该属性对应的依赖集合。因此记录的是「effect 依赖某个属性」，不是「effect 依赖整个对象」。
② 写入时只通知该属性的依赖集合。实验里一个只读 a 的 effect，在改 b 与改 nested.c 后执行次数不变，只有改 a 才触发。这是属性级粒度的直接证据，也意味着组件不会因为同对象里无关字段的变化而重渲染。
③ 深层对象在访问时才会被代理。实验里 `isReactive(state.nested)` 返回 true，说明嵌套读取会把子对象也变成响应式；但 effect 没有读取 c 时改 c 不触发，说明代理化与依赖收集是两件事。
④ 粒度精确的代价是依赖集合的维护成本。实验里一万次写入平均每次 2.37 微秒，包含依赖遍历与触发通知。这个成本与渲染相比很小，但高频写入时仍要关注。

【场景延伸】
- 一个表格组件的 row 对象有二十个字段，编辑其中一个字段时只有读取该字段的单元格重渲染，其余单元格不受影响，原因就是依赖记录到属性级。
- 一个表单页把整个对象铺进一个 effect，导致任何字段变化都重跑一大段逻辑。把不同字段的读取拆进独立 effect 后，触发范围明显缩小。

【追问】
- 问：reactive 返回的是原对象吗？答：不是，是代理。实验里 `toRaw(state) === state` 为 false。原对象被代理包装，直接改原对象不会触发更新。
- 问：数组下标赋值能被追踪吗？答：能，代理对数组下标写操作同样触发通知，但批量操作时的触发次数与替换整个数组不同。
- 问：为什么深层对象不一开始就全部代理？答：为了避免无谓开销。访问到某一层时才代理该层，是按需转换。

【易错】
以为响应式系统会深度遍历整个对象建立依赖。依赖只来自 effect 实际发生的读取，没有被读取的属性不会建立关系。另一个错误是把 toRaw 的结果放进模板，绕过代理后更新自然失效。

### 题目2：一次同步代码里改了十次数据，为什么组件只渲染一次

【标准答案】
① 因为渲染 effect 带调度器。effect 被触发时，框架调用 scheduler 而不是立即执行。渲染器提供的 scheduler 把任务放进微任务队列，同一轮同步代码结束后队列才执行，此时数据已经稳定。
② 实验三验证了触发走调度器这个契约：一百次同步写入结束后 effect 执行次数仍是首次的 1 次，微任务清空后才有额外执行。真实渲染队列还带去重，同一个 effect 排队多次只执行一次，那层在 runtime-core 里。
③ 选择微任务是因为它位于同步代码之后、渲染之前。这样既避免中间态渲染，又能在浏览器绘制前完成更新。
④ 如果 effect 没有调度器，每次写入都会同步重跑。Vue 侧对应的是给 watcher 配 `flush: 'sync'`，或者不用渲染 effect 而手动执行；没有 React 那种 `flushSync` 公共 API。这类做法适合需要立刻读到 DOM 结果的场景，代价是性能。

【场景延伸】
- 一个批量导入功能一次写入上千条记录，因为有调度器，组件只在最后渲染一次。如果其中某条记录的回调里强制同步刷新，就会穿插多次渲染，导入过程变卡。
- 一个拖拽场景需要在移动中读取元素尺寸，强制同步刷新保证读到的是最新布局，但要限制调用频率，否则每次移动都触发完整渲染。

【追问】
- 问：微任务里改数据会再排一轮吗？答：会。微任务执行期间的新写入会再排队，可能形成下一轮更新。正常业务逻辑会收敛，无限递归除外。
- 问：nextTick 为什么能读到更新后的 DOM？答：它把回调排进同一个微任务队列尾部，前面的更新任务先执行完，回调才跑。实验里用 queueMicrotask 复现了同样的顺序。
- 问：调度器会不会导致更新丢失？答：不会，任务在队列里等待执行。带去重时合并的是同一个 effect 的多次排队，最终状态由最后一次写入决定。

【易错】
把调度器理解成防抖。它不是按时间合并，而是按同步代码轮次合并；跨轮次的写入仍会分多次渲染。另一个错误以为 nextTick 是宏任务，实际它是微任务。

### 题目3：computed 和 watch 的适用边界是什么

【标准答案】
① computed 是带缓存的派生值，惰性求值。实验四里建立后计算次数为 0，首次读取变 1，重复读取仍是 1，依赖变化后仍为 1，直到再次读取才变成 2。它适合「由状态算出一个值」的场景，尤其是计算较重或读取频繁的情况。
② watch 是对显式来源变化的响应，能拿到新旧值。实验五里 watch 只监听 x，改 y 时它不执行；直接 effect 读到 y，改 y 时执行。需要对比前后值、需要在特定来源变化时才做副作用，就用 watch。
③ 直接 effect 对函数体里读到的所有属性敏感，适合「任何依赖变化都要重跑」的场景，渲染 effect 就是典型。
④ 包的边界要清楚。watch 在 reactivity 包里可用，watchEffect 与 nextTick 属于 runtime-core。实验里直接导入后两者不存在，改成直接 effect 与 queueMicrotask 才跑通。

【场景延伸】
- 一个筛选列表页把过滤结果写成 computed，输入框每次按键都会触发重算，但只有渲染真正读取结果时才执行，一帧里多次读取只算一次。
- 一个需要记录旧值的审计日志用 watch 实现，回调里拿到新旧值直接写日志；如果用 computed 就没有新旧值可用。

【追问】
- 问：computed 依赖变了但界面没变，可能是什么原因？答：没有 effect 读取它，脏标记没有触发求值。computed 是惰性的，没人读就不会算。
- 问：computed 里读了非响应式数据会怎样？答：那部分数据不会建立依赖，变化时不会触发失效，缓存可能返回旧值。要把它显式做成响应式输入。
- 问：watchEffect 和直接 effect 的区别在哪？答：watchEffect 是 runtime-core 包装过的 API，带组件实例关联与清理回调；直接 effect 是底层原语，没有这些附加能力。

【易错】
用 computed 执行副作用，比如在计算里发请求或改全局状态。computed 的函数可能被跳过或重复调用，副作用必须放在 watch 或 effect 里。另一个错误是在 reactivity 包里找 nextTick，找不到就以为版本不对。

## 参考文档

- Vue 3 官方仓库 reactivity 源码：https://github.com/vuejs/core/tree/main/packages/reactivity
- Vue 3 官方仓库 runtime-core 源码：https://github.com/vuejs/core/tree/main/packages/runtime-core
- Vue 3 官方文档关于响应式深入：https://vuejs.org/guide/extras/reactivity-in-depth.html
- Vue 3 官方文档关于 computed 与 watch：https://vuejs.org/guide/essentials/watchers.html
- Vue 3 官方文档关于渲染机制：https://vuejs.org/guide/extras/rendering-mechanism.html
- MDN 关于微任务队列：https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide
- Node.js 官方文档关于 queueMicrotask：https://nodejs.org/api/queue.html

## 总结

响应式与渲染器之间只有一层薄接口：渲染 effect 与它的调度器。读取时收集依赖，写入时触发 effect，有调度器时把重跑排进微任务，渲染器拿到新树按 PatchFlags 做按需比较。两边各自独立，响应式不知道标记，渲染器不知道是哪个属性触发了更新。

实验的关键数字：属性级依赖在改无关字段时不触发；一百次同步写入期间 effect 不重跑，微任务清空后才执行；computed 的惰性求值在首次读取才计算，重复读取命中缓存；一万次写入平均每次 2.37 微秒，响应式层成本远低于渲染层。

三个实践判断值得记住。第一，调度器按同步轮次合并，不是防抖。第二，computed 是惰性派生值，不要在里面放副作用。第三，reactivity 包只提供原语，watchEffect 与 nextTick 在 runtime-core，导入来源搞错会直接得到 undefined。把这三点钉住，排查组件更新问题时就不会在错误的层次上找原因。
