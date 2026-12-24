# REPORT-P4-DOUBTS-83：P4 存疑逐条裁决 第八十三批（g160）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g160 共 **9 条**存疑，指向 `01-语言与基础/` 下的 JS 主题卡：JS-093、JS-064、JS-065、JS-127、JS-082、JS-069、JS-070、JS-080、JS-116、JS-117、JS-067、JS-068、JS-104，另有 1 条「本组题面」条目；组文件 `groups/g160.txt` 共 40 张卡。
- 逐条读卡裁决：**修复 4 张**（JS-093、JS-067、JS-068、JS-070）；**不改维持 8 张**（JS-064、065、069、104、116、117、127 共 7 张 + 「本组题面」条目 1 条）；**台账滞后 2 条**（JS-080、JS-082 卡片已被物理删除，无卡可修）。
- 冒烟采用**从卡片实抽代码块执行**（`/tmp/tg160.mjs`，JS 块用 AsyncFunction 注入 stub），覆盖本批 8 张可执行卡，ESM 三卡（JS-064/065/127）因静态 `import` 离线不可加载，记 EXT。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| JS-093 | **答文与代码块注释自相矛盾**：答文第 4 条写「自引用 thenable 会触发原生 Promise 的死循环保护，reject 一个 TypeError」，而代码块注释明确写「循环保护只认『Promise 把自己 resolve 给自己』这一种」「自引用的 thenable 没有任何保护……微任务被吃光，页面直接卡死」——原生 Promise 只对**自身 resolve 自己**触发 TypeError 保护，thenable 在 `then` 里 resolve 自己会无限展开、微任务被吃光，无任何保护。→ 答文第 4 条改为「死循环保护只认『Promise 把自己 resolve 给自己』这一种：会 reject 一个 TypeError；**自引用的 thenable（then 里 resolve 自己）没有任何保护**，会无限展开吃光微任务、页面直接卡死」，与代码块注释及实现一致 |
| JS-067 | **浅拷贝漏掉可枚举 Symbol 键**：`Object.keys` 只返回自有可枚举**字符串**键，自有可枚举的 Symbol 键被丢弃——与答文并列的内置方案 `Object.assign` / `{...obj}`（两者都会拷贝 Symbol 键）并不等价。→ 答文「手写要点」补「含可枚举的 Symbol 键——`Object.keys` 只返回字符串键，要用 `Object.getOwnPropertySymbols` 补齐」；实现补 `Object.getOwnPropertySymbols` + `propertyIsEnumerable` 过滤循环 |
| JS-068 | **二进制数据被拷坏**：`Object.create(Object.getPrototypeOf(value))` 对 TypedArray 得到的是**没有内部槽的伪对象**——`instanceof` 虽为 true，但读 `length`（继承自 TypedArray.prototype 的 getter）直接抛 TypeError，索引写入也只是普通属性，ArrayBuffer 同理被拷成空壳普通对象。**属性描述符不保留**：`clone[key] = ...` 会把 getter **求值**成普通值（访问器语义丢失）。→ 新增 `ArrayBuffer`（`slice(0)`）/ `DataView`（按 byteOffset+byteLength 重建）/ `TypedArray`（`new value.constructor(value)`）三个分支；改用 `getOwnPropertyDescriptors` + `Reflect.ownKeys` + `Object.defineProperty` 拷贝以保留描述符且不求值访问器；答文补「ArrayBuffer/TypedArray/DataView 要单独处理」「属性描述符要保留：访问器不能被求值」两条 |
| JS-070 | **尾沿补执行用了过期参数**：尾沿定时器里 `fn.apply(this, args)` 捕获的是**被压下的第一次调用**的参数，不是最后一次——滚动/拖拽类回调（带位置参数）会拿到过期值。→ 新增 `lastArgs` / `lastThis` 记录最近一次调用，尾沿改为 `fn.apply(lastThis, lastArgs)`；答文补「尾沿补执行用的是最后一次调用的参数」 |

## 3. 不改 / 台账滞后（9 条）

