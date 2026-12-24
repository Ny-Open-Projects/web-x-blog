# 深入前端: 飞书文档-awareness 协议与光标头像同步

## 纲要

- **问题背景**：正文靠 CRDT 收敛，但「谁在线、光标在哪」不属于文档内容，不能混进去
- **两条通道**：`messageSync` 管文档，`messageAwareness` 管状态，服务端按消息类型分流
- **awareness 是协议**：`y-protocols` 提供的基础协议，不是某个库的私有方法
- **状态里放什么**：用户名、颜色、光标位置、任意与文档无关的临时数据
- **clientID**：来自 Y.Doc 的标识，头像列表的 key 就是它
- **前端接线**：`user`、`render`、`remoteUsers` 三件套怎么配
- **变更监听**：`getStates()` 拿全量快照，再翻译成 React 状态
- **默认光标的样子**：只有一个名字标签，为什么必须自定义
- **自定义光标**：一个 span 加一个 img，定位靠坐标换算
- **服务端三件事**：应用更新、修改自身、移除离开者
- **新连接补发**：`size` 大于零时为什么要额外再发一次
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

协同编辑里有两类数据，混在一起会出大问题。

第一类是文档内容：文字、块、属性。它必须持久化，刷新之后还在，关掉浏览器再打开也在。

第二类是用户状态：谁在线、光标在第几段第几个字、选中的是哪一段、头像是什么颜色。它是临时的，人走了就该消失，而且绝不能写进文档。

CRDT 解决的是第一类。第二类走的是另一套协议，叫 awareness。

两条通道的分流：

```mermaid
flowchart TB
    subgraph 客户端
        D[Y.Doc 文档]
        A[awareness 状态]
        P[WebsocketProvider]
        D --> P
        A --> P
    end
    P -->|二进制消息| G[协同网关]
    G --> C{decode 首字节}
    C -->|messageSync| S1[写入共享 doc]
    C -->|messageAwareness| S2[应用到 awareness]
    S1 --> DB[(PostgreSQL 增量)]
    S2 -.不落库.-> M[内存态]
    S1 --> B[广播给其他连接]
    S2 --> B
```

图里那条指向存储的实线与指向内存的虚线是全部差别：文档要落库，状态只活在内存里。

## 两条通道：文档与状态

服务端在消息处理函数里做的第一件事是分流。

```typescript
// packages/server/src/doc/handler.ts（节选）
switch (messageType) {
    case messageSync:
        // 文档更新，写入共享 doc 并广播
        applyDocUpdate(sharedDoc, payload);
        break;
    case messageAwareness:
        // 用户状态，应用到 awareness 并广播
        applyAwarenessUpdate(awareness, payload, conn);
        break;
}
```

| 对比项 | `messageSync` | `messageAwareness` |
|---|---|---|
| 承载内容 | 文档结构与文本更新 | 用户、光标、选区、自定义状态 |
| 是否持久化 | 是，增量落库 | 否，进程内存 |
| 断线后行为 | 补齐期间错过的更新 | 状态随连接消失 |
| 冲突处理 | CRDT 合并 | 按 clientID 归属、按递增 clock 覆盖，旧 clock 被忽略 |
| 数据规模 | 随文档增长 | 随在线人数增长 |

分流的价值在于「互不干扰」。如果状态混进文档，会出现三个后果：文档体积被光标坐标撑大、离线重连后看到一堆已离线用户的光标、导出文档时把别人的光标位置也导出去。

这里有一条常见误解：以为光标位置也是「文档的一部分」，所以应该走 CRDT。事实相反，光标是每毫秒都在变的高频数据，走 CRDT 会产生海量更新，而且这些更新毫无持久化价值。

## awareness 是一个协议，不是一个方法

第一次接触时很容易把 `awareness` 当成某个库提供的方法，调用一下就完事。它不是。

