---
disableNunjucks: true
title: "工程搭建：lostsystem 骨架与流式通道"
date: 2026-11-24 10:32:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 工程搭建：lostsystem 骨架与流式通道

架构图画得再漂亮，也要落到一个能编译运行的 Maven 工程上。这一讲搭建失物招领助手的地基。项目叫 `lostsystem`，要做四件事：把依赖坐标一次备齐、把配置文件写对、把 AiService/ChatMemory/Tools/Controller 四个骨架组件立起来，最后把同步与流式两条输出通道都调通。看起来是体力活，实际有两处暗礁：课程 pom 里写的 langchain4j 版本号并不存在，依赖键名则对应着 starter 里特定的 Bean 名，本讲全部坐标与配置键均以真实 jar 验证（dashscope starter 经 Maven Central 网络拉取、javap 反编译核对），流式通道在 beta3 容器实测跑通。

## 依赖坐标：先纠正一个版本号

工程基于 JDK 17 + Spring Boot，核心坐标五组：Web 与页面层（spring-boot-starter-web、thymeleaf、为流式输出引入的 webflux）；数据层（Spring Data JPA、MyBatis-Plus、mysql-connector-j）；LangChain4j 主框架；LangChain4j 与 Spring Boot 的整合层（`langchain4j-spring-boot-starter`）；以及对接通义千问的社区 starter（`langchain4j-community-dashscope-spring-boot-starter`）。必须纠正的是版本号：课程 pom 声明的 `1.0.0-beta4` 在 Maven Central 并不存在，真实可用的是 **1.0.0-beta3**（前六章所有实测均基于它）；beta3 的依赖要求 JDK 17 起步，与工程设定一致。两个 starter 坐标均为真实可解析依赖，dashscope starter 本次直接从 Maven Central 拉取成功：

```xml
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-spring-boot-starter</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-community-dashscope-spring-boot-starter</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
```

webflux 是个容易疑惑的坐标：本项目控制器用 `Flux<String>` 做流式响应，这正是 webflux 提供的响应式类型，页面渲染走 thymeleaf，两者在 Spring Boot 里可以并存。数据层则同时引入了 JPA 与 MyBatis-Plus 两套 ORM 加 MySQL 驱动，课程后续的持久化课时会分别用到：`chat_history` 会话表、登记表的操作各走各的通道，本讲先把坐标备齐，避免后面写代码时来回补依赖。配套的日志配置也别跳过：`spring.jpa.show-sql=true`、`logging.level.org.hibernate.SQL=DEBUG` 这几项让每一次落库 SQL 都打印到控制台，第 7 章后面调试「对话内容有没有写进 chat_history、登记数据有没有写进登记表」时，靠的就是这些日志做第一时间的确认。

## 配置文件：键名对应着 Bean 名

`application.properties` 三段配置：模型、ORM、数据源。模型段的键名照课程写法：

```properties
langchain4j.community.dashscope.chat-model.api-key=你的百炼API-Key
langchain4j.community.dashscope.chat-model.model-name=qwen-max
spring.jpa.show-sql=true
spring.jpa.properties.hibernate.format_sql=true
logging.level.org.hibernate.SQL=DEBUG
spring.datasource.url=jdbc:mysql://localhost:3306/lostsystem?useUnicode=true&characterEncoding=utf8&useSSL=false
spring.datasource.username=root
spring.datasource.password=你的数据库密码
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver
```

这套键名不是约定俗成的空话，它们精确对应 starter 内部的自动装配条件，反编译真实 dashscope starter 的字节码可以逐条指认：

```text
@ConfigurationProperties(prefix = "langchain4j.community.dashscope")

@Bean qwenChatModel(...)                        // 触发条件：langchain4j.community.dashscope.chat-model.api-key 已配置
@Bean qwenStreamingChatModel(...)               // 触发条件：langchain4j.community.dashscope.streaming-chat-model.api-key 已配置
```

