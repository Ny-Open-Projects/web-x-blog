# 6-4 SSE 单条消息推送：事件帧实测与死连接的暴露时机

连接能建立了、前端监听器也挂好了，但服务端还"不会说话"。这一节给 SSEServer 装上说话的能力：先把 6-1 约定的事件类型收进一个枚举，再实现按用户定点推送的 `sendMsg`，最后暴露一个浏览器就能调用的 `/sse/sendMessage` 接口。实测会回答三个问题：一次推送在线缆上的完整事件帧长什么样？推给"从未连接的人"会发生什么？以及上一节留下的悬念——感知不到断开的僵尸连接，到底什么时候现形？

## 一、消息类型枚举：前后端的事件契约

前端在 6-3 已经按 `message`、`add`、`finish`、`custom_event` 这些名字挂好了监听器，后端发什么类型，消息就进哪个方法。把这个契约在后端收进一个枚举，避免到处散落字符串（来源：课程源码 `com/itzixi/enums/SSEMsgType.java`）：

```java
package com.itzixi.enums;

/**
 * @Description: 发送SSE的消息类型
 * @Author 风间影月
 */
public enum SSEMsgType {

    MESSAGE("message", "单词发送的普通类型消息"),
    ADD("add",  "消息追加，适用于流式stream推送"),
    FINISH("finish", "消息完成"),
    CUSTOM_EVENT("custom_event", "单词发送的普通类型消息"),
    DONE("done", "单词发送的普通类型消息");    // ChatGLM v4

    public final String type;
    public final String value;

    SSEMsgType(String type, String value) {
        this.type = type;
        this.value = value;
    }

}
```

`type` 是发给前端的事件名（必须与前端监听名完全一致），`value` 是给人看的描述。枚举值统一大写是 Java 规范。多说一句 `DONE` 的来历：早期 ChatGLM v3 的流式推送用的是标准的 `add`（追加）加 `finish`（完成）组合，到 v4 版本改成了在消息末尾传一个纯字符串 `done`，连事件类型都不是——对接第三方平台时常常要为这类"不够规范"的设计单独留判断出口，这就是枚举里保留 `DONE` 的原因。日常流式对话用得最多的是 `ADD`（每个分片一条）加 `FINISH`（收尾一条）。

## 二、发送实现：业务判断与真正执行分离

发送逻辑拆成两层。外层 `sendMsg` 做业务判断，内层 `sendEmitterMessage` 做真正的写操作（来源：课程源码 `com/itzixi/utils/SSEServer.java`，本节新增部分）：

```java
public static void sendMsg(String userId, String message, SSEMsgType msgType) {

    if (CollectionUtils.isEmpty(sseClients)) {
        return;
    }

    if (sseClients.containsKey(userId)) {
        SseEmitter sseEmitter = sseClients.get(userId);
        sendEmitterMessage(sseEmitter, userId, message, msgType);
    }

}

private static void sendEmitterMessage(SseEmitter sseEmitter,
                                      String userId,
                                      String message,
                                      SSEMsgType msgType) {

    try {
        SseEmitter.SseEventBuilder msgEvent = SseEmitter.event()
                .id(userId)
                .data(message)
                .name(msgType.type);
        sseEmitter.send(msgEvent);
    } catch (IOException e) {
        log.error("SSE异常...{}", e.getMessage());
        remove(userId);
    }

}
```

`sendMsg` 的两个判断都有讲究：注册表为空时直接 return——**无感知**地不做任何事，不抛异常（调用方多为接口层，抛出去只会把 500 暴露给用户）；`containsKey(userId)` 保证只给已连接的人发，没连上就静默跳过。`sendEmitterMessage` 声明为 `private`，防止外部绕过存在性判断直接操作连接。

写操作本身用 `SseEmitter.event()` 构建器组装一个事件：`.id(userId)` 写事件 ID、`.data(message)` 写消息体、`.name(msgType.type)` 写事件类型名——这个名字就是前端 `addEventListener` 监听的那个名字。`send()` 是真正的网络写，可能抛 `IOException`（连接已断、对端不可达），捕获后立刻 `remove` 清理注册表——这正是 6-2 结尾埋下的伏笔：**死连接靠"写"来暴露**。

```mermaid
flowchart TD
    A[sendMsg userId message type] --> B{sseClients 为空?}
    B -->|是| R1[return 静默不发送]
    B -->|否| C{包含该 userId?}
    C -->|否| R1
    C -->|是| D[sendEmitterMessage 构建 event]
    D --> E[emitter.send 写入连接]
    E -->|IOException| F[记日志 + remove 清理]
    E -->|成功| G[事件到达浏览器]
```

## 三、对外接口：一行调用

控制器加一个普通 GET 接口，浏览器地址栏就能触发推送（来源：课程源码 `SSEController.java`）：

```java
/**
 * SSE 发送单个消息
 */
@GetMapping("/sendMessage")
public Object sendMessage(@RequestParam String userId, @RequestParam String message) {
    SSEServer.sendMsg(userId, message, SSEMsgType.MESSAGE);
    return "OK";
}
```

