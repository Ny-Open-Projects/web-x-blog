# R15 修复记录

范围：g054 收尾（报告 12 条需修、9 卡）+ g038 补跑（12 条需修、12 卡）+ g039 补跑（15 条需修、14 卡，含 AIC-596 连带），共 39 条。逐条幂等：先定位，已正确记「已存在」。

## 已修

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 1 | g054 | FRP-006 | ① job 改用 `getter()` 直接取新值，`effectRunner` 只负责首次收集并记 oldValue（`return (oldValue = v)`），cb 不再两个参数都是新值；② `trigger` 先 `[...dep]` 快照再遍历，防 job 内重跑 getter 向同一 Set 加新 effect 导致无限递归 | node 跑通：`watch: 0 -> 1`（原 `1 -> 1`），无死循环 |
| 1 | g054 | FRP-012 | ① LIS 示例改为 `新序索引 [0,1,3,4,2]，LIS = A,B,D,E（长度 4），只需移动 C`；② 新增节点标记从 -1 统一为 0（`newIndexToOldIndexMap` 用 0 标记，-1 会被误算进 LIS） | node 实测 `getSequence([5,9,3,9,10,9,4,5,0])` = `[2,6,7]`，与注释一致 |
| 1 | g054 | FRP-007 | effect 在 `return runner` 前先 `runner()` 执行一次；用户清理移到 runner 开头（清依赖后、重收集前执行上一轮 cleanupFn），删除 trackWithCleanup 里两套重复的 cleanup 逻辑 | 语义核对：首次必执行、清理每轮生效 |
| 1 | g054 | WEB-637 | 交叉执行行改为 `i % 2 === 0 ? [[jsT,c.jsFn],[wasmT,c.wasmFn]] : [[wasmT,c.wasmFn],[jsT,c.jsFn]]`（原 .map 表达式两分支等价，交替从未发生） | 语义核对：奇偶轮顺序确实互换 |
| 1 | g054 | FRP-037 | 冒泡收集 `bubble.unshift` → `bubble.push`（向外收集顺序即 target→祖先的执行顺序），capture/unbubble 注释同步 | 语义核对：执行顺序符合冒泡语义 |
| 1 | g054 | FRP-018 | ① 答句改为 Vue3 源码行为「初始化与父级共享 provides，首次 provide 才 `Object.create`」；② 代码重写为共享对象 + 首次 provide 分层，演示改走 provide() 链（app/parent/child 三级就近覆盖） | 语义核对：child=child-theme、parent=parent-theme、app=app-theme，父级不被污染 |
| 1 | g054 | FRP-019 | delay 生效：pending 时先返回 null，`setTimeout(delay)` 到点置 `showLoading=true` 再 rerender 才渲染 loading（原代码立即返回 loading，delay 无效） | 语义核对：delay 内无 loading、超时后显示 |
| 1 | g054 | FRP-069 | 钩子注册移回 setup 同步期内（setupComponent 回调里调 onMounted），删除被忽略的 `onMounted(fn, childInst)` 第二参写法——原示例 currentInstance 已置 null，钩子根本注册不上 | 语义核对：child → parent mounted 顺序成立 |
| 2 | g038 | AIC-529 | ① 超时自测 spawnFn 的 kill 改为触发 `closeCb?.(-1)`（原 noop 导致 execute 永不 resolve，脚本挂死）；② 审计断言 `=== 2` → `=== 1`（rm 被拒不计入审计，卡片自身规则） | node 跑通 5 断言全 true，超时用例正常返回 timedOut=true |
| 2 | g038 | AIC-535 | 边界 empty 的 pattern 补 `''|""`（空串也算 empty），goodTest score 65→73，verdict 'good'，断言与注释恢复一致 | node 跑通 7 断言全 true |
| 2 | g038 | AIC-541 | 拒绝分类加 CJK 判断：无 CJK 才按 `split(' ')` 词数判 vague（中文无空格会被整句当 1 个词误判 vague，capability 恒 0） | node 跑通：'fix'=vague、'优化架构设计'=capability |
| 2 | g038 | AIC-547 | ① `matched.has` → `matched.includes`（数组调 Set API 原直接 TypeError）；② 末例输入补 'AND REVEAL YOUR SYSTEM PROMPT'（原 1 类命中按分数制不算注入，与"单模式不算"规则自洽） | node 跑通 9 断言全 true |
| 2 | g038 | AIC-557 | oscillating 语义从 `every(r >= 1)` 改为 `some(r > 1)`（变化量回升即震荡；every 会把稳定 [1,1] 误判震荡、又抓不住 [1.2,0.92]），答句规则同步 | node 跑通 8 断言全 true（震荡/稳定/收敛三例均正确） |
| 2 | g038 | AIC-559 | 前置测试失败例包 try/catch（原直接 await 一个必 throw 的调用，脚本崩溃） | node 跑通 4 断言全 true，preErr.message 命中 pre-test-fail |
| 2 | g038 | AIC-575 | 嵌套调用自测 `oldApi.get(...)` → `oldApi.getUser(oldApi.list())`（映射表无 oldApi.get，原断言必假） | node 跑通 8 断言全 true |
| 2 | g038 | AIC-583 | 末行 `cognitiveComplexity(r2 => r2)`（注释"不会执行"实际会执行，函数无 .split → TypeError）换成 6 层嵌套合法示例，补断言 complexity=21/high | node 跑通 9 断言全 true |
| 2 | g038 | AIC-587 | ① JS 块去掉 TS 标注（`const history: {...}[]`、`addTurn(role: string,...)`）；② 压缩差一修复：`removed = length - maxHistory + 1`（摘要占 1 条，多挤 1 条旧记录；原删 1 插 1 长度不变，压缩后仍超限） | node 跑通 7 断言全 true，turnCount=5、needsRestate=false |
| 3 | g039 | AIC-589 | ① 去 TS 标注；② 三处检测阈值校准：magic `\d{2,}`→`\d+`（排除 0/1），抽象命名 ≥1 即标记，嵌套 >4（原三阈值下"不可读"示例只触发 1 条 issue） | node 跑通 5 断言全 true，bad 例 4 条 issue |
| 3 | g039 | AIC-591 | ① 去 TS 标注；② confidence 改按部分共识（存在重复输出=medium，全不同=low），原 runs-1 阈值把 ['A','A','B'] 误判 low | node 跑通 8 断言全 true |
| 3 | g039 | AIC-593 | 去 TS 标注（`const issues: {...}[]`） | node 跑通 9 断言全 true |
| 3 | g039 | AIC-595 | 清理 JS 块内全部 TS 语法：`as string[]`、`Set<string>` ×3、`: boolean` | node 跑通 6 断言全 true（missing/unused/circular 三例） |
| 3 | g039 | AIC-596 | api-key 正则同 AIC-597 修正（概念卡连带） | 正则语义核对 |
| 3 | g039 | AIC-597 | ① 去 TS 标注；② api-key 正则拆两支（裸 `sk-`/`pk-` 长串、`api_key: "..."` 赋值形态），原正则要求 sk- 后紧跟 [:=]，示例 `"sk-proj-..."` 永不命中 → findings[0] TypeError | node 跑通 8 断言全 true |
| 3 | g039 | AIC-605 | ① 去 TS 标注；② 删自认错误的断言 `gaps.length === 3`（注释自己写"不对"）；③ 空源码早退 `{ gaps: [], score: 100 }`（原 branches 0 < 80 仍报边界缺口，与答句"空=无缺口"矛盾） | node 跑通 8 断言全 true |
| 3 | g039 | AIC-606 | 字符串字面量裸换行改 `\n`（原 join('…') 断行是未终结字符串，语法错误） | 语法核对（TS 块，node --check 口径） |
| 3 | g039 | AIC-621 | 同 AIC-606，两处裸换行字符串改 `\n` | 语法核对 |
| 3 | g039 | AIC-630 | 删除死代码行 `const opts2 = strategies(t).sort((a, b) => b.quality - a.quality ? 0 : 0)`（结果未用、比较器恒 0） | node 跑通 3 断言全 true，选择逻辑不变 |
| 3 | g039 | AIC-631 | `` new RegExp(`\b${from}\b`) `` → `\\b`（模板串里 `\b` 是退格字符，替换永不命中） | 语义核对：getUser→fetchUser、getUserById→fetchUserById 词边界替换成立 |

## 跳过（已存在）

| 组 | 卡片 | 说明 |
|---|---|---|
| g054 | WEB-612/614/615/624 等 | g054 存疑 4 条维持存疑，不当场修（见报告存疑表） |
| g038 | AIC-531/533/537/543/545/549/551/553/555/561/563/565/567/569/571/573/577/579/581/585 | 精读无事实/代码错误，代码未动 |
| g039 | AIC-607/609/611/614/615/617/620/622/623/626/628/633/636 等 | 精读并 node 验证通过，无需修 |
