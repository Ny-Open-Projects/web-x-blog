# Batch 44 第一遍检查报告
> 审核范围：12-监控平台(4 篇) + 13-飞书文档(1 篇)，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-监控平台-监控技术栈的三级进阶路线.md | 1 | 1 | 1 | 小修 |
| 深入前端-监控平台-观察者的buffered补采与LCP终结.md | 1 | 1 | 0 | 需修 |
| 深入前端-监控平台-认证链路与角色元数据的取值缺陷.md | 2 | 1 | 0 | 需修 |
| 深入前端-监控平台-首次输入的抢占式采集与监听器撤防.md | 1 | 1 | 0 | 需修 |
| 深入前端-飞书文档-Markdown导入的AST到块映射.md | 1 | 1 | 1 | 小修 |

合计：硬错 6 / 存疑 5 / 严谨性 2。

## 逐篇明细

### 1. 深入前端-监控平台-监控技术栈的三级进阶路线.md

#### [硬错] Demo 简单示例引用 11 个未定义变量，直接运行抛 ReferenceError
- 位置：L162-L175
- 原文：> `assert: () => observedBuffered === 1 && values.join() === '120,340'`，随后 `for (const cp of checkpoints) { console.log(cp.level, cp.name, cp.assert() ? 'PASS' : 'FAIL') }`
- 问题：`observedBuffered`、`values`、`log`、`lastValue`、`accepted`、`received`、`acceptedAt`、`viewRowsAfterCreate`、`viewRowsAfterInsert`、`sampledMax`、`originalMax` 全部没有定义，也没有构造这些桩的代码。L160 明确说这是「按级验收的清单写法，便于自测」，但复制即崩，达不到自测目的。
- 证据/复现：`cd /tmp/b44 && node demo/a1.mjs` → `ReferenceError: observedBuffered is not defined at Object.assert (...a1.mjs:2:64)`
- 建议：补一段最小的桩定义（把各篇实验输出写成字面量常量），或改成注释形式的伪代码并声明「不可直接运行」。

#### [存疑] 「十五篇」与文中实际篇目数、M 编号连续性缺可核对证据
- 位置：L3-L7、L62-L94、L115-L126
- 原文：> 「十五篇监控仓文章走完」「把十五篇的环境按类归拢」「十五篇里没有覆盖三类问题」
- 问题：正文只出现 M-01 至 M-14 共 14 个编号，未见第 15 篇；M-02/M-03 等篇目名与 12 章目录的对应关系也没有清单。缺少原仓库篇目台账，无法判定「十五篇」是笔误还是含一篇未编号文章。
- 证据/复现：`grep -oE 'M-[0-9]{2}' 该文件 | sort -u` → M-01…M-14（14 个），无 M-15；「存量 LCP 篇」等为不带编号的称呼，是否计入 15 无证据。
- 建议：补一张「篇号—文件—环境」对照表，或统一改为「十四篇实验 + 若干存量篇」。需原仓库目录才能定性。

#### [严谨性] 跨篇/章节编号残留 CH12、CH07
- 位置：L25、L183、L221
- 原文：> 「CH12 里既有采集指标也有部署脚本，CH07 里既有工具预算也有看板聚合」「CH12 里横跨三级，CH07 里也有采集与展示」「在 CH12 内部来回跳」
- 问题：博客正文保留训练营章节代号 CH07/CH12，外部读者无从对照；属素材编号残留，非技术错误。
- 证据/复现：`grep -n 'CH0\|CH12' 该文件` → 命中 L25、L183、L221。
- 建议：改为「监控平台章」「工程化章」等语义化表述，或直接删去章节号。

### 2. 深入前端-监控平台-观察者的buffered补采与LCP终结.md

#### [硬错] firstHiddenTime 四类输入表把「预渲染期间」写成保持 -1，与 web-vitals@4 源码不符
- 位置：L161-L166
- 原文：> 「预渲染期间 visibilityState 为 hidden | 保持 -1 直到 prerenderingchange | 避免把预渲染态误判成后台加载」
- 问题：源码里 -1 只是模块加载时的哨兵值；`getVisibilityWatcher()` 首次调用即执行 `firstHiddenTime = initHiddenTime()`，而 `initHiddenTime()` 对 `visibilityState==='hidden' && !prerendering` 返回 0，否则返回 Infinity。预渲染期间 `prerendering` 为真，因此取值应为 Infinity，不是 -1。文章把它与「加载时文档已隐藏 = 0」并列成第四种取值，属于对源码的误读；若按 -1 判定，任何 `startTime < -1` 都不成立，LCP 会被全部过滤。
- 证据/复现：`cd /tmp/b44/node_modules/web-vitals/dist/modules && grep -n 'firstHiddenTime = -1\|initHiddenTime()\|document.prerendering' lib/getVisibilityWatcher.js` → `17:let firstHiddenTime = -1;`、`24:return document.visibilityState === 'hidden' && !document.prerendering`、`26:: Infinity;`、`62:firstHiddenTime = initHiddenTime();`
- 建议：把该行改为「预渲染期间 → 初始为 Infinity（视为未隐藏），prerenderingchange 时若仍为 hidden 才置 0」，并同步修改 L170 的表述。

