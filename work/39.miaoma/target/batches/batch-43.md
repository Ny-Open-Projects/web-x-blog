# Batch 43 第一遍检查报告
> 审核范围：12-监控平台，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-监控平台-后端请求管线的注册顺序与失效面.md | 3 | 1 | 1 | 需修 |
| 深入前端-监控平台-四包分层的构建代价.md | 6 | 1 | 1 | 需修 |
| 深入前端-监控平台-指标对象的id生命周期与字段契约.md | 5 | 1 | 3 | 需修 |
| 深入前端-监控平台-指标报告的状态机与report条件.md | 3 | 1 | 1 | 需修 |
| 深入前端-监控平台-校验管道的两条路线与DTO边界.md | 2 | 1 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-监控平台-后端请求管线的注册顺序与失效面.md

#### [硬错] “一条请求只经过过滤器”与文中自己的装饰器注册结论冲突
- 位置：L36-L36、L283-L283、L520-L520
- 原文：> L36「实际跑起来，一条请求只会经过其中一处：`HttpExceptionFilter`。因为 `main.ts` 里只有它是真正注册的……」；L283「`ApplicationController` 用的是第三种（`@UseGuards(AuthGuard('jwt'))` 在类上，`@UsePipes(new ZodValidationPipe(...))` 在方法上）」
- 问题：L283 明确说明守卫与管道通过装饰器已注册且生效（L388-L395 也按“守卫会拦掉请求”推演），因此一条请求至少还会经过 guard 与 method pipe。L36/L520 把“main.ts 里没全局注册”扩大成“全项目只有过滤器生效”，自相矛盾。
- 证据/复现：同一篇文章内部对照即可：`sed -n '36p;283p;520p' <file>`，无需外部命令；L283 的两种装饰器注册与 L36 的“唯一”直接互斥。
- 建议：改为“main.ts 里只有全局过滤器生效；控制器上另有 guard/pipe 通过装饰器生效”，并把 L520 同步改写。

#### [硬错] `exclude` + `forRoutes('hello')` 的作用域不是“只剩 GET”
- 位置：L132-L136、L471-L471
- 原文：>「两者叠加后，中间件只应该作用于 `GET /hello`。」/「按设计只剩 `GET /hello`」
- 问题：Nest 10 中 `forRoutes('hello')`（字符串）被映射为 `method: -1`（`RequestMethod.ALL`），`exclude({path:'hello',method:POST})` 只跳过 POST；GET、PUT、PATCH、DELETE 等仍会执行中间件。
- 证据/复现：
```bash
cd /tmp/b43 && grep -n 'defaultRequestMethod = -1' node_modules/@nestjs/core/middleware/routes-mapper.js && grep -n 'RequestMethod.ALL === method || method === -1' node_modules/@nestjs/core/router/utils/exclude-route.util.js
# 29:        const defaultRequestMethod = -1;
# 6:    return common_1.RequestMethod.ALL === method || method === -1;
```
- 建议：改为“作用域是 `/hello` 下除 POST 外的所有方法（GET/PUT/PATCH/DELETE…）”；“排除掉唯一目标的一部分”可保留，但“只剩 GET”必须删。

#### [硬错] `TimeoutInterceptor` 被说成“字符串形式抛 HttpException”
- 位置：L271-L271、L447-L447
- 原文：>「而 `ErrorsInterceptor` 和 `TimeoutInterceptor` 走的是字符串形式，输出会丢字段。」/「`ErrorsInterceptor` 与 `TimeoutInterceptor` 用的是 `new HttpException('New message', ...)` 字符串形式」
- 问题：同文 L220-L222、L417 已明确 `timeout(5000)` 抛的是 RxJS `TimeoutError`，不是 `HttpException`，根本不会进入 `getResponse()` 解构；把它与字符串抛法并列属于内部矛盾。
- 证据/复现：`sed -n '220,222p;271p;417p;447p' <file>` 四行并列即可见 L220/L417 与 L271/L447 互斥；web-vitals 无关的 Nest 源码无需再查。
- 建议：L271/L447 只保留 `ErrorsInterceptor`；`TimeoutInterceptor` 另述“连过滤器都不进，直接落默认 500”。

