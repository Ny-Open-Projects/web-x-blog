---
disableNunjucks: true
title: "手把手构建 Spring SSE 服务器：SseEmitter 连接管理与生命周期实测"
date: 2026-11-23 09:42:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 手把手构建 Spring SSE 服务器：SseEmitter 连接管理与生命周期实测

上一节看清了 SSE 的原理和线缆格式，这一节动手搭服务端骨架。Spring MVC 内置了 `SseEmitter`（SSE 发射器）：一个用户一个发射器，集中放进并发安全的 Map 统一管理，再用超时、完成、异常三个生命周期回调把失效连接清理干净。除了搭建过程，这一节用四组实测回答三个关键问题：超时参数写 0 为什么等于永不超时？默认超时真的像传说中的那样是 30 秒吗？以及一个容易忽略的坑，为什么「没发过数据的连接」感知不到客户端断开。

## 一、SseEmitter 是什么，为什么选它

`SseEmitter` 是 `org.springframework.web.servlet.mvc.method.annotation` 包下的 Spring MVC 内置类，不需要任何额外依赖。控制器方法只要返回一个 `SseEmitter`，Spring 就会为这次请求开启 Servlet 异步模式：HTTP 连接保持打开、响应头按 `text/event-stream` 处理，此后**任何线程**拿到这个 emitter 调用 `send()`，都能往这条连接里写 SSE 事件：

```mermaid
sequenceDiagram
    participant H as 浏览器
    participant C as Controller
    participant M as SseEmitter 注册表
    participant T as 其他线程 业务/推送

    H->>C: GET /sse/connect?userId=zhangsan
    C->>M: connect(userId) 创建 emitter 并登记
    C-->>H: 返回 emitter 连接保持打开
    T->>M: sendMsg(zhangsan, 内容)
    M-->>H: SSE 事件推到 zhangsan 的连接
```

上一章其实还有另一种写法：控制器直接返回 `Flux<String>` 并声明 `text/event-stream`。两者都能做 SSE，差别在**控制粒度**：`Flux` 的推送和「这一次请求」绑死，数据源定了就顺着流下去；而 `SseEmitter` 把连接变成一个**可持有的对象**：存进 Map、按 userId 定点推送、跨请求存活。聊天场景要求「给指定用户推指定消息」，所以课程选 `SseEmitter` 自己管理连接。

## 二、连接注册表：ConcurrentHashMap

要「按人推送」，就得记录「哪个用户对应哪条连接」。课程用一个静态 Map 做注册表，键是 userId，值是 emitter。选 `ConcurrentHashMap` 而不是普通 HashMap，是因为 SSE 连接的生命周期事件（创建、超时、异常、完成）发生在 Tomcat 的不同线程里，注册表的写入和删除是并发发生的，普通 HashMap 在并发读写下可能出问题。这个注册表也是后面几节的基石：单发消息、群发消息、强制踢人，全靠它按 userId 查找。

## 三、SSEServer 完整代码

下面是本节构建的完整实现（来源：课程源码 `com/itzixi/utils/SSEServer.java` 的连接管理部分，发送消息的 `sendMsg` 系列方法在 6-4 和 6-6 节补充）：

```java
package com.itzixi.utils;

import lombok.extern.slf4j.Slf4j;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;

/**
 * @ClassName SSEServer
 * @Author 风间影月
 * @Version 1.0
 * @Description SSEServer
 **/
@Slf4j
public class SSEServer {

    // 存放所有用户
    private static final Map<String, SseEmitter> sseClients = new ConcurrentHashMap<>();

    /**
     * @Description: 连接SSE服务
     * @Author 风间影月
     * @param userId
     * @return SseEmitter
     */
    public static SseEmitter connect(String userId) {

        // 设置超时时间，0L表示不超时（永不过期）；默认是30秒，超时未完成任务则会抛出异常
        SseEmitter sseEmitter = new SseEmitter(0L);

        // 注册回调方法
        sseEmitter.onTimeout(timeoutCallback(userId));
        sseEmitter.onCompletion(completionCallback(userId));
        sseEmitter.onError(errorCallback(userId));

        sseClients.put(userId, sseEmitter);

        log.info("SSE连接创建成功，连接的用户ID为：{}", userId);

        return sseEmitter;
    }

    public static Consumer<Throwable> errorCallback(String userId) {
        return Throwable -> {
            log.error("SSE异常...");
            // 移除用户连接
            remove(userId);
        };
    }

    public static Runnable timeoutCallback(String userId) {
        return () -> {
            log.info("SSE超时...");
            // 移除用户连接
            remove(userId);
        };
    }

    public static Runnable completionCallback(String userId) {
        return () -> {
            log.info("SSE完成...");
            // 移除用户连接
            remove(userId);
        };
    }

    public static void remove(String userId) {
        // 删除用户
        sseClients.remove(userId);
        log.info("SSE连接被移除，移除的用户ID为：{}", userId);
    }

}
```

