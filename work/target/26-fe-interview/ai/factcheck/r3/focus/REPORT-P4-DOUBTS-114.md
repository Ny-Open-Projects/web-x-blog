# REPORT-P4-DOUBTS-114：P4 存疑逐条裁决 第一百一十四批（g191）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g191 共 **2 条**存疑：①「PERM/EXT 相关（未改）：DP-050 pinia、DP-108 vitest、DP-185 ./Pagination.jsx 离线 EXT；DP-185 缩进可疑 2 处为原卡自带（未改）」；②「本组题面（未改）：题面破折号、跨卡引用均为原文，归收尾链接终验」。组文件 `groups/g191.txt` 共 45 张卡，全部在 `07-架构与设计/`（设计模式系列）。
- 台账的两条均为**宿主依赖/题面规整**类，但按 SOP 要求逐张实读代码块独立裁决。
- 逐条读卡裁决：**修复 1 张**（DP-021）；**不改 44 张**。

## 2. 修复清单（1 张）

| 卡片 | 修复点 |
|---|---|
| DP-021 | `clone` 写成 `Object.assign(Object.create(Object.getPrototypeOf(this)), this, overrides)` —— `Object.getPrototypeOf(this)` 取的是**本对象的原型**（对 `chartPrototype` 自身克隆时就是 `Object.prototype`），`Object.assign` 又把 `render` 等方法**拷成自有属性**。实测：`chartPrototype.render` 改写后 `line.render()` 仍输出旧逻辑、`line.render !== chartPrototype.render`，卡片末尾声称的「改原型方法，所有派生对象同步生效 —— 原型模式的内存优势」**实际不成立**。同时 `colors` 是引用属性，`Object.assign` 浅拷贝导致所有派生对象共享同一数组（卡片自己也标注了「浅克隆风险点」却没处理）。改为：以**本对象**为原型（`Object.create(this)`，方法留在原型链上、改一处全体生效）、并对 `colors` 逐个克隆，切断引用共享 |

## 3. 不改清单（44 张）

| 范围 | 裁决 |
|---|---|
| DP-050（pinia）、DP-108（vitest）、DP-185（./Pagination.jsx） | 台账记录：离线依赖不可用记 EXT，DP-185 的两处可疑缩进为原卡自带。实读确认：这三张卡里 `pinia`/`vitest` 是**外部库引入**（`import { defineStore } from 'pinia'` 等），`./Pagination.jsx` 是**示意相对导入**（组件间引用示例），离线不可执行属宿主依赖限制，不是卡片逻辑缺陷；DP-185 的缩进不影响语义 → 不改 |
| 其余 41 张设计模式卡（DP-016、017、020、021(已修)、025、026、036、040、047、053、055、057、059、071、072、074、109、110、112、113、114、115、116、117、132、134、135、136、137、140、143、148、149、154、156、158、172、178、183、198、199、203 等） | 逐张实读代码块并与答文核对：抽象工厂的「一族组件」形状与业务层零感知、`createElement` 的 key/ref 剥离与 children 形态、建造者的链式装配与 build 时集中校验（url 必填、非 GET 不许重试）、适配器的三种场景（旧协议转形状、扁平转树、字段归一）、组合模式的叶/容器同接口与 `add` 返回 this 支持链式、桥接的实现维度与抽象维度分离、DOM 事件即发布订阅的三个层次、策略 vs 状态的「选择权在谁」区分、宏命令的失败回滚已执行子命令、容器的单向数据流与不可变更新、Provider/Context 的依赖倒置、render props 的函数作为子props、观察者+命令的操作日志与撤销、策略+工厂+单例的支付网关、策略+职责链的风控规则链、外观+适配器统一埋点、模板方法+策略的数据导出、中介者+观察者的通信中枢、组合+访问者遍历 AST、Repository 仓储分层、缓存代理的 SWR 装饰器、乐观更新与命令模式的回滚队列、事件溯源的操作日志回放、CQRS 的读写分离、容器/服务/三层与 MVC 的关系、主题系统的策略化 token、权限系统的策略+职责链、错误处理的装饰器+策略分类、React 并发调度即优先级队列、懒加载的四种代理、乐观 UI 的命令+备忘录、拖拽吸附的策略链、状态库的 selector 与派生缓存、低代码出码与运行时的取舍、需求到模式的推导、使用规范的强制与引导、Express/Koa 的中间件职责链 —— **均与答文口径自洽、无确定性缺陷** → 不改 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g191.txt` → `touched 1 blocks 1 fails 0`。
- 实抽代码冒烟（`/tmp/tg191.mjs`，从卡片实际代码块抽取执行）：覆盖 DP-021，`ALL OK (1 cards)`。
  - 断言摘要：克隆对象能正常渲染（`渲染 line`）；**改写 `chartPrototype.render` 后 line 与 bar 同步输出新逻辑**（修复前 line 仍走旧逻辑）；`line.colors.push('green')` 不影响 `bar.colors` 与原型自身的 `colors`（引用属性不再共享）。
- 未做全库复扫（由主会话统一执行）。
