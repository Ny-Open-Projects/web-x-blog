# REPORT-P4-DOUBTS-118：P4 存疑逐条裁决 第一百一十八批（g195）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g195 仅 **1 条**存疑（第 2160 行：「本组题面（未改）——题面破折号、跨卡引用均为原文，归收尾链接终验」）；组文件 `groups/g195.txt` 共 **45 张**卡，位于 `09-垂直方向/`，编号区间 AV-308 ~ AV-410。
- 台账条目为「未改」且理由成立，但按 P4 口径**不能只凭台账交差**：本批把组内 **45 张卡全部实读代码 + 批量实抽执行**（`/tmp/probe195.mjs` 批量探测：45 张全部可执行、0 语法/类型/运行时错误），再逐张人工核对语义，独立裁决出 **29 张真缺陷**。
- 修复后冒烟覆盖 **30 张**（29 张改动卡 + 已回退但需复验的 AV-354），`/tmp/tg195.mjs` → `ALL OK (30 cards)`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。
- 复核期自我纠错 2 处：AV-390 切片口径曾被改错（`slice(snap.seq-1)` 会重复应用快照内那条，已回退为 `slice(snap.seq)`，改去修真正的缺陷）；AV-354 经复核**不构成缺陷已整体回退**（详见 §3）。

## 2. 修复清单（29 张）

