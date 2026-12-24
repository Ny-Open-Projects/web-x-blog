# 深入前端: 飞书文档-Yjs 的协同文档结构与 CRDT 取舍

## 纲要

- **问题背景**：两个人同时改同一段文字，服务端凭什么能合出一个确定结果
- **两条路线**：OT 靠操作转换，CRDT 靠数据结构自带合并能力，差别在「谁负责解决冲突」
- **Y.Doc 是什么**：一个可以被多端同时写入、最终收敛到同一状态的文档对象
- **六种共享类型**：Map、Array、Text、XmlFragment、XmlElement、XmlText 的选型判据
- **XmlFragment**：为什么文档结构要用 XML 片段而不是 JSON 树
- **命名空间**：`document-store-{pageId}` 的唯一性约束，以及一对多场景怎么退化
- **Provider**：连接、断开、重连的时机，切路由为什么必须断开
- **增量语义**：同步的是二进制更新而不是全量文档，这决定了服务端能不能扛住
- **服务端视角**：收到的是 XML，要转成 JSON 才能解析块结构
- **传输选型**：为什么文档协同选 WebSocket 而不是 WebRTC
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

协同编辑最难的地方不是「把改动发给别人」，而是「两个改动撞在一起时听谁的」。

如果只是广播，A 删了第一段，B 在第一段里加了字，两端就会永久不一致。所以必须有合并算法。业界只有两条成熟路线：OT 与 CRDT。

这条线选了 CRDT，具体实现是 Yjs。选择的理由不是「CRDT 更新」，而是「CRDT 把冲突解决放进了数据结构里，服务端不需要理解业务语义」。

一次编辑从产生到落库的路径：

```mermaid
sequenceDiagram
    participant U as 用户 A
    participant D as Y.Doc
    participant P as WebsocketProvider
    participant G as 协同网关
    participant DB as PostgreSQL

    U->>D: 输入文字
    D->>D: 生成二进制更新
    D->>P: 触发 update 事件
    P->>G: 发送 Uint8Array
    G->>G: 解码后写入共享 doc
    G->>DB: 增量落库
    G-->>P: 广播给其他连接
    P-->>D: 应用远端更新
    D->>U: 视图重绘，光标位置不变
```

注意中间那步「生成二进制更新」。客户端从来不发整篇文档，只发这一笔改动。

## 为什么不用 OT

OT 的思路是「转换操作」。A 的操作与 B 的操作在服务端排队，后来的那个按前一个的影响做位移修正。

| 维度 | OT | CRDT |
|---|---|---|
| 冲突解决位置 | 服务端集中处理 | 每个副本本地处理 |
| 服务端职责 | 必须理解操作语义 | 只做转发与存储 |
| 对网络的要求 | 通常需要中心节点串行化 | 可离线、可点对点 |
| 实现复杂度 | 转换函数随操作种类爆炸 | 数据结构复杂，业务侧简单 |
| 典型代表 | 早期在线文档 | Yjs、Automerge |

OT 的转换函数是它的天花板。每增加一种操作类型，就要为它和已有所有类型的组合写转换规则，规则数量是平方级增长。文档编辑器的操作类型并不少：插入文本、删除区间、加粗、改块类型、移动块、调整表格行列。组合起来很快失控。

CRDT 把复杂度搬到了数据结构里。每个字符或每个节点带一个全局唯一的标识与因果信息，合并时按规则排序，任何顺序应用都收敛到同一结果。业务代码只需要往 `Y.Doc` 里写，不需要关心对方在做什么。

代价是存储变大。每个字符都要带标识，一份纯文本在 CRDT 里的体积可能是原文的数倍。这个代价在文档场景可以接受，因为文档本身不大，而合并的正确性无法妥协。

## Y.Doc：一份可以被多端同时写的文档对象

`Y.Doc` 是整个协同模型的最小单位。它不代表一篇文档的某个字段，而是代表「一篇文档的全部可协同内容」。

### 初始化三步

前端的初始化固定三步。

