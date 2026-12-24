# 深入前端：飞书文档-三类 Spec 的注册与解析

## 纲要

文档编辑器最难的地方不是把文字画出来，而是让一套可插拔的结构在运行时长成同一棵 ProseMirror 文档。这个仓库把可插拔单元叫 Spec，并按承载形态分成三类：块 Spec 产出一个块内容节点，行内 Spec 产出行内原子节点，样式 Spec 产出一个 Mark。三者由各自的工厂函数创建，交给统一的 Schema 收敛成配置表，再在编辑器构造时被装配成扩展列表。

本文只讲这条注册与解析链路。属性默认值与类型推导留给另一篇，块命令的撤销边界与嵌套列表归一化也各有专篇。这里关注的是：三类 Spec 分别产出什么、注册表如何保证键与类型一致、HTML 解析规则如何落回 Spec、自定义解析函数怎样拒绝一条规则，以及装配阶段为什么要把编辑器实例注入每个节点。

## 一、三类 Spec 的产出物不同

先看工厂函数的返回物。块 Spec 的最外层结构是 `{ config, implementation }`，其中 `config` 描述数据结构，`implementation` 持有 TipTap Node 与两个 HTML 序列化函数。

```typescript
// 节选自 schema/blocks/createSpec.ts L128-L145
export function createBlockSpec<T extends CustomBlockConfig, I extends InlineContentSchema, S extends StyleSchema>(
    blockConfig: T,
    blockImplementation: CustomBlockImplementation<T, I, S>
) {
    const node = createStronglyTypedTiptapNode({
        name: blockConfig.type as T['type'],
        content: (blockConfig.content === 'inline' ? 'inline*' : '') as T['content'] extends 'inline' ? 'inline*' : '',
        group: 'blockContent',
        selectable: blockConfig.isSelectable ?? true,
        addAttributes() {
            return propsToAttributes(blockConfig.propSchema)
        },
        parseHTML() {
            return getParseRules(blockConfig, blockImplementation.parse)
        },
```

块节点的 `group` 固定为 `blockContent`，`content` 只有 `inline*` 与空串两种。表里那种 `table` 形态不走这个公开工厂，而是走内部的 `createBlockSpecFromStronglyTypedTiptapNode`，它把 `tableRow+` 折成对外语义的 `table`。文件块多一个 `isFileBlock` 标记，序列化时会在 `blockContent` 上补 `data-file-block`。

行内 Spec 的公共形状同样是 `{ config, implementation }`，但节点一定是 `inline: true`、`group: 'inline'`：

```typescript
// 节选自 schema/inlineContent/createSpec.ts L64-L80
export function createInlineContentSpec<T extends CustomInlineContentConfig, S extends StyleSchema>(
    inlineContentConfig: T,
    inlineContentImplementation: CustomInlineContentImplementation<T, S>
): InlineContentSpec<T> {
    const node = Node.create({
        name: inlineContentConfig.type,
        inline: true,
        group: 'inline',
        selectable: inlineContentConfig.content === 'styled',
        atom: inlineContentConfig.content === 'none',
        content: (inlineContentConfig.content === 'styled' ? 'inline*' : '') as T['content'] extends 'styled' ? 'inline*' : '',
```

`content` 决定两个开关。`styled` 表示它自己还能包一段行内内容，因此可选、可展开；`none` 表示它是原子节点，光标不能钻进去。这个区别直接影响后续键盘处理：`addInlineContentKeyboardShortcuts` 只对原子形态拦 Backspace，并在光标位于节点起点且选区为空时返回真值，把删除交给浏览器默认语义。

样式 Spec 产出的是 Mark，不是 Node。它只有 `boolean` 与 `string` 两种属性形态：

