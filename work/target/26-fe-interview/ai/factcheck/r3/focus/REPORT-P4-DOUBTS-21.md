# REPORT-P4-DOUBTS-21：P4 存疑逐条裁决 第二十批（g098）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g098 的 `P4-未标注需人工读` 共 **6 条**，全部为 `07-架构与设计` 目录的 DP 设计模式题卡。
- 逐条读卡裁决：**确定缺陷修复：4 张卡**；**误报/不改：2 条**（DP-081 Mixin 陷阱、DP-105 DI 重构，均为概念与示意正确，无代码级缺陷）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 3 张核心卡，全部通过。

## 2. 修复清单（4 张）

| 卡片 | 修复点 |
|---|---|
| DP-078 | 默认 `memoize` resolver 用 `JSON.stringify` 对循环引用抛错、大对象序列化成本高 → 默认按首个对象参数引用 + 剩余参数分桶（WeakMap + Map + Symbol key），自定义 resolver 仍可覆盖 |
| DP-139 | `emit` 用 `reduce` 无短路、插件 `before-command` 返回的新对象被 `runCommand` 忽略致 AOP 不生效 → 改 for 循环支持短路与中断，`runCommand` 使用 `emit` 返回结果中的 `payload` |
| DP-141 | `Demo2` 直接给函数组件传 ref 仅在 React 19 成立，未注明版本前提 → `Input` 改 `React.forwardRef` 兼容 React ≤18 与 19 并透传 `ref` |
| DP-159 | `mount` 命中缓存即复用但未调 `activate` 恢复状态、`activate` 无空项守卫 → 命中时自动 `hit.activate?.(hit.state)`，`activate` 加 `if (entry)` 守卫 |

## 3. 误报/不改（2 条）

- `DP-081`（Mixin 陷阱）：`Object.assign` 演示与 Vue2/Vue3 合并策略对比叙述准确，无代码级问题。
- `DP-105`（DI 重构）：组合根收口 `window.GLOBAL_CONFIG` 正确、`GET` 带 `body: undefined` 无害，单例与可 new 并存叙述清晰。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 4 张卡 + 本报告，未带入工作区其他未提交改动。
