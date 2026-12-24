---
disableNunjucks: true
title: "ChatMemory 实现会话隔离：@MemoryId 给每个用户独立的记忆窗口"
date: 2026-11-24 09:52:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# ChatMemory 实现会话隔离：@MemoryId 给每个用户独立的记忆窗口

上一节用 `@AiService(chatMemory = "...")` 装好了记忆，但也留下一个隐患：整个应用共享同一个 `MessageWindowChatMemory`。解决办法是给接口方法加一个 `@MemoryId` 参数，把共享的一块记忆换成「按 ID 按需分发」的一组记忆：不同用户互不可见，同一用户还能同时开多个会话。机制全部基于真实 1.0.0-beta3 依赖编译运行验证。

## 共享记忆的两个事故现场

先想清楚共享记忆会坏在哪。场景一：**多用户混写**。A 用户刚说完「我是玄参」，B 用户紧接着问「你知道我是谁吗」，A 的自我介绍就在 B 的上下文里，B 的回答会莫名其妙地「认错人」，隐私也在用户之间串了门。场景二：**多会话需求**。同一个用户想把旧对话留在后台、新开一个干净的对话继续聊（就像聊天软件里的多个会话窗口），单个全局记忆窗口同样做不到：只有一份历史，没法「分身」。

记忆的重要性在这些场景里被放大得尤其明显：客服机器人要顺着用户前几句话上下文继续服务，多轮任务要基于此前步骤继续推进，会话内的分析、总结、闲聊全都建立在「前面说过什么」之上。可以说，记忆的正确性直接决定了对话类产品的下限——记忆一旦串了，其他能力做得再好也是错的。

## 解法三件套：@MemoryId、ChatMemoryProvider、注解装配

LangChain4j 的会话隔离由三个部件配合完成。第一步，接口方法声明记忆 ID（课程源码 `org/example/chatmemory/SeparateAssistant.java`）：

```java
package org.example.chatmemory;

import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.spring.AiService;

import static dev.langchain4j.service.spring.AiServiceWiringMode.EXPLICIT;

@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        chatMemoryProvider = "chatMemoryProvider")
public interface SeparateAssistant {
    String chat (@MemoryId int memoryId, @UserMessage String userMessage);
}
```

方法签名里多了 `@MemoryId int memoryId`：调用方每次对话都带上自己的唯一标识（业务上通常就是用户 ID 或会话 ID）。注解里不再用 `chatMemory` 指定单块记忆，而是改用 `chatMemoryProvider`，即一个「记忆提供者」。

第二步，实现这个提供者 bean（课程源码 `org/example/config/SeparateAssistantConfig.java`）：

```java
package org.example.config;

import dev.langchain4j.memory.chat.ChatMemoryProvider;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SeparateAssistantConfig {

    @Bean
    ChatMemoryProvider chatMemoryProvider(){
        return memoryId -> MessageWindowChatMemory.builder().id(memoryId)
                .chatMemoryStore( new InMemoryChatMemoryStore())
                .maxMessages(10).build();
    }
}
```

`ChatMemoryProvider` 是一个函数式接口（beta3 中唯一的抽象方法：`ChatMemory get(Object memoryId)`），lambda 的含义是：**给我一个 ID，我还你一块专属记忆**：`MessageWindowChatMemory.builder().id(memoryId).maxMessages(10).build()` 创建了以该 ID 命名、最多 10 条消息的独立窗口。这里还显式传入了 `InMemoryChatMemoryStore`：窗口里的消息最终存放在这个「记忆仓库」里，当前是内存版（重启即失），换成数据库等持久介质是后面两节的主题，这里先把骨架看明白。

第三步，把三者画成装配图：

```mermaid
flowchart LR
    U1[调用方 chat 1 我是玄参] --> P[动态代理]
    U2[调用方 chat 2 你是谁] --> P
    P -- 按 memoryId 寻址 --> PRV[ChatMemoryProvider]
    PRV -- id=1 --> W1[记忆窗口 1]
    PRV -- id=2 --> W2[记忆窗口 2]
    P -- 历史加新消息 --> L[大模型]
```

代理收到调用后，拿 `@MemoryId` 参数去 Provider 处领取对应窗口，再走「取历史 → 组装请求 → 存回响应」的老三样，只是每一步都发生在「当前 ID 的窗口」里。

