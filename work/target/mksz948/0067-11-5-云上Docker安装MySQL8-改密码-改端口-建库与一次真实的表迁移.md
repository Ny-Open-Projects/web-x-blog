---
disableNunjucks: true
title: "云上Docker安装MySQL8：改密码、改端口、建库与一次真实的表迁移"
date: 2026-11-23 11:12:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 云上Docker安装MySQL8：改密码、改端口、建库与一次真实的表迁移

Docker 就位，第一位中间件住客是 MySQL 8：第 10 章 MCP 工具增删改查用的那张 product 表，接下来要住进云服务器。本节把 3-4 节的本地安装流程升级为**面向公网的安全形态**：目录规划、密码绝不许用 root、端口从 3306 改成 5506、安全组精确放行，最后完成数据库创建与**数据表迁移**。文末是本机 mysql:8.0 容器按课程参数（5506 端口、非常规密码）的完整实测：建库语句、迁移后的行、字符集变量、以及一次「错误密码被拒」的负向证据。

## 一、目录规划：四个挂载点，数据与配置留在容器外

容器里的数据默认随容器生死，`docker rm` 一删，数据库就没了。所以 MySQL 容器必须把关键目录**挂载到宿主机**。课程先在宿主机建好目录骨架：

```bash
mkdir -p /home/docker/mysql9
cd /home/docker/mysql9
mkdir log data config mysql-files
```

四个目录的分工：`data` 存数据文件（最重要，容器删了数据还在）、`config` 放自定义配置（my.cnf）、`log` 收日志、`mysql-files` 是 MySQL 8 的 secure_file_priv 默认目录（文件导入导出的白名单区）。这套骨架在 docker run 时通过 `-v` 逐一映射进容器，形成「容器无状态、宿主机有数据」的部署形态。config 目录除了当挂载点，还可以放一份自定义 my.cnf（character-set-server=utf8mb4、时区等），把服务端参数固化在配置文件里，不依赖建库时逐个手选。课程把这套参数整理成文档（第 10-4 节配套文档），把其中的本地路径替换成 `/home/docker/mysql9` 即可复用。

## 二、安全三改：密码、端口、安全组

面向公网的数据库和本机开发库是两种生物，课程给的三条改法每条都有血泪背景：

**改密码：绝对不要用 root 当密码。** 课程原话式的警告：云服务器上 MySQL 密码用 root，「过个小半天或两三小时就会被攻破」。公网扫描器 7x24 小时对 3306 端口做弱口令爆破，root/root 是字典第一个组合，被拿下后轻则数据被清，重则被植入勒索病毒。把 `MYSQL_ROOT_PASSWORD` 设成强密码（大小写+数字+下划线），并且别把它明文提交进代码仓库，课程示例也是用的一个足够长的拼音串。

**改端口：3306 换成 5506。** 默认端口同样是扫描器的首要目标，改成非标准端口（5506）能过滤掉绝大多数无脑扫描。宿主机端口 5506 映射容器内 3306：

```bash
docker pull mysql:8.0
docker run -d --name mysql9 \
  -p 5506:3306 \
  -v /home/docker/mysql9/log:/var/log/mysql \
  -v /home/docker/mysql9/data:/var/lib/mysql \
  -v /home/docker/mysql9/config:/etc/mysql/conf.d \
  -v /home/docker/mysql9/mysql-files:/var/lib/mysql-files \
  -e MYSQL_ROOT_PASSWORD=<你的强密码> \
  mysql:8.0
```

镜像约 800MB（拉取速度与 11-1 节配置的带宽直接相关），`docker ps` 看到 mysql9 运行即成功。如果 5506 在宿主机上已被别的进程占用，docker run 会直接报端口冲突，换一个高位端口（如 5516）再跑即可，安全组记得同步放行新端口。

**安全组放行 5506。** 容器跑起来了、端口也改了，但外部能不能进来，最后一级开关在**云安全组**：入站规则添加 TCP 5506。注意安全组里放行的必须是**宿主机端口**（5506），不是容器内的 3306：外部流量先过安全组，再由 Docker 的端口映射转进容器。

