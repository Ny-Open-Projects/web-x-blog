# 深入前端：飞书文档-Spec 工厂的默认值与类型收敛

## 纲要

Spec 工厂表面在做一件事：把调用方写的配置变成 TipTap 节点或 Mark。真正难的是两件隐藏工作。第一，默认值要在类型层与运行时同时生效，既让调用方少写字段，又保证序列化时只输出与默认值不同的属性。第二，配置对象里的字面量不能被过早拓宽，否则从 `propSchema` 推导出的 props 类型会退化成宽泛的 `string`、`number`、`boolean`。

本文沿着 `PropSpec`、`Props`、`NamesMatch`、`propsToAttributes` 四个支点，把默认值从声明、推导、解析到序列化的链路讲清楚。三类 Spec 的注册与解析在另一篇里已经铺过，这里只引用结论，不重述装配流程。

## 一、PropSpec 是最小契约

所有自定义块与行内节点的属性描述都落到同一个结构：

```typescript
// 节选自 schema/propTypes.ts L8-L18
export type PropSpec<PType extends boolean | number | string> = {
    values?: readonly PType[]
    default: PType
}

export type PropSchema = Record<string, PropSpec<boolean | number | string>>
```

一个属性只有两个字段。`default` 必填，`values` 可选且只读。只读数组很关键，它让字面量元组在推导时保持精确，而不是变成可变的普通数组。

默认属性表用 `satisfies` 声明，而不是直接标注类型：

```typescript
// 节选自 blocks/defaultProps.ts L11-L22
export const defaultProps = {
    backgroundColor: { default: 'default' as const },
    textColor: { default: 'default' as const },
    textAlignment: {
        default: 'left' as const,
        values: ['left', 'center', 'right', 'justify'] as const,
    },
} satisfies PropSchema
```

`as const` 固定字面量，`satisfies` 只做校验不抹掉推导结果。若写成 `const defaultProps: PropSchema = {...}`，`textAlignment.default` 的类型会被拓宽成 `string`，下游再也推不出四选一的联合类型。

`inheritedProps` 只列两个名字：

```typescript
// 节选自 blocks/defaultProps.ts L26-L29
export const inheritedProps = ['backgroundColor', 'textColor']
```

它们被设在父级 `blockContainer` 上，不重复写进自定义块节点属性。这不是性能优化的小花招，而是避免同一属性在两个节点上出现不一致值。

## 二、Props 类型按默认值分支

`Props` 是一段条件类型，先按 `default` 的类型分成 boolean、number、string 三支，再看有没有 `values`：

```typescript
// 节选自 schema/propTypes.ts L23-L37
export type Props<PSchema extends PropSchema> = {
    [PName in keyof PSchema]: PSchema[PName]['default'] extends boolean
        ? PSchema[PName]['values'] extends readonly boolean[]
            ? PSchema[PName]['values'][number]
            : boolean
        : PSchema[PName]['default'] extends number
          ? PSchema[PName]['values'] extends readonly number[]
              ? PSchema[PName]['values'][number]
              : number
          : PSchema[PName]['default'] extends string
            ? PSchema[PName]['values'] extends readonly string[]
                ? PSchema[PName]['values'][number]
                : string
            : never
}
```

读这段要抓住三点。第一，分支依据是默认值而不是 `values`，所以默认值必须写成字面量。第二，有 `values` 时取元组元素类型，得到精确联合；没有 `values` 时退回对应原始类型。第三，三支都不匹配的极端输入落到 `never`，这能把明显错误的配置直接变成不可赋值。

容器里用 TypeScript 5.9.3 跑了四格断言，报错原文如下：

| 输入 | 期望类型 | 编译器结果 |
|---|---|---|
| `level: 4` | `1 \| 2 \| 3` | TS2322：Type 4 is not assignable to type 2 \| 1 \| 3 |
| `alignment: 'center'` | `'left' \| 'right'` | TS2322：Type center is not assignable to type left \| right |
| 少写 `alignment` | 必填字段 | TS2741：Property alignment is missing |
| 正确的 `level: 2`、`alignment: 'right'` | 通过 | 无错误 |

