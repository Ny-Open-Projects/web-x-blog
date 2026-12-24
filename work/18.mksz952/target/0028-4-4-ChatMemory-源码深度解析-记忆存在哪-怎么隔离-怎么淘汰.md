---
disableNunjucks: true
title: "ChatMemory 源码深度解析：记忆存在哪、怎么隔离、怎么淘汰"
date: 2026-11-24 09:54:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# ChatMemory 源码深度解析：记忆存在哪、怎么隔离、怎么淘汰

前几节我们把 ChatMemory 当黑盒用：窗口开 10 条、`@MemoryId` 一传就自动隔离。这一节把黑盒打开，回答三个最核心的问题：记忆存在哪？会话隔离靠什么数据结构？窗口淘汰到底怎么执行？读源码不是炫技：知道记忆存在内存里，你才会预判「重启丢历史」的事故；知道隔离靠 Map 分发，你才能定位「串会话」的 bug；知道淘汰的执行点，你才能解释「为什么长对话只记得最近几句」。所有结论都来自对真实 1.0.0-beta3 字节码的反编译（javap），与课程调试器里观察到的现象互相印证。

## 两层抽象：记忆策略与记忆仓库

打开源码第一眼就能看到，「记忆」在 LangChain4j 里被拆成了两层：

- **策略层**：`ChatMemory` 接口及其实现（本课程的 `MessageWindowChatMemory`），决定「留什么、留多少、怎么裁」。核心方法：`id()`、`add()`、`messages()`、`clear()`。
- **仓库层**：`ChatMemoryStore` 接口，决定「消息最终放在什么介质上」。beta3 反编译出的接口只有三个方法：

```java
public interface ChatMemoryStore {
    List<ChatMessage> getMessages(Object memoryId);
    void updateMessages(Object memoryId, List<ChatMessage> messages);
    void deleteMessages(Object memoryId);
}
```

一个存、一个取改、一个删，全部以 memoryId 寻址。策略层不管消息放在内存还是数据库，仓库层不管什么窗口策略，两边通过这个窄接口解耦，换存储介质不动策略代码。这正是后面「平滑切换存储介质」一节的设计基础。

用 Java 工程师熟悉的类比：`ChatMemory` 之于 `ChatMemoryStore`，就像 JPA 之于 JDBC，或者缓存抽象 `Cache` 之于具体的 Caffeine、Redis 实现：上层定义「语义」（窗口多大、淘汰谁），下层定义「物理」（存内存还是存数据库）。你在应用代码里始终面向 `ChatMemory` 编程，物理介质只在装配处出现一次。

```mermaid
flowchart TB
    subgraph strategy[记忆策略层 ChatMemory]
        MWM[MessageWindowChatMemory id maxMessages add messages clear]
    end
    subgraph storelayer[记忆仓库层 ChatMemoryStore 接口]
        S1[InMemoryChatMemoryStore Map 按 id 分槽]
        S2[SingleSlotChatMemoryStore 单槽 List]
    end
    MWM -- getMessages updateMessages deleteMessages --> S1
    MWM -- 同一接口可替换 --> S2
```

## 仓库的两个实现：一个多槽 Map，一个单槽 List

beta3 里仓库层有两个实现，分工明确。

第一个是 **`InMemoryChatMemoryStore`（多槽）**。反编译它的字段与构造器，答案一目了然：

```java
// 反编译还原（beta3 真实字节码）
public class InMemoryChatMemoryStore implements ChatMemoryStore {
    private final Map<Object, List<ChatMessage>> messagesByMemoryId = new ConcurrentHashMap<>();

    public List<ChatMessage> getMessages(Object memoryId) {
        return messagesByMemoryId.computeIfAbsent(memoryId, k -> new ArrayList<>());
    }
    // updateMessages / deleteMessages 同理按 key 操作这个 Map
}
```