```typescript
// 节选自 schema/styles/createSpec.ts L44-L72
export function createStyleSpec<T extends StyleConfig>(styleConfig: T, styleImplementation: CustomStyleImplementation<T>): StyleSpec<T> {
    const mark = Mark.create({
        name: styleConfig.type,
        addAttributes() {
            return stylePropsToAttributes(styleConfig.propSchema)
        },
        parseHTML() {
            return getStyleParseRules(styleConfig)
        },
        renderHTML({ mark }) {
            if (styleConfig.propSchema === 'boolean') {
                renderResult = styleImplementation.render()
            } else if (styleConfig.propSchema === 'string') {
                renderResult = styleImplementation.render(mark.attrs.stringValue)
            } else {
                throw new UnreachableCaseError(styleConfig.propSchema)
            }
            return addStyleAttributes(renderResult, styleConfig.type, mark.attrs.stringValue, styleConfig.propSchema)
        },
    })
```

`boolean` 分支调用 `render()` 时不传值，`string` 分支才把 `mark.attrs.stringValue` 传进渲染函数。这个分叉不是语法糖，类型层面也写进了 `CustomStyleImplementation` 的条件类型，写错形态时 TypeScript 会在调用处报错。

三类产出物的差异可以压成一张表。

| 维度 | 块 Spec | 行内 Spec | 样式 Spec |
|---|---|---|---|
| 底层对象 | Node | Node | Mark |
| 对外键 | `blockSpecs` | `inlineContentSpecs` | `styleSpecs` |
| 结构字段 | `type`、`propSchema`、`content` | `type`、`propSchema`、`content` | `type`、`propSchema` |
| 内容取值 | `inline` / `none` / `table` | `styled` / `none` | boolean / string |
| 解析规则入口 | `getParseRules` | `getInlineContentParseRules` | `getStyleParseRules` |
| 归一化函数 | `getBlockSchemaFromSpecs` | `getInlineContentSchemaFromSpecs` | `getStyleSchemaFromSpecs` |
| 典型属性 | `data-content-type` | `data-inline-content-type` | `data-style-type` |

## 二、Schema 是三张配置表，不是一棵树

`AcmeDocSchema.create` 接收三个可选的 Spec 表。构造函数里先做一次 `removeUndefined`，把值为 `undefined` 的键剔掉，然后决定是否回落到默认表：

```typescript
// 节选自 editor/AcmeDocSchema.ts L24-L29、L75-L82
function removeUndefined<T extends Record<string, any> | undefined>(obj: T): T {
    if (!obj) return obj
    return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as T
}

constructor(opts?: { blockSpecs?: BlockSpecs; inlineContentSpecs?: InlineContentSpecs; styleSpecs?: StyleSpecs }) {
    this.blockSpecs = removeUndefined(opts?.blockSpecs) || defaultBlockSpecs
    this.inlineContentSpecs = removeUndefined(opts?.inlineContentSpecs) || defaultInlineContentSpecs
    this.styleSpecs = removeUndefined(opts?.styleSpecs) || defaultStyleSpecs

    this.blockSchema = getBlockSchemaFromSpecs(this.blockSpecs) as any
    this.inlineContentSchema = getInlineContentSchemaFromSpecs(this.inlineContentSpecs) as any
    this.styleSchema = getStyleSchemaFromSpecs(this.styleSpecs) as any
}
```

这里有个容易被忽略的语义：传一个空对象不会回落到默认表，因为空对象是真值；传一个键值为 `undefined` 的对象会先把那个键剔掉，若剔完为空仍然是真值。也就是说，`{}` 是显式清空，`undefined` 才是使用默认。扩展列表阶段对三类 Spec 的处理并不对称，稍后会看到。

三个归一化函数都只做一件事：遍历对象entries，把 Spec 的 `config` 取出来，键名保持不变。

```typescript
// 节选自 schema/blocks/internal.ts L231-L233
export function getBlockSchemaFromSpecs<T extends BlockSpecs>(specs: T) {
    return Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, value.config])) as BlockSchemaFromSpecs<T>
}
```

行内与样式版本结构完全相同。所以 Schema 里的三张表只是配置视图，真正的节点与 Mark 还留在 `implementation` 里。编辑器构造时把两套视图分别挂在实例上：

