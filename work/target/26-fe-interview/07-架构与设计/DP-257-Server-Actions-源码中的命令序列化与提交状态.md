---
title: [DP-257] 源码识别：Server Actions 源码中的命令与提交状态机？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-257：源码识别：Server Actions 源码中的命令与提交状态机？
**答**：
- 命令序列化：Server Action 把服务端函数引用序列化为 action ID，也就是客户端调用 = 发送命令（id+参数），服务端解释执行；本质是 RPC 命令模式的框架内建。
- 状态机：useActionState 的提交状态（idle → pending → success/error）内建；form action 与 fetch 两条提交路径同状态机。
- 乐观更新组合：useOptimistic 在命令发往服务端前插入本地视图（回滚由 transition 机制自动处理）。
- 识别要点：能说清"Action 的安全边界"，它不是 REST 端点而是框架私有协议（POST + 特殊头），鉴权要显式在 action 里做。

```tsx
// 补桩：Server Actions 环境（修前 useActionState/useOptimistic 未定义）
import React, { useActionState, useOptimistic } from 'react';
const auth = async () => ({ id: 'u1' });
const db = { order: { create: async (o) => o } };
const parse = (fd) => ({ sku: 's1' });
const revalidatePath = (p) => p;
async function createOrder(formData) {
  const user = await auth();
  const order = await db.order.create({ data: { ...parse(formData), userId: user.id } });
  revalidatePath('/orders');
  return { ok: true };
}
function Demo() {
  const [state, formAction, pending] = useActionState(createOrder, { ok: false });
  const [optimistic, addOptimistic] = useOptimistic(state);
  return null;
}
```
