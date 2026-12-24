---
disableNunjucks: true
title: "ChatMemory 自定义整合 MySQL：把会话记忆写进数据库"
date: 2026-11-24 10:00:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# ChatMemory 自定义整合 MySQL：把会话记忆写进数据库

上一节把仓库换成了 `InMemoryChatMemoryStore`，但内存终究是内存。这一节动手写真正的持久化：**自己实现 `ChatMemoryStore`，把消息落到 MySQL**，再接回 `@MemoryId` + Provider 的装配链，让每个会话的记忆跨重启存活。整个方案在本机用真实 beta3 依赖 + mysql:8.0 容器做了端到端实测——包括一个漂亮的证据：程序重启后再次调用，历史直接从数据库读回。

## 准备工作：驱动、连接配置与一张表

课程选用的数据库访问工具是 **Hutool**（一个轻量 Java 工具库，`Db`/`Entity` 封装了原生 JDBC），pom 里加两个坐标（版本与课程工程一致）：

```xml
<!-- Hutool 工具包：Db/Entity 操作 MySQL -->
<dependency>
    <groupId>cn.hutool</groupId>
    <artifactId>hutool-all</artifactId>
    <version>5.8.30</version>
</dependency>
<!-- MySQL 驱动 -->
<dependency>
    <groupId>mysql</groupId>
    <artifactId>mysql-connector-java</artifactId>
    <version>8.0.30</version>
</dependency>
```

连接信息放在 `resources/db.setting`（Hutool 约定的配置文件，`Db.use()` 默认从这里读取）：

```properties
## db.setting文件
url = jdbc:mysql://localhost:3306/langchain4j
user = root
pass = 123456789
## 可选配置
showSql = true
```

然后在数据库里建表。表很简单：**一行存一个会话的完整消息列表**（课程设计的 `chat_msg` 表，本机在 mysql:8.0 容器里实测建表成功）：

```sql
CREATE TABLE chat_msg (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    uid         VARCHAR(64) NOT NULL,   -- memoryId：会话唯一标识
    message     MEDIUMTEXT,             -- 该会话全部消息的 JSON 文本
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

`uid` 与 `message` 是业务列：前者对应 `@MemoryId` 传入的会话标识，后者存的是「整段对话序列化后的 JSON」。两个时间列由数据库自动维护，Store 代码完全不碰。插一句题外话：这种「一行存一段对话」的宽行设计，与 4-5 一节「一行存一条消息」的窄行设计是两种流派：宽行读写都是单行操作、SQL 简单，窄行便于按条统计与检索。课程选了宽行，配合 10 条的窗口上限，单行 JSON 体积可控，是很务实的取舍。另外两条工程提醒：`uid` 列记得建索引（上面课程示意表省略了），按会话读写是这条链路最高频的操作；对话表增长很快，冷数据要定期归档，避免单表无限膨胀。

## PersistentChatMemoryStore：三个方法的落库翻译

核心类实现 `ChatMemoryStore` 接口，把三个方法翻译成数据库操作（课程源码 `PersistentChatMemoryStore.java` 原文，已实测编译运行）：

```java
package org.example.chatmemory;

import cn.hutool.db.Db;
import cn.hutool.db.Entity;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import lombok.SneakyThrows;

import java.util.ArrayList;
import java.util.List;

import static dev.langchain4j.data.message.ChatMessageDeserializer.messagesFromJson;
import static dev.langchain4j.data.message.ChatMessageSerializer.messagesToJson;

public class PersistentChatMemoryStore implements ChatMemoryStore {

    @Override
    @SneakyThrows
    public List<ChatMessage> getMessages(Object memoryId) {
        //根据memoryId去chat_msg查询内容，会话内容
        Entity chatMsg = Db.use().get(Entity.create("chat_msg").set("uid", memoryId));
        if (chatMsg != null) {
            String message = chatMsg.getStr("message");
            List<ChatMessage> chatMessages = messagesFromJson(message);
            return chatMessages;
        } else {
            return new ArrayList<>();
        }
    }

