# Batch 05 第一遍检查报告
> 审核范围：03-编译与JS超集，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---:|---:|---:|---|
| 1. 深入前端-编译与JS超集-TypeScript的类型系统.md | 1 | 0 | 0 | 1 处函数型变术语硬错，需修 |
| 2. 深入前端-编译与JS超集-Vite开发态ESBuild与生产态Rollup的双引擎设计.md | 0 | 1 | 2 | 无硬错；启动耗时口径与课堂用语需收敛 |
| 3. 深入前端-编译与JS超集-Vite插件钩子与配置解析的实现.md | 2 | 0 | 3 | 体积单位与错误归因硬错，需修 |
| 4. 深入前端-编译与JS超集-Webpack5产物命名缓存策略与分包优化.md | 2 | 0 | 1 | dev contenthash 与 runtime 口径硬错，需修 |
| 5. 深入前端-编译与JS超集-Webpack5插件与Loader的钩子机制与自定义实现.md | 3 | 0 | 2 | 钩子名、状态层级、loaderUtils 归因硬错，需修 |

补充核对：五篇代码围栏均闭合，均有语言标注；均只有 1 个 H1，未发现标题跳级。未检出跨文件魔数 `1048560`。TS 文的 `1077/633≈1.70`、`520/210≈2.48` 与文中“1.7 倍 / 2.5 倍”自洽，绝对毫秒数缺少生成脚本与机器口径，未据此判错。

## 逐篇明细

### 1. 深入前端-编译与JS超集-TypeScript的类型系统.md

#### [硬错] 把 strictFunctionTypes 后的参数检查称为“反向协变”
- 位置：L282
- 原文：> ④ 判定的方向是「值能否赋给目标」，源类型可以比目标类型多成员，反过来不行。函数参数是例外，参数位置是反向的，这叫双变，开 `strictFunctionTypes` 之后变成反向协变。这个细节属于编译开关的话题，这里只需要知道有这回事。
- 问题：`strictFunctionTypes` 开启后，函数类型参数按**逆变（contravariant）**检查，不是“反向协变”。“双变（bivariance）”主要描述方法声明等仍保持宽松的场景；把两者混称会误导面试答案。
- 证据/复现：用 TypeScript 5.6.3、`strict: true` 编译 `type Fn<T>=(x:T)=>void; declare let fAnimal:Fn<Animal>; declare let fDog:Fn<Dog>; fAnimal=fDog;`，输出：`TS2322 Type 'Fn<Dog>' is not assignable to type 'Fn<Animal>'. Property 'bark' is missing in type 'Animal' but required in type 'Dog'.` 即参数逆变方向。
- 建议：改为“未开启时函数参数存在双变宽松；开启 `strictFunctionTypes` 后函数类型参数按逆变检查；方法声明仍可能保持双变”。

### 2. 深入前端-编译与JS超集-Vite开发态ESBuild与生产态Rollup的双引擎设计.md

#### [存疑] “快一到两个数量级”缺少可证伪基准
- 位置：L99
- 原文：> | 速度 | 极快，比 Rollup 快一到两个数量级 | 慢，但可接受 |
- 问题：数量级是明确数字口径，但文中未给基准版本、机器、样本、构建模式与测量方法；esbuild 与 Rollup 的对比也不能笼统等同于 Vite 生产全流程。
- 证据/复现：无法据本文复现；需提供至少一组同项目、同机器、同配置的 `vite build` 与 `rollup` 构建耗时数据，或删除数量级表述。
- 建议：改成“esbuild 的单文件转译通常显著快于 JS 实现，但生产构建总耗时取决于插件链、分包与压缩，不能直接用数量级概括”。

#### [严谨性] 冷启动“几百毫秒/与规模解耦”与后文自设边界冲突
- 位置：L63、L270、L272、L280
- 原文：> L63 一万个模块的项目和一百个模块的项目，冷启动都是几百毫秒，因为谁都没被编译。
- 问题：同一文后文又写“预构建仍要扫一遍 `node_modules`，这部分冷启动成本没有消失”，并在场景延伸里写 monorepo 冷启动“退回秒级”。前文“谁都没被编译”“都是几百毫秒”属于绝对化，且与后文口径冲突。
- 证据/复现：文内自证冲突；未提供十/百模块项目的冷启动测量脚本与环境，无法支撑固定毫秒数。
- 建议：统一为“业务源码不做全量预编译，启动耗时主要与依赖预构建、文件监听和插件初始化相关；规模增长会弱相关甚至退化为秒级”。