#### [存疑] 「buffered 回放条目按数组给出、默认只取最后一条」与容器实验数字自洽，但缺少 web-vitals 对 buffered 兼容边界的说明
- 位置：L69-L86、L205-L213
- 原文：> 「晚注册 buffered 补采 | buffered=1，回放两条，reportAllChanges 下报出 120 与 340」「opts.buffered=false 覆盖 | 记录值 0，回放未触发」
- 问题：核心控制流与 web-vitals@4 `observe.js` 的 `Object.assign({type, buffered:true}, opts||{})` 一致（已核对），无硬错。但文章称「observe 的能力探测与降级边界另有专篇」（L3），本篇未给出 `supportedEntryTypes` 判定、`{type:'largest-contentful-paint', buffered:true}` 在不支持 type 选项的老浏览器里会被忽略的边界，读者可能误以为 buffered 始终生效。缺浏览器兼容矩阵证据，不能定性为错。
- 证据/复现：`grep -n 'supportedEntryTypes\|buffered' /tmp/b44/node_modules/web-vitals/dist/modules/lib/observe.js` → 命中 `PerformanceObserver.supportedEntryTypes.includes(type)` 与 `buffered: true`；多篇归档只给容器桩结果，无浏览器实测。
- 建议：在 L28 补一句「仅当 supportedEntryTypes 支持该 type 时才注册；buffered 只补当前 navigation 的时间线，不跨页」。需浏览器兼容实测才能进一步定性。

### 3. 深入前端-监控平台-认证链路与角色元数据的取值缺陷.md

#### [硬错] 「把参数类型收窄成 AdminEntity['role'] 拼错会在编译期暴露」不成立
- 位置：L309-L311（并与 L350 自相矛盾）
- 原文：> 「`@Roles('admni')` 不会有任何提示。把参数类型收窄成 `AdminEntity['role']` 之后，拼错会在编译期暴露。」
- 问题：同一篇 L350 明写 `AdminEntity.role` 的类型是 `string | null`。把参数收窄成 `string | null` 后，任意字符串（含 `'admni'`）仍然合法，编译期不会报错。要达到文中效果必须用字面量联合类型（如 `'admin' | 'owner' | ...`）。这是同篇内的自我冲突。
- 证据/复现：`cd /tmp/b44 && cat typo.ts` → `type AdminRole = string | null; declare function Roles(...roles: AdminRole[]): void; Roles('admni');`；`./node_modules/.bin/tsc --noEmit --strict typo.ts` → 无输出，`tsc exit=0`。
- 建议：改为「收窄成字面量联合类型（例如 `type AdminRole = 'admin' | 'owner'`）」；若项目确为 `string | null`，则说明需在 entity 层补联合约束。

#### [硬错] 「全局守卫的执行顺序在控制器级守卫之后」与 Nest 源码相反
- 位置：L445-L447
- 原文：> 「用 `APP_GUARD` 全局注册 `RolesGuard`。答：全局守卫的执行顺序在控制器级守卫之后，认证守卫可能还没跑……」
- 问题：Nest 构造守卫链的顺序是 global → class → method，全局守卫先于控制器级守卫执行。文章的结论方向反了；按文章说法会把认证排到授权之后，恰好把正确的默认顺序说成风险。
- 证据/复现：`sed -n '6,15p' /tmp/b44/node_modules/@nestjs/core/helpers/context-creator.js` → `return [...createConcreteContext(globalMetadata||[]), ...createConcreteContext(classMetadata), ...createConcreteContext(methodMetadata)];`；`guards-consumer.js` 按数组顺序 `for...of` 依次 `await canActivate`。
- 建议：改为「全局守卫先执行；若认证守卫注册为 request-scoped APP_GUARD 或用 `app.useGlobalGuards()`，会排在 singleton APP_GUARD 之后，需要显式保证认证在前」。可引用 Nest 授权文档原文。