```typescript
// apps/web/src/doc/collab.ts（节选）
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export const createCollab = (pageId: string) => {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(
        `ws://localhost:8082/doc-yjs`,
        pageId,
        doc
    );
    const fragment = doc.getXmlFragment(`document-store-${pageId}`);
    return { doc, provider, fragment };
};
```

**第一步，建 `Y.Doc`。** 它内部维护一张共享类型表，所有协同数据都挂在这张表上。同一个 `Y.Doc` 实例内的数据自动互相同步，不同实例之间靠 `provider` 交换更新。

**第二步，建连接。** `WebsocketProvider` 收三个参数：服务地址、房间名、文档实例。房间名在这里就是 `pageId`，它决定这份文档的更新发给谁。

**第三步，取片段。** `getXmlFragment` 用一个名字取出一段 XML 结构。名字不存在时会自动创建，所以这一步是幂等的，刷新多少次拿到的都是同一个片段。

三步的顺序不能换。先建片段再建 provider，片段不会自动加入同步范围；先建 provider 再建 doc，provider 没有可绑定的文档。

### 六种共享类型怎么选

`Y.Doc` 提供六种共享类型，选错会让后续操作变得别扭。

| 类型 | 结构 | 适用场景 | 不适合 |
|---|---|---|---|
| `Y.Map` | 键值表 | 文档元信息、配置、用户状态 | 有序内容 |
| `Y.Array` | 有序列表 | 块列表、评论列表 | 深层嵌套的文档结构 |
| `Y.Text` | 富文本 | 纯文本字段、代码内容 | 需要块级结构的正文 |
| `Y.XmlFragment` | XML 片段容器 | 文档正文根节点 | 简单键值 |
| `Y.XmlElement` | XML 元素 | 一个具体的块节点 | 根容器 |
| `Y.XmlText` | 带格式的文本节点 | 块内部的行内内容 | 块级结构 |

项目里的分工很清楚：正文用 `XmlFragment` 与 `XmlElement`，元信息用 `Y.Map`，本地偏好用普通对象不进协同。

判据只有一句：这段数据是不是「由多个块按顺序组成、每个块内部还有行内结构」。是，就用 XML 系列；不是，就用 Map 或 Array。用 `Y.Array` 存正文会丢掉行内格式的合并能力，用 `Y.Text` 存正文则完全表达不了块。

### XmlFragment 与块结构的对应

XML 片段不是把 HTML 直接搬进来，它对应的是编辑器 schema 的三层结构。

```xml
<fragment>
  <blockGroup>
    <blockContainer id="b1" props='{"textColor":"default"}'>
      <paragraph>正文内容，含一个 <mention id="page-2" title="另一篇" /> 引用</paragraph>
    </blockContainer>
    <blockContainer id="b2" props='{"level":2}'>
      <heading>二级标题</heading>
    </blockContainer>
  </blockGroup>
