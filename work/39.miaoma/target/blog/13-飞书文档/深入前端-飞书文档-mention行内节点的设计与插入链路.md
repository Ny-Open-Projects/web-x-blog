# 深入前端: 飞书文档-mention 行内节点的设计与插入链路

## 纲要

- **问题背景**：文档之间要建立引用关系，最先要解决的是「怎么在正文里嵌一个可点击的页面」
- **三类节点的分界**：块、行内内容、样式修饰，mention 属于第二类
- **触发层**：`triggerCharacter` 如何让斜线、at、感叹号、井号共用一套菜单
- **触发控制器**：每个触发字符各配一个 `SuggestionMenuController`，各自提供候选源并按 query 过滤
- **节点定义**：`type` 加 `propSchema` 加 `content: 'none'`，一个行内原子的三件套
- **content 为 none 的后果**：光标进不去、整体删除、位置只占一格
- **渲染契约**：`render` 拿到的不是 DOM 容器，而是一次「请给我节点视图」的请求
- **插入链路**：菜单项点击到 `insertInlineContent` 之间的四次状态变化
- **为什么先插文本不生效**：类型没注册、schema 没挂载，两个坑各占一半
- **数据回流**：mention 的 id 就是页面 id，关系图的边由此生成
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

文档之间的关系图，本质是一张有向图。图上的边从哪来？不是让用户手动连线，而是从正文里读出来的。

用户在 A 文档里写一句「详见 B 文档」，B 这个名字不是一个普通字符串，而是一个带 id 的行内节点。服务端把这批节点解析出来，就得到了 A 指向 B 的边。这个节点就是 mention。

所以 mention 不是一个 UI 组件，它是文档模型里的一个类型。它必须满足三个条件：能在正文里占位、不能被当作文本编辑、能被序列化成一个稳定的 id。这三条决定了它的结构。

从按键到落库的完整链路：

```mermaid
flowchart LR
    A[输入 at 或斜线] --> B[triggerCharacter 命中]
    B --> C[SuggestionMenuController 命中触发字符]
    C --> D[getItems 返回候选]
    D --> E[filterItems 按 query 过滤]
    E --> F[菜单渲染 icon 与 title]
    F --> G[onItemClick]
    G --> H[insertInlineContent]
    H --> I[schema 校验 type 是否存在]
    I --> J[createNode 生成叶子节点]
    J --> K[节点视图 render]
    K --> L[序列化后 XML 内含 mention id]
```

图里第 I 步是整条链路唯一的硬失败点：`type` 没在 schema 里注册，前面全部白做。

## 三类节点的分界

项目在 schema 层把文档拆成三层，mention 落在中间那层。

| 层级 | 结构 | 典型成员 | 能否包含子节点 |
|---|---|---|---|
| 块 | `group: 'blockContent'` | 段落、标题、列表、表格、代码块 | 能 |
| 行内 | `group: 'inline'` | 文本、链接、mention | 视 `content` 声明 |
| 样式 | mark | 加粗、斜体、下划线、背景色 | 不适用 |

三层的创建入口都收敛在 core 的 `schema` 模块里：块走 `createBlockSpec`，行内走 `createInlineContentSpec`，样式走 `createStyleSpec`。三个函数底层分别调 `Node.create` 与 `Mark.create`。

这个分界不是分类癖。行内节点与块节点的差别在于「它是不是一个独立的位置」。块节点前后都能放光标，行内节点不能，它只能嵌在一段文本流中间。mention 显然属于后者：你不能在「详见」和「文档」中间另起一行放一个 mention。

## 触发层：一套菜单逻辑服务多个符号

mention 的入口是输入法层面的。用户敲下 at，候选列表弹出，选中一个，节点插入。

这一层的关键配置只有一个字段。

```typescript
// packages/react/src/components/SuggestionMenu/controller.ts（节选）
export const mentionMenu = suggestionMenuController({
    triggerCharacter: '@',
    items: getMentionValueItems,
    onItemClick: insertMention,
});
```

