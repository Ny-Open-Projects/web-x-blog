# Batch 36 第一遍检查报告
> 审核范围：10-服务端开发，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-服务端开发-Yjs增量落库的update二进制与Postgres存储.md | 2 | 2 | 2 | 有硬错（flushSize 被讲成"攒批写库"，实际是合并压缩阈值），需修 |
| 深入前端-服务端开发-child_process与worker_threads选型.md | 0 | 0 | 2 | 无硬错，技术结论可站；需清"素材"残留与补可运行 Demo |
| 深入前端-服务端开发-异常过滤器与统一响应结构.md | 2 | 1 | 3 | 有硬错（过滤器优先级方向讲反；示例把 404 写成 200），必须修 |
| 深入前端-服务端开发-文件上传与静态资源服务.md | 1 | 0 | 3 | 有硬错（`join` 未导入，示例跑不起来），需修 |
| 深入前端-服务端开发-配置管理与环境隔离.md | 1 | 0 | 2 | 有硬错（`load` 传普通对象会让应用启动失败），需修 |

复现手段：Node v22.23.4 实跑（/tmp/b36：t1.mjs、t2.mjs 复现 Yjs 空更新与 1000 次编辑字节数）；NestJS 10.4.22 + @nestjs/core 实跑（/tmp/b36/order.ts、order3.ts 验过滤器优先级与响应状态码，/tmp/b36/hang.ts 验"只捕获不响应"，/tmp/b36/cfg.ts、cfg3.ts、prec.ts 验 ConfigModule 行为）；multer 实跑（/tmp/b36/mul.js、mul2.js 验 originalname 去向与 `dest` 缺省行为）；y-postgresql 源码与 README 核对（MaxNoetzold/y-postgresql，src/utils.ts、src/y-postgresql.ts）；y-websocket v1.5.4 `bin/utils.js` 原文核对；链接状态用 `curl -s -L -o /dev/null -w "%{http_code}"` 实测。

## 逐篇明细

### 1. 深入前端-服务端开发-Yjs增量落库的update二进制与Postgres存储.md

#### [硬错] `flushSize` 被讲成"单次写库的攒批阈值"，实际是"读到文档后合并历史行的阈值"
- 位置：L125–L137（整节"flushSize 与批量写"，含 L129–L133 策略表）
- 原文：> `flushSize` 控制攒批的阈值。适配器可以在内存里积攒若干条更新，达到阈值再一次性写库，减少往返次数。（L127）；| 攒批 200 | 5 | 约 4 KB | 最多 199 条 |（L132）
- 问题：三处连带错。(1) 语义错：`flushSize` 在 y-postgresql 里是"更新行数超过该值后，把全部历史增量合并成 1 行并删旧行"的压缩阈值，不是把多条 update 缓存在内存再批量 INSERT。(2) 触发时机错：判断发生在**读取文档**时（`getYDoc`），不是写入侧计数。(3) 与本文自身矛盾：L102 已经写明"每一条 update 都直接进数据库，没有合并、没有攒批"，节内又给出"攒批 200 → 5 次写入、最多丢 199 条"的表，前后互斥；L135"三种策略"里的"攒批"在仓库实现中并不存在。
- 证据/复现：官方 README（y-postgresql，MaxNoetzold）：`flushSize — The number of transactions needed until they are merged automatically into one document. Default: 200`。源码 `src/utils.ts` L84–L99：`getYDocFromDb(db, docName, flushSize)` 中 `if (updatesCount > flushSize) { await flushDocument(...) }`；`flushDocument` L72–L82 先 `storeUpdate(stateAsUpdate)` 再 `db.clearUpdatesRange(docName, 0, clock)`。`storeUpdate` L55–L67 每次直接 `db.insertUpdate`，无缓冲。另：L123 附带的链接 `https://github.com/seiKIEsfeLL/y-postgresql` 404（真实仓库为 `MaxNoetzold/y-postgresql`，README 首行即出现同名 API）。
- 建议：整节改写为"flushSize 是合并阈值：读文档时若行数 > flushSize，就把全部增量压成一行再删旧行"。L129–L133 的策略表换成"每次直写 / 定期合并（flushSize 触发）/ 快照加截断"三档，并删掉"最多丢 199 条"这类只对攒批成立的口径；L137 关于 `writeState` 与缓冲区配合的段落按新语义重写。