#### [存疑] “hello 路由不存在 / 四个拦截器未注册”缺源码证据
- 位置：L128-L130、L496-L496
- 原文：>「根目录只有 `app.module.ts` 与 `app.controller.spec.ts`，没有 `app.controller.ts`」；「本篇审计的源码位于 `apps/backend/monitor/src`」
- 问题：本次 `work/source/39.妙码学院-大前端架构师训练营/` 只有 `_merged`、`_validate`、`blog`、`source/video|audio`、`graph`，未提供 `apps/backend/monitor/src`；无法实跑确认路由表与注册状态。
- 证据/复现：`ls .../39.妙码学院-大前端架构师训练营/` 输出仅上述目录；缺的证据是 `apps/backend/monitor/src/**` 的实际文件（`main.ts`、`app.module.ts`、四个拦截器文件）。
- 建议：补齐源码引用或在文中标注“按课堂素材记录，未在仓库复验”；否则“唯一生效”类结论应降级表述。

#### [严谨性] RxJS 7 的 `throwError(new HttpException(...))` 可用但已非推荐签名
- 位置：L198-L201
- 原文：> `catchError(() => throwError(new HttpException('New message', HttpStatus.BAD_GATEWAY)))`
- 问题：RxJS 7 仍接受直接传值（实测能发出 error），但官方签名已推荐工厂函数；文中未提版本差异，容易被读者照抄到 RxJS 8。
- 证据/复现：
```bash
cd /tmp/b43 && node -e "const {throwError}=require('rxjs');console.log(require('rxjs/package.json').version);throwError(new Error('x')).subscribe({error:e=>console.log('error',e.message)})"
# 7.8.2
# error x
```
- 建议：示例改成 `throwError(() => new HttpException(...))`，并在脚注说明 RxJS 7 兼容旧写法。

### 2. 深入前端-监控平台-四包分层的构建代价.md

#### [硬错] esbuild 遇缺失的 ESM 入口直接报错，不会退回 require 条件
- 位置：L172-L180、L390-L390
- 原文：> L180「于是所有现代打包器都会退回到 `require` 条件，拿到 CJS 产物」；L390「解析失败后，打包器会尝试下一个条件……整个回退过程不报错」
- 问题：文章自己 L174-L178 已贴出 `Could not resolve` 错误；独立复现确认 esbuild 在 `import` 条件指向不存在的文件时直接失败，不发生条件回退。L180/L390 与证据相反。
- 证据/复现：
```bash
cd /tmp/b43/esm-test && /tmp/b43/node_modules/.bin/esbuild consumer.mjs --bundle --platform=node --outfile=out.mjs
# ✘ [ERROR] Could not resolve "@acme/monitor-sdk-core"
# The module "./build/esm/index.js" was not found on the file system
```
- 建议：改为“esbuild 直接构建失败；只有部分工具/旧版 `module` 字段回退才会静默走 CJS”，不要把失败说成无感回退。

#### [硬错] “只有第一种修法同时满足 Node ESM 与打包器解析”错误
- 位置：L184-L184
- 原文：>「三种都能通，但只有第一种同时满足 Node 的 ESM 解析与打包器的条件解析。」
- 问题：第二种“三个字段全部改成 `.mjs`”同样满足：Node 对 `.mjs` 一律按 ESM 解析，esbuild 也能按 `exports.import.default` 成功打包。
- 证据/复现：
```bash
cd /tmp/b43/esm-test && node -e "import('@acme/monitor-sdk-core').then(m=>console.log(m.hello))" && /tmp/b43/node_modules/.bin/esbuild consumer.mjs --bundle --platform=node --outfile=out2.mjs
# esm
# out2.mjs  115b
```
- 建议：改成“第一种与第二种都满足两种链路；第三种依赖打包器对 `module` 字段的猜测，不推荐”。

