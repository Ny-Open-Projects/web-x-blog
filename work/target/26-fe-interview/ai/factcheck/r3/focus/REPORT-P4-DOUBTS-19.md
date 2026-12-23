# REPORT-P4-DOUBTS-19：P4 存疑逐条裁决 第十八批（g096）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g096 的 `P4-未标注需人工读` 共 **24 条**，全部为 `07-架构与设计` 目录下的 ARC 笔试题卡。
- 逐条读卡裁决：**确定缺陷修复：24 张卡**，无维持通过项。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证采用**从卡片实抽 JavaScript 代码块执行**的方式，覆盖 12 张核心卡，全部通过；过程中发现并修正了 2 个新引入缺陷：ARC-331 已有具名导入未合并、ARC-402 并行钩子同步抛错绕过 `Promise.allSettled`。

## 2. 修复清单（24 张）

| 卡片 | 修复点 |
|---|---|
| ARC-324 | `--theme-transition` 样式侧无约定、SSR/客户端 `join` 分隔符不一致 → 抽 `serializeVars` 统一序列化，注入 `:root{--theme-transition:none}[data-theme-ready]{transition:var(--theme-transition, none)}` |
| ARC-329 | 懒加载失败仍 `setInner(next)` 展开空 children、直接 mutate `props.data` → 失败回退展开状态保留重试入口，加载结果存本地 `loaded` Map |
| ARC-331 | 去重正则对 `ElButton`/`ElButtonGroup` 前缀误判、未处理 `import { default as X }` → 精确解析已有具名导入并合并注入，样式路径映射驱动 |
| ARC-335 | top/bottom 复用 `width` 当 height、RTL 后尺寸判定绕 → 新增独立 `height` 参数，按翻转后的 `flip` 判定方向 |
| ARC-339 | value 不在 options 时 `indexOf=-1` 步进错位、onSubmit 双调 parse → 非法值回退首/末项，单次解析校验并确认在 options 内 |
| ARC-345 | `aria-checked` 仅整星、onKey 用 `value` 致 hover 中按键跳变 → 半星用 `'mixed'`，键盘基于 `display` 并清 hover |
| ARC-346 | 旋转后单次 `strokeText` 裁出画布、卸载未清 `backgroundImage` → 按 gap 平铺覆盖旋转全幅，清理时清空水印背景 |
| ARC-348 | `el?.scrollTo ? ...` 冗余判断（元素总有 scrollTo）→ 直接 `if (el) window.scrollTo(...)` |
| ARC-350 | 仅 `onPointerDown` 无拖拽跟手、hue 含 360 与 0 同色 → `setPointerCapture` + `pointermove(buttons&1)` 跟手，range `0..359` 并取模 |
| ARC-371 | 「页面隐藏休眠」无实现 → `visibilitychange` 设 `sleeping` 并排队新调用，回前台补发；保留 COOP/COEP 的 SAB 说明 |
| ARC-402 | `tapParallel` errors 丢 plugin 名、并行共享可写 ctx → 只读冻结 ctx 快照，`Promise.resolve().then` 隔离同步抛错，错误带 `{plugin,error}` |
| ARC-403 | 31 进制哈希均匀性、region 缺失时 percent 仍命中 → FNV-1a 稳定分桶，`m.region != null` 显式判断缺失 |
| ARC-404 | 重试 timer 与定时 flush 并发、`#retry` 全局共享 → 加 `#flushing` 互斥与按批 `retry` 计数，回队不丢序 |
| ARC-405 | hover 重复叠加 timer、rIC 无 Safari 降级 → `#hoverTimers` 清旧 timer，`requestIdleCallback` 降级 + `maxIdleRounds` 上限 |
| ARC-406 | hash 碰撞混组、贪婪跨引号归一化 → `hash:key` 联合分组，非贪婪同引号 `(["'])(?:(?!\1).)*\1` |
| ARC-408 | `#version=0` 导致首配置 `version=0` 不生效 → 初值改 `-1` |
| ARC-409 | 仅相对导入、alias/@ 未支持 → 增加 `ALIAS={'@':'src'}` 与 `@/` 路径解析 |
| ARC-410 | 链式比较可读性差、`{...config}` 混入自定义字段、重放无上限 → `e.name !== 'AbortError'`、解构仅透传 fetch init、`replay >= 2` 上限 |
| ARC-792 | 敏感性仅 +20%、`scoreAll/rankOf` 为 stub → 实现两函数并做 ±20% 双向扰动 |
| ARC-795 | `markDone`/增量 git diff 无实现 → 实现持久化 `markDone` 与 `changedFiles` 增量过滤 |
| ARC-799 | 空 metrics 除以 0 得 NaN、coverage 未 clamp 下限 → 空集记 0、总分防 `totalW=0`，coverage clamp `[0,100]` |
| ARC-801 | 缺口文案 `current[k]` 缺失显示 `有 undefined` → 兜底 `current[k] ?? 0` |
| ARC-804 | 空 deps 总分 NaN、vulnerabilities 固定结构、深层依赖无行动 → 空集 100、漏洞字段兜底、depth>3 补行动建议 |
| ARC-805 | 页面粒度预算与带期限豁免无实现 → `pageBudgets[output.page]` 覆盖、`whitelist` 支持 `expiresAt` 过滤 |

## 3. 不改/维持通过

- 本批 24 条均有可落地改动，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 从卡片实抽代码执行冒烟：`ALL OK`。
- 精确提交本批 24 张卡 + 本报告，未带入工作区其他未提交改动。