它是 `y-protocols` 里定义的一套基础协议，规定了三件事：状态怎么编码、更新怎么应用、用户离开怎么通知。任何协同产品只要涉及「光标与在线状态」，都可以复用这套协议，与具体编辑器无关。

### 协议解决了什么

**第一，状态的归属。** 每个客户端有自己的 clientID，状态按 clientID 分组。A 的光标与 B 的光标互不覆盖，因为它们在不同的 key 下。

**第二，状态的时效。** 协议定义了两种清理语义：客户端离开前把自身状态置为 `null` 并广播；状态超过 30 秒（`outdatedTimeout`）没有刷新会被移除。但 WebSocket 断开协议本身感知不到，要做到「离开即消失」，必须由连接断开处显式调用 `removeAwarenessStates` 移除该 clientID 的状态并广播。

**第三，状态的全量快照。** 新连接进来时，需要知道当前所有在线用户的状态。协议提供 `getStates()` 拿全量快照，而不是让新连接去追历史更新。

这三点合起来，才让「打开第二个窗口立刻看到第一个窗口的头像」这件事变成默认行为。

### 状态不落库的理由

`awareness` 里的数据从来不写数据库。原因很直接：它描述的是「此刻」，而不是「曾经」。

如果把光标位置落库，恢复时会读到一堆过期的坐标，而这些坐标对应的文本可能已经被改过，把光标放回去只会定位到错误的位置。

用户信息（名字、颜色）确实需要持久化，但它属于用户表，不属于 awareness。awareness 里那份只是缓存，用来避免每次光标移动都查一次用户表。

## 状态里存什么

`awareness` 的状态是一个键值表，按 clientID 分组。每个 clientID 下可以放任意字段。

| 字段 | 内容 | 更新频率 | 备注 |
|---|---|---|---|
| `user` | 名字、颜色 | 进页面时一次 | 展示用，来自用户表 |
| `cursor` | 光标锚点与焦点 | 每次选区变化 | 高频，需节流 |
| `selection` | 选中区间 | 拖选时 | 与 cursor 同源 |
| 自定义字段 | 正在输入、正在上传 | 按需 | 任意业务状态 |

`user` 的默认渲染只读取两个字段：`name` 与 `color`。这两个字段决定了默认光标的显示：标签文字用 `name`，光标颜色用 `color`。`user` 本身可以携带任意字段，比如 `avatar`，默认渲染不认识它，但自定义渲染可以用。

字段设计要注意一点：能放进去的东西很多，但每加一个字段都会增加每次状态广播的体量。光标这种高频数据已经在几十字节量级，再加一个长字符串就会明显变重。

### clientID 的语义

clientID 来自 Y.Doc：Doc 创建时随机生成一个数字，在整个 Doc 生命周期内保持不变，awareness 直接复用 `doc.clientID`。它不携带任何用户信息。

头像列表的 key 用它，而不是用用户 id。原因是同一个人可能开两个窗口，两个窗口各自持有独立的 Y.Doc，是两个独立的编辑位置，必须分别显示。用用户 id 做 key，两个窗口的头像会互相覆盖。

这个设计带来一个副作用：刷新页面会新建 Y.Doc，clientID 随之改变，头像会先消失再出现。这不是 bug，是「Doc 即身份」的直接结果。

## 前端接线：三件套

前端的协同配置由三部分组成，缺一件就有功能缺失。

```typescript
// apps/web/src/doc/collab.ts（节选）
const provider = new WebsocketProvider(url, pageId, doc);

const collaboration = Collaboration.configure({
    document: doc,
    field: `document-store-${pageId}`,
});

const cursor = CollaborationCaret.configure({
    provider,
    user: {
        name: currentUser.name,
        color: hashColor(currentUser.id),
    },
    render: renderAvatarCursor,
});
```

**`provider` 决定连接。** 去掉它，正文与状态全部拿不到。

**`field` 决定文档绑到哪一段片段。** 去掉它或写错名字，编辑器绑到空片段，页面一片空白。

**`user` 决定本地身份。** 去掉它，别人的光标上没有名字，只有一个默认标签。