```typescript
// 节选自 editor/AcmeDocEditor.ts L296-L300
this.schema = newOptions.schema
this.blockImplementations = newOptions.schema.blockSpecs
this.inlineContentImplementations = newOptions.schema.inlineContentSpecs
this.styleImplementations = newOptions.schema.styleSpecs
```

这个拆分解释了为什么对外 API 能只谈块对象，而底层命令仍然能找到 TipTap 节点。块命令拿 `schema.blockSchema` 做类型判据，节点视图拿 `implementation.node` 做渲染，两边通过同一个 `type` 键对齐。

容器里用最小 Spec 验证了收敛结果。三个自定义键 `callout`、`mention`、`highlight` 分别进入三张表，产出 `nodes` 为 `doc、text、blockContainer、callout、mention`，`marks` 为 `highlight`，且 `callout` 的 `content` 保留为 `inline*`、`group` 保留为 `blockContent`、`tone` 默认值仍是 `info`。环境为容器内 Node 20.20.2 加 Tiptap 2.27.3，代码为精简复刻，用来验证装配链路，不冒充仓库运行产物。

## 三、装配阶段把编辑器实例注回每个扩展

`AcmeDocEditor` 先创建五个 UI 插件，再调用 `getAcmeDocExtensions` 把三类 Spec 变成扩展数组。关键片段在块与行内的映射上：

```typescript
// 节选自 editor/AcmeDocExtensions.ts L130-L153
...Object.values(opts.inlineContentSpecs)
    .filter(a => a.config !== 'link' && a.config !== 'text')
    .map(inlineContentSpec => {
        return inlineContentSpec.implementation!.node.configure({
            editor: opts.editor as any,
        })
    }),
...Object.values(opts.blockSpecs).flatMap(blockSpec => {
    return [
        ...(blockSpec.implementation.requiredExtensions || []).map(ext =>
            ext.configure({ editor: opts.editor, domAttributes: opts.domAttributes })
        ),
        blockSpec.implementation.node.configure({
            editor: opts.editor,
            domAttributes: opts.domAttributes,
        }),
    ]
}),
```

行内表里 `text` 与 `link` 的 `config` 是字符串，不是配置对象，因此必须先排除，否则读取 `implementation.node` 会失败。块表里 `requiredExtensions` 先注册，主节点后注册，表格就是靠这个顺序把行、单元格、列宽等依赖一起带进来的。

样式表走另一条线，直接取 Mark：

```typescript
// 节选自 editor/AcmeDocExtensions.ts L93-L99
...Object.values(opts.styleSpecs).map(styleSpec => {
    return styleSpec.implementation.mark
}),
```

Mark 不需要编辑器上下文，所以没有 `configure` 注入。这个差异在自定义样式里很关键：渲染函数只能拿到 `value` 或空参数，想读编辑器状态就得另找入口。

装配末尾还有两个开关。协作开启时压入 `Collaboration` 与可选的 `CollaborationCursor`，否则压入 `History`；最后按 `disableExtensions` 的名字数组过滤。这里也能看出撤销边界的来源：协作模式下没有本地 History 扩展，撤销语义交给 Yjs，这一点在讨论块命令原子性时会再碰。

```mermaid
flowchart LR
    A["createBlockSpec / createInlineContentSpec / createStyleSpec"] --> B["三类 Spec：config 加 implementation"]
    B --> C["AcmeDocSchema.create"]
    C --> D["get*SchemaFromSpecs：键到 config"]
    C --> E["implementation 保留 Node 与 Mark"]
    D --> F["对外块对象与命令判据"]
    E --> G["getAcmeDocExtensions"]
    G --> H["configure 注入 editor 与 domAttributes"]
    H --> I["TipTap ExtensionManager"]
    I --> J["ProseMirror Schema 与插件"]
```

## 四、解析规则是三段不同的选择器

内部复制粘贴依赖 HTML 属性往返。三类 Spec 各自提供一组解析规则，形状不同但思路一致：先用一个属性选择器认领节点，再用 `contentElement` 告诉 ProseMirror 哪一部分算可编辑内容。

