# REPORT-P4-DOUBTS-91：P4 存疑逐条裁决 第九十一批（g168）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g168 共 **8 条**存疑（9 张 MP 宿主卡、R19-005、R19-045/046/050/059、MP-323、R19-056、无 import 行 React 演示卡、R19-028、本组题面），均位于 `02-框架与业务/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 5 张**（R19-028、MP-354、R19-015、R19-030、R19-056）；**不改/已处理 7 条**（9 张 MP 宿主卡、R19-005、R19-045/046/050/059、R19-056 合块示意、无 import 行演示卡、MP-323 占位口径、本组题面）；其中 R19-020/022/033/039 的 import 行已在此前处理（复核存在）。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 5 blocks 5 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg168.mjs`，JSX 块 esbuild 转译 + React stub），`ALL OK`。

## 2. 修复清单（5 张）

| 卡片 | 修复点 |
|---|---|
| R19-028 | 答写「startTransition 里必须同步调用 setState」与 React 19 不符（R19-001 示例即 `startTransition(async () => { await ... })`）→ 改为「通常同步调用 setState；React 19 起也支持传入 async 函数（构成 Action，见 R19-001）」 |
| MP-354 | 三处引用指向仅存在于 `_archive-20261123` 的归档卡（active 库不存在）→ 去编号保留语义：`页面工厂（MP-352）`→`页面工厂`、`组件 Behavior（MP-307 模式）`→`组件 Behavior 模式`、`同一 schema（FRP-334 协议）`→`同一 schema 协议` |
| R19-015 | 代码块后残留下一章标题 `---` + `## 第三章 Hooks 全家桶（R19-016 ~ R19-030）` → 删除 |
| R19-030 | 代码块后残留下一章标题 `---` + `## 第四章 自定义 Hook 受控非受控与列表 key（R19-031 ~ R19-036）` → 删除 |
| R19-056 | 代码块后残留下一章标题 `---` + `## 第九章 React Testing Library 测试（R19-057 ~ R19-060）` → 删除（同时消除指向归档卡 R19-057 的悬空引用） |

## 3. 不改 / 已处理（7 条）

| 卡片 | 裁决 |
|---|---|
| MP-177、315、353、188、197、325、354、308、329（9 张） | **环境限制，不改**：实跑器 Node vm 没有小程序宿主 `Page` / `App` / `wx` 全局，记 ERR 属宿主限制；代码块经 esbuild 语法转译全部通过，断言已用自备 Page/App/wx 替身核对 |
| R19-005 | **工具限制，不改**：实跑器 react 替身缺 React 19 `cache` API；卡片写法与 React 文档一致（`use` + `cache` + `Suspense`），断言已用自备替身核对 cache 只调一次、两次渲染同一 Promise |
| R19-045、046、050、059 | **外部依赖，不改**：zustand / RTK + react-redux / react-router-dom / @testing-library/react + vitest 均为 EXT；断言已全部替身化核对 |
| MP-323 | **已处理/口径保留**：`where({ _openid: '{openid}' })` 的 `{openid}` 占位沿用原文，云开发客户端查询主要靠集合权限「仅创建者可读写」自动隔离；按原意保留不改 |
| R19-056（合块示意） | **示意可接受**：一个代码块混了 `app/dashboard/loading.jsx` 与页面组件 `Dashboard`，`Suspense` / 骨架组件未 import 属示意；断言已用桩核对 loading 文案与两个独立 Suspense 边界 |
| 无 import 行 React 演示卡（R19-001、016、018、023、028、034、049） | **示意风格，不改**：整块无 import、hooks 直接作自由标识符按既定口径保留；R19-020/022/033/039 的 import 行缺失/错误已在此前修复，本次复核 `from 'react'` / `from 'react-dom'` 均在 |
| 本组题面 | 破折号 12 张属全库排版规范留待统一处理；悬空跨卡引用复扫仅 MP-354 的 3 处（已清理）与 R19-056 的章节标题 R19-057（随尾部残留清除），现 active 库内本组 45 张卡悬空引用为 0 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g168.txt` → `touched 5 blocks 5 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg168.mjs`）：
  - R19-028：旧口径已清、新口径存在，JSX 块（useState/useTransition stub）转译执行通过，并确认 R19-001 async Transition 示例仍在。
  - MP-354：MP-352/MP-307/FRP-334 引用已清，JS 块以 App/wx/tracker stub 执行，两处 App 注册（onHide/onLaunch）均触发。
  - R19-015 / R19-030 / R19-056：尾部章节标题与分隔线已删、结尾为代码块围栏，JSX 块转译执行通过，R19-057 已清除。
  - nochange-check：R19-020/022/033/039 import 存在；9 张 MP 宿主卡代码块 esbuild 语法转译全部通过。
- 结果：`ALL OK (4 groups: R19-028, MP-354, tail-headings, nochange-check)`。
- 本批只改上述 5 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
