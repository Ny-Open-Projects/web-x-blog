---
title: [NODE-966] 笔试题——实现沟通降噪偏好（事件分级×偏好矩阵）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-966：手写降噪偏好

**需求与边界**：
- 需求：降噪偏好矩阵（OPS-320）——① 事件分级×偏好矩阵（P0 穿透/P1 摘要/P2 忽略）；② 矩阵的生效（路由器消费——OPS-320）；③ 矩阵的审计（OPS-220）。
- 边界：① 关键事件穿透；② 矩阵的默认值；③ 矩阵的灰度（OPS-228）。

**答**：
```javascript
const PREF_MATRIX = {                                 // 事件×偏好
  P0: { always: true, channels: ['im', 'sms'] },      // 穿透
  P1: { digest: '1h' },                               // 小时级摘要
  P2: { ignore: true },                               // 忽略（需求①：P2 忽略）
};
function routeEvent(event, consumer) {
  const pref = event.sla === 'P0' ? PREF_MATRIX.P0      // P0 穿透：不看个人偏好
    : (consumer.prefs ?? {})[event.type] ?? PREF_MATRIX[event.sla] ?? PREF_MATRIX.P2;   // 矩阵消费 + 默认值
  if (pref.always) return sendNow(event, pref.channels);   // 穿透
  if (pref.ignore) return drop(event);                // 忽略（需求①：P2 忽略）
  return digestBuffer(event, pref.digest);             // 摘要（OPS-320）
}
// 偏好变更：P0 不接受改；其余记审计（OPS-220）
async function setRoutePref(consumer, type, sla, pref) {
  if (sla === 'P0') throw new Error('P0_NOT_CONFIGURABLE');
  consumer.prefs = { ...(consumer.prefs ?? {}), [type]: pref };
  await audit({ consumer: consumer.id, type, pref });
  return consumer.prefs;
}
```

**评分点**:
- 事件×偏好矩阵。
- P0 穿透。
- 摘要分级（OPS-320）。
