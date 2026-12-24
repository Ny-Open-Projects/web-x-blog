# Batch 13 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

> 复现环境：Node v22.23.4；react-router / react-router-dom 6.22.3；husky 9.1.7；cspell 8；脚本与临时工程均在 /tmp/r13、/tmp/rrtest 下，未触碰 work/source。

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-嵌套路由与Outlet的上下文传递.md | 2 | 1 | 1 | 扁平写法重挂载、Outlet 抛错两处必改 |
| 深入前端-React18-提交前质量闸门husky与lint-staged与cspell.md | 4 | 0 | 0 | husky 版本口径混用、Demo 不可跑、Windows 因果不成立 |
| 深入前端-React18-组件库的主题按需加载与发布.md | 1 | 1 | 2 | 变体数 7 与文档站篇的 8 自相矛盾 |
| 深入前端-React18-组件库的文档站用例与质量闸门.md | 0 | 1 | 4 | 无硬错；CJS 冒烟脚本与 ESM 包冲突待核 |
| 深入前端-React18-路由历史模式与手写Router的实现.md | 1 | 0 | 4 | Demo 首帧崩溃，与「可运行」自述相反 |

代码围栏：5 篇均为偶数且闭合（24/28/10/10/32 个），无未闭合；H1 均只有 1 个（第 2 篇 grep 到的 L57/L85/L419/L443 均在代码围栏内，是 shell 注释，不构成多 H1）。

## 逐篇明细

### 1. 深入前端-React18-嵌套路由与Outlet的上下文传递.md

#### [硬错] 扁平写法里 `Layout` 不会随路由切换卸载重建
- 位置：L45（关联 L386-L392 难点二、L457 易错）
- 原文：> 每次切路由，`Layout` 都是一个新的 element，React 会卸载旧的再挂载新的。侧边栏的展开状态、滚动位置、输入框里没提交的搜索词，全部重置。
- 问题：React 按「组件类型 + 树中位置」复用 fiber，不按 element 引用是否新建来判断。L36-L40 的扁平写法虽然每个路由各自创建 `<Layout>`，但组件类型相同、在 `<Routes>`/`RouterProvider` 输出里处于同一层级，React 就地更新，只替换 `children`，Layout 的 `useState`、DOM 滚动位置全部保留。因此「侧边栏状态全部重置」不成立；难点二 L388「已改成嵌套结构，侧边栏折叠状态仍然重置」也不可复现，是建立在同一错误前提上的虚构现状。
- 证据/复现：/tmp/rrtest/remount.mjs（createMemoryRouter + RouterProvider，路由写法与 L36-L40 一致）、/tmp/rrtest/remount2.mjs（组件式 `<Routes>` + Link），Layout 内 `useEffect(..., [])` 计挂载次数：
  ```
  首屏 Layout 挂载次数 = 1
  切到 /orders 后 Layout 挂载次数 = 1
  再切到 /orders/1024 后 Layout 挂载次数 = 1
  组件式 <Routes>：首屏 = 1，点击 Link 后 = 1
  ```
  react-router 6.22 的 `_renderMatches` 用 `reduceRight` 生成 `RenderedRoute`，全程未加 `key`，同位同类型必然复用。
- 建议：把嵌套路由的收益改为「布局与页面在路由表里显式分层、配合 Outlet 组合与 data API（loader/errorElement）」，删除「扁平写法会重挂载」这条因果；若要保留该论证，必须给出真正触发重挂载的写法（不同 Layout 组件、或给容器加 `key`）并说明前提。
- 等级：硬错