#### [严谨性] 课堂/讲师用语残留
- 位置：L3、L31、L69、L94、L126、L130、L151、L155、L375、L385
- 原文：> 课时里讲师把三个问题标成「面到构建工具一定会问」……
- 问题：多处“课时/讲师/本节”属于课堂语境残留，不符合独立技术文章口径。
- 证据/复现：全文关键词检索命中上述行。
- 建议：改为“常见面试问题”“官方资料指出”“演示项目中”等中性表述。

### 3. 深入前端-编译与JS超集-Vite插件钩子与配置解析的实现.md

#### [硬错] 用 `length` 统计并标为 bytes，非 ASCII 内容下错误
- 位置：L136、L138、L148、L245、L246、L258
- 原文：> L136 `return \`| ${fileName} | ${asset.type} | ${size} |\``；L138 `const md = ['| 文件 | 类型 | 字节 |', ...]`；L246 `return \`- ${name} (${item.type}, ${size} bytes)\``
- 问题：`string.length` 返回 UTF-16 code unit 数，`Uint8Array.length` 才是字节数；把 chunk 的 `code.length` 直接标成“字节 / bytes”在中文或 emoji 产物内容中会低估。
- 证据/复现：`node -e "console.log({jsLength:'中文'.length, bytes:Buffer.byteLength('中文')})"` 输出 `{ jsLength: 2, bytes: 6 }`。按文中 Vite 插件示例实跑，`build-stats.md` 输出类似 `- assets/index-DMFJ8ebc.js (chunk, 729 bytes)`，但该数字来自 `code.length`。
- 建议：统一用 `Buffer.byteLength(String(sourceOrCode), 'utf8')` 或对 `Uint8Array` 使用 `.byteLength`，并把列名改为“字节”；若只想统计字符数，列名改为“字符数”。

#### [硬错] 把 `Expected "from" but found "import"` 归因于插件对象格式/钩子签名
- 位置：L151、L276
- 原文：> L151 插件配置写错导致 `Expected "from" but found "import"` 构建失败。这类错误通常出在插件返回的对象格式不对，或钩子签名写错……
- 问题：该文案是 esbuild/Rollup 解析 JavaScript 源码时的语法错误，典型来源是插件 `transform` 返回了非法代码或源码本身 import 语法写错，不是“插件对象格式不对”或“钩子签名写错”的通常表现。
- 证据/复现：用文中依赖链里的 esbuild 解析 `import { a } import "./b"`，报错：`Expected "from" but found "import" @1:13`。
- 建议：改为“先看报错处的源码/插件 `transform` 返回值是否是合法 ESM；插件对象或钩子签名错误通常表现为 `name` 缺失、钩子非函数或配置校验错误”。

#### [严谨性] 构建统计“列出所有产物”与实测不符
- 位置：L258
- 原文：> 构建结束后根目录生成构建统计文件，列出所有产物。
- 问题：在 Vite 5 的最小项目中按文中插件实跑，`generateBundle` 收到的 `bundle` 只含 JS chunk，统计文件没有 `index.html`，因此“所有产物”过度概括。
- 证据/复现：Vite 5.4.21 构建输出含 `dist/index.html` 与 `dist/assets/index-*.js`，但生成的 `build-stats.md` 只有 `- assets/index-DMFJ8ebc.js (chunk, 729 bytes)`。
- 建议：改为“列出 `generateBundle` 收到的 bundle 产物；HTML 等由 Vite 单独处理的资源需另行统计或调整钩子顺序”。

