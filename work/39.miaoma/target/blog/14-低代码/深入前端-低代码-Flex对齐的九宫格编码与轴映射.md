# 深入前端: 低代码-Flex 对齐的九宫格编码与轴映射

## 纲要

- **问题背景与设计动机**
  - 用户说的是屏幕位置，flex 说的是主轴与交叉轴
  - 行列方向一换，同一组属性值的视觉含义就反了
- **九宫格的编码：一个字符串装两个轴**
  - 三乘三的数组，元素是冒号连接的对齐值
  - 第一段是垂直，第二段是水平，顺序一旦约定就不能改
- **选择器：从字符串回到属性**
  - 点击时按冒号切开，两段分别写进两个字段
  - 选中态的判断为什么要区分方向
- **指示器：用三根短线画出对齐结果**
  - 行方向与列方向的指示器是两套画法
  - 分布对齐时短线拉伸，表达的是间距均分
- **轴映射：容器如何把屏幕坐标翻译成 flex 属性**
  - 行方向下水平是主轴，列方向下水平是交叉轴
  - 一次交换，四个属性，两个方向
- **两个真实缺陷**
  - 选中态只比较一个轴，九宫格里会同时亮三格
  - `gap` 未定义时拼出 `undefinedpx`
- **难点与取舍**
  - 存屏幕坐标还是存 flex 轴
  - 分布对齐与固定间距的冲突
  - 协议类型宽于界面取值

---

## 问题背景与设计动机

低代码编辑器的用户不会说 justifyContent。他会说这个块要靠右，那个块要居中，或者整个内容要右下角对齐。这些话描述的是屏幕上的位置，横着看在哪，竖着看在哪。

CSS 的 flex 描述的不是屏幕位置，是轴。主轴方向由 flexDirection 决定，主轴上的对齐叫 justifyContent，交叉轴上的对齐叫 alignItems。行方向下主轴是水平的，列方向下主轴是垂直的。同一组 justifyContent 与 alignItems 的值，在行方向与列方向下呈现的视觉结果完全不同。

于是编辑器需要一个中间表示。它要能直接对应用户看到的九宫格位置，又能在渲染时稳定地翻译成 flex 属性。这个项目选择的中间表示是一个冒号连接的字符串，比如 `flex-start:center`，第一段表示垂直，第二段表示水平。

这个表示有三个好处。第一，它与屏幕坐标一一对应，九宫格的每个格子就是一个字符串。第二，它可以直接作为 React 的 key，不需要额外的索引。第三，它把两个字段打包成一个值，点击时一次赋值就能同时改两个属性，不会出现只改了一半的中间态。

代价是每次读写都要切分与拼接，而且约定的顺序必须写进类型里，否则第一段与第二段互换不会报错，只会让对齐结果整体转九十度。

```mermaid
flowchart LR
    A["用户点击九宫格"] --> B["拿到字符串<br/>flex-start:center"]
    B --> C["按冒号切分"]
    C --> D["写 justifyContent<br/>水平值"]
    C --> E["写 alignItems<br/>垂直值"]
    D --> F["LayoutProtocol"]
    E --> F
    F --> G{"flexDirection"}
    G -->|"row"| H["水平即主轴<br/>直接映射"]
    G -->|"column"| I["水平即交叉轴<br/>交换两个属性"]
    H --> J["CSS 样式"]
    I --> J
```

这张图的关键在最后一个判断。存储层永远是屏幕坐标，渲染层才做轴映射。如果存储层直接存 flex 轴，用户在行方向下设置右对齐，切到列方向后同一个值会变成下对齐，视觉位置跳变。

## 九宫格的编码：一个字符串装两个轴

九宫格的定义是一个三行三列的二维数组：

```ts
type FlexAlign = 'flex-start' | 'center' | 'flex-end'
type AlignGridItemType = `${FlexAlign}:${FlexAlign}`

const ALIGN_GRID: AlignGridItemType[][] = [
    ['flex-start:flex-start', 'flex-start:center', 'flex-start:flex-end'],
    ['center:flex-start', 'center:center', 'center:flex-end'],
    ['flex-end:flex-start', 'flex-end:center', 'flex-end:flex-end'],
]
```

这个数组的排列顺序与视觉九宫格一致。第一行是上排，第一列是左列。左上角是 `flex-start:flex-start`，右下角是 `flex-end:flex-end`。类型用模板字符串字面量约束，两段都必须是三个合法值之一，写成 `start:start` 就通不过类型检查。