**`render` 决定光标长什么样。** 去掉它，用的是库的默认渲染，只有一个名字标签。

四者的依赖关系是链式的：没有 provider 就没有 awareness，没有 awareness 就没有远端用户，没有远端用户就没什么可渲染。

### 变更监听与状态翻译

光标与头像的更新不是靠轮询，靠事件。

```typescript
// apps/web/src/doc/useRemoteUsers.ts（节选）
useEffect(() => {
    const awareness = provider.awareness;

    const sync = () => {
        const states = awareness.getStates();
        const users = Array.from(states.entries()).map(([clientId, state]) => ({
            clientId,
            name: state.user?.name ?? '匿名',
            color: state.user?.color ?? '#999999',
        }));
        setRemoteUsers(users);
    };

    awareness.on('change', sync);
    sync();

    return () => awareness.off('change', sync);
}, [provider]);
```

三个细节值得说。

**`getStates()` 返回的是 Map。** 它的 key 是 clientID，value 是那个连接的全部状态。要展示头像，需要把它转成数组。直接 `JSON.stringify` 一个 Map 会得到 `{}`，这是最常见的调试陷阱。

**首次渲染要先同步一次。** 事件只在变化时触发，页面刚打开时没有变化事件，不主动调一次 `sync`，头像列表会是空的。

**必须 `off`。** 订阅不注销，切页之后旧组件的 `setState` 会在已卸载的组件上执行，React 会警告，内存也会留住整个 provider。

### 为什么头像走 React 状态

头像列表可以直接操作 DOM 插进去，性能更好，但项目选择了走状态。

理由是「谁在线」这件事有多个消费者：右上角的头像列表、段落左侧的协作者标记、行内光标、以及可能的「正在编辑此段」提示。四处各自操作 DOM，会出现「一个人走了，三处消失一处残留」。

统一进一个 React 状态，四处都从这个状态派生，一致性由渲染保证。代价是每次光标移动都会触发一次状态更新，所以状态里只放「用户列表」，不放光标坐标。光标坐标由 `render` 直接消费，不经过 React。

这个切分很关键：**低频数据进状态，高频数据走渲染回调**。

## 自定义光标渲染

默认光标是什么样子？只有一个名字标签，没有头像。

这个默认实现来自库的设计取舍：它不知道你的产品有没有头像，所以只给最基本的形态。项目要的是「头像加名字」的飞书风格，必须自己写。

```typescript
// apps/web/src/doc/renderAvatarCursor.ts（节选）
export const renderAvatarCursor = (user: { name: string; color: string }) => {
    const wrapper = document.createElement('span');
    wrapper.className = 'collab-cursor';

    const avatar = document.createElement('img');
    avatar.src = buildAvatarUrl(user.name);
    avatar.className = 'collab-cursor-avatar';

    const label = document.createElement('span');
    label.className = 'collab-cursor-label';
    label.textContent = user.name;
    label.style.backgroundColor = user.color;

    wrapper.append(avatar, label);
    return wrapper;
};
```

这段代码只做结构，不做定位。定位由库负责，它知道光标在文档里的坐标，会把返回的元素放到正确位置。

### 三个容易踩的点

**第一，返回的元素必须是一个。** 返回多个节点或返回数组，定位会失效。所有内容包在一个 span 里。

**第二，不要给根元素设 `position: absolute`。** 库会给它加定位，自己再加一层会覆盖掉，表现是光标堆在页面左上角。

**第三，头像加载失败要有兜底。** `img` 的 `src` 依赖外部服务，失败时是一个破图标。做法是监听 `error` 事件替换成文字首字母，或者在 CSS 里给一个背景色打底。

### 颜色怎么来

`color` 是写进 awareness 的字段，不是从头像里取的。生成方式是「用用户 id 做一次哈希，映射到固定色板」，保证同一个人在不同设备、不同会话里颜色一致。

