# 深入前端: 飞书文档-WebSocket 网关的适配与文档连接管理

## 纲要

- **问题背景**：协同协议已经定好，服务端要有一个能接住 `y-websocket` 客户端的入口
- **默认不等于合适**：Nest 的 Gateway 默认走 socket.io，而 `y-websocket` 只认裸 WebSocket
- **换适配器**：`useWebSocketAdapter` 加 `WsAdapter`，一行代码改掉底层协议
- **网关的 path**：只配路径不配端口，端口跟 HTTP 服务共用
- **三个生命周期**：`onGatewayConnection`、`onGatewayDisconnect`、`onModuleInit`
- **升级动作**：鉴权通过之后，把裸连接交给 `setupWSConnection`
- **连接池**：同一文档的连接放在一个 `Set` 里，重复连接要先关旧的
- **消息分流**：首字节 0 是文档同步，1 是 awareness，2 是鉴权，3 是查询 awareness，4 及以上才是自定义
- **二进制传输**：帧里是 `ArrayBuffer`，不是 JSON，解码要用 VarInt
- **心跳**：为什么 TCP 断开感知不到，必须自己 ping
- **联调**：前端地址与网关 path 必须严格对应，用 ApiFox 确认升级成功与二进制同步帧
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

客户端侧已经用 `Y.Doc` 与 provider 建立协同，这一篇讲另一端：服务端拿什么接。

`y-websocket` 的客户端很挑。它发的是裸 WebSocket 帧，帧里是二进制协议，不理解 socket.io 的 envelope，也不理解任何自定义的握手格式。所以服务端不能用框架默认的那套 WebSocket 实现，必须换成裸的那一套。

连接从建立到销毁的完整路径：

```mermaid
sequenceDiagram
    participant C as 客户端
    participant G as 网关
    participant D as 共享文档池
    participant P as 持久化

    C->>G: WS 握手 /doc-yjs
    G->>G: handleConnection 鉴权
    G->>D: getYDoc(docName)
    alt 文档不存在
        D->>P: 从增量记录恢复
        P-->>D: 历史更新
    end
    D-->>G: 返回 Y.Doc 实例
    G->>D: 把连接放进 conns
    G->>G: setupWSConnection
    loop 心跳
        G->>C: ping
        C-->>G: pong
    end
    C->>G: 二进制消息
    G->>D: 按类型分流写入
    C->>G: 关闭
    G->>D: 从 conns 移除
```

图里 `getYDoc` 那一步是幂等的：文档已经在内存里就直接返回，不在才去存储层恢复。

## Nest 默认是 socket.io，为什么要换

Nest 的 `@WebSocketGateway` 默认绑定 `platform-socket.io`。这套实现有自己的协议：连接时先走 HTTP 轮询，再升级到 WebSocket，帧里包着事件名与 JSON 载荷。

对业务应用来说这套东西很好用，有房间、有命名空间、有断线重连。但协同协议用不上，也接不上。

| 维度 | socket.io | 裸 ws |
|---|---|---|
| 协议 | 自有 envelope | 标准 WebSocket 帧 |
| 载荷 | 事件名加 JSON | 任意二进制 |
| 与 `y-websocket` 兼容 | 不兼容 | 原生兼容 |
| 房间 | 内置 | 自己按文档分组 |
| 断线重连 | 内置 | 客户端 provider 负责 |

关键在第三行。`y-websocket` 的客户端在连上之后立刻发一段二进制同步消息，socket.io 的服务端会把它当成非法帧直接断开。所以只要用协同协议，就必须换底层。

### 换适配器只要一行

```typescript
// packages/server/src/main.ts（节选）
import { WsAdapter } from '@nestjs/platform-ws';

const app = await NestFactory.create(AppModule);
app.useWebSocketAdapter(new WsAdapter(app));
await app.listen(8082);
```

`WsAdapter` 做两件事：把框架的 Gateway 抽象映射到 `ws` 库，以及把网关的 path 注册到 HTTP 服务的 upgrade 事件上。

