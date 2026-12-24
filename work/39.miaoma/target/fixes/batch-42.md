# Batch 42 修复记录

> 输入报告：`batches/batch-42.md`（12-监控平台，5 篇）
> 修订稿：`blog/12-监控平台/`（5 篇）
> 报告条目：25（硬错 14 / 存疑 2 / 严谨性 9）

## 汇总
| 文件 | 报告硬错 | 已修硬错 | 报告存疑 | 已修存疑 | 保留存疑 | 报告严谨性 | 已修严谨性 |
|---|---|---|---|---|---|---|---|
| 深入前端-监控平台-observe的能力探测与降级边界.md | 1 | 1 | 0 | 0 | 0 | 2 | 2 |
| 深入前端-监控平台-传输层的策略注入与失败降级.md | 2 | 2 | 0 | 0 | 0 | 1 | 1 |
| 深入前端-监控平台-全局错误捕获的onerror与unhandledrejection.md | 4 | 4 | 1 | 1 | 0 | 2 | 2 |
| 深入前端-监控平台-前后端接口契约的三层漂移.md | 2 | 2 | 1 | 1 | 0 | 2 | 2 |
| 深入前端-监控平台-双后端接收与查询的职责切分.md | 5 | 5 | 0 | 0 | 0 | 2 | 2 |
| 合计 | 14 | 14 | 2 | 2 | 0 | 9 | 9 |

## 逐篇处理
### 1. 深入前端-监控平台-observe的能力探测与降级边界.md
#### 报告 [硬错] 参考链接 zh-CN 的 supportedEntryTypes 页面返回 404
- 处理：已修
- 原文位置：L552
- 新稿位置：L554
- 改动：链接前缀改为 en-US（`/en-US/docs/Web/API/PerformanceObserver/supportedEntryTypes`），与报告实测 200 的地址一致。

#### 报告 [严谨性] 对 `called = true` 置位顺序的意图判断前后矛盾
- 处理：已修
- 原文位置：L284、L523
- 新稿位置：L286、L525
- 改动：两处统一为「代码无法确定作者意图，客观效果是回调抛错会重试」；删掉面试答案里「之所以不改顺序，是因为…」的设计断言，改为「若改成先置位，则抛错后不再重试」。

#### 报告 [严谨性] 讨论 `Object.assign` 合并时漏掉 `entryTypes` 与 `type` 互斥这一实际风险
- 处理：已修
- 原文位置：L145-L167
- 新稿位置：L169
- 改动：在「冗余但无害」段后补一段：`opts` 若传 `entryTypes`，init 会同时含 `type` 与 `entryTypes`，`observe()` 抛 `TypeError`（附报错文案）并被 `catch` 吞成 `undefined`，与「类型不支持」在外部不可区分；结论是 `opts` 不能传 `entryTypes`。

### 2. 深入前端-监控平台-传输层的策略注入与失败降级.md
#### 报告 [硬错] 重试退避耗时数字与自身代码矛盾，无法复现
- 处理：已修
- 原文位置：L217-L218、L224、L355、L405
- 新稿位置：L217-L218、L224、L226、L355、L405、L477
- 改动：按实测口径对齐——慢响应 3×500ms 超时加 50/100/200 三次退避，理论 1,850ms、实测 1,888ms；断网约 350ms、实测 360ms；删除「1,504ms」「4ms」「中间两次退避共 150 毫秒」「1.5 秒」全部旧数字，并补一句说明退避 `await` 在循环体末尾、最后一次尝试后仍会多睡 200ms（保证数字与代码自洽）。报告另一选项（改代码为 `a < retries`）未采用，只改口径不动代码。

#### 报告 [硬错] 文末残留跨篇导航句
- 处理：已修
- 原文位置：L481
- 新稿位置：已删除（文末为 L479「更深一层的问题是接口…」）
- 改动：整行「下一篇进入指标层…」删除，未新增替代导航句。

#### 报告 [严谨性] Demo 声称的「返回 200 级别正常结果」在代码里并不存在
- 处理：已修
- 原文位置：L345
- 新稿位置：L345
- 改动：改为「原实现 `errors` 为 0、拿不到任何状态码信息，服务端的 413 被当成了成功」，与 `plain` 只返回 `{ms, errors}` 的实现一致。

### 3. 深入前端-监控平台-全局错误捕获的onerror与unhandledrejection.md
#### 报告 [硬错] 全文 13 处「素材里」课堂转写残留
- 处理：已修
- 原文位置：L42、L55、L80、L148、L169、L173、L247、L268、L283、L298、L326、L338、L433
- 新稿位置：L42、L55、L80、L148、L169、L173、L251、L272、L287、L313、L341、L353、L448
- 改动：逐处删掉「素材里…」引导语，改写为直接陈述（如 L42 改「现场表现是：……」，L313 改「在 Node 里直接 `node -p "globalThis === global"` 就能确认」），技术结论全部保留。

