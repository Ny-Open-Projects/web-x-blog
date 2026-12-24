---
disableNunjucks: true
title: "发布项目-生产环境参数配置：dev/prod 双 profile 拆分实测"
date: 2026-11-23 11:18:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 发布项目-生产环境参数配置：dev/prod 双 profile 拆分实测

环境装齐（JDK 21 + Docker + 三大中间件），发布前还有一道必须过的工序：**把「本地开发的参数」从配置文件里剥离出来**，换上云服务器的一套：数据库不再是本机 3306 而是 5506 加强密码，Redis 密码换成云上的 requirepass，搜索地址换成内网 IP，跨域白名单换成公网 IP。本节正是 4-4 节多环境配置的实战篇：把 client 与 server 两个模块的 application.yml 拆成 dev/prod 双 profile，逐项决定「哪些进公共文件、哪些进 dev、哪些进 prod」，并用一次真实的 Spring Boot 双 profile 启动实测证明配置切换确实生效。

## 一、拆分原则：会变的进 profile，不变的留公共

三个文件各司其职：`application.yml` 放公共配置与默认激活的 profile；`application-dev.yml` 放本地开发参数；`application-prod.yml` 放云服务器参数。逐项过一遍 client 的配置，判断标准只有一条：**这个值在两个环境里会不会变**。

- **不变，留在 application.yml**：应用名、OpenAI 密钥配置（它从 `.env` 读取，密钥本身不进任何 yml）、向量库的 index-name/prefix、日志级别、spring.ai.mcp 的结构定义；
- **变，进 dev/prod**：数据源（端口与密码）、spring.data.redis（密码）、websearch.url（SearXNG 地址）、web.domain（跨域白名单）、server.port；
- **迁移时被删除的**：dev/prod 里不需要重复出现公共段，课程实录里特别提醒，从公共文件删除 `spring.ai` 段时小心别多删（`openai` 节点在 `ai` 之下，删错层级整个 AI 配置就丢了）。

这个「按变化性归位」的动作，本机用一个最小 Spring Boot 工程（starter-web + 三个 yml + 一个回显端点）做了实测：dev 与 prod 两套参数各自就位，切换 profile 后绑定值整体翻转（实测原文，详见第四节）。

## 二、client 侧：五个要改的参数逐个说

对照课程最终形态（`application-prod.yml` 关键段）：

```yaml
server:
  port: 9090                       # client 的生产端口，与本地开发错开

spring:
  data:
    redis:
      host: 127.0.0.1              # 应用与 Redis 同机，走本机回环
      port: 9379
      password: fengjianyingyue    # 云上 requirepass，不是本地的 123456

internet:
  websearch:
    url: http://172.19.32.5:6080/search   # SearXNG 的内网 IP，不出公网
    counts: 10

web:
  domain: http://101.32.223.87     # 跨域白名单：公网 IP，浏览器默认 80 端口可省略
```

五个参数背后的判断逻辑值得逐个说透：

1. **MCP server 地址写 localhost 还是内网 IP？** client 与 server 部署在同一台服务器，`localhost:9060` 本来就能通；但课程建议写**内网 IP**：万一将来拆成两台机器，同地域云服务器的内网互通（3-7 节的伏笔）让这个地址不用动，速度也更快。
2. **Redis 密码**：从本地的 123456 换成 11-6 节 `--requirepass` 设置的强密码，两边不一致是启动后 NOAUTH 报错的头号来源。
3. **websearch.url 用内网 IP**：应用与 SearXNG 同机，走内网（如腾讯云 172.19.x.x 网段）不出公网，安全组都不用放行 6080；内网互通还免费且延迟更低，公网流量则既计费又添风险。
4. **web.domain 指向公网 IP**：这是 CORS 白名单（6-5 节），生产上用户浏览器访问的是 `http://公网IP`（80 为浏览器默认端口，URL 里可省略），前端从哪个地址来，白名单就得写哪个；有域名则写域名。
5. **生产删除 stdio 的 filesystem MCP 工具**：这个工具的作用是「让本地 AI 操作本地文件」，部署到服务器后它意味着**授权模型读写服务器文件系统**：课程明确建议在生产配置里直接删除，这是第 9 章工具安全原则在部署环节的延伸。