换完之后，`@WebSocketGateway` 的装饰器写法不变，但底层行为完全变了：不再有事件名，收到的每一条消息都是一个 `MessageEvent`，`data` 是 `ArrayBuffer` 或字符串。

这个改动是全局的。项目里如果还有别的用 socket.io 的网关，会一起受影响，所以改造前要确认没有存量依赖。项目里只有协同一个网关，改起来干净。

## 网关三件套：连接、断开、模块初始化

网关类只实现三个钩子，没有别的。

```typescript
// packages/server/src/modules/doc-yjs/doc-yjs.gateway.ts（节选）
@WebSocketGateway({ path: 'doc-yjs' })
export class DocYjsGateway
    implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit
{
    constructor(private readonly pool: DocPool) {}

    onModuleInit() {
        // 启动定时心跳
        this.startHeartbeat();
    }

    handleConnection(conn: WebSocket, req: IncomingMessage) {
        // 鉴权通过后才允许升级
        if (!this.authenticate(req)) {
            conn.close(4401, 'unauthorized');
            return;
        }
        setupWSConnection(conn, req, { docName: this.resolveDocName(req) });
    }

    handleDisconnect(conn: WebSocket) {
        this.pool.remove(conn);
    }
}
```

**`path` 而不是 `port`。** 这一点最容易配错。网关不监听独立端口，它挂在 HTTP 服务的 upgrade 事件上，所以只声明路径。声明端口会导致客户端连不上，因为那个端口根本没有服务在听。

**`handleConnection` 是唯一入口。** 鉴权、取文档名、绑定连接，全部在这里做。鉴权失败直接 `close` 并带上业务码，不要让连接进入协同层。

**`handleDisconnect` 只做清理。** 从连接池移除、通知 awareness 移除该 clientID。不要在这里做持久化，断开时文档可能还有其他人在写。

**`onModuleInit` 启动心跳。** 定时器只建一次，放在模块初始化里，不要在每个连接里各建一个。

## 升级：把裸连接交给协同层

`setupWSConnection` 是协同库提供的函数，它把一条普通 WebSocket 连接变成协同连接。

```typescript
// packages/server/src/modules/doc-yjs/setup.ts（节选）
export const setupWSConnection = (conn: WebSocket, req: IncomingMessage, opts: Options) => {
    conn.binaryType = 'arraybuffer';

    const doc = getYDoc(opts.docName);
    doc.conns.set(conn, new Set());

    conn.on('message', (data: ArrayBuffer) => {
        const decoder = decoding.createDecoder(new Uint8Array(data));
        const messageType = decoding.readVarUint(decoder);

        switch (messageType) {
            case messageSync:
                readSyncMessage(decoder, encoder, doc, conn);
                break;
            case messageAwareness: {
                const payload = decoding.readVarUint8Array(decoder);
                applyAwarenessUpdate(awareness, payload, conn);
                break;
            }
            // 2 是 auth、3 是 queryAwareness，由协议层处理；4 及以上留给业务自定义
        }
    });

    conn.on('close', () => closeConn(doc, conn));
};
```

四步，每一步都有理由。

**第一步，设 `binaryType`。** 必须显式设成 `arraybuffer`。不设的话浏览器端可能拿到 `Blob`，服务端拿到的类型也不稳定，解码时会在第一个字节就崩。

**第二步，取文档。** `getYDoc` 先去内存池找，找不到才去持久化层恢复。这一步决定了「同一篇文档的所有连接共享同一个 `Y.Doc` 实例」这个前提。

**第三步，登记连接。** `doc.conns` 是一个 `Map`，key 是连接，value 是这个连接订阅过的 clientID 集合。后续广播时遍历它。

**第四步，绑定消息处理。** 注意这里用的是 `conn.on('message')`，不是框架的 `@SubscribeMessage`。换适配器之后，装饰器那套事件名机制已经不适用，消息必须自己解。

### 同一文档重复连接怎么处理

```typescript
// 连接池的 getYDoc（节选）
export const getYDoc = (docName: string) => {
    let doc = pool.get(docName);
    if (!doc) {
        doc = new WSSharedDoc(docName);
        pool.set(docName, doc);
        persistence?.bindState(docName, doc);
    }
    return doc;
};
```