</fragment>
```

三个层次与 schema 完全对齐：`blockGroup` 是容器，`blockContainer` 承载块的属性，内层节点是具体块类型。这样协同层的结构可以直接映射到编辑器节点，不需要中间转换表。

如果换成 `Y.Array` 存块、块内部再嵌 `Y.Map`，结构上也能表达，但每个块内部的行内文本合并要自己实现，等于把 Yjs 已经做好的事重做一遍。

## 命名空间：`document-store-{pageId}`

片段的名字不是随便取的，它决定了「哪些内容属于同一份文档」。

```typescript
const fragment = doc.getXmlFragment(`document-store-${pageId}`);
```

这个字符串由两段拼成：固定前缀 `document-store` 与页面 id。前缀的作用是隔离不同的数据域，将来如果要再加一个「评论片段」，可以用 `comment-store-{pageId}`，两者同一个 `Y.Doc` 但互不干扰。

### 唯一性约束

名字必须全局唯一。两个页面用了同一个名字，它们的正文会互相串。这不是理论风险，早期用固定字符串 `document` 做名字时，打开第二篇文档就会看到第一篇的内容。

用页面 id 做后缀是最省事的唯一化方式，因为页面 id 本身就是主键。命名规则写死成模板，任何人新增片段都按这个格式拼，不给自己发挥空间。

### 一对多场景的退化写法

如果业务上允许「一个页面挂多份文档」，或者「一份文档被多个页面引用」，单个 id 就不够用了。

```typescript
// 页面与文档一对多时的命名
const name = `document-store-${pageId}-${docId}`;
```

拼两段 id，仍然保证唯一。代价是拿名字的时候必须同时知道两个 id，任何一处缺失都取不到片段。

这个取舍要提前想清楚。事后改命名规则意味着所有历史数据的片段名都要迁移，而协同数据是二进制增量，迁移成本极高。

## Provider：连接与生命周期

`provider` 是 `Y.Doc` 与外界之间唯一的通道，它的生命周期必须跟着页面走。

### 断开要显式做

```typescript
// apps/web/src/doc/DocPage.tsx（节选）
useEffect(() => {
    const { doc, provider } = createCollab(pageId);
    return () => {
        provider.disconnect();
        provider.destroy();
        doc.destroy();
    };
}, [pageId]);
```

不写这段清理会出现两个症状。

**症状一，切页之后还在同步。** 用户在 A 页面改了一个字，切到 B 页面，A 的 `provider` 还活着，继续往 A 的房间发更新。表现是「A 页面在后台被改了」，用户回头看到内容不对。

**症状二，连接数只增不减。** 每次进页面建一条连接，离开不断开，来回切十次就是十条。服务端的连接池会先撑不住，然后是客户端的文件描述符。

清理顺序也有讲究：先 `disconnect` 停止收发，再 `destroy` 释放内部状态，最后销毁 `doc`。反过来先销毁 `doc`，`provider` 会在销毁过程中尝试读文档，报一堆空引用。

### 重连是自动的

网络断开后 `provider` 会自动重连，重连成功后会把本地累积的更新推给服务端，同时拉取期间错过的更新。

这个机制带来一个必须知道的副作用：离线期间的编辑不会丢，但会以「批量更新」的形式一次性推上去。如果离线时间很长，这一批更新会很大，服务端要能处理这种突发写入。

在线状态也能观察到。`provider` 上有连接状态字段与事件，可以用来做「已断开，正在重连」的提示。不要自己实现心跳，`provider` 已经做了。

## 增量而不是全量

这是 CRDT 方案里最容易被忽略、但对成本影响最大的一点。

### 同步的是二进制更新

每次编辑产生的不是「新的整篇文档」，而是一段二进制更新，类型是 `Uint8Array`。

```typescript
// 观察一次编辑产生的更新体量
doc.on('update', (update: Uint8Array, origin) => {
    console.log('update bytes', update.byteLength);
});
```

输入一个字符，更新体量通常是几十字节。整篇文档如果是 200KB，全量同步一次就是 200KB，增量只有几十字节，差了三到四个数量级。

这个差别在多人场景下会被放大。十个人同时编辑，全量同步意味着每秒几百 KB 的下行流量，增量同步只有几 KB。

### 这决定了服务端压力

服务端不需要理解更新内容，它只做三件事：接收、广播、存储。

存储也是增量：每次更新追加一条记录，而不是覆盖整篇文档。恢复文档时把历史更新（可以乱序、需要去重）应用回 `Y.Doc`，Yjs 会按因果规则收敛到当前状态，不要求严格按写入顺序。

增量存储的代价是「历史无限增长」。所以必须有一个整理机制，把足够老的更新合并成一个快照。这个机制不在本篇展开，但要知道它的存在：不做合并，单篇文档的更新表会膨胀到几十万行。

## 服务端拿到的是 XML

协同层只认 XML，业务层要的是 JSON，中间必须有一次转换。

```typescript
// packages/server/src/doc/parse.ts（节选）
const fragment = doc.getXmlFragment(`document-store-${pageId}`);
const xml = fragment.toString();
const json = xmlToJson(xml);

