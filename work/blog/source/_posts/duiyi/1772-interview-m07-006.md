---
disableNunjucks: true
title: "webpack5更新了什么"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# webpack5更新了什么
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 22 分钟 ｜ **篇目**：1772 / 2037

**导语**：Webpack5 面试题——**webpack5 更新了什么**。一句话框架：**看不见的内部优化 + 看得见的小变化（清目录/top-level await/体积优化/持久化缓存/资源模块）+ 一个大变化（联邦模块，单讲）**。注意 webpack4 生态太经典，5 的市场普及缓慢，但面试高频。

## 本篇路线

- **① 清除输出目录内置**：`output.clean: true` 替代 clean-webpack-plugin（插件只支持到 4）
- **② Top Level Await**：`experiments.topLevelAwait: true`——全局直接 await；**打包实现=包进 async 立即执行函数**（仍是试验性特性）
- **③ 打包体积优化**：更智能的 tree-shaking/作用域提升——**能省掉立即执行函数、深依赖链裁到只剩两个 console**
- **④ 持久化缓存开箱即用**：默认缓存到**内存**；**cache.type: "filesystem"** 落盘（二次打包 1220ms → 449ms）
- **⑤ 资源模块内置**：asset/resource（类 file-loader）/ asset/inline（类 url-loader dataURL）/ asset/source（类 raw-loader）/ asset（按 size 阈值二选一）

## 正文

### 一、清除输出目录与 Top Level Await

**① 清除输出目录**：webpack4 用 **clean-webpack-plugin**（每次打包先清 dist）；webpack5 **内置该功能**——配置 `output: { clean: true }` 即可（dist 里手动加的 a.js/b.txt 重打包后被清掉），插件官方也只支持到 4。**② Top Level Await**：await 只能在 async 函数里用——全局想 await 必须套函数。webpack5 开 **`experiments: { topLevelAwait: true }`** 后可**在模块顶层直接 await**（如顶层 await fetch——注意该提案是 JS 语言层面的，官方未定稿，所以 webpack 把它归为**试验性**特性）。**打包原理**：看产物——**顶层代码被包进一个 async 的立即执行函数**里执行，所以 await 合法。

### 二、体积优化与持久化缓存

**③ 打包体积优化**：tree-shaking、作用域提升等判定**更智能**。两个例子：无依赖的单 console 入口——webpack4 还会包立即执行函数，**webpack5 直接只输出那一句**；多入口深依赖链（index2 → A(f1,f2) → B(f3,f4)，实际只用 f1 和 f4）——**webpack4 分析不出来，webpack5 把三个模块裁成两条 console 语句**，函数全没了——优化到头。**④ 打包缓存开箱即用**：webpack4 时代用 cache-loader 缓存打包结果提速；**webpack5 默认开启缓存**——默认 **cache.type: "memory"（内存）**；内存易失（关 VS Code 就没了）且占用内存，可改 **"filesystem"** 并用 path 指定缓存目录（如 node_modules/.cache/webpack）。实测：首次打包 1220ms，**二次 449ms**——依赖（node_modules 一大坨）不再重读，直接用缓存结果合并。不再需要 cache-loader。

### 五、资源模块（配置变动最大）

webpack4 处理图片/文本要装 **file-loader / url-loader / raw-loader**；**webpack5 天生支持资源模块**，只配置不装 loader：

```js
export default {
module: { rules: [
  { test: /\.png$/, type: "asset/resource" },   // 生成文件 → 类 file-loader
  { test: /\.jpe?g$/, type: "asset/inline" },   // 变 dataURL → 类 url-loader
  { test: /\.txt$/, type: "asset/source" },     // 导出原始内容 → 类 raw-loader
  { test: /\.gif$/, type: "asset",
    parser: { dataUrlCondition: { maxSize: 4 * 1024 } } }, // 4KB 以下 inline，以上 resource
]},
output: { assetModuleFilename: "assets/[hash][ext][name]" }  // 资源输出规则
};
```

**四种 type**：**asset/resource**（生成文件）/ **asset/inline**（dataURL，不落盘）/ **asset/source**（原始内容字符串）/ **asset**（自动二选一，dataUrlCondition.maxSize 定阈值）。验证：PNG 生成文件进 assets 目录；JPG 变 dataURL；TXT 导出文件内容；GIF 300+KB 超过 4KB 阈值走文件、改 400KB 阈值后变 dataURL。**总结答题**：小的变化里清目录/缓存/资源模块是「**开箱即用**」类；topLevelAwait 是试验性；体积优化「感知得到但不知细节即可」；**大变化只有联邦模块 Module Federation**（单独一篇）。

## 本篇要点

- **五大变化**：**clean:true 内置清目录 / topLevelAwait（试验性）/ 更智能的 tree-shaking / 持久化缓存 / 资源模块**
- **cache.type**: memory（默认）→ **filesystem** 落盘提速（1220→449ms）；淘汰 cache-loader
- **资源模块四 type**：**resource（文件）/ inline（dataURL）/ source（原文）/ asset（按 maxSize 阈值自动选）**——淘汰 file/url/raw-loader
- **topLevelAwait 的打包本质 = 顶层代码包进 async IIFE**
- **大变化 = Module Federation 联邦模块**（单讲）；webpack4 经典导致 5 普及慢，但面试必考

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