`triggerCharacter` 是可换的。把 `@` 换成 `/` 就是斜线菜单，换成 `!` 就是插入提示块，换成 `>` 就是折叠块，换成 `#` 就是颜色选择。项目里同时注册了多个，各自的候选源不同，交互完全一样。

「完全一样」这四个字很值钱。菜单的键盘导航、过滤、失焦销毁、跟随光标定位这些逻辑只写一遍，换符号只换配置。如果每个符号各写一个菜单组件，五个符号就是五套定位逻辑、五套键盘处理，最后一定有一套是坏的。

### 触发控制器与过滤职责

这里有个容易踩的坑：候选隔离不发生在控制器层。

每个触发字符各渲染一个 `SuggestionMenuController`，各自的 `getItems` 提供各自的候选源。串台不会因为共享实例出现，只会因为配错了候选源出现：如果把斜线的候选误配给 at 的控制器，用户敲 at 时就会看到本该属于斜线菜单的项。

所以每个控制器都要自己提供正确的候选源，再用 `filterItems` 按 query 收敛一次。

```typescript
// packages/react/src/components/SuggestionMenu/items.ts（节选）
export const getMentionValueItems = async (editor: DocEditor, query: string) => {
    const all = await fetchMentionCandidates();
    return filterItems(
        all.map((page) => ({
            icon: page.icon,
            title: page.title,
            onItemClick: () => insertMention(editor, page),
        })),
        query
    );
};
```

`filterItems` 收两个参数：候选数组与当前输入的 query。第一个参数是「这个触发字符该有哪些候选」，由各控制器的 `getItems` 决定；第二个参数是「用户已经打了什么字」，负责把列表收敛。

两者职责不同。候选来源配错，at 菜单里会出现斜线命令；query 过滤缺失，用户输入三个字之后列表不收敛。

`getItems` 允许是异步的，这一点在真实场景里必须用上。候选来自服务端搜索，本地缓存只能覆盖最近访问的页面，用户要引用一个三个月前写的文档时，只能靠远程查询。

异步带来一个显示问题：请求还没回来时菜单是空的。处理方式不是塞一个假数据，而是在 `getItems` 里先返回本地缓存命中的部分，请求回来后再更新。这样用户敲下 at 的瞬间就有内容，慢的网络也不会让菜单闪空。

## 节点定义：一个 content 为 none 的行内原子

mention 的节点定义只有四个字段，每一个都不能省。

```typescript
// packages/core/src/blocks/Mention.ts（节选）
export const Mention = createInlineContentSpec(
    {
        type: 'mention',
        propSchema: {
            id: { default: '' },
            title: { default: '' },
            icon: { default: '' },
        },
        content: 'none',
    },
    {
        render: (mention) => ({
            dom: buildMentionChip(mention.props),
        }),
    }
);
```

**`type` 是序列化契约。** 存进文档的 JSON 里，这个字段决定反序列化时找哪个定义。`type` 改名字，历史文档全部读不出来。

**`propSchema` 是三个属性。** `id` 存目标页面的主键，`title` 存显示文字，`icon` 存页面图标。三者都是 `default: ''`，意味着节点可以在不完整状态下存在。这一点很重要：插入的瞬间可能还没拿到 icon，如果 `id` 是必填且无默认值，插入会直接抛错。

**`content: 'none'` 决定了它是原子。** 这条声明告诉 schema：这个节点没有子节点，不能被继续编辑。由此产生三个可观察的行为。

一是光标进不去。用户点一下 mention，选区会落在它前面或后面，不会落在它内部。文本节点可以逐字定位，原子节点只能整体选中。

二是删除是整体的。按一次退格，整个 mention 消失；不存在「删掉 title 的最后一个字」这种中间态。

三是位置只占一格。节点的大小按 1 计算，而不是按 title 的字符数计算。这一点在计算光标坐标时非常关键，如果按字符数算，mention 后面的文字全部会偏移。

**`render` 的地位。** 它拿到的不是 DOM 容器，而是一次「请给我节点视图」的请求，返回一个 `{ dom }`。core 版本返回原生 DOM，react 包用同一份定义换一套 JSX 渲染。这是分层带来的直接收益：同一个 `type`，两套外观，存进文档的数据完全相同。

