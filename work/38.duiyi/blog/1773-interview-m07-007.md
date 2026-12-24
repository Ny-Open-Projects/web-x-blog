---
disableNunjucks: true
title: "npm模块安装机制"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# npm模块安装机制
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 4 分钟 ｜ **篇目**：1773 / 2037

**导语**：npm 模块的**安装机制**（注意：不是查找机制）三级流水：**本地 node_modules → 缓存 → registry 下载**。附三个缓存命令——专治"莫名其妙的安装错误"。

## 本篇路线

- 查找机制 vs 安装机制（题眼）
- 三级安装流水
- 断网实验验证
- 缓存三命令

## 一、题眼：问的是"安装"不是"查找"

- **查找机制**：`require("jquery")` 时按 node_modules 目录逐级向上找——另一道题；
- **安装机制**：`npm install` 时包从哪来——本题。

## 二、三级流水

1. 检查**本地 node_modules** 是否已安装 → 已装则跳过；
2. 检查**缓存**（npm 的缓存目录）→ 有则直接从缓存读取，不走网络；
3. 都没有 → 从 **registry**（可配淘宝镜像）下载 → 写入 node_modules **并同时写入缓存**。

## 三、断网实验验证

- 首次在线安装 jquery：写入本地 + 缓存；
- **断网重装**：本地已有 → 跳过，安装成功；
- 删掉本地 node_modules 再断网重装：**缓存命中** → 依然成功；
- 再删掉缓存：断网安装**失败**——三级全空，只能走网络。

## 四、缓存三命令

```bash
npm cache clean -f        # 强制清空缓存（-f = force）
npm cache verify          # 校验/查看缓存（附带用法）
npm config set cache <路径>   # 修改缓存位置
```

**工程经验**：遇到莫名其妙的安装错误，标准三板斧——删 node_modules → `npm cache clean -f` → 重装，多数能解决。

## 常见疑问

- **题眼是什么？** 问的是「安装」机制不是「查找」机制——很多人答成查找顺序，跑题了；要讲清 npm 装包时经历了哪几步。
- **三级流水是什么？** 先看本地 `node_modules` 有没有、再查缓存、最后从 registry 下载——命中就跳过后续步骤，并同时写入缓存。
- **断网实验怎么验证？** 装过的包删掉 node_modules 后断网重装，若缓存命中就能成功、否则失败——用实验证明缓存机制的存在。
- **缓存三命令是什么？** `npm cache verify` 校验、`npm cache clean` 清理等命令；理解缓存位置和命中规则，是工程上加速安装、排查问题的经验。

## 本篇要点

- 安装三级：本地 → 缓存 → registry，逐级降级
- 安装成功即写缓存；缓存命中可离线安装
- `cache clean -f` 是排查安装异常的第一动作
- 与"查找机制"（require 的目录解析）区分作答

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/打包缓存/webpack.config.js`**

```javascript
const path = require('path');

module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  cache: {
    type: 'filesystem', // 缓存类型，支持：memory、filesystem
    cacheDirectory: path.resolve(__dirname, 'node_modules/.cache/webpack'), // 缓存目录，仅类型为 filesystem 有效
    // 更多配置参考：https://webpack.docschina.org/configuration/other-options/#cache
  },
};
```

---

⬅️ 上一篇：[webpack5更新了什么](/2026/12/05/duiyi/1772-interview-m07-006/) ｜ 下一篇：[模块联邦](/2026/12/05/duiyi/1774-interview-m07-008/) ➡️ ｜ 返回模块 ｜ 所属合集
