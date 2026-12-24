# Batch 20 第一遍检查报告
> 审核范围：06-前端工程化，5 篇
> 铁律：work/source/ 只读，未修改任何原文

复现环境：Node v22.23.4、npm 10.9.9、pnpm 9.15.9、`webpack@5.113.0`、`tapable@2.3.6`、`vite@5.4.0` 与 `vite@8.4.2`、`publint@0.2.12`、`react@18.2.0`。所有「证据」均为实跑输出或源码/官方文档引用；无法实跑者明确标注。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-前端工程化-Vite依赖预构建与依赖缓存.md | 1 | 0 | 3 | 需修（缓存失效条件中「.env」「Node 版本」两条不成立，结论段重复同一口径） |
| 深入前端-前端工程化-Webpack5编译主流程Compiler与Compilation.md | 6 | 0 | 3 | 需修（`finish`/`seal` 被当成 Compiler 钩子；Demo 在 watch 下输出天文数字耗时） |
| 深入前端-前端工程化-bundleless前提与浏览器ESM边界.md | 1 | 0 | 4 | 需修（Demo 三段代码实测不可运行：无 Content-Type、css 模块引用未定义的 `injectCss`、根路径 EISDIR 崩溃） |
| 深入前端-前端工程化-exports与types契约及publint校验.md | 0 | 0 | 4 | 小修（publint 原文与字节数全部实证成立；需清理 `_deep` 素材路径与 3 处跨篇引用、1 处口径不一致） |
| 深入前端-前端工程化-peerDependencies与宿主React单例约束.md | 0 | 1 | 2 | 小修（peer/单例结论与实测完全一致；需清课程编号残留与一处重复病句） |

共性：5 篇均单 H1、无标题跳级，围栏数 6/12/8/20/20 全为偶数且全部闭合，语言标注齐全；文末评分模板行 0 处；`1048560` 类魔数 0 处；机构名（妙码/博学谷/黑马/尚硅谷）0 处。课堂用语残留 4 篇（第 4 篇 0 处）：第 1 篇 `课时`/`选型课` 共 9 处、第 2 篇 `课上`/`讲师` 共 8 处、第 3 篇 12 处、第 5 篇 0 处但有课程单元编号 `B3/U-07/U-09`。跨篇引用 4 篇（第 2 篇 0 处）。

## 已复核成立（不计问题）
- 第 1 篇：`vite --force` 实存且 `pnpm dev --force` 确实把 `--force` 透传给脚本（pnpm 9.15.9 实测 `argv= ['--force']`；对照 `npm run dev --force` 会被 npm 吞掉）；`cacheDir` 默认 `node_modules/.vite`；`optimizeDeps.entries` 默认 `globEntries("**/*.html")`；`server.warmup` 存在；强缓存 `max-age=31536000,immutable` 与官方文档一致。
- 第 2 篇：`Compiler.hooks` 实为 35 个，无 `finish`/`seal`；`Compilation.hooks` 有 `seal`(SyncHook)、`afterSeal`(AsyncSeriesHook)；`finishMake` 为 AsyncSeriesHook；字符串直接塞 `compilation.assets` 写盘阶段确实抛错（文中 L158 正确）；`emit` 阶段 `assets` 已成形。
- 第 3 篇：去掉 `type=module` 后 import 报错、css 直接 import 加载失败，与规范一致。
- 第 4 篇：publint 0.2.12 输出与文中**逐字一致**（含 `pkg.types ... Is it specified in pkg.files?`、两条 Suggestion、以及修好包那条 `pkg.exports["."].types types is interpreted as ESM ...`，其中 `types types` 重复是 publint 真实输出）；坏包 `npm pack` 实测 `total files: 2`（`package.json` + `main` 指向的 `es/index.js`，`npm` 强制包含 main 文件），字节量级 246 B/177 B 与文中 278/257 同量级（未逐字节复现，未证伪）；修好包 publint 退出码 0。
- 第 5 篇：双份 `react@18.2.0` + 各自 `react-dom/server` 实测输出 `Warning: Invalid hook call...` 后 `error=Cannot read properties of null (reading 'useState')`，与文中 L106-108 完全一致；根项目 `peerDependencies.react=18.2.0` 时 `npm i react@17.0.2` 安装成功、`npm ls react` 显示 `react@17.0.2`（无 ERESOLVE），且 npm 会为根项目自动装上 peer；`pnpm pack` 实测把 peer 里的 `workspace:*` 改写为 `"@acme/hooks": "1.0.0"`。