几个设计点值得展开。**超时参数 `0L`**：`SseEmitter` 构造器接收超时毫秒数，传 0 表示永不超时，大模型回答可能几十秒才完，30 秒级别的默认超时会中途掐断连接，所以这里显式关闭。这是课程演示的取舍；生产环境连接常驻会占资源，更稳妥的做法是设一个够长的超时（比如 30~60 秒）并配合心跳清理。**三个回调的签名不同**：`onTimeout` 和 `onCompletion` 收 `Runnable`，`onError` 收 `Consumer<Throwable>`（错误发生时能拿到异常对象）。**`remove` 单独抽方法且是 public**：三个回调的清理逻辑完全一样，抽出来避免复制三遍；public 则让外部（比如管理接口）可以强制断开某个用户。**回调都「背着 userId」**：注册时就把 userId 绑进闭包，事件发生时不用再问「这是谁的连接」。

控制器入口很小，返回 emitter 即可：

```java
@RestController
@RequestMapping("/sse")
public class SSEController {

    @GetMapping("/connect")
    public SseEmitter connect(@RequestParam String userId) {
        return SSEServer.connect(userId);
    }
}
```

## 四、生命周期实测：0L、3 秒与默认 30 秒

课程注释里「默认是 30 秒」这句话值得较真。验证环境：Spring Boot 3.5.0，maven 容器打包、temurin:21 容器运行（未提供 .env，`ignoreIfMissing` 保证正常启动）。我在验证工程里加了两个实验端点：`/sse/connect/short` 用 `new SseEmitter(3000L)` 显式 3 秒超时，`/sse/connect/default` 用无参构造取默认超时。用原始 socket 直连观察连接何时被服务端关闭：

```text
[1] 0L emitter:      held 40.4s | bytes=0 | closed_by_server=False   -> 永不超时，挂 40 秒纹丝不动
[3] 3000L emitter:   closed after 3.4s | 客户端收到 HTTP/1.1 503 + JSON 错误体
[4] default emitter: closed after 30.9s | 服务端主动关断              -> "默认 30 秒"实测属实
```

0L 的连接挂了 40 秒既无数据也无关断，远超 30 秒默认值仍活着，证实「0 = 永不超时」；3 秒的连接在 3.4 秒被服务端关闭（异步超时后 Tomcat 回了一个 503 错误响应）；无参构造的连接在 30.9 秒被关断，课程注释里的「默认 30 秒」得到实证。

服务端日志把回调的触发顺序记了下来（以 3 秒超时的 lisi 为例，wangwu 相同）：

```text
INFO  com.itzixi.utils.SSEServer : SSE超时...
INFO  com.itzixi.utils.SSEServer : SSE连接被移除，移除的用户ID为：lisi
INFO  com.itzixi.utils.SSEServer : SSE完成...
INFO  com.itzixi.utils.SSEServer : SSE连接被移除，移除的用户ID为：lisi
```

注意这里暴露的一个细节：**超时之后「完成」回调也会跟着触发**，于是 `remove` 被执行了两次。这无害（`Map.remove` 对不存在的键是幂等操作），但解释了为什么日志里每个超时用户有两条「被移除」。顺带一提，开发时每次重启应用都会卡上十几秒，那是 Spring 在逐个切断旧 SSE 连接，属正常现象，赶时间可以直接强杀进程。完整生命周期可以用一张图收束：

```mermaid
flowchart TD
    A[connect 创建 emitter 并登记] --> B{连接存活期间}
    B -->|超过超时时间| T[onTimeout 触发]
    B -->|发送过程抛 IOException| E[onError 触发]
    B -->|正常结束| C[onCompletion 触发]
    T --> F[remove 清理注册表]
    E --> F
    C --> F
```

## 五、一个容易忽略的坑：没写过数据的连接感知不到断开

实测还发现一个反直觉现象：客户端（zhangsan、userA、userB）在挂住几秒到 40 秒后**主动断开**，服务端日志里却没有出现任何一条对应的移除记录，`sseClients` 里这三个连接一直留着。

原因是 TCP 的机制：服务端从未在这条连接上写过数据，也就从未因对端消失而收到写失败（IOException），异步请求又设置了永不超时，于是这条「僵尸连接」会一直占着注册表。这恰恰说明了两件事：其一，`remove` 必须挂在回调里，靠超时/完成兜底清理；其二，工程上最好加**心跳**：服务端每隔一段时间 `send()` 一条心跳消息（发一条空的 comment 事件即可，就是单独一个空行，客户端无感知），写过数据的连接一旦客户端消失，下一次写就会抛 IOException 触发 `onError`，死连接立刻现形。后续章节实现消息推送后，这条链路会自然跑起来。

## 小结

- `SseEmitter` 是 Spring MVC 内置的 SSE 连接对象：控制器返回它即进入异步长连接模式，任何线程持有了它都能 `send()` 推送。
- 选 `SseEmitter` 而非直接返回 `Flux` 的理由是「按用户管理连接」：userId → emitter 的 `ConcurrentHashMap` 注册表支持定点推送与强制断开。
- 超时三态实测：`new SseEmitter(0L)` 永不超时（挂 40 秒无恙）；`new SseEmitter()` 默认约 30 秒关断（实测 30.9 秒）；显式毫秒数到点关断（3000L 实测 3.4 秒，客户端收到 503）。
- 三个生命周期回调中，`onTimeout`/`onError`/`onCompletion` 最终都会走到 `remove` 清理注册表；超时后完成回调会补触发，`remove` 幂等执行两次无害。
- 没写过数据的连接感知不到客户端断开（无写失败即无 onError），清理靠超时兜底；生产实践应加服务端心跳让死连接尽快暴露。
