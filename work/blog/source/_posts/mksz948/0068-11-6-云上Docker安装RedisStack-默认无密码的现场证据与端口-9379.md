---
disableNunjucks: true
title: "云上Docker安装RedisStack：默认无密码的现场证据与端口 9379"
date: 2026-11-23 11:14:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 云上Docker安装RedisStack：默认无密码的现场证据与端口 9379

MySQL 安顿好，第二位住客是 **Redis Stack**：第 7 章的向量库，RAG 知识库在云上的家。本节的配方与 7-2 节同源，但多了云环境的三件安全事：密码不许用 123456、端口从 6379 换成 9379、安全组「测试时放行、测完立刻关闭」。最有分量的是一个本机实测抓到的现场证据：**redis-stack 镜像默认不带密码**，这解释了它为什么是公网上被攻击最多的服务之一。文末给出 requirepass 前后的完整实测输出。

## 一、Redis Stack 与普通 Redis：多出来的向量模块

第 7 章已经论证过：Spring AI 的 RedisVectorStore 依赖 **RediSearch 模块**（FT.CREATE 索引、KNN 向量检索），这是普通 redis 镜像没有的能力，所以要装的是 `redis/redis-stack`，它把 Redis 内核 + RediSearch + RedisJSON 打包在一个镜像里，还附带 RedisInsight 可视化面板。云上拉取与本地完全一致：

```bash
docker pull redis/redis-stack
docker images
```

课程实录里 docker images 出现 mysql 与 redis-stack 两个镜像并存，这就是容器化部署的形态：每个中间件一个镜像，版本固化、互不干扰。

## 二、安全三改：密码、端口、用完即关

课程点名了云服务器**最容易被攻击的三个端口**：3306（MySQL）、6379（Redis）、22（SSH）。前两个是数据库弱口令重灾区，第三个是默认端口无法回避但可以用密钥登录加固。对应到 Redis Stack 的三改：

**改密码**。Redis 的默认密码文化（123456、空密码）在公网上等于裸奔。Redis Stack 的密码通过容器环境变量注入：

```bash
docker run -d --name redis-stack \
  -p 9379:6379 \
  -e REDIS_ARGS="--requirepass <你的强密码>" \
  redis/redis-stack
```

`REDIS_ARGS` 里的参数会原样传给容器内 6379 端口的 Redis 服务，`--requirepass` 设置访问口令。

**改端口**。宿主机端口从 6379 换成 **9379**（`-p 9379:6379`），容器内部仍是 6379。注意容器内端口不能改：Spring AI 配置里写的是容器视角，对外映射才是宿主机视角。

**安全组用完即关**。本节的操作次序值得记住：先装容器 → RDM（Redis Desktop Manager）里配置公网 IP + 9379 + 密码 → 测试连接**超时**（此时安全组未放行 9379）→ 去安全组添加放行规则（别忘了点「允许」再保存）→ 测试瞬间变 successful。验证完毕后，课程强烈建议**回到安全组把 9379 的规则改成拒绝**：公网开放的 Redis 即使有密码，也时刻暴露在爆破流量里，测试完就关门，要用再开。

这里的「安全组未放行 → 客户端超时」正是 11-2 节三态判断法里的 timeout 态：包被丢弃、石沉大海，与 refused（服务没起）症状不同、病因不同。

## 三、实测：默认无密码的现场与 requirepass 前后对照

本机用 redis-stack 一次性容器复刻了两个状态，全部输出真实。

**现场证据：不带 REDIS_ARGS 时，Redis 默认没有任何密码**（实测原文）：

```text
$ redis-cli PING
PONG

$ redis-cli -a wrongpass PING
AUTH failed: ERR AUTH <password> called without any password configured
for the default user. Are you sure your configuration is correct?
PONG
```

PING 无需认证直接 PONG，甚至 AUTH 命令本身都报「没有为 default 用户配置密码」，**错误密码也能执行命令**。这就是公网裸奔 Redis 被批量写入勒索数据的技术根源：默认配置对全网开放、无需任何凭证。

**加上 `--requirepass` 之后的对照**（实测原文）：

