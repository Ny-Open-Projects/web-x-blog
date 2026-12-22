---
disableNunjucks: true
title: "webpack5 相比 webpack4 更新了什么"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# webpack5 相比 webpack4 更新了什么
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 24 分钟

「webpack5 更新了什么」是工程化面试的高频题。这道题难在它没有一个标准答案的清单，很多人能零碎说出几个点，但讲不成体系，也说不清哪些是开箱即用、哪些是实验特性、哪些只是内部优化。这篇按一条清晰的线来组织，先把更新分成看不见的内部优化、看得见的小变化、一个大变化三类，再逐个说清楚每个变化怎么用、解决了什么问题、面试该怎么答。要注意 webpack4 的生态太经典，导致 webpack5 的市场普及偏慢，但正因为新，面试反而爱考。

## 你将学到

- webpack5 更新的整体分类框架，怎么在面试里有条理地回答
- output.clean 如何内置清除输出目录，替代 clean-webpack-plugin
- experiments.topLevelAwait 如何让模块顶层直接 await，以及它的打包原理
- tree-shaking 与作用域提升更智能体现在哪些具体场景
- 持久化缓存的类型与配置，filesystem 相比 memory 的提速效果
- 四种资源模块 type 的用法，如何替代 file、url、raw 三类 loader
- Module Federation 作为最大变化的定位，以及这道题的答题结构

## 一、先建立答题框架：更新分三类

面对这道题，最忌讳想到哪说到哪。先给变化分类，回答立刻有条理。

webpack5 的更新可以分成三类。

第一类是看不见的内部优化。主要是打包算法层面的改进，比如更智能的 tree-shaking、更彻底的作用域提升。这些变化开发者感知得到结果，打包体积变小了，但不需要改配置，也说不清内部细节。面试时点到即可。

第二类是看得见的小变化。包括清除输出目录内置、顶层 await、持久化缓存开箱即用、资源模块内置这几项。这些变化要么改了配置写法，要么新增了能力，是能上手验证的，要说清楚怎么用。

第三类是一个大变化，就是 Module Federation 联邦模块。这是 webpack5 最具革命性的能力，支持多个独立构建的应用互相共享模块，值得单独一篇讲，这里只点出它的定位。

```text
webpack5 更新
├── 看不见的内部优化：tree-shaking、作用域提升更智能
├── 看得见的小变化
│   ├── output.clean 清目录内置
│   ├── topLevelAwait 顶层 await
│   ├── 持久化缓存开箱即用
│   └── 资源模块内置
└── 一个大变化：Module Federation 联邦模块
```

记住这个框架，面试时先抛出分类，再逐类展开，回答立刻显得有结构。

## 二、清除输出目录内置

webpack4 时代，每次打包前要手动清空 dist 目录，否则上一次构建留下的旧文件会一直堆在里面。这件事靠 clean-webpack-plugin 这个插件做。

```js
// webpack4 写法：借助插件清目录
const { CleanWebpackPlugin } = require('clean-webpack-plugin');

module.exports = {
  plugins: [
    new CleanWebpackPlugin()
  ]
};
```

webpack5 把这件事内置了，不用装任何插件，加一个配置就行。

```js
// webpack5 写法：内置配置
module.exports = {
  output: {
    clean: true
  }
};
```

output.clean 设为 true，每次构建前会自动清空输出目录。官方那个 clean-webpack-plugin 也只支持到 webpack4，升级到 webpack5 后本来就该换掉。

验证方法很直观。先在 dist 里手动放两个无关文件 a.js 和 b.txt，然后重新打包。打包完成后会发现这两个文件不见了，说明清目录生效了。

```text
打包前 dist：
  main.js
  a.js      ← 手动加的
  b.txt     ← 手动加的

output.clean: true 重新打包后 dist：
  main.js
  a.js、b.txt 已被清除
```

这属于典型的开箱即用类变化，配置一行，插件都不用装。

