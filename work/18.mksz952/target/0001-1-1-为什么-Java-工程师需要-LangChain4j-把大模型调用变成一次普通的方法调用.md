---
disableNunjucks: true
title: "为什么 Java 工程师需要 LangChain4j：把大模型调用变成一次普通的方法调用"
date: 2026-11-24 09:00:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 为什么 Java 工程师需要 LangChain4j：把大模型调用变成一次普通的方法调用

如果说 2023 年你还可以把「AI 应用开发」当成 Python 程序员的专属领域，那么现在打开招聘网站搜「Java 开发」，约八成的岗位描述里已经写上了「熟悉 AI 集成者优先」。这一篇是 LangChain4j 系列的开篇，回答三个问题：Java 工程师做 AI 应用到底卡在哪、LangChain4j 这个框架解决的是什么问题、以及它凭什么能让「调用大模型」像调用一个普通 Java 方法一样简单。读完你会建立起整套课程的心智地图，并且亲手验证它最核心的底层机制。

## 一、Java 工程师的真实困境

先把痛点摆清楚。业务系统在快速 AI 化，各行各业都在用大模型给企业信息赋能，而市面上绝大多数 AI 开发资料、教程和开源生态都是围绕 Python 的。摆在 Java 工程师面前的路只有两条：

1. **硬着头皮学 Python**：语言本身不难，但意味着你要在 Java 技术栈之外再维护一套工具链、一套工程习惯，Java 主系统里的既有资产（微服务、中间件、领域模型）全都用不上。
2. **自己从头造轮子**：自己对接每一家大模型的 HTTP API、自己处理不同厂商的接口差异、自己做会话管理、自己拼提示词、自己实现聊天记忆和函数调用。每一项都不难，加起来却是无底的精力黑洞：大部分时间耗在「对接」上，而不是业务实现上。

而市场等不了。金融、政务、电信这些核心行业的主系统九成以上是 Java 写的，它们升级 AI 能力时不可能推翻重写，能跑在 Java 微服务里的 AI 应用才是企业真正要落地的东西。这就是「行业在逼 Java 工程师转型」的具体含义。从回报看，带 AI 技能的 Java 岗位薪资普遍高于普通后端，面试竞争力也会跟着提升。

## 二、LangChain4j 的定位：Java 生态的亲儿子

LangChain4j 的定位一句话可以说清：**专为 Java 开发者提供的 AI 应用开发框架**。它把上面那些「脏活累活」打包成类似乐高积木的组件，你负责拼装，它负责对接。它的价值集中在三点：

- **与 Java 生态无缝集成**。熟悉的 Spring Boot 工程、Maven 工程照旧使用，加几个依赖、写几行配置，Java 应用就具备了调用大模型的能力，就像调用普通 Java 方法一样，全程 Java 语法，开发效率不降级。
- **开箱即用的高级抽象**。AI Services（把大模型封装成接口的动态代理）、ChatMemory（聊天记忆）、Tools（函数调用）、MCP（模型上下文协议）、RAG（检索增强生成）等核心能力都有现成组件，你只关注业务代码。
- **屏蔽底层差异**。不同厂商模型的接口细节被统一封装，换模型通常只改配置或换一个构建器，业务代码不动。

上手门槛也不高，熟悉 Maven 和 Spring Boot 工程即可。课程工程使用 **LangChain4j 1.0.0-beta4 + Spring Boot 3.2.6 + JDK 17**，依赖通过 `langchain4j-bom` 统一管理版本，以下是课程工程 `pom.xml` 中的关键部分（来源：`pom.xml`）：