来聊一聊这个 V派的五，V派的五呢是一次重大更新。 截至到我录视频这个时间点，是二零二二年一月二十七号，截止到目前，已经将近有一年多了。 ，尽管呢它做出了很多的变化，但是，要知道一点，新技术的产生，因为过去啊 V派的四，由于它太经典了，它整个的社区，整个的生态已经非常完善了。 因此，它做出了这么一次重大更新，其实在市场上收获的反馈呢并不是很明显。
但是，我觉得V派的五毕竟它改善了这么多东西，将来呢会慢慢的普及开来。 但是至至少目前，市面上大部分呢还是用的是V派的四。 但是要知道，V派的五这一点东西，在V派的五里边，它做出了更新，主要分为这么两个方面。 袁总结起来，一个是看不见的变化。
或者说看不见的优化，这些看不见的优化，就不用去很关注了，因为它并不影响你搭建工程，并不影响你去用它做任何事情，它是内部的实现上有一些变化，另外一些呢是看得见的变化，这种看得见的变化呢又分为主要两个方面，一个是小的变化，一个是大的变化，大的变化呢就一个。 主要是联邦模块联邦模块，我决定单独的抽一节课来进行。 在开发中，目前至少看上去，联邦模块用的其实不太多。 本篇呢就讲它的一些小的变化，其实它小的变化非常多。
我这里呢挑了一些比较明显的小的变化。 这里因为之前呢有啊遇到一些问题，就是他学的微派的四。 但是，他没有遵照里边说的，尽量使用提供的版本号。 ，他可能自己去下载版本，自己去安装未pack，导致，他的未pack的版本呢是五。
那么五里边，它就很多的配置，它就不太一样。 我这里，主要是说，重重要的不太一样的变化。 本篇聊的是这一方面，联邦模块换一节课单独来聊，OK，下面分析它有哪些小的变化。
## 第一个 · 清除输出目录这一
其实每每个都很简单哈 清除输出目录这一块，过去在 Webpack 四里边，使用的是一个插件，叫做 Clean Webpack Plugin？ 还记得吧？ 它主要的目的，是为了清除这个 dist 目录。
打包之后不是有这个目录吗？ 每一次打包，先把这个目录呢删一遍，删了之后，再进行重新打包，主要是起这么一个作用。 那么在 VPIK 五里边，实际上不需要安装这个插件了，完全不需要了。 实际上这个插件，你看它的官方文档，它其实也就支持到 VPIK 四，VPIK 五，它已经不需要了。
为什么？ VPIK 五它内置了清除输出目录的这个功能，因此，只需要做个配置就完事儿了来具体演示一下吧，非常简单。 ，我找桌面上把这个，VPIK 五，好看一下吧。 ，这里清除输出目录，找到这边。
下面分析的安装，安装的其实我这里就安装了两个，一个是 VPack，一个是 VPack Clean。 你看 VPack 是五这个版本，然后，它的配置，配置非常简单，我就配这个模式，输出为生产环境，当然开发环境也是一样。 Output 这里配置一个 Clean ，表示清除输出目录，设为 True 就完事儿了，非常简单，其他就没啥了。 这里边 Index 都是空的来试一下吧。
先来打个包，run build打包完了之后，看到这里有个空的？ 因为我这个源代码是空的，所以这里空的，这个不重要。 来在这个 DS 目录里边随随便加一个吧，比方加点 a 点 DS，再加一个 b 点 TS T再重新打包的时候，就看一下这两个有没有被删除，就完事儿了。 ，运行，看？
被删除了？ 非常简单，这就是清除输出目录，不需要再重新去安装插件了。 这是第一个，好，下一个，这个呢是一个叫 top level await 这个，我之所以列出来，是因为袁本身是比较喜欢这个变化的。 ，这个，实际上是什么？
就是在开发的时候，有很多的场景都是一个异步场景？ 它返回了一个 promise，那么在过去呢是需要用使用 await 去等待它的。 但是这个 await ，它有一个前提条件，它必须要放到一个函数里边。 这个函数，它必须要标记为 async？
要放到一个函数里边，然后在函数里边，才能去使用这个 await。 因此，有的时候，如果说要在全局代码中去使用这个 await ，还办不到，必须要套一个函数，就是这么一个情况。 ，那么如果说能够在全局里边使用这个 await ，就会减少的。 代码书写？
不用去套函数了。 实际上这一块，在 V派个五里边，它是能够支持的。 但是，目前它仍然是一个，因为已经经过了一年了，到但是到目前仍然是一个试验性的功能。 看一下吧，就是如果说你开启了这个 top level，顶顶级的 await，开启了之后，你就可以在代代码里边直接使用 await，而不需要把它套到哈函数里边了。
就在全局里边都可以直接使用二位一次的，就这么简单。 但是，目前还没有成为正式标准。 其实这个提案，还不是说为Pack出的，是官方正在讨论这个东西。 官方正在讨论。
如果说官方那边成为标准之后，一些新的浏览器里边不需要为Pack，它都能直接支持了。 但官方目前还没有成为正式标准，所以说为Pack，它仍然是把它作为一个试验性的功能，因为它可能将来标准会有变化。 ，因此你要配置的话非常简单，你只需要配置一个 exper 啊 experiments 表示试验性的哪个试验性的功能？ top level 啊位置把它开启就可以了。
下面分析这个例子。 ，安装的话还是一样，就安装了两个，一个为派的，一一个为派颗粒。
然后，配置的时候，其他没啥好说的，就是个 experiments ，把它 top level 啊位置把它开启就完事儿了
然后在代码里边你会看到，我这里呢去用阿加克斯去访问了一个网站
尽管跨域会遇到问题，但是不运行，就看打包结果。 返回请求一个网站，你看是不是一个顶级的返回一个Promise？ 那过去这个代码语法是有问题的，因为它必须要放到函数里边。 但是现在呢这样子写了之后，来打包试一下。
这里 npm run build 打包完了之后，下面分析这边。 这边呢生成了一大堆东西，不用去管它，就关关注的是那个代码那个废弃代码，它跑哪儿去了？ 你会看到？ 格式化一下，你会看到这里为什么打包结果里边可以使用这个 await ？
是因为它把它放到了一个立即执行函数里边去了。 看到没？ 你其他不用管，就管这个关键点，async 是不是一个函数？ 标记为 async 的函数，然后，这个函数是。
这里还要传过去，传过去那边，传过去过后，它那边就会立即把它执行一遍。 所以说，最终这个 await 这之所以在打包结果里边仍然可以正常使用，是因为它把它放到了一个函数里边去执行了。 OK，这是关于这个点。 ，下一个打包体积优化，这个优化，它对那个 chunking，就是树摇优化以及呢作用域提升这些东西。
做了一些优化，让的打包体积，就是它的判定呢更加智能，更加可以容易优化打包体积这一块。 我去直接说，你呢感受不到。 下面分析，袁准备了一个例子，就是打包体积优化这个例子。 这个例子里边，下面分析安装，安装的话也是安装了两个，一个 webpack，一个 webpack-cli。
配置，我配置了两个 js 文件，两个入口，一个呢是 index 一，它的入口文件是。 这个文件，然后，另外一个呢是 indexor 二 .js，是这个文件就两个文件。 那么接下来下面分析代码，代码其实也很简单。 indexor 一里边呢就一个输出语句，其他啥都没有。
然后 indexor 二里边，它导入了模块 a，模块 a 里边有两个函数 f 一、f 二？
你看，简单看一下吧。 它只这边把它那个分个屏吧，不然的话你容易看晕。 看，来先，要不然先看一下，in这个是一吧？ 先看一下它打包出来的结果这里先先运行。
这里我需要安装依赖，还没有安装依赖。 好了，然后先打包 m p m run build。 看一下 in 这个是一的打包结果，in 这个是一只有没有任何依赖？ 它只有这么一个输出语句。
在的 v pack 四里边，是不是还会有一个立即执行函数？ 对，还会把这个模块放进去？ 之前分析过 v pack 四的打包结果。 下面分析，V派的五在面对这种情况下，它会非常智能的发现我没有必要使用立即执行函数了。
在打包结果里边就真的只有这么一句话，看到没？ 这就是V派的五的功效，它非常智能的分析出来了。 ，其实不需要去用什么立即执行函数了，就这么一句话就完事儿下面分析index二，index二，它稍微复杂一点，它里边有一些其有一些比较深的依赖关系，它首先依赖了模块A。 看到没？
依赖了模块 A，而模块 A 里边，用到了什么函数？ 用到了 f 一函数？ 那么按照之前学习的曲切性数遥优化，是不是 f 二就被剔除出去了？ 自动去剔除出去了。
但是模块 A 里边，它又依赖了模块 B，模块 B ，它用到了 f 三，然后，我又这里呢又导入了整个把模块 B 整个导入进来了。 下面分析模块 B。 模块B，其实有一个F三，有一个F四，两个都有。 你看一下这个依赖关系，虽然只有三个文件，感感觉上呢还是挺复杂的。
你可以试一下，在V派四里边能不能形成很好的优化，你自己试一下就知道了。 其实不能的，V派四呢分析不出来这么复杂的依赖关系。 那么在V派五里边看一下它能优化到什么程度？ 这里再打包，其实刚才已经打包了，直接看一下打包结果index二点js。
你会发现非常恐怖，它可以优化到这种程度。 他发现，虽然说你有三个模块形成的依赖关系，并且呢还用到了很多函数，但是你最终的目的其实就是要调用f一f一是什么？ f一就是输出一个字符串f一，然后呢调用这个f四f四在模块b里边，它只需要输出f四整个模块整个从入口开始整个。 你要做的事情就是输出一个 f 一，输出一个 f 四，因此在打包之后，函数都没了，它只有两个输出语句 f 一 f 四。
这个优化是非常恐怖的，这种优化是不是就已经没有办法再进行优化了？ 已经优化的非常彻底了。 所以，V派可能五，它对优化方面，有打包优化方面，特别是达标体积的优化方面，做了很多的努力这是关于这个，但是这个，其实感知的。 只就只需要感知到它的体积优化了，但是，不知道它具体是怎么优化的。
不用去关心这一点接下来下一个就是打包缓存开箱即用。 V派克过去呢被人一直被人诟病的一点就是它的打包时间太长了，打包时间太长了。 有的时候，一个大的工程，可能改动一点代码，它就要重新打包。 它一重新打包，可能要等很久，等十秒钟、二十秒钟。
我才能看到最终小的效果。 如果说项目小的话，还觉得可以接受？ 项目大的话，十多二十秒就很难接受了。 项目小的话，一般时间还比较短，可能就一秒钟不到。
那么这一块，过去呢是需要使用一些 loader 来解决这个问题，什么 loader？ 开启 loader，是不是缓存？ 缓存之前的打包结果。 那么下一次打包的时候，如果说发现文件没有什么对应的打包结果，文件没有什么改变动的话。
那么我就直接使用之前这个文件对应的打包结果，所以说用了缓存之后，可以优化这个打包的速度。 那么在 WePack 五，默认就已经开启了打包缓存，你无需再次安装开启都得了。 但是，默认情况下，WePack 的是将缓存呢放到内存内内存里边。 如果说你要改变这种模式的话，你可以通过开启来进行配置。
下面分析，关掉，打在哪打包缓缓存安装就这两个，剩下了我随便安装两个东西，因为我想把模块变得多一点，然后比较明显的能够看到打包的结果把这个漏斗猫九十删除掉，重新安装一下漏斗猫九十安装一下啊接下来，下面分析这一块儿，就是 VPack 第，就是配置文件里边，配置文件里边其他的我没有写什么，主要是这里有个配置叫 Catch。 其实你不配置这个，它有没有缓存？ 有缓存，只是呢它缓存到内存里边的。 如果说你不希望它缓存到内存，因为有些的电脑，可能内存本身就不足，内内存本身就很小，那内存再去增加一些内存的占用的话。
可能电脑就比较吃紧了。 因此，有的时候，希望把它缓，而且内存它比较容易丢失。 比方说，你关掉了这个 VS Code ，关掉了这个漏的环境，那可能下一次重新启动的时候，它内存里面又没了。 所以有的时候，希望把它缓存到文件里边，文件里边是不不容易丢失的。
哪怕你重新启动了电脑，它缓存仍然在。 那么就需要配置，配置的方式就是使用这个 catch 这种类型，给它写为。 ，支持两种，一种是 memory，默认的，缓存到内存，可以把它改为 file system，表示缓存到文件。 那么这里，可以指定文件的目录。
这里通过 load 环境里边的这个 path 模块，给它构建一个目录出来，表示当前目录下的 load 二九十下面的，我给它缓存到一个点 cache 目录下面的 vpath 。 当然这个文件目录，也可以随意的更改，都可以比方说现在配置好了，接下来来打包试一下。 打包里边，我这里的就很简单，我这里就导入Node在一起导入Moment.js，表示我有依赖。 那么你就必须要把这两个东西一起打包。
下面分析，第一次打包的时候，由于没有缓存，因此，下面分析它打打包的时间。 耶，我出去安装干？ ，Run Build第一次打包用了一千二百二十。 八毫秒，就是一秒钟多一些接下来下面分析第二次打包，再重新打包。
npm装，有的回车，你会发现第二次打包只用了四百四十九毫秒，时间短了很多？ 那么说明什么？ 说明第二次打包已经使用了缓存，它不需要把依赖关系不不是不需要把每一个文件包包括这个node type里边有很多的文件，module层里边有很多的模块，全部来重新。 再来一个读一遍了，不需要了，因为之前已经生成了很多的缓存结果，直接使用之前的缓存结果再合并就完事儿了。
那么现在看一下缓存在哪儿？ 在这儿，给它指定的目录是在刷新一下，指定的目录是在 cache 里边，为 pack，看到没？ 这就是它的缓存。 当然这些是一些二进制文件，你不用去看它这就是打包缓存，就不再需要使用这个开启 loader 了，？
这是这个。
## 最后一个呢是资源模块儿，这一块呢变动呢就对开发式变配置的时候变动是比较大的
就是之前呢读取文件，像以前啊经常会做这么一些事儿，看代码，可能会导入一个图片？ 是不是看做这种事？ 这里有很多图片，有图片，有有文本，有图片，有图片。 之前呢在代码里边会导入一些外部资源，那么都是通过模块的方式来导入的。
那么这些资源？ 知道，V派可能是识别不了的？ 由于它识别不了，所以说会相安装一些 loader 来帮助它识别。 把这些文件呢改通过 loader 把它变成 gs，这样子，V派才能够识别这些文件。
但是现在呢不需要了！ 过去呢需要安装很多的 loader，什么 file loader ？ 你学了这个之前的 V派四的，应该就知道什么 URL loader ，还有 role loader ？ 这些进行处理。
那么现在不需要了。 V派克，它天生目前呢就支持了资源型的模块，只需要做一些配置就可以了。 怎么配置？ 下面分析。
你看现在安装包里边，并只安装了一个V派克V派克粒？ 剩下两个呢是为了让给你看效果，这两个你懂的？ 不用再多说了。 为了给你看效果，我随便安装了一下。
其实核心的就这两个，就没有再去安装其他的loader了。 下面分析吧，配置的时候怎么写？ 模式的话，我无所谓。 你 production 的模式的还是这个 development 怎么模式都无所谓，这些都无所谓。
我这里开了一个开发服务器，为了方便看效果，八零。 ，这里，我设设置了一个插件，就是 Atmail Webpack Plugin ，生成页面的插件，这些都不影响。 关键点在这儿， output 里边，过去呢一般是配置打包结果的文件名，以及呢打包结果的目录？ 目录在 disc。
现在多了一个配置，多了什么配置？ 叫 assets 资源 module 资源模块 file name 资资源模块的文件名，就是说我有一些外部资源，可能是图片，可能是 MP 三，可能是一些什么 TS T 这些文件，在打包结果里边放哪儿？ 放哪儿？ 放到 assets 目录下面的取一段哈希啊文件指指纹，然后呢取一个 e x t 啊就一个后缀。
把它放到这儿，这就表示我的资源打包到这儿。 但是接下来还是需要去配置那个规则，因为有些资源，你得告诉它有哪些东西来处理。 但是配置的方式就不再使用 loader 这种方式了。 下面分析，我告诉他 PNG 这种图片，你把它变成什么？
你把它变成了一个文件，就打打包结果里边把它变成文件，放到放到这个目录下面去。 反正就相当于是之之前的 file loader，就相当于是这个东西。 你只要给它标注，片剂是什么东西？ 片剂是一个资源，这个东西该怎么来翻译？
问题是 RC S 和 resource ？ 这个在中文里边翻译出来都差不多，就是一个外部资源。 那么它就会把它生成对应的文件，按照这个文件规则把它放到这个目录下面去。 作用类似于 file loader，JPG 呢这种图片，我就随便写。
具体情况，如果说你将来需要用 Webpack 五去搭建工程的话，就尽管这种情况比较少，那么你就根据自己的需要啊来写。 那我这里就随便写了，为了演示，JPG 图片，就类似于 URL loader，把它变成一个 data URL，用 inline 的这种方式。 ，就不是生成文件了！ 生成一个 data data URL，一会儿看就知道了。
txt 这个文件，这里用的是 source，表示资源的原始内容。 那么类似于呢 raw loader，这什么意思？ 就比方说我这里导入 txt，这个是 txt 文件。 那么我这里导入了 txt，由于 txt 它受到这个影响，它受到这个影响，表示说什么意思？
表示说你导入的是什么？ 导入的是这个变量，就是它的。 文件的原始内容，这个文件的原始内容是啥？ 就这个然后再往下看。
一会儿一一运行出来就知道了GIF，规定GIF图片，它要分情况。 这些其实东这些东西，你跟不是说必须要这样写，你自己灵活处理。 GIF这个东西，它的类型，我直接给告诉他就是一个资源。 那么这个资源怎么处理？
分情况。 我这里，用了一个 pose ，表示解析 data url condition 表示什么意思？ 它生成 data url 的时候，它的条件啥意思？ 连起来啥意思？
我这里给了一个最大尺寸，表示说四 KB 以下的 GIF 图片，它就会使用 data url； 四 KB 以上的，它就会使用文件，就这个意思。 文件放哪儿？ 就放这儿。 ，其实这个位位置，你可以在具体的配置的时候可以更改。
比方说，你可以用这种方式来更改。 那么这个配置，就会覆盖掉对对针对这个 GIF ，它就会覆盖掉上面这个配置。 那么它就会到一个新的目录，这些都无所谓，你自己跟着根据自己的情况来来试一下，看的代码，代码很简单，导入 PNG，导入 JPG，导入 GIF，导入 DST，然后把这四个东西输出，看到底是啥你这里运行。 npm run day，好，打包完成，运行出来，看一下控制。
呦，看一下控制台的输出目录，看一下输出吧。 第一个P呃这个PNG图片输出的是这个？ PNG图片，那它这个是啥？ 你看一下是啥？
是不是一个文件？ 打包结果里边放到哪儿？ 放到 access 目录下面的这个文件里边去了？ 下面分析 png，png 是不是这个规则？
类似于 file loader，所以就把它打包到具体的一个目录里边去了。 文件格式按照这种格式来命名？ 这 png 图片简单吧？
然后 jpg ？
jpg ？ 它是不用一个 data url 的方式？ 它是用这种方式？ 你不要告诉我你没见过！
这种方式，它就不再生成文件了，看到没？ GIF？ GIF，GIF？ 它分分情况，如果说是四KB以下的，它使用data URL，就是使用上面这种格式； 四KB以上的，使用文件的格式。
那么现在它现在使用的是文件，说明啥？ 说明这个GIF，它的大小？ 看一下，有三百多KB？ 它超过了四KB。
那如果说我这里设置的是，四百KB，再来看，好，刷新一下，你会发现这个它没有超过四百KB，它三百多KB，它于是使用的是data URL的这种方式啊最后一个，TST TST的话，这里呢使用的是呃source，表示把这个文件的内容导入进来，也于是这里导入的就是文件的内容。 那么这个内容看一下，是不是就是文件内容？ 就这么回事儿。 如果说你要看一下这个最终的打包的输出的这个目录的话，来用 npm run run build看一下 dist，我会看到这里呢只有一张图片。
为什么只有一张图片？ 因为 PNG 它是要生成图片的，在的规则下边是要生成文件的。
然后，JPEG 呢变成了什么？
JPEG 它变成了。 啊！ 里面全是 delta u i o？ JPG 它变成了 j delta u i o，然后 TXT 呢是原始内容，然后 GIF ，它根据情况，它目前呢没有超过四 k 四百 k b，它仍然是 delta u i o。
那如果说把它改成四 k b，影响，那么这里就会多一个 GIF，看到没？ ，就这么简单！ 因此，就是说了半天，其实这些具体的配置呢并不重要，就是要想说的就是资源模块在外派的五里边，它已经天生支持了。 ，你不需要再去安装这些东西了！
这些东西其实目前，也就支持到 V P AC 四，V P AC 五呢就不需要了，？ 这是一些小的改动，比较明显的小的改动，我这里呢统一说一下这是本篇的内容。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/资源模块/webpack.config.js`**

```javascript
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  devServer: {
    port: 8080,
  },
  plugins: [new HtmlWebpackPlugin()],
  output: {
    filename: 'main.js',
    path: path.resolve(__dirname, 'dist'),
    assetModuleFilename: 'assets/[hash:5][ext]', // 在这里自定义资源文件保存的文件名
  },
  module: {
    rules: [
      {
        test: /\.png/,
        type: 'asset/resource', // 作用类似于 file-loader
      },
      {
        test: /\.jpg/,
        type: 'asset/inline', // 作用类似于 url-loader 文件大小不足的场景
      },
      {
        test: /\.txt/,
        type: 'asset/source', // 作用类似于 raw-loader
      },
      {
        test: /\.gif/,
        type: 'asset', // 作用类似于 url-loader。在导出一个 data uri 和发送一个单独的文件之间自动选择
        generator: {
          filename: 'gif/[hash:5][ext]', // 这里的配置会覆盖 assetModuleFilename
        },
        parser: {
          dataUrlCondition: {
            maxSize: 4 * 1024, // 4kb以下使用 data uri
          },
        },
      },
    ],
  },
};
```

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

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/top-level-await/webpack.config.js`**

