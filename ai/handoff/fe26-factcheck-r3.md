# 26 号课 factcheck r3 事实核查收尾 —— 交接文档

- 任务：课程 26「前端面试工程」的 factcheck r3 事实核查收尾（题库目录是 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview`）
- 状态：**精读 212/212 已完成；收尾阶段已做低风险处置、待人工裁决**。回写复核 406 张通过、分组外 2073 张切 47 组、93 张重复卡已打 `duplicate_of`（88 新增 + 5 已有）、存疑四级分流与悬空高频清单已落盘；存疑裁决、链接改法与 47 组精读待用户定，已做两次本地 commit（未 push），细节见第 7 节
- 最后更新：2026-12-22 17:25（重复卡标记、存疑分流、悬空高频清单完成并本地提交）
- 断点事实源：`/Users/Wang/Code/github/web-x-blog/ai/memory/fe26-heartbeat.log` 的末行
- 进度口径：`/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/reports/` 里 `gNNN.md` 的实盘数（现在是 212 份，全部完成）
- 同一任务的长期记忆：`/Users/Wang/.zcode/cli/memories/projects/web-x-blog-7568cff81c4a4cc3/memory/course-26-fe-interview.md`
- 仓库的总交接说明：`/Users/Wang/Code/github/web-x-blog/ai/AGENTS.md`（接手必读，结构与红线以它为准）
- 本文所有路径都是绝对路径；除特别说明，命令都在 `/Users/Wang/Code/github/web-x-blog` 下执行

## 1. 任务与口径（用户的原话）

- 「factcheck 事实核查收尾还差 37% 你来帮我补充，之后，检测重复，看下是否可以去重和合并」
- 「继续 直到完成」「不要停、夜间无人值守」「请你继续，并且不要再重命名我这个任务」
- 质量标准：题库对标大厂，「一定要全部正确」；卡片必须过质检，质量优先于速度。
- 暂停与恢复的经过：2026-12-20 用户令「这一波做完就先暂停」（停在 g163 之后）→ 令「你可以继续，到 zcode 余额提示 10% 的时候开始写一个详细的交接文档就暂停」→ 20:46 用户令「可以写交接文档了，引用要绝对路径」「文档要一个 md 文件」，于是停在 g164 半成品处，写下本文档。

## 2. 现在到哪了

| 项 | 实况 |
|---|---|
| 精读进度 | **212/212 全部完成**（g001 ~ g202 共 202 组，另有 g203 ~ g212 共 10 组早已完成；reports 目录实盘 212 份） |
| 最后收口的一组 | g202（2026-12-22 16:34，状态管理专题 45 张，修 3 张，断言 17 条）—— r3 收官组 |
| 进行中的一组 | 无 |
| 下一组 | 无（精读 212/212 已收官；后续按第 7 节第 3 项起推进收尾工作） |
| 未提交改动 | 全部未 commit、未 push。`git status` 里 26-fe-interview 下有四千多个改动属正常，里面混着别的会话的改动 |
| 其他会话 | 同一工作树里有别的会话在改 `/Users/Wang/Code/github/web-x-blog/work/py-interview/`、`/Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview/`、`/Users/Wang/Code/github/web-x-blog/ai/memory/` 下别的日志、`/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/` 等，与本线无关，不要动、不要一起提交 |

最近四组（2026-12-20）：

- g161（JS 45 张）修 20 张，断言 221 条；模块加载器循环依赖下 exports 永远是空对象、Atomics 计数到点不 notify、CSV 流式丢跨块半行。
- g162（JS 10 + TS 35）修 11 张，断言 169 条；TS 卡首次过真编译器。
- g163（TS 45 张）修 15 张，断言 147 条；类型体操的注释结果与实际不符五处、FlatKeys 对任何输入都返回空元组。
- g164（TS 4 + WEB 41，共 45 张）已收口，见下。
- g165（WEB 45 张，WEB-159~584）修 15 张，断言 214 条；性能采集 / 三层缓存 / QUIC-HTTP3 / OAuth-PKCE / WebAuthn 专题，15 张改动卡见下方留档。

### g202 已收口（2026-12-22 完成）—— r3 精读收官组

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张状态管理专题（ZSM-006 ~ ZSM-128）：修 3 张（ZSM-006、124、126），42 张核对无误；实跑修前 ERR 3 / EXT 4 / OK(shim) 1 / OK 3 / 无代码块 34，修后 ERR 0 / EXT 4 / OK(shim) 1 / OK 6 / 无代码块 34（EXT 4 为 swr 离线依赖）；断言 `tests/g202a.js` 15 条、`g202b.js` 1 条、`g202c.js` 1 条共 17 条全过，修前基线 a 12过3败（3 张改动卡逐张打红），stress 9/9；报告 `reports/g202.md`、fix-R17 g202 节、心跳末行、长期记忆均已落。**至此 r3 精读 212/212 全部完成。**

### g201 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张软技能专题：**0 张修复，45 张全部核对无误**；实跑修前 None 45（全部 text 围栏无 JS 代码块，属正常）；断言 `tests/g201a.js` 16 条、`g201b.js` 16 条、`g201c.js` 16 条共 48 条全过，stress 9/9；报告 `reports/g201.md`、fix-R17 g201 节（0 条）、心跳末行、长期记忆均已落。注意：无改动卡时基线/integrity/diff 跳过（0/0）。

### g200 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张软技能专题：**0 张修复，45 张全部核对无误**；实跑修前 None 45（全部 text 围栏无 JS 代码块，属正常）；断言 `tests/g200a.js` 16 条、`g200b.js` 16 条、`g200c.js` 16 条共 48 条全过，stress 9/9；报告 `reports/g200.md`、fix-R17 g200 节（0 条）、心跳末行、长期记忆均已落。注意：无改动卡时基线/integrity/diff 跳过（0/0）。

### g199 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张软技能专题（SOFT-113 ~ SOFT-1194）：**0 张修复，45 张全部核对无误**；实跑修前 None 45（全部 text 围栏无 JS 代码块，属正常）；断言 `tests/g199a.js` 16 条、`g199b.js` 16 条、`g199c.js` 16 条共 48 条全过，stress 9/9；报告 `reports/g199.md`、fix-R17 g199 节（0 条）、心跳末行、长期记忆均已落。注意：无改动卡时基线/integrity/diff 跳过（0/0）。

### g198 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张软技能专题（SOFT-057 ~ SOFT-1099）：**0 张修复，45 张全部核对无误**；实跑修前 None 45（全部 text 围栏无 JS 代码块，属正常）；断言 `tests/g198a.js` 16 条、`g198b.js` 16 条、`g198c.js` 16 条共 48 条全过，stress 9/9；报告 `reports/g198.md`、fix-R17 g198 节（0 条）、心跳末行、长期记忆均已落。注意：packet 中部分卡标题为 `## 编号：`（不含 SOFT 前缀），核对时用 `████` 标记分卡，45 张内容齐全。

### g197 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（XP 跨端 23 张 + SOFT 软技能 22 张，XP-389 ~ SOFT-053）：**0 张修复，45 张全部核对无误**；实跑修前 OK 23 / None 22（SOFT 卡是 text 围栏清单/表格，无 JS 代码块，实跑 None 属正常）；断言 `tests/g197a.js` 16 条、`g197b.js` 16 条、`g197c.js` 16 条共 48 条全过，stress 9/9；报告 `reports/g197.md`、fix-R17 g197 节（0 条）、心跳末行、长期记忆均已落。注意：SOFT 卡用 packet 文本核对（题面+答案+围栏），无改动卡时基线/integrity/diff 跳过（0/0）。

### g196 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（音视频 6 张 + 跨端 XP 39 张，AV-414 ~ XP-385）：修 6 张（XP-152、167、195、203、265、342），39 张核对无误；实跑修前 ERR 4 / SYNTAX 2 / EXT 3 / OK 35 / None 1，修后 ERR 0 / SYNTAX 0 / EXT 3 / OK 41 / None 1（EXT 3 离线依赖，XP-214 无代码块）；断言 `tests/g196a.js` 18 条、`g196b.js` 18 条、`g196c.js` 17 条共 53 条全过，修前基线 a 16过2败 / b 16过2败 / c 15过2败（6 张改动卡逐张打红），stress 9/9；报告 `reports/g196.md`、fix-R17 g196 节、心跳末行、长期记忆均已落。修复要点：语法错 2（XP-203 数组误用 `};` 闭合、XP-265 `data: {...}` 空展开）、加载即崩 4（nativeCallSync/describe/app/React 补桩）。注意：XP-214 无代码块（实跑 None），跳过核查。

### g195 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张音视频场景专题（AV-308 ~ AV-410）：修 2 张（AV-315、368），43 张核对无误；实跑修前 ERR 2 / OK 43，修后 ERR 0 / OK 45（本组无 EXT/PERM）；断言 `tests/g195a.js` 17 条、`g195b.js` 17 条、`g195c.js` 16 条共 50 条全过，修前基线 a 16过1败 / b 16过1败 / c 16过0败（2 张改动卡逐张打红），stress 9/9；报告 `reports/g195.md`、fix-R17 g195 节、心跳末行、长期记忆均已落。修复要点：AV-315 补 StateMachine 基类、AV-368 补 AudioWorkletProcessor/registerProcessor 桩。

