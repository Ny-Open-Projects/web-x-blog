---
disableNunjucks: true
title: "ChatMemory 平滑切换存储介质：换 Store，不换代码"
date: 2026-11-24 09:58:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# ChatMemory 平滑切换存储介质：换 Store，不换代码

4-4 的源码剖析把记忆拆成了两层：策略层（窗口留多少）与仓库层（消息放哪里），两层通过 `ChatMemoryStore` 窄接口解耦。这一节兑现这个设计的收益：在装配处改一行代码，把默认的仓库换成别的实现，业务代码与策略配置纹丝不动。这一节同时会把 `InMemoryChatMemoryStore` 的内部结构看透：它名字里虽然带「InMemory」，本质仍然是内存，这正是下一节要自写 Store 换 Redis/MySQL 的动机。所有结论基于真实 1.0.0-beta3 依赖的反射检查与编译运行实测。

## 切换点在哪：builder 链上的一行 chatMemoryStore

先确认「默认」到底是什么。上一节源码里见过 `MessageWindowChatMemory` 内部有一个 `store` 字段，本机用反射直接把两种构造方式下的字段值打出来（真实 beta3，maven 容器运行）：

```java
MessageWindowChatMemory defaultMemory = MessageWindowChatMemory.withMaxMessages(10);
MessageWindowChatMemory explicitMemory = MessageWindowChatMemory.builder()
        .id(1)
        .chatMemoryStore(new InMemoryChatMemoryStore())
        .maxMessages(10)
        .build();

Field storeField = MessageWindowChatMemory.class.getDeclaredField("store");
storeField.setAccessible(true);
System.out.println("withMaxMessages(10) 默认 store = "
        + storeField.get(defaultMemory).getClass().getName());
System.out.println("builder().chatMemoryStore(...) 指定 store = "
        + storeField.get(explicitMemory).getClass().getName());
```

实测输出：

```text
withMaxMessages(10) 默认 store = dev.langchain4j.memory.chat.SingleSlotChatMemoryStore
builder().chatMemoryStore(...) 指定 store = dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore
```

与源码剖析的结论完全对上：`withMaxMessages(10)` 这类便捷工厂默认配的是单槽仓库 `SingleSlotChatMemoryStore`；而 builder 链上显式传入 `.chatMemoryStore(...)`，内部字段立刻换成你指定的实现。切换的完整代码就长这样（课程源码 `SeparateAssistantConfig` 的记忆提供者，`.chatMemoryStore(...)` 一行即切换点）：

```java
@Bean
ChatMemoryProvider chatMemoryProvider(){
    return memoryId -> MessageWindowChatMemory.builder().id(memoryId)
            .chatMemoryStore( new InMemoryChatMemoryStore())
            .maxMessages(10).build();
}
```

策略没变（还是 10 条的窗口）、接口没变（还是同一个 `SeparateAssistant`）、业务代码都没变，变的只有「消息放在哪个仓库」。这里能看出两条创建路径的差异：`withMaxMessages(int)` 是「快捷工厂」，帮你把仓库也默认配好，图省事；`builder()` 是「完整装配」，策略参数（id、maxMessages）与仓库参数（chatMemoryStore）各自独立可配。想要对存储介质有发言权，就必须走 builder 这条路，这也是为什么上一节的 Provider 代码里直接写的就是完整 builder 形态。

## InMemoryChatMemoryStore 内部：增删改查全在一张 Map

换过来的这个仓库长什么样？反编译还原它的真实实现（beta3 字节码）：

```java
// 反编译还原（beta3 真实字节码）
public class InMemoryChatMemoryStore implements ChatMemoryStore {
    private final Map<Object, List<ChatMessage>> messagesByMemoryId = new ConcurrentHashMap<>();

    public List<ChatMessage> getMessages(Object memoryId) {
        return messagesByMemoryId.computeIfAbsent(memoryId, k -> new ArrayList<>());
    }

    public void updateMessages(Object memoryId, List<ChatMessage> messages) {
        messagesByMemoryId.put(memoryId, messages);
    }

    public void deleteMessages(Object memoryId) {
        messagesByMemoryId.remove(memoryId);
    }
}
```

读、写、删三个方法，全部基于同一个 `ConcurrentHashMap`：**key 是 memoryId，value 是该会话的消息列表**。课程调试时的原话是「它基于哈希算法存储，key 是 ID，value 是会话列表」，说的就是这个结构。和单槽仓库对比着看很有意思：单槽是「一个仓库一块记忆」，多槽是「一个仓库管所有记忆」，前者靠构造时绑定 ID 守卫，后者天然按 ID 分槽。本机还顺带验证了一个细节：`getMessages` 里 `computeIfAbsent` 懒创建出来的列表类型：

