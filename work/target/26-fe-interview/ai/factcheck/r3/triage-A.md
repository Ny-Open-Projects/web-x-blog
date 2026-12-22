# 语法候选分诊 A（cand-0）

范围：`ai/factcheck/r3/cand-0` 的 85 条，逐条打开卡片核对；真错做最小改动，伪代码/配置片段/JSX/TS 豁免。
校验：改后统一用 `vm.Script`（等价 `node --check`）复跑，卡片内 js 围栏零报错、围栏成对。

## 已修

| # | 文件 | 原问题 | 改法 |
|---|---|---|---|
| #2 | CSS-238-View-Transitions… | js 围栏里混入 CSS 规则（`.card img {}`） | 在 `}` 处断开围栏，CSS 部分单标 `css` |
| #5 | JS-377-消息队列应用 | `(this.#subs.get(type) \|\|= new Set()).add(fn)` 对调用结果赋值 | 改前置 `has` 判断 + `set`，再 `get(...).add(fn)` |
| #6 | JS-418-Atomics 计数器 | 主线程与 worker 两段同围栏，`const i32` 重复声明 | 按 `// worker.js` 拆第二个 js 围栏，注明 sab 由 postMessage 传入 |
| #8 | WEB-574-弱网地区摘除器 | `(this.win.get(region) \|\|= {...})` | 前置 `has` 判断 + 单独 `get` |
| #9 | WEB-577-QUIC 限流器 | `this.ipNew.get(ip) \|\|= []`、`this.reqWin.get(cid) \|\|= []` 两处 | 均改前置 `has` 判断 |
| #10 | WEB-597-跨 iframe 消息总线 | `(this.handlers.get(topic) \|\|= new Set()).add(...)` | 前置 `has` + `set` + `add` |
| #11 | WEB-614-storage 跨 tab 通知 | `on()` 单行内 `(this.handlers.get(type) \|\|= new Set())` | 展开为三行前置判断 |
| #17 | R19-123-Monorepo 组件库 | `package.json`（带 `//` 注释）标成 js 围栏 | 围栏语言改 `jsonc` |
| #18 | R19-157-Monorepo 应用共享包 | `turbo.json`（带 `//` 注释）标成 js 围栏 | 围栏语言改 `jsonc` |
| #20 | R19-423-ReactQuery 核心缓存 | 类外 `client.#entry()` / `client.#scheduleGC()`，私有成员跨类访问 | 改名 `_entry` / `_scheduleGC`（类内调用同步更名） |
| #24 | V3-479-computed 依赖收敛 | 反模式与正解同块，`const summary` 重复声明 | 反模式那行按注释示例改为行注释 |
| #25 | SCN-083-SSE 断线重连 | `new Set<number>()` TS 泛型写在 js 围栏 | 去掉 `<number>`（全块其余为普通 JS） |
| #26 | SCN-1091-地图聚合 | `(grid.get(key) \|\|= []).push(p)` | 前置 `has` 判断 + `get(...).push(p)` |
| #28 | SCN-243-低代码数据源 | 两个裸对象字面量作为语句块 | 分别命名为 `const dataSource` / `const clickFlow` |
| #35 | SCN-639-会签聚合器 | `(absentAs === 'reject' ? reject += absent.length, agree : agree)`，对 const 赋值 + 逗号表达式 | 改为 `const absentReject = ...`，并在 MAJORITY 判定处引用 |
| #36 | BLD-181-bundle 降到 800KB | 正则 `/node_modules[\\/](antd\|rc-/)/` 括号内多余 `/` | 改为 `/[\\/]node_modules[\\/](antd\|rc-)/` |
| #67 | BLD-315-体积预算反推 | `const networkMs = requestCount * net + t => t;` 箭头函数参数非法 | 改为 `(jsKb, downKbps) => requestCount * net + (jsKb / downKbps) * 1000` |
| #68 | BLD-331-插件注册表 | 函数块后接类方法片段 `removePlugin(name) {...}` | 补 `function` 关键字改为独立函数 |
| #69 | ENG-008-npm scripts 钩子 | `package.json` 标成 js 围栏 | 围栏语言改 `jsonc` |
| #70 | ENG-224-二进制大资源 | manifest JSON 与 shell 命令同处 js 围栏 | 拆为 `jsonc` + `bash` 两段 |
| #72 | OPS-312-SLO 错误预算 | `slos.rollbackP95 breaches * allowance` 中间多空格切碎标识符 | 合并为 `slos.rollbackP95Breaches` |
| #74 | PER-082-防调试与混淆 | obfuscator 配置 JSON（带注释）标成 js 围栏 | 围栏语言改 `jsonc` |
| #75 | PER-563-告警聚合器 | `this.buckets.get(fp) ??= {...}` 对调用结果赋值 | 前置 `has` + `set`，再 `get` |
| #76 | PER-565-燃烧率监控 | `this.buckets.get(min) ??= {...}` | 同上 |
| #77 | PER-571-错误指纹归组 | `groups.get(fp) ??= {...}` | 同上 |
| #78 | PER-573-动态基线 | `this.grid.get(k) ??= []` | 同上 |
| #79 | PER-576-监控查询聚合 | `(groups.get(key) ??= []).push(...)` | 前置判断 + `get(...).push(...)` |
| #80 | PER-589-成功率分位耗时 | `this.buckets.get(key) ??= {...}` | 前置 `has` + `set` |
| #81 | PER-685-JSBridge 批量 | `this.stats.get(item.method) ??= {...}` | 同上 |
| #82 | PER-773-地图 marker 网格 | `cells.get(...) ??= {...}` | 同上 |
| #83 | PER-797-离线包命中率 | `byPkg.get(e.pkg) ??= {...}` | 同上 |
| #84 | PER-809-RN 跨桥审计 | `(events.get(tag) ??= [])` | 前置判断 + `get` |
| #85 | PER-813-跨端启动对比 | `(cell.get(k) ??= []).push(r.ms)` | 前置判断 + `push` |
| #86 | PER-830-点击响应探针 | `(samples.get(start.sel) ??= [])` | 前置判断 + `get` |
| #87 | PER-903-性能工程是什么 | `budget.json`（带注释）标成 js 围栏 | 围栏语言改 `jsonc` |
| #88 | ALG-259-权限增量广播 | 调用 `this.#requestSnapshot()` 但类内无此声明 | 补 `#requestSnapshot() { this.onSnapshotNeeded?.(); }` |
| #89 | ALG-263-优先级队列 | 使用 `this.#done` 但类内无字段声明 | 补类字段 `#done = new Set()` |
| #90 | ALG-295-树形缓存失效 | 使用 `this.#nodes` 但类内无字段声明 | 类字段声明补 `#nodes = new Map()` |
| #91 | ALG-366-懒标记合并 | 类少一个闭合 `}`（Unexpected end of input） | 块末补 `}` |
| #92 | ALG-418-BIT 分位近似 | 类少一个闭合 `}` | 块末补 `}` |
| #93 | ALG-459-数位 DP | `replace(/.../ '$1')` 正则与替换串之间漏逗号 | 补 `,` |

