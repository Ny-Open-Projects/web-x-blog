# REPORT-P4-DOUBTS-128（g205）

## 范围与口径

- 批次：g205，45 张卡，全部位于 `21-数字孪生专题/`（`02-三维渲染与WebGPU/` 与 `04-大屏与数据图表/`）。
- 台账条目：6 条（VIZ-316 / VIZ-424 / VIZ-443 / VIZ-225·VIZ-372 / VIZ-358 / VIZ-231）。
- 处置口径同前批：真缺陷（答文与代码不一致 / 缺实现 / 边界错误 / 数值错值 / 口径自相矛盾）→ 修复；示意简化且答文自洽 → 不改；并发已修或超出本批 → 只记录。
- 判定方式：45 张全量实读 + 批量实抽执行探测（`/tmp/probe205.mjs`，全 45 张顶层执行 0 报错）+ 卡片代码实抽冒烟（`/tmp/tg205.mjs`）。

## 修复清单（8 张）

| 卡片 | 缺陷 | 修复 |
|---|---|---|
| VIZ-225 | 重力系数写 `0.98`，与同域卡 VIZ-372 粒子池的 `-9.8`（m/s²）口径不一致，且 `0.98` 是 9.8 的孤立错值（台账称「两张卡都写 0.98」有误：VIZ-372 本就是 `-9.8`） | 改 `p.vel.y -= 9.8 * dt;`，答文补「重力按世界单位取 9.8 m/s²」 |
| VIZ-228 | 捕获阶段循环 `i > 0` 漏掉 at-target，target 自己的 capture 监听永不触发，与答文「与 DOM 事件模型同构」不符 | 改 `i >= 0`（捕获：根 → target，含 at-target），答文补该语义 |
| VIZ-231 | 答文承诺「相机状态回放」，代码只把 `data.camera` 原样返回，没有写回相机/控制器 | 写回 `camera.position.fromArray(...)` / `controls.target.fromArray(...)` |
| VIZ-232 | `ChartPipeline` 从未初始化 `this.dirty`、也没有 `invalidate`，`render()` 首行即 TypeError | 补 `constructor() { this.dirty = new Set(); }` 与 `invalidate(layer)` |
| VIZ-237 | 答文承诺「双击还原」但无实现（`this.full` 存而未用）；`onChange` 无默认实现 | 补 `reset()` 回 `this.full`；构造补默认 `onChange = () => {}` |
| VIZ-238 | 内置 dark/light 主题都缺 `heatScale` → `continuous()` 拿不到色阶；答文 API 名（`seriesColor`/`continuousScale`）与代码不一致 | 两套主题补 `heatScale`；答文改为 `nextColor()` / `continuous(v, domain)` |
| VIZ-297 | `invalidate` 引用未声明的 `charts`（隐式全局，模块/严格模式下 ReferenceError） | 改为构造函数注入 `this.charts`，取用改 `this.charts.get(chartId)` |
| VIZ-358 | 答文「均匀网格：查询 O(1)」与代码的范围查询（O(覆盖格数)）不符 | 答文改为「点定位 O(1)（哈希查桶）、范围查询 O(覆盖格数)、构建快」 |

## 台账逐条裁定

| 台账条目 | 裁定 |
|---|---|
| VIZ-316「WebGPU 支持率 2026 约 85%」 | **不改**：属可查证的外部统计量，本轮无联网核对条件；卡片已标注为估计值，非代码/口径缺陷 |
| VIZ-424 `sceneSDF` 用 `max(abs(p)-b)`（L∞ 下界） | **不改**：球体追踪用 L∞ 距离场是安全下界（保守步进、不出错），只是收敛偏慢；台账判定正确 |
| VIZ-443 `loadR=2`/`unloadR=4` 瓦片单位与代码世界坐标比较 | **不改**：代码内 `dist2` 与半径比较用的是同一坐标空间（瓦片索引坐标），口径自身一致；属示意简化 |
| VIZ-225 / VIZ-372 重力 `0.98` | **部分修**：台账把两张卡并论有误——VIZ-372 是 `-9.8`（正确，不改）；VIZ-225 的 `0.98` 是孤立错值，已修为 `9.8`（见修复清单） |
| VIZ-358「查询 O(1)」 | **修**：见修复清单（答文口径补齐） |
| VIZ-231 `restoreScene` 不真正回放相机 | **修**：见修复清单（补写回相机/控制器） |

## 不改清单（35 张）

VIZ-316 / VIZ-343 / VIZ-369 / VIZ-372 / VIZ-424 / VIZ-443 / VIZ-467 / VIZ-247 / VIZ-337 / VIZ-349 / VIZ-350 / VIZ-240 / VIZ-242 / VIZ-245 / VIZ-246 / VIZ-248 / VIZ-249 / VIZ-250 / VIZ-252 / VIZ-253 / VIZ-255 / VIZ-257 / VIZ-258 / VIZ-262 / VIZ-265 / VIZ-273 / VIZ-277 / VIZ-279 / VIZ-281 / VIZ-286 / VIZ-287 / VIZ-289 / VIZ-294 / VIZ-310 / VIZ-311 / VIZ-313

另：**VIZ-288** 单列说明——初判「步进条件 `i++ < steps.length - 1` 跳过最后一步」并已改，冒烟反证 `i++` 后置自增在比较表达式中取**自增前**的值，`i++ < steps.length - 1` 恰好走完全部 N 步（第 k 次点击显示 `steps[k]`，第 N 次收尾）；我的改动反而会越界取 `steps[N]`，**已整体回退**（`/tmp/fixp4_g205b.py`）。当前工作区该卡另有并发修复（`bubble?.remove()`、`let i = 0, bubble`、`steps[i]`），非本会话所改，保留未动。

## 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g205.txt` → `touched 8 blocks 8 fails 0`
- 实抽冒烟：`NODE_OPTIONS= node /tmp/tg205.mjs` → `ALL OK (9 cards)`（覆盖 VIZ-225/228/231/232/237/238/288/297/358）
- 跨卡引用扫描：全组 14 处 `XXX-nnn` 引用均指向现存卡片，0 悬空