这里有个容易踩的坑：`PartialBlock` 对 props 做了一层 `Partial`，所以传部分属性是合法的；`Block` 不给这层宽松，完整的 `Props` 每一个键都必填。换句话说，默认值只在工厂与转换阶段填入，类型系统不会替你给普通对象字面量补字段。

```typescript
// 节选自 schema/blocks/types.ts L198-L207
type PartialBlockFromConfigNoChildren<B extends BlockConfig, I extends InlineContentSchema, S extends StyleSchema> = {
    id?: string
    type?: B['type']
    props?: Partial<Props<B['propSchema']>>
    content?: B['content'] extends 'inline'
        ? PartialInlineContent<I, S>
        : B['content'] extends 'table'
          ? PartialTableContent<I, S>
          : undefined
}
```

## 三、键名与 type 必须收敛到同一个字面量

Schema 是对象表，键名决定调用方用哪个名字取块。但 Spec 内部还带一个 `type` 字段，两者若不相等，就会出现「按 `paragraph` 查表，节点名叫 `note`」的错位。`NamesMatch` 用条件类型把这个错误前移到编译期：

```typescript
// 节选自 schema/blocks/types.ts L101-L111
type NamesMatch<Blocks extends Record<string, BlockConfig>> = Blocks extends {
    [Type in keyof Blocks]: Type extends string ? (Blocks[Type] extends { type: Type } ? Blocks[Type] : never) : never
}
    ? Blocks
    : never

export type BlockSchema = NamesMatch<Record<string, BlockConfig>>
```

它的判定方式是逐个键检查 `config.type` 是否扩展键字面量。只要有一个键不匹配，整个映射类型就退化成 `never`。容器类型取证里，键为 `callout` 而 `type` 写成 `note` 的样例得到 TS2322：目标类型是 `never`。这个报错信息不算友好，但它能在编译期挡住错位。

工厂侧还有两处刻意保留字面量的手法。

```typescript
// 节选自 schema/blocks/internal.ts L178-L188
type StronglyTypedTipTapNode<Name extends string, Content extends 'inline*' | 'tableRow+' | ''> = Node & {
    name: Name
    config: { content: Content }
}

export function createStronglyTypedTiptapNode<Name extends string, Content extends 'inline*' | 'tableRow+' | ''>(
    config: NodeConfig & { name: Name; content: Content }
) {
    return Node.create(config) as StronglyTypedTipTapNode<Name, Content>
}
```

`Node.create` 的返回类型会丢掉 `name` 与 `content` 的字面量，所以这里用一次受约束的断言把信息补回来。断言是安全的，因为入参已经把两个字段约束成字面量联合。注释也写明这是强制重类型化，校验发生在配置层。

另一处是 `createInternalBlockSpec` 用 `satisfies` 而不是返回类型标注：

```typescript
// 节选自 schema/blocks/internal.ts L190-L200
export function createInternalBlockSpec<T extends BlockConfig>(
    config: T,
    implementation: TiptapBlockImplementation<T, any, InlineContentSchema, StyleSchema>
) {
    return {
        config,
        implementation,
    } satisfies BlockSpec<T, any, InlineContentSchema, StyleSchema>
}
```

`satisfies` 让返回对象保留 `T` 的精确形状。React 工厂更进一步，在泛型参数前加了 `const`：

```typescript
// 节选自 react/schema/ReactBlockSpec.tsx L87-L90
export function createReactBlockSpec<const T extends CustomBlockConfig, const I extends InlineContentSchema, const S extends StyleSchema>(
    blockConfig: T,
    blockImplementation: ReactCustomBlockImplementation<T, I, S>
)
```

`const` 泛型让调用处传入的对象字面量自动按最窄类型推导，调用方不必到处写 `as const`。为什么 core 版本没有加 `const`？从源码看是历史差异，React 版本在类型收敛上走得更激进。实际使用时，core 侧的数组字面量仍要自己加 `as const`。