```xml
<properties>
    <maven.compiler.source>17</maven.compiler.source>
    <maven.compiler.target>17</maven.compiler.target>
    <spring-boot.version>3.2.6</spring-boot.version>
    <langchain4j.version>1.0.0-beta4</langchain4j.version>
</properties>

<dependencyManagement>
    <dependencies>
        <!-- SpringBoot 依赖管理清单 -->
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-dependencies</artifactId>
            <version>${spring-boot.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
        <!-- langchain4j 依赖管理清单 -->
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-bom</artifactId>
            <version>${langchain4j.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

引入 BOM 后，具体组件（如 `langchain4j-open-ai-spring-boot-starter`、`langchain4j-mcp`、`langchain4j-pinecone`）就无需再逐个写版本号，这和 Spring Boot 生态的惯用做法完全一致，对 Java 工程师来说几乎零学习成本。LangChain4j 迭代很快，从 2023 年 11 月的 0.1.0 到课程采用的 1.0.0-beta4 只用了一年多，跟学时以官网当前版本为准，留意文档与所选版本的出入。

## 三、最小示例：一次「像普通方法一样」的大模型调用

看一段课程工程里的真实代码，它解决的问题是：用最少的代码完成一次大模型对话（来源：`src/test/java/org/example/LLMTest.java`）：

```java
@Test
public void helloWorld() {
    OpenAiChatModel model = OpenAiChatModel.builder()
            .baseUrl("http://langchain4j.dev/demo/openai/v1")
            .modelName("gpt-4o-mini") //设置模型名称
            .build();
    String answer = model.chat("你是谁");
    System.out.println(answer);
}
```

构建器指定服务地址和模型名，然后 `model.chat("你是谁")` 返回一个 `String`，这就是「像调用普通 Java 方法一样调用大模型」：没有手写 HTTP 客户端，没有处理 JSON 反序列化，没有拼请求头。这段代码需要 Maven 拉取 LangChain4j 依赖、并能访问 `baseUrl` 指向的模型服务（正式使用时换成厂商地址加你自己的 API Key），本机没有 JDK 与模型服务凭证，未在本机验证运行输出。

那么框架是怎么把一个接口方法变成一次模型调用的？答案是 Java 的**动态代理**（Dynamic Proxy）：运行时生成一个实现类，拦截方法调用，翻译成模型请求。下面的时序图讲清这条调用链：

```mermaid
sequenceDiagram
    participant Dev as 业务代码
    participant Proxy as AiServices 动态代理
    participant LLM as 大模型服务
    Dev->>Proxy: assistant.chat("LangChain4j")
    Proxy->>Proxy: 读取提示词模板并填入参数
    Proxy->>LLM: 组装 HTTP 请求发送提示词
    LLM-->>Proxy: 返回生成的文本
    Proxy-->>Dev: 以 String 返回值交给调用方
```

关键点：业务代码只面对接口编程，翻译工作全部发生在代理内部。这个机制用纯 JDK 代码就能验证，下面这段自包含示例（不需要任何第三方依赖）演示了「接口 + 注解 + 动态代理」如何把方法调用翻译成提示词，已在 Docker 容器 `eclipse-temurin:21`（JDK 21）中实测编译运行（本机为 JRE 8 无 javac，故借容器内的 JDK 验证）：

```java
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Proxy;

/**
 * 用纯 JDK 代码演示 LangChain4j AiServices 的核心机制：
 * 业务代码只声明接口，框架在运行时生成动态代理，
 * 把「方法调用」翻译成「大模型请求」。
 */
public class AiServiceDemo {

    /** 模拟 LangChain4j 的 @UserMessage 注解：标记该方法对应哪句提示词模板 */
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface UserMessage {
        String value();
    }

    /** 1. 业务视角：只声明接口，不写任何实现类 */
    interface Assistant {
        @UserMessage("用一句话介绍 {{it}} 是什么")
        String chat(String topic);
    }

    /** 2. 框架视角：运行时生成动态代理，拦截方法调用并翻译成模型请求 */
    static class MiniAiServices {
        static <T> T create(Class<T> iface) {
            Object proxy = Proxy.newProxyInstance(
                    iface.getClassLoader(),
                    new Class<?>[] { iface },
                    (p, method, args) -> {
                        UserMessage um = method.getAnnotation(UserMessage.class);
                        String prompt = um.value().replace("{{it}}", String.valueOf(args[0]));
                        // 真实的 LangChain4j 在这里会：组装 HTTP 请求 -> 调用大模型 -> 解析响应文本
                        return "[代理已拦截] 本次将发送给大模型的提示词: " + prompt;
                    });
            return iface.cast(proxy);
        }
    }

