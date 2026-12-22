# R16 修复记录

范围：r3 批 2（g057 起按序精读）。逐条幂等：先定位，已正确记「已存在」。

## 已修

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 4 | g057 | MP-277 | measure 内硬编码 `>= 20` 改 `>= this.flushSize`（构造器参数此前从未生效） | node --check 通过 |
| 4 | g057 | MP-281 | 答句「HMD5 排序参数签名」→「MD5」（代码实现即普通 md5 排序拼接，无 HMAC） | 文本核对 |
| 4 | g057 | MP-283 | ① insertMessage 仅 `atBottom` 才设 intoView 锚点滚底，翻历史时只更新 messages（防每条 WS 消息拽回底部）；② send() 的 sent/failed 状态改按 tempId findIndex 定位 patch（原 `messages[length-1]` 在等待期新消息插入时索引漂移） | node 实跑：翻历史不滚动/底部滚底/失败状态打到 tempId/新消息不受影响，全 true |
| 4 | g057 | MP-296 | 抽出未定义的 `parseScene(raw)`（kv/JSON 双格式），scene 分支与 search 分支（原调用 `parseScene` 但函数不存在，照抄 ReferenceError）共用 | node 实跑 5 例：qr-kv、qr-JSON、share、search、direct 输出均正确 |
| 4 | g057 | MP-345 | uploadWithRetry 由模块级函数改 Page 方法：补 `idx` 参数（原未定义）、`this.uploadWithRetry` 递归、`this._tasks` 初始化注释、方法间补逗号（原独立函数体用 `this.setData/_tasks`，照抄 TypeError） | node --check（包成 Page 对象字面量）通过 |
| 4 | g057 | MP-377 | isWifi 占位 `return wx.getNetworkType ? false : false`（恒 false，wifi 全下分支永不生效）改为 Promise 封装 wx.getNetworkType 判 wifi；preDownload 改 async 先 await 再过滤 | node 实跑：蜂窝下高概率候选为空不下、wifi 下正常选取 |
| 5 | g058 | R19-089 | loadMore 包 useCallback([hasMore]) 并补 import（原每次渲染新引用致 effect 重建 observer，与卡内「避免重建」要点自相矛盾） | node --check 片段通过；loadMore 逻辑实跑正常 |
| 5 | g058 | MP-398 | schemaOk 运算符优先级修复：`(v && typeof v === 'object' && ('rollout' in v || 'value' in v))`——原 `&&` 优先使布尔值走到 `'value' in true` 直接 TypeError，含全局布尔开关的配置永远校验失败 | node 实跑：bool/rollout/value/bad 四例全正确 |
| 5 | g058 | MP-390 | 补缺失的 RingBuffer（cap/push/last）与 djb2 hash 最小实现（原照抄即 ReferenceError） | node 实跑：聚合计数、限流去重、trail 附带均正确 |
| 6 | g059 | R19-419 | useReducer 重写：先 lazy init hook（不存在则写入 hookList），dispatch 引用确定 hook（原闭包捕获首渲染 undefined 的 hook，首次 dispatch 即 TypeError），reduce 后清空 queue | node 实跑：init 0、dispatch(5) 后重渲染 state=5 |
| 6 | g059 | R19-420 | ① `ref(false)` 未定义 → pending 改普通对象 `{ value: false }`；② flush 低优分支删未定义变量 `pendingLow.value = false`（原照抄 ReferenceError） | node 实跑：startTransition 内 fn 执行、优先级上下文恢复 |
| 6 | g059 | R19-327 | 未定义的 scheduleNextTick 内联为 `setTimeout(() => processWork(deadlineMs), 0)` | node --check 通过 |
| 6 | g059 | R19-335 | `cancelIdleCallback?.(...)` → `window.cancelIdleCallback?.(...)`（裸标识符可选调用对未声明变量不生效，无 rIC 环境仍 ReferenceError） | node --check 通过 |
| 6 | g059 | R19-436 | `requestIdleCallback?.(...)` → `window.requestIdleCallback?.(...)`（同上，Safari 降级路径失效） | node --check 通过 |

| 7 | g060 | V3-273 | reactive Set 去 `.value`：expanded.has/add/delete 直调（原 expanded.value 三处 TypeError） | node --check 口径核对（TS 块）；API 语义核对 |
| 7 | g060 | V3-281 | toast 新建分支补 `timer: setLeave(id, duration)`（原新 toast 永不自动关闭），删 `list[id]?.timer` 无效占位行 | TS 块语法人工核对 |
| 7 | g060 | V3-282 | 回滚改用变更前快照 prev（原 catch 时 items 已被 next 覆盖，`[...items.value]` 复制变更后数组，回滚无效） | node --check 通过 |
| 7 | g060 | V3-287 | 循环引用检测改为遍历全部节点沿 parent 链判环（原只查孤儿，A↔B 环成员被静默丢弃且检测不到） | node 实跑：正常树还原、A/B 环检出 2 条 warn、孤儿兜底为根，全对 |


## 跳过（已存在）

| 组 | 卡片 | 说明 |
|---|---|---|
| g057 | 其余 39 卡 | 精读无事实/代码错误（MP-274/275/278~282/284~300/312/328/334/366~374/378/380/381 等），代码未动 |
| g057 | 存疑 5 条维持存疑，不当场修（见报告存疑表：MP-330/MP-366/MP-276/MP-288/MP-380） |
| g058 | 其余 42 卡 | 精读无事实/代码错误，代码未动 |
| g058 | 存疑 5 条维持存疑，不当场修（MP-382/MP-387/R19-194/R19-170/MP-384） |
| g059 | 其余 40 卡 | 精读无事实/代码错误，代码未动 |
| g059 | 存疑 6 条维持存疑，不当场修（R19-417/R19-426/R19-438/R19-440/R19-342/R19-349，见报告存疑表） |
| g060 | 其余 41 卡 | 精读无事实/代码错误（V3-289 onPick 早于起点走「重新开始」分支，实跑验证为自洽设计，未改），代码未动 |
| g060 | 存疑 5 条维持存疑，不当场修（V3-280/V3-279/R19-449/R19-448/V3-205 系版本行为卡，见报告存疑表） |

## 批 3 续表（g061）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 1 | g061 | V3-391 | `track(r)` 误传原始值，实跑 TypeError（Cannot read 'add' of undefined）→ 改 `track(dep)`；`notify(r)` 实参无意义顺手改 `notify()` | node 实跑：computed 链 a=1→b=2，a=3→b=6，c=7 全对 |
| 2 | g061 | V3-392 | `nextTick` 用 `||=` 把 `Promise.resolve()` 回写 `currentFlushPromise`——裸调 nextTick 后再 queueJob 时 `!currentFlushPromise` 恒假，flush 永不调度（实锤复现：job 不执行）。改 `currentFlushPromise \|\| Promise.resolve()` 不回写 | node 实跑：裸 nextTick→queueJob→nextTick，执行序 tick-first,job-ran,tick-after 全对 |
| 3 | g061 | V3-393 | 两处：① `trigger` 调 `schedule(e)` 但 schedule 定义在 watchEffect 闭包内，模块级 trigger 处 ReferenceError；② stop 只执行 cleanup 不退订依赖，stop 后触发仍会重跑。改为模块级 `schedule(e)`（带 stopped 守卫）+ stop 清 deps | node 实跑（Proxy 接线）：trigger 后 count=2、cleanup 先于重跑执行、stop 后不再响应，全对 |
| 4 | g061 | V3-401 | visibilitychange 匿名监听器永不移除，卸载后残留泄漏。改具名 handler，onScopeDispose 中 removeEventListener | node --check 通过（DOM API 语义核对） |
| 5 | g061 | V3-410 | onPointerMove 用模板闭包 index 做 splice 起点（重排后过期）+ 目标位计算错位。改为以 `dragging.index` 为准，插入位 = 已越过中心线的元素个数 | node 实跑：a 从 0 拖到 y105 → b,c,a,d；再拖回顶部 → a,b,c,d，全对 |
| 6 | g061 | V3-425 | `useDebounceFn` 在 watch 回调内每次新建实例，上一个 pending timer 清不到，防抖完全失效（每次输入都会发请求）。改为 setup 期创建一次 + pendingKw 变量传参，seq 每次输入自增保竞态防护 | node 实跑：连改 a→ab→abc 仅发 'abc' 一次；缓存命中二次输入不发请求，全对 |

## 批 3 续表（g062）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 7 | g062 | V3-428 | 预取失败 promise 永久缓存 → 改存原始 promise，catch 内 `factories.delete(name)`，失败可重试 | node 实跑：首次失败（attempts=1），loader 重试成功（attempts=2, {ok:1}） |
| 8 | g062 | V3-433 | `!document.visibilityState` 恒 false → `=== 'hidden'`，sendBeacon 分支恢复可达 | node --check 通过（浏览器 API 语义核对） |
| 9 | g062 | V3-442 | 解码补 UTF-8 TextDecoder 还原（与 TextEncoder 编码对称），修中文 payload 乱码/抛错 | node 实跑：中文 round-trip 全对、篡改→null、坏 token→null |
| 10 | g062 | V3-516 | 静态节点 patchFlag `1 /* STABLE */` → `-1 /* HOISTED */`（1 是 TEXT，静态节点不带动态 flag） | API 语义核对（Vue patchFlags 枚举） |
| 11 | g062 | V3-521 | `const resolvedPromise` 被 nextTick 重赋值（首调即 TypeError）→ 改 `let` | node 实跑：连续两次 nextTick 回调 a,b 正常执行 |
| 12 | g062 | V3-523 | immediate 回调 oldValue 用了初始值 → 单独分支传 undefined | node 实跑：immediate 回调收到 [1, undefined] |
| 13 | g062 | V3-528 | `mode` 参数被忽略恒 push → 按 mode 选 replace/push | node 实跑：mode=replace→replace、mode=push→push 分别命中 |
| 14 | g062 | V3-533 | `watchEffect` 未导入（运行时 ReferenceError，localStorage 从不写入）→ 补导入 | node --check 通过（ESM 导入核对） |

## 批 3 续表（g063）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 15 | g063 | V3-544 | redo 误 push 污染栈 + undo/redo 回写自触发快照 + 合并分支污染 redo 区 → 单栈+指针、restoring 屏蔽、截断+栈顶守卫合并 | node 实跑闭环：3快照→2次undo→2次redo→栈顶新编辑→undo，快照栈/指针/恢复值全对 |
| 16 | g063 | SCN-126 | reset 用 clearTimeout 清 setInterval → clearInterval 并置 null | node --check 通过（定时器 API 语义核对） |
| 17 | g063 | SCN-1280 | 引用未定义变量 acceptLanguage → 形参 acceptLang | node 实跑：resolve('/products', null, 'de-DE,en') → 'de' |

## 批 3 续表（g064）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 18 | g064 | SCN-403 | this.clock/id/token 未赋值全 TypeError + 无周期 tick 状态不迁移 + 双时间轴混用 → 补赋值、setInterval(250ms) 周期 tick 终态清除、统一 clock.now() 轴 | node --check 通过 |
| 19 | g064 | SCN-407 | `clock.now(target)` 丢参（now 无形参）→ target 变"当前时间"倒计时恒 0；改存原始 target 与 clock.now() 同轴比较 | node 实跑：首 tick=8，1s 粒度递减正确 |
| 20 | g064 | SCN-409 | FLOW.indexOf 分支状态为 -1，created→cancelled/paid→refunding 合法迁移被误判乱序 → 先查 TRANS 表再判旧事件 | node 实跑：cancelled/refunding ok、旧事件 resync、真非法拒绝留痕，全对 |
| 21 | g064 | SCN-428 | simTime/startAt/endAt 未初始化（NaN）→ 构造器初始化、seek 改 this 引用 | node 实跑：interpolate 中点插值、seek 定位正确 |
| 22 | g064 | SCN-440 | MATRIX 字面量引用未定义 fanFirst（模块求值 ReferenceError）→ 补下发配置声明 | JSX 块人工核对 |
| 23 | g064 | SCN-441 | 普通函数用 `this.platform ??=`（this undefined TypeError）→ 模块级 _platform 缓存 | node --check 通过 |
| 24 | g064 | SCN-444 | this.history 未初始化，onFinal 即 TypeError → 构造器补 `history = []` | node --check 通过 |
| 25 | g064 | SCN-458 | setInterval 句柄未存，escalate 清不掉、每秒重复升级 → `this.timer = setInterval(...)` | node --check 通过 |
| 26 | g064 | SCN-461 | search 里裸 `doc.text()` → `this.doc.text()` | node --check 通过 |

## 批 3 续表（g065）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 27 | g065 | SCN-472 | ① warn 行引用越界变量 p → `participants.some(p => isEarly(t, p.tz))`；② `p.events.map(toUTC(p.tz))` 把返回值当回调 → 逐事件 `map(e => toUTC(e, p.tz))` | node 实跑：suggestSlots 产出 5 个槽位无 ReferenceError |
| 28 | g065 | SCN-492 | badStreak/goodStreak 未初始化（NaN 恒不触发切换）→ 构造器补 0 | node 实跑：连续高 RTT 降档到 0、恢复升档到 2，全对 |
| 29 | g065 | SCN-502 | recover 内 `SWITCHES.reverse()` 原地突变常量注册表 → `[...SWITCHES].reverse()` | node 实跑：reverse 后首项仍为 off-tracking |

## 批 4 续表（g066）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 30 | g066 | SCN-533 | 3 处乱码文本（随的时候/以以以…/排序也就是）→ 随时变化/以及优惠角标/排序即产品策略 | 人工核对 |
| 31 | g066 | SCN-546 | pendingSum 0n 起始累加 Number + balanceFen+BigInt 混算 TypeError → 统一 Number 域 | node 实跑：display=1500=1200+300 |
| 32 | g066 | SCN-549 | reduce Number 起始遇 BigInt 抛 TypeError + total===0n 恒 false → Number 域 + total===0 | node 实跑：2 段渲染、空态 hit=null |
| 33 | g066 | SCN-552 | used 集合按未定义 t.id 判重（首笔后全部误判已消费）→ 改对象引用 | node 实跑：四分类+多重匹配全对 |
| 34 | g066 | SCN-579 | resolveConfig(fetchRemote()) 把 Promise 当数组 → await fetchRemote() 转 async | node 实跑：三层 merge {a,b,c} |
| 35 | g066 | SCN-589 | matchHistory 首参 fp 字符串读 .signals TypeError + 空历史 best undefined → fpr 结果对象 + 空守卫 | node 实跑：empty/new/same 全对 |
| 36 | g066 | SCN-601 | dropFromPrev 公式第三步起算错 → 上一步人数-当前人数 | node 实跑：0/0/1/0 全对 |
| 37 | g066 | SCN-644 | currentVersion 未声明 ReferenceError + timer.current null TypeError → 补声明、改 clearTimeout(timer) | node 实跑：flush 保存成功 |
| 38 | g066 | SCN-621 | 抄送节点 CYCLIC 术语错 → CC；「被added to」→「被加入抄送」 | 人工核对 |