#### [硬错] 参考链接 404（y-postgresql 仓库地址无效）
- 位置：L393
- 原文：> - y-postgresql 适配器：https://github.com/seiKIEsfeLL/y-postgresql
- 问题：GitHub 用户 `seiKIEsfeLL` 不存在，`https://github.com/seiKIEsfeLL` 与 API `/repos/seiKIEsfeLL/y-postgresql` 均返回 404；正文多处"节选自 yjs-postgresql/utils.ts"的实现细节因此没有可核对的出处。
- 证据/复现：`curl -sL -o /dev/null -w "%{http_code}" https://github.com/seiKIEsfeLL/y-postgresql` → 404；`https://api.github.com/repos/seiKIEsfeLL/y-postgresql` → `{"message":"Not Found"}`。可用地址：`https://github.com/MaxNoetzold/y-postgresql`（curl 200）。
- 建议：链接改为 `https://github.com/MaxNoetzold/y-postgresql`，并核对文中引用的 `bindState`/`closeConn` 片段出处（这两段实为 y-websocket `bin/utils.js` v1.5.4 的实现，属另一仓库，宜分别标注）。

#### [存疑] "仓库里的 `writeState` 直接 `resolve(true)`"找不到对应实现
- 位置：L137（另见 L153"仓库的实现立刻 resolve"）
- 原文：> 仓库里的 `writeState` 直接 `resolve(true)`，没有真正写库，因为它假设增量已经一条不落地写完了。
- 问题：官方 y-websocket `bin/utils.js` 的持久化示例写的是 `writeState: async (docName, ydoc) => {}`（空函数，返回 `undefined`，不是 `resolve(true)`）；y-postgresql 类里根本没有 `writeState` 方法。"不真正写库"这个结论成立，但"resolve(true)"这个具体形态无出处。
- 证据/复现：y-websocket v1.5.4 `bin/utils.js` L45 `writeState: async (docName, ydoc) => {}`；`grep -n "writeState" src/y-postgresql.ts` 无命中（该类提供 `getYDoc`/`storeUpdate`/`getStateVector`/`getDiff`/`clearDocument`/`destroy`）。
- 建议：改为"官方示例里的 `writeState` 是空实现（返回 `undefined` 的 async 函数），并不落库"；若坚持写 `resolve(true)`，需注明是哪一份适配器版本。

#### [存疑] Demo 的写入是"发出去就不管"，紧接着读库可能读到空结果
- 位置：L248–L268（`main` 里 `bind(name, doc)` 后立刻 `await loadDoc(name)`）
- 原文：> 预期输出是 `hello world`。（L268）
- 问题：`appendUpdate` 在 `doc.on('update')` 回调里 fire-and-forget（L234–L238 只 `.catch`），`main` 没有等这两次 INSERT 落库就执行 `SELECT ... ORDER BY id`。pg 连接池两个查询不保证先后顺序（默认多连接），SELECT 可能先执行，`rows` 为空，输出空串而非 `hello world`。文中也承认"两周插入各产生一条 update，重建时按序回放"这一假设依赖写入已完成。
- 证据/复现：代码路径即可判定（L235 `appendUpdate(...).catch(...)` 未 await / 未返回给调用方，L261 `await loadDoc(name)` 独立发查询）。本机无可用 Postgres 实例（`pg_isready` → no response，Docker daemon 未运行），未做端到端实测，故列存疑。
- 建议：Demo 改为 `await appendUpdate(...)`（或 `await new Promise(r => setTimeout(r, 50))` 后再读），或把 `bind` 改成返回可 `await` 的写队列；同时在正文点明"读前必须确认写入完成"，这正好呼应 L119 的部分写入问题。

