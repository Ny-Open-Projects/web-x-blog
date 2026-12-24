---
disableNunjucks: true
title: "发布项目-SpringBoot3打包发布：jar 上传、nohup 与日志重定向实测"
date: 2026-11-23 11:20:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 发布项目-SpringBoot3打包发布：jar 上传、nohup 与日志重定向实测

配置就绪，现在把两个 Spring Boot 工程（MCP client 与 MCP server）真正变成云服务器上跑着的进程。本节是「发布」的动作课：加打包插件、`clean install` 出 fat jar、SFTP 上传、`nohup java -jar` 后台运行、`> app.log 2>&1` 重定向、`lsof -i:端口` 验进程、安全组放行后用浏览器从公网验收 SSE 接口。文末附一次容器内对 nohup + 重定向语义的完整实测：`nohup`、`>`、`2>&1`、`&` 四个符号各自的作用全部落到真实输出上。

## 一、打包：spring-boot-maven-plugin 与 fat jar

两个模块的 pom 各自补上打包插件（来源：课程 `mcp-client` / `mcp-server` 的 `pom.xml`）：

```xml
<build>
    <plugins>
        <plugin>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-maven-plugin</artifactId>
        </plugin>
    </plugins>
</build>
```

这个插件的作用是把工程打成 **fat jar（胖包）**：所有依赖坐标全部打进同一个 jar 里，服务器上不需要 Maven、不需要装依赖，`java -jar` 一条命令就是完整应用。课程 pom 里还给 build 配了 `<finalName>`（如 `mcp-client`），产物名直接用这个值，不配则默认取工程名。执行顺序是先 `clean` 清掉旧产物、再 `install` 全量打包；多模块工程建议先刷新依赖坐标再打包，第一次没成功可以多试几次。产物在 `target/` 目录，IDEA 默认把 target 排除显示，在 Project Structure 里取消排除才能看到。课程两个包的体积：client 约 **102MB**、server 约 **63MB**，体积差就是依赖差（client 背着 Spring AI、向量库、搜索等全家桶）。本节验证工程的实测产物（真实输出）：`-rw-r--r-- 20M ... /app.jar`，瘦一些，但「一个 jar = 整个应用」的形态完全一致。

## 二、上传与落位：/home/software/jars

Electerm 的 SFTP 面板里，在服务器的 `/home/software` 下新建 `jars` 目录，把两个 jar 拖上去。上传速度由 11-1 节配置的带宽决定，102MB 级的包在 10Mbps 峰值下要一两分钟，网速慢就耐心等。落位后的服务器目录形态：

```text
/home/software/jars/
├── mcp-client.jar    # 102MB，对外服务（9090）
└── mcp-server.jar    # 63MB，MCP 工具提供方（8888）
```

## 三、核心命令：nohup java -jar ... > log 2>&1 & 的四个符号

直接 `java -jar` 启动有一个致命问题：**进程绑在当前终端上**，SSH 一断开（或本机假死、命令行关闭），应用就死了。课程给出的标准解法是这条命令：

```bash
nohup java -jar mcp-server.jar > my-server.log 2>&1 &
nohup java -jar mcp-client.jar > my-client.log 2>&1 &
```

四个组成部分逐个拆开：

| 片段 | 作用 | 说人话 |
|---|---|---|
| `nohup` | no hang up，不挂断 | 终端关闭也不杀进程，应用在后台持续运行 |
| `> my-server.log` | 标准输出重定向 | 控制台打印的内容（Spring Boot 日志）全部写进这个文件 |
| `2>&1` | 标准错误(2)并入标准输出(1) | 报错信息也汇进同一个日志，不散落丢档 |
| `&` | 后台执行 | 命令立即返回，终端可以继续敲别的事 |

文件描述符 1 是标准输出、2 是标准错误，`2>&1` 的方向是「把 2 指到 1 已经指向的那个文件」，**顺序不能写反**（`1>&2` 会把两个都导到 stderr 的老位置）。日志文件与本地 IDEA 控制台的内容完全一致，`tail -f my-server.log` 就是云上的「控制台」。

## 四、验收：进程、日志、公网 HTTP 三连

启动后三步验收。**看进程**：`lsof -i:9090` 与 `lsof -i:8888` 能看到 java 进程与端口的绑定（课程实录里命令行回显了进程号，即启动成功）。**看日志**：打开 my-server.log，从 Spring 横幅到 「Started Application」 一应俱全，与本地无差。**从公网打**：先去安全组放行 8888 与 9090 两条 TCP 规则，然后浏览器直接访问公网 IP：

- `http://公网IP:8888/sse` → 浏览器里能看到 SSE 的响应内容，MCP server 的 SSE 端点活着；
- `http://公网IP:9090/hello` → 返回 Hello World，client 基础接口通了；
- `http://公网IP:9090/chatMessage?msg=你是谁` → 流式消息一条条到达，大模型链路也通了。

到这里**后端发布完成**（前端在 11-11 节上线后再做完整联调）。整条链路一图收束：

