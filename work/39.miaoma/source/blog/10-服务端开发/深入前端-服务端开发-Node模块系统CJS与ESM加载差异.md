# 深入前端: 服务端开发-Node模块系统CJS与ESM加载差异

## 纲要

同一个项目里，有人写 require，有人写 import，合并之后一跑就报「require is not defined」。这类问题的根源不是语法记错，而是没有搞清 Node 用哪套规则解析哪个文件。Node 同时支持 CommonJS 与 ESM 两种模块规范，用哪一套不由写代码的人说了算，而由文件后缀与 package.json 的 type 字段共同决定。本文把这套判定规则拆成四层：两种规范各自怎么导入、后缀与 type 如何决定解析方式、包入口的五个字段分别管什么、以及双产物包为什么要同时给 main 与 module。

写作素材来自 Node 基础模块的讲解，其中真实出现的标识符包括 require、import、export、type、main、bin、types、exports、module、node 前缀、npm link 软链接。文中所有 API 名均出自这份素材，源码里的品牌化包名一律改写为通用名，不写入任何品牌词。

全文按问题背景、判定规则、入口字段、node 前缀、工程坑点、三道面试题推进。核心结论先行：模块规范是文件的属性，不是工程的风格偏好；一旦把 type 设成 module，整个目录下的 js 都会按 ESM 解析，此时混用 require 必然报错。

## 问题背景：两种规范共存的现实

前端同学写 Node 服务时最常见的困惑是，明明照着文档写了 require，却在一个新项目里跑不起来；反过来，从老项目切到新项目，习惯了 import 又发现 require 突然好使了。素材里把这件事讲得很直白：Node 的引擎同时支持 CommonJS 与 ESM，不借助任何编译工具时，用哪套完全取决于你怎么组织文件。

默认情况下，Node 支持 CommonJS。这意味着一个普通的 .js 文件里直接写 const express = require('express') 是能跑的，不需要任何额外配置。这就是老项目里遍地 require 的原因：它本来就是默认路径。

要改用 ESM，素材给了两条路。第一条是把文件后缀写成 .mjs，mjs 即 module js，用这个后缀的文件一定按 ESM 解析，可以写 import express from 'express'。第二条是一劳永逸的办法：在 package.json 里把 type 字段设成 module，此后整个包下面的 js 都按 ESM 处理。

坑就出在第二条路上。素材特意演示了报错现场：把 type 改成 module 之后，原来的 server.js 也会被当成 ESM 解析，文件一进来就遇到 require，引擎不认识这个标识符，直接报错。这个错误和 Express 版本、依赖安装都无关，纯粹是解析方式选错了。理解这一条，就能解释一大半「代码没改却跑不起来」的疑难杂症。

为什么 lint 工具、构建工具的配置会有 .js、.mjs、.cjs、.ts、.mts、.cts 这么多种后缀？素材在讲到这里时给出了答案：因为不同文件要用不同模块规范解析，工具链必须让使用者能显式声明每个配置文件属于哪一套。后缀不是形式主义，而是给解析器的信号。

## 判定规则：后缀与 type 的优先级

把判定规则写成表，比讲一堆道理更清楚。

| 文件后缀 | package.json 的 type | 实际解析方式 |
|---|---|---|
| .mjs | 任意 | 一定是 ESM |
| .cjs | 任意 | 一定是 CommonJS |
| .js | 缺省或未设置 | CommonJS |
| .js | module | ESM |
| .js | commonjs | CommonJS |

这里有三条推论值得记住。第一，后缀的优先级高于 type：.mjs 永远是 ESM，.cjs 永远是 CommonJS，type 管不到它们。第二，type 只影响 .js 文件，它是给整个包设的默认解析方式。第三，同一个项目里混用两种规范是合法的，做法是用 .cjs 与 .mjs 显式区分，而不是在 type 为 module 的包里直接写 require。

素材里特意验证了这一点：node server.js 在 type 缺省时按 CommonJS 跑，node server.mjs 按 ESM 跑，两者都没问题；一旦把 type 设成 module 又用 node 去跑那个写满 require 的 server.js，就报错。这个现场对比是理解优先级的最好锚点。

下面的代码演示三种共存写法。

```javascript
// 文件：legacy.cjs，始终 CommonJS
const express = require('express');
module.exports = express;
```

```javascript
// 文件：modern.mjs，始终 ESM
import express from 'express';
export default express;
```

```json
// 文件：package.json
{
  "type": "module"
}
```

