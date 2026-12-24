# Batch 38 第一遍检查报告
> 审核范围：11-多端开发，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-多端开发-Tauri2的capabilities权限模型与打包.md | 0 | 0 | 0 | 基本通过 |
| 深入前端-多端开发-小程序双线程模型与uniapp条件编译的多端适配.md | 3 | 0 | 2 | 需修 |
| 深入前端-多端开发-小程序生命周期与页面栈.md | 6 | 0 | 0 | 需修 |
| 深入前端-多端开发-小程序自定义组件与组件复用.md | 3 | 0 | 2 | 需修 |
| 深入前端-多端开发-桌面端打包签名与自动更新.md | 4 | 1 | 2 | 需修 |

复现环境 `/tmp/b38/`（node v22.23.4 / mermaid@11 / 官方包 tarball），未触碰 `work/source/`。

## 逐篇明细

### 1. 深入前端-多端开发-Tauri2的capabilities权限模型与打包.md
#### [核查记录·无问题]
- 8 个代码围栏成对闭合；3 张表列数均一致（L52 3列×6行、L90 3列×13行、L122 3列×13行）。
- mermaid L74-L83 用 mermaid@11 实际 parse：`PARSE_OK flowchart-v2`。
- 关键事实逐条对官方文档核过，均成立：
  - L65「core:default 含 app、event、image、menu、path、resources、tray、webview、window 九组」——`v2.tauri.app/reference/acl/core-permissions/` 原文列出该 9 项，数量一致。
  - L36「capabilities 目录默认全部启用，配置里显式列出则只用列出的」——`v2.tauri.app/security/capabilities/`：「All capabilities inside the capabilities directory are automatically enabled by default. Once capabilities are explicitly enabled in the tauri.conf.json, only these are used」。
  - L61/L174「invoke_handler 注册的命令默认对所有窗口开放，限制要用 build.rs 的 AppManifest::commands」——同页：「all commands that you registered in your app (using the tauri::Builder::invoke_handler function) are allowed to be used by all the windows and webviews… To change that, consider using AppManifest::commands」。
  - L69/L132 `shell:allow-open` 权限标识存在——`v2.tauri.app/plugin/shell/`：「shell:allow-open Enables the open command…」。
  - 7 条参考链接全部 HTTP 200（含 schema.tauri.app/config/2）。
- 未发现块级语法、模板评分行、跨篇编号残留。

### 2. 深入前端-多端开发-小程序双线程模型与uniapp条件编译的多端适配.md
#### [硬错] 通篇「课时」课堂残留 7 处
- 位置：L3、L28、L91、L107、L135、L168、L373
- 原文：> 课时里从小程序 `Page({})` 的 `onLoad`、`onShow` 写到 uniapp 的 `#ifdef MP-WEIXIN`。
- 问题：直接暴露课堂/素材来源，正文与「API 速览」「面试考点」并置，属于必须清除的素材残留。
- 证据/复现：`node struct.mjs <file>` 输出 `residue: 课时×7(L3,28,91,107,135,168,373)`
- 建议：改写为作者口吻陈述（例：「从 `Page({})` 的生命周期写到 uniapp 的 `#ifdef`」），7 处全删。

#### [硬错] `manifest.json` 示例三个键不存在或位置错，原样粘贴无法被 uni-app 识别
- 位置：L135-L154
- 原文：> `"version": "1.0.0", "platforms": ["h5", "app-plus", "mp-weixin"], "permissions": { "scope.userLocation": { "desc": ... } }`
- 问题：① 根级没有 `version`，官方是 `versionName`(String) + `versionCode`(Number)；② 根级没有 `platforms` 数组（平台配置是 `h5`/`app-plus`/`mp-weixin` 等**对象**）；③ 权限不在根级，且键名是单数 `permission`，位置在 `mp-weixin.permission`。
- 证据/复现：
  ```
  $ grep -o "platforms" manifest.html | wc -l   → 0
  $ grep -o "versionName" manifest.html | wc -l → 5
  官方配置表：name / appid / description / locale / versionName / versionCode / transformPx …
  官方 # mp-weixin 段：permission Object 微信小程序接口权限相关设置，比如申请位置权限必须填此处
  ```
