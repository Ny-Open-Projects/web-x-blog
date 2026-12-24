# Batch 41 第一遍检查报告
> 审核范围：12-监控平台，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-监控平台-SDK分层门面与集成契约的未闭合处.md | 3 | 0 | 2 | 需修 |
| 深入前端-监控平台-SDK初始化的入参契约与transport注入.md | 5 | 0 | 1 | 需修 |
| 深入前端-监控平台-TTFB采集与导航时序的关联.md | 4 | 0 | 2 | 需修 |
| 深入前端-监控平台-XHR与fetch拦截的原型改写与时序.md | 4 | 0 | 2 | 需修 |
| 深入前端-监控平台-devcontainer的compose分层与冷启动取证.md | 8 | 1 | 2 | 需修 |

## 逐篇明细

### 1. 深入前端-监控平台-SDK分层门面与集成契约的未闭合处.md

#### [硬错] 「onerror 里抛错会递归到栈溢出」在 Chrome 实测不成立
- 位置：L209（另见 L506、L518）
- 原文：> 这个错误发生在 `window.onerror` 的处理函数里，会触发新的 `window.onerror`，形成递归。递归深度到浏览器限制后抛栈溢出，控制台被刷满。
- 问题：把「处理函数内抛错 → 再次分发 error 事件」当作确定行为。Chrome 实测：`window.onerror` 内抛错不会重新触发 `window.onerror`，也不会额外分发 `error` 事件（计数恒为 1）；`addEventListener('error', fn, true)` 的监听器内抛错同样只跑 1 次。这条结论被用来支撑「本篇最严重的一处缺陷」，属于把后果放大。
- 证据/复现：headless Chrome（`--headless=new --dump-dom`，本地 http 页面）：
  ```
  window.onerror = () => { window.__calls++; throw new Error('inner') }; throw('boom')
  -> data-out: {"onerrorCalls":1,"errorEvents":1}
  addEventListener('error', function(){ window.__n++; throw new Error('inner') }, true)
  -> data-n="1"        # 未发生递归
  ```
- 建议：改为「第一次错误会抛 `TypeError`，页面仍会丢掉这条错误数据，控制台多一条未捕获异常；是否递归取决于引擎，不能当作必然的栈溢出」，并删掉「递归深度到浏览器限制」「控制台被刷满」。

#### [硬错] 「编译能过」在示例处不成立：`new Errors()` 触发 TS2554
- 位置：L197-L211（关键句 L197、L207、L211；另见 L504）
- 原文：> 编译能过，运行时的行为是：`Monitoring.init` 把 transport 传进去，`Errors.init` 忽略它……`new Errors()` 不传参数，`this.transport` 是 `undefined`。
- 问题：`init(transport)` 少参数可以赋值给 `init(transport: Transport)`，这一条是对的；但示例写的是 `browser/src/index.ts` 里的 `integrations: [new Errors(), new Metrics()]`，而 `Errors` 的构造签名是 `constructor(private transport: Transport)`（L163）。在 `.ts` 文件里 `new Errors()` 是必填报错，编译期就被拦住，「编译能过 + 照着示例接入就必然触发」这条因果链断在构造函数这一步。
- 证据/复现：`tsc --strict --noEmit`（/tmp/b41/ts5/index.ts，照抄 L136-L175 的两个类型与类）：
  ```
  ts5/index.ts:9:39 - error TS2554: Expected 1 arguments, but got 0.
  9 const integrations: IIntegration[] = [new Errors()]
    An argument for 'transport' was not provided.
  ```
- 建议：把示例改成「JS 消费者 / 关掉类型检查的调用方」才会踩，或明确写「把 `Errors` 构造参数改成可选（`transport?: Transport`）才出现这个静默丢弃」，同时保留 `init` 签名宽窄这一条真实结论。

#### [硬错] 参考链接 404：MDN `PromiseRejectionEvent.reason` 中文页不存在
- 位置：L590
- 原文：> - `PromiseRejectionEvent.reason`：https://developer.mozilla.org/zh-CN/docs/Web/API/PromiseRejectionEvent/reason
- 问题：该 zh-CN 路径返回 404，且不会回落到英文页。
- 证据/复现：
  ```
  $ curl -sSL -o /dev/null -w "%{http_code}" https://developer.mozilla.org/zh-CN/docs/Web/API/PromiseRejectionEvent/reason
  404
  $ curl ... https://developer.mozilla.org/en-US/docs/Web/API/PromiseRejectionEvent/reason  -> 200
  ```
- 建议：换成 en-US 路径，或改指 `/zh-CN/docs/Web/API/PromiseRejectionEvent`（该页 200）。

