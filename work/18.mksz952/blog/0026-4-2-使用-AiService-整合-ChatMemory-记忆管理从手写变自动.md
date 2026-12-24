---
disableNunjucks: true
title: "使用 AiService 整合 ChatMemory：记忆管理从手写变自动"
date: 2026-11-24 09:50:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 使用 AiService 整合 ChatMemory：记忆管理从手写变自动

上一节我们手动把历史消息拼进请求，让模型表现出了「记忆」。但手动方案有个明显的天花板：第三轮对话要把第一、二轮的全部请求和响应都拼进去，第四轮、第五轮、第六轮……代码会越来越长。本节给出工程化的解法：引入 `MessageWindowChatMemory` 记忆组件，用 `AiServices` 组装带记忆的代理对象；在 Spring 工程里再进一步，用 `@AiService` 注解直接声明记忆 bean。所有机制均以真实 1.0.0-beta3 依赖编译运行验证。

## 手动方案的天花板：历史要自己攒

回顾上一节的手动写法，第二轮已经要拼 `Arrays.asList(userMessage1, aiMessage1, userMessage2)`。想象第三轮、第四轮：

```java
// 第三轮要这样拼（伪代码示意，仅展示繁琐程度）
qwenChatModel.chat(Arrays.asList(
        userMessage1, aiMessage1,
        userMessage2, aiMessage2,
        userMessage3));
```

每一轮调用点都要持有此前全部消息对象的引用，消息列表的维护完全靠业务代码自觉。对话轮数一多，这个列表的管理就是灾难：遗漏一条 `AiMessage` 模型就「断片」，重复一条就重复计费。更隐蔽的是，手动方案把「记什么、记多久」的策略硬编码在每个调用点里：想全局改成「只保留最近 10 条」，就得改散落在各处的拼接代码。**历史管理这件事需要一个专职组件**：这就是 ChatMemory。它要接管三件事：存（把每轮的问答存下来）、取（每次请求时取出当前窗口）、裁（按策略淘汰过旧的消息）。

## MessageWindowChatMemory：给历史装一个滑动窗口

LangChain4j 提供的内存版记忆组件叫 `MessageWindowChatMemory`（消息窗口记忆），创建只要一行：

```java
MessageWindowChatMemory memory = MessageWindowChatMemory.withMaxMessages(10);
```

`withMaxMessages(10)` 的语义是：记忆窗口最多保留最近 10 条消息，超出后自动淘汰最旧的消息。这就是「窗口」的含义：既保证了近期上下文完整，又给上下文长度封了顶。这个上限不是随便填的：每次请求都要把窗口里的全部消息发给模型，窗口越大越「记得久」，token 消耗也越高，超过模型上下文上限还会直接报错。10 条是一个兼顾效果与成本的常用起点值，客服类对话场景常见取值在 10 到 20 条之间，可根据业务调整。

窗口按「条数」计数而不是按「字数」计数，一条消息可能是一句话，也可能是几千字的文档摘要。如果你的消息长短差异很大，条数窗口的 token 开销就会不稳定。LangChain4j 还提供了按 token 数计量的姊妹组件 `TokenWindowChatMemory`（`TokenWindowChatMemory.withMaxTokens(maxTokens, tokenizer)`，beta3 实测存在），按预算裁剪历史，代价是需要一个 tokenizer 来估算每条消息的 token 数。两个类都实现了同一个 `ChatMemory` 接口（核心方法：`id()`、`add()`、`messages()`、`clear()`），后面的装配代码对它们完全无感，这正是接口抽象的好处。

## AiServices.builder：把记忆挂到代理上

有了组件，怎么让它参与每次对话？答案还是第 3 章的老朋友 `AiServices`，只不过这次从 `create` 换成了 builder 链式装配（课程源码 `ChatMemoryTest.chatMemory3`）：

```java
@Test
public void chatMemory3() {
    //创建chatmemory
    MessageWindowChatMemory messageWindowChatMemory = MessageWindowChatMemory.withMaxMessages(10);

    Assistant assistant = AiServices.builder(Assistant.class)
            .chatModel(qwenChatModel)
            .chatMemory(messageWindowChatMemory)
            .build();
    String answer = assistant.chat("我是玄参");
    System.out.println(answer);

    String answer2 = assistant.chat("你知道我是谁吗？");
    System.out.println(answer2);
}
```

版本说明：课程源码面向的版本（1.0.0-beta4 时代）里 builder 方法名为 `chatModel(...)`；实测 Maven Central 真实可用的 1.0.0-beta3 中，这个方法名为 `chatLanguageModel(...)`（javap 反编译确认），`chatMemory(...)` 与 `build()` 同名。照着课程代码在 beta3 下报「cannot find symbol」时，改名即可。

和第 3 章用的 `AiServices.create(接口.class, 模型)` 相比，builder 是它的「完全体」：`create` 只能挂一个模型，适合最简场景；builder 则能把模型、记忆、工具、检索增强等组件逐个挂上，是本章以及后续章节的主装配口。装配完成后，业务代码里再也看不到任何拼历史的动作，但代理在背后默默做了三件事：每次调用前从记忆里取出历史、把历史和新消息组装成 `ChatRequest`、收到响应后把新的 `AiMessage` 存回记忆。这三步正是上一节手动代码的自动化版本，同样的逻辑，只是从「业务代码的责任」移进了「框架的职责」。