- 建议：改为 `{"name","appid","versionName","versionCode","mp-weixin":{"appid","permission":{"scope.userLocation":{"desc"}}}}`；L154 的 `permissions.scope.userLocation.desc` 同改为 `mp-weixin.permission["scope.userLocation"].desc`。

#### [硬错] 参考链接 404（页面生命周期）
- 位置：L379
- 原文：> https://developers.weixin.qq.com/miniprogram/dev/framework/app-service/page-life-cycle.html
- 问题：该路径已失效，返回「页面不存在或已失效」。
- 证据/复现：
  ```
  $ curl -s -o /dev/null -w "%{http_code}" -L <url> → 404
  body: 页面不存在或已失效 请点击 返回首页
  可用替代：.../framework/app-service/page.html → 200（注册页面）；.../framework/runtime/operating-mechanism.html → 200
  ```
- 建议：换成 `.../framework/app-service/page.html`（该页含页面生命周期表），或改指 `.../reference/api/Page.html`（已 200）。

#### [严谨性] 「四个平台标识」只列出三个
- 位置：L107
- 原文：> 课时里给了四个平台标识：`H5`、`APP-PLUS`、`MP-WEIXIN`，以及对应的否定形式 `#ifndef`。
- 问题：枚举实为 3 个平台标识（H5 / APP-PLUS / MP-WEIXIN），`#ifndef` 是取反写法而非「平台标识」，4 这个数与列举不符。
- 证据/复现：人工分项计数：H5(1)+APP-PLUS(1)+MP-WEIXIN(1)=3，再加 `#ifndef` 后是 1 种语法，不是第 4 个平台。
- 建议：改为「三个平台标识……以及取反形式 `#ifndef`」，或补上真实第 4 个标识（如 `MP-ALIPAY`）后仍写「四个」。

#### [严谨性] Demo 的刷新分支永远走不到：`needRefresh` 全篇没有置 `true`
- 位置：L211、L242
- 原文：> `let needRefresh = false;` …… `onShow(() => { if (needRefresh) { fetchDetail(); needRefresh = false; } })`
- 问题：代码与紧随其后的说明（L242「在跳转到编辑页时把标记置 `true`」）不一致——示例里既没有编辑页，也没有任何 `needRefresh = true`，`onShow` 分支是死代码，与 L189「同时处理页面返回刷新」的声称不符。
- 证据/复现：
  ```
  $ grep -n "needRefresh" <file>  → L211 声明、L219 判断、L221 复位、L242 说明；无 =true 赋值
  ```
- 建议：补 `function goEdit(){ needRefresh = true; uni.navigateTo({url:'/pages/edit/index'}) }` 并在模板加按钮，或把说明改成「标记置位由本页跳转按钮负责（示例省略）」。

### 3. 深入前端-多端开发-小程序生命周期与页面栈.md
#### [硬错] 「稿中 / 转写稿 / 现场」素材残留 48 处
- 位置：L5（转写稿）、L7、L19、L38、L60、L120、L124、L126、L153、L162、L166、L168、L192、L207、L211、L236、L238、L254、L258、L277、L279、L389、L393、L397、L406、L412、L423、L432、L436、L438、L449、L458、L460、L471、L475、L491 等
- 原文：> 转写稿把这三层拆得很清楚 …… 稿中现场演示了用 `navigator` 组件和 `wx.navigateTo` 跳转失败的一幕
- 问题：`转写稿`×1、`稿中`×36、`现场`×11（含表头「现场用途」L9），是转写稿未去课堂化的直接痕迹。
- 证据/复现：`node struct.mjs <file>` → `转写稿×1(L5) 稿中×36(L7,…,L491) 现场×11(L7,9,38,60,126,153,162,166,238,397,460)`
- 建议：全量替换为「本文 / 代码里 / 实践中」等作者视角表述，表头「现场用途」改为「典型用途」。

