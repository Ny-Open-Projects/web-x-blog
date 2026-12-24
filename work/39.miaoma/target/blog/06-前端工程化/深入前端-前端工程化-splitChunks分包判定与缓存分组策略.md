# 深入前端: 前端工程化-splitChunks分包判定与缓存分组策略

> 基于一个真实构建示例：`optimization.splitChunks` 配在哪、`chunks` 三种取值分别放行谁、`cacheGroups` 怎么把模块归进指定文件，以及动态导入切出来的异步 chunk 为什么「用到才加载」。runtime 抽离与哈希传导是另一条线的话题，这里不展开。

## 纲要

- splitChunks 在配置体系里的位置：`optimization` 下的分包开关
- 切分判定第一层：`chunks` 取值决定哪些 chunk 参与切分
- 切分判定第二层：新 chunk 诞生的四个门槛条件
- `cacheGroups`：模块归组的匹配与优先级
- 动态导入与异步模块：分包前后产物的真实对比
- 用 BundleAnalyzerPlugin 验证分包效果
- 配了不生效的排查路径

## 问题背景：配了分包却看不到 vendor 文件

这套配置的讲解通常覆盖 `entry`、`output`、`module`、`plugins`、`resolve`、`devtool`，最后单独把 `optimization` 拎出来：如果有一些 chunk 要做切分，可以在 `optimization` 下配置 `splitChunks`。这是一个很典型的「以为没配其实配了、以为配了其实没生效」的高频翻车点。

常见的事故现场是这样的：项目里第三方依赖不少，开发者听说了分包，在配置里加了几行 `splitChunks`，构建完一看，产物里根本没有多出 vendor 文件，第三方库还是跟着业务代码挤在一个文件里。更隐蔽的是另一种反向事故：随手把 `splitChunks` 配成了一个简化值，结果所有能切的都被切了，请求数暴涨，页面加载反而变慢。

这两个现象的根源是同一个：`splitChunks` 不是「开了就分包」，而是一套判定流程。一个模块最终会不会被切出来、切出来之后进哪个文件，要依次过几道门槛。理解这套流程，比背配置项重要得多。

## 切分判定的第一层：chunks 决定谁参与切分

`optimization.splitChunks.chunks` 有三个取值：`async`、`initial`、`all`。它们决定的是「哪些类型的 chunk 有资格参与切分」。

| 取值 | 参与切分的范围 | 典型效果 |
|---|---|---|
| `async` | 只切异步引入的模块（`import()` 产生的 chunk） | 动态导入的路由组件之间共享的依赖会被抽出来 |
| `initial` | 只切入口同步引入的模块 | 入口里的公共依赖被抽成初始加载的 chunk |
| `all` | 异步与同步都切 | 共享模块无论从哪条链路进来都参与判定 |

实测用的写法是把 `chunks` 配成 `all`，「就所有切分」。`all` 的含义是：只要模块满足后续判定条件，不管它是被入口同步 import 进来的，还是被某个异步 chunk 动态 import 进来的，都可以被抽到独立的文件里。这也是大多数业务项目推荐的起点，因为路由懒加载和首屏依赖往往共享同一批第三方库，只有 `all` 能让这批库只落进一个文件。

要注意 `all` 不等于「全切」。`chunks` 只是第一道闸门，放行了候选模块之后，还要过第二层的体积与引用次数判定。很多「配了 all 还是没切出来」的问题，卡的不是这一层，而是后面几层。

## 切分判定的第二层：新 chunk 诞生的四个门槛

一个被 `chunks` 放行的模块，要变成独立文件，还要同时满足下面这些条件。这些条件在 Webpack 5 的默认值里都已经内置，这也是「以为没配其实配了」的来源。

| 条件 | 默认值 | 语义 |
|---|---|---|
| `minSize` | 20000（字节） | 生成的新 chunk 至少要有这个体积，太小就不值得单独一个请求 |
| `minChunks` | 1 | 模块至少被多少个 chunk 引用才参与切分（内置 `default` 组覆盖为 2） |
| `maxAsyncRequests` | 30 | 按需加载时，并行的异步请求数上限 |
| `maxInitialRequests` | 30 | 入口页面的初始并行请求数上限 |

