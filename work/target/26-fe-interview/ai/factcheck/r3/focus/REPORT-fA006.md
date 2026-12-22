# fA006 精读报告（长上下文/MCP/评测/幻觉/成本/安全 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA006.txt`（45 张，27 个代码块，18 张无代码 yaml/text）
- 实跑初态：ERR 5、OK 22

## 修复（2 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-225 | 捞针位置 `at = Math.floor(Math.random()*100)` 直接当插入偏移传给 `insertAt(haystack, n.text, at)`，对任何长文档都只埋在前 100 字符内，`byPos` 四桶看不到「中部衰减」 | 保留 `at` 为百分比，换算 `offset = Math.floor(haystack.length * at / 100)` 再 `insertAt(haystack, n.text, offset)`；`pos` 仍记录百分比 |
| AGT-247 | `McpGateway.call` 用 `this.servers[server]` 以字符串名字索引数组，恒得 `undefined`，任何工具调用都会 `TypeError`；失败时 `markUnhealthy(server)` 也拿不到正确对象 | 改为 `this.servers.find(s => s.name === serverName)`，找不到抛「未知 MCP Server」，失败时按名字 `markUnhealthy(serverName)` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA006a.js`（2 段 / 8 条）：修前 **通过 2、失败 6**；回写后 **10/10 通过**。
- 行为验证：定随机数 0.5、1000 字符文档 → 偏移 500（修前 50）、命中计数 1、位置桶记录 50；网关按名路由成功/失败标记 `slack`/未知 Server 明确报错。
- 修后实跑：`OK 2`（`fA006-verify`，2 张卡 2 个代码块）。

## 其余 43 张未改

- ERR 5 张均为示意性桩缺失：AGT-224（`SYSTEM_PROMPT` 占位常量）、AGT-235（`z` 未引入，zod 外部依赖）、AGT-242/248（`server` 为 MCP Server 示意对象）、AGT-249（`app` 为 Express 示意对象）。
- 其余 OK（含 18 张无代码 yaml/text 总结卡、AGT-230/231/236/240/241/243/245/250/251/257/259/260/261/270/279/280/289/290 等）。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-252 | `task.subgoals` 为空时 `done / 0` 得 NaN，依赖 `NaN >= 0.5` 为假落到后面分支；无子目标任务的计分口径未定义 |
| AGT-226/227 | 示意性函数（`tokens`/`truncate`/`cheapLLM`/`ragAnswer`）未定义；AGT-227 计算出的 `outline` 文档地图未被后续流程使用 |
| AGT-276 | `costBreakdown` 中价格表 `p` 未在函数内定义（外部上下文），归因示例自洽 |
| AGT-285 | `throw '出站未授权'` 抛字符串而非 Error，仅示意外 |
| AGT-242/248 | 正文中「文档也就是说资源」「文档也就是资源」措辞笔误，未改答案正文 |