```mermaid
flowchart TD
    A["调用方配置对象"] --> B{"用 satisfies 还是类型标注"}
    B -->|"satisfies 或 as const"| C["default 与 values 保持字面量"]
    B -->|"类型标注"| D["拓宽为 string / number / boolean"]
    C --> E["Props 条件类型推导精确联合"]
    D --> F["props 退化为宽泛原始类型"]
    E --> G["PartialBlock 可省略字段"]
    E --> H["Block 字段完整必填"]
    C --> I["NamesMatch 检查键与 type 一致"]
    I --> J["一致：保留配置表"]
    I --> K["不一致：退化为 never 并报错"]
```

## 四、默认值在运行时怎么落地

类型之外，默认值有四个落点。第一是 TipTap 节点属性。`propsToAttributes` 把 `spec.default` 直接写进 `default` 字段，因此 ProseMirror 建节点时会自动补齐：

```typescript
// 节选自 schema/blocks/internal.ts L29-L38
export function propsToAttributes(propSchema: PropSchema): Attributes {
    const tiptapAttributes: Record<string, Attribute> = {}
    Object.entries(propSchema)
        .filter(([name]) => !inheritedProps.includes(name))
        .forEach(([name, spec]) => {
            tiptapAttributes[name] = {
                default: spec.default,
                keepOnSplit: true,
```

第二是 HTML 解析。空属性返回 `null`；boolean 只接受字符串 `true` 与 `false`；number 走 `parseFloat`，要求不是 `NaN` 且是有限数；其余类型原样返回字符串。第三是 HTML 渲染。属性值等于默认值时输出空对象，不写 `data-*`。

容器里用一个保持同构的复刻跑了八格解析，`abs` 口径为容器内 Node 20.20.2：

| 属性 | 输入字符串 | 解析结果 |
|---|---|---|
| `checked` | `true` | `true` |
| `checked` | `false` | `false` |
| `checked` | `yes` | `null` |
| `fontSize` | `24` | `24` |
| `fontSize` | `24px` | `24` |
| `fontSize` | `Infinity` | `null` |
| `textAlignment` | `center` | `center` |
| `label` | 空串 | 空串 |

`24px` 能被 `parseFloat` 接受，得到数字 24。这不是严格校验，而是浏览器属性解析的一贯风格：能读出数字就用，读不出就回退到 `null`。空串对字符串属性是合法值，不会被当成缺失。默认值全命中时，`renderHTML` 的输出是空对象；四个属性都改过时，输出四个 kebab 形式的 `data-*` 属性。

第四是 DOM 包装。`wrapInBlockStructure` 在 `blockContent` 上写非默认 props，跳过 `inheritedProps`，并在有 `contentDOM` 时加 `bn-inline-content` 类与 `data-editable` 标记。行内与样式分别由 `addInlineContentAttributes`、`addStyleAttributes` 做同类补齐。注意 `addStyleAttributes` 对 string 样式总是写 `data-value`，即使值为空串；boolean 样式不写值，只写 `data-style-type`。

这四层不是重复劳动。节点属性负责内存态，HTML 属性负责剪贴板往返，包装函数负责给解析规则一个稳定的命中面，类型系统负责调用方少犯错。

## 五、类型收敛的边界与代价

默认值简洁不代表没有代价。`values` 是可选的，一旦漏写，类型就退回原始类型；调用方传任意字符串都能编译通过，运行时解析也会接受。想要严格枚举，必须同时给出 `values` 与字面量默认值。

第二个代价是 `Props` 的条件类型依赖 `default extends boolean` 这类判断。若有人写 `default: true as boolean`，分支仍会走 boolean，但 `values` 若为 `readonly boolean[]`，推导结果就是 `boolean`，枚举信息丢失。字面量越窄，推导越准。

第三个代价是 `BlockFromConfig` 的 `content` 分支把内容形状写死：`inline` 对应行内数组，`table` 对应表格内容，`none` 对应 `undefined`。这让 `updateBlock` 的调用在编译期就能拦住「给图片块传 children」这类错误，但也意味着运行时动态改块类型时必须自己收窄类型。

