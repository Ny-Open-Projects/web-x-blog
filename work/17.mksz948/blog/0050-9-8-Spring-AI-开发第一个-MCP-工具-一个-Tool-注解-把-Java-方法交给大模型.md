---
disableNunjucks: true
title: "Spring AI 开发第一个 MCP 工具：一个 @Tool 注解，把 Java 方法交给大模型"
date: 2026-11-23 10:38:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring AI 开发第一个 MCP 工具：一个 @Tool 注解，把 Java 方法交给大模型

上一节我们的 Java 应用还是「工具的消费者」，接入的都是别人发布好的 MCP 服务。这一节角色反转：自己动手写一个 MCP 服务器，把普通的 Java 方法发布成大模型可以调用的工具。选的工具也很自然：问大模型「现在几点了」，它永远答不上来，因为模型的 knowledge 来自训练时的数据快照，训练完成那一刻之后的「现在」它一无所知。补上这块短板最直接的办法，就是写一个返回当前时间的工具方法挂给模型。下面走完建模块、写工具、注册、验收、接回客户端五个步骤，所有协议报文均为真实环境实测输出。

## 一、新建 mcp-server 模块：依赖只选对的不选多的

在父工程 `SpringAI-MCP-RAG-Dev` 下新建一个名为 `mcp-server` 的模块，与 `mcp-client` 并列。它的 pom 只需要四样东西：Spring AI 的 BOM、MCP 服务器 starter、Lombok 和 test。核心坐标是这一个：

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-bom</artifactId>
            <version>1.0.0</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- MCP 服务器：SSE 传输（基于 WebFlux/Netty） -->
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-mcp-server-webflux</artifactId>
    </dependency>
</dependencies>
```

注意坐标里的 `webflux` 后缀：这个 starter 走的是 SSE 传输，底层是 WebFlux + Netty。如果要开发 stdio 类型的服务器（随宿主进程标准输入输出拉起），坐标不是它，要换 MCP server 的 stdio 专用 starter——两种线缆从依赖这一层就分开了。课程统一选 SSE 版，看中的正是它适合多客户端并发与后续生产部署。

## 二、服务端配置：给服务定一张「名片」

客户端配置关心「连谁」，服务器配置则是给自己定一张名片：叫什么、什么版本、走什么类型、事件流挂在哪个路径。`application.yml`（dev 环境，端口 9060）：

```yaml
server:
  port: 9060

spring:
  application:
    name: spring-ai-mcp-server
  ai:
    mcp:
      server:
        name: spring-ai-mcp-server-sse   # 服务名，握手时上报给客户端
        version: 1.0.0                   # 版本号
        sse-endpoint: /sse               # SSE 事件流路径，默认 /sse
        type: async                      # 同步 SYNC / 异步 ASYNC 二选一
```

与 client 侧最大的区别是：服务器不需要 connections 列表，也不需要 servers-configuration，它只管把自己「advertise」出去。`type: async` 对应异步服务类型，和上一节客户端的 `ASYNC` 是一对孪生配置。

## 三、写工具类：@Tool 注解 + 会说话的 description

新建包 `com.itzixi.mcp.tool`，工具类就是一个普通的 Spring 组件。课程工程 `DateTool` 的完整源码如下：

```java
// 来源：课程工程 mcp-server/src/main/java/com/itzixi/mcp/tool/DateTool.java
package com.itzixi.mcp.tool;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

@Component
@Slf4j
public class DateTool {

