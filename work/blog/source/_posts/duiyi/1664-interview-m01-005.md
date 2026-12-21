---
disableNunjucks: true
title: "iframe"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "01 HTML"]
---

# iframe
> **合集**：笔面试专题 ｜ **模块**：01 HTML ｜ **阅读**：约 6 分钟 ｜ **篇目**：1664 / 2037

**导语**：iframe 面试题——**优点**：嵌入外部页面、并行加载；**缺点**：阻塞 onLoad、不利于 SEO、连接数受限。两道真题的完整答题思路。

## 本篇路线

- iframe 是什么
- 优点
- 缺点
- 答题模板

## 一、iframe 是什么

iframe（Inline Frame）在当前页面中**嵌入另一个完整的 HTML 文档**——相当于在页面里开了一个"独立浏览器窗口"。

## 二、优点

1. **嵌入外部内容**——地图、广告、第三方登录组件；
2. **并行加载**——iframe 与父页面独立加载互不阻塞；
3. **隔离性**——iframe 内的脚本不影响父页面；
4. **重载不需要整页**——只刷新 iframe 内容。

## 三、缺点

1. **阻塞父页面 onLoad 事件**——iframe 加载完之前 onLoad 不会触发；
2. **不利于 SEO**——搜索引擎无法索引 iframe 内部内容；
3. **连接数受限**——同域 iframe 共享父页面的 HTTP 连接池；
4. **样式控制难**——iframe 内部样式无法从外部直接修改。

## 四、答题模板

> iframe 的优点是可以嵌入外部页面并并行加载；缺点是阻塞 onLoad、不利于 SEO、连接数受限。实际使用场景包括第三方地图、广告、登录组件等。

## 本篇要点

- iframe 嵌入完整 HTML 文档
- 优点：嵌入外部内容 / 并行加载 / 隔离性
- 缺点：阻塞 onLoad / 不利 SEO / 连接受限
- 高频面试题，一分钟标准答案要背熟

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

---

⬅️ 上一篇：[SEO](/2026/12/05/duiyi/1663-interview-m01-004/) ｜ 下一篇：[微格式](/2026/12/05/duiyi/1665-interview-m01-006/) ➡️ ｜ 返回模块 ｜ 所属合集