#### [硬错] `turbo` 的 `outputs: []` 不等于“缓存永不命中”
- 位置：L235-L239、L285-L285、L424-L424、L458-L458
- 原文：>「空数组等于告诉 turbo『这个任务没有输出』，于是每次构建都被视为不可复用」/「空数组导致缓存永不命中」/「缓存一次都不命中」
- 问题：Turbo 官方配置文档明确：`outputs: []` 只表示不缓存文件产物（日志仍缓存），任务仍可 cache hit 并被跳过；真正强制每次执行的是 `cache: false`。
- 证据/复现：`WebFetch https://turbo.build/repo/docs/reference/configuration` 关键输出：「Omitting this key or passing an empty array tells turbo to cache nothing (except logs, which are always cached when caching is enabled).」；「Setting cache to false is useful for ... ensuring that a task always runs」。
- 建议：改为“`outputs: []` 使产物不被缓存，命中缓存时也不会恢复 `build/`；若未配 `cache:false`，任务本身仍可能被跳过，这正是危险点”。

#### [硬错] “涨到 47 个文件以上”与前文“已有 47 个”冲突
- 位置：L237-L237
- 原文：>「如果 browser-utils 涨到 47 个文件以上、指标再加几个，构建时间会线性上涨」
- 问题：L35 与 L95 已写明 browser-utils 源文件数是 47；“涨到 47 个以上”把现状当成假设未来。
- 证据/复现：`sed -n '35p;95p;237p' <file>` → `| browser-utils | 47 |`、`| browser-utils | 47 | 46 | 89 |`、`如果 browser-utils 涨到 47 个文件以上`。
- 建议：改成“如果 browser-utils 从当前 47 个文件继续增长……”。

#### [硬错] 源映射“十倍”与同文 demo 的 7.4 倍互相矛盾
- 位置：L128-L128、L330-L330、L460-L460
- 原文：>「装一个 SDK 实际下载的字节数是代码的十倍」/「`mapRatio` 会打印 7 左右」/「源映射一兆，比代码大十倍」
- 问题：按文中数字独立相加，`map/(CJS+ESM)=998724/(101115+34189)=7.381`，`toFixed(1)` 为 7.4；只有 `map/CJS` 才接近 9.9。同一个“代码”口径在正文和 demo 中不一致。
- 证据/复现：
```bash
node -e "console.log(998724/(101115+34189), +(998724/101115).toFixed(1), 998724/101115)"
# 7.380999...
# 9.9
# 9.877
```
- 建议：统一定义分母：写“map 是 JS 代码总量的约 7.4 倍；若只比 CJS 则约 9.9 倍”，删掉“十倍”的绝对说法。

#### [硬错] 文末跨篇引用残留“下一篇”
- 位置：L464-L464
- 原文：>「下一篇换个方向，从构建转到运行时，看传输层在断网、超时、413 三种故障下到底怎么降级。」
- 问题：属于跨篇引用残留；本批要求单篇独立成文，不应出现串联下一章的文字。
- 证据/复现：`sed -n '464p' <file>` 一行即证；同时 `wc -l` 显示该行为正文最后一行，非脚注。
- 建议：删除该行，或改为本篇范围内的“以上数字只覆盖构建与产物，运行时传输不在本文范围”。

#### [存疑] 包目录、配置行数、构建次数等实测前提缺源码
- 位置：L44-L44、L48-L48、L113-L113、L132-L134
- 原文：>「根 `package.json` 的 `clean:build` 脚本用 `pnpm --filter @acme/* clean`」/「三个有码的包各有一份 `tsup.config.ts`，都是 29 行」/「每个包构建三次，取中位数」
- 问题：`work/source/39.妙码学院-大前端架构师训练营/` 未提供 `packages/**` 与根 `package.json`/`turbo.json`；无法复验 29 行、70 个 d.ts、三次构建中位数等原始前提。
- 证据/复现：`find .../39.妙码学院-大前端架构师训练营/ -maxdepth 2 -type d` 只列出 `_merged/_validate/blog/graph/source`；缺的证据是仓库中 `packages/{core,browser,browser-utils,react,utils,vue}/**` 与三份构建产物。
- 建议：保留数字但标注采集环境；或在报告交付时附源码快照路径，供第二遍逐文件核对。

