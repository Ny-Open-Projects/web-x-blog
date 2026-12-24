# REPORT-P4-DOUBTS-57：P4 存疑逐条裁决 第五十二批（g134）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g134 共 **45 条**存疑（WCN-774、775、776、777、779、781、782、783、784、785、786、787、789、790、791、796、797、798、800、820、825、843、845、846、848、871、893、894、903、907、917、927、933、937、940、947、950、953、957、960、963、967、970、973、977），均位于 `17-去框架化组件/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 4 张**（WCN-783、791、940、973）；**不改维持 41 张**。无台账滞后（45 张卡均实存）。
- 台账 45 行全部标注「示意」，逐卡实读复核：多数示意成立维持；4 张存在「答文与代码不一致」「声明未消费」「输出格式错误」「误放行」问题，按规则修复。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| WCN-783 | 答文宣称「用 adoptedStyleSheets 复用同一份样式表」，实现却在每个实例 connectedCallback 里 `new CSSStyleSheet()`（N 实例 N 份，与答文矛盾）→ 样式表提升到模块级创建一次（`btnSheet`），connectedCallback 只做 `adoptedStyleSheets = [btnSheet]` |
| WCN-791 | SLA 表声明 `issueResponseHours: 24` 且答文明确承诺「issue 响应 ≤1 工作日」，但 `checkSLA` 未检查该项（承诺了不校验）→ 补 `actual.issueResponseHours > SLA.issueResponseHours` 检查与告警文案 |
| WCN-940 | ios 输出每行尾带逗号（`"k": "v",` join '\n'），整段作为 Swift 字典字面量非法（尾逗号 + 无包裹）→ 改为条目间 `join(',\n')`，行尾无逗号，输出可整体粘贴进 `{ ... }` |
| WCN-973 | input 的 label 关联检查用 `/\blabel\b/` 匹配全文——正文任意出现「label」字样（如 "labeling strategy"）即误放行 → 改为 `/<label[\s>]/i`，只认真实的 `<label>` 开始标签 |

## 3. 不改维持（41 张）

