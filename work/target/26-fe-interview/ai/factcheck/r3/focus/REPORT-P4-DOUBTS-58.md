# REPORT-P4-DOUBTS-58：P4 存疑逐条裁决 第五十三批（g135）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g135 共 **10 条**存疑，其中 `VIZ-269 / VIZ-284` 为合并写法，按队列要求展开为 **2 张独立卡**逐条裁决，故实际覆盖 **11 张卡**：WCN-980、WCN-983、VIZ-221、VIZ-223、VIZ-233、VIZ-251、VIZ-263、VIZ-269、VIZ-284、VIZ-295、VIZ-301。
- 卡文件分布：`17-去框架化组件/`（WCN-980、WCN-983）、`21-数字孪生专题/02-三维渲染与WebGPU/`（VIZ-221、VIZ-223、VIZ-301）、`21-数字孪生专题/04-大屏与数据图表/`（VIZ-233、VIZ-251、VIZ-263、VIZ-269、VIZ-284、VIZ-295）；组文件 `groups/g135.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 8 张**（WCN-980、VIZ-221、VIZ-223、VIZ-233、VIZ-251、VIZ-263、VIZ-295、VIZ-301）；**不改维持 3 张**（WCN-983、VIZ-269、VIZ-284）；**台账滞后 0 条**（11 张卡号全部实读存在）。
- 修复判定口径：仅对「确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误」下补丁；仅属示意简化或题面经验表述且与答文自洽的条目不改，并在 §3 写明维持理由。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg135.mjs`，JS 块以 AsyncFunction 注入 stub），覆盖本批全部 8 张改动卡，`ALL OK`。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| WCN-980 | 题面要求提取「role/aria-* 属性」，实现只认 `role`/`aria-label`/`aria-labelledby`/`alt` 四个硬编码属性，其余 aria-*（`aria-hidden`/`aria-describedby`/`aria-expanded` 等）全部漏检；且正则只提取最外层标签，嵌套标签不参与对比（题面要求「提取标签序列」）→ 改为逐 token 扫描（标签/文本），嵌套标签各自成节点、文本归给最近的未闭合父节点；属性提取改为遍历全部属性并收录 `role`/`alt`/任意 `aria-*` 前缀 |
| VIZ-221 | `markDirty` 的剪枝 `if (this.dirty) return` 依赖「父变脏时后代必已标脏」不变式，但该不变式并不成立：`updateWorld` 会把已清脏的节点与祖先的 dirty 复位，随后再改父节点时剪枝直接返回、**后代未被标脏**，其 world 矩阵停留在旧值 → 去掉错误剪枝，`markDirty` 始终递归标记全部后代（代价 O(子树) 而非 O(全树)，仍满足题面「改 1 个节点只重算该子树」） |
| VIZ-223 | slab 法在射线与某轴平行时 `invD = 1/0 = Infinity`，`(min-origin)*Infinity` 得 NaN；NaN 参与比较全部为 false，该轴的 slab 约束被静默跳过，最终可能返回 NaN 或错误命中 → 对 `|dir[axis]| < 1e-12` 单独处理：原点不在该轴区间直接返回 null（无交），在区间内则跳过该轴不约束 t |
| VIZ-233 | 题面明确列出 linear/log/**time**/band 四种比例尺与「统一 domain→range 接口与 invert」，实现缺 `TimeScale`、且 `BandScale` 无 `invert` → 补 `TimeScale`（时间分桶：按 ticks 均分桶、`scale` 落到桶起点像素、`invert` 反查桶起点时间、`bandwidth` 为桶宽）；补 `BandScale.invert`（像素反查 band 值，越界钳制到首/末 band，与 `scale` 同口径） |
| VIZ-251 | 题面四级降级为「重试 → 简化渲染 → Canvas2D 静态版 → 错误占位」，实现首级是普通 `full` 渲染、**没有同级重试** → 新增 `retry(chart, data)` 方法（L1 按 `retries` 次数重试并逐次上报），四级链改为 retry / lite / canvas2d / placeholder 并补齐各级注释与触发条件说明 |
| VIZ-263 | ① `path` 字段只是半宽数组逗号拼接，既不是对称轮廓也不是可渲染路径（题面/评分点要求「对称展开成 path」）；② 数据全相同时 `std=0` → `bandwidth=0` → 密度分母为 0 得 NaN，全曲线失效 → bandwidth 加保底 `Math.max(..., 1e-6)`；`path` 改为真正的对称闭合 SVG 路径（`M` + 右半上行 + 左半下行 + `Z`），并保证左右同 x 处等宽反向 |
| VIZ-295 | ① `chart.el` 若为 div 默认不可聚焦，绑定其上的 `keydown` 永远收不到，键盘导航完全失效（题面要求「支持键盘在数据点间导航」）→ 缺 tabindex 时给宿主补 `tabindex="0"`；② 表格用 `innerHTML` 拼接且标题/系列名/数据值均未转义，数据含尖括号会破坏结构并可注入脚本 → 新增 `escapeHTML` 并对 caption、th、td 全部转义 |
| VIZ-301 | ① 题面明确「LOD 按相机距离切档」，实现按 `zoom` 参数切档（口径不一）→ 参数改为 `distance`，阈值 50/20 对应全量/抽样/网格聚合；② 防抖期内 `frame()` 直接 `return`，200ms 内完全不渲染、出现停帧 → 防抖期沿用当前 LOD 继续渲染，只是不切档，定时器回调到达后再切 |

