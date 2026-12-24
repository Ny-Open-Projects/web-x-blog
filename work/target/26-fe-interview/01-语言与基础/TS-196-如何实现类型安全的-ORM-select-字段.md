---
title: [TS-196] 如何实现类型安全的 ORM select（字段 → 返回行）？
date: 2026-11-17
categories: [TypeScript]
tags: [前端面试, 面试题, 05]
type: 面试题
---

## TS-196：如何实现类型安全的 ORM select（字段 → 返回行）？
**答**：
- fields 是表字段元组，返回行类型映射 `K[number]`，没选的列不出现在结果类型上。
- 泛型约束 `K extends readonly (keyof T)[]` 同时完成字段名补全与错字拦截；TS 不支持只显式给一部分类型实参，表类型与字段元组拆成两步调用。
- 进阶方向：保持元组顺序的返回行、where 列约束联动、update 仅允许已选键。

```typescript
interface UserTable {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
}

type SelectedRow<T, K extends readonly (keyof T)[]> = {
  [F in K[number]]: T[F];
};
type Row = SelectedRow<UserTable, ["id", "name"]>; // { id: number; name: string }

// 表类型显式给、字段元组靠推断：TS 不能只显式给一部分类型实参，所以拆成两步调用
declare function select<T>(table: string): <K extends readonly (keyof T)[]>(fields: K) => SelectedRow<T, K>[];

// select 只是类型示意，没有运行时实现：调用放进函数里，加载时不执行
function demo() {
  const rows = select<UserTable>("user")(["id", "name"]);
  rows[0].id;    // number
  rows[0].name;  // string
  // rows[0].email;                          // 报错：没选的列不在结果类型上
  // select<UserTable>("user")(["id", "nope"]); // 报错：nope 不是 UserTable 字段
  // select<UserTable>("user")([]);          // 空选集类型为 {}，可加 K["length"] extends 0 拦截
}
```
