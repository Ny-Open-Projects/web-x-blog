# REPORT-P4-DOUBTS-46：P4 存疑逐条裁决 第四十五批（g123）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g123 共 **9 条**存疑（TST-508、TST-529、TST-535、TST-545、TST-559、TST-565、TST-602、TST-604、TST-605），全部位于 `16-自动化测试/`；组文件共 45 张卡。
- 逐条读卡裁决：**确定缺陷/口径不一致修复：8 张卡**（TST-508、TST-529、TST-535、TST-545、TST-559、TST-602、TST-604、TST-605）；**不改/维持通过：1 张**（TST-565：均值 gap 为示意，变异分数+稳定性交叉验证与答文自洽）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg123.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| TST-508 | `adapters.web` 把 `open` 归一到 `locator(target).waitFor()`（导航语义变成等待元素，且 `open` 会落进 `a.act === 'tap' ? 'click' : 'waitFor'` 的 else 分支）；`compile` 的 assert 分支写死 `kind: 'visible'` 丢弃用例原断言类型 → 两端改为按动作分派的对象形 adapter：`open` 映射 `page.goto` / `mini.navigateTo` / `app.openPage`，`tap` 映射各自点击；`assert` 提供 `visible/clickable/text` 三类语义映射并保留原 `s.kind`（未知动作/断言/端显式报错）；断言输出补 `toBeTruthy()` |
| TST-529 | 参数 `workerMs` 语义含混：代码 `c.ms / workerMs` 实际是「单片墙钟耗时 = 历史时长 / 并行 worker 数」的均摊估算，却命名成 workerMs（易误解为每 worker 的毫秒容量） → 参数改名 `workers = 4`（并行度，`Math.max(1, workers)` 保护）；注释与答文明确「单片墙钟耗时按历史时长均摊：c.ms / workers」；排序比较用 `Number(critical)` 显式转数值 |
| TST-535 | `scheduleRegion` 在全部地域 down 时 `alive.length === 0`，`hash % 0` 得 `NaN` 写入 `groups[undefined]`；`hashStr` 为 h*31 累加散列（有符号、负值需 `Math.abs`，分布均匀性差） → 无可用地域直接抛错「无可用地域，无法调度」；`hashStr` 改 FNV-1a 32 位（`Math.imul` + `>>> 0` 无符号），去掉 `Math.abs`；注释说明非一致性哈希、扩缩容会整体漂移 |
| TST-545 | `passed: safe && !html.includes('<img')` 把「去掉 onerror 后的安全 `<img src="x">`」也判为不安全：正确 sanitizer 输出安全 img 反而断言失败（假阴性） → `passed` 只取 `safe`（`<script`/`onerror=`/`javascript:` 检测），注释明确允许安全标签、只禁可执行脚本/事件属性 |
| TST-559 | 敏感模式 `[a-z0-9_-]{32,}` 对演示 token `sk-abcdefghijklmnopqrstuv`（25 字符）不命中，演示里 token 实际漏检、仅靠手机号规则让 `leaked: true`；无常见密钥前缀模式 → 拆为四条模式并注释：身份证 / 手机号 / 常见 API Key/Token 前缀（`sk-/pk-/ghp_/gho_/xox[bap]-` 后 ≥16 位）/ ≥32 位通用长随机串；答文补扫描模式覆盖口径与「阈值按业务校准」。修复后演示输出 `hits: ['storage.token', 'storage.phone']` |
| TST-602 | `a.title.match(q)` 把关键词当正则（含 `( [ +` 等元字符会抛错或误配）且区分大小写（title 未转小写，tags 大小写敏感）；空关键词时 `match('')` 参与算分（要求 `!kw` 兜底）；答文写「标签命中权重最高」与代码（标题 ×3、标签 ×2、正文 ×1）及评分点「标题 > 标签 > 正文」矛盾 → 新增 `count(text)` 按字面量、忽略大小写统计非重叠命中次数，空关键词返回 0；标签逐项计数求和；答文改为「标题 ×3 > 标签 ×2 > 正文 ×1，标题命中权重最高，按字面量计数」 |
| TST-604 | 答文/评分点要求「输出必须可审计：保留每个候选的分项分」，但 `evaluate` 只返回冠军名排序列表 `base`，无任何分项分 → `rank` 返回 `{ name, total, breakdown }`（各维度归一×权重分项，保留 3 位）；返回 `{ ranking, champion, sensitive }`，`ranking` 按 total 降序且含 breakdown；答文补「各维度除以候选集内最大值归一到 0..1，仅候选集内相对可比」及「权重整体缩放不改变相对排序故无需重归一」；敏感性仍按单维 ±20% 后冠军是否翻转动判断 |
| TST-605 | `dispatch` 的 `Promise.race` 定时器既无 `clearTimeout` 也无 `unref`：成功/超时后定时器都悬挂（3s timer 泄漏，Node 下还阻止进程退出） → `dispatch` 改为 `async` + `try/finally clearTimeout(timer)`，`timer.unref?.()`；注释明确「超时仅放弃等待（race 不等同取消，插件仍在跑——隔离靠追问中的独立进程/沙箱兜底）」 |

## 3. 不改 / 维持通过（1 张）

- **TST-565（不改）**：`aiQuality` 加权和（mutationScore 0.5 + assertionStrength 0.3 + stability 0.2）与 `trustworthy` 双阈值（mutationScore ≥ 0.6 且 flakyRate ≤ 0.02）逻辑正确，`vsBaseline` 仅做均值 gap 属示意口径；评分点未要求分位/方差对比，追问钩子已强调「变异分数与断言强度交叉验证」，与答文自洽，不改。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-508 三端 open/tap/assert 映射与 text/clickable 保留、未知端/未知动作/未知断言报错；TST-529 workers=2 预算 100 保留 d/b 丢弃 a/c、workers=4 保留 d/a/b、负预算全丢；TST-535 指定地域就近、down 地域不接收、未指定按散列分配且全存活地域覆盖、全 down 抛错、hashStr 非负整数且稳定；TST-545 安全 sanitizer（保留无 onerror 的 img）全通过、透传危险 payload 的 sanitizer 全失败；TST-559 演示 token+手机号双命中 `['storage.token','storage.phone']`、干净数据不命中、日志中 `ghp_` 命中 logs、身份证命中；TST-602 `c++` 含正则元字符不抛错且按 标题×3/正文×1 计分、`playwright` 标题×3+标签×2=5、空关键词返回全部且 score 0、status/tag 过滤、superseded 标记、替代链与环终止；TST-604 平分场景冠军 A、breakdown 为 `{speed:0.5,price:0.45}`/`{speed:0.45,price:0.5}`、speed/price 均敏感、碾压场景全不敏感；TST-605 能力校验、多插件并发返回、成功/超时均 clearTimeout）：`ALL OK`。
- 精确提交本批 8 张卡 + 本报告，未带入工作区其他未提交改动。
