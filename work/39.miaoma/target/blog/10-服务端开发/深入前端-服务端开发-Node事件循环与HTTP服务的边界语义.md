# 深入前端: 服务端开发-Node事件循环与HTTP服务的边界语义

> 本文从 `http.createServer` 一路写到 `socket.io`，中间有一段 WebSocket 帧解析的代码。这篇沿着这条线讲清三件事：事件循环为什么会让服务「卡住」、中间件的 `next` 到底控制了什么、以及帧头的位运算该怎么写。

## 纲要

- 问题背景：Node 单线程为什么没被淘汰
- 事件循环的六个阶段与执行顺序
  - 宏任务与微任务的插入点
  - 一个会「卡住」的真实写法
- HTTP 服务的最小闭环
  - `createServer` 的请求响应模型
  - `writeHead` 与 `end` 的时序约束
- 中间件语义
  - `next` 控制的是「继续」不是「返回」
  - 四参错误中间件与顺序依赖
- 请求体为什么必须显式解析
  - 流式读取与 `body-parser`
  - 背压与 `pipeline`
- WebSocket：握手与帧头位运算
  - 一段位宽写错的帧解析
  - 正确的帧解析实现
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：Node 单线程为什么没被淘汰

「单线程」这三个字经常被误读成「只能处理一个请求」。实际是：JavaScript 执行是单线程的，但 IO 由 libuv 的线程池与操作系统异步机制承担。一个正在等数据库返回的请求不占用主线程，主线程可以去处理下一个请求。

这个模型在 IO 密集场景下效率极高，因为省掉了线程切换与上下文保存。代价是：**任何一段同步耗时都会阻塞所有请求**。

把 `fs.readFileSync` 与 `fs.readFile` 放在一起对比，演示的正是这件事。同步版在读取大文件时会卡住整个服务，异步版不会。

## 事件循环的六个阶段与执行顺序

```mermaid
flowchart TB
    A[timers<br/>setTimeout / setInterval] --> B[pending callbacks<br/>系统级回调]
    B --> C[poll<br/>IO 回调，可能阻塞等待]
    C --> D[check<br/>setImmediate]
    D --> E[close callbacks<br/>socket.on close]
    E --> A
    C -.每次阶段切换.-> F[微任务队列<br/>Promise.then / queueMicrotask]
    F --> C
```

三个必须记住的结论：

- **`setTimeout(fn, 0)` 不等于立即执行**，它最早在下一个 timers 阶段执行。在主模块里两者的顺序是不保证的，实测常常 `setImmediate` 先跑，但不能依赖这个结果；只有在 IO 回调内部才确定 `setImmediate` 先于下一轮 timers。
- **微任务在每个阶段之间清空**。`Promise.then` 会插在阶段切换的间隙，而不是等整个循环走完。
- **`process.nextTick` 优先于 Promise 微任务**。它有自己的队列，在当前操作完成后立刻清空。

### 一个会「卡住」的真实写法

```javascript
app.get('/report', async (req, res) => {
  const rows = db.prepare('SELECT * FROM events').all();   // 同步 API
  const csv = rows.map(r => Object.values(r).join(',')).join('\n');
  res.send(csv);
});
```

`prepare().all()` 是同步的 SQLite 调用。数据量到几十万行时，这一次调用会占住主线程几百毫秒，期间所有请求排队。表现是「单个报表接口慢，全站都慢」。

修法有两个方向：换异步驱动，或者把这个任务挪到 `worker_threads` 里跑。选哪个取决于查询本身的耗时占比。

## HTTP 服务的最小闭环

一个最小服务是这样：

```typescript
import http from 'node:http';

const server = http.createServer((req, res) => {
  console.log('收到请求', req.url, req.method);
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Hello World');
});

server.listen(8080, () => {
  console.log('服务启动成功', 'http://localhost:8080');
});
```

三个细节值得说清：

