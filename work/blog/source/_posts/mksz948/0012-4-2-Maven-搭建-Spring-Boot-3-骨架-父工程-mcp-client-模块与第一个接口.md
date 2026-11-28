---
disableNunjucks: true
title: "Maven 搭建 Spring Boot 3 骨架：父工程、mcp-client 模块与第一个接口"
date: 2026-11-23 09:22:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Maven 搭建 Spring Boot 3 骨架：父工程、mcp-client 模块与第一个接口

上一课用最小应用验证了 Spring Boot 3 能跑，这一课按课程项目的真实形态搭骨架：给父工程挂上 Spring Boot 的版本管理，创建第一个业务模块 mcp-client，补上第一批依赖，最后写启动类和第一个 HTTP 接口。读完这篇，你将理解 Maven 多模块工程里「父与子」的继承关系，并亲手让 `Hello 风间影月!` 出现在浏览器里，所有命令与输出均在容器中实测。

## 父工程挂上 Spring Boot：一个 parent 管所有版本

3-2 节留了个空壳父工程（packaging 为 pom），现在给它注入灵魂。到 Maven 中央仓库搜索 `spring-boot-starter-parent`，取最新 GA 版本 3.5.0，在父 pom 中以 `<parent>` 标签挂载：

```xml
<parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.0</version>
    <relativePath/>
</parent>
```

`<relativePath/>` 留空斜杠的含义是：不从本地文件系统的相对路径找这个父坐标，直接从仓库解析。这个标签默认指向上级目录的 `../pom.xml`，聚合工程里必须显式置空，否则构建时会跑去上级目录找父 pom 而报错。这一步的价值在于**继承**：spring-boot-starter-parent 内部管理着数百个坐标的版本号、默认插件配置和仓库地址，不可能也不需要一次性全拉下来，而是「用到什么继承什么」。这正是面向对象的设计思想在依赖管理上的投影：公共定义放父类，子类只声明差异。由此带来的直接好处是：子模块引 Spring Boot 系依赖时**完全不用写版本号**，父 POM 统一裁决。

## 创建 mcp-client 模块

在 IDEA 中选中项目根，右键 New → Module，创建名为 `mcp-client` 的模块，构建工具选 Maven、JDK 选 21。生成后它自带一个 pom，`packaging` 默认是 `jar`，这代表该模块可打包发布、可独立运行（Spring Boot 打出的就是一个可执行 jar 包；另一种是 war 包，交给外部 Tomcat 部署用，本项目用不到）。默认值可以显式写出来并加注释，便于团队新人理解。

## 第一批依赖：两个 starter 加三个工具库

模块 pom 的 `<dependencies>` 里写下当前阶段需要的坐标（来源：SpringAI-MCP-RAG-Dev/mcp-client/pom.xml，本课所含部分）：

```xml
<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-test</artifactId>
        <scope>test</scope>
    </dependency>
    <dependency>
        <groupId>org.projectlombok</groupId>
        <artifactId>lombok</artifactId>
        <optional>true</optional>
    </dependency>
    <dependency>
        <groupId>org.apache.commons</groupId>
        <artifactId>commons-lang3</artifactId>
        <version>3.17.0</version>
    </dependency>
    <dependency>
        <groupId>org.apache.groovy</groupId>
        <artifactId>groovy-json</artifactId>
        <version>4.0.27</version>
    </dependency>
    <dependency>
        <groupId>cn.hutool</groupId>
        <artifactId>hutool-all</artifactId>
        <version>5.8.30</version>
    </dependency>
</dependencies>
```

逐个说明：`starter-web` 是 Web 开发的全家桶（Spring MVC + 内嵌 Tomcat）；`starter-test` 提供测试能力，scope 为 test 表示只参与测试不进生产包；**Lombok** 通过注解自动生成 get/set、toString、构造器与日志声明，九成以上的 Java 项目都在用，`optional=true` 表示它只在编译期工作、不传递给依赖者；commons-lang3 与 groovy-json 是 Apache 系工具；**Hutool** 是国内流行的第三方工具集，字符串、日期、加解密等通用方法一应俱全，公司若不引这类工具库，这些轮子就得自己造。