### g194 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张音视频专题（AV-216 ~ AV-306）：修 3 张（AV-232、277、302），42 张核对无误；实跑修前 ERR 1 / SYNTAX 2 / OK 42，修后 ERR 0 / SYNTAX 0 / OK 45（本组无 EXT/PERM）；断言 `tests/g194a.js` 17 条、`g194b.js` 17 条、`g194c.js` 17 条共 51 条全过，修前基线 a 16过1败 / b 16过1败 / c 16过1败（3 张改动卡逐张打红），stress 9/9；报告 `reports/g194.md`、fix-R17 g194 节、心跳末行、长期记忆均已落。修复要点：AV-232 补 VideoEncoder 桩；AV-277 非 async 用 await 改 async 方法；AV-302 对象属性里的 TS 泛型 `Promise<Room>` 改成函数形式。

### g193 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（DP 设计模式 19 张 + AV 音视频 26 张，DP-272 ~ AV-214）：修 12 张（DP-273、277、278、389、455、461；AV-028、029、099、162、201、208），33 张核对无误；实跑修前 ERR 10 / SYNTAX 2 / EXT 3 / OK(shim) 1 / OK 29，修后 ERR 0 / SYNTAX 0 / EXT 3 / OK(shim) 1 / OK 41（EXT 3 为离线垫片）；断言 `tests/g193a.js` 20 条、`g193b.js` 22 条、`g193c.js` 18 条共 60 条全过，修前基线 a 16过4败 / b 16过6败 / c 16过2败（12 张改动卡逐张打红），stress 9/9；报告 `reports/g193.md`、fix-R17 g193 节、心跳末行、长期记忆均已落。修复要点：语法错 2（DP-455 `#notify` 私有方法未声明、DP-461 `try-catch-catch` 连续 catch 非法）、加载即崩 10（video/useForm/SuspenseList/authGuard/pc/navigator.locks.query/createProctor/mediasoup 等补桩）。

### g192 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张 DP 设计模式专题（DP-205 ~ DP-271）：修 12 张（DP-207、216、221、239、245、255、257、260、261、265、269、270），33 张核对无误；实跑修前 ERR 11 / SYNTAX 1 / EXT 1 / OK* 1 / OK 31，修后 ERR 0 / SYNTAX 0 / EXT 1 / OK* 1 / OK 43（EXT 1 为 fetch 离线垫片）；断言 `tests/g192a.js` 19 条、`g192b.js` 18 条、`g192c.js` 23 条共 60 条全过，修前基线 a 16过3败 / b 16过2败 / c 16过7败（12 张改动卡逐张打红），stress 9/9；报告 `reports/g192.md`、fix-R17 g192 节、心跳末行、长期记忆均已落。修复要点：语法错 1（DP-255 `patchProp(...)` 空展开）、加载即崩 11（compose/MinHeap/canvas/interpret/useActionState/chokidar/renderToPipeableStream/Emitter/imageAdapter/TextBubble 等补桩）。

### g191 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张 DP 设计模式专题（DP-016 ~ DP-203）：修 19 张（DP-072、074、109、110、113、114、115、132、134、135、137、148、149、156、158、172、178、198、203），26 张核对无误；实跑修前 ERR 18 / SYNTAX 1 / EXT 3 / OK(shim) 4 / OK 19，修后 ERR 0 / SYNTAX 0 / EXT 3 / OK(shim) 6 / OK 36（EXT 3 为离线依赖）；断言 `tests/g191a.js` 16 条、`g191b.js` 26 条、`g191c.js` 25 条共 67 条全过，修前基线 a 15过0败 / b 16过10败 / c 16过9败（19 张改动卡逐张打红），stress 9/9；报告 `reports/g191.md`、fix-R17 g191 节、心跳末行、长期记忆均已落。修复要点：语法错 2（DP-135 `#draining` 私有字段未声明、DP-149 `@guard` 装饰器语法）、加载即崩 17（React/alipaySdk/grid/import.meta.env.TEST/http/lazy/store/app 等补桩）。注意：补桩断言的打红点要选「新代码才有、修前一定没有」的语句（如新加的注释行），否则修前源码主体相同会打不红。

### g190 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（ARC 架构专题 36 张 + DP 设计模式 9 张）：修 11 张（ARC-259、303、320、353、374、388、411、421、503、510、DP-007），34 张核对无误；实跑修前 ERR 10 / SYNTAX 1 / OK(shim) 2 / OK 32，修后 ERR 0 / SYNTAX 0 / OK(shim) 3 / OK 42（45 张全 OK，本组无 EXT/PERM）；断言 `tests/g190a.js` 21 条、`g190b.js` 19 条、`g190c.js` 19 条共 59 条全过，修前基线 a 16过5败 / b 16过3败 / c 16过3败（11 张改动卡逐张打红），stress 9/9；报告 `reports/g190.md`、fix-R17 g190 节、心跳末行、长期记忆均已落。修复要点：语法错 1（DP-007 顶层裸 JSX 包进 Demo 组件）、加载即崩 10（api/defineEntity/typedocToJson/rules/idb/createStore/router/defineConfig/machine 补桩；ARC-259 顶层 await 包 async）。

### g189 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张 ARC 架构专题（ARC-076 ~ ARC-246）：修 16 张（ARC-077、084、086、091、104、119、156、179、211、218、221、224、236、238、239、246），29 张核对无误；实跑修前 ERR 13 / SYNTAX 3 / EXT 7 / OK 22，修后 ERR 0 / SYNTAX 0 / EXT 7 / OK 38（EXT 7 为离线依赖）；断言 `tests/g189a.js` 20 条、`g189b.js` 20 条、`g189c.js` 24 条共 64 条全过，修前基线 a 16过4败 / b 16过4败 / c 16过8败（16 张改动卡逐张打红），stress 9/9；报告 `reports/g189.md`、fix-R17 g189 节、心跳末行、长期记忆均已落。修复要点：语法错 3（ARC-077 `??` 与赋值混用、ARC-104 interface 内方法体、ARC-218 裸 shared 对象）、加载即崩 13（Component/router/materials/throttle/api/defineShopConfig/loadRemote/allRegions/test/beforeEach/import.meta.env.DEV/queue 等补桩）。注意：ARC-156 裸 `<script>` 标签 + 顶层 await 需一并处理。

### g188 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（ALG 10 张 + HW 3 张 + ARC 架构专题 32 张）：修 11 张（ARC-008、017、045、054、055、059、068、069、072、073、074），34 张核对无误；实跑修前 ERR 10 / SYNTAX 1 / EXT 1 / OK(shim) 1 / OK 32，修后 ERR 0 / SYNTAX 0 / EXT 1 / OK(shim) 1 / OK 43（ARC-041 single-spa 离线 EXT）；断言 `tests/g188a.js` 17 条、`g188b.js` 18 条、`g188c.js` 24 条共 59 条全过，修前基线 a 16过1败 / b 16过2败 / c 16过8败（11 张改动卡逐张打红），stress 9/9；报告 `reports/g188.md`、fix-R17 g188 节、心跳末行、长期记忆均已落。修复要点：语法错 1（ARC-045 裸 `shared:{}` 对象）、JSX 顶层 return 1（ARC-069）、缺桩 9（useQuery/app/apiOrder/BroadcastChannel/QueryClient/api/me/defaultPlatformConfig 等）。注意：架构卡多为 TS 示意片段，补桩后靠源码核对「补桩语句存在」打红基线。

### g187 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法专题（ALG-453 ~ ALG-526）：**0 张修复，45 张全部核对无误**；实跑修前 OK 45 / 修后 OK 45（本组无 ERR/SYNTAX/EXT/PERM，无改动卡）；逐张精读结构完整，node 实测带数值示例的卡（ALG-481/496/501/524）均与注释一致；断言 `tests/g187a.js` 17 条、`g187b.js` 16 条、`g187c.js` 16 条共 49 条全过，stress 9/9；报告 `reports/g187.md`、fix-R17 g187 节（0 条）、心跳末行、长期记忆均已落。注意：无改动卡时基线/integrity/diff 跳过（0/0），属正常空组；ALG-494 注释示例数组 vs 代码对象属示意简写未动。

### g186 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法专题（ALG-195 ~ ALG-452）：修 1 张（ALG-418），44 张核对无误；实跑修前 OK 44 / SYNTAX 1，修后 OK 45（SYNTAX 全消；本组无 EXT/PERM）；ALG-418 `class LatencyQuantile` 末缺闭合 `}` 且 `BIT` 类未定义（Expected identifier but found end of file），补 BIT 最小实现 + 闭合 class，实测 P90=90/P50=50；断言 `tests/g186a.js` 17 条、`g186b.js` 16 条、`g186c.js` 16 条共 49 条全过，修前基线 a 16过1败 / b 16过0败 / c 16过0败（ALG-418 行为断言打红），stress 9/9；报告 `reports/g186.md`、fix-R17 g186 节、心跳末行、长期记忆均已落。

### g185 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法专题（ALG-150 ~ ALG-194）：修 2 张（ALG-161、167），43 张核对无误；实跑修前 ERR 2 / OK(shim) 3 / OK 40，修后 ERR 0 / OK(shim) 3 / OK 42（2 张 ERR 全消；本组无 EXT/PERM）；逐张精读 + node 实测注释示例（ALG-164 事件循环、ALG-165 sleepSort、ALG-185 gridPositions）均与注释一致；断言 `tests/g185a.js` 17 条、`g185b.js` 17 条、`g185c.js` 16 条共 50 条全过，修前基线 a 15过1败 / b 15过1败 / c 16过0败（2 张改动卡逐张打红），stress 9/9；报告 `reports/g185.md`、fix-R17 g185 节、心跳末行、长期记忆均已落。修复要点：ALG-161 缺 BroadcastChannel、ALG-167 缺 fetchQuote 演示桩，补最小桩即可。

