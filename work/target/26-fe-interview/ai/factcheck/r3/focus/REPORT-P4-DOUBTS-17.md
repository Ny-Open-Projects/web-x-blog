# REPORT-P4-DOUBTS-17：P4 存疑逐条裁决 第十六批（g094）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g094 的 `P4-未标注需人工读` 共 **25 条**，全部为 `06-算法与手写` 目录下的 HW 手写代码卡（画布/图形/白板/导入导出/插件架构）。
- 逐条读卡裁决：**确定缺陷修复：25 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 15 张核心卡，全部通过；过程中发现并修正了 2 个新引入缺陷：HW-345 自身边缘/中心未叠加拖拽位移、HW-349 `bezierLength` 被 span 替换吞掉（已补回并同步 to de Casteljau 采样）。

## 2. 修复清单（25 张）

| 卡片 | 修复点 |
|---|---|
| HW-340 | `satisfies` 前缀匹配非 semver（`1.2` 命中 `1.20`、`^1.2.3` 拒 `1.3.0`）、`topoSort` 无环检测 → 实现 `^`/`~`/精确版本语义，三色 DFS 检环；`report` 改注入 `onError` |
| HW-341 | `mergeBoxes` 仅合并 x 排序相邻盒漏 y 链式、`expandBox` 固定 pad、`render` 中 `renderAll` 不可达 → 迭代不动点合并所有相交脏盒，pad 由节点 `blur/pad` 决定，移除不可达分支 |
| HW-342 | `SceneNode` 默认无 w/h、`invalidate` 只向下传播 → 默认 `w:0,h:0`；失效沿父链向上传播并向下标脏 |
| HW-345 | 对齐只比原点值、网格与对齐阈值混用 → 自身边缘/中心按候选位置（叠加拖拽位移）与对端三候选比对，对齐基于未网格化坐标 |
| HW-347 | wheel `k` 固定 1.1/0.9 与 deltaY 幅度无关、resize 声明无实现 → `k=exp(-clamp(deltaY)*0.002)` 连续缩放，新增 `resize(oldW,oldH,newW,newH)` 保持中心世界坐标 |
| HW-348 | `hitRotated` 假定有 w/h 绕中心、rect 不考虑描边外扩 → 按 circle/poly/rect 类型求旋转中心，矩形命中按 `strokeWidth/2` 外扩 |
| HW-349 | 固定 step 下限 0.005 仍可能超 `tol*4` → 改 de Casteljau 二分 + 控制点到弦平坦度递归采样，`bezierLength` 复用同一采样 |
| HW-350 | `anchorOf` 用目标左上角、段完全在盒内漏判、只绕首个 blocker → 参照目标中心，端点内含判定，每轮遍历所有 blocker |
| HW-354 | 「淡出」实为直接删除、渲染函数跨卡 → 超时后按帧降低 `fade` 渐隐至 0 再删，渲染改 `renderCursor?.(..., fade)` 注入 |
| HW-355 | `structuredClone` 遇 draw 函数抛 DataCloneError、`saveAsTemplate` 冗余 → 克隆失败回退递归拷贝（函数按引用），模板存剥离后 style，缩略图对纯数据模板兜底 |
| HW-358 | 粗筛后仍线性扫全量 nodes、LOD 仅传参 → 只遍历 `grid.query` 命中的 id（Map 定位），节点未实现 `draw` 时渲染器 `drawNodeLOD` 兜底 LOD |
| HW-359 | 无 rAF 视口同步、反向缩放布局占位不回传 → 新增 `start(onLayout)` 按视口签名每帧同步，同步时 `onLayout` 回传视觉宽高 |
| HW-361 | 重复边按节点对过严、hasCycle 未滤悬空边、allowCycle 无环警告 → 端口级去重，`hasCycle` 过滤端点不存在边，allowCycle 时边标 `warning:'cycle'` |
| HW-362 | fp 不存在时 `fp.type` 抛错、previewLine 结构不符 → 源端口守卫，预览线改 `[起点, 终点]` 坐标 |
| HW-364 | 先下推再 compact 把被推卡片拉回互搏、target 未入 items → 先落位 target 再下推并让 target 参与碰撞，`compact(lockedId)` 锁定拖拽目标 |
| HW-365 | 仅挡同源回传、编程式 setViewport 仍可 A→B→A、filter 无撤销 → 广播期任意重入一律拦截 + try/finally 复位，新增 `undoFilter()` 保存/恢复原过滤状态 |
| HW-368 | fuzzy 未小写、点号后空串也触发与「2 字符起」冲突 → 统一 2 字符阈值，fuzzyMatch/fuzzyScore 统一小写 |
| HW-370 | 比较器非法、fuzzy 未小写、`lastIndexOf('/'+query)` 空 query 误删 → 前缀优先 + 字典序稳定排序，小写 fuzzy，记录 `slashPos` 精确删除 `/cmd` |
| HW-371 | 左右逃逸返 null、table.cols/rows 双源、cellCursor offset 恒 0 → 返回 `{escape:'left'/'right'}`，列数由 cells 推导，offset 透传 |
| HW-375 | freehand 阈值 x 用 c.width 各向异性、归一化基准 naturalWidth 与 denorm c.width 不一致 → 统一以图片自然尺寸为基准，抽稀按自然像素 3px 各向同性距离 |
| HW-376 | normalizeRange 占位 `{0,0,1,1}`、跨页只判 anchorNode → 按 `getClientRects()` 相对文本层计算归一化区间，跨页按 `range.intersectsNode(layer)` 判定 |
| HW-380 | 聚类键取首个命中值随插入序漂移、margin auto/负值混入、不含背景色 → 排序分组取下界锚点，过滤非正 margin/gap，背景色纳入色板 |
| HW-382 | 空数据 sheetCount=0、writeBuffer 非流式却称流式、样式逐格重建 → 空数据保表头 Sheet1，按列缓存样式，新增 `stream` 参数走真流式 |
| HW-383 | inlineMarks 固定 `{0,1}` 占位、p/div 嵌套重复入块 → 按文本节点真实偏移计算 marks，已成块不再向下 walk |
| HW-385 | `owner: this.current` 未定义、disable 仅清 keys、disposers 依赖 `__disposers` → 注册期设 `currentPlugin` 与 `onDispose` 沙箱通道，disable 注销全部扩展点（toolbar/blocks/serializers/keys） |

## 3. 不改/维持通过

- 本批 25 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 25 张卡 + 本报告，未带入工作区其他未提交改动。