在 type 为 module 的包里，上面那个 legacy.cjs 依然能被正常 require，因为后缀已经把规范锁死了；而一个没有后缀声明的 .js 文件若写了 require，就会被按 ESM 解析并报错。这就是「后缀优先于 type」的工程价值。

## 导入导出的语义差异

两种规范不只是关键字不同，加载时机与取值方式也不同。素材在讲模块化规范回顾时把 CMD、AMD、CommonJS、ESM、UMD 一起列出，强调打包构建产物时也要选输出规范，可见规范选择贯穿开发与发布两端。

CommonJS 用 require 导入、module.exports 导出。require 是运行时的函数调用，可以在条件分支里执行，返回值就是模块导出的对象。ESM 用 import 导入、export 导出，import 声明出现在模块顶层，由解析器在编译阶段静态分析，因此可以做静态优化与依赖预取。

这个差异解释了为什么 ESM 能被打包器做摇树优化而 CommonJS 很难：静态结构让工具在打包前就知道哪些导出没人用，运行时调用则无法在编译期确定。素材在讲输出模块化标准时也提到，CommonJS 与 ESM 是构建产物最常见的两种形态，原因正是两者分别适配了不同的运行环境与优化需求。

还有一个实用细节：从前端切到 Node 时，习惯了 import 的人最省事的做法是直接用 .mjs 后缀或设 type 为 module；从 Node 老项目切到前端构建时，要意识到 require 的那套动态加载语义在浏览器里并不存在，浏览器原生只认 ESM。

## node 前缀：区分官方模块与第三方包

素材在介绍核心模块时提到一个建议：如果 Node 版本在十四以上，导入官方模块时写上 node 前缀，比如 import fs from 'node:fs'。加上前缀后，引擎在编译阶段就知道这是一个 Node 官方模块，而不是同名的第三方包。

这条建议解决的是命名冲突问题。npm 上完全可以存在一个叫 fs 的第三方包，裸写 import fs from 'fs' 时，解析结果取决于解析算法与安装情况；写成 node:fs 就没有歧义。素材特别说明，node 前缀只是在编译阶段做区分，没有其他新东西，也就是说它不改变模块行为，只改变定位方式。

用一张图把从文件到解析结果的决策链画出来，重点看后缀与 type 的先后关系。

```mermaid
flowchart TD
    A[引擎读取一个模块文件] --> B{后缀是 .mjs 或 .cjs}
    B -->|是 mjs| C[按 ESM 解析]
    B -->|是 cjs| D[按 CommonJS 解析]
    B -->|是 js| E{读取 package.json 的 type}
    E -->|type 为 module| C
    E -->|缺省或 commonjs| D
    C --> F[用 import 与 export 组织代码]
    D --> G[用 require 与 module.exports 组织代码]
```

## 包入口的五个字段

模块规范最终要落到「别人怎么引用你的包」上。素材把 package.json 里与入口相关的五个字段逐个讲过，这里按用途整理。

main 是 npm 包的入口文件，作为 require 或 import 时的默认入口。素材演示了它的降级容错：如果 main 指向的 main.js 找不到，引擎会尝试按默认的 index.js 去找；把 index.js 也改掉，就真的找不到了。这说明 main 不是绝对地址，而是一条可以被默认路径兜底的解析链。

bin 是命令行工具或可执行文件的入口。素材在讲脚手架开发时提到，bin 字段把包作为二进制文件执行时指向哪个脚本。配合 npm link 生成的软链接，就能在任意位置直接执行这个命令，相当于把它加进了环境变量。软链接的实际效果是省去每次敲完整路径。

types 是类型定义的入口，向外部暴露 TypeScript 类型。素材点出它在开源项目里用得非常多，普通业务包较少接触。

exports 是向外部暴露模块入口的字段，素材用对标UI库做了说明：exports 里带斜线的子路径可以正常导入导出，样式文件这类非 JS 资源也能通过它暴露给外部。原因在于 Node 的模块管理基于 JS 或 TS，CSS 这类资源本身不在包管理的管辖范围内，必须由 exports 显式暴露才能被引用。

module 是 ESM 的入口。素材讲得很清楚：当使用 import 方式导入时，解析会倾向走 module 字段；而 main 通常用于 CommonJS 的 require。这就是为什么很多库会同时构建 CommonJS 产物与 ESM 产物，并在入口上给两个字段。

