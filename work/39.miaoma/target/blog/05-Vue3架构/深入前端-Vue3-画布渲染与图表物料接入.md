# 深入前端: Vue3-画布渲染与图表物料接入

> 图表在低代码平台里不是组件，是物料。物料要能被拖、被配、被远程加载、被多个渲染引擎接管，所以它必须有一份与实现无关的描述，和一层只负责分发的渲染器。这篇按物料接入协议、三层渲染器、ECharts 双引擎、ZRender 笔刷模型、D3 数据绑定、数据加工器六段拆开讲。

## 纲要

- 问题背景：把图表写成组件，为什么三个月后必然失控
- 物料接入协议：meta、schema、renderer 三段分离
- 三层渲染器
  - block renderer 负责结构分发
  - chart renderer 负责引擎分发
  - engine renderer 负责具体绘制
- 策略模式的落地形态：`components` 映射与 `component :is`
- ECharts 接入
  - 按需引入与 `use` 注册
  - Canvas 与 SVG 双引擎切换
  - `vue-echarts` 的 props 契约
- ZRender 接入
  - 容器 ref 与 `init`
  - 面向对象的图元模型
  - 属性变更与重绘、动画
- D3 接入
  - 选择集与数据绑定
  - `enter` 与 `append` 的绘图链
  - 地图投影与经纬度换算
- Canvas 与 SVG 的选型判据
- 数据加工器：插件基座替代 if/else
- 主题注入与实例生命周期
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 问题背景：把图表写成组件，为什么三个月后必然失控

最开始的写法总是这样：页面里 `import LineChart from './LineChart.vue'`，传一个 `data` 进去，完事。单页面上三五个图表，这种写法没有任何问题。

问题出在图表变成物料之后。物料要满足四个额外约束：

第一，它要被配置。用户在属性面板里改标题、改配色、改维度映射，这些配置必须是一份可序列化的数据，不能藏在组件的 `data` 里。

第二，它要被替换。同一个业务位置，今天用折线图，明天产品说要换成柱状图，甚至要换成一张地图。如果类型写死在模板里，换一次就要改一次代码。

第三，它要被远程加载。行业图表、定制大屏组件不一定在主包里，可能是另一个团队打包后丢到 CDN 上的独立产物。

第四，它要能被多种引擎画出来。ECharts 擅长常规统计图，ZRender 擅长自定义图元，D3 擅长数据驱动的 SVG，一张大屏上三种都要出现。

把这四条压在一个 `.vue` 文件里，结果就是一个几百行、内部全是 `if (type === 'line')` 的怪物。所以实践中第一件事不是画图，是分层：把「描述」和「绘制」切开，再把「绘制」按引擎再切一刀。

## 物料接入协议：meta、schema、renderer 三段分离

一个可视化物料在平台里对应三条信息，它们存在不同地方，生命周期也不同。

| 组成 | 内容 | 存放位置 | 变更频率 |
|---|---|---|---|
| meta | 物料名、图标、分类、默认尺寸、可配置项清单 | 物料注册表，随平台发版 | 低 |
| schema | 用户在当前页面上填的那些值，颜色、维度、数据源 | 页面 JSON，随页面保存 | 高 |
| renderer | 真正把 schema 画出来的组件 | 渲染器包，可远程加载 | 中 |

这样拆的直接收益是：页面数据里只有 schema，没有组件引用。同一份页面 JSON 换一个 renderer 版本，页面不用动；反过来，renderer 升级也不需要迁移历史页面数据。

这三段落到 `blocks` 目录下：每个物料一个文件，导出名称、对应的组件、默认 schema。渲染器本身不维护这张表，表放在更外层的注册表里，最后通过插件一次性注册进 Vue 应用：

```typescript
// blocks/index.ts
import ChartBlock from './chart'
import ImageBlock from './image'
import TextBlock from './text'

export const blocks = [ChartBlock, ImageBlock, TextBlock]

export function initBlocks(app: App) {
  blocks.forEach((block) => {
    app.component(block.name, block.component)
  })
}
```

入口处一行 `app.use(initBlocks)` 就完成注册。这个细节很重要：如果注册表写死在渲染器内部，渲染器就成了一个知道所有物料的巨型 switch，远程物料永远插不进来。注册表外置之后，新增物料只是往数组里加一项。

## 三层渲染器

从页面到像素，中间要过三道分发。第一道看 block 的 `type` 决定用哪个块组件，第二道看图表物料的 `engine` 决定用哪个引擎渲染器，第三道才是引擎自己的绘制逻辑。

