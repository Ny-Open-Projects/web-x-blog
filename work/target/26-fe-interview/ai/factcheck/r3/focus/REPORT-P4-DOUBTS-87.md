# REPORT-P4-DOUBTS-87：P4 存疑逐条裁决 第五十八批（g164）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g164 共 **13 条**存疑（WEB-114/130、WEB-017、WEB-023、TS-197、TS-195、TS-196、WEB-127、WEB-150、WEB-129、WEB-020、WEB-144、本组题面与章节残留），主要位于 `01-语言与基础/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 8 张**（WEB-020、WEB-150、WEB-023、TS-195、TS-196、TS-197、WEB-127、WEB-129，其中代码修复 2 张、文本对齐 6 张）；**不改维持 4 条**；**工具限制确认 1 条**。无台账滞后。
- 本批只做局部语法校验与实抽冒烟，全库复扫由主会话统一执行。

## 2. 修复清单（8 张）

| 卡片 | 修复点 |
|---|---|
| WEB-020 | 429 退避重试与 401 刷新重放均无次数上限（服务端一直回 429 会无限重试）→ `request` 增加内部计数 `_retried`，`>=3` 直接拒绝（`重试次数超限`），401 与 429 重试路径均递增计数；答文 429 条目同步补「重试要有上限」口径 |
| WEB-150 | `new Uint8Array(serverOptions.challenge)`：服务端下发的 challenge 若是 base64url 字符串，会得到零填充缓冲（随机数全错）→ 新增 `b64urlToBytes`（base64url 解码；已是 ArrayBuffer/TypedArray 直接用），注册与登录两处 challenge 均改用；答文「编码/解码工具函数必配」口径由此落地 |
| WEB-023 | 条款号核正：「携带 If-None-Match 时必须忽略 If-Modified-Since」在 RFC 9110 **§13.1.3**（If-Modified-Since 节），卡内写 §13.1.2（§13.1.2 是 If-None-Match 节）→ 答句与代码注释两处改为 §13.1.3 |
| TS-195 | 答句「占位符位置保留原参数类型」与实现不符：占位符位置是空位（Ph），等后续调用把实参补进去，存的不是原参数类型 → 答句改为「已传参数逐位填进空位、占位符跳过留给后续调用补位（逐位合并）」 |
| TS-196 | 代码已改成两步调用（TS 不支持只显式给一部分类型实参），答面没提 → 泛型约束条目补「TS 不支持只显式给一部分类型实参，表类型与字段元组拆成两步调用」 |
| TS-197 | `D2` 注释「true 被判等剔除」归因不准：boolean 与 true 在类型层面本就归并为 boolean，去重逻辑未参与（结果正确）→ 注释改为如实说明 |
| WEB-127 | 答文「`Dest: document` 且 `Site: cross-site` 的嵌套请求拒绝（防嵌入）」错误（嵌套导航的 Dest 是 iframe/embed/object，Dest 为 document 的是顶层导航）；代码已按实际改 → 答文改为「`Dest: iframe/embed/object` 且 `Site: cross-site` 的嵌套请求拒绝（防嵌入/点击劫持——Dest 为 document 的是顶层导航，不能拒）」 |
| WEB-129 | 答「Worker 中没有 `requestAnimationFrame`」说法不完整：Worker 全局确实没有，但 OffscreenCanvas 实例自带 `canvas.requestAnimationFrame` → 答句补全该能力（保留 setTimeout/主线程 rAF 通知两个替代路径） |

## 3. 不改维持（4 条）

| 条目 | 裁决理由 |
|---|---|
| WEB-114/130 | 实跑器记 ERR 属工具限制（RTCPeerConnection 替身无 createOffer、navigator.gpu 故意 undefined），代码在浏览器里成立；两卡均已在上轮用自备替身核对过。维持 |
| WEB-017 | 代码块后游离的「307」一行属章节残留，归收尾统一清理。维持 |
| WEB-144 | `process.env.JWT_SECRET` 未配时 `jwt.sign` 抛错属部署前提（环境变量必须配置），非代码缺陷。维持 |
| 本组题面/残留 | 破折号 8 张为润色项；residue.py 报的 4 处「悬空引用」（WEB-011→AES-256 等）是算法名被误认成卡号，非真引用；8 张卡代码块后的章节标题归收尾统一清理。维持 |

## 4. 验证

- 局部语法校验：`scoped_check.js /tmp/touched_g164.txt` → `touched 8 blocks 8 fails 0`。
- 实抽代码冒烟（`/tmp/tg164.mjs`）：`g164 ALL OK`。要点：WEB-020 服务端持续 429 时共 fetch 3 次（首次 + 2 次退避重试）后第 4 次进入直接拒绝，不再无限；WEB-150 base64url 字符串 'QUJDRA' 解码为 [0x41,0x42,0x43,0x44]（'ABCD'，非零填充）、二进制 Uint8Array 形态直接透传、register/login 上报路径正确；TS-195/196/197 类型代码 esbuild 转换通过。
- WEB-023/127/129 及 TS-195/196 文本对齐（WEB-023 代码不变、注释同步条款号）。
- 全库复扫由主会话统一执行（本报告不含）。