| 字段 | 管的场景 | 素材里的关键点 |
|---|---|---|
| main | require 或 import 的默认入口 | 找不到时降级到 index.js |
| bin | 可执行文件入口 | 配合软链接全局调用 |
| types | TypeScript 类型定义入口 | 开源项目常用 |
| exports | 对外暴露模块与子路径 | 可暴露非 JS 资源 |
| module | ESM 导入入口 | 与 main 构成双产物 |

## 双产物包为什么需要两个入口

素材最后把这件事收束到模块化规范上：产物会同时构建 CommonJS 版与 ESM 版，入口也要给两个，一个是 main，一个是 module。前面加 node 前缀、用 import 导入时，倾向走 module；用 require 导入时，走 main。

这么做的直接收益是兼容两类消费者。老项目用 require 加 CommonJS 产物，新项目用 import 加 ESM 产物，同一份源码发布一次就能覆盖。代价是构建配置要产出两套文件，入口字段必须与产物路径严格对应，否则会出现「包装上了但导入失败」。

这里有一个真实的坑：如果包把 type 设成 module，main 指向的却是一个写着 require 的 .js 文件，那么 require 这个包时会按 ESM 解析 main 文件并报错。解决办法是把 CommonJS 产物写成 .cjs 后缀，或把 ESM 产物写成 .mjs 后缀，用后缀消除歧义。素材里那句「后缀优先于 type」在这里再次派上用场。

## 三个高频坑点与边界

第一个坑是全局改 type 引发连锁报错。现状是把 type 设成 module 后，项目里所有老 .js 文件的 require 全部失效。原因是 type 是包级设置，影响范围内所有 .js。解法是二选一：要么把老文件改成 .cjs，要么不改 type 而把新文件写成 .mjs，不要试图在一个 type 为 module 的包里混写裸 require。

第二个坑是入口字段与产物不匹配。现状是 main 指向的文件存在，但导出的是另一个规范的产物，require 进来拿不到预期对象。原因是字段含义与产物形态脱节。解法是在发布前用最小脚本分别验证 require 包名与 import 包名两条路径，确保两个入口都能跑通。

第三个坑是把软链接当成依赖安装。现状是本地用软链接调通了命令，换台机器就找不到。原因是软链接只存在于当前环境，不会随包发布。解法是区分本地联调与正式发布，软链接只用于前者，后者必须走正常的依赖安装流程。

还有一个边界要说清：node 前缀只解决定位歧义，不解决规范混用。写成 import fs from 'node:fs' 依然要求当前文件按 ESM 解析；如果文件被判定为 CommonJS，这行 import 照样报错。定位方式与解析方式是两件事。

## API 速览

下列标识符均来自素材中模块系统与包入口的真实内容。

| 标识符 | 语义 |
|---|---|
| require | CommonJS 的导入方式 |
| module.exports | CommonJS 的导出方式 |
| import | ESM 的导入声明 |
| export | ESM 的导出声明 |
| type | package.json 中声明模块规范类型的字段 |
| main | npm 包默认入口，找不到时降级到 index.js |
| bin | 可执行文件的入口字段 |
| types | 类型定义入口 |
| exports | 对外暴露模块入口与子路径 |
| module | ESM 导入时的入口字段 |
| node 前缀 | 编译阶段区分官方模块与第三方包 |
| npm link | 生成软链接，供全局调用命令 |

## Demo 简单示例

下面用一个最小包演示双规范共存与双入口配置。

```javascript
// 文件：index.cjs
const { readFileSync } = require('node:fs');
module.exports = { readFileSync };
```

```javascript
// 文件：index.mjs
import { readFileSync } from 'node:fs';
export { readFileSync };
```

```json
// 文件：package.json
{
  "name": "demo-kit",
  "type": "module",
  "main": "./index.cjs",
  "module": "./index.mjs",
  "exports": {
    ".": {
      "import": "./index.mjs",
      "require": "./index.cjs"
    }
  },
  "bin": {
    "demo-kit": "./cli.mjs"
  }
}
```

配置里 type 设为 module，因此默认 .js 按 ESM 解析；但 CommonJS 产物用 .cjs 写出，后缀优先，require 这条路径依然成立。exports 用条件导出把 import 与 require 分别指到对应产物，比只靠 main 与 module 更明确。bin 指向一个无后缀声明的入口文件，需要带上正确的执行头，配合软链接才能在全局调用。

三种验证方式缺一不可：node -e 里用 require 引一次，动态 import 引一次，再执行一次 bin 指向的命令。只验证其中一条，另外两条出错的概率很高。