#### [硬错] 「应用层只有四个入口」与官方 7 个回调不符
- 位置：L5、L11、L19、L406
- 原文：> ① **应用层只有四个入口**：`App` 提供 `onLaunch`、`onShow`、`onHide`、`onError`。
- 问题：`App()` 还支持 `onPageNotFound`（1.9.90）、`onUnhandledRejection`（2.10.0）、`onThemeChange`（2.11.0），「只有四个」是封闭断言，写错了 API 面。
- 证据/复现：
  ```
  官方 App 文档参数表：onLaunch / onShow / onHide / onError / onPageNotFound(1.9.90) /
  onUnhandledRejection(2.10.0) / onThemeChange(2.11.0) —— 共 7 项
  ```
- 建议：改为「最常用的四个入口是……，另有 `onPageNotFound`、`onUnhandledRejection`、`onThemeChange`」，表 L11 补一行或注明「常见四项」。

#### [硬错] 「小程序没有提供跨页直接调用实例的官方通道」为绝对化错误
- 位置：L236
- 原文：> 它比在详情页里调回列表页的方法更稳，因为小程序没有提供跨页直接调用实例的官方通道
- 问题：官方 `getCurrentPages()` 返回的就是页面栈（页面实例数组），可从中取到上一页实例并调用其方法；文章自己 L254/L298 也提到了 `getCurrentPages` 体系外的启动参数 API。断言「没有」不成立。
- 证据/复现：
  ```
  官方 getCurrentPages 文档：「获取当前页面栈。数组中第一个元素为首页，最后一个元素为当前页面。」
  注意项仅两条：不要尝试修改页面栈；不要在 App.onLaunch 调用 —— 未禁止调用实例方法
  ```
- 建议：改为「官方没有推荐把跨页调用当通信手段（仅 `getCurrentPages` 能拿到实例），因此用标记位更稳」。

#### [硬错] Demo 的 app.json 非法：`tabBar.list` 的 `pages/logs/logs` 未在 `pages` 中定义
- 位置：L306-L323（`pages` L308-L311，`tabBar.list` L316-L321）
- 原文：> `"pages": ["pages/index/index","pages/detail/detail"]` … `{ "pagePath": "pages/logs/logs", "text": "日志" }`
- 问题：官方要求 tabBar 的 `pagePath` 必须先出现在 `pages` 里，这份配置按原样编译会报 tabBar 页面未注册，示例不可运行。
- 证据/复现：
  ```
  $ node chk2.mjs
  json#12 L307-L322 keys=pages|window|tabBar tabBarNotInPages=["pages/logs/logs"]
  官方 app.json 文档：pagePath string 是 页面路径，必须在 pages 中先定义
  ```
- 建议：`pages` 补 `"pages/logs/logs"`，或把 tabBar 第二项换成 `pages/detail/detail`。

#### [硬错] 「navigator 漏写 target 就点了没反应」与官方默认值相反
- 位置：L126
- 原文：> 稿中现场写 `target` 时漏了值，点了没反应，补上 `self` 才跳过去，说明默认值虽然存在，但写清楚更省排查时间。
- 问题：`target` 默认值就是 `self`（2.0.7 起显式写明，此前语义相同），漏写不影响跳转；同一段还自相矛盾（既说「默认值存在」又说漏值不跳）。
- 证据/复现：
  ```
  官方 navigator 属性表：target string 默认值 self 否 在哪个目标上发生跳转，默认当前小程序 2.0.7
  ```
- 建议：删掉「漏值不跳」的情节，改为「`target` 默认 `self`，跳别的⼩程序必须显式写 `miniProgram`」。

#### [硬错] 参考链接 404（组件框架）
- 位置：L483
- 原文：> https://developers.weixin.qq.com/miniprogram/dev/framework/app-service/component.html
- 问题：该路径已失效，且与文中「组件层生命周期」主题名实不符（正确入口在「自定义组件」下）。
- 证据/复现：
  ```
  $ curl -o /dev/null -w "%{http_code}" -L <url> → 404；body: 页面不存在或已失效
  可用替代：.../reference/api/Component.html → 200（标题「Component - …自定义组件」）
  ```
- 建议：换成 `https://developers.weixin.qq.com/miniprogram/dev/reference/api/Component.html`。