#### [严谨性] 验证与边界后出现孤立追问，结构错乱
- 位置：L413-L420
- 原文：> L418 【追问】预构建的缓存失效依据有哪几项，为什么只改 `vite.config.js` 里的 `define` 也会触发重建
- 问题：该行夹在“验证与边界”与“参考文档”之间，没有答案、没有标题层级，属于孤立段落；答案虽散见 L395/L404，但结构上游离。
- 证据/复现：结构检查显示标题无跳级，但 L418 不在“面试考点精讲”章节内。
- 建议：删除该行，或移回“题目四”的【追问】并补完整答案。

#### [严谨性] 课堂用语与模板评分残留
- 位置：L3、L22、L29、L74、L121、L151、L155、L415、L417、L434
- 原文：> L434 相关度：94%。是否需要继续：否。代码是否可运行：是。
- 问题：“课时演示”及文末评分/是否继续字段是课堂或流水线模板残留。
- 证据/复现：全文关键词检索命中上述行。
- 建议：删除文末评分行，把“课时演示”改为“示例项目/最小复现”。

### 4. 深入前端-编译与JS超集-Webpack5产物命名缓存策略与分包优化.md

#### [硬错] “开发模式下 contenthash 内容每次都不同”不成立
- 位置：L62、L304
- 原文：> L62 `[contenthash]` 在开发模式下通常看不出效果，因为 `mode: 'development'` 下产物不做压缩且包含 eval 包裹，内容每次都不同。
- 问题：development 模式默认不压缩且常用 eval devtool，但在源码与配置不变时产物字节稳定，`contenthash` 也稳定；“内容每次都不同”是事实错误。
- 证据/复现：Webpack 5.113.0，同源码连续两次 `mode:'development'` + `filename:'[name].[contenthash:8].js'` 构建：`dev1: app.5e3327c7.js`、`dev2: app.5e3327c7.js`，`stable=true`。
- 建议：改为“开发模式下 contenthash 不代表生产缓存策略；devtool、HMR 与内存文件系统使其观察价值有限”，不要声称每次都变。

#### [硬错] runtime 映射表口径前后矛盾，entry 变化不会必然让 runtime 变
- 位置：L135、L270、L358、L368
- 原文：> L135 业务代码一变，映射表变，runtime 所在的 chunk 哈希就变……；L270 第一次只有 `app` 相关产物哈希变化，`vendors` 与 `runtime` 保持不变。
- 问题：同一文内一处说“业务代码一变 runtime 哈希就变”，另一处说“改 `src/index.js` 后 runtime 保持不变”。实测中改入口模块内容只改变入口 chunk；runtime 保存的是 chunk id 到已生成文件名的映射，入口脚本由 HTML 引用，不进入该映射。只有被 runtime 引用的 chunk 文件名变化时才可能影响 runtime。
- 证据/复现：`runtimeChunk:'single'`、`moduleIds:'deterministic'`、`chunkIds:'deterministic'`、contenthash 命名；只改 `src/index.js`：build1 `js/runtime.afba7a93.js`，build2 `js/runtime.afba7a93.js`，`runtime_changed=false`；app 文件名从 `app.f971656e.js` 变为 `app.d9a4b982.js`。
- 建议：统一为“runtime 抽离让高频变化的业务入口不污染 vendor；runtime 自身是否变化取决于它引用的 chunk 映射是否变化”。

#### [严谨性] 课堂/讲师用语残留
- 位置：L3、L26、L34、L48、L66、L94、L150、L179、L222、L417
- 原文：> L26 课时开场讲师没有先讲配置项，而是先问了一个问题……
- 问题：“课时/讲师”属于课堂语境残留。
- 证据/复现：全文关键词检索命中上述行。
- 建议：改为“常见故障场景”“演示项目”“文档示例”等中性表述。

### 5. 深入前端-编译与JS超集-Webpack5插件与Loader的钩子机制与自定义实现.md

