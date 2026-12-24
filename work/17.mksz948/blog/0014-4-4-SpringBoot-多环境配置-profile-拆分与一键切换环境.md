---
disableNunjucks: true
title: "SpringBoot 多环境配置：profile 拆分与一键切换环境"
date: 2026-11-23 09:26:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# SpringBoot 多环境配置：profile 拆分与一键切换环境

上一节我们让 `application.yml` 接管了应用的端口、应用名和日志级别。但真实项目里，一个配置文件很快就会变得臃肿：开发时连本地数据库、测试时连测试库、上线后连生产库，端口、IP、密钥全不一样。如果每次切换环境都手工改同一个文件，改漏一处就是一次线上事故。这节课要解决的问题很简单也很关键：**把不同环境的配置拆到不同文件里，用一行 `spring.profiles.active` 决定加载谁**，让配置在环境之间「解耦」。照着做一遍，就能给一个 Spring Boot 3 项目搭好 dev/test/prod 三套配置，并且用实测验证切换确实生效。

## 为什么必须拆配置文件

想象一下典型的一周：周一到周五你在本地开发（连 `localhost` 的 MySQL，端口随便开），周五把代码提测（连测试服务器），下个迭代上线（连生产库）。三个环境的差异通常包括：

- 服务端口不同（本地 9090，生产可能是 80 或 443）
- 数据库、Redis、大模型的地址和密钥完全不同
- 日志级别不同：本地开 `debug` 方便排查，生产只留 `info`/`warn` 避免日志爆炸

如果这些都写在同一个 `application.yml` 里，每次发布前都要手工改一遍再改回来。改配置是最容易被忽视的操作：它不经过编译、不经过测试，改错了直接上线。Spring Boot 给出的方案叫 **Profile（配置档案）**：主配置文件只放「所有环境共用的东西」，环境差异拆到 `application-{环境名}.yml` 里，激活哪个环境由一行配置决定。

拆分前后的结构对比，用一张图看清：

```mermaid
graph LR
    subgraph 拆分前_单文件
        A1[application.yml<br>端口+应用名+日志+DB地址+密钥<br>每次换环境手工改]
    end
    subgraph 拆分后_多文件
        B1[application.yml<br>共用配置 + active: dev]
        B2[application-dev.yml<br>port: 9090]
        B3[application-prod.yml<br>port: 9999]
        B1 -->|active=dev| B2
        B1 -->|active=prod| B3
    end
    A1 -->|解耦| B1
```

拆分后的关键点：**切换环境只需要改一个词**，其余配置完全不动，也不存在「改回来忘了」的问题。

## 动手搭三套环境配置

### 第一步：拆出环境专属文件

在 `src/main/resources` 下创建带后缀的配置文件，命名规则固定为 `application-{profile}.yml`，后缀名就是 profile 的名字（必须全小写、与激活值完全一致）。本项目的共用配置和环境差异配置如下：

**application.yml**（主文件，只留共用配置 + 激活开关）

```yaml
spring:
  application:
    name: spring-ai-mcp-client
  profiles:
    active: dev

logging:
  level:
    root: info
```

**application-dev.yml**（开发环境）

```yaml
server:
  port: 9090
```

**application-prod.yml**（生产环境）

```yaml
server:
  port: 9999
```

文件拆分时有个容易犯的错：像 `spring.application.name` 这种**所有环境都一样的配置，只写一份在主文件里**。如果把它复制到每个 profile 文件里，将来改应用名就要改 N 处，解耦就失去意义了。主文件放「共性」，profile 文件只放「差异」，这是多环境配置的核心纪律。

### 第二步：用 spring.profiles.active 点火

`spring.profiles.active` 是整个机制的开关。它写在主文件的 `spring:` 节点下，值就是 profile 名，且必须与文件名后缀一字不差。上面配置里写的是 `dev`，应用启动时就会加载 `application-dev.yml`。这里有个安静的坑：值写错、或者只写了开关没建对应文件，Spring 都不会报错，而是直接只用主文件。切了 active 端口却没变时，先核对这里。

它还有一个更实用的用法：**不改文件、用启动参数覆盖**。比如生产部署时：

```bash
java -jar mcp-client-1.0-SNAPSHOT.jar --spring.profiles.active=prod
```