### 4. 深入前端-多端开发-小程序自定义组件与组件复用.md
#### [硬错] 「稿中 / 转写稿 / 素材里 / 现场」残留 56 处
- 位置：L5（转写稿）、L18（素材里）、L7、L22、L50、L63、L67、L69、L97、L99、L110、L139、L156、L172、L176、L178、L213、L215、L219、L243、L245、L249、L255、L331、L337、L341、L345、L354、L358、L360、L370、L380、L384、L386、L396、L397、L406、L408、L410、L412、L438 等
- 原文：> 转写稿在讲项目结构时给了一句很关键的判断 …… 稿中现场演示了一次误用
- 问题：`转写稿`×1、`稿中`×42、`现场`×12、`素材里`×1，含表头「稿中场景」（L249）、「稿中只点名，未展开」（L255），课堂口径贯穿全篇。
- 证据/复现：`node struct.mjs <file>` → `转写稿×1(L5) 稿中×42(L7,…,L438) 现场×12(L7,…,L410) 素材里×1(L18)`
- 建议：全量改写为作者视角；API 速览表头「稿中场景」改「典型场景」。

#### [硬错] 「三个片段」实为 5 个代码块
- 位置：L264（声称）、L266-L329（实际，5 组围栏）
- 原文：> 下面用三个片段拼一个可复用的卡片组件：组件接收标题与列表，自己维护展开状态，页面引入并渲染。
- 问题：Demo 依次给出 json(组件)、js(Component)、html(WXML)、json(页面注册)、html(页面使用) 五个片段，「三个」与正文不符；L331 又用「这组片段」模糊带过。
- 证据/复现：
  ```
  $ node chk2.mjs → 该文件 16 个围栏块，Demo 段为 json#12 L267-L270、js#13、html#14、json#15 L320-L324、html#16
  即 5 个片段 ≠ 3
  ```
- 建议：改为「五个片段：组件 json/js/wxml + 页面 json/wxml」，或把后两组合并成一段说明去掉围栏。

#### [硬错] 两处参考链接 404（组件生命周期、WXML 列表渲染）
- 位置：L431、L434
- 原文：> https://developers.weixin.qq.com/miniprogram/dev/framework/custom-component/lifetimes.html ；https://developers.weixin.qq.com/miniprogram/dev/framework/view/wxml/list.html
- 问题：两条均返回「页面不存在或已失效」，与文中「`lifetimes` 六项」「`wx:for` 列表渲染」主题名实不符。
- 证据/复现：
  ```
  $ curl ... lifetimes.html → 404；view/wxml/list.html → 404（body：页面不存在或已失效）
  可用替代：.../reference/api/Component.html → 200（含 lifetimes 定义）；.../reference/wxml/list.html → 200（列表渲染）
  ```
- 建议：分别替换为 `reference/api/Component.html` 与 `reference/wxml/list.html`。

#### [严谨性] `getTabBar` 的调用位置前后打架
- 位置：L178 vs L410
- 原文：> 组件里通过 `getTabBar` 拿到实例，把选中的索引写回去（L178）；……需要在页面里通过 `getTabBar` 拿到实例（L410）
- 问题：同一篇一处说组件内调用、一处说页面内调用；官方口径是「要在当前页面下，通过 getTabBar 接口获取组件实例并 setData」，且每个 tab 页的实例各不相同，组件自身并不负责回写。
- 证据/复现：
  ```
  官方 custom-tabbar 文档：「每个 tab 页下的自定义 tabBar 组件实例是不同的，可通过自定义组件下的 getTabBar 接口，获取当前页面的自定义 tabBar 组件实例。注意：如需实现 tab 选中态，
  要在当前页面下，通过 getTabBar 接口获取组件实例，并调用 setData 更新选中态。」
  ```
- 建议：统一成「在 tab 页的 `onShow` 里 `this.getTabBar().setData({selected: i})`」，L178 同步改。

#### [严谨性] 页面侧示例用了未定义变量 `tasks`
- 位置：L328
- 原文：> `<info-card title="今日任务" list="{{tasks}}" />`
- 问题：页面 `data` 未给出，`tasks` 从未定义；按片段照抄渲染为空，与 L264「接收标题与列表」的声称不符。
- 证据/复现：全篇 `tasks` 仅此 1 处出现（`grep -n "tasks" <file>` 只命中 L328）。
- 建议：补页面 `Page({data:{tasks:[{id:1,name:'写周报'}]}})`，或把示例改成 `list="{{[]}}"` 并注明数据来源。

