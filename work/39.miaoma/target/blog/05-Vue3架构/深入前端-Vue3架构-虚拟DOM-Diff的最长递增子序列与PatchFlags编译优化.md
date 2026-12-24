# 深入前端: Vue3架构-虚拟DOM Diff的最长递增子序列与PatchFlags编译优化

> 从 Vue 3 的节点映射关系说起：`keyToNewIndexMap` 和 `newIndexToOldIndexMap` 到底在存什么、`getSequence` 为什么能减少移动次数、`PatchFlags` 又是怎么让运行时跳过整棵静态子树的。

## 纲要

- 问题背景：不用 key 的列表为什么会错位
- 编译阶段：从 SFC 到渲染函数
  - tokenizer 状态机与 AST
  - `compileScript` 的产物结构
- 运行时 diff：`patchKeyedChildren` 的五段式
  - 头尾同步与剩余判定
  - `keyToNewIndexMap` 与 `newIndexToOldIndexMap`
  - `getSequence` 求最长递增子序列
- 编译优化：`PatchFlags` 与 Block Tree
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：不用 key 的列表为什么会错位

列表渲染时 `v-for` 不写 `key`，Vue 会给出警告。警告的理由经常被简化成「性能」，但真正的问题是**正确性**。

假设旧列表是 `[A, B, C]`，新列表是 `[C, A, B]`。没有 key 时，diff 只能按位置比对：位置 0 的 A 被改成 C，位置 1 的 B 被改成 A，位置 2 的 C 被改成 B。结果是三次节点内容更新，DOM 节点本身没动。

如果这些节点上带着状态（输入框里的光标、`<video>` 的播放进度、CSS transition 的中间态），按位置复用会把状态绑到错误的元素上。

有 key 时，diff 能识别出「这三个节点只是顺序变了」，于是只做一次移动。这就是 `patchKeyedChildren` 要解决的事，也是 `getSequence` 要解决的事：**找出一批本来就不用动的节点，剩下的才移动，移动次数最少**。

## 编译阶段：从 SFC 到渲染函数

### tokenizer 状态机与 AST

Vue 3 的 SFC 编译分三段：parse（模板到 AST）、transform（AST 到转换后的 AST）、generate（AST 到渲染函数代码）。

parse 阶段的核心是 `tokenizer.ts` 里的状态机。它逐字符扫描模板，靠状态迁移切分标签、属性、文本。`tokenizer.ts` 的 `parse` 里能看到几个典型状态：

```typescript
export default class Tokenizer {
  public parse(input: string) {
    // ...
    case State.InSpecialComment: { this.stateInSpecialComment(c); break; }
    case State.BeforeAttrName: { this.stateBeforeAttrName(c); break; }
    case State.InTagName: { this.stateInTagName(c); break; }
    case State.InSFCRootTagName: { this.stateInSFCRootTagName(c); break; }
    case State.InClosingTagName: { this.stateInClosingTagName(c); break; }
  }
}
```

用一个显式状态机而不是正则，原因是模板语法有歧义：`<div title="a>b">` 里的 `>` 属于属性值而不是标签结束；`{{ a < b }}` 里的 `<` 属于插值而不是标签开始。状态机能把「当前在哪个语法位置」表达清楚，正则做不到。

### `compileScript` 的产物结构

`<script setup>` 的编译结果在 `compileScript.ts` 里组装，返回的结构包含源码字符串、sourcemap、以及两组 AST：

```typescript
return {
  content: ctx.s.toString(),
  map: options.sourceMap !== false ? {
    source: filename,
    hires: true,
    includeContent: true,
  } as unknown as RawSourceMap : undefined,
  scriptAst: scriptAst?.body,
  scriptSetupAst: scriptSetupAst?.body,
  deps: ctx.deps ? [...ctx.deps] : undefined,
};
```

`scriptAst` 与 `scriptSetupAst` 分开保留，是为了让后续 transform 阶段仍能对普通 `<script>` 与 `<script setup>` 做不同处理。`deps` 记录编译期依赖的文件集合，供 HMR 判断哪些模块需要失效。

## 运行时 diff：`patchKeyedChildren` 的五段式

Vue 3 放弃了 Vue 2 的双端对比，改成五段式。原因写在源码注释里：双端对比在最坏情况下仍有不必要的移动，而「先掐头去尾、再建映射、最后用最长递增子序列定移动集」能把移动次数压到理论最少。