不要用随机色。随机色会导致用户每次刷新都换颜色，协作时会误以为是不同的人。

## 服务端：三件事

服务端的 awareness 处理只有三个动作，但每个都有对应的坑。

**应用远端更新。** 收到 `messageAwareness` 时调用 `applyAwarenessUpdate`，把其他客户端的状态合并进来。

**修改自身状态。** 服务端也可能有状态，比如「这篇文档正在被导出」。这类状态用 `setLocalState` 或 `setLocalStateField` 写入，不能直接改内部表。

**移除离开者。** 连接断开时把该 clientID 的状态移除，并广播。这一步如果漏了，其他客户端会一直显示一个已经离线的人。

### 新连接补发

有一个容易忽略的细节：新连接建立时，服务端需要把当前所有在线状态发给它。

```typescript
// packages/server/src/doc/awareness.ts（节选）
if (awareness.getStates().size > 0) {
    // 新连接需要一次全量，否则看不到已在线的用户
    sendFullAwarenessState(conn, awareness);
}
```

不做这一步，会看到「第二个人进来时看不到第一个人，必须等第一个人动一下光标才出现」。因为常规广播只在状态变化时触发，而第一个人的状态在第二个人进来之前就已经确定了，不会再变。

`size > 0` 这个判断是为了避免空状态也发一次。在线人数为零时发一个空包，客户端会执行一次无意义的清空。

## 项目难点与解决方案

### 核心难点

- **通道混淆**：把光标状态写进文档，导致文档膨胀且导出异常。
- **快照陷阱**：`getStates()` 返回 Map，直接序列化得到空对象。
- **首次为空**：只监听变化事件，页面刚打开时列表为空。
- **订阅泄漏**：不注销监听，切页后旧组件仍在更新状态。
- **高频更新**：光标每次移动都广播，不节流会打满上行带宽。
- **定位冲突**：自定义光标根元素自带定位，覆盖库的定位后堆到左上角。
- **离线残影**：断线不清理状态，其他端一直显示已离线用户。

### 解决方案

- 文档与状态走两条消息通道，状态只进内存，不落库。
- 用 `Array.from(states.entries())` 转数组，不用 `JSON.stringify` 直接转 Map。
- 订阅后立刻手动同步一次，再监听变化。
- 清理函数里调用 `off`，与 `on` 成对出现。
- 光标坐标在协议层节流，React 状态只放用户列表，不放坐标。
- 自定义光标只产出结构，定位交给库，根元素不写 `position`。
- 连接断开时移除该 clientID 的状态并广播，新连接进来补发全量。

### 广度

覆盖协议语义、状态设计、前端接线、事件订阅、光标渲染、服务端三个动作六个层面，向上承接协作者 UI，向下承接到 WebSocket 消息分流。

### 深度

细节集中在五处：为什么状态不能落库、clientID 与用户 id 的分工、`getStates()` 的 Map 陷阱、首次同步与变化监听的配合、新连接补发的必要性。

### 复杂度

- **时序复杂度**：连接建立、状态广播、快照补发、断开清理四个时刻交错。
- **状态复杂度**：本地状态、远端状态、React 状态三份，靠事件对齐。
- **渲染复杂度**：光标定位由库算，内容由业务画，两边共用同一个 DOM 节点。
- **一致性复杂度**：同一用户多连接、同一连接多状态，key 的粒度决定显示是否正确。

## API 速览

| API 或字段 | 所属 | 用途 | 关键约束 |
|---|---|---|---|
| `provider.awareness` | y-websocket | 访问状态容器 | 与 provider 同生命周期 |
| `awareness.getStates()` | y-protocols | 取全量状态快照 | 返回 Map |
| `awareness.on('change')` | y-protocols | 监听状态变化 | 需配 `off` |
| `applyAwarenessUpdate` | y-protocols | 应用远端更新 | 服务端调用 |
| `setLocalStateField` / `setLocalState` | y-protocols | 修改自身状态 | 不直接改内部表 |
| `remove` | y-protocols | 移除离开者 | 断线时调用 |
| `messageSync` | 协议常量 | 文档消息类型 | 走 CRDT |
| `messageAwareness` | 协议常量 | 状态消息类型 | 不落库 |
| `user.name` | 配置 | 光标标签文字 | 来自用户表 |
| `user.color` | 配置 | 光标颜色 | 需稳定哈希 |
| `render` | 配置 | 自定义光标 | 返回单个元素 |
| `clientID` | 协议 | 连接标识 | 来自 Y.Doc，Doc 生命周期内稳定 |