## 项目难点与解决方案

### 难点一：切换 type 后老代码集体报错

现状是给包加上 type 为 module 之后，原有 .js 文件里的 require 全部失效。原因是 type 的作用域是整个包，所有未显式声明后缀的 .js 都被重新解释。解法是给 CommonJS 文件统一改成 .cjs 后缀，用后缀锁定解析方式；如果改动面太大，就撤掉 type，把需要 ESM 的文件改成 .mjs，逐步迁移。

### 难点二：双产物包的入口配错

现状是包能安装、import 能用，但 require 进来是一个空对象或报错。原因是 main 指向的文件与它的后缀、type 组合之后被按另一种规范解析。解法是用 exports 的条件导出显式分流，并在发布脚本里跑两条冒烟验证，分别覆盖 require 与 import。

### 难点三：官方模块与同名第三方包冲突

现状是导入 fs 或 path 时拿到的不是预期的内置模块行为。原因是裸标识符既可能解析到内置模块，也可能解析到安装的同名包。解法是十四以上版本统一写 node 前缀，把定位意图写进代码，编译阶段就能确定目标。

## 面试考点精讲

### 题目1：Node 里 CommonJS 和 ESM 用哪个，是谁决定的？

**【标准答案】**
> 由文件后缀和 package.json 的 type 字段共同决定，后缀优先于 type；Node 默认按 CommonJS 解析普通 .js 文件。

① **默认行为**：Node 的引擎同时支持两种规范，不做任何配置时默认 CommonJS，所以一个普通 .js 文件里写 require 能直接跑。这是老项目里 require 遍地的原因，也是默认路径。

② **两条切换路径**：想用 ESM，要么把文件后缀写成 .mjs，要么在 package.json 里把 type 设成 module，此后包内 .js 都按 ESM 解析。素材把后者称为一劳永逸的办法，但也正是它最容易引发连锁报错。

③ **优先级关系**：后缀的优先级高于 type。.mjs 永远是 ESM，.cjs 永远是 CommonJS，type 只影响未显式声明的 .js 文件。因此同一个项目里混用两种规范的合法做法是用 .cjs 与 .mjs 区分，而不是在 type 为 module 的包里裸写 require。

④ **典型报错归因**：把 type 改成 module 后，原来的 server.js 被按 ESM 解析，遇到 require 就抛错，报的是标识符不认识，与依赖安装无关。能把这个报错直接归因到解析方式，是本题的高分点。

**【机制串联】**
引擎读取文件 → 看后缀是否为 .mjs 或 .cjs → 是则直接定规范 → 否则读 package.json 的 type → module 走 ESM → 缺省或 commonjs 走 CommonJS。

**【场景延伸】**
- 面试官问为什么工具配置文件有 .js、.mjs、.cjs 多种后缀。答：因为每份配置要用不同规范解析，后缀是给解析器的显式信号。
- 面试官问能否在同一个文件里同时写 require 与 import。答：不能，一个文件只有一种解析方式；要混用只能拆成不同后缀的文件。

**【追问】**
- 把 type 设成 module 后，.cjs 文件会受影响吗？答：不会，后缀优先于 type，.cjs 始终按 CommonJS 解析。
- 缺省 type 时 .mjs 文件按什么解析？答：按 ESM，与 type 无关。

**【易错】** 把解析错误归咎于依赖没装好或语法写错，看不到 type 对包内所有 .js 的影响，是这类问题最常见的误判。

### 题目2：package.json 里 main、bin、types、exports、module 分别管什么？

**【标准答案】**
> main 管默认入口并降级到 index.js，bin 管可执行入口，types 管类型，exports 管对外暴露，module 管 ESM 导入入口。

① **main 的解析链**：它是 npm 包作为 require 或 import 时的默认入口。素材演示过降级容错：main 指向的文件找不到时，会尝试默认的 index.js；把 index.js 也改名才真的解析失败。理解这条链，就能解释很多「main 写了却还找得到」的现象。

② **bin 与软链接**：bin 是包作为可执行文件时的入口，通常配合 npm link 生成软链接，把命令注册到全局，效果类似加入环境变量，可以在任意位置调用。软链接只在本地联调生效，不随包发布。

③ **types 与 exports**：types 指向类型定义入口，向外部暴露 TypeScript 类型，开源项目里用得多。exports 负责对外暴露模块入口与子路径，还能把样式这类非 JS 资源显式暴露出去，因为 Node 的模块管理基于 JS 或 TS，管不到 CSS。

