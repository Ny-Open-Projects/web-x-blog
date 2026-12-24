# 深入前端: React18-变体映射表与类名合成

变体系统是组件库里最像工程的那一块。它要解决的不是「按钮长什么样」，而是「八种形态乘三种尺寸共二十四段，再叠一层 hover 状态就是四十八段，怎么不把它们写成一段段重复样式」。这篇文章拆一个只有 118 行的变体实现，看清它的三层结构：词表、映射表、合成方式，然后用 24 组笛卡尔积的真实渲染结果，指出哪些属性真的在起作用，哪些是从定义到产物都没人消费的死配置。

## 纲要

本文只讲变体从声明到样式的这条链路：词表如何约束取值、映射表如何组织颜色、合成由谁完成、以及产物层面的实际差异。受控与非受控的判定规则属输入类组件的通用契约，设计令牌与暗色派生属于主题层的职责，这里都不展开。

- 8 个变体、3 个尺寸是怎么被两个不同的词表分别约束的
- `Record<ButtonVariant, VariantColorResolverResult>` 这个映射表结构，为什么有一个字段始终没用上
- 这个库没有做类名合成，做的是样式插值，两者在冲突处理上是两个世界
- 24 组组合只产出 8 份 CSS，说明尺寸维度完全没接上
- 五档高度变量定义了却无人消费，这类死配置怎么提前发现

## 三个组成部分

变体系统的骨架可以拆成三段，缺一段就会退化成硬编码。

| 组成 | 职责 | 本仓库的落点 | 行数 |
|---|---|---|---|
| 词表 | 约束合法取值，给编辑器补全 | `buttonVariants` 的 `as const` 数组 | 2 |
| 映射表 | 把每个取值映射到一组具体属性 | `variantMap: Record<ButtonVariant, VariantColorResolverResult>` | 50 |
| 合成 | 把属性变成最终样式，并处理优先级与冲突 | styled-components 模板插值 | 39 |

三段之间是单向的：词表定义取值，映射表按取值索引，合成按映射结果生成样式。任何一段松动，另外两段都会跟着坏。

```mermaid
graph LR
    V["词表 buttonVariants as const"] -->|"推导 ButtonVariant"| M["映射表 Record 变体到颜色组"]
    S["尺寸字面量 small medium large"] -->|"独立维度，当前未接线"| C["合成层 styled 模板插值"]
    M -->|"插值函数返回具体值"| C
    C -->|"计算哈希类名"| O["产物规则 etNFkF 等 8 份"]
    T["主题 CSS 变量 primary-color-6"] -->|"运行时解析"| O
    O -->|"24 组笛卡尔积只有 8 份"| R["尺寸维度断开的证据"]
```

先看词表：

```ts
// packages/ui/src/components/Button/types.ts
const buttonVariants = ['filled', 'light', 'outline', 'transparent', 'white', 'subtle', 'default', 'gradient'] as const

export type ButtonVariant = (typeof buttonVariants)[number]

export interface ButtonProps {
    variant?: ButtonVariant
    size?: 'small' | 'medium' | 'large'
    disabled?: boolean
}
```

`as const` 的作用是把数组字面量收窄成元组，再用索引访问类型取出联合类型。这样 8 个字符串只写一次，类型与运行时值不会漂移。如果写成 `const buttonVariants: string[]`，`ButtonVariant` 就会退化成 `string`，补全和校验同时失效。

但注意尺寸的写法：`size?: 'small' | 'medium' | 'large'` 是内联字面量，没有走同样的词表机制。而同一仓库的主题类型里另有一套尺码：

```ts
// packages/ui/src/core/types/theme.types.ts
export type AcmeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
```

两套词表并存：组件用 `small/medium/large`，主题用 `xs/sm/md/lg/xl`。这不是风格问题，是接口不一致。使用者从主题文档里学到 `md`，到 Button 上写 `size="md"` 会直接被类型拒绝；反过来写 `size="medium"` 在主题相关的 API 里又不认。一个组件库内部出现两套尺码语言，后面的维护成本会持续付出。