块的规则在 `getParseRules` 里拼出来：

```typescript
// 节选自 schema/blocks/createSpec.ts L81-L105
export function getParseRules(config: BlockConfig, customParseFunction: CustomBlockImplementation<any, any, any>['parse']) {
    const rules: TagParseRule[] = [
        {
            tag: '[data-content-type=' + config.type + ']',
            contentElement: '[data-editable]',
        },
    ]

    if (customParseFunction) {
        rules.push({
            tag: '*',
            getAttrs(node: string | HTMLElement) {
                if (typeof node === 'string') return false
                const props = customParseFunction?.(node)
                if (props === undefined) return false
                return props
            },
        })
    }
    return rules
}
```

第一条规则用 `data-content-type` 锁定块类型，内容元素固定为 `data-editable`。第二条是通配兜底：任何元素都尝试调用户的 `parse`，返回 `props` 就接受，返回 `undefined` 就返回 `false` 拒绝这条规则。ProseMirror 会继续尝试后续规则，因此通配规则不会把别的块吞掉。

行内规则多了一层回退。`contentElement` 先判断命中的元素自身是否带 `data-editable`，没有就往下查第一个带标记的后代，再没有就退回元素本身：

```typescript
// 节选自 schema/inlineContent/createSpec.ts L47-L61
export function getInlineContentParseRules(config: CustomInlineContentConfig): TagParseRule[] {
    return [
        {
            tag: `[data-inline-content-type="${config.type}"]`,
            contentElement: element => {
                const htmlElement = element as HTMLElement
                if (htmlElement.matches('[data-editable]')) return htmlElement
                return htmlElement.querySelector('[data-editable]') || htmlElement
            },
        },
    ]
}
```

样式规则几乎同构，只是选择器换成 `data-style-type`。容器取证得到的三条选择器分别是 `[data-content-type=callout]`、`[data-inline-content-type="mention"]`、`[data-style-type="highlight"]`，与源码模板逐字对应。

三类规则放一起看更容易记：

| 规则来源 | 命中属性 | 内容元素判定 | 拒绝方式 |
|---|---|---|---|
| 块通用规则 | `data-content-type` | 固定 `data-editable` | 不匹配即跳过 |
| 块自定义规则 | 任意元素 | 不参与 | `parse` 返回 `undefined` 时给 `false` |
| 行内规则 | `data-inline-content-type` | 自身或后代或自身回退 | 不匹配即跳过 |
| 样式规则 | `data-style-type` | 自身或后代或自身回退 | 不匹配即跳过 |

这里有个实用判据：自定义 `parse` 的返回值是属性对象，不是块对象。它只负责从 DOM 里抠出 props，内容仍由通用规则按 `data-editable` 接管。把内容也塞进 `parse` 返回值，源码里那段被注释掉的 `getContent` 提示这条路曾经想过但最终没走。

## 五、不可选块的事件让渡

块配置里 `isSelectable: false` 会触发一个很短但很关键的补丁：

```typescript
// 节选自 schema/blocks/createSpec.ts L63-L76
export function applyNonSelectableBlockFix(nodeView: NodeView, editor: Editor) {
    nodeView.stopEvent = event => {
        if (event.type === 'mousedown') {
            setTimeout(() => {
                editor.view.dom.blur()
            }, 10)
        }
        return true
    }
}
```

`stopEvent` 返回真值表示这个事件由节点视图自己处理，ProseMirror 不再接管。对不可选块来说，用户点的是里面自带的控件，比如复选框或按钮；如果编辑器抢走焦点，浮层工具栏会因为选区变化而冒出来。延迟 10 毫秒再 `blur` 是为了让原生控件的点击先完成，否则失焦会打断控件自己的状态更新。

React 版本没有重写这段逻辑。`createReactBlockSpec` 在拿到 `ReactNodeViewRenderer` 的结果后，同样调用 `applyNonSelectableBlockFix`，说明这条契约属于块语义，不属于渲染框架。

## 六、序列化走两条出口