```javascript
module.exports = {
  mode: 'development',
  devtool: 'source-map',
  entry: './src/index.js',
  experiments: {
    topLevelAwait: true,
  },
};
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/06. webpack5更新了什么/清除输出目录/webpack.config.js`**

```javascript
module.exports = {
  mode: 'production',
  output: {
    clean: true,
  },
};
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/5. 性能优化/5-6. 自动分包/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.2\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

      <style>
      /**
 * prism.js Github theme based on GitHub's theme.
 * @author Sam Clarke
 */
code[class*="language-"],
pre[class*="language-"] {
  color: #333;
  background: none;
  font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
  text-align: left;
  white-space: pre;
  word-spacing: normal;
  word-break: normal;
  word-wrap: normal;
  line-height: 1.4;

  -moz-tab-size: 8;
  -o-tab-size: 8;
  tab-size: 8;

  -webkit-hyphens: none;
  -moz-hyphens: none;
  -ms-hyphens: none;
  hyphens: none;
}

/* Code blocks */
pre[class*="language-"] {
  padding: .8em;
  overflow: auto;
  /* border: 1px solid #ddd; */
  border-radius: 3px;
  /* background: #fff; */
  background: #f5f5f5;
}

/* Inline code */
:not(pre) > code[class*="language-"] {
  padding: .1em;
  border-radius: .3em;
  white-space: normal;
  background: #f5f5f5;
}

.token.comment,
.token.blockquote {
  color: #969896;
}

.token.cdata {
  color: #183691;
}

.token.doctype,
.token.punctuation,
.token.variable,
.token.macro.property {
  color: #333;
}

.token.operator,
.token.important,
.token.keyword,
.token.rule,
.token.builtin {
  color: #a71d5d;
}

.token.string,
.token.url,
.token.regex,
.token.attr-value {
  color: #183691;
}

.token.property,
.token.number,
.token.boolean,
.token.entity,
.token.atrule,
.token.constant,
.token.symbol,
.token.command,
.token.code {
  color: #0086b3;
}

.token.tag,
.token.selector,
.token.prolog {
  color: #63a35c;
}

.token.function,
.token.namespace,
.token.pseudo-element,
.token.class,
.token.class-name,
.token.pseudo-class,
.token.id,
.token.url-reference .token.variable,
.token.attr-name {
  color: #795da3;
}

.token.entity {
  cursor: help;
}

.token.title,
.token.title .token.punctuation {
  font-weight: bold;
  color: #1d3e81;
}

.token.list {
  color: #ed6a43;
}

.token.inserted {
  background-color: #eaffea;
  color: #55a532;
}

.token.deleted {
  background-color: #ffecec;
  color: #bd2c00;
}

.token.bold {
  font-weight: bold;
}

.token.italic {
  font-style: italic;
}


/* JSON */
.language-json .token.property {
  color: #183691;
}

.language-markup .token.tag .token.punctuation {
  color: #333;
}

/* CSS */
code.language-css,
.language-css .token.function {
  color: #0086b3;
}

/* YAML */
.language-yaml .token.atrule {
  color: #63a35c;
}

code.language-yaml {
  color: #183691;
}

/* Ruby */
.language-ruby .token.function {
  color: #333;
}

/* Markdown */
.language-markdown .token.url {
  color: #795da3;
}

/* Makefile */
.language-makefile .token.symbol {
  color: #795da3;
}

.language-makefile .token.variable {
  color: #183691;
}

.language-makefile .token.builtin {
  color: #0086b3;
}

/* Bash */
.language-bash .token.keyword {
  color: #0086b3;
}

/* highlight */
pre[data-line] {
  position: relative;
  padding: 1em 0 1em 3em;
}
pre[data-line] .line-highlight-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  background-color: transparent;
  display: block;
  width: 100%;
}

pre[data-line] .line-highlight {
  position: absolute;
  left: 0;
  right: 0;
  padding: inherit 0;
  margin-top: 1em;
  background: hsla(24, 20%, 50%,.08);
  background: linear-gradient(to right, hsla(24, 20%, 50%,.1) 70%, hsla(24, 20%, 50%,0));
  pointer-events: none;
  line-height: inherit;
  white-space: pre;
}

pre[data-line] .line-highlight:before, 
pre[data-line] .line-highlight[data-end]:after {
  content: attr(data-start);
  position: absolute;
  top: .4em;
  left: .6em;
  min-width: 1em;
  padding: 0 .5em;
  background-color: hsla(24, 20%, 50%,.4);
  color: hsl(24, 20%, 95%);
  font: bold 65%/1.5 sans-serif;
  text-align: center;
  vertical-align: .3em;
  border-radius: 999px;
  text-shadow: none;
…（原文过长，此处省略）
}
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/3. css工程化/3-8. PostCss/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.2\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

      <style>
      /**
 * prism.js Github theme based on GitHub's theme.
 * @author Sam Clarke
 */
code[class*="language-"],
pre[class*="language-"] {
  color: #333;
  background: none;
  font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
  text-align: left;
  white-space: pre;
  word-spacing: normal;
  word-break: normal;
  word-wrap: normal;
  line-height: 1.4;

  -moz-tab-size: 8;
  -o-tab-size: 8;
  tab-size: 8;

  -webkit-hyphens: none;
  -moz-hyphens: none;
  -ms-hyphens: none;
  hyphens: none;
}

/* Code blocks */
pre[class*="language-"] {
  padding: .8em;
  overflow: auto;
  /* border: 1px solid #ddd; */
  border-radius: 3px;
  /* background: #fff; */
  background: #f5f5f5;
}

/* Inline code */
:not(pre) > code[class*="language-"] {
  padding: .1em;
  border-radius: .3em;
  white-space: normal;
  background: #f5f5f5;
}

.token.comment,
.token.blockquote {
  color: #969896;
}

.token.cdata {
  color: #183691;
}

.token.doctype,
.token.punctuation,
.token.variable,
.token.macro.property {
  color: #333;
}

.token.operator,
.token.important,
.token.keyword,
.token.rule,
.token.builtin {
  color: #a71d5d;
}

.token.string,
.token.url,
.token.regex,
.token.attr-value {
  color: #183691;
}

.token.property,
.token.number,
.token.boolean,
.token.entity,
.token.atrule,
.token.constant,
.token.symbol,
.token.command,
.token.code {
  color: #0086b3;
}

.token.tag,
.token.selector,
.token.prolog {
  color: #63a35c;
}

.token.function,
.token.namespace,
.token.pseudo-element,
.token.class,
.token.class-name,
.token.pseudo-class,
.token.id,
.token.url-reference .token.variable,
.token.attr-name {
  color: #795da3;
}

.token.entity {
  cursor: help;
}

.token.title,
.token.title .token.punctuation {
  font-weight: bold;
  color: #1d3e81;
}

.token.list {
  color: #ed6a43;
}

.token.inserted {
  background-color: #eaffea;
  color: #55a532;
}

.token.deleted {
  background-color: #ffecec;
  color: #bd2c00;
}

.token.bold {
  font-weight: bold;
}

.token.italic {
  font-style: italic;
}


/* JSON */
.language-json .token.property {
  color: #183691;
}

.language-markup .token.tag .token.punctuation {
  color: #333;
}

/* CSS */
code.language-css,
.language-css .token.function {
  color: #0086b3;
}

/* YAML */
.language-yaml .token.atrule {
  color: #63a35c;
}

code.language-yaml {
  color: #183691;
}

/* Ruby */
.language-ruby .token.function {
  color: #333;
}

/* Markdown */
.language-markdown .token.url {
  color: #795da3;
}

/* Makefile */
.language-makefile .token.symbol {
  color: #795da3;
}

.language-makefile .token.variable {
  color: #183691;
}

.language-makefile .token.builtin {
  color: #0086b3;
}

/* Bash */
.language-bash .token.keyword {
  color: #0086b3;
}

/* highlight */
pre[data-line] {
  position: relative;
  padding: 1em 0 1em 3em;
}
pre[data-line] .line-highlight-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  background-color: transparent;
  display: block;
  width: 100%;
}

pre[data-line] .line-highlight {
  position: absolute;
  left: 0;
  right: 0;
  padding: inherit 0;
  margin-top: 1em;
  background: hsla(24, 20%, 50%,.08);
  background: linear-gradient(to right, hsla(24, 20%, 50%,.1) 70%, hsla(24, 20%, 50%,0));
  pointer-events: none;
  line-height: inherit;
  white-space: pre;
}

pre[data-line] .line-highlight:before, 
pre[data-line] .line-highlight[data-end]:after {
  content: attr(data-start);
  position: absolute;
  top: .4em;
  left: .6em;
  min-width: 1em;
  padding: 0 .5em;
  background-color: hsla(24, 20%, 50%,.4);
  color: hsl(24, 20%, 95%);
  font: bold 65%/1.5 sans-serif;
  text-align: center;
  vertical-align: .3em;
  border-radius: 999px;
  text-shadow: none;
…（原文过长，此处省略）
}
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/1. webpack核心功能/1-2. webpack的安装和使用/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.0\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

      <style>
      /**
 * prism.js Github theme based on GitHub's theme.
 * @author Sam Clarke
 */
code[class*="language-"],
pre[class*="language-"] {
  color: #333;
  background: none;
  font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
  text-align: left;
  white-space: pre;
  word-spacing: normal;
  word-break: normal;
  word-wrap: normal;
  line-height: 1.4;

  -moz-tab-size: 8;
  -o-tab-size: 8;
  tab-size: 8;

  -webkit-hyphens: none;
  -moz-hyphens: none;
  -ms-hyphens: none;
  hyphens: none;
}

/* Code blocks */
pre[class*="language-"] {
  padding: .8em;
  overflow: auto;
  /* border: 1px solid #ddd; */
  border-radius: 3px;
  /* background: #fff; */
  background: #f5f5f5;
}

/* Inline code */
:not(pre) > code[class*="language-"] {
  padding: .1em;
  border-radius: .3em;
  white-space: normal;
  background: #f5f5f5;
}

.token.comment,
.token.blockquote {
  color: #969896;
}

.token.cdata {
  color: #183691;
}

.token.doctype,
.token.punctuation,
.token.variable,
.token.macro.property {
  color: #333;
}

.token.operator,
.token.important,
.token.keyword,
.token.rule,
.token.builtin {
  color: #a71d5d;
}

.token.string,
.token.url,
.token.regex,
.token.attr-value {
  color: #183691;
}

.token.property,
.token.number,
.token.boolean,
.token.entity,
.token.atrule,
.token.constant,
.token.symbol,
.token.command,
.token.code {
  color: #0086b3;
}

.token.tag,
.token.selector,
.token.prolog {
  color: #63a35c;
}

.token.function,
.token.namespace,
.token.pseudo-element,
.token.class,
.token.class-name,
.token.pseudo-class,
.token.id,
.token.url-reference .token.variable,
.token.attr-name {
  color: #795da3;
}

.token.entity {
  cursor: help;
}

.token.title,
.token.title .token.punctuation {
  font-weight: bold;
  color: #1d3e81;
}

.token.list {
  color: #ed6a43;
}

.token.inserted {
  background-color: #eaffea;
  color: #55a532;
}

.token.deleted {
  background-color: #ffecec;
  color: #bd2c00;
}

.token.bold {
  font-weight: bold;
}

.token.italic {
  font-style: italic;
}


/* JSON */
.language-json .token.property {
  color: #183691;
}

.language-markup .token.tag .token.punctuation {
  color: #333;
}

/* CSS */
code.language-css,
.language-css .token.function {
  color: #0086b3;
}

/* YAML */
.language-yaml .token.atrule {
  color: #63a35c;
}

code.language-yaml {
  color: #183691;
}

/* Ruby */
.language-ruby .token.function {
  color: #333;
}

/* Markdown */
.language-markdown .token.url {
  color: #795da3;
}

/* Makefile */
.language-makefile .token.symbol {
  color: #795da3;
}

.language-makefile .token.variable {
  color: #183691;
}

.language-makefile .token.builtin {
  color: #0086b3;
}

/* Bash */
.language-bash .token.keyword {
  color: #0086b3;
}

/* highlight */
pre[data-line] {
  position: relative;
  padding: 1em 0 1em 3em;
}
pre[data-line] .line-highlight-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  background-color: transparent;
  display: block;
  width: 100%;
}

pre[data-line] .line-highlight {
  position: absolute;
  left: 0;
  right: 0;
  padding: inherit 0;
  margin-top: 1em;
  background: hsla(24, 20%, 50%,.08);
  background: linear-gradient(to right, hsla(24, 20%, 50%,.1) 70%, hsla(24, 20%, 50%,0));
  pointer-events: none;
  line-height: inherit;
  white-space: pre;
}

pre[data-line] .line-highlight:before, 
pre[data-line] .line-highlight[data-end]:after {
  content: attr(data-start);
  position: absolute;
  top: .4em;
  left: .6em;
  min-width: 1em;
  padding: 0 .5em;
  background-color: hsla(24, 20%, 50%,.4);
  color: hsl(24, 20%, 95%);
  font: bold 65%/1.5 sans-serif;
  text-align: center;
  vertical-align: .3em;
  border-radius: 999px;
  text-shadow: none;
…（原文过长，此处省略）
}
```

