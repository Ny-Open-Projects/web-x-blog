# Vue3 编译器的四段流水线

## 纲要

- Vue 的模板编译常被概括成三步：解析、转换、生成。这个说法不算错，但只覆盖了主干，没有回答运行时凭什么知道某个节点只需要更新文本。真正把编译产物和运行时更新连起来的是 PatchFlags 与缓存槽位，它们是在转换阶段写进代码生成节点的，最终以注释和数字的形式出现在产物里。把这条链路讲清楚，需要按四段来看：parse 拿到带源码位置的节点树，transform 挂上指令语义与优化标记，codegen 拼出渲染函数，运行时按约定解释这些标记。
- 用 Vue 3.5.47 的 `@vue/compiler-dom` 在容器内实跑：把五种典型模板编译成模块代码，逐段读产物，对照开关静态提升前后的字节数，记录自定义 nodeTransform 的访问顺序，测二百次编译的平均耗时。所有数字来自容器本地盘，Node 版本 v20.20.2，编译器版本 3.5.47。
- 本文只讲四段之间的数据契约与标记如何进产物，分词与 Diff 算法不展开。

## 第一段：parse 得到的是带位置信息的节点树

编译入口 `baseCompile` 内部先调用 `baseParse`，产出根节点。根节点的 type 是 0，子节点按类型区分：1 是元素，2 是文本，3 是注释。每个节点带 `loc` 字段，记录起止行列，这是后面报错定位与源码映射的基础。

实验里编译的模板是：

```html
<section :class="cls"><h1>static title</h1><p>{{ dynamic }}</p><button @click="go">go</button></section>
```

parse 之后根节点有一个 section 元素子节点，`loc` 从 1:1 到 1:105，正好覆盖整段模板。元素节点上的 `props` 保留原始指令写法，`:class` 与 `@click` 在此时还没有变成运行时代码，只是被识别成指令节点。插值 `{{ dynamic }}` 被解析成插值节点，内容是表达式字符串。

| 字段 | parse 阶段的形态 | 后续用途 |
|---|---|---|
| type | 节点类型编号 | transform 分流处理 |
| tag | 标签名字符串 | codegen 生成元素创建调用 |
| props | 属性与指令的原始节点 | transform 转成指令代码 |
| children | 子节点数组 | 递归遍历与静态提升判定 |
| loc | 起止行列与 offset | 报错定位与 sourcemap |

位置信息不是可有可无的装饰。编译报错时能指出模板第几行第几列，靠的就是 `loc`。自定义转换做代码改写时也要靠它决定插入点，否则很容易把转换写在不该写的地方。

```js
// 最小可运行：只跑 parse，观察根节点与子节点
const { parse } = require('@vue/compiler-dom');
const ast = parse('<div :id="id">{{ msg }}</div>', {});
console.log(ast.type, ast.children.length);          // 0 1
console.log(ast.children[0].type, ast.children[0].tag); // 1 div
console.log(ast.children[0].loc.start.line);          // 1
```

`parse` 是 `baseParse` 在 dom 编译包里的别名，区别只在平台特有的解析选项。在 compiler-dom 里用它就能拿到与 `baseCompile` 内部一致的 AST。

## 第二段：transform 挂语义与优化标记

transform 是四段里最重的一段。它遍历 AST，把指令翻译成 JavaScript 表达式，把动态绑定归类成 PatchFlag，把静态子树标记为可缓存或可提升，同时维护 helpers 与缓存槽位。用一个自定义 nodeTransform 可以观察到遍历确实发生过：注册在 `nodeTransforms` 里的函数会在每个节点上被调用，它返回的函数则在节点转换完成后执行。

实验里注册了一个只记录标签名的自定义 nodeTransform，用 `baseParse` 加 `transform` 手动跑一遍。一开始记录结果为空数组，原因是给 `transform` 传了不存在的 `plugins` 选项，里面声明的 `transformElement` 钩子根本不会被调用；把访问函数挂到 `nodeTransforms` 后，标签按元素访问顺序被记录下来。两包的 `NodeTypes.ELEMENT` 都是 1，跨包混用常量并不是这次空数组的原因。实践提醒是：扩展点只有 `nodeTransforms` / `directiveTransforms`，`plugins` 不是 `TransformOptions` 的字段。