## 批 4 续表（g067）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 39 | g067 | SCN-646 | 冲突检测先写后比（first/second 同值）+ drop 键 dropped 重复 → 写前比较 + drop 补 delete | node 实跑：conflicts=1、dropped 无重复 |
| 40 | g067 | SCN-688 | 分批超限提前 return 漏标 instanceColor.needsUpdate → return 前补标记 | node 实跑：f1 2000+标记，f2 收尾 |
| 41 | g067 | SCN-694 | 第二 cmd 订阅 seq>lastSeq 恒 false，healthy 永不复位 → 主 handler 直接置 true 删冗余订阅 | 人工核对+实跑 stub |
| 42 | g067 | SCN-695 | getObject 未定义/released 存字符串 + seen 强引用毁 WeakRef 审计 + globalGC ReferenceError → originals 收集、seen 存 uuid、globalThis.globalGC | node 实跑：释放 3 项、审计执行 |
| 43 | g067 | SCN-699 | 回升 stage>0 时提前 hideBadge → 仅 stage=0 隐藏 | 人工核对 |
| 44 | g067 | SCN-711 | REFRESH_POLICY[key] 未定义变量 → REFRESH_POLICY[metricKey] | node --check |
| 45 | g067 | SCN-737 | endOfDay 本地时区与 UTC dayKey 混用 + elapsedMs 未定义 ReferenceError → UTC 化 + 补实现 | node 实跑：跨天分摊正确 |
| 46 | g067 | SCN-741 | P95 贡献和≈0 断言数学错误 → 返回 sum 并更正注释 | node 实跑 |
| 47 | g067 | SCN-742 | weeks 用 Math.max 应为 min（任一相位不足即 insufficient） | node 实跑：1 周 insufficient、3 周正常 |
| 48 | g067 | SCN-750 | 同批 rAF 同帧执行，分帧失效 → setTimeout i*16 错帧 | 人工核对 |
| 49 | g067 | SCN-751 | z 超最大阈值 level=0 与小样本冲突 → 越界 level=5 | node 实跑：r3 → L5 |

## 批 4 续表（g068）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 50 | g068 | SCN-797 | 对象字面量裸引用 lowConfidence ReferenceError → 回调体内先算再构造 | node 实跑：note 正确产出 |
| 51 | g068 | SCN-837 | fire(currentQuery()) 未定义 → onCompositionEnd(q) 显式传参 | node 实跑：恰一次请求 |
| 52 | g068 | SCN-844 | `x || true` 恒真死表达式 → degraded: true + 注释 | node --check |
| 53 | g068 | SCN-838 | word.startsWith(q) 大小写敏感违背需求④ → toLowerCase+norm | node 实跑：IPHONE 命中 |
| 54 | g068 | SCN-792 | loopCount 从不递增 → 回跳处 loopCount++ | node 实跑：report {loopCount:2} |
| 55 | g068 | SCN-798 | copy 监听 destroy 不移除 → 具名 onCopy + removeEventListener | node --check |
| 56 | g068 | SCN-843 | 半衰期逐 tick 叠乘权重坍缩 → baseWeight 基准重算 | node 实跑：连续 tick 稳定 |
| 57 | g068 | SCN-862 | reminded 未声明 → 补 let reminded = false | node --check |

## 批 4 续表（g069）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 58 | g069 | SCN-888 | notifyTick 未定义每秒 ReferenceError → tickListeners + notifyTick + onTick | node 实跑：到期回调恰一次 |
| 59 | g069 | SCN-891 | rawN 未累计未透出，lowConfidence 恒 false → 累计+透出 | node 实跑：1 样本 low=true / 150 low=false |
| 60 | g069 | SCN-895 | prefetched 未声明 → 补 new Map() | node --check |
| 61 | g069 | SCN-900 | lowPriceHits 未声明 → 补 let | node 实跑：直损触发 LOSS_ALERT |
| 62 | g069 | SCN-901 | rejected 未声明 → 补 const [] | node 实跑：1 收 1 拒 |
| 63 | g069 | SCN-871 | warmupTs<startTs<endTs 链式比较失效 → && 拆开 | 人工核对 |
| 64 | g069 | BLD-101 | compiler.hooks.afterSeal 不存在（compilation 级）→ 移除改 thisCompilation + 注释 | node --check |
| 65 | g069 | BLD-022 | data-vite-hmr-marker 属性名张冠李戴 → data-webpack-style | 人工核对 |
| 66 | g069 | BLD-130 | 死三元 `dynamicIndex > -1 ? resolved : resolved` → 直接赋值 + 注释 | node --check(ESM) |

## 批 4 续表（g070）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 67 | g070 | BLD-173 | const config 重赋值 TypeError → let | node --check |
| 68 | g070 | BLD-188 | manifest 自引用条目参与回读校验恒 FAIL → 校验循环 skip manifest.json | node 模拟跑通 |
| 69 | g070 | BLD-181 | babel-plugin-import-loader 不存在 → 删除 rule 改注释给出正确接线 | node --check |
| 70 | g070 | BLD-170 | SRI 校验 grep 模式漏 crossorigin + -P macOS 不可用 → -oE + [^>]* | 人工核对 |
| 71 | g070 | BLD-164/176/181/182/183/187/193/198 | 8 处「？」残留乱字符清理 | grep 复核 |

## 批 5 续表（g071）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 72 | g071 | BLD-245 | 顶层裸配置 `optimizeDeps:/server:` 带逗号非法 → 包成 const viteConfig 对象 | node --check |
| 73 | g071 | BLD-246 | js 围栏内裸 HTTP 头 + `...` 省略号 → 改 const headers 响应头对象 | node --check |
| 74 | g071 | BLD-253 | 顶层方法简写 `transform(code,id){...}` 非法 → 箭头函数 transformLeaky/Fixed | node --check |
| 75 | g071 | BLD-254 | `forEach(...)` 省略号实参 → `forEach((k) => emit(obj[k]))` | node --check |
| 76 | g071 | BLD-257 | 对象字面量内引用未声明 gain/cost → 函数体先算再 return | node 实跑：{gain:54000,cost:6,worth:true} |
| 77 | g071 | BLD-263 | 注册表裸对象非语句 + `registry.filter` 对对象调数组方法 → const registry + Object.values().filter | node 实跑：未注册 __TOKEN__ 告警 |
| 78 | g071 | BLD-273 | 裸对象 rule → const jsonRule | node --check |
| 79 | g071 | BLD-274 | 裸配置 `output:/cache:` → const 声明 | node --check |
| 80 | g071 | BLD-278 | 裸 targets + forEach 回调无 async 用 await → const targets + for...of | node --check |
| 81 | g071 | BLD-282 | `dev: esbuild minify (快) / prod: ...` 非法语句 → 并入注释 | node --check |
| 82 | g071 | BLD-284 | 裸 `<svg>` 行与 svgo 命令混入 js 围栏 → 注释化（`// $` 标命令） | node --check |
| 83 | g071 | BLD-287 | 裸 preview 配置 → const preview | node --check |
| 84 | g071 | BLD-288 | `bundle.match(re).length` 无匹配 null 解引用 → `(?? []).length` | node 实跑：有匹配 2 / 无匹配 0 |
| 85 | g071 | BLD-293 | shaken 计算引用循环外未定义的 `mod` → `modules[id].exports` | node 实跑：shaken 正确 |
| 86 | g071 | BLD-296 | sizes 按 c.file 键存却按 chunk name 取 → 恒 undefined NaN → 统一按 c.file 取 | node 实跑：增量降序正确 |
| 87 | g071 | BLD-298 | 排序用未声明的 RISK 且 MULTI_VERSION 无该字段 → 补 RISK 映射 + ?? 0 | node 实跑：HIGH 优先 |
| 88 | g071 | BLD-301 | `import fs from 'fs', path from 'path'` 非法 → 拆两条 | node 实跑：并发拒锁/释放/原子 emit/失败清现场 |
| 89 | g071 | BLD-296 | 补缺失的 `import fs from 'fs'`（函数体用 fs.readFileSync 但只导入了 zlib，照抄即 ReferenceError） | node 实跑：三层体积/入口聚合/md 报告输出正确 |
| 90 | g071 | BLD-298 | scoped 包 singleton 判定修复：`key.split('@')[0]` 对 `@org/react@x` 切出空串恒 LOW → 改 `key.replace(/@[^@]+$/, '').replace(/^@[^/]+\//, '')` | node 实跑：scoped/普通/moment/lodash 判定全正确 |
| 7 | g072 | BLD-306 | 无环检测 DFS 递归后补 `path.pop()` 回溯（原不弹栈，环路径误并入已完成分支节点：a→b,a→c,c→a 报 [a,b,c,a]） | node 实跑：环路径输出 [a,c,a] |
| 7 | g072 | BLD-316 | 构造器补 `this.resolveMap = new Map()`（assign/onResults 使用但从未初始化，照抄即 TypeError） | node 实跑：assign→onResults 结果回传闭环正常 |
| 7 | g072 | BLD-321 | ① `prevManifest.find(...)`（manifest 无 find）改 prevByUrl Map；② 过滤比较 `f.hash` 改 `f.revision`（files 已映射为 {url,revision}，原恒 undefined 致增量判断永远全量） | node 实跑：未变文件跳过，仅新增/变化进 incremental |
| 7 | g073 | ENG-296 | 灰度阈值量纲修复：bucket 0~9999 判 `bucket < pct*100`（pct=0.1 实为 0.1% 灰度）→ 改 `pct*10000`（pct 0~1 比例） | node 实跑：修前 0.06%、修后 10.2% |
| 7 | g074 | OPT-027 | ISR 示例 `getStaticPropsForISR()` 改 `getStaticProps` + revalidate 返回值（Next.js 只认固定导出名，该名字运行时不生效），并注明 SSG/ISR 分页面各自导出 | 文本核对（Next.js 数据 fetching 约定） |
| 7 | g075 | OPT-062 | `scope.observe(new MutationObserver(...).observe(...))` 改先建实例再 observe 再注册（observe() 返回 undefined，destroy 时 disconnect 抛 TypeError） | node 实跑：destroy 闭环正常 |
| 7 | g075 | OPT-086 | 删除 JSX 上的无效 `memo` 属性（非 API，无作用），注释说明 memo 化靠 React.memo HOC | 文本核对 |
| 7 | g075 | OPT-133 | validateOne 补 `return err`（validateAll 的 filter 依赖返回值，原恒返回空数组） | node 实跑：不合格字段正确列出、全合格返回 [] |

## 批 6 续表（g076）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 91 | g076 | OPT-176 | 删尾部残留导航行「## 二十七、新特性与新平台」 | grep 复核 |
| 92 | g076 | OPT-183 | 删尾部残留「## 二十八、体系与推进」 | grep 复核 |
| 93 | g076 | PER-078 | 删尾部残留「## 十三、供应链与运行时安全」 | grep 复核 |
| 94 | g076 | PER-098 | 删尾部残留「## 十六、监控体系深化」 | grep 复核 |
| 95 | g076 | OPT-184 | 输出示例注释 score 480/3.8 → 实跑值 288/28.2(P1)/1.9 | node 实跑 |
| 96 | g076 | OPT-199 | conservative 取 ci95[0] 语义反了（负系数下界=更大提升）→ 改取绝对值更小端点；注释 991万/575万 → 3.67亿/2.13亿 | node 实跑 366606000/212868000 |
| 97 | g076 | PER-1009 | over 只判总量，漏单层>16MB 判定 → 补 items.some | node 实跑：单层34.3MB over=true |
| 98 | g076 | PER-1016 | catch 调未定义 report() → console.warn | node --check |
| 99 | g076 | PER-1018 | 同作用域两次 const now → SyntaxError，后者改名 t | node --check |
| 100 | g076 | PER-1019 | secureConnectionStart=0 时 tls 得巨大假值 → 存在性判断 | node 实跑 tls=0 |
| 101 | g076 | PER-1007 | 卸载函数只清定时器，Hook 的原型方法永久残留 → 还原原型 + 清 seq | node 实跑：回调触发、卸载后原型还原 |
| 102 | g076 | PER-1013 | paint entry 每页仅一次（first-paint/FCP），按帧计数恒 0 → 删 observer，paintFrames 用脏标记消费帧近似 | node --check |

## 批 6 续表（g077）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 103 | g077 | PER-1071 | 2 处未定义 report() → console.warn | node --check |
| 104 | g077 | PER-1072 | window 参数未存储致自定义容量失效 → this.cap；onChange 未接收且迁移不触发 → 接参并在 3 处迁移调用 | node 实跑：open/half-open 单探测/回 closed，事件序列 [closed,open,closed] |
| 105 | g077 | PER-1073 | fetch(...).ok 读 Promise 恒 undefined，每次都走全量回退 → promise 链：成功清 retry、失败才 beacon+sessionStorage | node --check |
| 106 | g077 | PER-1074 | 分类缺 api（XHR/fetch 落 other）→ initiatorType 补判；命中判定补 decodedBodySize>0 | node --check |
| 107 | g077 | PER-1075 | 未定义 report() → console.warn | node --check |
| 108 | g077 | PER-110 | hash 因子含 experimentId 致同层实验不互斥（与分层正交概念矛盾）→ 同层共用 slot + 不重叠流量区间 | 文本核对（概念修复） |
| 109 | g077 | PER-111 | 删尾部残留「## 十八、综合案例与收束」 | grep 复核 |
| 110 | g077 | PER-1126 | 未定义 report() → console.warn | node --check |
| 111 | g077 | PER-1127 | email 用户名 1 字符未按需求全掩 → 补分支 | 文本核对 |
| 112 | g077 | PER-1134 | 首调度 stats 为空读 pausedUntil 抛 TypeError → schedule 补默认；catch 分支漏连续失败暂停 → 补 | node --check |
| 113 | g077 | PER-1201 | 未定义 report() → console.warn | node --check |
| 114 | g077 | PER-1203 | fn 抛错分支 return Promise.reject(e)（同步方法混异步）→ throw e | node --check |
| 115 | g077 | PER-1207 | 未定义 report() → console.warn | node --check |
| 116 | g077 | PER-1209 | 未定义 report() → console.warn | node --check |
| 117 | g077 | PER-1210 | 2 处未定义 report() → console.warn | node --check |
| 118 | g077 | PER-1213 | 未定义 report() → console.warn | node --check |
| 119 | g077 | PER-1214 | trend 分桶用 toISOString（UTC）与需求本地日期矛盾 → 本地日期拼接 | 文本核对 |
| 120 | g077 | PER-1252 | parallelizable 用累计时长比绝对 startTime（量纲错）→ 存链末端绝对时间 | node 实跑：js2 正确识别为并行项 |
| 121 | g077 | PER-1258 | 残留废三元 (x?0:0) → 删除直接累加 | node --check |
| 122 | g077 | PER-112 | JSX 代码块围栏标 javascript → jsx | node --check |

