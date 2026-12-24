# Batch 57 第一遍检查报告
> 审核范围：14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-低代码-画布组件的坐标映射与缩放.md | 1 | 2 | 1 | 需修 |
| 深入前端-低代码-管理端与运行端的分仓边界.md | 0 | 3 | 1 | 小修 |
| 深入前端-低代码-自动补全的静态清单与动态求值.md | 1 | 1 | 1 | 需修 |
| 深入前端-低代码-虚拟区域碰撞检测与编排引擎实现.md | 3 | 1 | 1 | 需修 |
| 深入前端-低代码-表达式求值的词法作用域链.md | 1 | 2 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-低代码-画布组件的坐标映射与缩放.md

#### [硬错] 「除以缩放系数保持屏幕 12px」与 Demo 的实际屏幕像素相反
- 位置：L156、L343、L355、L373
- 原文：> L156「正确做法是把常量除以缩放系数，让屏幕上看到的检测带始终是 12 像素。」；L343 `const band = 12 / scale`；L355 `bar.style.height = band + 'px'`；L373「把缩放调到 0.5 再拖动，指示带宽度仍是屏幕上的 12 像素……改成 `const band = 12`，缩放后命中范围视觉上变成一半」。
- 问题：Demo 的 `bar` 挂在 body（L284、L268），命中比较用的 `a.top` 来自 `getBoundingClientRect`（L300，屏幕像素）、`e.clientY` 是屏幕像素，`band` 直接加在该坐标系里，因此 `band` 就是屏幕像素。屏幕高度等于 `12/scale`：0.5 倍时是 24px，2 倍时是 6px，既不是恒定 12px，也不是「改成 12 会变成一半」（改成 12 反而是恒定 12px）。同篇纲要 L26、面试考点 L516 沿用同一错误结论。
- 证据/复现：`/usr/local/bin/node -e 'for (const k of [1,0.5,2]) { const band = 12/k; console.log("scale="+k+" band="+band+"px(screen)") }'` → `scale=1 band=12px(screen) / scale=0.5 band=24px(screen) / scale=2 band=6px(screen)`。
- 建议：按实际挂载位置二选一并统一全文：若检测带以屏幕像素为基准，命中比较和 `#bar.style.height` 都写 `12`；若想覆盖固定 12 个内容像素，应写 `12 * scale`。同时改写 L373 的运行说明与 L516 的面试答案。

#### [存疑] 「滚动容器底部被裁 40 像素」只有静态推演，无浏览器实测
- 位置：L66-L70、L385
- 原文：> L68「两个子元素的高度相加是外框高度加 40 像素……滚动容器的最后 40 像素被裁掉」；L385「底部裁切 40 像素是从这些声明推导的结论，没有运行验证，属于静态推演。」
- 问题：文章自己承认没跑过；缺实际 CSS 声明（`height`/`box-sizing`/`flex` 收缩规则）与浏览器截图，无法排除 flex 子项自动收缩导致不溢出。
- 证据/复现：`Glob **/package.json` 于课程目录 → No files found；缺画布组件源码与可运行页面，无法核对高度链条。
- 建议：补源码片段（外框、标题栏、`.page-content` 的真实声明）和一次滚到底部的实测截图，或把语气从「结果是」改为「在以下声明下会」。

#### [存疑] 「检索三个关键词零命中」无命令与输出
- 位置：L146、L391、L512
- 原文：> L146「在应用源码目录里检索缩放相关的三个关键词，没有任何命中」；L391「依据是在应用源码目录检索三个关键词零命中」。
- 问题：未给出关键词、检索路径、命令和输出；工作区没有对应应用源码，无法复核。「零命中」是全文标题立论的基础证据。
- 证据/复现：`Glob **/{package.json,codeSandbox.ts,virtual-area.ts,turbo.json}` 于 `work/source/39.…` → No files found；缺应用源码目录与检索日志。
- 建议：列出三个关键词、`rg` 命令和空输出，或注明「基于某次取证截图」。