## Demo 简单示例

一个最小可跑的协作者列表，包含订阅、转换、渲染三段。

```typescript
// 1. 订阅状态变化并转成数组
import { useEffect, useState } from 'react';
import type { WebsocketProvider } from 'y-websocket';

export interface RemoteUser {
    clientId: number;
    name: string;
    color: string;
}

export const useRemoteUsers = (provider: WebsocketProvider) => {
    const [users, setUsers] = useState<RemoteUser[]>([]);

    useEffect(() => {
        const sync = () => {
            const states = provider.awareness.getStates();
            setUsers(
                Array.from(states.entries()).map(([clientId, state]: [number, any]) => ({
                    clientId,
                    name: state.user?.name ?? '匿名',
                    color: state.user?.color ?? '#999999',
                }))
            );
        };

        provider.awareness.on('change', sync);
        sync();
        return () => provider.awareness.off('change', sync);
    }, [provider]);

    return users;
};
```

```typescript
// 2. 渲染头像
export const AvatarList = ({ users }: { users: RemoteUser[] }) => (
    <ul className="avatar-list">
        {users.map((u) => (
            <li key={u.clientId} style={{ borderColor: u.color }} title={u.name}>
                {u.name.slice(0, 1)}
            </li>
        ))}
    </ul>
);
```

```typescript
// 3. 服务端补发全量状态与断线清理
import {
    Awareness,
    encodeAwarenessUpdate,
    removeAwarenessStates,
} from 'y-protocols/awareness';

interface CollabConnection {
    clientId: number;
    send: (data: Uint8Array) => void;
    on: (event: 'close', cb: () => void) => void;
}

// 把当前全部在线状态编码成一条 update，单播给新连接
const sendFullAwarenessState = (conn: CollabConnection, awareness: Awareness) => {
    conn.send(encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()]));
};

const onConnection = (conn: CollabConnection, awareness: Awareness) => {
    if (awareness.getStates().size > 0) {
        sendFullAwarenessState(conn, awareness);
    }
    conn.on('close', () => {
        removeAwarenessStates(awareness, [conn.clientId], 'disconnect');
    });
};
```

### 运行说明

1. 两个浏览器窗口打开同一页面，各自登录不同账号。
2. 确认右上角头像列表出现两个人。
3. 关闭其中一个窗口，另一个窗口的头像应在数秒内消失。
4. 刷新页面，确认头像先清空再重新出现，颜色不变。

### 代码说明

- `Array.from(states.entries())` 是唯一正确的转数组方式，`JSON.stringify(Map)` 得到空对象。
- `key` 用 `clientId`，不用用户 id，否则同一用户的两个窗口会互相覆盖。
- `sync()` 在订阅后立刻执行一次，解决首屏为空。
- 服务端的 `close` 处理保证离线用户的头像不会残留。

### 技术点总结

三段代码对应三个契约：状态快照要转数组、key 要按连接不按用户、断线要清理并补发。三条都做到，协作者列表才是可靠的。

## 面试考点精讲

### 题目一：光标状态为什么不能写进文档，要走 awareness

**【标准答案】**

> 光标是高频、临时、无持久化价值的数据，写进文档会让体积膨胀、历史污染、导出异常。

① **频率不同**：文档更新是秒级，光标移动是毫秒级。走 CRDT 意味着每毫秒产生一条更新，一天下来更新表会膨胀到无法整理。

