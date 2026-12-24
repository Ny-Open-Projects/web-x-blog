# Batch 03 第一遍检查报告

> 审核范围：02-前端原理，5 篇
> 检查重点：技术正确性、事实正确性、表述严谨性
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 作用域链与闭包的本质 | 4 | 0 | 2 | 内存数字前后不一，验证脚本不能直接运行，另有一处机制表述错误 |
| 原型链与组合继承 | 3 | 0 | 3 | 寄生组合示例与定义不符，this 优先级表自相矛盾，组合判据写反 |
| 合成层与重排重绘的边界 | 2 | 1 | 5 | opacity 口径与绘制数据冲突，层压缩数字缺少可复核证据 |
| 浏览器渲染流水线与帧预算 | 3 | 1 | 4 | transform 流水线、线程归属和帧比例存在硬错 |
| 纯函数组合与不可变 | 3 | 1 | 1 | 生成器示例不可运行，冻结描述缺严格模式前提，中间数组数自相矛盾 |

## 逐篇明细

### 1. 作用域链与闭包的本质

#### [硬错] 同一文件内 1.00 MB 与 1.07 MB 增量互相矛盾
- 位置：L221、L253、L366、L452
- 原文：
  > L221：`| 只留 getName | 一个不读数组的闭包 | 4.07 MB | 1.00 MB |`
  > L253：`断开之前增量是 1.07 MB，把最后一个持有者置空并回收之后，增量回到 0.07 MB。`
  > L366：`实验里释放前堆增量是 1.07 MB，释放后回到 0.07 MB。`
  > L452：`堆增量从 1.07 MB 回到 0.07 MB。`
- 问题：表格给出基线 3.07 MB、只留 `getName` 时 4.07 MB，相对增量只能是 1.00 MB；L253/L366/L452 写成 1.07 MB，推回绝对堆用量是 4.14 MB，与表格冲突。
- 证据/复现：`/tmp/batch03_math.js` 输出：
  ```text
  table_only_getName_minus_baseline 1.00
  table_baseline_plus_1.00 4.07
  table_baseline_plus_1.07 4.14
  before_release_implied_by_L253 4.14
  ```
- 建议：统一为一个口径。若采用表格口径，把 L253/L366/L452 的 1.07 MB 改为 1.00 MB；若采用 1.07 MB，则同步修正 L221 的 4.07 MB 与纲要 L10 的 1.00 MB。

#### [硬错] `verify.js` 不能独立运行，且没有执行文中描述的“释放后再量一次”
- 位置：L281-L316、L318
- 原文：
  > L301：`// verify.js：验证某个闭包持有了多少内存，运行时加 --expose-gc`
  > L312：`const kept = measure('store kept', () => createStore({ rows: new Array(1 << 17).fill(0) }));`
  > L318：`把返回值释放后再量一次，两次的差就是这个闭包环境实际保住的字节数。`
- 问题：`store.js` 代码块的 `createStore` 既未 `module.exports`，`verify.js` 也未 `require`，独立运行必报 `ReferenceError`；并且代码只 `measure` 一次，之后写快照时 `kept` 仍被引用，没有第二次测量。
- 证据/复现：`/tmp/batch03_verify_missing.js` 复现原文依赖与调用，`node --expose-gc` 输出：
  ```text
  ReferenceError: createStore is not defined
  ```
- 建议：`store.js` 末尾加 `module.exports = { createStore };`，`verify.js` 加 `const { createStore } = require('./store');`；若保留“释放后再量一次”的表述，补上 `kept = null; measure('released', ...)` 的第二步。

#### [硬错] MB 换算除数写成 1048560，少 16 字节
- 位置：L309
- 原文：`console.log(label, (delta / 1048560).toFixed(2) + ' MB');`
- 问题：`1 MiB = 1024 × 1024 = 1048576` 字节，1048560 不是任何标准换算常量；与 L208 的 `1 << 17` 双精度数组（1048576 B）也不一致。
- 证据/复现：`/tmp/batch03_math.js` 输出：
  ```text
  double_bytes_exact 1048576
  one_MiB_bytes 1048576
  divisor_used_in_article 1048560
  ratio 1.000015
  ```
