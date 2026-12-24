# Batch 42 第一遍检查报告
> 审核范围：12-监控平台，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-监控平台-observe的能力探测与降级边界.md | 1 | 0 | 2 | 小修 |
| 深入前端-监控平台-传输层的策略注入与失败降级.md | 2 | 0 | 1 | 需修 |
| 深入前端-监控平台-全局错误捕获的onerror与unhandledrejection.md | 4 | 1 | 2 | 需修 |
| 深入前端-监控平台-前后端接口契约的三层漂移.md | 2 | 1 | 2 | 需修 |
| 深入前端-监控平台-双后端接收与查询的职责切分.md | 5 | 0 | 2 | 需修 |

## 逐篇明细

### 1. 深入前端-监控平台-observe的能力探测与降级边界.md
#### [硬错] 参考链接 zh-CN 的 supportedEntryTypes 页面返回 404
- 位置：L552
- 原文：> - `PerformanceObserver.supportedEntryTypes`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver/supportedEntryTypes
- 问题：链接不存在，点击即 404；英文版同路径正常，属于链接写错语言前缀。
- 证据/复现：`curl -sSL -A 'Mozilla/5.0' -o /dev/null -w '%{http_code}' URL`
  ```
  404 https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver/supportedEntryTypes
  200 https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/supportedEntryTypes
  ```
- 建议：改为 en-US 链接，或换 MDN `PerformanceObserver/observe` 中 supportedEntryTypes 段落。

#### [严谨性] 对 `called = true` 置位顺序的意图判断前后矛盾
- 位置：L284、L523
- 原文：> L284「这是一个有意的选择还是疏忽，无法从代码判断」；L523「之所以不改顺序，是因为改成先置位会让回调抛错后彻底失去重试机会，这是可读性与稳健性的取舍」
- 问题：同一段代码，前文说意图无法判断，面试答案里却给出确定设计理由，读者无法判断该按哪种口径作答。
- 证据/复现：两处原文逐字对照即可，无外部依赖。
- 建议：统一为「代码无法确定作者意图，但客观效果是回调抛错会重试」；面试答案删掉「之所以…是因为」的断言。

#### [严谨性] 讨论 `Object.assign` 合并时漏掉 `entryTypes` 与 `type` 互斥这一实际风险
- 位置：L145-L167
- 原文：> 第一，调用方可以覆盖 `buffered`。第二，调用方可以重复传 `type`。…合并后值相同，属于冗余但无害。
- 问题：`opts` 原样覆盖默认值，若调用方传入 `entryTypes`，最终 init 同时含 `type` 与 `entryTypes`，`po.observe` 直接抛错并被 catch 吞成 undefined；该降级路径文中未提，与「四层保护」的完整叙述不符。
- 证据/复现：headless Chrome 实测（`/tmp/b42/probe3.html`）
  ```
  type+entryTypes observe throws: TypeError Failed to execute 'observe' on 'PerformanceObserver': An observe() call must not include both entryTypes and type arguments.
  ```
- 建议：在 L167 后补一句：opts 不得传 `entryTypes`，同时传 `type` 会抛 TypeError，落到静默降级分支。

### 2. 深入前端-监控平台-传输层的策略注入与失败降级.md
#### [硬错] 重试退避耗时数字与自身代码矛盾，无法复现
- 位置：L217-L218、L224、L355、L405
- 原文：> L217「500ms 超时，3 次尝试，1,504ms 后明确失败」；L218「3 次尝试，4ms 后明确失败」；L224「3 次尝试、每次 500 毫秒超时、中间两次退避共 150 毫秒，合计 1,504 毫秒」
- 问题：代码 `for (let a=0; a<=retries; a++)` 且退避 `await` 在循环体末尾，retries=2 时共 3 次退避（50+100+200=350ms）。慢响应理论 3×500+350=1850ms，断网理论 350ms；文中 1,504ms 与 4ms 均不成立。即便按「只算两次退避」，也是 1500+150=1650ms≠1504ms，算式自身也不闭合。
- 证据/复现：`node /tmp/b42/repro2.mjs`（按原文 GuardedTransport 原样复刻，起 1500ms 慢服务与已关闭端口）
  ```
  SLOW result = {"ok":false,"status":0,"pieces":1} elapsed = 1888 ms
  DEAD result = {"ok":false,"status":0,"pieces":1} elapsed = 360 ms
  slow scenario total ms (3x500 + 50+100+200) = 1850
  ```