#### [存疑] 过期时间单位与硬编码密钥未列入审计
- 位置：L121-L140、L335、L542-L561
- 原文：> 「最终 token 里只有 `username`、`iat`、`exp`」「`jwtConstants.secret` 从环境变量读，当前值是 `'secretKey'`」
- 问题：文章断言 token 含 exp，但 `JwtModule.register` 的 `signOptions.expiresIn` 未在摘录中出现，无法核对 exp 是秒还是毫秒、是否真的签发；参考文档列了 RFC 7519 却未展开 `exp` 单位（秒级 NumericDate）。缺 `constants.ts` 与 JwtModule 配置原文，不能定性为错，但属于检查重点要求的遗漏。
- 证据/复现：`grep -n 'expiresIn\|exp\|jwtConstants' 该文件` → 仅 L138、L335、L349 有 exp/secret 的描述，无 signOptions 取值；`grep` 参考文档一节无 RFC 7519 的 NumericDate 说明。
- 建议：补 `constants.ts` 与 `JwtModule.register({...})` 摘录，写明 exp 为秒级时间戳；明确「前端解码 ≠ 验签」——验签只在服务端 Passport/JwtService 完成，解码工具仅用于排错。

### 4. 深入前端-监控平台-首次输入的抢占式采集与监听器撤防.md

#### [硬错] Demo 声称的回调次数与输出无法复现：真实 polyfill 在该桩下回调为 0
- 位置：L214-L258
- 原文：> 「按下后监听数 6 / 取消后监听数 4 回调 0 / 抬起后监听数 0 回调 1 / 条目名称 pointerdown」，L258「第三次重新探测再确认，监听清零，回调一次」
- 问题：demo 把 `performance.now()` 固定为 1000，事件 `timeStamp = 1000 - delay`，算出的 delay 是 30/10；但 web-vitals 的上报有效性判据是 `firstInputDelay < firstInputTimeStamp - startTimeStamp`，其中两个时间戳是真实 `new Date()`，脚本同步执行时差值接近 0。因此 30 < ~0 不成立，条目被判非法，回调根本不会触发。文章自己的 L116-L126 已经写明这条判据，Demo 输出与正文互相矛盾。
- 证据/复现：`cd /tmp/b44 && node demo/run.mjs` → `按下后监听数 6 / 取消后监听数 4 回调 0 / 抬起后监听数 0 回调 0 / 条目名称 undefined`。源码判据见 `node_modules/web-vitals/dist/modules/lib/polyfills/firstInputPolyfill.js` 的 `firstInputDelay < firstInputTimeStamp - startTimeStamp`。
- 建议：让桩同时替换 `Date`（例如冻结 `startTimeStamp`），或把 delay 调到远小于真实经过时间；同时补一段「非法 delay 会撤防但不回调」的输出，与 L116-L126 对齐。

#### [存疑] touchstart 与 PointerEvent 同时注册时的重复触发风险未做区分
- 位置：L24-L36、L64-L95、L290-L298
- 原文：> 「四个类型覆盖了桌面与移动的主要入口：`['mousedown', 'keydown', 'touchstart', 'pointerdown']`」「为什么不用 `touchstart` 加 `touchmove` 判断滚动？……两套判据会打架」
- 问题：源码 `eventTypes` 确实同时含 `touchstart` 与 `pointerdown`（已核对），但 `onInput` 只对 `type === 'pointerdown'` 走二次握手，其余类型（含 `touchstart`）直接 `recordFirstInputDelay`。在同时派发 pointer 与 touch 的浏览器上，touchstart 会绕过 pointercancel 的滚动过滤并立即撤防。文章在追问里提到「两套判据会打架」，却没有给出实测或结论。缺真机/浏览器事件序列证据，不能定性为错。
- 证据/复现：`node_modules/web-vitals/dist/modules/lib/polyfills/firstInputPolyfill.js` 的 `eventTypes = ['mousedown','keydown','touchstart','pointerdown']`，`onInput` 中 `if (event.type == 'pointerdown') onPointerDown(...) else recordFirstInputDelay(...)`；`cd /tmp/b44 && node demo/touch.mjs` → touchstart 之后 `active= pointercancel,pointerup`（主监听已被撤防）。
- 建议：补一组「pointerdown→touchstart→pointercancel」的事件序列实测，说明是否会出现首次输入被误记；若无法实测，明确写「依赖浏览器是否同时派发两类事件，本文未验证」。

