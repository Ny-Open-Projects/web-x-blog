# Batch 35 第一遍检查报告
> 审核范围：10-服务端开发，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-服务端开发-NestJS请求管线与依赖注入的核心架构.md | 3 | 1 | 4 | 有硬错（管线顺序把管道放在拦截器之前），必须修 |
| 深入前端-服务端开发-Node事件循环与HTTP服务的边界语义.md | 1 | 1 | 4 | 有硬错（writeHead 之后实为抛错不是「无效+警告」），需修 |
| 深入前端-服务端开发-Node模块系统CJS与ESM加载差异.md | 1 | 1 | 6 | 有硬错（`module` 字段结论与 Node 实际行为不符），需修 |
| 深入前端-服务端开发-Redis数据结构与缓存策略.md | 1 | 1 | 4 | 有硬错（毫秒/秒结论方向反了），需修 |
| 深入前端-服务端开发-TypeORM实体关系与表结构同步.md | 1 | 2 | 4 | 有硬错（两处参考链接 404），需修 |

复现手段：Node v22.23.4 实跑（/tmp/b35/si.js、h.js、h2.js、up.js、det.js、p.json）；NestJS 10 实跑（/tmp/b35/nest/main.ts、pipe2.ts，装 @nestjs/core@10 + platform-express）；TypeORM 0.3 实跑（/tmp/b35/nest/t5.ts、t6.ts，better-sqlite3 内存库）；文档依据 docs.nestjs.com/faq/request-lifecycle、nodejs.org/api/packages.html、nodejs.org/api/modules.html；链接状态用 curl -L 实测。

## 逐篇明细

### 1. 深入前端-服务端开发-NestJS请求管线与依赖注入的核心架构.md

#### [硬错] 管线顺序把「管道」排在「拦截器」之前，与 NestJS 官方生命周期相反
- 位置：L88–L104（mermaid 与「顺序记忆」）、L12（纲要）、L325、L352、L372、L420、L429
- 原文：> 顺序记忆：中间件 → 守卫 → 管道 → 拦截器（前）→ 控制器 → 拦截器（后）→ 响应 …… 守卫在管道之前，管道在拦截器之前（L352）
- 问题：官方顺序是 中间件 → 守卫 → 拦截器（前）→ 管道 → 控制器 → 拦截器（后）→ 异常过滤器。管道在拦截器前置之后执行，全文（mermaid 图、纲要、顺序记忆、面试题标准答案、机制串联、易错）都把两者前后颠倒了，读者照背必然答错；这也是本题的「唯一硬考点」。
- 证据/复现：docs.nestjs.com/faq/request-lifecycle 明确「a request flows through middleware, then guards, then interceptors, then pipes, and finally back through interceptors on the return path」，Summary 编号 03 Guards → 04 Interceptors (pre-controller) → 05 Pipes → 06 Controller。本机实跑 Nest 10（/tmp/b35/nest/main.ts）日志为 `middleware -> guard -> interceptor:pre -> pipe -> handler -> interceptor:post`。
- 建议：mermaid、纲要、L325、L348/L352、L372、L420 统一改成「中间件 → 守卫 → 拦截器(前) → 管道 → 控制器 → 拦截器(后) → 过滤器」；「成本递增」的论述改为「守卫鉴权最便宜、拦截器次之、管道校验随后」。

#### [硬错] 「管道抛的异常拦截器根本没进入，只能由过滤器接」——实测会进 `catchError`
- 位置：L429
- 原文：> 取决于顺序，管道在拦截器之前执行，异常已经抛出，`next.handle()` 还没被调用，拦截器根本没进入，只能由异常过滤器接。
- 问题：拦截器前置逻辑在管道之前已执行，管道异常发生在 `next.handle()` 返回的 Observable 内部，会被拦截器的 `catchError` 捕获；上一条顺序错误直接导致这个结论错误。
- 证据/复现：官方文档原文「any errors thrown by pipes, controllers, or services can be read in an interceptor's `catchError` operator」；实跑 /tmp/b35/nest/pipe2.ts，管道抛错时日志为 `interceptor:pre -> pipe -> interceptor:catchError -> filter`。
- 建议：答案改为「管道异常会被拦截器的 `catchError` 接住并重新抛出，最后由异常过滤器统一响应；只有守卫、中间件阶段的异常不经过拦截器」。

