# REPORT-P4-DOUBTS-50：P4 存疑逐条裁决 并行批 g127（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g127 共 **22 条**存疑（TST-935、940、941、943、944、953、955、957、960、962、964、969、970、978、981、987、990、991、993、999、WCN-006、WCN-017），组内 45 张卡；其中 TST-978 台账行被换行截断，按卡片实读裁决。
- 逐条读卡裁决：**修复 12 张**（TST-935、940、941、943、944、960、962、964、969、970、991、999），**不改维持 10 张**（TST-953、955、957、978、981、987、990、993、WCN-006、WCN-017）。
- 局部语法校验（仅本批 touched 文件）：`touched 12 blocks 12 fails 0`；全库复扫由主会话统一提交前执行。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg127.mjs`），覆盖 12 张改动卡，`ALL OK`。

## 2. 修复清单（12 张）

| 卡片 | 修复点 |
|---|---|
| TST-935 | 枚举非法值固定 `'__bad__'`，若枚举自带该值会假通过 → 从候选集合动态选取不在 `values` 中的非法值，保证负向用例必非法 |
| TST-940 | `animation: revert !important` 回到 UA 样式表，作者层动画也被清掉 → 禁用规则改为 `:where(*, *::before, *::after):not([data-keep-animation], [data-keep-animation] *)`，豁免子树不被覆盖，作者动画保留 |
| TST-941 | `countChangedPixels` 恒返回 0 占位，区域阈值形同虚设 → 实现最小 RGBA 字节逐像素比较（按 width 推算行跨距），`diffWithRegions` 透传 width；重叠区域仍按各自阈值独立统计 |
| TST-943 | `pixelDiff` 恒返回 0，导致 `waitStableFrame` 第二帧无条件判稳定 → 实现最小 RGBA 差异率（逐通道平均绝对差 / 255），真正按连续帧一致判稳 |
| TST-944 | `diff` 用引用相等、`samples` 只留 `buf.length`，同长度不同内容被误判稳定 → `diff` 改为逐字节比较（长度不同返回 Infinity），`samples` 记录 `{ bytes, diffFromPrev }` 诊断 |
| TST-960 | 手机号正则不认 `+86` 前缀、`fieldHints` 大小写敏感、带 `g` 标志正则在多次 `some` 中受 `lastIndex` 影响 → 正则支持 `+?86`、提示词统一小写比对、每次 `test` 前复位 `lastIndex` |
| TST-962 | `headers.token` 缺失时 `tokenize(undefined)` 仍写入 `tokenMap`；`sideEffects` 只保留 key 未标 mock → `tokenize` 对 null/undefined/空串原样返回，副作用改为 `{ type, mock: true }` 列表，示例与注释同步 |
| TST-964 | `RELIABILITY_DIMS.stability` 写成 `flakes / results.length`，`results` 不在作用域，调用即 ReferenceError → 改为 `(flakes, runs) => flakes / runs < 0.01` |
| TST-969 | 排序 `(a.pattern==='stable')-(b.pattern==='stable')` 只区分 stable/非 stable → 按严重度 `broken > random > warmup > insufficient > stable` 排序，并以 slowFlake、passRate、runs 作次级排序键 |
| TST-970 | `scoreOnBenchmark` 仅以断言字符串全等判「杀死变异」，无法接真实执行器 → 新增可注入 `runTest(test, b)` 参数，默认保持字符串示意，便于注入真实测试执行器 |
| TST-991 | `grade()/gradeUp()/rollbackMerge()` 全为写死 stub，且 `gradeUp(result) > level` 用字符串字典序比较（`'high' > 'medium'` 为 false，永不回滚）→ 新增 `LEVEL_RANK` 等级序比较；`onPush(event, deps)` 依赖可注入并提供最小信号分级与 `gradeUp` 实现 |
| TST-999 | 缺失事后结果的 release 落入 `else correct++` 被计为「正确」，掩盖漏放 → 无 `outcomes[releaseId]` 时计入 `unknown` 并跳过正确计数，返回 `unknown` 供门禁复盘 |

## 3. 不改清单（10 张，示意/口径自洽/已处理）

| 卡片 | 裁决 |
|---|---|
| TST-953 | 31 进制滚动哈希非加密哈希属演示口径，答文未声称抗反推；priority 顺序、点路径、深拷贝均正确。维持 |
| TST-955 | 台账描述（Math.random / 无时间窗）与当前卡不符：卡内已是确定性 FNV-1a `hashChain`、`verifyChain` 与 `detectAnomaly` 滑窗检出，属台账滞后/已处理。维持 |
| TST-957 | domain 只比 max 偏差、format 位置对齐属简化口径，与答文四维均值自洽。维持 |
| TST-978 | 性价比公式按答文即 `1/(duration×(1+risk)×cost)`，分子恒 1 是定义，零值已用 `||1` 防除零。维持 |
| TST-981 | `current[k] !== cached[k]` 对两侧都缺失不报属合理（无字段可比对），一侧缺失仍报变化。维持 |
| TST-987 | release 任务绕过令牌桶符合设计，普通任务 take 失败排队等待属示意。维持 |
| TST-990 | 权重按同尺度校准阈值，未归一化不导致判定错误，属示意。维持 |
| TST-993 | 归一化后 changes 文案与最终权重的偏移属可解释性外延，规则与答文一致。维持 |
| WCN-006 | 逃逸演示依赖包装时机、卡内已注明「仅演示，非安全边界」，composedPath 在答文已说明。维持 |
| WCN-017 | `#root` 私有字段声明在 constructor 后但实例字段在构造体前初始化，合法；`disconnectedCallback` 将 `#boundDrag` 置 null，重连会重新绑定。台账描述滞后。维持 |

## 4. 验证与提交

- 局部语法校验：`touched 12 blocks 12 fails 0`（`scoped_check.js`）。
- 从卡片实抽代码执行冒烟（TST-935 枚举自带 `__bad__` 仍生成合法非法值、空契约单条；TST-940 时间替换 + `:not` 豁免 + 无 revert；TST-941 单/双像素区域阈值；TST-943 差异率函数与稳定/不稳定帧；TST-944 字节差异与同长度不同内容不稳定、finally 清理；TST-960 +86 与大写提示与 g 标志正则；TST-962 缺失 token 不入表、副作用标 mock；TST-964 正常/异常报告无 ReferenceError；TST-969 五模式严重度排序；TST-970 默认与注入执行器；TST-991 等级序回滚触发与不触发；TST-999 缺失结果计 unknown）：`ALL OK (12 cards)`。
- 本批仅写卡片与本报告，**未执行 git 写操作**，由主会话「前端1」统一复扫并串行提交。