```mermaid
flowchart LR
    A[clean install 出 fat jar] --> B[SFTP 上传 home software jars]
    B --> C[nohup java -jar 后台运行]
    C --> D[大于 log 2>&1 收日志]
    D --> E[lsof -i 验进程]
    E --> F[安全组放行 8888 9090]
    F --> G[浏览器公网验收 sse hello chatMessage]
```

## 五、实测：容器内复刻 nohup 部署全流程

本机在 Linux 容器里按课程动作原样复刻（app.jar 为真实 Spring Boot 3.5.0 应用），实测原文：

```text
$ ls -lh /app.jar
-rw-r--r-- 1 root root 20M ... /app.jar

$ nohup java -jar /app.jar > /app.log 2>&1 &
$ (等待 22 秒)
$ wc -l /app.log
19 /app.log
$ grep -E 'Started Application|Tomcat started|profile is active' /app.log
... The following 1 profile is active: "dev"
... Tomcat started on port 8080 (http) with context path '/'
... Started Application in 3.606 seconds (process running for 4.327)
```

四个符号的行为全部落在证据上：命令立即返回（`&` 生效，外层脚本继续往下跑）、/app.log 生成且写入了完整启动日志（`>` 与 `2>&1` 生效）、应用在终端之外活着并最终 Started Application（nohup 生效）。

**进程与端口的硬证据**。趁应用活着，`ps aux | grep java` 的真实输出：

```text
root    1  0.1  ... sh -c sleep 1; nohup java -jar /app.jar > /app.log 2>&1 & ...
root    8 65.8  ... java -jar /app.jar
```

`java -jar` 是独立进程（PID 8），父进程是 PID 1 的 shell，nohup 之后的进程已经「过继」给了 init，这就是终端关闭它也不死的原因。端口监听在 `/proc/net/tcp` 里同样有实锤：`00000000:1F90` 即 0.0.0.0:8080（1F90 是 8080 的十六进制）处于 LISTEN 状态。日常验收时 `lsof -i:8080` 的输出本质就是这两条信息的合体：进程号 + 端口绑定。收尾时 `kill %1`（作业号）或 `kill <PID>` 即可停掉应用；注意 nohup 后台进程不会响应 Ctrl+C，因为终端已经不「拥有」它了。

## 六、nohup 的边界：重启不会复活， systemd 才是终态

nohup 解决的是「SSH 断开进程不死」，但有一个必须认清的边界：服务器重启后，**nohup 启动的进程不会自己回来**。11-4 节给 Docker 配过 `systemctl enable`（开机自启），裸跑的 jar 想获得同等待遇，标准做法是注册一个 systemd 服务。最小可用的 unit 模板（`/etc/systemd/system/mcp-server.service`）：

```ini
[Unit]
Description=MCP Server (Spring Boot)
After=network.target docker.service

[Service]
User=root
ExecStart=/usr/java/jdk-21.0.2/bin/java -jar /home/software/jars/mcp-server.jar
SuccessExitStatus=143
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

四行关键配置：`After` 保证网络就绪后再启动；`ExecStart` 写 JDK 绝对路径（systemd 不继承 /etc/profile 的环境变量，JAVA_HOME 帮不到它）；`SuccessExitStatus=143` 把 SIGTERM 退出的 143 码视为正常（Spring Boot 优雅停机）；`Restart=on-failure` 让异常退出自动拉起。之后 `systemctl daemon-reload && systemctl enable --now mcp-server` 即完成「常驻 + 自启 + 崩溃自愈」三件套。对照 Docker 路线，`--restart always` 的容器在重启后自动回归是框架内建行为，这也解释了为什么 11-7 节给 SearXNG 配了 `--restart always`：**部署的终态管理（自启、重启、日志）在容器体系里是默认送的，裸 jar 则要靠 systemd 自己拼**。本节的 nohup 方案适合演示与过渡，生产建议二选一：systemd 托管裸 jar，或干脆 jar 也容器化。

日志同样有边界：`nohup > app.log` 的文件会**无限增长**，跑上几个月能吃满磁盘。轻量解法是让 Spring Boot 自带按天滚动（`logging.file.name` + `logging.logback.rollingpolicy`），或用 logrotate 按大小切割，磁盘告警之前先想好这一步。

## 小结

- spring-boot-maven-plugin 打 fat jar：依赖全进包，服务器零依赖运行；clean install 两连，产物在 target（IDEA 需取消排除才可见）。
- 上传落位 /home/software/jars；102MB/63MB 的体积差反映 client/server 的依赖差。
- `nohup java -jar x.jar > x.log 2>&1 &` 四符号各司其职：不挂断、重定向、合并错误流、后台执行；顺序写反会丢日志。
- 进程级实锤：ps 里 java 是过继给 init 的独立进程，/proc/net/tcp 可见 0.0.0.0:8080 LISTEN；lsof -i 是两者的人话版。
- nohup 不扛服务器重启：生产用 systemd unit（After/ExecStart 绝对路径/Restart=on-failure）或容器 --restart always；nohup 日志无限增长要配滚动切割。
- 验收三连：lsof -i:端口 看进程、tail 日志看启动、安全组放行后浏览器公网打 /sse、/hello、/chatMessage。