```text
$ redis-cli PING
NOAUTH Authentication required.

$ redis-cli -a wrongpass PING
NOAUTH Authentication required.

$ redis-cli -a <正确密码> PING
PONG

$ redis-cli -a <正确密码> SET springai:check ok
OK
$ redis-cli -a <正确密码> GET springai:check
"ok"
```

同一镜像、一行参数之差：从「全网裸奔」到「无凭证即拒绝」。生产上还可以再加一层**安全组来源白名单**：只放行你自己的出口 IP，让 9379 端口对全网不可见。

## 四、应用侧怎么接：同机走 127.0.0.1，密码写进配置

Redis Stack 装好只是服务端，第 7 章的 RAG 应用要连上它才算闭环。Spring Boot 侧的接入配置（标准写法，部署时 host/port 换成云服务器实际值）：

```yaml
spring:
  data:
    redis:
      host: 127.0.0.1        # 应用与 Redis 同机部署时走本机回环
      port: 9379             # 宿主机映射端口（容器内仍是 6379）
      password: <你的强密码>  # 与 REDIS_ARGS --requirepass 一致
```

`host: 127.0.0.1` 的写法来自课程仓库最终配置的同款形态：仓库 `mcp-server/application.yml` 里 MySQL 的连接串正是 `jdbc:mysql://127.0.0.1:5506/...`。**应用与中间件同一台服务器时，走本机回环 + 宿主机映射端口**，流量不出公网，既快又少一个攻击面；安全组的 9379 放行只服务「外部客户端临时调试」这一种场景，这也是「测完即关」在经济上可行的原因。

密码没写或写错时，应用日志里的报错本机实测复现过（真实错误文本）：

```text
SELECT 1 failed: NOAUTH Authentication required.
```

Spring Data Redis 初始化连接池时执行 `SELECT 1` 做连通检查，未认证的连接在这一步就抛 NOAUTH，排查方向直指配置文件里的 password 与容器 REDIS_ARGS 是否一致。

**顺手验证 RedisInsight**：redis-stack 镜像还内置了可视化面板，默认监听容器内 8001。把它映射出来（`-p 28001:8001`）后浏览器访问，实测返回 `http_code=200 content_type=text/html; charset=utf-8`，无需安装任何客户端，就能看到键空间、内存曲线与慢查询。注意面板同样属于「调试用、用完关」的资源，公网暴露要谨慎。

## 五、重启之后的 IP 陷阱，再提一次

11-1/11-2 节埋的伏笔在 RDM 连接时再次应验：按量计费服务器重启后公网 IP 变化，**所有客户端连接配置里的 host 都要更新**：RDM 的 Redis 连接、Navicat 的 MySQL 连接、后续 MCP 客户端配置的 SSE 地址，无一例外。长期服务器建议直接配弹性公网 IP 一劳永逸。

```mermaid
flowchart LR
    A[RDM 客户端 公网IP 9379] --> B{安全组 9379 状态}
    B -->|未放行| C[客户端 超时 timeout]
    B -->|放行| D[宿主机 9379]
    D -->|端口映射| E[容器内 6379 requirepass]
    E -->|无凭证| F[NOAUTH]
    E -->|正确密码| G[PONG]
```

## 小结

- 云上 Redis Stack = 7-2 的容器配方 + 云安全三改：强密码（REDIS_ARGS --requirepass）、宿主机端口 9379、安全组测试完即关。
- 实测现场：默认 redis-stack 无密码，PING 直通、AUTH 报「未配置密码」；加 requirepass 后 NOAUTH/PONG 分明，SET/GET 凭密码通行。
- 应用侧同机部署走 127.0.0.1:9379（与仓库 MySQL 配置的 127.0.0.1:5506 同款形态），密码缺配时启动即抛 `SELECT 1 failed: NOAUTH`；RedisInsight 面板（容器 8001）实测 200，调试用完即关。
- 安全组未放行的症状是 timeout——与 refused（服务未起）区分，复用 11-2 的三态排障法。
- 攻击高危端口三兄弟：3306、6379、22；前两个改端口 + 强密码，最后一个建议密钥登录。
- 按量计费重启后公网 IP 变化，所有客户端 host 记得同步更新。