#### [严谨性] "① `BYTEA` 不做压缩"与下一句自相矛盾
- 位置：L196
- 原文：> ① `BYTEA` 不做压缩。PG 的 TOAST 会在行超过阈值时自动压缩与溢出存储，但小行不会触发。
- 问题：第一句是绝对化错误——`bytea` 默认存储策略是 EXTENDED，超过约 2KB 的值会被 TOAST 压缩（pglz，PG14+ 可选 lz4），第二句自己又承认会压缩。两句连读会让读者以为 PG 对二进制字段完全不压缩。
- 证据/复现：PostgreSQL 官方 datatype-binary 与 storage-toast 文档：TOAST 对可压缩 varlena 类型（含 `bytea`）在超过 TOAST_TUPLE_THRESHOLD（约 2KB）时压缩、超过约 8KB 时行外存储。
- 建议：改为"二十字节的更新不会被 TOAST 压缩或外置（未达 2KB 阈值），所以基本是原样字节 + 行头 + 索引开销"。

#### [严谨性] 两字节空 update 不是"省略"了结构数量与删除集，而是把两者都写成 0
- 位置：L60
- 原文：> 这两个字节省略了结构数量与删除集，表示什么都没有。
- 问题：`Y.encodeStateAsUpdate(new Y.Doc())` 实测为 `Uint8Array [0, 0]`（第一个 0 = 客户端/state update 数量为 0，第二个 0 = delete set 长度为 0），即两块都在、值为 0，不是"省略"。描述偏差会让读者误判空 update 的解码路径。
- 证据/复现：/tmp/b36/t2.mjs 输出 `bytes [ 0, 0 ] len 2`；20 个空文档合计 40 字节（与 L66"总字节数 40，平均每次绑定 2 字节"一致，该处数字正确）。
- 建议：改为"两字节分别是 0 个客户端更新与长度为 0 的删除集"。

### 2. 深入前端-服务端开发-child_process与worker_threads选型.md

技术结论经核对基本成立：exec 缓冲输出（默认 maxBuffer 1MiB，实跑 `/tmp/b36/ex.js` 超限时回调 `ERR_CHILD_PROCESS_STDIO_MAXBUFFER` 且 stdout 被截为 1048576 字节，与 L27/L140/L279 的"上兆时风险陡增、输出被截断"一致）；spawn 参数数组不经 shell；fork 走 IPC；worker_threads 共享内存、隔离性弱于进程。未发现技术性硬错。

#### [严谨性] 全篇"素材"残留，且开篇有元叙述
- 位置：L5、L9、L15、L17、L19、L25、L29、L52、L54、L56、L80、L82、L86、L88、L100、L106、L146、L150、L210、L214、L226、L236、L242、L262、L266（20+ 处）
- 原文：> 素材把这块内容称为全栈面试里非常容易考到的点……（L5）；素材来自 Node 基础模块讲解……文中所有标识符均出自这份素材，代码里的命令与文件名按通用写法给出，不写入任何品牌词。（L9）
- 问题：命中禁用词表（素材/素材里）。L9 是"写作过程说明"而非技术内容，把课程来源与"不写品牌词"的写作约束写进正文；"素材明确说……"这类句式把权威性寄托在无法核验的转述上，读者无法判断依据。
- 建议：删除 L9 整段；其余"素材说/素材提到"改为直接陈述或指向 Node 官方文档（`nodejs.org/api/child_process.html`），例如 L52 改为"Node 文档推荐以流方式处理子进程输出"。

#### [严谨性] Demo 不能按原样运行（缺 `task.js`，且 ESM 语法放在 `.js` 里）
- 位置：L168–L185
- 原文：> const worker = fork('./task.js');（L181）
- 问题：全篇没有给出 `task.js` 的内容，`fork` 会在子进程侧 `MODULE_NOT_FOUND`；另外三处 `import ... from 'node:child_process'` 写在 ```javascript``` 围栏里，直接存为 `.js` 运行时需要 `package.json` 的 `"type": "module"`，否则 `SyntaxError: Cannot use import statement outside a module`。
- 证据/复现：Node v22 在 CJS 下执行含 `import` 的 `.js` 会报 `SyntaxError: Cannot use import statement outside a module`（node 行为可复现）；`fork` 指向不存在的文件会触发子进程 `MODULE_NOT_FOUND` 并以非 0 退出。
- 建议：补 4 行 `task.js`（`process.on('message', ...)` + `process.send(...)`），或在围栏语言标注改为 `javascript (ESM)` 并说明需 `.mjs`/`type: module`。