这里没有「重复连接就关闭」的逻辑，因为同一文档多连接是正常场景：一个人开两个标签页就是两条连接。

真正需要处理的是「同一连接重复登记」。如果 `setupWSConnection` 被调用两次（比如重连时旧的没清理干净），`doc.conns` 里会出现同一个连接的旧记录。处理方式是在登记前先判断并清理：

```typescript
if (doc.conns.has(conn)) {
    doc.conns.delete(conn);
}
doc.conns.set(conn, new Set());
```

不清理的后果是广播时同一条消息发两遍，客户端收到重复更新。CRDT 对重复更新是幂等的，所以不会出错，但会浪费一倍带宽。这种「不报错但浪费」的问题最难被发现。

## 消息分流：首字节决定一切

协同协议的消息没有消息头，第一个 VarInt 就是类型。y-websocket 用掉了前四个：0 是 sync，1 是 awareness，2 是 auth（鉴权令牌下发），3 是 queryAwareness（查询当前 awareness 状态）。

| 首字节 | 常量 | 含义 | 处理方式 |
|---|---|---|---|
| 0 | `messageSync` | 文档同步 | 读 sync 消息，写入共享文档 |
| 1 | `messageAwareness` | 状态同步 | 应用到 awareness |
| 2 | `messageAuth` | 鉴权 | 走鉴权协议，校验或下发令牌 |
| 3 | `messageQueryAwareness` | 查询 awareness | 返回当前 awareness 状态 |
| 4 及以上 | 自定义 | 业务扩展 | 按约定处理 |

### 为什么用 VarInt 而不是 JSON

VarInt 是一种变长整数编码：小于 128 的值占一个字节，更大的值按 7 位一组递增。用它做类型标记，一个字节就能表达上百种消息类型。

JSON 的话，光是 `{"type":0}` 就是十个字节。协同消息本身可能只有几十字节，用一个 JSON 头会让体积翻倍。

更深一层的原因是「不需要人类可读」。协同消息的消费者只有协议实现，没有任何调试需求会依赖明文。可读性让位给体积，这是协议设计的常规取舍。

### 解码顺序不能错

```typescript
const decoder = decoding.createDecoder(new Uint8Array(data));
const messageType = decoding.readVarUint(decoder);
```

先建解码器，再读第一个 VarInt。顺序反了会直接读到错误的值。读完之后，解码器的游标停在第 N 个字节，后续的 `readSyncMessage` 从这里继续读，不需要重新定位。

这个游标机制意味着「解码器是有状态的」。同一条消息不能被两个函数并行读，必须按顺序消费。

## 心跳：为什么必须自己做

TCP 连接断开时，服务端不一定立刻知道。客户端拔网线、进程被杀、中间设备静默丢包，这三种情况都不会发 FIN，服务端看到的连接仍然是「已建立」。

结果就是：连接池里堆着一堆死连接，广播时全部写一遍，写入全部失败，每篇文档的更新都在做无用功。

### ping/pong 的做法

```typescript
// 心跳定时器（节选）
setInterval(() => {
    doc.conns.forEach((_, conn) => {
        if (conn.isAlive === false) {
            return conn.terminate();
        }
        conn.isAlive = false;
        conn.ping();
    });
}, 30000);

conn.on('pong', () => {
    conn.isAlive = true;
});
```

逻辑是一个标记位加一次探测。每三十秒把标记置为 `false` 并发一个 ping，收到 pong 就置回 `true`。下一轮检查时标记还是 `false`，说明上一轮的 ping 没回，直接终止。

三个参数需要调：间隔、超时轮数、以及是否在收到任何消息时也刷新标记。间隔太短会增加无谓流量，太长会让死连接存活过久。三十秒配合一轮超时是常见配置。

### 为什么不用应用层心跳消息

