---
disableNunjucks: true
title: "@SystemMessage 系统提示词：给 AI 助手设定角色"
date: 2026-11-24 10:04:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# @SystemMessage 系统提示词：给 AI 助手设定角色

第 4 章解决了「模型记得住」的问题，第 5 章开始解决「模型听得懂要求」的问题：提示词工程（Prompt Engineering）。开场的主角是**系统提示词（System Message）**，用一句话概括它的作用：设定角色，塑造 AI 助手的专业身份，明确它在对话中扮演什么角色。这一节把 `@SystemMessage` 注解用起来，并做两个关键实验：系统提示词在记忆里如何存储与去重、修改系统提示词后旧会话为什么会「失忆」。所有结论来自真实 beta3 依赖 + mysql:8.0 容器的实测。

## 用注解设定角色

回想第 3 章消息类型那一节：SystemMessage 与 UserMessage 同为发给模型的消息，区别在于前者由应用程序设置、用户不可见。在 AiService 里，把这句「应用替用户说的话」写成方法上的注解即可。课程源码 `SeparateMySqlAssistant.java` 的写法：

```java
@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        chatMemoryProvider = "chatMemoryMySqLProvider")
public interface SeparateMySqlAssistant {

    @UserMessage("你是我的好朋友，请用广州话来回答我的问题，{{message}}")
    String chat (@MemoryId int memoryId , @V("message") String userMessage);
}
```

把 `@UserMessage` 换成 `@SystemMessage` 就是系统提示词的用法：

```java
@SystemMessage("你是我的好朋友，请用广东话来回答我的问题")
String chat (@MemoryId int memoryId , @UserMessage String userMessage);
```

模型收到这句系统提示词后，就会按它指定的角色回答用户的问题——「好朋友」定关系，「广东话」定风格。拆开看，一句合格的系统提示词通常包含四类信息：**身份**（你是谁，比如「资深法律顾问」「我的好朋友」）、**风格**（怎么说话，比如「用广东话」「文风优美」）、**边界**（不能做什么，比如「不要提供具体投资建议」）、**知识范围**（依据什么回答）。本课程的例子虽短，身份与风格两要素俱全。与 `@UserMessage` 的分工也好记：SystemMessage 是系统层的一次性粗粒度设定（所有对话前出现一次），UserMessage 是用户层每次请求附带的具体指令。顺带看一下这个注解的全部能力（beta3 反编译确认），除了 `value()` 之外还有 `delimiter()`（多条提示词拼接时的分隔符）与 `fromResource()`（从 classpath 资源文件加载提示词），本章后面会用到后者。本节的实测接口声明了两个版本（广东话版与东北话版），用于第二组实验。

## 实测：SYSTEM 消息的注入与去重

用无状态假模型打印每次请求实际收到的消息列表（`@SystemMessage` 广东话版，同一会话连续两轮），真实实测输出：

```text
[FakeModel] 第1次请求，收到 2 条: SYSTEM:你是我的好朋友，请用广东话来回答我的问题  USER:我是玄参
[FakeModel] 第2次请求，收到 4 条: SYSTEM:你是我的好朋友，请用广东话来回答我的问题  USER:我是玄参  AI:好的，已收到第1次请求。  USER:你知道我是谁吗？
```

两个现象都有源码依据（正是 4-4 剖析过的 `MessageWindowChatMemory.add()`）。第一，第 1 次请求里 SYSTEM 排在最前、USER 随后，说明**系统提示词被框架自动注入并写入记忆**，业务代码无需手工组装。第二，第 2 次请求 SYSTEM 仍然只有一条、位置不变：每次调用框架都会执行一次「添加系统消息」，但 `add()` 对 SystemMessage 有专门处理，**与已有系统消息相同时直接跳过（no-op）**，不会重复入列。这也从机制上解释了 4-8 数据格式里那个「系统设定永在」的现象。

## 换个提示词会发生什么：失忆实验