    /** 3. 使用视角：拿到代理对象后，就像调用普通 Java 方法一样「调用大模型」 */
    public static void main(String[] args) {
        Assistant assistant = MiniAiServices.create(Assistant.class);
        System.out.println(assistant.chat("LangChain4j"));
        System.out.println(assistant.chat("RAG"));
    }
}
```

编译运行命令与真实输出：

```bash
javac AiServiceDemo.java && java AiServiceDemo
```

```text
[代理已拦截] 本次将发送给大模型的提示词: 用一句话介绍 LangChain4j 是什么
[代理已拦截] 本次将发送给大模型的提示词: 用一句话介绍 RAG 是什么
```

注意，示例里代理返回的是模拟文本，真实的 LangChain4j 在代理内部做的是组装 HTTP 请求、调用大模型、解析响应，那部分需要模型服务与 API Key 环境，未在本机验证。但「方法调用如何变成提示词」这一步的机制，上面就是实测结果。

## 四、整套课程的知识地图

LangChain4j 的能力体系可以画成一张地图，后续每一篇都是在放大其中一块：

```mermaid
mindmap
  root((LangChain4j<br/>Java大模型工程))
    接入模型
      OpenAI 标准协议接入
      DeepSeek
      阿里百炼与通义千问
      工厂模式集成多模型
    记忆宫殿 ChatMemory
      内存记忆与持久化
      会话隔离
      MySQL 存储介质
    咒语工程 提示词
      @SystemMessage 角色约束
      @UserMessage 与 @V 参数
      结构化输出
    Tools 工具
      @Tool 函数调用
      大模型与本地函数的调用流程
    案例实战 V1
      AI 招领助手
      意图识别与失物登记
    向量知识库 RAG
      文档加载与分割
      向量存储 Pinecone
      知识库智能客服
    案例实战 V2
      RAG 整合大模型查询
    MCP
      协议原理
      接入百度地图 MCP 服务
```

学习路径是有意设计的：先「接入模型」打通最底层，再依次掌握记忆、提示词、工具三大核心组件，然后靠两个实战项目（AI 招领助手 V1/V2）把组件串成真实系统，最后用 RAG 解决「让大模型懂你的私有知识」、用 MCP 解决「让大模型连接外部世界」。

## 五、学完能收获什么

对照课程设计，可以期待六项具体收获：

1. **掌握 LangChain4j 核心架构**：AiService、ChatMemory、Tools、RAG、MCP 等核心组件的原理与用法；
2. **多场景落地能力**：每个知识点都配落地实践（如基于提示词的法律咨询助手、自定义 MySQL 聊天记忆存储）；
3. **举一反三的扩展思维**：比如聊天记忆该选 Redis 还是 MySQL、向量存储该选哪个组件——技术选型本身就是能力；
4. **AI 全流程实战经验**：从零到一开发「AI 招领助手」，覆盖架构设计、功能开发、阶段测试的完整节奏；
5. **工程化思维**：不只是让 Demo 跑起来，还包括疑难问题的排查思路；
6. **源码级理解**：对核心组件做源码剖析，线上出问题时你能定位到别人定位不到的方向。

## 小结

- AI 应用开发的需求正在涌入 Java 主场，Java 工程师的困境是「要么换语言、要么造轮子」；
- LangChain4j 用「Java 生态无缝集成 + 开箱即用的高级抽象」回应了这个困境，让调用大模型与调用普通 Java 方法无异；
- 它的魔法核心是动态代理：业务代码面向接口，代理在运行时把方法调用翻译成提示词并发给大模型，这一机制用纯 JDK 代码实测验证过；
- 后续内容沿「接入模型 → 记忆 → 提示词 → 工具 → 实战 → RAG → MCP」的路径展开，每一步都配可运行的代码。
