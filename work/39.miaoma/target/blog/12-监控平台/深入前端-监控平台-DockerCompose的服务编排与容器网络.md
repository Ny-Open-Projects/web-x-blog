# 深入前端: 监控平台-Docker Compose 的服务编排与容器网络

> 监控平台是全栈项目，本地要同时跑起 PostgreSQL、Redis、Kafka、ClickHouse 四个中间件，再加数据接收服务、查询服务和前端。手装一遍要半天，换台机器还要再来一遍。Docker Compose 把这一整套压成一个 YAML 和一条命令，代价是必须搞懂三件事：端口映射的冒号、容器之间的名字解析、数据卷到底存到了哪里。

## 纲要

- 一条命令拉起七个容器
- 拓扑：每个容器负责什么
- `docker-compose.yml` 的七个必备字段
- 端口映射：冒号左边是宿主，右边是容器
- 环境变量：Bitnami 镜像的约定
- 数据卷：持久化、备份与迁移
- 网络：`bridge` 与容器名解析
- 启动顺序：没有 `depends_on` 时怎么保证可用
- 两个真实坑：端口占用与改错端口
- 脚本封装：`pnpm docker:start` 与 `stop`
- 开发拓扑与生产拓扑的差距
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一条命令拉起七个容器

开发环境的启动流程最后被压成了两条命令：

```bash
pnpm docker:start     # 拉起 PG、Redis、Kafka、ClickHouse
pnpm dev:server       # 启动数据接收与查询服务
pnpm dev:client       # 启动监控平台前端
```

第一条命令背后是：

```bash
docker compose -f docker-compose.yml up -d
```

`-f` 指定编排文件，`up` 创建并启动，`-d` 后台运行。停止用 `down`，它会顺带删除容器与默认网络，但不会删除具名卷，数据还在。

流程本身很朴素：到根目录执行一个命令，四个中间件容器起来，再分别启动服务端与前端，加上反向代理的 Caddy，一共七个容器。这个朴素流程的价值在于可重复：换一台机器，装好 Docker Desktop，克隆代码，两条命令就能跑起来，不需要理解 PostgreSQL 的编译参数，也不需要处理 Kafka 的监听器配置。

## 拓扑：每个容器负责什么

| 容器 | 镜像 | 端口 | 职责 |
|---|---|---|---|
| `monitor-pg` | `bitnami/postgresql` | 5432 | 应用元数据：项目、用户、告警规则 |
| `monitor-redis` | `bitnami/redis` | 6379 | 会话、查询缓存、限流计数 |
| `monitor-kafka` | `bitnami/kafka` | 9092 | 上报数据的削峰缓冲 |
| `monitor-clickhouse` | `bitnami/clickhouse` | 8123 / 9000 | 指标与事件的列式存储 |
| `dsn-server` | 自建 Node 镜像 | 8080 | 接收 SDK 上报，写入 ClickHouse |
| `monitor-server` | 自建 Node 镜像 | 3000 | 查询接口、聚合、看板数据 |
| `monitor-web` | `caddy` | 80 / 443 | 静态资源与接口反向代理 |

四个中间件放在开发编排里，两个自建服务与前端通常不放在同一个文件里。原因是中间件很少改，服务代码天天改，混在一起会导致每次改代码都重建中间件容器。分开的做法是：`docker-compose.infra.yml` 管中间件，服务用 `pnpm dev` 在宿主上跑，通过 `localhost:端口` 连过去。

数据流向可以画成一条链：

```mermaid
flowchart LR
    A["浏览器 SDK"] -->|"POST /collect"| B["dsn-server 8080"]
    B -->|"生产消息"| C["Kafka 9092"]
    C -->|"消费"| D["dsn-server 消费者"]
    D -->|"批量写入"| E["ClickHouse 8123"]
    F["monitor-server 3000"] -->|"聚合查询"| E
    F -->|"读元数据"| G["PostgreSQL 5432"]
    F -->|"读缓存"| H["Redis 6379"]
    I["monitor-web"] -->|"反向代理 /api"| F
```