```mermaid
graph TD
    A[页面 JSON] --> B[BlockRenderer]
    B -->|type=chart| C[ChartBlock]
    B -->|type=text| D[TextBlock]
    B -->|type=image| E[ImageBlock]
    C --> F[ChartRenderer]
    F -->|engine=echarts| G[EchartsChartRenderer]
    F -->|engine=zrender| H[ZrenderChartRenderer]
    F -->|engine=d3| I[D3ChartRenderer]
    G --> J[echarts.init + setOption]
    H --> K[zrender.init + add]
    I --> L[d3.select + data + append]
```

三层各管一件事，边界清楚到可以用一句话描述：

- `BlockRenderer`：拿到 `block.type`，从注册表取组件，用 `component :is` 渲染，并把整个 block 通过 `v-bind` 透传下去。
- `ChartRenderer`：拿到 `block.props.engine`，从引擎映射表取渲染器，同样用 `component :is`。
- 具体引擎渲染器：只认 schema，不管自己是被谁调用的。

为什么不让 `BlockRenderer` 直接判断引擎？因为图表只是物料的一种。文本块、图片块、表格块、视频块都不需要引擎这一层概念。把引擎判断塞进 `BlockRenderer`，等于让所有物料都背着一个只有图表用得上的分支。分层的目的不是好看，是让无关的物料不感知无关的概念。

## 策略模式的落地形态

策略模式落到代码上其实只有两个对象：一张映射表和一次动态组件渲染。

```typescript
// ChartRenderer.vue
<script setup lang="ts">
import { computed } from 'vue'
import EchartsChartRenderer from './EchartsChartRenderer.vue'
import ZrenderChartRenderer from './ZrenderChartRenderer.vue'
import D3ChartRenderer from './D3ChartRenderer.vue'

const props = defineProps<{ block: ChartBlock }>()

const components = {
  echarts: EchartsChartRenderer,
  zrender: ZrenderChartRenderer,
  d3: D3ChartRenderer,
}

const renderer = computed(() => components[props.block.props.engine] ?? EchartsChartRenderer)
</script>

<template>
  <component :is="renderer" :schema="block.props" />
</template>
```

这段代码有三个值得说的点。

第一，映射表是常量，不进响应式。`components` 用普通对象声明，不套 `reactive`。组件对象本身不需要变成响应式，套上去反而会让 Vue 在渲染时多做一层代理。

第二，`computed` 只依赖 `engine` 一个字段。用户改颜色、改数据，`engine` 没变，`renderer` 就不会重算，`component :is` 也不会重建组件实例。这一点直接决定了拖拽属性面板时图表会不会闪。

第三，必须有兜底。`?? EchartsChartRenderer` 看起来多余，实际是远程物料场景的必需品：老页面里存着一个已经下线的 `engine` 值，没有兜底整页白屏。

还有一个容易忽略的细节：`block` 传下去之前最好 `toRaw` 一下。渲染器内部如果对 props 做深比较或者丢给第三方库，代理对象会带来两类麻烦，一是第三方库认不出这是普通对象，二是无意的读取会被记进依赖，造成意料之外的重渲染。

## ECharts 接入

ECharts 的接入分两步：先解决包体积，再解决渲染引擎。

### 按需引入与 use 注册

完整引入 `echarts` 会把所有图表类型和所有坐标系都打进产物：以 ECharts 5/6 为例、不含 GL，全量 min 产物约 1 MB、gzip 后约 300 KB 量级；按需引入后同页面通常能降到百 KB 量级，具体随注册模块数变化。正确做法是从 `echarts/core` 拿内核，再按需注册：

```typescript
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'

echarts.use([
  LineChart, BarChart, PieChart,
  GridComponent, TooltipComponent, LegendComponent,
  CanvasRenderer,
])

const chart = echarts.init(containerRef.value, null, { renderer: 'canvas' })
chart.setOption(option)
```

`use` 的作用是把这些模块挂到内核的注册表上。没注册的图表类型，`setOption` 时不会报错，只会静默画不出来，这是接入阶段最常见的坑：图例有了、坐标轴有了，就是没有线，因为 `LineChart` 忘了 `use`。

### 双引擎切换

ECharts 从 4.0 起就是双引擎架构，底层可以选择 Canvas 或 SVG。切换只改一个参数：

```typescript
// Canvas 引擎，默认
echarts.init(dom, 'dark', { renderer: 'canvas' })

// SVG 引擎
echarts.init(dom, 'dark', { renderer: 'svg' })
```

切换之后，开发者工具里整棵图形结构从一张 `canvas` 变成一堆 `path` 和 `g`。这个差异能破除一个常见的误解：很多人用了几年 ECharts，以为它只会画 Canvas。