这四个门槛组合起来的判定逻辑可以用一句话概括：**切出来的文件必须大到值得一次独立请求，同时不能把页面的并行请求数撑爆。**

- `minSize` 是下限闸门。一个 5KB 的共享工具函数，即使被十个页面共享，默认也不会切出来，因为单独一个 HTTP 请求拿 5KB 不划算，混在调用方文件里反而省请求。
- `maxAsyncRequests` 和 `maxInitialRequests` 是上限闸门。如果满足切分条件的候选 chunk 太多，超过了并行请求数上限，Webpack 会合并一些 chunk 来守住上限。
- 另有一个 `enforceSizeThreshold`（默认 50000 字节）：体积超过这个阈值的 chunk 视为「足够大」，切分时不受请求数上限约束。也就是说大块头永远优先保证被切出来，请求数压力由小块头承担。

判定还有一条共享性要求：对于普通业务模块，只有被多个 chunk 共享才候选。全局 `minChunks` 默认是 1，读起来像是「引用一次就够」，但内置的 `default` 组把 `minChunks` 覆盖成了 2，所以普通业务模块实际需要被 ≥2 个 chunk 引用才进判定；而来自 `node_modules` 的模块走的是内置的 `defaultVendors` 组，引用一次也可以切。这就是为什么第三方库天生更容易被抽成 vendor 文件。

```mermaid
flowchart LR
    A[模块被引用] --> B{chunks 放行?}
    B -- 否 --> Z[留在原 chunk]
    B -- 是 --> C{达到 minChunks<br/>或属于 node_modules?}
    C -- 否 --> Z
    C -- 是 --> D{体积达到 minSize?}
    D -- 否 --> Z
    D -- 是 --> E{请求数未超上限<br/>或体积超过 enforceSizeThreshold?}
    E -- 否 --> F[合并进相邻 chunk]
    E -- 是 --> G[cacheGroups 归组<br/>输出独立文件]
```

## cacheGroups：把模块归进哪个文件

过了门槛的模块还不一定每个都单独成文件，最终的归宿由 `cacheGroups` 决定。`cacheGroups` 是一组命名分组，每个组用 `test` 声明命中范围，命中的模块会被合并进同一个 chunk。一个典型用法就是把所有 vendor 单独分组到一个 vendor chunk 里：

```javascript
optimization: {
  splitChunks: {
    chunks: 'all',
    cacheGroups: {
      vendor: {
        test: /[\\/]node_modules[\\/]/,
        name: 'vendor',
        chunks: 'all'
      }
    }
  }
}
```

这段配置的语义是：路径里包含 `node_modules` 的模块全部归进名为 `vendor` 的文件。实践中还有另一类玩法：如果你的某些模块名称里有特定标识（比如都叫 header），可以写一个 `test` 把它们单独输出成一个文件；同时建议把分组名取一个明确的名字（如 vendor chunk），不要用默认的含糊命名，否则排查产物时对不上号。

`cacheGroups` 内每个组可用的判定字段是这套机制的核心：

| 字段 | 语义 | 实际价值 |
|---|---|---|
| `test` | 命中规则，常见为路径正则 | 圈定哪些模块属于这一组 |
| `priority` | 组的优先级，数值大者胜 | 一个模块被多个组命中时决定归属 |
| `name` | 产出的 chunk 文件名 | 固定名字有利于长效缓存 |
| `minSize` / `minChunks` | 组内覆盖全局默认门槛 | 给特定组放宽或收紧条件 |
| `reuseExistingChunk` | 内容相同的已有 chunk 直接复用 | 避免切出重复文件 |
| `enforce` | 无视 `minSize`、`minChunks` 与请求数上限强制切分 | 关键依赖必须独立成文件时使用 |

