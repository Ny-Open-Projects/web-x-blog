# focus 已覆盖目录 · 畸形引用清零 + 围栏语言修正（01）

- 时间：2026-12-23
- 范围：活跃目录 `01-` ~ `23-`（不含 `_archive-20261123/`、`_prep/`、`ai/`）全部题卡
- 背景：上一批只清了「分组外 2070 张卡」的畸形引用；focus 已覆盖的 `23-NodeJS专题` / `04-工程化与构建` / `08-服务端与全栈` 等目录仍有同类残留。

## 一、畸形 `SCN-<前缀>-NNN` 引用清零

处理 **429 张卡、3801 处**（全部位于 focus 覆盖目录）：

| 处理方式 | 处数 | 示例 |
|---|---:|---|
| 目标真实存在（活跃或归档）→ 规范为真实卡号 | 3052 | `SCN-OPS-210→OPS-210`、`SCN-联想-814→SCN-814`、`SCN-NODE-834/965→NODE-834/NODE-965` |
| 目标不存在（`SLA/FIN` 全系列、部分 `OPS/NODE/ENG`）→ 去掉引用、保留概念描述 | 749 | `SCN-SLA-742 事件排除`→`事件排除`；`（SCN-SLA-744）` 整组删除 |

- 另修 7 处特殊畸形：`SCN-TST-91→TST-091`、`SCN-对账模式→对账模式`、`SCN-大促离线加购已有→大促离线加购已有`、`SCN-OPS→OPS`、`SCN-SDK→SDK`。
- 顺带清理上一轮遗留碎片：`（/949）`、`（/OPS-227）`、`（/OPS-331/254）`、`（xxx——）` 等 26 处，以及 6 处前轮删引用后残留的 `——）`。
- 复扫：活跃目录 `SCN-<前缀>-NNN` 畸形引用 **0 处**；`（/数字）` 类残片 **0 处**。
- 处理明细：括号组整体清理（若删引用后组内无内容则整组删除）、代码块内注释与字符串同步清理，保持代码缩进与对齐不变。

## 二、围栏语言修正（esbuild 全库复扫驱动）

对全库 10849 张题卡、9411 个可执行代码块跑 esbuild `transformSync`：

- 初扫 268 个块失败 → 自动尝试 `js/jsx/ts/tsx` 重标，**144 个块通过重标解决**（`javascript→jsx` 115、`→ts` 27、`→tsx` 2）。
- 剩余块按类型逐块修，**共修 41 个块**，均属可确定的小缺陷：
  - 对照示例重复导出/重复声明（BAD vs GOOD 写同一块）：`export default` 重名、`const` 重名（如 MFW-004/027/536/534/550/688/694、OPT-027、ZSM-602/777、RBL-677、TST-050/002、WCN-915、ARC-330、JS-418 等）→ 重命名或去重。
  - 私有字段/方法未声明（`#waiters`/`#pending`/`#worker`/`#ensure`/`#send`/`#persist`/`#prevPrefix`/`#raf` 等）→ 补声明或补方法（JS-405、HW-122/145、ARC-416/796/842、DP-151/175、RBL-799、AIC-096/114、ZSM-642）。
  - 非法赋值目标：`(map.get(k) ||= v)`、`--indeg.get(k)`、`out('./'+rel)=...`、`(a[m] || a[m] = []).push(...)` → 改写为合法写法（JS-377、WEB-574/577/597/614、V3-418、ENG-295、HW-361、ZSM-858、RBL-626/831）。
  - 其他：`${...}` 占位改 `${exp}`（SCN-494）、对象字面量内 `...` 改注释（FRP-131）、TS 语法块误标 `javascript`→`ts`（ZSM-777）。
