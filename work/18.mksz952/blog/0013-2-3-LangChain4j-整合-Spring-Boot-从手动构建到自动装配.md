---
disableNunjucks: true
title: "LangChain4j 整合 Spring Boot：从手动构建到自动装配"
date: 2026-11-24 09:24:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 整合 Spring Boot：从手动构建到自动装配

2-2 里我们手动 `OpenAiChatModel.builder()` 构建模型实例，现在升级为 Spring Boot 的标准玩法：**引入 starter、写几行配置，模型实例由容器自动装配，业务代码直接注入使用**。整个升级动作只有三步，但每一步背后都值得说清楚。文末照例给出本机端到端实测，starter 的自动装配不依赖可用模型，本机可以完整验证。

## 整合前后的变化：手动 new 到容器托管

先看清这一课到底改变了什么。手动方式下，「构建模型」是业务代码的一部分；整合后，这件事被前移到配置文件，模型实例成为容器里的一个普通 Bean：

```mermaid
graph LR
    subgraph Before["2-2：手动构建"]
        M1["业务代码"] --> M2["OpenAiChatModel.builder()<br/>自己在代码里传 baseUrl 与模型名"]
    end
    subgraph After["2-3：自动装配"]
        P["application.properties<br/>langchain4j.open-ai.chat-model.*"] --> S["open-ai-spring-boot-starter<br/>自动配置"]
        S --> B["容器中的 OpenAiChatModel Bean"]
        B -- "@Autowired 注入" --> A["业务代码与测试类"]
    end
```

收益不只是少写几行：模型的三要素（地址、Key、模型名）集中在配置文件里，换供应商、换模型、区分多环境（dev/test/prod 各配一套）都变成改配置的事，这正是上一篇「接入公式」的工程化落地。

## 第一步：把适配器坐标换成 starter

在 2-2 的基础上，把 `langchain4j-open-ai` 换成它的 Spring Boot Starter 版本：

```xml
<!-- LangChain4j 的 Spring Boot Starter：自动装配 OpenAiChatModel -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-open-ai-spring-boot-starter</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
```

starter 本身包含了 `langchain4j-open-ai` 的全部能力，额外附赠自动配置类，它读取你的 `application.properties`，在容器启动时自动创建并注册 `OpenAiChatModel` Bean。（版本号沿用上一课的实测结论：beta3 真实存在，beta4 未发布。）

## 第二步：application.properties 配置三要素

```properties
server.port=8080

# 接入三要素：Key、地址、模型名
langchain4j.open-ai.chat-model.api-key=demo
langchain4j.open-ai.chat-model.base-url=http://langchain4j.dev/demo/openai/v1
langchain4j.open-ai.chat-model.model-name=gpt-4o-mini

# 请求与响应日志：打开后控制台可见模型交互细节
langchain4j.open-ai.chat-model.log-requests=true
langchain4j.open-ai.chat-model.log-responses=true
```

课程用 `api-key=demo` 配合演示端点做免 Key 教学（demo 是框架约定的测试标识）。还有一条实战经验值得记下：官方文档的示例当时默认用 `gpt-4o` 且不写 `baseUrl`，在演示环境实测跑不通，默认地址加文档模型名的组合会触发限流（`m2` 错误），于是课程补上 `baseUrl` 并把模型换成 `gpt-4o-mini`——**文档示例与实际环境有出入时，以你的实测为准**。`log-requests/log-responses` 打开后，每次模型调用的请求体与响应体都会打进日志，排查问题时极有价值（生产环境记得关，避免泄露对话内容）。

## starter 家族的命名规律与多模型并存

掌握一个 starter，就掌握了整个家族。LangChain4j 的 Spring Boot starter 遵循统一的命名公式：`langchain4j-<厂商>-spring-boot-starter`，配置前缀也随之对齐，OpenAI 是 `langchain4j.open-ai.chat-model.*`，换一个厂商，前缀就换成对应厂商的命名空间。需要多模型并存时，各前缀的配置块互不干扰，容器里会同时出现多个模型 Bean，用 `@Qualifier` 或字段名区分即可。