### 为什么 propSchema 不写校验函数

`propSchema` 支持给字段加解析与序列化函数，但 mention 的三个字段都没加。理由很实际：`id` 是外部系统的主键，`title` 与 `icon` 是展示用的冗余字段，它们的合法性由服务端保证，前端再校验一次只会增加失败路径。

真正该做的校验在插入侧：`insertMention` 在调用 `insertInlineContent` 之前先判断 `page.id` 是否存在，没有 id 直接 return。这样脏数据根本进不了文档，比在 schema 里做防御更彻底。

## 插入链路：从菜单项到一次事务

菜单项点击之后的四步，是最容易被写错的地方。

```typescript
// packages/react/src/components/SuggestionMenu/insertMention.ts（节选）
export const insertMention = (editor: DocEditor, page: MentionPage) => {
    if (!page.id) return;

    editor.insertInlineContent([
        {
            type: 'mention',
            props: {
                id: page.id,
                title: page.title,
                icon: page.icon,
            },
        },
        { type: 'text', text: ' ', styles: {} },
    ]);
};
```

**第一步，删除触发字符。** 用户敲的 at 不能留在正文里。`insertInlineContent` 在替换模式下会接管这一段，把触发字符连同 query 一起替换成新内容。这里不能先手动删字符再插入，两次操作会产生两条历史记录，撤销时用户要按两次才能回到输入前。

**第二步，构造节点数据。** 这里传的是纯数据，不是节点实例。`type` 与 `props` 两个字段构成最小描述，剩下的位置、大小、标记全部由 schema 补齐。这种写法让插入逻辑与 ProseMirror 的内部结构解耦，业务代码不需要 import 任何节点类。

**第三步，schema 校验。** 如果 `type: 'mention'` 没有注册到编辑器实例的 `schema` 配置里，这一步会直接抛错，因为 schema 里找不到 `mention` 这个节点类型。这是新手最常撞的错，也是本文开头那条链路里唯一的硬失败点。

**第四步，补一个空格。** 插入 mention 之后紧跟一个文本节点，作用是把光标推出去。少了这个空格，光标会卡在 mention 内部边界上，用户继续输入时字符会跑到 mention 前面。

### 一个真实的反例

最初的实现只插了文本，没有定义 mention 类型。

```typescript
// 反例：只插文本，不插节点
editor.insertInlineContent([{ type: 'text', text: '文档名' }]);
```

现象是「点完之后什么都没发生，只是多了一串字」。原因有两层：`type` 用的是 `text`，所以插入的是一个普通文本节点，它没有任何 id；没有 id 就没有边，关系图自然是空的。

这个反例说明一件事：mention 的价值不在显示，在 id。显示层可以随便换样式，id 必须准确落在节点属性上。

### 把候选逻辑抽出来

菜单项的三个字段 `icon`、`title`、`onItemClick` 一开始是直接写在组件里的，能跑，但每加一个触发场景就要复制一遍。

项目后来把它抽成了一个独立函数。

```typescript
// packages/react/src/components/SuggestionMenu/mentionItems.ts（节选）
export const getMentionValueItems = (editor: DocEditor, query: string) => {
    return fetchMentionCandidates().then((pages) =>
        filterItems(
            pages.map((page) => ({
                icon: page.icon,
                title: page.title,
                onItemClick: () => insertMention(editor, page),
            })),
            query
        )
    );
};
```

抽出来的收益有三点：候选来源可以换（本地缓存 / 远程搜索 / 最近访问），过滤逻辑只有一份，`onItemClick` 的闭包一定拿到当前的 `editor`。

第三点最容易被忽略。如果 `onItemClick` 在模块顶层定义并捕获了一个早期的 `editor` 变量，切换文档之后点击仍会插到旧实例里。把它放进 `getItems` 内部，每次触发都重新闭包，问题自动消失。

## 数据回流：mention 如何变成关系图的边

节点的价值最终体现在服务端的解析上。协同层存的是 XML，解析链路是 XML 到 JSON 到边。