这里有一个容易看错的点。字符串的第一段是垂直方向，第二段是水平方向，但数组的第一行变化的是第二段，第一列变化的是第一段。换句话说，数组的行对应垂直位置，数组的列对应水平位置。渲染时按行遍历再按列遍历，得到的顺序与视觉一致，但读代码时容易把行列与水平垂直搞反。

九宫格只覆盖三种对齐值。CSS 的 justifyContent 还支持 `space-between`、`space-around`、`space-evenly`，alignItems 还支持 `stretch`、`baseline`。界面没有暴露这些值，而是用一个独立的开关表达分布对齐：

```ts
const IS_DISTRIBUTED_ALIGNMENT_OPTIONS = [
    { label: '关闭', value: 'false' },
    { label: '分布对齐', value: 'true' },
]
```

分布对齐不是一个九宫格位置，而是一种排列策略。它把主轴上的剩余空间均分到子元素之间，交叉轴上的对齐仍然由九宫格决定。把它做成独立开关，避免了在九宫格里塞入非位置语义的值。

| 视觉位置 | 存储字符串 | 行方向 justifyContent | 行方向 alignItems | 列方向 justifyContent | 列方向 alignItems |
|---|---|---|---|---|---|
| 左上 | `flex-start:flex-start` | flex-start | flex-start | flex-start | flex-start |
| 上中 | `flex-start:center` | center | flex-start | flex-start | center |
| 右上 | `flex-start:flex-end` | flex-end | flex-start | flex-start | flex-end |
| 左中 | `center:flex-start` | flex-start | center | center | flex-start |
| 正中 | `center:center` | center | center | center | center |
| 右中 | `center:flex-end` | flex-end | center | center | flex-end |
| 左下 | `flex-end:flex-start` | flex-start | flex-end | flex-end | flex-start |
| 下中 | `flex-end:center` | center | flex-end | flex-end | center |
| 右下 | `flex-end:flex-end` | flex-end | flex-end | flex-end | flex-end |

这张表是整篇文章的核心。行方向下，字符串第一段（垂直）进 alignItems，第二段（水平）进 justifyContent。列方向下，第一段进 justifyContent，第二段进 alignItems。两个方向用的是同一份存储，映射规则不同。

## 选择器：从字符串回到属性

点击九宫格的某一格，处理函数只做一件事，切分并写入两个字段：

```ts
const handleAlignGridItemClick = (value: AlignGridItemType) => {
    const [alignItems, justifyContent] = value.split(':')
    setValue('props.layout.justifyContent', justifyContent as FlexAlign)
    setValue('props.layout.alignItems', alignItems as FlexAlign)
}
```

两个 `setValue` 是两次独立写入。在 React 的批处理下，它们会在同一次渲染里生效，不会出现只改了一个字段的中间态。如果这段代码放在事件回调之外，比如异步任务里，两次写入可能触发两次渲染，画布会闪一下。

选中态的判断比点击复杂：

```tsx
const selected =
    col === `${justifyContent}:${alignItems}` || isDistributedAlignment
        ? flexDirection === 'column'
            ? colJustifyContent === justifyContent
            : colAlignItems === alignItems
        : false
```

这段逻辑的本意是：如果当前格子与存储值完全一致，或者开启了分布对齐，就进入选中分支；选中分支里再按方向判断该比较哪一段。问题出在比较只做了一半。

行方向下，代码只比较 `colAlignItems === alignItems`，也就是只比较垂直段。九宫格里同一行的三个格子垂直段相同，所以只要垂直段匹配，一行三格都会判定为选中，三根指示器同时出现。列方向下只比较水平段，同一列的三个格子会同时亮。

正确的判断应该是两段都比：

```tsx
const selected = col === `${justifyContent}:${alignItems}` || isDistributedAlignment
```

分布对齐时选中态本来就应该由开关表达，不需要再按方向拆。这段代码把简单问题写复杂了，还引入了三格同亮的缺陷。

## 指示器：用三根短线画出对齐结果

九宫格的每个格子只有二十像素，里面要画出对齐效果。实现用三根短线条表示三个子元素，线条的位置与长度随对齐方式变化。

行方向下，线条是竖条，横向排列。垂直段决定线条在格子里的上下位置，水平段决定线条之间的分布：

