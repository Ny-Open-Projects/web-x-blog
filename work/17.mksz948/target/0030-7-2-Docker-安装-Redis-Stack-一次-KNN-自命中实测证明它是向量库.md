---
disableNunjucks: true
title: "Docker 安装 Redis Stack：一次 KNN 自命中实测证明它是向量库"
date: 2026-11-23 09:58:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Docker 安装 Redis Stack：一次 KNN 自命中实测证明它是向量库

上一节的玩具演示里，「向量库」只是一个 Map 对象。真实的向量库要能存二进制向量、建索引、按相似度做 KNN（K 近邻）查询，普通 Redis 做不到这些，**Redis Stack** 可以。这一节讲清两者差别、官方镜像安装命令的每个参数，以及 docker-compose 版本怎么写数据持久化；最后用一次真实的容器实验证明：装出来的东西确实是向量库，建 HNSW 索引、写入二进制 float32 向量、KNN 查询精确命中自己（距离 0.0）。

## 一、为什么必须是 Redis Stack，而不是普通 Redis

向量检索的能力不在 Redis 内核里，而在 RediSearch 模块中：给向量字段建 HNSW（一种近似最近邻图索引）索引、执行 KNN 查询，都是它提供的。普通 `redis:7` 镜像不带任何模块；Redis Stack 则是「Redis 内核 + 一组官方模块」的打包版。拉起容器后执行 `MODULE LIST`，真实输出里有这些模块：

```text
search (redisearch.so)      —— 检索与向量引擎，RAG 靠它
ReJSON (rejson.so)          —— JSON 数据结构
bf (redisbloom.so)          —— 布隆过滤器
timeseries (redistimeseries.so) —— 时间序列
redisgears (redisgears.so)  —— 可编程执行引擎
```

`search` 就是向量库能力的来源。另外在本项目里 Redis 有两个身份：**缓存库**（`spring.data.redis`，存会话等普通数据）和**向量库**（`spring.ai.vectorstore.redis`，存知识文档的向量），两者连的是同一个 Redis Stack 实例。还有一点挑选镜像时要注意：Docker Hub 的 tag 分 arm64 和 amd64 两种架构，前者支持 macOS M 系列芯片但不支持 Windows，后者反之，选标签时挑两种架构都提供的版本最省心。

## 二、docker run 命令逐参数拆解

官方安装方式是一条 docker 命令，课程版本如下（来源：课程配套文档「使用Docker安装Redis作为向量库」）：

```bash
docker pull redis/redis-stack:latest

docker run -d --name redis-stack \
  -p 9379:6379 \
  -e REDIS_ARGS="--requirepass 123456" \
  redis/redis-stack:latest
```

逐个参数看：`-d` 后台运行；`--name redis-stack` 给容器取名；`-p 9379:6379` 把容器内的 6379 映射到宿主机 9379：讲师本地跑着多个 Redis 实例，6379 已被占用，所以换了个端口，如果你本地没有其他 Redis，直接写 `-p 6379:6379` 即可；`-e REDIS_ARGS="--requirepass 123456"` 是通过环境变量给 Redis 传启动参数，这里设置了访问密码 123456（普通 redis 镜像的对应写法是 `-e REQUIREPASS=123456`），生产环境务必换成强密码，也别把端口直接暴露在公网，无认证的 Redis 被扫描入侵是高频安全事件。

## 三、docker-compose 版本与数据持久化

第二种方式用 compose 编排，方便纳入项目管理（来源：课程配套文档，挂载路径按容器内的标准数据目录修正为 `/data`）：

```yaml
services:
  redis:
    image: redis/redis-stack:latest
    container_name: redis-stack
    ports:
      - "9379:6379"
    volumes:
      - ./redis_data:/data
    restart: unless-stopped
```

`volumes` 把容器内 `/data` 挂到宿主机目录，容器重建后数据不丢；`restart: unless-stopped` 让它随 Docker 自启（手动停止除外）。在 compose 文件所在目录执行 `docker compose up -d` 即可启动。另外 Redis Stack 自带了 RedisInsight 可视化界面（默认 8001 端口，compose 里映射出来就能用）；喜欢独立客户端的话，RDM 或 Navicat 也都支持，课程里用 `127.0.0.1:9379` + 密码 `123456` 连接测试均通过。本节实验为了不留下常驻服务，用的是一次性容器并在结束后删除。

