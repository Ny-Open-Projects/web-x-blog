# Batch 54 第一遍检查报告
> 审核范围：14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-低代码-变量拦截器与模板求值链路实现.md | 4 | 0 | 2 | 需修 |
| 深入前端-低代码-变量编辑器的主题与语法高亮分层.md | 2 | 1 | 1 | 需修 |
| 深入前端-低代码-在线表格的数据源与列元数据.md | 2 | 0 | 3 | 需修 |
| 深入前端-低代码-块树store的不可变更新与选中态.md | 3 | 1 | 1 | 需修 |
| 深入前端-低代码-基于双层 Proxy 的表达式沙箱设计与实现.md | 3 | 2 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-低代码-变量拦截器与模板求值链路实现.md
#### [硬错] “插值不支持对象字面量”与实跑结果相反
- 位置：L189、L533、L558、L562
- 原文：> `{{ {a: 1}.a }}` 会被清洗成 ` a: 1 .a`，导致求值错误。
- 问题：清洗用的 `/{{|}}/g` 只删除成对的双花括号，不删除对象字面量的单花括号；表达式实际可求值。
- 证据/复现：`node /tmp/b54/template_test2.js`
  `clean exact: " {a: 1}.a "`
  `object literal eval: 1`
- 建议：删去“不支持对象字面量”的结论，改为“定界符内部单花括号不受影响；双花括号嵌套仍不支持”。

#### [硬错] “第二片段抛错会留下部分回填”与代码执行顺序不符
- 位置：L187、L534、L563、L589
- 原文：> 若第二个片段求值抛错，第一个片段的结果已经写入 `evalResult`，函数仍返回带错误的 `evalResult`（部分回填状态）。
- 问题：`snippetScript?.map(...)` 会先把所有片段求值完，才进入回填循环；求值阶段抛错时 `evalResult` 一次也没被 `replace`。
- 证据/复现：`node /tmp/b54/template_test2.js`
  `partial: {"result":"{{a}} and {{b.x.y}}","error":"Cannot read properties of undefined (reading 'y')"}`
- 建议：改为“错误发生在求值阶段，整批片段都不回填，返回原始模板 + error”。

#### [硬错] 贪婪正则清洗后的表达式写错
- 位置：L546
- 原文：> 清洗花括号之后交给 `evalScript` 的表达式是 `a}} 和 {{b`，必然求值失败。
- 问题：`/{{|}}/g` 会同时移除片段内部残留的 `}}`/`{{`，实跑得到 `a 和 b`，不是文中字符串。
- 证据/复现：`node /tmp/b54/template_test2.js`
  `greedy snippets: [ '{{a}} 和 {{b}}' ]`
  `greedy cleaned: "a 和 b"`
- 建议：把示例输出改为 `a 和 b`，并说明失败原因是多个标识符相邻而非残留定界符。

#### [硬错] “用户表达式无法篡改 window 或原型链”被逃逸 PoC 推翻
- 位置：L314
- 原文：> 同时用户表达式无法篡改 `window` 或原型链。
- 问题：该文指向的 `evalScript` 走双层 Proxy，但 `get` 对 `constructor` 落到真实 `Object`，可直接拿到 `Function` 构造器。
- 证据/复现：`node /tmp/b54/sandbox_test.js`
  `constructor.constructor('return process')().version => v22.23.4`
  `Object.getPrototypeOf(window).constructor.constructor('return process')().version => v22.23.4`
- 建议：改成“拦截部分全局名与黑名单，不能作为不可逃逸的安全沙箱”，并给出逃逸示例。

#### [严谨性] 未定义变量与异步值的实际行为未交代
- 位置：L431-L434、L537
- 原文：> Demo 内嵌了一个简化版 `evalScript`（用 `new Function` 实现）……生产环境应使用带沙箱隔离的完整实现。
- 问题：裸 `Function` 版未定义变量抛错并被捕获；沙箱版缺失键返回 `undefined`；Promise 被直接字符串化成 `[object Promise]`，三者未在文中区分。
- 证据/复现：`node /tmp/b54/template_test2.js`、`node /tmp/b54/sandbox_test.js`
  `undefined: {"result":"{{missing}}","error":"missing is not defined"}`
  `missingIdentifier => undefined`
  `promise: {"result":"[object Promise]","error":""}`
- 建议：补一小节“缺失键/异步值语义”，明确是否等待 Promise、是否回填空串或抛错。

#### [严谨性] 课堂口吻、跨篇跳转与模板评分行残留
- 位置：L54、L314、L665
- 原文：> “课程中把变量编辑器定位为……” / “后面会专门展开。” / `相关度：100%。是否需要继续：否。代码是否可运行：是。`
- 问题：生成流程残留，不应留在博客正文。
- 证据/复现：`python3 /tmp/b54/structure_check.py`
  `residue 54 课程中`
  `residue 665 相关度`
