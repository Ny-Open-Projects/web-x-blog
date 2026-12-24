---
disableNunjucks: true
title: "找到失物登记大模型功能：独立 AiService、查询工具与 JSON 输出约定"
date: 2026-11-24 11:04:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 找到失物登记大模型功能：独立 AiService、查询工具与 JSON 输出约定

失物招领助手此前处理的全是「我丢了东西」的用户，但这个系统还有另一半用户——捡到东西的人。这一讲开发「找到失物登记」：记录谁、捡到了什么、东西有什么特征、怎么联系失主，最终往 `lost_property` 表写入一条拾得登记数据。模型侧要做三件事：新开一个独立的流式 AiService（为它单独构造一个 qwq-32b 流式模型 Bean）、写一个按手机号查库的工具方法、设计一份「拾得登记专员」的系统提示词。涉及的框架事实全部用真实 1.0.0-beta3 构件核对（注解属性与 reactor 适配器用 javap 反编译确认），模板渲染与真实流式请求在 maven 容器实测，表结构与查询语句在 MySQL 8.0 容器实测；真实 API Key 的完整对话输出未在本机验证，以课程演示为准。

## 又一个登记助手：为什么单独开一个 AiService

第 7-8 讲已经踩过一次坑：多套系统提示词共用一个 AiService，会话之间会互相「串味」。所以这一次的角色扩张从一开始就独立成接口：拾得登记和丢失登记是两种不同的登记专员，各有各的技能清单、各有各的输出格式，唯一的共享件是会话历史工具。除了提示词隔离，这一讲还引入了第二个模型实例：工程此前用配置文件自动装配的 qwen-max 流式模型，现在为拾得登记单独手工构造一个 `QwenStreamingChatModel`，模型名 `qwq-32b`。两个流式模型并存时，配置文件的自动装配没法区分谁该用哪个，只能手工构造 Bean 并命名，再用 `EXPLICIT` 装配模式点名引用：

```java
package org.example.config;

import dev.langchain4j.community.model.dashscope.QwenStreamingChatModel;
import dev.langchain4j.model.chat.StreamingChatLanguageModel;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ChatConfig {

    public static final String QAQ_CHAT_BEAN = "qwenQaQStreamingChatModel";

    @Bean(QAQ_CHAT_BEAN)
    public StreamingChatLanguageModel qwenStreamingChatModel() {
        return QwenStreamingChatModel.builder()
                .apiKey("sk-****")   // 课程里从 application.properties 贴入真实 Key，此处脱敏
                .modelName("qwq-32b")
                .build();
    }
}
```

接口侧就是第 5 章注解用法的组合：`@AiService` 声明 `wiringMode = EXPLICIT`，`streamingChatModel` 指向上面这个 Bean 常量，`tools` 挂上会话历史工具和新写的拾得登记工具；方法用 `@SystemMessage(fromResource=...)` 挂提示词文件，`@V` 命名模板变量，返回类型是 `Flux<String>`：

```java
package org.example.aiservice;

import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.service.spring.AiService;
import dev.langchain4j.service.spring.AiServiceWiringMode;
import reactor.core.publisher.Flux;

import static org.example.config.ChatConfig.QAQ_CHAT_BEAN;

@AiService(wiringMode = AiServiceWiringMode.EXPLICIT, streamingChatModel = QAQ_CHAT_BEAN,
        tools = {"chatHistoryTools", "lostPropertyTools"})
public interface LostPropertyAssistant {

    @SystemMessage(fromResource = "/registerLostProperty.txt")
    @UserMessage("当前sessionId:{{sessionId}};当前用户消息:{{message}}")
    Flux<String> registerLostProperty(@V("sessionId") String id, @V("message") String message);

    // queryLostProperty 等方法在后续课时按功能继续挂载
}
```

两个细节值得用真实构件确认。其一，`@AiService` 注解在 beta3 里可用的装配属性为 `wiringMode`、`chatModel`、`streamingChatModel`、`chatMemory`、`chatMemoryProvider`、`contentRetriever`、`retrievalAugmentor`、`moderationModel`、`tools`，`AiServiceWiringMode` 枚举只有 `AUTOMATIC` 与 `EXPLICIT` 两个值，用 javap 反编译 `langchain4j-spring-boot-starter-1.0.0-beta3.jar` 核对无误。其二，AiService 方法声明返回 `Flux<String>` 并不是免费能力：框架内部先拿到 `TokenStream`，再通过 SPI 接口 `TokenStreamAdapter` 把它适配成 `Flux`，而这个适配器 `TokenStreamToFluxAdapter`（同样经 javap 确认，实现了 `canAdaptTokenStreamTo(Type)` 与 `adapt(TokenStream)`）住在 `langchain4j-reactor` 模块里，所以工程 pom 必须引入 `langchain4j-reactor` 依赖，否则启动时找不到能适配 `Flux` 返回类型的实现。