#### [硬错] `<Outlet />` 在路由上下文之外不会抛错，且与本篇「静默空白」主线自相矛盾
- 位置：L128（对照 L124、L382、L413）
- 原文：> `Outlet` 只在路由上下文中有效。把它写在路由树之外、或者在没有 `Outlet` 祖先的组件里，会直接抛错提示不在路由上下文中。
- 问题：实测不抛错，渲染为空。`useOutlet` 的实现是 `let outlet = useContext(RouteContext).outlet; if (outlet) {...} return outlet`，`RouteContext` 默认值 `{ outlet: null, matches: [], isDataRoute: false }`，所以无上下文时返回 null，没有任何 invariant。这与本篇反复强调的「漏写 Outlet 不报错、静默空白」是同一机制，前后口径冲突。
- 证据/复现：`react-dom/server` 渲染（/tmp/rrtest/outlet_test.mjs）：
  ```
  Outlet 在路由外渲染结果 = "<div></div>" （未抛错）
  ```
- 建议：改为「不会抛错，静默渲染为空，和漏写 Outlet 的表现一样，只能用 `useMatches()` 区分」；若要举会抛错的例子，应换成 `useLocation`/`useNavigate` 在 `<Router>` 外（这两个才抛错）。
- 等级：硬错

#### [存疑] `<Navigate replace />` 与 index 路由的「历史栈记录」说法含混甚至相反
- 位置：L245
- 原文：> 父路由想默认展示某个子页面，用 `index: true` 指向它，或者用 `<Navigate to="orders" replace />`。后者会在历史栈里留下一条记录，前者不会。
- 问题：`replace` 的语义是替换当前历史条目，不新增条目（若指「新增一条」则与 replace 目的相反）。写 `replace` 又强调「留下一条记录」，读者极易理解为新增一条 history entry，属误导。
- 证据/复现：createMemoryRouter 实测（/tmp/rrtest/nav_test.mjs）：`replace 后 action: REPLACE`，普通导航 `action: PUSH`。React Router 文档亦说明 replace 为「替换当前条目」。
- 建议：改为「`<Navigate replace />` 会替换当前历史条目，后退回不到原页面；index 路由只是渲染默认子路由，URL 与历史都不变」，或把「留下记录」明确写成「覆盖当前条目」。
- 等级：存疑（表述歧义，需作者明确口径；若原意是「新增一条」则为硬错）

#### [严谨性] 「JSX 在编译期就固定了」过度概括
- 位置：L290
- 原文：> 组件式写法做不到这一点，因为 JSX 在编译期就固定了。
- 问题：JSX 只是 `createElement` 的语法糖，路由表完全可以在运行时拼装（`<Routes>{list.map(...)}</Routes>`、`createRoutesFromElements` 接受动态 JSX），「编译期固定」不是组件式写法的本质限制；动态增删路由的差异在数据 API 的 `router` 实例能力上，不在 JSX。
- 建议：改为「组件式写法没有 router 实例可供 `dispose()` 重建，动态过滤要在渲染前完成」。
- 等级：严谨性

### 2. 深入前端-React18-提交前质量闸门husky与lint-staged与cspell.md

#### [硬错] husky 的 `core.hooksPath` 被写成 `.husky`，与文中推荐的 `npx husky init`（v9）不符
- 位置：L68、L311（对照 L72、L89）
- 原文：> husky 的核心动作只有一个：执行 `git config core.hooksPath .husky`。
- 问题：`npx husky init` 是 v9 命令，v9 的安装逻辑是 `git config core.hooksPath .husky/_`（钩子入口在 `.husky/_`，再由 `h` 转发到 `.husky/pre-commit`）。同时 v9 已把 `.husky/_/husky.sh` 换成只打印 DEPRECATED 的占位脚本（v10 直接失败），所以 L86-L89「旧形态能正常执行」在 v9 下会额外打印弃用警告。全文把 v8 的机制（`core.hooksPath=.husky`、`_/husky.sh` 头部）与 v9 的命令（`init`）混用。
- 证据/复现：husky 9.1.7 源码 `node_modules/husky/index.js`：
  ```
  c.spawnSync('git', ['config', 'core.hooksPath', `${d}/_`])   // d 默认为 '.husky'
  msg = `echo "husky - DEPRECATED ... They WILL FAIL in v10.0.0"`
  ```
