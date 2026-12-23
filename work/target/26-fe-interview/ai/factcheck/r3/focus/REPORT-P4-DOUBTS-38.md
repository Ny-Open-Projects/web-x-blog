# REPORT-P4-DOUBTS-38：P4 存疑逐条裁决 第三十七批（g115）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g115 共 **15 条**存疑（覆盖 15 个编号：13 张 RBL 卡 + RBL-403/404 两个已不存在编号；组文件 45 张卡，属 `13-Rust系构建工具` 目录）。其中最后一条「RBL-128/122/123/125/126 等 Bun/TS 卡不做 node --check」为复核方法说明，非卡片缺陷。
- 逐条读卡裁决：**确定缺陷修复：13 张卡**（RBL-097、RBL-098、RBL-100、RBL-105、RBL-123、RBL-125、RBL-150、RBL-151、RBL-174、RBL-184、RBL-408、RBL-416、RBL-424）；**台账滞后无对应卡：2 条**（RBL-403、RBL-404：组文件所列 `RBL-403-笔试手写远程缓存客户端.md`、`RBL-404-笔试手写构建产物-manifest-生成器.md` 在仓库中不存在，全库无此编号卡片，应属已重编号/删除）；**不改/维持通过：0 张**。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg115.mjs`，读卡片 md 抽围栏代码，TS 块经 esbuild 转译为 es2022 后以 AsyncFunction 注入 stub 执行），覆盖 13 张改动卡，`ALL OK`。

## 2. 修复清单（13 张）

| 卡片 | 修复点 |
|---|---|
| RBL-097 | `compile(batch)` 抛错时 `await` 异常逃出 `setTimeout` 回调且 `waiters` 全部不 settle（请求方永久挂起），`waiters` 还是跨批全局共享 → 改为「当前批等待者数组 `batchWaiters`」+ flush 时原子取出；`try/catch` 分别 resolve / reject 所有等待者，失败后下一批可正常聚合 |
| RBL-098 | `'use client'` 正则 `/^['"]use client['"];/m` 要求行尾分号，无分号指令行漏判 → `/^\s*['"]use client['"];?\s*$/m`（允许缩进、可省分号、双/单引号） |
| RBL-100 | 只能传单个目录字符串；ignore 用 `f.includes(g去星号)` 子串匹配（`node_modules` 会误伤 `my-node_modules-file.js`）；首次 tick 把已有文件全报 added → 支持 `paths` 数组；ignore 改为 glob→正则（`**` 跨目录、`*` 单段、`?` 单字符、无斜杠模式按路径段匹配，路径末尾补 `/` 以匹配目录自身），扫描阶段剪枝；启动前先 `scan` 建立基线快照后再 `setInterval` |
| RBL-105 | `invalidate()` 在 `get()` 在途时调用，旧 `promise` 仍被复用、旧结果落地会重新写 `done=true` 污染缓存；`map` 派生 cell 不随上游失效（注释示例 `a.invalidate(); b.get()` 不重算）；失败后 `promise` 永留 rejected；`p.finally` 产生未处理的派生 rejection → 引入代际令牌 `gen`：失效时 `gen++` 并清 `promise`，旧求值仅 `myGen === gen` 才写缓存；`invalidate` 级联 `dependents`（map 派生 cell）；用 `p.then(clear, clear)` 复用失败/作废清理且不产生未处理 rejection |
| RBL-123 | 答文要求冷/热缓存两模式，代码只有一种 → 拆 `bench(pm, mode)`：冷模式每轮先清对应包管理器缓存（`npm cache clean --force` / 删 `~/.bun/install/cache`），热模式复用缓存；每轮清 `node_modules` + 固定 registry；对 `cold`/`hot` 两模式分别测 npm/bun P50，输出模式对比行与汇总表 |
| RBL-125 | `All files` 汇总行用单条正则硬匹配，输出带 ANSI 或格式变动即失配（exit 2）；答文 `src/` 白名单未实现 → 剥 ANSI 后逐行按 `|` 切列解析（数值列须为数字），`All files` 作汇总、`src/` 前缀行作白名单兜底（无汇总行时按白名单行均值聚合）；无任何可解析行 exit 2，阈值未达 exit 1，表格数值格式化 |
| RBL-150 | `walk` 未定义（调用即 ReferenceError）；disable-next-line 只做上一行 `includes`（上一行是字符串/其它规则注释也会误豁免）→ 补通用 AST 遍历 `walk`（深度优先访问带 `type` 节点，跳过 `span`/`type` 键）；豁免判定要求上一行 trim 后以 `//` 开头且含规则名 |
| RBL-151 | `walk` 未定义；`gz(0, f)` 带无用首参；缺参数无提示；`ExportDefaultDeclaration` 未纳入导出集合校验 → 补 `walk`；导出集合补充 `default` 与 `export *`（`*:源`）；`gz(f)` 单参；参数缺失 exit 2；保留 gzip 真实计算与首个差异即报 |
| RBL-174 | 答文 `--print-diff` 只在注释中描述未实现；模块顶层无条件 `console.log(cacheKey(...))` → 新增导出 `firstDiff(rootA, rootB)`：排序对比两目录，依次判 only-a / 内容不同（Buffer.compare）/ only-b，返回首个差异；CLI 按 `process.argv` 分发 `--print-diff <dirA> <dirB>`（缺参 usage + exitCode 2）与默认打印 key |
| RBL-184 | 重试才过的文件同时进 `flaky` 与 `passed`；升级为失败的条目仍留在 `flaky`/`passed`，三清单语义重叠；`history[f] = (history[f]?.count ?? 0) + 1` 把数值写回对象字段（下一轮读 `?.count` 恒 0）→ 重试通过只记 `flaky`；历史改为 `{ count }` 对象；达阈值者移出 `flaky` 并计入 `failed`（三清单互斥）；过关清零判定改为 `!flakyFinal.includes && !failed.includes` |
| RBL-408 | 无子策略且值为对象时把整个顶层 `strategies` 透传下去，任意深层 `plugins` 键也会套用 `mergeById`；`output: 'replace'` 对嵌套数组的 replace 语义丢失 → 对象合并改为显式子策略解析：对象值只下钻自己的子策略（对象或字符串，如 `module` 对象、`output: 'replace'`），无子策略则传 `{}`（数组回退 `concat`），字符串 scope 则继续沿用；数组值按 `sub` 字符串或 `concat`；标量 `replace`；顶层规则不再泄漏到深层 |
| RBL-416 | 缺失模块错误 `refChain.at(-2)` 对入口直引（refChain 长度 1）恒为 `undefined` 显示 `<entry>`，且未给出完整解析链；入口解析失败用 `entries[entryIds.indexOf(id)]` 反查（多个 null 时错报第一个）；`unresolved` 错误无链路 → 统一 `chain: [...refChain, id].join(' -> ')` 完整链路；入口解析改为 `entries.map` 内直接用原始入口名报错，成功才 `visit(id, [])` |
| RBL-424 | 答文 `compare(a, b)` 未实现；`calibrate([])` 除零得 NaN；熵→压缩率经验系数 8.2 无来源声明 → 新增 `compare(a, b)`（raw/gzip/brotli 的体积与 delta、gzip 比值，基于真实压缩）；`calibrate` 空样本返回 `{ calibrationFactor: 1, samples: 0 }`；估算注释声明经验系数来源与「仅心算量级、准值用 calibrate 校准」口径 |

## 3. 台账滞后（2 条）与说明

- `RBL-403`、`RBL-404`：台账行对应的卡片文件在 `13-Rust系构建工具` 目录中已不存在（组文件 `g115.txt` 所列路径同样失效，全库 glob `RBL-40[34]*` 无结果），无代码可裁决，按台账滞后记录；不修改任何文件。
- 台账末行「RBL-128/122/123/125/126 等 Bun/TS 卡 TypeScript 代码块不做 node --check」为复核方法说明：本批 RBL-123 / RBL-125 / RBL-150 三个 TS 块均经 esbuild `loader: ts` 转译验证并在冒烟脚本中以 AsyncFunction 实际执行。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（RBL-097 微批合一/去重/共享结果/编译失败全量 reject/失败后恢复；RBL-098 无分号指令/双引号/client/server/edge 差异与 hydration 注入；RBL-100 基线无风暴/新增改删/忽略目录剪枝/子串不误伤/目录数组/stop 静默；RBL-105 惰性/单飞/链式缓存/级联失效/在途作废不污染缓存/失败重试；RBL-123 冷热两模式命令序列与表格输出；RBL-125 ANSI 解析/阈值失败/白名单兜底/无法解析 exit 2；RBL-150 豁免仅整行注释/非 services 不解析/行号换算/http.get 不误报；RBL-151 通过/丢 default/丢字符串/缺参 exit 2；RBL-174 key 格式/跨目录确定性/--print-diff 内容差异与增删文件/同内容 null；RBL-184 三清单互斥/升级迁移/计数持久化/过关清零；RBL-408 concat/replace/mergeById/深层不泄漏/函数链/不可变/循环引用；RBL-416 三态环检测/动态标记/完整错误链/入口报错名；RBL-424 真实双算法/估算/空样本校准/compare 差额）：`ALL OK`。
- 精确提交本批 13 张卡 + 本报告，未带入工作区其他未提交改动。