### 3. 深入前端-服务端开发-异常过滤器与统一响应结构.md

#### [硬错] 过滤器优先级讲反了：`useGlobalFilters` 是"后注册者优先"
- 位置：L104（核心断言），并扩散到 L259、L261、L270、L200、L274
- 原文：> 捕获范围更宽的过滤器先注册时，会先把异常接走，后面更具体的过滤器没有机会处理；把更具体的过滤器放在更宽泛的过滤器之后，才能让类型判断有机会生效。（L104）；宽范围过滤器若排在前面，会截断后续更具体规则的执行路径。（L270）
- 问题：方向与框架实现相反。Nest 在装配时对过滤器列表执行 `filters.reverse()`，随后按"第一个匹配 `@Catch` 元类型者胜出"取用，因此**最后注册的过滤器优先级最高**：把 `@Catch()` 宽范围过滤器放在后面，才会吞掉前面的具体过滤器；把它放在最前面，反而优先级最低、具体过滤器仍能生效。文中"放在后面才生效"的结论会让读者把兜底过滤器排到最后，直接导致 404 被兜底成 500。
- 证据/复现：`node_modules/@nestjs/core/router/router-exception-filters.js` L23 `exceptionHandler.setCustomFilters(filters.reverse())`，`exceptions/exceptions-handler.js` L25–L32 用 `selectExceptionFilterMetadata` 取首个匹配。实跑 /tmp/b36/order3.ts（Nest 10.4.22，`useGlobalFilters` 传实例）：
  - `[generic, error, http]` → `NotFoundException` 命中 `catch-HttpException`，普通 `Error` 命中 `catch-Error`；
  - `[http, error, generic]` → 两者都命中 `catch-all`（最后注册者胜）；
  - `[generic]` → 全部命中 `catch-all`。
- 建议：L104 与 L270 改为"`useGlobalFilters` 里最后注册的过滤器优先匹配，所以兜底用的 `@Catch()` 要放列表最前，具体过滤器放后面"；L200 的"现状/原因"、L274 的"放在能被优先匹配的位置"按同一规则重写，并给出上面这组可复现的三行对照。

#### [硬错] 示例只写 body 不设 HTTP 状态码，404 实测返回 200
- 位置：L55–L59（第一个过滤器）、L87–L92、L163–L168；表格 L72"路由未匹配等 HTTP 异常 → 返回 404"
- 原文：> const status = exception.getStatus(); …… res.json({ message: exception.message, statusCode: status, detail: '统一异常处理' });（L49–L59）
- 问题：`res.json` 不会改状态码，Express 默认 200。示例把所有异常都变成 HTTP 200 + body 里带 `statusCode`，与表格"返回 404"、"按状态码与消息写回"不符；读者用 curl 验证会看到 200，与文中"验证过滤器确实接住了 404"的现场结论对不上。全文没有一处 `res.status(...)`。
- 证据/复现：/tmp/b36/order.ts 跑原文形状的过滤器：`nf -> http status 200 {"from":"CodeErrorFilter",...,"statusCode":500}`；order3.ts 中所有命中分支均 `status 200`。对照：不注册自定义过滤器时 Nest 默认返回 404/500（/tmp/b36/order2.ts 输出 `status 404 {"statusCode":404}`、`status 500`）。
- 建议：三处过滤器统一加 `res.status(status).json({...})`，并在"为什么捕获后必须写响应"一节补一句"状态码要显式写回，`json` 不改状态码"。