| 扩展点 | 触发时机 | 典型用途 |
|---|---|---|
| `nodeTransforms` 入场函数 | 进入节点 | 记录节点、改写 props、挂 PatchFlag |
| `nodeTransforms` 返回的退出函数 | 节点转换完成后 | 读取已生成的 codegenNode 做二次处理 |
| `transformText` | 进入文本或插值节点 | 合并相邻文本、标记文本动态性 |
| `transformExpression` | 处理表达式 | 前缀化 `_ctx`、收集依赖 |

真正的优化判定在这一段完成。编译器判断一个节点是不是静态，标准是整棵子树里没有动态绑定、没有指令、没有组件。满足条件的节点会被提升出渲染函数，只创建一次；事件处理函数会被放进 `_cache` 槽位，避免每次渲染都创建新函数。

## 第三段：codegen 拼出渲染函数

第三段把带标记的 AST 拼成字符串。看实验里那段混合模板的产物最能说明问题：

```js
import { createElementVNode as _createElementVNode, toDisplayString as _toDisplayString, normalizeClass as _normalizeClass, openBlock as _openBlock, createElementBlock as _createElementBlock } from "vue"

export function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("section", {
    class: _normalizeClass(_ctx.cls)
  }, [
    _cache[1] || (_cache[1] = _createElementVNode("h1", null, "static title", -1 /* CACHED */)),
    _createElementVNode("p", null, _toDisplayString(_ctx.dynamic), 1 /* TEXT */),
    _createElementVNode("button", {
      onClick: _cache[0] || (_cache[0] = (...args) => (_ctx.go && _ctx.go(...args)))
    }, "go")
  ], 2 /* CLASS */))
}
```

产物里有四个关键点。第一，`h1` 是纯静态节点，被放进 `_cache[1]`，标记为 `-1 /* CACHED */`，渲染时直接复用。第二，`p` 的插值只影响文本，标记 `1 /* TEXT */`，运行时 diff 只需要比较文本。第三，`button` 的点击处理函数被放进 `_cache[0]`，每次渲染不再新建函数，这直接决定了 memo 子组件会不会因为父级传函数而失效。第四，`section` 的 class 是动态的，标记 `2 /* CLASS */`，运行时只检查 class 一项。

产物长度 680 字节。关掉静态提升与事件缓存后，同一模板的产物是 592 字节。字节数反而变少，是因为提升后的写法要生成 `_cache[n] || (...)` 这样的包装代码，文本更长。这里要避免一个常见误判：产物字节数不等于运行时成本。提升版虽然代码更长，但运行时少创建了静态节点与处理函数，收益在执行阶段，不在下载阶段。

```mermaid
flowchart LR
    S[模板字符串] --> P[parse<br/>节点树 + loc]
    P --> T[transform<br/>指令转换 + PatchFlags + 提升]
    T --> C[codegen<br/>render 函数字符串]
    C --> R[运行时<br/>createElementBlock + patchFlag]
    R --> D[按需 diff<br/>只比较标记字段]
    T -.helpers/cache.-> C
```

## 第四段：运行时按约定解释标记

产物不是终点，运行时要能读懂它。渲染函数签名里的第二个参数 `_cache` 就是提升槽位，第一个参数 `_ctx` 是组件上下文。`createElementBlock` 接收的最后一个数字是 PatchFlag，运行时看到 `1` 就知道只需比较文本，看到 `2` 就知道只需比较 class，看到 `-1` 就知道这个节点被缓存、无需比较。

五种模板的标记分布：

| 模板 | 产物字节 | 缓存引用数 | 出现的标记 |
|---|---|---|---|
| `<div>hello</div>` | 197 | 0 | 无 |
| `<div :id="id" class="static">{{ msg }}</div>` | 351 | 0 | `TEXT, PROPS` |
| `<ul><li v-for ...>` | 572 | 0 | `TEXT`、`KEYED_FRAGMENT` |
| `v-if / v-else` 分支 | 588 | 0 | `TEXT`、`TEXT` |
| 混合模板 | 680 | 4 | `CACHED`、`TEXT`、`CLASS` |