④ **module 与双产物**：module 是 ESM 导入时倾向走的入口，main 通常服务 CommonJS。两者并存是因为库要同时构建两种规范的产物，分别适配老项目与新项目；入口字段必须与产物后缀严格对应，否则 import 能跑而 require 失败。

**【机制串联】**
发布包 → 构建 CommonJS 与 ESM 两套产物 → main 与 module 分别指向 → exports 用条件导出按 import 或 require 分流 → 消费者按自己的规范拿到对应产物。

**【场景延伸】**
- 面试官问一个库要不要同时给 main 和 module。答：要，只要它同时支持 require 与 import 两类消费者，两个入口分别指向两种规范的产物。
- 面试官问样式文件怎么让外部 import。答：通过 exports 显式暴露子路径，因为模块管理本身不处理非 JS 资源。

**【追问】**
- main 找不到时会发生什么？答：降级尝试默认的 index.js，两者都找不到才解析失败。
- bin 字段配合什么命令实现全局调用？答：配合 npm link 生成的软链接。

**【易错】** 以为 main 是唯一入口，忽略 module 与 exports 的分流作用，导致包只在一种规范下可用。

### 题目3：为什么要用 node 前缀导入内置模块，它能解决什么问题？

**【标准答案】**
> node 前缀在编译阶段就把标识符标记为 Node 官方模块，避免与同名的第三方包混淆，它只改变定位方式，不改变模块行为。

① **解决的歧义**：裸写 import fs from 'fs' 时，fs 既可能是内置模块，也可能是安装的同名第三方包，解析结果依赖环境与算法。写成 node:fs 后，引擎在编译阶段就知道目标是官方模块，歧义被消除。

② **作用阶段**：素材明确指出，node 前缀只是在编译阶段做区分，没有任何其他新东西。也就是说它不加载额外能力、不改变导出内容，仅仅把定位意图写进代码。

③ **版本前提**：这个写法建议用在十四以上的 Node 版本。版本过低时不支持该前缀，因此在老项目里要先确认运行时版本再迁移。

④ **不能解决的事**：node 前缀不解决规范混用。写成 import fs from 'node:fs' 依然要求当前文件按 ESM 解析；如果文件被判定为 CommonJS，这行 import 照样报错。定位方式与解析方式是两个独立问题，不能互相替代。

**【机制串联】**
源码里写 node 前缀 → 编译阶段标记为内置模块 → 解析器跳过第三方包查找 → 直接定位到官方模块 → 行为与普通导入一致。

**【场景延伸】**
- npm 上存在一个与内置模块同名的包。答：用 node 前缀即可无条件定位到内置模块，不受安装情况影响。
- 面试官问加前缀后性能会不会变好。答：不会，它只改变定位方式，不改变模块行为或加载性能。

**【追问】**
- node 前缀能用在 require 里吗？答：能，require('node:fs') 同样表明内置模块意图，关键点在于编译阶段的区分。
- 文件被按 CommonJS 解析时写 import fs from 'node:fs' 会怎样？答：会报错，因为 import 声明本身不被 CommonJS 解析接受，与前缀无关。

**【易错】** 把 node 前缀当成某种新的模块规范或性能优化，忽略它只是编译阶段的定位标记，且不能替代后缀与 type 的解析判定。

## 参考文档

- https://nodejs.org/api/modules.html
- https://nodejs.org/api/esm.html
- https://nodejs.org/api/packages.html
- https://nodejs.org/api/modules.html#modules_package_json
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
- https://docs.npmjs.com/cli/v10/configuring-npm/package-json
- https://nodejs.org/api/packages.html#conditional-exports

## 总结

Node 的模块规范是文件的属性，不是团队的风格偏好。判定顺序很硬：.mjs 一定 ESM，.cjs 一定 CommonJS，普通 .js 才看 package.json 的 type，缺省走 CommonJS，设为 module 走 ESM。把 type 改成 module 会让包内所有 .js 按 ESM 解析，裸写 require 必然报错，这是最常见的连锁故障。发布包时，main 管默认入口并会降级到 index.js，bin 管可执行入口并配合软链接全局调用，types 管类型，exports 管对外暴露与子路径，module 管 ESM 导入，双产物包靠 main 与 module 加 exports 条件导出同时服务两类消费者。node 前缀在编译阶段标记内置模块，消除与同名第三方包的歧义，但既不改变行为，也不替代解析判定。把这四层分清，混用 require 与 import 的报错就不再是玄学。
