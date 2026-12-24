# Batch 21 第一遍检查报告
> 审核范围：06-前端工程化，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-前端工程化-splitChunks分包判定与缓存分组策略.md | 2 | 0 | 2 | 需修（priority 默认值方向反了） |
| 深入前端-前端工程化-五仓基座复制后的四处漂移.md | 2 | 0 | 3 | 需修（15 字段口径自相矛盾） |
| 深入前端-前端工程化-产物命名与contenthash长效缓存.md | 2 | 0 | 1 | 需修（priority 与 webpack4 默认值均错） |
| 深入前端-前端工程化-代码规范流水线与ESLint配置层.md | 2 | 0 | 2 | 需修（ignores 位置说法、参考链接） |
| 深入前端-前端工程化-低代码三包引入方式的产物与边界.md | 1 | 1 | 1 | 需修（表格合计对不上） |

## 逐篇明细

### 1. 深入前端-前端工程化-splitChunks分包判定与缓存分组策略.md

#### [硬错] 自定义 cacheGroup 的 priority 默认值方向说反了
- 位置：L101、L252、L271
- 原文：> 自定义组的 priority 默认值是负数，低于内置组。所以如果你写了一个自定义组却「抢不过」内置组，第一个该检查的就是 priority。（L101；L252/L271 同义）
- 问题：事实相反。自定义 cacheGroup 未写 priority 时默认是 **0**，内置 `defaultVendors` 为 -10、`default` 为 -20，即自定义组默认**高于**内置组，不存在「抢不过内置组」。据此给出的排查动作（「把 priority 提到内置组之上」）方向也错。
- 证据/复现：webpack 5.113.0 源码 `lib/optimize/SplitChunksPlugin.js:1017` 为 `priority: cacheGroupSource.priority || 0`；`webpack({optimization:{splitChunks:{...}}})` 解析后 `defaultVendors.priority=-10`、`default.priority=-20`（自定义 vendor 组解析为 0）。
- 建议：改为「自定义组默认 priority 为 0，高于内置 defaultVendors(-10)/default(-20)，所以自定义组默认就能抢过内置组；只有当自定义组显式写了更小值或被别的自定义组压过时才需调 priority」。

#### [硬错] enforce 并不能「无视外层 chunks」
- 位置：L99（表）、L273
- 原文：> `enforce` | 无视外层 `chunks` 与请求数上限强制切分（L99）；给组开 `enforce: true` 后，该组切分时无视外层 `chunks`、`minSize` 与请求数上限（L273）
- 问题：`enforce` 只覆盖 `minSize`/`minSizeReduction`/`minRemainingSize`/`minChunks`/`maxAsyncRequests`/`maxInitialRequests`/`enforceSizeThreshold`，**不覆盖 `chunks`**。外层 `chunks` 为 `async` 时，即使组开 `enforce`，同步链路的模块仍不参与。
- 证据/复现：webpack 5.113.0 `SplitChunksPlugin.js` 第 1000–1048 行，`enforce ? undefined/1/Infinity` 仅作用于上述字段；`chunks` 不在其中（官方 docs 亦只列这四项）。需 `chunks:'all'` 才能放行同步模块。
- 建议：删去「无视外层 chunks」，改为「无视 minSize、minChunks 与请求数上限」；若要同步模块也进组，须在组内或外层写 `chunks:'all'`。

#### [严谨性] 课堂用语残留「课时」
- 位置：L3、L17、L33、L71、L88、L105、L126（共 7 处）
- 原文：> 基于构建工具课时的真实演示（L3）；课时演示用的写法…（L33）等
- 问题：残留「课时/课上演示」等授课语，读者视角不明。
- 建议：改为「一个真实构建示例」「实测中」等中性表述。