const blocks = json.elements?.map((el) => ({
    type: el.name,
    props: JSON.parse(el.attributes?.props ?? '{}'),
    children: el.elements,
}));
```

转换后的结构长这样：`elements` 下面是 `blockGroup`，`blockGroup` 下面是 `blockContainer`，`blockContainer` 下面是具体的块。与编辑器的三层节点一一对应。

有了这层结构，服务端才能做业务：提取 mention 生成关系图、按块类型做全文索引、统计文档的字数与块数、导出成 Markdown。

### 为什么不在客户端转

客户端有完整的 schema，转 JSON 更容易，但服务端不能依赖客户端。导出、索引、图谱这些能力必须在服务端独立完成，客户端可能根本没打开过这篇文档。

所以解析逻辑必须在服务端再实现一遍，且必须与 schema 的定义保持一致。两层定义对齐的方式是共用一份类型声明，而不是共用实现。

## 项目难点与解决方案

### 核心难点

- **算法选型**：OT 与 CRDT 的复杂度分布不同，选错后改造要动整个协同层。
- **类型选型**：六种共享类型各有边界，正文用错类型会导致行内格式无法合并。
- **命名冲突**：片段名不唯一会让两篇文档串内容，且症状隐蔽。
- **生命周期**：`provider` 不显式断开，切页后仍在同步，连接数只增不减。
- **离线突发**：长时间离线后重连，一次性推送大量更新，服务端要能接住。
- **历史膨胀**：增量存储不合并，单篇文档的更新记录会无限增长。
- **双份解析**：客户端与服务端都要理解 XML 结构，两边的类型定义必须对齐。

### 解决方案

- 选 CRDT 作为合并层，把冲突解决放进数据结构，服务端不做语义判断。
- 正文用 `XmlFragment` 加 `XmlElement`，元信息用 `Y.Map`，不用数组硬凑结构。
- 片段名固定为 `document-store-{pageId}`，一对多场景拼两段 id。
- 在 `useEffect` 的清理函数里按 `disconnect`、`destroy`、`doc.destroy` 的顺序释放。
- 离线更新由 `provider` 自动补推，服务端按批次写入，不做逐条限流。
- 用定期合并把老更新压成快照，快照之后只保留增量。
- 类型声明放在共享包，客户端与服务端各写实现，字段名与层级由类型约束。

### 广度

覆盖合并算法、文档对象、共享类型、命名空间、连接生命周期、增量协议、服务端解析七个层面，向上承接编辑器视图，向下承接到存储与图谱。

### 深度

细节集中在五处：为什么转换函数让 OT 的天花板变低、`XmlFragment` 与三层节点的对应关系、片段名不唯一的真实症状、清理顺序为什么不能换、增量存储的历史膨胀怎么收。

### 复杂度

- **一致性复杂度**：多副本、不同顺序、离线重连三种情况下都要收敛。
- **结构复杂度**：XML 片段、块容器、行内节点三层嵌套，任一层错位都会让解析失败。
- **生命周期复杂度**：文档实例、连接、片段三者生命周期不一致。
- **成本复杂度**：增量让流量可控，但让存储与历史整理变复杂。

## API 速览

| API 或字段 | 所属 | 用途 | 关键约束 |
|---|---|---|---|
| `new Y.Doc()` | Yjs | 创建协同文档对象 | 一页一实例 |
| `doc.getXmlFragment(name)` | Yjs | 取出 XML 片段 | 名字不存在时自动创建 |
| `doc.getMap(name)` | Yjs | 取出共享键值表 | 适合元信息 |
| `doc.getArray(name)` | Yjs | 取出共享数组 | 有序但无行内合并 |
| `doc.getText(name)` | Yjs | 取出共享文本 | 纯文本场景 |
| `Y.XmlElement` | Yjs | 表达一个块节点 | 需与 schema 对齐 |
| `Y.XmlText` | Yjs | 表达行内文本 | 支持格式标记 |
| `WebsocketProvider` | y-websocket | 建立 WebSocket 连接 | 参数含地址、房间、doc |
| `provider.disconnect()` | y-websocket | 停止收发 | 切页时必须调用 |
| `provider.destroy()` | y-websocket | 释放内部状态 | 在 disconnect 之后 |
| `doc.on('update')` | Yjs | 监听更新 | 回调拿到 `Uint8Array`，本地与远端更新都触发 |
| `Collaboration` 扩展 | Tiptap | 把文档绑定到编辑器 | 需传 doc 与字段名 |
| `Y.IndexeddbPersistence` | y-indexeddb | 本地持久化 | 刷新后内容仍在 |

## Demo 简单示例

一个最小可跑的双端协同，只同步一段 XML 正文。

```typescript
// 客户端：建文档、连服务、取片段
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const pageId = 'page-1001';
const doc = new Y.Doc();
const provider = new WebsocketProvider('ws://localhost:8082/doc-yjs', pageId, doc);
const fragment = doc.getXmlFragment(`document-store-${pageId}`);