- 复扫剩余 **83 个块**（focus 早期轮次遗留存量问题，非本批引入）：
  - 示意片段：裸配置对象/数组段、`...` 省略号、`→` 伪流程：约 45 处（BLD 系列配置片段、ZSM 对照示例为主）
  - 类/方法片段未包 class/object 包装（`render() {`、`onScroll(e) {`、`async uploadWithRetry(...) {`）：约 8 处
  - 非 JS 代码标 `javascript`（Rust `use rayon::` / `#[napi]`、Dart `Future<int>`、WXML `<web-view>`、Flutter）：约 9 处
  - JSX 混排/`.jsx` 围栏不合法（`<img src=...>` 片段、`<!-- -->` 等）：约 10 处
  - 其他小语法错（`throw` 作函数名、`case` 作函数名、`①_澄清` 键名、`100万条` 占位、`breaches` 裸写、`class` 内 `() =>` 等）：约 11 处
- 这 83 处已在本报告第四节逐块收口（最终 0 失败）。

## 三、验证

- `esbuild` 全库复扫：9411 块中失败 268→83（重标 144 + 手工修 41），余 83 已在第四节收口至 0（9399 可执行块 0 失败）。
- 格式化：畸形引用 0、`（/数字）` 0、括号空组 0、`——）` 0。
- 未改 front-matter / date / 标题 / 代码语义；仅替换引用、围栏语言与文本碎片。

## 四、存量 83 块收口（本批完成）

对上一节剩余的 83 个失败块逐块判定并修复（**83 个文件**），处理后全库可执行块 **0 失败**：

| 处理方式 | 块数 | 说明 / 示例 |
|---|---:|---|
| 围栏语言归位 | 21 | `text` 5（BLD-217/230/237/239、XP-212 伪码/箭头流）；`rust` 4（RBL-501/502/504/560）；`jsonc` 2（PER-082/PER-903 带注释配置）；`jsx` 8（ZSM-157/542/639/753/828/831、MFW-543/556）；`tsx`/`jsx` 2（TST-088 `as any`、TST-191 JSX） |
| 拆分混合块 | 3 | MP-334（WXML→`html` + 页面方法→`Page({...})`）、BLD-236（内联 HTML→`html` + 决策函数→`js`）、ENG-224（manifest→`jsonc` + 子集化命令→`bash`） |
| 片段包进合法容器 | 19 | `const page = { async uploadWithRetry... }`、`const keepAlive = { render() {...} }`、`const build = { rollupOptions: {...} }`、`const manifest = {...}`、`const pkg = {...}`、`const strykerConfig = {...}` 等 |
| 占位符 `...`/`{...}` 改注释或空值 | 12 | `artifacts: {}`、`user: { /* ... */ }`、`db.orders.create({ /* ... */ })`、`sticky: true, /* ... */`、`{ product }) { /* ... */ }`、`srmMonitor(plan)` 等 |
| 保留字/非法标识符改名或加引号 | 6 | `function export`→`exportData`（返回对象保留 `export` 键）、`function throw`→`raise`、`function case`→`addCase`、`①_澄清`/`rust 内建`/`缓存语义(...)` 等键加引号 |
| 真实小语法错修正 | 22 | 多余/缺失括号（MFW-572/582/673、TST-191、OPS-333）、缺 `;` 致 JSX 相邻解析（ZSM-542/639、MFW-543）、JSX 属性内注释位置（HW-127、ARC-334、MFW-565、MFW-724）、多根 JSX 包 fragment（ZSM-753）、重复声明（ARC-330 timers、ZSM-828 Row、MFW-682 Card）、`await` 补 `async`（ZSM-535、MFW-519/595）、`join('\n')` 真实换行改转义（AIC-652/660）、`[...100万条]`→`[...new Array(1000000)]`、`logo@2x`→`logo2x`、`slos.rollbackP95 breaches`→`rollbackP95Breaches`、`pr ueMatrix/combo` 还原为 `pruneExperimentMatrix` 等 |

- 复扫：**10849 张卡 / 9399 个可执行块（js/javascript/jsx/ts/tsx）/ 0 失败**（较上轮减少 12 个可执行块，为 13 块改标 `text/rust/jsonc` 与拆分所致，代码内容未删减）。
- 抽查 83 个文件围栏配对均为偶数；未改 front-matter、标题与正文语义。