#### [严谨性] minChunks 默认 1 与「需多个 chunk 共享」表面矛盾，未点出 default 组 minChunks:2
- 位置：L44（表）、L54
- 原文：> | `minChunks` | 1 | …（表）；对于普通业务模块，只有被多个 chunk 共享（`minChunks` 达标）才候选（L54）
- 问题：表里默认 minChunks=1，正文却说业务模块要「被多个 chunk 共享」，读者会读到矛盾。实际业务模块需 ≥2 个 chunk 才切，是因为内置 `default` 组覆盖了 `minChunks:2`，文中未提。
- 证据/复现：解析后 `default` 组为 `{minChunks:2, priority:-20}`（webpack 5.113.0 默认）。
- 建议：补一句「内置 `default` 组把 minChunks 覆盖为 2，故普通业务模块需被 ≥2 个 chunk 引用」。

### 2. 深入前端-前端工程化-五仓基座复制后的四处漂移.md

#### [硬错] 「十五字段/十一个分叉」与对照矩阵自相矛盾（文档自证型）
- 位置：L5、L9、L61、L472、L585
- 原文：> 十五个关键字段里有十一个出现了两种以上取值（L5）；先给一张十五字段乘五仓的对照矩阵（L9）；十五个字段里，只有四个字段五个仓完全一致：包名前缀、`.prettierignore` 内容、`.cspell` 目录、`.gitignore`。其余十一个字段都有两种以上取值（L61）
- 问题：正文称「十五字段」= 4 一致 + 11 分叉，但 L44–L59 的矩阵恰好是 15 行，且 **15 行全部有两种以上取值**（包名 5 值、version 2、packageManager 4、任务键 3、build.outputs 2…双 tsconfig 3）。而那 4 个「一致字段」(`.prettierignore`/`.cspell`/`.gitignore`) 根本不在矩阵里。矩阵行数与「11 分叉」对不上。
- 证据/复现：逐行统计 L45–L59 共 15 行，每行取值集合 size≥2；`acme-doc` 与其余包名亦不同。
- 建议：统一口径——要么矩阵只放 11 个分叉字段并另列 4 个一致字段，要么把「十五字段里十一个」改为「十五个字段全部出现两种以上取值，另有 4 个文件级字段五仓一致」。

#### [硬错] turbo 默认 cacheDir 写成了 node_modules/.cache/turbo，与本文所用的 turbo 2.x 字段冲突
- 位置：L53（表）、L120
- 原文：> cacheDir | 默认 | 默认 | .turbo/cache | .turbo/cache | .turbo/cache（L53）；前两个仓用默认值（`node_modules/.cache/turbo`），后三个仓显式写 `.turbo/cache`（L120）
- 问题：本文通篇用 `tasks`、`ui: "tui"`（均为 turbo 2.x 字段），而 turbo 2.x 的 `cacheDir` 默认值就是 `.turbo/cache`，不是 `node_modules/.cache/turbo`（后者是 turbo 1.x 行为）。若按 2.x，则「默认」与「显式 .turbo/cache」完全相同，所谓「cacheDir 两套漂移」及其后果（`rm -rf node_modules` 清掉前两仓缓存）都不成立；若按 1.x，则 `tasks`/`ui` 字段本身又不对。
- 证据/复现：Turborepo 官方配置文档（turbo.build/repo/docs/reference/configuration）：`cacheDir` 默认 `".turbo/cache"`；`ui` 默认 `"stream"`，可选 `"tui"`；当前版本用 `tasks`。三者同时只对应 2.x。
- 建议：以仓库实际 turbo 版本为准统一口径；若为 2.x，删掉该「cacheDir 两套」漂移项及其后果推演。

#### [严谨性] 标题称「四处漂移」，正文含「第五处」
- 位置：标题、L10、L264
- 原文：> # …四处漂移；四处漂移逐个拆（L10）；## 六、还有第五处：基座文件的覆盖缺口（L264）
- 问题：标题与纲要锁死「四处」，正文却多出「第五处」，口径不一致。
- 建议：标题改「几处漂移」或把第五节并入「四处」之外单列并调整纲要措辞。