优先级的判定规则值得单独强调：**一个模块可以被多个组的 `test` 同时命中，最终只归 priority 最高的组**。Webpack 内置了两个默认组：`defaultVendors`（命中 `node_modules`，priority 为 -10）和 `default`（命中被重复引用的共享模块，priority 为 -20），而自定义组没写 `priority` 时默认取 0，比这两个内置组都高。也就是说自定义组默认就能抢过内置组，不存在「写了自定义组却抢不过内置组」这回事；真正抢不过的情况只有两种，一是这个组显式写了更小的值，二是模块被另一个数值更大的自定义组也命中了。排查归属时就按这个顺序比一遍各组的 priority 数值。

## 动态导入与异步模块：分包的天然边界

用一次真实的构建对比可以看清动态导入对产物形态的影响。同一个模块，先写成静态导入，构建出来的产物是两块；把导入改成 `import()` 动态导入再构建，产物变成了三块：原本的主文件、基础文件，以及这个模块单独输出的子文件。

这个子文件被称作异步模块。它的加载行为有一个关键特征：**在需要用到这个动态模块的时候才会去请求，用不到的时候压根不去加载**。这就是代码分割在运行期的收益来源，首屏只下载首屏需要的代码，路由级页面、低频功能都留在各自的异步 chunk 里按需取。

```mermaid
flowchart TB
    subgraph 静态导入
    S1[index.js 全量包含模块] --> S2[产物两块]
    end
    subgraph 动态导入
    D1[index.js] --> D2[触发 import 才请求]
    D3[async-module.js 独立文件] --> D2
    end
```

配合 `splitChunks` 时，动态导入还带来一个判定上的分支：两个异步路由都依赖同一个第三方库时，这个库会被两个异步 chunk 共享，满足 `minChunks` 共享条件，于是被切出来成为第三个文件，两条路由按需加载时共用它。若没有共享判定，这个库会被复制进两个异步 chunk 各一份，体积直接翻倍。

异步 chunk 的文件名由 `output.chunkFilename` 控制。只配 `filename` 不配 `chunkFilename` 是常见疏漏，切出来的异步文件会落到默认命名上，缓存策略对不上号。

## 用产物验证分包：BundleAnalyzerPlugin 与块数对比

配置是否生效，最终要落到产物上验证。有两条验证路径。

第一条是块数对比。构建产物从两块变三块，就是切分生效的直接信号。更严谨的做法是把动态导入改回静态导入再构建一次，对比两种产物形态，确认多出来的那块确实来自切分而不是其他改动。

第二条是可视化分析。安装 webpack-bundle-analyzer，在插件列表里加一个 `new BundleAnalyzerPlugin()`，重新执行 `pnpm build`，会生成一张矩形树图，每个 chunk 一个大矩形、内部模块按体积嵌套。它能直接回答三个问题：vendor 文件里到底装了什么、有没有体积异常大的依赖、切出来的文件有没有把不该带的模块带进去。

```javascript
const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin

module.exports = {
  plugins: [new BundleAnalyzerPlugin()]
}
```

验证环节还有一个纪律：分析器只在本地诊断时开，不要留在生产构建配置里。它默认会起本地服务并阻塞构建流程，持续集成里会直接卡住。

## 配了不生效的排查路径

按判定流程倒着排查，命中率最高的顺序是：

1. 先看 `chunks` 取值。业务代码是同步 import 而配置还是默认 `async` 时，vendor 永远切不出来，改成 `all`。
2. 再看体积。目标模块加起来不足 `minSize` 时不会单独成文件，确认不是门槛卡住。
3. 然后看组匹配。模块路径是否被 `test` 命中、有没有更高 priority 的组抢先、内置组是否插队。
4. 最后看请求数上限。候选 chunk 太多被合并时，产物里表现为「该切的没切」，把相关的组加 `enforce` 可以强制生效。

排查时配合 `output.chunkFilename` 与分析器看产物归属，基本一轮就能定位。

## API 速览