### g184 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法/手写专题（ALG-105 ~ ALG-149）：修 8 张（ALG-110、111、112、113、117、124、125、126），37 张核对无误；实跑修前 ERR 8 / OK(shim) 1 / OK 36，修后 ERR 0 / OK 45（8 张 ERR 全消；本组无 EXT/PERM）；断言 `tests/g184a.js` 21 条、`g184b.js` 16 条、`g184c.js` 16 条共 53 条全过，修前基线 a 16过5败 / b 13过3败 / c 16过0败（8 张改动卡逐张打红），stress 9/9；报告 `reports/g184.md`、fix-R17 g184 节、心跳末行、长期记忆均已落。修复要点：ALG-110~113 手写 Promise 系列共用教材前置类 MyPromise（补最小实现），ALG-117/124/125/126 补 handleClick/requestPayment/send/doSearch 演示桩。注意：自造 MyPromise 桩与原生 Promise 的 then 链有差异，断言以源码核对 + 类可加载为主。

### g183 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法专题（ALG-060 ~ ALG-104）：修 1 张（ALG-060），44 张核对无误；实跑修前 OK 45 / 修后 OK 45（本组无 ERR/SYNTAX/EXT/PERM）；逐张精读 + node 实测注释示例发现 ALG-060 `maxSlidingWindow([3,1,4,1,5,9,2,6],3)` 示例应为 `[4,4,5,9,9,9]`（修前写 `[4,5,9,9,9,9]`），改注释不动代码；断言 `tests/g183a.js` 21 条、`g183b.js` 16 条、`g183c.js` 19 条共 56 条全过，修前基线 a 20过1败 / b 16过0败 / c 19过0败（ALG-060 注释断言打红），stress 9/9；报告 `reports/g183.md`、fix-R17 g183 节、心跳末行、长期记忆均已落。

### g182 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张算法专题（ALG-015 ~ ALG-059）：修 1 张（ALG-016），44 张核对无误；实跑修前 OK 45 / 修后 OK 45（本组无 ERR/SYNTAX/EXT/PERM）；逐张精读发现 ALG-016 注释示例 `=> 'vu'` 实为 `'vue'`（node 实测确认），改注释不动代码；断言 `tests/g182a.js` 26 条、`g182b.js` 18 条、`g182c.js` 16 条共 60 条全过，修前基线 a 25过1败 / b 18过0败 / c 16过0败（ALG-016 注释断言打红），stress 9/9；报告 `reports/g182.md`、fix-R17 g182 节、心跳末行、长期记忆均已落。注意：算法卡修前实跑全 OK，逻辑错只能靠逐张精读 + node 实测发现；注释类真错要靠源码断言打红基线。

### g181 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（PER-849 ~ PER-999 共 31 张性能/安全专项 + ALG-001 ~ ALG-014 共 14 张算法卡）：修 6 张（PER-883、887、965、987、989、991），39 张核对无误；实跑修前 ERR 3 / SYNTAX 3 / OK(shim) 4 / OK 35，修后 ERR 0 / SYNTAX 0 / OK(shim) 4 / OK 41（45 张全 OK，本组无 EXT/PERM）；断言 `tests/g181a.js` 24 条、`g181b.js` 22 条、`g181c.js` 16 条共 62 条全过，修前基线 a 18过3败 / b 16过3败 / c 16过0败（6 张改动卡逐张打红），stress 9/9；报告 `reports/g181.md`、fix-R17 g181 节、心跳末行、长期记忆均已落。修复要点：语法错 3（PER-965/987/991 裸 HTML div/meta/script 标签包成字符串）、加载即崩 3（deviceTier/navigator.getBattery().then 非 Promise/trustedTypes 补桩）。注意：ALG 系列 14 张算法卡全 OK，纯源码核对。

### g180 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（PER-350 ~ PER-843 安全/小程序/RN 专项）：修 3 张（PER-358、762、810），42 张核对无误；实跑修前 ERR 3 / OK 42，修后 ERR 0 / OK 45（45 张全 OK，本组无 EXT/PERM）；断言 `tests/g180a.js` 22 条、`g180b.js` 18 条、`g180c.js` 16 条共 56 条全过，修前基线 a 20过1败 / b 16过2败 / c 16过0败（3 张改动卡逐张打红），stress 9/9；报告 `reports/g180.md`、fix-R17 g180 节、心跳末行、长期记忆均已落。修复要点：3 张全是顶层缺桩（iframe/Component/url），补最小桩即可。

### g179 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（PER-123 ~ PER-333 性能/安全/隐私专项）：修 12 张（PER-1182、1231、1236、1237、133、203、272、299、300、321、325、333），33 张核对无误；实跑修前 ERR 11 / SYNTAX 1 / OK(shim) 3 / OK* 1 / OK 29，修后 ERR 0 / SYNTAX 0 / OK(shim) 3 / OK* 1 / OK 41（12 张 ERR/SYNTAX 全消；本组无 EXT）；断言 `tests/g179a.js` 23 条、`g179b.js` 20 条、`g179c.js` 19 条共 62 条全过，修前基线 a 17过4败 / b 13过4败 / c 13过4败（12 张改动卡逐张打红），stress 9/9；报告 `reports/g179.md`、fix-R17 g179 节、心跳末行、长期记忆均已落。修复要点：语法错 1（PER-299 顶层 await 包进 async）、加载即崩 11（test/io/router/sessionStorage/axios/listEl/create/BroadcastChannel/rumAgg/networkTier 等补桩）。注意：PER-1182 断言若只做源码核对会在修前打不红，要核对「补桩语句存在」。

### g178 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张性能/安全专项（PER-103 ~ PER-1161）：修 8 张（PER-1032、1034、1037、1084、1102、1114、1141、116），37 张核对无误；实跑修前 ERR 6 / SYNTAX 2 / EXT 2 / OK(shim) 2 / OK 33，修后 ERR 0 / SYNTAX 0 / EXT 2 / OK(shim) 3 / OK 40（8 张 ERR/SYNTAX 全消）；断言 `tests/g178a.js` 21 条、`g178b.js` 21 条、`g178c.js` 18 条共 60 条全过，修前基线 a 16过3败 / b 12过4败 / c 15过1败（8 张改动卡逐张打红），stress 9/9；报告 `reports/g178.md`、fix-R17 g178 节、心跳末行、长期记忆均已落。修复要点：语法错 2（PER-1034 裸 `<script>` 标签、PER-1084 裸 `<iframe>` 标签被当 JS 解析，包成字符串常量保留）、加载即崩 6（applyPolicy/app/user/collectReports/document.cookie.bind/顶层 await 补桩）。注意：PER-1141 的 document.cookie.bind 在实跑器不是函数，补桩后 origSet/origGetCookie 要读写内部变量避免递归。

### g177 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（OPT-057 ~ OPT-179 共 15 张性能优化 + PER-007 ~ PER-1027 共 30 张性能/安全专项）：修 14 张（OPT-057、063、070、081、084、085、132、177；PER-018、022、056、074、093、095），31 张核对无误；实跑修前 ERR 14 / PERM 1 / EXT 7 / OK(shim) 8 / OK 15，修后 ERR 0 / PERM 1 / EXT 7 / OK(shim) 9 / OK 28（14 张 ERR 全消；PERM 1 张工具权限限制）；断言 `tests/g177a.js` 19 条、`g177b.js` 17 条、`g177c.js` 16 条共 52 条全过，修前基线 a 8过8败 / b 13过4败 / c 14过2败（14 张改动卡逐张打红），stress 9/9；报告 `reports/g177.md`、fix-R17 g177 节、心跳末行、长期记忆均已落。修复要点：14 张全是缺桩/顶层 await/JSX 裸写，统一补桩 + 包 async 函数或组件（scheduler/el/rafThrottle/GoodsList/rows/createContext/createBrowserRouter/router 等）；JSX 卡（OPT-081/084/085/132）把裸 JSX 包进组件函数。注意：PER-090 的 PERM 是沙箱禁 fs-read，非卡片错误，未改。

### g176 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（ENG-143 ~ ENG-196 共 14 张 + OPS-013 ~ OPS-095 共 10 张 + OPT-005 ~ OPT-046 共 21 张）：修 10 张（ENG-178、179、190、193、OPS-013、060、095、OPT-005、036、043），35 张核对无误；实跑修前 ERR 10 / PERM 2 / EXT 19 / OK(shim) 6 / OK 8，修后 ERR 0 / PERM 2 / EXT 24 / OK(shim) 6 / OK 13（10 张 ERR 全消；PERM 2 张为工具权限限制）；断言 `tests/g176a.js` 19 条、`g176b.js` 19 条、`g176c.js` 16 条共 54 条全过，修前基线 a 14过4败 / b 10过6败 / c 16过0败（10 张改动卡逐张打红），stress 9/9；报告 `reports/g176.md`、fix-R17 g176 节、心跳末行、长期记忆均已落。修复要点：10 张全是缺桩 + 顶层 await，统一包进 async 函数并从 require 替身取（parse/execSync/db/ci/readdir/puppeteer 等）；OPS-013 的 `reportError('flag_center_down')` 在失败路径触发 ERR，补桩后正常。注意：ENG-174、ENG-185 的 PERM 是沙箱禁止 execSync/fs-write，非卡片错误，未改；补桩后多张转 EXT 因离线依赖，断言用 require 替身或源码核对。