两个引擎的差异不只是输出格式。Canvas 引擎把图元画进位图，每个图元至少一次 `fill`/`stroke`、单图元开销小，总耗时随图元数近似线性增长但斜率低，只有整块清屏或逐像素填充时成本才与画布面积强相关；每次缩放、每次容器尺寸变化都要整块重绘。SVG 引擎把图元变成真实 DOM，浏览器自己做矢量缩放和合成，节点一多，DOM 数量和样式计算就成了瓶颈，曲线比 Canvas 更陡。

### vue-echarts 的 props 契约

如果不想手写 `init`、`setOption`、`resize`、`dispose` 这一套生命周期，可以直接用 `vue-echarts`。它把 ECharts 实例包成组件，对外暴露的 props 很克制：

```vue
<template>
  <v-chart
    class="chart"
    :option="option"
    :theme="theme"
    autoresize
  />
</template>

<script setup lang="ts">
import { use } from 'echarts/core'
import VChart from 'vue-echarts'
</script>
```

`option` 变化时内部会调 `setOption`，`autoresize` 会挂 `ResizeObserver` 接管尺寸变化。要注意 `option` 的更新语义：`setOption(option)` 默认是合并，删除某个系列必须显式传 `{ notMerge: true }`，否则旧系列会留在图上。这个行为在属性面板里反复切换图表类型时特别明显，不处理就会出现两张图叠在一起。

注册方式有两种，`v-chart` 或 `VChart`，本质是同一个组件，全局注册用前者，局部引入用后者。

## ZRender 接入

ZRender 是 ECharts 的底层渲染库，独立使用时它是一个面向对象的 2D 绘图库：你不需要碰 `ctx.beginPath()`，只需要造图元对象，然后丢进场景。

### 容器 ref 与 init

```vue
<template>
  <div ref="containerRef" class="zr-container" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as zrender from 'zrender'

const containerRef = ref<HTMLDivElement>()
let zr: zrender.ZRenderType | null = null

onMounted(() => {
  if (!containerRef.value) return
  zr = zrender.init(containerRef.value, { renderer: 'svg' })
  zr.add(new zrender.Text({
    style: { text: 'Hello ZRender', x: 20, y: 40, fill: '#333' },
  }))
})

onBeforeUnmount(() => {
  zr?.dispose()
  zr = null
})
</script>
```

`init` 的第二个参数里，`renderer` 可以写 `canvas` 或 `svg`，和 ECharts 是同一套底层开关。之所以能在两者之间随便切，是因为 ZRender 把「图元树」和「绘制后端」拆开了，切引擎只换后端，图元定义一行不用改。

可以把 ZRender 理解成一支笔刷：拿到实例，指哪画哪。这个比喻对应的是它的 API 形态，`zr.add(el)` 就是落笔，`zr.remove(el)` 就是擦掉，`zr.refresh()` 就是重画。

### 面向对象的图元模型

ZRender 的每个可视元素都是一个类实例，构造参数是一个配置对象：

```typescript
// 文本
const text = new zrender.Text({
  style: { text: 'Hello ZRender', x: 20, y: 40, fill: '#1f6feb' },
})

// 圆
const arc = new zrender.Arc({
  shape: { cx: 120, cy: 120, r: 40, startAngle: 0, endAngle: Math.PI * 2 },
  style: { fill: '#f6c344' },
})

// 贝塞尔曲线
const curve = new zrender.BezierCurve({
  shape: {
    x1: 0, y1: 200, cpx1: 60, cpy1: 40,
    cpx2: 160, cpy2: 40, x2: 220, y2: 200,
  },
  style: { stroke: '#e5534b', lineWidth: 2 },
})

zr.add(text)
zr.add(arc)
zr.add(curve)
zr.refresh()
```

这套模型和 Canvas 原生 API 的差别在于状态归属。原生 Canvas 里，颜色是上下文的状态，画完一个图形如果不重置，下一个图形会继承；ZRender 里，颜色是图元自己的属性，图元之间互不影响。多图元叠加时，这个差别能省掉大量 `save` 和 `restore`。

### 属性变更与动画

改图元只要改属性，然后重绘：

```typescript
text.attr({ style: { fill: '#e5534b' } })
zr.refresh()
```

要做补间动画，用图元自带的 `animateTo`：

```typescript
arc.animateTo({ shape: { r: 80 } }, 600)
```

改文字颜色的过程里有个容易踩的坑：文字一开始不显示，根因是同一块容器被 D3 与 ZRender 先后接管，两者的根节点打架。`zrender.init` 本来就会自带 svg 根节点，图元只需要 `zr.add()`，不需要手工 `append` 根节点。结论很简单：一个容器只交给一个渲染库。