#### [存疑] 示例 import 的 `CodeErrorFilter` 全文未给出实现，Demo 不可运行
- 位置：L106–L124
- 原文：> import { CodeErrorFilter } from './code-error.filter';（L110）；注册顺序按稿件给出的可用顺序写出（L126）
- 问题：`CodeErrorFilter` 只有文字描述（"拿不到状态码时直接给 500"），既没有类定义也没有 `@Catch(...)` 的参数，因此（a）示例无法直接运行；（b）在"后注册者优先"的规则下，若它是 `@Catch()`，则它必然接管全部异常，文中"这个顺序可用"的判断无法验证，甚至会把 404 变成 500。
- 证据/复现：文中代码块检索无 `class CodeErrorFilter`；优先级规则见上一条实测。
- 建议：补出 `@Catch(Error) class CodeErrorFilter`（并说明它要排在 `@Catch()` 之后/之前的确切理由），或把该示例删掉、只保留单过滤器版本。

#### [严谨性] L102 句子自身打结，读者无法还原"哪个顺序变坏"
- 位置：L102
- 原文：> 把代码异常过滤器放在前面时结果变坏，把它放到后面并把 HTTP 异常过滤器放到后面组合时结果正常。
- 问题："放到后面"与"并把 HTTP 异常过滤器放到后面"重复且互相冲突，一句话里出现两次"放到后面"，无法判断最终顺序；再叠加 L104 的方向性错误，整段结论不可执行。
- 建议：改成两行对照表：`[CodeErrorFilter, HttpErrorFilter]` → 现象 X；`[HttpErrorFilter, CodeErrorFilter]` → 现象 Y，并各写一句机制。

#### [严谨性] "没有全局过滤器就会挂请求/拖垮服务"的前提在 Nest 下不成立
- 位置：L19、L27（mermaid 分支 `D[请求挂起或返回框架默认结果]`）、L209
- 原文：> 这时需要一个全局异常处理把异常接住，不能让服务直接挂掉。（L19）
- 问题：Nest 自带 `BaseExceptionFilter` 兜底，不注册任何自定义过滤器时异常仍会被转成标准 JSON 响应（404/500），既不会挂住请求也不会崩进程；"只捕获不写响应才挂起"是自定义过滤器特有的问题。mermaid 里把"没有匹配过滤器"画成"请求挂起"会加重误解。该结论只在裸 Express/未捕获的 async 抛错场景成立。
- 证据/复现：/tmp/b36/order2.ts（过滤器未生效/未注册）实测：`nf → 404 {"message":"missing","error":"Not Found","statusCode":404}`，`boom → 500 {"statusCode":500,"message":"Internal server error"}`，进程存活。对照"只捕获不响应"确实挂起：hang.ts 输出 `caught, no response written` 后客户端 `TimeoutError`。
- 建议：L19 改为"框架有默认兜底响应，但结构固定且不含业务信息，所以仍需自定义过滤器统一结构"；mermaid 的 `D` 节点改为"框架默认错误响应"。

#### [严谨性] "稿中/转写稿"残留与跨篇引用
- 位置：L5（"转写稿完整演示了"）、L9/L70/L130 表头"稿中接口/稿中现场/稿中场景"、L19、L21、L36、L64、L68、L76、L98、L102、L126、L145、L200、L209、L213、L215、L222、L228、L235、L237、L239、L241、L247、L248、L251、L252、L259、L261、L265、L267、L273、L274、L278；跨篇引用 L7
- 原文：> 转写稿完整演示了全局注册、局部类型判断……（L5）；本篇与同章的请求管线总览篇只在异常过滤器所处位置上有交集……与 DTO 管道篇共享一次参数错误现场……（L7）
- 问题：命中禁用词表（转写稿/稿中/稿里/本章），并把"稿"当作论据来源（"稿中现场""现场给出的结论"）；L7 用"同章的请求管线总览篇""DTO 管道篇"做跨篇指认，独立成篇后读者无从查找。
- 建议：统一改为直陈（"实测""Nest 文档规定"）；删除 L7 的跨篇说明，需要划边界时写"本文不涉及守卫、管道与拦截器的排序"。

### 4. 深入前端-服务端开发-文件上传与静态资源服务.md