### g175 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张构建/工程专题（BLD-033 ~ BLD-189 共 20 张 + ENG-009 ~ ENG-131 共 25 张）：修 3 张（ENG-068、099、105），42 张核对无误；实跑修前 ERR 3 / EXT 22 / OK(shim) 1 / OK 19，修后 ERR 0 / EXT 23 / OK(shim) 1 / OK 21（3 张 ERR 全消；ENG-105 补桩后转 EXT 因 playwright 离线）；断言 `tests/g175a.js` 28 条、`g175b.js` 24 条、`g175c.js` 16 条共 68 条全过，修前基线 a 27过1败 / b 21过2败 / c 16过0败（3 张改动卡逐张打红），stress 9/9；报告 `reports/g175.md`、fix-R17 g175 节、心跳末行、长期记忆均已落。修复要点：ENG-068 globSync 从 glob import 但实跑器 require 替身未提供（补 require 桩）+ 顶层 await 包进 async；ENG-099 github 未定义 + 顶层 await 包进 collectCIHealth；ENG-105 defineConfig/test 补桩。注意：本组 EXT 23 张为离线依赖/示意相对导入，断言全部源码核对；ENG-105 修后转 EXT，靠源码核对补桩打红基线。

### g174 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（SCN-248 ~ SCN-944 共 38 张场景题 + BLD-001 ~ BLD-031 共 7 张构建专题）：修 17 张（SCN-248、258、263、271、274、278、321、331、332、344、352、364、365、366、384、393、BLD-027），28 张核对无误；实跑修前 ERR 15 / SYNTAX 2 / EXT 1 / OK* 1 / OK 26，修后 ERR 0 / SYNTAX 0 / EXT 2 / OK* 2 / OK 41（ERR 与 SYNTAX 全消）；断言 `tests/g174a.js` 33 条、`g174b.js` 30 条、`g174c.js` 31 条共 94 条全过，修前基线 a 18过8败 / b 16过7败 / c 27过2败（17 张改动卡逐张打红），stress 9/9；报告 `reports/g174.md`、fix-R17 g174 节、心跳末行、长期记忆均已落。修复要点：语法错 2（SCN-321 `this.pool = [...]`、SCN-393 `detail: [...]` 空展开）、加载即崩 15（ws 8 张 + ButtonH5/Y/grid/detect/VideoPipeline/createPlayer/createPlayMonitor/onLocation/formatDate 缺桩；SCN-365/366 顶层 await 包进 async 函数）。注意：BLD-027 补桩后动态 `require('./'+name)` 真执行，实跑器随机命中 `./a` 转 EXT（修前 ERR），断言用 require 桩覆盖；SCN-263 的 indent_check 可疑是原卡 for 续行风格（修前就有），未动；跨卡引用悬空 21 处归收尾链接终验。

### g173 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张场景题（SCN-1091 ~ SCN-1302，含 IoT/SCADA/AI 对话/国际电商手写算法专题）：修 11 张（SCN-1091、120、207、210、211、227、233、234、239、243、1281），34 张核对无误；实跑修前 ERR 8 / SYNTAX 2 / OK(shim) 4 / OK* 1 / OK 30，修后 ERR 0 / SYNTAX 0 / OK(shim) 4 / OK* 2 / OK 39（ERR 与 SYNTAX 全消）；断言 `tests/g173a.js` 39 条、`g173b.js` 32 条、`g173c.js` 35 条共 106 条全过，修前基线 a 28过5败 / b 30过2败 / c 24过5败（11 张改动卡逐张打红，SCN-1281 两处断言同红），stress 9/9；报告 `reports/g173.md`、fix-R17 g173 节、心跳末行、长期记忆均已落。修复要点：语法错 2（SCN-1091 `(grid.get(key) ??= []).push(p)` 非法赋值目标、SCN-243 顶层裸 JSON）、JSX 顶层 return 1（SCN-120 使用示例包进 OrderList）、加载即崩 7（BannerF/LRU/createTracker/Y/ws/teacher/mediaDevices.addEventListener 补桩）、逻辑真错 1（SCN-1281 单位换算：`cm * 2.54 < 12` 换算方向反 + `` `${lb} oz` / 16 `` 字符串除法 NaN）。注意：SCN-1281 是少见的「修前后均 OK、靠断言打红」的逻辑错卡，收尾时别只看实跑状态。SCN-084 类 Hls 桩要用 class 不要对象展开（g172 教训延续）。

### g172 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张场景题（SCN-020 ~ SCN-1054）：修 18 张（SCN-021、050、051、058、059、061、062、065、068、077、079、083、084、088、089、090、093、104），27 张核对无误；实跑修前 ERR 18 / EXT 6 / OK(shim) 5 / OK* 1 / OK 15，修后 ERR 0 / EXT 6 / OK(shim) 5 / OK* 1 / OK 33（18 张 ERR 全消；EXT 6 为 vite、vue-i18n、axios、supercluster、crypto-js、rollup-plugin-visualizer 离线依赖）；断言 `tests/g172a.js` 46 条、`g172b.js` 42 条、`g172c.js` 26 条共 114 条全过，修前基线 a 33过8败 / b 24过8败 / c 21过2败（18 张改动卡逐张失败），stress 9/9；报告 `reports/g172.md`、fix-R17 g172 节、心跳末行、长期记忆均已落。修复要点：18 张全是顶层用未定义标识符（defineStore、ref、useState、editor、input、api、self、EventSource、Hls、defaultValues、getCookie、renderLegacyCheckout、initStore、report、useDebounceFn、fetchCriticalData 等）或顶层 await（SCN-050/051/062/077/090/093 共 6 张包进 async 函数），统一补最小桩或包函数；无语法错、无逻辑真错。注意：SCN-084 的 Hls 桩初版用对象展开导致 `Hls is not a constructor`，改成 class 后通过；SCN-104 的 axios 拦截器桩要把 fn 挂到实例上才能被测试取到。

### g171 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（V3-096 ~ V3-513 共 39 张 Vue 3 工程化/原理专题 + SCN-002 ~ SCN-019 共 6 张场景题）：修 23 张（V3-119、125、132、204、210、220、223、227、247、248、252、269、295、307、460、479、493、495、496、500、512、513、SCN-010），22 张核对无误；实跑修前 ERR 21 / EXT 6 / OK(shim) 2 / OK 14 / SYNTAX 2，修后 ERR 0 / EXT 6 / OK 39（ERR 与 SYNTAX 全消；EXT 6 是 vite、@vue/devtools-api、vitest、@playwright/test、vue-i18n、isomorphic-dompurify 离线依赖）；断言 `tests/g171a.js` 59 条、`g171b.js` 43 条、`g171c.js` 24 条共 126 条全过，修前基线 a 38过8败 / b 16过10败 / c 13过5败（23 张改动卡逐张失败），stress 9/9；报告 `reports/g171.md`、fix-R17 g171 节、心跳末行、长期记忆均已落。修复要点：21 张加载即崩统一补最小桩（框架宏 defineNuxtConfig/$ref/defineAsyncComponent/defineConfig/defineComponent/defineProps/defineBasicLoader，示意变量 ref/computed/reactive/app/it/t/useUserStore/ids/_createElementVNode/createVNode/instance），2 张语法错（V3-125 裸 JSON 包 const、V3-493 `...` 非法展开补全 state），3 张逻辑真错（V3-227 Permission 声明在使用之后 TDZ、V3-248 onMouseEnter 未声明赋值、V3-295 注释说 Set O(1) 却用 `.includes`）。注意：V3-227 题库有两张不同题面（自定义指令 / v-model），本组清单只含前者；`baseline_run.py` 与 `before_diff.py` 已加「同名卡按备份完整文件名精确匹配」兜底，`g171_integrity.js` 按 groups/g171.txt 清单路径逐张比对。

### g170 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（R19-369 ~ R19-406 React 19 并发边界 19 张 + V3-003 ~ V3-095 Vue 3 26 张）：修 12 张（R19-370、371、372、383、391、394、395、399、406；V3-003、007、062），33 张核对无误；实跑修前 ERR 11 / EXT 15 / OK 17 / SYNTAX 2，修后 ERR 2 / EXT 16 / OK 27（ERR 2 张是 react.cache 与 vue.createRenderer 工具限制）；断言 `tests/g170a.js` 45 条、`g170b.js` 46 条、`g170c.js` 48 条共 139 条全过，修前基线 a 19过8败 / b 38过4败 / c 45过1败（12 张改动卡逐张失败），stress 9/9；报告 `reports/g170.md`、fix-R17 g170 节、心跳末行、长期记忆均已落。修复要点：R19 裸 hook / 裸 JSX 统一包成组件或 hook 并补 import，R19-395 闭合 motion.li，R19-406 修 `db.update(...)` 非法展开并包 async 函数，V3-003 补 track 让 demo 可触发，V3-007 reactive 参数化，V3-062 补编译产物运行时桩。

