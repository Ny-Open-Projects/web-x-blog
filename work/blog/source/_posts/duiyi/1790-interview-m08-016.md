---
disableNunjucks: true
title: "更多配置"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 更多配置
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 19 分钟 ｜ **篇目**：1790 / 2037

**导语**：Vue CLI 配置扫尾篇。vue.config.js 里管的全是**打包相关**（Vue CLI 本质是打包工具集，不参与运行），大部分配置平时用不上——重点只有一个：**publicPath**，它在公司真实项目里几乎必遇。本篇以"部署到子路径"场景讲透它，再快速过 outputDir/runtimeCompiler 等杂项。

## 本篇路线

- 定位：vue.config.js = 打包相关配置集合；devServer 等同 webpack devServer
- 默认部署：publicPath 默认 "/"，资源从根路径访问——一切正常
- 子路径场景：大项目拆板块，新闻团队产物部署到 /news/ 子路径
- 不配 publicPath 的后果：CSS/JS 引用从根找 → 404
- 配套改动：路由 base、process.env.BASE_URL 一处配置；杂项速览

## 正文

### 一、vue.config.js 的定位

Vue CLI 创建的工程根目录下有 vue.config.js。**CLI 工具只管打包**（运行时是 Vue 本体的事），所以这里的配置全与打包相关。已讲过的 devServer 配置与 webpack devServer **完全一致**，细节去 webpack 文档查。publicPath 同理——就是 webpack 的 publicPath，被抽到了 CLI 配置层。

### 二、默认部署：一切从根开始

`npm run build` 产出 dist：index.html + js/css/image。默认 publicPath 是 "/"——**部署到服务器根目录**：页面走 `duyi.com/index.html`（单页应用任何路径都落到这个页面），JS/CSS/图片按 `duyi.com/js/xxx.js` 从**根路径**访问。这种"整站部署"无需任何配置。

### 三、子路径场景与 404 事故

大项目常按板块拆分团队：新闻板块用 Vue 做、用户板块另一团队做，合并时**新闻产物要全部放进 /news/ 子路径**。此时若不配 publicPath，事故现场：访问 `www.duyi.com/news/` 拿到页面后，HTML 里对 CSS/JS 的引用是 **`/css/xxx.css`、`/js/xxx.js`——以一个斜杠开头**。

斜杠开头 = **绝对路径**：浏览器按"当前协议 + 当前域名 + /css/xxx.css"去请求——**根路径下根本没有这个文件**（所有产物都在 /news/ 下），CSS、JS、图片**全部 404**。所有资源访问都必须带 /news/ 前缀才行。

### 四、修复三步走

1. **vue.config.js 配 publicPath**：`publicPath: "/news/"`（默认 "/" 表示根路径）。重新打包后所有引用自动带上 /news/ 前缀。注意它**同时影响生产与开发环境**；想区分环境，可在配置里用 **process.env.NODE_ENV** 判断（此处是真环境变量——配置在 Node 环境运行，读的就是当前环境变量，不是打包期常量替换）。开发环境若配套改了路径，devServer 会自动处理；
2. **路由加 base**：配完后 dev 环境打开首页 404——因为 **Vue Router 不认识 /news/ 前缀**（路由规则里没有它）。别把路由路径写死（写死则换基础路径时到处要改）——创建路由实例时配 **base**：`new VueRouter({ base: "/news/", ... })`。路由匹配时自动剥掉 base，组件代码完全无感；router-link 生成的链接也会自动带上前缀；
3. **消除重复：process.env.BASE_URL**：/news/ 在 vue.config.js 和路由 base 里写了两遍——重复配置将来要改两处。webpack 打包时会把 **process.env.BASE_URL 环境变量替换进代码**，而它的值**自动取自 vue.config.js 的 publicPath**。所以路由 base 直接写 `base: process.env.BASE_URL`，**一处配置、处处生效**。

记住组合拳：**publicPath + 路由 base(=process.env.BASE_URL)**，子路径部署就这两下。

### 五、杂项速览

