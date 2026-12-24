# REPORT-P4-DOUBTS-89：P4 存疑逐条裁决 第八十九批（g166）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g166 共 **8 条**存疑行，涉及 **22 张**卡片（首行「MP-001、012、017、023、024、025、030、034、040、041、055、062、081、094」为合并写法）；组文件 `groups/g166.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 4 张**（FRP-317、FRP-338、FRP-310、FRP-304）；**不改 4 张**（MP-034、MP-018、FRP-331、FRP-305），其余 MP 系列 14 张属宿主限制未改；**题面级 1 条不改**。
- 本批台账的主线是「宿主/沙箱限制跑不起来」与「示意截断」两类，**不因跑不起来而改题面**；只在实读确认存在**确定性缺陷**（缺实现导致设计不成立、返回值类型摇摆、原生方法不可还原、悬空标识）时才动。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| FRP-317 | 答文承诺「发布/订阅 + 请求/响应**双模式**」，但类里**只有 emit / request 两个出口**：`#subs` 没有任何写入入口（连 subscribe/on 方法都没有），`#reqs` 也没有回包 resolve 的入口 —— 发布/订阅与请求/响应各落一半，整张卡的核心设计不成立。补 `subscribe(type, fn, source)`（返回退订函数）、`respond(requestId, result)`（回包 resolve，未知 id 返回 false）、`offSource(source)`（子应用卸载时按 source 批量摘订阅，对应答文「僵尸订阅是微前端内存泄漏主因」）。订阅表改为 `Map<处理函数, 登记的 source>` 以支持按来源清理 |
| FRP-338 | `evalFlag` 在 `rollout < 1` 时返回**布尔**（命中 true / 未命中 false），既不看 `config.value` 也不落回默认值 `def`，而 `rollout = 1` 才返回 `config.value` —— `get()` 的返回类型在「布尔 flag」与「值 flag」之间摇摆，下游无法统一消费。改为：分流命中给 `config.value`（布尔型 flag 无 value 时回落 `def`），未命中给默认值 `def`，全程返回**值** |
| FRP-310 | 直接给 `history.pushState` / `replaceState` **赋值覆盖**原生方法：既丢掉原方法的 `name`/`length`，也**没有任何还原入口**（路由卸载或测试重置时原生方法永久丢失）。改为用 `Object.defineProperty` 包装（保留原方法名），并提供 `restoreHistory()` 还原入口（按原始 descriptor 装回，无 descriptor 则 delete） |
| FRP-304 | React 侧 `useBridgeEmit` 里的 `useRef` 是**悬空标识** —— 全卡未 import（下方注释只说明了 `onMounted`/`onUnmounted` 走参数注入，而 `useRef` 是 React 专属 hook、无法参数注入）。补 `import { useRef } from 'react'`；同时把 Vue 侧的 `cart` 显式纳入参数注入签名（`setupVueBridge(el, { onMounted, onUnmounted, cart })`），消除另一个悬空标识 |

## 3. 不改清单（4 张 + 题面级 1 条）

| 卡片 | 裁决 |
|---|---|
| MP-034 | 存疑点为「`require.async` 是微信宿主挂在模块 require 上的 API，离线/替身环境没有；`componentPlaceholder` 官方是配在组件或页面的 json 里，卡里写在 `Component()` 的 JS 选项上，属示意写法」。实读确认：题卡要讲的是「跨分包引用自定义组件 + `require.async` 跨分包引用 js」这两个**能力用法**，`componentPlaceholder` 写在 JS 选项里是**教学简化**（真机 json 配置同名字段），不构成代码缺陷；`require.async` 属宿主 API 无法在离线环境执行 → 不改 |
| MP-018 | 存疑点为「`mobx-miniprogram` / `mobx-miniprogram-bindings` 是外部依赖」。实读确认：代码是两种方案的**选型对照示意**（globalData / mobx-miniprogram / 自研 store），两个 import 是官方包的正常引入方式，卡内逻辑（observable store + storeBindingsBehavior 双向绑定）无误，答文与代码自洽 → 不改 |
| FRP-331 | 存疑点为「顶层是动态 import（`await import('@sub/order')`）离线不可用 —— 实跑器记 EXT；断言用源码核对」。实读确认：卡内核心是**产物协议**（子应用导出 `{ mount(el, props), unmount() }`，mount 返回卸载函数），`await import('@sub/order')` 是主应用消费该协议的示例写法，语义与答文一致；离线不可执行是宿主能力限制 → 不改 |
| FRP-305 | 存疑点为「nanostores 是外部依赖」。实读确认：卡内是 nanostores 风格的**状态内核示例**（atom + computed，框架无关），答文明确把它作为「逻辑一次编写三端消费的代表」，代码无误 → 不改 |
| MP-001/012/017/023/024/025/030/034/040/041/055/062/081/094 等 14 张 MP 卡 | 台账记录：实跑器（Node vm + 浏览器 DOM 垫片）没有小程序宿主的 `Page` / `Component` / `Behavior` / `wx`，这些卡记 ERR ReferenceError；代码按小程序运行时写法成立，断言用自备替身逐张跑过（MP-016 修完语法后仍需 Page，同样记 ERR）。实读确认这些卡的代码是**标准小程序运行时写法**（`Page({...})` / `Component({...})` / `wx.*`），缺的是宿主而非代码 → 不改 |
| 本组题面 | 存疑点为「题面含破折号 21 张；residue.py 报的 2 处『悬空引用』（WEB-630 → SHA-256 是算法名误认；FRP-118 → FRP-064 在全库找不到对应卡）归到收尾的链接终验」。核查：WEB-630 的 `SHA-256` 确为**算法名**而非卡片编号（residue 工具误认），FRP-118 → FRP-064 的确全库无对应卡。两项均属**链接终验/编号治理**事项，不在本批 4 张卡范围内 → 本批不改，列入主会话待议 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g166.txt` → `touched 4 blocks 4 fails 0`。
- 实抽代码冒烟（`/tmp/tg166.mjs`，从卡片实际代码块抽取执行）：覆盖 8 张卡片（4 张改动卡 + 4 张维持卡），`ALL OK (8 cards)`。
  - 断言摘要：FRP-317 订阅/退订/**按 source 批量清理（只清目标 source，其他 source 保留）**、request→respond 闭环返回结果、respond 未知 id 返回 false、**超时按预期 reject**；FRP-338 未设置 flag 返回默认值、rollout=1 返回 `config.value`、**部分分流时返回值而非布尔**、订阅与退订生效；FRP-310 pushState/replaceState 包装后派发 navigate 事件、**restoreHistory() 后原生方法还原且不再派发事件**；FRP-304 `useRef` 已 import、`cart` 走参数注入；MP-034 / MP-018 / FRP-331 / FRP-305 做源码形状核对（宿主依赖不可执行）。
- 未做全库复扫（由主会话统一执行）。
