# REPORT-P4-DOUBTS-20：P4 存疑逐条裁决 第十九批（g097）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g097 的 `P4-未标注需人工读` 共 **17 条**（末条 `DP-069/073/075` 覆盖 3 张卡），对应 **19 张卡**（ARC 9 + DP 10）。
- 逐条读卡裁决：**确定缺陷修复：19 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 15 张核心卡，全部通过；过程中发现并修正了 3 个新引入/既存缺陷：ARC-834 `assignChecker` 跨卡缺失、ARC-844 组合规则未与单规则分流导致 `no adapter for undefined`、ARC-844 组合求值误调用未声明的私有方法。

## 2. 修复清单（19 张）

| 卡片 | 修复点 |
|---|---|
| ARC-809 | dev 有 prod 无的 warning 对所有 env 循环误报、secret 正则只匹配值前缀 → 仅 prod 对比且文案准确，明文密钥正则覆盖值任意位置 |
| ARC-818 | `perfSensitive` 只入清单不加权、历史相似仅按两维 → 加 1 分权重，历史按多维特征签名匹配 |
| ARC-820 | `all-ready` 分支不校验 platform 是否存在、`#publish` 无日历联动 → 未知端一律不可见，发布时触发 `checkCalendar` |
| ARC-826 | 偶数中位数偏右、0 基线 pctChange 除零、显著性仅 n≥20 → 两中间均值、0 基线防除零，Welch t 方差门槛 |
| ARC-834 | 历史教训只强化已有项、slim 不真移除、`assignChecker` 跨卡 → 高频/新教训均可注入，`slim` 真删历史项，补自包含 `assignChecker` |
| ARC-839 | `migrationPlan` 数组 `includes(key)` 格式脆弱、mermaid 仅画新增边 → 兼容字符串/`{from,to}` 两种计划项，mermaid 输出四类变化 |
| ARC-842 | `bindChildNavigation` 重复叠包装、前缀取 Map 首个 → 绑定幂等 `#bound`，最长前缀优先，404 分支也更新 `#prevPrefix` |
| ARC-844 | op 仅 `<`/`<=`、其余走 `>`、无 AND/OR 组合 → 完整 6 种比较符表，单/组合规则分流与 `combinator` 支持 |
| ARC-846 | `l3=0` 被标单点、升级历史被覆盖 → `l3===1 && total>0` 才算单点，新增 `#history` 与 `growthHistory()` |
| DP-033 | 嵌套 effect 单槽 `activeEffect`、`old !== value` 对 NaN → effect 栈恢复父槽，`Object.is` 同比NaN |
| DP-038 | scroll 无 rAF 节流 → 加 `requestAnimationFrame` 合帧更新 |
| DP-051 | `required` 对 false/0 放行语义不清 → 注释明确非空语义并补 `requiredTrue` 规则 |
| DP-060 | `init` 二次调用重复 append canvas、`destroy` 不解绑 → `_initialized` 防重入，`destroy` 调 `unbindEvents` 并复位 |
| DP-061 | `Select.value` 未初始化、`Button` 无初始 disabled → 构造期设 `value=''`、`enabled=false` |
| DP-064 | `yield a, [a,b]=...` 逗号表达式可读性差、Range 缺 return → 拆行，补 `return()` 清理钩子 |
| DP-065 | `enter` 中 `replaceWith` 后继续遍历旧节点、注释含糊 → 检测替换后退出本节点，注释修正为 3 个 Identifier |
| DP-069 | `withData` 的 `useEffect([])` props 变化不重取 → 依赖 props 值并加 alive 清理 |
| DP-073 | `useFetch` 的 `refetch` 外部无法 abort → 支持传入 `AbortController` |
| DP-075 | `updateIn` 不支持 Map/Set → Map 浅复制路径更新、Set 返回新集合 |

## 3. 不改/维持通过

- 本批 17 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 19 张卡 + 本报告，未带入工作区其他未提交改动。