课程工程的 `application.properties` 里就同时存在两组配置：一组走 `langchain4j.open-ai.chat-model.*`（OpenAI 兼容模式指向阿里百炼的兼容端点，模型 deepseek-r1），另一组走 `langchain4j.community.dashscope.chat-model.*`（DashScope 原生接入，模型 qwen-max）。注意后者带 **community** 字样，非 OpenAI 系的主流厂商适配在 `langchain4j-community` 模块族里，引入时要配套 `langchain4j-community-bom`。这套「命名公式 + 前缀隔离 + community 模块族」的组合拳，就是 LangChain4j 敢说「15+ 提供商统一接入」的工程底气。

## 第三步：注入即用

课程工程的真实测试代码（来源：`src/test/java/org/example/LLMTest.java`）：

```java
@SpringBootTest
public class LLMTest {

    @Autowired
    private OpenAiChatModel openAiChatModel;

    @Test
    public void testSpringBoot() {
        String answer = openAiChatModel.chat("你好");
        System.out.println(answer);
    }
}
```

对比 2-2 的 `helloWorld()`：没有 builder、没有三要素参数，`@Autowired` 把容器里的 `OpenAiChatModel` 注入进来，直接 `.chat("你好")` 调用。`@SpringBootTest` 会先启动完整的 Spring 上下文，这里埋着一个高频坑：**如果工程里没有启动类（`@SpringBootApplication`），上下文起不来，注入直接失败**。课程演示就故意踩了这一下：测试跑挂后补建 `Application.java` 才通过。另一个隐含约束是 starter 的配置前缀必须正确（`langchain4j.open-ai.chat-model.*`），前缀错了容器里就不会有这个 Bean，注入时报的却是空指针，从现象到根因隔了一层，排错时先查配置前缀。

## 本机端到端实测

以上三步我在本机用真实依赖完整验证。构建环境：Docker 镜像 `maven:3.9-eclipse-temurin-21`，依赖 `langchain4j-open-ai-spring-boot-starter:1.0.0-beta3`（Maven Central 直连），`mvn package` 产出可执行 jar：

```text
target/lc4j-sboot-1.0-SNAPSHOT.jar
```

为了让「Bean 是否真的被装配」可观测，我加了一个验证控制器：`/who` 返回注入的 Bean 的实际类名，`/chat` 用这个 Bean 真实发起对话。应用启动正常（`Started Application in 3.454 seconds`），两个端点的真实输出：

```text
--- GET /who ---
OpenAiChatModel bean -> dev.langchain4j.model.openai.OpenAiChatModel
```

```text
--- GET /chat ---
chat failed: 500 Server Error: "{ "error": { "message": "Incorrect API key
provided: sk-EoXEh***.", "type": "invalid_request_error",
"code": "invalid_api_key", "status": 401 } }"
```

两条输出合起来读：`/who` 证明 **starter 的自动装配真实生效**：`OpenAiChatModel` 已作为 Bean 存在于容器中，`@Autowired` 注入成功，本课的核心目标达成；`/chat` 证明注入的 Bean 能发起真实 HTTP 请求，只是演示端点的共享 Key 已失效（与 2-2 实测结论一致），返回 401。换成你自己的服务地址与有效 Key 后，同样的代码即可拿到真实回答，该对话输出需有效 API Key 环境，未在本机验证。

## 回到六层架构看这一课

把第 1-2 篇的六层架构拿出来对照，这一课做的事情可以精确定位：我们在**应用层**写业务代码，在**应用技术层**引入 LangChain4j 的 starter，它的自动配置类就是应用技术层的组件，负责把请求翻译到**模型层**；而模型层的位置由配置文件里的三要素指定。你唯一没碰的是云原生层与基础设施层（容器编排与 GPU 算力），它们被云厂商与运维接管了。分层架构「单向依赖、逐层传递」的纪律，在这套整合方案里体现得相当纯粹：业务代码只依赖 Bean，Bean 只依赖配置，配置只描述模型层的位置。

## 小结

- 整合三步：适配器坐标换成 `langchain4j-open-ai-spring-boot-starter` → properties 配置三要素（api-key/base-url/model-name）→ `@Autowired` 注入即用；
- 模型实例从「业务代码手动构建」变为「容器托管的 Bean」，三要素收进配置文件，换模型改配置不改代码；
- 高频坑：没有启动类时 `@SpringBootTest` 注入失败；配置前缀写错时 Bean 不存在但报空指针；
- `log-requests/log-responses` 是模型调用的「调试开关」，排障利器，生产慎开；
- 实测确认：beta3 starter 自动装配真实可用，模型对话卡点仅在端点鉴权；
- 下一课盘点 LangChain4j 支持接入哪些大模型。