**`frontend-webpack-particular-master/frontend-webpack-particular-master/1. webpack核心功能/1-14. plugin/资料.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html><html><head>
      <title>&#x8BFE;&#x4EF6;</title>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <link rel="stylesheet" href="file:///c:\Users\kevin\.vscode\extensions\shd101wyy.markdown-preview-enhanced-0.5.1\node_modules\@shd101wyy\mume\dependencies\katex\katex.min.css">
      
      

      
      
      
      
      
      
      

      <style>
      /**
 * prism.js Github theme based on GitHub's theme.
 * @author Sam Clarke
 */
code[class*="language-"],
pre[class*="language-"] {
  color: #333;
  background: none;
  font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
  text-align: left;
  white-space: pre;
  word-spacing: normal;
  word-break: normal;
  word-wrap: normal;
  line-height: 1.4;

  -moz-tab-size: 8;
  -o-tab-size: 8;
  tab-size: 8;

  -webkit-hyphens: none;
  -moz-hyphens: none;
  -ms-hyphens: none;
  hyphens: none;
}

/* Code blocks */
pre[class*="language-"] {
  padding: .8em;
  overflow: auto;
  /* border: 1px solid #ddd; */
  border-radius: 3px;
  /* background: #fff; */
  background: #f5f5f5;
}

/* Inline code */
:not(pre) > code[class*="language-"] {
  padding: .1em;
  border-radius: .3em;
  white-space: normal;
  background: #f5f5f5;
}

.token.comment,
.token.blockquote {
  color: #969896;
}

.token.cdata {
  color: #183691;
}

.token.doctype,
.token.punctuation,
.token.variable,
.token.macro.property {
  color: #333;
}

.token.operator,
.token.important,
.token.keyword,
.token.rule,
.token.builtin {
  color: #a71d5d;
}

.token.string,
.token.url,
.token.regex,
.token.attr-value {
  color: #183691;
}

.token.property,
.token.number,
.token.boolean,
.token.entity,
.token.atrule,
.token.constant,
.token.symbol,
.token.command,
.token.code {
  color: #0086b3;
}

.token.tag,
.token.selector,
.token.prolog {
  color: #63a35c;
}

.token.function,
.token.namespace,
.token.pseudo-element,
.token.class,
.token.class-name,
.token.pseudo-class,
.token.id,
.token.url-reference .token.variable,
.token.attr-name {
  color: #795da3;
}

.token.entity {
  cursor: help;
}

.token.title,
.token.title .token.punctuation {
  font-weight: bold;
  color: #1d3e81;
}

.token.list {
  color: #ed6a43;
}

.token.inserted {
  background-color: #eaffea;
  color: #55a532;
}

.token.deleted {
  background-color: #ffecec;
  color: #bd2c00;
}

.token.bold {
  font-weight: bold;
}

.token.italic {
  font-style: italic;
}


/* JSON */
.language-json .token.property {
  color: #183691;
}

.language-markup .token.tag .token.punctuation {
  color: #333;
}

/* CSS */
code.language-css,
.language-css .token.function {
  color: #0086b3;
}

/* YAML */
.language-yaml .token.atrule {
  color: #63a35c;
}

code.language-yaml {
  color: #183691;
}

/* Ruby */
.language-ruby .token.function {
  color: #333;
}

/* Markdown */
.language-markdown .token.url {
  color: #795da3;
}

/* Makefile */
.language-makefile .token.symbol {
  color: #795da3;
}

.language-makefile .token.variable {
  color: #183691;
}

.language-makefile .token.builtin {
  color: #0086b3;
}

/* Bash */
.language-bash .token.keyword {
  color: #0086b3;
}

/* highlight */
pre[data-line] {
  position: relative;
  padding: 1em 0 1em 3em;
}
pre[data-line] .line-highlight-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  background-color: transparent;
  display: block;
  width: 100%;
}

pre[data-line] .line-highlight {
  position: absolute;
  left: 0;
  right: 0;
  padding: inherit 0;
  margin-top: 1em;
  background: hsla(24, 20%, 50%,.08);
  background: linear-gradient(to right, hsla(24, 20%, 50%,.1) 70%, hsla(24, 20%, 50%,0));
  pointer-events: none;
  line-height: inherit;
  white-space: pre;
}

pre[data-line] .line-highlight:before, 
pre[data-line] .line-highlight[data-end]:after {
  content: attr(data-start);
  position: absolute;
  top: .4em;
  left: .6em;
  min-width: 1em;
  padding: 0 .5em;
  background-color: hsla(24, 20%, 50%,.4);
  color: hsl(24, 20%, 95%);
  font: bold 65%/1.5 sans-serif;
  text-align: center;
  vertical-align: .3em;
  border-radius: 999px;
  text-shadow: none;
…（原文过长，此处省略）
}
```