课程的这组实验很有戏剧性：先用「广东话」提示词与模型对话几轮（历史已落库），再把注解改成「东北话」，然后**在同一个 memoryId 上**继续问之前已经回答过的问题，模型表现得像失忆了一样，认不出之前自我介绍过的名字。为什么会这样？还是 `add()` 的字节码给出了答案：**与已有系统消息不同的 SystemMessage 进来时，旧的被移除、新的被追加**。用共享同一块存储、同一 memoryId 的两个接口（模拟「改版上线换了提示词」），真实实测输出：

```text
[第3次请求，收到 6 条: USER:我是玄参  AI:好的，已收到第1次请求。  USER:你知道我是谁吗？
 AI:好的，已收到第2次请求。  SYSTEM:你是我的好朋友，请用东北话来回答我的问题  USER:你知道我是谁吗？
```

把三次请求的时间线画出来：

```mermaid
flowchart TB
    R1[第1次请求] --> M1[SYSTEM 广东话 + USER]
    R2[第2次请求 同提示词] --> M2[SYSTEM 广东话 + USER + AI + USER 去重生效]
    R3[第3次请求 换成东北话] --> M3[USER + AI + USER + AI + SYSTEM 东北话 + USER]
```

看第 3 次请求的消息顺序：旧的 SYSTEM 被移除，新的 SYSTEM **追加到了列表末尾**而不是队首。在模型眼中，角色设定出现在了一串旧对话的后面，而历史内容里残留的又是「广东话朋友」的行为轨迹。指令位置与历史内容互相打架，模型对之前上下文的遵循自然崩塌，课程观察到的「失忆」正是这个机制的表象。结论要记住：系统提示词不是普通的历史消息，改它等于换人格，旧会话的上下文遵循会随之失效；生产上要改提示词，应配合新会话（新 memoryId）而不是在旧会话上原地换。

顺着这个结论可以给一个工程化建议：既然提示词会迭代（法律助手改话术、客服换人设），不妨把提示词版本号纳入 memoryId 的生成规则，比如 `user:1001:prompt:v3`：提示词一改，版本号递增，所有用户自然落到新人格的新会话里，旧会话保持旧人格的完整历史，谁也不失忆。这个技巧与 4-3 的 `user:{userId}:session:{n}` 组合使用，正好把「多会话」与「多版本提示词」两个维度都管起来。

## 落库证据：SYSTEM 在 JSON 里的样子

第二阶段把同一套流程换到 `PersistentChatMemoryStore`（MySQL，仅换 store 装配），落库后取 `chat_msg` 的 `message` 列（真实数据库输出）：

```text
uid: 9
message: [{"text":"你是我的好朋友，请用广东话来回答我的问题","type":"SYSTEM"},
          {"contents":[{"text":"我是玄参","type":"TEXT"}],"type":"USER"},
          {"text":"好的，已收到第4次请求。","type":"AI"},
          {"contents":[{"text":"你知道我是谁吗？","type":"TEXT"}],"type":"USER"},
          {"text":"好的，已收到第5次请求。","type":"AI"}]
```

数组第一个元素就是 `{"text":"...","type":"SYSTEM"}`，与 4-8 的数据字典完全一致。系统提示词作为对话的一部分被持久化了：这也是为什么「改提示词 + 不换 memoryId」会踩坑，新 SYSTEM 会与库里的旧 SYSTEM 发生刚验证过的「移除 + 追加」反应。

## 小结

- 系统提示词的作用：设定角色、塑造 AI 助手专业身份；AiService 里用 `@SystemMessage` 注解声明，框架自动注入请求与记忆。
- 注解三属性（beta3 反编译确认）：`value` 提示词内容、`delimiter` 多段拼接分隔符、`fromResource` 从资源文件加载。
- 相同的系统提示词重复添加会被去重跳过（实测第 2 次请求 SYSTEM 仍只有一条且在队首）；不同的系统提示词会触发「移除旧 + 追加新」，且新消息落在列表末尾（实测第 3 次请求顺序）。
- 在同一 memoryId 上修改系统提示词会导致旧会话上下文遵循失效（课程与实测一致的「失忆」现象）；正确姿势是改提示词时换新会话。
- SYSTEM 在持久化 JSON 中以 `{"text":"...","type":"SYSTEM"}` 的形态占据数组首位，是后续从资源文件加载提示词（下一节）的实验基础，本章提示词工程就此开场。
