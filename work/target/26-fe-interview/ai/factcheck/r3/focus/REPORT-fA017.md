# fA017 精读报告（AI 结对开发工程化 · 规范/治理/编排）

- 范围：45 张（组内代码块 31 个；实跑初态 OK 28 / ERR 3）
- 修复：9 张；断言 `ai/scripts/fe26/tests/gfA017a.js` 修前打红、修后 21/21；实跑验证 `OK 9`

## 真实修复

### 顶层模板插值 / 顶层运行时调用（3 张）
1. **AIC-080**：事故复盘模板顶层 `${title}/${files}/${missingFacts}` 未定义 → 收进 `buildIncidentTemplate({ title, files, missingFacts })`。
2. **AIC-116**：ADR 检查模板顶层 `${draft}` 未定义 → 收进 `buildAdrCheck(draft)`。
3. **AIC-121**：commit-msg hook 顶层直接 `read('.git/COMMIT_EDITMSG')`、`git.branch()`、`process.exit`，无法加载也无法测试 → 收进 `checkCommitMsg(msg, branch = git.branch())`，返回 `{ ok, exitCode }`，原拒绝语义保留。

### 函数内逻辑/引用错误（6 张）
4. **AIC-076**（脱敏网关）`sanitize` 对每条规则无条件 `hits++`，干净文本也返回 `hits=3 / WARN_AND_LOG`；改为 `replace` 回调里实际命中才计数，干净文本 `PASS`。
5. **AIC-082**（项目记忆）`return { staleDays: diffDays(...), warning: staleDays > 30 ... }` 中引用了未声明的 `staleDays`，调用即 `ReferenceError`；先 `const staleDays = diffDays(...)` 再返回。
6. **AIC-084**（多 Agent 流水线）`fixer` 产出存进 `fixed` 后只用于重审，下一轮仍用原 `gen`、最终也返回 `gen`——修复结果被丢弃；改为 `code = fixed` 并作为下一轮输入与最终产出。
7. **AIC-099**（窗口预算）`cap = (k, t) => t * BUDGET[k] * windowTokens` 又传 `t = windowTokens`，预算被平方放大（1000 窗口算出 500000），超预算检查形同虚设；改为只乘一次窗口大小。
8. **AIC-105**（健康度）`flag: m.explainRate < 0.6` 读取的是成员对象上不存在的属性（恒 undefined），低解释率永不触发 TALK；改为读取本地算出的 `explainRate`。
9. **AIC-112**（内部框架评测）完成时调用未定义的 `sum()` 与 `totalApis()`，调用即 `ReferenceError`；改为本地累计 `total` 并用 `reduce` 求和，幻觉率 = 编造数 / 总 API 数。

## 存疑/不改

- AIC-083 `agentFixLoop` 每轮失败都 `resetTo(baseline)`，未体现"每步成功后提交绿色快照"，但作为最小示意仍自洽；AIC-091 `retentionRate` 在 accepted=0 时为 NaN、AIC-120 `weeklySample` 用 `team.shift()` 消耗入参，均属示意简化，记录不改。
- 其余为文本/规范/yaml 示意（AIC-072/077/093/100/102/104/107/108/110/115/117/119/122/123 等），代码卡示意自洽。

## 一致性自检

- 仅替换对应代码围栏，未改答案文字/front-matter。
- 实跑验证：9/9 OK。