## D3 接入

D3 的写法最像 jQuery，全是链式调用：选择、绑定数据、进入、追加、设属性。

### 选择集与绘图链

```typescript
import * as d3 from 'd3'

const container = d3.select(containerRef.value)
const svg = container.append('svg')
  .attr('width', 480)
  .attr('height', 240)

const data = [12, 36, 58, 74]

svg.selectAll('rect')
  .data(data)
  .enter()
  .append('rect')
  .attr('x', (_, i) => i * 60 + 10)
  .attr('y', (d) => 240 - d * 2)
  .attr('width', 40)
  .attr('height', (d) => d * 2)
  .attr('fill', '#4f8cff')
```

`selectAll('rect').data(data).enter().append('rect')` 这一串是 D3 的核心范式。`selectAll` 选中的是「将要存在但还不存在」的占位，`enter` 把它们实例化，`append` 决定用什么标签。理解这一点，才能理解为什么第一次渲染和后续更新的代码不一样：更新要配合 `join`，否则每刷新一次就多一批矩形。

画地图的流程也是这条链：先请求经纬度数据，按投影换算成画布坐标，再描边、绑定事件。经纬度换算是纯数学，`d3.geoMercator()` 这类投影把球面坐标映射到平面，换算完才好算面积和描边路径。

### 为什么 D3 适合 SVG

D3 的强项是「数据到 DOM 的映射」，它不负责像素。它算出来的是 `x`、`y`、`width` 这些属性，交给浏览器去画。所以 D3 天然适合 SVG 场景：每个图元是一个节点，可以被 CSS 选中、可以被事件系统命中、可以被无障碍工具读到。

反过来说，用 D3 在 Canvas 上画，等于放弃了它一半的能力，因为 Canvas 里没有节点，`selectAll` 无从谈起。

## Canvas 与 SVG 的选型判据

这是可视化面试的必问题，答的时候不能只说「数据量大用 Canvas」。

| 维度 | Canvas | SVG |
|---|---|---|
| 图形本质 | 位图，像素栅格 | 矢量，DOM 节点 |
| 缩放表现 | 放大会糊，需按 devicePixelRatio 重绘 | 任意缩放不失真 |
| 万级图元 | 一次绘制调用，性能稳定 | DOM 数量爆炸，样式计算成瓶颈 |
| 事件命中 | 需自己做坐标反查 | 浏览器原生命中，直接绑事件 |
| 可访问性 | 需要额外的文本替代 | 节点天然可读 |
| 内存占用 | 与画布尺寸相关，图元本身几乎不额外占内存（与图元数弱相关） | 与节点数强相关 |
| 调试 | 只能看一张图 | 可在开发者工具里逐个节点查 |

结论可以压缩成三句话：

第一，图元数量超过一万，优先 Canvas，因为 DOM 的创建和样式计算成本远高于一次绘制。

第二，需要精细交互、需要 SEO 或无障碍、需要在大屏上无损放大，优先 SVG，因为矢量和大屏是它的主场。

第三，数量不大时两者差别不大，按团队熟悉度和调试便利性选，不要为了性能指标做无意义的优化。

还有一条实践口径：ECharts 默认走 Canvas，大屏项目可以试着切 SVG，因为大屏的分辨率和缩放场景多，矢量更稳。

## 数据加工器：插件基座替代 if/else

后端给的是一份通用结构，比如一组 `{ name, value, timestamp }`。折线图要 `xAxis.data` 加 `series.data`，饼图要 `{ name, value }` 数组，地图要按区域编码聚合。多数人的第一反应是写一个 `transform(type, data)`，里面一排 `if`。

常见做法是把转换函数做成插件，由一个基座统一管理：

```typescript
type Transformer = (raw: RawData) => ChartSchema

class ChartTransformer {
  private transformers = new Map<string, Transformer>()

  use(name: string, transformer: Transformer) {
    this.transformers.set(name, transformer)
    return this
  }

  transform(name: string, raw: RawData): ChartSchema {
    const fn = this.transformers.get(name)
    if (!fn) throw new Error(`transformer not found: ${name}`)
    return fn(raw)
  }
}

export const chartTransformer = new ChartTransformer()

// 注册
chartTransformer.use('line', lineTransformer)
chartTransformer.use('pie', pieTransformer)
chartTransformer.use('map', mapTransformer)
```

`use` 返回 `this`，是为了能链式注册。内部用 `Map` 而不是对象，是为了避开原型链上的键污染，`constructor`、`toString` 这类键名不会误命中。

