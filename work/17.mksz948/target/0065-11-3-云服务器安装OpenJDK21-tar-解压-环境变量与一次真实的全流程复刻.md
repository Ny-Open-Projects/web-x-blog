---
disableNunjucks: true
title: "云服务器安装OpenJDK21：tar 解压、环境变量与一次真实的全流程复刻"
date: 2026-11-23 11:08:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 云服务器安装OpenJDK21：tar 解压、环境变量与一次真实的全流程复刻

SSH 连上了，开始给这台裸机装「住客」，第一个入住的是 JDK 21：本项目 Spring Boot 3.5 的运行时依赖。本节走完一次标准的 Linux JDK 安装：从 jdk.java.net 下载 GA 版、SFTP 上传、tar 解压、挪进统一目录、在 /etc/profile 配置 JAVA_HOME、source 生效并用 java -version 验收。文末是一次**容器内全流程复刻的实测记录**：195MB 的 GA 包真的下载、真的解压、真的跑出了 `openjdk version "21.0.2"`。

## 一、下载与前置检查：先看看机器上有没有旧住户

下载地址是 Oracle 主导的开放项目站点 **jdk.java.net**：进入后选 JDK 21 的 GA（General Availability，正式发布版）标签，按操作系统与架构选 **Linux / x64** 的 `tar.gz` 压缩包。架构别选错，11-1 节的 `uname -m` 在这里兑现价值，x86_64 对应 x64 包，ARM 机器对应 aarch64 包，混用直接「装不上」。

动手安装前还有一个课程强调的**前置检查**：部分云厂商镜像不是纯净的，可能自带老版本 JDK（甚至好几个）。残留的旧 JDK 会干扰后续的软链接与环境变量判断，先查再装：

```bash
java -version                 # 有输出说明已有 JDK 在 PATH 里
rpm -qa | grep -i jdk         # CentOS 系：列出已装的 JDK 包
dpkg -l | grep -i jdk         # Ubuntu/Debian 系：同上
```

查到就按发行版用 `yum remove` / `apt remove` 卸干净，再走下面的流程。

为什么要这么较真？残留的旧 JDK 不只是占点磁盘：系统里可能同时存在多个 `java` 可执行文件，PATH 里排在前面（或被 alternatives 软链接指向）的那个会赢得 `java` 命令的裁决权，结果就是你配好了 21、敲出来的却是 8 的版本号，这种「装了但没生效」的排查相当折磨人。另外，下载来源要认准 jdk.java.net 这类官方渠道（Adoptium 等知名发行版也可以），拿到包后顺手核对一下官方给出的 checksum 再上传：JDK 是整个项目的运行时地基，来路不明的第三方镜像包有植入后门的风险，这一步不值得省。

## 二、上传与目录规划：/usr/java 统一安置

下载好的 `openjdk-21.0.2_linux-x64_bin.tar.gz` 要传上服务器——这正是 11-2 节装 Electerm 的原因：SFTP 面板左侧本地、右侧服务器，把压缩包从本地拖到服务器的 `/home/software` 目录（课程习惯在此建一个 software 目录归档安装介质）。上传速度取决于 11-1 节配置的**带宽**，按流量计费时传大文件（195MB 级）也就是几毛钱流量费，10Mbps 峰值一两分钟即可传完。

接着在命令行里给 JDK 规划一个统一的家：

```bash
cd /home/software
mkdir -p /usr/java
```

`/usr/java` 是课程约定的 JDK 安置点：以后无论装 JDK 17、21 还是 25，解压后都挪进这里；要切换版本时改个名字或软链接即可，不用满机器找散落目录。

## 三、解压与就位：tar 一发入魂

压缩包是 `.tar.gz`（tar 打包 + gzip 压缩），解压与移动两步：

```bash
tar -zxvf openjdk-21.0.2_linux-x64_bin.tar.gz   # 释放出 jdk-21.0.2 目录
mv jdk-21.0.2 /usr/java/jdk-21.0.2              # 挪进统一目录
```

参数含义：`z` 处理 gzip、`x` 解包、`v` 显示过程、`f` 指定文件。完成后 `/usr/java/jdk-21.0.2/bin/java` 就是可执行入口，现在还不能在任意目录直接敲 `java`，因为它不在 PATH 里。

## 四、环境变量：/etc/profile 的两行与 vim 逃生通道

编辑 `/etc/profile`（系统级环境变量文件，登录时加载）：

```bash
vim /etc/profile
```