同一个块有两条 HTML 出口。`toInternalHTML` 服务于编辑器内部复制，必须完整保留 props；`toExternalHTML` 服务于粘贴到编辑器之外，可以换成更干净的标记。

```typescript
// 节选自 schema/blocks/createSpec.ts L198-L224
return createInternalBlockSpec(blockConfig, {
    node,
    toInternalHTML: (block, editor) => {
        const blockContentDOMAttributes = node.options.domAttributes?.blockContent || {}
        const output = blockImplementation.render(block as any, editor as any)
        return wrapInBlockStructure(output, block.type, block.props, blockConfig.propSchema, blockConfig.isFileBlock, blockContentDOMAttributes)
    },
    toExternalHTML: (block, editor) => {
        const blockContentDOMAttributes = node.options.domAttributes?.blockContent || {}
        let output = blockImplementation.toExternalHTML?.(block as any, editor as any)
        if (output === undefined) {
            output = blockImplementation.render(block as any, editor as any)
        }
        return wrapInBlockStructure(output, block.type, block.props, blockConfig.propSchema, blockContentDOMAttributes)
    },
})
```

外部出口缺 `toExternalHTML` 时回落到普通 `render`，所以自定义块即便不写外部序列化也不会产出空内容。两处都调用 `wrapInBlockStructure`，它负责补 `data-content-type`、把非默认 props 写成 kebab 形式的 `data-*`、必要时给内容节点加 `data-editable`。源码注释里留了一句 TODO，说外部出口后面的后处理应该简化，这说明当前两层包装是历史遗留，不是刻意设计的双保险。

## API 速览

| 符号 | 所属 | 作用 | 边界 |
|---|---|---|---|
| `createBlockSpec` | `schema/blocks/createSpec.ts` | 把块配置加渲染实现变成块 Spec | 只接受 `inline` 与 `none` 内容 |
| `createInlineContentSpec` | `schema/inlineContent/createSpec.ts` | 创建行内 Node Spec | `styled` 可展开，`none` 为原子 |
| `createStyleSpec` | `schema/styles/createSpec.ts` | 创建 Mark Spec | 属性形态只能是 boolean 或 string |
| `AcmeDocSchema.create` | `editor/AcmeDocSchema.ts` | 汇总三张 Spec 表并产出配置表 | 空对象表示显式清空 |
| `getBlockSchemaFromSpecs` | `schema/blocks/internal.ts` | Spec 表到 config 表 | 不改键名 |
| `getParseRules` | `schema/blocks/createSpec.ts` | 生成块解析规则 | 支持用户 `parse` 兜底 |
| `getInlineContentParseRules` | `schema/inlineContent/createSpec.ts` | 生成行内解析规则 | 内容元素三级回退 |
| `getStyleParseRules` | `schema/styles/createSpec.ts` | 生成样式解析规则 | 与行内同构 |
| `applyNonSelectableBlockFix` | `schema/blocks/createSpec.ts` | 让不可选块自己吃事件 | mousedown 后延迟失焦 |
| `getAcmeDocExtensions` | `editor/AcmeDocExtensions.ts` | 把 Spec 装配成扩展列表 | 协作模式下不装 History |

## Demo 简单示例