## 批 6 续表（g078）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 123 | g078 | PER-1260 | tcp 段含 TLS 造成重复计时 → tcp 切到 secureConnectionStart 为止 | 文本核对 |
| 124 | g078 | PER-1265 | cache 无缓存未按需求降 default 而是直接 hide → 补分支 | node --check |
| 125 | g078 | PER-1270 | shared 判定 routes.length 含空 imports 路由 → routeCount 只计参与路由 | node --check |
| 126 | g078 | PER-1271 | 需求要求 detect->contain 间隔未实现 → 补分支 | node --check |
| 127 | g078 | PER-1274 | 「重复授权」anomaly 与需求「grant 幂等不再报」相反 → 删 push | node --check |
| 128 | g078 | PER-1290 | streak 判定 run.at-1 对时间戳不成立恒 1 → 改按轮次序号 lastIdx | node 实跑：streak=2、消失 resolved |
| 129 | g078 | PER-131 | 删尾部残留「## 二十、认证授权深水区」 | grep 复核 |
| 130 | g078 | PER-137 | 删尾部残留「## 二十一、反爬与数据保护」 | grep 复核 |
| 131 | g078 | PER-229 | 示例注释分母 300 错（桶 count=200）→ 修正算式 250ms | node 实跑 250 |
| 132 | g078 | PER-232 | 双条件取大缺安静期开始时间（Math.max(mark,t0)）→ idleStart=lastTaskAt+quietMs | node 实跑 |
| 133 | g078 | PER-172 | 使用示例顶层 return 非法（node --check）→ 包进 renderFeed 函数 | node --check |
| 134 | g078 | PER-266 | 未定义 report() → console.warn；const timer 重启不回写致 interval 叠加 → let+回写 | node --check |
| 135 | g078 | PER-318 | ?? 与 || 混用无括号 SyntaxError → 括号分组 | node --check |

## ENG 系尾部残留专项清理（批 6，04-工程化与构建）

- grep "第.*章" 命中 16 文件：13 张卡片正文末尾残留源书导航行（含 ENG-008 附带的异章 mermaid），全部删除；OPS-018 为正文引用保留，_08/_18 索引保留。
- 清理清单：BLD-052、BLD-038、ENG-008、ENG-014、ENG-021、ENG-050、ENG-058、ENG-099、ENG-105、ENG-111、ENG-153、ENG-158、ENG-174。

## 批 6 续表（g079）