```tsx
const [alignItems, justifyContent] = align.split(':')

if (direction === 'row') {
    return (
        <div className="flex justify-between size-full" style={{ flexDirection: 'row', alignItems }}>
            <div style={{ width: 5, height: stretch ? 0 : '60%' }} />
            <div style={{ width: 5, height: stretch ? '100%' : '90%' }} />
            <div style={{ width: 5, height: stretch ? 0 : '40%' }} />
        </div>
    )
}
```

三根线条的高度分别是六成、九成、四成，故意做成不等高，这样即使对齐值相同，也能看出是三根独立的线条，而不是一根粗线。`alignItems` 直接作用在容器上，三根线条作为 flex 子项跟随对齐。

列方向下，线条变成横条，纵向排列，比较的是水平段：

```tsx
return (
    <div className="flex justify-between size-full" style={{ flexDirection: 'column', alignItems: justifyContent }}>
        <div style={{ height: 5, width: stretch ? 0 : '60%' }} />
        <div style={{ height: 5, width: stretch ? '100%' : '90%' }} />
        <div style={{ height: 5, width: stretch ? 0 : '40%' }} />
    </div>
)
```

这里有一个命名上的错位。列方向下，容器是纵向 flex，交叉轴是水平，`alignItems` 接收的应该是水平段，代码传的也是 `justifyContent`。变量名与属性名对不上，但行为是对的，因为在这个上下文里 `justifyContent` 存的是水平值。

分布对齐时，三根线条拉伸到满格，两端线条的尺寸归零：

```tsx
height: stretch ? 0 : '60%'
```

两端归零之后，剩下的只有中间的满格线条，视觉上表达的是间距被均分。这个表达不算精确，但在一格二十像素的尺寸下已经足够。

## 轴映射：容器如何把屏幕坐标翻译成 flex 属性

真正把存储值翻译成 CSS 的地方在容器块：

```tsx
const isRow = blockProps.layout.flexDirection === 'row'

const alignX = isRow ? 'justifyContent' : 'alignItems'
const alignY = isRow ? 'alignItems' : 'justifyContent'

const styles: React.CSSProperties = {
    display: 'flex',
    flexDirection: blockProps.layout.flexDirection || 'row',
    [alignX]: isRow && isDistributedAlignment ? 'space-between' : blockProps.layout.justifyContent || 'flex-start',
    [alignY]: !isRow && isDistributedAlignment ? 'space-between' : blockProps.layout.alignItems || 'flex-start',
    gap: blockProps.layout.gap + 'px',
}
```

这段代码用计算属性名做了一次轴交换。

行方向下，`alignX` 是 justifyContent，`alignY` 是 alignItems。水平值进主轴，垂直值进交叉轴，符合直觉。

列方向下，`alignX` 变成 alignItems，`alignY` 变成 justifyContent。存储里的 justifyContent 其实是水平值，它应该进交叉轴，于是被赋给 alignItems。存储里的 alignItems 是垂直值，它应该进主轴，于是被赋给 justifyContent。

交换之后，用户在九宫格上点的位置与画布上的视觉位置保持一致。切到列方向，原来靠右的块仍然靠右，只是子元素的排列方向从横向变成纵向。

补充一个边界：本项目与本文只覆盖 `row` 与 `column` 两档。`row-reverse` 与 `column-reverse` 会翻转主轴或交叉轴的视觉正方向，上面的映射规则不直接适用，需要单独推导映射表并补断言，这里不展开。

分布对齐的处理也依赖方向。行方向下主轴是水平，`justifyContent` 被替换成 `space-between`；列方向下主轴是垂直，`justifyContent` 同样被替换成 `space-between`。两处判断的条件一个是 `isRow`，一个是 `!isRow`，分别作用在 `alignX` 与 `alignY` 上，最终都落在主轴。

这里有一个语义上的取舍。分布对齐会覆盖主轴上的对齐值，用户在九宫格里选的主轴位置在开启分布后失效，只剩下交叉轴位置有效。界面用开关的选中态提示了这一点，但数据层没有清空主轴值，关闭分布后原来的主轴位置会恢复。这是可逆的设计，比清空更友好。

## 两个真实缺陷

### 缺陷一：选中态只比较一个轴

前面已经拆过这段逻辑。行方向只比垂直段，列方向只比水平段，结果是三格同亮。这个缺陷不会导致数据错误，只会让用户看到三个指示器，无法判断当前到底选了哪一个。

修法有两种。第一种是直接比较完整字符串，分布对齐时单独处理选中态：

```tsx
const selected = col === `${justifyContent}:${alignItems}` || isDistributedAlignment
```