② **生命周期不同**：文档要永久保存，光标只在这一秒有意义。落库后恢复出来的坐标对应的文本可能已经不存在，恢复光标等于恢复错误。

③ **语义不同**：文档是共享的客观内容，光标是某个连接的私有状态。混在一起会让「导出文档」这种操作把别人的光标也导进去。

④ **取舍**：也可以把光标塞进文档的一个特殊属性里，省掉一套协议。代价是每次移动都要走 CRDT 合并与落库，所以选 awareness。

**【机制串联】**

本地选区变化 → 写入 awareness 状态 → 编码为 `messageAwareness` → 服务端应用并广播 → 其他端渲染远端光标 → 连接断开时移除该状态。

**【场景延伸】**

- 如果产品要「显示某人历史光标轨迹」，这属于分析数据，应单独打点上报，不走 awareness。答：轨迹是日志，状态是实时显示，两条链路。
- 如果要「锁定某段正在被他人编辑」，可以把锁状态放进 awareness，因为锁的有效期与在线状态一致。答：与连接同生命周期的东西都可以放。

**【追问】**

- awareness 的数据真的完全不落库吗？答：协议层不落库，但用户可以单独把「最近活跃」写入业务表。
- 光标高频更新会不会打满带宽？答：会，必须在协议层或业务层做节流，通常按几十毫秒合并一次。

**【易错】** 认为 awareness 是某个库的私有 API。它是 `y-protocols` 定义的基础协议，可以脱离具体编辑器使用。

### 题目二：`getStates()` 拿到 Map，直接序列化为什么是空对象

**【标准答案】**

> `Map` 不是普通对象，`JSON.stringify` 只序列化自有可枚举属性，Map 的键值存在内部槽里，结果为 `{}`。

① **数据结构**：`getStates()` 返回 `Map<number, State>`，键是 clientID。Map 的 `size` 与 `entries()` 才是读取入口，属性访问拿不到内容。

② **序列化行为**：`JSON.stringify` 按自有可枚举属性遍历，Map 实例没有这样的属性，所以输出 `{}`，不报错，静默为空。

③ **正确写法**：`Array.from(states.entries())` 或 `[...states]` 先转数组，再映射成需要的形状。需要 JSON 时用 `Object.fromEntries(states)`。

④ **取舍**：也可以让服务端直接下发数组，省掉前端转换。但那会丢掉 Map 按 clientID 快速查找的能力，光标渲染时需要按 id 定位到具体用户，所以保留 Map。

**【机制串联】**

`awareness.getStates()` → 返回 Map → `entries()` 迭代 → 转数组 → 映射成 `{ clientId, name, color }` → 放进 React 状态 → 渲染列表。

**【场景延伸】**

- 如果要在控制台快速看状态，用 `Object.fromEntries(awareness.getStates())` 再打印。答：先转普通对象，可读性最好。
- 如果状态里嵌套了 Yjs 类型，序列化会失败或丢内容，需要逐字段取值。答：只取基本类型字段，不整个序列化。

**【追问】**

- 为什么不是返回数组？答：数组查找是线性的，光标渲染要按 clientID 频繁定位，Map 更合适。
- Map 转对象时 clientID 会变成字符串吗？答：会，对象的键只能是字符串，后续比较要注意类型。

**【易错】** 以为空对象是「没有在线用户」。真实情况可能是有人在线，只是序列化方式错了。

### 题目三：新连接进来为什么要补发一次全量状态

**【标准答案】**

> 常规广播只在状态变化时触发，已在线的用户不会再变，新连接不补发就看不到他们。

① **触发条件**：状态广播由变化驱动。用户 A 进来时广播一次，之后不动光标就不再广播。用户 B 后进来，收不到 A 的那次历史广播。

② **补发时机**：连接建立后立刻判断 `getStates().size`，大于零就把全量状态发给这个连接。这样 B 一进来就能看到 A。

