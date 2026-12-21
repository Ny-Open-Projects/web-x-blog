---
disableNunjucks: true
title: "替换元素"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "01 HTML"]
---

# 替换元素
> **合集**：笔面试专题 ｜ **模块**：01 HTML ｜ **阅读**：约 4 分钟 ｜ **篇目**：1666 / 2037

**导语**：HTML 高频面试题——**替换元素**：展现效果**不由 CSS 决定**、由内容决定的元素（img/iframe/video/audio）；与之相对，非替换元素的呈现完全由 CSS 控制。

## 本篇路线

- 定义：谁来决定外观
- 典型替换元素
- "替换"的字面含义
- 非替换元素与答题模板

## 一、定义

> **替换元素（replaced element）**：展现效果的渲染**独立于 CSS**——显示什么内容由元素本身引入的资源决定。

## 二、典型替换元素

| 元素 | 内容由谁决定 |
|---|---|
| `img` | `src` 指向的图片本身 |
| `iframe` | `src` 指向的网页 |
| `video` / `audio` | `src` 指向的媒体（HTML5 新增） |

## 三、"替换"的字面理解

以 img 为例：换显示内容 = **换掉 src 引用的图片**——内容是被"替换"进去的，CSS 的字体、颜色等文本样式对它无效。

## 四、非替换元素

`p`、`h1~h6`、`span` 等：呈现**完全由 CSS 决定**——颜色、字号、布局全部可控。

## 五、答题模板

> 可替换元素：展现效果不由 CSS 决定，由元素引入的内容决定（记住 img 这个代表）；典型有 img、iframe、video、audio。非替换元素：呈现完全由 CSS 控制（p、span、标题等）。可附 MDN 的 replaced elements 词条作为延伸。

## 本篇要点

- 判别标准一句话：**外观听 CSS 的 = 非替换；听内容的 = 替换**
- 替换元素名单：img / iframe / video / audio / input(部分)
- 高频真题，一分钟标准答案要背熟

## 技术图示

![exam2.jpg](/images/duiyi/83d9bbed0b51.jpg.jpg)

*exam2.jpg*

![exam3.jpg](/images/duiyi/2ce2b41d8076.jpg.jpg)

*exam3.jpg*

![mouse.jpg](/images/duiyi/071096b3d0af.jpg.jpg)

*mouse.jpg*

---

⬅️ 上一篇：[微格式](/2026/12/05/duiyi/1665-interview-m01-006/) ｜ 下一篇：[CSS单位总结](/2026/12/05/duiyi/1667-interview-m02-001/) ➡️ ｜ 返回模块 ｜ 所属合集
