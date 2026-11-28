# Flux 流式输出：让大模型的回答像打字机一样蹦出来

上一节的同步调用有个体验硬伤：用户提问后，接口要等模型把整段回答**全部生成完**才返回。问一句"你是谁"要等十秒，问个复杂问题可能等上一分钟——期间浏览器就是一片空白。而你自己用 DeepSeek 或通义千问的网页版时，回答是几个字几个字"蹦"出来的，等待感完全不同。这就是本节要实现的**流式输出（Stream）**：模型每生成一小段，就立刻推送给前端。读完本篇，你会掌握 Spring AI 的 `.stream()` 调用、React 框架的 `Flux` 类型、提示词的三大角色，以及流式接口中令人抓狂的中文乱码修复。

## 同步与流式：一次请求的两种命运

先用一张图看清两种调用方式的差异——核心区别是"什么时候能拿到第一段内容"：

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as 应用接口
    participant M as 大模型
    rect rgb(255, 230, 230)
    Note over U,M: 同步调用 call()
    U->>A: 提问
    A->>M: 请求(等待全部生成完)
    M-->>A: 完整回答(10秒~1分钟后)
    A-->>U: 一次性返回全文
    end
    rect rgb(230, 255, 230)
    Note over U,M: 流式调用 stream()
    U->>A: 提问
    A->>M: 请求(stream=true)
    M-->>A: 分片1(几百毫秒)
    A-->>U: 立刻推送分片1
    M-->>A: 分片2、分片3...
    A-->>U: 逐片推送，直到 [DONE]
    end
```

同步模式里用户盯着白屏从头等到尾；流式模式里几百毫秒内就能看到第一个字，剩余内容像打字机一样续上来。大模型本质上是**逐 token 生成文本**的——流式只是把这个天然的生成节奏原样透传给了用户，而不是等生成器"憋完一口气"。

## Flux：把"未来的多个结果"当成流来传

`.stream()` 的返回类型不再是 `String`，而是 Reactor 库的 `Flux<T>`。可以把 **Flux 理解成"一根会陆续滴水的管子"**：它代表 0 到 N 个即将到来的元素，每有一个元素就绪就顺着管子流给下游。这和 `List<T>` 不同——List 是已经攒齐的一桶水，Flux 是边生产边消费的流水线。Spring MVC 原生支持在 Controller 里直接返回 Flux：每个元素就绪时，Spring 会立刻把它写进 HTTP 响应（chunked 分块传输）并推给客户端。

## 代码实现：Service 与 Controller

在上一节的 `ChatService` 基础上新增两个流式方法（完整代码如下）。

**ChatService.java**

```java
package com.itzixi.service;

import org.springframework.ai.chat.model.ChatResponse;
import reactor.core.publisher.Flux;

public interface ChatService {

    /**
     * 测试大模型交互聊天（同步调用）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 大模型返回的文本内容
     */
    String chatTest(String prompt);

    /**
     * 流式响应（原始 ChatResponse 对象流）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 分片到达的 ChatResponse 流
     */
    Flux<ChatResponse> streamResponse(String prompt);

    /**
     * 流式响应（仅文本内容）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 分片到达的文本流
     */
    Flux<String> streamStr(String prompt);
}
```

**ChatServiceImpl.java**

```java
package com.itzixi.service.impl;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.stereotype.Service;

import com.itzixi.service.ChatService;
import reactor.core.publisher.Flux;

@Service
public class ChatServiceImpl implements ChatService {

    /**
     * 提示词三大类型：
     * 1. system —— 系统提示词，给模型设定人设/规则，每次调用都会带上；
     * 2. user —— 用户提示词，即使用者输入的问题；
     * 3. assistant —— 助手消息，由大模型返回的内容，无法人为定义。
     */
    private static final String SYSTEM_PROMPT =
            "你是一个非常聪明的人工智能助手，可以帮我解决很多问题。我为你取一个名字，你的名字叫'拉狗狗'。";

    private final ChatClient chatClient;

    /**
     * 构造器注入：Spring Boot 自动配置好 ChatClient.Builder，再在此组装 ChatClient
     */
    public ChatServiceImpl(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder
                .defaultSystem(SYSTEM_PROMPT)
                .build();
    }

    @Override
    public String chatTest(String prompt) {
        // 同步调用：阻塞直到模型把完整回答生成完
        return chatClient
                .prompt(prompt)
                .call()
                .content();
    }

    @Override
    public Flux<ChatResponse> streamResponse(String prompt) {
        // 流式调用：把模型吐出的每个 ChatResponse 分片直接往下游推
        return chatClient
                .prompt(prompt)
                .stream()
                .chatResponse();
    }

    @Override
    public Flux<String> streamStr(String prompt) {
        // 流式调用：只要文本内容，不要响应对象里的元数据
        return chatClient
                .prompt(prompt)
                .stream()
                .content();
    }
}
```

与同步调用只差一个词：`call()` 换成 `stream()`。后面再选"要什么"——`chatResponse()` 拿完整的响应对象流（每片都带元数据），`content()` 只要纯文本流。写法上和 `call().content()` 保持了对仗，非常好记。

**HelloController.java**

```java
package com.itzixi.controller;