#### [严谨性] 跨篇引用「本系列另一篇」
- 位置：L7、L124
- 原文：> 本系列另一篇已经推演过（L7）；这个机制本系列另一篇已经推完（L124）
- 问题：属明令禁止的跨篇引用。
- 建议：改为自包含表述（如「`outputs` 空数组导致缓存命中后不还原产物的机制见附录/略」）。

#### [严谨性] fast-glob `deep:2` 的解释与代码不符
- 位置：L147、L560
- 原文：> fg.sync('*', { cwd: packagePath, onlyDirectories: true, deep: 2 })（L147）；`deep: 2` 只扫两层目录，`apps/frontend/xxx` 这种三层结构扫不到（L560）
- 问题：pattern 为 `'*'` 时只匹配一层子目录，`deep` 仅对 `'**'` 生效，`deep:2` 实际无效。监控仓漏扫 `apps/frontend/xxx` 的真实原因是它没对 `apps/frontend` 调 getPackages，而非 `deep:2`。
- 证据/复现：fast-glob 实测——`fg.sync('*',{cwd:'t/apps',deep:2})` → `['frontend','top']`（不含 `frontend/pkgA`）；`fg.sync('**',{...,deep:2})` 才含 `frontend/pkgA`。
- 建议：把「deep:2 只扫两层」改为「`'*'` 只扫一层，监控仓未对 `apps/frontend` 单独扫描」。

### 3. 深入前端-前端工程化-产物命名与contenthash长效缓存.md

#### [硬错] 「priority: -10 低于默认 default 组」大小关系写反
- 位置：L207（另 L331 同配置）
- 原文：> `priority: -10` 让它低于默认的 `default` 组，避免与其他规则冲突。
- 问题：-10 > -20，vendor 组(-10) **高于** `default` 组(-20)，不是「低于」。原意应是「与 defaultVendors(-10) 持平、高于 default(-20)」。
- 证据/复现：webpack 5.113.0 默认 `default.priority=-20`、`defaultVendors.priority=-10`；-10 > -20。
- 建议：改为「priority: -10 与内置 defaultVendors 持平、高于 default 组(-20)，保证 vendor 优先于通用共享组」。

#### [硬错] webpack 4 生产环境默认 moduleIds 并非 hashed
- 位置：L349
- 原文：> webpack 4 生产环境默认 `hashed`，webpack 5 改成 `deterministic`，但项目配置里显式写了 `moduleIds: 'natural'`，覆盖了默认值。
- 问题：webpack 4 生产环境未显式设置时，`occurrenceOrder=true` 使 `moduleIds` 解析为 `size`（`hashedModuleIds` 默认 false），不是 `hashed`。`hashed` 需手动开启 `hashedModuleIds`。
- 证据/复现：webpack 4.47.0 `lib/WebpackOptionsApply.js:376-389`：`occurrenceOrder→"size"`、`namedModules→"named"`、`hashedModuleIds→"hashed"`，否则 `"natural"`；`lib/WebpackOptionsDefaulter.js`：`occurrenceOrder` 生产为 true、`hashedModuleIds` 默认 false。
- 建议：改为「webpack 4 生产环境默认走 `size`（occurrenceOrder 顺序），`hashed` 需手动开启 `hashedModuleIds`；webpack 5 默认 `deterministic`」。

#### [严谨性] 课堂用语残留「课上」
- 位置：L62、L376
- 原文：> 课上现场做了这个对比（L62）；课上现场验证过（L376）
- 问题：残留授课语。
- 建议：改为「实测」「做过对比验证」等。

### 4. 深入前端-前端工程化-代码规范流水线与ESLint配置层.md