```typescript
// packages/server/src/doc/graph.ts（节选）
const json = xmlToJson(fragment);
const mentions = collectNodes(json, 'mention');

const edges = mentions
    .filter((node) => node.attrs?.id)
    .map((node) => ({
        from: currentPageId,
        to: node.attrs.id,
    }));
```

这段代码依赖两个前提。

**前提一，XML 里的节点名与 schema 的 `type` 一致。** 协同存储不认 schema，它只存结构。如果 schema 里叫 `mention`，XML 里就必须是 `mention`，中间不能有一层重命名。这也是为什么 `type` 是契约，改一次名字要同时改解析侧。

**前提二，id 落在 `attrs` 上。** `propSchema` 声明的字段在序列化后进入节点的属性表。解析时从 `attrs.id` 取值，拿到的是页面主键，直接可以当图的一条边。

有了边，图就只是渲染问题。反向链接（谁引用了我）不需要额外存储，把所有边按 `to` 分组即可。

## 项目难点与解决方案

### 核心难点

- **候选源配对**：每个触发字符各配一个控制器与候选源，配错就互相串台。
- **类型未注册**：`insertInlineContent` 的失败是抛错，不是静默降级，定位成本高。
- **触发字符残留**：先删字符再插入会产生两条历史，撤销体验割裂。
- **光标卡边界**：mention 后面不补文本节点，续写会插到节点前面。
- **异步候选**：远程搜索有延迟，菜单空窗期会让用户以为功能坏了。
- **闭包捕获**：`onItemClick` 捕获旧 `editor`，切文档后插到旧实例。
- **id 语义**：错把 title 当标识，改名就断链，图谱直接失真。

### 解决方案

- 每个触发字符各自渲染一个 `SuggestionMenuController` 并提供各自的 `getItems`，内部用 `filterItems` 按 query 过滤。
- 插入前先判断 `type` 是否在 schema 里，未注册时在开发环境直接抛明确错误。
- 用 `insertInlineContent` 的替换语义一次完成删字符与插入，保证只有一条历史。
- 插入后紧跟一个空格文本节点，把光标推到节点之外。
- 候选先返回本地缓存，远程结果回来后再合并，避免菜单闪空。
- `onItemClick` 写在 `getItems` 内部，每次触发重新闭包当前实例。
- 标识统一用页面 id，title 与 icon 只作展示冗余，允许为空。

### 广度

覆盖输入触发、候选过滤、节点定义、插入事务、序列化、图谱解析六个环节，向上承接菜单交互，向下承接到协同存储的 XML 结构与服务端图数据。

### 深度

细节集中在五处：每个触发字符为什么各配一个控制器与候选源、`content: 'none'` 带来的三个可观察行为、为什么插入后要补空格、异步候选的空窗期处理、id 与 title 在数据侧的分工。

### 复杂度

- **状态复杂度**：触发字符、query、候选列表、高亮索引四个状态同时变化。
- **时序复杂度**：输入事件、异步请求、菜单渲染、插入事务四段时序交错。
- **数据复杂度**：节点属性、XML 序列化、JSON 解析三层结构，字段名必须逐层对齐。
- **边界复杂度**：光标位于段首、段尾、选中区间时，插入的落点各不相同。

## API 速览

| API 或字段 | 所属 | 用途 | 关键约束 |
|---|---|---|---|
| `suggestionMenuController` | react | 注册触发字符与候选源 | 每个触发字符一个实例 |
| `triggerCharacter` | react | 指定触发符号 | 一个控制器一个字符 |
| `getItems` | react | 返回候选数组 | 支持异步 |
| `filterItems` | react | 按 query 过滤候选 | 第一参数为候选集 |
| `onItemClick` | react | 选中后的回调 | 需闭包当前实例 |
| `createInlineContentSpec` | core | 定义行内节点 | 与块共用 content 语法 |
| `propSchema` | core | 声明节点属性 | 每个字段需默认值 |
| `content: 'none'` | core | 声明无子节点 | 决定原子行为 |
| `render` | core | 返回节点视图 | 不返回 DOM 容器 |
| `insertInlineContent` | core | 插入行内内容 | 替换触发字符 |
| `schema: { mention }` | core | 把类型挂到实例 | 未挂载则插入失败 |
| `xmlToJson` | server | 协同数据转 JSON | 节点名需与 type 一致 |
| `collectNodes` | server | 按类型收集节点 | 取 `attrs.id` |