### 5. 深入前端-多端开发-桌面端打包签名与自动更新.md
#### [硬错] 「稿中 / 转写稿 / 现场」残留 57 处
- 位置：L5（转写稿）、L7、L22、L32、L44、L48、L62、L82、L103、L119、L121、L123、L131、L138、L140、L152、L156、L175、L183、L194、L206、L208、L210、L235、L237、L257、L338、L344、L348、L352、L361、L363、L367、L378、L387、L389、L405、L414、L416、L420、L448 等
- 原文：> 转写稿在这一段的开场很直接 …… 稿中现场打开 `out/make`，看到 DMG 与 ZIP 两个产物并列
- 问题：`转写稿`×1、`稿中`×40、`现场`×16，含表头「稿中现场」（L123）、「稿中说明」（L210），课堂口径未清理。
- 证据/复现：`node struct.mjs <file>` → `转写稿×1(L5) 稿中×40(L7,…,L448) 现场×16(L22,L32,L44,L62,…,L378)`
- 建议：全量改为作者视角；两处表头改为「实践要点 / 说明」。

#### [硬错] `out/make` 产物结构漏掉 arch 层级，文件名也与实际默认命名不符
- 位置：L32-L44（目录树 L34-L42）
- 原文：> out/make/ dmg/ app-1.0.0.dmg ；zip/ darwin/ app-1.0.0.zip
- 问题：maker-dmg 落在 `out/make/dmg/<arch>/`，maker-zip 落在 `out/make/zip/<platform>/<arch>/`；默认文件名分别是 `<appName>-<version>-<arch>.dmg` 与 `<打包目录名>-<version>.zip`，与文中树状图（无 arch、名不带 arch/平台）不一致，读者照此找产物会找不到。
- 证据/复现：
  ```
  $ grep -n "path.resolve" @electron-forge/maker-dmg/dist/MakerDMG.js
  12: const dmgDir = path.resolve(makeDir, 'dmg', targetArch);
  14: const forgeDefaultOutPath = path.resolve(dmgDir, `${appName}-${packageJSON.version}-${targetArch}.dmg`);
  maker-zip: 17: const zipPath = path.resolve(makeDir, 'zip', targetPlatform, targetArch, zipName);
  zip:    zipName = `${path.basename(dir)}-${packageJSON.version}.zip`
  ```
- 建议：树改为 `dmg/arm64/app-1.0.0-arm64.dmg`、`zip/darwin/arm64/app-darwin-arm64-1.0.0.zip` 之类，并注明「含平台/架构目录」。

#### [硬错] 「三个必填项」不成立：`appBundleId` 与 `icon` 都有默认值
- 位置：L101-L127（表 L123-L127）
- 原文：> 稿中现场遇到过一次 `make` 失败，报的是缺少 identifier …… 缺了它，签名与安装都会出问题。（表：`appBundleId` 缺失后果 = `make` 报错）
- 问题：@electron/packager 对 `appBundleId` 有默认值 `com.electron.<appname>`，`icon`、`name` 均可从 package.json 推断，官方 usage 里 `appname/icon/app-bundle-id` 全是可选参数；把它们写成「三个必填项、缺了 make 报错」是事实错误。
- 证据/复现：
  ```
  $ sed -n '146,150p' @electron/packager/dist/mac.js
  get defaultBundleName() { return `com.electron.${sanitizeAppName(this.appName).toLowerCase()}`; }
  get bundleName() { return filterCFBundleIdentifier(this.opts.appBundleId || this.defaultBundleName); }
  $ sed -n '11,13p;62p;83p' usage.txt → appname「Optional parameters」；icon「the local path…」；app-bundle-id「bundle identifier to use in the app plist」
  ```
- 建议：改为「强烈建议显式配置的三项」，并说明缺省行为（`com.electron.<name>`、Electron 默认图标）；「缺 identifier 报错」的现场结论需注明是哪种校验（多半不是 packager 给出的）。

