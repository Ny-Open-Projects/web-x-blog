---
disableNunjucks: true
title: "ESLint"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# ESLint
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 25 分钟 ｜ **篇目**：1769 / 2037

**导语**：ESLint 不出面答题，但你不能不知道——公司里代码报错而你找不出错时，很可能就是「ESLint 检查没通过」。本篇抓住三件事：**它解决「代码质量 + 代码风格」两大问题**、**规则 = 名字 + 级别（0/1/2 = off/warn/error）**、**企业里直接继承 Airbnb 等现成规则集且进了流水线你别想改规则**。开发者只需两件事：装 VS Code 插件 + 会看错误提示。

## 本篇路线

- **由来**：JS 太灵活 → ①**代码质量**（该用 === 不该用 ==）②**代码风格**（分号、单双引号谁说了算）——人工检查费时费力易漏 → **ESLint 自动检查**（自动修复能力有限，主打检查）
- **基本使用**：npm i -D eslint（**开发依赖**，只检查不参与运行）→ npx eslint 检查单文件/目录 → 首次报「没有配置文件」
- **配置文件 .eslintrc.js**：module.exports = { rules: {...} }；支持 JSON / JS / YAML 三种格式
- **规则 = 名字 + 级别**：名字决定查什么（官方规则海量，还能自定义规则函数）；**0/off 关闭、1/warn 警告、2/error 报错并退出**
- 示例 **eqeqeq**：要求严格相等——报错信息含「期望三个等号，看到两个」+ 规则名 + 位置
- **VS Code ESLint 插件**：装完写代码实时波浪线（Ctrl+. 快速修复），不用再跑命令；**建议局部安装**（全局有版本问题）
- **规则集 Airbnb**：自定义规则成本高（大厂才玩），用现成——Airbnb 开源的最好；装 eslint-config-airbnb-base（**已含 eslint，别再单独装防版本冲突**），配置 extends 即可
- **Vue CLI**：手动选 linter/formatter + eslint+Airbnb；工程自带 rules（**生产环境 no-console 警告、开发环境关闭——所以 vue 里能随便 console**）
- **企业玩法**：leader 定规则 → 仓库分发 → **流水线提交时自动检查，不过关直接打回**——本地改规则没用，别改
- **开发者的两件事**：装 VS Code ESLint 插件 + 学会看错误提示（看不懂点超链接，官网每条规则下面有正误示例对比）

## 一、它是什么、解决什么

前端代码里 JS 占绝对大头，而 JS 非常灵活——灵活带来两类问题：**代码质量**（比如用 == 有时也能跑，但容易出现意想不到的问题，规范要求 ===）和**代码风格**（有人爱加分号有人不加、有人双引号有人单引号——企业里怎么让所有人的代码读起来像一个人写的）。全靠人工检查费时费力还容易漏，所以需要**自动检查工具：ESLint**。配置好规则，提交代码时工具自动检查，两等号不过就改成三等号，就这么简单。官方有官网，另有民间中文网可查。

## 二、基本使用

```bash
npm i -D eslint          # 开发依赖：只在开发阶段用
npx eslint src/index.js  # 检查单个文件
npx eslint src           # 检查目录下所有文件
```

package.json 里也可以配 scripts：`"lint": "eslint src"`，之后 npm run lint。**首次运行报「没有配置文件」**——因为它还不知道用什么规则检查。

## 三、配置文件与规则

项目根目录新建 **.eslintrc.js**（支持 JSON/JS/YAML 三种格式，YAML 就是「键冒号换行 Tab 缩进」的那种特殊格式）：

```js
module.exports = {
  rules: {
    eqeqeq: 2        // 或 'error'，等价
  }
}
```

- **规则的名字**决定检查什么（查等号、查变量声明……官方规则非常多，还支持用函数自定义规则——那要懂 ESLint 原理，先不碰）
- **级别三种**：**0（off）关闭、1（warn）警告、2（error）报错并退出程序**——觉得问题严重就 2，可接受就 1
- 运行检查：报错信息是「期望三个等号、看到两个」+ 规则名 eqeqeq + 位置（Ctrl 点定位）

