# Batch 37 第一遍检查报告
> 审核范围：11-多端开发，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-多端开发-Electron与Tauri的进程模型及IPC通信架构.md | 4 | 0 | 7 | 需修 |
| 深入前端-多端开发-RN导航与原生模块通信.md | 3 | 0 | 2 | 需修 |
| 深入前端-多端开发-RN样式体系与跨端适配.md | 0 | 1 | 4 | 小修 |
| 深入前端-多端开发-RN桥接机制与新架构.md | 2 | 0 | 3 | 需修 |
| 深入前端-多端开发-Taro的编译时多端与运行时适配.md | 3 | 1 | 3 | 需修 |

## 逐篇明细

### 1. 深入前端-多端开发-Electron与Tauri的进程模型及IPC通信架构.md

#### [硬错] mermaid 流程图中使用 sequenceDiagram 的 `Note over` 语法，图表渲染失败
- 位置：L57-L66
- 原文：> `    Note over E: 安全桥接层`（位于 `flowchart TD` 块内）
- 问题：`flowchart` 语法不支持 `Note over X:`，整块图表会报 Parse error，正文中「安全桥接层」这一层信息无法展示。
- 证据/复现：`/tmp` 下 `npm i mermaid@11 jsdom` 后解析该块，输出 `Parse error on line 8 ... Expecting 'SEMI','NEWLINE','EOF'... got 'NODE_STRING'`；同块删掉该行后 `parse` 通过。mermaid 官方 flowchart 语法页无 note 元素。
- 建议：删除该行，或改为在图上新增节点 `F[preload 安全桥接层]` 并连边；若坚持用注释，改用 `sequenceDiagram`。

#### [硬错] 称同一 channel 重复 `ipcMain.handle` 会「覆盖且不报错」，实际会抛异常
- 位置：L357、L371
- 原文：> ④ **取舍**：`invoke`/`handle` 一个 channel 只能注册一个 handler，重复注册会覆盖；
> - 同一个 channel 注册两次 `handle` 会怎样？答：后注册的覆盖先注册的，且不报错，表现为前一个功能悄悄失效，这是排查 IPC 问题时常踩的坑。
- 问题：Electron 在重复注册时直接抛错，不会静默覆盖；「前一个功能悄悄失效」的现象不会发生，真正表现是启动即崩溃或该段注册代码抛错。该结论被写入面试答案与【追问】，属可证伪的事实错误。
- 证据/复现：Electron 源码 `lib/browser/ipc-main-impl.ts`：`if (this._invokeHandlers.has(method)) { throw new Error(\`Attempted to register a second handler for '${method}'\`); }`（经 GitHub contents API 取 main 分支原文）。
- 建议：改为「重复注册会抛出 `Attempted to register a second handler` 错误，可用 `ipcMain.removeHandler` 先解绑」；L371 的追问答案同步改写。

#### [硬错] Demo 把 Promise 直接赋给 `textContent`，界面显示 `[object Promise]`
- 位置：L262-L273（关键在 L269-L270）
- 原文：> ```js
> document.getElementById('platform').textContent =
>   window.electronAPI.getPlatform()
> ```
- 问题：`getPlatform()` 经 `contextBridge` 返回的是 `ipcRenderer.invoke` 的 Promise，未经 `await` 就赋给 `textContent`，渲染结果为字符串 `[object Promise]`；该 Demo 与文末「代码是否可运行：是」的结论不符。
- 证据/复现：`node -e "const o={};o.textContent=Promise.resolve('darwin');console.log(String(o.textContent))"` → `[object Promise]`。
- 建议：`<script>` 改为 `window.electronAPI.getPlatform().then(p => { document.getElementById('platform').textContent = p })`，或整体包进 `async` IIFE。