- 建议：统一版本口径。若按 v9 讲，`core.hooksPath` 写 `.husky/_`，并说明 `.husky/pre-commit` 是用户脚本、`.husky/_` 是入口；若要讲仓库里的旧形态，明确标注「husky 5-8 的写法，安装命令是 `husky install`，不是 `init`」。
- 等级：硬错

#### [硬错] Docker 无 `.git` 时 husky 并不失败，`prepare` 不会中断安装
- 位置：L315、L328
- 原文：> Docker 构建里如果没有 `.git`，`prepare` 里的 `husky` 会失败，要加 `|| true` 或用 `HUSKY=0` 跳过。
- 问题：v9 的 `husky` 在找不到 `.git` 时只打印 `.git can't be found` 并以 0 退出，`npm install` 的 `prepare` 因此照常成功，不需要 `|| true`。（v5-v8 的 `husky install` 才会非零退出，这又是一处版本混用。）
- 证据/复现：在无 `.git` 的工程内直接运行 husky 9.1.7（/tmp/rrtest）：
  ```
  .git can't be foundhusky 退出码=0
  再次退出码=0
  ```
- 建议：改成「v9 下会打印 `.git can't be found` 并静默跳过，安装不中断；若用的是 husky 8，才需要 `|| true` 或 `HUSKY=0`」；追问答案（L328）同步修正。
- 等级：硬错

#### [硬错] 「四步能跑通」的 Demo 缺 `spellcheck` 脚本与 lint-staged 配置，跑不出文中预期输出
- 位置：L408-L421、L450-L457（对照 L249-L251 的脚本定义）
- 原文：> 从零搭一条最小闸门，四步能跑通。……把变量改成 `Button` 再提交，`pre-commit` 通过，接着 `commit-msg` 校验提交信息格式，全绿才算完成。
- 问题：Demo 只做了 `pnpm add -D` 与 `npx husky init`，随后的 `.husky/pre-commit` 直接调用 `pnpm spellcheck`，但全文从未给新工程写入 `scripts.spellcheck`（L249 的脚本属于前面的真实仓库，扫描路径还是 `(packages|apps)/**`，新工程里不存在）；同时 `npx lint-staged` 也没有任何 `lint-staged` 配置字段。结果第一次 `git commit` 就以「Missing script」失败，不可能出现「预期看到 cspell 报 `Buttom` 未知」。
- 证据/复现：等价验证（本机无 pnpm，用 npm 等价）：
  ```
  $ npm run spellcheck
  npm error Missing script: "spellcheck"
  exit=1
  ```
  另：`init` 生成的钩子内容取自 `npm_config_user_agent`，pnpm 环境下是 `pnpm test` 而非 L416 写的 `npm test`。
- 建议：Demo 补齐 `scripts.spellcheck`（`cspell lint --dot --gitignore "src/**/*.{ts,tsx}"`）、`package.json` 的 `lint-staged` 分组与最小 `eslint.config.js`；或明确声明「本 Demo 只演示钩子接线，检查命令见前文」。
- 等级：硬错

#### [硬错] 「Windows 不认 `@()` 所以扫不到文件」的因果不成立
- 位置：L256、L286-L292（难点二）
- 原文：> 路径用了 `@(html|js|...)` 这种扩展名分组语法，这是 bash 的扩展通配。Windows 的默认 shell 是 cmd，不认这个语法，把整串当字面量传给 cspell，cspell 找不到匹配文件，按「无文件可检查」返回零。
- 问题：`@()` 的展开本来就由 cspell 内部的 glob 引擎负责，shell 是否展开不影响结果。把整串当作字面量交给 cspell 恰恰是正确路径：实测带引号（模拟 cmd 透传字面量）时 cspell 正常匹配到文件并报错退出 1。因此「不加引号 / Windows 上会扫不到文件还显示通过」不成立，难点二的根因与「加双引号」这条解法都需要重写。
- 证据/复现（/tmp/r13/csp，cspell 8）：
  ```
  $ npx cspell lint "packages/**/*.@(ts|tsx)"      # 引号内字面量，等价 cmd 透传
  packages/ui/a.ts:1:14 - Unknown word (Buttom) fix: (Button, Bottom)
  CSpell: Files checked: 1, Issues found: 1 in 1 file.
  exit=1
  ```