```mermaid
flowchart TB
    A[新旧子节点数组] --> B[第一段：从头同步]
    B --> C[第二段：从尾同步]
    C --> D{剩余情况}
    D -->|旧多新少| E[卸载多余旧节点]
    D -->|新多旧少| F[挂载新增节点]
    D -->|都有剩余且乱序| G[建 keyToNewIndexMap]
    G --> H[遍历旧节点求 newIndexToOldIndexMap]
    H --> I[getSequence 求最长递增子序列]
    I --> J[倒序遍历：不在序列中的移动，值为 0 的挂载]
```

### 头尾同步与剩余判定

前两段是纯粹的线性扫描：`i` 从 0 开始，只要新旧节点 key 相同就继续往后走；然后 `e1`、`e2` 从末尾开始往前扫。扫描结束后用剩余区间判断属于哪种情况：

- `i > e1 && i <= e2`：只有新节点多出来，全部挂载。
- `i > e2 && i <= e1`：只有旧节点多出来，全部卸载。
- 两者都有剩余：进入乱序处理。

这一段的价值是把「纯追加」「纯删除」「头部插入」「尾部插入」这四种最常见的情况降到 O(n) 且零移动。真实业务里这四种占了绝大多数。

### `keyToNewIndexMap` 与 `newIndexToOldIndexMap`

进入乱序处理后要建两张表：

- `keyToNewIndexMap`：`Map<key, newIndex>`，把新列表中每个 key 映射到它的新下标。
- `newIndexToOldIndexMap`：长度等于新列表剩余长度的数组，第 `j` 项记录「新列表第 j 个节点在旧列表中的下标 + 1」。

为什么是「下标 + 1」而不是下标本身：因为 0 要留给「新节点」这个语义。旧列表里找不到对应 key 时该项保持 0，遍历时一看是 0 就知道要新建。

```typescript
// 源码结构简化后的等价逻辑
const keyToNewIndexMap = new Map();
for (let i = s2; i <= e2; i++) {
  const nextChild = c2[i];
  keyToNewIndexMap.set(nextChild.key, i);
}

const newIndexToOldIndexMap = new Array(toBePatched).fill(0);
for (let i = s1; i <= e1; i++) {
  const prevChild = c1[i];
  const newIndex = keyToNewIndexMap.get(prevChild.key);
  if (newIndex === undefined) {
    unmount(prevChild);
  } else {
    newIndexToOldIndexMap[newIndex - s2] = i + 1;
    patch(prevChild, c2[newIndex]);
  }
}
```

### `getSequence` 求最长递增子序列

拿到 `newIndexToOldIndexMap` 之后，问题转化成：在这个数组里找一个最长的递增子序列。序列里的元素对应的节点，在旧列表里的相对顺序与新列表一致，因此**不需要移动**；不在序列里的才需要移动。

`getSequence` 用的是二分 + 贪心 + 回溯，时间复杂度 O(n log n)。核心思路：

- 维护一个 `result` 数组存候选下标，以及一个 `p` 数组记录每个位置的前驱。
- 遍历时用二分找到 `result` 里第一个大于当前值的位置，替换掉它。这样能保证 `result` 里存的尾部值尽可能小，为后续留出更多空间。
- 遍历结束后从 `result` 最后一项开始沿 `p` 回溯，得到真正的最长序列。

这里有个实现细节值得记：二分替换会破坏「下标递增」的直观对应，所以必须靠 `p` 回溯才能还原真实序列。只返回 `result` 而不回溯，得到的是长度正确但元素错误的序列。

Vue 源码里 `getSequence` 还做了两件事：一是遇到值为 0 的项（新节点）直接跳过，因为它必然要挂载；二是在返回时用 `i` 递减收集结果，保证结果是正序下标。

拿到序列后，倒序遍历新列表剩余区间：

```typescript
// 倒序是为了让 anchor 始终是「已经处理好的下一个节点」
for (let i = toBePatched - 1; i >= 0; i--) {
  const nextIndex = s2 + i;
  const nextChild = c2[nextIndex];
  const anchor = nextIndex + 1 < l2 ? c2[nextIndex + 1].el : parentAnchor;

  if (newIndexToOldIndexMap[i] === 0) {
    patch(null, nextChild, container, anchor);   // 新增
  } else if (moved) {
    if (j < 0 || i !== increasingNewIndexSequence[j]) {
      move(nextChild, container, anchor);        // 移动
    } else {
      j--;                                        // 命中递增序列，不移动
    }
  }
}
```

