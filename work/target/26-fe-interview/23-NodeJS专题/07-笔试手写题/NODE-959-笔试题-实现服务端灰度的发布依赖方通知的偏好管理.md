---
title: [NODE-959] 笔试题——实现通知偏好管理（消费方的通知定制）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-959：手写偏好管理

**需求与边界**：
- 需求：通知偏好——① 偏好模型（渠道/频率/类型）；② 偏好的约束（关键通知不可关）；③ 偏好的生效（路由器消费——OPS-320）；④ 偏好的审计（OPS-220）。
- 边界：① 关键通知豁免；② 偏好的灰度（OPS-228）；③ 偏好的默认值。

**答**：
```javascript
async function setNotifyPrefs(consumer, prefs) {
  const validated = prefs.map(p => {
    const critical = CRITICAL_EVENTS.includes(p.type);
    return { ...p, muted: critical ? false : !!p.muted,   // 关键通知不可关：申请静音也不生效
      overridable: !critical };
  });
  await savePrefs(consumer, validated);
  await audit({ consumer, prefs: validated });             // 审计（OPS-220）
  return validated;
}
function route(event, consumer) {
  const pref = (prefs(consumer) ?? {})[event.type] ?? DEFAULT_PREFS;   // 默认值
  const critical = event.critical || CRITICAL_EVENTS.includes(event.type);   // 关键事件豁免
  if (pref.muted && !critical) return skip();            // 免打扰
  return notify(pref.channel, event);
}
```

**评分点**:
- 偏好模型（渠道/频率/类型）。
- 关键通知豁免。
- 路由消费 + 审计（OPS-320/OPS-220）。