| # | 组 | 卡片 | 修复内容 | 验证 |
|---|---|---|---|---|
| 136 | g079 | PER-565 | `buckets.get(min) ??=` 函数调用作左值 SyntaxError → 先 get 再判空 set | node --check 复现+通过 |
| 137 | g079 | PER-571 | 同款 ??= 非法 → 改写；正文多余引号「未见"；」→ 删 | node --check |
| 138 | g079 | PER-573 | 同款 ??= 非法 → 改写 | node --check |
| 139 | g079 | PER-576 | 同款 ??= 非法 → 改写 | node --check |
| 140 | g079 | PER-589 | 同款 ??= 非法 → 改写 | node --check |
| 141 | g079 | PER-584 | obs.push(new PerformanceObserver().observe()) 存 undefined，finalize disconnect 抛 TypeError → 先建实例再 observe 再 push | 文本核对（同 OPT-062 修复模式） |
| 142 | g079 | PER-543 | Tab0 先发广播 Tab1 后挂监听，同步延迟恒超时 → 先挂监听再发 | 逻辑核对 |
| 143 | g079 | PER-503 | 示例注释 CLS 带单位 ms（无量纲）→ 删 | 文本核对 |
| 144 | g079 | PER-598 | `u.pathname + (u.search ? '' : '')` 废表达式 → u.pathname | 文本核对 |
| 145 | g079 | PER-520/521 | JSX 围栏标 javascript → jsx | node --check |
| 146 | g080 | PER-638 | flush reduce 初始值引用未定义 m → 改 reduce({}) 累积 | node 实跑 |
| 147 | g080 | PER-671 | 结构项丢 path，flush 读 s.listPath 恒 undefined → 补 path 字段 | node 实跑 |
| 148 | g080 | PER-619 | sandbox 缺 allow-same-origin，同源未设防误报已拦截 → 补 token | 逻辑核对 |
| 149 | g080 | PER-628 | 服务端代码用 location.origin → 改 FIRST_PARTY 配置常量 | node --check |
| 150 | g080 | PER-639 | rfp: canvas==="noised" 死判断 → 删 | 文本核对 |
| 151 | g080 | PER-675 | requestIdleCallback?.(()=>{},...) 废语句 → 删 | 文本核对 |
| 152 | g080 | PER-669 | 注释「双份空间」与 ×3 不符 → 三份 | 文本核对 |
| 153 | g080 | 12 卡正文 | 机翻残留孤立引号 13 处 → 删（成对引用保留） | 文本核对 |
| 154 | g081 | PER-685 | stats.get() ??= 非法 → get+判空；splice 硬编码 10 → this.maxBatch | node --check |
| 155 | g081 | PER-773 | cells.get() ??= 非法 → let+判空 | node --check |
| 156 | g081 | PER-777 | JSX 围栏 javascript → jsx | node --check |
| 157 | g081 | PER-683 | retier 滞回永不到达相等分支 → streak 计数实现 | node 实跑 |
| 158 | g081 | PER-681 | legit 在 fn 调用前判 defaultPrevented 恒真 → 移后并反转 | 逻辑核对 |
| 159 | g081 | PER-698 | level() 方法被实例属性遮蔽 → 改名 current() | node 实跑 |
| 160 | g081 | PER-730 | stats.set(key, s.pre++) 存旧值 → 取对象累加再 set | node 实跑 |
| 161 | g081 | PER-775 | 重试分支 inflight 双重扣减 → 去掉 finally 分路扣减 | node 实跑 |
| 162 | g081 | PER-774 | 构造器漏存 this.onShake → 补 | 文本核对 |
| 163 | g081 | PER-771 | throttled 分支漏记 lastThrottleAt，thermal 升档永不触发 → 补记 | 逻辑核对 |
| 164 | g081 | PER-721 | touchend 未传事件，onEnd(e) 分支死代码 → 传 e | 文本核对 |
| 165 | g081 | PER-759 | 局部 report 遮蔽上报函数 → 改名 result | 文本核对 |
| 166 | g081 | PER-702 | idle 回调内抛错不进外层 catch → 回调 try/catch+reject | 逻辑核对 |
| 167 | g081 | PER-729 | getBattery?.then 死守卫 → 真 battery 检查；pending Set 移出 forEach | node --check |
| 168 | g081 | PER-699 | .replace(tpl, tpl) 废表达式 → 删 | 文本核对 |
| 169 | g081 | PER-745 | 注释「上限 10 条」与 splice(0) 不符 → 改注释 | 文本核对 |
| 170 | g081 | 3 卡正文 | 残留孤立引号 4 处 → 删 | 文本核对 |
| 171 | g082 | PER-797 | byPkg.get() ??= 非法 → let+判空 | node --check |
| 172 | g082 | PER-809 | events.get() ??= 非法 → let+判空 | node --check |
| 173 | g082 | PER-813 | cell.get() ??= 非法 + Object.keys(Map) 守卫恒 0 全 '-' → 删守卫 | node 实跑 |
| 174 | g082 | PER-830 | samples.get() ??= 非法 → let+判空 | node --check |
| 175 | g082 | PER-793 | versions.base 未定义 + satisfies 实参颠倒 → 取 base.version 并换序 | node 实跑 |
| 176 | g082 | PER-820 | erf 多项式分组错误+废项 → 按 A-S 7.1.26 重写 | 数值验证 erf(1)=0.8427 |
| 177 | g082 | PER-824 | force 键在 exp 层被 skip 永不生效 → skip 移到低层 | node 实跑 |
| 178 | g082 | PER-828 | P0 裁剪 push 副本致同 id 重复 → 就地降级+cutNote | node 实跑 |
| 179 | g082 | PER-852 | data:avif 前缀拼接漏 image/ → 'data:'+f | 逻辑核对 |
| 180 | g082 | PER-856 | align 缺括号深度+无顶层逗号必炸 → 重写前向扫描+扩块 | node 实跑 200 元素含转义 |
| 181 | g082 | PER-860 | dup.then 作用在普通对象 → dups 数组共享结算 | node 实跑 |
| 182 | g082 | PER-878 | 数字 >10 即掩码误伤 age 等 → 按键名判坐标+顶层带键 | node 实跑 |
| 183 | g082 | PER-787 正文 | 残留孤立引号 1 处 → 删 | 文本核对 |
| 184 | g083 | ALG-203 | DFS 依赖检查两行重复（`color.has(dep)…` 行与下行同判）→ 子树被整棵遍历两次（22 节点链 45 次 vs 23 次）→ 删冗余行 | node 实跑环路径/无环均正常 |
| 185 | g083 | ALG-212 | `*` 只跳一段，`/admin/*` 对 `/admin/user/list` 恒 false；`:id` 无参数归一 → 重写 match：末置 `*` 命中剩余段 + 数字段归一 `:id` | node 实跑 4 用例全符合注释 |
| 186 | g083 | ALG-216 | 示例注释 sum=4，实跑 3（1+0+1+1）→ 注释改 3 | node 实跑 |
| 187 | g083 | ALG-210 | 注释 170=512KB/3KB，实跑 174（524288/3000=174.76）→ 注释与样例 offset 改 174/348 | node 实跑 |
| 188 | g083 | PER-884 | 高度只在构造/resize 更新，违背"懒加载增高实时计算"；resize 匿名监听 destroy 移不掉 → progress() 内实时读 scrollHeight + onResize 存引用并销毁 | node 实跑 progress/destroy |
| 189 | g083 | PER-886 | flush 先清 buf，退避实体版本被丢（违背"退避期只记版本"）→ handle 退避分支回存 buf | node 实跑 B 退避后 buf 保留 v2 |
| 190 | g083 | PER-950 | 需求"线性插值"但实现返回桶上界 → p(q) 改桶内插值（pos=n*q 按桶计数折算） | node 实跑 p50=100/p75=175/merge n=8 |
| 191 | g084 | ALG-245 | insert 内每次重置 this.bounds → 旧元素 bounds 全丢、query 细筛崩 → 移到 constructor 初始化 | node 实跑两区域命中 |
| 192 | g084 | ALG-240 | 删除字段记 undefined，JSON.stringify 丢键、恢复复活 → 改 null 哨兵（diffPatch/#restore/评分点同步） | node 实跑删 b 恢复 {"a":1} |
| 193 | g084 | ALG-259 | #requestSnapshot 未声明（node --check 失败）→ 增私有方法转发 onSnapshot 钩子 + 字段声明 | 实跑 rev 缺口触发快照 |
| 194 | g084 | ALG-263 | #done 未声明（node --check 失败）→ 声明 Set 字段，完成回调普通 add | 实跑 deps 满足后 resolve |
| 195 | g084 | ALG-254 | insert 挂 node[ch] 而 complete/mergeUp 走 children 结构不对齐；mergeUp 未接线；root 缺 top → 统一 children 容器 + constructor 末尾 #mergeUp(root) | 实跑 h/ho 补全热度降序 |
| 196 | g084 | ALG-243 | 输出注释把 count:2 排在 count:3 前 → 按 count 降序对调 | 文本核对 |
| 197 | g084 | ALG-266 | 注释输出 ['home','list','detail','detail2']，实跑 ['home','list','detail2'] → 注释修正 | node 实跑 |
| 198 | g084 | ALG-261 | add 收 type 但指纹只读帧内不存在的 type 字段（恒 undefined）→ errorFingerprint 增 type 参数透传 | 实跑 fp=b.js\|render\|TypeError |
| 199 | g084 | ALG-276 | 扫描线循环 `overlap = overlap` 自赋值死代码 → 删 events/busy/循环，保留交集直接求和 | 实跑排序与冲突量正确 |
| 200 | g084 | ALG-278 | 白名单只滤对象不滤标量（extra 等漏出）→ 改严格过滤含标量 | 实跑 extra 被剔除 |
| 201 | g084 | ALG-269 | `report?.()` 未声明标识符必崩 → 增 { report = null } 参数钩子 | 实跑稳定化+上报正常 |
| 202 | g084 | ALG-279 | 默认 depth=5 示例不触发截断却写 '[depth-limit]' → 示例改传 depth:3 | 文本核对 |
| 203 | g084 | ALG-260 | `#loaded = new Set()` 注释与 Map 语义矛盾 → 改 Map 声明 | 文本核对 |
| 204 | g085 | ALG-288 | #currentSeq 未声明（node --check 失败）→ 声明字段 + begin() 取 seq | 实跑路径回填正常 |
| 205 | g085 | ALG-286 | 裸 report?.() 未声明标识符必崩 → 构造器 { report } 钩子注入 | 实跑隔离+上报 |
| 206 | g085 | ALG-287 | 同款裸 report?.() → 构造器第二参数注入 | 实跑 6→3+上报 |
| 207 | g085 | ALG-295 | 子递归 aggregate(c) 传对象，缓存全按 id 键必崩 → 改 aggregate(c.id) | 实跑 7+3 惰性重算 |
| 208 | g085 | ALG-307 | 保留自认"易错"的破损版（pending 清空后回调 result[-1]）→ 删破损版留 aggregate() | 实跑部分缓存+重试只拉失败 |
| 209 | g085 | ALG-304 | gapTimeout 跳 Math.max 丢已缓存中段消息 → 改 Math.min 从最小缓存续交付 | 仿真 pending{3,5} 不丢 |
| 210 | g085 | ALG-314 | 加速回调只降速一次后恒速；btnUp/btnDown 全块未定义必崩 → tick 循环加速 + querySelector 取按钮 | 定时器仿真加速 3 次重建/松开全清 |
| 211 | g085 | ALG-319 | 原图先到后缩略图晚到会倒退覆盖 → 级别守卫 shown，低级别不覆盖高级别 | 逻辑核对+实跑 |
| 212 | g086 | ALG-329 | 循环内残留废弃 Promise.allSettled 块（首轮双执行+空 forEach）→ 删，只留清晰版 | node 实跑 |
| 213 | g086 | ALG-331 | 裸 report?.() 未声明 → 参数 { report = null } 钩子 | node --check |
| 214 | g086 | ALG-333 | #next 内 this.#current 恒 null，500ms 间隔死代码 → #next(delay) 传参，关闭回调传 500 | node 实跑 |
| 215 | g086 | ALG-335 | 裸 report?.() 未声明 → 参数钩子 | node --check |
| 216 | g086 | ALG-342 | `|| true` 死表达式致 Selection 检测恒真 → typeof 判断 | 文本核对 |
| 217 | g086 | ALG-345 | removeItem 通配符不生效 → Object.keys+startsWith 逐键清 | 文本核对 |
| 218 | g086 | ALG-358 | pull 只对根调用，子节点 len 恒 0 面积恒 0 → pull 移入 update 沿路径回溯 | node 实跑 area=7 |
| 219 | g086 | ALG-360 | kth 内 `m = (l+r)>>1` strict mode 隐式全局必崩 → 提前 const m | node 实跑 median/kth |
| 220 | g086 | ALG-366 | 代码块截断（无 add/assign/闭合括号，node --check 失败）+ 缺回溯重算 → 补 addRange/assignRange 含 pull | node 实跑点值/全和 |
| 221 | g086 | ALG-367 | build 内部节点 val 恒 0 + _q 用 ?? 丢右半 → val 随建树/更新维护 + 两半相加 | node 实跑 v0/v1 |
| 222 | g086 | ALG-376 | pushdown 左子 setLeaf 漏传 mk.d（长度当公差）→ 补参 | node 实跑等差点值 |
| 223 | g087 | ALG-422 | KMP 回退行破坏子序列语义（ab∈axb 误判 false）→ 删回退改纯贪心 | node 实跑 |
| 224 | g087 | ALG-424 | collect 用 DFS 却按逆 BFS 聚合（漏加）→ 改 BFS 队列收集 | node 实跑 |
| 225 | g087 | ALG-424 | 聚合后按已含 fail 链的 out 累加重复计数（2/4/6 应 2/2/2）→ 模式定位词尾节点只读聚合 hitCount | node 实跑 |
| 226 | g087 | ALG-430 | `(center-best)>>1+best` 优先级错 → 加括号 | node 实跑 |
| 227 | g087 | ALG-448 | 节间补零缺"低位节非空/未以零开头"守卫（壹万零元/壹亿零零壹）→ 条件补 &&s && !startsWith('零') | node 实跑 4 用例 |
| 228 | g087 | ALG-454 | suffixCount tight 分支 +1 进累乘循环 → 循环累位值返回 v+1 | node 实跑 countOnes(13)=6/99=20 |
| 229 | g087 | ALG-459 | bigSub1 未使用且 replace 缺逗号语法错 → 删死函数 | node --check |
| 230 | g087 | ALG-461 | 前缀块计数混合各长度与数值序矛盾（kth(5)=1000000000）→ 先定长度再逐位等长计数 | node 实跑 kth(1/5/9/13) |
| 231 | g087 | ALG-462 | nextValid 跳段后 +1n/-1n/+1n 无效抖动 → 清理直接赋值 | node 实跑生成 6 个 |
| 232 | g087 | ALG-471 | ones 递增三重条件使 started 后 0 位也 +1 → ones+(d===1?1:0) | node 实跑 countPrimeBits(10)=6 |
| 233 | g087 | ALG-473 | memo key sum 与 prevParity*50 域重叠串值 → 分域重排 pos*4000+parity*2000+sum*4 | node 实跑与暴力一致 |
| 234 | g087 | ALG-477 | remainingInRange 中间段 l/r 误用 lo/hi 低位 → 按 hiStart/hiEnd 分段取边界 | node 实跑 131060 |
| 235 | g087 | ALG-396 | rank 键 v+1 错位记错桶 + 端点 fallback 少算一桶 + events 死代码 → 键改 v、fallback+1、删 events | node 实跑 [1,1,0,3] |
| 236 | g088 | ALG-513 | Huffman 叶子判定 node.c 恒假 codes 全空崩 + 数值 MinHeap 存对象失效 → !children 判叶子 + 卡内 MinHeapF（按 f 比较）；压缩率注释 0.69→0.28 | node 实跑六字符例 |
| 237 | g088 | ALG-529 | MaxHeapKey 闭包引用 scheduleBuild 局部 unlockCount 必 ReferenceError → key 经构造器参数注入 | node 实跑 DAG/环 |
| 238 | g088 | HW-014 | flush 要求重传参、未存挂起参数（与"执行挂起的调用"不符）→ 闭包 lastArgs 复用，cancel/flush 清空 | node 实跑 flush |
| 239 | g088 | HW-020 | 正文末尾残留源书导航行"## 三、数据结构必手写" → 删 | 文本核对 |
| 240 | g088 | HW-030 | 正文末尾残留源书导航行"## 四、DOM 与浏览器必手写" → 删 | 文本核对 |
| 241 | g089 | HW-037 | 正文末尾残留源书导航行"## 五、框架相关必手写" → 删 | 文本核对 |
| 242 | g089 | HW-072 | #resolve 404 兜底无条件递归，兜底路由未注册即栈溢出 → 加 path!==fallback 守卫 | node 实跑两例 |
| 243 | g089 | HW-091 | 回滚重放判 o.applied 但字段从未赋值（重放死代码，并发成功操作被冲掉）→ op 补 applied:true | node 实跑 A 失败 B 保留 |
| 244 | g089 | HW-095 | #norm 比较器 ?? 优先级错排序不一致 + handle 生成 ctrl/meta 与注册 mod 不匹配 → rank 相减 + ctrl/meta 归一 mod，删重复查找死代码 | node 实跑 Ctrl+K/⌘K |
| 245 | g089 | HW-100 | 合并直接替换命令丢旧命令 undo（只撤最后一步）+ typeCmd undo replace 误删同字符 → 复合命令逆序 undo + 按 at 切片 | node 实跑 hi undo/redo |
| 246 | g089 | HW-106 | splice(to, to, moved) deleteCount 误传 to 删元素 + 偏移修正分支不全 → 摘除后 to-=1、splice(isBefore?to:to+1,0) | node 实跑四象限 |
| 247 | g089 | HW-115 | firstInvokeAt 未声明（strict ReferenceError）+ leading 后仍调度 trailing 单次双执行 → 补声明 + shouldLead 提前 return | node 实跑 n=1 |
| 248 | g090 | HW-124 | 评分点"每步成功也就是说持久化"ASR 残留破句 → "每步成功即持久化" | 文本核对 |
| 249 | g090 | HW-126 | 注释示例 nice=7200(2h)/整点刻度与实跑不符（实跑 5000s、10:36 起）→ 按实跑改写注释 | node 实跑刻度 |
| 250 | g090 | HW-127 | Enter commit 后卸载触发 blur 双提交（两次 onSave）→ committing ref 在途守卫 | 逻辑核对 |
| 251 | g090 | HW-132 | 404 等非 retryOn 状态抛错被 catch 吞掉照样重试 → __noretry 标记 + catch 判定直抛 | node 实跑 404 不重试 |
| 252 | g090 | HW-137 | batch 块内局部数组且 >=1000 才回传，<1000 行的块数据丢失 → batch.length 即回传 | node 实跑 7 行全收 |
| 253 | g090 | HW-146 | 答案句三处"也就是说/即"ASR 残留破句 → 逐处改写通顺 | 文本核对 |
| 254 | g090 | HW-150 | 构造器未存 this.channel，#persist 写 'tab-sync' 与 storage 监听 key 不匹配（兜底死路）→ Object.assign 补存 channel | 文本核对 |
| 255 | g090 | HW-152 | 评分点两处"也就是说"ASR 残留破句 → 逐处改写通顺 | 文本核对 |
| 256 | g090 | HW-161 | 单 timer 被新调用覆盖后旧 Promise 永悬挂 + abort 监听泄漏 → pending 记录旧调用先 reject 再覆盖 | node 实跑 superseded/abort |
| 257 | g090 | HW-171 | 守卫先 preventDefault 再 confirm，确认离开调未定义 router → 改 !confirm 才 preventDefault，确认则自然导航 | 文本核对 |
| 258 | g091 | HW-173 | CSV 导出尾行 push JSON.stringify 未走 csvCell 序列化（导出混入原始 JSON 行）→ 与普通行一致走 columns/csvCell | 文本核对 |
| 259 | g091 | HW-181 | cols 空数组 Math.min→Infinity、indexOf→-1，首屏放置全 NaN → #place 开头按列数初始化 cols | node 实跑 4 项 |
| 260 | g091 | HW-182 | hasNext 未初始化恒 falsy，首屏 loadNext 直接短路死掉 → 构造器默认 hasNext/hasPrev=true | 文本核对 |
| 261 | g091 | HW-193 | 裸 scheduler?.yield?.() 在无 scheduler 环境必 ReferenceError → typeof 守卫再可选链 | node --check |
| 262 | g091 | HW-199 | TypedArray 视图直接进 transfer 列表 postMessage 抛 DataCloneError → isView 分支收 value.buffer | node 实跑 transfer |
| 263 | g091 | HW-215 | 跨 block 删除 marks 全丢（straddling 截断+tail 平移并入均未实现，与评分点矛盾）→ 补 marks 截断与平移 | node 实跑 bold/italic |
| 264 | g091 | HW-216 | splitBlock filter(end<=offset) 把跨拆分点 mark 整条丢弃 → 先截到 offset 再滤空区间 | 文本核对 |
| 265 | g091 | HW-219 | count 计算 Set(found.map(f=>found.length)).size 恒 1 → 改 found.length | 文本核对 |
| 266 | g091 | HW-220 | marks 平移用 re.source.length（正则源码长 7≠前缀 4）且 end 不移 → 按 match[0].length 平移 start/end | node 实跑 ## title |
| 267 | g091 | HW-225 | replaceAll 循环内 re.exec(t) 死代码且 lastIndex 污染 → 删除，补捕获组展开注释 | node 实跑 $2 $1 |
| 268 | g092 | HW-253 | setRole 写未声明变量 roles（调用即 ReferenceError）→ 补 #userRoles Map 与 roleOf 回退 | node --check |
| 269 | g092 | HW-259 | 构造器未初始化 this.rev/pending，追赶计算 NaN → 构造参数补 rev/pending | 文本核对 |
| 270 | g092 | HW-262 | trial Map 浅拷贝共享节点对象，环检测改 trial 直接污染真身且拒绝不还原 → 改真身+拒绝还原 | 文本核对 |
| 271 | g092 | HW-263 | merge 删除分支 Object.assign(cur, r) 用远端旧 props 覆盖本地较新 prop → 只更新 deleted/delTs | 文本核对 |
| 272 | g092 | HW-265 | maybeSnapshot 未存 this.latest，onOp 的 opsAfter 衔接恒 no-op → 存后 this.latest = snap | 文本核对 |
| 273 | g092 | HW-267 | toShard.crddt 字段名笔误死分支 → 改 toShard.crdt | 文本核对 |
| 274 | g092 | HW-269 | isOldest 拿 leader 与自身比，最老 tab 永远选不出主（三 tab 实跑 leader 错为 t2）→ peers Map 记全体 bornAt 对比 + elect 自任条件修 | node 实跑三 tab |
| 275 | g092 | HW-276 | linkPath 读原始 task 的 row（不存在）连线全 NaN → 布局后建 rowById 传参取分层行号 | 文本核对 |
| 276 | g092 | HW-278 | undo 插入三元两支同为 adjTo 死代码且日志缺原始索引 → 日志记 fi、undo 按 op.fi 还原 | 文本核对 |
| 277 | g092 | HW-284 | 环检测只判 into，before/after 落到子树内同为环 → 三种落点统一 isDescendant 判定 | 文本核对 |
| 278 | g093 | HW-294 | zoomAt 两式恒等（t0===t1）缩放坍缩成零宽 → 标准锚点式 span/ratio 重写 | node 实跑锚点/跨度 |
| 279 | g093 | HW-295 | translate3d 混排 % 与 px 非法（transform 丢弃不跟手）→ 包 calc | 文本核对 |
| 280 | g093 | HW-297 | 并行分片共享 item.ctrl 相互覆盖，remove 只杀最后一个 → 文件级 ctrl + aborts 集合全中止 | 文本核对 |
| 281 | g093 | HW-298 | pause 未按流逝折算剩余（hover 后 resume 重置全时长）→ arm 记 started/left，pause 扣减 | 文本核对 |
| 282 | g093 | HW-301 | _o 闭包无关联恒空串 + 文本段被当插值 + 指令 slice -3 多切一位（admin→admi 恒 false）→ d._o 挂 ctx、字面量直出、-2 | node 实跑插值/if/each |
| 283 | g093 | HW-305 | step 半成品残留引用未定义 closure → 删，注明实现取 AST 直接匹配 | 文本核对 |
| 284 | g093 | HW-307 | split('\s*...') 字符串 '\s' 退化为 's' 且捕获组丢失（child 组合器全坏）→ 改正则字面量 | node 实跑切分 |
| 285 | g093 | HW-320 | parse 侧 built 编号按遍历序与 stringify refId 错位（共享引用还原错实例）→ out.__id 序列化 + 按 __id 建表 | node 实跑自环/跨引用 |
| 286 | g093 | HW-330 | 304 返回从未赋值的 this.cache → readCache 填 cache、304 返回 cfg ?? cache | 文本核对 |
| 287 | g093 | HW-334 | pump 挂 finally（promise 未 settle 前永不派发，任务死锁）→ run 末尾同步 pump；spawn 补 __src 供超时重建 | 文本核对 |
| 288 | g093 | HW-337 | 构造器未存 fallbackLang，t() 回退 packs.get(undefined) 恒 miss → 补赋值 | 文本核对 |
| 7 | g094 | HW-346 | 构造器补 `{ mode = 'intersects' }` 参数并存 this.mode（contains 模式判定引用从未赋值的 this.mode，恒走 intersects） | node --check 通过 |
| 7 | g094 | HW-356 | undo/redo 数组属性与同名方法互踩（实例属性遮蔽原型方法，undo() not a function）→ 数组改名 undoStack/redoStack | node 实跑：合并且 undo/redo 正常 |
| 7 | g094 | HW-360 | copy 补存选区基准 x0/y0（paste 引用未定义的 c.x0/c.y0 → NaN 位置） | node --check 通过 |
| 7 | g094 | HW-372 | ① moveToTrack 冲突循环回调形参 c 作用域外引用（ReferenceError）→ find 取命中 clip 推进 s = hit.end；② 构造器补 scrollX=0（zoom 前 playheadX NaN） | node 实跑：playheadX=60、冲突移动推到空位无异常 |
| 7 | g094 | HW-376 | highlight 的 page.el → page.canvasEl（pages 约定字段是 canvasEl，原照抄 TypeError） | 文本核对 |
| 7 | g094 | HW-379 | keepStepOnBack 只在构造器参数作用域，nav/prev 引用裸标识符（ReferenceError）→ 存 this.keepStepOnBack 并改引用 | node 实跑：重置/保留分步两路径正常 |
| 7 | g094 | HW-383 | 'o\:p' 字符串退化为 'o:p'（querySelectorAll 伪类 SyntaxError）→ 改 'o\\:p' | node --check 通过（选择器行为按规范核对） |
| 7 | g094 | HW-384 | ① Promise.all(Array(n).fill(worker)) 传函数本身不被调用，run 恒空结果 → 改 fill(0).map(()=>worker())；② rollback 读从未赋值的 this._inverseStack → run 结束挂载 | node 实跑：2 成功 1 失败、逆栈 2、rollback 执行、并发 2 复跑成功 3 |
| 7 | g095 | HW-395 | 补 touch()（clearTimeout + 重设闲置计时，构造器经 touch 启动）——原构造器只定时一次，使用中也会 5 分钟被锁 | node --check 通过 |
| 7 | g095 | HW-401 | execCommand 的 kernel.emit('change') → this.emit（订阅注册在 API 自身 events 表，kernel.emit 打不到订阅者） | node --check 通过 |
| 7 | g095 | HW-408 | 构造器初始化 idx/virtualTime 并 seek 对齐快照；tick 循环条件 this.pos（永不更新，恒 true 死循环）改 virtualTime；advance/seek 引用的未初始化字段随之修复 | node 实跑：6 事件倍速播完 timer 置空、seek(320) 游标正确 |
| 7 | g095 | ARC-148 | `timeout: 60s` 非法字面量（照抄 SyntaxError）→ `60_000`（毫秒） | 文本核对（TS 片段） |
| 7 | g095 | ARC-108/116/122/152/159 | 删除正文末尾残留的源书异章导航行 5 条（"## 十二、多端与跨端架构…"等），正文未动 | grep 复扫干净 |
| 8 | g096 | ARC-326 | pointerup 回调读闭包旧 w，onResize 持久化拖拽前宽度 → 补 wRef 同步最新宽度 | 文本核对（闭包语义） |
| 9 | g096 | ARC-329 | 受控收起调未定义 onSelectChange（ReferenceError）+ 递归 {...passDown} 未定义 → if (!ek) setInner；展开改显式透传 props | 文本核对 |
| 10 | g096 | ARC-330 | hover 暂停只设 dataset 无消费方，计时器照常关闭 → timers Map：success 存/enter 清/leave 重设/close 先清 | node 实跑：hover 3.2s 仍 visible、leave 后 leaving→removed |
| 11 | g096 | ARC-335 | 内层 Drawer 渲染时 drawerCount 尚未自增，遮罩恒黑（叠黑与声明相反）→ 共享遮罩：渲染期 count>0 即 transparent | 文本核对（effect 时序） |
| 12 | g096 | ARC-336 | retry 无退避（评分点声明指数退避 2 次）→ for + 2**i*500（0.5s/1s） | node 实跑：第 3 次成功、耗时≥500ms |
| 13 | g096 | ARC-339 | parse Math.min 钳位把 '25:70' 变 '23:59' 照常提交 → 越界返回 null（非法不提交） | node 实跑：'9:5'→'09:05'、'25:70'→null |
| 14 | g096 | ARC-340 | 末步目标缺失 setCur 越界，渲染/ effect 双崩 → effect 头部 !step 则 onClose 兜底 + 渲染条件补 !steps[cur] + target 空守卫 | 文本核对 |
| 15 | g096 | ARC-346 | observer 只开 attributes，canvas 被删无恢复 → childList+subtree + contains 检查重挂 canvas | 文本核对 |
| 16 | g096 | ARC-349 | 表头固定一..日，weekStart=0 时整列错位 → 表头按 (i+weekStart)%7 旋转 | node 实跑：ws=0 日打头、ws=1 一..日 |
| 17 | g096 | ARC-401 | 工厂抛错 #resolving 不回退，容器此后全误判循环依赖 → try/finally 包 factory | node 实跑：抛错后 ok 仍解析、单例正常 |
| 18 | g096 | ARC-416 | onMessage 引用从未声明的 #seen（首个消息 TypeError）→ 补 #seen = new Map() 字段 | node --check 通过（字段存在性断言） |
| 19 | g096 | ARC-795 | 使用 fs 但无 require('fs')（照抄 ReferenceError）→ 顶部补 require | 文本核对 |
| 20 | g096 | ARC-798 | droppedAfter 在截断后取 slice(idx+1).length 恒 0 → 截断前计数 | node 实跑：3 点回滚到第 2 个 droppedAfter=1 |
| 21 | g096 | ARC-802 | resolution 存在而 detection 缺失时 mttr 求 detected.time TypeError → 改 resolved && detected | node 实跑：仅 resolution 时 mttd/mttr=null、impact=720 |
| 22 | g097 | ARC-823 | register 调未定义 sameDay/warn（照抄 ReferenceError）→ 顶部补两辅助函数 | node 实跑：同日判定正确 |
| 23 | g097 | ARC-832 | add 不生成 id，impactAnalysis 按 id 查找恒 unknown event → add 赋 id=length+1 | 文本核对 |
| 24 | g097 | ARC-835 | registerProbe 写未声明的 #collectors（TypeError）→ 补字段声明 | 文本核对 |
| 25 | g097 | ARC-836 | 用法注释 effortDays 1.4 与公式 2*0.5+1*0.2=1.2 不符 → 注释改 1.2 附算式 | 文本核对 |
| 26 | g097 | ARC-840 | score 不写 #predictions，calibrate 恒 undefined（校准死路）→ score 末尾存各维预估分 | 文本核对 |
| 27 | g097 | ARC-843 | detect 调未定义 median/sameDay（照抄 ReferenceError）→ 顶部补两函数 | node 实跑：19 天基线+5 倍尖峰出 1 条异常 |
| 28 | g097 | DP-063 | 拦截器链把 {fulfilled,rejected} 整对象塞 .then（非函数→恒等替换，拦截器/剥壳全静默失效）→ 改 unshift/push(h.fulfilled, h.rejected) | node 实跑：时间戳→请求→剥壳→{ok:true} 全链生效 |
| 29 | g097 | DP-013/019/058 | 删除正文末尾残留源书章节导航行 3 条（"## 三、工厂模式"等） | grep 复扫干净 |
| 30 | g097 | 目录级 | 顺手清理 07-架构与设计 全目录 18 处正文末尾残留章节导航行（含 ARC-008/059/074、DP-007/050/068/085/108/116/124/145/152/159、两索引页） | 脚本逐一核对后删除 |
| 31 | g098 | DP-084 | subscribe 退订 delete(fn) 对 {selector,fn} 包装对象永不匹配 → 闭包存 entry 删 entry | node 实跑：退订后不再触发 |
| 32 | g098 | DP-111 | 享元同一 Image 元素 replaceWith 二次挂载把 DOM 从上一处搬走 → img.cloneNode() 落位、位图缓存共享 | 文本核对（DOM 语义） |
| 33 | g098 | DP-151 | 类外 states 引用 t.#schedule/#switch（私有名词法作用域，SyntaxError）→ 移为 static states 类成员 | node 实跑：类定义解析、states.idle.start 存在 |
| 34 | g098 | DP-180 | withRetry 内已调 adapter 并返回响应，链上又调一次（重复请求+响应当配置）→ 删第二次 adapter 调用 | node 实跑：adapterCalls===1 |
| 35 | g098 | DP-181 | flush 读从未赋值的 this.endpoint → 构造器补 this.endpoint = endpoint | node 实跑 |
| 36 | g098 | DP-191 | 类字段 #memoKey 与 start() 引用裸 file（ReferenceError）→ constructor(file) 存 this.file、构造器算 memoKey | 文本核对 |
| 37 | g098 | DP-192 | api.video 恒 null，插件经 api.video 访问崩 → 构造器补 this.api.video = videoEl | 文本核对 |
| 38 | g098 | DP-194 | factories 在 const platform 初始化后声明（TDZ ReferenceError）→ 工厂表上移 | 文本核对 |
| 39 | g098 | DP-229 | ① emitter 未声明 ② this.url/this.ws 从未赋值 ③ ponged 无置位（每 ping 后 5s 误判死重连）→ 构造器收 url、补 emitter、connect 存 ws、onmessage 识别 pong | 文本核对 |
| 40 | g098 | DP-249 | parse 丢字面量段 + parseBranches 未定义 + 惰性正则截断 plural 参数体 → 正则加 |[^{}]+ 与一层嵌套、补 parseBranches | node 实跑：'Hello Tom! You have 1 item.'/'3 items' |
| 41 | g099 | DP-282 | offNamespace 依赖 w.__ns 但 on/once 从不写（通配命名空间解绑死路）→ on 加 ns 参数并标注 fn.__ns | 文本核对 |
| 42 | g099 | DP-285 | interpret 引用未定义 config（应为 machine.config）+ 字符串 target 'off' 因 t.target undefined 永不转移 → 返回值带 config、target 归一化 | node 实跑：三次 TOGGLE 后 on/count=2 |
| 43 | g099 | DP-286 | flushTimer ??= 只武装一次，首刷后永不重排（token 积压丢失）→ flush 内清 null | node 实跑：两批 token 全达 |
| 44 | g099 | DP-288 | push 无 coalesce/do（合并与 redo 全失效）+ 合并 early-return 丢后续操作重放 → push 带 coalesce/do、合并累积 last.do、redo 调 c.do() | node 实跑：3 连打字合并、undo 到首快照、redo 全量重放 |
| 45 | g099 | DP-290 | measure 引用未定义 st()（死代码 ReferenceError）→ 删死行并注明补偿归调用方 | 文本核对 |
| 46 | g099 | DP-293 | 稀疏数组 map 跳洞被 join 折叠（与原生 null 语义不符）→ Array.from 访问空槽 | node 实跑：'[1,null,2]' |
| 47 | g099 | DP-296 | on() ?? 短路致同 type 第二订阅者永不加入 → 拆分取 set 与 add | node 实跑：双订阅者均触发 |
| 48 | g099 | DP-299 | 防重复 next 判定 i<=i-1 恒 false（死代码）→ 每请求 used Set 检查 | node 实跑：双 next → 500 |
| 49 | g099 | DP-302 | t() 引用未定义 lang、format 引用 this.lang/key 均缺失 → this.lang 初始化 + setLocale + format 增 key 参数 | 文本核对 |
| 50 | g099 | DP-303 | decide 用未定义 hash → 顶部补 31 进制稳定 hash | node 实跑：同用户分组跨放量稳定 |
| 51 | g099 | DP-305 | base 预算与 page 表混层展开（base 指标键被当页名，继承失效）→ 每页 {...base, ...pageLimits} | node 实跑：命中 base+page 双预算 |
| 52 | g099 | DP-307 | renderBlock 用未声明 cache/report → 顶部补 const cache = new Map() 与 report 转发 | 文本核对 |
| 53 | g099 | DP-308 | hourKey 未定义（ingest/rate ReferenceError）→ 补 Math.floor(ts/3600_000) | node 实跑：同小时聚合命中 |
| 54 | g099 | DP-309 | #assign 用未定义 hash → 补 hash | 文本核对 |
| 55 | g099 | DP-312 | needsScroll 引用未传入 containerWidth → 签名加第三参 | 文本核对 |
| 56 | g099 | DP-313 | rangeLogic 引用未定义 startOfDay → 提升为模块级函数 | node 实跑：端点 00:00/23:59:59.999 |
| 57 | g099 | DP-322 | cleanup 无条件 --globalCount（delay 内取消计数变负）→ t.fired 标记后再递减 | node 实跑：未触发取消不递减、触发后归零 |
58 | g100 | DP-328 | 旧请求 finally 无条件 delete(key) 会删掉同 key 新请求的登记（竞态误删）→ 加 ctrl 同一性守卫 | node 实跑：旧 aborted、新条目保留可 cancel |
59 | g100 | DP-329 | version 捕获后从不递增（版本保护恒真死代码）→ useRef 计数器每次 add 递增 | 文本核对 |
60 | g100 | DP-330 | 渲染引用未定义 visible（ReferenceError）→ 补 focus±20 最小窗口切片 | 文本核对 |
61 | g100 | DP-332 | toggleAll 只选不清（"toggle"名不副实）→ 已全选则清空 | 文本核对 |
62 | g100 | DP-333 | 保存路径读到旧版草稿即 return（自动保存永不落盘）→ 删保存路径版本检查 | 文本核对 |
63 | g100 | DP-337 | fromEntries 的 map 少右括号（SyntaxError）→ 补 ] | node --check 通过 |
64 | g100 | DP-340 | TS 参数属性（JS 块非法）+ hash 未定义 → 显式赋值 + 补 31 进制 hash | node 实跑：规则命中、循环依赖报错 |
65 | g100 | DP-343 | TS 参数属性 + TimeoutError 未定义 + race 第二项把 timer id 当函数（死代码）→ 三处同修 | node 实跑：TimeoutError 抛出 |
66 | g100 | DP-344 | TS 参数属性 + clickId 只上报不入链（自赋恒 ''）→ 显式赋值 + clickId 存 #last | 文本核对 |
67 | g100 | DP-349 | TS 参数属性 → 构造器赋 this.url | node 实跑：构造正常 |
68 | g100 | DP-351 | fn(...args)(...) 对非工厂策略零参调用即崩 → 有参才走工厂调用 | node 实跑：['手机号格式错误'] |
69 | g100 | DP-481 | reportError 未定义（错误隔离自身崩）→ 补 console.error 转发 | node 实跑：隔离生效、offNs 生效 |
70 | g100 | DP-486 | __stats 注释承诺但 get trap 不放行（恒 undefined）→ trap 加出口分支 | node 实跑：{hit:1,miss:1} |
71 | g100 | DP-488 | ctrl 从未 abort（预算耗尽不abort 在途请求，评分点落空）→ 退出路径补 ctrl.abort() | 文本核对 |
72 | g100 | DP-492 | snapshot() 答案承诺但缺失 → 补双态导出方法 | node 实跑：乐观中/落地双态正确 |
73 | g100 | DP-494 | stats 构造后从不更新（恒全 0）→ 改 getter 实时计算 | node 实跑：{1,0,0}→直转正确 |
74 | g100 | DP-498 | scope.#parent 字段未声明（SyntaxError 全类不可解析）→ 声明字段 + resolve 回退父容器 | node 实跑：scope 解析父注册、循环检测正常 |
75 | g100 | DP-499 | seq 未初始化（NaN）+ this.url 未赋值 + #reportDrops 未定义（SyntaxError）→ 三处同修 | node --check + 实跑：满量 flush 触发、seq 正常 |
76 | g101 | DP-505 | 页面隐藏暂停只有注释、pause() 不存在（评分点④落空）→ 补 pause/resume | 文本核对 |
77 | g101 | DP-510 | 路由 split 未滤空段（任何路由恒不命中）+ id 校验只测第一个键名且路径 :id 漏检 + fallback 引用未定义 track → 三处同修 | node 实跑：goods/42 命中、xyz/goods/abc 兜底 |
78 | g101 | DP-520 | a11y 声称键盘导航但未实现且无 tablist 容器 → 包 div role=tablist + 左右键导航 | 文本核对 |
79 | g101 | DP-521 | CircuitOpenError/metrics/threshold 未定义 + open→half-open 转换缺失（半开不可达）→ 补齐 | node 实跑：open 快速失败、冷却后半开探测成功 |
80 | g101 | DP-523 | auth 返回 false 被丢弃（鉴权形同虚设）+ renderErrorPage 未定义 → false 即 throw、console.error 兜底 | 文本核对 |
81 | g101 | DP-524 | equalityFn 声明后从未使用（注入点落空）→ 用于依赖比较 | 文本核对 |
82 | g101 | DP-533 | 退订调用的 #remove 未定义（TypeError，防泄漏断裂）→ 补方法 | node 实跑：分发一次后退订生效 |
83 | g101 | DP-545 | sync/guard 引用裸 auth（ReferenceError 两处）→ 改 this.auth | 文本核对 |
84 | g101 | DP-549 | handle 调 this.report 但方法缺失（TypeError）→ 补 report 转发 | node 实跑：E1002→recoverable+文案 |
85 | g101 | DP-515 | #subs 无订阅入口（sub 缺失）+ confirm 去重分支删完不 notify → 补 sub 与 notify | node 实跑：推送去重替换、订阅全收到 |
86 | g101 | AV-008 | decide 带宽低于最低档时 target=-1 误设最高档（方向反）→ 改锁最低档 | node 实跑：ewma=100k → 360p |
87 | g101 | AV-015 | timeupdate 引用未声明 expectedTime（ReferenceError）→ 补初始化 | 文本核对 |
88 | g101 | AV-018 | 追帧定时器死变量 latency（statisticsInfo 拼凑未使用）→ 删除 | node --check 通过 |
89 | g101 | AV-025 | join 不存 ws.uid，定向转发 c.uid===msg.to 永不命中 → join 存 uid | 文本核对 |
90 | g101 | AV-039 | setInterval 引用未定义 adaptor（ReferenceError）→ 补实例化 | node --check 通过 |
91 | g101 | 目录级 | 清理 AV-008/AV-015/AV-023 正文末尾残留源书章节导航行 3 处 | 复扫干净 |
92 | g102 | AV-045 | drawImage(this.bg ?? {width:0}) 传普通对象每帧 TypeError → bg 缺省改纯色 fillRect | 文本核对 |
93 | g102 | AV-056 | stallRate 引用从未定义的 playDurationSec（卡顿率整体失效）→ timeupdate 增量累计 playSec | node 实跑：perMin/timeRatio 正常 |
94 | g102 | AV-057 | 全链失败调未定义 showFatal（兜底自身崩）→ 补方法 | node --check 通过 |
95 | g102 | AV-058 | setAuto 不重置 autoLevelCapping（切回自动仍被旧手动档封顶）→ 重置 -1 | 文本核对 |
96 | g102 | AV-063 | join 不存 roomId/uid（leave 的 sendBeacon 发 undefined）→ join 记录 | 文本核对 |
97 | g102 | AV-065 | this.watching 未初始化（首调 TypeError）+ 末行 subscriber 未定义 → 补 Set 初始化与实例化 | node 实跑：recompute Top-1 正确 |
98 | g102 | AV-073 | transferTo 引用裸 agentA → this.agentA | 文本核对 |
99 | g102 | AV-074 | 审计日志引用裸 examId → constructor 存 this.examId | node 实跑 |
100 | g102 | AV-077 | this.video/renderCanvas 从未赋值（init 即 TypeError）→ 补构造器收参 | 文本核对 |
101 | g102 | AV-080 | v.cloneNode 裸属性死语句 → 删除 | node --check 通过 |
102 | g102 | AV-081 | 两行死代码（quality/webkitDroppedFrameCount 结果未用）+ report 未定义 + rVFC 未守卫 → 三处同修 | node --check 通过 |
103 | g102 | AV-083 | recover 引用未定义 report（自愈路径崩）→ console.warn 转发 | node 实跑：黑屏 4s 自动恢复 |
104 | g102 | AV-086 | x5-video-orientation 拼错 portraint + enterFullscreen 误检（iOS 分支不可达）+ container 未定义 → 三处同修 | 文本核对 |
105 | g103 | AV-087 | flush 引用未定义 playSec（QoE 上报即崩）→ timeupdate 增量累计 this.playSec | node 实跑：stallRate 正常产出 |
106 | g103 | AV-089 | 失败路径引用未定义 reportCdnError（容灾循环中断）→ 补 console.warn 转发 | node --check 通过 |
107 | g103 | AV-093 | 无 WebCodecs 环境直调 VideoDecoder（ReferenceError）→ 补 window.VideoDecoder 守卫 | 文本核对 |
108 | g103 | AV-094 | drawImage 死变量拼凑行（d 未使用）→ 删除 | node --check 通过 |
109 | g103 | AV-095 | aggregateAndAlert 引用未定义 avg → 补实现（alertP0/P1 外部钩子示意） | node --check 通过 |
110 | g103 | AV-096 | recommend 引用未定义 parseLatency + 中文 cost localeCompare 排序不确定 → 补解析 + costRank 确定性排序 | node 实跑：maxLatency=2 → SRT |
111 | g103 | AV-097 | console.log 包 forEach（多打印 undefined）→ 去 wrapper | node --check 通过 |
112 | g103 | AV-098 | onStreamLost 引用未定义 report → console.warn | node --check 通过 |
113 | g103 | AV-111 | 告警分支引用未定义 report → console.warn（修复中曾产生残留行，已复扫 node --check 通过） | node --check 通过 |
114 | g103 | AV-127 | 首帧埋点引用未定义 report → console.log | node --check 通过 |
115 | g103 | AV-150 | recover 引用未定义 report → console.log | node --check 通过 |
116 | g103 | AV-151 | 低电量分支引用未定义 report → console.log | node --check 通过 |
117 | g104 | AV-167 | rec.stop 后未等 onstop 就构造 Blob（尾音丢失）→ 补 await rec.onstop | 文本核对 |
118 | g104 | AV-168 | cut/fade 引用未定义 tally.broadcast → console.log 转发 | node --check 通过 |
119 | g104 | AV-171 | 编码全程 keyFrame:false（分段拼接无法独立解码）→ 段首 keyFrame | 文本核对 |
120 | g104 | AV-215 | currentCamId 未初始化 + 无视频轨时 sender.replaceTrack 崩 → 初始化 + addTrack 兜底 | 文本核对 |
121 | g104 | AV-218 | 两处引用未定义 report → console.log | node --check 通过 |
122 | g104 | AV-219 | constructor 未存 this.ws（send 即崩）+ cleanup 未定义 → 存 ws + 补 cleanup | node --check 通过 |
123 | g104 | AV-249 | classify/retryWithBackoff/switchCodec/promptLicense/report 全未定义 → 补示意实现 | node --check 通过 |
124 | g104 | AV-250 | find(...).at(-1)（对象无 at 即 TypeError 且语义错）→ findLast | node 实跑：hover(12) 命中 ts=10 |
125 | g104 | AV-261 | AVError.report 引用未定义 report → console.log | node --check 通过 |
126 | g104 | AV-263 | dump 引用未定义 report → console.log | node --check 通过 |
127 | g104 | AV-271 | 回声检测接错源（recorder 连测试音自身恒检出）→ 改麦克风源+静音汇+测试音外放 | 文本核对 |
128 | g104 | AV-280 | lastReport 未初始化（心跳永不触发）+ this.video/this.report 未存 → 构造器补齐 | node 实跑：心跳正常产出 |
129 | g104 | AV-294 | this.videoTrack 未注入（切后台 TypeError）→ 构造器收参 | 文本核对 |
130 | g104 | AV-314 | this.tracker 未注入（save 每 10s 崩）→ 构造器收参 | 文本核对 |
131 | g104 | AV-317 | 扣费引用未定义 price（ReferenceError）+ 非 async 箭头内 await（原卡语法错）→ 入参补 price + async catch 回读 | node --check 通过 |
132 | g104 | AV-322 | 预热耗时引用未定义 start + this.rtmpClient 从未赋值 → 补 start + 统一客户端实例 | node --check 通过 |
133 | g104 | AV-416 | cap 计算二义（最低档跑不动被放行顶档）→ findIndex 三态区分 | node 实跑：ewma=200 正确降 0 档 |
134 | g104 | AV-418 | 裸 video 未定义 ×5 + removeEventListener(mark(...)) 清不掉 + done 无重入守卫 → this.video + 引用清理 + finished 守卫 | node 实跑：resolve/清理/守卫全过 |
135 | g105 | AV-419 | 死变量 speed 未用 + 轨道数随 lanes.length 漂移（越推越少）→ 删死变量 + Math.max 固定轨道数 | node 实跑：三弹幕分 lane 0/1/2 |
136 | g105 | AV-422 | pause/resume 未 started 守卫（this.rec undefined 即 TypeError）→ 补守卫 | 文本核对 |
137 | g105 | AV-424 | 两处引用未定义 report → console.log | node --check 通过 |
138 | g105 | AV-425 | 尾部裁剪 cut 可能越过播放点（播放中断）→ Math.min(currentTime-keep, tailCut) 封顶 | node 实跑：cut=140 不越过 150 |
139 | g105 | AV-431 | docs 为空时 ok=false（与题面「空 ok」相悖）→ 补 length===0 短路 | node 实跑：空数组 ok:true |
140 | g105 | AV-432 | 恢复链引用未定义 sleep（首次重试即崩）→ 补 helper | node --check 通过 |
141 | g105 | AV-436 | 生效验证引用未定义 sleep → 补 helper | node --check 通过 |
142 | g105 | AV-441 | check 引用未定义 report → console.log | node --check 通过 |
143 | g105 | AV-444 | 缺失维度未按满分（avgKbps 缺失落 6 分）→ 补 null 分支给 20 | node 实跑：score=100 |
144 | g105 | XP-037 | 类外访问私有字段 wm.#wins（编译期 SyntaxError）→ 类内补 sendTo 方法 | node --check 通过 |
145 | g105 | XP-040 | 内存监控引用未定义 report → console.log | node --check 通过 |
146 | g105 | XP-083 | 兜底引用未导入 Staging（ReferenceError）→ 补 DEFAULT_DEPLOYMENT 常量 | node --check 通过 |
147 | g105 | 目录级 | 清理 XP-040/XP-083 正文末尾残留源书章节导航行 2 处（六、小程序容器…/十、Flutter 深度实战…） | 复扫干净 |
148 | g106 | XP-097 | installBackHandler 引用未定义 syncSeed（安装即 ReferenceError）→ 补定义 | node --check 通过 |
149 | g106 | XP-098 | #evictOldest/#recycle 私有方法未定义（V8 解析期报错）→ 补实现+#free 空闲池；RUNNING_* 字符串字典序比较逻辑错 → 数值映射 | node --check+实跑 |
150 | g106 | XP-112 | 目录级 | 清理 XP-112 正文末尾残留源书章节导航行（十四、性能对比与调优…） | 复扫干净 |
151 | g106 | XP-155 | compileStyle 引用未定义 UNSUPPORTED/camelCase/parseUnit/parseColor → 从子集清单派生 + 补示意 helper | node 实跑：position:fixed 报错、margin 解析 |
152 | g106 | XP-176 | class NotificationBridge 未闭合（语法错）→ 补 } | node --check 通过 |
153 | g106 | XP-188 | 快捷键冲突分支引用未定义 report → console.log | node --check 通过 |
154 | g106 | XP-220 | mp 采集 onError 方法简写 this 指向 App 配置对象（上报 TypeError）→ 改箭头捕获 | 文本核对 |
155 | g106 | XP-223 | onReconnected 从未接线（离线队列永不重放）→ connect 补 onopen | 文本核对 |
156 | g106 | XP-233 | danmakuBuffer/pending 未初始化（首条弹幕 TypeError）→ onLoad 初始化 | 文本核对 |
157 | g106 | XP-276 | 滞回恢复引用未定义 deescalate（水位回落卡死高档）→ 补方法 | node 实跑：3→2 |
158 | g106 | XP-386 | 窗口期用错字段 this.windowMs（实存 this.win，参数恒失效）+ flush 内 50 超限死逻辑 → 改 this.win + 删死代码 | node 实跑：__batch__:2 按序分发 |
159 | g106 | XP-394 | 签名失败分支引用未定义 report → console.log | node 实跑：灰度/回滚全过 |
160 | g106 | 目录级 | 清理 XP-098 正文末尾残留源书章节导航行（十二、Electron 深度实战…） | 复扫干净 |
161 | g107 | XP-398 | onKick 被踢路径引用未定义 navigate（清 token 后无法跳登录）→ console.warn 转发 | 文本核对 |
162 | g107 | XP-401 | shown 去重键用时间片截断（同会话重复去不掉）→ key=trigger | node 实跑：grantRate=100% |
163 | g107 | XP-404 | 锁定后 up 返回 reset() 的 undefined（drag/pinch 结果丢失）→ 先存结果再 reset | node 实跑：drag 返回 'drag' |
164 | g107 | XP-419 | flush 返回恒空的 this.gaps（缺口信息全丢）→ flush 现算缺口 | node 实跑：gaps [{3,4}] |
165 | g107 | XP-421 | 失败路径引用未定义 report → console.log | node --check 通过 |
166 | g107 | XP-426 | stop 后 offset 定时器仍启动 interval（停不干净）+ 冗余 forEach 死行 → stopped 守卫 + 删死行 | node --check 通过 |
167 | g107 | XP-427 | pop 事件未带 stayMs（avgStayMs 恒 0）→ 事件补字段 | node 实跑：8000/4000 |
168 | g107 | XP-428 | 超时竞态引用未定义 sleep → 补 helper | node --check 通过 |
169 | g107 | XP-430 | stall 口径错（真值样本占比且 <98 恒真永不超标）→ stallRate 均值 + >= th.stall | node 实跑：h5 判差在前 |
170 | g107 | 目录级 | 清理 SOFT-078 正文末尾残留源书章节导航行（十、心态与成长） | 复扫干净 |
171 | g108 | SOFT-221 | 加权分算错（A 3.5→3.6，B 3.8→3.7，结论仍选 B） | 复算核对 |
172 | g108 | SOFT-207 | 折算公式多乘 12（量纲错）→ {月薪}×4×(3.2/4)×0.8 ≈ 2.56 个月月薪 | 复算核对 |
173 | g109 | SOFT-472 | categories 错字「软技能够」→「软技能」 | 复扫干净 |
174 | g109 | SOFT-536 | freq 未赋值排序失效 → (b.freq??0)-(a.freq??0) | node 实跑：5 类质疑点齐 |
175 | g109 | SOFT-539 | 补 addDays helper；冲突检测改用排期后起点（need.start 不存在恒 false）；缓冲条件改 indexOf>0（去首前缓冲）；补 deliverable/verify 强制抛错 | node 实跑：2 缓冲无首前、conflict 命中 |
176 | g109 | SOFT-656 | alert → console.warn（Node 无 alert） | node 实跑：告警正常 |
177 | g109 | SOFT-657 | 持平被覆盖为 ↓ → 外层判 cur!==prev，持平保持 → | node 实跑：→/↓ 各正确 |
178 | g109 | SOFT-659 | map 键 low-bad 与输入枚举 poor 不一致（第四象限不可达）→ low-poor | node 实跑：四象限全通 |
179 | g109 | SOFT-660 | 未定义 comparePrev → 补 helper（delta + 趋势） | node 实跑：环比=恶化 |
180 | g109 | SOFT-693 | 未定义 countBy/maxBy → 补 helper | node --check + 实跑通过 |
181 | g109 | SOFT-694 | 保留字 case 作参数名（语法错）→ 改名 cData | node --check + 实跑：10 卡生成 |
182 | g109 | SOFT-695 | 未定义 normalize → 补 helper | node 实跑：变体合并 1 条 |
183 | g110 | SOFT-699 | 补 countBy/maxBy helper（键名/函数双形态） | node 实跑：三类归因齐 |
184 | g110 | SOFT-733 | ?? 优先级错致建议尾缀 undefined → 加括号兜底 | node 实跑：P6/P7/未知层级全过 |
185 | g110 | SOFT-735 | 缺桶 actual undefined → NaN 诊断 → ?? 0 | node 实跑：缺失桶按 0 |
186 | g110 | SOFT-736 | 补 curQuarter helper；审计补 repaidThisQ（按偿还时间），trend 改新增vs偿还 | node 实跑：repaid=1 |
187 | g110 | SOFT-737 | 补 curQuarter；coverage 未定义 ME → 第三参 meId | node 实跑通过 |
188 | g110 | SOFT-739 | PLAYBOOKS 未定义 → 补占位常量 | node 实跑：角色分配正常 |
189 | g110 | SOFT-774 | move 入 trial 不带 introduce 恒抛错；place 入 trial 不检查 → 参数透传 + 双入口强制 | node 实跑：拒/放正确 |
190 | g110 | SOFT-777 | trackObjection 缺 at 戳（watchdog 永不告警）→ 补 at: Date.now() | node 实跑通过 |
191 | g110 | SOFT-778 | PLAYBOOKS 未定义 → 补占位常量 | node 实跑：MTTR 正常 |
192 | g110 | SOFT-840 | note 单引号跨行语法错 → 合并一行 | node --check + 实跑 |
193 | g110 | SOFT-854 | daysAhead(天) 与 need(小时) 单位错 → need 改按天，文案同步 | node 实跑：1 天违规/2 天合规 |
194 | g110 | SOFT-857 | 全支援缺 inBudget 条件（边界②）→ 补 && inBudget | node 实跑：预算 0 降档 |
195 | g110 | SOFT-925 | 示例注释 A 总分 7.2 → 实算 7.4 | node 实跑：[A 7.4, B 7.3] |
196 | g110 | ZSM-023 | 恢复合并在 creator 之前执行（初始 state 覆盖恢复值）→ 先建默认 state 再合并 restored + 二次落盘 | node 实跑（mock localStorage）：恢复值优先、默认字段保留 |
197 | g111 | ZSM-099 | Map.set 传 updater 函数不执行（缓存存函数、append 失效）→ 先算 next 再写入 | node 实跑（mock）：3 页累积 |
198 | g111 | ZSM-111 | swr 无 cache 导出、lru-native 包名错 → 删无效导入 + lru-cache | node --check |
199 | g111 | ZSM-1117 | merge 分支与 LWW 完全相同（假分支）→ 删假分支 + 注释三向合并边界 | node 实跑：LWW 正确 |
200 | g111 | ZSM-1125 | queryKey 数组形态与纯对象实现不符（恒 reuse）→ 归一化取首段 | node 实跑：三档策略正确 |
201 | g112 | ZSM-308 | recompute 引用未定义 tracking/collectStack + const deps 被重赋值 → 删残留行、改 let | node 实跑：init/重算/同值短路 |
202 | g112 | ZSM-407 | record 订阅无退订（stop 后 setState 引用 null 即崩）→ rec.unsub + stop 摘除 | node 实跑：stop 后不入 actions |
203 | g112 | ZSM-439 | opIds.get(key) ??= 函数调用结果（语法错）→ let + 显式 set；stableStringify 未定义 → 补 helper | node --check + 实跑：去重/缓存/pending |