## 相关资料

- 资料.md
- [raw.txt](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E8%B5%84%E6%BA%90%E6%A8%A1%E5%9D%97_src_assets_raw~a668fa1e.txt)
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- [HTTPσìÅΦ««.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_HTTP%CF%83%C3%AC%C3%85%CE%A6%C2%AB%C2%AB~0141bb97.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~d7d8b62e.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~4aad53dc.pdf)
- [资料.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_30%E6%9C%9F_01.level%20one_10.%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93_2022.10.09_%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93%E5%92%8C%E5%B7%A5%E7%A8%8B%E5%8C%96%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~a84c9203.pdf)
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_top-level-await_package-lock~d9e234c8.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_top-level-await_package~63afb663.json)
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%89%93%E5%8C%85%E4%BD%93%E7%A7%AF%E4%BC%98%E5%8C%96_package-lock~5e8e9543.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%89%93%E5%8C%85%E4%BD%93%E7%A7%AF%E4%BC%98%E5%8C%96_package~9095642f.json)
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%89%93%E5%8C%85%E7%BC%93%E5%AD%98_package-lock~cc973c13.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%89%93%E5%8C%85%E7%BC%93%E5%AD%98_package~c85c4ead.json)
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%B8%85%E9%99%A4%E8%BE%93%E5%87%BA%E7%9B%AE%E5%BD%95_package-lock~9dcfdf85.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E6%B8%85%E9%99%A4%E8%BE%93%E5%87%BA%E7%9B%AE%E5%BD%95_package~728aa70e.json)
- [package-lock.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E8%B5%84%E6%BA%90%E6%A8%A1%E5%9D%97_package-lock~73333987.json)
- [package.json](../../materials/frontend-interview-engineering-master_frontend-interview-engineering-master_06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88_%E8%B5%84%E6%BA%90%E6%A8%A1%E5%9D%97_package~6ef41632.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-10.%20%E6%8A%BD%E7%A6%BBcss%E6%96%87%E4%BB%B6_package-lock~52c50b15.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-10.%20%E6%8A%BD%E7%A6%BBcss%E6%96%87%E4%BB%B6_package~9828d3bc.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-2.%20%E5%88%A9%E7%94%A8webpack%E6%8B%86%E5%88%86css_package-lock~c099807c.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-2.%20%E5%88%A9%E7%94%A8webpack%E6%8B%86%E5%88%86css_package~d11da3be.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-5.%20css%20module_package-lock~aea45b4e.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-5.%20css%20module_package~f634605a.json)
- [package-lock.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-6.%20%E9%A2%84%E7%BC%96%E8%AF%91%E5%99%A8less_package-lock~baeddcc6.json)
- [package.json](../../materials/frontend-webpack-particular-master_frontend-webpack-particular-master_3.%20css%E5%B7%A5%E7%A8%8B%E5%8C%96_3-6.%20%E9%A2%84%E7%BC%96%E8%AF%91%E5%99%A8less_package~af97caab.json)
- 2022.07.26__工程化笔面试题指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[webpack scope hoisting](/2026/12/05/duiyi/1771-interview-m07-005/) ｜ 下一篇：[npm模块安装机制](/2026/12/05/duiyi/1773-interview-m07-007/) ➡️ ｜ 返回模块 ｜ 所属合集
