# TypeScript：类型系统与大型工程实践

> 共 99 篇实录 ｜ [返回首页](../README.md)

TypeScript 解决的问题只有一个：**让 JS 的错误在运行之前暴露**。动态类型在小型脚本里灵活，在多人协作的十万行工程里是事故来源——拼写错误的属性名、漏传的参数、把字符串当数字用，全部要等到运行时才炸。TS 的做法是在 JS 之上加一层可被编译器验证的类型标注，编译产物仍是纯 JS，运行时零开销。

基础部分覆盖：原始类型与数组/元组/枚举、接口（interface）与类型别名（type）的差异、函数重载、类型推断（能不写就不写，让编译器推）、类型收窄（if/typeof/in 的判别联合）。进阶部分是 TS 真正的力量所在：泛型与泛型约束、keyof/typeof/infer 条件类型、映射类型与内置工具类型（Partial/Required/Pick/Omit/Record 的手写实现）。把工具类型手写一遍，就能读懂绝大多数开源库的 .d.ts。

工程层面有三块：tsconfig 的核心编译选项（strict 全家桶、target、moduleResolution）；类型声明文件（.d.ts）的编写与第三方库类型缺失时的补写；TS 与构建链的协作（Babel 只剥离类型不做检查，所以 tsc --noEmit 必须单独跑）。合集按「基础 42 篇 + 进阶 57 篇」推进，从类型体操到真实项目配置都有覆盖。

学习建议：不要把 TS 当成「带类型的 JS」逐条背语法，而是当成一套**类型编程语言**——泛型是函数，类型参数是变量，条件类型是 if，infer 是模式匹配。掌握这套思维方式后，框架源码里的类型定义（Vue/React 的类型标注）都能平读。

## 精选必读（入门先看这 6 篇）

- [在函数中使用泛型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%9C%A8%E5%87%BD%E6%95%B0%E4%B8%AD%E4%BD%BF%E7%94%A8%E6%B3%9B%E5%9E%8B.md)（15 TypeScript基础）
- [字面量类型的问题](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%AD%97%E9%9D%A2%E9%87%8F%E7%B1%BB%E5%9E%8B%E7%9A%84%E9%97%AE%E9%A2%98.md)（15 TypeScript基础）
- [类型约束和编译结果对比](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E7%B1%BB%E5%9E%8B%E7%BA%A6%E6%9D%9F%E5%92%8C%E7%BC%96%E8%AF%91%E7%BB%93%E6%9E%9C%E5%AF%B9%E6%AF%94.md)（15 TypeScript基础）
- [在类、接口、类型别名中使用泛型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E5%9C%A8%E7%B1%BB%E3%80%81%E6%8E%A5%E5%8F%A3%E3%80%81%E7%B1%BB%E5%9E%8B%E5%88%AB%E5%90%8D%E4%B8%AD%E4%BD%BF%E7%94%A8%E6%B3%9B%E5%9E%8B.md)（15 TypeScript基础）
- [基本类型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E5%9F%BA%E6%9C%AC%E7%B1%BB%E5%9E%8B.md)（15 TypeScript基础）
- [枚举的使用](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E6%9E%9A%E4%B8%BE%E7%9A%84%E4%BD%BF%E7%94%A8.md)（15 TypeScript基础）

## 学习路径

```mermaid
flowchart LR
    A["基础类型与推断"] --> B["interface / type"]
    B --> C["函数与重载"]
    C --> D["泛型与约束"]
    D --> E["keyof / typeof / infer"]
    E --> F["条件类型与工具类型"]
    F --> G["声明文件 .d.ts"]
    G --> H["tsconfig 工程配置"]
```

## 知识全景

```mermaid
mindmap
  root((TypeScript))
    基础
      原始类型
      数组与元组
      枚举
      类型推断
    结构
      interface
      type 别名
      联合与交叉
      字面量类型
    类型编程
      泛型与约束
      keyof typeof
      条件类型 infer
      映射类型
      内置工具类型
    工程
      tsconfig strict
      d.ts 声明
      模块解析
      与 Babel 协作
```

