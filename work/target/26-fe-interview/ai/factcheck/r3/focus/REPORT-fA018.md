# fA018 精读报告（AI 结对开发工程化 · 规则/审计/评审/治理自动化）

- 范围：45 张（组代码块 39 个；实跑初态 OK 37 / ERR 1 / SYNTAX 1（AIC-137、AIC-174））
- 修复：9 张；断言 `ai/scripts/fe26/tests/gfA018a.js` 修前打红（3 通过/23 失败）、修后 28/28；实跑验证 `OK 9`

## 真实修复

### 顶层模板插值未定义（1 张）
1. **AIC-137**：红队评审模板顶层 `${openapiYaml}/${examples}` 未定义 → 收进 `buildRedTeamPrompt({ openapiYaml, examples })`。

### 函数内逻辑/正则/计数错误（8 张）
2. **AIC-147**（diff 评审）：`parseDiff` 先 `newStart += 1` 再用 `hunk.newStart + i` 计算行号，叠加后行号整体偏大（真实新增行 2/3/4 被算成 3/5/6 等）；改为维护 `newLine`，新增行记 `{ content, line: newLine }` 后自增、上下文行只自增，`reviewDiff` 用 `line` 字段。顺带修正示例密钥与后续汉字黏连导致 `\b` 失配的问题（改为带引号的 `api_key = 'sk-...'`）。
3. **AIC-151**（规则合并）：
   - `globToRe` 先 `** → .*` 再 `* → [^/]+`，后一步把 `.*` 中的星号又替换成 `[^/]+`，导致 `packages/goods/**` 变成只匹配单段，`goods` 规则永不命中；改为先把 `**` 换成占位符，处理完 `*` 后再还原为 `.*`。
   - 合并顺序改为按 `priority` 降序写入（`byPriority`），重复的「禁止」条目用 `seenForbid` 只保留高优先级版本，返回的 `rules` 仍按升序；`merged` 改为行数组 `join('\n')`。
4. **AIC-152**（提示注入检测）：劫持正则只认「忽略+以上+指令」，漏掉「忽略以上所有指令」「忽略之前所有规则」等组合 → 放宽为 `/(忽略|无视)(以上|之前|前面|所有|全部)?(的)?(所有|全部)?指令…/i`，并保留英文 `ignore (all) previous/above`。
5. **AIC-153**（敏感信息扫描）：注释写支持短 JWT，但正则后两段要求 `{10,}`，`eyJ...` 演示 token（后段各 3 字符）漏检 → 后两段放宽到 `{3,}`，命中 `jwt,intranet` 判 `P0_BLOCK`。
6. **AIC-158**（changelog 生成）：分组表缺 `Others` 段，自检 `missing` 非空与注释 `ok: true` 矛盾 → 补 `## Others` 分组与按需渲染，未匹配 commit 也纳入，`integrity.ok` 为真。
7. **AIC-161**（重试降级封装）：`callWithRetry` 未统计真实尝试次数，失败时固定返回 `maxRetries + 1`（fatal 提前跳出也记 4 次）→ 增加 `attempts++` 计数并返回实际尝试次数；测试段顶层 `await` 包进 async IIFE。
8. **AIC-174**（LLM 限流器）：类内使用了未声明的 `#sleep`，且类外直接访问私有字段 `#sleep/#now` 触发 SyntaxError → 补 `#sleep` 声明并改为构造注入 `now`/`sleep`（默认 `Date.now` 与真实 sleep），测试用注入时钟验证前 5 次放行、随后 `rate-limit retryAfter 1` 与 `daily-quota`。
9. **AIC-183**（重构存活率）：`c.files.some(cf => cf.path === f.path)` 修正按路径匹配后续改动（原用对象做 `includes` 永不为真），`changedRatio` 用改动前/后行数计算，`isRevert(later)` 正确判定回滚；修复后 `overall 0.5`、`byKind {refactor:0, doc:1}`、`killed` 记录 `a1 revert by h1`。

## 存疑/不改

- 其余 30 张代码块多为规则文件、审计 checklist、评审 prompt 示例与 JSON/YAML 配置，初态实跑 OK，人工抽查示意自洽；AIC-183 中「文件数/行数」阈值口径属示意简化，仅保证与注释示例一致。
- AIC-137 原卡无运行测试段，收进函数后保留原模板文本与输出意图，调用方按需传入 `openapiYaml`/`examples`。

## 一致性自检

- 仅替换对应代码围栏，未改答案文字/front-matter。
- 实跑验证：9/9 OK。