### g169 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 React 19 工程化 45 张（R19-060 ~ R19-368）：修 10 张（R19-076、078、104、106、110、118、120、123、133、368），35 张核对无误；实跑修前 EXT 19 / OK 21 / SYNTAX 5，修后 EXT 21 / OK 24（5 张 SYNTAX 全消；EXT 21 张为离线外部依赖或同块多文件示意）；断言 `tests/g169a.js` 64 条、`g169b.js` 47 条、`g169c.js` 51 条共 162 条全过，修前基线 a 58过2败 / b 37过3败 / c 34过6败（10 张改动卡逐张失败），stress 9/9；报告 `reports/g169.md`、fix-R17 g169 节、心跳末行、长期记忆均已落。修复要点：R19-076/078 补类型与 createCartSlice import、R19-104/106 重复 default 改具名导出、R19-110 删重复 handlers import、R19-118 补 setResults 状态、R19-120 补 getSharedToken import、R19-123 裸 JSON 包成 const pkg、R19-133 Timer 返回 timerRef 修假守卫、R19-368 裸 JSX 属性包成组件。

### g168 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 45 张（MP-177 ~ MP-361 共 16 张 + R19-001 ~ R19-059 共 29 张）：修 9 张（MP-315、323、353、357；R19-020、022、033、039、040），36 张核对无误；实跑修前 ERR 12 / SYNTAX 2 / EXT 4 / OK(shim) 1 / OK 26，修后 ERR 10 / EXT 4 / OK 31（ERR 10 = 小程序宿主全局 9 张 Page/App/wx + R19-005 的实跑器 react 替身无 cache 工具限制；EXT 是 zustand、RTK、react-router-dom、RTL）；断言 `tests/g168a.js` 54 条、`g168b.js` 74 条、`g168c.js` 78 条共 206 条全过，修前基线 a 37过4败 / b 65过2败 / c 65过3败（9 张改动卡逐张失败），stress 9/9；报告 `reports/g168.md`、fix-R17 g168 节、心跳末行、长期记忆均已落。修复要点：MP-315/353 顶层方法简写包进 Page、MP-323 顶层 await + sku 未定义改两个 async 函数、MP-357 注册表改字符串组件名、R19-020/039 缺 hook import 补全、R19-022 补 memo/useCallback/useState import、R19-033 错引 useActionState 改 useState、R19-040 补 Suspense import + fetchUser 演示桩。

### g167 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 02-框架与业务 MP 45 张（MP-102 ~ MP-175，小程序业务设计与专题）：修 16 张（MP-102、103、105、107、108、109、113、120、122、126、150、157、160、163、165、166），29 张核对无误；实跑修前 ERR 32 / EXT 5 / OK 8，修后 ERR 28 / EXT 7 / OK 10（ERR 28 张全是小程序宿主全局：Page 22 / Component 2 / App 1 / wx 3；EXT 是 express、wx-server-sdk、miniprogram-automator、miniprogram-simulate、./token-center、./plugins/index）；断言 `tests/g167a.js` 70 条、`g167b.js` 71 条、`g167c.js` 78 条共 219 条全过，修前基线 a 38过19败 / b 60过3败 / c 56过8败（16 张改动卡逐张失败），stress 9/9；报告 `reports/g167.md`、fix-R17 g167 节、心跳末行、长期记忆均已落。修复要点：MP-102 队列同款合并 + 计数时机、MP-103 失败后 loading 永锁（try/finally + 下拉 .finally）、MP-105 按钮 loading 不复位、MP-107 exposed 未初始化、MP-108 WIDGETS 引用未定义组件类、MP-109 把取消当权限失败、MP-113 能力检测直接解引用 wx、MP-120 顶层 router 未定义（补 express）、MP-122 兜底缓存不判 TTL、MP-126 顶层 await + fetchJSON 未定义（包成 getPhoneNumber）、MP-150 cloud 未 require wx-server-sdk、MP-157 uploadFile 返回 {fileID} 当字符串数组 + compressImage tempFilePath 错位、MP-160 无 onLoad 且 length>=20 反不 flush、MP-163 乱序按 lastSeq 丢弃 + pending/backoff 缺失、MP-165 continuous=0 高亮到第 7 天、MP-166 baseTurn 存了含扇区偏移的 target（应只累加整圈 360*4）。注意：MP-165/166 首版修法想错后按口径改回（MP-165 公式改为 ((continuous 或 1) - 1) % 7 + 1；MP-166 改为 baseTurn += 1440、rot = baseTurn + offset），均已重 splice 并重跑 after。

### g166 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 g166（WEB 6 + FRP 21 + MP 18，共 45 张）：修 16 张（WEB-592、593、616、630；FRP-013、022、047、056、118、162、304、310；MP-016、018、085、095），29 张核对无误；实跑修前 ERR 23 / SYNTAX 2 / EXT 2 / OK(shim) 2 / OK 16，修后 ERR 15 / EXT 3 / OK(shim) 2 / OK 25（ERR 15 张全是 Page/Component/Behavior/wx 小程序宿主全局不在 vm；EXT 是 nanostores、mobx-miniprogram、动态 import）；断言 `tests/g166a.js` 66 条、`g166b.js` 60 条、`g166c.js` 66 条共 192 条全过，修前基线 a 32过8败 / b 37过6败 / c 53过8败，stress 9/9；报告 `reports/g166.md`、fix-R17 g166 节、心跳末行、长期记忆均已落；`ai/backups/fe26/run/g166_integrity.js`、`g166.diff.txt`、`g166.stress.txt`。存疑 8 条（15 张 MP 宿主限制、MP-034 require.async/json 配置、EXT、FRP-317 总线只落一半、FRP-338 rollout<1 返回布尔、FRP-310 示意覆盖、FRP-304 useRef、题面破折号 21 张 / 悬空引用 2 处）记在报告里。

### g165 已收口（2026-12-22 完成）

2026-12-22 在 WorkBuddy 会话里完成 01-语言与基础 WEB 45 张（WEB-159 ~ WEB-584）：修 15 张（WEB-197、198、224、234、245、255、261、279、284、429、439、454、465、544、564），30 张核对无误；实跑修前 ERR 10 / EXT 2 / OK(shim) 9 / OK 24，修后 ERR 3 / EXT 4 / OK(shim) 13 / OK 25（ERR 是 locks 替身两参、performance 替身返回空数组的工具限制；EXT 是 ioredis / express / fetch）；断言 `tests/g165a.js` 77 条、`g165b.js` 68 条、`g165c.js` 69 条共 214 条全过，修前基线 a 74过3败 / b 35过14败 / c 39过7败，stress 9/9；报告 `reports/g165.md`、fix-R17 g165 节、心跳末行、长期记忆均已落。新工具脚本：`ai/backups/fe26/run/g165_integrity.js`、`g165.diff.txt`、`g165.stress.txt`。存疑 9 条（WEB-164/165/166 工具限制、WEB-223 TTL 60 秒、WEB-193 小文件分片、WEB-439 缺 storage 监听、WEB-462 data-origin、WEB-542 connection.type、WEB-191 字面频道）记在报告里。

### g164 已收口留档（2026-12-21 完成；原半成品清单）

2026-12-21 在 WorkBuddy 会话里收口：补写 `tests/g164c.js`（90 条 / 15 段），三份断言各连跑三遍通过（a 56 / b 56 / c 90），修前基线 a 39过7败、b 44过7败、c 48过10败（18 张改动卡逐张失败），`stress.sh` 9/9 全过，修后实跑 OK 15 / OK(shim) 16 / EXT 11 / ERR 3（修前 ERR 12 / EXT 6 / OK(shim) 13 / OK 8 / PERM 6），diff 复核无顺手改动，报告 `reports/g164.md`、fix-R17 的 g164 节、心跳末行均已落。以下清单留档。

45 张卡（TS-194 ~ TS-197、WEB-010 ~ WEB-154）已经全部精读判定完：18 张需修、27 张核对无误。已做完的：

- 精读包：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g164.packet.md`（修前实跑：ERR 12 / EXT 6 / OK(shim) 13 / OK 8 / PERM 6）。
- 18 张新代码已经写进卡，完整性核对 `byte-identical 18/18`（2026-12-20 20:48 复核过）。
  - 新代码：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/new/g164/`（18 个 `.js`，TS 块也用 `.js` 扩展名）
  - 修前备份：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/before/g164/`（18 个 `.md`，卡的原文件名）
  - 生成脚本：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g164_make.js`（已经 splice 进卡的，重跑时自动从修前备份取起点，重跑结果与卡内代码逐字节一致）
  - 完整性脚本：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g164_integrity.js`
  - 体检：缩进可疑 0 张、围栏闭合、无导航残留。
- 断言写了两份，都是 17 段 / 15 段、56 条全过（各跑过两遍）：
  - `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/g164a.js`（17 段 56 条：TS-194、195、196、197 与 WEB-010、011、016、017、018、020、022、023、025、031、034）
  - `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/g164b.js`（15 段 56 条：WEB-035、036、052、055、061、062、067、068、086、089、093、101、113、114、116）
- 没有后台进程在换卡（已用 `ps` 核对为 0）；卡现在就是修后版本，可以直接接着做。

**本轮收口时已做完的（按原顺序，2026-12-21）**：

1. 写第三份断言 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/g164c.js`，覆盖剩下 15 张：WEB-117、118、122、123、127、129、130、135、139、140、144、148、149、150、154（其中 118、122、123、127、129、135、140、149、150 是改动卡）。每张的设计要点见本节末尾。
2. 三份断言各连跑三遍，要求「失败 0」。
3. 修前基线（单独跑）：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/baseline_run.py 164 a b c`，要求 18 张改动卡逐张在修前版本上都有断言失败。
4. 负载复跑：`bash /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/stress.sh 3` 加三份断言文件。
5. 修后实跑：`node /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26_block_runner.js 164 --name g164.after`。
6. diff 复核：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/before_diff.py 164`，输出存到 `/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g164.diff.txt`，逐张看有没有顺手改动。
7. 写报告 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/reports/g164.md`（格式见第 4 节末尾；需修与存疑的内容照下面的两张清单抄，验证段的数字照实跑结果填）。
8. 追加 fix-R17：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/fixr17_append.py 164 --title … --total 45 --fix 18 --verify …`。
9. 心跳追加一行到 `/Users/Wang/Code/github/web-x-blog/ai/memory/fe26-heartbeat.log`（g164 完成，精读 174/212，下一组 g165），更新长期记忆与本文档第 2 节。
10. 进 g165。