## 映射表：五个字段，一个没用

映射表是变体系统的核心。类型先定：

```ts
export interface VariantColorResolverResult {
    background: string
    hover: string
    color: string
    border: string
    hoverColor?: string
}
```

五个字段里，`hoverColor` 是可选的，而在 8 个变体的映射里一次都没出现。也就是说，这个字段从类型定义到现在，从来没有被赋值过，也没有任何代码读它。它的存在只说明作者预留了「hover 时改文字色」的能力，但没实现。

映射表本身长这样（节选三个有代表性的）：

```ts
const variantMap: Record<ButtonVariant, VariantColorResolverResult> = {
    filled: {
        color: '#fff',
        background: 'var(--acme-primary-color-6)',
        hover: darken('var(--acme-primary-color-6)', 0.01),
        border: `1px solid var(--acme-primary-color-6)`
    },
    transparent: {
        color: 'var(--acme-primary-color-6)',
        background: 'transparent',
        hover: 'transparent',
        border: 'none'
    },
    gradient: {
        color: '#fff',
        background: `linear-gradient(45deg, var(--acme-primary-color-6), ${lighten('var(--acme-primary-color-6)', 0.4)})`,
        hover: `linear-gradient(45deg, var(--acme-primary-color-6), ${lighten('var(--acme-primary-color-6)', 0.4)})`,
        border: 'none'
    }
}
```

三处值得停一下。

第一处，`filled` 的 hover 走 `darken('var(--acme-primary-color-6)', 0.01)`。因为入参是 `var(...)`，`darken` 走的不是数值分支，而是直接拼一个 CSS 函数：

```ts
export function darken(color: string, alpha: number) {
    if (color.startsWith('var(')) {
        return `color-mix(in srgb, ${color}, black ${alpha * 100}%)`
    }
    const { r, g, b, a } = toRgba(color)
    const f = 1 - alpha
    const dark = (input: number) => Math.round(input * f)
    return `rgba(${dark(r)}, ${dark(g)}, ${dark(b)}, ${a})`
}
```

所以 filled 的 hover 最终是 `color-mix(in srgb, var(--acme-primary-color-6), black 1%)`。这个函数在主流浏览器要 2023 年之后才全面可用，老环境里整条声明会被丢弃，hover 表现为无变化。而同一份代码里，写死十六进制的变体走的是 `rgba()` 数值路径，兼容性没有这个问题。同一个 API 在两种入参下产出两种兼容级别，这是隐形成本。

第二处，`transparent` 的 hover 是 `transparent`，与 background 完全相同，等于没有 hover 反馈。第三处，`gradient` 的 hover 也与 background 逐字相同，同样没有反馈。两个变体的 hover 字段写了，但写的是同一个值，属于「填了等于没填」。

这类问题靠读代码很难发现，因为每一行看起来都合理。有效的检查方式是**对同一变体的 background 与 hover 做字符串相等比较**，相等即标记为无效 hover。8 个变体里能揪出 2 个。

## 合成：这个库没有类名合成

很多组件库的变体系统由三件套组成：`clsx` 拼类名、`cva` 定义变体映射、`tailwind-merge` 处理冲突。本仓库走的是另一条路：styled-components 的模板插值。

```ts
export const Button = styled.button<{ variant?: keyof typeof variantMap }>`
    ${ButtonVarsCss}

    color: ${props => getVariantColors(props.variant).color};
    background: ${props => getVariantColors(props.variant).background};
    border: ${props => getVariantColors(props.variant).border};

    &:not(:disabled):hover {
        background: ${props => getVariantColors(props.variant).hover};
    }
`
```

每次渲染时，插值函数被调用，返回一个具体值，styled-components 把它与模板拼成完整 CSS，算一个哈希作为类名。产物里看到的类名是两个：`sc-aYaIB etNFkF`，前一个是组件级静态类（同一个 styled 组件共享），后一个是样式哈希（内容不同则不同）。