```mermaid
flowchart LR
    A[业务代码 assistant.chat] --> P[动态代理]
    P -- 1 取出当前记忆 --> M[MessageWindowChatMemory]
    M -- 历史加新消息 --> R[组装 ChatRequest]
    R --> L[大模型]
    L -- AiMessage 响应 --> P
    P -- 2 存回记忆 --> M
    P -- 返回文本 --> A
```

用无状态假模型实测这套机制（与上面代码同构，模型换成会打印「实际收到几条消息」的假模型，编译运行于 beta3）：

```text
[FakeModel] 第1次请求，实际收到 1 条消息：
    USER -> 我是玄参
[FakeModel] 第2次请求，实际收到 3 条消息：
    USER -> 我是玄参
    AI -> 好的，已收到第1轮消息。
    USER -> 你知道我是谁吗？
[FakeModel] 第3次请求，实际收到 5 条消息：
    USER -> 我是玄参
    AI -> 好的，已收到第1轮消息。
    USER -> 你知道我是谁吗？
    AI -> 好的，已收到第2轮消息。
    USER -> 我今年38岁
```

三轮对话，模型实际收到的消息数 1 → 3 → 5，「问-答」交替的历史被完整自动携带。对照上一节的手写方案：同样的效果，这次一行拼历史的代码都没有。

## Spring 版：@AiService 注解直接指定记忆 bean

Spring 工程里还能更省。第 3 章学过 `@AiService(wiringMode = EXPLICIT, chatModel = "...")` 显式装配；记忆组件同样可以在注解里用 bean 名指定。先声明记忆 bean（课程源码 `MemoryChatConfig.java`）：

```java
package org.example.config;

import dev.langchain4j.memory.ChatMemory;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MemoryChatConfig {

    @Bean
    ChatMemory chatMemory() {
        return MessageWindowChatMemory.withMaxMessages(10);
    }
}
```

然后在 AiService 接口的注解里追加 `chatMemory` 属性，值为上面 `@Bean` 方法名，两边必须保持一致（课程源码 `Assistant.java` 最终版本）。显式装配是按 bean 名字面匹配的：注解里写 `chatMemory`，容器里就得有名为 `chatMemory` 的 bean，拼错一个字母，应用启动时会直接抛 NoSuchBeanDefinitionException 失败，好在错误发生在启动期而不是运行期，问题藏不住。

```java
@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel", chatMemory = "chatMemory")
public interface Assistant {

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat(@V("userMessage") String userMessage);
}
```

测试代码回到最朴素的样子（课程源码 `ChatMemoryTest.chatMemory4`）：

```java
@Autowired
private Assistant assistant;

@Test
public void chatMemory4() {
    String answer = assistant.chat("我是玄参");
    System.out.println(answer);
    String answer2 = assistant.chat("你知道我是谁吗？");
    System.out.println(answer2);
}
```

本机 Spring Boot 3.2.6 + beta3 实测：把假模型与记忆 bean 都交给容器，接口按 `chatModel = "fakeChatModel", chatMemory = "chatMemory"` 显式装配，启动后连续两轮对话：

```text
Started App in 3.881 seconds
assistant 实际类型 = jdk.proxy3.$Proxy61
[FakeModel] 第1次请求，实际收到 1 条消息：
    USER -> 我是玄参
answer  = 好的，已收到第1轮消息。
[FakeModel] 第2次请求，实际收到 3 条消息：
    USER -> 我是玄参
    AI -> 好的，已收到第1轮消息。
    USER -> 你知道我是谁吗？
answer2 = 好的，已收到第2轮消息。
```

从第一节的十几行手动拼历史，到这里两行业务代码加一个注解：记忆管理彻底从「手写」变成了「装配」。不过要注意，当前方案里整个应用共用一个记忆窗口：所有用户、所有会话都往同一个 `MessageWindowChatMemory` 里写，A 用户刚说的自我介绍会「泄露」进 B 用户的上下文。单人工具无所谓，多人系统里这就是事故。怎么让每个会话有自己独立的记忆？下一节的会话隔离机制（`@MemoryId` 与 `ChatMemoryProvider`）专治这个问题。

## 小结

- 手动拼历史在三轮以后迅速失控，历史管理需要专职组件。
- `MessageWindowChatMemory.withMaxMessages(10)`：滑动窗口记忆，最多保留最近 10 条消息，自动淘汰最旧的；窗口大小直接决定 token 成本与「记多久」。
- `AiServices.builder(接口.class)` 链式装配 `.chatModel/.chatMemory/.build()`（beta3 中模型方法名为 `chatLanguageModel`），代理每次调用自动完成「取历史 → 拼请求 → 存响应」，实测三轮请求消息数 1 → 3 → 5。
- Spring 工程用 `@Bean` 声明 `ChatMemory`，`@AiService` 注解加 `chatMemory = "bean名"` 即完成绑定，注解里的名字与 `@Bean` 方法名必须一致。
- 装配完成后业务代码只负责「说话」，历史管理与上下文组装全部由代理与记忆组件承担。