## 三、Top Level Await：模块顶层直接 await

await 关键字按语法规定只能在 async 函数里用。想在模块顶层 await 一个异步结果，以前必须包一层函数。

```js
// 以前：顶层想 await 得套 async 函数
async function bootstrap() {
  const data = await fetch('./api/data').then(function (r) {
    return r.json();
  });
  console.log(data);
}

bootstrap();
```

webpack5 开启了顶层 await 的支持后，就能在模块最外层直接写 await。

```js
// webpack5：experiments 里开启
module.exports = {
  experiments: {
    topLevelAwait: true
  }
};
```

```text
// 开启后模块顶层可以直接 await（示意，ESM 模块顶层语法）
const data = await fetch('./api/data').then(function (r) {
  return r.json();
});

console.log(data);
```

为什么把它放进 experiments？因为顶层 await 是 JavaScript 语言层面的提案，官方还没有彻底定稿。webpack 把一个尚未最终标准化的特性归到实验性配置里，意思是能用，但行为和语法细节未来可能调整，升级时要留意。

打包原理是这道题的加分点。看 webpack5 的产物会发现，那些顶层的 await 代码被包进了一个 async 的立即执行函数里。await 之所以合法，是因为它实际落在一个 async 函数体内。

```js
// 打包产物的简化形态：顶层代码被 async IIFE 包住
(async function () {
  const data = await fetch('./api/data').then(function (r) {
    return r.json();
  });
  console.log(data);
})();
```

原本的顶层代码被整体塞进一个立即执行的 async 函数，await 自然就合法了。理解了这一点，就不用死记硬背，能从编译结果推出原理。

## 四、打包体积优化：看不见的内部改进

第三项变化是打包体积优化。tree-shaking、作用域提升这些算法在 webpack5 里判定更智能了，能省掉更多冗余代码。这类变化感知得到结果，但不用改配置，也说不清内部细节，属于面试里点到即止的部分。

看两个具体例子就能体会它智能在哪。

第一个例子是单 console 入口。入口文件里只有一句 console.log，没有任何依赖。webpack4 打包后还会残留一个立即执行函数把这句包起来，webpack5 优化到直接只输出那一句，外面的壳子全省了。

```js
// 入口：只有一句 console
console.log('hello');

// webpack4 产物大致：还包着一层函数
(function () {
  console.log('hello');
})();

// webpack5 产物大致：只剩核心代码
console.log('hello');
```

第二个例子是深依赖链裁剪。假设入口 index2 导入了模块 A，A 里导出了 f1 和 f2 两个函数，A 又导入模块 B，B 里导出 f3 和 f4。而 index2 实际只用到了 f1 和 f4。

```text
// A.js
export function f1() { console.log('f1'); }
export function f2() { console.log('f2'); }
export { f3, f4 } from './B';

// B.js
export function f3() { console.log('f3'); }
export function f4() { console.log('f4'); }

// index2.js：只用 f1 和 f4
import { f1 } from './A';
import { f4 } from './B';

f1();
f4();
```

webpack4 面对这种跨模块的深依赖链分析不出来，会把 f1 到 f4 的函数都保留。webpack5 能把三个模块裁到只剩两条 console 语句，用不到的函数全没了。

```js
// webpack5 优化后的产物核心
console.log('f1');
console.log('f4');
```

这就是所谓的优化到头。面试时能举出这种具体例子，比空说 tree-shaking 更智能有说服力。

## 五、持久化缓存开箱即用

第四项变化是缓存。webpack4 时代想给打包结果提速，得装 cache-loader 把中间结果缓存下来。webpack5 默认就开启了缓存。

默认缓存类型是 memory，也就是缓存在内存里。

```js
// webpack5 默认行为：缓存到内存
module.exports = {
  cache: {
    type: 'memory'
  }
};
```