`KEYED_FRAGMENT` 来自 `v-for` 的 `key`，运行时据此选择带 key 的 diff 路径，也就是最长递增子序列那一套算法。列表节点的文本仍是 `TEXT`，意味着每个列表项内部也只比较文本。两层标记叠加，才让列表更新不必走全量属性比较。

静态提升的开关对照：

| 模板 | hoist=false 字节 | hoist=true 字节 | hoist=true 缓存引用 |
|---|---|---|---|
| 混合模板 | 592 | 680 | 4 |
| 列表模板 | 572 | 572 | 0 |

列表模板在两种设置下完全一样，因为列表项里没有可提升的纯静态子树：每个 `li` 都带插值与动态 key，整棵子树都是动态的。这给出一条判据：静态提升只对真正静态的子树有效，把动态内容包一层也不会变成静态。

编译耗时测了二百次：纯文本模板平均 51.3 微秒，混合模板 205.6 微秒，列表模板 305.5 微秒。编译发生在构建期或组件首次加载时，这些数字只用于说明复杂度随节点数与指令数增长，不作为线上性能指标。

## 产物契约的边界

编译器与运行时之间靠一组约定协作：helper 函数名、block 调用顺序、PatchFlag 数值、cache 槽位编号。任何一侧改动都要另一侧配合，这就是 Vue 源码里 compiler 与 runtime 必须同版本发布的原因。

自定义转换要接入这条链路，正确的做法是在 transform 阶段注册 `nodeTransforms`，而不是改生成后的字符串。字符串改写绕过 AST 语义，很容易破坏 loc 与缓存编号的对应关系。实验里空数组的成因是 `plugins` 选项被忽略，而不是节点类型不匹配。

```js
// 只跑 baseParse + transform 观察自定义 nodeTransform 的访问顺序
const { baseParse, transform } = require('@vue/compiler-core');
const ast = baseParse('<div><span>x</span></div>', {});
const visited = [];
transform(ast, {
  hoistStatic: false,
  nodeTransforms: [
    (node) => {
      if (node.type === 1 /* ELEMENT */) visited.push(node.tag);
    },
  ],
});
console.log(visited); // ["div", "span"]
```

在 `nodeTransforms` 里返回退出函数能读到已经生成的 codegenNode，适合做基于 PatchFlag 的判断；入场函数则适合改 props 或拦截指令。两者的选择取决于要读的是原始节点还是转换后的节点。内置的 `transformElement` 本身也是这样工作的，它的退出函数有时被称为 postTransformElement，但那不是可注册的钩子名。

## API 速览

| API | 来源包 | 作用 |
|---|---|---|
| baseCompile | @vue/compiler-dom | 完整四段入口，返回 `{ ast, code, preamble, map }` |
| parse | @vue/compiler-dom | 只跑第一段，返回带 loc 的根节点 |
| transform | @vue/compiler-core | 只跑第二段，接收 `nodeTransforms` / `directiveTransforms` 选项 |
| generate | @vue/compiler-core | 只跑第三段，拼出渲染函数字符串 |
| baseParse | @vue/compiler-core | 平台无关的解析入口 |
| nodeTransforms 入场函数 | 自定义转换 | 进入节点时调用，可改节点属性 |
| transformElement 的退出函数 | 内置转换 | 元素转换完成后调用，可读 codegenNode |

| 常用选项 | 含义 |
|---|---|
| hoistStatic | 是否提升纯静态子树到渲染函数外 |
| cacheHandlers | 是否把事件处理函数缓存到 `_cache` |
| mode | module 时输出 import 语句，function 时输出独立函数 |
| nodeTransforms | `transform` 阶段的节点转换数组（不是 `plugins`） |

## Demo 简单示例

下面这段在 Node 里直接跑，依次观察 parse 的节点结构、codegen 的 PatchFlags 注释，以及静态提升开关的产物差异。依赖是 `@vue/compiler-dom` 3.5.47。