- `writeHead` 必须在第一次 `write` 或 `end` 之前调用。头一旦随第一次 `write`/`end` 发给客户端，再调 `writeHead` 或 `setHeader` 就会同步抛 `ERR_HTTP_HEADERS_SENT`（`Cannot write headers after they are sent to the client`）。这里不是「改了没生效」，而是直接抛错。所以写状态码要么放在首次写之前，要么先判断 `res.headersSent`；中间件里改头还得包 try/catch，否则一抛就把这一层带崩。
- `res.end()` 之后不能再写。写了会抛 `ERR_STREAM_WRITE_AFTER_END`。
- 回调里抛出的异常不会自动变成 500。同步异常会被 uncaughtException 捕获并可能让进程退出；异步异常会变成 unhandledRejection。生产环境必须挂全局处理器并保证进程能优雅重启。

## 中间件语义

```typescript
app.use((req, res, next) => {
  console.info(`[INFO]${new Date().toLocaleString()} - ${req.method} ${req.url}`);
  next();
});
```

`next()` 的语义是「把控制权交给下一个匹配的中间件」，不是「返回」。所以 `next()` 之后的代码仍会执行：

```typescript
app.use((req, res, next) => {
  next();
  console.log('这行仍然会执行');   // 常见误解
});
```

如果下一环已经 `res.end()`，这里再写响应就会抛错。正确姿势是要么 `return next()`，要么把后续逻辑放在 `next()` 之前。

错误中间件必须写四个参数，缺一个 Express 就不认：

```typescript
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'internal error' });
});
```

它必须注册在所有普通中间件之后。Express 按注册顺序匹配，放前面永远轮不到。

```mermaid
flowchart LR
    A[请求] --> B[日志中间件]
    B --> C[body-parser]
    C --> D[鉴权中间件]
    D --> E[业务路由]
    E --> F{出错?}
    F -->|是| G[错误中间件 4 参]
    F -->|否| H[响应]
    G --> H
```

## 请求体为什么必须显式解析

`req` 是一个可读流，请求体不是现成的对象。不读流，`req.body` 就是 `undefined`。实践中用 `body-parser` 解决：

```typescript
app.use(bodyParser.urlencoded({ extended: true }));
app.post('/user', (req, res) => {
  console.log(req.body);
});
```

`extended: true` 表示用 `qs` 解析，支持嵌套结构与数组；`false` 用 `querystring`，只支持扁平键值。这个选项影响的是「`a[b]=1` 能不能解析成 `{ a: { b: 1 } }`」。

Express 4.16 之后内置了 `express.json()` 与 `express.urlencoded()`，不必再单独装 `body-parser`。但两者的语义一致，理解 `body-parser` 仍然必要，因为大量老项目还在用。

流式读取有两个必须处理的边界：

- **大小限制**。不限流的请求体可以让攻击者用一个大文件打满内存。`limit: '1mb'` 是常见配置。
- **背压**。写入速度跟不上读取速度时，`write` 返回 `false`，此时应暂停读取，等 `drain` 事件。用 `stream.pipeline` 能自动处理这件事。

## WebSocket：握手与帧头位运算

### 一段位宽写错的帧解析

下面这段帧解析代码常被当作模板抄：

```typescript
function parseWebSocketFrame(frame: Buffer) {
  const FIN = (frame[0] & 0x80000000) === 0x80000000;
  const opcode = (frame[0] & 0x0F000000) >>> 24;
  let payloadLength = frame[1] & 0x7F;
  // ...
}
```

这段代码直接用在真实帧上会得到错误结果。原因是：

- `frame[0]` 是一个字节，取值范围 0 到 255。`0x80000000` 是 32 位掩码，与一个 8 位值做按位与，高位全为 0，结果恒为 0。所以 `FIN` 永远是 `false`。
- `0x0F000000` 同理，`opcode` 永远是 `0`。

WebSocket 的帧头第一个字节的位布局是：最高位 FIN、接着三位 RSV、低四位 opcode。所以掩码应该是 `0x80` 与 `0x0f`。这段代码更像是「意图正确、位宽写错」的示意，直接运行会错。

### 正确的帧解析实现