这两种合成方式的差别在冲突处理上，而且差别很大：

| 维度 | 类名合成（clsx + cva + tw-merge） | 样式插值（styled-components） |
|---|---|---|
| 冲突来源 | 多个类名各自带声明，后加载或高优先级者胜 | 同一规则内的声明，源码顺序决定 |
| 冲突处理 | 需要 merge 工具按属性去重 | 天然只有一份声明，不存在冲突 |
| 产物形态 | 一个元素挂多个语义类名 | 一个元素挂一个哈希类名 |
| 使用者覆盖 | 传 className 即可覆盖，符合直觉 | 需要 styled(Button) 或更高优先级选择器 |
| 调试可读性 | 类名能看出语义 | 哈希类名，只能靠 DevTools 的组件名 |
| 体积 | 类名短，样式集中在样式表 | 每个变体一份规则，重复声明多 |

插值方案的优点是**变体之间不会互相打架**。因为每个变体只输出一份 `background`，不存在两个类名都声明 background 的情况。缺点是**使用者难以覆盖**：styled-components 生成的也是单类选择器，与使用者传入的类名特异性相同，胜负由样式表顺序决定——styled 的样式在运行时注入、位于使用者样式表之后，源顺序上后到者胜。想稳定覆盖得用 `styled(Button)` 包一层，或者用更高特异性的选择器。

如果要用类名方案，一个不依赖第三方库的最小实现大约 20 行：

```ts
type Variant = Record<string, Record<string, string>>
type Selection = Record<string, string | boolean | undefined>

function resolveVariants(spec: Variant, selection: Selection) {
    return Object.keys(selection)
        .map(key => {
            const value = selection[key]
            if (value === false || value === undefined || value === null) return ''
            const group = spec[key]
            if (!group) return ''
            return group[value === true ? 'true' : String(value)] ?? ''
        })
        .filter(Boolean)
        .join(' ')
}
```

这个实现的关键在最后一步：只做拼接，不做冲突消解。真要做到像 tailwind-merge 那样按属性覆盖，需要一张「属性到工具类前缀」的映射表，复杂度立刻上一个量级。这也是为什么很多团队最后还是引入现成库。

## 24 组组合，8 份产物

变体系统的验收不能只看单个变体对不对，要看笛卡尔积。8 个变体乘 3 个尺寸共 24 组，每组单独服务端渲染一次，收集类名与注入的 CSS。

```
组合总数：24
不同产物 CSS 份数：8
不同类名数：8
每个变体下不同尺寸产生的 CSS 份数：
  default     1
  filled      1
  light       1
  outline     1
  transparent 1
  white       1
  subtle      1
  gradient    1
```

结论很直接：24 组组合，只有 8 种产物，每个变体下三种尺寸产出的 CSS 完全相同。尺寸在类型层有定义，但在组件入口与样式层都没接上，24 组只落成 8 份产物。

再看单个变体的产物细节：

| 变体 | 类名（第二段哈希） | CSS 字节 | 高度变量数 | font-size | padding |
|---|---|---|---|---|---|
| default | etNFkF | 803 | 5 | 1rem | 0.375rem 0.75rem |
| filled | cAwjAB | 875 | 5 | 1rem | 0.375rem 0.75rem |
| light | fEzzeT | 803 | 5 | 1rem | 0.375rem 0.75rem |
| outline | bUSfEi | 847 | 5 | 1rem | 0.375rem 0.75rem |
| transparent | gMQkGf | 803 | 5 | 1rem | 0.375rem 0.75rem |
| white | ftVFQp | 800 | 5 | 1rem | 0.375rem 0.75rem |
| subtle | dpfmOg | 790 | 5 | 1rem | 0.375rem 0.75rem |
| gradient | jtBRSe | 980 | 5 | 1rem | 0.375rem 0.75rem |

三列数字连起来读：每个变体都带着 5 个高度变量，却没有一条规则消费它们；每个变体的 font-size 都是 1rem，padding 都一样。尺寸维度需要的正是这三样东西，全部是常量。