    @Tool(description = "根据城市所在的时区id来获得当前的时间")
    public String getCurrentTimeByZoneId(String cityName, String zoneId) {

        log.info("========== 调用MCP工具：getCurrentTimeByZoneId() ==========");
        log.info(String.format("========== 参数 cityName：%s ==========", cityName));
        log.info(String.format("========== 参数 zoneId：%s ==========", zoneId));

        ZoneId zone = ZoneId.of(zoneId);

        // 获取该时区对应的当前时间
        ZonedDateTime zonedDateTime = ZonedDateTime.now(zone);
        String currentTime = String.format("当前的时间是 %s",
                zonedDateTime.format(
                        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        return currentTime;
    }

    @Tool(description = "获得当前时间")
    public String getCurrentTime() {

        log.info("========== 调用MCP工具：getCurrentTime() ==========");

        String currentTime = String.format("当前的时间是 %s",
                LocalDateTime.now().format(
                        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        return currentTime;
    }

}
```

三个要点。第一，`@Tool` 注解来自 `org.springframework.ai.tool.annotation`，它的 `description` 不是注释，而是「给大模型看的说明书」：用户输入「现在几点了」，模型并不是在做关键词匹配，而是根据这段描述理解「几点」意味着「当前时间」，从而选中这个工具。描述写得好坏直接决定工具会不会被选中。第二，方法入参会在协议层自动生成 JSON Schema；需要给参数补充更精细的说明时，还可以在入参上加 `@ToolParam(description)`，模型填参的准确度会更高。实测中 `getCurrentTimeByZoneId` 的入参被标记为 `required: ["cityName", "zoneId"]`。第三，工具方法里打日志是好习惯：模型调用是「黑盒里的魔法」，日志是唯一能让你亲眼看到「模型真的来调用了」的证据。

## 四、注册：把工具 Bean 收编进 ToolCallbackProvider

工具类加了 `@Component` 只说明它能被 Spring 容器扫描到，MCP 服务器还不知道它的存在，需要像注册拦截器那样显式收集一次。在启动类里注册一个 `ToolCallbackProvider` Bean：

```java
// 来源：课程工程 mcp-server/src/main/java/com/itzixi/Application.java
package com.itzixi;

import com.itzixi.mcp.tool.DateTool;
import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.ai.tool.method.MethodToolCallbackProvider;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

// http://localhost:9060/sse
@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    /**
     * 注册MCP工具
     */
    @Bean
    public ToolCallbackProvider registMCPTools(DateTool dateTool) {
        return MethodToolCallbackProvider.builder()
                .toolObjects(dateTool)
                .build();
    }
}
```

`MethodToolCallbackProvider` 扫描传入的工具对象里所有 `@Tool` 方法，逐个转成工具回调。`toolObjects` 接收可变参数，今后新增 `EmailTool`、`ProductTool`，往这里追加一个参数就完成注册。这一步与上一节的 `defaultToolCallbacks` 呼应成对：服务端用 `MethodToolCallbackProvider` 把方法「发布」出去，客户端用 `ToolCallbackProvider` 把工具「接收」下来。

## 五、启动验收：浏览器一行、协议层一轮

应用启动后，控制台先给出注册结果（实测日志）：

```text
INFO  o.s.a.m.s.a.McpServerAutoConfiguration : Enable tools capabilities, notification: true
INFO  o.s.a.m.s.a.McpServerAutoConfiguration : Registered tools: 2
INFO  o.s.b.web.embedded.netty.NettyWebServer  : Netty started on port 9060 (http)
```

`Registered tools: 2` 说明两个 @Tool 方法都被收编。最快的冒烟测试是浏览器直接访问 `http://localhost:9060/sse`：只要能看到一条事件流（`event:endpoint` + 一条 data 数据），SSE 服务器就算活着。

真实协议报文（Python 手写 SSE 客户端实测）。连接 `/sse` 后服务器立刻推送：

```text
event:endpoint
data:/mcp/message?sessionId=3b35196a-d2fb-45e0-bff6-1effa690e06e
```

注意两点：endpoint 事件给的是**相对路径**（客户端要自己拼上 host），且消息端点是 `/mcp/message`，并非 `/messages`，不同实现之间细节有差异，客户端都按这里返回的地址走。随后 `tools/list` 返回：

```json
- name=getCurrentTimeByZoneId | description=根据城市所在的时区id来获得当前的时间 | required=["cityName","zoneId"]
- name=getCurrentTime       | description=获得当前时间 | required=[]
```

工具名就是方法名原样的驼峰（`getCurrentTime`），description 原文透传。最后 `tools/call` 实测两个方法，同一时刻调用，结果互为印证：

```json
{"id":3,"result":{"content":[{"type":"text","text":"\"当前的时间是 2026-11-21 04:08:10\""}],"isError":false}}
{"id":4,"result":{"content":[{"type":"text","text":"\"当前的时间是 2026-11-21 13:08:10\""}],"isError":false}}
```

第一条是无参的 `getCurrentTime`（容器默认 UTC），第二条指定东京时区（Asia/Tokyo），两者相差恰好 9 小时，时区换算逻辑真实执行了。服务器日志同一秒打印出两行 `调用MCP工具：getCurrentTime()` 与 `getCurrentTimeByZoneId()`，与工具调用一一对应。

```mermaid
sequenceDiagram
    participant B as 浏览器/用户
    participant CL as mcp-client
    participant LLM as 大模型
    participant SR as mcp-server 9060
    participant DT as DateTool
    B->>CL: 现在几点了？
    CL->>LLM: 提问 + 工具清单
    LLM-->>CL: 匹配 description 选中 getCurrentTime
    CL->>SR: SSE 通道 tools/call
    SR->>DT: 执行 @Tool 方法
    DT-->>SR: 当前的时间是 yyyy-MM-dd HH:mm:ss
    SR-->>CL: 工具结果
    CL->>LLM: 结果回传
    LLM-->>B: 组织语言回答
```

## 六、接回 mcp-client：先起 server，再起 client

最后把自研服务挂进客户端配置。在 `mcp-client` 的 `application.yml` 的 `sse.connections` 下追加 `server2`：

```yaml
spring:
  ai:
    mcp:
      client:
        sse:
          connections:
            server1:                      # 高德地图等第三方
              url: https://mcp.amap.com
              sse-endpoint: /sse?key=你的key
            server2:                      # 自己开发的 MCP 服务器
              url: http://localhost:9060
              sse-endpoint: /sse
```

client 启动日志里会出现第三个握手条目：`Implementation[name=spring-ai-mcp-server-sse, version=1.0.0]`，正是我们名片里写的名字。前端再问「现在几点了」，模型这次真的答对了，后台同步打出 `调用MCP工具` 的日志。

两个运维细节。其一，启动顺序必须是 **server 先、client 后**：client 在启动阶段就会去握手并拉取工具清单，server 未就绪时 client 会直接报错，等 server 启动完成再重启 client 即可。其二，两个服务的默认进程名都叫 `Application`，IDEA 的 Services 面板（Windows 快捷键 Ctrl+8，Mac 为 Command+8）里把它们分别重命名为 `sse-client`、`sse-server`，服务一多才不会认错人。

## 小结

- 开发 MCP 服务器只需一个 starter：SSE 型用 `spring-ai-starter-mcp-server-webflux`，stdio 型要换专用坐标，从依赖层就分流。
- 服务端配置是「名片」：name / version / type / sse-endpoint，握手时原样上报；实测消息端点为 `/mcp/message`，endpoint 事件返回相对路径。
- 一个 Java 方法变成 MCP 工具只要两步：方法上加 `@Tool(description)`，启动类里用 `MethodToolCallbackProvider.builder().toolObjects(...).build()` 注册成 `ToolCallbackProvider` Bean；description 是模型选工具的唯一依据，入参自动生成 JSON Schema 并推导 required。
- 实测闭环：`Registered tools: 2` → tools/list 返回驼峰方法名与描述 → tools/call 同一时刻返回 UTC 04:08:10 与东京 13:08:10，9 小时时差证明工具逻辑真实执行。
- 客户端接入只需在 `sse.connections` 追加一个连接；启动顺序上 server 必须先于 client。