```js
const { baseCompile, parse } = require('@vue/compiler-dom');

const tpl = '<section :class="cls"><h1>static title</h1><p>{{ dynamic }}</p></section>';
const ast = parse(tpl, {});
console.log('root children:', ast.children.length); // 1

for (const hoist of [false, true]) {
  const r = baseCompile(tpl, { hoistStatic: hoist, cacheHandlers: hoist, mode: 'module' });
  const cached = (r.code.match(/_cache\[/g) || []).length;
  const flags = r.code.match(/\/\* [^*]+ \*\//g) || [];
  console.log('hoist=' + hoist, 'bytes=' + Buffer.byteLength(r.code),
    'cacheRefs=' + cached, 'flags=' + JSON.stringify(flags));
}
```

输出里 hoist 为 false 时没有缓存引用，产物更短；为 true 时出现 `_cache[0]` 与 `CACHED` 注释，产物更长但运行时少创建对象。`p` 节点上始终有 `TEXT` 标记，说明文本标记与提升是两项独立优化，关掉提升不影响它的运行时比较范围。把模板换成带 `v-for` 的列表，再观察 `KEYED_FRAGMENT` 标记的出现。

## 项目难点与解决方案

难点一：产物字节数上升，却说优化有效。静态提升把 592 字节变成 680 字节，看起来更差。解决方法是区分下载成本与执行成本：提升多出的字节是一次性的，省掉的是每次渲染重复创建静态节点与函数。对首屏体积极敏感的页面，可以把提升与代码分割配合，把大模板拆成异步块。

难点二：自定义转换访问不到元素节点。给 `transform` 传 `plugins` 不会报错，但 `TransformOptions` 没有这个字段，钩子一次都不会调用。解决方法是将访问函数放进 `nodeTransforms`，需要退出时机就返回一个函数；同包导入 parse 与 transform 仍然重要，但这次空数组与跨包常量无关。

难点三：PatchFlag 读出来是一堆数字，不知道对应什么语义。3.5 版本的产物保留了 `/* TEXT */` 这样的注释，直接读注释即可；压缩后的产物注释被去掉，才需要查数字常量表。排查线上问题时优先用未压缩的构建产物复现。

难点四：以为静态提升能优化所有节点。列表模板在开关两种设置下产物完全相同，因为动态子树不满足提升条件。解决方法是先检查模板里哪些子树真正没有动态绑定，再决定是否值得调整模板结构把静态部分抽出来。

难点五：编译产物与运行时版本不一致导致报未知 helper。升级编译器时没同步升级运行时，产物引用了运行时不存在的 helper。解决方法是把 Vue 全家桶锁在同一版本，升级时一起升，并在构建流水线上加一条版本一致性检查。

## 面试考点精讲

### 题目1：Vue3 的编译优化到底优化了什么

【标准答案】
① 优化的是运行时的比较范围，不是模板执行速度。编译器在转换阶段给每个节点打上 PatchFlag，运行时看到标记为文本的节点只比较文本，看到标记为 class 的节点只比较 class，跳过其余属性。实验里的混合模板产出 `TEXT`、`CLASS` 与 `CACHED` 三种标记，分别对应三种不同的跳过策略。
② 优化的是对象创建次数。纯静态子树被提升到渲染函数外，只创建一次；事件处理函数被放进 `_cache` 槽位，每次渲染复用同一个函数引用。这两项直接决定了组件更新时有多少子节点需要重新创建，也决定了传给 memo 子组件的 props 会不会因为函数引用变化而失效。
③ 优化的是 diff 路径选择。`v-for` 带 key 的列表被标记为 `KEYED_FRAGMENT`，运行时据此走带 key 的 diff，能用最长递增子序列减少移动次数；不带 key 时走另一条路径。编译器把选择提前做好，运行时不用每次重新判断。
④ 这些优化都有边界。列表模板在静态提升开关下的产物完全相同，因为动态子树不满足提升条件；纯文本模板没有任何标记，因为本来就没有属性可比。优化只在符合条件的节点上生效。