- 建议：改为“本项目”，删除跳转句与文末评分行。

### 2. 深入前端-低代码-变量编辑器的主题与语法高亮分层.md
#### [硬错] “matchAll 会重置起点”不成立
- 位置：L416、L427
- 原文：> `matchAll` 内部会克隆正则并重置起点，每次返回独立迭代器，不依赖调用方维护 `lastIndex`。
- 问题：克隆属实，但克隆体继承调用时正则的 `lastIndex`，并非重置为 0；从非零指针开始时首轮匹配就漏掉前半段。
- 证据/复现：`node /tmp/b54/pattern_test.js`
  `lastIndex after one exec: 9`
  `matchAll first: [ 'user.age' ]`
  `lastIndex after matchAll: 9`
- 建议：改为“克隆正则，原实例 lastIndex 不变；若原指针非零，迭代会从该位置继续，需先置 0 或用内联字面量”。

#### [硬错] “重叠装饰会让构建器抛错”与真实包行为不符
- 位置：L323、L452
- 原文：> 重叠的装饰会让构建器抛错或者出现双层背景。
- 问题：`RangeSetBuilder` 要求按 `from` 升序添加，但允许区间重叠；文中把“乱序”和“重叠”混为一谈。
- 证据/复现：`node /tmp/b54/pattern_test.js`（真实 `@codemirror/state` / `@codemirror/view`）
  `overlapping ranges builder: 2`
  CodeMirror 文档：`RangeSet` 可持有 “possibly overlapping ranges”。
- 建议：改成“必须按起点升序；区间重叠本身合法，多规则叠加可用 `RangeSet.update({add, sort:true})`”。

#### [存疑] 多实例 lastIndex 干扰被写成可观察事实，但未复现
- 位置：L317、L341
- 原文：> L317“可以观察到高亮偶尔只出现一半”；L341“共享指针的后果……是多实例交替时的异常是推导结论，未实际复现”。
- 问题：同篇一处声称可观察，一处承认未复现；现有文字不足以定性实际表现。
- 证据/复现：`structure_check.py` 只核对残留，未跑双编辑器探针；文中无探针代码或日志。
- 缺什么证据才能定性：两个 `EditorView` 交替触发 `compute(['doc'])` 的源码、`exec` 的 `lastIndex` 轨迹、DOM 类名截图或控制台日志。
- 建议：把 L317 改为“风险推演，未实测”，或补上双实例复现代码与输出。

#### [严谨性] Demo 没有装配语言解析器，语法色无法出现
- 位置：L253-L256、L307、L315
- 原文：> “切换暗色开关，语法色整体变化，语义色保持绿红不变。”
- 问题：Demo 只装配 `HighlightStyle`、`syntaxHighlighting` 和装饰，没有 `language()`/`javascript()`；没有语法树标签就没有可着色的 token。
- 证据/复现：`Read` L252-L310；`syntaxHighlighting` 依据语法树标签工作，示例 extension 数组未含任何语言包。
- 建议：给 Demo 加 `javascript()` 或明确标注“仅演示配置组合，实际着色需另装语言扩展”。

### 3. 深入前端-低代码-在线表格的数据源与列元数据.md
#### [硬错] 表格库枚举“十个取值”实列 11 个
- 位置：L19、L115
- 原文：> “七个可加类型与库的十个取值”；随后列出“文本、数字、图片、链接、行标识、气泡、布尔、加载、富文本、受保护、自定义”。
- 问题：逐项独立相加 `1+1+1+1+1+1+1+1+1+1+1=11`，不是 10。
- 证据/复现：`python3 -c "s='文本、数字、图片、链接、行标识、气泡、布尔、加载、富文本、受保护、自定义'; print(len(s.split('、')))"`
  `enum_count= 11`
- 建议：统一为“十一个取值”，或删去其中一项并同步纲要数字。

#### [硬错] 两条 glide-data-grid 参考链接 404
- 位置：L512-L513
- 原文：> `https://grid.glideapps.com/docs`、`https://grid.glideapps.com/docs/api/modules/GridCellKind`
- 问题：当前均返回 404，名实不符。
- 证据/复现：`for u in <URL>; do curl -sIL -o /dev/null -w '%{http_code} ' "$u"; done`
  `404 https://grid.glideapps.com/docs`
  `404 https://grid.glideapps.com/docs/api/modules/GridCellKind`
  `200 https://grid.glideapps.com/`
- 建议：改用可访问的项目主页或仓库中实际存在的 API 文档地址。