```typescript
// 节选自 schema/blocks/types.ts L136-L147
export type BlockFromConfigNoChildren<B extends BlockConfig, I extends InlineContentSchema, S extends StyleSchema> = {
    id: string
    type: B['type']
    props: Props<B['propSchema']>
    content: B['content'] extends 'inline'
        ? InlineContent<I, S>[]
        : B['content'] extends 'table'
          ? TableContent<I, S>
          : B['content'] extends 'none'
            ? undefined
            : never
}
```

第四个代价来自 `NamesMatch` 的报错形态。退化成 `never` 能挡住错误，却不会告诉开发者具体哪个键写错。排查时要逐个核对 `blockSpecs` 的键与对应 `config.type`。

## API 速览

| 符号 | 所属 | 作用 | 关键点 |
|---|---|---|---|
| `PropSpec` | `schema/propTypes.ts` | 单个属性契约 | `default` 必填，`values` 只读可选 |
| `PropSchema` | `schema/propTypes.ts` | 属性表 | 键是属性名 |
| `Props` | `schema/propTypes.ts` | 从契约推导值类型 | 按默认值分支，再看 values |
| `NamesMatch` | `schema/blocks/types.ts` | 检查键与 type 一致 | 不一致退化为 never |
| `BlockFromConfigNoChildren` | `schema/blocks/types.ts` | 推导完整块形状 | content 与内容类型绑定 |
| `PartialBlockFromConfig` | `schema/blocks/types.ts` | 推导可省略输入的块形状 | props 走 Partial |
| `propsToAttributes` | `schema/blocks/internal.ts` | 生成 TipTap 属性描述 | 跳过继承属性，默认不外显 |
| `createStronglyTypedTiptapNode` | `schema/blocks/internal.ts` | 保留 name 与 content 字面量 | 受约束断言 |
| `createInternalBlockSpec` | `schema/blocks/internal.ts` | 产出 Spec 外壳 | 用 satisfies 保留形状 |
| `createReactBlockSpec` | `react/schema/ReactBlockSpec.tsx` | React 版块工厂 | 使用 const 泛型 |

## Demo 简单示例

下面是一个不依赖编辑器的类型实验。把代码存成 `props-demo.ts`，用 `tsc --strict --noEmit` 跑，四次赋值里只有第一次通过。注释里的错误行号来自容器实跑，实际行号会随文件位置变化。

```typescript
type PropSpec<PType extends boolean | number | string> = {
    values?: readonly PType[]
    default: PType
}
type PropSchema = Record<string, PropSpec<boolean | number | string>>
type Props<PSchema extends PropSchema> = {
    [K in keyof PSchema]: PSchema[K]['default'] extends boolean
        ? PSchema[K]['values'] extends readonly boolean[] ? PSchema[K]['values'][number] : boolean
        : PSchema[K]['default'] extends number
          ? PSchema[K]['values'] extends readonly number[] ? PSchema[K]['values'][number] : number
          : PSchema[K]['default'] extends string
            ? PSchema[K]['values'] extends readonly string[] ? PSchema[K]['values'][number] : string
            : never
}

const schema = {
    level: { default: 1, values: [1, 2, 3] as const },
    checked: { default: false },
    alignment: { default: 'left' as const, values: ['left', 'right'] as const },
} satisfies PropSchema

type P = Props<typeof schema>

const ok: P = { level: 2, checked: true, alignment: 'right' }
const badLevel: P = { level: 4, checked: true, alignment: 'right' }       // TS2322
const badAlign: P = { level: 1, checked: true, alignment: 'center' }      // TS2322
const missing: P = { level: 1, checked: true }                           // TS2741

console.log(ok, badLevel, badAlign, missing)
```

接着把 `schema` 的声明改成 `const schema: PropSchema = {...}`，再跑一次。所有错误都会消失，因为 `level` 与 `alignment` 被拓宽成了 `number` 与 `string`。这就是 `satisfies` 在这条链路里的全部价值。