内存缓存有两个问题。一是易失，关掉编辑器进程就没了，下次还得从头打包；二是占内存，项目大了缓存本身就消耗不少内存。所以生产上更推荐改成 filesystem，把缓存落盘。

```js
module.exports = {
  cache: {
    type: 'filesystem',
    cacheDirectory: path.resolve(__dirname, 'node_modules/.cache/webpack')
  }
};
```

cache.type 设成 filesystem，再用 cacheDirectory 指定缓存目录，一般放在 node_modules/.cache/webpack 下。这样缓存能跨进程保留，关掉编辑器再打开依然命中。

提速效果是可实测的。首次打包大约 1220 毫秒，第二次打包降到 449 毫秒。原因很直接，依赖那一大坨 node_modules 不用重新读取和解析了，直接用缓存结果合并。升级到 webpack5 后，cache-loader 就可以卸掉了，它做的事已经被内置。

```text
首次打包：1220ms  →  全量解析依赖
二次打包：449ms   →  依赖走缓存，只处理变化部分
```

这道题答到「默认 memory、可改 filesystem、淘汰 cache-loader、有实测提速数字」，基本就完整了。

## 六、资源模块内置：配置变动最大

第五项也是最后一项小变化，资源模块。这是配置层面变动最大的一项。webpack4 处理图片和文本要装三类 loader，webpack5 天生支持资源模块，只配置不装包。

先看 webpack4 的写法，处理不同资源要装不同的 loader。

```js
// webpack4：处理资源要装 file-loader / url-loader / raw-loader
module.exports = {
  module: {
    rules: [
      { test: /\.png$/, use: 'file-loader' },
      { test: /\.jpe?g$/, use: 'url-loader' },
      { test: /\.txt$/, use: 'raw-loader' }
    ]
  }
};
```

webpack5 用 type 字段替代这些 loader，一共四种 type。

```js
module.exports = {
  module: {
    rules: [
      { test: /\.png$/, type: 'asset/resource' },
      { test: /\.jpe?g$/, type: 'asset/inline' },
      { test: /\.txt$/, type: 'asset/source' },
      {
        test: /\.gif$/,
        type: 'asset',
        parser: {
          dataUrlCondition: {
            maxSize: 4 * 1024
          }
        }
      }
    ]
  },
  output: {
    assetModuleFilename: 'assets/[hash][ext][name]'
  }
};
```

逐个说清楚四种 type 的对应关系。

asset/resource 生成一个独立文件，相当于原来的 file-loader。PNG 走这个 type，打包后会在 assets 目录下生成实际文件，代码里拿到的是文件引用路径。

asset/inline 把资源转成 dataURL 内联进代码，不落盘，相当于原来的 url-loader。JPG 走这个 type，打包后代码里拿到的是一长串 data 开头的 base64 字符串。

asset/source 导出资源的原始内容字符串，相当于原来的 raw-loader。TXT 走这个 type，文本内容会作为字符串被导出。

asset 是前两种的自动二选一。配了 dataUrlCondition.maxSize 作为阈值，小于阈值的走 inline 变 dataURL，大于阈值的走 resource 生成文件。GIF 走这个 type，一个 300KB 的 GIF 超过 4KB 阈值就生成文件，把阈值改成 400KB 后它就变成 dataURL 了。

output.assetModuleFilename 定义生成文件的命名规则，hash 是内容哈希，ext 是扩展名，name 是原文件名。

```text
asset/resource  → 生成文件      → 替代 file-loader
asset/inline    → 转 dataURL    → 替代 url-loader
asset/source    → 导出原文字符串 → 替代 raw-loader
asset           → 按 maxSize 二选一 → 自动判断小内联大落盘
```

验证每种 type 的方法就是打包后看产物。PNG 生成了文件，JPG 变成 dataURL，TXT 导出了文本，GIF 随阈值变化在文件和 dataURL 之间切换。亲手验证一遍，四种 type 的区别就记住了。