## 逐篇明细

### 1. 深入前端-前端工程化-Vite依赖预构建与依赖缓存.md

#### [硬错] 缓存失效条件里的「.env 环境文件」与「Node 版本」不是 Vite 的指纹输入
- 位置：L70、L71（表）；结论段 L236 同口径重复
- 原文：> | 环境变量变化 | `.env` 文件影响到的构建输入变了 | ／ > | 锁文件版本或 Node 版本变化 | 可能影响依赖解析结果 | ／ > 缓存以输入指纹判定有效性，lockfile、配置、环境文件三类输入变化自动作废
- 问题：Vite 的 dep 指纹只有三路输入：lockfile 内容（+ `patches` 目录 mtime）、少量配置字段（mode 或 `NODE_ENV`、root、resolve、assetsInclude、插件**名字**、optimizeDeps.include/exclude/esbuildOptions）、以及 `NODE_ENV`。`.env` 文件内容与 Node 版本都不参与哈希，改它们不会失效缓存；反之改 `server.port` 这类配置也不会（只取「相关字段」）。表中这两行会让读者在真实排障中做无效动作，且 L236 把「环境文件」升级成结论级口径。
- 证据/复现：`vite@5.4.0` 源码 `getDepHash → getLockfileHash + getConfigHash`（`dist/node/chunks/dep-NjL7WTE1.js:51074-51128`），`getConfigHash` 只取 `mode: process.env.NODE_ENV || config.mode`、root、resolve、assetsInclude、plugin names、optimizeDeps；`vite@8.4.2` 同构（`chunks/node.js:30307-30364`），均无 Node 版本项。`vite.dev/guide/dep-pre-bundling` 的 Caching 节只列 4 条：lockfile content、patches folder mtime、relevant fields in vite.config.js、`NODE_ENV` value。实跑 `/tmp/vtest`：改 `.env` 追加 `VITE_FOO=changed` 后 `vite optimize` 输出 `Hash is consistent. Skipping.`（hash 仍 `15ff0db3`）；改 `NODE_ENV=production` 后立即 `Re-optimizing dependencies because vite config has changed`（hash 变 `ebb38b60`）。
- 建议：两行改为「`NODE_ENV` / `mode` 变化」与「插件列表（按名字）变化」；删掉 Node 版本一行，或明确写成「Node 版本不在指纹内，跨版本不会自动失效，需要 `--force`」；L236 同步改为「lockfile、相关配置字段、NODE_ENV」。
- 等级：硬错

#### [严谨性] 全文课堂用语残留 9 处 + 开头跨篇引用
- 位置：L3、L16、L18、L28、L30、L62、L83、L209
- 原文：> 基于 Vite 原理课时的真实演示……双引擎的总体架构是另一篇的主题 ／ > 课时在拆原理时强调过 ／ > 选型课在讲模块化规范时把这一点讲得很直白
- 问题：`课时`（L3/L16/L18/L30/L62）与 `选型课`（L28/L83/L209）把文章锚定在授课语境，且多处结论以「课时说」外包论证；L3「另一篇的主题」属跨篇引用，删掉后本文自洽。
- 证据/复现：`grep -n '课时\|选型课\|另一篇'` 命中 9 处。
- 建议：改「在拆 Vite 原理时」「按模块化规范的结论」，删除「另一篇的主题」一句（或改为「本文只拆预构建这一段」）。
- 等级：严谨性

