---
disableNunjucks: true
title: "application.yml：把应用的行为写进配置"
date: 2026-11-23 09:24:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# application.yml：把应用的行为写进配置

骨架能跑通了，但用的全是默认值：8080 端口、默认应用名、默认日志级别。真实项目的开发与发布必须自定义这些行为，而 Spring Boot 给出的答案是一个约定文件：`src/main/resources/application.yml`。只要名字和位置符合约定，启动时自动加载，无需任何注册代码。这一课讲透 yml 的层级语法与三个最常用配置项，并给出实测数据：改端口后旧端口如何失效、日志级别 debug 与 info 的输出差距有多大。

## 为什么默认配置不够用

上一课的应用零配置就能启动，这是 Spring Boot「约定优于配置」的红利。但默认值只适合起步：端口撞了怎么办？微服务集群里怎么区分谁是谁？排障时想看 Spring 内部在干什么怎么办？这些问题的答案都指向同一个地方：配置文件。在 resources 目录下新建名为 `application.yml` 的文件即可，Spring Boot 启动时会自动把它加载进应用上下文，文件名必须一字不差。

## yml 语法：用缩进表达层级

同一个配置在传统 properties 文件里写作 `server.port=8080`，靠点号串联层级；在 yml 里则变成一棵树：

```yaml
server:
  port: 7070
```

规则有三条：**冒号加空格**分隔键与值；**缩进**表达父子层级，每层缩进两个空格（层次更深就四个、六个空格，以此类推）；**同层级的键必须左对齐**。`server.port` 就拆成了 `server` 一层、`port` 二层。缩进错误是 yml 最常见的翻车点，多一个空格、用 Tab 代替空格，配置项都可能读不出来。值本身也有几个坑：数字不要套引号（`port: "8080"` 会变成字符串）、布尔值只认 true/false（写成 off/on 不认）、冒号必须用英文半角，中文冒号会让整个文件解析失败。

两种格式 Spring Boot 都支持，`application.properties` 与 `application.yml` 甚至可以共存。选 yml 的理由是可读性：配置项一多（数据库连接、Redis、日志、第三方接口地址……），properties 的长点号串会排成一望无际的列表，而 yml 用缩进把「哪些配置属于哪个组件」直观地组织成树，改起来也不容易改错位置。另外 `application.yml` 与 `application.yaml` 两个文件名都能被识别，课程使用 yml 这个常见写法。

## 三个最常用的配置项

课程项目的 application.yml 从这三项起步（来源：课程课堂配置）：

```yaml
server:
  port: 7070

spring:
  application:
    name: spring-ai-mcp-client

logging:
  level:
    root: info
```

- **server.port**：服务监听端口。默认 8080，改成 7070 后重启生效，旧的 8080 将不再有服务监听。
- **spring.application.name**：应用名，微服务中标识「我是谁」。它不只是个注释，Spring Boot 会把它写进日志上下文，日志行里会出现应用名（下节实测可见）。
- **logging.level.root**：根日志级别，取值从低到高为 debug < info < warn < error。级别越低输出越多：debug 会打印 Spring 自动装配的全部过程，info 是日常开发与生产的合理默认。级别还能按包路径精细控制，root 保持 info、只给自己的业务包开 debug，既不漏关键信息也不被第三方日志淹没。

## 实测：端口切换与日志量对比

本机在容器中构建并运行课程同款应用（Application + `/hello/world` 接口，配置如上）。Phase A 用 `root: info` 启动，日志关键行：

```text
[spring-ai-mcp-client] [main] o.s.b.w.embedded.tomcat.TomcatWebServer : Tomcat started on port 7070 (http) with context path '/'
```

注意行首方括号里的 `spring-ai-mcp-client`——正是 `spring.application.name` 被日志系统自动采用的效果。随后验证两个端口的真实行为：

```text
GET http://127.0.0.1:7070/hello/world -> 200 'Hello 风间影月!'
GET http://127.0.0.1:8080/hello/world -> [WinError 10061] 由于目标计算机积极拒绝，无法连接。
```

7070 正常响应，8080 连接被拒绝，端口切换生效的直接证据。接着只把 `root: info` 改为 `root: debug` 重新构建启动，统计两轮启动日志行数：

```text
root=info  时启动日志行数：   22 行
root=debug 时启动日志行数： 1310 行
```

60 倍的差距。debug 级别下，每个 Bean 的创建、每条自动配置的判断都倾泻而出，排障时有用，日常是灾难，这也解释了为什么课程建议日常用 info。

## debug 日志里能看到什么

把级别调到 debug 的最大价值，是能看到 Spring Boot **条件装配**的现场：每个自动配置类都会报告「为什么装配/为什么跳过」。课程演示中出现过一条典型日志：`@ConditionalOnClass` 未找到 `reactor.core.publisher.Flux` 类导致某自动配置失败。这行日志的含义是：某个自动配置声明了「只有类路径上存在 Flux 类才生效」，而项目没引响应式依赖，于是它按设计自动跳过。看懂这种日志，你就理解了「自动配置」不是魔法，而是一连串 if 判断，这也是 debug 级别作为学习工具的意义。

最后回答一个实际问题：配置项怎么查？Spring Boot 的配置项数量以千计，没有人背得下来。官方参考文档附带一份完整的「Application Properties」清单，按 `server`、`spring`、`logging` 等前缀分类，用到哪个查哪个；IDEA 里编写 yml 时也会基于这份清单给出自动补全。记不住是常态，会查才是能力。

## 小结

- 配置文件靠约定加载：`resources/application.yml`，名字与位置不可变。
- yml 层级靠缩进（每层两空格）表达，冒号加空格分键值，同层必须对齐。
- 三个起步配置：`server.port` 改端口、`spring.application.name` 定身份（并自动进入日志）、`logging.level.root` 控制日志量。
- 实测数据：改 7070 后旧 8080 连接拒绝；日志行数 info 22 行、debug 1310 行，相差约 60 倍，日常用 info，深度排障才开 debug。
- debug 日志的价值在于暴露条件装配过程，`@ConditionalOnClass` 找不到类而跳过配置是它的典型输出。