第二种是保留分段比较，但两段都要比：

```tsx
const selected =
    (isDistributedAlignment || colJustifyContent === justifyContent) &&
    colAlignItems === alignItems
```

第一种更简单，也更符合九宫格的语义。分布对齐时选中态本来就不应该由某一格表达，而应该由开关表达。

### 缺陷二：`gap` 未定义时拼出非法值

```ts
gap: blockProps.layout.gap + 'px'
```

`gap` 在协议里是可选的。老数据或新建的容器如果没有写 `gap`，这里会得到 `undefinedpx`。浏览器解析失败，`gap` 属性被忽略，容器回到默认间距零。视觉上看不出报错，只是间距设置不生效。

正确的写法是先判空再拼单位：

```ts
gap: typeof gap === 'number' ? `${gap}px` : undefined
```

同类问题在尺寸单位上也存在。宽度可能是 `auto` 或 `full`，渲染前要经过一层映射，把 `full` 转成 `100%`，把数字加单位。任何直接拼接字符串的地方都要先判断值的存在性与类型。

| 输入 | 直接拼接 | 正确结果 |
|---|---|---|
| `gap: 12` | `12px` | `12px` |
| `gap: undefined` | `undefinedpx` | 不设置 |
| `width: 'full'` | `fullpx` | `100%` |
| `width: 'auto'` | `autopx` | `auto` |

## 项目难点与解决方案

### 难点一：存屏幕坐标还是存 flex 轴

**现状**：存储层用冒号字符串表示水平与垂直两个屏幕方向，渲染层按 flexDirection 做交换。

**原因**：用户操作的是屏幕位置，flex 属性是渲染细节。如果存储层直接存 flex 轴，方向切换后视觉位置会跳变，用户会认为设置丢了。

**解法**：存储层固定为屏幕坐标，渲染层做一次纯函数映射。映射函数要单独抽出来并写测试，覆盖行与列两个方向、九种位置、分布对齐开关的两种状态，共 2 × 9 × 2 = 36 组；方向与开关的交叉是四种组合。

### 难点二：分布对齐与固定间距的冲突

**现状**：分布对齐把主轴对齐替换成 `space-between`，`gap` 仍然生效，两者同时作用时间距等于 gap 加均分空间。

**原因**：`space-between` 与 `gap` 不是互斥属性，浏览器会先扣除 gap 再分配剩余空间。用户以为分布对齐会忽略 gap，实际不会。

**解法**：在界面层明确两者的关系。开启分布对齐时，把间距输入置灰或提示当前间距仍然生效。如果产品要求分布对齐忽略 gap，就在渲染时把 gap 置零，不要只改对齐值。

### 难点三：协议类型宽于界面取值

**现状**：`LayoutProtocol` 的 `justifyContent` 与 `alignItems` 用的是 React 的 CSS 属性类型，允许 `space-around`、`stretch` 等值；界面只产出三个对齐值与一个分布开关。

**原因**：协议直接借用了 React 的类型，省去了自定义联合类型的工作，但也把渲染层不需要的值放了进来。

**解法**：协议层收窄成三个值的联合类型，分布对齐用独立布尔字段表达。渲染层如果需要更多值，在映射函数里扩展，不要让外部数据直接写进样式。

## API 速览

| API 或属性 | 作用 | 注意点 |
|---|---|---|
| `flexDirection` | 决定主轴方向 | 只允许 `row` 与 `column` |
| `justifyContent` | 主轴对齐 | 列方向下存储的是垂直值 |
| `alignItems` | 交叉轴对齐 | 列方向下存储的是水平值 |
| `space-between` | 分布对齐 | 与 `gap` 同时生效 |
| `gap` | 子项间距 | 未定义时不能拼接 `px` |
| `CSSProperties` | 样式类型 | 计算属性名要保证键合法 |
| `split(':')` | 拆分九宫格值 | 两段顺序固定 |
| `useWatch` | 订阅布局字段 | 只订阅需要的四项 |

## Demo 简单示例

下面把轴映射抽成纯函数，并给出三组断言。纯函数的好处是可以脱离 React 测试，方向与位置的组合都能覆盖。