## 3. 不改 / 台账滞后（3 条）

| 卡片 | 裁决 |
|---|---|
| WCN-983 | **不改维持**：台账指出「Solid 里自定义事件的真实绑定写法是 `on:ds-change` / `onDsChange`，卡片按自定义协议（react/solid 用 spec 的 prop 名）」。经读卡确认：题面第 ① 条已明确规定「solid: 事件名 `onChange` 同 react」，评分点亦写明「react/solid 用 spec 的 prop 名、vue 用 on+驼峰」。卡片实现严格遵循题面与评分点定义的**自定义协议**，与 Solid 生态的真实写法差异属于题面既定前提而非实现缺陷，且题面要求「不修改输入」、未知框架抛错等均已满足。维持。 |
| VIZ-269 | **不改维持**：台账质疑「比 fillRect 快 10 倍」是经验量级、未给基准条件。该表述位于**题面文字**（`题目：热力图——矩阵值 → 颜色 → ImageData 逐像素写入（比 fillRect 快 10 倍）`），是面试题给定的场景前提，不是卡片代码里的断言；代码实现（ImageData 直写、多段色标线性插值、NaN/缺值透明）与评分点完全一致，未复述也未依赖该经验数字。按「严格口径且与答文自洽」维持。 |
| VIZ-284 | **不改维持**：台账把「比 fillRect 快 10 倍」并列记到本卡，但经全文核对，VIZ-284 题面为「百万散点直接画点 GPU 也吃力（fillrate）——密度渲染」，**不含**「10 倍」字样，该质疑与本卡内容错位。代码实现（低分辨率网格密度累积 → 色标映射 → ImageData 写入 → 放大平滑）与题面/评分点自洽，无缺陷可修。维持。 |

## 4. 验证与提交

- **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g135.txt` → `touched 8 blocks 8 fails 0`。
- **实抽代码冒烟**：`NODE_OPTIONS= node /tmp/tg135.mjs` → `ALL OK (8 cards)`。从卡片代码块实抽执行，覆盖本批全部 8 张改动卡，逐卡断言要点：
  - WCN-980 aria-* 全集提取（含 aria-hidden/aria-describedby）、嵌套标签各自成节点且文本归属正确、服务端有 aria-label 客户端丢失记为差异、数量不一致单独记一条、非字符串入参按空串处理、属性顺序/空白差异忽略；
  - VIZ-221 改孙代只标脏孙代（祖先不脏）、**父已脏但后代被 update 清脏后再改父必须重新标脏后代**（本次修复的核心回归点）；
  - VIZ-223 正常命中 t 值正确、平行轴且原点恰在盒面上返回有限值、平行轴且原点越界返回 null；
  - VIZ-233 Linear/Log 的 scale+invert 往返、Band 的 scale+invert+越界钳制、Time 的分桶 scale 与桶起点 invert；
  - VIZ-251 瞬态错误经 L1 重试到第 3 次成功并上报 retry、持续失败降级到 lite、全级失败落到 placeholder 且逐级上报降级原因；
  - VIZ-263 path 为闭合 SVG 路径、左右同 x 等宽反向、数据全相同时不出现 NaN 且密度有限；
  - VIZ-295 宿主补 tabindex 可聚焦、数据与系列名转义后无原始尖括号、方向键移动焦点且边界不越界、aria-live 播报一次；
  - VIZ-301 防抖期不切档但继续渲染、防抖回调后切到近距离档、远距离切到全量档。
- 本批仅改动 g135 分配批次内的 8 张卡片文件，未触碰台账、组清单、其它批次卡片、其它编号报告与公共脚本。
- 未执行任何 git 写操作（`git add/commit/push/checkout/reset`），提交由主会话「前端1」统一串行完成。