| 配置项 | 位置 | 说明 |
|---|---|---|
| `optimization.splitChunks` | `webpack.config.js` | 分包总开关，对象或 `false` |
| `splitChunks.chunks` | 同上 | `'async'` / `'initial'` / `'all'`，决定参与切分的 chunk 类型 |
| `splitChunks.minSize` | 同上 | 生成新 chunk 的最小体积，默认 20000 字节 |
| `splitChunks.minChunks` | 同上 | 被引用次数门槛，默认 1 |
| `splitChunks.maxAsyncRequests` | 同上 | 异步并行请求数上限，默认 30 |
| `splitChunks.maxInitialRequests` | 同上 | 入口初始并行请求数上限，默认 30 |
| `splitChunks.enforceSizeThreshold` | 同上 | 超过此体积的 chunk 不受请求数约束，默认 50000 |
| `splitChunks.cacheGroups` | 同上 | 分组规则表，键为组名 |
| `cacheGroups.<name>.test` | 组内 | 命中规则，常为路径正则 |
| `cacheGroups.<name>.priority` | 组内 | 组优先级，多组命中时取最高 |
| `cacheGroups.<name>.name` | 组内 | 产出 chunk 的文件名 |
| `cacheGroups.<name>.enforce` | 组内 | 强制切分，无视 `minSize` 与请求数上限 |
| `output.chunkFilename` | `output` | 非入口 chunk 的文件名模板 |
| `new BundleAnalyzerPlugin()` | `plugins` | 产物体积可视化分析 |

## Demo 简单示例

```javascript
// webpack.config.js
const path = require('path')
const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin

module.exports = {
  mode: 'production',
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].[contenthash].js',
    chunkFilename: '[name].[contenthash].chunk.js'
  },
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendor',
          chunks: 'all',
          priority: 10
        }
      }
    }
  },
  plugins: [
    // 诊断时打开，平时注释掉
    // new BundleAnalyzerPlugin()
  ]
}
```

```javascript
// src/index.js：把大依赖改成动态导入，观察产物块数变化
async function loadHeavy() {
  const { default: heavy } = await import('./heavy')
  heavy.run()
}

document.getElementById('btn').addEventListener('click', loadHeavy)
```

运行 `webpack --config webpack.config.js` 后观察 `dist`：第三方依赖收敛进 `vendor` 文件，`heavy` 模块单独输出为一个异步 chunk，点击按钮时才发起请求。把 `chunks` 改回 `async` 再构建，可对比出同步依赖不再被切分的差异。

## 项目难点与解决方案

### 难点一：vendor 配置了却不出现

- 现状：`splitChunks.cacheGroups` 里写了 vendor 组，构建产物里没有 vendor 文件。
- 原因：业务代码全是同步 import，而外层 `chunks` 保持默认 `async`，同步链路的模块根本没进判定。
- 解法：把 `chunks` 提到 `all`，或给 vendor 组单独写 `chunks: 'all'`。改完用块数对比确认产物多出了 vendor。

### 难点二：切出来的文件太小太碎

- 现状：产物里冒出十几个几 KB 的小 chunk，请求数反而恶化。
- 原因：多个组各自放宽了 `minSize`，加上请求数上限内塞满了候选 chunk。
- 解法：收紧组内 `minSize`，只对确有必要的组开 `enforce`；利用 `enforceSizeThreshold` 让大块优先、小块合并。

### 难点三：一个模块被两个组同时命中，归属不符合预期

- 现状：某 UI 库期望进独立的 UI 组，实际进了 vendor。
- 原因：vendor 的 `test` 范围覆盖了 UI 库路径，且 priority 更高。
- 解法：给 UI 组设置更高的 `priority`，或收窄 vendor 的 `test` 正则把该路径排除。归属判定只看优先级，不看书写顺序。

## 面试考点精讲

### 题目1：Webpack 的 splitChunks 是怎么判定一个模块要不要单独分包的？

**【标准答案】**
> 判定是一条流水线：chunks 放行、共享或来自 node_modules、体积达标、请求数不超限，最后由 cacheGroups 决定归属。

① **类型放行**：`chunks` 决定候选范围，默认 `'async'` 只放行 `import()` 产生的异步模块，同步入口引用的依赖根本不进判定，这是「配了分包却没有 vendor」的第一大原因；改成 `'all'` 才让同步与异步链路共享同一套判定。