- 建议：若确在 Windows 复现过漏检，需换别的解释定位（路径分隔符、`--gitignore` 命中、`.cspellcache` 脏缓存、npm 的 `script-shell`）；否则把难点二改为可复现的真实差异，不要归因于 `@()`。
- 等级：硬错（因果被实测反驳；若原症状真实存在，则需补一次 Windows 复现证据）

### 3. 深入前端-React18-组件库的主题按需加载与发布.md

#### [硬错] 变体数是「七种」还是「八种」，与同批次文档站篇直接冲突
- 位置：L17、L27（对照 L229 与「组件库的文档站用例与质量闸门.md」L60、L66、L157）
- 原文：> 键是变体名：default、filled、light、outline、transparent、white、subtle 等 …… 变体表把七种外观的差异压在一个文件里
- 问题：同一个 `variantMap`，本篇列 7 个（漏了 `gradient`）并写死「七种外观」，文档站篇明确写「`variantMap` 也正好有八个键」「`buttonVariants` 同样列出八项」「示例 Variant.tsx 覆盖 default、filled、gradient、light、outline、subtle、transparent、white 八种」。两篇对同一数据口径矛盾，且本篇的「等」字与「七种」互斥。
- 证据/复现：两篇枚举取并集 = {default, filled, gradient, light, outline, subtle, transparent, white}，共 8 个；本篇正文只出现 7 个，缺 gradient。
- 建议：本篇统一改为八种并补 `gradient`；若确实只有七种，则文档站篇需同步修正（建议以仓库源码 `variantMap` 键数为准，二次复核后两篇一起改）。
- 等级：硬错

#### [存疑] `outputs: ["dist/**"]` 与 ui 包实际产物目录 `es` 不匹配
- 位置：L104（对照 L71、L127 与本篇「文档站…」L132）
- 原文：> 任务编排配置里 `build` 声明了 `dependsOn: ["^build"]` 且 `outputs: ["dist/**"]`……这里的缓存命中后能真正恢复产物。
- 问题：本篇 L71 明确写 ui 包 tsup `outDir: 'es'`，L142 的基线脚本也读 `packages/ui/es`，文档站产物在 `docs-dist`。若 `outputs` 只声明 `dist/**`，则缓存无法恢复 `es/` 与 `docs-dist/`，「缓存命中后能真正恢复产物」的结论与配置不自洽。
- 证据/复现：无本地仓库可查，无法核到 turbo.json 原文；需要 `turbo.json` 中 `build.outputs` 的实际数组（是否还有 `es/**`、`docs-dist/**`）。
- 建议：补全 outputs 列表或修改结论；若原文确有 `dist/**`，说明该包还有一份 dist 产物并交代它与 `es` 的关系。
- 等级：存疑（缺 turbo.json 原文）

#### [严谨性] 多处跨篇/外部引用，读者无从核对
- 位置：L9、L65、L104
- 原文：> 与工程化章「组件库技术栈全景」那篇的分工是……与「peerDependencies 与宿主 React 单例约束」那篇的分工是……；这与 React 性能篇里讲的 memo 失效是同一个问题；这与另一个仓库里 `outputs` 为空的情况不同
- 问题：成篇后读者看不到「那篇」「React 性能篇」「另一个仓库」，属跨篇引用与外部对比残留；「另一个仓库」尤其无法验证。
- 建议：删除引用或改为自洽表述（例如「memo 失效的机制同理：依赖引用不变就不会重算」）；确实需要对比时，在本篇内给出被对比一方的关键配置。
- 等级：严谨性

