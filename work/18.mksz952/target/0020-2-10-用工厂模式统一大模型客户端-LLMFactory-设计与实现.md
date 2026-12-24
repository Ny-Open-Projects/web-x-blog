---
disableNunjucks: true
title: "用工厂模式统一大模型客户端：LLMFactory 设计与实现"
date: 2026-11-24 09:38:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 用工厂模式统一大模型客户端：LLMFactory 设计与实现

前面几节里，我们已经用 LangChain4j 接入了 OpenAI、DeepSeek、阿里百炼 Qwen、通义万相等多个大模型，每接一个模型，就要在某处写一遍 `builder()` 构造代码。模型数量一多，构造逻辑散落在各个测试类和业务类里，重复率高、改起来也麻烦。这一节解决的就是这个问题：把「选哪个模型」和「怎么构造这个模型的客户端」两件事分开，调用方只传一个模型标识，工厂返回统一接口的实现。读完你会得到一个可扩展的 `LLMFactory`，后续再接新模型时，只需要加一个枚举值和一个实现类。

## 问题：模型接多了之后，构造代码开始失控

先看现状。在接入 DeepSeek 和百炼的章节里，测试代码大致长这样：

```java
@Autowired
private OpenAiChatModel openAiChatModel;

@Test
public void testSpringBoot() {
    String answer = openAiChatModel.chat("你好");
    System.out.println(answer);
}
```

这段代码本身没问题，但它依赖 Spring Boot 的自动装配：`OpenAiChatModel` 的 baseUrl、apiKey、modelName 都写在 `application.properties` 里，由框架读取并构造。一旦离开 Spring 环境（比如在工具类里、在非 Spring 的项目里），你就得手动写一遍完整的 builder 链式调用：

```java
OpenAiChatModel model = OpenAiChatModel.builder()
        .baseUrl("http://langchain4j.dev/demo/openai/v1")
        .modelName("gpt-4o-mini")
        .build();
```

每接一个模型就写一遍，而且调用方必须知道「这是哪个模型、构造参数是什么」。和直接用 starter 注入对比：starter 适合固定用几个模型的常规应用，工厂适合需要运行时按标识动态选模型的场景，两者并不冲突。下面这张图对比了重构前后的调用关系：

```mermaid
flowchart LR
    subgraph Before["重构前：调用方直接面对每个模型"]
        A1["测试类1"] --> B1["OpenAiChatModel.builder()"]
        A2["测试类2"] --> B2["QwenChatModel.builder()"]
        A3["测试类3"] --> B3["WanxImageModel.builder()"]
    end
    subgraph After["重构后：工厂统一收敛构造逻辑"]
        C["调用方"] -->|"传 modelType 枚举"| D["LLMFactory"]
        D --> E["LLMService 统一接口"]
        E --> F1["OpenAiLLMService"]
        E --> F2["QwenLLMService"]
    end
```

重构前，构造知识分散在各处；重构后，调用方只认识一个接口和一个工厂，模型细节被关进了各自的实现类里。这就是经典的工厂模式（Factory Pattern）在 AI 应用里的用法。

## 设计：接口、枚举、工厂三件套

整套设计只有三个角色，先从统一接口开始。这个工厂在设计模式分类里属于「简单工厂」：一个静态方法按传入的类型标识返回产品对象。不管底层是 OpenAI 还是 Qwen，对调用方来说能力是一样的：「给一句提示词，返回一段回答」。把它抽象成一个接口（以下代码均来自课程工程 `org.example.factory` 包）：

```java
package org.example.factory.service;

public interface LLMService {
    String chat(String prompt);
}
```

接口只声明一个 `chat` 方法，任何大模型客户端只要能完成「文本进、文本出」，就能实现它。

第二步，定义支持的模型类型枚举。放在工厂类内部，让「这个工厂能造什么」一目了然：

```java
package org.example.factory;

import org.example.factory.service.LLMService;
import org.example.factory.service.OpenAiLLMService;
import org.example.factory.service.QwenLLMService;

public class LLMFactory {

    public enum modelType{
        OPENAI,QWEN
    }

    public static LLMService createLLMService(modelType type){
        return switch (type){
            case QWEN -> new QwenLLMService();
            case OPENAI -> new OpenAiLLMService();
        };
    }
}
```

这里用了 Java 21 的 switch 表达式：`switch (type)` 直接作为返回值，每个分支用箭头语法 `case QWEN -> new QwenLLMService()` 返回对应实现。因为枚举只声明了 `OPENAI` 和 `QWEN` 两个值，编译器能确认分支是完备的，不需要 `default`；以后往枚举里加新模型而忘了在工厂里加分支，编译器会直接报错，这是一种「让编译器替你兜底」的设计。

第三步，工厂方法 `createLLMService` 接收枚举参数，返回的是接口类型 `LLMService`，而不是任何一个具体类。调用方拿到的是「某个能 chat 的东西」，至于是哪家模型，它不需要知道。

## 实现：把 builder 构造收进各自的实现类

两个实现类分别封装两个模型的客户端构造。先看 Qwen（阿里百炼）的版本：

```java
package org.example.factory.service;

import dev.langchain4j.community.model.dashscope.QwenChatModel;

public class QwenLLMService  implements  LLMService{

    private final QwenChatModel qwenChatModel;

    public QwenLLMService(){
        this.qwenChatModel =  QwenChatModel.builder().build();
    }
    @Override
    public String chat(String prompt) {
        return qwenChatModel.chat(prompt);
    }
}
```