- 建议：改为 `1048576`，或直接用 `1024 * 1024` 避免魔数。

#### [硬错] `typeof` 对未声明变量返回 `undefined` 的原因表述错误
- 位置：L97
- 原文：`typeof 对未声明变量返回 undefined 是因为它走了全局对象查找的兜底路径`
- 问题：未声明标识符产生的是 unresolvable Reference，`typeof` 的 `"undefined"` 返回是规范对 unresolvable Reference 的特判，不是“全局对象查找兜底”；全局对象属性存在时读到的是属性值类型，不是统一返回 `"undefined"`。
- 证据/复现：MDN `typeof` 文档“Interaction with undeclared and uninitialized variables”明确：`typeof undeclaredVariable` 返回 `"undefined"`，而对同一块中 `let/const/class` 声明前使用会抛 `ReferenceError`（https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof）。
- 建议：改为“`typeof` 对不可解析的引用按规范返回 `'undefined'`；但绑定已存在且处于 TDZ 时仍抛 `ReferenceError`”。

#### [严谨性] “前两种方式做不到”实时同步，表述过度概括
- 位置：L192-L198
- 原文：`这是前两种方式做不到的，立即执行函数返回的对象如果要同步内部状态，只能暴露取值函数。`
- 问题：IIFE/CommonJS 也可以通过返回带 getter 的对象暴露实时值；准确差异是 ESM 导出的是绑定本身，而不是“前两种完全不能同步”。
- 建议：改为“ESM 的导入方直接拿到绑定，不需要显式 getter 或手动同步；IIFE/CommonJS 要暴露取值函数或 getter 才能达到类似效果”。

#### [严谨性] 出现跨篇引用
- 位置：L200
- 原文：`属于另一篇专门讲断开时机的文章，这里只交代机制。`
- 问题：本批要求单篇自洽，此处指向不存在的“另一篇”文章，属于机构化/跨篇残留。
- 建议：删除该句，或在本节用 1-2 句直接说明判断原则。

---

### 2. 原型链与组合继承

#### [硬错] `this` 规则表声称“按优先级排”，但显式绑定排在 `new` 之前
- 位置：L103-L111、L335
- 原文：
  > L103：`规则按优先级排：`
  > L107：`| 显式绑定 | call、apply、bind | 传入的对象 |`
  > L108：`| new 绑定 | new Fn() | 新建的对象 |`
  > L335：`答：new 优先。用 new 调用一个绑定过的函数，this 指向新建的对象。`
- 问题：表中顺序把显式绑定置于 `new` 之前，与 L335 的“new 优先”以及实际行为冲突。
- 证据/复现：`/tmp/batch03_proto.js` 输出：
  ```text
  bind then call bind
  new bound new true
  ```
- 建议：把 `new` 绑定行移到显式绑定之前，并明确箭头函数不参与该优先级链。

#### [硬错] “寄生组合”代码实际是寄生构造函数模式，实例不 `instanceof` 子类
- 位置：L76-L78、L308
- 原文：
  > L78：`function parasitic(name) { const dog = Object.create(comboProto); FnAnimal.call(dog, name); return dog; }`
  > L308：`用 Object.create 直接以父类的原型造一个对象作为子类的原型，再在构造函数里用 call 借用父类的构造逻辑。`
- 问题：代码在构造函数里造对象并返回，既没有设置 `parasitic.prototype`，也没有用 `FnAnimal.call(this)`；因此 `new parasitic()` 的实例不是 `parasitic` 的实例，`constructor` 也不是 `parasitic`，与 L308 定义和标题“寄生组合继承”不符。
- 证据/复现：`/tmp/batch03_proto.js` 输出：
  ```text
  p instanceof FnAnimal true
  p instanceof parasitic false
  p.constructor.name FnAnimal
  parasitic.prototype keys []
  ```