    @Override
    @SneakyThrows
    public void updateMessages(Object memoryId, List<ChatMessage> messages) {
        Entity chatMsg = Db.use().get(Entity.create("chat_msg").set("uid", memoryId));
        if (chatMsg != null) {
            Db.use().update(
                    Entity.create("chat_msg").set("message", messagesToJson(messages)), //修改的数据
                    Entity.create("chat_msg").set("uid", memoryId) //where条件
            );
        } else {
            Db.use().insert(
                    Entity.create("chat_msg")
                            .set("uid", memoryId)
                            .set("message", messagesToJson(messages))
            );
        }
    }

    @Override
    @SneakyThrows
    public void deleteMessages(Object memoryId) {
        Db.use().del(
                Entity.create("chat_msg").set("uid", memoryId)//where条件
        );
    }
}
```

三个方法的职责划分：`getMessages` 按 uid 查行，查到就把 `message` 列的 JSON 反序列化成消息列表，查不到返回空列表（新会话的第一条消息进来时历史本来就是空的）；`updateMessages` 做的是「**不存在则新增、存在则修改**」的双语义：策略层每次 `add` 都会全量写回窗口内容，Store 只需把最新列表覆盖进 `message` 列；`deleteMessages` 按 uid 删行。`@SneakyThrows`（Lombok 提供）把 JDBC 的受检异常转为非受检，保持接口签名干净。

序列化用 LangChain4j 自带的两个静态工具（beta3 真实 API，javap 确认）：`ChatMessageSerializer.messagesToJson(List<ChatMessage>)` 与 `ChatMessageDeserializer.messagesFromJson(String)`，框架负责把四种消息对象变成 JSON，Store 只管搬运字符串。这个细节决定了**自定义 Store 里完全不需要手写消息的序列化协议**。

代码里有两个值得琢磨的设计。其一，写路径是**全量覆盖**而不是增量追加：策略层每次 `add` 都把当前窗口的完整列表写回，Store 直接整列覆盖。多一次查询的开销换来了无状态的简单实现，不用担心增量逻辑出错，且窗口封顶 10 条，单行体积可控，这买卖划算。其二，`updateMessages` 开头先 `get` 一次判断存在性，正是 4-4 里「窗口写回仓库前必然经历」的标准动作的镜像：仓库层的 `updateMessages` 语义本来就被定义为「以传入列表为准、全量替换」，不存在行时自然要转为插入。

## 接上 AiService：Provider 指向新仓库

装配代码与 4-3 逐字同构，只是 Provider 里 new 的仓库换掉。先加一个新 Provider bean（课程源码 `SeparateAssistantConfig`，与内存版 Provider 并存）：

```java
@Bean
ChatMemoryProvider chatMemoryMySqLProvider(){
    return memoryId -> MessageWindowChatMemory.builder().id(memoryId)
            .chatMemoryStore( new PersistentChatMemoryStore())
            .maxMessages(10).build();
}
```

再定义使用它的 AiService 接口（课程源码 `SeparateMySqlAssistant.java`）：

```java
@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        chatMemoryProvider = "chatMemoryMySqLProvider")
public interface SeparateMySqlAssistant {