import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.itzixi.service.ChatService;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/hello")
public class HelloController {

    @Resource
    private ChatService chatService;

    @GetMapping("/chat")
    public String helloChat(String message) {
        return chatService.chatTest(message);
    }

    /**
     * 流式接口一：返回原始 ChatResponse 对象流（信息量大，含元数据）
     */
    @GetMapping("/chat/stream/response")
    public Flux<ChatResponse> chatStreamResponse(String message) {
        return chatService.streamResponse(message);
    }

    /**
     * 流式接口二：只返回文本内容；必须设置 UTF-8，否则中文分片会乱码
     */
    @GetMapping("/chat/stream/str")
    public Flux<String> chatStreamStr(String message, HttpServletResponse response) {
        response.setCharacterEncoding("UTF-8");
        return chatService.streamStr(message);
    }
}
```

两个流式接口返回的东西不一样，直接决定了它们各自适合的场景：

- **`/chat/stream/response`** 返回 `Flux<ChatResponse>`。ChatResponse 里除了文本，还有消息角色（`messageType` 标注为 `assistant`）、token 用量、finish reason 等一大堆元数据。浏览器里访问会看到连续的 JSON 块刷屏——信息量大，但一般不会原样丢给前端用户看，更适合服务端自己做统计、审计、日志。
- **`/chat/stream/str`** 返回 `Flux<String>`，每片就是一小段文字，这才是给前端渲染"打字机效果"用的。

### 顺带补课：提示词的三大角色

ChatResponse 的元数据里会标出 `assistant` 这个角色，正好把消息角色的体系说全。和大模型的每轮对话由三种角色构成：

1. **system**：系统提示词，我们替模型预设的"剧本"（人设、规则、输出格式），每次请求都会带上。可自定义。
2. **user**：用户消息，"你是谁""帮我写个菜谱"这类真实提问。可自定义。
3. **assistant**：模型返回的回答。**不由人定义**，模型说什么就是什么——但下一轮对话时可以把上一轮的 assistant 内容回传给它，这就是大模型"记忆"的实现基础（后续课时会用到）。

## 中文乱码：一行 setCharacterEncoding 的事

流式接口第一次跑通时，大概率会看到英文正常、中文是一堆乱码——因为 HTTP 响应默认没有声明字符集，浏览器按错误编码解析了中文分片。修复就一行：在方法参数里注入 `HttpServletResponse`，调用 `response.setCharacterEncoding("UTF-8")`。注意 `Flux<String>` 的每个分片写出时都走这个响应对象的编码，所以必须在流开始之前设置好。

## 验证：分片是不是真的"逐个"到达

真实调用 DeepSeek 需要有效 API Key；与上节一样，用一台本地模拟的 OpenAI 兼容服务替代（相同的 `/v1/chat/completions` 路径、相同的 SSE 分片协议），把它的每个分片间隔拉大到 1 秒，这样能用时间戳证明"流式"真的在流动。环境为 OpenJDK 21 + Spring Boot 3.5.0 + Spring AI 1.0.0（Docker 实测）。

模拟服务收到的请求体证实了 Spring AI 自动把同步请求切换成了流式请求——`stream: true`：

```json
{"messages":[{"content":"你是一个非常聪明的人工智能助手，可以帮我解决很多问题。我为你取一个名字，你的名字叫'拉狗狗'。","role":"system"},{"content":"你是谁","role":"user"}],"model":"deepseek-chat","stream":true,"temperature":0.7}
```

访问 `/hello/chat/stream/str?message=你是谁`，客户端逐片收到的真实时序（每行一个 HTTP chunk）：

```text
+1.68s recv: 你好，
+2.68s recv: 我是拉
+3.68s recv: 狗狗，
+4.68s recv: 你的智
+5.68s recv: 能助手
+6.73s recv: ，可以
+7.69s recv: 随时帮
+8.69s recv: 你解答
+9.69s recv: 问题。
```

三个结论一次到位：**每片间隔 1 秒**（与模拟服务设定的生成节奏一致，证明是真流式而非攒齐一次吐出）；**中文完好**（`setCharacterEncoding` 生效）；**内容拼起来正是完整回答**"你好，我是拉狗狗，你的智能助手，可以随时帮你解答问题。"。注意每片只有 2~3 个字——真实 DeepSeek 的分片粒度也是这个量级，前端把这串文本往容器里追加就能得到打字机效果。

## 小结

- 流式调用的本质是让 HTTP 响应跟随模型"逐 token 生成"的天然节奏：`call()` 改 `stream()`，同步变流式。
- `Flux<T>` 是"陆续到达的元素序列"：`stream().chatResponse()` 要完整元数据，`stream().content()` 只要文本；Spring MVC 会把每个元素即刻写入 chunked 响应。
- 消息三大角色：system（人设，可定义）、user（提问，可定义）、assistant（回答，不可定义，但可回传给模型形成记忆）。
- 流式接口务必 `response.setCharacterEncoding("UTF-8")`，否则中文分片必然乱码。
- 流式返回的 ChatResponse 带 `messageType: assistant` 与用量元数据，适合服务端记录；给前端展示用 `Flux<String>` 即可。真正的"边生成边看"还需前端配合，SSE 专题在第 6 章展开。
