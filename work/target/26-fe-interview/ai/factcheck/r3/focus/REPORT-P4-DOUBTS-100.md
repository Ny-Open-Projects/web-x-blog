# REPORT-P4-DOUBTS-100：P4 存疑逐条裁决 并行批 g177（前端1）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g177 共 **3 条**存疑行：1 条单卡权限限制（PER-090，PERM）、1 条 7 张卡外部依赖汇总（EXT）、1 条全局题面备注；组内 45 张卡（`05-性能与安全/`）。
- 逐条读卡裁决：**修复 0 张**，**不改维持 3 条**。
- 本批无 touched 文件（0 修复），局部语法校验跳过；对 PER-090 做了复读核验。

## 2. 修复清单

无（本批无修复）。

## 3. 不改维持（3 条）

| 条目 | 裁决理由 |
|---|---|
| PER-090（PERM） | 用 `fs.readFileSync('key.pem')` 读证书被沙箱禁止（PERM）；这是权限限制不是卡片错误，代码按 Node HTTP/2 原生 `createSecureServer` + `stream.respond({':status': 103, link})` 写法成立，源码核对 103 先行、200 后发、hint 值为 `preload/preconnect` 且带 `fetchpriority`/`crossorigin`。维持 |
| EXT 7 张 | `reselect`、`postcss`、`source-map`、`web-vitals/attribution`、`dompurify`、`fetch` 离线垫片、`jsonwebtoken` 离线不可用；台账说明断言全部走源码核对。属外部依赖缺失而非卡片缺陷。维持 |
| 本组题面 | 破折号与跨卡引用属原文/全局索引，归收尾链接终验。记录备查 |

## 4. 验证

- 局部语法校验：本批无修改文件，未跑 scoped_check（0 touched）。
- 卡片复读核验：PER-090 的 103 Early Hints 语义（先 103 再 200、hint 建议非承诺）与答文一致。
- 全库复扫由主会话统一执行（本报告不含）。