#### [硬错] `for (const { ForgeConfig } = require('@electron-forge/shared-types'))` 无此运行时导出
- 位置：L122-L136
- 原文：> `const { ForgeConfig } = require('@electron-forge/shared-types')`
- 问题：该包为 ESM-only（`"type": "module"`），`dist/index.js` 只有 `export {}`，不存在任何运行时导出；`ForgeConfig` 在 8.x 类型声明里也不存在（只有 `ForgeConfigPublisher`/`ForgeConfigMaker`/`ResolvedForgeConfig`）。forge 配置的正确写法是直接 `module.exports = { packagerConfig, makers, publishers }`，`ForgeConfig` 只能作类型标注。照抄会 `Cannot find module` / `ERR_REQUIRE_ESM`，`ForgeConfig` 恒为 `undefined`。
- 证据/复现：`https://unpkg.com/@electron-forge/shared-types@8.0.1/dist/index.js` 内容为 `export {};`；package.json `"type": "module"`、无 `main`；`dist/index.d.ts` 无 `ForgeConfig` 定义。
- 建议：删掉 `require` 行，保留纯对象配置；若要类型提示，写成 TS 的 `import type { ForgeConfig } from '@electron-forge/shared-types'`（并在该包实际版本中改用存在的类型名）。

#### [严谨性] 课堂用语「课时」残留 7 处
- 位置：L3、L39、L70、L120、L142、L437、L438
- 原文：> 基于桌面端开发课时：…；课时的 `BrowserWindow` 代码：；课时的示例：；课时提到 `ForgeConfig`…；Tauri 2.x 的核心优势（课时 PPT）；与课时演示一致；课时还涉及小程序、uni-app、React Native…
- 问题：正文以课堂/课时为叙述参照，暴露讲稿来源，不符合独立文章口径。
- 证据/复现：`grep -n "课时"` 命中上述 7 行。
- 建议：统一改为「典型实现」「常见写法」「本文示例」「业内实践」等无课堂指向的表述。

#### [严谨性] 文末保留模板评分行
- 位置：L456
- 原文：> 相关度：95%。是否需要继续：否。代码是否可运行：是。
- 问题：模板残留字段，且「代码是否可运行：是」与 Demo 的实际缺陷（Promise 赋给 textContent、缺 package.json）矛盾。
- 证据/复现：5 篇中仅本篇出现该行。
- 建议：整行删除。

#### [严谨性] 结构错乱：孤立【追问】无答案
- 位置：L440
- 原文：> 【追问】Tauri 依赖系统 WebView，这个选择在兼容性上要付出什么代价
- 问题：夹在「验证与边界」与「参考文档」之间，只有问题没有答案，也不属于面试题结构，读起来像被截断的片段。
- 证据/复现：L436-L441 上下文，回答缺失。
- 建议：删掉此行，或补答并并入「题目四」的【追问】里（L428-L431 已有相近问答）。

#### [严谨性] Tauri 示例缺命令注册与 `main`，按文中写法调用必然失败
- 位置：L150-L162
- 原文：> ```rust
> #[tauri::command]
> fn greet(name: &str) -> String {
> ```
- 问题：Tauri 2 需在 `tauri::Builder::default().invoke_handler(tauri::generate_handler![greet])` 注册命令才可被 `invoke` 调用，片段既无 `fn main` 也无注册，读者照抄会得到 `command greet not found`。
- 证据/复现：Tauri 2 官方 command 文档要求 `generate_handler!` 注册；片段本身不可运行。
- 建议：补 3 行 `fn main() { tauri::Builder::default().invoke_handler(tauri::generate_handler![greet]).run(...) }`，或明确标注「省略注册，见 Tauri 文档」。

#### [严谨性] 「asar 保护源码」表述不成立
- 位置：L138
- 原文：> `asar: true` 把应用代码打包成 asar 归档，减少文件数、保护源码。
- 问题：asar 只是把文件拼进单一归档，可用 `npx asar extract` 直接还原，不提供加密或混淆能力；说「保护源码」会让读者误判安全边界。
- 证据/复现：Electron 官方 asar 文档明确其目标是减少 Windows 上 `readFile` 开销与文件名问题，并提示「不能作为安全机制」。
- 建议：改为「减少文件数、加快加载；不提供源码保护，需要保护应走混淆/字节码方案」。

#### [严谨性] 对比表把 Electron 内核语言写成「Node.js」
- 位置：L169
- 原文：> | 内核语言 | Node.js | Rust |
- 问题：Electron 的内核是 Chromium（C++）加 Node.js 运行时；只写 Node.js 会让人以为渲染引擎也是 JS 实现，与 L29「内置 Chromium + Node.js」自相矛盾。
- 证据/复现：同文 L29、L411 均写「Chromium + Node.js」。
- 建议：改为「Chromium(C++) + Node.js」；或该行改成「主进程运行时：Node.js / Rust」。

