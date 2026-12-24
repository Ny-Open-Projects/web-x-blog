# 6-6 SSE 群发消息：广播实现与 10 条 add 事件的流式到达实测

单发搞定之后，群发几乎是水到渠成——注册表里躺着所有在线连接，遍历一遍挨个发，就是广播。这一节实现 `sendMsgToAllUsers` 与 `/sse/sendMessageAll` 接口，顺带把课程预留的 `sendMessageAdd`（循环发 10 条 `add` 事件）一并实测：用真实的到达时间戳展示"流式"到底流在哪，再补一个真实场景实验——广播的时候，队列里混进了僵尸连接会发生什么。

## 一、群发的本质：遍历注册表

群发不需要新的机制。`sseClients` 注册表本来就是"当前所有在线连接"的清单，广播就是把它遍历一遍、逐个调用已有的 `sendEmitterMessage`（来源：课程源码 `com/itzixi/utils/SSEServer.java`）：

```java
public static void sendMsgToAllUsers(String message) {

    if (CollectionUtils.isEmpty(sseClients)) {
        return;
    }

    sseClients.forEach((userId, sseEmitter) -> {
            sendEmitterMessage(sseEmitter, userId, message, SSEMsgType.MESSAGE);
        }
    );
}
```

和单发的 `sendMsg` 对比，差异只有两点：不需要 `containsKey` 判断（遍历本身就隐含"只发给在册的连接"），事件类型固定用 `MESSAGE`。箭头函数只有一行时可以省略花括号，但课程特意把括号补上——多行逻辑迟早要加，提前写好可读性更高。

课程还延伸了一句群组消息的思路：类似微信群聊，群发消息的本质是"群 ID 和一批 emitter 的关联关系"——拿到这层关联后遍历发送即可，和全员广播的原理完全一样，只是遍历范围从"全部"缩小到"群成员"。也就是说，注册表多存一层"群 → 成员列表"的映射，群聊能力就长出来了。

```mermaid
flowchart LR
    A[sendMessageAll 一条消息] --> R[sseClients 注册表]
    R --> E1[emitter userA]
    R --> E2[emitter userB]
    R --> E3[emitter userC]
    E1 --> F1[同一内容 各自的连接]
    E2 --> F2[同一内容 各自的连接]
    E3 --> F3[同一内容 各自的连接]
```

## 二、两个接口：广播入口与流式模拟

控制器新增两个端点（来源：课程源码 `SSEController.java`）：

```java
/**
 * SSE 发送单个消息 - add（循环 10 条模拟流式追加）
 */
@GetMapping("sendMessageAdd")
public Object sendMessageAdd(@RequestParam String userId, @RequestParam String message) throws Exception {
    for (int i = 0; i < 10; i++) {
        Thread.sleep(200);
        SSEServer.sendMsg(userId, message, SSEMsgType.ADD);
    }
    return "OK";
}

/**
 * SSE 发送群消息
 */
@GetMapping("sendMessageAll")
public Object sendMessageAll(@RequestParam String message){
    SSEServer.sendMsgToAllUsers(message);
    return "OK";
}
```

`sendMessageAll` 就是广播的浏览器入口；`sendMessageAdd` 则更有意思——它用 200 毫秒的间隔连发 10 条 `ADD` 类型事件，人为制造"边生成边推送"的效果。这是前几节前端 `add` 监听器的第一次实战，也是后面 AI 回答逐字蹦出的机制的雏形。

## 三、实测一：三个客户端同时收到广播

验证环境不变（Spring Boot 3.5.0，temurin:21 容器）。用三个原始 socket 模拟三个浏览器客户端（userA、userB、userC）依次连接，然后调用 `/sse/sendMessageAll?message=群发测试：大家好`：

```text
[1] /sse/sendMessageAll -> HTTP 200 | body: OK
[1] userA received broadcast: True (275 bytes)
[1] userB received broadcast: True (275 bytes)
[1] userC received broadcast: True (275 bytes)
```

三个客户端各自收到了 275 字节的完整事件帧：`id` 字段是各自的 userId，`event:message`、`data:群发测试：大家好` 内容完全相同。广播不挑人——注册表里是谁，就投递给谁；每人拿到的是"同一内容、专属连接"的独立副本。