构造函数里完成 `QwenChatModel` 的实例化，`chat` 方法只是转发。这里有个细节：`builder().build()` 没有显式传 apiKey 和 modelName，`QwenChatModel` 属于 LangChain4j 的 community 扩展包（`langchain4j-community-dashscope`），实际工程中建议把 apiKey 显式传入或从配置读取，避免部署时缺配置导致运行报错。

再看 OpenAI 的版本：

```java
package org.example.factory.service;

import dev.langchain4j.model.openai.OpenAiChatModel;

public class OpenAiLLMService  implements LLMService{

    private final OpenAiChatModel openAiChatModel;

    public OpenAiLLMService(){
            this.openAiChatModel = OpenAiChatModel.builder().
                    baseUrl("http://langchain4j.dev/demo/openai/v1")
                    .modelName("gpt-4o-mini").build();
    }
    @Override
    public String chat(String prompt) {
       return  openAiChatModel.chat(prompt);
    }
}
```

两个类的骨架完全一致：成员变量持有模型客户端、构造函数里 builder 构建、`chat` 转发。差别只在 builder 的参数，这正是工厂模式的价值：**构造差异被限制在实现类内部**，接口层完全一致。

## 测试：一行工厂调用切换模型

写一个测试方法验证工厂的效果（来自课程工程 `LLMTest.java`）：

```java
@Test
public void testOpenAiFactory (){
    LLMService llmService = LLMFactory.createLLMService(LLMFactory.modelType.OPENAI);
    String chat = llmService.chat("你是谁？");
    System.out.println(chat);
}
```

调用方只做三件事：传枚举、拿接口、调 `chat`。想换成 Qwen？把 `LLMFactory.modelType.OPENAI` 改成 `QWEN` 即可，其余代码一行不动。

## 实测验证：工厂骨架与真实依赖都跑通了

为了确认上面这套代码真实可用，我做两层验证。

**第一层：工厂骨架逻辑**。用一个纯 JDK 21 环境运行同构的工厂示例（枚举 + switch 表达式 + 两个实现），在 `eclipse-temurin:21` 容器中编译运行的输出如下（本地模拟的客户端，验证的是工厂分发逻辑本身）：

```text
OPENAI -> OpenAiLLMService
  chat: [OpenAiLLMService/gpt-4o-mini] echo: 你是谁
QWEN -> QwenLLMService
  chat: [QwenLLMService/qwen-max] echo: 你是谁
```

同一个工厂方法，传不同枚举就返回不同实现类，分发逻辑符合预期。

**第二层：真实 langchain4j 依赖下的编译**。把课程工程里 `LLMFactory`、`LLMService`、`OpenAiLLMService`、`QwenLLMService` 四个真实源文件放进 Maven 工程，依赖版本用 Maven Central 上实际存在的 `1.0.0-beta3`（课程 pom 里写的 beta4 并未发布），在 `maven:3.9-eclipse-temurin-21` 容器中执行 `mvn compile`：

```text
mvn -q compile
EXIT_CODE=0
```

编译零告警通过，说明 `OpenAiChatModel` 与 community 包的 `QwenChatModel` 在 beta3 下的 API 签名与文中代码一致。

**对话输出未在本机验证**：本机没有真实 API Key，实际调用返回了 401：课程代码里 `baseUrl` 指向 langchain4j.dev 的演示代理，它会转发到真实的 OpenAI 服务，默认的演示 Key 被拒绝，真实响应如下：

```text
{
  "error": {
    "message": "Incorrect API key provided: sk-EoXEh***************************************i1sd. You can find your API key at https://platform.openai.com/account/api-keys.",
    "type": "invalid_request_error",
    "code": "invalid_api_key",
    "param": null,
    "status": 401
  }
}
```

这个 401 恰好说明链路是通的：工厂成功构造了客户端、请求真正发到了服务端，只是鉴权没过。拿到自己的 Key 后替换 baseUrl 与 apiKey，即可得到正常回答。

## 扩展：新增一个模型只需要三步

工厂模式的好处在使用一段时间后才显现。假设明天要接入新的模型供应商：

```mermaid
flowchart TD
    S1["第1步：modelType 枚举加一个值"] --> S2["第2步：新建 XxxLLMService 实现 LLMService"]
    S2 --> S3["第3步：工厂 switch 加一个分支"]
    S3 --> S4["调用方传新枚举值即可使用"]
```

三步全是「加法」，不改动任何既有代码，对扩展开放、对修改关闭。上一节的通义万相文生图（`WanxImageModel`）这类多模态能力同样适用这个思路：为图片生成单独定义一个 `ImageService` 接口和对应实现，与文本对话服务并列挂在各自的工厂下，调用方依旧只面向接口。如果后续模型多到 switch 开始膨胀，还可以进阶成注册表（`Map<modelType, Supplier<LLMService>>`）或工厂方法模式，把「加分支」变成「注册一项」。

## 小结

- **核心矛盾**：每接一个模型就写一遍 builder 构造，重复且分散；工厂模式把「构造」收敛到一处。
- **三件套**：`LLMService` 统一接口（文本进文本出）、`modelType` 枚举（声明能造什么）、`LLMFactory` 静态工厂方法（switch 表达式按枚举分发）。
- **实现类职责单一**：每个 `XxxLLMService` 只做两件事：在构造函数里 build 客户端，在 `chat` 里转发调用。
- **编译器兜底**：枚举 + switch 表达式的组合让「加了枚举忘加分支」成为编译错误而不是线上事故。
- **实测结论**：课程四个真实类在 langchain4j `1.0.0-beta3` 下 `mvn compile` 通过；工厂分发逻辑在 JDK 21 容器验证无误；真实对话因无 API Key 返回 401（输出已如实贴出），换 Key 后即可跑通。