#### 报告 [硬错] `addEventListener` 返回「句柄」的说法不存在
- 处理：已修
- 原文位置：L110
- 新稿位置：L110
- 改动：改为「`addEventListener` 本身返回 `undefined`，没有句柄可拿；注册时保存回调引用，卸载时把同一函数引用传给 `removeEventListener`」；同篇 L336、L452 的「保存句柄」措辞一并统一为「保存回调引用」（避免与新结论矛盾）。

#### 报告 [硬错] async 函数抛错同时触发 error 与 unhandledrejection 的说法与实测不符
- 处理：已修
- 原文位置：L332、L489
- 新稿位置：L347、L504
- 改动：重复上报第一个来源改写为「`async` 内 `throw` 只派发 `unhandledrejection`，本身不产生双份记录；真正的双份来自业务方重复监听、`Promise.all` 多源同时拒绝、手动 `dispatchEvent`」；追问答案同步改为「只触发 `unhandledrejection`」。

#### 报告 [硬错] 跨平台方案在 Node 下会直接抛 TypeError
- 处理：已修
- 原文位置：L286-L294
- 新稿位置：L294-L307
- 改动：补运行时判空——`const hasDOMEvents = typeof globalObject.addEventListener === 'function'`，为真走 `addEventListener`，为假降级到 `process.on('uncaughtException'/'unhandledRejection')` 并用 `toErrorEventLike`/`toRejectionEventLike` 适配成浏览器事件的最小形状；正文说明 Node 的 `globalThis` 不是事件目标，原写法必抛 `TypeError`。代码块数量未减（原 `globalObject.addEventListener('error', handler)` 块被等量替换）。

#### 报告 [存疑] 「用 globalThis 可以同时覆盖新旧版本」缺少旧版运行环境证据
- 处理：已修（改口径，未保留需举证的结论）
- 原文位置：L296
- 新稿位置：L311、L313
- 改动：改为「`globalThis` 自 Node 12 起提供；更老版本只有 `global`，直接引用会 `ReferenceError`，要兼容需 `typeof global !== 'undefined' ? global : globalThis`」；L313 同步限定为「Node 12 及以上与所有现代浏览器」。
- 缺什么证据：本机只有 Node v22.23.4，无 Node ≤11 环境实测；旧版 `ReferenceError` 的表述依据 ES2020/Node 12 引入 `globalThis` 的公开版本事实，未逐版本复现。

#### 报告 [严谨性] `promise` 字段的作用前后说法冲突
- 处理：已修
- 原文位置：L171、L476
- 新稿位置：L171、L491
- 改动：L491 改为「阻止控制台打印是直接调事件上的 `event.preventDefault()`，与 `promise` 字段无关；`promise` 只在需要时手动补 `catch`、把这条拒绝标记为已处理」；L171 同步改为同一口径。

#### 报告 [严谨性] mermaid 把资源错误也送到 `normalizeErrorEvent`，与正文代码路径不符
- 处理：已修
- 原文位置：L230-L233（图）、L91-L99（代码）
- 新稿位置：L233-L235（图）、L245（新增说明段）
- 改动：图中从 `F` 分出两条边——`target 是元素，资源错误 → reportResourceError 用 tag 与 url 组装`、`target 是 window，脚本错误 → normalizeErrorEvent`，`reportResourceError` 直连 `统一 ErrorPayload`；并补一段说明资源错误不是 `ErrorEvent`（`message` 常为 `undefined`、`instanceof ErrorEvent` 为 false）。

### 4. 深入前端-监控平台-前后端接口契约的三层漂移.md
#### 报告 [硬错] React Router 参考链接 404
- 处理：已修
- 原文位置：L479
- 新稿位置：L492-L493
- 改动：换成 `https://reactrouter.com/start/framework/routing`，并新增 `useResolvedPath` 文档 `https://reactrouter.com/api/hooks/useResolvedPath`（两条均实测 200），附注「`relative` 默认 `"route"`，按路由树解析」。

#### 报告 [硬错] Demo 的「404 业务错误」用例实际抛 SyntaxError，且依赖外网
- 处理：已修
- 原文位置：L314-L316
- 新稿位置：L316-L333
- 改动：`unwrapOrThrow` 改为先判 `response.ok` 再读 body（`json()` 失败也走同一个 `err`，不再抛 `SyntaxError`）；用本地 `http.createServer` 返回带 JSON body 的 404 替掉 httpbin；`call` 返回值补 `status` 便于观察。实跑输出：`404 业务错误: { error: 'Error', message: 'request failed', status: 404 }`。

