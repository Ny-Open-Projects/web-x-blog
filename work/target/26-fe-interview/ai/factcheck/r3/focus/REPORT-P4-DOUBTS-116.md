# REPORT-P4-DOUBTS-116：P4 存疑逐条裁决 第一百一十六批（g193）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g193 共 **2 条**存疑（EXT 3 张 AV-140 / AV-202 / AV-206；本组题面），位于 `09-垂直方向/` 及 `07-架构与设计/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 2 张**（AV-140 清理悬空引用、AV-206 清理编辑残留句）；**不改 2 条**（AV-140 的 js-md5 / AV-202、AV-206 的 getUserMedia 属 EXT 离线依赖，卡片逻辑无误；题面破折号属全库规范）。无台账滞后。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 2 blocks 2 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg193.mjs`，js-md5 / getUserMedia 桩），覆盖 AV-140、AV-206、AV-202 与组内引用复扫，`ALL OK`。

## 2. 修复清单（2 张）

| 卡片 | 修复点 |
|---|---|
| AV-140 | 答文「真防泄漏靠水印溯源（AV-144）」指向仅存在于 `_archive-20261123` 的归档卡 AV-144 → 去掉编号保留语义：「真防泄漏靠水印溯源。」 |
| AV-206 | 答的第一条末尾编辑残留「……getUserMedia constraints 控制，这一点展开说。」是没写完的句子 → 改为「……getUserMedia constraints 控制。」 |

## 3. 不改 / 已处理（2 条）

| 卡片 | 裁决理由 |
|---|---|
| AV-140 / AV-202 / AV-206（EXT 部分） | **EXT，不改**：`js-md5`、`getUserMedia` 离线不可用；卡片本身逻辑无误。AV-140 签名串 `${uri}-${ts}-${rand}-0-${key}` 与 CDN 验签约定一致、403 `auth-expired` 才静默续签；AV-202 `sendEncodings` 低/中/高三层 rid 与 `scaleResolutionDownBy` 4/2/1 正确；AV-206 AEC/NS/AGC 约束与 `getSettings()` 生效值检测正确 |
| 本组题面 | 破折号属全库排版规范留待统一处理；复扫组内 45 张卡：悬空引用仅 AV-140 → AV-144 一处（已清理），无尾部章节残留 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g193.txt` → `touched 2 blocks 2 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg193.mjs`）：
  - AV-140：AV-144 引用已清、替换句存在；TS 块以 md5/player 桩执行，403 auth-expired 触发续签并 `reload(fresh, { seekTo: 12 })`，URL 符合 `auth_key=ts-rand-0-hash` 格式，非 403 不续签。
  - AV-206：编辑残留已清、完整句存在；JS 块以 getUserMedia 桩执行，约束参数正确传递，AEC 生效时不告警、降级关闭时提示佩戴耳机。
  - AV-202：JS 块以 getUserMedia/pc 桩执行，`sendonly` 与三层 `sendEncodings`（low/mid/high、4/2/undefined）正确。
  - refs-scan：遍历 active 库（排除 `_archive-20261123` 与 `ai`）核对组内 45 张卡编号引用与章节标题，悬空 0、残留 0。
- 结果：`ALL OK (4 groups: AV-140, AV-206, AV-202, refs-scan)`。
- 本批只改上述 2 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