#### [硬错] 守卫返回 false 被说成「返回 401」，实际是 403
- 位置：L364（另见 L300「直接拦截」）
- 原文：> 放守卫，它在管道之前执行，参数都不用解析就返回 401，省掉一轮无用校验。
- 问题：`canActivate` 返回 `false` 时 Nest 抛的是 `ForbiddenException`（403）；要 401 必须显式抛 `UnauthorizedException`。文中示例 `AuthGuard` 只是 `return Boolean(...)`，没有抛 401 的代码。
- 证据/复现：/tmp/b35/nest/main.ts 去掉全局过滤器后请求 `/f`，响应 `403 {"message":"Forbidden resource","error":"Forbidden","statusCode":403}`。
- 建议：改为「返回 403；需要 401 语义就在守卫里 `throw new UnauthorizedException()`」，与 Demo 的 `AuthGuard` 保持一致。

#### [存疑] Demo 声称「完整可运行」，但缺模块注册与启动文件
- 位置：L245–L267（另见 L249「把下面文件加入项目」）
- 原文：> 提供一个完整可运行的 NestJS 请求管线示例 …… `nest new demo`，把下面文件加入项目，`npm run start:dev` 后访问 `/detail/42`
- 问题：只给 controller/guard/interceptor 三个文件，没有 `AppModule` 把 `DetailController` 放进 `controllers`，也没有 `main.ts`；`nest new` 生成的 `AppModule` 不会自动挂载新控制器，照做访问 `/detail/42` 是 404。
- 证据/复现：Nest 需在 `@Module({ controllers: [...] })` 注册才会注册路由；本次实跑（/tmp/b35/nest/main.ts）必须先建 Module 才生效。
- 建议：补一段 `AppModule`（`controllers: [DetailController]`）或不写「完整可运行」，改成「关键文件片段，需在 AppModule 注册」。

#### [严谨性] 课堂用语残留「课时」「后续章节」
- 位置：L3、L27、L65、L331、L466、L468
- 原文：> 课时对 NestJS 的定义：「基于依赖注入和模块化设计的 ……」；课时后续（L331）；课时还涉及异常过滤器、文件上传、TypeORM 集成，本文聚焦核心管线概念，后续章节展开（L468）
- 问题：命中禁用词表（课时/后续章节），把课程编排写进正文，且与「独立成篇」的定位冲突。
- 建议：改为「NestJS 官方定义为 ……」；删除「课时后续」「后续章节展开」，需要延伸时只写「本文不涉及文件上传与 TypeORM」。

#### [严谨性] 「唯一能做耗时统计」「放弃背压」等绝对化与不当类比
- 位置：L354、L446
- 原文：> 这是它唯一能做耗时统计的原因（L354）；用 `firstValueFrom` 把流硬转成 Promise 再 `await`，等于放弃取消与背压（L446）
- 问题：中间件在 `req` 上记时间、在 `res` 的 `finish` 事件里算耗时同样可行，「唯一」不成立；「背压」是流控概念，拦截器（Observable）本身不承担背压，属于误导性类比。
- 建议：改为「能拿到 handler 与模块元信息、且能改响应，这是中间件做不到的」；L446 删「背压」，只保留「取消与多值」。

#### [严谨性] 结构错乱：`验证与边界` 后挂了一条无答案的追问
- 位置：L464–L469
- 原文：> 【追问】拦截器里用 `async/await` 包一层 Observable 会丢失什么能力
- 问题：该行紧跟在「验证与边界」三条之后、`## 参考文档` 之前，是孤立段落，既不属于上下文，也没有答案（题目四 L459 已有同类问答，属重复）。
- 建议：删除，或并入题目四的【追问】并补答案。

#### [严谨性] 文末模板评分行残留
- 位置：L487
- 原文：> 相关度：96%。是否需要继续：否。代码是否可运行：是。
- 问题：命中禁用模板行，且「代码是否可运行：是」与上面「Demo 缺模块注册」的自评冲突。
- 建议：整行删除。

### 2. 深入前端-服务端开发-Node事件循环与HTTP服务的边界语义.md