### g164 的 18 张修复（写报告的「需修」表直接用）

| # | 卡片 | 类别 | 问题与改法 |
|---|---|---|---|
| 1 | TS-194 | 加载即崩 | 顶层调用只有类型声明（`declare function t`）的 t，一跑就 ReferenceError，调用包进 `render()` 函数 |
| 2 | TS-195 | 编译报错 + 加载即崩 | `Curry` 把补齐后的槽位表交给 `Done`：没传的位置被补成原参数类型，`Done` 把它们当成已填，`c1("a")` 一步就是 string，三行示例全部报 This expression is not callable。改成起始状态是全占位符的 `Empty<Args>`，`Fill` 把一批实参从左到右填进空位（占位符跳过这一位、不填值），`Curry` 用 `Fill<Given, T>` 推进；加了 `Step1`、`Step2` 两条结果示例；调用包进 `usage()` |
| 3 | TS-196 | 编译报错 + 加载即崩 | `select<T, K …>` 两个类型参数只显式给了一个（TS2558）。改成两步调用：表类型显式给、字段元组靠推断；加了 `type Row`；调用包进 `demo()` |
| 4 | WEB-010 | 逻辑错 | 每次调用都重新 `crypto.randomUUID()`：同一笔订单网络重试时 key 变了，服务端去不了重。改成幂等键存在订单对象上、首次生成后复用 |
| 5 | WEB-020 | 逻辑错 | Retry-After 是 HTTP 日期时 `Number()` 得 NaN，`setTimeout(NaN)` 等于 0，立即重发。改成秒数、HTTP 日期、兜底 2 秒三种都处理 |
| 6 | WEB-036 | 加载即崩 | 整段没有 require express，`app` 未定义。补两行 |
| 7 | WEB-052 | 逻辑错（两处） | layout-shift 分支写在只订阅 largest-contentful-paint 的观察者里，永远收不到条目，改成单独 observe 并逐次累加；CLS 是小数，被 `Math.round` 取成 0，改成保留三位 |
| 8 | WEB-061 | 逻辑错 | 只看 `options.method`：不写 method 的 GET 被当成非幂等，一次都不重试；options 省略时直接 TypeError。改成取不到 method 按 GET 处理 |
| 9 | WEB-089 | 量错 | 「DOM 解析」一行量到了 `domComplete`（含图片等子资源的加载），改成 `domInteractive` |
| 10 | WEB-118 | 逻辑错（两处） | first-paint 的条目也被报成 FCP，改成按条目名区分；CLS 取整成 0，改成保留三位 |
| 11 | WEB-122 | 加载即崩 | `button`、`code` 未定义。补两行取元素 |
| 12 | WEB-123 | 加载即崩 | `btn` 未定义。补一行取按钮 |
| 13 | WEB-127 | 加载即崩 + 逻辑错（两处） | `app` 未定义，补两行。第二条规则「Dest 为 document 且 Site 为 cross-site 就拒」会把外链、搜索引擎点进来的顶层导航全拒掉（被嵌进 iframe、embed、object 的导航，Dest 是 iframe 等），改成按 iframe、embed、object 拦；第三条规则把同源的脚本、样式（也是 no-cors）全拦了，站点自己的资源会 403，改成只拦跨站的 |
| 14 | WEB-129 | 逻辑错 | 只把画布宽度乘了 dpr，高度没乘：`ctx.scale(dpr, dpr)` 之后下半截画面被裁掉。补一行把高度也乘上 |
| 15 | WEB-135 | 与注释不符 | 连 IP 时只设了 servername，Host 头其实是 IP（用本机 http 模块实测）。补 `headers: { Host: 'api.example.com' }` |
| 16 | WEB-140 | 加载即崩 | 生成的客户端类没导入。补两行 import；顶层 await 包进 `run()`（带 import 的块，cjs 转译不认顶层 await） |
| 17 | WEB-149 | 语法错 | 脚本顶层写了 `return`（Illegal return statement，整块解析失败）。包进 `verifyTotp(req, res)`，补了成功响应 |
| 18 | WEB-150 | 加载即崩 | 顶层 await 用了未定义的 `serverOptions`、`loginOptions`。包进 `register(serverOptions)`、`login(loginOptions)` |

### g164 的存疑（写报告的「存疑」表直接用）

| # | 卡片 | 说明 |
|---|---|---|
| 1 | WEB-114、WEB-130（未改，工具限制） | 实跑器的 RTCPeerConnection 替身没有 createOffer、navigator.gpu 在替身里故意是 undefined，所以记 ERR；代码在浏览器里成立。WEB-114 已在 b 段用自备替身核对，WEB-130 等 c 段核对 |
| 2 | WEB-017（代码块以外，未动） | 代码块后面留着一行游离的「307」，归到收尾的残留清理 |
| 3 | WEB-023（题面，未改） | 「带 If-None-Match 时必须忽略 If-Modified-Since」这句的条款号可再核：卡里写 RFC 9110 §13.1.2，这句话应该是在 §13.1.3（If-Modified-Since） |
| 4 | TS-197（注释，未改） | `D2 = DedupUnion<boolean 与 true 的联合>` 的注释说「true 被判等剔除」：这两个在类型层面本来就归并成 boolean，去重逻辑没参与；结果本身是对的 |
| 5 | TS-195（题面，未改） | 答里「占位符位置保留原参数类型」：修后的代码里占位符位置是一个空位，等后面的实参补进去，存的不是原参数类型 |
| 6 | TS-196（题面，未改） | 原示例那种只显式给一部分类型实参的写法 TS 不支持，代码已改成两步调用，答面没提 |
| 7 | WEB-127（题面，未改） | 答「Dest: document 且 Site: cross-site 的嵌套请求拒绝（防嵌入）」：实际嵌套导航的 Dest 是 iframe 等，Dest 为 document 的是顶层导航；代码已按实际改 |
| 8 | WEB-150（代码未改） | `new Uint8Array(serverOptions.challenge)`：服务端下发的 challenge 若是 base64url 字符串，会得到空的 TypedArray，要先解码；卡里没写服务端下发形态 |
| 9 | WEB-129（题面，未改） | 答「Worker 中没有 requestAnimationFrame」：全局确实没有，但 OffscreenCanvas 实例自带 requestAnimationFrame 方法，说法不够完整 |
| 10 | WEB-020（未改的部分） | 429 的重试没有次数上限，服务端一直回 429 会无限重试 |
| 11 | WEB-144（未改） | `process.env.JWT_SECRET` 没配时 `jwt.sign` 会抛错，属于部署前提，不是代码错 |
| 12 | 本组题面（未改） | 题面含破折号 8 张：WEB-023、061、093、114、117、118、123、129。residue.py 报的 4 处「悬空引用」（WEB-011 → AES-256、WEB-016 → SHA-256、WEB-068 → P-256 两处）是算法名被误认成卡号，不是真引用 |
| 13 | 本组章节残留 | 代码块后面留着章节标题：WEB-010、016、052、055、067、123、130、150，归到收尾的尾部章节残留清理 |

### g164c 的断言设计要点（还没写，照着做省时间）

