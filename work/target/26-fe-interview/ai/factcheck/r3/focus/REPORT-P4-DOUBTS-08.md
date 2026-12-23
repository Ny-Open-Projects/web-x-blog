# REPORT-P4-DOUBTS-08：P4 存疑逐条裁决 第七批（g079~g080）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g079~g080 的 `P4-未标注需人工读` 共 **22 条**。
- 逐条读卡裁决：
  - **确定缺陷修复：21 张卡**。
  - **不改/维持通过：1 张卡**（PER-529，IQR 下 `kept` 恒非空，防御分支无害）。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`（过程中 PER-676 的 `continue` 误用于 `forEach` 回调触发一次解析失败，改为 `return` 后复扫通过）。
- 对改写过的关键逻辑（PER-602 排序与中文关键词、PER-632 purl 编码、PER-636 origin 判定、PER-656 base32 与计数器字节、PER-582 多告警 ack、PER-567 纳秒时间戳）做了 node 冒烟验证通过。

## 2. 修复清单（21 张）

### 05-性能与安全：PER（21 张）

| 卡片 | 修复点 |
|---|---|
| PER-516 | `NetworkRecords` require 了未使用的 audit.js；`requiredArtifacts` 键名与取用字段不一致 → 删无效 require，键名统一为 `DevtoolsLog`/`NetworkRecords` 并注明版本差异 |
| PER-548 | 新版 puppeteer 已移除 `waitForTimeout`；INP 未按 interactionId 关联语义名 → 改 `setTimeout` 等待，页面记录 `__step` 语义名并按 interactionId 聚合取最大 |
| PER-552 | 主线程按事件量取最大易误选合成器线程；长任务合并把小间隔并入时长 → 优先用 `CrRendererMain` 元数据定位主线程，执行时长 `exec` 单独累计不并入间隔 |
| PER-558 | `rebuffers` 未返回、playing 分支空实现、rVFC 与 onplaying 语义混用 → 首帧后统计 rebuffers 并随结果返回，rVFC 与降级分支分开注释 |
| PER-561 | 构造器在配置返回前就掷 `sessionHit` → 延迟到首次判定时按当时生效配置掷骰，会话级一致 |
| PER-567 | `window.__traceId` 来源不明；`BigInt(float*1e6)` 精度损失；首个 start 即根在并发下误判 → traceId 缺失自生成，纳秒时间戳拆微秒+纳秒 BigInt 拼接，显式 `root` 优先 |
| PER-582 | `escalateToManager` 未定义、notify 参数与闭包重名、onAck 覆盖旧 handler → 构造器注入 `notify/escalate`，内层改 `step()`，ack 处理器按告警指纹存 Map 并暴露 `ack(fp)` |
| PER-587 | `aliveMin` 用的是分钟序号均值而非存活时长；阈值硬编码 → 改为真实存活分钟数（最大采样时间），阈值提为可配置 `slopeLimit` |
| PER-591 | `__webpack_require__.p` 依赖运行时全局暴露；healedKey 无过期 → 赋值前检测运行时存在性，healed 标记带 30 分钟 TTL |
| PER-596 | suspended 期间不发心跳且心跳不带状态字段，服务端只能靠 heartbeat-end 兜底 → 每次心跳携带 `suspended` 字段，隐藏时也上报状态 |
| PER-602 | sort 比较器非 pay 互比恒返回 1 违反契约；中文描述匹配不上英文 key → 比较器改为 `(pay?0:1)-(pay?0:1)`，新增中文关键词映射表 |
| PER-632 | scoped 包 purl 未做 `%2F` 编码 → `@scope/pkg` 编码为 `@scope%2Fpkg` |
| PER-636 | 同源判断用原始 `src.startsWith(origin)`，相对/协议相对 URL 误判 → 改用解析后的 `origin === location.origin` |
| PER-665 | `escapeHtml/insertPasted/hash` 未定义；两个 paste 监听叠加 → 合并为单 paste 监听先校验篡改再净化，补伪代码助手说明 |
| PER-667 | `savedMs` 用 300 常数；池外创建的实例未登记，recycle 直接销毁 → 现场创建也登记进池，收益单价从 `bridge.createCostMs` 取（默认 300） |
| PER-673 | `currentRoute`/`__lastRenderProfile` 未定义；`getInteractionHandleCount` 非公开 API → 补助手注释，改用自维护 `pending` 计数 |
| PER-676 | `loadImageSmart` 未写 `origSrc`，回收恢复链依赖外部约定 → 加载前记录 `origSrc`，回收时无 origSrc 则跳过 |
| PER-677 | `isOverlap` 未定义；`querySelector` 拼 url 含引号失效 → 补视口相交判定，改为遍历 `img[data-src]` 按 dataset 匹配 |
| PER-679 | 首帧 gap 计入构造时刻到首帧的间隔；`reportHeavyJank` 未定义 → `last=null` 首帧只建基准，隐藏重置；严重卡顿直接 `report` |
| PER-645 | 超时与回调可能双重 reject；`window[cbId]` 命名易被覆盖 → 加 settled 守卫与 clearTimeout，cbId 加命名空间前缀 |
| PER-656 | base32 非法字符 `indexOf=-1` 未防御；计数器高 4 字节恒 0 未说明 → 非法字符抛错，显式写 64 位大端高低两段并注释 |

## 3. 不改/维持通过（1 张）

- `PER-529`：`if (!kept.length)` 在 IQR 定义下不可达（中位数恒在 Q1-1.5IQR~Q3+1.5IQR 内），属防御性代码，无害，维持通过。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 冒烟验证（node）：PER-602 中文关键词命中 upload/richtext 且 pay 置顶；PER-632 `@scope/pkg → @scope%2Fpkg`；PER-636 相对路径与协议相对 URL 的 origin 判定正确；PER-656 base32 解码 `JBSWY3DP → Hello`、非法字符抛错、64 位计数器高低字节正确；PER-582 多告警并发 ack 互不影响；PER-567 时间戳为 19 位纳秒整数串。
- 精确提交本批 21 张卡 + 本报告，未带入工作区其他未提交改动。