## 七、一个大变化：Module Federation

前面五项都是小变化，真正的大变化只有 Module Federation，中文叫联邦模块。

它解决的问题是多个独立应用之间的模块共享。以前想把 A 项目的组件给 B 项目用，要么发布成 npm 包，要么复制代码，都要走构建和发布的流程。联邦模块允许一个应用在运行时直接加载另一个应用暴露出来的模块，两个应用可以独立开发、独立部署，互不阻塞。

这项能力足够复杂，值得单独展开讲配置和工作原理，这里不深入。面试时被问到 webpack5 更新，答出「最大的变化是联邦模块，支持应用间运行时共享模块，具体单讲」，就说明你知道重点在哪。

要提醒一句，很多人把联邦模块和前面五项并列，这是答法上的扣分点。它是架构级的变化，而前面那些是配置和内部优化层面的，量级不同，分开说才显得思路清楚。

## 八、这道题的完整答题结构

把前面内容收拢成一份可以直接用的答题模板。

先抛分类框架。webpack5 的更新可以分三类，看不见的内部优化、看得见的小变化、一个大变化。

再说小变化，逐条点出关键词。清目录内置用 output.clean 替代插件；顶层 await 用 experiments.topLevelAwait 开启，打包本质是包进 async 立即执行函数；体积优化是 tree-shaking 和作用域提升更智能，感知得到但不用管细节；持久化缓存默认 memory 可改 filesystem，二次打包从 1220 毫秒降到 449 毫秒；资源模块内置四种 type，替代三类 loader。

最后点出大变化。最大的变化是 Module Federation 联邦模块，支持应用间运行时共享模块，单独一篇讲。

```text
答题三步
① 分类：内部优化 / 小变化 / 大变化
② 小变化逐条：clean、topLevelAwait、体积、缓存、资源模块
③ 大变化：Module Federation，点出定位
```

按这个结构回答，既不会漏点，也不会显得杂乱。面试官追问哪一条，再展开对应的细节。

## 九、topLevelAwait 的限制与注意事项

顶层 await 虽然好用，但有几条限制必须知道，否则踩坑时找不到原因。

第一，顶层 await 只能用在 ESM 模块里。CommonJS 模块是同步加载模型，没有异步依赖的概念，无法支持顶层 await。项目里如果混用了 require 和 import，出问题的往往是那些还在用 CommonJS 的文件。

第二，顶层 await 会让依赖它的模块变成异步加载。一个模块里有了顶层 await，它就成了一个异步模块，所有 import 它的模块都要等它 await 完成才能继续执行。这在构建产物里体现为前面说的那层 async 包装会沿依赖链向上传播。如果await 的是一个很慢的请求，整条依赖链的初始化都会被拖住。

第三，它仍是实验特性。webpack5 把它放在 experiments 下，意味着配置语法和行为细节在未来版本可能调整。团队里用它可以，但要锁好 webpack 版本，升级时专门回归这一块。

第四，错误处理的写法要跟上。顶层 await 抛出的错误会变成模块加载失败，不能像普通函数那样用 try 包住局部调用就完事。想给整个初始化兜底，把 await 放进一个带 try 的异步函数里更稳妥。

```js
async function loadConfig() {
  try {
    const res = await fetch('./config.json');
    return await res.json();
  } catch (error) {
    console.error('配置加载失败', error);
    return {};
  }
}
```

这样即使请求失败，模块也能继续初始化，不至于整页白屏。

## 十、持久化缓存的失效与调试

持久化缓存用起来简单，但缓存什么时候失效、怎么排查缓存导致的问题，是工程里绕不开的话题。

webpack 会根据配置、依赖版本、源文件等计算出缓存的键。只要这些输入变了，缓存自然失效，重新构建。大多数时候不用手动干预。

但有时改了配置却发现构建结果没变，怀疑是缓存作祟。这时有几个排查手段。