#### [严谨性] 课堂残留措辞
- 位置：L395
- 原文：> 「一处素材层面的边界需要说明。画布组件的源文件里有一大段被注释掉的示例数据，约 150 行……」
- 问题：「素材层面」是课程讲稿用语，博客正文宜改为「源码层面」；且「约 150 行」未给文件与行号。
- 证据/复现：全文检索命中 L395；缺源文件行号证据。
- 建议：改为「源码中的一处边界」，并补全文件名与行号范围。

### 2. 深入前端-低代码-管理端与运行端的分仓边界.md

#### [存疑] 多处源码级断言缺原始配置/源码证据
- 位置：L59-L80、L132-L157、L184-L210
- 原文：> L61-L66 三行 `pnpm-workspace.yaml`；L76「有十个源文件」；L134 `await app.listen(8082)`；L150 `target: 'http://localhost:8080'`；L196「这个项目的共享包把 React 放在 peer 里」；L198「共享包用 tsup 产出 `build/esm`，`exports` 只暴露 `import` 条件」。
- 问题：这些是全文的取证基石（端口漂移、双份 React、入口条件），但工作区未提供 `pnpm-workspace.yaml`、`turbo.json`、各包 `package.json` 与 server 源码，无法逐条核对；虚构 API 检查也无法完成。
- 证据/复现：`Glob **/{package.json,codeSandbox.ts,virtual-area.ts,turbo.json}` 于 `work/source/39.…` → No files found；缺原仓库快照或文件级摘录。
- 建议：为每个断言附真实文件路径 + 行号摘录；「十个源文件」给出 `ls` 结果。参考文档 L388 `https://turborepo.com/docs/reference/configuration` 经 WebFetch 可访问并重定向到 `turborepo.dev`，非 404；文中「`outputs: []` 表示缓存命中不恢复文件」与该页 `outputs` 说明一致，此点无需改。

#### [存疑] Demo 声称「前后端共用同一个出处」但代码里是两个环境变量
- 位置：L279-L300
- 原文：> L281 `await app.listen(Number(process.env.RUNNER_PORT ?? 8083))`；L293 `target: \`http://localhost:${process.env.BUILDER_PORT ?? 8082}\``；L300「端口从环境变量读取，前后端共用同一个出处。」
- 问题：Demo 里 runner 服务读 `RUNNER_PORT`，builder 代理读 `BUILDER_PORT`，是两个出处；且 Demo 没有 builder server 的 `listen`，无法证明 builder 前后端共用变量。若要表达「同一端共用」，代码未展示。
- 证据/复现：逐行对照 L281 与 L293；缺 builder `main.ts` 片段。
- 建议：把 runner 服务也改为读与前端代理相同的变量名，或把结论改成「各端内部由同一变量提供，builder 与 runner 各自持有独立端口变量」。

#### [存疑] 未验证构建产物是否零依赖、无版本/发布策略证据
- 位置：L180-L210、L236、L369
- 原文：> L196「React 放 peer 里方向是对的」；L369「保留外部依赖、严格声明 peer，是成本更高但唯一正确的方向」。
- 问题：检查重点是「构建产物是否零依赖、发布与版本号策略」；文中只有源码侧 `peerDependencies`/`exports` 推断，没有 `tsup.config.ts` 的 `external`、产物 `import` 头、打包体积或 `npm pack --dry-run`，也没有任何版本号策略。
- 证据/复现：工作区无源码（`Glob **/{package.json,tsup.config.ts}` → No files found）；缺构建产物与发布流水线证据。
- 建议：补 `tsup` 的 `external: ['react','react-dom']` 配置与产物第一行导入，或明确写「产物依赖未验证」。API 表 L247 的 `ConfigModule.forRoot` 是 NestJS 真实 API，非虚构，可保留。

