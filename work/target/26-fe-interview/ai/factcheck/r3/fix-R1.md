# 修复记录 R1（g001/g003/g005/g006）

## 已修
| 组 | 文件 | 改动要点 |
|---|---|---|
| g001 | 06-算法与手写/ALG-334-移动端触点的滑动判定.md | 新增 `longpressSlop = 10` 参数；`pointermove` 先算 `dist`，`dist > longpressSlop` 时 `clearTimeout(timer)` 取消长按，再判 `dist > swipeDist` 触发 swipe——落实「长按需位移 <10px」，且不置 `fired`（否则会吞掉随后的 swipe）。node 实测：20px 慢拖不触发长按、40px 触发 swipe、静止 600ms 仍触发长按 |
| g003 | 06-算法与手写/HW-394-手写一个敏感词过滤层.md | `buildTrie` 改为 `n = n[c] ??= {}`（原 `n.children[c]`：第二次迭代 `n` 已是叶子节点，其 `children` 为 undefined 直接抛错）。node 实测词库可建，`detect('你个sb啊')` 命中 `sb@2-4` |
| g003 | 06-算法与手写/HW-396-手写一个多语言输入适配.md | RTL 方向语义对调：`ArrowLeft → 'forward'`、`ArrowRight → 'backward'`，与同卡边界「物理左 = 逻辑前进」一致 |
| g003 | 06-算法与手写/HW-249-手写一个在线状态广播.md | `receive` 改为 `{ ...p, ...msg, seen: Date.now() }` 逐字段合并，心跳不再把 `cursor/sel` 冲成 undefined；node 实测心跳后 cursor/sel 保留 |
| g003 | 06-算法与手写/HW-377-手写一个思维导图.md | `childX` 移入子节点循环并按该子节点的 `cdir` 计算（原用父节点 `dir`，根节点三子全落同一侧）。node 实测三子 x 为 620/180/620，左分支子树继续向左延伸 |
| g003 | 06-算法与手写/HW-233-手写一个-diff-视图渲染器.md | 行对配对改为「只与紧邻的 removed/added 互配」（原 `x.type !== r.type` 会配到上一行 unchanged，`indexOf` 还退化成全表扫描）。node 实测 `foo bar`→`foo baz` 只高亮 `bar` |
| g003 | 06-算法与手写/HW-214-手写一个编辑器-undoredo-.md | 补齐 `cursorAfter` 契约：合并分支同步 `top.cursorAfter = op.cursorAfter ?? top.cursorAfter`，需求行补 `cursorAfter` 说明。node 实测 undo 回 0、redo 回 2 |
| g005 | 07-架构与设计/DP-101-重构实战满屏-ifelse-的促销计算器如何一步.md | 副作用分支改为 `{ sideEffects[r.type](ctx, r.payload); return p; }`，不再落到 fail-fast 抛错。node 实测输出 `320 [ 'A1' ]` |
| g005 | 07-架构与设计/DP-196-设计模式面试题-Top20-速答-一句话版本.md | `top20` 改为嵌套 `{ 本质, 实例 }`（原 20 条共用键名 `instance`，实际只剩 1 条），`quick` 取 `?.本质 / ?.实例`。node 实测 20 键齐全、`quick('策略')` 输出与注释一致 |
| g005 | 07-架构与设计/DP-202-React-Hooks-源码中的备忘录与链表.md | 执行完更新队列改为 `hooks[i].queue.length = 0`，保留数组引用，`setState` 闭包不再往废弃数组推。node 实测第二次渲染 `n = 1` |
| g005 | 07-架构与设计/DP-041-MVC-MVVM-和设计模式是什么关系-高频.md | 绑定表补 `['name', nameLabel]`，label 进入观察者回调。桩对象实测 `nameLabel.textContent === 'Jerry'`，与注释一致 |
| g005 | 07-架构与设计/DP-513-笔试-手写安全沙箱包装.md | 补 `has: () => true`（with 靠 [[HasProperty]] 决定是否走代理，缺失即完全穿透真全局）；同时补两处必要配套：`get` 对 symbol 键放行（with 会探 `Symbol.unscopables`）与 `k in t` 优先（沙箱内写入后可读回）。node 实测：全局未被污染、`secret` 被拦、白名单 `console` 可用 |
| g005 | 07-架构与设计/DP-493-笔试-手写Saga运行器.md | 恢复侧改成与 persist 同形：`const saved = restore?.() ?? {}`，再取 `saved.ctx / saved.doneSteps`。node 实测恢复续跑不再重放已完成步骤 |
| g005 | 07-架构与设计/DP-491-笔试-手写多级缓存.md | 新增 `#touch(key, entry)`（先 delete 再 set 才换序），L1 命中与 L2 提升都改走 `#touch`，真成 LRU。node 实测 maxMem=2、a 命中后再插 c，a 仍在内存被命中 |
| g005 | 09-垂直方向/AV-284-音视频弱网场景专项.md | 相等分支改为 `{ this.stableCount = 0; return; }`，抖动信号不再跨非连续变化累计。node 实测 good/fair 交替 5 次始终 good，连续 3 次 fair 才切换 |
| g005 | 09-垂直方向/XP-066-设计一个跨端深链体系-scheme---univ.md | `assetlinks.json` 改为官方 schema：顶层数组、`target.namespace = "android_app"` + `package_name`，去掉不存在的 `statement` / `app`。JSON 片段实测可解析 |
| g006 | 09-垂直方向/XP-101-Electron-自动更新的灰度通道怎么设计.md | 通道产物改为「按通道名产出 `latest.yml` / `beta.yml` / `beta-mac.yml`」，伪代码同步为 `GET /beta/beta.yml`（文件名即通道名）；`allowDowngrade = false` 处补注并改写追问 3：光改 yml 不会回退，需服务端下发一次性 `allowDowngrade = true`，回退窗口后复位 |
| g006 | 09-垂直方向/XP-144-设计一个跨端配置中心.md | `document.addEventListener?.(...)` 改为 `globalThis.document?.addEventListener(...)`。node 无 document 环境实测：原写法 `ReferenceError`，新写法静默跳过 |
| g006 | 11-软技能与求职/SOFT-1075-笔试题-手写晋升证据覆盖度评分器.md | 注释改为 `weakest: ['people','influence','tech']`；node 实测一致（tech 0.4 同样低于 0.6 阈值） |
| g006 | 11-软技能与求职/SOFT-1190-笔试题-手写晋升窗口时间线规划器.md | `start = 答辩日 − weeks[0]×7`、`end = 答辩日 − weeks.at(-1)×7 + 6`，修掉 start 晚于 end；评分点口径同步。node 实测 2026-12-15：11-03~11-16 / 11-17~11-23 / 11-24~12-07 / 12-08~12-14 / 12-15，连续且升序 |
| g006 | 11-软技能与求职/SOFT-1100-笔试题-手写职业履历时间线校验器.md | `g = toM(b.start) - toM(a.end) - 1`（首尾月都算在职），与注释「gap 3 月」及「<=2 月宽容」口径一致。node 实测 06→10 为 3 月、06→09 为 2 月被宽容 |
| g006 | 11-软技能与求职/SOFT-1125-笔试题-手写职业资产折算计算器.md | 代码去掉 `/4`（`annual` 明确为每年归属额），与正文公式一致；示例注释同步为 `A: 200+30*0.8*4 = 296；B: 220+40*0.25*4 = 260`，node 实测一致；评分点去掉「/4」 |

## 驳回
| 组 | 文件 | 理由 |
|---|---|---|