可以先关闭缓存对比。把 cache 设成 false 重新构建，如果结果和开缓存时不一样，基本可以确定是缓存命中了旧数据。

```js
module.exports = {
  cache: false
};
```

也可以直接删掉缓存目录，让下一次构建强制全量重来。前面配置里缓存放在 node_modules/.cache/webpack，把这个目录清掉即可。

还有一点，不同环境要用不同的缓存名。如果开发和生产共用一份缓存目录，而两边配置不同，可能互相污染。用 name 字段给缓存分组是个好习惯。

```js
module.exports = {
  cache: {
    type: 'filesystem',
    name: process.env.NODE_ENV + '-cache'
  }
};
```

这样开发环境和生产环境各有各的缓存，互不干扰。

## 十一、资源模块的命名与优先级

资源模块用得多，有两个细节值得单独说清楚，生成文件的命名和规则匹配的优先级。

先看命名。assetModuleFilename 支持占位符，常用的有这几个。

```text
[hash]  内容的哈希值，内容变则哈希变
[ext]   文件的扩展名，含点号
[name]  原始文件名，不含扩展名
[path]  相对入口的路径
```

配置 `assets/[hash][ext][name]` 生成的文件会放进 assets 目录，名字里带哈希和扩展名。加哈希的好处是内容不变文件名就不变，浏览器可以放心缓存。

再看匹配优先级。当一个文件同时命中多条规则时，webpack5 有一套确定性的顺序。规则越具体越优先，asset/inline、asset/resource、asset/source 这些具体 type 的优先级高于通用的 asset。写规则时如果有重叠，最好让具体规则排在前面，并确认自己想要的 type 生效。

验证方法依然是看产物。不确定某张图走了哪条规则，就看它是生成了文件还是变成了 dataURL，对照配置推断命中的是哪一条。

## 十二、从 webpack4 迁移的实际步骤

知道更新了什么，还要知道怎么平滑迁移。直接大版本号升级最容易出问题，按步骤来稳一些。

第一步，升级依赖本身。webpack 升到 5，webpack-cli 也要配套升级，两者版本要兼容。

第二步，处理被移除的 Node 核心模块 polyfill。webpack4 会自动给 node 的核心模块注入 polyfill，webpack5 去掉了这个行为。项目里如果用了 crypto、path 这些模块的浏览器版本，会报找不到模块。解决办法是安装对应的浏览器版包，或者配置 fallback。

```js
module.exports = {
  resolve: {
    fallback: {
      path: require.resolve('path-browserify')
    }
  }
};
```

第三步，替换被淘汰的 loader。装了 file-loader、url-loader、raw-loader 的项目，改用资源模块的 type，把这些依赖从 package.json 里移除。

第四步，处理插件变化。clean-webpack-plugin 换成 output.clean，cache-loader 去掉改用内置缓存。其它插件也要确认是否支持 webpack5，不支持的找替代。

第五步，跑一遍构建看报错，逐个解决。核心模块缺失、插件不兼容、配置写法过时是最常见的三类报错。

这套流程走下来，大部分项目都能平稳升级。面试里如果被问到迁移经验，能说出自带填充被移除和 loader 替换这两处，就很有实操感了。

## 十三、vol-stat 与构建分析

升级 webpack5 后想确认优化到底有没有生效，光看打包时间不够，得看产物构成。webpack 的构建统计和可视化分析工具能帮上忙。

用命令行参数生成统计文件。

```bash
npx webpack --stats-error-details --json > stats.json
```

拿到 stats.json 后，可以丢进可视化分析工具，看每个模块占了多大体积、哪些依赖是意外打进来的。tree-shaking 有没有生效，对比升级前后同一模块在产物里还在不在就知道了。

这里想强调的是方法论。像体积优化这类看不见的变化，只有用数据才能验证。面试里说「webpack5 打包更小」，如果能补一句「用构建统计对比产物，确认无用函数被裁掉」，就从一个结论变成了一次可复现的验证，分量完全不同。