#### [严谨性] 「13 行」与代码块实际 11 行不符
- 位置：L295（代码块 L282-L292）
- 原文：> 13 行，一个 `fetch`。
- 问题：L282 到 L292 共 11 行（含 1 空行），数不上 13。
- 证据/复现：`sed -n '282,292p' 文件 | wc -l` → `11`
- 建议：改「11 行」或直接删掉行数，只留「一个 fetch」。

#### [严谨性] 「抛在 onunhandledrejection 里又是一次未处理拒绝」概念错位
- 位置：L277
- 原文：> 三种情况都不会报错（除了循环引用会抛，而抛在 `onunhandledrejection` 里又是一次未处理拒绝）
- 问题：在处理函数里抛错是「未捕获异常」（走 window 的 `error` 事件），不是「未处理的 Promise 拒绝」；两类事件不同源。前半句「三种情况都不会报错」又与括号里的「会抛」自相拉扯。
- 证据/复现：概念判断，HTML 规范里 uncaught exception → `error` 事件、unhandled rejection → `unhandledrejection` 事件，两条上报路径独立；无需运行环境。
- 建议：改成「循环引用会在 `JSON.stringify` 处抛 `TypeError`，异常从 `onunhandledrejection` 处理函数里逸出，变成一条未捕获异常（`error` 事件）」。

### 2. 深入前端-监控平台-SDK初始化的入参契约与transport注入.md

#### [硬错] 课堂素材残留 6 处（含「口播里念成了……」）
- 位置：L69、L124、L203、L262、L308、L462
- 原文：> 素材里对这段的描述是“它会有一大堆正则规则来处理这个 DSN”……（L69）；素材里的原话很直接：浏览器端有 `fetch`……（L124）；素材里就出现过把 `tracesSampleRate` 写成近似拼写（口播里念成了 `transit simple rate`）（L262）
- 问题：「素材里」「口播里」是讲课素材/语音转写的痕迹，博客读者拿不到这份素材，句子失去指代；这类句子还是段落论证的支点（L262 整段以「素材里出现过」立论）。
- 证据/复现：`grep -n "素材\|口播" 该文件` → 69、124、203、262、308、462 六行命中
- 建议：改成「Sentry 的 DSN 解析用一组正则」「浏览器侧走 fetch、Node 侧走 http 或 axios」「实践中最常见的拼写事故是 `transitSampleRate`」，把「素材里」全部删掉。

#### [硬错] 案例自相矛盾：拼错键名不可能造成「性能数据一条没有」
- 位置：L316-L328（症状 L320，解释 L328）
- 原文：> 错误上报正常，性能数据一条没有……（L328）于是采样率其实是 100%，但性能插件拿到的仍然是“未开启”的信号，因为真正决定开不开的不是采样率，而是 `integrations` 里有没有那个插件实例。
- 问题：L328 自己承认「开不开由 `integrations` 里有没有插件实例决定」。示例里 `browserTracingIntegration()` 明明在数组中，拼错 `transitSampleRate` 只会让采样率回落到默认 `1.0`（100%），性能数据会照常上报，唯一可能不生效的只有采样率本身的覆盖。症状与机制互斥，这段「本篇最值得记住的现场」推不出来。
- 证据/复现：按 L325 的读取方式跑最小复现：
  ```
  $ node -e "const o={transitSampleRate:1.0}; const r=o.tracesSampleRate ?? 1.0; console.log(r, 1-r)"
  1 0            # 落到默认 1.0，即采样率 100%，下发比例 0%
  ```
- 建议：把症状改成「采样率配置静默失效，全量上报（可能与预期 10% 差一个量级）」，或把案例改成「漏了 `integrations` 里的插件实例」——那才是「性能数据一条没有」的真因。

#### [硬错] 入参个数自相矛盾：「入口参数永远是两个」vs 三参调用与三参签名
- 位置：L439（对照 L253、L317、L360）
- 原文：> 这样入口参数永远是两个，配置能力却随插件数量线性增长。
- 问题：同一篇里 L253 定义了 `InitOptions`（`sampleRate`/`environment`/`release`），L317 的示例是 `init(dsn, [browserTracingIntegration()], { transitSampleRate: 1.0 })`——三个实参；L360 的 API 速览也写 `init(dsn, integrations, options?)`。开篇 L3/L33 又只承认两个参数。
- 证据/复现：`grep -n "init(" 该文件` → L91/L229/L469 两参、L317 三参调用、L360/L460 写 `init(dsn, integrations, options?)`、L33 只传两参
- 建议：统一口径为「两个必填 + 一个可选 options」，L439 改成「必填参数永远是两个」，并在 L3 的简介里补上第三个可选参数。