## 三、建库与表迁移：把本地的家搬上云

服务端就绪后是数据侧三步（Navicat 操作，SQL 视角如下）：

1. **新建连接**：host 填云服务器**公网 IP**、端口 5506、root + 强密码，「测试连接」通过即安装成功；
2. **新建数据库**：名字与本地一致（`springai-items-mcp`），字符集选 **utf8mb4**、排序规则选 **utf8mb4_unicode_ci**：与本地库完全一致，字符集不一致会在迁移时埋下乱码（3-5/10-1 节的教训在这里正式变成操作规程）；
3. **表迁移**：Navicat 里把本地库的表拖到云服务器库，选「结构和数据」，向导跑完即迁移完成。

另有一个版本相关的连接坑提前打个预防针：MySQL 8 的默认认证插件换成了 caching_sha2_password，很老的 JDBC 驱动会握手失败，报错时优先升级驱动或改用 mysql_native_password，而不是回头怀疑密码或安全组。按量计费服务器重启后公网 IP 还会变，Navicat 连接里的 host 要跟着更新，下一节 Redis 也躲不开这一点。

本机按课程参数做了全流程实测（mysql:8.0 一次性容器、宿主机端口 5506、密码非 root）。建库与确认（实测原文）：

```text
mysql> CREATE DATABASE `springai-items-mcp`
         DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
mysql> SHOW CREATE DATABASE `springai-items-mcp`;
CREATE DATABASE `springai-items-mcp` /*!40100 DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */
```

**迁移**：把第 10 章的 product 建表与数据脚本灌入（`mysql < init.sql` 等价于 Navicat 的「结构和数据」），随后验收（实测原文）：

```text
mysql> SHOW TABLES;
product

mysql> SELECT product_id, product_name, brand, price, status FROM product;
p-1001  无锡酱排骨  老三样  4500  1
p-1002  太湖翠竹    茶语    8800  1

mysql> SELECT COUNT(*) FROM product;
2
```

中文无乱码、行数一致，迁移闭环。顺带记一条高频排错：连接正常、库里却只有空表，多半是只建了库、没做「结构和数据」的表传输，回到第 3 步补一次即可。字符集变量再补一道保险（实测原文）：

```text
character_set_server: utf8mb4
collation_server: utf8mb4_0900_ai_ci
```

**负向证据**：用弱密码 root 尝试登录（实测原文）：

```text
ERROR 1045 (28000): Access denied for user 'root'@'localhost' (using password: YES)
```

强密码真实生效，第二改的意义得到验证。

## 四、一图收束：从公网请求到容器内 3306

```mermaid
flowchart LR
    A[Navicat 公网IP 5506] --> B[安全组 放行 TCP 5506]
    B --> C[宿主机 5506]
    C -->|Docker 端口映射| D[容器内 3306 mysqld]
    E[宿主机 data config log 挂载] --> D
```

外部连接要连闯三关：安全组（云层防火墙）→ 宿主机端口映射 → 容器内 MySQL。任何一关没配，症状各不相同（timeout 多指向安全组，refused 多指向映射或服务），11-2 节的三态判断法在这里直接复用。

## 小结

- 四目录挂载（log/data/config/mysql-files）让数据脱离容器生命周期，容器可删、数据可留。
- 云上三改是安全规程不是建议：强密码（root/root 几小时内会被爆破）、非默认端口（3306→5506）、安全组精确放行宿主机端口。
- 迁移三步：Navicat 连公网 IP:5506 → 同名建库 utf8mb4_unicode_ci → 表「结构和数据」搬运；实测迁移后 2 行数据、中文正常。
- 字符集两侧一致是迁移不乱码的前提；错误密码返回 ERROR 1045，证明强密码生效。
- 后续 MCP 服务的 application.yml 里，数据库连接串要改成 公网IP:5506 + 强密码；下一节继续装 Redis Stack。