#### [严谨性] 「取证」与「建议」口吻混用
- 位置：L238-L249
- 原文：> L247「配置里的连接信息不应跨端共享」。
- 问题：结构层面 20 个围栏成对、mermaid 1 块、表格列数一致，参考链接 WebFetch 可达；但 L247 的决策属于建议而非仓库事实，与前面「仓库取证」口吻混用。
- 证据/复现：`python3` 脚本统计围栏 20（偶数）、表格列数不匹配 0；WebFetch 抽查 `turborepo.com/docs/reference/configuration`、`reactrouter.com/start/declarative/routing` 均返回正文。
- 建议：在「取证」与「建议」段落间显式分隔，或将 L247 改为「建议：配置里的连接信息不应跨端共享」。

### 3. 深入前端-低代码-自动补全的静态清单与动态求值.md

#### [硬错] Demo 运行说明的替换起点算错一位
- 位置：L323、L361-363、L369
- 原文：> L323 `from: matched.from + (matched.text.length - typed.length)`；L361 `const result = source(fakeContext('{{ user.'))`；L369「跑完会看到替换起点是四，正好落在两个花括号与一个空格之后，光标在八。替换区间是四到八」。
- 问题：`'{{ user.'` 长度为 8，匹配文本即全文，`typed = 'user.'` 长度 5，`matched.from = 0`，所以 `from = 0 + (8 - 5) = 3`，不是 4；「两个花括号与一个空格之后」的下标正是 3。
- 证据/复现：`/usr/local/bin/node -e 'const text="{{ user."; const m=text.match(/\{\{\s*[\w.$]*$/); const typed=m[0].replace(/^\{\{\s*/,""); console.log(JSON.stringify({pos:text.length,from:0+(m[0].length-typed.length),typed}))'` → `{"pos":8,"from":3,"typed":"user."}`。
- 建议：把 L369 的「四」「四到八」改为「三」「三到八」，并核对 L362 日志输出。

#### [存疑] 两个补全源与定时器的源码断言无法复核
- 位置：L101-L120、L128-L130、L154-L168、L176-L198
- 原文：> L103「动态源的写法是起点等于匹配起点加光标位置」；L130「起点与终点永远不相等」；L154「静态清单的七项是四个声明关键字、两个对象名、一个函数名」；L162「其中四个是小写，三个是首字母大写」；L178「一个定时器每秒往数组末尾推入一个新字符串」。
- 问题：文章把源码事实作为论证链，但工作区没有 CodeMirror 补全源文件与 `package.json`，七项的类型值、正则字面量、`setInterval` 位置均无法逐项核对。
- 证据/复现：`Glob **/package.json` 于课程目录 → No files found；缺补全源文件与类型文件。
- 建议：贴出两个补全源函数与类型文件的原文行号，特别是 `from: word.from + context.pos` 和七项 `type` 值。

#### [严谨性] 「短文档里所有位置都是个位数」与同篇示例自相矛盾
- 位置：L105、L456
- 原文：> L456「短文档里所有位置都是个位数，`from + pos` 与 `to` 的差值恰好为零」；L105「光标位置是十二，匹配起点是零。相加得到十二」。
- 问题：示例光标位置是 12，不是个位数；论证「短文档」的边界条件表述不准。
- 证据/复现：直接对照 L105 与 L456 的数字；无需外部依赖。
- 建议：改为「在 `from=0` 且 `pos=to` 的特殊情形下差值恰好为零；一般文档不成立」。

### 4. 深入前端-低代码-虚拟区域碰撞检测与编排引擎实现.md