| 卡片 | 裁决 |
|---|---|
| JS-064 | **工具限制（EXT）**：示例拆块后为 ESM（`import` / `await import`），离线实跑器加载不了；已逐行核对 `export` 形态（默认/命名/重命名/命名空间/副作用导入）与 live binding 说明，代码本身无误。不改 |
| JS-065 | **工具限制（EXT）**：示例为 `.cjs` / `.mjs` 双模块，依赖 `require` / `import` 互操作，离线不可跑；CJS 值拷贝 vs ESM live binding 的对照与答文一致。不改 |
| JS-127 | **工具限制（EXT）**：示例为 ESM 模块 + `package.json` 片段，同上不可离线跑；tree-shaking 破坏写法与 `sideEffects` / `/*#__PURE__*/` 说明与答文一致。不改 |
| JS-069 | 防抖实现与答文一致：非 leading 模式的尾沿用最后一次调用的 `args`（闭包参数每次调用重新创建），leading 模式首次立即执行后静默，`cancel` 清空定时器。冒烟回归通过。不改 |
| JS-104 | 台账提示「异步管道的初始值是 `null`，第一环本来就不接收参数」——代码块注释已写明「`pipeAsync` 返回的是函数，要传初始值」，第一环 `() => Promise.resolve('user-1')` 不接收参数，与初始值 `null` 自洽，不构成口径冲突。不改 |
| JS-116 | cookie 封装与答文自洽：`get` 按前缀匹配并对 value 里的编码 `=` 正确切分、`remove` 用 `days:-1` 过期且 domain/path 可覆盖、默认 `Secure` + `SameSite=Lax`，并已说明 HttpOnly 需服务端设置。冒烟回归通过。不改 |
| JS-117 | IndexedDB 封装与答文自洽：open 三件套、request 包 Promise、事务在创建时声明读写模式，冒烟用内存桩跑通 put/get/getAll/delete。不改 |
| 本组题面 | 题面含破折号 3 张属排版既有风格；跨卡引用（JS-064 → JS-066、JS-072 → JS-025）经全组 `JS-xxx` 引用扫描**无悬空**（JS-129 等引用均存在）。**代码块后的空章节标题残留**（JS-063、066、072、080、095、102、108、114）按台账归属**收尾的尾部章节残留清理**任务处理，本批不改，避免与收尾 worker 并行改同一文件；其中 JS-066、072、080、114 卡片已不存在，残留实际只落在 JS-063、JS-095、JS-102、JS-108 四张上 |
| JS-080 | **台账滞后**：卡片不存在，`git log --diff-filter=D` 确认已在去重提交 `31d37eacd` 中物理删除，无卡可修 |
| JS-082 | **台账滞后**：卡片不存在（同上，去重提交 `31d37eacd` 物理删除），无卡可修 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g160.txt` → `touched 4 blocks 4 fails 0`。
- **实抽代码冒烟**（`/tmp/tg160.mjs`）：JS-093（thenable 展开 42、状态锁定只取第一次、then 内抛错被捕获、Promise 自引用 reject TypeError）；JS-067（Symbol 键被复制且与 `{...obj}` 等价、数组保持数组、不复制原型继承属性）；JS-068（循环引用、深层独立、Date/RegExp/Map/Set、Symbol 键、**访问器零求值且 getter 原样保留**、TypedArray 保持类型且 length 可读且为独立副本、ArrayBuffer 独立副本）；JS-070（首沿立即执行、尾沿补执行且**参数为最后一次调用**）；回归 JS-069（防抖只执行最后一次）、JS-104（pipe/compose 结果、异步管道串行传值）、JS-116（cookie 编解码/Secure/SameSite）、JS-117（IndexedDB 增删查）→ `ALL OK (8 cards)`。
- 冒烟中出现的 2 处断言失败均为**测试脚本自身写错**（JS-093 微任务未等待、JS-067 把浅拷贝的「共享嵌套引用」写成不共享），已按卡片实际语义修正断言，未改卡片。
