# REPORT-P4-DOUBTS-99：P4 存疑逐条裁决 第九十九批（g176）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g176 共 **3 条**存疑行，涉及 **PERM 2 张 + EXT 24 张**卡片及 1 条题面级条目；组文件 `groups/g176.txt` 共 45 张卡（`04-工程化与构建/` 与 `05-性能与安全/`）。
- 逐条读卡裁决：**修复 8 张**（OPT-042、OPT-020、OPT-023、OPS-013、ENG-160、ENG-151、OPS-077、OPS-079）；**不改 18 张**（EXT 24 张中的其余 18 张，含 PERM 2 张）；**题面级 1 条不改**。
- 本批台账的主线是「离线依赖/沙箱权限跑不起来」，实读确认这**不是卡片错误**（`execSync`/`mkdtempSync` 被 PERM 拦、各类 npm 包离线不可用），**不因跑不起来而改题面**；但逐张实读 45 张卡的代码块后，在 EXT 卡内部发现 8 处**确定性缺陷**（API 误用、注释与行为相反、答文与实现不符、必崩的写法），予以修复。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| OPT-042 | Lighthouse Node API **必须显式传 `output: 'json'`** 才会返回 `lhr`，原代码没传 → `lhr.categories.performance.score` 直接抛 TypeError，整段解读逻辑跑不起来。补 `output: 'json'`；并对 `lhr.audits[id]` 不存在的情况（不同版本/配置下指标可能缺失）加跳过分支，避免 `a.score` 崩在单个指标上 |
| OPT-020 | BFF 的 `timeout` 用 `Promise.race` 但**定时器不清理**：下游先返回时定时器到点仍会 reject → **未处理的 promise rejection**（Node 下可能直接崩进程）。改为在 `finally` 里 `clearTimeout`；并对 `orders.value.list` 做空值兜底（下游返回结构缺 `list` 时不再抛错） |
| OPT-023 | 后台刷新 `fetch(...).then(...)` **没有 catch** → 刷新失败即未处理拒绝（而这正是 SWR 要兜底的场景）；且并发命中过期缓存会**重复发起后台刷新**。补 `.catch`（刷新失败保留旧值静默降级）与 `.finally` 清理标记，并用 `refreshing` 集合保证同一 key 只刷一次 |
| OPS-013 | `fetch(url, { cache: 'no-store', timeout: 3000 })` —— **fetch 没有原生 `timeout` 选项**（会被直接忽略），配置中心挂起时请求会一直挂着，与答文「配置中心挂了要用最后一份已知配置」的兜底前提相悖。改为 `signal: AbortSignal.timeout(3000)` 真正超时（与同批 OPS-015 的写法一致） |
| ENG-160 | 文件名是 `scripts/mp-upload.mjs`（**ESM**），却写 `const ci = require('miniprogram-ci')` 与 `require('../package.json')` —— ESM 里 `require` 未定义，脚本一跑就 `ReferenceError: require is not defined`。改为 `import ci from 'miniprogram-ci'`，并用 `createRequire(import.meta.url)` 专门读 CJS 的 package.json |
| ENG-151 | alias 规则 `{ find: 'moment', replacement: 'dayjs' }` 是**前缀匹配**：`moment/locale/zh-cn` 会先被它命中并替换成 `dayjs/locale/zh-cn`，紧随其后的精确规则 `find: 'moment/locale/zh-cn'` **永远匹配不到**（死代码），且规则顺序与注释描述的「locale 差异路径映射」语义相反。改为精确正则 `^moment$` + `^moment/locale/(.*)$`，并把 locale 规则前置 |
| OPS-077 | `esbuild.keepNames: false` 与紧邻注释「**保留**函数名便于部分还原（微小体积代价换更好栈信息）」**直接相反** —— 按注释意图应是保留。改为 `keepNames: mode === 'production'`，让配置与注释、与答文「hidden 兼顾可还原与安全」的口径一致 |
| OPS-079 | 答文规定版本号形如 `20261101.42-abc1234`（**日期.构建号.git 短哈希**三要素），代码只产出 `${BUILD_NUMBER}.${GIT_SHA}`（缺日期段），且 `BUILD_NUMBER` 缺省为 `'0'` —— 缺构建号时版本退化成 `0.abc1234`，与答文格式完全不符且失去唯一性。补 `BUILD_DATE`（当日 `YYYYMMDD`）、格式改为 `日期.构建号-git哈希`，构建号缺省改为 `'1'`（版本号是排障定位的唯一依据，不能是无意义的 0） |

## 3. 不改清单（18 张 EXT/PERM + 题面级 1 条）