#### [严谨性] 标题与本篇文件名、同批次篇目的命名规范不一致
- 位置：L1
- 原文：> # 组件库的主题、按需加载与发布校验
- 问题：文件名为「深入前端-React18-组件库的主题按需加载与发布.md」，同批次第 1、2、5 篇 H1 都是「深入前端: React18-…」，本篇（及文档站篇）去掉了系列前缀、且标题用词与文件名（「主题按需加载与发布」vs「主题、按需加载与发布校验」）不一致，转博客后侧边栏/目录会出现两种命名。
- 建议：统一为 `# 深入前端: React18-组件库的主题按需加载与发布`。
- 等级：严谨性

### 4. 深入前端-React18-组件库的文档站用例与质量闸门.md

#### [存疑] 产物冒烟脚本用 CJS `require` 加载 ESM-only 包，可能直接报错
- 位置：L96（对照「组件库的主题按需加载与发布.md」L91-L95）
- 原文：> `const pkg = require('@acme/ui');`
- 问题：同批次另一篇给出的包配置是 `"type": "module"` 且 `exports` 只有 `{ types, import }`，没有 `require` 条件。对这样的包执行 `require('@acme/ui')` 会命中 `ERR_PACKAGE_PATH_NOT_EXPORTED`（Node 22 即便支持 require(esm)，也需要 exports 里有对应条件或走 `.js` 直连）。冒烟脚本会先挂在加载上，测不到产物。
- 证据/复现：无可安装的真实包，未能实跑；依据 Node 的 exports 条件解析规则与同批次 L91-L95 的配置推断，需以仓库实际 `package.json` 为准（若真实包同时提供 `require` 条件则不成问题）。
- 建议：改为 `import('@acme/ui')` 或用 `createRequire` 并同时补齐 `exports.require`；在文中注明「若包为 ESM-only，冒烟脚本需用动态 import」。
- 等级：存疑

#### [严谨性] 中英混用残留（`yet`、`isolation`）
- 位置：L200、L209
- 原文：> Variant 覆盖了八个变体 yet 没有导出……；问：code 标签里的示例能不能 isolation？
- 问题：`yet` 是英文连词残留；「能不能 isolation」缺动词、中英混搭，读不通。
- 建议：改为「Variant 覆盖了八个变体，却没有被导出」；「code 标签里的示例能不能做隔离？」。
- 等级：严谨性

#### [严谨性] 「至少有一种没有可见用例」明显低估，与本篇结论不一致
- 位置：L62（对照 L68、L157）
- 原文：> 结果是：八种变体里至少有一种没有可见用例，改坏 `gradient` 的样式没有人会从文档站发现。
- 问题：L68/L157 已确认 `Variant.tsx` 整体未导出，文档站只剩 Basic（default 变体）与 Disabled（禁用态）。也就是说八种变体里至多 1 种可见、至少 7 种没有用例，「至少有一种」把问题说小了，与「整个 Variant 不进入构建」的结论不匹配。
- 建议：改为「八个变体里只有 Basic 可能覆盖到的 default 可见，其余七个（含 gradient）在文档站完全没有用例」。
- 等级：严谨性

#### [严谨性] 跨篇引用「那篇」
- 位置：L9
- 原文：> 与工程化章「文档站即用例的 demo 加载与构建」那篇的分工是……与组件库主题按需发布那篇的分工是……
- 问题：成篇后读者无从对照，属跨篇引用残留。
- 建议：删掉「那篇」式对比，或改为一句话自述本篇边界（「本篇只讲用例组织与闸门，不提 demo 的加载机制」）。
- 等级：严谨性