两件事值得划重点。其一，**只要配置了 `chat-model.api-key`，容器里就自动出现名为 `qwenChatModel` 的 Bean**：这正是前六章 `@AiService(chatModel = "qwenChatModel")` 显式装配一直引用的那个名字，它的来源就是这里。其二，流式模型是独立的 Bean `qwenStreamingChatModel`，由独立的 `streaming-chat-model.api-key` 键触发，想用流式通道，必须给 streaming 键也配上 Key，只配 chat 键的话流式 Bean 不会出现。另外，配置文件里的 Key 不要硬编码进仓库，改成环境变量占位符（如 `${DASHSCOPE_API_KEY}`）注入更稳妥，免得密钥跟着代码一起泄露。

## 四个骨架组件

依赖与配置就位后，骨架由四个组件拼装：接口声明能力，配置类提供记忆，工具类试探链路，控制器对外暴露 HTTP。它们之间的关系一目了然：

```mermaid
flowchart LR
    U[浏览器 GET chat 与 chat-stream] --> C[AIController]
    C --> A[AIAssistant 接口]
    P[ChatMemoryConfig 提供 chatMemoryProvider] --> A
    M[qwenChatModel 与 qwenStreamingChatModel starter 自动装配] --> A
    T[TestTools 探针工具] --> A
```

第一件，AiService 接口。同步与流式两个方法并列，EXPLICIT 显式装配沿用前章模式；方法签名带 `@MemoryId`，控制器把页面传来的 userId 直接作为会话标识传入，同一用户的多次请求共享一段记忆，不同用户互不可见：

```java
@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        streamingChatModel = "qwenStreamingChatModel",
        chatMemoryProvider = "chatMemoryProvider",
        tools = "testTools")
public interface AIAssistant {

    String chat(@MemoryId String memoryId, @UserMessage String message);

    TokenStream chatStream(@MemoryId String memoryId, @UserMessage String message);
}
```

同步与流式双通道并存不是冗余：同步通道实现简单、语义完整，适合后台任务与接口联调；流式通道按 token 推送，前端能做出「打字机」效果，首字响应时间从「整句生成完」缩短到「第一个词出来」——客服场景里，这两三秒的体感差距直接决定用户觉得系统是「卡了」还是「在思考」。这对通道还有一层隐含的分工：要拿到完整结构化结果再落库、改库的业务走同步通道，流式返回的是逐段文本，对 JSON 解析并不友好；纯聊天展示才交给流式。

第二件，记忆配置。起步阶段记忆挂内存，窗口 20 条（课程设定），后续课时会替换为 `chat_history` 表支撑的持久化 Store。课程选择「先内存后数据库」是刻意安排：先把对话链路跑通，再引入持久化变量，两件事分开验证，出问题时能立刻分辨是模型链路的错还是存储层的错。窗口取 20 条而不是无限大，同样是为后面的场景预留：失物登记一次完整流程要五六轮对话，20 条窗口足够覆盖一轮登记而不至于让上下文无限膨胀。

```java
@Configuration
public class ChatMemoryConfig {

    @Bean
    ChatMemoryProvider chatMemoryProvider() {
        return memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId)
                .chatMemoryStore(new InMemoryChatMemoryStore())
                .maxMessages(20)
                .build();
    }
}
```

第三件，试探工具。真实业务工具（登记、修改）要等后续课时才开发，本讲先放两个探针工具验证函数调用链路是否贯通。课程里 `getUserClass` 的返回值甚至直接是个 `null`，探针工具的目的只是让控制台打印出「方法被调用了」，证明链路活着即可；下方代码把返回值补成正常字符串，供读者直接运行。探针与业务分离是个值得保留的习惯：新工程先放两个一眼看懂的工具（查天气、查班级），模型选没选它、参数传没传对，控制台一行日志就见分晓，远比在复杂业务工具里排查省力。