#### [硬错] 「writeHead 之后再改状态码/响应头无效，Node 会警告」——实际直接抛错
- 位置：L90–L92
- 原文：> `writeHead` 必须在第一次 `write` 或 `end` 之前调用。调用之后再改状态码或响应头无效，Node 会警告。
- 问题：头已发出后调用 `writeHead` 或 `setHeader` 会同步抛 `ERR_HTTP_HEADERS_SENT`（`Cannot write headers after they are sent to the client`），不是「无效 + 警告」。这决定排错方式：生产代码必须在写头前 `if (!res.headersSent)` 判断或包 try/catch，否则中间件会崩。
- 证据/复现：/tmp/b35/h2.js 实跑输出 `second writeHead throws: ERR_HTTP_HEADERS_SENT`、`setHeader after sent throws: ERR_HTTP_HEADERS_SENT`；/tmp/b35/h.js 在 `end()` 后 `writeHead` 同样抛 `ERR_HTTP_HEADERS_SENT`。
- 建议：改为「头一旦随第一次 `write`/`end` 发出，再调 `writeHead`/`setHeader` 会抛 `ERR_HTTP_HEADERS_SENT`；写状态码必须放在首次写之前，或先判断 `res.headersSent`」。

#### [存疑] Demo 缺 `uploads` 目录，直接复制运行首个请求即 500
- 位置：L250–L270
- 原文：> const target = createWriteStream(`./uploads/${Date.now()}.bin`);
- 问题：未 `mkdir` 的情况下 `createWriteStream` 触发 `ENOENT`，`pipeline` 直接 reject，返回 500，与「一个带背压处理的文件上传端点」的可运行定位不符。
- 证据/复现：/tmp/b35/up.js 实跑：`stream error event: ENOENT`。
- 建议：加 `await fs.mkdir('./uploads', { recursive: true })` 或 `mkdirSync`，或在文中注明「先建 uploads 目录」。

#### [严谨性] 主模块 `setImmediate` 与 `setTimeout` 顺序前后不一致
- 位置：L54 与 L337、L361
- 原文：> 在主模块里，`setImmediate` 通常比 `setTimeout(fn, 0)` 先跑（L54） …… 在主模块里顺序不确定（L337，L361 同一结论）
- 问题：L54 给的是「通常先」的经验断言，后文与官方立场是「不确定」，同一篇里两套口径；读者按 L54 背会与后文自相矛盾。
- 证据/复现：本机 20 次主模块对照（/tmp/b35/si.js）全部为 `immediate|timeout`，说明「通常」在多数机器成立，但仍属「不保证」；Node 官方文档给的示例结论是顺序取决于进程启动耗时，不能预判。
- 建议：L54 改为「在主模块里两者顺序不保证，实测常常 `setImmediate` 先，但不能依赖；在 IO 回调内才确定 `setImmediate` 先」。

#### [严谨性] API 速览把 `Buffer` 实例方法写成 `frame.readBigUInt64BE`
- 位置：L246
- 原文：> | `frame.readBigUInt64BE` | `Buffer` | 读 8 字节长度 | 避免 32 位截断 |
- 问题：`readBigUInt64BE` 是 `Buffer.prototype` 方法，`frame` 只是 L166 演示里的变量名，且该演示本身被本文判定为错误实现；速览表里照抄会让人以为叫 `frame.readBigUInt64BE`。
- 建议：改为 `buf.readBigUInt64BE(offset)`，并在备注写「Node 12+」。

#### [严谨性] 语病导致语义反转
- 位置：L315
- 原文：> 代价是进程间通信与数据序列化，能不同步传大对象
- 问题：应为「不能同步传大对象」，「能不同步」与原意相反，属表述错误。
- 建议：改为「代价是进程间通信与序列化开销，不能像同线程那样直接共享大对象」。

#### [严谨性] 课堂用语残留「课时」「课时演示片段」
- 位置：L3、L21、L37、L74、L141、L163、L414、L428、L454
- 原文：> 课时从 `http.createServer` 一路写到 `socket.io` ……；课时演示的帧解析片段位宽有误（L428）
- 问题：命中禁用词表（课时/课上演示），且 L161「课时演示片段的位运算问题」把小节标题也绑在课堂语境上。
- 建议：改为「本文从 `http.createServer` 一路写到 `socket.io`」「示例片段的帧解析位宽有误」；小节标题改为「一段位宽写错的帧解析」。

### 3. 深入前端-服务端开发-Node模块系统CJS与ESM加载差异.md

