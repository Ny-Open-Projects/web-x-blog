# fA009 精读报告（Agent 平台收束 + 笔试题实现 + AI 前端交互专题 · 45 张）

- 时间：2026-12-22
- 组：`focus/groups/fA009.txt`（45 张，42 个代码块，3 张无代码）
- 实跑初态：ERR 8、OK(shim) 1、OK 33

## 修复（12 张）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-423 | `pause()` 只取消当前 rAF 没有暂停标记，暂停期间新事件 `schedule()` 照常排帧，后台标签页仍持续渲染；且 `resume()` 依赖 dirty 但暂停期间置帧会被重排 | 增加 `paused` 标记，`schedule()` 在 paused 时直接返回，`pause()` 置真、`resume()` 置假后按需排帧 |
| AGT-426 | `splitByHeading` 用 `text.split(/\n(?=#{1,3}\s)/)` 后按块长度累加算 `start`，split 吞掉分隔换行导致每段偏移逐块少 1（3 段时 0/8/15 而非 0/9/17），锚点回查错位 | 改用正则 `exec` 记录每个标题块在原文的真实起点 `m.index + 1`，按起点切片并作为 `start` |
| AGT-446 | 构造器未初始化 `tabId`，`msg.from === this.tabId` 两边都是 `undefined`，BroadcastChannel 跨页消息全被当成自己发的而丢弃 | 构造参数接受 `tabId`，缺省 `uid()` 生成：`this.tabId = tabId ?? uid()` |
| AGT-449 | 构造器解构 `maxConcurrent = 3` 却没赋值到实例，`this.running >= undefined` 恒为 false，全局并发上限与排队完全失效 | 补 `this.maxConcurrent = maxConcurrent` |
| AGT-455 | ① `errThreshold` 配置完全未使用，只按绝对错误数 5 熔断；② `half_open` 状态未进入半开探测分支（无限放行）、探测失败也不重新熔断；③ 探测失败分支 `probes--` 后不走错误统计 | 记录窗口内总调用 `calls` 按 `errors/calls >= errThreshold` 且错误数 ≥5 熔断；`open` 等窗口期不放行、`half_open` 按 `halfOpenQps` 限探；探测失败 `onError` 重新熔断并重新计时；每轮窗口裁剪 `calls` |
| AGT-461 | `retract` 被定义在 `write()` 内部：实例化后首次写入前不存在；每次写入都重绑，闭包捕获最后一次 `write` 的 `dim`，撤回时通知发错维度；且不返回结果 | 提升为类方法 `async retract(id)`：按事实自身 `target.dim` 通知下游复核、返回 `{retracted, review}`，不存在时安全返回 |
| AGT-497 | `on()` 返回 `() => this.off(type, fn)`，但类里没有 `off` 方法，退订必抛 `this.off is not a function` | 补 `off(type, fn)`：从 handlers 数组移除对应 handler |
| AGT-499 | ① `alive()` 读 `this.running.has` 但 `running` 从未初始化，`sweep()` 必 TypeError；② `register` 返回的释放函数不幂等，重复调用会重复 `release()` | 构造器加 `this.running = new Set()` 并补 `startTask`/`endTask` 维护；disposer 加 `released` 标记幂等 |
| AGT-500 | `good/bad` 只累加不重置：达标-失败-达标-达标 会误 promote，失败-达标-失败 会误回滚，与「连续窗口达标」矛盾 | 单窗口通过 `{good++, bad=0}`，失败 `{bad++, good=0}` |
| AGT-514 | ① `stickyBucket(...) ?? hash(...) % 100 < exp.ratio ? 'treat' : 'ctrl'` 优先级错误：粘性返回 `'ctrl'` 作为条件真值仍得 `'treat'`；② `exp.ratio`（0..1）直接与 0..99 取模值比较，永远不命中；③ `trackTurn(msg, group)` 里引用未定义的 `exp` | 先取 `pinned` 再判空返回；`exp.ratio * 100`；`trackTurn(msg, group, exp)` 透传实验对象 |
| AGT-528 | `if (risk.hits) return confirm(...)`：即便用户确认继续也只返回布尔值，`api.share` 永不执行 | 改为 `const ok = await confirm(...); if (!ok) return;`，确认后继续 `api.share` |
| AGT-531 | 普通文本字段 `<Input {...f} />` 未绑定 `value`/`onChange`，用户填写的值进不了 `vals`，提交时丢失 | 补 `value={vals[f.name]}` 与 `onChange={v => setVals(s => ({ ...s, [f.name]: v }))}` |

## 校验

- 断言 `ai/scripts/fe26/tests/gfA009a.js`（12 段 / 60 条）：修前 **通过 13、失败 40**；回写后 **60/60 通过**。
- 行为验证：暂停期不排帧+恢复合帧输出 `ab`；标题块偏移 0/9/17 且可切片回原文；双标签页不同 `tabId` 且跨页变更被应用；并发 1 时第二任务入队；阈值 2 不熔断、0.5 熔断后半开失败重新 open；`retract` 实例化即有并按 price 维度广播下游清单；`off` 退订不抛且不再触发；`running` 判定 + 重复释放仅一次；非连续 good/ bad 不 promote/rollback；粘性 `ctrl` 返回 ctrl、ratio 0.5/hash25 → treat；敏感确认后分享被调用；表单 Input 受控更新且提交拿到「上海」。
- 修后实跑：`OK 12`（`fA009-verify`，12 张卡 12 个代码块）。

## 其余 33 张未改

- ERR 8 张均为示意/外部桩：AGT-505（`copilot` 外部对象）、AGT-508/524（`idb` 示意 API）、AGT-509（`sessionWs`）、AGT-511（`defineAsyncComponent` 框架 API）、AGT-512（`useAriaLive` 自定义 hook）、AGT-527（`debounce` 工具函数）、AGT-529（`inputEl` DOM 引用）。
- 其余 25 张代码卡（AGT-397/437/501~504/506/507/510/513/515~523/525/526/530/532）示意自洽，未改。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| AGT-503 | `renderWithCitations` 将 `src.docName`/`src.id` 直接拼进 HTML 属性，未做转义（示意代码，实际应 escape） |
| AGT-504 | `hmac(payload)` 对对象直接签名，实际需序列化；`onHit` 返回值在 `redact` 中的使用是示意 |
| AGT-506 | 切换回支持工具的模型时未重新启用 `toolButton`（只单向 disable） |
| AGT-530 | `useOutline` 每次 `filter` 闭包引用 `blocks`，示意可用 |
| AGT-532 | `RetryButton` 里 `regen(msg, TEMPLATES[msg.kind])` 与入参 `tpl` 来源一致性未约束 |
| AGT-437 | 「点击无效重试限 1 次」通过下一轮循环重新决策实现，未在步内显式二次验证 |