```typescript
function parseFrame(buf: Buffer) {
  const b0 = buf[0];
  const b1 = buf[1];

  const fin = (b0 & 0x80) !== 0;          // 最高位
  const rsv = (b0 & 0x70) >>> 4;          // 三位保留位
  const opcode = b0 & 0x0f;               // 低四位：1 文本 2 二进制 8 关闭 9 ping 10 pong

  const masked = (b1 & 0x80) !== 0;       // 客户端发往服务端必须置 1
  let len = b1 & 0x7f;                    // 7 位长度或扩展标记
  let offset = 2;

  if (len === 126) {
    len = buf.readUInt16BE(2);            // 16 位长度
    offset = 4;
  } else if (len === 127) {
    const big = buf.readBigUInt64BE(2);   // 64 位长度
    if (big > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('payload too large');
    }
    len = Number(big);
    offset = 10;
  }

  let maskKey: Buffer | null = null;
  if (masked) {
    maskKey = buf.subarray(offset, offset + 4);
    offset += 4;
  }

  const payload = Buffer.from(buf.subarray(offset, offset + len));
  if (maskKey) {
    for (let i = 0; i < payload.length; i++) {
      payload[i] ^= maskKey[i % 4];       // 逐字节异或还原
    }
  }

  return { fin, rsv, opcode, masked, payload };
}
```

四个容易被忽略的点：

- `len === 127` 时长度是 8 字节，必须用 `readBigUInt64BE`。用 `readUInt32BE` 会截断，超过 4GB 的载荷算错（虽然实际不会传这么大，但长度字段的解析位置会错位 4 字节，导致整个帧解析失败）。
- 掩码键是 4 字节，按 `i % 4` 逐字节异或。这是 WebSocket 协议规定的防缓存投毒措施，客户端必须加，服务端必须能解。
- 一个 TCP 包可能包含多个帧，也可能一个帧跨多个包。真实实现需要缓冲区拼接，不能假设「一次 data 事件就是一个完整帧」。
- 分片帧（`fin === false`）需要缓存到后续帧到达再合并，opcode 为 0 表示续帧。

## API 速览

| API | 所属模块 | 作用 | 关键细节 |
|---|---|---|---|
| `http.createServer` | `node:http` | 创建 HTTP 服务 | 回调 `(req, res)` |
| `res.writeHead` | 同上 | 写状态码与响应头 | 必须在首次写之前 |
| `res.end` | 同上 | 结束响应 | 之后再写会抛错 |
| `app.use` | `express` | 注册中间件 | 按注册顺序匹配 |
| `next()` | `express` | 交给下一中间件 | 之后代码仍会执行 |
| 四参中间件 | `express` | 错误处理 | 必须注册在最后 |
| `body-parser` | 第三方 | 解析请求体 | `extended` 控制嵌套解析 |
| `express.json` | `express` 4.16+ | 内置 JSON 解析 | 等价于 `bodyParser.json` |
| `stream.pipeline` | `node:stream` | 流管道 | 自动处理背压与错误 |
| `socket.io` | 第三方 | 封装 WebSocket | 自带降级与房间机制 |
| `buf.readBigUInt64BE(offset)` | `Buffer` | 读 8 字节长度 | 避免 32 位截断，Node 12+ |

## Demo 简单示例

一个带背压处理的文件上传端点：

```typescript
import express from 'express';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';

const app = express();

app.post('/upload', async (req, res) => {
  await mkdir('./uploads', { recursive: true });   // 目录不在时 createWriteStream 会 ENOENT
  const target = createWriteStream(`./uploads/${Date.now()}.bin`);

  try {
    // pipeline 会在背压时自动暂停读取，并在任一端出错时销毁整条链
    await pipeline(req, target);
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('upload failed', err);
    if (!res.headersSent) res.status(500).json({ ok: false });
  }
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('unhandled', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: 'internal error' });
});

app.listen(8080);
```

关键是 `pipeline` 而不是 `req.pipe(target)`。后者在出错时不会销毁源流，请求体继续推进但写入已失败，表现为内存缓慢上涨。另外 `uploads/` 目录要先建出来，否则 `createWriteStream` 触发 `ENOENT`，`pipeline` 直接 reject，第一个请求就返回 500。

## 项目难点与解决方案

**难点：接口偶发 502，日志里没有业务错误。**

常见原因是同步阻塞导致健康检查超时。排查方向是找同步 IO（`readFileSync`、同步数据库 API、大 JSON 的 `JSON.parse`）。`JSON.parse` 一个几十 MB 的响应体在主线程上同样是几百毫秒的阻塞。