#### [硬错] 「用 import 导入时解析倾向走 `module` 字段，require 走 `main`」——Node 根本不读 `module`
- 位置：L104、L116、L243、L249
- 原文：> module 是 ESM 的入口 …… 当使用 import 方式导入时，解析会倾向走 module 字段；而 main 通常用于 CommonJS 的 require（L104）；前面加 node 前缀、用 import 导入时，倾向走 module；用 require 导入时，走 main（L116）
- 问题：`module` 是 webpack/rollup 等打包器的约定字段，Node 运行时不读它。Node ESM 解析只认 `exports`（优先）与 `main`（后备），`main` 同时服务 import 与 require。照本文理解，会误判「不加 exports 的包 import 会走 module」，实际 import 命中 main 并在 `type: module` 时按 ESM 加载，常直接报 ESM/CJS 不兼容错误。
- 证据/复现：nodejs.org/api/packages.html 列出的 Node 使用的字段只有 name/main/type/exports/imports/private，并明确「Other tools ... use additional fields which are ignored by Node.js」；同页「Both fields apply to both ES module and CommonJS module entry points」（指 main 与 exports）。
- 建议：改为「Node 只认 `exports` 与 `main`；`module` 是打包器约定，用来让 webpack/rollup 选 ESM 产物。真正让 Node 端按规范分流的只有 `exports` 的条件导出（import/require）」，L243/L249 同步改。

#### [存疑] Demo 声明 `bin` 指向 `cli.mjs`，全文未给该文件却在「验证方式」里要求执行
- 位置：L167–L188
- 原文：> "bin": { "demo-kit": "./cli.mjs" } …… 三种验证方式缺一不可：… 再执行一次 bin 指向的命令
- 问题：`cli.mjs` 从未出现，`npm link` 后执行 `demo-kit` 会 `MODULE_NOT_FOUND`，第三条验证无法完成；`package.json` 也没有 `files`/`version` 等最小发布字段（`npm link` 可用，但「发布一次覆盖两类消费者」的说法缺前提）。
- 证据/复现：Node 解析 bin 时会去找该文件，缺失即失败；文中 L156–L184 只给 index.cjs、index.mjs、package.json 三份内容。
- 建议：补 `cli.mjs`（`#!/usr/bin/env node` + 一行输出），或删掉 bin 与「三种验证」，只保留 require/import 两条冒烟。

#### [严谨性] `package.json` 围栏标 `json` 却含 `//` 注释，直接复制即解析失败
- 位置：L53–L58、L167–L184
- 原文：> ```json\n// 文件：package.json\n{\n  "type": "module"\n}\n```
- 问题：JSON 不支持注释，标记为 `json` 的块内含注释，读者复制后 `npm`/`JSON.parse` 直接报错。
- 证据/复现：/tmp/b35/p.json 实跑 `JSON.parse failed: Unexpected token '/', "// 文件：pack"... is not valid JSON`。
- 建议：把「文件：package.json」移到围栏外，或把语言标注改为 `jsonc`。

#### [严谨性] 「素材」「写作素材」「文中所有 API 名均出自这份素材」等加工痕迹外泄
- 位置：L7、L13、L17、L21、L37、L64、L68、L74、L76、L94、L96、L100、L102、L104、L116、L120、L213、L237、L265
- 原文：> 写作素材来自 Node 基础模块的讲解 …… 文中所有 API 名均出自这份素材，源码里的品牌化包名一律改写为通用名，不写入任何品牌词（L7）；素材用对标UI库做了说明（L102）
- 问题：命中禁用词表（素材/转写稿类），L7 还把「去品牌化处理」的编辑过程写进正文，L102「用对标UI库」是删品牌后留下的病句。
- 建议：删除 L7 全段与全部「素材/稿中」引述，改为直接陈述技术事实；L102 改为「例如某组件库把样式文件通过 exports 子路径暴露」。

#### [严谨性] 「必须由 exports 显式暴露才能被引用」过度概括
- 位置：L102、L241
- 原文：> 必须由 exports 显式暴露才能被引用（L102）
- 问题：仅当包声明了 `exports` 字段时才封闭子路径；没有 `exports` 的包，`require('pkg/dist/style.css')` 这类按路径引用依然可用。另外 Node 本身不解析 CSS，样式文件是靠打包器处理，不是「Node 管不到所以要 exports」。
- 建议：改为「一旦声明 `exports`，未列出的子路径会被封闭；要暴露样式等非 JS 资源，应在 `exports` 里显式列出」。