- 建议：要么把退避改成仅 `a < retries` 时执行并同步改数字（1650ms/350ms），要么按实测改为 1850ms/360ms；L405 的 1,504 与 L355 的「1.5 秒」一并对齐。

#### [硬错] 文末残留跨篇导航句
- 位置：L481
- 原文：> 下一篇进入指标层，看一个看起来只有十几行的上报函数，内部其实是一台有三道闸门的状态机。
- 问题：独立文章不应保留「下一篇」导航，属于跨篇引用残留。
- 证据/复现：`grep -n '下一篇' 文件` → `481:下一篇进入指标层…`
- 建议：删除该行，或改成不指向具体篇目的总结句。

#### [严谨性] Demo 声称的「返回 200 级别正常结果」在代码里并不存在
- 位置：L345
- 原文：> 输出会显示原实现对超大载荷返回 200 级别的正常结果但服务端实际 413
- 问题：`plain` 只返回 `{ms, errors}`，从不返回状态码，无法输出「200 级别结果」。
- 证据/复现：`node /tmp/b42/repro2demo.mjs`
  ```
  plain big = {"ms":33,"errors":0}
  guarded big = {"pieces":5,"codes":[204,204,204,204,204]}
  ```
- 建议：改成「原实现 errors 为 0、无任何状态码信息，413 被当成成功」。

### 3. 深入前端-监控平台-全局错误捕获的onerror与unhandledrejection.md
#### [硬错] 全文 13 处「素材里」课堂转写残留
- 位置：L42、L55、L80、L148、L169、L173、L247、L268、L283、L298、L326、L338、L433
- 原文：> 例 L42「素材里对这个现场的描述是…」；L169「素材里现场演示的是 `Promise.reject(...)`…」；L283「素材里对这件事的追问很尖锐…」
- 问题：把课程素材/口播引用直接写进 blog，属于未清理的课堂残留。
- 证据/复现：`grep -n '素材里' 文件 | wc -l` → `13`
- 建议：逐处删除引导语，保留技术结论即可；不要出现「素材里/课上/同学」等来源指涉。

#### [硬错] `addEventListener` 返回「句柄」的说法不存在
- 位置：L110
- 原文：> 第四，可以移除。返回的句柄配合 `removeEventListener` 支持卸载
- 问题：`addEventListener` 返回 `undefined`，没有句柄；卸载靠保存原函数引用再传给 `removeEventListener`。
- 证据/复现：headless Chrome（`/tmp/b42/probe3.html`）
  ```
  addEventListener returns: undefined
  ```
- 建议：改为「注册时保存回调引用，卸载时把同一引用传给 `removeEventListener`」。

#### [硬错] async 函数抛错同时触发 error 与 unhandledrejection 的说法与实测不符
- 位置：L332、L489
- 原文：> L332「某些浏览器在 `async` 函数内部抛错时，会先触发 `error`，再因为返回的 Promise 被拒绝触发 `unhandledrejection`」；L489「答：先触发 `error`，返回的 Promise 被拒绝且无人处理时再触发 `unhandledrejection`」
- 问题：async 函数内 `throw` 只产出 rejected Promise，实测只派发 `unhandledrejection`，不派发 `error` 事件；文中「两条记录」「先 error 再 unhandledrejection」会误导去重设计。
- 证据/复现：headless Chrome（`/tmp/b42/probe3.html`，注册两类捕获监听后调用 `async function boom(){throw ...}`）
  ```
  async throw fired events: ["unhandledrejection:Error: async-throw"]
  ```
