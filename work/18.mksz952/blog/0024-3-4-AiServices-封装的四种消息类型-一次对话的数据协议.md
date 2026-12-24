---
disableNunjucks: true
title: "AiServices 封装的四种消息类型：一次对话的数据协议"
date: 2026-11-24 09:46:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# AiServices 封装的四种消息类型：一次对话的数据协议

前面几讲我们一直在用 `model.chat("你是谁")` 这种「一句字符串进、一句字符串出」的写法，用得很顺，但从没问过一个问题：这句字符串到了框架底层，变成了什么？这一讲钻进源码看两件事：一是建立关键认知，**每一次 chat 调用都是一次全新的会话**，模型天生不记得你；二是摸清底层的数据协议，即 LangChain4j 用四种「消息类型」对象来承载一次完整对话。全部类签名与行为均基于真实 `1.0.0-beta3` 依赖用 javap 反编译与编译运行双重验证。

## 先建立一个认知：每次调用都是全新的会话

回忆一下已经写过的测试用例：先调 `openAiChatModel.chat("你是谁")`，再调 `qwenChatModel.chat("你是谁？")`，看起来像同一个「聊天对象」，但底层真相是：**这两次调用属于两次全新的会话**。

用课程里的例子演一遍：第一次调用你告诉模型「我叫小明」，第二次调用问它「我是谁」。站在人的直觉里，模型「应该」记得；但对大模型服务端来说，这两个请求毫无关系，第二次请求里根本没有「我叫小明」这个信息，模型自然答不上来。换一个对话对象也一样：`openAiChatModel.chat("你是谁")` 和 `qwenChatModel.chat("你是谁？")` 虽然写法相似，但各自都是独立请求，互不知道对方的存在。

这不是 bug，而是 HTTP API 的无状态设计：模型服务端不为调用方保存历史，**每次请求发什么消息，模型就「看见」什么消息**。那 ChatGPT 网页版为什么能「记住」上文？因为那是客户端在每次请求时把历史消息重新发了一遍。理解了这一点，也就提前看懂了下一章的主角 ChatMemory（对话记忆）存在的理由：记忆不是模型送的，是应用层自己攒、自己发的。

## chat(String) 的底层展开：一句字符串背后的封装

那句「一句字符串进、一句字符串出」的 `chat(String)`，其实只是接口里一个语法糖（default 方法）。用 javap 反编译真实 beta3 字节码，它的等价源码是：

```java
default String chat(String userMessage) {
    ChatRequest chatRequest = ChatRequest.builder()
            .messages(new ChatMessage[]{UserMessage.from(userMessage)})
            .build();
    ChatResponse chatResponse = this.chat(chatRequest);
    return chatResponse.aiMessage().text();
}
```

三步展开，每一步都在暴露底层数据协议：

1. `UserMessage.from(userMessage)`：把裸字符串包装成 `UserMessage` 对象，框架并不直接发送字符串；
2. `ChatRequest.builder().messages(...).build()`：把消息数组组装成一次正式的 `ChatRequest` 请求对象（除了消息，请求还可以携带工具声明、响应格式等参数）；
3. `chatResponse.aiMessage().text()`：从响应对象里取出 `AiMessage`，再从消息里取文本，返回值也不是裸字符串。

也就是说，**`chat(String)` 是「完整协议」的简化入口**，完整协议的一切都以「消息对象」为单位流转。这个设计正是为下一节的四种消息类型服务的。

## 四种消息类型：一次对话的完整拼图

LangChain4j 把消息抽象成一个接口加四个实现，类图如下：

```mermaid
classDiagram
    class ChatMessage {
        <<interface>>
        +type() ChatMessageType
    }
    class SystemMessage {
        +text() String
    }
    class UserMessage {
        +singleText() String
    }
    class AiMessage {
        +text() String
        +toolExecutionRequests() List
    }
    class ToolExecutionResultMessage {
        +id() String
        +toolName() String
        +text() String
    }
    ChatMessage <|.. SystemMessage
    ChatMessage <|.. UserMessage
    ChatMessage <|.. AiMessage
    ChatMessage <|.. ToolExecutionResultMessage
```

四种类型各自的定位：

- **UserMessage（用户消息）**：用户发给大模型的消息，比如「你是谁」。对应 `ChatMessageType.USER`。
- **AiMessage（AI 消息）**：大模型响应给用户的消息体。它有两个字段：`text`（文本回答）和 `toolExecutionRequests`（工具调用请求列表）。当模型决定「我要查个数据」而不是直接回答时，回答内容就装在这里，这是后面函数调用章节的基础。
- **SystemMessage（系统消息）**：也是发给大模型的消息，但发送者是**应用程序**而不是终端用户，用来给模型设定角色和边界。
- **ToolExecutionResultMessage（工具执行结果消息）**：同样是发给大模型的消息，承载的是**工具的执行结果**：模型发起工具调用后，应用执行完毕，把结果回传给模型继续推理。

把四种消息放进一次带工具调用的完整交互，流转关系一目了然：

```mermaid
flowchart LR
    A[应用] -- SystemMessage 设定角色 --> M[大模型]
    A -- UserMessage 用户提问 --> M
    M -- AiMessage 文本回答 --> A
    M -- AiMessage toolExecutionRequests 请求调工具 --> A
    A -- ToolExecutionResultMessage 回传结果 --> M
    M -- AiMessage 基于结果的最终回答 --> A
```