**VS Code 插件**：装个叫 ESLint 的插件（不用任何配置），它发现项目 node_modules 里有 eslint 就自动实时检查——写代码时直接出红色波浪线，指着它看建议，Ctrl+. 快速修复。**不必再手动跑命令**。全局安装也能配，但有版本问题，**尽量局部安装**。

## 四、规则集：Airbnb

官方规则海量、还能自定义——**从零定一套规则是大厂才玩得起的**，中小企业直接用现成的。做得最好的是 **Airbnb**（做民宿短租的公司），开源的规则集非常出名：

```bash
npm i -D eslint-config-airbnb-base
```

**不要再单独装 eslint**——它对 eslint 版本有要求，装它时依赖就带上了，避免版本冲突。配置文件只需一行：

```js
module.exports = { extends: 'airbnb-base' }
```

extends 就是「继承」——我自己的规则主要继承自它（当然也可以再补自己的 rules）。跑起来立刻体会到它的严格：**no-var**（必须 let/const）、**no-unused-vars**（赋值了从没使用过——这变量就没必要存在）、**no-console**（最终代码里不该有测试打印，先给黄色警告）、if 后要空格、const 不能重新赋值……**这些报错是好事**：团队开发里早发现早改，比以后再处理省事。看不懂英文？报错里有超链接，点开官网——**每条规则下面都给了错误示例和正确示例，对比一下就懂**。

## 五、框架与企业实践

**Vue 工程**：vue create 手动选 Linter/Formatter → 选 ESLint + Airbnb → 保存时/提交时检查（装了插件后都无所谓）→ 配置放单独文件。工程生成的 .eslintrc.js 里有自己的 rules：**生产环境 no-console 开警告、开发环境关闭**——这就是 vue 项目里能随便 console 的原因；extends 继承的是针对 vue 定制的 airbnb。

**企业里的真实玩法**：

1. 前端 leader 定一套规则（大厂自研，或直接用现成的）
2. 规则随工程进仓库——你拉下代码，配置全有，装依赖就能开发
3. **规则进流水线**：提交代码时自动检查，**通不过直接打回**

所以**别改规则**——本地强行放宽只是自己看着爽，一提交就被打回；不如在本地按提示改好再提。

**开发者要做的就两件事**：①把 VS Code 的 ESLint 插件装好；②学会看错误提示——看不懂就翻译，或 Ctrl 点超链接去官网对比正误示例。

## 本篇要点

- **ESLint 解决两件事**：代码质量（===）+ 代码风格统一（分号/引号）；自动修复能力有限，主打检查
- **开发依赖安装**（-D）；npx eslint 文件/目录；没配置文件就报错
- **规则 = 名字 + 级别**：off/warn/error 三档；配置文件 .eslintrc.js 的 rules
- **VS Code 插件实时检查**；全局安装有版本坑，用局部
- **extends 继承 Airbnb**：别单独装 eslint 防版本冲突；no-var/no-unused-vars/no-console 都是常客
- **Vue 工程自带环境区分的 rules**（生产禁 console、开发放开）
- **流水线把关**：提交自动检查打回——改规则没意义，按规则写
- **你的两件事**：装插件 + 会看错误（正误示例对比法）

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-engineering-master/frontend-interview-engineering-master/03. ESLint/vue-app/.eslintrc.js`**

```javascript
module.exports = {
  root: true,
  env: {
    node: true,
  },
  extends: [
    'plugin:vue/essential',
    '@vue/airbnb',
  ],
  parserOptions: {
    parser: 'babel-eslint',
  },
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/03. ESLint/vue-app/babel.config.js`**

```javascript
module.exports = {
  presets: [
    '@vue/cli-plugin-babel/preset',
  ],
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/03. ESLint/eslint-basic/.eslintrc.js`**

```javascript
module.exports = {
  rules: {
    eqeqeq: 'error',
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/03. ESLint/eslint-airbnb/.eslintrc.js`**

```javascript
module.exports = {
  extends: 'airbnb',
};
```

---

⬅️ 上一篇：[npx](/2026/12/05/duiyi/1768-interview-m07-002/) ｜ 下一篇：[关于webpack的诸多问题](/2026/12/05/duiyi/1770-interview-m07-004/) ➡️ ｜ 返回模块 ｜ 所属合集