vim 的基本操作流程课程给了一段值得抄下来的**逃生指南**：进入文件后按 `G` 到末尾、按 `a` 进入插入模式开始追加；如果改错了，**先按 Esc 退回命令模式，再输入 `:q!` 回车，不保存强制退出**；确认无误后 `:wq` 保存退出。改系统文件前先记住这个后路，能救很多次手滑。万一手滑比后路快一步，错误内容已经 `:wq` 进去了也不要慌：重新进文件把出错的那几行删掉或注释掉再保存即可恢复，`/etc/profile` 只是普通配置文件，不存在改了就回不去一说；课程特别叮嘱的是别把这份文件改出语法错误后不管不问，否则下次登录 shell 会抱怨个不停。

在文件末尾追加（来源：课程第 10 章配套的环境变量模板，目录按实际解压名修改）：

```bash
export JAVA_HOME=/usr/java/jdk-21.0.2
export PATH=$JAVA_HOME/bin:$PATH
```

两行的分工：`JAVA_HOME` 供 Maven、Spring Boot 等程序引用 JDK 根目录；`PATH` 追加 `$JAVA_HOME/bin` 让 `java`、`javac` 在任意目录可用。把 JDK 根目录单拎成一个变量还有个实际好处：将来要升级到 JDK 25，把新版本解压进 `/usr/java` 后，只需把 `JAVA_HOME` 指向新目录（或者像课程建议的那样，在新旧版本目录之间维护一个软链接），`PATH` 一行都不用动，所有引用 `JAVA_HOME` 的程序自动跟着切换。课程模板里还有加载 `dt.jar`、`tools.jar` 的行，那是 JDK 8 时代的做法，JDK 21 只需要上面两行。保存后**必须刷新**才生效：

```bash
source /etc/profile
java -version
```

`source` 让当前 shell 重新读取配置文件（新开 SSH 会话也会自动加载），看到版本号即验收通过。补充一点原理：`/etc/profile` 是登录 shell 的全局配置，每次 SSH 登录时自动读取一次；`source` 是在当前会话里手动重读它，省去断开重连的折腾。改完忘了 source，则是「明明配对了却迟迟不生效」的头号原因，敲完 `:wq` 记得跟一句 `source`，流程才算闭合。

## 五、实测：一次真实的全流程复刻

为了给这套流程盖章，本机在 Linux 容器里按课程步骤原样跑了一遍（容器即一台干净的 Linux）：下载 GA 包 → 解压 → mv → 用安装路径直接执行。实测输出（真实原文）：

```text
$ ls -lh jdk.tar.gz
-rw-r--r-- 1 root root 195M ... jdk.tar.gz

$ /usr/java/jdk-21.0.2/bin/java -version
openjdk version "21.0.2" 2024-01-16
OpenJDK Runtime Environment (build 21.0.2+13-58)
OpenJDK 64-Bit Server VM (build 21.0.2+13-58, mixed mode, sharing)
```

环境变量生效后的形态（取自本机另一个 JDK21 环境，实测原文）：

```text
$ echo $JAVA_HOME
/opt/java/openjdk
$ which java
/opt/java/openjdk/bin/java
$ javac -version
javac 21.0.13
```

`which java` 返回的路径与 `JAVA_HOME` 同根——这就是「环境变量配对了」的可验证特征；如果 `which java` 指向别的目录（比如系统残留的 `/usr/bin/java`），说明 PATH 顺序还没理顺，回到 /etc/profile 检查。

整个安装流程的依赖关系如下：

```mermaid
flowchart LR
    A[jdk.java.net 下载 GA 包] --> B[SFTP 上传到 home software]
    B --> C[tar -zxvf 解压]
    C --> D[mv 到 usr java]
    D --> E[etc profile 配 JAVA_HOME 与 PATH]
    E --> F[source 生效]
    F --> G[java -version 验收]
```

## 小结

- 下载认准 jdk.java.net 的 GA 版本，架构（x64/aarch64）必须与 `uname -m` 一致；安装前先 `rpm -qa | grep jdk` / `dpkg -l | grep jdk` 排查残留。
- 标准流程五步：上传 → tar -zxvf → mv 到 /usr/java → /etc/profile 写 JAVA_HOME 与 PATH → source 生效。
- JDK 21 不再需要 dt.jar/tools.jar，两行环境变量足矣；vim 逃生口令 `:q!`（不保存退出）与 `:wq`（保存退出）务必先记后改。
- 验收特征：`java -version` 显示 21.x，且 `which java` 与 JAVA_HOME 同根；实测全流程产出 `openjdk version "21.0.2"`。
- 这台机器下一批住户是 Docker 与各中间件——环境的地基打好了。
