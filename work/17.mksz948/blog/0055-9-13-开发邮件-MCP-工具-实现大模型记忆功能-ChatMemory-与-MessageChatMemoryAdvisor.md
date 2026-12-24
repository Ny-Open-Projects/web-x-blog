---
disableNunjucks: true
title: "开发邮件 MCP 工具 - 实现大模型记忆功能：ChatMemory 与 MessageChatMemoryAdvisor"
date: 2026-11-23 10:48:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 开发邮件 MCP 工具 - 实现大模型记忆功能：ChatMemory 与 MessageChatMemoryAdvisor

大模型有个致命的「金鱼属性」：每一轮对话都是全新的开始。课程的失败演示一针见血：先问「现在几点」，再问「我刚才问你的是什么？」，模型一脸茫然；更实际的问题是复合任务：「做一份攻略，然后把**你刚才的回答**发到**我的邮箱**」，可「刚才的回答」它不记得，「我的邮箱」它也不知道。这一节补上两块拼图：**给 ChatClient 挂上 ChatMemory 记忆切面**，**再给模型一个「查询我的邮箱地址」的工具**。本节实测做到了 wire 级证明：开启记忆后，第二轮请求的 messages 数组里真的出现了第一轮的 user/assistant 消息，随后模型链式调用两个工具，把记忆中的攻略发进了工具返回的「我的邮箱」。

## 一、金鱼现场：两次注定失败的提问

先复现问题。没有记忆的模型面对「我刚才问你的是什么？」只能胡乱搪塞（课程实录：它回答「我刚才没有提出具体的问题」）；面对「把刚才回答我的内容发送到我的邮箱」更是两眼一抹黑，它既不知道「刚才的回答」是什么，也不知道「我的邮箱」是什么（此前每节课都要手动粘贴一个具体地址，工具参数才有得匹配）。这两个缺口恰好对应本节的两个动作：加记忆、加一个「查我邮箱」的工具。

## 二、装上记忆：一行 Advisor 的事

Spring AI 把记忆做成了**顾问（Advisor）**：本质上基于切面思想，在对话请求发出前把历史消息注入、在回答产生后把本轮消息存回。课程的做法极其克制（来源：仓库 `ChatServiceImpl.java` 构造器）：

```java
// 构造器注入，自动配置方式（推荐）
public ChatServiceImpl(ChatClient.Builder chatClientBuilder, ToolCallbackProvider tools, ChatMemory chatMemory) {

    this.chatClient = chatClientBuilder
            .defaultToolCallbacks(tools)
            .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
            .build()
    ;
}
```

与 9-7 的 `defaultToolCallbacks` 并排，多了一行 `defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())`：构造器注入自动配置提供的 `ChatMemory`（Spring AI 默认给基于内存的实现，重启即失忆，要跨重启得换持久化实现），MessageChatMemoryAdvisor 把它挂进调用链。挂上之后，同一个会话（默认会话 ID 为 default）的每一轮 user/assistant 消息都会被存档，并在下一轮请求时自动拼回 messages 数组——模型于是「记得」之前说过什么。

配套的工具只有三行（来源：仓库 `EmailTool.java`）：

```java
@Tool(description = "查询我的邮件/邮箱地址")
public String getMyEmailAddress() {
    log.info("========== 调用MCP工具：getMyEmailAddress() ==========");
    return "fatherfilm@163.com";
}
```

无参数、直接返回写死的地址，模型从此知道「我的邮箱」是什么。课程顺势埋了个伏笔：有了数据库之后（下一章），这个方法应该按用户 ID 去库里查，一个用户一个地址；现在先用固定值把链路打通。注册依旧往 `toolObjects(dateTool, emailTool)` 里追加。

## 三、实测：wire 级证据，messages 数组里真的有历史

记忆功能最怕「看起来像」。本节实测直接抓 HTTP 线缆：mock 大模型（显式标注）每次请求都会记录收到的 messages 数组的**角色序列**。验证环境四容器（mcp-server + Spring AI 客户端 + mock + mock SMTP），客户端开启记忆，两轮对话：

**第一轮**：「请制作一份无锡三日游的旅游攻略」 → mock 收到的消息角色：

```text
MOCK got: roles: ['user']
```

干干净净，只有本轮提问，第一轮本来就没有历史。模型返回攻略文本。

**第二轮**：「请把你刚才的回复发送到我的邮箱」 → mock 收到的消息角色：

```text
MOCK got: roles: ['user', 'assistant', 'user']
MOCK memory detected -> call getMyEmailAddress
```

**第一轮的 user 提问与 assistant 回答真实出现在了第二轮请求里**：这就是记忆功能的协议级证据：MessageChatMemoryAdvisor 注入历史不是感觉，是 messages 数组里的两个实体消息。模型随后自主编排：先调 `getMyEmailAddress` 拿到「我的邮箱」，再把**记忆中的攻略**填进邮件正文发起发送。SMTP mock 捕获的报文：

```text
C> MAIL FROM:<sender@163-demo.com>
C> RCPT TO:<sender@163-demo.com>
D> Subject: =?UTF-8?B?5peg6ZSh5LiJ5pel5ri45pS755Wl?=
D> Content-Type: text/html;charset=UTF-8
D> <h2>无锡三日游攻略</h2>...（Markdown 渲染后的攻略全文）
```

注意收件人：用户全程没有说邮箱地址，`RCPT TO` 却是「我的邮箱」——地址来自 getMyEmailAddress 的返回值。正文是记忆中的三日游攻略（经 9-12 的 Markdown 渲染管线变成 text/html）。**记忆 + 工具编排两条链在一个请求里咬合运转**。

**对照组（关记忆）**：同一客户端以 `chat.memory.enabled=false` 重启（仅去掉那一行 Advisor），重发同一句「请把你刚才的回复发送到我的邮箱」，mock 收到的角色序列退化成：

```text
MOCK got: roles: ['user']
MOCK no history -> refuse to send
回答: "本轮对话没有任何历史消息，我不知道你刚才的回复是什么，无法发送。"
```

A/B 两态、同一提问、不同结局——记忆开关的作用被线缆数据钉死。课程里的完整演示与此同构：做攻略 → 「请把你刚才的回复发送到我的邮箱」 → 后端日志先见 getMyEmailAddress 再见 sendMailMessage → 163 收件箱收到渲染好的攻略邮件。

## 小结

- 无记忆的模型是金鱼：跨轮引用（「刚才的回答」）与隐式指代（「我的邮箱」）都无法成立。
- 记忆 = `ChatMemory` 注入 + `defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())` 一行；默认内存实现，重启失忆，跨重启需换持久化实现。
- 「我的邮箱」工具三行搞定；数据库落地后应按用户 ID 查询（第 10 章衔接点）。
- wire 级实测：开启记忆后第二轮请求 roles 为 `['user','assistant','user']`（历史真实注入），关闭则退化为 `['user']`；完整链「记忆中的攻略 → getMyEmailAddress → sendMailMessage → SMTP 送达我的邮箱」全部真实执行。
- Advisor 机制是 Spring AI 的横切扩展点：记忆、RAG 检索（第 7 章）都以 Advisor 形态挂进调用链，可叠加。