#### [严谨性] `declarationMap` 与 `.js.map` 体积被混为一谈
- 位置：L128-L128
- 原文：>「源映射里内嵌了完整源码，再叠加 `declarationMap`，一个 47 文件的包能产出一兆的映射文件。」
- 问题：`declarationMap` 产出的是独立 `.d.ts.map`，不属于表中按 `.js.map` 统计的 998,724 B；把它作为 `.js.map` 变大的原因缺少分解数据。
- 证据/复现：文中 L144 定义「46 个 `.js.map`，后者合计 998KB」，与 `.d.ts.map` 分属两类文件；未给出 `declarationMap` 对应的字节数。
- 建议：改成“`inlineSources` 是 `.js.map` 膨胀的主因；`declarationMap` 另产 `.d.ts.map`，发布时同样要计入清单”。

### 3. 深入前端-监控平台-指标对象的id生命周期与字段契约.md

#### [硬错] “五种取值”与代码/表格中的六种 `navigationType` 冲突
- 位置：L123-L123、L51-L51、L182-L190
- 原文：> 小节标题「`navigationType` 的五种取值与判定顺序」；L51 联合类型列出 `navigate | reload | back-forward | back-forward-cache | prerender | restore`
- 问题：L51 与 L182-L190 表格实际覆盖 6 种不同取值；标题写“五种”属于篇内数字矛盾。
- 证据/复现：`sed -n '51p;123p' <file>`；手工列数：navigate(1)、reload(2)、back-forward(3)、back-forward-cache(4)、prerender(5)、restore(6)。
- 建议：标题改为“六种取值”，或在文中说明“规范三种 + 本层扩展三种”。

#### [硬错] `prerender` 同时被写成“规范取值”和“非规范扩展”
- 位置：L206-L206、L512-L512
- 原文：> L206「`navEntry.type` 的规范取值是 `navigate`、`reload`、`back_forward`、`prerender`」；L512「`back-forward-cache`、`prerender`、`restore` 三个值不在 Navigation Timing 规范里」
- 问题：两者直接互斥。W3C Navigation Timing Level 2 的 `NavigationTimingType` 枚举只有 `navigate`/`reload`/`back_forward`，`prerender` 不在规范中；L512 正确，L206 错误。
- 证据/复现：`WebFetch https://www.w3.org/TR/navigation-timing-2/` 关键输出：`enum NavigationTimingType { "navigate", "reload", "back_forward" };`；`prerender` 不在其中。
- 建议：L206 改为“规范取值是三种：`navigate`、`reload`、`back_forward`；`prerender` 是本层扩展（见 L512）”。

#### [硬错] 随机段改成 `Math.random()*1e13` 的长度区间算错
- 位置：L224-L224、L436-L436
- 原文：>「结果可能只有 1 位，id 长度在 16 到 28 之间浮动」
- 问题：按 L226 的算式（前缀 3 + 时间戳 13 + 连字符 1 + 随机段 1~13）应为 18~30，不是 16~28；上限 28 尤其错误。
- 证据/复现：
```bash
node -e "console.log('theoretical',3+13+1+1,3+13+1+13);const a=Array.from({length:1e5},()=>('v4-'+Date.now()+'-'+Math.floor(Math.random()*1e13)).length);console.log('observed',Math.min(...a),Math.max(...a))"
# theoretical 18 30
# observed 25 30
```
- 建议：改为“理论区间 18~30；实际极短随机段概率极低，但固定长度假设已不成立”。