- 建议：改为标准寄生组合写法：`function Parasitic(name){ FnAnimal.call(this, name); }`；`Parasitic.prototype = Object.create(FnAnimal.prototype); Parasitic.prototype.constructor = Parasitic;`，并把方法放到该原型上。

#### [硬错] 组合判据写反：把“有什么”判成了“用继承”
- 位置：L190-L192
- 原文：
  > L190：`继承表达的是「是什么」，组合表达的是「有什么」。`
  > L192：`当关系是后者时用继承，会出现两个信号：……`
- 问题：“后者”指“有什么/组合”，却说“用继承”，与上一句和 L198 表格（`用组合：对象具备某些能力`）完全相反。
- 建议：改成“当关系是后者却用了继承，会出现两个信号”或“当关系是后者时应使用组合”。

#### [严谨性] “修法有三种”与表格/验证数量不一致
- 位置：L125-L131、L324
- 原文：
  > L125：`修法有三种，容器里验证了后两种：`
  > L129-L131：表格只有箭头包一层、`bind` 两行。
  > L324：`三种修法：……容器里前两种都验证有效`
- 问题：三种修法在 L324 才列全；L125 说“验证了后两种”时读者只能看到两种，表格也未体现“实例箭头函数属性”这一种。
- 建议：在 L125 的表格补第三行，或把 L125 改成“常见修法有两种，L324 再给出第三种”。

#### [严谨性] Demo 片段直接使用未定义的 `bus` 与 `obj`
- 位置：L236、L245
- 原文：
  > L236：`bus.on('click', () => page.onClick());`
  > L245：`let o = Object.getPrototypeOf(obj); const chain = [];`
- 问题：片段标为“Demo 简单示例”，但 `bus`、`obj` 均未定义，复制运行会直接 `ReferenceError`。
- 建议：补 `const bus = { on() {} };`、给出 `obj` 的定义，或明确标注为伪代码片段。

#### [严谨性] `in` 为 `false` 的说法对私有字段有歧义
- 位置：L150、L345
- 原文：`Object.keys 为空，in 为 false，序列化不含`
- 问题：若指 `'#x' in o`，结果是 `false` 但字符串键不是私有字段；若指私有字段语法 `#x in o`，在类外是 `SyntaxError`，不是 `false`。
- 建议：写清是字符串键检查，并补充“类外不能用 `#x in o` 语法检查”。

---

### 3. 合成层与重排重绘的边界

#### [硬错] `opacity` 是否重绘自相矛盾
- 位置：L24-L29、L51-L55
- 原文：
  > L29：`| transform、opacity | 没变 | 合成 | 两者都不 |`
  > L53：`| 每帧改 opacity | 1 | 0.34 毫秒 | 60 次 6.79 毫秒 | 258 | 11.01 毫秒 |`
  > L55：`透明度介于两者之间，浏览器在部分帧上重绘了若干卡片`
- 问题：表格断言 `opacity` 不触发布局与绘制，但同一篇的追踪数据给出 258 次绘制，并解释“部分帧重绘”。两者不能同时成立。
- 证据/复现：同一文件内数字可直接判定；`/tmp/batch03_math.js` 输出 `opacity_paint_ratio 14.19`（3660/258），说明作者确实把它当成“有绘制但更少”。
- 建议：把 L29 拆成“元素在独立合成层时：`transform/opacity` 不触发布局与绘制；否则可能重绘所在层”，并与 L53-L55 统一。

#### [硬错] 流程图把“transform 改动只到这里”画成流向绘制
- 位置：L59-L72
- 原文：
  > L71：`style -->|"transform 改动只到这里"| paint`