starter 的机制值得单独看一眼：它本质是一个「依赖集合」，`spring-boot-starter-web` 自己的 pom 里声明了 spring-web、spring-webmvc、jackson、tomcat 等一串坐标，Maven 的传递依赖机制让「引一个 starter」等于「引一整套版本兼容的组件」。这就是为什么你只写了一行依赖，构建时却下载了几十个 jar——不是下载多了，而是 starter 替你做了版本兼容性把关。

一个实用提醒：跟着教程走到哪一步，就只加哪一步的依赖。一次性把仓库里见到的坐标全部复制进来，版本冲突的报错会让你寸步难行。另外注意 Spring Boot 系依赖没有版本号（继承自父 POM），而三个工具库必须写版本——它们不归 spring-boot-starter-parent 管。

## 启动类与第一个接口

删除脚手架默认的 main，在 `com.itzixi` 包下新建启动类（来源：mcp-client/src/main/java/com/itzixi/Application.java）：

```java
package com.itzixi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
```

`@SpringBootApplication` 是三个注解的合体：自动装配、组件扫描、启动配置——容器会扫描启动类所在包及其子包下的所有组件，这就是为什么业务代码都写在 `com.itzixi` 之下。再新建 `controller` 包与第一个控制器：

```java
package com.itzixi.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {

    @GetMapping("/world")
    public String hello() {
        return "Hello 风间影月!";
    }
}
```

`@RestController` 是 `@Controller` 与 `@ResponseBody` 的合体：类被容器扫描为 Web 控制器（俗称接口或 API 方法），方法返回值直接写进 HTTP 响应体。`@GetMapping("/world")` 声明该方法响应 GET 请求，等价于 `@RequestMapping(method = GET)`，GET 可以直接在浏览器里发起，最适合入门验证。

启动前的两个习惯值得养成：先在 Maven 面板执行一次 **install**（建议连 `clean` 一起，删掉 target 目录重新编译，可排除改了代码没生效的缓存问题），排除潜在编译问题；构建成功后再右键运行 Application。访问地址三选一：`http://localhost:8080/world`、`http://127.0.0.1:8080/world`（回环地址等价写法）、或本机内网 IP（局域网其他设备联调时用，见 3-7 的互通原则）。

## 实测：Hello 风间影月！

本机在 Docker 中按上述 pom 与两个类构建（maven:3.9 + JDK 21 容器执行 `mvn package`，构建成功），产出 `mcp-client-1.0-SNAPSHOT.jar` 并以 JDK 21 容器运行。启动日志关键两行与真实 HTTP 验证结果：

```text
o.s.b.w.embedded.tomcat.TomcatWebServer  : Tomcat started on port 8080 (http) with context path '/'
com.itzixi.Application                   : Started Application in 3.739 seconds (process running for 4.613)

GET /world -> 200 'Hello 风间影月!'   content-type: text/plain;charset=UTF-8
```

接口返回了课程课堂里那句 `Hello 风间影月!`，状态 200，编码为 UTF-8，中文正常回显没有乱码，这依赖 pom 里 `project.build.sourceEncoding=UTF-8` 的声明。看到这一句，说明父工程继承、模块依赖、启动类、控制器四件事全部正确装配，Spring Boot Web 骨架搭建完成。

## 小结

- 父工程挂 `spring-boot-starter-parent 3.5.0`，子模块继承版本管理；`relativePath` 留空表示从仓库解析父坐标。
- mcp-client 是 jar 模块：starter-web 提供骨架、starter-test 管测试，Lombok 与 commons-lang3/groovy-json/hutool 是第一批工具库，后三者需自写版本号。
- 启动类 `@SpringBootApplication` 决定了组件扫描的根包，业务代码必须建在它下方。
- 控制器 `@RestController` + `@GetMapping("/world")` 即第一个接口；GET 请求浏览器可直接访问，地址可用 localhost、127.0.0.1 或内网 IP。
- 实测全链路：构建成功 → 3.739 秒启动 → `GET /world` 返回 200 与中文问候，骨架搭建完成。
