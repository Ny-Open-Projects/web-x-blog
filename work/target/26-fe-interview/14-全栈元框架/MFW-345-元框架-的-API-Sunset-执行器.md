---
title: [MFW-345→MFW-345] API Sunset 执行器（弃用到删除的自动化）
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, RBL]
type: 笔试题
---

## MFW-345：Sunset 执行器

**答**:
- 生命周期自动化：deprecated 声明（{ route, sunsetAt, successor }) → 运行时三动作（响应自动附 Sunset 头+替代 Link / 按 caller 白名单延迟下线（关键调用方给宽限期） / 到期切 410+文档跳转），即人只做决策，执行器做纪律
- 流量驱动延期：sunsetAt 前 7 天仍有关键调用方（内部一二级服务/大客户）→ 自动提案延期（附调用方清单，即数据决策不拍脑袋）；外部僵尸流量（爬虫/弃用客户端）不构成延期理由
- 观测闭环：弃用路由调用量周曲线（应单调下降，即不降说明通知渠道失效，升级触达）
- 删除日动作：路由删 + 契约测试移除 + 文档归档（留 410 说明页一年，即外链用户体验兜底）

```javascript
const SEVEN_DAYS = 7 * 24 * 3600 * 1000

function sunsetGate(route, { now = Date.now(), callers = [] } = {}) {
  const rule = RULES[route]                               // deprecated 声明：{ route, sunsetAt, successor }
  if (!rule) return passThrough()                         // 未声明弃用：正常放行

  const sunsetAt = dateOf(rule.sunsetAt)
  // 到期前 7 天仍有关键调用方：自动提案延期（附调用方清单），裁决前继续服务
  const critical = callers.filter((c) => c.tier >= 2 && c.seen7d)
  if (now >= sunsetAt - SEVEN_DAYS && critical.length) return autoProposeExtend({ route, by: critical })

  if (now < sunsetAt) return attachSunsetHeaders(rule)    // 附 Sunset 头 + 替代 Link，并计数调用方
  return gone410WithDoc(rule)                            // 到期：410 + 文档跳转
}
// 周曲线不降 → 升级触达（owner 直邮+群 @）
```
