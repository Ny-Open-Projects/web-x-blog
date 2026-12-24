---
title: [TS-195] curry 类型完整版（含占位符）怎么写？
date: 2026-11-17
categories: [TypeScript]
tags: [前端面试, 面试题, 05]
type: 面试题
---

## TS-195：curry 类型完整版（含占位符）怎么写？
**答**：
- 占位符用 unique symbol；已传参数逐位填进空位、占位符跳过留给后续调用补位（「逐位合并」）。
- 完成判定：每个参数位都被非占位符实参覆盖才返回结果类型，否则返回"继续传参"的函数。
- 面试讲清合并与判定两个子类型即可；下一次调用参数的精确收窄（Ramda 级别）可作为加分讨论。

```typescript
declare const __: unique symbol;
type Ph = typeof __;

// 起始状态：每个参数位先放一个占位符（空位）
type Empty<Args extends unknown[]> = { [K in keyof Args]: Ph };

// 已传参数逐位合并：一批实参从左到右填进空位；实参是占位符时跳过这一位、不填值（留给后面的调用补）
type Fill<Slots extends unknown[], T extends unknown[]> =
  Slots extends [infer F, ...infer R]
    ? T extends [infer A, ...infer Rest]
      ? [F] extends [Ph] ? [[A] extends [Ph] ? Ph : A, ...Fill<R, Rest>] : [F, ...Fill<R, T>]
      : Slots
    : Slots;

// 完成判定：每个位置都有非占位符实参
type Done<Args extends unknown[], Given extends unknown[]> =
  Args extends [unknown, ...infer R]
    ? Given extends [infer G, ...infer GR]
      ? [G] extends [Ph] ? false : Done<R, GR>
      : false
    : true;

type Step1 = Fill<Empty<[string, number, boolean]>, [typeof __, 2]>; // [typeof __, 2, typeof __]：首位还空着
type Step2 = Fill<Step1, ["a", true]>;                               // ["a", 2, true]：空位补上了

type Curry<Args extends unknown[], Ret, Given extends unknown[] = Empty<Args>> =
  Done<Args, Given> extends true
    ? Ret
    : <T extends unknown[]>(...args: T) => Curry<Args, Ret, Fill<Given, T>>;

declare function curry<F extends (...args: any[]) => any>(fn: F): Curry<Parameters<F>, ReturnType<F>>;

const fn = (a: string, b: number, c: boolean) => `${a}${b}${c}`;
// curry 只是类型示意，没有运行时实现：调用放进函数里，加载时不执行
function usage() {
  const c1 = curry(fn);
  c1("a")(2)(true);      // 逐个传：三位填满后才是 string
  c1(__, 2)("a", true);  // 首位占位后补：第二次调用把空位补上，结果是 string
  c1("a", __, true)(2);  // 中间占位：同理
}
```