首条规则的实际内容（压缩后）：

```
.etNFkF{--button-height-xs:30px;--button-height-sm:36px;--button-height-md:42px;--button-height-lg:50px;--button-height-xl:60px;display:inline-block;font-weight:400;...}
```

5 个变量、30 到 60 像素五档，定义了、输出了、进产物了，然后没人用。字节上它们是白付的：每个变体多约 110 字节，8 个变体接近 1 KB，在 790 到 980 的总量里占一成以上。

这张表还暴露一个附带问题：CSS 字节从 790 到 980 跨度 190 字节，全部来自颜色值长度差异。`gradient` 最贵，因为它把 `linear-gradient` 写了两遍（background 与 hover 各一份，且内容相同）。如果 hover 复用 background 的声明，能省下约 100 字节。

## 把尺寸接上

补尺寸不是加几行样式那么简单，要先决定尺寸影响哪些属性。常见的是高度、水平内边距、字号三项，与已定义的五档变量对齐。

```ts
const sizeMap = {
    small: { height: 'var(--button-height-sm)', padding: '0 0.75rem', font: '0.875rem' },
    medium: { height: 'var(--button-height-md)', padding: '0 1rem', font: '1rem' },
    large: { height: 'var(--button-height-lg)', padding: '0 1.5rem', font: '1.125rem' }
} as const

const getSizeStyles = (size: keyof typeof sizeMap = 'medium') => sizeMap[size]
```

然后在样式里消费：

```ts
export const Button = styled.button<{ variant?: keyof typeof variantMap; size?: keyof typeof sizeMap }>`
    ${ButtonVarsCss}

    height: ${p => getSizeStyles(p.size).height};
    padding: ${p => getSizeStyles(p.size).padding};
    font-size: ${p => getSizeStyles(p.size).font};
`
```

同时还要做两件配套的事：

① 把 `size` 透传到 DOM 或 styled 组件。原实现里 Button 组件的参数解构只取了 `variant`、`disabled`、`children`，`size` 连读都没读，所以哪怕样式层支持了，调用方传进来也到不了。

② 统一尺码词表。要么把组件的 `small/medium/large` 改成 `sm/md/lg` 并映射到主题的 `AcmeSize`，要么在组件内部做一次翻译，但不要两套词表并列存在。

补完之后再跑一次笛卡尔积，产物份数应该从 8 变成 24（或按实际组合数）。这个数字就是验收标准：**如果尺寸改变了而产物份数没变，说明尺寸还没真正接上**。

## API 速览

| API | 类型 | 取值 | 说明 |
|---|---|---|---|
| `variant` | `ButtonVariant` | `filled` `light` `outline` `transparent` `white` `subtle` `default` `gradient` | 缺省时按 `default` 处理 |
| `size` | 字面量联合 | `small` `medium` `large` | 当前不参与样式 |
| `disabled` | `boolean` | 真值时禁用并降透明度 | 同时写 `data-disable` 属性 |
| `block` | 无（通过 className） | `btn-block` | 样式里支持，组件未透出 |
| `variantMap` | 内部常量 | 8 个键 | 变体到颜色组的映射 |
| `getVariantColors` | 内部函数 | 参数默认 `default` | 缺省变体的兜底 |
| `ButtonVarsCss` | 内部片段 | 5 个高度变量 | 已输出但无消费方 |
| `VariantColorResolverResult` | 接口 | 4 必填加 1 可选 | `hoverColor` 从未被使用 |

## Demo 简单示例

枚举全部变体，配合尺寸，观察产物是否随尺寸变化：

```tsx
import { AcmeProvider, Button } from '@acme/ui'

const VARIANTS = ['default', 'filled', 'light', 'outline', 'transparent', 'white', 'subtle', 'gradient'] as const
const SIZES = ['small', 'medium', 'large'] as const

export function Matrix() {
    return (
        <AcmeProvider>
            {SIZES.map(size =>
                VARIANTS.map(variant => (
                    <Button key={size + variant} variant={variant} size={size}>
                        {variant} / {size}
                    </Button>
                ))
            )}
        </AcmeProvider>
    )
}
```