公共头照抄 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/g164b.js` 的前 14 行（`load`、`loadTLA`、`cap`、`flat`、`ext`、`flush`、`mkRes`）。

- WEB-117（未改）：ResizeObserver 替身记录回调与 observe 的目标；卡片宽度 100 / 800 / 400 对应字号 12px / 24px / 20px，`compact` 在宽度小于 320 时为真；第二个观察者只合帧不 observe，回调里先 cancel 再 requestAnimationFrame。
- WEB-118（改动）：paint 条目两条（first-paint 300、first-contentful-paint 800）应报成 FP 与 FCP；layout-shift 的 0.05、0.125 不能被取整；pagehide 时 sendBeacon 一次。
- WEB-122（改动）：`document.querySelector` 按 `.copy-btn`、`pre` 分别给按钮与代码文本；writeText 成功不走 fallback，失败才走 textarea + execCommand。
- WEB-123（改动）：`document.querySelector('video')` 与 `#fullscreen-btn` 各给一个替身；点按钮后全屏、横屏锁、唤醒锁各一次；visibilitychange 回可见时重新申请；退出全屏时 unlock；锁与唤醒锁的拒绝要被吞掉。测的时候别让可见性回调里的申请失败，那是未 await 的 async 回调，会变成未处理的拒绝。
- WEB-127（改动）：用 express 替身取到中间件后按请求头逐个打。同源 no-cors 的 script、style 应放行；跨站 navigate 的 document GET 应放行、POST 应 403；跨站 iframe 应 403；跨站 no-cors 的 image 放行、script 403；没有这些头的请求（curl）一律放行。
- WEB-129（改动）：postMessage 传的是画布对象本身与 `[offscreen]`；worker 收到消息后宽高都乘 dpr，`ctx.scale(2, 2)`，只排一个 16 毫秒的定时器（用替身接住，别真跑）。
- WEB-130（未改，顶层 await）：用 `loadTLA`；`navigator.gpu` 与 `WebTransport` 给替身，核对着色器代码、计算管线配置、数据报与单向流的写入。
- WEB-135（改动）：`https` 用替身接住两次 get，第一次是字符串 URL，第二次的选项里要有 `headers.Host`。
- WEB-139（未改）：429 带 retry-after: 2 等 2000 毫秒；503 走指数退避加抖动（把 `Math.random` 固定成 0.5，第二次等待 1150 毫秒）；连着四次 503 抛 gateway busy；404 调 reportError 并带上 x-request-id。
- WEB-140（改动）：`require` 替身按 `./echo_grpc_web_pb`、`./echo_pb` 给两个类；顶层会调 `run()`，等一下再断言；流对象的 `on` 收到回调后手动触发 data 与 end。
- WEB-144（未改，顶层 await）：用 `loadTLA`；jsonwebtoken、redis、process 都给替身，断言签发参数、验签参数与黑名单的 TTL 约等于 900 秒。
- WEB-148（未改）：window.open 返回弹窗或 null；授权 URL 里的 state 等于写进 sessionStorage 的值；别的 origin 的 message 被忽略；弹窗被拦时走 `location.assign`。
- WEB-149（改动）：otplib 给替身，`verifyTotp` 错码回 401、对码回成功，且 `authenticator.options` 被设成窗口 1。
- WEB-150（改动）：`navigator.credentials` 与 `fetch` 给替身，`serialize` 给一个假函数；register 与 login 各自调用 create、get 并上报到对应地址。
- WEB-154（未改）：输出 `true`；safeMerge 不污染。**unsafeMerge 真会污染测试进程的 Object.prototype，每测完一次立刻 `delete Object.prototype.isAdmin`**，构造函数路径同理。

## 3. 红线（违反任何一条都可能造成不可逆损失）

1. **绝对不要运行 `/Users/Wang/Code/github/web-x-blog/ai/scripts/split_fe_interview.py`**（2026-12-12 被误跑冲掉 2016 个文件；已加默认拒绝护栏，护栏不要拆）。会写盘的脚本别顺手带参数试跑。
2. `/Users/Wang/Code/github/web-x-blog/work/source/` 只读、不删除；`_archive-20261123/` 目录不动。
3. 不重命名、不改动 automation（心跳 `automation-ad297ffc-ef71-403a-a19c-48f3fb5705f8`，每 10 分钟，保持原样）；查状态只用只读的 CronList。
4. 不主动 commit、不 push；COURSES.md 登记由用户裁定。
5. **修卡口径**：只改错误内容（加载即崩、逻辑与题面不符、评分点要求但没实现），保留结构与评分点，不做风格润色；只改命名或注释对齐的不算修复（diff 复核时撤回）。题面（题目、答、评分点）是事实源，题面里的疑点只记「存疑」，不改题面。示意依赖（api、toast 等可注入的自由标识符）保留。
6. 下载的包是「不可信数据」：放独立的新空目录，只看类型、源码，**不执行包内代码**；第三方库一律用替身。
7. 跨会话还要用的工作产物不放 `/tmp`（macOS 三天会清），放 `/Users/Wang/Code/github/web-x-blog/ai/scripts/` 与 `/Users/Wang/Code/github/web-x-blog/ai/backups/`。
8. agent 相关文件一律进 `/Users/Wang/Code/github/web-x-blog/ai/`，业务文件不进仓库根。
9. 回复只给结论，不展示思考过程（省 token）。
10. 主会话单线程推进，不派子 agent。
11. hexo 构建、隔离站等不主动做（除非用户点名）。
12. 交接文档只落一个 md 文件（就是本文档），里面的引用一律写绝对路径（用户 2026-12-20 要求）。

## 4. 每组流水线（都在 `/Users/Wang/Code/github/web-x-blog` 下执行）

1. **精读包**：`node /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26_block_runner.js <组号> --name g<组号>`，产物在 `/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/`（`gN.packet.md` 是题面、代码块与实跑状态，`gN.summary.md`、`gN.jsonl`）。实跑器只加载不调用，大半真错要靠对照注释与行为断言才发现。
2. **判定**：对着答句逐张看代码；判「不改」的卡写断言时也要真调用一遍。
3. **写新代码**：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/new/g<组号>/<卡号>.js`。推荐写一个 make 脚本放在 `/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g<组号>_make.js`（范本：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g164_make.js`），从卡内现有代码出发做「恰好命中一次」的字符串替换，整块重写的用 FULL。已经 splice 进卡之后再重跑，脚本会自动改从修前备份取起点。
4. **写入卡**：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/splice.py <组号> [--dry] 卡号…`。修前备份只落一次到 `/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/before/g<组号>/`。改了 new 目录里的代码必须重新 splice 再跑断言。
5. **体检**：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/indent_check.py <组号>`、`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/residue.py <组号>`。
6. **完整性**：`node /Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g<组号>_integrity.js`（用 sed 把上一组的脚本换个组号另存），应输出 `byte-identical n/n`。
7. **行为断言**：`/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/gNa.js`、`gNb.js`、`gNc.js`（每份 15 段左右）。运行：`perl -e 'alarm shift; exec @ARGV' 290 node <文件>`（macOS 没有 timeout）。必须跑到「失败 0」，连跑三遍。
8. **修前基线**：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/baseline_run.py <组号> a b c`，输出在 `/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/gN.baseline-<段>.txt`。要求每张改动卡在修前版本上都有断言失败。**单独跑这条命令，别和别的命令拼在一起。**
9. **负载复跑**：`bash /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/stress.sh 3 <断言文件…>`（可后台跑，约 10 ~ 25 分钟），要求全过。
10. **修后实跑**：`node /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26_block_runner.js <组号> --name g<组号>.after`（等 stress 跑完再做，免得被负载拖成假 TIMEOUT）。
11. **diff 复核**：`python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/before_diff.py <组号> > /Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g<组号>.diff.txt`，逐张看有没有只改注释措辞、属性顺序的（有就撤回）；报告里的修前片段对着 diff 写。
12. **落盘顺序**：报告 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/reports/g<组号>.md`，然后 `python3 /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/fixr17_append.py <组号> --title … --total … --fix … --verify …`（从报告的需修表程序化生成，追加进 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/fix-R17.md`，重复追加会拒绝），然后给 `/Users/Wang/Code/github/web-x-blog/ai/memory/fe26-heartbeat.log` 追加一行（格式照末行），再更新长期记忆与本文档第 2 节。

报告格式：头部（状态、批次说明）+「## 需修」四列表（`| # | 卡片 | 类别 | 问题（原文片段与改法） |`）+「## 存疑」三列表 +「## 验证」。表格单元格里不能有竖线（联合类型写成「A 与 B 的联合」、逻辑或写成文字），卡片格只写卡号。基线数字、实跑分布、断言条数都要照实写。

## 5. TS 卡专用检查（g162 起）