#### [严谨性] 「一个文件不能同时写 require 与 import」绝对化
- 位置：L224
- 原文：> 不能，一个文件只有一种解析方式；要混用只能拆成不同后缀的文件。
- 问题：ESM 文件里可以用 `createRequire(import.meta.url)` 拿到 require；Node 22.12+/20.19+ 的 `require()` 也能直接加载 ESM（无顶层 await 时）。「只能拆文件」不成立。
- 证据/复现：nodejs.org/api/modules.html「Loading ECMAScript modules using require()」Added in v22.0.0, v20.17.0，v22.12/v20.19 起默认可用；`createRequire` 见 nodejs.org/api/module.html。
- 建议：补一句「同文件混用需 `createRequire`，或依赖 Node 22.12+ 的 `require(esm)`；语法层面 import 声明仍只属于 ESM」。

#### [严谨性] 与标题「加载差异」不匹配：未讲 require 缓存、循环依赖、顶层 await
- 位置：L1、L62–L70（全文范围）
- 原文：> # 深入前端: 服务端开发-Node模块系统CJS与ESM加载差异 …… 两种规范不只是关键字不同，加载时机与取值方式也不同（L64）
- 问题：L64 起承诺讲「加载时机与取值方式」，实际只写到静态分析/摇树；`require` 结果按路径缓存、CJS 循环依赖返回「半成品 exports」、ESM 循环依赖走 TDZ 报错、ESM 顶层 await 与 CJS 无顶层 await 的差异、CJS 导出是值拷贝/ESM 是 live binding，全部缺失。这些正是「加载差异」的核心考点。
- 建议：补一节「取值的即时性差异」：require 缓存与循环依赖、CJS 值拷贝 vs ESM live binding、顶层 await 只在 ESM 可用。

#### [严谨性] `node:` 前缀的版本门槛写成「十四以上」，实际 require 侧需 14.18+
- 位置：L74、L202、L267
- 原文：> 如果 Node 版本在十四以上，导入官方模块时写上 node 前缀（L74）
- 问题：`require('node:fs')` 自 v14.18/v16.0 才支持，14.0–14.17 会失败；写成「十四以上」会误导老项目升级判断。
- 证据/复现：nodejs.org/api/modules.html History：「v16.0.0, v14.18.0 — Added `node:` import support to `require(...)`」。
- 建议：改为「Node 14.18+/16+ 起 `require` 与 `import` 都支持 `node:` 前缀」。

### 4. 深入前端-服务端开发-Redis数据结构与缓存策略.md

#### [硬错] 「把毫秒当成秒会让缓存比预期短很多」——方向反了
- 位置：L222
- 原文：> 单位是秒：…… 把毫秒当成秒会让缓存比预期短很多，登录态会频繁失效并触发回源。
- 问题：把毫秒数值直接当秒传（如想要 60s 却写 60000）只会让 TTL 变成 60000 秒（约 16.7 小时），是「长很多」而非「短很多」；反之把秒数当毫秒理解才会偏短。原文结论与举例方向相反，属于自相矛盾的可证伪数字论断，照此排错会往错方向查。
- 证据/复现：`set k v EX 60` 与 `EX 60000` 的 TTL 相差 1000 倍，`TTL` 命令可直接读到；node-redis 的 `{ EX: n }` 同样按秒。
- 建议：改为「把毫秒数值当秒传入，TTL 会比预期长 1000 倍，登录态该失效时不失效，令牌被长期留存；反过来漏写单位又容易写短」。

#### [存疑] Demo 未标注运行前提（需本地 Redis 且顶层 await 依赖 Node ≥22.12 或 ESM）
- 位置：L139–L167（另见 L169「这条可运行链路」）
- 原文：> 下面的 Node 示例把稿中两次现场演示合并成一条可运行链路 …… await client.connect();
- 问题：示例用 ESM `import` + 顶层 `await`，却标成 `js`、也未说明需要 `"type": "module"` 或 `.mjs`、需要本地 6379 的 Redis。老版本 Node（<22.12 无语法探测）直接 `node demo.js` 会报 `Cannot use import statement outside a module`；无 Redis 则 `connect` 报错。
- 证据/复现：/tmp/b35/det.js 在 Node 22.23 可直接跑（模块语法自动探测），说明 22.12+ 可用；Node 18/20.18 之前则失败。
- 建议：围栏改 `mjs` 或注明 `"type":"module"`，并在运行说明里写「需本地 Redis；Node ≥22.12 或 ESM」。