一个 `ConcurrentHashMap`，key 是 memoryId，value 是该会话的消息列表。会话隔离在这一层就已经成立了：不同 ID 在 Map 里就是不同的 entry。它天然配合上一节的 `ChatMemoryProvider` 场景使用。

第二个是 **`SingleSlotChatMemoryStore`（单槽）**，名字里的「单槽」就是答案：整个仓库只有一块消息列表，且**死死绑定一个 memoryId**。反编译还原如下：

```java
// 反编译还原（beta3 真实字节码）
class SingleSlotChatMemoryStore implements ChatMemoryStore {
    private List<ChatMessage> messages;
    private final Object memoryId;

    public List<ChatMessage> getMessages(Object memoryId) {
        this.checkMemoryId(memoryId);
        return this.messages;
    }

    public void updateMessages(Object memoryId, List<ChatMessage> messages) {
        this.checkMemoryId(memoryId);
        this.messages = messages;
    }

    public void deleteMessages(Object memoryId) {
        this.checkMemoryId(memoryId);
        this.messages = new ArrayList<>();
    }

    private void checkMemoryId(Object memoryId) {
        if (!this.memoryId.equals(memoryId)) {
            throw new IllegalStateException(
                "This chat memory has id: " + this.memoryId
                + " but an operation has been requested on a memory with id: " + memoryId);
        }
    }
}
```

它底层就是一个 `List<ChatMessage>`，增、删、改全部落在这个内存级列表上，这就是课程打断点得出的结论：「默认的存储是内存级别」。有趣的是 `checkMemoryId` 这个守卫：单槽仓库拿着自己绑定的 ID，任何带着别的 ID 进来的操作都会抛 `IllegalStateException`，框架用这种「笨办法」保证单槽仓库永远不会被错误寻址。

单槽仓库什么时候出场？当你用 `AiServices.builder(...).chatMemory(memory)` 或注解里 `chatMemory = "..."` 装配**一块**共享记忆（没有走 Provider）时，框架为每块记忆内部各配一个单槽仓库，一个窗口配一个仓库，一一对应。而 Provider 模式下每个新 ID 都要新建窗口，框架就换成多槽的 `InMemoryChatMemoryStore` 统一收纳。无论哪种用法，你多半都不会直接 new 这些仓库类，但知道它们的存在，调试时看到 `SingleSlotChatMemoryStore` 就不会一头雾水。

## 隔离的真相：chatMemories Map 按 memoryId 分发

上一节的现象（ID=1 有历史、ID=2 空白）在源码层的解释集中在 `ChatMemoryService`。反编译它的字段：

```java
public class ChatMemoryService {
    public static final String DEFAULT;
    private ChatMemory defaultChatMemory;                       // 无 @MemoryId 时共用
    private Map<Object, ChatMemory> chatMemories;               // 有 @MemoryId 时按 ID 分发
    private ChatMemoryProvider chatMemoryProvider;
    // getOrCreateChatMemory / evictChatMemory / clearAll / getChatMemoryIDs ...
}
```

关键方法 `getOrCreateChatMemory` 的字节码里出现了最具解释力的一个调用：**`chatMemories.computeIfAbsent(memoryId, provider.get(...))`**：记忆 Map 里没有这个 ID 就调 Provider 现场建一块，有就直接复用。整条链路如下：

```mermaid
flowchart LR
    C[调用 chat memoryId 1] --> SVC[ChatMemoryService]
    SVC -- computeIfAbsent 按需创建 --> MAP[chatMemories Map]
    MAP -- id=1 --> M1[Memory 1 窗口]
    MAP -- id=2 --> M2[Memory 2 窗口]
    M1 -- 内部委派存取 --> ST[ChatMemoryStore]
```