这个设计的收益在扩展点上：新图表类型只要写一个转换函数加一行注册，不用改 `transform` 本身，也不用担心改坏别的类型。和前面 `ChartRenderer` 的映射表是同一个思想，只是作用在数据层而不是组件层。

这层关系压成一句话就是：能靠插件、规则、策略模式解决的问题，就不要用 `if/else` 解决。`if/else` 的问题不是丑，是每加一个分支都要重新验证所有分支。

## 主题注入与实例生命周期

主题不要从属性一层层往下传。图表渲染器可能在四层组件之下，逐层透传会让中间层背上一堆与自己无关的 props。用 `provide` 在应用层注入一次：

```typescript
// 应用入口
const theme = ref<'light' | 'dark'>('light')
provide('chart-theme', theme)

// 引擎渲染器内
const theme = inject<Ref<'light' | 'dark'>>('chart-theme', ref('light'))
watchEffect(() => {
  chart.setOption({ backgroundColor: theme.value === 'dark' ? '#111' : '#fff' })
})
```

注意注入的是 `ref` 而不是它的值。注入值会丢掉响应性，主题切换时图表不会跟着变，这是 `provide/inject` 最经典的坑。

生命周期比主题更容易出事。ECharts 实例、ZRender 实例、`ResizeObserver`、`requestAnimationFrame` 循环，这些都是绑定在 DOM 上的外部资源，组件卸载时必须逐个释放：

```typescript
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chart?.dispose()
  zr?.dispose()
})
```

不 `dispose` 的后果是内存泄漏加报错。ECharts 会在 `window` 上留 resize 监听，容器已经被移除了，回调里访问 `clientWidth` 就是 `null`。`vue-echarts` 内部处理了这一套，手写 `init` 就必须自己负责。

## 常见报错与排查

接入过程中遇到的问题高度集中，下面这张表覆盖了绝大部分。

| 现象 | 常见原因 | 处理 |
|---|---|---|
| 图表区域空白但无报错 | 图表类型未 `use` 注册 | 检查 `echarts.use` 是否包含对应图表类 |
| 切换类型后两张图叠加 | `setOption` 走合并模式 | 传 `{ notMerge: true }` |
| 缩放后模糊 | 未按 `devicePixelRatio` 设置画布尺寸 | 重设 `width` 与 `height` 并缩放上下文 |
| 切页面后报 `null` | 实例未销毁，resize 回调访问已卸载容器 | `onBeforeUnmount` 或 `onDeactivated` 中 `dispose` |
| 文字图元不显示 | 容器被 D3 与 ZRender 共用 | 一个容器只用一个渲染库 |
| 主题切换无效 | `inject` 拿到的是值不是 `ref` | 注入 `ref` 并在 `watchEffect` 中读取 |

## API 速览

| API | 所属 | 作用 | 关键参数 |
|---|---|---|---|
| `echarts.init(dom, theme, opts)` | echarts/core | 创建实例 | `renderer: 'canvas' \| 'svg'` |
| `echarts.use([...])` | echarts/core | 注册图表与组件模块 | 图表类、组件类、渲染器 |
| `chart.setOption(option, opts)` | 实例 | 更新配置 | `notMerge`、`lazyUpdate` |
| `chart.resize()` | 实例 | 重算尺寸 | 无 |
| `chart.dispose()` | 实例 | 销毁实例 | 无 |
| `zrender.init(dom, opts)` | zrender | 创建画笔 | `renderer: 'canvas' \| 'svg'` |
| `zr.add(el)` | 实例 | 加入图元 | 图元实例 |
| `zr.refresh()` | 实例 | 重绘 | 无 |
| `el.attr(cfg)` | 图元 | 改属性 | `style`、`shape` |
| `el.animateTo(target, time)` | 图元 | 补间动画 | 目标属性、时长 |
| `d3.select(el)` | d3 | 选中节点 | 选择器或 DOM |
| `.data(arr).enter().append(tag)` | d3 | 数据绑定与实例化 | 数据数组、标签名 |
| `.attr(k, fn)` | d3 | 设属性 | 属性名、取值函数 |
| `defineAsyncComponent(opts)` | vue | 异步组件 | `loader`、`timeout`、`onError` |
| `component :is` | vue | 动态组件 | 组件对象或名称 |

## Demo 简单示例

下面这段是一个最小可运行的图表物料，自带引擎切换和销毁逻辑，可以直接放进 `ChartBlock` 里用。