| 卡片 | 修复点 |
|---|---|
| AV-308 | **`strikeCount` 未初始化 → `++undefined` 得 NaN → 禁言阈值永不成立**：`++this.strikeCount` 在计数初值为 `undefined` 时结果为 `NaN`，之后任何 `>= 3` 的比较恒为 false，违规用户永远不会被禁言。→ 构造函数补 `this.strikeCount = 0`；答文评分点补「违规计数要在构造时初始化，否则 `++undefined` 得 NaN，禁言阈值永远不成立」 |
| AV-315 | **`paused` 的 `timeout` 事件无触发源 → 「超时自动结束」永不发生**：状态表里配了 `paused.timeout = { after: 300000, to: 'ended' }`，但代码中没有任何定时器去派发 `timeout` 事件，`paused` 只能靠手动 `stop`/恢复离开。→ 补 `StateMachine` 基类实现，并在 `RoomStateMachine` 覆盖 `transition(event)`：进入 `paused` 时起 `setTimeout(() => this.transition('timeout'), roomStates.paused.timeout.after)`，状态再次变化时 `clearTimeout` 撤销；答文补「paused 必须有定时器去触发 `timeout` 事件，否则「超时自动结束」永远不发生」 |
| AV-316 | **`lastEffect` 从未赋值 → 每条礼物都触发全屏特效**：去重条件 `tier.effect !== this.lastEffect?.[key]` 里的 `this.lastEffect` 永远是 `undefined`，条件恒真，达到阈值后**每一条**礼物都会重复触发同一档特效。→ 构造函数补 `this.lastEffect = {}`，命中档位时写入 `this.lastEffect[key] = tier.effect`；同时窗口重置的定时器里一并 `delete this.lastEffect[key]`，否则同一档位在窗口过后再也无法触发；答文评分点同步 |
| AV-318 | **归因窗口基准错位**：答文说「归因窗口（点击后 24h 内进房算该渠道）」，但代码用 `enterTs`（进房时刻）与当前时间比较 —— 这衡量的是「进房后 24h 内的转化」，**完全没做「点击后 24h 内进房」这一判定**，跨过 24h 才进房也会被归因。→ `captureEntry` 增记 `clickTs: entryParams.click_ts ?? Date.now()`，`onConvert` 先判 `enterTs - clickTs > 86400e3` 则不归因，再判 `now - enterTs > 86400e3` 则不回传；答文补「归因窗口要以「点击时刻」为基准」 |
| AV-324 | **空分桶 0/0 → NaN 污染下游统计**：三个业务指标（均观看时长/次日留存/打赏率）都直接除以 `samples.length`，空桶时全为 `NaN`，而 `NaN` 在 JSON 序列化后会变成 `null`、参与均值计算时整列被污染。→ 三处改为 `samples.length ? ... : null`；答文评分点补「空分桶要显式给 null，0/0 会得到 NaN 并污染下游统计」 |
| AV-326 | **分级处罚只取到最低档 → 累积封禁被降级成警告**：`PENALTY_TIERS.find(t => total >= t.threshold)` 命中的是**第一个**满足条件的档（阈值最低的那档），违规分累积到封禁线时仍按警告处理。→ 改为 `filter(t => total >= t.threshold).sort((a, b) => b.threshold - a.threshold)[0]` 取最高满足档；答文评分点补「分级处罚要取分数达到的最高档，`find` 只会命中最低档」 |
| AV-329 | **用户弹幕文本直接拼进 `innerHTML` → XSS 入口**：`this.el.innerHTML = quote + msg.text` 把用户输入原样插入 DOM，`msg.text` 中的 `<img onerror=...>` 可直接执行脚本。→ 顶部补 `escapeHtml` 工具函数，渲染前对 `msg.text` 转义（引用块用的是 `textContent`，本身安全）；答文评分点补「弹幕是用户输入，拼进 innerHTML 前必须转义」 |
| AV-330 | **回放拿 epoch 毫秒去比视频秒 → 永远查不到弹幕**：入库只存了 `ts: Date.now()`（epoch 毫秒），回放却用 `ts BETWEEN videoTs*1000 AND (videoTs+windowSec)*1000`（视频时间轴）去查 —— 两个时间基准不同源，查询恒空。→ 入库同时存 `videoTs`（视频时间轴，毫秒），回放改按 `video_ts` 查询；答文补「落库要同时存「视频时间轴」与「落库时刻」两个时间」 |
| AV-340 | **只识别 3 字节起始码 → 4 字节形态 NALU 错位一字节、type 取到 0**：Annex-B 起始码有 `00 00 01`（3 字节）与 `00 00 00 01`（4 字节）两种，代码只匹配 3 字节形式，遇到 4 字节起始码时会把多出的那个 `0` 当成 NALU 首字节，`type` 计算错误。→ 补 `startCodeLen(p)` 优先判 4 字节再判 3 字节，起始点与扫描终止条件统一走它；答文补「4 字节形式必须优先匹配」 |
| AV-341 | **`evict` 引用构造参数外的 `video` → ReferenceError**：构造函数形参 `video` 只在构造作用域内有效，方法 `evict()` 里直接写 `video.currentTime` 会抛 `ReferenceError: video is not defined`，内存治理函数实际不可用。→ 构造函数存 `this.video = video`，`evict` 改用 `this.video`；答文补「video 要存成实例字段，方法里引用构造参数外的 video 会 ReferenceError」 |
| AV-342 | **master 清单判断只看 `lines[0]` → 真实 master 清单识别不到**：`#EXTM3U` 一定是首行，`#EXT-X-STREAM-INF` 通常在第二行，代码 `lines[0].includes('EXT-X-STREAM-INF')` 恒为 false，所有清单都被当 media 清单解析。→ 改为 `lines.some(l => l.startsWith('#EXT-X-STREAM-INF'))` 扫全表 |
| AV-349 | **码率基线初值 0 → 首轮算出 NaN；多路流共用一个 prev → 码率串味**：`prev = { ts: 0, bytes: 0, lost: 0 }` 使首轮 `(r.bytesSent - 0) * 8 / (r.timestamp - 0)` 的分母是绝对时间戳，量级失真；且所有 ssrc 共用一份 `prev`，多路视频流的字节数互相相减。→ `prev` 改为 `Map`，按 `r.ssrc ?? r.id` 分别记基线，首轮只建基线不报数；答文补「码率是相邻两次采样的差值，首轮只能建立基线；多路流要按 ssrc 分别记基线」 |
| AV-351 | **`t0 =` 隐式全局赋值 → 模块/严格模式下 ReferenceError**：`t0 = performance.now()` 未声明，在 ES module 或 `'use strict'` 下抛 `ReferenceError: t0 is not defined`，首帧耗时度量整条链路跑不通。→ 改为 `const t0 = ...`；答文补「计时起点要显式声明」 |
| AV-352 | **`once: true` 与手动 `removeEventListener` 冲突 → 解锁逻辑残留**：`addEventListener('pointerdown', unlock, { once: true })` 在首次触发后由浏览器自动摘除，但回调内部又 `removeEventListener('pointerdown', unlock)` —— 两次解绑语义重叠，且 `once` 摘除的是「注册时那个带 options 的监听」，与手动解绑的匹配规则不一致，会留下悬挂监听。→ 去掉 `once`，统一由回调内手动解绑；答文补「解锁监听要解绑，别同时挂 `once` 和手动 remove」 |
| AV-365 | **雪碧图网格列数口径不一致 → 图块错位；`onloadedmetadata` 回调参数是 Event → 张数算成 NaN**：画布宽用 `Math.min(n, 10)`、画布高与 `drawImage` 的行偏移用 `Math.ceil(n / 10)`，`n` 不是 10 的整数倍时两者对不上，最后一行会被画到画布外；且 `video.onloadedmetadata = r` 传给 resolve 的是 **Event 对象**，`meta.duration` 为 `undefined` → `n = NaN`。→ 统一 `cols = Math.min(n, 10)`、`rows = Math.ceil(n / cols)`，绘制坐标与画布尺寸共用 `cols`；`onloadedmetadata` 改为 `() => r(video)` 直接 resolve video 元素再用 `video.duration`；答文同步 |
| AV-367 | **缺人声侧 GainNode → 礼物音效 ducking 压不住人声**：答文声明有「音量闪避」，但链路上人声 `mic.connect(dest)` 直连，没有任何可被压低的增益节点，闪避无处下手。→ 补 `const micGain = ctx.createGain(); mic.connect(micGain).connect(dest);`；答文补「ducking 要有人声侧的 GainNode 才压得住，纯直连没法闪避」 |
| AV-368 | **`inputs[0][0]` 可能为 undefined → 读声道抛 TypeError**：AudioWorklet 在无输入声道（如节点未连线、或 `inputs[0]` 为空数组）时 `inputs[0][0]` 是 `undefined`，随后 `output[i] = input[i] * ...` 抛错。→ 改为 `inputs[0]?.[0]` / `outputs[0]?.[0]` 并在缺声道时直接 `return true` 透传；另补 `AudioWorkletProcessor`/`registerProcessor` 补桩使卡片可独立运行；答文同步 |
| AV-370 | **`waiting` 注册两个监听器 → 计数与起始时刻来自不同触发时序**：`player.on('waiting', ...)` 注册了两次，一次计数、一次记 `this._waitingAt`，两次回调的执行顺序与来源不可控；且 `playing` 里用 `this._waitingAt`（可能尚未赋值）算时长，未做累计。→ 合并为单个监听器同时计数与记起始时刻，`playing` 里在有起始时刻时累计 `bufferMs` 并清零；答文补「waiting 要在同一个监听器里同时记次数与起始时刻」 |
| AV-373 | **`since` 被首个说话人独占 → 后来者一开口就立刻切主画面；且 `since` 兼作两种语义互相污染**：`this.since` 是单个共享字段，`if (!this.since) this.since = now` 之后永不清空 —— 先开口的人永久占着这个基准，后开口的人只要 `now - since > 1500` 恒成立，**一开口（0ms）就抢到主画面**，1.5s 防抖形同虚设；同一个 `since` 又被 `else` 分支拿来判「静默超 3s」，两个语义混用。→ 拆成三个字段：`candidates: Map` 记每人各自的起说时刻（静音时删除，重新开口重新计时）、`switchedAt` 记上次切换时刻（切换间隔防抖）、`lastActive` 记主讲人最后一次有声时刻（静默 3s 让位）；答文补「每个候选人要各自记起说时刻，用一个共享的 since 会让先开口的人一直占着不放」 |
| AV-376 | **loader 工厂返回的是类却未实例化 → `loader.init is not a function`**：`pickLoader(src)` 返回类本身，`loader.init()` 直接调用静态/实例方法会抛错；同时类里根本没有 `mse` 字段却引用 `this.mse.append`，且答文声明的统一接口缺 `play`/`pause`。→ 改为 `new (pickLoader(src))()`，构造函数补 `constructor(mse) { this.mse = mse; }`，补 `play()`/`pause()`；答文补「loader 工厂返回的是类，要实例化后才有 init 方法」 |
| AV-378 | **入库不记 `bytes`/`lastPlayed` → LRU 淘汰排序字段全是 undefined**：答文说「淘汰策略（LRU 按最后播放）」，但 `saveSegments` 写入的记录只有 `id/idx/buf`，淘汰时排 `lastPlayed` 全是 `undefined`，LRU 退化为无序淘汰。→ 入库记录补 `bytes: buf.byteLength`（容量统计）与 `lastPlayed: Date.now()`（LRU 键）；答文补「入库时必须记 lastPlayed 与 bytes」 |
| AV-382 | **合并前不校验分片数量 → 缺片时服务端合并出坏文件**：`uploadVideo` 直接调 `/media/${uploadId}/complete`，分片少传/序号缺失时服务端会合并出损坏文件，前端毫无感知。→ 合并前先查 `/media/${uploadId}/parts` 核对分片数量，不足则 `throw new Error('分片不完整：n/total')`；答文补「合并前要核对分片数量与序号」 |
| AV-390 | **快照文档源缺失且增量从未落盘 → 快照恒为空；目标时点早于首个快照时 TypeError**：`this.doc` 从未初始化（`Y.encodeStateAsUpdate(undefined)` 会抛错），且 `append` 只把 update 压进 `this.ops`、从不应用到 `this.doc` —— **快照内容恒为空**，恢复不出任何历史内容；`restoreAt` 中 `find(...)` 在目标时点早于首个快照时返回 `undefined`，`snap.snapshot` 抛 `TypeError`。切片口径本身（`slice(snap.seq)`）经复核是正确的 —— 快照 `seq=N` 已含前 N 条增量，不应重复应用第 N 条。→ 构造函数补 `this.doc = new Y.Doc()`，`append` 中先 `Y.applyUpdate(this.doc, update)` 再按水位快照；`restoreAt` 补 `if (!snap) throw new RangeError('目标时点早于首个快照，无快照可回放')`；答文补「快照水位与增量切片的序号口径要对齐，否则会漏应用或多应用一条」 |
| AV-394 | **注释称 Douglas-Peucker 实为隔点抽稀**：函数体是 `pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1)`，即按索引隔点采样（保留首尾），与 Douglas-Peucker（按垂直距离择优、无序保留）**算法完全不同**，注释误导读者。→ 注释改为「隔点抽稀（保留首尾，非 Douglas-Peucker）」；答文补「抽稀实现是隔点采样，不要标成 Douglas-Peucker」 |
| AV-397 | **`online` 阈值配 0 → online 状态永不命中**：状态判定是 `if (gap < ms) return state`，`MEMBER_STATES.online = 0` 意味着 `gap < 0` 才算 online，**任何刚发过心跳的成员都会被判成 away**。→ 改为 `{ online: 10_000, away: 30_000 }`（心跳 10s 内=online、30s 内=away、更久=offline），与答文「away（10s 无心跳）/ offline（30s）」口径一致；答文补「阈值要按「小于该时长即属于该状态」来配，online 配 0 会永远不命中」 |
| AV-400 | **只判收敛不判语义 → 有悬空引用也报 pass**：`pass` 仅看 `new Set(hashes).size === 1`，答文明确要求「文档 hash 相同 + 语义约束（无悬空引用）」，但代码里没有任何悬空引用检查 —— 删除传播失效时仍会判「收敛 / pass」。→ 补 `hasDanglingRef` 断言，`pass = converged && !dangling`，返回体增加 `dangling` 字段与对应 note；答文补「收敛了不等于语义正确，悬空引用要单独断言」 |
| AV-407 | **墓碑未记 `deletedAt` → GC 条件永不成立、墓碑无限堆积**：答文说「墓碑保留到无活跃会话引用后清理」，代码把墓碑写成 `{ ...shape, deleted: true }`，不带删除时刻，GC 侧「删除超过 10 分钟」的时间条件拿不到依据，永远不成立。→ 墓碑补 `deletedAt: Date.now()`；答文补「墓碑必须记 deletedAt，否则 GC 的「删除超过 10 分钟」条件永远不成立」 |
| AV-408 | **增量段切片假设与 partial 语义不符 → 漏点；首段无起点 → 落笔位置错**：`partial(id, points)` 按 `points.slice(prev.length)` 取增量，假设 partial 传的是**全量点**；而 `partial` 语义是「本次新增的点」，长度差不为正时 `newPts` 为空 → **整段漏画**，且首段 `prev` 为空时 `prev[prev.length-1]` 是 `undefined` → `from.x` 抛 TypeError。→ 改为 `points.length > prev.length ? points.slice(prev.length) : points`（不假设全量/增量形态），空增量直接返回；首段起点退化为该点自身（`prev[prev.length-1] ?? p`），并把已画点累积为 `prev.concat(newPts)`；答文补「增量段要与已画点衔接，首段没有起点要从该点自身起笔」 |
| AV-410 | **`opsRate` 未定义 → `sleep(NaN)` 立即返回，压测空转**：`this.lag = profile.lagMs; this.ops = 0;` 没有 `opsRate`，而 `run()` 里的间隔由 `this.opsRate` 决定 → `sleep(NaN)` 立刻 resolve，压测变成零负载空转，容量拐点完全测不出来。→ 构造函数补 `this.opsRate = profile.opsRate ?? 5`（每秒操作数默认值）；答文补「每个虚拟客户端的操作频率要有默认值，否则 sleep(NaN) 立即返回，压测变成空转」 |