#### [硬错] 「测试更新要用未打包的目录」与 `update-electron-app` 源码相反
- 位置：L208、L215、L352、L427
- 原文：> 测试更新功能时要用未打包的目录，否则本地路径与线上路径不一致，测不出真实行为。
- 问题：`update-electron-app` 在 `!app.isPackaged` 时直接打印「aborting updates since app is in development mode」并 return，未打包目录根本不会发起更新检测——恰好测不出任何更新行为。
- 证据/复现：
  ```
  $ sed -n '157,168p' update-electron-app-3.3.0/src/index.ts
  // don't attempt to update during development
  if (!app.isPackaged) {
    const message = 'update-electron-app config looks good; aborting updates since app is in development mode';
    ... return { stopUpdates };
  }
  ```
- 建议：改为「必须在打包（且 macOS 已签名）的应用里测试更新，开发模式会被模块直接跳过」；L215 表格「测试 / 使用未打包目录」与 L352、L427 同步修正。

#### [严谨性] 「更新机制内置增量，只下发变化部分」夸大
- 位置：L208、L416
- 原文：> 稿中解释说，Forge 的更新机制本身支持增量，只下发变化的部分，不重复下载整个安装包。
- 问题：Electron `autoUpdater` 的增量是 feed 里**显式声明**的 `delta` 对象（`from_version/url/sha256/size`，需 `serverType: 'json'`）；`update-electron-app` + update.electronjs.org 走全量 zip，macOS 侧官方描述是「The update ZIP is streamed to disk」。不是「机制内置自动差量」。
- 证据/复现：
  ```
  electronjs.org/docs/latest/api/auto-updater：「An update entry may also carry delta, an object with from_version, url, sha256 and size,
  offering a binary patch from one earlier build. When from_version equals the running app's CFBundleVersion, that patch is downloaded instead of the ZIP…」
  同页 macOS 段：「The update ZIP is streamed to disk rather than held in memory.」
  ```
- 建议：改成「Windows（Squirrel）有增量包；macOS/通用 JSON feed 需要显式提供 `delta` 才会走差量，默认是整包下载」。

#### [严谨性] 「ARM 架构所以打不了 Windows/Linux 包」归因错误，且与 L348 冲突
- 位置：L62、L235（对照 L348）
- 原文：> 他的机器是 ARM 架构，打不了 Windows 与 Linux 的产物。……原因是各平台安装包依赖本平台的构建工具，跨平台打包支持有限。
- 问题：限制来自工具链（maker-squirrel 需 Windows/mono、deb/rpm 需 dpkg/rpmbuild/rpm 工具），与 CPU 架构无关；x64 macOS 同样打不出 DEB/MSI。L235 说「因为机器是 ARM 架构」，L348 说「报缺少工具链」，同篇两种归因。
- 证据/复现：`@electron-forge/maker-zip/dist/MakerZIP.js` 的 `isSupportedOnCurrentPlatform(){return true}` 与 dmg 的「You can only build the DMG target on macOS machines.」说明限制维度是平台而非 arch（maker-dmg README 第 3 行）。
- 建议：统一为「跨平台产物受目标平台工具链限制」，删掉 ARM 架构的因果表述。

#### [存疑] 「重新 make 会清空 out 目录，旧产物不保留」
- 位置：L44、L378
- 原文：> 稿中现场改完应用名后重新执行，`out` 目录被清空重建，旧产物不保留。
- 问题：在 `@electron-forge/core@8.0.1` 的 `api/make.js` 里未见任何清理 `out/make` 的逻辑（只有 `makeDir: path.resolve(actualOutDir,'make')`），`maker-*` 只做 `ensureFile`（mkdir -p）。该结论可能是现场手动删目录后观察到的。
- 证据/复现：
  ```
  $ grep -n "emptyDir\|remove(\|clean" @electron-forge/core/dist/api/make.js → （无匹配）
  $ grep -n "makeDir" ... → 189: makeDir: path.resolve(actualOutDir, 'make')
  ```
- 缺什么证据才能定性：需要在 macOS 上安装 electron 依赖后跑两次 `npm run make`（改 name 前后），对比 `out/make` 是否残留旧文件；或查 forge 是否有 `--clean` 参数的官方说明。当前只有静态源码证据，不足以判定「文中现场观察」为假。
- 建议：改为「注意 `out/make` 默认不清理，跨版本产物可能混杂，CI 里建议先删 `out`」，或补一次真实构建日志。