#### [严谨性] 运行说明缺 `package.json`，`npx electron .` 无法直接跑
- 位置：L224-L226
- 原文：> `npm i -D electron`，按下面文件建，`npx electron .` 运行。
- 问题：`electron .` 依赖 `package.json` 的 `main` 指向 `main.js`，文中未给出；按说明建三个文件后运行会报找不到入口。
- 证据/复现：Electron CLI 以 `package.json` 的 `main` 定位入口。
- 建议：补 `{"name":"demo","main":"main.js"}` 的 `package.json` 片段，并修正 Demo 的 Promise 用法。

### 2. 深入前端-多端开发-RN导航与原生模块通信.md

#### [硬错] 参考链接 404
- 位置：L414
- 原文：> - https://reactnative.dev/docs/native-modules-introduction
- 问题：该地址返回 404，文档已迁移（现为 `/docs/legacy/native-modules-android`、`/docs/legacy/native-modules-ios`，TurboModule 走 `/docs/turbo-native-modules-introduction`）。
- 证据/复现：`curl -o /dev/null -w '%{http_code}'` → 404；`/docs/legacy/native-modules-android`、`/docs/next/native-modules-android`、`/docs/turbo-native-modules-introduction` 均 200。
- 建议：替换为 `https://reactnative.dev/docs/legacy/native-modules-introduction`（先 curl 校验）或直接删掉，保留 turbo 那篇。

#### [硬错] 包结构表把 `native-stack`、`bottom-tabs` 标为「含原生代码」
- 位置：L51-L57（争议行 L54、L55）
- 原文：> | `@react-navigation/native-stack` | 原生堆栈 | `createNativeStackNavigator` | 是 |
> | `@react-navigation/bottom-tabs` | 底部标签 | `createBottomTabNavigator` | 是 |
- 问题：两个包都只发 JS（`lib/commonjs`、`lib/module`），包内没有 ios/android 原生目录；原生能力来自依赖 `react-native-screens` 与 `react-native-safe-area-context`。表格会让读者误以为升级这两个包就要重建原生工程。
- 证据/复现：`https://unpkg.com/@react-navigation/native-stack@7.3.0/?meta`、`.../bottom-tabs@7.3.0/?meta` 文件清单仅 lib 下 JS/类型文件。
- 建议：两行改为「否（依赖 react-native-screens 的原生视图）」；L49 的重建理由改写成「因为依赖的 screens / safe-area-context 含原生代码」。

#### [硬错] 「原生调用一律异步」与后文同步读取示例自相矛盾
- 位置：L180、L391 与 L184-L202、L298
- 原文：> 第一，调用是异步的，页面不能假设下一行就能拿到结果；
> - 调用是异步的：消息经桥投递到原生线程，结果回传要走回调。
> ```ts
> export function readToken(): string {
>   return NativeLocalStorage.getItem('token');
> }
> ```
- 问题：示例声明 `getItem(key): string` 同步返回，并直接 `const token = readToken();` 取值（L298），和「不能假设下一行拿到结果」直接冲突；且同步 TurboModule 需在原生侧显式声明（Android `@ReactMethod(isBlockingSynchronousMethod = true)`、iOS `RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD`），文中一句未提，读者照抄得到的多是 `undefined`。
- 证据/复现：RN 文档 Synchronous Methods 两节（`/docs/legacy/native-modules-android`、`/docs/legacy/native-modules-ios`）给出上述导出方式，并明确「目前不建议使用」。
- 建议：二选一：①示例改为异步（`getItem` 返回 `Promise<string>`，页面 `await`/`useEffect` 后 `setState`）；②保留同步，但补一句「同步方法需原生侧显式标记，代价是阻塞 JS 线程，不推荐」。