```java
@Component
public class TestTools {

    @Tool(name = "getUserClass", value = "获取用户所在班级")
    public String getUserClass(String userName) {
        System.out.println("---- getUserClass 被调用：" + userName);
        return userName + " 所在班级为三年级二班";
    }

    @Tool(name = "getWeather", value = "获取今天的天气")
    public String getWeather(String address) {
        System.out.println("---- getWeather 被调用：" + address);
        return "天气晴朗";
    }
}
```

第四件，控制器。`/chat` 返回同步字符串，`/chat-stream` 返回 `Flux<String>` 流式响应，并显式声明 UTF-8 编码，流式接口不设编码，浏览器里中文会变成乱码：

```java
@RestController
public class AIController {

    @Autowired
    private AIAssistant aiAssistant;

    @GetMapping("/chat")
    public String chat(@RequestParam(value = "message", defaultValue = "Hello") String message,
                       @RequestParam(value = "userId", defaultValue = "111") String userId) {
        return aiAssistant.chat(userId, message);
    }

    @GetMapping(value = "/chat-stream", produces = MediaType.TEXT_PLAIN_VALUE + ";charset=utf-8")
    public Flux<String> chatStream(@RequestParam(value = "message", defaultValue = "Hello") String message,
                                   @RequestParam(value = "userId", defaultValue = "111") String userId) {
        return Flux.create(sink -> aiAssistant.chatStream(userId, message)
                .onPartialResponse(sink::next)
                .onCompleteResponse(resp -> sink.complete())
                .onError(sink::error)
                .start());
    }
}
```

## 流式通道实测：TokenStream 的回调链

`Flux` 背后是 LangChain4j 的 `TokenStream`：onPartialResponse 收每个片段、onCompleteResponse 收完整消息、onError 收异常，`start()` 点火。用 beta3 容器实测这条链（模型侧由假流式模型逐 token 发射，回调机制真实执行）：

```text
>> 同步通道 chat() -> 您好，我是失物招领助手（同步通道）
>> 流式通道 chatStream() 逐 token 输出：
  [partial] 您好
  [partial] ，
  [partial] 我是
  [partial] 失物招领
  [partial] 助手
  [partial] （流式通道）
  [complete] 您好，我是失物招领助手（流式通道）
>> 拼接结果 -> 您好，我是失物招领助手（流式通道）
```

六个 partial 依次抵达、complete 收口，拼接结果与完整消息一致，`Flux.create` 里的 sink 正是把 partial 逐个推给 HTTP 响应的桥。实测还澄清了一个 beta3 的实现细节：自定义流式模型要重写的是 `chat(ChatRequest, StreamingChatResponseHandler)` 这个钩子，而不是 `doChat`；后者在 beta3 的默认实现直接抛出 `Not implemented`，我们的第一次运行就真实踩中了它。starter 提供的 `qwenStreamingChatModel` 正是按这个钩子实现的，接上真实 Key 后无需改动任何接口代码。

## 小结

- 依赖五组：Web/页面/流式（webflux 供 Flux）、数据层、langchain4j 主框架与两个 starter；版本用真实存在的 1.0.0-beta3，课程 pom 声明的 beta4 不存在。
- 配置键即装配开关：反编译 starter 确认 `langchain4j.community.dashscope.chat-model.api-key` 触发 `qwenChatModel` Bean、`streaming-chat-model.api-key` 触发 `qwenStreamingChatModel` Bean，前六章显式装配引用的 Bean 名由此而来。
- 四个骨架组件：AIAssistant（chat + TokenStream 双通道）、ChatMemoryConfig（内存窗口 20 条）、TestTools（探针工具）、AIController（/chat 与 /chat-stream，后者显式声明 UTF-8）。
- 流式链路实测贯通：partial 六连发、complete 收口、拼接一致；beta3 自定义流式模型的重写点在 `chat(ChatRequest, handler)`，`doChat` 默认抛 Not implemented。
- 骨架立起后，后面的课时往里填肉：业务工具、AOP 持久化切面、意图提示词，最终长成上一讲架构图里的完整系统。