## 豁免

| # | 文件 | 理由 |
|---|---|---|
| #12 | FRP-160-key 重置状态 | JSX 用法速查（`<UserProfile key={userId} />`） |
| #13 | FRP-395-Activity 暂停语义 | 示例调用带 JSX 实参 `<LogsPanel />` |
| #14 | MP-016-setData 优化 | 小程序 Page 方法片段（`onPageScroll(e){...}`），无外层对象 |
| #15 | MP-315-跨页面数据同步 | 同上，Page 生命周期片段 |
| #16 | MP-334-web-view 混合页 | WXML 标签与 Page 方法混排的示意 |
| #19 | R19-396-StrictMode 副作用 | 组件 `return <div ref={ref} />`，JSX |
| #21 | R19-430-useId/useImperativeHandle | 组件 `return <video ref={inst} />`，JSX |
| #22 | V3-229-Teleport/KeepAlive | Vue 组件 `render() {...}` 方法片段，无外层 class |
| #23 | V3-307-响应式 Props 解构 | `<script setup lang="ts">` + `defineProps<{...}>()`，TS 片段 |
| #27 | SCN-241-低代码渲染协议 | `renderNode` 内 JSX 分支 `<MissingNode />` |
| #29 | SCN-287-物流地图化 | 组件 JSX 返回片段 |
| #30 | SCN-304-课程转化页 | 组件 JSX 返回片段 |
| #32 | SCN-440-审核可见性矩阵 | switch 各分支返回 JSX |
| #33 | SCN-527-防爬水印 | 水印组件 JSX 返回 |
| #34 | SCN-566-验证码 a11y | 组件 JSX 返回 |
| #38 | BLD-204-代码分割策略 | `build.rollupOptions.output.manualChunks()` 配置片段，无外层对象 |
| #39 | BLD-210-Vite 预构建 | `optimizeDeps: {...}` 单个配置键片段 |
| #40 | BLD-212-并行化 | loader 数组项列表片段 |
| #41 | BLD-213-压缩策略 | terser 选项片段 |
| #42 | BLD-214-Chunk 拓扑 | chunk 依赖图数据速写（裸对象） |
| #43 | BLD-217-插件系统 | tapable 语义说明 + `{...}` 省略钩子体，属伪代码 |
| #44 | BLD-218-ESM/CJS 互操作 | `{ get() {...} }` 用 `...` 省略函数体 |
| #45 | BLD-219-chunk 命名长缓存 | `output: {...}` / `optimization: {...}` 配置片段 |
| #46 | BLD-220-体积来源分析 | 来源清单数据速写（裸对象，值多为说明文字） |
| #48 | BLD-226-构建时/运行时边界 | `buildTime:` / `runtimeStatic:` 配置片段 |
| #49 | BLD-230-watch 增量失效 | `→` 箭头流程示意，纯伪代码 |
| #50 | BLD-231-多入口 MPA | `input:` 配置项 + `output.manualChunks()` 片段 |
| #51 | BLD-233-模块图与 chunk 分配 | `cacheGroups: {...}` 片段 |
| #52 | BLD-234-Monorepo 图感知 | 两行 `resolve: { alias }` 对比片段 |
| #53 | BLD-236-资源内联外部化 | `<style>${criticalCss}</style>` 模板 HTML 与配置混排 |
| #54 | BLD-237-esbuild/swc 协作 | `dev: esbuild transform …` 分工说明，伪代码 |
| #55 | BLD-239-module 类型处理 | loader 规则片段 + `vue-loader → {...}` 伪代码 |
| #56 | BLD-240-manifest 设计 | schema 数据速写（裸对象） |
| #57 | BLD-245-prebundle dev | `optimizeDeps:` / `server:` 配置片段 |
| #59 | BLD-253-内存治理 OOM | 两个 `transform(code, id) {...}` 插件方法片段（无外层对象） |
| #60 | BLD-258-loader 组合优化 | 无 `rules` 外层的一条 loader 规则片段 |
| #61 | BLD-261-profiling | JS 与 `node --cpu-prof` CLI 混排 |
| #62 | BLD-263-环境变量治理 | 常量注册表数据速写（裸对象） |
| #63 | BLD-273-JSON 转换 | `{ test: /\.json$/ ... }` 规则片段 |
| #64 | BLD-274-hash 算法 | `output: {...}` / `cache: {...}` 配置片段 |
| #65 | BLD-281-Web Components 产物 | `entries:` / `externals:` 配置片段 |
| #71 | OPS-271-发布事件溯源 | `artifacts: {...}` 用 `...` 省略内容 |
| #94 | HW-139-断点组件切换 | 回调内 JSX `<DataTable />` / `<CardList />` |
| #95 | ARC-218-联邦公共依赖收敛 | `exposes: {}` / `shared: {...}` 模块联邦配置片段 |
