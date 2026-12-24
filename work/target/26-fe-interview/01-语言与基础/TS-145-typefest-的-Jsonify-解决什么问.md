---
title: [TS-145] type-fest 的 Jsonify 解决什么问题？
date: 2026-11-17
categories: [TypeScript]
tags: [前端面试, 面试题, 05]
type: 面试题
---

## TS-145：type-fest 的 Jsonify 解决什么问题？
**答**：
- 把任意类型转成"JSON.stringify 往返之后"的形状：Date→string、Function/symbol 属性被剔除、bigint 在运行时会让 JSON.stringify 直接抛错（类型层保守映射成 never）、嵌套递归。
- 用途：给 fetch 响应、postMessage 载荷标注真实线上类型，而不是"接口文档里的理想类型"。
- 生产版还处理 toJSON() 方法、readonly 数组、索引签名，思路一致。

```typescript
// type-fest Jsonify 思路版
type Jsonify<T> = T extends bigint | symbol ? never
  : T extends Date ? string
  : T extends (infer U)[] ? Jsonify<U>[]
  : T extends object
    ? { [K in keyof T as T[K] extends Function ? never : K]: Jsonify<T[K]> }
    : T;

interface ApiModel {
  id: bigint;
  createdAt: Date;
  save(): void;
  tags: string[];
}

type Wire = Jsonify<ApiModel>;
// { id: never; createdAt: string; tags: string[] } —— 方法被剔除、Date 变 string、bigint 映成 never（键还在，值是 never）
// 注意：bigint 属性会让 JSON.stringify 直接抛 TypeError；这里映射成 never 只是类型层的保守表达，不是运行时可往返的形状
async function fetchModel(res: Response) {
  const wire = (await res.json()) as Jsonify<ApiModel>;
  return wire;
}
```