这张图解释了为什么 Kafka 必须在链路中间：SDK 上报是突发流量，一次页面崩溃可能瞬间产生上百条记录，直接写 ClickHouse 会把写入队列打满。Kafka 做一层缓冲，消费者按自己的节奏批量落库，写入压力被摊平。

## `docker-compose.yml` 的七个必备字段

一个能让服务跑起来的最小结构，字段一共七项：

```yaml
version: '3'
services:
  monitor-clickhouse:
    image: bitnami/clickhouse:latest
    container_name: monitor-clickhouse
    ports:
      - '8123:8123'
    environment:
      - CLICKHOUSE_USER=default
      - CLICKHOUSE_PASSWORD=change_me
      - CLICKHOUSE_DATABASE=default
    volumes:
      - ./data/clickhouse:/bitnami/clickhouse
    networks:
      - monitor-net
```

| 字段 | 作用 | 常见错误 |
|---|---|---|
| `services` | 声明容器 | 服务名不能有大写与下划线 |
| `image` | 指定镜像 | 用 `latest` 导致环境不可复现 |
| `container_name` | 固定容器名 | 与已有容器重名会启动失败 |
| `ports` | 端口映射 | 内外端口写反，服务连不上 |
| `environment` | 环境变量 | 变量名拼错，镜像用默认值启动 |
| `volumes` | 数据持久化 | 挂载路径写错，数据写进容器层 |
| `networks` | 自定义网络 | 不声明则用默认网络，容器名解析不稳 |

`version: '3'` 在新版 Compose 里已经可以省略，保留它不影响运行，老版本的 `docker-compose` 命令仍然需要。

`image` 用 `latest` 是开发环境的常见妥协，生产必须钉版本。原因很简单：`latest` 会随上游更新变化，今天能跑的编排明天可能因为镜像内路径变了而挂掉，排查成本极高。

## 端口映射：冒号左边是宿主，右边是容器

这一条是新手最容易搞反的地方。

```yaml
ports:
  - '8128:8123'
```

含义是：宿主机的 `8128` 转发到容器的 `8123`。左边是你能在浏览器里访问的端口，右边是容器内进程真正监听的端口。

一次启动就撞上过这个问题：ClickHouse 默认 `8123`，本机已经有服务占用，报 `port is already allocated`。正确的处理是改左边的数字：

```yaml
ports:
  - '8128:8123'    # 宿主 8128 转发到容器 8123
```

错误的处理是两边一起改：

```yaml
ports:
  - '8128:8128'    # 容器内 ClickHouse 仍然监听 8123，连不上
```

这个错误的表现是容器起来了、日志没报错、连接被拒。因为容器内的进程根本不在 `8128` 上监听，映射了一个没人听的端口，转发自然失败。

同一条规则适用于所有服务：

| 服务 | 容器内端口 | 建议宿主端口 |
|---|---|---|
| ClickHouse HTTP | 8123 | 8123 或 8128 |
| PostgreSQL | 5432 | 5432 或 5433 |
| Redis | 6379 | 6379 |
| Kafka | 9092 | 9092 |
| Node 服务 | 3000 | 8000 |
| Caddy | 80 / 443 | 80 / 443 |

Node 服务那一行值得单说。容器内监听 `3000`，宿主映射成 `8000`，于是：

```yaml
ports:
  - '8000:3000'
```

结果是从宿主访问 `http://localhost:8000`，从容器内部访问自己的服务要用 `http://localhost:3000`。这两个地址指向不同的东西，混用是最常见的 502 来源。

## 环境变量：Bitnami 镜像的约定