#### [硬错] Demo 第二段用了 `join` 却没有导入，运行即 ReferenceError
- 位置：L204–L210
- 原文：> ```js
> import express from 'express';
> const app = express();
> app.use(express.static(join(process.cwd(), 'public')));
> app.listen(3000);
> ```
- 问题：这段围栏里只有 `express` 的 import，`join`（来自 `node:path`）未导入，启动即 `ReferenceError: join is not defined`；同文件 L177–L202 的第一段导入了 `join`，读者容易误以为全篇通用。此外 `import` 写法要求 `"type": "module"`，否则 `.js` 直接跑会报 `Cannot use import statement outside a module`。
- 证据/复现：Node v22 下 `.js` 文件含未定义标识符必然抛 ReferenceError；`express.static` 的参数在模块加载时就求值，故启动即失败。
- 建议：在该围栏首行补 `import { join } from 'node:path';`，或直接写 `express.static('public')`（与 L134 主示例保持一致）。

#### [严谨性] 配置注入示例用 `dest`，与文中的 `diskStorage`/`filename` 约定不一致，且缺键时静默退化为内存存储
- 位置：L76–L82（`dest: config.get('file.rootPath')`）、L89（"示例里的 `dest` 与 `config.get('file.rootPath')` 对应……思路"）、L112（`savedPath: file.path`）
- 原文：> useFactory: (config: ConfigService) => ({ dest: config.get('file.rootPath') })
- 问题：`dest` 与 `storage` 是 multer 的互斥入口。实测：`dest` 给字符串时 multer 自己建 diskStorage，文件名是随机 hex（自定义 `filename` 完全不生效）；`dest` 为 `undefined`（配置键缺失或未注入）时 multer 退回 memoryStorage，`file.path`/`file.destination` 都是 `undefined`，控制器里的 `savedPath` 直接变空——而正文把这种配置当作"和命名方案配套"的正确写法，也没提示缺键会静默丢盘。
- 证据/复现：/tmp/b36/mul2.js：`multer({ dest: undefined })` → 响应 `{"size":5}`（无 path、无 destination）；`multer({ dest: '/tmp/b36/d1' })` → 文件名 `300008013a9ab7e14446942bd796aa29`（随机名，无扩展名）。
- 建议：示例改为 `storage: diskStorage({ destination: config.get('file.rootPath'), filename: ... })`（与 L190–L196 的 Demo 保持一致），并在"难点一"补一句"键名写错不会报错，会退化为内存存储，`file.path` 为空"。

#### [严谨性] "保留原始名称"与 `split('.')[0]` 的实际效果不符
- 位置：L47（第一个代码块）、L54（"保留原始名称，再追加一个时间值"）、L193
- 原文：> const name = file.originalname.split('.')[0];
- 问题：`split('.')[0]` 只留到第一个点之前：`user.avatar.png` → `user-<时间戳>.png`（中间段丢失），`.gitignore` 这类隐藏文件前缀为空串（实测），结果变成 `-<时间戳>`（无扩展名）。这与"保留原始名称"的描述有落差，也没有任何字符过滤/长度限制。
- 证据/复现：`'my.photo.png'.split('.')[0]` → `'my'`；`'.env'.split('.')[0]` → `''`；`extname('.env')` → `''`。
- 建议：改为 `const base = basename(file.originalname, extname(file.originalname)).replace(/[^\w.-]/g, '_')`，并说明"取最后一个点之前的部分"；正文描述同步改成"保留主名（去掉扩展名）+ 时间戳"。

#### [严谨性] "稿中"残留与跨篇引用
- 位置：L5、L7、L9、L19、L35、L54、L65、L89、L93、L123、L127、L148、L154、L158、L175、L212、L222、L226、L235、L241、L247、L248、L251、L261、L265、L267、L273、L274、L287、L291、L299、L300、L303、L304
- 原文：> 转写稿把这两件事分别放在服务端实战与网络服务开发两节里讲……（L5）；本篇与 DTO 管道篇共享请求体概念……与 TypeORM 篇只在照片实体的地址字段上有邻接……（L7）
- 问题：命中禁用词表（转写稿/稿中），"两节里讲""现场"等课堂叙述贯穿全篇；L7 跨篇指认"DTO 管道篇""TypeORM 篇"，独立成篇后无对应目标。
- 建议：全篇"稿中/现场"改为直陈或"实测"；删除 L7 的跨篇段落。