#### [硬错] 「ignores 必须放在数组最前面」不成立
- 位置：L88、L231
- 原文：> 第一，`ignores` 是全局排除项，必须放在数组最前面（L88）；【易错】…实际上全局排除必须写在最前面，否则 `node_modules` 与产物目录仍会被扫描（L231）
- 问题：只含 `ignores` 的配置对象是「全局 ignores」，作用与位置无关；放在末尾同样全局生效。文中据此给出的「必须放最前，否则仍被扫描」是错的（只有 `ignores` 与其它键同处一个对象时，位置才影响该块作用域）。
- 证据/复现：ESLint 9.9.0 实测：`[{rules:{'no-console':'error'}},{ignores:['**/skip.js']}]` 与把 ignores 放最前，结果一致，`skip.js` 均被排除（只报 a.js）。
- 建议：改为「全局 ignores 建议写在最前以利于阅读，但位置不影响其全局生效；当 `ignores` 与 `rules` 同处一个配置块时，它才只作用于该块」。

#### [硬错] 参考链接指向错误仓库
- 位置：L291
- 原文：> https://github.com/niklasvh/eslint-plugin-import
- 问题：`eslint-plugin-import` 官方仓库是 `import-js/eslint-plugin-import`；`niklasvh` 是 html2canvas 作者，链接错误。
- 证据/复现：npm 包 eslint-plugin-import 的 repository 字段为 git+https://github.com/import-js/eslint-plugin-import.git。
- 建议：改为 https://github.com/import-js/eslint-plugin-import。

#### [严谨性] 课堂用语残留「课程里」
- 位置：L23、L44、L48、L115、L119（共 5 处）
- 原文：> 课程里踩过一次…（L23）；课程里的处理是…（L44）；按课程里的结构…（L48）等
- 问题：残留授课语。
- 建议：改为「实际项目中」「实践中」等中性表述。

#### [严谨性] 把 eslint.config.mjs 说成「默认配置文件名」
- 位置：L167
- 原文：> `eslint.config.mjs` | ESLint 9 | flat config 的默认配置文件名，`mjs` 显式声明 ESM
- 问题：flat config 的默认文件名是 `eslint.config.js`；`.mjs/.cjs/.ts` 亦被支持但非「默认」。
- 建议：改为「flat config 支持的配置文件名之一，用 .mjs 显式声明 ESM」。

### 5. 深入前端-前端工程化-低代码三包引入方式的产物与边界.md

#### [硬错] 形态二产物表：合计与分项对不上，且「六个文件」只列五个
- 位置：L164、L166–L173
- 原文：> 产物因此变成六个文件。（L164）；表中 `index.js 12944 / index.d.ts 610 / index.css 3996 / index.js.map 44680 / index.css.map 8069 / 合计 73687`（L166–L173）
- 问题：分项相加 = 12944+610+3996+44680+8069 = **70299**，与「合计 73687」差 **3388** 字节；且正文称「六个文件」但表内只列 5 个。说明漏列了一个约 3388 字节的文件，合计却把它算进去了。
- 证据/复现：脚本核算 `12944+610+3996+44680+8069 = 70299`；`73687-70299 = 3388`。
- 建议：补上第 6 个文件（约 3388B）使合计自洽，或将「六个」改为「五个」并同步合计。

#### [存疑] 运行环境版本 Node 20.20.2 / npm 10.8.2 配对可疑
- 位置：L306
- 原文：> 本文所有数字来自 `docker.1ms.run/library/node:20-alpine` 容器，Node 20.20.2，npm 10.8.2。
- 问题：npm 10.8.2 随 Node 20.17.x 发布，Node 20.20.x 通常自带更高 npm；且 Node 20.20.2 是否为真实发布版本需核实。
- 证据/复现：缺——需二次复核（建议核对 Node 20.x 各版本的 npm 内置版本表）。
- 建议：核对容器内实际 `node -v`/`npm -v` 输出后据实填写。

#### [严谨性] 跨篇引用「本系列已有专篇」「下一篇」
- 位置：L40、L137
- 原文：> 这些题目在本系列已有专篇，本文只在必要处引用结论（L40）；下一篇会把三种解析规则下的实测结果摆出来（L137）
- 问题：属明令禁止的跨篇引用（含「下一篇」）。
- 建议：改为自包含表述或删去指向他篇的句子。