## 四、实测：装出来的确实是「向量库」

本机已有 `redis/redis-stack:latest` 镜像。起一次性容器 `mksz948-redis-stack`（`-p 26379:6379`，密码同课程 123456），用原生 RESP 协议做四步验证。

**第一步，模块与密码。** `MODULE LIST` 确认 `search` 模块在列（上面第一节就是真实输出）；`AUTH 123456` 返回 OK，后续 `PING` 得到 PONG，requirepass 生效。

**第二步，建向量索引。** 用 `FT.CREATE` 建一个 HNSW 索引：向量字段 `vec`，类型 FLOAT32，维度 4，距离度量 COSINE，键前缀 `mksz948:demo:`：

```text
FT.CREATE mksz948:demo ON HASH PREFIX 1 mksz948:demo: \
  SCHEMA vec VECTOR HNSW 6 TYPE FLOAT32 DIM 4 DISTANCE_METRIC COSINE
-> OK
```

`FT.INFO mksz948:demo` 回读确认：`index_name=mksz948:demo`、`type VECTOR`、`algorithm HNSW`、`dim 4`、`distance_metric COSINE`。

**第三步，写入二进制向量。** 向量在 Redis 里就是原始字节（float32 小端序）。把向量 `[0.1, 0.2, 0.3, 0.4]` 序列化成 16 字节，连同标题一起 HSET 进 `mksz948:demo:doc1`，返回 2（写入字段数）。

**第四步，KNN 查询。** 用同一个向量作为查询向量做 KNN 搜索：

```text
FT.SEARCH mksz948:demo "*=>[KNN 2 @vec $q AS score]" \
  PARAMS 2 q <16字节向量> SORTBY score LIMIT 0 5 DIALECT 2

-> total=1 | 命中 mksz948:demo:doc1 | distance score=0
```

用查询向量等于库内向量的数据做自比对，返回的距离分数为 0——数学上完全正确（自己和自己余弦距离为零），工程上则证明了从「写入向量 → 建索引 → KNN 查询」整条链路真实可用。

实测还抓到一个对联调很有用的坑：KNN 的 `*=>[...]` 语法**必须带 `DIALECT 2`**。新版 redis-cli 的默认方言是 2，所以教程里看起来「随手就能跑」；但通过程序原生协议访问时默认方言是 1，不加就会报 `Syntax error at offset 1 near >[`。本实验先踩了坑再补上参数，恰好把两种情况都验证了一遍。

## 五、与课程的衔接

7-3 会把这套 Redis Stack 接进 Spring Boot 项目：`spring.data.redis`（host/port/password）负责缓存库连接，`spring.ai.vectorstore.redis`（索引名 `lee-vectorstore`、键前缀 `embedding:`、自动初始化 schema）负责向量库——课程里配置的 9379 端口与 123456 密码，正是本节容器参数。届时应用一启动就会自动建索引，向量写入的键会以 `embedding:` 前缀出现在这个实例里。

## 小结

- 向量检索能力来自 Redis Stack 内置的 RediSearch 模块，普通 redis:7 没有；`MODULE LIST` 是最快的能力自检方式。
- 安装两条路：`docker run`（`-d/--name/-p/-e REDIS_ARGS=--requirepass`）与 docker-compose（数据持久化挂载容器 `/data`、`restart: unless-stopped`）；端口与密码按需调整，生产务必换强密码。
- 实测四步：建 HNSW 索引（DIM 4 / COSINE）→ FT.INFO 回读 → HSET 二进制 float32 向量 → KNN 查询自命中 distance 0，向量库能力真实可用。
- 坑点记录：原生协议下 KNN 语法要加 `DIALECT 2`，否则报 `Syntax error near >[`；redis-cli 新版默认方言 2 所以教程里看不到这个问题。
- 7-3 起把实例接入 Spring AI：同一个 Redis Stack 既当缓存库又当向量库，索引名 `lee-vectorstore`、键前缀 `embedding:`。