#### [严谨性] 难点一 把业务源码的相对动态导入归为「依赖预构建」问题
- 位置：L136-140（难点一）
- 原文：> 现状：源码里 `import(\`./langs/${locale}.js\`)` 之类按变量拼接路径的依赖导入，首次访问时报模块不存在。…… 解法：在 `optimizeDeps.include` 里显式列出这些依赖
- 问题：`import('./langs/zh.js')` 是**源码相对路径**，本就走 bundleless 按需转换，不需要预构建；`optimizeDeps.include` 的官方口径是「强制预构建裸依赖」。实跑显示 include 里写相对路径虽被接受（会生成 `___src_langs_zh__js.js` 条目），但这属于把源码当依赖打，收益与常规用法相反；「首次访问时报模块不存在」也缺依据（文件存在时 Vite 正常返回）。
- 证据/复现：`vite.dev/guide/dep-pre-bundling` 的 Customizing the Behavior 节：include/exclude 用于「an import that is not directly discoverable in the source code」的**依赖**；`/tmp/vtest` 用 `include: ['./src/langs/zh.js']` 跑 `vite optimize --force`，输出 `Optimizing dependencies: ./src/langs/zh.js`，`_metadata.json` 的 optimized key 就是该相对路径——说明它打的是源码文件，不是依赖。
- 建议：把例子换成真正的动态裸导入（如 `import(\`@scope/${name}\`)`）再教 include；若保留该例，改为「相对动态导入无需预构建，排查方向是路径拼写与服务端转换层」。
- 等级：严谨性

#### [严谨性] 纲要首项无对应小节；「毁灭性」绝对化
- 位置：L7（纲要）、L28、L83、L209
- 原文：> - 依赖与源码的区别：为什么两类代码待遇不同 ／ > 引入一个 CommonJS 规范的库到前端是毁灭性的
- 问题：纲要的「依赖与源码的区别」在正文没有独立小节（内容并进「问题背景」L18），属纲要与结构轻微不符；「毁灭性」是课时原话式断言，同一篇 L213/L217 已自我限定为「体积与摇树能力双重损失」，前后一强一弱。
- 证据/复现：结构自证（L5-12 纲要六项，正文 H2 为 L14、L22、L50、L60、L77、L87）。
- 建议：纲要合并该项到「预构建要解决的问题」；L28/L83/L209 统一改成「体积与摇树能力双双受损」。
- 等级：严谨性

### 2. 深入前端-前端工程化-Webpack5编译主流程Compiler与Compilation.md

#### [硬错] `finish` 与 `seal` 不是 `Compiler` 钩子，全篇（表/图/题目2/总结）按 Compiler 钩子讲
- 位置：L189、L190（表第 5、6 行），L217，L55-56（mermaid），L428、L434（题目2），L496（总结）
- 原文：> | 5 | `finish` | SyncHook | 模块构建结束，依赖图定稿 | ／ > | 6 | `seal` | SyncHook | 生成 chunk、优化、产出 assets | ／ > `compiler.hooks.seal` 只在 seal 前后各触发一次
- 问题：webpack 5 的 `Compiler.hooks` 里没有 `finish`，也没有 `seal`。与「模块构建结束」对应的是 `compiler.hooks.finishMake`（AsyncSeriesHook，L1680 调用）或 `compilation.hooks.finishModules`；`seal`/`afterSeal` 都在 `Compilation` 上。因此表里这两行的「钩子名 + 所属对象 + 类型」三项全错，L217 的 `compiler.hooks.seal` 也是不存在的对象；「前后各触发一次」对一个不存在的钩子无从谈起（真实的 `compilation.hooks.seal` 只触发一次）。错误经 mermaid、题目2 标准答案、总结三处复制，属文档自证型扩散。
- 证据/复现：`node -e` 打印 `Object.keys(webpack({...}).hooks)` → `initialize,shouldEmit,done,afterDone,additionalPass,beforeRun,run,emit,assetEmitted,afterEmit,thisCompilation,compilation,normalModuleFactory,contextModuleFactory,beforeCompile,compile,make,finishMake,afterCompile,readRecords,emitRecords,watchRun,failed,invalid,watchClose,shutdown,infrastructureLog,validate,environment,afterEnvironment,afterPlugins,afterResolvers,entryOption`；`!!hooks.finish === false`，`!!hooks.seal === false`。`lib/Compilation.js:1052` 为 `seal: new SyncHook([])`、`1255` 为 `afterSeal: new AsyncSeriesHook([])`。
- 建议：表第 5 行改为 `finishMake`（`compiler.hooks`，AsyncSeriesHook，"make 收尾、模块图封口前最后一次加模块的机会"），或改成 `compilation.hooks.finishModules` 并注明所属对象；第 6 行改为 `compilation.hooks.seal`（SyncHook）；L217 整句重写为「`compilation.hooks.seal` 只在封包开始时触发一次，细粒度优化钩子同在 `compilation.hooks` 上」；mermaid、L428、L434、L496 同步改。
- 等级：硬错