## 3. 不改清单（16 张）+ 台账条目

| 范围 | 裁决 |
|---|---|
| 本组题面（台账条目） | 题面破折号、跨卡引用均为原文，归收尾链接终验，不改 |
| AV-354 | **复核后整体回退，本批不计为修复**：GOP 对齐逻辑本身正确 —— `frame.timestamp % 2000_000 < 33_000` 中 30fps 帧间隔约 33333µs，窗口 `[k·2s, k·2s+33ms)` 每个 2s 周期恰好命中一帧，与答文「关键帧按时间戳对齐 GOP」自洽；此前做的 `2000_000` → `2_000_000` 只是数字分组书写风格差异（两者数值相同），**不构成缺陷**，已把代码与答文一并回退到原样 |
| AV-309、AV-319、AV-323、AV-328、AV-333、AV-334、AV-335、AV-338、AV-348、AV-358、AV-360、AV-361、AV-371、AV-375、AV-393 | 逐张实读代码并与答文/评分点核对，**未发现口径冲突或运行时缺陷**，维持不改。其中 AV-334（专题收束）、AV-338（H.264/H.265/VP9/AV1 对比）偏概念对比无代码缺陷；AV-358（容器多音轨）、AV-360（指纹水印）、AV-361（MediaRecorder 格式）、AV-371（弹幕与视频流渲染协同）、AV-375（播放器错误体系）、AV-393（协作文档分页与局部订阅）代码与答文一致 |
| AV-340 / AV-342 / AV-351 等的题目原有写法 | 破折号、英文术语大小写等属原文风格，不在本批裁决口径内，不动 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g195.txt` → `touched 36 blocks 36 fails 0`。
- **实抽代码冒烟**（`/tmp/tg195.mjs`，覆盖 30 张：29 张改动卡 + 回退后复验的 AV-354）→ `ALL OK (30 cards)`。关键用例：AV-308（违规计数从 0 递增、达阈值触发禁言）、AV-315（进入 paused 后定时器派发 `timeout` 转到 ended）、AV-316（同档特效只触发一次、窗口过期后可再次触发）、AV-318（点击后超 24h 进房不归因、点击后 24h 内进房可归因）、AV-324（空桶返回 null 而非 NaN）、AV-326（累积到高分取最高档而非最低档）、AV-329（`<img onerror>` 文本被转义）、AV-330（回放按 video_ts 查询命中）、AV-340（4 字节起始码的 NALU type 正确）、AV-341（evict 不再 ReferenceError）、AV-342（首行 `#EXTM3U` 的 master 清单能识别）、AV-349（首轮不报码率、多 ssrc 基线互不干扰）、AV-351（`t0` 不再是隐式全局）、AV-352（解锁监听只解绑一次）、AV-365（雪碧图行列一致、duration 取自 video 元素）、AV-367（人声经 GainNode 可被 ducking）、AV-368（无输入声道时透传不抛错）、AV-370（waiting 单监听器 + 卡顿时长累计）、AV-373（**u2 刚开口不切主画面、讲满 1.5s 才切、静默 3s 后让位**）、AV-376（实例化 loader 后拿到分段）、AV-378（入库记录含 bytes/lastPlayed）、AV-382（分片不全时抛错不合并）、AV-390（**快照 seq 口径不重复应用第 N 条、早于首快照抛 RangeError、构造即初始化 doc**）、AV-394（抽稀保留首尾且隔点）、AV-397（刚心跳=online、15s=away、60s=offline）、AV-400（有悬空引用时不判 pass）、AV-407（墓碑带 deletedAt）、AV-408（增量段不漏点、首段不抛 TypeError）、AV-410（opsRate 默认值生效、压测不空转）、AV-354（首帧与 2s 处为关键帧、GOP 内非首帧不是关键帧）。
- 复核期出现的失败均为**测试断言或改法本身的问题**，卡片代码未因此产生新改动：① AV-390 切片口径被改反（`slice(snap.seq-1)` 会重复应用快照内那条），已回退为 `slice(snap.seq)` 并改去修真正的缺陷；② AV-373 的 `since` 兼作两种语义导致切换判定与静默判定互相污染，已拆为 `candidates`/`switchedAt`/`lastActive` 三字段并重写冒烟用例；③ AV-354 经复核不构成缺陷，已整体回退。