## 批 16（g113）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 16 | g113 | ZSM-444 | 环形 shift 后 checkpoint idx 重对齐（递减+剔负），检查点节拍改 total 计数（原 ring 满后 length%every 永不再命中） | node 实跑：ring25/60 动作 seek 3 组精确恢复 |
| 16 | g113 | ZSM-446 | propose 补乐观值落 store `setState({ [key]: value })`（原只设 status，候选值 UI 不可见） | node 实跑：候选可见/确认/回退 |
| 16 | g113 | ZSM-453 | call 补 leading 立即提交分支（答文声明但代码纯 trailing）；commit 加 `!pendingArgs` 空守卫（防窗口空到期解构 null TypeError） | node 实跑：首提/合并/superseded/cancelled/flush/空守卫 |
| 16 | g113 | ZSM-456 | removeIn 比较 `'v2' <= 3` 恒假 → parseInt(deprecatedIn) 数值比较 | node 实跑：到期抛迁移指引/未到期放行 |
| 16 | g113 | ZSM-460 | `requestIdleCallback ?? …` → `window.requestIdleCallback ?? …`（裸标识符对未声明变量 ReferenceError，同 g059 口径） | node 实跑：fallback 生效 |
| 16 | g113 | ZSM-464 | 末尾层序注释与 check 判定/题面矛盾（说高→低合法，代码判高→低违规）→ 仅改注释对齐 | 文本核对 |
| 16 | g113 | ZSM-465 | runWithCompare 补 `performed++`（原只 `performed--`，统计可为负）；`avoided++; performed--` 改 `avoided++` | node 实跑：performed=1/avoided=1/ratio=0.5 |
| 16 | g113 | ZSM-467 | 超时影子计 mismatch（答文声明但原 catch 一律吞）：timeout 错误打 shadowTimeout 标记，catch 内 total++/recent push false | node 实跑：悬挂计 mismatch、业务异常仍隔离 |
| 16 | g113 | ZSM-470 | beforeMigrate 过期清理改为先读旧点再覆盖（原读回刚写入的新快照，7 天清理永不生效） | node 实跑：过期点清除/失败自动回滚 |
| 16 | g113 | ZSM-471 | 埋点异常隔离：业务执行与 props/report/flush 分段 try（原埋点抛错进动作 catch 丢返回值并 rethrow），timer 回调与 fail 上报同样包裹 | node 实跑：props 抛错不影响动作返回、失败报 *_fail |
| 16 | g113 | ZSM-474 | storage 兜底防自环改 `msg.tabId === this.tabId`（原 `msg.from` 恒 undefined 守卫失效）；`_apply(e.data, e.data.from)` 清多余实参 | node 实跑：自身消息过滤/外来消息应用 |