#### [硬错] 标题「主流程七个阶段」与正文 9 行表、9 个阶段自相矛盾
- 位置：L179（标题）、L183-193（表）、L428（标准答案）
- 原文：> ## 主流程七个阶段 ／ 表内序号 1–9（`beforeRun`…`done`） ／ > 主链路是 beforeRun、run、thisCompilation、make、finish、seal、emit、afterEmit、done
- 问题：同一文件内三处口径不一：标题说七个，表与面试答案都是九个；L5-22 的纲要又把该节拆成 6 个子项。
- 证据/复现：数表行即 L185/L186/L187/L188/L189/L190/L191/L192/L193 共 9 行。
- 建议：标题改「主流程的九个节点」，纲要子项与表逐行对齐。
- 等级：硬错

#### [硬错] Demo 在 watch 模式下把耗时打成天文数字（`beforeRun` 在 watch 下不触发）
- 位置：L317-319（`beforeRun` 记时）、L355（`done` 打印）、L367（结论）
- 原文：> compiler.hooks.beforeRun.tap('BuildReportPlugin', () => { this.startedAt = Date.now() }) ／ > console.log(`[report] ${info.assets.length} assets, ${Date.now() - this.startedAt} ms`) ／ > 如果两个都写成闭包变量，watch 模式下第二次编译的耗时会变成累计值，报出来的数字越来越大。
- 问题：`beforeRun` 只挂在 `compiler.run()` 这条路径上，`watch` 走的是 `watchRun`，因此 watch 下 `startedAt` 恒为 0，`done` 打印的是「当前时间戳 - 0」。文章正好把这个 Demo 当成「watch 下状态该怎么放」的正例（L367），结论与代码行为相反。
- 证据/复现：`lib/Compiler.js:746` 只在 `run()` 中 `this.hooks.beforeRun.callAsync(this, …)`；`lib/watch/Watching.js:197` 走 `this.compiler.hooks.watchRun.callAsync`。把 Demo 原样放进 `/tmp/wpcheck/proj` 跑 `webpack --watch` 并 touch 源文件，实测两行输出：`[report] 2 assets, 1796833424052 ms`、`[report] 2 assets, 1796833429885 ms`（run 模式同一份代码输出 `[report] 2 assets, 332 ms`）。
- 建议：同时挂 `watchRun`（或统一用 `compiler.hooks.compile`/`thisCompilation` 记起点），并在正文补一句「`beforeRun` 仅在 `run` 路径生效，watch 用 `watchRun`」。
- 等级：硬错

#### [硬错] `make` 示例里的 `new RawModule(...)` 用公开 API 取不到，示例不可运行
- 位置：L201-207
- 原文：> const module = new RawModule('export default 42', 'virtual-module.js')
- 问题：`require('webpack').RawModule` 为 `undefined`（webpack 主包不导出该类），照抄必抛 `TypeError`。文中也没给 import 语句。
- 证据/复现：`node -e "const w=require('webpack'); new w.RawModule('x','y')"` → `FAIL building RawModule: TypeError: webpack.RawModule is not a constructor`（`webpack@5.113.0`）；`Object.keys(webpack).filter(/Module/)` 只有 `Module/NormalModule/ExternalModule/RuntimeModule/...`，无 `RawModule`。正确取法为 `require('webpack/lib/RawModule')`。
- 建议：示例补 `const RawModule = require('webpack/lib/RawModule')`，或改用 `NormalModule`/loader 注入路径（后者正文也推荐）。
- 等级：硬错