打开 DevTools 的样式面板，把同一个变体的三个尺寸并排选中，会看到类名完全相同、声明完全相同。这个观察本身就是尺寸未接线的证据，比读代码快。

## 项目难点与解决方案

**难点一：两套尺码词表并存。** 组件用 `small/medium/large`，主题类型用 `xs/sm/md/lg/xl`。使用者从任一侧学到的词在另一侧无效，而且两边的编译器都只报「类型不匹配」，不会告诉你其实存在另一套。

解决方案是先定一个主词表（建议用主题的 `AcmeSize`，因为它覆盖面更广），组件侧要么直接用，要么写一层显式映射并导出类型别名。判断有没有修好：写一个只引类型的小文件，`size` 传 `sm` 能通过，传 `small` 报错，且两处引用的是同一个类型符号。

**难点二：映射表字段冗余，改一处不知道影响谁。** `VariantColorResolverResult` 五个字段里 `hoverColor` 从未使用，`border` 里混着 `1px solid` 这样的复合值，导致想单独调边框颜色必须改整串。

解决方案是把复合值拆开：`borderColor` 与 `borderWidth` 分开，`hoverColor` 要么实现要么删掉。拆开之后映射表变成「每个字段一个值」，可以按字段做 diff，也能被设计令牌系统直接消费。

**难点三：hover 写了但无效。** `transparent` 与 `gradient` 的 hover 与 background 逐字相同，等于没有状态反馈。这两个变体在自动化测试里都能通过，因为没有断言 hover 生效。

解决方案是加一条结构性检查：遍历映射表，对每个变体断言 `background !== hover`，除非它显式声明不需要 hover。这条断言不需要渲染，纯数据检查，成本极低，能拦住后续新增变体的同类问题。

**难点四：尺寸维度全线断开。** 24 组组合只产出 8 份 CSS，五档高度变量无人消费，`size` 属性在组件入口就没被读取。三层同时断开，但表现是「不报错、不生效」，最难发现。

解决方案是把「产物份数」当成尺寸维度的验收指标。8 变体 3 尺寸应该产出 24 份（或按设计合并后的份数），数字对不上就说明链路有断点。这个指标可以写进测试，成为回归基线。

## 面试考点精讲

### 题目1：设计一个变体系统，你会怎么组织词表、映射表和合成这三层

【标准答案】

三层各有一个不可替代的职责，混在一起就会出现硬编码与漂移。

① 词表必须由运行时值推导类型，而不是类型和值各写一份。写法是 `const variants = [...] as const` 加 `type V = typeof variants[number]`。这样只有一个真值来源，新增变体只改数组，类型自动跟上。如果反过来先写联合类型再写数组，两者迟早不一致，而且不一致处不会报错，只会让某个变体在运行时走到兜底分支。

② 映射表要用 `Record<词表类型, 属性组>` 而非可选索引签名。用 Record 时漏一个变体会在编译期报错，用 `Record<string, ...>` 则不会，运行时读到 undefined 才暴露。属性组本身要拆到最小粒度：颜色、边框颜色、边框宽度分开，避免出现 `1px solid #xxx` 这种复合值，因为它无法被单独覆盖也无法被令牌系统消费。

③ 合成层要明确回答「冲突归谁管」。类名方案需要 merge 工具去重，插值方案天然无冲突但难以覆盖。选择依据是使用者的覆盖诉求：如果组件库的使用者经常需要局部改样式，类名方案加 `className` 透传更友好；如果组件库追求封闭与一致性，插值方案更省心。

④ 尺寸与形态要正交。形态管颜色，尺寸管几何，两者在映射表里必须是两个独立维度，最后在合成层叠在一起。把尺寸塞进形态的映射里（比如 `filledSmall`）会让组合数指数爆炸，8 乘 3 变成 24 个键。