```vue
<template>
  <div class="chart-block">
    <div ref="containerRef" class="chart-canvas" :style="{ height: `${height}px` }" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'

echarts.use([
  LineChart, BarChart,
  GridComponent, TooltipComponent, LegendComponent,
  CanvasRenderer, SVGRenderer,
])

interface ChartSchema {
  chartType: 'line' | 'bar'
  renderer: 'canvas' | 'svg'
  categories: string[]
  values: number[]
  height?: number
}

const props = withDefaults(defineProps<{ schema: ChartSchema }>(), {
  schema: () => ({
    chartType: 'line',
    renderer: 'canvas',
    categories: [],
    values: [],
    height: 320,
  }),
})

const containerRef = ref<HTMLDivElement>()
const height = ref(props.schema.height ?? 320)
let chart: echarts.ECharts | null = null

function buildOption(schema: ChartSchema) {
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: [schema.chartType === 'line' ? '趋势' : '对比'] },
    grid: { left: 40, right: 16, top: 40, bottom: 32 },
    xAxis: { type: 'category', data: schema.categories },
    yAxis: { type: 'value' },
    series: [{
      type: schema.chartType,
      name: schema.chartType === 'line' ? '趋势' : '对比',
      data: schema.values,
      smooth: schema.chartType === 'line',
    }],
  }
}

function mount() {
  if (!containerRef.value) return
  chart = echarts.init(containerRef.value, undefined, {
    renderer: props.schema.renderer,
  })
  chart.setOption(buildOption(props.schema))
}

onMounted(mount)

// 只重建实例的情况：渲染引擎变了。其余变化都走 setOption
watch(
  () => props.schema.renderer,
  () => {
    chart?.dispose()
    chart = null
    mount()
  },
)

watch(
  () => [props.schema.chartType, props.schema.categories, props.schema.values],
  () => {
    chart?.setOption(buildOption(props.schema), { notMerge: false })
  },
  { deep: true },
)

onBeforeUnmount(() => {
  chart?.dispose()
  chart = null
})
</script>
```

三个要点。第一，`renderer` 是 `init` 时的参数，运行时改不了，所以它变化时必须 `dispose` 后重建实例，不能靠 `setOption`。第二，`chartType` 之类可以靠 `setOption` 覆盖的变化不要重建实例，否则每次改配置都会丢动画和缩放状态。第三，`echarts.use` 写在模块顶层，只执行一次；写在 `onMounted` 里虽然也能跑，但每次挂载都会重复注册。

## 项目难点与解决方案

### 难点一：属性面板高频修改导致图表闪烁

现状：用户拖动颜色选择器，图表每帧都重建实例，画面闪烁，拖完还要等一会儿才稳定。

原因：`component :is` 绑定的组件对象如果放在 `computed` 里且依赖了整个 `block`，任何一个字段变化都会让 `computed` 重算。重算后即使组件类型没变，Vue 也可能因为对象引用变化而走重建路径。

解法：把 `computed` 的依赖收窄到 `engine` 一个字段，映射表用常量对象，不进响应式。同时对 schema 的更新做一次 `requestAnimationFrame` 合并，一帧内多次修改只 `setOption` 一次。改造后拖拽全程没有重新 `init`，只有 `setOption` 在跑。

### 难点二：三种引擎共用一份数据，字段对不上

现状：ECharts 要 `xAxis.data` 与 `series.data`，D3 要平铺数组，ZRender 要自己算坐标。渲染器内部各写一套映射，后端加一个字段就要改三处。

原因：数据转换逻辑散落在渲染器里，没有单一入口。渲染器本该只认「已经处理好」的 schema，却承担了适配后端的职责。

解法：抽出数据加工器，每种图表类型一个转换插件，统一注册在 `ChartTransformer` 基座上。渲染器只接收标准 schema，后端字段变化只改对应插件。收益是可测试，每个转换函数是纯函数，输入输出都能单测。

### 难点三：切换页面后画布实例残留

现状：在编辑器里切换页面，来回几次后内存明显上涨，控制台出现 `Cannot read properties of null` 的 resize 报错。

原因：`init` 出来的实例没有在页面切换时销毁。路由级组件被 `keep-alive` 缓存时不会触发 `onBeforeUnmount`，实例和 `ResizeObserver` 都还挂在旧容器的引用上。

解法：把实例的创建与销毁绑定到 `onActivated` 与 `onDeactivated`，或者在 `watch(pageId)` 里显式 `dispose`。更彻底的做法是让渲染器接受一个 `pageId` 作为 `key`，页面一切换整棵子树重建，实例自然回收。代价是失去缓存带来的首屏优势，所以最终方案是：常规块用 `key` 重建，重型图表块用 `keep-alive` 加 `onDeactivated` 手动挂起。

## 面试考点精讲

### 题目1：可视化物料为什么要把 block renderer 和 chart renderer 拆成两层？