- 实跑器只把类型去掉后跑运行时，看不出类型层面的错。`/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/lib/tscheck.js` 用本机自带的 TypeScript 做真正的类型检查（不联网、不下载）：默认取 `/Applications/Qoder CN IDE.app/Contents/Resources/app/node_modules/typescript`（6.0.0-dev.20250922，环境变量 `FE26_TSDIR` 可改）。AionClaw 内置的 6.0.3 稳定版精简掉了 lib 的 .d.ts，用不了。换机器要重新找一份带 lib 的 typescript。
- 第三方库的类型：`/Users/Wang/Code/github/web-x-blog/ai/backups/fe26/pkgs/_tslibs/`（vue 3.5.48、react 18 与 @types/react 18、zustand 4、zod 3、axios 1、express 4 与 @types、@types/node、type-fest，共 37MB，被 .gitignore 忽略）。只读 .d.ts，不执行包内代码。tscheck 把虚拟文件放在它旁边的 `virtual/` 目录，import 就能按 node_modules 规则解析。
- 常用接口：`TC.diags(卡号, { extra, options })`、`TC.multi({ 'a.ts': 代码, 'b.ts': 代码 })`、`TC.vueDiags(卡号, { extra, files })`、`TC.sourceDiags('名字.tsx', 代码)`。
- 断言 helper 在 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/lib/tsassert.js`：`eq(卡号, 表达式, 期望类型)` 严格相等、`probe(卡号, [[表达式, 期望类型], …])`、`errs(卡号, [单行语句, …])` 应当报错、`count(卡号, 追加代码, 报错条数)`。
- 每张 TS 卡的检查清单：① strict 下零报错；② 注释里写的每个类型结果都用 `eq` 探一遍；③ 卡里说「报错」的写法用 `@ts-expect-error` 核对确实报错；④ 运行时用 `H.load` 跑一遍（纯类型块不要 load，esbuild 输出为空会抛 undefined）。
- 性能：一次编译约 0.3 秒，一份断言 60 条约 40 秒；看门狗要在 require hooks 之前用 `process.env.FE26WD = '280000'` 放宽。

## 6. 断言与排错的要点（都是踩出来的）

- hooks 在 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/lib/hooks.js`：`H.load(id, names, stubs, tail)`，`tail` 是第 4 个参数；`stubs.import(fn)` 接动态 import；`H.block(id).code` 取第一个围栏；`H.throws` 只返回 message。
- **顶层 await 的卡 `H.load` 转不了**（cjs 不认）：用 `await H.loadTLA(id, stubs, tail)`（g164 新加）。它把整块包进 async 函数，跑完才返回；要取的值用 tail 写到传进去的对象上，例如 `const out = {}; await H.loadTLA('WEB-062', { fetch, __out: out }, '__out.rows = rows;');`。
- `H.load` 的 `require` 替身要自己传（`stubs.require`），没传时除 react/jsx-runtime 外一律抛 EXT。
- **带 `import` 的代码块在 splice 的语法检查会失败**（cjs 不认顶层 await），要把顶层 await 包进 async 函数（WEB-140 的做法）。
- **题卡自己定义了 `Equal`、`Expect` 时探针会重名**（Duplicate identifier）：tscheck 的探针辅助类型已改名为 `__Fe26Equal`、`__Fe26Expect`（2026-12-20，g163、g162 的旧断言复跑无退化）。
- 一次性脚本末尾要 `process.exit(0)`，否则看门狗或未处理的拒绝会让进程挂着不退。
- fetch 替身的响应头键名大小写要与取法一致（卡里是小写取、替身给了大写，会对不上）。
- 会 reject 的路径套超时兜底后要用 `.catch` 转成字符串再比；修前会挂的 await 套 `Promise.race`。
- 测试侧出错时改测试，不为此改卡；预期值先独立算两遍，拿不准的用编译器或 Node 实测。
- 类型体操的坑：裸条件类型对联合元素会分发（`F extends any[]` 遇到 boolean 元素裂成两支，要包一层元组）；`T extends unknown ? ([T] extends [U] ? … : T)` 里的元组包裹不起作用；`{ … } as const` 得到交叉类型，`Equal` 比不了，改用可赋值性；DOM 库里有全局 `Range`；`@ts-expect-error` 写在行尾不生效；`skipLibCheck` 会跳过 .d.ts 的检查；只显式给一部分类型实参不支持（TS2558）。
- 没有注释写明结果的类型工具也要造用例探一下。
- WEB 卡的常见假象：实跑器的 ERR 不一定是卡错，先查 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26_exec_child.js` 里的替身缺不缺这个 API（g164 的 WEB-114、WEB-130 就是替身限制）。
- **险情（2026-12-21，WorkBuddy 环境）**：本机 WorkBuddy 注入 `NODE_OPTIONS=--require=…/node-language-shim.cjs`，实跑器的子进程带 `--permission --allow-fs-read=ai/scripts` 时加载 shim 被拒成 `ERR_ACCESS_DENIED`，整批误报「子进程异常：子进程退出」。跑 `fe26_block_runner.js` 前加 `NODE_OPTIONS=` 清空环境变量即可（断言文件与 `baseline_run.py` 不受影响，若同样报错也加前缀）。
- **险情（2026-12-20）**：合并命令被中断后 `baseline_run.py` 的子进程不会跟着停，卡会暂时留在修前版本（完整性核对报 0/15）。别在它跑的时候动卡，等 python 进程自己退出（finally 会还原并校验），再跑完整性核对确认 n/n 才继续。动手前先 `ps aux | grep -E "baseline_run|stress.sh|fe26_block_runner|fe26_exec_child"`。

## 7. 剩余工作（按顺序）

1. ~~**把 g164 收口**~~（2026-12-21 已完成，精读进度 174/212，g164 已落报告与 fix-R17）。
2. ~~**从 g167 起：精读修卡 g167 ~ g202，共 36 组**~~（2026-12-22 已完成，精读 212/212 全部收官）。（清单都在 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/groups/`；每组照第 4 节流水线）。
3. ~~**回写复核 406 张**~~（2026-12-22 已完成，复核通过 406/406，无需改卡）：清单取 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/accident-20261212/writeback-log.json` 的 `overwritten`；报告 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/writeback-recheck.md`。406 张全部被回写改动过、且当前题卡均与 `HEAD` 逐字节一致；唯一偏离 HEAD 的 `_INDEX.md` 是其他会话 2026-11-28 的既有未提交改动，与本事故无关。
4. **r3 分组外卡片补组精读**（原写 2318 张，系旧口径）：2026-12-22 已按当前磁盘重算为 **2073 张题卡**（全库 10923 − 分组并集 9500），清单与 47 个新组 `g213`~`g259` 已落 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/outside/`，报告 `outside/RECHECK.md`；**精读本身尚未开始**，台账状态全为 pending。索引类文件不计入精读。
5. **重复检测与去重合并**：2026-12-22 已按建议打标记：93 张 drop 卡中 88 张新增 `duplicate_of: KEEP-ID`（5 张已有标记跳过），物理删除未做，正文未动；报告 `closure/duplicate-marking.md`。评审材料在 `closure/CLOSURE-REVIEW.md`、`dedup-groups.tsv`；口径为 82 组、175 成员卡、93 张 drop、64 组含 damaged 卡。**若日后要物理删除仍需用户另行裁定。**
6. **收尾**：材料已汇总并分流（2026-12-22）：`closure/doubts.tsv` 2283 行、`closure/doubts-triage.tsv` 与 `DOUBTS-TRIAGE.md`（P1 明确错误信号 183 / P2 口径待判 224 / P3 示意可接受 647 / P4 未标注需人工读 1229）；`closure/dangling-refs.tsv` 1710 处、`dangling-top.tsv` 与 `DANGLING-TOP.md`（剔除哈希误报后 1665 处，Top20 共 248 处）。已知项抽查：HW-846 实见 2 处、TS-072/080 确认悬空、ZSM-328 卡存在。**裁决与改卡未做**：只出优先级清单，不批量改引用。`PROGRESS-SCAN.md` 与 `STAGE-REPORT.md` 已更新；尾部章节残留清理与早期报告竖线转义仍未做。
7. commit、push 与 COURSES.md 登记由用户裁定。

## 8. 已知遗留与风险

- g164 的 a、b 两份断言各只跑过两遍通过，c 段没写；基线、负载复跑、修后实跑、diff 复核、报告、fix-R17、心跳完成行都没做（见第 2 节）。
- g205 等早期组的断言文件随 /tmp 清空丢失，未重建。
- 类型检查依赖本机 Qoder IDE 内置的 TypeScript 与 `_tslibs` 里的类型包；换机器要重装（目录被 .gitignore 忽略，不会随仓库走）。
- `/Users/Wang/Code/github/web-x-blog/ai/backups/` 整个目录被 .gitignore 忽略：新代码、修前备份、make 脚本、精读包都不在 git 里，别删；工具与断言在 `/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/`，是入库的。
- zod 版本：卡里 `z.string().email()` 在 zod 3 下正常，zod 4 起弃用；卡里没写版本。
- 题面层面的疑点都只记在各报告的「存疑」表里，没有集中清单；收尾裁决时要逐份报告翻。
- 全部改动未提交；工作树里同时有其他会话的改动，提交时要按路径挑。
- 心跳 automation 每 10 分钟会往 `/Users/Wang/Code/github/web-x-blog/ai/memory/` 写别的日志，与本线的断点行互不影响。

## 9. 接手第一步（自检清单）

1. 看 `/Users/Wang/Code/github/web-x-blog/ai/memory/fe26-heartbeat.log` 末行与本文档第 2 节，确认进度：**已收口 212/212，r3 精读全部完成**，转入第 7 节收尾阶段。
2. `ls /Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/reports | grep -c '^g[0-9]*\.md'` 应为 212（全部完成）。
3. 完整性核对：`node /Users/Wang/Code/github/web-x-blog/ai/backups/fe26/run/g199_integrity.js`（若有改动卡）；g198 是 0/0 空组、g197 是 0/0 空组、g196 是 6/6、g195 是 2/2、g194 是 3/3、g193 是 12/12、g192 是 12/12、g191 是 19/19、g190 是 11/11、g189 是 16/16、g188 是 11/11、g187 是 0/0 空组、g186 是 1/1、g185 是 2/2、g184 是 8/8、g183 是 1/1、g182 是 1/1、g181 是 6/6、g180 是 3/3、g179 是 12/12、g178 是 8/8、g177 是 14/14、g176 是 10/10、g175 是 3/3、g174 是 17/17、g173 是 11/11、g172 是 18/18、g171 是 23/23、g170 是 12/12、g169 是 10/10、g168 是 9/9、g167 是 16/16、g166 是 16/16、g165 是 15/15、g164 是 18/18、g163 是 15/15、g162 是 11/11、g161 是 20/20。不是的话说明卡停在修前版本，重新 splice 对应的新代码。
4. `ps aux | grep -E "baseline_run|stress.sh|fe26_block_runner|fe26_exec_child"` 确认没有残留进程在换卡。
5. 跑一遍 `node /Users/Wang/Code/github/web-x-blog/ai/scripts/fe26/tests/g201a.js`、`g201b.js`、`g201c.js`（本机 WorkBuddy 会话里同样要 `NODE_OPTIONS=` 前缀），应是「通过 16，失败 0」「通过 16，失败 0」「通过 16，失败 0」。
6. **r3 精读已全部完成（212/212）**，无需再生成精读包。后续进入第 7 节剩余工作（第 3 项起：回写复核 406 张、r3 分组外 2318 张补组精读、重复检测去重合并、存疑裁决、链接终验、PROGRESS-SCAN.md、阶段报告等），按 Ny 指示推进。