#### [硬错] dragStart 先生成区域后写 dragId，自拖过滤条件在生成时必然失效
- 位置：L169、L309、L313、L179、L771
- 原文：> L169「`nodeId === dragItem.dragId`）{ continue }」；L309 `generateAreas()`；L313 `dragItem.dragId = dom.getAttribute('data-node') as string`；L179「最后一条尤其重要，拖拽源不能作为自己的插入目标」。
- 问题：按文中给出的执行顺序，`generateAreas()` 在 `dragItem.dragId` 赋值之前调用。此时 `dragId` 仍是上一次 `dragEnd` 清空后的空串（L387），过滤条件不会排除本次被拖节点，它自己的检测带仍在 `nodeAreas` 中，与 L179/L771 的论断相反。
- 证据/复现：`/usr/local/bin/node -e 'let dragId=""; const nodes=["node-0","node-1","node-2"]; const areas=nodes.filter(n=>n!==dragId); console.log("generateAreas() 时:",areas); dragId="node-1"; console.log("实际被拖:",dragId)'` → `generateAreas() 时: [ 'node-0', 'node-1', 'node-2' ] / 实际被拖: node-1`。
- 建议：把 L312-L313 的 `dom` / `dragItem.dragId` 赋值提到 L309 `generateAreas()` 之前，并补一条「自拖不命中」的断言用例。

#### [硬错] 「区域数约 2n」与区域生成规则不符
- 位置：L196-L216、L698、L744
- 原文：> L744「`nodeAreas.find` 为 O(m)，m 为区域数（约 2n）」；L698「为每个节点生成 `top` 检测带，为末节点额外生成 `bottom` 检测带」。
- 问题：按文中规则，每个节点 1 个前/上区域，每个容器只在末节点多 1 个后/下区域，因此 k 个容器、n 个节点时 m = n + k，不是约 2n。n=100、k=1 时是 101 而非 200。同篇 L745 又写 `nodeAreas` 为 O(n)，量级结论不一致。
- 证据/复现：`/usr/local/bin/node -e 'for (const n of [3,10,100]) console.log(`n=${n}: 2n=${2*n}, 实际=n+1=${n+1}`)'` → `n=3: 2n=6, 实际=n+1=4 / n=10: 2n=20, 实际=n+1=11 / n=100: 2n=200, 实际=n+1=101`。
- 建议：改为「m = n + 容器数，单容器时约 n+1，故每帧 O(n)」。

#### [硬错] 文末残留模板评分行
- 位置：L880
- 原文：> 「相关度：100%。是否需要继续：否。代码是否可运行：是。」
- 问题：这是生成流水线/审阅模板的评分行，不属于课程博客正文；同目录其它批次稿件也有同类残留，说明是批量产物未清理。
- 证据/复现：`Grep '相关度：|是否需要继续|代码是否可运行'` 命中本文件 L880（另命中同目录其它非本批文件）。
- 建议：删除该行，保留 L867-L878 的正式总结。

#### [存疑] 源码取证结论缺原仓库文件
- 位置：L750-L756、L764-L784
- 原文：> L752「`rectIntersection.ts` 是空文件：源码仅含版权注释」；L753「`pointerWithin.ts` 未被引用」；L754「`resizable` 能力被注释」；L755「`adjustScroll` 用 `onscroll` 赋值」。
- 问题：这些是「验证与边界」的核心断言，工作区没有 `layout-engine` 源码，无法做文件级复核；`pointerWithin` 的 API 示例（L543-L558）也无法判断是真实导出还是臆造。
- 证据/复现：`Glob **/{virtual-area.ts,package.json}` 于课程目录 → No files found；缺源码文件与 `rg pointerWithin` 输出。
- 建议：附源码目录树与四条命令输出（含空文件内容、`rg` 结果），再标注「非虚构 API」。

#### [严谨性] 课堂残留措辞
- 位置：L42、L54
- 原文：> L42「课程原话把这一思路概括为『少去操作 DOM，把性能的问题转换为算法的问题』」；L54「课程中把这一版称为『编排引擎 1.0』」。
- 问题：「课程原话」「课程中」属于讲稿残留，博客正文应转为作者陈述或注明为引述。
- 证据/复现：全文检索命中 L42、L54。
- 建议：改为「源码注释/设计文档把这一思路概括为……」或直接去掉「课程中」。

### 5. 深入前端-低代码-表达式求值的词法作用域链.md