选 Bitnami 的镜像不是为了省事，是因为它的环境变量命名统一。PostgreSQL 用 `POSTGRESQL_` 前缀，ClickHouse 用 `CLICKHOUSE_` 前缀，Redis 用 `REDIS_` 前缀，规律一致，记一套就能推全部。要注意的是服务专属变量带前缀，通用开关类变量不带：允许空密码的开关就叫 `ALLOW_EMPTY_PASSWORD`，给它加上 `POSTGRESQL_` 前缀之后镜像根本不认，等于没设，容器会因为缺少 `POSTGRESQL_PASSWORD` 直接起不来。

PostgreSQL 的最小配置：

```yaml
environment:
  - POSTGRESQL_USERNAME=monitor
  - ALLOW_EMPTY_PASSWORD=yes
  - POSTGRESQL_DATABASE=monitor
```

三个变量的作用分别是：创建业务用户、允许空密码、创建默认库。开发环境允许空密码是为了省掉在连接串里写密码，生产必须关掉。

ClickHouse 的对应配置：

```yaml
environment:
  - CLICKHOUSE_USER=default
  - CLICKHOUSE_PASSWORD=change_me
  - CLICKHOUSE_DATABASE=default
```

这里有一个容易被忽略的点：`CLICKHOUSE_USER` 设成 `default` 时，`CLICKHOUSE_PASSWORD` 会覆盖默认用户的密码。如果不设密码又允许远程连接，等于把数据库裸露在网络上。开发机问题不大，一旦把编排文件复制到有公网 IP 的服务器上就是事故。

Redis 的保护模式要单独处理，这两个变量都不管它：

```yaml
environment:
  - ALLOW_EMPTY_PASSWORD=yes
  - REDIS_DISABLE_COMMANDS=FLUSHDB,FLUSHALL
```

如果宿主直连 `6379` 被拒，要么挂一份 `redis.conf` 写 `protected-mode no`，要么进容器执行 `redis-cli CONFIG SET protected-mode no` 现场验证。只加环境变量并不会放宽保护模式，这一点很容易被想当然。

`REDIS_DISABLE_COMMANDS` 是一个很实用的保护，把清库命令禁掉，避免调试时一条 `FLUSHALL` 把缓存全清。

## 数据卷：持久化、备份与迁移

容器删除后，容器层的数据一起消失。数据库必须挂卷，否则每次 `down` 都等于清库。

两种挂法：

```yaml
volumes:
  - ./data/clickhouse:/bitnami/clickhouse     # 绑定挂载，数据落在项目目录
  - pgdata:/bitnami/postgresql                 # 具名卷，数据落在 Docker 管理目录
```

绑定挂载的优点是路径可见，直接 `ls ./data/clickhouse` 就能看到文件，备份时复制目录即可。缺点是与宿主文件系统强耦合，Windows 上的大小写与权限行为与 Linux 不同，跨平台协作容易出问题。

具名卷的优点是跨平台一致，由 Docker 管理生命周期，`docker volume ls` 能看到。缺点是路径不直观，备份要先进容器或者用 `docker cp`。

这套编排用的是绑定挂载，理由很实际：数据直接同步到本地目录，写个定时任务把目录同步到对象存储就完成了备份，两小时一次。这个方案对开发环境足够，对生产不够，因为绑定挂载的性能受宿主文件系统影响，且没有快照能力。

一个容易忽略的细节：`down` 不删具名卷，但 `down -v` 会。开发时误敲 `-v` 会把数据全部删掉，这个参数要慎用。

## 网络：`bridge` 与容器名解析

默认情况下，Compose 会为这个编排创建一个网络，所有服务自动加入，容器之间可以用服务名互相访问。但如果编排里显式声明了 `networks`，就必须给每个服务也声明，否则服务会落到默认网络，解析不到别人。

```yaml
services:
  monitor-kafka:
    networks:
      - monitor-net
  monitor-clickhouse:
    networks:
      - monitor-net

networks:
  monitor-net:
    driver: bridge
```