倒序的原因：`insertBefore` 需要一个参照节点。倒着走时，下一个节点的位置已经确定，可以直接当锚点；正着走则拿不到稳定的锚点。

## 编译优化：`PatchFlags` 与 Block Tree

diff 再优化也只能做到「少移动」，而 Vue 3 想做的是「压根不比对」。这就是 `PatchFlags` 的作用。

Vue 3 的枚举如下（以 3.4 为准）：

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
  HOISTED = -1,
  BAIL = -2,
}
```

这份枚举是 3.4 的快照；3.5 起 `HOISTED` 被移除，`CACHED = -1` 接替了它，`BAIL` 仍是 `-2`，`DEV_ROOT_FRAGMENT` 在两版都存在。跨大版本读源码要重新核对。

编译器在生成渲染函数时，会给动态节点打上标记。比如 `{{ msg }}` 只可能变文本，标 `TEXT`；`:class="cls"` 只会变 class，标 `CLASS`。运行时 `patchElement` 看到 `patchFlag` 就直接走对应的更新分支，跳过「遍历新旧 props 求差集」这一步。

配合 Block Tree，效果更明显：

- `openBlock()` 开启一个 block，`createElementBlock()` 结束时把当前 block 内所有带 `patchFlag` 的动态节点收集到 `dynamicChildren`。
- 父节点更新时，`patchBlockChildren` 直接遍历 `dynamicChildren` 逐个 patch，**完全跳过静态子节点**。
- 静态节点被打上 `HOISTED`，编译期提升到渲染函数外部，只创建一次。

```mermaid
flowchart LR
    A[模板] --> B[编译器静态分析]
    B --> C[静态节点：提升到模块作用域]
    B --> D[动态节点：打 PatchFlags]
    D --> E[收集进 dynamicChildren]
    E --> F[更新时只遍历 dynamicChildren]
    C --> G[永不参与 diff]
```

这套机制让 Vue 3 在「模板结构稳定、只有少量文本/属性变化」的典型页面上，diff 成本与静态节点数量无关。

## API 速览

| API / 常量 | 所属包 | 作用 | 关键细节 |
|---|---|---|---|
| `createReactiveObject` | `@vue/reactivity` | 创建响应式代理 | 已有 `IS_REACTIVE` 标记则直接返回 |
| `createDep` | `@vue/reactivity` | 创建依赖集合 | `Map<ReactiveEffect, number>`，附带 `cleanup` 与 `computed` |
| `patchKeyedChildren` | `@vue/runtime-core` | 带 key 的子节点 diff | 五段式，含最长递增子序列 |
| `getSequence` | `@vue/runtime-core` | 求最长递增子序列 | 二分 + 贪心 + 回溯，O(n log n) |
| `PatchFlags.TEXT` | `@vue/shared` | 文本节点标记 | 值为 `1` |
| `PatchFlags.CLASS` | `@vue/shared` | class 变更标记 | 值为 `1 << 1` |
| `PatchFlags.PROPS` | `@vue/shared` | 动态属性标记 | 值为 `1 << 3` |
| `PatchFlags.HOISTED` | `@vue/shared` | 静态提升标记 | 值为 `-1` |
| `PatchFlags.BAIL` | `@vue/shared` | 放弃优化标记 | 值为 `-2`，结构不确定时使用 |
| `openBlock` / `createElementBlock` | `@vue/runtime-core` | Block Tree 构建 | 收集 `dynamicChildren` |
| `compileScript` | `@vue/compiler-sfc` | 编译 `<script setup>` | 返回 `content` / `map` / `scriptAst` / `deps` |

## Demo 简单示例

用原生 JS 复现 `getSequence` 的核心逻辑，验证「最长递增子序列决定谁不动」：

```javascript
function getSequence(arr) {
  const p = arr.slice();          // 前驱记录
  const result = [0];
  let i, j, u, v, c;
  const len = arr.length;

  for (i = 0; i < len; i++) {
    const arrI = arr[i];
    if (arrI !== 0) {             // 0 表示新节点，必然要挂载，跳过
      j = result[result.length - 1];
      if (arr[j] < arrI) {
        p[i] = j;
        result.push(i);
        continue;
      }
      u = 0;
      v = result.length - 1;
      while (u < v) {             // 二分找第一个大于 arrI 的位置
        c = (u + v) >> 1;
        if (arr[result[c]] < arrI) u = c + 1;
        else v = c;
      }
      if (arrI < arr[result[u]]) {
        if (u > 0) p[i] = result[u - 1];
        result[u] = i;
      }
    }
  }
  // 回溯还原真实下标序列
  u = result.length;
  v = result[u - 1];
  while (u-- > 0) {
    result[u] = v;
    v = p[v];
  }
  return result;
}