⑤ 验收要用笛卡尔积的产物份数，而不是单个变体的截图。8 个变体乘 3 个尺寸，如果产物份数等于 8，说明有一个维度完全没接线；等于 24 说明两个维度都生效。这个数字比任何视觉走查都可靠。

最后补一条工程判断：变体系统的复杂度应该与真实需求匹配。本仓库只有 8 个变体、1 个组件，手写映射表完全够用；等到有 10 个组件共享同一套变体语义时，再考虑抽成通用的变体工厂。过早抽象会让每个组件都被迫接受一套不合适的配置结构。

【场景延伸】

- 一个设计系统有 6 种形态、4 种尺寸、3 种圆角，全组合 72 种。实际只用到 20 种，此时映射表应该只枚举真实组合，其余报错，而不是穷举出 72 个键。
- 组件库要支持主题换肤，颜色必须走 CSS 变量而不是十六进制常量。变体映射表里存的应该是变量名，合成层负责把它变成 `var(--x)`，这样换肤不需要重建样式。
- 团队用 Tailwind，变体系统落在 `cva` 上。此时要注意 Tailwind 的类名必须静态可分析，动态拼接 `bg-${color}-500` 会被摇掉，必须用完整类名映射表。

【追问】

- 问：为什么用 `as const` 而不是枚举？答：`as const` 产出的是字符串字面量联合，与普通字符串完全兼容，序列化、比较、传参都不需要转换；枚举在运行时是对象，跨包传递时容易出现两份定义，值相同但引用不同。
- 问：映射表里要不要放函数？答：尽量不放。放函数会让映射表失去可序列化性，无法被设计工具消费、无法做快照测试、无法在编译期校验。确实需要计算的（比如按主色派生 hover）应该在合成层做，映射表只存输入。
- 问：变体数量膨胀到几十个怎么办？答：先怀疑设计。形态数量超过 10 个通常说明概念没收敛，比如把颜色、填充、边框三类语义混在了一个维度里。拆成三个正交维度后，组合数会下降，映射表也会变短。

【易错】

第一个错是词表用字符串数组但不加 `as const`，类型退化成 string，补全与校验同时失效。第二个错是映射表用可选索引，漏键不报错。第三个错是把尺寸塞进形态映射，组合数爆炸。第四个错是只测单个变体，不测笛卡尔积，尺寸断线发现不了。

### 题目2：类名合成和样式插值，在变体系统里各自的取舍是什么

【标准答案】

两者的根本差别在「冲突由谁消解」，这个差别会一路传导到产物形态、覆盖能力和调试体验。

① 冲突模型。类名方案里，一个元素会挂上多个类名，每个类名各自带声明，同一个属性可能被声明多次，最终由选择器优先级与样式表顺序决定谁生效。这意味着必须有 merge 工具按属性去重，否则 `p-2` 与 `p-4` 同时存在时结果由加载顺序决定，不可预测。插值方案里，一个变体只生成一条规则、一份声明，物理上不存在冲突。

② 覆盖能力。类名方案对使用者最友好：传一个 `className` 就能覆盖，符合 CSS 的层叠直觉。插值方案的类名是哈希，选择器优先级固定，使用者传入的类名往往打不过它，需要 `styled(Component)` 再包一层，或者提高选择器权重。这是插值方案最大的使用成本。

③ 产物形态。类名方案的样式集中在若干条规则里，多个组件复用同一批工具类，总体积小；插值方案每个变体一份完整规则，重复声明多。本仓库实测单变体 790 到 980 字节，其中固定部分（布局、字号、过渡）在每个变体里重复了一遍。

④ 调试体验。类名能看出语义，`btn btn-filled` 一眼知道是什么；哈希类名只能靠 DevTools 里的组件名定位。这一点在排查线上样式问题时差别明显。

⑤ 运行时成本。类名方案在渲染时只做字符串拼接，成本接近零；插值方案每次渲染要调用插值函数、比较哈希、必要时注入样式，首次渲染有额外开销。8 个变体的场景下可以忽略，上百个组件时值得测。