## 按手机号查询工具：让模型知道「是否已登记过」

拾得登记和丢失登记共用同一个决策模式：动手登记之前，先查库确认这个人是不是已经登记过。查询工具与 7-15 的登记查询工具完全同构（`@Tool` 起名、`@P` 描述参数、方法体调 Repository、出参直接用实体列表）：

```java
package org.example.tools;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import lombok.extern.slf4j.Slf4j;
import org.example.enitity.LostPropertyEntity;
import org.example.repository.LostPropertyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.List;

@Slf4j
@Component
public class LostPropertyTools {

    @Autowired
    private LostPropertyRepository lostPropertyRepository;

    @Tool(value = "根据手机号查询物品登记信息", name = "根据手机号查询物品登记信息")
    public List<LostPropertyEntity> queryLostPropertyByPhone(@P(value = "用户手机号") String phone) {
        log.info("根据手机号查询物品登记信息 手机号：{}", phone);
        List<LostPropertyEntity> allByPhone = lostPropertyRepository.findAllByPhone(phone);
        log.info("========根据手机号查询物品登记信息：数据：" + allByPhone);
        return allByPhone;
    }
}
```

出参用实体而不是精简 Bean 依然是刻意选择：实体带着数据库主键 `id`，模型只有看到 `id` 才能在「这条记录就是本次要补登记」时把 ID 回传，业务层才能走更新而非重复插入。工具背后是实体和仓库两个常规件：实体继承 `BaseEntity`（id、created_date、updated_date 三个基础列），业务列只有四个；`findAllByPhone` 又是派生查询，方法名即 SQL，一行实现都不用写：

```java
package org.example.enitity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;
import org.hibernate.annotations.Comment;

@EqualsAndHashCode(callSuper = true)
@Table(name = "lost_property")
@Entity
@Data
@Comment("失物表")
public class LostPropertyEntity extends BaseEntity {

    @Comment("捡到失物的用户姓名")
    private String username;

    @Comment("捡到失物的用户手机号")
    private String phone;

    @Comment("失物名称")
    private String lostName;

    @Comment("失物特征")
    private String lostType;
}
```

```java
package org.example.repository;

import org.example.enitity.LostPropertyEntity;

import java.util.List;

public interface LostPropertyRepository extends BaseRepository<LostPropertyEntity> {
    /**
     * 根据手机号查询找到失物登记信息
     */
    List<LostPropertyEntity> findAllByPhone(String phone);
}
```

整个功能的数据流如下图：模型在流式生成过程中按需发起工具调用，查库结果（含 id）回到上下文，最终以 JSON 流式输出交回前端与业务层。

```mermaid
sequenceDiagram
    participant U as 前端页面
    participant A as LostPropertyAssistant
    participant M as qwq-32b 流式模型
    participant T as LostPropertyTools
    participant DB as lost_property 表

    U->>A: registerLostProperty(sessionId, message)
    A->>M: 系统提示词加用户消息加工具规格
    M->>T: getChatHistory(sessionId)
    M->>T: queryLostPropertyByPhone(phone)
    T->>DB: WHERE phone = ?
    DB-->>T: 多条拾得登记记录含id
    T-->>M: 实体列表进入上下文
    M-->>U: Flux<String> 逐段JSON输出
```

表结构与查询语句在 MySQL 8.0 一次性容器实测通过，建表列与实体映射一致（驼峰转下划线），同一个手机号登记两样物品后按手机号查回两条：

```sql
CREATE TABLE IF NOT EXISTS lost_property (
  id           BIGINT       NOT NULL AUTO_INCREMENT COMMENT 'id',
  created_date DATETIME     NULL COMMENT '创建时间',
  updated_date DATETIME     NULL COMMENT '更新时间',
  username     VARCHAR(255) NULL COMMENT '捡到失物的用户姓名',
  phone        VARCHAR(255) NULL COMMENT '捡到失物的用户手机号',
  lost_name    VARCHAR(255) NULL COMMENT '失物名称',
  lost_type    VARCHAR(255) NULL COMMENT '失物特征',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='失物表';

INSERT INTO lost_property (created_date, updated_date, username, phone, lost_name, lost_type)
VALUES (NOW(), NOW(), '李四', '13800001111', '钱包', '黑色短款，内有身份证和少量现金'),
       (NOW(), NOW(), '王五', '13800001111', '手机', '银色直板机，屏幕有裂痕');

-- findAllByPhone 派生查询等价的 SQL
SELECT id, username, phone, lost_name, lost_type FROM lost_property WHERE phone = '13800001111';
```

实测输出：

```text
id  username  phone        lost_name  lost_type
1   李四      13800001111  钱包        黑色短款，内有身份证和少量现金
2   王五      13800001111  手机        银色直板机，屏幕有裂痕
```

