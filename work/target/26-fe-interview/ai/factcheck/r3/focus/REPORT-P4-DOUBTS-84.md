# REPORT-P4-DOUBTS-84：P4 存疑逐条裁决 第八十四批（g161）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g161 共 **12 条**存疑行，对应 **15 张**卡片（首行「JS-130 / JS-131 / JS-169 / JS-204」为合并写法；末行「本组题面」为题面级条目）；组文件 `groups/g161.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 9 张**（JS-206、JS-220、JS-230、JS-156、JS-159、JS-322、JS-351、JS-352、JS-357）；**不改 5 张**（JS-130、JS-131、JS-169、JS-204，以及本组题面）。
- 台账首条标注「工具限制」：JS-130/131/169/204 的代码块含顶层动态 import / `import.meta` / `BroadcastChannel` / `fetch`，离线沙箱跑不起来。实读确认这四张卡的**代码逻辑本身无误**（其余部分均为注释），不因工具限制改题面。

## 2. 修复清单（9 张）

| 卡片 | 修复点 |
|---|---|
| JS-206 | 答文称「理解 co = 理解 await 的运行时语义」，但驱动器在 yield 出去的 Promise 被拒绝时**直接 reject 整体**、不 `gen.throw` 回生成器 —— 生成器里的 `try/catch` 接不住，`await` 的运行时语义（拒绝要抛回 async 函数体内）并不成立。改为驱动器的失败分支走 `g.throw(err)`：拒绝先抛回生成器，生成器自己 `try/catch` 接住并可返回新值；生成器没接住才冒到最外层 reject。同步抛出与未捕获拒绝两条路径行为不变 |
| JS-220 | 答文与代码口径不一致：答文手机号写 `/^1\d{10}$/`（`12345678901` 放行）而代码是 `^1[3-9]\d{9}$`（拒绝）；答文千分位写 `(?<=\d)(?=(\d{3})+$)`，带小数时一个逗号都不插。统一到代码这一版更严的口径，并在注释中写明为何不用答文那版（`(?!\d)` 才能把小数尾巴排除） |
| JS-230 | 同一作用域里两个 `function remove(row)`，后者覆盖前者 → ❌ 版是**死代码**，读者看不到「错在哪」的运行效果，示例失去演示价值。改名为 `removeKeepingNode` / `removeKeepingSnapshot`，反例与正解各自可独立调用 |
| JS-156 | `isValid('')` 返回 true（空串是合法空括号序列），但答文未说明；表单校验语境下空输入应判「未填」而非「合法」。补 `allowEmpty` 参数区分两种口径，默认按表单口径判非法，并在注释中说明空串的数学含义 |
| JS-159 | `shallowEqual(null, {a:1})` 会抛 TypeError —— `typeof null === 'object'`，不特判就会走到 `Object.keys(null)`。补 null/undefined 显式判定后返回 false（非对象比较）；其余浅比较语义不变 |
| JS-322 | 答文的核心场景就是「Long ID 字符串还原为 BigInt」，但还原出来的 BigInt **不能直接再 `JSON.stringify`**（抛 `TypeError: Do not know how to serialize a BigInt`），答文未提 → 照做必然炸。补 BigInt 的 `toJSON` 配套方案（用 `Object(BigInt)` 包装对象承载 `toJSON`，BigInt 是原始值挂不了属性），并补注裸 BigInt 直接 stringify 会抛错 |
| JS-351 | 「正解」的复用缓冲 `buf` 按**建帧时的点数**分配，点数变多之后 `buf[i]` 是 `undefined`，`buf[i].x = ...` 直接崩 —— 而点数变化在数据流场景很常见，正解反而比反模式更容易崩。补按需扩容（点数变多时 push 新槽位） |
| JS-352 | 只按 `\n` 切行，**CRLF 文件的行尾会残留 `\r`**（Windows 导出的 CSV 极常见），字段值被污染。改为 `split(/\r?\n/)`，同时兼容 LF 与 CRLF |
| JS-357 | 答文「实现细节」明确列了「rAF 取消（下一帧无 pending 不排）、**卸载清理**」，但代码**没有任何取消入口** —— 组件卸载时已排的那一帧仍会执行、handler 仍被调用。补 `cancel()` 入口：清空 pending 并 `cancelAnimationFrame` 撤销已排帧 |

## 3. 不改清单（6 条）

| 卡片 | 裁决 |
|---|---|
| JS-130 | 存疑点为「顶层就调用动态 import、import.meta、BroadcastChannel、fetch，离线沙箱里跑不了，实跑器记 ERR 2、EXT 2；代码核对无误，行为靠替身断言」。实读确认：卡内代码主体是**注释形式**的模块示例（config.mjs / main.mjs 的顶层 await 与解法），实际可执行部分只有 `boot()` 里的 `await import(...)`，其语义（等整个模块图求值）与答文一致；跑不起来是**宿主能力限制**（无网络/无 ESM 解析环境），不是卡内缺陷 → 不改 |
| JS-131 | 同上（合并行）：顶层动态 `import()` / `import.meta` 依赖运行环境，卡内逻辑核对无误 → 不改 |
| JS-169 | 同上（合并行）：`BroadcastChannel` / `fetch` 依赖宿主，卡内逻辑核对无误 → 不改 |
| JS-204 | 同上（合并行）：宿主能力限制，卡内逻辑核对无误 → 不改 |
| 本组题面 | 存疑点为「题面含破折号 33 张；跨卡引用 0 处。三张卡的代码块后面留着章节标题（JS-146「二十一、手写轮子压轴」、JS-159「二十三、DOM 与事件深入」、JS-165「二十四、浏览器 API 编程」），归到收尾的尾部章节残留清理」。核查：本组**跨卡引用为 0**，无悬空引用问题；章节标题残留属**全库尾部章节残留清理**事项（涉及 g131/g151/g156 等其他批次的卡，不在本批 9 张范围内）→ 本批不改，列入主会话待议 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g161.txt` → `touched 9 blocks 9 fails 0`。
- 实抽代码冒烟（`/tmp/tg161.mjs`，从卡片实际代码块抽取执行）：覆盖 9 张改动卡，`ALL OK (9 cards)`。
  - 断言摘要：JS-206 正常路径求和 3、**yield 的 Promise 被拒绝时抛回生成器并被自身 try/catch 接住**、未接住则冒到外层 reject、同步抛错同样 reject；JS-220 千分位 `1234567 → 1,234,567`、**带小数 `1234567.89 → 1,234,567.89`**、手机号 `12345678901` 被拒 / `13800138000` 与 `19999999999` 放行；JS-230 反例与正解**各自可独立调用**（同名覆盖已消除）；JS-156 括号校验各用例正确、**空串默认判非法**、`allowEmpty:true` 时按空序列处理；JS-159 浅比较语义不变、**null/undefined 与对象比较不抛 TypeError**；JS-322 BigInt 还原正确、裸 BigInt stringify 抛 TypeError、**包装后 stringify 正常输出且精度不丢**；JS-351 缓冲复用正确、**点数变多时自动扩容且不崩**；JS-352 CRLF 流式切分得到 3 行且**行尾无残留 `\r`**、末行无换行符也被处理；JS-357 同帧多次事件只排一个 rAF、默认只保留最后值、`keepAll` 交付全部事件、**`cancel()` 调用 cancelAnimationFrame 并移除已排帧**。
- 未做全库复扫（由主会话统一执行）。