| 卡片 | 裁决理由 |
|---|---|
| WCN-774 | 面试题示意：`.size-limit.json` 为声明配置，`checkBudget` 为 CI 脚本核心示意；stats/budget 为 JS 对象口径已由台账注明 |
| WCN-775 | default 兜底与专属预算优先级正确；`limit<=0` 由 `actual>limit` 隐式满足「0 字节也报」语义，答文边界已声明 |
| WCN-776 | `contrast` 恒 7 的 stub 已在代码注释声明「实际按 WCAG 公式」；`--color-on-primary` 回退逻辑自洽 |
| WCN-777 | `var(--x, fallback)` 带回退不支持、循环引用 10 轮上限静默截断，答文已声明「简单替换/循环引用忽略」，与实现（保留原样）一致 |
| WCN-779 | schema 四种映射 + 未知回退 any + 非法属性名过滤，题目即为简化口径 |
| WCN-781 | DsDialog 直写 light DOM、close() 直接 remove 为面试题示意，焦点 trap 等超出该题范围 |
| WCN-782 | DOMParser 依赖 jsdom 已声明；`<label>` 包裹式关联检测不到属规则子集范围声明 |
| WCN-784 | updateBaseline/closeTicket 等空壳已就地定义为无操作 stub，状态机示意自洽 |
| WCN-785 | pixelDiff 字段为输入结构描述；NaN 归 fail 与题目一致，Infinity 同归 fail 属同类边界、语义无害 |
| WCN-786 | defects/maintainCost 量纲未归一为示意权重模型，答文已按「数据驱动+人工复核」口径收口 |
| WCN-787 | TOKEN_VERSIONS 全量替换为灰度示意；grayRatio 分流 hash 口径与答文「按用户稳定分流」一致 |
| WCN-789 | map 为函数、790 为对象映射，两卡（面试题/笔试题）各自自洽，示例输出 s 与 map 定义一致 |
| WCN-790 | options 值含竖线破坏 markdown 表格为示意边界（题目未要求转义） |
| WCN-796 | latest.brand 对 undefined 主题崩溃、components 数组快照为边界示意；微任务只应用最后一次已满足题目要求 |
| WCN-797 | control.afterDeliveryDays 与「采用后」时间点难以同口径采集，答文已用差分法口径自洽 |
| WCN-798 | 时薪 = 月薪/(devs×160) 假定已按题目公式实现；除零/负收益边界防御完整 |
| WCN-800 | weakest 按维度原始分（未按权重）为示意口径，答文未宣称按权重定位 |
| WCN-820 | stance 非法值计 0（与 neutral 同分）为示意；象限阈值「≥4」与题目一致 |
| WCN-825 | 总分封顶后不还原为示意；costTrend 命名易误读已由题目注明「越高越好」 |
| WCN-843 | toReact getSnapshot 引用稳定（依赖 set 的 Object.is 短路）满足 useSyncExternalStore 契约；toVue 注入 customRef 为题目约定的演示方式 |
| WCN-845 | Observable 最小实现、每订阅独立 producer 符合 Observable 契约；equals 只作用于 set 短路与题目一致 |
| WCN-846 | stack 采集在 try 内（高频写入开销）为示意；source 参数约定已由答文说明 |
| WCN-848 | factory 返回无订阅接口 signal 崩溃为示意边界（题目约定的工厂契约）；release 语义与题目④一致 |
| WCN-871 | localeCompare 改码点排序、root 前缀锚定均已在本卡实现（`startsWith(root)` 锚定切片），无台账所述缺陷（台账描述滞后） |
| WCN-893 | 「重命名」按 removed+added 处理与题目「旧 key 不在新 schema → major」口径一致，明细分裂属示意 |
| WCN-894 | strategy 'flag' 时 resolved=null 为题目②明确规定；undefined 参与比较属边界示意 |
| WCN-903 | `clock` 变量自增未消费为无害残留（示意代码），版本戳核心逻辑（atom.ver）完整正确 |
| WCN-907 | staged 单层不支持嵌套事务、通知不携带明细为示意口径，题目五项要求均满足 |
| WCN-917 | react/vue 分支处理相同为题目②约定（都收 detail）；每 framework 单 handler 符合 on/off Map 语义 |
| WCN-927 | 同名 id 嵌套岛被外层吞并、双游标冗余为示意简化（题目③「只取最外层」已满足） |
| WCN-933 | `{a.b}` 多级路径不支持为题目声明的单 key 引用口径；含大括号字面量误判属示意边界 |
| WCN-937 | JSON.stringify 深比较键序敏感、de-alias 判据只认 `{` 前缀均为题目自承简化 |
| WCN-947 | `\{[^}]*\}` 遇含 `}` 值截断为示意边界（meta 字段值不含 `}`）；sourceURL 前已有 `\n` 保证换行 |
| WCN-950 | sameLine 用 `f.origLine===1` 为该模拟题的简化叠加规则（题目自定义口径），示例自洽 |
| WCN-953 | 成本公式量纲为题目①给定的公式原样实现 |
| WCN-957 | interactionDensity 缺省 0.5 与 `< 0.3` 判定配合自洽，「布尔或数值」题目口径 |
| WCN-960 | blockers 扣分 `>15`（恰 15 不列）与题目③文字一致；coverage 0.2 系数为题目①公式 |
| WCN-963 | 任务 false 时 break 留到下一帧与题目③「保留队首下一帧继续」一致；enqueue 未 start 无 flush 不属题目要求 |
| WCN-967 | part 字符串粒度为题目③约定；flush 后分组信息丢弃不输出符合返回定义 |
| WCN-970 | p95 ceil 索引偏保守、阈值只对 ratio 为题目④⑤口径内示意 |
| WCN-977 | 注释/aria-labelledby 简化为题目③自承；重复 id 从第二次出现起记录为正确去重行为 |

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g134.txt` → `touched 4 blocks 4 fails 0`。
- 实抽代码冒烟（`/tmp/tg134.mjs`，覆盖 4 张改动卡）：`g134 ALL OK`。要点：WCN-783 两实例 adoptedStyleSheets 引用同一份、replaceSync 只执行一次；WCN-791 issueResponseHours=72 告警、24 通过；WCN-940 ios 输出无尾逗号且可整体 JSON.parse（等价合法字典形态）、引用解析正确；WCN-973 正文含 label 字样无 `<label>` 元素仍报违规、有 `<label for>` 放行、aria-label 放行。
- 全库复扫由主会话统一执行（本报告不含）。