【场景延伸】
- 一个表格页每次勾选都要重画上千行，排查发现行模板里的事件处理函数是内联箭头函数，产物里没进 cache，每次渲染都是新引用，导致子组件 memo 失效。把处理函数改成模板里的方法引用后，产物出现 `_cache` 包装，行组件渲染次数明显下降。
- 一个营销落地页首屏体积紧张，关闭静态提升后产物小了几十字节，但交互时掉帧更明显。最后保留提升，把非首屏的模板拆成异步组件，体积与流畅度都照顾到。

【追问】
- 问：PatchFlag 是运行时算出来的还是编译期写死的？答：编译期写死，作为数字参数传给 `createElementBlock`，运行时读取并按位判断。这也是编译与运行时必须同版本的原因。
- 问：静态提升会不会让产物变大？答：会。提升后的写法要生成 `_cache[n] || (...)` 包装，字节数上升。省的是运行时重复创建，不是下载体积，两者要分开评估。
- 问：没有 key 的列表就没有优化吗？答：仍然有文本标记，但走的是不带 key 的 diff 路径，节点复用策略更保守，移动成本可能更高。带 key 不是可选装饰，而是路径选择的条件。

【易错】
把编译优化理解成「模板比手写渲染函数快」。两者最终都生成 JavaScript，手写渲染函数如果写对了 block 与标记，性能可以一样。编译器的价值是让普通开发者自动拿到这些优化，而不是突破运行时上限。另一个错误是用产物字节数衡量优化效果，提升会带来字节增加。

### 题目2：静态提升的边界在哪里，为什么有的模板开关后没变化

【标准答案】
① 静态提升只作用于整棵子树都没有动态绑定的节点。元素上有动态 props、插值、指令、组件中的任何一项，都不满足提升条件。列表模板的 `li` 里有插值和动态 key，整棵子树都是动态的，所以开关后产物字节数都是 572，缓存引用都是 0。
② 事件处理函数的缓存与静态节点提升是两项独立优化。混合模板里 `h1` 进了 `_cache[1]`，`onClick` 进了 `_cache[0]`，总共四个缓存引用。即使一个节点本身是动态的，只要它带着稳定的事件处理函数，函数仍可被缓存。
③ 提升位置在渲染函数之外。被提升的节点只创建一次，后续渲染直接复用。这意味着它不能绑定任何随渲染变化的上下文，编译器据此做判定。
④ 实际项目里想扩大提升范围，办法是把静态部分抽成独立子树，或者减少模板中不必要的动态绑定，而不是指望编译器识别更复杂的情况。

【场景延伸】
- 一个卡片组件里混着大段静态说明文字和少量动态数字，把说明文字抽成独立的静态子组件后，产物里出现了提升标记，更新时不再重建这段 DOM。
- 一个表单模板把 `v-model` 绑在每个字段上，字段标签虽然静态但和动态绑定混在同一个元素里，提升判定失败。把标签拆成相邻文本节点后才满足条件。

【追问】
- 问：提升的节点被修改了会怎样？答：正常路径下不会，提升的前提就是节点不含动态内容。如果通过 DOM API 直接改了它，下一次渲染复用时改动仍在，所以不建议在 Vue 管辖区外改这些节点。
- 问：缓存槽位编号会冲突吗？答：不会，编译器按遍历顺序分配，产物里的编号与运行时 `_cache` 数组下标一一对应，这是产物契约的一部分。
- 问：怎么确认某个模板有没有提升？答：看未压缩产物里有没有 `_cache[n] ||` 结构和 `CACHED` 注释，或者比较开关 `hoistStatic` 两次编译的结果。

【易错】
以为给静态文字加 `:key` 或 `v-bind` 空对象能触发提升。任何显式绑定都会让节点变成动态。另一个错误是把提升与 v-memo 混为一谈，前者是编译器自动做的子树复用，后者是开发者手动声明的跳过条件。

### 题目3：写一个自定义 nodeTransform 要注意什么