注意它不是 SSE 端点——没有 `produces = text/event-stream`，返回的就是普通字符串 `"OK"`。SSE 连接（`/sse/connect`）和消息触发（`/sse/sendMessage`）是两条独立的 HTTP 通道，这正是 6-1 说的"SSE 单向、客户端另走普通请求"的结构。

## 四、实测：事件帧、静默空操作与 Broken pipe

验证环境与前几节一致（Spring Boot 3.5.0，temurin:21 容器运行）。用原始 socket 模拟浏览器连接，用 HTTP 调用触发推送。

**实验一：给在线用户发一条消息。** userA 先连接挂住，随后调用 `/sse/sendMessage?userId=userA&message=测试消息：你好，SSE！`，接口返回 200/`OK`；与此同时 userA 的 socket 第一次收到字节——响应头就此提交（呼应 6-3 的发现），紧跟着完整的事件帧：

```text
HTTP/1.1 200
Content-Type: text/event-stream
Transfer-Encoding: chunked

id:userA
data:测试消息：你好，SSE！
event:message

```

和 6-1 抓的"纯 `data:` 帧"对比，这是带自定义事件名的完整形态：`id`、`data`、`event` 三个字段按构建器的调用顺序写入同一块，最后用空行收束成一个事件；浏览器解析时不管字段顺序，只认空行边界，然后把这条消息分发给 `addEventListener('message'...)`? 不——分发给 `event:message` 对应的监听器。另外抓包里能看到 chunked 分片把 UTF-8 中文字节从中间切开，这是传输层现象，浏览器按字节流重组后内容完好，应用层无需关心。

**实验二：给从未连接的用户发消息。** `userId=nobody` 调用推送，返回 200/`OK`，服务端无任何日志——`containsKey` 不命中，静默跳过。接口永远"看起来成功"，是否送达要看接收端。

**实验三：死连接的暴露时机。** userB 连接后立刻断开（服务端还没发过任何数据，即 6-2 的僵尸连接场景），然后连续推送两次。真实日志如下：

```text
[3a] 第一次推送 -> HTTP 200 | body: OK        <- 静默成功，没有任何异常日志
[3b] 第二次推送 -> HTTP 200 | body: OK
ERROR com.itzixi.utils.SSEServer : SSE异常...ServletOutputStream failed to flush: java.io.IOException: Broken pipe
INFO  com.itzixi.utils.SSEServer : SSE连接被移除，移除的用户ID为：userB
ERROR com.itzixi.utils.SSEServer : SSE异常...                  <- onError 回调随后触发
INFO  com.itzixi.utils.SSEServer : SSE连接被移除，移除的用户ID为：userB
INFO  com.itzixi.utils.SSEServer : SSE完成...                  <- onCompletion 收尾
INFO  com.itzixi.utils.SSEServer : SSE连接被移除，移除的用户ID为：userB
```

第一次写之所以"成功"，是 TCP 的缓冲机制在兜底：数据进了发送缓冲区，对端已关闭这件事还没被感知；第二次写时内核回送的错误到达，`Broken pipe` 才真正抛出，`sendEmitterMessage` 的 catch 接住它、清理注册表，接着 `onError`、`onCompletion` 依次补触发（`remove` 幂等执行了三次，无害）。结论很实用：**给死连接推消息，异常可能延迟一次写才出现**；要做可靠的在线状态检测，就周期性推心跳，让"下一次写"尽早发生。

## 五、浏览器联调的最后一关：CORS

课程在浏览器里实测这一节时撞了墙：接口返回 OK，但 Live Server 打开的前端页面（5500 端口）对 9090 后端发起 SSE 连接时，控制台报出缺少 `Access-Control-Allow-Origin` 头的跨域错误——页面与后端不同源，浏览器把请求拦下了。本文验证走的是裸 HTTP 与同源部署，所以没遇到这一关；真实前后端分离联调必然遇到，如何放行跨源是下一节的主题。

## 小结

- 事件类型收进 `SSEMsgType` 枚举，`type` 对齐前端监听名；流式对话的黄金组合是 `ADD` 逐片推 + `FINISH` 收尾，对接不规范平台（如 ChatGLM v4 的字符串 done）时预留专类型。
- 发送分两层：`sendMsg` 做存在性判断（空表、无此用户均静默 return），`private` 的 `sendEmitterMessage` 用 `SseEmitter.event().id().data().name()` 组帧并 `send()`，IOException 即清理连接。
- 实测事件帧：带事件名的帧形如 `id:userA` + `data:内容` + `event:message` + 空行，字段顺序无关紧要；第一次 `send` 同时提交 HTTP 响应头。
- 死连接的暴露靠写：实测第一次写静默入缓冲，第二次写抛 `Broken pipe` 后才走 `remove` → `onError` → `onCompletion`；生产上用心跳让下一次写尽早发生。
- `/sse/sendMessage` 是普通接口、返回 "OK"，与 SSE 连接端点互为两条独立通道；浏览器跨源联调会被 CORS 拦截，解决方案见下一节。