### 5. 深入前端-飞书文档-Markdown导入的AST到块映射.md

#### [硬错] 「state.patch 与 state.applyData 内外两层各调一次」与源码及自身代码矛盾
- 位置：L118-L142（重点 L142）、L628-L634（重点 L632）
- 原文：> 「注意 `state.patch(node, result)` 与 `state.applyData(node, result)` 两次调用，而且是在内外两层各调一次。这两个方法来自 `mdast-util-to-hast` 的 `State` 对象……两次调用意味着 `<pre>` 和 `<code>` 都能被源节点的 `data` 影响」，L632「并且对内外两层节点各调一次 `state.patch` 与 `state.applyData`」
- 问题：源码与文章自己贴出的 handler 都是 `patch(code)`、`applyData(code)`、`patch(pre)`——`patch` 两次、`applyData` 只有一次（只作用于 `code`）。`<pre>` 只被 patch，不受 `applyData` 的 `hName/hProperties` 覆盖影响。文章把「两次」平均分配给两个方法，是对代码行为的错误描述。
- 证据/复现：`grep -n 'patch\|applyData' /tmp/b44/node_modules/mdast-util-to-hast/lib/handlers/code.js` → `42: state.patch(node, result)`、`43: result = state.applyData(node, result)`、`46: result = {...tagName:'pre'...}`、`47: state.patch(node, result)`；对文章 L122-L131 做同样 grep，命中 `patch` 两次、`applyData` 一次。
- 建议：改为「`state.patch` 在内外两层各调一次，`state.applyData` 只对内层 `code` 调用一次；`hProperties` 覆盖因此只作用于 `code`」。

#### [存疑] 「三层嵌套分两轮提升」与实测不符，且缺少飞书块类型映射的证据
- 位置：L264-L268、L683-L689
- 原文：> 「嵌套三层的列表会被选到两次（第二层的 `ul` 和第三层的 `ul`），`forEach` 按文档顺序处理，外层先提升，内层还是「`li > ul`」形态，下一轮再提升」「所以三层嵌套会分两轮提升，外层先提、内层下一轮再提」
- 问题：`querySelectorAll` 是静态 NodeList，三层嵌套时一次选中 2 个 `li > ul`；实测在同一个 `forEach` 里按序处理即可完成两级提升，不需要「下一轮」再调用。文章把「静态集合的两个条目」误述成「两轮」。另外本篇位于 13-飞书文档，但全文只有 `paragraph/heading/codeBlock/bulletListItem` 四类自定义块，没有 paragraph/heading/code/list/quote/table/image 与飞书 Open API 文档块类型的映射、代码块语言枚举、表格转换限制、图片上传流程和 `elements` 富文本结构；缺项目源码与飞书官方文档对照，无法判定是有意收窄范围还是遗漏。
- 证据/复现：`cd /tmp/b44 && node demo/a5c.mjs` → `静态集合命中 li>ul 个数: 2`，一次遍历后 `<ul><li>一级A</li><li>一级B</li><ul><li>二级A</li><li>二级B</li><ul><li>三级A</li><li>三级B</li></ul></ul></ul>`；全文 `grep` 无 `elements`、无块类型映射表（仅 L747 的 DevTools `Elements` 链接命中）。
- 建议：把「两轮」改为「同一个静态 NodeList 里命中两次，按文档序一次遍历处理」；若要覆盖飞书 Open API，补块类型对照表与语言枚举、表格/图片限制，否则在标题或导语明确「仅讲 BlockNote 内部为飞书文档编辑器提供的 Markdown→块管线」。

#### [严谨性] 空 `<li>` 判定示例的节点数与实测差 1
- 位置：L289-L293、L714-L717
- 原文：> 「`<li>\n  <ul>...</ul>\n</li>` 提升后 `li` 里还剩两个换行文本节点，`childNodes.length` 是 2，不会被删」
- 问题：按给出的代码实测，列表之后的空白节点进入 `siblingsAfter` 被摘走，只剩列表前的一个换行文本节点，`length` 为 1。结论「不会被删」成立，但「两个 / 是 2」的具体数字不准；这属于示例细节，不影响空块残留结论。
- 证据/复现：`cd /tmp/b44 && node demo/a5b.mjs` → `提升后 li.childNodes.length = 1`、`节点值 = ["\n  "]`。
- 建议：改为「还剩一个列表前的换行文本节点，`childNodes.length` 为 1，因此不会被删」。