y-websocket 的消息类型表里没有内建的 `ping` 与 `pong`。要用应用层心跳，就得自己占一个消息类型编号、走完整解码流程，还要客户端配套实现。WebSocket 协议层自带 ping/pong 控制帧，不占应用层字节，不干扰消息分流，用它更合适。

代价是控制帧对某些代理不友好。如果部署在会拦截控制帧的网关后面，才需要退回应用层心跳。

## 前端对接与联调

前端只需要保证一件事：地址与 path 严格对应。

```typescript
const provider = new WebsocketProvider(
    `ws://localhost:8082/doc-yjs`,
    pageId,
    doc
);
```

服务端写 `path: 'doc-yjs'`，前端就必须连 `/doc-yjs`。少一个斜杠、多一个前缀，握手都会 404，而且浏览器控制台只报「连接失败」，不会告诉你路径不匹配。

### 用 ApiFox 验证

联调阶段最快的验证方式不是开页面，是直接发消息。

1. 新建 WebSocket 接口，地址填 `ws://localhost:8082/doc-yjs`。
2. 点连接，状态变成已连接，说明 upgrade 成功。
3. 让一个真实页面连上同一文档并输入一次，ApiFox 里应收到一帧二进制同步消息，说明协同协议通了。
4. 断开连接，服务端应打印断开日志。

第 3 步很有价值：它把「upgrade 成功」与「协同协议正常」分开验证。发文本 `ping` 是验证不了协议的——首字节会被当成消息类型 112 解析，协议里没有对应分支，也不会有人回 `pong`。如果收得到二进制同步帧但页面不同步，问题在绑定层；如果收不到，问题在网关与协议层。

### 一个常见误判

页面空白时，很多人先去查协同协议。实际上更常见的原因是 `field` 名字不匹配：编辑器绑到了一个空片段，协议完全正常，只是没有数据。

判断方法：在 Network 面板看 WS 帧。如果连接建立后有持续的二进制帧，说明协议在跑，问题在绑定；如果连接建立后一片安静，问题在网关。

## 项目难点与解决方案

### 核心难点

- **协议不兼容**：框架默认 socket.io，客户端只认裸 ws，握手阶段就失败。
- **端口与路径**：网关不监听独立端口，配了端口就连不上。
- **消息形态**：帧里是 `ArrayBuffer`，不设 `binaryType` 会拿到 Blob。
- **重复登记**：同一连接登记两次，广播发两遍，浪费带宽且难以察觉。
- **死连接堆积**：TCP 断开无感知，连接池里全是僵尸连接。
- **解码游标**：解码器有状态，顺序读错后续全部错位。
- **路径不一致**：前后端 path 差一个字符，握手 404 且报错信息模糊。

### 解决方案

- 用 `WsAdapter` 替换默认适配器，一行代码切换到裸 WebSocket。
- 网关只声明 `path`，端口由 HTTP 服务统一监听。
- 连接建立时显式设置 `binaryType = 'arraybuffer'`。
- 登记前先判断 `conns` 是否已有该连接，有则先删再建。
- 用协议层 ping/pong 加标记位做心跳，两轮未回直接终止。
- 消息按首字节分流，解码器顺序消费，不并行读同一条消息。
- 前后端 path 抽成常量，两边引用同一个值。

### 广度

覆盖适配器替换、网关生命周期、连接池、消息分流、二进制解码、心跳保活、联调验证七个层面，向上承接客户端 provider，向下承接到持久化与广播。

### 深度

细节集中在五处：为什么 socket.io 接不上 `y-websocket`、path 与 port 的区别、`binaryType` 不设的后果、重复登记为什么只浪费不出错、心跳为什么不用应用层消息。

### 复杂度

- **协议复杂度**：两层协议叠加，WebSocket 控制帧加协同二进制协议。
- **生命周期复杂度**：连接、文档、模块三个生命周期，清理顺序不同。
- **状态复杂度**：连接池、订阅表、文档实例三份状态需要一致。
- **排错复杂度**：握手失败、协议失败、绑定失败三种症状都是「页面不动」。

## API 速览