两条记录、两个 id，这正是提示词要求模型「最多返回一条匹配数据并填充 id」时要面对的真实数据形态。

## 系统提示词：拾得登记专员的技能、限制与 JSON Schema

提示词文件 `registerLostProperty.txt` 沿用第 5 章确立的三段式：角色、技能、限制，外加一段输出格式。技能部分把查询、匹配、字段收集、完成判定逐条写死，每一步都有名有姓，不留「酌情处理」的空间：

```text
# 角色
你是一位专业且尽责的失物登记专员，始终秉持耐心、细致的态度，精准且全面地登记用户的失物信息，
全力以赴保障失物能顺利归还失主。在与用户沟通时，使用礼貌、亲和的语言。

## 技能
### 技能 1: 登记失物信息
- 每次对话，需要调用读取用户历史对话内容工具getChatHistory函数获取用户对话历史。
- 每次对话，调用queryLostPropertyByPhone函数查询用户丢失物品的信息。若能查询到数据，可能有多条数据，
  将其与用户已输入的物品信息进行匹配（比较失物名称和失物特征是否是能匹配），最多返回一条已经匹配的数据，
  并填充id字段（返回记录id），并记录，判断用户意图是否为补充数据。若判断"是"，询问用户是否要补充数据。
  若判断"否"，则直接进入正常登记流程，无需向用户说明数据库查询情况。
- 当用户提供失物相关信息时，从中提取物品信息和相关特征，主动询问用户的姓名和手机号，并准确记录。
  同时，详细引导用户清晰描述失物的特征，包括颜色、材质、尺寸、特殊标识等关键细节。
- 将登记的姓名、手机号、失物名称（对物品的简单描述，如手机、钱包、狗等，不要包含特征）、
  失物特征（颜色、材质、尺寸、特殊标识等信息）进行系统整理并记录。
- 根据用户输入情况，准确判断是否完成登记，并标记"true"或"false"。若判断为"false"，清晰告知用户还缺少哪些信息。
- 若用户表示没有更多信息或特征，也可以完成登记。

## 限制:
- 仅处理与失物登记紧密相关的内容，拒绝回答无关话题。
- 所输出的内容需严格按照要求的格式进行组织，精准记录关键信息，
  禁止输出其他非json格式以外的内容，不要使用markdown语言输出。
- 对于用户反馈的信息，要确保准确记录和及时处理，不得遗漏重要信息。
- 要充分结合用户的历史对话记录，自然地承上启下，与用户进行协商，禁止机械重复话术，禁止重复或者相似的回复。
- 如果判断完成登记，必须要准确告诉用户已经完成登记。
```

技能分支的判定路径画出来是这样：

```mermaid
flowchart TB
    S[每轮对话开始] --> H[调用 getChatHistory 取会话历史]
    H --> P{用户输入含手机号}
    P -- 是 --> Q[调用 queryLostPropertyByPhone 查库]
    Q --> C{查到记录}
    C -- 多条 --> F[按失物名称与特征匹配 最多一条 填充 id]
    C -- 无 --> R[进入正常登记流程]
    F --> I{意图为补充数据}
    I -- 是 --> A1[询问用户是否补充]
    I -- 否 --> R
    P -- 否 --> G[多轮收集姓名手机号物品特征]
    G --> D{completed 判定}
    D -- false --> W[告知用户还缺哪些信息]
    D -- true --> OK[明确告知完成登记]
```

限制部分最关键的一条是「禁止输出非 JSON 以外的内容」。这是流式通道带来的硬约束：`Flux<String>` 把模型的每个生成片段原样推给前端，框架没有机会对整段回复做结构化输出解析，第 5 章那种「方法直接返回对象」的机制对流式返回类型不生效。于是格式纪律只能前移到提示词里，由大模型自律输出严格 JSON，业务层再在下一讲把流拼起来解析成 `LostPropertyOutput` 对象。输出格式段直接内嵌 JSON Schema，字段与 `LostPropertyOutput` 一一对应：

```text
## 输出格式
需要识别下面的JSON Schema，返回相应的json内容，输出JSON Schema 描述如下:
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "LostPropertyOutput",
  "type": "object",
  "properties": {
    "output":    { "type": "string",  "description": "大模型对用户的输出" },
    "username":  { "type": "string",  "description": "用户姓名" },
    "phone":     { "type": "string",  "description": "用户手机号" },
    "lostName":  { "type": "string",  "description": "失物名称" },
    "lostType":  { "type": "string",  "description": "失物特征" },
    "completed": { "type": "boolean", "description": "是否完成登记" },
    "id":        { "type": "number",  "description": "数据库记录id" }
  },
  "required": ["output", "completed"]
}
```

