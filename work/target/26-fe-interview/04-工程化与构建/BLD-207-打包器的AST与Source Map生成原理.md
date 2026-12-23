---
title: [BLD-207] Source Map 的生成原理与版本对齐怎么做？
date: 2026-11-21
categories: [工程化]
tags: [前端面试, 面试题, 工程化]
type: 面试题
---

## BLD-207：Source Map 原理怎么工作？
**答**：
- 结构：mappings（VLQ 编码的行列映射：生成位置 → 源位置）、sources（源文件）、sourcesContent（内联源码）——多重转换链（TS→JS→min）通过「链式 map」合成最终 map。
- VLQ 编码：Base64 变长整数，每段五字段（生成列/源索引/源行/源列/名字索引）——列粒度映射是压缩后还原的关键。
- 链式合成：转换工具输出转换前后两份 map，打包器合并链（remapping）——任何一环丢失 map 都会让最终还原断链。
- 版本对齐：map 与产物 hash/构建号绑定（发布记录里保存 buildId → 产物 → map 的对应关系），跨版本还原会指向错源码。
- 追问钩子：为什么压缩后还能精确到列——minifier 保留列级映射；而 terser 的 mangle（变量重命名）需要 names 数组与 mappings 里的名字索引配合，才能把压缩后的变量名还原成原名；mangle: true 且没保留名字映射时，堆栈还原出的是改名后的变量——还原精度取决于转换链每一环的信息保留。

```javascript
// map 结构
const map = { version: 3, sources: ['src/app.ts'], sourcesContent: ['...'],
  mappings: 'AAAA,SAASA;;AACA' };                     // VLQ 编码
// 链式合成
import { remapping } from '@ampproject/remapping';
const final = remapping(minMap, () => babelMap);     // min→babel→ts 链合成
```