## 三、server 侧：只改数据源与端口

server 模块的改动少得多：邮件配置、MCP server 元数据、MyBatis-Plus、日志全部不动，真正要改的只有两处：

```yaml
server:
  port: 8888                       # 与 client 的 9090 错开，避免冲突

spring:
  datasource:
    url: jdbc:mysql://127.0.0.1:5506/springai-items-mcp?...   # 5506 是 11-5 节改过的宿主机端口
    username: root
    password: <11-5 节的强密码>     # 不是本地的 root
```

端口冲突的排查思路：两个 Java 进程在同一台机器上，`server.port` 必须互不相同，课程实录里从 client 复制来的 9090 被改成了 8888（「让大家都发财」）。改完后 client 的 MCP SSE 连接地址要指向 server 的实际端口（同机即 localhost:8888）。**切换总开关**别忘了：两个模块的 `spring.profiles.active` 都改成 prod，本地 smoke test 一次看启动日志有没有报错，再上传。

## 四、实测：一次启动，两套参数

本机用最小 Spring Boot 3.5.0 工程验证 profile 机制的真实生效。工程结构：`application.yml`（公共 + `spring.profiles.active: dev`）、`application-dev.yml`（3306 / 123456 / localhost 系）、`application-prod.yml`（5506 / 云密码 / 内网 IP 搜索 / 公网 IP 域名），一个 `/probe` 端点回显五项绑定值。maven 容器构建、temurin:21 容器运行，第一次不传任何环境变量（吃 yml 默认 dev），第二次以 `SPRING_PROFILES_ACTIVE=prod` 覆盖。实测原文：

```text
run1 (SPRING_PROFILES_ACTIVE unset, yml default dev)
{"profile": "dev", "db.url": "jdbc:mysql://127.0.0.1:3306/springai-items-mcp?useSSL=false",
 "redis.password": "123456", "websearch.url": "http://localhost:6080/search",
 "web.domain": "http://localhost:5501"}

run2 (SPRING_PROFILES_ACTIVE=prod)
{"profile": "prod", "db.url": "jdbc:mysql://127.0.0.1:5506/springai-items-mcp?useSSL=false",
 "redis.password": "fengjianyingyue", "websearch.url": "http://172.19.32.5:6080/search",
 "web.domain": "http://101.32.223.87"}
```

启动日志同时给出了机制证据（实测原文）：

```text
The following 1 profile is active: dev
The following 1 profile is active: prod
```

同一个 jar，一行环境变量，五项参数整体翻转，dev/prod 拆分的意义就在这张对照表里：

```mermaid
flowchart LR
    A[application.yml 公共段] --> B[application-dev.yml 本地参数]
    A --> C[application-prod.yml 云上参数]
    B --> D[spring.profiles.active 决定加载谁]
    C --> D
    D --> E[启动后绑定值 dev=3306/123456/localhost]
    D --> F[启动后绑定值 prod=5506/云密码/内网IP与公网IP]
```

生产里还有一种更稳的开关姿势：不打死在 yml 里，而是用 `SPRING_PROFILES_ACTIVE=prod` 环境变量（或启动参数 `--spring.profiles.active=prod`）从外部注入，镜像和 jar 完全同构，环境差异全部外置，这也是容器化部署的标准做法。

## 小结

- 拆分判据是「会不会随环境变」：变的进 dev/prod，不变的留公共；删除公共段时注意 YAML 层级（openai 在 ai 之下）。
- client 生产五改：MCP server 地址（内网 IP）、Redis 云密码、websearch 内网地址、web.domain 公网 IP（80 默认端口省略）、删除 stdio filesystem 工具（不给模型留服务器文件权限）。
- server 生产两改：数据源指向 127.0.0.1:5506 + 强密码；端口与 client 错开（8888/9090），client 的 SSE 地址同步指向。
- 实测闭环：同 jar 双 profile 启动，/probe 回显五项参数整体翻转，启动日志打印 「The following 1 profile is active: prod」。
- 下一节把这些配置好的工程真正打包成 jar、上传、用 nohup 跑起来。