#### [硬错] 「emit 里读 `assets` 的 `filename` 拿哈希」与本文 L223、L393 互相矛盾，且该字段不存在
- 位置：L449（易错），对照 L223、L393
- 原文：> 在 `emit` 里读 `assets` 的 `filename` 字段拿真实哈希，此时占位符可能还没替换，应该读 `assets` 的键名。
- 问题：`emit` 触发时 `compilation.assets` 的键已经是替换完哈希的最终文件名（L223 自己说「此时 `compilation.assets` 已经完整」，L393 说替换发生在 seal 的 `createChunkAssets`）；且 asset 值对象没有 `filename` 字段，只有 `_source/_cachedSource` 等内部字段与 `source()/size()` 方法。三处口径互斥。
- 证据/复现：`compiler.hooks.emit` 里打印实测 → `emit keys: [ 'main.89018d34.js' ]`，`'filename' in asset === false`，`Object.keys(asset)` 为 `_source,_cachedSource,_cachedSourceType,_cachedBuffer,_cachedSize,_cachedMaps,_cachedHashUpdate`。
- 建议：整条删除，或改成「`emit` 里键名已是最终名，可直接用；要拿未替换的 `[contenthash]` 模板只能在 `seal` 之前读配置」。
- 等级：硬错

#### [硬错] 「`tapAsync` 注册同步钩子会永远等不到释放」——实际是注册期直接抛错
- 位置：L114
- 原文：> `tap` 注册异步钩子会拿到 `undefined` 的 callback，`tapAsync` 注册同步钩子则永远等不到释放。
- 问题：前半句成立（实测异步钩子的 tap 回调第二参为 `undefined`，且钩子继续执行）；后半句不成立——tapable 在 `tapAsync` 注册 `SyncHook` 时立刻抛 `tapAsync is not supported on a SyncHook`，根本不会「挂住等释放」。这会误导排障方向（现象是注册就报错，不是构建静默卡死）。
- 证据/复现：`tapable@2.3.6` 实测 `tapAsync on SyncHook THROWS: tapAsync is not supported on a SyncHook`；`AsyncSeriesHook` 上 `tap` 正常执行并打印 `inside tap, 2nd arg typeof = undefined`。
- 建议：改为「`tapAsync` 注册同步钩子会在注册阶段直接抛错：`tapAsync is not supported on a SyncHook`」。
- 等级：硬错