#### [严谨性] Demo 第四条断言没有验证“新行之间不共享”
- 位置：L327、L333、L338
- 原文：> `const edited = setCell(withRow, 'r3', ...)`；`console.log('新行之间不共享:', edited.rows['r3'] !== table.rows['r1'])`
- 问题：`r1` 是初始行，不是新行；示例只加了一行，无法覆盖两条新记录引用共享的场景。
- 证据/复现：`node count_and_demos.js` 第四条输出 `true`；独立对象比较 `two independent rows share? false`，说明应比较两条新行。
- 建议：连续调用两次 `addRow`，断言 `rows.r3 !== rows.r4`，并同时断言 `r3 !== 默认常量`。

#### [严谨性] 跨篇引用残留
- 位置：L129、L137、L163、L183
- 原文：> “避免了前一篇里讨论过的……”“这与前几篇里节点标识的问题同源”“与前一篇讨论的列表键问题同源”“前面讲的默认数据函数参数……”。
- 问题：独立博客不应依赖未给出的“前一篇/前几篇”。
- 证据/复现：`grep -n '前一篇|前几篇|前面讲' 原文` → L129、L137、L163、L183 共 4 处。
- 建议：改成自足表述，如“在块树 store 场景中，同类问题表现为……”。

#### [严谨性] 分页、过滤与格式化配置边界未覆盖
- 位置：L187-L235、L508-L519
- 原文：> API 速览只列 `useDatabaseStore`、`initDatabases`、`createDatabase`、`updateDatabase`、`getCellContent/onCellEdited`。
- 问题：全文没有 `分页/page/limit/offset/排序配置/过滤配置/格式化配置` 的读取代码或边界说明，与“在线表格元数据与读取代码一致性”的检查诉求不匹配。
- 证据/复现：`grep -n '分页\|page\|limit\|offset\|排序配置\|过滤配置\|格式化' 原文` → No matches found。
- 建议：补一段“分页/过滤参数从列元数据到哪里读、边界如何校验”，或明确声明本文只讨论数据源定义界面。

### 4. 深入前端-低代码-块树store的不可变更新与选中态.md
#### [硬错] Demo 的快照断言恒为 false，无法证明“快照被污染”
- 位置：L372、L394
- 原文：> `console.log('快照被污染:', JSON.stringify(snapshot) !== JSON.stringify(snapshot))`
- 问题：同一个对象与自己比较，结果恒为 `false`；应比较 `snapshot` 与 `mutated`。
- 证据/复现：`node /tmp/b54/count_and_demos.js`
  `article4 log1: false`
  `snapshot mutated actually? true`
- 建议：改成 `JSON.stringify(snapshot) !== JSON.stringify(mutated)`，输出才会是 `true`。

#### [硬错] “三条输出/后四条”与实际 8 条日志矛盾
- 位置：L394
- 原文：> “跑完之后会看到三条输出。……后四条说明按路径重建的引用分布。”
- 问题：Demo 中 `console.log` 共 8 条；首 2 条 + 后 6 条，既不是 3 条也不是后 4 条。
- 证据/复现：`python3 -c "..."` → `logs 8`；行号 `[372, 377, 381, 382, 383, 384, 385, 386]`；算式 `1+1+6=8`。
- 建议：改为“共 8 条输出；其中 6 条说明引用分布”，或删掉数量断言。

#### [硬错] 两条 Zustand 官方文档链接 404
- 位置：L562-L563
- 原文：> `https://zustand.docs.pmnd.rs/getting-started/introduction`、`https://zustand.docs.pmnd.rs/guides/prevent-rerenders-with-use-shallow`
- 问题：官网已迁移到 `/learn/...html`，旧路径 404。
- 证据/复现：`curl -sIL -o /dev/null -w '%{http_code} ' <URL>`
  `404 .../getting-started/introduction`
  `404 .../guides/prevent-rerenders-with-use-shallow`
  `200 .../learn/getting-started/introduction.html`
  `200 .../learn/guides/prevent-rerenders-with-use-shallow.html`
- 建议：替换为 200 的新地址。

#### [存疑] “表单库做深比较所以挡住重置”缺库名与版本证据
- 位置：L210、L418
- 原文：> “项目用的库是深比较，所以这个隐患被库的实现挡住了”；L418 自述“依据表单库的受控值行为推断”。
- 问题：未给出库名、版本、配置与触发路径，无法独立复现受控值是否按深比较跳过重置。
- 证据/复现：全文检索仅见 `React Hook Form` 链接与上述推断句，无 `defaultValues/reset/values` 实测代码。
- 缺什么证据才能定性：具体表单库与版本、最小受控值复现组件、重置次数的控制台输出。
- 建议：补探针代码或降级为“需按实际表单库版本验证”。

#### [严谨性] “课程代码里”口吻残留
- 位置：L53、L573
- 原文：> “课程代码里有一句留在注释中的提问……”“这也是代码注释里那句关于选择器的提问的答案。”
- 问题：课堂来源口吻不应进入博客正文。
- 证据/复现：`grep -n '课程代码里' 原文` → L53、L573 共 2 处。
- 建议：改为“项目源码注释中有一句提问……”。