```ts
type ScreenAlign = { x: 'flex-start' | 'center' | 'flex-end'; y: 'flex-start' | 'center' | 'flex-end' }

function toFlexStyle(direction: 'row' | 'column', align: ScreenAlign, distributed: boolean) {
    const main = distributed ? 'space-between' : direction === 'row' ? align.x : align.y
    const cross = direction === 'row' ? align.y : align.x

    return {
        display: 'flex',
        flexDirection: direction,
        justifyContent: main,
        alignItems: cross,
    }
}

console.log(toFlexStyle('row', { x: 'flex-end', y: 'flex-start' }, false))
// justifyContent: flex-end, alignItems: flex-start

console.log(toFlexStyle('column', { x: 'flex-end', y: 'flex-start' }, false))
// justifyContent: flex-start, alignItems: flex-end

console.log(toFlexStyle('row', { x: 'center', y: 'center' }, true))
// justifyContent: space-between, alignItems: center
```

第一组与第二组是同一个屏幕位置在两种方向下的结果。行方向下靠右是主轴末端，列方向下靠右是交叉轴末端。第三组验证分布对齐只覆盖主轴，交叉轴仍然保留居中的位置。

## 面试考点精讲

### 题目1：九宫格对齐为什么存屏幕坐标而不是直接存 flex 属性

**【标准答案】**
> 因为用户操作的是屏幕位置，flex 属性随方向变化，直接存储会让方向切换后视觉位置跳变。

① **语义稳定**：屏幕坐标只有一套，水平与垂直与方向无关。用户点右下角，无论容器是横向还是纵向，他都希望内容在右下角。存 flex 属性则要把右下翻译成两组不同的值，方向一换就要重算。

② **映射集中**：把翻译放在渲染层，映射逻辑只有一处，行与列两个分支可以单独测试。存 flex 属性则要在每次方向切换时改写所有子节点的对齐值，写入面更大。

③ **数据可读**：`flex-start:flex-end` 这样的值可以直接对应九宫格的位置，调试时看一眼就知道用户选了什么。存成 `justifyContent: flex-end` 还要结合方向才能还原视觉位置。

④ **取舍**：存屏幕坐标的代价是渲染前必须做一次映射，而且映射函数写错不会报错，只会让对齐结果转九十度。直接用 flex 属性则省掉这层翻译，但把方向耦合进了数据。低代码平台选择前者，因为数据要被持久化与跨端复用。

**【机制串联】**
点击九宫格 → 写入冒号字符串 → 存进 LayoutProtocol → 渲染时按方向拆分 → 行方向直接映射 → 列方向交换两个属性 → 生成 CSS。

**【场景延伸】**
- 如果平台要支持 grid 布局。答：屏幕坐标仍然可用，映射层增加一个 grid 分支，把两个方向翻译成 justify-items 与 align-items，存储层不变。
- 如果要把页面导出成绝对定位。答：屏幕坐标可以直接换算成 top 与 left 的基准点，比 flex 属性更容易迁移。

**【追问】**
- 方向切换时要不要改写存储值。答：不要，存储值保持屏幕语义，改写会让历史数据与当前方向耦合。
- 分布对齐为什么不做成九宫格的一格。答：分布对齐不是位置，是剩余空间的分配策略，与九宫格的九个位置不在一个维度。
- 映射函数要不要处理非法值。答：要，非法值回退到 flex-start，不能让 undefined 进入样式。

**【易错】** 把字符串第一段当成水平方向。顺序约定反了不会报错，只会让所有对齐整体旋转九十度。

### 题目2：flexDirection 从 row 切到 column 时，如何保证视觉位置不变

**【标准答案】**
> 在渲染层交换 justifyContent 与 alignItems 的取值来源，存储层保持屏幕坐标不动。

① **交换规则**：行方向下水平值进 justifyContent，垂直值进 alignItems；列方向下水平值进 alignItems，垂直值进 justifyContent。交换的是取值来源，不是属性本身。

② **主轴与交叉轴**：flexDirection 决定主轴，row 的主轴是水平，column 的主轴是垂直。分布对齐作用在主轴上，所以 row 时替换 justifyContent，column 时仍然替换 justifyContent，只是这个属性此时承载垂直方向。

③ **验证方法**：取一个角点做对照，比如右下。行方向下 justifyContent 为 flex-end，alignItems 为 flex-end；列方向下 justifyContent 为 flex-end，alignItems 为 flex-end。两组值相同，但来源不同，视觉结果一致。

④ **取舍**：也可以在切换方向时重写存储值，让存储永远等于 flex 轴。代价是每次切换都要遍历子节点，而且撤销栈里会出现一批与用户操作无关的记录。渲染层交换更干净。