#### [严谨性] 「转写稿 / 稿中 / 稿里」贯穿全文
- 位置：L5、L22、L26、L34、L38、L47、L60、L64、L73、L77、L87、L99、L111、L113、L116、L118、L169、L175、L192、L194、L196、L198、L204、L211、L218、L220、L237、L244、L246、L256、L260、L263
- 原文：> 内容锚定转写稿里真实出现的 `set`、`get` ……（L5）；稿中在演示子项存储时一度把字段索引当成哈希字段来取（L73）
- 问题：命中禁用词表（转写稿/稿中/稿里），把讲稿来源写进了每一处技术陈述，读者拿到的不是可验证事实而是「稿里这么演示」。
- 建议：全篇把「稿中/转写稿/稿里」替换为「实践中/常见做法/实测」，L5 删掉整段范围声明。

#### [严谨性] 跨篇引用「同章的会话状态篇」，并自造短语交代范围
- 位置：L7
- 原文：> 本篇与同章的会话状态篇只共享一个登录态场景，不重复讨论会话令牌的签发与校验；也不涉及 WebSocket 帧头处理，那属于传输边界的颗粒度。
- 问题：命中禁用词表（同章/某篇），单篇语境下读者无法对应；「传输边界的颗粒度」是自造短语，语义不明。
- 建议：整句删除，改为「本文只讨论缓存结构、生命周期与持久化边界；会话令牌签发与传输层细节不在本文范围」。

#### [严谨性] 中英混写与错词
- 位置：L31、L198
- 原文：> | 顺序-related 列表 | list | ……（L31）；team 规范应把类型与命令配套写清楚（L198）
- 问题：「顺序-related」是残留的英文后缀，表头不成立；「team 规范」中英混写，后文 L105/L107 又用「团队规则」，同一概念三种叫法。
- 建议：L31 改「有先后顺序的列表」；L198 统一用「团队规范」。

#### [严谨性] 题为「缓存策略」，但过期之外的关键策略全部缺席
- 位置：L5、L22（全文结构）
- 原文：> 内容锚定转写稿里真实出现的 …… 不扩展到稿中没有的分布式命令（L5）；转写稿没有展开击穿、穿透这类术语，本篇也不虚构对应命令（L22）
- 问题：只讲 `EX`/`expire` 与 RDB/AOF，未涉及淘汰策略（`maxmemory` + `allkeys-lru` 等）、缓存穿透/击穿/雪崩的识别与缓解、缓存与 DB 的一致性（旁路更新/延迟双删）。这些是实现「缓存策略」必须回答的问题，标题与内容落差明显，读者按本篇无法回答「命中率掉了怎么办」「缓存和库不一致怎么办」。
- 建议：至少在 L22 后补一张「策略边界」小表：过期（本篇）／淘汰（`maxmemory-policy`，本篇不展开但给名称）／穿透与雪崩（空值缓存、过期时间打散）／一致性（先更库再删缓存），标明本文覆盖范围。

### 5. 深入前端-服务端开发-TypeORM实体关系与表结构同步.md

#### [硬错] 两处参考链接 404
- 位置：L312、L313
- 原文：> - https://typeorm.io/1-to-many-relations ；- https://typeorm.io/many-to-one-relations
- 问题：这两个地址不存在，返回 404；关系文档的正确入口是 /relations（一对多/多对一都在该页）。
- 证据/复现：curl -L 实测 `404 https://typeorm.io/1-to-many-relations`、`404 https://typeorm.io/many-to-one-relations`；`200 https://typeorm.io/relations`、`200 https://typeorm.io/decorator-reference`。
- 建议：两行合并替换为 https://typeorm.io/relations 。

#### [存疑] 「只在一侧声明关系必然出现主键相关启动错误」与 TypeORM 行为不符
- 位置：L89、L222、L267、L280
- 原文：> 现场踩过一次只在一边声明的坑，结果外键与主键关系对不上，启动时出现字段作为主键相关的错误（L89）；现场只在一侧声明关系时，外键与主键关系对不上，启动时出现字段作为主键的错误（L222）
- 问题：TypeORM 支持单向关系，只写 `@ManyToOne` 不写反向 `@OneToMany` 完全合法，能正常建表与保存，不会因此报主键错误。文中把现场异常归因于「只声明一侧」，归因可疑（更可能是外键列与普通列重名、手工建表残留、或 `@PrimaryColumn` 与关系列同名冲突），照此写会让人误以为反向声明是编译期硬约束。
- 证据/复现：/tmp/b35/nest/t6.ts 用 better-sqlite3 内存库实跑，实体只在 Photo 侧声明 `@ManyToOne`，`synchronize` 成功建表 `['id','url','userId']`、`save` 成功，无任何主键错误。
- 建议：把结论降级为「反向声明是为了对象图双向导航与级联，TypeORM 允许单向关系；现场的主键错误更可能来自列名/历史表结构冲突」，或写明「需二次复核」。