- 建议：改为「async 内 throw 只触发 unhandledrejection；重复上报来自别处（如手动 dispatch 或 Promise.all 多源）」。

#### [硬错] 跨平台方案在 Node 下会直接抛 TypeError
- 位置：L286-L294
- 原文：> `export const globalObject: typeof globalThis = typeof window !== 'undefined' ? window : globalThis` … `globalObject.addEventListener('error', handler)`
- 问题：Node 的 `globalThis` 没有 `addEventListener`，这段「修好」的代码在 Node 里必然抛错，达不到文中「同时支持浏览器与 Node」的目的。
- 证据/复现：`node -e "..."`，Node v22.23.4
  ```
  node globalThis.addEventListener = undefined
  addEventListener throws: TypeError globalThis.addEventListener is not a function
  ```
- 建议：改成运行时判空并降级到 `process.on('uncaughtException'/'unhandledRejection')`，或明确该模块只在浏览器加载。

#### [存疑] 「用 globalThis 可以同时覆盖新旧版本」缺少旧版运行环境证据
- 位置：L296
- 原文：> 早期版本是 `global`，用 `globalThis` 可以同时覆盖新旧版本
- 问题：`globalThis` 自 Node 12 才引入，Node 11 及更早版本没有该标识符，直接引用会 ReferenceError。当前环境只有 v22，无法实测旧版。
- 证据/复现：`node -v` → `v22.23.4`；现有环境 `typeof globalThis === 'object'`、`typeof global === 'object'` 均成立，不足以证明旧版可用。
- 建议：若要保留该结论，需补 Node ≤11 的实测或官方文档引用；否则改写为「Node 12+ 用 globalThis，更老版本需自行兜底」。

#### [严谨性] `promise` 字段的作用前后说法冲突
- 位置：L171、L476
- 原文：> L171「可以调用 `event.preventDefault()`，而不是去操作 `promise`」；L476「它唯一的作用是配合 `event.preventDefault()` 阻止控制台打印」
- 问题：`preventDefault()` 是 event 上的方法，与 `promise` 字段无关；L476 的「配合 promise 字段」与 L171 自相矛盾。
- 证据/复现：两处原文逐字对照即可。
- 建议：L476 改为「`preventDefault()` 直接调在 event 上；`promise` 字段仅用于在需要时手动补 `catch`」。

#### [严谨性] mermaid 把资源错误也送到 `normalizeErrorEvent`，与正文代码路径不符
- 位置：L230-L233（图）与 L91-L99（代码）
- 原文：> 图中 `E["元素上的 error 事件"] --> F["捕获阶段监听 error"] --> H["normalizeErrorEvent"]`；代码里 `target` 非 window 时走 `reportResourceError(target)` 并 `return`
- 问题：资源错误在代码里被分流到 `reportResourceError`，不会进入 `normalizeErrorEvent`（后者按 `ErrorEvent` 读字段）。
- 证据/复现：headless Chrome 实测资源错误 `message=undefined`、`instanceof ErrorEvent=false`、`targetTag=IMG`，证明其不适用 `normalizeErrorEvent`。
- 建议：图中从 F 增加一条 `F -->|资源| reportResourceError`，只有脚本错误箭头指向 `normalizeErrorEvent`。

### 4. 深入前端-监控平台-前后端接口契约的三层漂移.md
#### [硬错] React Router 参考链接 404
- 位置：L479
- 原文：> - React Router 的相对路径解析：https://reactrouter.com/en/main/start/concepts
- 问题：链接已失效，且 `/en/main/...` 整段路径均 404。
- 证据/复现：`curl -sSL -A 'Mozilla/5.0' -o /dev/null -w '%{http_code}' URL`
  ```
  404 https://reactrouter.com/en/main/start/concepts
  404 https://reactrouter.com/en/main/start/overview
  200 https://reactrouter.com/start/framework/routing
  ```