**【标准答案】**
> 两层拆分的本质是把结构分发和引擎分发解耦，让物料协议不依赖任何具体图表库。

① **职责单一**：`BlockRenderer` 只认 `block.type`，负责从注册表取组件；`ChartRenderer` 只认 `block.props.engine`，负责从引擎映射表取渲染器。两层各自只做一次查表加一次 `component :is`，没有交叉判断。

② **协议稳定**：页面 JSON 里存的是 `type` 与 `engine` 两个字符串，不存组件引用。ECharts 换成 ZRender 只改 `engine` 的值，页面数据不动；物料升级也不需要迁移历史页面。

③ **扩展成本低**：新增一种图表引擎，只在 `ChartRenderer` 的 `components` 映射里加一行，`BlockRenderer` 和其他物料（文本、图片、表格）完全不感知。反过来，新增一种非图表物料，也不需要碰图表这一层。

④ **为什么不合并成一层**：合并后 `BlockRenderer` 必须知道 `engine` 这个只有图表才有的概念，所有物料都被迫背一个用不上的分支。分支本身不贵，贵的是它把「物料」和「图表引擎」两个变化频率不同的维度绑在了一起，任何一边改动都要回归另一边。

**【机制串联】**
页面 JSON → `BlockRenderer` 按 `type` 查注册表 → `ChartBlock` 透传 schema → `ChartRenderer` 按 `engine` 查映射表 → 引擎渲染器 `init` 并绘制。

**【场景延伸】**
- 如果平台只有一种图表库，还需要拆两层吗？答：仍建议拆，第二层可以先只有一个实现，但接口留着，后续接第二个引擎时不用改上层。
- 如果物料不是图表而是表格，第二层换成什么？答：换成表格渲染器，按 `renderer: 'canvas' | 'dom'` 分发，分层逻辑完全一致。

**【追问】**
- 两层都用 `component :is`，性能上有额外开销吗？答：只有一次组件解析，开销可以忽略，真正的开销来自映射表被误放进响应式导致的重复计算。
- 映射表里查不到 `engine` 怎么办？答：必须有兜底实现，老页面存着已下线的引擎值时，兜底能避免整页白屏。

**【易错】** 把 `components` 映射表写成 `reactive`，导致每次 schema 变化都触发映射表代理层重建，图表随之重新挂载。

### 题目2：Canvas 和 SVG 在可视化项目里怎么选？

**【标准答案】**
> 判据是图元数量与交互精度，不是框架偏好：万级以上图元选 Canvas，需要精细交互与无损缩放选 SVG。

① **图形本质不同**：Canvas 输出位图，绘制结果是一块像素；SVG 输出矢量，每个图元是真实 DOM 节点。位图放大必然失真，矢量任意缩放都清晰，这是两者一切差异的源头。

② **性能拐点不同**：Canvas 单图元绘制开销小，总耗时随图元数近似线性增长但斜率低，只有整块清屏或逐像素填充时成本才与画布面积强相关；SVG 的成本与节点数强相关，节点上万后样式计算和重排会成为瓶颈，曲线更陡。

③ **交互能力不同**：SVG 的节点可以被浏览器原生命中，绑事件、加 `:hover`、做无障碍都直接可用；Canvas 没有节点，命中检测要自己写坐标反查，比如遍历图元做包围盒判断。

④ **为什么不无条件选 Canvas**：数据量不大的大屏场景，SVG 的清晰度和调试便利性明显更好，开发者工具里能逐个节点查样式。为了一个用不上的性能余量放弃可维护性，是典型的过度优化。

**【机制串联】**
图元数量估算 → 决定渲染后端 → ECharts 用 `init` 的 `renderer` 参数切换 → ZRender 用同一参数切换 → D3 只走 SVG 路径。

**【场景延伸】**
- 同一张大屏上既有热力图又有交互地图，怎么处理？答：分层渲染，热力图用 Canvas 画在底层，交互元素用 SVG 叠在上层，两块容器独立管理。
- 数据从一万涨到十万，必须换引擎吗？答：先看瓶颈，如果是绘制耗时换 Canvas，如果是坐标计算耗时则要换算法或降采样，换引擎解决不了计算问题。

**【追问】**
- Canvas 在高分屏上为什么会糊？答：画布像素尺寸没按 `devicePixelRatio` 放大，CSS 尺寸不变而位图分辨率不足，需要按比例设置 `width` 与 `height` 再缩放上下文。
- SVG 节点太多怎么优化？答：视口裁剪，只渲染可视区内的节点，移出视口的节点从 DOM 上摘掉，本质是把虚拟滚动搬到 SVG 上。