这个现象很典型：没配网络时容器之间不通，配上 `driver: bridge` 之后恢复。这个现象的原因是服务加入不同网络后，DNS 解析的域不同，`monitor-clickhouse` 这个名字在另一个网络里不存在。

容器内访问另一个容器，地址写服务名：

```
http://monitor-clickhouse:8123
```

不是 `localhost:8123`。`localhost` 在容器里指向容器自己，那里没有任何服务在监听。这个错误的表现是 `ECONNREFUSED`，很容易被误判成中间件没启动。

Kafka 还要多一层配置。它有 `listeners` 与 `advertised.listeners` 两个概念：前者是它自己监听的地址，后者是它告诉客户端“你应该用这个地址来找我”。如果广播的是容器内地址，宿主上的客户端连不上；如果广播的是宿主地址，容器内的客户端连不上。

开发环境的常见解法是双监听：

```yaml
ports:
  - '9094:9094'
environment:
  - KAFKA_CFG_LISTENERS=INTERNAL://:9092,EXTERNAL://:9094
  - KAFKA_CFG_ADVERTISED_LISTENERS=INTERNAL://monitor-kafka:9092,EXTERNAL://localhost:9094
  - KAFKA_CFG_LISTENER_SECURITY_PROTOCOL_MAP=INTERNAL:PLAINTEXT,EXTERNAL:PLAINTEXT
  - KAFKA_CFG_INTER_BROKER_LISTENER_NAME=INTERNAL
```

容器内的服务连 `monitor-kafka:9092`，宿主上的调试工具连 `localhost:9094`，两边都能通。这里有个前提容易漏：`EXTERNAL` 监听器必须用 `ports` 发布到宿主，只写 `KAFKA_CFG_LISTENERS` 而不映射端口，容器里监听了 9094、宿主上依旧连不上，报的是连接被拒而不是配置错误。Kafka 内部有很多监听器，初次接触容易被绕晕，指的就是这一层。

## 启动顺序：没有 `depends_on` 时怎么保证可用

这套编排没有用 `depends_on`，这是一个有意的选择。

要说清一点：`depends_on` 的短语法（只列服务名）确实只保证“容器先启动”，不保证“服务已就绪”。PostgreSQL 容器启动到能接受连接有几百毫秒到几秒的间隔，短语法不等这个间隔，服务照样连不上。Compose v2 的长语法补上了这个缺口，写成 `depends_on: { db: { condition: service_healthy } }` 就会等到健康检查通过再启动下游。

本项目不用它，原因不在能力而在定位：编排只起中间件，服务端与前端在宿主上用 `pnpm dev` 跑，进程之间的启动顺序由开发者自己控制，编排里没有需要排队的服务。

不用 `depends_on` 的话，可靠性要靠两件事补：

第一，应用侧的重试。连接池初始化失败时不要直接退出，按指数退避重试三到五次。这是生产环境本来就必须做的事，开发环境顺带受益。

第二，健康检查。给中间件加 `healthcheck`，让编排能感知真实就绪状态：

```yaml
healthcheck:
  test: ['CMD-SHELL', 'pg_isready -U monitor']
  interval: 5s
  timeout: 3s
  retries: 10
```

代价是启动变慢，因为要等健康检查通过。收益是“起来了但连不上”这类问题不再出现。

## 两个真实坑：端口占用与改错端口

**坑一：`port is already allocated`。**

本机已经有一个 PostgreSQL 在 `5432` 上跑，编排再映射 `5432:5432` 就冲突。处理方式是改宿主端口，并且把应用连接串一起改。只改编排不改连接串，表现是应用连到了旧库，数据写到别处，排查方向会被彻底带偏。

**坑二：把容器内端口一起改了。**

前面已经说过，但值得再强调一次，因为它太常见。判断方法很简单：容器内端口由镜像决定，看镜像文档；宿主端口由你决定，随便改。改之前先想清楚“这个数字是给谁看的”。