#### 报告 [存疑] 深层路由跳 `/performance/account/login` 的结论缺路由配置证据
- 处理：已修（条件化改写，未保留无条件结论）
- 原文位置：L164-L170
- 新稿位置：L166-L174
- 改动：改为按路由表分两种情形——扁平路由下解析为 `/account/login` 正确，嵌套于 `path="performance"` 父路由下才是 `/performance/account/login` 并 404；并给出消除不确定性的做法（`relative="path"` 或绝对路径）。
- 缺什么证据：仓库里没有 `routes` 配置与 `AuthRoute` 挂载位置的原文，`/performance/summary` 是否嵌套无法定性；未复现，依报告与 `useResolvedPath` 文档口径处理。

#### 报告 [严谨性] 用「fetch 层面失败」描述 axios 的网络错误不准确
- 处理：已修
- 原文位置：L119、L385
- 新稿位置：L119、L398
- 改动：改为「请求在浏览器网络层就没完成（axios 浏览器端默认用 XMLHttpRequest，而不是 `fetch`），axios 构造的 `AxiosError` 没有 `response`」。

#### 报告 [严谨性] 「网络不可达时，不加可选链会得到 TypeError」混淆了两个不同的 TypeError
- 处理：已修
- 原文位置：L332
- 新稿位置：L345
- 改动：拆成三条分别说明——`fetch` 自身 reject 的 `TypeError` 与可选链无关；404 用例现在能拿到 `status` 与 body；人工构造的无响应对象缺可选链时抛的是读属性 `TypeError`，加可选链后判定 `false`。

### 5. 深入前端-监控平台-双后端接收与查询的职责切分.md
#### 报告 [硬错] 路由数 20 与表格分项相加 21 矛盾
- 处理：已修
- 原文位置：L39、L294、L481
- 新稿位置：L39、L294、L506
- 改动：三处统一为 21，并在首次出现处补注构成「接收端 8 条、查询端独有 5 条、查询端另有 8 条与接收端完全相同」，使 8+5+8=21 自洽。未复现，依报告（仓库源码不在本工作区）。

#### 报告 [硬错] 「四张表和一个视图」与表格实际 3 表 + 2 视图矛盾
- 处理：已修
- 原文位置：L231、L233-L239、L481
- 新稿位置：L231、L481(→506)
- 改动：改为「3 张表、2 个物化视图」，总结句同步改为「3 张表、2 个物化视图」；同段标题与纲要的「四套表结构」一并对齐为「建表脚本里的五个对象」（同一事实的连带表述），L298「四张表的 DDL」改为「这几个对象的 DDL」。

#### 报告 [硬错] 字段集合数 2、3、2 与同篇查询返回 3 列矛盾
- 处理：已修
- 原文位置：L265
- 新稿位置：L265
- 改动：改为 2、3、3（写入两列、视图三列、查询返回三列），与 L220 的 JSON 示例、L381 的三字段表述一致。

#### 报告 [硬错] Demo 直接 `new VersionService(...)` 但脚本内无定义也无 import
- 处理：已修
- 原文位置：L320-L351（核心 L340）
- 新稿位置：L320-L376（核心 L338-L356）
- 改动：在 snippet 内复刻 `VersionService` 的 `tracking`/`span` 两个方法（表名、列名、`SELECT * FROM base_monitor_view;` 与原文一致），去掉 `client as never`，`FakeClickHouse.insert` 入参类型补齐 `table`/`format`。实跑（Node 22 `--experimental-strip-types`）输出与文中四行断言逐字一致。

#### 报告 [硬错] 文末残留跨篇导航句
- 处理：已修
- 原文位置：L487
- 新稿位置：已删除（文末为 L510「职责切分的判据可以压缩成三句话…」）
- 改动：整行「下一篇转向构建侧…」删除，未新增替代导航句。

#### 报告 [严谨性] 「四行输出就是四个断点」的映射不成立
- 处理：已修
- 原文位置：L353
- 新稿位置：L378
- 改动：改为「四行输出只投影了『字段』这一个断点：多一列、少三列；入口缺失要用路由表断言，写入无回执要用 `tracking` 的返回值断言，都得另写检查」。

#### 报告 [严谨性] `KafkaComsumerService` 拼写与同篇其他位置不一致
- 处理：已修
- 原文位置：L241
- 新稿位置：L241
- 改动：统一为 `KafkaConsumerService`，与 L314 表格、L367 难点段落一致。

## 收尾核对
- 报告条目 25 ↔ 修复记录条目 25
- 残留扫描：课时/课上/讲师/本系列/另一篇/本章/评分行 各 0 处（`grep` 五篇均为空；第 4 篇命中的 `B3` 为 mermaid 节点 ID，非课程编号）
- 代码块守恒：5 篇代码块数均不少于原文（`miaoma39_verifyfix.py` 逐篇校验通过）
- 标题一致性：5 篇 H1 与文件名一致
- 质检：`python3 ai/scripts/miaoma39_verifyfix.py 42` → 硬性 0