课程调试时看到的 `chatMemories` 里躺着两个 entry（key 为 1 和 2，value 各是一个 `MessageWindowChatMemory`，里面分别是各自会话的请求与响应消息），就是这张图的运行时快照。想亲手验证的话，在 IDEA 里对 `chat` 调用打断点后 Evaluate Expression，顺着 `assistant -> chatMemoryService -> chatMemories` 一路点进去，就能看到同款结构：反编译看到的是静态事实，调试器看到的是运行时刻，两者拼在一起才是完整的源码认知。另外，服务里那个 `defaultChatMemory` 字段服务于「方法上没有 `@MemoryId` 参数」的 AiService：没有 ID 可寻址的调用，一律落到一块默认记忆上；第 4-2 节「全局共享一块记忆」的写法，在源码层对应的就是这个 default 槽。会话隔离没有任何魔法，就是一个按 memoryId 索引的 Map 加惰性创建。

## 窗口淘汰：add() 里的 ensureCapacity

最后看 `MessageWindowChatMemory.add()`——「最多 10 条」这句话的字节码级实现。反编译出的执行顺序：

```java
// 反编译还原（beta3 真实字节码，节选自 add(ChatMessage)）
public void add(ChatMessage message) {
    List<ChatMessage> messages = messages();
    if (message instanceof SystemMessage) {
        Optional<SystemMessage> maybeSystem = findSystemMessage(messages);
        if (maybeSystem.isPresent()) {
            if (maybeSystem.get().equals(message)) {
                return;                          // 相同的系统消息：直接跳过，不重复入列
            }
            messages.remove(maybeSystem.get());  // 不同的系统消息：替换旧的
        }
    }
    messages.add(message);
    ensureCapacity(messages, maxMessages);       // 超出窗口则淘汰
    store.updateMessages(id, messages);          // 写回仓库
}
```

三个细节都值得记住。**其一，SystemMessage 特殊对待**：相同的系统消息不会被重复添加；不同的系统消息会顶替旧的，于是一个窗口里永远只有一份最新的角色设定。**其二，淘汰发生在 `ensureCapacity` 里**：只要列表超过 `maxMessages`，就从头部移除消息，字节码里还能看到框架留下的日志线索：「Evicting the following message to comply with the capacity requirement」。更讲究的是，若列表头部第一条是 `SystemMessage`，淘汰会跳过它从下一条开始（角色设定永不被挤出窗口）。**其三，工具消息配对保护**：当被淘汰的 `AiMessage` 携带工具调用请求时，淘汰会连带处理紧跟其后的 `ToolExecutionResultMessage`，避免历史里出现「只有调用没有结果」的断头记录，否则模型看到残缺的工具链路会困惑甚至报错。

把这些拼起来，前三节的所有现象都有了源码级答案：隔离靠 `chatMemories` Map 按 ID 分发；默认存储是内存里的 List（重启即失）；淘汰在 `add()` 写回仓库前执行，窗口里留下的永远是「系统设定 + 最近若干条问答」。

## 小结

- ChatMemory 是两层抽象：策略层（`ChatMemory`，管留什么）与仓库层（`ChatMemoryStore`，管放哪里），三个仓库方法全部以 memoryId 寻址。
- `InMemoryChatMemoryStore` 是一个 `ConcurrentHashMap<Object, List<ChatMessage>>`，天然多槽；`SingleSlotChatMemoryStore` 只有一块 List 且用 `checkMemoryId` 死守绑定 ID，增删改全是内存级操作。
- 会话隔离的实现是 `ChatMemoryService` 里的 `chatMemories` Map 加 `computeIfAbsent(memoryId, provider.get)`——按需创建、惰性初始化，调试器里看到的两个 entry 就是它的运行时快照。
- `add()` 的完整链路：SystemMessage 去重或替换 → 追加消息 → `ensureCapacity` 按 `maxMessages` 从头部淘汰（SystemMessage 免疫淘汰、工具消息成对淘汰）→ `updateMessages` 写回仓库。
- 默认存储在内存意味着应用一重启所有记忆清零，对话量一大还会持续吃 JVM 内存、有打满（OOM）的风险，这正是下一节讨论「为记忆选存储介质」的直接动机。