- 建议：换成 `https://reactrouter.com/start/framework/routing`，并补 `useResolvedPath` 文档链接说明 relative 默认按 route tree 解析。

#### [硬错] Demo 的「404 业务错误」用例实际抛 SyntaxError，且依赖外网
- 位置：L314-L316
- 原文：> `console.log('404 业务错误:', await call('https://httpbin.org/status/404', unwrapOrThrow));`
- 问题：`unwrapOrThrow` 先 `response.json()` 再判 `!response.ok`；httpbin 的 404 响应 `content-length: 0`，`json()` 直接抛 SyntaxError，`err.status` 永远拿不到。Demo 依赖外网，也违背「可以直接在 node 里跑」的承诺。
- 证据/复现：`node -e "fetch('https://httpbin.org/status/404')..."`
  ```
  HTTP/2 404
  content-length: 0
  status 404 ok false
  caught: SyntaxError Unexpected end of JSON input
  ```
- 建议：先判 `response.ok` 再读 body；用本地 `http.createServer` 返回带 JSON body 的 404，去掉 httpbin 依赖。

#### [存疑] 深层路由跳 `/performance/account/login` 的结论缺路由配置证据
- 位置：L164-L170
- 原文：> 当前路由是 `/performance/summary` 时，父级是 `/performance/`，`account/login` 解析为 `/performance/account/login`，**404**。
- 问题：React Router 相对路径默认 relative="route"，按路由树而非 URL 段解析；若 `performance/summary` 是扁平路由，结果是 `/account/login`。文中未给出 `AuthRoute` 挂载位置与路由表，无法定性。
- 证据/复现：官方 `useResolvedPath` 文档摘要
  ```
  Defaults to "route" so routing is relative to the route tree.
  Set to "path" to make relative routing operate against path segments.
  ```
- 建议：补 `routes` 配置片段（是否嵌套在 `path="performance"` 下）；未给出前应写成「若该路由嵌套于 performance 父路由下则会 404」。

#### [严谨性] 用「fetch 层面失败」描述 axios 的网络错误不准确
- 位置：L119、L385
- 原文：> L119「网络断开，`fetch` 层面失败」；L385「网络断开时请求在 `fetch` 层就失败」
- 问题：浏览器端 axios 默认适配器是 XMLHttpRequest，不是 fetch；用 fetch 术语描述会让读者误判错误对象来源。
- 证据/复现：axios 默认适配器选择属公开行为；本文 L470 虽引用 Fetch Standard，但代码审计对象是 axios。
- 建议：改为「请求未在浏览器网络层完成，axios 构造的 AxiosError 没有 `response`」。

#### [严谨性] 「网络不可达时，不加可选链会得到 TypeError」混淆了两个不同的 TypeError
- 位置：L332
- 原文：> 输出能确认两件事：网络不可达时，不加可选链会得到 `TypeError`；加了之后判定为 `false`
- 问题：Demo 里 `call()` 的 TypeError 来自 `fetch` 失败本身，与可选链无关；缺可选链的 TypeError 来自 `simulateNetworkError.response.status`，是人为构造对象。
- 证据/复现：Demo L315 `http://127.0.0.1:1/none` 触发 fetch 失败；L320 才触发属性读取 TypeError。
- 建议：拆成两句分别说明，不要把它们归为同一个因果。

### 5. 深入前端-监控平台-双后端接收与查询的职责切分.md
#### [硬错] 路由数 20 与表格分项相加 21 矛盾
- 位置：L39、L43-L56、L294、L481
- 原文：> L39「实际扫描两个后端的所有控制器，得到 20 条路由」；表格：接收端 8 行、查询端 5 行、查询端「其余 8 条」
- 问题：按表格分项独立相加 8+5+8=21，与正文及总结的 20 不一致。
- 证据/复现：`node -e` 独立相加
  ```
  article5 routes: recv = 8 , query unique = 5 , query shared = 8 , total = 21 (article says 20)
  ```