为什么用 Provider 而不是预先建好一个 `Map<id, ChatMemory>`？Provider 的 lambda 只在「某个 ID 第一次来对话」时才被触发，窗口按需创建、惰性初始化，来一万个用户就有一万个窗口，没来过的用户不占任何资源。创建出来的窗口随后由框架托管（按 ID 缓存复用），业务代码不再接触它；你在 lambda 里只负责「声明每个窗口长什么样」（容量 10 条、用什么仓库存），生命周期与寻址交给框架。

## 测试：同一 ID 有记忆，不同 ID 互不可见

测试方法（课程源码 `ChatMemoryTest.chatMemory5`，三次调用两个 ID）：

```java
@Autowired
private SeparateAssistant separateAssistant;

@Test
public void chatMemory5() {
    String answer = separateAssistant.chat(1, "我是玄参");
    System.out.println(answer);
    String answer2 = separateAssistant.chat(1, "你知道我是谁吗？");
    System.out.println(answer2);
    String answer3 = separateAssistant.chat(2, "你知道我是谁吗？");
    System.out.println(answer3);
}
```

课程实际运行的结论：前两次调用（memoryId=1）构成完整对话，第二轮模型能基于第一轮自我介绍回答「玄参」的身份；第三次调用换成 memoryId=2 后，模型不再认识「玄参」——它看到的是一块全新的空记忆。

用无状态假模型把这次测试在本机跑一遍（与课程同构：`@MemoryId int` + `@UserMessage String` 接口，`AiServices.builder().chatLanguageModel(fake).chatMemoryProvider(provider).build()`，假模型打印每次请求实际收到的消息列表）：

```text
[FakeModel] 第1次请求，收到 1 条: USER:我是玄参
[FakeModel] 第2次请求，收到 3 条: USER:我是玄参  AI:好的，已收到第1次请求。  USER:你知道我是谁吗？
[FakeModel] 第3次请求，收到 1 条: USER:你知道我是谁吗？
```

三次请求的消息数 **1 → 3 → 1** 把隔离讲得明明白白：第 2 次请求自动携带了 ID=1 的完整历史（问-答交替三条），第 3 次请求只有新问题一条，因为 ID=2 的窗口是空的，ID=1 的历史没有泄漏一个字。同样的结构放在 Spring 工程里也一样成立：`@Bean ChatMemoryProvider` 加上注解里的 `chatMemoryProvider = "chatMemoryProvider"`，启动期完成装配，运行期按 ID 分发。

## memoryId 是 Object：业务标识随意接

看接口签名会发现 `ChatMemoryProvider.get(Object memoryId)` 的入参是 `Object`，`@MemoryId` 修饰的参数类型因此很自由：`int`、`long`、`String`、`UUID` 都可以，只要业务里能唯一标识一个「对话单元」就行。这个 ID 最终会作为 `ChatMemoryStore` 里的存储键，隔离在存储层就是靠它寻址。实践中它既可以是用户 ID（每人一块记忆），也可以是组合串（每人多块记忆，同时满足两个场景），例如：

```java
String memoryId = "user:" + userId + ":session:" + sessionSeq;
```

同一个用户换一个 `sessionSeq` 就得到一块全新记忆，旧会话原封不动地躺在自己的 ID 下面，随时可以切回去继续聊。唯一要注意的是：ID 不同，记忆不同；ID 相同，共享记忆，所以 ID 的生成规则要在业务侧定义清楚，别把「同一用户的新会话」误接到旧窗口上。另外，ID 若直接取用户 ID，业务侧还要做好鉴权，避免越权读到他人的会话。

## 小结

- 共享单个 `chatMemory` bean 的两大问题：多用户上下文互串（隐私与错乱）、同一用户无法同时拥有多个会话。
- 会话隔离三件套：接口方法加 `@MemoryId` 参数；`@Bean ChatMemoryProvider`（lambda：`memoryId -> MessageWindowChatMemory.builder().id(memoryId).maxMessages(10).build()`）；`@AiService` 注解里 `chatMemoryProvider = "bean名"`。
- 实测隔离效果：三次调用（ID=1、ID=1、ID=2）的消息数 1 → 3 → 1：同 ID 自动携带历史，不同 ID 从零开始。
- `memoryId` 类型为 Object，业务侧可用 int/long/UUID/String 等任意唯一标识，「一人一会话」或「一人多会话」都靠 ID 规则表达。
- `MessageWindowChatMemory` 内部的消息存放于 `ChatMemoryStore`（本节为 `InMemoryChatMemoryStore`），换持久化存储介质是后续两节的主题。