| 配置 | 作用 |
|---|---|
| outputDir | 打包输出目录，默认 dist，可改名/换路径（字符串） |
| runtimeCompiler | 默认 false——打包时模板已预编译为 render 函数，不打包编译器，**减小体积**；需要运行时动态编译模板时设 true（**打包体积增加约 10KB**） |
| transpileDependencies | babel 默认**忽略 node_modules**（大厂库基本已做降级）；若某第三方库没做兼容处理，把它的包名加进这个**数组**即可对其降级 |
| configureWebpack | 自定义 webpack 配置（对象形式），入门篇用过 |
| css.requireModuleExtension | 默认只有 `xxx.module.css` 被视为 CSS Module（类名唯一化）；设 true 则**所有 css/sass/less/stylus 文件**都按 CSS Module 处理 |
| babel/presets | CLI 已配好 `@vue/cli-plugin-babel/preset` 预设，够用；特殊配置写 babel.config.js |
| ESLint/PostCSS | ESLint 配置在 CLI 配置或独立配置文件；PostCSS 写根目录 postcss.config.js |

总原则：**打包相关的查 Vue CLI 文档，运行相关的查 Vue 本身**；平时用不上，遇到特殊场景再回来翻。

## 本篇要点

- vue.config.js = **打包配置集**；**publicPath 默认 "/"（根路径）**，子路径部署必配
- 子路径事故：资源引用以 `/` 开头 = 绝对路径 → **从根找 → 全 404**；publicPath 给所有引用自动加前缀
- 配套三件套：**publicPath + VueRouter base + base 用 process.env.BASE_URL**（自动同步 publicPath，一处配置）
- publicPath **影响生产与开发双环境**；环境区分用 process.env.NODE_ENV（Node 期真环境变量）
- 杂项一句话：**outputDir 改输出目录；runtimeCompiler 加 10KB 换运行时编译；transpileDependencies 给漏降级的第三方库补 babel**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，讲一讲关于无忧颗粒的配置。 其实这个配置，大部分配置，平时开发都用不上。 主要是重点讲一讲这个 public pa pass 这个配置，因为这个可能是你以后在公司里边做实际项目的时候可能会用上的。 威哥说吧，这里边有个官方的文档，你可以进去看一下。
我怎么这么卡？ ，这里边就讲到了这关于这个无忧 config .js ，就是我现在呢有个项目，这个项目呢就是入门步骤做了个项目。 里边是不是在根目录下面建了这么一个东西？ view config.点js？
当时呢做一个配置，就是配置了一下这个 dev server。 这个 dev server 配置没什么好说的，就跟那个 webpack dev server 是完全一样的。 如果说你想看这里边的详细配置的话，你就去这个的官网，就是 webpack dev server ，去看它里边是怎么配置的。 ，现在说第二个，public path 这个配置呢也是在这个 view config.点js 里边配置的。
那么，其实关于这个配置，就无有颗粒里边配置，它配置的是啥？ 配置的全都是跟打包相关的，因为这个工具集它就是用来打包的，它不不参与运行，运行的时候就是无有功能了，它就是打包的。 所以说跟打包相关的配置，你都可以去参考这个文档，这里边有很多的配置。 不过，大部分配置，平时都用不上。
说一下这个 public 啊 public pass，其实这个配置，就跟那个 webpack 里边的 public public pass 呢是一样的。 道理是一样的，只不过它把它抽离到了这个 Vue 可立里边的配置里边了。 也有这里呢可以配置个 pub 一个 test。 那么这个有什么用？
它为什么说以后的开发的中可能会用到？ 是因为这个样子，就是打包出来了，不是有这么一些东西吗？ 有一个，这个不不用了。 这个 index 这个一个页面有 js 有 image 有 css。
很多情况下，希望把这个东西呢上传到的生产环境，就是的生产环境的服务器。 那么上传过去？ 过后？ 一般是把它上传到根目录，啥意思？
就是说，将来，如果说访问那个，比方说上传的服务器地址是度一十二度一点com，那么访问这个页面怎么访问？ 直接就是index.html这样访问，明白这意思吧？ ，当然，因为是单页应用程序，其实你这里访问任何地址，它都会访问到这个页面。 访问这个东西也是到这个页面，访问任何地址会到这个页面。
那么到这个东西，到以后到服务器那边需是需要简单的处理一下就OK了。 ，如果说你要访问图片，比方说我要访问这个图片，该怎么访问？ 比方说访问这张图片，应该是用这种方式点JPG来访问，这就是不对，这里还给我念假了，image，所以要用这种方式来访问，这是默认情况下。 那么五又颗粒这个工程，它也默认情况下认为你就应该是用这种方式来访问，比方说你要访问那个JS。
比方说访问这个吧，访问这个就随便找一个吧，这个 JS。 那么你访问的方式，应该是这样的访问的：度一斜杠，然后 JS，用这种方式来访问这个 JS？ 都是默认情况下。 那么默认情况下，你不需要做任何的配置，那么就已经 OK 了。
这个配置是不需要的，它默认值就是一个斜杠。 那么如果说你的服务器那边不是这种情况，你的服务器那边是有一个映射。 比方说，举个例子，你开发的这个工程，可能它不是一个完整的项目，因为有可能一个项目特别大，它可能要把它切成一个的小的项目。 比方说，你做的是新闻板块，这个新闻板块呢是用五又开发的，另外一部分团队，它做的是那个用户板块，那么那个板块呢是另外一个团团队在开发。
到时候合并的时候，他就可能会希望这个样子：你新闻团队的东西，全部放到这个。 新闻团队的东西全部放到这个子目录下面。 六十，比方说你的页面在这儿，当然你由于是由于是单页应用程序，你这边后边写的任何地址，你都会访问到新闻。 比如你现在做的就是新闻，假设，你现在做的就是一个新闻的板块，那么这个板块里后边任何的地址，都会访问到这个 index 的 html，明白这意思吧那么你的 gs 呢也是到这，也是在这个目录下面。
比方说你要访问 gs，你应该是用这个地址去访问。 那边服务器是可以配置的，是可以做一个映射的，明白这意思吧？ 那么这样子来会出什么样的问题？ 如果说你不加以控制的话，你保留它的默认值，下面分析会出什么样的问题。
你这样打包出来的HTML，首先你这儿你打包出来的HTML，来把它格式化一下。 你看它里边引用的路径，这里重新打包一次，npm run build。 ，它会清除这个电视目录。 稍等，打不出来了看一下吧，看一下这个 index index 看见没有把它格式化一下啊格式化一下，看一下这里边的关于 CSS、关于 JS、关于图片的各种引用，看一下正不正确首先下面分析这些 C CSS JS。
它的引用地址正确吗？ ，比方说我看往往下看，正确吗？ 这地址？ ，我这里写错了，这里没保存，这里是有问题的，再重新打包一次，run build。
稍等，好出来了接下来下面分析这引用地址正不正确？ ，好，下面分析CSS。 因为的页面怎么来访问？ 现在打包出来的结果要访问这个页面，应该是怎么访问的？
应该是三w点儿度一点儿com，它不是这样的访问的。 它里边后面是不是跟了一个子路径？ 叫六十，要用这种路径去访问。 那么这样路径访问出来了，于是拿你就拿到了什么？
拿到这个页面？ 当然，因为是单页应用程序，所以说这个路径后边的什么a什么b什么c，其实访问的都是这个页面，同一个页面。 ，无无论是怎么样，它前面一定是跟了一个六十。 明白这意思吧那么现在？
比方说，我就用这个地址去访问的页面，拿到这个页面，拿到了之后？ 你看，它这个页面要读一些JS，读一些CSS，它怎么读的？ 它是用的是这个一个斜杠，一个斜杠是什么意思？ 绝对路径，就前面协议HTTP，用当前的协议，的网页当前的协议，域名呢也用这个域名，端口号也用这个八零端口号，然后一个斜杠。
因此，这个地址会被解析成什么？ 浏览器会去请求它。 ，浏览器会去请求这个地址，那你看会不会出问题？ 会不会出问题？
它肯定会出问题！ 那么这个CSS它实际上是请求不到的，为什么？ 因为整个打包出来的结果都是要放到一个子目录下面，就是六十这个子目录下面。 不，准确来说应该叫子路径。
放到这个子路径下面，结果的 CSS 有没有在这个子路径下面？ 没有，的 CSS 应该怎么访问？ 应该是用六字这种方式来访问。 所以这个以后你要学习这个部署知识和服务器知识过后，你才能真深刻的理解。
但是我现在就告诉你，你总之这个 CSS 你必所有的东西，你打包出来的所有东西都前面都必须要加个六字，才能访问得到。 因此，如果说你不加处理的话，到时候到了生产环境，你这个 CSS 就访问不到了。 同样的道理，JS 这些都访问不到了。 你看，全部要前前面要加上一个六字。
才能访问。 那么这个 public path 起什么作用？ 它就是起这个作用。 默认是一个斜杠，默认斜杠什么意思？
就表示是根路径，从根路径进行访问。 那么如果说你不是这种情况，你只是开发了其中一个板块，它可能有一个基础路径。 那么你这里要写上一个 news，就这么简单你这样子一写过后，再打包看一下。 wrong build。
当然，这个无论是生产环境，你这样写了过后，无论是生产环境还是开发环境，它都会影响。 如果说你希望根据生产环境。 和开发环境不同，那么你这里可以是不是可以判断？ process 的 m load m？
可以通过它来判断你到底是生产环境还是开发环境？ 你可以判断一下。 ，那么这个，是之前讲过。 不过这个地方跟前文讲的不同的地方在于，因为这个是在 load 环境里面运行，现在还没有生成的打包结果？
这个也不生成打包，也不生成到打打包结果，所以它是这是在 load 环境里面运行。 它打包的过程中，它就会读当前的环境变量，这是正儿八经的环境变量，它不是。 用一个常量来替换的，总之你可以用它，这里就比方说一致，一会儿好演示。 那么这样子一打包出来了过后，你看，现在呢要做这个打包出来了过后，看一下电子目录，它前面由由于受这个 public path 的影响，它所谓的路径前面都会加上这个？
访问 js、访问 css，你看全部都会加上这个。 于是，将来访问 css 的时候才不至于找不到，就这么个意思，明白吧？ 那么这个这一块，它同样会影响开发环境。 开发环境，它服务器它会自动帮你处理，你这里不用管它。
那么此处先看一下，这样子做了过后，开发环境里边运行 run so，你看它这里告诉你，你访问的首页应该访问啥？ 应该访问这个地址。 来打开看一下，是不是可以访问到了？ 但是访问到过后，你会发现当时给我做这个网站就出了问题，它变成四零四了。
不是应该是首页吗？ 为什么变成404？ 就是因为的路由不知道，因为里边用到的什么Wu Router，你看这里顺便讲一讲这个路由的问题。 路由里边不知道，路由里边他认为，因为他根据这个路由规则来匹配？
的首页是这个地址，它不是一个斜杠六十？ 那么这样子它路由它就不知道，因为它路由一匹配，匹配不上这个地址，匹配不上的，匹配不上就是404了。 所以说这些JS、CSS、这些图片，都能够正常访问到。 但是，路由它不知道匹配的组件的时候匹配不到，那怎么办？
其实也非常简单！ 你千万不要在这里写，因为这里写的话，你把是可不可以？ 当然可以！ 你这样子写，这样写的话就把写死了。
你看，倒是可以。 将来你要改的话，比方说基础路径，有可能开发环境跟服务器环境不一样，或者是服务器环境有可能将来有一些变化，那你看这些路径是不是全要改？ 到处都要写，你就把它写死了。 你最好不要这样子写。
那怎么办？ 你其实非常简单，你在路由里边。 生创建一个路由对象的时候，其实这里面就可以有个配置叫 base，就高速路路由，的基地址是啥？ 基地址是啥？
Windows，就这么简单。 你看现在就可以了。 而且它这个路由它非常智能，它不仅会影响到它不，你看它会发现这个地址，它这个地址就匹配上了这个 base？ 那么它会把这个 base 去掉，那么它相当于路由匹配的实际上是只有这个。
然后，的就是通过这些什么 view，就通过 router link，这些 a 元素，你看
生成的地址呢也是正确的。 你看左下角，这东西怎么去掉？ 你看这个左下角，过去，你自己看吧。 这个左下角看到没？
是不是这个 News Article？ 点文章，你看跳到哪儿了？ 啥的？ 是不是跳到 News Article？
也就是这些 Router Link ，它在链接的时候，它也会把自动的把这个 D G 地址加上，所以你其他的开发代码，你就不用去关心有没有 G 地址的问题。 你就当它没有，那么只需要在这里配置一下就OK了。 其实这样的配置，其实也不是非常的好。 为什么不是非常的好？
因为你这样子其实这里有重复，这个六是跟的配置，就是view config里边的配置是一样的，是不是？ 所以有重复啊。 那么这个情情况，最最好能够消除这个重复，就这边配一次就够了。 那怎么办？
其实我这里呢也写出来了。 ，这边输出了一个叫process n五base u i l，就是前文还没有讲的这个东西。 知道，在前文讲的过程中，说了，最终打包出来的代码这个东西都会被替换掉。 它会替换掉哪些？
它会替换掉这些东西，一个是 node m 这样的环境变量会被替换，然后，还有一个是 base u i l，还有一个是什么？ 前文讲的就是 view app 后边什么东西？ 后边写自己去定义，这些东西都会被替换，替换成环境变量。 那么这个 base u i l ，它的环境变量是自动加载的，它会加载什么？
它会加载。 的在 Vue config 里边的配置的 public path，它会加载这个。 那么这个配置为六十。 那么环境变量里边这个东西，它就是六十，就这么简单。
因此，这边是不是可以用这个环境变量？ 你看我这里输出了，输出这个环境变量，打印出来看一下。 你看是不是得到六十？ 因此，完全可以把这个环境变量呢写到这个位置。
这样子，就达到了一处配置就 OK 了。 配置下 public path那看一下。
## 首先，这些 JS 啊 CSS 是读取肯定是没问题的
你看界面这些 JS 都能运行？
然后可以看到这些路径前面都会加上一个基地址，六十，明白这意思吧？
就这么个意思。 所以说，将来如果说遇到这么一种场景的情况下，这种场景呢还是非常有可能会遇到的。 那么你注意一下，怎么做的操作非常简单，配置一下 public path，然后，在路由这一块，加上这么一个东西啊 base，就完了。 ，我就说一下这个，然后是剩下的东西，大概看一下吧，看一下，说一下就完，OK了，非常简单。
一个是 output dir 这个东西是配置什么？ 配置的是输出目录。 默认的情况下，输出目录呢是在这个目录下面。 如果说你看它不爽的话，你可以把它调整到别的目录名字，或者说或者调整到别的路径都可以。
也配置这个 output 点 r，它是一个字符串。 ，下一个是 runtime compiler，这个之前说过了？ 默认情况下，无又在打包的时候是不会把那个编译代码，就是编译模板的代码生成的打生成的打包结果，就是运行时编译这个功能是没有的。 为什么没有？
因为它是有个预编译，在编在打包的时候，它已就已经把这些组件，这些单文件组件，它就已经把这些单文件组件，生这东西模板就生成了 render。 所以说，不需要在运行的过程中再去编译模板了，因此它不会把编译的编译的功能加入到的打包结果。 这样子，是为了。 减少打包体积！
如果说你需要在运行的过程中动态的编译一些东西的话，那么你需要把它设为 true，你就在这里， runtime compiler，把它设为 true 就 OK 了，就这么简单。 这是关于这一块儿。 ，当当然这里可以给你提示了。 它会如果说你把它设为 true 的话，那么编译结果就是打包结果里边会加入到这个编译代码，那么会增加打包体积，十 KB 左右下一个，就是跟相关的，有可能会用到的就是 transpile dependencies 这个东西。
这个，就是因为在 Vue 颗粒里边，它是自动加入了这个 babel，做什么？ 做来降级的？ 对 JS 代码做兼容性处理的。 ，那么这个 babel ，它会忽略掉 node modules 目录下面的文件，就是这里边的文件，它不会做降级处理。
为什么？ 因为大部分第三方库它就已经做好了降级处理的，你没有必要再重新去用 babel 编译，没必要，这样子的。 无谓的增加编译时间，打包时间。 所以说，它去掉了这里边的 node modules。
如果说你需要开启的话，如果说你这里边的东西有些第三方库可能它本身没有做那个兼容性处理，你需要用在的工程里边做兼容性处理，那么你去配这个 transpile dependencies，它是一个数组。 这个数组里边每一项，你就它就是匹配包的名字。 比方说，我举个例子，叫啥？ 这配置非常简单！
你可以没事儿的时候可以去看一下吧。 这非常简单。 比方说配写写上一个数组，默认情况下，像像什么像那个 Excel，它是不会做兼容性处理的，因为它 Excel 本身那个库，它作为一个第三方库，一个大大面积使用的第三方库，它肯定是已经给你做了。 那么如果说假设啊 Excel 没做，那么你这里需要把它降级处理的话，那么你给它配置上一个 Excel 就这么简单，那么它就会它对它做了兼容性处理。
就这么简单！ 这是关于这个。 ，下一个，config webpack，这个以前也是讲过了？ 如果说你有一些自定义的webpack配置的话，就可以通过这个 config webpack，通过这个来进行配置。
那么这个里，你可以把配置为一个对象。 那么这里边就是webpack配置了，纯粹的webpack配置。 那么你可以自己去写，之前在入门步骤都做过的。 下一个。
Con呃, CSS require module extension. 这是跟CSS相关的配置。 那么这个东西配置是什么意思？ 就是默认情况下，无U它是没有开启这个CSS module的。 它只有对哪种文件？
只有对这种文件后缀是以module点儿后缀结尾的，那么它才会把它视为一个CSS module模块。 那么这里边的内名，它会进行啊做唯一化处理，明白这意思吧？ 那如果说你把这个东西设为force的过后。 它默认是开启的。
你看，这样配置，你把它设为 force 的过后，那么你就可以，你所有的 CSS 文件，它告诉你所有的 CSS、SASS、LESS、Stylers ，这个也是一个 Stylers 也是一个就是预编译器。 这些文件，它都不都会被视为 CSS module，就这么简单。 那么你之前如果说默认情况下，它只有那个。 以猫九中间有个猫九点儿这种文件，它会被视为开启了设置模块，就这么简单。
这里说一下，如果说你有需要的话，配置一下就OK了，其他就没了。
然后就是工程中里边可能会涉及到一些背包的配置，比方说你背包一些自己特别的配置，其实它都给你配置好了啊
一般的一般情况下都不用去管它。 如果说你有这样的配置的话，你去在这个文件里边去写。 它给你加了一个预设，就是，Vulkan Plugin Backup Preset。 ，给加这么一个预设就已经够用了。
如果说你有一些特别的配置的话，你可以去配置这里。 ，这 Bebo 的配置。 那么具体的 Bebo 的配置，就涉及到 Bebo 了。 之前在讲工程化的时候都已经讲过了？
ESLint，如果说你有相对于就是针对 ESLint 的配置的话，你应该去配置这个地方或者这个地方？ 跟一直一写个配置文件就 OK那个比方说这里边好像有一个，这里面没有。 如果说你有的话，那么就可以在这里配置。 如果说你有 PostCSS 的配置的话，你那就写到跟目录下面。
post c s 点 config 点 js 里边？ 那么就是一个，那具体怎么写，那就是这个的问题了，这个的问题了？ 之前讲那个工程化的时候都已经讲过了。 OK，那么这就是关于这个无忧颗粒的配置，也非常的简单。
我总重点的说了一下 public path，对，这跟你以后很有可能有关系的。 其他的，你如果说真的遇到一些特别的场景的话，你可以去看一下这里的文档。 凡是跟打包相关的，你可以参考无忧颗粒； 凡是跟运行相关的。 那跟五六可一就可一就没有关系了，就跟五U本身是有关系的。
好了，这一块就讲到这儿了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/01. 组件通信总结/demo/babel.config.js`**

```javascript
module.exports = {
  presets: [
    '@vue/cli-plugin-babel/preset'
  ]
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-vuex',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'ant-design-vue/dist/antd.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/antd-ui',
    '@/plugins/axios'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios',
    '@nuxtjs/proxy',
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {
    baseURL: 'http://localhost:3000/api'
  },
  proxy: {
    '/api/': {
      target: 'http://127.0.0.1:8080/',
      pathRewrite: {
        '^/api/': ''
      }
    }
  },

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  },
  router: {
    middleware: 'init'
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/07. nuxt-router/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-router',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'element-ui/lib/theme-chalk/index.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/element-ui'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/06. nuxt基本介绍/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-demo',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios',
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {},

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack/webpack.base.js`**

```javascript
const { resolve } = require('path');
const { VueLoaderPlugin } = require('vue-loader');

module.exports = {
  output: {
    filename: '[name].bundle.js',
    path: resolve('./dist'),
    publicPath: '/'
  },
  module: {
    rules: [
      {
        test: /.vue$/,
        use: 'vue-loader',
      },
      {
        test: /.js$/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        },
        exclude: /node_modules/
      },
      {
        test: /.css$/,
        use: ['vue-style-loader', 'css-loader']
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin(),
  ]
}
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/vue.config.js`**

```javascript
// const path = require('path');

module.exports = {
  // chainWebpack: (config) => {
  //   config.resolve.alias.set('@element', path.resolve(__dirname, 'src/components/element'));
  // },
  configureWebpack: {
    resolve: {
      alias: {
        '@element': '@/components/element',
      },
    },
  },
};
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/jest.config.js`**

```javascript
module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue',
  ],
  transform: {
    '^.+\\.vue$': 'vue-jest',
    '.+\\.(css|styl|less|sass|scss|svg|png|jpg|ttf|woff|woff2)$': 'jest-transform-stub',
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    '/node_modules/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@element/(.*)$': '<rootDir>/src/components/element/$1',
  },
  snapshotSerializers: [
    'jest-serializer-vue',
  ],
  testMatch: [
    '**/tests/unit/**/*.spec.(js|jsx|ts|tsx)|**/__tests__/*.(js|jsx|ts|tsx)',
  ],
  testURL: 'http://localhost/',
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
  ],
};
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/.eslintrc.js`**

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
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
  },
  parserOptions: {
    parser: 'babel-eslint',
  },
};
```

## 技术图示

![前端学习主线.png](/images/duiyi/0e5af1dc3ba1fbdd1826f4f047f5d0f3.jpg)

*前端学习主线.png*

![页面引导示意图.jpg](/images/duiyi/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](/images/duiyi/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](/images/duiyi/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

![前端学习主线.png](/images/duiyi/983916c540aa.jpg.jpg)

*前端学习主线.png*

## 相关资料

- 笔记.md
- README.md
- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_16.%20%E6%9B%B4%E5%A4%9A%E9%85%8D%E7%BD%AE_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_my-site_package-lock~814f33e1.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_16.%20%E6%9B%B4%E5%A4%9A%E9%85%8D%E7%BD%AE_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_my-site_package~289c557f.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[模式和环境变量](/2026/12/05/duiyi/1789-interview-m08-015/) ｜ 下一篇：[更多命令](/2026/12/05/duiyi/1791-interview-m08-017/) ➡️ ｜ 返回模块 ｜ 所属合集