## 项目难点与解决方案

**难点一：默认值既要少写，又不能让类型变宽。** 解决方式是 `as const` 加 `satisfies`：既校验配置合法，又保留字面量。

**难点二：属性枚举与自由值要共存。** 解决方式是 `values` 可选。有枚举时推导联合类型，没有时退回原始类型，条件类型一分支覆盖两种需求。

**难点三：对象表键名与内部 type 容易漂移。** 解决方式是 `NamesMatch`。不匹配时整张表退化为 `never`，编译期直接失败。

**难点四：Runtime 解析要容忍脏 HTML。** 解决方式是 `parseHTML` 对 boolean 与 number 做窄范围解析，非法输入返回 `null`，让 ProseMirror 使用属性默认值。

**难点五：序列化不能把默认值写进 DOM。** 解决方式是 `renderHTML` 比较默认值，只有不同才输出 `data-*`。DOM 更干净，HTML 往返也更稳定。

**难点六：React 工厂需要更激进的字面量保留。** 解决方式是 `const` 泛型，调用方无需逐字段写 `as const`。

## 面试考点精讲

### 题目1：为什么 propSchema 要用 as const 加 satisfies，而不是直接标注 PropSchema？

【标准答案】
① 直接标注会拓宽字面量。`default: 'left'` 在 `PropSchema` 标注下变成 `string`，下游 `Props` 再也无法推出四选一联合。
② `satisfies` 只校验不改变推导。它检查对象是否满足 `PropSchema`，但保留每个字段最窄的类型，因此 `values[number]` 仍是精确联合。
③ `as const` 固定数组元素。`values: ['left','right']` 不加只读断言会变成 `string[]`，取元素类型只能得到 `string`。
④ 条件类型依赖窄类型。`Props` 先看 `default extends boolean` 这类判断，再看 `values extends readonly PType[]`。类型一宽，分支就退化。
⑤ 对外 API 因此变安全。`updateBlock` 传不在枚举里的值时，TypeScript 在调用处就报错，而不是等到运行时解析 HTML 才发现。

【场景延伸】
- 要做一个自由文本标签属性，可以不写 `values`，此时推导为 `string`，调用方可以传任意值。
- 要把语言字段限制成几种固定值，必须同时写 `default: 'javascript' as const` 与 `values: [...] as const`，缺一个都会变宽。

【追问】
- 只写 `values` 不写 `as const` 会怎样？答：数组变成 `string[]`，`values[number]` 推导出 `string`，枚举约束丢失。
- `satisfies` 会隐藏多余字段吗？答：不会，多余键会被校验出来，这是它比类型断言安全的地方。
- React 工厂为什么可以少写 `as const`？答：它用了 `const` 泛型，调用处对象字面量自动按最窄类型推导。

【易错】
把 `as const` 与类型断言混为一谈。前者是只读与字面量推导控制，后者只是告诉编译器相信我。另一个错误是以为运行时会校验 `values`，实际上 `values` 只参与类型推导，解析函数仍按属性默认值类型处理。

### 题目2：默认值在一条数据链路上到底出现几次？

【标准答案】
① 配置层。`PropSpec.default` 是必填字段，声明这个属性在不传值时应该是什么。
② 节点层。`propsToAttributes` 把默认值写进 TipTap 的 `addAttributes`，ProseMirror 建节点时自动补齐，因此内存中的节点属性总是完整对象。
③ 解析层。`parseHTML` 遇到空属性返回 `null`，遇到非法 boolean 或 number 也返回 `null`，最终仍由节点属性默认值兜底。
④ 序列化层。`renderHTML` 比较当前值与默认值，相等时输出空对象，不等时写 kebab 形式的 `data-*`。
⑤ DOM 包装层。`wrapInBlockStructure` 对 `blockContent` 重复这套规则，同时跳过 `inheritedProps`，避免背景色与文字色出现在两个节点上。
⑥ 对外对象层。`nodeToBlock` 把完整节点属性转成 `Props` 对象，调用方拿到的是补过默认值的完整块，而不是输入时的部分块。