## 十四、为什么 webpack5 普及慢

这道题有时会追问，既然 webpack5 有这么多改进，为什么推广了好几年还不普及。理解背后的原因，能体现对工程生态的观察。

第一个原因是 webpack4 太经典。大量现存项目基于 webpack4 的生态搭建，配置、loader、插件都是围绕它写的，迁移成本高。只要旧版本还能满足需求，团队就没有强动力升级。

第二个原因是升级有破坏性变化。前面讲的自带填充移除、loader 淘汰、插件不兼容，每一项都意味着迁移时要改代码、改配置、重新回归。不是改个版本号就能了事的。

第三个原因是新特性未必每个项目都需要。资源模块、顶层 await 这些确实好用，但对很多只需要打几个 JS 文件的简单项目来说，webpack4 已经够用，升级带来的收益不足以抵消风险。

但对求职者来说，这恰恰是机会。正因为普及慢、很多人不熟悉，面试才爱考。把它讲清楚，就是拉开差距的地方。

## 十五、清目录的安全边界

output.clean 虽然方便，但用不好会误删文件。它清空的是整个 output.path 目录，也就是 dist 里的一切。如果在 dist 里放了不该被清的东西，一次构建就没了。

有个真实场景。有人把一份固定的配置文件和构建产物一起放在 dist，每次打包都被清掉，只能手动补回来。正确做法是把这类不参与构建的文件放到 public 目录，让 webpack 通过拷贝插件复制过去，而不是直接放进输出目录。

```js
module.exports = {
  output: {
    path: path.resolve(__dirname, 'dist'),
    clean: true
  }
};
```

还有一点，clean 支持函数形式的 keep 配置，可以保留指定文件。

```js
module.exports = {
  output: {
    clean: {
      keep: function (asset) {
        return asset === 'important.txt';
      }
    }
  }
};
```

keep 函数对每个资源调用，返回 true 就保留。大多数项目用不到，但知道有这个口子，遇到需要保留文件的场景不至于束手无策。

## 十六、面试追问的应对节奏

这类「更新了什么」的问题，面试官往往不会停在第一问，而是顺着你的回答往下钻。掌握应对节奏，比背更多细节更重要。

常见的追问路线有三条。你说到清目录，他可能问 old 插件为什么不能用；你说到缓存，他可能追问缓存键怎么算、什么时候失效；你说到资源模块，他可能让你对比四种 type 的适用场景。每一条都要能往下接一两层。

应对的原则是，每个点都准备好「是什么、怎么用、原理是什么、有什么坑」这四层。第一层人人会说，拉开差距的是后三层。比如顶层 await，说出怎么开启只是第一层，能讲出打包成 async 立即执行函数是第二层，能指出它会让依赖链变异步、必须锁版本是第三层。

还有一条，不确定的地方要诚实。联邦模块如果没深入用过，就明确说知道它的定位和用途、细节还在学习，不要硬编配置骗过去。面试官更在意思路清楚和态度诚实，而不是每个点都背得滚瓜烂熟。

## 十七、tree-shaking 为什么能裁掉函数

要说清体积优化，绕不开 tree-shaking 的原理。它的基础是 ESM 的静态结构。ESM 的 import 和 export 在编译期就能确定，模块依赖关系是静态的，不依赖运行时才执行的代码。正因为静态可分析，打包器才能在构建时判断哪些导出从来没被用到。

```js
// math.js：导出三个函数
export function add(a, b) {
  return a + b;
}

export function subtract(a, b) {
  return a - b;
}

export function multiply(a, b) {
  return a * b;
}
```

```js
// main.js：只用 add
import { add } from './math';

console.log(add(1, 2));
```

打包时打包器看到 main 只导入了 add，subtract 和 multiply 没有任何地方引用，就可以把它俩从产物里去掉。这是 tree-shaking 最基本的工作方式。

