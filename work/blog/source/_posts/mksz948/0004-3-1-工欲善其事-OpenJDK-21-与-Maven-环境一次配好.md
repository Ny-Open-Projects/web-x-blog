---
disableNunjucks: true
title: "工欲善其事：OpenJDK 21 与 Maven 环境一次配好"
date: 2026-11-23 09:06:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 工欲善其事：OpenJDK 21 与 Maven 环境一次配好

整个课程项目建立在 OpenJDK 21 + Maven 之上，这一课解决「环境从哪来、怎么装、怎么验证」三件事。读完这篇，你会明白为什么偏偏选 21 而不是更新的 23、Oracle JDK 和 OpenJDK 该用哪个，以及 JAVA_HOME、PATH 这两个环境变量到底在系统里扮演什么角色。配环境不是背步骤，懂了机制，任何一台新机器你都能五分钟配好。

## 版本怎么选：LTS、GA 与 OpenJDK

先回答第一个问题：不选最新的 JDK 23，选 JDK 21，原因是 **LTS（Long-Term Support，长期支持版本）**。JDK 每半年发一个新版本，但多数是「尝鲜版」，只有 LTS 版本会获得长期维护，是企业项目的默认选择。背后的账不难算：非 LTS 版本的支持期只有半年，下一个版本一发布就没人维护了；而企业升级一次 JDK，回归测试、依赖适配的成本都不小，没人愿意半年追一次新。于是整个生态（IDE、构建工具、第三方库、Docker 基础镜像）都围绕 LTS 打磨，选 LTS 本质上是在选「最多人帮你踩过坑」的版本。下载页面里带 **GA（General Availability，正式发布）**标识的版本才是推荐目标，开发中要认准这两个标签；反过来，标着 ea（Early Access）的是早期预览版，留给尝鲜新特性的人，学习和生产都别碰。

第二个问题是发行版：装 Oracle JDK 还是 OpenJDK？两者关系可以这么理解：JDK 是规范，OpenJDK 是免费的参考实现，Oracle JDK 是 Oracle 基于它构建的商业发行版。Oracle JDK 此前部分版本对商用收费，而 OpenJDK 完全免费，也是美国大量公司在生产环境的选择。课程采用 OpenJDK，对个人学习和企业落地都更稳妥。

## 下载安装：按系统选对包

下载入口认准两类：openjdk.org，以及 Adoptium 维护的 Eclipse Temurin（社区发行版，免费可商用、更新及时，本课后面的验证输出就来自 Temurin 21）。下载时按操作系统和 CPU 架构挑选：

- **Windows**：有安装版（exe）和解压版（zip）。推荐 zip：解压即用，卸载就是删目录，不给系统留「注册表遗产」。
- **macOS Apple 芯片（M1/M2 系列）**：选 arm64（aarch64）版本，dmg 安装包或 tar.gz 压缩包均可，同样推荐压缩包。
- **macOS Intel 芯片**：选 x86_64 版本。

压缩包方案只需两步：解压到一个你记得住的目录，然后配环境变量（下节）。macOS 下用 `tar -xzf` 解压下载的包即可。

## 环境变量机制：JAVA_HOME 与 PATH

配环境的本质是回答一个问题：你在命令行里敲 `java` 时，系统去哪里找到它？

```mermaid
flowchart LR
    A["命令行敲下 java -version"] --> B["系统按 PATH 中的目录顺序查找"]
    B --> C["命中 JAVA_HOME/bin 目录下的 java"]
    JH["JAVA_HOME 指向 JDK 根目录"] -- "PATH 中登记其 bin 子目录" --> C
    C --> D["执行命令，输出版本信息"]
```

两个变量分工明确：**JAVA_HOME 指向 JDK 的根目录**，是「JDK 装在哪」的唯一事实来源；**PATH 是系统的命令搜索路径列表**，把 `$JAVA_HOME/bin` 追加进去后，`java`、`javac` 等 bin 目录里的可执行命令才能在任意位置被调用。PATH 的查找是有顺序的：它是一个按分隔符切开的目录列表，系统按顺序逐个目录找，命中第一个同名可执行文件就停下。所以顺序本身有语义，如果列表靠前的位置还挂着一个旧 JDK 的 bin 目录，你配了 21 也会被它抢先，追加时应该把 `$JAVA_HOME/bin` 放到列表前面。Maven 的配置逻辑完全同构：M2_HOME 指向 Maven 根目录，PATH 里追加 `$M2_HOME/bin`，`mvn` 命令就有了。

macOS 使用 zsh 时，变量写在 `~/.zshrc`（Intel 芯片的老系统是 `~/.bash_profile`）：