还有一个附带坑：`container_name` 重复。上一次的容器没删干净，新容器起不来，报名字冲突。处理方式是 `docker rm -f 容器名`，或者干脆不写 `container_name`，让 Compose 自动生成带项目前缀的名字。

## 脚本封装：`pnpm docker:start` 与 `stop`

原始命令太长，容易敲错，封装成脚本：

```json
{
  "scripts": {
    "docker:start": "docker compose -f docker-compose.yml up -d",
    "docker:stop": "docker compose -f docker-compose.yml down",
    "docker:logs": "docker compose -f docker-compose.yml logs -f --tail=100"
  }
}
```

三个脚本覆盖日常的九成操作。`logs -f --tail=100` 比 `docker logs 容器名` 好用，因为它在编排层级工作，不用记容器名。

封装的价值不只是省字符。它把“启动整套依赖”这件事变成一个团队共享的约定，新人不需要读文档，看 `package.json` 就知道怎么起。

命令很容易一开始写成 `docker run compose`，正确写法是 `docker compose`，中间没有横杠。老版本的独立二进制是 `docker-compose`，新版是 `docker compose` 子命令，两者不通用。这个细节在新旧 Docker 混用的机器上会踩到。

## 开发拓扑与生产拓扑的差距

开发环境的所有东西放在一台机器上，用 `localhost` 串起来。生产不能这么干，差距有四处：

| 维度 | 开发 | 生产 |
|---|---|---|
| 网络 | 单机 bridge | 私有网络 + 安全组 |
| 数据 | 绑定挂载到项目目录 | 云盘 + 定时快照 |
| 中间件 | 单节点 | 主从或集群 |
| 密钥 | 环境变量明文 | 密钥管理服务注入 |

这四处差距决定了编排文件不能直接搬到生产。可以复用的是“服务划分”与“端口约定”，不能复用的是“单机部署”与“明文密码”。

真正要上生产，需要的是另一套编排：数据库用云托管、Kafka 用托管服务、服务用容器平台跑、前置一层负载均衡。开发编排的定位是“让新人半小时跑起来”，不要指望它承担生产职责。

## API 速览

| 字段或命令 | 作用 | 关键点 |
|---|---|---|
| `services` | 声明服务 | 服务名即容器间主机名 |
| `image` | 镜像 | 生产必须钉版本，不用 `latest` |
| `ports` | 端口映射 | 左宿主右容器，只改左边 |
| `environment` | 环境变量 | Bitnami 用统一前缀 |
| `volumes` | 挂载 | 绑定挂载路径可见，具名卷跨平台 |
| `networks` | 自定义网络 | 显式声明后每个服务都要加入 |
| `healthcheck` | 健康检查 | 比 `depends_on` 更能反映就绪 |
| `up -d` | 后台启动 | `-d` 不阻塞终端 |
| `down` | 停止并删除容器 | 不删具名卷，`-v` 才删 |
| `logs -f` | 跟踪日志 | 加 `--tail=100` 避免刷屏 |

## Demo 简单示例

一个可直接运行的最小编排，两个服务加网络：

```yaml
version: '3'

services:
  demo-pg:
    image: bitnami/postgresql:16
    container_name: demo-pg
    ports:
      - '5433:5432'
    environment:
      - POSTGRESQL_USERNAME=demo
      - POSTGRESQL_PASSWORD=demo_pass
      - POSTGRESQL_DATABASE=demo
    volumes:
      - ./data/pg:/bitnami/postgresql
    networks:
      - demo-net
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U demo']
      interval: 5s
      timeout: 3s
      retries: 10

  demo-redis:
    image: bitnami/redis:7.2
    container_name: demo-redis
    ports:
      - '6380:6379'
    environment:
      - REDIS_PASSWORD=redis_pass
    networks:
      - demo-net

networks:
  demo-net:
    driver: bridge
```

验证步骤：

```bash
docker compose -f docker-compose.yml up -d
docker compose ps
docker exec -it demo-pg psql -U demo -d demo -c 'select 1'
docker exec -it demo-redis redis-cli -a redis_pass ping
```