#### [硬错] `NodeTransport` 用 `http.request` 发 https dsn，实跑 ECONNRESET
- 位置：L162-L175（L166-L167），dsn 形如 L33/L64 的 `https://monitor.example.com/...`
- 原文：> const req = http.request({ hostname: url.hostname, port: url.port, path: url.pathname, method: 'POST' }, …)
- 问题：没把 `url.protocol` 映射成 `https`，`url.port` 对 https 默认端口是空串，于是用明文 http 连 443，TLS 握手失败；文中所有 dsn 示例都是 `https://`。另外 `path: url.pathname` 会丢掉查询串。
- 证据/复现：本机起 https 服务，照抄这段代码发送（/tmp/b41/nodeTransport.mjs）：
  ```
  dsn = https://127.0.0.1:<port>/api/collect/app_7f3c
  $ node nodeTransport.mjs
  rejected: ECONNRESET
  ```
- 建议：按协议分派（`const mod = url.protocol === 'https:' ? https : http`），`path` 用 `url.pathname + url.search`，并在示例里补 `import http/https`。

#### [硬错] 参考链接 404：MDN `Request.keepalive` 中文页不存在
- 位置：L538
- 原文：> - MDN `Request.keepalive`：https://developer.mozilla.org/zh-CN/docs/Web/API/Request/keepalive
- 问题：zh-CN 路径 404，无回落；同名 en-US 页面 200，说明路径本身正确、只是中文页缺失。
- 证据/复现：`curl -sSL -o /dev/null -w "%{http_code}" …/zh-CN/…/Request/keepalive` → `404`；`…/en-US/…` → `200`
- 建议：换成 en-US 链接，或改指已存在的 `/zh-CN/docs/Web/API/fetch`（同一节讲 keepalive）。

#### [严谨性] Demo 声称「可以在 Node 里直接跑」，实际需要 transform 开关
- 位置：L372（另见 L433 的验证点）
- 原文：> 下面这段代码可以在 Node 里直接跑，用一个假的 `transport` 观察装配过程：
- 问题：代码用了参数属性（`constructor(private readonly transport: Transport)`），Node 默认的类型擦除模式不支持，直接 `node demo.ts` 会报错；且 L433 的三个「动手验证点」用的是 `dsn` 解析与 `keepalive`，Demo 里既没有 `parseDsn` 也没有 transport 的 fetch 实现，照着 Demo 验证不了。
- 证据/复现：
  ```
  $ node --experimental-strip-types demo3.ts
  SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript parameter property is not supported in strip-only mode
  $ node --experimental-transform-types demo3.ts
  send -> {"type":"boot","integration":"click"}
  [monitor] integration failed: broken
  send -> {"type":"event","name":"open_page","page":"/detail"}   # 三条输出，与文中一致
  ```
- 建议：注明「需 `--experimental-transform-types`（或先 tsc）」，并把验证点换成 Demo 里真实存在的两块（去掉 `try/catch` 看坏插件、把 `broken` 放首位看后续插件仍装载）。

### 3. 深入前端-监控平台-TTFB采集与导航时序的关联.md

#### [硬错] 「只判 `responseStart > 0`，负数会漏过去」与代码逻辑及本篇 L420 相反
- 位置：L127（另见 L355）
- 原文：> 如果只判 `responseStart > 0`，负数和「未来时间」都会漏过去。负数会让 TTFB 变成负值，上报后被后端当作异常数据丢弃或者污染均值……
- 问题：负数不满足 `responseStart > 0`，只判这一条时同样被拒；本篇面试考点 L420 写的正是「只判 `responseStart > 0`。答：负数被挡了，但未来时间会通过」，两处结论互斥。Demo 的验证话术 L355（「删掉 `< performance.now()` 就能看到负值或未来时间被上报」）也跟着错。
- 证据/复现：抽出文中 Demo，把 `getEntry` 改成只剩 `nav.responseStart > 0`，用 mock 的 navigation 条目跑三组（/tmp/b41/ttfb-mock.mjs）：
  ```
  正常 responseStart=120   => [{"value":120,"rating":"good"}]
  未来 responseStart=999999 => [{"value":999999,"rating":"poor"}]   # 未来时间确实漏过
  负数 responseStart=-5     => []                                   # 负数被挡住，没有上报
  ```
- 建议：L127 改为「只判 `> 0` 只能挡住 0 与负数，未来时间会漏过去；两个条件一个管下限、一个管上限」；L355 的验证话术同步改成「删掉 `< performance.now()` 能看到未来时间被当成真值上报」。