webpack5 更智能的地方在于跨模块、深层次的依赖分析。前面那个 f1 到 f4 的例子里，中间隔着 A 和 B 两层模块，webpack4 的追踪能力不够，只能保守地把所有函数都留着；webpack5 能顺着引用链一路追到底，确认 f2 和 f3 确实没人用，放心裁掉。

还有一点常被忽略，tree-shaking 生效的前提是代码没有副作用。如果一个模块顶层有立即执行的逻辑，比如修改全局变量、发起请求，打包器不敢随便删，因为删了会改变程序行为。想让 tree-shaking 充分发挥作用，模块要尽量写成纯函数，把副作用收敛到明确的入口。在 package.json 里用 sideEffects 字段声明哪些文件有副作用，也能帮打包器做判断。

```json
{
  "sideEffects": false
}
```

声明为 false 表示整个包都没有副作用，打包器可以大胆裁剪。这是库作者常用的优化手段。

## 十八、作用域提升的实际收益

作用域提升是另一项内部优化，它和 tree-shaking 经常配合出现。传统打包会把每个模块包进一个独立函数，模块之间靠这个函数传递依赖。作用域提升则尽量把多个模块的代码平铺到同一个作用域里，去掉那些包裹函数。

看一个最直观的对比。

```text
// 两个简单模块（示意）
// a.js
export const value = 42;

// b.js
import { value } from './a';
console.log(value);
```

传统打包会生成类似这样的结构，每个模块一个函数包裹。

```text
(function(modules) {
  // 模块注册表与加载逻辑
})({
  './a.js': function(module, exports) {
    module.exports = 42;
  },
  './b.js': function(module, exports) {
    console.log(42);
  }
});
```

作用域提升后，模块边界被抹平，代码被平铺。

```text
console.log(42);
```

少了模块注册表、少了包裹函数、少了运行时加载逻辑，体积和运行时开销都降下来了。这也是为什么那个只有一句 console 的入口，webpack5 能优化到只剩那句话本身。

面试里把 tree-shaking 和作用域提升分开讲清楚，一个负责去掉没用的代码，一个负责压平剩下的代码结构，两者配合让产物更小，回答就相当完整了。

## 十九、一个小提醒：版本普及与学习节奏

前面说过 webpack4 生态太经典，导致 5 普及偏慢。对正在求职或刚入行的人，这里有个学习节奏的建议。

不必急着把项目全升到 5，但要理解两者的差异。因为面试考的是认知，不是你项目里用的是哪个版本。哪怕日常工作还在维护 webpack4 的老项目，只要把这篇讲的差异搞清楚，被问到时照样能答得出来。

反过来说，如果只会配 webpack4 那一套，看到 webpack5 的配置会觉得处处陌生，output.clean、资源模块的 type、experiments 这些词都没概念，面试就很难接住。花一点时间把这些新写法过一遍，性价比很高。

学习的顺序建议是先从能看见的入手。清目录、资源模块、缓存这三样改配置就能验证，最容易建立体感；再看顶层 await 这类需要理解原理的；联邦模块留到专门研究架构时再深入。先易后难，每一层都能落地，比一上来啃最难的联邦模块要顺得多。

## 常见坑

**坑一：把更新点并列罗列，没有分类。** 答题时一股脑说出五六个变化，听起来杂乱。先分三类，内部优化、小变化、大变化，回答立刻有条理。

**坑二：把联邦模块和清目录、缓存并列。** 联邦模块是架构级的大变化，其它是配置和优化层面的，量级不同，要单独点出来。

**坑三：忘记清目录插件只支持到 webpack4。** 升级到 5 后 clean-webpack-plugin 用不了，要换成 output.clean。

**坑四：顶层 await 忘了开 experiments。** 直接写顶层 await 会报语法错误，必须在配置里开 experiments.topLevelAwait。

