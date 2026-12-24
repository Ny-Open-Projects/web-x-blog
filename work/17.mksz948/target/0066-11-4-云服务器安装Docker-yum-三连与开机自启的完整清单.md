---
disableNunjucks: true
title: "云服务器安装Docker：yum 三连与开机自启的完整清单"
date: 2026-11-23 11:10:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 云服务器安装Docker：yum 三连与开机自启的完整清单

JDK 就位，接下来是这台服务器上最重的基建：**Docker**。本项目余下的住户（MySQL 8、Redis Stack、SearXNG，后续小节逐个落位）全部以容器方式安装，所以 Docker 装得稳不稳，决定后面每一步的顺滑度。云服务器是 Linux，安装走的是与本地 Docker Desktop 完全不同的**命令行路线**：卸载旧版 → 配置仓库 → 安装引擎三件套 → 启动并设置开机自启。命令清单以官方文档为准逐步给出，本机 Docker 24.0.2 的真实运行输出（版本、ps、images、info）作为形态参照一并提供。这类活在企业里常由运维承担，开发了解即可，但亲手走一遍的最大收益是排错时有据可依。

## 一、卸载旧版：干净机器的正确回答是 「no match」

CentOS 系统上如果预装过老版本 Docker（docker、docker-engine、docker.io），必须先卸载，否则新引擎装不干净：

```bash
yum remove docker docker-engine docker.io containerd runc
```

在纯净的云服务器上执行这条命令，预期输出是 **no match for ...**：找不到要卸载的包。这不是错误，恰恰证明这台机器没有历史包袱。课程实录里正是看到了这行输出才放心继续。官方文档的清单其实更长，docker-client、docker-common、docker-latest 等一串历史包名也在列，思路一致：机器上有什么就卸什么，全部 no match 就可以翻篇。

## 二、配置仓库：先装 yum-utils，再登记 Docker 官方源

Docker 引擎不在 CentOS 默认源里，要先装一个管理第三方源的小工具，再登记 Docker 的仓库地址：

```bash
yum install -y yum-utils
yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
```

第一条若已安装会回 **Nothing to do**（无需重装）；第二条把仓库定义写进 `/etc/yum.repos.d/docker-ce.repo`，输出里的 **saved to** 就是登记成功的标志。网络受限的环境可以把 URL 换成国内镜像站提供的 repo 地址（如阿里云的 docker-ce 镜像源），原理相同。另有一个时代背景级的坑值得提前知道：CentOS 8 已停止维护，系统自带的默认 yum 源随之失效，yum install 集体报错时先切换 Vault 归档源（或直接换用仍在线的系统镜像），再谈装 Docker。这里呼应 11-1 节的选区决策：香港地域服务器直连官方源毫无障碍；国内服务器则常配合镜像加速器使用。一个来自本机环境的真实佐证：`docker images` 的输出里能看到若干带加速器前缀的镜像名（真实原文）：

```text
docker.1ms.run/pgvector/pgvector:pg16 (456MB)
docker.m.daocloud.io/library/node:20-alpine (136MB)
```

镜像名里的前缀就是「从哪个加速源拉的」的痕迹，这正是国内环境拉取 Docker 资源的常规操作。

## 三、安装引擎三件套：docker-ce、docker-ce-cli、containerd.io

```bash
yum install docker-ce docker-ce-cli containerd.io
```

三个包各司其职：**docker-ce** 是社区版引擎本体，**docker-ce-cli** 是命令行客户端，**containerd.io** 是底层容器运行时（Docker 引擎之下真正管理容器生命周期的组件）。安装中确认 y 即可，包体积不小，带宽越快越省时；结束时的 **Complete!** 就是安装成功的标志。

## 四、启动与开机自启：systemctl 两连

装完不等于能用，先手动启动并验证版本：

```bash
systemctl start docker
docker -v
```

`docker -v` 输出版本号即引擎已运行（本机实测原文，形态一致）：

```text
Docker version 24.0.2, build cb74dfc
```