本仓库选插值，代价是使用者覆盖困难，收益是变体之间绝不打架、样式与组件同文件、不需要额外依赖。这个取舍在「组件库追求封闭一致」的定位下是合理的。如果换成面向业务快速拼装的库，类名方案的覆盖友好度会更重要。

一个折中方案是两者并用：内部用插值保证一致性，同时透传 `className` 并把它拼在最后，让使用者的类名至少能覆盖同优先级的属性。这需要把 styled 生成的类名与传入类名放在同一个 class 属性里，实现上只需一行，但覆盖问题依然存在：两者同为单类选择器，胜负仍由样式表顺序决定，styled 运行时注入的样式靠后。

【场景延伸】

- 组件库被一个重度定制的前端团队使用，每个页面都要改按钮圆角和内边距。插值方案下每次都要 `styled(Button)`，几个月后仓库里出现十几个包装组件。此时应该在设计层开一个「可覆盖令牌」的口子，而不是让使用者层层包装。
- 项目从 CSS-in-JS 迁移到 Tailwind，变体系统整体重写。迁移的难点不是映射表，而是原来靠插值天然避免的冲突，现在要引入 merge 工具处理。
- 服务端渲染场景下，插值方案需要收集样式并内联到 HTML，否则首屏无样式。类名方案只需引入一份样式表。这是选型时容易漏掉的一条。

【追问】

- 问：插值方案的哈希类名会不会冲突？答：不会。哈希基于完整 CSS 内容计算，内容相同则哈希相同（正好复用），内容不同则哈希不同。碰撞概率在工程上可以忽略。
- 问：为什么不能直接用内联 style 做变体？答：内联 style 无法表达伪类与媒体查询，hover、focus、响应式全部做不到。变体系统里 hover 是核心状态，所以必须走样式表或 CSS-in-JS 的规则生成。
- 问：类名方案里怎么保证变体不被使用者的类名意外覆盖？答：靠约定加工具。约定是使用者类名放前面、组件类名放后面；工具是用 merge 让使用者类名在冲突时胜出，同时用 `!` 前缀或重要标记保留组件的关键声明。

【易错】

第一个错是以为类名拼接就是合成，忽略了冲突消解，导致 `p-2 p-4` 同时存在。第二个错是插值方案里直接把使用者 className 拼在 styled 组件上却期望它能覆盖，实际优先级不够。第三个错是只比较开发环境的可读性，不看产物体积与 SSR 收集成本。第四个错是把变体写在行内 style 里，hover 全部失效。

### 题目3：怎么发现变体系统里的死配置和无效状态

【标准答案】

死配置的共同特征是「写了、输出了、没人读」。要发现它，得在三个层面各设一个检查点。

① 数据层检查。映射表是纯数据，可以直接遍历。有效的检查有三条：每个变体的 `background` 与 `hover` 是否相同（相同即无效 hover）、每个字段是否在合成层被引用（未被引用的字段是死字段）、每个变体是否至少有一个字段与其他变体不同（全部相同说明这个变体是多余的）。本仓库用第一条能揪出 2 个没有 hover 反馈的变体，用第二条能揪出 `hoverColor` 这个从未使用的字段。

② 产物层检查。渲染后统计产物份数与内容。8 个变体乘 3 个尺寸如果只产出 8 份 CSS，说明尺寸维度没接线。本仓库实测正是 8 份，每个变体下三种尺寸的产物完全相同，这是尺寸维度断线的直接证据。同理，如果某个变体产出的 CSS 与其他变体逐字相同，说明它没有实际效果。

③ 声明层检查。CSS 变量定义了但没人消费，属于最隐蔽的一类。它不会报错、不影响视觉、只在体积上白付。检查方式是：抽出所有 `--xxx` 定义，与所有 `var(--xxx)` 引用做差集。本仓库的 5 个高度变量在差集里，每个变体多付约 110 字节。