**【机制串联】**
读取 flexDirection → 判断 isRow → 计算 alignX 与 alignY → 从屏幕坐标取水平值与垂直值 → 按计算出的键写入样式 → 浏览器按主轴与交叉轴布局。

**【场景延伸】**
- 如果容器同时支持换行。答：换行后交叉轴对齐作用于每一行，映射规则不变，但要额外处理 align-content，九宫格不覆盖这个维度。
- 如果子项数量为零。答：对齐属性仍然写入，但没有子项可对齐，画布应显示空容器占位，而不是让对齐值失效。

**【追问】**
- 为什么不在 CSS 里用逻辑属性回避交换。答：逻辑属性解决的是书写方向，不解决主轴与交叉轴的语义差异，row 与 column 的对齐属性本来就不同。
- 交换后测试怎么写。答：对九种位置乘两个方向做快照，断言生成的样式对象，纯函数可以直接跑单元测试。
- 分布对齐在列方向下替换哪个属性。答：仍然替换 justifyContent，因为列方向的主轴是垂直，justifyContent 承载主轴。

**【易错】** 只交换属性名，不交换取值来源。结果是行方向正常，列方向下水平与垂直对齐互换。

### 题目3：分布对齐与 gap 同时存在时，间距到底怎么算

**【标准答案】**
> 浏览器先扣除所有 gap，再把剩余空间按 space-between 均分到子项之间，两者叠加而不是互斥。

① **计算顺序**：容器可用宽度减去所有固定 gap，得到剩余空间；space-between 把剩余空间分成 n 减一份，放在相邻子项之间；最终相邻间距等于 gap 加均分空间。

② **边界情况**：只有一个子项时没有可分配的空间，space-between 退化为起点对齐；子项总宽超过容器时剩余空间为负，space-between 退化为 flex-start，gap 仍然保留。

③ **界面表达**：开关只表达对齐策略，不表达间距归零。用户开启分布对齐后仍然可以调 gap，调大 gap 会让均分空间变小，视觉上间距变大但分布仍然均匀。

④ **取舍**：如果产品希望分布对齐完全接管间距，就要在开启时把 gap 置零，关闭时恢复原值。这个做法更符合直觉，但要多存一份原值，撤销栈也要记录这次隐式修改。

**【机制串联】**
容器宽度 → 减去子项宽度总和 → 减去 gap 总和 → 得到剩余空间 → space-between 均分 → 相邻间距等于 gap 加均分空间。

**【场景延伸】**
- 如果子项宽度是百分比。答：百分比按容器宽度计算，可能与 gap 叠加后溢出，布局时要给容器留出 gap 的余量。
- 如果要求两端对齐但间距固定。答：不能用 space-between，应该用 margin 或 gap 加 justify-content: flex-start，再单独处理末端。

**【追问】**
- gap 为 undefined 时会怎样。答：拼成 undefinedpx 被浏览器忽略，等同于没有 gap，分布对齐仍然生效。
- space-around 与 space-between 的差别。答：space-around 在两端也留半份空间，space-between 两端贴边。
- 分布对齐要不要影响交叉轴。答：不影响，交叉轴仍由九宫格的位置决定。

**【易错】** 认为开启分布对齐后 gap 失效。实际上两者叠加，间距会比预期更大。

## 参考文档

- MDN Flexbox 对齐：https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Aligning_items_in_a_flex_container
- MDN justify-content：https://developer.mozilla.org/en-US/docs/Web/CSS/justify-content
- MDN align-items：https://developer.mozilla.org/en-US/docs/Web/CSS/align-items
- MDN gap：https://developer.mozilla.org/en-US/docs/Web/CSS/gap
- CSS Tricks 的 Flexbox 指南：https://css-tricks.com/snippets/css/a-guide-to-flexbox/
- React 计算属性名：https://react.dev/learn/javascript-in-jsx-with-curly-braces

## 总结

九宫格的核心是把屏幕坐标与 flex 轴分开。存储层用冒号字符串固定垂直与水平两段，渲染层按 flexDirection 做一次交换。行方向下水平值是主轴，列方向下水平值变成交叉轴，交换的是取值来源，不是属性名。

分布对齐是独立维度，它替换主轴对齐，不影响交叉轴，也不取消 gap。选中态的判断必须比较完整字符串，只比较一个轴会让三格同亮。`gap` 与特殊尺寸值在拼接单位前必须判空，`undefinedpx` 不会报错，只会静默失效。