## 代表性示例（typescript，可直接运行）

```typescript
// 手写四个最常用工具类型：理解映射类型 + 条件类型如何组合
type MyPartial<T> = {
  [K in keyof T]?: T[K];            // 遍历键，全部变可选
};

type MyPick<T, K extends keyof T> = {
  [P in K]: T[P];                   // 只保留指定键
};

type MyOmit<T, K extends keyof T> = MyPick<T, Exclude<keyof T, K>>;

type MyRecord<K extends keyof any, V> = {
  [P in K]: V;                      // 键集合 -> 统一值类型
};

// —— 验证 ——
interface User {
  id: number;
  name: string;
  age: number;
}

type UserPatch  = MyPartial<User>;               // 全部可选，适合 PATCH 更新
type UserCard   = MyPick<User, "id" | "name">;    // 列表卡片只需要两个字段
type UserNoAge  = MyOmit<User, "age">;            // 剥离敏感字段
type FieldMap   = MyRecord<keyof User, string>;   // 表单 label 映射

const patch: UserPatch = { age: 18 };
const card:  UserCard  = { id: 1, name: "A" };
const labels: FieldMap = { id: "编号", name: "姓名", age: "年龄" };
console.log(patch, card, labels);
```

## 学完本合集，你应该能回答

1. interface 与 type 的核心差异？声明合并是谁的能力？
2. any 与 unknown 的区别？为什么推荐 unknown？
3. Exclude 与 Extract 的实现原理？
4. infer 在条件类型里如何做模式匹配？手写 ReturnType。
5. tsconfig 的 strict 全家桶包含哪些开关？
6. Babel 编译 TS 为什么必须配合 tsc --noEmit？

## 合集目录

### 15 TypeScript基础（42 篇）