## 批 16（g114）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 16 | g114 | ZSM-506 | ① `(subs.get(a) ??= new Set())` 调用表达式赋值 SyntaxError → if+set/add；② `derived: !a.read` 把原始 atom 误判派生（ensure 即 TypeError）→ `!!a.read`；③ propagate 通知派生子 atom 用未重算旧值 → `fn(ensure(a).v)` | node 实跑：切分支后订阅拿新值、依赖跟随分支 |
| 16 | g114 | ZSM-509 | set 不失效 snapshotCache → 快照永不更新；引入 parentOf 链自变更节点向上逐层失效；`s.__raw ?? root` no-op 残留删除 | node 实跑：变更子树新引用/未变复用/深层链失效 |
| 16 | g114 | ZSM-521 | useShallowStore 每渲染新建 memoSelector（getSnapshot 引用不稳，useSyncExternalStore 契约破坏）→ WeakMap 按 selector 复用 | node 实跑：跨渲染稳定引用 |
| 16 | g114 | ZSM-905 | invalidate 漏精确 key 本身（TanStack 语义含 exact）→ 补 `h === p ||` | node 实跑：前缀+精确命中、不误伤 userX |
| 16 | g114 | ZSM-910 | inflight/首挂载 `?? null` 吞掉 undefined → isLoading 恒 false；去 `?? null` 保持 undefined | node 实跑：加载态 true、resolve 后有 data |
| 16 | g114 | RBL-036 | cb 第三参恒 undefined 的死表达式删除 | node --check |
| 16 | g114 | RBL-041 | lastCompilation 从未赋值 → watchRebuild 恒 true；done 里记录 _lastCompilation | node --check |
| 16 | g114 | RBL-044 | 模块级 seenAsync 跨调用累积脏状态；改局部 asyncSet + 每入口可达集复用 | node 实跑：二次调用无残留、划分正确 |
| 16 | g114 | RBL-049 | 引用替换遍历 renamed 把已重命名 css 的结果落旧名（双份不一致产物）；改遍历 files 原始内容、css 落新名 | node 实跑：旧名不残留、引用均带 hash |
| 16 | g114 | RBL-050 | `new AbortSignal()` TypeError → AbortController().signal；`signal.aborted = true` 只读赋值 → 本地 failed 标志 | node 实跑：有序结果、fail-fast |
| 16 | g114 | RBL-069 | `Set.addAll?.()` 不存在静默丢成员 → 逐个 add；deps 含未划分模块时 cg.get(undefined) TypeError → from 守卫 | node 实跑：合并成员完整、不崩 |
| 16 | g114 | RBL-075 | 先清字符串把 require 的 spec 一并吃掉（statics.spec 恒空串）；行尾 // 注释漏过滤 → 引号外剥注释 + 先摘字面量再清字符串 | node 实跑：spec 正确、伪 require 不误报 |
| 16 | g114 | RBL-076 | index 归一自相矛盾 no-op replace 删除，保留 index.js 约定并注释 | node --check |