```text
InMemoryChatMemoryStore 按ID懒创建的列表类型 = java.util.ArrayList
```

第一次碰到某个 memoryId 时才 new 一个 `ArrayList` 出来，没来过的会话不占内存，与上一节「惰性创建」的机制分析互相印证。

两个仓库的取舍也在这里看清了：单槽仓库把「一个仓库一块记忆」做成了硬约束，简单、零查找开销，适合框架内部「一块记忆配一个仓库」的固定搭配；多槽仓库把寻址交给 Map，天然支持动态增长的会话数，代价是多一层哈希查找并要应对并发——`ConcurrentHashMap` 的选择不是随手写的，多人同时对话时，`getMessages`/`updateMessages` 会被不同线程并发调用，普通 HashMap 在这里会有线程安全隐患。课程调试器里观察到「key=1 的 value 是一个按顺序排列的消息列表」，正是这张 Map 里某个 entry 的运行时模样。

## 「平滑」的含义：装配点一行，行为零漂移

换仓库真正要紧的不是「能换」，而是**换了以后一切行为保持不变**。用与 4-3 完全相同的三次调用（ID=1 两轮、ID=2 一轮）在显式指定 `InMemoryChatMemoryStore` 的 Provider 下重跑，假模型打印每次请求实际收到的消息（真实实测输出）：

```text
[FakeModel] 第1次请求，收到 1 条: USER:我是玄参
[FakeModel] 第2次请求，收到 3 条: USER:我是玄参  AI:好的，已收到第1次请求。  USER:你知道我是谁吗？
[FakeModel] 第3次请求，收到 1 条: USER:你知道我是谁吗？
```

消息数依然是 **1 → 3 → 1**：与默认仓库时的隔离行为完全一致。把它画成装配视角的图：

```mermaid
flowchart TB
    B1[业务代码 chat 调用] --> A[AiServices 组装]
    A --> M[MessageWindowChatMemory 策略不变]
    M -- getMessages updateMessages deleteMessages --> S1[SingleSlotChatMemoryStore 默认]
    M -- 换成 InMemoryChatMemoryStore 仅改装配点 --> S2
    S2[InMemoryChatMemoryStore 显式指定] --> MAP[(ConcurrentHashMap)]
```

策略层对仓库的唯一感知就是那三个接口方法，仓库实现是什么、数据结构是什么，它一概不知也不必知。这就是「平滑」的工程含义：替换发生在组合根（装配处），扩散半径被接口隔离到最小。将来从内存换到 MySQL，改动范围也是同一行，只是 new 的对象换掉。

这也是里氏替换原则在框架里的日常应用：所有仓库实现都遵守同一份契约（三个方法、按 ID 寻址、语义一致），策略层的代码逻辑对实现类零依赖。你可以把它理解为一次「接口级 A/B 测试」：同一份上层逻辑，底下跑两种存储，行为输出应当完全一致；如果出现差异，问题一定在实现类的契约遵守上，而不是上层逻辑。本节两次实测（默认仓库与显式仓库的隔离输出完全相同）就是这个道理的验证。

## 内存终究是内存：为自定义 Store 铺路

要泼一盆冷水：换成 `InMemoryChatMemoryStore` 并没有解决持久化问题，只是换了一种内存数据结构。课程在调试器里确认切换生效后，紧接着就点出了内存方案的两个风险：其一，内存资源宝贵，会话多了照样把内存打满；其二，机器重启或宕机，会话数据全部丢失，对业务来说不可接受。

破局思路其实在 4-4 就铺好了：`ChatMemoryStore` 是个只有三个方法的接口，自己实现它，存储位置就完全由你决定：存 Redis 也好、存 MySQL 也好，策略层与业务代码同样一行不改。下一节就来动手：自定义一个把消息落到数据库的 Store，把「内存会话」升级成「可持久化的会话」。

## 小结

- 切换存储介质只需要在 `MessageWindowChatMemory.builder()` 链上加一行 `.chatMemoryStore(仓库实例)`，实测默认仓库为 `SingleSlotChatMemoryStore`，显式指定后内部字段变为 `InMemoryChatMemoryStore`。
- `InMemoryChatMemoryStore` 的增删改查全部基于 `ConcurrentHashMap<Object, List<ChatMessage>>`，key 为 memoryId；`computeIfAbsent` 懒创建的列表实测为 `ArrayList`。
- 「平滑」的可验证含义：换仓库后隔离行为零漂移，三次调用消息数 1 → 3 → 1 与默认仓库完全一致；改动半径被 `ChatMemoryStore` 接口锁在装配点一行。
- 无论哪种内存仓库，容量与持久化风险不变，自定义 Store 落库是必经之路，下一节实战。
