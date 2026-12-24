# REPORT-P4-DOUBTS-108：P4 存疑逐条裁决 第一百零八批（g185）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g185 仅 **2 条**存疑（ALG-171「简化版 DOMPurify，Node 无 DOMParser 无法实测，逻辑核对正确，不改」；「本组题面」破折号与跨卡引用归收尾链接终验）；组文件 `groups/g185.txt` 共 **45 张**卡，位于 `06-算法与手写/`。
- 台账条目均为「未改」且理由成立，但按 P4 口径**不能只凭台账交差**：本批把组内 **45 张卡全部实读代码 + 批量实抽执行**（`/tmp/probe185.mjs` 批量探测：43 张直接可执行，0 语法/类型/运行时错误，2 张缺浏览器宿主桩 —— ALG-150 缺 `Worker`、ALG-179 缺 `document`），再逐张人工核对语义，独立裁决出 **3 张真缺陷**。
- 修复后冒烟覆盖 3 张改动卡（`/tmp/tg185.mjs`），`ALL OK`。
- 本批**未跑全库复扫**（由主会话统一串行执行），仅做本批局部语法校验与实抽冒烟。

## 2. 修复清单（3 张）

| 卡片 | 修复点 |
|---|---|
| ALG-150 | **并发调用互相覆盖 `onmessage`，前一个 Promise 永久挂起**：`bigSum` 每次调用都执行 `worker.onmessage = e => resolve(e.data)` —— 模块级单例 `worker` 的监听被后一次调用覆盖，回包只有一个监听者，**先发起的那次调用拿到的 Promise 永远不会 resolve**（答文声称「结果 postMessage 回主线程」可并发使用，实际不可并发）。→ worker 侧收包/回包改为带请求 id（`{ id, arr }` → `{ id, sum }`），主线程用 `pending` Map 按 id 分发到对应 `resolve`，`worker.onmessage` 全局只挂一次；答文补「回包带请求 id、主线程按 id 分发，不能每次调用覆盖同一个 `worker.onmessage`，否则并发调用会让前一个 Promise 永久挂起」 |
| ALG-159 | **后台静默 revalidate 失败产生未处理的 Promise 拒绝**：过期分支的 `fetcher().then(...).finally(...)` **没有 `catch`** —— 请求失败时 `p` 变成 rejected promise 且无人接管 → 触发 unhandledRejection；同时 `p` 被写回 `cache.promise` 供并发复用，并发调用方 `return hit.promise` 会拿到 **`undefined`**（因为 `.then` 回调没有 `return d`），与答文「有缓存但过期先同步返回旧数据、后台静默更新」相悖。→ 后台链路补 `.catch(() => hit.data)` 兜底（失败保留旧数据、不产生未处理拒绝），`.then` 补 `return d` 让复用方拿到真实数据；`finally` 改为按 `cur.promise === p` 判断后清理（避免误删新一轮请求的 promise），通知订阅者时取最新值；答文补「后台请求必须 catch 兜底，否则会抛出未处理的 Promise 拒绝，且并发复用该 Promise 的调用方会拿到 `undefined`」 |
| ALG-175 | **长度小于字符类别数时实际密码超长**：`pools.map(p => p[rand(p.length)])` 先无条件塞入每类一个字符，`while (pwd.length < length)` 才补齐 —— 当 `length` < `pools.length`（如 length=2、类别 4）时循环不执行，最终返回 **4 位以上**的密码，与「生成长度为 length 的密码」的直接语义冲突。→ 开头补 `if (length < pools.length) throw new RangeError(...)`；答文补「若要求长度小于字符类别数，应直接抛错，否则实际长度会超出要求」 |

## 3. 不改清单（42 张）

| 范围 | 裁决 |
|---|---|
| ALG-171（台账条目） | 简化版 DOMPurify 用 DOMParser，白名单标签/属性过滤、伪协议（`javascript:`/`data:`）拦截、`rel=noopener` 注入逻辑与注释示例（`<p onclick=...><script>...` → `<p>hi</p>`）核对正确；Node 无 DOMParser 无法实测属宿主限制，卡片本身无缺陷，维持不改 |
| 本组题面（台账条目） | 题面破折号、跨卡引用均为原文，归收尾链接终验，不改 |
| ALG-150/159/175 之外的 42 张 | 逐张实读代码与答文核对，**未发现口径冲突或运行时缺陷**，维持。其中：ALG-151（NDJSON 流式解析）、ALG-152（到期回调 O(1) 桶）、ALG-153（Top-10 堆）、ALG-154（UV 超基数去重）、ALG-155（布隆过滤器缓存）、ALG-156（游标分页）、ALG-157（重试风暴退避）、ALG-158（请求合并）、ALG-160（localStorage 版本迁移）、ALG-161（跨标签页同步）、ALG-162（版本号乐观锁）、ALG-163（幂等去重）、ALG-164（输出顺序）、ALG-165（无比较排序）、ALG-166（请求竞态取最新）、ALG-167（后台轮询暂停）、ALG-168（await 队列）、ALG-169（分片写缓存）、ALG-170（并发读 localStorage）、ALG-172（用户水印）、ALG-173（签名防刷）、ALG-174（mock 标记混淆）、ALG-176（回调签名校验）、ALG-177（FP/FCP 采集）、ALG-178（FPS 采样）、ALG-179（Perf 长任务切片）、ALG-180（曝光可见性）、ALG-181（JS 错误采样）、ALG-182（公式引擎）、ALG-183（协议渲染）、ALG-184（OT 变换）、ALG-185（瀑布流布局）、ALG-186（轨迹去噪）、ALG-187（AABB 碰撞）、ALG-188（快照 diff）、ALG-189（CSV 分批导出）、ALG-190（二维码轮询）、ALG-191（心跳重连）、ALG-192（骨架屏生成）、ALG-193（埋点批量上报）、ALG-194（限流固定窗口）逻辑与答文一致；ALG-194 的「窗口边界突刺——交界瞬间最多放过 2 × max 条」属固定窗口算法固有特性且已写入答文，不改 |
| ALG-150 / ALG-179 的 `Worker`/`document` | 批量探测报宿主未定义属浏览器环境依赖，卡片本身无缺陷；ALG-150 已因并发缺陷修复并补 Worker/Blob/URL 桩 |

## 4. 验证

- **局部语法校验**（仅本批 touched 文件）：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g185.txt` → `touched 3 blocks 3 fails 0`。
- **实抽代码冒烟**（`/tmp/tg185.mjs`）：ALG-150（**两次并发 `bigSum` 回包顺序颠倒仍各自结算**、结果分别为 36/30、pending 表清空后单次调用仍正确）；ALG-159（TTL 内命中缓存不重复请求且不触发订阅者、过期时先回旧值后由后台刷新通知订阅者、**后台失败时复用 Promise 拿到旧值而非 `undefined`**、进程级 `unhandledRejection` 监听全程无触发）；ALG-175（长度为 16、四类字符齐全且无字母表外字符、`symbols:false` 不出符号、**length < 类别数抛 RangeError**、length 恰等于类别数时正常生成）→ `ALL OK (3 cards)`。
- 冒烟中出现的 1 处失败为**测试断言写错**（误以为 `generatePassword(3, {symbols:false})` 也该抛错，实际 3 类 3 位合法），已改为 `generatePassword(2, {symbols:false})` 并重跑通过；卡片代码未因此改动。
