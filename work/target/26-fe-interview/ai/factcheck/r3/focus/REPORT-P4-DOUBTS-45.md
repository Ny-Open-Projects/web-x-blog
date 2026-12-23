# REPORT-P4-DOUBTS-45：P4 存疑逐条裁决 第四十四批（g122）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g122 共 **9 条**存疑（TST-418、TST-425、TST-435、TST-448、TST-452、TST-454、TST-462、TST-465、TST-482），全部位于 `16-自动化测试/`；组文件共 45 张卡。
- 逐条读卡裁决：**确定缺陷/口径不一致修复：8 张卡**（TST-418、TST-425、TST-435、TST-448、TST-452、TST-454、TST-462、TST-465）；**不改/维持通过：1 张**（TST-482：冷会话一次性不回收属设计，`coldRatio` 口径正确）。其中 TST-435 台账标「存疑不裁决」，本次给出明确裁决并修复（见下）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg122.mjs`，JS 块直接 AsyncFunction 注入 stub），覆盖 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| TST-418 | 答文声明 `matchAndValidate(req)` 而代码实现为 `validateRequest(req)`，函数名不一致 → 重命名为 `matchAndValidate`，并加注释说明契约表按 method+路径模板唯一、首条命中即返回（同模板重复声明需先按最新版去重） |
| TST-425 | `cleanup` 引用的 `listDirs`/`rm` 属未声明注入伪码；`rm(dir + d)` 缺路径分隔符；`Date.parse(d)` 对非日期目录得 `NaN` 静默不删 → 选项显式注入 `{ listDirs, rm }` 并注释真实环境包一层 fs；`rm(\`${dir}/${d}\`)` 修正拼接；`Number.isNaN(ts)` 时告警跳过 |
| TST-435 | 答文 `mockFromSchema(schema, opts)` 的 opts（数组长度可配）未被实现接收，`array:string` 只生成 1 项与答文「[值,值]」及评分点「数组长度可配置」矛盾 → `mockFromSchema(schema, { arrayLength = 2 } = {})`，`mockValue(field, type, example, arrayLength)` 用 `Array.from({ length: arrayLength })` 生成默认两项并支持 opts 覆盖；`def` 判空防 `null` 触发 `in` 异常；答文同步标注 `opts.arrayLength` |
| TST-448 | skip 传播集合命名为 `failed` 却同时收纳 skipped 套件（集合名与语义混淆）；skip 原因仅输出泛化「(上游失败)」未指明哪个上游（不满足评分点「输出带 skip 原因（哪个上游失败）」） → 集合改名 `blocked` 并注释（fail + 传播出的 skipped）；新增 `reason` Map 记录导致 skip 的上游套件 id，输出 `${suite}(上游失败: ${reason})`；continue 模式与原始 skipped 项不被误标注 |
| TST-452 | 答文「先删被依赖者引用的下游」表述绕口；评分点含自问「叶子即被依赖者先删？——语义：…」文字冗余 → 答文改为「先删依赖方，再删被依赖方；订单依赖商品 → 先删订单」；评分点改为「依赖图拓扑逆序：先删依赖方、再删被依赖方（订单依赖商品 → 先删订单，再删商品）」（实现 `teardown` 逻辑本身正确，未改动） |
| TST-454 | registry 版本键为 `v1`/`v2`，代码 `Object.keys(versions).map(Number)` 得 `NaN`，缺省「默认最新」实际永远命中 `versions[NaN]` 报版本不存在；空版本表 `Math.max()` 得 `-Infinity` → 新增 `verNum` 解析 `v?数字` 键；空/缺 topic 与全非法键分别明确报错；显式版本支持 `'v1'` 与 `1` 两种写法；缺省取数值最大键；错误信息列出可用版本 `join(', ')`；返回匹配到的实际版本键 |
| TST-462 | 子节点数不齐时用 `{ tag: '∅' }` 占位对拍，把「缺失/多余」伪装成 tag 差异，语义含糊 → 直接比较子数组长度，缺失侧显式输出 `结构差异 path>i: span vs 缺失`（多余侧同理 `缺失 vs div`）；评分点「文本归一（空白/截断）」与实际实现不符，改为「首尾空白裁剪 + 连续空白折叠」 |
| TST-465 | 名称解析正则 `^(.+)-(\w+)-(\w+)\.png$` 贪婪，test 名含连字符时三元组会切错（如 `login-flow-chrome.png` 被误切为 test=login/viewport=flow/platform=chrome） → 抽 `parseBaselineName`：按末尾两段切分（test 可含连字符），并用已知集合 `VIEWPORTS`/`PLATFORMS` 校验尾部两段，非法命名返回 null 走告警跳过；答文同步说明切分与白名单校验口径 |

## 3. 不改 / 维持通过（1 张）

- **TST-482（不改）**：`ctxPool` 借用/归还/统计逻辑自洽。推演：池满时借出走冷启动并标记 `cold: true` 且 `cold++`、`total++`；`ret` 对 cold 会话直接返回不回收（冷启动会话一次性、不入预热池，避免脏态污染；池满亦丢弃防泄漏）；`coldRatio = cold / total` 即「冷启动次数 / 总借出次数」，正是冷启动占比口径（借出侧统计正确，归还侧不改变分母），阈值 0.3 告警与答文一致。台账所记为语义示意，无逻辑缺陷，不改。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-418 路径参数提取/缺 query/body 类型错/无匹配 404 语义；TST-425 产物命名格式、过期目录删除路径带 `/`、非日期目录告警跳过、未过期保留；TST-435 默认数组两项、`arrayLength: 3`、`example` 优先（含对象形式）、未知类型报错；TST-448 fail 与传递 skip 均带正确上游 id、`continue` 模式结果不变；TST-452 删除顺序 `['o1','g1']`、环依赖抛「清理环依赖」；TST-454 缺省取 v2、`schemaVersion: 'v1'`/`2` 路由、v3 报错含 `v1, v2`、空版本表/未知 topic 报错；TST-462 白名单属性与空白归一后零差异、属性/文本/缺失子节点差异输出、tag 变化优先报结构差异；TST-465 test 名含连字符正确解析、`login-flow-chrome.png` 判非法、孤儿按 test 聚合与失效引用输出）：`ALL OK`。
- 精确提交本批 8 张卡 + 本报告，未带入工作区其他未提交改动。