下面这个最小页面不依赖编辑器外壳，只演示三张 Spec 表如何收敛，以及解析选择器长什么样。HTML 里故意同时放了三种属性，打开控制台就能看到注册表快照。

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>Spec 注册表快照</title>
</head>
<body>
  <div id="sample">
    <div data-content-type="callout" data-tone="warn">
      <div data-editable>提醒 <span data-inline-content-type="mention" data-user-id="u1"></span><span data-style-type="highlight" data-value="yellow">重点</span></div>
    </div>
  </div>
  <pre id="out"></pre>
  <script type="module">
    const specs = {
      block: { callout: { config: { type: 'callout', content: 'inline', propSchema: { tone: { default: 'info' } } }, implementation: {} } },
      inline: { mention: { config: { type: 'mention', content: 'none', propSchema: { userId: { default: '' } } }, implementation: {} } },
      style: { highlight: { config: { type: 'highlight', propSchema: 'string' }, implementation: {} } },
    }
    const normalize = table => Object.fromEntries(Object.entries(table).map(([key, spec]) => [key, spec.config.type]))
    const selectors = {
      block: '[data-content-type=' + specs.block.callout.config.type + ']',
      inline: '[data-inline-content-type="' + specs.inline.mention.config.type + '"]',
      style: '[data-style-type="' + specs.style.highlight.config.type + '"]',
    }
    const inDom = Object.fromEntries(Object.entries(selectors).map(([k, sel]) => [k, !!document.querySelector('#sample ' + sel)]))
    document.getElementById('out').textContent = JSON.stringify({
      blockKeys: Object.keys(normalize(specs.block)),
      inlineKeys: Object.keys(normalize(specs.inline)),
      styleKeys: Object.keys(normalize(specs.style)),
      selectors,
      inDom,
    }, null, 2)
  </script>