## 四、实测二：10 条 add 事件的"流式"到底流在哪

把读端做成并发线程（先守在连接上再触发接口），调用 `/sse/sendMessageAdd?userId=userX&message=分片`，逐块记录到达时刻：

```text
[2] add events received: 10 | arrival span: 1.8s
    arrival marks: 1.22, 1.22, 1.22, 1.42, 1.42, 1.42,
                   1.62, 1.62, 1.62, 1.82, 1.82, 1.82, 2.02, 2.02
```

10 条 `event:add` 事件分批到达，整体跨度 1.8 秒，节奏与代码里的 `Thread.sleep(200)` 严格对应——每 200 毫秒服务端写一条，客户端就多一批。有两点值得说透。其一，到达时间戳里"三条一批"（如 1.22 秒的三条）是 TCP 层的写合并：相邻的几次小写入被攒成一个报文段送达，浏览器拿到字节流后仍按 `\n\n` 事件边界逐条解析，事件个数不多不少（实测正好 10 条）。其二，这就是"流式"的本来面目：不是什么特殊协议，而是**服务端把一次大输出拆成多次小写入**，前端每收到一条就追加渲染一段——第 6 章把这套机制搭完，第 7 章之后的 AI 流式回答就只是往这套管道里灌内容而已。

```mermaid
sequenceDiagram
    participant T as 触发接口
    participant S as 服务端循环
    participant C as 浏览器 add 监听器

    T->>S: GET sendMessageAdd
    loop 每 200ms 共 10 次
        S->>C: event add data 分片
        C->>C: 追加渲染一条
    end
    T->>T: 接口返回 OK
```

## 五、实测三：广播队列里混进僵尸连接会怎样

真实服务里注册表不会永远干净——总会有客户端悄悄断开却还没被清理（6-2 发现的僵尸连接）。广播遇上了会怎样？实验：liveA、liveB 在线，deadC 连接后断开，然后连续两次广播：

```text
[3a] 广播一：liveA 收到 | liveB 收到（deadC 无异常日志，写入静默进入缓冲）
[3b] 广播二：liveA 收到 | liveB 收到
ERROR ... SSE异常...ServletOutputStream failed to flush: java.io.IOException: Broken pipe
INFO  ... SSE连接被移除，移除的用户ID为：deadC
```

结论分三层。**在线用户完全不受影响**：两次广播 liveA/liveB 都正常收到——`sendEmitterMessage` 的 try/catch 把坏连接的异常隔离在它自己的投递里。**坏连接最终被清出**：对已断开连接的写入或迟或早会以 `Broken pipe` 失败（何时爆取决于 TCP 缓冲与 RST 到达时机，见 6-4 的分析），失败即触发 `remove`，再加上 `onError`、`onCompletion` 回调的兜底，注册表最终回归干净。**遍历过程中的并发删除是安全的**：广播用的 `forEach` 与 catch 里的 `remove` 可能同时发生，`ConcurrentHashMap` 天生允许这种情况，不会抛并发修改异常——这也是当初选它而不是 HashMap 的又一个理由。

## 小结

- 群发 = 遍历注册表逐个调用 `sendEmitterMessage`，`sendMsgToAllUsers` 与单发只有"无需 containsKey、类型固定 MESSAGE"两点差异；群组消息只是把遍历范围从全部缩小到群成员，加一层"群 → 成员"映射即可。
- 实测广播：三个客户端同时收到相同内容的事件帧，id 各自不同、data 相同。
- 实测流式：10 条 `add` 事件按 200ms 节奏分批到达（总跨度 1.8 秒），TCP 写合并让事件"几条一批"地到达，但事件边界解析不受影响；`sendMessageAdd` 是 AI 流式回答的机制彩排。
- 广播的健壮性来自隔离：坏连接的异常被 try/catch 拦在单点，在线用户照常收货；坏连接以 `Broken pipe` 暴露后被 `remove` 与生命周期回调清出注册表，`ConcurrentHashMap` 保证遍历中删除安全。
- 至此第 6 章的 SSE 基础设施全部就绪：连接、单发、广播、事件类型、跨域、生命周期，下一章开始往这条管道里灌大模型的真实输出。