- 问题：文字说 `transform` 只到样式/合成，图中边却从“样式计算”指向“绘制指令”，且没有从样式/合成线程直达合成的边，读者会被误导为 `transform` 仍需绘制。
- 建议：改为 `style -->|"transform 动画可跳过布局与绘制"| comp`，或新增直接到合成阶段的边并删除该错误标注。

#### [存疑] 24 层“重叠压缩”结论缺少可复核层树证据
- 位置：L93-L98
- 原文：
  > L93：`| 二十个父容器带 will-change，每个里二十个带层子元素 | 24 | 22 | 7.29 MB |`
  > L98：`实际只有 24 层……二十个子元素被压进父层，总共二十个父层加四个基础层。`
- 问题：层数、像素存储与“重叠压缩”高度依赖 Chromium 版本、层树事件字段和具体 DOM/CSS；文中只给汇总值，未给 `LayerTree.layerTreeDidChange` 原始层列表或触发压缩的判定条件来源。
- 建议：补充层树原始字段（层 id、父层、`drawsContent`、宽高）或标注“该数字需二次复核，依实现而定”。

#### [严谨性] “独立成层元素改动不碰主线程布局与绘制”过度概括
- 位置：L6
- 原文：`独立成层的元素由合成线程单独处理，改动不碰主线程的布局与绘制`
- 问题：只有 `transform/opacity` 等合成线程可处理的属性变化才能跳过布局/绘制；成层元素的内容、尺寸或样式变化仍会走主线程。
- 建议：限定为“对已提升层的 `transform/opacity` 动画，通常不触发布局与绘制”。

#### [严谨性] “有深度，必须单独合成”不适配零深度变换
- 位置：L80
- 原文：`| 三维变换 | translate3d、rotateY、translateZ | 有深度，必须单独合成 |`
- 问题：`translateZ(0)` 深度为零，文中 L92 也用它做提升手段，说明触发点是 3D 变换上下文/强制提升，而不是“有深度”。
- 建议：改为“使用 3D 变换函数会创建合成上下文（即使 `translateZ(0)` 也常被用于强制提升）”。

#### [严谨性] “有滚动条的容器”作为成层条件过于绝对
- 位置：L84-L85
- 原文：`| 滚动容器 | 有滚动条的容器 | 滚动偏移由合成线程处理 |`
- 问题：并非所有带滚动条容器都会独立成层；是否合成依赖内容、滚动机制与浏览器策略。
- 建议：改成“部分滚动容器会被合成，以便合成线程处理滚动偏移”。

#### [严谨性] `contain` 笼统写成固定定位包含块触发条件
- 位置：L147、L168-L175
- 原文：L147 写 `contain`；L174 写 `contain: paint`。
- 问题：正文与表格口径不一致，应明确是 `contain: paint`/`contain: layout` 等具体值建立包含块，而不是所有 `contain` 值。
- 建议：正文改为 `contain: paint`（或按规范列出具体值），与表格统一。

#### [严谨性] “至少提前一帧”和“强制成层”表述偏绝对
- 位置：L333-L334
- 原文：
  > L333：`至少提前一帧，让浏览器有时间成层与光栅化。`
  > L334：`效果相近，都是强制成层。`
- 问题：`will-change` 是提示而非保证；“同一回调里加上必然顿”“至少一帧”是经验建议，不是规范硬约束。
- 建议：改为“建议提前若干毫秒/一帧；浏览器可能忽略该提示，`translateZ(0)` 是更强制的 hack”。

---

### 4. 浏览器渲染流水线与帧预算

#### [硬错] `transform` 是否跳过样式计算自相矛盾
- 位置：L31、L37-L38、L284、L290
- 原文：
  > L31：`改 transform 只触发合成，前三段都跳过。`
  > L38：`| 改 transform | 要 | 不要 | 不要 | 要 |`
  > L284：`元素改 transform 时流水线只走样式计算与合成两段`
  > L290：`transform 仍然要过样式计算，这一步省不掉`
