# REPORT-P4-DOUBTS-28：P4 存疑逐条裁决 第二十七批（g105）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g105 共 **45 条**存疑（AV 系列 20 条 + XP 系列 25 条；组文件 45 张卡）。
- 逐条读卡裁决：**确定缺陷/口径修复：12 张卡**（AV-419/420/421/422/423/424/428/430/432/435/436/441）；**不改/维持通过：31 条**（AV-425、AV-427、AV-431、AV-433、AV-434、AV-437、AV-440、AV-444、XP-009、XP-011、XP-027、XP-031、XP-036、XP-037、XP-040、XP-042、XP-043、XP-044、XP-045、XP-050、XP-054、XP-057、XP-058、XP-060、XP-063、XP-064、XP-065、XP-067、XP-076、XP-083、XP-094）；**台账滞后 2 条**（XP-056、XP-059 在题库目录中已无对应卡片文件，无法读卡，归档区亦无，记录待台账清理）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（TS 块经 esbuild 转译），覆盖 12 张改动卡，`ALL OK`。
- 冒烟额外暴露并顺带修复 2 处存疑未点名的缺陷：AV-420 `urls.includes('turn')` 对数组 urls 恒 false（改为按 `^turns?:` 前缀判断）；AV-436 `kbps <= maxBitrate * 1.2` 单位混用（Mbps 入参与 kbps 对比恒 false，改为 `maxBitrate * 1000 * 1.2`）。

## 2. 修复清单（12 张）

| 卡片 | 修复点 |
|---|---|
| AV-419 | 轨道数硬编码 `laneCount(200)`（高度不可配）；定时回收按 `enterAt` 查找同刻会误删；无停止清理 → 构造增 `height` 参数（默认 200）存为实例属性，轨道数由 `laneCount()` 决定；每条弹幕分配唯一 `id` 回收时按 id 删除；`timers` 集合记录定时器并新增 `stop()` 全清 |
| AV-420 | acceptOffer/acceptAnswer 前到达的远端 candidate 丢失；TURN 校验对数组 urls 恒 false → 新增 `pendingCandidates` 队列与 `addRemoteCandidate`，`setRemoteDescription` 后统一 flush；TURN 校验改为 `[].concat(urls).some(u => /^turns?:/.test(u))` |
| AV-421 | `ctx.resume()` 返回 Promise 未处理；AudioContext 常驻无销毁 → 保存 `this.ready`（调用方可 await，resume 缺失/失败安全兜底），新增 `destroy()` close ctx 并清监听 |
| AV-422 | `ondataavailable` 内 `idbAppend` 未串联，`stop()` 后立即 `idbAll` 与落盘竞态 → 用 `_writes` 串行链记录每次写入，`stop()` 先 `await this._writes` 再读 chunks；`stop()` 后复位 `started=false` |
| AV-423 | seek 超时/错误路径未统一清理监听与定时器；seekable 校验未落地；负值未钳位 → 抽 `cleanup()` 清 timer 与 onseeked/onerror；按 `video.seekable` 区间钳位目标时间；`Math.max(0, ...)` 防负值 |
| AV-424 | 题面声明的 TARGETDURATION 口径未落地（用固定 segmentDur 参数）→ 构造改收 `(video, hls, { serverAccum, fallbackSegmentDur })`，新增 `targetDuration()` 优先读当前 level 的 `details.targetduration`，E2E 累积与追帧阈值均按实际 segment 时长计算 |
| AV-428 | 本地 `splice(index)` 与远端全表 `sort(ts,site)` 混排致双端结果不一致；删除未实现 → 新增统一全序 `_cmp(ts→site)` 与 `_sort()`，本地 insert 与 remoteUpsert 均走同一排序；`remoteUpsert` 冲突按 `(ts, site)` LWW；新增 `remove(id)` 墓碑（`deleted=true` + ts 提升）并可同步收敛 |
| AV-430 | owner 可能被同级 owner 误踢；无低优先级可踢时判定错乱 → 受害者过滤条件改为「非自己 + 非 owner + 角色不高于加入者」，按低角色优先、同角色最久不活跃排序；无受害者时撤回本次加入并返回拒绝，容量不越界 |
| AV-432 | 连败计数全局不分错误类型；恢复成功后 log 跨轮累积 → `streaks` Map 按错误类型分别计数，命中 `maxStreak` 才熔断；恢复成功删除该类型计数并把本次日志随结果返回后清空 |
| AV-435 | `waitIceGathering` 直接赋值 `pc.onicegatheringstatechange` 覆盖外部监听 → 改 `addEventListener/removeEventListener` 只移除自己的回调，timeout 与 complete 统一走 `done()` 清理 |
| AV-436 | 逐字段回退只在第一个字段就 return；生效校验单位混用 → 回退改为累积删除字段逐步尝试并返回完整 `fallback` 数组；`effective` 改 `kbps <= maxBitrate * 1000 * 1.2` |
| AV-441 | 黑屏/静音共用单一 streak 混合归因；OffscreenCanvas 每次检查新建；无停止 → 拆 `blackStreak`/`silentStreak` 独立确认（黑屏 2 次、静音 3 次），复用画布，`paused/ended` 时清零，新增 `stop()` |