</body>
</html>
```

把 `callout` 的 `type` 改成 `note` 再刷新，键仍是 `callout`，类型却变成了 `note`。JavaScript 不会报错，TypeScript 的 `NamesMatch` 会在编译期把它挡住。这也是下一节要接着讲的类型收敛入口。

## 项目难点与解决方案

**难点一：三类 Spec 的公共结构很薄，差异全在语义里。** 块、行内、样式都返回 `{ config, implementation }`，但块有内容形态与文件标记，行内有原子与可选开关，样式只有值形态。解决方式是把差异压进各自工厂，不让调用方手写 TipTap 配置。调用方只描述数据，工厂负责拼 Node 或 Mark。

**难点二：注册表既要是对象，又要保证键可信。** 对象形式方便按类型名查表，但 JavaScript 不检查键是否与 `config.type` 相等。解决方式是 `NamesMatch` 条件类型：只有当每个键对应的 `type` 字面量等于键本身时才返回原对象，否则退化成 `never`。容器里的类型取证对键类型不匹配的样例确实报出 `Type ... is not assignable to type 'never'`。

**难点三：内部复制要无损，外部粘贴要干净。** 两个目标冲突，解决方式是保留两条序列化出口，并让外部出口在缺失时回落到普通渲染。这样自定义块不必为了兼容外部粘贴而牺牲内部往返。

**难点四：自定义解析规则不能抢走别的节点。** 通配规则天然危险，解决方式是约定返回 `undefined` 即拒绝，让 ProseMirror 继续尝试下一条规则。这条约定写在 `getParseRules` 里，而不是靠调用方自觉。

**难点五：不可选块的事件归属。** 让编辑器接管点击会让内置控件旁边冒出工具栏，完全不让接管又会破坏节点选择。解决方式是 `stopEvent` 全部返回真值，同时用 10 毫秒延迟失焦把焦点交还浏览器原生控件。

## 面试考点精讲

### 题目1：三类 Spec 为什么要分开注册，而不是合成一张表？

【标准答案】
① 三类 Spec 的底层对象不同。块与行内产出 Node，样式产出 Mark，ProseMirror 的 schema 本来就分 `nodes` 与 `marks` 两个命名空间，合成一张表还要在运行时再判别一次类型。
② 内容语义不同。块的内容取值是 `inline`、`none` 与 `table`，行内是 `styled` 与 `none`，样式只有 boolean 与 string。强行共用配置类型会让每个字段都变成宽泛联合类型，调用方失去编译期保护。
③ 解析规则不同。块用 `data-content-type` 并支持自定义 `parse` 兜底，行内用 `data-inline-content-type` 并对内容元素做三级回退，样式用 `data-style-type`。规则形状不同，合并注册会引入一堆分支。
④ 装配方式不同。块要注册 `requiredExtensions` 并注入 `domAttributes`，行内要排除 `text` 与 `link` 两个字符串配置，样式直接取 Mark 不注入编辑器。分开注册后每一步都能独立推理。
⑤ 对外类型收益不同。三张表分别经 `getBlockSchemaFromSpecs`、`getInlineContentSchemaFromSpecs`、`getStyleSchemaFromSpecs` 收敛，调用方拿到的 `blockSchema`、`inlineContentSchema`、`styleSchema` 各自精确，不会被另外两类的键污染。

【场景延伸】
- 要做一个只支持行内提及、不允许任何自定义块的轻量编辑器，可以只传 `inlineContentSpecs`，块表使用默认，装配阶段仍然会把默认块注册进去。
- 要把主题色从块属性改成全局样式，正确做法是把配置从 `blockSpecs` 迁到 `styleSpecs`，而不是继续往 `propSchema` 里塞字段。

【追问】
- 传一个空对象给 `blockSpecs` 会发生什么？答：空对象是真值，构造函数不会回落到默认块表，编辑器会得到零个自定义块。
- 为什么 `NamesMatch` 只在类型层生效，运行时不补校验？答：因为键与 `type` 不一致主要伤害类型推导和静态检查，运行时装配已经按 `config.type` 取名，补校验会增加重复成本。
- 样式 Spec 的渲染函数为什么不接收编辑器实例？答：Mark 装配路径没有 `configure` 注入，源码只调用 `styleSpec.implementation.mark`，所以渲染函数只能依赖值本身。

【易错】
把行内的 `content: 'none'` 与块的 `content: 'none'` 当成同一件事。前者表示原子行内节点，后者表示不含行内内容的块，两者落到的 schema 位置不同。另一个常见错误是以为自定义 `parse` 要返回完整块对象，实际上它只返回 props，内容仍由 `data-editable` 规则处理。

### 题目2：内部复制粘贴为什么必须依赖 data 属性，而不是靠渲染后的结构猜测？

【标准答案】
① 渲染结构会变。自定义块可以换 UI，行内节点可以套任意 DOM，样式可以生成多层 span。结构猜测等于把序列化绑死在某一版视图上，换主题就会丢数据。
② data 属性是稳定契约。块写 `data-content-type`，行内写 `data-inline-content-type`，样式写 `data-style-type`，再由 `wrapInBlockStructure`、`addInlineContentAttributes`、`addStyleAttributes` 分别补齐。解析规则按这些属性认领节点，视图怎么变都不影响。
③ Props 也走同一套契约。`propsToAttributes` 把默认值以外的属性写成 kebab 形式的 `data-*`，解析时用同样的转换读回。默认值不落 DOM，既减少噪声，也让 HTML 更稳定。
④ 自定义解析有明确拒绝信号。`getParseRules` 追加的通配规则调用用户 `parse`，返回 `undefined` 就给 `false`，ProseMirror 继续尝试别的规则。这个协议让扩展点可组合而不互相吞并。
⑤ 外部粘贴允许降级。`toExternalHTML` 缺失时回落到 `render`，但即使走了外部出口，`wrapInBlockStructure` 仍会补齐内部往返所需的最小结构。

【场景延伸】
- 用户从别的编辑器粘贴一段带 `data-content-type` 的 HTML，如果类型名不在注册表里，规则不会命中，内容会被当作普通文本或落到默认段落。
- 要把文档导出成完全干净的 HTML，可以在外部出口跳过 `data-*` 包装，但必须接受无法再粘回原编辑器保持块语义的代价。

【追问】
- `contentElement` 找不到 `data-editable` 时怎么办？答：行内和样式规则会退回命中元素本身，块规则固定用 `data-editable`，因此自定义块渲染时必须保留这个标记。
- 自定义 `parse` 返回空对象算不算拒绝？答：不算。空对象是有效 props，会被接受；只有 `undefined` 才返回 `false`。
- 为什么外部 HTML 出口仍要调用 `wrapInBlockStructure`？答：源码目前两条出口共用包装函数，注释也承认后处理应当简化，现状是为了保证内部复制仍可解析。

【易错】
以为 `data-*` 只是给 CSS 用的。它们同时承担编辑器内部往返的数据结构职责，改名等于破坏复制粘贴协议。另一个错误是在自定义 `render` 里把 `contentDOM` 漏掉，导致行内内容虽然显示出来却无法被 ProseMirror 接管。

### 题目3：一个自定义块从调用方配置到编辑器可编辑，中间经过哪些环节？

【标准答案】
① 工厂建节点。`createBlockSpec` 或 `createReactBlockSpec` 用 `config.type` 作节点名，把 `content` 折成 `inline*` 或空串，固定 `group` 为 `blockContent`，再用 `propsToAttributes` 生成属性描述。
② 工厂补解析与视图。`parseHTML` 来自 `getParseRules`，`addNodeView` 里先通过 `getBlockFromPos` 拿到块对象，再调用用户的 `render`，最后用 `wrapInBlockStructure` 包一层 `blockContent`。
③ 工厂产出 Spec。`createInternalBlockSpec` 返回 `{ config, implementation }`，实现里带 `node`、`toInternalHTML`、`toExternalHTML`。
④ Schema 收敛。`AcmeDocSchema.create` 把 Spec 放进三张表，`getBlockSchemaFromSpecs` 抽出 config，供命令与对外类型使用。
⑤ 编辑器装配。`AcmeDocEditor` 把 Spec 表交给 `getAcmeDocExtensions`，先注册依赖节点，再注册主节点，并注入编辑器实例与 DOM 属性配置。
⑥ 视图挂载。TipTap 创建 View 后重建 NodeView，用户渲染函数才真正执行。外部复制时走 `toExternalHTML`，内部复制时走 `toInternalHTML`。

【场景延伸】
- 自定义块需要工具栏按钮，可以在 `render` 里生成原生 DOM 并自己监听事件，但要注意不可选块会调用 `stopEvent`，必要时把交互交给浏览器默认行为。
- 同一块想同时提供 DOM 与 React 两种渲染，不要声明两个同名 Spec，而应让 core 持有一份结构定义，react 侧用 `createReactBlockSpec` 只替换渲染实现。

【追问】
- `getBlockFromPos` 为什么会抛错？答：它要求 `getPos` 是函数、父节点带 `id`、查到的块类型与配置一致，任一条件不满足都会抛，属于装配错误而不是用户输入错误。
- 依赖节点为什么要先注册？答：表格块依赖行、单元格与列宽节点，注册顺序影响 schema 构建与节点视图创建，源码用 `requiredExtensions` 数组显式表达这个顺序。
- 外部序列化没有提供 `toExternalHTML` 会怎样？答：回落到普通 `render`，因此外部 HTML 会带上与编辑器内一致的视图结构，可能不够干净但不会丢内容。

【易错】
把 Spec 当成组件。Spec 只是配置加实现描述，真正可编辑要等 schema 构建、扩展装配与视图挂载三步走完。另一个错误是在 `render` 里直接改块对象，块对象来自缓存与节点转换，修改它不会更新文档，正确做法是发命令。

## 参考文档

- https://www.tiptap.dev/api/core/editor
- https://www.tiptap.dev/api/nodes/node
- https://www.tiptap.dev/api/marks/mark
- https://prosemirror.net/docs/guide/
- https://prosemirror.net/docs/ref/#model.Schema
- https://developer.mozilla.org/en-US/docs/Web/API/Element/insertAdjacentElement
- https://www.typescriptlang.org/docs/handbook/2/conditional-types.html

## 总结

三类 Spec 的设计可以概括成一句话：工厂负责把语义不同的对象做成统一外壳，Schema 负责把外壳拆成三张配置表，编辑器再按各自规则把实现装回扩展列表。块看内容形态与文件标记，行内看原子与可选，样式看值形态；注册时靠键类型一致保证类型安全，解析时靠 `data-*` 属性保证往返无损。

真正需要记住的不是每个函数名，而是三条边界：配置与实现分离，内部与外部序列化分离，注册与挂载分离。沿着这三条边界读源码，自定义块、行内节点和样式就不再是三套 API，而是同一条链路上的三种载荷。
