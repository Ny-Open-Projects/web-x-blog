# REPORT-P4-DOUBTS-39：P4 存疑逐条裁决 第三十八批（g116）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g116 共 **17 条**存疑（RBL-429、433、445、448、452、456、457、463、467、475、477、481、484、488、489、490、492；组文件 45 张卡，属 `13-Rust系构建工具` 目录；其中 RBL-452/456 在台账与仓库中均存在，但不在 g116 组文件清单内，按台账归入本批一并裁决）。
- 逐条读卡裁决：**确定缺陷修复：17 张卡**（全部）；**不改/维持通过：0 张**。存疑标注「示意」的条目逐条核对后，多数仍属可落地的实现缺口（默认实现恒假、边界未判、语义未实现），已按答文口径补实；真正属于设计伪码的部分（RBL-490 总装）仅修正引用卡号与验收清单，不臆造实现。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg116.mjs`，读卡片 md 抽围栏代码，经 AsyncFunction 注入 stub 执行），覆盖 17 张改动卡，`ALL OK`。

## 2. 修复清单（17 张）

| 卡片 | 修复点 |
|---|---|
| RBL-429 | 答文与评分点要求「HEAD 命中且 ETag 匹配」才跳过已热，代码只看 `content-length` → 已热判定加入 `manifest.files[p].etag`：manifest 声明了 etag 时必须与响应 `etag` 相等才跳过，etag 不一致强制 GET 重拉；长度仍做一致校验 |
| RBL-433 | `notify` 空实现不可观测；应用过程中任一键失败后 `diffConfigs(next, prev, hotKeys)` 回滚范围大于已生效键且回滚自身异常会逃逸 → `onEvent` 可注入；改为逐键应用并记录已生效键，失败时只回滚已生效键到旧值；回滚失败再通知 `rollback fail` 不吞；补 `close()` 关闭 watcher |
| RBL-445 | `class-fields` 正则 `/^\s*\w+\s*=/m` 会把任意行首赋值（`const x = 1` 等）误报为 class field → 正则收窄为行首标识符（可带 `static`/`#`）后接单个 `=`，负向前瞻排除 `const/let/var/export/import/return/if/for/while` 声明与 `==`/`=>`；保留近似检测的诚实标注 |
| RBL-448 | `promote` 不校验分支缓存与 main commit 一致性（squash merge 后产物可能不等）→ `put` 支持 `meta`（含 commit）；`promote(branch, { baseCommit })` 只晋升 `commit === baseCommit` 的条目，commit 不一致记入 `skipped` 不写 `shared:main`；返回 `{ promoted, skipped }` |
| RBL-452 | 范围解析只按 `\s+(?=<)` 切分，`>= 1.2.0 < 2` 这类比较符后带空格的写法解析粗糙；版本校验用 package.json 声明版本而非 lockfile 锁定版本 → `satisfiesRange` 改用比较符+版本号正则分词（支持 `>=`/`<=`/`>`/`<`/`=` 及中间空格）；`validateDeps(pkgJson, policy, lockfile)` 优先取 `lockfile.packages['node_modules/<name>'].version`，无 lockfile 回退声明版本并在 detail 标注近似 |
| RBL-456 | 产物内 `__decrypt` 字符串引用未定义的自由变量 `kmsUnwrap`；`scanForLeaks` 只做明文 `includes` → `__decrypt` 改为显式形参 `(env, kmsUnwrap, crypto)` 不依赖自由变量；泄露扫描同时检查原文、JSON 转义形式与 base64 形式，支持 bundle 非字符串（先序列化），跳过 `__version` 与空值 |
| RBL-457 | 单调趋势用 `>=` 允许持平（非严格单调）；涨幅基线取 `recent[0]` 易被冷启动异常值带偏 → 改为严格递增 `>`（持平不算上涨）；基线取前三期中位数 `median(recent.slice(0, 3))` 计算涨幅 |
| RBL-463 | 增量 diff 仅在注释声明，未提供入口；`next.chunkOf`/`gitBlame` 为注入约定 → `diffGraphs(prev, next, gitBlame, { changedModules })` 支持只扫描受影响子图（未传时退化为全图），节点增删与边 diff 均受 scope 约束；保持 chunkOf/gitBlame 的注入约定并在注释说明 |
| RBL-467 | 只有 `AUTO_START` 而缺失 `AUTO_END` 时 `indexOf(AUTO_END) === -1` 会切错区域 → 抽出 `autoRange` 统一判定：start 缺失=首次插入；end 缺失=破碎区间，`apply` 从 start 处补全重合区，`detectDrift` 返回 `auto section end marker missing` |
| RBL-475 | 运行时整层 `COPY --from=build /app/node_modules` 与 pnpm 硬链接/符号链接结构不兼容（会断链） → builder 阶段追加 `pnpm deploy --filter=app --prod /app/deploy`，runtime 阶段复制 `/app/deploy/node_modules` 与 `package.json`，并标 `AS runtime` / `NODE_ENV=production` 与原因注释 |
| RBL-477 | 全量运行分支 `mustRun` 被清空且 smoke 必跑原因被覆盖；路由配置 glob 的 `**/` 语义错误（要求至少一层目录，`routes/**/*.ts` 匹配不到 `routes/home.ts`） → 全量分支保留 `mustRun` 与原 smoke 原因；页面命中不覆盖已有 reason；`matches` 重写为逐字符 glob→正则（`**/` 匹配零层或多层目录、`*` 单段、`?` 单字符） |
| RBL-481 | `matchGlob` 不支持 `?` / `[]`；所谓「后者优先」实际是全量累加所有命中规则的 owner → `matchGlob` 重写为支持 `**`/`*`/`?`/`[]` 的逐字符转换；`routeReviewers` 每个文件按声明顺序取最后一条命中规则 `winner`（真正覆盖语义）；构建专项强制路由保持不变；用法注释同步更新 |
| RBL-484 | 同文件多次 `scheduleUpdate` 各建 timer（旧 timer 不取消，窗口不重置）；`applyUpdate` 为占位不可注入 → 单文件单 timer，重复调度先 `clearTimeout` 重置窗口；`createHmrSequencer({ apply })` 与 `createClientHandler(fullReload, applyUpdate = apply)` 支持注入热替换实现；新增 `close()` 清理全部 timer 与 pending |
| RBL-488 | 声称「时间重叠 + 未声明」才报竞态，但 `taskRuns` 只有 `at` 时间点，从未真正判重叠 → 每文件记录 `{ task, start, end }`（`end = run.endAt ?? at + (durationMs ?? 0)` 计算，无时长视为时间点）；竞态需 `w.start < r.end && r.start < w.end` 且未声明才计入；输出/注释口径同步 |
| RBL-489 | 默认 `rerun` 恒返回 `'pass'`（永不判 flaky）；`history` 参数未消费；`failed.task.inputFiles` 要求 task 为对象但 `rerun(failed.task)`/历史比对又按字符串 task 使用 → `rerun` 默认改为不注入（不伪造结果），未注入时退回历史 `flakyTasks`/重跑通过记录判定 flaky（confidence 0.75）；抽取 `taskId`（兼容字符串与对象 task）与 `inputFiles`（兼容 `task.inputFiles` 与 `failed.inputFiles`），统一用于重跑/历史/交集归因 |
| RBL-490 | 架构示意卡引用了不存在的卡号（401/403/404/406/435、验收 418/230） → 对齐现有卡号：affected→175、workerPool→146、manifest→186、budget→662；验收清单改为「增量=全量（492）、指纹完整（409）、hash 稳定（415）、缓存可校验（483）、降级链存在（468 验证）、可回滚（440）」；伪码引用符号仍按架构示意保留 |
| RBL-492 | 文件缺失与内容差异同归 mild（缺失其实更严重）；「仅顺序差异」分支实际未检测 → 内容集合与 hash 全一致但 key 顺序不同时返回 `kind: 'order'`、`severity: 'mild'` 并说明；内容差异保持 `kind: 'content'`；`missing` 与 `content` 均归 `severity: 'critical'` |