**难点：`req.body` 一直是 `undefined`。**

两个原因：没有注册 body 解析中间件，或者 `Content-Type` 不匹配。`express.json()` 只解析 `application/json`，表单提交需要 `urlencoded`。

**难点：错误中间件不生效。**

参数少写了一个，或者注册在路由之前。Express 靠 `fn.length === 4` 识别错误中间件，少一个参数就变成普通中间件。

**难点：WebSocket 消息偶发乱码。**

多半是没处理分片与粘包。一次 `data` 事件可能是半个帧，也可能是三个帧。必须做缓冲区拼接，按帧头长度切分。

## 面试考点精讲

### 题目1：Node 是单线程的吗，为什么能扛高并发

**【标准答案】**

> JavaScript 执行是单线程的，但 IO 由 libuv 的线程池和操作系统的异步机制承担，所以等数据库返回的时间不占主线程，主线程可以继续接下一个请求。

① **谁单线程**：只有 JS 代码的执行是单线程，同一时刻只有一段 JS 在跑；文件读写、DNS、网络这些都交给 libuv 的线程池或内核，完成后再把回调塞回事件循环。

② **怎么扛住并发**：一个请求在 poll 阶段等 IO 时，主线程切去处理别的请求，没有线程切换和上下文保存的开销，IO 密集场景下单位资源能挂的连接数远高于多线程模型。

③ **代价在哪**：任何一段同步耗时都会阻塞所有请求。`fs.readFileSync`、同步数据库 API、几十 MB 的 `JSON.parse` 都会占住主线程几百毫秒，表现是「单个接口慢，全站都慢」。

④ **取舍**：CPU 密集任务必须挪到 `worker_threads` 或独立进程，代价是进程间通信与序列化开销，不能像同线程那样直接共享大对象；放在主线程跑省了通信，代价是整个服务停摆，这个交换在网关层是不能接受的。

**【机制串联】**

请求到达 → 事件循环在 poll 阶段取到连接 → 执行路由回调里的 JS → 遇到 IO 调用登记回调后让出主线程 → libuv 线程池完成实际读写 → 回调排回队列 → 下一轮循环执行回调并写响应。

**【场景延伸】**

- 报表接口要跑同步 SQLite 查询。答：`prepare().all()` 在几十万行时占主线程几百毫秒，换异步驱动或把这段挪进 `worker_threads`，选哪个看查询耗时占比。
- 服务偶发 502、日志里没有业务错误。答：优先查健康检查是否被同步操作拖超时，用 `--prof` 或 CPU Profile 看主线程有没有长任务，别先去查网络。

**【追问】**

- 集群模式能解决阻塞吗？答：只能分摊，每个 worker 仍是单线程，一个 worker 被阻塞时它的连接照样排队，根因还在那段同步代码。
- 微任务会不会打断正在执行的同步代码？答：不会，微任务在当前同步代码跑完后才清空，所以一段死循环里微任务永远排不上。

**【易错】** 把单线程答成「只能处理一个请求」。并发靠的是 IO 不占主线程，不是靠多线程，这句话说错整题的逻辑就崩了。

### 题目2：`setTimeout(fn, 0)` 和 `setImmediate` 谁先执行

**【标准答案】**

> 在主模块里顺序不确定，取决于进程启动到进入循环时定时器是否已到期；在 IO 回调内部 `setImmediate` 一定先，因为 check 阶段紧跟在 poll 阶段之后。

① **阶段归属**：`setTimeout` 属 timers 阶段，`setImmediate` 属 check 阶段，两个阶段在循环里是前后关系，check 在 poll 之后、close callbacks 之前。

② **主模块为什么不确定**：脚本执行完进入循环时，`setTimeout(fn, 0)` 已被降为 1ms，如果准备循环花的时间超过 1ms，定时器已到期，timers 先跑；没超过就先进 poll，之后才轮到 timers，于是 `setImmediate` 先跑。

③ **IO 回调内为什么确定**：此时已经处在 poll 阶段，本阶段执行完必然进 check，`setImmediate` 的回调一定早于下一轮 timers。

