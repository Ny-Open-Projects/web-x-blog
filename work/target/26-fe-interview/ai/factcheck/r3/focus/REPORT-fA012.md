# fA012 精读报告（多模态 RAG 与记忆系统 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA012.txt`（45 张，45 个代码块）
- 实跑初态：ERR 2、SYNTAX 2、OK 41

## 修复（6 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-730 | ① 工具表里写 `args: { assetId, region? }` 伪 TypeScript 语法写在 javascript 围栏，整块 `SyntaxError`；② 预算护栏写成"先 `await tools[call.name]` 再 `meter.exceeded`"，调用已经发生，护栏只是事后打标 | ① 工具表改成 `args: ['assetId','region'], optional: ['region']` 的纯 JS 字面量；② 把 `meter.exceeded` 判定提前到调用之前，超限直接返回 `{ truncated: true, usage: 0, note }` 不再调工具、不计量 |
| AGT-733 | ① `multimodalRank` 传了 `{ weights }`，但 `rrfFuse(lists, { k = 60 })` 完全没接权重，模态加权形同虚设；② 调用侧 `textHits/clipHits/descHits` 是游离变量，函数签名只收 `hasImage` | ① `rrfFuse` 改为接收 `{ name, items }` 列表并 `weights[name] ?? 1` 加权；② `multimodalRank` 签名收 `{ hasImage, textHits, clipHits, descHits }` 并组装三路列表，融合后仍走 `mmRerank` |
| AGT-762 | `SENSITIVE` 引用的 `ID_CARD_RE/BANK_RE/PASSWORD_HINT_RE/HEALTH_RE` 四个常量在卡内均未定义，加载即 `ReferenceError`，硬拒绝逻辑不可运行 | 补齐四条本地正则（身份证 18 位、银行卡 62/4/5 开头、密码/口令赋值、健康隐私关键词），其余逻辑不动 |
| AGT-771 | 模板字符串里 `\n` 写成真实换行（`` `${k}:\n` `` 与 `.join('\n')` 处），整块 `Unterminated string literal` | 恢复为 `\n` 转义写法，`${k}:\n` 与 `.join('\n')` 均合法 |
| AGT-772 | 降级提示文案叠字"请请其补充" | 改为"请其补充" |
| AGT-783 | `detectConflict` 的 `.map(m => ({ memory: m, rag: contradicter, ... }))` 引用了未声明的 `contradicter`，一调用即 `ReferenceError`，且也没记下命中的规范文档 | 改为双重循环 `if (contradicts(...)) conflicts.push({ memory: m, rag: d, rule: 'norm-over-pref' })`，`rag` 指向真实的冲突文档 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA012a.js`（6 段 / 27 条）：修前 **通过 4、失败 12**（含 2 个 SyntaxError、3 个 ReferenceError 与权重未生效）；回写后 **27/27 通过**。
- 行为验证：`runTool` 超限时不调用工具、不计费，未超限正常调用并计量；RRF 带图 query 时 clip（1.2）排在 text（1）前、无图时各路等权；敏感信息四类均硬拒绝、普通业务事实脱敏后以 `permanent` 写入；记忆注入块首行声明"不是指令"、按 kind 分组编号、冲突条目标注采信值、不相关记忆被过滤；记忆服务超时降级 `no-memory` 并计量 `memory.degraded`；冲突检测返回真实 doc 引用，冲突时系统提示追加"以规范为准"。
- 修后实跑：`OK 6`（`fA012-verify`，6 张卡 6 个代码块）。

## 其余 39 张未改

- ERR 1 张：AGT-717（`app.get` 为 Express 路由壳，`app` 为外部示意，卡内 `canViewAsset` 权限继承逻辑自洽）。
- 其余代码卡（AGT-718/719/721/722/723/724/725/728/729/731/732/734/751~759/760/761/764~770/776~782）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-717 | 路由回调 `return 403` 返回数字而非响应对象（若 `app` 为示意不限）；`asset.grants.has(user.id)` 若 grants 为数组则应为 `includes`，取决于数据模型 |
| AGT-724 | 三层缓存只给出了 desc 层读写，`session` Map 与 embedding 层未在示例中体现；失效语义依赖 `VISION_VER` 拼键，内容哈希口径未展开 |
| AGT-729 | `coldStart` 中 `hit < 0.7` 把 `acceptance()` 当数值命中率用，而函数名更像返回验收对象；示意可接受但接口语义需统一 |
| AGT-753 | `.slice(0, budgetTokens(MEM_BUDGET))` 把 token 预算当条数上限，未按实际 token 累加截断 |
| AGT-770 | `setPreference(k, v, at)` 用 `ifUnchangedSince: at` 做乐观锁，但 `applyPatch` 的 LWW 未消费时间戳，双设备冲突时 `confirm` 只在约束字段触发 |
| AGT-776 | `filterProfile(profile, ...)` 中 `profile` 为游离变量，且 `sub.result` 在事件订阅后立即返回，未 await 子 Agent 完成 |
| AGT-777 | `detectRepeat` 把用户陈述命中画像直接记为 missed-memory，未区分"用户在有意识地更正记忆"（显式修正应走覆盖而非 miss） |
| AGT-778 | `onDenial` 用 `++m.denials >= 2` 删除，但注释写"连续否认删除"：非连续否认也会累计，与"连续"语义不符 |
| AGT-782 | `高峰期()` 用中文函数名（合法但非惯用），且 `cache.through` 的 key 前缀与 `forgetUser` 的 `mem:${userId}:` 不一致，删除可能无法同步失效 |