#### [严谨性] `run` 钩子回调参数被命名为 `compilation`，与本篇表格自相矛盾
- 位置：L91（对照 L263 表格）
- 原文：> compiler.hooks.run.tapAsync('AssetsMapPlugin', (compilation, callback) => {
- 问题：`run`/`beforeRun` 的第一个参数是 `Compiler` 实例（`new AsyncSeriesHook(["compiler"])`），L263 表格也写「`compiler.hooks.run` 第一个参数：`compiler`」。代码里叫 `compilation` 会让读者误以为拿到的是账本对象。
- 证据/复现：`lib/Compiler.js` 中 `beforeRun: new AsyncSeriesHook(["compiler"])`、`run: new AsyncSeriesHook(["compiler"])`。
- 建议：形参改为 `compiler`（或 `_compiler`）。
- 等级：严谨性

#### [严谨性] 纲要承诺的小节未落地（`beforeRun` 与 `run`、`thisCompilation` 与 `compilation`）
- 位置：L16-21（纲要）对照 L179-241（正文）
- 原文：> - `beforeRun` 与 `run` ／ - `thisCompilation` 与 `compilation`
- 问题：正文「主流程七个阶段」下只有 `make 与模块构建`、`seal 与 assets 生成`、`emit 与写盘`、`done 与 stats` 四个 H3；纲要点名要展开的两组钩子没有对应小节，`finish 与 seal` 也被改写成「seal 与 assets 生成」。读者按纲要找不到内容。
- 证据/复现：结构自证。
- 建议：补两个 H3（分别讲 `beforeRun`/`run` 参数与环境准备、`thisCompilation`/`compilation` 的先后与 `params`），或删掉纲要这两项。
- 等级：严谨性

#### [严谨性] Demo 直接对 `compilation.assets` 赋值，与自己「优先 `processAssets`/别直接改 assets」的结论打架
- 位置：L345-348（Demo 内），对照 L369、L498
- 原文：> compilation.assets[this.filename] = { source: () => content, size: () => content.length }
- 问题：文章主张「`processAssets` 带 stage 比直接改 `compilation.assets` 更安全」，但 Demo 在 `processAssets` 内部仍直接写 `assets`，实跑会触发 `DEP_WEBPACK_COMPILATION_ASSETS` 弃用警告（"Compilation.assets will be frozen in future"）。推荐写法是 `compilation.emitAsset(name, new RawSource(content))`。
- 证据/复现：`/tmp/wpcheck/proj` 跑 Demo 输出 `DeprecationWarning: Compilation.assets will be frozen in future…`；改用 `emitAsset` 无警告。
- 建议：Demo 换 `compilation.emitAsset(this.filename, new webpack.sources.RawSource(content))`，与正文结论保持一致。
- 等级：严谨性

### 3. 深入前端-前端工程化-bundleless前提与浏览器ESM边界.md

#### [硬错] Demo 三段代码实测跑不通：无 Content-Type、`injectCss` 未定义、根路径 EISDIR 崩溃
- 位置：L110-132（`server.js`）、L127、L134-141（前端注入）、L143（"把这三段跑起来"）
- 原文：> res.end(`injectCss(${JSON.stringify(fs.readFileSync(file, 'utf-8'))})`) ／ > res.end(fs.readFileSync(file)) ／ > 把这三段跑起来：静态服务起在 8080，页面加载模块入口，js 模块直接可用，ts 与 css 由服务端转换、前端注入补齐。
- 问题：三处独立缺陷，任一都让示例跑不通：(1) 普通 js 分支不设 `Content-Type`，浏览器对 `type="module"` 强制 MIME 校验，会报 "Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of ''"，入口就加载不了；(2) css 分支返回的模块体是 `injectCss("...")`，模块作用域里没有这个标识符（`injectCss` 只在另一段独立代码里定义），执行即 `ReferenceError: injectCss is not defined`——真实 Vite 是在返回的 js 模块里自带内联注入；(3) 浏览器打开 `/` 时 `path.join(__dirname, '/')` 得到目录，`readFileSync` 抛 `EISDIR` 且未被捕获，整个进程崩溃。
- 证据/复现：照抄 `server.js` 起在 8099 实测：`curl /src/index.js` 返回头 `js ct=`（空）；`curl /` 触发 `Error: EISDIR: illegal operation on a directory, read`（`node:fs:736`）后进程退出，后续请求 `root: 000`；把 `injectCss("body{background:red}")` 作为 ES module 执行：`ReferenceError: injectCss is not defined`（`/tmp/bl/cssmod.mjs`）。
- 建议：js 分支补 `res.setHeader('Content-Type', 'text/javascript')`（html 补 `text/html`）；css 注入改为模块内自包含（如返回 `const css="…"; const s=document.createElement('style'); s.textContent=css; document.head.appendChild(s); export default css`），或先 `import` 一个注入函数；补 `/`→`index.html` 路由与 try/catch；然后才可以保留「照抄可跑」的说法。
- 等级：硬错

#### [严谨性] 课堂用语与跨篇引用共 12 处
- 位置：L3、L16、L26、L32、L49、L63、L65、L71、L79、L85、L87、L218
- 原文：> 基于 Vite 原理课时的真实实验……双引擎架构与依赖预构建分别是另两篇的主题 ／ > 课时做了一个手写实验 ／ > 课程目标里明确把现代浏览器支持列为前提之一 ／ > 依赖则由预构建提前处理（这是另一篇的主题）
- 问题：`课时` 9 处、`选型与原理课时` 1 处、`课程目标` 1 处；跨篇引用 2 处（「另两篇」「另一篇」）。均属课程语境残留。
- 证据/复现：`grep -n '课时\|课程\|另两篇\|另一篇'` 命中 12 行。
- 建议：删去授课指代，改为「本文用一个手写实验」「依赖预构建不在本文范围」。
- 等级：严谨性

#### [严谨性] 「三个前提」与紧接着列的「Vite 核心概念」对不上
- 位置：L26（对照 L170）
- 原文：> bundleless 能成立，依赖三个条件同时满足。课时把这几个条件列为 Vite 的核心概念：快速冷启动、原生 ESM 支持、按需编译，再加上现代浏览器的支持作为运行基线。
- 问题：后文三个前提是「原生 ESM / 开发服务器 / 现代浏览器基线」，而这里列的四个核心概念里「快速冷启动」「按需编译」是**收益/机制**不是前提，「开发服务器」反而不在列表中。列举与结论两套口径，读者无法对应。
- 证据/复现：文档自证（L28/L30/L32 三个前提逐条定义）。
- 建议：把这句改成「Vite 的三个核心概念是快速冷启动、原生 ESM、按需编译；其中落到 bundleless 的成立条件上是下面三条」，或直接删掉该列举。
- 等级：严谨性

#### [严谨性] 边界只划到「js vs css/ts」，漏掉裸模块说明符这一主要边界
- 位置：L55、L188、L197
- 原文：> 浏览器原生 ESM 能处理的只有标准的 js 模块，css 不能处理，ts 也不能处理 ／ > 边界是只能加载标准 js 模块
- 问题：实验只用了**相对路径**的 `1.js/2.js/3.js`，因此结论在裸模块上不成立：`import 'react'` 在浏览器里必然抛 `TypeError: Failed to resolve module specifier "react". Relative references must start with either "/", "./", or "../"`。这正是 Vite 必须做路径重写、也是 import map 存在的理由，属「浏览器 ESM 边界」的核心缺口；「只有标准 js」的绝对表述让人误以为只要文件是 ESM 就够。
- 证据/复现：规范与 MDN（`developer.mozilla.org/.../JavaScript/Guide/Modules` 的 "Importing modules … module specifier" 一节）明确浏览器不做无扩展名/裸名解析；文中 L49 自己写「入口里用相对路径逐个 import」——实验设计回避了这一类。
- 建议：补一个对照组「`import 'react'` 直接失败」，并把结论改成「浏览器只认可解析为 URL 的 ESM 路径；裸模块必须由服务端重写（或 import map 映射）」。
- 等级：严谨性

#### [严谨性] `modulepreload` 被解释成「并行 prefetch」
- 位置：L87（对照 L98）
- 原文：> 浏览器在解析页面时可以并行 prefetch 这些模块，减少后续 import 触发时的串行等待。
- 问题：`modulepreload` 语义是提前获取**并解析/编译进 module map**（可带 `integrity`、可选跨源凭据），与 `prefetch`（空闲时取入 HTTP 缓存、不解析）不同；把它写成 prefetch 会让读者以为调用后还有解析开销。
- 证据/复现：MDN `rel="modulepreload"` 与 Resource hints 文档；`<link rel="prefetch">` 明确不进入 module map。
- 建议：改为「并行获取并预先解析、编译进 module map」。
- 等级：严谨性

### 4. 深入前端-前端工程化-exports与types契约及publint校验.md

#### [严谨性] 内部素材路径 `_deep/B4/u10b.*` 残留
- 位置：L223
- 原文：> 实验数据记录在 `_deep/B4/u10b.json` 与 `_deep/B4/u10b.js`，前者包含 publint 原文、tarball 清单与退出码。
- 问题：这是作者工作目录里的实验产物路径，对外发布后无法访问，且 `B4` 是课程批次编号。同篇 L7 的「实测在容器本地盘完成」已足以交代来源。
- 证据/复现：`grep -n '_deep'` 命中 1 处（同批次其它篇目同款写法）。
- 建议：整句删除，或改成「数据可复现：`npm pack --dry-run --json` 与 `npx publint` 的输出」。
- 等级：严谨性

#### [严谨性] 三处跨篇引用（`上一篇`）
- 位置：L3、L120、L160
- 原文：> 双格式构建本身属于上一篇 ／ > 上一篇的双格式构建正好生成了 `.d.cts` ／ > 这与本主题相邻，但属于上一篇讨论的约束
- 问题：成稿后没有「上一篇」这种相对位置；三处都依赖篇目顺序，发布后会产生死引用。
- 证据/复现：`grep -n '上一篇'` 命中 3 处。
- 建议：改为「双格式产物的生成不在本文范围」「构建器同时产出 `.d.cts` 时」「peer 单例约束另见组件库发包一篇」，或直接删。
- 等级：严谨性

#### [严谨性] 「确认 `.d.cts` 在预期路径」与第三节修好包只产 `.d.ts` 的口径不一致
- 位置：L152（对照 L85-99、L205-221）
- 原文：> 构建后先列目录，确认 `.js`、`.cjs`、`.d.ts`、`.d.cts` 都在预期路径。
- 问题：第三节「修好的包」配置里 `types` 只有 `./dist/index.d.ts`，tarball 也只有四个文件（无 `.d.cts`），直到第四节末尾才把 `.d.cts` 接进条件导出。检查清单却把 `.d.cts` 列为必备，前后状态不衔接，读者按第三节复现会以为少了一个文件。
- 证据/复现：文档自证（L102「包含四个文件」不含 `.d.cts`；L217 的最终形态才出现 `index.d.cts`）。
- 建议：L152 改成「确认 `.js`、`.cjs`、`.d.ts`（双格式再加 `.d.cts`）」，并注明该 `.d.cts` 来自后文最终形态。
- 等级：严谨性

#### [严谨性] 两处表述不通/费解
- 位置：L135、L166
- 原文：> 写 `import { Button } from '@acme/ui'` 并断言返回值是 number ／ > 或者干脆从 `files` 改成白名单更稳的路径
- 问题：前者「断言返回值是 number」与验证声明文件是否可见无关（读者会误以为在测组件行为）；后者「从 `files` 改成白名单」自相矛盾——`files` 本身就是白名单。
- 证据/复现：文档自证。
- 建议：L135 改为「并断言 `Button` 的类型可解析（不给 any）」；L166 改为「把 `files` 指向构建器 `outDir`，或在 `files` 里写显式文件清单并在流水线断言」。
- 等级：严谨性

### 5. 深入前端-前端工程化-peerDependencies与宿主React单例约束.md

#### [严谨性] 课程单元编号与跨篇引用残留
- 位置：L3、L7、L58
- 原文：> 组件目录四文件、包结构分层与产物格式已经在前面讲过 ／ > B3 的三层包结构、U-07 的单组件目录、U-09 的双格式产物都不在这里展开 ／ > hooks 包的清单与入口目录不一致，另文讨论
- 问题：`B3/U-07/U-09` 是课程批次与课时编号，读者无从对应；「已经在前面讲过」「另文讨论」都是相对篇目指代，成稿后是死引用。
- 证据/复现：`grep -n 'B3\|U-07\|U-09\|前面讲过\|另文'` 命中 3 行。
- 建议：删掉编号，改为「组件目录结构、产物格式不在本文范围」；L58 改为「清单与入口目录不一致会另致发布事故，本文不展开」。
- 等级：严谨性

#### [严谨性] 「两份独立的 React 18.2.0 安装」写成重复病句
- 位置：L80
- 原文：> 容器里建了两棵完全独立的安装树，都装 React 18.2.0 与 React 18.2.0 的服务端渲染器。
- 问题：同一版本号连写两遍，「React 18.2.0 与 React 18.2.0 的服务端渲染器」读不通，应写「React 与 ReactDOM 各 18.2.0」。
- 证据/复现：文档自证。
- 建议：改为「都装 `react@18.2.0` 与 `react-dom@18.2.0`」。
- 等级：严谨性

#### [存疑] 「26 个文件、37 条内部边、跨包边仅 1 条」无脚本可复现
- 位置：L278
- 原文：> 容器扫描结果为 26 个文件、37 条内部边，跨包边只有 UI 指向 hooks 的一条，位于 Button 实现文件。
- 问题：数字与 L66-70 的「只有一条 import」互相印证，逻辑自洽，但原文既未给扫描脚本口径（是否含测试/类型文件、`export *` 是否算边），也不在可复现范围内，无法证伪。
- 证据/复现：需二次复核——缺原始扫描脚本与文件快照；本次只验证了 peer/单例相关结论（见「已复核成立」）。
- 建议：补一句统计口径（「仅统计 `src/**/*.{ts,tsx}` 的静态 import/export，测试文件不计」），或删去具体数字只保留结论。
- 等级：存疑