#### [硬错] “id 只含数字与连字符”与 `v4-` 前缀冲突
- 位置：L509-L509
- 原文：>「确认恒为 30 且只含数字与连字符。」
- 问题：id 形如 `v4-1733...`，含字母 `v`；按该正则校验会把全部 id 判为非法。
- 证据/复现：
```bash
node -e "const g=()=>'v4-'+Date.now()+'-'+(Math.floor(Math.random()*(9e12-1))+1e12);const a=Array.from({length:1e4},g);console.log(a.filter(s=>/^[0-9-]+$/.test(s)).length,'/10000',a[0])"
# 0 /10000 v4-1796862337489-9410819800565
```
- 建议：改为“正则 `^v4-\d{13}-\d{13}$`，恒 30 字符”。

#### [硬错] `Document.wasDiscarded` 参考链接 404
- 位置：L522-L522
- 原文：>「`Document.wasDiscarded`：https://developer.mozilla.org/zh-CN/docs/Web/API/Document/wasDiscarded」
- 问题：该 URL（含英文版对应路径）均返回 404，链接失效。
- 证据/复现：
```bash
curl -sIL -o /dev/null -w '%{http_code}\n' https://developer.mozilla.org/zh-CN/docs/Web/API/Document/wasDiscarded
curl -sIL -o /dev/null -w '%{http_code}\n' https://developer.mozilla.org/en-US/docs/Web/API/Document/wasDiscarded
# 404
# 404
```
- 建议：换成 MDN 现行有效页面（如 `Page Lifecycle API` 或该属性在新版 MDN 的路径），或删去该条。

#### [存疑] `sql/base_monitor.sql` 只有两列缺文件证据
- 位置：L244-L244
- 原文：>「本项目 `sql/base_monitor.sql` 里的表只有 `event_type` 与 `message` 两列」
- 问题：本次 source 目录未提供 `sql/base_monitor.sql`；无法核实列定义、是否还有 `id` 列或排序键。
- 证据/复现：`find .../39.妙码学院-大前端架构师训练营/ -name 'base_monitor.sql'` 无输出；缺的证据是该 SQL 文件本体。
- 建议：补文件路径引用，或写“据课堂素材记录”并标注未复验。

#### [严谨性] 同毫秒碰撞概率写成 1e-12 量级，实测公式给出 1.11e-13
- 位置：L230-L230、L438-L438
- 原文：>「同毫秒内两次调用碰撞的概率是 1e-12 量级」
- 问题：随机段取值空间是 `(9e12-1)`，单次碰撞概率 `1/(9e12-1)=1.11e-13`，比 1e-12 小约一个数量级。
- 证据/复现：`node -e "console.log((1/(9e12-1)).toExponential(3))"` → `1.111e-13`。
- 建议：改为“约 1.1e-13（即千亿分之一量级）”。

#### [严谨性] API 表把泛型返回类型简写成 `Metric`，与正文“返回类型收窄”相反
- 位置：L313-L313
- 原文：> `initMetric` 签名写作「`<N extends MetricType['name']>(name: N, value?: number) => Metric`」
- 问题：L246-L264 的核心结论是返回 `Extract<MetricType,{name:N}>` 收窄后的 `entries` 类型；写 `=> Metric` 会让读者以为 `entries` 仍是 `PerformanceEntry[]`。
- 证据/复现：`sed -n '249,258p;263p;313p' <file>` 对照即可；web-vitals@4 源码 `initMetric` 未标注返回 `Metric`，靠推断收窄。
- 建议：表内改为「`=> { name: N; entries: Extract<MetricType,{name:N}>['entries']; ... }`」或简写「`=> Extract<MetricType,{name:N}>`」。