- 问题：L31 说样式也跳过，L38/L284/L290 都说样式计算仍要执行；同一文档冲突。
- 建议：统一为“脚本改 inline `transform` 时要样式计算，但不布局、不绘制；合成线程上的动画可跳过主线程样式计算”。

#### [硬错] 把 Worker 归入“挪到合成线程”的手段
- 位置：L69
- 原文：`把工作从主线程挪到合成线程的手段有三个：用 transform 与 opacity 做动画，用能在合成线程上处理的属性，以及把纯计算放进 Worker。`
- 问题：Worker 是独立工作线程，不参与合成，也不能把任务交到合成线程；这属于“挪离主线程”，不是“挪到合成线程”。
- 建议：拆成两类：① 合成线程：`transform/opacity` 等；② 其他线程/离线：Worker、预计算、缓存。

#### [硬错] “一半的帧到 50 毫秒”与表格计数不符
- 位置：L9、L132、L340
- 原文：
  > L132：`| 40 毫秒 | 40.3 | 33.4 | 50.0 | 0 | 69 | 50 |`
  > L340：`忙等 40 毫秒时一半的帧到 50 毫秒，是三个刷新周期。`
- 问题：表头说明记录 120 帧，50 帧落在“42 以上”桶，占 41.7%，不是一半；69 帧落在 25-42 桶。
- 证据/复现：`/tmp/batch03_math.js` 输出：
  ```text
  ratio_50_of_120 41.7%
  implied_avg_69x33.4_50x50_over_119 40.37
  ```
- 建议：改为“50/120 帧（约 41.7%）到 50.0 毫秒，其余多数在 33.4 毫秒附近”。

#### [存疑] `opacity` “绘制不要”与合成层篇的 258 次绘制冲突
- 位置：L37-L40、L299
- 原文：
  > L37：`| 改 opacity | 要 | 不要 | 不要 | 要 |`
  > L299：`透明度作用在绘制结果之上，由合成线程应用，不改变布局。`
- 问题：同批文件《合成层与重排重绘的边界》L53-L55 给出 60 帧中 `opacity` 触发 258 次绘制，并解释“部分帧重绘”。两篇口径不一致，缺少“是否在独立层”的统一前提。
- 建议：两篇统一为“在独立合成层上通常不重绘；否则会重绘所在层”，并注明实验条件。

#### [严谨性] 光栅化线程归属前后不一
- 位置：L60、L67
- 原文：
  > L60：`把这些层按变换矩阵摆好、光栅化、拼成一张图交给屏幕`
  > L67：`| 光栅化 | 光栅线程 | 新区域来不及画出来，露出空白 |`
- 问题：L60 把光栅化归给合成线程，L67 又归给光栅线程。
- 建议：L60 改为“合成线程负责层的变换与提交，光栅线程负责生成像素”。

#### [严谨性] “大多数屏幕每 16.7 毫秒刷新一次”过于绝对
- 位置：L123
- 原文：`大多数屏幕每 16.7 毫秒刷新一次，这是一帧的时间上限。`
- 问题：16.7 ms 对应 60 Hz；高刷新率屏已很常见，应写成实验口径而非普遍事实。
- 建议：改为“本文实验按 60 Hz 计算，帧间隔约 16.7 ms；高刷屏换算为 1000/刷新率”。

#### [严谨性] “主线程被卡住时滚动还能动”无条件化
- 位置：L354
- 原文：`能，滚动偏移由合成线程处理。这也是为什么卡顿时滚动仍然流畅，但点击没有反应。`
- 问题：只有已提交层且未绑定阻塞式主线程滚动事件时，合成线程滚动才可继续；`preventDefault` 的 wheel/touch 监听会阻塞。
- 建议：补充前提“前提是滚动由合成线程接管且主线程事件处理器未阻塞”。