④ **取舍**：`setImmediate` 的语义是「本阶段结束后立刻」，比 `setTimeout(fn, 0)` 更贴近「尽快但异步」，所以在 IO 回调之后要继续异步处理时该用它；要精确延时就必须接受定时器的精度与阶段漂移。

**【机制串联】**

同步代码执行完 → 进入 timers 检查到期定时器 → 进 poll（可能阻塞等 IO）→ poll 阶段的回调全部执行 → 进 check 执行 `setImmediate` → 进 close callbacks → 回到 timers，等待期间每个阶段之间清空微任务队列。

**【场景延伸】**

- 想在写响应之后立刻做清理。答：用 `setImmediate`，它会在当前 IO 阶段之后执行，比 `setTimeout(fn, 0)` 稳定，不会因为机器快慢而插到别的阶段前。
- 想验证顺序而不是背结论。答：在主模块和 `setImmediate` 回调里各打一次日志对比，跑多次就能看到主模块那组顺序会翻转。

**【追问】**

- `process.nextTick` 排在哪？答：它有自己的队列，优先级高于 Promise 微任务，在当前操作完成后立刻清空，插不进阶段之间。
- 微任务里再产生微任务会怎样？答：会继续在当前清空过程中执行，形成饥饿，极端情况下宏任务一直排不上。

**【易错】** 一口答「`setImmediate` 一定先」。这句话只在 IO 回调里成立，主模块下顺序不确定，答成绝对结论就是错的。

### 题目3：中间件里 `next()` 之后的代码会执行吗

**【标准答案】**

> 会执行。`next()` 的语义是「把控制权交给下一个匹配的中间件」，不是 `return`，当前函数在调完之后继续往下跑。

① **语义澄清**：`next()` 同步调用下一环，调用返回后控制权回到当前函数，所以 `next()` 后面那行 `console.log` 照样打印，这是最常见的误解。

② **真实风险**：如果下一环已经 `res.end()`，这里再写响应会抛 `ERR_STREAM_WRITE_AFTER_END`；或者两处都写，变成「响应发了两次」的隐蔽 bug。

③ **正确写法**：要么 `return next()`，把后续逻辑挡在后面；要么把后续逻辑挪到 `next()` 之前执行，语义上更清楚。

④ **取舍**：`return next()` 会丢掉「调用后再做点事」的能力，比如统计耗时就必须写在 `next()` 之后，这时要做的是明确知道自己在写什么，而不是一律 `return`。

**【机制串联】**

请求进入 `app.use` 的回调 → 执行日志打印 → 调 `next()` → Express 按注册顺序找下一个匹配的处理函数并执行 → 返回当前函数 → 继续执行 `next()` 之后的语句 → 若下游已 `end` 则抛写后异常。

**【场景延伸】**

- 错误中间件不生效。答：先看参数是不是四个，Express 靠 `fn.length === 4` 识别错误中间件，少一个就变成普通中间件；再看有没有注册在路由之后。
- 异步中间件里 `next` 被调了两次。答：两条分支都漏了 `return`，第二次 `next()` 会让后面整条链重跑一遍，表现是接口偶尔执行两次或响应写两次。

**【追问】**

- `next(err)` 和 `next()` 有什么区别？答：传参数就跳进错误中间件，不传就继续走正常链，这是 Express 唯一的错误分发机制。
- 为什么错误中间件必须放最后？答：Express 严格按注册顺序匹配，放在普通中间件之前时，异常还没产生，它永远轮不到。

**【易错】** 答「`next()` 相当于 `return`，后面不执行」。这是把 Express 的控制流当成函数返回，几乎所有写错响应两次的 bug 都源自这个误解。

### 题目4：WebSocket 帧头怎么解析，有哪些坑

**【标准答案】**

> 首字节最高位是 FIN、中间三位 RSV、低四位 opcode，次字节最高位是 MASK、低七位是长度；坑在长度分三档、掩码要按四字节循环异或、一次 data 事件不等于一个完整帧。

① **位布局**：`b0 & 0x80` 取 FIN，`b0 & 0x70` 右移四位取 RSV，`b0 & 0x0f` 取 opcode（1 文本、2 二进制、8 关闭、9 ping、10 pong）；`b1 & 0x80` 判断是否掩码，`b1 & 0x7f` 取长度。