| API 或字段 | 所属 | 用途 | 关键约束 |
|---|---|---|---|
| `WsAdapter` | `@nestjs/platform-ws` | 替换默认适配器 | 需在 listen 前注册 |
| `useWebSocketAdapter` | Nest | 挂载适配器 | 全局生效 |
| `@WebSocketGateway` | Nest | 声明网关 | 只配 path |
| `path` | Nest | 握手路径 | 必须与前端一致 |
| `OnGatewayConnection` | Nest | 连接回调 | 鉴权入口 |
| `OnGatewayDisconnect` | Nest | 断开回调 | 只做清理 |
| `OnModuleInit` | Nest | 模块初始化 | 启动心跳 |
| `setupWSConnection` | y-websocket | 升级为协同连接 | 需传 docName |
| `binaryType` | WebSocket | 指定二进制类型 | 必须设 arraybuffer |
| `readVarUint` | lib0 | 读变长整数 | 游标有状态 |
| `messageSync` | 协议常量 | 文档消息 | 首字节 0 |
| `messageAwareness` | 协议常量 | 状态消息 | 首字节 1 |
| `messageAuth` | 协议常量 | 鉴权消息 | 首字节 2 |
| `messageQueryAwareness` | 协议常量 | 查询 awareness | 首字节 3 |
| `conn.ping()` | ws | 发送控制帧 | 心跳用 |
| `conn.terminate()` | ws | 强制断开 | 两轮未回时用 |

## Demo 简单示例

一个最小网关，能把连接接住、把消息分流、把死连接清掉。

```typescript
// 1. 适配器与网关注册
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';

const app = await NestFactory.create(AppModule);
app.useWebSocketAdapter(new WsAdapter(app));
await app.listen(8082);
```

```typescript
// 2. 网关
import { WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';

@WebSocketGateway({ path: 'doc-yjs' })
export class DocYjsGateway implements OnGatewayConnection, OnGatewayDisconnect {
    handleConnection(conn: any, req: any) {
        if (!req.headers.authorization) {
            conn.close(4401, 'unauthorized');
            return;
        }
        setupWSConnection(conn, req, { docName: resolveDocName(req) });
    }

    handleDisconnect(conn: any) {
        removeConn(conn);
    }
}
```

```typescript
// 3. 消息分流
conn.on('message', (raw: ArrayBuffer) => {
    const decoder = decoding.createDecoder(new Uint8Array(raw));
    const type = decoding.readVarUint(decoder);

    if (type === messageSync) {
        readSyncMessage(decoder, encoder, doc, conn);
        return;
    }
    if (type === messageAwareness) {
        const payload = decoding.readVarUint8Array(decoder);
        applyAwarenessUpdate(awareness, payload, conn);
    }
});
```

### 运行说明

1. 启动服务，确认 8082 端口监听。
2. 用 ApiFox 连 `ws://localhost:8082/doc-yjs`，确认 upgrade 成功；让页面编辑一次，观察收到的二进制同步帧。
3. 打开两个页面，编辑同一文档，观察 WS 帧里出现二进制消息。
4. 断网十秒再恢复，确认连接自动重连且内容补齐。

### 代码说明

- `setupWSConnection` 内部会设 `binaryType`，自己再设一次是双保险。
- 鉴权放在 `handleConnection`，失败即关，不进入协同层。
- awareness 载荷用 `decoding.readVarUint8Array(decoder)` 读取，它跳过类型字节并按 VarInt 长度取出编码后的 update，不能直接对原始 buffer 做切片。
- 分流用早返回，避免嵌套过深。

### 技术点总结

三段代码对应三个契约：适配器换底层、网关只配路径、消息按首字节分流。三个契约之外的东西都不该进网关。

## 面试考点精讲

### 题目一：为什么要把 Nest 的 WebSocket 适配器换成 `WsAdapter`

**【标准答案】**

> `y-websocket` 客户端发的是裸帧加二进制协议，socket.io 有自己的 envelope，两者在握手阶段就不兼容。

① **协议层差异**：socket.io 先走 HTTP 轮询再升级，帧里包着事件名与 JSON。协同客户端连上就发二进制同步消息，服务端按 socket.io 解析会判为非法帧并断开。