## 3. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟（RBL-429 ETag 命中跳过 / ETag 不一致重拉 / 拉取长度不符 fail；RBL-433 逐键应用 / 部分失败仅回滚已生效键 / onEvent / close；RBL-445 顶层赋值不误报 / 类字段识别 / 可选链；RBL-448 三级命名空间 / 借用基线 / commit 不一致跳过晋升 / 一致晋升 putIfAbsent；RBL-452 带空格复合范围 / lockfile 优先 / 无 lockfile 标注 / locked 校验；RBL-456 信封版本 / 解密辅助形参化 / 明文与 base64 与 JSON 转义泄露拦截；RBL-457 持平非上涨 / 严格上涨涨幅基线 / 严重离群；RBL-463 全量节点边 diff 与跨 chunk 风险 / 增量 scope 过滤；RBL-467 首次插入 / 幂等替换 / 断裂标记补全；RBL-475 pnpm deploy 与 runtime 阶段 / 三标签 / CVE 门禁 / push；RBL-477 全局全量保留 smoke reason / 页面增量 / 路由 glob 配置命中；RBL-481 后者优先 / `?` `[]` glob / 强制路由与双审；RBL-484 窗口重置 / 乱序缓冲 gap 全量刷新 / 注入 apply / close；RBL-488 区间重叠判竞态 / 声明齐全归零 / 点区间不重叠；RBL-489 无 rerun 走历史 / 重跑双败归 code / 重跑一过一败 flaky / OOM infra / 对象 task 兼容；RBL-490 分层骨架与验收卡号；RBL-492 等价 / 仅顺序 mild / 缺失 critical / 反依赖归因）：`ALL OK`。
- 精确提交本批 17 张卡 + 本报告，未带入工作区其他未提交改动。
