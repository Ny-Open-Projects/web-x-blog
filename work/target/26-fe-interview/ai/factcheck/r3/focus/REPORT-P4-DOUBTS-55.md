# REPORT-P4-DOUBTS-55：P4 存疑逐条裁决 并行批 g132（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g132 共 **45 条**存疑（WCN-664~WCN-717 组内全部 45 张卡均有存疑记录），组内 45 张卡。
- 逐条读卡裁决：**修复 21 张**（WCN-664、670、672、673、677、678、679、680、682、683、688、689、693、694、695、701、706、710、711、715、716），**不改维持 24 张**（见 §3）。
- 局部语法校验（仅本批 touched 文件）：`touched 21 blocks 21 fails 0`；全库复扫由主会话统一提交前执行。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg132.mjs`），覆盖 21 张改动卡，`ALL OK`。

## 2. 修复清单（21 张）

| 卡片 | 修复点 |
|---|---|
| WCN-664 | `hash` 短内容不足 8 位；`:deep()` 用 split 拼出 `before` 带尾空格致属性选择器错位；`{` 扫描不识别字符串字面量 → hash `padStart(8,'0')`；`:deep()` 用 `indexOf` 取前半段并 `trim()`；逐字符扫描加引号/转义与嵌套深度跟踪，跳过 `[data-x="{"]` 内的花括号并保留 @media 内嵌套块 |
| WCN-670 | react/wc 文本未转义 `<`，vue 插值用非标准实体 `&lbrace;` → 新增 `escText`（`& < >`）与 `escInterp`（`{{`/`}}` → `&#123;`/`&#125;`），react/vue 用 `escInterp`、wc 用 `escText` |
| WCN-672 | `hot.accept/dispose` 为空壳、状态代理只有 `get` 写不回 `hot.data` → 最小实现 accept/dispose 回调队列，Proxy 补 `set/deleteProperty`，`applyHotUpdate` 执行清理并返回是否可热替换 |
| WCN-673 | 答句宣称深拷贝隔离但 `register/update` 用浅拷贝 → 新增 `cloneState`（structuredClone 优先，JSON 兜底），快照与合并结果均深拷贝；答文同步 |
| WCN-677 | `version` 只进缓存 key 未参与合并；缓存满 200 静默不缓存 → version 作为额外覆盖层参与 deepMerge（`latest` 为空层），满时淘汰最早插入项再写入；答文同步 |
| WCN-678 | 只查 `var()` 引用，直接声明 `--ds-primitive-x: #fff` 检测不到 → 同时扫描变量声明与引用并去重 |
| WCN-679 | `localStorage.getItem` 在隐私模式抛错未捕获 → 新增 `safeGetTheme()` try/catch 降级，preferredTheme 走安全读取 |
| WCN-680 | 防闪烁仅停留在答句、`WeakMap` 与 `dataset.theme` 双源不一致 → `get()` 优先 WeakMap、回退 `dataset.theme` 并回填；新增 `inlineScript()` 生成首屏 `<head>` 同步注入脚本 |
| WCN-682 | `checkApi` 只查未知属性名，不查类型/枚举 → 支持数组与对象入参，对 boolean/enum 做类型与取值校验 |
| WCN-683 | `String(undefined)` 把「未声明默认值」与「显式 undefined」归并；别名归一化后不报同义不同名 → 用 `hasOwnProperty` 区分缺失，并新增 `命名不一致` 问题类型 |
| WCN-688 | `normalizeProps` 原地修改入参；`process.env` 在浏览器侧需构建注入 → 返回新对象不修改入参；`process.env` 防御性检测并允许注入 `isProd` |
| WCN-689 | 字符串 pattern 子串误报（`'type='` 命中 `'dataType='`）；跨行块注释漏跳 → 字符串 pattern 加左边界正则转义；逐行维护 `inBlock` 状态并剥离行内/跨行块注释 |
| WCN-693 | `contrastRatio` 恒 4.6 的 stub，`audit` 传入 `el` 却按 `(fg,bg)` 调用 → 实现 WCAG 相对亮度与对比度公式，`contrastOk` 从 `data-fg`/`data-bg` 取值带默认色 |
| WCN-694 | `'ar'` 一律映射 `'AED'`，`ar-EG` 应为 `'EGP'` → 新增 locale→currency 精确映射表（ar-EG/ar-SA/ar-AE/en-US）并保留 ar 系列回退 |
| WCN-695 | 全文中文正则把注释里的中文误报为硬编码文案 → 抽取前剔除块注释与行注释 |
| WCN-701 | `resolveWorkspace` 只处理 `dependencies`，`peerDependencies` 的 `workspace:*` 未替换且原地改入参 → 覆盖 dependencies/dev/peer/optional 四类并支持 `workspace:^`，返回新对象 |
| WCN-706 | 注释内的标签也会被前缀重写 → 占位保护扩展到 `<!-- ... -->` |
| WCN-710 | 标签扫描未跟踪 JSX 表达式 `{}`，`a={b>c}` 中 `>` 提前结束标签；属性替换正则会命中字符串值 → 扫描与替换均做引号/花括号感知，仅替换标签顶层属性名 |
| WCN-711 | `safeDefine` 先到先得丢弃后到版本无告警 → 已有且类不同时 `console.warn` 提示版本冲突 |
| WCN-715 | `name in impl.attributes` 不适配真实 DOM `NamedNodeMap`，且无类型校验 → 兼容 `getNamedItem` 与普通对象，补类型校验与 DOM 布尔字符串兼容，缺失属性不再重复报错 |
| WCN-716 | 属性类型仅用 `typeof`，DOM attribute 恒为字符串导致 boolean 必失败；答文与实现不一致 → boolean 允许布尔或 `'true'/'false'/''`，答文同步 |

## 3. 不改清单（24 张，示意/口径自洽）

| 卡片 | 裁决 |
|---|---|
| WCN-665 | 仅折叠纯数字 `+`/`*`，递归已遍历子节点，符合「语义等价优先」示意。维持 |
| WCN-671 | runtime/perComponent 为示意 mock 数值，趋势结论正确。维持 |
| WCN-674 | `parseNode/consumeNode` 为容错解析示意，错误同步策略与答文自洽。维持 |
| WCN-675 | `dynamicClassPattern` 与 `:class` 规则重叠属示意，红线清单本身清晰。维持 |
| WCN-681 | 三档审批表硬编码属示意，分级治理思路自洽。维持 |
| WCN-684 | `desc` 字段未用、live code 未实现属示意，单一数据源方向正确。维持 |
| WCN-685 | 两个硬编码色映射属示意，D2C 边界论述完整。维持 |
| WCN-686 | 链式 ref 解析结果以末端 `var()` 表达语义等价，COLOR 格式校验属外延。维持 |
| WCN-687 | changelog 只数 breaking、deprecation.removeIn 未联动门禁属示意。维持 |
| WCN-690 | METRICS 指标为示意数据，权重表口径与四维划分一致。维持 |
| WCN-691 | 逐像素容差、ignoreRegions 用索引区间属简化示意，关键区域权重在答文追问中讨论。维持 |
| WCN-692 | `'new'` 计失败是策略选择、1D 像素数组为示意，分级与排序逻辑自洽。维持 |
| WCN-696 | 未知品牌回退 alpha 静默属示意，token + 插槽架构清晰。维持 |
| WCN-697 | `bootstrap` 的 `loaded` 在 `then` 内置位、import 幂等，并发双 import 无功能错误；`__DS_HOST__` 为示意注释。维持 |
| WCN-699 | `nextStep` 回绕为流程示意，DesignOps 流程描述完整。维持 |
| WCN-700 | 北极星公式量纲混合属示意组合指标，三阶段路线图清晰。维持 |
| WCN-702 | changesets 简化传播等级与预发布版本不支持属示意，迭代到不动点逻辑正确。维持 |
| WCN-705 | 运行时前缀重写不升级现存 DOM、SCOPE 全局单值属运行时方案示意，答文已提示构建期前缀方案。维持 |
| WCN-707 | `sideEffects: ["**/*.css"]` 与「CSS 按组件拆分」配套未给实现属示意，导出与注册设计正确。维持 |
| WCN-709 | 明确标注 jscodeshift 伪代码，codemod 流程与分层策略自洽。维持 |
| WCN-712 | SW 预缓存/清理已实现，runtime 缓存上限与 skipWaiting 属外延示意。维持 |
| WCN-713 | 字符串节点示意环检测，核心 DFS 成环判断正确。维持 |
| WCN-714 | `scanLicense/scanVuln/genSBOM` 为约定 SDK 伪代码，准入三关逻辑正确。维持 |
| WCN-717 | lighthouserc 配置声明，阈值单位 ms 与 CI 抖动策略在答文说明。维持 |

## 4. 验证与提交

- 局部语法校验：`touched 21 blocks 21 fails 0`（`scoped_check.js`）。
- 从卡片实抽代码执行冒烟（WCN-664 hash 8 位/`:deep`/@media/字符串花括号/幂等；WCN-670 三目标文本转义；WCN-672 accept/dispose/状态写回；WCN-673 深拷贝隔离；WCN-677 version 层与缓存淘汰；WCN-678 声明+引用双检；WCN-679 存储异常降级；WCN-680 dataset 回退/内联脚本/幂等；WCN-682 未知属性与类型枚举；WCN-683 命名不一致与默认值区分；WCN-688 不原地修改；WCN-689 词边界与跨行注释；WCN-693 WCAG 公式；WCN-694 四 locale 货币；WCN-695 注释剔除；WCN-701 四类依赖替换；WCN-706 HTML 注释保护；WCN-710 JSX 表达式与字符串感知；WCN-711 冲突告警；WCN-715/716 NamedNodeMap 与布尔属性兼容）：`ALL OK (21 cards)`。
- 本批仅写卡片与本报告，**未执行 git 写操作**，由主会话统一复扫并串行提交。