## Demo 简单示例

下面用四段代码串出 mention 闭环（类型 `DocEditor`、`MentionPage`、`DocJson` 与辅助 `createEditor`、`defaultBlocks`、`collectNodes` 均为项目内定义，此处省略实现，整段按伪代码节选阅读）。

```typescript
// 1. 定义节点
import { createInlineContentSpec } from '@acme/core';

export const Mention = createInlineContentSpec(
    {
        type: 'mention',
        propSchema: {
            id: { default: '' },
            title: { default: '' },
            icon: { default: '' },
        },
        content: 'none',
    },
    {
        render: (mention) => {
            const el = document.createElement('span');
            el.className = 'mention-chip';
            el.dataset.id = mention.props.id;
            el.textContent = mention.props.title || '未命名';
            return { dom: el };
        },
    }
);
```

```typescript
// 2. 注册到编辑器
export const createDocEditor = () =>
    createEditor({
        schema: { mention: Mention },
        blocks: defaultBlocks,
    });
```

```typescript
// 3. 插入
export const insertMention = (editor: DocEditor, page: MentionPage) => {
    if (!page.id) return;
    editor.insertInlineContent([
        { type: 'mention', props: { id: page.id, title: page.title, icon: page.icon } },
        { type: 'text', text: ' ', styles: {} },
    ]);
};
```

```typescript
// 4. 解析成边
export const toEdges = (json: DocJson, from: string) =>
    collectNodes(json, 'mention')
        .filter((n) => n.attrs?.id)
        .map((n) => ({ from, to: n.attrs.id as string }));
```

### 阅读说明

1. 把 `Mention` 注册进 `schema`，否则第三步插入会因类型未注册而失败。
2. `suggestionMenuController` 里配 `triggerCharacter: '@'` 与各自的 `getItems`。
3. 输入 at，选择一项，确认正文出现 chip 且 XML 里带 `attrs.id`。
4. 服务端按第四段收集 mention 节点，产出关系图的边。

### 代码说明

- 节点定义里没有样式代码，颜色与圆角在 CSS 里，`render` 只负责结构。
- 插入时用数组一次传两个节点，保证只有一条历史记录。
- 解析侧只认 `attrs.id`，不认 `title`，改名不会断链。
- `collectNodes` 递归整棵树，mention 嵌在任意深度的段落里都能被找到。

### 技术点总结

四段代码对应四个契约：结构与渲染分离、类型与实例绑定、文本与节点同批插入、id 与展示分离。少一条，mention 就只是个好看的标签。

## 面试考点精讲

### 题目一：mention 为什么定义成 `content: 'none'` 的行内节点

**【标准答案】**

> 它需要嵌在文本流中但不能被编辑，`content: 'none'` 同时满足「行内占位」与「整体不可拆」两个要求。

① **行内定位**：`inline: true` 加 `group: 'inline'` 使 mention 归入行内分组；它能否出现取决于父节点的 `content` 表达式（如段落声明的 `inline*`），因此只能嵌在段落这类块的文本流里，不能自成一段。mention 的语义是句中引用，脱离文本流就没有意义。

② **不可编辑**：`content: 'none'` 声明它没有子节点，光标无法进入，按退格是整体删除。如果允许子节点，用户就能改掉 title，而 title 是从目标页面同步来的冗余字段，改了就与源数据不一致。

③ **位置计算**：叶子节点的大小固定为 1，后面的文字偏移量稳定。若按 title 的字符数计算大小，同一段文字在 mention 前后会出现坐标漂移，选区和光标都会错。

④ **取舍**：不可编辑意味着不能用键盘微调 mention 的文字。这个代价是必须付的，因为它的文字不是内容而是引用，改文字应当去改目标页面，所以选原子而不是可选中的文本片段。

**【机制串联】**

