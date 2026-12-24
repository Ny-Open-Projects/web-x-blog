# Batch 06 第一遍检查报告
> 审核范围：03-编译与JS超集 / 04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---:|---:|---:|---|
| 1. 深入前端-编译与JS超集-模块化规范演进与Rollup-ESBuild-Rspack选型.md | 1 | 1 | 4 | esbuild `--target=edge11` 命令实跑失败，与文末“代码可运行：是”冲突，需修 |
| 2. 深入前端-编译与JS超集-语言特性的边界与反例.md | 1 | 0 | 3 | 数组迭代器“第一个值没被重复读”与自述读取序列矛盾，需修 |
| 3. 深入前端-React18-Context与状态库的职责边界.md | 2 | 0 | 0 | `useStoreWithSelector` 不存在、内联子树成本归因错误，需修 |
| 4. 深入前端-React18-Context更新的传播面与Provider值稳定性.md | 0 | 0 | 1 | 计数矩阵实跑全量吻合，仅跨篇引用需收敛 |
| 5. 深入前端-React18-Context的消费者传播与memo失效面.md | 1 | 0 | 3 | “memo 包裹消费者=纯浪费应删除”与同文 L328 及实测冲突 |

补充核对：五篇围栏均闭合（``` 计数 28/12/20/6/30，全为偶数）且均有语言标注；均只有 1 个 H1，无标题跳级；仅第 1 篇文末残留模板评分行；未检出跨文件魔数 `1048560`。第 2 篇声明的 `Node v20.20.2` 经 nodejs.org/dist/index.json 核对为真实发布版本，口径成立。第 3 篇 Demo 的隔离断言、第 4 篇五组计数矩阵均按原文结构实跑复现（React 18.2.0 + react-test-renderer 18.2.0），第 4 篇数据全对。

## 逐篇明细

### 1. 深入前端-编译与JS超集-模块化规范演进与Rollup-ESBuild-Rspack选型.md

#### [硬错] `--target=edge11` 的 esbuild 命令无法构建
- 位置：L147-L150（另见 L432、L452）
- 原文：> esbuild app.js --bundle --minify --sourcemap \  / `--target=chrome97,firefox113,safari11,edge11`
- 问题：`edge11`（EdgeHTML）不支持 `const`，esbuild 需要降级该语法但明确不支持，命令直接报错退出；L432 又称“与 … ESBuild 官方文档一致”、L452 称“代码是否可运行：是”，构成自证矛盾。
- 证据/复现：`esbuild@0.28.2`，`printf 'const a=1\n' > app.js; esbuild app.js --bundle --target=chrome97,firefox113,safari11,edge11` 输出 `✘ [ERROR] Transforming const to the configured target environment ("chrome97","edge11","firefox113","safari11") is not supported yet`。逐项单测：`chrome97 / firefox113 / safari11 / edge18` 通过，`edge11 / safari10` 均报同一错误。
- 建议：删掉 `edge11`（改为 `edge16` 以上）或整体换成 `--target=es2018` 一类年份目标，并同步修正 L432/L452 的“可运行”结论。

#### [存疑] “比纯 JS 工具快一个数量级”缺基准
- 位置：L154（L433 自设边界）
- 原文：> **Go 编写，编译成原生二进制**，并行处理，性能比纯 JS 工具快一个数量级。
- 问题：数量级属可证伪数字，文中未给被比对象（Webpack/Rollup/TS 各版本）、样本、机器与测量方式；L433 又声明“不引用未经核对的数字”，前后口径不一致。
- 证据/复现：无法按本文复现；需给出同项目同机器的 `tsc`/`babel` 与 `esbuild` 冷构建耗时，或改为“在转译环节通常有数倍差距”。
- 建议：降级为定性表述，或补一组基准数据（版本、机器、样本量）。

#### [严谨性] CommonJS “值拷贝” 表述在面试标准答案里过度概括
- 位置：L320（另见 L335）
- 原文：> CommonJS 的 `module.exports` 是值拷贝，导出后再改原变量，导入方看不到。
- 问题：只有“重新赋值 `module.exports`”或“导出原始值”才是快照；对导出对象的属性修改对导入方是可见的，笼统说“值拷贝、看不到”会与事实相反。
- 证据/复现：`a.js: exports.foo = 1; setTimeout(() => { exports.foo = 2 }, 0)`，`b.js: const a = require('./a'); log(a.foo) 立即; setTimeout(log(a.foo), 10)`，输出 `immediate: 1` / `later: 2`。
- 建议：改为“导出的是 `module.exports` 当时的对象引用快照：属性修改可见，整体重新赋值或导出原始值后不再同步”。

#### [严谨性] 把 SWC 作为 “ESBuild 的特点 / SWC 插件” 列出
- 位置：L152-L157
- 原文：> **`SWC` 插件**：课时的 SWC（Speedy Web Compiler）配合同属 Rust/Go 高性能路线，常作为 Babel 的替代。
- 问题：SWC 是独立的 Rust 编译器，不是 esbuild 的功能或插件；放在“ESBuild 的特点”列表里会被读成 esbuild 的 SWC 插件。
- 证据/复现：esbuild 官方文档无 SWC 插件机制；esbuild 插件为 JS/Go 接口（`onLoad`/`onResolve` 等）。
- 建议：单独起一行“顺带对比：SWC 是 Rust 实现的另一条高性能路线，常替代 Babel”，与 esbuild 的特点分开。

#### [严谨性] 课时/课堂用语与模板评分行残留
- 位置：L3、L27、L39、L119、L145、L163、L432、L434、L452
- 原文：> 基于新兴构建工具课时的真实内容…；L434 Dart 的 `dart compile`（课时末尾提及）…；L452 相关度：96%。是否需要继续：否。代码是否可运行：是。
- 问题：独立技术文不应出现“课时”这类课堂语境；文末评分行属生产模板残留，且其“代码可运行：是”与本篇硬错冲突。
- 证据/复现：全文关键词检索命中上述 9 行，其中 L452 为唯一模板评分行。
- 建议：改为“本节/演示项目/官方资料”等中性表述，删除 L452 整行。

#### [严谨性] “验证与边界”后挂一条无答案的孤立追问
- 位置：L435
- 原文：> 【追问】依赖预构建之后，第三方库为什么仍然可以被 Tree Shaking 掉
- 问题：该行夹在“验证与边界”与“参考文档”之间，无标题层级、无答案，且与 L425 的问法重复。
- 证据/复现：结构检查显示其不在“面试考点精讲”章节内，答案散在 L425。
- 建议：删除该行，或合并回题目四的【追问】。

### 2. 深入前端-编译与JS超集-语言特性的边界与反例.md

#### [硬错] 数组迭代器“原有的第一个值没有被重复读”与自述读取序列矛盾
- 位置：L86
- 原文：> 容器里先取下一个元素，再往数组头部插入一个值，接下来的两次读取拿到的是 1 与 2，新插入的值被跳过，原有的第一个值没有被重复读。
- 问题：`unshift` 后下标 1 就是原数组第一个元素；既然“接下来的两次读取”拿到 1 与 2，就说明第一个值 1 被读了两次。句子内部结论与数据相反。
- 证据/复现：`arr=[1,2,3]; it=arr[Symbol.iterator](); it.next().value` → `1`；`arr.unshift(0)`；`it.next().value, it.next().value` → `1 2`；`arr` → `[0,1,2,3]`。
- 建议：改为“新插入的值被跳过，第一个值被重复读了一次（1 出现了两次）；这正是遍历中修改数组的危险所在”。

#### [严谨性] 误差与 `Number.EPSILON` 的倍数关系写虚
- 位置：L27
- 原文：> 误差是 5.55 乘十的负十七次方，比 `Number.EPSILON` 的两倍略小
- 问题：差值 5.55e-17 约为 `EPSILON`（2.22e-16）的 1/4、两倍 EPSILON 的 1/8，用“略小”描述差了一个量级关系，容易被误读成临界值。
- 证据/复现：`(0.1+0.2)-0.3 = 5.551115123125783e-17`；`Number.EPSILON = 2.220446049250313e-16`；比值 `0.25`。
- 建议：直接写“约为 `Number.EPSILON` 的四分之一，因此差值小于 `EPSILON` 成立”。

#### [严谨性] 把合法转义 `\x41` 举成“不合法转义”的例子
- 位置：L169
- 原文：> 普通模板字面量里写一个不合法的转义序列是语法错误，但带标签时不会，`String.raw` 能把 `\u{`、`\x41` 这类文本原样返回。
- 问题：`\u{` 确实非法，`\x41` 是合法转义（cooked 为 `A`），只是 raw 保留原样；并列举例会让读者以为 `\x41` 非法。
- 证据/复现：`(s=>s[0])\`\x41\`` → `"A"`；`(s=>s.raw[0])\`\x41\`` → `"\\x41"`；`String.raw\`\u{\`` → `"\\u{"`。
- 建议：非法示例只用 `\u{`、`\u{zz}`；`\x41` 移到“合法转义 raw 仍原样保留”的说明里。

#### [严谨性] “课程仓库 / 其他篇目”残留
- 位置：L15
- 原文：> 没有课程仓库可以引用…模块加载的差异属于其他篇目的内容，这里不涉及。
- 问题：“课程仓库”“其他篇目”是课堂/合集语境，独立成篇时应说明依据来源而非“篇目”关系。
- 证据/复现：全文关键词检索命中该行。
- 建议：改为“本文示例为自建最小复现；模块加载差异不在本文范围”。

### 3. 深入前端-React18-Context与状态库的职责边界.md

#### [硬错] 混合模式代码用了不存在的 `useStoreWithSelector`，且 `useRef` 未导入
- 位置：L252、L265、L278-L285
- 原文：> import { createContext, useContext } from 'react'; … const storeRef = useRef<CartStore>(); … return useStoreWithSelector(store, selector);
- 问题：`useRef` 未在 import 中出现；`useStoreWithSelector` 不是 zustand 的导出，zustand 只导出 `useStore`（带 selector 重载），照抄即 `ReferenceError`/`undefined is not a function`。
- 证据/复现：`zustand@latest` 的 `zustand/react.d.ts` 仅有 `useStore(api)` / `useStore(api, selector)`；运行时 `grep "exports.useStore" node_modules/zustand/react.js` 只有 `exports.useStore = useStore;`，无 `useStoreWithSelector`。
- 建议：改为 `import { createContext, useContext, useRef } from 'react'` + `import { useStore } from 'zustand'` + `return useStore(store, selector)`。

#### [硬错] 内联子树“成本主要来自协调而非渲染”的实际归因错误
- 位置：L160（反例代码在 L144-L158）
- 原文：> `Header`、`Main`、`Footer` 是每次渲染新建的元素，React 会重新协调它们。这里的成本主要来自协调而非渲染。
- 问题：新建元素且非 `memo` 时，子组件函数每次都会重新执行，成本包含渲染本身而不只是协调；此说法会让人以为把子树写在 Provider 内不触发子组件渲染，掩盖真实开销。
- 证据/复现：React 18.2.0 + react-test-renderer，`Page` 内联 `<Header/><Main/>` 并持有 state，反例重渲染时计数：挂载 `1 1`，第 1 次更新 `2 2`，第 2 次更新 `3 3`，即子组件逐次重渲染。
- 建议：改为“子树被重建，子组件会重新执行渲染并参与协调；成本是渲染加协调，只有 `memo` 或稳定元素引用才能跳过”。

### 4. 深入前端-React18-Context更新的传播面与Provider值稳定性.md

#### [严谨性] 纲要与面试答案里的跨篇引用
- 位置：L5、L195
- 原文：> 不重讲 Context 的一般传播机制与 memo 失效原理，那部分属于 React18 章节的既有篇目…；对象被就地修改的设计细节在装配契约篇里已有结论。
- 问题：“既有篇目”“装配契约篇”指向同合集其他文章，独立成篇时读者无法定位，也属于编辑规范禁止的跨篇引用。
- 证据/复现：全文两处命中“篇”，无对应链接或文件说明。
- 建议：删去指向性表述，只保留“本文只统计本组件库两层 Provider 的渲染次数”这类边界声明。

### 5. 深入前端-React18-Context的消费者传播与memo失效面.md

#### [硬错] “memo 包裹消费者=无效、纯浪费应删除”与同文 L328 及实测冲突
- 位置：L226（对照 L203-L204、L328）
- 原文：> | `memo` 包裹消费者 | 无效 | 纯浪费，应删除 |
- 问题：表格把给消费者加 `memo` 断定为无效并要求删除，但同文 L328 明确说“有用，但只对 props 变化起作用”；父级因无关状态重渲染时 `memo` 消费者确实会被挡住，删掉反而增加渲染。属文档自证矛盾 + 实测反证。
- 证据/复现：React 18.2.0 测试渲染器，`ThemeContext` value 固定为 `'light'`，父级无关状态更新 2 次：未 memo 消费者计数 `1 → 3`，memo 消费者 `1 → 1`。
- 建议：表内改为“不解决 Context 广播；仅在 props 通道有效，是否保留取决于父级重渲染频率”。

#### [严谨性] Demo 断言与实跑不符（挂载即打印、切换可能同值）
- 位置：L274（代码 L246-L271）
- 原文：> 点几次切换按钮，控制台只有 `readonly render` 在打印，`toggle render` 一次都不出现。
- 问题：挂载时 `Toggle` 自身会打印一次 `toggle render`；且 `setTheme(Math.random() > 0.5 ? ...)` 有一半概率写入与原值相同的主题，React 会 bail out，此时点击后一条日志都不打，演示不稳定。
- 证据/复现：同一棵树实跑，挂载日志 `["readonly:light","toggle"]`；连续 6 次点击的日志依次为 `[]`、`[]`、`["readonly:dark"]`、`[]`、`["readonly:light"]`、`[]`。
- 建议：改为“挂载后 `toggle render` 只出现一次；此后每次真正改变主题，只有 `readonly render` 新增”，并把切换值改为确定性的 `dark/light` 交替。

#### [严谨性] 失效面三示例的 `ThemeProvider` 用法与本文签名不一致
- 位置：L153-L159（签名见 L137）
- 原文：> `<ThemeProvider value={value}>` `<ExpensiveTree />`
- 问题：本文 `ThemeProvider` 的入参是 `theme`，不是 `value`；示例里的 `value` 也未定义，读者照抄会拿到 `undefined` 主题或直接报错。
- 证据/复现：L137 定义 `ThemeProvider({ theme, children, inherit = true }: ThemeProviderProps)`，与 L155 的 `value={value}` 冲突。
- 建议：改为 `<ThemeProvider theme={theme}>` 并补出 `theme` 的声明。

#### [严谨性] 课堂用语残留
- 位置：L83、L170
- 原文：> 课堂上的评价很直接…；课堂里反复强调的一点…
- 问题：“课堂”属课程语境，不符合独立技术文口径。
- 证据/复现：全文关键词检索命中这两行。
- 建议：改为“实践中的结论是……”“常见建议是……”。
