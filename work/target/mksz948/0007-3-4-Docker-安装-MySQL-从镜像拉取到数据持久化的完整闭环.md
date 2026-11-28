---
disableNunjucks: true
title: "Docker 安装 MySQL：从镜像拉取到数据持久化的完整闭环"
date: 2026-11-23 09:12:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Docker 安装 MySQL：从镜像拉取到数据持久化的完整闭环

项目数据库选定了 MySQL，但这次不去做传统意义上的「安装」，不跑安装向导、不在系统里留一堆配置文件，而是用 Docker 把数据库当成一个「随用随取的进程」。这一课把完整流程走一遍：拉镜像、建挂载目录、启动容器、验证服务，最后回答一个关键问题：容器被删除时，数据怎么办？读完这篇，你不仅能照着命令装好 MySQL，还能理解卷挂载和端口映射这两个 Docker 最核心的机制。

## 为什么用 Docker 装数据库

传统方式装 MySQL，装完就「长」在系统里：卸载残留注册表和服务项，换版本要重装，本机多实例还会抢 3306 端口。Docker 的思路完全不同：每个 MySQL 都是一个隔离的容器，版本就是镜像的 tag，删掉容器系统立刻干净，配置全部写在启动命令里、可复现。再加上 Docker Desktop（官网 docker.com 下载，口号是 develop faster, run anywhere）提供图形界面，macOS、Windows、Linux 都能装，容器状态、日志、资源占用一目了然。

镜像从 Docker Hub（hub.docker.com）获取。搜索 mysql，认准官方仓库，进入 tag 页挑选版本：课程文档使用 `mysql:9.3.0`（文章标题沿用课程章节名「MySQL8」，命令本身只差一个 tag，本机实测用的就是 `mysql:8.0`）。下载前留意页面的平台支持，`linux/amd64` 与 `linux/arm64` 都在列，Apple 芯片的 Mac 也能跑。

## 第一步：拉取镜像并核对

```bash
docker pull mysql:9.3.0
```

下载耗时取决于网络，国内环境连 Docker Hub 不畅时需要配置镜像加速或代理，这一步失败通常不是命令的问题。下载完成用 `docker images` 核对，或在 Docker Desktop 的 Images 标签页里直接看到 `mysql` 9.3.0 的条目。

## 第二步：四个挂载目录，让数据离开容器

这里要先想清楚一个反直觉的事实：**容器是随时可删的，但数据库的数据不能随时丢**。容器内的文件系统跟着容器生死，容器一删，里面写入的数据全部蒸发。解法是卷挂载（volume mount）：把宿主机的目录「借」给容器用，容器把数据写到挂载目录里，实际落盘在宿主机。课程文档在宿主机建了四个目录（macOS 示例路径）：

```bash
mkdir /Volumes/lee/docker/mysql9.3.0/log -p
mkdir /Volumes/lee/docker/mysql9.3.0/data -p
mkdir /Volumes/lee/docker/mysql9.3.0/conf -p
mkdir /Volumes/lee/docker/mysql9.3.0/mysql-files -p
```

```mermaid
flowchart LR
    subgraph Host["宿主机目录"]
        L["log 目录"]
        D["data 目录"]
        C["conf 目录"]
        F["mysql-files 目录"]
    end
    subgraph Ctr["MySQL 容器"]
        L2["/var/log/mysql"]
        D2["/var/lib/mysql"]
        C2["/etc/mysql/conf.d"]
        F2["/var/lib/mysql-files"]
    end
    L -- "卷挂载" --> L2
    D -- "卷挂载" --> D2
    C -- "卷挂载" --> C2
    F -- "卷挂载" --> F2
```

四个目录各司其职：`data` 对应容器内的 `/var/lib/mysql`，是数据文件本体，**这是持久化的命脉**；`log` 收日志；`conf` 挂自定义配置（容器启动时自动加载）；`mysql-files` 是 MySQL 官方镜像约定的安全文件目录。目录务必保持为空，让 MySQL 自己初始化。

## 第三步：docker run 全参数拆解

启动命令来自课程配套文档（来源：SpringAI-MCP-RAG-Dev/课程文件/02. 第二章/Docker安装MySQL8.md）：

