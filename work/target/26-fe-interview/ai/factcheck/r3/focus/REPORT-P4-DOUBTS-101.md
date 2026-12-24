# REPORT-P4-DOUBTS-101：P4 存疑逐条裁决 第一百零一批（g178）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g178 共 **2 条**存疑（EXT 2 张 PER-103、PER-1078；本组题面），均位于 `05-性能与安全/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 0 张；不改维持 2 条**（PER-103、PER-1078 为外部依赖离线不可用；题面复扫无悬空引用、无尾部章节残留、破折号属全库规范）。无台账滞后。
- 本批无修改文件，`/tmp/touched_g178.txt` 为空，按 SOP 跳过局部语法校验（与 g144 同例）；实抽冒烟覆盖 2 张 EXT 卡代码块与组内引用复扫，`ALL OK`。

## 2. 修复清单

无（本批无修复）。

## 3. 不改维持（2 条）

| 卡片 | 裁决理由 |
|---|---|
| PER-103 | **EXT，不改**：依赖 `rrweb`、`pako-lib` 离线不可用；卡片本身无误。用桩核对 `record` 配置（`maskAllInputs: true`、`blockSelector: '#payment-form'`、`maskTextSelector`）与错误触发式上报（600 条缓冲只上报最近 500 条并清空）均自洽 |
| PER-1078 | **EXT，不改**：依赖 `dompurify` 离线不可用；卡片本身无误。用桩核对 `uponSanitizeAttribute` 钩子：style 值级白名单（`color: #fff;` / `font-size: 12px;` 放行，`background: url(...)` 拒绝），href/src 协议白名单（`https:` / 站内路径 / `mailto:` 放行，`javascript:` 拒绝），`ALLOW_DATA_ATTR: false` 配置在位 |
| 本组题面 | 复扫组内 45 张卡：无悬空跨卡引用（`SHA-256` 为算法名非卡号）、无尾部章节残留；题面破折号属全库排版规范，留待全库统一处理，不改 |

## 4. 验证

- 局部语法校验：本批无修改文件，未跑 `scoped_check.js`（0 touched）。
- 实抽代码冒烟（`/tmp/tg178.mjs`，从卡片实抽代码块执行，注入 rrweb/pako/DOMPurify 桩）：
  - PER-103：录制配置生效、环形缓冲 2000 上限、error 事件触发后 `sendBeacon('/api/replay', gzip(最近 500 条))` 并清空。
  - PER-1078：style 值白名单与 href/src 协议校验各边界用例通过。
  - refs-scan：遍历 active 库（排除 `_archive-20261123` 与 `ai`）核对组内 45 张卡编号引用与章节标题，悬空 0、残留 0。
- 结果：`ALL OK (3 groups: PER-103, PER-1078, refs-scan)`。
- 本批未改任何卡片文件，仅新增本报告；未执行任何 git 写操作，未跑全库扫描。