接着设置**开机自启**，这一步决定服务器重启后 Docker 是否还活着：

```bash
systemctl enable docker
```

课程用一次真实的重启做了闭环验证：`reboot` 重启 Linux → SSH 断开（disconnect）→ 重新连接（reconnect）→ 再敲 `docker -v` 依然正常输出。重启后引擎随系统自动拉起，说明 enable 生效。生产服务器上这一步近乎必配：谁也不希望机器一重启，数据库容器全消失。两条高频排错顺手记下：安装阶段报依赖错误，回头确认 yum-utils 是否已装、repo 是否 saved 成功；重启后 `docker -v` 没了输出，多半是漏了 enable 这条，补上再重启验证即可。

## 五、日常两条命令：ps 与 images

Docker 的日常高频命令就两条（课程原话：用得最多）：

```bash
docker ps       # 正在运行的容器
docker images   # 本地已有镜像
```

两个名词在此钉牢：镜像（image）是只读模板，容器（container）是镜像的运行实例，`docker run` 做的事就是从镜像起一个容器；ps 与 images 分别盯着这两个对象。本机环境的真实输出（实测原文，云服务器新机上这两条都是空列表）：

```text
$ docker ps
opsflow-mongo | Up 48 minutes (healthy)
opsflow-redis | Up 48 minutes (healthy)

$ docker images
postgres:16 (468MB)   mariadb:11 (337MB)   eclipse-temurin:21 (477MB)
maven:3.9-eclipse-temurin-21 (539MB)   mysql:8.0 (799MB)   node:20-alpine (136MB)
redis/redis-stack:latest (895MB)      searxng/searxng:latest (276MB)   ...
```

可以注意到本机镜像清单里恰好躺着本项目后续要用的全部角色：mysql:8.0、redis/redis-stack、searxng/searxng，容器化部署的便利就在于此，应用与中间件的交付形态完全一致。运行期诊断再补一条聚合命令（本机实测）：

```text
$ docker info --format "ServerVersion={{.ServerVersion}} Driver={{.Driver}}"
ServerVersion=24.0.2 Driver=overlay2
```

ServerVersion 是引擎版本，Driver（overlay2）是存储驱动，后者是绝大多数 Linux 发行版的默认值，无需改动。

## 六、重启 Docker：改配置后的标准动作

后续给 Docker 配置镜像加速器、修改 daemon 配置时，都需要重启引擎生效：

```bash
systemctl restart docker
```

与 `start` 的区别：restart 会先停掉运行中的引擎再拉起，**运行中的容器会随之中止**（除非配置了重启策略，部署章节能细讲），所以要挑无任务的时间点执行。另外，enable 只保证引擎本身自启，容器要不要跟着起来由各自的重启策略决定，这一点到 SearXNG 一节会实际用到。

整套安装命令的先后依赖如下：

```mermaid
flowchart LR
    A[yum remove 旧版 no match 即干净] --> B[yum install yum-utils]
    B --> C[yum-config-manager add-repo 登记 docker-ce repo]
    C --> D[yum install docker-ce cli containerd.io]
    D --> E[systemctl start docker]
    E --> F[systemctl enable docker 开机自启]
    F --> G[docker -v ps images 验收]
```

## 小结

- 云上安装是命令行路线：卸旧版（no match 即干净）→ yum-utils → add-repo → 三件套（docker-ce / docker-ce-cli / containerd.io）。
- systemctl start 拉起、enable 设开机自启；课程用 reboot 重连后 docker -v 依旧可用的实测证明自启生效。
- 日常两条腿：docker ps 看容器、docker images 看镜像；镜像名带加速器前缀是国内拉源的真实痕迹。
- 改 Docker 配置后 systemctl restart docker 生效，注意重启会连带中止运行中的容器。
- 本机参照环境：Docker 24.0.2，overlay2 存储驱动，镜像清单已备齐 mysql:8.0 / redis-stack / searxng，下一节开始在云服务器逐个落位。
