---
disableNunjucks: true
title: "Spring Boot 工程搭建：为接入 LangChain4j 打好地基"
date: 2026-11-24 09:20:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# Spring Boot 工程搭建：为接入 LangChain4j 打好地基

从这一篇起进入实操章节：LangChain4j 最终要整合进 Spring Boot 工程，所以第一步是把地基打好，一个能跑起来的 Spring Boot 应用。下面给出完整的版本选型、`pom.xml` 依赖清单、启动类与配置文件，并且**不是纸面演示**：我会用 Docker 里的 Maven 容器把这套工程真实构建、启动，验证 Knife4j 接口文档页面正常工作。

## 版本选型：一次定好，后面不折腾

动手前先锁版本，这是整套课程工程的基线：

- **JDK 17**：LangChain4j 与 Spring Boot 3.x 的共同硬性要求（`maven.compiler.source/target=17`）；
- **Spring Boot 3.2.6**：Web 应用核心框架版本；
- **Knife4j 4.3.0**：前后端分离的后端接口测试与文档工具（基于 springdoc/OpenAPI 3），这一课用来验证应用是否活着；
- **MyBatis-Plus 3.5.11**：后续做数据持久化时再引入；
- **LangChain4j 1.0.0-beta4**：写进版本清单备用，但**本课不引它的依赖**：本课只搭 Spring Boot 基础环境，模型整合从下一课开始。

版本统一写在 `<properties>` 里，配合 `<dependencyManagement>` 引入 Spring Boot 的依赖管理清单（BOM），后续所有 Spring Boot 相关依赖都不用再写版本号，从源头避免依赖冲突。

这些版本不是随手选的，背后有因果链：Spring Boot 从 3.x 起完成了从 `javax.*` 到 `jakarta.*` 的命名空间迁移，因此要求 JDK 17 起步，这也解释了上篇对比里「Spring AI 硬性要求 Spring Boot 3.x」为什么连带绑定了 JDK 17+；Knife4j 在这套工程里的角色是接口文档与调试入口，前后端分离开发时后端可以先于前端用文档页自测；MyBatis-Plus 与 LangChain4j 虽然进了版本清单，但按「用到才引入」的纪律，本课的依赖区里暂时不出现它们的坐标，依赖清单里的每一行都应该有存在理由，这是搭地基时最容易忽视的洁癖。

顺带说明版本管理的两种主流写法。第一种是本工程采用的 **BOM 导入**：不继承 Spring Boot 的 parent，而是在 `dependencyManagement` 里 `import` `spring-boot-dependencies` 清单，好处是 `project` 节点还留给自己用（比如以后要再 import LangChain4j 的 BOM，一处工程可以同时管理多套清单）。第二种是常见的 **parent 继承**：`<parent>` 指向 `spring-boot-starter-parent`，写法更短，但 Java 项目只能有一个 parent，多套清单就难以共存。企业工程里如果预见到要同时管理 Spring Boot 与 LangChain4j（或其他框架）的版本，BOM 导入是更灵活的选择，本课程工程正是这样做的，下一篇就能看到 `langchain4j-bom` 并排 import 的样子。

## 工程结构一览

整个工程的文件结构非常克制，一目了然：

```mermaid
graph TD
    ROOT["langchain4j 工程"] --> POM["pom.xml<br/>版本与依赖管理"]
    ROOT --> SRC["src/main"]
    SRC --> JAVA["java/org/example<br/>Application.java 启动类"]
    SRC --> RES["resources<br/>application.properties 配置"]
```

后续课程所有代码都会长在这副骨架上：`org.example` 包下逐步长出配置类、AiService 接口、工具类；`application.properties` 逐步加入模型接入配置。现在这个「空壳」阶段，恰恰是检查地基是否牢固的最佳时机。

## 在 IDEA 里复现

课程在 IntelliJ IDEA 中演示的路径是：新建 Maven 工程 → 把上面的 Maven 坐标与依赖拷进 `pom.xml` → 在 `resources` 下新建 `application.properties` → 在 `org.example` 包下创建启动类 → Maven 构建。命令行党则用两条命令等价完成：`mvn package` 打包、`java -jar` 启动。两种方式产物一致，选择顺手的即可。

## pom.xml：依赖清单与版本管理

本课需要的依赖只有三个：Web 核心、测试、Knife4j。完整 `pom.xml` 如下（与课程工程同构，坐标 `org.example:langchain4j`）：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>
    <groupId>org.example</groupId>
    <artifactId>langchain4j</artifactId>
    <version>1.0-SNAPSHOT</version>

    <properties>
        <maven.compiler.source>17</maven.compiler.source>
        <maven.compiler.target>17</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
        <spring-boot.version>3.2.6</spring-boot.version>
        <knife4j.version>4.3.0</knife4j.version>
    </properties>

    <dependencies>
        <!-- web应用程序核心依赖 -->
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>
        <!-- 编写和运行测试用例 -->
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-test</artifactId>
            <scope>test</scope>
        </dependency>
        <!-- 前后端分离中的后端接口测试工具 -->
        <dependency>
            <groupId>com.github.xiaoymin</groupId>
            <artifactId>knife4j-openapi3-jakarta-spring-boot-starter</artifactId>
            <version>${knife4j.version}</version>
        </dependency>
    </dependencies>

    <dependencyManagement>
        <dependencies>
            <!--引入SpringBoot依赖管理清单-->
            <dependency>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-dependencies</artifactId>
                <version>${spring-boot.version}</version>
                <type>pom</type>
                <scope>import</scope>
            </dependency>
        </dependencies>
    </dependencyManagement>

    <!-- 可执行 jar 打包插件：repackage 后才能 java -jar 直接启动 -->
    <build>
        <plugins>
            <plugin>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-maven-plugin</artifactId>
                <version>${spring-boot.version}</version>
                <executions>
                    <execution>
                        <goals>
                            <goal>repackage</goal>
                        </goals>
                    </execution>
                </executions>
            </plugin>
        </plugins>
    </build>