#### [硬错] API 表格列数不一致（签名中的 `|` 未转义）
- 位置：L217-L221
- 原文：> L221 `| \`getSnippetString\` | \`(snippet: string) => RegExpMatchArray | null\` | 用正则取出双花括号片段 |`
- 问题：GFM 表格单元格内的竖线即使位于反引号中也必须转义，否则会被当成列分隔符；该行有 5 个 `|`，表头 L217 只有 4 个，渲染时「null`」会被挤进新列，整行错位。
- 证据/复现：`/usr/local/bin/python3` 逐表统计 `line.count('|')` → `深入前端-低代码-表达式求值的词法作用域链.md table col mismatches: [(221, 4, 5)]`（其余 4 篇均为 0）。
- 建议：把签名写成 `RegExpMatchArray \| null` 或用 HTML 实体 `&#124;`；同时与《自动补全》篇 L267 的 `string[] | null` 统一口径。

#### [存疑] 源码行号引用与「真实文件实跑」缺原始证据
- 位置：L39-L49、L82-L112、L143-L176、L187、L228-L236
- 原文：> L40「节选自 codeSandbox.ts L24-L32」；L83「节选自 codeSandbox.ts L103-L130」；L187「TypeScript 5.6.3 编译真实文件，测试脚本只提供 `Element`、`HTMLCollection` 与 `window` 的最小桩」。
- 问题：工作区没有 `codeSandbox.ts`，行号、编译命令与原始 stdout 都无法复核；本批复现只能按文中片段重建代理逻辑，不能证明行号引用准确。
- 证据/复现：`Glob **/codeSandbox.ts` 于课程目录 → No files found；`/usr/local/bin/node /tmp/b57/escape-poc.js`（按 L39-49/L84-112/L144-176 重建）输出 `typeof Function => function`、`window===self===globalThis===global => true`，只能佐证行为、不能佐证行号。
- 建议：补源码文件快照与真实命令输出，或把「节选自 Lxx」改为「结构等价于」。

#### [存疑] 未展开 `eval` 与 `new Function` 的差异，实跑取证表缺命令
- 位置：L29、L185-L211、L266
- 原文：> L29「不编译模板，不建完整解释器，而是把表达式包进 `new Function`」；L187 描述镜像与编译环境；L189-L202 是两张结果表。
- 问题：检查项要求核对 `eval` 与 `new Function` 的差异，文中只陈述选用后者，没有说明 `new Function` 运行在全局作用域、读不到外层局部变量，也没有给出实跑命令；`41:undefined` 只能按片段重建验证。
- 证据/复现：`/usr/local/bin/node -e 'const src=require("fs").readFileSync("/tmp/b57/escape-poc.js","utf8").split("for (const ctx of")[0]; eval(src); console.log("片段1:",evalScript("(window.localTag = 41, localTag)",{})); console.log("片段2:",evalScript("localTag",{}))'` → `片段1: 41 / 片段2: undefined`，与 L211 一致，但属重建证据。
- 建议：补一段 `eval` 与 `new Function` 的作用域对照及真实命令/输出，说明为何包装必须走 `new Function`。

#### [严谨性] 已声明「非安全沙箱」但未给 `constructor.constructor` 逃逸实证
- 位置：L136、L280、L310
- 原文：> L136「写 `Function` 却能拿到原生构造函数……不能把它当成不可逃逸的沙箱」；L310「不要认为黑名单覆盖所有浏览器全局」。
- 问题：结论方向正确，但检查项要求给出 `constructor.constructor` 逃逸 PoC；文中只给了 `typeof Function`，读者仍可能误以为只是「能读构造函数」而非能执行任意代码。注意 `p in context` 对普通对象会把原型上的 `constructor` 也当成上下文字段（L101）。
- 证据/复现：`/usr/local/bin/node /tmp/b57/escape-poc.js` → `escape via constructor.constructor => object`（普通 `{}` 与 `Object.create(null)` 两种上下文均逃逸）。
- 建议：把这条 PoC 与输出加入 L185-L211 的取证表，并明确「黑名单不是安全边界」的适用范围。