② **共享与来源判定**：普通业务模块要被多个 chunk 共享才候选（内置 `default` 组把 `minChunks` 覆盖成 2）；来自 `node_modules` 的模块走内置 `defaultVendors` 组，被引用一次也可以切，所以第三方库天然容易被抽出来。

③ **体积与请求数门槛**：`minSize` 默认 20000 字节，切出来的文件必须大到值得一次独立请求；同时 `maxAsyncRequests` 与 `maxInitialRequests`（默认各 30）守住并行请求数上限，超过上限的候选会被合并。`enforceSizeThreshold` 默认 50000 字节，超过它的 chunk 无视请求数上限强制切出。

④ **归组判定**：过门槛的模块由 `cacheGroups` 按组匹配，多个组同时命中时归 `priority` 最高的组。内置 `defaultVendors` 是 -10、`default` 是 -20，自定义组不写 priority 时默认为 0，所以自定义组默认优先于内置组；反过来被内置组拿走，只可能是自己写了更小值或被另一个更高的自定义组压过。这套取舍的本质是在「请求数」与「缓存粒度」之间找平衡，全切成碎文件省流量但伤并发，全打包省请求但伤缓存。

**【场景延伸】**
- 路由级懒加载项目，两个路由共享同一个图表库。答：库被两个异步 chunk 共享、满足 `minChunks`，在 `chunks: 'all'` 下会切出第三个共享文件，两条路由按需加载时复用，避免库被复制进两个异步 chunk 各一份。
- 小型后台项目，第三方依赖总共不到 100KB。答：直接不分包更优，全部依赖达不到 `minSize` 门槛时强行切碎只会增加请求数，保留单文件或只切 vendor 即可。

**【追问】**
- 为什么默认值是 `chunks: 'async'` 而不是 `'all'`？答：默认保守，只切天然按需的异步模块不改变首屏行为，同步切分会改变页面请求数，留给开发者显式开启。
- `minSize` 设成 0 会怎样？答：任何共享模块都会成文件，请求数暴涨，等效于放弃合并优化，一般只在调试产物归属时临时使用。

**【易错】** 把「配了 `cacheGroups`」当成「必然切分」。组只是归属规则，模块仍要先过 `chunks`、共享性、`minSize` 三道门槛；判配错门槛却反复改组名，怎么改都不生效。

### 题目2：多个 cacheGroups 同时命中一个模块，最终归谁？怎么保证关键依赖一定进指定文件？

**【标准答案】**
> 归 priority 最高的命中组；要强制进指定文件就抬高该组 priority 或对它开 enforce。

① **命中可以重叠**：`test` 只是正则匹配，`node_modules` 里的一个库可以同时被 vendor 组和某个业务域组命中，Webpack 不报错也不按顺序截断，而是收集全部命中组参与竞争。

② **优先级裁决**：竞争结果是 `priority` 数值最大的组拿走模块。内置 `defaultVendors` 为 -10、`default` 为 -20，而自定义组不写 priority 时默认就是 0，所以自定义组默认就赢过内置组；如果反过来出现内置组拿走的情况，说明这个自定义组显式写了负数，把它调到 0 或正数即可。

③ **enforce 的强制语义**：给组开 `enforce: true` 后，该组切分时无视 `minSize`、`minChunks` 与请求数上限（`maxAsyncRequests`/`maxInitialRequests`），适合「这个依赖必须独立成文件」的强约束场景，代价是可能突破请求数上限。要注意 `enforce` 不覆盖外层 `chunks`：外层写 `async` 时同步链路的模块仍然不参与，想让同步模块也进组，得在组内或外层显式写 `chunks: 'all'`。

④ **复用与取舍**：`reuseExistingChunk: true` 时若已有内容相同的 chunk 则直接复用引用而不是再切一份，避免重复产物。归属策略的取舍在于：细分组换来更细的缓存粒度，但组越多、单组体积越小，越容易跌破 `minSize` 反而切不出来，组的设计要对着分析器产物调。

**【场景延伸】**
- UI 组件库按需加载，期望它独立于通用 vendor。答：单独设组，`test` 收窄到该库路径并配更高 priority，vendor 的 `test` 用正则排除该路径双保险。
- 多团队共用一套构建配置，各组都想圈自己的依赖。答：约定 priority 分层（公共 vendor 最高、域组次之），并要求每组 `name` 明确，避免归属漂移引发缓存雪崩。