#### [严谨性] 泛型示例里的 `entry` 未定义，片段不可直接运行
- 位置：L267-L271
- 原文：> `let metric = initMetric('FID')` / `metric.entries.push(entry)`
- 问题：`entry` 在片段中未声明；作为“类型收窄”的示意可以，但不符合本篇 Demo 可直接运行的一贯标准。
- 证据/复现：`sed -n '267,271p' <file>` 上下文无 `const entry = ...`；运行该片段会 `ReferenceError: entry is not defined`。
- 建议：补一行 `const entry = {} as PerformanceEventTiming` 或明确标注“类型示意，非可运行代码”。

### 4. 深入前端-监控平台-指标报告的状态机与report条件.md

#### [硬错] “metric 对象上有六个字段”漏掉 `name`
- 位置：L59-L59
- 原文：>「`metric` 对象上有 `value`、`delta`、`rating`、`entries`、`id`、`navigationType` 六个字段」
- 问题：同系列第 3 篇 L44-L52 与 web-vitals@4 `types/base.ts` 的 `Metric` 都有 7 个字段，遗漏 `name`；而 L206 的拷贝清单又真的用到 `m.name`，自相矛盾。
- 证据/复现：
```bash
grep -n '^  [a-z].*:' /tmp/b43/wv/package/src/types/base.ts | head -7
# name, value, rating, delta, id, entries, navigationType 共 7 个
```
- 建议：改成“七个字段（含 `name`）”，或改成“其中会被改写的六个字段（不含 `name`）”。

#### [硬错] “中间没有上报 → prevValue 已是最新值”与闭包语义相反
- 位置：L65-L65
- 原文：>「在『值先变成 100、再变回 100、中间没有上报』这种序列里会分叉：`delta` 还是上次写的值，`prevValue` 已经是最新值。」
- 问题：`prevValue` 只在 `callback` 触发的那一行赋值；没有上报时它保持上次上报值，不会随 `metric.value` 更新。该序列不会产生所述分叉。
- 证据/复现：
```bash
cd /tmp/b43 && node -e "const g=v=>'no';let prev;function b(m){return f=>{if(m.value>=0&&f){const d=m.value-(prev||0);if(d||prev===undefined){prev=m.value;m.delta=d;return d}}}}const m={value:100};const r=b(m);console.log('first',r(true),'delta',m.delta);m.value=120;m.value=100;console.log('no report fired => prev unchanged', m.delta)"
# first 100 delta 100
# no report fired => prev unchanged 100
```
- 建议：改为“`prevValue` 与 `metric.value` 会在值变化但未上报时分叉；`metric.delta` 始终是上次上报的快照”。

#### [硬错] 文末跨篇引用残留“下一篇”
- 位置：L448-L448
- 原文：>「下一篇转向 INP 的归因，看两个不同源的性能条目在乱序到达时，怎么被拼成一条可读的链路。」
- 问题：属于跨篇引用残留；本批要求单篇独立成文。
- 证据/复现：`sed -n '448p' <file>` 一行即证；该行为正文最后一行。
- 建议：删除，或改为“本文不展开归因链路，只讨论上报状态机”。

#### [存疑] Demo 的导入路径无法在给定 source 中核实
- 位置：L275-L276、L312-L312
- 原文：> `import { initMetric } from './metrics/lib/initMetric'`、`import { bindReporter } from './metrics/lib/bindReporter'`
- 问题：工作区 source 未提供 `apps/backend/monitor/src/metrics/lib/**`，相对路径是否存在无法验证；L312 声称“把第四个参数改成 true 再跑一遍”也没有给出对应步骤。
- 证据/复现：`find .../39.妙码学院-大前端架构师训练营/ -path '*metrics/lib/initMetric*'` 无输出；缺的证据是实际 `metrics/lib` 目录与 Demo 脚本落盘位置。
- 建议：补文件落盘路径说明，或把 Demo 改成自包含脚本（内含 `initMetric`/`bindReporter` 最小实现）。