</project>
```

要点：`spring-boot-starter-web` 内嵌 Tomcat，是应用能对外提供服务的基础；`spring-boot-starter-test` 供编写运行测试用例；Knife4j starter 引入后自动生成 OpenAPI 文档页面。`spring-boot-maven-plugin` 的 `repackage` 目标负责打出可执行 jar，课程原文没有展开这一段，但不加它 `java -jar` 会报「没有主清单属性」，这是新手最容易踩的坑，这里补齐。

## 启动类与配置文件

两件套，总共不到十行。启动类（`src/main/java/org/example/Application.java`）：

```java
package org.example;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
```

`@SpringBootApplication` 是 Spring Boot 启动类的标志注解，值得拆开看它的三重身份：`@SpringBootConfiguration`（声明这是配置类）、`@EnableAutoConfiguration`（开启自动装配，根据 classpath 里的依赖自动配置 Bean，引入 starter-web 就自动配好内嵌 Tomcat 与 SpringMVC）、`@ComponentScan`（扫描启动类所在包及其子包下的组件）。所以启动类必须放在根包 `org.example` 下，后续所有 Bean 都要落在它的扫描范围内。`main` 方法调用 `SpringApplication.run` 把当前类传入启动容器。配置文件（`src/main/resources/application.properties`）本课只需要端口号：

```properties
server.port=8080
```

## 三个值得理解的概念：starter、自动装配、可执行 jar

这三个词在依赖清单里反复出现，值得一次说透。**starter（启动器）**是一组依赖的聚合包：`spring-boot-starter-web` 不只是「一个 jar」，它把 Spring MVC、Jackson、内嵌 Tomcat 等一整套 Web 开发所需的依赖按兼容版本聚合好，你引一个坐标，等价于手工引入十几个坐标且不会打架，下一课的 `langchain4j-open-ai-spring-boot-starter` 同理，一个坐标把模型接入所需的全部依赖带进来。**自动装配**是 starter 生效的机制：每个 starter 带着条件化配置类，classpath 里出现对应依赖就自动注册相应 Bean，所以整个工程没有一个 XML、一行 MVC 配置，Web 服务却开箱即用。**可执行 jar** 则是 `repackage` 的产物：普通 `mvn package` 打出的 jar 只有你的代码，`repackage` 会重新打包成「fat jar」，把所有依赖与内嵌 Tomcat 塞进同一个文件，并写好启动清单，这就是为什么 `java -jar` 一条命令就能起服务，也是容器化部署最友好的形态。顺带一提，repackage 后 `target` 下会有两个 jar：带依赖的可执行包占用原名，原始包加 `.jar.original` 后缀，部署时用前者。

## 构建与启动验证（本机实测）

以上工程我已在本机完整验证：构建环境使用 Docker 镜像 `maven:3.9-eclipse-temurin-21`（Maven + JDK 21，兼容编译目标 17），依赖经阿里云镜像仓库解析。执行 `mvn package` 后产物为：

```text
target/langchain4j-1.0-SNAPSHOT.jar
```

`java -jar` 启动该 jar，然后验证课程指定的检查点：浏览器访问 `http://localhost:8080/doc.html`（Knife4j 文档页）。实测结果：HTTP 状态 `200`，页面正常渲染；接口描述端点 `/v3/api-docs` 返回标准 OpenAPI JSON：

```json
{"openapi":"3.0.1","info":{"title":"OpenAPI definition","version":"v0"},"servers":[{"url":"http://localhost:8080","description":"Generated server url"}],"paths":{},"components":{}}
```

启动日志的关键两行：

```text
o.s.b.w.embedded.tomcat.TomcatWebServer  : Tomcat started on port 8080 (http) with context path ''
org.example.Application                  : Started Application in 4.4 seconds (process running for 5.212)
```

到这里，Spring Boot 基础环境搭建完成：应用能启动、端口能访问、接口文档工具就位。与课程演示的差异只有环境本身，课程在 IDEA 里点按钮运行，我在容器里用命令行构建运行，工程内容完全一致。

如果搭建过程不顺利，按三类问题排查：**构建失败**：多为依赖解析失败，检查镜像源与网络，必要时用 `mvn dependency:tree` 看依赖冲突；**启动失败**：看日志最底部的异常栈，80% 是端口被占用（改 `server.port` 或释放端口）或配置文件位置不对（必须在 `src/main/resources` 下）；**页面 404**：确认访问路径是 `/doc.html` 而不是 `/swagger-ui.html`，Knife4j 4.x 的入口是前者。还有一类问题出在运行期：BOM 版本与 starter 子模块版本不一致会报 `NoSuchMethodError` / `ClassNotFoundException`，这也是要用 BOM 统一管版本的原因。

## 小结

- 版本基线：JDK 17 + Spring Boot 3.2.6 + Knife4j 4.3.0（MyBatis-Plus 3.5.11、LangChain4j 1.0.0-beta4 预留到后续课程）；
- 依赖通过 `<properties>` + `dependencyManagement`（Spring Boot BOM）统一管理，本课只引入 web、test、knife4j 三个依赖，暂不引入 LangChain4j；
- 启动类是 `@SpringBootApplication` + `SpringApplication.run` 的固定写法，配置文件先只定 `server.port=8080`；
- 打可执行 jar 别忘了 `spring-boot-maven-plugin` 的 repackage；验证点是 `localhost:8080/doc.html` 返回文档页；
- 下一课把 LangChain4j 接进来，发出第一条「HelloWorld」对话。
