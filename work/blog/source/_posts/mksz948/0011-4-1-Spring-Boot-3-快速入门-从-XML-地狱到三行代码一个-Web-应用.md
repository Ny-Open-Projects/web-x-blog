---
disableNunjucks: true
title: "Spring Boot 3 快速入门：从 XML 地狱到三行代码一个 Web 应用"
date: 2026-11-23 09:20:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring Boot 3 快速入门：从 XML 地狱到三行代码一个 Web 应用

从这一章开始正式写代码，而项目的核心框架就是 Spring Boot。这一课先建立认知：Spring 生态里 Spring Boot 站在什么位置、它解决了老框架的什么痛点、版本号里的 GA 与 SNAPSHOT 各代表什么、你的环境需要满足什么条件。最后用一个真实的 Spring Boot 3.5.0 最小应用做演示，从构建、启动到 HTTP 请求的完整过程全部在容器中实测跑通。

## Spring 生态：Spring Boot 身处何地

打开 Spring 官网的「What Spring can do」页面，你会看到这个家族的能力版图远不止 Web 开发：

```mermaid
flowchart TB
    Spring["Spring 生态"]
    Spring --> AI["生成式 AI<br/>Spring AI"]
    Spring --> MS["微服务<br/>服务治理"]
    Spring --> RE["响应式编程<br/>Reactive"]
    Spring --> CL["云端集成<br/>AWS / 阿里云等"]
    Spring --> WEB["Web 应用"]
    Spring --> EV["事件驱动 / 批处理 / Serverless"]
```

本课程的主战场是其中两块：Web 能力用 Spring Boot 承载，AI 能力用 Spring AI 承载。云端集成值得一提——Spring 对 AWS 等国外云与阿里等国内云都提供了对应的集成 API，做云原生项目时会体会到它的灵活。

## Spring Boot 解决了什么痛

Spring Boot 之前，Java Web 开发的标配是 Struts、Spring MVC 这类老框架，它们有一个共同的名场面：**大量 XML 配置**。写一个接口要配映射、配视图解析、配数据源，XML 动辄几百行，改个配置还得重启排查。Spring Boot 的官方特性列表正是逐条针对这些痛点：

- **创建独立的 Spring 应用**：一个 jar 包直接 `java -jar` 启动，不再依赖外部容器部署 war 包；
- **内嵌 Web 服务器**：Tomcat 直接打进应用里，启动即服务；
- **提供 starter 启动器依赖**：想用 Web 就引一个 `spring-boot-starter-web`，相关依赖自动配齐；
- **自动配置**：按 classpath 里有什么自动装配对应组件；
- **生产就绪功能**：健康检查、指标监控开箱即用；
- **绝对无需代码生成，也不需要 XML 配置**。

一句话总结：Spring Boot 把「写 XML」的时间还给了「写业务」。本课程项目的父工程继承 `spring-boot-starter-parent 3.5.0`，正是这套体系的最新 GA 版本。版本不是随手挑的：Spring AI 1.0.0 官方要求 Spring Boot 3.4 及以上，3.5.0 既满足要求，后续集成 AI 能力也不会撞版本墙。

## 版本怎么选：GA、SNAPSHOT 与预览版

Spring Boot 的版本发布页面有三种后缀，含义完全不同：

| 后缀 | 含义 | 能否用于生产 |
|---|---|---|
| GA（如 3.5.0） | 正式发布、稳定版 | 推荐，唯一建议上生产的类型 |
| 老的 GA（如 3.4.6、3.2.1） | 仍在维护的旧正式版 | 可以，存量项目常见 |
| SNAPSHOT | 快照版，开发中的滚动版本 | 不用 |
| 预览版（pre） | 抢先体验，比当前版本号更高 | 不用，大概率有 bug |

原则一句话：**生产认准 GA**。想尝鲜可以去跑预览版，但 bug 概率高；SNAPSHOT 是开发者的中间产物，不承诺任何稳定性。

## 系统要求：你的环境达标了吗

Spring Boot 3.5.0 的官方系统要求逐条对照：