#### [硬错] 第三处「静默丢失」自己写着会抛错，与「三处共同特征是不抛异常」冲突
- 位置：L258-L262（关键句 L260、L262）
- 原文：> 第三处是 `opts!` 的非空断言……这个断言会在运行时抛错，而错误发生在事件回调里，不会被业务代码的 `try/catch` 捕获。（L260）三处的共同特征是：不抛异常，不打日志，只在数据层面表现为「样本变少」。（L262）
- 问题：同一条目先说「会在运行时抛错」，紧接着又被归入「不抛异常」的一组。另外 `opts!` 是编译期擦除的非空断言，当前代码 `opts = opts || {}` 之后不可能为空，作者描述的是「如果被改造成延迟执行、`opts` 被重新赋值成 `undefined`」的假想，不属于本篇实测的静默丢失。
- 证据/复现：`opts!` 经 tsc 擦除后等价于 `opts.reportAllChanges`，`opts` 为 `undefined` 时抛 `TypeError: Cannot read properties of undefined (reading 'reportAllChanges')`——是抛错而非静默；`grep -n "opts!" 该文件` → 238、260 两处命中
- 建议：把第三条从「静默丢失」里摘出去，改成「一处假设性风险：若把 `whenReady` 改成延迟执行且允许 `opts` 为 `undefined`，bfcache 回调会抛错」；或换成真正静默的第三条（如 `document.prerendering` 页永久不激活时 `prerenderingchange` 从不触发）。

#### [硬错] 参考链接 2 处 404（zh-CN 缺失）
- 位置：L495、L497
- 原文：> - `PerformanceNavigationTiming.responseStart`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceResourceTiming/responseStart　（L495）> - `Document.prerendering`：https://developer.mozilla.org/zh-CN/docs/Web/API/Document/prerendering（L497）
- 问题：两条 zh-CN 路径都 404 且不回落到英文页；同名 en-US 页面均 200，说明只是中文页缺失。L495 还有个名实问题：标签写 `PerformanceNavigationTiming.responseStart`，URL 指向 `PerformanceResourceTiming`（`responseStart` 确实定义在 ResourceTiming 上，但标签与路径不一致，读者会以为跳错）。
- 证据/复现：
  ```
  404 https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceResourceTiming/responseStart
  404 https://developer.mozilla.org/zh-CN/docs/Web/API/Document/prerendering
  200 https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/responseStart
  200 https://developer.mozilla.org/en-US/docs/Web/API/Document/prerendering
  ```
- 建议：两条改 en-US；L495 的标签改成 `PerformanceResourceTiming.responseStart`。

#### [硬错] API 速览表该行有未转义的 `|`，单元格被切断
- 位置：L272（表头 L266，表体 L268-L276）
- 原文：> | `getActivationStart` | `lib/getActivationStart.ts` | `() => number` | 取预渲染激活时刻 | `|| 0` 吞掉 undefined 与 0 |
- 问题：同一张表其它行都写成 `\|`（L271 `() => PerformanceNavigationTiming \| void`），只有这一行把 `|| 0` 原样写进单元格。GFM 表格按未转义的 `|` 切格，这行的最后一格在第一个 `|` 处被截断，`|| 0` 与「吞掉 undefined 与 0」整段丢失。
- 证据/复现：两种渲染器渲染该行（marked 12.x、markdown-it 14.x）：
  ```
  marked      => …<td>取预渲染激活时刻</td><td>`</td></tr>     # 末格只剩一个反引号
  markdown-it => …<td>取预渲染激活时刻</td><td>`</td></tr>
  该行 cells = 5（与表头一致，但末格内容被切断）
  ```
- 建议：单元格改写成 `` `\|\| 0` `` 或改用文字「逻辑或 0」，与 L268-L271 的写法保持一致。

#### [严谨性] `getVisibilityWatcher` 不在 `whenActivated` 同一文件，且上游不用 `removeChangeListeners`
- 位置：L195
- 原文：> 同一个文件里的 `getVisibilityWatcher` 就在触发后调用了 `removeChangeListeners`。
- 问题：上游 `getVisibilityWatcher` 在 `src/lib/getVisibilityWatcher.ts`，不在 `whenActivated.ts`；当前上游里被移除的是 `removeEventListener('prerenderingchange', onVisibilityUpdate, true)`，`removeChangeListeners` 是旧版 `onHidden` 内部的局部变量名。对照结论（一个移除、一个不移除）成立，但「同一个文件」与函数名都不准。
- 证据/复现：拉取 `src/lib/getVisibilityWatcher.ts` 原文（WebFetch raw.githubusercontent）：
  ```
  removeEventListener('prerenderingchange', onVisibilityUpdate, true);
  // We no longer need the `prerenderingchange` event listener now we've set an initial init time
  ```
- 建议：改成「同目录的 `lib/getVisibilityWatcher.ts` 在 `prerenderingchange` 触发后调 `removeEventListener` 移除自己」。