```bash
vim ~/.zshrc

# 机器里还留着旧版本？注释掉即可，不必删除
# export JAVA_HOME=$HOME/jdk-17/Contents/Home

# 当前使用 JDK 21（macOS 路径以实际解压位置为准）
export JAVA_HOME=$HOME/jdk-21/Contents/Home
export PATH=$JAVA_HOME/bin:$PATH

# Maven 同构配置
export M2_HOME=$HOME/apache-maven-3.9.9
export PATH=$M2_HOME/bin:$PATH
```

保存后新开一个终端（或 `source ~/.zshrc`）生效：source 是让当前窗口重读一遍配置文件，新开终端则天然读到最新值，两种方式等效。Windows 的等价操作是在「系统变量」里新建 JAVA_HOME 与 M2_HOME，再在 PATH 中追加 `%JAVA_HOME%\bin` 与 `%M2_HOME%\bin`，注意 Windows 用两个百分号引用变量、路径分隔用反斜杠，写法不同，机制相同；而且已经打开的命令行窗口不会自动刷新变量，改完必须重开一个窗口再验证。

## 验证：两条命令见真章

配置是否生效，跑两条命令立见分晓。`java -version` 验证 JDK，`mvn -v` 验证 Maven（顺带会打印它实际使用的 Java 版本），顺手再敲一个 `javac -version` 确认编译器：运行时和编译器是两个可执行文件，两个都报 21 才算齐活。本机没有裸装 JDK，以下输出来自 Docker 中 Eclipse Temurin 官方 JDK 21 镜像与 Maven 3.9 镜像的实测结果，与按上文配置后的本机安装完全等价：

```bash
java -version
```

```text
openjdk version "21.0.13" 2026-10-20 LTS
OpenJDK Runtime Environment Temurin-21.0.13+9 (build 21.0.13+9-LTS)
OpenJDK 64-Bit Server VM Temurin-21.0.13+9 (build 21.0.13+9-LTS, mixed mode, sharing)
```

```bash
mvn -v
```

```text
Apache Maven 3.9.16 (2bdd9fddda4b155ebf8000e807eb73fd829a51d5)
Maven home: /usr/share/maven
Java version: 21.0.12.1, vendor: Eclipse Adoptium, runtime: /opt/java/openjdk
Default locale: en_US, platform encoding: UTF-8
OS name: "linux", version: "5.10.16.3-microsoft-standard-wsl2", arch: "amd64", family: "unix"
```

两条输出里有几个值得留意的细节：`21.0.13` 是 LTS 版本的更新线（21 后面的小版本号在持续维护，这正是 LTS 的含义）；`mvn -v` 的第二、三行打印 Maven home 与它运行在哪个 JDK 之上——如果 Maven 找错了 JDK，这里会直接暴露，第三行的 Java version 显示成 1.8 或别的版本，多半是 JAVA_HOME 没指对，或者 PATH 里旧版本排在前面。另外 Maven 3.9.x 的官方要求只是 JDK 8+，所以它跑在 21 上毫无压力；反过来，课程工程的 pom 里 `maven.compiler.source/target=21` 要求构建环境必须是 21。

## 三个高频翻车点

从环境配完到项目构建之间，最容易栽在三个地方。

一是敲命令报 command not found：十有八九是改了配置文件忘了 source，或者改错了文件，M 系列芯片的 zsh 要写 `~/.zshrc`，老系统才是 `~/.bash_profile`。

二是命令能跑但版本不对：`java -version` 出来的还是老版本，多半是 PATH 顺序问题，把 `$JAVA_HOME/bin` 移到列表前面即可。

三是依赖下载不动：Maven 默认连境外的中央仓库，国内网络经常超时。解法是在 Maven 安装目录 `config` 下的 `settings.xml`（或用户级的 `~/.m2/settings.xml`）里配置阿里云镜像（`maven.aliyun.com/repository/public`）。注意 `<mirrorOf>` 要写 `central`，只代理中央仓库；写成 `*` 会把公司私服等所有仓库请求一起劫持走，反而拉不到依赖。

## 小结

- 版本选择三关键词：**LTS**（选 21 不选 23）、**GA**（认准正式发布）、**OpenJDK**（免费、企业主流）；下载入口 openjdk.org 或 Eclipse Temurin，ea 预览版别碰。
- 安装推荐压缩包方案：解压即用，Windows 与 macOS 逻辑一致。
- 环境变量机制一句话：JAVA_HOME 记「装在哪」，PATH 决定「命令去哪找」，两者通过 `$JAVA_HOME/bin` 联动；PATH 按顺序查找，新目录要放前面；Windows 写法是 `%JAVA_HOME%\bin`，改完必须重开窗口。
- Maven 配置与 JDK 完全同构（M2_HOME + PATH），`mvn -v` 会如实报告它绑定的 Java 版本，是排查环境问题最直接的工具。
- 环境配好的标志：任意目录下 `java -version` 与 `mvn -v` 都能正常输出；国内网络记得给 settings.xml 配阿里云镜像，mirrorOf 写 central。