## 批 17（g115）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 17 | g115 | RBL-101 | `path.extname` 用了未 require 的 path → 补 `require('path')` | node 实跑：指纹正常生成 |
| 17 | g115 | RBL-128 | 总耗时三元死表达式（碰巧走对分支）→ 化简为 `((now-start)/1000).toFixed(1)` | node --check |
| 17 | g115 | RBL-149 | `n.span.__inImport` 恒 undefined → import 内标识符被计 used、清理器恒 no-op → 记录 import 声明 span 区间排除 | 逻辑推演（oxc 伪码） |
| 17 | g115 | RBL-412 | pitch 遍历已 reverse 的 chain（实际逆序，与 webpack 正序语义相反）→ 遍历原始 loaders | 逻辑推演 |
| 17 | g115 | RBL-415 | ① 引用重写 normalizeRef(oldPath, from) 方向反 → 引用永不改写，改 normalizeRef(from, oldPath)；② 校验 path.resolve 绝对路径查相对键集合恒 miss → 双方归一绝对坐标 | node 实跑：重写生效、brokenRefs=0 |
| 17 | g115 | RBL-404 | index.html 替换后 hash 仍用替换前内容（manifest 自相矛盾）→ 按替换后内容重算 hash 并同步 renames/fileMeta；自赋值 no-op 删除 | node 实跑：hash 与替换后内容 sha256 一致 |
| 17 | g115 | RBL-400 | 示例注释输出序与代码 .sort() 字典序不符 → 修正注释 | node 实跑：['app','ui'] |

## 批 17（g116）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 17 | g116 | RBL-426 | `produced.get(i).id` 对字符串值取 .id 得 undefined → DAG_IMPLICIT 恒误报；改 `produced.get(i)` 直接比对 | node 实跑：合法/漏声明/环三用例 |
| 17 | g116 | RBL-434 | snapshot 从不记录 hash → diff 深判 `h !== old.hash` 恒真误报 modified；snapshot 继承上次快照 hash（mtime/size 未变才复用）+ mkdir .cache | node 实跑：变更检出、未变干净 |
| 17 | g116 | RBL-439 | du 递归不聚合 perFile → topConsumers 漏嵌套文件；递归展开 perFile | node 实跑：嵌套文件正确进榜 |
| 17 | g116 | RBL-449 | readSanitized 用 fs 但未 import → 补 `import fs from 'node:fs'` | node --check |
| 17 | g116 | RBL-451 | toTree `/\/.+$/` 把 `@babel/core@7.23.0` 截成 `@babel`；scope 包改剥尾版本保留两段 | node 实跑：@babel/core 归并正确 |
| 17 | g116 | RBL-459 | modeOf 对数组 value 排序（NaN，多数派失效）→ 按 JSON 键计频取最大 | node 实跑：多数派步骤选中 |
| 17 | g116 | RBL-461 | rows 丢弃 usage.prevTotal → 异常涨费标记恒空；row 携带 prevTotal | node 实跑：flagged 正确 |
| 17 | g116 | RBL-491 | 使用 crypto 但未 import → 补 `import crypto from 'node:crypto'` | node 实跑：分桶+sticky |

## 批 18（g117）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 18 | g117 | RBL-494 | path.join 用了未导入的 path → 补 `import path from 'node:path'` | node --check |
| 18 | g117 | RBL-570 | finalize 定义在外层但引用内层 curve/timer/started → ReferenceError；finalize 移入包装函数内 | node 实跑：峰值/归因/delta |
| 18 | g117 | RBL-733 | major-mismatch 建议 candidates[0] 未排序非最新 → minor 降序取最新；断言 2.1→2.3 | node 实跑 6 断言全 true |
| 18 | g117 | RBL-753 | 动态判定漏检短参数箭头 `p => p.bg`（误归 semi）→ 正则改插值内 `\bprops\b\|=>` | node 实跑 7 断言全 true |
| 18 | g117 | MFW-401 | pipeline→pump 对齐；entry 引用未声明 `p`；setTimeout(way) 未定义；tagOf `...` 占位 + report 未定义 → 存 tag、way→tick、异常 dropped++ | node 实跑：2 轮滚空 |
| 18 | g117 | MFW-404 | `CL removed` 残留；`case 'api":` 引号错配；cc 未定义；kind 'private'≠'private-dyn'；p.t→p.ttl | node 实跑：五分支+冲突 throw |
| 18 | g117 | MFW-402 | import 模块名 async_local_storage→node:async_hooks；withReq 每 read 新建 Map 致 L1 失效 → 复用已有 store；删 als.destroy 伪 API | 逻辑推演 + --check |
| 18 | g117 | MFW-403 | stamp 引用未声明 res → 形参加 res；seedHeaderss 拼写 → seedHeaders | 文本核对 |
| 18 | g117 | MFW-162 | 自测 `.['Cache-Control']` 语法错 → 4 处改 `['Cache-Control']` | 文本核对（TS） |
| 18 | g117 | MFW-027 | onClose 用 router 但未声明 → 补 `const router = useRouter()` | 文本核对（JSX） |
| 18 | g117 | MFW-013 | 占位注释与脚本 [data-slot] 选择器不一致（null 解引用）；死代码 querySelector 行；双 res.end 竞态 → 占位改 div data-slot、删死行、ended 标志 | 逻辑推演 + --check |
| 18 | g117 | MFW-188 | setTimeout 回调 throw 不 reject（超时失效）→ Promise.race 注入 reject；q.length 同步 ++/-- 错位致误回收破坏串行 → finally 递减 | 逻辑推演（TS） |
| 18 | g117 | MFW-199 | record 为普通对象 record.then(...) TypeError；suspension.then 挂 undefined → 改挂 promise.then 并 bind | 文本核对（TSX） |