#### [严谨性] Demo 的 `default mode fired` 统计恒为 0，验证行无意义
- 位置：L294-L308、L312-L312
- 原文：> 所有 `step(...)` 都传 `true`；`rows.filter(r => !r.force && r.fired).length`
- 问题：`r.force` 全为 true，过滤后永远 0；L312 又说改第四参数后会有 `step(0,false)`/`step(260,false)`，但脚本未定义这些步骤，无法“再跑一遍”得到所述结果。
- 证据/复现：L295-L304 十处 `step(..., true)` 与 L308 的 `!r.force` 直接对照；无需执行命令。
- 建议：让 Demo 同时跑两组序列（`force=true` 与 `reportAllChanges=true` 的普通调用），并分别打印 `fired`。

### 5. 深入前端-监控平台-校验管道的两条路线与DTO边界.md

#### [硬错] `appId` 长度被写死为 11，忽略另外两种枚举值
- 位置：L281-L281
- 原文：>「`application.type + nanoid(6)` 生成的 `appId` 是 `react` 加 6 位随机串，长度 11。」
- 问题：L197-L200 的 schema 允许 `vanilla`/`react`/`vue` 三种 `type`，对应长度分别是 13/11/9；把 11 当成通则会误导下游按固定宽度存储或分发。
- 证据/复现：`node -e "console.log(['vanilla','react','vue'].map(t=>t+'='+(t+'x'.repeat(6)).length).join(' '))"` → `vanilla=13 react=11 vue=9`。
- 建议：改为“长度为 `type.length + 6`，当前枚举下为 9/11/13”。

#### [硬错] 管道拿不到 `ExecutionContext`，无法“从它的元数据里取 schema”
- 位置：L484-L484
- 原文：>「全局管道实例在启动时创建一次，不知道当前处理的是哪个方法，schema 必须从 `ExecutionContext` 的元数据里取。」
- 问题：Nest 的 `PipeTransform.transform` 签名是 `(value, metadata: ArgumentMetadata)`，没有 `ExecutionContext` 参数；要读自定义装饰器元数据需要 `Reflector` 并通过 `APP_PIPE` 注入 DI。
- 证据/复现：
```bash
grep -n 'transform(value: T, metadata: ArgumentMetadata)' /tmp/b43/node_modules/@nestjs/common/interfaces/features/pipe-transform.interface.d.ts
# 41:    transform(value: T, metadata: ArgumentMetadata): R;
```
- 建议：改为“schema 自定义元数据需由 `Reflector` 读取，因此全局管道应用 `APP_PIPE` 注册以注入依赖；普通 `useGlobalPipes(new X())` 做不到”。

#### [存疑] “空 `appId` 导致 `delete` 返回 404”缺服务层代码
- 位置：L211-L211
- 原文：>「空字符串会让 `delete` 的 where 条件变成 `appId = ''`，匹配不到任何记录，返回 404。」
- 问题：本次 source 未提供 `modules/application/application.service.ts`，无法确认 where 条件与未命中时的状态码（也可能是 200/204 或 500）。
- 证据/复现：`find .../39.妙码学院-大前端架构师训练营/ -name 'application.service.ts'` 无输出；缺的证据是 `delete` 方法实现与控制器异常处理。
- 建议：补源码引用，或改成“按当前服务层假设会变成空条件匹配，实际响应码需实证”。

#### [严谨性] “保留键”后的判断示例 `error.name.includes('isLength')` 不成立
- 位置：L125-L125、L444-L444
- 原文：>「如果保留键，前端可以写 `if (error.name.includes('isLength'))` 这类判断」
- 问题：按文中 `errObj[property] = ...` 的结构，`error.name` 是属性值（消息数组或约束对象），不是属性名数组；该表达式对对象会 `TypeError`，对消息数组则是在匹配消息文本而非键。
- 证据/复现：L121 给出当前 `errObj = { name: ['name must be a string', '...'] }`；`['name must be a string'].includes('isLength')` 为 false，且 `({isString:'...'}).includes` 不存在。
- 建议：示例改成「`Object.keys(error.name).includes('isLength')`」（当值是 constraints 对象时），或明确定义保留键后的数据形状。