③ **不加判断的代价**：在线人数为零时也发一个空包，客户端执行一次无意义的清空，表现为头像列表闪一下。

④ **取舍**：也可以让客户端主动请求全量，多一次往返。服务端主动补发少一次往返，所以选主动推。

**【机制串联】**

连接建立 → 检查 `size` → 大于零则序列化全量状态 → 单播给新连接 → 新连接应用更新 → 头像列表立即完整 → 后续靠变化事件增量更新。

**【场景延伸】**

- 如果在线人数很多，全量补发会是一个大包，可以按 clientID 分片发送。答：分片要保证同一用户的状态不被拆开。
- 如果补发失败，客户端可以退化为「等对方动一下再显示」。答：这只是兜底，不能当正常路径。

**【追问】**

- 补发与广播会不会重复？答：会，客户端应用重复更新是幂等的，不影响结果。
- 为什么用 `size > 0` 而不是判断当前连接数？答：`size` 是状态数，与连接数不一定相等，状态才是要发的内容。

**【易错】** 认为「广播是可靠的」，所以不需要补发。广播只保证发给当时在线的连接，后进来的收不到。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `Awareness` | 状态容器与协议实现 | [y-protocols · Awareness](https://github.com/yjs/y-protocols) |
| `awareness.getStates()` | 取全量状态 | [y-protocols · API](https://github.com/yjs/y-protocols/blob/master/src/awareness.js) |
| `applyAwarenessUpdate` | 应用远端更新 | [y-protocols · Awareness](https://github.com/yjs/y-protocols) |
| `removeAwarenessStates` | 移除离开者 | [y-protocols · Awareness](https://github.com/yjs/y-protocols) |
| `Map` | 状态快照的数据结构 | [MDN · Map](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Map) |
| `Array.from` | Map 转数组 | [MDN · Array.from](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/from) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `y-websocket` | provider 与 awareness 接入 | [y-websocket](https://github.com/yjs/y-websocket) |
| `@tiptap/extension-collaboration-caret` | 光标渲染配置 | [Tiptap · Collaboration Caret](https://tiptap.dev/docs/editor/extensions/functionality/collaboration-caret) |
| `@tiptap/extension-collaboration` | 文档绑定 | [Tiptap · Collaboration](https://tiptap.dev/docs/editor/extensions/functionality/collaboration) |
| `y-protocols` | awareness 与 sync 协议 | [y-protocols](https://github.com/yjs/y-protocols) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| Chrome DevTools Network | 观察 WS 消息类型与频率 | [DevTools · Network](https://developer.chrome.com/docs/devtools/network) |
| React DevTools Profiler | 确认头像列表的重渲染次数 | [React · Profiler](https://react.dev/reference/react/Profiler) |

## 总结

这一层的价值在于把「谁在线」从文档里拆出来，用一套独立协议承载。

- **两类数据**：文档要落库，状态只活在内存，混在一起三处出问题。
- **两条通道**：`messageSync` 与 `messageAwareness`，服务端按首字节分流。
- **协议不是方法**：awareness 由 `y-protocols` 定义，与编辑器无关，可单独复用。
- **状态字段**：`user` 默认渲染只读名字与颜色，本身可携带任意字段，每加一个都增加广播体量。
- **clientID**：来自 Y.Doc，按 Doc 不按用户；同一人两个窗口是两个光标，刷新会变是因为重建了 Doc。
- **三件套**：provider、user、render，缺一件就少一层能力。
- **Map 陷阱**：`getStates()` 返回 Map，必须转数组，直接序列化得到空对象。
- **首次为空**：订阅后立刻同步一次，再等变化事件。
- **清理成对**：`on` 必有 `off`，否则切页后旧组件仍在更新状态。
- **渲染切分**：低频用户列表进 React 状态，高频光标坐标走渲染回调。
- **补发全量**：新连接靠 `size > 0` 判断，补发一次，否则看不到已在线的用户。
- **断线清理**：不移除状态，其他端会一直显示离线用户的残影。