#### [严谨性] 预渲染例子与「减法得到相对激活时刻的首字节耗时」口径不自洽
- 位置：L169-L173
- 原文：> 一个页面如果在后台预渲染了 20 秒才被用户点开，`responseStart` 记录的仍然是预渲染开始时收到首字节的时刻……减去 `activationStart` 之后，`responseStart - activationStart` 才是「相对用户看到页面那一刻」的首字节耗时。
- 问题：按作者给的数（responseStart≈80ms、activationStart≈20000ms），差值 ≈ -19920，被 `Math.max(...,0)` 钳成 0；L173 自己也承认这种场景「差值会是负数……语义上应该算 0」。既如此，L171 说减法得到「相对激活时刻的首字节耗时」就是错的——减法在这里只会得到 0，不会得到 20080 或 80。正确表述是「预渲染页的 TTFB 无定义，按上游口径钳为 0」。
- 证据/复现：`node -e "console.log(Math.max(80-20000,0))"` → `0`；文中 L173 原文「如果激活发生在首字节到达之后，这个差值会是负数，需要钳到 0」
- 建议：把 L171 改成「预渲染页在激活前就收到了首字节，差值必为负，按上游口径钳为 0；这个 0 表示『首字节早于激活』，不是真实等待时间」，并把 20 秒的例子用于说明「不修正会报 80ms 的假快」。

### 4. 深入前端-监控平台-XHR与fetch拦截的原型改写与时序.md

#### [硬错] 课堂素材残留 6 处，且被当成技术判据
- 位置：L39、L135、L198、L204、L289、L333
- 原文：> 素材里对这个判断说得很直接：像 `fetch`、`click`、`xhr` 这些东西改不了，就要想到原型……（L39）；素材里的接入示例是在入口文件里 `init` 之后再渲染应用，这个顺序是对的（L204）
- 问题：「素材里」是课程录音/讲稿的指代，博客读者无从对照；更严重的是 L39、L198、L289 把它当论据（「素材里对 XHR 的描述是……这句是对的，但只说了一半」），离开素材这句评价无对象。
- 证据/复现：`grep -n "素材" 该文件` → 39、135、198、204、289、333
- 建议：把「素材里」改成「常见的做法是」「Sentry 一类 SDK 的接入顺序是」，L39 直接写「`fetch`、`click`、`xhr` 这些改不了的只有原型这条路」。

#### [硬错] 「直接对 `Request` 调 `clone()` 会消耗原始流」是错的，且后文给的「正确写法」就是 clone
- 位置：L120-L127
- 原文：> 还有一个更隐蔽的点：如果直接对 `Request` 实例调用 `input.clone()` 去读 body，会消耗掉原始流。正确做法是先把 `Request` 克隆一份再读：
- 问题：`Request.clone()` 恰恰是「不消耗原始流」的手段——克隆后两份 body 都能读；会抛错的是对同一个 `Request` 读两次。下一段「正确做法」给出的代码就是 `input instanceof Request ? input.clone() : null`，与前面被否定的写法是同一个调用，逻辑自相矛盾。
- 证据/复现（Node 22.23.4，undici）：
  ```
  $ node clone.mjs
  clone body: hello
  orig after clone: hello          # 原 Request 仍可读
  2nd read on same req: TypeError Body is unusable: Body has already been read
  ```
- 建议：改成「不要对同一个 `Request` 读两次；读之前先 `clone()` 一份，克隆不会消耗原件」，删掉「会消耗掉原始流」这句。

#### [硬错] 与 Resource Timing 的差异表方向写反了
- 位置：L321-L323（表头 L319）
- 原文：> | 起点不同 | 包装函数进入晚于真实发起 | 改写值略小 |　/　| 排队时间 | 浏览器连接池排队不计入改写 | Resource Timing 更大 |
- 问题：包装函数在调原始 `fetch` 之前就取了 `performance.now()`，其区间是 `[t0, 响应回来]`，天然包含条目区间 `[startTime, responseEnd]`，所以改写值应当**略大**，不是略小；连接池排队发生在包装函数等待期间，同样计入改写值，「不计入改写」也不成立。表里三行的因果都用反了。
- 证据/复现：headless Chrome 实测（本地 http，接口 delay 120ms）：
  ```
  data-out: {"wrapper":56.4,"rtDuration":53.4,"rtStart_minus_t0":3,"rtResponseEnd":99.3,"initiatorType":"fetch"}
  # 改写值 56.4 > 条目 53.4；条目 startTime 比包装起点晚 3ms → 包装起点更早
  ```
- 建议：把「改写值略小」改成「改写值略大（多出 JS 调用开销）」，排队行改成「排队计入改写值，但条目里能看到 `requestStart - startTime` 拆出排队，改写层拆不出」，并把「重定向」那行限定为「条目把重定向并入 `duration`，改写值也含重定向，差异只在 `redirectStart` 是否可读」。