三个可以动手验证的点。把 `5433:5432` 改成 `5433:5433`，再连一次，观察 `connection refused`。把 `networks` 从 `demo-redis` 上删掉，然后在 `demo-pg` 里 `ping demo-redis`，观察解析失败。把 `healthcheck` 删掉，紧接着执行 `docker exec` 连库，观察偶发的连接失败。

## 项目难点与解决方案

**难点一：端口冲突在多项目并存时几乎必然发生。**

现状是开发机上通常同时跑着两三个项目，`5432`、`6379` 这类默认端口早就被占。原因是端口是全局资源，而每个项目的编排都按默认值写。解法是给每个项目分配端口段，比如本项目用 `5xxx` 段，另一个项目用 `6xxx` 段，写进团队文档，编排里全部用非默认端口，连接串统一从环境变量读。

**难点二：容器内外的地址语义不同，排查时极易混淆。**

现状是同一份配置里既有 `localhost:3000` 又有 `localhost:8000`，看代码的人分不清指的是哪一侧。原因是容器有独立的网络命名空间，`localhost` 在两侧指向不同实体。解法是约定命名：容器内地址统一写服务名，宿主侧地址统一写 `127.0.0.1:映射端口`，配置里不允许出现裸的 `localhost`。

**难点三：Kafka 的监听器配置与网络强耦合。**

现状是容器起来了，宿主上的调试客户端连不上，或者容器内的消费者连不上。原因是 `advertised.listeners` 告诉客户端用哪个地址回连，配错一侧就断一侧。解法是双监听：内部用服务名走 `9092`，外部用 `localhost` 走 `9094`，把 `9094` 用 `ports` 发布到宿主，并在文档里写清两个地址分别给谁用。

**难点四：编排文件随项目漂移，新人跑不起来。**

现状是半年后新人克隆代码，`docker compose up` 报一堆错，没人知道当时是怎么配的。原因是编排文件被随手改过，没有版本约束与验证。解法是三条：镜像钉版本、把启动命令写进 `package.json`、在 CI 里跑一次 `docker compose config` 做语法校验。成本很低，能挡住大部分“在我机器上是好的”。

## 面试考点精讲

### 题目1：`ports: '8000:3000'` 中，容器内的服务应该监听哪个端口

**【标准答案】**
> 监听 `3000`。冒号左边是宿主机端口，右边是容器内端口，容器内的进程只认右边的数字。

① **映射的方向**：`宿主:容器`。宿主访问 `127.0.0.1:8000` 时，Docker 把流量转发到容器的 `3000`。容器内的进程必须监听 `3000`，否则转发过去没人接收，表现为连接被拒。

② **两侧的 `localhost` 不同**：容器内访问 `localhost:3000` 是访问自己，访问 `localhost:8000` 什么也没有，因为 `8000` 是宿主侧的端口。同理宿主上访问 `localhost:3000` 也连不上，除非另外映射了 `3000`。

③ **改端口只改左边**：宿主端口冲突时改左边，比如 `8001:3000`。改右边会让映射指向一个没有进程监听的端口，容器看起来正常，实际不可用。判断依据是“右边由镜像决定，左边由你决定”。

④ **代价与取舍**：内外端口不一致会增加记忆负担，排查时要来回换算。之所以不把两边设成一样，是因为容器内的端口由应用配置决定，改它要改代码或改启动参数；宿主端口是稀缺资源，必须能自由调整。取舍的结果是接受换算成本，换取部署灵活性。

**【机制串联】**
`docker compose up` → 创建容器并应用端口映射 → 宿主 `8000` 的入站连接被 Docker 代理 → 转发到容器网络命名空间内的 `3000` → 容器内进程 accept → 响应沿原路返回。