#### [严谨性] `offsetHeight` 读取并非总触发强制同步布局
- 位置：L202
- 原文：`| offsetHeight | 属性 | 读取触发强制同步布局 |`
- 问题：只有存在未处理的样式/布局失效时，读取才会强制同步布局；无脏节点时只是返回已有布局值。
- 建议：改为“读取前若布局脏，会触发强制同步布局”。

---

### 5. 纯函数组合与不可变

#### [硬错] 生成器串联示例引用未定义函数，不能直接运行
- 位置：L166-L168
- 原文：
  > L168：`const piped = a => Array.from(plusOne(dropMultipleOfFour(triple(keepEven(a)))));`
- 问题：本代码块只定义了 `keepEven` 与 `triple`，`plusOne` 和 `dropMultipleOfFour` 全篇未定义；运行即 `ReferenceError`。
- 证据/复现：`/tmp/batch03_functional.js` 复现 L166-L168 输出：
  ```text
  generator snippet error: ReferenceError: plusOne is not defined
  ```
- 建议：补上 `function* dropMultipleOfFour(a) { for (const x of a) if (x % 4 !== 0) yield x; }` 与 `function* plusOne(a) { for (const x of a) yield x + 1; }`，或删除该片段。

#### [硬错] “冻结后改顶层属性会抛错”缺严格模式前提
- 位置：L185、L189、L191
- 原文：
  > L185：`冻结一个三层嵌套的对象之后，改顶层的属性会抛错，但改第三层的属性成功了`
  > L191：`| 冻结数组后 push | 抛 TypeError |`
- 问题：非严格模式下对冻结普通对象赋值是静默失败，不抛错；只有严格模式才抛 `TypeError`。数组 `push` 因内置方法自身严格而抛错，不能推广到普通属性赋值。
- 证据/复现：`/tmp/batch03_functional.js` 输出：
  ```text
  sloppy top-level assign: 1
  strict top-level assign threw: TypeError: Cannot assign to read only property 'a' of object '#<Object>'
  nested assign: 9
  frozen push threw: TypeError: Cannot add property 0, object is not extensible
  ```
- 建议：表格增加“模式”列，写明“普通属性赋值：非严格静默失败/严格抛错；数组 `push`：抛错”。

#### [硬错] 四步链式的中间数组数量自相矛盾
- 位置：L128、L154
- 原文：
  > L128：`每一步都返回一个新数组，四步就是四个中间数组。`
  > L154：`| 链式 | 四次 | 三个 | 高，每步一行 |`
- 问题：`filter→map→filter→map` 产生 4 个新数组，其中最后一步是结果，不是中间集合；所以中间数组应为 3 个。同一文件给出 4 与 3 两个数字。
- 证据/复现：`/tmp/batch03_math.js` 输出：
  ```text
  chain_intermediate_tables 4 result 1 intermediates 3
  ```
- 建议：L128 改为“四步产生四个新数组，其中三个是中间数组，最后一个是结果”。

#### [存疑] “冻结之后属性访问会走更慢路径”缺少证据
- 位置：L193
- 原文：`而且冻结之后对象的形状不能再变，引擎对它的属性访问会走更慢的路径。`
- 问题：该结论依赖具体引擎与版本；现代 V8 对冻结/常量形状的对象的内联合属性访问未必更慢，文中未给基准脚本或权威出处。
- 建议：补 `/tmp` 基准脚本与引擎版本，或改为中性的“冻结会限制形状变化，性能影响需实测”。

#### [严谨性] `curried` 用 `f.length` 判定收齐参数，边界不完整
- 位置：L56
- 原文：`const curried = f => function c(...a) { return a.length >= f.length ? f(...a) : (...b) => c(...a, ...b); };`
- 问题：`f.length` 不计 rest 参数、默认参数，且对变参函数会误判收齐时机；文章把它作为通用柯里化实现。
- 建议：限定“仅适用于固定参数个数的普通函数”，或提供显式 `arity` 参数。