#### [硬错] `compilation.hooks.generateAsset` 不是 Webpack 5 钩子
- 位置：L13、L46、L330
- 原文：> L13 常用钩子：`emit`、`generateAsset`、`done`；L46 它的钩子覆盖模块构建、优化、产物生成，如 `buildModule`、`optimizeAssets`、`generateAsset`。
- 问题：Webpack 5 的 Compilation 没有 `generateAsset` 钩子；产物处理应使用 `processAssets`，旧的 `optimizeAssets` 是指向 `processAssetsHook` 的兼容别名并已标记 deprecated。
- 证据/复现：本地 webpack 5.113.0 的 `lib/Compilation.js` 中无 `generateAsset` 字符串；有 `optimizeAssets: processAssetsHook`，并输出 deprecated 提示要求改用 `Compilation.hooks.processAssets`。
- 建议：把 `generateAsset` 改为 `processAssets`；若保留 `optimizeAssets`，需注明“Webpack 5 兼容别名，已弃用”。

#### [硬错] “跨编译累计的状态必须挂在 compilation 上”概念反了
- 位置：L336
- 原文：> ④ **边界**：跨编译累计的状态必须挂在 `compilation` 上，挂到 `compiler` 的实例字段会污染下一轮。
- 问题：文中自己定义 `compiler` 为一次构建环境、`compilation` 为每次编译新建（L45-L46）。若状态确实“跨编译累计”，应挂在 `compiler` 或插件实例并显式管理；若不想污染下一轮，才应放 `compilation` 或每轮重置。原句自相矛盾。
- 证据/复现：文内 L328-L336 对照即可证伪；L344 又给出“状态挂在 compiler 上导致第二次编译数据翻倍，挪进 compilation 或重置”的正确场景，说明 L336 的“跨编译累计”措辞错误。
- 建议：改为“单轮编译状态放 `compilation`；跨轮状态放 `compiler`/插件实例时必须显式重置或合并，避免误把单轮统计累积到下一轮”。

#### [硬错] 把 `loaderUtils.getOptions` 描述成插件读取 loader 参数的手段
- 位置：L96
- 原文：> 课时还提到插件里用 `loaderUtils` 获取 loader 的配置参数，说明插件和 loader 可以通过共享配置协同：loader 解析出的参数，插件在产物阶段读取并汇总。
- 问题：`loaderUtils.getOptions(this)` 依赖 loader 执行时的 `loaderContext`；插件在 `apply(compiler)` / hook 回调中没有这个 `this`，不能直接“获取 loader 的配置参数”。插件通常从自身 `constructor(options)` 或统一配置对象读取参数。
- 证据/复现：文中 L106/L114/L242 自己也写明 `getOptions(this)` 的 `this` 是 loaderContext；示例插件 L215-L217 用 `constructor(options)` 接收参数，而非 `loaderUtils`。
- 建议：改为“loader 用 `getOptions(this)` 读取自己的 options；插件通过 `constructor`/统一配置对象读取所需参数，两者可在项目配置层约定同一份元数据”。

#### [严谨性] loader 顺序只讲 normal 链，缺 pitch 阶段
- 位置：L116、L354、L366、L370
- 原文：> L116 多个 loader 从右到左执行。配置 `use: ['loaderA', 'loaderB']` 时，`loaderB` 先处理……
- 问题：`use` 数组 normal 阶段确实从右到左，但完整模型还有 pitch 阶段从左到右；pitch 返回值可短路后续 loader，此时 normal 不会执行。文章只给“从右到左”的绝对结论，无法满足对 pitching/normal 的核对要求。
- 证据/复现：`use: [a.js, b.js]`，两个 loader 都有 `pitch` 与 normal，Webpack 5 实跑输出：`pitch a`、`pitch b`、`normal b`、`normal a`。
- 建议：补一句“pitch 从左到右，normal 从右到左；任一 pitch 返回值会短路左侧剩余 pitch 与整个 normal 链”。

#### [严谨性] 课堂用语与模板评分残留
- 位置：L3、L28、L48、L67、L96、L100、L114、L118、L416、L418、L434
- 原文：> L434 相关度：95%。是否需要继续：否。代码是否可运行：是。
- 问题：“课时演示/课时还提到”及文末评分字段属于课堂或流水线模板残留。
- 证据/复现：全文关键词检索命中上述行。
- 建议：删除文末评分行，把“课时”改为“示例/最小复现/官方文档示例”。