#### [严谨性] 「容器里没有 GPU，截图要在固定平台上生成」因果跳跃
- 位置：L118（另见 L222）
- 原文：> 但容器里没有 GPU，截图要在固定平台上生成。
- 问题：无 GPU 不妨碍 headless 截图（Chromium 走 SwiftShader 软件渲染）；真正导致跨机差异的是浏览器版本、字体、DPR 与渲染后端。「没有 GPU」推不出「必须在固定平台生成」。
- 建议：改为「容器一般没有 GPU，字体与渲染后端可能与本地不一致，因此要固定浏览器版本、字体与镜像，再生成基线」。
- 等级：严谨性

### 5. 深入前端-React18-路由历史模式与手写Router的实现.md

#### [硬错] Demo 首帧崩溃：Memory History 的 `location` 是字符串，却按对象取 `.pathname`
- 位置：L324、L369-L370（对照 L88、L296「完整可运行」、L3「所有代码均可运行验证」、L598）
- 原文：> `get location() { return stack[index] }` …… `const loc = useLocation(router.history)` → `const matched = matchRoutes(router.routes, loc.pathname)`
- 问题：`createMemoryHistory().location` 返回 `stack[index]`，即字符串 `'/'`；`loc.pathname` 为 `undefined`，`matchRoutes` 里 `pathname.match(...)` 首帧即抛 `TypeError`，页面全白，与「完整可运行」「所有代码均可运行验证」「代码是否可运行：是」相反。L196-L197 的 `RouterProvider` 骨架同样有此问题。
- 证据/复现：/tmp/r13/a5_crash.js 按 L319-L370 原样复刻（去掉 React）：
  ```
  typeof loc = string | loc = "/"
  loc.pathname = undefined
  首帧抛错: TypeError - Cannot read properties of undefined (reading 'match')
  改成 { pathname } 后: /
  ```
- 建议：`location` 统一返回对象（`get location() { return { pathname: stack[index] } }`），或在 `RouterProvider` 里写 `matchRoutes(router.routes, loc)` / `loc.pathname ?? loc`；并同步修正 L3、L296、L598 的「可运行」表述。
- 等级：硬错

#### [严谨性] 「课程素材」「素材的 VLM 结构化分析」等课堂/管线残留 7 处
- 位置：L29、L48、L76、L108、L170、L215、L225
- 原文：> 课程素材把路由的核心关注点归纳为三个方面……；素材的 VLM 结构化分析明确指出……；素材指出「很多开发者诟病 React Router 类型不安全」
- 问题：对外文章不应出现「课程素材」「VLM 结构化分析」这类内部管线用语，读者不知道素材是什么；「VLM 结构化分析」尤其暴露生成流程。
- 建议：改为直接陈述（「路由的核心关注点可以归纳为…」「一个常见结论是…」），删除所有「素材」来源标注。
- 等级：严谨性

#### [严谨性] 文末残留模板评分行
- 位置：L598
- 原文：> 相关度：100%。是否需要继续：否。代码是否可运行：是。
- 问题：评分模板行残留，且其中「代码是否可运行：是」与本篇 Demo 首帧崩溃直接矛盾。
- 建议：整行删除。
- 等级：严谨性

#### [严谨性] 「popstate 是浏览器唯一会主动抛出的历史事件」过度绝对
- 位置：L510
- 原文：> 答：拿得到，前提是 Browser 模式下监听了 `popstate`，它是浏览器唯一会主动抛出的历史事件。
- 问题：Hash 模式下后退触发的是 `hashchange` 而不是 `popstate`（本篇 L73 自己就监听了 `hashchange`），「唯一」与自身前文冲突；准确说法是「Browser 模式下历史导航只会触发 `popstate`」。
- 建议：限定到 Browser 模式再下结论。
- 等级：严谨性

#### [严谨性] 注释「不入队刷新」表述不通
- 位置：L57
- 原文：> `history.pushState(null, '', to)   // 改变 URL，不入队刷新`
- 问题：疑为「不触发刷新」笔误，「不入队」在这里没有对应语义（历史入栈恰恰是 pushState 的行为）。
- 建议：改为「改变 URL，不刷新页面，并新增一条历史记录」。
- 等级：严谨性