console.log(getSequence([0, 3, 1, 4, 2]));  // 返回 [0, 2, 4]，其中 0 是种子位
```

照抄这份实现跑 `[0, 3, 1, 4, 2]`，返回的是 `[0, 2, 4]`：下标 0 是 `result` 的种子位（Vue 调用时首位恒为已存在节点），所以即使首项值为 0、在循环里被跳过，它仍留在结果里；0 值只表示该项不参与比较。真正的「不动节点」是下标 `2` 和 `4`（值 `1`、`2`），这两个节点在 diff 时不动，其余三个移动或挂载。

## 项目难点与解决方案

**难点：列表刷新后输入框的光标跳到别的行。**

这是 key 用错的典型。常见错误是用数组下标当 key：`v-for="(item, i) in list" :key="i"`。列表重新排序后下标全变，diff 认为「节点全换了」，于是复用 DOM 但内容错位。正确做法是用业务唯一 id。

**难点：`getSequence` 只返回长度不返回序列。**

很多实现只维护 `result` 数组就返回，得到的序列长度对但元素错。原因是二分替换会覆盖 `result` 中间项，真实序列信息只存在于 `p` 数组里。必须倒序回溯。

**难点：加了 `PatchFlags` 但性能没变。**

三个检查点：节点是否真的进了 `dynamicChildren`（`v-if`/`v-else` 切换时分支内动态结构多变、`dynamicChildren` 不稳定，而 `KEYED_FRAGMENT` 只属于带 `:key` 的 `v-for`）、是否出现了 `BAIL`（结构不确定时编译器放弃优化）、以及模板里是否用 `v-bind="大对象"` 传参退化成 `FULL_PROPS` 全量比对（显式 `:a="big.a"` 不会）。

**难点：`reactive` 对象直接赋值后失去响应式。**

`createReactiveObject` 里有一条判断：目标已带 `IS_REACTIVE` 标记则直接返回原对象，不会重复代理。但把 `reactive` 对象整体替换成普通对象时，新对象没有被代理，响应式自然断掉。解法是 `Object.assign` 改字段，或者用 `ref` 包一层。

## 面试考点精讲

### 题目1：`v-for` 为什么必须写 key

**【标准答案】**

> 因为 key 是节点的身份标识，没有它 diff 只能按位置复用，列表重排时原节点的 DOM 状态会被接到错误的数据上，这首先是正确性问题，其次才是性能问题。

① **错位怎么发生**：旧列表 `[A, B, C]` 变成 `[C, A, B]`，无 key 时 diff 只能把位置 0 的节点内容改成 C、位置 1 改成 A、位置 2 改成 B，三次都是内容更新，DOM 节点原地不动。
② **状态跟着错**：节点上的输入光标、`<video>` 的播放进度、`transition` 的中间态都挂在 DOM 上而不是数据上，按位置复用等于把这些状态留给了错误的行，用户看到的是「光标自己跳到别的行」。
③ **有 key 的机制**：`patchKeyedChildren` 用 `keyToNewIndexMap` 把新列表的 `key → newIndex` 建成映射，旧节点按 key 去查新位置，于是「三个节点没变只是顺序变了」被识别出来，只做一次 `move`。
④ **用下标当 key 为什么等于没写**：下标随位置变化，重排后 `key=0` 依然对 `key=0`，映射表建出来是恒等关系，diff 仍然按位置 patch；只有业务唯一 id 才是稳定身份。

**【机制串联】**

新旧子节点数组进 `patchKeyedChildren` → 头尾两段线性同步排掉前后缀 → 剩余区间建 `keyToNewIndexMap` → 遍历旧节点查 key 得到新下标，写进 `newIndexToOldIndexMap` → `getSequence` 求最长递增子序列 → 不在序列里的节点 `move`，查不到 key 的直接 `unmount`。

**【场景延伸】**

- 列表项里有 `el-input`，用下标当 key，删除中间一行后下面所有行的输入值整体上移一行，这就是最典型的下标 key 事故。
- 列表数据来自后端且没有 id，可以拼一个稳定复合键（如 `type + code`），但绝不能用 `index` 或 `Math.random()`，后者会让每次渲染都整表重建。
- 纯静态列表（不重排、不带状态）不写 key 也不会出错，Vue 只是警告，但代码一旦被复用改造成可排序列表就会立刻炸，所以规范上仍然要求写。

**【追问】**

- key 用 `index` 和不用 key 有区别吗？答：几乎等价，唯一差别是 `index` 会让 `keyToNewIndexMap` 多建一张恒等映射，开销更大、行为一样错。
- key 会出现在 DOM 上吗？答：不会，key 是 VNode 的内部字段，不参与属性 patch，也不做 DOM 属性写入。

**【易错】** 只答「key 能提升性能」。真正的第一性理由是正确性：状态错位是功能 bug，性能只是有 key 之后顺带得到的结果。

### 题目2：Vue 3 的 diff 为什么比 Vue 2 的双端对比更优

**【标准答案】**

> 因为 Vue 3 把问题从「逐个试哪端能对上」改写成「先求最长递增子序列，把不用动的节点一次算出来」，移动次数从「按贪心能少则少」变成「理论上最少」。

① **双端对比的做法**：Vue 2 用四个指针从两头夹，每轮比较头头、尾尾、头尾、尾头四种组合，命中就 patch 并收缩指针，它只保证「这一步能对上」，乱序场景仍会产生多余移动。
② **Vue 3 的做法**：头尾两段先线性同步，把纯追加、纯删除、头插、尾插四种最常见情况降到 O(n) 且零移动；剩下真正乱序的区间才建表。
③ **最优性来源**：`newIndexToOldIndexMap` 记录「新位置 j 对应的旧下标 + 1」，在这个数组上求最长递增子序列，序列内的节点在旧列表里的相对顺序与新列表一致，因此可以一个都不动，只移动序列外的节点。
④ **代价**：多一次 O(n log n) 的 `getSequence` 和两张表的内存，只在乱序区间付出；顺带还丢掉了 Vue 2 的一个行为，Vue 2 会尽量复用两端节点，Vue 3 在极端场景下移动的节点集合与 Vue 2 不同，但移动次数更少。

**【机制串联】**

头同步推 `i` → 尾同步收 `e1`、`e2` → 判剩余：`i > e1` 只挂载、`i > e2` 只卸载 → 都剩余时建 `keyToNewIndexMap` 与 `newIndexToOldIndexMap` → `getSequence` 求不动的下标集合 → 倒序遍历，值为 0 的 `patch(null, ...)` 新建、不在序列里的 `move`、在序列里的只 `j--`。

**【场景延伸】**

- 列表整体逆序，长度 n 的最长递增子序列长度为 1，所以移动 n-1 次，这就是「逆序是移动上限」的量化答案。
- 列表尾部追加 10 条，头同步会一路走过前缀，尾同步立刻判定 `i > e1`，直接挂载，完全不进 `getSequence`，所以无限滚动的追加场景开销是线性的。
- 列表头部插入一条，头同步第一步就断开，尾同步会把整段前缀走完，最后只剩一个新节点要挂载，同样零移动。

**【追问】**

- 为什么是「下标 + 1」而不是下标？答：0 要留给「新节点」这个语义，旧列表里查不到 key 的项保持 0，倒序遍历时一看是 0 就走新建分支。
- `moved` 标记有什么用？答：只要发生过一次不在递增序列里的移动就置为 true，没有移动时可以跳过整个倒序移动循环，省掉无意义的比较。

**【易错】** 说「Vue 3 的 diff 是 O(n)」。只有头尾快路径是 O(n)，乱序区间含 `getSequence` 是 O(n log n)，把最坏复杂度说成线性是硬错。

### 题目3：`getSequence` 为什么必须回溯

**【标准答案】**

> 因为 `result` 数组存的不是答案，只是「各个长度上最小的结尾下标」，二分替换会覆盖中间项，真实序列只存在于 `p` 数组的前驱指针里，必须从尾部沿 `p` 倒推。

① **二分在维护什么**：遍历时若当前值比 `result` 末尾大就 `push`，否则二分找到第一个大于它的位置并替换，这样保证「长度为 k 的递增子序列结尾尽可能小」，为后续元素留空间，但 `result[k]` 已被换成了新下标，不再是最初那条链。
② **`p` 的作用**：`p[i]` 记录「以 i 结尾时前一个元素的下标」，替换发生时写 `p[i] = result[u - 1]`，于是每个下标都能顺着 `p` 走回链头，这才是能还原的完整信息。
③ **回溯写法**：`u = result.length; v = result[u - 1]; while (u-- > 0) { result[u] = v; v = p[v] }`，起点必须是 `result` 的最后一项而不是数组末尾，否则会走进被替换掉的废弃分支。
④ **取舍**：只维护 `result` 能省一次 O(n) 回溯，得到长度正确但元素错误的序列，diff 拿着错误序列去移动会把该不动的也移了，反而多出 DOM 操作；多这一次回溯换来正确性，代价可以忽略。

**【机制串联】**

`newIndexToOldIndexMap` 进 `getSequence` → 逐项比末尾，大则 `p[i] = 末尾下标` 并 `push`，小则二分替换并写前驱 → 值为 0 的项直接跳过（新节点必然要挂载）→ 遍历结束后从 `result` 末项沿 `p` 回溯 → 得到正序下标数组 → 倒序遍历时用 `i !== increasingNewIndexSequence[j]` 判定是否移动。

**【场景延伸】**

- 传入 `[0, 3, 1, 4, 2]`，照抄实现返回 `[0, 2, 4]`：0 是 `result` 的种子位，首项值为 0 只表示不参与比较；真正的「不动节点」是下标 `2` 和 `4`（值 `1`、`2`），这两个节点不动，其余三个移动或挂载。
- 数组已经严格递增，`result` 一路 `push`，从不替换，此时回溯是恒等操作，返回值与 `result` 相同。
- 数组严格递减，每一步都替换 `result[0]`，`result` 长度恒为 1，回溯结果是最后那个最小值的下标，对应「只留一个节点不动」。

**【追问】**

- 为什么跳过值为 0 的项？答：0 表示「新列表这个位置在旧列表里找不到」，它一定要新建，参与递增子序列没有意义，还会污染序列。
- 时间复杂度怎么算？答：外层遍历 n，内层二分 log n，回溯 O(n)，总体 O(n log n) 时间、O(n) 空间。

**【易错】** 说「`result` 就是最终答案」。它只是候选尾部下标，二分替换会破坏下标对应关系，不回溯就一定拿到长度对、元素错的序列。

### 题目4：`PatchFlags` 到底省了什么

**【标准答案】**

> 省的是 `patchElement` 里「遍历新旧 props 求差集」这一步：编译器已经把「这个节点只可能变什么」写进 VNode 的 `patchFlag`，运行时直接走对应分支，不做全量比对。

① **省的具体动作**：无标记时必须对每个 prop 做 `next !== prev` 比较再决定是否写 DOM；有 `CLASS = 1 << 1` 就只比 class，有 `TEXT = 1` 就只更新 `el.nodeValue`，`PROPS = 1 << 3` 才走 props 差集，`FULL_PROPS = 1 << 4` 表示可能需要删 key 走全量。
② **Block Tree 叠加**：`openBlock()` 开启一个 block，`createElementBlock()` 结束时把内部所有带标记的节点收进 `dynamicChildren`，父节点更新走 `patchBlockChildren`，只遍历这个数组，静态子节点根本不进 diff。
③ **静态提升**：编译器把纯静态子树打上 `HOISTED = -1` 提到渲染函数外，只创建一次 VNode，后续渲染直接复用同一引用，连 VNode 创建都省了。
④ **取舍**：这套优化依赖「模板结构可静态分析」，一旦出现 `BAIL = -2`（结构不确定时编译器放弃标记），运行时退回全量 diff；`v-if`/`v-else` 切换的退化原因是分支内动态结构多变、`dynamicChildren` 不稳定，与 fragment 标记无关，`KEYED_FRAGMENT` 只属于带 `:key` 的 `v-for`；所以手写 `h()` 渲染函数拿不到任何标记，收益归零。

**【机制串联】**

模板进编译器 → 静态分析标出动态节点 → 生成渲染函数时写入 `patchFlag`，`openBlock` 收集 `dynamicChildren` → 组件更新调 `patchElement` → 读 `patchFlag` 走 `CLASS`/`TEXT`/`PROPS` 专用分支 → 父级再用 `patchBlockChildren` 只遍历动态子节点。

**【场景延伸】**

- 一个大表格里只有某个单元格文本变化，有 `TEXT` 标记时只改那个 `nodeValue`，其余上千个静态节点完全不参与，帧耗时与表格规模无关。
- 模板里用 `v-bind="大对象"` 给子组件传参，会退化成 `FULL_PROPS`，运行时要逐键比对，看起来用了 `PatchFlags` 实际没省；拆成显式 prop 才能回到 `PROPS`/无标记，这是最常见的「加了标记却没用」。
- `v-if`/`v-else` 切换两个结构不同的分支，编译产物是三元表达式加两个独立 element block，不会产生 fragment；退化来自分支内动态结构多变、`dynamicChildren` 不稳定，不要按 `KEYED_FRAGMENT` 去排查——它只出现在带 `:key` 的 `v-for` 上。

**【追问】**

- `HOISTED` 为什么是 `-1` 而不是位标记？答：位标记靠按位与判断「包含哪些变化」，`-1` 不是按位语义，它是「静态、永不 patch」的哨兵值，`BAIL` 用 `-2` 同理（3.5 起 `HOISTED` 被 `CACHED = -1` 取代，语义变为「按组件实例缓存的 VNode」，本文按 3.4 口径）。
- 动态插槽为什么影响优化？答：插槽内容由父级提供，编译器无法静态判断其结构，只能标 `DYNAMIC_SLOTS = 1 << 10` 并放弃对子树的静态分析。

**【易错】** 说「`PatchFlags` 跳过了静态节点」。跳过静态节点是 `dynamicChildren` 和 `HOISTED` 的功劳，`PatchFlags` 本身省的是单个节点内部的 props 全量比对。

## 验证与边界

- `getSequence` 的行为可以直接用上面的 Demo 跑，改几个输入就能观察到「序列内不动、序列外移动」的规律。
- `patchKeyedChildren` 的五段式在源码 `runtime-core/src/renderer.ts` 里，注释完整标了五段，读源码比看二手文章可靠。
- `PatchFlags` 是编译器内部约定，属于私有 API，业务代码不应直接依赖它的数值。判断优化是否生效，看编译产物里的 `_createElementVNode` 第四个参数（`1 /* TEXT */`、`2 /* CLASS */` 这类注释），第三个参数是 `children`。
- 本节涉及的源码片段取自 vuejs/core，PatchFlags 枚举以 3.4 为准（3.5 已把 `HOISTED` 换成 `CACHED = -1`），跨大版本读源码要重新核对。

## 参考文档

**标准 API**

- Vue 3 渲染器与 diff：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/renderer.ts
- Vue 3 编译器：https://github.com/vuejs/core/tree/main/packages/compiler-core
- `PatchFlags` 定义：https://github.com/vuejs/core/blob/main/packages/shared/src/patchFlags.ts
- Vue 列表渲染与 key：https://cn.vuejs.org/guide/essentials/list.html#maintaining-state-with-key

**第三方库**

- 本节核心逻辑零第三方依赖，`getSequence` 为 Vue 仓库内部实现，仅用原生 JS。

**验证工具链**

- Vue SFC Playground：https://play.vuejs.org/
- `@vue/compiler-sfc`：https://www.npmjs.com/package/@vue/compiler-sfc

## 总结

虚拟 DOM 的性能问题从来不是「diff 快不快」，而是「有没有必要 diff」。`getSequence` 解决的是「必须 diff 时怎么少动」，`PatchFlags` 解决的是「根本不用 diff 的部分怎么跳过」。

两条路一起走，才有了 Vue 3 在常规页面上的表现。只看其中一条，容易得出「Vue 3 比 Vue 2 快在算法」这种片面结论。