② **长度三档**：小于 126 直接用；等于 126 时读 `buf.readUInt16BE(2)`、偏移变 4；等于 127 时读 `buf.readBigUInt64BE(2)`、偏移变 10，用 32 位读会把后面 4 字节当载荷，整帧错位。

③ **掩码**：客户端发往服务端的帧必须置掩码位，掩码键是 4 字节，用 `payload[i] ^= maskKey[i % 4]` 逐字节异或还原，这是协议层强制的防缓存投毒措施。

④ **取舍**：自己解析帧能精确控制内存与分片，代价是粘包、半帧、`fin === false` 的续帧合并全要自己处理；用 `ws` 或 `socket.io` 省掉这些，但 `socket.io` 不是原生 WebSocket，会降级到长轮询，帧格式也不是 RFC 6455。

**【机制串联】**

TCP 收到 data → 缓冲区拼接（可能半个帧）→ 读 `b0` 拆 FIN/RSV/opcode → 读 `b1` 判掩码与长度档位 → 按档位计算长度与偏移 → 取 4 字节掩码键 → `payload[i] ^= maskKey[i % 4]` 还原 → `fin` 为 `false` 则缓存等续帧 → 合并后交给业务。

**【场景延伸】**

- 消息偶发乱码或解析错位。答：多半是没做缓冲区拼接，一次 `data` 事件可能是半个帧也可能是三个帧，必须按帧头长度切分再消费。
- 前面那段 `frame[0] & 0x80000000` 为什么错。答：`frame[0]` 是 0 到 255 的单字节，与 32 位掩码按位与高位全为 0，`FIN` 恒为 `false`，掩码该写 `0x80` 和 `0x0f`。

**【追问】**

- 为什么服务端发给客户端不需要掩码？答：协议只要求客户端方向加掩码，目的是防止中间代理缓存被投毒，服务端发出的帧不加掩码是规范规定。
- 分片帧怎么合并？答：`fin === false` 的首帧带 opcode，后续帧 opcode 为 0 表示续帧，按到达顺序拼载荷，收到 `fin === true` 才算完整消息。

**【易错】** 只答「按位与取标志位」不说位宽。8 位字节配 32 位掩码结果恒为 0，这条是本题唯一的硬考点，答不出来就是没真写过解析。

## 验证与边界

- 事件循环顺序可以直接跑代码验证，不必依赖记忆：在主模块与 `setImmediate` 回调里各打一次日志对比顺序。
- 同步阻塞的影响可以用 `--prof` 或 DevTools 的 CPU Profile 确认，看主线程上是否有长任务。
- `socket.io` 不是原生 WebSocket，它在不可用时降级到长轮询，帧格式也不同于 RFC 6455。上面的帧解析只适用于原生 WebSocket 或 `ws` 库的底层。
- 前面引用的帧解析片段位宽有误，本文按 RFC 6455 给出正确实现；引用这类片段时以协议规范为准，不以示意代码为准。

## 参考文档

**标准 API**

- Node `http` 模块：https://nodejs.org/api/http.html
- Node 事件循环：https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
- Node `stream.pipeline`：https://nodejs.org/api/stream.html#streampipelinesource-transforms-destination-callback
- RFC 6455（WebSocket 协议）：https://datatracker.ietf.org/doc/html/rfc6455

**第三方库**

- `express`：https://www.npmjs.com/package/express
- `body-parser`：https://www.npmjs.com/package/body-parser
- `socket.io`：https://www.npmjs.com/package/socket.io
- `ws`：https://www.npmjs.com/package/ws

**验证工具链**

- `autocannon`（HTTP 压测）：https://www.npmjs.com/package/autocannon

## 总结

Node 服务的稳定性取决于三件事：不让主线程被同步操作占住、让中间件的控制流清晰可控、以及按协议而不是按直觉处理二进制。

前两条靠代码规范，第三条靠读规范。前面那段帧解析代码是个好例子：意图对、位宽错，跑起来不报错但结果全错。这类问题只能靠对照 RFC 才能发现。