#### [严谨性] 转写口吻「稿中」残留 31 处
- 位置：L5、L7、L21、L38、L42、L49、L61、L92、L104、L106、L110、L131、L135、L150、L152、L163、L182、L208、L222、L232、L318、L322、L326、L335、L339、L387、L389、L391、L393、L404、L420
- 原文：> 稿中在讲 React Native 路由时先回到原理：…；稿中现场搭出的结构是…；稿中把依赖拆得很清楚。
- 问题：正文通篇以「稿中」作为叙述主语，属讲稿残留，且开头段（L5）直接以「稿中」起句，缺引入。
- 证据/复现：`grep -c "稿中"` = 31。
- 建议：改写为「典型实现中」「实践中」「常见做法是」，或直接陈述技术事实；L5 加一句背景引入。

#### [严谨性] 跨篇引用「桥接篇」
- 位置：L17
- 原文：> 本篇与桥接篇的边界是：桥接篇讲 Metro、Hermes、JS Bridge 与 Fabric 这条底层链路，本篇讲导航库的结构与原生模块的调用路径。
- 问题：跨篇指代，单独发布时读者找不到「桥接篇」，也暴露了系列拼装痕迹。
- 证据/复现：L17 全句。
- 建议：删除该段；如需收口，写成「本文只讲导航结构与模块调用，不展开打包器与渲染器」。

### 3. 深入前端-多端开发-RN样式体系与跨端适配.md

#### [存疑] `StatusBar` 的 `backgroundColor` 属已下线的属性，示例按现行文档已不成立
- 位置：L199
- 原文：> `<StatusBar barStyle="dark-content" backgroundColor="#ffffff" />`
- 问题：现行 RN 文档的 StatusBar 属性表已无 `backgroundColor`（Android edge-to-edge 改造后该属性失效/移除），照抄在 Android 15 及新版本上背景色不生效；文中未标版本，读者无法判断。
- 证据/复现：`https://reactnative.dev/docs/statusbar` 抓取后 `backgroundColor` 出现 0 次，props 仅有 barStyle / hidden / animated / showHideTransition / translucent 等；需二次复核目标 RN 版本行为。
- 建议：删掉 `backgroundColor`，只保留 `barStyle`；或在正文注明「`backgroundColor` 依赖 RN 版本与 Android edge-to-edge，新版本请用 `react-native-edge-to-edge` 等方案」。

#### [严谨性] 转写残留「稿中」37 处 + 「转写稿」「素材里」
- 位置：L5 起至 L397，含 L17（转写稿、素材里）、L23、L48、L63、L82、L86、L106、L129、L165、L205、L289、L295、L299、L312、L314、L318、L338、L342、L364、L366、L370、L380、L397
- 原文：> 标题中的布局引擎内部实现不在转写稿范围内…；本篇按素材实况写样式体系与平台适配
- 问题：讲稿/素材口吻贯穿全文，「转写稿」「素材里」直接暴露生成来源。
- 证据/复现：`grep -o "稿中" | wc -l` = 37；另有 1 处「转写稿」、1 处「素材里」（均在 L17）。
- 建议：全部改写为技术陈述（「本文不展开 Yoga 的内部算法」），删除「转写稿/素材里」。

#### [严谨性] 「样式不会从父节点自动继承」绝对化
- 位置：L12（表格「没有层叠与继承」）、L316、L329
- 原文：> ③ **没有继承与伪类**：样式不会从父节点自动继承，也不存在 `:hover`、`:focus` 这类状态选择器。
> - 样式会继承吗。答：不会自动继承，文本样式要显式传给对应的文本节点。
- 问题：RN 的 `Text` 嵌套会继承文字相关样式（`fontFamily`、`fontSize`、`color` 等），官方文档示例即依赖这一行为；笼统说「不会自动继承」会让写嵌套文本的读者误判。
- 证据/复现：`https://reactnative.dev/docs/text`：「the nested title and body text will inherit the fontFamily from styles.baseText」。
- 建议：改为「View 层不继承，样式不会层叠；仅 `Text` 嵌套文本会继承文字类样式」。