## 3. 不改/维持通过（31 条）

- `AV-425`：`remove` 与 `appendBuffer` 竞态靠 `removing` 标志，题面已声明调用方串行；尾部裁剪上限保护播放点，维持。
- `AV-427`：存疑描述滞后，当前卡已有 `running/stop()`、每帧 `clearRect`、到达阈值贴齐；`hashColor` 完整，维持。
- `AV-431`：32 位 `stableHash` 为示意可辩，diff 只对比前两端、多端仅出 hashes 属题面口径；递归深度限制与截断已落实，维持。
- `AV-433`：`pull` 空壳为采集示意，`rttP50` 排序取值符合作答口径，样本门槛/分位/stop 齐全，维持。
- `AV-434`：按 lang 分列各留 max 条、1s 替换窗口、4s 过期与题面一致，维持。
- `AV-437`：权重均分/顺序执行/clamp/未知 id 返回 null 均已落实，实现正确，维持。
- `AV-440`：规则表/非法拒绝/超时兜底/历史齐全，error payload 传字符串为示意，维持。
- `AV-444`：3000/1500/720 阈值为示意口径，缺失维度按满分、分级与 clamp 正确，维持。
- `XP-009`：jsx 块豁免，Fabric/Paper 差异陈述与 RN 官方口径一致，维持。
- `XP-011`：typescript 块，Codegen/TurboModules 协作流程陈述正确，维持。
- `XP-027`：Native 伪码示意，WKWebView 30-60MB 为经验值，不含可执行缺陷，维持。
- `XP-031`：`samplePoints/isBlankStyle/reportWhiteScreen/bridge` 为示意，轮询到阈值判白属口径，维持。
- `XP-036`：`zipInWorkerNode` 为示意，utilityProcess API 为正解，维持。
- `XP-037`：MessagePort 转移流程正确，单对端假设为示意，维持。
- `XP-040`：`isIdleWindow/recreateWindow` 为示意，主进程 js-flags 口径简化可辩，维持。
- `XP-042`：运行时模型示意变量，import ESM 豁免，维持。
- `XP-043`：编译时/运行时混合陈述与条件编译示例一致，支付参数示意，维持。
- `XP-044`：PostCSS 管线配置正确，安全区插件为自研示意，维持。
- `XP-045`：条件编译未命中 `impl` undefined 依赖平台必命中，Proxy 包 undefined 为示意，维持。
- `XP-050`：`NativeStoreBridge/usePermStore` 为示意，typescript 块豁免，维持。
- `XP-054`：补洞逻辑当前卡已实现（`api.pullRange` 拉缺口段并按 seq 推进 `#cursor`），存疑描述滞后；`uuid/api/db/emit` 为示意，维持。
- `XP-057`：服务端多通道路由示意，typescript 块贯通，维持。
- `XP-058`：`ITrackAdapter` 为接口示意，曝光会话去重注释声明，维持。
- `XP-060`：适配层接口与通用编排完整，各端实现为注释伪码，维持。
- `XP-063`：`api.vod/buildPlayUrl` 为示意，`setQuality` 后 `load` 的双 load 语义由内核决定，维持。
- `XP-064`：`classify/vodRoute` 为示意，Office 收口服务端转换为正确架构口径，维持。
- `XP-065`：UI 组件/工具为示意，`monthMatrix` 42 格与区间选择纯函数正确，维持。
- `XP-067`：`fnv1a32/pollFlags` 为示意，分桶键统一与本地兜底 `#defaults` 为口径约定，维持。
- `XP-076`：jsx 块，FlatList 参数与 FlashList estimatedItemSize/getItemType 陈述与官方一致，维持。
- `XP-083`：服务端策略与 RISK 阈值为注释伪码/示意，客户端签名校验与兜底结构完整，维持。
- `XP-094`：缓存工具为示意，stale-while-revalidate 逻辑与策略分级正确，维持。

## 4. 台账滞后（2 条）

- `XP-056`（跨端支付收银台）、`XP-059`（跨端权限系统）：题库目录与 `_archive-20261123` 均无对应卡片文件，台账行保留但无卡可读，待后续清理台账时核销。

## 5. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（12 张改动卡）：`ALL OK`。
- 精确提交本批 12 张卡 + 本报告，未带入工作区其他未提交改动。