**【易错】** 把「数据量大用 Canvas」当成唯一判据，忽略了交互精度和无障碍需求，做出一个大屏上点不中元素的图表。

### 题目3：多种图表引擎的接入协议怎么统一，为什么不用 if/else？

**【标准答案】**
> 统一协议的核心是把「类型到实现」的映射外置成注册表，运行时只做一次查表，新增类型不改分发逻辑。

① **协议三段**：物料元信息（meta）、页面实例数据（schema）、渲染实现（renderer）分开存放。meta 随平台发版，schema 随页面保存，renderer 可远程加载，三者生命周期不同，混在一起必然互相牵制。

② **分发靠映射**：`ChartRenderer` 维护 `{ echarts, zrender, d3 }` 的常量映射，数据加工侧维护 `{ line, pie, map }` 的转换器映射。两处都是查表加兜底，没有条件分支。

③ **注册靠插件**：数据加工器用 `use(name, fn)` 往 `Map` 里注册，返回 `this` 支持链式调用。新类型只写一个纯函数加一行注册，不触碰已有实现。

④ **为什么不用 if/else**：分支的成本不在书写，在验证。每加一个 `else if`，所有旧分支都要重新回归；而查表加注册的改动面是新增的一行，旧路径完全不变。分支还会让打包器难以做静态分析，注册表则天然支持按需加载。

**【机制串联】**
后端原始数据 → 加工器按图表类型选转换插件 → 产出标准 schema → `ChartRenderer` 按 `engine` 选渲染器 → 引擎 `init` 并绘制。

**【场景延伸】**
- 远程物料怎么接进这套协议？答：物料打包成独立产物发布到 CDN，运行时用 `defineAsyncComponent` 加载，成功后往注册表注册，失败走降级占位。
- 转换器需要访问页面级配置怎么办？答：把配置作为第二个参数传给转换函数，保持纯函数形态，不要让它去读全局状态。

**【追问】**
- 注册表用 `Map` 还是普通对象？答：用 `Map`，避免 `constructor`、`toString` 这类原型链键名误命中，也方便遍历和删除。
- 转换器抛错怎么处理？答：在 `transform` 入口捕获，返回兜底 schema 并上报，渲染层不应该因为数据不合格而整块崩掉。

**【易错】** 把渲染器组件直接写进页面 JSON，等于把代码引用存进了数据，产物换版本后历史页面全部失效。

## 参考文档

- ECharts 官方文档，渲染器与初始化参数：https://echarts.apache.org/zh/api.html#echarts.init
- ECharts 按需引入指南：https://echarts.apache.org/handbook/zh/basics/import
- ZRender 官方文档与图元 API：https://ecomfe.github.io/zrender-doc/public/
- D3 官方文档，数据绑定与选择集：https://d3js.org/d3-selection
- D3 地理投影：https://d3js.org/d3-geo
- Vue 3 动态组件与异步组件：https://cn.vuejs.org/guide/essentials/component-basics.html#dynamic-components
- Vue 3 依赖注入：https://cn.vuejs.org/guide/components/provide-inject.html
- vue-echarts 仓库与用法：https://github.com/ecomfe/vue-echarts
- MDN Canvas 与 SVG 对比：https://developer.mozilla.org/zh-CN/docs/Web/API/Canvas_API

## 总结

图表物料接入这件事，代码量不大，难在分层。

第一层是数据结构的分层，meta、schema、renderer 三段各有各的生命周期，混在一起就会出现「改个颜色要发版」或者「升级渲染器要迁移数据」这类问题。

第二层是渲染职责的分层，`BlockRenderer` 管结构，`ChartRenderer` 管引擎，具体渲染器只管画。三层之间的契约是两个字符串，`type` 和 `engine`，其余全是透传。

第三层是数据适配的分层，后端结构到图表 schema 的转换做成插件，注册在一个基座上，用查表替代分支。

具体到引擎，ECharts 靠 `use` 做按需注册、靠 `init` 的 `renderer` 切双引擎；ZRender 靠 `init` 拿到画笔、靠图元对象和 `attr` 做绘制；D3 靠选择集和数据绑定把数据映射成 SVG 节点。三者的共同点是都把「图元描述」和「像素输出」分开了，理解了这一层，换库只是换 API 名。

落到实现上，有四条必须守住：一个容器只交给一个渲染库，切引擎必须重建实例；主题通过 `provide` 注入 `ref`，不要注入解包后的值；卸载时 `dispose`、`disconnect`、`cancelAnimationFrame` 一个都不能少；未知 `engine`、未知 `type`、转换器缺失都要有可用兜底。