- [在TS中使用模块化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%9C%A8TS%E4%B8%AD%E4%BD%BF%E7%94%A8%E6%A8%A1%E5%9D%97%E5%8C%96.md)
- [在函数中使用泛型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%9C%A8%E5%87%BD%E6%95%B0%E4%B8%AD%E4%BD%BF%E7%94%A8%E6%B3%9B%E5%9E%8B.md)
- [字面量类型的问题](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%AD%97%E9%9D%A2%E9%87%8F%E7%B1%BB%E5%9E%8B%E7%9A%84%E9%97%AE%E9%A2%98.md)
- [安装TypeScript](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E5%AE%89%E8%A3%85TypeScript.md)
- [接口的概念](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E6%8E%A5%E5%8F%A3%E7%9A%84%E6%A6%82%E5%BF%B5.md)
- [效果展示和工程搭建](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E6%95%88%E6%9E%9C%E5%B1%95%E7%A4%BA%E5%92%8C%E5%B7%A5%E7%A8%8B%E6%90%AD%E5%BB%BA.md)
- [概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E6%A6%82%E8%BF%B0.md)
- [类型约束和编译结果对比](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E7%B1%BB%E5%9E%8B%E7%BA%A6%E6%9D%9F%E5%92%8C%E7%BC%96%E8%AF%91%E7%BB%93%E6%9E%9C%E5%AF%B9%E6%AF%94.md)
- [自我介绍和结构介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/1.%20%E8%87%AA%E6%88%91%E4%BB%8B%E7%BB%8D%E5%92%8C%E7%BB%93%E6%9E%84%E4%BB%8B%E7%BB%8D.md)
- [TypeScript配置文件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20TypeScript%E9%85%8D%E7%BD%AE%E6%96%87%E4%BB%B6.md)
- [在React中使用TS](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E5%9C%A8React%E4%B8%AD%E4%BD%BF%E7%94%A8TS.md)
- [在类、接口、类型别名中使用泛型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E5%9C%A8%E7%B1%BB%E3%80%81%E6%8E%A5%E5%8F%A3%E3%80%81%E7%B1%BB%E5%9E%8B%E5%88%AB%E5%90%8D%E4%B8%AD%E4%BD%BF%E7%94%A8%E6%B3%9B%E5%9E%8B.md)
- [基本类型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E5%9F%BA%E6%9C%AC%E7%B1%BB%E5%9E%8B.md)
- [接口的使用](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E6%8E%A5%E5%8F%A3%E7%9A%84%E4%BD%BF%E7%94%A8.md)
- [新增的类语法](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E6%96%B0%E5%A2%9E%E7%9A%84%E7%B1%BB%E8%AF%AD%E6%B3%95.md)
- [枚举的使用](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E6%9E%9A%E4%B8%BE%E7%9A%84%E4%BD%BF%E7%94%A8.md)
- [编译结果中的模块化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.%20%E7%BC%96%E8%AF%91%E7%BB%93%E6%9E%9C%E4%B8%AD%E7%9A%84%E6%A8%A1%E5%9D%97%E5%8C%96.md)
- [JS语言的问题](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/2.JS%E8%AF%AD%E8%A8%80%E7%9A%84%E9%97%AE%E9%A2%98.md)
- [readonly修饰符](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20readonly%E4%BF%AE%E9%A5%B0%E7%AC%A6.md)
- [使用第三方库简化流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E4%BD%BF%E7%94%A8%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E7%AE%80%E5%8C%96%E6%B5%81%E7%A8%8B.md)
- [其他类型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E5%85%B6%E4%BB%96%E7%B1%BB%E5%9E%8B.md)
- [制作棋子组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E5%88%B6%E4%BD%9C%E6%A3%8B%E5%AD%90%E7%BB%84%E4%BB%B6.md)
- [泛型约束](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E6%B3%9B%E5%9E%8B%E7%BA%A6%E6%9D%9F.md)
- [练习：使用枚举优化扑克牌程序](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E4%BD%BF%E7%94%A8%E6%9E%9A%E4%B8%BE%E4%BC%98%E5%8C%96%E6%89%91%E5%85%8B%E7%89%8C%E7%A8%8B%E5%BA%8F.md)
- [解决默认导入的错误](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E8%A7%A3%E5%86%B3%E9%BB%98%E8%AE%A4%E5%AF%BC%E5%85%A5%E7%9A%84%E9%94%99%E8%AF%AF.md)
- [访问器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.%20%E8%AE%BF%E9%97%AE%E5%99%A8.md)
- [TS语言的特点](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/3.TS%E8%AF%AD%E8%A8%80%E7%9A%84%E7%89%B9%E7%82%B9.md)
- [制作棋盘组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E5%88%B6%E4%BD%9C%E6%A3%8B%E7%9B%98%E7%BB%84%E4%BB%B6.md)
- [多泛型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E5%A4%9A%E6%B3%9B%E5%9E%8B.md)
- [如何在TS中书写commonjs模块化代码](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E5%A6%82%E4%BD%95%E5%9C%A8TS%E4%B8%AD%E4%B9%A6%E5%86%99commonjs%E6%A8%A1%E5%9D%97%E5%8C%96%E4%BB%A3%E7%A0%81.md)
- [扩展知识：枚举的位运算](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E6%89%A9%E5%B1%95%E7%9F%A5%E8%AF%86%EF%BC%9A%E6%9E%9A%E4%B8%BE%E7%9A%84%E4%BD%8D%E8%BF%90%E7%AE%97.md)
- [类型兼容性](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E7%B1%BB%E5%9E%8B%E5%85%BC%E5%AE%B9%E6%80%A7.md)
- [类型别名](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E7%B1%BB%E5%9E%8B%E5%88%AB%E5%90%8D.md)
- [练习：增加洗牌和发牌功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/4.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E5%A2%9E%E5%8A%A0%E6%B4%97%E7%89%8C%E5%92%8C%E5%8F%91%E7%89%8C%E5%8A%9F%E8%83%BD.md)
- [函数的相关约束](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/5.%20%E5%87%BD%E6%95%B0%E7%9A%84%E7%9B%B8%E5%85%B3%E7%BA%A6%E6%9D%9F.md)
- [制作Game组件-项目完结](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/5.%20%E5%88%B6%E4%BD%9CGame%E7%BB%84%E4%BB%B6-%E9%A1%B9%E7%9B%AE%E5%AE%8C%E7%BB%93.md)
- [模块解析](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/5.%20%E6%A8%A1%E5%9D%97%E8%A7%A3%E6%9E%90.md)
- [练习：用接口改造扑克牌程序](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/5.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E7%94%A8%E6%8E%A5%E5%8F%A3%E6%94%B9%E9%80%A0%E6%89%91%E5%85%8B%E7%89%8C%E7%A8%8B%E5%BA%8F.md)
- [练习：自定义字典类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/5.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E8%87%AA%E5%AE%9A%E4%B9%89%E5%AD%97%E5%85%B8%E7%B1%BB.md)
- [总结](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/6.%20%E6%80%BB%E7%BB%93.md)
- [练习：使用模块化优化扑克牌程序](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/6.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E4%BD%BF%E7%94%A8%E6%A8%A1%E5%9D%97%E5%8C%96%E4%BC%98%E5%8C%96%E6%89%91%E5%85%8B%E7%89%8C%E7%A8%8B%E5%BA%8F.md)
- [练习：创建并打印扑克牌](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/15%20TypeScript%E5%9F%BA%E7%A1%80/6.%20%E7%BB%83%E4%B9%A0%EF%BC%9A%E5%88%9B%E5%BB%BA%E5%B9%B6%E6%89%93%E5%8D%B0%E6%89%91%E5%85%8B%E7%89%8C.md)