#### [严谨性] 只写「默认就是 flex 模型」，未点明默认方向为 column
- 位置：L82（配套 L231 表格）
- 原文：> 这个字段不需要配合 `display`，React Native 的布局默认就是 flex 模型，没有 `block` 与 `inline` 的区分。
- 问题：RN 的 `flexDirection` 默认是 `column`（Web 是 `row`），且 `flex: 1` 等价 `flexGrow:1, flexShrink:1, flexBasis:0`。缺这句，从 Web 迁移的读者按 row 理解「主轴占满」会得到相反布局。
- 证据/复现：RN Layout Props / Flexbox 文档：`flexDirection` 默认 `column`；`flex` 正数时 `flexBasis=0`。
- 建议：此处补一句「默认 `flexDirection: 'column'`，与 Web 的 row 不同；`flex: 1` 等于 grow/shrink 1 + basis 0」。

#### [严谨性] JSX 代码块标注为 ```js
- 位置：L25、L193、L242
- 原文：> ```js
> export default function Header() {
>   return (
>     <View style={styles.container}>
- 问题：块内含 JSX，标注 `js` 会触发错误高亮，也通不过 `node --check`（纯 JS 解析器遇 `<View` 报错）。
- 证据/复现：抽取三块后 `node --check` 分别报 `L25 <View style={...}>`、`L193 <>`、`L242 <SafeAreaView ...>` 语法错误。
- 建议：改为 ```jsx（或 tsx）。

### 4. 深入前端-多端开发-RN桥接机制与新架构.md

#### [硬错] 把「浏览器打不开 8081」解释成「浏览器没有 bridge 解析器」，机制错误
- 位置：L46、L102
- 原文：> 原因是产物协议不同，浏览器不认识 bridge 的解析方式，必须由客户端通过 bridge 取包。
> 原因不是端口错，而是客户端取包后要走 bridge 解析，浏览器没有这套解析器。这个现象反过来证明了 bridge 是一层真实的协议，不是抽象概念。
- 问题：Metro 通过 HTTP 直接返回纯 JS 文本（`/index.bundle?platform=ios`），浏览器完全能解析；打不开根路径只是因为 Metro 根路由是开发服务落地页而非页面，bundle 在浏览器里执行失败是因为缺少 `__fbBatchedBridge`/`NativeModules` 等原生注入的全局对象，与所谓「bridge 协议解析器」无关。以此「反证 bridge 是真实协议」属虚构论证。
- 证据/复现：Metro 端点返回 `Content-Type: application/javascript` 的 bundle 文本；可 `npx react-native start` 后 `curl 'http://localhost:8081/index.bundle?platform=ios'` 自证（本会话未起服务，机制层面已可证伪）。
- 建议：改为「根路径是 Metro 的落地页；bundle 虽是纯 JS，但依赖原生注入的全局对象与 Hermes 提供的宿主能力，脱离 App 无法运行」。

#### [硬错] 同步 `getItem` 的 spec 与 iOS/Android 实现互不兼容，照抄取不到值
- 位置：L151-L158（spec）、L184-L187（Java）、L268-L274（ObjC）
- 原文：> `  getItem(key: string): string;`
> `  @ReactMethod`
> `  public String getItem(String key) {`
> `RCT_EXPORT_METHOD(getItem:(NSString *)key resolver:(RCTPromiseResolveBlock)resolve rejecter:...`
- 问题：三处对同一个方法的约定互相冲突——spec 声明同步返回 `string`；Java 侧未加 `isBlockingSynchronousMethod = true` 却声明 `String` 返回值（异步 `@ReactMethod` 必须 `void`）；ObjC 侧又用了 resolver/rejecter 的 Promise 形式。按文中组合，Demo L247 `setToken(NativeLocalStorage.getItem('token'))` 拿到 `undefined`（iOS）或空值（Android）。
- 证据/复现：RN 文档：异步方法签名固定 `void`，同步方法须显式标记 `@ReactMethod(isBlockingSynchronousMethod = true)` / `RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD`，并注明「目前不推荐」。
- 建议：统一为异步 Promise 版本（spec 用 `getItem(key: string): Promise<string>`，Java 加 resolver/rejecter，ObjC 保持现有片段），Demo 改 `await`/`useEffect`；若要演示同步，则补齐两端 blocking 标记并说明代价。