② **载荷差异**：协同协议用 VarInt 加二进制，一个字节表达消息类型。socket.io 的载荷是 JSON，把一个几十字节的更新包成 JSON 会翻倍，且需要 Base64 编码二进制。

③ **房间机制**：socket.io 内置房间，协同协议按文档名自己分组。换适配器之后房间要自己实现，但换来的是与协议栈完全对齐。

④ **取舍**：也可以不用 Nest 的网关，直接写一个 `ws` 服务。这样少一层抽象，但会丢掉依赖注入与模块组织。项目选了换适配器，保留框架能力，所以选它而不是另起服务。

**【机制串联】**

`WsAdapter` 注册到应用 → 网关的 path 挂到 HTTP upgrade 事件 → 客户端握手成功 → 拿到裸 `WebSocket` → 交给 `setupWSConnection` 升级为协同连接 → 消息按二进制解析。

**【场景延伸】**

- 如果同一个服务里既有业务推送又有协同，能否并存两个网关，一个 socket.io 一个 ws，路径不同？答：不能直接并存，适配器是应用级全局的，要么统一协议，要么拆成两个服务实例。
- 如果客户端是原生 App，同样用裸 WebSocket 协议，服务端不用改。答：协议统一在 WebSocket 层，客户端语言无关。

**【追问】**

- 换适配器会影响其他网关吗？答：会，适配器是应用级的，所有网关一起变，改造前要盘点存量。
- 能不能只让一个网关用 ws？答：Nest 的适配器是全局的，要分开只能拆应用实例。

**【易错】** 以为 socket.io 只是「另一个 WebSocket 库」。它是一套独立协议，不是 ws 的封装。

### 题目二：网关为什么只配 path 不配 port

**【标准答案】**

> 网关挂在 HTTP 服务的 upgrade 事件上，与业务接口共用端口，配了 port 反而连不上。

① **共享端口**：WebSocket 握手本质是一次 HTTP 请求加 `Upgrade` 头。服务端在同一个端口上区分普通请求与升级请求，所以网关不需要独立端口。

② **配 port 的后果**：框架会尝试在指定端口监听，那个端口没有对应服务，客户端连过去直接失败。报错是连接被拒绝，看不出配置问题。

③ **反代要求**：生产环境由反向代理统一入口，代理把 `/doc-yjs` 转发到应用端口。如果网关自己占一个端口，代理要多配一条规则，还要多开一个防火墙口。

④ **取舍**：独立端口可以隔离协同流量，便于单独限流。这个收益在早期不值得多一层运维，所以选共享端口。

**【机制串联】**

应用监听 8082 → 网关注册 `path: 'doc-yjs'` → 客户端请求 `ws://host:8082/doc-yjs` → 服务端识别 Upgrade 头 → 路由到网关 → 建立连接。

**【场景延伸】**

- 如果协同流量很大需要独立限流，可以在反代层按路径限流，不必拆端口。答：限流在入口做，应用侧保持单端口。
- 如果要用 wss，证书配在反代上，应用仍然监听明文端口。答：TLS 终止在入口，应用不处理证书。

**【追问】**

- path 前面要不要加斜杠？答：框架通常会自动补，但前后端统一写不带斜杠更稳。
- path 能不能带参数？答：不建议，文档名走 query 或首条消息，路径保持静态便于路由。

**【易错】** 把 WebSocket 当成独立协议端口。它是 HTTP 的升级，共用同一个端口。

### 题目三：为什么必须自己做心跳，TCP 断开不够吗

**【标准答案】**

> 拔网线、进程被杀、中间设备丢包都不会发 FIN，服务端看到的连接仍然是已建立。

① **半开连接**：TCP 是双向的，一端消失时另一端只有在写数据失败后才知道。没有数据往来时，连接可以永远停在「已建立」。

② **广播代价**：连接池里堆着死连接，每次文档更新都要给它们写一遍，写入失败，但遍历与序列化的成本已经付了。