下面这段代码用真实 beta3 依赖把四种消息各构造了一遍（已编译运行）：

```java
package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.ToolExecutionResultMessage;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.openai.OpenAiChatModel;

public class MessageTypesDemo {
    public static void main(String[] args) {
        SystemMessage system = SystemMessage.from("请你扮演一名作家，文风优美。");
        UserMessage user = UserMessage.from("帮我写一篇关于秋天的作文开头");
        AiMessage ai = AiMessage.from("秋，以它独有的从容款款而来。");
        ToolExecutionResultMessage tool = ToolExecutionResultMessage.from(
                "tool-call-001", "queryWeather", "{\"city\":\"上海\",\"temp\":\"22C\"}");

        System.out.println("SystemMessage type=" + system.type() + " text=" + system.text());
        System.out.println("UserMessage   type=" + user.type() + " text=" + user.singleText());
        System.out.println("AiMessage     type=" + ai.type() + " text=" + ai.text()
                + " hasToolRequests=" + ai.hasToolExecutionRequests());
        System.out.println("ToolResult    type=" + tool.type() + " toolName=" + tool.toolName()
                + " text=" + tool.text());

        // 与 chat(String) 等价的底层写法：SystemMessage + UserMessage 一起装进 ChatRequest
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-invalid-demo-key") // 无有效 Key
                .modelName("qwen-max")
                .build();

        ChatRequest request = ChatRequest.builder()
                .messages(system, user)
                .build();
        try {
            model.chat(request);
        } catch (Exception e) {
            System.out.println("真实请求异常类型: " + e.getClass().getName());
            System.out.println("真实响应内容: " + e.getMessage());
        }
    }
}
```

真实运行输出（maven 容器，beta3 依赖）：

```text
SystemMessage type=SYSTEM text=请你扮演一名作家，文风优美。
UserMessage   type=USER text=帮我写一篇关于秋天的作文开头
AiMessage     type=AI text=秋，以它独有的从容款款而来。 hasToolRequests=false
ToolResult    type=TOOL_EXECUTION_RESULT toolName=queryWeather text={"city":"上海","temp":"22C"}
真实请求异常类型: dev.langchain4j.exception.AuthenticationException
真实响应内容: {"error":{"message":"Incorrect API key provided. For details, see: https://help.aliyun.com/zh/model-studio/error-code#apikey-error","type":"invalid_request_error","param":null,"code":"invalid_api_key"},"request_id":"65f2633a-d63e-9d91-bb45-37692a9675d5"}
```

前四行确认了每个消息对象的类型枚举与取值方法；最后一段异常恰好证明了「完整协议写法」真实生效：`SystemMessage` 和 `UserMessage` 被一起装进 `ChatRequest` 发往服务端（模型对话输出未在本机验证，服务端凭证校验拒绝与请求构造无关）。

## SystemMessage 与 UserMessage：同为输入，角色不同

最容易混淆的是 `SystemMessage` 和 `UserMessage`，两者都是「发给大模型的消息」，区别在于**谁设置、干什么用**。

举课程里的作家应用为例：一个作文辅助应用，用户输入的是「帮我写一篇关于季节的作文」。但应用希望回答的风格可控，于是在把用户输入交给模型之前，先悄悄塞进一句「请你扮演一名作家」。这句**应用替用户设置的话**就是 SystemMessage，用户亲手敲进输入框的话才是 UserMessage。

两者的工程意义也不同：SystemMessage 是应用的「人格与规则说明书」（角色设定、回答风格、禁区约束），对终端用户不可见、不可改；UserMessage 是对话的正文。同一个 UserMessage 配上不同的 SystemMessage，模型的回答风格可以完全不同，这也是提示词工程（下一章主题）最重要的抓手之一。把角色与输出约束写在 SystemMessage 里，比混在用户输入里更稳定；排查请求问题时，也从确认这两种消息的构造入手。此外还有一个实用细节：`UserMessage` 支持携带 `name` 字段（区分群聊里是哪位用户说的），`ChatRequest` 的消息列表里 SystemMessage 通常排在第一位，这些约定在后面整合记忆与提示词章节都会反复用到。

## 小结

- 每次 `chat` 调用都是全新的会话：模型服务端无状态，不保存历史；所谓「记忆」是应用层把历史消息重新发送实现的。
- `chat(String)` 只是语法糖，底层会把字符串包装成 `UserMessage`、组装成 `ChatRequest`，并从 `ChatResponse.aiMessage().text()` 取回文本（字节码反编译确认）。
- 四种消息类型共享 `ChatMessage` 接口：`UserMessage`（用户输入）、`SystemMessage`（应用设定的角色约束）、`AiMessage`（模型回答，含工具调用请求字段）、`ToolExecutionResultMessage`（工具执行结果回传）。
- `AiMessage` 的 `toolExecutionRequests` 字段是函数调用的载体，`ToolExecutionResultMessage` 把工具结果送回模型继续推理。
- SystemMessage 由应用设置、对用户不可见；UserMessage 是用户输入。区分两者是提示词工程的起点。