### 5. 深入前端-服务端开发-配置管理与环境隔离.md

#### [硬错] "`load` 可传对象或函数"不成立：传普通对象会导致应用启动失败
- 位置：L93、L135（API 表"`load` | 加载自定义配置 | 注册结构化配置对象 | 可传对象或函数"）
- 原文：> 自定义配置文件可以导出对象，也可以导出函数，稿中两种都提到，现场示例以导出函数为主。（L93）；| `load` | 加载自定义配置 | 注册结构化配置对象 | 可传对象或函数 |（L135）
- 问题：`ConfigModule.forRoot({ load })` 会把数组每一项当作 provider，只有**工厂函数**可用；传普通对象会在依赖装配阶段抛 `TypeError: targetMetatype.metatype is not a function`，进程以 1 退出。文中两处把它写成"对象也行"，读者照做即起不来（且报错信息与配置无关，极难定位）。
- 证据/复现：/tmp/b36/cfg3.ts（Nest 10.4.22 + @nestjs/config 3.3.0）：`load: [objectConfig]` →
  `[Nest] ERROR [ExceptionHandler] targetMetatype.metatype is not a function`，`exit code 1`。对照 /tmp/b36/cfg.ts：`load: [fnConfig]` 正常返回 `{"port":9200,"db":{"host":"fnhost"}}`。
- 建议：L93 与 L135 改为"`load` 只接受返回对象的工厂函数数组；纯对象要包成 `() => ({ ... })`"，并在此处补一句失败症状，免得读者以为键名写错。

#### [严谨性] 未讲多环境优先级（真实 `process.env` 压过 `.env`，且多文件加载顺序缺失）
- 位置：L95–L99（对比表"命令行注入……构建与容器启动时覆盖"）、L7（宣称覆盖"完整的配置体系"）
- 原文：> | 命令行注入 | 单个变量 | `process.env` | 构建与容器启动时覆盖 |
- 问题：全篇没有一条优先级规则。实测：已存在的 `process.env.PORT` **不会**被 `.env` 里的同名值覆盖（dotenv 默认不 override），即"启动注入 > `.env`"；`envFilePath` 传数组时是"先出现的文件优先"，多环境（`.env.development`/`.env.production`）如何叠加也没有说明。检查重点里的"多环境优先级"因此是空白，而 L7 又声称讲"完整的配置体系"。
- 证据/复现：/tmp/b36/prec.ts（先 `process.env.PORT='1111'`，`.env` 写 `PORT=2222`，`forRoot({ envFilePath: '.env' })`）→ `{"cfgPort":"1111","envPort":"1111","db":"from-dotenv"}`：`.env` 未覆盖进程变量，但新增键正常写入。
- 建议：补一小节"优先级"：已注入的真实环境变量 > `.env`（不 override）> 代码默认值；`load` 返回的结构化配置与 `process.env` 同名时的取值差异（`get` 的查找顺序）也一并说明。

#### [严谨性] "稿中/转写稿"残留与跨篇引用
- 位置：L5（"转写稿把参数提取拆成三段演进"）、L7、L9/L129 表头"稿中现场/稿中场景"、L19、L30、L34、L46、L48、L52、L93、L101、L105、L125、L142、L194、L200、L204、L208、L217、L219、L221、L223、L229、L233、L234、L243、L245、L247、L249、L255、L259、L260、L269、L271、L273、L275、L281、L285、L286
- 原文：> 转写稿把参数提取拆成三段演进……（L5）；本篇与文件上传篇共享一次配置读取场景……（L7）；上传篇里读取的路径配置，正是这条链路的一个消费点。（L194）
- 问题：命中禁用词表（转写稿/稿中），"现场""稿件"作为论据贯穿全篇；L7、L194 跨篇指认"文件上传篇"。
- 建议：改为直陈与实测口吻；删掉 L7、L194 的跨篇指认，需要衔接时只写"上传模块也会消费 `file.rootPath`"。