【标准答案】
① 注册位置必须是 `nodeTransforms`。`plugins` 不是 `TransformOptions` 的字段，传进去会被静默忽略，记录数组自然为空；把 `(node) => { ... }` 放进 `nodeTransforms` 后才会按访问顺序触发。跨包导入时从同一个包取 parse 与 transform 是好习惯，但不是这次空数组的原因。
② 要清楚入场与退出的时机。入场函数在进入节点时调用，适合改 props 和拦截指令；`transformElement` 返回的退出函数在节点转换完成后调用，能读到已经生成的 codegenNode 和 PatchFlag，适合做基于优化结果的判断。选错时机就看不到想要的字段。
③ 不要直接改生成后的字符串。字符串改写会破坏 loc 与缓存槽位的对应关系，导致报错位置错乱或缓存引用指向错误的节点。所有改写都应该在 AST 层完成，再由 codegen 统一生成。
④ 转换要能被关掉。把注册做成配置项，关闭时不挂进 `nodeTransforms` 数组，而不是在函数里判断开关。后者仍然要为每次遍历付一次调用成本。

【场景延伸】
- 一个内部规范检查转换要禁止模板里出现某类属性，实现成 `nodeTransforms` 里的入场函数，发现目标属性就报错并带上 `loc` 的行列信息，开发者能直接跳到问题位置。
- 一个国际化转换要把固定文案包上翻译函数，用 `nodeTransforms` 里的入场函数处理纯文本节点（`node.type === 2`），跳过插值节点，避免把动态表达式也包进去。

【追问】
- 问：自定义转换里能不能改 PatchFlag？答：可以在退出函数里操作 codegenNode，但要非常谨慎。PatchFlag 与运行时的比较逻辑绑定，改错会导致该更新的节点没更新。
- 问：编译耗时会不会被自定义转换拖慢？答：会。实验里不带自定义转换的列表模板二百次编译平均 305.5 微秒，每多一个节点转换就多一次调用。编译发生在构建期时影响有限，热更新频繁时要考虑。
- 问：怎么验证转换没有破坏产物？答：对同一模板跑开关该转换两次编译，对比产物字节数与缓存引用数，再用运行时测试覆盖模板涉及的所有交互路径。

【易错】
把 `plugins` 当成 `transform` 的选项，调试半天才发现钩子根本没进。另一个错误是在自定义转换里直接拼接 codegen 字符串，绕开 AST 语义，最后缓存编号对不上却很难定位。

## 参考文档

- Vue 3 官方仓库的 compiler-core 源码：https://github.com/vuejs/core/tree/main/packages/compiler-core
- Vue 3 官方仓库的 compiler-dom 源码：https://github.com/vuejs/core/tree/main/packages/compiler-dom
- Vue 3 官方文档关于模板编译的说明：https://vuejs.org/guide/extras/rendering-mechanism.html
- Vue 3 官方文档关于 PatchFlags 的说明：https://github.com/vuejs/core/blob/main/packages/shared/src/patchFlags.ts
- Vue 3 官方仓库的运行时核心源码：https://github.com/vuejs/core/tree/main/packages/runtime-core
- Babel 官方文档关于插件与 visitor 的说明：https://babeljs.io/docs/en/plugins
- Node.js 官方文档关于 performance 计时接口：https://nodejs.org/api/perf_hooks.html

## 总结

Vue3 的模板编译按四段理解才完整：parse 产出带位置的节点树，transform 把指令翻译成代码并打上 PatchFlag、做静态提升与事件缓存，codegen 拼出带 helper 与缓存槽位的渲染函数，运行时按标记决定比较范围。四段之间靠产物契约连接，所以编译器与运行时必须同版本。

实跑给出的关键对照：混合模板产物 680 字节、四个缓存引用，关掉提升后 592 字节、零缓存；列表模板在两种设置下都是 572 字节，因为动态子树不满足提升条件；标记分布随模板类型变化，`TEXT`、`CLASS`、`KEYED_FRAGMENT`、`CACHED` 各对应一种运行时策略；二百次编译的平均耗时从纯文本 51.3 微秒到列表 305.5 微秒。

两个判断要记住。第一，产物字节数上升不等于优化变差，提升换来的是执行阶段少创建对象，下载与执行要分开算。第二，优化只在满足条件的节点上生效，动态子树不会因为包一层就变静态。写自定义转换时用 `nodeTransforms`、在 AST 层改写，不碰生成后的字符串。