**【场景延伸】**
- 容器内服务要访问另一个容器。答：用服务名加容器内端口，比如 `http://monitor-server:3000`，不要用宿主映射端口。
- 同一端口被两个项目占用。答：改宿主端口，两个项目各用各的，容器内端口保持不变。

**【追问】**
- 为什么容器内不能用宿主 IP 访问自己。答：可以，但依赖宿主网络配置，跨平台不稳定，正确做法是用服务名或 `host.docker.internal`。
- 端口映射会影响性能吗。答：有少量代理开销，量级在微秒级，对业务接口可以忽略，对高频内部调用建议走容器网络直连。

**【易错】** 看到 `8000:3000` 就以为应用要监听 `8000`。这个错误的表现是容器正常启动、日志无异常、连接被拒，排查时容易误判成应用没起来。

### 题目2：容器之间为什么用服务名访问，而不是 `localhost`

**【标准答案】**
> 因为每个容器有独立的网络命名空间，`localhost` 指向容器自己。服务名由 Docker 内建 DNS 解析成容器 IP，是容器间通信的稳定地址。

① **网络命名空间隔离**：容器有自己的 loopback 设备，`127.0.0.1` 只覆盖本容器。数据库在另一个容器里，用 `localhost` 永远连不到，报 `ECONNREFUSED`。

② **服务名即主机名**：Compose 会为每个服务在自定义网络里注册 DNS 记录，`monitor-clickhouse` 解析成对应容器的 IP。这个解析只在同一个网络内有效，服务没加入该网络就解析失败。

③ **IP 不稳定，名字稳定**：容器重启后 IP 会变，写死 IP 的配置必然失效。服务名由编排维护，重启后仍然指向正确的容器，这是用名字而不是 IP 的根本理由。

④ **代价与取舍**：用服务名意味着配置与编排绑定，把服务名写进代码后，本地不用 Docker 跑就跑不起来。解法是把地址抽成环境变量，本地开发注入 `localhost:端口`，容器内注入服务名，代码只读环境变量。之所以不统一用 `host.docker.internal`，是因为它在 Linux 上默认不可用，跨平台一致性差。

**【机制串联】**
`up` 创建自定义网络 → 每个服务加入并注册 DNS 名 → 容器内发起请求 → Docker 内建 DNS 把服务名解析成容器 IP → 请求直达目标容器的容器内端口 → 不经过宿主端口映射。

**【场景延伸】**
- 服务间调用偶发解析失败。答：检查两个服务是否在同一个 `networks` 下，跨网络的服务名不可见。
- 本地不用 Docker，直接跑 Node。答：连接串改成 `localhost:映射端口`，通过环境变量切换，不要改代码。

**【追问】**
- 服务名可以用下划线吗。答：不建议，DNS 主机名规范只保证字母数字与连字符，下划线在部分解析器上会失败。
- 容器重启后连接池里的旧连接怎么办。答：连接池要能感知断连并重建，否则会持续报错，这是应用侧必须处理的问题。

**【易错】** 在容器内用宿主映射端口访问另一个容器。这条路绕了一圈回到宿主再转发，能通但多一跳，且宿主防火墙一改就断。

### 题目3：数据库容器为什么必须挂载数据卷

**【标准答案】**
> 因为容器的可写层随容器删除而消失。挂载数据卷把数据落到容器之外，容器重建后数据仍在，这也是备份与迁移的前提。

① **容器层的生命周期**：容器的可写层与容器同生共死，`docker rm` 之后数据不可恢复。数据库的数据文件写在可写层里，等于每次重建都清库。这个行为不是 bug，是容器“不可变基础设施”的设计。

② **两种挂载的差异**：绑定挂载把宿主目录映射进容器，路径可见、易备份，但依赖宿主文件系统；具名卷由 Docker 管理，跨平台一致、支持卷驱动，但路径不直观。数据库在生产上通常用具名卷或云盘，开发环境用绑定挂载更方便看数据。