**坑五：以为顶层 await 是 webpack 发明的。** 它是 JavaScript 语言层面的提案，因为没最终定稿才被 webpack 归为实验特性，别答成 webpack 的语法扩展。

**坑六：缓存只说默认不开或只说 filesystem。** 默认是 memory，易失且占内存；filesystem 才落盘。两者区别和提速数据都要说清。

**坑七：资源模块的 type 对应关系记混。** asset/resource 生成文件对应 file-loader，asset/inline 转 dataURL 对应 url-loader，asset/source 导出原文对应 raw-loader，asset 按阈值二选一。

**坑八：迁移时忽略核心模块自带填充被移除。** webpack4 会自动给 node 核心模块注入浏览器填充，webpack5 不做了，用到 crypto、path 这些会报找不到模块，要装浏览器版或配 fallback。

## 面试官会问什么

**问：webpack5 更新了什么，怎么有条理地回答？**

分三类。看不见的内部优化，比如更智能的 tree-shaking 和作用域提升；看得见的小变化，包括 output.clean 清目录内置、experiments.topLevelAwait 顶层 await、持久化缓存、资源模块；一个大变化是 Module Federation 联邦模块。先分类再逐条展开。

**问：topLevelAwait 开启后，打包原理是什么？**

它把模块顶层的代码包进一个 async 的立即执行函数里，await 因此落在 async 函数体内而变得合法。依赖它的模块也会沿依赖链变成异步加载。

**问：持久化缓存默认是什么，怎么落盘，效果如何？**

默认是 memory，缓存在内存里，易失且占内存。改成 cache.type 为 filesystem 并指定目录就能落盘。实测首次打包 1220 毫秒，二次打包降到 449 毫秒。升级后就不需要 cache-loader 了。

**问：资源模块有哪几种 type，分别替代什么 loader？**

四种。asset/resource 生成文件替代 file-loader，asset/inline 转 dataURL 替代 url-loader，asset/source 导出原文替代 raw-loader，asset 按 dataUrlCondition.maxSize 阈值在两者间自动选择。

**问：为什么说联邦模块是大变化？**

因为它支持多个独立构建的应用在运行时互相共享模块，各应用能独立开发独立部署，这是架构层面的能力，和清目录、缓存这类配置优化不在一个量级。

**问：从 webpack4 迁移到 webpack5 要注意什么？**

一是核心模块自带填充被移除，用到 crypto、path 要装浏览器版或配 fallback；二是 file、url、raw 三类 loader 换成资源模块；三是 clean-webpack-plugin 换成 output.clean，cache-loader 去掉；四是确认其它插件是否支持 5。

## 总结

webpack5 的更新用三类框架记最清楚。看不见的内部优化，tree-shaking 和作用域提升更智能，面试点到即可。看得见的小变化有五项，清目录内置用 output.clean，顶层 await 用 experiments.topLevelAwait 且打包本质是包进 async 立即执行函数，持久化缓存默认 memory 可改 filesystem 并淘汰 cache-loader，资源模块四种 type 替代三类 loader。最大的变化是 Module Federation 联邦模块，架构级能力，单独讲。

这道题的答法比死记清单更重要。先抛分类框架，再逐类展开，最后点出大变化，层层递进。被追问细节时，能给出配置写法、打包原理和实测数字，就从背答案变成了真懂。

还要记住一条工程原则。像体积优化这类看不见的变化，用构建统计去验证产物，比空口说更小更有说服力。升级到 webpack5 是趋势，理解这些变化，既是为了面试，也是为了将来真要做迁移时心里有底。

⬅️ 上一篇：[webpack scope hoisting](/2026/12/05/duiyi/1771-interview-m07-005/) ｜ 下一篇：[npm模块安装机制](/2026/12/05/duiyi/1773-interview-m07-007/) ➡️ ｜ 返回模块 ｜ 所属合集