### 5. 深入前端-低代码-基于双层 Proxy 的表达式沙箱设计与实现.md
#### [硬错] `constructor.constructor` 逃逸 PoC 成功，安全结论失效
- 位置：L52、L613、L628、L632、L772
- 原文：> “阻止用户代码篡改 `window`、`document` 等宿主对象及其原型链”“阻止原型逃逸”。
- 问题：`get` 陷阱对 `constructor` 未设防，外层也没有 `getPrototypeOf` 陷阱；可拿到真实 `Function` 构造器并执行任意代码。
- 证据/复现：`node /tmp/b54/sandbox_test.js`
  `constructor.constructor('return process')().version => v22.23.4`
  `Object.getPrototypeOf(window).constructor.constructor('return process')().version => v22.23.4`
  `getPrototypeOf(sandbox)===Object.prototype: true`
- 建议：明确这不是安全沙箱；若要声称隔离，需拦截 `constructor`/`__proto__`/`prototype`、`getPrototypeOf`，并改用 `vm`/iframe/Worker 等边界。

#### [硬错] `setPrototypeOf` 陷阱与同名属性访问被混为一谈
- 位置：L427
- 原文：> `// sandbox.setPrototypeOf  // 抛错: can't invoke setPrototypeOf`
- 问题：`setPrototypeOf` 是 Proxy 陷阱，只在 `Object.setPrototypeOf(sandbox, ...)` 时触发；属性读取 `sandbox.setPrototypeOf` 返回 `undefined`，不抛错。
- 证据/复现：`node /tmp/b54/sandbox_extra.js`
  `sandbox.setPrototypeOf: undefined`
  `Object.setPrototypeOf: can't invoke setPrototypeOf`
- 建议：示例改为 `Object.setPrototypeOf(sandbox, {})`，并注明普通属性访问不走该陷阱。

#### [硬错] “去掉内层严格模式会把赋值静默变成全局变量”在代理场景下错误
- 位置：L677
- 原文：> 给未声明变量赋值会静默创建全局变量，沙箱的写保护 `set` 陷阱根本不会被触发。
- 问题：`has` 恒真使 `leaked` 先命中 with 绑定，严格与不严格都会进入代理 `set` 陷阱；变量写在沙箱 target 上，不在 `globalThis`。
- 证据/复现：`node /tmp/b54/strict_variant2.js`
  `with strict inner: set trap: leaked → targetKeys ["__marker","leaked"]`
  `without strict inner: set trap: leaked → targetKeys ["__marker","leaked"]`
  `globalLeaked: undefined`
- 建议：改成“严格模式主要约束直接写冻结对象/裸对象场景；在 has 恒真代理下，未声明赋值仍走 set 陷阱”。

#### [存疑] `window.toString()` 的实测字符串与推断不符
- 位置：L139、L642、L692
- 原文：> `window.toString()` → `"[object Object]"`；并称验证环境为 Docker（Node 20 / Linux）。
- 问题：按文中 Demo 在 Node 22 以 `globalThis.window = globalThis` 复刻，输出为 `[object global]`；浏览器宿主下又可能不同，缺原始验证脚本无法定性。
- 证据/复现：`node /tmp/b54/sandbox_test.js`
  `window.toString() => [object global]`
- 缺什么证据才能定性：原验证脚本、`window` 的 shim 方式、Node 20 与浏览器两种宿主下的原始输出。
- 建议：把表格改成“浏览器实测值/Node 实测值”两列，或删去具体字符串承诺。

#### [存疑] Docker/Node 20 验证缺少命令与日志
- 位置：L624、L642
- 原文：> “在容器化验证中修正 import 路径的文件名大小写”“在 Docker（Node 20 / Linux）环境下……运行时验证”。
- 问题：正文没有 `docker run`、镜像 tag、编译命令或原始输出，无法核对所谓大小写修正与验证范围。
- 证据/复现：全文检索仅见结论句；本地复现使用 Node `v22.23.4`，非 Node 20。
- 缺什么证据才能定性：Dockerfile/镜像摘要、esbuild 命令与输出、Node 20 下的逐条断言日志。
- 建议：附最小复现脚本与日志，或删除具体环境版本承诺。

#### [严谨性] 文末保留模板评分行
- 位置：L779
- 原文：> `相关度：100%。是否需要继续：否。代码是否可运行：是。`
- 问题：生成流程评分行不属于博客正文；且“代码是否可运行：是”容易被误读为包含安全逃逸防护。
- 证据/复现：`python3 /tmp/b54/structure_check.py` → `residue 779 相关度`。
- 建议：删除该行。