三层检查的成本与收益不同：数据层最便宜（纯遍历，毫秒级），产物层要真渲染（本仓库 24 组约几百毫秒），声明层要解析 CSS（可以静态做）。建议三条都进 CI，因为它们拦的是不同类别的问题。

还需要一个判断标准来区分「死配置」与「预留配置」。预留是合理的，但要满足两个条件：有明确的使用方与时间点，且不进入产物。像 `hoverColor` 这种既不实现也不删、还跟着类型定义一起发布的，属于典型的僵尸字段，会让使用者误以为有效。

最后，别把「没有效果」一律当 bug。有些变体在视觉上就该与另一个相同（比如白底与浅灰底在暗色下可能一致），这类需要显式声明豁免，否则检查会误报。豁免要写进配置而不是注释，这样才能被后续维护者看见。

【场景延伸】

- 一个组件库的 `size` 属性上线半年没人反馈问题，因为默认值恰好是设计稿的尺寸。直到有页面真的用了 `size="small"`，才发现它从来没生效。
- 主题系统里定义了 40 个间距变量，实际只用了 12 个。剩下 28 个跟着产物发布，成为换肤时需要维护的负担。
- 变体映射表里有一个变体的颜色与另一个完全相同，是重构时复制粘贴留下的。它不影响视觉，但让 API 文档多出一个无意义选项。

【追问】

- 问：怎么自动检测「CSS 变量定义了但没被引用」？答：解析产物 CSS，正则抽出定义侧的变量名与引用侧的变量名，做集合差。要注意动态拼接的变量名（`var(--x-${n})`）会漏检，这类需要人工白名单。
- 问：产物份数检查会不会误报？答：会。如果两个变体在视觉上本就相同，份数会少一份。处理方式是把期望份数写成配置，而不是写死等于组合数。
- 问：为什么不在开发环境跑这些检查？答：可以在开发环境跑数据层检查（纯遍历，成本极低），产物层检查因为要真渲染，放 CI 更合适。两者都不该进生产构建。

【易错】

第一个错是只看代码不看产物，认为定义了就等于生效了。第二个错是把死配置当成「以后可能用到」而保留，结果它进了发布产物。第三个错是有检查但期望值写死等于组合数，遇到合理的视觉重复就误报，最后整条检查被关掉。第四个错是只在新增变体时手动检查一次，不做回归。

## 参考文档

- styled-components 关于样式插值与类名生成的说明：https://styled-components.com/docs/basics
- styled-components 的 API 参考：https://styled-components.com/docs/api
- MDN 关于 CSS 自定义属性的使用指南：https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties
- MDN 关于 color-mix 的浏览器兼容与语义：https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix
- TypeScript 关于 const 断言与字面量类型的推导：https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types
- MDN 关于 CSS 选择器优先级的计算规则：https://developer.mozilla.org/en-US/docs/Web/CSS/specificity
- Tailwind 官方的变体组合思路（class-variance-authority 的定位参考）：https://cva.style/docs

## 总结

变体系统不是「把颜色写成对象」，而是三层职责的划分：词表保证取值唯一真值，映射表保证字段可索引可校验，合成层回答冲突归谁管。这个仓库的前两层做得不错（`as const` 词表、`Record` 映射），第三层选了插值，换来了「变体之间绝不打架」，也付出了「使用者难覆盖」的代价。

真正的问题在三个断点上：24 组组合只产出 8 份 CSS，尺寸维度从入口到样式全线断开；5 档高度变量输出了没人消费，每个变体白付约 110 字节；`transparent` 与 `gradient` 的 hover 与背景逐字相同，等于没有状态反馈。三个问题都不报错，只能靠「产物份数」「字段引用」「定义引用差集」这三类结构检查揪出来。

可以带走三条判据：词表用 `as const` 推导类型而不是各写一份；映射表用 `Record` 而非可选索引，字段拆到最小粒度；验收用笛卡尔积的产物份数，数字不变就说明维度没接线。