#### [严谨性] 转写残留「稿中」44 处 + 「同学」
- 位置：L5、L7、L9、L18、L22、L24、L38、L40、L44、L46、L69、L77、L81、L83、L102、L113、L124、L126、L141、L145、L160、L162、L191、L201、L205、L278、L284、L288、L292、L301、L303、L305、L318、L327、L329、L333、L343、L353、L355、L357、L359、L370、L386；L201 含「同学」
- 原文：> 稿中对这块给了一个务实的态度：没有原生基础的同学先了解即可…
- 问题：讲稿口吻与课堂称呼同时出现，「同学」直接暴露授课场景。
- 证据/复现：`grep -c "稿中"` = 44，`grep -n "同学"` 命中 L201。
- 建议：改技术陈述；L201 改为「没有原生基础的开发者先了解流程即可」。

#### [严谨性] 跨篇引用「另外两篇」
- 位置：L18
- 原文：> 本篇只讲桥接与新架构，样式与导航分别放在另外两篇。
- 问题：跨篇指代，单独成篇时读者无法定位。
- 证据/复现：L18 全句。
- 建议：删除，或改为「样式与导航不在本文范围内」。

#### [严谨性] 「Metro 类比 Babel」属误导性类比
- 位置：L44
- 原文：> 稿中把它类比成 Babel，区别是 Babel 面向浏览器与通用 JS，Metro 面向 React Native 的运行时。
- 问题：Babel 是语法转换器（源码→源码），Metro 是打包器（模块图→单 bundle，内部用 Babel 转译）；两者不在同一层，类比会让读者混淆「转译」与「打包」。
- 证据/复现：Metro 官方定位为 bundler；其 transform 阶段才调用 Babel。
- 建议：改为「Metro 负责模块解析与打包，转译交给 Babel（通过 babelTransformerPath）」；顺带把 L69「只产出一个 `index.js`」校正为产物名 `index.android.bundle` / `index.ios.bundle`（开发期 `index.bundle`）。

### 5. 深入前端-多端开发-Taro的编译时多端与运行时适配.md

#### [硬错] 「两端最大的单文件都是 app.js」与同句「H5 另有 taro.js 约 120 KB」自相矛盾
- 位置：L87
- 原文：> 两端最大的单文件都是 `app.js`，约 96 KB，H5 端另有 `taro.js` 约 120 KB 的适配层。页面级的 `index.js` 只有 1237 字节。
- 问题：120 KB > 96 KB，H5 端最大单文件应是 `taro.js`，同句前后冲突；后续「固定成本主要在框架运行时」的结论也依赖这个数字，读者无法判断哪一个是实测值。
- 证据/复现：句内两个数字直接比较即可证伪；另 H5 总量 340 KB = 96+120+1.2+其余约 123 KB，说明 taro.js 确实大于 app.js。
- 建议：改为「小程序端最大单文件是 `app.js` 约 96 KB；H5 端最大是 `taro.js` 约 120 KB」；核对后统一 L150 的复述。

#### [硬错] 称 rpx/px 在 H5 端「不做转换、保持原样」，与 pxtransform 实际行为相反
- 位置：L50、L56、L143、L158
- 原文：> pxtransform 在小程序端据此把 px 转成 rpx。H5 端不做这类转换…
> H5 端默认不做同样转换，产物里的单位表现不同。
> 样式里写 `padding: 24rpx`，小程序端由 pxtransform 处理，H5 端保持原样。
> 难点三：两端样式表现不一致。rpx 只在小程序端转换，H5 端表现不同。
- 问题：Taro 的 `postcss-pxtransform` 在 `platform === 'h5'` 时把 `rpx` 也加入待转换单位，目标单位 `rem`；Taro 文档亦明确「当转成 H5 时将默认转换为以 rem 为单位的值」。因此「H5 保持原样/rpx 只在小程序端转换」不成立，据此推出的「难点三」「设计阶段必须统一单位」的因果也需重写。
- 证据/复现：`https://unpkg.com/postcss-pxtransform@4.3.3/index.js`：`case 'h5': { targetUnit = options.targetUnit ?? 'rem' ... transUnits.push('rpx') }`；Taro 文档 `docs.taro.zone/docs/size` 原文「当转成 H5 时将默认转换为以 rem 为单位的值」。
- 建议：改为「rpx 在小程序端转 rpx 系单位、在 H5 端转 rem，两端换算基准不同（rem 依赖根字号），仍可能出现视觉偏差」；L158 难点三与 L143 同步改写。