- 建议：核对路由表某一行应为 7 条，或把正文与总结的 20 改为 21。

#### [硬错] 「四张表和一个视图」与表格实际 3 表 + 2 视图矛盾
- 位置：L231、L233-L239、L481
- 原文：> 「仓库里有两个 SQL 文件，一共定义了四张表和一个视图」；表格列出 `base_monitor_storage`、`base_monitor_view`、`kafka_monitor`、`monitor_data`、`kafka_to_monitor_data`
- 问题：`base_monitor_view` 与 `kafka_to_monitor_data` 在表中都标注为物化视图，实际是 3 表 + 2 视图；L481「4 张表、1 个视图」重复同一错误。
- 证据/复现：`node -e` 按表格标注独立计数
  ```
  tables = 3 , views = 2 (article says 4 tables + 1 view)
  ```
- 建议：改为「3 张表、2 个物化视图」，或说明为何把某个视图计入表。

#### [硬错] 字段集合数 2、3、2 与同篇查询返回 3 列矛盾
- 位置：L265（对比 L220、L346、L353、L381）
- 原文：> L265「当前仓库里这三者分别是 2、3、2」；L381「写入两个字段、视图三个字段、查询返回三个字段」
- 问题：三者指写入、视图、查询返回字段数；同篇 JSON 示例与 Demo `read` 均为 3 列，应为 2、3、3。
- 证据/复现：`node -e` 独立相加
  ```
  write fields = 2, view fields = 3, query fields = 3 (per L220/L353); L265 says 2,3,2
  ```
- 建议：L265 改为 2、3、3。

#### [硬错] Demo 直接 `new VersionService(...)` 但脚本内无定义也无 import
- 位置：L320-L351（核心 L340）
- 原文：> `const service = new VersionService(client as never)`
- 问题： snippet 只定义了 `FakeClickHouse` 与 `Row`，`VersionService` 既未定义也未导入，复制后无法运行，与「适合放在 CI 里当契约测试」矛盾。
- 证据/复现：全文检索该代码块，`VersionService` 仅出现在 L296 的说明文字与 L340 的调用，代码块内无 class 定义/import。
- 建议：补 `import { VersionService } from './version.service'`，或在 snippet 内联文中给出的 `tracking`/`span` 两个方法实现。

#### [硬错] 文末残留跨篇导航句
- 位置：L487
- 原文：> 下一篇转向构建侧，量一量这四个包各自的产物有多大、构建要多久…
- 问题：独立文章不应保留「下一篇」导航，属于跨篇引用残留。
- 证据/复现：`grep -n '下一篇' 文件` → `487:下一篇转向构建侧…`
- 建议：删除该行。

#### [严谨性] 「四行输出就是四个断点」的映射不成立
- 位置：L353
- 原文：> 四行输出就是四个断点在代码层面的投影：多一列、少三列
- 问题：四个断点指入口缺失、字段缺失、写入无回执、表结构分裂；Demo 只体现字段数量差异（多一列、少三列），入口 404 与写入无回执完全没被投影。
- 证据/复现：L345-L350 的四行 console.log 只输出 `written/read/extra/missing`，无路由或回执断言。
- 建议：改成「四行输出只投影了字段断点，另外两个断点需要路由表与返回值断言才能覆盖」。

#### [严谨性] `KafkaComsumerService` 拼写与同篇其他位置不一致
- 位置：L241（对比 L314、L367）
- 原文：> L241「`KafkaComsumerService` 也没有被任何模块注册为 provider」；L314 表格写 `KafkaConsumerService`
- 问题：少一个 `n`，同一服务名两种拼写，影响检索与代码对照。
- 证据/复现：`grep -n 'KafkaComsumerService\|KafkaConsumerService' 文件` → 241 / 314 / 367 三种写法。
- 建议：统一为 `KafkaConsumerService`。