`content: 'none'` → schema 编译出叶子规格 → 节点大小为 1 → 光标跳过 → 删除按整节点处理 → 序列化时属性完整写入 `attrs`。

**【场景延伸】**

- 如果产品要求 mention 支持「显示为标题或显示为短链」两种形态，做法是加一个 `display` 属性并在 `render` 里分支，而不是放开 `content`。答：形态属于渲染，放开 content 会破坏原子性。
- 如果要做「提及一组人」的聚合节点，做法是节点内部用属性数组，仍然 `content: 'none'`。答：聚合是数据层的事，不需要子节点。

**【追问】**

- 原子节点能不能有可编辑的例外？答：可以有，ProseMirror 支持带 `contentDOM` 的节点视图，但那就不是原子了，光标可以进入。
- mention 里放一个按钮算不算违规？答：不算，`render` 返回的 DOM 可以有交互元素，但要阻止编辑器把点击当成选区操作。

**【易错】** 把 `content: 'none'` 说成「不能有属性」。属性和子节点是两件事，原子节点照样可以有很多属性。

### 题目二：多个触发字符怎么共用一套菜单逻辑

**【标准答案】**

> 每个触发字符各渲染一个 `SuggestionMenuController`，各自提供 `getItems`；候选隔离靠控制器与候选源配对，列表收敛靠 `filterItems` 按 query 过滤。

① **多实例事实**：`suggestionMenuController` 按触发字符各渲染一个实例，`triggerCharacter` 决定它响应哪个符号，候选来源由各自的 `getItems` 提供，互不共享。

② **串台表现**：如果把斜线的候选误配给 at 的控制器，用户敲 at 会看到「插入表格」这类斜线命令，选中后执行的动作与预期完全不符。

③ **过滤参数**：`filterItems(items, query)` 的第一个参数是候选数组（来自各自 `getItems`），第二个参数是当前输入的 query，负责把列表按已输入内容收敛。只传候选不传 query，输入多个字后列表不收敛。

④ **取舍**：候选切分不靠控制器层共享一个实例，而靠每个控制器自带的 `getItems`；多个触发字符想共享数据，让它们的 `getItems` 调同一个取数函数即可，不需要改库实现。

**【机制串联】**

输入字符 → 命中对应触发字符的 `SuggestionMenuController` → 调用它的 `getItems(editor, query)` → `filterItems` 按 query 收敛 → 菜单渲染 → 点击回调节点插入。

**【场景延伸】**

- 如果两个触发字符的候选有交集（比如 at 与感叹号都能提及人），做法是让两个 `getItems` 共享同一个取数函数，各自返回。答：取数共享，控制器互不影响。
- 如果候选量很大，做法是服务端带上触发字符做查询，前端只做兜底过滤。答：过滤下沉到查询，前端过滤保留作为防线。

**【追问】**

- 候选配错会先在哪暴露？答：通常在产品验收时被用户发现，因为功能本身能跑，只是内容不对。
- 多个编辑器实例会互相干扰吗？答：每个编辑器各自渲染控制器，互不共享；销毁时记得注销各自的监听。

**【易错】** 以为所有触发字符共用一个控制器实例。官方用法是每个触发字符各渲染一个 `SuggestionMenuController`，各自提供 `getItems`；把一个触发字符的候选配给另一个才会串台。

### 题目三：为什么插入 mention 之后要补一个文本节点

**【标准答案】**

> 叶子节点后面没有可落点，不补一个文本节点，光标会卡在节点边界，继续输入会插到前面。

① **落点缺失**：mention 是原子，内部没有位置。插入后选区默认停在节点之后，但这个位置是一个边界，不是文本位置，输入法的事件会回退到前一个可编辑位置。

② **补空格的作用**：紧跟一个 `type: 'text'` 的空格节点，把「节点边界」变成「文本内部位置」，光标有真实落点，用户继续输入就是追加。

③ **同批插入**：两个节点放在同一个数组里传给 `insertInlineContent`，只产生一条历史记录。分两次插入会让撤销需要按两次。

④ **取舍**：也可以在插入后调用一次命令把选区往后移一格，但那依赖选区计算，遇到选中替换、段落末尾等场景容易算错。补一个空格是数据层的解法，位置天然正确，所以选它而不是调选区。