### 16 TypeScript进阶（57 篇）

- [三个关键字](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E4%B8%89%E4%B8%AA%E5%85%B3%E9%94%AE%E5%AD%97.md)
- [概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E6%A6%82%E8%BF%B0%5B%E4%BD%BF%E7%94%A8webpack%5D.md)
- [概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E6%A6%82%E8%BF%B0%5B%E5%A3%B0%E6%98%8E%E6%96%87%E4%BB%B6%5D.md)
- [概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E6%A6%82%E8%BF%B0%5B%E8%A3%85%E9%A5%B0%E5%99%A8%5D.md)
- [概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E6%A6%82%E8%BF%B0.md)
- [面向对象概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/1.%20%E9%9D%A2%E5%90%91%E5%AF%B9%E8%B1%A1%E6%A6%82%E8%BF%B0.md)
- [完成图片上传接口](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/10.%20%E5%AE%8C%E6%88%90%E5%9B%BE%E7%89%87%E4%B8%8A%E4%BC%A0%E6%8E%A5%E5%8F%A3.md)
- [触底处理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/10.%20%E8%A7%A6%E5%BA%95%E5%A4%84%E7%90%86.md)
- [完成游戏界面](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/11.%20%E5%AE%8C%E6%88%90%E6%B8%B8%E6%88%8F%E7%95%8C%E9%9D%A2.md)
- [搭建客户端工程并完成ajax请求](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/11.%20%E6%90%AD%E5%BB%BA%E5%AE%A2%E6%88%B7%E7%AB%AF%E5%B7%A5%E7%A8%8B%E5%B9%B6%E5%AE%8C%E6%88%90ajax%E8%AF%B7%E6%B1%82.md)
- [创建reducer和action](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/12.%20%E5%88%9B%E5%BB%BAreducer%E5%92%8Caction.md)
- [消除处理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/12.%20%E6%B6%88%E9%99%A4%E5%A4%84%E7%90%86.md)
- [创建仓库](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/13.%20%E5%88%9B%E5%BB%BA%E4%BB%93%E5%BA%93.md)
- [游戏结束判定和积分功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/13.%20%E6%B8%B8%E6%88%8F%E7%BB%93%E6%9D%9F%E5%88%A4%E5%AE%9A%E5%92%8C%E7%A7%AF%E5%88%86%E5%8A%9F%E8%83%BD.md)
- [用thunk处理副作用](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/14.%20%E7%94%A8thunk%E5%A4%84%E7%90%86%E5%89%AF%E4%BD%9C%E7%94%A8.md)
- [项目总结](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/14.%20%E9%A1%B9%E7%9B%AE%E6%80%BB%E7%BB%93.md)
- [添加路由功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/15.%20%E6%B7%BB%E5%8A%A0%E8%B7%AF%E7%94%B1%E5%8A%9F%E8%83%BD.md)
- [制作布局](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/16.%20%E5%88%B6%E4%BD%9C%E5%B8%83%E5%B1%80.md)
- [制作电影表格组件(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/17.%20%E5%88%B6%E4%BD%9C%E7%94%B5%E5%BD%B1%E8%A1%A8%E6%A0%BC%E7%BB%84%E4%BB%B6%281%29.md)
- [制作电影表格组件(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/18.%20%E5%88%B6%E4%BD%9C%E7%94%B5%E5%BD%B1%E8%A1%A8%E6%A0%BC%E7%BB%84%E4%BB%B6%282%29.md)
- [制作电影表格组件(3)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/19.%20%E5%88%B6%E4%BD%9C%E7%94%B5%E5%BD%B1%E8%A1%A8%E6%A0%BC%E7%BB%84%E4%BB%B6%283%29.md)
- [工程搭建](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E5%B7%A5%E7%A8%8B%E6%90%AD%E5%BB%BA.md)
- [服务器开发环境搭建](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91%E7%8E%AF%E5%A2%83%E6%90%AD%E5%BB%BA.md)
- [类的继承](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E7%B1%BB%E7%9A%84%E7%BB%A7%E6%89%BF.md)
- [类装饰器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E7%B1%BB%E8%A3%85%E9%A5%B0%E5%99%A8.md)
- [编写声明文件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E7%BC%96%E5%86%99%E5%A3%B0%E6%98%8E%E6%96%87%E4%BB%B6.md)
- [预定义的类型演算](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/2.%20%E9%A2%84%E5%AE%9A%E4%B9%89%E7%9A%84%E7%B1%BB%E5%9E%8B%E6%BC%94%E7%AE%97.md)
- [制作图片上传组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/20.%20%E5%88%B6%E4%BD%9C%E5%9B%BE%E7%89%87%E4%B8%8A%E4%BC%A0%E7%BB%84%E4%BB%B6.md)
- [制作电影表单组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/21.%20%E5%88%B6%E4%BD%9C%E7%94%B5%E5%BD%B1%E8%A1%A8%E5%8D%95%E7%BB%84%E4%BB%B6.md)
- [制作修改电影页面](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/22.%20%E5%88%B6%E4%BD%9C%E4%BF%AE%E6%94%B9%E7%94%B5%E5%BD%B1%E9%A1%B5%E9%9D%A2.md)
- [项目打包](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/23.%20%E9%A1%B9%E7%9B%AE%E6%89%93%E5%8C%85.md)
- [使用tslint进行代码风格检查](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/3.%20%E4%BD%BF%E7%94%A8tslint%E8%BF%9B%E8%A1%8C%E4%BB%A3%E7%A0%81%E9%A3%8E%E6%A0%BC%E6%A3%80%E6%9F%A5.md)
- [小方块类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/3.%20%E5%B0%8F%E6%96%B9%E5%9D%97%E7%B1%BB.md)
- [成员装饰器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/3.%20%E6%88%90%E5%91%98%E8%A3%85%E9%A5%B0%E5%99%A8.md)
- [抽象类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/3.%20%E6%8A%BD%E8%B1%A1%E7%B1%BB.md)
- [发布](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/3.%E5%8F%91%E5%B8%83%5B%E9%99%8D%E5%99%AA%5D.md)
- [小方块的显示类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/4.%20%E5%B0%8F%E6%96%B9%E5%9D%97%E7%9A%84%E6%98%BE%E7%A4%BA%E7%B1%BB.md)
- [开发Movie实体类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/4.%20%E5%BC%80%E5%8F%91Movie%E5%AE%9E%E4%BD%93%E7%B1%BB.md)
- [装饰器练习](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/4.%20%E8%A3%85%E9%A5%B0%E5%99%A8%E7%BB%83%E4%B9%A0.md)
- [静态成员](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/4.%20%E9%9D%99%E6%80%81%E6%88%90%E5%91%98.md)
- [reflect-metadata库](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/5.%20reflect-metadata%E5%BA%93.md)
- [再谈接口](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/5.%20%E5%86%8D%E8%B0%88%E6%8E%A5%E5%8F%A3.md)
- [处理plainobject的转换](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/5.%20%E5%A4%84%E7%90%86plainobject%E7%9A%84%E8%BD%AC%E6%8D%A2.md)
- [开发方块组合类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/5.%20%E5%BC%80%E5%8F%91%E6%96%B9%E5%9D%97%E7%BB%84%E5%90%88%E7%B1%BB.md)
- [class-validator和class-transformer库](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/6.%20class-validator%E5%92%8Cclass-transformer%E5%BA%93.md)
- [定义数据库模型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/6.%20%E5%AE%9A%E4%B9%89%E6%95%B0%E6%8D%AE%E5%BA%93%E6%A8%A1%E5%9E%8B.md)
- [开发俄罗斯方块生产者模块](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/6.%20%E5%BC%80%E5%8F%91%E4%BF%84%E7%BD%97%E6%96%AF%E6%96%B9%E5%9D%97%E7%94%9F%E4%BA%A7%E8%80%85%E6%A8%A1%E5%9D%97.md)
- [索引器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/6.%20%E7%B4%A2%E5%BC%95%E5%99%A8.md)
- [this指向约束](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/7.%20this%E6%8C%87%E5%90%91%E7%BA%A6%E6%9D%9F.md)
- [TS和其他前端技术如何融合](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/7.%20TS%E5%92%8C%E5%85%B6%E4%BB%96%E5%89%8D%E7%AB%AF%E6%8A%80%E6%9C%AF%E5%A6%82%E4%BD%95%E8%9E%8D%E5%90%88.md)
- [增删改查功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/7.%20%E5%A2%9E%E5%88%A0%E6%94%B9%E6%9F%A5%E5%8A%9F%E8%83%BD.md)
- [开发俄罗斯方块规则类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/7.%20%E5%BC%80%E5%8F%91%E4%BF%84%E7%BD%97%E6%96%AF%E6%96%B9%E5%9D%97%E8%A7%84%E5%88%99%E7%B1%BB.md)
- [装饰器补充](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/7.%20%E8%A3%85%E9%A5%B0%E5%99%A8%E8%A1%A5%E5%85%85.md)
- [实现俄罗斯方块旋转功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/8.%20%E5%AE%9E%E7%8E%B0%E4%BF%84%E7%BD%97%E6%96%AF%E6%96%B9%E5%9D%97%E6%97%8B%E8%BD%AC%E5%8A%9F%E8%83%BD.md)
- [按条件查询电影](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/8.%20%E6%8C%89%E6%9D%A1%E4%BB%B6%E6%9F%A5%E8%AF%A2%E7%94%B5%E5%BD%B1.md)
- [完成api接口](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/9.%20%E5%AE%8C%E6%88%90api%E6%8E%A5%E5%8F%A3.md)
- [实现游戏类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/16%20TypeScript%E8%BF%9B%E9%98%B6/9.%20%E5%AE%9E%E7%8E%B0%E6%B8%B8%E6%88%8F%E7%B1%BB.md)