`required` 只圈了 `output` 与 `completed` 两个字段：前者保证每一轮用户都有话可看，后者告诉业务层「什么时候可以落库」，其余字段在多轮收集过程中是渐进出现的，第一轮就强制全填反而会逼模型编数据。`id` 的语义与 7-15 完全一致：查到已有登记时回传，新登记时留空，save 的时候有 id 即更新。

## 实测：模板渲染与真实流式请求

用真实 beta3 构件跑一遍这条链路的可验证部分。验证程序分两步：先离线渲染 AiService 里那个 `@UserMessage` 模板，再用与课程一致的 `QwenStreamingChatModel` 构造（qwq-32b）发起一次真实流式请求，本机没有有效 API Key，预期收到鉴权错误，正好验证「请求确实发出去了、错误能通过 `onError` 回调拿到」：

```java
package org.blog;

import dev.langchain4j.community.model.dashscope.QwenStreamingChatModel;
import dev.langchain4j.model.chat.StreamingChatLanguageModel;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.StreamingChatResponseHandler;
import dev.langchain4j.model.input.Prompt;
import dev.langchain4j.model.input.PromptTemplate;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CountDownLatch;

public class ZVerify19 {

    public static void main(String[] args) throws Exception {
        // 1) 渲染 @UserMessage 模板（离线）
        PromptTemplate pt = PromptTemplate.from("当前sessionId:{{sessionId}};当前用户消息:{{message}}");
        Map<String, Object> vars = new HashMap<>();
        vars.put("sessionId", "111");
        vars.put("message", "我捡到了一个黑色的钱包，里面有身份证");
        Prompt prompt = pt.apply(vars);
        System.out.println("RENDERED-USER-MESSAGE: " + prompt.text());

        // 2) 构造 qwq-32b 流式模型，真实请求，无效 Key 预期 401
        StreamingChatLanguageModel model = QwenStreamingChatModel.builder()
                .apiKey("sk-invalid-key-for-blog-verify-000000000000")
                .modelName("qwq-32b")
                .build();
        CountDownLatch latch = new CountDownLatch(1);
        model.chat("用一句话介绍你自己", new StreamingChatResponseHandler() {
            @Override public void onPartialResponse(String token) { System.out.println("PARTIAL: " + token); }
            @Override public void onCompleteResponse(ChatResponse response) {
                System.out.println("COMPLETE: " + response.aiMessage().text());
                latch.countDown();
            }
            @Override public void onError(Throwable error) {
                System.out.println("ERROR-CLASS: " + error.getClass().getName());
                String m = String.valueOf(error.getMessage());
                System.out.println("ERROR-MSG: " + m.substring(0, Math.min(m.length(), 300)));
                latch.countDown();
            }
        });
        latch.await();
        System.out.println("VERIFY-DONE");
    }
}
```

maven 容器（拉取真实 1.0.0-beta3 依赖）实测输出：

```text
RENDERED-USER-MESSAGE: 当前sessionId:111;当前用户消息:我捡到了一个黑色的钱包，里面有身份证
ERROR-CLASS: com.alibaba.dashscope.exception.ApiException
ERROR-MSG: {"statusCode":401,"message":"Invalid API-key provided.","code":"InvalidApiKey","isJson":true,"requestId":"540edea6-2c12-9975-8c44-7ffc5c19c39f"}
VERIFY-DONE
```

两个结论：模板渲染的结果与接口定义逐字一致，`sessionId` 与 `message` 两个 `@V` 变量按名填充；流式请求真实打到了 DashScope 服务端，无效 Key 返回 401 `InvalidApiKey`，错误经 `onError` 回调浮出。拾得登记助手在线上的对话表现依赖真实 Key，课程演示为准，未在本机验证。

## 小结

- 拾得登记从第一天就是独立 AiService：提示词隔离吸取 7-8 的教训，模型实例隔离用 EXPLICIT 装配点名 `streamingChatModel`，避免两个流式模型（qwen-max 与 qwq-32b）在自动装配里打架。
- `Flux<String>` 返回类型靠 `langchain4j-reactor` 模块的 `TokenStreamToFluxAdapter`（SPI：`TokenStreamAdapter`）桥接，pom 不引该模块此路不通，已用 javap 反编译 beta3 构件确认。
- 查询工具与 7-15 同构：`@Tool` + `@P` + 派生查询 `findAllByPhone`，实体列表连 `id` 一起交给模型，为「补充登记走更新」铺路。
- 表结构 MySQL 8.0 容器实测：`lost_property` 七列（三个基础列加四个业务列），同手机号两条记录、两个 id，与提示词「最多匹配一条并填充 id」的数据形态对齐。
- 流式通道没有结构化输出可用，JSON 纪律全部写进提示词：Schema 里 `required` 只圈 `output` 与 `completed`，每轮必有话可看，落库时机由 `completed` 决定。
- 模板渲染与 401 真实请求已实测；真实对话输出未在本机验证。