**【机制串联】**

`insertInlineContent([mention, text])` → 替换触发字符 → 生成两个节点 → 选区落在 text 内部 → 用户输入追加到 text → 序列化时 mention 与空格并存。

**【场景延伸】**

- 如果 mention 出现在段落末尾，补空格会让段落多一个尾随空格，导出时需要 trim。答：导出层做规范化，不要为了导出干净牺牲编辑体验。
- 如果插入点是选中一段文字，替换语义会先删选区再插节点，历史仍然只有一条。答：替换是原子的，这是用 `insertInlineContent` 而不是手动删改的原因。

**【追问】**

- 不补空格还有什么症状？答：中文输入法下更容易复现，候选词会覆盖 mention 而不是追加在后面。
- 能不能补一个零宽字符？答：可以，但零宽字符在导出与搜索里是噪音，不如普通空格可控。

**【易错】** 认为补空格是为了美观。真正原因是给光标一个合法落点，与视觉无关。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `NodeSpec.inline` | 声明行内节点 | [ProseMirror · NodeSpec](https://prosemirror.net/docs/ref/#model.NodeSpec) |
| `NodeSpec.atom` | 声明原子节点 | [ProseMirror · NodeSpec](https://prosemirror.net/docs/ref/#model.NodeSpec.atom) |
| `NodeSpec.attrs` | 节点属性表 | [ProseMirror · NodeSpec](https://prosemirror.net/docs/ref/#model.NodeSpec.attrs) |
| `Fragment` | 文档片段结构 | [ProseMirror · Fragment](https://prosemirror.net/docs/ref/#model.Fragment) |
| `Selection` | 选区与光标位置 | [ProseMirror · Selection](https://prosemirror.net/docs/ref/#state.Selection) |
| `Range` | DOM 区间 | [MDN · Range](https://developer.mozilla.org/zh-CN/docs/Web/API/Range) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `@tiptap/core` | `Node.create` 与 `content` 语法 | [Tiptap · Node](https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/node) |
| `@tiptap/suggestion` | 触发字符与候选协议 | [Tiptap · Suggestion](https://tiptap.dev/docs/editor/api/utilities/suggestion) |
| `@tiptap/react` | React 节点视图 | [Tiptap · React NodeView](https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views/react) |
| `@floating-ui/react` | 菜单跟随光标定位 | [Floating UI](https://floating-ui.com/docs/react) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| ProseMirror DevTools | 查看节点类型与属性 | [prosemirror-dev-tools](https://github.com/d4rkr00t/prosemirror-dev-tools) |
| Chrome DevTools Elements | 确认节点视图 DOM | [DevTools · Elements](https://developer.chrome.com/docs/devtools/elements) |
| `editor.getJSON()` | 校验序列化结果 | [Tiptap · getJSON](https://tiptap.dev/docs/editor/api/editor#getjson) |

## 总结

mention 看起来是个小功能，实际是一条从输入法到数据库的完整链路。

- **定位**：行内节点，嵌在文本流里，不能自成一段，这是它与块节点的根本差别。
- **三件套**：`type` 定契约、`propSchema` 定属性、`content: 'none'` 定原子性。
- **原子后果**：光标进不去、删除是整体、位置只算一格，三者都源于 `content` 声明。
- **触发层**：`triggerCharacter` 可换，斜线与 at 共用一套菜单逻辑。
- **触发隔离**：每个触发字符各配一个控制器与候选源，列表再用 `filterItems` 按 query 收敛。
- **异步候选**：本地缓存先出、远程结果后到，避免菜单空窗。
- **插入四步**：替换触发字符、构造节点数据、schema 校验、补空格文本节点。
- **历史一条**：两个节点同批插入，撤销一次回到输入前。
- **id 是价值**：title 与 icon 只是展示，id 决定关系图的边是否存在。
- **解析对齐**：XML 节点名与 `type` 一致，`attrs.id` 直接当边的终点。
- **抽象复用**：候选与点击收进一个函数，闭包问题随之消失。