```bash
docker run -p 5506:3306 --name mysql9-imooc \
-v /Volumes/lee/docker/mysql9.3.0/log:/var/log/mysql \
-v /Volumes/lee/docker/mysql9.3.0/data:/var/lib/mysql \
-v /Volumes/lee/docker/mysql9.3.0/conf:/etc/mysql/conf.d \
-v /Volumes/lee/docker/mysql9.3.0/mysql-files:/var/lib/mysql-files \
-e MYSQL_ROOT_PASSWORD=root \
-d mysql:9.3.0 \
--character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

逐段拆开看：

- **`-p 5506:3306`**：端口映射，格式是「宿主机端口:容器端口」。MySQL 在容器里固定监听 3306，宿主机用哪个端口由你定，课程作者本机已有多个 MySQL 实例，于是映射到 5506 避免冲突；只有一个实例时写 `3306:3306` 保持默认即可。
- **`--name mysql9-imooc`**：给容器起名，后续 `start/stop/restart` 全靠这个名字。
- **四个 `-v`**：把第二步的目录逐一挂进容器。
- **`-e MYSQL_ROOT_PASSWORD=root`**：`-e` 设置环境变量，这里是 root 密码，正式环境务必换成强密码。镜像还支持其他初始化变量，如演示中出现过的 `MYSQL_DATABASE=imooc`（自动建库）、`MYSQL_USER` 与 `MYSQL_PASSWORD`（自动建普通用户），再如 `TZ=Asia/Shanghai`，把容器时区对齐到东八区，否则 `CURRENT_TIMESTAMP` 生成的时间可能差 8 个小时。
- **`-d`**：后台运行，命令返回一串容器 ID 即启动成功。
- **`--character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci`**：服务器级字符集与排序规则。中文项目必须 utf8mb4，它才是完整的四字节 UTF-8，能存表情符号等字符。

参数一长串容易敲错，把参数固化到 docker-compose.yml 里也是常见做法（配合 `restart: unless-stopped` 还能让容器随宿主机开机自动拉起）；课程为了讲清每个参数的含义，选择把它们逐项写在命令里。

## 第四步：验证与日常管理

启动后先看状态。本机按文档同样结构实测（tag 换为本地已有的 `mysql:8.0`，端口映射改用 25306 避开占用），`docker ps` 的真实输出：

```text
mksz948_mysql_3_4  mysql:8.0  33060/tcp, 0.0.0.0:25306->3306/tcp  Up Less than a second
```

`0.0.0.0:25306->3306/tcp` 就是端口映射的落地结果。再进容器验证字符集参数是否生效：

```bash
docker exec -it mksz948_mysql_3_4 mysql -uroot -proot -e "SHOW VARIABLES LIKE 'character_set_server';"
```

```text
+----------------------+---------+
| Variable_name        | Value   |
+----------------------+---------+
| character_set_server | utf8mb4 |
+----------------------+---------+
```

日常管理三条命令记住即可，注意操作对象是**容器名**：`docker start mysql9-imooc` 启动、`docker stop mysql9-imooc` 停止、`docker restart mysql9-imooc` 重启。容器启动失败时，Docker Desktop 的 Logs 标签（或 `docker logs <名字>`）里能看到真实的报错信息——排查入口永远是日志。

## 实测：容器删了，数据还在

卷挂载的价值值得用实验证明。流程：在容器里建库建表插入一条数据 → 删除容器（数据目录保留）→ 用**同一个 data 目录**再启动一个全新容器 → 查询数据。以下是本机真实输出：

```sql
-- 容器 A 中执行
CREATE DATABASE IF NOT EXISTS imooc CHARACTER SET utf8mb4;
USE imooc;
CREATE TABLE product (product_id varchar(64) NOT NULL PRIMARY KEY,
                      product_name varchar(100) NOT NULL, price int NOT NULL);
INSERT INTO product VALUES ('1', 'demo-shoe', 39900);
SELECT product_id, product_name, price FROM product;
```

```text
+------------+--------------+-------+
| product_id | product_name | price |
+------------+--------------+-------+
| 1          | demo-shoe    | 39900 |
+------------+--------------+-------+
```

`docker rm -f` 删掉容器 A，用相同挂载参数启动容器 B（对容器而言是全新的 MySQL），再次查询：

```text
+------------+--------------+-------+
| product_id | product_name | price |
+------------+--------------+-------+
| 1          | demo-shoe    | 39900 |
+------------+--------------+-------+
+----------------------+---------+
| Variable_name        | Value   |
+----------------------+---------+
| character_set_server | utf8mb4 |
+----------------------+---------+
```

数据完整，字符集配置也随 conf 与命令参数保留。反过来想：如果当初没挂载 data 目录，容器 B 里将是一个空库——这就是「挂载目录」这一步绝不能省的原因。测试容器已清理，不占用宿主机资源。

## 小结

- Docker 装数据库的本质：版本即镜像 tag、配置即启动参数、容器即一次性进程；Docker Hub 上认准官方镜像并核对平台架构。
- 四个挂载目录中 `data:/var/lib/mysql` 是持久化命脉；容器可随时删，挂载在宿主机的数据不丢（已实测验证）。
- `-p 宿主端口:容器端口` 解决多实例并存；`-e` 环境变量完成密码与初始化建库建用户；utf8mb4 字符集参数对中文项目是必选项。
- 验证三板斧：`docker ps` 看状态与映射、`docker exec ... mysql` 进库验证、`docker logs` 排错。
- 日常管理 `start/stop/restart` 都以容器名为对象，启动命令里的 `--name` 起得越规范越好。