**【追问】**
- priority 相同时怎么裁决？答：按组定义与匹配的确定顺序取先者，行为依赖实现细节，不要在配置里制造平级竞争，显式拉开数值。
- 组内 `minChunks` 和全局 `minChunks` 冲突听谁的？答：组内字段覆盖全局默认值，只有全局没写时才落到内置默认。

**【易错】** 以为后写的组会覆盖先写的组。归组只认 priority 数值，与书写顺序无关，两个组抢模块时改书写位置毫无作用。

### 题目3：动态导入的路由组件和 node_modules 里的依赖，分包策略上有什么差别？

**【标准答案】**
> 路由组件天然按需切，依赖库靠共享判定收敛进 vendor，前者管首屏请求量，后者管缓存命中。

① **切分动因不同**：路由组件靠 `import()` 的天然边界切分，构建时每个动态导入点就是一个异步 chunk，产物从两块变三块的实证就来自把静态导入改成动态导入；node_modules 依赖没有天然的引用边界，靠 `defaultVendors` 与自定义组按路径归组。

② **共享行为不同**：多个路由组件之间通常互不引用，各自独立成文件即可；依赖库会被多个路由共同引用，若不做切分会被复制进每个异步 chunk 各一份，`chunks: 'all'` 加 vendor 组让它收敛成一个共享文件。

③ **加载时机不同**：路由 chunk 在导航触发时才请求，用不到时压根不加载；vendor 作为初始 chunk 在页面加载时就请求，但换来的是后续每次发布只要依赖版本不变、vendor 哈希不变，浏览器缓存继续命中。

④ **配置落点不同**：路由切分写在业务代码的 `import()` 里，构建配置只负责 `chunkFilename` 命名；依赖切分写在 `cacheGroups` 里，靠 `test` 与 priority 控制归属。两者叠加时要注意请求数：路由切得越碎，异步请求数越接近 `maxAsyncRequests` 上限，超出部分会被合并。

**【场景延伸】**
- 首屏就要用到的图表库，配在异步路由下。答：把它移入首屏同步链路或预加载，否则首屏渲染时才触发异步请求，反而拖慢首屏。
- 巨型依赖只被某个低频页面用。答：保持动态导入让它独立成异步 chunk，不要为了「vendor 更全」把它吸进同步 vendor，让低频代码跟着首屏加载。

**【追问】**
- 异步 chunk 的文件名由什么控制？答：`output.chunkFilename`，不配会落到默认命名，导致异步产物吃不到与入口一致的缓存策略。
- 共享库被两个路由引用但没有切出来？答：检查总体积是否达到 `minSize`、`chunks` 是否为 `all`，以及是否被请求数上限合并。

**【易错】** 给首屏就需要的依赖也做异步切分，把「切了」当「优化了」。异步切分改变加载时机，首屏关键依赖被切走只会增加一条串行请求，切分收益只属于真正按需的代码。

## 参考文档

- https://webpack.js.org/plugins/split-chunks-plugin/
- https://webpack.js.org/configuration/optimization/
- https://webpack.js.org/guides/code-splitting/
- https://webpack.js.org/configuration/output/
- https://github.com/webpack-contrib/webpack-bundle-analyzer
- https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/import

## 总结

splitChunks 的本质是一套判定流水线：`chunks` 决定谁参与，共享性与来源决定候选资格，`minSize` 与请求数上限决定值不值得单独成文件，`cacheGroups` 的 `test` 与 `priority` 决定最终归属。配置翻车几乎都出在「把组当成开关」这个误解上：组只管归属，不管切不切。动态导入提供天然的按需边界，vendor 组收敛共享依赖提供缓存稳定性，两者配合才能同时拿到首屏请求量与长效缓存两个收益。验证永远以产物为准：块数对比看切没切，BundleAnalyzerPlugin 看切得对不对，`chunkFilename` 看命名与缓存策略有没有对上号。