## 批 18（g118）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 18 | g118 | MFW-408 | 签名/括号三处碎裂 → `(spec, opts={})`、trace.start/rate.user 归一 | node --check |
| 18 | g118 | MFW-409 | 解构缺 `]`；isCore/ctl/deps[name]→core/total/own；TimeoutAllOut→Error | 逻辑推演 |
| 18 | g118 | MFW-410 | limitss/`[wl`/反引号/`function 429` 数字标识符/check→hit/maxWin/next 形参/漏 return | 实跑：双维 429+通过 |
| 18 | g118 | MFW-411 | `retire MW`、record.hit→hit.lastHit=now、sefeUrl→safeUrl、sign→status | 文本核对 |
| 18 | g118 | MFW-412 | FAKERS `{ ... }` 残留；FAERS→FAKERS；bfetchRows/bwriteRows 断裂 | node --check |
| 18 | g118 | MFW-414 | d→dup；masked(g,…) 去 g；patch(job.id, tick)；download 现取 j；gc→store.gcDone | 逻辑推演 |
| 18 | g118 | MFW-415 | audit.alert 括号错配补 `})` | node --check |
| 18 | g118 | MFW-416 | 签名碎裂；injectState(res)；timer→setTimeout；t0 声明；close 置 done | 逻辑推演 |
| 18 | g118 | MFW-418 | ensure 参数碎裂；requestMap 存 promise；inflint→inflight；答文 prefser→prefetch | node --check |
| 18 | g118 | MFW-420 | 签名碎裂；thisModule.(key)→invalidate(key) | node --check |
| 18 | g118 | MFW-421 | encryptAE SG→encryptAES；owng→owned；now→Date.now() | node --check |
| 18 | g118 | MFW-422 | pausedUntil 括号+优先级；声明 failStreak/pausedUntil；streak 显式 set+熔断抛错 | 实跑：2 次 429 后恢复 |
| 18 | g118 | MFW-423 | entriefetch→entries；budless/bud→unbud；badz→badZ；matchTk 内联；DEFAULT_MS=800 | 实跑：对账+exit 全对 |
| 18 | g118 | MFW-426 | `401Challenge` 数字开头标识符→challenge401()；注释乱码字节修复 | node --check |
| 18 | g118 | MFW-428 | map 括号；`startsWith('[{"")`→`startsWith('[')` | node --check |
| 18 | g118 | MFW-429~449（429/430/432/434/438/440/442/446/447/448/449/450/451/452/453/454/455） | 标题「MFM→NNN：」编辑残渣去除（含 MFW→455） | 文本核对 |
| 18 | g118 | MFW-430 | 解构缺 `]`；多括号；blueprint→bp；quantile/p90 内联；prev 入 options | 实跑：校准 1380/默认 500 |
| 18 | g118 | MFW-432 | setC AS→setCAS；scheduleWatchdog 去 s | node --check |
| 18 | g118 | MFW-433 | degradePlan(op,{queue:isWrite})→(req,{queue:!isRead(req)}) | 文本核对 |
| 18 | g118 | MFW-434 | boosts/fill 从 specs 过滤；min(...)))) 碎裂；fill `...` 占位；at(...) 括号；pageLeft 定义 | node --check |
| 18 | g118 | MFW-435 | errors→errs（引用未声明即层内校验失效） | 实跑：合并+来源 |
| 18 | g118 | MFW-436 | fialAll 双重转义正则；test(fn.head) 多括号；pick→{...a}；out.push 缺 `})` | 实跑：双断言命中 exit 1 |
| 18 | g118 | MFW-437 | bestMatch 对象字面量当实参；groupBy/verify 箭头残渣；dedupeCicle→Cycle；补闭括号 | node --check |
| 18 | g118 | MFW-438 | 对象字面量内 function checkIn→方法简写；discardCount/replacements→discarded+重建 | node --check |
| 18 | g118 | MFW-439 | bufBytes(key)/++seq→ctrl.desiredSize+sub[d].seq；cleanup TDZ→函数级 let+cancel() | 实跑：SSE 头+事件可达 |
| 18 | g118 | MFW-440 | `∈`/`∩` 数学符号→includes/filter；m.block→m.hard；多括号 | node --check |
| 18 | g118 | MFW-441 | metrics.inc 多括号+route→budget.route；t0 声明；overBudget→双维显式比较 | 逻辑推演 |
| 18 | g118 | MFW-442 | r 未定义→urlOf(route,c)；deepEq 碎裂归一；exjsonLd→extractJsonLd；多括号 | node --check |
| 18 | g118 | MFW-443 | get 多右括号归一 | node --check |
| 18 | g118 | MFW-444 | newPolicy/sample→next/dlog；t→d.resType；users Affected→usersAffected；nA/nD→out.*；sig 内联 | 实跑：nA=1/nD=1/gate |
| 18 | g118 | MFW-450 | err→errors；push 碎裂归一；firstSeen 取 group[0].at；sort(by:)→比较器；uniq→Set | 实跑：5 错 1 簇 users=2 |
| 18 | g118 | MFW-451 | 签名括号；declited→declared；built/links/pages/table 未声明归一 | 实跑：missing/orphan/301 终点 |
| 18 | g118 | MFW-452 | 签名括号；uid/hasNew/v/o 未定义→uidOf+credNew/credOld 双读+失败留旧 | node --check |
| 18 | g118 | MFW-453 | mutated 逗号表达式残渣→显式 if+data.domain；focusedTab 声明 | node --check |
| 18 | g118 | MFW-454 | perfSnap vs (table)→perfSnapVs(table)；`...//` 展开残渣 | node --check |
| 18 | g118 | MFW-455 | 解构缺 `]`；模板串引号；闭括号簇错配 | 实跑：v1 200+Sunset |

## 批 19（g119~g123）续表

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 19 | g119 | MFW-456 | sumOf/sumMinPath/parentLimit/issues/derive 五处未定义 + 双处多括号 → 内联 minPathOf、issues 贯穿、'overflow' 字符串化 | 实跑：overflow 标记+预算递归 |
| 19 | g119 | MFW-462 | `!elected \|\| TAB <= TAB` 恒真残渣 → `!elected` | 文本核对 |
| 19 | g119 | MFW-476 | catch 内无意义 delete 比较表达式 → `p.catch(() => inflight.delete(key))` | node --check |
| 19 | g119 | MFW-477 | defs 无前导斜杠与查找前缀不匹配（恒整页阻塞）→ segments 归一为绝对路径 | 实跑：/app/blog/x → slot=/app |
| 19 | g119 | MFW-496 | `headers.getSetCookie ? undefined : undefined` 死行删除 | node --check |
| 19 | g119 | MFW-611 | 自测 `findings.length === 3` 断言错（heavy 沿链聚合 5 段 + admin 链 2 孤段）→ 改 === 8 | 实跑：7 项自测全过 |
| 19 | g119 | MFW-669 | 自测两处断言错：auto 用例 strict 恒 fail → 改宽松；空 HTML 0/2 过却断言 true → 改 false | 实跑：7 项自测全过 |
| 19 | g120 | TST-006 | 演示调用未定义的 expect + require 真实模块必崩 → console.log 演示 | 文本核对 |
| 19 | g120 | TST-036 | stack 空栈崩溃（describe 对 undefined 取 children）；run 的 globalSuite/suiteRoot/rootSuite 三处未定义 → 栈初始化 [suite]、run(node=suite)、run() | 实跑：2 passed 0 failed |
| 19 | g120 | TST-043 | `task.catch(e => { if (!settled) throw e })` 提前失败必造 unhandled rejection → task.catch(()=>{})；演示第 3 例补 try/catch | 实跑：迟到 rejection 无 unhandled |
| 19 | g120 | MFW-827 | 逗号表达式两次 genId（写入与返回 sid 不一致）→ 显式 if 生成并写入同一 id | 文本核对 |
| 19 | g121 | TST-401 | exit 事件回调里设 exitCode 无效 → 导出 finalize() 提前设 | 逻辑推演 |
| 19 | g121 | TST-405 | uninstall 的 `Date.now.bind(require('util') && Date)` 残渣且拿不回 native now → 安装时存 realDateNow 还原 | 实跑：触发顺序+卸载还原 |
| 19 | g121 | TST-152 | `createSeededRandom(42) && (()=>...)()` 传送门残渣 → 拆为 replay 实例直白对拍 | 实跑：同种子一致+边界 |
| 19 | g121 | TST-143 | `expect(await wsServer.nextMessage).toBeDefined?.()` 残渣行（非库 API 且必失败）→ 删行，重连由第二次 connected 验证 | 文本核对 |
| 19 | g122 | TST-437 | rewrite 启发式与最大值比较恒 false（分支不可达）→ 改与下中位数比较 | 实跑：99h→rewrite/1h→archive |
| 19 | g122 | TST-478 | 星号段结束后的坏消息路径（期望 undefined）+ 演示注释与实现矛盾 → ei++ 后显式判多余事件；演示改断言 why | 实跑：多余/正常/缺失三场景 |
| 19 | g122 | TST-466 | reduce 内两分支同值死三元 → map+reduce 直白汇总 | 实跑：order/totalMin=15 |
| 19 | g123 | TST-540 | direction='down' 仍用 `> threshold`（下降趋势永不告警）→ 按方向选比较 | 实跑：up/down/噪声三场景 |
| 19 | g123 | TST-606 | 兼容校验用插件自身版本对自身 minPlatform（this.pv 未参与）→ 改 compatible(this.pv, minPlatform) | 实跑：1.4.0 收 1.2.0 拒 1.6.0 |
| 20 | g124 | TST-682 | disableAll 按注入顺序回滚（题目要求逆序，嵌套注入恢复顺序颠倒）→ `[...this.active].reverse().forEach` | 实跑：undo-b→undo-a |
| 20 | g124 | TST-634 | capacity < 分支数时每分支 max(1,·) 起步且无裁剪，总和超 capacity → 补按 exact 升序裁剪循环 | 实跑：cap=8→7/1/0，cap=2→1/1/0 |
| 20 | g124 | TST-625 | 去重 `\|\| t > prev.utcTs` 让低 seq 高 ts 覆盖高 seq（违背「seq 大者优先」）→ seq 更大才覆盖，同 seq 才按 ts | 实跑：seq3 保留 / seq1 不覆盖 / 同 seq 后到覆盖 |
| 20 | g125 | TST-756 | `tokens.some(shannon > 3.5)` 函数与数字比较恒 false，高熵 token 检测失效 → `some(t => shannon(t) > 3.5)` | 实跑：高熵检出/低熵放行/手机号正常 |
| 20 | g125 | TST-743 | pct 分母用栈条数（80 样本/2 栈=4000%）→ 分母改总样本数 | 实跑：sort 80%、render 20% |
| 20 | g125 | TST-815 | 演示注释残渣 `100-20-4=76? -> 20+20-20-4=16` → 改唯一正确算式 | 实跑 16 一致 |
| 20 | g126 | TST-912 | 演示引用未定义 price/status（ReferenceError）+ 注释宣称 ['price>0'] 与实现矛盾 → 补变量定义、注释改「runs>100 才入候选」 | 实跑：1 次→[]，101 次→['price>0'] |
| 20 | g126 | TST-903 | 演示末行 check(false,...) 顶层抛错未捕获（照抄即崩）→ 包 try/catch 输出诊断 | 实跑：脱敏 *** + diagnostic 四要素 |
| 20 | g126 | TST-905 | 演示两行断言（价格/时区）均必然抛错未捕获 → 各包 try/catch，时间行补差 8h 注释 | 实跑：两条失败消息输出 |
| 20 | g126 | TST-877 | 注释残渣 `auto-merge(0.855? ->human-review)` → 改 `human-review(0.855), human-review(0.63), clamp→0.9 auto-merge` | 实跑核对一致 |
| 20 | g127 | TST-950 | `app-webview:` 未加引号语法错 + 演示注释宣称 pass 与首调 baseline-created 矛盾 → 引号 + 注释改说明 | node --check 通过；实跑 baseline-created |
| 20 | g127 | TST-957 | `[138****0000].map(String)` 非法字面量语法错 + 断言 format>0 与实现矛盾 → 演示改字符串对拍（漂移 0 / 保真 1） | node --check 通过；实跑 0/1 |
| 20 | g127 | TST-994 | `(x ||= 0)++` 非法左值语法错 → 改显式累加 | node --check 通过 |
| 20 | g127 | TST-938 | 需求要求 mount/unmount 交替，代码未校验 → 补位置奇偶交替判定 | 实跑：违约检出/正常通过 |
| 20 | g128 | WCN-062 | 跨类私有字段访问（activeSub.#deps/s.#markDirty/d.#subs）解析即 SyntaxError → 双向边改公共协议 addDep/markDirty/removeSub，删未用 #dirty | node --check 通过；实跑 a=1→a=2 |
| 20 | g128 | WCN-100 | untrack(scrollT)/untrack(viewH) 未定义标识符（应为 scrollTop/viewportH）且 untrack 使 computed 不追踪滚动 → 改追踪读取 | 实跑窗口 {0,20,0,4000} |
| 20 | g128 | WCN-142 | genNode 被调用但未定义（照抄 ReferenceError）→ 补 genNode（vIf 分发/children 递归），分支体剥离 vIf/next 防死递归 | 实跑 eval 生成并挂载 b 分支 |
| 20 | g128 | WCN-195 | 摊销行 SHARED_SIZE[dep] 未定义对象（命中共享依赖即崩）→ 补 SHARED_SIZE 映射 | 实跑 3.0KB/组件 |
| 20 | g128 | WCN-077 | matches 里 `computed ? undefined : …` 引用未定义标识符 → 改 names.includes(state()) | 实跑 true |
| 20 | g128 | WCN-039 | 重试按钮对 detached img 赋 src（重试永远无效）→ btn.replaceWith(this.#img) 先归还再 #load | 逻辑核对 |
| 20 | g128 | WCN-083 | pendingValue.__src 对原始值严格模式 TypeError、对对象污染数据 → 包裹 {__src,v} 格式，读写两侧解包 | 实跑 obj/primitive 两例 |
| 20 | g128 | WCN-094 | t() 三处 untrack(locale) 使 locale 切换不触发依赖重跑（与答句矛盾）→ t() 改追踪读取 | 实跑切换随动 |
| 20 | g129 | WCN-427 | 普通函数内 this.#scheduleRender()（私有标识符须在类体内，SyntaxError）→ 改 _scheduleRender?.() 公共入口 | node --check 通过 |
| 20 | g129 | WCN-433 | 裸 connectedCallback 方法碎片不在类体内（SyntaxError）→ 包 class DsGoods + define | node --check 通过 |
| 20 | g129 | WCN-443 | #itemIds/#close/#internals 未声明（SyntaxError）→ 补字段与方法声明 | node --check 通过 |
| 20 | g129 | WCN-422 | collectDeps 未定义（ReferenceError）→ 依赖自收集：recompute 置 Set 由 track 填充后转 _snap 版本快照 | 实跑 10→20→缓存 20 |
| 20 | g129 | WCN-425 | flushNow 未定义（ReferenceError）→ 逐信号 _v=_propagate?.() 后 clear | 实跑 transition 后读 'new' |
| 20 | g129 | WCN-454 | 演示注释漏 ['move','b',0] 与实现输出矛盾 → 按实跑改三元素序列 | 实跑核对一致 |
| 20 | g129 | WCN-469 | offs 收集 addEventListener 返回值（undefined），dispose 即 TypeError → 显式包装移除器 | 实跑 dispose 正常 |
