# fA007 精读报告（前端 Agent 集成/业务 Agent 场景/平台化 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA007.txt`（45 张，15 个代码块，30 张无代码 text/yaml 总结卡）
- 实跑初态：ERR 3、OK 12

## 修复（3 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-294 | `reconnect` 里 `else if (pending) poll(convId)` 的 `pending` 未声明（非活跃任务必 ReferenceError）；且把 `fetch()` 返回的 `Response` 直接当对象解构 `{ events, active }`，拿不到响应体 | 改为 `await fetch(...).then(r => r.json())` 并解构 `{ events, active, pending }` |
| AGT-306 | `const audit = await Promise.all([...])` 得到数组，却用 `audit.ok` 判断 → 恒 undefined，审核全通过也会走 `rewrite`；`audit.notes` 同样不存在 | 改为 `audit.every(r => r.ok)` 聚合判定，失败时 `audit.flatMap(r => r.notes ?? [])` 汇总各审核项备注再重写 |
| AGT-297 | 卡片尾部残留误入的 heredoc 垃圾行 `EOF` 与 `mv AGT-297-...md.tmp 2>/dev/null; ls | grep -cE 'AGT-29[1-7]'`（在代码围栏外），属上一轮写入事故的文件污染 | 删除这两行，卡片以代码围栏收尾，正文与代码块内容不变 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA007a.js`（2 段 / 9 条）：修前 **通过 1、失败 8**；回写后 **9/9 通过**。
- 行为验证：`reconnect` 非活跃任务走 `replay → poll`、活跃任务走 `replay → attachSSE(lastSeq)`；`writeCopy` 三项审核全 ok 返回草稿，任一失败才重写并带 notes。
- 修后实跑：`OK 3`（`fA007-verify`，AGT-294/306/297 三卡三块）。
- AGT-297 卡面已 `grep` 确认无 `EOF`/`mv AGT-297` 残留。

## 其余 42 张未改

- ERR 3 张均为示意性外部上下文：AGT-295（`useSessionHub` React 自定义 hook 示意）、AGT-296（`TableV/ChartV` 组件占位符）、AGT-322（`featureFlags` 外部开关服务 + 顶层 await 示意）。
- 其余 OK（含大量 text 总结卡：AGT-298/300/301/302/303/307/308/309/310/311/314/316/318/319/320/323/324/325/327/328/331/332/334/336/339/340/341/342/343/344/345 等）。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-315 | `meetingNotes` 假定 `llm()` 返回数组可直接 `.map(anchorTimestamps)`，示意图中对返回形态无约定 |
| AGT-338 | `plan.refine(result)` 假定 LLM 返回的计划对象带 `refine` 方法，属示意 |
| AGT-306 | 三个审核函数（`styleJudge/bannedScan/factAudit`）返回结构以 `{ ok, notes }` 约定，正文未显式给出该契约 |
| AGT-321 | `compile`/`promptRepo`/`kb.render` 为外部示意 |