// 按 blockGroup > blockContainer > 具体块 的三层结构写入一个段落
const paragraph = new Y.XmlElement('paragraph');
paragraph.insert(0, [new Y.XmlText('第一段内容')]);
const blockContainer = new Y.XmlElement('blockContainer');
blockContainer.insert(0, [paragraph]);
const blockGroup = new Y.XmlElement('blockGroup');
blockGroup.insert(0, [blockContainer]);
fragment.insert(0, [blockGroup]);

// 观察本地与远端更新
doc.on('update', (update: Uint8Array, origin) => {
    console.log('收到更新，字节数', update.byteLength);
});
```

```typescript
// 编辑器绑定
import { Collaboration } from '@tiptap/extension-collaboration';

const editor = createEditor({
    extensions: [
        Collaboration.configure({
            document: doc,
            field: `document-store-${pageId}`,
        }),
    ],
});
```

```typescript
// 服务端：取片段并转 JSON
const fragment = sharedDoc.getXmlFragment(`document-store-${pageId}`);
const json = xmlToJson(fragment.toString());
console.log(json.elements?.[0]?.name); // blockGroup
```

### 运行说明

1. 启动协同网关，监听 8082，路径 `/doc-yjs`。
2. 打开两个浏览器窗口访问同一 `pageId`。
3. 在任一窗口输入文字，另一窗口应在百毫秒内出现同样内容。
4. 在服务端打印 `json`，确认能取到 `blockGroup` 与 `blockContainer`。

### 代码说明

- `fragment.insert(0, [blockGroup])` 的第二个参数是数组，一次可以插多个节点，只产生一次更新。
- `Collaboration.configure` 里的 `field` 必须与 `getXmlFragment` 的名字一致，否则编辑器绑到空片段。
- 服务端不需要 Tiptap，只需要 Yjs 与解析函数。
- `doc.on('update')` 的回调在本地与远端更新时都会触发，用它观察体量最方便；`provider` 本身没有 `update` 事件，那是 `Y.Doc` 的事件。

### 技术点总结

三段代码对应三个契约：客户端只写共享类型、编辑器通过字段名绑定、服务端通过片段名取数。三个名字必须完全一致，这是协同层最容易出错的地方。

## 面试考点精讲

### 题目一：文档协同为什么选 CRDT 而不是 OT

**【标准答案】**

> OT 的转换函数随操作种类平方级增长，CRDT 把合并能力放进数据结构，业务侧只负责写入。

① **复杂度分布**：OT 要为每两种操作的组合写转换规则，插入、删除、改格式、移动块、调表格行列，组合数很快失控。CRDT 的数据结构自带合并规则，新增操作不需要新增转换。

② **服务端职责**：OT 要求服务端理解操作语义并串行化，服务端成为有状态的中心。CRDT 的服务端只转发与存储，扩容时不需要迁移状态机。

③ **离线能力**：CRDT 允许离线编辑后合并，OT 通常要求在线串行。文档场景里弱网与切页很常见，离线能力直接决定体验。

④ **代价**：CRDT 的存储体积明显更大，每个字符都带标识。这个代价换来的是合并正确性与服务端简化，所以选它而不是 OT。

**【机制串联】**

本地编辑 → 生成带因果标识的更新 → 通过 provider 广播 → 各端按标识排序应用 → 任意顺序收敛到同一状态 → 服务端只存增量。

**【场景延伸】**

- 如果是表格公式这类强顺序计算，CRDT 未必合适，因为公式依赖确定的求值顺序。答：计算归计算，单元格内容仍可用 CRDT，两层分开。
- 如果团队已有 OT 基础设施，迁移成本要算清楚，历史操作日志无法直接转成 CRDT 更新。答：增量存储不兼容，通常只能在新文档上切换。

**【追问】**

- CRDT 会不会合出语义错误的结果？答：不会出现结构冲突，但可能合出「两个人都觉得自己赢了」的语义，需要在产品层做提示。
- 服务端完全不理解内容，会不会影响权限校验？答：会，权限必须在网关层按连接身份做，而不是解析内容后再判断。

**【易错】** 把 CRDT 说成「没有冲突」。冲突仍然存在，只是被数据结构自动消解，不需要人工介入。

### 题目二：正文为什么用 `XmlFragment` 而不是 `Y.Array`

**【标准答案】**

> 正文是「块按顺序组成、块内还有行内格式」的两层结构，XML 片段天然表达这两层，数组只能表达第一层。

① **结构匹配**：`XmlFragment` 下面是 `XmlElement`，元素内部可以是 `XmlText`。这正好对应 blockGroup、blockContainer、段落文本三层，映射到编辑器节点时不需要转换表。

② **行内合并**：`XmlText` 自带字符级的合并能力，两个人同时在同一段里加字，能合出正确结果。`Y.Array` 的元素是原子，段内的合并要自己实现。

③ **属性承载**：`XmlElement` 可以带属性，块的 id、props 直接挂在元素上。用数组的话，属性要塞进元素对象的字段里，序列化与解析都要多一层约定。

④ **代价**：XML 片段的读取不如数组直观，遍历要递归。这个代价换来的是与编辑器 schema 的结构对齐，所以选 XML 而不选数组。

**【机制串联】**

`Y.Doc` → `getXmlFragment(name)` → `XmlElement` 表示块 → `XmlText` 表示行内 → 序列化为 XML 字符串 → `xmlToJson` 得到可遍历结构。

**【场景延伸】**

- 如果只想协同一个纯文本备注字段，用 `Y.Text` 就够，不必上 XML。答：结构复杂度要与内容复杂度匹配。
- 如果块的数量极大（上万块），XML 片段的整树遍历会有成本，需要按块做懒解析。答：解析按需下沉，不要每次全量转 JSON。

**【追问】**

- `XmlElement` 与 `XmlFragment` 的差别是什么？答：Fragment 是容器，没有标签名；Element 有标签名，对应一个具体块。
- 属性能不能存对象？答：只能存字符串，对象要先序列化，读取时再解析。

**【易错】** 认为 XML 片段就是存 HTML。它存的是结构，标签名由 schema 决定，与 HTML 标签没有必然关系。

### 题目三：为什么切换页面时必须显式断开 provider

**【标准答案】**

> `provider` 的生命周期不由路由管理，不断开就会继续向旧房间收发更新，连接数只增不减。

① **后台写入**：`provider` 持有旧页面的 `Y.Doc`，用户切走后本地仍可能有更新事件，这些更新会继续推到旧房间，表现为「没打开的文档被改了」。

② **连接泄漏**：每次进页面建一条 WebSocket，离开不断开就累积。切十次十条，服务端连接池先满，客户端随后耗尽文件描述符。

③ **销毁顺序**：先 `disconnect` 停止收发，再 `destroy` 释放内部状态，最后 `doc.destroy`。顺序反了会在销毁过程中触发对已释放文档的读取。

④ **取舍**：也可以让 `provider` 常驻并复用连接，靠切换房间名实现，但房间切换本身要清理状态，复杂度更高。按页面建连按页面销毁更简单，所以选显式断开。

**【机制串联】**

路由变化 → effect 清理函数执行 → `provider.disconnect()` → `provider.destroy()` → `doc.destroy()` → 下次进入重新建连 → 服务端把期间更新推下来。

**【场景延伸】**

- 如果用户频繁在两个页面间来回切，可以加一层短时缓存，延迟几秒再断开。答：缓存要设上限，否则等于没断。
- 如果要做「多标签页同时打开同一文档」，每个标签页各建一条连接，靠 CRDT 合并，不需要共享连接。答：连接独立，数据收敛由算法保证。

**【追问】**

- 不断开会先在哪暴露？答：通常是服务端连接数告警，前端表现为切页后偶发内容错乱。
- `destroy` 与 `disconnect` 能不能只调一个？答：只 disconnect 会留下监听器与定时器，只 destroy 不保证优雅关闭，两个都要。

**【易错】** 以为组件卸载时框架会自动清理。`provider` 是普通对象，不在 React 的清理范围内。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `Y.Doc` | 协同文档对象 | [Yjs · Doc](https://docs.yjs.dev/api/document-updates) |
| `Y.XmlFragment` | XML 片段容器 | [Yjs · XmlFragment](https://docs.yjs.dev/api/shared-types/y.xmlfragment) |
| `Y.XmlElement` | XML 元素 | [Yjs · XmlElement](https://docs.yjs.dev/api/shared-types/y.xmlelement) |
| `Y.Map` | 共享键值表 | [Yjs · Map](https://docs.yjs.dev/api/shared-types/y.map) |
| `Y.Array` | 共享数组 | [Yjs · Array](https://docs.yjs.dev/api/shared-types/y.array) |
| `Uint8Array` | 二进制更新载体 | [MDN · Uint8Array](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `y-websocket` | WebSocket provider | [y-websocket](https://github.com/yjs/y-websocket) |
| `y-indexeddb` | 浏览器本地持久化 | [y-indexeddb](https://github.com/yjs/y-indexeddb) |
| `@tiptap/extension-collaboration` | 编辑器与 Y.Doc 绑定 | [Tiptap · Collaboration](https://tiptap.dev/docs/editor/extensions/functionality/collaboration) |
| CRDT 论文与实现索引 | 算法原始资料 | [CRDT](https://crdt.tech/) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| Chrome DevTools Network | 观察 WS 帧与更新体量 | [DevTools · Network](https://developer.chrome.com/docs/devtools/network) |
| Yjs DevTools | 查看共享类型树 | [Yjs · DevTools](https://docs.yjs.dev/tools/devtools) |
| `doc.toJSON()` | 校验本地结构 | [Yjs · Doc](https://docs.yjs.dev/api/document-updates) |

## 总结

这一层的价值在于把「冲突怎么办」这个问题从业务代码里彻底拿走。

- **算法取舍**：OT 的服务端要理解语义，CRDT 的数据结构自带合并，文档场景选后者。
- **Y.Doc**：一篇文档一个实例，所有可协同内容挂在它的共享类型表上。
- **初始化三步**：建 doc、建 provider、取 fragment，顺序不能换。
- **六种类型**：正文用 XML 系列，元信息用 Map，纯文本用 Text，别用数组硬凑结构。
- **三层对应**：Fragment、Element、Text 对应 blockGroup、blockContainer、行内内容。
- **命名唯一**：`document-store-{pageId}`，一对多场景拼两段 id，事后改名等于迁移全部历史数据。
- **生命周期**：切页必须 `disconnect`、`destroy`、`doc.destroy`，顺序不可交换。
- **增量语义**：同步的是几十字节的二进制更新，不是整篇文档，这是服务端能扛住的前提。
- **历史膨胀**：增量存储必须配快照合并，否则单篇文档的更新表会无限增长。
- **服务端解析**：拿到的是 XML，要转 JSON 才能做索引、图谱与导出。
- **传输选型**：文档要持久化，选 WebSocket；WebRTC 适合光标这类过程数据。