③ **备份的实现**：绑定挂载可以直接 `tar` 目录做冷备；具名卷要先进容器导出，或者用支持快照的卷驱动。本项目的做法是把数据目录映射到项目下，再挂一个定时任务同步到对象存储，两小时一次，这是开发环境够用、生产不够的方案。

④ **代价与取舍**：挂卷会带来 IO 性能损失，绑定挂载在 Windows 与 macOS 上尤其明显，因为要经过文件系统转换层。之所以仍然必须挂，是因为数据丢失的代价远大于性能损失。折中方案是把中间件的数据卷放在宿主原生文件系统路径下，不要放在网络盘或虚拟机的共享目录里。

**【机制串联】**
`up` 创建容器 → 按 `volumes` 把宿主路径或具名卷挂到容器内路径 → 数据库把数据文件写到这个挂载点 → 容器删除，挂载点外的数据保留 → 新容器挂同一个卷，数据恢复。

**【场景延伸】**
- 执行了 `down -v` 之后数据没了。答：`-v` 会删除具名卷，这是设计行为，恢复只能靠备份，所以生产环境禁用这个参数。
- 换机器迁移数据。答：绑定挂载直接复制目录；具名卷用 `docker run --volumes-from` 挂载后打包，或者用数据库自带的导出工具。

**【追问】**
- 为什么不能把数据目录挂在容器的可写层里再用 `commit` 保存。答：`commit` 生成的是镜像，体积巨大且无法增量备份，每次都要全量，不可维护。
- 数据卷会影响容器启动速度吗。答：首次挂载空目录时数据库要初始化，会比复用已有数据慢，这是正常现象。

**【易错】** 以为 `docker compose down` 会保留一切。它保留具名卷，但会删除容器与网络，绑定挂载的目录不受影响，可写层的数据全部丢失。

## 参考文档

**官方文档**

- Docker Compose 文件规范：https://docs.docker.com/compose/compose-file/
- Compose 的 ports 语法：https://docs.docker.com/compose/compose-file/05-services/#ports
- Compose 的 volumes 语法：https://docs.docker.com/compose/compose-file/05-services/#volumes
- Compose 的 networks 语法：https://docs.docker.com/compose/compose-file/06-networks/
- Docker 数据卷说明：https://docs.docker.com/storage/volumes/

**镜像与中间件**

- Bitnami PostgreSQL 镜像文档：https://hub.docker.com/r/bitnami/postgresql
- Bitnami ClickHouse 镜像文档：https://hub.docker.com/r/bitnami/clickhouse
- Bitnami Kafka 镜像文档：https://hub.docker.com/r/bitnami/kafka
- Kafka 的 listeners 配置说明：https://kafka.apache.org/documentation/#brokerconfigs_listeners

**健康检查与运维**

- Compose 的 healthcheck：https://docs.docker.com/compose/compose-file/05-services/#healthcheck
- `pg_isready` 用法：https://www.postgresql.org/docs/current/app-pg-isready.html

## 总结

Docker Compose 在监控平台里的作用，是把七个容器的依赖关系、端口、网络、数据落点固化成一份可重复执行的配置。

三条最容易出错的规则。端口映射的方向是左宿主右容器，冲突时只改左边，改右边等于映射到一个没人监听的端口。容器之间用服务名互访，`localhost` 在容器里只指向自己。数据库必须挂卷，`down -v` 会删掉具名卷。

两个提升可靠性的做法。中间件配 `healthcheck`，需要排队时用 `depends_on` 的长语法 `condition: service_healthy` 等它就绪；只写 `depends_on` 短语法则只等容器启动，不等服务可用。把 `docker compose` 命令封进 `package.json`，让启动方式成为团队约定而不是口口相传的经验。

最后要清楚这套编排的定位：它服务于开发环境，让新人半小时跑起来。生产需要的是云托管中间件、私有网络、密钥管理与快照备份，把开发编排直接搬上去，省下的时间会在故障排查时成倍还回去。