- **Java**：至少 JDK 17；JDK 21 是当下最稳的 LTS 选择（本课程从 3-1 起就锁定了它），更新的 JDK 24 虽已发布，企业主力仍是 21；
- **构建工具**：Maven 3.6.3 以上（本机 3.9.x 完全够用），或 Gradle 7.x（7.6.4+）/ 8.x（8.4+）；
- **Servlet 容器**：内置的 Tomcat 是 10.1+（对应 Servlet 6.0），Jetty 12.0+ 也可选。

注意 Tomcat 10.1 这一档：Spring Boot 3 系跑在 jakarta 命名空间上，和 2.x 时代的 javax 完全不同，这也是为什么网上的老教程代码直接搬过来会编译不过，版本对齐是第一课。顺带一提，如果环境还停留在 JDK 8 或 11，引入 3.5.0 父工程后会直接报 Unsupported class file major version，这是 Boot 3 用户最常撞上的第一道坎。

## 实测：跑一个最小的 Spring Boot 应用

理论说完，直接跑一个官方风格的最小应用：一个 pom、一个 Java 文件，共两个文件。pom 继承 3.5.0 父工程，只引一个 web starter：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.5.0</version>
        <relativePath/>
    </parent>

    <groupId>com.itzixi</groupId>
    <artifactId>springboot3-quickstart</artifactId>
    <version>1.0-SNAPSHOT</version>

    <properties>
        <java.version>21</java.version>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>

    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>
    </dependencies>

    <build>
        <plugins>
            <plugin>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-maven-plugin</artifactId>
            </plugin>
        </plugins>
    </build>
</project>
```

整个应用只有一个类：`@SpringBootApplication` 标记启动入口，`@RestController` + `@GetMapping` 声明一个接口——这就是官网首页那个「几行代码一个服务」的示例：

```java
package com.itzixi.demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    @GetMapping("/helloworld")
    public String hello() {
        return "Hello";
    }
}
```

本机在 Docker 的 maven:3.9 + JDK 21 镜像中执行 `mvn package` 构建成功，产物 `springboot3-quickstart-1.0-SNAPSHOT.jar`；再用 JDK 21 容器 `java -jar` 启动，启动日志的关键两行：

```text
o.s.b.w.embedded.tomcat.TomcatWebServer  : Tomcat started on port 8080 (http) with context path '/'
com.itzixi.demo.Application              : Started Application in 3.156 seconds (process running for 3.977)
```

内嵌 Tomcat 起在 8080，整个应用 3.156 秒启动完成，没有任何外部容器、没有任何 XML。日志里有两个时间值得区分：括号中的 3.977 秒是 JVM 进程从拉起到执行 main 的耗时，而 3.156 秒专指 Spring 上下文装配完成的耗时——后者才是衡量应用启动性能的口径。随后对服务发起真实 HTTP 请求：

```text
GET /helloworld     -> 200 'Hello'
GET /no-such-path   -> 404 Not Found
```

定义的接口返回了 `Hello`，未定义的路径被正确地 404。请注意这个结果的可信度：它不是「理论上能跑」，而是从 Maven 构建到 jar 启动到 HTTP 响应全链路实测的输出。构建时 Maven 从中央仓库拉取了上百个依赖 jar，全部版本由 3.5.0 父 POM 统一裁决，这就是 starter + 继承机制的日常形态。你现在看到的每一行，都是 Spring Boot「独立应用 + 内嵌服务器 + starter + 自动配置」四个特性的直接产物。

## 小结

- Spring 生态覆盖生成式 AI、微服务、响应式、云端集成等版图；课程用 Spring Boot 承载 Web、用 Spring AI 承载 AI。
- Spring Boot 的核心价值：独立应用、内嵌 Tomcat、starter 依赖、自动配置、彻底告别 XML。
- 版本规则：生产只用 GA（课程用 3.5.0），SNAPSHOT 与预览版不上生产。
- 环境要求：JDK 17+（推荐 21 LTS）、Maven 3.6.3+ 或 Gradle 7.x/8.x；Boot 3 系基于 jakarta 命名空间，老教程代码需注意兼容。
- 最小应用两个文件即可运行，构建、启动、HTTP 验证全链路已实测：`GET /helloworld -> 200 'Hello'`。