#### [硬错] XHR 改写把 `loadend` 监听挂在实例上，复用同一实例会重复上报
- 位置：L170-L185（关键句 L174）
- 原文：> this.addEventListener('loadend', () => {（L174，回调体 L175-L182 里 `report({ … duration: performance.now() - meta.startedAt })`）
- 问题：每次 `send` 都新增一个 `loadend` 监听且从不移除。`xhr.open()` 二次调用后重新 `send` 时，上一次的监听器仍会执行，于是第一次请求被重复上报一次，且用的是旧 `method/url` 与旧 `startedAt`。复用同一个 XHR 实例做轮询、或把 XHR 包装成可重发的客户端的场景都会踩到。
- 证据/复现：用最小 XHR mock 复现（/tmp/b41/xhrmock.mjs，同一实例 `open(POST,/a?x=1)+send` 后再 `open(GET,/b)+send`）：
  ```
  report POST /a?x=1 200
  report POST /a?x=1 200     # 第二次 send 触发了第一次的监听器（旧 meta）
  report GET /b 200
  ```
- 建议：改成 `this.addEventListener('loadend', onLoadEnd, { once: true })`，或在 `open` 里先移除上次的监听；正文应补一句「同一实例复用时必须 `{ once: true }`」。

#### [严谨性] 「某些库依赖 `send` 的返回值」无依据
- 位置：L196
- 原文：> 第四，必须 `return originalSend.call(this, body)`。少了 `return` 不影响发送，但会改变返回值语义，某些库依赖 `send` 的返回值。
- 问题：`XMLHttpRequest.prototype.send()` 规范上返回 `undefined`，没有任何可依赖的返回值语义；这里把「规范写法」的理由说成了一条不存在的事实。
- 证据/复现：Chrome 实测 `String(new XMLHttpRequest().send())` → `"undefined"`（headless 页面 data-out 采集）
- 建议：理由改成「保持包装函数与原函数签名一致（返回 `undefined`），便于 `uninstall` 与单元测试对齐」，删掉「某些库依赖」。

#### [严谨性] 「三种方式」下面列了四行表格
- 位置：L335（表体 L337-L342）
- 原文：> 三种方式各有适用面：　（表内：原始 fetch / 原始 XHR / 图片 src / sendBeacon）
- 问题：正文说三种，表里四行；表里第四种 `sendBeacon` 是本节实际推荐的首选，读者数一遍会以为多写了一行。
- 证据/复现：`sed -n '337,342p' 文件 | grep -c '^| '` → `5`（1 行表头 + 4 行数据，正文说三种）
- 建议：正文改成「四种方式」或「三种经典方式，再加一个专为卸载设计的 `sendBeacon`」。

### 5. 深入前端-监控平台-devcontainer的compose分层与冷启动取证.md

#### [硬错] 「两条脚本」下面给了三条
- 位置：L26-L34
- 原文：> 仓库根 `package.json` 里有两条脚本：　（代码块内：docker:start、docker:stop、docker:deploy）
- 问题：代码块 JSON 里是 3 个键值，正文说 2 条。后文 L140 还专门讨论 `docker:deploy` 这条路，说明第三条确实存在。
- 证据/复现：`sed -n '28,34p' 文件 | grep -c '":'` → `3`
- 建议：改「三条脚本」，或明确「两条常用脚本 + 一条部署脚本」。

#### [硬错] 「三个字段直接引用 compose 的服务名」，实际只有两个
- 位置：L87-L99
- 原文：> devcontainer.json 里有三个字段直接引用 compose 的服务名：　（代码块内：`dockerComposeFile`、`service`、`runServices`、`workspaceFolder`、`postCreateCommand`）
- 问题：引用「服务名」的只有 `service`（1 个名字）与 `runServices`（4 个名字）两个字段；`dockerComposeFile` 引的是文件名，`workspaceFolder`/`postCreateCommand` 与服务名无关。L99 自己的结论也只比对了这两个字段。
- 证据/复现：`sed -n '89,96p' 文件` → 5 个键，其中含服务名的 2 个（service、runServices）
- 建议：改「两个字段直接引用服务名（`service`、`runServices`），`dockerComposeFile` 引用的是 compose 文件」。

#### [硬错] 取证表写「deploy 五条端口」，文中 deploy 只有四条
- 位置：L173（对照 L127）
- 原文：> | 端口映射分层 | 正则抽 `- 宿主:容器` | base 六条全同号，deploy 五条含 443 的 UDP 重复 |
- 问题：L127 的 `ports: [80:80, 443:443, 443:443/udp, 5173:5173]` 是 4 条，不是 5 条；且 `443:443` 与 `443:443/udp` 是同一宿主端口的 TCP 与 UDP 两条不同协议映射，Compose 允许并存，不叫「重复」。另外该表的测法写「正则抽 `- 宿主:容器`」，而文中两份 YAML 都是行内数组 `ports: [...]`，正则抽不到 `- 宿主:容器` 形态。
- 证据/复现：`sed -n '127p' 文件` → `ports: [80:80, 443:443, 443:443/udp, 5173:5173]`（4 项）
- 建议：改「deploy 四条，其中 443 同时声明 TCP 与 UDP」，测法改成「解析 `ports` 数组的字符串项」。

#### [硬错] 「显存占用 526 MiB / 8192 MiB」用词与含义错
- 位置：L79（另见 L318）
- 原文：> 本次执行时六个端口均无监听，显存占用 526 MiB / 8192 MiB，没有资源冲突。
- 问题：显存指 GPU 显存（VRAM），与「端口是否空闲」并列的资源项是主机内存；`8192 MiB` 是 8 GiB 内存档位，不是显存档位。读者会以为做了 GPU 资源检查。
- 证据/复现：本机 `sysctl -n hw.memsize` → `32 GiB`，同类「已用 / 总量」写法对应的是主机内存配额，不是显存；`8192 MiB` 恰是 8 GiB 内存档位
- 建议：改成「内存占用 526 MiB / 8192 MiB（容器 8 GiB 限额）」；若确实指 GPU，需给出 `nvidia-smi` 一类证据。

#### [硬错] 「M-10」是跨篇内部编号残留（3 处）
- 位置：L192、L322、L340
- 原文：> | `POPULATE` | ClickHouse DDL | 建视图时回填历史数据 | 与 M-10 的 TO 形态形成对照 |（L192）；同一份机制在 M-10 里对照过 TO 形态（L322）；M-10 已经用八组场景把这条差异量化过（L340）
- 问题：`M-10` 是系列稿的内部编号，读者看不到对应篇目；L340 的「八组场景」更是无法核对的跨篇数据。
- 证据/复现：`grep -n "M-10" 该文件` → 192、322、340
- 建议：三处改成具体指向（「与 `TO` 形态的物化视图对比：`POPULATE` 建完即可查，`TO` 只接后续插入」），删掉编号与「八组场景」。

#### [硬错] Demo 的缩进规则与文中 YAML 不符，实跑是 `false/false` 而不是 `false/true`
- 位置：L198-L219（关键句 L207、L219）
- 原文：> const m = inServices && line.match(/^    ([\w-]+):\s*$/);（L207）在容器里跑出来是 `false` 与 `true`。（L219）
- 问题：正则要求服务名恰好 4 空格缩进，而本文 L58-L77 给出的 compose 片段是 2 空格缩进（Compose 惯例也是 2 空格）。按文中片段跑，`servicesOf` 返回空数组，`runServices.every(...)` 在空集合上对非空数组恒为 `false`，第二行输出与文中相反。
- 证据/复现：用文中 L58-L77 的 YAML + L89-L96 的 devcontainer.json 直接跑该 Demo（/tmp/b41/demo4.js）：
  ```
  base services parsed: []
  service reachable: false
  runServices reachable: false      # 文中声称 true
  ```
- 建议：正则改成 `^\s+([\w-]+):\s*$` 并用 `yaml` 解析器；正文结论补一句「若仓库实际是 4 空格缩进才成立」，否则读者照抄必得 `false/false`。

#### [硬错] include 失效的机制解释与官方文档、实测相反
- 位置：L136-L138（结论句 L138）
- 原文：> 换一句话说，include 把服务定义搬进来了，但依赖解析没有把名字一起带进来。
- 问题：官方文档明确写 include 之后「all resource definitions are copied into the current Compose application model」，示例注释就是 `depends_on: [serviceB] #use serviceB directly as if it was declared in this Compose file`；本机 compose v2.38.2 用同样的 base+deploy 两文件跑 `config --services` 直接通过。作者把一次「旧版本解析失败」上升成了 include 的通用语义，机制描述站不住。
- 证据/复现：
  ```
  $ docker compose -f deploy.yml config --services   # compose v2.38.2-desktop.1
  acme-monitor-clickhouse / acme-monitor-kafka / acme-monitor-postgresql / acme-monitor-redis / acme-monitor-server
  exit=0
  docs: include - "all resource definitions are copied into the current Compose application model"
  ```
- 建议：把结论改成「这是特定 Compose 版本的解析缺陷（若可复现），不是 include 的语义」；并把「依赖名不随 include 进入作用域」整句删掉，改为「升级到支持 include 的版本，或退回多文件叠加」。

#### [硬错] include 的参考链接指向 Compose Watch 页面（名实不符）
- 位置：L344
- 原文：> - Compose 规范中 include 的语义与作用域说明：https://docs.docker.com/compose/file-watch/
- 问题：该 URL 是 `Use Compose Watch`（`develop.watch` 文件同步），整页与 include 无关；include 的规范在 `/reference/compose-file/include/`。
- 证据/复现：`curl -sSL https://docs.docker.com/compose/file-watch/` 返回 `<title>Use Compose Watch</title>`（`develop.watch` 文件同步，与 include 无关）；`curl -sSL https://docs.docker.com/reference/compose-file/include/` → `200`，`<title>Use include to modularize Compose files</title>`
- 建议：换成 https://docs.docker.com/reference/compose-file/include/ 。

#### [严谨性] `bitnami/kafka:latest` 搭配已变更的 `KAFKA_CFG_CONTROLLER_QUORUM_VOTERS`
- 位置：L61、L66（结论句 L356「环境变量齐全」）
- 原文：> image: bitnami/kafka:latest　/　- KAFKA_CFG_CONTROLLER_QUORUM_VOTERS=1@192.168.3.58:9093
- 问题：Bitnami Kafka 4.1.1 起把 `controller.quorum.voters` 改为 `controller.quorum.bootstrap.servers`，并要求 `KAFKA_INITIAL_CONTROLLERS`；配 `:latest` 时这条固化值在 4.x 上不再生效。同一页面还注明该镜像现仅对 Bitnami Secure Images 客户开放（旧 Debian 镜像迁到 `bitnamilegacy`），「四个镜像都要可拉取」（L318）的前提也随之变化。
- 证据/复现：Bitnami 容器页 Notable Changes / Security 章节原文：「4.1.1 起 `controller.quorum.voters` 改为 `controller.quorum.bootstrap.servers`」「The Bitnami Apache Kafka Docker image is only available to Bitnami Secure Images customers」
- 建议：把镜像钉到具体 tag（如 `bitnami/kafka:3.7`），或改写为 4.x 的 `KAFKA_CFG_CONTROLLER_QUORUM_BOOTSTRAP_SERVERS` + `KAFKA_INITIAL_CONTROLLERS`，并在正文标注「`:latest` 与固化值会随版本漂移」。

#### [严谨性] 「另有专篇」属跨篇指引，独立阅读时无落点
- 位置：L3
- 原文：> 容器网络与服务编排的一般原理不在本文范围，另有专篇。
- 问题：篇名不给，读者无法跳转；这类「另有一篇」在本批其它篇里已被清理，此处残留。
- 证据/复现：`grep -n "专篇" 该文件` → `3:…另有专篇。`
- 建议：删掉该句，或写明具体篇名（如「见《DockerCompose 的服务编排与容器网络》」）。

#### [存疑] 「v2.19.1 接受 include 字段并报 undefined service」无法在本机复现
- 位置：L130-L138
- 原文：> `include` 是 Compose 2.20 之后才正式稳定的能力，v2.19.1 虽然接受这个字段，但对被 include 服务名的命名空间处理并不完整
- 问题：若 include 在 2.20 才稳定，2.19.1 更可能直接报「unknown field include」的 schema 错误，而不是文中的 `depends on undefined service`；这决定了「第一道门槛」的真实成因是「版本太旧」还是「include 解析缺陷」，两种说法的修法不同。
- 缺什么证据才能定性：需要一个 compose v2.19.1 二进制（本机为 v2.38.2-desktop.1，`docker compose version` 无法降级，旧版二进制下载被网络策略拦截），在其上跑 `docker compose -f docker-compose.deploy.yml config --services`，看报错原文到底是 `undefined service` 还是 schema/unknown-field 错误；同时核对 Compose release notes 里 include 的引入版本。
- 建议：先按「版本不支持 include」保守描述，等旧版本实测后再写死报错文本。

## 全批共性
- 数得出来的数字被写错集中在两篇：SDK 初始化篇（参数个数）与 devcontainer 篇（脚本条数、字段个数、端口条数），属于成稿前没做交叉点数；devcontainer 篇另有「显存/内存」术语错。
- SDK 初始化篇与 XHR 篇各 6 处「素材里／口播里」是同一套讲稿留下的痕迹，建议统一替换为可核对的出处。
- 5 篇的 mermaid（7 个图块）用 mermaid 12.4.1 + jsdom 全部解析通过；代码围栏全部闭合；表格渲染仅 TTFB 篇 L272 的末格被 `|` 切断，其余列数一致。
- 5 篇参考文档去重后 44 条 URL，除 4 条 developer.chrome.com / github.com（本机直连超时，改由 WebFetch 只确认了 bitnami 一条）外全部实测：404 四条，全是 MDN zh-CN 缺页（`PerformanceResourceTiming/responseStart`、`Document/prerendering`、`Request/keepalive`、`PromiseRejectionEvent/reason`），同名 en-US 页面均 200；另有一条名实不符（include → file-watch）。