【场景延伸】
- 用户复制一个属性全为默认值的块，生成的 HTML 里只有 `data-content-type`，没有属性噪声，可读性更好。
- 要把某个布尔属性从默认真改成默认假，只改配置即可，节点创建与序列化会自动跟随，不需要逐个调用点修改。

【追问】
- `parseHTML` 返回 `null` 会删掉属性吗？答：不会，ProseMirror 会用属性描述的默认值填回去，这正是默认值链路的兜底点。
- 为什么空字符串没有被当成缺失？答：对于字符串属性，空串是合法值；只有 `getAttribute` 返回 `null` 才表示属性不存在。
- `inheritedProps` 为什么只有两个键？答：背景色与文字色设在父级 `blockContainer`，其余属性仍归具体块内容节点持有。

【易错】
以为默认值只写在配置里。实际上它贯穿节点创建、HTML 解析、HTML 渲染与对外对象转换四个环节。另一个错误是把 `data-*` 缺失当成属性值为空，实际上缺失通常意味着取默认值。

### 题目3：NamesMatch 为什么让错误配置变成 never，而不是给出更友好的报错？

【标准答案】
① 目标明确。它要检查的是对象键名与配置内部 `type` 是否一致，这是一个结构约束，不是值域约束。
② 实现方式简洁。映射类型逐键判断 `Blocks[Type] extends { type: Type }`，不匹配就给该键 `never`，任一键出错则整体退化。
③ 编译期足够。错位只危害类型推导与静态检查，运行时装配已经按 `config.type` 取名，额外校验收益有限。
④ 报错虽生硬但定位快。看到目标类型 `never`，只要核对每个 `blockSpecs` 键与对应 `type` 字面量即可。
⑤ 与工厂配合。`createStronglyTypedTiptapNode` 与 `createInternalBlockSpec` 已经尽量保留字面量，`NamesMatch` 是最后一道收口。

【场景延伸】
- 从后端动态拿到一组块类型名时，类型系统无法静态校验，只能在运行时自行检查键与 type 是否一致。
- 重构时把块类型从 `callout` 改名为 `note`，若忘记改注册键，编译会直接停在 schema 声明处。

【追问】
- 键与 type 不一致在运行时一定会出问题吗？答：未必立刻出错，但命令按 schema 键查找，节点按 type 创建，长期看会产生难查的错位。
- 为什么不用运行时抛错代替？答：类型错误在编译期发现成本最低，运行时再抛错会影响正常构建流程。
- `BlockSchema` 和 `BlockSpecs` 的约束一样吗？答：不一样。`BlockSpecs` 只要求值是 Spec，`BlockSchema` 额外要求键与 type 一致。

【易错】
把 `NamesMatch` 当成运行时校验器。它只存在于类型层，编译后不会留下任何代码。另一个错误是以为键名可以随意起别名，实际对外 API 就是通过这个键取块配置，别名会让类型推导失效。

## 参考文档

- https://www.typescriptlang.org/docs/handbook/2/conditional-types.html
- https://www.typescriptlang.org/docs/handbook/2/mapped-types.html
- https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#satisfies
- https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#const-type-parameters
- https://prosemirror.net/docs/ref/#model.NodeType
- https://www.tiptap.dev/api/nodes/node
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat

## 总结

Spec 工厂的类型收敛可以压缩成三条规则：用 `as const` 与 `satisfies` 保住字面量，用 `Props` 条件类型把字面量变成精确值域，用 `NamesMatch` 把注册表键与内部 type 绑死。运行时的默认值则沿着配置、节点属性、HTML 解析、HTML 渲染、DOM 包装与对外块对象六处依次落地。

写出能跑的自定义块并不难，难的是让调用方在编译期就写对，让复制粘贴在换个主题后仍然无损，让默认值既不丢失也不污染 DOM。理解这条链路后，再看 `propSchema` 就不会把它当成一串普通配置，而会把它当成同时约束类型系统与序列化协议的小型契约。