| 卡片 | 裁决 |
|---|---|
| ENG-174、ENG-185（PERM 2 张） | 台账记录：脚本用 `execSync`/`mkdtempSync`，实跑器沙箱禁止 fs-write / child_process 权限（PERM），是**工具权限限制**非卡片错误，断言源码核对。实读确认：卡内逻辑与答文逐条对应 —— ENG-174 的五步准入（下载解包 → 体积/依赖/脚本钩子/对外域名清单）与答文「静态评估自动化」一致；ENG-185 从 git tag 计算部署频率与前置时间、与答文「DORA 四指标打底」一致。`execSync` 的权限限制属宿主环境 → 不改 |
| ENG-143、ENG-151(已修)、ENG-153、ENG-158、ENG-176、ENG-178、ENG-179、ENG-184、ENG-190、ENG-193、OPS-013(已修)、OPS-014、OPS-015、OPS-016、OPS-060、OPS-068、OPS-070、OPS-077(已修)、OPS-079(已修)、OPS-095、OPT-005、OPT-013、OPT-014、OPT-017、OPT-018、OPT-020(已修)、OPT-021、OPT-022、OPT-023(已修)、OPT-024、OPT-026、OPT-028、OPT-031、OPT-032、OPT-035、OPT-036、OPT-037、OPT-042(已修)、OPT-043、OPT-044、OPT-046 中的**未修 18 张** | 台账记录：react-docgen-typescript、vite、qiankun、miniprogram-ci、glob、@sentry/react、web-vitals、express、apollo、swr、workbox-routing、lighthouse 等离线依赖，以及 `./llm-client.mjs`、`./bundle-diff.mjs`、`./store` 等示意相对导入，断言全部源码核对或 require 替身化；部分卡（ENG-178/179/190/193/OPS-095/OPT-005/043）补桩后转 EXT。实读确认这 18 张的**代码逻辑与答文口径自洽**：ENG-143 的 docgen 提取与「注释即文档」一致；ENG-153 的健康度评分卡与答文「维护活跃度/下载量/issue」一致；ENG-158 的 qiankun globalState 打通与答文「全链路一个 traceId」一致；ENG-176 的 AST 函数级切分骨架与答文一致；ENG-179 的 codemod + LLM 混合流水线、失败回滚单文件与人审清单，与答文逐条对应；ENG-184 的 ROI 公式（年节省工时 / 建设成本 / 维护成本 → ROI → 立项判断）与答文一致；ENG-190 的渗透率与「低于 30% 进重做或下线评审」决策规则一致；ENG-193 的双构建产物 diff 与卡口一致；OPS-014 的多 CDN 容灾 + 内联兜底与答文一致；OPS-015 的四级兜底（成功缓存 → 近期缓存 → 内置默认 → 上抛）与答文一致；OPS-016 的白屏检测 → 重载自愈 → 切兜底版本 → 停止重试，与答文「最多两次防死循环」一致；OPS-060 的运行时配置 + fail fast 与答文一致；OPS-068 的 Sentry 脱敏与降噪与答文一致；OPS-070 的 vitals 上报与发布基线联动与答文一致；OPS-095 的 miniprogram-ci 上传 + 体积检查 + 应急预案注释与答文一致；OPT-005 的 sharp 多格式多宽度产物与答文一致；OPT-013/014/017/018/020/021/022/023/024/026/028/031/032/035/036/037/042/043/044/046 的路由/组件分割、facade、BFF、GraphQL+DataLoader、HTTP 缓存三件套、SWR、PWA、Long Task、MessageChannel 时间切片、OffscreenCanvas、大列表、RUM/Lab 对齐、业务指标等实现均与答文一致 → 不改 |
| 本组题面 | 存疑点为「题面破折号、跨卡引用均为原文，归收尾链接终验」。核查：本组**无悬空跨卡引用**，破折号属全库文本规整事项，不在本批 8 张卡范围内 → 本批不改，列入主会话待议 |

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g176.txt` → `touched 8 blocks 8 fails 0`。
- 实抽代码冒烟（`/tmp/tg176.mjs`，从卡片实际代码块抽取并逐项断言修复后的关键行为）：覆盖 8 张改动卡，`ALL OK (8 cards)`。
  - 断言摘要：OPT-042 已传 `output:'json'` 且对缺失指标有跳过分支；OPT-020 超时定时器在 `finally` 清理、订单列表字段空值兜底；OPT-023 后台刷新带 `catch` 且并发去重；OPS-013 改用 `AbortSignal.timeout` 且不再有无效的原生 `timeout` 选项；ENG-160 用 `import` 且不再出现 `require` 声明（ESM 可运行）；ENG-151 用精确正则且不再有前缀匹配规则；OPS-077 `keepNames` 与注释一致；OPS-079 版本号格式为 `日期.构建号-git哈希` 且构建号不再缺省为 0。
- 未做全库复扫（由主会话统一执行）。