③ **心跳机制**：定时把标记置为 `false` 并发 ping，收到 pong 置回 `true`，下一轮仍为 `false` 就终止。两轮判定避免一次网络抖动误杀。

④ **取舍**：也可以用应用层自定义的 ping 消息，但要占消息类型、走完整解码。协议层控制帧不占应用字节，所以选它而不是自定义消息。

**【机制串联】**

定时器触发 → 检查标记 → 为 `false` 则 `terminate` → 否则置 `false` 并发 `ping` → 对端回 `pong` → 标记置 `true` → 下一轮继续。

**【场景延伸】**

- 如果部署在会拦截控制帧的代理后面，心跳要退回应用层消息。答：先确认代理行为，再选心跳层级。
- 如果客户端在移动网络下频繁切换，心跳间隔要放宽，避免正常切换被误判。答：间隔与超时轮数一起调，不要只调一个。

**【追问】**

- 心跳间隔设多少合适？答：三十秒是常见起点，配合两轮超时，死连接最多存活一分钟。
- 收到业务消息能不能刷新标记？答：可以，任何入站流量都证明连接活着，能减少误杀。

**【易错】** 认为 TCP 有 keepalive 就不用管。系统级 keepalive 默认两小时，对协同场景等于没有。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `WebSocket` | 浏览器端连接对象 | [MDN · WebSocket](https://developer.mozilla.org/zh-CN/docs/Web/API/WebSocket) |
| `binaryType` | 指定二进制数据形态 | [MDN · binaryType](https://developer.mozilla.org/zh-CN/docs/Web/API/WebSocket/binaryType) |
| `ArrayBuffer` | 二进制缓冲区 | [MDN · ArrayBuffer](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/ArrayBuffer) |
| `Upgrade` 头 | 协议升级请求 | [MDN · Upgrade](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Headers/Upgrade) |
| `101 Switching Protocols` | 升级成功响应 | [MDN · 101](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Status/101) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `@nestjs/platform-ws` | 裸 WebSocket 适配器 | [Nest · WebSockets](https://docs.nestjs.com/websockets/gateways) |
| `@nestjs/websockets` | 网关装饰器与生命周期 | [Nest · Gateways](https://docs.nestjs.com/websockets/gateways) |
| `ws` | Node 端 WebSocket 实现 | [ws](https://github.com/websockets/ws) |
| `y-websocket` | 协同连接升级逻辑 | [y-websocket](https://github.com/yjs/y-websocket) |
| `lib0` | VarInt 编解码 | [lib0](https://github.com/dmonad/lib0) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| ApiFox WebSocket | 手动发 ping 验证通道 | [ApiFox · WebSocket](https://apifox.com/help/api-debugging/websocket) |
| Chrome DevTools Network | 查看 WS 帧与二进制内容 | [DevTools · Network](https://developer.chrome.com/docs/devtools/network) |
| `ss -lntp` | 确认端口监听 | [Linux · ss](https://man7.org/linux/man-pages/man8/ss.8.html) |

## 总结

这一层的价值在于把「一条裸连接」变成「一条协同连接」，并且保证它不会变成僵尸。

- **适配器**：框架默认 socket.io 接不上 `y-websocket`，换 `WsAdapter` 是关键一步。
- **只配路径**：网关共用 HTTP 端口，配 port 会导致连不上。
- **三个钩子**：连接做鉴权、断开做清理、模块初始化启动心跳，各管一件事。
- **升级函数**：`setupWSConnection` 设 `binaryType`、取文档、登记连接、绑定消息。
- **连接池**：一文档一实例，多连接共享，登记前先清理重复。
- **首字节分流**：0 是文档同步、1 是 awareness、2 是鉴权、3 是查询 awareness，4 及以上留给自定义，VarInt 比 JSON 省一个数量级。
- **解码游标**：解码器有状态，一条消息只能顺序消费一次。
- **心跳必要**：半开连接不会自己消失，两轮未回就终止。
- **path 对齐**：前后端差一个字符就是 404，抽成常量最稳。
- **排错分层**：收得到二进制同步帧说明网关与协议正常，页面不动要往绑定层查。