#### [硬错] 「运行时不需要维护完整的虚拟 DOM 树」与 Taro 运行时实现相反
- 位置：L179
- 原文：> - 问：Taro 的虚拟 DOM 在小程序端还存在吗？答：编译期已经把结构转成模板，运行时不需要维护完整的虚拟 DOM 树，更新走 setData 通道。
- 问题：Taro 3/4 的 React 运行时在逻辑层既保留 React 的组件树（fiber），又维护一棵 Taro DOM 树，正是靠这棵树做 diff 再算出 setData 的增量；没有运行时树就无法产生更新数据。该答案与同文 L170「状态变化时通过 setData 通道送到渲染层」也难以自洽。
- 证据/复现：`https://unpkg.com/@tarojs/runtime@4.3.3/?meta` 含 `dist/dom/element.js`、`dist/dom/document.js`、`dist/dom/event-target.js` 等完整 DOM 实现。
- 建议：改为「模板结构编译期已确定，但运行时仍在逻辑层维护一棵轻量 DOM 树（React 侧另有 fiber），更新时对树做 diff 后生成 setData 数据」。

#### [存疑] 三条 Taro 官方文档链接的 HTTPS 证书不含该域名
- 位置：L228、L229、L231
- 原文：> - Taro 官方文档关于项目配置：https://docs.taro.zone/docs/config-detail
- 问题：`docs.taro.zone` 返回的证书主体是 `*.tcloudbase.com`，SAN 列表不含 `docs.taro.zone`，curl 严格校验直接失败（`SSL: no alternative certificate subject name matches target host name`），浏览器会弹证书告警；HTTP 200 可访问，内容正常。
- 证据/复现：`curl` 返回 `curl: (60)`；`openssl s_client` 显示 `subject=CN=*.tcloudbase.com`；`curl -k` 与 `http://` 均 200。属站点侧配置，非文章笔误，需二次复核是否换域名。
- 建议：暂保留但加注「站点证书异常，可访问 docs.taro.zone 的 HTTP 版或 GitHub 仓库文档」；若已有稳定替代域名则替换。

#### [严谨性] 跨篇引用「同章…那篇」
- 位置：L7
- 原文：> 与同章「小程序双线程模型与uniapp 条件编译的多端适配」那篇的分工是：那篇讲小程序双线程与 uniapp 的条件编译，本篇只讲 Taro 的编译期转换与运行时适配，不重述双线程模型。
- 问题：跨篇 + 「同章」指代，单独发布时读者无从对照，且暴露拼装结构。
- 证据/复现：`grep -o "那篇"` = 2，均在 L7。
- 建议：改为「本文只讲 Taro 的编译期转换与运行时适配，不展开小程序双线程模型与 uniapp 的条件编译」。

#### [严谨性] 把 js 逻辑划给小程序「渲染层」
- 位置：L169
- 原文：> ① 关键是编译期把 JSX 转成小程序模板。小程序的渲染层只认识 wxml 模板与对应的 js 逻辑，不认识虚拟 DOM。
- 问题：小程序渲染层（WebView）只有 wxml/wxss，页面 js 的逻辑跑在逻辑层（JSCore/V8），「js 逻辑」不属于渲染层；这与文中 L91「逻辑层与渲染层分离」也冲突。
- 证据/复现：L91 自述分层；微信小程序双线程模型文档。
- 建议：改为「渲染层只认 wxml/wxss；页面逻辑在逻辑层执行，两层通过 setData 传递数据」。

#### [严谨性] 参考链接与所述主题不匹配
- 位置：L234
- 原文：> - webpack 官方文档关于 peer 依赖与版本：https://webpack.js.org/concepts/
- 问题：`concepts` 首页讲核心概念，不含 peer 依赖与版本解析；要支撑 L39 的 peer 锁定结论，应指向 npm 的 peerDependencies 文档或该包的 package.json。
- 证据/复现：链接 200，但与「peer 依赖」无关。
- 建议：换成 `https://docs.npmjs.com/cli/v10/configuring-npm/package-json#peerdependencies`，或直接引用 `@tarojs/webpack5-runner@4.3.3` 的 package.json（实测 `webpack: "5.91.0"`，与 L39 一致）。