命令行参数的优先级高于 yml 文件，所以同一个 jar 包不用重新打包，在不同机器上用参数决定跑哪个环境，这是真实部署中最常见的姿势。容器化部署还有一招等价操作：设环境变量 `SPRING_PROFILES_ACTIVE=prod`，命名规则是点号转下划线、全大写，Spring 会自动映射，优先级同样高于文件。

## 验证：切换 profile，端口真的变了吗

流程本身不复杂，但「配置生效」必须眼见为实。下面这张图是完整的验证链路：

```mermaid
sequenceDiagram
    participant Y as application.yml
    participant S as Spring容器启动
    participant T as 内嵌Tomcat
    participant C as HTTP客户端
    Y->>S: 读取 profiles.active=dev
    S->>S: 叠加加载 application-dev.yml<br/>(dev 配置覆盖主文件同名项)
    S->>T: 用合并后的配置启动
    T-->>C: 监听 9090
    C->>T: GET /hello/world
    T-->>C: 200 Hello
```

注意第二行的「叠加加载」：主文件和 profile 文件**不是二选一，而是合并**。两边的配置会合并成一份生效配置，当同一个键（比如 `server.port`）在两边都出现时，**profile 文件的值覆盖主文件**。所以主文件里可以不放端口（或放一个兜底值），dev 文件写了 9090 就用 9090。

配置合并的优先级关系：

```mermaid
flowchart LR
    A[application.yml<br>主文件: 共用配置] --> C[合并后生效配置]
    B[application-dev.yml<br>profile文件: 环境差异] --> C
    B -->|同名键以 profile 为准| C
    D[命令行参数<br>--spring.profiles.active=prod] -->|优先级最高| C
```

下面用 Docker 把这套配置真实跑两遍：同一份代码、同一个 jar，只改 `active` 的值，观察端口切换（本机环境 Spring Boot 3.5.0 / OpenJDK 21，已实测）：

第一次，`active: dev`，启动日志与请求结果：

```text
The following 1 profile is active: "dev"
Tomcat started on port 9090 (http) with context path '/'
GET http://127.0.0.1:29090/hello/world -> 200 'Hello 风间影月!'
```

第二次，主文件里只改一个词，`active` 换成 `prod`，重新启动：

```text
The following 1 profile is active: "prod"
Tomcat started on port 9999 (http) with context path '/'
GET http://127.0.0.1:29999/hello/world -> 200 'Hello 风间影月!'
```

两次输出里最有价值的是第一行日志 `The following 1 profile is active: "xxx"`，它是 Spring Boot 主动打出来的「当前环境自报家门」。生产排障时，先看这行日志确认部署脚本激活的环境对不对，比翻配置文件可靠得多。接口返回 200 且内容一致，证明业务代码完全没动，变的只有环境配置。

补充两个实战中会遇到的扩展点：

1. **日志级别的环境差异**：本地开发在 `application-dev.yml` 里写 `logging.level.root: debug`，生产在 `application-prod.yml` 里写 `info`，主文件里的日志配置就可以删掉，这就是开头说的「本地 debug、生产 info」的落地方式。
2. **`@Profile` 注解**：配置不只是 yml，Java Bean 也可以按环境装配。给 `@Bean` 或 `@Component` 加上 `@Profile("prod")`，这个 Bean 就只会在生产环境创建，常用于「生产才开启的监控、缓存预热」这类逻辑。
3. **多 profile 同时激活**：值支持逗号分隔，比如 `spring.profiles.active=dev,local`，Spring 会按序叠加两份配置，同名键后加载的覆盖先加载的。

## 小结

- 多环境配置的本质是**共性与差异分离**：主文件 `application.yml` 放共用配置和 `spring.profiles.active` 开关，`application-{profile}.yml` 只放该环境的差异项。
- profile 文件与主文件是**合并而非替换**，同名键以 profile 文件为准；命令行 `--spring.profiles.active=` 优先级最高，部署时无需改包。
- 启动日志里的 `The following 1 profile is active` 是验证环境是否激活的第一证据。
- 除 yml 外，`@Profile` 注解可以把 Bean 也纳入环境维度，实现「某环境才加载某组件」。

本项目后续所有课时都会以 `dev` 环境开发，上线时切 `prod`。这套开关一旦搭好，后面集成数据库、Redis、大模型时都只需要往对应的 profile 文件里填地址和密钥。