#### [存疑] Demo 缺运行前提，直接跑会先报 `ColumnTypeUndefinedError`
- 位置：L149–L212
- 原文：> 下面的示例把稿件里的单表映射与一对多关系合并成一段可读代码 …… main();
- 问题：实体用无参 `@Column()`，依赖 `emitDecoratorMetadata` + `experimentalDecorators`，且必须在入口先 `import 'reflect-metadata'`；示例两者都没写，也没说明需要本地 Postgres。缺任何一项就报错或连不上，与「可运行」定位不符。另 `main();` 未处理 rejection。
- 证据/复现：/tmp/b35/nest/t5.ts 实跑：带 `emitDecoratorMetadata` 时走到 `Error: connect ECONNREFUSED 127.0.0.1:5432`（说明库需自备）；去掉该选项立刻 `ColumnTypeUndefinedError: Column type for User#id is not defined ... Make sure you have turned on an "emitDecoratorMetadata": true`。
- 建议：补 3 行说明——`import 'reflect-metadata'` 置顶、tsconfig 需 `experimentalDecorators` 与 `emitDecoratorMetadata`、需可用的 PG 或改用 `better-sqlite3`/`sqljs` 内存库；`main().catch(...)`。

#### [严谨性] 「项目难点与解决方案」章节整体重复两次，且同名难点内容不一致
- 位置：L120–L132 与 L214–L226
- 原文：> ## 项目难点与解决方案 …… ### 难点一：实体写了但表没出现（L120–L124）／## 项目难点与解决方案 …… ### 难点一：编译与扫描双重确认（L214–L218）
- 问题：同一 H2 出现两次，三组「难点一/二/三」标题重叠（L122/L126/L130 与 L216/L220/L224），内容互相覆盖（编译产物、扫描、单向声明、删库重建各讲两遍）。属结构错乱，读者会以为是两个不同章节。
- 建议：合并为一节，保留 L120 的三条（表缺失/普通列/启动异常），把 L214–L226 的补充句并入对应条目的「解法」。

#### [严谨性] 「稿中 / 素材 / 现场」贯穿全文，连表头都是课堂口径
- 位置：L5、L7、L9、L20、L22、L40、L44、L53、L89、L93、L118、L124、L132、L136、L143、L146、L151、L212、L218、L222、L226、L235、L237、L241、L265、L273、L277、L287、L291、L293、L299、L320
- 原文：> | 层次 | 稿中接口 | 作用 | 现场证据 |（L9）；现场还专门验证了一遍（L20）；素材只给出自动建表，未给迁移命令（L143）
- 问题：命中禁用词表（稿中/素材/现场），且表格列名「稿中接口 / 现场证据」把演示语境写进信息架构，替换为「接口 / 作用 / 说明」即可无损。
- 建议：全篇替换为「实践中 / 演示中 / 实测」，表头改为「层次 | 接口 | 作用 | 说明」。

#### [严谨性] 跨篇引用「同章的 DTO 管道篇」
- 位置：L7
- 原文：> 与同章的 DTO 管道篇共享一次用户创建场景，但本篇只关心数据落库结构，不重复讲参数来源与管道注册。
- 问题：命中禁用词表（同章/某篇），读者在单篇语境里无从对应。
- 建议：删掉该句，直接写「参数来源与管道注册不在本文范围」。

#### [严谨性] 「本篇不写迁移命令」这类边界声明重复六次，形成模板句
- 位置：L7、L118、L143、L226、L241、L293、L320
- 原文：> 素材没有给出迁移命令，本篇不写迁移命令，只把这个边界标出来（L118）；本篇只写边界，不写不存在的命令（L226）；本篇不虚构版本化脚本（L293）；本篇停在这个边界（L320）
- 问题：同一意思反复出现，且叙述重心从「讲清楚 synchronize 的边界」滑向「解释为什么不写」，读起来像写作说明而不是技术文。
- 建议：只在第一节（或总结）保留一次「synchronize 是开发期便利，生产需用 migration（本文不展开）」，删掉其余五处。