    @UserMessage("你是我的好朋友，请用广州话来回答我的问题，{{message}}")
    String chat (@MemoryId int memoryId , @V("message") String userMessage);
}
```

注解里 `chatMemoryProvider` 的值对应上面的 bean 方法名；方法上的提示词模板属于下一章的提示词主题，此处不影响记忆链路。

留意课程工程的编排方式：`chatMemoryProvider`（内存版）与 `chatMemoryMySqLProvider`（MySQL 版）两个 bean 并存，`SeparateAssistant` 与 `SeparateMySqlAssistant` 两个接口各挂一个。同一份业务语义，装配两套存储，想灰度切换或出问题时回滚，改一行注解里的 bean 名即可。这也是把「选介质」收敛到装配处的又一实证。

## 端到端实测：历史真的从数据库读回来了

本机实测方案：模型用一个打印「每次请求实际收到几条消息」的假模型（真实大模型请求无 Key 会 401，不影响验证存储链路），Provider 使用上述 `PersistentChatMemoryStore`，MySQL 是 `mysql:8.0` 容器。装配代码与 4-3 的隔离验证逐字一致，唯一差别就是 Provider 里 new 的仓库对象，这恰好也是对「平滑切换」承诺的一次复检。第一次运行（全新空表），三次调用（ID=1、ID=1、ID=2）：

```text
[SQL] -> INSERT INTO `chat_msg` (`uid`, `message`) VALUES (?, ?)
[FakeModel] 第1次请求，收到 1 条: USER:我是玄参
[SQL] -> UPDATE `chat_msg` SET `message` = ?  WHERE `uid` = ?
[SQL] -> UPDATE `chat_msg` SET `message` = ?  WHERE `uid` = ?
[FakeModel] 第2次请求，收到 3 条: USER:我是玄参  AI:好的，已收到第1次请求。  USER:你知道我是谁吗？
[SQL] -> UPDATE `chat_msg` SET `message` = ?  WHERE `uid` = ?
[SQL] -> INSERT INTO `chat_msg` (`chat_msg`.uid...) VALUES (?, ?)   -- uid=2 新会话首次落库
[FakeModel] 第3次请求，收到 1 条: USER:你知道我是谁吗？
```

消息数依然是熟悉的 **1 → 3 → 1**，但这一次的语义完全不同：第 2 次请求那 3 条历史是**从 MySQL 读出来、反序列化、再装进 ChatRequest** 的。Hutool 的 SQL 日志把每次 `SELECT`/`INSERT`/`UPDATE` 都打在了控制台上，读写路径全程可见。跑完后查库，落盘数据一目了然：

```text
id  uid  message_head（message 列前 130 字符）                            create_time
1   1    [{"contents":[{"text":"我是玄参","type":"TEXT"},"type":"USER"}...
2   2    [{"contents":[{"text":"你知道我是谁吗？","type":"TEXT"}...
```

更有说服力的是**跨重启验证**：同一套代码在另一个全新的 JVM（另一个容器进程）里再次运行，第 1 次请求直接收到了 5 条消息——那正是上一次进程落库的完整历史。这一幕值得细看：新进程里 `chatMemories` Map 是空的，代理按 ID 找 Provider 领窗口，窗口向 Store 要历史，Store 从 MySQL 读出 JSON 反序列化回 `ChatMessage` 对象，塞进请求发给模型，整条链路没有任何一行代码知道「这是跨了一次重启的」。内存方案里不可能发生的事，在持久化方案里成了默认行为。课程在真实环境跑完后同样到数据库里确认了两行会话数据，「代码没报错 + 表里有数据」，持久化链路闭环。

```mermaid
flowchart LR
    P[代理 add 响应] --> W[窗口策略 10 条]
    W -- updateMessages 全量写回 --> D{chat_msg 有该 uid}
    D -- 无 --> I[insert 新行]
    D -- 有 --> U[update message 列]
    I --> DB[(MySQL chat_msg)]
    U --> DB
    N[下次调用] -- getMessages 读回 JSON 反序列化 --> DB
```

## 小结

- 自定义持久化 Store 的三步：加驱动与 Hutool 依赖、`db.setting` 配连接、实现 `ChatMemoryStore` 三个方法。
- 存储模型是「一行一会话」：`uid` 存 memoryId，`message` 存整段对话的 JSON；序列化交给框架自带的 `messagesToJson`/`messagesFromJson`，Store 不手写协议。
- `updateMessages` 承担「存在则 UPDATE、不存在则 INSERT」的双语义，因为策略层每次 `add` 都全量写回窗口。
- 端到端实测：新会话 INSERT、历史会话 UPDATE，第二次调用收到 3 条从 MySQL 读回的历史；跨 JVM 重启后历史依然可用，持久化的核心收益得到实锤。
- 下一节细看 `message` 列里 JSON 的数据格式，弄清框架到底存了什么。
